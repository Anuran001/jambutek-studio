export function verticalDrag(label,input,pixels,paint,commit=()=>{}){
 label.onpointerdown=e=>{
   if(e.button!==0)return;e.preventDefault();input.focus({preventScroll:true});
   const controller=new AbortController(),opts={signal:controller.signal};
   const start=Number(input.value),y=e.clientY,id=e.pointerId;
   const move=m=>{
     if(m.pointerId!==id)return;
     input.value=start+Math.round((y-m.clientY)/pixels);
     paint();
   };
   window.addEventListener("pointermove",move,opts);
   window.addEventListener("pointerup",m=>{
     if(m.pointerId!==id)return;move(m);controller.abort();commit();
   },opts);
   window.addEventListener("pointercancel",()=>controller.abort(),opts);
   window.addEventListener("blur",()=>controller.abort(),opts);
   label.setPointerCapture(id);
 };
}
const $=id=>document.getElementById(id);
export function readout(name,value,detail=""){
 $("oled").classList.remove("drawing");
 $("screenContext").textContent=name;
 $("screenValue").textContent=value;
 $("oled").title=name+": "+value+" · "+detail;
 $("screenDetail").textContent=detail;
}
function encoder(select,title,reset=0){
 if(!select)return;
 const l=document.createElement("label");l.className="knob selectorKnob";
 const caption=document.createElement("span");caption.textContent=title;
 const dial=document.createElement("span");dial.className="dial";
 const input=document.createElement("input");input.type="range";input.min=0;input.max=select.options.length-1;input.value=select.selectedIndex;input.setAttribute("aria-label",(select.ariaLabel||title)+" selector");
 const paint=()=>{l.style.setProperty("--rot",(input.value/Math.max(1,input.max)*270-135)+"deg");input.setAttribute("aria-valuetext",select.options[input.value]?.textContent||"");};
 const show=()=>readout(select.ariaLabel||title,select.options[input.value]?.textContent||"",select.closest("section")?.querySelector("h2")?.textContent);
 input.oninput=()=>{paint();show();};
 input.onchange=()=>{select.selectedIndex=Number(input.value);select.dispatchEvent(new Event("change"));show();};
 l.append(caption,dial,input);select.before(l);select.hidden=true;paint();
 verticalDrag(l,input,18,()=>{paint();show();},()=>input.dispatchEvent(new Event("change")));
 l.ondblclick=()=>{input.value=reset;input.dispatchEvent(new Event("change"));};
 l.onmouseenter=show;input.onfocus=show;
 return l;
}
function cycleSelect(parent,labels,index,change,title){
 const box=document.createElement("div");box.className="modeSelector";
 const b=document.createElement("button");b.textContent=title;b.className="roundButton";b.ariaLabel=title;
 const pick=n=>{if(n===index)return;index=n;change(n);}; b.onclick=()=>pick((index+1)%labels.length);
 const lights=document.createElement("div");lights.className="ledLabels";
 labels.forEach((name,i)=>{const option=document.createElement("button");option.textContent=name;option.className=i===index?"active":"";option.onclick=()=>pick(i);lights.append(option);});
 box.append(b,lights);parent.append(box);return box;
}

