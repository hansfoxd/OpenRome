"""lm-0176 Domus Cilonis: the mansion on the Little Aventine that Septimius Severus gave to Fabius Cilo, prefect of the city.

    blender --background --factory-startup --python models/lm-0176_domus_cilonis_build.py

Builds lm-0176_domus_cilonis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the house on the ground of its upper side (Z = 0). +Y is the front on the street, uphill; on the -Y side the ground lies some 4 m lower and a wall with arches holds the terrace.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_figures as FG
import lm_insula_common as I
from lm_common import Sink, Turned, wall

NAME = 'lm-0176_domus_cilonis'
HX, HY = 23.0, 20.0
WING = 8.5                                                  # depth of the wings left and right
YF, YB = 11.0, -8.5                                         # the court between the front range and the hall
HALL = 7.0                                                  # half width of the audience hall
EAVE, TOP = 8.6, 12.5
CX = HX - WING
CY, CH = (YF + YB) / 2, (YF - YB) / 2
WALL, STONE, TILE, WHITE, RED, DARK = 'stucco_white', 'travertine', 'tile', 'marble', 'painted_red', 'basalt_dark'


def shell(s, fine=True):
    s.box(-HX, HX, -HY, HY, -5.6, 0.0, STONE, mats={'Z': STONE})
    for e in (-1, 1):
        s.box(*sorted((e * CX, e * (HX - 0.01))), -HY + 0.01, YF + 0.02, -0.5, EAVE, WALL, mats={('x' if e > 0 else 'X'): RED})
        I.tiled(s, *sorted((e * CX, e * HX)), -HY, YF + 2.0, EAVE - 0.03, 2.3, 0.45, tile=TILE, gable=WALL, under=STONE, axis='y')
    # the front range, a hall of entrance through its middle
    wall(s, -HX + 0.02, HX - 0.02, -0.5, EAVE + 0.4, [(-2.0, 2.0, 4.6, False)] if fine else [], HY - 0.8, HY - 0.02, WALL)
    wall(s, -HX + 0.03, HX - 0.03, -0.5, EAVE + 0.38, [(-2.6, 2.6, 4.6, False)] if fine else [], YF, YF + 0.8, WALL)
    for e in (-1, 1):
        s.box(*sorted((e * 3.4, e * (HX - 0.04))), YF + 0.4, HY - 0.4, -0.5, EAVE + 0.36, WALL, mats={('x' if e > 0 else 'X'): RED})
    s.box(-3.45, 3.45, YF + 0.4, HY - 0.4, 5.4, EAVE + 0.35, WALL)
    I.tiled(s, -HX, HX, YF, HY, EAVE + 0.34, 2.5, 0.5, tile=TILE, gable=WALL, under=STONE)
    # the audience hall, higher than the rest, with an apse over the slope
    holes = [(-4.9, -3.3, 4.2, True), (-1.7, 1.7, 5.4, False), (3.3, 4.9, 4.2, True)] if fine else []
    wall(s, -HALL, HALL, -0.5, TOP, holes, YB - 0.9, YB, WALL)
    for e in (-1, 1):
        s.box(*sorted((e * (HALL - 0.8), e * HALL)), -HY + 0.02, YB - 0.4, -0.5, TOP - 0.02, WALL, mats={('x' if e > 0 else 'X'): RED})
    n = 10                                                  # the apse
    P = lambda r, i: (r * math.cos(math.pi * i / n), -HY + 0.6 - r * math.sin(math.pi * i / n))
    K.revolve(s, [(4.2, -5.4), (5.0, -5.4), (5.0, 9.4), (4.2, 9.4)], [STONE, WALL, WALL, WALL], sides=n, cx=0.0, cy=-HY + 0.6, a0=math.pi, a1=2 * math.pi)
    K.slab_poly(s, [P(4.25, n - i) for i in range(n + 1)], -5.4, 0.62, STONE, STONE)
    cone = [(5.35 * math.cos(math.pi * i / n), -HY + 0.4 - 5.35 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for a, b in zip(cone, cone[1:]):
        s.poly([(a[0], a[1], 9.35), (b[0], b[1], 9.35), (0, -HY + 0.35, 11.6)], (a[0] + b[0], a[1] + b[1] + 2 * HY, 6), TILE)
    s.poly([(p[0], p[1], 9.35) for p in cone], (0, 0, -1), WALL)
    s.poly([(cone[0][0], cone[0][1], 9.35), (cone[-1][0], cone[-1][1], 9.35), (0, -HY + 0.35, 11.6)], (0, 1, 0), WALL)
    for e in (-1, 1):
        s.box(*sorted((e * 4.2, e * (HALL - 0.02))), -HY + 0.03, -HY + 0.85, -0.5, TOP - 0.03, WALL)
    s.box(-4.25, 4.25, -HY + 0.04, -HY + 0.84, 9.3, TOP - 0.04, WALL)
    s.box(-HALL + 0.03, HALL - 0.03, -HY + 0.05, YB - 0.05, 10.6, TOP - 0.05, STONE)                  # ceiling
    I.tiled(s, -HALL, HALL, -HY, YB, TOP - 0.03, 2.9, 0.5, tile=TILE, gable=WALL, under=STONE, axis='y')


def terrace(s):
    """The arches that carry the back of the house over the slope."""
    f = K.Xf(s, p=(0, -HY), ex=(-1, 0), ey=(0, -1))
    for e in (-1, 1):
        for i in range(3):
            m = e * (8.4 + 5.2 * i)
            pts = [(m - 1.7, -5.0), (m + 1.7, -5.0)] + [(m + 1.7 * math.cos(math.pi * k / 6), -2.6 + 1.7 * math.sin(math.pi * k / 6)) for k in range(7)]
            f.poly([(x, 0.02, z) for x, z in pts], (0, 1, 0), DARK)
    for e in (-1, 1):                                       # parapets of the small yards beside the hall
        s.box(*sorted((e * (HALL - 0.05), e * (CX + 0.05))), -HY + 0.02, -HY + 0.4, -0.3, 1.1, WALL)
    f.box(-HX - 0.15, -5.2, -0.05, 0.18, -0.4, 0.02, STONE)
    f.box(5.2, HX + 0.15, -0.05, 0.18, -0.4, 0.02, STONE)


def court(s, fine=True):
    k = 3.4
    Q.shed(s, (CX - k - 0.5, CH - k - 0.5, 5.2), (CX + 0.02, CH + 0.02, 6.6), 0.2, TILE, STONE, WHITE, cy=CY)
    Q.frame(s, CX - k + 0.3, CH - k + 0.3, 0.6, 4.45, 5.02, WHITE, cy=CY)
    Q.frame(s, CX + 0.02, CH + 0.02, k + 0.4, -0.4, 0.16, STONE, cy=CY)
    if not fine:
        return
    for x, y, i in Q.along(CX - k, CH - k, 3.0, cy=CY):
        if abs(x) > 1.4:
            Q.small_column(s, x, y, 0.15, 0.55, 4.33, WHITE, WHITE)
    x, y0, y1 = 3.4, CY - 3.4, CY + 3.4                     # the pool with its fountain
    for a, b, c, d in ((-x, x, y0, y0 + 0.35), (-x, x, y1 - 0.35, y1), (-x, -x + 0.35, y0 + 0.02, y1 - 0.02), (x - 0.35, x, y0 + 0.02, y1 - 0.02)):
        s.box(a, b, c, d, -0.3, 0.45, WHITE)
    s.box(-x + 0.3, x - 0.3, y0 + 0.3, y1 - 0.3, -0.3, 0.3, DARK)
    cella.drum(s, 0, CY, 0.35, 0.3, 0.0, 1.0, WHITE, 8)
    cella.drum(s, 0, CY, 0.3, 1.0, 0.98, 1.25, WHITE, 12)
    for e in (-1, 1):
        for y in (CY - 2.6, CY + 2.6):
            FG.pedestal(Turned(s, e * 6.6, y, 90 * e), 0.35, 0.32, 0.0, 1.0, WHITE, foot=0.3)
            cella.figure(Turned(s, e * 6.6, y, 90 * e), 0, 0, 0.98, 1.8, WHITE)


def build_L0():
    s = Sink()
    shell(s)
    terrace(s)
    court(s)
    s.box(-HALL + 0.7, HALL - 0.7, -HY + 0.2, YB - 0.05, -0.4, 0.17, WHITE)                          # floor of the hall
    s.box(-3.45, 3.45, YF - 0.05, HY - 0.05, -0.4, 0.17, STONE)
    for e in (-1, 1):
        for i in range(4):                                  # columns along the walls of the hall
            Q.small_column(s, e * 5.6, YB - 2.0 - 2.7 * i, 0.16, 0.6, 5.6, RED, WHITE)
        s.box(*sorted((e * 5.2, e * 6.25)), -HY + 1.0, YB - 1.0, 5.72, 6.4, WHITE)
        for y in (YF + 2.6, HY - 2.6):
            s.box(*sorted((e * 2.7, e * 3.42)), y - 1.0, y + 1.0, 0.0, 0.62, STONE)                  # benches for those who wait
    cella.enthroned(s, 0, -HY - 1.4, 0.6, 2.6, WHITE, STONE)                                          # the prefect's chair, his statue on it
    for e in (-1, 1):                                       # the porch
        Q.small_column(s, e * 2.9, HY + 1.7, 0.16, 0.6, 4.7, WHITE, WHITE, n=10)
        FG.pedestal(Turned(s, e * 5.6, HY + 1.0), 0.45, 0.4, 0.0, 1.3, WHITE, foot=0.5)
        cella.figure(Turned(s, e * 5.6, HY + 1.0), 0, 0, 1.28, 2.0, WHITE)
    s.box(-3.7, 3.7, HY - 0.1, HY + 2.4, -0.6, 0.17, STONE)
    s.box(-3.6, 3.6, HY - 0.1, HY + 2.2, 4.84, 5.5, WHITE)
    s.prism([(-3.9, 5.48), (3.9, 5.48), (0, 7.0)], HY - 0.3, HY + 2.4, [STONE, TILE, TILE], WHITE, axis='y')
    f = K.Xf(s, p=(0, HY))
    for a, b in ((-HX + 1.0, -4.6), (4.6, HX - 1.0)):
        I.windows(f, a, b, 5, 5.6, 1.1, 1.7, sill=STONE)
    for e in (-1, 1):
        g = K.Xf(s, p=(e * HX, 0), ex=(0, -e), ey=(e, 0))
        I.windows(g, -HY + 1.0, HY - 1.0, 9, 5.2, 1.1, 1.7, sill=STONE)
        I.windows(g, -HY + 1.0, HY - 1.0, 9, 1.8, 0.8, 1.2, sill=STONE)
        h = K.Xf(s, p=(e * HALL, 0), ex=(0, -e), ey=(e, 0))
        I.windows(h, *sorted((e * (HY - 1.0), e * (-YB + 1.0))), 3, 9.3, 1.5, 2.0, sill=STONE)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    court(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 13000, NAME + '_L1': 1000})
