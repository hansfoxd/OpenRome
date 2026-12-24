"""lm-0024 Forum Iulii (Forum of Caesar with the Temple of Venus Genetrix).

    blender --background --factory-startup --python models/lm-0024_forum_iulii_build.py

Builds lm-0024_forum_iulii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the envelope (75.2 by 140.6 m, the temple precinct 42 m wide) on the court pavement (Z = 0). +Y is the front, the entrance end
(the Curia and the Argiletum, heading 142, south-east on the plan); the temple stands at the -Y end. +X is the
south-west (Via Lata) side, where the ten tabernae are. The open court between the porticoes is not in the model:
it is the paved square fp-0002 (footprints.js), which meets the portico steps.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, column

NAME = 'lm-0024_forum_iulii'
CX = 25.0                      # court half width (50 m); the portico steps start here
XB = 36.0                      # outer face of the portico back walls
WALL_T = 1.6
OUTER = 37.6                   # outer wall of the precinct (envelope half width)
Y_END, Y_ENT = -32.0, 59.0     # portico ends: temple side, entrance wall
Y_REAR = -80.0                 # rear wall of the temple precinct
REAR_X = 21.0                  # the precinct behind the porticoes is only 42 m wide (clear of the Via Flaminia)
YC = (Y_REAR + Y_ENT + 1.6) / 2      # envelope centre; the origin is moved there
ROWS = (26.6, 31.0)            # portico column rows (|x|)
COL_D, COL_H, PITCH = 0.9, 7.4, 4.0
WALL_H = 12.5
# temple of Venus Genetrix: octastyle, peripteral, no rear colonnade, podium faced in marble
PX, YF, YB, PTOP = 17.0, -32.0, -78.0, 3.4
T_CX, T_YCF, T_YCB = 13.2, -36.3, -68.0
T_D, T_H = 1.5, 13.0
T_CELLA = (9.4, -75.8, -43.5)
T_RISE = 4.0
GATE_W, GATE_SPRING, ENT_H = 3.6, 5.6, 11.0


def tabernae():
    """Ten arched openings in the south-west wall, 3.4 m wide at a pitch of 4.6 m."""
    y0 = Y_END + 5.0
    return [(y0 + i * 4.6, y0 + i * 4.6 + 3.4, 4.0, True) for i in range(10)]


def build_L0():
    s = Sink(off=(0, YC))
    # porticoes, double colonnade, tabernae on the +X side
    for sx in (1, -1):
        F.portico(s, CX, XB, Y_END, Y_ENT, sx, ROWS, PITCH, COL_D, COL_H, WALL_H, WALL_T,
                  notches=tabernae() if sx == 1 else None, floor_in=0.1)
    s.gbox(XB, OUTER, Y_END + 4.0, Y_ENT, -0.1, 6.2, 'tufa')          # the tabernae behind the openings
    # the precinct wall behind the temple and the end walls closing the porticoes beside it
    for sx in (-1, 1):
        a, b = sorted((sx * (REAR_X - WALL_T), sx * REAR_X))
        s.gbox(a, b, Y_REAR, Y_END, -0.1, WALL_H + 1.0, 'tufa')
        c, d = sorted((sx * (PX + 0.6), sx * XB))
        s.gbox(c, d, Y_END - 2.0, Y_END, -0.1, 6.5, 'tufa')
    s.gbox(-REAR_X, REAR_X, Y_REAR, Y_REAR + WALL_T, -0.1, 14.0, 'tufa')
    F.footing(s, -REAR_X, REAR_X, Y_REAR, Y_REAR + WALL_T)
    # the entrance wall with its gate, and a gilt statue group over it
    C.wall(s, -OUTER, OUTER, -0.1, ENT_H, [(-GATE_W, GATE_W, GATE_SPRING, True)], Y_ENT, Y_ENT + 1.6, 'tufa', axis='x')
    F.footing(s, -OUTER, OUTER, Y_ENT, Y_ENT + 1.6)
    s.gbox(-1.2, 1.2, Y_ENT + 0.1, Y_ENT + 1.5, ENT_H - 0.1, ENT_H + 2.6, 'bronze_gilt')
    # the temple
    F.temple(s, PX, YF, YB, PTOP, 8, 8, T_CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, two_stairs=(10.0, 15.2), steps=17,
             rise=T_RISE, y_rear=T_CELLA[1] - 0.8)
    # fountains in front of the podium, and Caesar's equestrian statue before it
    for sx in (-1, 1):
        a, b = sorted((sx * 2.4, sx * 8.0))
        s.gbox(a, b, YF + 0.4, YF + 3.6, 0.0, 0.8, 'travertine')
        a, b = sorted((sx * 2.8, sx * 7.6))
        s.gbox(a, b, YF + 0.8, YF + 3.2, 0.7, 0.86, 'water')
    s.gbox(-2.2, 2.2, -21.0, -14.0, 0.0, 1.4, 'marble')
    s.gbox(-0.7, 0.7, -19.6, -15.4, 1.35, 4.4, 'bronze_gilt')
    return s


def build_L1():
    s = Sink(off=(0, YC))
    for sx in (-1, 1):
        a, b = sorted((sx * CX, sx * OUTER))
        s.gbox(a, b, Y_END, Y_ENT, -1.0, 9.0, 'tufa', top='tile')
        c, d = sorted((sx * (REAR_X - WALL_T), sx * REAR_X))
        s.gbox(c, d, Y_REAR, Y_END, -1.0, WALL_H + 1.0, 'tufa')
    s.gbox(-REAR_X, REAR_X, Y_REAR, Y_REAR + WALL_T, -1.0, 14.0, 'tufa')
    s.gbox(-OUTER, OUTER, Y_ENT, Y_ENT + 1.6, -1.0, ENT_H, 'tufa')
    F.temple_l1(s, PX, YF, YB, PTOP, T_CX, T_YCF, T_YCB, T_H, T_RISE, stair=None, y_rear=T_CELLA[1] - 0.8)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 60000, NAME + '_L1': 6000})
