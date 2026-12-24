"""lm-0143 Porticus Divorum: the long colonnaded garden in the Campus Martius that Domitian built for his deified father and brother,
as in AD 210.

    blender --background --factory-startup --python models/lm-0143_porticus_divorum_build.py

Builds lm-0143_porticus_divorum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is north, where the triple arch stands. The trees are records of
data/city/plantings.js.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_forum_common as F
import lm_relief as R
from lm_common import Sink, Turned, column, wall

NAME = 'lm-0143_porticus_divorum'
HX, HY = 38.5, 97.0                                # 77 by 194 outside
T, H = 1.0, 9.5                                    # the outer wall
CX, CY = 30.0, -88.5                               # axes of the columns
D, HC = 0.8, 6.6
NL, NS = 32, 17                                    # columns on a long side and on the south side
YT = 73.0                                          # axis of the two temples
EX = -12.0                                         # the recess in the east wall
STONE, WHITE = 'travertine', 'marble'


def recess(s, cx, cy, r, deg, fine=True):
    """A half-round recess behind the wall: its chord on the wall's inner face, bulging to local +Y after turning by `deg`."""
    t = Turned(s, cx, cy, deg)
    n = 12 if fine else 5
    P = lambda rr, i, z: (rr * math.cos(math.pi * i / n), rr * math.sin(math.pi * i / n), z)
    for i in range(n):
        m = math.pi * (i + 0.5) / n
        o = (math.cos(m), math.sin(m), 0)
        b = (-o[0], -o[1], 0)
        t.poly([P(r, i, -0.4), P(r, i + 1, -0.4), P(r, i + 1, H), P(r, i, H)], o, STONE)
        if fine:
            t.poly([P(r - 0.8, i, -0.4), P(r - 0.8, i + 1, -0.4), P(r - 0.8, i + 1, H - 0.3), P(r - 0.8, i, H - 0.3)], b, WHITE)
        t.poly([P(r + 0.4, i, H), P(r + 0.4, i + 1, H), (0, 0, H + 2.4)], (o[0], o[1], 2), 'tile')
        t.poly([P(r + 0.4, i, H - 0.3), P(r + 0.4, i + 1, H - 0.3), P(r + 0.4, i + 1, H), P(r + 0.4, i, H)], o, 'tile')
    t.poly([P(r + 0.4, i, H - 0.3) for i in range(n + 1)], (0, 0, -1), 'tile')
    t.poly([(-r - 0.4, 0, H - 0.3), (r + 0.4, 0, H - 0.3), (0, 0, H + 2.4)], (0, -1, 0), STONE)
    t.poly([P(r, i, 0.15) for i in range(n + 1)], (0, 0, 1), WHITE)


def roof(s, x0, x1, a, b, axis):
    """The lean-to over a walk: high at the wall (x0), low over the columns (x1)."""
    s.prism([(x0, 8.75), (x0, 9.15), (x1, 8.0), (x1, 7.6)], a, b, ['tile'] * 4, 'tile', axis=axis)


def walks(s):
    pitch = (HY - 3.0 - CY) / (NL - 1)
    for sx in (-1, 1):
        for i in range(NL):
            column(s, sx * CX, CY + i * pitch, 0.15, D, HC)
        a, b = sorted((sx * (CX - 0.8), sx * (HX - T + 0.05)))
        s.box(a, b, -HY + T, HY - T, -0.4, 0.15, STONE)
        a, b = sorted((sx * (CX - 0.45), sx * (CX + 0.45)))
        s.box(a, b, CY - 0.45, HY - T + 0.05, 0.15 + HC, 7.75, WHITE)
        roof(s, sx * (HX - T + 0.1), sx * (CX - 0.9), -HY + T - 0.1, HY - T + 0.1, 'y')
    for i in range(1, NS - 1):
        column(s, -CX + 2 * CX * i / (NS - 1), CY, 0.15, D, HC)
    s.box(-CX + 0.8, CX - 0.8, -HY + T, CY + 0.8, -0.4, 0.15, STONE)
    s.box(-CX + 0.4, CX - 0.4, CY - 0.45, CY + 0.45, 0.15 + HC, 7.75, WHITE)
    roof(s, -HY + T - 0.1, CY + 0.9, -CX + 0.85, CX - 0.85, 'x')


