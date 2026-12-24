"""lm-0149 Horrea Galbana: the great imperial warehouses behind the Porticus Aemilia, three long yards side by side, as in AD 210.

    blender --background --factory-startup --python models/lm-0149_horrea_galbana_build.py

Builds lm-0149_horrea_galbana_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the block on the paving of the yards (Z = 0). +Y is the front with the three gates.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_horrea_common as W
from lm_common import Sink

NAME = 'lm-0149_horrea_galbana'
HX, HY = 25.0, 80.0                                         # half sizes of one yard over its walls
YARDS = ((-50.06, ((2, 7, 13), (4, 10), (1,))), (0.0, ((1, 5, 11, 16), (3, 8, 14), (2, 4))), (50.06, ((6, 12), (2, 9, 15), (3,))))


def build(far=False):
    s = Sink()
    for cx, opened in YARDS:
        W.yard(s, cx, 0.0, HX, HY, 8.0, 4.0, 18, 6, opened, low=-2.5, far=far)
    if not far:
        W.altar(s, 0.0, 38.0)                               # the altar of Bona Dea of the stores (dec-0051)
        for x, y in ((-56, 40), (-44, -30), (4, 20), (-7, -45), (46, 52), (53, -12)):
            W.pile(s, x, y)
        for x, y, d in ((-48, 10, 12), (2, 52, 185), (-5, -8, 95), (52, 25, 170)):
            W.cart(s, x, y, d)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(True)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 60000, NAME + '_L1': 1500})
