"""lm-0006 Basilica Aemilia (Basilica Paulli).

    blender --background --factory-startup --python models/lm-0006_basilica_aemilia_build.py

Builds lm-0006_basilica_aemilia_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the whole footprint (steps included) on the ground (Z = 0 is the Forum pavement; hall floor at +1.2).
The hall itself is centred 5.8 m behind the origin (-Y), see YO.
+Y is the front and points south-west on the plan (heading 208), towards the Forum and the Via Sacra:
the two-storey arcade of the tabernae is at +Y, the rear wall (towards the Templum Pacis and the Forum of
Nerva) at -Y. +X runs north-west along the hall (Curia and Argiletum), -X south-east (Temple of Antoninus
and Faustina).
"""
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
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
           'marble_cipollino': 0x8fa58c, 'tile': 0xb06a48}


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
    l0 = make_object(NAME + '_L0', build_L0(), exp)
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
