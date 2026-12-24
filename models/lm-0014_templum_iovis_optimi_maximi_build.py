"""lm-0014 Templum Iovis Optimi Maximi (Temple of Jupiter Best and Greatest, Domitian's rebuild of AD 82).

    blender --background --factory-startup --python models/lm-0014_templum_iovis_optimi_maximi_build.py

Builds lm-0014_templum_iovis_optimi_maximi_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and the front stair) on the Capitoline ground (Z = 0). +Y is the front,
towards the south-east and the Forum (heading 145); +X is to the right of the front.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, column

NAME = 'lm-0014_templum_iovis_optimi_maximi'
PX, YF, YB, PTOP = 27.0, 0.0, -62.0, 4.5      # podium 54 by 62 m (est: sources give 50 to 60 m by 60 m), 4.5 high (est)
STAIR, STEPS, TREAD = 8.0, 18, 0.38
T_CX, T_YCF, PITCH = 22.5, -3.0, 7.8          # hexastyle front on 9 m bays (Tuscan plan), flank columns every 7.8 m
NS = 8                                        # flank columns per side, corners counted
T_YCB = T_YCF - (NS - 1) * PITCH              # -57.6
T_D, T_H = 1.7, 17.0                          # Pentelic Corinthian, 10 diameters (est)
CELLA_Y1 = T_YCF - 2 * PITCH - 3.0            # front wall of the three cellae, behind the third row of columns
T_CELLA = (20.4, -60.8, CELLA_Y1)
T_RISE = 6.5
ENT = (2.0, 1.5, 2.0)
Y_REAR = -61.2
YC = (YB + (YF + 0.4 + TREAD * STEPS)) / 2


def build_L0():
    s = Sink(off=(0, YC))
    F.temple(s, PX, YF, YB, PTOP, 6, NS, T_CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=ENT, door=(4.0, 9.5), base_mat='tufa', y_rear=Y_REAR, roof_mat='bronze_gilt', cellas=3)   # Minerva, Jupiter, Juno
    xs = [-T_CX + i * 2 * T_CX / 5 for i in range(6)]
    z_arch = PTOP + T_H
    for k in (1, 2):                                          # the second and third rows of the porch
        y = T_YCF - k * PITCH
        for x in xs[1:-1]:
            column(s, x, y, PTOP, T_D, T_H)
        s.gbox(-T_CX, T_CX, y - 0.95, y + 0.95, z_arch - 0.05, z_arch + ENT[0], 'marble')
    return s


def build_L1():
    s = Sink(off=(0, YC))
    F.temple_l1(s, PX, YF, YB, PTOP, T_CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=5.5, y_rear=Y_REAR, roof_mat='bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
