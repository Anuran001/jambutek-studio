import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
const root=new URL("../vendor/character/",import.meta.url);
const hashes=JSON.parse(fs.readFileSync(new URL("upstream-sha256.json",root)));
for(const [file,hash] of Object.entries(hashes))
 assert.equal(createHash("sha256").update(fs.readFileSync(new URL(file,root))).digest("hex"),hash,file+" upstream source changed");
const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(new URL("../dist/core.wasm",import.meta.url)))).exports;
w._initialize();
const bus=new Float32Array(w.memory.buffer,w.fx_bus(),24),f=Math.fround;
// Independent scalar transcription of DaisySP's published Decimator.cpp.
// Compares every output sample, including negative samples, held-sample phase,
// both endpoints, and in-flight parameter changes.
for(const time of [0,.4,1])for(const tone of [0,.37,1]){
 w.fx_reset();let inc=0,held=[0,0];
 for(let block=0;block<200;block++){
  const a=block<100?time:1-time,b=block<100?tone:1-tone;
  const threshold=Math.trunc(f(f(f(a)*f(a))*96)),bits=Math.trunc(f(f(b)*16));
  for(let i=0;i<12;i++){bus[i]=.47*Math.sin((12*block+i)*.183);bus[12+i]=.26*Math.cos((12*block+i)*.317);}
  const input=bus.slice(),expected=new Float32Array(24);
  for(let i=0;i<12;i++){
   if(++inc>threshold){inc=0;held=[input[i],input[i+12]];}
   for(let c=0;c<2;c++)expected[c*12+i]=f(((Math.trunc(f(held[c]*65536))>>bits)<<bits)/65536);
  }
  w.fx_process(0,2,a,b,0,1,0);
  assert.deepEqual(bus,expected,"Daisy original sample math mismatch");
 }
}
function render(mode,time,tone){
 w.fx_reset();const result=[],right=[];let peak=0,tail=0;
 for(let n=0;n<9000;n++){
  bus.fill(0);
  if(n<1500)for(let i=0;i<12;i++)bus[i]=.3*Math.sin((n*12+i)*.041)+.1*Math.sin((n*12+i)*.79);
  w.fx_process(0,mode,time,tone,0,1,0);
  for(let i=0;i<24;i++){assert.ok(Number.isFinite(bus[i]));peak=Math.max(peak,Math.abs(bus[i]));
   if(n>8500)tail=Math.max(tail,Math.abs(bus[i]));
}
  if(n>500&&n<1500){result.push(...bus.subarray(0,12));right.push(...bus.subarray(12));}
 }
 assert.ok(peak<4,"Unexpected runaway output");
 // Mouse models a 4.5 V bias; upstream float WDF has a small numerical noise floor.
 assert.ok(tail<.0001,"Character must settle after release: "+[mode,time,tone,tail]);
 // Compare the untouched channel with its own zero-input baseline. A biased
 // circuit's floating-point floor is not stereo leakage.
 w.fx_reset();let index=0;
 for(let n=0;n<1500;n++){
  bus.fill(0);w.fx_process(0,mode,time,tone,0,1,0);
  if(n>500)for(let i=12;i<24;i++)assert.equal(bus[i],right[index++],"Stereo channel leakage");
 }
 return result;
}
const delta=(a,b)=>a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0)/a.length;
for(let mode=0;mode<3;mode++){
 const base=render(mode,.4,.6);
 assert.deepEqual(base,render(mode,.4,.6),"Reset must be deterministic");
 assert.ok(delta(base,render(mode,.9,.6))>.00001,"Time must change audio");
 assert.ok(delta(base,render(mode,.4,.95))>.00001,"Tone must change audio");
 for(const t of [0,1])for(const b of [0,1])render(mode,t,b);
}
console.log("Character passed: pinned source integrity, exact Daisy samples, control extremes, stereo isolation, repeatable reset and silent tails.");


