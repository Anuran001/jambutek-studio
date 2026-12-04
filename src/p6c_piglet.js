
/* ================= the Poly Piglet's new engine: Nigel Perera's Poly Piglet synth (public/instruments/poly-piglet) =================
   Same name, same code key (mf), same place on the table, played by the same Serpent. Old songs, the built-in jams and saved jams keep
   the old engine (p6a, p6b) and its face: they have no jambutek-studio-piglet-v2 in them. A new jam (CLEAR on the wall, vendor/init.json)
   switches the room to this one, and a jam saved with it brings it back. The two faces sit in the same spot; only one shows.
   The sound is Nigel's, untouched: his studio-adapter.js makes one AudioWorkletNode in the room's AudioContext, into the SYNTH channel.
   Its panel (tools/make_polypiglet2.py measures it) becomes 3D controls here; jambutek-panel.js in his folder carries the bits of his
   app.js the panel needs (value texts, names, upgrading old patch files). Everything a player switches lives in the room state. */
var PPKEY = 'jambutek-studio-piglet-v2', PPBANKKEY = 'jambutek-studio-piglet-bank-v2';
var PPL = window.JB_PPLAY || { w:4624, h:1976, els:[] }, PPQ = 0.00025;                     /* the layout, in template pixels; metres per template pixel */
var PPDIR = (/^https?:$/.test(location.protocol) ? new URL('/instruments/poly-piglet/', location.href) : new URL('instruments/poly-piglet/', location.href)).href;
var PPK = PPL.w / 1776;                                                                        /* template pixels per pixel of his panel */
var PP = { on:false, lib:null, libP:null, node:null, nodeP:null, p:null, bank:[null, null, null, null, null, null, null, null], last:null, preset:0, pend:null,
  ui:{ lfo:0, page:0, row:0, col:0, view:0, armed:null, mkey:'', draw:-1, wheel:0 }, freak:{ active:false, layout:1, x:0.5, y:0.5, z:0, points:[] }, freakDrag:false,
  held:{}, seq:{}, sn:0, scr:{ a:'POLY PIGLET / INIT', b:'Ready', c:'Turn a control' }, scrDirty:true, matDirty:true, headDirty:true, syncDirty:true, dirty:false, data:null, cellAt:0, cell:null, saveT:null };
function ppEl(id){ for (var i = 0; i < PPL.els.length; i++) if (PPL.els[i].id === id) return PPL.els[i]; return null; }
function ppX(px){ return (px - PPL.w / 2) * PPQ; }
function ppZ(py){ return (py - PPL.h / 2) * PPQ; }
function ppClone(o){ return JSON.parse(JSON.stringify(o)); }
var PPCOL = { coral:'#E89C83', cyan:'#4DC1D1', gold:'#D9C477', cream:'#E6E1C7', btn:'#DDD7BE', ink:'#28262A', dark:'#1A191D', led:'#4C4B54', lilac:'#E9D3FF', trace:'#6C6875' };
var PPFONT = '"Inconsolata", "Consolas", monospace';

/* ---- the library: his modules, fetched once the page is up (no sound needed for that) ---- */
function ppLib(){
  if (!PP.libP) PP.libP = import(PPDIR + 'jambutek-panel.js').then(function(m){ PP.lib = m; ppLibReady(); return m; }).catch(function(){ PP.libP = null; return null; });
  return PP.libP;
}
function ppLibReady(){
  var s = PP.pend; PP.pend = null;
  if (!PP.p) PP.p = PP.lib.patch();
  if (s) ppTake(s);
  ppBankRead();
  PP.syncDirty = PP.matDirty = PP.headDirty = PP.scrDirty = true; PP.dirty = true;
}
function ppValid(q){ try { PP.lib.validatePatch(q); return true; } catch (e) { return false; } }

/* ---- the sound: one AudioWorkletNode, made once the room's sound is on ---- */
function ppAudio(){
  if (PP.node) return true; if (!PP.lib){ ppLib(); return false; }
  unlock(); if (!AU.ready || PP.nodeP) return false;
  PP.nodeP = PP.lib.createPolyPiglet(ac, { baseURL:PPDIR, patch:ppOut(), onMessage:function(d){ PP.data = d; }, onError:function(){ PP.node = null; PP.nodeP = null; toast('The Poly Piglet stopped. Play a key to start it again'); } })
    .then(function(inst){ PP.node = inst; inst.connect(AU.ch[1].inp); PP.dirty = true; Object.keys(PP.held).forEach(function(id){ ppPost({ type:'on', id:id, note:PP.held[id].n, vel:PP.held[id].v }); }); })
    .catch(function(){ PP.nodeP = null; });
  return false;
}
function ppOut(){ var q = PP.p || PP.lib.patch(); q.bpm = clamp(M.bpm, 40, 240); return q; }      /* the room's tempo rides along with every patch it is sent */
function ppPost(m){ if (PP.node) try { PP.node.node.port.postMessage(m); } catch (e) {} }
function ppSend(){ if (!PP.node || !PP.p) return; PP.dirty = false; try { PP.node.setPatch(ppOut(), { releaseNotes:false }); } catch (e) {} }
function ppPanic(){ PP.held = {}; PP.seq = {}; if (PP.node) try { PP.node.panic(); } catch (e) {} }
function ppTempo(){ PP.dirty = true; }

/* ---- notes: keys, the computer keyboard and other players (one note per key), and the Serpent (scheduled, each its own) ---- */
function ppKeyDown(n, vel){
  n = clamp(Math.round(n), 0, 127); var id = 'k' + n; if (PP.held[id]) return;
  PP.held[id] = { n:n, v:clamp(vel == null ? 0.8 : vel, 0.01, 1) };
  if (ppAudio()) ppPost({ type:'on', id:id, note:n, vel:PP.held[id].v });
}
function ppKeyUp(n){ n = clamp(Math.round(n), 0, 127); var id = 'k' + n; if (!PP.held[id]) return; delete PP.held[id]; ppPost({ type:'off', id:id }); }
function ppNoteAt(n, vel, t, dur){
  if (!PP.node) return; n = clamp(Math.round(n), 0, 127); var id = 's' + (++PP.sn), off = t + Math.max(0.01, dur);
  PP.seq[id] = { n:n, t:t, off:off };
  ppPost({ type:'on', id:id, note:n, vel:clamp(vel == null ? 0.8 : vel, 0.01, 1), at:t }); ppPost({ type:'off', id:id, at:off });
}
function ppStop(){ var ids = Object.keys(PP.seq); PP.seq = {}; if (!PP.node) return; ppPost({ type:'flush' }); ids.forEach(function(id){ ppPost({ type:'off', id:id }); }); }      /* the room stopped: sequenced notes end, held keys ring on */

/* ---- which engine the room uses. Off (the old one) unless the room's state says otherwise ---- */
function ppEngine(on){
  on = !!on; if (on === PP.on) return; PP.on = on; ppFace(on);
  if (on){ mfAllOff(); MF.as = 0; MF.seqPlay = false; MF.rec = false; MF.oct = 0; mfOnStop0(); ppLib(); }
  else ppPanic();
}
function ppOff(){ if (PP.on){ ppEngine(false); ppSave(); } }      /* a jam made before the new synth: back to the old one */

/* ---- saving: the patch and what is switched on the panel go to the room; the 8 preset slots with it, separately ---- */
function ppSave(){ store(PPKEY, JSON.stringify({ v:1, on:PP.on ? 1 : 0, p:PP.p, preset:PP.preset, ui:PP.ui })); }
function ppSaveSoon(){ clearTimeout(PP.saveT); PP.saveT = setTimeout(ppSave, saveMs(600)); }
function ppBankSave(){ store(PPBANKKEY, JSON.stringify({ v:1, bank:PP.bank, last:PP.last })); }
function ppBankRead(){
  try { var s = JSON.parse(store(PPBANKKEY) || 'null'); if (!s || s.v !== 1 || !Array.isArray(s.bank) || s.bank.length !== 8) return;
    PP.bank = s.bank.map(function(q){ return q && (!PP.lib || ppValid(q)) ? q : null; }); PP.last = s.last && (!PP.lib || ppValid(s.last)) ? s.last : null; } catch (e) {}
}
function ppTake(s){
  if (s.p && ppValid(s.p)) PP.p = s.p; else PP.p = PP.lib.patch();
  PP.preset = clamp(s.preset | 0, 0, 8);
  var u = s.ui || {}, U = PP.ui; U.lfo = u.lfo ? 1 : 0; U.page = clamp(u.page | 0, 0, 2); U.view = clamp(u.view | 0, 0, 2);
  U.row = u.row >= -1 && u.row < 7 ? u.row | 0 : 0; U.col = u.col >= -1 && u.col < 13 ? u.col | 0 : 0; U.mkey = typeof u.mkey === 'string' ? u.mkey : '';
  U.armed = u.armed && (u.armed.kind === 'assign' || u.armed.kind === 'macro') && u.armed.n >= 0 && u.armed.n < 9 ? { kind:u.armed.kind, n:u.armed.n | 0 } : null;
  U.draw = u.draw === 0 || u.draw === 1 ? u.draw : -1; U.wheel = typeof u.wheel === 'number' ? clamp(u.wheel, 0, 1) : 0;
  PP.syncDirty = PP.matDirty = PP.headDirty = PP.scrDirty = true; PP.dirty = true;
  if (PP.node) try { PP.node.setController('wheel', U.wheel); } catch (e) {}
}
function ppRestore(){
  var s = null; try { s = JSON.parse(store(PPKEY) || 'null'); } catch (e) {}
  if (!s || s.v !== 1){ ppEngine(false); return; }
  ppEngine(!!s.on);
  if (PP.lib) ppTake(s); else { PP.pend = s; ppLib(); }
}
RESTORE[PPKEY] = ppRestore; RESTORE[PPBANKKEY] = function(){ ppBankRead(); PP.scrDirty = true; }; SAVENOW.push(ppSave); SAVENOW.push(ppBankSave);
function ppChanged(){ PP.dirty = true; PP.syncDirty = true; PP.matDirty = true; PP.headDirty = true; ppSaveSoon(); }

