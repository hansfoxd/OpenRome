"""lm-0191 Aedes Iunonis Reginae: the temple of Queen Juno on the Aventine, home of the image from Veii.

    blender --background --factory-startup --python models/lm-0191_aedes_iunonis_reginae_build.py

Builds lm-0191_aedes_iunonis_reginae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on the ground (Z = 0). +Y is the front, to the north-east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_shrine_common as H
from lm_common import Sink

NAME = 'lm-0191_aedes_iunonis_reginae'
HX, YB, YF, TOP = 9.4, -21.0, 6.5, 2.7


def build_L0():
    s = Sink()
    s.box(-12.4, 12.4, -22.6, 22.0, -1.0, 0.0, 'travertine')
    H.prostyle(s, HX, YB, YF, TOP, 6, 0.95, 8.8, deep=2, base='tufa', wall='marble', image='timber', rise=3.9, foot=2.0)
    for e in (-1, 1):                                       # the two figures of cypress wood carried here in 207 BC
        cella.box(s, e * 5.2 - 0.55, e * 5.2 + 0.55, -18.2, -17.1, TOP, TOP + 1.0, 'marble')
        cella.figure(s, e * 5.2, -17.65, TOP + 0.98, 2.3, 'timber')
    H.altar(s, 0, 16.2, 2.6, 1.5, 1.3, 'marble')
    return s


def build_L1():
    s = Sink()
    s.box(-12.4, 12.4, -22.6, 22.0, -1.0, 0.0, 'travertine')
    H.prostyle(s, HX, YB, YF, TOP, 6, 0.95, 8.8, deep=2, base='tufa', wall='marble', rise=3.9, foot=2.0, fine=False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 500})
