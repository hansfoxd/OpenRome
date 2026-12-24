"""lm-0005 Curia Iulia.

    blender --background --factory-startup --python models/lm-0005_curia_iulia_build.py

Builds lm-0005_curia_iulia_L0, _L1, _inside (what a meeting needs) and _rooms (for the shading) in collection `export`, saves the
.blend and exports the .glb next to this script, with _inside.json (lamps, senators). Origin: centre of plinth plus porch plus stair on the pad level (Z = 0); the facade, porch and
stair face +Y. Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_cella as CE
import lm_inside as I

NAME = 'lm-0005_curia_iulia'
PALETTE = {'stucco_white': 0xeee6d3, 'marble': 0xeeeae0, 'brick': 0xa8654a, 'bronze': 0x9a7a3c,
           'bronze_dark': 0x6e5530, 'tile': 0xb06a48, 'timber': 0x7b5b3d, 'cloth': 0xcdbf9d}

# Numbers are written in the frame of the hall (centre of the hall at y = 0) and moved by YC at the end.
SKIRT = -1.0                         # plinth reaches 1 m below the pad
HX, HY = 10.5, 14.0                  # hall wall half-width and half-depth (21.0 x 28.0 m)
PLX, PLY = 11.1, 14.6                # plinth half-width and half-depth (marble base course)
Z_F = 2.1                            # floor (plinth top): 7 steps of 0.3
PORCH_X, PORCH_Y1 = 6.4, 18.0        # front platform half-width and front edge
STEPS, TREAD = 7, 0.45
STAIR_TOP = Z_F - 0.05
LOW = 5                              # steps that go on below the pad: the Comitium in front lies about 1.2 m lower
STAIR_Y0 = PORCH_Y1
Z_E = 18.4                           # underside of the roof slab at the eaves
RISE = 3.0                           # apex 21.4 above the pad
YC = (PORCH_Y1 + STEPS * TREAD + (-PLY)) / 2.0    # 3.275: centre of the whole footprint
BX0, BX1, BY0, BY1 = 9.0, 11.1, 13.2, 14.6        # corner buttress (brick), as seen at the front right
COL_X = (2.1, 5.1)                   # porch column axes (the middle bay frames the door)
COL_Y = 16.3
PORCH_H = 7.4                        # column height base to capital top
Z_PE = Z_F + PORCH_H                 # porch entablature underside
WALL = 1.2                           # hall wall (est); the room inside is 18.6 by 25.6 m
DOOR = (3.6, 7.0)                    # doorway, open, the bronze leaves folded back
AISLE = 2.7                          # half width of the floor between the senators' steps (5.4 m, as in the standing hall)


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
        s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)

    def prism_x(s, prof, x0, x1, mat):
        """Profile in (y, z), counter-clockwise seen from +X, extruded along X from x0 to x1."""
        n = len(prof)
        for i in range(n):
            (ya, za), (yb, zb) = prof[i], prof[(i + 1) % n]
            s.add([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], (0, zb - za, -(yb - ya)), mat)
        s.add([(x1, y, z) for y, z in prof], (1, 0, 0), mat)
        s.add([(x0, y, z) for y, z in prof], (-1, 0, 0), mat)

    def prism_y(s, prof, y0, y1, mats, mat_end):
        """Convex profile in (x, z), CCW seen from -Y, extruded along Y; one material per edge."""
        n = len(prof)
        for i in range(n):
            (xa, za), (xb, zb) = prof[i], prof[(i + 1) % n]
            s.add([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], (zb - za, 0, -(xb - xa)), mats[i])
        s.add([(x, y1, z) for x, z in prof], (0, 1, 0), mat_end)
        s.add([(x, y0, z) for x, z in prof], (0, -1, 0), mat_end)

    def plinth(s, z0, z1, mat):
        """T outline: hall rectangle plus the narrower porch platform in front."""
        out = [(-PLX, -PLY), (PLX, -PLY), (PLX, PLY), (PORCH_X, PLY), (PORCH_X, PORCH_Y1),
               (-PORCH_X, PORCH_Y1), (-PORCH_X, PLY), (-PLX, PLY)]
        for i in range(len(out)):
            (xa, ya), (xb, yb) = out[i], out[(i + 1) % len(out)]
            s.add([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], ((yb - ya), -(xb - xa), 0), mat)
        for q in ([(-PLX, -PLY), (PLX, -PLY), (PLX, PLY), (PORCH_X, PLY), (-PORCH_X, PLY), (-PLX, PLY)],
                  [(-PORCH_X, PLY), (PORCH_X, PLY), (PORCH_X, PORCH_Y1), (-PORCH_X, PORCH_Y1)]):
            s.add([(x, y, z1) for x, y in q], (0, 0, 1), mat)
            s.add([(x, y, z0) for x, y in q], (0, 0, -1), mat)


def stair(s):
    riser = STAIR_TOP / STEPS
    yf = STAIR_Y0 + STEPS * TREAD
    foot, zb = yf + LOW * TREAD, -LOW * riser
    pts = [(STAIR_Y0 - 0.4, zb - 0.6), (foot, zb - 0.6), (foot, zb)]
    for k in range(1 - LOW, STEPS + 1):
        z = k * riser
        pts.append((yf - (k - 1) * TREAD, z))
        pts.append((yf - k * TREAD, z))
    pts.append((STAIR_Y0 - 0.4, STAIR_TOP))
    out = []
    for p in pts:
        if out and abs(out[-1][0] - p[0]) < 1e-9 and abs(out[-1][1] - p[1]) < 1e-9:
            continue
        out.append(p)
    s.prism_x(out, -PORCH_X + 0.3, PORCH_X - 0.3, 'marble')


def column(s, cx, cy):
    s.box(cx - 0.55, cx + 0.55, cy - 0.55, cy + 0.55, Z_F - 0.05, Z_F + 0.4, 'marble')
    s.cyl(cx, cy, 0.4, Z_F + 0.35, Z_PE - 0.85, 'marble')
    s.box(cx - 0.6, cx + 0.6, cy - 0.6, cy + 0.6, Z_PE - 0.9, Z_PE + 0.05, 'marble')


def hall(s):
    s.plinth(SKIRT, Z_F, 'marble')
    CE.room(s, HX, -HY, HY, Z_F, Z_E - 0.2, DOOR, t=WALL, wall='stucco_white', ceiling='bronze_dark', image=None)
    for sx in (-1, 1):
        for (y0, y1) in ((BY0, BY1), (-BY1, -BY0)):
            x0, x1 = sorted((sx * BX0, sx * BX1))
            s.box(x0, x1, y0, y1, Z_F - 0.05, Z_E - 0.35, 'brick')
    s.box(-8.9, 8.9, -HY - 0.1, -HY + 0.1, Z_F - 0.05, Z_E - 0.5, 'brick')              # bare brick at the rear
    for sx in (-1, 1):                                                                  # marble revetment, lower facade
        x0, x1 = sorted((sx * (DOOR[0] / 2 + 0.3), sx * 8.9))
        s.box(x0, x1, HY - 0.05, HY + 0.1, Z_F - 0.05, Z_F + 7.0, 'marble')
    # two blind doors beside the porch (the open one in the middle comes with the room)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * 6.2, sx * 8.2))
        s.box(x0, x1, HY + 0.1, HY + 0.2, Z_F + 0.2, Z_F + 5.2, 'marble')
        x0, x1 = sorted((sx * 6.45, sx * 7.95))
        s.box(x0, x1, HY + 0.15, HY + 0.25, Z_F + 0.45, Z_F + 4.95, 'bronze_dark')
    # three tall windows over the porch roof, framed in marble
    for wx in (-7.2, 0.0, 7.2):
        s.box(wx - 1.5, wx + 1.5, HY + 0.05, HY + 0.2, Z_F + 10.4, Z_F + 15.0, 'marble')
        s.box(wx - 1.15, wx + 1.15, HY + 0.15, HY + 0.3, Z_F + 10.75, Z_F + 14.65, 'bronze_dark')
        s.box(wx - 1.15, wx + 1.15, HY - WALL - 0.06, HY - WALL + 0.1, Z_F + 10.75, Z_F + 14.65, 'bronze')      # the same from inside
    # high windows in the long walls
    for sx in (-1, 1):
        for wy in (-9.0, -3.0, 3.0, 9.0):
            xo = sx * HX
            x0, x1 = sorted((xo - 0.05 * sx, xo + 0.15 * sx))
            s.box(x0, x1, wy - 1.0, wy + 1.0, Z_F + 10.0, Z_F + 14.0, 'bronze_dark')
            xi = sx * (HX - WALL)
            x0, x1 = sorted((xi - 0.06 * sx, xi + 0.1 * sx))
            s.box(x0, x1, wy - 1.0, wy + 1.0, Z_F + 10.0, Z_F + 14.0, 'bronze')
    # cornice and roof; the gable end is the pediment
    s.box(-HX - 0.7, HX + 0.7, -HY - 0.7, HY + 0.7, Z_E - 1.1, Z_E - 0.25, 'marble')
    zr = Z_E - 0.3
    s.prism_y([(-HX - 0.9, zr), (HX + 0.9, zr), (HX + 0.9, Z_E), (0, Z_E + RISE), (-HX - 0.9, Z_E)],
              -HY - 0.8, HY + 0.8, ['stucco_white', 'stucco_white', 'tile', 'tile', 'stucco_white'], 'stucco_white')


def senate(s):
    """Inside: three broad low steps along each side for the senators' benches, the dais of the presiding consuls against the back
    wall with the Victory of Augustus on her globe, and her altar. Three niches with statues in each side wall."""
    z, wx = Z_F + 0.06, HX - WALL
    y0, y1 = -8.6, 10.4
    edge = (AISLE, 4.75, 6.95)
    for sx in (-1, 1):
        for k, e in enumerate(edge):
            x0, x1 = sorted((sx * e, sx * (wx + 0.05)))
            s.box(x0, x1, y0 + 0.02 * k, y1 - 0.02 * k, Z_F, z + 0.24 * (k + 1), 'marble')
            for ya, yb in ((y0 + 0.5, 0.2), (1.6, y1 - 0.5)):                             # benches, a gap in the middle to pass
                a, b = sorted((sx * (e + 1.35), sx * (e + 1.8)))
                s.box(a, b, ya, yb, z + 0.24 * (k + 1) + 0.36, z + 0.24 * (k + 1) + 0.44, 'bronze_dark')
                for y in (ya + 0.2, (ya + yb) / 2, yb - 0.2):
                    s.box(a + 0.04, b - 0.04, y - 0.08, y + 0.08, z + 0.24 * (k + 1) - 0.02, z + 0.24 * (k + 1) + 0.38, 'bronze_dark')
        for y in (-6.2, 0.9, 8.0):
            a, b = sorted((sx * (wx - 0.12), sx * (wx + 0.05)))
            s.box(a, b, y - 1.35, y + 1.35, z + 2.3, z + 6.6, 'marble')
            a, b = sorted((sx * (wx - 0.16), sx * (wx - 0.05)))
            s.box(a, b, y - 0.95, y + 0.95, z + 2.75, z + 6.1, 'brick')
            a, b = sorted((sx * (wx - 0.95), sx * (wx + 0.03)))
            s.box(a, b, y - 0.75, y + 0.75, z + 2.45, z + 2.8, 'marble')
            CE.figure(s, sx * (wx - 0.55), y - 0.2, z + 2.78, 2.1, 'marble')
    yb = -HY + WALL
    s.box(-4.6, 4.6, yb - 0.05, yb + 3.3, Z_F, z + 0.25, 'marble')                         # the dais, two steps
    s.box(-4.2, 4.2, yb - 0.03, yb + 2.9, Z_F + 0.01, z + 0.5, 'marble')
    for x in (-1.9, 1.9):                                                                 # the consuls' chairs
        s.box(x - 0.35, x + 0.35, yb + 1.7, yb + 2.2, z + 0.92, z + 1.0, 'bronze')
        for sx in (-1, 1):
            s.box(x + sx * 0.28 - 0.05, x + sx * 0.28 + 0.05, yb + 1.74, yb + 2.16, z + 0.48, z + 0.94, 'bronze')
    s.box(-0.8, 0.8, yb + 0.15, yb + 1.45, z + 0.48, z + 2.3, 'marble')                    # Victory on the globe
    s.box(-0.95, 0.95, yb + 0.02, yb + 1.6, z + 2.28, z + 2.5, 'marble')
    CE.drum(s, 0.0, yb + 0.8, 0.25, 0.55, z + 2.45, z + 2.8, 'bronze', 10)
    CE.drum(s, 0.0, yb + 0.8, 0.55, 0.25, z + 2.78, z + 3.2, 'bronze', 10)
    CE.figure(s, 0.0, yb + 0.8, z + 3.18, 2.2, 'bronze')
    for sx in (-1, 1):                                                                    # her wings
        s.add([(sx * 0.18, yb + 0.6, z + 4.2), (sx * 1.05, yb + 0.45, z + 5.5), (sx * 0.5, yb + 0.5, z + 3.8)], (0, 1, 0), 'bronze')
        s.add([(sx * 0.18, yb + 0.58, z + 4.2), (sx * 1.05, yb + 0.43, z + 5.5), (sx * 0.5, yb + 0.48, z + 3.8)], (0, -1, 0), 'bronze')
    s.box(-0.6, 0.6, yb + 4.3, yb + 5.2, Z_F, z + 1.05, 'marble')                          # her altar
    s.box(-0.72, 0.72, yb + 4.18, yb + 5.32, z + 1.03, z + 1.2, 'marble')


def session(s):
    """What a meeting of the Senate needs besides (all est): lamps on stands, the clerks' table with their tablets beside the
    dais, their stools, and the box of scrolls. Returns the lamps and the people: senators on the benches, who come in by the porch."""
    z, tier = Z_F + 0.06, lambda k: Z_F + 0.06 + 0.24 * (k + 1)
    hall = I.Hall(off=(0.0, -YC))
    for sx in (-1, 1):
        for y in (-8.35, 10.65):                                                          # at the foot of the steps
            hall.stand(s, sx * 2.45, y, z, 1.9, 2.4)
        for y in (-7.9, 0.9, 9.7):                                                        # along the walls, on the top step
            hall.stand(s, sx * 8.85, y, tier(2), 1.8, 2.2)
    yb = -HY + WALL
    for sx in (-1, 1):                                                                    # the clerks of the acta, before the dais
        x = sx * 3.55
        I.table(s, x - 0.55, x + 0.55, yb + 3.95, yb + 4.45, z)
        CE.box(s, x - 0.35, x - 0.05, yb + 4.05, yb + 4.3, z + 0.77, z + 0.8, 'cloth')
        CE.box(s, x + 0.12, x + 0.36, yb + 4.08, yb + 4.3, z + 0.77, z + 0.82, 'bronze_dark')
    # the ways: in by the porch, down the middle, and to the steps through the gap in the benches
    foot = STAIR_Y0 + STEPS * TREAD
    hall.node('S', 0, foot + 1.6, -0.88, door=True)
    hall.node('S1', 0, foot + 0.2, 0.0, 'S')
    hall.node('P', 0, STAIR_Y0 - 0.3, Z_F, 'S1')
    hall.node('D', 0, HY - 0.6, Z_F + 0.08, 'P')
    for k, y in enumerate((9.0, 5.0, 0.9, -3.5, -6.6)):
        hall.node('F%d' % k, 0, y, z, 'F%d' % (k - 1) if k else 'D')
    edge = (AISLE, 4.75, 6.95)
    for sx, side in ((-1, 'W'), (1, 'E')):
        for k, e in enumerate(edge):
            hall.node('%s%d' % (side, k), sx * (e + 0.55), 0.9, tier(k), '%s%d' % (side, k - 1) if k else 'F2')
            for ya, yb_ in ((-8.1, 0.2), (1.6, 9.9)):
                n = 8
                for i in range(n):
                    y = ya + (yb_ - ya) * (i + 0.5) / n
                    hall.spot('sit', '%s%d' % (side, k), sx * (e + 1.55), y, tier(k), -90 * sx, 'senate')
    for sx in (-1, 1):                                                                    # some stand about by the door
        hall.group('F0', sx * 1.35, 10.2, z, 2, 'senate', 0.6, 0.5)
    people = hall.people('senate', ['Senator', 'A senator at the meeting in the Senate house.'], [7, 16], [[7, 40], [8, 66], [13, 50], [15, 24]],
                         stay=dict(sit=[240, 900]), hush=1, radius=90)
    return hall, people


def porch(s):
    for cx in COL_X:
        for sx in (-1, 1):
            column(s, sx * cx, COL_Y)
    s.box(-6.0, 6.0, HY - 0.05, COL_Y + 1.4, Z_PE, Z_PE + 1.3, 'marble')          # entablature
    s.box(-6.2, 6.2, HY - 0.05, COL_Y + 1.6, Z_PE + 1.25, Z_PE + 1.65, 'tile')    # flat roof on the veranda


def build_L0():
    s = Sink()
    hall(s)
    senate(s)
    stair(s)
    porch(s)
    return s


def build_L1():
    s = Sink()
    s.plinth(SKIRT, Z_F, 'marble')
    yf = STAIR_Y0 + STEPS * TREAD
    foot, zb = yf + LOW * TREAD, -LOW * STAIR_TOP / STEPS
    s.prism_x([(STAIR_Y0 - 0.4, zb - 0.6), (foot, zb - 0.6), (foot, zb), (STAIR_Y0 - 0.4, STAIR_TOP)],
              -PORCH_X + 0.3, PORCH_X - 0.3, 'marble')
    s.box(-HX, HX, -HY, HY, Z_F - 0.05, Z_E - 0.2, 'stucco_white')
    s.box(-6.0, 6.0, HY - 0.05, COL_Y + 1.4, Z_F + 0.4, Z_PE + 1.65, 'marble')
    zr = Z_E - 0.3
    s.prism_y([(-HX - 0.9, zr), (HX + 0.9, zr), (HX + 0.9, Z_E), (0, Z_E + RISE), (-HX - 0.9, Z_E)],
              -HY - 0.8, HY + 0.8, ['stucco_white', 'stucco_white', 'tile', 'tile', 'stucco_white'], 'stucco_white')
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
    me.from_pydata([(v[0], v[1] - YC, v[2]) for v in sink.V], [], sink.F)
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
    s0 = build_L0()
    make_object(NAME + '_rooms', CE.split_rooms(s0), exp)      # the hall, for the occlusion bake of convert.py
    l0 = make_object(NAME + '_L0', s0, exp)
    fit = Sink()
    hall_, people = session(fit)
    make_object(NAME + '_inside', fit, exp)                    # loaded by the game when one comes near
    I.write_json(HERE, NAME, hall_, people)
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
