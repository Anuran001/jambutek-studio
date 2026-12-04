import { hardwareLayout, readout, verticalDrag, matrixVisual } from "./hardware.js";
import {
  patch,
  models,
  algorithms,
  groups,
  sources,
  fixed,
  wave,
  waves,
  division,
  delayDivisions,
  effectCatalog, effectKeys, effectAt,
} from "./patch.js";
const $ = (id) => document.getElementById(id),
  el = (tag, parent, txt, cls) => {
    let e = document.createElement(tag);
    if (parent) parent.append(e);
    if (txt !== undefined) e.textContent = txt;
    if (cls) e.className = cls;
    return e;
  };
const selection = [
    1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 17, 18, 19, 20, 21, 22, 23, 24,
  ],
  selectedIds = [...selection.map((n) => (n + 7) % 24),24];
const defaults = patch();
let p = patch(),
  node,
  ctx,
  starting,
  page = 0,
  row = 0,
  col = 0,
  view = 0,
  macro = 0,
  macroKey = "",
  armed = null,
  dragGroup = null,
  keys = new Map(),
  pressed = new Map(),
  audioEpoch = 0;
const status = (t) => ($("status").textContent = t),
  post = (type, data = {}) => node?.port.postMessage({ type, ...data }),
  sync = () => post("patch", { p });
