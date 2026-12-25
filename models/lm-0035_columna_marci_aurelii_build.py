"""lm-0035 Columna Marci Aurelii: the column of Marcus Aurelius in the northern Campus Martius, a marble shaft of 29.6 m
(a hundred Roman feet) on a pedestal and a stepped platform, the Marcomannic wars wound round it in 21 turns
(scenes made up), a bronze figure of the emperor on top, as in AD 210
(the column was finished in AD 193).

    blender --background --factory-startup --python models/lm-0035_columna_marci_aurelii_build.py

Builds lm-0035_columna_marci_aurelii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the axis of the column on the ground (Z = 0). +Y is the front, with the stair and the door (towards the Via Flaminia).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_figures as G
import lm_ornament as O
import lm_relief as R
from lm_common import Sink, Turned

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
    face = 3.63                                                                        # just clear of the block, however much gbox grew it
    for deg in (0, 90, 180, 270):                                                      # the frieze round the pedestal
        t = Turned(s, 0, 0, deg)
        q = Turned(t, 0, face)
        for z in (6.55, 9.15):
            R.box(t, -3.72, 3.72, 3.4, 3.78, z, z + 0.18, 'marble')
        if deg:                                                                        # Victories who carry garlands
            for x in (-2.6, 0.0, 2.6):
                R.person(q, x, 6.75, 2.05, 'marble', 'dress', turn=1 if x <= 0 else -1)
                for e in (-1, 1):
                    for a, b in ((0.95, 0.55), (0.8, 0.2), (0.6, -0.1)):
                        O.limb(q, (x + e * 0.14, 0.02, 8.15), (x + e * a, 0.02, 8.1 + b), 0.12, 0.05, 'marble', 4)
            for x in (-1.3, 1.3):
                O.garland(q, x - 0.98, x + 0.98, 8.05, 0.62, 0.17, 'marble', y=0.06)
        else:                                                                          # the beaten Germans before the emperor
            for x, kind, m in ((-3.15, 'soldier', 1), (-0.5, 'toga', 1), (1.95, 'captive', -1), (2.65, 'captive', -1), (3.2, 'soldier', -1)):
                R.person(q, x, 6.74, 2.05, 'marble', kind, turn=m)
            for x in (0.35, 1.15):
                O.fighter(q, x, 6.74, 2.0, 'marble', -1, 'fall')
            R.horseman(q, -1.8, 6.74, 2.2, 'marble', 1, y=0.01)
        R.field(q, -2.7, -1.2, 4.05, 6.0, 'marble', w=0.12, d=0.07)
        R.field(q, 1.2, 2.7, 4.05, 6.0, 'marble', w=0.12, d=0.07)
    prof = [(0, Z_PED - 0.1), (2.35, Z_PED - 0.1), (2.55, 10.3), (2.55, 10.5), (2.2, 10.72), (1.98, 10.78), (1.85, Z_BASE),
            (1.65, Z_NECK - 0.6), (1.74, Z_NECK - 0.5), (1.74, Z_NECK - 0.36), (2.1, Z_NECK - 0.02), (2.1, Z_NECK + 0.1), (0, Z_NECK + 0.1)]
    K.revolve(s, prof, ['marble'] * 12, sides=20)                                      # base, shaft and echinus in one turned solid
    s.box(-2.45, 2.45, -2.45, 2.45, Z_PED - 0.05, Z_PED + 0.16, 'marble')
    for i in range(18):                                                                # leaves under the abacus
        a = 2 * math.pi * i / 18
        O.limb(s, (1.86 * math.cos(a), 1.86 * math.sin(a), Z_NECK - 0.24), (2.0 * math.cos(a), 2.0 * math.sin(a), Z_NECK + 0.06), 0.14, 0.19, 'marble', 5)
    coil = O.Coil(s, 0.0, 0.0, 1.85, 1.66, Z_BASE + 0.08, Z_NECK - 0.75, 21.0 - 1.0, start=math.pi / 2)
    coil.ledge(0.11, 0.12, 'marble', steps=16)
    O.story(s, coil, 'marble', 'bronze', ['marble', 'marble', 'painted_red', 'marble'], seed=11, near=3.0, tall=0.7, d=0.18)
    s.box(-2.2, 2.2, -2.2, 2.2, Z_NECK, Z_NECK + 0.42, 'marble')                       # abacus
    s.box(-2.5, 2.5, -2.5, 2.5, Z_NECK + 0.4, Z_TOP, 'marble')
    s.cyl(0, 0, 1.15, Z_TOP - 0.1, Z_TOP + 0.9, 'marble', sides=12)                    # plinth of the statue
    G.emperor(s, Z_TOP + 0.88, 2.0, 'bronze')
    return s


def build_L1():
    s = Sink()
    s.gbox(-7.0, 7.0, -7.0, 7.0, -1.5, 0.0, 'travertine')
    s.gbox(-6.5, 6.5, -6.5, 6.5, -0.1, Z_P2, 'travertine')
    s.gbox(-3.8, 3.8, -3.8, 3.8, Z_P2 - 0.1, Z_PED, 'marble')
    K.revolve(s, [(0, Z_PED - 0.1), (1.9, Z_PED - 0.1), (1.7, Z_NECK), (2.1, Z_NECK), (2.1, Z_TOP), (0, Z_TOP)], 'marble', sides=8)
    s.gbox(-0.6, 0.6, -0.45, 0.45, Z_TOP - 0.1, Z_TOP + 4.3, 'bronze')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 24000, NAME + '_L1': 1000})
