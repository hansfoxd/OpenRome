"""lm-0035 Columna Marci Aurelii: the column of Marcus Aurelius in the northern Campus Martius, a marble shaft of 29.6 m
(a hundred Roman feet) on a pedestal and a stepped platform, a bronze figure of the emperor on top, as in AD 211
(the column was finished in AD 193).

    blender --background --factory-startup --python models/lm-0035_columna_marci_aurelii_build.py

Builds lm-0035_columna_marci_aurelii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the axis of the column on the ground (Z = 0). +Y is the front, with the stair and the door (towards the Via Flaminia).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
from lm_common import Sink

NAME = 'lm-0035_columna_marci_aurelii'
Z_P1, Z_P2 = 1.5, 3.0          # the two steps of the 3 m platform
Z_PED = 10.1                   # top of the pedestal: 10.1 m with the platform (Wikipedia)
Z_BASE = 11.0                  # top of the base moulding
Z_TOP = 39.7                   # top of the abacus: 29.6 m of column above the pedestal
Z_NECK = 38.6                  # top of the shaft
STAIRS, RISE, TREAD, SW = 10, 0.3, 0.35, 2.2


def build_L0():
    s = Sink()
    s.gbox(-7.0, 7.0, -7.0, 7.0, -1.5, 0.0, 'travertine')                              # footing, top at the ground
    s.gbox(-6.5, 6.5, -6.5, 6.5, -0.1, Z_P1, 'travertine')                             # lower step of the platform
    s.step(-5.0, 5.0, -5.0, 5.0, Z_P1 - 0.1, Z_P2, 'travertine')                       # upper step
    for k in range(1, STAIRS + 1):                                                     # stair on the front (+Y) side, up to the upper step
        w = SW + 0.011 * k
        s.step(-w, w, 5.0 - 0.3 - 0.01 * k, 5.0 + TREAD * (STAIRS + 1 - k) + 1.5 * (k <= 5), 0.0, RISE * k, 'travertine')
    s.gbox(-3.8, 3.8, -3.8, 3.8, Z_P2 - 0.1, Z_P2 + 0.5, 'marble')                     # pedestal base moulding
    s.gbox(-3.5, 3.5, -3.5, 3.5, Z_P2 + 0.4, Z_PED - 0.5, 'marble')                    # pedestal block 7 m square
    s.gbox(-3.8, 3.8, -3.8, 3.8, Z_PED - 0.6, Z_PED, 'marble')                         # cornice
    s.gbox(-0.7, 0.7, 3.5 - 0.1, 3.5 + 0.1, Z_P2 + 0.4, Z_P2 + 2.9, 'bronze')          # door to the stair, on the front
    prof = [(0, Z_PED - 0.1), (2.5, Z_PED - 0.1), (2.5, 10.7), (2.15, 10.7), (2.15, Z_BASE), (1.85, Z_BASE),
            (1.65, Z_NECK - 0.4), (2.1, Z_NECK - 0.4), (2.1, Z_NECK + 0.1), (0, Z_NECK + 0.1)]
    mats = ['marble'] * 9
    K.revolve(s, prof, mats, sides=10)                                                 # base, shaft and echinus in one turned solid
    s.gbox(-2.5, 2.5, -2.5, 2.5, Z_NECK + 0.0, Z_TOP, 'marble')                        # abacus
    s.gbox(-1.2, 1.2, -1.2, 1.2, Z_TOP - 0.1, Z_TOP + 0.8, 'marble')                   # plinth of the statue
    K.revolve(s, [(0, Z_TOP + 0.7), (0.65, Z_TOP + 0.7), (0.5, Z_TOP + 2.0), (0.6, Z_TOP + 2.9), (0.3, Z_TOP + 3.5), (0, Z_TOP + 3.7)], 'bronze', sides=10)
    return s


def build_L1():
    s = Sink()
    s.gbox(-7.0, 7.0, -7.0, 7.0, -1.5, 0.0, 'travertine')
    s.gbox(-6.5, 6.5, -6.5, 6.5, -0.1, Z_P2, 'travertine')
    s.gbox(-3.8, 3.8, -3.8, 3.8, Z_P2 - 0.1, Z_PED, 'marble')
    K.revolve(s, [(0, Z_PED - 0.1), (1.9, Z_PED - 0.1), (1.7, Z_NECK), (2.1, Z_NECK), (2.1, Z_TOP), (0, Z_TOP)], 'marble', sides=8)
    s.gbox(-0.7, 0.7, -0.7, 0.7, Z_TOP - 0.1, Z_TOP + 3.7, 'bronze')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
