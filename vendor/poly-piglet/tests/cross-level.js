import fs from "node:fs";
import assert from "node:assert/strict";
import {patch} from "../src/patch.js";
let Processor;
globalThis.AudioWorkletProcessor=class {constructor(){this.port={postMessage(){}};}};
globalThis.registerProcessor=(_,P)=>Processor=P;
await import("../src/worklet.js");
const module=new WebAssembly.Module(fs.readFileSync(new URL("../dist/core.wasm",import.meta.url)));
function rms(mode,mix,notes){
  const p=patch();p.filterOff=true;p.grainOff=true;p.fxOff=true;p.v.bLevel=.6;p.v.cross=mix;p.crossMode=mode;
  const synth=new Processor({processorOptions:{module,patch:p}});
  for(const n of notes)synth.port.onmessage({data:{type:"on",id:n,note:n,vel:.85}});
  let energy=0;
  for(let i=0;i<3200;i++){synth.generate();if(i>=800)for(const x of synth.block)energy+=x*x;}
  return Math.sqrt(energy/(2400*24));
}
for(const notes of [[60],[60,64,67]]){
 const dry=rms(0,0,notes);
 const db=[];
 for(let m=1;m<=6;m++)db.push(20*Math.log10(rms(m,1,notes)/dry));
 console.log(notes.length+" note(s), wet minus dry dB:",db.map(n=>n.toFixed(1)).join(", "));
 if(process.argv.includes("--check"))assert.ok(db.every(n=>Number.isFinite(n) && n<=2));
}
