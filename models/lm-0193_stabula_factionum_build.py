"""lm-0193 Stabula factionum: the stables of the chariot teams, home of the Greens and their neighbours the Blues.

    blender --background --factory-startup --python models/lm-0193_stabula_factionum_build.py

Builds lm-0193_stabula_factionum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the yard on the ground (Z = 0). +Y is the front with the gate, to the south-west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
import lm_stable_common as S
from lm_common import Sink, Turned, wall

NAME = 'lm-0193_stabula_factionum'
HX, HY, DEEP = 40.0, 31.0, 7.4
YB = 22.0                                                   # yard side of the house over the gate
BRICK, TILE, WOOD, STONE, GREENS, BLUES = 'brick', 'tile', 'timber', 'travertine', 'painted_green', 'painted_blue'
GATE = 2.3
C.kit_common.PALETTE.update({'painted_green': 0x5f7a58, 'painted_blue': 0x56789a})


def house(s, fine=True):
    """The front range with two floors: the gate in the middle, club rooms towards the yard."""
    top = 8.2
    if not fine:
        s.box(-HX, HX, YB, HY, -1.5, top, BRICK)
    else:
        wall(s, -HX, HX, -1.5, top, [(-GATE, GATE, 3.0, True)], HY - 0.8, HY, BRICK)
        for e in (-1, 1):
            s.box(*sorted((e * (GATE + 0.02), e * (GATE + 0.6))), YB + 0.5, HY - 0.7, -1.5, top - 0.02, BRICK)
            s.box(*sorted((e * (HX - 0.6), e * HX)), YB, HY - 0.75, -1.5, top - 0.02, BRICK)
            s.box(*sorted((e * GATE, e * (GATE + 0.55))), HY - 0.1, HY + 0.2, -1.0, 5.6, STONE)
        s.box(-GATE - 0.9, GATE + 0.9, HY - 0.1, HY + 0.3, 5.58, 6.1, STONE)
        s.box(-HX + 0.05, HX - 0.05, YB + 0.05, HY - 0.7, 5.35, 5.65, WOOD)
        s.box(-GATE - 0.1, GATE + 0.1, YB + 0.1, HY + 0.5, -1.0, 0.03, STONE)
        for a, b, colour in ((-HX + 0.6, -GATE - 0.6, GREENS), (GATE + 0.6, HX - 0.6, BLUES)):
            g = K.Xf(s, p=(0, YB), ex=(-1, 0), ey=(0, -1))
            I.rooms(g, -b, -a, 5, HY - YB - 0.75, 4.4, 5.4, 2.0, 2.7, BRICK, STONE, STONE, back=0.3, thick=0.5, base=-1.5)
            g.box(-b, -a, -0.55, -0.02, 5.38, top - 0.01, BRICK)
            I.windows(g, -b, -a, 8, 6.2, 1.1, 1.3, pane=WOOD, sill=STONE)
            g.box(-b, -a, -0.05, 0.07, 3.3, 3.75, colour, faces='xXYZz')
            f = K.Xf(s, p=(0, HY), ex=(1, 0), ey=(0, 1))
            I.windows(f, a + 0.5, b - 0.5, 8, 6.2, 1.1, 1.3, pane=WOOD, sill=STONE)
            I.windows(f, a + 0.5, b - 0.5, 8, 2.6, 0.8, 0.9, pane=WOOD, sill=STONE)
            f.box(a, b, -0.05, 0.07, 4.6, 5.05, colour, faces='xXYZz')
    I.tiled(s, -HX, HX, YB, HY, top - 0.02, 2.3, 0.6, TILE, BRICK, STONE)


def wing(s, i, n, colour, horses):
    """A row of stalls that open on the yard."""
    o = Q.SIDES[i]
    k = (HX if i != 3 else HY) - DEEP
    h0, h1 = {0: (-HY + DEEP, YB), 2: (-YB, HY - DEEP), 3: (-HX + DEEP, HX - DEEP)}[i]
    g = K.Xf(s, p=(o[0] * k, o[1] * k), ex=(-o[1], o[0]), ey=(-o[0], -o[1]))
    mid = I.rooms(g, h0, h1, n, DEEP, 3.7, 4.5, 2.5, 2.9, BRICK, STONE, STONE, back=0.6, thick=0.5, base=-1.5)
    g.box(h0 + 0.02, h1 - 0.02, -0.05, 0.08, 3.15, 3.65, colour, faces='xXYZz')
    for j, x in enumerate(mid):
        g.box(x - 1.0, x + 1.0, -DEEP + 0.55, -DEEP + 1.0, 0.0, 1.0, WOOD)                      # the manger
        if j % 4 != 1:                                      # a bar across the stall
            g.box(x - 1.27, x + 1.27, -0.32, -0.22, 0.95, 1.07, WOOD)
        if horses and j % 3 != 2:
            u = Turned(g, x + 0.35 * (-1) ** j, -DEEP + 2.6, 170 + 13 * (j % 4))
            S.horse(u, 0, 0, 0, WOOD if j % 2 else STONE)


def build_L0():
    s = Sink()
    house(s)
    wing(s, 2, 12, GREENS, True)
    wing(s, 0, 12, BLUES, True)
    wing(s, 3, 14, BRICK, True)
    for e in (-1, 1):                                       # corners of the yard: hay lofts
        s.box(*sorted((e * (HX - DEEP - 0.02), e * HX)), -HY, -HY + DEEP + 0.02, -1.5, 4.48, BRICK)
    Q.shed(s, (HX - DEEP - 0.9, HY - DEEP - 0.9, 4.55), (HX + 0.35, HY + 0.35, 6.5), 0.25, TILE, WOOD, STONE, sides=(0, 2, 3))
    Q.frame(s, HX - 0.02, HY - 0.02, 0.6, 4.4, 6.2, BRICK, sides=(0, 2, 3))
    for e in (-1, 1):
        s.box(*sorted((e * (HX - DEEP - 0.9), e * (HX + 0.3))), YB - 0.3, YB + 0.3, 4.44, 6.6, BRICK)
    # the yard: troughs, chariots, a pair of horses led out, a post with palms of victory
    S.trough(s, -5.0, 5.0, -13.2, -12.0, STONE, BLUES)
    S.racer(s, -12.0, 6.0, 25, WOOD, GREENS)
    S.racer(s, -8.5, 1.0, -10, WOOD, GREENS)
    S.racer(s, 11.0, 5.0, -30, WOOD, BLUES)
    for x, y, a, m in ((-14.0, -4.0, 60, WOOD), (-12.2, -5.4, 60, STONE), (13.0, -4.5, -75, WOOD), (14.0, -2.7, -75, WOOD), (-2.0, -11.2, 185, STONE)):
        S.horse(s, x, y, a, m, graze=a == 185)
    for e, m in ((-1, GREENS), (1, BLUES)):
        cella.box(s, e * 5.6 - 0.45, e * 5.6 + 0.45, 13.6, 14.5, -0.2, 1.0, STONE)
        cella.drum(s, e * 5.6, 14.05, 0.06, 0.05, 0.98, 4.2, WOOD, 6)
        cella.box(s, e * 5.6 - 0.03, e * 5.6 + 1.3, 14.02, 14.08, 3.1, 4.1, m)
    return s


def build_L1():
    s = Sink()
    house(s, False)
    Q.frame(s, HX, HY, DEEP, -1.5, 4.5, BRICK, sides=(0, 2, 3), faces='oitb')
    Q.shed(s, (HX - DEEP - 0.9, HY - DEEP - 0.9, 4.55), (HX + 0.35, HY + 0.35, 6.5), 0.25, TILE, WOOD, STONE, sides=(0, 2, 3))
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 16000, NAME + '_L1': 300})