/* ---- the screen ---- */
function ppSay(a, b, c){ PP.scr = { a:String(a == null ? '' : a), b:String(b == null ? '' : b), c:String(c == null ? '' : c) }; PP.scrDirty = true; if (PP.ui.draw >= 0 && a.indexOf('/ Shaper') < 0){ PP.ui.draw = -1; ppSaveSoon(); } }
function ppTitle(k){ return PP.lib ? PP.lib.title(k) : k; }
function ppVal(k, v){ return PP.lib && PP.p ? PP.lib.valueText(PP.p, k, v) : Math.round(v * 100) + '%'; }

/* ================= the face ================= */
var PPG = new THREE.Group(); MFG.add(PPG);                                                     /* a child of the old face's group: the table seats and tilts both */
var ppPlateC = mk(3072, Math.round(3072 * PPL.h / PPL.w)), ppPlateT = null, ppPlateImg = new Image();
function ppPaintPlate(){ var g = ppPlateC.getContext('2d'); if (ppPlateImg.ok) g.drawImage(ppPlateImg, 0, 0, ppPlateC.width, ppPlateC.height); else { g.fillStyle = '#13151A'; g.fillRect(0, 0, ppPlateC.width, ppPlateC.height); } if (ppPlateT) ppPlateT.needsUpdate = true; }
ppPlateImg.onload = function(){ ppPlateImg.ok = true; ppPaintPlate(); }; ppPlateImg.src = 'tr/polypiglet2.jpg';
ppPaintPlate(); ppPlateT = smoothTex(ppPlateC);
(function(){
  var W2 = PPL.w * PPQ, D2 = PPL.h * PPQ, TH = 0.09;
  var top = new THREE.Mesh(new THREE.PlaneGeometry(W2, D2), new THREE.MeshPhongMaterial({ color:0x404040, map:ppPlateT, emissive:0xffffff, emissiveMap:ppPlateT, emissiveIntensity:0.8, shininess:8, specular:0x000000 }));
  top.rotation.x = -Math.PI / 2; PPG.add(top); top.userData.ia = 'trbody'; top.userData.dev = 'mf'; solids.push(top);
  var body = new THREE.Mesh(new THREE.BoxGeometry(W2 + 0.012, TH, D2 + 0.012), new THREE.MeshPhongMaterial({ color:0x2A2830, shininess:30, specular:0x222222, flatShading:true })); body.position.y = -TH / 2 - 0.0015; PPG.add(body);
  body.userData.ia = 'trbody'; body.userData.dev = 'mf'; solids.push(body);
})();
function ppFont(size, bold){ return (bold ? '700 ' : '400 ') + Math.round(size) + 'px ' + PPFONT; }
function ppCanvasPlane(r, scale, y){       /* a picture painted by the game, lying on the plate over rect r (template px) */
  var cv = mk(Math.max(8, Math.round(r[2] * scale)), Math.max(8, Math.round(r[3] * scale))), t = canvasTex(cv); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  var m = new THREE.Mesh(new THREE.PlaneGeometry(r[2] * PPQ, r[3] * PPQ), new THREE.MeshBasicMaterial({ map:t, transparent:true })); m.rotation.x = -Math.PI / 2; m.position.set(ppX(r[0] + r[2] / 2), y || 0.0006, ppZ(r[1] + r[3] / 2)); m.userData.noShadow = true; PPG.add(m);
  return { cv:cv, g:cv.getContext('2d'), t:t, m:m, s:scale, r:r };
}
/* knobs: his octagonal caps, sized from his panel. One look per size and colour */
function ppKnobStyle(r){ var k = 'ppo' + Math.round(r); if (!TRK[k]) TRK[k] = { r:r, seg:8, oct:true }; return k; }
var PPKNOB = { host:PPG, x:ppX, z:ppZ, px:PPQ, faces:null };
var PPN = {};                                                                                    /* every control of this face, by id */
function ppReg(c, e){ c.pp = true; c.dev = 'mf'; c.el = e; PPN[c.id] = c; return c; }
function ppKnob(e, name, def, opt){
  var r = e.r, KB0 = KB; KB = PPKNOB;
  var c = trKnob(e.id, r[0] + r[2] / 2, r[1] + r[3] / 2 - r[3] * 0.06, ppKnobStyle(r[2] / 2), (e.cap || PPCOL.coral).toUpperCase(), '#242329', name, def, opt);
  KB = KB0;
  c.show = function(){ c.rot.rotation.y = -(c.v - 0.5) * Math.PI * 1.5; };      /* his knobs turn through 270 degrees */
  c.show(); return ppReg(c, e);
}
/* buttons: a block whose top is painted with his face (cream, cyan when on), text in his face's font */
function ppButton(e, name, o){
  o = o || {}; var r = e.r, W2 = r[2] * PPQ, D2 = r[3] * PPQ, round = !!o.round, H = round ? 0.006 : 0.004;
  var cv = mk(Math.max(16, Math.round(r[2] * 2)), Math.max(16, Math.round(r[3] * 2))), t = trTex(cv);
  var topM = new THREE.MeshPhongMaterial({ color:0x555555, map:t, emissive:0xffffff, emissiveMap:t, emissiveIntensity:0.72, shininess:10, specular:0x080808 });
  var side = new THREE.MeshLambertMaterial({ color:0x111115 }), m;
  if (round){ m = new THREE.Mesh(new THREE.CylinderGeometry(W2 / 2, W2 / 2, H, 24), [side, topM, side]); }
  else m = new THREE.Mesh(new THREE.BoxGeometry(W2, H, D2), [side, side, topM, side, side, side]);
  m.position.set(ppX(r[0] + r[2] / 2), H / 2, ppZ(r[1] + r[3] / 2)); m.castShadow = true; PPG.add(m);
  var hit = new THREE.Mesh(new THREE.BoxGeometry(W2 + 0.004, 0.016, D2 + 0.004), HITMAT); hit.position.set(m.position.x, 0.007, m.position.z); PPG.add(hit);
  var c = { id:e.id, kind:'btn', name:name, m:m, mat:topM, lit:0, hov:false, down:0, y0:H / 2, text:o.text != null ? o.text : (e.text || ''), on:false, dim:false, look:o.look || 'btn', col:o.col || null };
  c.paint = function(){
    var g = cv.getContext('2d'), w = cv.width, h = cv.height, L = c.look, bg, ink = PPCOL.ink;
    g.clearRect(0, 0, w, h);
    if (L === 'dot'){ bg = c.on ? PPCOL.lilac : '#6A6876'; g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 1, 0, 7); g.fill(); g.strokeStyle = '#C8BDCC'; g.lineWidth = w * 0.09; g.stroke(); }
    else if (L === 'round'){ g.fillStyle = '#A8A390'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill(); g.fillStyle = c.on ? PPCOL.cyan : PPCOL.btn; g.beginPath(); g.arc(w / 2, h / 2, w / 2 * 0.8, 0, 7); g.fill(); }
    else { g.fillStyle = '#131217'; g.fillRect(0, 0, w, h); g.fillStyle = c.dim ? '#9A9585' : c.on ? (c.col || PPCOL.cyan) : PPCOL.btn; g.fillRect(2, 2, w - 4, h - 4); }
    if (c.text){ var fs = Math.min(h * 0.52, w * 1.8 / Math.max(2, c.text.length)); g.fillStyle = ink; g.font = ppFont(fs, false); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.text, w / 2, h / 2 + fs * 0.05, w - 4); }
    t.needsUpdate = true;
  };
  c.set = function(on, text, dim){ on = !!on; dim = !!dim; if (on === c.on && (text == null || text === c.text) && dim === c.dim) return; c.on = on; c.dim = dim; if (text != null) c.text = text; c.paint(); };
  c.paintLit = function(){ topM.emissiveIntensity = 0.72 + (c.hov ? 0.2 : 0) + (c.down ? 0.1 : 0); };
  c.hover = function(on){ c.hov = on; c.paintLit(); };
  c.paint(); reg(c, [m, hit]); return ppReg(c, e);
}
/* an LED caption (LP, Env, Mono ...): the caption is printed on the plate; the lamp and the click are here */
var ppLedGeo = new THREE.CylinderGeometry(1, 1, 0.0012, 12);
function ppLed(e, name){
  var r = e.r, d = 6 * PPK, mat = new THREE.MeshBasicMaterial({ color:0x4C4B54 }), m = new THREE.Mesh(ppLedGeo, mat);
  m.scale.set(d / 2 * PPQ, 1, d / 2 * PPQ); m.position.set(ppX(r[0] + PPK * 1 + d / 2 + 1), 0.0009, ppZ(r[1] + r[3] / 2)); m.userData.noShadow = true; PPG.add(m);
  var hit = new THREE.Mesh(new THREE.BoxGeometry(r[2] * PPQ, 0.012, r[3] * PPQ), HITMAT); hit.position.set(ppX(r[0] + r[2] / 2), 0.006, ppZ(r[1] + r[3] / 2)); PPG.add(hit);
  var c = { id:e.id, kind:'btn', name:name, lit:0, hov:false, down:0, on:false, mat:mat, m:{ position:{ y:0 } }, y0:0 };
  c.set = function(on){ on = !!on; if (on === c.on) return; c.on = on; c.paintLit(); };
  c.paintLit = function(){ mat.color.set(c.on ? PPCOL.cyan : c.hov ? '#8E8C99' : PPCOL.led); };
  c.hover = function(on){ c.hov = on; c.paintLit(); };
  reg(c, [hit]); return ppReg(c, e);
}
function ppHit(e, kind, name){      /* an invisible control over part of the plate (matrix points, headers, the pad, the screen, a link) */
  var r = e.r, hit = new THREE.Mesh(new THREE.BoxGeometry(r[2] * PPQ, 0.012, r[3] * PPQ), HITMAT); hit.position.set(ppX(r[0] + r[2] / 2), 0.006, ppZ(r[1] + r[3] / 2)); PPG.add(hit);
  var c = { id:e.id, kind:kind || 'btn', name:name, lit:0, hov:false, down:0, m:{ position:{ y:0 } }, y0:0, hit:hit };
  c.paintLit = NOP; c.hover = function(on){ c.hov = on; if (c.onHover) c.onHover(on); };
  reg(c, [hit]); return ppReg(c, e);
}

