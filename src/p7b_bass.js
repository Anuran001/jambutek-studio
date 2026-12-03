
  /* ================= the BASS GHOST: a two-oscillator mono bass synth with a sub (the face is the designer's picture, tr/bassghost.jpg) ================= */
  var BSS = 0.000634; // metres per drawing pixel (457 mm panel, 2x life size)
  function bx(px) {
    return (px - 991) * BSS;
  }
  function bz(py) {
    return (py - 676.5) * BSS;
  }
  function bmm(px) {
    return (px * BSS) / SC;
  }
  var BSH = 1.0,
    BSTILT = 0.45;
  var BSY = new THREE.Group();
  BSY.position.set(BSPOS.x, BSH, BSPOS.z);
  BSY.rotation.y = BSPOS.r;
  scene.add(BSY);
  var BSG = new THREE.Group();
  BSG.rotation.x = BSTILT;
  BSY.add(BSG);
  var BSRANGE = ["16'", "8'", "4'", "2'"],
    BSWAVE = ['Sine', 'Triangle', 'Saw', 'Pulse'],
    BSNM = ['Up', 'Down', 'UpDn 1', 'UpDn 2', 'Played', 'Random', 'Record', 'Play'],
    BSLW = ['Tri', 'Saw', 'Square', 'S+H'];

  var bsC = mk(2884, 1714),
    bsTex = null,
    bsImg = new Image();
  function paintBS() {
    const g = bsC.getContext('2d');
    if (bsImg.ok) g.drawImage(bsImg, 0, 0, 2884, 1714);
    else {
      g.fillStyle = '#28262F';
      g.fillRect(0, 0, 2884, 1714);
    }
    if (bsTex) bsTex.needsUpdate = true;
  } /* the BASS GHOST plate (tools/make_bassghost.py) */
  bsImg.onload = function () {
    bsImg.ok = true;
    paintBS();
  };
  bsImg.src = 'tr/bassghost.jpg';
  paintBS();
  bsTex = smoothTex(bsC);
  (function () {
    const W2 = 1442 * BSS,
      D2 = 857 * BSS,
      TH = 0.09;
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(W2, D2),
      new THREE.MeshPhongMaterial({
        color: 0x404040,
        map: bsTex,
        emissive: 0xffffff,
        emissiveMap: bsTex,
        emissiveIntensity: 0.78,
        shininess: 8,
        specular: 0x000000
      })
    );
    top.rotation.x = -Math.PI / 2;
    BSG.add(top);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(W2 + 0.012, TH, D2 + 0.012),
      new THREE.MeshPhongMaterial({ color: 0x17151f, shininess: 30, specular: 0x222222, flatShading: true })
    );
    body.position.y = -TH / 2 - 0.0015;
    BSG.add(body);
    standFor(BSY, BSG, W2, D2, TH, BSH, BSTILT, 0.4);
    devBody(BSY, 'bs');
    BLOCKS.push(devBlock(BSPOS, 0.57));
  })();

  HOST = BSG;
  LX = bx;
  LZ = bz;
  DEV = 'bs';
  FACE = { bg: '#3A3D43', fg: '#F0F0EC' };
  var BSLED = {},
    BK = { h: 9 },
    BKC = { h: 9 };
  /* the BASS GHOST's own parts, placed in the picture's pixels (8 to the mm) */
  var BSKB = {
    host: BSG,
    x: function (px) {
      return (px - 1828.5) * 0.00025;
    },
    z: function (py) {
      return (py - 1086.5) * 0.00025;
    },
    px: 0.00025,
    faces: null
  };
  var BSCOL = { l: '#B39AFF', m: '#66ECC3', y: '#FFDA55', p: '#FF698C', ink: '#14141C', cream: '#F5F0DC', bar: '#413D49' };
  (function () {
    const KB0 = KB;
    KB = BSKB;
    function K(id, x, y, st, col, name, def, opt) {
      return trKnob(id, x, y, st, BSCOL[col], BSCOL.ink, name, def, opt);
    }
    K('bsvol', 258.5, 235.5, 'bgA', 'l', 'Volume', 0.75);
    K('bsfine', 996, 233.5, 'bgA', 'm', 'Fine', 0.5);
    K('bscoarse', 1187, 233.5, 'bgA', 'm', 'Coarse', 0.5);
    K('bspenv', 1376, 233.5, 'bgA', 'm', 'Pitch Mod Env depth', 0.5);
    K('bsplfo', 1567.5, 233.5, 'bgA', 'm', 'Pitch LFO 1 depth', 0.5);
    K('bspw', 1760, 233.5, 'bgA', 'm', 'Pulse Width', 0.5);
    K('bsmix1', 2124.5, 196.5, 'bgB', 'y', 'Osc 1 level', 0.8);
    K('bsmix2', 2403, 196.5, 'bgB', 'y', 'Osc 2 level', 0);
    K('bssub', 2124.5, 383.5, 'bgB', 'y', 'Sub level', 0.3);
    K('bsnoise', 2403, 383.5, 'bgB', 'y', 'Noise / Ring level', 0);
    K('bsres', 2822.5, 194.5, 'bgB', 'p', 'Resonance', 0.2);
    K('bsfenv', 3035.5, 194.5, 'bgB', 'p', 'Filter Mod Env depth', 0.7);
    K('bsod', 2822.5, 383.5, 'bgB', 'p', 'Overdrive', 0);
    K('bsflfo', 3035.5, 383.5, 'bgB', 'p', 'Filter LFO 2 depth', 0.5);
    K('bsfreq', 3364, 249.5, 'bgL', 'p', 'Filter Frequency', 0.5);
    K('bstempo', 258.5, 620, 'bgB', 'l', 'Tempo', 0, { endless: true });
    K('bsrhythm', 485, 620, 'bgB', 'l', 'Rhythm', 0).detents = 31;
    K('bsnotemode', 701.5, 621.5, 'bgC', 'l', 'Note Mode', 0).detents = 7;
    K('bsarpoct', 704.5, 782.5, 'bgC', 'l', 'Arp Octaves', 0).detents = 3;
    K('bsglide', 958.5, 620, 'bgB', 'l', 'Glide Time', 0);
    K('bslfo1', 1331.5, 623.5, 'bgB', 'm', 'LFO 1', 0.5);
    K('bslfo2', 1579.5, 623.5, 'bgB', 'm', 'LFO 2', 0.4);
    K('bsdist', 3201.5, 619.5, 'bgB', 'p', 'Distortion', 0);
    K('bsofm', 3390.5, 619.5, 'bgB', 'p', 'Osc Filter Mod', 0);
    function Bn(id, r, name, o) {
      o.bg = o.bg || BSCOL.cream;
      const c = spButton(id, r, name, o);
      c.bg0 = o.bg;
      c.bgL = o.lit || BSCOL.m;
      return c;
    }
    function tri(d) {
      return function (g, W, H, ink) {
        g.fillStyle = g.strokeStyle = ink;
        skTri(g, W / 2 + d * W * 0.02, H / 2, Math.min(W, H) * 0.19, d);
      };
    }
    Bn('bssave', [453.5, 328.5, 95, 44], 'Save patch', { text: ['SAVE'], size: 27 });
    Bn('bsprev', [581.5, 328.5, 97, 88], 'Patch down', { draw: tri(-1) });
    Bn('bsnext', [708.5, 328.5, 97, 88], 'Patch up', { draw: tri(1) });
    Bn('bsrange', [931, 458, 131, 37], 'Range', { bg: BSCOL.bar, edge: BSCOL.bar, lit: '#8A8498' });
    Bn('bswave', [1122, 458, 131, 37], 'Waveform', { bg: BSCOL.bar, edge: BSCOL.bar, lit: '#8A8498' });
    Bn('bson', [244.5, 777.5, 104, 45], 'Arp on (tie when recording)', { text: ['ON'], size: 27, lit: BSCOL.l });
    Bn('bslatch', [385.5, 777.5, 104, 45], 'Latch (rest when recording)', { text: ['LATCH'], size: 27, lit: BSCOL.l });
    Bn('bslfo1w', [1104, 569, 39, 131], 'LFO 1 waveform', { bg: BSCOL.bar, edge: BSCOL.bar, lit: '#8A8498' });
    Bn('bslfo2w', [1779, 569, 38, 131], 'LFO 2 waveform', { bg: BSCOL.bar, edge: BSCOL.bar, lit: '#8A8498' });
    Bn('bstranspose', [178.5, 952.5, 109, 45], 'Transpose · then press a key', { text: ['TRANSPOSE'], size: 22, lit: BSCOL.l });
    Bn('bsfn', [385.5, 952.5, 108, 45], 'Function (Shift)', { text: ['FUNCTION'], size: 22, lit: BSCOL.l });
    Bn('bsoctdn', [185.5, 1084.5, 145, 97], 'Octave down', { bg: BSCOL.l, lit: BSCOL.cream, draw: tri(-1) });
    Bn('bsoctup', [360.5, 1084.5, 143, 97], 'Octave up', { bg: BSCOL.l, lit: BSCOL.cream, draw: tri(1) });
    KB = KB0;
  })();
  slide('bsoscsel', 852, 433, 2, false, 'Oscillator select', 0, 0xf5f0dc);
  slide('bspwsrc', 964, 410, 3, false, 'Pulse width source', 0, 0xf5f0dc);
  slide('bssuboct', 1050, 341, 2, true, 'Sub octave', 0, 0xf5f0dc);
  slide('bssubwave', 1050, 410, 3, true, 'Sub wave', 0, 0xf5f0dc);
  slide('bsmixsw', 1163, 363, 3, true, 'Noise / Ring / Ext', 0, 0xf5f0dc);
  slide('bsftype', 1305, 320, 2, false, 'Filter type', 0, 0xf5f0dc);
  slide('bsslope', 1305, 364, 2, false, 'Filter slope', 0, 0xf5f0dc);
  slide('bsshape', 1305, 400, 3, false, 'Filter shape', 0, 0xf5f0dc);
  slide('bslfomode', 845, 545, 2, true, 'LFO knobs: delay / speed', 0, 0xf5f0dc);
  slide('bsenvsel', 1090, 510, 3, true, 'Envelope select', 0, 0xf5f0dc);
  slide('bstrig', 1398, 510, 3, true, 'Triggering', 0, 0xf5f0dc);
  var BSFC = { color: 0xffda55, stripe: 0x14141c, edge: true };
  vfader('bsA', 1156, 462, 558, 'Attack', 0.02, BSFC);
  vfader('bsD', 1213.5, 462, 558, 'Decay', 0.4, BSFC);
  vfader('bsS', 1272.5, 462, 558, 'Sustain', 0.7, BSFC);
  vfader('bsR', 1330, 462, 558, 'Release', 0.2, BSFC);
  vfader('bspitch', 346, 775, 945, 'Pitch wheel', 0.5, { w: 0.0275, h: 0.012, d: 0.0185, color: 0xf5f0dc, stripe: 0x14141c, edge: true });
  vfader('bsmod', 460, 775, 945, 'Mod wheel', 0, { w: 0.0275, h: 0.012, d: 0.0185, color: 0xf5f0dc, stripe: 0x14141c, edge: true });
  (function () {
    let r = 0.0028,
      i;
    for (i = 0; i < 4; i++) {
      ledAt(BSLED, 'rg' + i, 642 + i * 14.7, 407, r);
      ledAt(BSLED, 'wv' + i, 717 + i * 14.7, 407, r);
      ledAt(BSLED, 'la' + i, 742, 477 + i * 14.4, r);
      ledAt(BSLED, 'lb' + i, 950, 477 + i * 14.4, r);
    }
    ledAt(BSLED, 'sync', 905, 433, r);
    ledAt(BSLED, 'so0', 1014, 328, r);
    ledAt(BSLED, 'so1', 1014, 346, r);
    for (i = 0; i < 3; i++) {
      ledAt(BSLED, 'sw' + i, 1014, 394 + i * 16, r);
      ledAt(BSLED, 'sh' + i, 1288 + i * 16, 424, r);
      ledAt(BSLED, 'tg' + i, 1427, 495 + i * 15, r);
    }
    ledAt(BSLED, 'ft0', 1277, 300, r);
    ledAt(BSLED, 'ft1', 1331, 300, r);
    ledAt(BSLED, 'sl0', 1277, 346, r);
    ledAt(BSLED, 'sl1', 1332, 346, r);
    ledAt(BSLED, 'on', 349, 563, r);
    ledAt(BSLED, 'latch', 486, 563, r);
    ledAt(BSLED, 'tempo', 414, 471, r, 0xff3a2a);
    Object.keys(BSLED).forEach(function (k) {
      const L = BSLED[k],
        h = /^(sh|ft|sl)/.test(k) ? 0xff698c : /^tg/.test(k) ? 0xffda55 : /^(on|latch|tempo)/.test(k) ? 0xb39aff : 0x66ecc3;
      L.col.setHex(h);
      L.off.setHex(0x575160);
      L.mat.color.copy(L.off);
      if (/^(ft|sl)/.test(k)) L.mat.visible = false;
    }); /* each section's lights in its own colour. The design has no lights by TYPE and SLOPE (their names are printed there): the switches show it */
  })();
  var BSKEYS = keybed('bsk', 25, 516, 1644, 666, 1100, BSS);
  BSKEYS.forEach(function (c) {
    keyPic(c, bsTex, 1442 * BSS, 857 * BSS);
  }); /* the picture carries on over the keys (the ghost) */
  var bsDispC = mk(288, 100),
    bsDispT = canvasTex(bsDispC);
  bsDispT.minFilter = THREE.LinearFilter;
  bsDispT.magFilter = THREE.LinearFilter;
  (function () {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(143 * BSS, 50 * BSS), new THREE.MeshBasicMaterial({ map: bsDispT }));
    d.rotation.x = -Math.PI / 2;
    d.position.set(bx(519.5), 0.002, bz(329));
    d.userData.noShadow = true;
    d.userData.ia = 'trbody';
    d.userData.dev = 'bs';
    BSG.add(d);
    solids.push(d);
  })();
  HOST = TRG;
  LX = lx;
  LZ = lz;
  DEV = null;
  FACE = { bg: '#C9C7C0', fg: '#0B0B0D' };

  /* ---- patches + state ---- */
  function bsP(name, o) {
    var p = {
      name: name,
      o: [
        { range: 1, wave: 2, coarse: 0.5, fine: 0.5, penv: 0.5, plfo: 0.5, pw: 0.5 },
        { range: 1, wave: 2, coarse: 0.5, fine: 0.53, penv: 0.5, plfo: 0.5, pw: 0.5 }
      ],
      pwsrc: 1,
      suboct: 0,
      subwave: 0,
      mix1: 0.8,
      mix2: 0,
      sub: 0.3,
      nlev: 0,
      mixsw: 2,
      ftype: 0,
      slope: 1,
      shape: 0,
      freq: 0.5,
      res: 0.2,
      od: 0,
      fenv: 0.7,
      flfo: 0.5,
      amp: { a: 0.01, d: 0.4, s: 0.7, r: 0.2 },
      mod: { a: 0.01, d: 0.35, s: 0.2, r: 0.2 },
      trig: 1,
      glide: 0,
      l1: { rate: 0.5, wave: 0, delay: 0 },
      l2: { rate: 0.4, wave: 0, delay: 0 },
      dist: 0,
      ofm: 0
    };
    Object.keys(o || {}).forEach(function (k) {
      if (k === 'o1') Object.assign(p.o[0], o[k]);
      else if (k === 'o2') Object.assign(p.o[1], o[k]);
      else if (typeof o[k] === 'object') Object.assign(p[k], o[k]);
      else p[k] = o[k];
    });
    return p;
  }
  function bsFactory() {
    return [
      bsP('Round Bass', { o1: { wave: 2 }, sub: 0.5, freq: 0.42, res: 0.2, fenv: 0.72, mod: { d: 0.35, s: 0.1 } }),
      bsP('Acid Line', {
        o1: { wave: 2 },
        sub: 0,
        ftype: 1,
        freq: 0.36,
        res: 0.8,
        fenv: 0.82,
        od: 0.3,
        amp: { d: 0.3, s: 0.4, r: 0.1 },
        mod: { a: 0.005, d: 0.28, s: 0, r: 0.15 },
        glide: 0.25,
        trig: 0,
        dist: 0.15
      }),
      bsP('Reese', {
        o1: { wave: 2 },
        o2: { wave: 2, fine: 0.58 },
        mix2: 0.8,
        sub: 0.35,
        freq: 0.4,
        res: 0.1,
        fenv: 0.5,
        flfo: 0.62,
        l2: { rate: 0.15 },
        amp: { a: 0.02, s: 1, r: 0.25 }
      }),
      bsP('Square Sub', {
        o1: { wave: 3, pw: 0 },
        pwsrc: 1,
        sub: 0.8,
        subwave: 2,
        suboct: 1,
        freq: 0.3,
        fenv: 0.6,
        amp: { s: 0.9, r: 0.12 }
      }),
      bsP('Pluck', {
        o1: { wave: 2 },
        o2: { wave: 3, range: 2, pw: 0.3 },
        mix2: 0.5,
        sub: 0.2,
        freq: 0.3,
        res: 0.35,
        fenv: 0.85,
        amp: { a: 0.003, d: 0.3, s: 0, r: 0.25 },
        mod: { a: 0.003, d: 0.22, s: 0, r: 0.2 },
        trig: 2
      }),
      bsP('Wobble', {
        o1: { wave: 2 },
        o2: { wave: 3, pw: 0.2, fine: 0.47 },
        mix2: 0.7,
        sub: 0.5,
        freq: 0.38,
        res: 0.45,
        fenv: 0.5,
        flfo: 0.85,
        l2: { rate: 0.52, wave: 0 },
        amp: { s: 1, r: 0.15 },
        dist: 0.2
      }),
      bsP('PWM Lead', {
        o1: { wave: 3, range: 2, pw: 0.6 },
        o2: { wave: 3, range: 2, pw: 0.5, fine: 0.54 },
        pwsrc: 2,
        mix2: 0.7,
        sub: 0,
        freq: 0.62,
        res: 0.25,
        fenv: 0.6,
        l2: { rate: 0.35 },
        glide: 0.2,
        trig: 0,
        amp: { a: 0.01, s: 0.8, r: 0.3 }
      }),
      bsP('Ring Zap', {
        o1: { wave: 0, range: 2 },
        o2: { wave: 1, range: 2, coarse: 0.79 },
        mix1: 0.5,
        mix2: 0,
        nlev: 0.8,
        mixsw: 1,
        sub: 0.2,
        freq: 0.6,
        res: 0.3,
        fenv: 0.8,
        mod: { d: 0.3, s: 0 },
        amp: { d: 0.4, s: 0.2, r: 0.3 }
      })
    ];
  }
  var BS = {
    presets: bsFactory(),
    cur: 0,
    p: null,
    oscSel: 0,
    envSel: 0,
    lfoMode: 1,
    fn: false,
    oct: 0,
    transp: 0,
    trArm: false,
    arpOn: false,
    latch: false,
    rhythm: 0,
    noteMode: 0,
    arpOct: 1,
    down: {},
    latched: {},
    order: [],
    stack: [],
    holdN: null,
    cur_n: null,
    f: [110, 110],
    noteT: 0,
    vis: [],
    arpI: 0,
    seqI: 0,
    recFresh: false,
    lastKey: 48,
    lastVel: 0.8,
    seqs: [
      [
        { n: 48 },
        { n: 48 },
        { n: 60 },
        { n: 48 },
        { rest: 1 },
        { n: 51 },
        { n: 48 },
        { n: 55 },
        { n: 48 },
        { n: 48 },
        { n: 58 },
        { n: 60 },
        { rest: 1 },
        { n: 51 },
        { n: 53 },
        { n: 46 }
      ],
      [],
      [],
      []
    ],
    lph: [0, 0],
    lsh: [0, 0],
    lval: [0, 0],
    msg: '',
    msgUntil: 0,
    dirty: true,
    kb: {},
    kbOct: 0
  };
  if (
    DEF &&
    DEF.bass &&
    Array.isArray(DEF.bass.seqs) &&
    DEF.bass.seqs.length === 4 &&
    DEF.bass.seqs.every(function (q) {
      return Array.isArray(q) && q.length;
    })
  )
    BS.seqs = defCopy(DEF.bass.seqs);
  var BSSEQ0 = JSON.stringify(BS.seqs);
  BS.p = JSON.parse(JSON.stringify(BS.presets[0]));
  var BSRH = (function () {
    var b = [
        'xxxxxxxxxxxxxxxx',
        'x-x-x-x-x-x-x-x-',
        'x--x--x-x--x--x-',
        'x-xxx-xxx-xxx-xx',
        'xx-xxx-xxx-xxx-x',
        'x--xx--xx--xx--x',
        'x-x-x-xxx-x-x-xx',
        'x---x---x---x---',
        'x-xx-x-xx-xx-x-x',
        'xxx-xxx-xxx-xxx-',
        'x--x-x--x--x-x--',
        '-x-x-x-x-x-x-x-x',
        'x-x--x-xx-x--x-x',
        'xx--xx--xx--xx--',
        'x---x-x-x---x-xx',
        'x-xxx---x-xxx---'
      ],
      out = b.slice();
    b.forEach(function (s) {
      out.push(s.slice(13) + s.slice(0, 13));
    });
    return out;
  })();
  var BSSAVE = 'jambutek-studio-bass-v1',
    bsSaveT = null;
  function bsSave() {
    store(
      BSSAVE,
      JSON.stringify({
        v: 1,
        presets: BS.presets,
        cur: BS.cur,
        p: BS.p,
        seqs: BS.seqs,
        vol: CT.bsvol.v,
        rhythm: BS.rhythm,
        noteMode: BS.noteMode,
        arpOct: BS.arpOct
      })
    );
  }
  function bsSaveSoon() {
    clearTimeout(bsSaveT);
    bsSaveT = setTimeout(bsSave, saveMs(1200));
  }
  function bsRestore() {
    try {
      const s = JSON.parse(store(BSSAVE) || 'null');
      if (!s || s.v !== 1 || !Array.isArray(s.presets) || s.presets.length !== BS.presets.length || !s.p || !s.p.o || !s.p.amp) return;
      BS.presets = s.presets;
      BS.cur = clamp(s.cur | 0, 0, 7);
      BS.p = s.p;
      if (Array.isArray(s.seqs) && s.seqs.length === 4) BS.seqs = s.seqs;
      if (typeof s.vol === 'number') CT.bsvol.v = clamp(s.vol, 0, 1);
      BS.rhythm = clamp(s.rhythm | 0, 0, 31);
      BS.noteMode = clamp(s.noteMode | 0, 0, 7);
      if (BS.noteMode === 6) BS.noteMode = 7;
      BS.arpOct = clamp(s.arpOct | 0 || 1, 1, 4);
    } catch (e) {
      swallow(e);
    }
  }
  bsRestore();

  function bsSay(m, ms) {
    BS.msg = String(m);
    BS.msgUntil = performance.now() + (ms || 1300);
    BS.dirty = true;
  }
  function bip(v) {
    const n = Math.round((v - 0.5) * 126);
    return (n > 0 ? '+' : '') + n;
  }
  function bsTime(v, k) {
    const s = k === 'a' ? 0.001 + v * v * v * 5 : 0.003 + v * v * v * 10;
    return s < 1 ? Math.round(s * 1000) + ' ms' : s.toFixed(1) + ' s';
  }
  function bsLfoHz(v) {
    return 0.1 * Math.pow(2, v * 7);
  }
  function bsEnvs() {
    return BS.envSel === 0 ? [BS.p.amp] : BS.envSel === 1 ? [BS.p.mod] : [BS.p.amp, BS.p.mod];
  }
  function bsInfo(c) {
    // [name, value as text, short value for the 3-character display]
    const id = c.id,
      P = BS.p,
      o = P.o[BS.oscSel],
      n = 'Osc ' + (BS.oscSel + 1) + ' ',
      v = c.v,
      e = bsEnvs()[0],
      en = ['Amp ', 'Mod ', 'Amp+Mod '][BS.envSel],
      l = id === 'bslfo1' ? P.l1 : P.l2;
    switch (id) {
      case 'bsfine':
        return [n + 'Fine', Math.round((v - 0.5) * 200) + ' cents', bip(v)];
      case 'bscoarse':
        var st = Math.round((v - 0.5) * 24);
        return [n + 'Coarse', (st > 0 ? '+' : '') + st + ' semi', String(st)];
      case 'bspenv':
        return [n + 'Pitch Mod Env', bip(v), bip(v)];
      case 'bsplfo':
        return [n + 'Pitch LFO 1', bip(v), bip(v)];
      case 'bspw':
        return [
          n + (P.pwsrc === 1 ? 'Pulse Width' : P.pwsrc === 0 ? 'PWM by Mod Env' : 'PWM by LFO 2'),
          P.pwsrc === 1 ? Math.round(50 - v * 45) + '%' : String(Math.round(v * 127)),
          String(Math.round(v * 127))
        ];
      case 'bstempo':
        return ['Tempo', M.bpm.toFixed(1) + ' BPM · shared', String(Math.round(M.bpm))];
      case 'bsrhythm':
        return ['Rhythm', String(BS.rhythm + 1), String(BS.rhythm + 1)];
      case 'bsnotemode':
        return ['Note Mode', BSNM[BS.noteMode], BSNM[BS.noteMode].slice(0, 3)];
      case 'bsarpoct':
        return [BS.noteMode >= 6 ? 'Sequence' : 'Arp Octaves', String(BS.arpOct), String(BS.arpOct)];
      case 'bslfo1':
      case 'bslfo2':
        return [
          'LFO ' + (id === 'bslfo1' ? 1 : 2) + (BS.lfoMode ? ' Speed' : ' Delay'),
          BS.lfoMode ? bsLfoHz(l.rate).toFixed(2) + ' Hz' : (l.delay * 4).toFixed(1) + ' s',
          String(Math.round(v * 127))
        ];
      case 'bsfreq':
        return ['Filter Frequency', Math.round(30 * Math.pow(2, v * 9.3)) + ' Hz', String(Math.round(v * 127))];
      case 'bsfenv':
      case 'bsflfo':
        return [c.name, bip(v), bip(v)];
      case 'bsA':
        return [en + 'Attack', bsTime(e.a, 'a'), String(Math.round(v * 127))];
      case 'bsD':
        return [en + 'Decay', bsTime(e.d), String(Math.round(v * 127))];
      case 'bsS':
        return [en + 'Sustain', String(Math.round(v * 127)), String(Math.round(v * 127))];
      case 'bsR':
        return [en + 'Release', bsTime(e.r), String(Math.round(v * 127))];
      case 'bsnoise':
        return [
          ['Ext In', 'Ring Mod', 'Noise'][P.mixsw] + ' level',
          P.mixsw === 0 ? 'nothing plugged in' : String(Math.round(v * 127)),
          String(Math.round(v * 127))
        ];
      case 'bspitch':
        return ['Pitch wheel', bip(v), bip(v)];
    }
    return [c.name, String(Math.round(v * 127)), String(Math.round(v * 127))];
  }
  var BSSWN = {
    bsoscsel: ['Osc 1', 'Osc 2'],
    bspwsrc: ['Mod Env', 'Manual', 'LFO 2'],
    bssuboct: ['-1 octave', '-2 octaves'],
    bssubwave: ['Sine', 'Narrow pulse', 'Square'],
    bsmixsw: ['Ext', 'Ring', 'Noise'],
    bsftype: ['Classic', 'Acid'],
    bsslope: ['12 dB', '24 dB'],
    bsshape: ['Low pass', 'Band pass', 'High pass'],
    bslfomode: ['Delay', 'Speed'],
    bsenvsel: ['Amp Env', 'Mod Env', 'Amp + Mod Env'],
    bstrig: ['Autoglide', 'Single', 'Multi']
  };
  function bsLabel(c) {
    if (c.kind === 'key') {
      const n = bsNote(c.n);
      return NOTEN[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
    }
    if (c.kind === 'knob' || c.kind === 'fader') {
      const i = bsInfo(c);
      return i[0] + ' ' + i[1] + ' · scroll or drag';
    }
    if (c.sw) return c.name + ': ' + BSSWN[c.id][c.pos] + ' · click';
    if (c.id === 'bsrange') return 'Osc ' + (BS.oscSel + 1) + ' Range ' + BSRANGE[BS.p.o[BS.oscSel].range];
    if (c.id === 'bswave') return 'Osc ' + (BS.oscSel + 1) + ' Waveform: ' + BSWAVE[BS.p.o[BS.oscSel].wave];
    if (c.id === 'bslfo1w') return 'LFO 1 waveform: ' + BSLW[BS.p.l1.wave];
    if (c.id === 'bslfo2w') return 'LFO 2 waveform: ' + BSLW[BS.p.l2.wave];
    return c.name;
  }
  function bsPaintDisp() {
    const g = bsDispC.getContext('2d'),
      now = performance.now();
    g.fillStyle = '#111118';
    g.fillRect(0, 0, 288, 100);
    const s = now < BS.msgUntil ? BS.msg : 'P' + ('0' + (BS.cur + 1)).slice(-2);
    g.font = '74px "Pixel Game", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#66ECC3';
    g.fillText(s.slice(0, 4), 144, 52, 250);
    bsDispT.needsUpdate = true;
  }
  function bsSync() {
    const P = BS.p,
      o = P.o[BS.oscSel],
      e = bsEnvs()[0];
    var m = {
      bsfine: o.fine,
      bscoarse: o.coarse,
      bspenv: o.penv,
      bsplfo: o.plfo,
      bspw: o.pw,
      bsmix1: P.mix1,
      bsmix2: P.mix2,
      bssub: P.sub,
      bsnoise: P.nlev,
      bsres: P.res,
      bsfenv: P.fenv,
      bsod: P.od,
      bsflfo: P.flfo,
      bsfreq: P.freq,
      bsglide: P.glide,
      bsdist: P.dist,
      bsofm: P.ofm,
      bsA: e.a,
      bsD: e.d,
      bsS: e.s,
      bsR: e.r,
      bslfo1: BS.lfoMode ? P.l1.rate : P.l1.delay,
      bslfo2: BS.lfoMode ? P.l2.rate : P.l2.delay,
      bsrhythm: BS.rhythm / 31,
      bsnotemode: BS.noteMode / 7,
      bsarpoct: (BS.arpOct - 1) / 3
    };
    Object.keys(m).forEach(function (k) {
      CT[k].v = m[k];
      CT[k].show();
    });
    CT.bsvol.show();
    var s = {
      bsoscsel: BS.oscSel,
      bspwsrc: P.pwsrc,
      bssuboct: P.suboct,
      bssubwave: P.subwave,
      bsmixsw: P.mixsw,
      bsftype: P.ftype,
      bsslope: P.slope,
      bsshape: P.shape,
      bslfomode: BS.lfoMode,
      bsenvsel: BS.envSel,
      bstrig: P.trig
    };
    Object.keys(s).forEach(function (k) {
      CT[k].set(s[k]);
    });
    BS.dirty = true;
  }
  bsSync();

  /* ---- audio: the oscillators run all the time; a note sets their pitch and opens the envelopes ---- */
  var BSA = null;
  function bsAudio() {
    if (BSA) return true;
    unlock();
    if (!AU.ready) return false;
    var A = {},
      t = ac.currentTime;
    function G(v) {
      const g = ac.createGain();
      g.gain.value = v;
      return g;
    }
    function K(v) {
      const c = ac.createConstantSource();
      c.offset.value = v;
      c.start();
      return c;
    }
    function pulseWave(d) {
      const n = 48,
        re = new Float32Array(n),
        im = new Float32Array(n);
      for (let h = 1; h < n; h++) re[h] = (2 / (h * Math.PI)) * Math.sin(h * Math.PI * d);
      return ac.createPeriodicWave(re, im);
    }
    A.bend = K(0);
    A.l1 = K(0);
    A.l2 = K(0);
    A.menv = K(0);
    A.narrow = pulseWave(0.2);
    A.bus = G(1);
    A.o = [0, 1].map(function () {
      const o = ac.createOscillator(),
        dir = G(1),
        dl = ac.createDelay(0.1),
        inv = G(0),
        out = G(0),
        l1g = G(0),
        peg = G(0),
        pwl = G(0),
        pwe = G(0);
      o.type = 'sawtooth';
      o.frequency.value = 110;
      o.connect(dir);
      dir.connect(out);
      o.connect(dl);
      dl.connect(inv);
      inv.connect(out);
      out.connect(A.bus);
      A.bend.connect(o.detune);
      A.l1.connect(l1g);
      l1g.connect(o.detune);
      A.menv.connect(peg);
      peg.connect(o.detune);
      A.l2.connect(pwl);
      pwl.connect(dl.delayTime);
      A.menv.connect(pwe);
      pwe.connect(dl.delayTime);
      o.start();
      return { o: o, dl: dl, inv: inv, out: out, l1g: l1g, peg: peg, pwl: pwl, pwe: pwe };
    });
    A.sub = ac.createOscillator();
    A.sub.frequency.value = 55;
    A.subG = G(0);
    A.sub.connect(A.subG);
    A.subG.connect(A.bus);
    A.bend.connect(A.sub.detune);
    A.o[0].l1g.connect(A.sub.detune);
    A.o[0].peg.connect(A.sub.detune);
    A.sub.start();
    A.nz = ac.createBufferSource();
    A.nz.buffer = AU.noise;
    A.nz.loop = true;
    A.nG = G(0);
    A.nz.connect(A.nG);
    A.nG.connect(A.bus);
    A.nz.start();
    A.ring = G(0);
    A.ringG = G(0);
    A.o[0].o.connect(A.ring);
    A.o[1].o.connect(A.ring.gain);
    A.ring.connect(A.ringG);
    A.ringG.connect(A.bus);
    const sh = new Float32Array(2048);
    for (let k = 0; k < 2048; k++) {
      const x = k / 1024 - 1;
      sh[k] = Math.tanh(x * 2.5) / Math.tanh(2.5);
    }
    A.odPre = G(1);
    A.odWs = ac.createWaveShaper();
    A.odWs.curve = sh;
    A.odWs.oversample = '2x';
    A.odPost = G(1);
    A.f1 = ac.createBiquadFilter();
    A.f2 = ac.createBiquadFilter();
    A.fe = G(0);
    A.fl = G(0);
    A.ofm = G(0);
    A.menv.connect(A.fe);
    A.l2.connect(A.fl);
    A.o[1].o.connect(A.ofm);
    [A.f1, A.f2].forEach(function (f) {
      A.fe.connect(f.detune);
      A.fl.connect(f.detune);
      A.ofm.connect(f.detune);
    });
    A.vca = G(0);
    A.dPre = G(1);
    A.dWs = ac.createWaveShaper();
    A.dWs.curve = sh;
    A.dWs.oversample = '2x';
    A.dPost = G(1);
    A.vol = G(0.3);
    A.bus.connect(A.odPre);
    A.odPre.connect(A.odWs);
    A.odWs.connect(A.odPost);
    A.odPost.connect(A.f1);
    A.f1.connect(A.f2);
    A.f2.connect(A.vca);
    A.vca.connect(A.dPre);
    A.dPre.connect(A.dWs);
    A.dWs.connect(A.dPost);
    A.dPost.connect(A.vol);
    A.vol.connect(AU.ch[2].inp);
    BSA = A;
    bsApply(true);
    return true;
  }
  function bsDuty(o) {
    return BS.p.pwsrc === 1 ? 0.5 - o.pw * 0.45 : 0.5;
  }
  function bsApply(init) {
    if (!BSA) return;
    var A = BSA,
      P = BS.p,
      t = ac.currentTime,
      mw = CT.bsmod.v;
    function S(p, v) {
      if (init) p.value = v;
      else p.setTargetAtTime(v, t, 0.015);
    }
    P.o.forEach(function (o, k) {
      const N = A.o[k],
        ty = ['sine', 'triangle', 'sawtooth', 'sawtooth'][o.wave],
        f = BS.f[k];
      if (N.o.type !== ty) N.o.type = ty;
      S(N.inv.gain, o.wave === 3 ? -1 : 0);
      S(N.dl.delayTime, Math.min(0.09, bsDuty(o) / f));
      S(N.o.detune, (o.fine - 0.5) * 200);
      const ld = (o.plfo - 0.5) * 2,
        pd = (o.penv - 0.5) * 2;
      S(N.l1g.gain, ld * Math.abs(ld) * 1200 + mw * 60);
      S(N.peg.gain, pd * Math.abs(pd) * 2400);
      S(N.pwl.gain, o.wave === 3 && P.pwsrc === 2 ? (o.pw * 0.4) / f : 0);
      S(N.pwe.gain, o.wave === 3 && P.pwsrc === 0 ? (-o.pw * 0.42) / f : 0);
      S(N.out.gain, Math.pow(k ? P.mix2 : P.mix1, 2) * 0.55);
    });
    const st = ['sine', null, 'square'][P.subwave];
    if (st) {
      if (A.sub.type !== st) A.sub.type = st;
    } else if (A.subT !== 'n') A.sub.setPeriodicWave(A.narrow);
    A.subT = st ? 's' : 'n';
    S(A.sub.detune, (P.o[0].fine - 0.5) * 200);
    S(A.subG.gain, P.sub * P.sub * 0.7);
    S(A.nG.gain, P.mixsw === 2 ? P.nlev * P.nlev * 0.5 : 0);
    S(A.ringG.gain, P.mixsw === 1 ? P.nlev * P.nlev * 0.7 : 0);
    S(A.odPre.gain, 1 + P.od * 9);
    S(A.odPost.gain, 1 / (1 + P.od * 2.2));
    const fty = P.ftype ? 'lowpass' : ['lowpass', 'bandpass', 'highpass'][P.shape],
      hz = 30 * Math.pow(2, P.freq * 9.3),
      two = P.ftype || P.slope;
    if (A.f1.type !== fty) A.f1.type = fty;
    const t2 = two ? fty : 'allpass';
    if (A.f2.type !== t2) A.f2.type = t2;
    S(A.f1.frequency, hz);
    S(A.f2.frequency, hz);
    S(A.f1.Q, P.ftype ? 0.6 + P.res * P.res * 26 : 0.6 + P.res * P.res * 16);
    S(A.f2.Q, P.ftype ? 0.9 + P.res * 2 : 0.6);
    const fd = (P.fenv - 0.5) * 2,
      fl = (P.flfo - 0.5) * 2;
    S(A.fe.gain, fd * Math.abs(fd) * 8400);
    S(A.fl.gain, fl * Math.abs(fl) * 4800);
    S(A.ofm.gain, P.ofm * P.ofm * 4800);
    S(A.dPre.gain, 1 + P.dist * 24);
    S(A.dPost.gain, 1 / (1 + P.dist * 3));
    S(A.vol.gain, Math.pow(CT.bsvol.v, 1.6) * 0.62);
  }
  function bsNote(keyIx) {
    return 36 + BS.oct * 12 + BS.transp + keyIx;
  }
  function bsPitch(n, t, gl) {
    var A = BSA,
      P = BS.p;
    P.o.forEach(function (o, k) {
      const f = mtof(n + (o.range - 1) * 12 + Math.round((o.coarse - 0.5) * 24));
      BS.f[k] = f;
      const fp = A.o[k].o.frequency;
      if (gl > 0) {
        fp.setTargetAtTime(f, t, gl / 3);
      } else fp.setValueAtTime(f, t);
      if (o.wave === 3) A.o[k].dl.delayTime.setValueAtTime(Math.min(0.09, bsDuty(o) / f), t);
    });
    const sf = BS.f[0] / (P.suboct ? 4 : 2);
    if (gl > 0) A.sub.frequency.setTargetAtTime(sf, t, gl / 3);
    else A.sub.frequency.setValueAtTime(sf, t);
  }
  function bsEnvOn(t, vel, dur) {
    const A = BSA,
      P = BS.p,
      lv = 0.45 + 0.55 * vel;
    [
      [A.vca.gain, P.amp, lv],
      [A.menv.offset, P.mod, 1]
    ].forEach(function (e) {
      const a = 0.001 + Math.pow(e[1].a, 3) * 5,
        d = 0.003 + Math.pow(e[1].d, 3) * 10;
      e[0].cancelScheduledValues(t);
      e[0].setTargetAtTime(e[2], t, Math.max(0.0008, a / 4));
      if (dur == null || a < dur) e[0].setTargetAtTime(e[1].s * e[2], t + a, d / 3);
    });
  }
  function bsEnvOff(t, cancel) {
    const A = BSA,
      P = BS.p;
    [
      [A.vca.gain, P.amp],
      [A.menv.offset, P.mod]
    ].forEach(function (e) {
      if (cancel) e[0].cancelScheduledValues(t);
      e[0].setTargetAtTime(0, t, (0.003 + Math.pow(e[1].r, 3) * 10) / 3);
    });
  }
  function bsGate(n, vel, t, legato, dur) {
    const P = BS.p,
      gl = P.glide * P.glide * 2,
      useGl = gl > 0.004 && BS.cur_n != null && (P.trig !== 0 || legato);
    bsPitch(n, t, useGl ? gl : 0);
    if (!(legato && P.trig !== 2)) bsEnvOn(t, vel, dur);
    BS.cur_n = n;
    BS.noteT = t;
  }
  function bsNoteAt(n, vel, t, dur, tied) {
    bsGate(n, vel, t, !!tied, dur);
    bsEnvOff(t + dur, false);
    BS.vis.push({ t: t, n: n, d: dur });
  }
  function bsHeld() {
    return BS.order.filter(function (n) {
      return BS.down[n] || BS.latched[n];
    });
  }
  function bsKeyDown(n, vel) {
    if (!bsAudio()) return;
    vel = vel || 0.8;
    const t = ac.currentTime + 0.003;
    if (BS.trArm) {
      BS.transp = clamp(n - (36 + BS.oct * 12 + BS.transp) - 12, -12, 12);
      BS.trArm = false;
      bsSay((BS.transp > 0 ? '+' : '') + BS.transp, 1600);
      return;
    }
    if (BS.arpOn && BS.noteMode === 6) {
      const sq = BS.seqs[BS.arpOct - 1];
      if (BS.recFresh) {
        sq.length = 0;
        BS.recFresh = false;
      }
      if (sq.length < 32) sq.push({ n: n });
      bsSay(sq.length);
      bsNoteAt(n, vel, t, 0.22);
      bsSaveSoon();
      return;
    }
    BS.lastKey = n;
    BS.lastVel = vel;
    if (BS.latch && BS.arpOn) {
      if (BS.latched[n]) {
        delete BS.latched[n];
        BS.order = BS.order.filter(function (q) {
          return q !== n;
        });
        return;
      }
      BS.latched[n] = 1;
      BS.order.push(n);
      if (!M.playing) bsNoteAt(n, vel, t, 0.2);
      return;
    }
    if (BS.latch) {
      if (BS.holdN === n) {
        bsEnvOff(t, true);
        BS.holdN = null;
        return;
      }
      const leg = BS.holdN != null;
      BS.holdN = n;
      bsGate(n, vel, t, leg);
      return;
    }
    BS.down[n] = 1;
    BS.order = BS.order.filter(function (q) {
      return q !== n;
    });
    BS.order.push(n);
    if (BS.arpOn && M.playing) return;
    const legato = BS.stack.length > 0;
    BS.stack = BS.stack.filter(function (q) {
      return q !== n;
    });
    BS.stack.push(n);
    bsGate(n, vel, t, legato);
  }
  function bsKeyUp(n) {
    if (!BS.down[n] || !BSA) return;
    delete BS.down[n];
    BS.order = BS.order.filter(function (q) {
      return q !== n || BS.latched[n];
    });
    const was = BS.stack.indexOf(n) >= 0;
    BS.stack = BS.stack.filter(function (q) {
      return q !== n;
    });
    if (!was) return;
    const t = ac.currentTime + 0.003;
    if (BS.stack.length) bsGate(BS.stack[BS.stack.length - 1], BS.lastVel, t, true);
    else bsEnvOff(t, true);
  }
  function bsAllOff() {
    BS.down = {};
    BS.latched = {};
    BS.order = [];
    BS.stack = [];
    BS.holdN = null;
    if (BSA) bsEnvOff(ac.currentTime, true);
  }
  function bsClock(t, N, sd, sw) {
    // one call per 16th from the drum machine
    if (!BS.arpOn || !BSA) return;
    const tt = t + (N % 2 ? sw * sd : 0),
      h = bsHeld(),
      vel = BS.lastVel;
    if (BS.noteMode === 6) return;
    if (BS.noteMode === 7) {
      const sq = BS.seqs[BS.arpOct - 1];
      if (!sq.length || !h.length) {
        BS.seqI = 0;
        return;
      }
      const st = sq[BS.seqI % sq.length],
        nx = sq[(BS.seqI + 1) % sq.length];
      BS.seqI++;
      if (st.rest) return;
      bsNoteAt(st.n + (h[h.length - 1] - 48), vel, tt, nx && nx.tie ? sd * 1.15 : sd * 0.55, st.tie);
      return;
    }
    if (!h.length) {
      BS.arpI = 0;
      return;
    }
    if (BSRH[BS.rhythm][N % 16] !== 'x') return;
    var base =
        BS.noteMode === 4
          ? h.slice()
          : h.slice().sort(function (a, b) {
              return a - b;
            }),
      all = [];
    for (var o = 0; o < BS.arpOct; o++)
      base.forEach(function (q) {
        all.push(q + 12 * o);
      });
    let L = all.length,
      i = BS.arpI++,
      m = BS.noteMode,
      n;
    if (m === 1) n = all[L - 1 - (i % L)];
    else if (m === 2) {
      const per = Math.max(1, 2 * L - 2),
        q = i % per;
      n = all[q < L ? q : per - q];
    } else if (m === 3) {
      const p2 = 2 * L,
        q2 = i % p2;
      n = all[q2 < L ? q2 : p2 - 1 - q2];
    } else if (m === 5) n = all[(Math.random() * L) | 0];
    else n = all[i % L];
    bsNoteAt(n, vel, tt, sd * 0.55);
  }
  function bsOnStart() {
    BS.arpI = 0;
    BS.seqI = 0;
    if (BS.arpOn && BSA && BS.stack.length) {
      BS.stack = [];
      bsEnvOff(ac.currentTime, true);
    }
  }
  function bsOnStop() {
    BS.vis = [];
    if (BSA && BS.arpOn) bsEnvOff(ac.currentTime, true);
  }
  function bsTempo() {
    BS.dirty = true;
  }

  /* ---- every control ---- */
  function bsCtl(c) {
    var id = c.id,
      P = BS.p,
      o = P.o[BS.oscSel],
      v = c.v,
      OK = { bsfine: 'fine', bscoarse: 'coarse', bspenv: 'penv', bsplfo: 'plfo', bspw: 'pw' },
      PK = {
        bsmix1: 'mix1',
        bsmix2: 'mix2',
        bssub: 'sub',
        bsnoise: 'nlev',
        bsres: 'res',
        bsod: 'od',
        bsfenv: 'fenv',
        bsflfo: 'flfo',
        bsfreq: 'freq',
        bsglide: 'glide',
        bsdist: 'dist',
        bsofm: 'ofm'
      },
      EK = { bsA: 'a', bsD: 'd', bsS: 's', bsR: 'r' };
    if (
      (id === 'bspenv' || id === 'bsplfo' || id === 'bsfenv' || id === 'bsflfo' || id === 'bsfine' || id === 'bscoarse') &&
      Math.abs(v - 0.5) < 0.02
    )
      v = 0.5;
    if (OK[id]) o[OK[id]] = v;
    else if (PK[id]) P[PK[id]] = v;
    else if (EK[id])
      bsEnvs().forEach(function (e) {
        e[EK[id]] = v;
      });
    else if (id === 'bslfo1' || id === 'bslfo2') {
      const l = id === 'bslfo1' ? P.l1 : P.l2;
      if (BS.lfoMode) l.rate = v;
      else l.delay = v;
    } else if (id === 'bsrhythm') BS.rhythm = Math.round(v * 31);
    else if (id === 'bsarpoct') {
      BS.arpOct = 1 + Math.round(v * 3);
      BS.seqI = 0;
    } else if (id === 'bsnotemode') {
      const nm = Math.round(v * 7);
      if (nm !== BS.noteMode) {
        BS.noteMode = nm;
        BS.arpI = 0;
        BS.seqI = 0;
        BS.recFresh = nm === 6;
      }
    }
    bsApply();
    const i = bsInfo(c);
    bsSay(i[2]);
    if (id !== 'bspitch' && id !== 'bsmod') bsSaveSoon();
  }
  function bsTurn(c, n) {
    if (c.id === 'bstempo') {
      setBpm(M.bpm + n);
      bsSay(Math.round(M.bpm));
    }
  }
  function bsLoad(i) {
    BS.cur = (i + BS.presets.length) % BS.presets.length;
    BS.p = JSON.parse(JSON.stringify(BS.presets[BS.cur]));
    bsSync();
    bsApply();
    BS.msgUntil = 0;
    BS.dirty = true;
    bsSaveSoon();
    toast('Bass patch ' + (BS.cur + 1) + ' · ' + BS.p.name);
  }
  function bsPress(c) {
    const id = c.id,
      P = BS.p,
      o = P.o[BS.oscSel];
    BS.dirty = true;
    if (c.kind === 'key') {
      let vel = 0.8;
      if (c._hit) {
        const lp = BSG.worldToLocal(c._hit.point.clone());
        vel = clamp(0.4 + (0.6 * (lp.z - c.zf)) / c.len, 0.35, 1);
      }
      c.note = bsNote(c.n);
      bsKeyDown(c.note, vel);
      return;
    }
    if (c.sw) {
      const np = (c.pos + 1) % c.n;
      c.set(np);
      switch (id) {
        case 'bsoscsel':
          BS.oscSel = np;
          break;
        case 'bspwsrc':
          P.pwsrc = np;
          break;
        case 'bssuboct':
          P.suboct = np;
          break;
        case 'bssubwave':
          P.subwave = np;
          break;
        case 'bsmixsw':
          P.mixsw = np;
          break;
        case 'bsftype':
          P.ftype = np;
          break;
        case 'bsslope':
          P.slope = np;
          break;
        case 'bsshape':
          P.shape = np;
          break;
        case 'bslfomode':
          BS.lfoMode = np;
          break;
        case 'bsenvsel':
          BS.envSel = np;
          break;
        case 'bstrig':
          P.trig = np;
          break;
      }
      bsSync();
      bsApply();
      toast(c.name + ': ' + BSSWN[id][np]);
      bsSaveSoon();
      return;
    }
    switch (id) {
      case 'bsprev':
      case 'bsnext':
        bsLoad(BS.cur + (id === 'bsnext' ? 1 : -1));
        return;
      case 'bssave':
        BS.presets[BS.cur] = JSON.parse(JSON.stringify(P));
        bsSave();
        bsSay('SAV');
        toast('Bass patch ' + (BS.cur + 1) + ' saved');
        return;
      case 'bsrange':
        o.range = (o.range + 1) % 4;
        bsSay(BSRANGE[o.range]);
        if (BSA && BS.cur_n != null) bsPitch(BS.cur_n, ac.currentTime, 0);
        bsSaveSoon();
        return;
      case 'bswave':
        o.wave = (o.wave + 1) % 4;
        bsApply();
        toast('Osc ' + (BS.oscSel + 1) + ': ' + BSWAVE[o.wave]);
        bsSaveSoon();
        return;
      case 'bslfo1w':
        P.l1.wave = (P.l1.wave + 1) % 4;
        toast('LFO 1: ' + BSLW[P.l1.wave]);
        bsSaveSoon();
        return;
      case 'bslfo2w':
        P.l2.wave = (P.l2.wave + 1) % 4;
        toast('LFO 2: ' + BSLW[P.l2.wave]);
        bsSaveSoon();
        return;
      case 'bson':
        if (BS.arpOn && BS.noteMode === 6) {
          const sq = BS.seqs[BS.arpOct - 1];
          if (sq.length) {
            sq[sq.length - 1].tie = 1;
            bsSay('tIE');
          }
          return;
        }
        BS.arpOn = !BS.arpOn;
        bsAllOff();
        BS.arpI = 0;
        BS.seqI = 0;
        BS.recFresh = BS.noteMode === 6;
        toast(BS.arpOn ? (M.playing ? 'Arp on · hold or latch keys' : 'Arp on · it runs with the drum machine') : 'Arp off');
        return;
      case 'bslatch':
        if (BS.arpOn && BS.noteMode === 6) {
          const s2 = BS.seqs[BS.arpOct - 1];
          if (BS.recFresh) {
            s2.length = 0;
            BS.recFresh = false;
          }
          if (s2.length < 32) s2.push({ rest: 1 });
          bsSay(s2.length);
          return;
        }
        BS.latch = !BS.latch;
        if (!BS.latch) bsAllOff();
        toast(BS.latch ? (BS.arpOn ? 'Latch on · click keys to add or remove them' : 'Key hold on') : 'Latch off');
        return;
      case 'bstranspose':
        BS.trArm = !BS.trArm;
        if (BS.trArm) toast('Transpose: press a key (middle C = no shift)');
        return;
      case 'bsfn':
        BS.fn = !BS.fn;
        toast(BS.fn ? 'Function: on-key functions are not fitted yet' : 'Function off');
        return;
      case 'bsoctdn':
      case 'bsoctup':
        if (BS.fn) {
          BS.oct = 0;
          BS.transp = 0;
        } else BS.oct = clamp(BS.oct + (id === 'bsoctup' ? 1 : -1), -2, 3);
        bsAllOff();
        bsSay((BS.oct > 0 ? '+' : '') + BS.oct);
        return;
    }
  }
  function bsRelease(c) {
    if (c.kind === 'key' && c.note != null) {
      bsKeyUp(c.note);
      c.note = null;
    }
  }
  function bsKbDown(k) {
    if (k === 'z' || k === 'x') {
      BS.kbOct = clamp(BS.kbOct + (k === 'x' ? 1 : -1), -2, 2);
      bsSay((BS.kbOct > 0 ? '+' : '') + BS.kbOct);
      return true;
    }
    const i = MFKB.indexOf(k);
    if (i < 0 || k.length !== 1) return false;
    if (BS.kb[k] != null) return true;
    const n = 36 + (BS.oct + BS.kbOct) * 12 + BS.transp + i;
    BS.kb[k] = n;
    bsKeyDown(n, 0.85);
    return true;
  }
  function bsKbUp(k) {
    if (BS.kb[k] != null) {
      bsKeyUp(BS.kb[k]);
      delete BS.kb[k];
    }
  }
  function bsLfo(i, dt, l) {
    let ph = BS.lph[i] + bsLfoHz(l.rate) * dt,
      wrap = ph >= 1;
    ph -= Math.floor(ph);
    BS.lph[i] = ph;
    if (wrap) BS.lsh[i] = Math.random() * 2 - 1;
    let v = l.wave === 0 ? 1 - 4 * Math.abs(ph - 0.5) : l.wave === 1 ? 1 - 2 * ph : l.wave === 2 ? (ph < 0.5 ? 1 : -1) : BS.lsh[i];
    const dl = l.delay * 4;
    if (dl > 0.02 && ac) v *= clamp((ac.currentTime - BS.noteT) / dl, 0, 1);
    return v;
  }
  function bsUpdate(now, dt) {
    var P = BS.p,
      t = ac ? ac.currentTime : 0,
      blink = now % 420 < 210,
      i;
    if (!(drag && drag.c === CT.bspitch) && Math.abs(CT.bspitch.v - 0.5) > 0.002) {
      CT.bspitch.v = lerp(CT.bspitch.v, 0.5, 1 - Math.exp(-dt * 14));
      CT.bspitch.show();
    }
    BS.lval[0] = bsLfo(0, dt, P.l1);
    BS.lval[1] = bsLfo(1, dt, P.l2);
    if (BSA) {
      BSA.l1.offset.setTargetAtTime(BS.lval[0], t, 0.01);
      BSA.l2.offset.setTargetAtTime(BS.lval[1], t, 0.01);
      BSA.bend.offset.setTargetAtTime((CT.bspitch.v - 0.5) * 2 * 200, t, 0.01);
      const sv = snCv(2) * 2400;
      BSA.f1.detune.setTargetAtTime(sv, t, 0.02);
      BSA.f2.detune.setTargetAtTime(sv, t, 0.02);
    }
    var lit = {};
    if (ac)
      BS.vis = BS.vis.filter(function (e) {
        if (e.t <= t && e.t + e.d > t) lit[e.n] = 1;
        return e.t + e.d > t;
      });
    BS.stack.forEach(function (n) {
      lit[n] = 1;
    });
    if (BS.holdN != null) lit[BS.holdN] = 1;
    BSKEYS.forEach(function (c) {
      const n = bsNote(c.n);
      keyGlow(c, c.down || lit[n], BS.latched[n], dt);
    });
    const o = P.o[BS.oscSel];
    for (i = 0; i < 4; i++) {
      ledOn(BSLED['rg' + i], o.range === i);
      ledOn(BSLED['wv' + i], o.wave === i);
      ledOn(BSLED['la' + i], P.l1.wave === i ? 0.35 + Math.abs(BS.lval[0]) * 0.65 : 0);
      ledOn(BSLED['lb' + i], P.l2.wave === i ? 0.35 + Math.abs(BS.lval[1]) * 0.65 : 0);
    }
    for (i = 0; i < 3; i++) {
      ledOn(BSLED['sw' + i], P.subwave === i);
      ledOn(BSLED['sh' + i], !P.ftype && P.shape === i);
      ledOn(BSLED['tg' + i], P.trig === i);
    }
    ledOn(BSLED.so0, P.suboct === 0);
    ledOn(BSLED.so1, P.suboct === 1);
    ledOn(BSLED.ft0, !P.ftype);
    ledOn(BSLED.ft1, P.ftype);
    ledOn(BSLED.sl0, !P.ftype && !P.slope);
    ledOn(BSLED.sl1, P.ftype || P.slope);
    ledOn(BSLED.sync, 0);
    ledOn(BSLED.on, BS.arpOn);
    ledOn(BSLED.latch, BS.latch);
    ledOn(BSLED.tempo, M.playing && SEQ.visStep % 4 === 0);
    var B = {
      bson: BS.arpOn && (BS.noteMode !== 6 || blink),
      bslatch: BS.latch,
      bstranspose: BS.trArm ? blink : BS.transp !== 0,
      bsfn: BS.fn,
      bsoctdn: BS.oct < 0,
      bsoctup: BS.oct > 0
    };
    CTLIST.forEach(function (c) {
      if (c.dev !== 'bs' || c.kind !== 'btn' || c.sw) return;
      let L = B[c.id] ? 1 : 0;
      if (c.down) L = Math.max(L, 0.8);
      if (L !== c.lit) {
        c.lit = L;
        if (c.sp) c.setBg(L ? c.bgL : c.bg0);
        c.paintLit();
      }
      const ty = c.y0 - (c.down ? 0.003 : 0);
      if (c.m.position.y !== ty) c.m.position.y = ty;
    });
    if (now > BS.msgUntil && BS.msg) {
      BS.msg = '';
      BS.dirty = true;
    }
    if (BS.dirty) {
      BS.dirty = false;
      bsPaintDisp();
    }
  }

  RESTORE[BSSAVE] = function () {
    bsRestore();
    CT.bsvol.show();
    bsSync();
    bsApply();
    BS.dirty = true;
  };
  SAVENOW.push(bsSave);
