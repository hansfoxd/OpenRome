"""lm-0174 Ara Maxima Herculis Invicti: the great altar of Hercules in the Forum Boarium, on its platform of tufa blocks.

    blender --background --factory-startup --python models/lm-0174_ara_maxima_build.py

Builds lm-0174_ara_maxima_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the platform on the ground (Z = 0). +Y is the front with the stairs, towards the cattle market.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_figures as FG
import lm_shrine_common as H
from lm_common import Sink, Turned, wall

NAME = 'lm-0174_ara_maxima'
HX, HY = 10.85, 15.75                                       # the platform found under the church, 21.7 by 31.5
UP = 1.8                                                    # its height above the square
WY = 9.0                                                    # where the side walls end towards the front
DEEP, COL, D = 3.2, 4.2, 0.48
TUFA, WHITE, STONE, TILE, RED, GILT = 'tufa', 'marble', 'travertine', 'tile', 'painted_red', 'bronze_gilt'
CY, HH = (WY - HY + 0.5) / 2, (WY + HY - 0.5) / 2
IX = HX - 0.5
BEAM = UP + 0.05 + COL


def platform(s, fine=True):
    s.box(-HX, HX, -HY, HY, -1.0, UP - 0.25, TUFA)
    s.box(-HX - 0.16, HX + 0.16, -HY - 0.16, HY + 0.12, UP - 0.28, UP, STONE)
    s.box(-HX - 0.2, HX + 0.2, -HY - 0.2, HY - 0.1, -1.0, 0.32, TUFA)
    if fine:
        Q.flight(s, 0, HY + 0.12, 0, 5.0, 0.0, UP, STONE, tread=0.36, low=-0.8)
        for e in (-1, 1):
            a, b = sorted((e * 5.05, e * 5.75))
            s.box(a, b, HY - 0.05, HY + 2.3, -0.9, UP + 0.02, STONE)
            FG.pedestal(Turned(s, e * 5.4, HY + 1.8), 0.02, 0.02, UP - 0.05, 0.7, WHITE, foot=0.0)
            cella.drum(s, e * 5.4, HY + 1.8, 0.09, 0.3, UP + 0.6, UP + 1.3, GILT, 8)                 # bowls for incense


def enclosure(s, fine=True):
    sides = (0, 2, 3)
    Q.frame(s, IX, HH, 0.6, UP - 0.4, BEAM + 0.75, RED, cy=CY, sides=sides)
    Q.frame(s, IX + 0.05, HH + 0.05, 0.7, UP - 0.1, UP + 0.6, STONE, cy=CY, sides=sides)
    k = DEEP
    Q.frame(s, IX - k + 0.27, HH - k + 0.27, 0.54, BEAM - 0.02, BEAM + 0.6, WHITE, cy=CY, sides=sides)
    Q.shed(s, (IX - k - 0.45, HH - k - 0.45, BEAM + 0.75), (IX + 0.3, HH + 0.3, BEAM + 1.8), 0.2, TILE, STONE, WHITE, cy=CY, sides=sides)
    if fine:
        for x, y, i in Q.along(IX - k, HH - k, 2.55, cy=CY, sides=sides):
            Q.small_column(s, x, y, UP, D, COL + 0.05, WHITE, WHITE)
        for e in (-1, 1):                                   # the open ends of the side halls
            Q.small_column(s, e * (IX - k), WY - 0.4, UP, D, COL + 0.05, WHITE, WHITE)


def great_altar(s, fine=True):
    y = 1.6
    for i in range(4 if fine else 1):
        q = 0.42 * (3 - i)
        s.box(-3.4 - q, 3.4 + q, y - 1.5 - q, y + 1.5 + q, UP - 0.2, UP + 0.24 * (i + 1), STONE)
    z = UP + 0.94
    s.box(-2.9, 2.9, y - 1.15, y + 1.15, z, z + 0.3, WHITE)
    s.box(-2.65, 2.65, y - 0.9, y + 0.9, z + 0.28, z + 1.3, WHITE)
    s.box(-2.95, 2.95, y - 1.2, y + 1.2, z + 1.28, z + 1.56, WHITE)
    if not fine:
        return
    for e in (-1, 1):
        s.box(*sorted((e * 2.45, e * 2.9)), y - 1.15, y + 1.15, z + 1.54, z + 1.95, WHITE)
    s.box(-1.7, 1.7, y - 0.75, y + 0.75, z + 1.55, z + 1.66, TUFA)                                   # ashes and logs
    for i in range(4):
        cella.box(s, -1.4 + 0.75 * i, -0.95 + 0.75 * i, y - 0.6, y + 0.6, z + 1.64, z + 1.86, TILE)
    t = Turned(s, 0, y + 0.9)
    for x in (-1.9, 0.0, 1.9):                              # skulls of oxen and the club
        cella.box(t, x - 0.2, x + 0.2, 0.0, 0.09, z + 0.72, z + 1.0, WHITE)
        cella.box(t, x - 0.11, x + 0.11, 0.0, 0.1, z + 0.45, z + 0.74, WHITE)
        cella.box(t, x - 0.36, x + 0.36, 0.0, 0.07, z + 0.95, z + 1.04, WHITE)


def build_L0():
    s = Sink()
    platform(s)
    enclosure(s)
    great_altar(s)
    t = Turned(s, 0, -7.4)                                  # the god in bronze, his club beside him
    FG.pedestal(t, 0.9, 0.75, UP - 0.05, 1.5, WHITE, foot=0.1)
    FG.hercules(t, UP + 1.44, 1.75, GILT)
    for e in (-1, 1):
        for i, y in enumerate((-9.0, -5.2, -1.4, 2.4, 6.2)):    # gifts of the city praetors, one for every year
            u = Turned(s, e * 6.0, y, 90 * e)
            FG.pedestal(u, 0.3, 0.28, UP - 0.05, 1.05, WHITE, foot=0.05)
            if i % 2 == 0:
                cella.figure(u, 0, 0, UP + 0.98, 0.95, GILT)
            else:
                cella.drum(u, 0, 0, 0.08, 0.3, UP + 0.98, UP + 1.45, GILT, 8)
    s.box(3.4, 5.0, 8.6, 9.5, UP + 0.75, UP + 0.86, STONE)                                            # a table with the wooden cup of the god
    for x in (3.55, 4.65):
        s.box(x, x + 0.2, 8.7, 9.4, UP - 0.05, UP + 0.77, STONE)
    cella.drum(s, 4.2, 9.05, 0.1, 0.34, UP + 0.85, UP + 1.3, TILE, 10)
    return s


def build_L1():
    s = Sink()
    platform(s, False)
    enclosure(s, False)
    great_altar(s, False)
    s.box(-5.0, 5.0, HY, HY + 1.0, -0.8, 0.9, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 900})
