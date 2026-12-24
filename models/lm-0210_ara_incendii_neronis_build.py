"""lm-0210 Ara Incendii Neronis: Domitian's altar on the Quirinal against great fires, in its fenced court.

    blender --background --factory-startup --python models/lm-0210_ara_incendii_neronis_build.py

Builds lm-0210_ara_incendii_neronis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court at the height of the street (Z = 0); the court lies three steps lower. +Y is the front, to the street (north-west).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
from lm_common import Sink

NAME = 'lm-0210_ara_incendii_neronis'
HX, YB, YF = 17.5, -6.0, 5.5                                # 35 m along the street
LOW = -0.45                                                 # the floor of the court
KERB = 4.3                                                  # back of the strip with the posts
POSTS = [e * x for e in (-1, 1) for x in (2.6, 7.5, 12.4, 17.0)]
STONE, WHITE, IRON, TUFA, RED = 'travertine', 'marble', 'basalt_dark', 'tufa', 'painted_red'


def ground(s):
    s.box(-HX, HX, KERB, YF, -1.6, 0.03, STONE)
    for k in (1, 2):
        s.box(-HX + 0.02 * k, HX - 0.02 * k, KERB - 0.42 * k, KERB + 0.1, -1.6 - 0.01 * k, 0.03 - 0.16 * k, STONE)
    s.box(-HX + 0.06, HX - 0.06, YB + 0.05, KERB - 0.3, -1.65, LOW, STONE)
    s.box(-HX - 0.01, HX + 0.01, YB, YB + 0.55, -1.7, 2.3, TUFA)                                      # the wall at the back
    s.box(-HX - 0.12, HX + 0.12, YB - 0.1, YB + 0.66, 2.28, 2.5, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * HX, e * (HX - 0.5))), YB + 0.3, KERB + 0.02, -1.68, 0.75, STONE)


def altar(s):
    """Travertine faced with marble, about 6.3 by 3.3 m, on two steps."""
    y = -1.6
    for k, (o, z) in enumerate(((0.95, LOW + 0.24), (0.5, LOW + 0.48))):
        s.box(-3.13 - o, 3.13 + o, y - 1.63 - o, y + 1.63 + o, LOW - 0.3 + 0.02 * k, z, STONE)
    z = LOW + 0.46
    s.box(-3.13, 3.13, y - 1.63, y + 1.63, z, z + 1.45, WHITE)
    s.box(-3.27, 3.27, y - 1.77, y + 1.77, z, z + 0.24, WHITE)
    s.box(-3.33, 3.33, y - 1.83, y + 1.83, z + 1.25, z + 1.47, WHITE)
    for e in (-1, 1):                                       # the rolls at both ends
        s.prism([(-1.7 + y, z + 1.45), (1.7 + y, z + 1.45), (1.7 + y, z + 1.72), (y + 0.9, z + 1.84), (y - 0.9, z + 1.84), (y - 1.7, z + 1.72)],
                *sorted((e * 2.85, e * 3.28)), WHITE, WHITE, axis='x')
    s.box(-1.3, 1.3, y - 0.8, y + 0.8, z + 1.4, z + 1.55, IRON)                                       # the hearth


def fence(s):
    """Boundary posts of travertine with a fence of iron spits between them; the middle stands open."""
    y = 4.95
    for x in POSTS:
        s.box(x - 0.4, x + 0.4, y - 0.3, y + 0.3, -0.05, 1.4, STONE)
        s.prism([(x - 0.4, 1.38), (x + 0.4, 1.38), (x + 0.22, 1.62), (x - 0.22, 1.62)], y - 0.3, y + 0.3, STONE, STONE, axis='y')
    for e in (-1, 1):
        q = sorted(p for p in POSTS if p * e > 0)
        for a, b in zip(q, q[1:]):
            for z in (0.38, 1.02):
                s.box(a + 0.35, b - 0.35, y - 0.03, y + 0.03, z, z + 0.06, IRON)
            n = 9
            for i in range(n):
                x = a + 0.4 + (b - a - 0.8) * (i + 0.5) / n
                s.box(x - 0.022, x + 0.022, y - 0.022, y + 0.022, 0.02, 1.3, IRON, faces='xXyY')
                P = [(x - 0.05, y - 0.05, 1.29), (x + 0.05, y - 0.05, 1.29), (x + 0.05, y + 0.05, 1.29), (x - 0.05, y + 0.05, 1.29)]
                t = (x, y, 1.5)
                for j, l in enumerate(((0, -1, 0.3), (1, 0, 0.3), (0, 1, 0.3), (-1, 0, 0.3))):
                    s.poly([P[j], P[(j + 1) % 4], t], l, IRON)
                s.poly(P, (0, 0, -1), IRON)
    for x in (-4.1, 4.1):                                 # the law of the altar on slabs beside the way in
        s.box(x - 1.0, x + 1.0, y + 0.02, y + 0.24, -0.05, 1.86, WHITE)
        s.box(x - 1.08, x + 1.08, y - 0.02, y + 0.28, 1.84, 1.98, WHITE)


def build_L0():
    s = Sink()
    ground(s)
    altar(s)
    fence(s)
    return s


def build_L1():
    s = Sink()
    s.box(-HX, HX, YB, YF, -1.6, LOW, STONE)
    s.box(-HX, HX, KERB, YF, -1.6, 0.03, STONE)
    s.box(-HX, HX, YB, YB + 0.6, -1.7, 2.5, TUFA)
    s.box(-3.3, 3.3, -3.4, 0.2, LOW - 0.1, 1.5, WHITE)
    for x in POSTS:
        s.box(x - 0.4, x + 0.4, 4.65, 5.25, -0.05, 1.6, STONE, faces='xXyYZ')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 3500, NAME + '_L1': 200})
