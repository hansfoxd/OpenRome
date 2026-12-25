"""lm-0034 Ara Pacis Augustae: the Altar of Augustan Peace in the northern Campus Martius, a rectangular marble
enclosure of 11.65 by 10.55 m on a stepped platform with two doors (the main one on the west), and the sacrificial altar on
its own steps inside, as in AD 210. The marble is carved all over: acanthus below, processions and
myths above, planks and garlands inside.

    blender --background --factory-startup --python models/lm-0034_ara_pacis_augustae_build.py

Builds lm-0034_ara_pacis_augustae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the enclosure on the ground (Z = 0). +Y is the front (the main door and stair, on the west side);
+X is to the right of the front, which is north.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_ornament as O
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0034_ara_pacis_augustae'
WX, WY = 11.65 / 2, 10.55 / 2    # outer half sides of the enclosure (Wikipedia): the long ones are the doored walls
TW = 0.8                         # wall thickness (est)
Z_PL = 1.5                       # platform top (est)
Z_W = Z_PL + 3.7                 # wall top (est)
DOOR = 1.8                       # half width of a doorway (3.6 m, est)
STEPS, RISE, TREAD = 5, 0.3, 0.45
VINE, BAND, SCENE = Z_PL + 0.32, Z_PL + 1.72, Z_PL + 1.98   # feet of the acanthus, of the meander and of the figures
EAVES = Z_W - 0.42                # foot of the cornice


def stair(s, sy, width):
    """A stair of STEPS steps going down from the platform edge on side sy (+1 front, -1 back)."""
    y_edge = sy * (WY + 1.2)
    for k in range(1, STEPS + 1):
        w = width + 0.011 * k
        d = TREAD * (STEPS + 1 - k)
        ya, yb = (y_edge - 0.3 * sy, y_edge + sy * d)
        s.step(-w, w, min(ya, yb) + 0.01 * k, max(ya, yb), 0.0, RISE * k, 'travertine')
    ys = y_edge + sy * (TREAD * STEPS)
    s.gbox(-width - 0.4, width + 0.4, min(y_edge, ys), max(y_edge, ys), -1.5, 0.0, 'travertine')   # footing under the stair


def outside(t, d, x0, x1, scrolls):
    """What every stretch of the outer face has, from x0 to x1 with its face at y = d: plinth, pilasters, acanthus, meander, a blue ground."""
    b = lambda a, c, e, z0, z1, m='marble': R.box(t, a, c, d - 0.1, d + e, z0, z1, m)
    b(x0 - 0.06, x1 + 0.06, 0.1, Z_PL - 0.05, VINE - 0.08)
    b(x0 + 0.3, x1 - 0.3, 0.05, BAND, SCENE - 0.04)
    b(x0 + 0.3, x1 - 0.3, 0.02, SCENE - 0.05, EAVES + 0.02, 'painted_blue')
    b(x0 - 0.08, x1 + 0.08, 0.16, EAVES, Z_W - 0.2)
    b(x0 - 0.14, x1 + 0.14, 0.26, Z_W - 0.22, Z_W)
    for x in (x0 + 0.17, x1 - 0.17):                                                                   # pilasters with vines of their own
        b(x - 0.17, x + 0.17, 0.09, VINE - 0.1, EAVES + 0.03)
        b(x - 0.22, x + 0.22, 0.13, EAVES - 0.3, EAVES + 0.01)
        for i in range(6):
            z = VINE + 0.12 + 0.44 * i
            O.limb(t, (x, d + 0.08, z), (x + 0.07 * (-1) ** i, d + 0.12, z + 0.3), 0.05, 0.02, 'painted_green', 4)
    n = round((x1 - x0 - 0.6) / 0.36)                                                                 # meander: hooks in gilding on the band
    w = (x1 - x0 - 0.6) / n
    for i in range(n):
        x = x0 + 0.3 + w * i
        P = lambda a, c, z0, z1: t.poly([(x + a * w, d + 0.056, BAND + z0), (x + c * w, d + 0.056, BAND + z0), (x + c * w, d + 0.056, BAND + z1), (x + a * w, d + 0.056, BAND + z1)], (0, 1, 0), 'bronze_gilt')
        P(0.0, 0.14, 0.03, 0.19)
        P(0.14, 0.72, 0.15, 0.19)
        P(0.58, 0.72, 0.07, 0.15)
        P(0.3, 0.58, 0.07, 0.11)
        P(0.14, 1.0, 0.0, 0.03)
    a, w = x0 + 0.36, (x1 - x0 - 0.72) / scrolls                                                       # acanthus: two rows of tendrils that turn against each other
    r = min(w * 0.5, 0.36)
    for i in range(scrolls):
        x = a + w * (i + 0.5)
        turn = 1 if x > (x0 + x1) / 2 else -1
        O.scroll(t, x, VINE + 0.36, r, 'painted_green', turn, d, 0.06, 'bronze_gilt')
        O.scroll(t, x + (0.12 * turn), VINE + 1.04, r * 0.94, 'painted_green', -turn, d, 0.06, 'painted_red' if i % 2 else 'bronze_gilt')
    x = (x0 + x1) / 2                                                                                 # the plant they grow from
    for i in range(5):
        c = math.pi * (0.14 + 0.18 * i)
        O.limb(t, (x, d, VINE - 0.02), (x + 0.42 * math.cos(c), d + 0.05, VINE + 0.42 * math.sin(c)), 0.09, 0.03, 'painted_green', 4)
    O.limb(t, (x, d, VINE), (x, d + 0.03, BAND - 0.02), 0.035, 0.025, 'painted_green', 4)


def procession(t, d, turn, court):
    """One long relief: priests, senators and, on the south side, the house of Augustus, with their children, on their way to the altar."""
    q = Turned(t, 0, d)
    n, w = 15, 2 * WY - 1.0
    for i in range(n):
        x = -w / 2 + w * (i + 0.5) / n
        lead = i if turn < 0 else n - 1 - i                                                           # 0 for who walks in front
        kind = 'dress' if court and lead in (6, 8, 11) or not court and lead in (9, 12) else 'toga'
        R.person(q, x, SCENE, (1.12, 1.16, 1.09)[i * 2 % 3], 'marble', kind, turn=turn if lead % 5 != 3 else -turn, y=0.05)
        if lead in ((7, 9, 12) if court else (10, 13)):
            O.fighter(q, x + w / n / 2, SCENE, 0.62, 'marble', turn, 'robe', y=0.12, n=5)
        elif i % 2:                                                                                  # the heads of a second row
            O.limb(q, (x + w / n / 2, 0.0, SCENE + 0.6), (x + w / n / 2, 0.02, SCENE + 0.95), 0.13, 0.1, 'marble', 5)
            O.limb(q, (x + w / n / 2, 0.02, SCENE + 0.92), (x + w / n / 2, 0.03, SCENE + 1.1), 0.06, 0.06, 'marble', 4)


def myth(t, x, which):
    """The four panels beside the doors: Aeneas at his altar, Mars at the fig tree with the twins, Mother Earth, Roma on her arms."""
    q = Turned(t, x, WY)
    z = SCENE
    if which == 'aeneas':
        R.box(q, -0.2, 0.3, -0.03, 0.16, z, z + 0.42, 'marble')
        R.person(q, 0.62, z, 1.16, 'marble', 'dress', turn=-1)
        R.person(q, 1.15, z, 1.12, 'marble', 'toga', turn=-1)
        for a, h in ((-0.42, 0.9), (-1.32, 0.95)):
            O.fighter(q, a, z, h, 'marble', 1, 'pray', y=0.06, n=5)
        O.limb(q, (-1.12, 0.08, z + 0.28), (-0.62, 0.08, z + 0.27), 0.13, 0.14, 'marble', 6)               # the sow
        O.limb(q, (-0.64, 0.08, z + 0.27), (-0.46, 0.08, z + 0.2), 0.09, 0.04, 'marble', 5)
        for a in (-1.05, -0.72):
            O.limb(q, (a, 0.08, z), (a, 0.08, z + 0.2), 0.03, 0.05, 'marble', 4)
    elif which == 'mars':
        O.tree(O.Lift(q, z), 0.05, 1.15, 'painted_green', 0.09)
        R.person(q, -0.95, z, 1.16, 'marble', 'soldier', turn=1)
        R.person(q, 0.95, z, 1.1, 'marble', 'toga', turn=-1)
        O.limb(q, (-0.3, 0.1, z + 0.26), (0.28, 0.1, z + 0.28), 0.1, 0.12, 'marble', 6)                    # the wolf over the twins
        O.limb(q, (-0.3, 0.1, z + 0.3), (-0.46, 0.12, z + 0.22), 0.09, 0.05, 'marble', 5)
        for a in (-0.24, 0.24):
            O.limb(q, (a, 0.1, z), (a, 0.1, z + 0.22), 0.03, 0.05, 'marble', 4)
        for a in (-0.08, 0.1):
            O.limb(q, (a, 0.14, z), (a, 0.14, z + 0.16), 0.05, 0.035, 'marble', 5)
    elif which == 'earth':
        O.seated(q, 0.0, z, 1.12, 'marble', 1)
        for a in (-0.18, 0.28):
            O.fighter(q, a, z + 0.5, 0.42, 'marble', 1 if a < 0 else -1, 'robe', y=0.2, n=5)
        for e in (-1, 1):                                                                             # the winds of land and sea, their cloaks blown up
            O.seated(q, e * 1.05, z + 0.08, 0.92, 'marble', -e)
            O.garland(q, e * 1.05 - 0.36, e * 1.05 + 0.36, z + 0.95, -0.2, 0.05, 'painted_red', y=0.04, n=5)
        O.limb(q, (-0.35, 0.12, z + 0.1), (0.05, 0.14, z + 0.1), 0.1, 0.1, 'marble', 5)                      # an ox at her feet
        O.limb(q, (0.05, 0.14, z + 0.12), (0.2, 0.16, z + 0.2), 0.08, 0.05, 'marble', 5)
    else:
        O.seated(q, 0.1, z + 0.1, 1.05, 'marble', -1, seat='bronze_gilt', helmet=True)
        for a, b in ((-0.12, 0.18), (0.42, 0.16)):
            R.shield(q, a, z + b, 0.42, 0.42, 'bronze_gilt', 'marble', y=0.12)
        O.limb(q, (-0.5, 0.16, z), (-0.42, 0.16, z + 1.15), 0.018, 0.018, 'bronze_gilt', 4)
        for e in (-1, 1):
            R.person(q, 1.12 * e, z, 1.1, 'marble', 'genius', turn=-e)


def inside(t, d, x0, x1, swags):
    """The inner face: planks, as of the wooden fence that stood here first, and garlands between the skulls of oxen."""
    n = max(3, round((x1 - x0) / 0.42))
    w = (x1 - x0) / n
    for i in range(n):
        R.box(t, x0 + w * i + 0.03, x0 + w * (i + 1) - 0.03, d - 0.05, d + 0.035, Z_PL + 0.12, BAND - 0.05, 'marble')
    R.box(t, x0, x1, d - 0.05, d + 0.06, BAND, BAND + 0.16, 'marble')
    w = (x1 - x0) / swags
    for i in range(swags):
        a = x0 + w * i
        O.garland(t, a + 0.18, a + w - 0.18, Z_W - 0.75, 0.42, 0.16, 'painted_green', y=d + 0.05, n=6)
        R.shield(Turned(t, 0, d), a + w / 2, Z_W - 0.78, 0.34, 0.34, 'bronze_gilt', 'bronze_gilt')
    for i in range(swags + 1):
        O.ox_skull(t, min(max(x0 + w * i, x0 + 0.24), x1 - 0.24), Z_W - 0.62, 0.42, 'marble', 'painted_red', y=d + 0.02)


def enclosure(s):
    s.gbox(-WX - 1.5, WX + 1.5, -WY - 1.2, WY + 1.2, -1.5, 0.0, 'travertine')                          # footing, top at the ground
    s.step(-WX - 1.3, WX + 1.3, -WY - 1.0, WY + 1.0, -0.1, Z_PL, 'travertine')                         # platform
    for sy in (1, -1):                                                                                # front and back, a doorway in each
        y0, y1 = sorted((sy * (WY - TW), sy * WY))
        t = Turned(s, 0, 0, 0 if sy > 0 else 180)
        back = Turned(s, 0, 0, 180 if sy > 0 else 0)
        for sx in (-1, 1):
            a, b = sorted((sx * DOOR, sx * WX))
            s.box(a, b, y0, y1, Z_PL - 0.1, Z_W - 0.03, 'marble')
            outside(t, WY, a, b, 4)
            myth(t, (a + b) / 2, {(1, -1): 'mars', (1, 1): 'aeneas', (-1, -1): 'earth', (-1, 1): 'roma'}[(sy, sx)])
            a, b = sorted((sx * (DOOR + 0.02), sx * (WX - TW)))
            inside(back, TW - WY, a, b, 1)
        s.gbox(-DOOR - 0.1, DOOR + 0.1, y0 - 0.05, y1 + 0.05, Z_PL - 0.1, Z_PL + 0.1, 'travertine')    # threshold
    for sx in (1, -1):                                                                                # north and south
        x0, x1 = sorted((sx * (WX - TW), sx * (WX - 0.01)))
        s.box(x0, x1, -WY + TW - 0.1, WY - TW + 0.1, Z_PL - 0.12, Z_W - 0.04, 'marble')
        t = Turned(s, 0, 0, -90 * sx)
        outside(t, WX, -WY, WY, 14)
        procession(t, WX, -sx, sx < 0)
        inside(Turned(s, 0, 0, 90 * sx), TW - WX, -WY + TW, WY - TW, 3)
    stair(s, 1, DOOR + 0.6)
    stair(s, -1, DOOR + 0.2)
    # the altar: three steps, the block with a crowning moulding, a volute at each end and the yearly sacrifice in small figures
    for k, (hx, hy) in enumerate(((3.3, 3.6), (3.0, 3.3), (2.7, 3.0))):
        s.step(-hx, hx, -hy, hy, Z_PL - 0.1, Z_PL + 0.3 * (k + 1), 'travertine')
    z = Z_PL + 0.8
    s.box(-2.3, 2.3, -1.8, 1.8, z, z + 0.24, 'marble')
    s.box(-2.15, 2.15, -1.65, 1.65, z + 0.2, z + 1.5, 'marble')
    s.box(-2.3, 2.3, -1.8, 1.8, z + 1.44, z + 1.62, 'marble')
    s.box(-2.42, 2.42, -1.92, 1.92, z + 1.6, z + 1.8, 'marble')
    for sx in (-1, 1):
        s.box(sx * 2.25 - 0.17, sx * 2.25 + 0.17, -1.6, 1.6, z + 1.78, z + 2.12, 'marble')
        for sy in (-1, 1):                                                                            # the scrolls of the ends, over winged lions
            O.limb(s, (sx * 2.25 - 0.2, sy * 1.56, z + 2.04), (sx * 2.25 + 0.2, sy * 1.56, z + 2.04), 0.27, 0.27, 'marble', 12)
            O.limb(s, (sx * 2.25 - 0.23, sy * 1.56, z + 2.04), (sx * 2.25 + 0.23, sy * 1.56, z + 2.04), 0.09, 0.09, 'bronze_gilt', 8)
    for deg in (0, 180):
        q = Turned(s, 0, 0, deg)
        R.box(q, -2.05, 2.05, 1.6, 1.67, z + 0.92, z + 1.42, 'painted_blue')
        q = Turned(q, 0, 1.67)
        for i in range(12):
            x = -1.85 + 0.335 * i
            if i % 4 == 2:                                                                             # an ox led to the altar
                O.limb(q, (x - 0.15, 0.03, z + 1.18), (x + 0.12, 0.03, z + 1.18), 0.085, 0.09, 'marble', 5)
                O.limb(q, (x + 0.1, 0.03, z + 1.2), (x + 0.2, 0.04, z + 1.27), 0.06, 0.035, 'marble', 4)
                for a in (-0.12, 0.09):
                    O.limb(q, (x + a, 0.03, z + 0.93), (x + a, 0.03, z + 1.12), 0.02, 0.035, 'marble', 4)
            else:
                O.fighter(q, x, z + 0.93, 0.45, 'marble', 1, 'robe', n=4)


def build_L0():
    s = Sink()
    enclosure(s)
    return s


def build_L1():
    s = Sink()
    s.gbox(-WX - 1.5, WX + 1.5, -WY - 1.2, WY + 1.2, -1.5, 0.0, 'travertine')
    s.gbox(-WX - 1.3, WX + 1.3, -WY - 1.0, WY + 1.0, -0.1, Z_PL, 'travertine')
    for sy in (1, -1):
        s.gbox(-WX, WX, sy * WY - TW / 2, sy * WY + TW / 2, Z_PL - 0.1, Z_W, 'marble')
    for sx in (1, -1):
        s.gbox(sx * WX - TW / 2, sx * WX + TW / 2, -WY, WY, Z_PL - 0.1, Z_W, 'marble')
    s.gbox(-2.4, 2.4, -1.9, 1.9, Z_PL - 0.1, Z_PL + 2.6, 'marble')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 24000, NAME + '_L1': 1000})
