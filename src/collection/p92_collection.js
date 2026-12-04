
/* ================= COLLECTION PAGE ONLY: the instrument viewer =================
   Built into public/collection.html from a copy of the room's code (see build.py). Every instrument is the real model from the room,
   lifted off its table and floated in front of the camera in the empty, dark studio. Nothing here runs in the main room. */
(function(){
  var ITEMS = [
    { k:'tr', name:'DRUMBU-8', date:'2026-11-27', desc:'The drum machine and master clock of the room. Everything starts, stops and follows its tempo. Five skins, and every variation keeps its own settings.' },
    { k:'sn0', name:'Serpent', date:'2026-11-27', desc:'Step sequencer, one beside every synth. Four patterns, note recording and overdub, and a lane for the chance that each step plays.' },
    { k:'mf', name:'Poly Piglet', date:'2026-12-04', desc:'Nigel Perera’s poly synth. Character, Delay, Reverb and Movement effects, Swinedrive, and a pig on the screen that pulls faces in time.' },
    { k:'bs', name:'Bass Ghost', date:'2026-11-29', desc:'Mono bass synth with keys.' },
    { k:'am', name:'Hex Mantis', date:'2026-11-30', desc:'Six-voice poly module with seven coloured pages and a screen for every knob.' },
    { k:'mb', name:'Brainblip', date:'2026-11-30', desc:'Small mono bass box. Envelopes, filter, oscillators and an LFO on one pink brain.' },
    { k:'mc', name:'Chordfrog', date:'2026-11-29', desc:'Amphibious harmony generator: one key plays a whole chord, and HOLD keeps it going.' },
    { k:'sc', name:'Skratch Box', date:'2026-11-29', desc:'Scratch sampler with a spinning platter and no crossfader.' },
    { k:'mx', name:'JBMX-10', date:'2026-11-28', desc:'The mixer: a channel for every instrument with three-band EQ, two sends, a mute and a fader each, and a master.' },
    { k:'ec', part:0, name:'Echo Jelly', date:'2026-11-27', desc:'The delay on Send A. Time, repeat, tone and level, and a jellyfish floating off into its own echoes.' },
    { k:'ec', part:1, name:'Beeverb', date:'2026-11-27', desc:'The reverb on Send B. Size, decay, density and a bee buzzing round a very big room.' },
    { k:'ec', part:2, name:'Scenester', date:'2026-11-28', desc:'Scene recorder. Stores whole-room scenes from 1 to 32 bars and chains them.' },
    { k:'zk', name:'Kit synth', date:'2026-11-18', desc:'Drum-voice synth. Its new skin is still to come.' },
    { k:'sh', name:'Shru synth', date:'2026-11-18', desc:'Synth. Its new skin is still to come.' },
    { k:'tp', name:'Tape sampler', date:'2026-11-18', desc:'Tape loop sampler that records the room. Its new skin is still to come.' }
  ].filter(function(it){ return DEVS[it.k] && DEVS[it.k].g; });
  /* the room thins out far instruments (hides small parts, swaps panels for small pictures) by where they stand on the tables.
     Here an instrument is lifted right up to the eye, so everything stays whole and sharp. */
  texLodUpdate = function(){};
  lodUpdate = function(){ for (var i = 0; i < LOD.length; i++){ var L = LOD[i]; if (!L.on){ L.on = true; L.det.visible = true; } } };
  var LEAN_PER_PX = 0.06, LEAN_MAX = 12, HOVER_SCALE = 1.07;      /* the brief says 1 degree a pixel for a card; a synth is far wider, so it is scaled */
  var EYE = new THREE.Vector3(0, 1.42, 5.15), LOOK = new THREE.Vector3(0, 1.3, ROOM.z0), DIST = 2.2;

  /* ---- the page around the 3D view: the room's own HUD is hidden, ours sits on top ---- */
  var css = document.createElement('style');
  css.textContent = 'body>*:not(#view):not(#jbc):not(#loading):not(script):not(style){display:none!important}' +
    '#jbc{position:fixed;inset:0;z-index:4;font:13px/1.45 Inconsolata,ui-monospace,monospace;color:#D8D8D8;-webkit-user-select:none;user-select:none}' +
    '#jbcHit{position:absolute;inset:0;touch-action:pinch-zoom}' +
    '.jbcTop{position:absolute;top:max(14px,env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));display:flex;gap:8px}' +
    '.jbcPill{display:flex;align-items:center;gap:9px;min-height:40px;padding:0 14px;background:rgba(6,7,10,.62);border:1px solid rgba(216,216,216,.18);border-radius:10px;color:#D8D8D8;font:inherit;letter-spacing:.06em;cursor:pointer;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
    '.jbcPill i{width:8px;height:8px;border-radius:2px;background:#3a3f48}.jbcPill[aria-pressed=true] i{background:#90F0A8;box-shadow:0 0 8px #90F0A8}' +
    '.jbcPill:hover,.jbcArw:hover{border-color:rgba(144,240,168,.6)}' +
    '.jbcArw{position:absolute;top:46%;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:rgba(6,7,10,.62);border:1px solid rgba(216,216,216,.18);cursor:pointer;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
    '.jbcArw svg{width:18px;height:18px;fill:#D8D8D8}#jbcPrev{left:max(18px,env(safe-area-inset-left,0px))}#jbcNext{right:max(18px,env(safe-area-inset-right,0px))}' +
    '.jbcArw:active{transform:scale(.92)}button:focus-visible{outline:2px solid #90F0A8;outline-offset:2px}' +
    '.jbcInfo{position:absolute;left:50%;transform:translateX(-50%);bottom:max(26px,calc(env(safe-area-inset-bottom,0px) + 14px));width:min(640px,88vw);text-align:center;pointer-events:none}' +
    '.jbcInfo h1{margin:0;font:400 clamp(30px,5vw,48px)/1 "Pixel Game",monospace;color:#fff;letter-spacing:.02em;text-shadow:0 0 18px rgba(255,255,255,.18)}' +
    '.jbcDate{margin-top:8px;font-size:12px;letter-spacing:.14em;color:rgba(216,216,216,.5)}' +
    '.jbcDesc{margin:10px auto 0;max-width:520px;font:19px/1.25 "Merchant Copy","Courier New",monospace;color:rgba(216,216,216,.82)}' +
    '.jbcInfo.in{animation:jbcIn .5s cubic-bezier(.2,.9,.3,1)}@keyframes jbcIn{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}' +
    '.jbcDots{position:absolute;left:50%;transform:translateX(-50%);top:max(26px,env(safe-area-inset-top,0px));display:flex;gap:7px}' +
    '.jbcDots b{width:6px;height:6px;border-radius:1px;background:rgba(216,216,216,.22);transition:background .2s,transform .2s}.jbcDots b.on{background:#fff;transform:scale(1.35)}' +
    '@media(max-width:640px){.jbcArw{top:auto;bottom:max(150px,calc(env(safe-area-inset-bottom,0px) + 150px))}.jbcDots{top:auto;bottom:max(168px,calc(env(safe-area-inset-bottom,0px) + 168px))}.jbcDesc{font-size:17px}.jbcTop{left:max(12px,env(safe-area-inset-left,0px));right:auto}}' +
    '@media(prefers-reduced-motion:reduce){.jbcInfo.in{animation:none}}';
  document.head.appendChild(css);
  var ui = document.createElement('div'); ui.id = 'jbc';
  var arrow = function(d){ return '<svg viewBox="0 0 10 10"><path d="' + (d < 0 ? 'M7 0L2 5l5 5V8L4 5l3-3z' : 'M3 0l5 5-5 5V8l3-3-3-3z') + '"/></svg>'; };
  ui.innerHTML = '<div id="jbcHit" aria-label="Point at the instrument to tilt it, scroll to zoom"></div>' +
    '<div class="jbcDots" id="jbcDots">' + ITEMS.map(function(){ return '<b></b>'; }).join('') + '</div>' +
    '<div class="jbcTop"><button class="jbcPill" id="jbcSnd" aria-pressed="true"><i></i>SOUND</button></div>' +
    '<button class="jbcArw" id="jbcPrev" aria-label="Previous instrument">' + arrow(-1) + '</button><button class="jbcArw" id="jbcNext" aria-label="Next instrument">' + arrow(1) + '</button>' +
    '<div class="jbcInfo" id="jbcInfo" aria-live="polite"><h1 id="jbcName"></h1><div class="jbcDate" id="jbcDate"></div><p class="jbcDesc" id="jbcDesc"></p></div>';
  document.body.appendChild(ui);
  var $ = function(id){ return document.getElementById(id); };

  /* ---- the empty room: only the shell from p1_room stays; everything else is put away each frame (the room's own code may show things again) ---- */
  var KEEP = new Set(JBC_SHELL);
  var hold = new THREE.Group(), tiltG = new THREE.Group(), spinG = new THREE.Group(), centG = new THREE.Group();
  hold.add(spinG); spinG.add(tiltG); tiltG.add(centG);      /* turns on its upright axis, stood up facing the camera */ scene.add(hold); KEEP.add(hold);
  var key = new THREE.DirectionalLight(0xFFF1E4, 0.9), fill = new THREE.PointLight(0x7FA8FF, 0.5, 5, 1.6), rimA = new THREE.PointLight(0xFF3C7A, 1.4, 4, 1.6), rimB = new THREE.PointLight(0x30A8F0, 1.0, 4, 1.6);
  [key, key.target, fill, rimA, rimB].forEach(function(l){ scene.add(l); KEEP.add(l); });
  function emptyRoom(){ var c = scene.children; for (var i = 0; i < c.length; i++){ var o = c[i]; if (!KEEP.has(o) && o.visible) o.visible = false; } }

  var LAMP = new THREE.Vector3();      /* the key light: in front, up and to the left */
  var tmp = new THREE.Vector3();

  /* ---- lifting an instrument off its table ---- */
  function isTable(m){ var ms = Array.isArray(m.material) ? m.material : [m.material]; return ms.some(function(x){ return x === tableMat || x === metalMat; }); }
  function shown(m, top){ for (var o = m; o && o !== top; o = o.parent) if (!o.visible) return false; return true; }
  var cur = null, items = {};
  function lift(i){
    var it = ITEMS[i], D = DEVS[it.k], G = null;
    /* the instrument is its tilted group: either the one the room registered, or the tilted child of its upright stand group */
    if (D.g.rotation.x !== 0 || D.g.parent !== scene) G = D.g;
    else { D.g.children.forEach(function(c){ if (c.isGroup && c.rotation.x !== 0) G = c; }); if (!G) for (var c = D.g.children.length - 1; c >= 0; c--) if (D.g.children[c].isGroup){ G = D.g.children[c]; break; } }
    if (!G) G = D.g;
    var rec0 = [];
    if (it.part !== undefined){      /* the echo, reverb and scenes boxes share one case: show just this one, picked by how far down the case each part sits */
      var CEN = [0, RVOFF, SCOFF];
      ECG.updateMatrixWorld(true); var einv = new THREE.Matrix4().copy(ECG.matrixWorld).invert(), em = new THREE.Matrix4(), ev = new THREE.Vector3();
      ECG.traverse(function(o){ if (!o.isMesh || !o.visible || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        o.geometry.boundingBox.getCenter(ev).applyMatrix4(em.multiplyMatrices(einv, o.matrixWorld)); var best = 0;
        for (var q = 1; q < 3; q++) if (Math.abs(ev.z - CEN[q]) < Math.abs(ev.z - CEN[best])) best = q;
        if (best !== it.part){ o.visible = false; rec0.push(o); } });
    }
    var rec = { G:G, parent:G.parent, pos:G.position.clone(), quat:G.quaternion.clone(), scl:G.scale.clone(), hidden:rec0, shadows:[] };
    centG.add(G); G.position.set(0, 0, 0); G.quaternion.identity(); G.scale.set(1, 1, 1);
    G.traverse(function(m){ if (!m.isMesh) return; if (isTable(m) && m.visible){ m.visible = false; rec.hidden.push(m); }
      rec.shadows.push([m, m.castShadow, m.receiveShadow]); m.castShadow = false; m.receiveShadow = false; });
    /* size and centre it from what is actually shown */
    G.updateMatrixWorld(true); var inv = new THREE.Matrix4().copy(G.matrixWorld).invert(), box = new THREE.Box3(), bb = new THREE.Box3(), mm = new THREE.Matrix4();
    G.traverse(function(m){ if (!m.isMesh || !shown(m, G) || !m.geometry) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      bb.copy(m.geometry.boundingBox).applyMatrix4(mm.multiplyMatrices(inv, m.matrixWorld)); if (isFinite(bb.min.x)) box.union(bb); });
    var size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    rec.size = size; rec.mid = mid; return rec;
  }
  function drop(rec){
    rec.parent.add(rec.G); rec.G.position.copy(rec.pos); rec.G.quaternion.copy(rec.quat); rec.G.scale.copy(rec.scl);
    rec.hidden.forEach(function(m){ m.visible = true; }); rec.shadows.forEach(function(s){ s[0].castShadow = s[1]; s[0].receiveShadow = s[2]; });
  }

  /* ---- state ---- */
  var idx = 0, enterT = 1, leaveT = 1, ghost = null, dir = 1;
  var C = { yaw:0, pitch:0, zoom:1, user:false, drag:false, idle:0, lx:0, ly:0, tlx:0, tly:0, hov:0, thov:0, auto:0 };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fmt(d){ return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day:'numeric', month:'short', year:'numeric' }).toUpperCase(); }
  function info(i){ var it = ITEMS[i]; $('jbcName').textContent = it.name; $('jbcDate').textContent = 'NO. ' + String(i + 1).padStart(2, '0') + '  ·  ADDED ' + fmt(it.date); $('jbcDesc').textContent = it.desc;
    var inf = $('jbcInfo'); inf.classList.remove('in'); void inf.offsetWidth; inf.classList.add('in');
    [].forEach.call($('jbcDots').children, function(b, j){ b.className = j === i ? 'on' : ''; }); }
  function go(i, d){
    i = (i + ITEMS.length) % ITEMS.length; dir = d || 1;
    /* Echo Jelly, Beeverb and Scenester are one model: going between them swaps straight over, with no slide-out copy */
    if (ghost && ghost.k === ITEMS[i].k){ drop(ghost.rec); scene.remove(ghost.hold); KEEP.delete(ghost.hold); ghost = null; }
    if (cur && ITEMS[idx].k === ITEMS[i].k){ drop(cur); cur = null; }
    if (cur){ if (ghost){ drop(ghost.rec); scene.remove(ghost.hold); KEEP.delete(ghost.hold); } ghost = { rec:cur, k:ITEMS[idx].k }; }
    /* the outgoing one keeps its own little stage while it slides out */
    if (ghost && !ghost.hold){ var gh = ghost; gh.hold = new THREE.Group(); gh.tilt = new THREE.Group(); gh.spin = new THREE.Group(); gh.cent = new THREE.Group();
      gh.hold.add(gh.spin); gh.spin.add(gh.tilt); gh.tilt.add(gh.cent); scene.add(gh.hold); KEEP.add(gh.hold);
      gh.hold.position.copy(hold.position); gh.hold.quaternion.copy(hold.quaternion); gh.hold.scale.copy(hold.scale); gh.tilt.rotation.copy(tiltG.rotation); gh.spin.rotation.copy(spinG.rotation);
      gh.cent.position.copy(centG.position); gh.cent.scale.copy(centG.scale); gh.cent.add(gh.rec.G); leaveT = 0; }
    idx = i; cur = lift(i); enterT = 0; C.user = false; C.zoom = 1; C.yaw = 0; C.pitch = 0; C.idle = 9; fit(); info(i); blip(dir);
  }
  function fit(){
    if (!cur) return; var s = cur.size, aspect = (window.innerWidth || 1) / (window.innerHeight || 1);
    var vh = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), vw = vh * aspect;
    var tw = aspect < 0.8 ? vw * 0.84 : vw * 0.46, th = vh * (aspect < 0.8 ? 0.34 : 0.48), k = Math.min(tw / Math.max(s.x, 0.05), th / Math.max(s.z, s.y, 0.05));
    centG.scale.setScalar(k); centG.position.copy(cur.mid).multiplyScalar(-k);
  }
  addEventListener('resize', fit);

  /* ---- little blips, made in the browser like everything in the room ---- */
  var BA = null, sound = true;
  function blip(d){ if (!sound) return; try { BA = BA || new (window.AudioContext || window.webkitAudioContext)(); if (BA.state !== 'running') BA.resume(); var t = BA.currentTime;
    [0, 0.07].forEach(function(o, j){ var os = BA.createOscillator(), g = BA.createGain(); os.type = 'square'; os.frequency.value = (d > 0 ? [523, 784] : [659, 440])[j];
      g.gain.setValueAtTime(0.0001, t + o); g.gain.exponentialRampToValueAtTime(0.045, t + o + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + o + 0.12); os.connect(g); g.connect(BA.destination); os.start(t + o); os.stop(t + o + 0.14); }); } catch (e) {} }

  /* ---- input: the room's own controls never see it ---- */
  ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel'].forEach(function(ev){ ui.addEventListener(ev, function(e){ e.stopPropagation(); }); });
  Element.prototype.requestPointerLock = function(){};      /* the room locks the mouse on a click; here it must stay free to drag */
  var hit = $('jbcHit'), ptrs = new Map(), last = null, pinch0 = 0, zoom0 = 1;
  function grab(){ C.user = true; C.idle = 0; }
  hit.addEventListener('pointermove', function(e){
    var w = window.innerWidth, h = window.innerHeight, cx = w / 2, cy = h * 0.44, px = Math.max(1, h / 420);
    C.tlx = (e.clientX - cx) / px; C.tly = (e.clientY - cy) / px; C.thov = Math.abs(e.clientX - cx) < w * 0.3 && Math.abs(e.clientY - cy) < h * 0.24 ? 1 : 0;
  });      /* no dragging: the pointer over it only holds it still and leans it */
  hit.addEventListener('pointerleave', function(){ C.tlx = C.tly = 0; C.thov = 0; });
  hit.addEventListener('wheel', function(e){ e.preventDefault(); grab(); C.zoom = clamp(C.zoom * Math.exp(-e.deltaY * 0.0012), 0.8, 1.45); }, { passive:false });
  window.addEventListener('keydown', function(e){ e.stopImmediatePropagation();
    if (e.key === 'ArrowLeft'){ go(idx - 1, -1); e.preventDefault(); } else if (e.key === 'ArrowRight'){ go(idx + 1, 1); e.preventDefault(); } }, true);
  window.addEventListener('keyup', function(e){ e.stopImmediatePropagation(); }, true);
  $('jbcPrev').onclick = function(){ go(idx - 1, -1); }; $('jbcNext').onclick = function(){ go(idx + 1, 1); };
  function toggle(id, fn){ var b = $(id); b.onclick = function(){ var v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); fn(v); }; }
  toggle('jbcSnd', function(v){ sound = v; });
  /* ---- phones: the instrument leans against the way the phone is tilted. The rest angle follows slowly, so any comfortable hold is level. ---- */
  var GY = { on:false, b0:null, g0:null, x:0, y:0, tx:0, ty:0 };
  function gyro(e){
    if (e.beta == null || e.gamma == null) return; var b = e.beta, g = e.gamma, ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    if (ang === 90){ var t1 = b; b = -g; g = t1; } else if (ang === -90 || ang === 270){ var t2 = b; b = g; g = -t2; } else if (ang === 180){ b = -b; g = -g; }
    if (GY.b0 === null){ GY.b0 = b; GY.g0 = g; } GY.on = true;
    GY.b0 += (b - GY.b0) * 0.012; GY.g0 += (g - GY.g0) * 0.012;      /* the rest angle drifts after the hand */
    GY.tx = -(b - GY.b0); GY.ty = -(g - GY.g0);
  }
  function gyroStart(){ var D = window.DeviceOrientationEvent; if (!D || GY.asked) return; GY.asked = true;
    if (typeof D.requestPermission === 'function') D.requestPermission().then(function(r){ if (r === 'granted') addEventListener('deviceorientation', gyro); }).catch(function(){});
    else addEventListener('deviceorientation', gyro); }
  if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== 'function') gyroStart();      /* Android: straight away */
  ui.addEventListener('touchend', gyroStart); ui.addEventListener('click', gyroStart);      /* iPhone: asks on the first tap */
  MP.dofNow = function(){ return { a:3, f:DIST / C.zoom }; };      /* the room behind falls out of focus */

  /* ---- every frame, called from the room's camera step ---- */
  var lastT = performance.now(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
  function LIFT(){ var vh = 2 * DIST / C.zoom * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); return vh * (window.innerWidth < 640 ? 0.1 : 0.09); }
  function ease(t){ return 1 - Math.pow(1 - t, 3); }
  function back(t){ return 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2); }
  window.JBC_FRAME = function(){
    var now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000), t = now / 1000; lastT = now;
    cam.x = EYE.x; cam.z = EYE.z;
    camera.position.copy(EYE); camera.lookAt(LOOK); camera.updateMatrixWorld();
    camera.getWorldDirection(fwd); right.crossVectors(fwd, camera.up).normalize(); upv.crossVectors(right, fwd).normalize();
    emptyRoom();
    if (!C.drag){ C.idle += dt;      /* hands off: it straightens up and the slow turn picks up again from wherever you left it */
      C.spin = (C.spin || 0) + ((C.hov > 0.5 || reduce ? 0 : clamp((C.idle - 0.6) / 1.2, 0, 1)) - (C.spin || 0)) * Math.min(1, dt * 4); C.yaw = 0;      /* no turning: it faces forward */      /* the pointer over it holds it still */ C.pitch += (0 - C.pitch) * Math.min(1, dt * 3);
      if (C.idle > 1.3) C.zoom += (1 - C.zoom) * Math.min(1, dt * 4); }
    var lk = C.drag ? 0 : 1, sm = Math.min(1, dt * 8);
    C.lx += (C.tlx * lk - C.lx) * sm; C.ly += (C.tly * lk - C.ly) * sm; C.hov += ((C.drag ? 0 : C.thov) - C.hov) * Math.min(1, dt * 10);
    var lim = LEAN_MAX * Math.PI / 180, lpp = LEAN_PER_PX * Math.PI / 180;
    enterT = Math.min(1, enterT + dt * 2.4);
    var pos = tmp.copy(EYE).addScaledVector(fwd, DIST / C.zoom);
    hold.position.copy(pos).addScaledVector(right, (1 - ease(enterT)) * 1.6 * dir).addScaledVector(upv, Math.sin(t * 1.6) * 0.012 + LIFT());
    hold.quaternion.copy(camera.quaternion); hold.rotateX(clamp(C.ly * lpp, -lim, lim) * C.hov); hold.rotateY(clamp(C.lx * lpp, -lim, lim) * C.hov);
    if (GY.on){ var gk = Math.min(1, dt * 10), d2r = Math.PI / 180 * 0.6; GY.x += (clamp(GY.tx * d2r, -lim, lim) - GY.x) * gk; GY.y += (clamp(GY.ty * d2r, -lim, lim) - GY.y) * gk; hold.rotateX(GY.x); hold.rotateY(GY.y); }      /* hovering leans it a little, like the holo card */
    hold.scale.setScalar(Math.max(0.001, back(enterT)) * (1 + (HOVER_SCALE - 1) * C.hov));
    tiltG.rotation.set(Math.PI / 2 - 0.2 + C.pitch, 0, 0);
    spinG.rotation.y = 0;
    if (ghost){ leaveT += dt * 3; var q = ease(Math.min(1, leaveT));
      ghost.hold.position.copy(pos).addScaledVector(right, -q * 1.6 * dir); ghost.hold.quaternion.copy(camera.quaternion); ghost.hold.scale.setScalar(Math.max(0.001, 1 - q));
      if (leaveT >= 1){ drop(ghost.rec); scene.remove(ghost.hold); KEEP.delete(ghost.hold); ghost = null; } }
    /* lights ride with the view: the lamp in front, up and to the left */
    LAMP.copy(pos).addScaledVector(right, -1.4).addScaledVector(upv, 1.6).addScaledVector(fwd, -1.2);
    key.position.copy(LAMP); key.target.position.copy(pos);
    fill.position.copy(pos).addScaledVector(right, 1.2).addScaledVector(fwd, -0.6);
    rimA.position.copy(pos).addScaledVector(right, 0.9).addScaledVector(upv, 0.5).addScaledVector(fwd, 0.7);
    rimB.position.copy(pos).addScaledVector(right, -0.9).addScaledVector(upv, 0.3).addScaledVector(fwd, 0.7);
    hold.updateMatrixWorld(true); if (ghost) ghost.hold.updateMatrixWorld(true);
    if (ITEMS[idx].k === 'sc'){ SK.ang += dt * 3.49; skPlat.show(); }      /* the Skratch Box's platter turns at 33 1/3, as if playing */
  };
  window.__jbc = { go:function(i){ go(i, 1); } };      /* for test scripts */
  var startAt = setInterval(function(){ if (!started) return; clearInterval(startAt); go(0, 1); }, 100);
})();
