
  /* ================= the synth: a 6-voice hybrid polysynth with a 37-key keyboard, on its own angled stand =================
   Laid out from the front-panel photo in the MiniFreak manual: positions are that photo's pixels (2120 wide),
   the panel is 2080 x 818 of them, built at double size like the drum machine. */
  var MS = 0.0005558; // metres per photo pixel (578 mm panel, 2x life size)
  function mx(px) {
    return (px - 1060) * MS;
  }
  function mz(py) {
    return (py - 429) * MS;
  }
  function mm(px) {
    return (px * MS) / SC;
  } // photo pixels -> the builders' millimetre units
  var MFH = 1.0,
    MFTILT = 0.42;
  var MFY = new THREE.Group();
  MFY.position.set(MFPOS.x, MFH, MFPOS.z);
  MFY.rotation.y = MFPOS.r;
  scene.add(MFY);
  var MFG = new THREE.Group();
  MFG.rotation.x = MFTILT;
  MFY.add(MFG);
  function devBody(o, dev) {
    solid(o, 'trbody');
    o.traverse(function (m) {
      m.userData.dev = dev;
    });
  }

  var MFSRC = ['CycEnv', 'Envelope', 'LFO 1', 'LFO 2', 'Velo', 'Wheel', 'Keyboard'];
  var MFDST = ['Pitch 1+2', 'Wave 1', 'Timbre 1', 'Cutoff', 'Shape 1', 'Timbre 2', 'Level'];
  var MFROWY = [120, 135, 148, 163, 177, 191, 206],
    MFCOLX = [139, 175, 211, 247, 283, 319, 355];
  var MFSTEPN = [
    'Up',
    'Down',
    'UpDwn',
    'Rand',
    'Order',
    'Poly',
    'Walk',
    'Pattern',
    'Oct 1',
    'Oct 2',
    'Oct 3',
    'Oct 4',
    'Repeat',
    'Ratchet',
    'Rand Oct',
    'Mutate'
  ];
  var KEY0 = { x0: 364, x1: 2019, y0: 462, y1: 778 },
    KW = (KEY0.x1 - KEY0.x0) / 22;

  /* ---- the printed panel ---- */
  var mfC = mk(2048, 805),
    mfTex = null,
    mfImg = new Image();
  function paintMF() {
    const g = mfC.getContext('2d');
    if (mfImg.ok) g.drawImage(mfImg, 0, 0, 2048, 805);
    else {
      g.fillStyle = '#28262C';
      g.fillRect(0, 0, 2048, 805);
    }
    if (mfTex) mfTex.needsUpdate = true;
  } /* the POLY PIGLET plate (tools/make_polypiglet.py) */
  mfImg.onload = function () {
    mfImg.ok = true;
    paintMF();
  };
  mfImg.src = 'tr/polypiglet.jpg';
  paintMF();
  mfTex = smoothTex(mfC);

  (function () {
    const W2 = 2080 * MS,
      D2 = 818 * MS,
      TH = 0.09;
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(W2, D2),
      new THREE.MeshPhongMaterial({
        color: 0x404040,
        map: mfTex,
        emissive: 0xffffff,
        emissiveMap: mfTex,
        emissiveIntensity: 0.78,
        shininess: 8,
        specular: 0x000000
      })
    );
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    MFG.add(top);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(W2 + 0.012, TH, D2 + 0.012),
      new THREE.MeshPhongMaterial({ color: 0x17151f, shininess: 30, specular: 0x222222, flatShading: true })
    );
    body.position.y = -TH / 2 - 0.0015;
    MFG.add(body);
    RIGREG.push({ Y: MFY, G: MFG, W2: W2, TH: TH });
    devBody(MFY, 'mf');
    BLOCKS.push(devBlock(MFPOS, 0.7));
  })();

  /* ---- controls ---- */
  HOST = MFG;
  LX = mx;
  LZ = mz;
  DEV = 'mf';
  FACE = { bg: '#262A31', fg: '#F0F0EC' };
  var MFLED = {};
  function mfLed(id, px, py, r, hex) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(mm(r) * SC, mm(r) * SC, 0.002, 8),
      new THREE.MeshBasicMaterial({ color: 0x15171c })
    );
    m.position.set(mx(px), 0.0012, mz(py));
    m.userData.noShadow = true;
    MFG.add(m);
    MFLED[id] = { mat: m.material, col: new THREE.Color(hex || 0x43bddf), off: new THREE.Color(0x55515c) };
    m.material.color.setHex(0x55515c);
  }
  function ledSet(id, b) {
    const l = MFLED[id];
    l.mat.color.copy(l.off).lerp(l.col, clamp(b, 0, 1));
  }
  function rbtn(id, px, py, name, hex, arrow) {
    /* a round button in the design's cream (Shift: blue); it glows in its own colour so the lamps do not wash it white */
    var R = mm(17) * SC,
      base = new THREE.Color(hex || 0xfcf4e6),
      mat = new THREE.MeshPhongMaterial({
        color: base.clone().multiplyScalar(0.42),
        shininess: 6,
        specular: 0x000000,
        emissive: base.clone().multiplyScalar(0.55)
      });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.05, 0.008, 20), mat);
    m.position.set(mx(px), 0.004, mz(py));
    MFG.add(m);
    if (arrow) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.42, R * 0.42, 0.0006, 3), new THREE.MeshBasicMaterial({ color: 0x14141c }));
      t.rotation.y = (arrow * Math.PI) / 2;
      t.position.y = 0.0042;
      t.userData.noShadow = true;
      m.add(t);
    }
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.45, R * 1.45, 0.02, 8), HITMAT);
    hit.position.set(mx(px), 0.008, mz(py));
    MFG.add(hit);
    var c = {
        id: id,
        kind: 'btn',
        name: name,
        m: m,
        mat: mat,
        col: new THREE.Color(hex ? 0xfcf4e6 : 0x43bddf),
        lit: 0,
        hov: false,
        down: 0,
        y0: 0.004
      },
      e0 = base.clone().multiplyScalar(0.55),
      c0 = mat.color.clone();
    c.paintLit = function () {
      const k = Math.min(1, c.lit);
      mat.emissive.copy(e0).lerp(c.col, k * 0.85);
      mat.color.copy(c0).lerp(c.col, k * 0.6);
      if (c.hov) mat.emissive.lerp(MINT, 0.35);
    };
    c.hover = function (on) {
      c.hov = on;
      c.paintLit();
    };
    return reg(c, [m, hit]);
  }
  /* the POLY PIGLET's knobs: the design's twelve-sided caps, sized from the picture. Places stay in the old drawing's pixels */
  var MFKB = {
      host: MFG,
      x: function (p) {
        return (p - 2312.13) * 0.00025;
      },
      z: function (p) {
        return (p - 909.29) * 0.00025;
      },
      px: 0.00025,
      faces: null
    },
    MFQ = MS / 0.00025;
  var MFCOL = { s: '#F29280', b: '#43BDDF', o: '#F3BB70', c: '#FCF4E6', ink: '#14141C' };
  [34, 36, 38, 40, 42, 46].forEach(function (d) {
    const cap = (d / 2) * 2.258;
    TRK['pp' + d] = { r: cap * 1.33, seg: 12, ring: cap * 1.14, rc: '#14141C', cap: cap, pw: cap * 0.23, pt: cap * 0.96, pl: cap * 0.96 };
  });
  (function () {
    const KB0 = KB;
    KB = MFKB;
    function K(id, px, py, d, col, name, def, opt) {
      return trKnob(id, (px - 20) * MFQ, (py - 20) * MFQ, 'pp' + d, MFCOL[col], MFCOL.ink, name, def, opt);
    }
    const E = { endless: true };
    K('mfmatrix', 436, 157, 40, 'c', 'Matrix', 0, E);
    K('mftune', 675, 135, 46, 's', 'Tune', 0, E);
    K('mftype', 762, 135, 38, 's', 'Type', 0).detents = 7;
    K('mfwave', 851, 135, 38, 's', 'Wave', 0.5);
    K('mftimbre', 940, 135, 38, 's', 'Timbre', 0.5);
    K('mfshape', 1030, 135, 38, 's', 'Shape', 0);
    K('mfvol', 1119, 135, 38, 's', 'Volume', 0.8);
    K('mfcut', 1332, 135, 42, 'b', 'Cutoff', 0.7);
    K('mfres', 1408, 135, 42, 'b', 'Resonance', 0.1);
    K('mfenv', 1484, 135, 42, 'b', 'Env amount', 0.5);
    K('mffxtype', 1687, 135, 42, 'o', 'FX type', 0, E);
    K('mftime', 1762, 135, 36, 'o', 'Time', 0.5);
    K('mfint', 1838, 135, 36, 'o', 'Intensity', 0.5);
    K('mfamt', 1914, 135, 36, 'o', 'Amount', 0.3);
    K('mfmaster', 2001, 135, 42, 'o', 'Master', 0.75);
    K('mfglide', 487, 273, 42, 's', 'Glide', 0);
    K('mflforate', 675, 273, 42, 'b', 'LFO rate', 0.5);
    K('mflfowave', 762, 273, 34, 'b', 'LFO wave', 0).detents = 7;
    K('mfpreset', 1119, 273, 40, 'c', 'Preset', 0, E);
    K('mfrise', 1332, 273, 42, 'b', 'Rise', 0.3);
    K('mffall', 1408, 273, 42, 'b', 'Fall', 0.4);
    K('mfhold', 1484, 273, 42, 'b', 'Hold / Sustain', 0.5);
    K('mfatk', 1685, 273, 42, 's', 'Attack', 0.02);
    K('mfdec', 1761, 273, 42, 's', 'Decay', 0.4);
    K('mfsus', 1837, 273, 42, 's', 'Sustain', 0.6);
    K('mfrel', 1913, 273, 42, 's', 'Release', 0.3);
    K('mftempo', 2000, 273, 42, 's', 'Tempo', 0, E);
    KB = KB0;
  })();
  rbtn('mfshift', 95, 273, 'Shift', 0x43bddf);
  rbtn('mfoctdn', 185, 273, 'Octave down', 0, -1);
  rbtn('mfoctup', 251, 273, 'Octave up', 0, 1);
  rbtn('mfholdb', 335, 273, 'Hold · latch keys (rest when recording)');
  rbtn('mfchord', 393, 273, 'Chord');
  rbtn('mfoscsel', 581, 135, 'Oscillator select');
  rbtn('mflfosel', 581, 273, 'LFO select');
  rbtn('mfsedit', 852, 273, 'Sound Edit');
  rbtn('mfsave', 916, 273, 'Save preset');
  rbtn('mfftype', 1235, 135, 'Filter type');
  rbtn('mfcycmode', 1235, 273, 'Cycling envelope mode');
  rbtn('mffxsel', 1588, 135, 'FX select');
  rbtn('mfenvmode', 1588, 273, 'Voice mode');
  // LEDs
  mfLed('o1', 613, 126, 4);
  mfLed('o2', 613, 144, 4);
  mfLed('l1', 613, 263, 4);
  mfLed('l2', 613, 281, 4);
  mfLed('lr1', 753, 229, 4, 0xffc84a);
  mfLed('lr2', 771, 229, 4, 0xffc84a); /* below the section bars, which sit where these lights used to be */
  [0, 1, 2].forEach(function (i) {
    mfLed('ft' + i, 1268, 117 + i * 18, 4);
    mfLed('fx' + i, 1622, 117 + i * 18, 4);
    mfLed('cm' + i, 1268, 255 + i * 18, 4);
    mfLed('pg' + i, 314 + i * 36, 68, 4);
  });
  [0, 1, 2, 3].forEach(function (i) {
    mfLed('em' + i, 1622, 246 + i * 18, 4);
  });
  mfLed('fxon', 1727, 109, 4, 0xf3bb70);
  mfLed('mamt', 476, 129, 4);
  mfLed('cyc', 1512, 229, 4, 0xffc84a);
  mfLed('env', 1930, 229, 4, 0xffc84a);
  // the matrix: every dot is a little control - scroll or drag on it to set that routing's amount
  (function () {
    var geo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.0025, 8),
      hg = new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6);
    for (let r = 0; r < 7; r++)
      for (let cI = 0; cI < 7; cI++)
        (function (r, cI) {
          const mat = new THREE.MeshBasicMaterial({ color: 0x0a0b0e }),
            m = new THREE.Mesh(geo, mat);
          m.position.set(mx(MFCOLX[cI]), 0.0015, mz(MFROWY[r]));
          m.userData.noShadow = true;
          MFG.add(m);
          const hit = new THREE.Mesh(hg, HITMAT);
          hit.position.copy(m.position);
          MFG.add(hit);
          var c = {
            id: 'mfm' + r + '_' + cI,
            kind: 'knob',
            name: MFSRC[r] + ' → ' + MFDST[cI],
            v: 0.5,
            def: 0.5,
            step: 0.02,
            r: r,
            c: cI,
            m: m,
            mat: mat,
            hov: false,
            show: function () {},
            hover: function (on) {
              c.hov = on;
            }
          };
          c.click = function () {
            MF.mcur = r * 7 + cI;
            MF.medit = true;
            mfSay(c.name, mfMatTxt(r, cI));
          };
          reg(c, [m, hit]);
        })(r, cI);
  })();
  // touch buttons: the design's own, in the picture's pixels (2048 wide)
  (function () {
    var KB0 = KB,
      q = 4624.26 / 2048;
    KB = MFKB;
    function Bn(id, r, name, o) {
      o.bg = o.bg || MFCOL.c;
      const c = spButton(id, [(r[0] - 1.5) * q, (r[1] - 1.5) * q, (r[2] + 3) * q, (r[3] + 3) * q], name, o);
      c.bg0 = o.bg;
      c.ink0 = o.ink || '';
      c.bgL = o.lit || MFCOL.s;
      c.inkL = o.inkL || '';
      return c;
    }
    var D = { bg: '#100F16', ink: MFCOL.c, lit: MFCOL.c, inkL: '#14141C', size: 46, tight: 1.45 };
    function dk(t) {
      var o = {};
      Object.keys(D).forEach(function (k) {
        o[k] = D[k];
      });
      o.text = t;
      return o;
    }
    Bn('mfsm0', [38, 347, 70, 40], 'Strips: bend + wheel', dk(['KEYBOARD', 'BEND / WHEEL']));
    Bn('mfsm1', [119, 347, 72, 40], 'Strips: macros', dk(['MACROS', 'M1 / M2']));
    Bn('mfsm2', [201, 347, 70, 40], 'Strips: gate + spice', dk(['SEQ / ARP', 'GATE / SPICE']));
    Bn('mfoff', [353, 349, 44, 36], 'Arp / Seq off', { text: ['OFF'], size: 52 });
    Bn('mfarp', [407, 349, 43, 36], 'Arpeggiator', { text: ['ARP'], size: 52 });
    Bn('mfseq', [458, 349, 43, 36], 'Sequencer', { text: ['SEQ'], size: 52 });
    Bn('mfplay', [529, 347, 47, 40], 'Play / Stop', {
      draw: function (g, W, H, ink) {
        g.fillStyle = g.strokeStyle = ink;
        g.fillRect(W * 0.2, H * 0.4, W * 0.17, H * 0.2);
        skTri(g, W * 0.6, H / 2, W * 0.16, 1);
      }
    });
    Bn('mfrec', [583, 347, 48, 40], 'Record', {
      lit: '#FF4B3D',
      draw: function (g, W, H, ink) {
        g.fillStyle = ink;
        g.beginPath();
        g.arc(W / 2, H / 2, H * 0.14, 0, 7);
        g.fill();
      }
    });
    Bn('mfmods', [637, 349, 44, 36], 'Mods', { text: ['MODS'], size: 46 });
    KB = KB0;
  })();
  /* the step row is not on the POLY PIGLET's face. Its buttons are still made (the sequencer and old jams use them) but are neither drawn nor clickable */
  (function () {
    var n0 = MFG.children.length,
      TB = 0xffffff;
    for (let mfi = 0; mfi < 16; mfi++)
      button('mfst' + mfi, 765 + 54 * mfi, 393, mm(47), mm(40), String(mfi + 1), 'Step ' + (mfi + 1), TB).si = mfi;
    [16, 32, 48, 64].forEach(function (n, i) {
      button('mfpg' + i, 1647 + 54 * i, 393, mm(47), mm(40), String(n), 'Steps ' + (n - 15) + '–' + n, TB).pg = i;
    });
    button('mflast', 1863, 393, mm(47), mm(40), 'LAST', 'Last step', TB);
    MFG.children.slice(n0).forEach(function (o) {
      o.layers.set(7);
    });
  })();
  // touch strips
  function mfStrip(id, px, name, col, capCol) {
    var zTop = mz(526),
      zBot = mz(764),
      g = new THREE.Group();
    g.position.set(mx(px), 0, 0);
    MFG.add(g);
    var capM = new THREE.MeshBasicMaterial({ color: capCol }),
      cap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.003, 0.006), capM);
    cap.userData.noShadow = true;
    g.add(cap);
    var glowM = new THREE.MeshBasicMaterial({ color: col }),
      glow = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 1), glowM);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.0012;
    glow.userData.noShadow = true;
    g.add(glow);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, zBot - zTop + 0.02), HITMAT);
    hit.position.set(0, 0.005, (zTop + zBot) / 2);
    g.add(hit);
    var c = {
      id: id,
      kind: 'fader',
      name: name,
      v: 0,
      def: 0,
      step: 0.04,
      glowM: glowM,
      bip: false,
      show: function () {
        const z = lerp(zBot, zTop, c.v),
          z0 = c.bip ? (zTop + zBot) / 2 : zBot;
        cap.position.set(0, 0.002, z);
        glow.scale.y = Math.max(0.001, Math.abs(z0 - z));
        glow.position.z = (z0 + z) / 2;
      },
      hover: function (on) {
        capM.color.setHex(on ? 0x90f0a8 : capCol);
      }
    };
    c.show();
    return reg(c, [hit]);
  }
  mfStrip('mfs1', 145, 'Strip 1', 0x4aa8ff, 0xf29280);
  mfStrip('mfs2', 230, 'Strip 2', 0x4aa8ff, 0x43bddf);
  // the keyboard: 37 keys, C to C
  var MFKEYS = [],
    NOTEN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  (function () {
    var wl = (KEY0.y1 - KEY0.y0) * MS,
      wi = 0,
      zc = mz((KEY0.y0 + KEY0.y1) / 2),
      bl = wl * 0.62;
    var wg = new THREE.BoxGeometry((KW - 6) * MS, 0.022, wl),
      bg = new THREE.BoxGeometry(KW * 0.56 * MS, 0.03, bl);
    for (let n = 0; n < 37; n++)
      (function (n) {
        let pc = n % 12,
          black = [1, 3, 6, 8, 10].indexOf(pc) >= 0,
          m,
          mat;
        if (!black) {
          mat = new THREE.MeshPhongMaterial({ color: 0xc4c4be, emissive: 0x161615, shininess: 20, specular: 0x111111 });
          m = new THREE.Mesh(wg, mat);
          m.position.set(mx(KEY0.x0 + (wi + 0.5) * KW), 0.006, zc);
          wi++;
        } else {
          mat = new THREE.MeshPhongMaterial({ color: 0x0b0c0e, emissive: 0x000000, shininess: 16, specular: 0x0a0a0a });
          m = new THREE.Mesh(bg, mat);
          m.position.set(mx(KEY0.x0 + wi * KW), 0.02, mz(KEY0.y0) + bl / 2);
        }
        MFG.add(m);
        var c = {
          id: 'mfk' + n,
          kind: 'key',
          name: 'Key',
          n: n,
          black: black,
          m: m,
          mat: mat,
          y0: m.position.y,
          hov: false,
          down: 0,
          glow: 0,
          base: black ? 0x000000 : 0x161615,
          zf: mz(KEY0.y0),
          len: black ? bl : wl
        };
        c.hover = function (on) {
          c.hov = on;
        };
        MFKEYS.push(c);
        reg(c, [m]);
      })(n);
  })();
  MFKEYS.forEach(function (c) {
    keyPic(c, mfTex, 2080 * MS, 818 * MS);
  }); /* the keys take the picture's cream and black */
  // the screen
  var mfDispC = mk(320, 152),
    mfDispT = canvasTex(mfDispC);
  mfDispT.minFilter = THREE.LinearFilter;
  mfDispT.magFilter = THREE.LinearFilter;
  (function () {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(150 * MS, 71 * MS), new THREE.MeshBasicMaterial({ map: mfDispT }));
    d.rotation.x = -Math.PI / 2;
    d.position.set(mx(1016), 0.002, mz(270));
    d.userData.noShadow = true;
    MFG.add(d);
    d.userData.ia = 'trbody';
    d.userData.dev = 'mf';
    solids.push(d);
  })();
  HOST = TRG;
  LX = lx;
  LZ = lz;
  DEV = null;
  FACE = { bg: '#C9C7C0', fg: '#0B0B0D' };
