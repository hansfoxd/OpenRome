"""K3, aqueduct arcade: the parts the game tiles along an aqueduct record.

Run inside Blender (see main() at the end). It builds every part at the origin
in the `export` collection and a few assembled sample runs in `ref`.

Three families, one for each kind of masonry standing in the city in AD 211:

  marcia     Tufa ashlar arcade of the Aqua Marcia (144 to 140 BC) with the
             channels of the Tepula and Iulia stacked on it. Piers 2.25 by
             1.80 m, arches of 5.80 m span: Ashby 1935, p. 145, measured by the
             Porta Tiburtina. Also used for the short arcade of the Appia.
  virgo      Aqua Virgo as rebuilt by Claudius in AD 46. Piers 2.50 m long of
             tufa or peperino, arches of 3.15 m span, 3.60 m wide overall,
             travertine imposts, keystones and string course, channel walls of
             brick: Ashby 1935, pp. 176 to 177 (Galleria and Palazzo Sciarra).
  neroniani  Arcus Neroniani in the state of AD 201, brick-faced concrete.
             Nero's arches were 7.75 m in span on piers 2.30 m long and 2.10 m
             thick; Severus lengthened the piers to 4.60 m and narrowed the
             arches to 5.45 m: Ashby 1935, p. 245; Platner and Ashby 1929,
             "Arcus Neroniani".

Not from a source, and to be corrected when one is to hand: the height of the
masonry above the crown of each arch, the outer size of every channel except
the stacking of the three on the Marcia (floors 1.80 m and 3.33 m above the
Marcia's, from the levels in Ashby p. 147), the plinth of the tufa piers and
the height of the shaft head (puteus) above ground.

How a bay goes together. A bay runs along +X from its origin and is
`pier + span` long: the pier stands on x 0..pier and the arch spans the rest.
The wall line is Y = 0. From the ground up the game places

  <family>_foot          once, origin on the ground (it reaches 1 m below)
  <family>_shaft         a 1 m length of pier, origin on the ground, stretched
                         in Z to the springing of the arch
  <family>_arch_<cm>     origin at the springing: arch, wall above it and the
                         string course
  <family>_channel_<cm>  origin on top of the arch part: the covered channels

For two tiers the arch part is used twice, with a second shaft between. A low
stretch or a substruction is <family>_wall_<cm> (a 1 m height of solid wall,
stretched in Z) with the channel part on top. A run starts with
<family>_end_start (the faces that close the first bay) and finishes with a
last pier, foot and shaft as before, topped by <family>_end_finish.

K03_cippus and K03_puteus mark an underground stretch: the boundary stone of
Augustus set every 240 Roman feet, and the head of an inspection shaft.
"""
import math

import bpy
import bmesh

PALETTE = {'tufa': 0x9c8a68, 'travertine': 0xddd2bc, 'brick': 0xa8654a, 'street': 0x55524d}

ARCH_SIDES = 8      # per half circle, design rules
BAND = 0.30         # height of a string course or impost
PROUD = 0.15        # how far it stands out: the least that is modelled

FAMILIES = {
    'marcia': dict(pier=2.25, span=5.80, width=1.80, crown=0.75, wall='tufa', band='tufa', impost=None,
                   keystone=None, plinth=0.20,
                   # (floor above the arch part, height, outer width, material), lowest first
                   channels=[(0.0, 1.80, 1.80, 'tufa'), (1.80, 1.53, 1.50, 'tufa'), (3.33, 1.55, 1.50, 'tufa')]),
    'virgo': dict(pier=2.50, span=3.15, width=3.60, crown=0.65, wall='tufa', band='travertine',
                  impost='travertine', keystone='travertine', plinth=0.20,
                  channels=[(0.0, 2.20, 2.60, 'brick')]),
    'neroniani': dict(pier=4.60, span=5.45, width=2.10, crown=0.90, wall='brick', band='brick', impost=None,
                      keystone=None, plinth=0.0,
                      channels=[(0.0, 1.90, 1.80, 'brick')]),
}


