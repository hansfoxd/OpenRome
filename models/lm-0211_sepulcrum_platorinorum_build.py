"""lm-0211 Sepulcrum Platorinorum: the tomb of the Sulpicii Platorini on the right bank below the Pons Agrippae.

    blender --background --factory-startup --python models/lm-0211_sepulcrum_platorinorum_build.py

Builds lm-0211_sepulcrum_platorinorum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the tomb on the ground (Z = 0). +Y is the front with the door, to the lane.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_figures as FG
from lm_common import Sink, Turned, wall

NAME = 'lm-0211_sepulcrum_platorinorum'
HX, HY, T = 3.72, 3.56, 0.85                                # 7.4 by 7.1 m
TOP = 5.7
IX, IY = HX - T, HY - T                                     # the chamber
STONE, BRICK, WHITE, TILE, RED, FLOOR = 'travertine', 'brick', 'marble', 'tile', 'painted_red', 'mosaic'


def shell(s, fine=True):
    for e in (-1, 1):
        s.box(*sorted((e * IX, e * HX)), -HY, HY - 0.02, -1.0, TOP, BRICK, mats={('x' if e > 0 else 'X'): RED})
    s.box(-IX - 0.05, IX + 0.05, -HY + 0.01, -IY, -1.0, TOP - 0.01, BRICK, mats={'Y': RED})
    wall(s, -HX + 0.02, HX - 0.02, -1.0, TOP - 0.02, [(-0.75, 0.75, 2.5, False)] if fine else [], IY, HY, BRICK)
    a = 0.12                                                # a foot of travertine, open at the door
    for e in (-1, 1):
        s.box(*sorted((e * (HX - 0.05), e * (HX + a))), -HY - a, HY + a, -1.0, 1.1, STONE)
        s.box(*sorted((e * (0.95 if fine else 0.0), e * (HX + 0.02))), HY - 0.05, HY + a - 0.01, -1.0, 1.08, STONE)
        for y in (-HY, HY):                                 # pillars at the corners
            s.box(*sorted((e * (HX - 0.7), e * (HX + 0.08))), *sorted((y - math.copysign(0.7, y), y + math.copysign(0.08, y))), 1.05, 4.45, BRICK)
            s.box(*sorted((e * (HX - 0.78), e * (HX + 0.15))), *sorted((y - math.copysign(0.78, y), y + math.copysign(0.15, y))), 4.42, 4.75, STONE)
    s.box(-HX, HX, -HY - a + 0.01, -HY + 0.05, -1.0, 1.09, STONE)
    for z0, z1, o, m in ((4.72, 5.0, 0.12, STONE), (4.98, 5.5, 0.06, WHITE), (5.48, 5.78, 0.32, STONE)):
        s.box(-HX - o, HX + o, HY - 0.3, HY + o, z0, z1, m)
        s.box(-HX - o, HX + o, -HY - o, -HY + 0.3, z0, z1, m)
        for e in (-1, 1):
            s.box(*sorted((e * (HX - 0.3), e * (HX + o))), -HY + 0.2, HY - 0.2, z0, z1, m)
    q, z = 0.34, 5.76                                       # a low roof of four slopes
    A = [(-HX - q, -HY - q), (HX + q, -HY - q), (HX + q, HY + q), (-HX - q, HY + q)]
    for i in range(4):
        a, b = A[i], A[(i + 1) % 4]
        s.poly([(*a, z), (*b, z), (0, 0, z + 1.35)], (a[0] + b[0], a[1] + b[1], 8), TILE)
    s.poly([(*p, z) for p in A], (0, 0, -1), STONE)


def urn(f, x, y, z, k):
    cella.drum(f, x, y, 0.1 * k, 0.2 * k, z, z + 0.32 * k, WHITE, 8)
    cella.drum(f, x, y, 0.21 * k, 0.05 * k, z + 0.31 * k, z + 0.48 * k, WHITE, 8)


def chamber(s):
    """Nine recesses with the urns of the family, a floor of mosaic, a vault, and the two statues that were found here."""
    s.box(-IX - 0.05, IX + 0.05, -IY - 0.05, HY - 0.02, -0.6, 0.06, FLOOR)
    n = 8
    rad, z0 = IX, 3.35
    arc = [(-rad * math.cos(math.pi * i / n), z0 + 0.62 * rad * math.sin(math.pi * i / n)) for i in range(n + 1)]
    s.prism([(-IX - 0.05, z0)] + arc + [(IX + 0.05, z0), (IX + 0.05, TOP - 0.1), (-IX - 0.05, TOP - 0.1)], -IY - 0.03, IY + 0.03, WHITE, WHITE, axis='y')
    cella.box(s, -IX, IX, -IY, IY, 0.05, z0 + 1.5, cella.ROOM)
    for p, ex, ey, w in (((0, -IY), (1, 0), (0, 1), IX), ((-IX, 0), (0, 1), (1, 0), IY), ((IX, 0), (0, -1), (-1, 0), IY)):
        f = K.Xf(s, p=p, ex=ex, ey=ey)
        f.box(-w + 0.02, w - 0.02, -0.05, 0.42, 0.0, 1.2, BRICK, faces='xXYZ')
        f.box(-w + 0.02, w - 0.02, -0.05, 0.47, 1.18, 1.28, WHITE, faces='xXYZz')
        for i in (-1, 0, 1):
            x = i * w * 0.6
            big = i == 0
            hw, h = (0.5, 1.45) if big else (0.4, 1.15)
            for e in (-1, 1):                               # little pillars and an arch round each recess
                f.box(*sorted((x + e * hw, x + e * (hw + 0.13))), -0.05, 0.16, 1.26, 1.26 + h, WHITE, faces='xXYZ')
            wall(f, x - hw - 0.13, x + hw + 0.13, 1.24 + h, 1.4 + h + hw, [(x - hw, x + hw, 1.25 + h, True)], -0.03, 0.17, WHITE)
            urn(f, x, 0.2, 1.27, 1.3 if big else 1.0)
    FG.pedestal(Turned(s, -1.35, -1.2, -30), 0.35, 0.32, 0.0, 0.85, WHITE, foot=0.3)
    cella.figure(Turned(s, -1.35, -1.2, -30), 0, 0, 0.83, 1.8, WHITE)
    FG.pedestal(Turned(s, 1.35, -1.2, 30), 0.35, 0.32, 0.0, 0.85, WHITE, foot=0.3)
    cella.figure(Turned(s, 1.35, -1.2, 30), 0, 0, 0.83, 1.65, WHITE)


def build_L0():
    s = Sink()
    shell(s)
    chamber(s)
    s.box(-1.3, 1.3, HY - 0.1, HY + 0.55, -0.8, 0.05, STONE)                                          # the threshold and the frame of the door
    for e in (-1, 1):
        s.box(*sorted((e * 0.75, e * 1.02)), HY - 0.1, HY + 0.17, 0.0, 2.52, STONE)
    s.box(-1.2, 1.2, HY - 0.1, HY + 0.24, 2.5, 2.82, STONE)
    s.box(-2.35, 2.35, HY - 0.05, HY + 0.1, 3.02, 4.22, WHITE)                                        # the marble slab with the names
    s.box(-2.45, 2.45, HY - 0.05, HY + 0.07, 2.92, 4.32, STONE)
    return s


def build_L1():
    s = Sink()
    s.box(-HX - 0.1, HX + 0.1, -HY - 0.1, HY + 0.1, -1.0, 1.1, STONE)
    s.box(-HX, HX, -HY, HY, 1.0, 5.0, BRICK)
    s.box(-HX - 0.3, HX + 0.3, -HY - 0.3, HY + 0.3, 4.98, 5.78, STONE)
    q, z = 0.34, 5.76
    A = [(-HX - q, -HY - q), (HX + q, -HY - q), (HX + q, HY + q), (-HX - q, HY + q)]
    for i in range(4):
        a, b = A[i], A[(i + 1) % 4]
        s.poly([(*a, z), (*b, z), (0, 0, z + 1.35)], (a[0] + b[0], a[1] + b[1], 8), TILE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 3500, NAME + '_L1': 150})
