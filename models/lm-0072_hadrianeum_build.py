"""lm-0072 Hadrianeum (Aedes Divi Hadriani): the temple of the deified Hadrian in the Campus Martius, dedicated by
Antoninus Pius in 145, in its colonnaded precinct.

    blender --background --factory-startup --python models/lm-0072_hadrianeum_build.py

Builds lm-0072_hadrianeum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct floor on the ground (Z = 0). +Y is the front: the temple faces east, towards the Via Lata,
across a court of 76 m to the gate arch on the street. The temple stands at the west (-Y) end, an exedra behind it.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
import lm_campus_common as K
from lm_common import Sink, column, wall

NAME = 'lm-0072_hadrianeum'
HX = 38.0                    # half width of the precinct (est)
Y0, Y1 = -66.0, 67.5         # rear wall outer face, street gate outer face (est)
PTOP = 4.4                   # podium: the excavated podium is a high one (est)
PX, PYF, PYB = 15.5, -1.5, -52.0
CX, NF, NS, PITCH = 13.3, 8, 13, 3.8        # octastyle, 13 along the flanks, axes 26.6 m (est from the 11 standing columns)
Y_CF = -3.7
Y_CB = Y_CF - (NS - 1) * PITCH
COL_D, COL_H = 1.44, 14.8    # Wikipedia: Proconnesian columns 1.44 m across, 14.8 m high
CELLA = (8.8, Y_CB + PITCH, Y_CF - 3 * PITCH)   # deep pronaos of three bays
ENT = (1.5, 1.2, 1.3)
RISE = 4.8


def temple(s):
    F.temple(s, PX, PYF, PYB, PTOP, NF, NS, CX, Y_CF, Y_CB, COL_D, COL_H, CELLA, stair=7.5, steps=12, tread=0.4,
             rise=RISE, ent=ENT, door=(3.2, 7.0), base_mat='marble', rear=True)
    # the altar in the court before the stair (est)
    s.gbox(-2.2, 2.2, 14.0, 17.2, 0.0, 1.3, 'marble')


def precinct(s):
    F.footing(s, -HX - 1.0, HX + 1.0, Y0 - 1.0, Y1 + 1.0, 'travertine')
    for sx in (-1, 1):
        F.portico(s, 31.0, 37.0, Y0 + 2.0, Y1 - 3.0, sx, (31.8,), 4.2, 0.8, 7.5, 11.0, wall_t=1.6, shaft='marble_giallo', floor_in=0.1)
    # rear wall with the exedra behind the temple (found in excavation)
    s.gbox(-HX, HX, Y0 - 1.6, Y0, -0.1, 11.0, 'tufa')
    xf = K.Xf(s, p=(0.0, Y0), ex=(0.0, -1.0), ey=(1.0, 0.0))
    F.exedra(xf, 0.0, 0.0, 17.0, 1, 11.0)
    # gate arch to the street: opening 6.4 wide, a block of 20 by 5, a plain attic
    wall(s, -HX, -10.0, -0.1, 10.0, [], Y1 - 2.4, Y1, 'tufa', axis='x')
    wall(s, 10.0, HX, -0.1, 10.0, [], Y1 - 2.4, Y1, 'tufa', axis='x')
    wall(s, -10.0, 10.0, -0.1, 14.5, [(-3.2, 3.2, 6.2, True)], Y1 - 4.0, Y1 + 0.6, 'marble', axis='x')
    s.gbox(-10.4, 10.4, Y1 - 4.4, Y1 + 1.0, 14.3, 15.6, 'marble')
    for sx in (-1, 1):
        for y in (Y1 - 3.4, Y1 - 0.1):
            column(s, sx * 6.9, y, 0.0, 0.8, 8.0, shaft='marble_giallo')


def build_L0():
    s = Sink()
    temple(s)
    precinct(s)
    return s


def build_L1():
    s = Sink()
    F.footing(s, -HX - 1.0, HX + 1.0, Y0 - 1.0, Y1 + 1.0, 'travertine')
    F.temple_l1(s, PX, PYF, PYB, PTOP, CX, Y_CF, Y_CB, COL_H, RISE, stair=7.5)
    for sx in (-1, 1):
        a, b = sorted((sx * 31.0, sx * 38.6))
        s.gbox(a, b, Y0 + 2.0, Y1 - 3.0, 0.0, 11.0, 'tufa')
    s.gbox(-HX, HX, Y0 - 1.6, Y0, -0.1, 11.0, 'tufa')
    s.gbox(-10.4, 10.4, Y1 - 4.4, Y1 + 1.0, 0.0, 15.6, 'marble')
    s.gbox(-HX, -10.0, Y1 - 2.4, Y1, 0.0, 10.0, 'tufa')
    s.gbox(10.0, HX, Y1 - 2.4, Y1, 0.0, 10.0, 'tufa')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
