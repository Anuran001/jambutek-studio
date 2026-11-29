#!/usr/bin/env python3
"""The SERPENT plate's middle column is one tall panel in the design. This splits it in two under the lane buttons, so the lower
part reads as its own panel (it holds RECORD NOTES and OVERDUB). Run after tools/make_serpent.py; running it twice changes nothing.

  python3 tools/serpent_recpanel.py
"""
import os
from PIL import Image, ImageDraw
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'tr', 'serpent.jpg')
im = Image.open(p).convert('RGB'); y = 1300
lit = lambda x: sum(im.getpixel((x, y))) > 132
x0 = x1 = 900
while lit(x0 - 1): x0 -= 1
while lit(x1 + 1): x1 += 1                                   # the panel's left and right edges, outwards from its middle
panel, bg = im.getpixel(((x0 + x1) // 2, 1300)), im.getpixel((x0 - 14, 1300))
if sum(im.getpixel(((x0 + x1) // 2, 1100))) > 135:
    d = ImageDraw.Draw(im); d.rectangle((x0 - 2, 1076, x1 + 2, 1124), fill=bg)
    d.rounded_rectangle((x0, 1040, x1, 1088), radius=12, fill=panel); d.rounded_rectangle((x0, 1112, x1, 1160), radius=12, fill=panel)
    im.save(p, quality=90, optimize=True, progressive=True); print('split the panel', x0, x1)
else: print('already split')
