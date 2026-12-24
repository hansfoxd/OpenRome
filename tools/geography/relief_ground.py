#!/usr/bin/env python3
"""Give the Capitoline, the Aventine and the central Campus Martius their right heights.

    python3 relief_ground.py ../..

The radar surface that build.py starts from is wrong in one way on hills and another on the plain. On a small built-up hill
the correction for building cover takes off too much, so both summits of the Capitoline and the river side of the Aventine
came out up to 20 m too low. On the plain a block of tall palaces leaves a false hill: Montecitorio, Piazza Colonna and
the Corso stood at 24 to 38 m, where the ancient ground lay at about 14 to 16 m.

- RAISED: inside each outline the ground is raised to `level` where it is lower, fading out over `fade` metres outside it.
- The Campus Martius: ground above a gently sloping surface (`plain`) is taken down to it. Lower ground is left alone.

Run it after smooth_ground.py, or any time after an outline is added here. Each entry is logged in `controls` and never applied twice. It changes the
ground with nothing built on it (tools/ground/base.js); `node tools/ground.js --write` then lays the city on it.
"""
import json
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter
from shapely import contains_xy, distance, points
from shapely.geometry import Polygon

ROOT = sys.argv[1] if len(sys.argv) > 1 else '../..'
PATH = os.path.join(ROOT, 'tools', 'ground', 'base.js')  # the ground with nothing built on it

RAISED = [
    ('Capitolium raised', [(-288, 48), (-222, -2), (-176, 52), (-182, 86), (-214, 112), (-262, 132), (-280, 110)], 45.0, 36, ['src-0001', 'src-0002'],
     'The southern summit of the Capitoline is raised to 45 m. Published heights for the hill are 46 to 50 m; the radar surface with its correction for buildings gave 38 m.'),
    ('Arx raised', [(-128, -112), (-88, -112), (-66, -92), (-72, -72), (-96, -60), (-126, -66)], 45.0, 34, ['src-0001', 'src-0002'],
     'The northern summit of the Capitoline is raised to 45 m. Published heights are about 49 m; it is kept a little lower so that the ascents stay walkable.'),
    ('Aventine river side raised', [(-300, 812), (-352, 836), (-388, 872), (-402, 930), (-436, 985), (-484, 1034), (-516, 1110), (-528, 1190), (-480, 1262), (-400, 1230),
                                    (-300, 1100), (-215, 1000), (-200, 900), (-232, 822)], 42.0, 30, ['src-0001', 'src-0002'],
     'The plateau at Santa Sabina, Sant\'Alessio and the Priorato is raised to 42 m, with its cliff above the river road. Published heights for the hill are 43 to 47 m; '
     'the radar surface, dragged down by the river and the buildings, gave 22 to 30 m.'),
]
PLAIN = ('Central Campus Martius lowered', ['src-0001', 'src-0002', 'src-0008'],
         'False hills left by tall palaces round Montecitorio, Piazza Colonna and the Corso (up to 38 m) are taken down to a plain at 14.5 m that rises to 15.5 m at the Via Lata '
         'and on towards the Quirinal. The paving of the Pantheon lay 2.5 m under the present square, and the channel of the Aqua Virgo, which stood on arches here, is at about 20 m. '
         'Lower ground is left as it was. Good to about 2 m.')


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def plain(x, z):
    """The highest the ancient ground can have been, in metres; far above the ground outside the plain."""
    level = np.interp(x, [-880, -800, -450, -300, -150, -60, 0, 60], [17.0, 14.5, 14.5, 15.5, 18.0, 22.0, 28.0, 60.0])
    level = level + 0.08 * np.maximum(0, z + 480) * np.clip((x + 330) / 150, 0, 1) + 0.08 * np.maximum(0, z + 300) + 0.04 * np.maximum(0, -1150 - z)
    level = level + 0.2 * np.maximum(0, -1100 - z) * np.clip((x + 280) / 80, 0, 1)      # the foot of the Pincian
    return level + 0.3 * np.maximum(0, -900 - x)


text = open(PATH, encoding='utf-8').read()
terrain = json.loads(text[text.index(',') + 1:text.rindex(')')])
rows, cols, cell = terrain['rows'], terrain['cols'], terrain['cellSize']
H = np.array(terrain['heights'], float).reshape(rows, cols)
X, Z = np.meshgrid(terrain['originX'] + cell * np.arange(cols), terrain['originZ'] + cell * np.arange(rows))
log = terrain['controls']
known = {c['name'] for c in log}


def record(name, new, sources, notes, kind):
    d = new - H
    at = np.unravel_index(np.argmax(np.abs(d)), d.shape)
    n = np.abs(d) > 0.05
    log.append({'name': name, 'kind': kind, 'at': [round(float(X[at])), round(float(Z[at]))], 'change': round(float(d[n].mean()), 1), 'sourceIds': sources,
                'notes': '%s Largest change %+.1f m.' % (notes, float(d[at]))})
    print('%s: %d cells, mean %+.1f, largest %+.1f m' % (name, n.sum(), d[n].mean(), d[at]))
    return new


for name, outline, level, fade, sources, notes in RAISED:
    if name in known:
        continue
    poly = Polygon(outline)
    out = np.where(contains_xy(poly, X, Z), 0.0, distance(poly, points(X, Z)))
    H = record(name, H + np.maximum(0, level - H) * (1 - smooth(out / fade)), sources, notes, 'raise')
if PLAIN[0] not in known:
    cap = plain(X, Z)
    new = np.minimum(H, cap)
    cut = H - new
    soft = np.minimum(H, gaussian_filter(new, 1.0))      # no crease where the cut begins
    H = record(PLAIN[0], np.where(gaussian_filter((cut > 0.05).astype(float), 1.0) > 0.05, soft, H), PLAIN[1], PLAIN[2], 'lower')

terrain['heights'] = [round(float(v), 1) for v in H.ravel()]
with open(PATH, 'w', encoding='utf-8') as f:
    f.write('Rome.data.define("terrain", %s);\n' % json.dumps(terrain, ensure_ascii=False, separators=(',', ':')))
