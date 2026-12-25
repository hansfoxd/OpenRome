"""An imperial bath block one can walk through, all on one axis: open swimming pool, cold hall, warm hall and a round hot hall,
with the lesser rooms and an exercise court on each side. Used by the Baths of Nero (lm-0075) and of Trajan (M31).

Not a build script. A build script fills a `Plan` and calls `shell`, `far`, `rooms`, `inside` and `people` with it.
Frame of the block: +Y the entrance and the swimming pool, -Y the hot side, floor at Z = 0, symmetric about X = 0. A plan
with `turn` (degrees) and `at` (x, y) stands turned in its model, and with `size` it is larger than drawn here. Dimensions are estimates; walls stand on the lines below.
"""
import math

import lm_halls as H
import MT_thermae_titi_build as T

W, white, ochre, red, brick = H.wall, 'stucco_white', 'stucco_ochre', 'painted_red', 'brick'
T.PALETTE.update(tile=0xb06a48, cocciopesto=0xb98a72, marble_giallo=0xd8b765, marble_pavonazzetto=0xa890a8, granite=0xb0b0ac, tufa=0x9c8a68)

S, PAR, CEIL = 9.0, 9.5, 8.2          # roof of the lesser rooms, their parapet, their ceilings
XA, XB, XC = 24.0, 43.0, 44.0         # half the cold hall; the lesser rooms run from XA + 1 to XB; the court starts at XC
N = 24                                # sides of the round hall
CY, R_IN, R_OUT = -29.9, 13.0, 15.0
APO, APO_OUT = R_IN * math.cos(math.pi / N), R_OUT * math.cos(math.pi / N)
A_H, A_R = 8.6, R_IN * math.sin(math.radians(22.5))     # apses of the round hall: height, inner radius
# rooms on each side: x0, x1, y0, y1
VEST, PASS, SIDE = (25.0, 43.0, 37.0, 49.0), (36.0, 43.0, 26.0, 36.0), (25.0, 35.0, 26.0, 36.0)
DRESS1, DRESS2 = (25.0, 43.0, 13.5, 25.0), (25.0, 43.0, 1.0, 12.5)
SWEAT, OIL = (13.0, 26.0, -15.0, 0.0), (27.0, 43.0, -15.0, 0.0)
HOT2, REST = (17.0, 30.0, -33.0, -16.0), (31.0, 43.0, -33.0, -16.0)
TEPID, COLD, POOL = (-12.0, 12.0, -14.0, 0.0), (-24.0, 24.0, 1.0, 25.0), (-24.0, 24.0, 26.0, 49.0)
# doors: (from, to, sill, head[, round])
D_N, D_NV = (-2.0, 2.0, 0, 6.0, True), (32.5, 35.5, 0, 5.4, True)
D_PV, D_FN, D_FS = (42.0, 44.4, 0, 4.4, True), (-2.0, 2.0, 0, 6.4, True), (-1.5, 1.5, 0, 5.0, True)
D_F2, D_F1 = (8.6, 11.0, 0, 4.4, True), (15.0, 17.4, 0, 4.4, True)
D_PP, D_VK, D_SP = (38.4, 40.8, 0, 4.0, True), (41.8, 44.2, 0, 4.2, True), (30.0, 32.0, 0, 3.6)
D_12, D_1K, D_2O = (39.0, 41.2, 0, 3.6), (18.0, 20.4, 0, 4.0, True), (33.0, 35.2, 0, 3.6)
D_TS, D_SO, D_SH, D_OR = (-8.1, -5.9, 0, 3.6), (-8.1, -5.9, 0, 3.6), (20.0, 22.2, 0, 3.6), (36.0, 38.2, 0, 3.6)
D_HR, D_RG, D_ROT = (-25.6, -23.4, 0, 3.6), (-26.0, -23.6, 0, 4.0, True), (-1.1, 1.1, 0, 3.6)
D_KX = (23.5, 26.5, 0, 4.8, True)


class Plan:
    """What differs from bath to bath."""
    x1 = 69.0                                     # clear end of the exercise courts
    spring = 12.0                                 # springing of the vault of the cold hall
    drum, dome_h, eye = 18.0, 11.5, 2.4           # round hall: height of its wall, rise of the dome inside, radius of its eye
    apses = False                                 # three apses with hot pools on the sunny side, else pools inside the round hall
    portico = False                               # a portico along the entrance front
    outer, court = ochre, red
    order, order2, stone = 'granite', 'marble_giallo', 'marble_pavonazzetto'    # columns of the cold hall, of the hot one; wall panels
    inlay = 'marble_giallo'
    colonnade = False                             # a colonnade round the open pool
    turn, at, size = 0.0, (0.0, 0.0), 1.0
    bathers, clothed = 48, 14
    clock = 0                                     # shifts the colours of the lesser rooms


LOW = 1.2                             # what is lower keeps its height when the block is made larger: steps, benches, tables, water


def rise(p, z):
    return z if z <= LOW else LOW + (z - LOW) * p.size


class Grown:
    """A Sink that makes what is added to it larger in plan by `p.size`, and in height above LOW."""
    def __init__(s, sink, p):
        s.sink, s.p = sink, p

    def add(s, pts, look, mat):
        s.sink.add([(x * s.p.size, y * s.p.size, rise(s.p, z)) for x, y, z in pts], look, mat)


def frame(s, p):
    if p.turn or p.at != (0.0, 0.0):
        s = H.Turned(s, p.at[0], p.at[1], p.turn)
    return Grown(s, p) if p.size != 1.0 else s


def out(p, x, y, z):
    c, t = p.size * math.cos(math.radians(p.turn)), p.size * math.sin(math.radians(p.turn))
    z = rise(p, z)
    return [round(p.at[0] + x * c - y * t, 2), round(p.at[1] + x * t + y * c, 2), round(z, 2)]


def openings(p):
    """Facets of the round hall under the apses: 18 is the one on the axis, at the hot end."""
    return {17: 1, 18: 1, 19: 1, 13: 1, 14: 1, 15: 1, 21: 1, 22: 1, 23: 1} if p.apses else {}


APSE_AT = (270.0, 210.0, 330.0)


