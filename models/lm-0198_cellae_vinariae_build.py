"""lm-0198 Cellae Vinariae Nova et Arruntiana: the wine cellars across the Tiber.

    blender --background --factory-startup --python models/lm-0198_cellae_vinariae_build.py

Builds lm-0198_cellae_vinariae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the site on the ground (Z = 0). +Y is the front with the gate, to the south-west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_horrea_common as L
from lm_common import Sink, wall

NAME = 'lm-0198_cellae_vinariae'
HX, HY = 37.0, 27.0
CX, YX = -11.0, 26.0                                        # the yard with the stores: its middle and half its width
X0, X1 = 15.4, HX                                           # the ground with the buried jars


def jar(s, x, y, k=1.0):
    """The mouth and shoulder of a dolium sunk in the ground."""
    n = 8
    P = lambda r, i, z: (x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z)
    for r0, z0, r1, z1 in ((0.72, -0.1, 0.62, 0.3), (0.62, 0.3, 0.4, 0.46), (0.4, 0.46, 0.46, 0.58)):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            s.poly([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)], (math.cos(a) * (z1 - z0), math.sin(a) * (z1 - z0), r0 - r1), L.TILE)
    s.poly([P(0.46, i, 0.58) for i in range(n)], (0, 0, 1), L.WOOD if k else L.TILE)


def cellar(s, fine=True):
    """The walled ground of the jars: a double row of columns with a roof on one side, a gutter, the jars in rows."""
    s.box(X0 - 0.3, X1 - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, L.STONE, faces='Z')
    for x0, x1, y0, y1 in ((X1 - 0.6, X1, -HY, HY), (X0 - 0.4, X1 - 0.58, -HY, -HY + 0.6)):
        s.box(x0, x1, y0, y1, -4.0, 5.2, L.BRICK)
        s.box(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, 5.18, 5.4, L.STONE)
    m = (X0 + X1) / 2
    wall(s, X0 - 0.4, X1 - 0.58, -4.0, 5.2, [(m - 1.7, m + 1.7, 2.9, True)] if fine else [], HY - 0.6, HY, L.BRICK)
    s.box(X0 - 0.5, X1 - 0.68, HY - 0.7, HY + 0.1, 5.17, 5.39, L.STONE)
    xa, xb = X1 - 7.4, X1 - 4.0                             # the two rows of columns
    if fine:
        for x in (xa, xb):
            for i in range(13):
                Q.small_column(s, x, -HY + 2.2 + 4.1 * i, 0.0, 0.5, 3.9, L.STONE, L.STONE, n=6)
        for i in range(4):
            for j in range(11):
                jar(s, X0 + 2.3 + 2.75 * i, -HY + 4.0 + 4.0 * j + 0.0 * i, (i + j) % 5)
        s.box(X1 - 8.75, X1 - 8.35, -HY + 0.6, HY - 2.0, -0.1, 0.05, L.DARK)
        for y in (-18.0, -6.0, 8.0, 17.0):
            L.pile(s, X1 - 2.7, y, 3, 3)
    for x in (xa, xb):
        s.box(x - 0.3, x + 0.3, -HY + 0.62, HY - 0.62, 3.88, 4.3, L.STONE)
    s.prism([(xa - 0.8, 4.28), (X1 - 0.55, 6.0), (X1 - 0.55, 6.25), (xa - 0.8, 4.5)], -HY + 0.61, HY - 0.61, [L.WOOD, L.BRICK, L.TILE, L.STONE], L.BRICK, axis='y')


def build_L0():
    s = Sink()
    L.yard(s, CX, 0, YX, HY, 7.4, 3.0, 9, 7, ((1, 4, 7), (2, 6), (3,)), gate=4.4, front_n=3, pitch=4.2, low=-4.0)
    cellar(s)
    L.altar(s, CX, 4.0, w=1.5, h=1.7)
    L.cart(s, CX - 5.0, 8.0, 40)
    L.cart(s, 21.5, 23.4, 90)
    L.pile(s, CX + 5.5, 9.0, 5, 3)
    L.pile(s, CX - 8.5, -8.0, 6, 2)
    return s


def build_L1():
    s = Sink()
    L.yard(s, CX, 0, YX, HY, 7.4, 3.0, 9, 7, ((), (), ()), gate=4.4, low=-4.0, far=True)
    cellar(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 18000, NAME + '_L1': 300})