async function start() {
  if (starting) return starting;
  starting = (async () => {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: "interactive" });
    }
    await ctx.resume();
    if (!node) {
      let [module] = await Promise.all([
        WebAssembly.compileStreaming(fetch("core.wasm")),
        ctx.audioWorklet.addModule("worklet.js"),
      ]);
      node = new AudioWorkletNode(ctx, "silt49", {
        numberOfInputs: 0,
        outputChannelCount: [2],
        processorOptions: { module, patch: p },
      });
      node.onprocessorerror = () => {
        panic();
        node.disconnect();
        node = null;
        $("start").textContent = "Enable audio";
        status("Audio processor stopped. Click Enable audio to restart.");
      };
      node.port.onmessage = display;
      node.connect(ctx.destination);
    }
    $("start").textContent = "Audio on";
    status(ctx.sampleRate / 1000 + " kHz · stereo");
  })()
    .catch((e) => {
      status(e.message);
      throw e;
    })
    .finally(() => {
      starting = null;
    });
  return starting;
}
const btn = (parent, t, fn, on = false) => {
  let b = el("button", parent, t, on ? "on" : "");
  b.onclick = fn;
  return b;
};
function select(parent, list, val, fn, label) {
  let s = el("select", parent);
  s.ariaLabel = label;
  list.forEach((txt, i) => {
    let o = el("option", s, txt);
    o.value = i;
  });
  s.value = val;
  s.onchange = () => fn(+s.value);
  return s;
}
function changed(fn) {
  fn();
  sync();
  draw();
}
function toggle(parent, label, obj, key) {
  return btn(
    parent,
    label,
    () => changed(() => (obj[key] = !obj[key])),
    obj[key],
  );
}
function section(root, title) {
  let s = el("section", $(root));
  el("h2", s, title);
  return s;
}
const labels = {
  pitch: "Pitch",
  aH: "Engine 1 wave",
  aT: "Engine 1 timbre",
  cutoff: "Cutoff",
  res: "Resonance",
  fm: "Filter FM",
  envAmt: "Env amount",
  velAmt: "Velocity amount",
  cross: "Mix",
  color: "Timbre",
  pos: "Position",
  size: "Size",
  density: "Density",
  grain: "Grain mix",
  grainPitch: "Pitch",

  cycleAmt: "Cycle amount",
  rCurve: "Rise curve",
  fCurve: "Fall curve",
};
function title(k) {
  if (labels[k]) return labels[k];
  if (/^[ab](H|T|M|Tune|Level)$/.test(k))
    return "Engine " + (k[0] === "a" ? 1 : 2) + " " + ({H:"Wave",T:"Timbre",M:"Shape",Tune:"Tune",Level:"Level"}[k.slice(1)]);
  if (/^\d/.test(k)) return "Effect "+(effectKeys.indexOf(+k[0])+1) + " " + ({rate:"Time",amount:"Tone",level:"Amount"}[k.slice(1)] || k.slice(1));
  return k[0].toUpperCase() + k.slice(1);
}
function bind(k) {
  if (!armed) return false;
  if (armed.kind === "assign") p.assign[armed.n] = k;
  else if (!p.macros[armed.n].slots.some(([key]) => key === k))
    p.macros[armed.n].slots.push([k, 0.5]);
  let msg =
    (armed.kind === "assign"
      ? "Assign " + ((armed.n % 3) + 1)
      : p.macros[armed.n].name) +
    " → " +
    title(k);
  armed = null;
  sync();
  draw();
  status(msg);
  return true;
}
function valueText(k, v) {
  if(["attack","decay","release","rise","fall"].includes(k)||(k==="hold"&&p.cycleMode!==0))return Math.round(2+3000*v*v)+" ms";
  if (/^lfo[12]$/.test(k))
    return p.timing[Number(k[3]) - 1]
      ? division(v)[0]
      : (0.03 + 18 * v * v).toFixed(2) + " Hz";
  if (/^[023]rate$/.test(k)){
    const slot=effectKeys.indexOf(+k[0]),def=effectAt(p,slot);
    if(def.group===2)return p.fxSlotSync[slot]?division(v,true)[0]:Math.round(25+875*v)+" ms";
    if(def.group===3)return (1+Math.round(v*7))+" / 8";
    if(def.group===4){
      if(def.mode===0)return ["I","I + II","II"][Math.round(v*2)];
      if(def.mode===1)return (.5*80**v).toFixed(2)+" Hz";
      if(def.mode===2)return (.5*9**(.95*v-.525)).toFixed(2)+" s";
      if(def.mode===3)return (Math.round(v*48)-24)+" st";
      if(def.mode===4)return (3+6*v).toFixed(1)+" / "+(.3+.6*v).toFixed(2)+" Hz";
      if(def.mode===5)return (.01*500**v).toFixed(2)+" Hz";
    }
  }
  if(/^[023]amount$/.test(k)&&effectAt(p,effectKeys.indexOf(+k[0])).name==="Daisy Pitch Shift")return ((512+Math.floor(v*15872))/48).toFixed(1)+" ms";
  if (k === "cutoff") return Math.round(28 * 2 ** (9 * v)) + " Hz";
  if (k === "fm")
    return v === 0.5
      ? "Off"
      : (v < 0.5 ? "E1 " : "E2 ") + Math.round(Math.abs(v - 0.5) * 200) + "%";
  if (k.endsWith("Tune")) return Math.round((v - 0.5) * 48) + " st";
  if (k === "grainPitch" || k === "pitch")
    return ((v - 0.5) * 48).toFixed(1) + " st";
  if (["envAmt", "velAmt", "cycleAmt"].includes(k))
    return Math.round((v - 0.5) * 200) + "%";
  return Math.round(v * 100) + "%";
}
function knobs(s, ks, names = []) {
  let box = el("div", s, undefined, "controls");
  ks.forEach((k, i) => {
    let l = el("label", box, undefined, "knob");
    el("span", l, names[i] || title(k));
    el("span", l, undefined, "dial");
    let o = el("output", l);
    let input = el("input", l);
    input.type = "range";
    input.min = 0;
    const tune = k.endsWith("Tune"),
      steps = tune ? 48 :
        /^[023]rate$/.test(k) && effectAt(p,effectKeys.indexOf(+k[0])).group===2 && p.fxSlotSync[effectKeys.indexOf(+k[0])] ? delayDivisions.length - 1 : 100;
    input.max = steps;
    input.value = Math.round((armed?.kind==="macro"?Math.max(0,Math.min(1,p.v[k]+(p.macros[armed.n].slots.find(x=>x[0]===k)?.[1]||0))):p.v[k]) * steps);
    input.dataset.param = k;
    input.ariaLabel = title(k);
    let marker = el("b", l, undefined, "marker");
    marker.hidden = true;
    const paint = () => {
      let n = armed?.kind==="macro" ? Math.max(0,Math.min(1,p.v[k]+(p.macros[armed.n].slots.find(x=>x[0]===k)?.[1]||0))) : p.v[k];
      o.textContent = valueText(k, n);
      l.style.setProperty("--arc", n * 270 + "deg");
      l.style.setProperty("--rot", n * 270 - 135 + "deg");
    };
    paint();
    input.title = "Drag up or down. Hold Shift for finer adjustment.";
    l.title =
      "Double-click to reset. Drag vertically." +
      (tune
        ? " Shift+drag in octaves. Shift+Enter up, Ctrl+Shift+Enter down."
        : " Hold Shift for fine adjustment.");
    l.ondblclick = (e) => {
      e.preventDefault();
      input.value = Math.round((armed?.kind==="macro"?p.v[k]:defaults.v[k]) * steps);
      input.dispatchEvent(new Event("input"));
    };
    if (tune)
      input.onkeydown = (e) => {
        if (!e.shiftKey || !["Enter", "ArrowUp", "ArrowDown"].includes(e.key))
          return;
        e.preventDefault();
        e.stopPropagation();
        const down = e.key === "ArrowDown" || (e.key === "Enter" && e.ctrlKey);
        input.value = Math.max(
          0,
          Math.min(48, Number(input.value) + (down ? -12 : 12)),
        );
        input.dispatchEvent(new Event("input"));
      };
    l.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      input.focus({ preventScroll: true });
      const id = e.pointerId,
        drag = new AbortController(),
        opts = { signal: drag.signal };
      let lastY = e.clientY,
        position = Number(input.value);
      const finish = () => drag.abort();
      window.addEventListener(
        "pointermove",
        (move) => {
          if (move.pointerId !== id) return;
          if (!l.isConnected) {
            finish();
            return;
          }
          position = Math.max(
            0,
            Math.min(
              steps,
              position +
                (lastY - move.clientY) *
                  (tune
                    ? move.shiftKey
                      ? 0.75
                      : 0.32
                    : move.shiftKey
                      ? 0.1 * steps / 100
                      : 0.75 * steps / 100),
            ),
          );
          lastY = move.clientY;
          const value =
            tune && move.shiftKey
              ? Math.round(position / 12) * 12
              : Math.round(position);
          if (value !== Number(input.value)) {
            input.value = value;
            input.dispatchEvent(new Event("input"));
          }
        },
        opts,
      );
      for (const event of ["pointerup", "pointercancel"])
        window.addEventListener(
          event,
          (end) => {
            if (end.pointerId === id) finish();
          },
          opts,
        );
      window.addEventListener("blur", finish, opts);
      l.setPointerCapture(id);
    };
    input.oninput = () => {
      if(armed?.kind==="macro"){assignMacro(k,+input.value/steps);return;}
      p.v[k] = +input.value / steps;
      paint();
      readout(title(k), valueText(k,p.v[k]), l.closest("section")?.querySelector("h2")?.textContent || "");
      document
        .querySelectorAll("[data-base]")
        .forEach(
          (o) =>
            (o.textContent =
              "Base " + valueText(o.dataset.base, p.v[o.dataset.base])),
        );
      shapes();
      filterDisplay();
      if (!bind(k)) sync();
    };
  });
}
function effectType(parent, group) {
  const label = el("label", parent, undefined, "knob effectType");
  el("span", label, "Type");
  el("span", label, undefined, "dial");
  const output = el("output", parent, undefined, "effectName");
  const input = el("input", label);
  input.type = "range";
  input.min = 0;
  input.max = effectCatalog.length - 1;
  input.step = 1;
  input.value = p.fxSlots[group];
  input.ariaLabel = "Effect model";
  const paint = () => {
    const value = Number(input.value);
    const angle = value / Number(input.max) * 270;
    output.value = effectCatalog[value].name;

    input.setAttribute("aria-valuetext", output.value);
    label.style.setProperty("--arc", angle + "deg");
    label.style.setProperty("--rot", angle - 135 + "deg");
  };
  const commit = () => {
    if (p.fxSlots[group] !== Number(input.value))
      changed(() => (p.fxSlots[group] = Number(input.value)));
  };
  input.oninput = paint;
  input.onchange = commit;
  label.ondblclick = e => {
    e.preventDefault();
    input.value = defaults.fxSlots[group];
    paint();
    commit();
  };
  verticalDrag(label,input,24,()=>{paint();readout("Type",output.value,"Effect "+(group+1));},commit);
  label.title = "Drag vertically to select an effect. Double-click to reset.";
  paint();
}
function range(parent, label, val, min, max, fn, reset = 0) {
  let l = el("label", parent, label + " "),
    i = el("input", l);
  i.type = "range";
  Object.assign(i, { min, max, value: val });
  let o = el("output", l, val);
  i.oninput = () => {
    o.value = i.value;
    fn(+i.value);
  };
  l.ondblclick = (e) => {
    e.preventDefault();
    i.value = reset;
    i.dispatchEvent(new Event("input"));
  };
  return i;
}
function scope(s, id) {
  let c = el("canvas", s, undefined, "scope");
  c.width = 300;
  c.height = 44;
  c.id = id;
  return c;
}
function line(id, values) {
  let c = $(id);
  if (!c) return;
  let g = c.getContext("2d");
  g.clearRect(0, 0, 300, 44);
  g.strokeStyle = "#dec4d2";
  g.beginPath();
  values.forEach((v, i) => {
    let x = (300 * i) / (values.length - 1),
      y = 22 - v * 18;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  });
  g.stroke();
}
// Align each trace at a rising zero crossing. Preserve fast transients with
// a per-pixel min/max envelope across the following 32 ms of real audio.
function audioTrace(id, samples) {
  const canvas = $(id);
  if (!canvas) return;
  const g = canvas.getContext("2d");
  const width = canvas.width,
    height = canvas.height;
  const count = Math.min(samples.length, 1536);
  let start = 0;
  for (let i = 1; i <= samples.length - count; i++) {
    if (samples[i - 1] <= 0 && samples[i] > 0) {
      start = i;
      break;
    }
  }
  g.clearRect(0, 0, width, height);
  g.strokeStyle = "#dec4d2";
  g.beginPath();
  for (let x = 0; x < width; x++) {
    const a = start + Math.floor((count * x) / width);
    const end = start + Math.floor((count * (x + 1)) / width);
    let lo = samples[a],
      hi = lo;
    for (let j = a + 1; j < end; j++) {
      lo = Math.min(lo, samples[j]);
      hi = Math.max(hi, samples[j]);
    }
    const y = (1 - hi) * height * 0.5;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
    g.lineTo(x, (1 - lo) * height * 0.5);
  }
  g.stroke();
}
function responsePlot(hz,res){
  const c=$("filterGraph");if(!c)return;
  const g=c.getContext("2d"),w=c.width,h=c.height;
  const x=f=>w*(.04+.92*Math.log(f/20)/Math.log(1000));
  const y=db=>h*(.05+.76*(18-Math.min(18,Math.max(-48,db)))/66);
  g.clearRect(0,0,w,h);g.lineWidth=1.5;
  for(const f of [50,100,200,500,1000,2000,5000,10000]){
    g.strokeStyle="#49414d";g.beginPath();g.moveTo(x(f),h*.05);g.lineTo(x(f),h*.81);g.stroke();
  }
  for(const db of [0,-12,-24,-36]){g.strokeStyle=db===0?"#786d7b":"#413a45";g.beginPath();g.moveTo(w*.04,y(db));g.lineTo(w*.96,y(db));g.stroke();}
  g.save();g.beginPath();g.rect(w*.04,h*.05,w*.92,h*.76);g.clip();
  g.beginPath();
  for(let i=0;i<=300;i++){
    const f=20*1000**(i/300), r=Math.tan(Math.PI*f/48000)/Math.tan(Math.PI*hz/48000);
    // Four cascaded TPT one-poles share a resonance feedback loop. The
    // individual modes mix taps of that same loop, also in 12 dB mode.
    const rr=r*r, order=p.cascade?4:2;
    const denominator=Math.hypot(1-6*rr+rr*rr+3.88*res,4*r*(1-rr));
    const taps=p.filterMode===0?1:p.filterMode===1?r**order:(2*r)**(order/2);
    let gain=p.filterOff?1:taps*(1+rr)**((4-order)/2)/denominator;
    const db=20*Math.log10(Math.max(.0001,gain));if(i)g.lineTo(x(f),y(db));else g.moveTo(x(f),y(db));
  }
  g.strokeStyle=p.filterOff?"#9a929b":"#efc99f";g.lineWidth=4;g.stroke();g.lineTo(w*.96,h*.81);g.lineTo(w*.04,h*.81);g.closePath();g.fillStyle="#b88eba28";g.fill();g.restore();
  g.font="24px sans-serif";g.fillStyle="#c2b6c7";g.textAlign="center";
  for(const [f,label] of [[100,"100"],[1000,"1k"],[10000,"10k"]])g.fillText(label,x(f),h*.96);
  const px=x(28*2**(9*p.v.cutoff)),py=h*(.05+.76*(1-p.v.res));
  g.beginPath();g.arc(px,py,8,0,2*Math.PI);g.fillStyle="#e9c49d";g.fill();g.strokeStyle="#342c36";g.lineWidth=2;g.stroke();
}
function filterDisplay(data) {
  const readout = $("filterReadout");
  if (!readout) return;
  const v = data?.v ?? p.v,
    hz = Math.round(data?.cutoffHz ?? 28 * 2 ** (9 * v.cutoff));
  const mode = { 0: "LP", 1: "HP", 2: "BP", 3: "Notch" }[
    p.filterMode
  ];
  readout.textContent = p.filterOff ? "Bypassed" : mode + " · " + hz + " Hz";
  responsePlot(hz,v.res);
  $("filterFM").textContent = "Filter FM · " + valueText("fm", v.fm);
}
function display({ data }) {
  filterDisplay(data);
  $("meter").value = data.peak;
  if(view===2)matrixVisual(data.peak||0,p.visualMode);
  document
    .querySelectorAll("[data-live]")
    .forEach(
      (o) => (o.value = valueText(o.dataset.live, data.v[o.dataset.live])),
    );
  for (let j = 0; j < 2; j++)
    if (p.lfoShape[j] === 4 || p.lfoShape[j] === 5) {
      line(
        "lfo" + j,
        Array.from({ length: 49 }, (_, k) =>
          k < 16
            ? (data.previous?.[j] ?? 0)
            : wave(
                (k - 16) / 32,
                p.lfoShape[j],
                p.curves[j],
                data.previous?.[j] ?? 0,
                data.next?.[j] ?? 0,
              ),
        ),
      );
    }
  for (const [id, pos] of [
    ["cycle", p.cycleMode === 2 ? (data.cycle ?? 0) / 2 : data.cycle],
    ["lfo0", data.phases?.[0]],
    ["lfo1", data.phases?.[1]],
  ]) {
    const c = $(id);
    if (c && Number.isFinite(pos)) {
      c.style.setProperty("--phase", pos * 100 + "%");
      c.classList.add("runningTrace");
    }
  }
  audioTrace("wave0", data.scope);
  audioTrace("wave1", data.scopeB);

  document.querySelectorAll("[data-param]").forEach((input) => {
    let k = input.dataset.param,
      v = data.v[k],
      l = input.parentNode,
      m = l.lastChild;
    m.hidden = Math.abs(v - p.v[k]) < 0.001;
    l.classList.toggle("mod", !m.hidden);
    m.style.transform = "rotate(" + (v - 0.5) * 270 + "deg)";
  });
}
function draw() {
  const rack=$("centerRack");if(rack){rack.before($("console"));rack.remove();}
  for (let id of ["top", "middle", "fx", "output", "macros"])
    $(id).replaceChildren();
  $("name").textContent = p.name;
  $("bpm").value = p.bpm;
  for (let j = 0; j < 2; j++) {
    let s = section("top", "Engine " + (j + 1)),
      a = j ? "b" : "a",
      m = models[p.models[j]];
    select(
      s,
      selectedIds.map((id,i)=> id===24 ? "Lode" : selection[i]+" · "+models[id][0]),
      selectedIds.indexOf(p.models[j]),
      (v) => changed(() => (p.models[j] = selectedIds[v])),
      "Engine " + (j + 1) + " model",
    );
    toggle(s, "Mute", p.mute, j);
    knobs(
      s,
      ["Tune", "H", "T", "M", "Level"].map((k) => a + k),
      ["Tune", "Wave", "Timbre", "Shape", "Level"],
    );
    scope(s, "wave" + j);
  }
  let s = section("top", "Cross modulation");
  select(
    s,
    [
      "Fold",
      "Diode ring",
      "Digital ring",
      "XOR",
      "Comparator",
      "Vocoder",
    ],
    p.crossMode - 1,
    (v) => changed(() => (p.crossMode = v + 1)),
    "Cross algorithm",
  );
  toggle(s, "Bypass", p, "crossOff");
  knobs(s, ["cross", "color"]);

  s = section("top", "OB-Xd filter");
  let types = el("div", s, undefined, "row");
  ["LP", "HP", "BP", "Notch"].forEach((label, id) => {
    btn(
      types,
      label,
      () =>
        changed(() => {
          p.filterMode = id; if(id!==0)p.cascade=0;

        }),
      p.filterMode === id,
    );
  });
    select(
      s,
      ["12 dB", "24 dB"],
      p.cascade,
      (v) => changed(() => (p.cascade = v)),
      "Slope",
    );
  toggle(s, "Bypass", p, "filterOff");
  knobs(
    s,
    ["cutoff", "res", "drive", "fm", "envAmt"],
    ["Cutoff", "Res", "Drive", "FM", "Env"],
  );
  const screen = el("div", s, undefined, "filterScreen");
  el("div", screen).id = "filterReadout";
  const graph=el("canvas",screen);graph.id="filterGraph";graph.width=480;graph.height=270;
  graph.title="Drag horizontally for cutoff, vertically for resonance. Double-click to reset both.";
  graph.setAttribute("aria-label","Filter frequency response. Adjust with the Cutoff and Resonance knobs or drag here.");
  const updatePoint=(cutoff,res)=>{
    for(const [key,n] of [["cutoff",cutoff],["res",res]]){
      const control=document.querySelector('[data-param="'+key+'"]');
      if(control){control.value=Math.round(n*100);control.dispatchEvent(new Event("input"));}
    }
  };
  const move=e=>{
    const r=graph.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    const clamp=n=>Math.max(0,Math.min(1,n));
    updatePoint(clamp(Math.log2(20*1000**clamp((x-.04)/.92)/28)/9),clamp(1-(y-.05)/.76));
  };
  graph.onpointerdown=e=>{if(e.button!==0)return;graph.setPointerCapture(e.pointerId);move(e);};
  graph.onpointermove=e=>{if(graph.hasPointerCapture(e.pointerId))move(e);};
  graph.ondblclick=()=>updatePoint(defaults.v.cutoff,defaults.v.res);
  el("small", screen).id = "filterFM";
  filterDisplay();
  s = section("middle", "Modulation surface");
  matrix(s);
  s = section("middle", "Amp envelope");
  knobs(s, ["attack", "decay", "sustain", "release"]);
  select(s,["Mono","Poly","Para","Uni"],p.voiceMode,n=>{panic();changed(()=>p.voiceMode=n);},"Voice mode");
  scope(s, "adsr");
  line("adsr", [-1, 1, p.v.sustain * 2 - 1, p.v.sustain * 2 - 1, -1]);
  s = section("middle", "Cycling envelope");
  scope(s, "cycle");
  select(s,["Env","Run","Loop"],p.cycleMode,n=>changed(()=>p.cycleMode=n),"Cycling envelope mode");
  knobs(s,["rise","fall","hold"],["Rise","Fall","Hold / Sustain"]);
  s = section("middle", "LFOs");
  for (let j = 0; j < 2; j++) {
    const strip = el("div", s, undefined, "lfoStrip");
    el("small", strip, "LFO " + (j + 1));
    select(
      strip,
      waves,
      p.lfoShape[j],
      (n) => changed(() => (p.lfoShape[j] = n)),
      "LFO waveform",
    );
    select(
      strip,
      ["Free", "Sync", "Note", "One shot"],
      p.timing[j],
      (n) => changed(() => (p.timing[j] = n)),
      "LFO timing",
    );
    knobs(strip, ["lfo" + (j + 1)], ["Rate"]);
    const c = scope(strip, "lfo" + j);
    function preview() {
      line(
        c.id,
        Array.from({ length: 81 }, (_, i) =>
          wave(i / 80, p.lfoShape[j], p.curves[j], -0.6, 0.6),
        ),
      );
    }
    preview();
    if (p.lfoShape[j] === 8) {
      c.title = "Drag to draw the waveform";
      c.classList.add("editable");
      let previous = null;
      function edit(e) {
        let r = c.getBoundingClientRect(),
          i = Math.min(
            7,
            Math.max(0, Math.round(((e.clientX - r.left) / r.width) * 7)),
          ),
          y = Math.max(
            -1,
            Math.min(1, 1 - (2 * (e.clientY - r.top)) / r.height),
          );
        if (previous && previous.i !== i) {
          for (
            let n = Math.min(i, previous.i);
            n <= Math.max(i, previous.i);
            n++
          )
            p.curves[j][n] =
              previous.y +
              ((y - previous.y) * (n - previous.i)) / (i - previous.i);
        }
        p.curves[j][i] = y;
        previous = { i, y };
        preview();
        sync();
      }
      c.onpointerdown = (e) => {
        previous = null;
        c.setPointerCapture(e.pointerId);
        edit(e);
      };
      c.onpointermove = (e) => {
        if (c.hasPointerCapture(e.pointerId)) edit(e);
      };
      el("small", strip, "Drag to draw");
    }
  }
  s = section("middle", "Granular");
  toggle(s, "Freeze", p, "freeze");
  btn(
    s,
    "Sync",
    () => changed(() => (p.grainMode = 1 - p.grainMode)),
    !!p.grainMode,
  );
  toggle(s, "Bypass", p, "grainOff");
  knobs(
    s,
    ["pos", "size", "density", "grainPitch", "grain"],
    ["Position", "Size", "Density", "Pitch", "Mix"],
  );
  const mac = $("macros");mac.hidden=true;

  p.fxOrder.forEach((slot,position)=>{
    const key=effectKeys[slot],def=effectAt(p,slot),s=section("fx","Effect "+(slot+1));
    s.dataset.slot=slot;
    const handle=s.querySelector("h2");handle.className="handle";handle.draggable=true;handle.tabIndex=0;
    handle.title="Drag to reorder. Left/Right moves the slot.";
    handle.ariaLabel="Move Effect "+(slot+1);
    handle.onkeydown=e=>{
      if(!["ArrowLeft","ArrowRight"].includes(e.key))return;e.preventDefault();
      const next=position+(e.key==="ArrowLeft"?-1:1);if(next<0||next>2)return;
      changed(()=>[p.fxOrder[position],p.fxOrder[next]]=[p.fxOrder[next],p.fxOrder[position]]);
      document.querySelectorAll("#fx h2")[next].focus();
    };
    handle.ondragstart=()=>dragGroup=slot;
    s.ondragover=e=>e.preventDefault();
    s.ondrop=e=>{e.preventDefault();if(dragGroup===null)return;const from=p.fxOrder.indexOf(dragGroup);p.fxOrder.splice(from,1);p.fxOrder.splice(position,0,dragGroup);dragGroup=null;sync();draw();};
    effectType(s,slot);
    knobs(s,["rate","amount","level"].map(k=>key+k),["Time","Tone","Amount"]);
    s.querySelector(".controls").prepend(s.querySelector(".effectType"));
    if(def.group===2){
      const timing=el("div",s,undefined,"fxTiming");
      for(const [name,on] of [["ms",false],["Sync",true]])btn(timing,name,()=>changed(()=>p.fxSlotSync[slot]=on),p.fxSlotSync[slot]===on);
    }
    const descriptions=def.group===0?
      [["Distortion","Volume"],["Gain","Treble"],["Sample reduction","Bit reduction"]][def.mode]:
      def.group===2?["Repeat interval",def.mode===2?"Repeat filter":def.mode===4?"Tape tone":"Feedback"]:def.group===4?[["Mode I / I+II / II","Brightness"],["Rate","Feedback"],["Decay","Brightness"],["Semitones","Window size"],["Rate","Depth"],["Rate","Feedback"]][def.mode]:["Decay setting","Brightness"];
    ["rate","amount","level"].forEach((param,i)=>{
      s.querySelector('[data-param="'+key+param+'"]').title=i<2?descriptions[i]:(def.group===2||def.group===3||(def.group===4&&def.mode===2))?"Effect return level":"Effect blend";
    });
  });
  let out = $("output");
  el("h2", out, "Output");
  toggle(out, "Bypass all FX", p, "fxOff");
  knobs(out, ["master"]);
  layout();
  hardwareLayout({view,macroActive:armed?.kind==="macro",describeMacro:macroReadout,showMatrix:matrixReadout,
    reset:{engA:selectedIds.indexOf(defaults.models[0]),engB:selectedIds.indexOf(defaults.models[1]),crossPanel:defaults.crossMode-1,lfoShape:defaults.lfoShape,timing:defaults.timing}});
  shapes();
}
function shapes() {
  let v = p.v,
    points = [],
    length = v.rise * v.rise + v.hold * v.hold + v.fall * v.fall + 0.006;
  for (let i = 0; i < 65; i++) {
    let t = (i * length) / 64,
      a = 0.002 + v.rise * v.rise,
      h = 0.002 + v.hold * v.hold,
      f = 0.002 + v.fall * v.fall;
    points.push(
      2 *
        (t < a
          ? (t / a) ** (2 ** ((v.rCurve - 0.5) * 4))
          : t < a + h
            ? 1
            : Math.max(0, 1 - (t - a - h) / f) **
              (2 ** ((v.fCurve - 0.5) * 4))) -
        1,
    );
  }
  line("cycle", p.cycleMode === 2 ? [...points, ...points] : points);
  points = [];
  let a = 0.002 + v.attack * v.attack,
    d = 0.002 + v.decay * v.decay,
    r = 0.002 + v.release * v.release;
  for (let i = 0; i < 65; i++) {
    let t = (i / 64) * (a + d + 0.25 + r);
    points.push(
      2 *
        (t < a
          ? t / a
          : t < a + d
            ? 1 - ((1 - v.sustain) * (t - a)) / d
            : t < a + d + 0.25
              ? v.sustain
              : v.sustain * Math.max(0, 1 - (t - a - d - 0.25) / r)) -
        1,
    );
  }
  line("adsr", points);
}
function layout() {
  let ids = [
    "engA",
    "engB",
    "crossPanel",
    "filterPanel",
    "matrixPanel",
    "ampPanel",
    "cyclePanel",
    "lfoPanel",
    "grainPanel",
  ];
  [...$("top").children, ...$("middle").children].forEach(
    (s, i) => (s.id = ids[i]),
  );
}
function arm(kind, n) {
  armed = { kind, n };
  draw();
  status("Turn a control to assign");
  readout("Assign "+(n%3+1),"Turn a control","Press the column button again to cancel");
}
function macroReadout(k=macroKey){
  if(armed?.kind!=="macro")return;
  const slot=p.macros[armed.n].slots.find(x=>x[0]===k);
  if(!slot&&p.macros[armed.n].slots.length>=4){readout("M"+(armed.n+1)+" Assign","4 controls assigned","Double-click an assigned control to remove");return;}
  if(slot){macroKey=k;const a=$("matrixAmount");if(a){a.value=Math.round(slot[1]*100);a.parentElement.style.setProperty("--rot",a.value*1.35+"deg");}}
  readout("M"+(armed.n+1)+" Assign"+(slot?" · "+title(k):""),slot?(slot[1]>=0?"+":"")+Math.round(slot[1]*100)+"%":"Turn a control",
    slot?"Base "+valueText(k,p.v[k])+" · M"+(armed.n+1)+" to finish":"Up to 4 parameters · toggle M"+(armed.n+1)+" to finish");
}
function assignMacro(k,endpoint){
  const m=p.macros[armed.n];let slot=m.slots.find(x=>x[0]===k);
  if(!slot){if(m.slots.length>=4){readout("M"+(armed.n+1),"4 controls assigned","Double-click a control to clear its offset");return;}m.slots.push(slot=[k,0]);}
  macroKey=k;slot[1]=Math.max(-1,Math.min(1,endpoint-p.v[k]));
  if(Math.abs(slot[1])<.00001)m.slots.splice(m.slots.indexOf(slot),1);
  const control=document.querySelector('[data-param="'+k+'"]');
  control.parentElement.style.setProperty("--rot",(Number(control.value)/Number(control.max)*270-135)+"deg");
  const amount=$("matrixAmount");if(amount){amount.value=Math.round(slot[1]*100);amount.parentElement.style.setProperty("--rot",amount.value*1.35+"deg");}
  sync();macroReadout(k);
}
function toggleMacro(i){
  if(armed?.kind==="macro"&&armed.n===i){armed=null;macroKey="";draw();readout("Macro "+(i+1),"Assigned","Use Freak Control to play the macro");return;}
  macro=i;macroKey="";armed={kind:"macro",n:i};view=0;draw();macroReadout();
}
function matrixReadout(){
  if(armed?.kind==="macro"){macroReadout();return;}
  if(view===1){readout("Freak Control",freakNames[p.freakLayout],"Amount selects layout · Hold / Return");return;}
  if(view===2){readout("Matrix visuals",visualNames[p.visualMode],"Amount selects visual");return;}
  if(row<0){readout("Mod matrix","Select a point","Hold a point to clear");return;}
  const key=col<4?fixed[col]:p.assign[col-4],depth=p.routes[row+","+col]||0;
  readout(sources[row]+" → "+(key?title(key):"Assign "+(col-3)),(depth>=0?"+":"")+Math.round(depth*100)+"%","Turn Amount · hold point to clear");
}
const freakNames=["M1 X / M2 Y","Bipolar · Time Stretch","Bipolar · Filter Freak","Vector · Timbre Shape","Vector · FX Mix"];
const visualNames=["Vulcano","Wave","Velvet","Volt","None"];
let freakState={active:false,layout:1,x:.5,y:.5,z:0},freakDragging=false;
function matrix(s){
  s.classList.toggle("visualMode",view===2);s.classList.toggle("freakMode",view===1);
  const bar=el("div",s,undefined,"matrixAssign");
  const pageLabel=el("span",bar,"Page "+["A","B","C"][page]);pageLabel.className="pageLabel";
  for(let j=0;j<3;j++){
    const n=page*3+j;
    const b=btn(bar,"",e=>{},armed?.kind==="assign"&&armed.n===n);
    b.classList.add("assignButton");b.ariaLabel="Assign "+(j+1);
    b.title="Assign "+(j+1)+": "+(p.assign[n]?title(p.assign[n]):"unassigned")+". Click then turn a knob. Shift-click selects page "+["A","B","C"][j]+".";
    b.onclick=e=>{
      if(e.shiftKey){page=j;col=4+page*3;draw();readout("Matrix page",["A","B","C"][page],"3 assignable destinations");return;}
      if(armed?.kind==="assign"&&armed.n===n){armed=null;draw();matrixReadout();}else arm("assign",n);
    };
  }
  const grid=el("div",s,undefined,"matrix");el("span",grid,"");
  const cols=[0,1,2,3,4+3*page,5+3*page,6+3*page];
  cols.forEach((c,i)=>{const h=el("span",grid,i<4?["Pitch","Wave 1","Timbre 1","Cutoff"][i]:(p.assign[c-4]?title(p.assign[c-4]):"Assign "+(i-3)),col===c?"axis":"");h.title=c<4?title(fixed[c]):p.assign[c-4]?title(p.assign[c-4]):"Assign "+(i-3);});
  sources.forEach((src,r)=>{
    el("span",grid,["CycEnv","Envelope","LFO 1","LFO 2","Velo / AT","Wheel","Keyboard"][r],r===row?"axis":"");
    cols.forEach(c=>{
      const k=r+","+c,depth=p.routes[k]||0;
      const b=btn(grid,"",()=>{row=r;col=c;macroKey="";draw();matrixReadout();});
      b.dataset.row=r;b.dataset.col=c;b.dataset.depth=depth;
      b.ariaLabel=src+" to "+(c<4?title(fixed[c]):"Assign "+(c-3));
      b.className=(r===row&&c===col?"sel ":"")+(depth?"lit ":"")+((r===row||c===col)?"axis-cell ":"")+(depth<0?"negative":"positive");
      b.style.setProperty("--strength",Math.max(.2,Math.abs(depth)));
      b.title=b.ariaLabel+": "+Math.round(depth*100)+"%. Hold to clear.";
      let timer;
      b.onpointerdown=e=>{if(e.button!==0)return;timer=setTimeout(()=>{delete p.routes[k];row=col=-1;sync();draw();readout("Mod matrix","Routing cleared","Select a point");},550);};
      for(const e of ["pointerup","pointerleave","pointercancel"])b.addEventListener(e,()=>clearTimeout(timer));
    });
  });
  const amount=range(s,"Amount",
    armed?.kind==="macro"?Math.round((p.macros[armed.n].slots.find(x=>x[0]===macroKey)?.[1]||0)*100):view===1?p.freakLayout:view===2?p.visualMode:Math.round((p.routes[row+","+col]||0)*100),
    view===0?-100:0,view===0?100:4,n=>{
      if(armed?.kind==="macro"){
        const slot=p.macros[armed.n].slots.find(x=>x[0]===macroKey);if(!slot){macroReadout();return;}slot[1]=n/100;
        const c=document.querySelector('[data-param="'+macroKey+'"]');
        if(c){c.value=Math.max(0,Math.min(1,p.v[macroKey]+slot[1]))*Number(c.max);c.parentElement.style.setProperty("--rot",(Number(c.value)/Number(c.max)*270-135)+"deg");}
        sync();macroReadout();return;
      }
      if(view===1){
        if(p.latch&&freakState.active&&n!==0&&n!==freakState.layout){readout("Freak hold","Return first","Release the held layout before changing it");amount.value=p.freakLayout;return;}
        p.freakLayout=n;freakState={active:false,layout:n,x:.5,y:.5,z:0,points:[]};post("freak",freakState);sync();draw();matrixReadout();return;
      }
      if(view===2){p.visualMode=n;sync();matrixReadout();return;}
      if(row<0)return;p.routes[row+","+col]=n/100;sync();
      const cell=grid.querySelector(".sel");cell.dataset.depth=n/100;cell.classList.toggle("lit",n!==0);cell.classList.toggle("negative",n<0);cell.classList.toggle("positive",n>=0);cell.style.setProperty("--strength",Math.max(.2,Math.abs(n)/100));matrixReadout();
    });
  amount.id="matrixAmount";amount.ariaLabel="Matrix amount";
  if(view===0&&row<0&&armed?.kind!=="macro")amount.disabled=true;
  const modes=el("div",s,undefined,"matrixModes");
  btn(modes,"Matrix",()=>{view=view===0?2:0;draw();matrixReadout();},view===0);
  btn(modes,"Freak Control",()=>{
    if(freakDragging){p.latch=!p.latch;sync();return;}
    view=view===1?2:1;draw();matrixReadout();
  },view===1);
  const macros=el("div",s,undefined,"macroButtons");
  [0,1].forEach(i=>btn(macros,"M"+(i+1),()=>toggleMacro(i),armed?.kind==="macro"&&armed.n===i));
  const labels=el("div",s,undefined,"matrixLabels");
  ["Macro 1","Macro 2"].forEach((name,i)=>{const b=btn(labels,name,()=>{view=1;p.freakLayout=0;sync();draw();readout(name,Math.round(p.xy[i]*100)+"%","Drag X for M1, Y for M2");});b.title="Play "+name+" in Freak Control";});
  if(view===1)performancePad(s);
}
function performancePad(s){
  const pad=el("div",s,undefined,"pad"),dot=el("div",pad,undefined,"dot");
  pad.classList.toggle("vectorPad",p.freakLayout>=3);pad.tabIndex=0;pad.ariaLabel="Freak Control "+freakNames[p.freakLayout];
  if(p.freakLayout>=3){
    ["A","B","C","D"].forEach((text,i)=>{const marker=el("span",pad,text,"vectorLabel");marker.dataset.corner=i;});
  }
  const points=new Map();let controller,wheelZ=freakState.wheelZ||0;
  const paint=()=>{
    const x=p.freakLayout===0?p.xy[0]:freakState.x,y=p.freakLayout===0?p.xy[1]:freakState.y;
    dot.style.left=x*100+"%";dot.style.bottom=y*100+"%";pad.style.setProperty("--xy-x",x*100+"%");pad.style.setProperty("--xy-y",y*100+"%");
    s.querySelectorAll(".matrix button").forEach(b=>{
      const c=Number(b.dataset.col),column=c<4?c:4+(c-4)%3,row=Number(b.dataset.row),lit=row===6-Math.round(y*6)||column===Math.round(x*6);
      b.style.setProperty("--performance",lit?.9:.08);b.classList.toggle("perfAxis",lit);
    });
    pad.querySelectorAll(".touchPoint").forEach(e=>e.remove());
    if(points.size>1)for(const pt of points.values()){const e=el("i",pad,undefined,"touchPoint");e.style.left=pt.x*100+"%";e.style.bottom=pt.y*100+"%";}
  };
  const send=()=>post("freak",freakState);
  const publish=()=>{
    const all=[...points.values()];if(!all.length)return;
    const x=all.reduce((a,b)=>a+b.x,0)/all.length,y=all.reduce((a,b)=>a+b.y,0)/all.length;
    if(p.freakLayout===0){p.xy=[x,y];sync();readout("M1 X / M2 Y",Math.round(x*100)+"% / "+Math.round(y*100)+"%","Hold keeps the position");}
    else{
      freakState={...freakState,active:true,layout:p.freakLayout,x,y,z:Math.max(wheelZ,...all.map(pt=>pt.z)),wheelZ,points:all};send();
      readout(freakNames[p.freakLayout],Math.round((x-.5)*200)+" / "+Math.round((y-.5)*200),"X / Y · Z "+Math.round(freakState.z*100)+"% · wheel / pressure");
    }
    paint();
  };
  const update=(e,ending=false)=>{
    const r=pad.getBoundingClientRect(),clamp=n=>Math.max(0,Math.min(1,n));
    const z=ending?(points.get(e.pointerId)?.z||0):e.pointerType==="pen"?e.pressure:e.pointerType==="touch"?Math.max(e.pressure||0,clamp(Math.sqrt(e.width*e.height)/60)):0;
    points.set(e.pointerId,{x:clamp((e.clientX-r.left)/r.width),y:clamp(1-(e.clientY-r.top)/r.height),z});publish();
  };
  const release=()=>{
    freakDragging=false;controller?.abort();
    if(p.latch)return;
    wheelZ=0;
    if(p.freakLayout===0){p.xy=[0,0];sync();}
    else{freakState={active:false,layout:p.freakLayout,x:.5,y:.5,z:0,points:[]};send();}
    paint();
  };
  pad.onpointerdown=e=>{
    if(e.button!==0)return;e.preventDefault();freakDragging=true;
    if(!points.size){
      controller=new AbortController();const opts={signal:controller.signal};
      window.addEventListener("pointermove",m=>{if(points.has(m.pointerId))update(m);},opts);
      window.addEventListener("pointerup",m=>{if(!points.has(m.pointerId))return;update(m,true);points.delete(m.pointerId);if(points.size)publish();else release();},opts);
      window.addEventListener("pointercancel",m=>{points.delete(m.pointerId);if(points.size)publish();else release();},opts);
      window.addEventListener("blur",()=>{points.clear();release();},opts);
    }
    pad.setPointerCapture(e.pointerId);update(e);
  };
  pad.onwheel=e=>{
    if(p.freakLayout===0)return;e.preventDefault();
    wheelZ=Math.max(0,Math.min(1,wheelZ-e.deltaY*.002));freakState.wheelZ=wheelZ;freakState.z=Math.max(wheelZ,...[...points.values()].map(pt=>pt.z));freakState.active=freakDragging||p.latch;send();
    readout(freakNames[p.freakLayout],"Z "+Math.round(freakState.z*100)+"%","Hold keeps position · Return resets");
  };
  const buttons=el("div",s,undefined,"freakButtons");
  btn(buttons,"Hold",()=>{p.latch=!p.latch;sync();draw();matrixReadout();},p.latch);
  btn(buttons,"Return",()=>{p.latch=false;p.xy=[0,0];freakState={active:false,layout:p.freakLayout,x:.5,y:.5,z:0,points:[]};send();sync();draw();matrixReadout();});
  paint();
}
async function on(id, note, vel = 1) {
  if (pressed.has(id)) return;
  let epoch = audioEpoch;
  const token = {};
  noteTokens.set(id, token);
  pressed.set(id, note);
  keys.get(note)?.classList.add("down");
  try {
    await start();
    if (
      noteTokens.get(id) === token &&
      pressed.get(id) === note &&
      epoch === audioEpoch
    )
      post("on", { id, note, vel });
  } catch {
    off(id);
  }
}
const noteTokens = new Map();
function off(id) {
  noteTokens.delete(id);
  let n = pressed.get(id);
  pressed.delete(id);
  if (![...pressed.values()].includes(n)) keys.get(n)?.classList.remove("down");
  post("off", { id });
}
function panic() {
  audioEpoch++;
  for (const id of [...pressed.keys()]) off(id);
  center();
  wheel.value = 0;
  wheel.nextSibling.value = 0;
  freakState={active:false,layout:p.freakLayout,x:.5,y:.5,z:0};
  post("panic");
}
const letters = "awsedftgyhujk";
window.onkeydown = (e) => {
  if (e.key === "Escape") {
    armed = null;
    panic();
    draw();
    return;
  }
  if (
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target.matches("textarea,input:not([type=range]),[contenteditable=true]")
  )
    return;
  let i = letters.indexOf(e.key.toLowerCase());
  if (e.key.length === 1 && i >= 0) on("key" + e.code, 60 + i, 0.85);
};
window.onkeyup = (e) => off("key" + e.code);
window.addEventListener(
  "keyup",
  (e) => {
    if (["Space", "Enter"].includes(e.code))
      for (const id of pressed.keys())
        if (String(id).startsWith("btn")) off(id);
  },
  true,
);
for (const event of ["pointerup", "pointercancel"])
  window.addEventListener(
    event,
    (e) => {
      if (pressed.has("ptr" + e.pointerId)) off("ptr" + e.pointerId);
    },
    true,
  );
