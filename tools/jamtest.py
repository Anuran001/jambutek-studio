#!/usr/bin/env python3
"""Jam regression test: every jam must still load into the room and leave every machine holding exactly what it held before.

    python3 tools/jamtest.py             compare against tools/jam_golden.json (exit 1 on any difference or error)
    python3 tools/jamtest.py --update    write a new golden file (only when a change to what a jam loads into is INTENDED)
    python3 tools/jamtest.py --old FILE  test an older built page (one that does not expose roomState yet; it is patched in)

For each file in vendor/jams/ (plus the jams built into the page) a fresh page is opened, the jam is loaded through the room's own
loadJam, the room runs for a moment, and then we read back what every machine saved (roomState) and the pattern dump. Those are
reduced to short hashes, per key, and compared with the golden file, so a refactor that changes how a jam loads shows which machine moved.
It also fails on any script error or console error. It cannot hear anything: sound is not compared, only the settings and patterns behind it.
Needs Playwright with Chromium."""
import asyncio, hashlib, json, os, re, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GOLDEN = os.path.join(ROOT, 'tools', 'jam_golden.json')
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']
h = lambda s: hashlib.sha256(s.encode('utf-8')).hexdigest()[:12]

READ = """(J) => {
  const S = window.__studio;
  if (!S || !S.roomState) return { fail: 'page does not expose roomState' };
  const name = J.name || 'jam';
  let ok; try { ok = S.loadJam(J, name); } catch (e) { return { fail: 'loadJam threw: ' + e } }
  return { ok: !!ok };
}"""
STATE = """() => {
  const S = window.__studio, st = S.roomState(), d = S.patternDump();
  delete d.made;
  return { state: st, dump: JSON.stringify(d), bpm: S.M.bpm };
}"""

def page_for(old):
    if not old: return os.path.join(ROOT, 'public', 'index.html')
    t = open(old, encoding='utf-8').read()
    n = len(re.findall(r'window\.__studio\s*=\s*\{', t))
    assert n == 1, 'cannot patch the old page (found %d debug hooks)' % n
    t = re.sub(r'window\.__studio\s*=\s*\{', 'window.__studio = { roomState: roomState,', t, count=1)
    f = os.path.join(ROOT, 'public', '_jamtest_old.html'); open(f, 'w', encoding='utf-8').write(t); return f      # beside the assets so relative files resolve; removed at the end

async def one(p, page, name, J):
    b = await p.chromium.launch(args=ARGS)
    pg = await b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append('page: ' + str(e)[:200]))
    pg.on('console', lambda m: errs.append('console: ' + m.text[:200]) if m.type == 'error' else None)
    await pg.goto('file://' + page); await pg.wait_for_timeout(4500)
    await pg.mouse.click(640, 300); await pg.wait_for_timeout(800)
    r = await pg.evaluate(READ, J)
    if r.get('fail'): await b.close(); return {'error': r['fail']}
    await pg.wait_for_timeout(2500)                      # the room runs with the jam loaded: every machine's update code gets frames
    s = await pg.evaluate(STATE)
    await b.close()
    return {'ok': r['ok'], 'errs': sorted(set(errs)), 'bpm': s['bpm'], 'keys': {k: h(v) for k, v in sorted(s['state'].items())}, 'dump': h(s['dump'])}

async def main():
    update = '--update' in sys.argv
    old = sys.argv[sys.argv.index('--old') + 1] if '--old' in sys.argv else None
    page = page_for(old)
    jams = []
    jd = os.path.join(ROOT, 'vendor', 'jams')
    for f in sorted(os.listdir(jd)):
        if f.endswith('.json'): jams.append((f[:-5], json.load(open(os.path.join(jd, f), encoding='utf-8'))))
    got, bad = {}, 0
    async with async_playwright() as p:
        for name, J in jams:
            r = await one(p, page, name, J); got[name] = r
            msg = r.get('error') or ('loaded' if r['ok'] else 'loadJam returned false')
            if r.get('errs'): msg += ' · errors: ' + '; '.join(r['errs'])
            if r.get('error') or not r['ok'] or r.get('errs'): bad += 1
            print(('FAIL ' if (r.get('error') or not r['ok'] or r.get('errs')) else 'ok   ') + name + ' - ' + msg + ('' if r.get('error') else ' (%d machine settings, bpm %s)' % (len(r['keys']), r['bpm'])))
    strip = {n: {k: v for k, v in r.items() if k in ('keys', 'dump', 'bpm')} for n, r in got.items() if 'keys' in r}
    if update:
        if bad: print('not writing the golden file: some jams failed'); return 1
        json.dump(strip, open(GOLDEN, 'w', encoding='utf-8'), indent=1, sort_keys=True); print('golden written:', GOLDEN); return 0
    gold = json.load(open(GOLDEN, encoding='utf-8'))
    for name in sorted(set(gold) | set(strip)):
        a, b = gold.get(name), strip.get(name)
        if a is None or b is None: print('FAIL', name, '- not in both golden and this run'); bad += 1; continue
        diff = [k for k in sorted(set(a['keys']) | set(b['keys'])) if a['keys'].get(k) != b['keys'].get(k)]
        if a['dump'] != b['dump']: diff.append('(pattern dump)')
        if a['bpm'] != b['bpm']: diff.append('(bpm %s -> %s)' % (a['bpm'], b['bpm']))
        if diff: bad += 1; print('FAIL', name, '- differs from golden in:', ', '.join(diff))
    print('jam test:', 'PASSED' if not bad else 'FAILED (%d)' % bad)
    return 1 if bad else 0
def run():
    try: return asyncio.run(main())
    finally:
        tmp = os.path.join(ROOT, 'public', '_jamtest_old.html')
        if os.path.exists(tmp): os.remove(tmp)
sys.exit(run())
