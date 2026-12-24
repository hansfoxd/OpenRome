"""lm-0159 Aedes Aesculapii: the temple of the god of healing on the Tiber Island, with the end of the island cased in travertine as the
hull of a warship, as in AD 210.

    blender --background --factory-startup --python models/lm-0159_aedes_aesculapii_build.py

Builds lm-0159_aedes_aesculapii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb. Also writes
data/interiors/lm-0159_aedes_aesculapii.js: where the sick and their visitors lie, sit and walk (world/bathers.js).
Origin: on the axis of the island behind the temple, at the level of the paving (Z = 0; the river lies at -4.4). +Y is the front of the
temple, up the island; the ship's bow is at -Y, down the river.
"""
import json
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_figures as G
import lm_forum_common as F
import lm_relief  # noqa: F401  (adds the palette key granite_red)
from lm_common import Sink, Turned

NAME = 'lm-0159_aedes_aesculapii'
STONE, WHITE, WALL, GILT, ROOF, GRANITE = 'travertine', 'marble', 'tufa', 'bronze_gilt', 'tile', 'granite_red'
WATER = -4.4

# the hull's side on the plan, from the island to the point of the bow (the river bank lies 1 to 2 m inside; the west bank is ragged)
EAST = [(41.4, 34.0), (40.8, 16.0), (40.0, 0.0), (37.6, -16.0), (33.8, -32.0), (29.2, -46.0), (23.8, -60.0), (18.0, -74.0), (11.0, -87.0)]
WEST = [(-45.6, 34.0), (-42.0, 16.0), (-38.8, 0.0), (-35.6, -16.0), (-31.8, -32.0), (-27.4, -46.0), (-22.6, -60.0), (-17.4, -74.0), (-10.6, -87.0)]
TIP = (0.2, -100.0)
SIDE = EAST + [TIP] + WEST[::-1]
# the hull across: (out from the line, height), going round the wall
HULL = [(-1.4, -8.4), (0.0, -8.4), (0.3, -4.9), (0.7, -3.0), (1.0, -2.95), (1.0, -2.55), (0.75, -2.5), (1.25, -2.0), (1.25, -0.8), (1.5, -0.7), (1.5, -0.3),
        (0.5, -0.2), (0.45, 0.9), (0.62, 0.95), (0.62, 1.15), (-0.1, 1.15), (-0.1, 0.95), (0.0, 0.9), (0.0, -0.4), (-1.4, -0.4)]
HULL_L1 = [(-1.4, -8.4), (0.0, -8.4), (0.7, -3.0), (1.25, -2.0), (1.4, -0.3), (0.5, -0.2), (0.5, 1.15), (-0.1, 1.15), (-0.1, -0.4), (-1.4, -0.4)]
BED = (10.0, -57.0, -21.0)                         # the grove: half width, ends

P, N, M, D, H, TOP = 3.0, 6, 3, 1.0, 8.6, 2.4      # temple: spacing, columns on the front and deep, diameter, height, platform
CX, Y0 = P * (N - 1) / 2, 30.0
Y1 = Y0 - P * (M - 1)
YB = 4.0
T = dict(px=CX + 1.3, yf=Y0 + 1.2, yb=YB - 0.6, ptop=TOP, nf=N, ns=M, cx=CX, y_cf=Y0, y_cb=Y1, d=D, h=H, cella=(CX + 0.1, YB, Y1 - 0.4), stair=5.6, steps=8, tread=0.36,
         rise=4.0, ent=(0.8, 0.7, 0.9), door=(2.6, 5.8), base_mat=STONE, y_rear=YB + 0.6, image=None)


def normals(line):
    """At each point of the hull's side the way out (left of the walk down the east side and back up the west), lengthened at the corners."""
    out = []
    for i, p in enumerate(line):
        ns = []
        for a, b in ((i - 1, i), (i, i + 1)):
            if 0 <= a and b < len(line):
                dx, dy = line[b][0] - line[a][0], line[b][1] - line[a][1]
                ln = math.hypot(dx, dy)
                ns.append((-dy / ln, dx / ln))
        nx, ny = sum(n[0] for n in ns), sum(n[1] for n in ns)
        ln = math.hypot(nx, ny)
        nx, ny = nx / ln, ny / ln
        k = 1.0 / (nx * ns[0][0] + ny * ns[0][1])
        out.append((nx * k, ny * k))
    return out