def round_hall(s, p):
    a0 = -math.pi / N
    O, I = H.ring(0, CY, R_OUT, N, a0, a0 + 2 * math.pi), H.ring(0, CY, R_IN, N, a0, a0 + 2 * math.pi)
    gap = openings(p)
    for i in range(N):
        low = i > 12
        if i in gap:
            H.skew_wall(s, O[i], O[i + 1], I[i], I[i + 1], A_H, S, [], p.outer, white)
            s.add([(*O[i], A_H), (*O[i + 1], A_H), (*I[i + 1], A_H), (*I[i], A_H)], (0, 0, -1), white)
        else:
            holes = [D_ROT] if i in (0, 6, 12) else [(-0.95, 0.95, 3.4, 8.2, True)] if low and not p.apses and i % 2 == 1 else []
            H.skew_wall(s, O[i], O[i + 1], I[i], I[i + 1], 0.0, S, holes, p.outer, white)
        H.skew_wall(s, O[i], O[i + 1], I[i], I[i + 1], S, p.drum, [(-0.95, 0.95, 11.0, 15.2, True)] if i % 2 == 0 else [], brick, white)
    q = R_OUT - 0.6
    Q, C = H.ring(0, CY, q, N, a0, a0 + 2 * math.pi), H.ring(0, CY, R_OUT + 0.45, N, a0, a0 + 2 * math.pi)
    z0, z1 = p.drum - 0.8, p.drum - 0.1
    for i in range(N):
        s.add([(*O[i], p.drum), (*O[i + 1], p.drum), (*Q[i + 1], p.drum), (*Q[i], p.drum)], (0, 0, 1), 'travertine')
        s.add([(*C[i], z0), (*C[i + 1], z0), (*C[i + 1], z1), (*C[i], z1)], (C[i][0] + C[i + 1][0], C[i][1] + C[i + 1][1] - 2 * CY, 0), 'travertine')
        for z, k in ((z1, 1), (z0, -1)):
            s.add([(*O[i], z), (*O[i + 1], z), (*C[i + 1], z), (*C[i], z)], (0, 0, k), 'travertine')
    t = H.Turned(s, 0, CY, math.degrees(a0))
    hi = H.dome(t, 0, 0, q, p.drum, p.dome_h + 0.8, p.eye, 'tile', False, N, 5)
    lo = H.dome(t, 0, 0, R_IN, p.drum - 1.5, p.dome_h, p.eye, white, True, N, 6)
    H.tube(t, 0, 0, p.eye, lo, hi, 'bronze', True, N)
    for d, end in ((0, 16.02), (90, 14.92), (180, 16.02)):
        t = H.Turned(s, 0, CY, d)
        for y, k in ((-1.1, 1), (1.1, -1)):
            t.add([(APO_OUT - 0.02, y, 0), (end, y, 0), (end, y, 3.6), (APO_OUT - 0.02, y, 3.6)], (0, k, 0), 'travertine')
        H.flat(t, APO_OUT - 0.02, end, -1.1, 1.1, 3.6, 'travertine', -1)
    # the roof between it and the rooms on its cold side
    def edge(a):
        c, v = math.cos(a), math.sin(a)
        k = min(16.0 / abs(c) if abs(c) > 1e-9 else 1e9, (-15.0 - CY + 0.5) / v if v > 1e-9 else 1e9)
        return (k * c, CY + k * v, S)
    ang = sorted([math.pi * i / 12 for i in range(13)] + [math.atan2(-14.5 - CY, 16.0), math.pi - math.atan2(-14.5 - CY, 16.0)])
    for a, b in zip(ang, ang[1:]):
        r = APO_OUT - 0.1
        s.add([(r * math.cos(a), CY + r * math.sin(a), S), edge(a), edge(b), (r * math.cos(b), CY + r * math.sin(b), S)], (0, 0, 1), 'cocciopesto')
    if not p.apses:
        return
    base = R_IN * math.cos(math.radians(22.5))
    for d in APSE_AT:
        t = H.Turned(s, 0, CY, d)
        a, b = H.ring(base, 0, A_R, 6, -math.pi / 2, math.pi / 2), H.ring(base, 0, A_R + 1.0, 6, -math.pi / 2, math.pi / 2)
        for i in range(6):
            H.skew_wall(t, b[i], b[i + 1], a[i], a[i + 1], 0.0, PAR, [(-0.9, 0.9, 2.6, 7.4, True)] if 0 < i < 5 else [], p.outer, white)
            t.add([(*b[i], PAR), (*b[i + 1], PAR), (*a[i + 1], PAR), (*a[i], PAR)], (0, 0, 1), 'travertine')
        t.add([(x, y, A_H) for x, y in a], (0, 0, -1), white)
        t.add([(x, y, PAR - 0.2) for x, y in b], (0, 0, 1), 'tile')
        t.add([(x, y, PAR - 0.25) for x, y in b], (0, 0, -1), white)


def shell(s, p):
    s = frame(s, p)
    round_hall(s, p)
    F = p.spring
    # on the axis: entrance wall, the open pool, the cold hall, the warm hall
    W(s, 'x', 49.0, 50.0, -XC, XC, 0.0, PAR, [(-D_NV[1], -D_NV[0], *D_NV[2:]), D_N, D_NV], white, p.outer, top='travertine', skin0=(-XB, XB), cuts0=(-24.5, 24.5), level=S)
    W(s, 'x', 25.0, 26.0, -XA - 1, XA + 1, 0.0, F, [D_FN], white, p.court, trim='marble', ends='ab', skin0=(-XA, XA), skin1=(-XA, XA))
    W(s, 'x', 0.0, 1.0, -XA - 1, XA + 1, 0.0, S, [D_FS], white, white, trim='marble', skin1=(-XA, XA), cuts0=(-12.5, 12.5))
    W(s, 'x', 0.0, 1.0, -XA - 1, XA + 1, S, F, [], brick, white, ends='ab', skin1=(-XA, XA))
    W(s, 'x', -15.0, -14.0, -13.0, 13.0, 0.0, S, [D_ROT], white, white, skin1=(-12.0, 12.0))
    H.barrel(s, -XA - 1, XA + 1, 13.0, 12.95, F, 'tile', False, 10)
    H.barrel(s, -XA, XA, 13.0, 12.0, F, white, True, 10)
    H.barrel(s, -13.0, 13.0, -7.0, 7.9, S, 'tile', False, 8)
    H.barrel(s, -12.0, 12.0, -7.0, 7.0, S, white, True, 8)
    if p.portico:
        X, n = p.x1 + 1.0, int(round((2 * p.x1 + 1.0) / 4.2))
        for i in range(n + 1):
            H.column(s, -X + 1.0 + (2 * X - 2.0) * i / n, 57.6, 7.0, 0.9, p.order)
        H.box(s, -X, X, 57.1, 58.1, 7.0, 7.9, 'marble', 'fkblr')
        s.add([(-X, 50.0, 9.4), (X, 50.0, 9.4), (X, 58.6, 7.9), (-X, 58.6, 7.9)], (0, 0.2, 1), 'tile')
        s.add([(-X, 50.0, 9.1), (X, 50.0, 9.1), (X, 58.6, 7.75), (-X, 58.6, 7.75)], (0, -0.2, -1), 'timber')
        s.add([(-X, 58.6, 7.75), (X, 58.6, 7.75), (X, 58.6, 7.9), (-X, 58.6, 7.9)], (0, 1, 0), 'terracotta')
        for x, k in ((-X, -1), (X, 1)):
            s.add([(x, 50.0, 9.1), (x, 58.6, 7.75), (x, 58.6, 7.9), (x, 50.0, 9.4)], (k, 0, 0), 'terracotta')
    if p.colonnade:
        for x in (-19.6, -14.0, -8.4, -2.8, 2.8, 8.4, 14.0, 19.6):
            H.column(s, x, 45.6, 5.6, 0.7, p.order2)
        H.box(s, -20.1, 20.1, 45.1, 46.1, 5.6, 6.2, 'marble', 'kfb')
        s.add([(-19.1, 45.1, 6.2), (19.1, 45.1, 6.2), (24.0, 49.0, 7.4), (-24.0, 49.0, 7.4)], (0, -0.3, 1), 'tile')
    for m in (H.Mirror(s), s):
        if p.colonnade:
            for y in (30.6, 34.2, 37.8, 41.4):
                H.column(m, 19.6, y, 5.6, 0.7, p.order2)
            H.box(m, 19.1, 20.1, 28.0, 45.1, 5.6, 6.2, 'marble', 'klrb')
            m.add([(19.1, 28.0, 6.2), (19.1, 45.1, 6.2), (24.0, 49.0, 7.4), (24.0, 28.0, 7.4)], (-0.3, 0, 1), 'tile')
            m.add([(19.1, 28.0, 6.2), (24.0, 28.0, 7.4), (24.0, 28.0, 6.2)], (0, -1, 0), 'marble')
        side(m, p)


