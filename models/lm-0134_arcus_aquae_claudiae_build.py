"""lm-0134 The double arch of the Aqua Claudia and the Anio Novus (the later Porta Maggiore), as in AD 210.

    blender --background --factory-startup --python models/lm-0134_arcus_aquae_claudiae_build.py

Builds lm-0134_arcus_aquae_claudiae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the whole arch on the ground. The aqueduct runs along X, the two roads along Y; the front (+Y)
faces out of the city. The channels meet the arcade of data/city/aqueducts.js at both ends (X = -HW and HW).
"""
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0134_arcus_aquae_claudiae'

# ---------------------------------------------------------------- dimensions
W, D = 32.0, 4.3                        # along the aqueduct, through the arches (5.8 with the frames), from the surveyed outline
HW, HD = W / 2, D / 2
R = 6.35 / 2                            # half an arch
CROWN = 14.0
SPRING = CROWN - R
ARCHES = (-7.6, 6.37)                   # axis of each arch: the piers are not of one width (surveyed outline)
PIERS = ((-HW, ARCHES[0] - R), (ARCHES[0] + R, ARCHES[1] - R), (ARCHES[1] + R, HW))
ARC = 16                                # segments in a half circle (6.35 m wide)
PLINTH = 1.5                            # buried
C0, C1 = 14.8, 15.4                     # main cornice
F1, F2, F3 = (15.4, 17.6), (17.9, 20.4), (20.7, 23.7)   # the three bands of the attic
TOP = 24.4
CORNICE, STRING = 0.4, 0.15             # how far the cornices and the string courses stand out
VOUSSOIR, PROUD = 0.95, 0.10            # the ring of rough voussoirs round each arch
# the window through each pier and its frame
WR = 0.95                               # half its width
W0, W1 = 5.2, 10.2                      # sill and crown
WS = W1 - WR
A0, A1, A2, A3 = 4.2, 10.7, 11.6, 13.0  # podium top, underside of the entablature, its top, tip of the gable
COL_X, COL_R = 1.62, 0.42
OUT = 0.75                              # how far the frame stands out

PALETTE = {'travertine': 0xddd2bc}


class Sink:
    def __init__(s):
        s.V, s.F, s.M = [], [], []

    def add(s, pts, hint, mat='travertine'):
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

    def box(s, x0, x1, y0, y1, z0, z1, faces='fkbtlr', mat='travertine'):
        # f front +Y, k back -Y, b bottom, t top, l left -X, r right +X
        if 'f' in faces: s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        if 'k' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        if 'b' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)
        if 't' in faces: s.add([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)
        if 'l' in faces: s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        if 'r' in faces: s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)

    def slab(s, x0, x1, sy, d0, d1, z0, z1):
        """A closed block on the front (sy 1) or back (sy -1), from d0 inside the face to d1 outside it."""
        y0, y1 = sorted((sy * (HD - d0), sy * (HD + d1)))
        s.box(x0, x1, y0, y1, z0, z1)

    def drum(s, cx, cy, r, z0, z1, n=10):
        pts = [(cx + r * math.cos(2 * math.pi * (i + .5) / n), cy + r * math.sin(2 * math.pi * (i + .5) / n)) for i in range(n)]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)],
                  ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0))
        s.add([(p[0], p[1], z1) for p in pts], (0, 0, 1))
        s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1))


def arc(cx, r, spring, n):
    return [(cx - r * math.cos(math.pi * i / n), spring + r * math.sin(math.pi * i / n)) for i in range(n + 1)]


def hole(s, cx, r, spring, z0, top, n):
    """What lies round an opening of half width r between its springing and `top`: spandrels front and back, and the vault."""
    P = arc(cx, r, spring, n)
    for i in range(n):
        (xa, za), (xb, zb) = P[i], P[i + 1]
        for sy in (1, -1):
            s.add([(xa, sy * HD, za), (xb, sy * HD, zb), (xb, sy * HD, top), (xa, sy * HD, top)], (0, sy, 0))
        s.add([(xa, -HD, za), (xb, -HD, zb), (xb, HD, zb), (xa, HD, za)], (cx - (xa + xb) / 2, 0, spring - (za + zb) / 2 - 0.01))


