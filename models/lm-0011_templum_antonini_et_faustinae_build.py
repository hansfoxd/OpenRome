"""lm-0011 Templum Antonini et Faustinae.

    blender --background --factory-startup --python models/lm-0011_templum_antonini_et_faustinae_build.py

Builds lm-0011_templum_antonini_et_faustinae_L0 and _L1 in collection `export`, saves the .blend and
exports the .glb next to this script. Origin: centre of podium plus stair on the pad level (Z = 0);
front and stair face +Y. Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_cella as CE

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0011_templum_antonini_et_faustinae'
PALETTE = {'tufa': 0x9c8a68, 'marble': 0xeeeae0, 'marble_cipollino': 0x8fa58c, 'bronze': 0x9a7a3c,
           'bronze_gilt': 0xd4af4e, 'tile': 0xb06a48}

# All numbers are written in the "frame" of the podium (centre of the podium at y = 0) and moved by YC
# at the end, so that the origin is the centre of podium plus stair.
YC = 4.2
SKIRT = -3.0                       # podium foundation reaches here
PX, PY0, PY1 = 11.0, -18.0, 18.0   # podium half-width and rear, front (22 x 36 m)
PTOP = 5.0                         # podium top
MOULD = 0.3                        # base and cornice moulding proud
STAIR_X = 4.8                      # half-width of the stair (9.6 m)
STAIR_STEPS, TREAD = 21, 0.4
STAIR_TOP = PTOP - 0.05            # top tread sunk into the moulding
STAIR_Y0 = PY1 + MOULD             # stair starts at the moulding face (18.3), foot at 26.7
CHEEK_X0, CHEEK_X1, CHEEK_Y1 = 4.8, 7.4, 24.0
COL_X = (1.9, 5.7, 9.5)            # front row axes (3.8 m spacing); the outer is also the side row
COL_YF = 16.0                      # front row axis
COL_YS = (10.6, 5.6)               # side columns behind the corner
COL_R = 0.725                      # shaft radius (1.45 m)
COL_BASE, COL_SHAFT, COL_CAP = 0.75, 14.55, 1.7   # 17.0 m in all
CELLA_X, CELLA_Y0, CELLA_Y1 = 8.2, -15.0, 4.8
Z_ARCH = PTOP + COL_BASE + COL_SHAFT + COL_CAP    # 22.0 underside of the architrave
ARCH_H, FRIEZE_H, CORN_H = 1.1, 1.0, 0.9
Z_FR = Z_ARCH + ARCH_H
Z_CORN = Z_FR + FRIEZE_H
Z_EAVE = Z_CORN + CORN_H           # 25.0
RISE = 3.15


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
        s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)

    def prism_x(s, prof, x0, x1, mat_side, mat_end=None):
        """Profile in (y, z), counter-clockwise seen from +X, extruded along X from x0 to x1."""
        mat_end = mat_end or mat_side
        n = len(prof)
        for i in range(n):
            (ya, za), (yb, zb) = prof[i], prof[(i + 1) % n]
            nrm = (0, zb - za, -(yb - ya))     # outward normal of a CCW edge seen from +X
            s.add([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], nrm, mat_side)
        cxy = (sum(p[0] for p in prof) / n, sum(p[1] for p in prof) / n)
        s.add([(x1, y, z) for y, z in prof], (1, 0, 0), mat_end)
        s.add([(x0, y, z) for y, z in prof], (-1, 0, 0), mat_end)

    def prism_y(s, prof, y0, y1, mats, mat_end):
        """Profile in (x, z), CCW seen from -Y (x right, z up), extruded along Y from y0 to y1.
        mats: one material per edge. Convex profiles only (end caps are single faces)."""
        n = len(prof)
        for i in range(n):
            (xa, za), (xb, zb) = prof[i], prof[(i + 1) % n]
            nrm = (zb - za, 0, -(xb - xa))
            s.add([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], nrm, mats[i])
        s.add([(x, y1, z) for x, z in prof], (0, 1, 0), mat_end)
        s.add([(x, y0, z) for x, z in prof], (0, -1, 0), mat_end)

    def tee(s, pw, pf, cw, ry, y_mid, z0, z1, mat, faces='tbs'):
        """Prism over a T outline: pronaos rectangle (half-width pw, front pf) joined at y_mid to the
        cella rectangle (half-width cw, rear ry). Caps are cut into quads that share their edges."""
        out = [(-pw, pf), (-cw, pf), (cw, pf), (pw, pf), (pw, y_mid), (cw, y_mid), (cw, ry), (-cw, ry), (-cw, y_mid), (-pw, y_mid)]
        quads = [[(-pw, y_mid), (-cw, y_mid), (-cw, pf), (-pw, pf)],
                 [(-cw, y_mid), (cw, y_mid), (cw, pf), (-cw, pf)],
                 [(cw, y_mid), (pw, y_mid), (pw, pf), (cw, pf)],
                 [(-cw, ry), (cw, ry), (cw, y_mid), (-cw, y_mid)]]
        if 's' in faces:
            for i in range(len(out)):
                (xa, ya), (xb, yb) = out[i], out[(i + 1) % len(out)]
                s.add([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], (-(yb - ya), (xb - xa), 0), mat)
        for q in quads:
            if 't' in faces: s.add([(x, y, z1) for x, y in q], (0, 0, 1), mat)
            if 'b' in faces: s.add([(x, y, z0) for x, y in q], (0, 0, -1), mat)


def stair_profile():
    """Sawtooth profile (y, z), counter-clockwise seen from +X: top tread at the moulding, 21 treads
    down to the ground at the foot."""
    riser = STAIR_TOP / STAIR_STEPS
    y_foot = STAIR_Y0 + STAIR_STEPS * TREAD
    pts = [(STAIR_Y0 - 0.4, SKIRT + 2.0), (y_foot, SKIRT + 2.0), (y_foot, 0.0)]
    # walk back up: riser at the foot, then tread, riser, tread ...
    for i in range(STAIR_STEPS - 1, -1, -1):
        z = STAIR_TOP - i * riser           # tread i is at height z; tread 0 is the top
        yb = STAIR_Y0 + (i + 1) * TREAD     # outer edge of the tread
        ya = STAIR_Y0 + i * TREAD           # inner edge
        pts.append((yb, z)) if (yb, z) != pts[-1] else None
        pts.append((ya, z))
    # the last point is (STAIR_Y0, STAIR_TOP); close back inside the podium
    pts.append((STAIR_Y0 - 0.4, STAIR_TOP))
    # drop points that repeat or are collinear on a vertical riser
    out = []
    for p in pts:
        if out and abs(out[-1][0] - p[0]) < 1e-9 and abs(out[-1][1] - p[1]) < 1e-9:
            continue
        out.append(p)
    return out


def podium(s):
    # core, with the base and cornice mouldings proud of it (the core top is hidden in the cornice)
    s.box(-PX, PX, PY0, PY1, SKIRT, PTOP - 0.3, 'tufa')
    s.box(-PX - MOULD, PX + MOULD, PY0 - MOULD, PY1 + MOULD, 0.0, 0.6, 'marble', 'fkblr' + 't')
    s.box(-PX - MOULD, PX + MOULD, PY0 - MOULD, PY1 + MOULD, PTOP - 0.6, PTOP, 'marble')


def stair(s):
    s.prism_x(stair_profile(), -STAIR_X - 0.2, STAIR_X + 0.2, 'marble')
    for sx in (-1, 1):
        x0, x1 = sorted((sx * CHEEK_X0, sx * CHEEK_X1))
        s.box(x0, x1, PY1 - 0.5, CHEEK_Y1, SKIRT + 2.0, PTOP - 0.05, 'tufa')
        # statue base at the front end of each cheek wall
        bx0, bx1 = sorted((sx * 5.3, sx * 6.9))
        s.box(bx0, bx1, 22.2, 23.8, PTOP - 0.1, PTOP + 1.6, 'marble')


def column(s, cx, cy):
    s.box(cx - 0.95, cx + 0.95, cy - 0.95, cy + 0.95, PTOP - 0.05, PTOP + 0.35, 'marble')
    s.cyl(cx, cy, 0.95, PTOP + 0.3, PTOP + COL_BASE, 'marble')
    z1 = PTOP + COL_BASE + COL_SHAFT
    s.cyl(cx, cy, COL_R, PTOP + COL_BASE - 0.05, z1 + 0.05, 'marble_cipollino')
    s.cyl(cx, cy, 0.8, z1, z1 + 1.2, 'marble')
    s.box(cx - 1.0, cx + 1.0, cy - 1.0, cy + 1.0, z1 + 1.15, Z_ARCH, 'marble')


def column_positions():
    pos = []
    for sx in (-1, 1):
        for x in COL_X:
            pos.append((sx * x, COL_YF))
        for y in COL_YS:
            pos.append((sx * COL_X[-1], y))
    return pos


def entablature(s):
    pw, cw, pf, ry, ym = 10.7, CELLA_X + 0.15, COL_YF + 1.2, CELLA_Y0 - 0.35, CELLA_Y1 - 0.8
    s.tee(pw, pf, cw, ry, ym, Z_ARCH - 0.05, Z_FR, 'marble')
    s.tee(pw - 0.1, pf - 0.1, cw - 0.1, ry + 0.1, ym, Z_FR - 0.05, Z_CORN, 'marble')
    o = 0.7
    s.tee(pw + o, pf + o, cw + o, ry - o, ym, Z_CORN - 0.05, Z_EAVE, 'marble')


def roof(s, rake=True):
    ex = 10.9
    y0, y1 = CELLA_Y0 - 0.35 - 0.6, COL_YF + 1.2 + 0.65
    prof = [(-ex, Z_EAVE - 0.05), (ex, Z_EAVE - 0.05), (0.0, Z_EAVE - 0.05 + RISE + 0.15)]
    s.prism_y(prof, y0, y1, ['tile', 'tile', 'tile'], 'marble')
    if rake:
        # raking cornice standing 0.4 proud of the front gable
        z = Z_EAVE - 0.13
        for sx in (-1, 1):
            a = sx * 0.05
            q = [(sx * ex, z), (a, z + RISE + 0.15), (a, z + RISE + 0.85), (sx * ex, z + 0.7)]
            if sx > 0:
                q.reverse()
            s.prism_y(q, y1 - 0.05, y1 + 0.4, ['marble'] * 4, 'marble')


def acroteria(s):
    zr = Z_EAVE - 0.05 + RISE + 0.15
    y = COL_YF + 0.4
    s.box(-1.4, 1.4, y - 1.1, y + 1.1, zr - 0.1, zr + 0.8, 'marble')
    s.box(-1.1, 1.1, y - 0.9, y + 0.9, zr + 0.75, zr + 2.4, 'bronze_gilt')       # the quadriga
    for sx in (-1, 1):
        s.box(sx * 10.3 - 0.5, sx * 10.3 + 0.5, y - 0.5, y + 0.5, Z_EAVE - 0.1, Z_EAVE + 0.5, 'marble')
        s.box(sx * 10.3 - 0.4, sx * 10.3 + 0.4, y - 0.4, y + 0.4, Z_EAVE + 0.45, Z_EAVE + 2.3, 'bronze_gilt')  # a Victory


def cella(s):
    """A room with its bronze doors open (est): Antoninus and Faustina enthroned side by side at the back."""
    CE.room(s, CELLA_X, CELLA_Y0, CELLA_Y1, PTOP, Z_ARCH + 0.05, (3.4, 8.0), t=1.1, ceiling='tufa', image=None, cols=4, col_h=7.0)
    y = CELLA_Y0 + 3.2
    CE.box(s, -3.6, 3.6, y - 1.7, y + 1.7, PTOP, PTOP + 1.4, 'marble')
    for x in (-1.8, 1.8):
        CE.enthroned(s, x, y - 0.1, PTOP + 1.38, 3.8, 'marble', 'bronze_gilt')


def build_L0():
    s = Sink()
    podium(s)
    stair(s)
    cella(s)
    for cx, cy in column_positions():
        column(s, cx, cy)
    entablature(s)
    roof(s)
    acroteria(s)
    return s


def build_L1():
    s = Sink()
    s.box(-PX - MOULD, PX + MOULD, PY0 - MOULD, PY1 + MOULD, SKIRT, PTOP, 'tufa')
    # the stair as one wedge, the cheeks as blocks
    y_foot = STAIR_Y0 + STAIR_STEPS * TREAD
    s.prism_x([(STAIR_Y0 - 0.4, SKIRT + 2.0), (y_foot, SKIRT + 2.0), (y_foot, 0.0), (STAIR_Y0 - 0.4, STAIR_TOP)],
              -STAIR_X, STAIR_X, 'marble')
    for sx in (-1, 1):
        x0, x1 = sorted((sx * CHEEK_X0, sx * CHEEK_X1))
        s.box(x0, x1, PY1 - 0.5, CHEEK_Y1, SKIRT + 2.0, PTOP - 0.05, 'tufa')
    s.box(-CELLA_X, CELLA_X, CELLA_Y0, CELLA_Y1, PTOP - 0.05, Z_ARCH + 0.05, 'marble')
    for x in COL_X:
        for sx in (-1, 1):
            s.box(sx * x - 0.8, sx * x + 0.8, COL_YF - 0.8, COL_YF + 0.8, PTOP - 0.05, Z_ARCH, 'marble_cipollino')
    s.tee(11.4, COL_YF + 1.9, CELLA_X + 0.85, CELLA_Y0 - 1.05, CELLA_Y1 - 0.8, Z_ARCH - 0.05, Z_EAVE, 'marble')
    roof(s, rake=False)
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
    me.from_pydata([(v[0], v[1] - YC, v[2]) for v in sink.V], [], sink.F)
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
    s0 = build_L0()
    make_object(NAME + '_rooms', CE.split_rooms(s0), exp)      # the cella, for the occlusion bake of convert.py
    l0 = make_object(NAME + '_L0', s0, exp)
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
