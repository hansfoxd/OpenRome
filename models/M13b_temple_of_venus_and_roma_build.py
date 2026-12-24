"""M13b Temple of Venus and Roma (lm-0013).

    blender --background --factory-startup --python models/M13b_temple_of_venus_and_roma_build.py

Builds M13b_temple_of_venus_and_roma_L0 and _L1 in collection `export`, saves
the .blend and exports the .glb next to this script.
Origin: platform centre on the top surface (Z = 0). +Y is the Venus end (east-
south-east at heading 113.6), -Y the Roma end; +X is the Via Sacra side.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'M13b_temple_of_venus_and_roma'

# ---------------------------------------------------------------- dimensions
PX, PY, PLINTH = 50.0, 72.5, -9.0        # platform half-axes, buried foot
SX, SY, STY = 26.5, 55.0, 2.1            # stylobate half-axes and top
STEPS, RISE, TREAD = 7, 0.30, 0.35
SPACING = 5.0
RING_X, RING_Y = 22.5, 52.5              # outer column axes: 10 on the ends, 22 on the sides
INNER_Y = 47.5                           # second row on the ends
COL_BASE, COL_SHAFT, COL_CAP, COL_R = 0.9, 17.8, 2.2, 0.9
CAP_TOP = STY + COL_BASE + COL_SHAFT + COL_CAP   # 23.0
ENT_TOP, RIDGE = 26.3, 31.2
EX, EY = RING_X + 0.9, RING_Y + 0.9      # entablature half-axes
CX, CY = 13.5, 42.5                      # cella block half-axes (27 x 85)
WALL, REAR = 2.5, 1.5                    # cella wall, half of the shared rear wall
PORCH = 11.5
CELLA_FLOOR = STY + 1.5
# precinct colonnade: granite, double on the long sides, single on the ends
G_R, G_H, G_SP = 0.7, 10.0, 4.0
G_ROWS_X = (PX - 10.5, PX - 5.5)         # 39.5 and 44.5
G_ROW_Y = PY - 6.0
G_BEAM, G_WALL_TOP, G_ROOF_TOP = 10.8, 12.3, 12.5
GATE = 6.0                               # half-width of the propylaea gaps

PALETTE = {'marble': 0xeeeae0, 'travertine': 0xddd2bc, 'bronze': 0x9a7a3c, 'bronze_gilt': 0xd4af4e,
           'granite': 0x8c8f91, 'brick': 0xa8654a, 'tufa': 0x9c8a68,
           'painted_red': 0xa3402e, 'stucco_ochre': 0xcfa763, 'terracotta': 0xbf6b45}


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

    def box(s, x0, x1, y0, y1, z0, z1, mat, faces='fkbtlr'):
        # f front +Y, k back -Y, b bottom, t top, l left -X, r right +X
        if 'f' in faces: s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        if 'k' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        if 'b' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)
        if 't' in faces: s.add([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)
        if 'l' in faces: s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        if 'r' in faces: s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)

    def cyl(s, cx, cy, r, z0, z1, mat, n=10):
        pts = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            mid = ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0)
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], mid, mat)
        s.add([(p[0], p[1], z1) for p in pts], (0, 0, 1), mat)



def stair(s, frame, w, n, top, bottom, mat, rise=RISE, tread=TREAD, back=False):
    """Steps running along u from u = 0, top of step k at top - k * rise, across
    v in [-w/2, w/2]. frame(u, v, z) gives model coordinates."""
    o = frame(0, 0, 0); a = frame(1, 0, 0); b = frame(0, 1, 0)
    du = (a[0] - o[0], a[1] - o[1], 0); dv = (b[0] - o[0], b[1] - o[1], 0)
    hw = w / 2
    for k in range(1, n + 1):
        u0, u1, z = (k - 1) * tread, k * tread, top - k * rise
        zn = bottom if k == n else z - rise
        s.add([frame(u0, -hw, z), frame(u1, -hw, z), frame(u1, hw, z), frame(u0, hw, z)], (0, 0, 1), mat)
        s.add([frame(u1, -hw, zn), frame(u1, hw, zn), frame(u1, hw, z), frame(u1, -hw, z)], du, mat)
        for sv in (-1, 1):
            s.add([frame(u0, sv * hw, bottom), frame(u1, sv * hw, bottom), frame(u1, sv * hw, z), frame(u0, sv * hw, z)],
                  tuple(sv * c for c in dv), mat)
    if back:
        z = top - rise
        s.add([frame(0, -hw, bottom), frame(0, hw, bottom), frame(0, hw, z), frame(0, -hw, z)], tuple(-c for c in du), mat)


def cheeks(s, frame, w, n, top, bottom, mat, tread=TREAD, rise=RISE, t=0.8, up=0.9):
    """Side walls (cheeks) of a flight, t thick outside the steps, rising `up` above the nosings."""
    hw = w / 2
    L = n * tread
    o = frame(0, 0, 0); a = frame(1, 0, 0); b = frame(0, 1, 0)
    du = (a[0] - o[0], a[1] - o[1], 0); dv = (b[0] - o[0], b[1] - o[1], 0)
    ztop0, ztop1 = top + up, top - n * rise + up
    for sv in (-1, 1):
        v0, v1 = sv * hw, sv * (hw + t)
        nv = tuple(sv * c for c in dv)
        s.add([frame(0, v0, bottom), frame(L, v0, bottom), frame(L, v0, ztop1), frame(0, v0, ztop0)], tuple(-c for c in nv), mat)
        s.add([frame(0, v1, bottom), frame(L, v1, bottom), frame(L, v1, ztop1), frame(0, v1, ztop0)], nv, mat)
        s.add([frame(0, v0, ztop0), frame(L, v0, ztop1), frame(L, v1, ztop1), frame(0, v1, ztop0)], (0, 0, 1), mat)
        s.add([frame(L, v0, bottom), frame(L, v1, bottom), frame(L, v1, ztop1), frame(L, v0, ztop1)], du, mat)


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


def ring(s, ax, ay, bx, by, z, mat):
    """Flat ring between rectangles of half-axes (ax, ay) inside and (bx, by) outside."""
    s.add([(-bx, -by, z), (bx, -by, z), (bx, -ay, z), (-bx, -ay, z)], (0, 0, 1), mat)
    s.add([(-bx, ay, z), (bx, ay, z), (bx, by, z), (-bx, by, z)], (0, 0, 1), mat)
    s.add([(-bx, -ay, z), (-ax, -ay, z), (-ax, ay, z), (-bx, ay, z)], (0, 0, 1), mat)
    s.add([(ax, -ay, z), (bx, -ay, z), (bx, ay, z), (ax, ay, z)], (0, 0, 1), mat)


def column(s, x, y, z0, r, base, shaft, cap, top, mat):
    s.box(x - r - 0.2, x + r + 0.2, y - r - 0.2, y + r + 0.2, z0, z0 + base, mat, 'fktlr')
    s.cyl(x, y, r, z0 + base, z0 + base + shaft, mat)
    s.cyl(x, y, r + 0.2, z0 + base + shaft, z0 + base + shaft + cap * 0.6, mat)
    s.box(x - r - 0.35, x + r + 0.35, y - r - 0.35, y + r + 0.35, z0 + base + shaft + cap * 0.6, top, mat, 'fkblr')


def west_flight(s):
    """West approach: a paved landing 1.8 m below the platform (the forecourt level), then six steps
    of 0.30 rise and 0.37 tread up to the platform edge, 30 m wide, in line with the gate gap of the
    precinct end wall. Foot of the landing 20 m out, as before."""
    n, r, t, w = 6, 0.30, 0.37, 30.0
    zf, hw = -n * r, w / 2
    L = 20.0
    run = n * t
    fr = lambda u, v, z: (v, -PY - L + u, z)
    # landing: top at the forecourt level, closed on its west end and sides
    s.box(-hw, hw, -PY - L, -PY - run, PLINTH, zf, 'travertine', 'ktlr')
    for k in range(1, n + 1):
        u0 = L - run + (k - 1) * t
        u1 = u0 + t
        z = zf + k * r
        s.add([fr(u0, -hw, z), fr(u1, -hw, z), fr(u1, hw, z), fr(u0, hw, z)], (0, 0, 1), 'travertine')
        # riser faces west (-Y), toward the person climbing
        s.add([fr(u0, -hw, z - r), fr(u0, hw, z - r), fr(u0, hw, z), fr(u0, -hw, z)], (0, -1, 0), 'travertine')
        for sv in (-1, 1):
            s.add([fr(u0, sv * hw, PLINTH), fr(u1, sv * hw, PLINTH), fr(u1, sv * hw, z), fr(u0, sv * hw, z)], (sv, 0, 0), 'travertine')


def platform(s, detail=True):
    s.add([(-PX, -PY, 0), (PX, -PY, 0), (PX, PY, 0), (-PX, PY, 0)], (0, 0, 1), 'travertine')
    s.box(-PX, PX, -PY, PY, PLINTH, 0.0, 'travertine', 'fkl' + 'r')
    s.box(-PX, PX, -PY, PY, PLINTH, 0.0, 'tufa', 'b')
    if not detail:
        return
    # west flight, rising to the street by the arch; two flights down at the east corners
    west_flight(s)
    for sx in (-1, 1):
        fr = lambda u, v, z, sx=sx: (sx * 42.0 + v, PY + u, z)
        stair(s, fr, 8.0, 26, 0.0, PLINTH, 'marble')
        cheeks(s, fr, 8.0, 26, 0.0, PLINTH, 'marble')
    # solid marble-clad podium face toward the Colosseum: slabs between the flights,
    # a base-moulding band and a cornice course at the top (profile est.)
    for x0, x1 in ((-PX, -46.8), (-37.2, 37.2), (46.8, PX)):
        s.box(x0, x1, PY, PY + 0.15, PLINTH, 0.0, 'marble', 'fklr')
        s.box(x0, x1, PY, PY + 0.45, -0.9, 0.0, 'marble', 'fktlr')
        s.box(x0, x1, PY, PY + 0.3, -3.0, -2.4, 'marble', 'fktlr')


def stylobate(s):
    s.add([(-SX, -SY, STY), (SX, -SY, STY), (SX, SY, STY), (-SX, SY, STY)], (0, 0, 1), 'marble')
    for k in range(STEPS):
        ax, ay = SX + k * TREAD, SY + k * TREAD
        z = STY - k * RISE
        zn = z - RISE
        if k:
            ring(s, ax - TREAD, ay - TREAD, ax, ay, z, 'marble')
        # riser at the edge of this step's rectangle
        s.box(-ax, ax, -ay, ay, zn, z, 'marble', 'fklr')


def cellae(s):
    z0, z1 = CELLA_FLOOR, CAP_TOP
    # raised floor of the cella block with five steps down at each porch
    s.box(-CX, CX, -CY, CY, STY, z0, 'marble', 'fktlr')
    for sy in (-1, 1):
        stair(s, lambda u, v, z, sy=sy: (v, sy * (CY + u), z), 2 * CX - 1.0, 5, z0, STY, 'marble')
    ix = CX - WALL
    for sy in (-1, 1):
        lo, hi = sorted((sy * REAR, sy * CY))
        # long walls and antae: marble outside, brick inside the cella
        for sx in (-1, 1):
            x0, x1 = sorted((sx * ix, sx * CX))
            s.box(x0, x1, lo, hi, z0, z1, 'marble', ('r' if sx > 0 else 'l') + ('f' if sy > 0 else 'k'))
            s.box(x0, x1, lo, hi, z0, z1, 'painted_red', 'l' if sx > 0 else 'r')
        # front wall of the cella with its door, 6 wide and 12 high
        f0, f1 = sorted((sy * (CY - PORCH - WALL), sy * (CY - PORCH)))
        outer, inner = ('f', 'k') if sy > 0 else ('k', 'f')
        for x0, x1 in ((-ix, -3.0), (3.0, ix)):
            s.box(x0, x1, f0, f1, z0, z1, 'marble', outer + ('r' if x0 < 0 else 'l'))
            s.box(x0, x1, f0, f1, z0, z1, 'painted_red', inner)
        s.box(-3.0, 3.0, f0, f1, z0 + 12.0, z1, 'marble', outer + 'b')
        s.box(-3.0, 3.0, f0, f1, z0 + 12.0, z1, 'painted_red', inner)
        # the seated cult statue against the shared rear wall
        b0, b1 = sorted((sy * (REAR + 1.0), sy * (REAR + 7.0)))
        s.box(-3.5, 3.5, b0, b1, z0, z0 + 1.5, 'marble', 'fktlr')
        c0, c1 = sorted((sy * (REAR + 1.5), sy * (REAR + 6.0)))
        s.box(-2.8, 2.8, c0, c1, z0 + 1.5, z0 + 4.5, 'bronze', 'fktlr')
        d0, d1 = sorted((sy * (REAR + 1.5), sy * (REAR + 4.0)))
        s.box(-2.0, 2.0, d0, d1, z0 + 4.5, z0 + 9.0, 'marble', 'fktlr')
        s.box(-0.8, 0.8, sy * (REAR + 2.0) - 0.8, sy * (REAR + 2.0) + 0.8, z0 + 9.0, z0 + 10.5, 'marble', 'fktlr')
    s.box(-ix, ix, -REAR, REAR, z0, z1, 'painted_red', 'fk')


def peristyle(s):
    pts = []
    for i in range(10):
        x = -RING_X + i * SPACING
        pts += [(x, -RING_Y), (x, RING_Y)]
    for j in range(1, 21):
        y = -RING_Y + j * SPACING
        pts += [(-RING_X, y), (RING_X, y)]
    for i in range(1, 9):
        x = -RING_X + i * SPACING
        pts += [(x, -INNER_Y), (x, INNER_Y)]
    for x, y in pts:
        column(s, x, y, STY, COL_R, COL_BASE, COL_SHAFT, COL_CAP, CAP_TOP + 0.1, 'marble')
    return len(pts)


def roof(s, detail=True):
    if detail:
        s.box(-EX, EX, -EY, EY, CAP_TOP, ENT_TOP, 'marble', 'fkbtlr')
    o = 0.5
    extrude(s, [(-EX - o, ENT_TOP - 0.1), (EX + o, ENT_TOP - 0.1), (0.0, RIDGE)], -EY - o, EY + o,
            ['marble', 'bronze_gilt', 'bronze_gilt'], 'marble')
    if detail:
        # gilt-bronze tile ribs down the two slopes (profile est.)
        zb, xe = ENT_TOP - 0.1, EX + o
        for sx in (-1, 1):
            sec = [(sx * xe, zb), (0.0, RIDGE), (0.0, RIDGE + 0.2), (sx * xe, zb + 0.2)]
            y = -EY
            while y < EY - 0.3:
                extrude(s, sec, y, y + 0.3, 'bronze', 'bronze')
                y += 1.5


def precinct(s):
    # granite columns: two rows on each long side, one on each end
    for sx in (-1, 1):
        for rx in G_ROWS_X:
            for k in range(36):
                y = -PY + 2.5 + k * G_SP
                if abs(y) < GATE or y > PY - 2.0:
                    continue
                column(s, sx * rx, y, 0.0, G_R, 0.5, G_H - 1.5, 1.0, G_H + 0.1, 'granite')
    for sy in (-1, 1):
        for k in range(20):
            x = -38.0 + k * G_SP
            column(s, x, sy * G_ROW_Y, 0.0, G_R, 0.5, G_H - 1.5, 1.0, G_H + 0.1, 'granite')
    # long sides: back wall (sunk into the roof block) with the propylaea gap, and one
    # closed block for beam and lean-to roof, its underside the walk ceiling
    x_in = G_ROWS_X[0] - 0.9
    for sx in (-1, 1):
        w0, w1 = sorted((sx * (PX - 1.0), sx * PX))
        for y0, y1 in ((-PY, -GATE), (GATE, PY)):
            s.box(w0, w1, y0, y1, 0.0, G_H + 0.3, 'stucco_ochre', 'lrfk')
        sec = [(sx * x_in, G_H), (sx * PX, G_H), (sx * PX, G_ROOF_TOP), (sx * x_in, G_BEAM)]
        extrude(s, sec, -PY - 0.05, PY + 0.05, ['travertine', 'stucco_ochre', 'terracotta', 'travertine'], 'travertine')   # ends 5 cm proud of the end walls
    # ends: back wall with gaps for the stairs, and the same block running into the long ones
    y_in = G_ROW_Y - 0.9
    for sy in (-1, 1):
        w0, w1 = sorted((sy * (PY - 1.0), sy * PY))
        gaps = [(-46.0, -38.0), (38.0, 46.0)] if sy > 0 else [(-15.0, 15.0)]
        edges = sorted(set([-x_in, x_in] + [max(-x_in, min(x_in, v)) for g in gaps for v in g]))
        for a, b in zip(edges, edges[1:]):
            if any(g0 <= a and b <= g1 for g0, g1 in gaps):
                continue
            s.box(a, b, w0, w1, 0.0, G_H + 0.3, 'marble' if sy > 0 else 'stucco_ochre', 'fklr')
            if sy > 0:
                # portico back wall on the Colosseum side: marble, pilasters on the column
                # spacing, projecting cornice (all est.)
                s.box(a, b, PY - 1.6, PY + 0.5, G_H - 0.6, G_H + 0.1, 'marble', 'fktlr')
                for k in range(20):
                    px = -38.0 + k * G_SP
                    if a + 0.4 <= px <= b - 0.4:
                        s.box(px - 0.4, px + 0.4, PY - 1.3, PY - 1.0, 0.0, G_H - 0.6, 'marble', 'fktlr')
                        s.box(px - 0.4, px + 0.4, PY, PY + 0.3, 0.0, G_H - 0.6, 'marble', 'fktlr')
        yo = sy * (PY - 0.05)                     # 5 cm behind the wall's face, which runs up in front of it
        sec = [(sy * y_in, G_H), (yo, G_H), (yo, G_ROOF_TOP), (sy * y_in, G_BEAM)]
        extrude(s, sec, -x_in - 1.0, x_in + 1.0, ['travertine', 'stucco_ochre', 'terracotta', 'travertine'], 'travertine', axis='x', caps=(False, False))
        if sy > 0:
            # tile ribs down the portico roof
            rs = [(sy * y_in, G_BEAM), (sy * PY, G_ROOF_TOP), (sy * PY, G_ROOF_TOP + 0.2), (sy * y_in, G_BEAM + 0.2)]
            x = -x_in
            while x < x_in - 0.3:
                extrude(s, rs, x, x + 0.3, 'brick', 'brick', axis='x')
                x += 1.2


def build_L0():
    s = Sink()
    platform(s)
    stylobate(s)
    cellae(s)
    n = peristyle(s)
    roof(s)
    precinct(s)
    print('TEMPLE COLUMNS', n)
    return s


def build_L1():
    s = Sink()
    platform(s, detail=False)
    s.box(-SX, SX, -SY, SY, 0.0, STY, 'marble', 'fktlr')
    s.box(-EX, EX, -EY, EY, STY, ENT_TOP, 'marble', 'fktlr')
    roof(s, detail=False)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (PX - 6.0), sx * PX))
        s.box(x0, x1, -PY, PY, 0.0, G_WALL_TOP, 'stucco_ochre', 'fktlr')
    for sy in (-1, 1):
        y0, y1 = sorted((sy * (PY - 6.0), sy * PY))
        s.box(-PX + 5.0, PX - 5.0, y0, y1, 0.0, G_WALL_TOP - 0.3, 'stucco_ochre', 'fkt')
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
