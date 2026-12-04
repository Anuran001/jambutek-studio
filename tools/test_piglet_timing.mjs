// Checks the one change made to Nigel's worklet for the room: notes sent with `at` wait for their moment.
//   node tools/test_piglet_timing.mjs
import fs from "node:fs";
let Processor;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
globalThis.registerProcessor = (_, P) => (Processor = P);
const dir = new URL("../public/instruments/poly-piglet/", import.meta.url);
await import(new URL("worklet.js", dir));
const { patch } = await import(new URL("patch.js", dir));
const module = new WebAssembly.Module(fs.readFileSync(new URL("core.wasm", dir)));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL", m); } else console.log("ok  ", m); };
for (const rate of [44100, 48000]) {
  globalThis.sampleRate = rate; globalThis.currentTime = 1;
  const q = new Processor({ processorOptions: { module, patch: patch() } }), out = [[new Float32Array(128), new Float32Array(128)]];
  const send = (d) => q.port.onmessage({ data: d }), step = () => { q.process([], out); globalThis.currentTime += 128 / rate; };
  const sounding = () => q.voices.some((v) => v.id === "s1" && v.gate);
  send({ type: "on", id: "s1", note: 60, vel: 0.8, at: 1.5 }); send({ type: "off", id: "s1", at: 1.75 });
  let startedAt = null, endedAt = null;
  while (globalThis.currentTime < 2) { const t = globalThis.currentTime; step(); if (startedAt === null && sounding()) startedAt = t; if (startedAt !== null && endedAt === null && !sounding()) endedAt = t; }
  ok(startedAt !== null && Math.abs(startedAt - 1.5) < 128 / rate + 1e-9, rate + " Hz: a note for 1.5 s starts within one block of it (" + startedAt?.toFixed(4) + ")");
  ok(endedAt !== null && Math.abs(endedAt - 1.75) < 128 / rate + 1e-9, rate + " Hz: its release lands on 1.75 s (" + endedAt?.toFixed(4) + ")");
  send({ type: "on", id: "s2", note: 62, vel: 0.8, at: globalThis.currentTime + 0.3 }); send({ type: "flush" });
  for (let i = 0; i < Math.ceil(0.5 * rate / 128); i++) step();
  ok(!q.voices.some((v) => v.id === "s2"), rate + " Hz: flush drops a note still waiting");
  send({ type: "on", id: "s3", note: 64, vel: 0.8 }); step();
  ok(q.voices.some((v) => v.id === "s3" && v.gate), rate + " Hz: a note with no time plays at once, as before");
  send({ type: "on", id: "s4", note: 65, vel: 0.8, at: globalThis.currentTime - 0.05 }); step();
  ok(q.voices.some((v) => v.id === "s4" && v.gate), rate + " Hz: a note already late plays at once");
}
process.exit(fails ? 1 : 0);
