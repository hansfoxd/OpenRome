"""lm-0150 Horrea Lolliana: the warehouses of the Lollii on the river, two yards with a passage between them and a landing, as in AD 210.

    blender --background --factory-startup --python models/lm-0150_horrea_lolliana_build.py

Builds lm-0150_horrea_lolliana_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the block on the paving of the yards (Z = 0). +Y is the side on the river (west).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_court_common as Y
import lm_horrea_common as W
import lm_campus_common as K
from lm_common import Sink, wall

NAME = 'lm-0150_horrea_lolliana'
HX, HY, CY = 27.0, 44.0, -8.0                               # half sizes of one yard, its middle
CX = 30.5                                                   # the yards lie 7 apart
YF, YQ = CY + HY, 50.0                                      # front of the yards, edge of the landing
YARDS = ((-CX, ((1, 6), (3, 8), (2,))), (CX, ((2, 9), (0, 5), (4,))))


def landing(s, far=False):
    s.box(-CX - HX, CX + HX, YF - 0.1, YQ, -7.0, 0.0, W.STONE)
    s.box(-CX - HX - 0.02, CX + HX + 0.02, CY - HY - 0.02, YF - 0.05, -7.0, -0.98, W.NET)
    s.box(-CX - HX - 0.2, CX + HX + 0.2, YQ - 0.7, YQ + 0.2, -0.45, 0.12, W.STONE)
    if far:
        return
    for e in (-1, 1):                                       # two flights along the wall down to the water's edge
        n = 16
        for i in range(n):
            x0, x1 = sorted((e * (30.0 - 0.36 * i), e * (30.0 - 0.36 * (i + 1) - 0.02)))
            s.box(x0, x1, YQ + 0.15, YQ + 3.2, -7.0, -0.3 * (i + 1), W.STONE, faces='xXYZ')
        s.box(*sorted((e * 30.0, e * 33.5)), YQ + 0.15, YQ + 3.2, -7.0, 0.0, W.STONE)
    for x in (-52, -20, -8, 14, 44):                        # mooring stones and a crane
        s.box(x - 0.35, x + 0.35, YQ - 1.4, YQ - 0.8, 0.0, 1.0, W.STONE)
    for e in (-1, 1):
        s.prism([(YQ - 6.5, 0.0), (YQ - 6.1, 0.0), (YQ + 1.6, 7.6), (YQ + 1.3, 7.8)], 4.0 + e * 0.9 - 0.14, 4.0 + e * 0.9 + 0.14, W.WOOD, W.WOOD, axis='x')
    s.box(2.8, 5.2, YQ - 5.2, YQ - 4.8, 1.0, 1.35, W.WOOD)
    s.box(3.96, 4.04, YQ + 1.4, YQ + 1.48, 1.2, 7.6, W.DARK)
    s.box(3.5, 4.5, YQ + 0.95, YQ + 1.95, 0.3, 1.25, W.STONE)
    W.pile(s, -46, YF + 7, 7, 4)
    W.pile(s, 20, YF + 8, 6, 3)


def passage(s):
    """The lane between the yards, with a gate at either end."""
    b, h = CX - HX, 2.0
    s.box(-b, b, CY - HY - 0.5, YF, -1.0, 0.0, W.STONE)
    for y0, y1 in ((CY - HY, CY - HY + 0.9), (YF - 0.9, YF)):
        wall(s, -b - 0.05, b + 0.05, -1.0, 7.4, [(-h, h, 3.2, True)], y0, y1, W.BRICK)
        s.box(-b, b, y0 - 0.15, y1 + 0.15, 7.38, 7.75, W.STONE)
    for y in (CY - 22, CY, CY + 22):
        s.prism([(-b - 0.05, 4.6), (0, 6.0), (b + 0.05, 4.6), (b + 0.05, 6.8), (-b - 0.05, 6.8)], y - 0.45, y + 0.45, W.BRICK, W.BRICK, axis='y')


def build(far=False):
    s = Sink()
    for cx, opened in YARDS:
        W.yard(s, cx, CY, HX, HY, 7.0, 3.6, 10, 5, opened, pitch=3.8, piers=True, far=far)
    landing(s, far)
    if not far:
        passage(s)
        for x, y in ((-34, 5), (-28, -25), (33, -2), (26, -22)):
            W.pile(s, x, y)
        W.cart(s, -29, -8, 20)
        W.cart(s, 32, 12, 200)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(True)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 40000, NAME + '_L1': 1500})
