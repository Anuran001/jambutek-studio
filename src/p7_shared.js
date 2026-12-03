
  /* ================= more shared builders: long faders, slide switches, LEDs, key beds ================= */
  function vfader(id, px, pyT, pyB, name, def, opt) {
    opt = opt || {};
    var zT = LZ(pyT),
      zB = LZ(pyB),
      g = new THREE.Group();
    g.position.set(LX(px), 0, 0);
    HOST.add(g);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.002, zB - zT + 0.012), new THREE.MeshBasicMaterial({ color: 0x050608 }));
    slot.position.set(0, 0.001, (zT + zB) / 2);
    slot.userData.noShadow = true;
    g.add(slot);
    var capE = opt.edge
      ? new THREE.Color(opt.color).multiplyScalar(0.5).getHex()
      : 0x000000; /* the outlined (JBMX-10) caps glow a little in their own colour, so the lamps do not wash them white */
    var capM = new THREE.MeshPhongMaterial({
      color: opt.edge ? new THREE.Color(opt.color).multiplyScalar(0.55).getHex() : opt.color || 0x9a9a96,
      shininess: opt.edge ? 6 : 30,
      specular: opt.edge ? 0x080808 : 0x222222,
      flatShading: true,
      emissive: capE
    });
    var cap = new THREE.Mesh(new THREE.BoxGeometry(opt.w || 0.022, opt.h || 0.011, opt.d || 0.014), capM);
    g.add(cap);
    if (opt.edge) {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry((opt.w || 0.022) + 0.0012, (opt.h || 0.011) * 0.96, (opt.d || 0.014) + 0.0012),
        new THREE.MeshBasicMaterial({ color: 0x050505 })
      );
      cap.add(edge);
    } /* a thin black outline round the cap */
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry((opt.w || 0.022) + 0.0005, (opt.h || 0.011) + 0.0005, 0.002),
      new THREE.MeshBasicMaterial({ color: opt.stripe || 0x15171a })
    );
    cap.add(stripe);
    const hit = new THREE.Mesh(new THREE.BoxGeometry((opt.w || 0.022) + 0.012, 0.024, zB - zT + 0.03), HITMAT);
    hit.position.set(0, 0.011, (zT + zB) / 2);
    g.add(hit);
    var c = {
      id: id,
      kind: 'fader',
      name: name,
      v: def,
      def: def,
      step: 0.04,
      mat: capM,
      cap: cap,
      show: function () {
        cap.position.set(0, (opt.h || 0.011) / 2 + 0.001, lerp(zB, zT, c.v));
      },
      hover: function (on) {
        capM.emissive.setHex(on ? 0x2e6a44 : capE);
      }
    };
    c.show();
    return reg(c, [cap, hit]);
  }
  function slide(id, px, py, n, vert, name, len, col) {
    len = len || 0.02;
    var x = LX(px),
      z = LZ(py);
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(vert ? 0.013 : len + 0.013, 0.003, vert ? len + 0.013 : 0.013),
      new THREE.MeshBasicMaterial({ color: 0x050608 })
    );
    slot.position.set(x, 0.0015, z);
    slot.userData.noShadow = true;
    HOST.add(slot);
    var mat = new THREE.MeshPhongMaterial({ color: col || 0x8a8c90, shininess: 30, specular: 0x222222, emissive: 0x000000 }),
      nub = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0058, 0.009, 10), mat);
    HOST.add(nub);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(vert ? 0.022 : len + 0.024, 0.02, vert ? len + 0.024 : 0.022), HITMAT);
    hit.position.set(x, 0.008, z);
    HOST.add(hit);
    var c = {
      id: id,
      kind: 'btn',
      name: name,
      pos: 0,
      n: n,
      sw: true,
      down: 0,
      set: function (i) {
        c.pos = i;
        const u = (n > 1 ? i / (n - 1) - 0.5 : 0) * len;
        nub.position.set(vert ? x : x + u, 0.0045, vert ? z + u : z);
      },
      hover: function (on) {
        mat.emissive.setHex(on ? 0x2e6a44 : 0x000000);
      }
    };
    c.set(0);
    return reg(c, [nub, hit]);
  }
  function ledAt(store, id, px, py, r, hex) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.002, 8), new THREE.MeshBasicMaterial({ color: 0x15171c }));
    m.position.set(LX(px), 0.0012, LZ(py));
    m.userData.noShadow = true;
    HOST.add(m);
    store[id] = { mat: m.material, col: new THREE.Color(hex || 0xffffff), off: new THREE.Color(0x24272e) };
  }
  function ledOn(l, b) {
    l.mat.color.copy(l.off).lerp(l.col, clamp(+b || 0, 0, 1));
  }
  function keybed(prefix, nKeys, x0, x1, y0, y1, S) {
    let whites = 0,
      n;
    for (n = 0; n < nKeys; n++) if ([1, 3, 6, 8, 10].indexOf(n % 12) < 0) whites++;
    var kw = (x1 - x0) / whites,
      wl = (y1 - y0) * S,
      wi = 0,
      zc = LZ((y0 + y1) / 2),
      bl = wl * 0.62,
      list = [];
    var wg = new THREE.BoxGeometry((kw - 6) * S, 0.022, wl),
      bg = new THREE.BoxGeometry(kw * 0.56 * S, 0.03, bl);
    for (n = 0; n < nKeys; n++)
      (function (n) {
        let black = [1, 3, 6, 8, 10].indexOf(n % 12) >= 0,
          m,
          mat;
        if (!black) {
          mat = new THREE.MeshPhongMaterial({ color: 0xc4c4be, emissive: 0x161615, shininess: 20, specular: 0x111111 });
          m = new THREE.Mesh(wg, mat);
          m.position.set(LX(x0 + (wi + 0.5) * kw), 0.006, zc);
          wi++;
        } else {
          mat = new THREE.MeshPhongMaterial({ color: 0x0b0c0e, emissive: 0x000000, shininess: 16, specular: 0x0a0a0a });
          m = new THREE.Mesh(bg, mat);
          m.position.set(LX(x0 + wi * kw), 0.02, LZ(y0) + bl / 2);
        }
        HOST.add(m);
        var c = {
          id: prefix + n,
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
          zf: LZ(y0),
          len: black ? bl : wl
        };
        c.hover = function (on) {
          c.hov = on;
        };
        list.push(c);
        reg(c, [m]);
      })(n);
    return list;
  }
  function keyGlow(c, on, latched, dt) {
    c.glow = lerp(c.glow, on ? 1 : 0, 1 - Math.exp(-dt * 30));
    c.m.position.y = c.y0 - c.glow * 0.007;
    c.mat.emissive.setHex(c.base).lerp(MINT, clamp(c.glow * 0.5 + (c.hov ? 0.18 : 0) + (latched ? 0.25 : 0), 0, 0.8));
  }
  /* a key that wears the faceplate's picture: its top shows the plate under it, its sides a plain spot of the same key. W2, D2: the plate's size */
  function keyPic(c, tex, W2, D2) {
    let g = c.m.geometry.clone(),
      P = g.attributes.position,
      N = g.attributes.normal,
      U = g.attributes.uv,
      i;
    const su = (c.m.position.x + W2 / 2) / W2,
      sv = 0.5 - (c.zf + c.len * (c.black ? 0.3 : 0.06)) / D2;
    for (i = 0; i < P.count; i++) {
      if (N.getY(i) > 0.5) U.setXY(i, (c.m.position.x + P.getX(i) + W2 / 2) / W2, 0.5 - (c.m.position.z + P.getZ(i)) / D2);
      else U.setXY(i, su, sv);
    }
    U.needsUpdate = true;
    c.m.geometry = g;
    c.mat.map = tex;
    c.mat.color.setHex(c.black ? 0x8e8e8e : 0x484848);
    if (!c.black) {
      c.mat.emissiveMap = tex;
      c.base = 0xa8a8a8;
      c.mat.emissive.setHex(c.base);
      c.mat.shininess = 6;
      c.mat.specular.setHex(0x000000);
    } /* the white keys glow in their own picture, like the plate, so the lamps do not wash it out */
    c.mat.needsUpdate = true;
  }
  function cable(pts, r) {
    const c = new THREE.CatmullRomCurve3(
      pts.map(function (p) {
        return new THREE.Vector3(p[0], p[1], p[2]);
      })
    );
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(c, 48, r || 0.007, 5, false),
      new THREE.MeshPhongMaterial({ color: 0x2a2b30, shininess: 40, specular: 0x333333 })
    );
    scene.add(m);
    return m;
  }
  function standFor(Y, G, W2, D2, TH, H, tilt, legX, own) {
    // tray + lip on the tilted group, legs on the upright one. Without `own` the unit gets no stand of its own: it is only noted, and p24_tables.js seats it on its side's table
    if (!own) {
      RIGREG.push({ Y: Y, G: G, W2: W2, TH: TH });
      return;
    }
    const tray = new THREE.Mesh(new THREE.BoxGeometry(W2 + 0.12, 0.024, D2 + 0.07), tableMat);
    tray.position.y = -TH - 0.014;
    G.add(tray);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W2 + 0.12, 0.05, 0.024), tableMat);
    lip.position.set(0, -TH + 0.012, D2 / 2 + 0.035);
    G.add(lip);
    [-1, 1].forEach(function (s) {
      const x = s * legX;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, H - 0.12, 0.045), metalMat);
      post.position.set(x, -H + (H - 0.12) / 2, -0.02);
      Y.add(post);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.62), metalMat);
      foot.position.set(x, -H + 0.0175, 0);
      Y.add(foot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, D2 + 0.04), metalMat);
      arm.position.set(x, -(TH + 0.05) * Math.cos(tilt), -(TH + 0.05) * Math.sin(tilt));
      arm.rotation.x = tilt;
      Y.add(arm);
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(legX * 2, 0.03, 0.03), metalMat);
    bar.position.set(0, -H + 0.28, -0.02);
    Y.add(bar);
  }
