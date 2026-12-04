#!/usr/bin/env python3
"""The new POLY PIGLET's face (Nigel Perera's synth) from Asvajit's faceplate PDF and his pig frames.

  python3 tools/make_polypiglet2.py <Poly_Piglet.pdf> <expressions.png> <character.png> <delay.png> <reverb.png> <movement.png>

The page is 4624 x 1976 pt: the 578 x 247 mm plate at 8 px per mm. Every knob, button, light, screen, key and changing label is cut
out of the print (see tools/make_trskins.py) and drawn in the game. Each frame sheet is 3 x 2 frames, read left to right, top row first.
Writes:
  public/tr/polypiglet2.jpg          the plate
  public/tr/piglet_face.png          the main screen's six expressions        (3 x 2 frames of 256 px)
  public/tr/piglet_fx0/2/3/4.png     the effect screens' frames by group: 0 Character, 2 Delay, 3 Reverb, 4 Movement
  public/tr/piglet_banner.png        the part of the big pig that lies over the scrolling banner
  vendor/piglet-layout.json          where each control sits, in the design's own pixels
  tools/templates/polypiglet2/       the template for a next design: the plate with every cut-out outlined, and cutouts.csv
(tools/make_polypiglet2_nigelpanel.py made the first face, from Nigel's own panel.)"""
import sys, os, json, csv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_trskins as T
import pymupdf
from PIL import Image, ImageDraw
T.W, T.H = 4624, 1976
E = []; Z = []
def zone(x, y, w, h, m=4): Z.append((x - m, y - m, x + w + m, y + h + m, False))
def add(id, kind, r, **k): e = { 'id':id, 'kind':kind, 'r':[round(v, 1) for v in r] }; e.update(k); E.append(e); return e
CORAL, CREAM, CYAN, LILAC, WHITE = '#E89C83', '#E6E2C9', '#4DC1D1', '#BAA6D7', '#FFFFFF'
def knob(id, x, y, cap, s=108.2, **k): zone(x, y, s, s, 3); add(id, 'knob', [x, y, s, s], cap=cap, **k)
def btn(id, x, y, w, h, text, **k): zone(x, y, w, h, 5); add(id, 'btn', [x, y, w, h], text=text, **k)
# ---- knobs ----
for j, (L, y, xs) in enumerate([('a', 126.4, [104, 280, 452.2, 648, 820.2]), ('b', 446.8, [104, 280, 468, 648, 820.2])]):
    knob('pp_%sTune' % L, xs[0], y, CORAL, param=L + 'Tune'); knob('ppmodel' + L.upper(), xs[1], y, CORAL, sel=20)
    knob('pp_%sH' % L, xs[2], y, CORAL, param=L + 'H'); knob('pp_%sT' % L, xs[3], y, CORAL, param=L + 'T'); knob('pp_%sM' % L, xs[4], y, CORAL, param=L + 'M')
