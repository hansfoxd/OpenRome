"""lm-0162 Arcus Germanici: the arch the Senate voted in AD 19 for Germanicus, at the east end of the Circus Flaminius.

    blender --background --factory-startup --python models/lm-0162_arcus_germanici_build.py

Builds lm-0162_arcus_germanici_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the passage on the ground (Z = 0). +Y is the face with the title, towards the Circus Flaminius.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0162_arcus_germanici'
HX, HY = 6.2, 2.4                                           # half length and half depth of the body
OPEN, SPRING = 2.4, 5.2                                     # half the passage and the foot of its arch
FOOT, ENT, ATTIC, TOP = 1.5, 8.6, 9.9, 13.0
STONE, WHITE, GOLD, RED = 'travertine', 'marble', 'bronze_gilt', 'marble_giallo'


def body(s):
    wall(s, -HX, HX, -1.0, ENT + 0.05, [(-OPEN, OPEN, SPRING, True)], -HY, HY, WHITE)
    s.box(-HX - 0.1, HX + 0.1, -HY - 0.1, HY + 0.1, ENT, ENT + 0.55, WHITE)
    s.box(-HX - 0.03, HX + 0.03, -HY - 0.03, HY + 0.03, ENT + 0.5, ENT + 0.95, WHITE)
    s.box(-HX - 0.45, HX + 0.45, -HY - 0.45, HY + 0.45, ENT + 0.9, ATTIC, WHITE)
    s.box(-HX + 0.15, HX - 0.15, -HY + 0.15, HY - 0.15, ATTIC - 0.02, TOP - 0.3, WHITE)
    s.box(-HX, HX, -HY, HY, TOP - 0.33, TOP, WHITE)


def face(s, deg):
    t = Turned(s, 0, 0, deg)
    b = lambda *a: cella.box(t, *a)
    for e in (-1, 1):
        a, c = sorted((e * (OPEN + 0.05), e * (HX + 0.12)))
        b(a, c, HY - 0.3, HY + 0.5, -1.0, 0.3, STONE)
        for x in (e * 3.0, e * 5.6):                        # half columns on tall feet
            b(x - 0.45, x + 0.45, HY - 0.3, HY + 0.42, 0.28, FOOT, WHITE)
            b(x - 0.52, x + 0.52, HY - 0.3, HY + 0.49, FOOT - 0.16, FOOT + 0.02, WHITE)
            cella.drum(t, x, HY + 0.02, 0.4, 0.33, FOOT, FOOT + 0.25, WHITE, 10)
            cella.drum(t, x, HY + 0.02, 0.31, 0.27, FOOT + 0.22, ENT - 0.62, RED, 10)
            cella.drum(t, x, HY + 0.02, 0.27, 0.42, ENT - 0.65, ENT - 0.1, WHITE, 8)
            b(x - 0.4, x + 0.4, HY - 0.3, HY + 0.42, ENT - 0.13, ENT + 0.03, WHITE)
        q = Turned(t, e * 4.3, HY, 0)                       # the peoples he beat, bound beside their arms
        R.field(q, -0.75, 0.75, 1.9, 4.6, GOLD)
        R.person(q, -0.36 * e, 1.95, 1.9, WHITE, 'captive', turn=e)
        R.trophy(q, 0.3 * e, 1.95, 2.35, WHITE, GOLD)
        R.field(q, -0.75, 0.75, 5.2, 7.3, GOLD)
        R.person(q, 0, 5.25, 1.85, WHITE, 'soldier', turn=-e)
        q = Turned(t, e * 5.05, HY - 0.15, 0)               # their gilded signs at the corners of the attic
        R.trophy(q, 0.0, ATTIC + 0.12, 2.5, GOLD, GOLD)
    b(-0.3, 0.3, HY - 0.3, HY + 0.3, SPRING + OPEN - 0.12, ENT + 0.02, WHITE)
    b(-4.1, 4.1, HY - 0.4, HY - 0.03, ATTIC + 0.3, TOP - 0.5, WHITE)       # the title
    for x0, x1, z0, z1 in ((-4.1, 4.1, ATTIC + 0.18, ATTIC + 0.34), (-4.1, 4.1, TOP - 0.54, TOP - 0.38), (-4.2, -4.05, ATTIC + 0.18, TOP - 0.38), (4.05, 4.2, ATTIC + 0.18, TOP - 0.38)):
        b(x0, x1, HY - 0.4, HY + 0.05, z0, z1, GOLD)


def build_L0():
    s = Sink()
    body(s)
    face(s, 0)
    face(s, 180)
    for e in (-1, 1):
        a, c = sorted((e * (OPEN - 0.12), e * (OPEN + 0.4)))
        s.box(a, c, -HY - 0.12, HY + 0.12, SPRING - 0.3, SPRING + 0.02, WHITE)
        for i, x in enumerate((3.3, 4.4, 5.5)):             # his family round the chariot (the game sets the four horses on the top)
            for k in (-1, 1):
                t = Turned(s, e * x, k * 1.5, 0 if k > 0 else 180)
                cella.box(t, -0.32, 0.32, -0.32, 0.32, TOP - 0.02, TOP + 0.1, WHITE)
                cella.figure(t, 0, 0, TOP + 0.08, 2.05 if i % 2 else 1.95, GOLD if i == 1 else WHITE)
    return s


def build_L1():
    s = Sink()
    body(s)
    for y in (-1, 1):
        for e in (-1, 1):
            for x in (3.0, 5.6):
                s.box(e * x - 0.33, e * x + 0.33, *sorted((y * (HY - 0.1), y * (HY + 0.35))), -1.0, ENT + 0.02, RED)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 600})