/* ---- building every control from the layout ---- */
var PPCOLS = [0, 1, 2, 3];
(function(){
  var KN = { aTune:'Engine 1 tune', aH:'Engine 1 wave', aT:'Engine 1 timbre', aM:'Engine 1 shape', bTune:'Engine 2 tune', bH:'Engine 2 wave', bT:'Engine 2 timbre', bM:'Engine 2 shape',
    aLevel:'Mixer osc 1', bLevel:'Mixer osc 2', fm:'Filter FM', cutoff:'Cutoff', res:'Resonance', drive:'Drive', envAmt:'Filter env amount', cross:'Cross mod mix', color:'Cross mod timbre',
    pos:'Grain position', size:'Grain size', density:'Grain density', grainPitch:'Grain pitch', grain:'Grain mix', rise:'Rise', fall:'Fall', hold:'Hold / sustain',
    attack:'Attack', decay:'Decay', sustain:'Sustain', release:'Release', master:'Master' };
  var BN = { ppmuteA:'Engine 1 mute', ppmuteB:'Engine 2 mute', ppoctdnA:'Engine 1 octave down', ppoctupA:'Engine 1 octave up', ppoctdnB:'Engine 2 octave down', ppoctupB:'Engine 2 octave up',
    ppslope:'Filter slope', ppfbyp:'Filter bypass', ppinit:'Init patch', ppsave:'Save to the preset slot', ppload:'Load the last saved patch', ppexp:'Export the patch as a file', ppimp:'Import a patch file',
    pptiming:'LFO timing: Free / Sync / Note / One shot', ppshape:'Edit the Shaper wave', ppxbyp:'Cross mod bypass', ppfreeze:'Grain freeze', ppgsync:'Grain sync', ppgbyp:'Granular bypass',
    ppfxoff:'Bypass all effects', ppmview:'Matrix', ppfreak:'Freak Control', ppM1:'Macro 1 assign', ppM2:'Macro 2 assign', pphold:'Freak Control hold', ppreturn:'Freak Control return' };
  PPL.els.forEach(function(e){
    var id = e.id, k = e.kind;
    if (k === 'knob'){
      if (id.indexOf('pp_') === 0){ var pk = id.slice(3), c = ppKnob(e, KN[pk] || pk, 0.5); c.param = pk; if (/Tune$/.test(pk)) c.detents = 48; }
      else if (/^ppfx\d(rate|amount|level)$/.test(id)){ var c2 = ppKnob(e, 'Effect ' + id.slice(4), 0.3); c2.fxPos = +id[4]; c2.fxField = id.slice(5); }
      else { var c3 = ppKnob(e, { ppmodelA:'Engine 1 type', ppmodelB:'Engine 2 type', ppcross:'Cross mod type', pplwave:'LFO wave', pppreset:'Preset', ppmamt:'Matrix amount', pplrate:'LFO rate' }[id] || ('Effect type'), 0, {}); if (e.sel) c3.detents = e.sel - 1; if (/^ppfxt\d/.test(id)) c3.fxPos = +id[5]; }
    } else if (k === 'btn'){
      if (e.led) ppLed(e, e.text);
      else if (/^ppas\d/.test(id)){ var a = ppButton(e, 'Assign ' + (+id[4] + 1), { look:'dot', text:'' }); a.as = +id[4]; }
      else if (e.round) ppButton(e, { ppftype:'Filter type', pplsel:'LFO select', ppcmode:'Cycling envelope mode', ppvmode:'Voice mode' }[id], { look:'round' });
      else if (id === 'ppmac1' || id === 'ppmac2') ppHit(e, 'btn', id === 'ppmac1' ? 'Play Macro 1 in Freak Control' : 'Play Macro 2 in Freak Control');
      else { var b = ppButton(e, BN[id] || e.text, {}); if (/^ppfx(ms|sy)\d/.test(id)) b.fxPos = +id[6]; }
    } else if (k === 'head'){ var h = ppHit(e, 'btn', 'Effect slot: drag onto another slot to move it there, click to move it one place right'); h.fxPos = +id[5]; }
    else if (k === 'cell'){ var cc = ppHit(e, 'btn', 'Matrix point'); cc.r = +id[3]; cc.c = +id[5]; }
    else if (k === 'pad') ppHit(e, 'btn', 'Freak Control pad: drag');
    else if (k === 'screen') ppHit(e, 'btn', 'Screen');
    else if (k === 'link') ppHit(e, 'btn', 'About / licences: opens in a new tab');
  });
})();
/* the keys: C2 to C6, as on his panel */
var PPKEYS = [];
PPL.els.forEach(function(e){
  if (e.kind !== 'key') return;
  var r = e.r, n = +e.id.slice(3), black = !!e.black, gap = 1.2 * PPK, H = black ? 0.012 : 0.018, mat;
  var geo = new THREE.BoxGeometry((r[2] - gap) * PPQ, H, (r[3] - gap) * PPQ);
  mat = black ? new THREE.MeshPhongMaterial({ color:0x1C1B21, emissive:0x1A191F, shininess:16, specular:0x0A0A0A }) : new THREE.MeshPhongMaterial({ color:0x1C1B17, emissive:0xB4AF9A, shininess:20, specular:0x0A0A0A });      /* lit mostly from within, so the lamps do not wash them white */
  var m = new THREE.Mesh(geo, mat); m.position.set(ppX(r[0] + r[2] / 2), black ? 0.024 : 0.009, ppZ(r[1] + r[3] / 2)); m.castShadow = true; PPG.add(m);
  var c = { id:e.id, kind:'key', name:'Key', n:n, black:black, m:m, mat:mat, col0:mat.color.clone(), y0:m.position.y, hov:false, down:0, glow:0, base:black ? 0x1A191F : 0xB4AF9A, zf:ppZ(r[1]), len:r[3] * PPQ };
  c.hover = function(on){ c.hov = on; };
  reg(c, [m]); ppReg(c, e); PPKEYS.push(c);
});
/* the Pitch and Wheel strips */
['pppitch', 'ppwheel'].forEach(function(id){
  var e = ppEl(id); if (!e) return; var r = e.r, g = new THREE.Group(); g.position.set(ppX(r[0] + r[2] / 2), 0, 0); PPG.add(g);
  var zTop = ppZ(r[1] + 6 * PPK), zBot = ppZ(r[1] + r[3] - 6 * PPK);
  var tr = new THREE.Mesh(new THREE.BoxGeometry(r[2] * PPQ, 0.003, r[3] * PPQ), new THREE.MeshLambertMaterial({ color:0x151318 })); tr.position.set(0, 0.0015, ppZ(r[1] + r[3] / 2)); tr.userData.noShadow = true; g.add(tr);
  for (var i = 0; i < 20; i++){ var rb = new THREE.Mesh(new THREE.BoxGeometry(r[2] * PPQ * 0.8, 0.0006, 2 * PPK * PPQ), new THREE.MeshBasicMaterial({ color:0x343038 })); rb.position.set(0, 0.0032, lerp(zTop, zBot, i / 19)); rb.userData.noShadow = true; g.add(rb); }
  var col = id === 'pppitch' ? 0xE89C83 : 0x4DC1D1, capM = new THREE.MeshPhongMaterial({ color:col, emissive:col, emissiveIntensity:0.35 });
  var cap = new THREE.Mesh(new THREE.BoxGeometry((r[2] + 2 * PPK) * PPQ, 0.006, 8 * PPK * PPQ), capM); g.add(cap);
  var hit = new THREE.Mesh(new THREE.BoxGeometry(r[2] * PPQ * 1.6, 0.014, r[3] * PPQ + 0.01), HITMAT); hit.position.set(0, 0.006, ppZ(r[1] + r[3] / 2)); g.add(hit);
  var c = { id:id, kind:'fader', name:id === 'pppitch' ? 'Pitch bend · springs back' : 'Mod wheel', v:id === 'pppitch' ? 0.5 : 0, def:id === 'pppitch' ? 0.5 : 0, step:0.04, g:g, cap:cap,
    show:function(){ cap.position.set(0, 0.004, lerp(zBot, zTop, c.v)); }, hover:function(on){ capM.emissiveIntensity = on ? 0.8 : 0.35; } };
  c.show(); reg(c, [cap, hit]); ppReg(c, e);
});
/* painted parts: the screen, the matrix, the three effect headers, the Freak Control pad's dot */
var PPSCR = ppCanvasPlane(ppEl('ppoled').r, 2, 0.0008);
var PPMAT = (function(){ var s = ppEl('ppmsurf').r, p = ppEl('pppage').r, x0 = s[0] - 60, y0 = p[1] - 4, x1 = s[0] + s[2] + 4, y1 = s[1] + s[3] + 4; return ppCanvasPlane([x0, y0, x1 - x0, y1 - y0], 1.2, 0.0007); })();
var PPHEAD = [0, 1, 2].map(function(k){ return ppCanvasPlane(ppEl('ppfxh' + k).r, 1.5, 0.0008); });
var PPMASK = { view1:['pppad', 'pphold', 'ppreturn'] };
/* show or hide one control (or the whole face): a hidden part is neither drawn nor clicked */
function ppLayers(o, on){ o.traverse(function(x){ if (x.userData.l0 === undefined) x.userData.l0 = x.layers.mask; if (on) x.layers.mask = x.userData.l0; else x.layers.set(7); }); }
function ppVis(c, on){ if (!c || c.vis === on) return; c.vis = on; solids.forEach(function(m){ if (m.userData.ctl === c) ppLayers(m, on); }); if (c.m && c.m.isMesh) ppLayers(c.m, on); }
function ppFace(on){
  MFG.children.forEach(function(o){ if (o !== PPG) ppLayers(o, !on); });
  ppLayers(PPG, on); if (on) ppVisAll(true);
  if (DEVS && DEVS.mf) DEVS.mf.d = on ? 0.72 : 0.69;
  var hud = document.getElementById('hudMf'); if (hud){ if (hud.dataset.old == null) hud.dataset.old = hud.innerHTML;
    hud.innerHTML = on ? '<b>Drag</b> or <b>scroll</b> knobs &middot; <b>hold</b> a matrix point to clear it &middot; <b>drag</b> an effect name to another slot<br><b>A W S E D F T G Y H U J K O L P</b> notes &middot; <b>Z</b> / <b>X</b> octave &middot; <b>Space</b> start / stop &middot; <b>Esc</b> steps back' : hud.dataset.old; }
}
function ppVisAll(force){
  var p = PP.p, U = PP.ui;
  PPMASK.view1.forEach(function(id){ var c = PPN[id]; if (force) c.vis = null; ppVis(c, U.view === 1); });
  Object.keys(PPN).forEach(function(id){ var c = PPN[id]; if (c.r != null && c.c != null){ if (force) c.vis = null; ppVis(c, U.view !== 1); } });      /* under Freak Control the pad covers the points */
  var sh = PPN.ppshape; if (sh){ if (force) sh.vis = null; ppVis(sh, !!p && p.lfoShape[U.lfo] === 8); }
  [0, 1, 2].forEach(function(k){ var on = !!p && PP.lib && PP.lib.effectAt(p, p.fxOrder[k]).group === 2; ['ppfxms', 'ppfxsy'].forEach(function(b){ var c = PPN[b + k]; if (force) c.vis = null; ppVis(c, on); }); });
  PPN.ppmamt.detents = U.view === 0 ? 200 : 4;
}
ppLayers(PPG, false);
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('400 20px Inconsolata'), document.fonts.load('700 20px Inconsolata')]).then(function(){ Object.keys(PPN).forEach(function(id){ if (PPN[id].paint) PPN[id].paint(); }); PP.scrDirty = PP.matDirty = PP.headDirty = true; }).catch(function(){});

