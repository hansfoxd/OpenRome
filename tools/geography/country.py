"""The open country round Rome, for the view from the air (src/world/country.js).

Reads the Copernicus GLO-30 height model and its water mask and writes data/country.js: the ground HALF metres each way
from the anchor on a grid of CELL metres, the line of the Tiber across it, and how far off the sea begins on each bearing.
The model sees today's houses and trees; the low quarter of the heights round each point is the ground between them.
The coast is today's: at the mouth of the Tiber it lay some 4 km nearer in antiquity, which is a tenth of a degree from the air.

    pip install numpy scipy rasterio
    mkdir in
    for t in N41_00_E011 N41_00_E012 N41_00_E013 N42_00_E011 N42_00_E012 N42_00_E013; do
      n=Copernicus_DSM_COG_10_${t}_00; u=https://copernicus-dem-30m.s3.amazonaws.com/${n}_DEM
      curl -o in/${n}_WBM.tif $u/AUXFILES/${n}_WBM.tif
      case $t in *E012) curl -o in/${n}_DEM.tif $u/${n}_DEM.tif;; esac
    done
    python3 country.py in ../..
"""
import heapq
import json
import os
import sys

import numpy as np
import rasterio
from scipy import ndimage

from geo import w2g

HALF, CELL = 12000, 160  # metres
FINE = 20  # metres between the samples that it is worked out from
COLS = 450  # bearings of the coast, clockwise from north
REACH, STEP = 98000, 100  # metres: how far the sea is looked for, and how finely
OPEN = 3000  # metres of water without a break that count as the sea
OCEAN, RIVER = 1, 3  # in the water mask


def load(folder, kind, lons):
    rows = []
    for n in (42, 41):
        row = []
        for e in lons:
            with rasterio.open(os.path.join(folder, f'Copernicus_DSM_COG_10_N{n}_00_E{e:03d}_00_{kind}.tif')) as d:
                row.append(d.read(1))
        rows.append(np.hstack(row))
    return np.vstack(rows)


def sample(grid, west, x, z):
    lat, lon = w2g(x, z)
    i = np.clip(((43 - lat) * 3600).astype(int), 0, grid.shape[0] - 1)
    j = np.clip(((lon - west) * 3600).astype(int), 0, grid.shape[1] - 1)
    return grid[i, j]


def middle(mask):
    """The line down the middle of the river, as cells (row, column): the way from end to end that keeps farthest from the banks."""
    label, n = ndimage.label(mask, np.ones((3, 3)))
    size = ndimage.sum(mask, label, range(1, n + 1))
    river = label == 1 + int(np.argmax(size))
    inside = ndimage.distance_transform_edt(river)
    top = np.argwhere(river[0])
    left = np.argwhere(river[:, 0])
    start, end = (0, int(top.mean())), (int(left.mean()), 0)
    best, came, todo = {start: 0.0}, {}, [(0.0, start)]
    while todo:
        d, p = heapq.heappop(todo)
        if p == end:
            break
        if d > best[p]:
            continue
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                q = (p[0] + a, p[1] + b)
                if q == p or min(q) < 0 or max(q) >= river.shape[0] or not river[q]:
                    continue
                e = d + (a * a + b * b) ** 0.5 / inside[q] ** 2
                if e < best.get(q, 1e18):
                    best[q], came[q] = e, p
                    heapq.heappush(todo, (e, q))
    line = [end]
    while line[-1] != start:
        line.append(came[line[-1]])
    return np.array(line[::-1], float), inside


def thin(p, tol):
    """The points of the line that it needs to stay within `tol` (Douglas and Peucker)."""
    if len(p) < 3:
        return p
    d = p[-1] - p[0]
    off = np.abs(d[0] * (p[:, 1] - p[0, 1]) - d[1] * (p[:, 0] - p[0, 0])) / max(np.hypot(*d), 1e-9)
    k = int(off.argmax())
    return np.vstack([p[0], p[-1]]) if off[k] <= tol else np.vstack([thin(p[:k + 1], tol)[:-1], thin(p[k:], tol)])


def pack(values):
    return ''.join(np.base_repr(int(v), 36).lower().rjust(2, '0') for v in values)


def main(folder, root):
    axis = np.arange(-HALF, HALF + 1, FINE)
    x, z = np.meshgrid(axis, axis)
    h = sample(load(folder, 'DEM', (12,)), 12, x, z)
    h = ndimage.percentile_filter(h, 25, size=9)
    h = ndimage.gaussian_filter(h, CELL / FINE / 2)[::CELL // FINE, ::CELL // FINE]
    n = len(h)

    water = load(folder, 'WBM', (11, 12, 13))
    line, inside = middle(sample(water, 11, x, z) == RIVER)
    wide = 2 * FINE * np.median([inside[int(a), int(b)] for a, b in line])
    line = ndimage.uniform_filter1d(line, 9, axis=0, mode='nearest') * FINE - HALF
    line = thin(line, 8)
    print(f'{n} by {n} heights, {h.min():.0f} to {h.max():.0f} m; the river in {len(line)} points, about {wide:.0f} m wide')

    d = np.arange(0, REACH, STEP)
    coast = []
    for k in range(COLS):
        a = np.radians(k * 360 / COLS)
        sea = sample(water, 11, np.sin(a) * d, -np.cos(a) * d) == OCEAN
        run = ndimage.binary_opening(sea, np.ones(OPEN // STEP))
        coast.append(int(run.argmax()) if run.any() else 1295)
    print('the sea, km:', ' '.join(f'{b}:{coast[int(b * COLS / 360)] / 10:.0f}' for b in range(120, 330, 15)))

    text = json.dumps({
        'half': HALF, 'cell': CELL,
        # metres above the sea, a row to a string from north to south: base 36, two characters a height
        'heights': [pack(np.clip(np.round(row), 0, 1295)) for row in h],
        'river': [[int(round(p[1])), int(round(p[0]))] for p in line],  # x, z
        'coast': pack(coast),  # hundreds of metres, a bearing after another; 1295 for none
    }, separators=(',', ':'))
    with open(os.path.join(root, 'data', 'country.js'), 'w') as f:
        f.write('// Written by tools/geography/country.py from the Copernicus DEM GLO-30 (ESA 2021). Do not edit.\n')
        f.write('Rome.data.define("country", ' + text + ');\n')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