def loft(s, line, sec, mat):
    """The closed section `sec` carried along `line`."""
    nm = normals(line)
    at = lambda i, q: (line[i][0] + nm[i][0] * q[0], line[i][1] + nm[i][1] * q[0], q[1])
    n = len(sec)
    for i in range(len(line) - 1):
        mx, my = nm[i][0] + nm[i + 1][0], nm[i][1] + nm[i + 1][1]
        ln = math.hypot(mx, my)
        for j in range(n):
            a, b = sec[j], sec[(j + 1) % n]
            du, dz = b[0] - a[0], b[1] - a[1]                         # the section goes round counter-clockwise: out is (dz, -du)
            look = (mx / ln * dz, my / ln * dz, -du)
            q = [at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)]
            s.poly([q[0], q[1], q[2]], look, mat)
            s.poly([q[0], q[2], q[3]], look, mat)
    for i, sg in ((0, -1), (len(line) - 1, 1)):
        k = i if sg < 0 else i - 1
        d = (line[k + 1][0] - line[k][0], line[k + 1][1] - line[k][1])
        s.poly([at(i, q) for q in sec], (d[0] * sg, d[1] * sg, 0), mat)


def edge(y, side):
    """|x| of the hull line on one side at y, and the way it faces there as a turn from +Y."""
    pts = (EAST if side > 0 else WEST) + [TIP]
    for a, b in zip(pts, pts[1:]):
        if b[1] <= y <= a[1]:
            t = (y - a[1]) / (b[1] - a[1])
            nx, ny = -(b[1] - a[1]) * side, (b[0] - a[0]) * side
            return a[0] + (b[0] - a[0]) * t, math.degrees(math.atan2(-nx, ny))


def deck(s, fine):
    """The paving over the end of the island, round the bed of the grove, and the court in front of the temple."""
    hx, g0, g1 = BED
    ys = [34.0, 16.0, 0.0, -16.0, g1, -32.0, -46.0, g0, -60.0, -74.0, -87.0]
    up = lambda pts: s.poly([(x, y, 0.0) for x, y in pts], (0, 0, 1), STONE)
    for y1, y0 in zip(ys, ys[1:]):
        e1, e0, w1, w0 = edge(y1, 1)[0], edge(y0, 1)[0], edge(y1, -1)[0], edge(y0, -1)[0]
        if y1 <= g1 and y0 >= g0:
            up([(hx, y0), (e0, y0), (e1, y1), (hx, y1)])
            up([(w0, y0), (-hx, y0), (-hx, y1), (w1, y1)])
        else:
            up([(w0, y0), (-hx, y0), (hx, y0), (e0, y0), (e1, y1), (hx, y1), (-hx, y1), (w1, y1)])
    up([(WEST[-1][0], WEST[-1][1]), TIP, (EAST[-1][0], EAST[-1][1])])
    s.box(-24.0, 24.0, 33.9, 58.0, -1.2, 0.02, STONE)
    if fine:                                                                # the kerb of the bed, open towards the temple and the bow
        for sx in (-1, 1):
            a, b = sorted((sx * (hx - 0.35), sx * (hx + 0.12)))
            s.box(a, b, g0 - 0.12, g1 + 0.12, -0.6, 0.35, STONE)
            a, b = sorted((sx * 2.0, sx * hx))
            for y in (g0, g1):
                s.box(a, b, y - 0.23, y + 0.23, -0.6, 0.33, STONE)