export function hardwareLayout({view,reset,macroActive,describeMacro,showMatrix}){
 document.querySelector("#oled .scope")?.remove();$("oled").classList.remove("drawing");
 const main=document.querySelector("main"),rack=document.createElement("div");rack.id="centerRack";main.append(rack);
 const section=(id,title)=>{const s=document.createElement("section");s.id=id;const h=document.createElement("h2");h.textContent=title;s.append(h);rack.append(s);return s;};
 const fm=section("fmPanel","Filter FM"),mix=section("mixerPanel","Mixer");
 const mixControls=document.createElement("div");mixControls.className="controls";mix.append(mixControls);
 for(const [index,id] of ["engA","engB"].entries()){
   const panel=$(id);panel.querySelector("h2").textContent="Engine "+(index+1);
   const type=encoder(panel.querySelector("select"),"Type",reset[id]);panel.querySelector(".controls").children[0].after(type);
   const level=panel.querySelector('[data-param="'+(index?"b":"a")+'Level"]').parentElement;
   level.querySelector("span").textContent="Osc "+(index+1);mixControls.append(level);
   const tune=panel.querySelector('[data-param="'+(index?"b":"a")+'Tune"]');
   const oct=document.createElement("div");oct.className="octaveButtons";
   for(const [label,delta] of [["−12",-12],["+12",12]]){
     const b=document.createElement("button");b.textContent=label;b.ariaLabel="Engine "+(index+1)+" octave "+(delta>0?"up":"down");
     b.onclick=()=>{if(macroActive){describeMacro();return;}tune.value=Math.max(0,Math.min(48,Number(tune.value)+delta));tune.dispatchEvent(new Event("input"));};oct.append(b);
   }
   const cap=document.createElement("span");cap.textContent="Oct";oct.append(cap);panel.append(oct);
 }
 const cross=$("crossPanel"),crossType=encoder(cross.querySelector("select"),"Type",reset.crossPanel);cross.querySelector(".controls").prepend(crossType);
 cross.querySelector("h2").textContent="Cross mod";
 const filter=$("filterPanel");filter.querySelector("h2").textContent="OB-Xd filter";
 const fmKnob=filter.querySelector('[data-param="fm"]').parentElement;
 fmKnob.querySelector("span").textContent="Osc 1 / Osc 2";fm.append(fmKnob);
 filter.querySelector('[data-param="drive"]').parentElement.hidden=false;
 const old=filter.querySelector(".row"),buttons=[...old.querySelectorAll("button")];
 cycleSelect(filter,["LP","BP","HP","Notch"],[0,2,1,3].indexOf(buttons.findIndex(b=>b.classList.contains("on"))),n=>{buttons[[0,2,1,3][n]].click();readout("OB-Xd type",["Low-pass","Band-pass","High-pass","Notch"][n],"12 dB multimode · LP also offers 24 dB");},"Type");
 old.hidden=true;
 const slope=filter.querySelector("select"),slopeButton=document.createElement("button");slopeButton.className="slopeButton";slopeButton.textContent=slope.selectedOptions[0].textContent;
 slopeButton.disabled=!buttons[0].classList.contains("on");if(slopeButton.disabled)slopeButton.textContent="12 dB";
 slopeButton.onclick=()=>{slope.selectedIndex=1-slope.selectedIndex;slope.dispatchEvent(new Event("change"));readout("Filter slope",slope.selectedOptions[0].textContent,"OB-Xd low-pass");};
 slope.before(slopeButton);slope.hidden=true;
 rack.append(filter,$("console"),$("lfoPanel"),$("cyclePanel"),$("ampPanel"));
 const cycle=$("cyclePanel"),cycleMode=cycle.querySelector("select");
 cycle.querySelector("h2").textContent="Cycling envelope";
 cycleSelect(cycle,["Env","Run","Loop"],cycleMode.selectedIndex,n=>{cycleMode.selectedIndex=n;cycleMode.dispatchEvent(new Event("change"));readout("Cycling envelope",["Env","Run","Loop"][n],["ADSD · Hold sets sustain","Shared free-running cycle","Per-note repeating cycle"][n]);},"Mode");cycleMode.hidden=true;
 const amp=$("ampPanel"),voiceMode=amp.querySelector("select");amp.querySelector("h2").textContent="Envelope";
 cycleSelect(amp,["Mono","Poly","Para","Uni"],voiceMode.selectedIndex,n=>{voiceMode.selectedIndex=n;voiceMode.dispatchEvent(new Event("change"));readout("Voice mode",["Mono","Poly","Para","Uni"][n],"Six-voice engine");},"Mode");voiceMode.hidden=true;
 const lfo=$("lfoPanel");lfo.querySelector("h2").textContent="LFO";
 const strips=[...lfo.querySelectorAll(".lfoStrip")];let chosen=Number(sessionStorage.getItem("silt.lfo")||0);
 const lfoSelector=cycleSelect(lfo,["1","2"],chosen,n=>{chosen=n;sessionStorage.setItem("silt.lfo",n);strips.forEach((strip,i)=>strip.hidden=i!==n);lfoSelector.querySelectorAll(".ledLabels button").forEach((b,i)=>b.classList.toggle("active",i===n));},"Select");
 strips.forEach((strip,i)=>{
   strip.hidden=i!==chosen;strip.querySelector("small").hidden=true;
   const [waveSelect,timing]=strip.querySelectorAll("select"),wave=encoder(waveSelect,"Wave",reset.lfoShape[i]);
   strip.querySelector(".controls").append(wave);
   const mode=document.createElement("button");mode.className="lfoTiming";mode.textContent=timing.selectedOptions[0].textContent;mode.title="Free / Sync / Note / One shot";
   mode.onclick=()=>{timing.selectedIndex=(timing.selectedIndex+1)%4;timing.dispatchEvent(new Event("change"));readout("LFO "+(i+1),timing.selectedOptions[0].textContent,"Rate uses Hz in Free, divisions in Sync / Note");};strip.append(mode);timing.hidden=true;
   if(waveSelect.selectedIndex===8){const edit=document.createElement("button");edit.textContent="Edit shape";edit.className="editShape";edit.onclick=()=>{readout("LFO "+(i+1)+" / Shaper","","Drag to draw");$("oled").classList.add("drawing");$("oled").append(strip.querySelector("canvas")||document.querySelector("#oled canvas"));};strip.append(edit);}
 });
 const panel=$("matrixPanel");panel.querySelector("h2").textContent="Mod matrix";
 const surface=document.createElement("div");surface.className="matrixSurface";const grid=panel.querySelector(".matrix");grid.before(surface);surface.append(grid);
 const pad=panel.querySelector(".pad");if(pad){surface.append(pad);surface.classList.add("performing");}
 const depth=$("matrixAmount"),label=depth.parentElement,output=label.querySelector("output");
 label.className="knob matrixDepth";const caption=document.createElement("span");caption.textContent="Amount";
 const dial=document.createElement("span");dial.className="dial";label.replaceChildren(caption,dial,depth,output);
 const paint=()=>{label.style.setProperty("--rot",((Number(depth.value)-Number(depth.min))/(Number(depth.max)-Number(depth.min))*270-135)+"deg");depth.setAttribute("aria-valuetext",depth.value);};
 depth.addEventListener("input",paint);paint();verticalDrag(label,depth,view===0?1:30,()=>depth.dispatchEvent(new Event("input")));
 label.onmouseenter=showMatrix;depth.onfocus=showMatrix;
 if(!view&&macroActive)panel.classList.add("macroAssigning");
 const consoleButtons=$("consoleButtons");if(!consoleButtons.children.length)for(const id of ["preset","save","load"])consoleButtons.append($(id));
 $("macros").hidden=true;
 document.querySelectorAll(".knob").forEach(l=>{
   if(l.classList.contains("selectorKnob")||l.classList.contains("matrixDepth"))return;
   const input=l.querySelector("input");
   const show=()=>{
     if(macroActive&&input?.dataset.param){describeMacro(input.dataset.param);return;}
     const name=l.querySelector("span").textContent,section=l.closest("section");
     readout(name,l.querySelector("output")?.textContent||section?.querySelector(".effectName")?.value||"",section?.querySelector("h2")?.textContent||"");
   };
   l.addEventListener("pointerdown",show);l.addEventListener("mouseenter",show);input?.addEventListener("focus",show);input?.addEventListener("input",show);
 });
}
export function matrixVisual(level,mode){
 const t=performance.now()/1000;
 document.querySelectorAll("#matrixPanel .matrix button").forEach(b=>{
   const x=Number(b.dataset.col)%7,y=Number(b.dataset.row),distance=Math.hypot(x-3,y-3);
   let n=0;
   if(mode===0)n=Math.max(0,Math.min(1,level*6-(6-y)*.08+.15*Math.sin(t*4+x)));
   if(mode===1)n=(Math.sin(x*.7+y*.6-t)+1)*.35;
   if(mode===2)n=Math.max(0,.6-Math.abs(distance-2-Math.sin(t)*.5)*.5);
   if(mode===3)n=Math.sin(Math.floor(t*8)*13+x*33+y*17)>.85?.85:0;
   b.style.setProperty("--visual",n);
 });
}
