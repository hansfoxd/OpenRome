"""lm-0209 Trigarium: the open training ground of the chariot teams near the Tiber.

    blender --background --factory-startup --python models/lm-0209_trigarium_build.py

Builds lm-0209_trigarium_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the ground (Z = 0). +Y is the side of the street, to the north-east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_stable_common as S
from lm_common import Sink, Turned

NAME = 'lm-0209_trigarium'
HX, HY = 70.0, 25.0
WOOD, GREENS, BLUES, REDS, WHITES = 'timber', 'painted_green', 'painted_blue', 'painted_red', 'stucco_white'
C.kit_common.PALETTE.update({'painted_green': 0x5f7a58, 'painted_blue': 0x56789a})
GATE = 4.0


def rail(s, x0, y0, x1, y1, step=4.0, low=True):
    """A fence of posts with two bars."""
    n = max(1, round(math.hypot(x1 - x0, y1 - y0) / step))
    for i in range(n + 1):
        x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
        cella.box(s, x - 0.09, x + 0.09, y - 0.09, y + 0.09, -0.6, 1.3, WOOD)
    ax, ay = (0.0, 0.045) if y0 == y1 else (0.045, 0.0)
    for z in (0.55, 1.05):
        cella.box(s, min(x0, x1) - ax, max(x0, x1) + ax, min(y0, y1) - ay, max(y0, y1) + ay, z, z + 0.12, WOOD)


def posts(s, x):
    """Three wooden cones to turn round, as in the Circus."""
    for y in (-1.0, 0.0, 1.0):
        cella.drum(s, x, y, 0.42, 0.12, 0.0, 2.6 + 0.4 * (y == 0), WOOD, 8)
        cella.drum(s, x, y, 0.13, 0.13, 2.5 + 0.4 * (y == 0), 2.8 + 0.4 * (y == 0), WHITES, 6)


def team(s, x, y, deg, colour, n=3):
    """A chariot with n horses at the pole and a driver in the colour of the team."""
    t = Turned(s, x, y, deg)
    S.racer(s, x, y, deg, WOOD, colour)
    a = math.radians(deg)
    for i in range(n):
        u, v = (i - (n - 1) / 2) * 0.85, 2.0
        S.horse(s, x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), deg, WOOD if i % 2 else (WHITES if colour == WHITES else WOOD))
    cella.drum(t, 0, -0.1, 0.26, 0.2, 0.48, 1.35, colour, 7)
    cella.drum(t, 0, -0.1, 0.24, 0.17, 1.33, 1.75, colour, 7)
    cella.drum(t, 0, -0.1, 0.12, 0.12, 1.75, 2.05, WOOD, 6)


def fence(s, step):
    for x0, y0, x1, y1 in ((-HX, -HY, HX, -HY), (-HX, -HY, -HX, HY), (HX, -HY, HX, HY), (-HX, HY, -GATE, HY), (GATE, HY, HX, HY)):
        rail(s, x0, y0, x1, y1, step)


def build_L0():
    s = Sink()
    fence(s, 5.0)
    for e in (-1, 1):
        posts(s, e * 44.0)
        cella.box(s, *sorted((e * GATE, e * (GATE + 0.3))), HY - 0.15, HY + 0.15, -0.8, 3.6, WOOD)
    cella.box(s, -GATE - 0.3, GATE + 0.3, HY - 0.12, HY + 0.12, 3.55, 3.85, WOOD)
    for i in range(4):                                      # benches of planks on the side of the river
        cella.box(s, -16.0, 16.0, -HY + 1.0 + 0.9 * (3 - i), -HY + 1.6 + 0.9 * (3 - i), 0.45 * (i + 1) - 0.08, 0.45 * (i + 1), WOOD)
        for x in (-15.0, -7.5, 0.0, 7.5, 15.0):
            cella.box(s, x - 0.08, x + 0.08, -HY + 1.2 + 0.9 * (3 - i), -HY + 1.4 + 0.9 * (3 - i), -0.4, 0.45 * (i + 1) - 0.07, WOOD)
    team(s, -22.0, 10.5, 95, GREENS)
    team(s, 12.0, -9.0, -86, BLUES)
    team(s, 33.0, 9.0, 80, REDS, 2)
    team(s, -50.5, -3.5, 170, WHITES)
    for x, y, a in ((20.0, 20.5, 100), (22.6, 19.0, 60), (-34.0, 18.5, -100)):
        S.horse(s, x, y, a, WOOD, graze=a == 60)
    return s


def build_L1():
    s = Sink()
    for x0, y0, x1, y1 in ((-HX, -HY, HX, -HY), (-HX, HY, HX, HY)):
        cella.box(s, x0, x1, y0 - 0.05, y1 + 0.05, 0.5, 1.2, WOOD)
    for e in (-1, 1):
        cella.box(s, *sorted((e * HX - 0.05, e * HX + 0.05)), -HY, HY, 0.5, 1.2, WOOD)
        cella.drum(s, e * 44.0, 0, 1.2, 0.3, 0.0, 3.0, WOOD, 6)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 200})
