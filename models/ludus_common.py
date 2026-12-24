"""Shared builder for the gladiator schools (lm-0040 Ludus Magnus, lm-0041 Ludus Matutinus).

Not a build script: the two `*_build.py` files import it. and
the design. Every shell is closed; overlapping shells never share a plane.
Origin: block centre at court-floor level (Z = 0). Front +Y (north on the plan at heading 0) has the gate.

Layout, outside in: cell block (brick, two storeys, shops on the long outer sides) -> two-storey portico on
a colonnade -> court floor -> stepped oval cavea -> sunk oval arena. The court floor is a ring (rectangle
with an oval hole); the arena floor is a separate slab, 1.5 m lower.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_ways as W

PALETTE = {'brick': 0xa8654a, 'stucco_ochre': 0xcfa763, 'travertine': 0xddd2bc, 'reticulatum': 0x9a8b6a,
           'tile': 0xb06a48, 'timber': 0x7b5b3d, 'sand': 0xd9c48f}

SKIRT = -5.0         # foundation reaches here
PLINTH = 0.3         # pad proud of the wall line
FLOOR = 0.15         # court floor (pad top)
ARENA = FLOOR - 1.5  # arena floor: the court was raised 1.5 m, the arena level stayed (Wikipedia, Ludus Magnus)
H = 7.0              # wall top (two storeys)
SLAB0, SLAB1 = 3.5, 3.9   # portico first-floor slab
ROOF0, ROOF1 = 6.8, 7.3
GATE_H = 3.3         # clear height of the gates, under the portico's first floor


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
        if 'f' in faces: s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        if 'k' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        if 'b' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)
        if 't' in faces: s.add([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)
        if 'l' in faces: s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        if 'r' in faces: s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)

    def prism(s, pts, z0, z1, mat, mats=None):
        """Closed prism on a convex polygon `pts` (x, y), counter-clockwise or not."""
        n = len(pts)
        cx = sum(p[0] for p in pts) / n
        cy = sum(p[1] for p in pts) / n
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], (mx, my, 0), (mats or mat))
        s.add([(p[0], p[1], z1) for p in pts], (0, 0, 1), mat)
        s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)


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


class Layout:
    """Numbers derived from the parameters P (see the two build scripts)."""

    def __init__(s, P):
        s.P = P
        s.n = P['rows']
        s.cav = (P['ax'] + s.n * P['dx'], P['ay'] + s.n * P['dy'])        # cavea outer ellipse
        s.pin = (s.cav[0] + 0.5, s.cav[1] + 0.5)                           # colonnade line (portico inner)
        s.pout = (s.pin[0] + P['portico'], s.pin[1] + P['portico'])      # cell block inner face
        s.O = (s.pout[0] + P['cell_ew'], s.pout[1] + P['cell_ns'])        # outer wall

    def perimeter(s, hx, hy, per_side):
        """Points round a rectangle of half-sides hx, hy, counter-clockwise from (hx, -hy), corners included."""
        mx, my = per_side
        pts = []
        for j in range(my): pts.append((hx, -hy + 2 * hy * j / my))
        for j in range(mx): pts.append((hx - 2 * hx * j / mx, hy))
        for j in range(my): pts.append((-hx, hy - 2 * hy * j / my))
        for j in range(mx): pts.append((-hx + 2 * hx * j / mx, -hy))
        return pts


def ell(u, a, b):
    """Point of the ellipse (a, b) along the unit direction u."""
    r = 1.0 / math.sqrt((u[0] / a) ** 2 + (u[1] / b) ** 2)
    return (u[0] * r, u[1] * r)


def dirs_of(pts):
    out = []
    for p in pts:
        l = math.hypot(p[0], p[1])
        out.append((p[0] / l, p[1] / l))
    return out


def build(P, level):
    """level 0: full detail; level 1: far view (floor, arena, cavea in 3 steps, wall ring and roof)."""
    L = Layout(P)
    s = Sink()
    hi = level == 0
    ox, oy = L.O
    per = (P['per_x'], P['per_y']) if hi else (P['per_x'] // 2, P['per_y'] // 2)
    rect = L.perimeter(ox + PLINTH, oy + PLINTH, per)
    U = dirs_of(rect)
    N = len(U)

    def E(a, b, grow=0.0):
        return [ell(u, a + grow, b + grow) for u in U]

    # court floor ring: rectangle with an oval hole (the cavea pit), down to the skirt
    pit = E(L.cav[0], L.cav[1])
    for i in range(N):
        j = (i + 1) % N
        ro, rn = rect[i], rect[j]
        s.add([(ro[0], ro[1], SKIRT), (rn[0], rn[1], SKIRT), (rn[0], rn[1], FLOOR), (ro[0], ro[1], FLOOR)],
              (rn[1] - ro[1], ro[0] - rn[0], 0), 'reticulatum')
        pa, pb = pit[i], pit[j]
        s.add([(pa[0], pa[1], SKIRT), (pb[0], pb[1], SKIRT), (pb[0], pb[1], FLOOR), (pa[0], pa[1], FLOOR)],
              (-(pa[0] + pb[0]), -(pa[1] + pb[1]), 0), 'reticulatum')
        s.add([(ro[0], ro[1], FLOOR), (rn[0], rn[1], FLOOR), (pb[0], pb[1], FLOOR), (pa[0], pa[1], FLOOR)], (0, 0, 1), 'sand')
        s.add([(ro[0], ro[1], SKIRT), (rn[0], rn[1], SKIRT), (pb[0], pb[1], SKIRT), (pa[0], pa[1], SKIRT)], (0, 0, -1), 'reticulatum')
    # arena slab: oval prism a little wider than the pit so its wall sits inside the ring
    s.prism(E(L.cav[0], L.cav[1], 0.04), SKIRT, ARENA, 'sand', 'reticulatum')

    # cavea: stepped oval shell, treads of sand-coloured travertine
    steps = L.n if hi else 3
    rows = [(P['ax'] + L.n * P['dx'] * k / steps, P['ay'] + L.n * P['dy'] * k / steps) for k in range(steps)]
    rows.append((L.cav[0] + 0.08, L.cav[1] + 0.08))
    zb = ARENA - 0.05
    tops = [ARENA + P['rise_total'] * (k + 1) / steps for k in range(steps)]
    ring_pts = [E(a, b) for a, b in rows]
    for i in range(N):
        j = (i + 1) % N
        um = (U[i][0] + U[j][0], U[i][1] + U[j][1])
        for k in range(steps):
            a, b = ring_pts[k][i], ring_pts[k][j]
            c, d = ring_pts[k + 1][j], ring_pts[k + 1][i]
            z0 = zb if k == 0 else tops[k - 1]
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], tops[k]), (a[0], a[1], tops[k])], (-um[0], -um[1], 0), 'travertine')
            s.add([(a[0], a[1], tops[k]), (b[0], b[1], tops[k]), (c[0], c[1], tops[k]), (d[0], d[1], tops[k])], (0, 0, 1), 'travertine')
        a, b, c, d = ring_pts[steps][i], ring_pts[steps][j], ring_pts[0][j], ring_pts[0][i]
        s.add([(a[0], a[1], zb), (b[0], b[1], zb), (b[0], b[1], tops[-1]), (a[0], a[1], tops[-1])], (um[0], um[1], 0), 'travertine')
        s.add([(a[0], a[1], zb), (b[0], b[1], zb), (c[0], c[1], zb), (d[0], d[1], zb)], (0, 0, -1), 'travertine')

    # cell block: brick outside, ochre stucco on the court side, two storeys
    ways = [(x, w / 2 - 0.6, GATE_H) for x, w in (P['gate'], P['side_gate'])] if hi else ()
    west = [(-P['passage_y'], 2.4, GATE_H)] if hi and P.get('passage_y') else ()
    ring(s, ox, oy, L.pout[0], L.pout[1], -0.5, H, 'brick', 'stucco_ochre', 'brick', gates=ways, west=west)
    # flat roof over cells and portico (shape inferred, grade D)
    ring(s, ox + 0.5, oy + 0.5, L.pin[0] - 0.3, L.pin[1] - 0.3, ROOF0, ROOF1, 'tile', 'tile', 'tile')
    if not hi:
        return s
    # string course between the storeys and cornice
    ring(s, ox + 0.2, oy + 0.2, ox - 0.5, oy - 0.5, 3.4, 3.7, 'travertine', 'travertine', 'travertine')
    ring(s, ox + 0.3, oy + 0.3, ox - 0.5, oy - 0.5, 6.35, 6.75, 'travertine', 'travertine', 'travertine')
    # portico first-floor slab and parapet of the upper gallery
    ring(s, L.pout[0] + 0.2, L.pout[1] + 0.2, L.pin[0] - 0.2, L.pin[1] - 0.2, SLAB0, SLAB1, 'travertine', 'travertine', 'travertine')
    ring(s, L.pin[0] + 0.15, L.pin[1] + 0.15, L.pin[0] - 0.15, L.pin[1] - 0.15, SLAB1 - 0.05, 4.8, 'travertine', 'travertine', 'travertine')

    # colonnade: ten-sided Tuscan shafts below, slimmer shafts above, square capitals
    def column(x, y, r, z0, z1):
        pts = [(x + r * math.cos(2 * math.pi * k / 10 + 0.31), y + r * math.sin(2 * math.pi * k / 10 + 0.31)) for k in range(10)]
        s.prism(pts, z0, z1 - 0.05, 'travertine')
        s.box(x - r - 0.12, x + r + 0.12, y - r - 0.12, y + r + 0.12, z1 - 0.3, z1, 'travertine')
    pitch = P['col_pitch']
    px, py = L.pin
    nx = max(2, round(2 * px / pitch))
    ny = max(2, round(2 * py / pitch))
    cols = []
    for k in range(nx):
        x = -px + 2 * px * k / nx
        cols += [(x, -py), (-x, py)]
    for k in range(ny):
        y = -py + 2 * py * k / ny
        cols += [(px, y), (-px, -y)]
    for x, y in cols:
        column(x, y, 0.4, 0.1, SLAB0 + 0.05)
        column(x, y, 0.33, SLAB1 - 0.05, ROOF0 + 0.05)

    # cell doors on the court wall, one per 3 m bay, both storeys
    for z0, z1 in ((FLOOR - 0.05, 2.5), (SLAB1 - 0.05, 6.3)):
        for sgn in (1, -1):
            n = max(2, round(2 * L.pout[0] / 3.0))
            for k in range(n):
                x = -L.pout[0] + 2 * L.pout[0] * (k + 0.5) / n
                if sgn > 0 and any(abs(x - g[0]) < g[1] / 2 + 0.6 for g in (P['gate'], P['side_gate'])):
                    continue                                          # the passages of the gates come out here
                y0, y1 = sorted((sgn * (L.pout[1] + 0.1), sgn * (L.pout[1] - 0.15)))
                s.box(x - 0.6, x + 0.6, y0, y1, z0, z1, 'timber')
            n = max(2, round(2 * L.pout[1] / 3.0))
            for k in range(n):
                y = -L.pout[1] + 2 * L.pout[1] * (k + 0.5) / n
                if sgn < 0 and P.get('passage_y') and abs(y + P['passage_y']) < 3.2:
                    continue
                x0, x1 = sorted((sgn * (L.pout[0] + 0.1), sgn * (L.pout[0] - 0.15)))
                s.box(x0, x1, y - 0.6, y + 0.6, z0, z1, 'timber')

    # shops on the long outer sides (north and south): a door every 4 m, gate bays left clear
    gate = P['gate']
    n = max(4, round(2 * ox / 4.0))
    for k in range(n):
        x = -ox + 2 * ox * (k + 0.5) / n
        if abs(x - gate[0]) < gate[1] / 2 + 2.0 or abs(x - P['side_gate'][0]) < P['side_gate'][1] / 2 + 1.8:
            continue
        for sgn in (1, -1):
            y0, y1 = sorted((sgn * (oy + 0.1), sgn * (oy - 0.15)))
            s.box(x - 1.1, x + 1.1, y0, y1, 0.1, 2.8, 'timber')
    # main gate on the front (+Y) wall, and the narrow entrance beside it
    for gx, gw, gh in ((gate[0], gate[1], 5.2), (P['side_gate'][0], P['side_gate'][1], 3.6)):
        W.frame(s.box, 'x', gx, gw / 2 - 0.6, oy - 0.2, oy + 0.3, 0.05, GATE_H, gh, 'travertine', 'timber', (oy - 2.2, oy - 0.25), t=0.6)
    # passage from the Colosseum: a wide door on the west wall near the south end (Magnus only)
    if P.get('passage_y'):
        wy = -P['passage_y']
        W.frame(s.box, 'y', wy, 2.4, -ox - 0.3, -ox + 0.2, 0.05, GATE_H, 4.6, 'travertine', 'timber', (-ox + 0.25, -ox + 2.6), t=0.6)
    # steps up to a gate where the street lies lower than the court: P['low'] = steps at the narrow entrance and at the west door
    low = P.get('low', (0, 0))
    gx, gw = P['side_gate']
    for k in range(1, low[0] + 1):
        s.box(gx - gw / 2 - 0.02 * k, gx + gw / 2 + 0.02 * k, oy, oy + PLINTH + 0.36 * k, -1.5 - 0.02 * k, FLOOR - 0.29 * k, 'travertine')
    for k in range(1, low[1] + 1):
        s.box(-ox - PLINTH - 0.36 * k, -ox, -P['passage_y'] - 3.0 - 0.02 * k, -P['passage_y'] + 3.0 + 0.02 * k, -3.0 - 0.02 * k, FLOOR - 0.29 * k, 'travertine')
    # where the top row stands higher than the court, a stair over it on the axis at either side
    rise = tops[-1] - FLOOR
    if rise > 0.34:
        m = int(math.ceil(rise / 0.31))
        for sy in (-1, 1):
            for k in range(1, m):
                y0, y1 = sorted((sy * (L.cav[1] - 0.3 - 0.02 * k), sy * (L.cav[1] + 0.12 + 0.34 * (m - k))))
                s.box(-1.05 - 0.02 * k, 1.05 + 0.02 * k, y0, y1, FLOOR - 0.05 - 0.01 * k, FLOOR + rise * k / m, 'travertine')

    # triangular fountains in the four court corners
    fx, fy = L.pin
    t = P['fountain']
    for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        pts = [(sx * (fx - 1.0), sy * (fy - 1.0)), (sx * (fx - 1.0 - t[0]), sy * (fy - 1.0)), (sx * (fx - 1.0), sy * (fy - 1.0 - t[1]))]
        s.prism(pts, FLOOR - 0.05, FLOOR + 0.8, 'travertine')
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


def run(NAME, P, here):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    exp = bpy.data.collections.new('export')
    ref = bpy.data.collections.new('ref')
    sc.collection.children.link(exp)
    sc.collection.children.link(ref)
    l0 = make_object(NAME + '_L0', build(P, 0), exp)
    l1 = make_object(NAME + '_L1', build(P, 1), exp)
    l1.hide_viewport = True
    out = {}
    for ob in (l0, l1):
        ob.data.calc_loop_triangles()
        out[ob.name] = len(ob.data.loop_triangles)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(here, NAME + '.blend'))
    for o in bpy.data.objects:
        o.hide_set(False)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    kw = dict(filepath=os.path.join(here, NAME + '.glb'), export_format='GLB', use_active_collection=True,
              export_yup=True, export_apply=True, export_materials='EXPORT', export_texcoords=False,
              export_normals=False, export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
              export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=kw['filepath'], export_format='GLB', use_active_collection=True, export_yup=True)
    print('TRIS', out)
