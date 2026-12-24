"""lm-0007 Basilica Iulia.

    blender --background --factory-startup --python models/lm-0007_basilica_iulia_build.py

Builds lm-0007_basilica_iulia_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the whole footprint (podium and front steps) on the Forum pavement (Z = 0); the hall floor is at +1.5.
+Y is the front, the arcaded Forum side with the steps (heading 28, north-north-east on the plan); +X runs along the
hall towards the Temple of Castor and the Vicus Tuscus (east-south-east), -X towards the Vicus Iugarius.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, wall, column

NAME = 'lm-0007_basilica_iulia'
HX, HY = 50.5, 24.5            # outer half length and half depth (101 by 49 m, Platner and Ashby / Wikipedia)
YO = 0.6                       # footprint centre is 0.6 in front of the hall centre (steps)
ZF = 1.5                       # hall floor
T = 1.8                        # outer wall thickness
WALL_IN = HY - T               # 22.7
NAVE_X, NAVE_Y = 41.0, 8.5     # clear nave 82 by 17 m (82 by 18 on the page; est)
ARC_Y = (8.5, 9.9)             # nave arcade wall
MID_Y = (15.4, 17.0)           # arcade between the two aisles
B1 = ZF + 8.0                  # top of the lower storey 9.5
B2 = B1 + 0.9                  # top of the band 10.4
B3 = B2 + 5.8                  # top of the upper storey 16.2
B4 = B3 + 1.2                  # cornice 17.4
EAVE, RIDGE = 24.0, 28.2       # nave eaves and ridge
LEAN_IN = 20.4                 # lean-to height at the clerestory wall


def arcade(s, axis, a0, a1, c0, c1, nb, open_w, mat, band_mat, lower=(ZF, B1), upper=(B2, B3), engaged=None):
    """Two-storey arcaded wall: nb bays between a0 and a1 along `axis`, thickness c0..c1 across. Piers carry the arches."""
    P = (a1 - a0) / nb
    for (zb, zt, sp) in ((lower[0], lower[1], lower[0] + 4.6), (upper[0], upper[1], upper[0] + 2.5)):
        notches = [(a0 + (i + 0.5) * P - open_w / 2, a0 + (i + 0.5) * P + open_w / 2, sp, True) for i in range(nb)]
        wall(s, a0, a1, zb, zt, notches, c0, c1, mat, axis=axis)
    if axis == 'x':
        s.gbox(a0, a1, c0 - 0.2, c1 + 0.2, B1 - 0.05, B2, band_mat)
    else:
        s.gbox(c0 - 0.2, c1 + 0.2, a0, a1, B1 - 0.05, B2, band_mat)


def podium(s):
    s.gbox(-HX - 0.6, HX + 0.6, -HY - 0.6, HY, 0.0, ZF, 'tufa', top='marble')
    for k in range(1, 6):     # five marble steps of 0.30 along the whole Forum side
        s.step(-HX - 0.6 - 0.01 * k, HX + 0.6 + 0.01 * k, HY - 0.4 - 0.02 * k, HY + 0.6 + 0.36 * (5 - k), 0.0, ZF * k / 5, 'marble')


def outer_ring(s):
    arcade(s, 'x', -HX, HX, WALL_IN, HY, 18, 3.8, 'travertine', 'marble')           # front, Forum
    arcade(s, 'x', -HX, HX, -HY, -WALL_IN, 18, 3.8, 'travertine', 'marble')          # rear
    arcade(s, 'y', -WALL_IN - 0.1, WALL_IN + 0.1, HX - T, HX, 8, 3.8, 'travertine', 'marble')    # east end (Vicus Tuscus)
    arcade(s, 'y', -WALL_IN - 0.1, WALL_IN + 0.1, -HX, -HX + T, 8, 3.8, 'travertine', 'marble')  # west end (Vicus Iugarius)
    # cornice
    s.gbox(-HX - 0.5, HX + 0.5, HY - T, HY + 0.5, B3, B4, 'marble')
    s.gbox(-HX - 0.5, HX + 0.5, -HY - 0.5, -HY + T, B3, B4, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - T), sx * (HX + 0.5)))
        s.gbox(a, b, -HY, HY, B3, B4, 'marble')
    # engaged columns on the Forum front: one on each pier, two storeys
    P = 2 * HX / 18
    for i in range(19):
        x = -HX + i * P
        column(s, x, HY + 0.05, ZF, 1.0, 8.0 - 0.2)
        column(s, x, HY + 0.05, B2, 0.85, B3 - B2 - 0.1)


def aisles(s):
    # arcade between the two aisles, long sides only; the end aisle is one bay deep
    for sy in (-1, 1):
        y0, y1 = sorted((sy * MID_Y[0], sy * MID_Y[1]))
        arcade(s, 'x', -NAVE_X - 7.0, NAVE_X + 7.0, y0, y1, 15, 3.8, 'marble', 'marble')
    # gallery floors over the aisles (travertine slabs)
    for sy in (-1, 1):
        a, b = sorted((sy * 9.5, sy * (WALL_IN + 0.2)))
        s.gbox(-HX + T - 0.2, HX - T + 0.2, a, b, B1 - 0.35, B1 + 0.45, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * (NAVE_X + 0.4), sx * (HX - T + 0.2)))
        s.gbox(a, b, -9.9, 9.9, B1 - 0.35, B1 + 0.45, 'travertine')


def nave(s):
    for sy in (-1, 1):
        y0, y1 = sorted((sy * ARC_Y[0], sy * ARC_Y[1]))
        arcade(s, 'x', -NAVE_X, NAVE_X, y0, y1, 14, 4.2, 'marble', 'marble', upper=(B2, B4))
        # clerestory: a low wall and 14 arched windows a side
        s.gbox(-NAVE_X, NAVE_X, y0 + 0.1 * sy, y1 - 0.1 * sy, B4 - 0.1, 20.75, 'brick')
        P = 2 * NAVE_X / 14
        win = [(-NAVE_X + (i + 0.5) * P - 1.2, -NAVE_X + (i + 0.5) * P + 1.2, 22.0, True) for i in range(14)]
        wall(s, -NAVE_X + 0.3, NAVE_X - 0.3, 20.6, EAVE, win, y0 + 0.1 * sy, y1 - 0.1 * sy, 'brick')
    for sx in (-1, 1):   # nave end walls and gables
        a, b = sorted((sx * NAVE_X, sx * (NAVE_X + 1.6)))
        s.gbox(a, b, -9.9, 9.9, ZF - 0.1, EAVE, 'brick')
        s.prism([(-9.9, EAVE - 0.05), (9.9, EAVE - 0.05), (0.0, RIDGE - 0.4)], a, b, 'brick', 'brick', axis='x')
    # gable roof (a closed wedge; its underside is hidden)
    s.prism([(-10.7, EAVE - 0.4), (10.7, EAVE - 0.4), (0.0, RIDGE)], -NAVE_X - 1.9, NAVE_X + 1.9, ['tile', 'tile', 'tile'], 'tile', axis='x')


def lean_tos(s):
    ex = HX + 0.5
    for sy in (-1, 1):   # long sides: a wedge from the cornice rising to the clerestory wall
        sec = [(sy * (HY + 0.4), B4 - 0.1), (sy * (HY + 0.4), B4 + 0.5), (sy * 9.4, LEAN_IN), (sy * 9.4, B4 - 0.1)]
        s.prism(sec, -ex, ex, ['tile'] * 4, 'tile', axis='x')
    for sx in (-1, 1):   # end aisles
        sec = [(sx * (HX + 0.4), B4 - 0.1), (sx * (HX + 0.4), B4 + 0.5), (sx * (NAVE_X + 0.2), LEAN_IN), (sx * (NAVE_X + 0.2), B4 - 0.1)]
        s.prism(sec, -9.4, 9.4, ['tile'] * 4, 'tile', axis='y')


def build_L0():
    s = Sink(off=(0, -YO))
    podium(s)
    outer_ring(s)
    aisles(s)
    nave(s)
    lean_tos(s)
    return s


def build_L1():
    s = Sink(off=(0, -YO))
    podium(s)
    s.gbox(-HX, HX, -HY, HY, ZF - 0.1, B4, 'travertine')
    s.gbox(-NAVE_X - 1.6, NAVE_X + 1.6, -9.9, 9.9, B4 - 0.1, EAVE, 'brick')
    s.prism([(-10.7, EAVE - 0.4), (10.7, EAVE - 0.4), (0.0, RIDGE)], -NAVE_X - 1.9, NAVE_X + 1.9, ['tile', 'tile', 'tile'], 'tile', axis='x')
    lean_tos(s)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