def bay_cm(f):
    return int(round((f['pier'] + f['span']) * 100))


# ------------------------------------------------------------------ geometry
class Sink:
    """Collects flat faces, each wound to face the way it is told to look."""

    def __init__(self):
        self.V, self.F, self.M = [], [], []

    def face(self, pts, look, mat):
        (ax, ay, az), (bx, by, bz), (cx, cy, cz) = pts[0], pts[1], pts[2]
        ux, uy, uz = bx - ax, by - ay, bz - az
        vx, vy, vz = cx - ax, cy - ay, cz - az
        d = (uy * vz - uz * vy) * look[0] + (uz * vx - ux * vz) * look[1] + (ux * vy - uy * vx) * look[2]
        if d < 0:
            pts = list(reversed(pts))
        n = len(self.V)
        self.V.extend(pts)
        self.F.append(list(range(n, n + len(pts))))
        self.M.append(mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, faces):
        """Chosen faces of a box: x X y Y for the four sides, Z for the top."""
        if 'x' in faces:
            self.face([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        if 'X' in faces:
            self.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)
        if 'y' in faces:
            self.face([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        if 'Y' in faces:
            self.face([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        if 'Z' in faces:
            self.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)


def r2(v):
    return round(v, 2)  # every vertex on the 1 cm grid


def arch_height(f):
    """Springing to the underside of the string course."""
    return r2((BAND if f['impost'] else 0) + f['span'] / 2 + f['crown'])


def foot(f):
    s = Sink()
    h, p, pl = f['width'] / 2, f['pier'], f['plinth']
    if pl:
        top = 0.50
        s.box(-pl, p + pl, -h - pl, h + pl, -1.0, top, f['wall'], 'xXyY')
        # The ledge round the shaft, seen from above.
        s.box(-pl, p + pl, -h - pl, -h, -1.0, top, f['wall'], 'Z')
        s.box(-pl, p + pl, h, h + pl, -1.0, top, f['wall'], 'Z')
        s.box(-pl, 0, -h, h, -1.0, top, f['wall'], 'Z')
        s.box(p, p + pl, -h, h, -1.0, top, f['wall'], 'Z')
    else:
        s.box(0, p, -h, h, -1.0, 0.0, f['wall'], 'xXyY')
    return s


def shaft(f):
    s = Sink()
    s.box(0, f['pier'], -f['width'] / 2, f['width'] / 2, 0.0, 1.0, f['wall'], 'xXyY')
    return s


def impost(s, f, x0, x1):
    h = f['width'] / 2
    s.box(x0 - PROUD, x1 + PROUD, -h - PROUD, h + PROUD, 0.0, BAND, f['impost'], 'xXyY')


def string_course(s, f, x0, x1, faces):
    h, z = f['width'] / 2, arch_height(f)
    s.box(x0, x1, -h - PROUD, h + PROUD, z, z + BAND, f['band'], faces)


def arch(f):
    s = Sink()
    h, p, L = f['width'] / 2, f['pier'], f['pier'] + f['span']
    top = arch_height(f)
    spring = BAND if f['impost'] else 0.0
    r = f['span'] / 2
    curve = []
    for i in range(ARCH_SIDES + 1):
        a = math.pi * i / ARCH_SIDES
        curve.append((r2(p + r * (1 - math.cos(a))), r2(spring + r * math.sin(a))))
    for y, look in ((-h, (0, -1, 0)), (h, (0, 1, 0))):
        s.face([(0, y, 0), (p, y, 0), (p, y, top), (0, y, top)], look, f['wall'])
        for i in range(ARCH_SIDES):
            (x0, z0), (x1, z1) = curve[i], curve[i + 1]
            key = f['keystone'] if f['keystone'] and i in (ARCH_SIDES // 2 - 1, ARCH_SIDES // 2) else f['wall']
            s.face([(x0, y, z0), (x1, y, z1), (x1, y, top), (x0, y, top)], look, key)
    for i in range(ARCH_SIDES):
        (x0, z0), (x1, z1) = curve[i], curve[i + 1]
        # The soffit faces the centre of the arch.
        inward = ((p + r) - (x0 + x1) / 2, 0, spring - (z0 + z1) / 2)
        s.face([(x0, -h, z0), (x1, -h, z1), (x1, h, z1), (x0, h, z0)], inward, f['wall'])
    if f['impost']:
        impost(s, f, 0, p)
    string_course(s, f, 0, L, 'yYZ')
    return s


def channel(f, x0=0.0, x1=None, faces='yY'):
    s = Sink()
    x1 = f['pier'] + f['span'] if x1 is None else x1
    stack = f['channels']
    for i, (z, height, width, mat) in enumerate(stack):
        s.box(x0, x1, -width / 2, width / 2, z, r2(z + height), mat, faces)
        above = stack[i + 1][2] if i + 1 < len(stack) else 0.0
        if above < width:
            # The cover, or the step where a narrower channel sits on this one.
            for y0, y1 in ((-width / 2, -above / 2), (above / 2, width / 2)) if above else ((-width / 2, width / 2),):
                s.box(x0, x1, y0, y1, z, r2(z + height), mat, 'Z')
    return s


def wall(f):
    s = Sink()
    s.box(0, f['pier'] + f['span'], -f['width'] / 2, f['width'] / 2, 0.0, 1.0, f['wall'], 'yY')
    return s


def end_start(f):
    """The faces that close the first bay of a run, looking back along it."""
    s = Sink()
    h, top = f['width'] / 2, arch_height(f)
    s.box(0, 0, -h, h, 0.0, top, f['wall'], 'x')
    s.box(0, 0, -h - PROUD, h + PROUD, top, top + BAND, f['band'], 'x')
    for z, height, width, mat in f['channels']:
        s.box(0, 0, -width / 2, width / 2, r2(top + BAND + z), r2(top + BAND + z + height), mat, 'x')
    return s


def end_finish(f):
    """What stands on the last pier of a run, from the springing up."""
    s = Sink()
    h, p, top = f['width'] / 2, f['pier'], arch_height(f)
    s.box(0, p, -h, h, 0.0, top, f['wall'], 'XyY')
    if f['impost']:
        impost(s, f, 0, p)
    string_course(s, f, 0, p + PROUD, 'XyYZ')
    c = channel(f, 0.0, p, 'XyY')
    n = len(s.V)
    s.V.extend((x, y, r2(z + top + BAND)) for x, y, z in c.V)
    s.F.extend([i + n for i in face] for face in c.F)
    s.M.extend(c.M)
    return s


def cippus():
    """Boundary stone of Augustus: 0.50 by 0.30 m (Ashby 1935, p. 83), 1 m showing."""
    s = Sink()
    s.box(-0.25, 0.25, -0.15, 0.15, -1.0, 1.0, 'travertine', 'xXyYZ')
    return s


def puteus():
    """Head of an inspection shaft: 0.60 m square inside walls 0.65 m thick
    (Ashby 1935, p. 84), closed by a travertine slab with a hole in it."""
    s = Sink()
    o = 0.95
    s.box(-o, o, -o, o, -1.0, 0.45, 'tufa', 'xXyY')
    s.box(-o, o, -o, o, 0.45, 0.60, 'travertine', 'xXyY')
    # Cover, cut round the hole so that no face lies on another.
    q = 0.15
    s.box(-o, o, -o, -q, 0.45, 0.60, 'travertine', 'Z')
    s.box(-o, o, q, o, 0.45, 0.60, 'travertine', 'Z')
    s.box(-o, -q, -q, q, 0.45, 0.60, 'travertine', 'Z')
    s.box(q, o, -q, q, 0.45, 0.60, 'travertine', 'Z')
    s.box(-q, q, -q, q, 0.45, 0.60, 'street', 'Z')
    return s


def parts():
    out = {}
    for name, f in FAMILIES.items():
        cm = '%04d' % bay_cm(f)
        out['K03_%s_foot' % name] = foot(f)
        out['K03_%s_shaft' % name] = shaft(f)
        out['K03_%s_arch_%s' % (name, cm)] = arch(f)
        out['K03_%s_channel_%s' % (name, cm)] = channel(f)
        out['K03_%s_wall_%s' % (name, cm)] = wall(f)
        out['K03_%s_end_start' % name] = end_start(f)
        out['K03_%s_end_finish' % name] = end_finish(f)
    out['K03_cippus'] = cippus()
    out['K03_puteus'] = puteus()
    return out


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
    bm.to_mesh(me)
    bm.free()
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def stats(ob):
    me = ob.data
    me.calc_loop_triangles()
    minedge, nonplanar = 1e9, 0
    for pl in me.polygons:
        vs = [me.vertices[v].co for v in pl.vertices]
        for k in range(len(vs)):
            minedge = min(minedge, (vs[k] - vs[(k + 1) % len(vs)]).length)
        if any(abs((v - vs[0]).dot(pl.normal)) > 0.002 for v in vs):
            nonplanar += 1
    xs = [v.co.x for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    return dict(tris=len(me.loop_triangles), materials=[m.name for m in me.materials],
                min_edge=round(minedge, 3), nonplanar=nonplanar,
                x=[round(min(xs), 2), round(max(xs), 2)], z=[round(min(zs), 2), round(max(zs), 2)])


def sample_run(objs, name, bays, rise, at, coll, tiers=1):
    """An assembled run in `ref`, as the game would place the parts.
    `rise` is the height of the springing above the ground."""
    f = FAMILIES[name]
    cm = '%04d' % bay_cm(f)
    L, top = f['pier'] + f['span'], arch_height(f) + BAND

    def put(part, x, z, sz=1.0):
        src = objs['K03_%s_%s' % (name, part)]
        ob = bpy.data.objects.new('ref_%s_%s' % (name, part), src.data)
        ob.location = (at[0] + x, at[1], z)
        ob.scale = (1, 1, sz)
        coll.objects.link(ob)

    for i in range(bays + 1):
        x = i * L
        put('foot', x, 0)
        put('shaft', x, 0, rise)
        z = rise
        for t in range(tiers):
            if t:
                put('shaft', x, z, rise)
                z += rise
            if i < bays:
                put('arch_' + cm, x, z)
            elif t < tiers - 1:
                put('shaft', x, z, top)
            z += top
        if i < bays:
            put('channel_' + cm, x, z)
        else:
            put('end_finish', x, z - top)
    put('end_start', 0, rise + (tiers - 1) * (top + rise))
    return bays * L + f['pier']


def main():
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    exp = collection('export')
    ref = collection('ref')
    objs = {name: make_object(name, sink, exp) for name, sink in parts().items()}
    # Sample runs, set back from the origin so the parts there stay clear.
    sample_run(objs, 'marcia', 5, 4.0, (0, 30), ref)
    sample_run(objs, 'virgo', 6, 3.5, (0, 50), ref)
    sample_run(objs, 'neroniani', 4, 11.5, (0, 70), ref)
    sample_run(objs, 'neroniani', 3, 8.0, (0, 90), ref, tiers=2)
    for i, key in enumerate(('cippus', 'puteus')):
        ob = bpy.data.objects.new('ref_' + key, objs['K03_' + key].data)
        ob.location = (-6 - 4 * i, 30, 0)
        ref.objects.link(ob)
    return {name: stats(ob) for name, ob in objs.items()}


if __name__ == '__main__':
    # blender --background --factory-startup --python models/K03_aqueduct_arcade_build.py
    import os
    bpy.ops.wm.read_factory_settings(use_empty=True)
    print('TRIS', main())
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'K03_aqueduct_arcade')
    bpy.ops.wm.save_as_mainfile(filepath=base + '.blend')
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_active_collection=True,
                              export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_texcoords=False, export_normals=False, export_tangents=False,
                              export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)