def bow(s, fine):
    """The stem with its curl, the ram at the water and a smaller one above it."""
    x, y = TIP
    X = lambda w: (x - w, x + w)
    stem = [(6.0, -8.4), (-1.0, -8.4), (-1.9, -4.6), (-1.7, -2.6), (-2.2, -0.4), (-2.5, 1.8), (-2.0, 3.6), (-0.8, 4.9), (0.7, 5.3), (1.6, 4.7), (1.4, 4.0), (0.5, 4.1), (-0.3, 3.5),
            (-0.7, 2.4), (-0.5, 1.25), (1.2, 1.2), (1.2, -0.6), (6.0, -0.6)]
    s.prism([(y + a, z) for a, z in stem], *X(0.55), STONE, STONE, axis='x')
    ram = [(3.0, -5.6), (-3.0, -5.0), (-6.0, -4.75), (-6.0, -3.55), (-3.0, -3.3), (3.0, -3.0)]
    s.prism([(y + a, z) for a, z in ram], *X(0.42), STONE, STONE, axis='x')
    if not fine:
        return
    for z in (-4.65, -4.15, -3.65):                                         # the three blades
        s.box(*X(1.0), y - 6.25, y - 4.4, z - 0.12, z + 0.12, STONE)
    for a, b, z0, z1 in ((-6.35, -6.05, -4.9, -3.4), (-4.2, -3.9, -5.2, -3.2)):
        s.box(*X(0.62), y + a, y + b, z0, z1, STONE)
    G.limb(s, (x, y - 1.2, -1.45), (x, y - 3.5, -1.6), 0.42, 0.3, STONE, 8)
    s.box(*X(0.42), y - 3.95, y - 3.35, -2.0, -1.2, STONE)                  # a ram's head
    for sx in (-1, 1):
        G.limb(s, (x + sx * 0.3, y - 3.4, -1.3), (x + sx * 0.62, y - 3.2, -1.75), 0.17, 0.09, STONE, 6)
        e, turn = edge(-90.5, sx)                                          # the eyes of the ship
        t = Turned(s, e, -90.5, turn)
        for r, d0, d1, m in ((0.62, 0.6, 1.36, WHITE), (0.3, 1.3, 1.42, GRANITE)):
            G.limb(t, (0, d0, -1.4), (0, d1, -1.4), r, r, m, 12)


def bull(t, z):
    """A bull's head, the ropes of the boats held behind its horns."""
    cella.box(t, -0.38, 0.38, 1.0, 1.75, z - 0.25, z + 0.38, STONE)
    G.limb(t, (0, 1.6, z + 0.02), (0, 2.15, z - 0.32), 0.33, 0.24, STONE, 8)
    for sx in (-1, 1):
        G.limb(t, (sx * 0.3, 1.45, z + 0.28), (sx * 0.72, 1.55, z + 0.36), 0.11, 0.08, STONE, 6)
        G.limb(t, (sx * 0.7, 1.55, z + 0.33), (sx * 0.74, 1.7, z + 0.75), 0.08, 0.02, STONE, 6)
        G.limb(t, (sx * 0.32, 1.35, z + 0.12), (sx * 0.62, 1.4, z + 0.02), 0.1, 0.05, STONE, 5)


def snake_staff(s, x, y, z0, h, r, mat, snake=None, turns=2.5, n=16):
    """A staff with the snake wound up it."""
    snake = snake or mat
    G.limb(s, (x, y, z0), (x, y, z0 + h), r * 0.8, r, mat, 6)
    P = lambda i: (x + r * 1.7 * math.cos(2 * math.pi * turns * i / n), y + r * 1.7 * math.sin(2 * math.pi * turns * i / n), z0 + h * (0.08 + 0.8 * i / n))
    for i in range(n):
        G.limb(s, P(i), P(i + 1), r * (0.45 + 0.5 * i / n), r * (0.47 + 0.5 * i / n), snake, 5)
    a = P(n)
    G.limb(s, a, (a[0] + r * 1.2, a[1] + r * 3.0, a[2] + r * 1.8), r, r * 0.6, snake, 5)


