"""lm-0146 Thermae Suranae: the baths that Licinius Sura, the friend of Trajan, gave to the Aventine, as in AD 210.

    blender --background --factory-startup --python models/lm-0146_thermae_suranae_build.py

Builds _L0, _L1, _inside (pools, benches, floors and lamps of the rooms, loaded by the game when one comes near) and _rooms (for
the shading), and writes the .blend, the .glb and _inside.json (lamps, steam, people). The fittings come from lm_halls.py and the
Baths of Titus (MT_thermae_titi_build.py).
Origin: the middle of the block on its floor (Z = 0). +Y is the street front with its shops; +X is the north end.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_halls as H
import MT_thermae_titi_build as TH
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
    for k in (-1, 1):                                     # in the thickness of the walls: keeps the sun out where the vault meets them
        y = yc + k * (w + 0.35)
        s.poly([(x0, y, zs - 0.6), (x1, y, zs - 0.6), (x1, y, zs + 0.9), (x0, y, zs + 0.9)], (0, -k, 0), BRICK)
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


def ceiling(s, r, z=6.4):
    """A ceiling well under the roof: right under it, the sun would show in a strip along the tops of the walls."""
    x0, x1, y0, y1 = r
    s.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, -1), 'stucco_white')


def lit(s, r, z):
    cella.box(s, r[0] + 0.05, r[1] - 0.05, r[2] + 0.05, r[3] - 0.05, -0.02, z, cella.ROOM)


class Faces:
    """A Sink of the monuments as lm_halls.py wants it, which calls `poly` `add`."""
    def __init__(self, s):
        self.add = s.poly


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
    H.plunge(Faces(s), 24.0, 30.9, -11.6, -1.0, 'fklr')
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
    lined(s, x0, x1, 9.0, [], -13.6, y0 + 0.02, inside=1, z0=7.3)             # the range behind is lower than the hall
    vault(s, (x0, x1, y0, y1 - d), 9.0, 7.4)
    lit(s, (x0, x1, y0, y1 - d), 15.0)
    s.box(x0, x1, y0, y1 - d, -0.1, 0.02, WHITE)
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
        s.box(*q, -0.1, 0.02, WHITE)
        lit(s, q, 7.3)
        ceiling(s, q)
        roof(s, (r[0], r[1], r[2] - 0.6, r[3] - 0.2), 7.35)
    h = (9.45, 27.0, -YI, -13.0 - d)
    s.box(*h, -0.1, 0.02, WHITE)
    vault(s, h, 8.6, 7.0)
    lit(s, h, 14.0)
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
    ceiling(s, (-27.2, XW - 0.9, 19.2, YS), 6.2)
    ceiling(s, (-XI, -27.6, 19.2, YS), 6.2)
    s.box(-XI, XW - 0.9, 19.2, YS, -0.1, 0.02, STONE)
    for y0, y1 in ((4.45, 18.4), (-12.55, 3.55)):
        r = (-XI, XW - 0.9, y0, y1)
        s.box(*r, -0.1, 0.02, WHITE)
        lit(s, r, 7.3)
        ceiling(s, r)
        roof(s, (-HX + 0.3, XW - 0.2, y0 - 0.4, YS + 0.3 if y0 > 0 else y1 + 0.3), 7.35)
    r = (-XI, XW - 0.9, -YI, -13.45)
    s.box(*r, -0.1, 0.02, WHITE)
    lined(s, -HX + 0.02, XW, 8.2, [], -13.44, -13.0, inside=0, z0=7.3)
    lined(s, -YI, -13.0, 8.2, [], XW - 0.92, XW - 0.02, axis='y', inside=-1, z0=7.3)
    vault(s, r, 8.2, 6.4)
    lit(s, r, 13.0)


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


# ---------------------------------------------------------------- what stands in the rooms (loaded by the game when one comes near)
RED = 'painted_red'
# clear rooms: x0, x1, y0, y1
R_COLD, R_DRESS, R_WARM, R_HOT = (-3.0, 21.0, -13.0, 2.1), (XW, -3.45, -YI, -13.9), (-2.55, 8.55, -YI, -13.9), (9.45, 27.0, -YI, -13.9)
R_WAY, R_HERS = (-27.2, -15.9, 19.2, YS), (-XI, -27.6, 19.2, YS)                      # the men's way in; the women's
R_WDRESS, R_WCOLD, R_WHOT = (-XI, -15.9, 4.45, 18.4), (-XI, -15.9, -12.55, 3.55), (-XI, -15.9, -YI, -13.45)
D_MID, D_W = (-21.6, -19.4), (-25.2, -23.2)                                            # doors between the men's rooms, and the women's


def rooms(s):
    """The doorways, which are lit as the rooms are; the rooms themselves are marked where they are built (`lit`)."""
    for x0, x1, y0, y1, z in ((0.0, 3.4, 2.1, 3.0, 5.8), (6.4, 11.6, 2.1, 3.0, 7.7), (14.6, 18.0, 2.1, 3.0, 5.8), (21.0, 21.9, -7.4, -4.6, 4.9), (1.8, 4.2, -13.9, -13.0, 4.6), (-10.2, -7.8, -13.9, -13.0, 4.4),
                              (-3.45, -2.55, *D_MID, 4.3), (8.55, 9.45, *D_MID, 4.3), (*D_W, 3.55, 4.45, 4.0), (*D_W, -13.45, -12.55, 4.0), (-31.2, -29.4, 18.4, 19.2, 2.8),
                              (-15.9, -15.0, 7.4, 9.0, 2.6), (-15.9, -15.0, 20.0, 23.4, 5.1)):
        H.box(s, x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, -0.02, z + 0.03, 'travertine', 'fkbtlr')


def shelves(s, x0, x1, y, k, seed):
    """Shelves for the clothes on a wall that faces `k` along Y, over a bench."""
    H.lockers(s, x0, x1, y, 0.42, k, seed=seed)
    ya, yb = sorted((y + k * 0.05, y + k * 0.7))
    H.bench(s, x0, x1, ya, yb)


def brazier(s, x, y):
    H.box(s, x - 1.0, x + 1.0, y - 0.5, y + 0.5, 0.35, 0.8, 'bronze', 'fkblr')
    H.flat(s, x - 1.0, x + 1.0, y - 0.5, y + 0.5, 0.74, 'lampGlow')
    for dx in (-0.9, 0.9):
        for dy in (-0.4, 0.4):
            H.box(s, x + dx - 0.07, x + dx + 0.07, y + dy - 0.07, y + dy + 0.07, 0.05, 0.36, 'bronze_dark', 'fklr')
    TH.LAMPS.append((x, y, 0.8, 3.0))


def table(s, x0, x1, y0, y1):
    """The keeper's table with a pot for the coins."""
    H.box(s, x0, x1, y0, y1, 0.86, 0.95, 'timber', 'fktblr')
    for x in (x0 + 0.1, x1 - 0.25):
        H.box(s, x, x + 0.15, y0 + 0.1, y1 - 0.1, 0.05, 0.87, 'timber', 'fklr')
    H.box(s, x0 + 0.25, x0 + 0.55, y0 + 0.2, y0 + 0.5, 0.95, 1.15, 'bronze', 'fktlr')


