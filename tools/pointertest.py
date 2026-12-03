#!/usr/bin/env python3
"""Pointer-level test: real mouse events on the canvas, through the page's own pointer handlers.

    python3 tools/pointertest.py

Leans in to the tape machine, then checks what a person's hands do:
  - dragging a knob up by 46 px raises it by 46/230 (shift: a fifth of that), dragging down lowers it
  - pressing a key starts a voice, letting go ends it, and sliding to the next key hands over
  - letting go outside the page leaves nothing held down (no stuck key, no stuck drag)
It is the safety net for any change to src/p5_input.js. Exit 1 on any failed check or page error."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _page import ROOT, ARGS

FIND = """() => {
  const S = window.__studio, out = [], cv = document.querySelector('canvas'), r = cv.getBoundingClientRect();
  S.scene.traverse((o) => { const c = o.userData && o.userData.ctl; if (!c || c.dev !== 'tp') return;
    const v = new THREE.Vector3(); o.getWorldPosition(v); v.project(S.camera);
    const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
    if (v.z > 1 || x < 5 || y < 5 || x > innerWidth - 5 || y > innerHeight - 5) return;
    const h = S.aim(new THREE.Vector2(v.x, v.y));
    if (h && h.object.userData.ctl === c) out.push({ id: c.id, kind: c.kind, x: x, y: y });
  });
  return out; }"""
VAL = "(id) => { const c = window.__studio.CTLIST.find((c) => c.id === id); return c.v }"
HELD = "() => Object.keys(window.__studio.TP.held).length"

fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not ok: fails.append(name)

async def go():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        pg = await b.new_page(viewport={'width': 1024, 'height': 768}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
        await pg.goto('file://' + os.path.join(ROOT, 'public', 'index.html')); await pg.wait_for_timeout(4500)
        await pg.evaluate("() => { const S = window.__studio; S.unlock(); S.enterTR('tp'); }")
        await pg.wait_for_timeout(3000)
        cs = await pg.evaluate(FIND)
        knob = next(c for c in cs if c['kind'] == 'knob')
        keys = [c for c in cs if c['kind'] == 'key']
        check('found knob and keys', bool(knob) and len(keys) >= 3, '%d keys' % len(keys))
        x, y, kid = knob['x'], knob['y'], knob['id']
        await pg.evaluate("(id) => window.__studio.setCtl(window.__studio.CTLIST.find((c) => c.id === id), 0.5)", kid)
        v0 = await pg.evaluate(VAL, kid)
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x, y - 23); await pg.mouse.move(x, y - 46); await pg.mouse.up()
        v1 = await pg.evaluate(VAL, kid)
        check('drag up 46px raises by 0.2', abs((v1 - v0) - 46 / 230) < 0.01, '%.3f -> %.3f' % (v0, v1))
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x, y + 23); await pg.mouse.move(x, y + 46); await pg.mouse.up()
        v2 = await pg.evaluate(VAL, kid)
        check('drag down 46px lowers by 0.2', abs((v1 - v2) - 46 / 230) < 0.01, '%.3f -> %.3f' % (v1, v2))
        await pg.keyboard.down('Shift')
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x, y - 40); await pg.mouse.up()
        await pg.keyboard.up('Shift')
        v3 = await pg.evaluate(VAL, kid)
        check('shift drag is fine (x0.15)', abs((v3 - v2) - 40 / 230 * 0.15) < 0.01, '%.3f -> %.3f' % (v2, v3))
        k0, k1 = keys[0], keys[1]
        await pg.mouse.move(k0['x'], k0['y']); await pg.mouse.down(); await pg.wait_for_timeout(120)
        check('press starts a voice', await pg.evaluate(HELD) == 1)
        await pg.mouse.move(k1['x'], k1['y'], steps=6); await pg.wait_for_timeout(120)
        check('sliding hands over to next key', await pg.evaluate(HELD) == 1)
        await pg.mouse.up(); await pg.wait_for_timeout(120)
        check('letting go ends it', await pg.evaluate(HELD) == 0)
        await pg.mouse.move(k0['x'], k0['y']); await pg.mouse.down(); await pg.mouse.move(2, 2, steps=4); await pg.mouse.up()
        await pg.wait_for_timeout(150)
        check('release off to the side leaves nothing held', await pg.evaluate(HELD) == 0)
        check('no page errors', not errs, errs[:3])
        await b.close()
asyncio.run(go())
sys.exit(1 if fails else 0)
