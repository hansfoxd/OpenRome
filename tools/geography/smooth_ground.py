#!/usr/bin/env python3
"""Smooth the radar noise out of the valleys and built-up ground of central Rome.

Run right after build.py, once, from this folder (it works on the ground with
nothing built on it, tools/ground/base.js):

    python3 smooth_ground.py ../..

The ground of build.py is the Copernicus radar surface with the buildings
taken off by an estimate. What is left is a bumpy surface: a metre or three of
noise from roofs, trees and the cover estimate, on every 10 m cell. Central Rome
has strong relief of its own (the Forum valley lies at 10 to 13 m and the
Palatine, Capitoline and Quirinal reach 40 to 55 m), so the surface is not
levelled. Two things are done inside the central zone, a rectangle round the
Forum, Velabrum, Subura, Campus Martius and the Circus valley that fades out
over ZONE_FADE metres:

  1. A Gaussian blur (LIGHT cells, 20 m) takes out the cell-to-cell noise
     everywhere, except within HILL_KEEP metres of a hill's summit, so the
     summit heights recorded in landforms.js stay as they are.
  2. Valley floors are made smooth and near-flat. A floor is ground that is low
     (under FLOOR_LO to FLOOR_HI m) and gentle (under SLOPE_LO to SLOPE_HI
     percent on the surface blurred over 30 m). Each floor cell is replaced by
     the weighted mean of the floor cells within about 60 m (a normalised
     Gaussian, so hillsides do not feed into it). The slow fall of a floor
     toward the Tiber stays; the bumps go. Hills and their main slopes are not
     floor and are left alone.

The Tiber and the other water outlines (with WATER_KEEP metres round them, so
the banks and the bed stay as build.py cut them) and the two measured sites of
the Campus Martius (Pantheon, Largo Argentina) are held out.

The step is logged in `controls` there. Running it twice would smooth
the already smooth ground again, so it stops if the log already holds the
entry; run build.py to start again.
"""
import json
import math
import os
import sys

import numpy as np

ROOT = sys.argv[1] if len(sys.argv) > 1 else '../..'
CITY = os.path.join(ROOT, 'data', 'city')
BASE = os.path.join(ROOT, 'tools', 'ground', 'base.js')
NAME = 'Valley floors and built-up ground smoothed'
SOURCES = ['src-0001', 'src-0002']

ZONE = (-1000.0, 1150.0, -900.0, 1250.0)   # x0, x1, z0, z1 of the central zone, metres
ZONE_FADE = 150.0     # the smoothing fades in over this distance inside the zone's edge
LIGHT = 2.0           # sigma of the light blur, in cells
FLOOR_SIGMA = 3.0     # sigma of the floor mean, in cells (30 m, so about 60 m reach)
MAX_RAISE = 0.6       # a floor is never raised by more than this, m, so narrow valleys keep their depth
SLOPE_SIGMA = 3.0     # sigma of the surface the slope is read from, in cells
SLOPE_LO, SLOPE_HI = 0.07, 0.16   # slope (rise/run) at which a cell stops being floor
FLOOR_LO, FLOOR_HI = 27.0, 36.0   # height at which a cell stops being floor, m
HILL_KEEP = 40.0      # metres round a hill's summit left untouched
WATER_KEEP = 50.0     # metres round water outlines left untouched
SITE_KEEP = 60.0      # metres round the measured sites left untouched


def read(name):
    t = open(BASE if name == 'terrain' else os.path.join(CITY, name + '.js'), encoding='utf-8').read()
    return json.loads(t[t.index(',') + 1:t.rindex(')')])