for k, x in (('fm', 1026), ('aLevel', 1221.8), ('bLevel', 1391.8)): knob('pp_' + k, x, 126.4, CREAM, param=k)
for k, x in (('cutoff', 1778), ('res', 1962), ('drive', 2144), ('envAmt', 2328)): knob('pp_' + k, x, 151.1, CYAN, param=k)
knob('pppreset', 3054, 123.4, WHITE, sel=9); knob('ppmamt', 4418, 174, WHITE); knob('pp_master', 3288, 756, WHITE, param='master')
knob('pplrate', 1201.8, 470, CYAN); knob('pplwave', 1384, 470, CYAN, sel=9)
for k, x in (('rise', 1786), ('fall', 1964), ('hold', 2144), ('attack', 2568), ('decay', 2791.8), ('sustain', 3018), ('release', 3248)): knob('pp_' + k, x, 470, CYAN, param=k)
knob('ppcross', 104, 800.6, CORAL, sel=6); knob('pp_cross', 280, 800.6, CORAL, param='cross'); knob('pp_color', 452.2, 800.6, CORAL, param='color')
for k, x in (('pos', 670.3), ('size', 850.2), ('density', 1030), ('grainPitch', 1213), ('grain', 1389)): knob('pp_' + k, x, 800.6, LILAC, param=k)
FX = [1569, 2140, 2704]                                      # the three effect slots' left edges (their name strips)
for k, x in enumerate(FX):
    kx = x + 11.4
    knob('ppfxt%d' % k, kx, 754, '#FF293C', 97.9, sel=17); knob('ppfx%drate' % k, kx + 133.6, 754, '#FF293C', 97.9)
    knob('ppfx%damount' % k, kx, 893.2, '#FF293C', 97.9); knob('ppfx%dlevel' % k, kx + 133.6, 893.2, '#FF293C', 97.9)
    zone(x, 680.6, 517, 57, 3); add('ppfxh%d' % k, 'head', [x, 680.6, 517, 57])                       # the strip, its name and its MS / SYNC words: all drawn by the game
    add('ppfxms%d' % k, 'btn', [x + 255.4, 688, 66, 43.1], text='150'); add('ppfxsy%d' % k, 'btn', [x + 421.4, 688, 81, 43.1], text='1/32D')
    sx = x + 283; zone(sx, 757, 232.6, 277, -2); zone(sx - 20, 720, 270, 262, 0); add('ppfxscr%d' % k, 'fxscreen', [sx, 757, 232.6, 277])      # the screen's words, and its picture (which pokes out above it in the print)
# ---- buttons ----
for L, y in (('A', 295), ('B', 613)): btn('ppoctdn' + L, 86, y, 59, 43.1, '-12'); btn('ppoctup' + L, 176, y, 59, 43.1, '+12')
btn('ppmuteA', 864, 53.9, 93, 43.1, 'MUTE'); btn('ppmuteB', 865, 371.7, 93, 43.1, 'MUTE')
btn('ppfbyp', 2235, 47.9, 105.7, 43.1, 'BYPASS'); btn('ppslope', 2358, 47.9, 93, 43.1, '12DB')
btn('pptiming', 1424.6, 372.7, 93, 43.1, 'SYNC'); add('ppshape', 'btn', [1322, 372.7, 93, 43.1], text='SHAPE', shaper=1)      # SHAPE is not in the design: it shows only while an LFO is on Shaper
btn('ppxbyp', 473.3, 687.4, 105.7, 43.1, 'BYPASS'); btn('ppfreeze', 1178, 687.4, 105.2, 43.1, 'FREEZE'); btn('ppgsync', 1298.3, 687.4, 93, 43.1, 'SYNC'); btn('ppgbyp', 1406.2, 687.4, 105.7, 43.1, 'BYPASS')
btn('ppinit', 3181, 99, 110, 60, 'INIT'); btn('ppsave', 3299, 99, 110, 60, 'SAVE'); btn('ppload', 3181, 167, 110, 60, 'LOAD'); btn('ppexp', 3299, 167, 110, 60, 'EXPORT'); btn('ppimp', 3181, 242, 110, 60, 'IMPORT')
btn('ppmview', 4390, 385, 154, 75, 'MATRIX'); btn('ppfreak', 4390, 495, 154, 75, 'SWINE\nCONTROL'); btn('ppM1', 4389, 639, 71, 63, 'M1'); btn('ppM2', 4469, 639, 71, 63, 'M2')
btn('ppmac1', 3703, 784.1, 154, 75, 'MACRO 1'); btn('ppmac2', 3930, 784.1, 154, 75, 'MACRO 2'); btn('ppfxoff', 3277, 962, 141, 43.1, 'FX BYPASS')
add('pphold', 'btn', [3497, 800, 92, 43.1], text='HOLD', view=1); add('ppreturn', 'btn', [3597, 800, 96, 43.1], text='RETURN', view=1)      # not in the design: they show only in Swine Control
for id, x, y in (('pplsel', 1026, 494.5), ('ppftype', 1577.2, 179.2), ('ppcmode', 1577.2, 488), ('ppvmode', 2336, 488)): zone(x, y, 76, 76, 4); add(id, 'btn', [x, y, 76, 76], round=1, text='')
def leds(pre, x, ys, caps):
    for i, y in enumerate(ys): zone(x, y, 17.2, 17.2, 3); add('%s%d' % (pre, i), 'btn', [x, y, 17.2, 17.2], led=1, text=caps[i][0], hit=[x - 4, y - 6, caps[i][1] + 34, 30])
