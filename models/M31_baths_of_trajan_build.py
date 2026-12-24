"""M31 Baths of Trajan (lm-0020), with halls one can walk through.

    blender --background --factory-startup --python models/M31_baths_of_trajan_build.py

Builds M31_baths_of_trajan_L0, _L1, _inside and _rooms, the .blend, the .glb and _inside.json. The bath block is lm_thermae.py, a
quarter larger than in the Baths of Nero, with its hot side to the garden; this script adds what is round it.
Origin: centre of the enclosure on the pad level (Z = 0); front (+Y) is the garden side with the big hemicycle, the block stands at
the back (-Y). Overlapping shells never share a plane.
"""
import math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import lm_halls as H
import lm_thermae as B
import MT_thermae_titi_build as T

NAME = 'M31_baths_of_trajan'
white = 'stucco_white'

# ---------------------------------------------------------------- dimensions (spec)
HX, HY = 105.0, 110.0         # enclosure wall, outer half-sides
BASE = -20.0                  # retaining base: the ground falls away to the south
PLINTH = 0.4                  # base proud of the wall line
WALL_T, WALL_H = 1.6, 11.0
PORT_D, PORT_Z0, PORT_Z1, COL_R, COL_STEP = 7.2, 8.0, 8.7, 0.45, 6.0   # inner portico round the wall
BUT_STEP, BUT_W, BUT_P = 12.0, 2.4, 1.0                                 # buttresses on the base
# gates through the enclosure wall: two on the garden front (x = +-72, 8 m wide), one in each side wall (y = 81, 5 m wide); 7.5 m high
GATE_H = 7.5
FRONT_GATES = (-72.0, 72.0)
FGW, SGW, SGY = 8.0, 5.0, 81.0
PAVED = 36.0                  # the paving round the block ends here; the garden is in front of it
LIB = (73.0, 94.0, 26.0, 51.0)                       # a library, clear; walls 1 m
LIB_DOOR, LIB_CEIL, LIB_H = (37.2, 39.8, 0, 5.4, True), 10.2, 11.0
LIB_WIN = [T.window(c, 1.0, 5.6, 9.2) for c in (77.5, 83.5, 89.5)]


class Trajan(B.Plan):
    x1 = 68.0
    size = 1.25
    turn, at = 180.0, (0.0, -27.5)
    apses, colonnade = True, True
    outer, court = 'brick', 'stucco_ochre'
    order, order2, stone, inlay = 'marble_cipollino', 'granite', 'marble_pavonazzetto', 'marble_giallo'
    bathers, clothed = 56, 26
    clock = 1


def ring(s, ox, oy, ix, iy, z0, z1, mo, mi, mt, mb=None):
    """Closed rectangular ring round the origin: outer half-sides ox, oy; inner ix, iy."""
    mb = mb or mt
    for k in (-1, 1):
        s.add([(-ox, k * oy, z0), (ox, k * oy, z0), (ox, k * oy, z1), (-ox, k * oy, z1)], (0, k, 0), mo)
        s.add([(k * ox, -oy, z0), (k * ox, oy, z0), (k * ox, oy, z1), (k * ox, -oy, z1)], (k, 0, 0), mo)
        s.add([(-ix, k * iy, z0), (ix, k * iy, z0), (ix, k * iy, z1), (-ix, k * iy, z1)], (0, -k, 0), mi)
        s.add([(k * ix, -iy, z0), (k * ix, iy, z0), (k * ix, iy, z1), (k * ix, -iy, z1)], (-k, 0, 0), mi)
        for z, h, m in ((z1, 1, mt), (z0, -1, mb)):
            s.add([(-ox, k * oy, z), (ox, k * oy, z), (ix, k * iy, z), (-ix, k * iy, z)], (0, 0, h), m)
            s.add([(k * ox, -oy, z), (k * ox, oy, z), (k * ix, iy, z), (k * ix, -iy, z)], (0, 0, h), m)


