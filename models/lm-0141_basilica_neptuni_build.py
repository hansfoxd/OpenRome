"""lm-0141 Basilica Neptuni: the vaulted hall of Neptune between the Pantheon and the Baths of Agrippa, as Hadrian rebuilt it and as it
stood in AD 210.

    blender --background --factory-startup --python models/lm-0141_basilica_neptuni_build.py

Builds lm-0141_basilica_neptuni_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the hall on the paving (Z = 0). +Y is the front with the main door (south in the plan), -Y the wall against the
rotunda of the Pantheon.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_figures as G
import lm_halls as H
import lm_relief                                             # noqa: F401  (palette key granite_red)
from lm_common import Turned, column

NAME = 'lm-0141_basilica_neptuni'
A, B, T = 22.5, 9.5, 1.75                                    # inner half length, inner half width, walls
BAY = 7.5                                                    # half a bay of the vault
SPRING, RISE, WALL, RIDGE = 14.2, 8.5, 24.0, 28.0
COL_D, COL_H, FLOOR = 1.15, 10.7, 0.1
YC, R = -43.7, 28.4                                          # centre and radius of the Pantheon's drum
BRICK, STONE, WHITE, RED = 'brick', 'travertine', 'marble', 'granite_red'


class Sink(C.Sink):
    add = C.Sink.poly


def skin(s, axis, ci, co, a, holes, niches):
    """An outer wall: marble inside up to the vault, brick outside, a core between. `holes` go through, `niches` only into the inside."""
    at = (lambda c: lambda u, z: (u, c, z)) if axis == 'x' else (lambda c: lambda u, z: (c, u, z))
    k = 1 if co > ci else -1
    out = (0, k, 0) if axis == 'x' else (k, 0, 0)
    back = tuple(-c for c in out)
    along = (1, 0, 0) if axis == 'x' else (0, 1, 0)
    low, high = [h for h in holes if h[2] < SPRING - 1], [h for h in holes if h[2] >= SPRING - 1]
    H.pane(s, at(ci), back, -a, a, 0.0, SPRING, low + niches, WHITE)
    H.pane(s, at(ci), back, -a, a, SPRING, WALL - 0.5, high, WHITE)
    H.pane(s, at(co), out, -a - T, a + T, -1.0, SPRING, [(h[0], h[1], -1.0 if h[2] < 0.01 else h[2]) + tuple(h[3:]) for h in low], BRICK)
    H.pane(s, at(co), out, -a - T, a + T, SPRING, WALL, high, BRICK)
    cm = co - k * 0.35
    H.pane(s, at(cm), back, -a - 0.5, a + 0.5, -0.5, SPRING, [(h[0], h[1], -0.5 if h[2] < 0.01 else h[2]) + tuple(h[3:]) for h in low], WHITE)
    H.pane(s, at(cm), back, -a - 0.5, a + 0.5, SPRING, WALL - 0.4, high, WHITE)
    for h in holes:
        H.lining(s, at(ci), at(co), along, h, STONE)


def niche(s, axis, c, k, u, r, z0, h, deep=None):
    """A half-round niche with a half dome, `r` half as wide, its sill at z0 and crown at z0 + h, going from the plane c towards k."""
    n, e = 8, (deep or r) / r
    P = lambda q, a, z: (u + q * math.cos(a), c + k * e * q * math.sin(a), z) if axis == 'x' else (c + k * e * q * math.sin(a), u + q * math.cos(a), z)
    top = z0 + h - r
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        m = (a + b) / 2
        lx, ly = -math.cos(m), -k * math.sin(m)
        look = (lx, ly, 0) if axis == 'x' else (ly, lx, 0)
        s.add([P(r, a, z0), P(r, b, z0), P(r, b, top), P(r, a, top)], look, STONE)
        for j in range(4):
            p, q = math.pi / 2 * j / 4, math.pi / 2 * (j + 1) / 4
            v = [P(r * math.cos(p), a, top + r * math.sin(p)), P(r * math.cos(p), b, top + r * math.sin(p)), P(r * math.cos(q), b, top + r * math.sin(q)), P(r * math.cos(q), a, top + r * math.sin(q))]
            s.add(v if j < 3 else v[:3], (*look[:2], -0.6), WHITE)
    s.add([P(r, math.pi * i / n, z0) for i in range(n + 1)], (0, 0, 1), WHITE)


def recess(s, axis, c, k, a, b, z0, z1, deep):
    """A square recess from a to b along the wall, `deep` deep."""
    P = lambda u, d, z: (u, c + k * d, z) if axis == 'x' else (c + k * d, u, z)
    D = lambda u, d: (u, k * d, 0) if axis == 'x' else (k * d, u, 0)
    s.add([P(a, deep, z0), P(b, deep, z0), P(b, deep, z1), P(a, deep, z1)], D(0, -1), STONE)
    s.add([P(a, 0, z0), P(a, deep, z0), P(a, deep, z1), P(a, 0, z1)], D(1, 0), WHITE)
    s.add([P(b, 0, z0), P(b, deep, z0), P(b, deep, z1), P(b, 0, z1)], D(-1, 0), WHITE)
    s.add([P(a, 0, z0), P(b, 0, z0), P(b, deep, z0), P(a, deep, z0)], (0, 0, 1), WHITE)
    s.add([P(a, 0, z1), P(b, 0, z1), P(b, deep, z1), P(a, deep, z1)], (0, 0, -1), WHITE)


def shells(s, axis, k):
    """Skins of the three cross vaults: 8 strips to every quarter."""
    n = 8
    for c in (-2 * BAY, 0.0, 2 * BAY):
        t = [-math.cos(math.pi * i / n) for i in range(n + 1)]
        z = [SPRING + RISE * math.sin(math.pi * i / n) for i in range(n + 1)]
        for i in range(n):
            p, q, zp, zq = t[i], t[i + 1], z[i], z[i + 1]
            m = (p + q) / 2
            for sx in (-1, 1):                                                     # where the vault runs along X, and along Y
                s.poly([(c + sx * BAY * abs(p), B * p, zp), (c + sx * BAY, B * p, zp), (c + sx * BAY, B * q, zq), (c + sx * BAY * abs(q), B * q, zq)], (0, -m, -0.5), WHITE)
                s.poly([(c + BAY * p, sx * B * abs(p), zp), (c + BAY * p, sx * B, zp), (c + BAY * q, sx * B, zq), (c + BAY * q, sx * B * abs(q), zq)], (-m, 0, -0.5), WHITE)
        for sx in (-1, 1):                                                         # the arch between two bays, a little lower than the vault
            if abs(c + sx * BAY) < A - 1:
                x = c + sx * BAY
                if sx < 0:
                    continue
                for i in range(n):
                    p, q = [(B * v, SPRING + RISE * w - 0.35) for v, w in ((t[i], (z[i] - SPRING) / RISE), (t[i + 1], (z[i + 1] - SPRING) / RISE))]
                    s.poly([(x - 0.8, *p), (x + 0.8, *p), (x + 0.8, *q), (x - 0.8, *q)], (0, -(p[0] + q[0]), -4), WHITE)
                    for e in (-1, 1):
                        s.poly([(x + 0.8 * e, *p), (x + 0.8 * e, *q), (x + 0.8 * e, q[0], q[1] + 0.6), (x + 0.8 * e, p[0], p[1] + 0.6)], (e, 0, 0), WHITE)


def emblem(t, z, kind):
    """One field of the frieze, facing +Y: a trident, a shell or a pair of dolphins."""
    b = lambda x0, x1, z0, z1, d=0.12: cella.box(t, x0, x1, -0.03, d, z + z0, z + z1, WHITE, bottom=True)
    if kind == 0:
        b(-0.035, 0.035, 0.1, 1.0)
        b(-0.2, 0.2, 0.62, 0.7)
        for x in (-0.2, 0.2):
            b(x - 0.03, x + 0.03, 0.62, 0.95)
    elif kind == 1:
        P = [(0.36 * math.cos(math.pi * i / 5), 0.42 + 0.42 * math.sin(math.pi * i / 5)) for i in range(6)] + [(-0.08, 0.14), (0.08, 0.14)]
        for (x0, z0), (x1, z1) in zip(P, P[1:] + P[:1]):
            t.poly([(x0, 0, z + z0), (x1, 0, z + z1), (0, 0.16, z + 0.42)], ((x0 + x1) / 2, 0.5, (z0 + z1) / 2 - 0.42), WHITE)
    else:
        for e in (-1, 1):                                                          # body arched, tail up, nose to the middle
            P = [(0.1, 0.24), (0.24, 0.42), (0.44, 0.4), (0.6, 0.62), (0.56, 0.92), (0.72, 0.94), (0.72, 0.58), (0.56, 0.22), (0.3, 0.14)]
            Q = [(e * x, 0.1, z + h) for x, h in P]
            for f in ((0, 1, 7, 8), (1, 2, 7), (2, 3, 6, 7), (3, 4, 5, 6)):
                t.poly([Q[i] for i in f], (0, 1, 0), WHITE)
            for i in range(9):
                p, q = Q[i], Q[(i + 1) % 9]
                t.poly([p, q, (q[0], -0.02, q[2]), (p[0], -0.02, p[2])], (e * (q[2] - p[2]) * -1, 0, (q[0] - p[0]) * e), WHITE)


def order(s):
    """Eight columns, the entablature that goes round the hall and the frieze on it."""
    z = FLOOR + COL_H
    for y0, y1 in ((-B - 0.1, -B + 0.42), (B - 0.42, B + 0.1)):                    # along the walls
        s.box(-A - 0.1, A + 0.1, y0, y1, z, z + 1.0, WHITE)
        s.box(-A - 0.1, A + 0.1, y0 + (0.08 if y0 > 0 else 0), y1 - (0 if y0 > 0 else 0.08), z + 0.95, z + 2.3, WHITE)
        s.box(-A - 0.1, A + 0.1, y0 - (0.5 if y0 > 0 else 0), y1 + (0 if y0 > 0 else 0.5), z + 2.25, z + 2.75, WHITE)
        s.box(-A - 0.1, A + 0.1, y0 - (0.25 if y0 > 0 else 0), y1 + (0 if y0 > 0 else 0.25), z + 2.7, z + 3.3, WHITE)
    for x0, x1 in ((-A - 0.1, -A + 0.4), (A - 0.4, A + 0.1)):
        s.box(x0, x1, -B + 0.3, B - 0.3, z + 0.01, z + 1.01, WHITE)
        s.box(x0 + (0.08 if x0 > 0 else 0), x1 - (0 if x0 > 0 else 0.08), -B + 0.3, B - 0.3, z + 0.95, z + 2.29, WHITE)
        s.box(x0 - (0.49 if x0 > 0 else 0), x1 + (0 if x0 > 0 else 0.49), -B + 0.3, B - 0.3, z + 2.26, z + 2.76, WHITE)
        s.box(x0 - (0.24 if x0 > 0 else 0), x1 + (0 if x0 > 0 else 0.24), -B + 0.3, B - 0.3, z + 2.7, z + 3.29, WHITE)
    for x in (-A + 1.05, -BAY, BAY, A - 1.05):
        for sy in (-1, 1):
            y = sy * (B - 1.05)
            s.box(x - 1.0, x + 1.0, *sorted((sy * (B - 2.02), sy * (B + 0.1))), -0.1, 0.55, WHITE)
            column(s, x, y, 0.5, COL_D, z - 0.5, shaft=RED)
            for e in (-1, 1):                                                      # leaves of the capital
                s.box(x + e * 0.62 - 0.12, x + e * 0.62 + 0.12, y - 0.7, y + 0.7, z - 1.35, z - 0.45, WHITE)
                s.box(x - 0.7, x + 0.7, y + e * 0.62 - 0.12, y + e * 0.62 + 0.12, z - 1.36, z - 0.46, WHITE)
            for d, a, b in ((0.0, 0.0, 1.02), (-0.06, 0.97, 2.31), (0.5, 2.27, 2.77), (0.22, 2.72, 3.31)):
                e = 0.85 + d
                s.box(x - e, x + e, *sorted((sy * (B - 1.9 - d), sy * (B + 0.1))), z + a + 0.01, z + b, WHITE)
    for deg, x0, x1, y in ((0, -A, A, -B + 0.34), (180, -A, A, -B + 0.34), (90, -B, B, -A + 0.32), (270, -B, B, -A + 0.32)):
        n = int((x1 - x0 - 3.6) / 1.75)
        for i in range(n + 1):
            u = (x0 + x1) / 2 + (i - n / 2) * 1.75
            if deg in (0, 180) and abs(abs(u) - BAY) < 1.5:
                continue
            c, q = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            emblem(Turned(s, u * c - y * q, u * q + y * c, deg), z + 1.12, (0, 2, 1, 2)[i % 4])


def inside(s):
    s.box(-A - 0.3, A + 0.3, -B - 0.3, B + 0.3, -0.6, FLOOR, WHITE)
    for i in range(9):                                                             # pale squares and red rounds in the floor
        for j in range(3):
            x, y = (i - 4) * 4.7, (j - 1) * 4.7
            s.poly([(x - 1.9, y - 1.9, FLOOR + 0.012), (x + 1.9, y - 1.9, FLOOR + 0.012), (x + 1.9, y + 1.9, FLOOR + 0.012), (x - 1.9, y + 1.9, FLOOR + 0.012)], (0, 0, 1), STONE)
            if (i + j) % 2:
                s.poly([(x + 1.3 * math.cos(math.pi * k / 6), y + 1.3 * math.sin(math.pi * k / 6), FLOOR + 0.024) for k in range(12)], (0, 0, 1), RED)
    s.box(-2.0, 2.0, -B - 2.6, -B - 0.2, 0.05, 1.7, WHITE)                          # Neptune in the great niche
    s.box(-2.2, 2.2, -B - 2.7, -B - 0.05, 0.05, 0.5, WHITE)
    G.neptune(Turned(s, 0, -B - 1.35, 0), 1.68, 2.1, 'marble')
    for u in (-19.0, -11.2, 11.2, 19.0):                                          # gods and heroes of the sea in the small niches
        for sy, deg in ((-1, 0), (1, 180)):
            t = Turned(s, u, sy * (B + 0.42), deg)
            cella.box(t, -0.42, 0.42, -0.36, 0.42, 1.55, 2.2, WHITE)
            cella.figure(t, 0, 0, 2.18, 2.15, 'marble')
    for x, y in ((15.0, -B - 0.3), (-15.0, -B - 0.3), (15.0, B + 0.3), (-15.0, B + 0.3)):    # ships' beaks on bases in the square recesses
        t = Turned(s, x, y, 0 if y < 0 else 180)
        cella.box(t, -1.1, 1.1, -0.45, 0.55, 0.05, 1.6, WHITE)
        for a, z0, z1 in ((0.5, 1.58, 2.1), (0.34, 2.05, 2.7)):
            t.poly([(-a, -0.4, z0), (0, 1.3, z0 + 0.15), (0, 1.3, z1), (-a, -0.4, z1)], (-1, 0.4, 0), 'bronze')
            t.poly([(a, -0.4, z0), (0, 1.3, z0 + 0.15), (0, 1.3, z1), (a, -0.4, z1)], (1, 0.4, 0), 'bronze')
            t.poly([(-a, -0.4, z1), (a, -0.4, z1), (0, 1.3, z1)], (0, 0, 1), 'bronze')
            t.poly([(-a, -0.4, z0), (a, -0.4, z0), (0, 1.3, z0 + 0.15)], (0, 0, -1), 'bronze')
    cella.box(s, -A - 0.02, A + 0.02, -B - 0.02, B + 0.02, -0.02, SPRING + RISE + 0.05, cella.ROOM)
    cella.box(s, -3.2, 3.2, -B - 3.1, -B, -0.02, 9.2, cella.ROOM)


def windows(a):
    return [(c - 4.0, c + 4.0, SPRING + 1.1, SPRING + 5.1, True) for c in a]


def bars(s, axis, ci, co, cs):
    for c in cs:
        for e in (-1.4, 1.4):
            u, m = c + e, (ci + co) / 2
            p = (u - 0.2, u + 0.2, m - 0.25, m + 0.25) if axis == 'x' else (m - 0.25, m + 0.25, u - 0.2, u + 0.2)
            s.box(*p, SPRING + 1.0, SPRING + 4.85, STONE)


def door(s, axis, c, k, half, h):
    """The marble case of a door on the outside of the wall c, and its bronze leaves folded back inside."""
    q = (lambda u0, u1, d0, d1: (u0, u1, *sorted((c + k * d0, c + k * d1)))) if axis == 'x' else (lambda u0, u1, d0, d1: (*sorted((c + k * d0, c + k * d1)), u0, u1))
    for e in (-1, 1):
        s.box(*q(*sorted((e * half, e * (half + 0.7))), -0.1, 0.22), -0.5, h + 0.02, WHITE)
        s.box(*q(*sorted((e * (half - 0.02), e * (half - 0.14))), -T - half + 0.3, -T + 0.2), FLOOR, h - 0.1, 'bronze')
    s.box(*q(-half - 0.95, half + 0.95, -0.1, 0.35), h, h + 0.95, WHITE)


def shell(s):
    """Walls outside, buttresses, cornice and the roof."""
    X, Y = A + T, B + T
    for sy in (-1, 1):
        for x in (-A - 0.6, -BAY, BAY, A + 0.6):
            if sy > 0:
                s.box(x - 1.15, x + 1.15, Y - 0.1, Y + 0.7, -1.0, 23.0, BRICK)
                s.box(x - 1.3, x + 1.3, Y - 0.1, Y + 0.85, 22.9, 23.3, STONE)
        for z0, z1, d in ((SPRING - 0.2, SPRING + 0.35, 0.3), (WALL - 0.5, WALL - 0.05, 0.45), (WALL - 0.08, WALL + 0.35, 0.95)):
            s.box(-X - d, X + d, *sorted((sy * (Y - 0.2), sy * (Y + d))), z0, z1, STONE)
    for sx in (-1, 1):
        s.box(*sorted((sx * (X - 0.2), sx * (X + 0.29))), -Y - 0.25, Y + 0.25, SPRING - 0.19, SPRING + 0.34, STONE)
        for y in (-7.6, 7.6):
            s.box(*sorted((sx * (X - 0.1), sx * (X + 0.7))), y - 1.1, y + 1.1, -1.0, 22.4, BRICK)
    s.box(-X - 0.8, X + 0.8, -Y - 0.8, Y + 0.8, -1.0, -0.02, STONE)
    e = 0.9
    s.prism([(-Y - e, WALL + 0.3), (Y + e, WALL + 0.3), (0, RIDGE + 0.32)], -X - 0.35, X + 0.35, [STONE, 'tile', 'tile'], BRICK, axis='x')
    for sx in (-1, 1):                                                             # raking cornices of the two gables
        for sy in (-1, 1):
            z = lambda y: RIDGE + 0.34 - (RIDGE - WALL + 0.02) * y / (Y + e)
            x0, x1 = sorted((sx * (X + 0.25), sx * (X + 0.75)))
            s.prism([(sy * 0.0, z(0) - 0.35), (sy * (Y + e), z(Y + e) - 0.35), (sy * (Y + e), z(Y + e) + 0.12), (0.0, z(0) + 0.12)], x0, x1, STONE, STONE, axis='x')
    # the grand front door between two columns under a gable
    for x in (-4.0, 4.0):
        s.box(x - 1.0, x + 1.0, Y - 0.1, Y + 2.6, -1.0, 0.55, WHITE)
        column(s, x, Y + 1.7, 0.5, 1.0, 9.0, shaft=RED)
    s.box(-5.0, 5.0, Y - 0.1, Y + 2.35, 9.48, 11.0, WHITE)
    s.prism([(-5.4, 10.9), (5.4, 10.9), (0, 13.2)], Y - 0.1, Y + 2.75, WHITE, WHITE, axis='y')
    s.box(-2.95, 2.95, Y - 0.05, Y + 1.3, -1.0, 0.09, WHITE)


def joined(s, fine=True):
    """The brick chambers that Hadrian's masons put between the hall and the drum."""
    n = 6 if fine else 2
    arc = lambda x: YC + math.sqrt((R - 0.7) ** 2 - x * x)
    for x0, x1, z0, z1 in ((-21.5, -3.4, -1.0, 12.6), (3.4, 21.5, -1.0, 12.6), (-3.5, 3.5, 9.4, 12.5)):
        xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
        K.slab_poly(s, [(x, arc(x)) for x in xs] + [(x1, -B - T + 0.12), (x0, -B - T + 0.12)], z0, z1, 'tile', BRICK)
    if fine:
        for sx in (-1, 1):
            for z in (6.2, 12.2):
                s.box(*sorted((sx * 21.3, sx * 21.75)), arc(21.5), -B - T + 0.2, z, z + 0.5, STONE)


