"""lm-0168 Isis et Serapis: the terraced sanctuary on the south slope of the Oppian that gave Region III its name.

    blender --background --factory-startup --python models/lm-0168_isis_et_serapis_build.py

Builds lm-0168_isis_et_serapis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the upper court at the level of the ground under its paving (Z = 0). +Y is the front, to the south over the valley; the ground before it lies 3.5 m lower.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import importlib
import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as H
from lm_common import Sink, Turned, wall
A = importlib.import_module('lm-0142_iseum_et_serapeum_build')         # sphinxes and obelisks

NAME = 'lm-0168_isis_et_serapis'
HX, YB, YF = 23.0, -26.0, 14.0                              # the court: half width, back, edge of the terrace
LOW = -3.5                                                  # the ground at the foot of the stairs
DEEP, COL, D = 5.0, 5.2, 0.6                                # halls on three sides
STAIR = 4.6                                                 # half width of the stairs
WHITE, RED, TILE, WALL, BRICK, WATER = 'marble', 'granite_red', 'tile', 'stucco_white', 'brick', 'water'
CY, HY = (YB + YF - 1.2) / 2, (YF - 1.2 - YB) / 2
BEAM = 0.3 + COL


def terrace(s, fine=True):
    s.box(-HX, HX, YB, YF - 0.75, -4.6, 0.06, BRICK, mats={'Z': WHITE})
    wall(s, -HX - 0.02, HX + 0.02, LOW - 3.0, -0.35, [(e * x - 1.9, e * x + 1.9, -2.5, True) for e in (-1, 1) for x in (9.2, 14.2, 19.2)] if fine else [], YF - 1.4, YF, BRICK)
    s.box(-HX - 0.2, HX + 0.2, YF - 1.45, YF + 0.2, -0.38, 0.02, WHITE)
    if not fine:
        s.box(-STAIR, STAIR, YF - 0.2, YF + 2.6, LOW - 1.0, -1.8, WHITE)
        return
    for e in (-1, 1):                                       # niches with running water under the terrace
        for x in (9.2, 14.2, 19.2):
            s.box(e * x - 1.95, e * x + 1.95, YF - 2.0, YF - 1.35, LOW - 1.0, -0.6, WALL)
            s.box(e * x - 1.85, e * x + 1.85, YF - 1.42, YF + 1.1, LOW - 0.6, LOW + 0.42, WHITE)
            s.box(e * x - 1.6, e * x + 1.6, YF - 1.2, YF + 0.85, LOW + 0.3, LOW + 0.47, WATER)
            cella.box(s, e * x - 0.12, e * x + 0.12, YF - 1.4, YF - 0.95, LOW + 1.25, LOW + 1.5, RED)
        a, b = sorted((e * (STAIR + 0.05), e * (STAIR + 0.95)))
        s.box(a, b, YF - 0.05, YF + 5.0, LOW - 1.0, 0.3, WHITE)
        c = e * (STAIR + 0.5)
        s.box(c - 0.36, c + 0.36, YF + 3.9, YF + 4.7, 0.28, 0.9, WHITE)
        cella.drum(s, c, YF + 4.3, 0.2, 0.42, 0.88, 1.6, RED, 8)
        for y0, y1, x0, x1 in ((YF - 0.4, YF - 0.15, STAIR + 0.9, HX - 0.2),):    # the parapet
            p, q = sorted((e * x0, e * x1))
            s.box(p, q, y0, y1, 0.0, 1.0, WHITE)
    Q.flight(s, 0, YF + 0.2, 0, STAIR, LOW, 0.02, WHITE, low=LOW - 1.0)


def halls(s, fine=True):
    sides = (0, 2, 3)
    Q.frame(s, HX - 0.02, HY, DEEP + 0.4, -0.6, 0.3, WHITE, cy=CY, sides=sides)
    Q.frame(s, HX - 0.05, HY - 0.03, 0.7, 0.25, BEAM + 0.8, WALL, cy=CY, sides=sides)
    k = DEEP - 0.35
    Q.frame(s, HX - k + 0.32, HY - k + 0.32, 0.64, BEAM - 0.02, BEAM + 0.7, WHITE, cy=CY, sides=sides)
    Q.shed(s, (HX - k - 0.55, HY - k - 0.55, BEAM + 0.85), (HX + 0.3, HY + 0.3, BEAM + 2.3), 0.22, TILE, WALL, WHITE, cy=CY, sides=sides)
    if fine:
        for x, y, i in Q.along(HX - k, HY - k, 3.3, cy=CY, sides=sides):
            if y < YF - 2.0:
                Q.small_column(s, x, y, 0.28, D, COL, RED if i == 3 else WHITE, WHITE)


def build_L0():
    s = Sink(off=(0.0, -6.0))                                # the middle of the court comes to the origin
    terrace(s)
    halls(s)
    y0 = CY - HY + DEEP + 1.6                               # the temple stands free before the back hall
    H.prostyle(s, 6.4, y0, y0 + 15.0, 1.5, 4, 0.86, 7.6, deep=2, stair=3.4, shaft=RED, wall=WALL, base=WHITE, roof=TILE, gilt=RED, ceiling=WALL)
    for e in (-1, 1):
        x = e * 5.2
        for i in range(2):                                  # sphinxes along the way to the temple
            A.sphinx(Turned(s, e * 4.1, 3.4 + 4.6 * i, -90 * e), RED)
        s.box(x - 0.8, x + 0.8, -0.9, 0.7, -0.1, 0.3, WHITE)                                         # two obelisks before its steps
        s.box(x - 0.5, x + 0.5, -0.6, 0.4, 0.28, 1.3, WHITE)
        P = lambda q, z: [(x - q, -0.1 - q, z), (x + q, -0.1 - q, z), (x + q, -0.1 + q, z), (x - q, -0.1 + q, z)]
        a, b, tip = P(0.34, 1.25), P(0.23, 5.4), (x, -0.1, 5.85)
        for i, look in enumerate(((0, -1, 0.05), (1, 0, 0.05), (0, 1, 0.05), (-1, 0, 0.05))):
            j = (i + 1) % 4
            s.poly([a[i], a[j], b[j], b[i]], look, RED)
            s.poly([b[i], b[j], tip], (look[0], look[1], 0.6), WHITE)
        s.poly(a, (0, 0, -1), RED)
        c = e * 11.8                                        # long basins, as for the water of the Nile
        for p, q, u, v in ((c - 1.3, c - 1.0, -12.0, 9.0), (c + 1.0, c + 1.3, -12.0, 9.0), (c - 1.02, c + 1.02, -12.0, -11.7), (c - 1.02, c + 1.02, 8.7, 9.0)):
            s.box(p, q, u, v, -0.2, 0.42, WHITE)
        s.box(c - 1.05, c + 1.05, -11.75, 8.75, -0.2, 0.26, WATER)
    H.altar(s, 0, 3.6, 1.6, 1.2, 1.35, WHITE, step=WHITE)
    return s


def build_L1():
    s = Sink(off=(0.0, -6.0))                                # the middle of the court comes to the origin
    terrace(s, False)
    halls(s, False)
    y0 = CY - HY + DEEP + 1.6
    H.prostyle(s, 6.4, y0, y0 + 15.0, 1.5, 4, 0.86, 7.6, deep=2, shaft=RED, wall=WALL, base=WHITE, roof=TILE, fine=False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1000})
