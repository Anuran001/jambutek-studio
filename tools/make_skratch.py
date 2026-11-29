#!/usr/bin/env python3
"""The SKRATCH BOX (the scratch machine) from the designer's PDF.

  python3 tools/make_skratch.py <skratch_box.pdf>

The page is 1360 x 1568 pt: the 170 x 196 mm top at 8 px per mm. Writes
  public/tr/skratch.jpg          the plate, with the platter, the four buttons and the four sample lights cut out
  public/tr/skratch-platter.jpg  the platter's own artwork (the disc, its line and the cat), which turns with the platter
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_trskins as T, pypdfium2
T.W, T.H = 1360, 1568
Z = [(136, 325, 1219, 1420, False)]                                                             # the platter and everything on it
for x, y, w, h in ((410.5, 147.6, 103.3, 102.3), (848.5, 147.6, 103.3, 102.3), (130.5, 1305.5, 135.9, 134.7), (1083.5, 1305.5, 135.9, 134.7)): Z.append((x - 5, y - 5, x + w + 5, y + h + 5, False))
for x in (542.5, 621.8, 701.2, 780.5): Z.append((x - 3, 141.6, x + 42, 186.6, False))             # the sample lights
T.Z = Z
plate = T.render(sys.argv[1], False, True)
out = os.path.join(T.ROOT, 'public', 'tr', 'skratch.jpg'); plate.convert('RGB').save(out, quality=88, optimize=True, progressive=True)
print('skratch', os.path.getsize(out) // 1024, 'KB')
full = pypdfium2.PdfDocument(sys.argv[1])[0].render(scale=1).to_pil().convert('RGB')
disc = full.crop((141, 342, 1213, 1414))
out = os.path.join(T.ROOT, 'public', 'tr', 'skratch-platter.jpg'); disc.save(out, quality=88, optimize=True, progressive=True)
print('platter', os.path.getsize(out) // 1024, 'KB')
