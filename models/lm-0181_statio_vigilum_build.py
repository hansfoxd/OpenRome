"""lm-0181 Statio Vigilum: a barracks of the city's fire brigade; stands for the stations of the first, fourth and fifth cohorts.

    blender --background --factory-startup --python models/lm-0181_statio_vigilum_build.py

Builds lm-0181_statio_vigilum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court on the ground (Z = 0). +Y is the short side with the main gate.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_figures as FG
import lm_insula_common as I
import lm_shrine_common as H
from lm_common import Sink, Turned, wall

NAME = 'lm-0181_statio_vigilum'
BRICK, STONE, WALL, TILE, WOOD, DARK = 'brick', 'travertine', 'stucco_white', 'tile', 'timber', 'basalt_dark'


def block(s, HX, HY, deep, walk, gate, floors, low=4.4, pitch=4.2, fine=True, back=None):
    """Four wings round a court: rooms `deep` behind an arcade `walk` wide, upper floors over both, a gate in the +Y side.
    `back` = (width, height) of an opening in the arcade before the chapel on the -Y side."""
    ix, iy = HX - deep, HY - deep                           # fronts of the rooms
    kx, ky = ix - walk, iy - walk                           # the arcade
    top = low + 3.4 * (floors - 1)
    Q.frame(s, HX, HY, deep + walk, low, top, BRICK, faces='oitb')
    Q.frame(s, HX - 0.01, HY - 0.01, 0.6, -1.0, low + 0.02, BRICK, sides=(0, 2, 3))
    wall(s, -HX + 0.01, HX - 0.01, -1.0, low + 0.02, [(-gate / 2, gate / 2, 2.4, True)] if fine else [], HY - 0.6, HY, BRICK)
    Q.shed(s, (kx - 0.45, ky - 0.45, top + 0.1), (HX + 0.4, HY + 0.4, top + 1.7), 0.22, TILE, WOOD, STONE)
    Q.frame(s, HX - 0.05, HY - 0.05, 0.6, top - 0.05, top + 1.45, BRICK)
    for i, (h, k, o) in enumerate(((ky, kx, (1, 0)), (kx, ky, (0, 1)), (ky, kx, (-1, 0)), (kx, ky, (0, -1)))):
        g = K.Xf(s, p=(o[0] * k, o[1] * k), ex=(-o[1], o[0]), ey=(o[0], o[1]))
        n = max(1, round(2 * h / pitch))
        n += 1 - n % 2 if i in (1, 3) else 0                # an arch, not a pier, in the middle of the short sides
        b = 2 * h / n
        wall(g, -h - 0.3 + 0.01 * i, h + 0.3 - 0.01 * i, -1.0, low + 0.03 + 0.004 * i, [(-h + b * j + 0.4, -h + b * (j + 1) - 0.4, 2.45, True) for j in range(n)] if fine else [], -0.3, 0.3, BRICK)
    if not fine:
        return ix, iy, kx, ky, top
    for i, (h, k, o) in enumerate(((iy, ix, (1, 0)), (ix, iy, (0, 1)), (iy, ix, (-1, 0)), (ix, iy, (0, -1)))):
        g = K.Xf(s, p=(o[0] * k, o[1] * k), ex=(o[1], -o[0]), ey=(-o[0], -o[1]))
        parts = [(-h, h)]
        if i == 1:
            parts = [(-h, -gate / 2 - 0.5), (gate / 2 + 0.5, h)]
        if i == 3 and back:
            parts = [(-h, -back / 2), (back / 2, h)]
        for a, b in parts:
            n = max(1, round((b - a) / 4.4))
            I.rooms(g, a, b, n, deep - 0.3, 3.4, low + 0.01, 1.3, 2.3, WALL, WALL, STONE, back=0.35, thick=0.4)
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -0.9, 0.03, STONE, faces='Z')
    s.box(-gate / 2 - 0.05, gate / 2 + 0.05, HY - 0.65, HY + 0.3, -0.9, 0.04, STONE)
    for e in (-1, 1):                                       # the posts of the gate
        s.box(*sorted((e * gate / 2, e * (gate / 2 + 0.55))), HY - 0.1, HY + 0.16, -0.9, 4.0, STONE)
        s.box(*sorted((e * (gate / 2), e * (gate / 2 + 0.5))), iy + 0.0, HY - 0.5, -0.9, low - 0.01, WALL)
    s.box(-gate / 2 - 0.7, gate / 2 + 0.7, HY - 0.1, HY + 0.24, 3.98, 4.4, STONE)
    for f in range(1, floors):                              # windows on the street and the court
        z = low + 0.9 + 3.4 * (f - 1)
        for i, (h, k, o, c) in enumerate(((HY, HX, (1, 0), kx), (HX, HY, (0, 1), ky), (HY, HX, (-1, 0), kx), (HX, HY, (0, -1), ky))):
            g = K.Xf(s, p=(o[0] * k, o[1] * k), ex=(o[1], -o[0]), ey=(o[0], o[1]))
            I.windows(g, -h + 1.0, h - 1.0, max(2, round(2 * h / 5.0)), z, 0.95, 1.4, pane=DARK, sill=STONE)
            q = K.Xf(s, p=(o[0] * c, o[1] * c), ex=(-o[1], o[0]), ey=(-o[0], -o[1]))
            w = kx if i in (1, 3) else ky
            I.windows(q, -w + 0.3, w - 0.3, max(2, round(2 * w / 4.2)), z, 1.0, 1.6, pane=DARK, sill=STONE)
    return ix, iy, kx, ky, top


def fountain(s, x, y, r=1.7):
    """A six-sided basin of brick with water in it."""
    P = lambda q, i: (x + q * math.cos(math.pi * i / 3), y + q * math.sin(math.pi * i / 3))
    K.revolve(s, [(r - 0.35, -0.3), (r, -0.3), (r, 0.75), (r - 0.35, 0.75)], [BRICK, BRICK, STONE, STONE], sides=6, cx=x, cy=y)
    K.slab_poly(s, [P(r - 0.32, i) for i in range(6)], -0.3, 0.55, DARK, DARK)


def engine(s, x, y, a=0.0):
    """A sipho: the two-cylinder pump on its cart, with its beam and its spout."""
    t = Turned(s, x, y, a)
    cella.box(t, -0.55, 0.55, -1.0, 1.0, 0.45, 0.58, WOOD)
    for e in (-1, 1):
        for v in (-0.65, 0.65):
            cella.box(t, *sorted((e * 0.58, e * 0.68)), v - 0.32, v + 0.32, 0.0, 0.64, WOOD)
        cella.drum(t, 0, e * 0.38, 0.17, 0.17, 0.57, 1.15, DARK, 8)
        cella.box(t, -0.03, 0.03, e * 0.38 - 0.03, e * 0.38 + 0.03, 1.13, 1.5, DARK)
    cella.drum(t, 0, 0, 0.1, 0.06, 0.57, 1.75, DARK, 7)
    cella.box(t, -0.05, 0.05, -1.5, 1.5, 1.46, 1.56, WOOD)
    cella.box(t, -0.04, 0.6, -0.04, 0.04, 1.68, 1.77, DARK)


def tools(s, x, y, a=0.0, n=6):
    """Buckets of rope and pitch, with ladders and hooks against the wall behind them."""
    t = Turned(s, x, y, a)
    for i in range(n):
        cella.drum(t, -0.45 * (n - 1) / 2 + 0.45 * i, 0.25 + 0.12 * (i % 2), 0.13, 0.18, 0.0, 0.36, WOOD if i % 3 else DARK, 7)
    for u in (-1.2, -0.75):
        cella.box(t, u, u + 0.07, -0.32, -0.24, 0.0, 3.1, WOOD)
    for k in range(7):
        cella.box(t, -1.2, -0.68, -0.31, -0.25, 0.35 + 0.4 * k, 0.4 + 0.4 * k, WOOD)
    for u in (0.5, 0.75, 1.0):
        cella.box(t, u, u + 0.05, -0.3, -0.25, 0.0, 2.9, WOOD)
        cella.box(t, u, u + 0.05, -0.3, -0.02, 2.8, 2.9, DARK)


HX, HY = 19.75, 30.0                                        # 39.5 across, as the station at Ostia


def build_L0():
    s = Sink()
    ix, iy, kx, ky, top = block(s, HX, HY, 5.4, 3.6, 3.2, 3, back=7.6)
    # the chapel of the emperors in the middle of the back
    s.box(-3.85, 3.85, -HY + 0.5, -iy + 0.0, -0.5, 0.5, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * 3.8, e * 3.4)), -HY + 0.55, -iy, -0.5, 4.38, WALL)
        Q.small_column(s, e * 2.5, -iy - 0.35, 0.48, 0.5, 3.6, STONE, STONE)
    s.box(-3.4, 3.4, -iy - 0.35, -iy + 0.28, -0.5, 0.26, STONE)
    s.box(-3.8, 3.8, -iy - 0.7, -iy - 0.05, 4.05, 4.39, STONE)
    s.box(-3.2, 3.2, -HY + 0.6, -HY + 1.6, 0.45, 1.5, STONE)
    for i, x in enumerate((-2.2, 0.0, 2.2)):                # Severus and his two sons
        cella.figure(s, x, -HY + 1.1, 1.48, 1.95 if i == 1 else 1.8, WALL)
    H.altar(s, 0, -ky + 2.0, 1.1, 0.9, 1.2, STONE, step=STONE)
    for e in (-1, 1):
        fountain(s, e * (kx - 3.0), ky - 3.4)
        FG.pedestal(Turned(s, e * 3.4, -ky + 1.6), 0.4, 0.36, 0.0, 1.35, STONE, foot=0.2)
        cella.figure(Turned(s, e * 3.4, -ky + 1.6), 0, 0, 1.33, 1.7, WALL)
        for y in (-8.0, 4.0):
            tools(s, e * (ix - 0.45), y, 90 * e)
    engine(s, -2.4, 3.0, 10)
    engine(s, 2.6, -1.4, -14)
    for i in range(3):                                      # mattresses and poles for falls and walls
        cella.box(s, 4.6, 6.6, 6.4 + 0.02 * i, 7.6 + 0.02 * i, 0.03 + 0.2 * i, 0.22 + 0.2 * i, WALL)
    return s


def build_L1():
    s = Sink()
    block(s, HX, HY, 5.4, 3.6, 3.2, 3, fine=False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 22000, NAME + '_L1': 900})
