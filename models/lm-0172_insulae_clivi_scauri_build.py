"""lm-0172 Insulae in Clivo Scauri: the houses with shops under a row of arches on the Clivus Scauri, under Santi Giovanni e Paolo.

    blender --background --factory-startup --python models/lm-0172_insulae_clivi_scauri_build.py

Builds lm-0172_insulae_clivi_scauri_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: 18 m behind the front, in the middle, at the level of the lowest shop (Z = 0). +Y is the front on the street, to the south; the street climbs towards -X.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_insula_common as I
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0172_insulae_clivi_scauri'
HX, HY = 17.4, 13.0
BAY = 5.8                                                   # six bays
YW, YS, YC = 9.3, 1.8, -9.0                                 # front of the shops, back of the shops, back of the court
CX = 5.8                                                    # half width of the court
UP, TOP = 6.7, 13.9                                         # first floor, eaves
RISE = 0.085                                                # slope of the street
BRICK, WALL, STONE, TILE, DARK, BLUE = 'brick', 'stucco_white', 'travertine', 'tile', 'basalt_dark', 'painted_blue'
MID = [-HX + BAY * (i + 0.5) for i in range(6)]
FLOOR = [0.07 + RISE * (MID[5] - m) for m in MID]           # each shop has the height of the street before it
WAY = 2                                                     # the bay with the passage to the court


def shell(s, fine=True):
    arches = [(m - 2.0, m + 2.0, f + 1.75, True) for m, f in zip(MID, FLOOR)] if fine else []
    wall(s, -HX, HX, -1.0, UP, arches, HY - 0.7, HY, BRICK)
    s.box(-HX, HX, YS, HY - 0.02, UP - 0.3 if fine else -1.0, TOP, BRICK, mats={'z': WALL})
    for e in (-1, 1):
        s.box(*sorted((e * CX, e * (HX - 0.01))), -HY, YS + 0.02 if fine else YS, -1.0, TOP - 0.02, BRICK, mats={('x' if e > 0 else 'X'): WALL})
        I.tiled(s, *sorted((e * CX, e * HX)), -HY, YS + 2.0, TOP - 0.05, 2.2, 0.4, tile=TILE, gable=BRICK, under=STONE, axis='y')
    s.box(-CX - 0.03, CX + 0.03, -HY + 0.02, YC, -1.0, TOP - 0.04, BRICK, mats={'Y': WALL})
    I.tiled(s, -CX - 2.0, CX + 2.0, -HY, YC, TOP - 0.04, 0.9, 0.36, tile=TILE, gable=BRICK, under=STONE)
    I.tiled(s, -HX, HX, YS, HY, TOP - 0.03, 2.5, 0.45, tile=TILE, gable=BRICK, under=STONE)


def shop(s, i):
    m, f = MID[i], FLOOR[i]
    g = K.Xf(s, p=(0, YW), dz=f)
    a, b = m - BAY / 2 + 0.02, m + BAY / 2 - 0.02
    s.box(a + 0.03, b - 0.03, YW - 0.1, HY - 0.05, -1.0, f, STONE)                                   # floor of the arcade
    s.box(a + 0.05, b - 0.05, HY - 0.08, HY + 1.2, -1.0, f - 0.27, STONE)                               # the step from the street
    if i == WAY:
        wall(s, a, b, f - 0.4, UP - 0.32, [(m - 1.0, m + 1.0, f + 2.6, False)], YW - 0.6, YW, WALL)
        s.box(a, b, YS - 0.3, YW + 0.02, -0.98, f - 0.01, STONE)
        for e in (-1, 1):
            s.box(*sorted((m + e * 1.0, m + e * 1.3)), YW - 0.1, YW + 0.12, f - 0.2, f + 2.9, STONE)
        s.box(m - 1.3, m + 1.3, YW - 0.1, YW + 0.14, f + 2.6, f + 2.92, STONE)
        return
    I.rooms(g, a, b, 1, YW - YS - 0.05, 3.25, UP - 0.34 - f, 3.4, 2.75, BRICK, WALL, STONE, back=0.5, thick=0.5, base=-1.0 - f)
    g.box(m - 1.75, m + 0.45, -0.6, 0.02, 0.0, 0.95, STONE)                                           # the counter
    for k in range(3):
        cella.drum(g, m - 1.4 + 0.7 * k, -0.28, 0.2, 0.2, 0.9, 0.965, DARK, 8)
    for k in range(5):
        cella.drum(g, m - 1.9 + 0.75 * k, -YW + YS + 1.2, 0.14, 0.24, 0.03, 0.95 if (k + i) % 3 else 0.7, TILE, 6)
    g.box(m - 2.2, m + 2.2, -YW + YS + 0.6, -YW + YS + 0.95, 1.7, 1.78, STONE)
    for k in range(4):
        cella.drum(g, m - 1.7 + 1.1 * k, -YW + YS + 0.78, 0.12, 0.16, 1.77, 2.05, TILE, 6)


def court(s):
    """The yard with its fountain and the great painting of the sea."""
    f = FLOOR[WAY]
    s.box(-CX - 0.05, CX + 0.05, YC - 0.05, YS + 0.05, -1.0, f, STONE)
    s.box(-CX - 0.02, CX + 0.02, YC - 0.02, YC + 0.12, f, f + 1.5, STONE)
    for x0, x1, y0, y1 in ((-3.6, 3.6, YC + 2.0, YC + 2.3), (-3.6, -3.3, YC + 0.1, YC + 2.02), (3.3, 3.6, YC + 0.1, YC + 2.02)):
        s.box(x0, x1, y0, y1, f - 0.2, f + 0.6, STONE)
    s.box(-3.35, 3.35, YC + 0.1, YC + 2.05, f - 0.2, f + 0.42, DARK)
    for x in (-2.2, 0.0, 2.2):
        s.box(x - 0.45, x + 0.45, YC + 0.1, YC + 0.17, f + 0.5, f + 1.35, DARK)
        cella.box(s, x - 0.08, x + 0.08, YC + 0.1, YC + 0.5, f + 0.72, f + 0.86, STONE)
    t = Turned(s, 0, YC, 0)
    R.field(t, -4.6, 4.6, f + 1.7, f + 4.9, BLUE, frame=STONE, w=0.16, d=0.12)
    for x, h, k in ((-0.75, 2.0, 'dress'), (0.6, 2.2, 'toga'), (3.0, 1.7, 'dress')):
        R.person(t, x, f + 2.15, h, WALL, k, turn=1 if x < 0 else -1)
    for x, w in ((-3.4, 1.0), (3.2, 1.0)):                  # little loves in their boats
        s.poly([(x - w, YC + 0.075, f + 2.35), (x - w * 0.7, YC + 0.075, f + 2.05), (x + w * 0.7, YC + 0.075, f + 2.05), (x + w, YC + 0.075, f + 2.4)], (0, 1, 0), TILE)
        R.person(t, x - 0.2, f + 2.3, 0.95, WALL, 'captive', turn=1)
    cella.drum(s, 4.4, 0.2, 0.6, 0.6, f - 0.1, f + 0.7, STONE, 10)                                    # the well
    cella.drum(s, 4.4, 0.2, 0.42, 0.42, f + 0.6, f + 0.72, DARK, 10)


def build_L0():
    s = Sink(off=(0.0, -5.0))                                # set back, so that the front stands 18 m before the origin
    shell(s)
    for i in range(6):
        shop(s, i)
        if i:                                               # a half step between the floors of the arcade
            x = (MID[i - 1] + MID[i]) / 2
            s.box(x, x + 0.45, YW + 0.05, HY - 0.75, -0.9, (FLOOR[i - 1] + FLOOR[i]) / 2, STONE)
    court(s)
    f = K.Xf(s, p=(0, HY))
    for z in (UP - 0.15, UP + 3.45):
        f.box(-HX - 0.05, HX + 0.05, -0.05, 0.16, z, z + 0.26, STONE, faces='xXYZz')
    I.windows(f, -HX + 0.6, HX - 0.6, 9, UP + 1.0, 1.15, 1.7, sill=STONE, lintel=TILE)
    I.windows(f, -HX + 0.6, HX - 0.6, 9, UP + 4.6, 1.05, 1.5, sill=STONE, lintel=TILE)
    for m, z in zip(MID, FLOOR):                            # brick rings of the arches
        n = 10
        for k in range(n):
            a, b = math.pi * k / n, math.pi * (k + 1) / n
            P = lambda r, w: (m + r * math.cos(w), HY + 0.03, z + 1.75 + r * math.sin(w))
            s.poly([P(2.02, a), P(2.45, a), P(2.45, b), P(2.02, b)], (0, 1, 0), TILE)
    for e in (-1, 1):
        g = K.Xf(s, p=(e * HX, 0), ex=(0, -e), ey=(e, 0))
        I.windows(g, -HY + 1.0, HY - 1.0, 5, UP + 1.0, 0.95, 1.4, sill=STONE)
        I.windows(g, -HY + 1.0, HY - 1.0, 5, UP + 4.6, 0.95, 1.3, sill=STONE)
        g = K.Xf(s, p=(e * CX, 0), ex=(0, e), ey=(-e, 0))
        I.windows(g, *sorted((e * -8.4, e * 1.2)), 3, UP + 1.0, 0.95, 1.4, sill=STONE)
        I.windows(g, *sorted((e * -8.4, e * 1.2)), 3, UP + 4.6, 0.95, 1.3, sill=STONE)
    return s


def build_L1():
    s = Sink(off=(0.0, -5.0))                                # set back, so that the front stands 18 m before the origin
    shell(s, False)
    for m, z in zip(MID, FLOOR):
        s.box(m - 2.0, m + 2.0, HY - 0.05, HY + 0.05, z, z + 3.4, DARK)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 14000, NAME + '_L1': 600})