window.onblur = panic;
document.onvisibilitychange = () => {
  if (document.hidden) panic();
};
let white = 0;
for (let n = 36; n <= 84; n++) {
  let black = [1, 3, 6, 8, 10].includes(n % 12),
    b = el(
      "button",
      $("keys"),
      n % 12 === 0 ? "C" + (n / 12 - 1) : "",
      black ? "key black" : "key",
    );
  b.ariaLabel = "MIDI note " + n;
  b.style.left = ((white - (black ? 0.31 : 0)) / 29) * 100 + "%";
  b.style.width = ((black ? 0.62 : 1) / 29) * 100 + "%";
  if (!black) white++;
  keys.set(n, b);
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    on("ptr" + e.pointerId, n);
  };
  b.onlostpointercapture = (e) => off("ptr" + e.pointerId);
  b.onkeydown = (e) => {
    if (!e.repeat && [" ", "Enter"].includes(e.key)) on("btn" + n, n);
  };
  b.onkeyup = () => off("btn" + n);
}
function migrateEffects(q) {
  const old = {...q.v};
  const texture = q.bypass[0] && !q.bypass[3];
  const characterSource = texture ? 3 : 0;
  const reverbMode = q.fx[2] >= 2;
  const oldDiffusion = q.fx[2];
  q.fx = [
    texture ? q.fx[3] + 2 : q.fx[0],
    q.fx[1],
    reverbMode ? 0 : oldDiffusion,
    oldDiffusion === 2 ? 2 : oldDiffusion === 3 ? 1 : 0,
  ];
  const copy = (from,to) => {
    for(const field of ["rate","amount","level"])
      q.v[to+field]=old[from+field];
  };
  copy(characterSource,0);
  q.v["0level"]=q.bypass[characterSource] ? 0 : Math.min(1,10**((old[characterSource+"level"]*30-24)/20));
  if(texture && q.fx[0]===2)q.v["0rate"]=1-old["3rate"];
  if(!texture && q.fx[0]===1){q.v["0rate"]=.34;q.v["0amount"]=old["0rate"];}
  q.v["1level"]=q.bypass[1] ? 0 : Math.min(1,10**((old["1level"]*30-24)/20));
  q.v["2level"]=reverbMode || q.bypass[2] ? 0 : old["2level"];
  q.v["3rate"]=reverbMode ? old["2rate"] : .34;
  q.v["3amount"]=.6;
  q.v["3level"]=reverbMode && !q.bypass[2] ? oldDiffusion < 4 ? old["2amount"] : old["2level"] : 0;
  // Map bindings with their source slots so texture assignments cannot control reverb.
  const destination = key => {
    if(!/^[0-3]/.test(key))return key;
    if(key.endsWith("drift"))return "";
    const group=Number(key[0]);
    if(group===characterSource)return "0"+key.slice(1);
    if(group===0 || group===3)return "";
    if(group===2 && reverbMode) {
      if(key==="2amount")return "3level";
      if(key==="2level")return "";
      return "3"+key.slice(1);
    }
    return key;
  };
  q.assign=q.assign.map(destination);
  q.macros.forEach(m=>m.slots=m.slots.map(([key,depth])=>[destination(key),depth]).filter(([key])=>key));
  const order=q.order.map(g=>g===characterSource?0:g===1?1:g===2?(reverbMode?3:2):-1).filter(g=>g>=0);
  q.order=[...new Set([...order,0,1,2,3])];
  delete q.bypass;
  q.version=7;
}
function apply(q) {
  if (q?.version === 1) {
    const fresh = patch();
    Object.assign(q, {
      version: 2,
      curves: fresh.curves,
      fxSync: fresh.fxSync,
      timing: q.retrig.map((r, j) => (r === 1 ? 2 : q.sync[j] ? 1 : 0)),
      quality: 0,
      carrier: 0,
      grainMode: q.grainMode === 1 ? 1 : 0,
      cycleMode: q.cycleMode === 2 ? 2 : 0,
    });
    if (![0, 1, 2, 3, 6].includes(q.filterMode)) {
      q.filterMode = 0;
      q.filterSub = 0;
    }
    Object.assign(q.v, { cycleAmt: 1, feedback: 0, reverb: 0, shape: 0.5 });
  }
  if(q?.version===2){
    if(q.filterMode===6){q.cascade=q.filterSub>=2?1:0;q.filterMode=0;}
    if(q.filterMode===3){q.filterMode=2;q.cascade=0;}
    q.filterSub=0;q.version=3;
  }
  if (q?.crossMode === 0) q.crossMode = 1; // Removed Crossfade maps to Fold.
  if (q?.crossMode === 7 || q?.crossMode === 8) q.crossMode = 6;
  if (q?.version === 3 && Array.isArray(q.fx)) {
    const legacy = [[0,1,1,0,0],[0,0,1,0,1],[0,1,3,4,5],[0,1,2,0,1]];
    q.fx = q.fx.map((mode, group) => legacy[group]?.[mode]);
    q.version = 4;
  }
  if (q?.version === 4) {
    delete q.v.fxMix;
    delete q.v.fxLevel;
    const removed = ["fxMix", "fxLevel", "2drift"];
    q.assign = q.assign.map(key => removed.includes(key) ? "" : key);
    q.macros.forEach(m => m.slots = m.slots.filter(([key]) => !removed.includes(key)));
    q.version = 5;
  }
  if (q?.version === 5) {
    if (q.fxSync[1] && q.fx[2] < 2) {
      const previous = [.5, 1/3, .25, 1/6, .125];
      const beats = previous[Math.round(q.v["2rate"] * 4)];
      q.v["2rate"] = delayDivisions.findIndex(([, value]) => value === beats) /
        (delayDivisions.length - 1);
    }
    q.version = 6;
  }
  if (q?.version === 6) migrateEffects(q);
  if (q?.version === 7 && Array.isArray(q.fx)) {
    // Replacement models cannot reproduce the retired effects. Preserve knob
    // values and map the closest role, leaving the source JSON untouched.
    const replacement = [0, 1, 2, 0, 1];
    if (Number.isInteger(q.fx[0]) && q.fx[0] >= 0 && q.fx[0] < replacement.length) {
      q.fx[0] = replacement[q.fx[0]];
      q.version = 8;
    }
  }
  if(q?.version===8){
    q.fxSlots=effectKeys.map(g=>effectCatalog.findIndex(d=>d.group===g&&d.mode===q.fx[g]));
    q.fxOrder=q.order.filter(g=>g!==1).map(g=>effectKeys.indexOf(g));
    q.fxSlotSync=[false,!!q.fxSync[1],false];q.version=9;
  }
  q.voiceMode ??= 1;q.freakLayout ??= 0;q.visualMode ??= 0;
  validate(q);
  panic();
  p = q;
  armed = null;
  sync();
  draw();
}
function validate(q) {
  const base = patch(),
    fail = () => {
      throw Error("Invalid SILT 49 patch");
    };
  const check = (v, ref) => {
    if (Array.isArray(ref)) {
      if (!Array.isArray(v) || v.length !== ref.length) fail();
      ref.forEach((x, i) => check(v[i], x));
    } else if (ref && typeof ref === "object") {
      if (!v || typeof v !== "object") fail();
      Object.keys(ref).forEach((k) => {
        if (k !== "slots") check(v[k], ref[k]);
      });
    } else if (
      typeof v !== typeof ref ||
      (typeof v === "number" && !Number.isFinite(v))
    )
      fail();
  };
  check(q, base);
  const ints = (v, max) =>
    v.every((n) => Number.isInteger(n) && n >= 0 && n <= max);
  if (
    q.version !== 9 ||
    !ints(q.fxSlots,effectCatalog.length-1) || !ints(q.fxOrder,2) || new Set(q.fxOrder).size!==3 ||
    !ints(q.timing, 3) ||
    q.curves.flat().some((x) => Math.abs(x) > 1) ||
    !ints([q.quality], 1) ||
    !ints([q.grainMode], 1) ||
    !ints([q.carrier], 3) ||
    !ints([q.cycleMode], 2) ||
    !ints([q.voiceMode],3) || !ints([q.freakLayout,q.visualMode],4) ||
    q.actions.some(action => !["Freeze", "Burst", "Seed"].includes(action)) ||
    !ints(q.retrig, 2) ||
    q.models.some((n) => !selectedIds.includes(n)) ||
    [...q.xy, ...q.home].some((n) => n < 0 || n > 1) ||
    q.bpm < 40 ||
    q.bpm > 240 ||
    !ints(q.models, 24) ||
    q.fx.some((mode, g) => !ints([mode], algorithms[g].length - 1)) ||
    !ints(q.order, 3) ||
    new Set(q.order).size !== 4 ||
    !ints([q.filterMode], 3) ||
    q.filterSub !== 0 ||
    !ints([q.cascade], 1) ||
    !ints([q.crossMode], 6) ||
    !ints(q.lfoShape, 8) ||
    Object.values(q.v).some((v) => !Number.isFinite(v) || v < 0 || v > 1)
  )
    fail();
  for (const m of q.macros)
    if (
      !Array.isArray(m.slots) ||
      m.slots.length > 128 ||
      m.slots.some(
        ([k, d]) => !Object.hasOwn(base.v, k) || !Number.isFinite(d) || Math.abs(d) > 1,
      )
    )
      fail();
  if (
    q.assign.some((k) => k !== "" && !Object.hasOwn(base.v, k)) ||
    Object.entries(q.routes).some(
      ([k, v]) =>
        !/^([0-7]),([0-9]|1[0-2])$/.test(k) ||
        !Number.isFinite(v) ||
        Math.abs(v) > 1,
    )
  )
    fail();
}
let presetIndex=0,userPresets=Array(8).fill(null);
try{const bank=JSON.parse(localStorage.getItem("silt49.bank"));if(Array.isArray(bank)&&bank.length===8)userPresets=bank;}catch{}
const presetDial=$("presetDial");
function paintPreset(){presetDial.value=presetIndex;presetDial.parentElement.style.setProperty("--rot",(presetIndex/8*270-135)+"deg");presetDial.ariaValueText=presetIndex?"User "+presetIndex+": "+(userPresets[presetIndex-1]?.name||"Empty"):"Init";}
function previewPreset(){const n=Number(presetDial.value);presetDial.parentElement.style.setProperty("--rot",(n/8*270-135)+"deg");readout("Preset",n?String(n).padStart(2,"0")+" · "+(userPresets[n-1]?.name||"Empty slot"):"Init",n?"Save stores here · Import loads a file":"Factory starting point");}
presetDial.oninput=previewPreset;
presetDial.onchange=()=>{presetIndex=Number(presetDial.value);try{if(!presetIndex)apply(patch());else if(userPresets[presetIndex-1])apply(structuredClone(userPresets[presetIndex-1]));paintPreset();previewPreset();}catch(e){status("Preset could not load: "+e.message);}};
verticalDrag(presetDial.parentElement,presetDial,24,previewPreset,()=>presetDial.dispatchEvent(new Event("change")));
presetDial.parentElement.onmouseenter=previewPreset;
presetDial.parentElement.ondblclick=()=>{presetDial.value=0;presetDial.dispatchEvent(new Event("change"));};
paintPreset();
$("start").onclick = () => start().catch(() => {});
$("panic").onclick = panic;
$("preset").onclick = () => {
  page=row=col=view=macro=0;armed=null;presetIndex=0;paintPreset();
  apply(patch());
  readout("Poly Piglet / Init","Ready","Turn a control");
  status("Init patch loaded");
};
$("bpm").onchange = (e) => {
  p.bpm = Math.max(40, Math.min(240, +e.target.value || 110));
  e.target.value = p.bpm;
  sync();
};
$("save").onclick = () => {
  localStorage.setItem("silt49.patch", JSON.stringify(p));
  if(presetIndex===0)presetIndex=1;
  userPresets[presetIndex-1]=structuredClone(p);
  localStorage.setItem("silt49.bank",JSON.stringify(userPresets));
  paintPreset();
  status("Patch saved locally");
};
$("load").onclick = () => {
  try {
    apply(JSON.parse(localStorage.getItem("silt49.patch")));
    status("Patch loaded");
  } catch (e) {
    status("No valid saved patch");
  }
};
$("exp").onclick = () => {
  let a = el("a"),
    url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)]));
  a.href = url;
  a.download = p.name + ".silt49.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("imp").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  try {
    apply(JSON.parse(await e.target.files[0].text()));
  } catch (e) {
    status(e.message);
  } finally {
    e.target.value = "";
  }
};
$("midi").onclick = async () => {
  try {
    let access = await navigator.requestMIDIAccess();
    function wire() {
      for (const input of access.inputs.values())
        input.onmidimessage = ({ data: [cmd, n, v] }) => {
          let type = cmd >> 4,
            id = input.id + "/" + (cmd & 15) + "/" + n;
          if (type === 9 && v) on(id, n, v / 127);
          if (type === 8 || (type === 9 && !v)) off(id);
          if (type === 14) post("bend", { value: (v * 128 + n - 8192) / 8192 });
          if (type === 13) post("pressure", { value: n / 127 });
          if (type === 11 && n === 1) post("wheel", { value: v / 127 });
          if (type === 11 && [120, 123].includes(n)) panic();
        };
    }
    wire();
    access.onstatechange = () => {
      panic();
      wire();
    };
    status("MIDI enabled · " + access.inputs.size + " inputs");
  } catch (e) {
    status(e.message);
  }
};
const wheels = $("wheels");
let bend = range(wheels, "Pitch", 0, -100, 100, (v) =>
  post("bend", { value: v / 100 }),
);
function center() {
  bend.value = 0;
  bend.nextSibling.value = 0;
  post("bend", { value: 0 });
}
bend.onpointerup = center;
bend.onkeyup = center;
bend.onpointercancel = center;
const wheel = range(wheels, "Wheel", 0, 0, 100, (v) => post("wheel", { value: v / 100 }));
draw();










