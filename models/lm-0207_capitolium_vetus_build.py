"""lm-0207 Capitolium Vetus: the old Capitol on the Quirinal, a wooden temple with three rooms.

    blender --background --factory-startup --python models/lm-0207_capitolium_vetus_build.py

Builds lm-0207_capitolium_vetus_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on the ground (Z = 0). +Y is the front, to the south-west.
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

NAME = 'lm-0207_capitolium_vetus'
HX, YB, YF = 14.5, -22.0, 22.0
BX, B0, B1, TOP = 10.2, -18.0, 5.0, 1.7
TUFA, PLASTER, TILE, WOOD, RED, WHITE = 'tufa', 'stucco_white', 'tile', 'timber', 'painted_red', 'marble'
D, HC, Y1 = 1.05, 6.4, -5.4                                 # columns; front of the rooms
ROOMS = ((-6.35, 3.25), (0.0, 3.4), (6.35, 3.25))           # middle and half width


def tuscan(s, x, y):
    """A smooth wooden column on a round stone foot."""
    cella.drum(s, x, y, D * 0.68, D * 0.68, TOP - 0.02, TOP + 0.38, TUFA, 10)
    cella.drum(s, x, y, D * 0.5, D * 0.39, TOP + 0.36, TOP + HC - 0.6, RED, 10)
    cella.drum(s, x, y, D * 0.42, D * 0.66, TOP + HC - 0.62, TOP + HC - 0.3, PLASTER, 10)
    cella.box(s, x - D * 0.68, x + D * 0.68, y - D * 0.68, y + D * 0.68, TOP + HC - 0.32, TOP + HC, PLASTER)


def roof(s, fine=True):
    """Low and wide, with beams that stand out far, painted clay plates along the edges and figures on the ridge."""
    z, rise, over = TOP + HC + 1.1, 3.5, 2.0
    y0, y1 = B0 + 0.4 - 1.2, B1 + 1.5
    H._gable(s, BX + over, y0, y1, z, rise, TILE, WOOD)
    H.raking(s, BX + over, y1, 1, z, rise, 0.45, 0.16, RED)
    H.raking(s, BX + over, y0, -1, z, rise, 0.45, 0.16, RED)
    for e in (-1, 1):
        s.box(*sorted((e * (BX + over - 0.12), e * (BX + over + 0.1))), y0, y1, z - 0.35, z + 0.14, PLASTER)
    if not fine:
        return
    for i in range(14):                                     # clay plates with palms on the slopes of the front
        u = -1 + (2 * i + 1) / 14
        x, w = u * (BX + over), (BX + over) / 14 * 0.7
        zz = z + rise * (1 - abs(u))
        cella.box(s, x - w, x + w, y1 + 0.13, y1 + 0.24, zz - 0.42, zz - 0.12, PLASTER if i % 2 else TILE)
    for i in range(3):                                      # Jupiter's team and two gods of clay on the ridge
        cella.figure(s, 0, y1 - 1.6 - 8.0 * i, z + rise - 0.05, 2.3, TILE if i else RED)
    s.prism([(-5.0, z + 0.25), (5.0, z + 0.25), (0, z + 0.25 + 5.0 * rise / (BX + over))], y1 - 0.02, y1 + 0.07, [PLASTER] * 3, PLASTER, axis='y')
    for x, h in ((-1.5, 0.95), (0, 1.3), (1.5, 0.95)):
        cella.figure(s, x, y1 + 0.16, z + 0.27, h, RED)


def build(fine):
    s = Sink()
    W.terrace(s, HX, YB, YF, TUFA, low=2.0, wall=TUFA, h=2.6)
    s.box(-BX, BX, B0, B1, -1.2, TOP, TUFA)
    for z, d in ((0.0, 0.24), (TOP - 0.34, 0.2)):
        s.box(-BX - d, BX + d, B0 - d, B1 + d, z - 0.2 if z == 0 else z, z + 0.33, TUFA)
    if not fine:
        s.box(-9.6, 9.6, B0 + 0.4, Y1, TOP - 0.1, TOP + HC + 0.5, PLASTER)
        for x in (-8.9, -3.1, 3.1, 8.9):
            s.box(x - 0.45, x + 0.45, B1 - 1.4, B1 - 0.5, TOP - 0.1, TOP + HC + 0.4, RED)
        s.box(-9.5, 9.5, B1 - 1.5, B1 - 0.4, TOP + HC, TOP + HC + 1.12, WOOD)
        roof(s, False)
        return s
    Q.flight(s, 0, B1 + 0.23, 0, 5.4, 0.0, TOP, TUFA)
    for x, w in ROOMS:                                      # Juno, Jupiter, Minerva
        cella.room(s, w, B0 + 0.4, Y1, TOP, TOP + HC + 0.4, (2.2 if x else 2.5, 4.0 if x else 4.3), t=0.55, wall=PLASTER, floor=TUFA, ceiling=WOOD, trim=WOOD, leaf=WOOD,
                   image=TILE, throne=WOOD, image_h=2.6 if x else 3.1, xc=x)
    for e in (-1, 1):
        s.box(*sorted((e * 3.2, e * 3.3)), B0 + 0.5, Y1 - 0.1, TOP - 0.1, TOP + HC + 0.3, PLASTER)
    for x in (-8.9, -3.1, 3.1, 8.9):
        for y in (B1 - 0.95, (B1 + Y1) / 2 - 0.2):
            tuscan(s, x, y)
        s.box(x - 0.4, x + 0.4, Y1 - 0.3, B1 + 0.1, TOP + HC - 0.02, TOP + HC + 0.62, WOOD)
    for y in (B1 - 0.95, (B1 + Y1) / 2 - 0.2):
        s.box(-9.6, 9.6, y - 0.42, y + 0.42, TOP + HC + 0.6, TOP + HC + 1.13, WOOD)
    for i in range(15):                                     # ends of the beams under the eaves
        y = B0 + 0.2 + 1.55 * i
        s.box(-BX - 1.9, BX + 1.9, y - 0.14, y + 0.14, TOP + HC + 0.84, TOP + HC + 1.12, WOOD)
    for a, b in ((B0 + 0.42, B0 + 1.1), (Y1 - 0.6, Y1 - 0.02)):
        s.box(-9.58, 9.58, a, b, TOP + HC + 0.38, TOP + HC + 1.11, PLASTER)
    for e in (-1, 1):
        s.box(*sorted((e * 9.57, e * 8.95)), B0 + 0.41, Y1 - 0.03, TOP + HC + 0.37, TOP + HC + 1.11, PLASTER)
    roof(s)
    H.altar(s, 0, 15.0, 2.2, 1.3, 1.2, TUFA, step=TUFA)
    for x in (-8.0, 8.0):                                   # gifts of friendly cities
        W.base(s, x, 13.5, 1.1, 0.5, 1.7, WHITE)
        cella.figure(s, x, 13.5, 1.68, 1.8, WHITE)
    return s


def build_L0():
    return build(True)


def build_L1():
    return build(False)


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 9000, NAME + '_L1': 400})
