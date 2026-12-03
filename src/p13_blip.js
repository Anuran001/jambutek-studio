
  /* ================= the BRAINBLIP: a small mono bass box (formerly the Jambu Blip, laid out after the MeeBlip triode) =================
   Two oscillators (pulse with a slow width sweep, or saw) plus a square sub an octave down, into a 24 dB low-pass.
   Decay-only envelopes with a sustain switch, glide, detune, and one LFO that goes to pitch or to the filter.
   It has no keys: its Serpent plays it, or the computer keyboard while you lean over it.
   The face is the designer's picture (tr/brainblip.jpg, tools/make_brainblip.py); the knobs and the switches' dots are the game's own. */
  var MBW = 130,
    MBD = 124,
    MBH = 1.1,
    MBTILT = 0.56,
    MBSCL = 1.2;
  function mbx(u) {
    return (u - MBW / 2) * SC;
  }
  function mbz(u) {
    return (u - MBD / 2) * SC;
  }
  var MBY = new THREE.Group();
  MBY.position.set(MBPOS.x, MBH, MBPOS.z);
  MBY.rotation.y = MBPOS.r;
  scene.add(MBY);
  var MBG = new THREE.Group();
  MBG.rotation.x = MBTILT;
  MBY.add(MBG);
  var MB = {
    p: {
      vol: 0.8,
      adec: 0.45,
      fdec: 0.4,
      cut: 0.45,
      res: 0.35,
      glide: 0.1,
      det: 0.3,
      rate: 0.4,
      depth: 0.15,
      sus: 1,
      sub: 1,
      wave: 0,
      dest: 1
    },
    stack: [],
    kb: {},
    kbOct: 0,
    vis: [],
    gate: 0
  };
  function mbRestore() {
    try {
      var s = JSON.parse(store('jambutek-studio-blip-v1') || 'null');
      if (s && s.v === 1 && s.p)
        Object.keys(MB.p).forEach(function (k) {
          if (typeof s.p[k] === 'number') MB.p[k] = clamp(s.p[k], 0, 1);
        });
    } catch (e) {
      swallow(e);
    }
  }
  mbRestore();
  var mbSaveT = null;
  function mbSaveNow() {
    store('jambutek-studio-blip-v1', JSON.stringify({ v: 1, p: MB.p }));
  }
  function mbSaveSoon() {
    clearTimeout(mbSaveT);
    mbSaveT = setTimeout(mbSaveNow, saveMs(800));
  }
  var mbC = mk(MBW * 8, MBD * 8),
    mbTex = null,
    mbImg = new Image();
  function paintMB() {
    const g = mbC.getContext('2d');
    if (mbImg.ok) g.drawImage(mbImg, 0, 0, MBW * 8, MBD * 8);
    else {
      g.fillStyle = '#DB4A6A';
      g.fillRect(0, 0, MBW * 8, MBD * 8);
    }
    if (mbTex) mbTex.needsUpdate = true;
  }
  mbImg.onload = function () {
    mbImg.ok = true;
    paintMB();
  };
  mbImg.src = 'tr/brainblip.jpg';
  paintMB();
  mbTex = smoothTex(mbC);
  var MBLED = {};
  (function () {
    const W2 = MBW * SC,
      D2 = MBD * SC,
      TH = 0.07;
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(W2, D2),
      new THREE.MeshPhongMaterial({
        color: 0x404040,
        map: mbTex,
        emissive: 0xffffff,
        emissiveMap: mbTex,
        emissiveIntensity: 0.78,
        shininess: 8,
        specular: 0x000000
      })
    );
    top.rotation.x = -Math.PI / 2;
    MBG.add(top);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(W2 + 0.008, TH, D2 + 0.008),
      new THREE.MeshPhongMaterial({ color: 0x8e2f44, emissive: 0x4a1826, shininess: 20, specular: 0x221116, flatShading: true })
    );
    body.position.y = -TH / 2 - 0.0015;
    MBG.add(body);
    MBG.scale.setScalar(MBSCL);
    standFor(MBY, MBG, W2 * MBSCL, D2 * MBSCL, TH * MBSCL, MBH, MBTILT, 0.11);
    devBody(MBY, 'mb');
    BLOCKS.push(devBlock(MBPOS, 0.38)); /* the whole box, a fifth bigger than its drawing: the table seats it by the size it is told here */
  })();
  HOST = MBG;
  LX = mbx;
  LZ = mbz;
  DEV = 'mb';
  /* everything below is placed in the picture's pixels (8 to the mm) */
  var MBKB = {
      host: MBG,
      x: function (p) {
        return (p - 520) * 0.00025;
      },
      z: function (p) {
        return (p - 496) * 0.00025;
      },
      px: 0.00025,
      faces: null
    },
    MBMINT = '#5CFFAD';
  TRK.bbL = { r: 80, seg: 12, ring: 70, rc: '#231F20', cap: 62, pw: 13, pt: 61, pl: 58 };
  TRK.bbS = { r: 46, seg: 12, ring: 40, rc: '#231F20', cap: 35, pw: 8, pt: 34.5, pl: 32 };
  (function () {
    const KB0 = KB;
    KB = MBKB;
    trKnob('mbvol', 865, 115, 'bbS', MBMINT, '#231F20', 'Volume', MB.p.vol).pk = 'vol';
    [
      ['adec', 148, 342, 'Amp decay'],
      ['fdec', 348, 342.5, 'Filter decay'],
      ['cut', 686, 342, 'Cutoff'],
      ['res', 880, 342, 'Resonance'],
      ['glide', 148, 664, 'Glide'],
      ['det', 348, 665, 'Detune'],
      ['rate', 686, 664, 'LFO rate'],
      ['depth', 880, 664, 'LFO depth']
    ].forEach(function (a) {
      trKnob('mb' + a[0], a[1], a[2], 'bbL', MBMINT, '#231F20', a[3], MB.p[a[0]]).pk = a[0];
    });
    KB = KB0;
  })();
  ledAt(MBLED, 'on', 954 / 8, 114.5 / 8, 0.0029, 0x5cffad);
  MBLED.on.off.setHex(0xf4f4f0);
  /* a switch: a round dot in the slot the picture prints. at0, at1: the dot's middle (in the picture's pixels) for 0 and for 1. An on / off switch's dot is mint when on and grey when off; the other two are always mint */
  function mbSwitch(id, at0, at1, name, opts, onoff) {
    var X = MBKB.x,
      Z = MBKB.z,
      mat = new THREE.MeshBasicMaterial({ color: 0x5cffad }),
      nub = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0046, 0.004, 20), mat);
    nub.userData.noShadow = true;
    MBG.add(nub);
    const cx = (at0[0] + at1[0]) / 2,
      cy = (at0[1] + at1[1]) / 2,
      vert = Math.abs(at1[1] - at0[1]) > Math.abs(at1[0] - at0[0]);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(vert ? 0.024 : 0.036, 0.02, vert ? 0.036 : 0.024), HITMAT);
    hit.position.set(X(cx), 0.008, Z(cy));
    MBG.add(hit);
    var c = {
      id: id,
      kind: 'btn',
      name: name,
      pos: 0,
      n: 2,
      sw: true,
      down: 0,
      opts: opts,
      hov: false,
      paint: function () {
        mat.color.setHex(onoff && !c.pos ? 0xdddedf : 0x5cffad);
        if (c.hov) mat.color.lerp(new THREE.Color(0xffffff), 0.45);
      },
      set: function (i) {
        c.pos = i;
        const a = i ? at1 : at0;
        nub.position.set(X(a[0]), 0.0022, Z(a[1]));
        c.paint();
      },
      hover: function (on) {
        c.hov = on;
        c.paint();
      }
    };
    c.set(0);
    return reg(c, [nub, hit]);
  }
  [
    ['sus', [522.5, 368], [522.5, 319.5], 'Sustain', ['off', 'on'], true],
    ['sub', [522.5, 682.5], [522.5, 629.5], 'Sub oscillator', ['off', 'on'], true],
    ['wave', [232.5, 854.5], [284.5, 854.5], 'Waveform', ['pulse, width sweeping', 'saw'], false],
    ['dest', [769, 857], [818, 857], 'LFO destination', ['oscillators', 'filter'], false]
  ].forEach(function (a) {
    const c = mbSwitch('mb' + a[0], a[1], a[2], a[3], a[4], a[5]);
    c.pk = a[0];
    c.set(MB.p[a[0]] ? 1 : 0);
  });
  HOST = TRG;
  LX = lx;
  LZ = lz;
  DEV = null;

  var MBA = null;
  function mbAudio() {
    if (MBA) return true;
    if (!ac || !AU.ready) return false;
    var A = (MBA = {}),
      G = function (v) {
        const g = ac.createGain();
        g.gain.value = v;
        return g;
      };
    A.mix = G(0.26);
    A.f1 = ac.createBiquadFilter();
    A.f2 = ac.createBiquadFilter();
    A.f1.type = A.f2.type = 'lowpass';
    A.f1.Q.value = 0.6;
    A.vca = G(0);
    A.vol = G(0.8);
    A.mix.connect(A.f1);
    A.f1.connect(A.f2);
    A.f2.connect(A.vca);
    A.vca.connect(A.vol);
    A.vol.connect(AU.ch[3].inp);
    A.sweep = ac.createOscillator();
    A.sweep.frequency.value = 0.45;
    A.sweep.start();
    A.osc = [0, 1].map(function () {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      const d = ac.createDelay(0.06),
        inv = G(-1),
        sw = G(0);
      o.connect(A.mix);
      o.connect(d);
      d.connect(inv);
      inv.connect(A.mix);
      A.sweep.connect(sw);
      sw.connect(d.delayTime);
      o.start();
      return { o: o, d: d, inv: inv, sw: sw };
    });
    A.sub = ac.createOscillator();
    A.sub.type = 'square';
    A.subG = G(0.5);
    A.sub.connect(A.subG);
    A.subG.connect(A.mix);
    A.sub.start();
    A.lfo = ac.createOscillator();
    A.lfo.type = 'triangle';
    A.lp = G(0);
    A.lf = G(0);
    A.lfo.connect(A.lp);
    A.lfo.connect(A.lf);
    A.lfo.start();
    A.osc.forEach(function (q) {
      A.lp.connect(q.o.detune);
    });
    A.lp.connect(A.sub.detune);
    A.lf.connect(A.f1.detune);
    A.lf.connect(A.f2.detune);
    A.f = 55;
    mbApply();
    return true;
  }
  function mbDec(v) {
    return 0.03 + v * v * 2.4;
  }
  function mbApply() {
    if (!MBA) return;
    var A = MBA,
      P = MB.p,
      t = ac.currentTime,
      per = 1 / A.f;
    A.vol.gain.setTargetAtTime(P.vol * P.vol * 1.1, t, 0.02);
    A.subG.gain.setTargetAtTime(P.sub ? 0.55 : 0, t, 0.02);
    A.f2.Q.setTargetAtTime(0.7 + P.res * 17, t, 0.02);
    A.lfo.frequency.setTargetAtTime(0.1 * Math.pow(250, P.rate), t, 0.02);
    A.lp.gain.setTargetAtTime(P.dest ? 0 : P.depth * P.depth * 700, t, 0.02);
    A.lf.gain.setTargetAtTime(P.dest ? P.depth * 3600 : 0, t, 0.02);
    A.osc.forEach(function (q, i) {
      q.inv.gain.setTargetAtTime(P.wave ? 0 : -1, t, 0.01);
      q.d.delayTime.setTargetAtTime(per * 0.5, t, 0.01);
      q.sw.gain.setTargetAtTime(P.wave ? 0 : per * 0.32, t, 0.01);
      q.o.detune.setTargetAtTime(i ? P.det * P.det * 60 : 0, t, 0.02);
    });
  }
  function mbPitch(n, t, slide) {
    var A = MBA,
      f = mtof(n),
      g = MB.p.glide * MB.p.glide * 0.25;
    A.f = f;
    [A.osc[0].o, A.osc[1].o].forEach(function (o) {
      o.frequency.cancelScheduledValues(t);
      if (slide && g > 0.002) o.frequency.setTargetAtTime(f, t, g);
      else o.frequency.setValueAtTime(f, t);
    });
    A.sub.frequency.cancelScheduledValues(t);
    if (slide && g > 0.002) A.sub.frequency.setTargetAtTime(f / 2, t, g);
    else A.sub.frequency.setValueAtTime(f / 2, t);
    A.osc.forEach(function (q) {
      q.d.delayTime.setTargetAtTime(0.5 / f, t, 0.01);
      q.sw.gain.setTargetAtTime(MB.p.wave ? 0 : 0.32 / f, t, 0.01);
    });
  }
  function mbOn(n, vel, t, legato) {
    var A = MBA,
      P = MB.p;
    mbPitch(n, t, true);
    if (legato) return;
    const pk = 0.35 + vel * 0.65;
    A.vca.gain.cancelScheduledValues(t);
    A.vca.gain.setTargetAtTime(pk, t, 0.002);
    if (!P.sus) A.vca.gain.setTargetAtTime(0, t + 0.008, mbDec(P.adec));
    [A.f1.detune, A.f2.detune].forEach(function (d) {
      d.cancelScheduledValues(t);
      d.setTargetAtTime(1800 + vel * 2400, t, 0.002);
      d.setTargetAtTime(0, t + 0.008, mbDec(P.fdec));
    });
  }
  function mbOff(t) {
    const A = MBA;
    A.vca.gain.cancelScheduledValues(t);
    A.vca.gain.setTargetAtTime(0, t, MB.p.sus ? mbDec(MB.p.adec) * 0.5 : mbDec(MB.p.adec));
  }
  function mbNoteAt(n, vel, t, dur) {
    if (!mbAudio()) return;
    mbOn(n, vel, t, false);
    mbOff(t + dur);
    MB.vis.push({ t: t, d: dur });
  }
  function mbKeyDown(n) {
    unlock();
    if (!mbAudio()) return;
    MB.stack.push(n);
    mbOn(n, 0.85, ac.currentTime + 0.003, MB.stack.length > 1);
  }
  function mbKeyUp(n) {
    MB.stack = MB.stack.filter(function (q) {
      return q !== n;
    });
    if (!MBA) return;
    const t = ac.currentTime + 0.003;
    if (MB.stack.length) mbPitch(MB.stack[MB.stack.length - 1], t, true);
    else mbOff(t);
  }
  function mbKbDown(k) {
    if (k === 'z' || k === 'x') {
      MB.kbOct = clamp(MB.kbOct + (k === 'x' ? 1 : -1), -2, 2);
      toast('Blip keys octave ' + (MB.kbOct > 0 ? '+' : '') + MB.kbOct);
      return true;
    }
    const i = MFKB.indexOf(k);
    if (i < 0 || k.length !== 1) return false;
    if (MB.kb[k] != null) return true;
    const n = 36 + i + MB.kbOct * 12;
    MB.kb[k] = n;
    mbKeyDown(n);
    return true;
  }
  function mbKbUp(k) {
    if (MB.kb[k] != null) {
      mbKeyUp(MB.kb[k]);
      delete MB.kb[k];
    }
  }
  function mbLabel(c) {
    if (c.sw) return c.name + ': ' + c.opts[c.pos] + ' · click';
    return c.name + ' ' + Math.round(c.v * 100) + ' · scroll or drag';
  }
  function mbPress(c) {
    if (!c.sw) return;
    c.set((c.pos + 1) % 2);
    MB.p[c.pk] = c.pos;
    mbApply();
    mbSaveSoon();
    toast(c.name + ': ' + c.opts[c.pos]);
  }
  function mbCtl(c) {
    MB.p[c.pk] = c.v;
    mbApply();
    mbSaveSoon();
  }
  DEVH.mb = { label: mbLabel, press: mbPress, release: NOP, ctl: mbCtl, turn: NOP };
  function mbUpdate(now, dt) {
    var on = MB.stack.length > 0;
    if (ac) {
      var t = ac.currentTime;
      MB.vis = MB.vis.filter(function (e) {
        if (e.t <= t && t < e.t + e.d) on = true;
        return e.t + e.d > t;
      });
    }
    MB.gate = lerp(MB.gate, on ? 1 : 0, 1 - Math.exp(-dt * 25));
    ledOn(MBLED.on, 0.25 + MB.gate * 0.75);
    if (MBA) {
      const c = 60 * Math.pow(2, MB.p.cut * 7.2 + snCv(3) * 2),
        tt = ac.currentTime;
      MBA.f1.frequency.setTargetAtTime(clamp(c, 30, 16000), tt, 0.015);
      MBA.f2.frequency.setTargetAtTime(clamp(c, 30, 16000), tt, 0.015);
    }
  }

  RESTORE['jambutek-studio-blip-v1'] = function () {
    mbRestore();
    CTLIST.forEach(function (c) {
      if (c.dev !== 'mb') return;
      if (c.sw) c.set(MB.p[c.pk] ? 1 : 0);
      else {
        c.v = MB.p[c.pk];
        c.show();
      }
    });
    mbApply();
  };
  SAVENOW.push(mbSaveNow);
