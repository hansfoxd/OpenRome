"""lm-0081 Tabularium: the state record office built by Q. Lutatius Catulus (78 BC) on the Capitoline slope above the west end of the
Forum. Three levels stand over the Forum: a tall tufa substructure, the great gallery behind eleven arches between Doric half
columns, and a Corinthian colonnade of travertine. Behind them the body of the building runs back into the hill as a paved terrace,
with a corner left out for the Temple of Veiovis (lm-0100) and its court.

    blender --background --factory-startup --python models/lm-0081_tabularium_build.py

Builds lm-0081_tabularium_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the front range (73.6 by 14 m) on the ground of the temples before it (Z = 0). +Y is the front, facing the
Forum (heading 116); +X is the Saturn side (south-west on the plan).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
import lm_ways as W
from lm_common import Sink, wall

C.kit_common.PALETTE.setdefault('shadow', 0x2a2622)

NAME = 'lm-0081_tabularium'
HX = 33.5                 # half the length of the gallery, 67 m
HO = 36.8                 # half the length of the facade, 73.6 m
YF, YB = 7.0, -7.0        # front and back of the front range
ZG = 15.0                 # the gallery floor stands 15 m above the Forum
Z2 = 25.5                 # floor of the Corinthian level
ZT = 31.5                 # the terrace over the body in the hill, 47.5 m above the sea
N_ARCH = 11
PIER = 2.0
SPAN = (2 * HX - (N_ARCH + 1) * PIER) / N_ARCH     # clear width of an opening
SPRING = ZG + 4.6
AXES = [-HX + PIER / 2 + i * (SPAN + PIER) for i in range(N_ARCH + 1)]     # the piers, half columns and columns
YA = 4.2                  # inner face of the arcade wall
YW = -1.5                 # back of the gallery
ZC = Z2 - 0.9             # ceilings of the gallery level
Y_ROOM = -10.5            # back of the five rooms
ROOMS = [-29.9 + 7.2 * i for i in range(5)]
X_ROOM = 2.5              # end of the last room
XV = 9.5                  # the body ends here: beyond it lies the court of Veiovis
WAY = (30.3, 32.7)        # passage from the gallery to that court
UP = (11.2, 27.5, -6.0, -2.5)                # the stair from the gallery to the colonnade
HOLE = 13.5               # its well is open from here
ZR = 34.8                 # eaves of the front range
RIDGE = 38.1
DOORS2 = (-23.64, 0.0, 23.64)                # from the colonnade into the hall
T_X, T_Y = (-11.5, -6.5), -14.2              # the stair from the hall up to the terrace
K_X = (2.0, 6.0)          # the passage from the hall out to the Asylum
COURT = (XV - 0.1, 44.0, -28.5, YB + 0.1)    # paved court of Veiovis
EARTH = 0.15              # the footprint runs this far past the walls in the hill


def rear(x):
    """The back wall, askew to the front: the building is a trapezoid."""
    return -31.0 - (x + 35.0) * 4.5 / 44.5


def side(y):
    return -HO + (YB - y) * 1.8 / 24.0


def plan(s, pts, z0, z1, mat, top=None):
    """A solid standing on the polygon `pts` of (x, y)."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
    for (xa, ya), (xb, yb) in zip(pts, pts[1:] + pts[:1]):
        k = 1 if area > 0 else -1
        s.poly([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], (k * (yb - ya), k * (xa - xb), 0), mat)
    s.poly([(x, y, z1) for x, y in pts], (0, 0, 1), top or mat)
    s.poly([(x, y, z0) for x, y in pts], (0, 0, -1), mat)


def body(x0, x1, y1, d=0.0):
    """The part of the body in the hill between x0 and x1, from y1 to its back wall, drawn in by d (out if d < 0)."""
    a = lambda x: rear(x) + d
    if x0 <= -HO:
        return [(side(y1) + d, y1), (x1, y1), (x1, a(x1)), (side(rear(-35.0)) + d, a(-35.0))]
    return [(x0, y1), (x1, y1), (x1, a(x1)), (x0, a(x0))]


