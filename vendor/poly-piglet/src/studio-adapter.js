import {patch as initPatch} from './patch.js';
import {validatePatch} from './studio-validation.js';
export {effectCatalog, effectKeys, models, delayDivisions} from './patch.js';
export {validatePatch} from './studio-validation.js';
export {initPatch};

const contexts=new WeakMap(),modules=new Map();
function range(value,min,max,name){
  if(!Number.isFinite(value)||value<min||value>max)throw new RangeError(`${name} must be ${min} to ${max}`);
  return value;
}
function noteId(id){if(!['string','number'].includes(typeof id)||id===''||(typeof id==='number'&&!Number.isFinite(id)))throw new TypeError('A note needs a unique string or finite numeric id');return id;}
async function wasm(url){
  if(!modules.has(url))modules.set(url,(async()=>{
    const response=await fetch(url);if(!response.ok)throw new Error(`Poly Piglet WASM: HTTP ${response.status}`);
    return WebAssembly.compile(await response.arrayBuffer());
  })().catch(e=>{modules.delete(url);throw e;}));
  return modules.get(url);
}
/** Creates a stereo source in the caller's context. Does not resume, connect or own that context. */
export async function createPolyPiglet(context,{baseURL=new URL('./',import.meta.url),patch=initPatch(),onMessage,onError}={}){
  if(!context?.audioWorklet)throw new TypeError('An AudioContext with AudioWorklet support is required');
  const base=new URL(baseURL,import.meta.url);
  if(!base.pathname.endsWith('/'))throw new Error('baseURL must be an asset directory ending in /');
  let current=structuredClone(patch);validatePatch(current);
  const url=new URL('worklet.js',base).href;
  let registered=contexts.get(context);
  if(registered&&registered.url!==url)throw new Error('One Poly Piglet worklet URL is allowed per AudioContext');
  if(!registered){
    registered={url,promise:context.audioWorklet.addModule(url).catch(e=>{contexts.delete(context);throw e;})};
    contexts.set(context,registered);
  }
  const [module]=await Promise.all([wasm(new URL('core.wasm',base).href),registered.promise]);
  const node=new AudioWorkletNode(context,'silt49',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{module,patch:current}});
  let disposed=false;
  const send=(type,data={})=>{if(disposed)throw new Error('This Poly Piglet instance is disposed');node.port.postMessage({type,...data});};
  node.port.onmessage=e=>onMessage?.(e.data);
  node.onprocessorerror=e=>{node.disconnect();onError?.(e);};
  const commit=(next,releaseNotes)=>{validatePatch(next);if(releaseNotes)send('panic');send('patch',{p:next});current=next;};
  return {
    node,
    connect(destination){if(disposed)throw new Error('This Poly Piglet instance is disposed');node.connect(destination);return this;},
    disconnect(){node.disconnect();},
    noteOn(id,note,velocity=.8){noteId(id);range(note,0,127,'MIDI note');if(!Number.isInteger(note))throw new TypeError('MIDI note must be an integer');range(velocity,0,1,'Velocity');send(velocity===0?'off':'on',{id,note,vel:velocity});},
    noteOff(id){send('off',{id:noteId(id)});},
    panic(){send('panic');},
    getPatch(){return structuredClone(current);},
    setPatch(next,{releaseNotes=true}={}){commit(structuredClone(next),releaseNotes);},
    setParameter(key,value){if(!Object.hasOwn(current.v,key))throw new Error('Unknown parameter: '+key);range(value,0,1,key);const next=structuredClone(current);next.v[key]=value;commit(next,false);},
    setTempo(bpm){range(bpm,40,240,'Tempo');const next=structuredClone(current);next.bpm=bpm;commit(next,false);},
    setController(name,value){if(!['bend','wheel','pressure'].includes(name))throw new Error('Unknown controller');range(value,name==='bend'?-1:0,1,name);send(name,{value});},
    resetTransport(){send('transport');},
    dispose(){if(disposed)return;send('dispose');disposed=true;node.disconnect();node.port.onmessage=null;node.onprocessorerror=null;node.port.close();},
  };
}
