"""lm-0017 Templum Apollinis Palatini (Temple of Apollo Palatinus, Portico of the Danaids, the two libraries).

    blender --background --factory-startup --python models/lm-0017_templum_apollinis_palatini_build.py

Builds lm-0017_templum_apollinis_palatini_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the platform (the temple is 10 m to the right of it, the two libraries on the left) on its ground
(Z = 0). +Y is the front, to the south-west (heading 227.4, the axis of the surviving core); +X is to the right of the front.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0017_templum_apollinis_palatini'
PX, YF, YB, PTOP = 11.2, 0.0, -38.8, 4.7      # podium 22.4 by 38.8 m (Lugli), 4.7 high (surviving core, Wikipedia)
STAIR, STEPS, TREAD = 5.0, 16, 0.36
T_CX, T_YCF, T_YCB = 8.5, -1.9, -11.3         # hexastyle, pronaos 12.8 m deep, three bays
T_D, T_H = 1.4, 14.0                          # Corinthian, about 14 m (Wikipedia)
T_CELLA = (8.0, -38.4, -12.8)                 # cella 26 m long (Lugli)
T_RISE = 4.2
Y_REAR = -38.2
# the Portico of the Danaids (a double colonnade of yellow giallo antico) down each side of the court, grade D plan;
# the one on the north-west is shorter, since the House of Livia stands behind it
P_XA, P_XB, P_Y1 = 14.4, 23.4, 14.3
P_BACK = {-1: -30.7, 1: -20.7}
P_ROWS, P_D, P_H, P_WALL = (16.2, 20.0), 0.95, 7.0, 11.0
# the Greek and Latin libraries, side by side on the south-east, each with a round end to the north-east, as their walls lie
L_X, L_HALF, L_Y0, L_Y1, L_H = (-28.9, -38.9), 4.95, -31.0, -5.0, 9.6
APSE = 3.4
WALL_Y = P_Y1 + 0.6                                         # the wall that holds the platform up over the slope
OX, OY = -10.0, -12.7                                       # the origin: the middle of the platform


def library(s, xc, k):
    """A hall with book cupboards in two rows between small columns, and Apollo before the back wall."""
    cella.room(s, L_HALF, L_Y0, L_Y1, 0.0, L_H, (2.6, 4.6), t=0.8, wall='travertine', inner='travertine', floor='marble', ceiling='timber', leaf='bronze_gilt', image=None, xc=xc)
    s.prism([(xc - L_HALF - 0.4, L_H - 0.05), (xc + L_HALF + 0.4, L_H - 0.05), (xc, L_H + 2.0)], L_Y0 - 0.4, L_Y1 + 0.4, ['tile'] * 3, 'marble', axis='y')
    half = [(APSE, -1.0), (APSE, L_H - 1.6), (APSE * 0.2, L_H - 0.4), (0.0, L_H - 0.4), (0.0, -1.0)]    # the round end, outside
    K.revolve(s, half, ['travertine', 'tile', 'tile', 'travertine', 'travertine'], sides=16, cx=xc, cy=L_Y0 + 0.05, a0=math.pi, a1=2 * math.pi)
    s.box(xc - 1.1, xc + 1.1, L_Y0 + 0.75, L_Y0 + 2.6, 0.0, 1.3, 'marble')
    cella.figure(s, xc, L_Y0 + 1.7, 1.28, 3.6, 'bronze_gilt')
    for e in (-1, 1):
        wx = xc + e * (L_HALF - 0.8)
        for i in range(5):
            y = L_Y0 + 4.4 + 4.2 * i
            for z, h in ((0.55, 2.3), (4.1, 2.1)):
                s.box(*sorted((wx + e * 0.05, wx - e * 0.12)), y - 1.05, y + 1.05, z, z + h, 'timber')
                s.box(*sorted((wx + e * 0.05, wx - e * 0.2)), y - 1.25, y + 1.25, z + h - 0.01, z + h + 0.22, 'marble')
        for i in range(6):
            y = L_Y0 + 2.3 + 4.2 * i
            F.column(s, wx - e * 0.5, y, 0.04, 0.34, 3.3, shaft='marble_giallo')
        s.box(*sorted((wx + e * 0.05, wx - e * 0.85)), L_Y0 + 1.6, L_Y1 - 1.4, 3.3, 3.62, 'marble')


def platform(s):
    """The wall on the two sides where the hill falls away, with a parapet."""
    for x0, x1, y0, y1 in ((-P_XB - 21.0, P_XB + 0.9, WALL_Y, WALL_Y + 0.9), (P_XB + 0.05, P_XB + 0.9, P_BACK[1] - 0.6, WALL_Y + 0.05)):
        s.box(x0, x1, y0, y1, -9.0, 0.95, 'travertine')
        s.box(x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, 0.93, 1.12, 'marble')


def build_L0():
    s = Sink(off=(OX, OY))
    F.temple(s, PX, YF, YB, PTOP, 6, 4, T_CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.5, 1.1, 1.4), door=(3.6, 8.0), base_mat='travertine', y_rear=Y_REAR)
    for sx in (-1, 1):
        F.portico(s, P_XA, P_XB, P_BACK[sx], P_Y1, sx, P_ROWS, 4.4, P_D, P_H, P_WALL, shaft='marble_giallo', mat_wall='travertine')
    for i, xc in enumerate(L_X):
        library(s, xc, i)
    platform(s)
    y = YF + 0.4 + TREAD * STEPS + 3.0                         # the altar of Apollo before the stair
    s.gbox(-2.2, 2.2, y, y + 4.4, 0.0, 1.8, 'marble')
    s.M = ['travertine' if m == 'tufa' else m for m in s.M]     # the ends of the portico roofs, so that six keys are enough
    return s


def build_L1():
    s = Sink(off=(OX, OY))
    F.temple_l1(s, PX, YF, YB, PTOP, T_CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=4.0, y_rear=Y_REAR)
    for sx in (-1, 1):
        a, b = sorted((sx * P_XA, sx * P_XB))
        s.gbox(a, b, P_BACK[sx], P_Y1, 0.0, P_WALL - 0.8, 'marble_giallo')
    for xc in L_X:
        s.gbox(xc - L_HALF, xc + L_HALF, L_Y0, L_Y1, -1.0, L_H + 1.0, 'travertine')
    platform(s)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
