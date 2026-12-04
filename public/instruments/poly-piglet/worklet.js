import { cycleValue, freakOffsets, freakAxes } from "./performance.js";

import { wave, division, fixed, effectKeys, effectAt } from "./patch.js";
const clamp = (x) => Math.max(0, Math.min(1, x)),
  time = (x) => 0.002 + 3 * x * x;
class Instrument extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.p = options.processorOptions.patch;
    const instance = new WebAssembly.Instance(options.processorOptions.module);
    this.w = instance.exports;
    this.w._initialize();
    this.w.init();
    this.w.filter_reset();
    this.short = new Int16Array(this.w.memory.buffer);
    this.float = new Float32Array(this.w.memory.buffer);
    this.crossDryPower = this.crossWetPower = 0;
    this.filterEnv = new Float32Array(12);
    this.input = this.w.grain_input() / 4;
    this.voices = Array.from({ length: 6 }, (_, i) => ({
      i,
      level: 0,
      age: 0,
      id: null,
      ph: [0, 0],
      prev: [0, 0],
      next: [Math.random() * 2 - 1, Math.random() * 2 - 1],
      v: {},
    }));
    this.frame = 0;
    this.clock = 0;
    this.wheel = 0;
    this.bend = 0;
    this.pressure = 0;
    this.rand = 0;
    this.target = 0;
    this.nextRand = 0;
    this.w.fx_reset();

    this.block = new Float32Array(24);
    this.cursor = 12;
    this.global = {};
    this.scope = new Float32Array(2400);
    this.scopeB = new Float32Array(2400);
    this.smoothed = { ...this.p.v };
    this.ratio = 48000 / (globalThis.sampleRate || 48000);
    this.fraction = 1;
    this.prevL = 0;
    this.prevR = 0;
    this.nextL = 0;
    this.nextR = 0;
    this.held=new Map();this.para={level:0,stage:3,release:0,velocity:1};this.paraBlock=new Float32Array(12);
    this.events();
    this.timed();
  }
  // Jambutek Studio: a message carrying `at` (AudioContext seconds) waits in a queue and is handled at that moment, to the
  // nearest 12-frame block, so sequenced notes land on the beat. "flush" drops whatever is still waiting; panic does too.
  timed() {
    const handle = this.port.onmessage;
    this.queue = [];
    this.due = (t) => { while (this.queue.length && this.queue[0].at <= t) handle({ data: this.queue.shift() }); };
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d.type === "flush") { this.queue.length = 0; return; }
      if (d.type === "panic" || d.type === "dispose") this.queue.length = 0;
      if (typeof d.at === "number" && d.at > currentTime) {
        let i = this.queue.length;
        while (i && this.queue[i - 1].at > d.at) i--;
        this.queue.splice(i, 0, d);
        return;
      }
      handle(e);
    };
  }
  events() {
    this.port.onmessage = ({ data: d }) => {
      if (d.type === "dispose") { this.disposed=true; return; }
      if (d.type === "patch") {
        this.p = d.p;
        if (this.muted) Object.assign(this.smoothed, this.p.v);
      }
      if(d.type==="on"){
        if(this.held.has(d.id))return;
        this.held.set(d.id,d);this.muted=false;
        const mode=this.p.voiceMode??1;
        if(mode===0||mode===3){
          this.voices.forEach((v,i)=>{
            if(mode===3||i===0)this.startVoice(v,d,mode===3?(i-2.5)*.045:0);
            else {v.id=null;v.level=0;}
          });
        }else{
          const v=this.voices.find(v=>v.id===null)||this.voices.reduce((a,b)=>a.age<b.age?a:b);
          this.startVoice(v,d);
          if(mode===2)Object.assign(this.para,{level:0,stage:0,velocity:d.vel});
        }
      }
      if(d.type==="off"){
        this.held.delete(d.id);
        const mode=this.p.voiceMode??1;
        const matches=this.voices.filter(v=>v.id===d.id&&v.gate);
        if((mode===0||mode===3)&&matches.length&&this.held.size){
          const previous=[...this.held.values()].at(-1);
          matches.forEach(v=>this.startVoice(v,previous,v.detune||0));
        }else{
          for(const v of matches){
            v.gate=false;v.stage=3;v.release=v.level;v.offTick=v.tick;v.cycleRelease=v.cycleLevel||0;
            if(mode===2&&this.held.size){v.id=null;v.level=0;}
          }
          if(mode===2&&!this.held.size){this.para.stage=3;this.para.release=this.para.level;}
        }
      }
      if (d.type === "panic") {
        this.held.clear();this.freak={active:false};this.para.level=0;this.para.stage=3;
        this.voices.forEach((v) => {
          v.id = null;
          v.level = 0;
        });
        this.block.fill(0);
        this.w.fx_reset();
        this.Freeze = this.Seed = this.Burst = false;
        this.wheel = this.pressure = this.bend = 0;
        this.cursor = 12;
        this.fraction = 1;
        this.prevL = this.prevR = this.nextL = this.nextR = 0;
        this.w.init();
        this.w.filter_reset();
        this.muted = true;
        this.port.postMessage({
          scope: this.scope.fill(0),
          scopeB: this.scopeB.fill(0),
          peak: 0,
          v: this.p.v,
        });
      }
      if (d.type === "freak") this.freak={layout:d.layout,x:d.x,y:d.y,z:d.z,active:d.active,axes:freakAxes(d)};
      if (d.type === "bend") this.bend = d.value;
      if (d.type === "wheel") this.wheel = d.value;
      if (d.type === "pressure") this.pressure = d.value;
      if (d.type === "action") this[d.key] = d.value;
      if (d.type === "transport") {
        this.frame = 0;
        for (const v of this.voices)
          for (let i = 0; i < 2; i++) if (this.p.retrig[i] === 2) v.ph[i] = 0;
      }
    };
  }
  startVoice(v,d,detune=0){
    Object.assign(v,{id:d.id,note:d.note,velocity:d.vel,age:++this.clock,gate:true,stage:0,level:0,tick:0,cycle:0,cycleLevel:0,cycleRelease:0,detune});
    for(let j=0;j<2;j++)if(this.p.timing[j]>=2)v.ph[j]=0;
  }
  ampStep(voice,v){
    if(voice.stage===0){voice.level+=1/(48000*time(v.attack));if(voice.level>=1){voice.level=1;voice.stage=1;}}
    else if(voice.stage===1)voice.level=Math.max(v.sustain,voice.level-(1-v.sustain)/(48000*time(v.decay)));
    else if(voice.stage===3)voice.level=Math.max(0,voice.level-(voice.release||.001)/(48000*time(v.release)));
    return voice.level;
  }
  values(dst, src) {
    let p = this.p;
    Object.assign(dst, this.smoothed);
    p.macros.forEach((m, j) =>
      m.slots.forEach(([k, depth]) => {
        dst[k] += p.xy[j] * depth;
      }),
    );
    freakOffsets(dst,this.freak);
    for (const cell in p.routes) {
      const [r, c] = cell.split(",").map(Number),
        k = c < 4 ? fixed[c] : p.assign[c - 4];
      if (
        k &&
        !(
          (r === 2 && k === "lfo1") ||
          (r === 3 && k === "lfo2") ||
          (r === 7 && (k === "random" || k === "smooth")) ||
          (r === 0 &&
            ["rise", "hold", "fall", "rCurve", "fCurve", "cycleAmt"].includes(
              k,
            )) ||
          (r === 1 && ["attack", "decay", "sustain", "release"].includes(k))
        )
      )
        dst[k] += src[r] * p.routes[cell];
    }
    for (let k in dst) dst[k] = clamp(dst[k]);
    return dst;
  }
  generate() {
    for (let k in this.smoothed)
      this.smoothed[k] += (this.p.v[k] - this.smoothed[k]) * 0.045;
    const p = this.p,
      w = this.w,
      f = this.float,
      ip = this.input;
    f.fill(0, ip, ip + 24);
    this.filterEnv.fill(0);
    if (this.frame >= this.nextRand) {
      this.target = Math.random() * 2 - 1;
      this.nextRand =
        this.frame + 48000 / (0.1 + 12 * (this.global.random ?? p.v.random));
    }
    this.rand +=
      (this.target - this.rand) *
      (0.0005 + 0.12 * (1 - (this.global.smooth ?? p.v.smooth)) ** 3);
    let globalSrc = [0, 0, 0, 0, 0, this.wheel, 0, this.rand],
      latest = -1;
    let scopeVoice = null;
    for (const v of this.voices) {
      if (
        v.id !== null &&
        (!scopeVoice ||
          (v.gate && !scopeVoice.gate) ||
          (v.gate === scopeVoice.gate && v.age > scopeVoice.age))
      )
        scopeVoice = v;
    }
    const scopeStart = this.frame % 2400;
    if (!scopeVoice) {
      this.scope.fill(0, scopeStart, scopeStart + 12);
      this.scopeB.fill(0, scopeStart, scopeStart + 12);
    }
    const runControls=this.values({},globalSrc);
    if(p.voiceMode===2){const pv=this.values({},globalSrc);for(let j=0;j<12;j++)this.paraBlock[j]=this.ampStep(this.para,pv);}
    for (const voice of this.voices) {
      const { i, ph } = voice;
      for (let j = 0; j < 2; j++) {
        let knob = voice.v["lfo" + (j + 1)] ?? p.v["lfo" + (j + 1)];
        const rate = p.timing[j]
          ? p.bpm / 60 / division(knob)[1]
          : 0.03 + 18 * knob ** 2;
        let nextPhase = ph[j] + rate / 4000;
        if (nextPhase >= 1 && p.timing[j] !== 3) {
          voice.prev[j] = voice.next[j];
          voice.next[j] = Math.random() * 2 - 1;
        }
        ph[j] = p.timing[j] === 3 ? Math.min(1, nextPhase) : nextPhase % 1;
      }
      if (voice.id === null) continue;
      const prev = voice.v.rise === undefined ? p.v : voice.v;
      const cv=p.cycleMode===1?runControls:prev;
      const env=cycleValue(voice,cv,p.cycleMode,this.frame);
      voice.cycleLevel=env;
      const length=time(cv.rise)+time(cv.hold)+time(cv.fall);
      voice.cycle=((p.cycleMode===1?this.frame:voice.tick)/48000)%length/length;
      let src = [
        env * (prev.cycleAmt * 2 - 1),
        voice.level,
        ph[0] === 1
          ? 0
          : wave(
              ph[0],
              p.lfoShape[0],
              p.curves[0],
              voice.prev[0],
              voice.next[0],
            ),
        ph[1] === 1
          ? 0
          : wave(
              ph[1],
              p.lfoShape[1],
              p.curves[1],
              voice.prev[1],
              voice.next[1],
            ),
        this.pressure || voice.velocity,
        this.wheel,
        clamp((voice.note - 36) / 60),
        this.rand,
      ];
      if (voice.age > latest) {
        globalSrc = src;
        latest = voice.age;
      }
      let v = this.values(voice.v, src),
        gate = voice.gate && voice.tick >= 96;
      const render = (s, j) =>
        w.engine(
          i * 2 + j,
          p.models[j],
          voice.note + (voice.detune||0) +
            2 * this.bend +
            (v.pitch - 0.5) * 48 +
            (v[s + "Tune"] - 0.5) * 48,
          v[s + "H"],
          v[s + "T"],
          v[s + "M"],
          +gate,
        ) / 2;
      let a = render("a", 0),
        b = render("b", 1),
        al = p.mute[0] ? 0 : v.aLevel,
        bl = p.mute[1] ? 0 : v.bLevel;
      for (let j = 0; j < 12; j++) {
        let x = (this.short[a + 2 * j] * al) / 32768,
          y = (this.short[b + 2 * j] * bl) / 32768;
        if(p.voiceMode===2)voice.level=this.paraBlock[j];else this.ampStep(voice,v);
        const gain=voice.level*(p.voiceMode===2?this.para.velocity:voice.velocity)*(p.voiceMode===3?.135:.33);
        f[ip + 2*j] += x * gain;
        f[ip + 2*j+1] += y * gain;
        this.filterEnv[j] = Math.max(this.filterEnv[j],voice.level);
        if (voice === scopeVoice) {
          this.scope[scopeStart + j] = x;
          this.scopeB[scopeStart + j] = y;
        }
      }
      voice.tick += 12;
      if (!voice.gate && voice.level === 0) voice.id = null;
    }
    const v = this.values(this.global, globalSrc);
    // Both channels temporarily carry the separate engine buses. Reuse the
    // same block for stereo granular input after processing the shared chain.
    const mix = p.crossOff ? 0 : clamp(v.cross + (this.Burst ? .5 : 0));
    const wetStart = mix && scopeVoice ? w.blend(p.crossMode,v.color)/2 : 0;
    // Match the processed return to the dry bus before mixing. Only attenuate:
    // a quiet vocoder or an absent modulator should stay quiet.
    let wetTrim = 1;
    if (wetStart) {
      let dryPower = 0, wetPower = 0;
      for (let j=0; j<12; j++) {
        const dry = .65 * (f[ip+2*j] + f[ip+2*j+1]);
        const wet = this.short[wetStart+2*j] / 32768;
        dryPower += dry*dry;
        wetPower += wet*wet;
      }
      // The ratio of two exponentially weighted powers gives a roughly
      // 25 ms integration window at the native 12-frame block size.
      this.crossDryPower = .99*this.crossDryPower + .01*dryPower;
      this.crossWetPower = .99*this.crossWetPower + .01*wetPower;
      wetTrim = Math.min(1,Math.sqrt(this.crossDryPower / Math.max(1e-14,this.crossWetPower)));
    } else {
      this.crossDryPower = this.crossWetPower = 0;
    }
    const fm = (v.fm-.5)*2;
    if(!scopeVoice)w.filter_reset();
    for(let j=0;j<12;j++){
      const a=f[ip+2*j], b=f[ip+2*j+1];
      const wet=wetStart ? this.short[wetStart+2*j]/32768 : 0;
      let signal=(a+b)*.65*(1-mix)+wet*wetTrim*mix;
      if(!p.filterOff){
        const cutoff=Math.min(20000,Math.max(20,28*2**(v.cutoff*9+
          this.filterEnv[j]*(v.envAmt-.5)*6+Math.abs(fm)*(fm<0?a:b)*6)));
        this.cutoffHz=cutoff;
        signal=scopeVoice?w.filter_sample(p.filterMode,p.cascade,cutoff,v.res,signal,2*v.drive):0;
      }
      f[ip+2*j]=f[ip+2*j+1]=signal;
    }
    const grainOut =
      w.granular(
        v.pos,
        v.size,
        v.density,
        p.grainOff ? 0 : v.grain,
        +(p.freeze || !!this.Freeze),
        (v.grainPitch - 0.5) * 48,
        v.shape,
        v.feedback * 0.9,
        v.reverb,
        +!!this.Seed,
        p.grainMode,
        +(p.grainMode === 1
          ? this.frame % Math.round(2880000 / p.bpm) < 24
          : this.voices.some((x) => x.id !== null && x.gate)),
        p.quality,
      ) / 4;
    const wet = p.grainOff ? ip : grainOut;
    const hasEffects = !p.fxOff;
    const bus = this.w.fx_bus() / 4;
    if (hasEffects) {
      for (let i = 0; i < 12; i++) {
        f[bus+i] = f[wet+2*i];
        f[bus+12+i] = f[wet+2*i+1];
      }
      if(p.version>=9){
        for(const slot of p.fxOrder){
          const key=effectKeys[slot],def=effectAt(p,slot),rate=v[key+"rate"];
          const timing=def.group===2?(p.fxSlotSync[slot]?2880000/p.bpm*division(rate,true)[1]:1200+rate*42000):0;
          w.fx_slot_process(slot,def.group,def.mode,rate,v[key+"amount"],v[key+"drift"],v[key+"level"],timing);
        }
      }else{
      for (const g of p.order) {
        if (g === 1) continue; // Retired Movement slot; retain legacy patch indices.
        const rate = v[g+"rate"];
        let timing = 0;
        if (g === 1 && p.fx[g] === 0)
          timing = p.fxSync[0] ? p.bpm / 60 / division(rate)[1] : 0.08 + 12 * rate * rate;
        if (g === 2)
          timing = p.fxSync[1] ? 2880000 / p.bpm * division(rate,true)[1] : 1200 + rate * 42000;
        this.w.fx_process(g,p.fx[g],rate,v[g+"amount"],v[g+"drift"],v[g+"level"],timing);
      }
      }
    }
    for (let j = 0; j < 12; j++) {
      let l=f[wet+2*j], r=f[wet+2*j+1];
      if (hasEffects) {
        l = f[bus+j];
        r = f[bus+12+j];
      }
      this.block[2 * j] = Math.tanh(l * v.master * 1.5);
      this.block[2 * j + 1] = Math.tanh(r * v.master * 1.5);
    }
    this.frame += 12;
    this.cursor = 0;
    if (this.frame % 2400 === 0)
      this.port.postMessage({
        scope: this.scope,
        scopeB: this.scopeB,
        peak: Math.max(...this.block.map(Math.abs)),
        v,
        src: globalSrc,
        phases: scopeVoice?.ph,
        previous: scopeVoice?.prev,
        next: scopeVoice?.next,
        cycle: scopeVoice?.cycle,
        cutoffHz: p.filterOff ? undefined : this.cutoffHz,
      });
  }
  process(_, outputs) {
    if (this.disposed) return false;
    let [l, r] = outputs[0];
    if (this.queue.length) this.due(currentTime);
    if (this.muted) {
      l.fill(0);
      r.fill(0);
      return true;
    }
    if (this.ratio !== 1) {
      for (let i = 0; i < l.length; i++) {
        while (this.fraction >= 1) {
          if (this.cursor === 12) { if (this.queue.length) this.due(currentTime + i / sampleRate); this.generate(); }
          this.prevL = this.nextL;
          this.prevR = this.nextR;
          this.nextL = this.block[this.cursor * 2];
          this.nextR = this.block[this.cursor * 2 + 1];
          this.cursor++;
          this.fraction--;
        }
        l[i] = this.prevL + (this.nextL - this.prevL) * this.fraction;
        r[i] = this.prevR + (this.nextR - this.prevR) * this.fraction;
        this.fraction += this.ratio;
      }
      return true;
    }
    for (let i = 0; i < l.length; i++) {
      if (this.cursor === 12) { if (this.queue.length) this.due(currentTime + i / sampleRate); this.generate(); }
      l[i] = this.block[this.cursor * 2];
      r[i] = this.block[this.cursor * 2 + 1];
      this.cursor++;
    }
    return true;
  }
}
registerProcessor("silt49", Instrument);



