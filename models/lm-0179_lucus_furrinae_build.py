"""lm-0179 Lucus Furrinae: the grove on the Janiculum with the sanctuary of the Syrian gods.

    blender --background --factory-startup --python models/lm-0179_lucus_furrinae_build.py

Builds lm-0179_lucus_furrinae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the walled court on the ground (Z = 0). +Y is the front with the gate, downhill to the east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
import lm_shrine_common as H
from lm_common import Sink, Turned, wall

NAME = 'lm-0179_lucus_furrinae'
HX, HY = 11.5, 17.0
YS = -8.0                                                   # front of the three shrines at the back
TUFA, WALL, STONE, TILE, GILT, WATER = 'tufa', 'stucco_white', 'travertine', 'tile', 'bronze_gilt', 'water'
TOP = 5.4


def shell(s, fine=True):
    for e in (-1, 1):
        s.box(*sorted((e * (HX - 0.6), e * HX)), -HY + 0.02, HY - 0.02, -3.0, 3.3, TUFA)
        s.box(*sorted((e * (HX - 0.7), e * (HX + 0.1))), YS + 0.05, HY + 0.1, 3.28, 3.46, STONE)
    if not fine:
        s.box(-HX, HX, HY - 0.6, HY, -3.0, 3.32, TUFA)
    if fine:
        wall(s, -HX, HX, -0.5, 3.32, [(-1.4, 1.4, 2.9, False)], HY - 0.6, HY, TUFA)
        s.box(-HX + 0.02, HX - 0.02, HY - 0.58, HY - 0.02, -3.0, -0.02, TUFA)
    s.box(-1.9, 1.9, HY - 0.75, HY + 0.15, 2.9, 3.6, STONE)
    s.prism([(-2.1, 3.58), (2.1, 3.58), (0, 4.6)], HY - 0.8, HY + 0.2, [STONE, TILE, TILE], STONE, axis='y')
    # three shrines side by side, the middle one higher
    for x0, x1, top, w in ((-HX + 0.05, -3.4, TOP, 1.4), (3.4, HX - 0.05, TOP, 1.4), (-3.5, 3.5, TOP + 1.6, 2.2)):
        m = (x0 + x1) / 2
        wall(s, x0, x1, -1.0, top, [(m - w / 2, m + w / 2, 2.9 if w < 2 else 3.8, False)] if fine else [], YS - 0.6, YS + (0.02 if w > 2 else 0.0), WALL)
        s.box(x0, x1, -HY, -HY + 0.6, -3.0, top - 0.02, TUFA, mats={'Y': WALL})
        for a, b in ((x0 + 0.01, x0 + 0.5), (x1 - 0.5, x1 - 0.01)):
            s.box(a, b, -HY + 0.03, YS - 0.03, -2.9, top - 0.03, TUFA, mats={'x': WALL, 'X': WALL})
        s.box(x0 + 0.05, x1 - 0.05, -HY + 0.05, YS - 0.05, top - 0.5, top - 0.06, WALL)
        q = 0.09 if w > 2 else 0.05
        s.box(x0 + q, x1 - q, -HY + q, YS - 0.04, -1.0 + q, 0.17, STONE)
        if w > 2:
            s.prism([(x0 - 0.4, top - 0.04), (x1 + 0.4, top - 0.04), (m, top + 1.9)], -HY - 0.3, YS + 0.4, [STONE, TILE, TILE], WALL, axis='y')
        else:                                               # a sloping roof to the outside
            e = 1 if m > 0 else -1
            a, b = (x1 + 0.35 if e > 0 else x0 - 0.35), (x0 if e > 0 else x1)
            s.prism([(a, top - 0.04), (b, top - 0.04), (b, top + 0.75)] if e > 0 else [(b, top - 0.04), (a, top - 0.04), (b, top + 0.75)], -HY - 0.3, YS + 0.3, TILE, WALL, axis='y')


def build_L0():
    s = Sink()
    shell(s)
    s.box(-2.0, 2.0, YS - 0.05, YS + 1.2, -0.6, 0.17, STONE)
    for e in (-1, 1):                                       # two columns before the middle shrine
        Q.small_column(s, e * 2.7, YS + 0.9, 0.0, 0.56, 4.6, STONE, STONE, n=10)
        s.box(*sorted((e * 2.2, e * 3.2)), YS - 0.1, YS + 1.4, 4.58, 5.1, STONE)
    s.box(-3.25, 3.25, YS + 0.45, YS + 1.42, 4.6, 5.12, STONE)
    # Jupiter of Heliopolis between the two standing gods
    cella.box(s, -1.1, 1.1, -HY + 1.0, -HY + 2.6, 0.1, 1.2, STONE)
    cella.enthroned(s, 0, -HY + 1.8, 1.18, 2.4, WALL, GILT)
    for e in (-1, 1):
        x = e * (HX + 3.4) / 2
        cella.box(s, x - 0.6, x + 0.6, -HY + 1.0, -HY + 2.0, 0.1, 1.2, STONE)
        cella.figure(s, x, -HY + 1.5, 1.18, 1.9, GILT if e > 0 else WALL)
        s.box(*sorted((e * 5.0, e * 10.8)), YS + 1.0, YS + 1.7, -0.3, 0.5, STONE)                     # benches along the front
    H.altar(s, 0, -2.6, 1.7, 1.3, 1.35, STONE, step=STONE)
    for x, y in ((-3.4, -2.8), (3.4, -2.8), (-3.4, 1.2)):   # gifts of Gaionas and others
        H.altar(s, x, y, 0.62, 0.55, 1.15, STONE, step=STONE)
    # the sacred pool with fish, fed by the spring of the nymphs
    for x0, x1, y0, y1 in ((-3.0, 3.0, 4.0, 4.4), (-3.0, 3.0, 10.0, 10.4), (-3.0, -2.6, 4.35, 10.05), (2.6, 3.0, 4.35, 10.05)):
        s.box(x0, x1, y0, y1, -0.5, 0.55, STONE)
    s.box(-2.65, 2.65, 4.35, 10.05, -0.5, 0.36, WATER)
    s.box(-HX + 0.55, -HX + 1.3, 6.0, 8.4, -0.3, 0.95, STONE)                                         # the spring at the wall
    s.box(-HX + 0.55, -HX + 0.75, 5.8, 8.6, 0.9, 2.5, STONE)
    s.box(-HX + 0.7, -HX + 1.15, 6.2, 8.2, 0.9, 0.99, WATER)
    for y in (6.7, 7.7):
        cella.box(s, -HX + 0.7, -HX + 1.05, y - 0.08, y + 0.08, 1.4, 1.55, GILT)
    for y0, y1 in ((-6.0, 3.0), (11.0, 15.4)):              # a covered walk on the right
        for y in (y0 + 0.4, (y0 + y1) / 2, y1 - 0.4):
            Q.small_column(s, HX - 3.4, y, 0.0, 0.4, 2.9, STONE, STONE)
        s.box(HX - 3.65, HX - 3.15, y0, y1, 2.86, 3.2, STONE)
        s.prism([(HX - 3.9, 3.18), (HX - 0.55, 3.18), (HX - 0.55, 4.1)], y0 - 0.2, y1 + 0.2, TILE, STONE, axis='y')
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 8000, NAME + '_L1': 400})