def side(m, p):
    F, window = p.spring, T.window
    # the ends of the three halls
    W(m, 'y', 24.0, 25.0, 26.0, 49.0, 0.0, PAR, [D_PV], p.court, white, top='travertine', cuts1=(36.5,), level=S)
    W(m, 'y', 24.0, 25.0, 0.0, 26.0, 0.0, S, [D_F2, D_F1], white, white, skin0=(1.0, 25.0), cuts1=(13.0,))
    W(m, 'y', 24.0, 25.0, 0.0, 26.0, S, F, [], white, brick, skin0=(1.0, 25.0))
    H.lunettes(m, 24.0, 25.0, 13.0, 12.0, 12.95, F, 7.2, F + 0.9, brick, white)
    W(m, 'y', 12.0, 13.0, -15.0, 0.0, 0.0, S, [D_TS], white, white, skin0=(-14.0, 0.0))
    H.lunettes(m, 12.0, 13.0, -7.0, 7.0, 7.9, S, 4.0, S + 0.7, brick, white, 8)
    # the lesser rooms
    W(m, 'x', 25.0, 26.0, 25.0, XC, 0.0, S, [D_PP], white, white, skin0=(25.0, XB), skin1=(25.0, XB), cuts1=(35.5,))
    W(m, 'x', 36.0, 37.0, 25.0, XB, 0.0, S, [D_PP], white, white, cuts0=(35.5,))
    W(m, 'y', 35.0, 36.0, 26.0, 36.0, 0.0, S, [D_SP], white, white)
    W(m, 'x', 12.5, 13.5, 25.0, XB, 0.0, S, [D_12], white, white)
    W(m, 'x', 0.0, 1.0, 25.0, XC, 0.0, S, [D_2O], white, white, skin0=(25.0, XB), skin1=(25.0, XB), cuts0=(26.5,))
    W(m, 'y', 26.0, 27.0, -15.0, 0.0, 0.0, S, [D_SO], white, white)
    W(m, 'x', -16.0, -15.0, 13.0, XC, 0.0, S, [D_SH, D_OR], white, white, skin0=(17.0, XB), skin1=(13.0, XB), cuts0=(30.5,), cuts1=(26.5,))
    W(m, 'y', 16.0, 17.0, -34.0, -15.0, 0.0, S, [(CY - 1.1, CY + 1.1, 0, 3.6)], p.outer, white, skin1=(-33.0, -16.0))
    W(m, 'y', 30.0, 31.0, -33.0, -16.0, 0.0, S, [D_HR], white, white)
    W(m, 'y', XB, XC, 0.0, 50.0, 0.0, PAR, [D_1K, D_VK], white, p.court, top='travertine', skin0=(1.0, 49.0), skin1=(1.0, 49.0), cuts0=(13.0, 25.5, 36.5), level=S)
    W(m, 'y', XB, XC, -34.0, 0.0, 0.0, PAR, [D_RG, window(-7.0, 1.1, 4.0, 7.4)], white, p.outer, top='travertine', skin0=(-33.0, 0.0), cuts0=(-15.5,), level=S)
    W(m, 'x', -34.0, -33.0, 16.0, XC, 0.0, PAR, [window(c, 1.2, 2.8 if c > 30 else 5.6, 7.6) for c in (23.5, 34.0, 39.5)], p.outer, white, top='travertine', ends='ab', skin1=(17.0, XB), cuts1=(30.5,), level=S)
    for r in (VEST, PASS, SIDE, DRESS1, DRESS2, OIL, HOT2, REST):
        H.flat(m, *r[:4], CEIL, white, -1)
    cx, cy, r = 19.5, -7.5, 5.0
    H.pierced(m, *SWEAT, cx, cy, r, CEIL, white, -1, 16)
    H.dome(m, cx, cy, r + 0.02, CEIL, 3.4, 0, white, True, 16, 3)
    H.pierced(m, 13.0, 26.5, -15.0, 0.0, cx, cy, r + 1.1, S, 'cocciopesto', 1, 16)
    H.pierced(m, 13.0, 26.5, -15.0, 0.0, cx, cy, r + 1.1, S - 0.02, white, -1, 16)
    H.dome(m, cx, cy, r + 1.15, S, 3.6, 0, 'tile', False, 16, 3)
    for x0, x1, y0, y1 in ((26.5, XB, -15.0, 0.5), (16.0, XB, -33.0, -15.0), (25.0, XB, 0.5, 49.0)):
        H.flat(m, x0, x1, y0, y1, S, 'cocciopesto')
        H.flat(m, x0, x1, y0, y1, S - 0.02, white, -1)   # unseen, casts the shadow of the roof (see K42_balneum_build.py)
    # the furnace behind the hot rooms
    x0, x1, y0, y1, z = 21.5, 30.0, -40.0, -34.0, 5.0
    H.box(m, x0, x1, y0, y1, 0.0, z, brick, 'klr')
    m.add([(x0 - 0.3, -34.0, z + 1.0), (x1 + 0.3, -34.0, z + 1.0), (x1 + 0.3, y0 - 0.4, z), (x0 - 0.3, y0 - 0.4, z)], (0, -0.2, 1), 'tile')
    for x, k in ((x0, -1), (x1, 1)):
        m.add([(x, y0, z), (x, y1, z), (x, y1, z + 1.0)], (k, 0, 0), brick)
    H.box(m, 24.8, 26.8, y0 - 0.06, y0, 0.0, 2.4, 'timber', 'ktlr')
    for x in (23.2, 28.4):
        H.box(m, x - 0.7, x + 0.7, -37.7, -36.3, z, 13.0, brick, 'fklr')
        H.box(m, x - 0.9, x + 0.9, -37.9, -36.1, 13.0, 13.3, 'travertine', 'fktblr')
    # the exercise court
    X1 = p.x1
    W(m, 'x', 49.0, 50.0, XC, X1 + 1.0, 0.0, 9.0 if p.portico else 8.0, [], p.court, p.outer, top='travertine', skin0=(XC, X1))
    W(m, 'x', 0.0, 1.0, XC, X1 + 1.0, 0.0, 8.0, [], p.outer, p.court, top='travertine', skin1=(XC, X1))
    W(m, 'y', X1, X1 + 1.0, 0.0, 50.0, 0.0, 8.0, [D_KX], p.court, p.outer, top='travertine', ends='ab', skin0=(1.0, 49.0))
    X, Y, nx, ny = court_ring(p)
    for x, y in [(X[0] + (X[1] - X[0]) * k / nx, y) for k in range(nx + 1) for y in Y] + [(x, Y[0] + (Y[1] - Y[0]) * k / ny) for k in range(1, ny) for x in X]:
        H.drum(m, x, y, 0.36, 0.31, 0.0, 5.65, 'marble', 10, top=False)
    e, z, zt = 0.05, 5.6, 6.05
    H.box(m, XC - e, X1 + e, 1.0 - e, Y[0] + 0.5, z, zt, 'tile', 'ftb')
    H.box(m, XC - e, X1 + e, Y[1] - 0.5, 49.0 + e, z, zt, 'tile', 'ktb')
    H.box(m, XC - e, X[0] + 0.5, Y[0] + 0.5, Y[1] - 0.5, z, zt, 'tile', 'rtb')
    H.box(m, X[1] - 0.5, X1 + e, Y[0] + 0.5, Y[1] - 0.5, z, zt, 'tile', 'ltb')
    H.flat(m, X[0] + 0.6, X[1] - 0.6, Y[0] + 0.6, Y[1] - 0.6, 0.05, 'sand')