/* ================= what each control does (his panel's own rules, from app.js) ================= */
function ppFxKey(pos){ return PP.lib.effectKeys[PP.p.fxOrder[pos]]; }
function ppParam(c){ if (c.param) return c.param; if (c.fxField) return ppFxKey(c.fxPos) + c.fxField; if (c.id === 'pplrate') return 'lfo' + (PP.ui.lfo + 1); return null; }
function ppSteps(k){ if (/Tune$/.test(k)) return 48; if (/^[023]rate$/.test(k)){ var slot = PP.lib.effectKeys.indexOf(+k[0]); if (PP.lib.effectAt(PP.p, slot).group === 2 && PP.p.fxSlotSync[slot]) return PP.lib.delayDivisions.length - 1; } return 100; }
function ppMacroSlot(k){ var A = PP.ui.armed; if (!A || A.kind !== 'macro') return null; var s = null; PP.p.macros[A.n].slots.forEach(function(x){ if (x[0] === k) s = x; }); return s; }
function ppShown(k){ var s = ppMacroSlot(k); return PP.ui.armed && PP.ui.armed.kind === 'macro' ? clamp(PP.p.v[k] + (s ? s[1] : 0), 0, 1) : PP.p.v[k]; }
function ppSect(c){ var id = c.id; if (/^pp_(a)/.test(id) && !/Level/.test(id)) return 'Engine 1'; if (/^pp_b/.test(id) && !/Level/.test(id)) return 'Engine 2'; if (/Level/.test(id)) return 'Mixer';
  if (c.fxPos != null) return 'Effect ' + (PP.p.fxOrder[c.fxPos] + 1); if (/cross|color/.test(id)) return 'Cross mod'; if (/pos|size|density|grain/.test(id)) return 'Granular';
  if (/rise|fall|hold/.test(id)) return 'Cycling envelope'; if (/attack|decay|sustain|release/.test(id)) return 'Envelope'; if (/cutoff|res|drive|envAmt/.test(id)) return 'OB-Xd filter'; if (/fm/.test(id)) return 'Filter FM'; return ''; }