# The stair up from the Forum (the building has one, through the substructure; its line here is est): in at the door, across a
# landing, then 50 steps along the building between two walls, up through the gallery floor.
# The door is on the south-west half: before the other half stand the temples of Concordia and Vespasian, against the wall.
MX = 4.5                           # the stair is laid out from the left and mirrored about x = MX / 2
DOOR_X = MX + 17.7
ST_X0, ST_X1 = MX - 0.6, MX + 19.2          # the part of the block it runs through
ST_Y0, ST_Y1 = 0.4, 2.8            # and its two side walls
ST_N, ST_T, ST_A = 50, 0.31, -15.2 # steps, tread, foot
WELL = -4.2                        # the gallery floor is open from here to the head of the stair


def stair(s):
    s.step(ST_X0 - 0.05, ST_X1 + 0.05, YB + 0.01, ST_Y0, -2.0, ZG - 0.004, 'tufa', top='travertine')          # behind it
    W.segment(s, (ST_X0 - 0.05, YF - 0.01), (ST_X1 + 0.05, YF - 0.01), (ST_X1 + 0.05, ST_Y1), (ST_X0 - 0.05, ST_Y1), -0.05, ZG - 0.004,
              [((DOOR_X, YF), 1.3, 4.4, None)], 'tufa', mt='travertine')                        # the front, with the door
    for x, sx in ((ST_X0 - 0.05, -1), (ST_X1 + 0.05, 1)):
        s.poly([(x, ST_Y1, -0.05), (x, YF - 0.01, -0.05), (x, YF - 0.01, ZG - 0.004), (x, ST_Y1, ZG - 0.004)], (sx, 0, 0), 'tufa')
    s.box(ST_X0, ST_X1, ST_Y0 - 0.05, YF - 0.03, -2.0, 0.1, 'tufa')                            # floor

    def box(x0, x1, *r):
        s.box(MX - x1, MX - x0, *r)
    box(MX - ST_X1, WELL, ST_Y0 - 0.05, ST_Y1 + 0.05, ZG - 0.8, ZG - 0.012, 'travertine')         # the gallery floor over its lower part
    n, h = ST_N, (ZG - 0.1) / ST_N
    for k in range(n):                                                                       # one block to a step, each 1.2 m deep
        x = ST_A + ST_T * k
        box(x, (x + ST_T + 0.02) if k < n - 1 else MX - ST_X0 + 0.02, ST_Y0 - 0.03, ST_Y1 + 0.03, max(0.0, 0.1 + h * (k + 1) - 1.2), 0.1 + h * (k + 1), 'travertine')
    box(WELL - 0.3, ST_A + ST_T * n - 0.6, ST_Y1 + 0.05, ST_Y1 + 0.3, ZG - 0.05, ZG + 0.95, 'travertine')   # a parapet round the opening
    box(WELL - 0.3, WELL, ST_Y0 - 0.3, ST_Y1 + 0.28, ZG - 0.06, ZG + 0.94, 'travertine')
    box(WELL - 0.02, ST_A + ST_T * n - 0.6, ST_Y0 - 0.3, ST_Y0 - 0.05, ZG - 0.05, ZG + 0.93, 'travertine')


