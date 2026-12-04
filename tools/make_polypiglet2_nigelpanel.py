#!/usr/bin/env python3
"""The new Poly Piglet's face (Nigel Perera's synth), made from his own panel until Asvajit's faceplate design arrives.

Opens Nigel's standalone panel (public/instruments/poly-piglet/index.html) in a headless browser, measures every control, and writes:
  public/tr/polypiglet2.jpg               the plate: his panel with every control, light, screen and changing label cut out (the game draws those)
  vendor/piglet-layout.json               where each control sits, in template pixels (8 px per mm, 4624 px across: 578 mm at 2x life size)
  tools/templates/polypiglet2/            the template for a new faceplate: the plate at 8 px per mm with every cut-out outlined, and cutouts.csv

The panel is drawn in Consolas on Nigel's computer; Inconsolata (public/fonts, SIL Open Font License) stands in for it here.
The BPM box, MIDI, Stop sound and Enable audio buttons, the level meter and the status text are left out: the room does those.

  python3 tools/make_polypiglet2.py      needs playwright with Chromium, and Pillow"""
import asyncio, base64, csv, io, json, os, subprocess, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TW = 4624                                                   # template width in px (8 px per mm)
def font(n): return base64.b64encode(open(os.path.join(here, 'public', 'fonts', n), 'rb').read()).decode()
FONTCSS = ('@font-face{font-family:Consolas;font-weight:400;src:url(data:font/woff2;base64,%s)}'
           '@font-face{font-family:Consolas;font-weight:700;src:url(data:font/woff2;base64,%s)}') % (font('inconsolata.woff2'), font('inconsolata-bold.woff2'))
