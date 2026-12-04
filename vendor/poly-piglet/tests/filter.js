import assert from 'node:assert/strict';
import fs from 'node:fs';
const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(new URL('../dist/core.wasm',import.meta.url)))).exports;
w._initialize();
for(const mode of [0,1,2,3])for(const slope of (mode===0?[0,1]:[0]))for(const hz of [20,1000,20000])for(const res of [0,.5,1])for(const drive of [0,1,2]){
  w.filter_reset();let peak=0;
  for(let i=0;i<8000;i++){
    const y=w.filter_sample(mode,slope,hz,res,.8*Math.sin(i*.17),drive);
    assert.ok(Number.isFinite(y),'Non-finite filter output');peak=Math.max(peak,Math.abs(y));
  }
  assert.ok(peak<5,'Unbounded filter output '+[mode,slope,hz,res,drive]);
}
function render(drive){
  w.filter_reset();return Array.from({length:8000},(_,i)=>w.filter_sample(0,1,2200,.3,.6*Math.sin(i*.1),drive));
}
const clean=render(0),driven=render(2);
assert.deepEqual(render(2),driven,'Reset must reproduce the same response');
assert.ok(driven.reduce((s,x,i)=>s+Math.abs(x-clean[i]),0)>100,'Drive must change audio');
w.filter_reset();
for(let i=0;i<1000;i++)assert.equal(w.filter_sample(0,1,2200,.3,0,2),0);
function energy(mode,hz){w.filter_reset();let sum=0;for(let i=0;i<16000;i++){const y=w.filter_sample(mode,0,1000,.3,.1*Math.sin(2*Math.PI*hz*i/48000),0);if(i>8000)sum+=y*y;}return sum;}
assert.ok(energy(3,1000)<energy(3,100)*.02,'Notch must reject its center frequency');
assert.ok(energy(2,1000)>energy(2,100)*10,'Bandpass must pass its center frequency');
console.log('OB-Xd: LP 12/24 dB, HP/BP/Notch, cutoff/resonance/Drive extremes, notch response, repeatable reset and silence passed.');
