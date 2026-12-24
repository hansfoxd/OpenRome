"""lm-0023 Forum Augusti (Forum of Augustus with the Temple of Mars Ultor and its firewall).

    blender --background --factory-startup --python models/lm-0023_forum_augusti_build.py

Builds lm-0023_forum_augusti_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the envelope on the court pavement (Z = 0). +Y is the front, the open entrance end towards the Forum
of Caesar and the Argiletum (heading 232, south-west on the plan); the temple stands at the -Y end against the 33 m
wall. +X is the north-west side, -X the Argiletum side. The open court between the porticoes is not in the model: it
is the paved square fp-0003 (footprints.js), which meets the portico steps.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0023_forum_augusti'
CX = 30.0                      # court half width (60 m)
XB = 40.0                      # outer face of the portico back walls (the firewall)
WALL_T = 1.6
Y_END, Y_ENT = -62.0, 36.0     # portico ends: beside the temple (the porticoes run on past its front), entrance wall; 125 m in all
Y_REAR = -88.0
OUT = 41.6                     # half width over the firewall and the end walls
YC = (Y_REAR + Y_ENT + 1.6) / 2
ROWS = (32.6,)
COL_D, COL_H, PITCH = 1.0, 9.0, 4.3
PORT_H = 14.0                  # the portico wall; above it the firewall goes on to 33 m
FIRE_H = 33.0
EX_R, EX_Y, EX_H = 14.0, -46.0, 20.0    # exedrae (semicircular halls) behind the porticoes: radius, centre, height
# temple of Mars Ultor: octastyle, peripteral, Corinthian, 17 steps up a 3.5 m podium
PX, YF, YB, PTOP = 17.3, -44.0, -86.0, 3.5
T_CX, T_YCF, T_YCB = 14.7, -48.5, -79.3
T_D, T_H = 1.75, 17.7
T_CELLA = (10.5, -83.5, -53.5)
T_RISE = 4.8
GATE_W, GATE_SPRING, ENT_H = 4.0, 6.0, 12.0


def build_L0():
    s = Sink(off=(0, YC))
    for sx in (1, -1):
        opening = [(EX_Y - EX_R, EX_Y + EX_R, 10.0, False)]
        F.portico(s, CX, XB, Y_END, Y_ENT, sx, ROWS, PITCH, COL_D, COL_H, PORT_H, WALL_T, notches=opening)
        a, b = sorted((sx * (XB - WALL_T), sx * XB))
        s.gbox(a, b, Y_END, Y_ENT, PORT_H - 0.2, FIRE_H, 'tufa')                     # the firewall above the portico
        s.gbox(a, b, Y_REAR, Y_END, -0.1, FIRE_H, 'tufa')                   # and along the temple
        F.footing(s, a, b, Y_REAR, Y_END)
        c, d = sorted((sx * (PX + 0.6), sx * XB))
        s.gbox(c, d, Y_END - 2.0, Y_END, -0.1, 8.0, 'tufa')                 # closes the portico end
        F.exedra(s, sx * XB, EX_Y, EX_R, sx, EX_H)
    s.gbox(-OUT, OUT, Y_REAR, Y_REAR + WALL_T, -0.1, FIRE_H, 'tufa')       # the back wall
    F.footing(s, -OUT, OUT, Y_REAR, Y_REAR + WALL_T)
    C.wall(s, -OUT, OUT, -0.1, ENT_H, [(-GATE_W, GATE_W, GATE_SPRING, True)], Y_ENT, Y_ENT + 1.6, 'tufa', axis='x')
    F.footing(s, -OUT, OUT, Y_ENT, Y_ENT + 1.6)
    s.gbox(-2.0, 2.0, Y_ENT + 0.1, Y_ENT + 1.5, ENT_H - 0.1, ENT_H + 2.8, 'bronze_gilt')
    F.temple(s, PX, YF, YB, PTOP, 8, 8, T_CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=7.0, steps=17, tread=0.38,
             rise=T_RISE, ent=(2.0, 1.5, 1.8), door=(4.0, 9.0), rear=True)
    s.gbox(-3.0, 3.0, -3.0, 3.0, 0.0, 2.4, 'marble')                                 # Augustus in his chariot, in the court
    s.gbox(-1.4, 1.4, -2.4, 2.4, 2.3, 5.8, 'bronze_gilt')
    return s


def build_L1():
    s = Sink(off=(0, YC))
    for sx in (1, -1):
        a, b = sorted((sx * CX, sx * XB))
        s.gbox(a, b, Y_END, Y_ENT, -1.0, PORT_H, 'tufa', top='tile')
        a, b = sorted((sx * (XB - WALL_T), sx * XB))
        s.gbox(a, b, Y_REAR, Y_ENT, -1.0, FIRE_H, 'tufa')
        a, b = sorted((sx * XB, sx * (XB + EX_R)))
        s.gbox(a, b, EX_Y - EX_R, EX_Y + EX_R, -1.0, EX_H, 'tufa', top='tile')
    s.gbox(-OUT, OUT, Y_REAR, Y_REAR + WALL_T, -1.0, FIRE_H, 'tufa')
    s.gbox(-OUT, OUT, Y_ENT, Y_ENT + 1.6, -1.0, ENT_H, 'tufa')
    F.temple_l1(s, PX, YF, YB, PTOP, T_CX, T_YCF, T_YCB, T_H, T_RISE, stair=7.0, ent=5.3)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 60000, NAME + '_L1': 6000})