def court_ring(p):
    X, Y = (XC + 4.2, p.x1 - 4.2), (5.5, 44.5)
    return X, Y, int(round((X[1] - X[0]) / 3.6)), 11


def beds(s, rects, h=0.4):
    """Planted beds with a kerb and a hedge."""
    for a, b, ya, yb in rects:
        H.box(s, a, b, ya, yb, 0.0, h, 'travertine', 'fklr')
        H.flat(s, a, b, ya, yb, h, 'foliage')
        H.box(s, a + 0.8, b - 0.8, ya + 0.8, yb - 0.8, h - 0.02, h + 0.7, 'foliage', 'fktlr')


def far(s, p):
    s = frame(s, p)
    box = lambda x0, x1, y0, y1, z0, z1, mat, top: (H.box(s, x0, x1, y0, y1, z0, z1, mat, 'fklr'), H.flat(s, x0, x1, y0, y1, z1, top))
    box(-XC, XC, -34.0, 26.0, 0.0, S, p.outer, 'cocciopesto')
    for sx in (-1, 1):
        a, b = sorted((sx * 24.0, sx * XC))
        box(a, b, 26.0, 50.0, 0.0, S, p.outer, 'cocciopesto')
        a, b = sorted((sx * XC, sx * (p.x1 + 1)))
        for y0, y1 in ((0.0, 5.5), (44.5, 50.0)):
            box(a, b, y0, y1, 0.0, 7.4, p.outer, 'tile')
        a, b = sorted((sx * (p.x1 - 4.2), sx * (p.x1 + 1)))
        box(a, b, 5.5, 44.5, 0.0, 7.4, p.outer, 'tile')
    box(-24.0, 24.0, 49.0, 50.0, 0.0, PAR, p.outer, 'travertine')
    H.flat(s, -18.0, 18.0, 31.0, 44.0, 0.46, 'water')
    box(-25.0, 25.0, 0.1, 25.9, S, p.spring, brick, 'tile')
    for x, yc, r, z in ((25.0, 13.0, 12.95, p.spring), (13.0, -7.0, 7.9, S)):
        H.barrel(s, -x, x, yc, r, z, 'tile', False, 4)
        for k in (-1, 1):
            s.add([(k * x, yc - r * math.cos(math.pi * i / 4), z + r * math.sin(math.pi * i / 4)) for i in range(5)], (k, 0, 0), brick)
    H.drum(s, 0, CY, R_OUT, R_OUT, 0.0, p.drum, brick, 12, top=False)
    H.dome(s, 0, CY, R_OUT, p.drum, p.dome_h + 0.8, 0, 'tile', False, 12, 3)
    if p.portico:
        H.box(s, -p.x1 - 1, p.x1 + 1, 50.0, 58.6, 7.0, 8.6, 'tile', 'fktblr')


def rooms(s, p):
    s = frame(s, p)
    e = 0.06
    def put(m, x0, x1, y0, y1, z, z0=-0.02):
        H.box(m, x0 - e, x1 + e, y0 - e, y1 + e, z0, z + e, 'travertine', 'fkbtlr')
    put(s, *COLD, p.spring + 12.0)
    put(s, *TEPID, S + 7.0)
    put(s, -2.0, 2.0, 25.0, 26.0, 6.4); put(s, -1.5, 1.5, 0.0, 1.0, 5.0); put(s, -1.1, 1.1, -17.0, -14.0, 3.6)
    for d in range(12):
        t = math.radians(4 + 7.45 * d)
        a, b = 1.07 * R_IN * math.cos(t), 1.07 * R_IN * math.sin(t)
        H.box(s, -a, a, CY - b, CY + b, -0.01, p.drum - 1.51, 'travertine', 'fkbtlr')
    H.dome_boxes(s, 0, CY, R_IN, p.drum - 1.5, p.dome_h, p.eye)
    if p.apses:
        base = R_IN * math.cos(math.radians(22.5))
        for d in APSE_AT:      # upright boxes along the axes only: enough of them to hold the round wall
            c, t = math.cos(math.radians(d)), math.sin(math.radians(d))
            for q in (3, 12, 21, 30, 39, 48, 57, 66, 75, 84):
                a, b = 1.04 * A_R * math.cos(math.radians(q)), 1.04 * A_R * math.sin(math.radians(q))
                H.box(s, base * c - a, base * c + a, CY + base * t - b, CY + base * t + b, -0.02 - 0.001 * q, A_H + 0.06, 'travertine', 'fkbtlr')
    for m in (H.Mirror(s), s):
        for r in (VEST, PASS, SIDE, DRESS1, DRESS2, OIL, HOT2, REST, SWEAT):
            put(m, *r, CEIL)
        H.dome_boxes(m, 19.5, -7.5, 5.02, CEIL, 3.4, 0, 3)
        for r in ((*D_NV[:2], 49.0, 50.0, 5.4), (24.0, 25.0, *D_F2[:2], 4.4), (24.0, 25.0, *D_F1[:2], 4.4), (24.0, 25.0, *D_PV[:2], 4.4), (*D_PP[:2], 25.0, 26.0, 4.0), (*D_PP[:2], 36.0, 37.0, 4.0),
                  (35.0, 36.0, *D_SP[:2], 3.6), (*D_12[:2], 12.5, 13.5, 3.6), (*D_2O[:2], 0.0, 1.0, 3.6), (12.0, 13.0, *D_TS[:2], 3.6), (26.0, 27.0, *D_SO[:2], 3.6), (*D_SH[:2], -16.0, -15.0, 3.6),
                  (*D_OR[:2], -16.0, -15.0, 3.6), (30.0, 31.0, *D_HR[:2], 3.6), (14.4, 17.0, CY - 1.1, CY + 1.1, 3.6), (43.0, 44.0, *D_1K[:2], 4.0), (43.0, 44.0, *D_VK[:2], 4.2), (43.0, 44.0, *D_RG[:2], 4.0)):
            put(m, *r)


# ---------------------------------------------------------------- what stands in the rooms
TINT = (red, 'painted_blue', 'marble_cipollino', 'stucco_ochre')


