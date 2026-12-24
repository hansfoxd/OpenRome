"""lm-0164 Sepulcrum Hirtii: the walled plot in which the consul Aulus Hirtius was buried in 43 BC, old and neglected in AD 210.

    blender --background --factory-startup --python models/lm-0164_sepulcrum_hirtii_build.py

Builds lm-0164_sepulcrum_hirtii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the plot on the ground (Z = 0). +Y is the side on the lane along the Euripus.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
from lm_common import Sink, Turned

NAME = 'lm-0164_sepulcrum_hirtii'
R0 = 2.98                                                   # half the length of a side: twenty Roman feet
TUFA, BRICK, STONE, EARTH = 'tufa', 'brick', 'travertine', 'trampled'


def plot(s, gaps=()):
    """Tufa foot, brick wall and a coping of travertine blocks; `gaps`: (side, block) that have fallen."""
    Q.frame(s, R0 + 0.04, R0 + 0.04, 0.68, -1.0, 0.7, TUFA)
    Q.frame(s, R0, R0, 0.6, 0.68, 2.25, BRICK)
    for i in range(4):
        t = Turned(s, 0, 0, -90 * i)
        n, w = 5, 2 * R0 - 0.91 + 0.3
        for k in range(n):                                  # each side carries its blocks from one corner to before the next
            if (i, k) in gaps:
                continue
            a = -R0 - 0.15 + w * k / n
            cella.box(t, a + 0.01, a + w / n - 0.01, R0 - 0.76, R0 + 0.15, 2.22, 2.62, STONE)


def cippus(s, x, y, deg):
    t = Turned(s, x, y, deg)
    t2 = lambda *a: cella.box(t, *a)
    t2(-0.3, 0.3, -0.16, 0.16, -0.6, 1.5, STONE)
    cella.drum(t, 0, 0, 0.29, 0.22, 1.48, 1.62, STONE, 8)


def build_L0():
    s = Sink()
    plot(s, ((1, 2), (1, 3), (3, 1)))
    K.revolve(s, [(0, -0.6), (2.3, -0.6), (2.25, 0.12), (1.5, 0.6), (0.6, 0.88), (0, 0.92)], EARTH, sides=14)
    for x, y, d in ((1, 1, 0), (-1, 1, 0), (1, -1, 180), (-1, -1, 180)):
        cippus(s, x * (R0 - 0.02), y * (R0 - 0.02), d)
    for x, y, a in ((3.7, 0.9, 20), (3.9, -0.4, 65)):       # fallen blocks of the coping
        t = Turned(s, x, y, a)
        cella.box(t, -0.52, 0.52, -0.42, 0.42, -0.25, 0.32, STONE)
    return s


def build_L1():
    s = Sink()
    Q.frame(s, R0, R0, 0.6, -1.0, 2.25, BRICK)
    Q.frame(s, R0 + 0.15, R0 + 0.15, 0.9, 2.23, 2.62, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 2500, NAME + '_L1': 200})
