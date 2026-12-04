import assert from "node:assert/strict";
import fs from "node:fs";
import { patch } from "../src/patch.js";
import { performance } from "node:perf_hooks";
let Processor;
globalThis.AudioWorkletProcessor = class {
  constructor() {
    this.port = { postMessage() {} };
  }
};
globalThis.registerProcessor = (_, P) => (Processor = P);
await import("../src/worklet.js");
const module = new WebAssembly.Module(
  fs.readFileSync(new URL("../dist/core.wasm", import.meta.url)),
);
function make(p) {
  p.version=8; // Keep regression coverage for the legacy grouped-effects path.
  return new Processor({ processorOptions: { module, patch: p } });
}
const send = (q, type, data = {}) =>
  q.port.onmessage({ data: { type, ...data } });
for (const rate of [44100, 48000]) {
  globalThis.sampleRate = rate;
  const p = patch(),
    q = make(p);
  p.v.bLevel = 0.55;
  p.v.cross = 0.48;
  p.v.grain = 0.55;
  for(let g=0;g<4;g++)p.v[g+"level"]=.5;
  p.v.fm = 0.75;
  p.crossMode = 6;
  const out = [[new Float32Array(128), new Float32Array(128)]];
  for (let i = 0; i < 6; i++)
    send(q, "on", { id: i + 1, note: 52 + i * 4, vel: 0.85 });
  let peak = 0,
    sum = 0,
    stereo = 0;
  const start = performance.now();
  const blocks = Math.ceil((rate * 6) / 128);
  for (let n = 0; n < blocks; n++) {
    if (n === Math.floor(blocks / 2)) p.freeze = true;
    q.process([], out);
    for (let j = 0; j < 128; j++) {
      let l = out[0][0][j],
        r = out[0][1][j];
      assert.ok(Number.isFinite(l + r));
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      sum += l * l + r * r;
      stereo += Math.abs(l - r);
    }
  }
  assert.ok(peak < 1 && sum > 1 && stereo > 0);
  console.log(
    rate +
      " Hz: six sustained notes, 6 seconds, " +
      Math.round(performance.now() - start) +
      " ms elapsed, peak " +
      peak.toFixed(3) +
      ", WASM " +
      q.w.memory.buffer.byteLength / 1048576 +
      " MiB",
  );
  send(q, "panic");
  q.process([], out);
  assert.ok(out[0].every((ch) => ch.every((x) => x === 0)));
}
const p = patch(),
  q = make(p);
p.routes["2,4"] = -0.65;
p.assign[0] = "res";
p.macros[0].slots.push(["cross", 0.8]);
p.xy = [1, 1];
let v = q.values({}, [0, 0, 1, 0, 0, 0, 0, 0]);
assert.equal(v.res, 0);
assert.equal(v.cross, 0.8);
assert.equal(p.v.cross, 0);
assert.equal(q.values({}, [0, 0, 1, 0, 0, 0, 0, 0]).cross, 0.8);
function tone(config) {
  const p = patch();
  p.v.cutoff = 0.6;
  p.v.bLevel = 0.4;
  config(p);
  const q = make(p);
  send(q, "on", { id: 1, note: 60, vel: 0.9 });
  let out = [[new Float32Array(128), new Float32Array(128)]],
    array = [];
  for (let i = 0; i < 180; i++) {
    q.process([], out);
    if (i > 50) array.push(...out[0][0]);
  }
  return array;
}
const delta = (a, b) =>
  a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;
const neg = tone((p) => (p.v.fm = 0.15)),
  pos = tone((p) => (p.v.fm = 0.85));
assert.ok(delta(neg, pos) > 0.0001);
const fxOrder = (reverse) =>
  tone((p) => {
    p.v["1level"] = p.v["3level"] = 0;
    p.fx[0] = 0; // Mouse Drive before and after the delay loop.
    p.v["0amount"] = 0.95;
    p.v["0level"] = .8;
    p.v["2level"] = 0.9;
    p.v["2rate"] = 0.08;
    if (reverse) p.order.reverse();
  });
assert.ok(delta(fxOrder(false), fxOrder(true)) > 0.0001);
function freezeTest(hold) {
  const w = new WebAssembly.Instance(module).exports;
  w._initialize();
  w.init();
  const f = new Float32Array(w.memory.buffer),
    ip = w.grain_input() / 4;
  let energy = 0;
  for (let n = 0; n < 42000; n++) {
    for (let j = 0; j < 12; j++) {
      let x = n < 16000 ? 0.4 * Math.sin((12 * n + j) * 0.04) : 0;
      f[ip + 2 * j] = x;
      f[ip + 2 * j + 1] = x;
    }
    let out =
      w.granular(
        0.2,
        0.25,
        0.88,
        1,
        +(hold && n >= 16000),
        0,
        0.4,
        0,
        0,
        0,
        0,
        0,
        0,
      ) / 4;
    if (n > 39000) for (let j = 0; j < 24; j++) energy += f[out + j] ** 2;
  }
  return energy;
}
const frozen = freezeTest(true),
  live = freezeTest(false);
assert.ok(frozen > live + 0.001);
console.log(
  "Filter FM sides, FX order, signed route, non-accumulating macros, hard panic and frozen-buffer retention passed.",
);

