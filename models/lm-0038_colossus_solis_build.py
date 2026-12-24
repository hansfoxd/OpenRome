"""lm-0038 Colossus Solis.

    blender --background --factory-startup --python models/lm-0038_colossus_solis_build.py

Builds lm-0038_colossus_solis_L0 and _L1 in collection `export`, saves the .blend
and exports the .glb. Origin: centre of the pedestal on the ground, front +Y.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0038_colossus_solis'
PALETTE = {'marble': 0xeeeae0, 'travertine': 0xddd2bc, 'bronze': 0x9a7a3c, 'bronze_gilt': 0xd4af4e, 'bronze_dark': 0x6e5530}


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

    def tube(s, nodes, mat, n=12, ref=(1, 0, 0)):
        """Loft through nodes (centre, ru, rv): elliptical rings, u from `ref` projected, v across."""
        ref = Vector(ref)
        N = len(nodes)
        C = [Vector(c) for c, _, _ in nodes]
        rings = []
        for k in range(N):
            t = (C[1] - C[0]) if k == 0 else (C[k] - C[k - 1]) if k == N - 1 else (C[k + 1] - C[k - 1])
            t.normalize()
            u = (ref - t * ref.dot(t)).normalized()
            v = t.cross(u)
            ru, rv = nodes[k][1], nodes[k][2]
            rings.append([C[k] + u * (ru * math.cos(2 * math.pi * i / n)) + v * (rv * math.sin(2 * math.pi * i / n)) for i in range(n)])
        for k in range(N - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(n):
                j = (i + 1) % n
                mid = (a[i] + a[j] + b[i] + b[j]) / 4 - (C[k] + C[k + 1]) / 2
                s.add([a[i], a[j], b[j], b[i]], mid, mat)
        s.add(rings[0], C[0] - C[1], mat)
        s.add(rings[-1], C[-1] - C[-2], mat)


BR, GI, DK = 'bronze', 'bronze_gilt', 'bronze_dark'
BR_BODY = GI
PED_TOP = 7.4           # pedestal top above ground
Z0 = 7.8                # sole of the figure (top of the figure plinth)



V = Vector


def sphere(s, c, r, mat, n=10, ref=(1, 0, 0)):
    c = V(c)
    prof = [-75, -45, -15, 15, 45, 75]
    s.tube([((c.x, c.y, c.z + math.sin(math.radians(p)) * r), math.cos(math.radians(p)) * r, math.cos(math.radians(p)) * r) for p in prof], mat, n, ref)


def foot(s, base, d, mat, z, n=10):
    d = V((d[0], d[1], 0)).normalized()
    h = V((d.y, -d.x, 0))
    pts = [(-1.0, 0.8, 0.75, 0.7), (0.8, 0.95, 0.8, 0.8), (2.3, 0.95, 0.45, 0.4), (3.4, 0.8, 0.3, 0.25)]
    nodes = []
    for dist, ru, rv, cz in pts:
        nodes.append(((base[0] + d.x * dist, base[1] + d.y * dist, z + cz), ru, rv))
    s.tube(nodes, mat, n, ref=tuple(h))


def sheet(s, rows, cols, mat, th=0.4):
    """A thick pleated sheet. rows: (centre, half width, fold amplitude, phase)."""
    R = len(rows)
    C = [V(r[0]) for r in rows]
    Fr, Bk, Us, Ts, Ns = [], [], [], [], []
    for k, (c, hw, amp, ph) in enumerate(rows):
        t = ((C[k + 1] - C[k]) if k == 0 else (C[k] - C[k - 1]) if k == R - 1 else (C[k + 1] - C[k - 1])).normalized()
        u = (V((1, 0, 0)) - t * t.x).normalized()
        nn = u.cross(t)
        if nn.y < 0:
            nn = -nn
        fr, bk = [], []
        for j in range(cols + 1):
            w = -1 + 2 * j / cols
            off = amp * math.sin(w * 3.1416 * 2.2 + ph)
            ctr = C[k] + u * (hw * w) + nn * off
            fr.append(ctr + nn * th / 2)
            bk.append(ctr - nn * th / 2)
        Fr.append(fr); Bk.append(bk); Us.append(u); Ts.append(t); Ns.append(nn)
    for k in range(R - 1):
        for j in range(cols):
            s.add([Fr[k][j], Fr[k][j + 1], Fr[k + 1][j + 1], Fr[k + 1][j]], Ns[k], mat)
            s.add([Bk[k][j], Bk[k][j + 1], Bk[k + 1][j + 1], Bk[k + 1][j]], -Ns[k], mat)
        s.add([Fr[k][0], Fr[k + 1][0], Bk[k + 1][0], Bk[k][0]], -Us[k], mat)
        s.add([Fr[k][cols], Fr[k + 1][cols], Bk[k + 1][cols], Bk[k][cols]], Us[k], mat)
    for j in range(cols):
        s.add([Fr[0][j], Fr[0][j + 1], Bk[0][j + 1], Bk[0][j]], -Ts[0], mat)
        s.add([Fr[-1][j], Fr[-1][j + 1], Bk[-1][j + 1], Bk[-1][j]], Ts[-1], mat)


def figure(s, detail=True):
    z = Z0
    n = 12 if detail else 6
    N16 = 16 if detail else 6
    P = lambda x, y, h: (x, y, z + h)
    # ---- feet and legs: weight on the left leg, the right one relaxed and stepped out
    foot(s, (-1.7, -0.1), (-0.1, 1), BR_BODY, z, n)
    foot(s, (3.3, 0.5), (0.45, 1), BR_BODY, z, n)
    s.tube([(P(-1.9, 0.1, 14.3), 1.7, 1.7), (P(-1.75, 0.15, 11.2), 1.7, 1.65), (P(-1.75, 0.35, 8.2), 1.3, 1.3),
            (P(-1.75, 0.4, 7.0), 1.2, 1.2), (P(-1.7, -0.15, 4.6), 1.3, 1.25), (P(-1.7, -0.1, 2.2), 0.85, 0.85),
            (P(-1.7, -0.1, 1.3), 0.8, 0.8)], BR_BODY, n)
    s.tube([(P(1.1, 0, 13.9), 1.7, 1.7), (P(1.9, 0.9, 10.8), 1.7, 1.65), (P(2.4, 2.3, 8.0), 1.3, 1.3),
            (P(2.5, 2.7, 6.9), 1.2, 1.2), (P(2.9, 1.7, 4.5), 1.3, 1.25), (P(3.2, 0.6, 2.2), 0.85, 0.85),
            (P(3.3, 0.5, 1.3), 0.8, 0.8)], BR_BODY, n)
    # ---- torso: broad hips, narrow waist, deep chest, S curve of the spine
    s.tube([(P(-0.5, -0.2, 12.8), 2.7, 1.7), (P(-0.55, -0.2, 14.4), 3.05, 1.9), (P(-0.2, -0.05, 16.6), 2.2, 1.55),
            (P(0.3, 0.15, 19.0), 2.9, 1.85), (P(0.55, 0.25, 21.0), 3.6, 2.0), (P(0.5, 0.1, 22.5), 3.85, 1.75),
            (P(0.4, 0.05, 23.3), 2.2, 1.3)], BR_BODY, N16)
    sphere(s, P(4.1, 0.1, 21.9), 1.15, BR_BODY, n)     # right shoulder
    sphere(s, P(-3.5, 0.1, 21.2), 1.15, BR_BODY, n)    # left shoulder, lower
    # ---- neck and head, turned a little to the statue's right and lifted
    s.tube([(P(0.35, 0.15, 22.8), 1.0, 0.95), (P(0.4, 0.3, 24.5), 0.9, 0.9)], BR_BODY, 10)
    hc = (0.45, 0.35)
    s.tube([(P(hc[0], hc[1], 23.8), 0.55, 0.75), (P(hc[0], hc[1], 24.5), 1.05, 1.3), (P(hc[0], hc[1], 25.3), 1.35, 1.55),
            (P(hc[0], hc[1], 26.2), 1.4, 1.6), (P(hc[0], hc[1], 26.9), 1.05, 1.2), (P(hc[0], hc[1], 27.2), 0.5, 0.6)], BR_BODY, N16)
    s.box(hc[0] - 0.25, hc[0] + 0.25, hc[1] + 1.45, hc[1] + 2.15, z + 24.6, z + 25.5, BR_BODY)        # nose
    s.box(hc[0] - 0.35, hc[0] + 0.35, hc[1] + 1.1, hc[1] + 1.6, z + 24.05, z + 24.4, BR_BODY)         # chin
    # hair: cap, heavy mass at the back, fringe of locks
    s.tube([(P(hc[0], hc[1] - 0.2, 26.1), 1.5, 1.7), (P(hc[0], hc[1] - 0.15, 26.8), 1.47, 1.67), (P(hc[0], hc[1] - 0.1, 27.55), 0.8, 0.9)], DK, N16)
    s.tube([(P(hc[0], hc[1] - 0.9, 23.9), 0.9, 0.7), (P(hc[0], hc[1] - 0.9, 25.0), 1.3, 0.95), (P(hc[0], hc[1] - 0.6, 26.2), 1.5, 1.2)], DK, 10)
    # radiate crown: gilt band, nine rays fanned over the front, long and short
    s.tube([(P(hc[0], hc[1], 26.45), 1.5, 1.7), (P(hc[0], hc[1], 26.95), 1.4, 1.6)], GI, N16)
    c = V(P(hc[0], hc[1] - 0.1, 26.5))
    for k in range(9):
        a = math.radians(-100 + k * 25)
        d = V((math.sin(a), 0, math.cos(a)))
        tip_r = (3.25 if k % 2 == 0 else 2.7) + 0.3 * abs(math.sin(a))
        s.tube([(tuple(c + d * 1.5), 0.4, 0.17), (tuple(c + d * (tip_r * 0.6 + 0.6)), 0.26, 0.12), (tuple(c + d * tip_r), 0.06, 0.05)],
               GI, 4, ref=(math.cos(a), 0, -math.sin(a)))
    # ---- right arm raised in the sun salute, hand open
    s.tube([(P(4.0, 0.1, 21.9), 1.1, 1.1), (P(6.3, 0.6, 19.5), 1.0, 0.95), (P(7.2, 1.0, 23.5), 0.75, 0.7)], BR_BODY, 10)
    s.tube([(P(7.2, 1.0, 23.3), 0.7, 0.65), (P(7.35, 1.15, 24.7), 0.85, 0.3), (P(7.4, 1.2, 26.0), 0.9, 0.28)], BR_BODY, 8, ref=(1, 0, 0))
    for fx, fl in ((-0.55, 1.5), (-0.18, 1.8), (0.18, 1.7), (0.55, 1.3)):
        s.tube([(P(7.4 + fx, 1.2, 25.8), 0.2, 0.2), (P(7.45 + fx * 1.2, 1.25, 25.8 + fl), 0.13, 0.13)], BR_BODY, 5)
    s.tube([(P(6.5, 1.3, 24.4), 0.22, 0.22), (P(6.0, 1.7, 25.5), 0.14, 0.14)], BR_BODY, 5)   # thumb
    # ---- left arm bent, forearm level, palm up under the orb
    s.tube([(P(-3.4, 0.1, 21.4), 1.1, 1.1), (P(-4.5, 0.4, 15.6), 0.95, 0.9), (P(-3.9, 3.0, 15.0), 0.75, 0.7)], BR_BODY, 10)
    s.tube([(P(-3.9, 3.0, 15.0), 0.7, 0.6), (P(-3.9, 4.0, 14.9), 0.85, 0.3), (P(-3.9, 4.9, 14.9), 0.8, 0.28)], BR_BODY, 8, ref=(1, 0, 0))
    sphere(s, P(-3.9, 4.5, 16.4), 1.35, GI, 12)
    # ---- mantle (chlamys): clasped at the left shoulder, pleated, swinging out behind
    rows = [((-2.2, -1.0, z + 23.0), 1.3, 0.1, 0.0), ((-3.6, -2.4, z + 20.0), 2.0, 0.3, 0.6), ((-5.0, -3.1, z + 14.5), 2.6, 0.45, 1.2),
            ((-6.6, -3.2, z + 9.0), 3.0, 0.55, 1.8), ((-8.4, -2.6, z + 4.0), 3.4, 0.7, 2.4), ((-10.0, -1.6, z + 0.8), 3.7, 0.8, 3.0)]
    sheet(s, rows, 10 if detail else 3, DK, 0.45)
    sphere(s, P(-2.5, 0.6, 23.0), 0.75, GI, 8)    # the clasp


def build_L0():
    s = Sink()
    pedestal(s)
    figure(s, True)
    return s


def build_L1():
    s = Sink()
    s.box(-7.7, 7.7, -7.7, 7.7, -1.0, 0.6, 'travertine')
    s.box(-6.8, 6.8, -6.8, 6.8, 0.55, PED_TOP, 'marble')
    z = Z0
    for x, y in ((-1.7, 0.0), (2.4, 1.0)):
        s.tube([((x, y, z + 0.5), 0.9, 0.9), ((x, y, z + 7.0), 1.3, 1.3), ((x, y, z + 14.0), 1.7, 1.7)], BR_BODY, 5)
    s.tube([((-0.2, -0.1, z + 13), 3.2, 1.9), ((0.2, 0.1, z + 21), 3.5, 2.0), ((0.35, 0.05, z + 23.3), 2.2, 1.3)], BR_BODY, 6)
    s.tube([((0.45, 0.35, z + 23.8), 1.0, 1.2), ((0.45, 0.3, z + 27.2), 0.9, 1.0)], BR_BODY, 6)
    s.tube([((4.0, 0, z + 22), 1.1, 1.1), ((6.3, 0.6, z + 19.5), 1.0, 0.9), ((7.4, 1.2, z + 26), 0.8, 0.4)], BR_BODY, 4)
    s.tube([((-3.4, 0, z + 21.4), 1.1, 1.1), ((-4.5, 0.4, z + 15.6), 0.9, 0.9), ((-3.9, 4.5, z + 15), 0.8, 0.6)], BR_BODY, 4)
    sheet(s, [((-2.2, -1.0, z + 23.0), 1.3, 0, 0), ((-5.0, -3.1, z + 14.5), 2.6, 0, 0), ((-10.0, -1.6, z + 0.8), 3.7, 0, 0)], 2, DK, 0.45)
    return s


def pedestal(s, detail=True):
    # a tall plain die with a frieze band and a moulded cornice (History in 3D view)
    s.box(-7.7, 7.7, -7.7, 7.7, -1.0, 0.6, 'travertine')
    s.box(-6.6, 6.6, -6.6, 6.6, 0.55, 5.95, 'travertine')
    s.box(-6.8, 6.8, -6.8, 6.8, 5.2, 6.0, 'marble')   # frieze band, 20 cm proud
    s.box(-7.15, 7.15, -7.15, 7.15, 5.95, 6.5, 'marble')
    s.box(-7.5, 7.5, -7.5, 7.5, 6.45, PED_TOP, 'marble')
    k = 16 if detail else 8
    s.cyl(0, 0, 4.4, PED_TOP - 0.05, Z0, 'marble', k)
    s.add([(4.4 * math.cos(2 * math.pi * i / k), 4.4 * math.sin(2 * math.pi * i / k), PED_TOP - 0.05) for i in range(k)], (0, 0, -1), 'marble')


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