def pier(s, x0, x1):
    """One pier with the window through it: the wall round the window is cut into upright strips, so that no edge is left open."""
    cx = (x0 + x1) / 2
    for sy in (1, -1):
        y = sy * HD
        for a, b in ((x0, cx - WR), (cx + WR, x1)):
            for za, zb in ((-PLINTH, W0), (W0, WS), (WS, SPRING), (SPRING, C0)):
                s.add([(a, y, za), (b, y, za), (b, y, zb), (a, y, zb)], (0, sy, 0))
        s.add([(cx - WR, y, -PLINTH), (cx + WR, y, -PLINTH), (cx + WR, y, W0), (cx - WR, y, W0)], (0, sy, 0))
    for sx in (-1, 1):
        s.add([(cx + sx * WR, -HD, W0), (cx + sx * WR, HD, W0), (cx + sx * WR, HD, WS), (cx + sx * WR, -HD, WS)], (-sx, 0, 0))
        x = x0 if sx < 0 else x1
        top = C0 if abs(x) > HW - 0.01 else SPRING
        for za, zb in ((-PLINTH, W0), (W0, WS), (WS, SPRING)) + (((SPRING, C0),) if top > SPRING else ()):
            s.add([(x, -HD, za), (x, HD, za), (x, HD, zb), (x, -HD, zb)], (sx, 0, 0))
    s.add([(cx - WR, -HD, W0), (cx + WR, -HD, W0), (cx + WR, HD, W0), (cx - WR, HD, W0)], (0, 0, 1))
    hole(s, cx, WR, WS, W0, C0, 8)
    # a rough footing course, and the podium the frame stands on
    for sy in (1, -1):
        s.slab(x0 + 0.04, x1 - 0.04, sy, 0.3, 0.25, -PLINTH, 0.9)
        frame(s, cx, sy)


def frame(s, cx, sy):
    """The frame of a window: podium, two half columns left in rough drums, entablature and gable."""
    s.slab(cx - COL_X - 0.75, cx + COL_X + 0.75, sy, 0.3, OUT, A0 - 0.45, A0)
    for sx in (-1, 1):
        x, y = cx + sx * COL_X, sy * (HD + 0.12)
        s.slab(x - 0.6, x + 0.6, sy, 0.3, OUT - 0.1, 0.9 - 0.05, A0 - 0.4)      # pedestal down to the footing
        s.slab(x - 0.55, x + 0.55, sy, 0.3, OUT - 0.12, A0 - 0.05, A0 + 0.3)     # base
        n, z0, z1 = 7, A0 + 0.25, A1 - 0.8
        for i in range(n):                                                       # drums, rough and dressed by turns
            s.drum(x, y, COL_R + (0.09 if i % 2 else 0.0), z0 + (z1 - z0) * i / n - (0.04 if i % 2 else 0), z0 + (z1 - z0) * (i + 1) / n + (0.04 if i % 2 else 0))
        s.drum(x, y, COL_R + 0.06, z1 - 0.03, z1 + 0.45)                          # capital
        s.slab(x - 0.58, x + 0.58, sy, 0.3, OUT - 0.08, z1 + 0.4, A1 + 0.05)
    s.slab(cx - COL_X - 0.62, cx + COL_X + 0.62, sy, 0.3, OUT - 0.05, A1, A2 - 0.25)
    s.slab(cx - COL_X - 0.85, cx + COL_X + 0.85, sy, 0.3, OUT + 0.2, A2 - 0.3, A2)
    # gable, a closed prism sunk into the wall
    g, ya, yb = COL_X + 0.85, sy * (HD - 0.3), sy * (HD + OUT + 0.12)
    tri = [(cx - g + 0.08, A2 - 0.05), (cx + g - 0.08, A2 - 0.05), (cx, A3)]
    for y, h in ((yb, sy), (ya, -sy)):
        s.add([(x, y, z) for x, z in tri], (0, h, 0))
    for (xa, za), (xb, zb), h in ((tri[0], tri[1], (0, 0, -1)), (tri[1], tri[2], (1, 0, 1)), (tri[2], tri[0], (-1, 0, 1))):
        s.add([(xa, ya, za), (xb, ya, zb), (xb, yb, zb), (xa, yb, za)], h)