def substructure(s):
    s.gbox(-HO - EARTH, HO + EARTH, YB - 0.1, YF + 1.0, F.FOOT, 0.0, 'tufa')
    plan(s, body(-HO, XV + EARTH, YB, -EARTH), F.FOOT, 0.02, 'tufa')
    s.step(-HO, ST_X0, YB, YF, -2.0, ZG, 'tufa', top='travertine')
    s.step(ST_X1, HO, YB, YF, -2.0, ZG, 'tufa', top='travertine')
    stair(s)
    plan(s, body(-HO, XV, YB + 0.02), -2.0, ZG - 0.01, 'tufa', top='travertine')
    # plinth course, a set-back course half way up, and the course under the gallery
    for x0, x1 in ((-HO - 0.4, DOOR_X - 1.3), (DOOR_X + 1.3, HO + 0.4)):
        s.gbox(x0, x1, YF - 1.0, YF + 0.4, 0.0, 1.2, 'travertine')
    s.box(-HO - 0.2, HO + 0.2, YF - 1.0, YF + 0.22, 6.6, 7.0, 'tufa')
    s.box(-HO - 0.35, HO + 0.35, YF - 1.0, YF + 0.4, ZG - 0.75, ZG - 0.12, 'travertine')
    W.frame(s.box, 'x', DOOR_X, 1.3, YF - 0.05, YF + 0.45, 0.0, 4.4, 5.0, 'travertine', 'bronze', (YF - 1.6, YF - 0.1))      # the one door
    for x in (-32.0, -20.7, -8.9, 2.9, 14.8, 30.5):                                       # six windows of the corridor inside
        for a, b, c, d in ((x - 0.95, x - 0.6, 9.4, 12.2), (x + 0.6, x + 0.95, 9.4, 12.2), (x - 1.1, x + 1.1, 12.0, 12.5), (x - 1.05, x + 1.05, 9.1, 9.5)):
            s.box(a, b, YF - 0.3, YF + 0.2, c, d, 'tufa')
        s.poly([(x - 0.62, YF + 0.04, 9.45), (x + 0.62, YF + 0.04, 9.45), (x + 0.62, YF + 0.04, 12.05), (x - 0.62, YF + 0.04, 12.05)], (0, 1, 0), 'shadow')


def gallery(s):
    z0 = ZG - 0.1
    arches = [(a + PIER / 2, a + PIER / 2 + SPAN, SPRING, True) for a in AXES[:-1]]
    wall(s, -HO, HO, z0, Z2 - 0.1, arches, YA, YF, 'tufa')
    for xa, xb, _, _ in arches:                                                                # a breast wall in each arch, and its imposts
        s.box(xa - 0.1, xb + 0.1, YF - 1.3, YF - 0.8, z0, ZG + 0.95, 'travertine')
        for x0, x1 in ((xa - 0.05, xa + 0.14), (xb - 0.14, xb + 0.05)):
            s.box(x0, x1, YA - 0.1, YF + 0.12, SPRING - 0.4, SPRING, 'travertine')
    # the Doric order: half columns of tufa, capitals and architrave of travertine, frieze with triglyphs, cornice
    zc = ZG + 7.5
    for a in AXES:
        s.box(a - 0.72, a + 0.72, YF - 0.3, YF + 0.66, ZG - 0.14, ZG + 0.25, 'travertine')
        s.cyl(a, YF + 0.02, 0.52, ZG + 0.2, zc - 0.4, 'tufa', sides=10)
        s.box(a - 0.7, a + 0.7, YF - 0.3, YF + 0.7, zc - 0.45, zc + 0.02, 'travertine')
    s.box(-HO - 0.3, HO + 0.3, YF - 0.5, YF + 0.55, zc, zc + 0.75, 'travertine')
    s.box(-HO - 0.22, HO + 0.22, YF - 0.5, YF + 0.47, zc + 0.7, zc + 1.75, 'tufa')
    p = (AXES[1] - AXES[0]) / 4
    for i in range(int(2 * (HO - 0.3) / p) + 1):
        x = AXES[0] + p * (i - 2)
        if abs(x) < HO - 0.2:
            s.box(x - 0.3, x + 0.3, YF + 0.3, YF + 0.57, zc + 0.72, zc + 1.72, 'travertine')
    s.box(-HO - 0.65, HO + 0.65, YF - 0.6, YF + 0.95, zc + 1.7, zc + 2.2, 'travertine')
    # behind the arches: solid ends, the back wall with its doors, five rooms
    for sx in (-1, 1):
        s.box(*sorted((sx * HX, sx * (HO - 0.02))), YW - 0.05, YA + 0.05, z0, Z2 - 0.2, 'tufa')
    doors = [(x - 1.5, x + 1.5, ZG + 3.2, True) for x in ROOMS] + [(UP[0] + 0.1, UP[0] + 1.7, ZG + 3.0, False), (*WAY, ZG + 3.6, True)]
    wall(s, -HO + 0.05, HO - 0.05, z0, Z2 - 0.21, doors, YW - 1.0, YW, 'tufa')
    s.box(-HO + 0.02, ROOMS[0] - 3.2, Y_ROOM - 0.05, YW - 0.95, z0, Z2 - 0.2, 'tufa')
    for x in ROOMS[1:]:
        s.box(x - 4.0, x - 3.2, Y_ROOM - 0.05, YW - 0.95, z0, Z2 - 0.2, 'tufa')
    s.box(X_ROOM, XV - 0.02, Y_ROOM - 0.05, YB + 0.05, z0, Z2 - 0.2, 'tufa')
    s.box(X_ROOM, UP[0], YB, YW - 0.95, z0, Z2 - 0.21, 'tufa')
    s.box(UP[0] - 0.05, UP[1] + 0.05, YB, UP[2], z0, Z2 - 0.21, 'tufa')
    s.box(UP[1], WAY[0], YB, YW - 0.95, z0, Z2 - 0.22, 'tufa')
    s.box(WAY[1], HO - 0.03, YB, YW - 0.95, z0, Z2 - 0.22, 'tufa')
    plan(s, body(-HO, XV, Y_ROOM, 0.05), z0, Z2, 'tufa', top='travertine')
    # the floor of the level above, open over the stair
    b, e = YB + 0.04, HO - 0.05
    for r in ((-e, e, UP[3], YF - 0.05), (-e, XV - 0.03, Y_ROOM + 0.01, b), (-e, HOLE, b, UP[3]), (UP[1], e, b, UP[3]), (HOLE, UP[1], b, UP[2])):
        s.box(*r, ZC, Z2, 'travertine')
    n = 36
    rise, tread = (Z2 - ZG) / n, 0.36
    for k in range(n):
        x = UP[0] + 1.9 + tread * k
        s.box(x, x + tread + 0.02 if k < n - 1 else UP[1] + 0.02, UP[2] - 0.03, UP[3] + 0.03, max(z0, ZG + rise * (k + 1) - 1.2), ZG + rise * (k + 1) - (0.004 if k == n - 1 else 0), 'travertine')
    head = UP[0] + 1.9 + tread * (n - 1)
    s.box(HOLE - 0.3, head - 0.3, UP[3], UP[3] + 0.25, Z2 - 0.05, Z2 + 0.95, 'travertine')
    s.box(HOLE - 0.3, HOLE, UP[2] - 0.1, UP[3] + 0.2, Z2 - 0.06, Z2 + 0.94, 'travertine')


