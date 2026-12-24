"""lm-0036 Stadium Domitiani: Domitian's stadium for athletics in the northern Campus Martius (the shape of Piazza Navona),
a two-tier arcaded travertine outer wall with an attic, a stepped solid cavea round a sand arena, a semicircular north end
and a flat south end with two entrance galleries, as in AD 211.

    blender --background --factory-startup --python models/lm-0036_stadium_domitiani_build.py

Builds lm-0036_stadium_domitiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the outline on the ground (Z = 0). +Y is the rounded (sphendone) end; the flat end with the galleries is at -Y.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_ways as W
from lm_common import Sink, wall

NAME = 'lm-0036_stadium_domitiani'
R = 53.0                       # outer half width = radius of the rounded end (106 m across, Wikipedia)
YE = -137.5                    # flat end (275 m long, Wikipedia)
YC = YE + 275.0 - R            # centre of the rounded end
N = 24                         # facets of the rounded end
WALL = 3.0                     # depth of the arcade wall
T1, T2, TA = 10.0, 20.0, 25.0  # top of the lower tier, the upper tier and the attic
ARENA_D = 28.0                 # cavea depth: arena 50 m wide, 219 m long (est)
BAYS = 32
OPEN, SPRING = 2.0, 5.5        # half width and springing of an arch in a tier


def outline(d):
    """The plan outline pulled in by d metres (negative = pushed out): flat end, two sides, rounded end of N facets."""
    r = R - d
    ye = YE + d
    return [(r, ye)] + [(r * math.cos(math.pi * k / N), YC + r * math.sin(math.pi * k / N)) for k in range(N + 1)] + [(-r, ye)]


def ring_poly(s, o, i, z0, z1, top, side, ways=None):
    """A closed ring between the convex outlines o (outer) and i (inner, same vertex count), from z0 to z1.
    ways: {side k: (point, half width, height)}, passages through the ring."""
    n = len(o)
    cx = sum(p[0] for p in o) / n
    cy = sum(p[1] for p in o) / n
    for k in range(n):
        a, b, c, d = o[k], o[(k + 1) % n], i[(k + 1) % n], i[k]
        if ways and k in ways:
            W.segment(s, a, b, c, d, z0, z1, [(*ways[k], None)], side, side, top, side)
            continue
        mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
        s.poly([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], (mx, my, 0), side)
        s.poly([(d[0], d[1], z0), (c[0], c[1], z0), (c[0], c[1], z1), (d[0], d[1], z1)], (-mx, -my, 0), side)
        s.poly([(a[0], a[1], z1), (b[0], b[1], z1), (c[0], c[1], z1), (d[0], d[1], z1)], (0, 0, 1), top)
        s.poly([(a[0], a[1], z0), (b[0], b[1], z0), (c[0], c[1], z0), (d[0], d[1], z0)], (0, 0, -1), side)


def side_notches(zb):
    bw = (YC - YE) / BAYS
    return [(YE + bw * (k + 0.5) - OPEN, YE + bw * (k + 0.5) + OPEN, zb + SPRING, True) for k in range(BAYS)]


def facade(s):
    # Upper courses are inset 0.1 m and start 0.1 m low, so courses overlap and no two shells share an edge.
    # straight flanks: three courses, arched in the two lower
    for sx in (-1, 1):
        x0, x1 = (R - WALL, R) if sx > 0 else (-R, -R + WALL)
        wall(s, YE, YC, 0.0, T1, side_notches(0.0), x0, x1, 'travertine', axis='y')
        wall(s, YE, YC, T1 - 0.1, T2, side_notches(T1 - 0.1), x0 + 0.1, x1 - 0.1, 'travertine', axis='y')
        wall(s, YE, YC, T2 - 0.1, TA, [], x0 + 0.1, x1 - 0.1, 'travertine', axis='y')
    # rounded end: one arched bay to a facet
    xf = K.Xf(s, p=(0.0, YC))
    ro = R * math.cos(math.pi / (2 * N))
    ri = (R - WALL) * math.cos(math.pi / (2 * N))
    hw = R * math.sin(math.pi / (2 * N))
    for k in range(N):
        phi = math.pi * (k + 0.5) / N
        for zb, zt, op, inset in ((0.0, T1, True, 0.0), (T1 - 0.1, T2, True, 0.1), (T2 - 0.1, TA, False, 0.1)):
            sec = K.bay_sec(hw - inset, zb, zt, OPEN if op else None, zb + SPRING)
            K.bay(xf, sec, phi, ro - inset, ri + inset, 'travertine')
    # cornice courses all round (flanks, flat end and rounded end), 0.3 m proud
    for z0, z1 in ((T1, T1 + 0.6), (T2, T2 + 0.6), (TA, TA + 1.0)):
        ring_poly(s, outline(-0.3), outline(WALL - 0.5), z0, z1, 'travertine', 'travertine')
    # flat south end: a lower arcade between two entrance galleries, one higher than the other
    bw = 2 * R / 15
    nots = lambda zb: [(-R + bw * (k + 0.5) - OPEN, -R + bw * (k + 0.5) + OPEN, zb + SPRING, True) for k in range(15)]
    wall(s, -R, R, 0.0, T1, nots(0.0), YE, YE + WALL, 'travertine', axis='x')
    wall(s, -R + 0.1, R - 0.1, T1 - 0.1, T2, nots(T1 - 0.1), YE + 0.1, YE + WALL - 0.1, 'travertine', axis='x')
    wall(s, -R + 0.1, R - 0.1, T2 - 0.1, TA, [], YE + 0.1, YE + WALL - 0.1, 'travertine', axis='x')
    for gx, gh in ((-26.0, 14.0), (26.0, 17.0)):
        wall(s, gx - 8, gx + 8, 0.0, gh, [(gx - 3.0, gx + 3.0, 6.5, True)], YE - 5.0, YE - 0.2, 'travertine', axis='x')
        s.gbox(gx - 8.3, gx + 8.3, YE - 5.3, YE + 0.2, gh, gh + 0.8, 'travertine')


def gates():
    """The passages to the arena, under the lowest seats (est): on the axis at the flat end and at the rounded one, and in the middle of
    either flank, each behind an arch of the outer wall. Keys are sides of outline(): 0 right flank, 1 to N the bays, N + 1 left, N + 2 flat."""
    bw = (YC - YE) / BAYS
    ym, h = YE + bw * (BAYS / 2 + 0.5), 3.5
    phi = math.pi * (N // 2 + 0.5) / N
    return {0: ((R, ym), 1.9, h), 1 + N // 2: ((R * math.cos(phi), YC + R * math.sin(phi)), 1.3, h), N + 1: ((-R, ym), 1.9, h),
            N + 2: ((0.0, YE), 1.9, h)}


def cavea(s):
    steps = ((2.9, ARENA_D, 4.5), (2.87, 24.0, 9.0), (2.84, 20.0, 13.5), (2.81, 16.0, 18.0), (2.78, 12.0, 22.0), (2.75, 8.0, 24.0))
    for k, (do, di, z) in enumerate(steps):
        ring_poly(s, outline(do), outline(di), 0.0 if k == 0 else 4.4, z, 'marble', 'marble' if k == 0 else 'travertine', ways=None if k else gates())


def build_L0():
    s = Sink()
    K.slab_poly(s, outline(-1.0), -1.5, 0.0, 'travertine', 'tufa')            # footing, top at the ground
    K.slab_poly(s, outline(ARENA_D - 0.2), 0.0, 0.2, 'sand', 'sand')                # the arena
    cavea(s)
    facade(s)
    return s


def build_L1():
    s = Sink()
    K.slab_poly(s, outline(-1.0), -1.5, 0.0, 'travertine', 'tufa')
    K.slab_poly(s, outline(ARENA_D - 0.2), 0.0, 0.2, 'sand', 'sand')
    ring_poly(s, outline(1.0), outline(ARENA_D), 0.0, 4.5, 'marble', 'travertine')
    ring_poly(s, outline(0.0), outline(10.0), 0.0, TA + 1.0, 'travertine', 'travertine')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
