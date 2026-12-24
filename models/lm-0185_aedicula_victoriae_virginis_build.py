"""lm-0185 Aedicula Victoriae Virginis: the small temple between those of Victory and the Great Mother.

    blender --background --factory-startup --python models/lm-0185_aedicula_victoriae_virginis_build.py

Builds lm-0185_aedicula_victoriae_virginis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the base on the ground (Z = 0). +Y is the front, to the south-west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_shrine_common as H
from lm_common import Sink

NAME = 'lm-0185_aedicula_victoriae_virginis'
HX, YB, YF, TOP = 4.1, -7.0, 7.0, 2.1                       # base of brick, 8.2 by 14


def build_L0():
    s = Sink()
    H.prostyle(s, HX, YB, YF, TOP, 4, 0.6, 5.6, deep=1, base='brick', wall='stucco_white', inner='stucco_white', foot=3.0)
    H.altar(s, 0, YF + 6.2, 1.3, 1.0, 1.1, 'marble', step='marble')
    return s


def build_L1():
    s = Sink()
    H.prostyle(s, HX, YB, YF, TOP, 4, 0.6, 5.6, deep=1, base='brick', wall='stucco_white', foot=3.0, fine=False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 700})