def plaster(s, r, z, sides, z0=1.0):
    """Plaster over the bare brick of a room, on the sides named: n +Y, k -Y, l -X, r +X. The band at its foot (dado) covers its edge."""
    x0, x1, y0, y1 = r
    e = 0.03
    if 'n' in sides: s.add([(x0, y1 - e, z0), (x1, y1 - e, z0), (x1, y1 - e, z), (x0, y1 - e, z)], (0, -1, 0), 'stucco_white')
    if 'k' in sides: s.add([(x0, y0 + e, z0), (x1, y0 + e, z0), (x1, y0 + e, z), (x0, y0 + e, z)], (0, 1, 0), 'stucco_white')
    if 'l' in sides: s.add([(x0 + e, y0, z0), (x0 + e, y1, z0), (x0 + e, y1, z), (x0 + e, y0, z)], (1, 0, 0), 'stucco_white')
    if 'r' in sides: s.add([(x1 - e, y0, z0), (x1 - e, y1, z0), (x1 - e, y1, z), (x1 - e, y0, z)], (-1, 0, 0), 'stucco_white')


def inside(s):
    for r, z, sides in ((R_DRESS, 6.4, 'kl'), (R_WARM, 6.4, 'k'), (R_HOT, 8.6, 'k'), (R_HERS, 6.2, 'l'), (R_WDRESS, 6.4, 'l'), (R_WCOLD, 6.4, 'l'), (R_WHOT, 8.2, 'kl')):
        plaster(s, r, z, sides)
    plaster(s, R_HOT, 8.6, 'n', 7.25); plaster(s, R_WHOT, 8.2, 'n', 7.25)
    for a, b in ((-27.2, -26.2), (-23.9, -22.6), (-20.3, -15.9)):              # and between the doors of the way in
        plaster(s, (a, b, 19.2, YS), 6.2, 'n')
    # --- the way in: the keeper's table and a bench for those who wait
    TH.floor(s, *R_WAY, 'mosaic', 'marble', RED, 2.4)
    TH.dado(s, R_WAY, 1.5, RED, n=[(-26.2, -23.9), (-22.6, -20.3)], r=[(20.0, 23.4)])
    table(s, -19.6, -18.0, 20.3, 21.0)
    H.bench(s, -26.8, -21.6, 19.25, 19.9)
    TH.lamp(s, -16.6, 19.8); TH.lamp(s, -26.7, 22.4)
    # --- the exercise court: benches in the shade of the walks
    for x0, x1 in ((-12.6, -7.0), (1.0, 7.0), (13.0, 19.0)):
        H.bench(s, x0, x1, YS - 0.7, YS - 0.05)
    for y0, y1 in ((8.0, 13.0), (14.6, 19.0)):
        H.bench(s, XI - 0.7, XI - 0.05, y0, y1)
    for y0, y1 in ((-9.4, -4.0), (-1.0, 4.4), (11.6, 17.0)):
        H.bench(s, XW + 0.05, XW + 0.7, y0, y1)
    # --- changing room
    TH.floor(s, *R_DRESS, 'mosaic', 'marble', 'marble_cipollino')
    TH.dado(s, R_DRESS, 1.1, RED, n=[(-10.2, -7.8)], r=[D_MID])
    shelves(s, -14.6, -4.0, -YI, 1, 1461)
    shelves(s, -14.7, -10.9, -13.9, -1, 1462)
    shelves(s, -7.2, -3.9, -13.9, -1, 1463)
    H.bench(s, -11.4, -6.6, -23.6, -22.8)
    TH.lamp(s, -14.4, -20.4); TH.lamp(s, -4.1, -26.8); TH.lamp(s, -4.1, -16.4)
    # --- warm room: a brazier between benches, tables for the oil and the rubbing
    TH.floor(s, *R_WARM, 'mosaic', 'terracotta', 'marble')
    TH.dado(s, R_WARM, 2.0, RED, n=[(1.8, 4.2)], r=[D_MID], l=[D_MID])
    brazier(s, 3.0, -25.8)
    H.bench(s, -2.0, 1.6, -YI + 0.05, -YI + 0.7); H.bench(s, 4.2, 8.0, -YI + 0.05, -YI + 0.7)
    H.bench(s, -2.3, 1.2, -14.6, -13.95)
    for x in (5.7, 7.5):
        H.box(s, x - 0.42, x + 0.42, -17.6, -15.5, 0.68, 0.8, 'marble', 'fktblr')
        for y in (-17.3, -16.0):
            H.box(s, x - 0.34, x + 0.34, y, y + 0.2, 0.05, 0.69, 'travertine', 'fklr')
    H.box(s, 5.0, 8.3, -14.4, -13.95, 1.3, 1.36, 'timber', 'ktblr')
    for i in range(6):
        H.jar(s, 5.35 + 0.52 * i, -14.18, 1.36, 0.3 + 0.05 * (i % 3), ('terracotta', 'bronze', RED)[i % 3])
    TH.lamp(s, -2.1, -22.6); TH.lamp(s, 8.1, -23.0); TH.lamp(s, 4.7, -14.6)
    # --- hot room: the pool across the north end, a basin
    TH.floor(s, *R_HOT, 'marble', 'marble_giallo', RED, 3.0)
    TH.dado(s, R_HOT, 2.6, 'marble_giallo', l=[D_MID])
    H.plunge(s, 22.0, 26.95, -YI + 0.05, -13.95, 'l')
    H.basin(s, 17.6, -25.4, 1.4, 'marble', 1.0)
    H.bench(s, 11.4, 20.0, -YI + 0.05, -YI + 0.7); H.bench(s, 11.4, 19.6, -14.6, -13.95)
    TH.statue(s, 10.5, -28.9, 315, 1.0, 1.9, 0.45)
    TH.lamp(s, 10.1, -14.6); TH.lamp(s, 21.0, -14.6); TH.lamp(s, 21.0, -29.4)
    TH.STEAM.extend([(24.6, y, 0.6, 1.3) for y in (-27.0, -22.0, -17.0)] + [(17.6, -25.4, 1.1, 0.8)])
    TH.air(1, R_HOT, 13.4, 1.0); TH.air(1, R_WARM, 7.2, 0.3)
    # --- cold hall: two pools, a basin in the middle
    TH.floor(s, *R_COLD, 'marble', 'marble_cipollino', 'marble_giallo', 3.4)
    TH.dado(s, R_COLD, 2.4, 'marble_cipollino', n=[(0.0, 3.4), (6.4, 11.6), (14.6, 18.0)], k=[(1.8, 4.2)], r=[(-7.4, -4.6)])
    H.plunge(s, 14.6, 20.95, -12.95, -8.2, 'lf')
    H.plunge(s, -2.95, 0.3, -7.6, 0.5, 'rfk')
    H.basin(s, 9.0, -5.4, 1.5, 'marble', 1.05)
    TH.statue(s, 9.0, -12.2, 0, 1.1, 2.1)
    H.bench(s, 5.5, 8.0, -12.95, -12.3); H.bench(s, 10.0, 12.6, -12.95, -12.3)
    H.bench(s, 18.4, 20.9, 1.4, 2.05)
    TH.lamp(s, 5.6, 1.5); TH.lamp(s, 12.4, 1.5); TH.lamp(s, -0.4, -12.4); TH.lamp(s, 13.6, -10.4)
    # --- the women's baths along the south side: their own way in, changing room, cold pool and hot room
    TH.floor(s, *R_HERS, 'terracotta', 'marble')
    TH.dado(s, R_HERS, 1.5, 'painted_blue', n=[(-31.2, -29.4)], k=[(-31.2, -29.4)])
    table(s, -29.1, -27.9, 20.2, 20.8)
    TH.lamp(s, -28.0, 23.2)
    TH.floor(s, *R_WDRESS, 'mosaic', 'marble', 'marble_cipollino')
    TH.dado(s, R_WDRESS, 1.2, 'painted_blue', n=[(-31.2, -29.4)], k=[D_W], r=[(7.4, 9.0)])
    shelves(s, -28.4, -17.0, 18.4, -1, 1464)
    shelves(s, -31.6, -26.2, 4.45, 1, 1465)
    H.bench(s, -22.2, -16.6, 4.5, 5.15)
    H.bench(s, -26.6, -21.6, 11.0, 11.8)
    TH.lamp(s, -31.5, 12.2); TH.lamp(s, -16.5, 16.6); TH.lamp(s, -16.5, 6.2)
    TH.floor(s, *R_WCOLD, 'marble', 'marble_cipollino', 'terracotta')
    TH.dado(s, R_WCOLD, 1.8, 'marble_cipollino', n=[D_W], k=[D_W])
    H.plunge(s, -XI + 0.05, -28.0, -8.4, -0.6, 'rfk')
    brazier(s, -19.6, -4.4)
    H.bench(s, -16.6, -15.95, -11.4, 2.4); H.bench(s, -22.4, -17.4, 2.85, 3.5); H.bench(s, -22.4, -17.4, -12.5, -11.85)
    TH.lamp(s, -31.5, 2.9); TH.lamp(s, -26.0, -12.0); TH.lamp(s, -26.0, 3.0)
    TH.floor(s, *R_WHOT, 'marble', 'marble_giallo', RED, 3.0)
    TH.dado(s, R_WHOT, 2.2, 'marble_giallo', n=[D_W])
    H.plunge(s, -XI + 0.05, -27.4, -YI + 0.05, -13.5, 'r')
    H.basin(s, -19.8, -21.4, 1.1, 'marble', 1.0)
    H.bench(s, -26.0, -17.6, -YI + 0.05, -YI + 0.7); H.bench(s, -16.6, -15.95, -28.6, -16.0); H.bench(s, -22.4, -17.4, -14.15, -13.5)
    TH.lamp(s, -16.5, -14.4); TH.lamp(s, -26.2, -14.2); TH.lamp(s, -16.5, -29.5)
    TH.STEAM.extend([(-29.6, y, 0.6, 1.2) for y in (-26.5, -21.8, -17.0)] + [(-19.8, -21.4, 1.1, 0.7)])
    TH.air(1, R_WHOT, 12.4, 1.0)


