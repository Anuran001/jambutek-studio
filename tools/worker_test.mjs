/* Checks for the room server's guards, run with:  node tools/worker_test.mjs
   It loads server/worker.js with stand-ins for Cloudflare's pieces (no network, no wrangler needed) and checks that
   - the test room and the creator are hidden on the public site but open while developing locally,
   - a room socket opened from another website is refused, and the site's own page (or localhost) is let in,
   - one connection cannot send more than its allowance a second,
   - a flood of new names cannot flood the Discord channel.
   It cannot check real sockets or real rooms: for those use `npx wrangler dev` and two browser tabs (see CLAUDE.md). */
import assert from 'node:assert/strict';
import { originOk, devPageAllowed, underLimit, Room } from '../server/worker.js';
import worker from '../server/worker.js';

let n = 0; const ok = (name) => console.log('ok', ++n, name);

// --- origin check
assert.equal(originOk(null, 'jam.example.dev'), true);                       ok('no Origin header (script or test client) is let through');
assert.equal(originOk('https://jam.example.dev', 'jam.example.dev'), true);  ok('the site\'s own page may join');
assert.equal(originOk('http://localhost:8799', 'jam.example.dev'), true);    ok('a local page may join while developing');
assert.equal(originOk('https://evil.example', 'jam.example.dev'), false);    ok('another website is refused');
assert.equal(originOk('null', 'jam.example.dev'), false);                    ok('an opaque origin is refused');
assert.equal(originOk('not a url', 'jam.example.dev'), false);               ok('a garbled Origin is refused');

// --- dev pages
assert.equal(devPageAllowed(new URL('https://jam.example.dev/test'), {}), false);                       ok('dev pages hidden on the public site');
assert.equal(devPageAllowed(new URL('http://localhost:8799/test'), {}), true);                          ok('dev pages open on localhost');
assert.equal(devPageAllowed(new URL('https://pre.example.dev/test'), { DEV_PAGES: '1' }), true);        ok('dev pages open when DEV_PAGES=1 is set');

// --- rate allowance
{ const b = { at: 0, n: 0 }; let pass = 0; for (let i = 0; i < 1000; i++) if (underLimit(b, 100)) pass++;
  assert.equal(pass, 300); ok('300 messages pass in one second, the rest are dropped');
  assert.equal(underLimit(b, 1200), true); ok('the allowance resets after a second'); }

// --- routing through the Worker's front door
const calls = [];
const env = {
  ASSETS: { fetch: async (r) => { calls.push('asset:' + new URL(r.url).pathname); return new Response('asset'); } },
  ROOMS: { idFromName: (c) => c, get: (id) => ({ fetch: async () => { calls.push('room:' + id); return new Response('room'); } }) }
};
{ const r = await worker.fetch(new Request('https://jam.example.dev/test'), env); assert.equal(r.status, 404); ok('/test is 404 on the public site'); }
{ const r = await worker.fetch(new Request('https://jam.example.dev/creator.html'), env); assert.equal(r.status, 404); ok('/creator.html is 404 on the public site'); }
{ const r = await worker.fetch(new Request('http://localhost:8799/test'), env); assert.equal(r.status, 200); ok('/test is served on localhost'); }
{ const r = await worker.fetch(new Request('https://jam.example.dev/'), env); assert.equal(r.status, 200); ok('the main page is untouched'); }
{ const r = await worker.fetch(new Request('https://jam.example.dev/ws/ABCD', { headers: { Origin: 'https://evil.example' } }), env); assert.equal(r.status, 403); ok('a socket from another website gets 403'); }
{ const before = calls.length; const r = await worker.fetch(new Request('https://jam.example.dev/ws/ABCD', { headers: { Origin: 'https://jam.example.dev' } }), env);
  assert.equal(r.status, 200); assert.equal(calls.length, before + 1); ok('a socket from the site\'s own page reaches the room'); }
{ const r = await worker.fetch(new Request('https://jam.example.dev/mp-ping'), env); assert.equal((await r.json()).ok, true); ok('/mp-ping still answers'); }

// --- Discord notice cap
{ let posted = 0; const realFetch = globalThis.fetch; globalThis.fetch = async () => { posted++; return new Response('{}'); };
  const ctx = { blockConcurrencyWhile: (f) => f(), storage: { list: async () => new Map() }, getWebSockets: () => [], waitUntil: (p) => p };
  const room = new Room(ctx, { DISCORD_WEBHOOK: 'https://discord.example/hook' });
  for (let i = 0; i < 40; i++) room.tell('Name' + i, new URL('https://jam.example.dev/ws/ABCD'), 1);
  globalThis.fetch = realFetch;
  assert.equal(posted, 10); ok('40 different names produce at most 10 Discord notices'); }

console.log('\nall', n, 'checks passed');
