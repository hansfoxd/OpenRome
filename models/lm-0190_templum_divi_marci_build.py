"""lm-0190 Templum Divi Marci: the temple of the deified Marcus Aurelius, west of his column.

    blender --background --factory-startup --python models/lm-0190_templum_divi_marci_build.py

Builds lm-0190_templum_divi_marci_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on the ground (Z = 0). +Y is the front, to the east and the column.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_forum_common as F
import lm_shrine_common as H
import lm_precinct_common as W
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0190_templum_divi_marci'
HX, HY, DEPTH = 37.0, 42.0, 6.2                             # the precinct, open to the east
PX, YF, YB, PTOP = 12.8, 9.0, -31.0, 3.9
CX, YCF, YCB, YR = 11.3, 7.5, -26.5, -30.2
D, HC, RISE = 1.3, 12.6, 4.4
SIDES = (0, 2, 3)


def pavilion(s, x, y, a, h, fine=True):
    """The end of the walk: four pillars under a roof of its own."""
    if fine:
        for e in (-1, 1):
            for f in (-1, 1):
                p, q = x + e * (a - 0.65), y + f * (a - 0.65)
                cella.box(s, p - 0.65, p + 0.65, q - 0.65, q + 0.65, -0.6, h + 0.03, 'travertine')
                cella.box(s, p - 0.78, p + 0.78, q - 0.78, q + 0.78, h - 0.5, h - 0.02, 'marble')
    else:
        cella.box(s, x - a, x + a, y - a, y + a, 0, h, 'travertine')
    Q.frame(s, a + 0.02, a + 0.02, 1.35, h, h + 1.3, 'marble', cx=x, cy=y)
    b = a + 0.6
    s.prism([(x - b, h + 1.28), (x + b, h + 1.28), (x, h + 3.3)], y - b, y + b, ['timber', 'tile', 'tile'], 'marble', axis='y')


def build_L0():
    s = Sink()
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, 'travertine')
    W.walk(s, HX, HY, DEPTH, 0.75, 6.0, 4.1, 8.6, wall='travertine', shaft='marble_giallo', trim='marble', sides=SIDES)
    for e in (-1, 1):
        pavilion(s, e * (HX - 3.4), HY - 3.4, 3.9, 8.4)
    F.temple(s, PX, YF, YB, PTOP, 8, 11, CX, YCF, YCB, D, HC, (7.4, -29.6, -1.5), stair=PX - 1.2, steps=13, tread=0.34, rise=RISE, ent=(1.3, 1.0, 1.2),
             door=(3.2, 7.4), base_mat='travertine', y_rear=YR, cheek=1.0)
    z = PTOP + HC + 3.5
    t = Turned(s, 0, YCF + 1.8, 0)                          # the gable: the eagle that carries the emperor up, the gods beside it
    R.eagle(t, 0, z + 1.0, 4.0, 'bronze_gilt')
    R.person(t, 0, z + 2.0, 1.5, 'marble', 'toga', y=0.25)
    for x, h, kind, turn in ((3.2, 2.0, 'genius', -1), (-3.2, 2.0, 'dress', 1), (5.0, 1.6, 'soldier', -1), (-5.0, 1.6, 'toga', 1)):
        R.person(t, x, z + 0.1, h, 'marble', kind, turn)
    H.altar(s, 0, 24.0, 3.4, 1.8, 1.4, 'marble')
    for e in (-1, 1):                                       # captured arms from the wars on the Danube
        cella.box(s, e * 17 - 0.9, e * 17 + 0.9, 23.1, 24.9, -0.3, 1.5, 'marble')
        u = Turned(s, e * 17, 24.0, 0)
        R.trophy(u, 0, 1.48, 3.0, 'marble', 'bronze_gilt', y=0.0)
    return s


def build_L1():
    s = Sink()
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, 'travertine')
    W.walk(s, HX, HY, DEPTH, 0.75, 6.0, 4.1, 8.6, wall='travertine', shaft='marble_giallo', trim='marble', sides=SIDES, fine=False)
    for e in (-1, 1):
        pavilion(s, e * (HX - 3.4), HY - 3.4, 3.9, 8.4, False)
    F.temple_l1(s, PX, YF, YB, PTOP, CX, YCF, YCB, HC, RISE, stair=PX - 1.2, ent=3.5, y_rear=YR)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 22000, NAME + '_L1': 1100})
