#!/usr/bin/env python3
"""POLY PIGLET faceplate: the designer's flat picture (2048 x 805) -> public/tr/polypiglet.jpg.
The two strip markers drawn on the picture are painted out (the tick marks under them are copied from the same slot);
everything else stays: the room's own knobs, buttons, lights, screen and keys sit on top.
    python3 tools/make_polypiglet.py <picture.png>"""
import sys, numpy as np
from PIL import Image
src = Image.open(sys.argv[1]).convert('RGB'); assert src.size == (2048, 805), src.size
a = np.asarray(src).astype(np.int32).copy()
def unpaint(box, col, top, bot, P):
    x0, y0, x1, y1 = box; m = np.abs(a[y0:y1, x0:x1] - np.array(col)).sum(-1) < 60; ys, xs = np.nonzero(m)
    if not len(xs): return
    cx0, cy0, cx1, cy1 = xs.min() + x0 - 2, ys.min() + y0 - 2, xs.max() + x0 + 3, ys.max() + y0 + 3
    for y in range(cy0, cy1):
        for n in range(1, 30):
            yy = [v for v in (y - n * P, y + n * P) if top <= v < bot and not (cy0 <= v < cy1)]
            if yy: a[y, cx0:cx1] = a[yy[0], cx0:cx1]; break
unpaint((90, 480, 160, 745), (242, 146, 128), 493, 740, 10); unpaint((175, 480, 240, 745), (67, 189, 223), 493, 740, 10)
Image.fromarray(a.astype(np.uint8)).save('public/tr/polypiglet.jpg', quality=92, optimize=True, subsampling=0); print('public/tr/polypiglet.jpg')
