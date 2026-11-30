#!/usr/bin/env python3
"""The HEX MANTIS plate (the six-voice poly synth, formerly the Ambi) from the designer's PDF.

  python3 tools/make_hexmantis.py <hex_mantis.pdf>

The page is 2560 x 1360 pt: the 320 x 170 mm plate at 8 px per mm, on a clear background (the plate is white). The knobs, the page
buttons and the screens' words are cut out of the print (see tools/make_trskins.py) and drawn in the game, so they can turn,
light up and change. The lights stay printed: the game's own sit inside their black rings. Writes public/tr/hexmantis.jpg.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_trskins as T
from PIL import Image
T.W, T.H = 2560, 1360
Z = []
def box(x, y, w, h, m=4): Z.append((x - m, y - m, x + w + m, y + h + m, False))
box(72, 170, 231, 231); box(72, 561, 231, 231)                                                  # VOLUME, EDIT
for y in (593, 975):
    for x in (523, 870, 1217, 1565): box(x - 76, y - 76, 152, 152)                              # the eight knobs
for x in (373, 586, 780, 991, 1200, 1415, 1618): box(x - 4, 1167, 108, 76, 2)                    # MIXER OSC FILTER ENV/LFO MOD PERF PATCH
box(369, 162, 1351, 108, -6)                                                                    # the screens' words (the screens stay)
for y in (342, 721):
    for x in (368, 715, 1061, 1407): box(x, y, 310, 137, -6)
T.Z = Z
plate = T.render(sys.argv[1], False, True)
bg = Image.new('RGBA', plate.size, (255, 255, 255, 255)); bg.alpha_composite(plate)
out = os.path.join(T.ROOT, 'public', 'tr', 'hexmantis.jpg'); bg.convert('RGB').resize((2048, 1088), Image.LANCZOS).save(out, quality=88, optimize=True, progressive=True)
print('hexmantis', os.path.getsize(out) // 1024, 'KB')
