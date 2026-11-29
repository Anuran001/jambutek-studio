#!/usr/bin/env python3
"""BASS GHOST faceplate: the designer's flat picture (3657 x 2173, 8 px per mm) -> public/tr/bassghost.jpg.
The picture has the moving parts drawn on it, so they are painted out here: the fader and wheel caps (the tick marks
underneath are copied from the clean stretch of the same slot) and the white dots of the slide switches.
The knobs, buttons, lights, screen and keys stay in the picture: the room's own parts sit on top of them.
    python3 tools/make_bassghost.py <picture.png>"""
import sys, numpy as np
from PIL import Image
src = Image.open(sys.argv[1]).convert('RGB'); assert src.size == (3657, 2173), src.size
a = np.asarray(src).astype(np.int32).copy()
def caps(col, box, tol=50):
    x0, y0, x1, y1 = box; m = np.abs(a[y0:y1, x0:x1] - np.array(col)).sum(-1) < tol
    ys, xs = np.nonzero(m); return (xs.min() + x0, ys.min() + y0, xs.max() + x0 + 1, ys.max() + y0 + 1) if len(xs) else None
def unpaint(box, col, top, bot, mir=None):
    """box: where to look for one cap of this colour; top..bot: the rows of the slot with tick marks"""
    c = caps(col, box)
    if not c: return
    x0, y0, x1, y1 = c[0] - 5, c[1] - 5, c[2] + 5, c[3] + 5
    sig = a[top:bot, x0:x1].sum(-1).mean(1); ok = np.ones(bot - top, bool); ok[max(0, y0 - top):y1 - top] = False
    best = (-1, 0); idx = np.arange(bot - top)
    for P in np.arange(12, 60, 0.1):                      # the tick spacing is not a whole number of pixels
        j = np.round(idx + P).astype(int); v = (j < bot - top); v[v] &= ok[j[v]]; v &= ok
        if v.sum() < 30: continue
        s1, s2 = sig[v], sig[j[v]]; r = np.corrcoef(s1, s2)[0, 1] if s1.std() > 0 and s2.std() > 0 else -1
        if r > best[0] + 0.02: best = (r, P)
    P = best[1]
    if mir:                                               # past the last tick: the slot's own top end, upside down
        for y in range(bot, y1): a[y, x0:x1] = a[mir - y, x0:x1]
    for y in range(y0, min(y1, bot)):
        for n in range(1, 40):
            for s in (-n, n):
                yy = int(round(y + s * P))
                if top <= yy < bot and ok[yy - top]: a[y, x0:x1] = a[yy, x0:x1]; break
            else: continue
            break
YEL, CRE, SLOT = (255, 218, 85), (245, 240, 222), (16, 15, 22)
for x in (2190, 2338, 2488, 2635): unpaint((x, 520, x + 115, 840), YEL, 503, 809)          # attack, decay, sustain, release
unpaint((120, 1320, 270, 1810), CRE, 1310, 1778, 3107); unpaint((410, 1320, 560, 1810), CRE, 1310, 1778, 3107)   # pitch and mod wheels
for (x, y) in ((1959, 177), (2567, 162), (2645, 274), (2247, 312), (1959, 353), (1743, 392), (2567, 364), (1418, 452), (2059, 608), (2842, 646), (1440, 776)):
    a[y - 4:y + 42, x - 4:x + 42] = SLOT                                                    # the slide switches' dots
out = Image.fromarray(a.astype(np.uint8)).resize((2884, 1714), Image.LANCZOS)
out.save('public/tr/bassghost.jpg', quality=90, optimize=True, subsampling=0); print('public/tr/bassghost.jpg', out.size)