def inside(s, p):
    s = frame(s, p)
    # the open pool, with a screen of columns and statues before the cold hall
    H.plunge(s, -18.0, 18.0, 31.0, 44.0, 'fklr')
    for x in (-20.4, -13.6, -6.8, 6.8, 13.6, 20.4):
        H.column(s, x, 26.9, 9.4, 0.9, p.order)
    H.box(s, -21.4, 21.4, 26.0, 27.5, 9.4, 10.2, 'marble', 'ftblr')
    for x in (-17.0, -10.2, 10.2, 17.0):
        T.statue(s, x, 26.9, 0, 1.2, 2.3, 0.55)
    # cold hall
    T.floor(s, *COLD, 'marble', p.stone, p.inlay, 4.0)
    T.dado(s, COLD, 2.8, p.stone, n=[D_FN], k=[D_FS], r=[D_F2, D_F1], l=[D_F2, D_F1])
    H.basin(s, 0.0, 13.0, 2.2, 'marble', 1.1)
    H.ribs(s, (-15.3, -7.4, 7.4, 15.3), 13.0, 12.0, p.spring)
    for x in (-15.3, -7.4, 7.4, 15.3):
        for y in (1.95, 24.05):
            H.column(s, x, y, p.spring + 0.1, 1.2, p.order)
    # warm hall
    T.floor(s, *TEPID, 'mosaic', 'marble', p.inlay)
    T.dado(s, TEPID, 2.2, red, n=[D_FS], k=[D_ROT], r=[D_TS], l=[D_TS])
    H.box(s, -1.0, 1.0, -7.6, -6.4, 0.35, 0.85, 'bronze', 'fkblr'); H.flat(s, -1.0, 1.0, -7.6, -6.4, 0.78, 'lampGlow')
    for x in (-0.9, 0.9):
        for y in (-7.5, -6.5):
            H.box(s, x - 0.07, x + 0.07, y - 0.07, y + 0.07, 0.05, 0.36, 'bronze_dark', 'fklr')
    T.LAMPS.append((0.0, -7.0, 0.85, 3.0))
    H.ribs(s, (-6.0, 6.0), -7.0, 7.0, S, 8)
    # the round hot hall
    disc = lambda r, z, mat: s.add([(x, y, z) for x, y in H.ring(0, CY, r, N, -math.pi / N, 2 * math.pi - math.pi / N)[:-1]], (0, 0, 1), mat)
    disc(R_IN - 0.02, 0.05, p.order2 if p.order2.startswith('marble') else p.stone); disc(9.0, 0.08, 'marble'); disc(6.4, 0.11, p.stone); disc(5.6, 0.14, 'marble')
    H.basin(s, 0.0, CY, 2.0, 'marble', 1.1)
    gap = openings(p)
    for i in range(N):
        if i in (0, 6, 12) or i in gap:
            continue
        t = H.Turned(s, 0, CY, 15.0 * i)
        h, x = R_IN * math.sin(math.pi / N) - 0.01, APO - 0.05
        t.add([(x, -h, 0), (x, h, 0), (x, h, 3.2), (x, -h, 3.2)], (-1, 0, 0), p.stone)
        t.add([(x, -h, 3.2), (x, h, 3.2), (APO, h, 3.2), (APO, -h, 3.2)], (0, 0, 1), 'marble')
    base = R_IN * math.cos(math.radians(22.5))
    if p.apses:
        for d in APSE_AT:
            t = H.Turned(s, 0, CY, d)
            H.box(t, base - 0.2, base + 0.35, -A_R + 0.02, A_R - 0.02, 0.0, 0.56, 'marble', 'tlr')
            H.box(t, base - 0.56, base - 0.2, -A_R + 0.3, A_R - 0.3, 0.0, 0.28, 'marble', 'fktl')
            t.add([(x, y, 0.46) for x, y in H.ring(base, 0, A_R - 0.01, 6, -math.pi / 2, math.pi / 2)], (0, 0, 1), 'water')
            for y in (-3.0, 3.0):
                H.column(t, base + 0.08, y, A_H - 0.5, 0.7, p.order2, z=0.55)
            for y in (-2.2, 2.2):
                c = (base + 2.2) * math.cos(math.radians(d)) - y * math.sin(math.radians(d)), CY + (base + 2.2) * math.sin(math.radians(d)) + y * math.cos(math.radians(d))
                T.STEAM.append((*c, 0.6, 1.1))
    else:
        for d in APSE_AT:
            t = H.Turned(s, 0, CY, d - 90.0)          # local +Y points outwards
            H.plunge(t, -3.6, 3.6, 7.6, 11.9, 'klr')
            for x in (-4.6, 4.6):
                H.column(t, x, 10.8, 8.0, 0.8, p.order2)
            H.box(t, -5.2, 5.2, 10.3, 11.3, 8.0, 8.8, 'marble', 'fktblr')
            a = math.radians(d)
            T.STEAM.append((9.8 * math.cos(a), CY + 9.8 * math.sin(a), 0.6, 1.3))
    end = math.acos(p.eye / R_IN)
    z0 = p.drum - 1.5
    for i in range(12):
        t = H.Turned(s, 0, CY, 30.0 * i + 15.0)
        P, Q = [[(k * R_IN * math.cos(end * j / 6), z0 + k * p.dome_h * math.sin(end * j / 6)) for j in range(7)] for k in (0.962, 0.995)]
        for j in range(6):
            t.add([(P[j][0], -0.3, P[j][1]), (P[j][0], 0.3, P[j][1]), (P[j + 1][0], 0.3, P[j + 1][1]), (P[j + 1][0], -0.3, P[j + 1][1])], (-1, 0, -0.6), 'travertine')
            for y, k in ((-0.3, -1), (0.3, 1)):
                t.add([(P[j][0], y, P[j][1]), (P[j + 1][0], y, P[j + 1][1]), (Q[j + 1][0], y, Q[j + 1][1]), (Q[j][0], y, Q[j][1])], (0, k, 0), 'travertine')
    # the steam: a box that stays inside the round wall, and the warm hall
    T.air(1, (-10.6, 10.6, CY - 10.6, CY + 10.6), p.drum + p.dome_h - 1.5, 1.0); T.air(1, TEPID, 16.0, 0.3)
    for m, west in ((H.Mirror(s), True), (s, False)):
        side_fittings(m, p, west)


def table(m, x, y):
    H.box(m, x - 0.8, x + 0.8, y - 0.35, y + 0.35, 0.86, 0.95, 'timber', 'fktblr')
    for a in (x - 0.7, x + 0.55):
        H.box(m, a, a + 0.15, y - 0.25, y + 0.25, 0.05, 0.87, 'timber', 'fklr')
    H.box(m, x - 0.6, x - 0.2, y - 0.15, y + 0.15, 0.95, 1.17, 'bronze', 'fktlr')


