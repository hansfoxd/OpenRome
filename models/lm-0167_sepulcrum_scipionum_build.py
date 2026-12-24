"""lm-0167 Sepulcrum Scipionum: the family tomb of the Cornelii Scipiones, cut into a bank of tufa between the Via Appia and the Via Latina.

    blender --background --factory-startup --python models/lm-0167_sepulcrum_scipionum_build.py

Builds lm-0167_sepulcrum_scipionum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the grid of passages, on their floor (Z = 0). +Y is the front, to the north-east on the side road.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_relief                                            # its colours
from lm_common import Sink, Turned, wall

C.kit_common.PALETTE.update({'tufa_rock': 0x9a8566})

NAME = 'lm-0167_sepulcrum_scipionum'
IN, HIGH = 6.6, 2.35                                        # half the side of the burial hall, height of its passages
W = 1.9                                                     # width of a passage
YF = 7.5                                                    # plane of the front
FX = 8.2                                                    # its half length
POD, TOP = 3.7, 9.0                                         # foot with the three doors, top of the front
ROCK, TUFA, RED, WHITE, STONE, DARK = 'tufa_rock', 'tufa', 'painted_red', 'marble', 'travertine', 'basalt_dark'
DOORS = (-5.2, 0.0, 5.2)


def bank(s):
    """The tufa bank over and round the hall."""
    for e in (-1, 1):
        s.prism([(e * (IN + 4.4), -1.5), (e * IN, -1.5), (e * IN, 6.4), (e * (IN + 2.0), 6.4)], -IN - 2.0, YF - 0.75, ROCK, ROCK)
    s.prism([(-IN - 3.55, -1.5), (-IN, -1.5), (-IN, 6.35), (-IN - 1.9, 6.35)], -IN - 1.9, IN + 1.9, ROCK, ROCK, axis='x')
    s.box(-IN - 0.06, IN + 0.06, -IN - 0.06, YF - 0.7, HIGH, 6.3, ROCK)


def coffin(s, x, y, deg, mat):
    """A plain chest of tufa with its lid, against the wall."""
    t = Turned(s, x, y, deg)
    cella.box(t, -1.05, 1.05, 0.0, 0.62, -0.02, 0.78, mat)
    cella.box(t, -1.12, 1.12, -0.02, 0.68, 0.76, 0.92, mat)


def front(s, fine=True):
    wall(s, -FX, FX, -1.5, POD, [(x - 0.75, x + 0.75, 1.55, True) for x in DOORS[1:2]] if fine else [], YF - 0.8, YF, TUFA)
    s.box(-FX + 0.1, FX - 0.1, YF - 0.9, YF - 0.45, POD - 0.05, TOP - 1.0, TUFA)
    s.box(-FX - 0.2, FX + 0.2, YF - 1.0, YF + 0.35, POD - 0.03, POD + 0.32, STONE)
    s.box(-FX, FX, YF - 0.95, YF - 0.05, TOP - 1.05, TOP - 0.4, TUFA)
    s.box(-FX - 0.25, FX + 0.25, YF - 1.0, YF + 0.25, TOP - 0.42, TOP, STONE)
    if not fine:
        return
    for x in DOORS:
        for e in (-1, 1):                                   # frames of the three arches
            s.box(*sorted((x + e * 0.75, x + e * 1.05)), YF - 0.2, YF + 0.07, -1.0, 1.6, STONE)
        n = 8
        for i in range(n):
            a, b = math.pi * i / n, math.pi * (i + 1) / n
            P = lambda r, w, y: (x + r * math.cos(w), y, 1.6 + r * math.sin(w))
            m = (a + b) / 2
            s.poly([P(0.75, a, YF + 0.07), P(1.05, a, YF + 0.07), P(1.05, b, YF + 0.07), P(0.75, b, YF + 0.07)], (0, 1, 0), STONE)
            s.poly([P(1.05, a, YF + 0.07), P(1.05, a, YF - 0.1), P(1.05, b, YF - 0.1), P(1.05, b, YF + 0.07)], (math.cos(m), 0, math.sin(m)), STONE)
            s.poly([P(0.75, a, YF + 0.07), P(0.75, a, YF - 0.1), P(0.75, b, YF - 0.1), P(0.75, b, YF + 0.07)], (-math.cos(m), 0, -math.sin(m)), STONE)     # without it a body under the ring counts as inside the stone
        if x:                                               # the way to the later room, and the blind one
            pts = [(x - 0.75, 0.0), (x + 0.75, 0.0), (x + 0.75, 1.6)] + [(x + 0.75 * math.cos(math.pi * k / 8), 1.6 + 0.75 * math.sin(math.pi * k / 8)) for k in range(1, 8)] + [(x - 0.75, 1.6)]
            s.poly([(u, YF + 0.03, v) for u, v in pts], (0, 1, 0), DARK)
    for a, b in ((-FX + 0.05, -6.35), (-4.05, -1.15), (1.15, 4.05), (6.35, FX - 0.05)):                   # painted plaster with a wave along it
        s.box(a, b, YF - 0.1, YF + 0.03, 0.35, 3.35, RED)
        n = max(2, round((b - a) / 0.6))
        for i in range(n):
            u, w = a + (b - a) * i / n, (b - a) / n
            s.poly([(u + 0.03, YF + 0.045, 2.75), (u + w * 0.8, YF + 0.045, 2.75), (u + w * 0.62, YF + 0.045, 3.15)], (0, 1, 0), WHITE)
    for x in (-7.6, -5.0, -1.85, 1.85, 5.0, 7.6):           # half columns of the upper storey
        cella.box(s, x - 0.42, x + 0.42, YF - 0.5, YF + 0.05, POD + 0.3, POD + 0.55, STONE)
        cella.drum(s, x, YF - 0.42, 0.34, 0.29, POD + 0.53, TOP - 1.45, TUFA, 10)
        cella.box(s, x - 0.4, x + 0.4, YF - 0.5, YF - 0.02, TOP - 1.48, TOP - 1.02, STONE)
    for x in (-3.42, 0.0, 3.42):                            # Africanus, Ennius and Asiaticus
        s.box(x - 0.75, x + 0.75, YF - 0.5, YF - 0.43, POD + 0.35, POD + 3.35, DARK)
        for e in (-1, 1):
            s.box(*sorted((x + e * 0.72, x + e * 0.95)), YF - 0.5, YF - 0.3, POD + 0.3, POD + 3.5, STONE)
        s.box(x - 0.96, x + 0.96, YF - 0.5, YF - 0.28, POD + 3.33, POD + 3.6, STONE)
        cella.box(s, x - 0.45, x + 0.45, YF - 0.44, YF + 0.2, POD + 0.3, POD + 0.6, STONE)
        cella.figure(Turned(s, x, YF - 0.12, 0), 0, 0, POD + 0.58, 2.3, WHITE)


def build_L0():
    s = Sink()
    bank(s)
    front(s)
    s.box(-IN - 0.05, IN + 0.05, -IN - 0.05, YF - 0.02, -1.4, 0.02, ROCK)
    s.box(-0.75, 0.75, YF - 0.1, YF + 0.9, -1.4, -0.02, STONE)
    a, b = W / 2, IN - W                                    # four piers of living rock between the passages
    for x in (-1, 1):
        s.box(*sorted((x * a, x * b)), a, b + 0.02, 0.0, HIGH + 0.03, ROCK)
        s.box(*sorted((x * a, x * b)), -b, -a, 0.0, HIGH + 0.03, ROCK)
        s.box(*sorted((x * 0.7, x * (IN + 0.03))), IN - 0.25, YF - 0.72, 0.0, HIGH + 0.02, ROCK)          # beside the entrance
    # Barbatus at the end of the middle passage: a chest like an altar, with a Doric frieze
    y = -IN + 0.1
    s.box(-1.4, 1.4, y, y + 1.1, -0.01, 0.16, TUFA)
    s.box(-1.33, 1.33, y + 0.03, y + 1.02, 0.14, 1.16, TUFA)
    s.box(-1.42, 1.42, y, y + 1.12, 1.14, 1.3, TUFA)
    s.box(-1.3, 1.3, y + 0.05, y + 1.0, 1.28, 1.46, TUFA)
    for i in range(5):
        x = -1.08 + 0.54 * i
        s.box(x - 0.09, x + 0.09, y + 0.9, y + 1.05, 0.92, 1.12, TUFA)
        if i < 4:
            s.box(x + 0.2, x + 0.34, y + 0.9, y + 1.04, 0.95, 1.09, STONE)
    for e in (-1, 1):
        cella.drum(Turned(s, 0, 0), e * 1.25, y + 0.55, 0.13, 0.13, 1.28, 1.56, TUFA, 8)
    L = IN + 0.0
    for x, yy, d in ((-L, -3.6, -90), (-L, -0.9, -90), (-L, 1.9, -90), (L, -3.4, 90), (L, -0.6, 90), (L, 2.2, 90), (-3.7, -L, 0), (3.7, -L, 0)):
        coffin(s, x, yy, d, TUFA)
    return s


def build_L1():
    s = Sink()
    bank(s)
    front(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 300})
