"""lm-0003 Templum Saturni (Temple of Saturn, with the Aerarium in its podium).

    blender --background --factory-startup --python models/lm-0003_templum_saturni_build.py

Builds lm-0003_templum_saturni_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and front stair, 22.5 by 39 m) on the Forum ground (Z = 0). +Y is the front,
the stair side facing the Clivus Capitolinus and the Forum (heading 35, north-north-east on the plan); +X is the Vicus Iugarius side.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0003_templum_saturni'
PX, YF, YB, PTOP = 11.25, 0.0, -31.0, 5.5     # podium 22.5 by 31 m, 5.5 m high (est): 38.9 m with the stair, the length of the standing remains (OpenStreetMap outline)
STAIR, STEPS, TREAD = 5.6, 22, 0.34           # frontal stair 11.2 m wide
T_CX, T_YCF, T_YCB = 8.9, -3.4, -12.4         # hexastyle porch, three columns deep each side
T_D, T_H = 1.43, 10.8
T_CELLA = (7.8, -29.5, -14.0)
T_RISE = 3.0
Y_REAR = -30.3
YC = (YB + (YF + 0.4 + TREAD * STEPS)) / 2    # footprint centre: the stair front is 7.9 m beyond the podium


def build_L0():
    s = Sink(off=(0, YC))
    F.temple(s, PX, YF, YB, PTOP, 6, 3, T_CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.2, 1.0, 1.1), door=(3.4, 5.8), base_mat='travertine', y_rear=Y_REAR)
    s.gbox(-9.0, -6.7, YF + 0.0, YF + 0.12, 0.0, 3.0, 'bronze_gilt')       # the door of the Aerarium (the treasury) in the podium
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, T_CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=3.3, y_rear=Y_REAR)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
