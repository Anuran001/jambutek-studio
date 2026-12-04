const tau = 2 * Math.PI;
export class Effects {
  constructor() {
    this.units = Array.from({ length: 4 }, () => ({
      pos: 0,
      phase: 0,
      env: 0,
      buf: [new Float32Array(65536), new Float32Array(65536)],
      state: [0, 0],
      last: [0, 0],
    }));
  }
  tick(
    group,
    mode,
    l,
    r,
    rate,
    amt,
    drift,
    level,
    out,
    syncHz = 0,
    syncFrames = 0,
  ) {
    const u = this.units[group],
      p = u.pos;
    u.phase = (u.phase + (syncHz || 0.08 + 12 * rate * rate) / 48000) % 1;
    const wave = Math.sin(tau * u.phase);
    u.env += (Math.max(Math.abs(l), Math.abs(r)) - u.env) * 0.002;
    for (let c = 0; c < 2; c++) {
      const x = c ? r : l,
        b = u.buf[c],
        read = (offset) => {
          const pos = p - Math.max(1, Math.min(65534, offset)),
            j = Math.floor(pos),
            f = pos - j;
          return b[j & 65535] * (1 - f) + b[(j + 1) & 65535] * f;
        };
      let y = x;
      const wob = c ? -wave : wave;
      if (group === 0) {
        u.state[c] += (x - u.state[c]) * (0.01 + 0.8 * rate);
        const shaped = x + (rate - 0.5) * (x - u.state[c]);
        const gain = 1 + amt * (3 + 16 * drift);
        if (mode === 0) y = Math.tanh(shaped * gain);
        if (mode === 1) y = shaped + 0.35 * Math.tanh(shaped * gain);
        if (mode === 2) y = Math.tanh(gain * gain * shaped);
        if (mode === 3) y = Math.tanh(gain * (shaped + u.last[c] * amt * 0.8));
        if (mode === 4) y = shaped * Math.min(1, u.env * (2 + 18 * (1 - amt)));
        u.last[c] = y;
      } else if (group === 1) {
        let d = read(
          50 +
            (1 + wob) * 0.5 * (30 + amt * 480) +
            (mode === 0 ? 700 : 0) +
            drift * 30 * Math.sin(u.phase * 13),
        );
        if (mode === 0) y = (x + d * 0.8) / 1.5;
        if (mode === 1) y = d;
        if (mode === 2) {
          const k = 0.15 + 0.72 * (1 + wob) * 0.5;
          const all = -k * x + u.state[c];
          u.state[c] = x + k * all;
          y = x + amt * (all - x) * 0.5;
        }
        if (mode === 3) y = x * (1 - amt * (1 + wob) * 0.5);
        if (mode === 4) {
          let ph =
            ((((p * (1 - Math.pow(2, (rate - 0.5) * 2))) / 2048) % 1) + 1) % 1;
          let w = 0.5 - 0.5 * Math.cos(tau * ph);
          y =
            x * (1 - amt) +
            amt *
              (read(1 + ph * 2048) * w +
                read(1 + ((ph + 0.5) % 1) * 2048) * (1 - w));
        }
        b[p] = x;
      } else if (group === 2) {
        let time = syncFrames || 1200 + rate * 42000;
        let d = read(time * (c ? 1.07 : 1) + wob * drift * 100);
        if (mode === 1) d = Math.tanh((d + u.state[c]) * 0.7);
        if (mode === 2) d = (d + read(time * 0.73) + read(time * 0.39)) / 3;
        if (mode === 3)
          d = read(
            time * (0.3 + (0.7 * ((p >> 11) % 4)) / 3) + wob * drift * 120,
          );
        if (mode === 4)
          d = read(
            1 +
              2 * (p % Math.max(12, Math.floor(time / 2))) +
              drift * (1 + wob) * 30,
          );
        u.state[c] = d;
        b[p] = Math.tanh(x + d * (0.12 + 0.8 * amt));
        y = x + d * level;
      } else {
        u.state[c] += (x - u.state[c]) * (0.006 + 0.85 * (1 - amt) ** 2);
        if (mode === 0) y = rate > 0.5 ? x - u.state[c] : u.state[c];
        if (mode === 1) y = (x / (1 + u.env * amt * 15)) * (1 + amt);
        if (mode === 2)
          y = Math.tanh(read(20 + (1 + wob) * drift * 35) * (1 + amt * 4));
        if (mode === 3)
          y = p % Math.max(2, Math.floor(400 + rate * 600)) < amt * 170 ? 0 : x;
        if (mode === 4)
          y = x * (1 - amt) + x * Math.sin(p * (0.01 + rate)) * amt;
        b[p] = x;
      }
      out[c] =
        group === 2
          ? y
          : y * (level === 0 ? 0 : 10 ** ((level * 30 - 24) / 20));
    }
    u.pos = (p + 1) & 65535;
  }
}
