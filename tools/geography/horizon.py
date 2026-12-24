"""The hills and mountains around Rome, for the backdrop on the horizon (src/render/mountains.js).

Reads the Copernicus GLO-90 height model round Rome and writes data/horizon.js: a fan of heights seen from the
anchor, COLS bearings by RINGS distances. Each height is the one that hides most of the sky behind it from an eye
over the Forum, so the skyline is the true one although the fan is coarse. The curve of the earth, less the bending
of light in the air, is already taken off, so the game can treat the land as flat.

    pip install numpy rasterio
    mkdir in
    for t in N41_00_E011 N41_00_E012 N41_00_E013 N42_00_E011 N42_00_E012 N42_00_E013; do
      n=Copernicus_DSM_COG_30_${t}_00_DEM
      curl -o in/$n.tif https://copernicus-dem-90m.s3.amazonaws.com/$n/$n.tif
    done
    python3 horizon.py in ../..
"""
import json
import os
import sys

import numpy as np
import rasterio

from geo import ANCHOR, w2g, g2w

COLS = 900  # bearings, clockwise from north
NEAR, FAR = 8000.0, 98000.0  # metres from the anchor
RINGS = 34
EYE = 60.0  # metres above the sea
STEP = 90.0  # metres between samples along a bearing
SUB = 5  # samples across a column
UNIT = 5  # metres per unit in the file
EARTH = 6371000.0
BEND = 0.13  # share of the curve that refraction takes back

# Checked against the model on every run: latitude, longitude, height.
PEAKS = {
    'Monte Cavo (Alban Hills)': (41.7513, 12.7097, 949),
    'Monte Gennaro': (42.0553, 12.8050, 1275),
    'Guadagnolo (Praenestine hills)': (41.9130, 12.9270, 1218),
    'Soracte': (42.2453, 12.5020, 691),
    'Terminillo': (42.4725, 12.9970, 2217),
    'Semprevisa (Lepini)': (41.5700, 13.0900, 1536),
    'Monte Cimino': (42.4080, 12.2030, 1053),
}


def load(folder):
    grid = np.zeros((2400, 3600), np.float32)
    for r, n in enumerate((42, 41)):
        for c, e in enumerate((11, 12, 13)):
            name = f'Copernicus_DSM_COG_30_N{n}_00_E{e:03d}_00_DEM.tif'
            with rasterio.open(os.path.join(folder, name)) as d:
                grid[r * 1200:(r + 1) * 1200, c * 1200:(c + 1) * 1200] = d.read(1)
    return grid


def main(folder, root):
    grid = load(folder)

    def height(x, z):
        lat, lon = w2g(x, z)
        r = np.clip((43 - lat) * 1200, 0, 2398.99)
        c = np.clip((lon - 11) * 1200, 0, 3598.99)
        i, j = r.astype(int), c.astype(int)
        u, v = r - i, c - j
        return ((grid[i, j] * (1 - v) + grid[i, j + 1] * v) * (1 - u) + (grid[i + 1, j] * (1 - v) + grid[i + 1, j + 1] * v) * u)

    for name, (lat, lon, h) in PEAKS.items():
        x, z = g2w(lat, lon)
        r, c = int((43 - lat) * 1200), int((lon - 11) * 1200)
        found = grid[r - 12:r + 13, c - 12:c + 13].max()
        print(f'{name}: {np.hypot(x, z) / 1000:.0f} km, bearing {np.degrees(np.arctan2(x, -z)) % 360:.0f}, {h} m, model {found:.0f} m')

    rings = NEAR * (FAR / NEAR) ** (np.arange(RINGS) / (RINGS - 1))
    edge = np.sqrt(rings[:-1] * rings[1:])
    edge = np.concatenate([[NEAR], edge, [FAR]])
    dist = np.arange(NEAR, FAR, STEP)
    drop = dist ** 2 / (2 * EARTH) * (1 - BEND)
    out = np.zeros((RINGS, COLS))
    skyline = np.full(COLS, -1.0)
    for k in range(COLS):
        a = np.radians((k + (np.arange(SUB) - (SUB - 1) / 2) / SUB) * 360 / COLS)
        h = height(np.sin(a)[:, None] * dist, -np.cos(a)[:, None] * dist).max(axis=0) - drop
        slope = (h - EYE) / dist
        skyline[k] = slope.max()
        for r in range(RINGS):
            s = slope[(dist >= edge[r]) & (dist <= edge[r + 1])]
            out[r, k] = EYE + s.max() * rings[r]
    units = np.maximum(0, np.round(out / UNIT)).astype(int)
    print('skyline, degrees:', ' '.join(f'{b}:{np.degrees(np.arctan(skyline[int(b * COLS / 360)])):.1f}' for b in range(0, 360, 15)))

    text = json.dumps({
        'cols': COLS, 'unit': UNIT, 'rings': [int(round(r)) for r in rings],
        # a ring to a string: base 36, two characters a height
        'heights': [''.join(np.base_repr(v, 36).lower().rjust(2, '0') for v in row) for row in units],
    }, separators=(',', ':'))
    with open(os.path.join(root, 'data', 'horizon.js'), 'w') as f:
        f.write('// Written by tools/geography/horizon.py from the Copernicus DEM GLO-90 (ESA 2021). Do not edit.\n')
        f.write('Rome.data.define("horizon", ' + text + ');\n')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