def carving(t):
    """The block of the hull with the bust of the god and his staff (the original still stands on the east side)."""
    cella.box(t, -1.75, 1.75, 0.2, 1.42, -4.0, -0.35, STONE)
    for a, b, c, d in ((-1.75, 1.75, -0.6, -0.34), (-1.75, 1.75, -4.0, -3.75), (-1.76, -1.5, -3.8, -0.5), (1.5, 1.76, -3.8, -0.5)):
        cella.box(t, a, b, 1.3, 1.6, c - 0.01, d + 0.01, STONE)
    D = lambda x, y, r0, r1, a, b, n=9: cella.drum(t, x, y, r0, r1, a, b, WHITE, n)
    x = -0.45
    D(x, 1.45, 0.5, 0.72, -3.72, -2.95)                                     # chest, shoulders, neck, head, curls, beard, nose
    D(x, 1.45, 0.72, 0.26, -2.97, -2.55)
    D(x, 1.5, 0.23, 0.23, -2.6, -2.2)
    D(x, 1.55, 0.33, 0.4, -2.25, -1.55)
    D(x, 1.55, 0.44, 0.42, -1.62, -1.3)
    D(x, 1.55, 0.42, 0.2, -1.32, -1.08)
    D(x, 1.86, 0.1, 0.26, -2.5, -2.02, 7)
    cella.box(t, x - 0.06, x + 0.06, 1.85, 2.05, -1.95, -1.68, WHITE)
    snake_staff(t, 0.85, 1.5, -3.6, 2.75, 0.11, WHITE)


def aesculapius(s, z0, k, mat):
    """Bearded, the cloak over one shoulder, leaning on his staff with the snake."""
    L, D, B = G._tools(s, z0, k, mat)
    G._robe(L, D, B)
    G._head(D, B, beard=True)
    L((0.12, 0.05, 1.05), (-0.16, 0.12, 1.4), 0.1, 0.07)
    L((0.165, 0.0, 1.39), (0.33, 0.04, 1.12), 0.062, 0.05)
    L((0.33, 0.04, 1.13), (0.36, 0.2, 1.22), 0.05, 0.036)
    L((-0.165, 0.0, 1.39), (-0.31, -0.02, 1.12), 0.062, 0.05)
    L((-0.31, -0.02, 1.13), (-0.2, 0.18, 1.0), 0.05, 0.036)
    snake_staff(s, 0.4 * k, 0.24 * k, z0, 1.3 * k, 0.032 * k, mat)


def tiberinus(s, z, m=WHITE):
    """The god of the river on his side, an oar on his arm, on a base."""
    s.box(-2.2, 2.2, -1.0, 1.0, -0.1, z, STONE)
    s.box(-2.35, 2.35, -1.15, 1.15, z - 0.25, z + 0.02, STONE)
    L = lambda p, q, a, b, n=7: G.limb(s, (p[0], p[1], z + p[2]), (q[0], q[1], z + q[2]), a, b, m, n)
    s.box(-1.9, 1.95, -0.7, 0.7, z - 0.05, z + 0.3, m)
    for a in (((-0.8, 0, 0.55), (-1.1, 0, 1.4), 0.36, 0.42), ((-1.1, 0, 1.38), (-1.13, 0, 1.68), 0.4, 0.15), ((-1.13, 0, 1.6), (-1.08, 0.04, 2.12), 0.2, 0.24), ((-1.1, 0.16, 1.5), (-1.08, 0.24, 1.86), 0.1, 0.17),
              ((-0.85, 0, 0.55), (0.35, 0.18, 0.62), 0.36, 0.27), ((0.35, 0.18, 0.62), (1.6, 0.25, 0.42), 0.25, 0.14), ((-0.7, -0.15, 0.55), (0.55, -0.2, 0.98), 0.3, 0.24), ((0.55, -0.2, 0.96), (1.4, -0.18, 0.36), 0.22, 0.14),
              ((-1.45, -0.05, 1.45), (-1.62, 0.2, 0.85), 0.16, 0.12), ((-0.75, 0.15, 1.45), (0.05, 0.35, 1.05), 0.16, 0.11), ((0.35, 0.42, 0.35), (-0.25, 0.4, 2.3), 0.05, 0.05), ((-0.3, 0.4, 2.2), (-0.42, 0.4, 2.7), 0.15, 0.09)):
        L(*a)
    s.box(-1.95, -1.3, -0.45, 0.5, z + 0.28, z + 0.85, m)