LEAVE = '.utilityBar>*{visibility:hidden!important}'        # the room's own jobs
CUT = LEAVE + '''
.knob .dial,.knob input,.knob .marker,.knob output{visibility:hidden!important}
button{visibility:hidden!important}
.ledLabels button,.matrixLabels button{visibility:visible!important}
.ledLabels button:before{visibility:hidden!important}
.matrixSurface,.matrixAssign,#oled,#keys,#wheels input,#fx h2,footer a{visibility:hidden!important}
'''
MEASURE = r'''() => {
  const m = document.querySelector('main').getBoundingClientRect(), out = [];
  const R = (e) => { const r = e.getBoundingClientRect(); return [r.x - m.x, r.y - m.y, r.width, r.height]; };
  const add = (id, kind, e, extra) => { if (!e) return; const r = R(e); if (!r[2]) return; out.push(Object.assign({ id, kind, r }, extra || {})); };
  const cap = (l) => getComputedStyle(l.querySelector('.dial')).getPropertyValue('--cap').trim();
  const knob = (id, l, extra) => add(id, 'knob', l.querySelector('.dial'), Object.assign({ cap: cap(l), cap2: getComputedStyle(l).getPropertyValue('--cap').trim() }, extra || {}));
  document.querySelectorAll('label.knob').forEach(l => {
    const i = l.querySelector('input'), k = i && i.dataset.param, sec = l.closest('section'), sid = sec ? sec.id : '';
    if (l.classList.contains('presetEncoder')) return knob('pppreset', l, { sel: 9 });
    if (l.classList.contains('matrixDepth')) return knob('ppmamt', l);
    if (l.classList.contains('effectType')) return knob('ppfxt' + [...document.querySelectorAll('#fx section')].indexOf(sec), l, { sel: 17 });
    if (l.classList.contains('selectorKnob')){
      const id = sid === 'engA' ? 'ppmodelA' : sid === 'engB' ? 'ppmodelB' : sid === 'crossPanel' ? 'ppcross' : 'pplwave';
      return knob(id, l, { sel: +i.max + 1 });
    }
    if (/^[023](rate|amount|level)$/.test(k)) return knob('ppfx' + [...document.querySelectorAll('#fx section')].indexOf(sec) + k.slice(1), l);
    if (k === 'lfo1' || k === 'lfo2') return knob('pplrate', l);
    knob('pp_' + k, l, { param: k });
  });
  const btn = (id, e, extra) => add(id, 'btn', e, Object.assign({ text: e ? e.textContent.trim() : '' }, extra || {}));
  const bt = (sel, txt, root) => [...(root || document).querySelectorAll(sel)].find(b => b.textContent.trim() === txt);
  ['engA', 'engB'].forEach((s, j) => { const S = document.getElementById(s), L = 'AB'[j];
    btn('ppmute' + L, bt('button', 'Mute', S)); btn('ppoctdn' + L, S.querySelectorAll('.octaveButtons button')[0]); btn('ppoctup' + L, S.querySelectorAll('.octaveButtons button')[1]); });
  const F = document.getElementById('filterPanel');
  btn('ppftype', F.querySelector('.roundButton'), { round: 1 }); F.querySelectorAll('.ledLabels button').forEach((b, i) => btn('ppfled' + i, b, { led: 1 }));
  btn('ppslope', F.querySelector('.slopeButton')); btn('ppfbyp', bt('button', 'Bypass', F));
  [['ppinit', 'preset'], ['ppsave', 'save'], ['ppload', 'load'], ['ppexp', 'exp'], ['ppimp', 'imp']].forEach(a => btn(a[0], document.getElementById(a[1])));
  add('ppoled', 'screen', document.getElementById('oled'));
  const L = document.getElementById('lfoPanel');
  btn('pplsel', L.querySelector('.roundButton'), { round: 1 }); L.querySelectorAll('.ledLabels button').forEach((b, i) => btn('pplled' + i, b, { led: 1 }));
  btn('pptiming', [...L.querySelectorAll('.lfoTiming')].find(b => b.offsetWidth));
  const C = document.getElementById('cyclePanel');
  btn('ppcmode', C.querySelector('.roundButton'), { round: 1 }); C.querySelectorAll('.ledLabels button').forEach((b, i) => btn('ppcled' + i, b, { led: 1 }));
  const A = document.getElementById('ampPanel');
  btn('ppvmode', A.querySelector('.roundButton'), { round: 1 }); A.querySelectorAll('.ledLabels button').forEach((b, i) => btn('ppvled' + i, b, { led: 1 }));
  btn('ppxbyp', bt('button', 'Bypass', document.getElementById('crossPanel')));
  const G = document.getElementById('grainPanel');
  btn('ppfreeze', bt('button', 'Freeze', G)); btn('ppgsync', bt('button', 'Sync', G)); btn('ppgbyp', bt('button', 'Bypass', G));
  const FX = [...document.querySelectorAll('#fx section')];
  FX.forEach((s, k) => add('ppfxh' + k, 'head', s.querySelector('h2')));
  const tb = FX[1].querySelectorAll('.fxTiming button'), dx = FX[1].getBoundingClientRect().x;      /* the ms / Sync pair only shows on a delay: Effect 2 has one at Init */
  FX.forEach((s, k) => { const o = s.getBoundingClientRect().x - dx; [['ppfxms', tb[0]], ['ppfxsy', tb[1]]].forEach(a => { const r = R(a[1]); out.push({ id: a[0] + k, kind: 'btn', text: a[1].textContent.trim(), r: [r[0] + o, r[1], r[2], r[3]] }); }); });
  btn('ppfxoff', bt('button', 'Bypass all FX'));
  const MP = document.getElementById('matrixPanel');
  MP.querySelectorAll('.assignButton').forEach((b, i) => btn('ppas' + i, b, { round: 1 }));
  add('pppage', 'text', MP.querySelector('.pageLabel'));
  MP.querySelectorAll('.matrix button').forEach(b => { const r = +b.dataset.row, c = [...b.parentNode.querySelectorAll('button')].indexOf(b) % 7; add('ppm' + r + '_' + c, 'cell', b); });
  add('ppmgrid', 'area', MP.querySelector('.matrix')); add('ppmsurf', 'area', MP.querySelector('.matrixSurface'));
  [...MP.querySelector('.matrix').children].slice(1, 8).forEach((h, i) => add('ppmcol' + i, 'text', h));
  [...MP.querySelector('.matrix').children].filter(e => e.tagName === 'SPAN').slice(8).forEach((h, i) => add('ppmrow' + i, 'text', h));
  btn('ppmview', bt('button', 'Matrix', MP)); btn('ppfreak', bt('button', 'Freak Control', MP)); btn('ppM1', bt('button', 'M1', MP)); btn('ppM2', bt('button', 'M2', MP));
  btn('ppmac1', bt('button', 'Macro 1', MP)); btn('ppmac2', bt('button', 'Macro 2', MP));
  document.querySelectorAll('#keys .key').forEach(b => add('ppk' + (b.ariaLabel || '').replace(/\D/g, ''), 'key', b, { black: b.classList.contains('black') ? 1 : 0 }));
  const W = document.querySelectorAll('#wheels input'); add('pppitch', 'strip', W[0]); add('ppwheel', 'strip', W[1]);
  add('ppabout', 'link', document.querySelector('footer a'));
  add('ppnameplate', 'area', document.querySelector('.nameplate'));
  return { w: m.width, h: m.height, els: out };
}'''
EXTRA = r'''() => { const m = document.querySelector('main').getBoundingClientRect(), out = [];
  const R = (e) => { const r = e.getBoundingClientRect(); return [r.x - m.x, r.y - m.y, r.width, r.height]; };
  const MP = document.getElementById('matrixPanel'), bt = (t) => [...MP.querySelectorAll('button')].find(b => b.textContent.trim() === t);
  const pad = MP.querySelector('.pad'); if (pad) out.push({ id: 'pppad', kind: 'pad', r: R(pad) });
  [['pphold', 'Hold'], ['ppreturn', 'Return']].forEach(a => { const b = bt(a[1]); if (b) out.push({ id: a[0], kind: 'btn', text: a[1], r: R(b), view: 1 }); });
  return out; }'''