def build_L0():
    s = Sink()
    small = lambda sgn: [(u - 0.85, u + 0.85, 1.6, 5.6, True) for u in (-19.0, -11.2, 11.2, 19.0)]
    square = [(-16.5, -13.5, 0.0, 6.4), (13.5, 16.5, 0.0, 6.4)]
    big = [(-3.0, 3.0, 0.0, 9.0, True)]
    front = [(-2.2, 2.2, 0.0, 7.6)]
    skin(s, 'x', -B, -B - T, A, windows((-15, 0, 15)), sorted(small(-1) + square + big))
    skin(s, 'x', B, B + T, A, windows((-15, 0, 15)) + front, sorted(small(1) + square))
    skin(s, 'y', A, A + T, B, windows((0,)), [(-3.2, 3.2, 0.0, 8.4)])
    skin(s, 'y', -A, -A - T, B, windows((0,)) + [(-1.8, 1.8, 0.0, 6.2)], [])
    for u in (-19.0, -11.2, 11.2, 19.0):
        niche(s, 'x', -B, -1, u, 0.85, 1.6, 4.0)
        niche(s, 'x', B, 1, u, 0.85, 1.6, 4.0)
    for sy in (-1, 1):
        for x in (-15.0, 15.0):
            recess(s, 'x', sy * B, sy, x - 1.5, x + 1.5, 0.0, 6.4, 1.2)
    niche(s, 'x', -B, -1, 0.0, 3.0, 0.0, 9.0)
    recess(s, 'y', A, 1, -3.2, 3.2, 0.0, 8.4, 1.2)
    G.pedestal(Turned(s, A - 0.1, 0, 90), 1.0, 0.9, 0.0, 1.8, WHITE, foot=0.1)      # Agrippa with his naval crown
    cella.figure(Turned(s, A - 0.1, 0, 90), 0, 0, 1.78, 3.0, 'bronze')
    for sy in (-1, 1):
        bars(s, 'x', sy * B, sy * (B + T), (-15, 0, 15))
    for sx in (-1, 1):
        bars(s, 'y', sx * A, sx * (A + T), (0,))
    door(s, 'x', B + T, 1, 2.2, 7.6)
    door(s, 'y', -A - T, -1, 1.8, 6.2)
    shells(s, 'x', 1)
    order(s)
    inside(s)
    shell(s)
    joined(s)
    return s