def outer(s, fine=True):
    s.box(-HX, HX, -HY, HY, -1.2, 0.0, STONE)
    if fine:
        s.box(-CX + 1.6, CX - 1.6, CY + 1.6, HY - 12.0, -0.2, 0.05, 'sand')
    rs, re = 6.5, 5.2
    wall(s, -HX, HX, -0.5, H, [(-rs + 0.8, rs - 0.8, 6.9, False)], -HY, -HY + T, STONE)
    wall(s, -HX, HX, -0.5, H, [(-9.0, 9.0, 8.9, False)], HY - T, HY, STONE)
    s.box(-HX, -HX + T, -HY + T, HY - T, -0.5, H, STONE)
    wall(s, -HY + T, HY - T, -0.5, H, [(EX - re + 0.8, EX + re - 0.8, 6.9, False)], HX - T, HX, STONE, axis='y')
    if fine:
        for a in ((-HX - 0.3, HX + 0.3, -HY - 0.3, -HY + 0.05), (-HX - 0.3, -9.0, HY - 0.05, HY + 0.3), (9.0, HX + 0.3, HY - 0.05, HY + 0.3), (-HX - 0.3, -HX + 0.05, -HY, HY), (HX - 0.05, HX + 0.3, -HY, HY)):
            s.box(*a, H - 0.45, H + 0.02, WHITE)
        for a in ((-HX - 0.3, -rs, -HY - 0.3, -HY + 0.05), (rs, HX + 0.3, -HY - 0.3, -HY + 0.05), (-HX - 0.3, -9.0, HY - 0.05, HY + 0.3), (9.0, HX + 0.3, HY - 0.05, HY + 0.3), (-HX - 0.3, -HX + 0.05, -HY, HY),
                  (HX - 0.05, HX + 0.3, -HY, EX - re), (HX - 0.05, HX + 0.3, EX + re, HY)):          # the foot of the wall, open at the recesses
            s.box(*a, -0.5, 0.7, WHITE)
    recess(s, 0, -HY + 0.02, rs, 180, fine)
    recess(s, HX - 0.02, EX, re, -90, fine)


WAYS = [(-7.7, -4.7, 4.3, True), (-2.7, 2.7, 6.0, True), (4.7, 7.7, 4.3, True)]


def arch(s):
    """The triple arch in the middle of the north wall; the triumph of AD 71 set out from here."""
    y0, y1 = HY - 3.4, HY + 2.4
    wall(s, -9.6, 9.6, -0.5, 10.2, WAYS, y0, y1, WHITE)
    s.box(-9.9, 9.9, y0 - 0.3, y1 + 0.3, 10.1, 10.8, WHITE)
    s.box(-9.3, 9.3, y0 + 0.3, y1 - 0.3, 10.7, 13.6, WHITE)
    s.box(-9.7, 9.7, y0 - 0.1, y1 + 0.1, 13.5, 14.0, WHITE)
    s.box(-2.2, 2.2, HY - 2.2, HY + 1.2, 13.95, 14.6, WHITE)
    R.chariot(Turned(s, 0, HY - 0.5, 0), 14.58)
    for f, yy in ((0, y1), (180, y0)):
        t = Turned(s, 0, yy, f)
        g = K.Xf(s, p=(0, yy), ex=(1.0, 0.0) if f == 0 else (-1.0, 0.0), ey=(0.0, 1.0) if f == 0 else (0.0, -1.0))
        for x in (-8.65, -3.7, 3.7, 8.65):
            g.box(x - 0.6, x + 0.6, -0.05, 1.25, -0.5, 1.7, WHITE)
            column(g, x, 0.65, 1.7, 0.85, 8.4, shaft=WHITE)
            g.box(x - 0.55, x + 0.55, -0.05, 1.2, 10.05, 10.85, WHITE)
            R.person(Turned(g, x, 0.55, 0), 0, 10.85, 2.4, 'bronze_gilt', 'captive' if abs(x) > 5 else 'soldier', turn=1 if x < 0 else -1, y=0.0)
        for x in (-6.2, 6.2):
            R.field(t, x - 1.45, x + 1.45, 6.9, 9.4, WHITE)
            for k in range(3):
                R.person(t, x - 0.9 + 0.9 * k, 7.0, 1.95, WHITE, 'toga' if k % 2 else 'soldier', turn=1 if f == 0 else -1)


TEMPLE = dict(px=5.2, yf=6.0, yb=-8.6, ptop=1.8, nf=4, ns=2, cx=4.2, y_cf=5.2, y_cb=2.6, d=0.75, h=6.4, cella=(4.4, -8.0, 1.8), stair=2.6, steps=6, tread=0.36,
              rise=2.6, ent=(0.6, 0.5, 0.5), door=(2.0, 4.4), y_rear=-7.6, base_mat=STONE, skirt=0.6)


