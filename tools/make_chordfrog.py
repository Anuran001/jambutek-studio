#!/usr/bin/env python3
"""The CHORDFROG plate (the chord machine) from the designer's PDF.

  python3 tools/make_chordfrog.py <chord_frog.pdf>

The page is 2400 x 1200 pt: the 300 x 150 mm plate at 8 px per mm. The knobs, buttons, keys and strum pads are cut out of the
print (see tools/make_trskins.py) and drawn in the game, so they can move and light up. Writes public/tr/chordfrog.jpg.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_trskins as T
T.W, T.H = 2400, 1200
Z = []
def box(x, y, w, h, m=4): Z.append((x - m, y - m, x + w + m, y + h + m, False))
for i in range(12): box(727.3 + i * 80.364, 56.6, 72, 152, 0)                                   # the strum pads (their frame stays)
for i in range(6): box(1413.7 + i * 158.06, 289.7, 141.4, 141.4)                                # BASS MOD TONE ATTACK CHORD STRUM
box(609.7, 572.0, 265.6, 265.6); box(652.6, 926.2, 170.4, 170.4)                                # CHORD VOICE, BASS VOICE
for x in (64.5, 228.5, 394.5, 562.5): box(x, 366, 133, 73)                                      # SOUND HOLD FX KEY
for x in (61.5, 330.6):
    for y in (595.0, 689.5, 784.0, 878.5): box(x - 1, y, 228, 68)                               # the eight chord buttons
for x in (1040.8, 1177.6, 1463.3, 1603.8, 1744.3): box(x, 573.4, 118.8, 272.5)                  # the black keys
for i in range(7): box(966.3 + i * 140.87, 873.6, 118.8, 272.5)                                 # the white keys
box(776, 302, 571, 178, -6)                                                                     # the screen's words (the screen stays)
T.Z = Z
plate = T.render(sys.argv[1], False, True)
out = os.path.join(T.ROOT, 'public', 'tr', 'chordfrog.jpg'); plate.convert('RGB').save(out, quality=88, optimize=True, progressive=True)
print('chordfrog', os.path.getsize(out) // 1024, 'KB')
