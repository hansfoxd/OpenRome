"""lm-0200 Lupercal: the cave of the wolf at the foot of the Palatine.

    blender --background --factory-startup --python models/lm-0200_lupercal_build.py

Builds lm-0200_lupercal_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the ground before the cave (Z = 0), 2 m in front of the rock. +Y is the front, to the south-west and the Circus Maximus.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as H
from lm_common import Sink, Turned
from lm_relief import limb

NAME = 'lm-0200_lupercal'
ROCK, GREEN, STONE, GILT, WATER = 'tufa', 'foliage', 'marble', 'bronze_gilt', 'painted_blue'
C.kit_common.PALETTE.update({'foliage': 0x6f7448, 'painted_blue': 0x56789a})
XS = (-22, -17, -12.5, -8.5, -5, -1.7, 1.7, 5, 8.5, 12.5, 17, 22)
YS = (-2, -5, -9, -13, -17, -21.5, -26)
# the hillside over the cave, metres over the ground before it: the lie of the land before the cave was cut into it
SLOPE = ((0.2, 0.6, 0.7, 0.5, 0.6, 0.8, 0.9, 0.8, 0.8, 0.9, 0.9, 0.8),
        (1.4, 1.2, 1.4, 1.2, 1.1, 1.2, 1.3, 1.2, 1.2, 1.3, 1.3, 1.3),
        (4.0, 3.2, 2.7, 3.1, 2.9, 2.3, 2.3, 2.6, 2.6, 2.1, 2.2, 2.6),
        (7.2, 6.5, 5.8, 5.6, 5.5, 5.1, 4.7, 4.6, 4.6, 4.3, 4.0, 4.2),
        (11.2, 10.5, 9.8, 9.1, 8.7, 8.5, 8.1, 7.6, 7.2, 7.2, 6.9, 6.3),
        (15.4, 15.0, 14.5, 13.2, 12.7, 12.7, 12.3, 11.4, 10.8, 10.7, 10.3, 9.3),
        (18.3, 18.0, 17.5, 16.3, 15.8, 15.7, 15.2, 14.2, 13.6, 13.5, 12.6, 11.7))
FACE, FLOOR = -2.0, 0.5
CAVE = [(-1.7, -2.6), (-3.2, -3.4), (-3.9, -5.0), (-3.4, -6.9), (-1.5, -8.2), (1.0, -8.4), (3.1, -7.4), (3.9, -5.6), (3.2, -3.6), (1.7, -2.6)]


def top(i, j):
    """Height of the rock at the grid point i, j: the slope, thrown up into a crag over the cave."""
    x, y = XS[i], YS[j]
    crag = 6.4 - 0.32 * max(0.0, abs(x) - 4.0) + 0.45 * math.sin(2.1 * i + 1.7 * j) + 0.28 * (FACE - y)
    z = max(SLOPE[j][i] + 0.35, crag if abs(x) < 18 and j < 4 else -9)
    if i in (0, len(XS) - 1) or j == len(YS) - 1:
        z = SLOPE[j][i] - 0.15
    return z


def rock(s, fine=True):
    nx, ny = len(XS), len(YS)
    P = lambda i, j: (XS[i], YS[j], top(i, j))
    for i in range(nx - 1):
        for j in range(ny - 1):
            q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
            for tri in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
                a, b, c = tri
                u, v = [b[k] - a[k] for k in range(3)], [c[k] - a[k] for k in range(3)]
                n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
                n = n if n[2] > 0 else tuple(-w for w in n)
                s.poly(list(tri), n, GREEN if n[2] > 0.72 * math.hypot(*n) else ROCK)
    down = lambda p: (p[0], p[1], p[2] - 9.0)
    for e, i in ((-1, 0), (1, nx - 1)):                     # skirts into the hill
        for j in range(ny - 1):
            s.poly([P(i, j), P(i, j + 1), down(P(i, j + 1)), down(P(i, j))], (e, 0, 0), ROCK)
    for i in range(nx - 1):
        s.poly([P(i, ny - 1), P(i + 1, ny - 1), down(P(i + 1, ny - 1)), down(P(i, ny - 1))], (0, -1, 0), ROCK)
    # the face of the rock with the mouth of the cave
    pts = [(XS[0], -1.6)]
    if fine:
        pts += [(-1.65, -1.6), (-1.65, 2.9)] + [(-1.65 * math.cos(math.pi * k / 6), 2.9 + 1.25 * math.sin(math.pi * k / 6)) for k in range(1, 6)] + [(1.65, 2.9), (1.65, -1.6)]
    pts += [(XS[-1], -1.6)] + [(XS[i], top(i, 0)) for i in range(nx - 1, -1, -1)]
    s.prism(pts, FACE - 0.7, FACE + 0.03, ROCK, ROCK, axis='y')


def cave(s):
    """The inside: a rough ring of rock under a low vault, solid pieces of wall."""
    cx, cy, n = 0.0, -5.5, len(CAVE)
    at = lambda p, f, z: (cx + (p[0] - cx) * f, cy + (p[1] - cy) * f, z)
    g = 0.28
    ins = lambda p: (at(p, 1.0, -0.6), at(p, 1.02, 2.5), at(p, 0.55, 4.1))
    out = lambda p: (at(p, 1.0 + g, -0.6), at(p, 1.02 + g, 2.6), at(p, 0.55 + g, 4.3))
    for i in range(n - 1):                                  # one closed shell from end to end
        p, q = CAVE[i], CAVE[i + 1]
        m = ((p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy)
        for f, e in ((ins, -1), (out, 1)):
            P, Q0 = f(p), f(q)
            for k in (0, 1):
                s.poly([P[k], Q0[k], Q0[k + 1], P[k + 1]], (e * m[0], e * m[1], e * k * 0.6), ROCK)
        s.poly([ins(p)[0], ins(q)[0], out(q)[0], out(p)[0]], (0, 0, -1), ROCK)
        s.poly([ins(p)[2], ins(q)[2], out(q)[2], out(p)[2]], (0, 0, 1), ROCK)
    for p, q, e in ((CAVE[0], CAVE[1], -1), (CAVE[-1], CAVE[-2], -1)):
        s.poly(list(ins(p)) + list(out(p))[::-1], (p[0] - q[0], p[1] - q[1], 0), ROCK)
    K.slab_poly(s, [at(p, 0.7, 0)[:2] for p in CAVE], 3.95, 4.5, ROCK, ROCK)
    K.slab_poly(s, [at(p, 1.1, 0)[:2] for p in CAVE], -0.6, FLOOR, ROCK, ROCK)
    s.box(-1.7, 1.7, -3.2, FACE + 0.02, -0.6, FLOOR + 0.01, ROCK)
    # the spring: water from the back wall into a basin
    Q.frame(s, 1.5, 0.75, 0.25, FLOOR - 0.2, FLOOR + 0.55, STONE, cx=0.3, cy=-7.2)
    cella.box(s, -1.1, 1.7, -7.8, -6.6, FLOOR - 0.2, FLOOR + 0.4, WATER)
    cella.box(s, -0.02, 0.38, -8.05, -7.92, FLOOR + 0.3, 2.3, WATER)


def wolf(s, x, y, z, deg):
    """The bronze wolf with the twins under her."""
    t = Turned(s, x, y, deg)

    def Lb(p, q, a, b, n=6):
        limb(t, p, q, a, b, GILT, n)
    Lb((0, -0.62, z + 0.8), (0, 0.5, z + 0.82), 0.2, 0.24)
    Lb((0, 0.45, z + 0.9), (-0.18, 0.86, z + 1.12), 0.17, 0.14)
    Lb((-0.16, 0.82, z + 1.1), (-0.42, 1.02, z + 0.98), 0.13, 0.07)
    for e in (-1, 1):
        Lb((e * 0.13, 0.42, z + 0.75), (e * 0.13, 0.46, z), 0.08, 0.055, 5)
        Lb((e * 0.13, -0.55, z + 0.75), (e * 0.13, -0.6, z), 0.09, 0.055, 5)
        cella.box(t, *sorted((e * 0.05 - 0.17, e * 0.14 - 0.17)), 0.84, 0.92, z + 1.2, z + 1.38, GILT)
    Lb((0, -0.75, z + 0.85), (0, -0.95, z + 0.35), 0.06, 0.05, 5)
    for y0 in (-0.22, 0.16):
        cella.drum(t, 0.02, y0, 0.12, 0.1, z - 0.02, z + 0.3, GILT, 6)
        cella.drum(t, 0.02, y0, 0.09, 0.08, z + 0.29, z + 0.47, GILT, 6)


def portal(s):
    """The front that Augustus gave the cave: two columns, a beam and a gable."""
    for e in (-1, 1):
        s.box(*sorted((e * 1.7, e * 3.3)), FACE - 0.05, FACE + 1.7, -1.0, FLOOR + 0.02, STONE)
        Q.small_column(s, e * 2.5, FACE + 1.0, FLOOR, 0.55, 4.2, STONE, STONE, n=10)
        s.box(*sorted((e * 1.64, e * 2.05)), FACE - 0.1, FACE + 0.12, FLOOR, 2.95, STONE)
    for k in range(1, 4):                                   # steps up to the cave
        s.box(-1.69, 1.69, FACE - 0.05, FACE + 0.35 * (4 - k) + 0.6, -0.6, FLOOR / 3 * k, STONE)
    z = FLOOR + 4.2
    s.box(-3.1, 3.1, FACE - 0.05, FACE + 1.4, z - 0.02, z + 0.6, STONE)
    H._gable(s, 3.5, FACE - 0.1, FACE + 1.75, z + 0.58, 1.4, 'marble', STONE)
    H.raking(s, 3.5, FACE + 1.75, 1, z + 0.58, 1.4, 0.18, 0.16, STONE)


def build_L0():
    s = Sink()
    s.box(-6.0, 6.0, FACE + 0.02, 7.0, -1.6, 0.0, ROCK, mats={'Z': STONE})
    for k in range(1, 8):                                   # steps down to the street
        s.box(-3.2 - 0.03 * k, 3.2 + 0.03 * k, 6.5, 7.0 + 0.5 * k, -2.8 - 0.05 * k, -0.25 * k, STONE)
    rock(s)
    cave(s)
    portal(s)
    s.box(-3.0, -1.6, -6.1, -4.3, FLOOR - 0.1, FLOOR + 0.7, STONE)
    wolf(s, -2.3, -5.2, FLOOR + 0.68, 0)
    H.altar(s, -3.6, 3.6, 1.2, 0.9, 1.15, STONE, step=STONE)
    s.box(2.95, 4.25, 3.0, 4.2, -0.2, 1.2, STONE)
    cella.figure(s, 3.6, 3.6, 1.18, 2.1, GILT)              # a prince of the house of Augustus
    return s


def build_L1():
    s = Sink()
    s.box(-6.0, 6.0, FACE + 0.02, 7.0, -1.6, 0.0, ROCK, mats={'Z': STONE})
    rock(s, False)
    s.box(-3.1, 3.1, FACE - 0.05, FACE + 1.4, 4.9, 5.6, STONE)
    H._gable(s, 3.5, FACE - 0.1, FACE + 1.75, 5.53, 1.4, 'marble', STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 3500, NAME + '_L1': 300})
