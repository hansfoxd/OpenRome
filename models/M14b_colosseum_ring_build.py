"""M14b Colosseum ring: boundary stones, awning anchors and velarium masts.

    blender --background --factory-startup --python models/M14b_colosseum_ring_build.py

Companion of M14 (same origin, same ellipse, same placement and heading). Builds
M14b_colosseum_ring_L0 and _L1 in collection `export`, saves the .blend and exports
the .glb next to this script. Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'M14b_colosseum_ring'
A, B = 94.0, 78.0        # outer semi-axes, as M14
NB = 80                  # bays, as M14
PALETTE = {'travertine': 0xddd2bc, 'bronze': 0x9a7a3c, 'wood_weathered': 0x8a7050}
Z = Vector((0, 0, 1))

CIPPUS_OFF = 18.0        # distance of the stones from the outer wall (Wikipedia: 18 m)
CIPPUS_W = 0.6           # stone width and depth
CIPPUS_Z0, CIPPUS_Z1, CIPPUS_CAP = -1.0, 1.9, 2.2   # skirt, shoulder, tip (tall posts)
MAST_Z0, MAST_Z1 = 48.3, 58.0   # from inside the attic roof slab (top 48.5) to the tip
MAST_W0, MAST_W1 = 0.40, 0.24   # square section at foot and tip
MASTS_PER_BAY = 3        # 240 corbels / 80 bays

# ------------------------------------------------- outer polygon, equal arcs
def _ring():
    n = 40000
    th = [2 * math.pi * k / n for k in range(n + 1)]
    pts = [(A * math.cos(t), B * math.sin(t)) for t in th]
    cum = [0.0]
    for k in range(n):
        cum.append(cum[-1] + math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]))
    L = cum[-1]
    out = []
    j = 0
    for k in range(NB):
        s = ((k - 0.5) / NB) % 1.0 * L
        if k == 0:
            j = 0
            while cum[j + 1] < s:
                j += 1
            jj = j
            j = 0
        else:
            jj = j
            while cum[jj + 1] < s:
                jj += 1
            j = jj
        f = (s - cum[jj]) / (cum[jj + 1] - cum[jj])
        t = th[jj] + f * (th[jj + 1] - th[jj])
        out.append(Vector((A * math.cos(t), B * math.sin(t), 0)))
    return out

P = _ring()
U, N, W = [], [], []
for i in range(NB):
    d = P[(i + 1) % NB] - P[i]
    W.append(d.length)
    u = d.normalized()
    U.append(u)
    N.append(Vector((u.y, -u.x, 0)))
MI, MH, TV = [], [], []
for i in range(NB):
    a, b = N[i - 1], N[i]
    MI.append((a + b) / (1 + a.dot(b)))
    mh = (a + b).normalized()
    MH.append(mh)
    TV.append(Vector((-mh.y, mh.x, 0)))


def Q(i, off, z):
    i %= NB
    v = P[i] + MI[i] * off
    return Vector((v.x, v.y, z))


def xr(i, off):
    i %= NB
    return off * MI[i].dot(U[i]), W[i] + off * MI[(i + 1) % NB].dot(U[i])


class Fr:
    def __init__(s, o, t, n):
        s.o, s.t, s.n = o, t, n

    def pt(s, t, o, z):
        v = s.o + s.t * t + s.n * o
        return Vector((v.x, v.y, z))


def bayf(i):
    i %= NB
    return Fr(P[i], U[i], N[i])


def pierf(i, off=0.0):
    i %= NB
    return Fr(P[i] + MI[i] * off, TV[i], MH[i])


class Fr:
    def __init__(s, o, t, n):
        s.o, s.t, s.n = o, t, n

    def pt(s, t, o, z):
        v = s.o + s.t * t + s.n * o
        return Vector((v.x, v.y, z))


def bayf(i):
    i %= NB
    return Fr(P[i], U[i], N[i])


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

    def prism(s, fr, tc, oc, w0, w1, z0, z1, mat, cap=None, bottom=True):
        """Square prism in a bay frame, centre (tc, oc), width w0 at z0 and w1 at z1. cap = pyramid tip height."""
        def c(w, z):
            h = w / 2
            return [fr.pt(tc - h, oc - h, z), fr.pt(tc + h, oc - h, z), fr.pt(tc + h, oc + h, z), fr.pt(tc - h, oc + h, z)]
        lo, hi = c(w0, z0), c(w1, z1)
        outs = [-fr.n, fr.t, fr.n, -fr.t]
        for k in range(4):
            j = (k + 1) % 4
            s.add([lo[k], lo[j], hi[j], hi[k]], outs[k], mat)
        if bottom:
            s.add(lo, -Z, mat)
        if cap is None:
            s.add(hi, Z, mat)
        else:
            tip = fr.pt(tc, oc, cap)
            for k in range(4):
                s.add([hi[k], hi[(k + 1) % 4], tip], outs[k] + Z, mat)


def build_L0():
    s = Sink()
    for i in range(NB):
        fr = bayf(i)
        tc = W[i] / 2
        s.prism(fr, tc, CIPPUS_OFF, CIPPUS_W, CIPPUS_W, CIPPUS_Z0, CIPPUS_Z1, 'travertine', cap=CIPPUS_CAP)
        # bronze anchor ring block on the face towards the wall, shank sunk into the stone
        o = CIPPUS_OFF - CIPPUS_W / 2
        s.prism(fr, tc, o - 0.02, 0.22, 0.22, 1.25, 1.55, 'bronze')
        for k in range(MASTS_PER_BAY):
            t = W[i] * (k + 0.5) / MASTS_PER_BAY
            s.prism(fr, t, 0.0, MAST_W0, MAST_W1, MAST_Z0, MAST_Z1, 'wood_weathered')
    return s


def build_L1():
    s = Sink()
    for i in range(0, NB, 2):
        fr = bayf(i)
        s.prism(fr, W[i] / 2, CIPPUS_OFF, CIPPUS_W, CIPPUS_W, CIPPUS_Z0, CIPPUS_CAP - 0.3, 'travertine')
    return s


def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    h = PALETTE[key]
    m.diffuse_color = (srgb((h >> 16) & 255), srgb((h >> 8) & 255), srgb(h & 255), 1.0)
    return m


def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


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
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB',
                              use_active_collection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_texcoords=False, export_normals=False,
                              export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)
    print('TRIS', out)


if __name__ == '__main__':
    main()
