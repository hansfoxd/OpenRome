"""K22 pocket square: the tree, tree pit and plain base.

    blender --background --factory-startup --python models/K22_pocket_square_build.py
    python3 tools/models/convert.py --strict --allow-open models/K22_pocket_square.glb

The paving, kerb and skirt are a generator (src/world/edgefill.js). Origin on the ground at the centre.
  K22_tree_fig   10-sided trunk 0.4 across and 2.2 high, crown of two faceted lumps 5 across, 6 high in all (est).
  K22_tree_pit   square kerb 1.8 outside, 0.3 wide, 0.3 high (est).
  K22_base       plain base 0.9 square, 1.5 high, with a 0.15 step and cap; no statue, no inscription (est).
Bottoms below ground are open.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run


def lump(cx, cy, cz, rx, ry, rz, n, seed):
    """Points on a squashed ellipsoid, jittered by a fixed sequence, for a faceted crown."""
    pts = []
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(1 - z * z)
        a = golden * i + seed
        j = 0.85 + 0.3 * ((math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1)
        pts.append((cx + rx * r * math.cos(a) * j, cy + ry * r * math.sin(a) * j, cz + rz * z * j))
    return pts


def tree():
    s = Sink()
    s.lathe(0, 0, [(0.22, -0.1), (0.2, 1.6), (0.15, 3.0)], 'timber')
    s.hull(lump(0.3, 0.2, 3.9, 2.4, 2.2, 1.5, 26, 0.7), 'foliage')
    s.hull(lump(-0.5, -0.4, 4.6, 1.7, 1.6, 1.35, 20, 2.1), 'foliage')
    return s


def tree_pit():
    s = Sink()
    o, i, h = 0.9, 0.6, 0.3
    outer = [(-o, -o), (o, -o), (o, o), (-o, o)]
    inner = [(-i, -i), (i, -i), (i, i), (-i, i)]
    for k in range(4):
        a, b = outer[k], outer[(k + 1) % 4]
        c, d = inner[k], inner[(k + 1) % 4]
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        s.poly([(a[0], a[1], -0.1), (b[0], b[1], -0.1), (b[0], b[1], h), (a[0], a[1], h)], (mx, my, 0), 'travertine')
        s.poly([(c[0], c[1], -0.1), (d[0], d[1], -0.1), (d[0], d[1], h), (c[0], c[1], h)], (-mx, -my, 0), 'travertine')
        s.poly([(a[0], a[1], h), (b[0], b[1], h), (d[0], d[1], h), (c[0], c[1], h)], (0, 0, 1), 'travertine')
    return s


def base():
    s = Sink()
    s.box(-0.6, 0.6, -0.6, 0.6, -0.3, 0.15, 'travertine', 'xXyYZ')
    s.box(-0.45, 0.45, -0.45, 0.45, 0.1, 1.38, 'travertine', 'xXyY')
    s.box(-0.52, 0.52, -0.52, 0.52, 1.35, 1.5, 'marble', 'xXyYZz')
    return s


run('K22_pocket_square', {
    'K22_tree_fig': tree(),
    'K22_tree_pit': tree_pit(),
    'K22_base': base(),
}, HERE, budget={'K22_tree_fig': 300, 'K22_tree_pit': 30, 'K22_base': 40})
