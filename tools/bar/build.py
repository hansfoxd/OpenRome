#!/usr/bin/env python3
"""
Makes the drawings of the bar at the foot of the view from the two sheets beside this file:

    python3 tools/bar/build.py

  icons.webp  -> src/ui/baricons.js    each icon traced to a path on a grid of 24, so that it is sharp at every size (needs potrace)
  cord.webp   -> src/ui/bar-cord.webp  a length of cord that repeats without a seam, a red knot and a gold one (src/ui/barcord.js lays them)

The sheets were drawn by the picture tool of ChatGPT from the words in icons.txt and cord.txt.
"""
import os, re, subprocess, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/ui')
NAMES = ['slow', 'fly', 'map', 'explore', 'photo', 'settings', 'builder', 'menu', 'journal', 'line', 'sun', 'moon']  # as they lie on the sheet, 4 to a row
GRID = 24
PX = 312  # of the sheet for the whole grid: the widest icon is 304


def icons():
    sheet = Image.open(os.path.join(HERE, 'icons.webp')).convert('L')
    w, h = sheet.width / 4, sheet.height / 3
    rows = []
    for i, name in enumerate(NAMES):
        x, y = (i % 4) * w, (i // 4) * h
        cell = sheet.crop((round(x), round(y), round(x + w), round(y + h)))
        cell = cell.crop(cell.point(lambda v: 255 if v > 127 else 0).getbbox())
        with tempfile.TemporaryDirectory() as tmp:
            pbm = os.path.join(tmp, 'i.pbm')
            cell.point(lambda v: 0 if v > 127 else 255).convert('1').save(pbm)
            svg = subprocess.run(['potrace', pbm, '-s', '--flat', '-t', '8', '-O', '0.6', '-o', '-'], check=True, capture_output=True, text=True).stdout
        d = re.search(r' d="([^"]+)"', svg).group(1)
        k = GRID / PX
        left, top = (GRID - cell.width * k) / 2, (GRID - cell.height * k) / 2
        # potrace draws in tenths of a pixel with y upwards; only M is absolute
        parts = []
        for cmd, body in re.findall(r'([MmcClLzZ])([^MmcClLzZ]*)', d):
            nums = [float(v) for v in re.findall(r'-?[\d.]+', body)]
            pts = []
            for n in range(0, len(nums), 2):
                a, b = nums[n] * k / 10, -nums[n + 1] * k / 10
                if cmd == 'M':
                    a, b = a + left, b + top + cell.height * k
                pts.append('%g %g' % (round(a, 2), round(b, 2)))
            parts.append(cmd + ' '.join(pts))
        rows.append("    %s: '%s'," % (name, ''.join(parts).replace(' -', '-')))
    with open(os.path.join(OUT, 'baricons.js'), 'w') as f:
        f.write('/** The icons of the bar at the foot of the view (keybar.js), as filled paths on a grid of 24. Written by tools/bar/build.py from the sheet beside it. */\n'
                "(function (Rome) {\n  'use strict';\n  Rome.barIcons = {\n" + '\n'.join(rows) + '\n  };\n})(window.Rome);\n')


def keyed(im):
    """Takes the green ground away: how far green is above the other two colours is how much of the ground is seen."""
    a = np.asarray(im.convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    ground = np.clip((g - np.maximum(r, b)) / 255, 0, 1)
    alpha = 1 - ground
    alpha = np.where(alpha < 0.06, 0, alpha)
    rgb = np.stack([r, g - 255 * ground, b], -1) / np.maximum(alpha, 0.06)[..., None]
    return np.dstack([np.clip(rgb, 0, 255), alpha * 255])


def warm(a):
    """The red of the wool in the journal: more towards terracotta than the sheet has it."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = np.clip((r - g - 20) / 80, 0, 1) * (b > g * 0.45)
    out = a.copy()
    out[..., 0] = r * (1 - 0.04 * red)
    out[..., 1] = np.minimum(255, g + red * (0.13 * r))
    out[..., 2] = np.minimum(255, b + red * (0.05 * r))
    return out


def shrink(a, k):
    """Smaller, with the colours weighed by how solid they are."""
    im = Image.fromarray(a.round().astype('uint8'), 'RGBA')
    return im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')


CORD = 28  # px of the finished picture for the thickness of the cord


def cord():
    a = warm(keyed(Image.open(os.path.join(HERE, 'cord.webp'))))
    solid = a[..., 3] > 127
    rows = np.where(solid[:300].mean(1) > 0.5)[0]
    top, bottom = rows[0], rows[-1] + 1
    k = CORD / (bottom - top)
    band = a[top - 4:bottom + 4]
    # the length after which the strands come round again, over many of them
    x0, best = 60, None
    for n in range(900, 1300):
        d = np.abs(band[:, x0:x0 + 60] - band[:, x0 + n:x0 + n + 60]).mean()
        if best is None or d < best[0]: best = (d, n)
    n, mix = best[1], 40
    tile = band[:, x0:x0 + n].copy()
    u = np.linspace(0, 1, mix)[None, :, None]
    tile[:, :mix] = band[:, x0 + n:x0 + n + mix] * (1 - u) + tile[:, :mix] * u
    print('cord repeats after %d px, difference %.1f' % (n, best[0]))
    mid = (top + bottom) / 2
    pieces = [(shrink(tile, k), CORD / 2 + 4 * k)]
    for y0, y1, left in ((380, 640, 640), (710, 980, 606)):
        side = np.where(solid[y0:y1, 1100:1500].mean(1) > 0.5)[0] + y0
        middle = (side[0] + side[-1] + 1) / 2
        r = np.where(solid[y0:y1].mean(1) > 0.01)[0] + y0
        part = a[r[0] - 3:r[-1] + 4, left:896].copy()
        pieces.append((shrink(part, k), (middle - r[0] + 3) * k, (768 - left) * k))
    # one under the other: the cord, the red knot, the gold knot
    sheet = Image.new('RGBA', (max(p[0].width for p in pieces), 300))
    for i, p in enumerate(pieces):
        y = [2, 60, 180][i]
        sheet.paste(p[0], (0, y))
        print(['cord', 'knot', 'gold'][i], 'x 0 y', y, 'w', p[0].width, 'h', p[0].height, 'middle', [round(float(v), 1) for v in p[1:]])
    sheet.save(os.path.join(OUT, 'bar-cord.webp'), quality=90, method=6)


icons()
cord()
