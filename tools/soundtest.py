#!/usr/bin/env python3
"""Interaction and sound regression test: the room must still respond to the same input in the same way.

    python3 tools/soundtest.py             compare against tools/sound_golden.json (exit 1 on any difference or error)
    python3 tools/soundtest.py --update    write a new golden file (only when a change in behaviour is INTENDED)
    python3 tools/soundtest.py --old FILE  test an older built page (roomState is patched in)

Four things, all deterministic (random numbers are seeded, the sound is rendered offline or counted, nothing is heard):
  voices  every drum voice, tone and a few settings rendered offline: peak, loudness, length, pitch (zero crossings) and loudness in 16 slices
  pads    each drum pad hit by hand: which audio sources start, of what kind and at what pitch
  keys    each keyboard machine pressed on three notes: the same
  knobs   every control in the room moved to four positions: which of the 30-odd machines' saved settings change, and to what
It also fails on a script error or console error. It cannot judge how anything SOUNDS, only that the same things are made, in the same shape.
Needs Playwright with Chromium."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _page import ROOT, ARGS, page_for, cleanup

GOLDEN = os.path.join(ROOT, 'tools', 'sound_golden.json')

SEED = """(() => {                                   // same 'random' numbers every run, and a log of every sound source that is started
  let a = 12345; Math.random = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.__seed = function (n) { a = n; };      // lets a test start the 'random' numbers from the same place before each render
  window.__log = [];
  const render = window.OfflineAudioContext && OfflineAudioContext.prototype.startRendering;      // what each offline render produced: pitch (zero crossings) and loudness over time (16 slices)
  if (render) OfflineAudioContext.prototype.startRendering = function () {
    return render.apply(this, arguments).then((buf) => {
      const d = buf.getChannelData(0), n = d.length, sl = [], N = 16; let zc = 0;
      for (let k = 1; k < n; k++) if ((d[k - 1] < 0) !== (d[k] < 0)) zc++;
      for (let i = 0; i < N; i++) { let q = 0; const a = Math.floor(n * i / N), b = Math.floor(n * (i + 1) / N); for (let k = a; k < b; k++) q += d[k] * d[k]; sl.push(Math.round(Math.sqrt(q / (b - a)) * 10000) / 10000); }
      window.__sig = { zc: zc, slices: sl }; return buf;
    });
  };
  const S = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype, start = S && S.start;
  if (S) S.start = function () {
    try { const f = this.frequency ? Math.round(this.frequency.value * 100) / 100 : null;
      window.__log.push(this.constructor.name + (this.type ? ':' + this.type : '') + (f !== null ? '@' + f : '') + (this.buffer ? '#' + this.buffer.length : '')); } catch (e) {}
    return start.apply(this, arguments);
  };
})()"""

HELP = """const S = window.__studio;
  const sum = (log) => { const c = {}; log.forEach((k) => { c[k] = (c[k] || 0) + 1; }); return Object.keys(c).sort().map((k) => k + 'x' + c[k]).join(' '); };
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const safe = (f) => { try { f(); return null; } catch (e) { return 'ERR ' + String(e).slice(0, 80); } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));"""

VOICES = "async () => {" + HELP + """
  window.__seed(7); S.unlock(); await wait(800); const out = {};
  const sets = [{ tune: 0.5, decay: 0.5, ctrl: 0.5 }, { tune: 0.2, decay: 0.8, ctrl: 0.9 }];
  for (let i = 0; i < 11; i++) for (const tone of ['808', '909', '606', 'JAMBU']) for (let s = 0; s < sets.length; s++) {
    window.__seed(1000 + i * 10 + s); let r; window.__sig = null; try { r = await S.renderVoice(i, tone, sets[s]); r.sig = window.__sig; } catch (e) { r = { err: String(e).slice(0, 80) }; }
    out[i + '/' + tone + '/' + s] = r;
  }
  return out; }"""

PADKEYS = "async () => {" + HELP + """
  window.__seed(7); S.unlock(); await wait(500); const pads = {}, keys = {};
  for (let i = 0; i < 11; i++) { window.__log.length = 0; const e = safe(() => S.hit(i, 0.9)); await wait(20); pads[i] = (e || '') + sum(window.__log); }
  const KEYS = { sh: ['shKeyDown', 'shKeyUp'], am: ['amKeyDown', 'amKeyUp'], tp: ['tpKeyDown', 'tpKeyUp'], bs: ['bsKeyDown', 'bsKeyUp'], mf: ['mfKeyDown', 'mfKeyUp'] };
  for (const k of Object.keys(KEYS)) for (const n of [48, 60, 72]) {
    window.__log.length = 0; const e = safe(() => S[KEYS[k][0]](n, 0.8)); await wait(20);
    keys[k + n] = (e || '') + sum(window.__log); safe(() => S[KEYS[k][1]](n));
  }
  return { pads, keys }; }"""

KNOBS = "async ([a, b]) => {" + HELP + """
  const out = {}; window.__prev = window.__prev || S.roomState();
  for (let i = a; i < b && i < S.CTLIST.length; i++) {
    const c = S.CTLIST[i], res = [];
    if (c.endless || (c.kind !== 'knob' && c.kind !== 'fader')) { out[i + ':' + c.id] = c.endless ? 'endless' : 'not a knob (' + c.kind + ')'; continue; }      // only what a player can turn
    for (const v of [0, 0.3, 0.75, 1]) {
      const e = safe(() => S.setCtl(c, v)); let cur = window.__prev;
      try { cur = S.roomState(); } catch (er) { res.push('ERR state'); }
      const ch = Object.keys(cur).filter((k) => cur[k] !== window.__prev[k]).sort().map((k) => k.replace('jambutek-studio-', '') + '=' + hash(cur[k]));
      res.push((e || '') + (ch.length ? ch.join(',') : '-')); window.__prev = cur;
    }
    out[i + ':' + (c.dev || '') + ':' + c.id] = res.join(' | ');
  }
  return out; }"""

def close(a, b):
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(close(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(close(a[k], b[k]) for k in a)
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) <= 2e-3 + 1e-3 * abs(a)      # offline audio may differ in the last digits between Chromium builds
    return a == b

async def main():
    update = '--update' in sys.argv
    old = sys.argv[sys.argv.index('--old') + 1] if '--old' in sys.argv else None
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None      # e.g. --only voices (quick check of one stage)
    page = page_for(old); errs = []
    async def fresh(p):
        # every stage gets its own page: one page doing all of it runs out of memory and the tab crashes
        b = await p.chromium.launch(args=ARGS)
        pg = await b.new_page(viewport={'width': 1280, 'height': 720}); pg.set_default_timeout(280000)
        await pg.add_init_script(SEED)
        pg.on('pageerror', lambda e: errs.append('page: ' + str(e)[:200]))
        pg.on('console', lambda m: errs.append('console: ' + m.text[:200]) if m.type == 'error' else None)
        await pg.goto('file://' + page); await pg.wait_for_timeout(4500)
        return b, pg
    got = {}
    async with async_playwright() as p:
        b, pg = await fresh(p); got['voices'] = await pg.evaluate(VOICES); await b.close()
        if only != 'voices':
            b, pg = await fresh(p); pk = await pg.evaluate(PADKEYS); got['pads'], got['keys'] = pk['pads'], pk['keys']; await b.close()
            b, pg = await fresh(p); await pg.evaluate('() => { window.__seed(7); window.__studio.unlock(); }'); await pg.wait_for_timeout(500)
            n = await pg.evaluate('() => window.__studio.CTLIST.length'); got['knobs'] = {}
            for a in range(0, n, 25): got['knobs'].update(await pg.evaluate(KNOBS, [a, a + 25]))      # in chunks: one very long page call crashes the tab
            await b.close()
    errs = sorted(set(errs))
    for e in errs: print('FAIL', e)
    print('ran:', ', '.join('%d %s' % (len(got[k]), k) for k in got))
    if update:
        if errs: print('not writing the golden file: errors'); return 1
        if only: merged = json.load(open(GOLDEN, encoding='utf-8')); merged.update(got); got = merged      # --update --only voices replaces just that section
        json.dump(got, open(GOLDEN, 'w', encoding='utf-8'), indent=1, sort_keys=True); print('golden written:', GOLDEN); return 0
    gold = json.load(open(GOLDEN, encoding='utf-8')); bad = len(errs)
    for sec in got:
        a, g = got[sec], gold[sec]
        diff = [k for k in sorted(set(a) | set(g)) if not close(a.get(k), g.get(k))]
        if diff:
            bad += 1; print('FAIL', sec, '-', len(diff), 'differ:', '; '.join(diff[:8]) + (' ...' if len(diff) > 8 else ''))
            k = diff[0]; print('     first:', k, '\n       now :', str(a.get(k))[:200], '\n       gold:', str(g.get(k))[:200])
        else: print('ok  ', sec, '-', len(a), 'entries identical to golden')
    print('sound test:', 'PASSED' if not bad else 'FAILED')
    return 1 if bad else 0

def run():
    try: return asyncio.run(main())
    finally: cleanup()
if __name__ == '__main__':
    sys.exit(run())
