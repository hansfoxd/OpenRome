"""lm-0194 Tarentum: the altar of Dis and Proserpina, in a pit of the western Campus Martius.

    blender --background --factory-startup --python models/lm-0194_tarentum_build.py

Builds lm-0194_tarentum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on the ground (Z = 0). +Y is the front with the gate.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as H
from lm_common import Sink, wall

NAME = 'lm-0194_tarentum'
HX, HY, PIT, DEPTH = 14.0, 14.0, 4.6, 1.2                   # the walled ground, half the pit and its depth; the ground is raised by that much
TUFA, STONE, WHITE, GILT, FIRE = 'tufa', 'travertine', 'marble', 'bronze_gilt', 'tile'


def paving(s):
    """The ground round the pit."""
    for x0, x1, y0, y1 in ((-HX + 0.3, HX - 0.3, PIT, HY - 0.3), (-HX + 0.3, HX - 0.3, -HY + 0.3, -PIT), (-HX + 0.3, -PIT, -PIT, PIT), (PIT, HX - 0.3, -PIT, PIT)):
        s.box(x0, x1, y0, y1, -DEPTH - 0.4, 0.0, TUFA, mats={'Z': STONE})


def raised(s):
    return K.Xf(s, p=(0, 0), ex=(1, 0), ey=(0, 1), dz=DEPTH)


def build_L0():
    sink = Sink()
    s = raised(sink)
    paving(s)
    s.box(-PIT - 0.05, PIT + 0.05, -PIT - 0.05, PIT + 0.05, -DEPTH - 0.5, -DEPTH, TUFA)
    for k in range(1, 4):                                   # steps down into the pit, and up from the lane
        s.box(-1.7 - 0.004 * k, 1.7 + 0.004 * k, PIT - 0.4 * (4 - k), PIT + 0.02, -DEPTH - 0.2, -DEPTH + 0.3 * k, STONE)
        s.box(-2.3 - 0.004 * k, 2.3 + 0.004 * k, HY - 0.6, HY + 0.4 * (4 - k), -DEPTH - 0.4, -DEPTH + 0.3 * k, STONE)
    s.box(-1.62, 1.62, HY - 0.6, HY + 0.02, -DEPTH - 0.3, 0.02, STONE)
    for e in (-1, 1):                                       # kerb round it, open at the steps
        s.box(*sorted((e * PIT, e * (PIT + 0.4))), -PIT - 0.4, PIT + 0.4, -0.2, 0.55, STONE)
        s.box(*sorted((e * 1.75, e * (PIT + 0.02))), PIT, PIT + 0.39, -0.2, 0.54, STONE)
    s.box(-PIT - 0.02, PIT + 0.02, -PIT - 0.39, -PIT, -0.2, 0.54, STONE)
    # the great altar, 3.4 m square, its fire, and the heavy wall behind it
    y = -0.9
    s.box(-2.1, 2.1, y - 2.1, y + 2.1, -DEPTH - 0.1, -DEPTH + 0.28, STONE)
    s.box(-1.7, 1.7, y - 1.7, y + 1.7, -DEPTH + 0.26, -0.15, WHITE)
    s.box(-1.86, 1.86, y - 1.86, y + 1.86, -0.17, 0.08, WHITE)
    for e in (-1, 1):
        s.box(*sorted((e * 1.35, e * 1.8)), y - 1.7, y + 1.7, 0.06, 0.38, WHITE)
        cella.drum(s, e * 0.4, y, 0.36, 0.3, 0.06, 0.24, FIRE, 7)
    s.box(-4.0, 4.0, -PIT + 0.05, -PIT + 0.95, -DEPTH - 0.1, 1.5, TUFA)
    s.box(-4.12, 4.12, -PIT - 0.05, -PIT + 1.05, 1.48, 1.7, STONE)
    for x in (-1.6, 1.6):                                   # the two gods of the dead look over the altar
        cella.enthroned(s, x, -PIT + 0.5, 1.68, 2.0, GILT, STONE)
    # the wall of the precinct
    Q.frame(s, HX, HY, 0.5, -DEPTH - 1.0, 2.3, TUFA, sides=(0, 2, 3))
    wall(s, -HX, HX, -DEPTH - 1.0, 2.3, [(-1.6, 1.6, 2.28, False)], HY - 0.5, HY, TUFA)
    Q.frame(s, HX + 0.1, HY + 0.1, 0.7, 2.28, 2.5, STONE, sides=(0, 2, 3))
    for e in (-1, 1):
        s.box(*sorted((e * 1.6, e * (HX - 0.55))), HY - 0.6, HY + 0.1, 2.27, 2.49, STONE)
        s.box(*sorted((e * 1.55, e * 2.45)), HY - 0.75, HY + 0.25, -DEPTH - 1.0, 3.4, STONE)
        cella.drum(s, e * 2.0, HY - 0.25, 0.5, 0.05, 3.38, 4.3, STONE, 8)
    # the two pillars with the record of the games of 17 BC and AD 204, and the small altars of the three nights
    for e in (-1, 1):
        x = e * 8.6
        s.box(x - 0.95, x + 0.95, 7.05, 8.15, -0.2, 0.3, STONE)
        s.box(x - 0.6, x + 0.6, 7.3, 7.9, 0.28, 3.3, WHITE)
        s.box(x - 0.75, x + 0.75, 7.15, 8.05, 3.28, 3.55, WHITE)
        s.prism([(x - 0.75, 3.54), (x + 0.75, 3.54), (x, 3.95)], 7.15, 8.05, [WHITE] * 3, WHITE, axis='y')
    for i, x in enumerate((-9.8, 9.8)):
        for y in (-7.5, -1.5):
            H.altar(s, x, y, 1.1, 0.8, 1.05, WHITE)
    return sink


def build_L1():
    sink = Sink()
    s = raised(sink)
    paving(s)
    s.box(-PIT - 0.05, PIT + 0.05, -PIT - 0.05, PIT + 0.05, -DEPTH - 0.5, -DEPTH, TUFA)
    s.box(-1.8, 1.8, -2.7, 0.9, -DEPTH - 0.1, 0.1, WHITE)
    s.box(-4.0, 4.0, -PIT + 0.05, -PIT + 0.95, -DEPTH - 0.1, 1.7, TUFA)
    Q.frame(s, HX, HY, 0.5, -DEPTH - 1.0, 2.45, TUFA)
    return sink


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 4000, NAME + '_L1': 200})
