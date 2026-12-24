"""lm-0171 Mithraeum: the house beside the mint with a cave of Mithras in its courtyard, under San Clemente.

    blender --background --factory-startup --python models/lm-0171_mithraeum_clementis_build.py

Builds lm-0171_mithraeum_clementis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the house on the ground (Z = 0). +Y is the front on the street, to the west.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_insula_common as I
import lm_relief as R
from lm_common import Sink, Turned, wall

NAME = 'lm-0171_mithraeum_clementis'
HX, HY = 14.8, 11.0                                         # the house
TOP = 10.4                                                  # its eaves
CX, CB, CF, SPRING, RAD = 3.1, -7.6, 2.2, 1.5, 3.1          # the cave: half width, back, front; its vault
WX, WB, WF = 5.0, -8.2, 3.0                                 # the light well over it
BRICK, WALL, STONE, WHITE, TILE, DARK = 'brick', 'stucco_white', 'travertine', 'marble', 'tile', 'basalt_dark'


def shell(s, fine=True):
    n = [(-1.1, 1.1, 2.9, False)] if fine else []
    for e in (-1, 1):                                       # the house round the well
        s.box(*sorted((e * CX, e * HX)), -HY, HY - 0.7, -1.0, 4.2, BRICK, mats={('x' if e > 0 else 'X'): WALL})
        s.box(*sorted((e * WX, e * (HX - 0.01))), -HY + 0.01, HY - 0.7, 4.15, TOP, BRICK)
    s.box(-CX - 0.05, CX + 0.05, -HY + 0.02, CB, -1.0, 4.18, BRICK, mats={'Y': WALL})
    s.box(-WX - 0.05, WX + 0.05, -HY + 0.03, WB, 4.1, TOP - 0.02, BRICK)
    s.box(-WX - 0.05, WX + 0.05, WF, HY - 0.7, 4.1, TOP - 0.02, BRICK)
    wall(s, -HX - 0.03, HX + 0.03, -1.0, TOP - 0.04, n, HY - 0.75, HY, BRICK)
    for e in (-1, 1):                                       # four tiled roofs that fall outwards and to the well
        I.tiled(s, *sorted((e * WX, e * HX)), -HY, HY, TOP - 0.03, 2.0, 0.4, tile=TILE, gable=BRICK, under=STONE, axis='y')
    I.tiled(s, -WX - 2.0, WX + 2.0, WF, HY, TOP - 0.02, 1.6, 0.38, tile=TILE, gable=BRICK, under=STONE)
    I.tiled(s, -WX - 2.0, WX + 2.0, -HY, WB, TOP - 0.01, 0.8, 0.35, tile=TILE, gable=BRICK, under=STONE)


def cave(s):
    """The room of the cult: a low vault set with stars, two long couches, the altar between them."""
    n = 12
    arc = [(-RAD * math.cos(math.pi * i / n), SPRING + 0.72 * RAD * math.sin(math.pi * i / n)) for i in range(n + 1)]
    sec = [(-CX - 0.04, SPRING)] + arc + [(CX + 0.04, SPRING), (CX + 0.04, 4.25), (-CX - 0.04, 4.25)]
    s.prism(sec, CB - 0.02, CF, [WALL] * (len(sec) - 3) + [WALL, STONE, WALL], WALL, axis='y')
    wall(s, -CX - 0.03, CX + 0.03, -0.9, 4.1, [(-0.85, 0.85, 2.3, False)], CF - 0.02, CF + 0.5, WALL)
    s.box(-CX - 0.05, CX + 0.05, CB - 0.05, HY - 0.1, -1.0, 0.03, STONE)
    for e in (-1, 1):
        a, b = sorted((e * 1.05, e * (CX + 0.02)))
        s.box(a, b, CB + 1.7, CF - 1.1, 0.0, 0.85, WALL, mats={'Z': STONE})
        for k in range(2):
            s.box(*sorted((e * 1.02, e * 1.5)), CF - 1.12, CF - 1.12 + 0.4 * (2 - k), 0.0, 0.28 * (k + 1), STONE)
        s.box(*sorted((e * 1.0, e * 1.3)), -3.0, -2.6, 0.0, 1.0, STONE)                                # the torch bearers at the couches
        cella.figure(Turned(s, e * 1.28, -2.2, 90 * e), 0, 0, 0.83, 0.9, WHITE)
    s.box(-0.95, 0.95, CB - 0.02, CB + 0.16, 0.7, 1.9, STONE)                                         # niche with the god born from the rock
    s.poly([(-0.6, CB + 0.17, 0.85), (0.6, CB + 0.17, 0.85), (0.6, CB + 0.17, 1.8), (-0.6, CB + 0.17, 1.8)], (0, 1, 0), DARK)
    s.box(-0.7, 0.7, CB, CB + 0.7, 0.0, 0.72, STONE)
    cella.figure(Turned(s, 0, CB + 0.42), 0, 0, 0.7, 1.05, WHITE)
    s.box(-0.55, 0.55, -4.75, -3.95, 0.0, 0.2, WHITE)                                                 # the altar
    s.box(-0.43, 0.43, -4.65, -4.05, 0.18, 1.18, WHITE)
    s.box(-0.52, 0.52, -4.72, -3.98, 1.16, 1.32, WHITE)
    for e in (-1, 1):
        cella.box(s, *sorted((e * 0.4, e * 0.54)), -4.7, -4.0, 1.3, 1.46, WHITE)
    t = Turned(s, 0, -4.05, 0)                                                                       # the god and the bull on its front
    R.field(t, -0.36, 0.36, 0.42, 1.1, STONE, frame=WHITE, w=0.04, d=0.04)
    cella.box(t, -0.26, 0.2, 0.0, 0.06, 0.62, 0.84, WHITE)
    cella.box(t, 0.16, 0.3, 0.0, 0.06, 0.74, 0.95, WHITE)
    cella.box(t, -0.06, 0.06, 0.0, 0.07, 0.82, 1.04, WHITE)
    for x in (-0.22, 0.12):
        cella.box(t, x, x + 0.05, 0.0, 0.05, 0.47, 0.64, WHITE)
    for i in range(5):                                      # stars, and the openings of the vault
        for j, w in enumerate((0.3, 0.42, 0.58, 0.7)):
            a = math.pi * w
            y = CB + 1.0 + 1.9 * i + (0.7 if j % 2 else 0.0)
            c, h = -(RAD - 0.03) * math.cos(a), SPRING + 0.72 * (RAD - 0.03) * math.sin(a)
            u = (math.sin(a), 0.72 * math.cos(a))
            m = math.hypot(*u); u = (u[0] / m, u[1] / m)
            q = lambda p, r: (c + u[0] * p, y + r, h + u[1] * p - 0.012)
            big = i in (0, 2, 4) and j in (1, 2)
            r = 0.26 if big else 0.12
            s.poly([q(-r, 0), q(0, -r), q(r, 0), q(0, r)], (math.cos(a), 0, -math.sin(a)), DARK if big else TILE)


def build_L0():
    s = Sink()
    shell(s)
    cave(s)
    s.box(-CX - 0.05, CX + 0.05, CF + 0.45, HY - 0.7, 3.4, 4.15, WALL)                                # ceiling of the hall before it
    for e in (-1, 1):                                       # benches in the hall, pillars in stucco
        s.box(*sorted((e * (CX - 0.55), e * (CX + 0.02))), CF + 0.9, HY - 1.2, 0.0, 0.5, STONE)
        for y in (3.6, 6.4, 9.2):
            s.box(*sorted((e * (CX - 0.1), e * (CX + 0.02))), y - 0.2, y + 0.2, 0.45, 3.42, STONE)
    for f, w, k in ((K.Xf(s, p=(0, HY)), HX, 6), (K.Xf(s, p=(0, -HY), ex=(-1, 0), ey=(0, -1)), HX, 5), (K.Xf(s, p=(HX, 0), ex=(0, -1), ey=(1, 0)), HY, 4), (K.Xf(s, p=(-HX, 0), ex=(0, 1), ey=(-1, 0)), HY, 4)):
        I.windows(f, -w + 1.0, w - 1.0, k, 5.4, 1.0, 1.5, sill=STONE)
        I.windows(f, -w + 1.0, w - 1.0, k, 8.3, 0.9, 1.2, sill=STONE)
        f.box(-w - 0.05, w + 0.05, -0.05, 0.14, 4.4, 4.7, STONE, faces='xXYZz')
    f = K.Xf(s, p=(0, HY))
    for e in (-1, 1):                                       # two shops with their boards up beside the door
        for x in (5.2, 10.6):
            f.box(e * x - 1.5, e * x + 1.5, -0.05, 0.05, 0.0, 2.9, DARK, faces='xXYZ')
            f.box(e * x - 1.7, e * x + 1.7, -0.05, 0.12, 2.88, 3.2, STONE, faces='xXYZz')
        f.box(*sorted((e * 1.1, e * 1.45)), -0.05, 0.16, -0.5, 3.0, STONE, faces='xXYZ')
    f.box(-1.6, 1.6, -0.05, 0.3, 2.95, 3.35, STONE, faces='xXYZz')
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    s.box(-CX - 0.05, CX + 0.05, CB - 0.05, HY - 0.6, -1.0, 4.2, BRICK)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 500})
