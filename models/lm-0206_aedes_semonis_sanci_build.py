"""lm-0206 Aedes Semonis Sanci Dii Fidii: the temple of the god of oaths, open to the sky.

    blender --background --factory-startup --python models/lm-0206_aedes_semonis_sanci_build.py

Builds lm-0206_aedes_semonis_sanci_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the site on the ground (Z = 0). +Y is the front, to the east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_precinct_common as W
import lm_shrine_common as H
from lm_common import Sink
import lm_relief as R

NAME = 'lm-0206_aedes_semonis_sanci'
HX, YB, YF = 7.8, -13.8, 13.8
BX, B0, B1, TOP = 6.8, -13.0, 9.0, 1.8
TUFA, PLASTER, TILE, BRONZE, WOOD, WHITE = 'tufa', 'stucco_white', 'tile', 'bronze', 'timber', 'marble'
W0, W1, WT = 6.3, 3.6, 0.6                                  # half width of the room, its door wall, thickness
ZC = TOP + 5.6


def hall(s, fine=True):
    """Four walls without a roof, so that oaths are sworn under the open sky."""
    y0 = B0 + 0.5
    for e in (-1, 1):
        a, b = sorted((e * W0, e * (W0 - WT)))
        s.box(a, b, y0, W1, TOP - 0.2, ZC, PLASTER)
        s.box(a - 0.14, b + 0.14, y0 - 0.14, W1 + 0.14, ZC - 0.02, ZC + 0.35, TUFA)
    s.box(-W0 + WT - 0.03, W0 - WT + 0.03, y0 + 0.01, y0 + WT, TOP - 0.2, ZC - 0.01, PLASTER)
    s.box(-W0 + WT + 0.1, W0 - WT - 0.1, y0 - 0.13, y0 + WT + 0.14, ZC - 0.03, ZC + 0.34, TUFA)
    C.wall(s, -W0 + WT - 0.03, W0 - WT + 0.03, TOP - 0.2, ZC - 0.01, [(-1.2, 1.2, TOP + 3.3, False)], W1 - WT, W1 - 0.01, PLASTER)
    s.box(-W0 + WT + 0.1, W0 - WT - 0.1, W1 - WT - 0.14, W1 + 0.13, ZC - 0.03, ZC + 0.34, TUFA)
    for e in (-1, 1):
        s.box(*sorted((e * 1.2, e * 1.6)), W1 - 0.05, W1 + 0.12, TOP - 0.1, TOP + 3.32, TUFA)
        if fine:
            s.box(*sorted((e * 1.05, e * 1.19)), W1 - WT - 1.15, W1 - WT + 0.05, TOP + 0.02, TOP + 3.25, BRONZE)
    s.box(-1.75, 1.75, W1 - 0.06, W1 + 0.2, TOP + 3.3, TOP + 3.75, TUFA)


def treasures(s):
    y = B0 + 0.5 + WT
    W.base(s, 0, y + 1.5, 0.75, 0.7, 1.4, WHITE, z=TOP)     # Sancus, a stiff old figure with a bird in his hand
    cella.drum(s, 0, y + 1.5, 0.34, 0.3, TOP + 1.38, TOP + 2.35, WHITE, 8)
    cella.drum(s, 0, y + 1.5, 0.3, 0.42, TOP + 2.33, TOP + 2.95, WHITE, 8)
    cella.drum(s, 0, y + 1.5, 0.15, 0.17, TOP + 2.93, TOP + 3.32, WHITE, 8)
    for e in (-1, 1):
        cella.box(s, *sorted((e * 0.36, e * 0.52)), y + 1.4, y + 1.95, TOP + 2.25, TOP + 2.42, WHITE)
        g = K.Xf(s, p=(0.0, y), ex=(-1.0, 0.0), ey=(0.0, 1.0))
        for i in range(2):                                  # wheels of bronze made from the goods of Vitruvius Vaccus
            x, z, r, n = e * (2.3 + 1.7 * i), TOP + 3.3, 0.62, 12
            g.prism([(x + r * math.cos(2 * math.pi * k / n), z + r * math.sin(2 * math.pi * k / n)) for k in range(n)], -0.05, 0.1, BRONZE, BRONZE, axis='y')
            g.prism([(x + 0.18 * math.cos(2 * math.pi * k / 8), z + 0.18 * math.sin(2 * math.pi * k / 8)) for k in range(8)], 0.05, 0.2, BRONZE, BRONZE, axis='y')
    g = K.Xf(s, p=(-W0 + WT, -3.2), ex=(0.0, -1.0), ey=(1.0, 0.0))                            # the ox hide with the treaty of Gabii, on a shield of wood
    R.shield(g, 0, TOP + 2.7, 1.7, 2.3, WOOD, PLASTER, y=0.02)
    W.base(s, W0 - WT - 1.0, -3.2, 0.5, 0.5, 1.0, WHITE, z=TOP)                               # Tanaquil with distaff and spindle
    cella.figure(s, W0 - WT - 1.0, -3.2, TOP + 0.98, 1.75, BRONZE)
    cella.drum(s, W0 - WT - 1.42, -2.85, 0.035, 0.035, TOP + 1.7, TOP + 2.9, WOOD, 5)
    cella.drum(s, W0 - WT - 1.42, -2.85, 0.1, 0.05, TOP + 2.5, TOP + 2.95, PLASTER, 6)
    H.altar(s, 0, -4.6, 1.2, 0.9, 1.1, WHITE, step=TUFA, z=TOP)


def porch(s):
    p = 2 * 5.6 / 3
    for i in range(4):
        H._column(s, -5.6 + p * i, B1 - 0.9, TOP - 0.01, 0.78, 5.6, PLASTER, TUFA, 8)
    y0, y1 = W1 - 0.3, B1 - 0.45
    for e in (-1, 1):
        s.box(*sorted((e * 5.2, e * 6.0)), W1 + 0.13, y1, ZC - 0.01, ZC + 0.75, WOOD)
    s.box(-6.02, 6.02, y1 - 0.8, y1 + 0.02, ZC - 0.02, ZC + 0.77, WOOD)
    H._gable(s, 7.3, W1 - 0.45, B1 + 0.5, ZC + 0.72, 2.7, TILE, WOOD)
    H.raking(s, 7.3, B1 + 0.5, 1, ZC + 0.72, 2.7, 0.3, 0.22, TILE)


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, TUFA, low=2.6)
    s.box(-BX, BX, B0, B1, -1.2, TOP, TUFA)
    s.box(-BX - 0.14, BX + 0.14, B0 - 0.14, B1 + 0.14, TOP - 0.35, TOP - 0.01, TUFA)
    s.box(-W0 + 0.3, W0 - 0.3, B0 + 0.8, B1 - 0.06, TOP - 0.3, TOP + 0.015, WHITE)
    Q.flight(s, 0, B1 + 0.13, 0, 4.2, 0.0, TOP, TUFA)
    hall(s, fine)
    porch(s)
    if fine:
        treasures(s)
    return s


def build_L0():
    return build(True)


def build_L1():
    s = Sink()
    W.terrace(s, HX, YB, YF, TUFA, low=2.6)
    s.box(-BX, BX, B0, B1, -1.2, TOP, TUFA)
    hall(s, False)
    s.box(-6.02, 6.02, B1 - 1.3, B1 - 0.45, TOP, ZC + 0.75, WOOD)
    H._gable(s, 7.3, W1 - 0.45, B1 + 0.5, ZC + 0.72, 2.7, TILE, WOOD)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 5000, NAME + '_L1': 300})
