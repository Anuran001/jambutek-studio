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
  await sleep(220);
  assert.ok((await run("document.querySelector('#meter').value")) > 0);
  await call("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "a",
    code: "KeyA",
  });
  await run(
    "window.clickText=t=>[...document.querySelectorAll('button')].find(b=>b.textContent===t).click();clickText('Assign 2');let a=document.querySelector('[data-param=density]');a.value=64;a.dispatchEvent(new Event('input'));document.querySelector('#save').click()",
  );
  assert.equal(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).assign[1]"),
    "density",
  );
  await run(
    "clickText('Performance');clickText('Return');document.querySelector('#save').click()",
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
  assert.ok(await run("document.documentElement.scrollWidth<=392"));
  assert.deepEqual(errors, []);
  await call("Emulation.setDeviceMetricsOverride", {
    width: 1512,
    height: 890,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await run(
    "clickText('Matrix');const cell=[...document.querySelectorAll('.matrix button')].find(e=>e.ariaLabel==='LFO 1 to Assign 2');cell.click();let depth=[...document.querySelectorAll('#matrixPanel input')].find(e=>e.parentNode.textContent.startsWith('Depth'));depth.value=-44;depth.dispatchEvent(new Event('input'));document.querySelector('#save').click()",
  );
  assert.equal(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).routes['2,5']"),
    -0.44,
  );
  await run(
    "const cards=[...document.querySelectorAll('#fx section')];cards[0].querySelector('.handle').dispatchEvent(new DragEvent('dragstart'));cards[2].dispatchEvent(new DragEvent('drop',{cancelable:true}));document.querySelector('#save').click()",
  );
  assert.deepEqual(
    await run("JSON.parse(localStorage.getItem('silt49.patch')).order"),
    [1, 2, 0, 3],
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
  await run(
    "document.querySelector('#preset').click()",
  );
  const box=await run("let knob=document.querySelector('[data-param=aT]');knob.scrollIntoView({block:'center'});let rect=knob.getBoundingClientRect();({x:rect.x+rect.width/2,y:rect.y+rect.height/2,value:+knob.value})");
  await run("window.ev=[];for(let t of ['pointerdown','pointermove','pointerup','lostpointercapture','gotpointercapture','input'])window.addEventListener(t,e=>ev.push([t,e.target.outerHTML?.slice(0,80),e.clientY,e.pointerId,e.target.hasPointerCapture?.(e.pointerId)]),true)");await call("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",buttons:1,clickCount:1,x:box.x,y:box.y});
  await call("Input.dispatchMouseEvent",{type:"mouseMoved",buttons:1,x:box.x,y:box.y-30});
  await call("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",x:box.x,y:box.y-30});
  console.log(errors,await run("knob.isConnected"),await run("ev"),box,await run("knob.value"),await run("document.elementFromPoint("+box.x+","+box.y+")?.outerHTML"));assert.ok(await run("Number(knob.value)")>box.value);
  await run("clickText('Add control');let t=document.querySelector('[data-param=aT]');t.value=60;t.dispatchEvent(new Event('input'));document.querySelector('#save').click()");
  assert.equal(await run("JSON.parse(localStorage.getItem('silt49.patch')).macros[0].slots[0][0]"),"aT");
  await run("let timing=document.querySelector('[aria-label=\"LFO timing\"]');timing.value=2;timing.dispatchEvent(new Event('change'));");
  assert.match(await run("document.querySelector('[data-param=lfo1]').parentNode.querySelector('output').textContent"),/1\//);
  await run("document.querySelector('#preset').click();window.scrollTo(0,0)");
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
  assert.deepEqual(errors, []);
  console.log(
    "Chrome passed: worklet + WASM, audible-level key input, Assign 2, XY latch, patch save/load, panic, narrow viewport.",
  );
} finally {
  clearTimeout(timer);
  browser.kill();
  server.kill();
}



