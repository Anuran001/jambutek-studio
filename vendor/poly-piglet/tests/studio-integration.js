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
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  session=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await call('Runtime.enable');await call('Page.enable');
  await call('Page.navigate',{url:'http://127.0.0.1:'+port+'/studio-example.html'});
  for(let i=0;i<80&&!(await run("typeof document.querySelector('#enable')?.onclick==='function'"));i++)await sleep(100);
  assert.equal(await run("!!document.querySelector('#enable')"),true,await run("location.href+' '+document.body?.innerText.slice(0,500)"));
  await run("document.querySelector('#enable').click()");
  for(let i=0;i<80&&!(await run('!!window.studioDemo'));i++)await sleep(100);
  assert.equal(await run('!!window.studioDemo'),true,await run("document.querySelector('#status').textContent"));
  assert.equal(await run('studioDemo.context.state'),'running');
  await run("studioDemo.synth.noteOn('a',60,.8)");
  async function levelAbove(threshold){for(let i=0;i<50;i++){if(await run('document.querySelector("#level").value>'+threshold))return;await sleep(50);}assert.fail('Audio did not reach '+threshold);}
  async function quiet(){for(let i=0;i<50;i++){if(await run('document.querySelector("#level").value<.00001'))return;await sleep(50);}assert.fail('Audio did not stop');}
  await levelAbove(.001);
  await run("studioDemo.track.gain.value=0");await sleep(150);await quiet();
  await run("studioDemo.track.gain.value=.7");await levelAbove(.001);
  await run("studioDemo.synth.setParameter('cutoff',.7);studioDemo.synth.setTempo(128)");
  assert.equal(await run('studioDemo.synth.getPatch().bpm'),128);
  assert.equal(await run('studioDemo.synth.getPatch().v.cutoff'),.7);
  await levelAbove(.001);
  const validation=await run(`(()=>{let count=0;for(const f of [()=>studioDemo.synth.setParameter('unknown',.5),()=>studioDemo.synth.setTempo(0),()=>studioDemo.synth.setPatch({version:9}),()=>studioDemo.synth.noteOn('bad',60,2)])try{f();}catch{count++;}return count;})()`);
  assert.equal(validation,4);
  await run("studioDemo.synth.noteOff('a')");await sleep(350);await quiet();
  await run("studioDemo.synth.noteOn('b',60,.8)");await levelAbove(.001);
  await run("const saved=studioDemo.synth.getPatch();saved.v.cutoff=.45;studioDemo.synth.setPatch(saved)");await quiet();
  assert.equal(await run('studioDemo.synth.getPatch().v.cutoff'),.45);
  // Same context, same processor registration, independent per-instance WASM state.
  await run(`(async()=>{window.second=await (await import('./studio-adapter.js')).createPolyPiglet(studioDemo.context);second.connect(studioDemo.track);second.noteOn('second',67,.8);})()`);
  await levelAbove(.001);
  await run('studioDemo.synth.panic();studioDemo.synth.dispose();studioDemo.synth.dispose()');
  assert.equal(await run('studioDemo.context.state'),'running');
  await levelAbove(.001);
  assert.equal(await run("(()=>{try{studioDemo.synth.noteOn('disposed',60);return false;}catch{return true;}})()"),true);
  await run('second.panic()');await quiet();
  await run('second.dispose()');assert.equal(await run('studioDemo.context.state'),'running');
  assert.deepEqual(errors,[]);
  console.log('Studio adapter passed: shared-context routing, host gain, note release, patch round trip/validation, two independent instances, panic and disposal without closing the host context.');
} finally {clearTimeout(timer);browser.kill();server.kill();}
