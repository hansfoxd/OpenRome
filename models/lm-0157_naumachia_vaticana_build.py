"""lm-0157 Naumachia Vaticana: Trajan's basin for sea battles north of Hadrian's mausoleum, as in AD 210.

    blender --background --factory-startup --python models/lm-0157_naumachia_vaticana_build.py

Builds lm-0157_naumachia_vaticana_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the basin on the ground outside (Z = 0). +Y is the end with the main way in.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
from lm_common import Sink, Turned, wall

NAME = 'lm-0157_naumachia_vaticana'
HX, HY, RC = 60.0, 150.0, 36.0                              # half sizes outside, radius of the corners
GAP = 2.3                                                   # half the way in at each end
D = 16.0                                                    # depth of the stand
WALK, POD, WATER, FLOOR = 11.3, 3.2, 1.5, 0.1                # upper walk, front row, water, floor of the basin
ROWS, TREAD, RISE = 14, 0.75, (WALK - 0.45 - POD) / 14
BRICK, STONE, DARK, WAT, WOOD, WHITE = 'brick', 'travertine', 'basalt_dark', 'water', 'timber', 'marble'


def outline(d, arc=8):
    """The path at `d` inside the outer wall, from the right of the front way in clockwise as seen from above to its left, open there and
    at the back way in: two halves."""
    r = RC - d
    pts = [(GAP, HY - d)]
    for cx, cy, a0 in ((HX - RC, HY - RC, 90), (HX - RC, -HY + RC, 0)):
        pts += [(cx + r * math.cos(math.radians(a0 - 90 * i / arc)), cy + r * math.sin(math.radians(a0 - 90 * i / arc))) for i in range(arc + 1)]
    pts.append((GAP, -HY + d))
    return pts


def sweep(s, sec, mats, arc=8):
    """A closed section of (d, z) drawn along both halves, with its ends closed. mats[i] is the key of the side from point i to i + 1."""
    lines = [outline(d, arc) for d, _ in sec]
    n = len(lines[0])
    for e in (1, -1):
        P = lambda j, i: (e * lines[j][i][0], lines[j][i][1], sec[j][1])
        for j in range(len(sec)):
            k = (j + 1) % len(sec)
            dd, dz = sec[k][0] - sec[j][0], sec[k][1] - sec[j][1]
            for i in range(n - 1):
                a, b = lines[0][i], lines[0][i + 1]
                m = math.hypot(b[0] - a[0], b[1] - a[1])
                ox, oy = e * -(b[1] - a[1]) / m, (b[0] - a[0]) / m         # out of the building
                s.poly([P(j, i), P(j, i + 1), P(k, i + 1), P(k, i)], (ox * dz, oy * dz, dd), mats[j])
        for i, y in ((0, 1), (n - 1, -1)):
            for j in range(1, len(sec) - 1):               # the cut end in upright strips under each level piece
                (d0, z0), (d1, z1) = sec[j], sec[j + 1]
                if d1 > d0:
                    s.poly([P(j, i), P(j + 1, i), (*P(j + 1, i)[:2], sec[0][1]), (*P(j, i)[:2], sec[0][1])], (-e, 0, 0), BRICK)


def section(fine=True):
    """Outer wall, parapet, upper walk, rows of seats, front row and the wall down to the floor: clockwise, so that dz < 0 looks inwards."""
    p = [(0.0, -4.0), (0.0, 12.6), (0.7, 12.6), (0.7, WALK), (3.4, WALK)]
    m = [BRICK, STONE, STONE, STONE]
    if fine:
        d, z = 3.4, WALK
        z -= 0.45
        p.append((d, z)); m.append(STONE)
        for _ in range(ROWS):
            d += TREAD
            p.append((d, z)); m.append(STONE)
            z -= RISE
            p.append((d, z)); m.append(STONE)
    else:
        p.append((3.4 + ROWS * TREAD, POD)); m.append(STONE)
    p += [(D - 0.55, POD), (D - 0.55, POD + 0.95), (D, POD + 0.95), (D, FLOOR - 0.4)]
    m += [STONE, STONE, STONE, STONE, BRICK]
    return p, m


def arches(s):
    """Two rows of arches on the outer wall, dark behind, between flat brick piers."""
    path = outline(0.0)
    for e in (1, -1):
        for a, b in zip(path, path[1:]):
            L = math.dist(a, b)
            n = max(1, round(L / 5.6))
            f = K.Xf(s, p=(e * a[0], a[1]), ex=(e * (b[0] - a[0]) / L, (b[1] - a[1]) / L), ey=(e * -(b[1] - a[1]) / L, (b[0] - a[0]) / L))
            for i in range(n):
                x, w = L * (i + 0.5) / n, 1.55
                for z0, sp in ((0.0, 3.3), (6.6, 9.4)):
                    pts = [(x - w, z0), (x + w, z0), (x + w, sp)] + [(x + w * math.cos(math.pi * k / 6), sp + w * math.sin(math.pi * k / 6)) for k in range(1, 6)] + [(x - w, sp)]
                    f.poly([(u, 0.06, v) for u, v in pts], (0, 1, 0), DARK)
                f.box(L * i / n - 0.35, L * i / n + 0.35, -0.05, 0.3, -1.0, 11.9, BRICK, faces='xXY')
            f.box(0, L, -0.05, 0.42, 5.6, 6.0, STONE, faces='xXYZz')
            f.box(0, L, -0.05, 0.6, 11.85, 12.3, STONE, faces='xXYZz')


def ways(s):
    """The way in at either end: an arch, a sloping floor between walls, steps up to the front row."""
    for e in (1, -1):
        t = Turned(s, 0, 0, 0 if e > 0 else 180)
        f = K.Xf(s, p=(0, 0), ex=(e, 0), ey=(0, e))
        wall(f, -GAP - 0.9, GAP + 0.9, -1.0, 9.2, [(-GAP + 0.1, GAP - 0.1, 4.2, True)], HY - 0.9, HY + 0.5, STONE)
        f.box(-GAP - 1.2, GAP + 1.2, HY - 1.0, HY + 0.75, 9.15, 9.8, STONE)
        f.prism([(-GAP - 1.3, 9.75), (GAP + 1.3, 9.75), (0, 11.6)], HY - 1.0, HY + 0.8, STONE, STONE, axis='y')
        f.box(-GAP - 0.05, GAP + 0.05, HY - 6.0, HY + 1.0, -1.5, 0.0, STONE)
        n = 11
        for i in range(n):
            f.box(-GAP - 0.03, GAP + 0.03, HY - 6.0 - 0.45 * (i + 1) - (0 if i < n - 1 else 4.6), HY - 6.0 - 0.45 * i + 0.05, -1.5, POD * (i + 1) / n, STONE)
        f.box(-GAP - 0.03, GAP + 0.03, HY - D, HY - D + 0.55, POD - 0.05, POD + 0.95, STONE)
        for x in (-1, 1):                                   # victories on the front row
            f.box(x * 4.6 - 0.5, x * 4.6 + 0.5, HY - D + 0.9, HY - D + 1.9, POD - 0.05, POD + 1.2, WHITE)
            cella.figure(Turned(s, e * x * 4.6, e * (HY - D + 1.4), 180 if e > 0 else 0), 0, 0, POD + 1.18, 2.0, WHITE)


def basin(s, fine=True):
    for e, z, mat in ((1, WATER, WAT),) + (((1, FLOOR, STONE),) if fine else ()):
        p = outline(D - 0.02)
        ring = p + [(-x, y) for x, y in reversed(p)]
        s.poly([(x, y, z) for x, y in ring], (0, 0, 1), mat)


def warship(s, x, y, deg, trim):
    """A small galley, 21 m long: hull, ram, stern, a deck, a row of oars, mast."""
    t = Turned(s, x, y, deg)
    z = WATER
    st = [(-9.5, 0.9, 1.6), (-7.5, 1.6, 1.0), (0, 2.0, 0.85), (6.0, 1.5, 1.0), (9.5, 0.12, 1.7)]
    for (ya, wa, ha), (yb, wb, hb) in zip(st, st[1:]):
        for e in (-1, 1):
            t.poly([(e * wa * 0.55, ya, z - 0.7), (e * wb * 0.55, yb, z - 0.7), (e * wb, yb, z + hb), (e * wa, ya, z + ha)], (e, 0.05, -0.2), WOOD)
        t.poly([(-wa, ya, z + ha), (wa, ya, z + ha), (wb, yb, z + hb), (-wb, yb, z + hb)], (0, 0, 1), WOOD)
    t.poly([(-0.5, -9.5, z - 0.7), (0.5, -9.5, z - 0.7), (0.9, -9.5, z + 1.6), (-0.9, -9.5, z + 1.6)], (0, -1, 0), WOOD)
    cella.box(t, -0.16, 0.16, 8.6, 11.4, z - 0.15, z + 0.2, DARK)
    cella.box(t, -0.12, 0.12, -10.6, -9.3, z + 1.4, z + 3.6, trim)
    cella.box(t, -1.1, 1.1, -8.6, -6.6, z + 1.2, z + 2.6, trim)
    cella.box(t, -0.1, 0.1, 0.6, 0.8, z + 0.8, z + 8.2, WOOD)
    cella.box(t, -2.6, 2.6, 0.62, 0.78, z + 7.0, z + 7.15, WOOD)
    for i in range(9):
        for e in (-1, 1):
            yy = -5.6 + 1.25 * i
            t.poly([(e * 1.7, yy, z + 0.7), (e * 1.7, yy + 0.12, z + 0.7), (e * 4.3, yy - 0.55, z + 0.02), (e * 4.3, yy - 0.73, z + 0.02)], (0, 0, 1), WOOD)
            t.poly([(e * 1.7, yy, z + 0.66), (e * 1.7, yy + 0.12, z + 0.66), (e * 4.3, yy - 0.55, z - 0.02), (e * 4.3, yy - 0.73, z - 0.02)], (0, 0, -1), WOOD)


FLEET = ((-20, 78, 160, WHITE), (14, 52, 200, WHITE), (-8, -20, 20, STONE), (22, -48, -15, STONE), (-24, -88, 8, STONE))


def build_L0():
    s = Sink()
    sweep(s, *section())
    arches(s)
    ways(s)
    basin(s)
    for x, y, d, m in FLEET:
        warship(s, x, y, d, m)
    return s


def build_L1():
    s = Sink()
    sweep(s, *section(False), arc=4)
    basin(s, False)
    path = outline(0.0, 4)
    for e in (1, -1):
        for a, b in zip(path, path[1:]):
            L = math.dist(a, b)
            f = K.Xf(s, p=(e * a[0], a[1]), ex=(e * (b[0] - a[0]) / L, (b[1] - a[1]) / L), ey=(e * -(b[1] - a[1]) / L, (b[0] - a[0]) / L))
            for z0, z1 in ((0.0, 4.4), (6.8, 10.6)):
                f.poly([(0.6, 0.15, z0), (L - 0.6, 0.15, z0), (L - 0.6, 0.15, z1), (0.6, 0.15, z1)], (0, 1, 0), DARK)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 25000, NAME + '_L1': 1500})
