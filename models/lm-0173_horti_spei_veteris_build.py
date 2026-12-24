"""lm-0173 Horti Spei Veteris: the palace that Septimius Severus had begun on the eastern edge of the city, later the Sessorium.

    blender --background --factory-startup --python models/lm-0173_horti_spei_veteris_build.py

Builds lm-0173_horti_spei_veteris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the front of the great hall on the ground (Z = 0). +Y is the front, to the north-west: the garden court lies before the hall.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
from lm_common import Sink, Turned, wall

NAME = 'lm-0173_horti_spei_veteris'
HX, HB = 11.9, -36.0                                        # the great hall: half width and back, 36.5 by 21.8 m inside as in Santa Croce
TOP = 19.0
CX, CY0, CY1 = 34.0, 2.0, 56.0                              # the court before it
DEEP, COL, D = 6.0, 5.6, 0.66
BRICK, STONE, WHITE, TILE, WOOD, WALL = 'brick', 'travertine', 'marble', 'tile', 'timber', 'stucco_white'
CY, CH = (CY0 + CY1) / 2, (CY1 - CY0) / 2
BEAM = 0.3 + COL
GATE = 4.0


def hall(s, fine=True):
    T = 1.3
    ends = [(HB + 5.4 + 6.6 * i - 1.75, HB + 5.4 + 6.6 * i + 1.75) for i in range(5)]
    for e in (-1, 1):
        y = sorted((e * HX, e * (HX + T)))
        lo = [(a, b, 5.0, True) for a, b in ends] if fine else []
        up = [(a, b, 14.2, True) for a, b in ends] if fine else []
        wall(s, HB, 0.0, -1.0, 9.6, lo, y[0], y[1], BRICK, axis='y')
        wall(s, HB + 0.01, -0.01, 9.58, TOP, up, y[0] + 0.01, y[1] - 0.01, BRICK, axis='y')
        s.box(*sorted((e * (HX - 0.12), e * (HX + T + 0.12))), HB - T, 0.05, 9.3, 9.62, STONE)
    s.box(-HX - T + 0.02, HX + T - 0.02, HB - T, HB + 0.02, -1.0, TOP - 0.02, BRICK, mats={'Y': WALL})
    wall(s, -HX - T + 0.03, HX + T - 0.03, -1.0, TOP - 0.03, [(-2.4, 2.4, 7.4, False)] if fine else [], -T, 0.0, BRICK)
    for y0, y1 in ((HB - T - 0.35, HB - T + 0.3), (-0.3, 0.35)):
        s.box(-HX - T - 0.35, HX + T + 0.35, y0, y1, TOP - 0.6, TOP + 0.05, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * (HX + T - 0.3), e * (HX + T + 0.36))), HB - T, 0.0, TOP - 0.61, TOP + 0.04, STONE)
    s.prism([(-HX - T - 0.5, TOP), (HX + T + 0.5, TOP), (0, TOP + 5.2)], HB - T - 0.5, 0.5, [WOOD, TILE, TILE], WALL, axis='y')
    if not fine:
        return
    s.box(-HX - 0.02, HX + 0.02, HB - 0.02, 0.02, -0.9, 0.12, WHITE)
    s.box(-HX - 0.05, HX + 0.05, HB - 0.05, -T + 0.05, TOP - 1.3, TOP - 0.7, WOOD)                    # flat ceiling
    for i in range(1, 7):
        y = HB + 36.0 * i / 7
        s.box(-HX - 0.02, HX + 0.02, y - 0.3, y + 0.3, TOP - 1.8, TOP - 1.25, WOOD)
    for e in (-1, 1):
        s.box(*sorted((e * 2.4, e * 3.0)), -0.2, 0.25, -0.5, 7.8, STONE)
        for i in range(6):                                  # columns of coloured marble along the walls would come here: bases stand ready
            y = HB + 2.1 + 6.6 * i
            if y < -1.5:
                s.box(*sorted((e * (HX - 1.5), e * (HX - 0.3))), y - 0.6, y + 0.6, 0.1, 0.7, WHITE)
                if i in (0, 1, 2):
                    Q.small_column(s, e * (HX - 0.9), y, 0.68, 0.85, 7.4, WHITE, WHITE, n=10)
                    s.box(*sorted((e * (HX - 1.5), e * (HX + 0.02))), y - 0.6, y + 0.6, 8.05, 8.7, WHITE)
    s.box(-3.1, 3.1, -0.2, 0.3, 7.38, 8.1, STONE)
    s.box(-4.0, 4.0, HB, HB + 3.4, 0.1, 0.62, WHITE)        # the seat of the emperor
    for k in range(1):
        s.box(-3.0, 3.0, HB + 3.38, HB + 3.75, 0.1, 0.36, WHITE)
    cella.enthroned(s, 0, HB + 1.5, 0.6, 2.9, WHITE, WOOD)


def court(s, fine=True):
    Q.frame(s, CX, CH, DEEP + 0.4, -1.0, 0.3, STONE, cy=CY)
    for e in (-1, 1):
        s.box(*sorted((e * (CX - 0.7), e * (CX - 0.02))), CY0 + 0.02, CY1 - 0.02, 0.25, BEAM + 0.8, WALL)
        s.box(*sorted((e * GATE, e * (CX - 0.65))), CY1 - 0.7, CY1 - 0.04, 0.25, BEAM + 0.78, WALL)
        s.box(*sorted((e * (HX + 1.4), e * (CX - 0.65))), CY0 + 0.04, CY0 + 0.7, 0.25, BEAM + 0.76, WALL)
    k = DEEP - 0.3
    Q.frame(s, CX - k + 0.34, CH - k + 0.34, 0.68, BEAM - 0.02, BEAM + 0.72, WHITE, cy=CY)
    Q.shed(s, (CX - k - 0.6, CH - k - 0.6, BEAM + 0.9), (CX + 0.35, CH + 0.35, BEAM + 2.5), 0.22, TILE, WOOD, STONE, cy=CY)
    wall(s, -GATE - 0.02, GATE + 0.02, -1.0, 8.6, [(-1.9, 1.9, 4.2, True)] if fine else [], CY1 - 0.9, CY1 + 0.5, BRICK)
    s.box(-GATE - 0.35, GATE + 0.35, CY1 - 1.1, CY1 + 0.8, 8.55, 9.1, STONE)
    s.prism([(-GATE - 0.5, 9.05), (GATE + 0.5, 9.05), (0, 11.0)], CY1 - 1.2, CY1 + 0.9, [WOOD, TILE, TILE], STONE, axis='y')
    if not fine:
        return
    for x, y, i in Q.along(CX - k, CH - k, 3.6, cy=CY):
        if abs(x) > 1.4 or y < CY:
            if not (abs(x) < 1.4 and y < CY):
                Q.small_column(s, x, y, 0.28, D, COL, WHITE, WHITE)
    for x0, x1, y0, y1 in ((-4.3, -3.9, 16.0, 42.0), (3.9, 4.3, 16.0, 42.0), (-3.92, 3.92, 16.0, 16.4), (-3.92, 3.92, 41.6, 42.0)):    # the long pool
        s.box(x0, x1, y0, y1, -0.5, 0.45, WHITE)
    s.box(-3.95, 3.95, 16.3, 41.7, -0.5, 0.05, STONE)
    for e in (-1, 1):
        for y in (13.0, 45.0):
            s.box(e * 8.0 - 0.6, e * 8.0 + 0.6, y - 0.6, y + 0.6, -0.4, 1.3, STONE)
            cella.figure(Turned(s, e * 8.0, y, 90 * e), 0, 0, 1.28, 2.0, WHITE)


def baths(s, fine=True):
    """The small baths on the right of the hall: three vaulted rooms and a round one."""
    x0, x1 = HX + 3.6, HX + 24.0
    for i, (a, b, h) in enumerate(((-12.6, -1.5, 8.2), (-24.0, -12.55, 9.4))):
        s.box(x0, x1, a, b, -1.0, h, BRICK)
        s.prism([(a - 0.3, h - 0.02), (b + 0.3, h - 0.02)] + [((a + b) / 2 + (b - a + 0.6) / 2 * math.cos(math.pi * k / 8), h + 3.4 * math.sin(math.pi * k / 8)) for k in range(1, 8)], x0 - 0.3, x1 + 0.3, TILE, BRICK, axis='x')
        if fine:
            f = K.Xf(s, p=(x1, 0), ex=(0, -1), ey=(1, 0))
            I.windows(f, -b + 0.6, -a - 0.6, 2, 2.6, 2.4, 3.8, pane=WOOD, sill=STONE)
    K.revolve(s, [(0, -1.0), (7.2, -1.0), (7.2, 8.0), (7.5, 8.0), (7.5, 8.5), (6.4, 10.4), (3.6, 12.2), (1.4, 12.8), (0, 12.8)], [BRICK, BRICK, STONE, STONE, TILE, TILE, TILE, STONE], sides=20 if fine else 10, cx=x0 + 9.0, cy=-30.0)


def house(s, fine=True):
    """Rooms of the family on the left, two floors round a small yard."""
    x1, x0 = -HX - 3.6, -HX - 24.0
    ya, yb = -34.0, -1.5
    m, w = (x0 + x1) / 2, 4.2
    for a, b in ((x0, m - w), (m + w, x1)):
        s.box(a, b, ya, yb, -1.0, 9.0, BRICK, mats={'X': WALL if b < m else BRICK, 'x': WALL if a > m else BRICK})
        I.tiled(s, a, b, ya, yb, 8.98, 2.0, 0.4, tile=TILE, gable=BRICK, under=WOOD, axis='y')
    for a, b in ((ya, ya + 7.0), (yb - 7.0, yb)):
        s.box(m - w - 0.05, m + w + 0.05, a + 0.02, b - 0.02, -1.0, 8.96, BRICK)
        I.tiled(s, m - w - 2.2, m + w + 2.2, a, b, 8.97, 1.7, 0.36, tile=TILE, gable=BRICK, under=WOOD)
    if not fine:
        return
    s.box(m - w - 0.05, m + w + 0.05, ya + 6.9, yb - 6.9, -0.9, 0.05, STONE)
    for f, a, b, n in ((K.Xf(s, p=(x0, 0), ex=(0, 1), ey=(-1, 0)), ya + 1, yb - 1, 8), (K.Xf(s, p=(0, ya), ex=(-1, 0), ey=(0, -1)), -x1 + 1, -x0 - 1, 5)):
        I.windows(f, a, b, n, 1.6, 1.0, 1.4, pane=WOOD, sill=STONE)
        I.windows(f, a, b, n, 5.6, 1.1, 1.7, pane=WOOD, sill=STONE)
        f.box(a - 1.05, b + 1.05, -0.05, 0.14, 4.4, 4.66, STONE, faces='xXYZz')


def works(s):
    """The palace is not finished: scaffolding on the back of the hall, blocks and a crane."""
    y = HB - 1.3
    for x in (-11.0, -6.6, -2.2, 2.2, 6.6, 11.0):
        for d in (0.7, 2.1):
            cella.drum(s, x, y - d, 0.09, 0.07, -0.3, 18.6, WOOD, 5)
        for z in (3.6, 7.2, 10.8, 14.4, 17.6):
            cella.box(s, x - 0.06, x + 0.06, y - 2.3, y - 0.02, z - 0.14, z - 0.02, WOOD)
    for i, z in enumerate((3.6, 7.2, 10.8, 14.4, 17.6)):
        for d in (0.7, 2.1):
            cella.box(s, -11.4, 11.4, y - d - 0.17, y - d - 0.07, z - 0.28, z - 0.14, WOOD)
        a, b = ((-11.4, 11.4), (-11.4, 4.6), (-4.4, 11.4), (-11.4, 11.4), (-7.0, 7.0))[i]
        cella.box(s, a, b, y - 2.2, y - 0.4, z - 0.02, z + 0.06, WOOD)
    for i, (x, yy, a) in enumerate(((-9, -43.5, 10), (-6.2, -44.2, 35), (4, -43.8, 0), (6.5, -44.6, 60), (9.2, -43.2, 20))):
        t = Turned(s, x, yy, a)
        cella.box(t, -0.9, 0.9, -0.5, 0.5, -0.2, 0.75, STONE if i % 2 else WHITE)
        if i % 2 == 0:
            cella.box(t, -0.7, 0.6, -0.45, 0.4, 0.74, 1.4, STONE)


def build_L0():
    s = Sink()
    hall(s)
    court(s)
    baths(s)
    house(s)
    works(s)
    return s


def build_L1():
    s = Sink()
    hall(s, False)
    court(s, False)
    baths(s, False)
    house(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
