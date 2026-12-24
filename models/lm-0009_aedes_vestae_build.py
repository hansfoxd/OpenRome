"""lm-0009 Aedes Vestae (Temple of Vesta as rebuilt by Julia Domna).

    blender --background --factory-startup --python models/lm-0009_aedes_vestae_build.py

Builds lm-0009_aedes_vestae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the round temple on the ground (Z = 0). +Y is the front, the side of the door and the stair
(east-south-east on the plan, heading 118).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as CE
from lm_common import Sink, column, ring

NAME = 'lm-0009_aedes_vestae'
R_POD = 7.5                    # podium 15 m across (Wikipedia)
Z_POD = 1.8                    # podium top (est)
R_CELLA = 4.9                  # cella 8.6 m clear plus 0.6 m walls (Wikipedia)
R_COL = 6.0                    # column axes (est; 6.19 m is the outer face of the architrave)
NCOL, COL_D, COL_H = 20, 0.7, 6.4
Z_C = Z_POD + COL_H            # 8.2 top of the columns
Z_ARCH, Z_FR, Z_CORN = Z_C + 0.8, Z_C + 1.5, Z_C + 2.3     # 9.0, 9.7, 10.5
Z_CELLA = 11.6                 # cella wall top
STEPS, RISE, TREAD, SW = 6, 0.3, 0.45, 1.8


def temple(s):
    s.cyl(0, 0, R_POD, -2.0, Z_POD, 'travertine', sides=32, bottom=True)
    s.cyl(0, 0, R_POD + 0.3, -2.0, 0.6, 'marble', sides=32, bottom=True)      # plinth
    for k in range(1, STEPS + 1):
        w = SW + 0.011 * k
        s.step(-w, w, R_POD - 0.7, R_POD + TREAD * (STEPS + 1 - k), 0.0, RISE * k, 'marble')
    # the cella, its bronze doors open: no statue stood in it (Ovid, Fasti 6), only the hearth with the fire
    CE.round_room(s, 0, 0, R_CELLA, Z_POD, Z_CELLA, (1.5, 3.6), t=0.6, ceiling='tile', image=None)
    CE.drum(s, 0, 0, 1.15, 1.15, Z_POD, Z_POD + 0.3, 'marble', 12)
    CE.drum(s, 0, 0, 0.75, 0.6, Z_POD + 0.28, Z_POD + 1.1, 'travertine', 12)
    CE.drum(s, 0, 0, 0.6, 0.85, Z_POD + 1.08, Z_POD + 1.35, 'bronze', 12)
    for i in range(NCOL):
        a = math.pi / 2 + math.pi / NCOL + 2 * math.pi * i / NCOL      # two columns flank the door (+Y), 9 degrees either side
        column(s, R_COL * math.cos(a), R_COL * math.sin(a), Z_POD, COL_D, COL_H)
    ring(s, R_CELLA - 0.2, 6.5, Z_C - 0.05, Z_ARCH, 'marble', sides=40)
    ring(s, R_CELLA - 0.2, 6.4, Z_ARCH - 0.05, Z_FR, 'marble', sides=40)
    ring(s, R_CELLA - 0.2, 7.0, Z_FR - 0.05, Z_CORN, 'marble', sides=40)
    # sloping ring roof over the peristyle, then the dome of the cella with its smoke opening
    s.lathe(0, 0, [(R_CELLA - 0.2, Z_CORN - 0.1), (7.1, Z_CORN - 0.1), (7.1, Z_CORN + 0.25), (R_CELLA - 0.2, Z_CELLA + 0.2)], 'tile', sides=32)
    rings = [(R_CELLA + 0.1, Z_CELLA - 0.1), (R_CELLA, Z_CELLA + 0.3)]
    rings += [(R_CELLA * math.cos(math.radians(a)), Z_CELLA + 0.3 + 3.2 * math.sin(math.radians(a))) for a in (15, 30, 45, 60, 75)]
    rings += [(0.45, Z_CELLA + 3.5), (0.45, Z_CELLA + 4.0)]
    s.lathe(0, 0, rings, 'tile', sides=16)
    s.cyl(0, 0, 0.5, Z_CELLA + 3.9, Z_CELLA + 4.3, 'bronze', sides=10, bottom=True)


def build_L0():
    s = Sink()
    temple(s)
    return s


def build_L1():
    s = Sink()
    s.cyl(0, 0, R_POD, -2.0, Z_POD, 'travertine', sides=16, bottom=True)
    s.cyl(0, 0, 6.6, Z_POD - 0.1, Z_CORN, 'marble', sides=16, bottom=True)
    s.lathe(0, 0, [(6.6, Z_CORN - 0.1), (7.1, Z_CORN - 0.1), (R_CELLA, Z_CELLA + 0.2), (R_CELLA, Z_CELLA + 0.3),
                   (3.5, Z_CELLA + 2.2), (0, Z_CELLA + 3.5)], 'tile', sides=12)
    s.gbox(-SW, SW, R_POD - 0.7, R_POD + 1.8, 0.0, 1.0, 'marble')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
