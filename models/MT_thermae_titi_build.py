"""lm-0021 Thermae Titi (Baths of Titus).

    blender --background --factory-startup --python models/MT_thermae_titi_build.py

Builds MT_thermae_titi_L0 and _L1 in collection `export`, saves the .blend and
exports the .glb next to this script. Two more objects go with them: _inside, what
stands in the rooms, which convert.py writes to data/interiors/ for the game to load
when one comes near, and _rooms, boxes round the rooms for the shading. The way
points and places of the people, the lamps and the steam go to
MT_thermae_titi_inside.json, which convert.py adds to that file.
Origin: complex centre on the terrace (Z = 0); +Y is north (heading 0), the
bath block on the north half, the terrace and its stair to the south.
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import bpy, bmesh
from mathutils import Vector
import lm_halls as H
import lm_cella as cella

NAME = 'MT_thermae_titi'

# ---------------------------------------------------------------- dimensions
HX, Y_S, Y_N, Y_BLOCK = 52.5, -60.0, 60.0, 4.0   # footprint 105 x 120; bath block north of Y 4
BASE = -21.0                     # retaining base under the terrace
WALL_T, WALL_N, WALL_SIDE = 1.5, 14.0, 12.0
PARAPET = 1.2
ROOM_H = 9.0
# south face arcade of blind arches, 5 wide on a 7 m module
ARC_W, ARC_MOD, ARC_SILL, ARC_SPRING, ARC_DEPTH = 5.0, 7.0, -8.0, -4.5, 1.5
# stair down the south slope, from the terrace to the forecourt on the street below. The two levels are not typed here:
# they are read from the plan (the pad of lm-0021 and the level of the forecourt fp-0037), which the ground tools hold
# the ground and the streets to, so the stair, the paving and the ground cannot drift apart. `tools/check.js` walks it.
# From the top: three flights with two landings between, the porch, then FRONT_N steps down to the paving.
def plan_record(kind, rid):
    text = open(os.path.join(HERE, '..', 'data', 'city', kind + '.js'), encoding='utf-8').read()
    return next(r for r in json.loads(text[text.index(',') + 1:text.rindex(')')]) if r['id'] == rid)


PAVING = 0.03                     # a square's paving lies this far over its level (src/world/squares.js TOP)
DESCENT = plan_record('landmarks', 'lm-0021')['pad']['level'] - plan_record('footprints', 'fp-0037')['level'] - PAVING
FLIGHTS, ST_TREAD, LANDING = (34, 33, 33), 0.29, 3.5
FRONT_N, FRONT_RISE, FRONT_TREAD = 5, 0.18, 0.32
ST_RISE = (DESCENT - FRONT_N * FRONT_RISE) / sum(FLIGHTS)
assert 0.15 <= ST_RISE <= 0.2, 'change FLIGHTS: risers of %.3f m' % ST_RISE
CHEEK_T, CHEEK_H = 1.2, 1.2       # stair cheek wall thickness; parapet height above the step line
# lower vestibule at the stair foot, three arched bays between four piers
V_BAY, V_PIER, V_H, V_BAYS, V_D = 4.5, 1.2, 8.0, 3, 6.0
V_W = V_BAYS * V_BAY + (V_BAYS + 1) * V_PIER
ST_W = V_W - 2 * V_PIER           # clear width between the outer piers

PALETTE = {'brick': 0xa8654a, 'marble': 0xeeeae0, 'travertine': 0xddd2bc,
           'sand': 0xd9c48f, 'stucco_white': 0xeee6d3, 'stucco_ochre': 0xcfa763,
           'painted_red': 0xa3402e, 'painted_blue': 0x56789a, 'marble_cipollino': 0x8fa58c,
           'reticulatum': 0x9a8b6a, 'terracotta': 0xbf6b45, 'mosaic': 0xcfc3a6, 'bronze': 0x9a7a3c,
           'travertine_paving': 0xddd2bc, 'foliage': 0x6f7448, 'water': 0x5f7f86, 'timber': 0x7b5b3d, 'cloth': 0xcdbf9d,
           'bronze_dark': 0x6e5530, 'basalt_dark': 0x716e67, 'sewer_dark': 0x161513, 'lampGlow': 0xff9d4a}
# the terrace (palaestra and garden) on the south half: a portico down each side, a marble walk on the axis
# from the stair to the caldarium apse with a basin half way, and four planted beds (est, after Palladio's plan)
PORT_IN, PORT_H, PORT_STEP, COL_R = 4.6, 5.0, 4.0, 0.35
WALK_HW, BASIN = 7.0, (-5.0, 5.0, -39.0, -29.0)   # 4 m free on either side: the way from the stair to the doors
BEDS = ((9.0, 42.0, -55.0, -42.0), (9.0, 42.0, -36.0, -14.0))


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



def stair(s, frame, w, n, top, bottom, mat, rise, tread):
    """Steps running along u from u = 0, top of step k at top - k * rise."""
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


def prism(s, pts, z0, z1, mat, top=None):
    area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    if area < 0:
        pts = pts[::-1]
    n = len(pts)
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        s.add([(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], (by - ay, ax - bx, 0), mat)
    if top is not False:
        s.add([(x, y, z1) for x, y in pts], (0, 0, 1), top or mat)


def room(s, x0, x1, y0, y1, h, wall='stucco_ochre', roof='terracotta'):
    s.box(x0, x1, y0, y1, 0.0, h, wall, 'fklr')
    s.box(x0, x1, y0, y1, 0.0, h, roof, 't')
    # travertine cornice: a band 0.3 m proud, just under the roof plane
    s.box(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, h - 0.6, h - 0.05, 'travertine', 'fkblrt')


def barrel_x(s, x0, x1, y0, y1, spring):
    """Barrel vault along X over the rectangle, springing at `spring`."""
    r, cy = (y1 - y0) / 2, (y0 + y1) / 2
    P = [(cy - r * math.cos(math.pi * i / 8), spring + r * math.sin(math.pi * i / 8)) for i in range(9)]
    for i in range(8):
        (ya, za), (yb, zb) = P[i], P[i + 1]
        s.add([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], (0, (ya + yb) / 2 - cy, (za + zb) / 2 - spring), 'terracotta')
    for xx, h in ((x0, -1), (x1, 1)):
        s.add([(xx, y, z) for y, z in P], (h, 0, 0), 'stucco_white')


def dome(s, cx, cy, r, z0, h, n=32, rings=6, mat='bronze'):
    prev = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), z0) for i in range(n)]
    for k in range(1, rings + 1):
        a = math.pi / 2 * k / rings
        rr, zz = r * math.cos(a), z0 + h * math.sin(a)
        if k == rings:
            for i in range(n):
                p, q = prev[i], prev[(i + 1) % n]
                s.add([p, q, (cx, cy, zz)], ((p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy, r * 0.5), mat)
            break
        cur = [(cx + rr * math.cos(2 * math.pi * i / n), cy + rr * math.sin(2 * math.pi * i / n), zz) for i in range(n)]
        for i in range(n):
            p, q, u, v = prev[i], prev[(i + 1) % n], cur[(i + 1) % n], cur[i]
            s.add([p, q, u, v], ((p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy, zz - z0), mat)
        prev = cur


def circle(cx, cy, r, n, a0=0.0, a1=2 * math.pi):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def base(s, detail=True):
    """Retaining base under the whole footprint, the terrace on top, the arcade on the south face."""
    # the terrace is laid in slabs; the floor under the bath block stays plain
    if detail:
        s.add([(-HX, Y_S, 0), (HX, Y_S, 0), (HX, Y_BLOCK, 0), (-HX, Y_BLOCK, 0)], (0, 0, 1), 'travertine_paving')
        s.add([(-HX, Y_BLOCK, 0), (HX, Y_BLOCK, 0), (HX, Y_N, 0), (-HX, Y_N, 0)], (0, 0, 1), 'travertine')
    else:
        s.add([(-HX, Y_S, 0), (HX, Y_S, 0), (HX, Y_N, 0), (-HX, Y_N, 0)], (0, 0, 1), 'travertine')
    s.box(-HX, HX, Y_S, Y_N, BASE, 0.0, 'reticulatum', 'fblr')
    if not detail:
        s.box(-HX, HX, Y_S, Y_N, BASE, 0.0, 'brick', 'k')
        return
    y = Y_S
    bays = int(round(2 * HX / ARC_MOD))
    r = ARC_W / 2
    for b in range(bays):
        x0 = -HX + b * ARC_MOD
        x1, cx = x0 + ARC_MOD, x0 + ARC_MOD / 2
        ox0, ox1 = cx - r, cx + r
        f = (0, -1, 0)
        s.add([(x0, y, BASE), (x1, y, BASE), (x1, y, ARC_SILL), (x0, y, ARC_SILL)], f, 'brick')
        s.add([(x0, y, ARC_SILL), (ox0, y, ARC_SILL), (ox0, y, 0), (x0, y, 0)], f, 'brick')
        s.add([(ox1, y, ARC_SILL), (x1, y, ARC_SILL), (x1, y, 0), (ox1, y, 0)], f, 'brick')
        P = [(cx - r * math.cos(math.pi * i / 8), ARC_SPRING + r * math.sin(math.pi * i / 8)) for i in range(9)]
        for i in range(8):
            (xa, za), (xb, zb) = P[i], P[i + 1]
            s.add([(xa, y, za), (xb, y, zb), (xb, y, 0), (xa, y, 0)], f, 'brick')
            s.add([(xa, y, za), (xb, y, zb), (xb, y + ARC_DEPTH, zb), (xa, y + ARC_DEPTH, za)],
                  (cx - (xa + xb) / 2, 0, ARC_SPRING - (za + zb) / 2), 'brick')
        for xx, h in ((ox0, 1), (ox1, -1)):
            s.add([(xx, y, ARC_SILL), (xx, y + ARC_DEPTH, ARC_SILL), (xx, y + ARC_DEPTH, ARC_SPRING), (xx, y, ARC_SPRING)], (h, 0, 0), 'brick')
        s.add([(ox0, y, ARC_SILL), (ox1, y, ARC_SILL), (ox1, y + ARC_DEPTH, ARC_SILL), (ox0, y + ARC_DEPTH, ARC_SILL)], (0, 0, 1), 'travertine')
        s.add([(ox0, y + ARC_DEPTH, ARC_SILL), (ox1, y + ARC_DEPTH, ARC_SILL)] + [(x, y + ARC_DEPTH, z) for x, z in reversed(P)],
              f, 'brick')
    # travertine string course over the arcade
    for x0, x1 in ((-HX - 0.2, -ST_W / 2), (ST_W / 2, HX + 0.2)):
        s.box(x0, x1, Y_S - 0.4, Y_S, -1.0, 0.0, 'travertine', 'fkblr')
    # parapet round the terrace, open for the stair
    t = 0.6
    for x0, x1 in ((-HX, -ST_W / 2), (ST_W / 2, HX)):
        s.box(x0, x1, Y_S, Y_S + t, 0.0, PARAPET, 'travertine', 'fktlr')
    for sx in (-1, 1):
        x0, x1 = sorted((sx * HX, sx * (HX - t)))
        s.box(x0, x1, Y_S + t, Y_BLOCK, 0.0, PARAPET, 'travertine', 'ktlr')


def prism_yz(s, x0, x1, poly, mat, sides='rl', top_mat=None, skip=0):
    """Extrude a polygon given in (y, z) along X from x0 to x1. Side faces x1 (r) and x0 (l); edges all round."""
    area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    if area < 0:
        poly = poly[::-1]
    for i in range(len(poly)):
        (ya, za), (yb, zb) = poly[i], poly[(i + 1) % len(poly)]
        nrm = (0, zb - za, -(yb - ya))
        if skip and nrm[2] * skip > 1e-9:    # skip=1: leave out upward edges, -1: downward (where two solids meet)
            continue
        m = (top_mat or mat) if nrm[2] > 0 else mat
        s.add([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], nrm, m)
    if 'r' in sides: s.add([(x1, y, z) for y, z in poly], (1, 0, 0), mat)
    if 'l' in sides: s.add([(x0, y, z) for y, z in poly], (-1, 0, 0), mat)


def cheeks(s, line):
    """Cheek walls either side of the stair: a brick wall up to the step line [(y, z)], a travertine parapet above it."""
    for sx in (-1, 1):
        x0, x1 = sorted((sx * ST_W / 2, sx * (ST_W / 2 + CHEEK_T)))
        prism_yz(s, x0, x1, [(line[0][0], BASE)] + line + [(line[-1][0], BASE)], 'brick', sides='r' if sx > 0 else 'l', skip=1)
        prism_yz(s, x0, x1, line + [(y, z + CHEEK_H) for y, z in reversed(line)], 'travertine', skip=-1)


def stair_and_vestibule(s, detail=True):
    hw = ST_W / 2
    y, z, line = Y_S, 0.0, [(Y_S, 0.0)]
    for k, n in enumerate(FLIGHTS):
        if k:
            if detail:
                s.box(-hw, hw, y - LANDING, y, BASE, z, 'travertine', 'ktlr')
            y -= LANDING
            line.append((y, z))
        if detail:
            stair(s, lambda u, v, h, y=y: (v, y - u, h), ST_W, n, z, BASE, 'travertine', ST_RISE, ST_TREAD)
        y, z = y - n * ST_TREAD, z - n * ST_RISE
        line.append((y, z))
    foot_y, zf = y, z
    if detail:
        cheeks(s, line)
    else:
        s.add([(-hw, foot_y, zf), (hw, foot_y, zf), (hw, Y_S, 0), (-hw, Y_S, 0)], (0, 0.5, 1), 'travertine')
        for sx in (-1, 1):
            s.add([(sx * hw, foot_y, zf), (sx * hw, Y_S, 0), (sx * hw, Y_S, BASE), (sx * hw, foot_y, BASE)], (sx, 0, 0), 'travertine')
    # the front steps: from the porch floor down to the paving of the forecourt, between two low walls as wide as the outer piers
    fy, run = foot_y - V_D, (FRONT_N - 1) * FRONT_TREAD
    if detail:
        for k in range(1, FRONT_N):
            u0, u1, h = (k - 1) * FRONT_TREAD, k * FRONT_TREAD, zf - k * FRONT_RISE
            s.box(-hw, hw, fy - u1, fy - u0, h - FRONT_RISE - (1.0 if k == FRONT_N - 1 else 0.0), h, 'travertine', 'kt')
        for sx in (-1, 1):
            x0, x1 = sorted((sx * hw, sx * (hw + V_PIER)))
            s.box(x0, x1, fy - run - 0.1, fy, BASE, zf, 'travertine', 'ktlr')
    # lower vestibule: three arched bays through along Y, its floor at the stair foot
    vy1, vy0 = foot_y, foot_y - V_D
    top = zf + V_H
    hw = V_W / 2
    if not detail:
        s.box(-hw, hw, vy0, vy1, BASE, top, 'brick', 'fktlr')
        return foot_y, zf
    s.box(-hw, hw, vy0, vy1, BASE, zf, 'travertine', 'klr')
    s.box(-hw, hw, vy0, vy1, BASE, zf, 'mosaic', 't')
    pier = V_PIER
    r = V_BAY / 2
    spring = top - 0.75 - r
    crown = spring + r
    for i in range(V_BAYS + 1):
        x0 = -hw + i * (pier + V_BAY)
        s.box(x0, x0 + pier, vy0, vy1, zf, crown, 'painted_red', 'fklr')
    # Pitched tile roof (28 degrees, ridge along Y), not a flat slab: world/foundations.js treats every upward face
    # within 0.6 m of the origin with a slope under 26 degrees as ground, and a flat roof 8 m over the floor made the
    # whole vestibule a solid block. Faces steeper than that are left out, so the porch stays open to the stair.
    s.box(-hw, hw, vy0, vy1, crown, top, 'stucco_ochre', 'fktlr'.replace('t', ''))
    rise = hw * math.tan(math.radians(28.0))
    for sx in (-1, 1):
        s.add([(sx * hw, vy0, top), (0, vy0, top + rise), (0, vy1, top + rise), (sx * hw, vy1, top)], (sx * rise, 0, hw), 'terracotta')
    for yy, h in ((vy1, 1), (vy0, -1)):
        s.add([(-hw, yy, top), (hw, yy, top), (0, yy, top + rise)], (0, h, 0), 'stucco_ochre')
    for i in range(V_BAYS):
        cx = -hw + pier + r + i * (pier + V_BAY)
        P = [(cx - r * math.cos(math.pi * k / 8), spring + r * math.sin(math.pi * k / 8)) for k in range(9)]
        for k in range(8):
            (xa, za), (xb, zb) = P[k], P[k + 1]
            for yy, h in ((vy1, 1), (vy0, -1)):
                s.add([(xa, yy, za), (xb, yy, zb), (xb, yy, crown), (xa, yy, crown)], (0, h, 0), 'brick')
            s.add([(xa, vy0, za), (xb, vy0, zb), (xb, vy1, zb), (xa, vy1, za)], (cx - (xa + xb) / 2, 0, spring - (za + zb) / 2), 'stucco_white')
    return foot_y, zf


# ---------------------------------------------------------------- the bath block: halls one can walk through (22 Dec 2026)
# Clear rooms as (x0, x1, y0, y1, ceiling) on the axis and on the east side; the west side is its mirror image.
VESTIBULE = (-8.2, 8.2, 52.0, 59.2, 14.4)
FRIGID = (-17.2, 17.2, 30.8, 51.2, 19.2)
TEPID = (-5.2, 5.2, 18.0, 30.0, 13.4)
CALID = (-9.2, 9.2, 4.8, 17.2, 13.4)
APSE = (0.0, 2.0, 10.0, 9.1)              # centre, outer and inner radius
LACON = (14.5, 11.0, 3.4, 2.9)            # the dry sweating rooms either side of the caldarium
DOME_C, DOME_R, DOME_IN, DOME_EYE = (0.0, 11.0), 7.0, 6.5, 0.9
SIDE_ROOMS = {'stoke': (10.0, 18.0, 5.5, 17.2, 7.6), 'warm': (6.0, 18.0, 18.0, 30.0, 8.4), 'oil': (19.0, 30.0, 5.5, 18.0, 8.4),
              'hall': (31.0, 41.0, 5.5, 18.0, 8.4), 'books': (42.0, 51.0, 5.5, 18.0, 8.4), 'dress': (19.0, 33.0, 19.0, 30.0, 8.4),
              'pass': (34.0, 38.0, 19.0, 30.0, 8.4), 'latrine': (39.0, 51.0, 19.0, 30.0, 8.4), 'north': (9.0, 51.0, 52.0, 58.5, 8.4)}
SIDE_H = 9.0                              # roof of the side rooms
COURT = (18.0, 51.0, 31.0, 52.0)          # palaestra, open to the sky, with a walk 3.5 m wide round it
CRING = (21.5, 47.5, 34.5, 48.5)
SOUTH, NORTH = (18.5, 30.5, 41.5), (33.5, 38.5)   # where the walls between the side rooms stand, in the southern and the northern row
# doors: (from, to, sill, head[, round])
D_NORTH, D_VF, D_FT, D_TC = (-2.0, 2.0, 0, 6.0, True), (-1.6, 1.6, 0, 5.0, True), (-1.3, 1.3, 0, 4.4, True), (-1.2, 1.2, 0, 4.0, True)
D_VN, D_FE, D_TP, D_CL = (54.6, 57.0, 0, 4.2), (40.2, 42.8, 0, 4.6, True), (22.9, 25.1, 0, 3.6), (10.25, 11.75, 0, 2.4)
D_PD, D_UD, D_EK, D_UE = (22.9, 25.1, 0, 3.6), (23.4, 25.6, 0, 3.6), (34.8, 37.2, 0, 4.2, True), (10.8, 13.2, 0, 3.6)
D_DK, D_KL, D_DC, D_KC = (23.3, 25.7, 0, 3.6), (23.5, 25.5, 0, 3.6), (25.1, 27.6, 0, 4.0, True), (34.8, 37.2, 0, 4.2, True)
D_CN, D_SOUTH, D_STOKE = (34.8, 37.2, 0, 4.6, True), (34.4, 37.6, 0, 5.2, True), (13.6, 15.4, 0, 2.3)


def window(c, w=1.1, sill=4.4, crown=8.0):
    return (c - w, c + w, sill, crown, True)


def cornice(s, x0, x1, y0, y1, z, out=0.3):
    s.box(x0 - out, x1 + out, y0 - out, y1 + out, z - 0.6, z - 0.05, 'travertine', 'fkblr')
    s.box(x0 - out, x1 + out, y0 - out, y1 + out, z - 0.05, z + 0.02, 'terracotta', 'fktlr')


def bath_block(s):
    """The shell: walls with their openings, vaults inside and out, roofs. What stands in the rooms is in `inside`."""
    W = H.wall
    white, ochre, red = 'stucco_white', 'stucco_ochre', 'painted_red'
    # --- on the axis
    W(s, 'x', 59.2, 60.0, -9.0, 9.0, 0.0, 16.0, [D_NORTH], white, ochre, ends='ab', skin0=(-8.2, 8.2))
    W(s, 'x', 51.2, 52.0, -9.0, 9.0, SIDE_H, 16.0, [], ochre, white, ends='ab', skin1=(-8.2, 8.2))
    W(s, 'x', 51.2, 52.0, -18.0, 18.0, 0.0, SIDE_H, [D_VF], white, white, ends='ab', skin0=(-17.2, 17.2))
    W(s, 'x', 30.0, 30.8, -18.0, 18.0, 0.0, SIDE_H, [D_FT], white, white, skin1=(-17.2, 17.2))
    W(s, 'x', 30.0, 30.8, -6.0, 6.0, SIDE_H, 14.0, [], white, ochre, ends='ab', skin0=(-5.2, 5.2))
    W(s, 'x', 17.2, 18.0, -10.0, 10.0, 0.0, 14.0, [D_TC], white, white, ends='ab', skin0=(-9.2, 9.2))
    W(s, 'x', 4.0, 4.8, -9.2, 9.2, 0.0, 14.0, [(-7.5, 7.5, 0, 11.0, True)], red, white, trim='marble')
    # frigidarium: a barrel vault along X with a half-round window in each end
    H.barrel(s, -18.0, 18.0, 41.0, 11.0, SIDE_H, 'terracotta', False)
    H.barrel(s, -17.2, 17.2, 41.0, 10.2, SIDE_H, white, True)
    # caldarium: flat ceiling, a dome with an eye over it, the apse with six tall windows to the south
    cx, cy = DOME_C
    H.pierced(s, *CALID[:4], cx, cy, DOME_IN - 0.3, 13.4, white, -1)
    H.pierced(s, -10.0, 10.0, 4.0, 18.0, cx, cy, DOME_R - 0.1, 14.0, 'terracotta', 1)
    H.tube(s, cx, cy, DOME_IN - 0.3, 13.4, 14.0, white, True)
    hi = H.dome(s, cx, cy, DOME_R, 14.0, 8.0, DOME_EYE, 'bronze', False)
    lo = H.dome(s, cx, cy, DOME_IN, 14.0, 7.2, DOME_EYE, white, True)
    H.tube(s, cx, cy, DOME_EYE, lo, hi, 'bronze', True)
    ax, ay, ro, ri = APSE
    A, a = H.ring(ax, ay, ro, 8, -math.pi, 0.0), H.ring(ax, ay, ri, 8, -math.pi, 0.0)
    for i in range(8):
        H.skew_wall(s, A[i], A[i + 1], a[i], a[i + 1], 0.0, 12.0, [(-1.1, 1.1, 3.2, 9.6, True)] if 0 < i < 7 else [], red, white)
    for sx in (-1, 1):
        s.add([(sx * ro, 2.0, 0), (sx * ro, 4.5, 0), (sx * ro, 4.5, 12.0), (sx * ro, 2.0, 12.0)], (sx, 0, 0), red)
        s.add([(sx * ri, 2.0, 0), (sx * ri, 4.0, 0), (sx * ri, 4.0, 12.0), (sx * ri, 2.0, 12.0)], (-sx, 0, 0), white)
    s.add([(x, y, 12.0) for x, y in A] + [(ro, 4.0, 12.0), (-ro, 4.0, 12.0)], (0, 0, 1), 'terracotta')
    s.add([(x, y, 11.4) for x, y in a] + [(ri, 4.0, 11.4), (-ri, 4.0, 11.4)], (0, 0, -1), white)
    # ceilings and roofs of the vestibule and the tepidarium
    for (x0, x1, y0, y1, z), rx, r0, r1, top in ((VESTIBULE, 9.0, 51.2, 60.0, 16.0), (TEPID, 6.0, 18.0, 30.8, 14.0)):
        H.flat(s, x0, x1, y0, y1, z, white, -1)
        H.flat(s, -rx, rx, r0, r1, top, 'terracotta')
    cornice(s, -9.0, 9.0, 52.0, 60.0, 16.0)
    # --- the sides, the same on both
    for m in (H.Mirror(s), s):
        W(m, 'y', 8.2, 9.0, 52.0, 59.2, 0.0, 16.0, [D_VN], white, ochre)
        W(m, 'y', 17.2, 18.0, 30.8, 51.2, 0.0, SIDE_H, [D_FE], white, red)
        H.lunette(m, 18.0, 1, 41.0, 11.0, SIDE_H, 6.0, 9.8, ochre)
        H.lunette(m, 17.2, -1, 41.0, 10.2, SIDE_H, 6.0, 9.8, white)
        for i in range(8):
            p, q = [(41.0 - 6.0 * math.cos(math.pi * k / 8), 9.8 + 6.0 * math.sin(math.pi * k / 8)) for k in (i, i + 1)]
            m.add([(17.2, *p), (18.0, *p), (18.0, *q), (17.2, *q)], (0, 41.0 - (p[0] + q[0]) / 2, 9.75 - (p[1] + q[1]) / 2), white)
        m.add([(17.2, 35.0, 9.8), (18.0, 35.0, 9.8), (18.0, 47.0, 9.8), (17.2, 47.0, 9.8)], (0, 0, 1), 'travertine')
        for y in (39.0, 43.0):
            H.box(m, 17.4, 17.8, y - 0.2, y + 0.2, 9.75, 15.5, 'travertine', 'fklr')
        W(m, 'y', 5.2, 6.0, 18.0, 30.0, 0.0, 14.0, [D_TP, window(20.8, 0.9, 9.6, 12.8), window(27.2, 0.9, 9.6, 12.8)], white, white)
        W(m, 'y', 9.2, 10.0, 4.0, 17.2, 0.0, 14.0, [D_CL, window(7.4, 0.9, 9.0, 12.6), window(14.6, 0.9, 9.0, 12.6)], white, red, ends='a')
        W(m, 'x', 17.2, 18.0, 10.0, 18.0, 0.0, SIDE_H, [], 'brick', white)
        # the round sweating room, reached by a low passage from the caldarium
        lx, ly, lo_, li = LACON
        t = math.pi / 12
        O, I = H.ring(lx, ly, lo_, 12, math.pi - t, 3 * math.pi - t), H.ring(lx, ly, li, 12, math.pi - t, 3 * math.pi - t)
        for i in range(12):
            H.skew_wall(m, O[i], O[i + 1], I[i], I[i + 1], 0.0, 10.0, [(-0.75, 0.75, 0, 2.4)] if i == 0 else [], 'painted_blue', white)
        m.add([(x, y, 10.0) for x, y in O[:-1]], (0, 0, 1), 'terracotta')
        H.dome(m, lx, ly, li + 0.02, 4.6, 2.6, 0, white, True, 12, 3)
        xa, xb = 10.0, lx - lo_ * math.cos(t)
        for y, k in ((10.25, 1), (11.75, -1)):
            m.add([(xa, y, 0), (xb, y, 0), (xb, y, 2.4), (xa, y, 2.4)], (0, k, 0), white)
            m.add([(xa, y - 0.2 * k, 0), (xb + 0.05, y - 0.2 * k, 0), (xb + 0.05, y - 0.2 * k, 2.6), (xa, y - 0.2 * k, 2.6)], (0, -k, 0), 'brick')
        H.flat(m, xa, xb, 10.25, 11.75, 2.4, white, -1)
        H.flat(m, xa, xb + 0.05, 10.05, 11.95, 2.6, 'brick')
        # outer walls
        W(m, 'x', 4.0, 5.5, 10.0, 52.5, 0.0, WALL_SIDE, [D_STOKE, window(24.5), D_SOUTH, window(46.5)], ochre, white, top='travertine', skin1=(10.0, 51.0), cuts1=SOUTH, level=SIDE_H)
        W(m, 'y', 51.0, 52.5, 4.0, 60.0, 0.0, WALL_SIDE, [window(12.0), window(24.5, 1.1, 5.2, 8.0), window(55.4)], white, ochre, top='travertine', skin0=(5.5, 58.5), cuts0=(18.5, 30.5, 52.5), level=SIDE_H)
        W(m, 'x', 58.5, 60.0, 9.0, 52.5, 0.0, WALL_N, [window(c) for c in (15.0, 22.5, 30.0, 37.5, 45.0)], white, ochre, top='travertine', ends='b', skin0=(9.0, 51.0), level=SIDE_H)
        # walls between the side rooms
        W(m, 'y', 18.0, 19.0, 5.5, 30.0, 0.0, SIDE_H, [D_PD], white, white, cuts0=(17.6,), cuts1=(18.5,))
        W(m, 'x', 18.0, 19.0, 19.0, 51.0, 0.0, SIDE_H, [D_UD, D_EK], white, white, cuts0=SOUTH, cuts1=NORTH)
        for x in (30.0, 41.0):
            W(m, 'y', x, x + 1.0, 5.5, 18.0, 0.0, SIDE_H, [D_UE], white, white)
        W(m, 'y', 33.0, 34.0, 19.0, 30.0, 0.0, SIDE_H, [D_DK], white, white)
        W(m, 'y', 38.0, 39.0, 19.0, 30.0, 0.0, SIDE_H, [D_KL], white, white)
        W(m, 'x', 30.0, 31.0, 18.0, 51.0, 0.0, SIDE_H, [D_DC, D_KC], white, red, cuts0=(18.5, *NORTH))
        W(m, 'x', 52.0, 53.0, 18.0, 51.0, 0.0, SIDE_H, [D_CN], red, white, ends='a')
        for x0, x1, y0, y1, z in SIDE_ROOMS.values():
            H.flat(m, x0, x1, y0, y1, z, 'brick' if z < 8 else white, -1)
        # unseen skins just under the roofs, facing down, so that no sun creeps in along the tops of the walls (a ceiling alone is too near them)
        for x0, x1, y0, y1 in ((6.0, 18.0, 18.0, 30.0), (18.0, 51.0, 5.5, 31.0), (9.0, 51.0, 52.0, 58.5)):
            H.flat(m, x0, x1, y0, y1, SIDE_H - 0.02, white, -1)
        H.flat(m, 10.0, 18.0, 5.5, 17.2, 8.0, 'terracotta')
        H.flat(m, 6.0, 18.0, 17.95, 30.0, SIDE_H, 'terracotta')
        H.flat(m, 10.0, 18.0, 17.2, 17.95, SIDE_H, 'terracotta')
        H.flat(m, 18.0, 51.0, 5.5, 31.0, SIDE_H, 'terracotta')
        H.flat(m, 9.0, 51.0, 52.0, 58.5, SIDE_H, 'terracotta')
        H.box(m, 18.0, 51.0, 31.0, 31.35, SIDE_H - 0.6, SIDE_H + 0.05, 'travertine', 'ftb')
        H.box(m, 18.0, 51.0, 51.65, 52.0, SIDE_H - 0.6, SIDE_H + 0.05, 'travertine', 'ktb')
        # palaestra: a ring of columns, a tiled roof over the walk, sand in the middle
        X0, X1, Y0, Y1 = CRING
        pts = [(X0 + 3.25 * k, y) for k in range(9) for y in (Y0, Y1)] + [(x, Y0 + 2.8 * k) for k in range(1, 5) for x in (X0, X1)]
        for x, y in pts:
            H.drum(m, x, y, 0.35, 0.31, 0.0, 6.05, 'marble_cipollino', 10, top=False)
        x0, x1, y0, y1 = COURT
        e, z, zt = 0.05, 6.0, 6.45
        H.box(m, x0 - e, x1 + e, y0 - e, Y0 + 0.5, z, zt, 'terracotta', 'ftb')
        H.box(m, x0 - e, x1 + e, Y1 - 0.5, y1 + e, z, zt, 'terracotta', 'ktb')
        H.box(m, x0 - e, X0 + 0.5, Y0 + 0.5, Y1 - 0.5, z, zt, 'terracotta', 'rtb')
        H.box(m, X1 - 0.5, x1 + e, Y0 + 0.5, Y1 - 0.5, z, zt, 'terracotta', 'ltb')
        H.flat(m, X0 + 0.6, X1 - 0.6, Y0 + 0.6, Y1 - 0.6, 0.05, 'sand')


def room_boxes(s):
    """The rooms, for the shading of tools/models/convert.py (ROOM_LIGHT)."""
    e = 0.06
    def put(m, x0, x1, y0, y1, z):
        H.box(m, x0 - e, x1 + e, y0 - e, y1 + e, -0.02, z + e, 'travertine', 'fkbtlr')
    for r in (VESTIBULE, FRIGID, TEPID, (*CALID[:4], 22.0), (-9.2, 9.2, -7.2, 4.0, 11.4)):
        put(s, *r)
    for r in ((-1.6, 1.6, 51.2, 52.0, 5.0), (-1.3, 1.3, 30.0, 30.8, 4.4), (-1.2, 1.2, 17.2, 18.0, 4.0)):
        put(s, *r)
    for m in (H.Mirror(s), s):
        for r in SIDE_ROOMS.values():
            put(m, *r)
        # and the doorways between them
        for r in ((5.2, 6.0, 22.9, 25.1, 3.6), (8.2, 9.0, 54.6, 57.0, 4.2), (9.2, 11.6, 10.25, 11.75, 2.4), (17.2, 18.0, 40.2, 42.8, 4.6), (18.0, 19.0, 22.9, 25.1, 3.6),
                  (23.4, 25.6, 18.0, 19.0, 3.6), (34.8, 37.2, 18.0, 19.0, 4.2), (30.0, 31.0, 10.8, 13.2, 3.6), (41.0, 42.0, 10.8, 13.2, 3.6), (33.0, 34.0, 23.3, 25.7, 3.6),
                  (38.0, 39.0, 23.5, 25.5, 3.6), (25.1, 27.6, 30.0, 31.0, 4.0), (34.8, 37.2, 30.0, 31.0, 4.2), (34.8, 37.2, 51.95, 53.0, 4.6)):
            put(m, *r)


# ---------------------------------------------------------------- what stands in the rooms (loaded by the game when one comes near)
LAMPS = []          # flames on the lampstands: (x, y, z, glow)
STEAM = []          # warm vapour: (x, y, z, width)
AIR = []            # rooms full of steam: (x0, x1, y0, y1, z0, z1, amount), 1 for a hot room, less for a warm one


def air(e, room, z, amount, z0=0.0):
    """The clear room (x0, x1, y0, y1) up to z is full of steam; `e` -1 for its mirror image."""
    AIR.append((*sorted((e * room[0], e * room[1])), *room[2:4], z0, z, amount))


def dado(s, room, h, mat, n=(), k=(), r=(), l=()):
    """A painted or marble band round a room, 5 cm proud, broken at the doors of its four sides."""
    x0, x1, y0, y1 = room[:4]
    d = 0.05
    for axis, c, look, a0, a1, holes in (('x', y1 - d, (0, -1, 0), x0, x1, n), ('x', y0 + d, (0, 1, 0), x0, x1, k),
                                         ('y', x1 - d, (-1, 0, 0), y0, y1, r), ('y', x0 + d, (1, 0, 0), y0, y1, l)):
        def P(u, z, back=0.0):
            v = c - back * (look[1] if axis == 'x' else look[0])
            return (u, v, z) if axis == 'x' else (v, u, z)
        cur = a0
        for a, b in sorted((q[0], q[1]) for q in holes) + [(a1, a1)]:
            if a - cur > 0.05:
                s.add([P(cur, 0), P(a, 0), P(a, h), P(cur, h)], look, mat)
                s.add([P(cur, h), P(a, h), P(a, h, d), P(cur, h, d)], (0, 0, 1), 'marble')
            cur = b


def floor(s, x0, x1, y0, y1, ground, border, inlay=None, step=3.0, edge=0.5):
    """A floor of two colours: a border, a field, and lozenges set in it."""
    z = 0.05
    H.flat(s, x0, x1, y0, y1, z, border)
    H.flat(s, x0 + edge, x1 - edge, y0 + edge, y1 - edge, z + 0.03, ground)
    if inlay:
        nx, ny = max(1, int((x1 - x0 - 2 * edge) // step)), max(1, int((y1 - y0 - 2 * edge) // step))
        for i in range(nx):
            for j in range(ny):
                cx, cy = x0 + (x1 - x0) * (i + 0.5) / nx, y0 + (y1 - y0) * (j + 0.5) / ny
                r = step * 0.34
                s.add([(cx - r, cy, z + 0.06), (cx, cy - r, z + 0.06), (cx + r, cy, z + 0.06), (cx, cy + r, z + 0.06)], (0, 0, 1), inlay)


def lamp(m, x, y, h=1.7, glow=2.2):
    H.lampstand(m, x, y, h)
    LAMPS.append((-x if isinstance(m, H.Mirror) else x, y, h + 0.06, glow))


def statue(m, x, y, deg, base, h, w=0.5):
    t = H.Turned(m, x, y, deg)
    H.box(t, -w, w, -w, w, 0, base, 'travertine', 'fktlr')
    cella.figure(t, 0, 0, base - 0.02, h, 'marble')


def inside():
    s = Sink()
    axis_rooms(s)
    for m in (H.Mirror(s), s):
        side_rooms(m, -1 if m is not s else 1)
    return s


def axis_rooms(s):
    # vestibule
    floor(s, *VESTIBULE[:4], 'mosaic', 'marble', 'painted_red')
    dado(s, VESTIBULE, 1.6, 'painted_red', n=[D_NORTH], k=[D_VF], r=[D_VN], l=[D_VN])
    # frigidarium: a great basin in the middle, ribs between the three bays on tall columns
    floor(s, *FRIGID[:4], 'marble', 'marble_cipollino', 'marble_cipollino', 3.4)
    dado(s, FRIGID, 2.4, 'marble_cipollino', n=[D_VF], k=[D_FT], r=[D_FE], l=[D_FE])
    H.basin(s, 0.0, 41.0, 1.7, 'marble', 1.05)
    arc = lambda r: [(41.0 - r * math.cos(math.pi * i / 8), 9.0 + r * math.sin(math.pi * i / 8)) for i in range(9)]
    A, B = arc(9.75), arc(10.2)
    for x in (-6.0, 6.0):
        for i in range(8):
            mid = ((A[i][0] + A[i + 1][0]) / 2 - 41.0, (A[i][1] + A[i + 1][1]) / 2 - 9.0)
            s.add([(x - 0.6, *A[i]), (x + 0.6, *A[i]), (x + 0.6, *A[i + 1]), (x - 0.6, *A[i + 1])], (0, -mid[0], -mid[1]), 'marble')
            for k in (-1, 1):
                s.add([(x + 0.6 * k, *A[i]), (x + 0.6 * k, *A[i + 1]), (x + 0.6 * k, *B[i + 1]), (x + 0.6 * k, *B[i])], (k, 0, 0), 'marble')
        for y in (31.45, 50.55):
            H.column(s, x, y, 9.0, 0.9)
    # tepidarium: a bronze brazier in the middle
    floor(s, *TEPID[:4], 'mosaic', 'terracotta', 'marble')
    dado(s, TEPID, 2.0, 'painted_red', n=[D_FT], k=[D_TC], r=[D_TP], l=[D_TP])
    H.box(s, -0.9, 0.9, 23.5, 24.5, 0.35, 0.8, 'bronze', 'fkblr')
    H.flat(s, -0.9, 0.9, 23.5, 24.5, 0.74, 'lampGlow')
    for x in (-0.8, 0.8):
        for y in (23.6, 24.4):
            H.box(s, x - 0.07, x + 0.07, y - 0.07, y + 0.07, 0.05, 0.36, 'bronze_dark', 'fklr')
    LAMPS.append((0.0, 24.0, 0.8, 3.0))
    # caldarium: the basin under the eye of the dome, the hot pool in the apse
    floor(s, *CALID[:4], 'marble', 'marble_cipollino', 'painted_red', 3.0)
    dado(s, CALID, 2.8, 'marble_cipollino', n=[D_TC], k=[(-7.5, 7.5)], r=[D_CL], l=[D_CL])
    H.basin(s, 0.0, 11.0, 1.5, 'marble', 1.0)
    H.plunge(s, -5.5, 5.5, -5.1, -0.7, 'fklr')
    STEAM.extend([(-3.0, -3.0, 0.6, 1.4), (3.0, -3.0, 0.6, 1.4), (0.0, 11.0, 1.1, 0.8)])
    air(1, CALID, 20.0, 1.0); air(1, (-7.0, 7.0, -5.0, 4.8), 10.0, 1.0); air(1, TEPID, TEPID[4], 0.3)


def side_rooms(m, sx):
    """One side of the block, `m` a Sink or its mirror image (sx 1 or -1)."""
    # frigidarium: a cold plunge in each corner behind a screen of columns, statues by the doors
    for y0, y1, side in ((30.8, 36.2, 'f'), (45.8, 51.2, 'k')):
        k = 1 if side == 'f' else -1
        H.plunge(m, 10.8, 17.2, y0, y1, side + 'l')
        yb = (y1 if k > 0 else y0) + 0.75 * k
        for x, y in ((10.0, yb), (13.6, yb), (10.0, yb - 3.75 * k)):
            H.column(m, x, y, 5.6, 0.6)
        ya, yc = sorted((yb + 0.35 * k, (30.85 if k > 0 else 51.15)))
        H.box(m, 9.65, 17.15, ya, yc, 5.6, 6.2, 'marble', 'fkbtl')
    statue(m, 3.6, 31.6, 0, 1.1, 2.2, 0.55)
    statue(m, 3.6, 50.4, 180, 1.1, 2.2, 0.55)
    lamp(m, 8.2, 38.6)
    lamp(m, 8.2, 43.4)
    # tepidarium
    H.bench(m, 4.5, 5.15, 18.9, 22.4)
    H.bench(m, 4.5, 5.15, 25.6, 29.1)
    lamp(m, 2.6, 18.6)
    lamp(m, 2.6, 29.4)
    # caldarium
    for y in (5.45, 16.55):
        H.column(m, 8.5, y, 9.0, 0.8)
    H.bench(m, 8.5, 9.15, 6.3, 9.7)
    H.bench(m, 8.5, 9.15, 12.4, 15.6)
    lamp(m, 6.6, 5.6)
    lamp(m, 7.6, 1.2)
    # sweating room: a round bench under the low dome
    lx, ly, _, li = LACON
    t = math.pi / 12
    I, J = H.ring(lx, ly, li, 12, math.pi - t, 3 * math.pi - t), H.ring(lx, ly, li - 0.62, 12, math.pi - t, 3 * math.pi - t)
    for i in range(2, 11):
        m.add([(*J[i], 0.45), (*J[i + 1], 0.45), (*I[i + 1], 0.45), (*I[i], 0.45)], (0, 0, 1), 'marble')
        m.add([(*J[i], 0), (*J[i + 1], 0), (*J[i + 1], 0.45), (*J[i], 0.45)], (lx - (J[i][0] + J[i + 1][0]) / 2, ly - (J[i][1] + J[i + 1][1]) / 2, 0), 'terracotta')
    for i, j in ((2, 1), (11, 0)):
        m.add([(*I[i], 0), (*J[i], 0), (*J[i], 0.45), (*I[i], 0.45)], (I[j][0] - I[i][0], I[j][1] - I[i][1], 0), 'terracotta')
    STEAM.append((sx * lx, ly, 0.5, 0.7))
    air(sx, (lx - 2.4, lx + 2.4, ly - 2.4, ly + 2.4), 5.0, 0.5); air(sx, SIDE_ROOMS['warm'], 8.4, 0.3)
    H.box(m, lx - 0.12, lx + 0.12, ly + 2.2, ly + 2.8, 1.8, 1.9, 'bronze_dark', 'kbtlr')
    LAMPS.append((sx * lx, ly + 2.3, 1.95, 1.6))
    # stoke hole: firewood and the furnace mouth
    H.box(m, 10.2, 13.0, 5.6, 6.5, 0, 1.3, 'timber', 'ftr')
    H.box(m, 13.7, 15.3, 7.1, 7.6, 0, 1.4, 'brick', 'ktlr')
    H.box(m, 14.05, 14.95, 7.05, 7.11, 0.2, 1.0, 'lampGlow', 'k')
    LAMPS.append((sx * 14.5, 6.9, 0.7, 2.6))
    # warm room between the changing room and the tepidarium
    R = SIDE_ROOMS['warm']
    floor(m, *R[:4], 'mosaic', 'marble', 'painted_blue')
    dado(m, R, 1.6, 'painted_red', r=[D_PD], l=[D_TP])
    H.bench(m, 7.4, 16.6, 29.3, 29.95)
    H.bench(m, 7.4, 16.6, 18.05, 18.7)
    lamp(m, 6.7, 20.6)
    lamp(m, 17.2, 27.4)
    # changing room: shelves for the clothes over the benches
    R = SIDE_ROOMS['dress']
    floor(m, *R[:4], 'mosaic', 'marble', 'marble_cipollino')
    dado(m, R, 1.1, 'painted_red', n=[D_DC], k=[D_UD], r=[D_DK], l=[D_PD])
    for x0, x1, y, k in ((19.4, 24.5, 30.0, -1), (28.2, 32.6, 30.0, -1), (19.4, 22.8, 19.0, 1), (26.2, 32.6, 19.0, 1)):
        H.lockers(m, x0, x1, y, 0.42, k, seed=int(x0 * 7 + y))
        ya, yb = sorted((y + k * 0.05, y + k * 0.7))
        H.bench(m, x0, x1, ya, yb)
    lamp(m, 19.6, 21.6)
    lamp(m, 32.3, 27.4)
    # oiling and massage
    R = SIDE_ROOMS['oil']
    floor(m, *R[:4], 'marble', 'terracotta', 'mosaic')
    dado(m, R, 1.6, 'painted_blue', n=[D_UD], r=[D_UE])
    for y in (8.0, 11.0, 14.0):
        H.box(m, 20.4, 22.5, y - 0.42, y + 0.42, 0.68, 0.8, 'marble', 'fktblr')
        for x in (20.7, 22.0):
            H.box(m, x, x + 0.2, y - 0.34, y + 0.34, 0.05, 0.69, 'travertine', 'fklr')
    H.box(m, 26.4, 29.9, 5.55, 6.1, 1.0, 1.06, 'timber', 'ftblr')
    H.box(m, 26.4, 29.9, 5.55, 6.1, 0.05, 0.6, 'timber', 'ftlr')
    for k in range(6):
        H.jar(m, 26.8 + 0.55 * k, 5.85, 1.06, 0.3 + 0.05 * (k % 3), ('terracotta', 'bronze', 'painted_red')[k % 3])
    H.bench(m, 26.6, 29.9, 17.3, 17.95)
    lamp(m, 19.7, 9.5)
    lamp(m, 19.7, 12.5)
    # entrance hall: the keeper's table, a statue either side of the way in
    R = SIDE_ROOMS['hall']
    floor(m, *R[:4], 'mosaic', 'marble', 'painted_red')
    dado(m, R, 1.6, 'painted_red', n=[D_EK], k=[D_SOUTH], r=[D_UE], l=[D_UE])
    H.box(m, 32.6, 34.2, 8.4, 9.1, 0.86, 0.95, 'timber', 'fktblr')
    for x in (32.7, 33.95):
        H.box(m, x, x + 0.15, 8.5, 9.0, 0.05, 0.87, 'timber', 'fklr')
    H.box(m, 32.8, 33.2, 8.6, 8.9, 0.95, 1.17, 'bronze', 'fktlr')
    for x in (33.0, 39.0):
        statue(m, x, 17.1, 180, 1.0, 1.9, 0.45)
    H.bench(m, 31.1, 31.75, 13.8, 16.4)
    H.bench(m, 40.25, 40.9, 13.8, 16.4)
    H.bench(m, 40.25, 40.9, 6.6, 10.2)
    lamp(m, 31.6, 7.4)
    lamp(m, 38.4, 6.2)
    # reading room: cupboards with scrolls, benches, a philosopher's bust
    R = SIDE_ROOMS['books']
    floor(m, *R[:4], 'terracotta', 'marble', 'mosaic')
    dado(m, R, 1.2, 'painted_blue', l=[D_UE])
    n = 6
    for y0, y1 in ((6.2, 10.4), (13.4, 17.4)):
        H.box(m, 50.35, 50.95, y0, y1, 0.05, 0.55, 'timber', 'fktl')
        for k in range(5):
            H.box(m, 50.4, 50.95, y0, y1, 0.95 + 0.42 * k, 1.0 + 0.42 * k, 'timber', 'fktbl')
        for i in range(n + 1):
            y = y0 + (y1 - y0) * i / n
            H.box(m, 50.42, 50.95, y - 0.03, y + 0.03, 0.55, 2.68, 'timber', 'fkl')
            if i == n:
                break
            for k in range(5):
                if (i * 7 + k * 3 + int(y0)) % 5:
                    z = 1.0 + 0.42 * k if k < 4 else 0.55
                    H.box(m, 50.5, 50.9, y + 0.08, y + (y1 - y0) / n - 0.1, z, z + 0.14 + 0.05 * ((i + k) % 3), 'cloth', 'tl')
    for x in (44.2, 47.0):
        for y0, y1 in ((7.2, 10.2), (13.8, 16.8)):
            H.bench(m, x, x + 0.65, y0, y1, mat='timber')
    H.box(m, 46.05, 46.75, 16.95, 17.65, 0, 1.25, 'marble_cipollino', 'fktlr')
    H.drum(m, 46.4, 17.3, 0.12, 0.26, 1.25, 1.55, 'marble', 8)
    H.drum(m, 46.4, 17.28, 0.12, 0.11, 1.55, 1.9, 'marble', 8)
    lamp(m, 43.0, 6.4)
    lamp(m, 49.4, 12.0)
    # passage
    R = SIDE_ROOMS['pass']
    floor(m, *R[:4], 'mosaic', 'marble', 'terracotta', 2.6)
    dado(m, R, 1.6, 'painted_red', n=[D_KC], k=[D_EK], r=[D_KL], l=[D_DK])
    lamp(m, 34.5, 20.2)
    # latrine: a stone seat along three walls, a runnel of water before it
    R = SIDE_ROOMS['latrine']
    floor(m, *R[:4], 'travertine_paving', 'travertine')
    dado(m, R, 1.2, 'painted_blue', l=[D_KL])
    H.latrine_seat(m, 50.2, 50.95, 19.75, 29.25, '-x', a=20.0, b=29.0)
    H.latrine_seat(m, 41.0, 50.95, 29.25, 29.95, '-y', b=49.9)
    H.latrine_seat(m, 41.0, 50.95, 19.05, 19.75, '+y', b=49.9)
    for x0, x1, y0, y1 in ((49.55, 49.75, 20.45, 28.55), (41.0, 49.75, 28.55, 28.75), (41.0, 49.75, 20.25, 20.45)):
        H.flat(m, x0, x1, y0, y1, 0.11, 'water')
    H.basin(m, 42.4, 26.6, 0.55, 'marble', 0.9)
    lamp(m, 39.6, 20.0)
    # north hall: benches, statues, a stall with something to eat
    floor(m, 9.0, 18.0, 52.0, 58.5, 'mosaic', 'marble', 'painted_blue')
    floor(m, 18.0, 51.0, 53.0, 58.5, 'mosaic', 'marble', 'painted_blue')
    for x in (18.75, 26.25, 33.75, 41.25):
        statue(m, x, 57.8, 180, 1.1, 2.0)
    for x0, x1 in ((20.0, 25.0), (27.5, 32.5), (35.0, 40.0)):
        H.bench(m, x0, x1, 57.8, 58.45)
    H.box(m, 44.0, 48.4, 56.6, 57.3, 0.0, 1.0, 'painted_red', 'fklr')
    H.box(m, 43.9, 48.5, 56.5, 57.4, 1.0, 1.1, 'marble', 'fktblr')
    for k in range(4):
        H.drum(m, 44.6 + 0.55 * k, 56.95, 0.18, 0.12, 1.1, 1.2, 'stucco_ochre', 6)
    for k in range(3):
        H.jar(m, 47.0 + 0.45 * k, 56.95, 1.1, 0.42)
    lamp(m, 10.0, 53.0)
    lamp(m, 33.0, 53.6)
    lamp(m, 49.8, 54.0)
    # palaestra: benches in the walk, weights and a ball on the sand
    for x0, x1, y0 in ((38.6, 42.6, 31.05), (43.6, 47.6, 31.05), (28.6, 33.0, 31.05), (21.6, 32.6, 51.3)):
        H.bench(m, x0, x1, y0, y0 + 0.65)
    for x, y in ((44.6, 44.4), (45.3, 44.1), (44.9, 43.6), (45.6, 43.3)):
        H.box(m, x, x + 0.34, y, y + 0.14, 0.05, 0.21, 'basalt_dark', 'fktlr')
    H.drum(m, 28.0, 41.0, 0.1, 0.16, 0.05, 0.19, 'terracotta', 8, top=False)
    H.drum(m, 28.0, 41.0, 0.16, 0.08, 0.19, 0.34, 'terracotta', 8)
    lamp(m, 18.5, 38.6)
    lamp(m, 18.5, 44.4)
    lamp(m, 33.6, 31.5)


# ---------------------------------------------------------------- where people go (world/bathers.js)

def people():
    """Way points, the ways between them, and the places to be, in the model's frame (x, y, floor). Kinds: stand, sit, pool, lie, run.
    `w` 1: for bathers in a cloth, 0: for people in their clothes, `c` 1: to undress and dress. `bare`: the bathing rooms, which the dressed keep out of. A pool place is reached over `via`, the rim."""
    N, L, S = {}, [], []
    F = 0.09

    def link(*ks):
        L.extend([a, b] for a, b in zip(ks, ks[1:]))

    def spot(k, at, x, y, deg, wet, z=F, via=None):
        S.append(dict(k=k, n=at, p=[round(x, 2), round(y, 2), round(z, 2)], h=round(deg % 360, 1), w=1 if wet else 0, **({'via': via} if via else {}), **({'c': 1} if at[:2] == 'Dm' else {})))
    for k, x, y in (('V0', 0, 62), ('V', 0, 56), ('Fn', 0, 49.2), ('Fs', 0, 33), ('Tn', 0, 27.4), ('Ts', 0, 20.6), ('Cn', 0, 15.2), ('Cs', 0, 5.6), ('Ap', 0, 1.0)):
        N[k] = [x, y]
    link('V0', 'V', 'Fn'); link('Fs', 'Tn'); link('Ts', 'Cn'); link('Cs', 'Ap')
    for q, e in (('E', 1), ('W', -1)):
        X = lambda x: e * x
        D = lambda d: d if e > 0 else (360 - d) % 360        # headings, degrees from north towards east
        for k, x, y in (('F', 3.2, 41.5), ('Fd', 15.8, 41.5), ('Fp', 11.8, 41.5), ('T', 2.4, 24), ('P', 12, 24), ('D', 21, 24), ('Dm', 26.3, 24.4), ('Dc', 26.35, 32.7), ('C', 3.6, 11),
                        ('Lp', 9.7, 11), ('L', 13.4, 11), ('K', 36, 24.5), ('Kc', 36, 32.7), ('Hn', 36, 16), ('H', 36, 12), ('Hs', 36, 7.2), ('Out', 36, 1.5),
                        ('U', 24.5, 12), ('B', 43.3, 12), ('Bm', 46, 12), ('A', 40.6, 22.6), ('Am', 46, 24.5), ('SW', 19.8, 32.7), ('Wm', 19.8, 41.5), ('NW', 19.8, 50.2),
                        ('Nm', 36, 50.2), ('NE', 49.2, 50.2), ('SE', 49.2, 32.7), ('Ke', 43.6, 32.8), ('Nq', 27, 50.2), ('Ps', 36, 36.4), ('Pm', 36, 41.5), ('N', 36, 55.2), ('Nw', 11.5, 55.2), ('Nv', 7.4, 55.8),
                        ('Nn', 24, 55.2), ('Ne', 46, 55.2), ('G', 36, -7), ('G0', 12, -10)):
            N[k + q] = [X(x), y]
        for w in (('V', 'Nv', 'Nw', 'Nn', 'N', 'Ne'), ('N', 'Nm', 'Nq', 'NW', 'Wm', 'SW', 'Dc', 'Kc', 'Ke', 'SE', 'NE', 'Nm'), ('Kc', 'Ps', 'Pm'), ('Wm', 'Fd', 'Fp', 'F'), ('Dc', 'Dm', 'D', 'P', 'T'),
                  ('Dm', 'K', 'Kc'), ('K', 'Hn', 'H', 'Hs', 'Out', 'G', 'G0'), ('H', 'U', 'Dm'), ('H', 'B', 'Bm'), ('K', 'A', 'Am'), ('C', 'Lp', 'L'),
                  ('Fn', 'F', 'Fs'), ('Tn', 'T', 'Ts'), ('Cn', 'C', 'Cs')):
            link(*[k if k in ('V', 'Fn', 'Fs', 'Tn', 'Ts', 'Cn', 'Cs') else k + q for k in w])
        # frigidarium: in the cold pools, and talking by the basin
        for y, yr in ((33.2, 36.0), (48.8, 46.0)):
            for x in (12.4, 14.6):
                spot('pool', 'Fp' + q, X(x), y + (0.5 if x > 13 else -0.4), D(300 if yr > 41 else 240), 1, -0.52, [X(11.9), yr, 0.58])
        spot('stand', 'F' + q, X(5.2), 43.0, D(180), 1); spot('stand', 'F' + q, X(5.2), 41.7, D(0), 1)
        spot('stand', 'F' + q, X(7.4), 34.2, D(80), 1); spot('stand', 'F' + q, X(4.4), 47.6, D(190), 1); spot('stand', 'F' + q, X(1.2), 38.4, D(330), 1)
        # tepidarium, warm room
        for y in (19.8, 21.4, 26.6, 28.2):
            spot('sit', 'T' + q, X(4.76), y, D(270), 1)
        for x in (8.4, 10.2, 13.6, 15.4):
            spot('sit', 'P' + q, X(x), 29.56, 180, 1)
            if x > 10:
                spot('sit', 'P' + q, X(x), 18.44, 0, 1)
        # caldarium: benches, the hot pool, the sweating room
        for y in (7.2, 8.8, 13.2, 14.8):
            spot('sit', 'C' + q, X(8.76), y, D(270), 1)
        spot('stand', 'C' + q, X(2.3), 12.2, D(250), 1)
        for x, y in ((1.5, -2.6), (3.6, -3.4)):
            spot('pool', 'Ap', X(x), y, D(330), 1, -0.52, [X(1.2), -0.95, 0.58])
        for a in (40, 90, 140, 0):
            t = math.radians(a - 45)
            spot('sit', 'L' + q, X(14.5 + 2.5 * math.cos(t)), 11 + 2.5 * math.sin(t), D(270 - (a - 45)), 1)
        # changing room: undressing and dressing
        for x, y, d in ((21.0, 29.56, 180), (23.2, 29.56, 180), (30.4, 29.56, 180), (28.4, 19.44, 0), (31.0, 19.44, 0)):
            spot('sit', 'Dm' + q, X(x), y, D(d), x < 30)
        spot('stand', 'Dm' + q, X(21.8), 20.5, 180, 1); spot('stand', 'Dm' + q, X(24.0), 28.4, D(20), 1)
        # massage: one lies on each table, head to the wall
        for y in (8.0, 14.0):
            spot('lie', 'U' + q, X(21.45), y, D(90), 1, 0.8)
        spot('stand', 'U' + q, X(26.6), 13.2, D(200), 1)
        # clothed people: hall, reading room, latrine, north hall, the walk of the palaestra
        spot('sit', 'H' + q, X(40.5), 14.6, D(270), 0); spot('sit', 'H' + q, X(40.5), 8.2, D(270), 0); spot('stand', 'H' + q, X(37.4), 9.4, D(300), 0)
        for x, y in ((47.4, 8.0), (47.4, 9.4), (44.6, 15.0), (47.4, 15.6)):
            spot('sit', 'Bm' + q, X(x), y, D(270), 0)
        spot('stand', 'Bm' + q, X(49.4), 14.6, D(90), 0)
        for x, y, d in ((50.5, 22.76, 270), (50.5, 25.08, 270), (44.29, 29.55, 180), (46.61, 19.45, 0)):
            spot('sit', 'Am' + q, X(x), y, D(d), 0)
        for x, n in ((21.6, 'Nn'), (24.0, 'Nn'), (29.0, 'Nn'), (36.8, 'N')):
            spot('sit', n + q, X(x), 58.06, 180, 0)
        spot('stand', 'Ne' + q, X(45.4), 55.9, D(10), 0); spot('stand', 'Nw' + q, X(12.6), 56.6, D(120), 0); spot('stand', 'Nw' + q, X(13.6), 56.0, D(300), 0)
        for x, w in ((39.6, 0), (41.4, 1), (45.0, 1), (46.4, 0)):
            spot('sit', ('Kc' if x < 40 else 'Ke') + q, X(x), 31.44, 0, w)
        for x in (23.0, 25.4, 30.6):
            spot('sit', 'Nq' + q, X(x), 51.56, 180, 1)
        # palaestra: wrestlers and throwers on the sand, runners round it
        for x, y, d in ((30.0, 43.0, 90), (31.1, 43.0, 270), (40.4, 45.6, 200), (43.6, 38.4, 340), (27.4, 38.6, 60), (33.4, 40.0, 250)):
            spot('stand', 'Pm' + q, X(x), y, D(d), 1, 0.06)
        spot('run', 'Pm' + q, X(24.0), 36.8, 0, 1, 0.06)
        spot('run', 'Pm' + q, X(45.0), 46.4, 0, 1, 0.06)
    bare = [k for k in N if k.rstrip('EW') in ('Fn', 'Fs', 'F', 'Fp', 'Fd', 'Tn', 'Ts', 'T', 'P', 'Cn', 'Cs', 'C', 'Ap', 'Lp', 'L')]
    return dict(doors=['V0', 'G0E', 'G0W'], bare=bare, nodes=N, links=L, spots=S, track=[[24.0, 36.8], [45.0, 36.8], [45.0, 46.4], [24.0, 46.4]])


def terrace(s):
    """Palaestra and garden on the terrace: side porticoes, the axial walk and basin, planted beds."""
    y0, y1 = Y_S + 0.6, Y_BLOCK
    for sx in (-1, 1):
        # portico: a row of columns and a tiled roof slab reaching back over the parapet into the side wall line
        xc = sx * (HX - PORT_IN)
        y = y0 + 2.0
        while y < y1 - 1.0:
            s.cyl(xc, y, COL_R, 0.0, PORT_H + 0.05, 'marble', n=10)
            y += PORT_STEP
        x0, x1 = sorted((sx * (HX - 0.3), sx * (HX - PORT_IN - 0.6)))
        s.box(x0, x1, y0, y1 + 0.5, PORT_H, PORT_H + 0.4, 'terracotta', 'kbtlr')
        # planted beds with a travertine curb
        for a, b, ya, yb in BEDS:
            bx0, bx1 = sorted((sx * a, sx * b))
            s.box(bx0, bx1, ya, yb, 0.0, 0.45, 'travertine', 'fklr')
            s.box(bx0, bx1, ya, yb, 0.0, 0.45, 'foliage', 't')
    # the walk on the axis, in two lengths either side of the basin
    bx0, bx1, by0, by1 = BASIN
    for ya, yb in ((y0, by0 - 0.5), (by1 + 0.5, -8.5)):
        s.box(-WALK_HW, WALK_HW, ya, yb, 0.0, 0.08, 'marble', 'fktlr')
    # basin: a travertine rim 0.5 wide round water standing 0.15 below its top
    t, h = 0.5, 0.6
    s.box(bx0, bx1, by0, by0 + t, 0.0, h, 'travertine', 'fktlr')
    s.box(bx0, bx1, by1 - t, by1, 0.0, h, 'travertine', 'fktlr')
    s.box(bx0, bx0 + t, by0 + t, by1 - t, 0.0, h, 'travertine', 'tlr')
    s.box(bx1 - t, bx1, by0 + t, by1 - t, 0.0, h, 'travertine', 'tlr')
    s.add([(bx0 + t, by0 + t, h - 0.15), (bx1 - t, by0 + t, h - 0.15), (bx1 - t, by1 - t, h - 0.15), (bx0 + t, by1 - t, h - 0.15)], (0, 0, 1), 'water')


def build_L0():
    s = Sink()
    base(s)
    stair_and_vestibule(s)
    bath_block(s)
    terrace(s)
    return s


def build_L1():
    s = Sink()
    base(s, detail=False)
    stair_and_vestibule(s, detail=False)
    s.box(-HX, HX, Y_BLOCK, Y_N, 0.0, WALL_SIDE, 'stucco_ochre', 'fklr')
    s.box(-HX, HX, Y_BLOCK, Y_N, 0.0, WALL_SIDE, 'terracotta', 't')
    s.box(-18.0, 18.0, 30.0, 52.0, WALL_SIDE, 20.0, 'terracotta', 'fktlr')
    s.box(-10.0, 10.0, Y_BLOCK, 18.0, WALL_SIDE, 22.0, 'terracotta', 'fktlr')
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


def build(name, parts, fit):
    """Builds a bath of its own from other scripts: `parts` maps '_L0', '_L1', '_inside' and '_rooms' to functions of a Sink; `fit`
    gives (lamps, steam, people) afterwards. Writes the .blend, the .glb and <name>_inside.json next to this script."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    exp = bpy.data.collections.new('export')
    bpy.context.scene.collection.children.link(exp)
    out = {}
    for part, make in parts.items():
        s = Sink()
        make(s)
        ob = make_object(name + part, s, exp)
        ob.data.calc_loop_triangles()
        out[part] = len(ob.data.loop_triangles)
    lamps, steam, folk = fit()
    with open(os.path.join(HERE, name + '_inside.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(lamps=lamps, steam=steam, air=[[round(v, 2) for v in p] for p in AIR], people=folk), f, separators=(',', ':'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'))
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, name + '.glb'), export_format='GLB', use_active_collection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_texcoords=False, export_normals=False, export_tangents=False, export_vertex_color='NONE',
                              export_image_format='NONE', export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
    print('TRIS', out)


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
    fit = make_object(NAME + '_inside', inside(), exp)
    boxes = Sink()
    room_boxes(boxes)
    make_object(NAME + '_rooms', boxes, exp)
    with open(os.path.join(HERE, NAME + '_inside.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(lamps=[[round(v, 2) for v in p] for p in LAMPS], steam=[[round(v, 2) for v in p] for p in STEAM], air=[[round(v, 2) for v in p] for p in AIR], people=people()), f, separators=(',', ':'))
    out = {}
    for ob in (l0, l1, fit):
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