def obelisk(s, y, fine):
    """The mast of the ship."""
    s.box(-2.6, 2.6, y - 2.6, y + 2.6, -0.1, 0.3, STONE)
    s.box(-1.45, 1.45, y - 1.45, y + 1.45, 0.25, 2.2, WHITE)
    s.box(-1.65, 1.65, y - 1.65, y + 1.65, 2.05, 2.35, WHITE)
    a, b, z0, z1, z2 = 0.8, 0.54, 2.3, 12.4, 13.5
    Q = lambda q, z: [(-q, y - q, z), (q, y - q, z), (q, y + q, z), (-q, y + q, z)]
    A, B = Q(a, z0), Q(b, z1)
    for i, look in enumerate(((0, -1, 0.05), (1, 0, 0.05), (0, 1, 0.05), (-1, 0, 0.05))):
        j = (i + 1) % 4
        s.poly([A[i], A[j], B[j], B[i]], look, GRANITE)
        s.poly([B[i], B[j], (0, y, z2)], (look[0], look[1], 0.6), GILT)
    s.poly(A, (0, 0, -1), GRANITE)


def court(s):
    """In front of the temple: the altar, the holy well, and gifts of thanks."""
    s.box(-1.9, 1.9, 40.0, 42.2, -0.1, 0.35, STONE)
    s.box(-1.3, 1.3, 40.5, 41.7, 0.3, 1.5, WHITE)
    s.box(-1.45, 1.45, 40.35, 41.85, 1.45, 1.65, WHITE)
    C.ring(s, 0.45, 0.8, -0.05, 0.95, WHITE, sides=12, cx=-9.2, cy=36.5)     # the well
    C.ring(s, 0.8, 1.6, -0.1, 0.22, STONE, sides=12, cx=-9.2, cy=36.5)
    s.cyl(-9.2, 36.5, 0.5, -0.6, 0.12, GRANITE, sides=12)
    s.box(5.3, 6.7, 39.0, 40.2, -0.1, 0.25, STONE)           # Semo Sancus, the god of oaths, on his base (dec-0050)
    s.box(5.4, 6.6, 39.1, 40.1, 0.2, 1.5, WHITE)
    s.box(5.3, 6.7, 39.0, 40.2, 1.48, 1.65, WHITE)
    cella.figure(Turned(s, 6.0, 39.6, 0), 0, 0, 1.63, 1.8, WHITE)
    for sx in (-1, 1):
        s.box(sx * 9.6 - 0.6, sx * 9.6 + 0.6, 45.4, 46.6, -0.1, 1.5, WHITE)
        t = Turned(s, sx * 9.6, 46.0, 25 * sx)
        if sx > 0:
            aesculapius(t, 1.48, 1.15, GILT)
        else:
            cella.figure(t, 0, 0, 1.48, 2.0, GILT)                          # his daughter Salus with her bowl


XA, XB, PY0, PY1 = 15.0, 23.5, -14.0, 42.0          # the two halls for the sick: open side, back wall, ends
COUCHES = [PY0 + 3.4 + i * (PY1 - PY0 - 6.8) / 11 for i in range(12)]
LIE = F.FLOOR + 0.46                                # top of the mattress: as high over the floor as the people of the game sit


