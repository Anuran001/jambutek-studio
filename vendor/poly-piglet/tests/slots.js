import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patch,effectCatalog,effectKeys,division} from '../src/patch.js';
const module=new WebAssembly.Module(fs.readFileSync(new URL('../dist/core.wasm',import.meta.url)));
const w=new WebAssembly.Instance(module).exports;w._initialize();
const bus=new Float32Array(w.memory.buffer,w.fx_bus(),24);
function render(slot,def,n,signal=true){
  for(let i=0;i<24;i++)bus[i]=signal&&n<400?.35*Math.sin((n*12+i)*.17):0;
  w.fx_slot_process(slot,def.group,def.mode,.62,.7,0,.8,2400);
  assert.ok(bus.every(Number.isFinite),def.name);
  return bus.slice();
}
// Identical models in all three slots must reproduce their isolated output,
// even with an unrelated signal in the middle slot and silence in the last.
for(const def of effectCatalog){
  w.fx_reset();
  const reference=[],silence=[];
  for(let n=0;n<2400;n++)reference.push(render(0,def,n));
  for(let n=0;n<2400;n++)silence.push(render(2,def,n,false));
  w.fx_reset();
  let energy=0;
  for(let n=0;n<2400;n++){
    assert.deepEqual(render(0,def,n),reference[n],def.name+' slot 1 isolation');
    render(1,def,n%400);
    assert.deepEqual(render(2,def,n,false),silence[n],def.name+' slot 3 isolation');
    if(n>=400)energy+=reference[n].reduce((s,x)=>s+Math.abs(x),0);
  }
  if(def.group>=2)assert.ok(energy>1,def.name+' tail');
  // Switching away and back clears the old model's retained tail.
  render(0,effectCatalog[(effectCatalog.indexOf(def)+1)%effectCatalog.length],0);
  assert.deepEqual(render(0,def,0,false),silence[0],def.name+' switch reset');
}
let Processor;
globalThis.sampleRate=48000;
globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage(){}};}};
globalThis.registerProcessor=(_,P)=>Processor=P;
await import('../src/worklet.js');
const p=patch(),q=new Processor({processorOptions:{module,patch:p}}),native=q.w;
let calls=[];
q.w={...native,fx_slot_process(...args){calls.push(args);return native.fx_slot_process(...args);}};
p.fxOrder=[2,0,1];
for(const model of effectCatalog.keys())for(const sync of [false,true]){
  p.fxSlots.fill(model);p.fxSlotSync.fill(sync);
  for(const k of effectKeys)p.v[k+'rate']=.5;
  calls=[];q.generate();
  assert.deepEqual(calls.map(x=>x[0]),[2,0,1]);
  for(const c of calls){
    const def=effectCatalog[model];assert.deepEqual(c.slice(1,3),[def.group,def.mode]);
    assert.equal(c[7],def.group===2?(sync?2880000/p.bpm*division(c[3],true)[1]:1200+c[3]*42000):0);
  }
}
// An audible serial chain must change when the slot order is reversed.
function chain(order){
  const p=patch();p.fxSlots=[2,6,9];p.fxOrder=order;
  for(const k of effectKeys){p.v[k+'level']=.8;p.v[k+'amount']=.6;p.v[k+'rate']=.4;}
  const q=new Processor({processorOptions:{module,patch:p}}),out=[[new Float32Array(128),new Float32Array(128)]],samples=[];
  q.port.onmessage({data:{type:'on',id:'a',note:60,vel:.8}});
  for(let i=0;i<900;i++){q.process([],out);samples.push(...out[0][0]);}
  q.port.onmessage({data:{type:'panic'}});q.process([],out);
  assert.ok(out[0].every(ch=>ch.every(x=>x===0)));
  return samples;
}
const a=chain([0,1,2]),b=chain([2,1,0]);
assert.ok(a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)>1);
console.log('All 17 effects: three independent slots, isolated tails, model-switch reset, arbitrary slot order, delay sync in every slot and panic passed.');