def sstep(v, lo, hi):
    t = np.clip((v - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def blur(a, sigma):
    """Separable Gaussian blur with reflected edges."""
    r = max(1, int(math.ceil(sigma * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        p = np.pad(a, [(r, r) if i == axis else (0, 0) for i in range(2)], mode='reflect')
        out = np.zeros_like(a)
        for i, w in enumerate(k):
            out += w * (p[i:i + a.shape[0]] if axis == 0 else p[:, i:i + a.shape[1]])
        a = out
    return a


def disc(X, Z, points, radius):
    m = np.zeros(X.shape, bool)
    for x, z in points:
        m |= (X - x) ** 2 + (Z - z) ** 2 <= radius ** 2
    return m


def inside(X, Z, poly):
    """Even-odd test of every cell centre against a polygon of [x, z] points."""
    res = np.zeros(X.shape, bool)
    n = len(poly)
    for i in range(n):
        (x1, z1), (x2, z2) = poly[i], poly[(i + 1) % n]
        if z1 == z2:
            continue
        cond = (z1 > Z) != (z2 > Z)
        xc = x1 + (Z - z1) * (x2 - x1) / (z2 - z1)
        res ^= cond & (X < xc)
    return res


def dilate(m, cells):
    out = m.copy()
    for dz in range(-cells, cells + 1):
        for dx in range(-cells, cells + 1):
            if dx * dx + dz * dz > cells * cells:
                continue
            out |= np.roll(np.roll(m, dz, 0), dx, 1)
    return out


terrain = read('terrain')
controls = terrain['controls']
if any(c['name'] == NAME for c in controls):
    sys.exit(NAME + ' is already in the terrain; run build.py first to start again')
cols, rows, cell = terrain['cols'], terrain['rows'], terrain['cellSize']
ox, oz = terrain['originX'], terrain['originZ']
H0 = np.array(terrain['heights'], dtype=float).reshape(rows, cols)
X = ox + cell * np.arange(cols)[None, :] + 0 * np.arange(rows)[:, None]
Z = oz + cell * np.arange(rows)[:, None] + 0 * np.arange(cols)[None, :]

# Where to smooth: the zone, faded at its edge.
x0, x1, z0, z1 = ZONE
edge = np.minimum.reduce([X - x0, x1 - X, Z - z0, z1 - Z])
zone = sstep(edge, 0.0, ZONE_FADE)

# Where not to: summits, water, measured sites.
hills = [r['position'] for r in read('landforms') if r['type'] in ('hill', 'spur')]
keep_hill = disc(X, Z, hills, HILL_KEEP)
water = np.zeros(X.shape, bool)
for r in read('waters'):
    water |= inside(X, Z, r['polygon'])
water = dilate(water, int(round(WATER_KEEP / cell)))
sites = disc(X, Z, [c['at'] for c in controls if c['name'] in ('Pantheon forecourt', 'Area Sacra di Largo Argentina')], SITE_KEEP)
held = blur((keep_hill | water | sites).astype(float), 1.0)
free = zone * (1 - np.clip(held * 1.5, 0, 1))

# 1. Light blur against cell-to-cell noise.
H1 = H0 + free * (blur(H0, LIGHT) - H0)

# 2. Valley floors: low and gentle ground, replaced by the mean of the floor round it.
big = blur(H1, SLOPE_SIGMA)
gz, gx = np.gradient(big, cell)
slope = np.hypot(gx, gz)
floor = (1 - sstep(slope, SLOPE_LO, SLOPE_HI)) * (1 - sstep(big, FLOOR_LO, FLOOR_HI)) * free
mean = blur(H1 * floor, FLOOR_SIGMA) / np.maximum(blur(floor, FLOOR_SIGMA), 1e-9)
reach = np.clip(blur(floor, FLOOR_SIGMA) * 4, 0, 1)    # no floor nearby: keep the ground
H2 = H1 + floor * reach * np.minimum(mean - H1, MAX_RAISE)

diff = H2 - H0
changed = np.abs(diff) > 0.05
rough0 = np.abs(H0 - blur(H0, 2.0))[floor > 0.5].mean()
rough1 = np.abs(H2 - blur(H2, 2.0))[floor > 0.5].mean()
terrain['heights'] = [round(float(v), 1) for v in H2.ravel()]
cx = float(X[changed].mean()) if changed.any() else 0.0
cz = float(Z[changed].mean()) if changed.any() else 0.0
controls.append({
    'name': NAME,
    'kind': 'smooth',
    'at': [round(cx), round(cz)],
    'change': round(float(diff[changed].mean()), 1) if changed.any() else 0.0,
    'sourceIds': SOURCES,
    'notes': 'The radar surface is bumpy by a metre or three on every cell. In a central zone of %d by %d m round the Forum, '
             'Velabrum, Subura, Campus Martius and the Circus valley (fading out over %d m) the ground is blurred over 20 m, and '
             'valley floors (ground under %d to %d m and under %d to %d percent slope) are replaced by the mean of the floor '
             'within about 60 m, which keeps their slow fall and takes out the bumps, and are raised by at most %.1f m. Hills and their slopes, summits, '
             'water outlines and the measured sites of the Campus Martius are left as they were. %d cells changed, mean '
             'bump on the floor %.2f m before and %.2f m after; largest change %.1f m up, %.1f m down.'
             % (x1 - x0, z1 - z0, ZONE_FADE, FLOOR_LO, FLOOR_HI, SLOPE_LO * 100, SLOPE_HI * 100, MAX_RAISE,
                changed.sum(), rough0, rough1, diff.max(), diff.min()),
})
print('%d cells changed; floor bumps %.2f m -> %.2f m; +%.1f / %.1f m' % (changed.sum(), rough0, rough1, diff.max(), diff.min()))
with open(BASE, 'w', encoding='utf-8') as f:
    f.write('Rome.data.define("terrain", %s);\n' % json.dumps(terrain, ensure_ascii=False, separators=(',', ':')))
