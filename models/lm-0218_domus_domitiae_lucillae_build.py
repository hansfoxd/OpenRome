"""lm-0218 Domus Domitiae Lucillae: the house on the Caelian where the mother of Marcus Aurelius lived, with two courts and a row of shops.

    blender --background --factory-startup --python models/lm-0218_domus_domitiae_lucillae_build.py

Builds lm-0218_domus_domitiae_lucillae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the house on the floor of its courts (Z = 0). +Y is the front with the shops on the street.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
C.kit_common.PALETTE.setdefault('shadow', 0x2a2622)
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
from lm_common import Sink, wall

NAME = 'lm-0218_domus_domitiae_lucillae'
HX, HY = 31.0, 13.0
YF, YB = 7.0, -8.0                                          # the courts lie between the front and the back range
XE, XM = 26.5, 4.5                                          # and between the end wings and the row of small rooms in the middle
CXM, CHX = (XE + XM) / 2, (XE - XM) / 2
CY, CHY = (YF + YB) / 2, (YF - YB) / 2
GO = 1.5                                                    # half width of the corridor
H, EAVE, TOP = 4.0, 5.3, 8.6                                # ceilings, eaves of the low wings, eaves of the front range
LOW = -3.0
WALL, STONE, TILE, RED, DARK, WATER = 'stucco_white', 'travertine', 'tile', 'painted_red', 'shadow', 'water'


def front(s):
    """Seven shops on either side of the entrance, flats above them."""
    f = K.Xf(s, p=(0, HY))
    for a, b in ((-HX + 0.01, -GO - 0.4), (GO + 0.4, HX - 0.01)):
        mid = I.rooms(f, a, b, 7, 5.1, H - 0.4, EAVE - 0.05, 2.5, 2.7, WALL, WALL, STONE)
        for i, m in enumerate(mid):
            f.box(m - 1.5, m + 1.5, -0.05, 0.08, 2.7, 2.98, STONE, faces='xXYZz')
            f.box(m - 1.1, m + 0.2, -1.6, -1.0, 0.0, 0.95, STONE)
            if i % 2:
                for k in range(3):
                    cella.drum(f, m - 0.8 + 0.75 * k, -4.0, 0.0, 0.2, 0.0, 0.75, TILE, n=6)
        I.windows(f, a, b, 8, 6.0, 1.05, 1.5, pane=DARK, shutter=TILE)
    f.box(-HX - 0.05, HX + 0.05, -0.05, 0.14, EAVE - 0.05, EAVE + 0.17, STONE, faces='xXYZz')
    for e in (-1, 1):                                       # the door
        f.box(*sorted((e * GO, e * (GO + 0.45))), -0.3, 0.2, -0.6, 3.6, STONE)
    f.box(-GO - 0.6, GO + 0.6, -0.3, 0.28, 3.58, 4.05, STONE)
    f.box(-GO - 0.5, GO + 0.5, -0.2, 0.7, -0.8, 0.03, STONE)


def spine(s):
    """The corridor from the street, with small rooms on both sides that open on the courts."""
    for e in (-1, 1):
        g = K.Xf(s, p=(e * XM, 0), ex=(0, -e), ey=(e, 0))
        for y0, y1 in ((1.4, YF + 0.02), (YB - 0.02, -1.4)):
            I.rooms(g, *sorted((-e * y0, -e * y1)), 2, XM - GO, H - 0.4, EAVE - 0.03, 1.2, 2.4, WALL, RED, STONE, back=0.4, thick=0.4, party=0.35)
        wall(g, -1.45, 1.45, -0.4, EAVE - 0.04, [(-1.0, 1.0, 2.6, True)], -0.45, -0.01, WALL)
    s.box(-XM + 0.3, XM - 0.3, YB + 0.02, YF - 0.02, H - 0.42, H - 0.2, WALL)
    s.box(-XM + 0.35, XM - 0.35, YB, YB + 0.4, -0.4, H - 0.3, WALL, mats={'Y': RED})
    cella.box(s, -GO, GO, YB + 0.4, HY - 0.4, 0.05, H - 0.42, cella.ROOM)


def corridor_front(s):
    """The front range beside the corridor: walls left and right, a ceiling over it."""
    for e in (-1, 1):
        s.box(*sorted((e * GO, e * (HX - 0.02))), YF, HY - 5.0, -0.5, EAVE - 0.02, WALL, mats={('x' if e > 0 else 'X'): RED})
        s.box(*sorted((e * GO, e * (GO + 0.42))), HY - 5.05, HY - 0.05, -0.5, EAVE - 0.03, WALL, mats={('x' if e > 0 else 'X'): RED})
    s.box(-GO - 0.05, GO + 0.05, YF - 0.05, HY - 0.05, H - 0.42, EAVE - 0.04, WALL)


def courts(s, fine=True):
    k = 2.7
    for e in (-1, 1):
        cx = e * CXM
        Q.shed(s, (CHX - k - 0.4, CHY - k - 0.4, 3.6), (CHX + 0.02, CHY + 0.02, 4.6), 0.18, TILE, STONE, WALL, cx=cx, cy=CY)
        Q.frame(s, CHX - k + 0.25, CHY - k + 0.25, 0.5, 3.1, 3.5, WALL, cx=cx, cy=CY)
        if fine:
            Q.frame(s, CHX + 0.02, CHY + 0.02, k + 0.35, -0.4, 0.14, STONE, cx=cx, cy=CY)
            for x, y, i in Q.along(CHX - k, CHY - k, 2.75, cx=cx, cy=CY):
                Q.small_column(s, x, y, 0.13, 0.42, 2.98, WALL, WALL)
    if not fine:
        return
    for i, x in enumerate((CXM - 3.9, CXM + 3.9)):          # two basins of the east court, joined by a pipe
        a, b, c, d = x - 2.4, x + 2.4, CY - 1.5, CY + 1.5
        for p in ((a, b, c, c + 0.3), (a, b, d - 0.3, d), (a, a + 0.3, c + 0.02, d - 0.02), (b - 0.3, b, c + 0.02, d - 0.02)):
            s.box(*p, -0.3, 0.4, STONE)
        s.box(a + 0.25, b - 0.25, c + 0.25, d - 0.25, -0.3, 0.28, WATER)
    s.box(CXM - 1.55, CXM + 1.55, CY - 0.07, CY + 0.07, 0.0, 0.14, DARK)
    s.box(-CXM - 0.7, -CXM + 0.7, CY - 0.7, CY + 0.7, -0.2, 0.2, STONE)                                # an altar in the garden court
    s.box(-CXM - 0.45, -CXM + 0.45, CY - 0.4, CY + 0.4, 0.18, 1.1, STONE)
    s.box(-CXM - 0.55, -CXM + 0.55, CY - 0.5, CY + 0.5, 1.08, 1.25, STONE)


def back(s):
    """Reception rooms behind each court, their walls red, and a wall with arches that holds the terrace."""
    for e in (-1, 1):
        g = K.Xf(s, p=(e * CXM, YB))
        I.rooms(g, -CHX - 0.02, CHX + 0.02, 3, 4.98, H - 0.3, EAVE - 0.02, 3.2, 2.9, WALL, RED, STONE, back=0.6, thick=0.5)
    s.box(-XM - 0.02, XM + 0.02, -HY + 0.02, YB + 0.02, -0.5, EAVE - 0.03, WALL)
    f = K.Xf(s, p=(0, -HY), ex=(-1, 0), ey=(0, -1))
    I.windows(f, -HX + 0.6, HX - 0.6, 14, 2.9, 0.9, 1.0, pane=DARK)
    f.box(-HX - 0.05, HX + 0.05, -0.05, 0.15, -0.2, 0.05, STONE, faces='xXYZz')
    for e in (-1, 1):
        g = K.Xf(s, p=(e * HX, 0), ex=(0, -e), ey=(e, 0))
        I.windows(g, -HY + 0.6, HY - 0.6, 7, 2.9, 0.9, 1.0, pane=DARK)
        I.windows(g, *sorted((-e * (YF + 0.4), -e * (HY - 0.4))), 2, 6.0, 1.0, 1.5, pane=DARK)


def build_L0():
    s = Sink()
    s.box(-HX, HX, -HY, HY, LOW, 0.0, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * XE, e * (HX - 0.01))), -HY + 0.01, YF + 0.02, -0.5, EAVE, WALL, mats={('x' if e > 0 else 'X'): RED})
        I.tiled(s, *sorted((e * XE, e * HX)), -HY, YF + 1.5, EAVE - 0.03, 1.2, 0.4, tile=TILE, gable=WALL, under=STONE, axis='y')
    roofs(s)
    corridor_front(s)
    front(s)
    spine(s)
    courts(s)
    back(s)
    return s


def roofs(s):
    s.box(-HX, HX, YF - 0.01, HY, EAVE - 0.1, TOP, WALL)
    I.tiled(s, -HX, HX, YF, HY, TOP - 0.03, 1.8, 0.5, tile=TILE, gable=WALL, under=STONE)
    I.tiled(s, -XE - 0.3, XE + 0.3, -HY, YB, EAVE - 0.05, 1.3, 0.4, tile=TILE, gable=WALL, under=STONE)
    I.tiled(s, -XM, XM, YB - 1.2, YF + 1.0, EAVE - 0.04, 1.9, 0.35, tile=TILE, gable=WALL, under=STONE, axis='y')


def build_L1():
    s = Sink()
    s.box(-HX, HX, -HY, HY, LOW, 0.0, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * XE, e * (HX - 0.01))), -HY + 0.01, YF + 0.02, -0.5, EAVE, WALL)
        I.tiled(s, *sorted((e * XE, e * HX)), -HY, YF + 1.5, EAVE - 0.03, 1.2, 0.4, tile=TILE, gable=WALL, under=STONE, axis='y')
    roofs(s)
    s.box(-HX + 0.02, HX - 0.02, YF, HY - 0.02, -0.5, EAVE, WALL)
    s.box(-XE - 0.02, XE + 0.02, -HY + 0.02, YB, -0.5, EAVE - 0.02, WALL)
    s.box(-XM, XM, YB - 0.02, YF + 0.02, -0.5, EAVE - 0.03, WALL)
    courts(s, False)
    f = K.Xf(s, p=(0, HY))
    for i in range(12):
        x = -HX + 2 * HX * (i + 0.5) / 12
        f.box(x - 1.2, x + 1.2, -0.05, 0.05, 0.1, 2.7, DARK, faces='xXYZ')
        f.box(x - 0.6, x + 0.6, -0.05, 0.05, 6.0, 7.5, DARK, faces='xXYZ')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 13000, NAME + '_L1': 1000})
