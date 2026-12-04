import assert from "node:assert/strict";
import fs from "node:fs";
import { algorithms, delayDivisions, division } from "../src/patch.js";
const module = new WebAssembly.Module(fs.readFileSync(new URL("../dist/core.wasm", import.meta.url)));
const wasm = new WebAssembly.Instance(module).exports;
wasm._initialize();
const bus = new Float32Array(wasm.memory.buffer, wasm.fx_bus(), 24);
for (const [group, modes] of algorithms.entries()) {
  for (const [mode, name] of modes.entries()) {
    wasm.fx_reset();
    let difference = 0, tail = 0;
    for (let start = 0; start < 72000; start += 12) {
      for (let i = 0; i < 12; i++) {
        const t = start + i;
        bus[i] = bus[i+12] = t < 4800 ? 0.75 * Math.sin(t*.13) : 0;
      }
      const dry = bus.slice();
      wasm.fx_process(group, mode, .63, .85, .9, group===2?.7:.8, group===2?4800:2);
      for (let i=0; i<24; i++) {
        assert.ok(Number.isFinite(bus[i]),name);
        difference += Math.abs(bus[i]-dry[i]);
        if(start>=4800) tail+=Math.abs(bus[i]);
      }
    }
    assert.ok(difference>1,name+" failed to process audio");
    if(group>=2) assert.ok(tail>1,name+" missing tail");
  }
}
console.log("Verified all 13 stereo effects and all eight delay/reverb tails.");

// Every slot's Amount must preserve the dry signal exactly at zero.
for(const [group,modes] of algorithms.entries())for(const mode of modes.keys()) {
  wasm.fx_reset();
  for(let n=0;n<500;n++) {
    for(let i=0;i<24;i++)bus[i]=.2*Math.sin((n*12+i)*.13);
    const dry=bus.slice();
    wasm.fx_process(group,mode,.5,1,0,0,group===2?2400:2);
    assert.deepEqual(bus,dry,"Zero Amount must preserve dry signal for "+modes[mode]);
  }
}
// The removed head selector must have no effect on Tape Echo.
function tape(aux) {
  wasm.fx_reset();
  const result=[];
  for(let n=0;n<900;n++) {
    bus.fill(0);
    if(n===0)bus[0]=bus[12]=.5;
    wasm.fx_process(2,1,.5,.7,aux,.8,2400);
    result.push(...bus);
  }
  return result;
}
assert.deepEqual(tape(0),tape(1));
console.log("Delay Amount zero preserves dry audio; Tape Echo uses a fixed head.");

// Longest synced delay is 4.5 seconds at the supported minimum of 40 BPM.
for(const [index, entry] of delayDivisions.entries())
  assert.deepEqual(division(index/(delayDivisions.length-1),true),entry);
for(const mode of [0,1,2,3,4]) {
  wasm.fx_reset();
  let first=-1;
  for(let start=0;start<240000;start+=12) {
    bus.fill(0);
    if(start<96)bus.fill(.5);
    wasm.fx_process(2,mode,0,0,0,1,216000);
    for(let i=0;i<12;i++)
      if(start>=96 && first<0 && Math.abs(bus[i])>.0001) first=start+i;
  }
  assert.ok(first>210000 && first<222000,
    "Longest delay was truncated: mode "+mode+" first return "+first);
}
console.log("All 13 sync divisions and 4.5-second delay returns passed.");

function reverbTail(mode,time,tone) {
  wasm.fx_reset();
  const tail=[];
  for(let n=0;n<4000;n++){
    bus.fill(0);
    if(n<8)for(let i=0;i<24;i++)bus[i]=.5*Math.sin((12*n+i)*.9);
    wasm.fx_process(3,mode,time,tone,0,.8,0);
    if(n>8)tail.push(...bus);
  }
  return tail;
}
const difference=(a,b)=>a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0);
for(let mode=0;mode<3;mode++){
  const baseline=reverbTail(mode,.2,.8);
  assert.ok(difference(baseline,reverbTail(mode,.9,.8))>1,"Reverb Time has no audible effect");
  assert.ok(difference(baseline,reverbTail(mode,.2,.1))>1,"Reverb Tone has no audible effect");
}
console.log("Plate, Hall and Room Time/Tone controls affect the audio.");

assert.ok(difference(reverbTail(0,.6,.7),reverbTail(1,.6,.7))>1);
assert.ok(difference(reverbTail(1,.6,.7),reverbTail(2,.6,.7))>1);
// A delay and a reverb run concurrently with independent state.
wasm.fx_reset();
let delayed=0, reverberated=0;
for(let n=0;n<5000;n++){
  bus.fill(0);
  if(n<8)bus.fill(.4);
  wasm.fx_process(2,1,.3,.5,0,.8,2400);
  const before=bus.slice();
  wasm.fx_process(3,0,.7,.7,0,.8,0);
  if(n>200)for(let i=0;i<24;i++){
    delayed+=Math.abs(before[i]);
    reverberated+=Math.abs(bus[i]-before[i]);
  }
}
assert.ok(delayed>1 && reverberated>1);
console.log("Reverb types differ and independent delay/reverb slots run together.");


// Filtered repeats must respond to Tone; ping pong must cross channels.
function renderNewDelay(mode,tone){
  wasm.fx_reset();
  const left=[],right=[];
  for(let start=0;start<22000;start+=12){
    bus.fill(0);
    if(start<12)bus[0]=.8;
    wasm.fx_process(2,mode,.4,tone,0,1,2400);
    for(let i=0;i<12;i++){left.push(bus[i]);right.push(bus[12+i]);}
  }
  return {left,right};
}
const first=renderNewDelay(2,.2),bright=renderNewDelay(2,.8);
assert.ok(difference(first.left,bright.left)>1,"Filtered Delay Tone has no effect");
assert.ok(Math.max(...first.right)===0,"Filtered Delay leaked to right");
const pong=renderNewDelay(3,.5);
const energy=(x,a,b)=>x.slice(a,b).reduce((s,v)=>s+Math.abs(v),0);
assert.ok(energy(pong.left,2300,2600)>1,"Ping Pong first left repeat missing");
assert.ok(energy(pong.right,4700,5100)>.1,"Ping Pong second right repeat missing");
assert.ok(energy(pong.right,2300,2600)<.0001,"Ping Pong crossed too early");
assert.ok(energy(renderNewDelay(3,.9).right,4700,5100)>energy(renderNewDelay(3,.1).right,4700,5100)*2,"Ping Pong Tone must control feedback");
assert.ok(energy(first.left,4700,5100)>.15,"Filtered Delay second repeat too quiet");
const dub=renderNewDelay(4,.5);
assert.ok(energy(dub.left,2300,2600)>.1 && energy(dub.left,4700,5100)>.01,"Dub Echo repeats missing");
assert.ok(difference(renderNewDelay(4,0).left,renderNewDelay(4,1).left)>1,"Dub Echo Tone must change the repeat filter");
console.log("Filtered Delay and Dub Echo Tone, and Ping Pong feedback/stereo crossover passed.");

