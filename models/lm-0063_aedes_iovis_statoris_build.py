"""lm-0063 Aedes Iovis Statoris (Temple of Jupiter Stator, Palatine).

    blender --background --factory-startup --python models/lm-0063_aedes_iovis_statoris_build.py

Builds lm-0063_aedes_iovis_statoris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint on the ground (Z = 0). +Y is the front (the stair, towards the Via Sacra).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as CE
from lm_common import Sink, column

NAME = 'lm-0063_aedes_iovis_statoris'
PX, PY0, PY1 = 8.0, -12.5, 10.5       # podium 16 by 23 (est), stair in front of it to Y 14.5
Z_POD = 3.2                           # podium top
CX, CY0, CY1 = 6.8, -10.6, 8.6        # column axes: hexastyle front, 8 on the flanks (peripteral, Vitruvius)
NF, NS = 6, 8
COL_D, COL_H = 0.9, 7.2
Z_C = Z_POD + COL_H
Z_ARCH, Z_FR, Z_CORN = Z_C + 0.8, Z_C + 1.5, Z_C + 2.1
CW = 4.4                              # cella half width, outside
CY_A, CY_B = -9.2, 3.8                # cella wall, back and front faces
Z_CELLA = Z_POD + 8.4
RIDGE = 2.6
STEPS, RISE, TREAD, SW = 11, 0.29, 0.37, 2.6


def temple(s):
    s.step(-PX, PX, PY0, PY1, -1.5, Z_POD, 'tufa')
    s.gbox(-PX - 0.25, PX + 0.25, PY0 - 0.25, PY1 + 0.25, -1.5, 0.6, 'travertine')           # base moulding
    s.step(-PX - 0.25, PX + 0.25, PY0 - 0.25, PY1 + 0.25, Z_POD - 0.5, Z_POD + 0.03, 'travertine')  # crown moulding
    for k in range(-1, STEPS + 1):        # two under the ground plane, where the street lies lower
        w = SW + 0.011 * (k + 2)
        s.step(-w, w, PY1 - 0.5, PY1 + TREAD * (STEPS + 1 - k), -1.4, RISE * k - (0.0 if k > 0 else 0.02), 'travertine')
    CE.room(s, CW, CY_A, CY_B, Z_POD, Z_CELLA, (2.2, 4.6), t=0.6, wall='stucco_white', ceiling='tufa')     # cella, its door open
    xs = [-CX + 2 * CX * i / (NF - 1) for i in range(NF)]
    ys = [CY0 + (CY1 - CY0) * i / (NS - 1) for i in range(NS)]
    for x in xs:
        for y in (CY0, CY1):
            column(s, x, y, Z_POD, COL_D, COL_H)
    for y in ys[1:-1]:
        for x in (-CX, CX):
            column(s, x, y, Z_POD, COL_D, COL_H)
    # entablature on the four sides, then the gabled roof over the cella and the pteron
    e0, e1 = -CX - 0.5, CX + 0.5
    f0, f1 = CY0 - 0.5, CY1 + 0.5
    for z0, z1, ins in ((Z_C - 0.05, Z_ARCH, 0.0), (Z_ARCH - 0.05, Z_FR, 0.1), (Z_FR - 0.05, Z_CORN, -0.25)):
        s.gbox(e0 - ins, e1 + ins, f0 - ins, f0 + 1.0 + ins * 0, z0, z1, 'marble')
        s.gbox(e0 - ins, e1 + ins, f1 - 1.0, f1 + ins, z0, z1, 'marble')
        s.gbox(e0 - ins, e0 + 1.0, f0 - ins, f1 + ins, z0, z1, 'marble')
        s.gbox(e1 - 1.0, e1 + ins, f0 - ins, f1 + ins, z0, z1, 'marble')
    xa, xb, ya, yb = e0 - 0.25, e1 + 0.25, f0 - 0.25, f1 + 0.25
    zb, zt = Z_CORN, Z_CORN + RIDGE
    # a closed triangular prism along Y: slopes in tile, gable ends in marble, underside closed
    s.poly([(xa, ya, zb), (0, ya, zt), (0, yb, zt), (xa, yb, zb)], (-1, 0, 1), 'tile')
    s.poly([(xb, ya, zb), (xb, yb, zb), (0, yb, zt), (0, ya, zt)], (1, 0, 1), 'tile')
    s.poly([(xa, ya, zb), (xb, ya, zb), (0, ya, zt)], (0, -1, 0), 'marble')
    s.poly([(xa, yb, zb), (0, yb, zt), (xb, yb, zb)], (0, 1, 0), 'marble')
    s.poly([(xa, ya, zb), (xa, yb, zb), (xb, yb, zb), (xb, ya, zb)], (0, 0, -1), 'marble')


def build_L0():
    s = Sink()
    temple(s)
    return s


def build_L1():
    s = Sink()
    s.gbox(-PX, PX, PY0, PY1, -1.5, Z_POD, 'tufa')
    s.gbox(-SW, SW, PY1 - 0.5, PY1 + 4.0, 0.0, 1.6, 'travertine')
    s.gbox(-CX - 0.5, CX + 0.5, CY0 - 0.5, CY1 + 0.5, Z_POD - 0.1, Z_CORN, 'marble')
    zb, zt = Z_CORN, Z_CORN + RIDGE
    xa, xb, ya, yb = -CX - 0.75, CX + 0.75, CY0 - 0.75, CY1 + 0.75
    s.poly([(xa, ya, zb), (0, ya, zt), (0, yb, zt), (xa, yb, zb)], (-1, 0, 1), 'tile')
    s.poly([(xb, ya, zb), (xb, yb, zb), (0, yb, zt), (0, ya, zt)], (1, 0, 1), 'tile')
    s.poly([(xa, ya, zb), (xb, ya, zb), (0, ya, zt)], (0, -1, 0), 'marble')
    s.poly([(xa, yb, zb), (0, yb, zt), (xb, yb, zb)], (0, 1, 0), 'marble')
    s.poly([(xa, ya, zb), (xa, yb, zb), (xb, yb, zb), (xb, ya, zb)], (0, 0, -1), 'marble')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