function ppSync(){                                      /* put every knob where the patch says */
  var p = PP.p, U = PP.ui, L = PP.lib; if (!p || !L) return; PP.syncDirty = false;
  Object.keys(PPN).forEach(function(id){
    var c = PPN[id]; if (c.kind !== 'knob') return; var v = c.v;
    var k = ppParam(c);
    if (k) v = Math.round(ppShown(k) * ppSteps(k)) / ppSteps(k);
    else if (id === 'ppmodelA' || id === 'ppmodelB') v = Math.max(0, L.selectedIds.indexOf(p.models[id === 'ppmodelA' ? 0 : 1])) / c.detents;
    else if (id === 'ppcross') v = (p.crossMode - 1) / c.detents;
    else if (id === 'pplwave') v = p.lfoShape[U.lfo] / c.detents;
    else if (c.fxPos != null) v = p.fxSlots[p.fxOrder[c.fxPos]] / c.detents;
    else if (id === 'pppreset'){ if (!(drag && drag.c === c)) v = PP.preset / 8; }
    else if (id === 'ppmamt'){ var A = U.armed; if (A && A.kind === 'macro'){ var s = ppMacroSlot(U.mkey); v = ((s ? s[1] : 0) * 100 + 100) / 200; } else if (U.view === 1) v = p.freakLayout / 4; else if (U.view === 2) v = p.visualMode / 4; else v = (Math.round((p.routes[U.row + ',' + U.col] || 0) * 100) + 100) / 200; }
    c.v = clamp(v, 0, 1); if (k) c.def = L.patch().v[k]; c.show();
  });
  PPN.ppmodelA.def = L.selectedIds.indexOf(8) / 19; PPN.ppmodelB.def = L.selectedIds.indexOf(12) / 19; PPN.ppcross.def = 1 / 5; PPN.pplwave.def = (U.lfo ? 1 : 0) / 8; PPN.ppmamt.def = 0.5;
  [0, 1, 2].forEach(function(k){ PPN['ppfxt' + k].def = L.patch().fxSlots[p.fxOrder[k]] / 16; });
  PPN.ppwheel.v = U.wheel; PPN.ppwheel.show();
}
function ppMatrixSay(){
  var p = PP.p, U = PP.ui, L = PP.lib;
  if (U.armed && U.armed.kind === 'macro'){ ppMacroSay(); return; }
  if (U.view === 1){ ppSay('Freak Control', L.freakNames[p.freakLayout], 'Amount selects layout · Hold / Return'); return; }
  if (U.view === 2){ ppSay('Matrix visuals', L.visualNames[p.visualMode], 'Amount selects visual'); return; }
  if (U.row < 0){ ppSay('Mod matrix', 'Select a point', 'Hold a point to clear'); return; }
  var key = U.col < 4 ? L.fixed[U.col] : p.assign[U.col - 4], d = p.routes[U.row + ',' + U.col] || 0;
  ppSay(L.sources[U.row] + ' → ' + (key ? ppTitle(key) : 'Assign ' + (U.col - 3)), (d >= 0 ? '+' : '') + Math.round(d * 100) + '%', 'Turn Amount · hold point to clear');
}
function ppMacroSay(k){
  var U = PP.ui, A = U.armed, p = PP.p; if (!A || A.kind !== 'macro') return; k = k == null ? U.mkey : k;
  var slot = null; p.macros[A.n].slots.forEach(function(x){ if (x[0] === k) slot = x; });
  if (!slot && p.macros[A.n].slots.length >= 4){ ppSay('M' + (A.n + 1) + ' Assign', '4 controls assigned', 'Double-click an assigned control to remove'); return; }
  if (slot) U.mkey = k;
  ppSay('M' + (A.n + 1) + ' Assign' + (slot ? ' · ' + ppTitle(k) : ''), slot ? (slot[1] >= 0 ? '+' : '') + Math.round(slot[1] * 100) + '%' : 'Turn a control',
    slot ? 'Base ' + ppVal(k, p.v[k]) + ' · M' + (A.n + 1) + ' to finish' : 'Up to 4 parameters · toggle M' + (A.n + 1) + ' to finish');
}
function ppAssignMacro(k, end){
  var p = PP.p, U = PP.ui, m = p.macros[U.armed.n], slot = null; m.slots.forEach(function(x){ if (x[0] === k) slot = x; });
  if (!slot){ if (m.slots.length >= 4){ ppSay('M' + (U.armed.n + 1), '4 controls assigned', 'Double-click a control to clear its offset'); PP.syncDirty = true; return; } m.slots.push(slot = [k, 0]); }
  U.mkey = k; slot[1] = clamp(end - p.v[k], -1, 1); if (Math.abs(slot[1]) < 0.00001) m.slots.splice(m.slots.indexOf(slot), 1);
  ppChanged(); ppMacroSay(k);
}
function ppBind(k){
  var U = PP.ui, A = U.armed; if (!A || A.kind !== 'assign') return false;
  PP.p.assign[A.n] = k; U.armed = null; ppChanged(); ppSay('Assign ' + (A.n % 3 + 1) + ' → ' + ppTitle(k), 'Assigned', 'Pick a point in its column'); return true;
}
function ppApply(q, keepUi){       /* a whole new patch: Init, a preset, Load, Import */
  if (!ppValid(q)) return false; ppPanic(); PP.p = q; if (!keepUi) PP.ui.armed = null; ppChanged(); ppVisAll(); return true;
}
function ppCtl(c){
  if (!PP.p || !PP.lib) return; var p = PP.p, U = PP.ui, L = PP.lib, id = c.id, v = c.v, k = ppParam(c);
  if (id === 'pppitch'){ if (PP.node) try { PP.node.setController('bend', (v - 0.5) * 2); } catch (e) {} return; }
  if (id === 'ppwheel'){ U.wheel = v; if (PP.node) try { PP.node.setController('wheel', v); } catch (e) {} ppSaveSoon(); return; }
  if (k){
    var st = ppSteps(k), q = Math.round(v * st) / st;
    if (U.armed && U.armed.kind === 'macro'){ ppAssignMacro(k, q); return; }
    p.v[k] = q; ppChanged(); ppSay(ppTitle(k), ppVal(k, q), ppSect(c)); ppBind(k); return;
  }
  var n = c.detents ? Math.round(v * c.detents) : 0;
  if (id === 'ppmodelA' || id === 'ppmodelB'){ var j = id === 'ppmodelA' ? 0 : 1; if (p.models[j] !== L.selectedIds[n]){ p.models[j] = L.selectedIds[n]; ppChanged(); } ppSay('Engine ' + (j + 1) + ' model', L.modelNames[n], 'Engine ' + (j + 1)); return; }
  if (id === 'ppcross'){ if (p.crossMode !== n + 1){ p.crossMode = n + 1; ppChanged(); } ppSay('Cross algorithm', L.crossNames[n], 'Cross mod'); return; }
  if (id === 'pplwave'){ if (p.lfoShape[U.lfo] !== n){ p.lfoShape[U.lfo] = n; ppChanged(); ppVisAll(); } ppSay('LFO waveform', L.waves[n], 'LFO ' + (U.lfo + 1)); return; }
  if (/^ppfxt\d/.test(id)){ var slot = p.fxOrder[c.fxPos]; if (p.fxSlots[slot] !== n){ p.fxSlots[slot] = n; ppChanged(); ppVisAll(); } ppSay('Type', L.effectCatalog[n].name, 'Effect ' + (slot + 1)); return; }
  if (id === 'pppreset'){
    var nm = n ? ('0' + n).slice(-2) + ' · ' + ((PP.bank[n - 1] || {}).name || 'Empty slot') : 'Init';
    ppSay('Preset', nm, n ? 'Save stores here · Import loads a file' : 'Factory starting point');
    if (drag && drag.c === c) return;                     /* still turning: it loads when you let go */
    ppPresetGo(n); return;
  }
  if (id === 'ppmamt'){
    var A = U.armed;
    if (A && A.kind === 'macro'){ var s = ppMacroSlot(U.mkey); if (!s){ ppMacroSay(); return; } s[1] = clamp(Math.round(v * 200 - 100) / 100, -1, 1); ppChanged(); ppMacroSay(); return; }
    if (U.view === 1){ var lay = Math.round(v * 4); if (p.latch && PP.freak.active && lay !== 0 && lay !== PP.freak.layout){ ppSay('Freak hold', 'Return first', 'Release the held layout before changing it'); PP.syncDirty = true; return; }
      if (p.freakLayout !== lay){ p.freakLayout = lay; PP.freak = { active:false, layout:lay, x:0.5, y:0.5, z:0, points:[] }; ppPost(Object.assign({ type:'freak' }, PP.freak)); ppChanged(); } ppMatrixSay(); return; }
    if (U.view === 2){ p.visualMode = Math.round(v * 4); ppChanged(); ppMatrixSay(); return; }
    if (U.row < 0){ PP.syncDirty = true; ppMatrixSay(); return; }
    var d = Math.round(v * 200 - 100) / 100; if (d) p.routes[U.row + ',' + U.col] = d; else p.routes[U.row + ',' + U.col] = 0; ppChanged(); ppMatrixSay(); return;
  }
}
function ppPresetGo(n){
  var L = PP.lib; PP.preset = n;
  if (!n) ppApply(L.patch()); else if (PP.bank[n - 1]) ppApply(ppClone(PP.bank[n - 1])); else { ppSaveSoon(); PP.syncDirty = true; }
}
function ppTurn(c, n){ }
function ppPress(c){
  var p = PP.p, U = PP.ui, L = PP.lib, id = c.id; if (!p || !L){ ppLib(); return; }
  if (c.kind === 'key'){
    var vel = 0.85; if (c._hit){ var lp = PPG.worldToLocal(c._hit.point.clone()); vel = clamp(0.4 + 0.6 * (lp.z - c.zf) / c.len, 0.35, 1); }
    c.note = c.n; mfKeyDown(c.note, vel); return;
  }
  if (c.r != null && c.c != null){                       /* a matrix point: pick it; hold it to clear its routing */
    var cols = [0, 1, 2, 3, 4 + 3 * U.page, 5 + 3 * U.page, 6 + 3 * U.page];
    U.row = c.r; U.col = cols[c.c]; U.mkey = ''; PP.cell = c; PP.cellAt = performance.now(); PP.matDirty = true; PP.syncDirty = true; ppSaveSoon(); ppMatrixSay(); return;
  }
  if (c.as != null){
    var nn = U.page * 3 + c.as;
    if (MF.shift){ U.page = c.as; U.col = 4 + U.page * 3; PP.matDirty = true; ppSaveSoon(); ppSay('Matrix page', ['A', 'B', 'C'][U.page], '3 assignable destinations'); return; }
    if (U.armed && U.armed.kind === 'assign' && U.armed.n === nn){ U.armed = null; ppSaveSoon(); ppMatrixSay(); }
    else { U.armed = { kind:'assign', n:nn }; ppSaveSoon(); ppSay('Assign ' + (nn % 3 + 1), 'Turn a control', 'Press the column button again to cancel'); }
    PP.syncDirty = PP.matDirty = true; return;
  }
  if (c.fxPos != null && /^ppfxh/.test(id)){ PP.headGrab = c; return; }
  var fx = c.fxPos != null ? p.fxOrder[c.fxPos] : -1;
  switch (id){
    case 'ppmuteA': case 'ppmuteB': var j = id === 'ppmuteA' ? 0 : 1; p.mute[j] = !p.mute[j]; ppSay('Engine ' + (j + 1), p.mute[j] ? 'Muted' : 'On', ''); break;
    case 'ppoctdnA': case 'ppoctupA': case 'ppoctdnB': case 'ppoctupB':
      if (U.armed && U.armed.kind === 'macro'){ ppMacroSay(); return; }
      var tk = (id.slice(-1) === 'A' ? 'a' : 'b') + 'Tune'; p.v[tk] = clamp(Math.round(p.v[tk] * 48) + (id.indexOf('up') > 0 ? 12 : -12), 0, 48) / 48; ppSay(ppTitle(tk), ppVal(tk, p.v[tk]), 'Engine ' + (tk[0] === 'a' ? 1 : 2)); break;
    case 'ppftype': ppFilter(([0, 2, 1, 3].indexOf(p.filterMode) + 1) % 4); return;
    case 'ppfled0': case 'ppfled1': case 'ppfled2': case 'ppfled3': ppFilter(+id.slice(-1)); return;
    case 'ppslope': if (p.filterMode !== 0) { ppSay('Filter slope', '12 dB', 'Only the low-pass offers 24 dB'); return; } p.cascade = 1 - p.cascade; ppSay('Filter slope', ['12 dB', '24 dB'][p.cascade], 'OB-Xd low-pass'); break;
    case 'ppfbyp': p.filterOff = !p.filterOff; ppSay('OB-Xd filter', p.filterOff ? 'Bypassed' : 'On', ''); break;
    case 'ppinit': U.page = U.row = U.col = U.view = 0; U.armed = null; U.mkey = ''; PP.preset = 0; ppApply(L.patch()); ppSay('Poly Piglet / Init', 'Ready', 'Turn a control'); return;
    case 'ppsave': if (!PP.preset) PP.preset = 1; PP.bank[PP.preset - 1] = ppClone(p); PP.last = ppClone(p); ppBankSave(); ppSaveSoon(); PP.syncDirty = true; ppSay('Preset', ('0' + PP.preset).slice(-2) + ' · ' + p.name, 'Saved with the room'); return;
    case 'ppload': if (PP.last && ppApply(ppClone(PP.last))) ppSay('Patch', 'Loaded', p.name); else ppSay('Load', 'No saved patch', 'Save stores one with the room'); return;
    case 'ppexp': ppExport(); return;
    case 'ppimp': ppImport(); return;
    case 'pplsel': case 'pplled0': case 'pplled1': U.lfo = id === 'pplsel' ? 1 - U.lfo : +id.slice(-1); PP.syncDirty = true; ppVisAll(); ppSaveSoon(); ppSay('LFO', String(U.lfo + 1), L.waves[p.lfoShape[U.lfo]]); return;
    case 'pptiming': p.timing[U.lfo] = (p.timing[U.lfo] + 1) % 4; ppSay('LFO ' + (U.lfo + 1), L.timingNames[p.timing[U.lfo]], 'Rate uses Hz in Free, divisions in Sync / Note'); break;
    case 'ppshape': U.draw = U.draw >= 0 ? -1 : U.lfo; ppSaveSoon(); PP.scr = { a:'LFO ' + (U.lfo + 1) + ' / Shaper', b:'', c:'Drag on the screen to draw' }; PP.scrDirty = true; return;
    case 'ppcmode': case 'ppcled0': case 'ppcled1': case 'ppcled2': p.cycleMode = id === 'ppcmode' ? (p.cycleMode + 1) % 3 : +id.slice(-1); ppSay('Cycling envelope', ['Env', 'Run', 'Loop'][p.cycleMode], ['ADSD · Hold sets sustain', 'Shared free-running cycle', 'Per-note repeating cycle'][p.cycleMode]); break;
    case 'ppvmode': case 'ppvled0': case 'ppvled1': case 'ppvled2': case 'ppvled3': ppPanic(); p.voiceMode = id === 'ppvmode' ? (p.voiceMode + 1) % 4 : +id.slice(-1); ppSay('Voice mode', ['Mono', 'Poly', 'Para', 'Uni'][p.voiceMode], 'Six-voice engine'); break;
    case 'ppxbyp': p.crossOff = !p.crossOff; ppSay('Cross mod', p.crossOff ? 'Bypassed' : 'On', ''); break;
    case 'ppfreeze': p.freeze = !p.freeze; ppSay('Granular', p.freeze ? 'Frozen' : 'Freeze off', ''); break;
    case 'ppgsync': p.grainMode = 1 - p.grainMode; ppSay('Granular', p.grainMode ? 'Clocked' : 'Free', 'Sync'); break;
    case 'ppgbyp': p.grainOff = !p.grainOff; ppSay('Granular', p.grainOff ? 'Bypassed' : 'On', ''); break;
    case 'ppfxoff': p.fxOff = !p.fxOff; ppSay('Output', p.fxOff ? 'All FX bypassed' : 'FX on', ''); break;
    case 'ppmview': U.view = U.view === 0 ? 2 : 0; PP.syncDirty = PP.matDirty = true; ppVisAll(); ppSaveSoon(); ppMatrixSay(); return;
    case 'ppfreak': if (PP.freakDrag){ p.latch = !p.latch; break; } U.view = U.view === 1 ? 2 : 1; PP.syncDirty = PP.matDirty = true; ppVisAll(); ppSaveSoon(); ppMatrixSay(); return;
    case 'ppM1': case 'ppM2': var mi = +id.slice(-1) - 1;
      if (U.armed && U.armed.kind === 'macro' && U.armed.n === mi){ U.armed = null; U.mkey = ''; ppSay('Macro ' + (mi + 1), 'Assigned', 'Use Freak Control to play the macro'); }
      else { U.mkey = ''; U.armed = { kind:'macro', n:mi }; U.view = 0; ppVisAll(); ppMacroSay(); }
      PP.syncDirty = PP.matDirty = true; ppSaveSoon(); return;
    case 'ppmac1': case 'ppmac2': var m2 = +id.slice(-1) - 1; U.view = 1; p.freakLayout = 0; ppVisAll(); ppSay('Macro ' + (m2 + 1), Math.round(p.xy[m2] * 100) + '%', 'Drag X for M1, Y for M2'); break;
    case 'pphold': p.latch = !p.latch; ppMatrixSay(); break;
    case 'ppreturn': p.latch = false; p.xy = [0, 0]; PP.freak = { active:false, layout:p.freakLayout, x:0.5, y:0.5, z:0, points:[] }; ppPost(Object.assign({ type:'freak' }, PP.freak)); ppMatrixSay(); break;
    case 'pppad': PP.freakDrag = true; ppPad(true); return;
    case 'ppoled': if (U.draw >= 0) PP.drawing = { prev:null }; return;
    case 'ppabout': try { window.open(PPDIR + 'about.txt', '_blank', 'noopener'); } catch (e) {} ppSay('Poly Piglet', 'by Nigel Perera', 'About and licences open in a new tab'); return;
    default:
      if (/^ppfxms\d|^ppfxsy\d/.test(id)){ p.fxSlotSync[fx] = id.indexOf('sy') > 0; ppSay('Effect ' + (fx + 1), p.fxSlotSync[fx] ? 'Sync' : 'ms', 'Delay timing'); break; }
      return;
  }
  ppChanged();
}
function ppFilter(n){ var p = PP.p, m = [0, 2, 1, 3][n]; p.filterMode = m; if (m !== 0) p.cascade = 0; ppChanged(); ppSay('OB-Xd type', ['Low-pass', 'Band-pass', 'High-pass', 'Notch'][n], '12 dB multimode · LP also offers 24 dB'); }
function ppRelease(c){
  if (c.kind === 'key'){ if (c.note != null){ mfKeyUp(c.note); c.note = null; } return; }
  if (PP.cell === c) PP.cell = null;
  if (c.id === 'pppad'){ PP.freakDrag = false; ppPad(false); return; }
  if (c.id === 'ppoled'){ PP.drawing = null; return; }
  if (PP.headGrab === c){                                /* an effect slot let go of: over another slot it moves there, otherwise one place right */
    PP.headGrab = null; var t = ctlOf(curAim()), from = c.fxPos, to = t && t.pp && /^ppfxh/.test(t.id) ? t.fxPos : (from + 1) % 3, o = PP.p.fxOrder;
    if (to !== from){ var s = o.splice(from, 1)[0]; o.splice(to, 0, s); ppChanged(); ppVisAll(); ppSay('Effect ' + (s + 1), 'Slot ' + (to + 1) + ' of 3', 'Effects run left to right'); }
  }
}
/* the Freak Control pad and the Shaper drawing follow the pointer while held */
var ppV2 = new THREE.Vector2();
function ppPointAt(mesh){
  if (locked) ppV2.set(0, 0); else ppV2.set(pointer.x, pointer.y);
  ray.setFromCamera(ppV2, camera); var h = ray.intersectObject(mesh, false)[0]; if (!h) return null;
  var lp = PPG.worldToLocal(h.point.clone()); return { x:lp.x / PPQ + PPL.w / 2, y:lp.z / PPQ + PPL.h / 2 };
}
function ppPad(down){
  var p = PP.p, c = PPN.pppad;
  if (!down){
    if (p.latch) return;
    if (p.freakLayout === 0){ p.xy = [0, 0]; ppChanged(); }
    else { PP.freak = { active:false, layout:p.freakLayout, x:0.5, y:0.5, z:0, points:[] }; ppPost(Object.assign({ type:'freak' }, PP.freak)); ppSaveSoon(); }
    PP.matDirty = true; return;
  }
  var pt = ppPointAt(c.hit); if (!pt) return; var r = c.el.r, x = clamp((pt.x - r[0]) / r[2], 0, 1), y = clamp(1 - (pt.y - r[1]) / r[3], 0, 1);
  if (p.freakLayout === 0){ p.xy = [x, y]; ppChanged(); ppSay('M1 X / M2 Y', Math.round(x * 100) + '% / ' + Math.round(y * 100) + '%', 'Hold keeps the position'); }
  else { PP.freak = { active:true, layout:p.freakLayout, x:x, y:y, z:PP.freak.z || 0, points:[{ x:x, y:y, z:0 }] }; ppPost(Object.assign({ type:'freak' }, PP.freak)); ppSaveSoon();
    ppSay(PP.lib.freakNames[p.freakLayout], Math.round((x - 0.5) * 200) + ' / ' + Math.round((y - 0.5) * 200), 'X / Y'); }
  PP.matDirty = true;
}
function ppDraw(){
  var c = PPN.ppoled, pt = ppPointAt(c.hit), j = PP.ui.draw; if (!pt || j < 0) return; var r = c.el.r, p = PP.p;
  var i = clamp(Math.round((pt.x - r[0]) / r[2] * 7), 0, 7), y = clamp(1 - 2 * (pt.y - r[1]) / r[3], -1, 1), pr = PP.drawing.prev;
  if (pr && pr.i !== i) for (var n = Math.min(i, pr.i); n <= Math.max(i, pr.i); n++) p.curves[j][n] = pr.y + (y - pr.y) * (n - pr.i) / (i - pr.i);
  p.curves[j][i] = y; PP.drawing.prev = { i:i, y:y }; ppChanged();
}
function ppExport(){
  try { var a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(PP.p, null, 2)], { type:'application/json' })); a.href = u; a.download = (PP.p.name || 'Poly Piglet') + '.silt49.json'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(u); a.remove(); }, 1500); toast('Patch saved to ' + a.download); } catch (e) { toast('Could not export the patch'); }
}
function ppImport(){
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none'; document.body.appendChild(inp);
  inp.addEventListener('change', function(){ var f = inp.files && inp.files[0]; inp.remove(); if (!f) return; var rd = new FileReader();
    rd.onload = function(){ var q = null; try { q = PP.lib.migrate(JSON.parse(rd.result)); } catch (e) {} if (typeof MP !== 'undefined' && MP) MP.inputAt = performance.now();
      if (q && ppApply(q)){ ppSay('Import', q.name || 'Patch', 'Loaded for the whole room'); toast((q.name || 'Patch') + ' loaded on the Poly Piglet'); } else toast('That file is not a Poly Piglet patch'); };
    rd.readAsText(f); });
  if (typeof releaseLock === 'function') releaseLock(); inp.click();
}
function ppPaged(c){ return c.id === 'pppreset' || c.id === 'ppmamt' || c.id === 'pplrate' || c.id === 'pplwave' || c.fxPos != null || !!PP.ui.armed; }      /* their meaning depends on what is selected: the machine's state carries them */
function ppLabel(c){
  if (c.kind === 'key'){ return NOTEN[c.n % 12] + (Math.floor(c.n / 12) - 1); }
  if (!PP.p || !PP.lib) return c.name;
  var k = ppParam(c);
  if (k) return ppTitle(k) + ' ' + ppVal(k, ppShown(k)) + ' · drag or scroll';
  if (c.kind === 'knob'){ var n = c.detents ? Math.round(c.v * c.detents) : 0, L = PP.lib, p = PP.p;
    if (c.id === 'ppmodelA' || c.id === 'ppmodelB') return c.name + ': ' + L.modelNames[n];
    if (c.id === 'ppcross') return 'Cross mod type: ' + L.crossNames[n];
    if (c.id === 'pplwave') return 'LFO ' + (PP.ui.lfo + 1) + ' wave: ' + L.waves[n];
    if (c.fxPos != null) return 'Effect ' + (p.fxOrder[c.fxPos] + 1) + ' type: ' + L.effectCatalog[n].name;
    if (c.id === 'pppreset') return 'Preset: ' + (n ? n + ' ' + ((PP.bank[n - 1] || {}).name || '(empty)') : 'Init') + ' · loads when you let go';
    if (c.id === 'ppmamt') return 'Amount · drag or scroll';
  }
  if (c.r != null && c.c != null) return PP.lib.rowNames[c.r] + ' → column ' + (c.c + 1) + ' · click to pick, hold to clear';
  if (c.as != null) return c.name + ' · click, then turn a knob · Shift-click: page ' + ['A', 'B', 'C'][c.as];
  if (c.kind === 'fader') return c.name;
  return c.name;
}

