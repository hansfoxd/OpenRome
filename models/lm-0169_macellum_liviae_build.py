"""lm-0169 Macellum Liviae: the market that Augustus named after Livia, outside the Esquiline Gate.

    blender --background --factory-startup --python models/lm-0169_macellum_liviae_build.py

Builds lm-0169_macellum_liviae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court on the ground (Z = 0). +Y is the short south side with the gate, towards the road from the Porta Esquilina.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_horrea_common as W
from lm_common import Sink, Turned

NAME = 'lm-0169_macellum_liviae'
HX, HY = 21.5, 49.0                                         # over the outer walls; the court inside the walk is 25 by 80
OPENED = ({1, 4, 7, 9, 13, 16, 18}, {2, 5, 8, 11, 14, 17}, {1, 3})


def stall(s, x, y, deg, kind):
    """A counter under an awning on four poles, with what it sells."""
    t = Turned(s, x, y, deg)
    b = lambda *a: cella.box(t, *a)
    b(-1.6, 1.6, -0.45, 0.45, 0.0, 0.92, W.WOOD)
    b(-1.7, 1.7, -0.55, 0.55, 0.9, 1.0, W.STONE)
    for e in (-1, 1):
        for y0 in (-1.1, 0.8):
            b(e * 1.65 - 0.05, e * 1.65 + 0.05, y0, y0 + 0.1, 0.0, 2.6 if y0 < 0 else 2.25, W.WOOD)
    q = [(-1.85, -1.3, 2.66), (1.85, -1.3, 2.66), (1.85, 1.2, 2.2), (-1.85, 1.2, 2.2)]
    t.poly(q, (0, 0.18, 1), W.NET)
    t.poly([(u, v, z - 0.05) for u, v, z in q], (0, -0.18, -1), W.NET)
    for i in range(5):
        u = -1.3 + 0.65 * i
        if kind == 0:
            cella.drum(t, u, 0, 0.2, 0.27, 0.99, 1.2, W.TILE, 7)
        elif kind == 1:
            b(u - 0.24, u + 0.24, -0.35, 0.35, 0.99, 1.16, W.TILE if i % 2 else W.WOOD)
        else:
            cella.drum(t, u, 0, 0.13, 0.2, 0.99, 1.45, W.TILE, 6)


def fountain(s):
    K.revolve(s, [(0, -0.6), (3.7, -0.6), (3.7, 0.18), (3.2, 0.18), (3.2, 0.85), (2.75, 0.85), (2.75, 0.3), (0, 0.3)], W.STONE, sides=20)
    K.revolve(s, [(0, 0.28), (2.78, 0.28), (2.78, 0.62), (0, 0.62)], W.DARK, sides=20)
    cella.drum(s, 0, 0, 0.35, 0.28, 0.3, 1.7, W.STONE, 8)
    K.revolve(s, [(0, 1.65), (0.35, 1.65), (1.05, 1.95), (1.05, 2.05), (0, 2.0)], W.STONE, sides=12)
    cella.figure(Turned(s, 0, 0), 0, 0, 1.98, 1.7, W.STONE)


def build_L0():
    s = Sink()
    W.yard(s, 0, 0, HX, HY, 5.0, 4.0, 20, 6, OPENED, pitch=3.65)
    fountain(s)
    k = 0
    for y in (-33, -25, -17, -9, 9, 17, 25, 33):
        for e in (-1, 1):
            if (k * 5) % 7 != 6:
                stall(s, e * 7.2, y + 1.2 * ((k * 3) % 3 - 1), 90 * e, k % 3)
            k += 1
    for x, y in ((-1.4, -28), (0.6, 21)):
        W.pile(s, x, y, 4, 2)
    W.cart(s, 1.0, -16, 15)
    return s


def build_L1():
    s = Sink()
    W.yard(s, 0, 0, HX, HY, 5.0, 4.0, 20, 6, OPENED, far=True)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 40000, NAME + '_L1': 1200})