def side_fittings(m, p, west):
    e = -1 if west else 1
    tint = lambda k: TINT[(k + p.clock) % len(TINT)]
    # round the open pool
    H.bench(m, 23.3, 23.95, 29.0, 36.0); H.bench(m, 23.3, 23.95, 37.4, 41.0)
    # cold hall: a pool in each corner
    H.plunge(m, 16.0, 24.0, 1.0, 7.0, 'fl'); H.plunge(m, 16.0, 24.0, 19.0, 25.0, 'kl')
    T.statue(m, 11.4, 1.9, 0, 1.2, 2.3, 0.55); T.statue(m, 11.4, 24.1, 180, 1.2, 2.3, 0.55)
    H.bench(m, 3.0, 6.4, 1.05, 1.75); H.bench(m, 3.0, 6.4, 24.25, 24.95)
    for y in (8.0, 18.0):
        T.lamp(m, 15.0, y, 1.9, 2.6)
    # warm hall
    H.bench(m, 3.2, 11.4, -0.75, -0.05); H.bench(m, 3.2, 11.4, -13.95, -13.25)
    T.lamp(m, 11.4, -3.6); T.lamp(m, 11.4, -10.4)
    # round hall
    for d in (45, 25):
        x, y = 10.9 * math.cos(math.radians(d + 0.0)), CY + 10.9 * math.sin(math.radians(d))
        if d == 45:
            T.statue(m, x, y, d + 90, 1.1, 2.2, 0.5)
        else:
            T.lamp(m, x, y, 1.9, 2.6)
    T.lamp(m, 8.8 * math.cos(math.radians(70)), CY + 8.8 * math.sin(math.radians(70)), 1.9, 2.6)
    # vestibule
    T.floor(m, *VEST, 'mosaic', 'marble', tint(0))
    T.dado(m, VEST, 1.6, tint(0), n=[D_NV], k=[D_PP], r=[D_VK], l=[D_PV])
    table(m, 30.0, 46.6)
    H.bench(m, 26.0, 36.6, 37.05, 37.75); H.bench(m, 37.0, 42.0, 48.25, 48.95)
    T.statue(m, 26.0, 47.9, 150, 1.0, 2.0, 0.45)
    T.lamp(m, 25.7, 39.2); T.lamp(m, 42.4, 46.4); T.lamp(m, 36.4, 48.4)
    # passage
    T.floor(m, *PASS, 'mosaic', 'marble', tint(1), 2.6)
    T.dado(m, PASS, 1.6, tint(0), n=[D_PP], k=[D_PP], l=[D_SP])
    T.statue(m, 42.2, 31.0, 90, 0.9, 1.8, 0.4); T.lamp(m, 36.5, 26.6)
    # reading room or latrine
    T.floor(m, *SIDE, 'terracotta' if west else 'travertine_paving', 'marble', 'mosaic' if west else None)
    T.dado(m, SIDE, 1.2, 'painted_blue', r=[D_SP])
    T.lamp(m, 34.4, 26.7); T.lamp(m, 34.4, 35.3)
    (books if west else latrine)(m)
    # two changing rooms
    for k, (r, holes) in enumerate(((DRESS1, dict(n=[D_PP], k=[D_12], r=[D_1K], l=[D_F1])), (DRESS2, dict(n=[D_12], k=[D_2O], l=[D_F2])))):
        T.floor(m, *r, 'mosaic', 'marble', tint(2 + k))
        T.dado(m, r, 1.1, tint(k), **holes)
        y0, y1 = r[2], r[3]
        spans = ((25.6, 37.6, y1, -1), (25.6, 38.2, y0, 1)) if k == 0 else ((25.6, 38.2, y1, -1), (25.6, 32.2, y0, 1), (36.0, 42.4, y0, 1))
        for x0, x1, y, q in spans:
            H.lockers(m, x0, x1, y, 0.42, q, seed=int(x0 * 7 + y * 5 + e + k) & 0xffff)
            ya, yb = sorted((y + q * 0.05, y + q * 0.7))
            H.bench(m, x0, x1, ya, yb)
        T.lamp(m, 25.7, y0 + 1.7 if k else y1 - 1.7); T.lamp(m, 42.3, y0 + 2.0)
    # dry sweating room under its dome
    T.floor(m, *SWEAT, 'terracotta', 'marble', p.inlay, 3.2)
    T.dado(m, SWEAT, 1.0, red, r=[D_SO], k=[D_SH], l=[D_TS])
    H.bench(m, 13.8, 25.2, -0.75, -0.05); H.bench(m, 23.2, 25.8, -14.95, -14.25); H.bench(m, 13.4, 19.0, -14.95, -14.25)
    H.box(m, 18.8, 20.2, -5.2, -3.8, 0.05, 0.6, brick, 'fklr'); H.flat(m, 18.8, 20.2, -5.2, -3.8, 0.58, 'lampGlow')
    T.LAMPS.append((e * 19.5, -4.5, 0.7, 2.8)); T.STEAM.append((e * 19.5, -4.5, 0.9, 0.7)); T.air(e, SWEAT, CEIL, 0.5)
    T.lamp(m, 13.6, -11.4); T.lamp(m, 25.4, -11.4)
    # oiling and massage, or a warm room with pictures
    T.floor(m, *OIL, 'marble' if not west else 'mosaic', 'terracotta', 'mosaic' if not west else 'marble')
    T.dado(m, OIL, 1.6, 'painted_blue' if not west else tint(1), n=[D_2O], k=[D_OR], l=[D_SO])
    T.lamp(m, 27.6, -11.4); T.lamp(m, 42.4, -12.6)
    if west:
        T.air(e, OIL, CEIL, 0.3)
        H.box(m, 38.0, 40.0, -8.0, -7.0, 0.35, 0.8, 'bronze', 'fkblr'); H.flat(m, 38.0, 40.0, -8.0, -7.0, 0.74, 'lampGlow')
        for x in (38.1, 39.9):
            for y in (-7.9, -7.1):
                H.box(m, x - 0.07, x + 0.07, y - 0.07, y + 0.07, 0.05, 0.36, 'bronze_dark', 'fklr')
        T.LAMPS.append((e * 39.0, -7.5, 0.8, 2.8))
        H.bench(m, 36.4, 42.6, -0.75, -0.05); H.bench(m, 27.6, 34.6, -14.95, -14.25); H.bench(m, 27.6, 32.0, -0.75, -0.05)
        for x, a, b in ((37.6, 'painted_blue', 'cloth'), (39.8, 'stucco_ochre', red)):
            H.picture(m, x, 0.0, 2.5, 1.6, 1.2, -1, a, b)
    else:
        for x in (31.5, 36.5, 40.4):
            H.box(m, x - 0.42, x + 0.42, -5.4, -3.3, 0.68, 0.8, 'marble', 'fktblr')
            for y in (-5.1, -3.8):
                H.box(m, x - 0.34, x + 0.34, y, y + 0.2, 0.05, 0.69, 'travertine', 'fklr')
        H.box(m, 28.0, 35.0, -14.95, -14.4, 1.0, 1.06, 'timber', 'ftblr'); H.box(m, 28.0, 35.0, -14.95, -14.4, 0.05, 0.6, 'timber', 'ftlr')
        for k in range(11):
            H.jar(m, 28.5 + 0.6 * k, -14.65, 1.06, 0.3 + 0.05 * (k % 3), ('terracotta', 'bronze', red)[k % 3])
    # the small hot room beside the round one
    T.floor(m, *HOT2, 'marble', p.stone, red, 3.0)
    T.dado(m, HOT2, 1.8, p.stone, n=[D_SH], r=[D_HR], l=[(CY - 1.1, CY + 1.1)])
    H.plunge(m, 23.4, 30.0, -33.0, -28.4, 'fl')
    H.bench(m, 17.05, 17.7, -27.6, -20.0); H.bench(m, 23.4, 29.6, -16.75, -16.05)
    T.STEAM.append((e * 27.0, -31.0, 0.6, 1.1)); T.air(e, HOT2, CEIL, 1.1)
    T.lamp(m, 17.7, -17.4); T.lamp(m, 29.4, -20.0)
    # where one rests, with a door to the garden
    T.floor(m, *REST, 'mosaic', 'marble', tint(3))
    T.dado(m, REST, 1.6, tint(2), n=[D_OR], r=[D_RG], l=[D_HR])
    H.bench(m, 32.0, 42.0, -32.95, -32.25); H.bench(m, 31.05, 31.7, -22.0, -16.8); H.bench(m, 42.3, 42.95, -22.4, -16.8)
    H.basin(m, 37.0, -28.6, 0.8, 'marble', 0.95)
    T.statue(m, 42.0, -31.0, 60, 1.0, 1.9, 0.45)
    T.lamp(m, 31.7, -31.0); T.lamp(m, 34.6, -16.7)
    # the court
    X1 = p.x1
    for y0, y1 in ((7.0, 13.0), (15.0, 21.0), (29.0, 35.0), (37.0, 43.0)):
        H.bench(m, X1 - 0.7, X1 - 0.05, y0, y1)
    H.bench(m, 44.05, 44.7, 24.0, 38.0); H.bench(m, 44.05, 44.7, 6.0, 15.0)
    n = max(2, int((X1 - XC) / 9.0))
    for k in range(n):
        x = XC + (X1 - XC) * (k + 0.5) / n
        T.statue(m, x, 48.1, 180, 1.1, 2.0); T.statue(m, x, 1.9, 0, 1.1, 2.0)


