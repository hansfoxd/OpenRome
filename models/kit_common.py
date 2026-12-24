"""Shared builder for the street-edge fill kits (K13 lacus, K19 to K24).

Not a build script: each `K*_build.py` beside it imports this. and the
kit specs it names. Frame of every part: Blender +X along the wall or street, +Y out of the wall towards the
street (or the part's front), Z up, ground or floor at Z = 0, 1 unit = 1 m.

`Sink` collects flat polygons, each wound to face the way its caller says. `run(NAME, parts)` writes
models/<NAME>.blend and .glb with every part in the `export` collection. Shells are closed except for
bottoms below ground, so convert with `--strict --allow-open`.
"""
import sys, os, math
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for glTF export
import bpy
import bmesh

# Colours are a preview only: the game takes them from src/render/palette.js by key.
PALETTE = {
    'travertine': 0xddd2bc, 'tufa': 0x9c8a68, 'water': 0x5f7f86, 'bronze': 0x9a7a3c, 'basalt_wear': 0x8a867d,
    'basalt_dark': 0x716e67, 'basalt_street': 0x817f7d, 'stucco_white': 0xeee6d3, 'stucco_ochre': 0xcfa763, 'terracotta': 0xbf6b45,
    'timber': 0x7b5b3d, 'sand': 0xd9c48f, 'brick': 0xa8654a, 'tile': 0xb06a48, 'painted_red': 0xa3402e,
    'marble': 0xeeeae0, 'reticulatum': 0x9a8b6a, 'foliage': 0x6f7448,
    'bark': 0x5b4a3a, 'bark_plane': 0xa29e8a, 'foliage_pine': 0x4f6338, 'foliage_cypress': 0x34462f, 'foliage_oak': 0x41563a,
    'foliage_olive': 0x7d8963, 'foliage_laurel': 0x5f7d3b, 'foliage_plane': 0x7b6f50, 'foliage_shrub': 0x587245,
    'foliage_box': 0x3e5934, 'wood_weathered': 0x8a7050, 'cloth': 0xcdbf9d, 'ground': 0x9c9273, 'trampled': 0x7d6a4c,
}
ARCH_SIDES = 8   # per half circle (Blender design rules)


def r2(v):
    return round(v, 3)


