import assert from "node:assert/strict";
import fs from "node:fs";
import { performance } from "node:perf_hooks";
import { patch, models, algorithms } from "../src/patch.js";
const module = new WebAssembly.Module(
  fs.readFileSync(new URL("../dist/core.wasm", import.meta.url)),
);
let Proc;
globalThis.AudioWorkletProcessor = class {
  constructor() {
    this.port = { postMessage() {} };
  }
};
globalThis.registerProcessor = (_, C) => (Proc = C);
await import("../src/worklet.js");
const w = new WebAssembly.Instance(module).exports;
w._initialize();
w.init();
const s = new Int16Array(w.memory.buffer);
for (let engine = 0; engine < models.length; engine++)
  for (let slot = 0; slot < 2; slot++) {
    let peak = 0;
    for (let n = 0; n < 300; n++) {
      let adr = w.engine(slot, engine, 65, 0.45, 0.5, 0.38, +(n > 10)) / 2;
      for (let i = 0; i < 12; i++)
        peak = Math.max(peak, Math.abs(s[adr + 2 * i]));
    }
    assert.ok(peak > 5, models[engine][0] + " slot " + slot);
  }
let p = patch(),
  proc = new Proc({ processorOptions: { module, patch: p } }),
  out = [[new Float32Array(128), new Float32Array(128)]];
const send = (type, d = {}) => proc.port.onmessage({ data: { type, ...d } });
let peak = 0;
for (let i = 0; i < 7; i++)
  send("on", { id: i + 1, note: 48 + i * 3, vel: 0.8 });
assert.equal(proc.voices.filter((v) => v.id !== null).length, 6);
let before = performance.now();
for (let block = 0; block < 750; block++) {
  p.fx = algorithms.map(modes => Math.floor(block / 100) % modes.length);
  for(let g=0;g<4;g++)p.v[g+"level"]=.5;
  p.v.cross = 0.4;
  p.crossMode = 1 + Math.floor(block / 125);
  p.v.grain = 0.4;
  p.freeze = block > 500;
  proc.process([], out);
  for (let channel of out[0])
    for (let x of channel) {
      assert.ok(Number.isFinite(x) && Math.abs(x) <= 1);
      peak = Math.max(peak, Math.abs(x));
    }
}
assert.ok(peak > 0.01);
console.log(
  "25 native models × both slots. Six voices, six cross modes, 13 FX, freeze. Peak",
  peak.toFixed(3),
  "· two seconds rendered in",
  Math.round(performance.now() - before),
  "ms",
);
send("panic");
assert.ok(proc.voices.every((v) => v.id === null));


