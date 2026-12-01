/* Jambutek Studio: serves the page, and runs one tiny live server per room.
   A room is a Durable Object named by its code. It relays where everyone is, what they play and
   every knob they turn, keeps the latest state of each machine for people who arrive later,
   and wipes itself when everyone leaves. */
const MAX_PLAYERS = 6;
const MAX_GUESTS = 6;            // once the six places are taken, six more people can come in as guests: they walk, sit, chat, emote and place stickers, and touch nothing else
const GUESTCOLOR = '#C4C6CE';
const GUESTKEYS = { 'jambutek-studio-stickers-v1': 1 };   // the only shared state a guest may change
const MAX_WATCHERS = 24;        // spectators: they see and hear the room, are not in it, and do not count towards the six
const SKINS = 12;                 // one of each look per room (the twelve in the menu's grid)
const SKINMAX = 64;               // looks beyond the twelve are custom ones, reached by a code
const STALE = 150 * 1000;        // a connection that has said nothing for this long is dead (a phone that locked, a laptop that slept): its player is taken out of the room
const COLORS = ['#FF2A6A', '#30A8F0', '#90F0A8', '#F5D547', '#B05AFF', '#FF8A3A'];
const MAX_MSGS_PER_SEC = 300;    // one connection may send this many messages a second; more are dropped (a knob drag or a held key is far below it)
const MAX_EVENT_CHARS = 20000;   // a one-off event (a note, a knob move) is tiny; anything bigger is not from the page
const TELL_PER_WINDOW = 10;      // at most this many Discord notices per room in TELL_WINDOW
const TELL_WINDOW = 10 * 60 * 1000;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)(:\d+)?$/i;
const DEV_PAGE = /^\/(test|creator)(\.html|\/.*)?$/;   // the test room and the character creator: development only

/* A browser tells us which site opened the socket. Only this site's own page (or a local one while developing) may join a room, so another
   website cannot make a visitor's browser open rooms on this server. Clients that send no Origin (scripts, tests) are let through. */
export function originOk(origin, host) {
  if (!origin) return true;
  try { const h = new URL(origin).host; return h === host || LOCAL_HOST.test(h); } catch (e) { return false; }
}
/* The test room and creator are not for the public site: hidden unless the page is opened from this computer (wrangler dev)
   or the Worker has a variable DEV_PAGES set to 1 (for a private preview). */