/* ================= every frame ================= */
var ppTexts = { fx:-1 };
function ppUpdate(now, dt){
  if (!PP.lib){ ppLib(); return; }
  if (!PP.p) PP.p = PP.lib.patch();
  if (AU.ready && !PP.node) ppAudio();                                /* sound is on: have the engine ready before the first note */
  if (PP.dirty) ppSend();
  if (PP.syncDirty) ppSync();
  var p = PP.p, U = PP.ui, t = ac ? ac.currentTime : 0, k, c;
  /* the pitch strip springs back */
  var pb = PPN.pppitch; if (!(drag && drag.c === pb) && Math.abs(pb.v - 0.5) > 0.002){ pb.v = lerp(pb.v, 0.5, 1 - Math.exp(-dt * 14)); if (Math.abs(pb.v - 0.5) < 0.003) pb.v = 0.5; pb.show(); if (PP.node) try { PP.node.setController('bend', (pb.v - 0.5) * 2); } catch (e) {} }
  if (PP.freakDrag && pressed === PPN.pppad) ppPad(true);
  if (PP.drawing && pressed === PPN.ppoled) ppDraw();
  if (PP.cell && pressed === PP.cell && now - PP.cellAt > 550){ delete p.routes[PP.cell.r + ',' + [0, 1, 2, 3, 4 + 3 * U.page, 5 + 3 * U.page, 6 + 3 * U.page][PP.cell.c]]; U.row = U.col = -1; PP.cell = null; ppChanged(); ppSay('Mod matrix', 'Routing cleared', 'Select a point'); }
  Object.keys(PP.seq).forEach(function(id){ if (PP.seq[id].off < t - 0.05) delete PP.seq[id]; });
  /* buttons and lights */
  var N = PPN, A = U.armed;
  N.ppmuteA.set(p.mute[0]); N.ppmuteB.set(p.mute[1]); N.ppfbyp.set(p.filterOff); N.ppxbyp.set(p.crossOff); N.ppfreeze.set(p.freeze); N.ppgsync.set(!!p.grainMode); N.ppgbyp.set(p.grainOff); N.ppfxoff.set(p.fxOff);
  N.ppslope.set(false, p.filterMode === 0 ? ['12 dB', '24 dB'][p.cascade] : '12 dB', p.filterMode !== 0);
  N.pptiming.set(false, PP.lib.timingNames[p.timing[U.lfo]]); N.ppshape.set(U.draw >= 0);
  [0, 1, 2, 3].forEach(function(i){ N['ppfled' + i].set([0, 2, 1, 3][i] === p.filterMode); N['ppvled' + i].set(p.voiceMode === i); if (i < 3) N['ppcled' + i].set(p.cycleMode === i); if (i < 2) N['pplled' + i].set(U.lfo === i); });
  [0, 1, 2].forEach(function(i){ N['ppas' + i].set(!!A && A.kind === 'assign' && A.n === U.page * 3 + i); var s = p.fxOrder[i]; N['ppfxms' + i].set(!p.fxSlotSync[s]); N['ppfxsy' + i].set(!!p.fxSlotSync[s]); });
  N.ppmview.set(U.view === 0); N.ppfreak.set(U.view === 1); N.ppM1.set(!!A && A.kind === 'macro' && A.n === 0); N.ppM2.set(!!A && A.kind === 'macro' && A.n === 1); N.pphold.set(p.latch);
  ['ppftype', 'pplsel', 'ppcmode', 'ppvmode'].forEach(function(id){ var b = N[id]; b.set(!!b.down); });
  Object.keys(N).forEach(function(id){ c = N[id]; if (c.kind === 'btn' && c.m && c.m.isMesh){ var ty = c.y0 - (c.down ? 0.0015 : 0); if (c.m.position.y !== ty) c.m.position.y = ty; } });
  /* keys glow while they sound */
  var lit = {}; Object.keys(PP.held).forEach(function(id){ lit[PP.held[id].n] = 1; }); Object.keys(PP.seq).forEach(function(id){ var s = PP.seq[id]; if (s.t <= t && s.off > t) lit[s.n] = 1; });
  PPKEYS.forEach(function(c){ var on = c.down || lit[c.n]; c.glow = lerp(c.glow, on ? 1 : 0, 1 - Math.exp(-dt * 30)); c.m.position.y = c.y0 - c.glow * 0.006;
    c.mat.emissive.setHex(c.base).lerp(PPKC, clamp(c.glow * 0.9 + (c.hov ? 0.12 : 0), 0, 0.9)); c.mat.color.copy(c.col0).multiplyScalar(1 - c.glow * 0.8); });      /* a sounding key turns coral, as on his panel */
  if (U.view === 2 || U.view === 1 || PP.matDirty) ppPaintMatrix(now);
  if (PP.headDirty) ppPaintHeads();
  if (PP.scrDirty) ppPaintScreen();
}
var PPKC = new THREE.Color(0xE89C83);
function ppPaintScreen(){
  PP.scrDirty = false; var S = PPSCR, g = S.g, w = S.cv.width, h = S.cv.height, s = S.s * PPK, U = PP.ui;
  g.fillStyle = '#8F84A0'; g.fillRect(0, 0, w, h); g.fillStyle = '#060608'; g.fillRect(3 * s, 3 * s, w - 6 * s, h - 6 * s);
  g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = PPCOL.cream;
  g.font = ppFont(9 * s, false); g.fillText(PP.scr.a.toUpperCase(), 10 * s, 11 * s, w - 20 * s);
  g.font = ppFont(17 * s, false); g.fillText(PP.scr.b, 10 * s, 29 * s, w - 20 * s);
  g.fillStyle = '#BDB8A7'; g.font = ppFont(9 * s, false); if (U.draw < 0) g.fillText(PP.scr.c, 10 * s, 55 * s, w - 20 * s);
  if (U.draw >= 0 && PP.p && PP.lib){            /* the Shaper wave, drawn where you drag */
    var cu = PP.p.curves[U.draw], x0 = 10 * s, x1 = w - 10 * s, yc = h * 0.62, yh = h * 0.28;
    g.strokeStyle = '#DEC4D2'; g.lineWidth = 2 * s; g.beginPath();
    for (var i = 0; i <= 80; i++){ var y = PP.lib.wave(i / 80, 8, cu, 0, 0); if (i) g.lineTo(x0 + (x1 - x0) * i / 80, yc - y * yh); else g.moveTo(x0, yc - y * yh); } g.stroke();
    g.fillStyle = PPCOL.cyan; for (var j = 0; j < 8; j++){ g.beginPath(); g.arc(x0 + (x1 - x0) * j / 7, yc - cu[j] * yh, 3 * s, 0, 7); g.fill(); }
  }
  S.t.needsUpdate = true;
}
function ppPaintHeads(){
  PP.headDirty = false; if (!PP.p) return;
  PPHEAD.forEach(function(H, k){ var g = H.g, w = H.cv.width, h = H.cv.height, s = H.s * PPK, slot = PP.p.fxOrder[k];
    g.clearRect(0, 0, w, h); g.fillStyle = PPCOL.gold; g.fillRect(0, 0, w, h); g.fillStyle = PPCOL.dark; g.font = ppFont(11 * s, true); g.textBaseline = 'middle'; g.textAlign = 'left';
    var txt = 'EFFECT ' + (slot + 1), x = 6 * s; for (var i = 0; i < txt.length; i++){ g.fillText(txt[i], x, h / 2 + s); x += g.measureText(txt[i]).width + 0.5 * s; }
    if (PPN['ppfxh' + k].hov){ g.strokeStyle = PPCOL.lilac; g.lineWidth = 2 * s; g.strokeRect(1, 1, w - 2, h - 2); }
    H.t.needsUpdate = true; });
}
function ppPaintMatrix(now){
  PP.matDirty = false; if (!PP.p || !PP.lib) return;
  var M2 = PPMAT, g = M2.g, s = M2.s, R0 = M2.r, p = PP.p, U = PP.ui, L = PP.lib, view = U.view;
  function X(px){ return (px - R0[0]) * s; } function Y(py){ return (py - R0[1]) * s; }
  g.clearRect(0, 0, M2.cv.width, M2.cv.height);
  var pg = ppEl('pppage').r; g.fillStyle = PPCOL.cream; g.font = ppFont(8 * PPK * s, false); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Page ' + ['A', 'B', 'C'][U.page], X(pg[0] + pg[2] / 2), Y(pg[1] + pg[3] / 2));
  g.strokeStyle = PPCOL.cream; g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(X(pg[0] - 40 * PPK), Y(pg[1] - 2 * PPK)); g.lineTo(X(pg[0] + pg[2] + 40 * PPK), Y(pg[1] - 2 * PPK)); g.stroke();
  var cols = [0, 1, 2, 3, 4 + 3 * U.page, 5 + 3 * U.page, 6 + 3 * U.page], perf = view === 1, x = view === 1 ? (p.freakLayout === 0 ? p.xy[0] : PP.freak.x) : 0, y = view === 1 ? (p.freakLayout === 0 ? p.xy[1] : PP.freak.y) : 0;
  for (var i = 0; i < 7; i++){
    var h = ppEl('ppmcol' + i).r, cI = cols[i], name = i < 4 ? ['Pitch', 'Wave 1', 'Timbre 1', 'Cutoff'][i] : (p.assign[cI - 4] ? ppTitle(p.assign[cI - 4]) : 'Assign ' + (i - 3));
    g.fillStyle = U.col === cI && !perf ? '#FFFFFF' : PPCOL.cream; g.font = ppFont(7.5 * PPK * s, U.col === cI && !perf); g.fillText(name, X(h[0] + h[2] / 2), Y(h[1] + h[3] / 2), h[2] * s * 1.1);
    var rr = ppEl('ppmrow' + i).r; g.textAlign = 'left'; g.fillStyle = U.row === i && !perf ? '#FFFFFF' : PPCOL.cream; g.font = ppFont(7.5 * PPK * s, U.row === i && !perf); g.fillText(L.rowNames[i], X(rr[0]), Y(rr[1] + rr[3] / 2)); g.textAlign = 'center';
  }
  var t = now / 1000, lvl = PP.data && PP.data.peak || 0;
  for (var r = 0; r < 7; r++) for (var c = 0; c < 7; c++){
    var e = ppEl('ppm' + r + '_' + c).r, cx = X(e[0] + e[2] / 2), cy = Y(e[1] + e[3] / 2), col = cols[c], d = p.routes[r + ',' + col] || 0, sel = r === U.row && col === U.col, axis = r === U.row || col === U.col;
    var tr = PPCOL.trace, led = '#35343D', ps = PPK * s, hv = PPN['ppm' + r + '_' + c].hov;
    if (view === 0){ if (axis) tr = '#C4A5E0'; if (sel){ tr = '#F0DAFF'; led = '#EDE6FF'; } else if (d) led = d > 0 ? 'rgba(90,214,232,' + Math.max(0.2, Math.abs(d)) + ')' : 'rgba(166,236,178,' + Math.max(0.2, Math.abs(d)) + ')'; else if (axis) led = '#BFA2DB'; }
    else if (view === 2){ tr = '#524E5B'; var dist = Math.hypot(c - 3, r - 3), m = L.visualNames[p.visualMode], q = 0;
      if (p.visualMode === 0) q = clamp(lvl * 6 - (6 - r) * 0.08 + 0.15 * Math.sin(t * 4 + c), 0, 1); else if (p.visualMode === 1) q = (Math.sin(c * 0.7 + r * 0.6 - t) + 1) * 0.35;
      else if (p.visualMode === 2) q = Math.max(0, 0.6 - Math.abs(dist - 2 - Math.sin(t) * 0.5) * 0.5); else if (p.visualMode === 3) q = Math.sin(Math.floor(t * 8) * 13 + c * 33 + r * 17) > 0.85 ? 0.85 : 0;
      led = 'rgba(100,211,234,' + q.toFixed(3) + ')'; }
    else { var ax = r === 6 - Math.round(y * 6) || c === Math.round(x * 6); tr = ax ? '#C4A5E0' : PPCOL.trace; led = 'rgba(204,175,236,' + (ax ? 0.9 : 0.08) + ')'; }
    g.strokeStyle = tr; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(X(e[0]), cy); g.lineTo(X(e[0] + e[2]), cy); g.moveTo(cx, Y(e[1])); g.lineTo(cx, Y(e[1] + e[3])); g.stroke();
    g.fillStyle = '#28272E'; g.fillRect(cx - 8 * ps, cy - 8 * ps, 16 * ps, 16 * ps); g.fillStyle = '#28272E'; g.fillRect(cx - 5 * ps, cy - 5 * ps, 10 * ps, 10 * ps);
    g.strokeStyle = hv && view !== 1 ? '#90F0A8' : tr; g.lineWidth = 1 * ps; g.strokeRect(cx - 5 * ps, cy - 5 * ps, 10 * ps, 10 * ps);
    g.fillStyle = led; g.shadowColor = led; g.shadowBlur = 5 * ps; g.fillRect(cx - 2 * ps, cy - 2 * ps, 4 * ps, 4 * ps); g.shadowBlur = 0;
  }
  if (view === 1){                                        /* the pad: its crosshair and dot */
    var pd = ppEl('pppad').r, px0 = X(pd[0]), py0 = Y(pd[1]), pw = pd[2] * s, ph = pd[3] * s, dx = px0 + x * pw, dy = py0 + (1 - y) * ph;
    g.globalAlpha = 0.8; g.fillStyle = '#CFB5ED'; g.fillRect(px0, dy, pw, 1 * s); g.fillRect(dx, py0, 1 * s, ph); g.globalAlpha = 1;
    g.fillStyle = 'rgba(233,211,255,.13)'; g.beginPath(); g.arc(dx, dy, 11 * PPK * s, 0, 7); g.fill();
    g.fillStyle = PPCOL.cyan; g.strokeStyle = PPCOL.lilac; g.lineWidth = 2 * PPK * s; g.beginPath(); g.arc(dx, dy, 6 * PPK * s, 0, 7); g.fill(); g.stroke();
    if (p.freakLayout >= 3){ g.fillStyle = PPCOL.cream; g.font = ppFont(9 * PPK * s, true); [['A', 0, 0], ['B', 1, 0], ['C', 0, 1], ['D', 1, 1]].forEach(function(a){ g.fillText(a[0], px0 + (a[1] ? pw - 10 * PPK * s : 10 * PPK * s), py0 + (a[2] ? ph - 10 * PPK * s : 10 * PPK * s)); }); }
  }
  M2.t.needsUpdate = true;
}
/* hovering an effect header or a matrix point redraws it */
Object.keys(PPN).forEach(function(id){ var c = PPN[id]; if (/^ppfxh/.test(id)) c.onHover = function(){ PP.headDirty = true; }; if (c.r != null && c.c != null) c.onHover = function(){ PP.matDirty = true; }; });

