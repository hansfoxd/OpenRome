"""lm-0039 Meta Sudans.

    blender --background --factory-startup --python models/lm-0039_meta_sudans_build.py

Builds lm-0039_meta_sudans_L0 and _L1 in collection `export`, saves the .blend and
exports the .glb next to this script. Origin: basin centre on the ground (Z = 0).
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0039_meta_sudans'
PALETTE = {'travertine': 0xddd2bc, 'brick': 0xa8654a, 'stucco_white': 0xeee6d3, 'bronze': 0x9a7a3c, 'water': 0x5f7f86}

BOT = -1.0
STEP_R0, STEP_R1, STEP_TOP = 8.0, 7.2, 0.30
KERB_R1, KERB_TOP = 6.4, 0.85
WATER_TOP = 0.55
ISLE_R, ISLE_TOP = 4.6, 1.0
DRUM_R, DRUM_TOP = 3.6, 5.0
CORN_R, CORN_TOP = 4.0, 5.5
CONE = [(5.5, 3.3)]   # (z, r) cone base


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





def lathe(s, prof, n):
    """Solid of revolution about Z. prof = [(r, z, mat)] runs outwards along the bottom, up the
    outside and back in to the axis; the edge from point i-1 to i takes mat of point i.
    The first and last points are on the axis (r = 0)."""
    P = lambda r, i: (r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n))
    for k in range(1, len(prof)):
        (r0, z0, _), (r1, z1, mat) = prof[k - 1], prof[k]
        dr, dz = r1 - r0, z1 - z0
        if r0 == 0 or r1 == 0:                      # disc cap
            r, z = (r1, z1) if r0 == 0 else (r0, z0)
            s.add([(*P(r, i), z) for i in range(n)], (0, 0, -dr), mat)
            continue
        for i in range(n):
            a0, a1 = P(r0, i), P(r0, i + 1)
            b0, b1 = P(r1, i), P(r1, i + 1)
            am = 2 * math.pi * (i + 0.5) / n
            s.add([(a0[0], a0[1], z0), (a1[0], a1[1], z0), (b1[0], b1[1], z1), (b0[0], b0[1], z1)],
                  (dz * math.cos(am), dz * math.sin(am), -dr), mat)


def build_L0():
    s = Sink()
    T, B, S, W, Z = 'travertine', 'brick', 'stucco_white', 'water', 'bronze'
    prof = [(0, BOT, T), (STEP_R0, BOT, T), (STEP_R0, STEP_TOP, T), (STEP_R1, STEP_TOP, T),
            (STEP_R1, KERB_TOP, T), (KERB_R1, KERB_TOP, T), (KERB_R1, WATER_TOP, T),
            (ISLE_R, WATER_TOP, W), (ISLE_R, ISLE_TOP, T), (DRUM_R, ISLE_TOP, T),
            (DRUM_R, DRUM_TOP, B), (CORN_R, DRUM_TOP, T), (CORN_R, CORN_TOP, T), (CONE[0][1], CORN_TOP, T),
            (2.55, 8.65, S), (2.75, 8.65, T), (2.75, 8.95, T), (2.35, 8.95, T),
            (1.6, 12.25, S), (1.8, 12.25, T), (1.8, 12.55, T), (1.45, 12.55, T),
            (0.55, 16.0, S), (0.4, 17.0, Z), (0, 17.0, Z)]
    lathe(s, prof, 32)
    return s


def build_L1():
    s = Sink()
    prof = [(0, BOT, 'travertine'), (STEP_R0, BOT, 'travertine'), (STEP_R0, KERB_TOP, 'travertine'),
            (KERB_R1, KERB_TOP, 'travertine'), (KERB_R1, WATER_TOP, 'travertine'), (ISLE_R, WATER_TOP, 'water'),
            (DRUM_R, DRUM_TOP, 'brick'), (CONE[0][1], DRUM_TOP, 'stucco_white'),
            (0.5, 17.0, 'stucco_white'), (0, 17.0, 'stucco_white')]
    lathe(s, prof, 6)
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

