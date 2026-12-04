import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {effectCatalog,patch,effectKeys} from '../src/patch.js';
const root=new URL('../vendor/newfx/',import.meta.url);
for(const [name,hash] of Object.entries(JSON.parse(fs.readFileSync(new URL('upstream-sha256.json',root))))){
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL(name,root))).digest('hex'),hash,name+' upstream integrity');
}
const module=new WebAssembly.Module(fs.readFileSync(new URL('../dist/core.wasm',import.meta.url)));
assert.deepEqual(WebAssembly.Module.imports(module),[],'Audio module must not require browser filesystem services');
const w=new WebAssembly.Instance(module).exports;w._initialize();
const bus=new Float32Array(w.memory.buffer,w.fx_bus(),24);
const types=effectCatalog.filter(x=>x.group===4);
function render(mode,a,b){
  w.fx_reset();let energy=0,peak=0;const samples=[];
  for(let n=0;n<8000;n++){
    for(let c=0;c<2;c++)for(let i=0;i<12;i++)bus[c*12+i]=n<4000?.35*Math.sin((n*12+i)*(.04+c*.005)):0;
    w.fx_slot_process(0,4,mode,a,b,0,1,0);
    for(const y of bus){assert.ok(Number.isFinite(y),'Non-finite '+types[mode].name);peak=Math.max(peak,Math.abs(y));energy+=y*y;}
    if(n%16===0)samples.push(...bus);
  }
  assert.ok(energy>.001,'Silent '+types[mode].name);
  assert.ok(peak<4,'Unbounded '+types[mode].name+' '+[a,b,peak]);
  return samples;
}
for(const {mode,name} of types){
  const start=performance.now();
  const center=render(mode,.5,.5);
  for(const a of [0,1])for(const b of [0,1]){
    const result=render(mode,a,b);
    assert.ok(result.reduce((sum,x,i)=>sum+Math.abs(x-center[i]),0)>.1,name+' control response');
  }
  console.log(name+': control extremes, finite output, silent-input tails and response passed ('+Math.round(performance.now()-start)+' ms / 10 s audio).');
}
let Processor;
globalThis.sampleRate=48000;
globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage(){}};}};
globalThis.registerProcessor=(_,P)=>Processor=P;
await import('../src/worklet.js');
for(const def of types){
  const p=patch();p.fxSlots.fill(effectCatalog.indexOf(def));p.v.release=.1;
  for(const k of effectKeys){p.v[k+'level']=.6;p.v[k+'rate']=.8;p.v[k+'amount']=.8;}
  const q=new Processor({processorOptions:{module,patch:p}}),out=[[new Float32Array(128),new Float32Array(128)]];
  for(let n=0;n<6;n++)q.port.onmessage({data:{type:'on',id:'n'+n,note:48+4*n,vel:.8}});
  const start=performance.now();let energy=0,tail=0;
  for(let block=0;block<2250;block++){
    if(block===375)for(let n=0;n<6;n++)q.port.onmessage({data:{type:'off',id:'n'+n}});
    q.process([],out);
    for(const ch of out[0])for(const y of ch){assert.ok(Number.isFinite(y),def.name);if(block<375)energy+=y*y;if(block>=2200)tail=Math.max(tail,Math.abs(y));}
  }
  assert.ok(energy>.001,def.name+' six-voice output');
  assert.ok(tail<.0001,def.name+' must decay after note release: '+tail);
  q.port.onmessage({data:{type:'panic'}});q.process([],out);assert.ok(out[0].every(ch=>ch.every(x=>x===0)));
  console.log(def.name+': six voices / three slots, release and panic passed; 6 s audio in '+Math.round(performance.now()-start)+' ms.');
}