def build_L1():
    s = Sink()
    X, Y = A + T, B + T
    s.box(-X, X, -Y, Y, -1.0, WALL, BRICK)
    for sy in (-1, 1):
        s.box(-X - 0.8, X + 0.8, *sorted((sy * (Y - 0.2), sy * (Y + 0.9))), WALL - 0.4, WALL + 0.35, STONE)
        for x in (-15, 0, 15):
            s.poly([(x + 4 * math.cos(math.pi * i / 6), sy * (Y + 0.04), SPRING + 1.1 + 4 * math.sin(math.pi * i / 6)) for i in range(7)], (0, sy, 0), 'bronze')
    s.prism([(-Y - 0.9, WALL + 0.3), (Y + 0.9, WALL + 0.3), (0, RIDGE + 0.32)], -X - 0.7, X + 0.7, [STONE, 'tile', 'tile'], BRICK, axis='x')
    s.box(-5.0, 5.0, Y - 0.1, Y + 2.35, 9.48, 11.0, WHITE)
    for x in (-4.0, 4.0):
        s.box(x - 0.55, x + 0.55, Y + 1.1, Y + 2.2, -1.0, 9.5, RED)
    s.prism([(-5.4, 10.9), (5.4, 10.9), (0, 13.2)], Y - 0.1, Y + 2.75, WHITE, WHITE, axis='y')
    s.box(-2.2, 2.2, Y, Y + 0.05, 0.0, 7.6, 'bronze')
    joined(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
