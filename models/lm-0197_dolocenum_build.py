"""lm-0197 Dolocenum: the sanctuary of Jupiter Dolichenus on the Aventine.

    blender --background --factory-startup --python models/lm-0197_dolocenum_build.py

Builds lm-0197_dolocenum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the building on the ground (Z = 0). +Y is the front, to the west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
import lm_shrine_common as H
import lm_stable_common as S
from lm_common import Sink, Turned, wall

NAME = 'lm-0197_dolocenum'
HX, YB, Y1, Y2, YF = 10.0, -12.5, -6.6, 5.2, 12.5           # the back room with the water, the hall, the front hall
BRICK, WHITE, TILE, WOOD, STONE, RED = 'brick', 'stucco_white', 'tile', 'timber', 'marble', 'brick'
ZH, ZL = 6.6, 4.6                                           # walls of the hall and of the two lower rooms


def shell(s):
    t = 0.6
    for e in (-1, 1):
        for a, b, z in ((YB, Y1, ZL), (Y1, Y2, ZH), (Y2, YF, ZL)):
            s.box(*sorted((e * HX, e * (HX - t))), a + 0.01, b - 0.01, -2.0, z, BRICK, mats={'x' if e > 0 else 'X': WHITE})
    for y, z, dw, dh, m in ((YB, ZL, 0, 0, BRICK), (Y1 - t / 2, ZH, 2.0, 3.0, WHITE), (Y2 - t / 2, ZH, 2.4, 3.2, WHITE), (YF - t, ZL, 2.4, 3.2, BRICK)):
        w = HX - 0.02
        if dw:
            wall(s, -w, w, -2.0, z - 0.02, [(-dw / 2, dw / 2, dh, False)], y, y + t, m)
        else:
            s.box(-w, w, y, y + t, -2.0, z - 0.02, m, mats={'Y': WHITE})
    for a, b, z in ((YB, Y1, ZL), (Y1, Y2, ZH), (Y2, YF, ZL)):
        s.box(-HX + 0.3, HX - 0.3, a + 0.31, b - 0.31, z - 0.4, z - 0.15, WOOD)
        cella.box(s, -HX + 0.62, HX - 0.62, a + 0.62, b - 0.62, 0.0, z - 0.4, cella.ROOM)
    s.box(-HX + 0.3, HX - 0.3, YB + 0.3, YF - 0.05, -1.4, 0.0, STONE, faces='Z')
    I.tiled(s, -HX, HX, YB, Y1 - 0.02, ZL - 0.03, 1.5, 0.45, TILE, BRICK, STONE)
    I.tiled(s, -HX, HX, Y2 + 0.02, YF, ZL - 0.03, 1.7, 0.45, TILE, BRICK, STONE)
    I.tiled(s, -HX, HX, Y1, Y2, ZH - 0.03, 2.6, 0.5, TILE, BRICK, STONE)


def gods(s, y):
    """Jupiter Dolichenus on his bull and his consort on a hind, on one long base against the end wall."""
    s.box(-4.2, 4.2, y - 0.9, y + 0.8, -0.2, 1.25, STONE)
    s.box(-4.3, 4.3, y - 0.95, y + 0.9, 1.23, 1.4, STONE)
    for x, k, a, h in ((1.9, 0.92, 90, 2.1), (-1.9, 0.75, -90, 1.8)):
        S.horse(s, x, y, a, STONE, k=k, z=1.38)
        u = Turned(s, x, y, a)
        if k > 0.9:                                         # horns
            for e in (-1, 1):
                cella.box(u, *sorted((e * 0.08, e * 0.26)), 0.86, 0.94, 2.86, 2.95, STONE)
        cella.figure(s, x, y, 1.38 + 1.18 * k, h, STONE)
    cella.box(s, 2.55, 2.63, y + 0.42, y + 0.5, 3.2, 4.1, RED)                                  # the double axe
    for z in (3.75,):
        cella.box(s, 2.35, 2.83, y + 0.4, y + 0.52, z, z + 0.28, RED)


def build_L0():
    s = Sink()
    shell(s)
    for e in (-1, 1):                                       # red band and benches along the walls of the hall
        a, b = sorted((e * (HX - 0.63), e * (HX - 0.59)))
        s.box(a, b, Y1 + 0.35, Y2 - 0.35, 0.02, 1.5, RED)
        s.box(*sorted((e * (HX - 0.6), e * (HX - 2.2))), Y1 + 0.4, Y2 - 0.4, -0.3, 0.55, WHITE)
        for y in (-3.4, 1.8):
            Q.small_column(s, e * 5.6, y, 0.0, 0.5, 6.2, STONE, STONE)
        s.box(*sorted((e * 1.2, e * 1.65)), YF - 0.1, YF + 0.16, -1.0, 3.2, STONE)
        s.box(*sorted((e * (HX - 0.6), e * (HX - 1.7))), Y2 + 0.5, YF - 0.8, -0.3, 0.5, WHITE)
    s.box(-1.85, 1.85, YF - 0.1, YF + 0.22, 3.18, 3.6, STONE)
    s.prism([(-2.0, 3.58), (2.0, 3.58), (0, 4.4)], YF - 0.1, YF + 0.3, [STONE] * 3, STONE, axis='y')
    gods(s, Y1 + 1.35)
    H.altar(s, 0, 1.2, 1.3, 0.9, 1.2, STONE, step=STONE)
    for x in (-6.4, 6.4):                                   # guests of the house: other gods in the front hall
        s.box(x - 0.4, x + 0.4, 6.4, 7.2, -0.2, 0.9, STONE)
        cella.figure(s, x, 6.8, 0.88, 1.7, STONE)
    # the back room: a basin along the wall, fed from three niches
    Q.frame(s, 6.0, 1.1, 0.35, -0.3, 0.8, STONE, cy=YB + 1.9)
    cella.box(s, -5.7, 5.7, YB + 1.1, YB + 2.7, -0.3, 0.6, 'painted_blue')
    return s


def build_L1():
    s = Sink()
    for a, b, z, r in ((YB, Y1, ZL, 1.5), (Y1, Y2, ZH, 2.6), (Y2, YF, ZL, 1.7)):
        s.box(-HX, HX, a, b, -2.0, z, BRICK)
        I.tiled(s, -HX, HX, a, b, z - 0.03, r, 0.45, TILE, BRICK, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 5000, NAME + '_L1': 150})
