"""lm-0214 Horrea Vespasiani: the warehouses near the river under Palazzo Specchi, with the flats of Severan times on top.

    blender --background --factory-startup --python models/lm-0214_horrea_vespasiani_build.py

Builds lm-0214_horrea_vespasiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the block on the paving (Z = 0). +Y is the front with the gate, to the street (west).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
C.kit_common.PALETTE.setdefault('shadow', 0x2a2622)
import lm_campus_common as K
import lm_horrea_common as W
from lm_common import Sink

NAME = 'lm-0214_horrea_vespasiani'
W.DARK = 'shadow'                                           # doors that stand shut and windows are drawn by the game
W.NET = 'stucco_white'                                      # the stores were plastered when offices moved in
HX, HY, DEEP, WALK, UP = 17.0, 16.5, 6.6, 2.4, 3.9


def build(far):
    s = Sink()
    W.yard(s, 0, 0, HX, HY, DEEP, WALK, 3, 4, ((0, 2), (1,), (1, 2)), gate=3.6, front_n=1, pitch=3.0, piers=True, far=far, up=UP, face='stucco_white')
    if far:
        for e in (-1, 1):
            for L, D, ex, ey in ((HX, HY, (e, 0), (0, e)), (HY, HX, (0, -e), (e, 0))):
                f = K.Xf(s, p=(ey[0] * D, ey[1] * D), ex=ex, ey=ey)
                for z in (6.2, W.TOP0 + 1.0):
                    for i in range(5):
                        x = -L + 2 * L * (i + 0.5) / 5
                        f.box(x - 0.6, x + 0.6, -0.05, 0.05, z, z + 1.4, 'shadow', faces='xXYZ')
        return s
    kx, ky = HX - DEEP, HY - DEEP                           # painted walls of the court: a red foot under white plaster
    for e in (-1, 1):
        s.box(*sorted((e * (kx - 0.06), e * (kx + 0.02))), -ky + 0.1, ky - 0.1, 3.5, 3.95, 'travertine')
    for p, ex, ey, L in (((0, HY), (1, 0), (0, 1), HX), ((0, -HY), (-1, 0), (0, -1), HX), ((HX, 0), (0, -1), (1, 0), HY), ((-HX, 0), (0, 1), (-1, 0), HY)):
        f = K.Xf(s, p=p, ex=ex, ey=ey)                      # small high windows of the stores on the street sides
        for a, b in ((-L + 0.6, -4.2), (4.2, L - 0.6)) if ey == (0, 1) else ((-L + 0.6, L - 0.6),):
            for z in (3.3, 6.5):
                W.I.windows(f, a, b, round((b - a) / 3.4), z, 0.7, 0.7, pane='shadow')
    W.pile(s, -3.4, -3.6, 4, 3)
    W.cart(s, 3.2, -1.5, 25)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(False), NAME + '_L1': build(True)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 900})
