"""lm-0202 Aedes Iunonis Lucinae: the temple of Juno of childbirth in its grove on the Cispian.

    blender --background --factory-startup --python models/lm-0202_aedes_iunonis_lucinae_build.py

Builds lm-0202_aedes_iunonis_lucinae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on the ground (Z = 0). +Y is the front with the gate, to the north-west.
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

NAME = 'lm-0202_aedes_iunonis_lucinae'
HX, YB, YF = 18.0, -24.0, 24.0
BX, B0, B1, TOP = 6.4, -19.0, 2.0, 2.0
TUFA, PLASTER, WHITE, TILE, GILT, WOOD = 'tufa', 'stucco_white', 'marble', 'tile', 'bronze_gilt', 'timber'


def gate(s):
    """Posts, beam and gable of the gate, and beside it the slab of Pedius on the wall that he had built."""
    for e in (-1, 1):
        s.box(*sorted((e * 1.3, e * 1.9)), YF - 0.7, YF + 0.2, -1.0, 2.9, TUFA)
    s.box(-2.1, 2.1, YF - 0.75, YF + 0.26, 2.88, 3.75, TUFA)
    s.prism([(-2.4, 3.72), (2.4, 3.72), (0, 4.9)], YF - 0.95, YF + 0.45, [WOOD, TILE, TILE], TUFA, axis='y')
    s.box(-5.6, -2.8, YF - 0.1, YF + 0.09, 0.9, 2.5, WHITE)


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, TUFA, low=1.6, wall=TUFA, h=3.2, front=3.2)
    gate(s)
    H.prostyle(s, BX, B0, B1, TOP, 4, 0.82, 7.2, deep=1, base=TUFA, wall=PLASTER, rise=3.0, foot=1.2, fine=fine)
    if fine:
        H.altar(s, 0, 11.0, 1.9, 1.2, 1.2, WHITE, step=TUFA)
        for i, (x, y) in enumerate(((-5.4, 9.5), (5.4, 9.5), (-5.4, 14.0), (5.4, 14.0))):      # gifts of the mothers
            W.base(s, x, y, 0.45, 0.45, 1.0, WHITE)
            cella.figure(s, x, y, 0.98, 1.35 + 0.1 * (i % 2), GILT if i % 3 else WHITE)
            cella.drum(s, x + 0.2, y + 0.24, 0.1, 0.13, 1.7, 2.05, GILT if i % 3 else WHITE, 6)
    return s


def build_L0():
    return build(True)


def build_L1():
    return build(False)


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 8000, NAME + '_L1': 400})