def stack(s, pts, segs, top):
    """Prism over the polygon `pts` in several z segments [(z0, z1, mat)]."""
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    for z0, z1, mat in segs:
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            n = (by - ay, ax - bx)
            k = 1 if n[0] * (ax + bx - 2 * cx) + n[1] * (ay + by - 2 * cy) > 0 else -1
            s.add([(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], (k * n[0], k * n[1], 0), mat)
    s.add([(x, y, segs[-1][1]) for x, y in pts], (0, 0, 1), top)


def bastion(s, side, tc, w, depth, top_z, n=12):
    """An exedra: a segment of a circle against the wall, 2 w wide and `depth` deep."""
    out = (HY if side in 'FB' else HX) - 0.8
    d = depth + 0.8
    R = (w * w + d * d) / (2 * d)
    c = out + d - R
    a0, a1 = math.atan2(out - c, -w), math.atan2(out - c, w)
    pts = [(-w, out)] + [(R * math.cos(a0 + (a1 - a0) * i / n), c + R * math.sin(a0 + (a1 - a0) * i / n)) for i in range(1, n)] + [(w, out)]
    turn = {'F': lambda t, q: (t, q), 'B': lambda t, q: (-t, -q), 'R': lambda t, q: (q, -t), 'L': lambda t, q: (-q, t)}[side]
    stack(s, [turn(tc + t, q) for t, q in pts], [(BASE, -0.4, 'tufa'), (-0.4, top_z, 'brick')], 'tile')


def towers(s):
    for sx in (1, -1):
        for sy in (1, -1):
            xa, xb = sorted((sx * 93.0, sx * 109.0))
            ya, yb = sorted((sy * 98.0, sy * 114.0))
            stack(s, [(xa, ya), (xb, ya), (xb, yb), (xa, yb)], [(BASE, -0.4, 'tufa'), (-0.4, 15.0, 'brick')], 'tile')


def ground(s):
    x, y = HX + PLINTH, HY + PLINTH
    H.box(s, -x, x, -y, y, BASE, 0.0, 'tufa', 'fklr')
    H.flat(s, -x, x, -y, PAVED, 0.0, 'travertine_paving')
    H.flat(s, -x, x, PAVED, y, 0.0, 'sand')


def gate_frame(s, c, edge, w, axis, sx=1):
    """Travertine jambs (5 cm proud into the opening) and architrave on the outer face of the gate; axis 'x' = in the front wall at x = c."""
    a0, a1 = c - w / 2 - 0.6, c + w / 2 + 0.6
    d0, d1 = sorted((sx * (edge - 0.2), sx * (edge + 0.4)))
    for u0, u1, z0 in ((a0, a0 + 0.65, -0.1), (a1 - 0.65, a1, -0.1), (a0, a1, GATE_H - 0.1)):
        H.box(s, *((u0, u1, d0, d1) if axis == 'x' else (d0, d1, u0, u1)), z0, GATE_H + 0.8, 'travertine', 'fkbtlr')


def peribolus(s):
    """Enclosure wall in pieces so the gates are open: front wall with two gates, side walls with one each, solid back; steps outside."""
    t, z0, z1 = WALL_T, -0.3, WALL_H
    def pieces(lo, hi, gates, w):
        cuts = [lo] + [v for g in gates for v in (g - w / 2, g + w / 2)] + [hi]
        return [(cuts[i], cuts[i + 1]) for i in range(0, len(cuts), 2)]
    H.box(s, -HX, HX, -HY, -HY + t, z0, z1, 'brick', top='travertine')
    for a, b in pieces(-HX, HX, FRONT_GATES, FGW):
        H.box(s, a, b, HY - t, HY, z0, z1, 'brick', top='travertine')
    for g in FRONT_GATES:
        H.box(s, g - FGW / 2 - 0.2, g + FGW / 2 + 0.2, HY - t + 0.2, HY - 0.2, GATE_H, z1 - 0.02, 'brick', 'fkbtlr')
        gate_frame(s, g, HY, FGW, 'x')
    for sx in (1, -1):
        x0, x1 = sorted((sx * (HX - t), sx * HX))
        for a, b in pieces(-HY + t - 0.2, HY - t + 0.2, (SGY,), SGW):
            H.box(s, x0, x1, a, b, z0, z1 - 0.02, 'brick', top='travertine')
        H.box(s, x0 + 0.2, x1 - 0.2, SGY - SGW / 2 - 0.2, SGY + SGW / 2 + 0.2, GATE_H, z1 - 0.04, 'brick', 'fkbtlr')
        gate_frame(s, SGY, HX, SGW, 'y', sx)
    for k in range(1, 11):      # steps where the ground outside is lower: at the east side gate only, the others open level on the lanes
        H.box(s, HX + PLINTH - 0.1, HX + PLINTH + 0.4 * k, SGY - SGW / 2 - 0.5, SGY + SGW / 2 + 0.5, -4.5 - 0.01 * k, -0.3 * k, 'travertine')


def enclosure(s):
    ground(s)
    bx, by = HX + PLINTH, HY + PLINTH
    nx, ny = int(2 * bx // BUT_STEP), int(2 * by // BUT_STEP)
    for k in range(nx + 1):
        x = -bx + 2 * bx * k / nx
        for sy in (1, -1):
            if sy == 1 and any(abs(x - g) < FGW / 2 + 1.5 for g in FRONT_GATES):
                continue
            H.box(s, x - BUT_W / 2, x + BUT_W / 2, *sorted((sy * by, sy * (by + BUT_P))), BASE, -0.6, 'brick')
    for k in range(1, ny):
        y = -by + 2 * by * k / ny
        for sx in (1, -1):
            if abs(y - SGY) >= SGW / 2 + 1.5:
                H.box(s, *sorted((sx * bx, sx * (bx + BUT_P))), y - BUT_W / 2, y + BUT_W / 2, BASE, -0.6, 'brick')
    for z0, z1 in ((-1.4, -0.5), (-10.3, -9.8)):
        ring(s, bx + 0.5, by + 0.5, bx - 0.1, by - 0.1, z0, z1, 'travertine', 'travertine', 'travertine')
    peribolus(s)
    ring(s, HX + 0.3, HY + 0.3, HX - 0.8, HY - 0.8, WALL_H - 1.0, WALL_H - 0.4, 'travertine', 'travertine', 'travertine')
    for k in range(1, 35):                                      # pilasters on the outside
        x = -HX + 6.0 * k
        for sy in (1, -1):
            if abs(x) <= HX - 4 and not (sy == 1 and abs(x) < 52) and not (sy == -1 and abs(x) < 34) and not (sy == 1 and any(abs(x - g) < FGW / 2 + 1.0 for g in FRONT_GATES)):
                H.box(s, x - 0.4, x + 0.4, *sorted((sy * (HY - 0.2), sy * (HY + 0.4))), -0.3, WALL_H - 1.1, 'travertine')
    bastion(s, 'F', 0.0, 48.0, 15.0, 13.0, 14)
    bastion(s, 'B', 0.0, 30.0, 12.0, 12.5, 10)
    for sd in 'LR':
        for tc in (-42.0, 42.0):
            bastion(s, sd, tc, 17.0, 13.0, 12.5, 8)
    towers(s)
    # portico round the inside of the wall
    ring(s, HX - WALL_T + 0.2, HY - WALL_T + 0.2, HX - WALL_T - PORT_D, HY - WALL_T - PORT_D, PORT_Z0, PORT_Z1, 'brick', 'marble', 'tile', 'travertine')
    cx, cy = HX - WALL_T - PORT_D + 0.9, HY - WALL_T - PORT_D + 0.9
    for k in range(-15, 16):
        for sy in (1, -1):
            if not (sy == 1 and any(abs(k * COL_STEP - g) < 1.0 for g in FRONT_GATES)):
                H.drum(s, k * COL_STEP, sy * cy, COL_R, COL_R - 0.05, 0.0, PORT_Z0 + 0.05, 'marble', 8, top=False)
    for k in range(-16, 17):
        for sx in (1, -1):
            if abs(k * COL_STEP - SGY) >= 3.5:
                H.drum(s, sx * cx, k * COL_STEP, COL_R, COL_R - 0.05, 0.0, PORT_Z0 + 0.05, 'marble', 8, top=False)


def library(m):
    """A hall for books beside the garden, its door behind a porch of six columns."""
    x0, x1, y0, y1 = LIB
    H.wall(m, 'y', x0 - 1, x0, y0 - 1, y1 + 1, 0.0, LIB_H, [LIB_DOOR], 'brick', white, skin1=(y0, y1))
    H.wall(m, 'y', x1, x1 + 1, y0 - 1, y1 + 1, 0.0, LIB_H, [], white, 'brick', skin0=(y0, y1))
    H.wall(m, 'x', y0 - 1, y0, x0 - 1, x1 + 1, 0.0, LIB_H, LIB_WIN, 'brick', white, skin1=(x0, x1))
    H.wall(m, 'x', y1, y1 + 1, x0 - 1, x1 + 1, 0.0, LIB_H, LIB_WIN, white, 'brick', skin0=(x0, x1))
    H.flat(m, x0, x1, y0, y1, LIB_CEIL, 'painted_blue', -1)
    a, b, c, d, z, q = x0 - 1.7, x1 + 1.7, y0 - 1.7, y1 + 1.7, LIB_H + 0.5, 11.0
    H.box(m, a, b, c, d, LIB_H - 0.4, z, 'travertine', 'fkblr')
    H.flat(m, x0 - 1, x1 + 1, y0 - 1, y1 + 1, LIB_H - 0.02, white, -1)      # unseen, casts the shadow of the roof
    r = [((a + b) / 2, c + q, z + 3.6), ((a + b) / 2, d - q, z + 3.6)]
    m.add([(a, c, z), (a, d, z), r[1], r[0]], (-1, 0, 2), 'tile')
    m.add([(b, c, z), (b, d, z), r[1], r[0]], (1, 0, 2), 'tile')
    m.add([(a, c, z), (b, c, z), r[0]], (0, -1, 2), 'tile')
    m.add([(a, d, z), (b, d, z), r[1]], (0, 1, 2), 'tile')
    for y in (28.5, 32.5, 36.5, 40.5, 44.5, 48.5):
        H.column(m, 68.0, y, 7.0, 0.85, 'marble')
    H.box(m, 67.4, 72.0, 27.8, 49.2, 7.0, 7.8, 'marble', 'fkbl')
    m.add([(67.0, 27.4, 7.8), (67.0, 49.6, 7.8), (72.0, 49.6, 9.4), (72.0, 27.4, 9.4)], (-0.3, 0, 1), 'tile')
    m.add([(67.0, 27.4, 7.7), (67.0, 49.6, 7.7), (72.0, 49.6, 7.7), (72.0, 27.4, 7.7)], (0, 0, -1), 'travertine')
    for y, k in ((27.4, -1), (49.6, 1)):
        m.add([(67.0, y, 7.7), (72.0, y, 7.7), (72.0, y, 9.4), (67.0, y, 7.8)], (0, k, 0), 'travertine')


# the garden: beds on both sides of the walks that cross at the fountain
BEDS = ((13.0, 33.0, 40.0, 61.0), (36.0, 55.0, 40.0, 61.0), (13.0, 33.0, 71.0, 94.0), (36.0, 55.0, 71.0, 94.0))


def garden(s):
    for x0, x1, y0, y1, mat in ((-10.5, 10.5, PAVED, 101.0, 'travertine_paving'), (-66.0, -10.5, 64.0, 68.0, 'travertine_paving'), (10.5, 66.0, 64.0, 68.0, 'travertine_paving'),
                                (62.0, 96.0, PAVED, 56.0, 'travertine_paving'), (-96.0, -62.0, PAVED, 56.0, 'travertine_paving')):
        H.flat(s, x0, x1, y0, y1, 0.04, mat)
    H.plunge(s, -5.5, 5.5, 60.5, 71.5, 'fklr')
    H.drum(s, 0.0, 66.0, 0.5, 0.35, 0.0, 1.9, 'marble', 12); H.drum(s, 0.0, 66.0, 0.4, 1.5, 1.9, 2.3, 'marble', 16)
    s.add([(1.4 * math.cos(math.pi * i / 8), 66.0 + 1.4 * math.sin(math.pi * i / 8), 2.32) for i in range(16)], (0, 0, 1), 'water')
    for m in (H.Mirror(s), s):
        B.beds(m, BEDS)
        for x, y, d in ((11.4, 50.0, 90), (11.4, 82.0, 90), (34.5, 62.6, 0), (34.5, 69.4, 180)):
            T.statue(m, x, y, d if d % 180 else 180 - d, 1.2, 2.2, 0.5)
        for x0, x1, y0, y1 in ((11.0, 11.7, 42.0, 47.0), (11.0, 11.7, 86.0, 91.0), (18.0, 28.0, 62.0, 62.7), (40.0, 50.0, 62.0, 62.7), (18.0, 28.0, 69.3, 70.0), (40.0, 50.0, 69.3, 70.0)):
            H.bench(m, x0, x1, y0, y1)


def shell(s):
    enclosure(s)
    B.shell(s, Trajan)
    for m in (H.Mirror(s), s):
        library(m)
    garden(s)


def far(s):
    ground(s)
    ring(s, HX, HY, HX - WALL_T, HY - WALL_T, -0.3, WALL_H, 'brick', 'brick', 'travertine')
    ring(s, HX - WALL_T + 0.2, HY - WALL_T + 0.2, HX - WALL_T - PORT_D, HY - WALL_T - PORT_D, PORT_Z0, PORT_Z1, 'brick', 'marble', 'tile', 'travertine')
    bastion(s, 'F', 0.0, 48.0, 15.0, 13.0, 6)
    bastion(s, 'B', 0.0, 30.0, 12.0, 12.5, 4)
    for sd in 'LR':
        for tc in (-42.0, 42.0):
            bastion(s, sd, tc, 17.0, 13.0, 12.5, 3)
    towers(s)
    B.far(s, Trajan)
    for m in (H.Mirror(s), s):
        x0, x1, y0, y1 = LIB
        H.box(m, x0 - 1, x1 + 1, y0 - 1, y1 + 1, 0.0, LIB_H + 1.5, 'brick', top='tile')
        for b in BEDS:
            H.box(m, *b, 0.0, 0.9, 'foliage')


def rooms(s):
    B.rooms(s, Trajan)
    for m in (H.Mirror(s), s):
        x0, x1, y0, y1 = LIB
        H.box(m, x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, -0.02, LIB_CEIL + 0.06, 'travertine', 'fkbtlr')
        H.box(m, x0 - 1.06, x0, LIB_DOOR[0] - 0.06, LIB_DOOR[1] + 0.06, -0.02, LIB_DOOR[3] + 0.06, 'travertine', 'fkbtlr')


def press(m, x, y, deg, w, seed):
    """A bookcase `w` wide with its back at (x, y), open towards its local +Y: scrolls on five shelves."""
    t = H.Turned(m, x, y, deg)
    n, h = max(3, int(w / 0.7)), 0.5
    H.box(t, -w / 2, w / 2, 0.02, 0.62, 0.05, 0.5, 'marble', 'ftlr')
    for i in range(n + 1):
        u = -w / 2 + 0.03 + (w - 0.06) * i / n
        H.box(t, u - 0.03, u + 0.03, 0.02, 0.52, 0.5, 3.2, 'timber', 'flr')
    for k in range(6):
        z = 0.5 + 0.54 * k
        H.box(t, -w / 2, w / 2, 0.02, 0.55, z - 0.02, z + 0.03, 'timber', 'ftb')
    for i in range(n):
        for k in range(5):
            r = (i * 7 + k * 5 + seed * 3) % 11
            if r > 2:
                u0, z = -w / 2 + 0.1 + (w - 0.06) * i / n, 0.53 + 0.54 * k
                H.box(t, u0, u0 + (w - 0.06) / n - 0.16 - 0.03 * (r % 3), 0.05, 0.44, z, z + 0.14 + 0.05 * (r % 4), 'cloth' if r % 4 else 'stucco_ochre', 'ft')
    H.box(t, -w / 2 - 0.08, w / 2 + 0.08, 0.02, 0.7, 3.23, 3.42, 'marble', 'ftblr')


def reading_room(m, west):
    x0, x1, y0, y1 = LIB
    T.floor(m, *LIB, 'marble', 'marble_pavonazzetto' if west else 'marble_cipollino', 'marble_giallo', 3.6)
    seed = 0
    for y in (28.0, 31.8, 45.2, 49.0):
        press(m, x1, y, 90, 3.2, seed); seed += 1
    for x in (75.2, 79.4, 83.6, 87.8, 91.6):
        press(m, x, y1, 180, 3.0, seed); press(m, x, y0, 0, 3.0, seed + 5); seed += 1
    for y in (29.9, 34.6, 42.4, 47.1):
        H.column(m, x1 - 1.6, y, LIB_CEIL - 0.6, 0.8, 'marble_giallo')
    H.box(m, x1 - 2.2, x1, y0, y1, LIB_CEIL - 0.6, LIB_CEIL, 'marble', 'l'); H.flat(m, x1 - 2.2, x1, y0, y1, LIB_CEIL - 0.6, 'marble', -1)
    T.statue(m, x1 - 1.5, 38.5, 90, 1.4, 3.0, 0.8)
    for x in (78.0, 84.0):
        for y in (32.5, 44.5):
            H.box(m, x - 1.7, x + 1.7, y - 0.5, y + 0.5, 0.82, 0.92, 'timber', 'fktblr')
            for a in (x - 1.5, x + 1.3):
                H.box(m, a, a + 0.2, y - 0.4, y + 0.4, 0.05, 0.83, 'timber', 'fklr')
            for u in (-1.1, 0.2, 0.9):
                H.box(m, x + u, x + u + 0.5, y - 0.2, y + 0.05, 0.92, 0.98, 'cloth', 'fktlr')
            for q in (-1.35, 0.85):
                H.bench(m, x - 1.6, x + 1.6, y + q, y + q + 0.5, mat='timber')
            T.lamp(m, x + 2.4, y)


def inside(s):
    B.inside(s, Trajan)
    n = len(T.LAMPS)
    for m, west in ((H.Mirror(s), True), (s, False)):
        reading_room(m, west)
    LIB_LAMPS.extend(T.LAMPS[n:]); del T.LAMPS[n:]        # these stand in the frame of the model, the block's in its own


LIB_LAMPS = []


def fit():
    lamps, steam = B.lights(Trajan)
    lamps += [[round(v, 2) for v in q] for q in LIB_LAMPS]
    P = B.people(Trajan)
    N, L, S = P['nodes'], P['links'], P['spots']
    link = lambda *w: L.extend([a, b] for a, b in zip(w, w[1:]))
    for q, e, w in (('1', 1, 'W'), ('2', -1, 'E')):       # the block is turned about, so its west side lies at +X
        for k, (x, y) in dict(Ra=(91.5, -95.0), Rb=(91.5, -58.75), Rc=(91.5, 14.0), Rd=(60.0, 14.0), Re=(60.0, 38.5), Rf=(60.0, 66.0), Rg=(60.0, 96.0), Rh=(72.0, 98.0), Ri=(72.0, 109.0), Rj=(88.0, 81.0), Rk=(103.5, 81.0),
                              Ca=(9.0, 66.0), Cb=(9.0, 96.0), Cc=(9.0, 38.0), La=(74.6, 38.5), Lb=(81.0, 38.5), Lc=(88.6, 38.5)).items():
            N[k + q] = [e * x, y]
        N['X0' + w][0] = e * 87.4
        link('G', 'P0' + w, 'Ra' + q, 'Rb' + q, 'Rc' + q, 'Rd' + q, 'Re' + q, 'Rf' + q, 'Rg' + q, 'Rh' + q, 'Ri' + q)
        link('Rb' + q, 'X0' + w); link('G1' + w, 'Rd' + q); link('Rg' + q, 'Rj' + q, 'Rk' + q)
        link('Rf' + q, 'Ca' + q, 'Cb' + q, 'Rg' + q); link('Ca' + q, 'Cc' + q, 'Re' + q); link('Re' + q, 'La' + q, 'Lb' + q, 'Lc' + q)
        def sp(k, at, x, y, deg, z=0.09):
            S.append(dict(k=k, n=at + q, p=[e * x, y, z], h=deg if e > 0 else (360 - deg) % 360, w=0))
        for x in (77.2, 84.8):
            sp('sit', 'Lb', x, 43.4, 0); sp('sit', 'Lb', x, 33.6, 180)
        for x, y, d in ((79.4, 49.6, 0), (87.8, 27.6, 180), (91.6, 41.6, 90)):
            if y > 45 or y < 30:
                sp('stand', 'Lc' if x > 84 else 'La', x, y, d)
        for x in (20.0, 26.0, 42.0, 48.0):
            sp('sit', 'Rf' if x > 34 else 'Ca', x, 62.35, 0); sp('sit', 'Rf' if x > 34 else 'Ca', x + 1.4, 69.65, 180)
        sp('sit', 'Cc', 11.35, 44.0, 270); sp('sit', 'Cb', 11.35, 88.0, 270)
        sp('stand', 'Ca', 7.4, 64.6, 270, 0.04); sp('stand', 'Rf', 58.6, 70.6, 40, 0.0); sp('stand', 'Rf', 59.4, 71.4, 220, 0.0); sp('stand', 'Rd', 57.0, 18.0, 20, 0.0)
    P['doors'] = ['Ri1', 'Ri2', 'Rk1', 'Rk2']
    return lamps, steam, P


if __name__ == '__main__':
    T.build(NAME, dict(_L0=shell, _L1=far, _inside=inside, _rooms=rooms), fit)