def voussoirs(s, cx):
    """The ring of rough voussoirs, on both faces: a closed band PROUD of the wall, sunk 5 cm into it."""
    n = ARC
    P, Q = arc(cx, R + 0.02, SPRING, n), arc(cx, R + VOUSSOIR, SPRING, n)
    for sy in (1, -1):
        for i in range(n):
            d = PROUD if i % 2 else PROUD + 0.07
            ya, yb = sy * (HD - 0.05), sy * (HD + d)
            a, b, c, e = P[i], P[i + 1], Q[i + 1], Q[i]
            mid = Vector(((a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - SPRING)).normalized()
            t = Vector((b[0] - a[0], 0, b[1] - a[1]))
            s.add([(p[0], yb, p[1]) for p in (a, b, c, e)], (0, sy, 0))
            s.add([(p[0], ya, p[1]) for p in (a, b, c, e)], (0, -sy, 0))
            s.add([(a[0], ya, a[1]), (b[0], ya, b[1]), (b[0], yb, b[1]), (a[0], yb, a[1])], -mid)
            s.add([(e[0], ya, e[1]), (c[0], ya, c[1]), (c[0], yb, c[1]), (e[0], yb, e[1])], mid)
            s.add([(a[0], ya, a[1]), (e[0], ya, e[1]), (e[0], yb, e[1]), (a[0], yb, a[1])], -t)
            s.add([(b[0], ya, b[1]), (c[0], ya, c[1]), (c[0], yb, c[1]), (b[0], yb, b[1])], t)


def attic(s):
    s.box(-HW - CORNICE, HW + CORNICE, -HD - CORNICE, HD + CORNICE, C0, C1)
    s.box(-HW, HW, -HD, HD, F1[0] - 0.05, TOP - 0.65, 'fklr')
    for a, b in ((F1[1], F2[0]), (F2[1], F3[0])):
        s.box(-HW - STRING, HW + STRING, -HD - STRING, HD + STRING, a, b)
    s.box(-HW - CORNICE, HW + CORNICE, -HD - CORNICE, HD + CORNICE, F3[1], TOP)


def build_L0():
    s = Sink()
    for x0, x1 in PIERS:
        pier(s, x0, x1)
    for cx in ARCHES:
        hole(s, cx, R, SPRING, 0, C0, ARC)
        voussoirs(s, cx)
        # imposts on the jambs, under the springing
        for sx in (-1, 1):
            xa, xb = sorted((cx + sx * (R + 0.4), cx + sx * (R - 0.2)))
            s.box(xa, xb, -HD - 0.22, HD + 0.22, SPRING - 0.5, SPRING - 0.02)
    attic(s)
    return s


def build_L1():
    s = Sink()
    for x0, x1 in PIERS:
        cx = (x0 + x1) / 2
        s.box(x0, x1, -HD, HD, -PLINTH, C0 + 0.05, 'fklr')
        for sy in (1, -1):
            y0, y1 = sorted((sy * (HD - 0.1), sy * (HD + OUT)))
            s.box(cx - COL_X - 0.5, cx + COL_X + 0.5, y0, y1, A1, A2 + 0.5, ('f' if sy > 0 else 'k') + 'btlr')
    for cx in ARCHES:
        P = [(cx - R, SPRING), (cx - R * .7, SPRING + R * .7), (cx, CROWN), (cx + R * .7, SPRING + R * .7), (cx + R, SPRING)]
        for (xa, za), (xb, zb) in zip(P, P[1:]):
            for sy in (1, -1):
                s.add([(xa, sy * HD, za), (xb, sy * HD, zb), (xb, sy * HD, C0 + 0.05), (xa, sy * HD, C0 + 0.05)], (0, sy, 0))
            s.add([(xa, -HD, za), (xb, -HD, zb), (xb, HD, zb), (xa, HD, za)], (cx - (xa + xb) / 2, 0, -1))
    s.box(-HW - CORNICE, HW + CORNICE, -HD - CORNICE, HD + CORNICE, C0, C1)
    s.box(-HW, HW, -HD, HD, C1 - 0.05, F3[1] + 0.05, 'fklr')
    s.box(-HW - CORNICE, HW + CORNICE, -HD - CORNICE, HD + CORNICE, F3[1], TOP)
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
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    exp = bpy.data.collections.new('export')
    ref = bpy.data.collections.new('ref')
    bpy.context.scene.collection.children.link(exp)
    bpy.context.scene.collection.children.link(ref)
    out = {}
    for ob in (make_object(NAME + '_L0', build_L0(), exp), make_object(NAME + '_L1', build_L1(), exp)):
        ob.data.calc_loop_triangles()
        out[ob.name] = len(ob.data.loop_triangles)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'))
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB',
                              use_active_collection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_texcoords=False, export_normals=False,
                              export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False,
                              use_visible=False)
    print('TRIS', out)


if __name__ == '__main__':
    main()
