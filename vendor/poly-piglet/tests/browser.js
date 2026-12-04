import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
import os from "node:os";
const port = 19549,
  server = spawn(process.execPath, ["scripts/serve.js"], {
    env: { ...process.env, PORT: port },
    windowsHide: true,
  });
await new Promise((ok, fail) => {
  server.stdout.once("data", ok);
  server.once("exit", () => fail(Error("Server failed")));
});
const profile = fs.mkdtempSync(path.resolve(".chrome-"));
const browser = spawn(
  process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--disable-breakpad",
    "--disable-crash-reporter",
    "--remote-debugging-pipe",
    "--autoplay-policy=no-user-gesture-required",
    "--user-data-dir=" + profile,
  ],
  { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"], windowsHide: true },
);
browser.stderr.on("data", (x) => process.stderr.write(x));
let id = 0,
  session,
  buf = "",
  pending = new Map(),
  errors = [];
browser.stdio[4].on("data", (d) => {
  buf += d;
  let j;
  while ((j = buf.indexOf("\0")) >= 0) {
    let m = JSON.parse(buf.slice(0, j));
    buf = buf.slice(j + 1);
    if (m.id) {
      pending.get(m.id)?.(m);
      pending.delete(m.id);
    }
    if (m.method === "Runtime.exceptionThrown")
      errors.push(m.params.exceptionDetails.text);
  }
});
const timer = setTimeout(() => {
  console.error("Browser QA timed out");
  browser.kill();
  server.kill();
  process.exit(1);
}, 45000);
function call(method, params = {}, sessionId = session) {
  let n = ++id;
  return new Promise((ok, fail) => {
    pending.set(n, (m) =>
      m.error ? fail(Error(m.error.message)) : ok(m.result),
    );
    browser.stdio[3].write(
      JSON.stringify({ id: n, method, params, sessionId }) + "\0",
    );
  });
}
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function run(expression) {
  let r = await call("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (r.exceptionDetails)
    throw Error(
      r.exceptionDetails.exception?.description || r.exceptionDetails.text,
    );
  return r.result.value;
}
try {
  const { targetId } = await call("Target.createTarget", {
    url: "about:blank",
  });
  session = (await call("Target.attachToTarget", { targetId, flatten: true }))
    .sessionId;
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Page.navigate", { url: "http://127.0.0.1:" + port });
  for (
    let i = 0;
    i < 80 && !(await run("document.querySelectorAll('.key').length===49"));
    i++
  )
    await sleep(100);
  assert.equal(await run("document.querySelectorAll('.key').length"), 49);
  await run("document.querySelector('#start').click()");
  for (
    let i = 0;
    i < 80 &&
    !(await run("document.querySelector('#start').textContent==='Audio on'"));
    i++
  )
    await sleep(100);
  assert.equal(
    await run("document.querySelector('#start').textContent"),
    "Audio on",
  );
  await call("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "a",
    code: "KeyA",
  });
  for(let i=0;i<40 && !(await run("document.querySelector('#meter').value > 0"));i++) await sleep(50);
  assert.ok((await run("document.querySelector('#meter').value")) > 0);
  await call("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "a",
    code: "KeyA",
  });
  await run(
    "window.clickText=t=>[...document.querySelectorAll('button')].find(b=>b.textContent===t).click();document.querySelector('[aria-label=\"Assign 2\"]').click();let a=document.querySelector('[data-param=density]');a.value=64;a.dispatchEvent(new Event('input'));document.querySelector('#save').click()",
  );
  assert.equal(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).assign[1]"),
    "density",
  );
  await run(
    "clickText('Freak Control');clickText('Hold');document.querySelector('#save').click()",
  );
  assert.ok(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).latch"),
  );
  await run(
    "document.querySelector('#load').click();document.querySelector('#panic').click()",
  );
  await call("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  assert.ok(await run("document.querySelector('#engA').getBoundingClientRect().width>=240"));
  assert.deepEqual(errors, []);
  await call("Emulation.setDeviceMetricsOverride", {
    width: 1800,
    height: 890,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await run(
    "clickText('Matrix');const cell=[...document.querySelectorAll('.matrix button')].find(e=>e.ariaLabel==='LFO 1 to Assign 2');cell.click();let depth=[...document.querySelectorAll('#matrixPanel input')].find(e=>e.id==='matrixAmount');depth.value=-44;depth.dispatchEvent(new Event('input'));document.querySelector('#save').click()",
  );
  assert.equal(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).routes['2,5']"),
    -0.44,
  );
  await run(
    "const cards=[...document.querySelectorAll('#fx section')];cards[0].querySelector('.handle').dispatchEvent(new DragEvent('dragstart'));cards[2].dispatchEvent(new DragEvent('drop',{cancelable:true}));document.querySelector('#save').click()",
  );
  assert.deepEqual(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).fxOrder"),
    [1, 2, 0],
  );
  await run(
    "window.mi={id:'mock'};Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([['mock',mi]])})});document.querySelector('#midi').click();",
  );
  await sleep(50);
  await run("mi.onmidimessage({data:[144,64,100]})");
  await sleep(150);
  assert.ok((await run("document.querySelector('#meter').value")) > 0);
  await run("mi.onmidimessage({data:[128,64,0]})");
  assert.equal(await run("document.querySelectorAll('.key.down').length"), 0);
  await run("document.querySelector('#preset').click()");
  await run(`for(const j of [1,2]){const s=document.querySelector('[aria-label="Engine '+j+' model"]');const o=[...s.options].find(o=>o.text==='Lode');s.value=o.value;s.dispatchEvent(new Event('change'));}document.querySelector('#save').click();document.querySelector('#load').click();`);
  assert.deepEqual(await run("JSON.parse(localStorage.getItem('silt49.patch')).models"),[24,24]);
  assert.equal(await run("document.querySelector('#engB select').selectedOptions[0].text"),"Lode");
  await run("mi.onmidimessage({data:[144,48,110]})");await sleep(200);assert.ok(await run("document.querySelector('#meter').value")>.001);
  await run("mi.onmidimessage({data:[128,48,0]});document.querySelector('#preset').click()");
  await run(`const legacy=JSON.parse(localStorage.getItem('silt49.patch'));
    legacy.bypass=[true,true,true,true];legacy.version=3; legacy.fx=[1,2,2,3];
    localStorage.setItem('silt49.patch',JSON.stringify(legacy));
    document.querySelector('#load').click(); document.querySelector('#save').click();`);
  assert.deepEqual(await run("JSON.parse(localStorage.getItem('silt49.patch')).fx"),[1,1,0,1]);
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).version"),9);
  const box = await run(
    "let knob=document.querySelector('[data-param=aT]');knob.scrollIntoView({block:'center'});let rect=knob.getBoundingClientRect();({x:rect.x+rect.width/2,y:rect.y+rect.height/2,value:+knob.value})",
  );
  await call("Input.dispatchMouseEvent", {
    type: "mousePressed",
    button: "left",
    buttons: 1,
    clickCount: 1,
    x: box.x,
    y: box.y,
  });
  await call("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    buttons: 1,
    x: box.x,
    y: box.y - 30,
  });
  await call("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    button: "left",
    x: box.x,
    y: box.y - 30,
  });
  assert.ok((await run("Number(knob.value)")) > box.value);
  await run(
    "clickText('M1');let t=document.querySelector('[data-param=aT]');t.value=60;t.dispatchEvent(new Event('input'));document.querySelector('#save').click()",
  );
  assert.equal(
    await run(
      "JSON.parse(localStorage.getItem('silt49.patch')).macros[0].slots[0][0]",
    ),
    "aT",
  );
  await run(
    "let timing=document.querySelector('[aria-label=\"LFO timing\"]');timing.value=2;timing.dispatchEvent(new Event('change'));",
  );
  assert.match(
    await run(
      "document.querySelector('[data-param=lfo1]').parentNode.querySelector('output').textContent",
    ),
    /1\//,
  );
  await run("document.querySelector('#preset').click();window.scrollTo(0,0)");
  let key = await run(
    "let key=document.querySelector('.key');key.scrollIntoView({block:'center'});let b=key.getBoundingClientRect();({x:b.left+b.width/2,y:b.bottom-6})",
  );
  await call("Input.dispatchMouseEvent", {
    type: "mousePressed",
    button: "left",
    buttons: 1,
    clickCount: 1,
    ...key,
  });
  assert.equal(await run("document.querySelectorAll('.key.down').length"), 1);
  await call("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    button: "left",
    buttons: 1,
    x: key.x + 80,
    y: key.y - 110,
  });
  await call("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    button: "left",
    x: key.x + 80,
    y: key.y - 110,
  });
  assert.equal(await run("document.querySelectorAll('.key.down').length"), 0);
  await sleep(450);
  assert.ok((await run("document.querySelector('#meter').value")) < 0.001);
  await run("window.scrollTo(0,0)");
  await run(
    "let tune=document.querySelector('[data-param=aTune]');tune.focus();tune.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',shiftKey:true,bubbles:true}));",
  );
  assert.equal(
    await run("tune.parentElement.querySelector('output').value"),
    "12 st",
  );
  await run(
    "tune.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',shiftKey:true,ctrlKey:true,bubbles:true}));tune.value=31;tune.dispatchEvent(new Event('input'));tune.parentElement.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));",
  );
  assert.equal(
    await run("tune.parentElement.querySelector('output').value"),
    "0 st",
  );
  assert.ok(
    await run(
      "document.querySelector('#filterReadout').textContent.includes('Hz') && !document.querySelector('[data-param=velAmt]')",
    ),
  );
  await run("document.querySelector('#filterPanel .roundButton').click();document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).filterMode"),2);
  assert.equal(await run("document.querySelector('#filterPanel .ledLabels .active').textContent"),"BP");
  await run("document.querySelector('#cyclePanel .roundButton').click();document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).cycleMode"),1);
  await run("document.querySelector('#lfoPanel .roundButton').click()");
  assert.equal(await run("document.querySelectorAll('.lfoStrip')[1].hidden"),false);
  await run("document.querySelector('#lfoPanel .roundButton').click()");
  assert.equal(await run("document.querySelectorAll('.lfoStrip')[0].hidden"),false);
  assert.equal(await run("document.querySelectorAll('#fx section').length"),3);
  await run("document.querySelector('[data-param=cutoff]').dispatchEvent(new Event('input'))");
  assert.equal(await run("document.querySelector('#screenContext').textContent"),"Cutoff");
  await run("document.querySelector('#preset').click()");
  for (const mode of [0,1]) {
    await run(`{const type=document.querySelector('#fx .effectType input');
      type.value=${mode};type.dispatchEvent(new Event('change'));}`);
    assert.deepEqual(await run(`[...document.querySelector('#fx .effectType').closest('section').querySelectorAll('.knob > span:first-child')].map(e=>e.textContent)`),
      ["Type","Time","Tone","Amount"]);
    assert.equal(await run(`document.querySelector('[aria-label="Playback heads"]')===null && document.querySelector('[data-param="fxMix"]')===null && document.querySelector('[data-param="fxLevel"]')===null`),true);
  }
  await run(`{
    document.querySelector('#save').click();
    const saved=JSON.parse(localStorage.getItem('silt49.patch'));
    saved.version=5; saved.bypass=[true,true,true,true];saved.fx[2]=1; saved.fxSync[1]=true; saved.v["2rate"]=0;
    localStorage.setItem('silt49.patch',JSON.stringify(saved));
    document.querySelector('#load').click();
  }`);
  assert.equal(await run(`document.querySelector('[data-param="2rate"]').parentNode.querySelector('output').value`),"1/8");
  for(const [position,label] of [[0,"1/2D"],[1,"1/2"],[3,"1/4"],[5,"1/4T"],[12,"1/32"]]) {
    await run(`{
      const time=document.querySelector('[data-param="2rate"]');
      time.value=${position}; time.dispatchEvent(new Event('input'));
    }`);
    assert.equal(await run(`document.querySelector('[data-param="2rate"]').parentNode.querySelector('output').value`),label);
  }
  const migratedCharacter = await run(`(() => {
    const results=[];
    document.querySelector('#preset').click();
    document.querySelector('#save').click();
    const base=JSON.parse(localStorage.getItem('silt49.patch'));
    for(let old=0;old<5;old++){
      const saved=structuredClone(base);saved.version=7;saved.fx[0]=old;saved.v["0level"]=.42;
      localStorage.setItem('silt49.patch',JSON.stringify(saved));
      document.querySelector('#load').click();
      document.querySelector('#save').click();
      const restored=JSON.parse(localStorage.getItem('silt49.patch'));
      results.push([restored.version,restored.fx[0],restored.v["0level"]]);
    }
    return results;
  })()`);
  assert.deepEqual(migratedCharacter,[[9,0,.42],[9,1,.42],[9,2,.42],[9,0,.42],[9,1,.42]]);
  const roundTrip = await run(`(async () => {
    const get = id => document.getElementById(id);
    get("preset").click();
    const selectMode = (group, mode) => {
      const selector = document.querySelectorAll('[aria-label="Effect model"]')[group];
      selector.value = mode;
      selector.dispatchEvent(new Event("change"));
      const card=document.querySelectorAll("#fx section")[group];
      const labels=[...card.querySelectorAll(".knob > span:first-child")].map(e=>e.textContent);
      if(JSON.stringify(labels)!==JSON.stringify(["Type","Time","Tone","Amount"]))throw Error("Control labels changed");
      if(card.querySelectorAll("input[type=range]").length!==4)throw Error("Extra effect controls");
      if(!card.querySelector(".effectName").value)throw Error("Missing effect name");
    };
    for (const [g,count] of [17,17,17].entries())
      for(let m=0;m<count;m++) selectMode(g,m);
    let download;
    const click = HTMLAnchorElement.prototype.click;
    try {
      HTMLAnchorElement.prototype.click = function(){ download=fetch(this.href).then(r=>r.text()); };
      get("exp").click();
    } finally { HTMLAnchorElement.prototype.click=click; }
    const json = await download;
    const restore = async data => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([data],"patch.silt49.json",{type:"application/json"}));
      get("file").files=transfer.files;
      await get("file").onchange({target:get("file")});
      get("save").click();
      return JSON.parse(localStorage.getItem("silt49.patch"));
    };
    get("preset").click();
    const loaded = await restore(json);
    const invalid = JSON.parse(json);
    invalid.actions=["wrong","Burst"];
    const afterInvalid=await restore(JSON.stringify(invalid));
    return {matches: JSON.stringify(loaded)===JSON.stringify(JSON.parse(json)),
      preserved: JSON.stringify(afterInvalid)===JSON.stringify(loaded), modes: loaded.fxSlots};
  })()`);
  assert.deepEqual(roundTrip,{matches:true,preserved:true,modes:[16,16,16]});
  await run("document.querySelector('#preset').click();window.scrollTo(0,0)");
  async function dragElement(selector,dx,dy){
    const b=await run('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
    await call("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",buttons:1,clickCount:1,...b});
    await call("Input.dispatchMouseEvent",{type:"mouseMoved",buttons:1,x:b.x+dx,y:b.y+dy});
    await call("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",x:b.x+dx,y:b.y+dy});
  }
  await dragElement('#engA .selectorKnob',0,-36);
  await run("document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).models[0]"),10);
  await dragElement('#fx .effectType',0,-48);
  await run("document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).fxSlots[0]"),2);
  assert.equal(await run("document.querySelector('#screenValue').textContent"),"Daisy Bitcrusher");
  await dragElement('#matrixPanel .matrixDepth',0,-35);
  await run("document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).routes['0,0']"),.35);
  await run("clickText('Freak Control');clickText('Hold')");
  await dragElement('#matrixPanel .pad',30,-25);
  await run("document.querySelector('#save').click()");
  assert.ok(await run("JSON.parse(localStorage.getItem('silt49.patch')).xy.every(v=>v>.5)"));
  assert.ok(await run("document.querySelector('.matrixSurface').contains(document.querySelector('.pad'))"));
  assert.ok(await run("!document.querySelector('#oled').contains(document.querySelector('.pad'))"));
  await run("clickText('Matrix');document.querySelector('#preset').click();let shape=document.querySelector('select[aria-label=\"LFO waveform\"]');shape.value=8;shape.dispatchEvent(new Event('change'));clickText('Edit shape')");
  assert.ok(await run("document.querySelector('#oled').classList.contains('drawing')"));
  await dragElement('#oled canvas',30,-8);
  await run("document.querySelector('#save').click()");
  assert.ok(await run("JSON.parse(localStorage.getItem('silt49.patch')).curves[0].some(v=>v!==0)"));
  await run("document.querySelector('#preset').click();document.querySelector('[data-param=cutoff]').dispatchEvent(new Event('input'))");
  await call("Emulation.setDeviceMetricsOverride",{width:1800,height:900,deviceScaleFactor:1,mobile:false});

  await run("document.querySelector('#preset').click()");
  assert.equal(await run("document.querySelector('#macros').children.length"),0);
  assert.equal(await run("document.querySelector('#mixerPanel [data-param=aLevel]')!==null && document.querySelector('#mixerPanel [data-param=bLevel]')!==null && document.querySelector('#fmPanel [data-param=fm]')!==null"),true);
  assert.equal(await run("document.querySelectorAll('#engA .knob').length"),5);
  await run("document.querySelector('[aria-label=\"Engine 1 octave up\"]').click();document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).v.aTune"),.75);
  await run("document.querySelector('[aria-label=\"Engine 1 octave down\"]').click()");
  await run("clickText('M1');let mx=document.querySelector('[data-param=cutoff]');mx.value=70;mx.dispatchEvent(new Event('input'));let my=document.querySelector('[data-param=res]');my.value=60;my.dispatchEvent(new Event('input'));document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).v.cutoff"),1);
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).v.res"),.18);
  assert.ok(await run("Math.abs(JSON.parse(localStorage.getItem('silt49.patch')).macros[0].slots.find(x=>x[0]==='cutoff')[1]+.3)<.00001"));
  assert.equal(await run("document.querySelector('#screenContext').textContent.startsWith('M1 Assign')"),true);
  assert.equal(await run("document.querySelector('#macros').children.length"),0);
  await run("clickText('M1');document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).macros[0].slots.length"),2);
  await run("document.querySelector('.matrix button[data-row=\"2\"][data-col=\"3\"]').click()");
  assert.equal(await run("document.querySelectorAll('.matrix .axis-cell').length"),13);
  const held=await run("(()=>{const r=document.querySelector('.matrix button[data-row=\"2\"][data-col=\"3\"]').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",buttons:1,clickCount:1,...held});await sleep(650);
  await call("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",...held});
  assert.equal(await run("document.querySelectorAll('.matrix .sel').length"),0);
  await run("document.querySelector('[aria-label=\"Assign 3\"]').dispatchEvent(new MouseEvent('click',{shiftKey:true}))");
  assert.equal(await run("document.querySelector('.pageLabel').textContent"),"Page C");
  await run("document.querySelector('#preset').click();clickText('Freak Control')");
  for(let i=0;i<5;i++){
    await run("{let a=document.querySelector('#matrixAmount');a.value="+i+";a.dispatchEvent(new Event('input'));}");
    assert.equal(await run("document.querySelector('.pad').classList.contains('vectorPad')"),i>=3);
  }
  await run("clickText('Freak Control')");
  assert.equal(await run("document.querySelector('#matrixPanel').classList.contains('visualMode')"),true);

  await run("document.querySelector('#preset').click();clickText('M1');for(const k of ['aH','aT','aM','res','cutoff']){const c=document.querySelector('[data-param='+k+']');c.value=60;c.dispatchEvent(new Event('input'));}document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).macros[0].slots.length"),4);
  assert.equal(await run("document.querySelector('#screenValue').textContent"),"4 controls assigned");
  await run("document.querySelector('[data-param=aH]').parentElement.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).macros[0].slots.length"),3);
  await run("clickText('M1')");
  for(let i=0;i<4;i++){
    await run("document.querySelectorAll('#ampPanel .ledLabels button')["+i+"].click();document.querySelector('#save').click()");
    assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).voiceMode"),i);
  }

  await run("document.querySelector('#preset').click();document.querySelector('.matrix button[data-row=\"2\"][data-col=\"3\"]').click()");
  for(const width of [1560,1800]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    const geometry=await run(`(()=>{
      const dials=[...document.querySelectorAll('.dial')].filter(e=>e.getBoundingClientRect().width);
      return dials.map(e=>{const r=e.getBoundingClientRect(),p=e.closest('section').getBoundingClientRect();return {w:r.width,h:r.height,inside:r.left>=p.left&&r.right<=p.right&&r.top>=p.top&&r.bottom<=p.bottom};});
    })()`);
    assert.ok(geometry.length>40);
    for(const r of geometry){assert.equal(r.w,38);assert.equal(r.h,42);assert.ok(r.inside,'Knob overflows section at '+width);}
    assert.equal(await run("document.querySelector('[data-param=drive]').closest('.knob').getBoundingClientRect().height>0"),true);
  }
  // Any effect slot can become a synced delay, retaining its slot-specific setting.
  for(let slot=0;slot<3;slot++){
    await run(`{const s=document.querySelector('#fx section[data-slot="${slot}"]');const k=s.querySelector('.effectType input');k.value=6;k.dispatchEvent(new Event('change'));document.querySelector('#fx section[data-slot="${slot}"] .fxTiming button:last-child').click();document.querySelector('#save').click();}`);
    assert.equal(await run(`JSON.parse(localStorage.getItem('silt49.patch')).fxSlotSync[${slot}]`),true);
  }
  await run("document.querySelector('#preset').click();clickText('Freak Control');{const a=document.querySelector('#matrixAmount');a.value=3;a.dispatchEvent(new Event('input'));}");
  const touchBox=await run("document.querySelector('.pad').getBoundingClientRect().toJSON()");
  const touches=[{x:touchBox.x+20,y:touchBox.y+25,id:1,radiusX:12,radiusY:12,force:.8},{x:touchBox.right-20,y:touchBox.bottom-25,id:2,radiusX:12,radiusY:12,force:.8}];
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches});
  assert.equal(await run("document.querySelectorAll('.touchPoint').length"),2);
  assert.equal(await run("document.querySelector('#screenDetail').textContent.includes('Z 80%')"),true);
  await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touches.map(t=>({...t,x:t.x+1,force:.2,radiusX:2,radiusY:2}))});
  assert.equal(await run("document.querySelector('#screenDetail').textContent.includes('Z 20%')"),true);
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await run("document.querySelectorAll('.touchPoint').length"),0);
  await run("clickText('Return');clickText('Matrix');document.querySelector('#preset').click();document.querySelector('.matrix button[data-row=\"2\"][data-col=\"3\"]').click()");

  // The preset encoder recalls local slots without reintroducing a top header.
  assert.equal(await run("document.querySelector('header')===null"),true);
  assert.equal(await run("['imp','exp','presetDial'].every(id=>document.getElementById(id).closest('#console'))"),true);
  const bankRecall=await run(`(()=>{
    const choose=n=>{const e=document.querySelector('#presetDial');e.value=n;e.dispatchEvent(new Event('change'));};
    const set=v=>{const e=document.querySelector('[data-param=cutoff]');e.value=v;e.dispatchEvent(new Event('input'));document.querySelector('#save').click();};
    document.querySelector('#preset').click();set(31);choose(2);set(72);
    choose(1);document.querySelector('#save').click();const a=JSON.parse(localStorage.getItem('silt49.patch')).v.cutoff;
    choose(2);document.querySelector('#save').click();const b=JSON.parse(localStorage.getItem('silt49.patch')).v.cutoff;
    choose(0);document.querySelector('#save').click();const c=JSON.parse(localStorage.getItem('silt49.patch')).v.cutoff;
    return [a,b,c];
  })()`);
  assert.deepEqual(bankRecall,[.31,.72,1]);
  await run("document.querySelector('#preset').click();document.querySelector('.matrix button[data-row=\"2\"][data-col=\"3\"]').click()");
  const matrixFit=await run(`(()=>{const p=document.querySelector('#matrixPanel').getBoundingClientRect();return [...document.querySelectorAll('.pageLabel,.pageAssign,.matrix .colhead')].every(e=>{const r=e.getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom&&r.left>=p.left&&r.right<=p.right;});})()`);
  assert.ok(matrixFit,'Matrix page controls must remain inside panel');
  if (process.env.SILT_SCREENSHOT) {
    let data = await call("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
    });
    fs.writeFileSync(
      process.env.SILT_SCREENSHOT,
      Buffer.from(data.data, "base64"),
    );
  }
  if(process.env.SILT_SCREENSHOT){
    await run("clickText('Freak Control')");
    const xyShot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
    fs.writeFileSync(process.env.SILT_SCREENSHOT.replace(".png","-xy.png"),Buffer.from(xyShot.data,"base64"));
    console.log(await run("JSON.stringify({matrixBottom:document.querySelector('#matrixPanel').getBoundingClientRect().bottom,lastControl:document.querySelector('#matrixPanel .macroButtons').getBoundingClientRect().bottom})"));
  }
  assert.deepEqual(errors, []);
  console.log(
    "Chrome passed: worklet + WASM, audible-level key input, Assign 2, XY latch, patch save/load, panic, hardware layout, filter and cycle toggles, LFO selection.",
  );
} finally {
  clearTimeout(timer);
  browser.kill();
  server.kill();
}












