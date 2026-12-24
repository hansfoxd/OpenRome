"""lm-0025 Templum Pacis.

    blender --background --factory-startup --python models/lm-0025_templum_pacis_build.py

Builds lm-0025_templum_pacis_L0 and _L1 in collection `export`, saves the .blend and
exports the .glb next to this script.
Origin: centre of the precinct on the court floor (Z = 0 is the ground).
+Y is the front and points north-west on the plan (heading 322): the entrance wall is at
+Y, the aedes and its flanking halls stand against the rear wall at -Y (south-east).
+X points north-east along the entrance wall (the Forum of Nerva side), -X south-west
(towards the Basilica Aemilia and the Via Sacra; the Forma Urbis hall is there).
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_cella as CE

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0025_templum_pacis'

# ---------------------------------------------------------------- dimensions
PX, PY = 67.5, 55.0          # outer half-sides: 135 (X) by 110 (Y) before the court is deepened (DEEP)
DEEP, DEEP_Y = 27.0, 47.0    # the court is 27 m deeper: everything in front of Y = 47 stands 27 m further forward, so the
                             # precinct is 135 by 144 m, from the wall of the Forum of Nerva to the hall of SS. Cosma e Damiano
PROP_X, PROP_D, PROP_F = 13.0, 5.2, 0.9          # entrance porch: half width, depth in front of the wall, floor
PROP_COLS = [-11.4, -8.0, -4.6, 4.6, 8.0, 11.4]   # six columns, the middle bay wide for the gate
PROP_CD, PROP_CH = 1.2, 11.0                     # shaft diameter and total height (est.)
WT = 2.4                     # precinct wall thickness
XI, YI = PX - WT, PY - WT    # inner faces 65.1 and 52.6
FL = 0.10                    # court floor (sand)
PF = 0.35                    # portico and hall floors
RISE, TREAD = 0.3, 0.4
COLD, COLH = 0.9, 9.6        # portico column: shaft diameter, total height from the floor
BEAM0, BEAM1 = 9.95, 11.15   # architrave
ROOF0, ROOF1 = 11.1, 11.9    # flat portico roof slab
CX = 55.5                    # side colonnade line (|X|)
CY_REAR, CY_FRONT = -28.4, 50.0   # rear-range colonnade and front colonnade lines
# aedes (central aula + pronaos)
AU_X = 16.8                  # aula outer half-width
AU_H = 21.0
POD_X, POD_Y0, POD_Y1, POD_H = 18.5, -33.0, -21.5, 2.4
ACOL_D, ACOL_H = 1.8, 14.6   # colossal columns
ACOL_X = [-13.5, -8.1, -2.7, 2.7, 8.1, 13.5]
ACOL_Y = -24.3
# halls and rooms: (name, x0, x1, wall height); mirrored on -X
HALL = (16.8, 42.0, 16.0)    # library (+X) and Forma Urbis hall (-X)
ROOM = (42.0, 55.5, 13.0)
FRONT_Y0, FRONT_Y1 = -35.4, -33.0   # front wall of the rear range

PALETTE = {'brick': 0xa8654a, 'travertine': 0xddd2bc, 'marble': 0xeeeae0,
           'sand': 0xd9c48f, 'water': 0x5f7f86, 'tile': 0xb06a48, 'foliage_box': 0x3e5934}

class Sink:
    def __init__(s):
        s.V, s.F, s.M = [], [], []

    raw = False   # True while a part is given in final coordinates (the long colonnades and the garden)

    def add(s, pts, hint, mat):
        if not s.raw:
            pts = [(p[0], p[1] + (DEEP if p[1] > DEEP_Y else 0.0), p[2]) for p in pts]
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

    def box(s, x0, x1, y0, y1, z0, z1, mat, faces=None, top=None, flat=False):
        """Closed box (the `faces` argument is kept for the old calls and ignored). Each box is
        grown by 0 to 12 cm in a repeating pattern, so that butting walls overlap instead of
        sharing planes, edges and corners (the converter welds at 1 cm)."""
        s.n = getattr(s, 'n', 0) + 1
        e = 0.04 * ((s.n * 7) % 4)
        x0, x1, y0, y1, z0, z1 = x0 - e, x1 + e, y0 - e, y1 + e, z0 - e, z1 + e
        z1 -= e if flat else 0.0      # flat: the top stays where it is put, for floors at the head of a stair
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



def extrude(s, sec, a0, a1, mats, cap, axis='y', caps=(True, True)):
    """Closed prism: the polygon `sec` of (across, z) points run along `axis`
    from a0 to a1. mats[i] colours the face on edge i; `cap` the two ends."""
    area = sum(sec[i][0] * sec[(i + 1) % len(sec)][1] - sec[(i + 1) % len(sec)][0] * sec[i][1] for i in range(len(sec)))
    if area < 0:
        if isinstance(mats, list):
            mats = [mats[(len(sec) - 2 - j) % len(sec)] for j in range(len(sec))]
        sec = sec[::-1]
    def P(c, a, z):
        return (c, a, z) if axis == 'y' else (a, c, z)
    def H(c, a, z):
        return (c, a, z) if axis == 'y' else (a, c, z)
    n = len(sec)
    for i in range(n):
        (c0, z0), (c1, z1) = sec[i], sec[(i + 1) % n]
        m = mats[i] if isinstance(mats, list) else mats
        s.add([P(c0, a0, z0), P(c1, a0, z1), P(c1, a1, z1), P(c0, a1, z0)], H(z1 - z0, 0, c0 - c1), m)
    if caps[0]:
        s.add([P(c, a0, z) for c, z in sec], H(0, -1, 0), cap)
    if caps[1]:
        s.add([P(c, a1, z) for c, z in sec], H(0, 1, 0), cap)


def prism(s, pts, z0, z1, mat, top=None, bottom=False):
    """Upright prism on a 2D polygon (any winding); sides, top and optional bottom."""
    area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    if area < 0:
        pts = pts[::-1]
    n = len(pts)
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        s.add([(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], (by - ay, ax - bx, 0), mat)
    if top is not False:
        s.add([(x, y, z1) for x, y in pts], (0, 0, 1), top or mat)
    if bottom:
        s.add([(x, y, z0) for x, y in pts], (0, 0, -1), mat)


def stair(s, frame, w, n, top, bottom, mat, first_riser=False):
    """Steps running outwards along u from u = 0, top of step k at top - k * RISE,
    across v in [-w/2, w/2]. frame(u, v, z) gives model coordinates."""
    out = frame(1, 0, 0); o = frame(0, 0, 0)
    du = (out[0] - o[0], out[1] - o[1], 0)
    side = frame(0, 1, 0); dv = (side[0] - o[0], side[1] - o[1], 0)
    hw = w / 2
    for k in range(1, n + 1):
        u0, u1, z = (k - 1) * TREAD, k * TREAD, top - k * RISE
        zn = bottom if k == n else z - RISE
        s.add([frame(u0, -hw, z), frame(u1, -hw, z), frame(u1, hw, z), frame(u0, hw, z)], (0, 0, 1), mat)
        s.add([frame(u1, -hw, zn), frame(u1, hw, zn), frame(u1, hw, z), frame(u1, -hw, z)], du, mat)
        for sv in (-1, 1):
            s.add([frame(u0, sv * hw, bottom), frame(u1, sv * hw, bottom), frame(u1, sv * hw, z), frame(u0, sv * hw, z)],
                  tuple(sv * c for c in dv), mat)
    if first_riser:
        s.add([frame(0, -hw, top - RISE), frame(0, hw, top - RISE), frame(0, hw, top), frame(0, -hw, top)], du, mat)



# ---------------------------------------------------------------- helpers
def wall_x(s, x0, x1, y0, y1, h, gaps=(), mat='brick'):
    """Wall along X from x0 to x1 (thickness y0..y1), height h; gaps = [(a, b, top)] doorways."""
    cur = x0
    for a, b, gt in sorted(gaps):
        if a > cur:
            s.box(cur, a, y0, y1, 0.0, h, mat, 'fkrtl')
        s.box(a, b, y0, y1, gt, h, mat, 'fkbt')
        cur = b
    if x1 > cur:
        s.box(cur, x1, y0, y1, 0.0, h, mat, 'fkrtl')


def wall_y(s, x0, x1, y0, y1, h, gaps=(), mat='brick'):
    """Wall along Y from y0 to y1 (thickness x0..x1), height h; gaps = [(a, b, top)] doorways."""
    cur = y0
    for a, b, gt in sorted(gaps):
        if a > cur:
            s.box(x0, x1, cur, a, 0.0, h, mat)
        s.box(x0, x1, a, b, gt, h, mat)
        cur = b
    if y1 > cur:
        s.box(x0, x1, cur, y1, 0.0, h, mat)


def column(s, cx, cy, z0, d, h, n=10):
    pw = d * 0.8
    s.box(cx - pw, cx + pw, cy - pw, cy + pw, z0, z0 + 0.4, 'travertine', 'fkblr' + 't')
    s.cyl(cx, cy, d / 2, z0 + 0.35, z0 + h - 0.5, 'marble', n)
    cw = d * 0.75
    s.box(cx - cw, cx + cw, cy - cw, cy + cw, z0 + h - 0.6, z0 + h, 'marble', 'fkblr' + 't')


def gable(s, x0, x1, y0, y1, z, rise, over=0.4):
    """Gabled roof, ridge along Y, sitting on walls whose tops are at z (sunk 0.1)."""
    extrude(s, [(x0 - over, z - 0.1), (x1 + over, z - 0.1), ((x0 + x1) / 2, z + rise)], y0, y1,
            ['travertine', 'tile', 'tile'], 'brick')


# ---------------------------------------------------------------- precinct
def court(s):
    s.box(-PX + 0.05, PX - 0.05, -PY + 0.05, PY - 0.05, 0.0, FL, 'sand', 'tfklr')      # 5 cm inside the walls' outer faces
    # central axis and cross path (travertine plates 5 cm proud of the sand)
    z = FL + 0.05
    s.add([(-3, -18.6, z), (3, -18.6, z), (3, YI - 0.5, z), (-3, YI - 0.5, z)], (0, 0, 1), 'travertine')
    s.add([(-CX, 5.0, z), (CX, 5.0, z), (CX, 11.0, z), (-CX, 11.0, z)], (0, 0, 1), 'travertine')


def walls(s, lod0=True):
    # rear wall in steps: end strips, rooms, halls, aula
    bounds = [(-PX, -CX, 14.0), (-CX, -HALL[1], ROOM[2]), (-HALL[1], -AU_X, HALL[2]), (-AU_X, AU_X, AU_H),
              (AU_X, HALL[1], HALL[2]), (HALL[1], CX, ROOM[2]), (CX, PX, 14.0)]
    for a, b, h in bounds:
        s.box(a, b, -PY, -YI, 0.0, h, 'brick', 'fkrtl')
    # side walls of the precinct
    s.box(XI, PX, -YI, YI, 0.0, 14.0, 'brick')
    # south-west wall: a side door for the lane from the Via Sacra, 4.4 m wide
    wall_y(s, -PX, -XI, -YI, YI, 14.0, gaps=[(-16.2, -11.8, 6.5)])
    # front wall with the gate
    wall_x(s, -PX, PX, YI, PY, 15.0, gaps=[(-10.2, -6.8, 6.0), (-4.0, 4.0, 10.5), (6.8, 10.2, 6.0)])
    s.box(-8.0, 8.0, YI, PY, 15.0, 18.4, 'travertine', 'fkt')
    s.box(-8.4, 8.4, YI - 0.3, PY + 0.3, 14.6, 15.05, 'travertine', 'fkblr' + 't')
    # the three gates: a threshold, and a step up to the floor of the porch, which lies 0.55 m higher
    for a, b in ((-10.2, -6.8), (-4.0, 4.0), (6.8, 10.2)):
        s.box(a + 0.02, b - 0.02, PY - 0.75, PY + 0.3, 0.0, (PF + PROP_F) / 2, 'travertine', flat=True)
    # string course round the walls outside, on the sides and front (cornice at 12.6)
    for sx in (-1, 1):
        s.box(min(sx * PX, sx * (PX + 0.4)), max(sx * PX, sx * (PX + 0.4)), -PY, PY, 12.2, 13.0, 'travertine')


def propylon(s, detail=True):
    """The entrance porch on the Argiletum side (est., from the columned front the excavations of 1998-2000 found):
    six Corinthian columns of pink granite read as marble here, on three steps, with a pediment against the precinct wall."""
    y0, y1 = PY + 0.2, PY + PROP_D
    s.box(-PROP_X, PROP_X, y0, y1, 0.0, PROP_F, 'travertine', flat=True)
    stair(s, lambda u, v, z: (v, y1 + u, z), 2 * PROP_X, 3, PROP_F, 0.0, 'travertine')
    if detail:
        for x in PROP_COLS:
            column(s, x, y1 - 1.3, PROP_F, PROP_CD, PROP_CH)
    else:
        for sx in (-1, 1):
            s.box(min(sx * 4.0, sx * 12.0), max(sx * 4.0, sx * 12.0), y1 - 1.9, y1 - 0.7, PROP_F, PROP_F + PROP_CH, 'marble')
    z0 = PROP_F + PROP_CH
    s.box(-PROP_X + 0.5, PROP_X - 0.5, y0, y1 - 0.4, z0, z0 + 1.8, 'marble')
    extrude(s, [(-PROP_X, z0 + 1.7), (PROP_X, z0 + 1.7), (0.0, z0 + 5.3)], y0 + 0.1, y1,
            ['travertine', 'tile', 'tile'], 'marble')


def porticoes(s):
    # floors
    s.box(CX, XI + 0.2, -YI, YI, 0.0, PF, 'travertine', 'ftk')
    s.box(-XI - 0.2, -CX, -YI, YI, 0.0, PF, 'travertine', 'ftk')
    s.box(-CX, CX, 49.4, YI, 0.0, PF, 'travertine', 'ftlr')
    for sx in (-1, 1):
        s.box(min(sx * 19.5, sx * CX), max(sx * 19.5, sx * CX), -33.0, -27.8, 0.0, PF, 'travertine', 'ftlr')
    # side colonnades
    nside = 22 + int(round(DEEP / 3.56))
    ys = [CY_REAR + (CY_FRONT + DEEP - CY_REAR) * k / float(nside) for k in range(nside + 1)]
    s.raw = True
    for sx in (-1, 1):
        for y in ys:
            column(s, sx * CX, y, PF, COLD, COLH)
    s.raw = False
    # front colonnade, the centre column left out for the gate
    for k in range(1, 30):
        if k == 15:
            continue
        column(s, -CX + 3.7 * k, CY_FRONT, PF, COLD, COLH)
    # rear-range colonnades
    for sx in (-1, 1):
        for k in range(10):
            column(s, sx * (21.0 + 3.45 * k), CY_REAR, PF, COLD, COLH)
    # architraves
    for sx in (-1, 1):
        x0, x1 = sorted((sx * 54.6, sx * 56.4))
        s.box(x0, x1, CY_REAR - 0.6, 49.7, BEAM0, BEAM1, 'marble', 'fkblr' + 't')
        xa, xb = sorted((sx * 19.9, sx * 54.6))
        s.box(xa, xb, CY_REAR - 0.6, CY_REAR + 0.6, BEAM0, BEAM1, 'marble', 'fkbt')
    s.box(-56.4, 56.4, 49.4, 50.6, BEAM0, BEAM1, 'marble', 'fkblr' + 't')
    # flat roofs
    def slab(x0, x1, y0, y1):
        s.box(x0, x1, y0, y1, ROOF0, ROOF1, 'travertine', top='tile')
    slab(54.6, 65.4, -52.9, 52.9)
    slab(-65.4, -54.6, -52.9, 52.9)
    slab(-54.6, 54.6, 49.4, 52.9)
    slab(19.5, 54.6, -33.3, -27.75)
    slab(-54.6, -19.5, -33.3, -27.75)
    # pilasters on the inner face of the side walls, on a 7 m module
    for sx in (-1, 1):
        for k in range(11):
            y = -24.0 + 7.0 * k + 0.0
            x0, x1 = sorted((sx * 64.7, sx * (XI + 0.1)))
            s.box(x0, x1, y - 0.5, y + 0.5, PF, 9.6, 'travertine', 'fkbt' + ('l' if sx > 0 else 'r'))
            s.box(x0 - 0.1 if sx > 0 else x0, x1 if sx > 0 else x1 + 0.1, y - 0.65, y + 0.65, 9.2, 9.6, 'travertine', 'fkbt')


def rooms(s):
    """Rear range: central aula, the two halls, the two end rooms."""
    for sx in (-1, 1):
        # end room (x from HALL[1] to CX): front wall with door, floor, roof
        a, b = sorted((sx * ROOM[0], sx * ROOM[1]))
        s.box(a + 0.05, b - 0.05, -YI, FRONT_Y1 - 0.05, 0.0, PF, 'travertine', 'fkt')
        c = (a + b) / 2
        wall_x(s, a, b, FRONT_Y0, FRONT_Y1, ROOM[2], gaps=[(c - 2.0, c + 2.0, 8.5)])
        e0, e1 = sorted((sx * (CX - WT), sx * CX))
        s.box(e0, e1, -YI, FRONT_Y0, 0.0, ROOM[2], 'brick', 'fkrtl')
        gable(s, a, b, -PY, FRONT_Y1 + 0.3, ROOM[2], 3.4, over=0.0)
        # hall: front wall with door, outer wall, floor, roof
        a, b = sorted((sx * HALL[0], sx * HALL[1]))
        s.box(a + 0.05, b - 0.05, -YI, FRONT_Y1 - 0.05, 0.0, PF, 'travertine', 'fkt')
        c = (a + b) / 2
        wall_x(s, a, b, FRONT_Y0, FRONT_Y1, HALL[2], gaps=[(c - 3.5, c + 3.5, 11.0)])
        e0, e1 = sorted((sx * (HALL[1] - WT), sx * HALL[1]))
        s.box(e0, e1, -YI, FRONT_Y0, 0.0, HALL[2], 'brick', 'fkrtl')
        gable(s, a, b, -PY, FRONT_Y1 + 0.3, HALL[2], 4.8, over=0.0)
    # Forma Urbis (-X hall): the plan, 18.1 by 13 m, hung 0.9 m above the floor on the rear wall
    cx = -(HALL[0] + HALL[1]) / 2
    s.box(cx - 9.05, cx + 9.05, -YI, -YI + 0.15, 0.9, 13.9, 'marble', 'fktlr')
    s.box(cx - 9.45, cx + 9.45, -YI, -YI + 0.1, 0.5, 0.9, 'travertine', 'fktlr')
    s.box(cx - 9.45, cx + 9.45, -YI, -YI + 0.1, 13.9, 14.3, 'travertine', 'fktlr')
    # aula of the goddess: side walls, front wall with the great door, apse poche, gable roof
    for sx in (-1, 1):
        a, b = sorted((sx * (AU_X - WT), sx * AU_X))
        s.box(a, b, -YI, FRONT_Y0, 0.0, AU_H, 'brick', 'fkrtl')
    s.box(-AU_X, AU_X, -YI, FRONT_Y1 + 0.2, 0.0, POD_H - 0.05, 'travertine', 'fkt', flat=True)     # level with the porch
    wall_x(s, -AU_X, AU_X, FRONT_Y0, FRONT_Y1, AU_H, gaps=[(-4.5, 4.5, 13.5)])
    R, YC = 9.0, -YI + 9.0
    for sx in (-1, 1):
        pts = [(sx * 0.05, -YI)] + [(sx * R * math.sin(math.pi / 2 * i / 8), YC - R * math.cos(math.pi / 2 * i / 8)) for i in range(1, 9)]
        pts += [(sx * (AU_X - WT), YC), (sx * (AU_X - WT), -YI)]
        prism(s, pts, 0.0, AU_H, 'brick', top='brick')
    # cult statue base and the Pax statue block
    s.box(-3.5, 3.5, -YI + 1.0, -YI + 5.5, POD_H - 0.1, POD_H + 1.2, 'marble', 'fkbt' + 'lr')
    CE.enthroned(s, 0.0, -YI + 3.2, POD_H + 1.15, 6.4, 'marble', 'travertine')
    gable(s, -AU_X, AU_X, -PY, FRONT_Y1 + 0.3, AU_H, 5.8, over=0.0)


def pronaos(s, detail=True):
    s.box(-POD_X - 0.3, POD_X + 0.3, POD_Y0, POD_Y1 + 0.3, 0.0, 0.6, 'travertine', 'fkblr' + 't')
    s.box(-POD_X, POD_X, POD_Y0, POD_Y1 + 0.3, 0.6, POD_H, 'travertine', 'fkblr' + 't', flat=True)
    stair(s, lambda u, v, z: (v, POD_Y1 + 0.3 + u, z), 24.0, 7, POD_H, 0.0, 'travertine')
    cols = [(x, ACOL_Y) for x in ACOL_X] + [(sx * 13.5, ACOL_Y - 5.4) for sx in (-1, 1)]
    for cx, cy in cols:
        s.box(cx - 1.5, cx + 1.5, cy - 1.5, cy + 1.5, POD_H, POD_H + 0.5, 'marble', 'fkbt' + 'lr')
        s.cyl(cx, cy, ACOL_D / 2, POD_H + 0.45, POD_H + ACOL_H - 0.9, 'marble', 10)
        s.box(cx - 1.35, cx + 1.35, cy - 1.35, cy + 1.35, POD_H + ACOL_H - 1.0, POD_H + ACOL_H, 'marble', 'fkbt' + 'lr')
    z0 = POD_H + ACOL_H
    s.box(-15.6, 15.6, POD_Y0, ACOL_Y + 1.6, z0, z0 + 2.6, 'marble', 'fkblr' + 't')
    ze = z0 + 2.6
    o = 0.4
    extrude(s, [(-16.2 - o, ze - 0.1), (16.2 + o, ze - 0.1), (0.0, ze + 3.9)], POD_Y0, ACOL_Y + 1.6 + o,
            ['travertine', 'tile', 'tile'], 'marble')
    # altar in front of the steps, on the axis
    s.box(-1.6, 1.6, -15.2, -13.2, FL + 0.05, FL + 1.55, 'marble', 'fkt' + 'lr')
    s.box(-1.9, 1.9, -15.5, -12.9, FL + 0.05, FL + 0.45, 'travertine', 'fkt' + 'lr')


def garden(s):
    s.raw = True
    h = 0.45
    z = FL
    def bed(x0, x1, y0, y1):
        # box() grows each box by up to 12 cm, so the planting sits 0.16 m above the nominal
        # kerb top: clear of the grown top face (no coplanar surfaces, no z-fighting)
        s.box(x0, x1, y0, y1, z, h, 'travertine', 'fklr' + 'k')
        s.add([(x0 + 0.5, y0 + 0.5, h + 0.16), (x1 - 0.5, y0 + 0.5, h + 0.16), (x1 - 0.5, y1 - 0.5, h + 0.16),
               (x0 + 0.5, y1 - 0.5, h + 0.16)], (0, 0, 1), 'foliage_box')
    for sx in (-1, 1):
        for (ya, yb, rows) in ((-24.0, 4.5, 2), (11.5, 45.5 + DEEP, 4)):
            nx, gap = 3, 2.5
            bw = (46.0 - gap * (nx - 1)) / nx
            bd = ((yb - ya) - gap * (rows - 1)) / rows
            for i in range(nx):
                for j in range(rows):
                    x0 = 5.0 + i * (bw + gap)
                    y0 = ya + j * (bd + gap)
                    a, b = sorted((sx * x0, sx * (x0 + bw)))
                    bed(a, b, y0, y0 + bd)
    # four fountain podia with a basin stone on the axis, and statue bases along the cross path
    for sx in (-1, 1):
        for y in (-4.0, 28.0, 62.0):
            cx = sx * 9.0
            s.cyl(cx, y, 2.0, FL + 0.05, FL + 0.55, 'travertine', 16)      # the basin, brim full
            s.cyl(cx, y, 1.75, FL + 0.5, FL + 0.6, 'water', 16)
            s.cyl(cx, y, 0.9, FL + 0.5, FL + 2.4, 'marble', 10)
        for x in (24.0, 40.0):
            s.box(sx * x - 0.9, sx * x + 0.9, 7.1, 8.9, FL + 0.05, FL + 1.3, 'travertine', 'fkt' + 'lr')
            s.box(sx * x - 0.5, sx * x + 0.5, 7.5, 8.5, FL + 1.25, FL + 3.4, 'marble', 'fkt' + 'lr')
    s.raw = False


def build_L0():
    s = Sink()
    court(s)
    walls(s)
    propylon(s)
    porticoes(s)
    rooms(s)
    pronaos(s)
    garden(s)
    return s


def build_L1():
    s = Sink()
    court(s)
    s.box(-PX, PX, -PY, -YI, 0.0, 14.0, 'brick', 'fkrtl')
    s.box(-PX, -XI, -YI, YI, 0.0, 14.0, 'brick', 'fkrtl')
    s.box(XI, PX, -YI, YI, 0.0, 14.0, 'brick', 'fkrtl')
    wall_x(s, -PX, PX, YI, PY, 15.0, gaps=[(-10.2, -6.8, 6.0), (-4.0, 4.0, 10.5), (6.8, 10.2, 6.0)])
    for sx in (-1, 1):
        a, b = sorted((sx * CX, sx * XI))
        s.box(a, b, -YI, YI, 0.0, ROOF1, 'travertine', 'fkblr' + 't')
    s.box(-CX, CX, 49.4, YI, 0.0, ROOF1, 'travertine', 'fkblr' + 't')
    s.box(-CX, CX, -YI, FRONT_Y1, 0.0, 16.0, 'brick', 'fkblr' + 't')
    s.box(-AU_X, AU_X, -YI, FRONT_Y1, 16.0, AU_H, 'brick', 'fkblr' + 't')
    s.box(-POD_X, POD_X, POD_Y0, POD_Y1, 0.0, POD_H, 'travertine', 'fkblr' + 't')
    s.box(-15.6, 15.6, POD_Y0, ACOL_Y + 1.6, POD_H, POD_H + ACOL_H + 2.6, 'marble', 'fkblr' + 't')
    propylon(s, False)
    return s


def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    h = PALETTE[key]
    m.diffuse_color = (srgb((h >> 16) & 255), srgb((h >> 8) & 255), srgb(h & 255), 1.0)
    return m


def make_object(name, sink, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in sink.V], [], sink.F)
    keys = [k for k in PALETTE if k in set(sink.M)]
    for k in keys:
        me.materials.append(material(k))
    idx = {k: n for n, k in enumerate(keys)}
    me.polygons.foreach_set('material_index', [idx[x] for x in sink.M])
    me.polygons.foreach_set('use_smooth', [False] * len(sink.F))
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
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
    l0 = make_object(NAME + '_L0', build_L0(), exp)
    l1 = make_object(NAME + '_L1', build_L1(), exp)
    l1.hide_viewport = True
    out = {}
    for ob in (l0, l1):
        ob.data.calc_loop_triangles()
        out[ob.name] = len(ob.data.loop_triangles)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'))
    for o in bpy.data.objects:
        o.hide_set(False)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    try:
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB',
                                  use_active_collection=True, export_yup=True, export_apply=True,
                                  export_materials='EXPORT', export_texcoords=False, export_normals=False,
                                  export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
                                  export_animations=False, export_draco_mesh_compression_enable=False,
                                  use_visible=False)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB',
                                  use_active_collection=True, export_yup=True)
    print('TRIS', out)


if __name__ == '__main__':
    main()