def halls(s):
    """A long porch on each side where the sick lay down to be visited by the god in their sleep, with couches and hung-up gifts."""
    for sx in (-1, 1):
        F.portico(s, XA, XB, PY0, PY1, sx, [XA + 1.0], 3.1, 0.6, 4.2, 6.4, wall_t=0.6, mat_wall=WALL, floor_in=0.15)
        X = lambda a, b: sorted((sx * a, sx * b))
        for y in (PY0 + 0.4, PY1 - 0.4):                                    # the ends are walled
            s.box(*X(XA + 2.4, XB - 0.2), y - 0.25, y + 0.25, 0.1, 4.9, WALL)
        for y in COUCHES:                                                   # couch, mattress, pillow; who lies there is in people()
            s.box(*X(20.7, 22.6), y - 0.45, y + 0.45, 0.2, LIE - 0.12, STONE)
            s.box(*X(20.8, 22.5), y - 0.38, y + 0.38, LIE - 0.14, LIE, WHITE)
            s.box(*X(22.18, 22.5), y - 0.33, y + 0.33, LIE - 0.02, LIE + 0.07, WHITE)
        s.box(*X(22.62, 22.98), PY0 + 1.2, PY1 - 1.2, 2.3, 2.4, STONE)      # a shelf of clay feet, hands and heads
        n = 40
        for i in range(n):
            y = PY0 + 2.0 + i * (PY1 - PY0 - 4.0) / (n - 1)
            k = (i * 7 + (3 if sx > 0 else 0)) % 4
            if k == 0:
                s.box(*X(22.66, 22.94), y - 0.05, y + 0.05, 2.38, 2.47, ROOF)
                s.box(*X(22.84, 22.94), y - 0.045, y + 0.045, 2.45, 2.68, ROOF)
            elif k == 1:
                G.limb(s, (sx * 22.8, y, 2.38), (sx * 22.8, y, 2.68), 0.05, 0.075, ROOF, 5)
            elif k == 2:
                G.limb(s, (sx * 22.8, y, 2.38), (sx * 22.8, y, 2.52), 0.07, 0.05, ROOF, 6)
                G.limb(s, (sx * 22.8, y, 2.5), (sx * 22.8, y, 2.76), 0.11, 0.09, ROOF, 6)


def people():
    """Way points, ways and places for the sick, those who look after them and those who bring a gift (world/bathers.js)."""
    N, L, S, day = {}, [], [], [6, 21]
    gap = PY1 - 2.1                                                         # the way in, between the last two columns
    for sx, e in ((1, 'E'), (-1, 'W')):
        def spot(k, n, x, y, turn, z=F.FLOOR, via=None, hours=None):
            """`turn`: 0 faces the temple, 180 the back wall."""
            q = dict(k=k, n=e + n, p=[round(sx * x, 2), round(y, 2), z], h=(-90 * sx + turn) % 360, w=0, t='sick')
            if via: q['via'] = [round(sx * via, 2), round(y, 2), F.FLOOR]
            if hours: q['o'] = hours
            S.append(q)
        way = [('S', 19.5, 56.0, 0.04), ('a', 13.0, 47.7, 0.04), ('b', 14.6, gap, 0.02), ('c', 15.7, gap, F.FLOOR), ('d', 18.8, gap, F.FLOOR)]
        way += [(str(i), 18.8, COUCHES[i], F.FLOOR) for i in range(11, -1, -1)]
        for n, x, y, z in way:
            N[e + n] = [sx * x, round(y, 2), z]
        L += [[e + p[0], e + q[0]] for p, q in zip(way, way[1:])]
        for i, y in enumerate(COUCHES):
            if i % 3 != 1:                                                  # a bed for one who sleeps
                spot('sleep', str(i), 21.66, y, 0, LIE, via=20.35)
            else:                                                           # one to sit on, with somebody standing by the next bed
                spot('sit', str(i), 20.93, y, 0, hours=day)
                spot('stand', str(i), 21.6, y + COUCHES[1] - COUCHES[0] - 0.95, 90 * sx, hours=day)
            if i % 4 == 2:                                                  # before the shelf with the gifts
                spot('stand', str(i), 21.9, y + 2.2, 180, hours=day)
    L.append(['Ea', 'Wa'])                                                  # from hall to hall, between the obelisk and the statues
    # guests: [from this hour, so many]; by night the sick wait for the god in their sleep, so nobody sits or stands about
    return dict(nodes=N, links=L, spots=S, doors=['ES', 'WS'], bathers=0, clothed=0, radius=130, tavern=1, quiet=1, hours=[0, 24], women=0.45,
                guests=[[0, 15], [6, 18], [9, 24], [17, 20], [21, 15]])


