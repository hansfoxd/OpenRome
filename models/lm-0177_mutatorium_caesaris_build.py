"""lm-0177 Mutatorium Caesaris: the halt outside the Porta Capena where the emperor changed from litter to carriage.

    blender --background --factory-startup --python models/lm-0177_mutatorium_caesaris_build.py

Builds lm-0177_mutatorium_caesaris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the plot on the ground (Z = 0). +Y is the front with the portico, towards the Via Appia.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_horrea_common as W
import lm_insula_common as I
from lm_common import Sink, Turned, wall

NAME = 'lm-0177_mutatorium_caesaris'
HX, HY = 22.0, 17.0
YP, YB = 13.0, -5.0                                         # back of the portico, back of the great hall
XR = 12.0                                                   # the small rooms begin here
TOP, LOW = 8.2, 4.6
BRICK, STONE, WALL, TILE, WOOD, DARK = 'brick', 'travertine', 'stucco_white', 'tile', 'timber', 'basalt_dark'
W.BRICK, W.STONE, W.TILE, W.WOOD, W.DARK = BRICK, STONE, TILE, WOOD, DARK


def shell(s, fine=True):
    doors = [(-14.0, -10.4, 3.6, True), (-6.8, -3.2, 3.6, True), (0.4, 4.0, 3.6, True)] if fine else []
    wall(s, -HX, XR + 0.4, -1.0, TOP, doors, YP - 0.8, YP, BRICK)
    wall(s, -HX + 0.01, XR + 0.39, -1.0, TOP - 0.01, [(-7.0, -3.0, 3.6, True)] if fine else [], YB, YB + 0.8, BRICK)
    s.box(-HX + 0.02, -HX + 0.82, YB + 0.05, YP - 0.05, -1.0, TOP - 0.02, BRICK, mats={'X': WALL})
    s.box(XR - 0.4, XR + 0.38, YB + 0.05, YP - 0.05, -1.0, TOP - 0.02, BRICK, mats={'x': WALL})
    I.tiled(s, -HX, XR + 0.4, YB, YP, TOP - 0.03, 3.4, 0.5, tile=TILE, gable=BRICK, under=WOOD)
    f = K.Xf(s, p=(HX, 0), ex=(0, -1), ey=(1, 0))           # rooms with their doors to the outside, along the lane
    if fine:
        I.rooms(f, -YP, -YB, 5, HX - XR - 0.36, 3.4, LOW, 1.5, 2.3, BRICK, WALL, STONE, back=0.4, thick=0.5)
    else:
        f.box(-YP, -YB, -(HX - XR - 0.36), 0.0, -1.0, LOW, BRICK)
    s.box(XR + 0.35, HX, YB + 0.02, YP - 0.02, LOW - 0.6, LOW + 0.1, WOOD)
    s.poly([(HX + 0.4, YB - 0.3, LOW + 0.1), (HX + 0.4, YP + 0.3, LOW + 0.1), (XR + 0.3, YP + 0.3, 7.0), (XR + 0.3, YB - 0.3, 7.0)], (2.4, 0, 10), TILE)
    s.poly([(HX + 0.4, YB - 0.3, LOW + 0.08), (HX + 0.4, YP + 0.3, LOW + 0.08), (XR + 0.3, YP + 0.3, 6.98), (XR + 0.3, YB - 0.3, 6.98)], (-2.4, 0, -10), WOOD)
    for y, k in ((YB + 0.03, -1), (YP - 0.03, 1)):
        s.poly([(HX, y, LOW), (XR + 0.38, y, LOW), (XR + 0.38, y, 6.95)], (0, k, 0), BRICK)
    # the portico on the road
    Q.frame(s, HX, 2.0, 0.55, 4.6, 5.3, STONE, cy=HY - 2.0, sides=(0, 1, 2))
    s.box(-HX, HX, YP - 0.02, HY, -1.0, 0.16, STONE)
    s.poly([(-HX - 0.3, HY + 0.4, 5.28), (HX + 0.3, HY + 0.4, 5.28), (HX + 0.3, YP - 0.02, 6.5), (-HX - 0.3, YP - 0.02, 6.5)], (0, 1.2, 4), TILE)
    s.poly([(-HX - 0.3, HY + 0.4, 5.26), (HX + 0.3, HY + 0.4, 5.26), (HX + 0.3, YP - 0.02, 6.48), (-HX - 0.3, YP - 0.02, 6.48)], (0, -1.2, -4), WOOD)
    # the yard behind, a wall with a wide gate at its side
    wall(s, -HX + 0.05, HX - 0.05, -1.0, 3.4, [(-2.4, 2.4, 3.0, False)] if fine else [], -HY, -HY + 0.55, BRICK)
    for e in (-1, 1):
        s.box(*sorted((e * (HX - 0.02), e * (HX - 0.55))), -HY + 0.02, YB + 0.05, -1.0, 3.38, BRICK)


def build_L0():
    s = Sink()
    shell(s)
    s.box(-HX + 0.7, XR - 0.3, YB + 0.1, YP - 0.1, -1.0, 0.16, STONE)
    for i in range(10):
        Q.small_column(s, -HX + 1.0 + (2 * HX - 2.0) * i / 9, HY - 0.6, 0.14, 0.55, 4.5, STONE, STONE)
    for j in range(3):                                      # four rows of three, as on the marble plan
        for i in range(4):
            x, y = -17.0 + 7.2 * i, -1.2 + 5.2 * j
            Q.small_column(s, x, y, 0.14, 0.62, TOP - 0.9, STONE, STONE)
            if j == 0:
                s.box(x - 0.3, x + 0.3, YB + 0.4, YP - 0.4, TOP - 0.8, TOP - 0.05, WOOD)
    s.box(-HX + 0.7, XR - 0.3, YB + 0.6, YP - 0.6, TOP - 0.12, TOP - 0.04, WOOD)
    # two litters of the court and a travelling carriage
    for x, y, a in ((-13.4, 6.6, 90), (-13.4, 1.6, 90)):
        t = Turned(s, x, y, a)
        cella.box(t, -0.55, 0.55, -1.05, 1.05, 0.55, 0.7, WOOD)
        for u in (-0.5, 0.42):
            for v in (-1.0, 0.92):
                cella.box(t, u, u + 0.08, v, v + 0.08, 0.16, 1.9, WOOD)
            cella.box(t, u, u + 0.08, -2.3, 2.3, 0.7, 0.78, WOOD)
        cella.box(t, -0.6, 0.6, -1.1, 1.1, 1.88, 1.98, TILE)
        cella.box(t, -0.48, 0.48, -0.95, 0.95, 0.7, 0.85, WALL)
    for x, y, a in ((1.0, 4.0, 180), (-5.0, -10.5, 90), (8.0, -11.0, 0)):
        t = Turned(s, x, y, a)
        for u in (-0.85, 0.78):
            for v in (-1.1, 1.1):
                pts = [(v + 0.55 * math.cos(math.pi * k / 5), 0.72 + 0.55 * math.sin(math.pi * k / 5)) for k in range(10)]
                for w, look in ((u, -1), (u + 0.08, 1)):
                    t.poly([(w, p, q) for p, q in pts], (look, 0, 0), WOOD)
                for p, q in zip(pts, pts[1:] + pts[:1]):
                    t.poly([(u, p[0], p[1]), (u, q[0], q[1]), (u + 0.08, q[0], q[1]), (u + 0.08, p[0], p[1])], (0, p[0] + q[0] - 2 * v, p[1] + q[1] - 1.44), DARK)
        cella.box(t, -0.74, 0.74, -1.7, 1.7, 0.85, 1.0, WOOD)
        cella.box(t, -0.72, 0.72, -1.6, 0.9, 0.98, 1.5, TILE)
        for u in (-0.7, 0.62):
            for v in (-1.55, 0.75):
                cella.box(t, u, u + 0.08, v, v + 0.08, 1.48, 2.5, WOOD)
        cella.box(t, -0.85, 0.85, -1.7, 1.0, 2.48, 2.58, WALL)
        cella.box(t, -0.05, 0.05, 1.68, 4.0, 0.7, 0.8, WOOD)
    # stalls and troughs along the yard
    for e in (-1, 1):
        x0, x1 = sorted((e * (HX - 0.5), e * (HX - 4.2)))
        s.poly([(e * (HX - 0.5), -HY + 0.5, 3.35), (e * (HX - 0.5), YB, 3.35), (e * (HX - 4.4), YB, 2.6), (e * (HX - 4.4), -HY + 0.5, 2.6)], (-e * 0.75, 0, 3.9), TILE)
        s.poly([(e * (HX - 0.5), -HY + 0.5, 3.3), (e * (HX - 0.5), YB, 3.3), (e * (HX - 4.4), YB, 2.55), (e * (HX - 4.4), -HY + 0.5, 2.55)], (e * 0.75, 0, -3.9), WOOD)
        for i in range(5):
            y = -HY + 1.0 + 2.6 * i
            s.box(e * (HX - 4.1) - 0.1, e * (HX - 4.1) + 0.1, y - 0.1, y + 0.1, -0.5, 2.62, WOOD)
            if i:
                s.box(*sorted((e * (HX - 0.6), e * (HX - 3.4))), y - 1.36, y - 1.28, -0.3, 1.3, WOOD)
        s.box(*sorted((e * (HX - 0.6), e * (HX - 1.2))), -HY + 0.8, YB - 0.4, -0.3, 0.85, STONE)
    s.box(-13.4, -9.4, -9.6, -8.4, -0.4, 0.6, STONE)
    s.box(-13.15, -9.65, -9.35, -8.65, 0.5, 0.63, DARK)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 400})
