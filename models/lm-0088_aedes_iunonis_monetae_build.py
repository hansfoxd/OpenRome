"""lm-0088 Aedes Iunonis Monetae (the Temple of Juno Moneta on the Arx, the northern summit of the Capitoline): a hexastyle prostyle
temple on a podium, vowed in 345 BC and dedicated in 344 BC, with the Roman mint beside it.

    blender --background --factory-startup --python models/lm-0088_aedes_iunonis_monetae_build.py

Builds lm-0088_aedes_iunonis_monetae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and frontal stair) on the Arx summit (Z = 0). +Y is the front, facing the Forum
(heading 323, south-east).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0088_aedes_iunonis_monetae'
PX, YF, YB, PTOP = 10.0, 0.0, -26.0, 3.5          # podium 20 by 26 m, 3.5 m high (est)
STAIR, STEPS, TREAD = 4.0, 12, 0.34
CX, T_YCF, T_YCB = 7.4, -2.4, -8.0                # six columns across, two deep each side
T_D, T_H = 1.2, 10.5                              # Ionic-proportion columns (est)
T_CELLA = (7.8, -25.0, -9.0)
T_RISE = 3.0
Y_REAR = -25.6
YC = (YB + (YF + 0.4 + TREAD * STEPS)) / 2


def build_L0():
    s = Sink(off=(0, YC))
    F.temple(s, PX, YF, YB, PTOP, 6, 2, CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.3, 1.1, 1.2), door=(3.0, 6.5), base_mat='tufa', y_rear=Y_REAR, low=0)   # the stair ends on the level forecourt
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=3.6, y_rear=Y_REAR)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
