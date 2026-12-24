"""lm-0175 House and Mithraeum under Santa Prisca: a mansion of about AD 95 with a cave of Mithras in one wing.

    blender --background --factory-startup --python models/lm-0175_domus_priscae_build.py

Builds lm-0175_domus_priscae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the house on the ground (Z = 0). +Y is the front on the street, to the north.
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

NAME = 'lm-0175_domus_priscae'
HX, HY = 15.0, 14.0
XW = 2.0                                                    # the wall between the court and the wing with the cave
EAVE, HIGH = 5.0, 9.4                                       # one storey round the court, two in the wing
CX, CB, CF = 8.5, -12.6, -1.35                              # the cave: its middle, back and front; 4.2 by 11.25 inside
HALF, AISLE = 2.1, 0.95
RED, BLUE, WALL, STONE, TILE, WHITE = 'painted_red', 'painted_blue', 'stucco_white', 'travertine', 'tile', 'stucco_white'
TOP = 3.5                                                   # ceiling of the cave
F = 9.0                                                     # back of the front range


def shell(s, fine=True):
    # the wing on the right, two floors
    s.box(CX + HALF, HX, -HY, HY - 0.6, -3.0, HIGH, STONE, mats={'x': RED, 'X': WALL, 'y': WALL})
    s.box(XW, CX - HALF, -HY, HY - 0.6, -3.0, HIGH, STONE, mats={'X': RED, 'x': WALL, 'y': WALL})
    s.box(CX - HALF - 0.03, CX + HALF + 0.03, -HY + 0.02, CB, -3.0, HIGH - 0.02, WALL, mats={'Y': RED})
    s.box(CX - HALF - 0.04, CX + HALF + 0.04, CB - 0.02, HY - 0.6, TOP, HIGH - 0.03, WALL)
    wall(s, XW + 0.02, HX - 0.02, -3.0, HIGH - 0.04, [(CX - 0.9, CX + 0.9, 2.7, False)] if fine else [], HY - 0.65, HY, WALL)
    I.tiled(s, XW, HX, -HY, HY, HIGH - 0.04, 2.6, 0.45, tile=TILE, gable=WALL, under=STONE, axis='y')
    # the court on the left: front range and walls
    wall(s, -HX, XW + 0.05, -3.0, EAVE + 0.02, [(-7.6, -5.6, 3.0, False)] if fine else [], HY - 0.6, HY - 0.02, WALL)
    s.box(-HX, -HX + 0.55, -HY, HY - 0.5, -3.0, EAVE, WALL)
    s.box(-HX + 0.02, XW + 0.05, -HY + 0.01, -HY + 0.55, -3.0, EAVE - 0.02, WALL)


def court(s, fine=True):
    x0, x1 = -HX + 0.5, XW
    cx, cy, hx, hy = (x0 + x1) / 2, 0.0, (x1 - x0) / 2, HY - 0.55
    k = 3.0
    Q.shed(s, (hx - k - 0.5, hy - k - 0.5, 3.75), (hx + 0.02, hy + 0.02, 4.95), 0.2, TILE, STONE, STONE, cx=cx, cy=cy)
    Q.frame(s, hx - k + 0.25, hy - k + 0.25, 0.5, 3.1, 3.6, STONE, cx=cx, cy=cy)
    Q.frame(s, hx + 0.02, hy + 0.02, k + 0.35, -0.9, 0.16, STONE, cx=cx, cy=cy)
    if not fine:
        return
    for x, y, i in Q.along(hx - k, hy - k, 2.9, cx=cx, cy=cy):
        Q.small_column(s, x, y, 0.15, 0.42, 2.98, RED, STONE)
    s.box(cx - hx + k - 0.2, cx + hx - k + 0.2, -hy + k - 0.2, hy - k + 0.2, -0.9, 0.04, STONE, faces='Z')
    n = 9                                                   # fountain with a curved back, against the back wall
    P = lambda r, i: (cx + r * math.cos(math.pi * i / n), -5.6 - r * math.sin(math.pi * i / n))
    K.revolve(s, [(2.1, -0.3), (2.5, -0.3), (2.5, 2.4), (2.1, 2.4)], [WHITE, BLUE, WHITE, BLUE], sides=2 * n, cx=cx, cy=-5.6, a0=math.pi, a1=2 * math.pi)
    K.slab_poly(s, [P(2.15, n - i) for i in range(n + 1)], -0.3, 0.5, BLUE, WHITE)
    s.box(cx - 2.5, cx + 2.5, -5.65, -5.3, -0.3, 0.75, WHITE)
    s.box(cx - 0.35, cx + 0.35, -7.6, -7.0, 0.4, 1.1, WHITE)
    cella.figure(Turned(s, cx, -7.3), 0, 0, 1.08, 1.0, WHITE)


def cave(s):
    """The room of the cult, with its painted procession of the Lions."""
    s.box(CX - HALF - 0.05, CX + HALF + 0.05, CB - 0.05, HY - 0.1, -0.95, 0.05, STONE)
    wall(s, CX - HALF - 0.02, CX + HALF + 0.02, -0.9, TOP + 0.03, [(CX - 0.8, CX + 0.8, 2.2, True)], CF, CF + 0.45, WALL)
    n = 10                                                  # the low vault
    arc = [(CX - HALF * math.cos(math.pi * i / n), 2.45 + 1.0 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    sec = [(CX - HALF - 0.03, 2.45)] + arc + [(CX + HALF + 0.03, 2.45), (CX + HALF + 0.03, TOP + 0.05), (CX - HALF - 0.03, TOP + 0.05)]
    s.prism(sec, CB - 0.01, CF + 0.02, [WALL] * (n + 2) + [WALL, STONE, WALL], WALL, axis='y')
    for e in (-1, 1):
        a, b = sorted((CX + e * AISLE, CX + e * (HALF + 0.02)))
        s.box(a, b, CB + 1.5, CF - 0.9, 0.0, 0.85, WALL, mats={'Z': STONE})
        s.box(*sorted((CX + e * (AISLE - 0.03), CX + e * (AISLE + 0.4))), CF - 0.92, CF - 0.5, 0.0, 0.42, STONE)
        t = K.Xf(s, p=(CX + e * (HALF - 0.005), 0), ex=(0, e), ey=(-e * 0.45, 0))    # flat, as painted
        w = 0.55
        t.box(*sorted((e * (CB + 1.55), e * (CF - 0.95))), -0.02, 0.012, 0.95, 1.02, BLUE)
        for i, kind in enumerate(('toga', 'dress', 'toga', 'soldier', 'toga', 'dress', 'toga', 'toga')):
            y = CB + 2.1 + 1.02 * i
            R.person(t, e * y, 1.05, 1.18, STONE if i % 2 else WALL, kind, turn=-1, y=0.06)
            if i in (1, 3, 5):                              # a bull, a cock, a ram, a krater and a pig are led along
                cella.box(t, e * y + 0.24, e * y + 0.62, 0.0, 0.05, 1.12, 1.4, STONE)
                cella.box(t, e * y + 0.52, e * y + 0.68, 0.0, 0.05, 1.32, 1.5, STONE)
        s.box(*sorted((CX + e * 1.15, CX + e * 1.75)), CF + 0.42, CF + 0.75, 0.0, 0.9, STONE)            # the torch bearers at the door
        cella.figure(Turned(s, CX + e * 1.45, CF + 0.6), 0, 0, 0.88, 1.0, WHITE)
        s.box(*sorted((CX + e * (HALF - 0.55), CX + e * (HALF + 0.02))), CF + 1.5, HY - 1.4, 0.0, 0.48, STONE)    # benches of the hall
    # the niche: Mithras and the bull, and Saturn lying before them
    s.box(CX - 1.5, CX + 1.5, CB - 0.02, CB + 0.9, 0.0, 0.8, WALL, mats={'Z': STONE})
    t = Turned(s, CX, CB)
    R.field(t, -1.35, 1.35, 0.85, 2.7, BLUE, frame=STONE, w=0.14, d=0.3)
    cella.box(t, -0.75, 0.5, 0.0, 0.42, 1.2, 1.62, WHITE)
    cella.box(t, 0.42, 0.78, 0.02, 0.36, 1.42, 1.82, WHITE)
    for x in (-0.62, 0.25):
        cella.box(t, x, x + 0.13, 0.08, 0.3, 0.88, 1.22, WHITE)
    R.person(t, -0.1, 1.5, 1.1, WALL, 'toga', turn=1, y=0.2)
    cella.box(t, -1.0, 0.9, 0.5, 0.85, 0.78, 1.0, WHITE)
    cella.box(t, 0.6, 0.92, 0.5, 0.82, 0.98, 1.3, WHITE)


def build_L0():
    s = Sink()
    shell(s)
    court(s)
    cave(s)
    f = K.Xf(s, p=(0, HY))
    I.windows(f, XW + 1.0, HX - 1.0, 4, 5.6, 1.0, 1.5, sill=STONE)
    f.box(XW - 0.05, HX + 0.05, -0.05, 0.14, 4.4, 4.7, STONE, faces='xXYZz')
    for c, w, h in ((CX, 0.9, 2.7), (-6.6, 1.0, 3.0)):
        for e in (-1, 1):
            s.box(*sorted((c + e * w, c + e * (w + 0.3))), HY - 0.1, HY + 0.1, -0.5, h + 0.02, STONE)
        s.box(c - w - 0.35, c + w + 0.35, HY - 0.1, HY + 0.14, h, h + 0.32, STONE)
    for e, x in ((1, HX), (-1, XW)):
        g = K.Xf(s, p=(x, 0), ex=(0, -e), ey=(e, 0))
        I.windows(g, -HY + 1.0, HY - 1.0, 5, 6.2, 0.9, 1.4, sill=STONE)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    court(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 11000, NAME + '_L1': 700})