def books(m):
    for y0, y1 in ((26.8, 35.2),):
        H.box(m, 25.05, 25.65, y0, y1, 0.05, 0.55, 'timber', 'fktr')
        for k in range(5):
            H.box(m, 25.05, 25.6, y0, y1, 0.95 + 0.42 * k, 1.0 + 0.42 * k, 'timber', 'fkrtb')
        n = 10
        for i in range(n + 1):
            y = y0 + (y1 - y0) * i / n
            H.box(m, 25.05, 25.58, y - 0.03, y + 0.03, 0.55, 2.68, 'timber', 'fkr')
            for k in range(5):
                if i < n and (i * 7 + k * 3) % 5:
                    z = 1.0 + 0.42 * k if k < 4 else 0.55
                    H.box(m, 25.1, 25.5, y + 0.08, y + (y1 - y0) / n - 0.1, z, z + 0.14 + 0.05 * ((i + k) % 3), 'cloth', 'tr')
    for y in (28.0, 33.4):
        H.bench(m, 28.0, 32.4, y, y + 0.65, mat='timber')


def latrine(m):
    H.latrine_seat(m, 25.05, 25.8, 26.75, 35.25, '+x', a=27.0, b=35.0)
    H.latrine_seat(m, 25.05, 33.6, 35.25, 35.95, '-y', a=26.1)
    H.latrine_seat(m, 25.05, 33.6, 26.05, 26.75, '+y', a=26.1)
    for x0, x1, y0, y1 in ((26.2, 26.4, 27.35, 34.65), (26.2, 33.6, 34.45, 34.65), (26.2, 33.6, 27.35, 27.55)):
        H.flat(m, x0, x1, y0, y1, 0.11, 'water')
    H.basin(m, 30.6, 31.0, 0.55, 'marble', 0.9)


