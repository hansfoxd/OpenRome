"""lm-0208 Terebinthus Neronis: the great round tomb beside the Vatican pyramid.

    blender --background --factory-startup --python models/lm-0208_terebinthus_neronis_build.py

Builds lm-0208_terebinthus_neronis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the tomb on its paving (Z = 0). +Y is the front with the door, to the west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_precinct_common as W
from lm_common import Sink, Turned

NAME = 'lm-0208_terebinthus_neronis'
STONE, WHITE, TUFA, GREEN, GILT = 'travertine', 'marble', 'tufa', 'foliage', 'bronze_gilt'
C.kit_common.PALETTE.update({'foliage': 0x6f7448})
R0, H0, R1, H1 = 11.0, 8.6, 6.8, 15.4                       # the two drums: radius and top
DOOR, HIGH = 0.95, 2.9
FRONT = math.pi / 2


def ring(s, r0, r1, z0, z1, gap, mat, inner=None, sides=30):
    """A round wall with a doorway of half width `gap` towards +Y."""
    g = math.asin(gap / r0)
    K.revolve(s, [(r0, z0), (r1, z0), (r1, z1), (r0, z1)], [TUFA, mat, mat, inner or mat], sides, 0, 0, FRONT + g, FRONT - g + 2 * math.pi)


def disc(s, r, z0, z1, mat, sides=30):
    K.revolve(s, [(0, z0), (r, z0), (r, z1), (0, z1)], mat, sides)


def drums(s):
    n = 30
    ring(s, R0 - 1.4, R0, -1.2, HIGH + 0.9, DOOR + 0.5, STONE, TUFA, n)
    disc(s, R0 - 0.02, HIGH + 0.88, H0, STONE, n)
    K.revolve(s, [(R0 - 1.5, H0 - 0.7), (R0 + 0.45, H0 - 0.7), (R0 + 0.45, H0 + 0.02), (R0 - 1.5, H0 + 0.02)], WHITE, n)
    K.revolve(s, [(R1 - 0.3, H0 - 0.1), (R0 - 1.3, H0 - 0.1), (R0 - 1.3, H0 + 0.3), (R1 - 0.3, H0 + 0.6)], GREEN, n)
    disc(s, R1, H0 - 0.2, H1, STONE, n)
    K.revolve(s, [(R1 - 0.9, H1 - 0.65), (R1 + 0.4, H1 - 0.65), (R1 + 0.4, H1 + 0.03), (R1 - 0.9, H1 + 0.03)], WHITE, n)
    K.revolve(s, [(0, H1 - 0.1), (R1 - 0.6, H1 - 0.1), (R1 - 0.6, H1 + 0.25), (1.0, H1 + 3.0), (0, H1 + 3.0)], GREEN, n)


def build_L0():
    s = Sink()
    s.box(-13.6, 13.6, -13.6, 13.6, -1.4, 0.0, STONE)
    drums(s)
    ring(s, R0 - 0.2, R0 + 0.3, -0.5, 0.7, DOOR + 0.55, WHITE)
    for i in range(14):                                     # flat pillars round the lower drum, garlands left out
        a = 360.0 * (i + 0.5) / 14
        if abs((a + 180) % 360 - 180) > 12:
            t = Turned(s, 0, 0, a)
            cella.box(t, -0.42, 0.42, R0 - 0.35, R0 + 0.16, 0.5, H0 - 0.65, WHITE)
    # doorway, passage and burial room
    for e in (-1, 1):
        a, b = sorted((e * DOOR, e * (DOOR + 0.9)))
        s.box(a, b, 3.5, R0 - 0.1, -0.5, HIGH + 0.95, TUFA)
        a, b = sorted((e * DOOR, e * (DOOR + 0.6)))
        s.box(a, b, R0 - 0.5, R0 + 0.32, -0.6, HIGH + 0.02, WHITE)
        s.box(*sorted((e * (DOOR - 0.13), e * (DOOR - 0.01))), R0 - 2.4, R0 - 0.55, 0.02, HIGH - 0.05, GILT)
    s.box(-DOOR - 0.7, DOOR + 0.7, R0 - 0.5, R0 + 0.4, HIGH, HIGH + 0.75, WHITE)
    s.box(-DOOR - 0.85, DOOR + 0.85, 3.4, R0 - 0.45, HIGH, HIGH + 0.93, TUFA)
    ring(s, 3.6, 4.4, -0.5, 4.3, DOOR, TUFA, WHITE, 20)
    disc(s, 4.38, 3.95, 4.32, TUFA, 20)
    disc(s, 3.9, -0.5, 0.03, WHITE, 20)
    s.box(-DOOR, DOOR, 3.3, R0 + 0.3, -0.5, 0.025, WHITE)
    cella.box(s, -DOOR, DOOR, 3.45, R0 - 0.4, 0.0, HIGH, cella.ROOM)
    cella.box(s, -2.5, 2.5, -2.5, 2.5, 0.0, 3.9, cella.ROOM)
    W.base(s, 0, -0.6, 1.25, 0.6, 1.25, WHITE)              # a chest of marble, urns along the wall
    s.prism([(-1.35, 1.23), (1.35, 1.23), (0, 1.75)], -1.25, 0.05, [WHITE] * 3, WHITE, axis='y')
    for a in (60, 120, 180, 240, 300):
        t = Turned(s, 0, 0, a)
        cella.box(t, -0.35, 0.35, 2.75, 3.65, 0.0, 1.0, WHITE)
        cella.drum(t, 0, 3.15, 0.14, 0.26, 0.98, 1.35, GILT, 7)
        cella.drum(t, 0, 3.15, 0.26, 0.08, 1.33, 1.6, GILT, 7)
    # on the mound a gilded pine cone, sign of what lives on
    cella.drum(s, 0, 0, 0.75, 0.6, H1 + 2.7, H1 + 3.7, WHITE, 8)
    cella.drum(s, 0, 0, 0.45, 0.72, H1 + 3.68, H1 + 4.3, GILT, 9)
    cella.drum(s, 0, 0, 0.72, 0.12, H1 + 4.28, H1 + 5.7, GILT, 9)
    for e in (-1, 1):
        for f in (-1, 1):                                   # stones at the corners of the plot
            cella.box(s, *sorted((e * 12.7, e * 13.3)), *sorted((f * 12.7, f * 13.3)), -0.3, 1.3, WHITE)
    return s


def build_L1():
    s = Sink()
    s.box(-13.6, 13.6, -13.6, 13.6, -1.4, 0.0, STONE)
    disc(s, R0, -1.2, H0, STONE, 12)
    K.revolve(s, [(R1 - 0.3, H0 - 0.1), (R0 - 1.3, H0 - 0.1), (R0 - 1.3, H0 + 0.3), (R1 - 0.3, H0 + 0.6)], GREEN, 8)
    disc(s, R1, H0 - 0.2, H1, STONE, 10)
    K.revolve(s, [(0, H1 - 0.1), (R1 - 0.6, H1 - 0.1), (0, H1 + 3.6)], GREEN, 8)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 5000, NAME + '_L1': 400})
