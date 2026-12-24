"""lm-0184 Aedes Victoriae: the temple of Victory on the Palatine, beside the temple of the Great Mother.

    blender --background --factory-startup --python models/lm-0184_aedes_victoriae_build.py

Builds lm-0184_aedes_victoriae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the podium on the ground (Z = 0). +Y is the front, to the south-west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_forum_common as F
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0184_aedes_victoriae'
PX, YF, YB, PTOP = 9.65, 0.0, -33.3, 3.6                    # podium 19.3 by 33.3 m
STEPS, TREAD = 12, 0.34
CX, YCF, YCB = 8.35, -1.5, -30.9                            # six columns across, a row down each side, none behind
D, H, RISE = 1.1, 10.2, 3.2
CELLA = (5.6, -32.7, -9.2)
Y_REAR = -32.4
YC = -16.65


def victory(s, x, y, z, h, mat):
    """A winged Victory that alights, a wreath in her hand."""
    cella.figure(s, x, y, z, h, mat)
    k = h / 2.0
    for e in (-1, 1):
        a = [(x + e * 0.12 * k, y - 0.22 * k, z + 1.35 * k), (x + e * 0.95 * k, y - 0.4 * k, z + 2.05 * k), (x + e * 0.75 * k, y - 0.4 * k, z + 1.0 * k), (x + e * 0.3 * k, y - 0.25 * k, z + 0.7 * k)]
        s.poly(a, (0, 1, 0), mat)
        s.poly([(p, q - 0.05 * k, r) for p, q, r in a], (0, -1, 0), mat)


def build_L0():
    s = Sink(off=(0, YC))
    top = F.temple(s, PX, YF, YB, PTOP, 6, 9, CX, YCF, YCB, D, H, CELLA, stair=PX - 0.9, steps=STEPS, tread=TREAD, rise=RISE, ent=(1.0, 0.8, 1.0),
                   door=(2.6, 5.6), base_mat='tufa', y_rear=Y_REAR, skirt=3.0, image=None, cheek=0.8)
    z = PTOP + 0.06                                         # the goddess on her globe, trophies of old wars along the walls
    s.box(-1.3, 1.3, -31.4, -29.0, z - 0.1, z + 1.3, 'marble')
    cella.drum(s, 0, -30.2, 0.5, 0.5, z + 1.28, z + 1.9, 'bronze_gilt', 10)
    victory(s, 0, -30.2, z + 1.85, 3.4, 'bronze_gilt')
    for e in (-1, 1):
        for y in (-26.0, -21.5, -17.0, -12.5):
            t = Turned(s, e * 4.6, y, 90 * e)
            cella.box(t, -0.5, 0.5, -0.35, 0.35, z - 0.1, z + 0.8, 'marble')
            R.trophy(t, 0, z + 0.78, 2.3, 'marble', 'bronze_gilt', y=0.0)
    victory(s, 0, YCF - 0.2, top + 0.1, 2.4, 'bronze_gilt')
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, CX, YCF, YCB, H, RISE, stair=PX - 0.9, ent=2.8, y_rear=Y_REAR, skirt=3.0)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 14000, NAME + '_L1': 900})