/* ================= joining the old Poly Piglet's functions: the face a control belongs to, or the engine in use, decides ================= */
var mfKeyDown0 = mfKeyDown, mfKeyUp0 = mfKeyUp, mfNoteAt0 = mfNoteAt, mfAudio0 = mfAudio, mfUpdate0 = mfUpdate, mfClock0 = mfClock, mfOnStart0 = mfOnStart, mfOnStop0 = mfOnStop, mfTempo0 = mfTempo;
var mfLabel0 = mfLabel, mfPress0 = mfPress, mfRelease0 = mfRelease, mfCtl0 = mfCtl, mfTurn0 = mfTurn;
mfKeyDown = function(n, vel){ if (PP.on) return ppKeyDown(n, vel); return mfKeyDown0(n, vel); };
mfKeyUp = function(n){ if (PP.on) return ppKeyUp(n); return mfKeyUp0(n); };
mfNoteAt = function(n, vel, t, dur){ if (PP.on) return ppNoteAt(n, vel, t, dur); return mfNoteAt0(n, vel, t, dur); };
mfAudio = function(){ if (PP.on) return ppAudio(); return mfAudio0(); };
mfUpdate = function(now, dt){ var d = PP.on ? 0.72 : 0.69; if (DEVS.mf.d !== d) DEVS.mf.d = d; if (PP.on) return ppUpdate(now, dt); return mfUpdate0(now, dt); };
mfClock = function(t, N, sd, sw){ if (PP.on) return; return mfClock0(t, N, sd, sw); };
mfOnStart = function(){ if (PP.on) return; return mfOnStart0(); };
mfOnStop = function(){ if (PP.on) return ppStop(); return mfOnStop0(); };
mfTempo = function(){ ppTempo(); return mfTempo0(); };
mfLabel = function(c){ return c.pp ? ppLabel(c) : mfLabel0(c); };
mfPress = function(c){ if (c.pp) return ppPress(c); return mfPress0(c); };
mfRelease = function(c){ if (c.pp) return ppRelease(c); return mfRelease0(c); };
mfCtl = function(c){ if (c.pp) return ppCtl(c); return mfCtl0(c); };
mfTurn = function(c, n){ if (c.pp) return ppTurn(c, n); return mfTurn0(c, n); };
window.addEventListener('blur', function(){ if (PP.on) Object.keys(PP.held).forEach(function(id){ ppKeyUp(PP.held[id].n); }); });      /* a key held when the window lost focus is let go */
ppRestore(); ppLib();
