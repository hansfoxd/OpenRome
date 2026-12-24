"""lm-0217 Insula Vici Caprarii: the apartment block with a water tank near the Aqua Virgo, under the houses by the Trevi Fountain.

    blender --background --factory-startup --python models/lm-0217_insula_vici_caprarii_build.py

Builds lm-0217_insula_vici_caprarii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the block on the paving of the street (Z = 0). +Y is the front with the shops, to the Vicus Caprarius.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
C.kit_common.PALETTE.setdefault('shadow', 0x2a2622)
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
from lm_common import Sink, wall

NAME = 'lm-0217_insula_vici_caprarii'
HX, HY = 16.0, 11.0
CX0, CX1, CY0, CY1 = -4.0, 6.0, -6.5, 2.5                   # the court
PX0, PX1 = -0.6, 2.6                                        # the passage from the street
H1, F2 = 3.5, 4.9                                           # ceiling of the shops, floor of the first flats
FLOORS, TOP = (4.9, 8.0, 11.0), 14.0
BRICK, STONE, WOOD, TILE, DARK, WATER = 'brick', 'travertine', 'wood_weathered', 'tile', 'shadow', 'water'


def bands(f, x0, x1, gap=3.0, first=True, shutter=WOOD):
    """Three floors of windows with a string course below each."""
    n = max(1, round((x1 - x0) / gap))
    for i, z in enumerate(FLOORS):
        I.windows(f, x0 + 0.3, x1 - 0.3, n, z + 0.95, 1.25 if i == 0 else 1.0, 1.75 if i == 0 else 1.4, pane=DARK, shutter=shutter)
        if first or i:
            f.box(x0 - 0.05, x1 + 0.05, -0.05, 0.13, z - 0.12, z + 0.1, STONE, faces='xXYZz')


def upper(s):
    """The flats round the court, four wings with roofs of their own."""
    s.box(-HX, HX, CY1, HY, F2 - 0.02, TOP, BRICK)
    s.box(-HX + 0.01, CX0, -HY, CY1 + 0.02, F2 - 0.03, TOP - 0.02, BRICK)
    s.box(CX1, HX - 0.01, -HY, CY1 + 0.02, F2 - 0.03, TOP - 0.02, BRICK)
    s.box(CX0 - 0.02, CX1 + 0.02, -HY + 0.01, CY0, F2 - 0.04, TOP - 0.03, BRICK)
    I.tiled(s, -HX, HX, CY1, HY, TOP - 0.03, 2.2, 0.55, tile=TILE, gable=BRICK, under=STONE)
    I.tiled(s, -HX, CX0, -HY, CY1 + 3.0, TOP - 0.05, 2.0, 0.5, tile=TILE, gable=BRICK, under=STONE, axis='y')
    I.tiled(s, CX1, HX, -HY, CY1 + 3.0, TOP - 0.05, 1.8, 0.5, tile=TILE, gable=BRICK, under=STONE, axis='y')
    I.tiled(s, CX0 - 0.3, CX1 + 0.3, -HY, CY0, TOP - 0.06, 1.1, 0.5, tile=TILE, gable=BRICK, under=STONE)


def ground(s):
    f = K.Xf(s, p=(0, HY))
    for x0, x1, n in ((-HX, PX0, 4), (PX1, HX, 4)):
        mid = I.rooms(f, x0, x1, n, 6.0, H1, F2, 2.6 if x0 < 0 else 2.3, 2.8, BRICK, STONE, STONE)
        for i, m in enumerate(mid):
            f.box(m - 1.5, m + 1.5, -0.05, 0.08, 2.8, 3.08, STONE, faces='xXYZz')
            f.box(m - 0.45, m + 0.45, -0.05, 0.05, 3.55, 4.3, DARK, faces='xXYZ')
            f.box(m - 1.15, m + 0.1, -1.7, -1.05, 0.0, 0.95, BRICK, mats={'Z': STONE})
            f.box(m - 1.2, m + 1.2, -5.4, -5.0, 1.2, 1.28, WOOD)
            for k in range(3):
                cella.drum(f, m - 0.9 + 0.75 * k, -5.2, 0.12, 0.16, 1.27, 1.62, TILE, n=6)
    s.box(-HX, PX0 - 0.0, CY1, HY - 5.95, -1.0, F2, BRICK)
    s.box(PX1, HX, CY1, HY - 5.95, -1.0, F2, BRICK)
    s.box(PX0 - 0.05, PX1 + 0.05, CY1 + 0.02, HY - 0.05, 3.9, F2 - 0.01, BRICK, mats={'z': STONE})
    wall(s, PX0 - 0.05, PX1 + 0.05, -0.8, F2 - 0.01, [(PX0 + 0.3, PX1 - 0.3, 2.6, True)], HY - 0.6, HY - 0.02, BRICK)
    s.box(PX0 - 0.02, PX1 + 0.02, CY1 - 0.02, HY + 0.02, -1.0, 0.03, STONE, faces='YZ')
    cella.box(s, PX0, PX1, CY1, HY - 0.6, 0.0, 3.9, cella.ROOM)
    s.box(-HX + 0.01, CX0, -HY, CY1 + 0.02, -1.0, F2 - 0.02, BRICK)
    s.box(CX0 - 0.02, CX1 + 0.02, -HY + 0.01, CY0, -1.0, F2 - 0.02, BRICK)
    s.box(CX0 - 0.05, CX1 + 0.05, CY0 - 0.05, CY1 + 0.05, -1.0, 0.02, STONE, faces='Z')


def tank(s):
    """The water tank of the Aqua Virgo in the east wing: thick walls, two chambers, seen through arches from the court."""
    x0, x1, y0, y1 = CX1, HX - 1.2, -7.4, 1.2
    s.box(x1, HX - 0.01, -HY, CY1 + 0.02, -1.0, F2 - 0.02, BRICK)
    s.box(x0 + 0.02, x1 + 0.02, -HY + 0.02, y0, -1.0, F2 - 0.03, BRICK)
    s.box(x0 + 0.02, x1 + 0.02, y1, CY1 + 0.02, -1.0, F2 - 0.03, BRICK)
    s.box(x0 + 0.6, x1 + 0.02, -3.55, -2.65, -1.0, F2 - 0.04, BRICK)
    g = K.Xf(s, p=(x0, 0), ex=(0, 1), ey=(-1, 0))
    wall(g, -HY + 0.05, CY1 - 0.0, -1.0, F2 - 0.03, [(-5.8, -4.0, 2.7, True), (-2.2, 0.4, 2.7, True)], -1.0, 0.0, BRICK)
    for a, b in ((-5.8, -4.0), (-2.2, 0.4)):
        g.box(a - 0.02, b + 0.02, -0.8, -0.25, -0.5, 1.05, BRICK, mats={'Z': STONE})
    s.box(x0 + 0.5, x1 + 0.05, y0 - 0.05, y1 + 0.05, -0.9, 0.75, WATER, faces='Z')
    s.box(x0 + 0.5, x1 + 0.05, y0 - 0.05, y1 + 0.05, F2 - 0.4, F2 - 0.05, STONE, faces='z')
    s.box(x0 - 0.75, x0 + 0.02, -3.45, -2.75, -0.5, 0.85, STONE)                                      # the basin that people draw from
    s.box(x0 - 0.66, x0 - 0.09, -3.36, -2.84, 0.6, 0.87, WATER, faces='Z')
    s.box(x0 - 0.35, x0 + 0.02, -3.14, -3.06, 1.2, 1.28, STONE)


def balcony(s):
    f = K.Xf(s, p=(0, HY))
    for x0, x1 in ((-14.6, -2.4), (4.4, 14.6)):
        f.box(x0, x1, -0.05, 1.15, F2 + 0.02, F2 + 0.2, WOOD)
        f.box(x0, x1, 1.07, 1.14, F2 + 0.15, F2 + 1.05, WOOD)
        for e in (x0, x1 - 0.07):
            f.box(e, e + 0.07, -0.05, 1.1, F2 + 0.15, F2 + 1.04, WOOD)
        n = round((x1 - x0) / 2.4)
        for i in range(n + 1):
            x = x0 + 0.1 + (x1 - x0 - 0.35) * i / n
            f.box(x, x + 0.16, -0.05, 0.95, F2 - 0.2, F2 + 0.05, WOOD)


def build_L0():
    s = Sink()
    upper(s)
    ground(s)
    tank(s)
    balcony(s)
    sides = (((0, HY), (1, 0), (0, 1), -HX, HX), ((0, -HY), (-1, 0), (0, -1), -HX, HX), ((HX, 0), (0, -1), (1, 0), -HY, HY), ((-HX, 0), (0, 1), (-1, 0), -HY, HY))
    for p, ex, ey, a, b in sides:
        g = K.Xf(s, p=p, ex=ex, ey=ey)
        bands(g, a, b)
        if p != (0, HY):
            I.windows(g, a + 0.5, b - 0.5, round((b - a) / 4), 2.7, 0.8, 0.8, pane=DARK)
    mx, my = (CX0 + CX1) / 2, (CY0 + CY1) / 2
    for p, ex, ey, w in (((mx, CY0), (1, 0), (0, 1), 5.0), ((mx, CY1), (-1, 0), (0, -1), 5.0), ((CX0, my), (0, -1), (1, 0), 4.5), ((CX1, my), (0, 1), (-1, 0), 4.5)):
        bands(K.Xf(s, p=p, ex=ex, ey=ey), -w + 0.15, w - 0.15, 2.9, shutter=None)
    g = K.Xf(s, p=(CX0, my), ex=(0, -1), ey=(1, 0))         # doors and the stairs to the flats
    g.box(-3.6, -2.5, -0.05, 0.05, 0.02, 2.3, DARK, faces='xXYZ')
    for k in range(9):
        g.box(-1.6 + 0.42 * k, -1.6 + 0.42 * (k + 1) + 0.01, -0.02, 1.15, -0.2, 0.25 * (k + 1), BRICK, mats={'Z': STONE})
    g.box(2.17, 4.2, -0.02, 1.14, -0.2, 2.26, BRICK, mats={'Z': STONE})
    g.box(2.7, 3.7, -0.05, 0.05, 2.27, 4.4, DARK, faces='xXYZ')
    return s


def build_L1():
    s = Sink()
    upper(s)
    s.box(-HX, HX, CY1, HY, -1.0, F2, BRICK)
    s.box(-HX + 0.01, HX - 0.01, -HY, CY1 + 0.02, -1.0, F2, BRICK)
    for p, ex, ey, L in (((0, HY), (1, 0), (0, 1), HX), ((0, -HY), (-1, 0), (0, -1), HX), ((HX, 0), (0, -1), (1, 0), HY), ((-HX, 0), (0, 1), (-1, 0), HY)):
        f = K.Xf(s, p=p, ex=ex, ey=ey)
        for z in FLOORS + (0.4,):
            n = 5 if L == HX else 3
            for i in range(n):
                x = -L + 2 * L * (i + 0.5) / n
                f.box(x - 1.0, x + 1.0, -0.05, 0.05, z + 0.95, z + 2.4, DARK, faces='xXYZ')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 900})
