"""lm-0163 Area ante Pantheum: the long paved court with halls of columns in front of the Pantheon.

    blender --background --factory-startup --python models/lm-0163_area_ante_pantheum_build.py

Builds lm-0163_area_ante_pantheum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court on the ground (Z = 0). +Y is the north end with the gate; the south end lies open to the porch of the Pantheon.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0163_area_ante_pantheum'
HX, HY = 32.5, 54.0                                         # half sizes outside
DEEP, WT = 6.6, 0.8                                         # halls with their wall
STEP, COL, D = 0.32, 6.3, 0.72                              # floor of the halls, columns
CX, CY = HX - DEEP + 0.55, HY - DEEP + 0.55                 # axes of the columns
STONE, WHITE, SHAFT, WALL, TILE, WOOD = 'travertine', 'marble', 'granite', 'stucco_white', 'tile', 'timber'
SIDES = (0, 1, 2)                                           # east, north, west
GATE = 5.6                                                  # half length of the arch in the north side
BEAM = STEP + COL


def shell(s, fine=True):
    s.box(-HX + DEEP, HX - DEEP, -HY, HY - DEEP, -1.0, 0.06, STONE)                                  # the paving
    for e in (-1, 1):
        a, b = sorted((e * (HX - DEEP - 0.02), e * HX))
        s.box(a, b, -HY, HY, -1.0, STEP, STONE)
        a, b = sorted((e * (HX - WT), e * (HX - 0.02)))
        s.box(a, b, -HY + 0.02, HY - 0.02, STEP - 0.05, BEAM + 1.0, WALL)                            # back walls
        a, b = sorted((e * (GATE - 0.1), e * (HX - WT + 0.02)))
        s.box(a, b, HY - DEEP, HY - 0.01, -1.0, STEP - 0.012, STONE)
        s.box(a, b, HY - WT, HY - 0.04, STEP - 0.06, BEAM + 0.97, WALL)
        # beam and roof of the long side, then of the piece beside the gate, which butts against it
        a, b = sorted((e * (CX - 0.42), e * (CX + 0.42)))
        s.box(a, b, -HY + 0.05, HY - DEEP + 0.97, BEAM, BEAM + 1.0, WHITE)
        a, b = sorted((e * (GATE - 0.1), e * (CX - 0.3)))
        s.box(a, b, CY - 0.42, CY + 0.42, BEAM + 0.004, BEAM + 0.996, WHITE)


def roofs(s):
    zi, zo = BEAM + 0.95, BEAM + 2.55
    xi, xo, yi, yo = CX - 0.85, HX + 0.35, CY - 0.85, HY + 0.35
    for e in (-1, 1):
        T = lambda p: (e * p[0], p[1], p[2])
        n = (e * (zi - zo), 0, xo - xi)
        A = [(xi, -HY, zi), (xo, -HY, zo), (xo, yo, zo), (xi, yi, zi)]                               # over the long hall, mitred
        B = [(GATE - 0.1, yi, zi), (xi, yi, zi), (xo, yo, zo), (GATE - 0.1, yo, zo)]
        for q, m in ((A, n), (B, (0, zi - zo, xo - xi))):
            s.poly([T(p) for p in q], m, TILE)
            s.poly([T((p[0], p[1], p[2] - 0.2)) for p in q], tuple(-c for c in m), WOOD)
        E = [((xi, -HY), (xi, yi), zi, zi, (-e, 0, 0)), ((xo, -HY), (xo, yo), zo, zo, (e, 0, 0)), ((xi, -HY), (xo, -HY), zi, zo, (0, -1, 0)),
             ((GATE - 0.1, yi), (xi, yi), zi, zi, (0, -1, 0)), ((GATE - 0.1, yo), (xo, yo), zo, zo, (0, 1, 0)), ((GATE - 0.1, yi), (GATE - 0.1, yo), zi, zo, (-e, 0, 0))]
        for p, q, z0, z1, m in E:
            s.poly([T((*p, z0 - 0.2)), T((*q, z1 - 0.2)), T((*q, z1)), T((*p, z0))], m, WHITE)


def gate(s, fine=True):
    """The arch in the middle of the north side."""
    y0, y1 = HY - DEEP - 0.6, HY + 0.6
    wall(s, -GATE, GATE, -1.0, 9.2, [(-2.3, 2.3, 5.0, True)], y0, y1, WHITE)
    s.box(-GATE - 0.35, GATE + 0.35, y0 - 0.35, y1 + 0.35, 9.15, 9.75, WHITE)
    s.box(-GATE + 0.2, GATE - 0.2, y0 + 0.2, y1 - 0.2, 9.7, 11.9, WHITE)
    s.box(-GATE + 0.05, GATE - 0.05, y0 + 0.05, y1 - 0.05, 11.85, 12.15, WHITE)
    if not fine:
        return
    s.box(-2.25, 2.25, y0 + 0.02, y1 + 0.2, -1.0, 0.05, STONE)
    for y, d in ((y0, 180), (y1, 0)):
        t = Turned(s, 0, y, d)
        for e in (-1, 1):
            for x in (2.85, 5.05):
                cella.box(t, e * x - 0.42, e * x + 0.42, -0.2, 0.5, -1.0, 0.9, WHITE)
                cella.drum(t, e * x, 0.08, 0.3, 0.26, 0.88, 8.5, SHAFT, 10)
                cella.drum(t, e * x, 0.08, 0.27, 0.42, 8.45, 9.0, WHITE, 8)
                cella.box(t, e * x - 0.4, e * x + 0.4, -0.2, 0.46, 8.95, 9.18, WHITE)
            q = Turned(t, e * 3.95, 0, 0)
            R.field(q, -0.55, 0.55, 2.2, 4.8, STONE)
            R.person(q, 0, 2.25, 2.1, WHITE, 'toga' if e > 0 else 'dress', turn=-e)
        q = Turned(t, 0, -0.2, 0)                           # an emperor on horseback and a woman who asks for justice
        R.field(q, -3.2, 3.2, 10.0, 11.65, STONE)
        R.horseman(q, 0.9, 10.05, 1.45, WHITE, turn=-1)
        R.person(q, -0.9, 10.05, 1.25, WHITE, 'dress', turn=1)
        for x in (-2.0, 2.1, 2.7):
            R.person(q, x, 10.05, 1.4, WHITE, 'soldier', turn=1 if x < 0 else -1)


def build_L0():
    s = Sink()
    shell(s)
    roofs(s)
    gate(s)
    n = 30                                                  # columns 3.35 m apart down the long sides
    for e in (-1, 1):
        for i in range(n + 1):
            Q.small_column(s, e * CX, -HY + 0.7 + (CY + HY - 0.7) * i / n, STEP - 0.02, D, COL + 0.03, SHAFT, WHITE)
        m = 5
        for i in range(m):
            Q.small_column(s, e * (GATE + 1.6 + (CX - GATE - 1.6) * i / m), CY, STEP - 0.02, D, COL + 0.03, SHAFT, WHITE)
        for i in range(5):                                  # honorific statues along the edge of the paving
            t = Turned(s, e * (HX - DEEP - 2.2), -38 + 18 * i, 90 * e)
            cella.box(t, -0.6, 0.6, -0.6, 0.6, 0.0, 1.5, STONE)
            cella.figure(t, 0, 0, 1.48, 2.1, WHITE)
    cella.box(s, -2.2, 2.2, -36.2, -33.4, 0.0, 0.3, STONE)   # altar on the axis of the temple
    cella.box(s, -1.5, 1.5, -35.6, -34.0, 0.28, 1.35, WHITE)
    cella.box(s, -1.65, 1.65, -35.75, -33.85, 1.3, 1.5, WHITE)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    roofs(s)
    gate(s, False)
    for e in (-1, 1):
        for i in range(11):
            y = -HY + 0.7 + (CY + HY - 0.7) * i / 10
            s.box(e * CX - 0.3, e * CX + 0.3, y - 0.3, y + 0.3, 0.0, BEAM + 0.02, SHAFT)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1200})
