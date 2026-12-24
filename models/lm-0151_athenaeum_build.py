"""lm-0151 Athenaeum: Hadrian's three halls for lectures and readings between the Via Lata and the Temple of Trajan, as in AD 210.

    blender --background --factory-startup --python models/lm-0151_athenaeum_build.py

Builds lm-0151_athenaeum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the site on its paving (Z = 0). +Y is the front on the street.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_figures as G
from lm_common import Sink, Turned, column, wall

NAME = 'lm-0151_athenaeum'
W, L, T = 7.0, 23.0, 1.2                                    # half width, depth and walls of a hall
A = math.radians(25)
YH = 8.0                                                    # front of the middle hall
SPRING, TOP = 5.4, 18.6
YS = 17.5                                                   # screen of columns on the street
BRICK, STONE, WHITE, GRAY, YELLOW = 'brick', 'travertine', 'marble', 'granite', 'marble_giallo'
HALLS = ((0.0, YH, 0.0), (W + W * math.cos(A), YH + W * math.sin(A), A), (-W - W * math.cos(A), YH + W * math.sin(A), -A))   # middle of the front, turn


def frame(s, x, y, a):
    """A frame whose -Y runs along the axis of a hall, away from the street."""
    return K.Xf(s, p=(x, y), ex=(math.cos(a), math.sin(a)), ey=(-math.sin(a), math.cos(a)))


def hall(s, x, y, a, god):
    f = frame(s, x, y, a)
    wi = W - T
    for e in (-1, 1):
        f.box(*sorted((e * wi, e * W)), -L, 0, -1.0, TOP, BRICK, mats={'xX'[e < 0]: WHITE})
        for i in range(4):                                  # windows of the upper hall
            yy = -3.6 - 5.2 * i
            f.box(*sorted((e * (W - 0.05), e * (W + 0.1))), yy - 0.8, yy + 0.8, 14.0, 16.6, GRAY)
            f.box(*sorted((e * (W - 0.05), e * (W + 0.22))), yy - 1.05, yy + 1.05, 13.7, 14.02, STONE)
    wall(f, -wi - 0.05, wi + 0.05, -1.0, 12.0, [(-1.8, 1.8, 3.9, True)], -T, -0.02, BRICK)
    f.box(-wi - 0.05, wi + 0.05, -T, -0.02, 11.9, TOP - 0.02, BRICK)
    f.box(-wi - 0.05, wi + 0.05, -L + 0.02, -L + T, -1.0, TOP - 0.02, BRICK, mats={'Y': WHITE})
    for zz, d in ((12.0, 0.3), (TOP - 0.45, 0.45)):         # string course and cornice
        f.box(-W - d, W + d, -L - d, d, zz, zz + 0.45, STONE)
    f.box(-2.6, -1.8, -0.05, 0.25, -0.5, 6.2, STONE)
    f.box(1.8, 2.6, -0.05, 0.25, -0.5, 6.2, STONE)
    f.box(-2.9, 2.9, -0.05, 0.45, 6.1, 6.9, STONE)
    for xx in (-4.4, 0, 4.4):
        f.box(xx - 0.9, xx + 0.9, -0.05, 0.1, 13.8, 16.6, GRAY)
        f.box(xx - 1.2, xx + 1.2, -0.05, 0.24, 13.5, 13.82, STONE)
    # the vault, open below, and the wall over the door inside
    n = 10
    P = lambda i, yy: (-wi * math.cos(math.pi * i / n), yy, SPRING + wi * math.sin(math.pi * i / n))
    for i in range(n):
        m = math.pi * (i + 0.5) / n
        f.poly([P(i, -L + T), P(i, -T), P(i + 1, -T), P(i + 1, -L + T)], (math.cos(m), 0, -math.sin(m)), WHITE)
    for e in (-1, 1):                                       # a ledge under the vault
        f.box(*sorted((e * (wi - 0.35), e * (wi + 0.1))), -L + T - 0.05, -T + 0.05, SPRING - 0.45, SPRING - 0.02, WHITE)
    f.box(-wi, wi, -L + T, -T, SPRING + wi + 0.05, SPRING + wi + 0.5, BRICK)
    f.prism([(-W - 0.55, TOP - 0.03), (W + 0.55, TOP - 0.03), (0, TOP + 2.6)], -L - 0.6, 0.6, [STONE, 'tile', 'tile'], BRICK, axis='y')
    # floor: grey granite in frames of yellow marble; six steps of seats on either side, facing each other
    f.box(-wi - 0.1, wi + 0.1, -L + T - 0.1, -0.02, -0.6, 0.05, YELLOW)
    for i in range(7):
        y0 = -T - 0.35 - 2.75 * i
        for x0, x1 in ((-1.95, -0.1), (0.1, 1.95)):
            f.poly([(x0, y0 - 2.55, 0.062), (x1, y0 - 2.55, 0.062), (x1, y0, 0.062), (x0, y0, 0.062)], (0, 0, 1), GRAY)
    ya, yb = -L + T + 2.6, -T - 1.4
    for e in (-1, 1):
        for k in range(6):
            f.box(*sorted((e * (2.15 + 0.6 * k), e * (wi - 0.01))), ya, yb, -0.1 if k == 0 else 0.33 * k - 0.05, 0.33 * (k + 1), WHITE)
        for yy in (ya - 0.12, yb - 0.02):                   # parapets at the ends of the seats
            f.prism([(e * 2.1, -0.1), (e * wi, -0.1), (e * wi, 3.0), (e * 2.1, 1.1)], yy, yy + 0.14, YELLOW, YELLOW, axis='y')
    f.box(-2.0, 2.0, -L + T - 0.05, -L + T + 1.9, -0.1, 0.36, WHITE)      # the place of the speaker, and Hadrian or a god behind him
    f.box(-0.9, 0.9, -L + T, -L + T + 0.9, 0.3, 1.9, STONE)
    t = Turned(f, 0, -L + T + 0.5, 0)
    if god == 'minerva':
        G.minerva(t, 1.88, 1.3, WHITE)
    else:
        cella.figure(t, 0, 0, 1.88, 2.4, WHITE)
    for e in (-1, 1):                                       # columns round the statue
        column(f, e * 1.7, -L + T + 0.55, 0.3, 0.5, 5.0, shaft=GRAY, base=WHITE, n=8)
    f.box(-2.2, 2.2, -L + T - 0.05, -L + T + 1.0, 5.28, 5.9, WHITE)
    f.prism([(-2.4, 5.85), (2.4, 5.85), (0, 7.0)], -L + T - 0.05, -L + T + 1.15, WHITE, WHITE, axis='y')
    q = 5.26 if a else wi + 0.02
    for i in range(int((L - 2 * T - 2 * 5.3) / 1.0) + 1 if a else 1):
        if a:
            c = f.p
            d = T + 5.6 + i
            px, py = c[0] - f.ey[0] * d, c[1] - f.ey[1] * d
            cella.box(s, px - q, px + q, py - q, py + q, 0.0, SPRING + wi + 0.05, cella.ROOM)
        else:
            cella.box(s, x - q, x + q, y - L + T - 0.02, y - T + 0.02, 0.0, SPRING + wi + 0.05, cella.ROOM)


def between(s, fine=True):
    """The stairs between the halls, wedges closed on the outside."""
    for e in (-1, 1):
        p = [(e * (W - 0.1), YH - 1.0), (e * (W - 0.1), YH - L + 1.0), (e * (W + (L - 1.0) * math.sin(A) + 0.1), YH - (L - 1.0) * math.cos(A))]
        K.slab_poly(s, p, -1.0, 14.6, 'tile', BRICK)


def court(s):
    x1, y1 = HALLS[1][0] + W * math.cos(A), HALLS[1][1] + W * math.sin(A)
    K.slab_poly(s, [(-x1, y1 - 0.3), (-W, YH - 0.4), (W, YH - 0.4), (x1, y1 - 0.3), (x1 + 0.4, YS + 0.7), (-x1 - 0.4, YS + 0.7)], -1.0, 0.0, STONE, STONE)
    for i in range(12):
        x = -19.25 + 3.5 * i
        column(s, x, YS, 0.0, 0.7, 6.0, shaft=GRAY, base=WHITE, n=8)
    s.box(-19.9, 19.9, YS - 0.42, YS + 0.42, 5.97, 6.8, WHITE)
    s.box(-20.2, 20.2, YS - 0.65, YS + 0.65, 6.75, 7.1, WHITE)
    s.box(-1.0, 1.0, 11.6, 13.6, -0.1, 1.9, STONE)
    s.box(-1.25, 1.25, 11.35, 13.85, -0.1, 0.4, WHITE)
    G.minerva(Turned(s, 0, 12.6, 0), 1.88, 1.7, YELLOW)


def build_L0():
    s = Sink()
    for (x, y, a), god in zip(HALLS, ('hadrian', 'minerva', 'poet')):
        hall(s, x, y, a, god)
    between(s)
    court(s)
    return s


def build_L1():
    s = Sink()
    for x, y, a in HALLS:
        f = frame(s, x, y, a)
        f.box(-W, W, -L, 0, -1.0, TOP, BRICK)
        f.box(-W - 0.45, W + 0.45, -L - 0.45, 0.45, TOP - 0.45, TOP, STONE)
        f.prism([(-W - 0.55, TOP - 0.03), (W + 0.55, TOP - 0.03), (0, TOP + 2.6)], -L - 0.6, 0.6, [STONE, 'tile', 'tile'], BRICK, axis='y')
        f.box(-1.8, 1.8, -0.1, 0.06, 0.0, 5.6, GRAY)
    between(s)
    s.box(-20.2, 20.2, YS - 0.5, YS + 0.5, 5.97, 7.1, WHITE)
    for i in range(12):
        s.box(-19.6 + 3.5 * i, -18.9 + 3.5 * i, YS - 0.35, YS + 0.35, 0.0, 6.0, GRAY)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
