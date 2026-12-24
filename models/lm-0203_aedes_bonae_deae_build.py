"""lm-0203 Aedes Bonae Deae Subsaxanae: the walled sanctuary of the Good Goddess under the Aventine rock.

    blender --background --factory-startup --python models/lm-0203_aedes_bonae_deae_build.py

Builds lm-0203_aedes_bonae_deae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is the front with the gate, to the south-west.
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
from lm_relief import limb

NAME = 'lm-0203_aedes_bonae_deae'
HX, YB, YF = 18.0, -20.0, 20.0
BX, B0, B1, TOP = 5.0, -16.0, -3.6, 1.5
TUFA, WHITE, TILE, GILT, WOOD, LEAF = 'tufa', 'marble', 'tile', 'bronze_gilt', 'timber', 'foliage'
C.kit_common.PALETTE.update({'foliage': 0x6f7448})


def snake(s, x, y, z, r, turns=1.6, mat=GILT):
    """A snake in a coil with its head up."""
    n = int(turns * 8)
    P = lambda i: (x + r * (1 - 0.5 * i / n) * math.cos(math.pi * i / 4), y + r * (1 - 0.5 * i / n) * math.sin(math.pi * i / 4), z + 0.07 + 0.16 * i / n)
    for i in range(n):
        limb(s, P(i), P(i + 1), 0.055 + 0.02 * i / n, 0.055 + 0.02 * (i + 1) / n, mat, 5)
    a = P(n)
    limb(s, a, (a[0], a[1] + 0.1, a[2] + 0.42), 0.075, 0.06, mat, 5)
    limb(s, (a[0], a[1] + 0.06, a[2] + 0.4), (a[0], a[1] + 0.32, a[2] + 0.42), 0.09, 0.04, mat, 5)


def pharmacy(s, fine):
    """The lean-to of the herbs along the wall on the left: posts, a counter, shelves with jars, bunches hung to dry."""
    x0, x1, y0, y1 = HX - 4.6, HX - 0.45, -13.0, 13.0
    s.prism([(x0 - 0.5, 2.9), (x1, 3.9), (x1, 4.1), (x0 - 0.5, 3.12)], y0 - 0.4, y1 + 0.4, [WOOD, TUFA, TILE, WOOD], WOOD, axis='y')
    for i in range(8):
        y = y0 + (y1 - y0) * i / 7
        s.box(x0 - 0.12, x0 + 0.12, y - 0.12, y + 0.12, -0.2, 3.1, WOOD)
    if not fine:
        return
    for i in range(3):
        y = -8.8 + 8.8 * i
        s.box(x0 + 1.3, x0 + 1.9, y - 2.8, y + 2.8, -0.1, 0.95, TUFA, mats={'Z': WHITE})
        for k in (0.9, 1.6, 2.3):
            s.box(x1 - 0.5, x1 + 0.02, y - 3.2, y + 3.2, k, k + 0.07, WOOD)
            for j in range(7):
                cella.drum(s, x1 - 0.24, y - 2.8 + 0.93 * j + 0.1 * (k > 1), 0.1, 0.15, k + 0.06, k + 0.36 + 0.06 * (j % 3), TILE if j % 3 else WHITE, 6)
        for j in range(6):
            cella.drum(s, x0 + 0.05, y - 2.7 + 1.08 * j, 0.17, 0.04, 2.35, 2.92, LEAF, 5)


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, TUFA, low=3.2, wall=TUFA, h=4.2, front=4.2)
    H.prostyle(s, BX, B0, B1, TOP, 4, 0.62, 5.4, deep=1, base=TUFA, wall=WHITE, rise=2.3, foot=1.2, fine=fine)
    pharmacy(s, fine)
    if fine:
        s.box(-1.7, 1.7, YF - 0.02, YF + 0.14, 2.68, 3.2, WHITE)
        for i in range(3):                                  # herbs in beds; no myrtle
            for x in (-14.2, -9.6):
                W.bed(s, x, 13.6 - 4.6 * i, 1.8, 1.7, TUFA, LEAF, (WHITE, GILT, LEAF) if (i + (x < -12)) % 2 else (TILE, LEAF))
        H.altar(s, 0, 6.0, 1.8, 1.1, 1.15, WHITE, step=TUFA)
        Q.frame(s, 2.6, 2.6, 0.35, -0.2, 0.6, TUFA, cx=-10.8, cy=-10.5)                       # the pen of the tame snakes
        s.box(-13.1, -8.5, -12.8, -8.2, -0.2, 0.08, LEAF)
        for i, (x, y) in enumerate(((-11.8, -9.6), (-9.9, -11.4), (-10.2, -9.3), (-12.1, -11.8))):
            snake(s, x, y, 0.06, 0.5 + 0.08 * (i % 2), mat=TUFA if i % 2 else GILT)
        s.box(-11.3, -10.3, -10.9, -10.1, 0.0, 0.45, TUFA)
        W.base(s, 6.4, 3.4, 0.6, 0.6, 1.2, WHITE)           # the goddess with the horn of plenty and her snake
        cella.figure(s, 6.4, 3.4, 1.18, 1.9, WHITE)
        cella.drum(s, 6.12, 3.62, 0.06, 0.17, 2.0, 2.75, WHITE, 6)
    return s


def build_L0():
    return build(True)


def build_L1():
    return build(False)


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 14000, NAME + '_L1': 500})
