"""lm-0195 Castra Priora: the old camp of the emperor's horse guard on the Caelian.

    blender --background --factory-startup --python models/lm-0195_castra_priora_build.py

Builds lm-0195_castra_priora_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the camp on the ground (Z = 0). +Y is the front with the gate, to the south.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_figures as Fig
import lm_insula_common as I
import lm_shrine_common as H
import lm_stable_common as S
from lm_common import Sink, Turned, wall

NAME = 'lm-0195_castra_priora'
HX, HY = 45.0, 26.5
BRICK, TILE, WOOD, STONE, WHITE, GILT = 'brick', 'tile', 'timber', 'travertine', 'stucco_white', 'bronze_gilt'
STREET = 5.0                                                # half the width of the street from the gate to the shrine
ROWS = ((23.6, -1, 9, 1.2, 2.2), (-5.6, 1, 9, 1.2, 2.2), (-23.6, 1, 8, 2.3, 2.7))        # back wall, side it looks to, rooms, door
DEEP = 8.2


def barrack(s, e, y, look, n, dw, dh, fine=True):
    """A long low range with `n` rooms in a row and a porch of posts before the doors."""
    x0, x1 = sorted((e * STREET, e * (HX - 1.6)))
    ya, yb = sorted((y, y + look * DEEP))
    if fine:
        g = K.Xf(s, p=(0, y + look * DEEP), ex=(look, 0), ey=(0, look))
        a, b = sorted((look * x0, look * x1))
        mid = I.rooms(g, a, b, n, DEEP, 3.0, 3.7, dw, dh, WHITE, WHITE, STONE, back=0.5, thick=0.5, base=-3.0)
        for j in range(0, n + 1):
            x = a + (b - a) * j / n
            g.box(max(a, x - 0.09), min(b, x + 0.09), 1.75, 1.93, -0.6, 2.55, WOOD, faces='xXyY')
        g.box(a, b, 1.72, 1.96, 2.53, 2.72, WOOD)
        g.prism([(0.02, 3.32), (0.02, 3.12), (2.2, 2.7), (2.2, 2.86)], a, b, [WOOD, WOOD, TILE, TILE], WOOD, axis='x')
        if dw > 2:                                          # the stables
            for j, x in enumerate(mid):
                g.box(x - 1.6, x + 1.6, -DEEP + 0.45, -DEEP + 0.9, 0.0, 1.0, WOOD)
                for q in ((-1, 1) if j % 2 else (1,)):
                    S.horse(Turned(g, x + 0.95 * q, -DEEP + 2.5, 180 + 9 * q), 0, 0, 0, WOOD if (j + q) % 3 else STONE)
        else:
            for j, x in enumerate(mid):                     # beds and a chest
                g.box(x - 1.9, x - 1.0, -DEEP + 0.6, -DEEP + 2.6, 0.0, 0.5, WOOD)
                g.box(x + 0.9, x + 1.8, -DEEP + 0.6, -DEEP + 2.6, 0.0, 0.5, WOOD)
    else:
        s.box(x0, x1, ya, yb, -3.0, 3.7, WHITE)
    s.prism([(ya - 0.5, 3.66), (yb + 0.5, 3.66), ((ya + yb) / 2, 5.5)], x0 - 0.35, x1 + 0.35, [WOOD, TILE, TILE], WHITE, axis='x')


def shrine(s):
    """The wall with niches at the end of the street, with the gods of the riders, and their altars before it."""
    y = -HY + 0.9
    s.box(-4.6, 4.6, y, y + 0.7, -3.0, 4.6, BRICK)
    s.box(-4.6, 4.6, y + 0.65, y + 1.9, -3.0, 0.9, STONE)
    for i in range(6):
        x = -4.35 + 1.74 * i
        s.box(x - 0.2, x + 0.2, y + 0.65, y + 1.75, 0.88, 3.75, BRICK)
        s.box(x - 0.3, x + 0.3, y + 0.62, y + 1.85, 3.73, 3.95, STONE)
    s.box(-4.7, 4.7, y + 0.6, y + 1.95, 3.93, 4.5, STONE)
    s.prism([(-5.0, 4.48), (5.0, 4.48), (0, 6.2)], y - 0.05, y + 2.2, [STONE, TILE, TILE], BRICK, axis='y')
    for i, f in enumerate((Fig.mercury, Fig.hercules, Fig.minerva, Fig.ceres)):
        f(Turned(s, -3.48 + 1.74 * (i if i < 2 else i + 1), y + 1.25, 0), 0.88, 1.15, GILT)
    cella.enthroned(s, 0.0, y + 1.3, 0.88, 1.9, GILT, WOOD)  # Epona, the lady of the horses
    for x in (-3.2, 3.2):
        H.altar(s, x, y + 4.4, 1.1, 0.8, 1.25, STONE)
    s.box(-1.25, 1.25, y + 5.1, y + 6.3, -0.4, 0.3, STONE)  # the great altar of the veterans
    s.box(-0.95, 0.95, y + 5.3, y + 6.1, 0.28, 2.1, STONE)
    s.box(-1.1, 1.1, y + 5.15, y + 6.25, 2.08, 2.35, STONE)


def gate(s, fine=True):
    if fine:
        wall(s, -HX, HX, -3.0, 5.0, [(-2.0, 2.0, 2.6, True)], HY - 0.9, HY, BRICK)
    for e in (-1, 1):
        a, b = sorted((e * 2.6, e * 7.0))
        s.box(a, b, HY - 2.6, HY + 1.2, -3.0, 7.6, BRICK)
        s.box(a - 0.15, b + 0.15, HY - 2.75, HY + 1.35, 5.0, 5.25, STONE)
        s.prism([(a - 0.4, 7.58), (b + 0.4, 7.58), ((a + b) / 2, 9.0)], HY - 3.0, HY + 1.6, [WOOD, TILE, TILE], BRICK, axis='y')
        if fine:
            f = K.Xf(s, p=(0, HY + 1.2), ex=(1, 0), ey=(0, 1))
            I.windows(f, a, b, 2, 5.8, 0.7, 1.1, pane=WOOD, sill=STONE)
    s.box(-2.65, 2.65, HY - 0.95, HY + 0.4, 5.0, 5.4, STONE)


def build_L0():
    s = Sink()
    s.box(-HX + 0.5, HX - 0.5, -HY + 0.5, HY - 0.5, -1.5, 0.0, STONE, faces='Z')
    Q.frame(s, HX, HY, 0.9, -3.0, 5.0, BRICK, sides=(0, 2, 3))
    Q.frame(s, HX + 0.12, HY + 0.12, 1.14, 4.98, 5.25, STONE, sides=(0, 2, 3))
    gate(s)
    for e in (-1, 1):
        for r in ROWS:
            barrack(s, e, *r)
    shrine(s)
    for x, y, a in ((-3.2, 6.5, 80), (3.0, -8.0, -100)):
        S.horse(s, x, y, a, WOOD)
    S.trough(s, 3.2, 4.4, 1.0, 7.0, STONE, BRICK)
    return s


def build_L1():
    s = Sink()
    s.box(-HX + 0.5, HX - 0.5, -HY + 0.5, HY - 0.5, -1.5, 0.0, STONE, faces='Z')
    Q.frame(s, HX, HY, 0.9, -3.0, 5.0, BRICK)
    gate(s, False)
    for e in (-1, 1):
        for r in ROWS:
            barrack(s, e, *r, fine=False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 16000, NAME + '_L1': 500})
