"""lm-0161 Milliarium Aureum: the Golden Milestone of Augustus at the head of the Forum.

    blender --background --factory-startup --python models/lm-0161_milliarium_aureum_build.py

Builds lm-0161_milliarium_aureum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the column on the ground (Z = 0). +Y is the side towards the Forum.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
from lm_common import Sink, Turned

NAME = 'lm-0161_milliarium_aureum'
STONE, WHITE, GOLD = 'travertine', 'marble', 'bronze_gilt'


def build_L0():
    s = Sink()
    K.revolve(s, [(0, -1.0), (1.75, -1.0), (1.75, 0.18), (1.55, 0.18), (1.55, 0.34), (0, 0.34)], STONE, sides=20)
    K.revolve(s, [(0, 0.3), (1.42, 0.3), (1.42, 0.42), (1.32, 0.5), (1.32, 1.12), (1.46, 1.2), (1.46, 1.32), (0, 1.32)], WHITE, sides=20)
    for i in range(20):                                     # the band of palmettes round the base
        t = Turned(s, 0, 0, 360 * (i + 0.5) / 20)
        t.poly([(-0.07, 1.322, 0.6), (0.07, 1.322, 0.6), (0.13, 1.322, 0.86), (0, 1.322, 1.04), (-0.13, 1.322, 0.86)], (0, 1, 0), GOLD)
    K.revolve(s, [(0, 1.3), (0.74, 1.3), (0.74, 1.42), (0.66, 1.5), (0.575, 1.58), (0.575, 4.62), (0.64, 4.7), (0.64, 4.84), (0, 4.98)], GOLD, sides=16)
    for z in (2.0, 2.35, 2.7, 3.05, 3.4, 3.75, 4.1):        # the lines of lettering, too worn to read
        K.revolve(s, [(0.5, z), (0.585, z), (0.585, z + 0.035), (0.5, z + 0.035)], WHITE, sides=16)
    return s


def build_L1():
    s = Sink()
    K.revolve(s, [(0, -1.0), (1.6, -1.0), (1.6, 0.34), (1.4, 0.34), (1.4, 1.32), (0, 1.32)], WHITE, sides=8)
    K.revolve(s, [(0, 1.3), (0.6, 1.3), (0.6, 4.9), (0, 4.9)], GOLD, sides=8)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 4000, NAME + '_L1': 300})
