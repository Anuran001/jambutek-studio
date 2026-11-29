#!/usr/bin/env python3
"""The SCENESTER plate (the scene machine) from the designer's PDF.

  python3 tools/make_scenester.py <scenester.pdf>

The page is 1360 x 464 pt: the 170 x 58 mm plate at 8 px per mm. The buttons are cut out of the print (see tools/make_trskins.py)
and drawn in the game, so they can light up (second design: four scenes, COPY, CLEAR, a screen and a knob for the bars). Writes public/tr/scenester.jpg.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_trskins as T
T.W, T.H = 1360, 464
BTN = [(62.3, 188.5, 133, 209), (220.3, 188.5, 133, 209), (378.3, 188.5, 133, 209), (536.3, 188.5, 133, 209),     # scenes 1 to 4
       (710.3, 188.7, 173, 91), (709.4, 306.5, 173, 93.9),                                                          # COPY, CLEAR
       (945.8, 273.0, 129.4, 129.4)]                                                                                # the BARS knob
T.Z = [(x - 5, y - 5, x + w + 5, y + h + 5, False) for x, y, w, h in BTN] + [(933, 192, 1104, 253, False)]         # and the words on the little screen (the screen stays)
plate = T.render(sys.argv[1], False, True)
out = os.path.join(T.ROOT, 'public', 'tr', 'scenester.jpg'); plate.convert('RGB').save(out, quality=88, optimize=True, progressive=True)
print('scenester', os.path.getsize(out) // 1024, 'KB')
