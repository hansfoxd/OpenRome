"""lm-0043 Castra Misenatium.

    blender --background --factory-startup --python models/lm-0043_castra_misenatium_build.py

Builds lm-0042_summum_choragium_L0 and _L1 in collection `export`, saves the .blend and
exports the .glb next to this script. Origin: building centre on the pad level (Z = 0).
Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_ways as W

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0043_castra_misenatium'
PALETTE = {'brick': 0xa8654a, 'stucco_ochre': 0xcfa763, 'travertine': 0xddd2bc, 'reticulatum': 0x9a8b6a,
           'tufa': 0x9c8a68, 'tile': 0xb06a48, 'timber': 0x7b5b3d}

SKIRT = -5.0                 # foundation reaches here (lowest ground on the site is about -3 m)
OX, OY = 35.0, 25.0          # outer wall half-sides (70 x 50 m)
IX, IY = 25.0, 13.0          # court half-sides (50 x 26 m); wings 10 m (side) and 12 m (ends) deep
PLINTH = 0.3                 # foundation pad proud of the wall line
FLOOR = 0.15                 # pad and court top
H = 7.0                      # wall top (two storeys)
ROOF_OUT, ROOF_IN = 0.6, 0.5 # roof slab overhang outside and over the court
ROOF_Z0, ROOF_Z1 = 6.8, 7.3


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



def ring(s, ox, oy, ix, iy, z0, z1, mo, mi, mt, mb=None, gates=(), west=()):
    """Closed rectangular ring prism: outer half-sides ox,oy; inner ix,iy; materials outside, inside, top, bottom.
    gates: openings (x, half width, top) in the front (+Y) side, west: (y, half width, top) in the -X side."""
    mb = mb or mt
    if gates:
        W.segment(s, (-ox, oy), (ox, oy), (ix, iy), (-ix, iy), z0, z1, [((x, oy), w, h, None) for x, w, h in gates], mo, mi, mt, mb)
    else:
        s.add([(-ox, oy, z0), (ox, oy, z0), (ox, oy, z1), (-ox, oy, z1)], (0, 1, 0), mo)
        s.add([(-ix, iy, z0), (ix, iy, z0), (ix, iy, z1), (-ix, iy, z1)], (0, -1, 0), mi)
    s.add([(-ox, -oy, z0), (ox, -oy, z0), (ox, -oy, z1), (-ox, -oy, z1)], (0, -1, 0), mo)
    s.add([(ox, -oy, z0), (ox, oy, z0), (ox, oy, z1), (ox, -oy, z1)], (1, 0, 0), mo)
    if west:
        W.segment(s, (-ox, -oy), (-ox, oy), (-ix, iy), (-ix, -iy), z0, z1, [((-ox, y), w, h, None) for y, w, h in west], mo, mi, mt, mb)
    else:
        s.add([(-ox, -oy, z0), (-ox, oy, z0), (-ox, oy, z1), (-ox, -oy, z1)], (-1, 0, 0), mo)
        s.add([(-ix, -iy, z0), (-ix, iy, z0), (-ix, iy, z1), (-ix, -iy, z1)], (1, 0, 0), mi)
    s.add([(-ix, -iy, z0), (ix, -iy, z0), (ix, -iy, z1), (-ix, -iy, z1)], (0, 1, 0), mi)
    s.add([(ix, -iy, z0), (ix, iy, z0), (ix, iy, z1), (ix, -iy, z1)], (-1, 0, 0), mi)
    for z, h, m in ((z1, (0, 0, 1), mt), (z0, (0, 0, -1), mb)):
        if not gates:
            s.add([(-ox, oy, z), (ox, oy, z), (ix, iy, z), (-ix, iy, z)], h, m)
        s.add([(-ox, -oy, z), (ox, -oy, z), (ix, -iy, z), (-ix, -iy, z)], h, m)
        s.add([(ox, -oy, z), (ox, oy, z), (ix, iy, z), (ix, -iy, z)], h, m)
        if not west:
            s.add([(-ox, -oy, z), (-ox, oy, z), (-ix, iy, z), (-ix, -iy, z)], h, m)



def column(s, cx, cy, r, z0, z1, mat, n=10):
    pts = [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        (x0, y0), (x1, y1) = pts[k], pts[(k + 1) % n]
        s.add([(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)], ((x0 + x1) / 2 - cx, (y0 + y1) / 2 - cy, 0), mat)
    s.add([(x, y, z1) for x, y in pts], (0, 0, 1), mat)
    s.add([(x, y, z0) for x, y in pts], (0, 0, -1), mat)


def build_L0():
    s = Sink()
    s.box(-OX - PLINTH, OX + PLINTH, -OY - PLINTH, OY + PLINTH, SKIRT, FLOOR, 'reticulatum')
    ring(s, OX, OY, IX, IY, -0.5, H, 'brick', 'stucco_ochre', 'brick', gates=[(0.0, 1.5, 3.3)])
    ring(s, OX + 0.2, OY + 0.2, OX - 0.5, OY - 0.5, 3.4, 3.7, 'travertine', 'travertine', 'travertine')
    ring(s, OX + 0.3, OY + 0.3, OX - 0.5, OY - 0.5, 6.35, 6.75, 'travertine', 'travertine', 'travertine')
    ring(s, OX + ROOF_OUT, OY + ROOF_OUT, IX - ROOF_IN, IY - ROOF_IN, ROOF_Z0, ROOF_Z1, 'tile', 'tile', 'tile')
    # portico round the court: slab 3.0 deep on the wall, columns on its edge (3.5 m spacing)
    PX, PY = IX - 3.0, IY - 3.0
    ring(s, IX + 0.2, IY + 0.2, PX, PY, 3.4, 3.8, 'tile', 'tile', 'tile')
    nx, ny = 14, 7
    for k in range(nx + 1):
        x = -PX + 2 * PX * k / nx
        for sy in (1, -1):
            column(s, x, sy * PY, 0.25, 0.1, 3.5, 'travertine')
    for k in range(1, ny):
        y = -PY + 2 * PY * k / ny
        for sx in (1, -1):
            column(s, sx * PX, y, 0.25, 0.1, 3.5, 'travertine')
    # shrine (sacellum) in the court, small podium with flat roof (est)
    s.box(-3.0, 3.0, -6.0, -1.0, 0.1, 4.5, 'travertine')
    s.box(-3.3, 3.3, -6.3, -0.7, 4.5, 4.8, 'tile')
    # pilasters: 5 m bays on all four walls; none where the gatehouse stands
    P = 0.25
    for k in range(1, 14):
        x = -OX + 5.0 * k
        for sy in (1, -1):
            if sy == 1 and abs(x) < 4.5: continue
            y0, y1 = sorted((sy * (OY - 0.2), sy * (OY + P)))
            s.box(x - 0.3, x + 0.3, y0, y1, 0.1, 6.3, 'travertine')
    for k in range(1, 10):
        y = -OY + 5.0 * k
        for sx in (1, -1):
            x0, x1 = sorted((sx * (OX - 0.2), sx * (OX + P)))
            s.box(x0, x1, y - 0.3, y + 0.3, 0.1, 6.3, 'travertine')
    # gatehouse: projecting block on the front (+Y) wall, door and surround, roof cap
    W.segment(s, (-4.0, OY + 2.5), (4.0, OY + 2.5), (4.0, OY - 0.2), (-4.0, OY - 0.2), 0.1, 9.0, [((0.0, OY), 1.5, 3.32, None)], 'brick')
    for sx in (-1, 1):                                   # and its two ends
        s.add([(sx * 4.0, OY - 0.2, 0.1), (sx * 4.0, OY + 2.5, 0.1), (sx * 4.0, OY + 2.5, 9.0), (sx * 4.0, OY - 0.2, 9.0)], (sx, 0, 0), 'brick')
    s.box(-4.3, 4.3, OY - 0.2, OY + 2.8, 9.0, 9.3, 'tile')
    W.frame(s.box, 'x', 0.0, 1.5, OY + 2.4, OY + 2.62, 0.05, 3.3, 5.2, 'travertine', 'timber', (OY + 0.8, OY + 2.35))
    return s


def build_L1():
    s = Sink()
    s.box(-OX - PLINTH, OX + PLINTH, -OY - PLINTH, OY + PLINTH, SKIRT, FLOOR, 'reticulatum')
    ring(s, OX, OY, IX, IY, -0.5, H, 'brick', 'stucco_ochre', 'brick')
    ring(s, OX + ROOF_OUT, OY + ROOF_OUT, IX - ROOF_IN, IY - ROOF_IN, ROOF_Z0, ROOF_Z1, 'tile', 'tile', 'tile')
    s.box(-4.0, 4.0, OY - 0.2, OY + 2.5, 0.1, 9.0, 'brick')
    s.box(-4.3, 4.3, OY - 0.2, OY + 2.8, 9.0, 9.3, 'tile')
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

