"""lm-0083 Templum Vespasiani et Titi (Temple of Vespasian and Titus): a Corinthian hexastyle prostyle temple on a podium beside the
Temple of Saturn at the west end of the Forum, begun by Titus, finished by Domitian (about 87) and restored by Septimius Severus
and Caracalla about 200 to 205.

    blender --background --factory-startup --python models/lm-0083_templum_vespasiani_build.py

Builds lm-0083_templum_vespasiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and frontal stair) on the Forum ground (Z = 0). +Y is the front (heading 118).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0083_templum_vespasiani'
PX, YF, YB, PTOP = 11.0, 0.0, -26.0, 5.0          # podium 22 by 26 m, 5 m high (est): 33 m with the stair, which is the whole length between the Tabularium and the Clivus
STAIR, STEPS, TREAD = 4.2, 20, 0.34
CX, T_YCF, T_YCB = 8.2, -2.6, -9.6                # six columns across, three deep each side
T_D, T_H = 1.5, 15.2                              # the three standing columns are 15.2 m high
T_CELLA = (9.0, -25.0, -11.0)
T_RISE = 3.2
Y_REAR = -25.6
YC = (YB + (YF + 0.4 + TREAD * STEPS)) / 2


def build_L0():
    s = Sink(off=(0, YC))
    F.temple(s, PX, YF, YB, PTOP, 6, 3, CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.4, 1.2, 1.3), door=(3.4, 7.5), base_mat='tufa', y_rear=Y_REAR)
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=3.9, y_rear=Y_REAR)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
