"""lm-0136 Sepulcrum Eurysacis: the tomb of the baker Eurysaces in the fork outside the double arch of the Aqua Claudia, as in AD 210.

    blender --background --factory-startup --python models/lm-0136_sepulcrum_eurysacis_build.py

Builds lm-0136_sepulcrum_eurysacis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the plan on the ground (Z = 0). +Y is the side on the Via Praenestina (north).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_relief as R
from lm_common import Sink

NAME = 'lm-0136_sepulcrum_eurysacis'
AT, TURN = (2546.6, 145.2), math.radians(2.2)               # the record's position and heading: the corners below are plan coordinates
CORNERS = [(2543.1, 142.1), (2540.95, 146.45), (2548.2, 149.65), (2553.6, 142.5)]      # north-west, south-west, south-east, north-east
Z1, Z2, Z3, Z4, Z5, Z6 = 1.1, 4.3, 5.2, 7.9, 8.6, 9.0       # socle, cylinders, inscription, round openings, frieze, cornice
STONE, SOCLE, FINE, DARK = 'travertine', 'tufa', 'marble', 'basalt_dark'


def corners(grow=0.0):
    """The plan in the model's frame, counter-clockwise, moved outwards by `grow`."""
    k, n = math.cos(TURN), math.sin(TURN)
    p = [((x - AT[0]) * k + (z - AT[1]) * n, (x - AT[0]) * n - (z - AT[1]) * k) for x, z in CORNERS]
    if not grow:
        return p
    out = []
    for i in range(4):
        a, b, c = p[i - 1], p[i], p[(i + 1) % 4]
        na, nb = _n(a, b), _n(b, c)
        d = 1 + na[0] * nb[0] + na[1] * nb[1]
        out.append((b[0] + grow * (na[0] + nb[0]) / d, b[1] + grow * (na[1] + nb[1]) / d))
    return out


