"""lm-0142 Iseum et Serapeum Campense: the double sanctuary of Isis and Serapis in the Campus Martius, as Domitian rebuilt it after AD 80
and as it stood in AD 210.

    blender --background --factory-startup --python models/lm-0142_iseum_et_serapeum_build.py

Builds lm-0142_iseum_et_serapeum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is north. From north to south: the court of Isis with her temple at its
head and an avenue of sphinxes, the middle court between two gates, the half-round precinct of Serapis.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_figures as G
import lm_forum_common as F
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0142_iseum_et_serapeum'
HX, HY = 25.0, 107.5                       # 50 by 215 outside
T_W, H_W = 1.0, 8.6                        # the precinct wall
YA, YB = 27.0, -31.0                       # north and south end of the middle court
YG = -6.0                                  # axis of the two gates
RC, RY = 24.0, -82.0                       # half round: inner radius of its wall and centre
STONE, WHITE = 'travertine', 'marble'


def cornice(s, x0, x1, y0, y1, z, m=WHITE):
    """The hollow moulding of an Egyptian wall, as two steps, under a flat band."""
    s.box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, z - 0.62, z - 0.45, m)
    s.box(x0 - 0.2, x1 + 0.2, y0 - 0.2, y1 + 0.2, z - 0.32, z - 0.14, m)
    s.box(x0 - 0.36, x1 + 0.36, y0 - 0.36, y1 + 0.36, z - 0.16, z + 0.14, m)


def lotus(s, x, y, z, d, h, shaft='granite_red', cap=WHITE, n=10):
    """A column with a bell of lotus leaves."""
    r = d / 2
    cella.drum(s, x, y, r * 1.4, r * 1.32, z - 0.05, z + 0.28, cap, n)
    cella.drum(s, x, y, r * 1.02, r * 0.86, z + 0.26, z + h - 1.3 * d, shaft, n)
    cella.drum(s, x, y, r * 0.98, r * 0.98, z + h - 1.36 * d, z + h - 1.2 * d, 'bronze_gilt', n)
    cella.drum(s, x, y, r * 0.86, r * 1.62, z + h - 1.22 * d, z + h - 0.24 * d, cap, 8)
    s.box(x - r * 1.15, x + r * 1.15, y - r * 1.15, y + r * 1.15, z + h - 0.26 * d, z + h + 0.03, cap)


def obelisk(s, x, y, h, w, base=1.7, m='granite_red'):
    """Height of the stone `h`, half its width at the foot `w`, on a base."""
    s.box(x - w * 2.5, x + w * 2.5, y - w * 2.5, y + w * 2.5, -0.1, 0.35, STONE)
    s.box(x - w * 1.75, x + w * 1.75, y - w * 1.75, y + w * 1.75, 0.3, base, WHITE)
    s.box(x - w * 2.0, x + w * 2.0, y - w * 2.0, y + w * 2.0, base - 0.12, base + 0.1, WHITE)
    a, b, z0, z1, z2 = w, w * 0.66, base + 0.05, base + h * 0.92, base + h
    P = lambda q, z: [(x - q, y - q, z), (x + q, y - q, z), (x + q, y + q, z), (x - q, y + q, z)]
    A, B = P(a, z0), P(b, z1)
    for i, look in enumerate(((0, -1, 0.05), (1, 0, 0.05), (0, 1, 0.05), (-1, 0, 0.05))):
        j = (i + 1) % 4
        s.poly([A[i], A[j], B[j], B[i]], look, m)
        s.poly([B[i], B[j], (x, y, z2)], (look[0], look[1], 0.6), 'bronze_gilt')
    s.poly(A, (0, 0, -1), m)
    n = int(h / 0.9)
    for k in range(4):                                                     # signs down the middle of each side
        t = Turned(s, x, y, 90 * k)
        for i in range(1, n):
            z = z0 + (z1 - z0) * i / n
            q = a + (b - a) * (z - z0) / (z1 - z0) + 0.02
            u = w * (0.34 if i % 2 else 0.2)
            t.poly([(-u, q, z), (u, q, z), (u, q - 0.005, z + 0.3), (-u, q - 0.005, z + 0.3)], (0, 1, 0), WHITE)


def sphinx(s, m='granite_red'):
    """Lying, head to +Y, 2.4 m long, on its base; draw it through Turned."""
    b = lambda x0, x1, y0, y1, z0, z1, k=m: cella.box(s, x0, x1, y0, y1, z0, z1, k)
    b(-0.6, 0.6, -1.4, 1.5, -0.1, 0.95, WHITE)
    b(-0.7, 0.7, -1.5, 1.6, 0.9, 1.08, WHITE)
    L = lambda p, q, r0, r1, n=6: G.limb(s, p, q, r0, r1, m, n)
    L((0, -1.0, 1.42), (0, 0.55, 1.55), 0.42, 0.36, 8)
    for sx in (-1, 1):
        L((sx * 0.3, -1.05, 1.3), (sx * 0.4, -0.4, 1.28), 0.26, 0.2)
        L((sx * 0.25, 0.4, 1.22), (sx * 0.25, 1.4, 1.17), 0.15, 0.13)
    L((0, 0.5, 1.5), (0, 0.72, 2.0), 0.33, 0.24)
    cella.drum(s, 0, 0.75, 0.36, 0.25, 1.72, 2.42, m, 7)
    b(-0.14, 0.14, 0.92, 1.05, 1.95, 2.3)


def lion(s, m='granite_red'):
    b = lambda x0, x1, y0, y1, z0, z1, k=m: cella.box(s, x0, x1, y0, y1, z0, z1, k)
    b(-0.75, 0.75, -1.6, 1.8, -0.1, 1.3, WHITE)
    b(-0.85, 0.85, -1.7, 1.9, 1.25, 1.45, WHITE)
    L = lambda p, q, r0, r1, n=7: G.limb(s, p, q, r0, r1, m, n)
    L((0, -1.2, 1.9), (0, 0.8, 2.05), 0.46, 0.44, 8)
    for sx in (-1, 1):
        L((sx * 0.36, -1.2, 1.7), (sx * 0.46, -0.3, 1.66), 0.3, 0.22)
        L((sx * 0.3, 0.6, 1.62), (sx * 0.28, 1.65, 1.6), 0.18, 0.16)
    L((0, 0.65, 2.1), (0, 1.0, 2.5), 0.5, 0.5, 8)
    L((0, 0.95, 2.5), (0, 1.5, 2.45), 0.38, 0.25)


def river(s, z, nile):
    """A river god on his side, a horn of plenty on his arm."""
    s_ = lambda x0, x1, y0, y1, z0, z1, k=WHITE: cella.box(s, x0, x1, y0, y1, z0, z1, k)
    s_(-1.9, 1.9, -0.75, 0.75, z - 0.1, z + 0.75)
    z += 0.73
    k = 0.55
    L = lambda p, q, rp, rq, n=6: G.limb(s, (p[0] * k, p[1] * k, z + p[2] * k), (q[0] * k, q[1] * k, z + q[2] * k), rp * k, rq * k, WHITE, n)
    for a in (((-1.4, 0, 0.6), (-1.9, 0, 2.2), 0.62, 0.72), ((-1.9, 0, 2.15), (-1.95, 0, 2.6), 0.68, 0.24), ((-1.95, 0, 2.5), (-1.85, 0.05, 3.35), 0.36, 0.42), ((-1.5, 0, 0.62), (0.5, 0.3, 0.75), 0.62, 0.46),
              ((0.5, 0.3, 0.8), (2.6, 0.4, 0.35), 0.42, 0.24), ((-1.2, -0.3, 0.6), (0.9, -0.35, 1.3), 0.5, 0.4), ((0.9, -0.35, 1.25), (2.2, -0.3, 0.25), 0.36, 0.24), ((-2.55, 0.9, 1.0), (-2.75, 0.9, 2.7), 0.12, 0.42), ((-1.35, 0.3, 2.2), (0, 0.5, 1.5), 0.25, 0.18)):
        L(*a)
    s_(-3.3 * k, -2.3 * k, -0.6 * k, 0.6 * k, z - 0.02, z + 0.95 * k)
    if nile:                                                              # the children who climb over the Nile
        for i in range(6):
            x = -0.7 + 0.42 * i
            L((x / k, 0.75 / k, 0.05), (x / k, 0.7 / k, 0.9), 0.2, 0.16, 5)
            L((x / k, 0.7 / k, 0.9), (x / k, 0.7 / k, 1.3), 0.15, 0.13, 5)


def temple_of_isis(s, fine=True):
    """Four columns on a high platform, a flat Egyptian cornice and over it a curved gable with the goddess on her dog."""
    t = K.Xf(s, p=(0.0, 90.0), ex=(-1.0, 0.0), ey=(0.0, -1.0))               # it looks south, down the avenue
    top = 1.8
    t.box(-7.6, 7.6, -13.0, 9.4, -1.0, top, WHITE)
    t.box(-7.9, 7.9, -13.3, 9.7, -0.9, 0.4, WHITE)
    t.box(-7.9, 7.9, -13.3, 9.7, top - 0.32, top + 0.01, WHITE)
    ze = top + 7.6
    if fine:
        for k in range(6):
            t.box(-4.0, 4.0, 9.3, 9.7 + 0.36 * k, -0.6, top - 0.3 * k, WHITE)
        for sx in (-1, 1):
            a, b = sorted((sx * 4.0, sx * 5.6))
            t.box(a, b, 9.3, 12.2, -0.6, 1.2, WHITE)
            lion(Turned(t, sx * 4.8, 13.8, 0))
        for x in (-6.2, -2.3, 2.3, 6.2):
            lotus(t, x, 8.0, top, 0.95, 7.6, WHITE, WHITE, 12)
            cella.drum(t, x, 8.0, 0.62, 0.6, top + 0.28, top + 1.7, WHITE, 12)     # the foot of the shaft with its carved priests
            for a in (0, 90, 180, 270):
                R.person(Turned(t, x, 8.0, a), 0, top + 0.33, 1.3, WHITE, 'dress' if a % 180 else 'toga', y=0.55)
        for y in (4.6,):
            for x in (-6.2, 6.2):
                lotus(t, x, y, top, 0.95, 7.6, WHITE, WHITE, 12)
        cella.room(t, 6.8, -12.0, 2.4, top, ze + 0.05, (3.2, 5.6), t=0.8, wall=WHITE, inner=STONE, floor=WHITE, ceiling='tile', trim=WHITE, leaf='bronze_gilt', image=None)
        q = Turned(t, 0, -9.6, 0)                                                   # Isis with rattle and pail
        q_ = lambda *a: cella.box(q, *a)
        q_(-1.1, 1.1, -1.0, 1.0, top, top + 1.5, 'granite_red')
        cella.figure(q, 0, 0, top + 1.48, 3.6, WHITE)
        cella.drum(q, 0, 0, 0.34, 0.1, top + 4.95, top + 5.15, 'bronze_gilt', 8)
        G.limb(q, (0, 0, top + 5.1), (0, 0.05, top + 5.75), 0.3, 0.3, 'bronze_gilt', 8)
        for sx in (-1, 1):
            t.box(*sorted((sx * 3.4, sx * 4.4)), -10.8, -9.8, top, top + 1.0, WHITE)
            G.limb(t, (sx * 3.9, -10.3, top + 0.95), (sx * 3.9, -10.3, top + 2.6), 0.4, 0.3, 'granite_red', 7)
    else:
        t.box(-6.8, 6.8, -12.0, 8.6, top - 0.1, ze + 0.05, WHITE)
    t.box(-7.2, 7.2, -12.4, 9.0, ze, ze + 1.0, WHITE)
    cornice(t, -7.2, 7.2, -12.4, 9.0, ze + 1.5)
    t.box(-7.2, 7.2, -12.4, 9.0, ze + 0.95, ze + 1.55, WHITE)
    n = 10 if fine else 4
    r, zc = 9.4, ze + 1.6 - 5.4
    a0 = math.acos(7.5 / r)
    sec = [(r * math.cos(a0 + (math.pi - 2 * a0) * i / n), zc + r * math.sin(a0 + (math.pi - 2 * a0) * i / n)) for i in range(n + 1)]
    t.prism(sec, -12.5, 9.1, ['tile'] * n + [WHITE], WHITE, axis='y')
    if fine:
        k = [(x * 1.05, zc + (z - zc) * 1.05) for x, z in sec]
        for i in range(n):                                                          # the curved cornice of the gable
            t.prism([sec[i], k[i], k[i + 1], sec[i + 1]], 8.95, 9.5, WHITE, WHITE, axis='y')
        g = Turned(t, 0, 9.12, 0)
        z = ze + 1.75
        G.limb(g, (-1.3, 0.1, z + 0.95), (1.1, 0.1, z + 1.05), 0.42, 0.36, WHITE, 6)       # Isis riding the dog Sirius
        G.limb(g, (1.0, 0.1, z + 1.2), (1.6, 0.1, z + 1.8), 0.26, 0.2, WHITE, 6)
        for x in (-1.1, -0.7, 0.8, 1.1):
            G.limb(g, (x, 0.1, z), (x * 0.95, 0.1, z + 0.9), 0.1, 0.16, WHITE, 5)
        R.person(g, -0.1, z + 0.95, 1.9, 'bronze_gilt', 'dress', y=0.2)
        disk(Turned(t, 0, 9.3, 0), ze + 0.52, 0.5)


def disk(s, z, r):
    """The winged sun with its two cobras."""
    G.limb(s, (0, 0.05, z), (0, 0.22, z), r, r, 'bronze_gilt', 10)
    for sx in (-1, 1):
        for i in range(3):
            G.limb(s, (sx * r * 0.8, 0.1, z + 0.1 - 0.12 * i), (sx * r * (4.2 - 0.6 * i), 0.1, z + 0.24 - 0.22 * i), 0.1, 0.05, 'bronze_gilt', 4)


def walk(s, x, y0, y1, sx):
    """A covered walk along the inside of the long wall, from y0 to y1; `x` is the inner face of the wall."""
    n = max(2, round((y1 - y0) / 4.4))
    for i in range(n + 1):
        y = y0 + 0.6 + (y1 - y0 - 1.2) * i / n
        lotus(s, sx * (x - 4.6), y, 0.15, 0.68, 4.9)
    a, b = sorted((sx * (x - 5.2), sx * (x + 0.1)))
    s.box(a, b, y0, y1, -0.5, 0.15, STONE)
    a, b = sorted((sx * (x - 5.0), sx * (x - 4.2)))
    s.box(a, b, y0, y1, 5.0, 5.9, WHITE)
    s.prism([(sx * (x - 5.5), 5.85), (sx * (x + 0.1), 7.0), (sx * (x + 0.1), 7.35), (sx * (x - 5.5), 6.2)][::sx], y0 - 0.05, y1 + 0.05, ['tile'] * 4, STONE, axis='y')


def isis_court(s):
    x = HX - T_W
    for sx in (-1, 1):
        walk(s, x, YA + 2.0, HY - T_W, sx)
        for i in range(6):                                                         # the avenue
            sphinx(Turned(s, sx * 6.0, 33.0 + 6.4 * i, 90 * sx))
        obelisk(s, sx * 9.8, 36.2, 6.3, 0.42)
        obelisk(s, sx * 9.8, 68.4, 5.5, 0.38)
        for y in (46.0, 58.0):                                                     # Thoth as a baboon, Horus as a falcon
            s.box(sx * 9.8 - 0.6, sx * 9.8 + 0.6, y - 0.6, y + 0.6, -0.1, 1.2, WHITE)
            q = Turned(s, sx * 9.8, y, 90 * sx)
            G.limb(q, (0, -0.1, 1.18), (0, 0, 2.2), 0.45, 0.32, 'granite_red', 7)
            G.limb(q, (0, 0.05, 2.1), (0, 0.32, 2.45), 0.28, 0.16, 'granite_red', 6)
    s.box(-2.2, 2.2, 74.0, 76.2, -0.1, 0.3, STONE)                                     # the altar before the stair
    s.box(-1.3, 1.3, 74.4, 75.8, 0.25, 1.4, WHITE)
    for sx in (-1, 1):
        s.box(*sorted((sx * 1.0, sx * 1.35)), 74.35, 75.85, 1.35, 1.75, WHITE)
    # the well of Nile water beside the temple
    s.box(-17.4, -12.6, 84.0, 88.8, -0.1, 3.4, STONE, mats={'Z': 'tile'})
    cornice(s, -17.4, -12.6, 84.0, 88.8, 3.6)
    s.box(-15.8, -14.2, 83.9, 84.1, 0.05, 2.4, 'bronze_gilt')


def pylon(s, y, gate):
    """A cross wall between two courts: a gate between two sloping towers."""
    for sx in (-1, 1):
        x0, x1 = sorted((sx * gate, sx * (gate + 6.0)))
        P = lambda e, z: [(x0 + (e if sx > 0 else e), y - 1.7 + e, z), (x1 - e, y - 1.7 + e, z), (x1 - e, y + 1.7 - e, z), (x0 + e, y + 1.7 - e, z)]
        A, B = P(0.0, -0.5), P(0.55, 11.5)
        for i, look in enumerate(((0, -1, 0.05), (1, 0, 0.05), (0, 1, 0.05), (-1, 0, 0.05))):
            j = (i + 1) % 4
            s.poly([A[i], A[j], B[j], B[i]], look, WHITE)
        s.poly(B, (0, 0, 1), WHITE); s.poly(A, (0, 0, -1), WHITE)
        cornice(s, x0 + 0.6, x1 - 0.6, y - 1.1, y + 1.1, 12.0)
        for f in (0, 180):                                                         # masts, and gods cut on the towers
            q = Turned(s, (x0 + x1) / 2, y, f)
            R.person(q, 0, 1.4, 5.2, 'granite_red', 'dress' if (f == 0) == (sx > 0) else 'toga', y=1.45)
        a, b = sorted((sx * (gate + 5.9), sx * (HX - T_W + 0.05)))
        s.box(a, b, y - 0.45, y + 0.45, -0.5, H_W, STONE)
        cornice(s, a, b, y - 0.45, y + 0.45, H_W + 0.3)
    s.box(-gate - 0.3, gate + 0.3, y - 1.0, y + 1.0, 6.6, 8.6, WHITE)
    cornice(s, -gate - 0.1, gate + 0.1, y - 1.0, y + 1.0, 8.9)
    for f in (0, 180):
        disk(Turned(s, 0, y + (1.02 if f == 0 else -1.02), f), 7.6, 0.62)


def middle_court(s):
    x = HX - T_W
    for sx in (-1, 1):
        walk(s, x, YB + 1.0, YG - 7.2, sx)
        walk(s, x, YG + 7.2, YA - 2.0, sx)
    obelisk(s, 0, YG, 16.5, 0.72, 3.4)                                                # Domitian's obelisk, now in the Piazza Navona (est)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lion(Turned(s, sx * 5.0, YG + sy * 5.0, -45 * sx * sy if sy > 0 else 180 + 45 * sx))
    # east: the Arch to Isis, three ways through, four columns, a chariot on top
    t = Turned(s, HX - 1.9, YG, -90)
    g = K.Xf(s, p=(HX - 1.9, YG), ex=(0.0, -1.0), ey=(1.0, 0.0))
    ways = [(-6.0, -3.6, 3.6, True), (-1.75, 1.75, 4.6, True), (3.6, 6.0, 3.6, True)]
    wall(g, -7.4, 7.4, -0.5, 8.2, ways, -1.8, 1.8, WHITE)
    g.box(-7.6, 7.6, -2.0, 2.0, 8.1, 8.7, WHITE)
    g.box(-7.2, 7.2, -1.6, 1.6, 8.6, 11.0, WHITE)
    g.box(-7.6, 7.6, -2.0, 2.0, 10.9, 11.4, WHITE)
    for ya in (-2.25, 2.25):
        for xa in (-6.9, -2.7, 2.7, 6.9):
            g.box(xa - 0.42, xa + 0.42, ya - 0.42, ya + 0.42, -0.5, 1.3, WHITE)
            lotus(g, xa, ya, 1.3, 0.6, 6.0, 'granite_red', WHITE, 10)
            g.box(xa - 0.42, xa + 0.42, ya - 0.42, ya + 0.42, 7.25, 8.75, WHITE)
    for f in (0, 180):
        q = Turned(t, 0, 1.62 if f == 0 else -1.62, f)
        for xa, kind in ((-5.0, 'captive'), (-4.0, 'soldier'), (4.0, 'soldier'), (5.0, 'captive')):
            R.person(q, xa, 8.75, 1.9, WHITE, kind, turn=1 if xa < 0 else -1)
        disk(q, 9.8, 0.6)
    R.chariot(t, 11.38)
    # west: the four-way arch of Hadrian towards the Saepta
    g = K.Xf(s, p=(-HX + 4.5, YG), ex=(0.0, 1.0), ey=(-1.0, 0.0))
    for a in (-1, 1):
        for b in (-1, 1):
            x0, x1 = sorted((a * 2.6, a * 5.0)); y0, y1 = sorted((b * 2.6, b * 4.6))
            g.box(x0, x1, y0, y1, -0.5, 4.75, WHITE)
            g.box(x0 - 0.15, x1 + 0.15, y0 - 0.15, y1 + 0.15, -0.5, 0.6, WHITE)
            g.box(x0 - 0.15, x1 + 0.15, y0 - 0.15, y1 + 0.15, 4.4, 4.78, WHITE)
    for y0, y1 in ((-4.6, -2.6), (2.6, 4.6)):
        wall(g, -5.0, 5.0, 4.7, 9.4, [(-2.6, 2.6, 4.72, True)], y0, y1, WHITE)
    for x0, x1 in ((-5.0, -2.6), (2.6, 5.0)):
        wall(g, -2.65, 2.65, 4.7, 9.4, [(-2.6, 2.6, 4.72, True)], x0, x1, WHITE, axis='y')
    g.box(-2.7, 2.7, -2.7, 2.7, 7.5, 9.35, WHITE)
    g.box(-5.4, 5.4, -5.0, 5.0, 9.3, 9.9, WHITE)
    g.box(-4.8, 4.8, -4.4, 4.4, 9.85, 11.2, WHITE)


def serapeum(s):
    # its front: six columns and a gable towards the middle court
    y = YB
    for sx in (-1, 1):
        a, b = sorted((sx * 11.0, sx * (HX - T_W + 0.05)))
        s.box(a, b, y - 1.0, y, -0.5, H_W, STONE)
        cornice(s, a, b, y - 1.0, y, H_W + 0.3)
    s.box(-11.4, 11.4, y - 5.4, y + 3.2, -0.6, 0.3, WHITE)
    s.box(-11.9, 11.9, y - 5.9, y + 3.7, -0.6, 0.15, WHITE)
    for yy in (y + 2.3, y - 4.5):
        for i in range(6):
            lotus(s, -9.9 + 3.96 * i, yy, 0.3, 0.92, 7.6, 'granite_red', WHITE, 12)
    s.box(-10.7, 10.7, y - 5.2, y + 3.0, 7.85, 9.6, WHITE)
    cornice(s, -10.7, 10.7, y - 5.2, y + 3.0, 10.1)
    s.box(-10.7, 10.7, y - 5.2, y + 3.0, 9.55, 10.15, WHITE)
    s.prism([(-11.2, 10.2), (11.2, 10.2), (0.0, 13.8)], y - 5.5, y + 3.3, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    q = Turned(s, 0, y + 3.32, 0)
    R.shield(q, 0, 11.6, 2.0, 2.0, 'bronze_gilt', WHITE)
    G.limb(q, (0, 0.1, 11.1), (0, 0.2, 11.7), 0.45, 0.3, WHITE, 7)
    G.limb(q, (0, 0.2, 11.65), (0, 0.2, 12.2), 0.24, 0.26, WHITE, 7)
    for sx in (-1, 1):
        for i in range(3):
            G.limb(q, (sx * (2.0 + 1.6 * i), 0.1, 10.4), (sx * (3.4 + 1.6 * i), 0.1, 10.55 + 0.2 * (2 - i)), 0.24, 0.1, WHITE, 5)
    # straight sides, then the half round
    x = HX - T_W
    for sx in (-1, 1):
        walk(s, x, RY, YB - 1.0, sx)
    n = 22
    P = lambda r, a, z: (r * math.cos(a), RY - r * math.sin(a), z)
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        m = (a + b) / 2
        inn, out = (-math.cos(m), math.sin(m), 0), (math.cos(m), -math.sin(m), 0)
        mid = abs(m - math.pi / 2) < 0.24                                             # the shrine of Serapis opens here
        z0 = 7.2 if mid else -0.5
        s.poly([P(RC, a, z0), P(RC, b, z0), P(RC, b, H_W), P(RC, a, H_W)], inn, STONE)
        s.poly([P(HX, a, z0), P(HX, b, z0), P(HX, b, H_W), P(HX, a, H_W)], out, STONE)
        s.poly([P(RC, a, H_W), P(HX, a, H_W), P(HX, b, H_W), P(RC, b, H_W)], (0, 0, 1), STONE)
        s.poly([P(RC, a, z0), P(HX, a, z0), P(HX, b, z0), P(RC, b, z0)], (0, 0, -1), STONE)
        for r0, r1, z1, z2 in ((HX - 0.05, HX + 0.36, H_W - 0.1, H_W + 0.35), (RC - 0.3, RC + 0.05, H_W - 0.1, H_W + 0.35)):
            s.poly([P(r1, a, z1), P(r1, b, z1), P(r1, b, z2), P(r1, a, z2)], out, WHITE)
            s.poly([P(r0, a, z1), P(r0, b, z1), P(r0, b, z2), P(r0, a, z2)], inn, WHITE)
            s.poly([P(r0, a, z2), P(r1, a, z2), P(r1, b, z2), P(r0, b, z2)], (0, 0, 1), WHITE)
            s.poly([P(r0, a, z1), P(r1, a, z1), P(r1, b, z1), P(r0, b, z1)], (0, 0, -1), WHITE)
        # beam and roof of the walk
        for r0, r1, z1, z2 in ((RC - 5.0, RC - 4.2, 5.0, 5.9),):
            for r, l in ((r0, inn), (r1, out)):
                s.poly([P(r, a, z1), P(r, b, z1), P(r, b, z2), P(r, a, z2)], l, WHITE)
            s.poly([P(r0, a, z1), P(r1, a, z1), P(r1, b, z1), P(r0, b, z1)], (0, 0, -1), WHITE)
            s.poly([P(r0, a, z2), P(r1, a, z2), P(r1, b, z2), P(r0, b, z2)], (0, 0, 1), WHITE)
        lo, hi = RC - 5.5, RC + 0.1
        s.poly([P(lo, a, 6.2), P(hi, a, 7.35), P(hi, b, 7.35), P(lo, b, 6.2)], (inn[0], inn[1], 4), 'tile')
        s.poly([P(lo, a, 5.85), P(hi, a, 7.0), P(hi, b, 7.0), P(lo, b, 5.85)], (out[0], out[1], -4), 'tile')
        s.poly([P(lo, a, 5.85), P(lo, b, 5.85), P(lo, b, 6.2), P(lo, a, 6.2)], inn, 'tile')
        s.poly([P(hi, a, 7.0), P(hi, b, 7.0), P(hi, b, 7.35), P(hi, a, 7.35)], out, 'tile')
        s.poly([P(RC - 5.2, a, 0.15), P(RC + 0.05, a, 0.15), P(RC + 0.05, b, 0.15), P(RC - 5.2, b, 0.15)], (0, 0, 1), STONE)
        s.poly([P(RC - 5.2, a, -0.3), P(RC - 5.2, b, -0.3), P(RC - 5.2, b, 0.15), P(RC - 5.2, a, 0.15)], inn, STONE)
    for i in range(15):
        a = math.pi * (i + 0.5) / 15
        if abs(a - math.pi / 2) < 0.12:
            continue
        lotus(s, *P(RC - 4.6, a, 0)[:2], 0.15, 0.68, 4.9)
    for i in range(1, 8):                                                              # niches with statues in the curved wall
        a = math.pi * i / 8
        if i == 4:
            continue
        x, yy, _ = P(RC - 0.9, a, 0)
        q = Turned(s, x, yy, math.degrees(math.atan2(-(0 - x), RY - yy)))
        cella.box(q, -0.6, 0.6, -0.6, 0.6, 0.1, 1.2, WHITE)
        cella.figure(q, 0, 0, 1.18, 2.4, WHITE)
    # the shrine: a domed bay with the god enthroned
    y0 = RY - RC
    s.box(-4.9, -4.3, y0 - 1.55, y0 + 4.4, -0.5, 7.4, WHITE); s.box(4.3, 4.9, y0 - 1.55, y0 + 4.4, -0.5, 7.4, WHITE)
    s.box(-4.9, 4.9, y0 - 1.55, y0 - 0.95, -0.5, 7.4, WHITE)
    s.box(-4.4, 4.4, y0 - 1.0, y0 + 4.4, -0.5, 0.9, WHITE)
    for k in range(2):
        s.box(-4.2, 4.2, y0 + 4.3, y0 + 4.8 + 0.4 * k, -0.5, 0.6 - 0.3 * k, WHITE)
    s.box(-5.1, 5.1, y0 - 1.75, y0 + 4.6, 7.3, 8.1, WHITE)
    s.prism([(-5.4, 8.05), (5.4, 8.05), (0.0, 10.3)], y0 - 1.9, y0 + 4.8, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    q = Turned(s, 0, y0 + 1.6, 0)
    cella.enthroned(q, 0, 0, 0.88, 5.0, WHITE, 'bronze_gilt')
    cella.drum(q, 0, -0.35, 0.32, 0.48, 5.8, 6.5, 'bronze_gilt', 9)
    # the water before him: a half round basin with the bronze pine cone, Nile and Tiber at its ends
    m = 14
    A = [math.pi * i / m for i in range(m + 1)]
    s.poly([P(9.0, a, 0.32) for a in A], (0, 0, 1), 'water')
    for a, b in zip(A, A[1:]):
        out = (math.cos((a + b) / 2), -math.sin((a + b) / 2), 0)
        s.poly([P(9.6, a, -0.3), P(9.6, b, -0.3), P(9.6, b, 0.55), P(9.6, a, 0.55)], out, WHITE)
        s.poly([P(9.0, a, 0.2), P(9.0, b, 0.2), P(9.0, b, 0.55), P(9.0, a, 0.55)], (-out[0], -out[1], 0), WHITE)
        s.poly([P(9.0, a, 0.55), P(9.6, a, 0.55), P(9.6, b, 0.55), P(9.0, b, 0.55)], (0, 0, 1), WHITE)
    s.box(-9.6, 9.6, RY - 0.02, RY + 0.6, -0.3, 0.55, WHITE)
    G.limb(s, (0, RY - 3.6, 0.3), (0, RY - 3.6, 1.5), 0.9, 0.7, WHITE, 10)
    cone(s, 0, RY - 3.6, 1.45, 3.4)
    for sx in (-1, 1):
        river(Turned(s, sx * 12.6, RY + 1.6, 0, flip=sx < 0), 0.0, sx > 0)


def cone(s, x, y, z, h):
    prof = ((0.0, 0.5), (0.12, 0.8), (0.32, 0.92), (0.55, 0.78), (0.8, 0.45), (1.0, 0.08))
    for (a, r), (b, q) in zip(prof, prof[1:]):
        cella.drum(s, x, y, r * h / 3.4, q * h / 3.4, z + a * h - 0.01, z + b * h, 'bronze_gilt', 10)


def walls(s, fine=True):
    s.box(-HX, HX, RY, HY, -1.0, 0.0, STONE)
    n = 22 if fine else 8
    P = lambda a, z: (HX * math.cos(a), RY - HX * math.sin(a), z)
    A = [P(math.pi * i / n, 0.0) for i in range(n + 1)]
    s.poly(A, (0, 0, 1), STONE)
    for i in range(n):
        m = math.pi * (i + 0.5) / n
        s.poly([(*A[i][:2], -1.0), (*A[i + 1][:2], -1.0), A[i + 1], A[i]], (math.cos(m), -math.sin(m), 0), STONE)
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - T_W), sx * HX))
        for y0, y1 in ((RY, YG - 7.3), (YG + 7.3, HY)) if sx > 0 else ((RY, YG - 5.0), (YG + 5.0, HY)):
            s.box(a, b, y0, y1, -0.5, H_W, STONE)
            if fine:
                cornice(s, a, b, y0, y1, H_W + 0.3)
    s.box(-HX, HX, HY - T_W, HY, -0.5, H_W, STONE)
    if fine:
        cornice(s, -HX, HX, HY - T_W, HY, H_W + 0.3)


def build_L0():
    s = Sink()
    walls(s)
    isis_court(s)
    temple_of_isis(s)
    pylon(s, YA, 2.6)
    middle_court(s)
    serapeum(s)
    return s


def build_L1():
    s = Sink()
    walls(s, False)
    temple_of_isis(s, False)
    x = HX - T_W
    for sx in (-1, 1):
        a, b = sorted((sx * (x - 5.2), sx * (x + 0.1)))
        s.box(a, b, RY, YG - 7.0, -0.1, 6.6, STONE, mats={'Z': 'tile'})
        s.box(a, b, YG + 7.0, HY - 0.5, -0.1, 6.6, STONE, mats={'Z': 'tile'})
        a, b = sorted((sx * 2.6, sx * 8.6))
        s.box(a, b, YA - 1.3, YA + 1.3, -0.5, 12.0, WHITE)
        a, b = sorted((sx * 8.5, sx * x))
        s.box(a, b, YA - 0.4, YA + 0.4, -0.5, H_W, STONE)
        for y in (36.2, 68.4):
            s.prism([(sx * 9.8 - 0.4, 0), (sx * 9.8 + 0.4, 0), (sx * 9.8 + 0.25, 7.6), (sx * 9.8 - 0.25, 7.6)], y - 0.35, y + 0.35, 'granite_red', 'granite_red', axis='y')
    s.box(HX - 3.8, HX, YG - 7.4, YG + 7.4, 4.8, 11.2, WHITE)
    for y in (-6.9, -2.7, 2.7, 6.9):
        s.box(HX - 3.8, HX, YG + y - 0.5, YG + y + 0.5, -0.5, 4.9, WHITE)
    s.box(-HX, -HX + 9.1, YG - 5.0, YG + 5.0, 4.7, 11.0, WHITE)
    for a in (-3.8, 3.8):
        s.box(-HX, -HX + 2.0, YG + a - 1.2, YG + a + 1.2, -0.5, 4.8, WHITE)
        s.box(-HX + 7.0, -HX + 9.1, YG + a - 1.2, YG + a + 1.2, -0.5, 4.8, WHITE)
    s.prism([(-0.75, 0), (0.75, 0), (0.45, 19.5), (-0.45, 19.5)], YG - 0.6, YG + 0.6, 'granite_red', 'granite_red', axis='y')
    s.box(-10.7, 10.7, YB - 5.2, YB + 3.0, 7.8, 10.2, WHITE)
    s.prism([(-11.2, 10.15), (11.2, 10.15), (0.0, 13.8)], YB - 5.5, YB + 3.3, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    for i in range(6):
        s.box(-9.9 + 3.96 * i - 0.4, -9.9 + 3.96 * i + 0.4, YB + 1.9, YB + 2.7, 0.0, 7.9, 'granite_red')
    n = 8
    P = lambda r, a, z: (r * math.cos(a), RY - r * math.sin(a), z)
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        m = (a + b) / 2
        out = (math.cos(m), -math.sin(m), 0)
        s.poly([P(HX, a, -0.5), P(HX, b, -0.5), P(HX, b, H_W), P(HX, a, H_W)], out, STONE)
        s.poly([P(RC - 5.2, a, 0), P(RC - 5.2, b, 0), P(RC - 5.2, b, 6.4), P(RC - 5.2, a, 6.4)], (-out[0], -out[1], 0), WHITE)
        s.poly([P(RC - 5.2, a, 6.4), P(HX, a, H_W), P(HX, b, H_W), P(RC - 5.2, b, 6.4)], (0, 0, 1), 'tile')
        s.poly([P(RC - 5.2, a, 0), P(HX, a, -0.5), P(HX, b, -0.5), P(RC - 5.2, b, 0)], (0, 0, -1), STONE)
    return s


if __name__ == '__main__':
    C.kit_common.PALETTE.setdefault('water', 0x5f7f86)
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 45000, NAME + '_L1': 3000})
