"""lm-0204 Aedes Salutis: the temple of Welfare on the Quirinal, with the paintings of Fabius Pictor.

    blender --background --factory-startup --python models/lm-0204_aedes_salutis_build.py

Builds lm-0204_aedes_salutis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the site on the ground (Z = 0). +Y is the front, to the south-east and the Alta Semita.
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

NAME = 'lm-0204_aedes_salutis'
HX, YB, YF = 10.6, -14.3, 14.3
BX, B0, B1, TOP = 7.8, -13.2, 7.4, 2.1
STONE, WHITE, TILE, GILT, WOOD, RED = 'travertine', 'marble', 'tile', 'bronze_gilt', 'timber', 'painted_red'


def paintings(s):
    """The wars with the Samnites on both side walls of the room: one long band on each, red figures on white."""
    for e in (-1, 1):
        g = K.Xf(s, p=(e * 6.75, -7.2), ex=(0.0, -e * 1.0), ey=(-e * 1.0, 0.0))
        z = TOP + 2.0
        g.box(-4.3, 4.3, -0.1, 0.06, z - 0.12, z, RED, faces='xXYZz')
        g.box(-4.3, 4.3, -0.1, 0.06, z + 1.9, z + 2.02, RED, faces='xXYZz')
        for i in range(8):
            x = -3.7 + 1.05 * i
            if e > 0:
                R.person(g, x, z, 1.5, RED, 'soldier', 1 if i < 4 else -1, y=-0.02)
            elif i in (1, 5):
                R.horseman(g, x, z, 1.75, RED, 1, y=-0.02)
            elif i not in (2, 6):
                R.person(g, x, z, 1.45, RED, 'toga' if i in (0, 7) else 'captive', 1, y=-0.02)


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, STONE, low=1.6)
    H.prostyle(s, BX, B0, B1, TOP, 6, 0.74, 6.8, deep=1, base=STONE, wall=WHITE, rise=3.4, foot=1.2, fine=fine)
    if fine:
        paintings(s)
        H.altar(s, 0, 12.6, 1.8, 1.0, 1.15, WHITE)
        W.base(s, 4.4, -2.9, 0.5, 0.5, 1.1, WHITE, z=TOP)   # Cato, set up in the temple by the senate
        cella.figure(s, 4.4, -2.9, TOP + 1.08, 1.9, GILT)
    return s


def build_L0():
    return build(True)


def build_L1():
    return build(False)


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 400})