def people():
    """Way points, ways and places for world/bathers.js, as in the Baths of Titus. `ladies`: the nodes of the women's baths, where
    only women go; men bathe in the rest, at the same hours. A pool whose node begins with F or N is cold (world/bathtalk.js)."""
    f = 0.12
    N = dict(G0=(-21.4, 32.4, -0.52), G1=(-21.4, 30.6), P=(-21.4, 21.8), Pd=(-15.4, 21.8), K0=(-12.9, 21.9), Kb=(-8.6, 21.9), K1=(0.3, 21.9), K2=(13.6, 21.9), K3=(27.0, 21.9), Q1=(25.8, 24.3), Q2=(25.8, 30.6), Q0=(25.8, 32.4, 0.0),
             K4=(30.7, 21.0), K5=(30.7, 6.1), A1=(-12.9, 8.2), A2=(-12.9, -10.85), D0=(-9.0, -10.85), Ar=(-6.8, -2.0), As=(-6.8, 8.0), Pm=(0.3, 12.0), C1=(0.3, 18.0), C3=(1.7, 5.0), C4=(9.0, 4.8), C5=(16.3, 5.0), C6=(25.9, 6.1), C7=(24.0, 12.0),
             D1=(-9.0, -15.4), Dm=(-9.0, -20.2), De=(-5.0, -20.5), Dq=(-5.0, -25.6), Ds=(-9.0, -26.8),
             T0=(-1.4, -20.5), T=(3.0, -20.5), Tn=(3.0, -16.0), Ts=(-0.4, -27.4), Tt=(6.4, -27.4), Tm=(6.6, -19.0),
             H0=(10.9, -20.5), H=(15.0, -20.5), Hs=(13.4, -27.4), Hn=(15.0, -16.2), Hp=(20.6, -20.5),
             F0=(3.0, -11.2), F=(3.2, -4.6), Fn=(1.8, 1.35), Fm=(4.0, -0.5), Fc=(9.0, 0.3), Fe=(16.3, 0.3), Fp=(16.4, -6.4), Fx=(20.3, -6.0), Fs=(9.0, -10.0), N0=(22.6, -6.0), N1=(23.0, -0.2), N2=(25.9, 1.0),
             V0=(-30.3, 32.4, -0.7), V1=(-30.3, 30.6), V2=(-30.3, 21.4), V3=(-30.3, 14.6), V=(-24.2, 14.3), Vw=(-29.4, 8.0), Vk=(-24.2, 7.4), Ve=(-18.0, 8.2), Vn=(-19.0, 13.6),
             X0=(-24.2, 0.8), Fw=(-26.2, -4.5), X2=(-24.2, -10.4), Xe=(-20.6, -8.6), Xn=(-20.0, 0.4), Y0=(-24.2, -16.2), Y=(-24.2, -21.6), Ys=(-21.6, -27.2), Ye=(-18.0, -17.4))
    ways = '''G0 G1 P Pd K0 Kb K1 K2 K3 Q1 Q2 Q0|K3 K4 K5 C6|K0 A1 A2 D0 D1 Dm De T0 T H0 H Hp|D0 Ar As Pm|K1 C1 Pm C3 C4 C5 C6 C7 Pm|C7 K3|As C3|De Dq Ds|T Tn F0 F Fm Fn C3|T0 Ts|T Tt|T Tm|H Hs|H Hn
              F0 Fs|Fm Fc C4|Fc Fe C5|Fe Fp Fx N0 N1 N2 C6|V0 V1 V2 V3 V Vn Ve A1|V3 Vw Vk X0 X2 Y0 Y Ys|Vk Ve|X0 Fw X2 Xe|X0 Xn|Y0 Ye'''
    L = [[a, b] for w in ways.replace('\n', '|').split('|') for k in [w.split()] for a, b in zip(k, k[1:])]
    S = []

    def spot(k, at, x, y, deg, wet, z=f, via=None, c=0):
        S.append(dict(k=k, n=at, p=[round(x, 2), round(y, 2), z], h=deg % 360, w=wet, **({'via': [*via, 0.58]} if via else {}), **({'c': 1} if c else {})))
    # --- men, and whoever comes in their clothes
    for x in (-13.4, -11.4, -7.0, -5.0):
        spot('sit', 'Ds', x, -29.7, 0, 1, c=1)
    for x in (-13.6, -11.8):
        spot('sit', 'D1', x, -14.3, 180, 1, c=1)
    spot('sit', 'D1', -5.4, -14.3, 180, 1, c=1); spot('sit', 'Dm', -10.4, -22.95, 0, 1, c=1); spot('sit', 'Dm', -7.8, -22.95, 0, 1, c=1); spot('stand', 'Dm', -11.6, -18.6, 60, 1, c=1)
    for x, k in ((-1.2, 'Ts'), (0.8, 'Ts'), (5.2, 'Tt'), (7.2, 'Tt')):
        spot('sit', k, x, -29.7, 0, 1)
    spot('sit', 'Tn', -1.6, -14.3, 180, 1); spot('sit', 'Tn', 0.4, -14.3, 180, 1)
    for x in (5.7, 7.5):
        spot('lie', 'Tm', x, -16.6, 0, 1, 0.8)
    for y in (-28.0, -25.8, -22.6, -18.4, -16.2):
        spot('pool', 'Hp', 24.4, y, 270, 1, -0.52, (22.25, max(-24.0, min(-18.0, y))))
    for x in (12.4, 14.6, 18.6):
        spot('sit', 'Hs', x, -29.7, 0, 1)
    for x in (12.6, 14.8, 18.4):
        spot('sit', 'Hn', x, -14.3, 180, 1)
    spot('stand', 'Hs', 15.7, -25.6, 90, 1); spot('stand', 'H', 17.2, -23.4, 180, 1)
    for x, y in ((16.6, -10.8), (18.8, -10.0), (19.6, -11.8)):
        spot('pool', 'Fp', x, y, 340, 1, -0.52, (17.4, -8.45))
    spot('pool', 'F', -1.8, -5.6, 90, 1, -0.52, (0.05, -4.0)); spot('pool', 'F', -1.9, -1.6, 110, 1, -0.52, (0.05, -3.0))
    for x in (6.2, 7.4, 10.8, 12.0):
        spot('sit', 'Fs', x, -12.6, 0, 1)
    spot('stand', 'Fc', 8.2, -2.9, 190, 1); spot('stand', 'Fc', 10.0, -2.9, 200, 1); spot('stand', 'Fe', 14.2, -1.6, 250, 1); spot('sit', 'Fe', 19.6, 1.7, 180, 1)
    for x, y in ((26.4, -3.4), (28.4, -5.2), (26.2, -8.4), (28.6, -9.8)):                    # the pool under the sky
        spot('pool', 'N1', x, y, 0 if y < -6 else 200, 1, -0.52, (26.0, -1.25))
    spot('stand', 'N2', 28.6, 0.9, 260, 1)
    for x, y, d in ((3.6, 13.4, 90), (4.7, 13.4, 270), (12.0, 15.6, 200), (20.6, 9.2, 300), (13.0, 8.4, 20)):   # on the sand
        spot('stand', 'Pm' if x < 13 else 'C7', x, y, d, 1, 0.06)
    spot('stand', 'As', -5.2, 10.6, 120, 1, 0.06); spot('run', 'Pm', -8.4, 8.0, 0, 1, 0.06); spot('run', 'C7', 26.8, 10.0, 0, 1, 0.06)
    for x, k in ((-11.6, 'K0'), (-8.4, 'K0'), (2.4, 'K1'), (5.4, 'K1'), (14.4, 'K2'), (17.6, 'K2')):
        spot('sit', k, x, YS - 0.4, 180, 0)
    spot('sit', 'K5', 31.7, 9.6, 270, 0); spot('sit', 'K4', 31.7, 16.6, 270, 0); spot('sit', 'K5', 31.7, 11.6, 270, 1)
    spot('sit', 'A2', -14.6, -7.6, 90, 0); spot('sit', 'A2', -14.6, -5.4, 90, 0); spot('sit', 'A1', -14.6, 1.8, 90, 1); spot('sit', 'A1', -14.6, 13.4, 90, 0)
    spot('stand', 'K2', 10.6, 21.4, 80, 0); spot('stand', 'K2', 11.7, 21.6, 260, 0)
    # before the two keepers' tables, and before the one who talks by Sura's statue
    spot('stand', 'P', -18.8, 21.9, 180, 0); spot('stand', 'V2', -28.6, 21.7, 180, 0); spot('stand', 'Kb', -7.6, 19.7, 215, 0)
    spot('sit', 'P', -25.4, 19.6, 0, 0); spot('sit', 'P', -23.2, 19.6, 0, 0)
    # --- women, in their own baths
    for x in (-27.0, -24.6, -21.8, -18.6):
        spot('sit', 'Vn' if x > -23 else 'V', x, 18.0, 180, 1, c=1)
    for x in (-30.4, -27.8):
        spot('sit', 'Vw', x, 4.85, 0, 1, c=1)
    spot('sit', 'V', -25.4, 11.6, 0, 1, c=1); spot('sit', 'V', -22.8, 11.6, 0, 1, c=1); spot('sit', 'Ve', -18.6, 4.85, 0, 0); spot('sit', 'Ve', -20.8, 4.85, 0, 0)
    for y in (-6.6, -4.4, -2.4):
        spot('pool', 'Fw', -30.2, y, 90, 1, -0.52, (-28.25, max(-5.4, min(-3.6, y))))
    for y in (-10.0, -7.2, 1.2):
        spot('sit', 'Xe' if y < 0 else 'Xn', -16.3, y, 270, 1)
    spot('sit', 'Xn', -21.2, 3.15, 180, 1); spot('sit', 'Xn', -18.8, 3.15, 180, 1); spot('sit', 'Xe', -21.4, -12.15, 0, 1); spot('sit', 'Xe', -18.6, -12.15, 0, 1)
    for y in (-27.0, -23.4, -20.6, -16.4):
        spot('pool', 'Y', -29.8, y, 90, 1, -0.52, (-27.65, max(-23.6, min(-19.6, y))))
    for x in (-25.0, -22.6, -19.4):
        spot('sit', 'Ys', x, -29.7, 0, 1)
    spot('sit', 'Ye', -16.3, -17.6, 270, 1); spot('sit', 'Ye', -16.3, -19.6, 270, 1); spot('sit', 'Ye', -20.4, -13.85, 180, 1); spot('stand', 'Y', -21.6, -21.2, 95, 1)
    return dict(doors=['G0', 'Q0', 'V0'], bare=[k for k in N if k[0] in 'FTHNXY'], ladies=[k for k in N if k[0] in 'VXY' or k == 'Fw'],
                nodes={k: [p[0], p[1], p[2] if len(p) > 2 else f] for k, p in N.items()}, links=L, spots=S,
                track=[[-8.4, 5.6], [26.8, 5.6], [26.8, 18.0], [-4.4, 18.0], [-8.4, 14.6]], one=1, bathers=26, women=16, clothed=12)


# ---------------------------------------------------------------- export
def part(make, boxes=None):
    """Runs `make` on a Sink of the monuments and hands the faces to the one that is exported; room boxes go to `boxes`."""
    def run(out):
        s = make()
        marked = cella.split_rooms(s)
        if boxes is not None and marked:
            boxes.append(marked)
        out.V, out.F, out.M = s.V, s.F, s.M
    return run


def main():
    TH.PALETTE.update(tile=0xb06a48, marble_giallo=0xd9b66a)
    marked = []

    def boxes(out):
        rooms(out)
        r, n = marked[0], len(out.V)
        out.V.extend(r.V)
        out.F.extend(tuple(i + n for i in f) for f in r.F)
        out.M.extend('travertine' for _ in r.F)
    near = lambda P: [[round(v, 2) for v in p] for p in P]
    TH.build(NAME, dict(_L0=part(build_L0, marked), _L1=part(build_L1), _inside=inside, _rooms=boxes), lambda: (near(TH.LAMPS), near(TH.STEAM), people()))


if __name__ == '__main__':
    main()