class Sink:
    """Flat polygons with a palette key each, wound to face outward by a hint."""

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
        self.V.extend([tuple(r2(c) for c in p) for p in pts])
        self.F.append(list(range(n, n + len(pts))))
        self.M.append(mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, faces='xXyYZz', mats=None):
        """An axis box. `faces` picks sides: x/X = -X/+X, y/Y = -Y/+Y, z/Z = bottom/top. `mats` overrides per side."""
        m = lambda k: (mats or {}).get(k, mat)
        if 'x' in faces:
            self.poly([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), m('x'))
        if 'X' in faces:
            self.poly([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), m('X'))
        if 'y' in faces:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), m('y'))
        if 'Y' in faces:
            self.poly([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), m('Y'))
        if 'Z' in faces:
            self.poly([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), m('Z'))
        if 'z' in faces:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), m('z'))

    def prism_x(self, profile, x0, x1, mat, ends=True, mats=None):
        """A polygon in (y, z), counter-clockwise, extruded along X. `mats[i]` colours side i (edge i to i+1)."""
        if ends:
            self.poly([(x0, y, z) for y, z in profile], (-1, 0, 0), mat)
            self.poly([(x1, y, z) for y, z in profile], (1, 0, 0), mat)
        for i in range(len(profile)):
            (ya, za), (yb, zb) = profile[i], profile[(i + 1) % len(profile)]
            self.poly([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], (0, zb - za, ya - yb),
                      mats[i] if mats else mat)

    def prism(self, prof, axis, a0, a1, mat, skip=(), ends=(True, True), mats=None):
        """A polygon `prof` of (u, v) extruded along `axis` from a0 to a1: axis 'x' puts it in (y, z), 'y' in (x, z),
        'z' in (x, y). Side i (edge i to i+1) is left out if i is in `skip`; `ends` gives the a0 and a1 caps."""
        area = sum(prof[i][0] * prof[(i + 1) % len(prof)][1] - prof[(i + 1) % len(prof)][0] * prof[i][1]
                   for i in range(len(prof)))
        sg = 1 if area > 0 else -1
        P = {'x': lambda a, u, v: (a, u, v), 'y': lambda a, u, v: (u, a, v), 'z': lambda a, u, v: (u, v, a)}[axis]
        if ends[0]:
            self.poly([P(a0, u, v) for u, v in prof], P(-1, 0, 0), mat)
        if ends[1]:
            self.poly([P(a1, u, v) for u, v in prof], P(1, 0, 0), mat)
        for i in range(len(prof)):
            if i in skip:
                continue
            (ua, va), (ub, vb) = prof[i], prof[(i + 1) % len(prof)]
            self.poly([P(a0, ua, va), P(a1, ua, va), P(a1, ub, vb), P(a0, ub, vb)],
                      P(0, sg * (vb - va), -sg * (ub - ua)), mats[i] if mats else mat)

    def beam(self, p0, p1, w, h, mat, up=(0, 0, 1), faces='sSuUeE'):
        """A square-ended timber from p0 to p1, `w` across (along d x up) and `h` deep. `faces`: s/S the two sides,
        u/U under and over, e/E the ends at p0 and p1."""
        d = [p1[i] - p0[i] for i in range(3)]
        n = math.sqrt(sum(c * c for c in d))
        d = [c / n for c in d]
        sd = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]
        n = math.sqrt(sum(c * c for c in sd))
        sd = [c / n for c in sd]
        uv = [sd[1] * d[2] - sd[2] * d[1], sd[2] * d[0] - sd[0] * d[2], sd[0] * d[1] - sd[1] * d[0]]

        def c(p, a, b):
            return tuple(p[i] + sd[i] * a * w / 2 + uv[i] * b * h / 2 for i in range(3))
        neg = lambda v: tuple(-x for x in v)
        quads = {'s': ((-1, -1), (-1, 1), neg(sd)), 'S': ((1, -1), (1, 1), tuple(sd)),
                 'u': ((-1, -1), (1, -1), neg(uv)), 'U': ((-1, 1), (1, 1), tuple(uv))}
        for k, (a, b, look) in quads.items():
            if k in faces:
                self.poly([c(p0, *a), c(p1, *a), c(p1, *b), c(p0, *b)], look, mat)
        ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        if 'e' in faces:
            self.poly([c(p0, *q) for q in ring], neg(d), mat)
        if 'E' in faces:
            self.poly([c(p1, *q) for q in ring], tuple(d), mat)

    def cyl(self, cx, cy, r, z0, z1, mat, sides=10, top=True, bottom=False):
        """An upright cylinder of `sides` faces."""
        ring = [(cx + r * math.cos(2 * math.pi * (i + 0.5) / sides), cy + r * math.sin(2 * math.pi * (i + 0.5) / sides))
                for i in range(sides)]
        for i in range(sides):
            (xa, ya), (xb, yb) = ring[i], ring[(i + 1) % sides]
            self.poly([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)],
                      ((xa + xb) / 2 - cx, (ya + yb) / 2 - cy, 0), mat)
        if top:
            self.poly([(x, y, z1) for x, y in ring], (0, 0, 1), mat)
        if bottom:
            self.poly([(x, y, z0) for x, y in ring], (0, 0, -1), mat)

    def lathe(self, cx, cy, rings, mat, sides=10):
        """A solid of revolution from [(radius, z), ...] bottom to top. A radius of 0 closes that end in a point."""
        def ring(r, z):
            return [(cx + r * math.cos(2 * math.pi * (i + 0.5) / sides), cy + r * math.sin(2 * math.pi * (i + 0.5) / sides), z)
                    for i in range(sides)]
        rs = [ring(r, z) for r, z in rings]
        for k in range(len(rings) - 1):
            (ra, za), (rb, zb) = rings[k], rings[k + 1]
            for i in range(sides):
                a0, a1 = rs[k][i], rs[k][(i + 1) % sides]
                b0, b1 = rs[k + 1][i], rs[k + 1][(i + 1) % sides]
                mx, my = (a0[0] + a1[0] + b0[0] + b1[0]) / 4 - cx, (a0[1] + a1[1] + b0[1] + b1[1]) / 4 - cy
                look = (mx * (zb - za), my * (zb - za), (ra - rb) * math.hypot(mx, my) + 1e-9)
                if ra == 0:
                    self.poly([a0, b1, b0], look, mat)
                elif rb == 0:
                    self.poly([a0, a1, b0], look, mat)
                else:
                    self.poly([a0, a1, b1, b0], look, mat)
        if rings[-1][0] > 0:
            self.poly(rs[-1], (0, 0, 1), mat)
        if rings[0][0] > 0:
            self.poly(rs[0], (0, 0, -1), mat)

    def hull(self, pts, mat):
        """The convex hull of `pts`, as a closed faceted lump (rubble, a tree's crown)."""
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in pts]
        res = bmesh.ops.convex_hull(bm, input=vs)
        for v in res.get('geom_interior', []) + res.get('geom_unused', []):
            if isinstance(v, bmesh.types.BMVert) and v.is_valid:
                bm.verts.remove(v)
        bm.faces.ensure_lookup_table()
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        cz = sum(p[2] for p in pts) / len(pts)
        for f in bm.faces:
            c = f.calc_center_median()
            self.poly([tuple(v.co) for v in f.verts], (c.x - cx, c.y - cy, c.z - cz), mat)
        bm.free()