def corinthian(s, x, y, z0, z1, d):
    """Attic base, ten-sided shaft and a capital that widens in two steps, all of travertine."""
    s.box(x - 0.72 * d, x + 0.72 * d, y - 0.72 * d, y + 0.72 * d, z0, z0 + 0.22 * d, 'travertine')
    s.lathe(x, y, [(0.64 * d, z0 + 0.2 * d), (0.64 * d, z0 + 0.4 * d), (0.5 * d, z0 + 0.5 * d), (0.43 * d, z1 - 1.12 * d), (0.5 * d, z1 - 0.75 * d), (0.68 * d, z1 - 0.12 * d)], 'travertine', sides=10)
    s.box(x - 0.7 * d, x + 0.7 * d, y - 0.7 * d, y + 0.7 * d, z1 - 0.15 * d, z1 + 0.03, 'travertine')


def colonnade(s):
    yc, zb, zt = 5.6, Z2 + 0.4, ZR - 1.5
    s.box(-HO - 0.1, HO + 0.1, yc - 0.9, YF + 0.12, Z2 - 0.15, zb, 'travertine')
    for x in AXES:
        corinthian(s, x, yc, zb - 0.02, zt, 1.0)
    for xa, xb in zip([-HO + 1.0] + AXES, AXES + [HO - 1.0]):
        s.box(xa + 0.3, xb - 0.3, yc + 0.1, yc + 0.35, zb - 0.05, zb + 0.9, 'travertine')          # breast wall
    for sx in (-1, 1):
        s.box(*sorted((sx * (HO - 1.2), sx * HO)), yc - 0.6, yc + 0.6, zb - 0.05, zt + 0.02, 'travertine')          # antae
        s.box(*sorted((sx * (HO - 0.9), sx * (HO - 0.02))), YB + 0.03, 1.6, Z2 - 0.1, ZR + 0.02, 'tufa')      # the ends of the hall
        s.box(*sorted((sx * (HO - 1.3), sx * (HO + 0.12))), 0.7, 1.75, Z2 - 0.1, ZR + 0.03, 'travertine')
        s.box(*sorted((sx * (HO - 1.0), sx * (HO + 0.1))), 1.0, yc, zt, ZR, 'travertine')                      # the architrave turns back to the wall
    s.box(-HO - 0.12, HO + 0.12, yc - 0.6, yc + 0.62, zt - 0.02, zt + 0.72, 'travertine')
    s.box(-HO - 0.06, HO + 0.06, yc - 0.55, yc + 0.55, zt + 0.7, ZR + 0.02, 'travertine')
    wall(s, -HO + 0.03, HO - 0.03, Z2 - 0.05, ZR + 0.03, [(x - 1.6, x + 1.6, Z2 + 5.0, False) for x in DOORS2], 0.8, 1.6, 'tufa')
    for x in DOORS2:
        W.frame(s.box, 'x', x, 1.6, 0.75, 1.75, Z2 - 0.02, Z2 + 5.0, Z2 + 5.6, 'travertine')
    for a in AXES:                                                                          # pilasters on the wall behind the columns
        if min(abs(a - x) for x in DOORS2) > 2.6:
            s.box(a - 0.45, a + 0.45, 1.5, 1.8, Z2 - 0.05, ZR + 0.02, 'travertine')
    wall(s, -HO + 0.03, HO - 0.03, Z2 - 0.05, ZR + 0.03, [(T_X[0], T_X[1], Z2 + 5.4, False), (K_X[0], K_X[1], Z2 + 4.2, False)], YB, UP[2], 'tufa')
    # cornice and a tiled roof with a gable at either end
    s.box(-HO - 0.5, HO + 0.5, YF - 0.6, YF + 0.5, ZR - 0.15, ZR + 0.35, 'travertine')
    s.box(-HO - 0.5, HO + 0.5, YB - 0.5, YB + 0.6, ZR - 0.15, ZR + 0.35, 'travertine')
    e, z = 7.95, ZR + 0.12
    s.prism([(-e, z), (e, z), (e, z + 0.3), (0.0, RIDGE), (-e, z + 0.3)], -HO - 0.7, HO + 0.7, ['travertine', 'travertine', 'tile', 'tile', 'travertine'], 'travertine', axis='x')


