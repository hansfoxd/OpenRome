"""lm-0199 Equus Severi: the great bronze rider of Septimius Severus in the Forum.

    blender --background --factory-startup --python models/lm-0199_equus_severi_build.py

Builds lm-0199_equus_severi_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the base on the ground (Z = 0). +Y is the front, where the horse looks.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_figures as Fig
from lm_common import Sink

NAME = 'lm-0199_equus_severi'


def build_L0():
    s = Sink()
    Fig.pedestal(s, 1.25, 2.45, 0.0, 2.6, 'marble')
    Fig.rider(s, 2.58, 1.65, 'bronze')
    return s


def build_L1():
    s = Sink()
    s.box(-1.4, 1.4, -2.6, 2.6, -0.5, 2.6, 'marble')
    s.box(-0.5, 0.5, -1.6, 1.4, 4.0, 5.5, 'bronze')
    s.box(-0.35, 0.35, -0.4, 0.4, 5.4, 7.0, 'bronze')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 1200, NAME + '_L1': 60})
