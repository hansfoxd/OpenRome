"""lm-0147 Porticus Philippi: the raised double portico that L. Marcius Philippus built round the temple of Hercules of the Muses, beside
the Portico of Octavia, as in AD 210.

    blender --background --factory-startup --python models/lm-0147_porticus_philippi_build.py

Builds lm-0147_porticus_philippi_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court (Z = 0). +Y is the front towards the Circus Flaminius.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_figures as G
from lm_common import Sink, Turned, column, wall

NAME = 'lm-0147_porticus_philippi'
HX, HY, T = 36.0, 52.0, 0.8
UP, LOW = 3.0, 0.3                                          # floors of the outer and the inner walk
OUT, INN = 7.2, 13.4                                        # rows of columns, measured inwards from (HX, HY)
WH = 12.6
STONE, WHITE, GILT, TUFA = 'travertine', 'marble', 'bronze_gilt', 'tufa'
YT = -8.0                                                   # middle of the round temple
DOOR = (24.0, 1.5, 4.2)                                     # side doors of the front: |x|, half width, height
NINE = ('Clio', 'Euterpe', 'Thalia', 'Melpomene', 'Terpsichore', 'Erato', 'Polyhymnia', 'Urania', 'Calliope')


def walks(s, fine=True):
    Q.frame(s, HX, HY, OUT + 0.75, -2.6, UP, TUFA, top=STONE)
    Q.frame(s, HX - OUT - 0.7, HY - OUT - 0.7, INN - OUT + 0.05, -0.6, LOW, STONE)
    Q.frame(s, HX - INN - 0.7, HY - INN - 0.7, 0.4, -0.6, 0.15, STONE)
    # outer walls; the front has two small side doors
    for i, (ax, a0, a1, c0, c1) in enumerate((('y', -HY, HY, HX - T, HX), ('y', -HY, HY, -HX, -HX + T), ('x', -HX + T, HX - T, -HY, -HY + T), ('x', -HX + T, HX - T, HY - T, HY))):
        d = [(e * DOOR[0] - DOOR[1], e * DOOR[0] + DOOR[1], UP + DOOR[2], False) for e in (-1, 1)] if i == 3 else []
        wall(s, a0, a1, UP - 0.1, WH, d, c0, c1, TUFA, axis=ax)
    Q.frame(s, HX + 0.25, HY + 0.25, 0.4, WH - 0.55, WH - 0.05, WHITE)
    Q.shed(s, (HX - INN - 0.9, HY - INN - 0.9, 8.6), (HX + 0.3, HY + 0.3, WH + 0.45), 0.4)
    if not fine:
        Q.frame(s, HX - INN + 0.4, HY - INN + 0.4, 0.8, 7.25, 8.15, WHITE)
        return
    for x, y, i in Q.along(HX - OUT, HY - OUT, 3.75):
        column(s, x, y, UP - 0.02, 0.8, 6.62, shaft=WHITE, base=WHITE, n=8)
    for x, y, i in Q.along(HX - INN, HY - INN, 3.75):
        column(s, x, y, LOW - 0.02, 0.85, 7.0, shaft=WHITE, base=WHITE, n=8)
    Q.frame(s, HX - OUT + 0.45, HY - OUT + 0.45, 0.9, UP + 6.55, UP + 7.3, WHITE)
    Q.frame(s, HX - INN + 0.45, HY - INN + 0.45, 0.9, LOW + 6.95, LOW + 7.85, WHITE)
    for x, y, deg in ((-(HX - OUT - 0.7), 1.87, 270), (HX - OUT - 0.7, 1.87, 90), (0, -(HY - OUT - 0.7), 0), (0, HY - OUT - 0.7, 180), (-19.2, HY - OUT - 0.7, 180), (19.2, HY - OUT - 0.7, 180)):
        Q.flight(s, x, y, deg, 1.6, LOW, UP, WHITE, low=-0.3)
    for sx in (-1, 1):                                                 # the two side doors with their steps from the street
        x = sx * DOOR[0]
        Q.flight(s, x, HY - 0.02, 0, 2.6, -0.6, UP, STONE, low=-2.6)
        for e in (-1, 1):
            s.box(*sorted((x + e * 1.5, x + e * 1.95)), HY - 0.1, HY + 0.2, UP - 0.05, UP + 4.22, WHITE)
        s.box(x - 2.2, x + 2.2, HY - 0.12, HY + 0.4, UP + 4.2, UP + 4.85, WHITE)
        for e in (-1, 1):
            s.box(x + e * 1.42 - 0.07, x + e * 1.42 + 0.07, HY - T - 1.4, HY - T + 0.05, UP, UP + 4.1, GILT)
    for i in range(13):                                                # flat pillars on the street wall
        x = -HX + 0.8 + (2 * HX - 1.6) * i / 12
        if abs(abs(x) - DOOR[0]) > 2.6:
            s.box(x - 0.45, x + 0.45, HY - 0.05, HY + 0.22, -2.0, WH - 0.3, STONE)
    for sx in (-1, 1):                                                 # famous paintings on the walls: panels in gilt frames
        for y in (-36, -24, -12, 12, 24, 36):
            x = sx * (HX - T)
            s.box(*sorted((x, x - sx * 0.12)), y - 1.7, y + 1.7, UP + 1.5, UP + 4.0, GILT)
            s.box(*sorted((x, x - sx * 0.16)), y - 1.5, y + 1.5, UP + 1.7, UP + 3.8, 'timber')


def temple(s, fine=True):
    """The round temple on its high base with projecting blocks, a porch of four columns and the nine Muses."""
    top = 1.8
    R = 7.4
    K.slab_poly(s, [(-8.6, 4.2), (-8.6, YT - 2), (-6.4, YT - 8.6), (6.4, YT - 8.6), (8.6, YT - 2), (8.6, 4.2)], -0.6, top, WHITE, TUFA)
    if not fine:
        K.revolve(s, [(0, top), (R, top), (R, top + 9.6), (R + 0.7, top + 9.6), (0, top + 14.2)], [WHITE, WHITE, WHITE, 'tile'], sides=16, cy=YT)
        s.box(-4.9, 4.9, -1.0, 4.0, top + 6.6, top + 8.0, WHITE)
        return
    cella.round_room(s, 0, YT, R, top, top + 9.7, (2.4, 5.2), t=0.7, wall=WHITE, inner=STONE, floor=WHITE, ceiling='timber', trim=WHITE, leaf=GILT, image=None)
    C.ring(s, R - 0.3, R + 0.35, top + 8.4, top + 9.3, WHITE, sides=24, cy=YT)
    K.revolve(s, [(0, top + 9.5), (R + 0.75, top + 9.5), (R + 0.75, top + 9.95), (3.0, top + 13.0), (0, top + 14.0)], [WHITE, WHITE, 'tile', 'tile'], sides=24, cy=YT)
    s.box(-0.45, 0.45, YT - 0.45, YT + 0.45, top + 13.6, top + 15.2, GILT)
    for i in range(14):                                                # half columns round the wall
        a = math.radians(48 + (360 - 96) * i / 13)
        x, y = R * math.sin(a), YT + R * math.cos(a)
        Q.small_column(s, x, y, top, 0.62, 8.45, WHITE, WHITE)
    for x in (-4.2, -1.45, 1.45, 4.2):
        column(s, x, 3.1, top, 0.85, 6.9, shaft=WHITE, base=WHITE)
    for x in (-4.2, 4.2):
        column(s, x, 0.3, top, 0.85, 6.9, shaft=WHITE, base=WHITE)
    s.box(-4.85, 4.85, 2.55, 3.7, top + 6.85, top + 7.9, WHITE)
    for e in (-1, 1):
        s.box(*sorted((e * 3.7, e * 4.75)), -2.0, 2.6, top + 6.86, top + 7.88, WHITE)
    s.prism([(-5.3, top + 7.85), (5.3, top + 7.85), (0, top + 10.1)], -3.0, 4.1, [WHITE, 'tile', 'tile'], WHITE, axis='y')
    Q.flight(s, 0, 4.18, 0, 3.4, 0.0, top, WHITE)
    # Hercules with the lyre, and the Muses on the blocks of the base
    s.box(-1.3, 1.3, YT - 5.2, YT - 2.8, top, top + 1.5, WHITE)
    t = Turned(s, 0, YT - 4.0, 0)
    G.hercules(t, top + 1.48, 1.8, GILT)
    cella.box(t, -0.72, -0.4, 0.2, 0.45, top + 2.9, top + 3.8, GILT)
    spots = [(-1, 2.4), (-1, -2.0), (-1, -6.4), (-1, -10.8), (0, 0), (1, -10.8), (1, -6.4), (1, -2.0), (1, 2.4)]
    for (e, y), name in zip(spots, NINE):
        if e:
            x = e * (9.3 if y > -9 else 8.6)
            deg = -90 * e
        else:
            x, y, deg = 0.0, YT - 9.4, 180
        s.box(x - 1.05, x + 1.05, y - 1.05, y + 1.05, -0.6, top - 0.02, WHITE)
        s.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, top - 0.05, top + 0.5, STONE)
        cella.figure(Turned(s, x, y, deg), 0, 0, top + 0.48, 2.1, WHITE if name != 'Calliope' else GILT)

    # the first of the Muses on the base that names Fulvius Nobilior (dec-0048), beside the steps
    s.box(-6.4, -4.8, 4.9, 6.1, -0.3, 0.2, TUFA)
    s.box(-6.3, -4.9, 5.0, 6.0, 0.18, 1.3, TUFA)
    s.box(-6.4, -4.8, 4.9, 6.1, 1.28, 1.45, TUFA)
    cella.figure(Turned(s, -5.6, 5.5, 0), 0, 0, 1.43, 1.9, WHITE)


def sanctuary(s):
    """The fenced ground before the temple with the little bronze shrine of the Muses that Numa was said to have made."""
    y0, y1 = 13.0, 25.0
    for x0, x1, a, b in ((-6.2, -5.9, y0, y1), (5.9, 6.2, y0, y1), (-6.2, 6.2, y1 - 0.3, y1), (-6.2, -1.6, y0, y0 + 0.3), (1.6, 6.2, y0, y0 + 0.3)):
        s.box(x0, x1, a, b, -0.3, 1.0, WHITE)
        s.box(x0 - 0.06, x1 + 0.06, a - 0.06, b + 0.06, 0.95, 1.1, WHITE)
    Q.tholos(s, 0, 19.6, 0.0, 1.7, 2.9, 6, 0.32, GILT, WHITE, GILT, rise=1.5, m=16)
    s.box(-0.5, 0.5, 19.1, 20.1, 0.4, 1.4, WHITE)
    s.box(-1.0, 1.0, 14.6, 15.6, -0.2, 1.1, WHITE)


def build_L0():
    s = Sink()
    s.box(-HX + 1, HX - 1, -HY + 1, HY - 1, -1.0, 0.03, STONE)
    walks(s)
    temple(s)
    sanctuary(s)
    return s


def build_L1():
    s = Sink()
    s.box(-HX + 1, HX - 1, -HY + 1, HY - 1, -1.0, 0.03, STONE)
    walks(s, False)
    temple(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
