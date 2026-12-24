"""lm-0016 Stadium Palatinum.

    blender --background --factory-startup --python models/lm-0016_stadium_palatinum_build.py

Builds lm-0016_stadium_palatinum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb
next to this script. Origin: stadium centre at track level (Z = 0). Long axis along X, curved end at -X,
imperial box on +Y (front). Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import ludus_common as lc
import lm_ways as W
from ludus_common import Sink

NAME = 'lm-0016_stadium_palatinum'
lc.PALETTE.update({'marble': 0xeeeae0, 'tufa': 0x9c8a68})

LEN, WID = 160.0, 48.0          # outer (160 x 48 m, Wikipedia)
XR = LEN / 2                    # straight end at +X
R = WID / 2
XL = -XR + R                    # centre of the curved end
SKIRT = -6.0
WALL_T = 1.4
PORT = 5.0                      # portico depth
COL_OFF = WALL_T + PORT + 0.3   # colonnade line, offset from the outer wall
TOP = 9.0
SLAB = (4.4, 4.9)
ROOF = (8.6, 9.1)
PITCH = 4.0
NSEG = 16


def outline(off, xl=XL, xr=XR, r=R, left=True, right=False):
    """Stadium shape counter-clockwise from (xr, -r), inset by `off`: straight or round ends."""
    r = r - off
    xr = xr - (off if not right else 0.0) if right is False else xr
    pts = []
    if right:
        for k in range(NSEG + 1):
            a = -math.pi / 2 + math.pi * k / NSEG
            pts.append((xr + r * math.cos(a), r * math.sin(a)))
    else:
        pts += [(xr, -r), (xr, r)]
    if left:
        for k in range(NSEG + 1):
            a = math.pi / 2 + math.pi * k / NSEG
            pts.append((xl + r * math.cos(a), r * math.sin(a)))
    else:
        pts += [(xl, r), (xl, -r)]
    return pts


def ring(s, A, B, z0, z1, mo, mi, mt, mb, gate=None):
    """Closed ring prism between polylines A (outer) and B (inner), same vertex count, counter-clockwise.
    gate: (half width, top) of a way through the middle of the first side, the straight end."""
    n = len(A)
    for i in range(n):
        j = (i + 1) % n
        if gate and i == 0:
            W.segment(s, A[0], A[1], B[1], B[0], z0, z1, [((A[0][0], 0.0), gate[0], gate[1], None)], mo, mi, mt, mb)
            continue
        for P, h, m in ((A, 1, mo), (B, -1, mi)):
            a, b = P[i], P[j]
            if math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6:
                continue
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)],
                  (h * (b[1] - a[1]), -h * (b[0] - a[0]), 0), m)
        a, b, c, d = A[i], A[j], B[j], B[i]
        s.add([(a[0], a[1], z1), (b[0], b[1], z1), (c[0], c[1], z1), (d[0], d[1], z1)], (0, 0, 1), mt)
        s.add([(a[0], a[1], z0), (b[0], b[1], z0), (c[0], c[1], z0), (d[0], d[1], z0)], (0, 0, -1), mb)


def annulus(s, cx, cy, r0, r1, a0, a1, z0, z1, mo, mi, mt, mb, n=NSEG):
    """Closed annular sector (angles in radians, counter-clockwise)."""
    def P(r, a): return (cx + r * math.cos(a), cy + r * math.sin(a))
    for k in range(n):
        u, v = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        for r, h, m in ((r1, 1, mo), (r0, -1, mi)):
            p, q = P(r, u), P(r, v)
            s.add([(p[0], p[1], z0), (q[0], q[1], z0), (q[0], q[1], z1), (p[0], p[1], z1)],
                  (h * (q[1] - p[1]), -h * (q[0] - p[0]), 0), m)
        a, b, c, d = P(r1, u), P(r1, v), P(r0, v), P(r0, u)
        s.add([(a[0], a[1], z1), (b[0], b[1], z1), (c[0], c[1], z1), (d[0], d[1], z1)], (0, 0, 1), mt)
        s.add([(a[0], a[1], z0), (b[0], b[1], z0), (c[0], c[1], z0), (d[0], d[1], z0)], (0, 0, -1), mb)
    for a, sg in ((a0, -1), (a1, 1)):
        p, q = P(r0, a), P(r1, a)
        s.add([(p[0], p[1], z0), (q[0], q[1], z0), (q[0], q[1], z1), (p[0], p[1], z1)],
              (-sg * math.sin(a), sg * math.cos(a), 0), mo)


def column(s, x, y, r, z0, z1, mat='travertine'):
    pts = [(x + r * math.cos(2 * math.pi * k / 10 + 0.31), y + r * math.sin(2 * math.pi * k / 10 + 0.31)) for k in range(10)]
    s.prism(pts, z0, z1 - 0.05, mat)
    s.box(x - r - 0.12, x + r + 0.12, y - r - 0.12, y + r + 0.12, z1 - 0.3, z1, mat)


def along(P, pitch):
    """Points spaced about `pitch` apart along the closed polyline P."""
    segs = [(P[i], P[(i + 1) % len(P)]) for i in range(len(P))]
    ls = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in segs]
    n = max(4, round(sum(ls) / pitch))
    step = sum(ls) / n
    out, t, k = [], 0.0, 0
    for i in range(n):
        d = i * step
        while d > sum(ls[:k + 1]) + 1e-9:
            k += 1
        a, b = segs[k]
        f = (d - sum(ls[:k])) / ls[k]
        out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return out


BOX_X = 10.0   # imperial box half width (clear of colonnade)


def build(level):
    s = Sink()
    hi = level == 0
    o0 = outline(0.0)
    # floor slab down to the foundation skirt; sand track on top
    s.prism(outline(0.05), SKIRT, 0.0, 'sand', 'tufa')
    # outer wall, cornice
    ring(s, o0, outline(WALL_T), -0.1, TOP, 'brick', 'brick', 'brick', 'brick', gate=(3.2, 4.3) if hi else None)
    ring(s, outline(-0.25), outline(WALL_T + 0.25), TOP - 0.05, TOP + 0.4, 'travertine', 'travertine', 'travertine', 'travertine')
    # portico paving, first-floor slab, roof
    ring(s, outline(WALL_T - 0.1), outline(COL_OFF + 0.6), -0.05, 0.15, 'travertine', 'travertine', 'travertine', 'travertine')
    ring(s, outline(WALL_T - 0.05), outline(COL_OFF + 0.6), SLAB[0], SLAB[1], 'travertine', 'travertine', 'travertine', 'travertine')
    ring(s, outline(0.5), outline(COL_OFF + 0.9), ROOF[0], ROOF[1], 'tile', 'tile', 'tile', 'travertine')
    # central garden bed: low kerb round a tufa bed (stadium shape, both ends round)
    g = dict(xl=-52.0, xr=58.0, r=6.5, left=True, right=True)
    ring(s, outline(0.0, **g), outline(0.6, **g), -0.05, 0.5, 'travertine', 'travertine', 'travertine', 'travertine')
    s.prism(outline(0.3, **g), -0.05, 0.4, 'tufa')
    # Severan hemicycle: substructure round the curved end, a terrace with pilasters on its face
    annulus(s, XL, 0.0, R - 0.6, R + 8.6, math.pi / 2, 3 * math.pi / 2, SKIRT, TOP, 'brick', 'brick', 'travertine', 'brick')
    # imperial box: apse outside the wall on +Y, columned pavilion on the palace side
    ap = [(BOX_X * math.cos(math.pi * k / NSEG), R - 0.9 + BOX_X * math.sin(math.pi * k / NSEG)) for k in range(NSEG + 1)]
    s.prism(ap, SKIRT, TOP + 0.6, 'brick')
    if not hi:
        return s
    # pilasters on the hemicycle face (every 10 degrees)
    for k in range(1, 18):
        a = math.pi / 2 + math.pi * k / 18
        ca, sa = math.cos(a), math.sin(a)
        rr = R + 8.6
        quad = [(XL + (rr - 0.1) * ca - w * sa, (rr - 0.1) * sa + w * ca) for w in (-0.5,)] + \
               [(XL + (rr + 0.4) * ca - w * sa, (rr + 0.4) * sa + w * ca) for w in (-0.5, 0.5)] + \
               [(XL + (rr - 0.1) * ca + 0.5 * sa, (rr - 0.1) * sa - 0.5 * ca)]
        s.prism(quad, SKIRT + 1.0, TOP - 0.05, 'travertine')
    # colonnades, two storeys, skipping the imperial box and the end gate
    ci = outline(COL_OFF)
    for x, y in along(ci, PITCH):
        if y > 0 and abs(x) < BOX_X + 1.0:
            continue
        if x > XR - 12 and abs(y) < 4.5:
            continue
        column(s, x, y, 0.45, -0.05 + 0.1, SLAB[0] + 0.05)
        column(s, x, y, 0.38, SLAB[1] - 0.05, ROOF[0] + 0.05)
    # imperial box: podium, four marble columns and entablature in the portico
    y0, y1 = R - WALL_T - PORT - 0.6 + 0.0, R - WALL_T + 0.2
    s.box(-BOX_X + 1.0, BOX_X - 1.0, R - COL_OFF - 1.2, R - WALL_T + 0.1, -0.05, 1.4, 'travertine')
    for x in (-7.0, -2.5, 2.5, 7.0):
        column(s, x, R - COL_OFF - 0.3, 0.6, 1.35, 8.3, 'marble')
    s.box(-8.2, 8.2, R - COL_OFF - 1.1, R - COL_OFF + 0.5, 8.25, 9.0, 'marble')
    # gate frame on the straight end
    for y0_, y1_ in ((-4.6, -3.2), (3.2, 4.6)):
        s.box(XR - 0.3, XR + 1.2, y0_, y1_, -0.1, 6.0, 'travertine')
    s.box(XR - 0.3, XR + 1.2, -4.6, 4.6, 5.6, 6.6, 'travertine')
    s.box(XR - 0.35, XR + 0.4, -3.25, 3.25, 4.28, 5.65, 'travertine')
    return s


def run():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    exp = bpy.data.collections.new('export')
    ref = bpy.data.collections.new('ref')
    sc.collection.children.link(exp)
    sc.collection.children.link(ref)
    l0 = lc.make_object(NAME + '_L0', build(0), exp)
    l1 = lc.make_object(NAME + '_L1', build(1), exp)
    l1.hide_viewport = True
    out = {}
    for ob in (l0, l1):
        ob.data.calc_loop_triangles()
        out[ob.name] = len(ob.data.loop_triangles)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'))
    for o in bpy.data.objects:
        o.hide_set(False)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    kw = dict(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB', use_active_collection=True,
              export_yup=True, export_apply=True, export_materials='EXPORT', export_texcoords=False,
              export_normals=False, export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
              export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=kw['filepath'], export_format='GLB', use_active_collection=True, export_yup=True)
    print('TRIS', out)


if __name__ == '__main__':
    run()