def temples(s, fine=True):
    """The shrines of Titus (east) and Vespasian (west), face to face just inside the arch."""
    for sx in (-1, 1):
        t = K.Xf(s, p=(sx * 17.6, YT), ex=(0.0, sx * 1.0), ey=(-sx * 1.0, 0.0))
        if fine:
            F.temple(t, **TEMPLE)
        else:
            t.box(-5.2, 5.2, -8.6, 6.0, -0.2, 1.8, STONE)
            t.box(-4.4, 4.4, -8.0, 1.8, 1.7, 8.3, WHITE)
            for x in (-4.2, -1.4, 1.4, 4.2):
                t.box(x - 0.35, x + 0.35, 4.85, 5.55, 1.7, 8.3, WHITE)
            t.box(-4.9, 4.9, -8.0, 5.9, 8.2, 9.8, WHITE)
            t.prism([(-6.8, 9.7), (6.8, 9.7), (0, 12.4)], -9.2, 7.0, ['tile'] * 3, WHITE, axis='y')


def garden(s):
    y = -56.0
    for k in range(3):                                                    # the stepped altar at the south end
        s.box(-4.5 + 0.45 * k, 4.5 - 0.45 * k, y - 4.5 + 0.45 * k, y + 4.5 - 0.45 * k, -0.1, 0.3 * (k + 1), WHITE)
    s.box(-1.7, 1.7, y - 1.0, y + 1.0, 0.85, 2.0, WHITE)
    s.box(-1.95, 1.95, y - 1.25, y + 1.25, 1.95, 2.2, WHITE)
    for sx in (-1, 1):
        s.box(*sorted((sx * 1.5, sx * 1.95)), y - 1.2, y + 1.2, 2.15, 2.5, WHITE)
    # the two runnels that the marble plan draws: down the axis to the altar, and along the west walk
    for x, a, b in ((0.0, y + 5.4, 58.0), (-CX + 2.4, CY + 3.0, 62.0)):
        for d in (-0.55, 0.35):
            s.box(x + d, x + d + 0.2, a, b, -0.1, 0.14, STONE)
        s.box(x - 0.36, x + 0.36, a + 0.05, b - 0.05, -0.1, 0.08, 'water')
        for yy in (a - 0.2, b):
            s.box(x - 0.55, x + 0.55, yy, yy + 0.2, -0.1, 0.14, STONE)
    # the deified emperors and their wives along the south walk (est), Vespasian and Titus in the recesses
    for i in range(12):
        x = -24.75 + 4.5 * i
        if abs(x) < 6.4:
            continue
        s.box(x - 0.55, x + 0.55, -HY + T + 0.1, -HY + T + 1.2, 0.1, 1.5, WHITE)
        cella.figure(Turned(s, x, -HY + T + 0.65, 0), 0, 0, 1.48, 2.3, WHITE)
    for cx, cy, deg, h in ((0, -HY - 2.6, 0, 5.0), (HX + 2.0, EX, 90, 4.2)):
        q = Turned(s, cx, cy, deg)
        cella.box(q, -1.6, 1.6, -1.6, 1.6, 0.1, 1.3, STONE)
        cella.enthroned(q, 0, 0, 1.28, h, WHITE, 'bronze_gilt')
    for sx in (-1, 1):                                                    # seats in the walks
        for i in range(9):
            yy = -78.0 + 17.0 * i
            if sx > 0 and abs(yy - EX) < 8:
                continue
            a, b = sorted((sx * (HX - T - 0.75), sx * (HX - T - 0.1)))
            s.box(a, b, yy, yy + 4.0, 0.1, 0.62, WHITE)


def build_L0():
    s = Sink()
    outer(s)
    walks(s)
    arch(s)
    temples(s)
    garden(s)
    return s


def build_L1():
    s = Sink()
    outer(s, False)
    temples(s, False)
    for sx in (-1, 1):
        a, b = sorted((sx * (CX - 0.5), sx * (HX - T + 0.05)))
        s.box(a, b, -HY + T, HY - T, 6.7, 8.6, WHITE, mats={'Z': 'tile'})
        for i in range(0, NL, 2):
            y = CY + i * (HY - 3.0 - CY) / (NL - 1)
            s.box(sx * CX - 0.4, sx * CX + 0.4, y - 0.4, y + 0.4, 0, 6.8, WHITE)
    s.box(-CX, CX, -HY + T, CY + 0.5, 6.7, 8.6, WHITE, mats={'Z': 'tile'})
    for i in range(1, NS - 1, 2):
        x = -CX + 2 * CX * i / (NS - 1)
        s.box(x - 0.4, x + 0.4, CY - 0.4, CY + 0.4, 0, 6.8, WHITE)
    wall(s, -9.6, 9.6, -0.5, 13.9, [(a, b, h + 1.2, False) for a, b, h, _ in WAYS], HY - 3.4, HY + 2.4, WHITE)
    s.box(-4.5, 4.5, -60.5, -51.5, 0, 0.9, WHITE)
    return s


if __name__ == '__main__':
    C.kit_common.PALETTE.setdefault('water', 0x5f7f86)
    C.kit_common.PALETTE.setdefault('sand', 0xd9c48f)
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 45000, NAME + '_L1': 3000})