leds('ppfled', 1668.3, [176.1, 210.7, 244.1, 277.4], [('LP', 27), ('BP', 27), ('HP', 27), ('Notch', 71)])
leds('pplled', 1119.5, [495.1, 537.6], [('1', 12), ('2', 12)]); leds('ppcled', 1682.5, [482.9, 517.4, 550], [('Env', 42), ('Run', 42), ('Loop', 56)])
leds('ppvled', 2436.8, [473.9, 508.5, 541.9, 575.2], [('Mono', 56), ('Poly', 56), ('Para', 56), ('Uni', 39)])
for i, x in enumerate((4075.3, 4184.5, 4297.5)): zone(x, 173.8, 33, 33, 3); add('ppas%d' % i, 'btn', [x, 173.8, 33, 33], round=1, text='')
# ---- screens ----
zone(2523, 68, 510, 262, -6); add('ppoled', 'screen', [2523, 68, 510, 262], pig=[274.8, 43.1, 201.2, 200.1])
zone(3497, 917, 1065, 101, -3); add('ppbanner', 'banner', [3497, 917, 620, 101])                  # the big pig lies over the rest of it
# ---- the Hog Matrix: the grid, its names and PAGE are drawn by the game ----
MX, MY, CW, RH = 3591.8, 291.2, 109.0, 65.0
zone(MX, MY, 771, 479.8, 2); zone(3600, 240, 760, 36, 0); zone(3462, 306, 100, 430, 0); zone(4160, 118, 100, 40, 0)
add('ppmgrid', 'area', [MX, MY, 771, 479.8]); add('ppmsurf', 'area', [MX, MY, 771, 479.8]); add('pppad', 'pad', [MX, MY, 771, 479.8]); add('pppage', 'text', [4160, 122, 100, 30])
for i in range(7):
    add('ppmcol%d' % i, 'text', [MX + 60.8 + i * CW - 54, 242, 108, 32]); add('ppmrow%d' % i, 'text', [3462, MY + 43.9 + i * RH - 16, 100, 32])
    for j in range(7): add('ppm%d_%d' % (j, i), 'cell', [MX + 60.8 + i * CW - 27, MY + 43.9 + j * RH - 27, 54, 54])
# ---- keys (C2 to C6), from the design's own key picture ----
KX, KY, KS = 390.0, 1314.6, 4167.3 / 4178
zone(KX, KY, 4167.3, 551.6, 2)
BL = [(101, 184), (250, 337), (538, 623), (681, 761), (828, 905), (1114, 1202), (1254, 1345), (1541, 1626), (1692, 1769), (1835, 1912), (2119, 2201), (2262, 2349), (2554, 2641), (2699, 2784), (2842, 2927), (3132, 3209), (3275, 3352), (3558, 3649), (3702, 3792), (3845, 3930)]
wn = 0; bn = 0
for n in range(36, 85):
    if n % 12 in (1, 3, 6, 8, 10): b = BL[bn]; bn += 1; add('ppk%d' % n, 'key', [KX + b[0] * KS, KY, (b[1] - b[0]) * KS, 341], black=1)
    else: add('ppk%d' % n, 'key', [KX + wn * 4167.3 / 29, KY, 4167.3 / 29, 551.6], black=0); wn += 1
# ---- the Pitch and Mod strips: their slots stay printed, the caps are the game's ----
zone(95, 1598, 80, 47, 1); zone(227, 1770, 80, 47, 1)
add('pppitch', 'strip', [104, 1430, 60, 380], cap=CORAL); add('ppwheel', 'strip', [238, 1430, 60, 380], cap=CYAN)