def terrace(s):
    d = 0.1
    y1 = YB + 0.05
    z0 = Z2 - 0.1
    for pts in (body(-HO, T_X[0], y1, d), body(T_X[0], T_X[1], T_Y, d), body(T_X[1], K_X[0], y1, d), body(K_X[1], XV - d, y1, d)):
        plan(s, pts, z0, ZT, 'tufa', top='travertine')
    plan(s, body(K_X[0], K_X[1], y1, d), ZT - 1.4, ZT, 'tufa', top='travertine')                       # over the passage
    n = 20
    for k in range(n):
        y = YB - 0.36 * k
        s.box(T_X[0] - 0.02, T_X[1] + 0.02, y - 0.38 if k < n - 1 else T_Y - 0.02, y, z0, Z2 + 0.3 * (k + 1) - (0.004 if k == n - 1 else 0), 'travertine')
    for x in T_X:
        s.box(x - 0.2, x + 0.2, T_Y + 0.3, YB - 0.45, ZT - 0.1, ZT + 0.95, 'travertine')
    # cornice and parapet round the three free sides, pilasters on the back
    def band(o, i, za, zb, mat):
        a, b, c, e = (side(YB) - o, YB - 0.4), (side(-31.0) - o, rear(-35.0) - o), (XV + o, rear(XV) - o), (XV + o, YB - 0.4)
        A, B, C_, E = (side(YB) + i, YB - 0.4), (side(-31.0) + i, rear(-35.0) + i), (XV - i, rear(XV) + i), (XV - i, YB - 0.4)
        plan(s, [a, b, c, e, E, C_, B, A], za, zb, mat)
    band(0.35, 0.8, ZT - 0.6, ZT + 0.05, 'travertine')
    band(0.0, 0.45, ZT, ZT + 1.0, 'tufa')
    band(0.08, 0.53, ZT + 0.98, ZT + 1.15, 'travertine')
    for i in range(9):
        x = -33.0 + 5.1 * i
        if not K_X[0] - 1.6 < x < K_X[1] + 1.6:
            plan(s, [(x - 0.5, rear(x - 0.5) + 0.3), (x + 0.5, rear(x + 0.5) + 0.3), (x + 0.5, rear(x + 0.5) - 0.2), (x - 0.5, rear(x - 0.5) - 0.2)], ZG + 4.0, ZT - 0.55, 'travertine')
    xk = (K_X[0] + K_X[1]) / 2
    W.frame(s.box, 'x', xk, 2.0, rear(xk) - 0.55, rear(xk) + 0.5, Z2 - 0.02, ZT - 1.35, ZT - 0.65, 'travertine')
    y = rear(xk) + 0.6
    s.box(K_X[0] - 0.8, K_X[1] + 0.8, y - 1.6, y, Z2 - 5.0, Z2 - 0.02, 'travertine')                  # its threshold, and steps down to the Asylum
    for k in range(1, 9):
        s.box(K_X[0] - 0.8, K_X[1] + 0.8, y - 1.6 - 0.38 * k, y - 1.55 - 0.38 * (k - 1), Z2 - 5.0, Z2 - 0.02 - 0.27 * k, 'travertine')


