"""lm-0192 Porticus Vipsania: the arcades of Agrippa along the Via Lata, with his map of the world.

    blender --background --factory-startup --python models/lm-0192_porticus_vipsania_build.py

Builds lm-0192_porticus_vipsania_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the garden on the ground (Z = 0). +Y is the front, to the west and the Via Lata.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_precinct_common as W
from lm_common import Sink, wall

NAME = 'lm-0192_porticus_vipsania'
HX, HY, ROOM, WALK = 69.0, 41.0, 5.2, 11.0                  # outside, depth of the rooms, axis of the columns
BAY, TOP = 5.75, 7.75
STONE, BRICK, GREEN, WHITE, TILE, WOOD = 'travertine', 'brick', 'marble_cipollino', 'marble', 'tile', 'timber'

# the world as Agrippa's map may have drawn it, north at the top: convex pieces in parts of the width and the height
LAND = {'Africa': [(0.10, 0.36), (0.12, 0.10), (0.52, 0.05), (0.62, 0.28), (0.45, 0.35), (0.30, 0.42)],
        'Egypt and Arabia': [(0.56, 0.05), (0.80, 0.08), (0.83, 0.28), (0.66, 0.33), (0.632, 0.27)],
        'Asia': [(0.66, 0.37), (0.84, 0.32), (0.95, 0.45), (0.94, 0.82), (0.72, 0.93), (0.67, 0.70)],
        'Asia Minor': [(0.51, 0.50), (0.65, 0.45), (0.652, 0.66), (0.53, 0.64)],
        'Europe': [(0.19, 0.67), (0.42, 0.635), (0.52, 0.69), (0.64, 0.75), (0.69, 0.93), (0.30, 0.94)],
        'Spain': [(0.06, 0.50), (0.17, 0.47), (0.205, 0.60), (0.185, 0.68), (0.07, 0.66)],
        'Italy': [(0.305, 0.65), (0.395, 0.47), (0.415, 0.50), (0.35, 0.65)],
        'Sicily': [(0.335, 0.455), (0.355, 0.42), (0.375, 0.455)],
        'Sardinia': [(0.27, 0.50), (0.285, 0.50), (0.285, 0.58), (0.27, 0.58)],
        'Greece': [(0.435, 0.645), (0.455, 0.49), (0.48, 0.50), (0.49, 0.67)],
        'Crete': [(0.465, 0.43), (0.505, 0.43), (0.505, 0.45), (0.465, 0.45)],
        'Cyprus': [(0.60, 0.40), (0.63, 0.40), (0.63, 0.425), (0.60, 0.425)],
        'Britain': [(0.10, 0.76), (0.175, 0.76), (0.15, 0.94), (0.115, 0.93)]}


def world_map(g, w, z0, z1):
    """The map on the wall plane y = 0 of g, `w` wide, looking along +Y: land of white marble on a sea of green."""
    g.box(-w / 2 - 0.35, w / 2 + 0.35, -0.05, 0.12, z0 - 0.35, z1 + 0.35, WHITE, faces='xXYZz')
    g.box(-w / 2, w / 2, 0.0, 0.15, z0, z1, GREEN, faces='xXYZz')
    for pts in LAND.values():                               # seen from the court +X lies on the left, so the map is laid out from there
        q = [(w / 2 - u * w, z0 + v * (z1 - z0)) for u, v in pts]
        g.prism(q, 0.12, 0.2, WHITE, WHITE, axis='y')
    cx, cz = w / 2 - 0.36 * w, z0 + 0.575 * (z1 - z0)        # Rome
    g.box(cx - 0.09, cx + 0.09, 0.18, 0.24, cz - 0.09, cz + 0.09, TILE, faces='xXYZz')


def side(s, i):
    """Frames of the outer face and of the walk side of the rooms, with the half length of each."""
    o = Q.SIDES[i]
    k, h = (HX, HY) if i in (0, 2) else (HY, HX)
    out = K.Xf(s, p=(o[0] * k, o[1] * k), ex=(o[1], -o[0]), ey=(o[0], o[1]))
    inn = K.Xf(s, p=(o[0] * (k - ROOM), o[1] * (k - ROOM)), ex=(-o[1], o[0]), ey=(-o[0], -o[1]))
    return out, inn, h


def pillars(g, h, n, z1, arch=True):
    """Pillars with flat Doric capitals along the plane y = 0, and the arches between them that were later walled up."""
    b = 2 * h / n
    for j in range(n + 1):
        x = -h + b * j
        x0, x1 = max(-h, x - 0.55), min(h, x + 0.55)
        g.box(x0, x1, -0.05, 0.2, 0.0, z1, STONE, faces='xXY')
        g.box(x0 - (0.1 if j else 0), x1 + (0.1 if j < n else 0), -0.05, 0.32, z1 - 0.02, z1 + 0.3, STONE, faces='xXYZz')
    g.box(-h + 0.01, h - 0.01, -0.05, 0.26, z1 + 0.28, z1 + 0.85, STONE, faces='xXYZz')
    return b


def build_L0():
    s = Sink()
    Q.frame(s, HX, HY, ROOM, -1.5, 7.05, BRICK, sides=(0, 2, 3), faces='oitb')
    Q.frame(s, HX - 0.02, HY - 0.02, 0.7, 7.0, TOP, BRICK, sides=(0, 2, 3))
    n = 24                                                  # the arcade towards the street
    b = 2 * HX / n
    wall(s, -HX + 0.01, HX - 0.01, -1.5, TOP, [(-HX + b * j + 0.95, -HX + b * (j + 1) - 0.95, 3.5, True) for j in range(n)], HY - 1.2, HY, STONE)
    f, _, h = side(s, 1)
    pillars(f, h, n, 5.75)
    for e in (-1, 1):
        s.box(*sorted((e * (HX - ROOM), e * (HX - 0.02))), HY - ROOM - 0.3, HY - 1.15, -1.5, 7.04, BRICK)
    Q.frame(s, HX - 0.1, HY - 0.1, WALK + 0.55, -0.4, 0.3, STONE, faces='it')
    for i in (0, 2, 3):
        out, inn, h = side(s, i)
        n = 24 if i == 3 else 14
        b = pillars(out, h, n, 5.75)
        for j in range(n):                                  # windows high in the walled arches
            x = -h + b * (j + 0.5)
            out.box(x - 0.6, x + 0.6, -0.05, 0.05, 3.7, 4.6, WOOD, faces='xXYZ')
            out.box(x - 0.75, x + 0.75, -0.05, 0.13, 3.55, 3.71, STONE, faces='xXYZz')
        l = h - ROOM - (0.0 if i == 3 else 0.0)
        n = 22 if i == 3 else 12
        b = pillars(inn, l, n, 5.2)
        for j in range(n):
            x = -l + b * (j + 0.5)
            if i == 3 and abs(x) < 13.0:
                continue
            inn.box(x - 1.1, x + 1.1, -0.05, 0.07, 0.3, 3.1, WOOD, faces='xXYZ')
            inn.box(x - 0.03, x + 0.03, -0.05, 0.12, 0.3, 3.1, BRICK, faces='xXYZ')
            inn.box(x - 1.35, x + 1.35, -0.05, 0.14, 3.1, 3.4, STONE, faces='xXYZz')
        if i == 3:
            world_map(K.Xf(s, p=(0, -HY + ROOM + 0.2), ex=(1, 0), ey=(0, 1)), 20.0, 1.15, 5.0)
    for x, y, i in Q.along(HX - WALK, HY - WALK, 4.3):
        Q.small_column(s, x, y, 0.28, 0.72, 5.6, GREEN, WHITE)
    t = 0.28 + 5.6
    Q.frame(s, HX - WALK + 0.4, HY - WALK + 0.4, 0.8, t - 0.02, t + 0.55, WHITE)
    Q.shed(s, (HX - WALK - 0.65, HY - WALK - 0.65, t + 0.78), (HX + 0.4, HY + 0.4, TOP + 0.45), 0.24, TILE, WOOD, STONE)
    return s


def build_L1():
    s = Sink()
    Q.frame(s, HX, HY, ROOM, -1.5, TOP, BRICK, faces='oitb')
    Q.frame(s, HX - 0.1, HY - 0.1, WALK + 0.55, -0.4, 0.3, STONE, faces='it')
    Q.frame(s, HX - WALK + 0.4, HY - WALK + 0.4, 0.8, 5.86, 6.4, WHITE)
    for x, y, i in Q.along(HX - WALK, HY - WALK, 13.0):
        cella.box(s, x - 0.4, x + 0.4, y - 0.4, y + 0.4, 0.2, 5.9, GREEN)
    Q.shed(s, (HX - WALK - 0.65, HY - WALK - 0.65, 6.66), (HX + 0.4, HY + 0.4, TOP + 0.45), 0.24, TILE, WOOD, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 900})
