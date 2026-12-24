"""K4, walls and gates: the parts the game tiles along a wall record and stands at a gate.

    blender --background --python models/K04_wall_gate_build.py
    python3 tools/models/convert.py models/K04_wall_gate.glb

Writes models/K04_wall_gate.blend and .glb.
Every part is at the origin in the `export` collection; `ref` holds a sample run.

Frame: +X runs along the wall, +Y is out of the city, Z is up, the wall line is
Y = 0 and the wall is 4.0 thick (Y -2 to +2). A bay is 4.0 long on X 0..4.
A gate part is centred on X = 0 at the opening; its origin is on the wall line
at ground level and it reaches 1 m below.

Parts:
  wall_bay_0400    curtain wall, 10 m, wall walk with a parapet and merlons on the
                   outer side. Stretched in X to fit a piece, in Z above 0 to the
                   record's height.
  wall_stump_0400  broken length of an absorbed wall, up to 3.4 m.
  agger_bank_0400  earth bank behind the agger wall, 15 m thick, ground colour.
  gate_republican  tufa arch (4.8 m opening, 5.4 m to the crown) in two 5.6 m stub
                   towers 12 m high, 16 m long.
  gate_arch_single standing travertine arch on the wall line (4.8 m opening).
  gate_arch_triple the Esquiline arch, three openings, travertine, 21 m long.
  gate_agger       the gate through the agger: a tufa arch (4.8 m opening, 5.6 m to the crown) in 12 m of
                   wall, with the wall walk and its merlons carried over it. Complete on its own, since the
                   rampart beside it is not drawn.

All sizes are estimates, as in the spec (no source read).
"""
import sys, os, math
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for glTF export
import bpy
import bmesh

NAME = 'K04_wall_gate'
PALETTE = {'tufa': 0x9c8a68, 'travertine': 0xddd2bc, 'ground': 0x9c9273}
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else '.'
ARCH_SIDES = 8        # per half circle
T = 4.0               # wall thickness
PROUD = 0.2           # cornices and caps stand this far out