def write_people(here):
    path = os.path.join(here, '..', 'data', 'interiors', NAME + '.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('// Written by models/%s_build.py. Do not edit. Loaded on demand (src/world/interiors.js).\n' % NAME)
        f.write('Rome.data.define("interior/%s", %s);\n' % (NAME, json.dumps(dict(id=NAME, parts=[], people=people()), separators=(',', ':'))))


def inside(s):
    """The image of the god at the back of the room, a dog and the cock of the thank-offering at its foot."""
    y = YB + 3.6
    s.box(-1.7, 1.7, y - 1.3, y + 1.3, TOP - 0.1, TOP + 1.3, WHITE)
    s.box(-1.85, 1.85, y - 1.45, y + 1.45, TOP + 1.2, TOP + 1.42, WHITE)
    aesculapius(Turned(s, 0, y - 0.1, 0), TOP + 1.4, 2.1, WHITE)
    z = TOP + 1.4
    G.limb(s, (-1.1, y - 0.3, z + 0.5), (-1.1, y + 0.35, z + 0.62), 0.17, 0.2, GILT, 7)
    G.limb(s, (-1.1, y + 0.3, z + 0.72), (-1.1, y + 0.62, z + 0.95), 0.13, 0.12, GILT, 6)
    G.limb(s, (-1.1, y + 0.6, z + 0.95), (-1.1, y + 0.88, z + 0.9), 0.1, 0.05, GILT, 6)
    for a in (-0.25, 0.32):
        for d in (-0.1, 0.1):
            G.limb(s, (-1.1 + d, y + a, z), (-1.1 + d, y + a, z + 0.55), 0.05, 0.06, GILT, 5)
    for sx in (-1, 1):                                                      # tables for the gifts
        s.box(sx * 4.6 - 0.5, sx * 4.6 + 0.5, y + 1.0, y + 3.4, TOP + 0.8, TOP + 0.95, WHITE)
        for v in (1.3, 3.1):
            s.box(sx * 4.6 - 0.35, sx * 4.6 + 0.35, y + v - 0.1, y + v + 0.1, TOP - 0.02, TOP + 0.82, WHITE)
        for i in range(4):
            cella.drum(s, sx * 4.6, y + 1.35 + 0.57 * i, 0.09, 0.17, TOP + 0.93, TOP + 1.16, GILT, 8)


def build_L0():
    s = Sink()
    loft(s, SIDE, HULL, STONE)
    deck(s, True)
    bow(s, True)
    for side, ys in ((1, (-13.0, -47.0, -64.0)), (-1, (-13.0, -47.0, -64.0))):
        for y in ys:
            e, turn = edge(y, side)
            bull(Turned(s, e, y, turn), -1.4)
        e, turn = edge(-29.0, side)
        carving(Turned(s, e, -29.0, turn, flip=side < 0))
    F.temple(s, **T)
    inside(s)
    court(s)
    obelisk(s, 50.0, True)
    halls(s)
    t = Sink()
    tiberinus(t, 1.3)
    f = Turned(s, 0.0, -73.0, 0)
    for face, m in zip(t.F, t.M):
        pts = [t.V[i] for i in face]
        n = normal(pts)
        f.poly(pts, n, m)
    return s


def normal(pts):
    """The way a face looks, from the order of its points."""
    nx = ny = nz = 0.0
    for a, b in zip(pts, pts[1:] + pts[:1]):
        nx += (a[1] - b[1]) * (a[2] + b[2])
        ny += (a[2] - b[2]) * (a[0] + b[0])
        nz += (a[0] - b[0]) * (a[1] + b[1])
    return nx, ny, nz


def build_L1():
    s = Sink()
    loft(s, SIDE, HULL_L1, STONE)
    deck(s, False)
    bow(s, False)
    F.temple_l1(s, T['px'], T['yf'], T['yb'], TOP, CX, Y0, YB + 0.6, H, T['rise'], stair=5.6, ent=2.4)
    obelisk(s, 50.0, False)
    for sx in (-1, 1):
        s.prism([(sx * XA, 5.7), (sx * XB, 5.9), (sx * XB, 6.4), (sx * XA, 6.2)], PY0, PY1, [ROOF] * 4, WALL, axis='y')
        s.box(*sorted((sx * (XB - 0.6), sx * XB)), PY0, PY1, -0.2, 6.0, WALL)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
    write_people(C.here_of(__file__ if '__file__' in globals() else '.'))
