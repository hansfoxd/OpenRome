"""lm-0155 Templum Matidiae: Hadrian's temple of his deified mother-in-law Matidia with the basilicas of Matidia and Marciana on its
two sides, as in AD 210.

    blender --background --factory-startup --python models/lm-0155_templum_matidiae_build.py

Builds lm-0155_templum_matidiae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is the front with the gate (south in the plan).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_forum_common as F
from lm_common import Sink, Turned, column, wall

NAME = 'lm-0155_templum_matidiae'
HX, HY = 37.0, 45.0
STONE, WHITE, GREEN, BRICK, GILT = 'travertine', 'marble', 'marble_cipollino', 'brick', 'bronze_gilt'
P, N, M, D, H, TOP = 4.4, 8, 12, 1.7, 15.0, 3.0
CX, Y0 = P * (N - 1) / 2, 21.0
Y1 = Y0 - P * (M - 1)
T = dict(px=CX + 2.0, yf=Y0 + 1.7, yb=Y1 - 1.7, ptop=TOP, nf=N, ns=M, cx=CX, y_cf=Y0, y_cb=Y1, d=D, h=H, cella=(CX - P + 0.2, Y1 + P + 0.3, Y0 - P * 2), stair=9.0, steps=10, tread=0.36, rise=6.2,
         ent=(1.4, 1.2, 1.3), door=(4.0, 9.0), base_mat=STONE, rear=True, shaft=GREEN)
XA, XM, XB = 24.4, 30.2, 36.4                              # basilicas: columns to the court, middle row, inner face of the back wall
YA, YB = -37.0, 38.0
FL, LOW, GAL, UP = 0.3, 6.6, 8.3, 4.9                       # floor, lower columns, gallery floor, upper columns


def basilica(s, sx):
    """A hall of two storeys along the court, with a middle row of columns and the lady it is named after at the far end."""
    X = lambda a, b: sorted((sx * a, sx * b))
    s.box(*X(XA - 1.35, XB + 0.3), YA - 0.3, YB + 0.3, -1.0, 0.15, STONE)
    s.box(*X(XA - 0.95, XB + 0.3), YA - 0.3, YB + 0.3, -1.0, FL, WHITE)
    n = 17
    for i in range(n):
        y = YA + 1.6 + (YB - YA - 3.2) * i / (n - 1)
        column(s, sx * XA, y, FL, 0.85, LOW, shaft=GREEN)
        column(s, sx * XA, y, GAL, 0.62, UP, shaft=GREEN)
        if i % 2 == 0:
            column(s, sx * XM, y, FL, 0.8, LOW, shaft=WHITE)
        if i < n - 1:                                                       # parapet of the gallery
            dy = (YB - YA - 3.2) / (n - 1)
            s.box(*X(XA - 0.12, XA + 0.12), y + 0.4, y + dy - 0.4, GAL + 0.02, GAL + 1.0, WHITE)
    z = FL + LOW
    s.box(*X(XA - 0.5, XA + 0.5), YA - 0.05, YB + 0.05, z - 0.02, GAL - 0.25, WHITE)
    s.box(*X(XA - 0.8, XA + 0.45), YA - 0.1, YB + 0.1, GAL - 0.35, GAL + 0.03, WHITE)
    s.box(*X(XM - 0.45, XM + 0.45), YA - 0.03, YB + 0.03, z - 0.03, GAL - 0.4, WHITE)
    s.box(*X(XA + 0.4, XB + 0.2), YA - 0.02, YB + 0.02, GAL - 0.45, GAL, BRICK, mats={'Z': STONE, 'z': WHITE})
    e = GAL + UP
    s.box(*X(XA - 0.45, XA + 0.45), YA - 0.06, YB + 0.06, e - 0.03, e + 1.0, WHITE)
    s.box(*X(XA - 0.85, XA + 0.4), YA - 0.3, YB + 0.3, e + 0.95, e + 1.35, WHITE)
    # the back wall towards the city, with windows in the upper storey, and the two ends
    w = [(YA + 4 + 5.6 * i, YA + 6.2 + 5.6 * i, GAL + 3.6, True) for i in range(13)]
    s.box(*X(XB, HX), YA - 0.6, YB + 0.6, -1.0, GAL + 1.4, BRICK, mats={'xX'[sx < 0]: WHITE})
    wall(s, YA - 0.6, YB + 0.6, GAL + 1.38, e + 1.35, [(a, b, z, r) for a, b, z, r in w], *X(XB + 0.02, HX - 0.02), BRICK, axis='y')
    for y0, y1, holes in ((YA - 0.6, YA, []), (YB, YB + 0.6, [(28.6, 32.2, 4.0, True)])):
        k = [tuple(sorted((sx * a, sx * b))) + (h, r) for a, b, h, r in holes]
        wall(s, *X(XA - 0.55, XB + 0.05), -1.0, GAL - 0.3, k, y0, y1, WHITE)
        k = [tuple(sorted((sx * a, sx * b))) + (GAL + 2.6, True) for a, b in ((26.2, 28.4), (29.3, 31.5), (32.4, 34.6))]
        wall(s, *X(XA - 0.55, XB + 0.05), GAL + 0.95, e + 1.35, k, y0 + 0.02, y1 - 0.02, WHITE)
        s.box(*X(XA - 0.55, XB + 0.05), y0, y1, GAL - 0.32, GAL + 0.98, WHITE)
    xc = (XA - 1.0 + HX + 0.4) / 2
    s.prism([(sx * (XA - 1.05), e + 1.3), (sx * (HX + 0.45), e + 1.3), (sx * xc, e + 4.0)], YA - 1.0, YB + 1.0, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    # the deified lady on her throne, and six statues of the family along the wall
    t = Turned(s, sx * XM, YA + 3.4, 0)
    s.box(*X(XM - 1.9, XM + 1.9), YA + 0.9, YA + 5.0, FL - 0.1, FL + 1.3, WHITE)
    cella.enthroned(t, 0, 0, FL + 1.28, 3.4, WHITE, GILT)
    for i in range(6):
        y = YA + 13.0 + 10.4 * i
        s.box(*X(XB - 1.7, XB - 0.4), y - 0.65, y + 0.65, FL - 0.1, FL + 1.35, STONE)
        cella.figure(Turned(s, sx * (XB - 1.05), y, 90 * sx), 0, 0, FL + 1.33, 2.1, WHITE if i % 2 else GILT)
    cella.box(s, *X(XA + 0.3, XB + 0.02), YA - 0.02, YB + 0.02, FL - 0.02, GAL - 0.42, cella.ROOM)


def bounds(s, fine=True):
    """The wall behind the temple and the front with its gate."""
    s.box(-HX, HX, -HY, HY, -1.0, 0.0, STONE)
    for sx in (-1, 1):
        s.box(*sorted((sx * (HX - 0.6), sx * HX)), -HY, YA - 0.5, -1.0, 8.0, BRICK)
        s.box(*sorted((sx * (HX - 0.6), sx * HX)), YB + 0.5, HY, -1.0, 6.4, WHITE)
        s.box(*sorted((sx * (HX - 0.75), sx * (HX + 0.15))), YB + 0.62, HY + 0.15, 6.3, 6.9, WHITE)
        s.box(*sorted((sx * 6.0, sx * HX)), HY - 0.9, HY, -1.0, 6.4, WHITE)
        s.box(*sorted((sx * 6.2, sx * (HX + 0.16))), HY - 1.05, HY + 0.16, 6.31, 6.91, WHITE)
        s.box(*sorted((sx * (HX - 0.78), sx * (HX + 0.18))), -HY - 0.18, YA - 0.62, 7.9, 8.5, STONE)
        if fine:
            for i in range(6):                                             # half columns on the street front
                x = sx * (9.4 + 5.2 * i)
                s.box(x - 0.55, x + 0.55, HY - 0.1, HY + 0.42, -1.0, 0.5, WHITE)
                s.box(x - 0.4, x + 0.4, HY - 0.1, HY + 0.3, 0.45, 6.35, GREEN)
    s.box(-HX, HX, -HY, -HY + 0.6, -1.0, 8.01, BRICK)
    s.box(-HX - 0.17, HX + 0.17, -HY - 0.17, -HY + 0.77, 7.91, 8.51, STONE)


def gate(s):
    """A porch of four columns on both sides of the way in."""
    for sx in (-1, 1):
        for y in (HY - 3.2, HY + 2.3):
            for x in (2.6, 6.2):
                column(s, sx * x, y, 0.12, 0.9, 7.6, shaft=GREEN)
        s.box(*sorted((sx * 5.9, sx * 6.7)), HY - 0.95, HY + 0.05, -1.0, 7.75, WHITE)
        s.box(*sorted((sx * 1.9, sx * 2.9)), HY - 0.95, HY + 0.05, -1.0, 7.75, WHITE)
    s.box(-7.2, 7.2, HY - 4.2, HY + 3.3, -1.0, 0.14, WHITE)
    s.box(-7.0, 7.0, HY - 3.7, HY + 2.8, 7.7, 8.9, WHITE)
    s.box(-7.5, 7.5, HY - 4.2, HY + 3.3, 8.85, 9.3, WHITE)
    s.prism([(-7.7, 9.25), (7.7, 9.25), (0, 11.9)], HY - 4.3, HY + 3.4, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    for y, r in ((HY + 3.2, 1), (HY - 4.2, -1)):
        s.box(-0.7, 0.7, *sorted((y, y - r * 1.1)), 11.4, 12.6, GILT)
    for x in (-1.95, 1.8):                                                  # leaves of the middle door, open
        s.box(x, x + 0.14, HY - 2.9, HY - 0.9, 0.14, 7.0, GILT)


def court(s):
    s.box(-3.4, 3.4, 30.2, 35.0, -0.1, 0.3, STONE)                          # the altar
    s.box(-2.4, 2.4, 31.2, 34.0, 0.25, 1.7, WHITE)
    s.box(-2.6, 2.6, 31.0, 34.2, 1.65, 1.9, WHITE)
    for sx in (-1, 1):
        s.box(*sorted((sx * 1.9, sx * 2.6)), 31.05, 34.15, 1.85, 2.3, WHITE)
        for i, y in enumerate((29.0, 36.5)):                                # Hadrian and Sabina, Plotina and Trajan
            x = sx * 13.0
            s.box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, -0.1, 0.35, STONE)
            s.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, 0.3, 1.8, WHITE)
            cella.figure(Turned(s, x, y, 90 * sx), 0, 0, 1.78, 2.5, GILT)
    for sx in (-1, 1):                                                      # darker bands in the paving
        for y0, y1 in ((-40.0, 27.0), (27.6, 40.0)):
            s.box(sx * 21.6 - 0.3, sx * 21.6 + 0.3, y0, y1, -0.1, 0.012, GREEN)
    for y in (27.3, 40.3):
        s.box(-21.9, 21.9, y - 0.3, y + 0.3, -0.1, 0.014, GREEN)


def build_L0():
    s = Sink()
    bounds(s)
    gate(s)
    F.temple(s, **T)
    for sx in (-1, 1):
        basilica(s, sx)
    court(s)
    return s


def build_L1():
    s = Sink()
    bounds(s, False)
    F.temple_l1(s, T['px'], T['yf'], T['yb'], TOP, CX, Y0, Y1, H, T['rise'], stair=9.0, ent=3.9)
    for sx in (-1, 1):
        X = lambda a, b: sorted((sx * a, sx * b))
        s.box(*X(XA, HX), YA, YB, -1.0, GAL + UP + 1.35, WHITE)
        s.prism([(sx * (XA - 1.05), 14.5), (sx * (HX + 0.45), 14.5), (sx * 30.4, 17.2)], YA - 1.0, YB + 1.0, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    s.box(-6.8, 6.8, HY - 3.6, HY + 2.7, 7.7, 9.3, WHITE)
    s.prism([(-7.7, 9.25), (7.7, 9.25), (0, 11.9)], HY - 4.3, HY + 3.4, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    for x in (-6.2, -2.6, 2.6, 6.2):
        s.box(x - 0.45, x + 0.45, HY + 1.9, HY + 2.7, -1.0, 7.75, GREEN)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 2500})