def court(s):
    """The paved court round the Temple of Veiovis, at the level of the gallery, held up by its own wall on the south-west."""
    x0, x1, y0, y1 = COURT
    z = ZG + 0.05
    s.box(x0, x1, y0, y1, -2.0, z, 'tufa', mats={'Z': 'travertine'})
    s.box(HO - 0.1, x1 + 0.1, y1 - 0.55, y1 + 0.08, z - 0.5, z + 1.0, 'tufa')
    for a, b in ((y1 - 0.5, -11.0), (-20.0, y0)):
        s.box(x1 - 0.5, x1 + 0.1, b, a, z - 0.5, z + 0.98, 'tufa')


def build_L0():
    s = Sink()
    for part in (substructure, gallery, colonnade, terrace, court):
        part(s)
    return s


def build_L1():
    s = Sink()
    s.gbox(-HO - EARTH, HO + EARTH, YB - 0.1, YF + 1.0, F.FOOT, 0.0, 'tufa')
    plan(s, body(-HO, XV + EARTH, YB, -EARTH), F.FOOT, 0.02, 'tufa')
    s.box(-HO, HO, YB, YF, -2.0, ZG, 'tufa', mats={'Z': 'travertine'})
    s.box(-HO, HO, YB, YA, ZG - 0.1, Z2, 'tufa')
    s.box(-HO - 0.3, HO + 0.3, YA - 0.1, YF + 0.5, ZG + 7.5, Z2 + 0.4, 'travertine')
    for a in AXES:
        s.box(a - PIER / 2, a + PIER / 2, YA - 0.1, YF, ZG - 0.1, ZG + 7.6, 'tufa', faces='xXY')
        s.box(a - 0.45, a + 0.45, 5.15, 6.05, Z2 + 0.3, ZR - 1.4, 'travertine', faces='xXyY')
    s.box(-HO, HO, YB, 1.6, Z2 - 0.1, ZR + 0.1, 'tufa')
    s.box(-HO - 0.4, HO + 0.4, YB - 0.4, YF + 0.4, ZR - 1.5, ZR + 0.3, 'travertine')
    s.prism([(-7.95, ZR + 0.12), (7.95, ZR + 0.12), (7.95, ZR + 0.42), (0.0, RIDGE), (-7.95, ZR + 0.42)], -HO - 0.7, HO + 0.7, ['travertine', 'travertine', 'tile', 'tile', 'travertine'], 'travertine', axis='x')
    plan(s, body(-HO, XV, YB + 0.05), -2.0, ZT + 0.05, 'tufa', top='travertine')
    x0, x1, y0, y1 = COURT
    s.box(x0, x1, y0, y1, -2.0, ZG + 0.05, 'tufa', mats={'Z': 'travertine'})
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
