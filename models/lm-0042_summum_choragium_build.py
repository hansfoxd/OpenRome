"""lm-0042 Summum Choragium.

    blender --background --factory-startup --python models/lm-0042_summum_choragium_build.py

Builds lm-0042_summum_choragium_L0 and _L1 in collection `export`, saves the .blend and
exports the .glb next to this script. Origin: building centre on the pad level (Z = 0).
Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_ways as W

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0042_summum_choragium'
PALETTE = {'brick': 0xa8654a, 'stucco_ochre': 0xcfa763, 'travertine': 0xddd2bc, 'reticulatum': 0x9a8b6a,
           'tufa': 0x9c8a68, 'tile': 0xb06a48, 'timber': 0x7b5b3d}

SKIRT = -5.0                 # foundation reaches here (lowest ground on the site is about -3 m)
OX, OY = 22.0, 15.0          # outer wall half-sides (44 x 30 m)
IX, IY = 14.0, 7.0           # court half-sides (28 x 14 m); wings 8 m deep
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


def build_L0():
    s = Sink()
    # foundation pad: footprint plus a 0.3 m plinth, skirt down to the lowest ground
    s.box(-OX - PLINTH, OX + PLINTH, -OY - PLINTH, OY + PLINTH, SKIRT, FLOOR, 'reticulatum')
    # walls, two storeys, brick outside and ochre stucco on the court
    ring(s, OX, OY, IX, IY, -0.5, H, 'brick', 'stucco_ochre', 'brick', gates=[(0.0, 1.2, 3.3)])
    # string course between the storeys
    ring(s, OX + 0.2, OY + 0.2, OX - 0.5, OY - 0.5, 3.4, 3.7, 'travertine', 'travertine', 'travertine')
    # cornice
    ring(s, OX + 0.3, OY + 0.3, OX - 0.5, OY - 0.5, 6.35, 6.75, 'travertine', 'travertine', 'travertine')
    # flat roof slab (shape inferred, grade D)
    ring(s, OX + ROOF_OUT, OY + ROOF_OUT, IX - ROOF_IN, IY - ROOF_IN, ROOF_Z0, ROOF_Z1, 'tile', 'tile', 'tile')
    # pilasters: 4 m bays on the long walls (gate in the middle bay), 5 m on the ends
    P = 0.25
    for k in range(1, 11):
        x = -OX + 4.0 * k
        for sy in (1, -1):
            y0, y1 = sorted((sy * (OY - 0.2), sy * (OY + P)))
            s.box(x - 0.3, x + 0.3, y0, y1, 0.1, 6.3, 'travertine')
    for k in range(1, 6):
        y = -OY + 5.0 * k
        for sx in (1, -1):
            x0, x1 = sorted((sx * (OX - 0.2), sx * (OX + P)))
            s.box(x0, x1, y - 0.3, y + 0.3, 0.1, 6.3, 'travertine')
    # gate on the front (+Y) wall: surround and double door, open
    W.frame(s.box, 'x', 0.0, 1.2, OY - 0.2, OY + 0.3, 0.05, 3.3, 5.0, 'travertine', 'timber', (OY - 1.5, OY - 0.25))
    for k in range(1, 6):                                # the street lies 1.2 m lower than the court: steps up to the gate
        s.box(-2.2 + 0.01 * k, 2.2 - 0.01 * k, OY, OY + PLINTH + 0.36 * k, -2.4 - 0.02 * k, FLOOR - 0.29 * k, 'travertine')
    return s


def build_L1():
    s = Sink()
    s.box(-OX - PLINTH, OX + PLINTH, -OY - PLINTH, OY + PLINTH, SKIRT, FLOOR, 'reticulatum')
    ring(s, OX, OY, IX, IY, -0.5, H, 'brick', 'stucco_ochre', 'brick')
    ring(s, OX + ROOF_OUT, OY + ROOF_OUT, IX - ROOF_IN, IY - ROOF_IN, ROOF_Z0, ROOF_Z1, 'tile', 'tile', 'tile')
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

