"""lm-0148 Hecatostylum: the Hall of the Hundred Columns along the north side of Pompey's portico, with its walk of plane trees, as in
AD 210.

    blender --background --factory-startup --python models/lm-0148_hecatostylum_build.py

Builds lm-0148_hecatostylum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the hall and its walk (Z = 0). +Y is the open side (north in the plan).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_figures as G
import lm_relief                                             # noqa: F401  (palette key bronze_dark)
from lm_common import Sink, Turned, column

NAME = 'lm-0148_hecatostylum'
HX, YB, YW, YF, YP = 90.0, -14.0, -9.0, 4.4, 14.0           # half length, back, wall face, edge of the steps, edge of the walk
N, D, H = 50, 0.8, 7.0
ROWS = ((-2.4, 0.42), (3.3, 0.22))                          # inner and outer row: y, floor
NICHE, R = (-45.0, 45.0), 4.2
STONE, WHITE, BRICK, BRONZE = 'travertine', 'marble', 'brick', 'bronze_dark'


def hall(s, fine=True):
    s.box(-HX, HX, YB + 0.1, YF - 0.5, -1.0, ROWS[1][1], STONE)
    s.box(-HX, HX, YB + 0.1, YF, -1.0, 0.05, STONE)
    s.box(-HX, HX, YB + 0.12, ROWS[0][0] + 0.75, -1.0, ROWS[0][1], WHITE)
    x = -HX
    for c in NICHE:                                          # the thick wall, hollowed by two half-round rooms
        s.box(x, c - R - 0.8, YB, YW, -1.0, 10.4, BRICK)
        x = c + R + 0.8
    s.box(x, HX, YB, YW, -1.0, 10.4, BRICK)
    for c in NICHE:
        s.box(c - R - 0.82, c + R + 0.82, YB, YB + 0.5, -1.0, 10.4, BRICK)
        s.box(c - R - 0.82, c + R + 0.82, YB + 0.4, YW, 7.4, 10.38, BRICK, mats={'z': WHITE})
        n = 14 if fine else 4
        for i in range(n):
            a, b = math.pi * i / n, math.pi * (i + 1) / n
            P = lambda t, z: (c + R * math.cos(t), YW - R * math.sin(t), z)
            m = (a + b) / 2
            s.poly([P(a, 0.4), P(b, 0.4), P(b, 7.42), P(a, 7.42)], (-math.cos(m), math.sin(m), 0), WHITE)
        for e in (-1, 1):
            s.box(*sorted((c + e * (R - 0.02), c + e * (R + 0.84))), YW - 0.4, YW + 0.02, 0.3, 7.42, WHITE)
    if fine:
        for y, f in ROWS:
            for i in range(N):
                column(s, -HX + 1.8 + 3.6 * i, y, f - 0.01, D, H + ROWS[1][1] - f, shaft=WHITE, base=WHITE, n=8)
            s.box(-HX + 0.9, HX - 0.9, y - 0.45, y + 0.45, H + ROWS[1][1] - 0.04, H + 1.0, WHITE)
        for i in range(N):                                   # flat pillars on the wall, and a statue in every fourth bay
            x = -HX + 1.8 + 3.6 * i
            if min(abs(x - c) for c in NICHE) > R + 1.4:
                s.box(x - 0.36, x + 0.36, YW - 0.05, YW + 0.14, 0.3, 7.9, WHITE)
                if i % 4 == 2:
                    s.box(x + 1.3, x + 2.3, YW + 0.1, YW + 1.0, 0.3, 1.7, STONE)
                    cella.figure(Turned(s, x + 1.8, YW + 0.55, 0), 0, 0, 1.68, 2.0, WHITE if i % 8 == 2 else BRONZE)
        s.box(-HX + 0.5, HX - 0.5, YW - 0.04, YW + 0.3, 7.85, 8.4, WHITE)
        for c in NICHE:
            for k in range(4):
                column(s, c - 3.15 + 2.1 * k, YW - 0.35, 0.4, 0.55, 5.9, shaft=WHITE, base=WHITE, n=8)
            s.box(c - R - 0.1, c + R + 0.1, YW - 0.75, YW + 0.05, 6.25, 7.45, WHITE)
            for a in (30, 60, 90, 120, 150):                 # writers in the half round
                q = math.radians(a)
                x, y = c + (R - 0.65) * math.cos(q), YW - (R - 0.65) * math.sin(q)
                s.box(x - 0.4, x + 0.4, y - 0.4, y + 0.4, 0.35, 1.5, STONE)
                cella.figure(Turned(s, x, y, -(90 - a)), 0, 0, 1.48, 1.95, WHITE)
        for sx in (-1, 1):
            s.box(*sorted((sx * (HX - 0.55), sx * HX)), YW - 0.1, -4.6, -0.5, 8.4, BRICK)
    else:
        s.box(-HX + 1, HX - 1, 2.9, 3.7, 7.2, 8.2, WHITE)
        for i in range(0, N, 3):
            x = -HX + 1.8 + 3.6 * i
            s.box(x - 0.35, x + 0.35, 2.95, 3.65, 0.0, 7.3, WHITE)
    t = lambda y: 8.5 + (YF + 0.6 - y) * 0.17
    s.prism([(YF + 0.6, t(YF + 0.6) - 0.35), (YF + 0.6, t(YF + 0.6)), (YB - 0.5, t(YB - 0.5)), (YB - 0.5, t(YB - 0.5) - 0.35)], -HX - 0.4, HX + 0.4, [STONE, 'tile', STONE, 'tile'], STONE, axis='x')


def beast(t, z, k, kind):
    """A bronze animal walking towards +Y: bear, lion or boar."""
    L = lambda p, q, a, b, n=7: G.limb(t, tuple(c * k + (0, 0, z)[i] for i, c in enumerate(p)), tuple(c * k + (0, 0, z)[i] for i, c in enumerate(q)), a * k, b * k, BRONZE, n)
    fat = {'bear': 0.44, 'lion': 0.32, 'boar': 0.36}[kind]
    L((0, -0.7, 0.85), (0, 0.55, 0.95), fat * 0.85, fat)
    L((0, -0.98, 0.8), (0, -0.68, 0.85), fat * 0.5, fat * 0.85)
    for x, y, d in ((-0.2, -0.65, 0.1), (0.2, -0.65, -0.1), (-0.2, 0.45, -0.12), (0.2, 0.45, 0.15)):
        L((x, y + d, 0.0), (x, y, 0.8), 0.11, 0.16, 6)
    L((0, 0.5, 1.0), (0, 0.95, 1.15), fat * 0.9, 0.24)
    L((0, 0.9, 1.15), (0, 1.32, 1.06), 0.24, 0.1)
    if kind == 'bear':                                       # her open jaw, where the viper hid in Martial's poem
        L((0, 0.95, 0.98), (0, 1.25, 0.84), 0.12, 0.06, 5)
    if kind == 'lion':
        L((0, 0.62, 1.05), (0, 0.98, 1.15), 0.42, 0.33, 9)
        L((0, -0.95, 0.85), (0.1, -1.35, 0.35), 0.04, 0.05, 5)
    for e in (-1, 1):
        L((e * 0.15, 0.95, 1.3), (e * 0.19, 0.93, 1.42), 0.07, 0.04, 5)


def walk(s):
    s.box(-HX, HX, YF + 0.05, YP, -1.0, 0.0, 'sand')
    s.box(-HX, HX, YP - 0.3, YP, -1.0, 0.22, STONE)
    for x0, x1 in ((-HX + 1.0, -2.5), (2.5, HX - 1.0)):      # kerbs of the two beds with the plane trees
        for a in ((x0, x1, 7.3, 7.55), (x0, x1, 11.0, 11.25), (x0, x0 + 0.25, 7.5, 11.05), (x1 - 0.25, x1, 7.5, 11.05)):
            s.box(*a, -0.3, 0.24, STONE)
    for x, kind in ((-52.0, 'boar'), (-18.0, 'lion'), (18.0, 'bear'), (52.0, 'lion')):
        s.box(x - 0.8, x + 0.8, 4.95, 7.05, -0.3, 0.9, STONE)
        beast(Turned(s, x, 6.0, 90 if x > 0 else -90), 0.89, 0.72, kind)


def build(fine=True):
    s = Sink()
    hall(s, fine)
    if fine:
        walk(s)
    else:
        s.box(-HX, HX, YF - 0.1, YP, -1.0, 0.0, 'sand')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(False)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 1500})