def _n(a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    m = math.hypot(dx, dy)
    return dy / m, -dx / m


def sides(s):
    """A frame per side: x from the left end of the wall, +Y out of it."""
    p = corners()
    for i, name in enumerate(('west', 'south', 'east', 'north')):
        a, b = p[i], p[(i + 1) % 4]
        L = math.dist(a, b)
        yield name, K.Xf(s, p=b, ex=((a[0] - b[0]) / L, (a[1] - b[1]) / L), ey=_n(a, b)), L


def disc(f, x, z, r, y):
    """A round opening: a dark disc in a raised rim."""
    n = 10
    pt = lambda q, i, yy: (x + q * math.cos(2 * math.pi * i / n), yy, z + q * math.sin(2 * math.pi * i / n))
    f.poly([pt(r, i, y + 0.02) for i in range(n)], (0, 1, 0), DARK)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        f.poly([pt(r, i, y + 0.1), pt(r, i + 1, y + 0.1), pt(r + 0.09, i + 1, y + 0.1), pt(r + 0.09, i, y + 0.1)], (0, 1, 0), STONE)
        f.poly([pt(r, i, y), pt(r, i + 1, y), pt(r, i + 1, y + 0.1), pt(r, i, y + 0.1)], (-math.cos(a), 0, -math.sin(a)), STONE)
        f.poly([pt(r + 0.09, i, y), pt(r + 0.09, i + 1, y), pt(r + 0.09, i + 1, y + 0.1), pt(r + 0.09, i, y + 0.1)], (math.cos(a), 0, math.sin(a)), STONE)


def side(f, name, L):
    y = -0.42                                               # the wall behind cylinders and pilasters
    if name == 'east':                                      # the front with the couple and the basket with her ashes
        m = L / 2
        f.box(m - 1.35, m + 1.35, y - 0.05, -0.12, Z1, Z4, STONE)
        f.box(m - 1.1, m + 1.1, -0.14, -0.05, 1.9, 4.3, FINE)
        t = K.Xf(f, p=(m, -0.06))
        R.person(t, -0.45, 1.95, 2.0, FINE, 'toga')
        R.person(t, 0.5, 1.95, 1.9, FINE, 'dress', turn=-1)
        f.box(m - 1.2, m + 1.2, -0.14, 0.02, 1.7, 1.92, STONE)
        f.box(m - 1.2, m + 1.2, -0.14, 0.02, 4.28, 4.5, STONE)
        f.box(m - 0.9, m + 0.9, -0.14, -0.06, 4.75, 5.6, FINE)
        spans = ((0.55, m - 1.35), (m + 1.35, L - 0.55))
    else:
        spans = ((0.55, L - 0.55),)
    for a, b in spans:
        n = max(1, round((b - a) / 1.95))                   # pairs of cylinders with a flat slab between the pairs
        bay = (b - a) / n
        for i in range(n):
            x0 = a + bay * i
            slab = 0.45 if i < n - 1 else 0.0
            r = (bay - slab) / 4
            for j in range(2):
                c = x0 + r + 2 * r * j
                K.slab_poly(f, [(c + r * math.cos(math.pi * k / 6), y - 0.03 + min(r, 0.42) * math.sin(math.pi * k / 6)) for k in range(7)], Z1, Z2, STONE, STONE)
            if slab:
                f.box(x0 + 4 * r, x0 + bay, y - 0.05, -0.06, Z1, Z2, STONE)
        n = max(1, round((b - a) / 1.15))
        for i in range(n):
            for k in range(3):
                disc(f, a + (b - a) * (i + 0.5) / n, Z3 + 0.5 + 0.86 * k, 0.3, y)
    # the frieze: bakers at their tables, a mill, an oven, the scales
    n = int((L - 0.8) / 0.62)
    for i in range(n):
        x = 0.5 + (L - 1.0) * (i + 0.5) / n
        h = 0.5 - 0.06 * (i % 2)
        if i % 5 == 3:
            f.box(x - 0.3, x + 0.3, -0.16, -0.03, Z4 + 0.08, Z4 + 0.3, FINE, faces='xXYZ')
            f.box(x - 0.18, x + 0.18, -0.16, -0.05, Z4 + 0.3, Z4 + 0.42, FINE, faces='xXYZ')
        else:
            f.box(x - 0.09, x + 0.09, -0.16, -0.04, Z4 + 0.08, Z4 + 0.08 + h * 0.78, FINE, faces='xXYZ')
            f.box(x - 0.06, x + 0.06, -0.16, -0.05, Z4 + 0.08 + h * 0.78, Z4 + 0.08 + h, FINE, faces='xXYZ')
            f.box(*sorted((x, x + (0.24 if i % 3 else -0.24))), -0.16, -0.07, Z4 + 0.3, Z4 + 0.38, FINE, faces='xXYZz')


def pillars(s):
    """The flat slabs that turn the corners, narrower pilasters with their capitals above."""
    for w, g, z0, z1 in ((0.55, 0.0, Z1, Z2), (0.5, -0.14, Z3 - 0.02, Z4), (0.54, -0.05, Z4 - 0.45, Z4 - 0.01)):
        p, q = corners(g), corners(-0.6)
        for i in range(4):
            on = lambda b: tuple(p[i][k] + (b[k] - p[i][k]) * w / math.dist(p[i], b) for k in (0, 1))
            K.slab_poly(s, [on(p[i - 1]), p[i], on(p[(i + 1) % 4]), q[i]], z0, z1, STONE, STONE)


def shell(s, grow=-0.42):
    K.slab_poly(s, corners(0.12), -2.0, Z1, SOCLE, SOCLE)
    K.slab_poly(s, corners(grow), Z1 - 0.05, Z4, STONE, STONE)
    K.slab_poly(s, corners(0.03), Z2, Z3, STONE, STONE)
    K.slab_poly(s, corners(-0.12), Z4 - 0.02, Z5, STONE, FINE)
    K.slab_poly(s, corners(0.28), Z5 - 0.02, Z6, STONE, STONE)
    p = corners(0.2)
    c = [((p[0][0] + p[1][0]) / 2 + 2.2, (p[0][1] + p[1][1]) / 2), ((p[2][0] + p[3][0]) / 2 - 2.6, (p[2][1] + p[3][1]) / 2)]
    z = lambda q: (q[0], q[1], Z6 + 1.1)
    b = lambda q: (q[0], q[1], Z6 - 0.02)
    s.poly([b(p[0]), b(p[1]), z(c[0])], (-1, 0, 1), 'tile')
    s.poly([b(p[1]), b(p[2]), z(c[1]), z(c[0])], (0, -1, 1), 'tile')
    s.poly([b(p[2]), b(p[3]), z(c[1])], (1, 0, 1), 'tile')
    s.poly([b(p[3]), b(p[0]), z(c[0]), z(c[1])], (0, 1, 1), 'tile')
    s.poly([b(q) for q in p], (0, 0, -1), 'tile')


def build_L0():
    s = Sink()
    shell(s)
    pillars(s)
    for name, f, L in sides(s):
        side(f, name, L)
    return s


def build_L1():
    s = Sink()
    shell(s, -0.1)
    for name, f, L in sides(s):
        for k in range(3):
            f.box(0.7, L - 0.7, -0.15, -0.08, Z3 + 0.25 + 0.86 * k, Z3 + 0.7 + 0.86 * k, DARK, faces='xXYZz')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 8000, NAME + '_L1': 800})
