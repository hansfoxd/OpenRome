"""lm-0178 Area Radicaria: the walled market place for vegetables by the Via Appia, outside the Porta Capena.

    blender --background --factory-startup --python models/lm-0178_area_radicaria_build.py

Builds lm-0178_area_radicaria_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the plot on the ground (Z = 0). +Y is the side on the Via Appia, with the shops and the gate.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_horrea_common as W
import lm_insula_common as I
import lm_shrine_common as H
from lm_common import Sink, Turned, wall
C.kit_common.PALETTE.update({'crop_green': 0x7f9440})

NAME = 'lm-0178_area_radicaria'
HX, HY = 24.0, 18.0
SHOP, ROOM = 6.0, 7.0                                       # depth of the shops on the road, of the rooms on the left
TOP, SIDE = 5.2, 4.2
BRICK, STONE, WALL, TILE, WOOD, LEAF = 'brick', 'travertine', 'stucco_white', 'tile', 'timber', 'crop_green'
GATE = 2.6
W.WOOD = WOOD


def shell(s, fine=True):
    f = K.Xf(s, p=(0, HY))
    for x0, x1, n in ((-HX, -GATE, 5), (GATE, HX, 5)):
        if fine:
            I.rooms(f, x0, x1, n, SHOP, 3.6, TOP, 2.7, 2.6, BRICK, WALL, STONE, back=0.5, thick=0.5)
        else:
            f.box(x0, x1, -SHOP, 0.0, -1.0, TOP, BRICK)
        I.tiled(s, x0, x1, HY - SHOP, HY, TOP - 0.03, 1.8, 0.4, tile=TILE, gable=BRICK, under=WOOD)
    s.box(-GATE - 0.05, GATE + 0.05, HY - 0.6, HY - 0.05, 3.4, TOP + 0.8, BRICK)
    s.prism([(-GATE - 0.3, TOP + 0.78), (GATE + 0.3, TOP + 0.78), (0, TOP + 2.0)], HY - 0.8, HY + 0.15, [STONE, TILE, TILE], BRICK, axis='y')
    g = K.Xf(s, p=(-HX + ROOM, 0), ex=(0, -1), ey=(1, 0))   # rooms along the left side, the third one a chapel
    y0, y1 = -(HY - SHOP - 0.02), HY
    if fine:
        I.rooms(g, y0, y1, 5, ROOM, 3.2, SIDE, 2.2, 2.4, BRICK, WALL, STONE, back=0.5, thick=0.5)
    else:
        g.box(y0, y1, -ROOM, 0.0, -1.0, SIDE, BRICK)
    I.tiled(s, -HX, -HX + ROOM, -HY, HY - SHOP - 0.05, SIDE - 0.03, 1.8, 0.4, tile=TILE, gable=BRICK, under=WOOD, axis='y')
    s.box(-HX + ROOM - 0.1, HX, -HY, -HY + 0.55, -1.0, 3.2, BRICK)
    s.box(HX - 0.55, HX - 0.01, -HY + 0.02, HY - SHOP + 0.1, -1.0, 3.18, BRICK)
    s.box(-HX + ROOM - 0.15, HX + 0.08, -HY - 0.08, -HY + 0.63, 3.16, 3.32, STONE)
    s.box(HX - 0.63, HX + 0.07, -HY + 0.6, HY - SHOP + 0.05, 3.15, 3.31, STONE)


def stall(s, x, y, a, k):
    """A table under an awning, heaped with roots and leaves."""
    t = Turned(s, x, y, a)
    cella.box(t, -1.5, 1.5, -0.45, 0.45, 0.72, 0.8, WOOD)
    for u in (-1.4, 1.3):
        cella.box(t, u, u + 0.1, -0.4, 0.4, 0.0, 0.74, WOOD)
        cella.box(t, u, u + 0.08, -0.55, -0.47, 0.0, 2.3, WOOD)
        cella.box(t, u, u + 0.08, 0.95, 1.03, 0.0, 2.0, WOOD)
    t.poly([(-1.6, -0.7, 2.34), (1.6, -0.7, 2.34), (1.6, 1.15, 1.98), (-1.6, 1.15, 1.98)], (0, 0.36, 1.85), WALL if k % 2 else TILE)
    t.poly([(-1.6, -0.7, 2.32), (1.6, -0.7, 2.32), (1.6, 1.15, 1.96), (-1.6, 1.15, 1.96)], (0, -0.36, -1.85), WALL)
    for i in range(4):
        cella.drum(t, -1.08 + 0.72 * i, 0.0, 0.31, 0.12, 0.79, 1.06, (LEAF, TILE, LEAF, WALL)[(i + k) % 4], 6)
    for i in range(2):                                      # baskets on the ground
        cella.drum(t, -0.8 + 1.5 * i, 0.85, 0.2, 0.28, 0.0, 0.36, WOOD, 7)
        cella.drum(t, -0.8 + 1.5 * i, 0.85, 0.26, 0.08, 0.34, 0.55, LEAF if (i + k) % 2 else TILE, 6)


def build_L0():
    s = Sink()
    shell(s)
    s.box(-GATE - 0.05, GATE + 0.05, HY - SHOP, HY - 0.02, -0.9, 0.05, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * (GATE - 0.35), e * (GATE + 0.05))), HY - 0.75, HY + 0.12, -0.8, 3.5, STONE)
    s.box(-GATE - 0.1, GATE + 0.1, HY - 0.72, HY + 0.1, 3.38, 3.85, STONE)
    k = 0
    for y in (-11.5, -4.5, 2.5):
        for x in (-9.5, -4.0, 6.5, 12.5, 18.5):
            stall(s, x, y, 0 if k % 2 else 180, k)
            k += 1
    W.cart(s, 1.6, -13.0, 20)
    W.cart(s, 1.2, 8.6, 200)
    H.altar(s, -HX + 2.6, -3.0, 0.9, 0.9, 1.1, STONE, step=STONE, z=0.05)
    for x0, x1, y0, y1 in ((20.0, 22.6, 6.0, 6.35), (20.0, 22.6, 9.6, 9.95), (20.0, 20.35, 6.3, 9.65), (22.25, 22.6, 6.3, 9.65)):    # trough for washing the greens
        s.box(x0, x1, y0, y1, -0.3, 0.7, STONE)
    s.box(20.3, 22.3, 6.3, 9.65, -0.3, 0.52, WALL)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 400})
