"""lm-0080 Pyramis Cestii: the tomb of Gaius Cestius, built about 18 to 12 BC, a marble-clad brick-and-concrete pyramid on a
travertine foundation, 100 Roman feet (29.6 m) square and 125 (37 m) high, standing in a low-walled enclosure at the fork of the
Via Ostiensis and the road to the Tiber.

    blender --background --factory-startup --python models/lm-0080_pyramis_cestii_build.py

Builds lm-0080_pyramis_cestii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the base on the ground (Z = 0). The faces look along the axes; +Y is the front, the face with the second inscription.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, Turned, column
from lm_cella import figure

NAME = 'lm-0080_pyramis_cestii'
B = 14.8                 # half the base: 100 Roman feet = 29.6 m
H = 37.0                 # 125 Roman feet
ZB = 0.8                 # travertine foundation top
E = 24.0                 # half side of the enclosure (est)


def pyramid(s):
    a = (0.0, 0.0, H)
    c = [(-B, -B, ZB), (B, -B, ZB), (B, B, ZB), (-B, B, ZB)]
    for i in range(4):
        p, q = c[i], c[(i + 1) % 4]
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        s.poly([p, q, a], (mx, my, B / H * 2), 'marble')
    s.poly(list(reversed(c)), (0, 0, -1), 'marble')


def enclosure(s):
    F.footing(s, -E - 1.0, E + 1.0, -E - 1.0, E + 1.0, 'travertine')
    s.gbox(-B - 1.0, B + 1.0, -B - 1.0, B + 1.0, -1.5, ZB, 'travertine')
    for sy in (-1, 1):
        a, b = sorted((sy * E, sy * (E + 0.8)))
        s.gbox(-E - 0.8, E + 0.8, a, b, 0.0, 1.1, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * E, sx * (E + 0.8)))
        s.gbox(a, b, -E, E, 0.0, 1.1, 'travertine')
    # the two marble bases of the bronze statues of the heirs, and a column each side of the front (est)
    for x in (-8.0, 8.0):
        s.gbox(x - 1.2, x + 1.2, B + 5.0, B + 7.4, 0.0, 2.2, 'marble')
        figure(Turned(s, x, B + 6.2, flip=x > 0), 0, 0, 2.18, 2.8, 'bronze')
    for x in (-14.0, 14.0):
        column(s, x, B + 6.0, 0.0, 0.9, 7.5)


def build_L0():
    s = Sink()
    pyramid(s)
    enclosure(s)
    return s


def build_L1():
    s = Sink()
    pyramid(s)
    F.footing(s, -E - 1.0, E + 1.0, -E - 1.0, E + 1.0, 'travertine')
    s.gbox(-B - 1.0, B + 1.0, -B - 1.0, B + 1.0, -1.5, ZB, 'travertine')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
