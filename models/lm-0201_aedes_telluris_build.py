"""lm-0201 Aedes Telluris: the temple of the Earth in the Carinae, with the map of Italy.

    blender --background --factory-startup --python models/lm-0201_aedes_telluris_build.py

Builds lm-0201_aedes_telluris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is the front, to the west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_precinct_common as W
import lm_shrine_common as H
from lm_common import Sink

NAME = 'lm-0201_aedes_telluris'
HX, YB, YF, DROP = 13.0, -24.0, 24.0, 1.2
BX, B0, B1, TOP = 7.6, -19.0, 8.0, 2.4                      # base of the temple
STONE, WHITE, TILE, GILT, WOOD, SEA = 'travertine', 'marble', 'tile', 'bronze_gilt', 'timber', 'marble_cipollino'
# Italy as (degrees east, degrees north)
ITALY = [(7.5, 43.8), (8.8, 44.4), (10.2, 43.9), (10.6, 42.9), (12.2, 41.7), (14.0, 40.8), (15.6, 40.0), (16.1, 38.9), (15.6, 38.0), (16.6, 38.4), (17.1, 39.0),
         (16.6, 39.7), (16.95, 40.45), (18.3, 39.85), (18.5, 40.3), (16.0, 41.5), (16.1, 41.9), (14.2, 42.4), (13.5, 43.6), (12.3, 44.3), (12.4, 45.4),
         (13.7, 45.7), (12.5, 46.45), (10.4, 46.8), (7.6, 46.05), (6.8, 45.0)]
SICILY = [(12.5, 38.0), (15.5, 38.2), (15.1, 36.7), (12.6, 37.6)]


def italy(s):
    """The picture of Italy on the right wall of the room, 5.4 wide."""
    g = K.Xf(s, p=(-6.5, -10.6), ex=(0.0, -1.0), ey=(1.0, 0.0))
    w, z0, z1 = 5.4, TOP + 1.0, TOP + 6.6
    g.box(-w / 2 - 0.25, w / 2 + 0.25, -0.1, 0.1, z0 - 0.25, z1 + 0.25, GILT, faces='xXYZz')
    g.box(-w / 2, w / 2, -0.05, 0.14, z0, z1, SEA, faces='xXYZz')
    for land in (ITALY, SICILY):                            # the reader faces -Y of the frame, so east lies at -X
        g.prism([(w / 2 - (a - 6.0) / 13.2 * w, z0 + (b - 36.2) / 10.8 * (z1 - z0)) for a, b in land], 0.1, 0.2, WHITE, WHITE, axis='y')
    a, b = w / 2 - 6.5 / 13.2 * w, z0 + 5.7 / 10.8 * (z1 - z0)
    g.box(a - 0.08, a + 0.08, 0.15, 0.24, b - 0.08, b + 0.08, TILE, faces='xXYZz')


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, STONE, drop=DROP, stair=8.0, low=3.5, wall=STONE, h=5.2)
    H.prostyle(s, BX, B0, B1, TOP, 4, 0.95, 8.4, deep=2, base=STONE, wall=WHITE, rise=3.4, foot=1.5, fine=fine)
    if fine:
        italy(s)
        H.altar(s, 0, 17.0, 2.4, 1.4, 1.3, WHITE)
        for e in (-1, 1):                                   # the two halves of the year: seed and harvest
            W.base(s, e * 9.6, 15.0, 0.6, 0.6, 1.3, WHITE)
            cella.figure(s, e * 9.6, 15.0, 1.28, 2.1, GILT)
    return s


def build_L0():
    return build(True)


def build_L1():
    return build(False)


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 400})
