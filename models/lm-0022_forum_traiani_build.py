"""lm-0022 Forum Traiani (Trajan's Forum: court, side porticoes and exedrae, Basilica Ulpia, the two libraries and the Column).

    blender --background --factory-startup --python models/lm-0022_forum_traiani_build.py

Builds lm-0022_forum_traiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the envelope on the court pavement (Z = 0). +Y is the front, the entrance end with the triumphal arch
(heading 142, south-east on the plan); the Basilica Ulpia closes the court at the -Y end, the Column stands behind it
between the libraries. +X is the south-west side. The open court between the porticoes is not in the model: it is the
paved square fp-0006 (footprints.js), which meets the portico steps and the Basilica's steps.
Coordinates below are about the court centre; `Sink(off=(0, YC))` moves them so that the origin is the envelope centre.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
import lm_campus_common as K
import lm_cella as CE
import lm_figures as G
import lm_ornament as O
import lm_relief as R
from lm_common import Sink, column

NAME = 'lm-0022_forum_traiani'
CX, XB, WALL_T = 58.0, 68.0, 1.6      # court half width (116 m), outer face of the portico back walls
Y_END, Y_ENT = -47.5, 47.5            # court ends: Basilica steps, entrance wall
Y_REAR = -141.0                       # back wall of the Column court
YC = (Y_REAR + Y_ENT + 1.6) / 2
ROWS = (60.6,)
COL_D, COL_H, PITCH = 1.1, 9.5, 4.4
PORT_H = 16.0
EX_R, EX_Y, EX_H = 22.0, 0.0, 22.0    # exedrae behind the porticoes
ENT_H = 16.0
# Basilica Ulpia: hall X +-68, Y -107.5 to -53.2 behind a front colonnade; five naves; apses at both ends
B_Y0, B_Y1 = -107.5, -53.2            # outer faces, rear and front wall
B_WALL = 1.6
B_YC = -81.0                          # centre line of the nave
NAVE_HALF, AISLE_HALF = 11.0, 18.5
ZF = 0.9                              # hall floor
APSE_R = 15.0
# libraries and the Column
LIB_X0, LIB_X1, LIB_Y0, LIB_Y1, LIB_H = 12.5, 36.5, -138.0, -112.0, 16.0
COL_Y = -125.0
PED = 2.75                            # half width of the pedestal (5.5 m)
PED_H = 5.5


def basilica(s):
    F.footing(s, -XB, XB, B_Y0, Y_END)
    s.step(-XB, XB, B_Y0, B_Y1, -0.2, ZF, 'marble')                                   # hall floor
    # stylobate: three steps in front of the wall along the court side (the two lower ones are footprint)
    for k in (1, 2, 3):
        s.step(-XB, XB, B_Y1 - 0.5 - 0.02 * k, Y_END - 1.5 * (k - 1), 0.0, 0.3 * k, 'marble', top='marble')
    # front colonnade, 33 columns on the stylobate, entablature and an attic with the Dacian statues (blocks)
    ycol = B_Y1 + 1.2
    for i in range(33):
        column(s, -64.0 + i * 4.0, ycol, ZF, 1.3, 11.5, shaft='granite')
    s.gbox(-66.0, 66.0, ycol - 0.9, ycol + 0.9, ZF + 11.5 - 0.05, ZF + 13.0, 'marble')
    s.gbox(-66.5, 66.5, ycol - 0.6, ycol + 0.6, ZF + 13.0 - 0.05, 19.6, 'marble')
    for i in range(11):
        s.gbox(-60.0 + i * 12.0 - 0.6, -60.0 + i * 12.0 + 0.6, ycol - 0.3, ycol + 0.3, 19.55, 22.1, 'bronze_gilt')
    # walls: front wall with five doors, rear wall, end walls open to the apses
    doors = [(x - 2.5, x + 2.5, 7.0, True) for x in (-24, -12, 0, 12, 24)]
    C.wall(s, -XB, XB, -0.1, 18.0, doors, B_Y1 - B_WALL, B_Y1, 'tufa', axis='x')
    C.wall(s, -XB, XB, -0.1, 21.0, [(x - 2.0, x + 2.0, 6.0, True) for x in (-7.5, 7.5)], B_Y0, B_Y0 + B_WALL, 'tufa', axis='x')   # doors to the Column
    for x in (-7.5, 7.5):
        for k in (1, 2):
            s.step(x - 2.4, x + 2.4, B_Y0 - 0.35 * (3 - k), B_Y0 + 0.3 + 0.02 * k, -0.1, 0.3 * k, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * (XB - 2.0), sx * XB))
        C.wall(s, B_Y0, B_Y1, -0.1, 21.0, [(B_YC - APSE_R, B_YC + APSE_R, 14.0, False)], a, b, 'tufa', axis='y')
        F.exedra(s, sx * XB, B_YC, APSE_R, sx, 19.0)
    # inside: nave colonnades (14 m) carry the clerestory, aisle colonnades (8 m) the galleries
    for k in range(31):
        x = -66.0 + k * 4.4
        for dy, h in ((-NAVE_HALF, 14.0), (NAVE_HALF, 14.0)):
            column(s, x, B_YC + dy, ZF, 1.5, h, shaft='granite')
        for dy in (-AISLE_HALF, AISLE_HALF):
            column(s, x, B_YC + dy, ZF, 1.2, 8.0, shaft='granite')
    for dy in (-NAVE_HALF, NAVE_HALF):
        s.gbox(-66.5, 66.5, B_YC + dy - 0.9, B_YC + dy + 0.9, ZF + 14.0 - 0.05, ZF + 15.4, 'marble')
        s.gbox(-66.5, 66.5, B_YC + dy - 0.7, B_YC + dy + 0.7, ZF + 15.3, 21.8, 'tufa')       # clerestory wall
    for dy in (-AISLE_HALF, AISLE_HALF):
        s.gbox(-66.5, 66.5, B_YC + dy - 0.7, B_YC + dy + 0.7, ZF + 8.0 - 0.05, ZF + 9.2, 'marble')   # gallery beam
    # roofs: the gable over the nave, flat slabs over the aisles, shed roof of the porch
    s.prism([(B_YC - NAVE_HALF - 0.9, 21.7), (B_YC + NAVE_HALF + 0.9, 21.7), (B_YC, 21.7 + 4.2)], -XB + 0.4, XB - 0.4,
            ['tile', 'tile', 'tile'], 'marble', axis='x')
    for y0, y1 in ((B_Y0 + B_WALL, B_YC - NAVE_HALF - 0.8), (B_YC + NAVE_HALF + 0.8, B_Y1 - B_WALL)):
        s.prism([(y0, 17.2), (y1, 17.2), (y1, 18.0), (y0, 18.0)], -XB + 0.4, XB - 0.4, ['tile'] * 4, 'tufa', axis='x')


def portico_pair(s):
    for sx in (1, -1):
        F.portico(s, CX, XB, Y_END, Y_ENT, sx, ROWS, PITCH, COL_D, COL_H, PORT_H, WALL_T,
                  notches=[(EX_Y - EX_R + 2, EX_Y + EX_R - 2, 12.0, False)])
        F.exedra(s, sx * XB, EX_Y, EX_R, sx, EX_H)
        a, b = sorted((sx * (XB - WALL_T), sx * XB))
        s.gbox(a, b, Y_END, Y_ENT, PORT_H - 0.2, PORT_H + 3.0, 'tufa')                # attic over the portico wall


def library(s, sx):
    """The reading room behind the arched doors: back and end walls, floor, ceiling, book cupboards in two tiers along the walls
    with a statue at the back. The middle door is open, the other two are too (est)."""
    xi, xo, t = LIB_X0 + B_WALL, LIB_X1, B_WALL
    S = lambda a, b: tuple(sorted((sx * a, sx * b)))
    zf = 0.12
    s.gbox(*S(xo - t, xo), LIB_Y0, LIB_Y1, -0.1, LIB_H, 'tufa')
    s.gbox(*S(xi - 0.1, xo - t + 0.1), LIB_Y0, LIB_Y0 + t, -0.1, LIB_H, 'tufa')
    s.gbox(*S(xi - 0.1, xo - t + 0.1), LIB_Y1 - t, LIB_Y1, -0.1, LIB_H, 'tufa')
    a, b = S(xi - 0.05, xo - t + 0.05)
    s.box(a, b, LIB_Y0 + t - 0.05, LIB_Y1 - t + 0.05, -0.3, zf, 'marble')
    s.box(a, b, LIB_Y0 + t - 0.05, LIB_Y1 - t + 0.05, LIB_H - 0.9, LIB_H - 0.3, 'tile')
    CE.box(s, *S(xi, xo - t), LIB_Y0 + t, LIB_Y1 - t, zf - 0.02, LIB_H - 0.9, CE.ROOM)
    y0, y1, xw = LIB_Y0 + t, LIB_Y1 - t, xo - t
    for z in (zf, zf + 6.2):                                                              # two tiers of cupboards on a ledge
        s.box(*S(xw - 0.9, xw + 0.05), y0 - 0.04, y1 + 0.04, z - 0.1, z + 0.9, 'marble')
        for y in (y0, y1):
            ya, yb = (y - 0.05, y + 0.9) if y == y0 else (y - 0.9, y + 0.05)
            s.box(*S(xi + 1.5, xw - 0.85), ya, yb, z - 0.08, z + 0.88, 'marble')
            for k in range(5):
                x = xi + 3.4 + 3.6 * k
                s.box(*S(x - 1.0, x + 1.0), *((y - 0.03, y + 0.35) if y == y0 else (y - 0.35, y + 0.03)), z + 0.86, z + 4.6, 'tile')
                s.box(*S(x - 1.3, x + 1.3), *((y - 0.04, y + 0.5) if y == y0 else (y - 0.5, y + 0.04)), z + 4.55, z + 4.95, 'marble')
        for y in (y0 + 3.0, y0 + 6.6, y1 - 6.6, y1 - 3.0):
            s.box(*S(xw - 0.35, xw + 0.03), y - 1.0, y + 1.0, z + 0.86, z + 4.6, 'tile')
            s.box(*S(xw - 0.5, xw + 0.04), y - 1.3, y + 1.3, z + 4.55, z + 4.95, 'marble')
    s.box(*S(xw - 2.2, xw - 0.85), COL_Y - 1.0, COL_Y + 1.0, zf - 0.05, zf + 1.5, 'marble')
    sub = K.Xf(s, p=(sx * (xw - 1.5), COL_Y), ex=(0.0, 1.0), ey=(-sx, 0.0))                              # faces the door
    CE.figure(sub, 0.0, 0.0, zf + 1.48, 3.2, 'bronze_gilt')
    for y in (COL_Y - 5.0, COL_Y + 5.0):                                                  # reading tables
        s.box(*S(xi + 6.0, xi + 13.0), y - 0.6, y + 0.6, zf + 0.7, zf + 0.82, 'tile')
        for x in (xi + 6.5, xi + 12.5):
            s.box(*S(x - 0.15, x + 0.15), y - 0.45, y + 0.45, zf - 0.05, zf + 0.72, 'tile')


def column_court(s):
    for sx in (-1, 1):
        a, b = sorted((sx * 38.4, sx * 40.0))
        s.gbox(a, b, Y_REAR, B_Y0, -0.1, 15.0, 'tufa')
        F.footing(s, a, b, Y_REAR, B_Y0)
        # library: hall block with three arched doors on the Column side, gable roof along Y
        x0, x1 = sorted((sx * LIB_X0, sx * LIB_X1))
        inner, outer = sorted((sx * LIB_X0, sx * (LIB_X0 + B_WALL)))
        C.wall(s, LIB_Y0, LIB_Y1, -0.1, LIB_H, [(y - 2.0, y + 2.0, 5.5, True) for y in (-120.0, -125.0, -130.0)], inner, outer,
               'tufa', axis='y')
        library(s, sx)
        F.footing(s, x0, x1, LIB_Y0, LIB_Y1)
        s.prism([(x0 - 0.8, LIB_H - 0.05), (x1 + 0.8, LIB_H - 0.05), ((x0 + x1) / 2, LIB_H + 3.6)], LIB_Y0 - 0.6, LIB_Y1 + 0.6,
                ['tile', 'tile', 'tile'], 'marble', axis='y')
    s.gbox(-40.0, 40.0, Y_REAR, Y_REAR + WALL_T, -0.1, 15.0, 'tufa')
    F.footing(s, -40.0, 40.0, Y_REAR, Y_REAR + WALL_T)
    trajans_column(s)


def trajans_column(s):
    """Pedestal with heaps of Dacian arms, a wreath as base, the shaft of 29.8 m with the two wars wound round it in 23 turns, a Doric
    capital and the gilded statue. The scenes are made up; the number of turns, the sizes and the arms are the real ones."""
    s.gbox(-PED, PED, COL_Y - PED, COL_Y + PED, -0.5, PED_H, 'marble')
    s.gbox(-PED - 0.5, PED + 0.5, COL_Y - PED - 0.5, COL_Y + PED + 0.5, 0.0, 0.8, 'marble')
    s.box(-PED - 0.32, PED + 0.32, COL_Y - PED - 0.32, COL_Y + PED + 0.32, PED_H - 0.22, PED_H + 0.16, 'marble')
    face = PED + 0.13                                                                       # just clear of the block, however much gbox grew it
    for deg in (0, 90, 180, 270):
        t = C.Turned(s, 0.0, COL_Y, deg)
        q = C.Turned(t, 0.0, face)
        if deg:
            for i in range(9):                                                              # shields, cuirasses and spears in heaps
                x, z = -2.05 + 2.05 * (i % 3) + 0.2 * (i // 3 % 2), 1.55 + 1.35 * (i // 3)
                O.limb(q, (x - 0.8, 0.0, z - 0.5), (x + 0.75, 0.02, z + 0.62), 0.05, 0.03, 'bronze_gilt', 4)
                if i % 2:
                    R.shield(q, x, z, 0.95, 1.25, ('painted_red', 'marble')[i % 4 == 1], 'bronze_gilt', tilt=0.5 - 0.35 * (i % 3))
                else:
                    O.drum(q, x, 0.02, 0.26, 0.4, z - 0.5, z + 0.25, 'marble', 8)
                    O.drum(q, x, 0.02, 0.4, 0.14, z + 0.24, z + 0.42, 'marble', 8)
        else:                                                                               # the door, under the inscription
            q = C.Turned(t, 0.0, PED + 0.1)
            R.field(q, -0.5, 0.5, 0.85, 2.7, 'bronze_gilt', w=0.14, d=0.1)
        c = C.Turned(s, 0.0, COL_Y, deg + 45)                                                 # an eagle on each corner of the pedestal
        O.perched(C.Turned(c, 0.0, 3.55), 0.0, PED_H + 0.15, 1.15, 'bronze_gilt')
    r = PED - 0.05
    s.box(-r, r, COL_Y - r, COL_Y + r, PED_H + 0.14, PED_H + 0.42, 'marble')
    s.lathe(0.0, COL_Y, [(2.2, PED_H + 0.4), (2.5, PED_H + 0.62), (2.5, PED_H + 0.86), (2.2, PED_H + 1.08), (1.95, PED_H + 1.12), (1.85, PED_H + 1.3),
                        (1.62, PED_H + 28.2), (1.7, PED_H + 28.3), (1.7, PED_H + 28.42), (2.05, PED_H + 28.8), (2.05, PED_H + 28.96), (0.0, PED_H + 28.97)], 'marble', sides=20)
    for i in range(20):                                                                     # the leaves of the wreath
        a = 2 * math.pi * i / 20
        O.limb(s, (2.36 * math.cos(a), COL_Y + 2.36 * math.sin(a), PED_H + 0.55), (2.36 * math.cos(a + 0.24), COL_Y + 2.36 * math.sin(a + 0.24), PED_H + 0.98), 0.2, 0.1, 'marble', 4)
        O.limb(s, (1.86 * math.cos(a), COL_Y + 1.86 * math.sin(a), PED_H + 28.56), (1.96 * math.cos(a), COL_Y + 1.96 * math.sin(a), PED_H + 28.86), 0.13, 0.17, 'marble', 5)
    coil = O.Coil(s, 0.0, COL_Y, 1.85, 1.62, PED_H + 1.32, PED_H + 28.0, 22.0, start=math.pi / 2)
    coil.ledge(0.09, 0.11, 'marble', steps=12)
    O.story(s, coil, 'marble', 'bronze_gilt', ['marble', 'marble', 'painted_red', 'marble'], seed=3, near=1.6, room=0.74)
    s.gbox(-2.1, 2.1, COL_Y - 2.1, COL_Y + 2.1, PED_H + 28.95, PED_H + 29.5, 'marble')
    s.cyl(0.0, COL_Y, 1.05, PED_H + 29.4, PED_H + 30.3, 'marble', sides=12)
    G.emperor(C.Turned(s, 0.0, COL_Y), PED_H + 30.28, 2.1, 'bronze_gilt')


def entrance(s):
    C.wall(s, -XB, XB, -0.1, ENT_H, [(-4.5, 4.5, 9.0, True)], Y_ENT, Y_ENT + 1.6, 'tufa', axis='x')
    F.footing(s, -XB, XB, Y_ENT, Y_ENT + 1.6)
    s.gbox(-3.5, 3.5, Y_ENT + 0.1, Y_ENT + 1.5, ENT_H - 0.1, ENT_H + 3.2, 'bronze_gilt')       # the chariot group over the arch


def build_L0():
    s = Sink(off=(0, YC))
    portico_pair(s)
    basilica(s)
    column_court(s)
    entrance(s)
    s.M = ['marble' if m == 'travertine' else m for m in s.M]                              # the exedrae are paved in marble too: six keys are the most a model can have
    return s


def build_L1():
    s = Sink(off=(0, YC))
    for sx in (-1, 1):
        a, b = sorted((sx * CX, sx * XB))
        s.gbox(a, b, Y_END, Y_ENT, -1.0, PORT_H + 3.0, 'tufa', top='tile')
        a, b = sorted((sx * XB, sx * (XB + EX_R)))
        s.gbox(a, b, EX_Y - EX_R, EX_Y + EX_R, -1.0, EX_H, 'tufa', top='tile')
        a, b = sorted((sx * XB, sx * (XB + APSE_R)))
        s.gbox(a, b, B_YC - APSE_R, B_YC + APSE_R, -1.0, 19.0, 'tufa', top='tile')
        a, b = sorted((sx * 38.4, sx * 40.0))
        s.gbox(a, b, Y_REAR, B_Y0, -1.0, 15.0, 'tufa')
        x0, x1 = sorted((sx * LIB_X0, sx * LIB_X1))
        s.gbox(x0, x1, LIB_Y0, LIB_Y1, -1.0, LIB_H, 'tufa')
        s.prism([(x0 - 0.8, LIB_H - 0.05), (x1 + 0.8, LIB_H - 0.05), ((x0 + x1) / 2, LIB_H + 3.6)], LIB_Y0 - 0.6, LIB_Y1 + 0.6,
                ['tile', 'tile', 'tile'], 'marble', axis='y')
    s.gbox(-XB, XB, B_Y0, B_Y1, -1.0, 21.0, 'tufa')
    s.gbox(-XB, XB, B_Y1 - 0.5, Y_END, -1.0, 6.0, 'marble')
    s.prism([(B_YC - NAVE_HALF - 0.9, 21.0), (B_YC + NAVE_HALF + 0.9, 21.0), (B_YC, 25.9)], -XB, XB, ['tile', 'tile', 'tile'], 'marble', axis='x')
    s.gbox(-40.0, 40.0, Y_REAR, Y_REAR + WALL_T, -1.0, 15.0, 'tufa')
    s.gbox(-XB, XB, Y_ENT, Y_ENT + 1.6, -1.0, ENT_H, 'tufa')
    s.gbox(-PED, PED, COL_Y - PED, COL_Y + PED, -0.5, PED_H, 'marble')
    s.cyl(0.0, COL_Y, 1.8, PED_H - 0.1, PED_H + 28.9, 'marble', sides=10)
    s.box(-2.1, 2.1, COL_Y - 2.1, COL_Y + 2.1, PED_H + 28.8, PED_H + 29.5, 'marble')
    s.box(-0.7, 0.7, COL_Y - 0.55, COL_Y + 0.55, PED_H + 29.4, PED_H + 33.9, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 60000, NAME + '_L1': 6000})