const { wave, division } = await import("../src/patch.js");
for (let shape = 0; shape < 9; shape++) {
  for (let t = 0; t <= 1; t += 0.01) {
    const sample = wave(t, shape, p.curves[0], -0.6, 0.7);
    assert.ok(Number.isFinite(sample) && Math.abs(sample) <= 1.00001);
  }
}
assert.equal(division(0)[0], "1/1");
assert.equal(division(1)[0], "1/32");
const single = patch();
single.timing[0] = 3;
single.v.lfo1 = 1;
single.v.release = 0.03;
const oneshot = make(single);
send(oneshot, "on", { id: "held", note: 60, vel: 1 });
for (let i = 0; i < 900; i++) oneshot.generate();
assert.equal(oneshot.voices[0].ph[0], 1);
send(oneshot, "off", { id: "held" });
for (let i = 0; i < 900; i++) oneshot.generate();
assert.ok(oneshot.voices.every((v) => v.id === null));
console.log("Nine LFO shapes, one-shot completion and key release passed.");

// Reuse of a keyboard key, mouse pointer or MIDI note ID during its release.
for (const id of ["keyKeyA", "ptr1", "midi/0/60"]) {
  const preset = patch();
  preset.v.release = .4;
  const synth = make(preset);
  const out = [[new Float32Array(128),new Float32Array(128)]];
  const render = n => { for(let i=0;i<n;i++) synth.process([],out); };
  send(synth,"on",{id,note:60,vel:.9});render(20);
  send(synth,"off",{id});render(2);
  send(synth,"on",{id,note:id==="ptr1"?64:60,vel:.9});render(20);
  send(synth,"off",{id});render(240);
  assert.ok(synth.voices.every(v=>v.id===null),"Stuck after retrigger: "+id);
  assert.ok(out[0].every(ch=>ch.every(x=>x===0)),"Audio after release: "+id);
}


// A chord feeds one shared block processor and twelve filter samples per block.
{
  const preset=patch();preset.v.cross=1;preset.v.bLevel=.6;preset.v.release=.03;
  const synth=make(preset), native=synth.w;
  let blends=0, filters=0;
  synth.w={...native,blend(...args){blends++;return native.blend(...args);},
    filter_sample(...args){filters++;return native.filter_sample(...args);}};
  for(const note of [60,64,67])send(synth,"on",{id:note,note,vel:.85});
  for(let n=0;n<200;n++)synth.generate();
  assert.equal(blends,200);assert.equal(filters,2400);
  send(synth,"off",{id:64});
  for(let n=0;n<200;n++)synth.generate();
  assert.deepEqual(synth.voices.filter(v=>v.id!==null).map(v=>v.id),[60,67]);
  assert.ok(synth.block.some(x=>Math.abs(x)>.00001));
}


// Compare with a non-random oscillator so any gain change is measurable.
function bypassRender(masterBypass) {
  return tone(p => {
    p.models = [24,24];
    p.grainOff = true;
    p.fxOff = masterBypass;
    for(let g=0;g<4;g++)p.v[g+"level"]=0;
  });
}
const bypassed = bypassRender(false);
assert.ok(bypassed.some(x => Math.abs(x) > .001));
assert.ok(delta(bypassed,bypassRender(true)) < .000001);

send(q,"bend",{value:1});
send(q,"panic");
assert.equal(q.bend,0);
const replacement = patch();
replacement.v.master = 0;
send(q,"patch",{p:replacement});
assert.equal(q.smoothed.master,0);

// Probe the actual native tap selections with three steady sine tones.
const nativeFilter = make(patch()).w;
function filterEnergy(mode,slope,freq) {
  nativeFilter.filter_reset();
  let energy=0;
  for(let i=0;i<4800;i++) {
    const x=.08*Math.sin(2*Math.PI*freq*i/48000);
    const y=nativeFilter.filter_sample(mode,slope,1000,.1,x,0);
    if(i>=2400) energy+=y*y;
  }
  return energy;
}
for(const slope of [0,1]) {
  assert.ok(filterEnergy(0,slope,100)>10*filterEnergy(0,slope,8000));
  assert.ok(filterEnergy(1,slope,8000)>10*filterEnergy(1,slope,100));
  const mid=filterEnergy(2,slope,1000);
  assert.ok(mid>4*filterEnergy(2,slope,100) && mid>4*filterEnergy(2,slope,8000));
}
console.log("Dry bypass, bend reset, patch change and all six filter responses passed.");


for(let mode=0;mode<3;mode++){
 const p=patch();p.fx[0]=mode;p.v["0level"]=1;p.v["0rate"]=.7;p.v["0amount"]=.7;
 p.v.release=.1;
 const q=make(p),out=[[new Float32Array(128),new Float32Array(128)]];
 send(q,"on",{id:900,note:60,vel:.8});
 for(let n=0;n<150;n++)q.process([],out);
 send(q,"off",{id:900});
 for(let n=0;n<1000;n++)q.process([],out);
 assert.ok(out[0].every(ch=>ch.every(x=>Math.abs(x)<.00001)),"Character note-off "+mode);
 send(q,"panic");q.process([],out);
 assert.ok(out[0].every(ch=>ch.every(x=>x===0)),"Character panic "+mode);
}
console.log("All three Character models release notes and obey panic.");
// Exercise the timing values that the worklet passes to all five delay algorithms.
for(let mode=0;mode<5;mode++){
  for(const synced of [false,true]){
    const p=patch();p.fx[2]=mode;p.fxSync[1]=synced;p.bpm=120;p.v["2rate"]=0;
    p.v["1level"]=1; // Legacy Movement settings must not process audio.
    const synth=make(p),native=synth.w,calls=[];
    synth.w={...native,fx_process(...args){calls.push(args);return native.fx_process(...args);}};
    send(synth,"on",{id:1,note:60,vel:.8});synth.generate();
    assert.deepEqual(calls.map(x=>x[0]),[0,2,3]);
    const frames=calls.find(x=>x[0]===2)[6];
    assert.equal(frames,synced?72000:1200,"Delay timing mode "+mode);
  }
}
console.log("All five worklet delays receive ms/synced timing; legacy Movement is skipped.");
