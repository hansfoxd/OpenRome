"""lm-0153 the giant temple on the Quirinal (Serapis, or Hercules and Dionysus), built under the Severans, with its precinct and the great
double stairs down the hill.

    blender --background --factory-startup --python models/lm-0153_templum_quirinale_build.py

Builds lm-0153_templum_quirinale_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is the front, east, to the Alta Semita; the stairs go down behind the
temple, on -Y, to the plain.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_baths_common as B
import lm_cella as cella
import lm_figures as G
import lm_forum_common as F
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0153_templum_quirinale'
PX, PY = 49.0, 67.5                        # half the precinct: 98 by 135
DEEP = -25.0                               # how far the terrace walls go down
# the temple
SX, YF, YB = 28.0, 24.2, -57.0             # half width of the floor, its front and back edge
STEPS, RISE, TREAD = 7, 0.3, 0.4           # seven steps round three sides
PT = STEPS * RISE
NF, CX = 12, 26.7                          # columns on the front, half width of their axes
P = 2 * CX / (NF - 1)
NS, PS, YC = 14, 5.3, 22.9                 # columns along the sides, their spacing (est), the axis of the front row
D, H = 1.95, 21.17                         # the great order
ARCH, FRIEZE, CORN = 1.7, 1.4, 1.73        # 4.83 in all
ZA = PT + H
ZE = ZA + ARCH + FRIEZE + CORN
GABLE = 11.6
CH = CX - 2 * P + 0.9                      # half width of the cella: in line with the third column
CY0, CY1 = -50.0, 8.0
# the stairs
YT = -73.0                                 # edge of the terrace over them
N = 69                                     # risers of 0.3
DROP = N * 0.3
RUN = 0.76                                 # tread of the outer flights
YL = YT - N * RUN                          # their foot
COURT, INNER, OUTER, SIDE = 12.0, (13.2, 20.6), (21.8, 28.6), 30.2


def order(s, x, y, z, d, h, n=12, shaft='marble', cap='marble'):
    """A column of the great order: square foot, swelling base, tapering shaft, capital with two rings of leaves, abacus."""
    r = d / 2
    s.box(x - 0.72 * d, x + 0.72 * d, y - 0.72 * d, y + 0.72 * d, z - 0.05, z + 0.16 * d, cap)
    cella.drum(s, x, y, 0.69 * d, 0.6 * d, z + 0.15 * d, z + 0.34 * d, cap, n)
    cella.drum(s, x, y, 0.62 * d, 0.52 * d, z + 0.33 * d, z + 0.5 * d, cap, n)
    zc = z + h - 1.12 * d
    cella.drum(s, x, y, r, r * 0.97, z + 0.48 * d, z + h * 0.4, shaft, n)
    cella.drum(s, x, y, r * 0.968, r * 0.86, z + h * 0.4 - 0.02, zc + 0.02, shaft, n)
    cella.drum(s, x, y, r * 0.9, r * 1.12, zc, zc + 0.42 * d, cap, 8)
    cella.drum(s, x, y, r * 0.95, r * 1.24, zc + 0.4 * d, zc + 0.72 * d, cap, 8)
    cella.drum(s, x, y, r * 0.95, r * 1.42, zc + 0.7 * d, zc + 0.97 * d, cap, 8)
    s.box(x - 0.71 * d, x + 0.71 * d, y - 0.71 * d, y + 0.71 * d, zc + 0.95 * d, z + h + 0.03, cap)


def pilaster(s, x0, x1, y0, y1, z, h, mat='marble'):
    s.box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, z - 0.05, z + 0.9, mat)
    s.box(x0, x1, y0, y1, z, z + h, mat)
    s.box(x0 - 0.2, x1 + 0.2, y0 - 0.2, y1 + 0.2, z + h - 1.9, z + h + 0.02, mat)


def temple(s, fine=True):
    for k in range(STEPS):                                                   # the steps run round the front and both sides
        o = (STEPS - 1 - k) * TREAD
        s.box(-SX - o, SX + o, YB, YF + o, -1.0 if k == 0 else RISE * k - 0.05, RISE * (k + 1), 'marble')
    xs = [-CX + i * P for i in range(NF)]
    yb = YC - (NS - 1) * PS
    if fine:
        for x in xs:
            order(s, x, YC, PT, D, H)
        for j in range(1, NS):
            for x in (-CX, CX):
                order(s, x, YC - j * PS, PT, D, H)
        for i in (2, 4, 7, 9):                                               # the eight columns of the porch, in pairs
            for k in (1, 2):
                order(s, xs[i], YC - k * P, PT, D, H)
    # the rear: a wall of peperino across the whole width, faced with pilasters, closing the walks along the sides
    s.box(-SX + 0.35, SX - 0.35, YB + 0.3, CY0 + 0.5, PT - 0.1, ZA + 0.05, 'tufa')
    if fine:
        for i in range(NF):
            pilaster(s, xs[i] - 0.85, xs[i] + 0.85, YB + 0.05, YB + 0.6, PT, H)
        for sx in (-1, 1):
            for y in (YB + 0.9, CY0 - 0.3):
                a, b = sorted((sx * (CX - 0.6), sx * (SX - 0.05)))
                pilaster(s, a, b, y - 0.8, y + 0.8, PT, H)
        s.box(-SX - 0.05, SX + 0.05, YB - 0.05, YB + 0.5, PT - 0.7, PT + 0.02, 'marble')
    ring(s, fine)
    roof(s, fine)
    if not fine:
        s.box(-CH, CH, CY0, CY1, PT - 0.05, ZA + 0.05, 'marble')
        return
    lid = ZA + ARCH - 0.05                                                    # ceilings of the walks and the porch
    for a, b, c, d in ((-CX, CX, CY1 - 0.3, YC), (-CX, -CH + 0.2, CY0, CY1 - 0.32), (CH - 0.2, CX, CY0, CY1 - 0.32)):
        s.box(a, b, c, d, lid, lid + 0.4, 'marble')
        n, m = max(1, int((b - a) / P)), max(1, int((d - c) / P))
        for i in range(n):
            for j in range(m):
                x, y = a + (b - a) * (i + 0.5) / n, c + (d - c) * (j + 0.5) / m
                s.poly([(x - 1.2, y - 1.2, lid - 0.03), (x + 1.2, y - 1.2, lid - 0.03), (x + 1.2, y + 1.2, lid - 0.03), (x - 1.2, y + 1.2, lid - 0.03)], (0, 0, -1), 'bronze_gilt')
    inside(s)


def ring(s, fine):
    """Architrave, frieze and cornice round the whole temple."""
    y0, y1 = YB + 0.75, YC
    for w, z0, z1 in ((0.88, ZA, ZA + 0.8), (0.95, ZA + 0.78, ZA + ARCH), (0.82, ZA + ARCH - 0.02, ZA + ARCH + FRIEZE), (1.3, ZA + ARCH + FRIEZE - 0.02, ZE - 0.9), (2.15, ZE - 0.92, ZE)):
        if not fine and w in (0.88, 0.95, 1.3):
            continue
        a = ZA - 0.03 if not fine and w == 0.82 else z0
        s.box(-CX - w, CX + w, y1 - 0.8, y1 + w, a, z1, 'marble')
        s.box(-CX - w, CX + w, y0 - w, y0 + 0.8, a, z1, 'marble')
        for sx in (-1, 1):
            c, d = sorted((sx * (CX - 0.8), sx * (CX + w)))
            s.box(c, d, y0 + 0.78, y1 - 0.78, a, z1, 'marble')
    if fine:                                                                 # blocks under the cornice
        z0, z1 = ZE - 1.32, ZE - 0.9
        for i in range(2 * NF - 1):
            x = -CX + i * P / 2
            s.box(x - 0.42, x + 0.42, y1 + 1.2, y1 + 2.0, z0, z1, 'marble')
            s.box(x - 0.42, x + 0.42, y0 - 2.0, y0 - 1.2, z0, z1, 'marble')
        n = 30
        for i in range(n):
            y = y0 + (y1 - y0) * i / (n - 1)
            for sx in (-1, 1):
                a, b = sorted((sx * (CX + 1.2), sx * (CX + 2.0)))
                s.box(a, b, y - 0.42, y + 0.42, z0, z1, 'marble')


def roof(s, fine):
    ex, ya, yb = CX + 2.3, YB - 1.2, YC + 1.9
    s.prism([(-ex, ZE - 0.05), (ex, ZE - 0.05), (0.0, ZE + GABLE)], ya + 0.9, yb - 1.1, ['marble', 'tile', 'tile'], 'marble', axis='y')
    l = math.hypot(ex, GABLE)
    ux, uz, t = ex / l, GABLE / l, 1.25
    for y0, y1 in ((yb - 1.3, yb), (ya, ya + 1.1)):                           # the sloping cornices of the gables
        for sx in (-1, 1):
            s.prism([(sx * ex, ZE - 0.02), (0.0, ZE + GABLE + 0.35), (0.0, ZE + GABLE + 0.35 - t / ux), (sx * (ex - t / uz), ZE - 0.02)], y0, y1, 'marble', 'marble', axis='y')
        s.box(-1.4, 1.4, y0 + 0.05, y1 - 0.05, ZE + GABLE - 0.4, ZE + GABLE + 1.0, 'marble')
        for sx in (-1, 1):
            s.box(sx * (ex - 1.2) - 1.0, sx * (ex - 1.2) + 1.0, y0 + 0.05, y1 - 0.05, ZE - 0.1, ZE + 1.5, 'marble')
    if not fine:
        return
    for k in range(1, 9):                                                    # rows of tiles, and the ridge
        for sx in (-1, 1):
            u = k / 9.0
            x, z = sx * ex * u, ZE + GABLE * (1 - u)
            s.prism([(x - 0.14, z - 0.1), (x + 0.14, z - 0.1), (x + 0.14, z + 0.22), (x - 0.14, z + 0.22)], ya + 1.0, yb - 1.2, 'tile', 'tile', axis='y')
    s.box(-0.45, 0.45, ya + 1.05, yb - 1.25, ZE + GABLE - 0.3, ZE + GABLE + 0.45, 'tile')
    for y, deg in ((yb - 1.1, 0), (ya + 0.9, 180)):                            # the god's head in rays, between eagles
        t = Turned(s, 0, y, deg)
        z = ZE + 4.1
        R.shield(t, 0, z, 5.2, 5.2, 'bronze_gilt', 'marble', y=0.0)
        for i in range(12):
            a = 2 * math.pi * i / 12
            G.limb(t, (2.5 * math.cos(a), 0.05, z + 2.5 * math.sin(a)), (3.5 * math.cos(a), 0.05, z + 3.5 * math.sin(a)), 0.2, 0.03, 'bronze_gilt', 4)
        G.limb(t, (0, 0.05, z - 1.5), (0, 0.3, z - 0.3), 1.2, 0.55, 'marble', 8)
        G.limb(t, (0, 0.3, z - 0.5), (0, 0.35, z + 0.8), 0.7, 0.62, 'marble', 8)
        G.limb(t, (0, 0.3, z + 0.75), (0, 0.3, z + 1.7), 0.5, 0.68, 'marble', 8)
        for sx in (-1, 1):
            R.eagle(t, sx * 8.2, ZE + 1.1, 5.0, 'marble', y=0.1)
            G.limb(t, (sx * 13.5, 0.15, ZE + 0.7), (sx * 17.0, 0.15, ZE + 0.7), 0.75, 0.5, 'marble', 7)
            G.limb(t, (sx * 13.8, 0.15, ZE + 0.7), (sx * 13.0, 0.15, ZE + 2.3), 0.7, 0.45, 'marble', 7)
            G.limb(t, (sx * 13.0, 0.15, ZE + 2.2), (sx * 12.8, 0.15, ZE + 3.0), 0.35, 0.33, 'marble', 7)
            G.limb(t, (sx * 16.6, 0.15, ZE + 0.7), (sx * 19.0, 0.15, ZE + 0.5), 0.42, 0.25, 'marble', 6)
        for x, z0, k in ((0, ZE + GABLE + 0.95, 4.6), (-ex + 1.2, ZE + 1.45, 3.6), (ex - 1.2, ZE + 1.45, 3.6)):
            cella.figure(Turned(s, x, y + (0.5 if deg == 0 else -0.5), deg), 0, 0, z0, k, 'bronze_gilt')


def inside(s):
    top = ZA + 0.02
    cella.room(s, CH, CY0, CY1, PT, top, (6.4, 13.0), t=1.7, wall='marble', inner='marble', floor='marble', ceiling='tile', trim='marble', leaf='bronze_gilt', image=None)
    for y, k in ((CY1, 1),):                                                 # corners of the porch
        for sx in (-1, 1):
            pilaster(s, *sorted((sx * (CH - 1.75), sx * (CH + 0.06))), y - 1.2, y + 0.3, PT, H - 0.02)
    hx = CH - 1.7
    y0, y1 = CY0 + 1.7, CY1 - 1.7
    n = 10
    for sx in (-1, 1):                                                       # two storeys of columns along the walls
        x = sx * (hx - 3.4)
        for i in range(n):
            y = y0 + 3.0 + (y1 - y0 - 6.0) * i / (n - 1)
            for z, d, h, m in ((PT + 0.06, 1.05, 10.0, 'marble_giallo'), (PT + 11.35, 0.8, 7.0, 'marble_giallo')):
                s.box(x - 0.7 * d, x + 0.7 * d, y - 0.7 * d, y + 0.7 * d, z - 0.02, z + 0.35, 'marble')
                cella.drum(s, x, y, d / 2, d * 0.43, z + 0.33, z + h - 0.7, m, 10)
                cella.drum(s, x, y, d * 0.46, d * 0.68, z + h - 0.72, z + h - 0.15, 'marble', 8)
                s.box(x - 0.7 * d, x + 0.7 * d, y - 0.7 * d, y + 0.7 * d, z + h - 0.17, z + h + 0.03, 'marble')
        a, b = sorted((sx * (hx + 0.1), sx * (hx - 4.05)))
        s.box(a, b, y0 - 0.05, y1 + 0.05, PT + 10.05, PT + 11.4, 'marble')
        s.box(a, b, y0 - 0.05, y1 + 0.05, PT + 18.35, top - 0.45, 'marble')
        for i in range(n - 1):                                               # statues between them
            if i % 2:
                y = y0 + 3.0 + (y1 - y0 - 6.0) * (i + 0.5) / (n - 1)
                x = sx * (hx - 1.0)
                s.box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, PT, PT + 1.5, 'marble_giallo')
                cella.figure(Turned(s, x, y, 90 * sx), 0, 0, PT + 1.48, 3.0, 'marble')
    # Serapis enthroned, a basket on his head, the three-headed dog at his knee
    yg = y0 + 5.6
    s.box(-5.2, 5.2, y0 + 0.2, yg + 4.6, PT, PT + 2.0, 'marble')
    s.box(-5.45, 5.45, y0 + 0.15, yg + 4.85, PT + 1.7, PT + 2.05, 'marble_giallo')
    q = Turned(s, 0, yg, 0)
    cella.enthroned(q, 0, 0, PT + 2.0, 9.6, 'marble', 'bronze_gilt')
    cella.drum(q, 0, -0.7, 0.62, 0.95, PT + 11.5, PT + 12.9, 'bronze_gilt', 10)
    G.limb(q, (3.6, 1.2, PT + 3.4), (3.6, 3.0, PT + 3.8), 0.6, 0.7, 'marble', 7)
    for i, a in enumerate((-0.5, 0.0, 0.5)):
        G.limb(q, (3.6 + a * 0.6, 2.8, PT + 4.0), (3.6 + a * 1.6, 3.8, PT + 4.9 + (0.3 if i == 1 else 0)), 0.36, 0.3, 'marble', 6)
    for x in (3.2, 4.0):
        for y in (1.3, 2.9):
            G.limb(q, (x, y, PT + 2.02), (x, y, PT + 3.4), 0.18, 0.24, 'marble', 5)


def precinct(s, fine=True):
    s.box(-PX, PX, -PY, PY, DEEP, 0.0, 'tufa', mats={'Z': 'travertine'})
    if not fine:
        for sx in (-1, 1):
            a, b = sorted((sx * 41.6, sx * PX))
            s.box(a, b, -PY, PY, -0.05, 10.5, 'tufa', mats={'Z': 'tile'})
        s.box(-41.7, 41.7, -PY, -PY + 7.4, -0.05, 10.5, 'tufa', mats={'Z': 'tile'})
        for sx in (-1, 1):
            a, b = sorted((sx * 9.0, sx * 41.7))
            s.box(a, b, PY - 7.4, PY, -0.05, 10.5, 'tufa', mats={'Z': 'tile'})
        return
    q = dict(d=0.95, h=7.6, wall_h=12.0, wall_t=1.3, floor_in=0.04)
    hx, hy, dp = 41.0, 59.5, 8.0
    for sx in (-1, 1):
        F.portico(s, hx, PX - 0.02, -PY + 0.02, PY - 0.02, sx, (hx + 1.0,), 4.4, **q)
    rear = B.along_x(s, 0, 0)
    doors = [(-28, -22.4, 4.2, True), (-19.7, -14.1, 4.2, True), (-3.2, 3.2, 5.0, True), (14.1, 19.7, 4.2, True), (22.4, 28, 4.2, True)]
    F.portico(rear, hy, PY, -hx, hx, -1, (hy + 1.0,), 4.4, notches=doors, **q)
    F.portico(rear, hy, PY, -hx, hx, 1, (hy + 1.0,), 4.4, gate=9.0, gate_d=6.7, **q)
    for sx in (-1, 1):                                                        # the ends of the walks along the sides
        a, b = sorted((sx * (hx + 0.1), sx * (PX - 0.5)))
        for y in (-PY + 0.03, PY - 1.27):
            s.box(a, b, y, y + 1.24, 0.1, 9.9, 'tufa')
            t = [(sx * (hx + 0.1), 9.85), (sx * (PX - 0.5), 9.85), (sx * (PX - 0.5), 11.75)]
            s.prism(t if sx > 0 else t[::-1], y + 0.02, y + 1.22, 'tufa', 'tufa', axis='y')
    # the gate: four great columns under a gable, steps down to the street, the two tamers of horses beside it
    s.box(-9.6, 9.6, PY - 8.2, PY + 3.2, -1.0, 0.31, 'travertine')
    for k in range(10):
        s.box(-13.0 - 0.02 * k, 13.0 + 0.02 * k, PY - 1.0, PY + 3.2 + 0.42 * (k + 1), -6.0, 0.31 - 0.3 * (k + 1), 'travertine')
    for y in (PY + 1.6, PY - 7.2):
        for x in (-7.8, -3.0, 3.0, 7.8):
            order(s, x, y, 0.3, 1.15, 10.4, 10)
    for sx in (-1, 1):
        a, b = sorted((sx * 8.3, sx * 9.4))
        s.box(a, b, PY - 6.0, PY + 0.4, 0.2, 10.75, 'tufa')
    s.box(-9.0, 9.0, PY - 8.2, PY + 2.6, 10.68, 12.5, 'marble')
    s.box(-9.7, 9.7, PY - 8.9, PY + 3.3, 12.45, 13.2, 'marble')
    s.prism([(-9.9, 13.15), (9.9, 13.15), (0.0, 17.0)], PY - 8.9, PY + 3.4, ['marble', 'tile', 'tile'], 'marble', axis='y')
    for sx in (-1, 1):
        tamer(Turned(s, sx * 17.0, PY + 4.0, 0, flip=sx < 0), -6.0)
    # altar before the temple
    s.box(-4.5, 4.5, 38.0, 43.5, -0.5, 0.45, 'marble')
    s.box(-3.9, 3.9, 38.6, 42.9, 0.4, 0.8, 'marble')
    s.box(-2.8, 2.8, 39.4, 42.1, 0.75, 2.5, 'marble')
    s.box(-3.1, 3.1, 39.1, 42.4, 2.45, 2.75, 'marble')
    for sx in (-1, 1):
        G.limb(s, (sx * 2.75, 39.5, 2.95), (sx * 2.75, 42.0, 2.95), 0.26, 0.26, 'marble', 7)


def tamer(s, foot):
    """A naked youth, 5.6 m tall, holding a rearing horse; on a base that reaches down to `foot`."""
    b = lambda x0, x1, y0, y1, z0, z1, m='marble': cella.box(s, x0, x1, y0, y1, z0, z1, m)
    b(-2.6, 2.6, -1.6, 1.6, foot, 2.6, 'travertine')
    b(-2.8, 2.8, -1.8, 1.8, 2.55, 2.95)
    z = 2.93
    L = lambda p, q, rp, rq, n=7: G.limb(s, (p[0], p[1], z + p[2]), (q[0], q[1], z + q[2]), rp, rq, 'marble', n)
    L((-1.7, 0.4, 0), (-1.25, 0.2, 2.75), 0.24, 0.42)
    L((-0.45, -0.3, 0), (-0.85, 0.0, 2.75), 0.24, 0.42)
    L((-1.05, 0.1, 2.5), (-1.0, 0.15, 3.35), 0.62, 0.56)
    L((-1.0, 0.15, 3.3), (-0.9, 0.15, 4.35), 0.55, 0.74)
    L((-0.9, 0.15, 4.3), (-0.88, 0.15, 4.75), 0.7, 0.24)
    L((-0.85, 0.15, 4.65), (-0.75, 0.2, 5.6), 0.32, 0.36)
    L((-0.35, 0.2, 4.35), (0.45, 0.3, 5.0), 0.24, 0.18, 6)
    L((-1.5, 0.15, 4.3), (-2.1, 0.45, 3.3), 0.24, 0.16, 6)
    L((-1.75, -0.35, 4.2), (-2.0, -0.4, 2.0), 0.12, 0.4, 5)
    L((1.75, -0.3, 1.9), (1.3, -0.2, 3.6), 0.78, 0.74, 8)                                    # the horse, reared up
    L((1.25, -0.2, 3.5), (0.85, -0.1, 5.0), 0.6, 0.36)
    L((0.95, -0.1, 5.1), (0.35, 0.1, 4.55), 0.34, 0.2)
    for y in (-0.6, 0.1):
        L((2.05, y, 0), (1.95, y, 1.9), 0.2, 0.36, 6)
        L((1.0, y, 3.3), (0.35, y + 0.1, 3.1), 0.24, 0.16, 6)
        L((0.38, y + 0.1, 3.15), (0.45, y + 0.1, 2.4), 0.15, 0.12, 6)
    L((2.35, -0.3, 1.7), (2.5, -0.3, 0.1), 0.2, 0.1, 6)


def flight(y, z, runs):
    """Outline (y, z) of a stair going down towards -Y from (y, z): runs = [(risers, tread, landing after them)]."""
    pts = [(y, z)]
    for n, t, land in runs:
        for k in range(n):
            z -= 0.3
            pts.append((pts[-1][0], z))
            pts.append((pts[-1][0] - t, z))
        if land:
            pts[-1] = (pts[-1][0] - land, z)
    return pts


def stairs(s, fine=True):
    """The way down behind the temple: an open court, on each side of it a steep flight and beyond that an easy one, between high walls."""
    zl = -DROP
    s.box(-SIDE, SIDE, YT, -PY + 0.05, DEEP, -0.02, 'tufa', mats={'Z': 'travertine'})                      # the terrace at the head
    s.box(-SIDE, SIDE, YL - 4.0, YL + 0.3, DEEP, zl, 'travertine')                                        # the landing at the foot
    for k in range(1, 7):
        s.box(-SIDE, SIDE, YL - 4.0 - 0.4 * k, YL - 3.0, DEEP, zl - 0.3 * k, 'travertine')
    s.box(-COURT - 0.05, COURT + 0.05, YL - 0.05, YT + 0.05, DEEP, zl - 0.02, 'travertine')                 # the court
    L = N * RUN
    land = (L - N * 0.4) / 2
    inner = [(N // 3, 0.4, land), (N // 3, 0.4, land), (N // 3, 0.4, 0)]
    for sx in (-1, 1):
        ab = lambda a, b: sorted((sx * a, sx * b))
        for (a, b), runs in ((INNER, inner), (OUTER, [(N, RUN, 0)])):
            x0, x1 = ab(a - 0.05, b + 0.05)
            if fine:
                pts = flight(YT, -0.02, runs)
            else:
                pts = [(YT, -0.02), (YL, zl)]
            pts = pts[:-1] + [(YL, zl - 0.01)] if fine else pts
            s.prism(pts + [(YL, DEEP), (YT, DEEP)], x0, x1, 'travertine', 'travertine', axis='x')
        # walls: beside the court and between the flights a parapet, outside a high wall going down in four stages
        for (a, b), up in (((COURT, INNER[0]), 1.1), ((INNER[1], OUTER[0]), 1.1), ((OUTER[1], SIDE), 5.0)):
            x0, x1 = ab(a, b)
            n = 6 if fine else 2
            sec = [(YT + 0.1, DEEP), (YT + 0.1, up)]
            for k in range(n):
                y0, y1 = YT - L * k / n, YT - L * (k + 1) / n
                z = -DROP * k / n + up
                if up < 2:      # follows the slope
                    sec += [(y0 - 0.02, z), (y1, z - DROP / n)]
                else:
                    sec += [(y0 - (0.01 if k else 0), z), (y1, z)]
            sec += [(YL, DEEP)]
            s.prism(sec, x0, x1, 'tufa', 'tufa', axis='x')
            if fine and up > 2:
                for k in range(n):
                    y0, y1 = YT - L * k / n, YT - L * (k + 1) / n
                    s.box(x0 - 0.15, x1 + 0.15, y1 - 0.1, y0 + 0.05, -DROP * k / n + up - 0.02, -DROP * k / n + up + 0.35, 'travertine')
        x0, x1 = ab(OUTER[1] - 0.1, SIDE)                                                                 # the walls of the terrace
        s.box(x0, x1, YT, -PY, -0.05, 5.0, 'tufa')
    s.box(-COURT - 0.1, COURT + 0.1, YT - 0.02, YT + 0.9, -0.05, 1.1, 'travertine')                          # railing over the court
    if not fine:
        return
    t = Turned(s, 0, YT, 180)                                                                           # the wall at the back of the court
    for z0, h, n in ((zl, 5.2, 5), (zl + 6.6, 5.2, 5), (zl + 13.2, 4.6, 5)):
        R.box(t, -COURT, COURT, -0.05, 0.42, z0 + h + 0.55, z0 + h + 1.05, 'marble')
        for i in range(n + 1):
            x = -COURT + 0.6 + (2 * COURT - 1.2) * i / n
            R.box(t, x - 0.45, x + 0.45, -0.05, 0.3, z0 - 0.02, z0 + h + 0.6, 'marble')
        for i in range(n):
            x = -COURT + 0.6 + (2 * COURT - 1.2) * (i + 0.5) / n
            R.box(t, x - 1.15, x + 1.15, -0.05, 0.05, z0 + 0.9, z0 + h - 0.5, 'marble_giallo')
            R.box(t, x - 0.6, x + 0.6, 0.0, 0.75, z0 + 0.6, z0 + 1.3, 'marble')
            cella.figure(t, x, 0.42, z0 + 1.28, 2.6, 'marble')
    # Nile and Tiber on their beds before it
    for sx in (-1, 1):
        river(Turned(s, sx * 6.2, YT - 7.5, 180, flip=sx < 0), zl, sx > 0)


def river(s, z, nile):
    """A river god on his side, 6 m long, a horn of plenty on his arm, leaning on a sphinx or on the wolf."""
    b = lambda x0, x1, y0, y1, z0, z1, m='marble': cella.box(s, x0, x1, y0, y1, z0, z1, m)
    b(-3.6, 3.6, -1.4, 1.4, z - 0.5, z + 1.6)
    b(-3.8, 3.8, -1.6, 1.6, z + 1.55, z + 1.9)
    z += 1.88
    L = lambda p, q, rp, rq, n=7: G.limb(s, (p[0], p[1], z + p[2]), (q[0], q[1], z + q[2]), rp, rq, 'marble', n)
    L((-1.4, 0.0, 0.6), (-1.9, 0.0, 2.2), 0.62, 0.72, 8)
    L((-1.9, 0.0, 2.15), (-1.95, 0.0, 2.6), 0.68, 0.24)
    L((-1.95, 0.0, 2.5), (-1.85, 0.05, 3.35), 0.36, 0.42)
    L((-1.75, 0.35, 3.0), (-1.7, 0.45, 2.3), 0.32, 0.14, 6)
    L((-1.5, 0.0, 0.62), (0.5, 0.3, 0.75), 0.62, 0.46)
    L((0.5, 0.3, 0.8), (2.6, 0.4, 0.35), 0.42, 0.24)
    L((-1.2, -0.3, 0.6), (0.9, -0.35, 1.3), 0.5, 0.4)
    L((0.9, -0.35, 1.25), (2.2, -0.3, 0.25), 0.36, 0.24)
    L((2.5, 0.4, 0.3), (3.1, 0.5, 0.4), 0.22, 0.16, 5)
    L((-2.4, 0.1, 2.2), (-3.0, 0.5, 1.2), 0.26, 0.2, 6)
    L((-3.0, 0.5, 1.2), (-2.6, 1.0, 1.2), 0.2, 0.16, 6)
    L((-2.55, 0.9, 1.0), (-2.75, 0.9, 2.7), 0.12, 0.42, 7)
    L((-1.35, 0.3, 2.2), (0.0, 0.5, 1.5), 0.25, 0.18, 6)
    b(-3.5, -2.3, -0.6, 0.6, z - 0.02, z + 0.95)
    if nile:                                                                                  # a sphinx
        L((-3.0, 0.6, 0.7), (-3.0, 0.75, 1.3), 0.3, 0.26, 6)
    else:                                                                                     # the wolf
        L((1.0, 0.9, 0.55), (2.1, 0.9, 0.6), 0.26, 0.24, 6)
        L((2.0, 0.9, 0.65), (2.5, 0.9, 0.95), 0.2, 0.12, 6)
        for x in (1.05, 2.0):
            L((x, 0.9, 0.0), (x, 0.9, 0.5), 0.08, 0.11, 5)


def build_L0():
    s = Sink()
    precinct(s)
    temple(s)
    stairs(s)
    return s


def build_L1():
    s = Sink()
    precinct(s, False)
    temple(s, False)
    for i in range(NF):
        x = -CX + i * P
        s.box(x - 0.85, x + 0.85, YC - 0.85, YC + 0.85, PT - 0.05, ZA + 0.05, 'marble')
    for j in range(1, NS):
        for x in (-CX, CX):
            y = YC - j * PS
            s.box(x - 0.85, x + 0.85, y - 0.85, y + 0.85, PT - 0.05, ZA + 0.05, 'marble')
    stairs(s, False)
    s.prism([(-9.9, 12.0), (9.9, 12.0), (0.0, 17.0)], PY - 8.9, PY + 3.4, ['marble', 'tile', 'tile'], 'marble', axis='y')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 40000, NAME + '_L1': 3000})
