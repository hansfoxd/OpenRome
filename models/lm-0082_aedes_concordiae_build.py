"""lm-0082 Aedes Concordiae (Temple of Concord): Tiberius's rebuilding (7 BC to AD 10) of the Opimian temple below the Tabularium at
the west end of the Forum, an unusual plan with a cella 45 m wide and only 24 m deep and a wide porch, entered by a steep stair on
the long side.

    blender --background --factory-startup --python models/lm-0082_aedes_concordiae_build.py

Builds lm-0082_aedes_concordiae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and frontal stair) on the pad level (Z = 0). +Y is the front, facing the Forum (heading 118).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_figures as G
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0082_aedes_concordiae'
PX, YF, YB, PTOP = 24.0, 0.0, -40.0, 6.0          # podium 48 by 40 m, 6 m high (est)
STAIR, STEPS, TREAD = 8.0, 20, 0.38               # steep frontal stair 16 m wide, risers 0.30
DESCENT = (0.6, 0.6, 0.6, 1.0)                        # two steps down from the stair foot to the Forum side (drop, front landing, mid landing)
NF, NS, CX = 10, 3, 22.0                          # ten columns across the porch, two more each flank
T_YCF, T_YCB = -2.8, -11.5
T_D, T_H = 1.45, 14.0                              # as the Temple of Vespasian beside it (15.2 m); est
T_CELLA = (22.5, -38.0, -14.0)                    # 45 m wide, 24 m deep
T_RISE = 4.0
Y_REAR = -39.4
NEAR, FAR, Y_GODS = STAIR + 8.0, STAIR + 14.0, YF + 4.2     # the statues before the podium
BASE_H, GOD = 1.9, 1.45                                     # their bases; 2.6 m tall
YC = (YB + (YF + 0.4 + TREAD * STEPS + 3.0)) / 2


def build_L0():
    s = Sink(off=(0, YC))
    F.temple(s, PX, YF, YB, PTOP, NF, NS, CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.3, 1.0, 1.2), door=(4.4, 8.8), base_mat='travertine', y_rear=Y_REAR,
             descent=DESCENT, riser_mat='travertine', cheek=1.2)
    # four gods in bronze on marble bases along the front, clear of the podium and the stair: Hercules and Mercury beside the stair
    # (Wikipedia), Minerva and Ceres, whose statues stood in the temple, further out (their places est)
    for x, god in ((-FAR, G.minerva), (-NEAR, G.hercules), (NEAR, G.mercury), (FAR, G.ceres)):
        at = C.Turned(s, x, Y_GODS)
        G.pedestal(at, 0.8, 0.8, 0.0, BASE_H, 'marble')
        god(at, BASE_H - 0.02, GOD, 'bronze')
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=3.5, y_rear=Y_REAR, descent=DESCENT[:3], tread=TREAD, steps=STEPS)
    for x in (-FAR, -NEAR, NEAR, FAR):
        s.box(x - 0.95, x + 0.95, Y_GODS - 0.95, Y_GODS + 0.95, -1.2, BASE_H, 'marble')
        s.box(x - 0.4, x + 0.4, Y_GODS - 0.25, Y_GODS + 0.25, BASE_H - 0.05, BASE_H + 2.5, 'bronze')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
