"""lm-0018 Templum Magnae Matris (Temple of the Great Mother, Palatine).

    blender --background --factory-startup --python models/lm-0018_templum_magnae_matris_build.py

Builds lm-0018_templum_magnae_matris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and the full-width stair) on the ground (Z = 0). +Y is the front, the stair
side facing the Circus Maximus valley and the Aventine (heading 202.5, as its walls lie).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0018_templum_magnae_matris'
PX, YF, YB, PTOP = 8.55, 0.0, -33.2, 4.2      # podium 17.1 by 33.2 m (Wikipedia, Platner and Ashby), 4.2 high (est)
STAIR, STEPS, TREAD = 8.55, 14, 0.34          # a flight as wide as the front (17.1 m)
T_CX, T_YCF, T_YCB = 6.85, -1.8, -9.3         # hexastyle porch, pronaos two bays deep
T_D, T_H = 1.1, 10.0                          # Corinthian, 9 diameters (est)
T_CELLA = (6.4, -32.8, -10.6)
T_RISE = 2.7
Y_REAR = -32.5
YC = -14.02                                   # fixed: the origin stays where the record put it
DESCENT = (3.3, 3.0, 2.0)                      # forecourt landing 3 m, then 11 steps (0.30 x 0.38) with a 2 m landing half way down


def build_L0():
    s = Sink(off=(0, YC))
    F.temple(s, PX, YF, YB, PTOP, 6, 3, T_CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.0, 0.8, 1.0), door=(2.8, 5.6), base_mat='tufa', y_rear=Y_REAR, skirt=10.0, descent=DESCENT)
    steps, tread = F.climbable(PTOP, STEPS, TREAD)
    s.step(-STAIR - 0.1, STAIR + 0.1, YF - 0.3, YF + 0.45 + tread * steps, -10.0, -0.05, 'tufa')   # the body under the upper stair, down the slope
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, T_CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=2.8, y_rear=Y_REAR, skirt=10.0, descent=DESCENT)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