class Sink:
    """Collects flat polygons, each wound to face outward by its own normal."""

    def __init__(self):
        self.V, self.F, self.M = [], [], []

    def poly(self, pts, look, mat):
        """`look` is a direction the face must point towards (dot > 0)."""
        nx = ny = nz = 0.0
        for i in range(len(pts)):          # Newell normal
            a, b = pts[i], pts[(i + 1) % len(pts)]
            nx += (a[1] - b[1]) * (a[2] + b[2])
            ny += (a[2] - b[2]) * (a[0] + b[0])
            nz += (a[0] - b[0]) * (a[1] + b[1])
        if nx * look[0] + ny * look[1] + nz * look[2] < 0:
            pts = list(reversed(pts))
        n = len(self.V)
        self.V.extend(pts)
        self.F.append(list(range(n, n + len(pts))))
        self.M.append(mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, faces='xXyYZz'):
        if 'x' in faces:
            self.poly([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        if 'X' in faces:
            self.poly([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)
        if 'y' in faces:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        if 'Y' in faces:
            self.poly([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        if 'Z' in faces:
            self.poly([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)
        if 'z' in faces:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)

    def prism(self, profile, x0, x1, mat):
        """A profile in (y, z), a closed convex-or-not polygon, extruded along X from x0 to x1."""
        self.poly([(x0, y, z) for y, z in profile], (-1, 0, 0), mat)
        self.poly([(x1, y, z) for y, z in profile], (1, 0, 0), mat)
        for i in range(len(profile)):
            (ya, za), (yb, zb) = profile[i], profile[(i + 1) % len(profile)]
            # Outward is to the right of the edge as the profile runs counter-clockwise in (y, z).
            self.poly([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], (0, zb - za, ya - yb), mat)


def r2(v):
    return round(v, 2)


def arched_block(s, xc, half, spring, top, y0, y1, mat, top_face=True):
    """The masonry over one arched opening: x xc-half..xc+half, from the springing line up to `top`,
    cut by a semicircle, faces front and back, the soffit and the top. No sides: piers stand there."""
    curve = [(r2(xc - half * math.cos(math.pi * i / ARCH_SIDES)), r2(spring + half * math.sin(math.pi * i / ARCH_SIDES)))
             for i in range(ARCH_SIDES + 1)]
    for y, look in ((y0, (0, -1, 0)), (y1, (0, 1, 0))):
        s.poly([(x, y, z) for x, z in curve] + [(xc + half, y, top), (xc - half, y, top)], look, mat)
    for i in range(ARCH_SIDES):
        (xa, za), (xb, zb) = curve[i], curve[i + 1]
        s.poly([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], (0, 0, -1), mat)
    if top_face:   # left off where a slab sits on it, so no two faces share the plane
        s.poly([(xc - half, y0, top), (xc + half, y0, top), (xc + half, y1, top), (xc - half, y1, top)], (0, 0, 1), mat)


# ------------------------------------------------------------------- the parts
def wall_bay():
    s = Sink()
    s.box(0, 4, -2, 2, -1.0, 9.0, 'tufa', 'xXyY')                  # the body, its top shows only inside the parapets
    s.poly([(0, -2, 9.0), (4, -2, 9.0), (4, 2, 9.0), (0, 2, 9.0)], (0, 0, 1), 'tufa')
    s.box(0, 4, 1.4, 2.0, 9.0, 9.4, 'tufa', 'xXyYZ')              # outer parapet
    s.box(0, 4, -2.0, -1.6, 9.0, 9.6, 'tufa', 'xXyYZ')            # inner rail
    for x0, x1 in ((0.4, 1.6), (2.4, 3.6)):
        s.box(x0, x1, 1.4, 2.0, 9.4, 10.0, 'tufa', 'xXyYZ')       # merlons
    return s


def wall_stump():
    s = Sink()
    s.box(0, 4, -2, 2, -1.0, 2.4, 'tufa', 'xXyYZ')
    s.box(0.3, 2.1, -1.8, 1.9, 2.4, 3.4, 'tufa', 'xXyYZ')
    s.box(2.7, 3.7, -1.6, 2.0, 2.4, 2.9, 'tufa', 'xXyYZ')
    return s


def agger_bank():
    s = Sink()
    # Profile (y, z), counter-clockwise: inner toe, up the slope to the flat top, wall side, down.
    s.prism([(-17.0, -1.0), (-2.0, -1.0), (-2.0, 8.0), (-5.0, 8.0)], 0, 4, 'ground')
    return s


def gate_republican():
    s = Sink()
    for sign in (-1, 1):
        x0, x1 = sorted((sign * 2.4, sign * 8.0))
        s.box(x0, x1, -3, 3, -1.0, 11.5, 'tufa', 'xXyYz')
        s.box(x0 - PROUD, x1 + PROUD, -3 - PROUD, 3 + PROUD, 11.5, 12.0, 'tufa', 'xXyYZz')   # cap
    arched_block(s, 0.0, 2.4, 3.0, 10.5, -3, 3, 'tufa')
    return s


def gate_arch_single():
    s = Sink()
    half, pier, depth, top = 2.4, 2.6, 2.25, 9.0
    for sign in (-1, 1):
        x0, x1 = sorted((sign * half, sign * (half + pier)))
        s.box(x0, x1, -depth, depth, -1.0, top, 'travertine', 'xXyYz')
    arched_block(s, 0.0, half, 4.5, top, -depth, depth, 'travertine', top_face=False)
    w = half + pier + PROUD
    s.box(-w, w, -depth - PROUD, depth + PROUD, 7.7, 8.1, 'travertine')      # cornice
    s.box(-w - 0.1, w + 0.1, -depth - 0.3, depth + 0.3, top, top + 0.3, 'travertine', 'xXyYZz')   # top slab
    return s


def gate_arch_triple():
    s = Sink()
    pier, depth, top = 2.5, 2.0, 10.5
    openings = [(0.0, 2.5, 5.0), (-5.0 - 1.5, 1.5, 3.5), (5.0 + 1.5, 1.5, 3.5)]   # centre, half width, spring
    # Piers between and beside the openings.
    for x0, x1 in ((-10.5, -8.0), (-5.0, -2.5), (2.5, 5.0), (8.0, 10.5)):
        s.box(x0, x1, -depth, depth, -1.0, top, 'travertine', 'xXyYz')
    for xc, half, spring in openings:
        arched_block(s, xc, half, spring, top, -depth, depth, 'travertine', top_face=False)
    s.box(-10.7, 10.7, -depth - PROUD, depth + PROUD, 9.2, 9.6, 'travertine')   # cornice
    s.box(-10.8, 10.8, -depth - 0.3, depth + 0.3, top, top + 0.3, 'travertine', 'xXyYZz')
    return s


def gate_agger():
    s = Sink()
    half, end, top = 2.4, 6.0, 9.0
    for sign in (-1, 1):
        x0, x1 = sorted((sign * half, sign * end))
        s.box(x0, x1, -2, 2, -1.0, top, 'tufa', 'xXyYz')
    arched_block(s, 0.0, half, 3.2, top, -2, 2, 'tufa', top_face=False)
    # The wall walk crosses the arch on a course that stands proud of both faces and closes the top of the piers.
    s.box(-end, end, -2 - PROUD, 2 + PROUD, top, top + 0.3, 'tufa', 'xXyYZz')
    s.box(-end, end, 1.4, 2.0, top + 0.3, top + 0.7, 'tufa', 'xXyYZ')      # outer parapet
    s.box(-end, end, -2.0, -1.6, top + 0.3, top + 0.7, 'tufa', 'xXyYZ')    # inner rail
    for k in range(5):
        x = -end + 0.3 + k * 2.55
        s.box(x, x + 1.2, 1.4, 2.0, top + 0.7, top + 1.3, 'tufa', 'xXyYZ')  # merlons
    return s


def parts():
    return {
        'K04_wall_bay_0400': wall_bay(),
        'K04_wall_stump_0400': wall_stump(),
        'K04_agger_bank_0400': agger_bank(),
        'K04_gate_republican': gate_republican(),
        'K04_gate_arch_single': gate_arch_single(),
        'K04_gate_arch_triple': gate_arch_triple(),
        'K04_gate_agger': gate_agger(),
    }


# -------------------------------------------------------------------- blender
def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    v = PALETTE[key]
    srgb = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    m.diffuse_color = lin + [1.0]
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = lin + [1.0]
        bsdf.inputs['Roughness'].default_value = 1.0
    return m


def collection(name):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def make_object(name, sink, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in sink.V], [], sink.F)
    keys = [k for k in PALETTE if k in set(sink.M)]
    for k in keys:
        me.materials.append(material(k))
    idx = {k: n for n, k in enumerate(keys)}
    me.polygons.foreach_set('material_index', [idx[m] for m in sink.M])
    me.polygons.foreach_set('use_smooth', [False] * len(sink.F))
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    me.calc_loop_triangles()
    return ob, len(me.loop_triangles)


def main():
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    exp, ref = collection('export'), collection('ref')
    objs = {}
    for name, sink in parts().items():
        ob, tris = make_object(name, sink, exp)
        objs[name] = ob
        print(name, 'tris', tris)
    # A sample run in `ref`: four bays, the republican gate, four bays, spaced along +X at Y = 30.
    x = 0.0
    for part, length in (('K04_wall_bay_0400', 4),) * 4 + (('K04_gate_republican', 8),):
        ob = bpy.data.objects.new('ref_' + part, objs[part].data)
        ob.location = (x + (length if part.startswith('K04_gate') else 0), 30, 0)
        ref.objects.link(ob)
        x += 16 if part.startswith('K04_gate') else length
    base = os.path.join(HERE, NAME)
    bpy.ops.wm.save_as_mainfile(filepath=base + '.blend')
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_active_collection=True,
                              export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_texcoords=False, export_normals=False, export_tangents=False,
                              export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)


main()
