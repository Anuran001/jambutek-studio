// Renders the Poly Piglet's room presets offline through Nigel's own engine, to hear them and check their levels.
//   node tools/render_piglet.mjs <out folder>      writes one WAV per preset and prints its peak and loudness
import fs from "node:fs";
let Processor;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
globalThis.registerProcessor = (_, P) => (Processor = P);
const dir = new URL("../public/instruments/poly-piglet/", import.meta.url);
await import(new URL("worklet.js", dir));
const module = new WebAssembly.Module(fs.readFileSync(new URL("core.wasm", dir)));
const presets = JSON.parse(fs.readFileSync(process.env.PRESETS || new URL("../vendor/piglet-presets.json", import.meta.url)));
const out = process.argv[2] || ".", SR = 48000, BPM = 120, beat = 60 / BPM;
// what each one plays: [start beat, length in beats, notes]
const parts = {
  "Dub Chord": [[0.5, 0.25, [57]], [2.5, 0.25, [57]], [4.5, 0.25, [55]], [6.5, 0.25, [55]], [8.5, 0.25, [53]], [10.5, 0.25, [53]], [12.5, 0.25, [57]]],
  "Deep Sub": [0, 1.5, 2, 3, 4, 5.5, 6, 7, 8, 9.5, 10, 11, 12].map((b, i) => [b, 0.4, [[45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 45][i]]]),
  "Velvet Pad": [[0, 4, [57, 60, 64]], [4, 4, [55, 59, 62]], [8, 4, [53, 57, 60]], [12, 2.5, [57, 60, 64]]],
  "Glass Pluck": Array.from({ length: 24 }, (_, i) => [i * 0.5, 0.2, [[72, 76, 79, 84, 79, 76][i % 6]]]),
};
function wav(path, L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 4); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); }
  fs.writeFileSync(path, b);
}
for (const p of presets) {
  globalThis.sampleRate = SR; globalThis.currentTime = 0; p.bpm = BPM;
  const q = new Processor({ processorOptions: { module, patch: p } }), send = (d) => q.port.onmessage({ data: d });
  const ev = []; (parts[p.name] || parts[process.env.PART] || []).forEach(([b0, len, notes], k) => notes.forEach((n, j) => { const id = "n" + k + "_" + j; ev.push([b0 * beat, { type: "on", id, note: n, vel: 0.85 }]); ev.push([(b0 + len) * beat, { type: "off", id }]); }));
  ev.sort((a, b) => a[0] - b[0]);
  const total = Math.round(9 * SR), L = new Float32Array(total), R = new Float32Array(total), o = [[new Float32Array(128), new Float32Array(128)]];
  let e = 0, pk = 0, ss = 0;
  for (let s = 0; s < total; s += 128) {
    const t = s / SR; while (e < ev.length && ev[e][0] <= t) send(ev[e++][1]);
    q.process([], o); globalThis.currentTime += 128 / SR;
    for (let i = 0; i < 128 && s + i < total; i++) { L[s + i] = o[0][0][i]; R[s + i] = o[0][1][i]; pk = Math.max(pk, Math.abs(o[0][0][i]), Math.abs(o[0][1][i])); ss += o[0][0][i] ** 2; }
  }
  const tail = Math.max(...L.slice(Math.round(8 * SR)).map(Math.abs));
  wav(out + "/" + p.name.replace(/ /g, "_") + ".wav", L, R);
  console.log(p.name.padEnd(12), "peak", pk.toFixed(3), "rms", Math.sqrt(ss / total).toFixed(4), "last second peak", tail.toFixed(4));
}
