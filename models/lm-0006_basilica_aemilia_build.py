"""lm-0006 Basilica Aemilia (Basilica Paulli).

    blender --background --factory-startup --python models/lm-0006_basilica_aemilia_build.py

Builds lm-0006_basilica_aemilia_L0, _L1, _inside (the bankers' tables and the shops) and _rooms (for the shading) in collection
`export`, saves the .blend and exports the .glb, with _inside.json (lamps, people).
Origin: centre of the whole footprint (steps included) on the ground (Z = 0 is the Forum pavement; hall floor at +1.2).
The hall itself is centred 5.8 m behind the origin (-Y), see YO.
+Y is the front and points south-west on the plan (heading 208), towards the Forum and the Via Sacra:
the two-storey arcade of the tabernae is at +Y, the rear wall (towards the Templum Pacis and the Forum of
Nerva) at -Y. +X runs north-west along the hall (Curia and Argiletum), -X south-east (Temple of Antoninus
and Faustina).
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_cella as CE
import lm_inside as I
NAME = 'lm-0006_basilica_aemilia'

# ---------------------------------------------------------------- dimensions
HX = 44.0                    # half length of the building along X (88 m, est)
HALL_X = 38.0                # inner half length of the hall (76 m, est; Italian page 70 m, English ~100 m overall)
YO = 5.8                     # the plan is written with the hall centred on Y = 0; every vertex is moved by -YO so that the origin is the footprint centre
ZF = 1.2                     # hall and portico floor, above the Forum pavement
BAYS = 15
P = 2 * HX / BAYS            # tabernae and arcade pitch 5.867
YR0, YR1 = -16.0, -14.5      # rear wall (1.5 thick)
YF0, YF1 = 14.5, 16.0        # hall front wall
YT1 = 21.5                   # tabernae: rooms Y 16 .. 20.7, front wall 20.7 .. 21.5
YA0, YA1 = 26.2, 27.7        # arcade (1.5 deep) in front of the tabernae
ROWS = (9.0, -3.0, -9.0)     # column rows: front aisle / nave front / rear aisle
NAVE_Y0, NAVE_Y1 = -3.0, 9.0
COL_X0, COL_PITCH, COL_N = -35.625, 4.75, 16
LC_H, LC_D = 7.2, 0.9        # lower column height, diameter
B1 = ZF + LC_H               # 8.4 top of lower columns
B2 = B1 + 1.2                # 9.6 top of lower entablature
UC_H, UC_D = 4.4, 0.7
B3 = B2 + UC_H               # 14.0 top of upper columns
B4 = B3 + 1.0                # 15.0 top of upper entablature
CLER = B4 + 4.0              # 19.0 eaves of the nave
RIDGE = CLER + 4.4           # 23.4
WALL_TOP = 14.6              # front and rear wall tops, end walls
ARC_TOP1 = 8.4               # lower arcade storey top
ARC_TOP2 = 12.6              # upper arcade top, cornice to 13.2

PALETTE = {'tufa': 0x9c8a68, 'brick': 0xa8654a, 'travertine': 0xddd2bc, 'marble': 0xeeeae0,
           'marble_cipollino': 0x8fa58c, 'tile': 0xb06a48,
           'timber': 0x7b5b3d, 'bronze_dark': 0x6e5530, 'bronze_gilt': 0xd4af4e, 'cloth': 0xcdbf9d, 'painted_red': 0xa3402e}


class Sink:
    def __init__(s):
        s.V, s.F, s.M = [], [], []

    def add(s, pts, hint, mat):
        pts = [Vector(p) for p in pts]
        n = Vector((0, 0, 0))
        for k in range(len(pts)):
            a, b = pts[k], pts[(k + 1) % len(pts)]
            n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
        if n.dot(Vector(hint)) < 0:
            pts.reverse()
        b0 = len(s.V)
        s.V.extend(pts)
        s.F.append(tuple(range(b0, b0 + len(pts))))
        s.M.append(mat)

    def box(s, x0, x1, y0, y1, z0, z1, mat, top=None, grow=1):
        """Closed box, grown by 0 to 12 cm in a repeating pattern so butting solids overlap, never share planes."""
        s.n = getattr(s, 'n', 0) + 1
        e = 0.04 * ((s.n * 7) % 4) * grow
        x0, x1, y0, y1, z0, z1 = x0 - e, x1 + e, y0 - e, y1 + e, z0 - e, z1 + e
        top = top or mat
        s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        s.add([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)
        s.add([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), top)
        s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)

    def cyl(s, cx, cy, r, z0, z1, mat, n=10):
        pts = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            mid = ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0)
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], mid, mat)
        s.add([(p[0], p[1], z1) for p in pts], (0, 0, 1), mat)
        s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)


def extrude(s, sec, a0, a1, mats, cap, axis='y'):
    """Closed prism: the polygon `sec` of (across, z) points run along `axis` from a0 to a1."""
    area = sum(sec[i][0] * sec[(i + 1) % len(sec)][1] - sec[(i + 1) % len(sec)][0] * sec[i][1] for i in range(len(sec)))
    if area < 0:
        if isinstance(mats, list):
            mats = [mats[(len(sec) - 2 - j) % len(sec)] for j in range(len(sec))]
        sec = sec[::-1]

    def P_(c, a, z):
        return (c, a, z) if axis == 'y' else (a, c, z)
    n = len(sec)
    for i in range(n):
        (c0, z0), (c1, z1) = sec[i], sec[(i + 1) % n]
        m = mats[i] if isinstance(mats, list) else mats
        s.add([P_(c0, a0, z0), P_(c1, a0, z1), P_(c1, a1, z1), P_(c0, a1, z0)], P_(z1 - z0, 0, c0 - c1)[:3] if axis == 'y' else (0, z1 - z0, c0 - c1), m)
    s.add([P_(c, a0, z) for c, z in sec], (0, -1, 0) if axis == 'y' else (-1, 0, 0), cap)
    s.add([P_(c, a1, z) for c, z in sec], (0, 1, 0) if axis == 'y' else (1, 0, 0), cap)


ARCH = 8


def wall_poly(s, x0, x1, zb, zt, notches, y0, y1, mat, cap=None):
    """Wall along X with openings cut up from its bottom edge: notches = [(xa, xb, spring, arched)]. One closed prism."""
    pts = [(x0, zb)]
    for xa, xb, spring, arched in sorted(notches):
        pts += [(xa, zb), (xa, spring)]
        if arched:
            half, xc = (xb - xa) / 2, (xa + xb) / 2
            pts += [(xc - half * math.cos(math.pi * i / ARCH), spring + half * math.sin(math.pi * i / ARCH)) for i in range(1, ARCH)]
        pts += [(xb, spring), (xb, zb)]
    pts += [(x1, zb), (x1, zt), (x0, zt)]
    extrude(s, pts, y0, y1, mat, cap or mat, axis='y')


def column(s, cx, cy, z0, d, h, shaft='marble'):
    pw = d * 0.8
    s.box(cx - pw, cx + pw, cy - pw, cy + pw, z0, z0 + 0.35, 'marble')
    s.cyl(cx, cy, d / 2, z0 + 0.3, z0 + h - 0.5, shaft, 10)
    cw = d * 0.75
    s.box(cx - cw, cx + cw, cy - cw, cy + cw, z0 + h - 0.55, z0 + h, 'marble')


def bay_cx(i):
    return -HX + (i + 0.5) * P


# ---------------------------------------------------------------- parts
def podium(s):
    s.box(-HX - 1.2, HX + 1.2, -16.9, 28.4, 0.0, ZF, 'tufa', top='marble', grow=0)
    for k, d in enumerate((1.6, 1.07, 0.53)):           # with the floor four steps of 0.30, which the player can climb
        s.box(-HX - 1.2 - d, HX + 1.2 + d, -16.8 - 0.03 * k, 28.4 + d, -0.02 * k, 0.3 * (k + 1), 'marble', grow=0)


def low_steps(s):
    """The steps go on below the pad along the front, where the Forum lies 0.4 to 0.8 m lower."""
    for k in range(3):
        s.box(-HX - 2.8 + 0.02 * k, HX + 2.8 - 0.02 * k, 28.0, 30.0 + 0.45 * (k + 1), -1.5 - 0.02 * k, -0.3 * k, 'marble', grow=0)


def hall_shell(s):
    # rear wall with a buttress at every bay, end walls, front wall with three passages
    s.box(-HX + 0.5, HX - 0.5, YR0, YR1, ZF - 0.1, WALL_TOP, 'brick')
    for i in range(BAYS + 1):
        x = -HX + i * P
        s.box(x - 0.5, x + 0.5, YR0 - 1.4, YR0 + 0.2, 0.0, 11.2, 'brick')
    for sx in (-1, 1):
        a, b = sorted((sx * HALL_X, sx * (HALL_X + 1.5)))
        s.box(a, b, YR0, YF1, ZF - 0.1, WALL_TOP, 'brick')
        # gable end of the nave
        extrude(s, [(NAVE_Y0 - 0.65, WALL_TOP - 0.2), (NAVE_Y1 + 0.65, WALL_TOP - 0.2), (NAVE_Y1 + 0.65, CLER),
                    ((NAVE_Y0 + NAVE_Y1) / 2, RIDGE), (NAVE_Y0 - 0.65, CLER)], a, b, 'brick', 'brick', axis='x')
    passages = [(bay_cx(i) - 1.8, bay_cx(i) + 1.8, ZF + 5.4, False) for i in (1, 7, 13)]
    wall_poly(s, -HX + 0.5, HX - 0.5, ZF - 0.1, WALL_TOP, passages, YF0, YF1, 'brick')
    # floor
    s.box(-HALL_X, HALL_X, YR1 - 0.05, YF0 + 0.05, ZF, ZF + 0.12, 'marble')


def colonnades(s):
    for row in ROWS:
        for k in range(COL_N):
            x = COL_X0 + k * COL_PITCH
            column(s, x, row, ZF, LC_D, LC_H, 'marble_cipollino' if row == ROWS[2] else 'marble')
            if row == ROWS[2]:
                zt = 12.0   # shorter upper order under the low aisle roof
                column(s, x, row, B2, 0.6, zt - B2)
            else:
                column(s, x, row, B2, UC_D, UC_H)
    for row in ROWS:
        s.box(-HALL_X + 0.2, HALL_X - 0.2, row - 0.55, row + 0.55, B1, B2, 'marble')
        top = B3 if row != ROWS[2] else 12.0
        s.box(-HALL_X + 0.2, HALL_X - 0.2, row - 0.5, row + 0.5, top, top + 1.0 if row != ROWS[2] else top + 0.7, 'marble')
    # gallery floors over the aisles
    s.box(-HALL_X, HALL_X, ROWS[0], YF0, B1, B1 + 0.4, 'travertine')
    s.box(-HALL_X, HALL_X, YR1, NAVE_Y0, B1, B1 + 0.4, 'travertine')


def clerestory(s):
    # solid sill strip, then a wall with arched windows between the columns
    for row in (NAVE_Y0, NAVE_Y1):
        s.box(-HALL_X, HALL_X, row - 0.65, row + 0.65, B4 - 0.05, B4 + 1.25, 'brick')
        wins = []
        for k in range(COL_N - 1):
            xc = COL_X0 + (k + 0.5) * COL_PITCH
            wins.append((xc - 1.2, xc + 1.2, B4 + 2.5, True))
        wall_poly(s, -HALL_X, HALL_X, B4 + 1.2, CLER, wins, row - 0.65, row + 0.65, 'brick')


def roofs(s):
    # nave: gabled tile roof, ridge along X
    y0, y1, ym = NAVE_Y0 - 1.35, NAVE_Y1 + 1.35, (NAVE_Y0 + NAVE_Y1) / 2
    extrude(s, [(y0, CLER - 0.2), (y1, CLER - 0.2), (ym, RIDGE)], -HALL_X - 1.6, HALL_X + 1.6,
            ['travertine', 'tile', 'tile'], 'brick', axis='x')
    # front aisle, tabernae and the gallery over the arcade: one lean-to slab falling towards the Forum
    top = [(9.6, B4), (YF1, 14.4), (YA1 + 0.2, 13.3)]
    sec = top + [(YA1 + 0.2, 12.9), (YF1, 14.0), (9.6, B4 - 0.4)]
    extrude(s, sec, -HX - 0.4, HX + 0.4, ['tile', 'tile', 'travertine', 'travertine', 'travertine', 'travertine'], 'tufa', axis='x')
    # rear aisles: lean-to slab falling to the rear wall
    sec = [(NAVE_Y0 - 0.4, B4), (YR0 + 0.3, 14.2), (YR0 + 0.3, 13.8), (NAVE_Y0 - 0.4, B4 - 0.4)]
    extrude(s, sec, -HALL_X - 0.2, HALL_X + 0.2, ['tile', 'tile', 'travertine', 'travertine'], 'brick', axis='x')


def end_porches(s):
    for sx in (-1, 1):
        xc = sx * (HALL_X + 5.0)
        for k in range(9):
            y = -13.0 + k * 3.25
            column(s, xc, y, ZF, 0.8, 7.0)
        a, b = sorted((sx * (HALL_X + 1.4), xc + sx * 0.7))
        s.box(a, b, -14.0, 14.0, ZF + 7.0, ZF + 8.0, 'marble')
        s.box(a, b + 0.0, -14.0, 14.0, ZF + 8.0, ZF + 8.4, 'tile')


def tabernae(s):
    zt = WALL_TOP
    # partitions between the rooms, one per bay line (the three passage bays stay open rooms)
    for i in range(BAYS + 1):
        x = -HX + i * P
        s.box(x - 0.45, x + 0.45, YF1 - 0.1, YT1, ZF - 0.1, zt, 'tufa')
    # front wall: doors below, doorways onto the gallery above
    doors = []
    for i in range(BAYS):
        xc = bay_cx(i)
        if i in (1, 7, 13):
            doors.append((xc - 1.8, xc + 1.8, ZF + 5.4, False))
        else:
            doors.append((xc - 1.2, xc + 1.2, ZF + 3.7, False))
    wall_poly(s, -HX, HX, ZF - 0.1, ARC_TOP1, doors, YT1 - 0.8, YT1, 'tufa')
    ups = [(bay_cx(i) - 0.8, bay_cx(i) + 0.8, ARC_TOP1 + 2.6, False) for i in range(BAYS)]
    wall_poly(s, -HX, HX, ARC_TOP1 - 0.05, zt, ups, YT1 - 0.8, YT1, 'tufa')
    # upper floor over rooms and gallery
    s.box(-HX, HX, YF1, YA1 - 0.3, ARC_TOP1 - 0.5, ARC_TOP1, 'travertine')


def arcades(s):
    notch1 = [(bay_cx(i) - 2.2, bay_cx(i) + 2.2, ZF + 3.9, True) for i in range(BAYS)]
    wall_poly(s, -HX, HX, ZF - 0.1, ARC_TOP1, notch1, YA0, YA1, 'travertine')
    # impost band between the storeys, and the upper arcade
    s.box(-HX - 0.1, HX + 0.1, YA0 - 0.15, YA1 + 0.25, ARC_TOP1 - 0.6, ARC_TOP1 + 0.1, 'marble')
    notch2 = [(bay_cx(i) - 2.2, bay_cx(i) + 2.2, ARC_TOP1 + 1.5, True) for i in range(BAYS)]
    wall_poly(s, -HX, HX, ARC_TOP1, ARC_TOP2, notch2, YA0 + 0.1, YA1 - 0.1, 'travertine')
    s.box(-HX - 0.2, HX + 0.2, YA0 - 0.3, YA1 + 0.4, ARC_TOP2, ARC_TOP2 + 0.6, 'marble')
    # half-columns on the piers (engaged Doric order, ten sides, flat back)
    for i in range(BAYS + 1):
        x = -HX + i * P
        s.cyl(x, YA1 + 0.2, 0.42, ZF, ARC_TOP1 - 0.6, 'marble', 10)
        s.cyl(x, YA1 + 0.2, 0.36, ARC_TOP1 + 0.1, ARC_TOP2, 'marble', 10)
    # statue bases on the cornice over every second pier (stand-ins for the Parthian captives)
    for i in range(1, BAYS, 2):
        x = -HX + i * P
        s.box(x - 0.5, x + 0.5, YA1 - 0.4, YA1 + 0.2, ARC_TOP2 + 0.6, ARC_TOP2 + 2.6, 'marble')


def build_L0():
    s = Sink()
    podium(s)
    low_steps(s)
    hall_shell(s)
    colonnades(s)
    clerestory(s)
    roofs(s)
    end_porches(s)
    tabernae(s)
    arcades(s)
    return s


def rooms(s):
    """The hall for the shading, clear of the roofs, its clerestory, and the shops. The portico is left out: it is open to the Forum."""
    CE.box(s, -HALL_X - 0.05, HALL_X + 0.05, YR1 - 0.05, YF0 + 0.05, ZF + 0.05, 14.42, CE.ROOM)
    CE.box(s, -HALL_X - 0.04, HALL_X + 0.04, NAVE_Y0 + 0.6, NAVE_Y1 - 0.6, 14.5, CLER, CE.ROOM)
    for i in range(BAYS):
        CE.box(s, bay_cx(i) - 2.55, bay_cx(i) + 2.55, YF1 - 0.05, YT1 - 0.75, ZF + 0.02, 7.95, CE.ROOM)


# What is sold in each of the twelve shops, from the south-east end; the three passages between them have none (est; bankers had
# their tables along this side of the Forum, the rest are trades known round it).
SHOPS = {0: 'bank', 2: 'cloth', 3: 'bank', 4: 'perfume', 5: 'books', 6: 'bank', 8: 'bank', 9: 'jewels', 10: 'silver', 11: 'bank', 12: 'cloth', 14: 'bank'}


def goods(s, kind, x0, x1, y0, y1, z, step=0.34):
    """Wares along a shelf or a counter, by the kind of shop."""
    n, y = max(1, int((x1 - x0) / step)), (y0 + y1) / 2
    for i in range(n):
        x, k = x0 + (i + 0.5) * (x1 - x0) / n, (i * 7 + int(z * 10)) % 5
        if kind == 'bank':                                       # heaps of coin, and tablets
            if k < 3:
                CE.drum(s, x, y, 0.075, 0.05, z - 0.01, z + 0.05 + 0.02 * k, 'bronze_gilt' if k == 1 else 'bronze_dark', 6)
            else:
                CE.box(s, x - 0.11, x + 0.11, y - 0.09, y + 0.09, z - 0.01, z + 0.05, 'timber')
        elif kind == 'perfume':                                  # flasks
            h = 0.12 + 0.05 * k
            CE.drum(s, x, y, 0.05, 0.075, z - 0.01, z + h * 0.6, 'marble' if k % 2 else 'cloth', 6)
            CE.drum(s, x, y, 0.03, 0.045, z + h * 0.55, z + h, 'marble' if k % 2 else 'cloth', 6)
        elif kind == 'books':                                    # rolls, their ends to the front
            CE.box(s, x - 0.13, x + 0.13, y0 + 0.02, y1 - 0.02, z - 0.01, z + 0.08, 'cloth')
            CE.box(s, x - 0.08, x + 0.08, y0 + 0.03, y1 - 0.03, z + 0.07, z + 0.15, 'painted_red' if k == 2 else 'cloth')
        elif kind == 'cloth':                                    # folded stuffs
            CE.box(s, x - 0.14, x + 0.14, y0 + 0.02, y1 - 0.02, z - 0.01, z + 0.1 + 0.04 * k, 'painted_red' if k in (1, 4) else 'cloth')
        elif kind == 'silver':                                   # cups and jugs
            CE.drum(s, x, y, 0.04, 0.09, z - 0.01, z + 0.1 + 0.03 * k, 'marble' if k % 2 else 'bronze_gilt', 8)
        else:                                                    # trays of rings and pearls
            CE.box(s, x - 0.12, x + 0.12, y - 0.1, y + 0.1, z - 0.01, z + 0.03, 'painted_red')
            CE.box(s, x - 0.05, x + 0.05, y - 0.03, y + 0.03, z + 0.02, z + 0.06, 'bronze_gilt' if k % 2 else 'marble')


def shop(s, hall, i, kind):
    """One taberna: a floor, a loft of boards overhead, a counter with room to pass at its east end, shelves at the back, a lamp."""
    xc, z = bay_cx(i), ZF + 0.03
    CE.box(s, xc - 2.46, xc + 2.46, 16.02, YT1 - 0.75, ZF - 0.05, z, 'timber')
    CE.box(s, xc - 2.6, xc + 2.6, 15.95, YT1 - 0.72, ZF + 4.0, ZF + 4.12, 'timber')
    CE.box(s, xc - 2.2, xc + 1.3, 18.5, 19.1, z - 0.01, z + 0.92, 'timber')                      # the counter
    CE.box(s, xc - 2.26, xc + 1.36, 18.44, 19.16, z + 0.9, z + 0.97, 'marble')
    goods(s, kind, xc - 2.0, xc + 0.9, 18.6, 19.0, z + 0.97)
    if kind == 'bank':
        I.chest(s, xc - 1.9, xc - 0.7, 16.2, 16.9, z)
        I.chest(s, xc + 0.3, xc + 1.3, 16.2, 16.9, z, 0.55)
        levels = (1.5,)
    else:
        levels = (0.5, 1.1, 1.7, 2.3)
    for h in levels:
        CE.box(s, xc - 2.35, xc + 2.35, 16.05, 16.42, z + h - 0.05, z + h, 'timber')
        goods(s, kind, xc - 2.25, xc + 2.25, 16.08, 16.4, z + h, 0.42)
    hall.lamp(xc - 1.95, 18.8, z + 1.16, 1.8)
    CE.drum(s, xc - 1.95, 18.8, 0.09, 0.05, z + 0.96, z + 1.1, 'bronze_dark', 6)
    hall.node('B%d' % i, xc + 0.6, 20.3, z, 'P%d' % i)
    hall.node('C%d' % i, xc + 1.9, 20.0, z, 'B%d' % i)
    hall.node('K%d' % i, xc + 1.9, 17.8, z, 'C%d' % i)
    hall.spot('stand', 'K%d' % i, xc - 0.5, 17.8, z, 0, 'shop', keep=1)
    hall.spot('stand', 'B%d' % i, xc - 0.4, 19.75, z, 180, 'shop')
    hall.spot('stand', 'B%d' % i, xc - 1.3, 19.8, z, 170, 'shop')


def exchange(s):
    """The hall and the shops at work, all est: bankers behind tables in the nave, an auction at the west end, lamps on stands
    between the columns, benches, and people doing business. Returns the lamps and the people."""
    z = ZF + 0.16
    hall = I.Hall(off=(0.0, -YO))
    gap = lambda k: COL_X0 + COL_PITCH * (k + 0.5)                 # between two columns
    # the ways: the portico, the shops and passages off it, the front aisle, the nave
    hall.node('SW', bay_cx(1), 31.2, -0.6, door=True)
    hall.node('S0', 0, 31.2, -0.6, door=True)
    hall.node('SE', bay_cx(13), 31.2, -0.6, door=True)
    for i in range(BAYS):
        hall.node('P%d' % i, bay_cx(i), 23.8, ZF + 0.02, *(['P%d' % (i - 1)] if i else []))
    for i, a in ((1, 'SW'), (7, 'S0'), (13, 'SE')):
        x = bay_cx(i)
        hall.node('T%d' % i, x, 28.2, ZF, a, 'P%d' % i)
        hall.node('Q%d' % i, x, 15.2, ZF + 0.05, 'P%d' % i)
        hall.node('A%d' % i, x, 11.9, z, 'Q%d' % i)
    marks = (1, 3, 5, 7, 9, 11, 13)
    for n, k in enumerate(marks):
        hall.node('F%d' % k, gap(k), 11.9, z, *(['F%d' % marks[n - 1]] if n else []))
        hall.node('N%d' % k, gap(k), 4.6, z, 'F%d' % k, *(['N%d' % marks[n - 1]] if n else []))
        hall.node('R%d' % k, gap(k), -6.0, z, 'N%d' % k)
    hall.links += [['A1', 'F1'], ['A7', 'F7'], ['A13', 'F13']]
    for i, kind in SHOPS.items():
        shop(s, hall, i, kind)
        hall.spot('stand', 'P%d' % i, bay_cx(i) + 1.7, 22.3, ZF + 0.02, 200, 'business')
    # bankers' tables in the nave
    for k in (4, 6, 8, 10, 12):
        x = COL_X0 + COL_PITCH * k + 2.375
        near = 'N%d' % (k + 1 if k + 1 in marks else k - 1)
        I.table(s, x - 1.1, x + 1.1, -0.6, 0.15, z, top='marble')
        goods(s, 'bank', x - 0.95, x + 0.95, -0.45, 0.0, z + 0.78)
        I.chest(s, x - 0.45, x + 0.45, -2.3, -1.75, z, 0.5)
        hall.spot('stand', near, x, -1.1, z, 0, 'bank', keep=1, via=hall._at(x + 1.7, -0.4, z))
        for d in (-0.55, 0.55):
            hall.spot('stand', near, x + d, 0.85, z, 180 - 12 * d, 'bank')
    # the auction: a block for the crier, and what is under the hammer
    xa = gap(1) - 1.4
    CE.box(s, xa - 1.9, xa - 0.7, 2.2, 3.6, z - 0.01, z + 0.5, 'timber')
    I.table(s, xa - 1.9, xa - 0.9, 4.4, 5.6, z)
    CE.drum(s, xa - 1.4, 4.8, 0.09, 0.2, z + 0.77, z + 1.15, 'bronze_gilt', 8)
    CE.drum(s, xa - 1.5, 5.3, 0.12, 0.1, z + 0.77, z + 1.05, 'bronze_dark', 8)
    I.chest(s, xa - 2.0, xa - 1.0, 0.4, 1.0, z)
    I.bench(s, xa - 1.9, xa - 1.4, -1.6, -0.2, z)
    for i in range(12):
        r, a = 2.6 + 1.0 * (i // 6), math.radians(-55 + 22 * (i % 6) + 9 * (i // 6))
        hall.spot('stand', 'N1', xa - 1.0 + r * math.cos(a), 2.9 + r * math.sin(a), z, 270 - math.degrees(a), 'auction')
    # benches between the columns of the nave, on its rear side
    for k in (3, 5, 7, 9, 11, 13):
        x = gap(k)
        I.bench(s, x - 1.2, x + 1.2, -7.7, -7.28, z)
        for d in (-0.75, 0.0, 0.75):
            hall.spot('sit', 'R%d' % k, x + d, -7.49, z, 0, 'business')
    for node, x, y, n in (('F3', gap(3), 12.9, 3), ('F5', gap(5) + 1.2, 12.6, 2), ('F9', gap(9), 12.7, 3), ('F11', gap(11) - 1, 12.6, 2), ('N3', gap(3) + 1.5, 6.2, 3),
                          ('N7', 0.0, 6.6, 3), ('N11', gap(11), 6.3, 2), ('N13', gap(13), 2.6, 3), ('R5', gap(5), -5.2, 2), ('R11', gap(11), -5.0, 3)):
        hall.group(node, x, y, z, n, 'business', 0.7, x)
    # lamps: beside the columns of the nave, and along the front wall
    for k in range(0, COL_N, 2):
        hall.stand(s, COL_X0 + k * COL_PITCH, NAVE_Y1 - 1.35, z, 2.0, 2.4)
        hall.stand(s, COL_X0 + k * COL_PITCH, NAVE_Y0 + 1.35, z, 2.0, 2.4)
    for k in (2, 5, 9, 12):
        hall.stand(s, COL_X0 + k * COL_PITCH, 13.9, z, 2.0, 2.2)
    for x in (-20.0, 0.0, 20.0):
        hall.stand(s, x, -13.8, z, 2.0, 2.2)
    people = hall.people('market', ['Visitor', 'Someone doing business in the Basilica Aemilia.'], [6.5, 18.5], [[6.5, 45], [8, 85], [12, 66], [15, 80], [17.5, 40]],
                         women=0.18, stay=dict(sit=[60, 240], stand=[20, 90]), radius=100, words=dict(
                             bank=['Man of money', 'A banker, a changer of coin or one of their clients, in the Basilica Aemilia.'],
                             shop=['Man of the shops', 'Someone selling or buying in the shops of the Basilica Aemilia.'],
                             auction=['Bidder', 'Someone at the auction in the Basilica Aemilia.']))
    return hall, people


def build_L1():
    s = Sink()
    podium(s)
    s.box(-HX, HX, YR0, YF1, ZF - 0.1, WALL_TOP, 'brick')
    s.box(-HALL_X, HALL_X, NAVE_Y0 - 0.65, NAVE_Y1 + 0.65, WALL_TOP, CLER, 'brick')
    ym = (NAVE_Y0 + NAVE_Y1) / 2
    extrude(s, [(NAVE_Y0 - 1.35, CLER - 0.2), (NAVE_Y1 + 1.35, CLER - 0.2), (ym, RIDGE)], -HALL_X - 1.6, HALL_X + 1.6,
            ['travertine', 'tile', 'tile'], 'brick', axis='x')
    s.box(-HX, HX, YF1, YT1, ZF - 0.1, WALL_TOP, 'tufa')
    s.box(-HX, HX, YA0, YA1, ZF - 0.1, ARC_TOP2 + 0.6, 'travertine')
    sec = [(9.6, B4), (YF1, 14.4), (YA1 + 0.2, 13.3), (YA1 + 0.2, 12.9), (YF1, 14.0), (9.6, B4 - 0.4)]
    extrude(s, sec, -HX - 0.4, HX + 0.4, 'tile', 'tufa', axis='x')
    for sx in (-1, 1):
        a, b = sorted((sx * HALL_X, sx * (HALL_X + 6.4)))
        s.box(a, b, -14.0, 14.0, ZF - 0.1, ZF + 8.4, 'marble')
    return s


# -------------------------------------------------------------------- blender
def srgb(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    v = PALETTE[key]
    m.diffuse_color = [srgb(((v >> 16) & 255) / 255), srgb(((v >> 8) & 255) / 255), srgb((v & 255) / 255), 1.0]
    return m


def make_object(name, sink, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(v[0], v[1] - YO, v[2]) for v in sink.V], [], sink.F)
    keys = [k for k in PALETTE if k in set(sink.M)]
    assert len(keys) <= 6, name + ': more than 6 palette keys'
    for k in keys:
        me.materials.append(material(k))
    idx = {k: n for n, k in enumerate(keys)}
    me.polygons.foreach_set('material_index', [idx[x] for x in sink.M])
    me.polygons.foreach_set('use_smooth', [False] * len(sink.F))
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.to_mesh(me)
    bm.free()
    me.validate()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    exp = bpy.data.collections.new('export')
    ref = bpy.data.collections.new('ref')
    sc.collection.children.link(exp)
    sc.collection.children.link(ref)
    near, fit = build_L0(), Sink()
    rooms(near)
    make_object(NAME + '_rooms', CE.split_rooms(near), exp)
    l0 = make_object(NAME + '_L0', near, exp)
    hall, people = exchange(fit)
    make_object(NAME + '_inside', fit, exp)                    # loaded by the game when one comes near
    I.write_json(HERE, NAME, hall, people)
    l1 = make_object(NAME + '_L1', build_L1(), exp)
    out = {}
    for ob in (l0, l1):
        ob.data.calc_loop_triangles()
        out[ob.name] = len(ob.data.loop_triangles)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'))
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB',
                              use_active_collection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_texcoords=False, export_normals=False,
                              export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)
    print('TRIS', out)


if __name__ == '__main__':
    main()