def sheet(src, out):
    im = Image.open(src).convert('RGBA'); cw, ch = im.width // 3, im.height // 2; o = Image.new('RGBA', (768, 512), (0, 0, 0, 0))
    for i in range(6):
        c = im.crop(((i % 3) * cw, (i // 3) * ch, (i % 3 + 1) * cw, (i // 3 + 1) * ch)); s = 256 / max(cw, ch); c = c.resize((round(cw * s), round(ch * s)), Image.LANCZOS)
        o.alpha_composite(c, ((i % 3) * 256 + (256 - c.width) // 2, (i // 3) * 256 + (256 - c.height) // 2))
    o.save(os.path.join(T.OUT, out), optimize=True); print(out, os.path.getsize(os.path.join(T.OUT, out)) // 1024, 'KB')
def main():
    pdf = sys.argv[1]; T.Z = Z
    plate = T.render(pdf, False, True); bg = Image.new('RGBA', plate.size, (17, 20, 29, 255)); bg.alpha_composite(plate)
    out = os.path.join(T.OUT, 'polypiglet2.jpg'); bg.convert('RGB').resize((4096, round(1976 * 4096 / 4624)), Image.LANCZOS).save(out, quality=88, optimize=True, progressive=True)
    print('polypiglet2', os.path.getsize(out) // 1024, 'KB')
    for src, name in zip(sys.argv[2:7], ('piglet_face.png', 'piglet_fx0.png', 'piglet_fx2.png', 'piglet_fx3.png', 'piglet_fx4.png')): sheet(src, name)
    # the big pig over the banner: the largest picture on the page that crosses the banner's box
    d = pymupdf.open(pdf); B = [e for e in E if e['id'] == 'ppbanner'][0]['r']; best = None
    for im in d[0].get_image_info(xrefs=True):
        b = im['bbox']
        if b[0] < B[0] + B[2] and b[2] > B[0] + B[2] and b[1] < B[1] + B[3] and b[3] > B[1] and (best is None or im['width'] * im['height'] < 0): best = im
    pm = pymupdf.Pixmap(d, best['xref']); sm = d.extract_image(best['xref']).get('smask')
    if sm: pm = pymupdf.Pixmap(pm, pymupdf.Pixmap(d, sm))
    pig = Image.frombytes('RGBA', (pm.width, pm.height), pm.samples); b = best['bbox']; pig = pig.resize((round(b[2] - b[0]), round(b[3] - b[1])), Image.LANCZOS)
    ov = Image.new('RGBA', (round(B[2]), round(B[3])), (0, 0, 0, 0)); ov.alpha_composite(pig, (round(b[0] - B[0]), round(b[1] - B[1]))) if b[1] >= B[1] else ov.paste(pig.crop((0, round(B[1] - b[1]), pig.width, round(B[1] - b[1] + B[3]))), (round(b[0] - B[0]), 0))
    ov.save(os.path.join(T.OUT, 'piglet_banner.png'), optimize=True)
    json.dump({ 'w':T.W, 'h':T.H, 'els':E }, open(os.path.join(T.ROOT, 'vendor', 'piglet-layout.json'), 'w'), separators=(',', ':'))
    td = os.path.join(T.ROOT, 'tools', 'templates', 'polypiglet2'); os.makedirs(td, exist_ok=True); t = bg.convert('RGB'); dr = ImageDraw.Draw(t)
    with open(os.path.join(td, 'cutouts.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['id', 'kind', 'x_px', 'y_px', 'w_px', 'h_px', 'x_mm', 'y_mm', 'w_mm', 'h_mm', 'note'])
        for e in E:
            if e['kind'] == 'area': continue
            x, y, ww, hh = e['r']; w.writerow([e['id'], e['kind'], x, y, ww, hh, round(x / 8, 2), round(y / 8, 2), round(ww / 8, 2), round(hh / 8, 2), (e.get('text') or '').replace('\n', ' ') + (' (only in Swine Control)' if e.get('view') else '') + (' (only when an LFO is on Shaper)' if e.get('shaper') else '')])
            dr.rectangle([x, y, x + ww, y + hh], outline=(255, 40, 160), width=3)
    t.save(os.path.join(td, 'template.png'))
    print('wrote', len(E), 'controls')
main()
