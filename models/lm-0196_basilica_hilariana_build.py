"""lm-0196 Basilica Hilariana: the hall of the tree-bearers of Cybele on the Caelian.

    blender --background --factory-startup --python models/lm-0196_basilica_hilariana_build.py

Builds lm-0196_basilica_hilariana_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the building on the ground (Z = 0). +Y is the front with the door, to the east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
import lm_shrine_common as H
from lm_common import Sink, Turned, wall

NAME = 'lm-0196_basilica_hilariana'
HX, DEEP, WALK = 13.0, 4.6, 2.3                             # a square of 26 m; rooms round a small court
IX, KX = HX - DEEP, HX - DEEP - WALK
LOW, TOP = 4.3, 4.7
BRICK, WHITE, TILE, WOOD, STONE, DARK = 'brick', 'stucco_white', 'tile', 'timber', 'marble', 'mosaic_dark'
VX = 3.4                                                    # half the width of the entrance hall
C.kit_common.PALETTE.update({'mosaic_dark': 0x5f6b7a})


def mosaic(s, y):
    """The floor of the entrance: an eye struck by a spear, with birds and beasts round it, black on white."""
    z = 0.075
    s.box(-VX + 0.1, VX - 0.1, y - 1.7, y + 1.7, -0.2, 0.06, STONE)
    Q.frame(s, VX - 0.35, 1.45, 0.12, 0.0, z, DARK, cy=y, faces='oit')
    eye = [(0.95 * math.cos(math.pi * i / 8), y + 0.42 * math.sin(math.pi * i / 8) * abs(math.sin(math.pi * i / 8)) ** 0.5) for i in range(16)]
    K.slab_poly(s, eye, 0.0, z, DARK, DARK)
    cella.drum(s, 0, y, 0.24, 0.24, 0.0, z + 0.012, STONE, 10)
    cella.drum(s, 0, y, 0.11, 0.11, 0.0, z + 0.024, DARK, 8)
    s.box(-0.03, 0.03, y + 0.2, y + 1.15, 0.0, z + 0.03, DARK)
    for i in range(9):                                      # crow, dove, owl, scorpion, snake, wolf, lion, bull, stag
        a = math.pi * (0.12 + 0.22 * i)
        x, v = 1.85 * math.cos(a), y + 1.02 * math.sin(a)
        s.box(x - 0.2, x + 0.2, v - 0.07, v + 0.07, 0.0, z, DARK)
        s.box(x + 0.12, x + 0.25, v + 0.05, v + 0.17, 0.0, z - 0.004, DARK)


def goddess(s, y):
    """Cybele on her throne with the lions, Attis beside her."""
    s.box(-2.3, 2.3, y - 1.1, y + 1.1, -0.2, 0.7, STONE)
    cella.enthroned(s, 0, y, 0.68, 2.5, STONE, WOOD)
    for e in (-1, 1):
        x = e * 1.5
        s.box(x - 0.22, x + 0.22, y - 0.6, y + 0.35, 0.68, 1.35, STONE)
        cella.drum(s, x, y + 0.5, 0.3, 0.24, 1.0, 1.6, STONE, 8)
        for q in (-0.13, 0.13):
            s.box(x + q - 0.06, x + q + 0.06, y + 0.4, y + 0.62, 0.68, 1.1, STONE)


def tree(s, x, y):
    """The pine that is carried to the goddess in March, wrapped in wool, on two trestles."""
    t = Turned(s, x, y, 90)
    from lm_relief import limb
    limb(t, (0, -1.9, 0.95), (0, 1.5, 0.95), 0.17, 0.11, WOOD, 7)
    for i in range(3):
        limb(t, (0, -1.3 + 0.9 * i, 0.95), (0, -1.05 + 0.9 * i, 0.95), 0.21, 0.21, WHITE, 7)
    for a in range(5):
        u = 2 * math.pi * a / 5
        limb(t, (0, 1.4, 0.95), (0.55 * math.cos(u), 2.2, 0.95 + 0.55 * math.sin(u)), 0.07, 0.22, DARK, 5)
    for v in (-1.3, 0.9):
        for e in (-1, 1):
            cella.box(t, e * 0.35 - 0.05, e * 0.35 + 0.05, v - 0.05, v + 0.05, -0.05, 0.78, WOOD)
        cella.box(t, -0.45, 0.45, v - 0.06, v + 0.06, 0.74, 0.84, WOOD)


def build_L0():
    s = Sink()
    s.box(-HX + 0.4, HX - 0.4, -HX + 0.4, HX - 0.4, -1.4, 0.0, STONE, faces='Z')
    for i, o in enumerate(Q.SIDES):
        g = K.Xf(s, p=(o[0] * IX, o[1] * IX), ex=(-o[1], o[0]), ey=(-o[0], -o[1]))
        if i in (0, 2):
            mid = I.rooms(g, -IX, IX, 3, DEEP, 3.6, TOP, 1.9, 2.6, BRICK, WHITE, STONE, back=0.7, thick=0.45, base=-1.5)
            for x in mid:                                   # benches for the feasts
                for e in (-1, 1):
                    g.box(*sorted((x + e * 1.35, x + e * 2.4)), -DEEP + 0.75, -0.6, 0.0, 0.55, WHITE, mats={'Z': WOOD})
        elif i == 3:
            I.rooms(g, -IX, IX, 1, DEEP, 3.9, TOP, 6.0, 3.3, BRICK, WHITE, STONE, back=0.7, thick=0.45, base=-1.5)
        else:
            for a, b in ((-IX, -VX), (VX, IX)):
                I.rooms(g, a, b, 1, DEEP, 3.6, TOP, 1.5, 2.5, BRICK, WHITE, STONE, back=0.7, thick=0.45, base=-1.5)
    goddess(s, -HX + 2.2)
    for e in (-1, 1):
        s.box(e * 5.4 - 0.4, e * 5.4 + 0.4, -HX + 1.8, -HX + 2.6, -0.2, 1.0, STONE)
        cella.figure(s, e * 5.4, -HX + 2.2, 0.98, 1.8, STONE)
        for f in (-1, 1):                                   # corners
            s.box(*sorted((e * (IX - 0.02), e * HX)), *sorted((f * (IX - 0.02), f * HX)), -1.5, TOP - 0.02, BRICK)
    # the entrance hall
    wall(s, -VX - 0.02, VX + 0.02, -1.5, TOP - 0.03, [(-1.1, 1.1, 3.1, False)], HX - 0.7, HX - 0.01, BRICK)
    wall(s, -VX - 0.02, VX + 0.02, -1.5, TOP - 0.03, [(-1.1, 1.1, 2.8, False)], IX, IX + 0.45, WHITE)
    s.box(-VX, VX, IX + 0.4, HX - 0.65, 3.6, 3.8, WOOD)
    cella.box(s, -VX + 0.1, VX - 0.1, IX + 0.46, HX - 0.72, 0.0, 3.6, cella.ROOM)
    mosaic(s, (IX + HX) / 2 - 0.15)
    for e in (-1, 1):                                       # posts, beam and gable of the door
        s.box(*sorted((e * 1.1, e * 1.55)), HX - 0.1, HX + 0.18, -1.0, 3.1, STONE)
    s.box(-1.75, 1.75, HX - 0.1, HX + 0.26, 3.08, 3.5, STONE)
    s.prism([(-1.9, 3.48), (1.9, 3.48), (0, 4.4)], HX - 0.1, HX + 0.34, [STONE] * 3, STONE, axis='y')
    s.box(-1.7, 1.7, HX - 0.02, HX + 0.8, -0.8, 0.02, STONE)
    # the base with the head of Hilarus, given by the tree-bearers
    x, y = 2.35, IX + 1.05
    s.box(x - 0.65, x + 0.65, y - 0.32, y + 0.32, 0.0, 0.2, STONE)
    s.box(x - 0.55, x + 0.55, y - 0.25, y + 0.25, 0.18, 1.35, STONE)
    s.box(x - 0.62, x + 0.62, y - 0.32, y + 0.32, 1.33, 1.47, STONE)
    cella.drum(s, x, y, 0.1, 0.24, 1.45, 1.75, STONE, 8)
    cella.drum(s, x, y, 0.13, 0.12, 1.72, 2.12, STONE, 8)
    cella.drum(s, -2.35, y, 0.16, 0.2, 0.0, 0.7, STONE, 8)      # the black basin for the washing of hands
    cella.drum(s, -2.35, y, 0.3, 0.52, 0.68, 0.9, DARK, 10)
    # the court with its columns, its basin and the pine
    for x, y, i in Q.along(KX, KX, 3.05):
        Q.small_column(s, x, y, 0.0, 0.45, 3.3, STONE, STONE)
    Q.frame(s, KX + 0.24, KX + 0.24, 0.48, 3.28, 3.7, STONE)
    Q.shed(s, (KX - 0.5, KX - 0.5, 4.0), (HX + 0.3, HX + 0.3, 6.6), 0.2, TILE, WOOD, STONE)
    Q.frame(s, HX - 0.01, HX - 0.01, 0.6, TOP - 0.06, 6.35, BRICK)
    Q.frame(s, 1.7, 1.2, 0.3, -0.3, 0.6, STONE, cy=-2.2)
    cella.box(s, -1.45, 1.45, -3.15, -1.25, -0.3, 0.4, DARK)
    tree(s, 0.2, 2.6)
    return s


def build_L1():
    s = Sink()
    Q.frame(s, HX, HX, DEEP, -1.5, 6.3, BRICK, faces='oitb')
    Q.shed(s, (KX - 0.5, KX - 0.5, 4.0), (HX + 0.3, HX + 0.3, 6.6), 0.2, TILE, WOOD, STONE)
    s.box(-IX, IX, -IX, IX, -1.4, 0.0, STONE, faces='Z')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 200})
