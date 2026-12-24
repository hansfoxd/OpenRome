"""lm-0146 Thermae Suranae: the baths that Licinius Sura, the friend of Trajan, gave to the Aventine, as in AD 210.

    blender --background --factory-startup --python models/lm-0146_thermae_suranae_build.py

Builds lm-0146_thermae_suranae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the block on its floor (Z = 0). +Y is the street front with its shops; +X is the north end.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_figures as G
from lm_common import Sink, Turned, column, wall

NAME = 'lm-0146_thermae_suranae'
HX, HY, T = 33.0, 31.0, 0.9
XI, YI = HX - T, HY - T                                  # inner faces of the outer walls
XW = -15.0                                               # the women's wing ends here
SHOPS = (-17.0, 23.0, 9)                                 # from, to, number of shops
YS, YC = 24.0, 19.9                                      # back wall of the shops, columns along them
COLD, DRESS, WARM, HOT = (-3.0, 21.0, -13.0, 3.0), (XW, -3.0, -YI, -13.0), (-3.0, 9.0, -YI, -13.0), (9.0, 27.0, -YI, -13.0)
BRICK, STONE, WHITE = 'brick', 'travertine', 'marble'


def lined(s, a0, a1, z1, holes, c0, c1, axis='x', inside=0, z0=-0.5):
    """A brick wall from c0 to c1; `inside` -1, 1 or 2 faces it with marble on the low side, the high side or both."""
    t = 0.16
    if inside in (-1, 2):
        wall(s, a0, a1, z0, z1, holes, c0, c0 + t, WHITE, axis=axis)
    if inside in (1, 2):
        wall(s, a0, a1, z0, z1, holes, c1 - t, c1, WHITE, axis=axis)
    k = [(a + 0.012, b - 0.012, h - 0.012, r) for a, b, h, r in holes]      # the brick core stands a little proud in the openings, inside the slabs
    wall(s, a0 + 0.011, a1 - 0.011, z0 + 0.011, z1 - 0.011, k, c0 + (t - 0.02 if inside in (-1, 2) else 0), c1 - (t - 0.02 if inside in (1, 2) else 0), BRICK, axis=axis)


def vault(s, r, zs, rise, n=10):
    """A barrel vault along X over the room r = (x0, x1, y0, y1), springing at zs, closed at both ends, hollow underneath."""
    x0, x1, y0, y1 = r
    yc, w = (y0 + y1) / 2, (y1 - y0) / 2
    P = lambda k, h, i, x: (x, yc - k * math.cos(math.pi * i / n), zs + h * math.sin(math.pi * i / n))
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        look = (0, -math.cos(a), math.sin(a))
        s.poly([P(w + 0.7, rise + 0.7, i, x0 - 0.5), P(w + 0.7, rise + 0.7, i, x1 + 0.5), P(w + 0.7, rise + 0.7, i + 1, x1 + 0.5), P(w + 0.7, rise + 0.7, i + 1, x0 - 0.5)], look, 'tile')
        s.poly([P(w - 0.05, rise, i, x0), P(w - 0.05, rise, i, x1), P(w - 0.05, rise, i + 1, x1), P(w - 0.05, rise, i + 1, x0)], (0, -look[1], -look[2]), WHITE)
    for x, k in ((x0, -1), (x1, 1)):                      # the ends: a wall with a half-round window in it
        for i in range(n):
            j = i + 1
            q = 0.55
            for xx, d in ((x + k * 0.5, k), (x, -k)):
                s.poly([P(w + 0.7, rise + 0.7, i, xx), P(w + 0.7, rise + 0.7, j, xx), P(w * q, rise * q, j, xx), P(w * q, rise * q, i, xx)], (d, 0, 0), BRICK if d == k else WHITE)
            a, b = P(w * q, rise * q, i, x), P(w * q, rise * q, j, x)
            m = math.pi * (i + 0.5) / n
            s.poly([a, b, (b[0] + k * 0.5, *b[1:]), (a[0] + k * 0.5, *a[1:])], (0, math.cos(m), -math.sin(m)), STONE)
        s.box(*sorted((x - k * 0.02, x + k * 0.52)), yc - w * 0.55, yc + w * 0.55, zs - 0.2, zs + 0.02, STONE)


def roof(s, r, z, parapet=0.7):
    """A flat roof with a low wall round it; its underside is the ceiling."""
    x0, x1, y0, y1 = r
    s.box(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, z, z + 0.45, WHITE, mats={'Z': 'tile'})
    for a in ((x0 - 0.3, x1 + 0.3, y0 - 0.3, y0 + 0.1), (x0 - 0.3, x1 + 0.3, y1 - 0.1, y1 + 0.3), (x0 - 0.3, x0 + 0.1, y0, y1), (x1 - 0.1, x1 + 0.3, y0, y1)):
        s.box(*a, z + 0.35, z + 0.45 + parapet, STONE)


def lit(s, r, z):
    cella.box(s, r[0] + 0.05, r[1] - 0.05, r[2] + 0.05, r[3] - 0.05, -0.02, z, cella.ROOM)


def basin(s, x0, x1, y0, y1):
    """A pool with a kerb to step over."""
    for a in ((x0, x1, y0, y0 + 0.45), (x0, x1, y1 - 0.45, y1), (x0, x0 + 0.45, y0 + 0.4, y1 - 0.4), (x1 - 0.45, x1, y0 + 0.4, y1 - 0.4)):
        s.box(*a, -0.2, 0.45, WHITE)
    s.box(x0 + 0.4, x1 - 0.4, y0 + 0.4, y1 - 0.4, -0.2, 0.3, 'water')


def front(s):
    a, b, n = SHOPS
    w = (b - a) / n
    doors = [(a + w * i + 0.55, a + w * (i + 1) - 0.55, 3.1, False) for i in range(n)]
    ways = [(-31.2, -29.4, 3.0, True), (-26.2, -23.9, 3.0, True), (-22.6, -20.3, 3.0, True), (24.4, 27.2, 3.2, True)]
    wall(s, -HX, HX, -0.5, 5.1, doors + ways, YI, HY, BRICK)
    xs = [-30.3, -25.05, -21.45] + [a + w * (i + 0.5) for i in range(n)] + [25.8, 30.4]
    wall(s, -HX, HX, 5.1, 9.0, [(x - 0.6, x + 0.6, 6.6, True) for x in xs], YI, HY, BRICK)
    s.box(-HX - 0.2, HX + 0.2, HY - 0.1, HY + 0.3, 4.95, 5.25, STONE)
    s.box(-HX - 0.25, HX + 0.25, YI - 0.1, HY + 0.4, 8.9, 9.25, STONE)
    for x0, x1 in ((-26.6, -19.9), (23.9, 27.7)):         # door cases of the two ways in
        s.box(x0, x1, HY - 0.05, HY + 0.55, 4.7, 5.35, WHITE)
        for x in (x0 + 0.05, x1 - 0.35):
            s.box(x, x + 0.32, HY - 0.05, HY + 0.4, -0.5, 4.75, WHITE)
    s.box(-31.6, -19.6, HY - 0.05, HY + 0.5, -0.9, -0.2, STONE)              # a step up from the street, which falls to the south
    s.box(-31.8, -19.4, HY - 0.05, HY + 0.95, -0.9, -0.38, STONE)
    # the shops: side walls, back wall, counters
    for i in range(n + 1):
        x = a + w * i
        s.box(x - 0.18, x + 0.18, YS + 0.5, YI + 0.02, -0.2, 6.6, BRICK)
    wall(s, -XI, XI, -0.5, 6.6, [(-31.2, -29.4, 3.0, True), (-26.2, -23.9, 3.0, True), (-22.6, -20.3, 3.0, True), (24.4, 27.2, 3.2, True)], YS, YS + 0.6, BRICK)
    s.box(-XI, XI, YS + 0.55, YI + 0.02, 4.75, 5.0, 'tile')
    for i in range(n):
        x = a + w * i
        s.box(x + 0.5, x + w * 0.52, YI - 1.1, YI - 0.35, -0.1, 1.0, BRICK, mats={'Z': WHITE})
        lit(s, (x + 0.2, x + w - 0.2, YS + 0.6, YI), 4.7)
    s.box(-27.6, -27.2, YS + 0.5, YI + 0.02, -0.2, 6.6, BRICK)
    s.box(-19.4, -19.1, YS + 0.5, YI + 0.02, -0.2, 6.6, BRICK)
    s.box(-19.2, -17.1, YI - 2.2, YI - 1.6, -0.1, 0.9, 'tile')                # the watchman's bench
    s.box(27.9, 28.3, YS + 0.5, YI + 0.02, -0.2, 6.6, BRICK)
    # one roof falls from the street wall over the shops and the walk to the court
    s.prism([(YI + 0.1, 8.6), (YI + 0.1, 9.0), (YC - 0.8, 5.95), (YC - 0.8, 5.55)], XW - 0.4, XI + 0.1, ['tile'] * 4, 'tile', axis='x')
    s.prism([(YI + 0.1, 8.6), (YI + 0.1, 9.0), (YS - 0.2, 7.2), (YS - 0.2, 6.8)], -XI - 0.1, XW - 0.4, ['tile'] * 4, 'tile', axis='x')


def court(s):
    """The exercise court, an L with walks on three sides, and the smaller court with the swimming pool."""
    for i in range(10):
        column(s, -10.8 + 4.45 * i, YC, 0.0, 0.62, 4.9, shaft=WHITE)
    s.box(-11.3, 29.8, YC - 0.4, YC + 0.4, 4.85, 5.6, STONE)
    for y in (4.2, 8.1, 12.0, 15.9):
        column(s, 29.25, y, 0.0, 0.62, 4.9, shaft=WHITE)
    s.box(28.85, 29.65, 3.0, YC + 0.4, 4.85, 5.6, STONE)
    s.prism([(XI + 0.05, 6.5), (XI + 0.05, 6.9), (28.5, 5.95), (28.5, 5.55)][::-1], 3.0, YC - 0.6, ['tile'] * 4, 'tile', axis='y')
    for i in range(8):
        column(s, -10.8, YC - 4.1 * (i + 1), 0.0, 0.62, 4.9, shaft=WHITE)
    s.box(-11.2, -10.4, -13.0, YC + 0.4, 4.85, 5.6, STONE)
    s.prism([(XW - 0.05, 6.5), (XW - 0.05, 6.9), (-10.0, 5.95), (-10.0, 5.55)], -13.0, YC - 0.6, ['tile'] * 4, 'tile', axis='y')
    s.box(-9.8, 28.2, 4.2, 18.9, -0.2, 0.04, 'sand')
    s.box(-9.8, -3.9, -12.0, 4.3, -0.2, 0.04, 'sand')
    # wall and way between the two courts
    lined(s, 21.9, XI, 6.4, [(24.4, 27.4, 3.4, True)], 2.1, 3.0)
    basin(s, 23.2, 31.0, -11.6, -1.0)
    for x in (22.6, 31.4):
        s.box(x - 0.45, x + 0.45, 0.4, 1.3, -0.1, 1.1, WHITE)
        cella.figure(Turned(s, x, 0.85, 180), 0, 0, 1.08, 1.9, WHITE)
    for x, y in ((8.0, 9.0), (17.0, 14.0)):                                   # two athletes in marble
        s.box(x - 0.5, x + 0.5, y - 0.5, y + 0.5, -0.1, 1.2, STONE)
        cella.figure(Turned(s, x, y, 30), 0, 0, 1.18, 2.0, WHITE)
    q = Turned(s, -7.0, 17.6, 0)                                              # Sura, who paid for it all
    cella.box(q, -0.7, 0.7, -0.7, 0.7, -0.1, 1.6, WHITE)
    cella.figure(q, 0, 0, 1.58, 2.4, 'marble')


def baths(s):
    d = 0.9
    # cold hall
    x0, x1, y0, y1 = COLD
    lined(s, x0 - d, x1 + d, 9.0, [(0.0, 3.4, 4.2, True), (6.4, 11.6, 5.2, True), (14.6, 18.0, 4.2, True)], y1 - d, y1, inside=-1)
    lined(s, -13.0 - 0.02, y1 - d, 9.0, [], x0 - d, x0, axis='y', inside=1)
    lined(s, -13.0 - 0.02, y1 - d, 9.0, [(-7.4, -4.6, 3.6, True)], x1, x1 + d, axis='y', inside=-1)
    vault(s, (x0, x1, y0, y1 - d), 9.0, 7.4)
    lit(s, (x0, x1, y0, y1 - d), 15.0)
    s.box(x0, x1, y0, y1 - d, -0.1, 0.05, WHITE)
    basin(s, 14.6, x1 - 0.05, y0 + 0.05, -8.2)
    basin(s, x0 + 0.05, -0.6, -6.6, 1.9)
    for x in (4.6, 13.4):
        for y in (-12.3, 1.4):
            column(s, x, y, 0.05, 0.85, 8.9, shaft=WHITE)
    # the range behind it: dressing room, warm room, hot room, furnace
    holes = [(-10.2, -7.8, 3.2, True), (1.8, 4.2, 3.4, True)]
    lined(s, XW - d, XI, 7.4, holes, -13.0 - d, -13.0, inside=2)
    for x, z in ((-3.0, 7.4), (9.0, 8.6)):
        lined(s, -YI, -13.0 - d, z, [(-21.6, -19.4, 3.2, True)], x - 0.45, x + 0.45, axis='y', inside=2)
    lined(s, -YI, -13.0 - d, 8.6, [], 27.0, 27.9, axis='y', inside=-1)
    lined(s, 9.0, 27.9, 8.6, [], -13.0 - d + 0.01, -13.0 - 0.01, inside=0, z0=7.3)
    for r in (DRESS, WARM):
        q = (r[0] + (0 if r is DRESS else 0.45), r[1] - 0.45, r[2], r[3] - d)
        s.box(*q, -0.1, 0.05, WHITE)
        lit(s, q, 7.3)
        roof(s, (r[0], r[1], r[2] - 0.6, r[3] - 0.2), 7.35)
    h = (9.45, 27.0, -YI, -13.0 - d)
    s.box(*h, -0.1, 0.05, WHITE)
    vault(s, h, 8.6, 7.0)
    lit(s, h, 14.0)
    basin(s, 22.4, 26.95, h[2] + 0.05, h[3] - 0.05)
    s.box(12.0, 21.0, h[2], h[2] + 0.6, 0.0, 0.55, WHITE)
    for i in range(7):                                                       # shelves for the clothes
        s.box(-14.2 + 1.5 * i, -14.1 + 1.5 * i, -YI, -YI + 0.45, 0.9, 2.1, 'tile')
    s.box(-14.4, -4.0, -YI, -YI + 0.5, 1.9, 2.05, 'tile'); s.box(-14.4, -4.0, -YI, -YI + 0.6, 0.3, 0.5, WHITE)
    s.box(-1.6, 7.6, -YI, -YI + 0.6, 0.0, 0.55, WHITE)
    s.box(28.4, XI, -YI, -13.9, 5.2, 5.6, 'tile')                               # the furnace room and its chimneys
    for y in (-26.0, -18.0):
        s.box(28.2, 29.6, y - 0.7, y + 0.7, 0.0, 13.0, BRICK)
        s.box(28.0, 29.8, y - 0.9, y + 0.9, 12.8, 13.1, STONE)


def women(s):
    """The wing along the south side: its own door on the street, one small door to the court."""
    lined(s, -YI, YS, 7.4, [(7.4, 9.0, 2.6, False), (20.0, 23.4, 3.4, True)], XW - 0.9, XW, axis='y', inside=-1)
    for y, z in ((4.0, 7.4), (-13.0, 8.2)):
        lined(s, -XI, XW - 0.9, z, [(-25.2, -23.2, 3.0, True)], y - 0.45, y + 0.45, inside=2)
    # the men's way in from the double door passes to the court behind this wing; the women's corner room lies beside it
    lined(s, -XI, XW - 0.9, 7.4, [(-31.2, -29.4, 2.8, False)], 18.4, 19.2, inside=2)
    s.box(-27.6, -27.2, 19.15, YS + 0.05, -0.2, 7.36, WHITE)
    lit(s, (-27.2, XW - 0.9, 19.2, YS), 7.3)
    lit(s, (-XI, -27.6, 19.2, YS), 7.3)
    s.box(-XI, XW - 0.9, 19.2, YS, -0.1, 0.05, STONE)
    for y0, y1 in ((4.45, 18.4), (-12.55, 3.55)):
        r = (-XI, XW - 0.9, y0, y1)
        s.box(*r, -0.1, 0.05, WHITE)
        lit(s, r, 7.3)
        roof(s, (-HX + 0.3, XW - 0.2, y0 - 0.4, YS + 0.3 if y0 > 0 else y1 + 0.3), 7.35)
    r = (-XI, XW - 0.9, -YI, -13.45)
    s.box(*r, -0.1, 0.05, WHITE)
    lined(s, -HX + 0.02, XW, 8.2, [], -13.44, -13.0, inside=0, z0=7.3)
    vault(s, r, 8.2, 6.4)
    lit(s, r, 13.0)
    basin(s, -XI + 0.05, -28.0, -YI + 0.05, -13.6)
    basin(s, -XI + 0.05, -28.4, -8.0, -1.0)
    s.box(-XI, -XI + 0.6, 6.0, 16.0, 0.0, 0.55, WHITE)


def shell(s):
    s.box(-HX, HX, -HY, HY, -1.2, 0.0, STONE)
    s.box(-HX, HX, -HY, -YI, -0.5, 8.6, BRICK)
    s.box(-HX, -XI, -YI, YI, -0.5, 8.2, BRICK)
    s.box(XI, HX, -YI, YI, -0.5, 7.4, BRICK)
    for x0, x1, y0, y1, z in ((-HX - 0.2, HX + 0.2, -HY - 0.25, -YI + 0.1, 8.6), (-HX - 0.25, -XI + 0.05, -HY, HY, 8.2), (XI - 0.05, HX + 0.25, -HY, HY, 7.4)):
        s.box(x0, x1, y0, y1, z - 0.2, z + 0.2, STONE)


def build_L0():
    s = Sink()
    shell(s)
    front(s)
    court(s)
    baths(s)
    women(s)
    return s


def build_L1():
    s = Sink()
    s.box(-HX, HX, -HY, HY, -1.2, 0.0, STONE)
    s.box(-HX, HX, YS, HY, -0.5, 9.0, BRICK, mats={'Z': 'tile'})
    s.box(XW, HX, YC - 0.5, YS, 4.8, 6.6, STONE, mats={'Z': 'tile'})
    s.box(-HX, XW, -HY, YS, -0.5, 7.8, BRICK, mats={'Z': 'tile'})
    s.box(XW, HX, -HY, -13.0, -0.5, 7.6, BRICK, mats={'Z': 'tile'})
    s.box(-3.9, 21.9, -13.0, 3.0, -0.5, 9.0, BRICK)
    s.box(HX - 0.9, HX, -13.0, YS, -0.5, 7.4, BRICK)
    for (x0, x1, y0, y1), z, r in ((COLD, 9.0, 8.0), ((9.4, 27.0, -YI, -13.9), 7.6, 8.4), ((-XI, XW - 0.9, -YI, -13.4), 7.7, 7.3)):
        w, c = (y1 - y0) / 2 + 0.6, (y0 + y1) / 2
        s.prism([(c - w * math.cos(math.pi * i / 5), z + r * math.sin(math.pi * i / 5)) for i in range(6)], x0 - 0.5, x1 + 0.5, ['tile'] * 5 + [BRICK], BRICK, axis='x')
    for y in (-26.0, -18.0):
        s.box(28.0, 29.8, y - 0.8, y + 0.8, 7.0, 13.1, BRICK)
    return s


if __name__ == '__main__':
    C.kit_common.PALETTE.setdefault('water', 0x5f7f86)
    C.kit_common.PALETTE.setdefault('sand', 0xd9c48f)
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
