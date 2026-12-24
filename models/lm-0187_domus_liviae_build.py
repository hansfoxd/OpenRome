"""lm-0187 Domus Liviae: the old painted house on the Palatine that the emperors kept after Augustus and Livia.

    blender --background --factory-startup --python models/lm-0187_domus_liviae_build.py

Builds lm-0187_domus_liviae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the house on the ground (Z = 0). +Y is the front, to the south-west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0187_domus_liviae'
HX, HY = 17.8, 10.6
CX, CY, AX, AY = 0.5, 1.5, 6.5, 5.0                         # the court: its middle and half sizes
YT = CY - AY                                                # front of the three painted rooms at the back of it
XP = CX + AX + 0.5                                          # the wing of private rooms, two floors, begins here
EAVE, HIGH = 5.2, 8.4
DOOR = CX
RED, YEL, WALL, STONE, TILE, DARK = 'painted_red', 'marble_giallo', 'stucco_white', 'travertine', 'tile', 'basalt_dark'
ROOMS = ((CX - 4.9, 1.6), (CX, 2.4), (CX + 4.9, 1.6))       # left wing, tablinum, right wing: middle and half width
TX0, TX1, TY0, TY1 = CX - AX - 8.6, CX - AX - 0.5, 0.0, 4.4   # the dining room


def picture(f, x, z, w, h, k):
    """A painted scene with small figures on a wall that looks along +Y of `f`."""
    R.field(f, x - w / 2, x + w / 2, z, z + h, DARK, frame=STONE, w=0.09, d=0.07)
    for i, dx in enumerate(k):
        c, z0, k = x + dx * w, z + 0.1, h * (0.8 if i else 0.62)
        cella.drum(f, c, 0.1, 0.11 * k, 0.075 * k, z0, z0 + 0.62 * k, WALL, 6)
        cella.drum(f, c, 0.1, 0.1 * k, 0.06 * k, z0 + 0.6 * k, z0 + 0.84 * k, WALL, 6)
        cella.drum(f, c, 0.1, 0.055 * k, 0.05 * k, z0 + 0.83 * k, z0 + k, WALL, 6)


def panels(f, x0, x1, n, h, frieze=YEL, columns=True):
    """Painted wall: dark foot, `n` red panels between painted columns, a yellow frieze."""
    f.box(x0, x1, -0.02, 0.05, 0.0, 0.62, DARK, faces='xXYZ')
    f.box(x0, x1, -0.02, 0.05, h - 1.0, h - 0.45, frieze, faces='xXYZz')
    f.box(x0, x1, -0.02, 0.09, h - 0.5, h - 0.36, STONE, faces='xXYZz')
    w = (x1 - x0) / n
    for i in range(n):
        f.box(x0 + w * i + 0.16, x0 + w * (i + 1) - 0.16, -0.02, 0.03, 0.75, h - 1.12, RED, faces='xXYZz')
    if columns:
        for i in range(n + 1):
            x = min(max(x0 + w * i, x0 + 0.08), x1 - 0.08)
            f.box(x - 0.07, x + 0.07, -0.02, 0.1, 0.6, h - 0.98, WALL, faces='xXY')


def shell(s, fine=True):
    # outer walls of the low part
    wall(s, -HX, XP + 0.02, -1.5, EAVE + 0.02, [(DOOR - 1.0, DOOR + 1.0, 2.9, False)] if fine else [], HY - 0.6, HY, WALL)
    s.box(-HX, -HX + 0.6, -HY, HY - 0.5, -1.5, EAVE, WALL)
    s.box(-HX + 0.02, XP + 0.05, -HY + 0.01, -HY + 0.6, -1.5, EAVE - 0.02, WALL)
    # the wing of private rooms
    s.box(XP, HX, -HY + 0.02, HY - 0.02, -1.5, HIGH, WALL)
    I.tiled(s, XP, HX, -HY, HY, HIGH - 0.04, 2.0, 0.45, tile=TILE, gable=WALL, under=STONE, axis='y')


def low_roofs(s):
    """Flat ceilings and tiles over the rooms round the court."""
    x0, x1 = CX - AX, CX + AX
    for a, b, c, d in ((-HX, x0 + 0.02, -HY, HY), (x0, XP + 0.02, -HY, YT + 0.02), (x0, XP + 0.02, CY + AY - 0.02, HY)):
        s.box(a + 0.03, b, c + 0.03, d - 0.03, 4.0, 4.25, WALL)
    I.tiled(s, -HX, x0, -HY, HY, EAVE - 0.02, 1.7, 0.4, tile=TILE, gable=WALL, under=STONE, axis='y')
    I.tiled(s, x0 - 0.02, XP, -HY, YT, EAVE - 0.03, 1.3, 0.35, tile=TILE, gable=WALL, under=STONE)
    I.tiled(s, x0 - 0.02, XP, CY + AY, HY, EAVE - 0.03, 0.8, 0.35, tile=TILE, gable=WALL, under=STONE)


def court(s, fine=True):
    k = 2.0
    Q.shed(s, (AX - k - 0.35, AY - k - 0.35, 3.55), (AX + 0.02, AY + 0.02, 4.4), 0.18, TILE, STONE, STONE, cx=CX, cy=CY)
    if not fine:
        s.box(CX - AX, CX + AX, CY - AY, CY + AY, -0.5, 0.05, STONE)
        return
    Q.frame(s, AX - k + 0.2, AY - k + 0.2, 0.4, 3.0, 3.45, STONE, cx=CX, cy=CY)
    for x, y, i in Q.along(AX - k, AY - k, 3.1, cx=CX, cy=CY):
        Q.small_column(s, x, y, 0.05, 0.36, 2.97, STONE, STONE)
    s.box(-HX + 0.5, XP + 0.1, -HY + 0.5, HY - 0.5, -0.5, 0.05, DARK, mats={'Z': WALL})            # white floors, a dark border round the court
    Q.frame(s, AX - 0.25, AY - 0.25, 0.3, 0.0, 0.075, DARK, cx=CX, cy=CY)
    s.box(CX - 1.6, CX + 1.6, CY - 1.0, CY + 1.0, 0.0, 0.3, STONE)                                    # a basin and an altar for the house gods
    s.box(CX - 1.4, CX + 1.4, CY - 0.8, CY + 0.8, 0.2, 0.32, DARK)


def rooms(s):
    x0, x1 = CX - AX, CX + AX
    # walls round the court
    wall(s, x0 - 0.5, x1 + 0.5, -0.5, 4.05, [(c - h + 0.02, c + h - 0.02, 3.3, False) for c, h in ROOMS], YT - 0.4, YT, WALL)
    wall(s, x0 - 0.5, x1 + 0.5, -0.5, 4.05, [(DOOR - 1.0, DOOR + 1.0, 3.0, False)], CY + AY, CY + AY + 0.45, WALL)
    wall(s, -HY + 0.55, HY - 0.55, -0.5, 4.05, [(1.2, 3.2, 3.0, False)], x0 - 0.5, x0, WALL, axis='y')
    for x in (CX - 2.95, CX + 2.95):                        # party walls of the three rooms
        s.box(x - 0.45, x + 0.45, -HY + 0.55, YT - 0.38, -0.5, 4.03, WALL)
    for e in (-1, 1):                                       # the passage from the street door
        a, b = sorted((DOOR + e * 1.2, DOOR + e * 1.6))
        s.box(a, b, CY + AY + 0.4, HY - 0.55, -0.5, 4.03, WALL)
    # the dining room
    for a, b in ((TY0 - 0.4, TY0), (TY1, TY1 + 0.4)):
        s.box(TX0 - 0.4, TX1 + 0.05, a, b, -0.5, 4.03, WALL)
    s.box(TX0 - 0.4, TX0, TY0 - 0.05, TY1 + 0.05, -0.5, 4.02, WALL)
    # paintings: the tablinum with Io, Argus and Mercury, and Galatea and the Cyclops; garlands on the right, a tree of life on the left
    yb = -HY + 0.6
    for i, (c, h) in enumerate(ROOMS):
        back = K.Xf(s, p=(c, yb))
        panels(back, -h - 0.35 if i != 1 else -h, h if i != 0 else h, 1 if i != 1 else 3, 3.9)
        for e in (-1, 1):
            xw = c + e * (h + (0.05 if i == 1 else 0))
            if i == 0 and e < 0:
                xw = CX - AX
            if i == 2 and e > 0:
                xw = XP
            f = K.Xf(s, p=(xw, (yb + YT - 0.4) / 2), ex=(0, e), ey=(-e, 0))
            half = (YT - 0.4 - yb) / 2 - 0.02
            panels(f, -half, half, 3, 3.9)
            if i == 1 and e < 0:
                picture(f, 0, 1.0, 1.35, 1.5, (0.0, -0.3, 0.3))
            if i == 2:                                      # garlands of leaves and fruit between the columns
                for j in range(3):
                    x = -half + half * 2 / 3 * (j + 0.5)
                    pts = [(x + half / 3 * 0.8 * math.cos(math.pi * q / 6), 2.55 - 0.5 * math.sin(math.pi * q / 6)) for q in range(7)]
                    for (a, z0), (b, z1) in zip(pts, pts[1:]):
                        f.poly([(a, 0.07, z0), (b, 0.07, z1), (b, 0.07, z1 - 0.13), (a, 0.07, z0 - 0.13)], (0, 1, 0), YEL)
            if i == 0:
                for j in range(3):
                    x = -half + half * 2 / 3 * (j + 0.5)
                    f.box(x - 0.03, x + 0.03, 0.02, 0.06, 0.9, 2.5, YEL, faces='xXYZ')
                    f.box(x - 0.3, x + 0.3, 0.02, 0.06, 2.0, 2.08, YEL, faces='xXYZz')
        if i == 1:
            picture(back, 0, 1.0, 1.3, 1.45, (0.22, -0.25))
    for p, ex, ey, w, n in (((TX0, (TY0 + TY1) / 2), (0, -1), (1, 0), TY1 - TY0, 1), (((TX0 + TX1) / 2, TY0), (1, 0), (0, 1), TX1 - TX0, 3), (((TX0 + TX1) / 2, TY1), (-1, 0), (0, -1), TX1 - TX0, 3)):
        f = K.Xf(s, p=p, ex=ex, ey=ey)
        panels(f, -w / 2 + 0.02, w / 2 - 0.02, n, 3.9)
        R.field(f, -0.8, 0.8, 1.0, 2.6, YEL, frame=STONE, w=0.09, d=0.07)                               # a country shrine: a sacred stone and a tree
        f.box(-0.12, 0.12, 0.02, 0.09, 1.1, 2.0, WALL, faces='xXYZ')
        f.box(0.35, 0.41, 0.02, 0.09, 1.1, 2.1, DARK, faces='xXYZ')
        f.box(0.15, 0.62, 0.02, 0.1, 1.95, 2.35, DARK, faces='xXYZz')
    for a, b, c, d in ((TX0 + 0.3, TX0 + 1.4, TY0 + 0.4, TY1 - 0.4), (TX0 + 1.35, TX0 + 4.4, TY0 + 0.25, TY0 + 1.2)):    # couches
        s.box(a, b, c, d, 0.03, 0.55, STONE)
        s.box(a + 0.05, b - 0.05, c + 0.05, d - 0.05, 0.53, 0.68, RED)
    for x in (CX - 5.6, CX + 5.6):                          # benches in the entrance range
        s.box(*sorted((x, x + (2.6 if x < CX else -2.6))), HY - 1.15, HY - 0.62, 0.0, 0.48, STONE)


def build_L0():
    s = Sink()
    shell(s)
    low_roofs(s)
    court(s)
    rooms(s)
    f = K.Xf(s, p=(0, HY))
    for e in (-1, 1):
        s.box(*sorted((DOOR + e * 1.0, DOOR + e * 1.32)), HY - 0.1, HY + 0.1, -0.5, 2.92, STONE)
    s.box(DOOR - 1.4, DOOR + 1.4, HY - 0.1, HY + 0.14, 2.9, 3.22, STONE)
    I.windows(f, -HX + 1.5, DOOR - 2.0, 4, 3.0, 0.5, 0.7, pane=DARK, sill=STONE)
    I.windows(f, XP + 0.6, HX - 0.6, 3, 5.4, 0.9, 1.4, pane=DARK, sill=STONE)
    I.windows(f, XP + 0.6, HX - 0.6, 3, 2.0, 0.6, 0.9, pane=DARK, sill=STONE)
    g = K.Xf(s, p=(HX, 0), ex=(0, -1), ey=(1, 0))
    I.windows(g, -HY + 0.8, HY - 0.8, 5, 5.4, 0.9, 1.4, pane=DARK, sill=STONE)
    g = K.Xf(s, p=(XP, 0), ex=(0, 1), ey=(-1, 0))
    I.windows(g, CY - AY + 0.4, CY + AY - 0.4, 3, 6.3, 0.8, 1.2, pane=DARK, sill=STONE)
    cella.box(s, CX - AX, CX + AX, -HY + 0.6, YT - 0.4, 0.04, 4.0, cella.ROOM)
    cella.box(s, TX0, TX1 + 0.5, TY0, TY1, 0.04, 4.0, cella.ROOM)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    s.box(-HX + 0.02, CX - AX, -HY + 0.02, HY - 0.02, -1.0, EAVE, WALL)
    s.box(CX - AX - 0.02, XP + 0.02, -HY + 0.02, YT, -1.0, EAVE - 0.01, WALL)
    s.box(CX - AX - 0.02, XP + 0.02, CY + AY, HY - 0.02, -1.0, EAVE - 0.01, WALL)
    x0 = CX - AX
    I.tiled(s, -HX, x0, -HY, HY, EAVE - 0.02, 1.7, 0.4, tile=TILE, gable=WALL, under=STONE, axis='y')
    I.tiled(s, x0 - 0.02, XP, -HY, YT, EAVE - 0.03, 1.3, 0.35, tile=TILE, gable=WALL, under=STONE)
    I.tiled(s, x0 - 0.02, XP, CY + AY, HY, EAVE - 0.03, 0.8, 0.35, tile=TILE, gable=WALL, under=STONE)
    court(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 700})
