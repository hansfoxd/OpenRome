"""Basalt-paved platform round the Colosseum (M14), a test of K01 paving.

    blender --background --python models/K01_basalt_platform_test_build.py

A level apron from under the Colosseum's outer wall (ellipse 94 x 78 m, see
models/M14_colosseum_build.py) out to 18 m beyond it, about the width of the
paved ring that the excavations found, edged by the line of travertine cippi.
The top is flat, paved in travertine slabs (key travertine_paving, the slab texture of the K17 squares);
the outer 1.2 m is a kerb band of plain travertine and the outer edge a
travertine face that reaches 3 m down, so it stands clear of falling ground. The ground is levelled to the platform (tools/ground.js) and
the game hides the ground under it. Origin = Colosseum centre, so the landmark
that places it uses the Colosseum's position and heading.
 (basalt polygons 0.35 to 0.60 are a
texture, below the 15 cm geometry rule).
"""
import sys, os, math, random, json, struct
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for glTF export
try:
    import bpy
except ImportError:   # no Blender here: write the same .glb directly (see write_glb)
    bpy = None

A, B = 94.0, 78.0
INNER, OUTER = -2.0, 18.0     # offsets from the wall ellipse, m (inner is hidden under the wall)
KERB = 1.2                    # travertine band at the outer edge, m
N = 360
TOP, DEEP = 0.05, -3.0
NAME = 'K01_basalt_platform_test'
PALETTE = {'travertine_paving': 0xddd2bc, 'travertine': 0xddd2bc}
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else '.'


def pt(t, d, z):
    nx, ny = math.cos(t) / A, math.sin(t) / B
    l = math.hypot(nx, ny)
    return (A * math.cos(t) + nx / l * d, B * math.sin(t) + ny / l * d, z)


def build():
    rnd = random.Random(211)
    V, F, M = [], [], []

    def quad(q, key):
        b = len(V)
        V.extend(q)
        F.append([b, b + 1, b + 2, b + 3])
        M.append(key)

    for d0, d1, key in ((INNER, OUTER - KERB, 'travertine_paving'), (OUTER - KERB, OUTER, 'travertine')):
        for i in range(N):
            t0, t1 = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
            # counter-clockwise seen from above (ring outward, then along t)
            quad([pt(t0, d0, TOP), pt(t0, d1, TOP), pt(t1, d1, TOP), pt(t1, d0, TOP)], key)
    for i in range(N):   # outer kerb face, facing outward
        t0, t1 = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
        quad([pt(t0, OUTER, DEEP), pt(t1, OUTER, DEEP), pt(t1, OUTER, TOP), pt(t0, OUTER, TOP)], 'travertine')
    return V, F, M


def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(key):
    m = bpy.data.materials.new('pal_' + key)
    h = PALETTE[key]
    col = (srgb((h >> 16) & 255), srgb((h >> 8) & 255), srgb(h & 255), 1.0)
    m.diffuse_color = col
    m.use_nodes = True
    for nd in m.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED':
            nd.inputs['Base Color'].default_value = col
            nd.inputs['Roughness'].default_value = 0.9
    return m


def write_glb(path, V, F, M):
    """The .glb Blender would export for this model, written without Blender.

    One node and mesh named NAME_L0, one primitive per palette key, materials
    pal_<key>, positions turned to glTF's Y up as (x, z, -y), faces as triangle fans.
    """
    keys = [k for k in PALETTE if k in set(M)]
    blob, views, accs, prims = b'', [], [], []
    for mi, key in enumerate(keys):
        pos, idx = [], []
        for f, m in zip(F, M):
            if m != key:
                continue
            b = len(pos)
            pos.extend((V[i][0], V[i][2], -V[i][1]) for i in f)
            idx.extend([b + f.index(f[0]), b + 1, b + 2, b, b + 2, b + 3])
        pb = struct.pack('<%df' % (len(pos) * 3), *[c for p in pos for c in p])
        ib = struct.pack('<%dH' % len(idx), *idx)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(pb), 'target': 34962})
        accs.append({'bufferView': len(views) - 1, 'componentType': 5126, 'count': len(pos), 'type': 'VEC3',
                     'min': [min(p[a] for p in pos) for a in range(3)], 'max': [max(p[a] for p in pos) for a in range(3)]})
        blob += pb
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(ib), 'target': 34963})
        accs.append({'bufferView': len(views) - 1, 'componentType': 5123, 'count': len(idx), 'type': 'SCALAR'})
        blob += ib
        prims.append({'attributes': {'POSITION': len(accs) - 2}, 'indices': len(accs) - 1, 'material': mi})
    mats = []
    for key in keys:
        h = PALETTE[key]
        mats.append({'name': 'pal_' + key, 'doubleSided': True, 'pbrMetallicRoughness': {
            'baseColorFactor': [srgb((h >> 16) & 255), srgb((h >> 8) & 255), srgb(h & 255), 1],
            'metallicFactor': 0, 'roughnessFactor': 0.9}})
    doc = {'asset': {'version': '2.0', 'generator': NAME + '_build.py (no Blender)'}, 'scene': 0,
           'scenes': [{'name': 'Scene', 'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': NAME + '_L0'}],
           'materials': mats, 'meshes': [{'name': NAME + '_L0', 'primitives': prims}],
           'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    blob += b'\0' * (-len(blob) % 4)
    total = 12 + 8 + len(js) + 8 + len(blob)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(blob), 0x004E4942) + blob)


def main():
    if bpy is None:
        V, F, M = build()
        write_glb(os.path.join(HERE, NAME + '.glb'), V, F, M)
        print('wrote', NAME + '.glb', 'without Blender;', 2 * len(F), 'triangles')
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    V, F, M = build()
    exp = bpy.data.collections.new('export'); sc.collection.children.link(exp)
    ref = bpy.data.collections.new('ref'); sc.collection.children.link(ref)
    me = bpy.data.meshes.new(NAME + '_L0')
    me.from_pydata(V, [], F)
    keys = [k for k in PALETTE if k in set(M)]
    for k in keys:
        me.materials.append(material(k))
    me.polygons.foreach_set('material_index', [keys.index(m) for m in M])
    me.polygons.foreach_set('use_smooth', [False] * len(F))
    me.update(); me.validate()
    # check outward faces
    up = sum(1 for p in me.polygons if p.normal.z > 0.5)
    print('top faces up:', up, 'of', 2 * N)
    ob = bpy.data.objects.new(NAME + '_L0', me)
    exp.objects.link(ob)
    me.calc_loop_triangles()
    print('tris', len(me.loop_triangles))
    base = os.path.join(HERE, NAME)
    bpy.ops.wm.save_as_mainfile(filepath=base + '.blend')
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_active_collection=True,
                              export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_texcoords=False, export_normals=False, export_tangents=False,
                              export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)


main()