export function devPageAllowed(url, env) {
  return LOCAL_HOST.test(url.host) || !!(env && env.DEV_PAGES === '1');
}
/* A fixed one-second window per connection. Returns false when the connection is over its allowance. */
export function underLimit(b, now) {
  if (now - b.at >= 1000) { b.at = now; b.n = 0; }
  return ++b.n <= MAX_MSGS_PER_SEC;
}

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.heard = new Map(); // connection -> when it last said anything (kept in memory only; after a sleep everyone starts fresh)
    this.told = {};         // name -> when Discord was last told about them, so reconnects don't spam
    this.toldLog = [];      // when Discord was last told about anyone in this room, to cap the total
    this.rate = new Map();  // connection -> its one-second message count (memory only)
    this.world = {};        // shared room state, key -> value (one machine or one drum pattern per key)
    ctx.blockConcurrencyWhile(async () => {
      const all = await ctx.storage.list({ prefix: 'w:' });
      for (const [k, v] of all) this.world[k.slice(2)] = v;
    });
  }
  everyone(except) {                                 // every open connection: players and spectators
    return this.ctx.getWebSockets().map((ws) => {
      try { return { ws, a: ws.deserializeAttachment() }; } catch (e) { return null; }
    }).filter((p) => p && p.a && !p.a.gone && p.ws !== except);
  }
  players(except) { return this.everyone(except).filter((p) => !p.a.spec); }           // everyone with a body in the room: the six and the guests
  seated(except) { return this.players(except).filter((p) => !p.a.guest); }            // the six who can play
  watchers(except) { return this.everyone(except).filter((p) => p.a.spec); }
  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const p of this.everyone(except)) { try { p.ws.send(s); } catch (e) {} }
  }
  async sweep(cid) {                                 // take out the dead: connections long silent, and any earlier connection from the same browser tab (it has come back)
    const now = Date.now(); let back = false;
    for (const p of this.everyone()) {
      const h = this.heard.get(p.ws);
      if (h === undefined) this.heard.set(p.ws, now);
      const same = cid && p.a.cid === cid;
      if (same || (h !== undefined && now - h > STALE)) {
        if (same && !p.a.spec) back = true;
        await this.leave(p.ws, same);
        try { p.ws.close(same ? 4002 : 4003, same ? 'replaced' : 'silent'); } catch (e) {}
        this.heard.delete(p.ws);
      }
    }
    return back;
  }
  async fetch(req) {
    if (new URL(req.url).pathname.startsWith('/room/')) {    // which looks are already being worn here
      const ps = this.players();
      return Response.json({ n: ps.filter((p) => !p.a.guest).length, guests: ps.filter((p) => p.a.guest).length, taken: ps.map((p) => p.a.skin || 0), watching: this.watchers().length }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const url = new URL(req.url);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const cid = (url.searchParams.get('cid') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
    const back = await this.sweep(cid);              // their own earlier self, if it is still standing here, goes first
    const others = this.players();
    if (url.searchParams.get('spec') === '1') {              // a spectator: gets everything the players send, sends nothing, takes no seat
      const w = this.watchers();
      if (w.length >= MAX_WATCHERS) { server.accept(); server.send(JSON.stringify({ t: 'full', spec: 1 })); server.close(4001, 'Room full'); return new Response(null, { status: 101, webSocket: client }); }
      this.ctx.acceptWebSocket(server); this.heard.set(server, Date.now());
      server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), spec: 1, cid });
      server.send(JSON.stringify({
        t: 'welcome', spec: 1, max: MAX_PLAYERS, now: Date.now(), watching: w.length + 1,
        players: others.map((p) => ({ id: p.a.id, name: p.a.name, color: p.a.color, skin: p.a.skin || 0, s: p.a.s, guest: p.a.guest ? 1 : 0 })),
        world: this.world,
      }));
      this.broadcast({ t: 'watch', n: w.length + 1 }, server);
      return new Response(null, { status: 101, webSocket: client });
    }
    const six = others.filter((p) => !p.a.guest), guest = six.length >= MAX_PLAYERS ? 1 : 0;
    if (guest && others.length - six.length >= MAX_GUESTS) {
      server.accept();
      server.send(JSON.stringify({ t: 'full' }));
      server.close(4001, 'Room full');
      return new Response(null, { status: 101, webSocket: client });
    }
    if (!others.length && !back) { this.world = {}; await this.ctx.storage.deleteAll(); }      // first one in: a fresh room (unless it is the only player coming back after a dropped connection)
    const name = (url.searchParams.get('name') || 'Guest').replace(/[<>]/g, '').trim().slice(0, 16) || 'Guest';
    const takenSkins = others.map((p) => p.a.skin || 0);
    let skin = Math.max(0, Math.min(SKINMAX - 1, parseInt(url.searchParams.get('skin') || '0', 10) || 0));
    if (takenSkins.includes(skin)) { for (let i = 0; i < SKINS; i++) if (!takenSkins.includes(i)) { skin = i; break; } }
    const used = six.map((p) => p.a.color);
    const color = guest ? GUESTCOLOR : (COLORS.find((c) => !used.includes(c)) || COLORS[0]);
    const id = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server); this.heard.set(server, Date.now());
    server.serializeAttachment({ id, name, color, skin, s: null, guest, at: Date.now(), cid });
    server.send(JSON.stringify({
      t: 'welcome', id, color, skin, guest, max: MAX_PLAYERS, now: Date.now(), watching: this.watchers().length,
      players: others.map((p) => ({ id: p.a.id, name: p.a.name, color: p.a.color, skin: p.a.skin || 0, s: p.a.s, guest: p.a.guest ? 1 : 0 })),
      world: this.world,
    }));
    this.broadcast({ t: 'join', id, name, color, skin, guest }, server);
    if (url.searchParams.get('me') !== '1') this.tell(name, url, others.length + 1);
    return new Response(null, { status: 101, webSocket: client });
  }
  tell(name, url, n) {                              // a Discord message when someone comes in. Does nothing unless the DISCORD_WEBHOOK secret is set
    const hook = this.env && this.env.DISCORD_WEBHOOK;
    if (!hook || !/^https?:\/\//.test(hook)) return;
    const now = Date.now(), key = name.toLowerCase();
    if (this.told[key] && now - this.told[key] < 5 * 60 * 1000) return;
    this.toldLog = this.toldLog.filter((t) => now - t < TELL_WINDOW);
    if (this.toldLog.length >= TELL_PER_WINDOW) return;      // a flood of new names cannot flood the Discord channel
    this.toldLog.push(now);
    this.told[key] = now;
    const code = url.pathname.slice(4).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const clean = name.replace(/[@`*_~|\\]/g, '');
    const content = '\uD83C\uDFB9 **' + clean + '** joined Jambutek Studio room **' + code + '** (' + n + (n === 1 ? ' player' : ' players') + ' now)\n' + url.protocol.replace('ws', 'http') + '//' + url.host + '/';
    this.ctx.waitUntil(fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }) }).catch(() => {}));
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 200000) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment(); if (!a || a.gone) return;
    const nowMs = Date.now(); this.heard.set(ws, nowMs);
    let bucket = this.rate.get(ws); if (!bucket) { bucket = { at: nowMs, n: 0 }; this.rate.set(ws, bucket); }
    if (m.t !== 'ping' && !underLimit(bucket, nowMs)) return;      // over its allowance: dropped, the connection stays
    if (a.spec && m.t !== 'ping') return;                // spectators only keep time with the room
    switch (m.t) {
      case 's':                                   // where a player is and where they're looking
        if (!Array.isArray(m.s)) return;
        a.s = m.s.slice(0, 10); ws.serializeAttachment(a);
        this.broadcast({ t: 's', id: a.id, s: a.s }, ws);
        return;
      case 'chat': {
        if (typeof m.text !== 'string') return;
        const text = m.text.replace(/[<>]/g, '').trim().slice(0, 160);
        if (text) this.broadcast({ t: 'chat', id: a.id, name: a.name, color: a.color, text });
        return;
      }
      case 'set':                                 // the latest state of one machine, one pattern, or the transport
        if (a.guest && !GUESTKEYS[m.k]) return;   // a guest changes nothing but the stickers
        if (typeof m.k !== 'string' || m.k.length > 40 || Object.keys(this.world).length > 80) return;
        this.world[m.k] = m.v;
        this.ctx.storage.put('w:' + m.k, m.v);
        this.broadcast({ t: 'set', k: m.k, v: m.v, id: a.id, now: Date.now() }, ws);
        return;
      case 'ev':                                  // one-off things others should hear or see: a knob moving, a note, a pad
        if (raw.length > MAX_EVENT_CHARS) return;
        if (a.guest && !(Array.isArray(m.e) && m.e[0] === 'p')) return;      // from a guest, only a ping
        this.broadcast({ t: 'ev', id: a.id, e: m.e }, ws);
        return;
      case 'ping':                                // also how clients agree on one clock
        try { ws.send(JSON.stringify({ t: 'pong', at: m.at, now: Date.now() })); } catch (e) {}
        await this.sweep();                       // every ping from the living is a chance to clear out the dead
        return;
    }
  }
  async webSocketClose(ws, code) { await this.leave(ws); try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch (e) {} }
  async webSocketError(ws) { await this.leave(ws); }
  async leave(ws, replaced) {                       // replaced: the same person is coming straight back in, so their place and the room are kept for them
    let a; try { a = ws.deserializeAttachment(); } catch (e) {}
    if (!a || a.gone) return;
    this.rate.delete(ws);
    a.gone = true; try { ws.serializeAttachment(a); } catch (e) {}
    if (a.spec) { this.broadcast({ t: 'watch', n: this.watchers(ws).length }, ws); return; }
    this.broadcast({ t: 'leave', id: a.id, name: a.name, back: replaced ? 1 : 0 }, ws);
    if (replaced) return;
    if (!a.guest) {                                 // one of the six left: whoever has waited longest as a guest takes the place
      const g = this.players(ws).filter((p) => p.a.guest).sort((x, y) => (x.a.at || 0) - (y.a.at || 0))[0];
      if (g && this.seated(ws).length < MAX_PLAYERS) {
        const used = this.seated(ws).map((p) => p.a.color);
        g.a.guest = 0; g.a.color = COLORS.find((c) => !used.includes(c)) || COLORS[0];
        try { g.ws.serializeAttachment(g.a); } catch (e) {}
        this.broadcast({ t: 'role', id: g.a.id, guest: 0, color: g.a.color });
      }
    }
    if (!this.players(ws).length) { this.world = {}; await this.ctx.storage.deleteAll(); }   // last one out: the room resets
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (DEV_PAGE.test(url.pathname) && !devPageAllowed(url, env)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    if (url.pathname === '/mp-ping') return Response.json({ ok: true, max: MAX_PLAYERS, v: 1 });
    if (url.pathname.startsWith('/room/')) {
      const code = url.pathname.slice(6).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (code.length < 4) return Response.json({ n: 0, taken: [] });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    if (url.pathname.startsWith('/ws/')) {
      if (!originOk(req.headers.get('Origin'), url.host)) return new Response('Forbidden', { status: 403 });
      const code = url.pathname.slice(4).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (code.length < 4) return new Response('Bad room code', { status: 400 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};
