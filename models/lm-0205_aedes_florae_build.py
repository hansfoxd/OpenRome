"""lm-0205 Aedes Florae: the temple of Flora on the slope of the Quirinal.

    blender --background --factory-startup --python models/lm-0205_aedes_florae_build.py

Builds lm-0205_aedes_florae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is the front, to the north.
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

NAME = 'lm-0205_aedes_florae'
HX, YB, YF = 11.0, -20.0, 20.0
BX, B0, B1, TOP = 5.8, -17.5, 1.5, 1.9
STONE, WHITE, TILE, GILT, WOOD, LEAF = 'travertine', 'marble', 'tile', 'bronze_gilt', 'timber', 'foliage'
C.kit_common.PALETTE.update({'foliage': 0x6f7448})


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, STONE, low=4.8, wall=STONE, h=1.5, front=1.5, gate=(1.5, 9.0))
    H.prostyle(s, BX, B0, B1, TOP, 4, 0.74, 6.6, deep=1, base=STONE, wall=WHITE, rise=2.7, foot=1.2, fine=fine)
    for e in (-1, 1):                                       # posts of the gate, open to the sky
        s.box(*sorted((e * 1.48, e * 2.2)), YF - 0.7, YF + 0.12, -4.0, 2.7, STONE)
        cella.drum(s, e * 1.84, YF - 0.29, 0.22, 0.42, 2.68, 3.3, WHITE, 8)
        cella.drum(s, e * 1.84, YF - 0.29, 0.45, 0.2, 3.28, 3.75, LEAF, 7)
    if fine:
        for e in (-1, 1):
            for y in (8.2, 14.6):
                W.bed(s, e * 6.6, y, 2.7, 2.5, STONE, LEAF, (WHITE, GILT, TILE) if (y > 10) == (e > 0) else (TILE, WHITE))
            for y in (-14.0, -8.5, -3.0):
                W.bed(s, e * 8.6, y, 1.1, 2.2, STONE, LEAF, (GILT, TILE, WHITE))
        H.altar(s, 0, 11.4, 1.6, 1.0, 1.1, WHITE)
        W.base(s, 0, 7.4, 0.5, 0.5, 1.0, WHITE)
        cella.figure(s, 0, 7.4, 0.98, 1.8, GILT)
    return s


def build_L0():
    return build(True)


def build_L1():
    return build(False)


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 500})
