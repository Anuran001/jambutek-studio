#!/usr/bin/env python3
"""The BRAINBLIP plate (the small mono bass box, formerly the Jambu Blip) from the designer's PDF.

  python3 tools/make_brainblip.py <brain_blip.pdf>

The page is 1040 x 992 pt: the 130 x 124 mm plate at 8 px per mm. The nine knobs and the four switches' dots are cut out of the
print (see tools/make_trskins.py) and drawn in the game, so they can turn and slide; the switches' slots and the light's ring stay
printed. Writes public/tr/brainblip.jpg.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_trskins as T
T.W, T.H = 1040, 992
Z = []
def box(x, y, w, h, m=4): Z.append((x - m, y - m, x + w + m, y + h + m, False))
box(820, 68, 90, 92)                                                                            # VOLUME
for y in (342, 664):
    for x in (148, 348, 686, 880): box(x - 83, y - 83, 166, 168, 2)                             # the eight big knobs
box(505, 302, 35, 35); box(505, 612, 35, 35); box(215, 837, 35, 35); box(800, 839, 36, 36)      # the switches' dots
T.Z = Z
plate = T.render(sys.argv[1], False, True)
out = os.path.join(T.ROOT, 'public', 'tr', 'brainblip.jpg'); plate.convert('RGB').save(out, quality=88, optimize=True, progressive=True)
print('brainblip', os.path.getsize(out) // 1024, 'KB')
