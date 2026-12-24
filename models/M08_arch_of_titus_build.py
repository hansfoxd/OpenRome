"""M08 Arch of Titus.

    blender --background --factory-startup --python models/M08_arch_of_titus_build.py

Builds M08_arch_of_titus_L0 and _L1 in collection `export`, saves
models/M08_arch_of_titus.blend and exports models/M08_arch_of_titus.glb.
Origin: centre of the passage on the ground. Passage runs along Y, front +Y.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'M08_arch_of_titus'

# ---------------------------------------------------------------- dimensions
W = 13.5            # width of the body
HW = W / 2
D = 4.75            # depth through the passage
HD = D / 2
PW = 5.36           # passage width
PH = 8.3            # passage height at the crown
R = PW / 2
SPRING = PH - R     # springing level
ARC = 16            # segments in the half circle
PLINTH = 1.5        # buried below the ground
E0, E1, E2, E3 = 8.9, 9.9, 10.6, 11.0   # epistyle, frieze, cornice, attic start
A1, TOP = 14.7, 15.4                    # attic cornice, top of the arch
COL_X = HW - (HW - R) / 2               # column axis on each pier
COL_R = 0.6

PALETTE = {'marble': 0xeeeae0, 'travertine': 0xddd2bc}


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


def arc_pts():
    # from left springing over the crown to right springing
    return [(-R * math.cos(math.pi * i / ARC), SPRING + R * math.sin(math.pi * i / ARC)) for i in range(ARC + 1)]


def build_L0():
    s = Sink()
    m, t = 'marble', 'travertine'
    # piers down to the buried plinth, with the reveals of the passage
    s.box(-HW, -R, -HD, HD, -PLINTH, E0, m)
    s.box(R, HW, -HD, HD, -PLINTH, E0, m)
    # passage floor (paving level) and the fill under it
    s.box(-R, R, -HD, HD, -PLINTH, 0.0, t, 'bt')
    # spandrels over the arch, front and back, as strips above the arc
    P = arc_pts()
    for yy, h in ((HD, 1), (-HD, -1)):
        for i in range(ARC):
            (xa, za), (xb, zb) = P[i], P[i + 1]
            s.add([(xa, yy, za), (xb, yy, zb), (xb, yy, E0), (xa, yy, E0)], (0, h, 0), m)
    # barrel vault with coffers: 5 recessed coffers across, 3 along the passage
    cof = {1, 4, 7, 10, 13}
    ys = [-HD, -HD + 0.325, -HD + 1.475, -HD + 1.8, -HD + 2.95, -HD + 3.275, HD - 0.325, HD]
    # rows: rib 0.325, coffer 1.15, rib 0.325 ... (3 coffers)
    rows = [(-HD + 0.325 + k * 1.475, -HD + 0.325 + k * 1.475 + 1.15) for k in range(3)]
    DEPTH = 0.25
    def pt(i, y, extra=0.0):
        x, z = P[i]
        # move radially outwards from the arch centre by `extra`
        v = Vector((x, z - SPRING)); v = v + v.normalized() * extra
        return (v.x, y, v.y + SPRING)
    for i in range(ARC):
        for ya, yb in [(-HD, rows[0][0]), (rows[0][1], rows[1][0]), (rows[1][1], rows[2][0]), (rows[2][1], HD)]:
            s.add([pt(i, ya), pt(i + 1, ya), pt(i + 1, yb), pt(i, yb)], (0, 0, -1) if i == ARC // 2 else (-(P[i][0] + P[i + 1][0]), 0, -(P[i][1] + P[i + 1][1] - 2 * SPRING)), m)
        if i in cof or (i - 1) in cof:
            pass
    # the strips above only cover the ribs between rows; coffer cells follow
    for i in range(ARC):
        incof = i in cof or (i - 1) in cof
        for (ya, yb) in rows:
            inward = (-(P[i][0] + P[i + 1][0]), 0, -(P[i][1] + P[i + 1][1] - 2 * SPRING))
            if not incof:
                s.add([pt(i, ya), pt(i + 1, ya), pt(i + 1, yb), pt(i, yb)], inward, t if False else m)
            else:
                s.add([pt(i, ya, DEPTH), pt(i + 1, ya, DEPTH), pt(i + 1, yb, DEPTH), pt(i, yb, DEPTH)], inward, t)
                for yy, h in ((ya, 1), (yb, -1)):
                    s.add([pt(i, yy), pt(i + 1, yy), pt(i + 1, yy, DEPTH), pt(i, yy, DEPTH)], (0, h, 0), m)
                if i in cof:
                    s.add([pt(i, ya), pt(i, yb), pt(i, yb, DEPTH), pt(i, ya, DEPTH)], (P[i + 1][0] - P[i][0], 0, P[i + 1][1] - P[i][1]), m)
                if (i - 1) in cof:
                    s.add([pt(i + 1, ya), pt(i + 1, yb), pt(i + 1, yb, DEPTH), pt(i + 1, ya, DEPTH)], (P[i][0] - P[i + 1][0], 0, P[i][1] - P[i + 1][1]), m)
    # entablature, with the breaks forward over the columns
    s.box(-HW, HW, -HD, HD, E0, E1, m)
    s.box(-HW + 0.1, HW - 0.1, -HD + 0.1, HD - 0.1, E1, E2, m, 'fkt')
    s.box(-HW, HW, -HD, HD, E1, E2, m, 'lr')
    s.box(-HW - 0.3, HW + 0.3, -HD - 0.3, HD + 0.3, E2, E3, m)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * COL_X, sy * HD
            y0, y1 = sorted((cy, cy + sy * 0.8))
            s.box(cx - 0.95, cx + 0.95, y0, y1, E0, E3, m)
    # attic with inscription plates and the crowning cornice
    s.box(-HW, HW, -HD, HD, E3, A1, m)
    s.box(-HW - 0.25, HW + 0.25, -HD - 0.25, HD + 0.25, A1, TOP, m)
    for sy in (-1, 1):
        y0, y1 = sorted((sy * HD, sy * (HD + 0.06)))
        s.box(-4.5, 4.5, y0, y1, 11.6, 14.0, t, 'fkt' if False else ('f' if sy > 0 else 'k') + 'tlr')
    # column bases, shafts and capitals, one on each pier face
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * COL_X, sy * HD
            y0, y1 = sorted((cy - sy * 0.3, cy + sy * 0.55))
            s.box(cx - 0.85, cx + 0.85, y0, y1, 0.0, 1.2, m, 'fkltr')
            s.cyl(cx, cy, 0.72, 1.2, 1.5, m)
            s.cyl(cx, cy, COL_R, 1.5, 7.6, m)
            s.cyl(cx, cy, 0.7, 7.6, 8.5, m)
            s.box(cx - 0.75, cx + 0.75, cy - 0.75, cy + 0.75, 8.5, E0, m, 'fkltr')
    # relief panels on the passage reveals, 5 cm proud
    for sx in (-1, 1):
        x0, x1 = sorted((sx * R, sx * (R - 0.05)))
        s.box(x0, x1, -1.7, 1.7, 1.8, 4.6, t, 'lr' if False else ('r' if sx < 0 else 'l') + 'tb')
    return s


def build_L1():
    s = Sink()
    m = 'marble'
    s.box(-HW, -R, -HD, HD, -PLINTH, E0, m)
    s.box(R, HW, -HD, HD, -PLINTH, E0, m)
    s.box(-R, R, -HD, HD, -PLINTH, 0.0, m, 'bt')
    s.box(-R, R, -HD, HD, PH, E0, m)
    s.box(-HW - 0.3, HW + 0.3, -HD - 0.3, HD + 0.3, E0, E3, m)
    s.box(-HW, HW, -HD, HD, E3, A1, m)
    s.box(-HW - 0.25, HW + 0.25, -HD - 0.25, HD + 0.25, A1, TOP, m)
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