# ---------------------------------------------------------------- people
def people(p):
    """Way points, ways and places for world/bathers.js, turned with the plan."""
    X1 = p.x1
    A, L, SP = {}, [], []
    axis = dict(Fn=(0, 22.4), Fs=(0, 3), Pn=(0, 47), Pc=(0, 28.9), G=(0, 54), T0=(0, -2.6), Ts=(0, -12.2), RN=(0, CY + 10.4))
    A.update(axis)
    ox = X1 - 2.0
    mid = (XC + X1) / 2
    sides = dict(F=(6, 13), F2=(19.5, 9.8), F1=(19.5, 16.2), T=(4, -7), Tp=(10.4, -7), Y0=(15, -7), Ym=(19.5, -9.6), Y1=(24.4, -7), Yh=(21.1, -12.6), O0=(29, -7), O=(34.1, -8.6), O1=(34.1, -2.4), Oz=(37.1, -12.6),
                 Hq=(21.1, -18.6), Hc=(19.6, CY), Hp=(26, -24.5), R=(8.8, CY), E0=(33, -24.5), Ek=(37.1, -18.8), Eo=(41, -24.8), G1=(48, -24.8),
                 D2=(28, 9.8), D2m=(34.1, 5.4), D21=(40.1, 10), D11=(40.1, 16), D1=(28, 16.2), D1m=(34, 19.2), D1c=(39.6, 19.2), D1p=(39.6, 23.4), S1=(39.6, 31), Vs=(39.6, 39.6), V=(34, 43), Vc=(41, 43), Vw=(27.4, 43.2), Vn=(34, 46.8), P0=(34, 54),
                 Sa=(33.4, 31), N1=(21, 47), Nv=(21, 43.2), N2=(21, 28.9), Kv=(46, 43), K1=(46, 46.7), K2=(ox, 46.7), K3=(ox, 3.2), K4=(46, 3.2), Kc=(46, 19.2), Ke=(ox, 25), X0=(X1 + 1.7, 25), Pi=(X1 - 8.0, 25), Pm=(mid, 25))
    ways = (('Pn', 'N1', 'Nv', 'N2', 'Pc'), ('Fn', 'F', 'Fs'), ('F', 'F2', 'D2', 'D2m', 'D21', 'D11', 'D1c'), ('F', 'F1', 'D1', 'D1m', 'D1c', 'Kc'), ('F1', 'F2'), ('D1c', 'D1p', 'S1', 'Vs', 'V', 'Vn', 'P0'), ('S1', 'Sa'),
            ('V', 'Vc', 'Kv'), ('V', 'Vw', 'Nv'), ('K1', 'Kv', 'Kc', 'K4', 'K3', 'Ke', 'K2', 'K1'), ('Ke', 'X0'), ('Ke', 'Pi', 'Pm'), ('D2m', 'O1', 'O'), ('T0', 'T', 'Ts'), ('T', 'Tp', 'Y0', 'Ym', 'Y1', 'O0', 'O', 'Oz', 'Ek', 'E0', 'Eo', 'G1'),
            ('Ym', 'Yh', 'Hq', 'Hp', 'E0'), ('Hq', 'Hc', 'R', 'RN'), ('Vs', 'Vc'))
    turn = lambda d: round((d - p.turn) % 360, 1)
    def spot(k, at, x, y, deg, wet, z=0.09, via=None, c=0):
        q = dict(k=k, n=at, p=out(p, x, y, z), h=turn(deg), w=1 if wet else 0)
        if via: q['via'] = out(p, *via)
        if c: q['c'] = 1
        SP.append(q)
    for a, b in (('Pc', 'Fn'), ('Fs', 'T0'), ('Ts', 'RN'), ('G', 'Pn')):
        L.append([a, b])
    base = R_IN * math.cos(math.radians(22.5))
    for q, e in (('E', 1), ('W', -1)):
        for k, (x, y) in sides.items():
            A[k + q] = (e * x, y)
        for w in ways:
            n = [k if k in axis else k + q for k in w]
            L.extend([a, b] for a, b in zip(n, n[1:]))
        D = lambda d: d if e > 0 else 360 - d
        def sp(k, at, x, y, deg, wet, z=0.09, via=None, c=0):
            spot(k, at if at in axis else at + q, e * x, y, D(deg), wet, z, (e * via[0], via[1], via[2]) if via else None, c)
        # swimming, sitting by the pool
        for x, y in ((6.0, 41.6), (13.0, 38.0), (15.6, 35.0), (3.4, 36.0)):
            sp('pool', 'Nv', x, y, 200 + 10 * x, 1, -0.52, (17.8, 43.4, 0.58) if p.colonnade else (17.8, 42.4 if y > 37 else 37.0, 0.58))
        for y in (30.4, 33.0, 39.4):
            sp('sit', 'N2' if y < 37 else 'Nv', 23.6, y, 270, 1)
        sp('stand', 'N1', 14.0, 46.4, 190, 1); sp('stand', 'N2', 12.6, 29.0, 30, 1)
        # cold hall
        for y, v in ((3.4, 6.7), (22.6, 19.3)):
            for x in (18.6, 21.8):
                sp('pool', 'F2' if y < 10 else 'F1', x, y, 320 if y < 10 else 220, 1, -0.52, (x, v, 0.58))
        for y, d in ((1.45, 0), (24.6, 180)):
            sp('sit', 'Fs' if y < 9 else 'Fn', 4.6, y, d, 1)
        sp('stand', 'F', 11.6, 12.2, 40, 1); sp('stand', 'F', 12.4, 13.4, 220, 1); sp('stand', 'F', 3.2, 16.0, 200, 1)
        # warm hall, sweating room
        for x in (5.0, 8.4):
            sp('sit', 'T', x, -0.4, 180, 1); sp('sit', 'T', x, -13.6, 0, 1)
        for x in (15.2, 17.6, 22.6):
            sp('sit', 'Ym', x, -0.4 if x < 20 else -0.4, 180, 1)
        sp('sit', 'Ym', 16.0, -14.6, 0, 1); sp('sit', 'Yh', 24.4, -14.6, 0, 1)
        # round hall and the hot room beside it
        sp('stand', 'R', 4.4, CY + 3.0, 250, 1); sp('stand', 'RN', 3.6, CY + 8.4, 200, 1)
        if p.apses:
            a = math.radians(330)
            c, t = math.cos(a), math.sin(a)
            for r, y in ((2.6, -1.8), (3.2, 1.4)):
                sp('pool', 'R', (base + r) * c - y * t, CY + (base + r) * t + y * c, 300, 1, -0.52, ((base + 0.05) * c, CY + (base + 0.05) * t, 0.58))
            sp('pool', 'R', 1.6, CY - base - 2.6, 10, 1, -0.52, (0.6, CY - base - 0.05, 0.58))
        else:
            a = math.radians(330)
            c, t = math.cos(a), math.sin(a)
            for r, y in ((9.4, -1.6), (10.4, 1.2)):
                sp('pool', 'R', r * c - y * t, CY + r * t + y * c, 300, 1, -0.52, (7.85 * c, CY + 7.85 * t, 0.58))
            sp('pool', 'R', 1.5, CY - 9.8, 10, 1, -0.52, (1.0, CY - 7.85, 0.58))
        for y in (-26.4, -23.8, -21.4):
            sp('sit', 'Hq', 17.4, y, 90, 1)
        for x in (25.0, 28.2):
            sp('sit', 'Hq', x, -16.4, 180, 1); sp('pool', 'Hp', x + 0.4, -30.8, 340, 1, -0.52, (x + 0.2, -28.65, 0.58))
        # oiling, resting
        if e > 0:
            for x in (31.5, 40.4):
                sp('lie', 'O', x, -4.4, 0, 1, 0.8)
            sp('stand', 'O', 33.6, -5.6, 200, 1)
        else:
            for x in (37.8, 41.0):
                sp('sit', 'O', x, -0.4, 180, 1)
            for x in (29.0, 32.4):
                sp('sit', 'O', x, -14.6, 0, 1)
        for x in (34.0, 37.0, 40.4):
            sp('sit', 'E0', x, -32.6, 0, 1)
        sp('sit', 'Ek', 42.6, -19.4, 270, 1); sp('stand', 'E0', 35.4, -26.6, 160, 1)
        # changing rooms
        for x in (28.6, 32.0, 35.6):
            sp('sit', 'D1m', x, 24.6, 180, 1, c=1); sp('sit', 'D1m', x, 13.9, 0, 1, c=1)
        for x in (27.6, 30.6, 38.6):
            sp('sit', 'D2m', x, 1.4, 0, 1, c=1)
        sp('sit', 'D21', 36.0, 12.1, 180, 1, c=1)
        # dressed: vestibule, reading room or latrine, the court's benches, the portico
        for x in (28.0, 31.4, 35.0):
            sp('sit', 'V', x, 37.4, 0, 0)
        sp('stand', 'V', 37.0, 42.0, 300, 0); sp('stand', 'V', 36.2, 42.6, 120, 0)
        if e < 0:
            for x in (29.4, 31.2):
                sp('sit', 'Sa', x, 28.4, 0, 0)
            sp('stand', 'Sa', 26.6, 32.4, 270, 0)
        else:
            sp('sit', 'Sa', 25.5, 31.58, 90, 0); sp('sit', 'Sa', 30.14, 35.55, 180, 0)
        for y in (9.0, 11.6, 31.0):
            sp('sit', 'Ke' if y > 25 else 'K3', X1 - 0.4, y, 270, 1 if y < 11 else 0)
        for y in (26.0, 29.0, 33.0):
            sp('sit', 'Kc', 44.4, y, 90, 1 if y < 28 else 0)
        for dx, y, d in ((-5.0, 31.0, 90), (-3.9, 31.0, 270), (3.4, 36.0, 200), (-3.0, 15.0, 40), (4.4, 13.0, 330), (1.0, 20.0, 170)):
            sp('stand', 'Pm', mid + dx, y, d, 1, 0.06)
        x0, x1 = XC + 6.4, X1 - 6.4
        sp('run', 'Pm', x0, 9.0, 0, 1, 0.06); sp('run', 'Pm', x1, 41.0, 0, 1, 0.06)
    bare = [k for k in A if k in ('Fn', 'Fs', 'T0', 'Ts', 'RN') or k[:-1] in ('F', 'F1', 'F2', 'T', 'Tp', 'Y0', 'Ym', 'Y1', 'Yh', 'O0', 'O', 'O1', 'Oz', 'Hq', 'Hc', 'Hp', 'R')]
    ring = [out(p, x, y, 0)[:2] for x, y in ((x0, 8.0), (x1, 8.0), (x1, 42.0), (x0, 42.0))]
    if ring[0][0] < 0:
        ring = [[-x, y] for x, y in ring]
    return dict(doors=['G', 'P0E', 'P0W', 'X0E', 'X0W', 'G1E', 'G1W'], bare=bare, nodes={k: out(p, x, y, 0)[:2] for k, (x, y) in A.items()}, links=L, spots=SP, track=ring, bathers=p.bathers, clothed=p.clothed)


def lights(p):
    """The lamps and the steam collected while the rooms were furnished, turned with the plan, as is the air of the rooms (T.AIR)."""
    for i, (x0, x1, y0, y1, z0, z1, amount) in enumerate(T.AIR):
        a, b = out(p, x0, y0, z0), out(p, x1, y1, z1)
        T.AIR[i] = (*sorted((a[0], b[0])), *sorted((a[1], b[1])), a[2], b[2], amount)
    return [[*out(p, *q[:3]), q[3]] for q in T.LAMPS], [[*out(p, *q[:3]), q[3]] for q in T.STEAM]