async def run(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-proxy-server'])
        url = 'http://127.0.0.1:%d/index.html' % port
        pg = await b.new_page(viewport={'width': 1800, 'height': 900})
        await pg.goto(url); await pg.add_style_tag(content=FONTCSS + LEAVE); await pg.wait_for_timeout(1500)
        L = await pg.evaluate(MEASURE)
        await pg.click('#matrixPanel >> text=Freak Control'); await pg.wait_for_timeout(300)
        L['els'] += await pg.evaluate(EXTRA)
        pg2 = await b.new_page(viewport={'width': 1800, 'height': 900})        # the LFO on Shaper shows its Edit shape button
        await pg2.goto(url); await pg2.wait_for_timeout(1200)
        await pg2.evaluate("""() => { const s = [...document.querySelectorAll('#lfoPanel select')].find(x => x.ariaLabel === 'LFO waveform' && x.closest('.lfoStrip') && !x.closest('.lfoStrip').hidden); s.value = 8; s.dispatchEvent(new Event('change')); }""")
        await pg2.wait_for_timeout(300)
        r = await pg2.evaluate("""() => { const m = document.querySelector('main').getBoundingClientRect(), e = [...document.querySelectorAll('.editShape')].find(x => x.offsetWidth); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x - m.x, r.y - m.y, r.width, r.height]; }""")
        if r: L['els'].append({ 'id': 'ppshape', 'kind': 'btn', 'text': 'Edit shape', 'r': r, 'shaper': 1 })
        pg3 = await b.new_page(viewport={'width': 1800, 'height': 900}, device_scale_factor=3)
        await pg3.goto(url); await pg3.add_style_tag(content=FONTCSS + CUT); await pg3.wait_for_timeout(1500)
        png = await pg3.locator('main').screenshot()
        await b.close()
    return L, png
def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8772', '-d', os.path.join(here, 'public', 'instruments', 'poly-piglet')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try: L, png = asyncio.run(run(8772))
    finally: srv.terminate()
    k = TW / L['w']; TH = round(L['h'] * k)
    im = Image.open(io.BytesIO(png)).convert('RGB').resize((TW, TH), Image.LANCZOS)
    els = []
    for e in L['els']:
        e['r'] = [round(v * k, 1) for v in e['r']]; els.append(e)
    lay = { 'w': TW, 'h': TH, 'els': els }
    json.dump(lay, open(os.path.join(here, 'vendor', 'piglet-layout.json'), 'w'), separators=(',', ':'))
    im.resize((3072, round(TH * 3072 / TW)), Image.LANCZOS).save(os.path.join(here, 'public', 'tr', 'polypiglet2.jpg'), quality=90)
    td = os.path.join(here, 'tools', 'templates', 'polypiglet2'); os.makedirs(td, exist_ok=True)
    t = im.copy(); d = ImageDraw.Draw(t)
    with open(os.path.join(td, 'cutouts.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['id', 'kind', 'x_px', 'y_px', 'w_px', 'h_px', 'x_mm', 'y_mm', 'w_mm', 'h_mm', 'note'])
        for e in els:
            x, y, ww, hh = e['r']
            if e['kind'] in ('area',): continue
            w.writerow([e['id'], e['kind'], x, y, ww, hh, round(x / 8, 2), round(y / 8, 2), round(ww / 8, 2), round(hh / 8, 2), e.get('text', '') + (' (only in Freak Control)' if e.get('view') else '') + (' (only when an LFO is on Shaper)' if e.get('shaper') else '')])
            d.rectangle([x, y, x + ww, y + hh], outline=(255, 40, 160), width=3)
    t.save(os.path.join(td, 'template.png'))
    print('wrote', len(els), 'controls;', TW, 'x', TH, 'template px; plate public/tr/polypiglet2.jpg')
main()
