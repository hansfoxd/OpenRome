"""lm-0180 Excubitorium: the guard house of the seventh cohort of the fire brigade in Trastevere.

    blender --background --factory-startup --python models/lm-0180_excubitorium_vigilum_build.py

Builds lm-0180_excubitorium_vigilum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court on the ground (Z = 0). +Y is the front with the door.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import importlib
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
from lm_common import Sink, Turned, wall
V = importlib.import_module('lm-0181_statio_vigilum_build')           # the wings, the basin and the tools

NAME = 'lm-0180_excubitorium_vigilum'
HX, HY = 11.0, 14.0
BRICK, STONE, WALL, TILE, WOOD, DARK = V.BRICK, V.STONE, V.WALL, V.TILE, V.WOOD, V.DARK


def chapel(s, y):
    """The little temple front of cut brick in the middle of the back wall of the court."""
    s.box(-2.3, 2.3, y - 3.6, y - 0.02, -0.5, 0.14, STONE)
    for e in (-1, 1):
        a, b = sorted((e * 1.35, e * 2.35))
        s.box(a, b, y - 0.5, y + 0.42, -0.5, 3.75, TILE)
        s.box(*sorted((e * 1.6, e * 2.15)), y + 0.4, y + 0.56, 0.0, 3.3, BRICK)
        s.box(*sorted((e * 1.5, e * 2.25)), y + 0.4, y + 0.64, 3.25, 3.75, STONE)
        s.box(*sorted((e * 1.5, e * 2.25)), y + 0.4, y + 0.64, -0.4, 0.3, STONE)
        s.box(*sorted((e * 2.3, e * 2.05)), y - 3.6, y - 0.4, -0.5, 4.3, WALL)
    s.box(-2.45, 2.45, y - 0.5, y + 0.6, 3.72, 4.25, TILE)
    s.prism([(-2.65, 4.23), (2.65, 4.23), (0, 5.4)], y + 0.28, y + 0.75, [STONE, TILE, TILE], TILE, axis='y')
    s.box(-0.7, 0.7, y - 3.45, y - 2.75, 0.1, 1.15, STONE)
    cella.figure(s, 0, y - 3.1, 1.13, 1.35, WALL)           # the spirit of the guard house


def build_L0():
    s = Sink()
    ix, iy, kx, ky, top = V.block(s, HX, HY, 4.0, 2.2, 2.2, 4, low=4.3, pitch=3.2, back=4.8)
    chapel(s, -ky + 0.32)
    V.fountain(s, 0, 0.6, 1.25)
    n = 14                                                  # the black sea creatures of the pavement
    for x, y, r, m in ((-2.9, 3.2, 0.8, 1), (2.9, 3.2, 0.8, -1), (-3.0, -3.0, 0.8, 1), (3.0, -3.0, 0.8, -1), (0, 4.6, 0.7, 1), (0, -3.4, 0.7, -1)):
        pts = [(x + m * r * (0.9 * t - 0.2), y + r * 0.55 * math.sin(3.2 * t)) for t in [k / 7 for k in range(8)]]
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            w = 0.26 * (1 - i / 7.5)
            s.poly([(a[0], a[1] - w, 0.045), (b[0], b[1] - w * 0.8, 0.045), (b[0], b[1] + w * 0.8, 0.045), (a[0], a[1] + w, 0.045)], (0, 0, 1), DARK)
    for e in (-1, 1):
        s.box(*sorted((e * (kx + 0.35), e * (kx + 0.8))), -ky + 1.0, 1.0, 0.0, 0.48, STONE)            # benches
    V.tools(s, -ix + 0.45, ky - 1.0, -90, 5)
    V.tools(s, ix - 0.45, ky - 1.0, 90, 5)
    V.engine(s, 2.3, 1.6, 80)
    return s


def build_L1():
    s = Sink()
    V.block(s, HX, HY, 4.0, 2.2, 2.2, 4, low=4.3, pitch=3.2, fine=False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 14000, NAME + '_L1': 900})