def arch_face(x0, x1, xa, xb, spring, top, y, look, mat, s):
    """The face at y of masonry from x0 to x1 and spring to top, with a semicircular opening from xa to xb."""
    half, xc = (xb - xa) / 2, (xa + xb) / 2
    curve = [(xc - half * math.cos(math.pi * i / ARCH_SIDES), spring + half * math.sin(math.pi * i / ARCH_SIDES))
             for i in range(ARCH_SIDES + 1)]
    pts = ([(x0, y, spring)] if x0 < xa - 1e-6 else []) + [(x, y, z) for x, z in curve] + \
          ([(x1, y, spring)] if x1 > xb + 1e-6 else []) + [(x1, y, top), (x0, y, top)]
    s.poly(pts, look, mat)
    return curve


def arch_soffit(curve, y0, y1, mat, s):
    for i in range(ARCH_SIDES):
        (xa, za), (xb, zb) = curve[i], curve[i + 1]
        xc = (curve[0][0] + curve[-1][0]) / 2
        s.poly([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)],
               (xc - (xa + xb) / 2, 0, curve[0][1] - (za + zb) / 2 - 0.01), mat)


# -------------------------------------------------------------------- blender
def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    v = PALETTE[key]
    srgb = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    m.diffuse_color = lin + [1.0]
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
    assert len(keys) <= 6, name + ': more than 6 palette keys'
    for k in keys:
        me.materials.append(material(k))
    idx = {k: n for n, k in enumerate(keys)}
    me.polygons.foreach_set('material_index', [idx[m] for m in sink.M])
    me.polygons.foreach_set('use_smooth', [False] * len(sink.F))
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.to_mesh(me)
    bm.free()
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    me.calc_loop_triangles()
    return ob, len(me.loop_triangles)


def run(NAME, parts, here, budget=None):
    """Writes <here>/<NAME>.blend and .glb from {object name: Sink}. `budget` {name: max triangles} is checked."""
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    exp, ref = collection('export'), collection('ref')
    x = 0.0
    import lm_cella                       # rooms marked by lm_cella.room go out as one object `<NAME>_rooms`, read by convert.py
    rooms = [r for r in (lm_cella.split_rooms(sink) for sink in parts.values()) if r]
    if rooms:
        parts = dict(parts)
        parts[NAME + '_rooms'] = rooms[0]
    for name, sink in parts.items():
        ob, tris = make_object(name, sink, exp)
        print('%-34s tris %d' % (name, tris))
        if budget and name in budget and tris > budget[name]:
            raise SystemExit('%s: %d triangles, over its budget of %d' % (name, tris, budget[name]))
        sample = bpy.data.objects.new('ref_' + name, ob.data)   # laid out in a row for a look in Blender
        sample.location = (x, 20, 0)
        ref.objects.link(sample)
        x += 6
    base = os.path.join(here, NAME)
    bpy.ops.wm.save_as_mainfile(filepath=base + '.blend')
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_active_collection=True,
                              export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_texcoords=False, export_normals=False, export_tangents=False,
                              export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)


def here_of(path):
    return os.path.dirname(os.path.abspath(path))
