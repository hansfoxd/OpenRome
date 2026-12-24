"""lm-0010 Templum Divi Iulii.

    blender --background --factory-startup --python models/lm-0010_templum_divi_iulii_build.py

Builds lm-0010_templum_divi_iulii_L0 and _L1 in collection `export`, saves the .blend and exports the
.glb next to this script. Origin: centre of the whole footprint (26.1 by 27.3 m) on the Forum ground
(Z = 0); the front, the Rostra platform and its niche face +Y; the temple stands at the -Y end.
Every shell is closed; overlapping shells never share a plane.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_cella as CE

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
NAME = 'lm-0010_templum_divi_iulii'
PALETTE = {'travertine': 0xddd2bc, 'marble': 0xeeeae0, 'bronze': 0x9a7a3c, 'bronze_gilt': 0xd4af4e,
           'tile': 0xb06a48, 'tufa': 0x9c8a68}

SKIRT = -3.0
# Temple podium (concrete core faced with travertine), at the rear (-Y) end
PX, PY0, PY1 = 9.0, -13.65, 4.94          # half-width and rear, front (18.0 x 18.6 m)
PTOP = 4.5
MOULD = 0.25
# Rostra platform in front, full width, with the semicircular niche for the altar
WX, WY0, WY1 = 13.05, 4.5, 13.65          # overall width 26.1, front at 13.65 (27.3 m overall depth)
WTOP = 3.5
NICHE_R = 3.2
# Short stair from the platform up to the podium
FS_X = 4.2
FS_STEPS = 5
# Lateral stairs beside the platform wings, rising toward the temple
LS_X0, LS_X1 = 12.95, 15.45
LS_STEPS, LS_TREAD, LS_YTOP = 12, 0.32, 6.0
# Pronaos: hexastyle, columns 1.2 m, 12.2 m high
COL_X = (1.8, 4.8, 7.8)                    # front row axes (centre gap 3.6, others 3.0)
COL_YF = 3.6
COL_YS = 0.6                               # one column each side behind the corner
COL_R = 0.6
COL_BASE, COL_SHAFT, COL_CAP = 0.6, 10.3, 1.3
CELLA_X, CELLA_Y0, CELLA_Y1 = 6.5, -12.9, -2.8
Z_ARCH = PTOP + COL_BASE + COL_SHAFT + COL_CAP    # 16.7
ARCH_H, FRIEZE_H, CORN_H = 0.8, 0.7, 0.8
Z_FR = Z_ARCH + ARCH_H
Z_CORN = Z_FR + FRIEZE_H
Z_EAVE = Z_CORN + CORN_H                  # 19.0
RISE = 2.6


def tidy(prof):
    """Drop repeated points and points on a straight run (they give zero-area triangles in the caps)."""
    pts = []
    for p in prof:
        if not pts or abs(pts[-1][0] - p[0]) > 1e-9 or abs(pts[-1][1] - p[1]) > 1e-9:
            pts.append(p)
    changed = True
    while changed and len(pts) > 3:
        changed = False
        for i in range(len(pts)):
            a, b, c = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
            if abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < 1e-9:
                del pts[i]
                changed = True
                break
    return pts


def column_caps(prof):
    """Cut a profile into vertical strips between its distinct y values, so that a staircase cap has no
    run of collinear nosing points for the triangulator to turn into zero-area slivers. A convex profile
    with no steps (a wedge or a box) is returned whole."""
    n = len(prof)
    ys = sorted(set(round(p[0], 6) for p in prof))
    zb = min(p[1] for p in prof)
    tops = []
    for ya, yb in zip(ys, ys[1:]):
        m = (ya + yb) / 2
        best = None
        for i in range(n):
            (y0, z0), (y1, z1) = prof[i], prof[(i + 1) % n]
            if abs(y1 - y0) < 1e-9 or not (min(y0, y1) < m < max(y0, y1)):
                continue
            z = z0 + (z1 - z0) * (m - y0) / (y1 - y0)
            best = z if best is None else max(best, z)
        tops.append(best)
    steps = sum(1 for a, b in zip(tops, tops[1:]) if abs(a - b) > 1e-6)
    if steps <= 2:
        return [prof]
    # each strip also carries the point where its right neighbour's top meets its right edge, so the
    # strips share every vertex (no T-junctions), and is cut into triangles by hand
    caps = []
    for k, ((ya, yb), zt) in enumerate(zip(zip(ys, ys[1:]), tops)):
        right = [(yb, zb)]
        if k + 1 < len(tops):
            zn = tops[k + 1]
            if zn < zt - 1e-6:
                right.append((yb, zn))
            elif zn > zt + 1e-6:
                right = None
        right = right or [(yb, zb)]
        left = []
        if k > 0 and tops[k - 1] < zt - 1e-6:
            left = [(ya, tops[k - 1])]
        ring = [(ya, zb)] + right + [(yb, zt), (ya, zt)] + left
        ring = list(dict.fromkeys(ring))
        for i in range(1, len(ring) - 1):
            caps.append([ring[0], ring[i], ring[i + 1]])
    return caps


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

    def cyl(s, cx, cy, r, z0, z1, mat, n=10):
        pts = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            mid = ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0)
            s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], mid, mat)
        s.add([(p[0], p[1], z1) for p in pts], (0, 0, 1), mat)
        s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)

    def prism_x(s, prof, x0, x1, mat):
        """Profile in (y, z), counter-clockwise seen from +X, extruded along X from x0 to x1."""
        prof = tidy(prof)
        n = len(prof)
        caps = column_caps(prof)
        cuts = sorted(set(round(p[0], 6) for p in prof)) if len(caps) > 1 else []
        zmin = min(p[1] for p in prof)
        for i in range(n):
            (ya, za), (yb, zb) = prof[i], prof[(i + 1) % n]
            if za == zb == zmin and cuts:           # the underside is cut where the end strips are
                inner = [c for c in cuts if min(ya, yb) < c < max(ya, yb)]
                ends = sorted([ya] + inner + [yb], reverse=ya > yb)
            else:
                ends = [ya, yb]
            for u, v in zip(ends, ends[1:]):
                zu, zv = (za, zb) if len(ends) == 2 else (za, zb)
                s.add([(x0, u, zu), (x1, u, zu), (x1, v, zv), (x0, v, zv)], (0, zb - za, -(yb - ya)), mat)
        for cap in caps:
            s.add([(x1, y, z) for y, z in cap], (1, 0, 0), mat)
            s.add([(x0, y, z) for y, z in cap], (-1, 0, 0), mat)

    def prism_y(s, prof, y0, y1, mats, mat_end):
        """Profile in (x, z), counter-clockwise seen from -Y, extruded along Y. Convex profiles only."""
        n = len(prof)
        for i in range(n):
            (xa, za), (xb, zb) = prof[i], prof[(i + 1) % n]
            s.add([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], (zb - za, 0, -(xb - xa)), mats[i])
        s.add([(x, y1, z) for x, z in prof], (0, 1, 0), mat_end)
        s.add([(x, y0, z) for x, z in prof], (0, -1, 0), mat_end)

    def outline(s, pts, z0, z1, mat, top=True, bottom=True):
        """Prism over a (possibly concave) counter-clockwise outline in plan; caps are single n-gons."""
        n = len(pts)
        for i in range(n):
            (xa, ya), (xb, yb) = pts[i], pts[(i + 1) % n]
            s.add([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], (yb - ya, -(xb - xa), 0), mat)
        if top: s.add([(x, y, z1) for x, y in pts], (0, 0, 1), mat)
        if bottom: s.add([(x, y, z0) for x, y in pts], (0, 0, -1), mat)

    def tee(s, pw, pf, cw, ry, y_mid, z0, z1, mat):
        """Prism over a T outline: pronaos rectangle (half-width pw, front pf) joined at y_mid to the
        cella rectangle (half-width cw, rear ry). Caps are cut into quads that share their edges."""
        out = [(-pw, pf), (-cw, pf), (cw, pf), (pw, pf), (pw, y_mid), (cw, y_mid), (cw, ry), (-cw, ry), (-cw, y_mid), (-pw, y_mid)]
        quads = [[(-pw, y_mid), (-cw, y_mid), (-cw, pf), (-pw, pf)],
                 [(-cw, y_mid), (cw, y_mid), (cw, pf), (-cw, pf)],
                 [(cw, y_mid), (pw, y_mid), (pw, pf), (cw, pf)],
                 [(-cw, ry), (cw, ry), (cw, y_mid), (-cw, y_mid)]]
        for i in range(len(out)):
            (xa, ya), (xb, yb) = out[i], out[(i + 1) % len(out)]
            s.add([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], (-(yb - ya), (xb - xa), 0), mat)
        for q in quads:
            s.add([(x, y, z1) for x, y in q], (0, 0, 1), mat)
            s.add([(x, y, z0) for x, y in q], (0, 0, -1), mat)


def stair_profile(y_top, steps, tread, ztop, sign, zbase, low=2, landing=1.4):
    """Profile (y, z), counter-clockwise seen from +X, of a stair whose top tread (height ztop) starts at
    y_top and which descends toward +Y (sign = 1) for `steps` treads to the ground, then `low` more under it, where the
    Forum lies lower. The top runs back `landing` as a place to turn on to the platform; that end and the underside at
    zbase are inside the mass it leans on."""
    riser = ztop / steps
    y_foot = y_top + (steps + low) * tread
    pts = [(y_top - landing, zbase), (y_foot, zbase)]
    for i in range(steps + low - 1, -1, -1):
        z = ztop - i * riser
        pts.append((y_top + (i + 1) * tread, z))
        pts.append((y_top + i * tread, z))
    pts.append((y_top - landing, ztop))
    out = []
    for p in pts:
        if out and abs(out[-1][0] - p[0]) < 1e-9 and abs(out[-1][1] - p[1]) < 1e-9:
            continue
        out.append(p)
    return out


def platform_outline():
    r = NICHE_R
    pts = [(-WX, WY0), (WX, WY0), (WX, WY1), (r, WY1)]
    for i in range(1, 8):                     # half circle in 8 segments, dipping into the platform
        t = math.pi * i / 8
        pts.append((r * math.cos(t), WY1 - r * math.sin(t)))
    pts += [(-r, WY1), (-WX, WY1)]
    return pts


def podium(s):
    s.box(-PX, PX, PY0, PY1, SKIRT, PTOP - 0.3, 'travertine')
    s.box(-PX - MOULD, PX + MOULD, PY0 - MOULD, PY1 + MOULD, 0.0, 0.5, 'marble')
    s.box(-PX - MOULD, PX + MOULD, PY0 - MOULD, PY1 + MOULD, PTOP - 0.55, PTOP, 'marble')


def platform(s):
    pts = platform_outline()
    s.outline(pts, SKIRT + 1.0, WTOP, 'travertine')
    # the ship beaks: bronze blocks along the front of each wing, and a band under the coping
    for sx in (-1, 1):
        for k in range(8):
            x = sx * (3.9 + 1.1 * k + 0.3) if k < 8 else 0
            if abs(x) > WX - 0.4:
                continue
            s.box(x - 0.25, x + 0.25, WY1, WY1 + 0.3, 1.9, 2.4, 'bronze')


def niche_altar(s):
    s.cyl(0.0, WY1 - 1.7, 1.2, 0.0, 0.3, 'marble', 16)        # base
    s.cyl(0.0, WY1 - 1.7, 0.9, 0.25, 1.15, 'marble', 16)      # altar block
    s.cyl(0.0, WY1 - 1.7, 1.05, 1.1, 1.35, 'marble', 16)      # slab on top


def stairs(s):
    # platform to podium, centre
    riser = (PTOP - 0.05 - WTOP) / FS_STEPS
    y0, tr = PY1 + MOULD - 0.2, 0.4
    y_foot = y0 + (FS_STEPS - 1) * tr + 0.8
    cleaned = [(y0, WTOP - 0.5), (y_foot, WTOP - 0.5), (y_foot, WTOP + riser)]
    for i in range(1, FS_STEPS):
        cleaned += [(y_foot - i * tr, WTOP + i * riser), (y_foot - i * tr, WTOP + (i + 1) * riser)]
    cleaned += [(y0, PTOP - 0.05)]
    s.prism_x(cleaned, -FS_X, FS_X, 'marble')
    # lateral stairs, one each side, rising toward the rear
    prof = stair_profile(LS_YTOP, LS_STEPS, LS_TREAD, WTOP - 0.05, 1, SKIRT + 1.0)
    s.prism_x(prof, LS_X0, LS_X1, 'marble')
    s.prism_x(prof, -LS_X1, -LS_X0, 'marble')


def column(s, cx, cy):
    s.box(cx - 0.8, cx + 0.8, cy - 0.8, cy + 0.8, PTOP - 0.05, PTOP + 0.3, 'marble')
    s.cyl(cx, cy, 0.8, PTOP + 0.25, PTOP + COL_BASE, 'marble')
    z1 = PTOP + COL_BASE + COL_SHAFT
    s.cyl(cx, cy, COL_R, PTOP + COL_BASE - 0.05, z1 + 0.05, 'marble')
    s.cyl(cx, cy, 0.7, z1, z1 + 1.0, 'marble')
    s.box(cx - 0.85, cx + 0.85, cy - 0.85, cy + 0.85, z1 + 0.95, Z_ARCH, 'marble')


def column_positions():
    pos = []
    for sx in (-1, 1):
        for x in COL_X:
            pos.append((sx * x, COL_YF))
        pos.append((sx * COL_X[-1], COL_YS))
    return pos


def entablature(s):
    pw, cw, pf, ry, ym = 8.7, CELLA_X + 0.15, COL_YF + 1.0, CELLA_Y0 - 0.3, CELLA_Y1 - 0.6
    s.tee(pw, pf, cw, ry, ym, Z_ARCH - 0.05, Z_FR, 'marble')
    s.tee(pw - 0.1, pf - 0.1, cw - 0.1, ry + 0.1, ym, Z_FR - 0.05, Z_CORN, 'marble')
    o = 0.6
    s.tee(pw + o, pf + o, cw + o, ry - o, ym, Z_CORN - 0.05, Z_EAVE, 'marble')


def roof(s, rake=True):
    ex = 9.1
    y0, y1 = CELLA_Y0 - 0.3 - 0.5, COL_YF + 1.0 + 0.55
    prof = [(-ex, Z_EAVE - 0.05), (ex, Z_EAVE - 0.05), (0.0, Z_EAVE - 0.05 + RISE + 0.1)]
    s.prism_y(prof, y0, y1, ['tile', 'tile', 'tile'], 'marble')
    if rake:
        z = Z_EAVE - 0.1
        for sx in (-1, 1):
            a = sx * 0.05
            q = [(sx * ex, z), (a, z + RISE + 0.1), (a, z + RISE + 0.7), (sx * ex, z + 0.6)]
            if sx > 0:
                q.reverse()
            s.prism_y(q, y1 - 0.05, y1 + 0.35, ['marble'] * 4, 'marble')


def acroteria(s):
    zr = Z_EAVE - 0.05 + RISE + 0.1
    y = COL_YF + 0.5
    s.box(-1.0, 1.0, y - 0.8, y + 0.8, zr - 0.1, zr + 0.7, 'marble')
    s.box(-0.7, 0.7, y - 0.5, y + 0.5, zr + 0.65, zr + 1.8, 'bronze_gilt')      # the star of the comet
    for sx in (-1, 1):
        s.box(sx * 8.7 - 0.5, sx * 8.7 + 0.5, y - 0.5, y + 0.5, Z_EAVE - 0.1, Z_EAVE + 0.4, 'marble')
        s.box(sx * 8.7 - 0.35, sx * 8.7 + 0.35, y - 0.35, y + 0.35, Z_EAVE + 0.35, Z_EAVE + 1.8, 'bronze_gilt')


def cella(s):
    """A room with its bronze doors open (est): the statue of the deified Caesar stands at the back (coins)."""
    CE.room(s, CELLA_X, CELLA_Y0, CELLA_Y1, PTOP, Z_ARCH + 0.05, (3.2, 6.2), t=0.9, ceiling='tufa', image=None)
    y = CELLA_Y0 + 2.4
    CE.box(s, -1.1, 1.1, y - 1.0, y + 1.0, PTOP, PTOP + 1.4, 'marble')
    CE.figure(s, 0.0, y, PTOP + 1.38, 4.0, 'marble')
    CE.drum(s, 0.0, y + 0.04, 0.05, 0.3, PTOP + 5.35, PTOP + 5.75, 'bronze_gilt', 8)       # the star over his head


def build_L0():
    s = Sink()
    podium(s)
    platform(s)
    niche_altar(s)
    stairs(s)
    cella(s)
    for cx, cy in column_positions():
        column(s, cx, cy)
    entablature(s)
    roof(s)
    acroteria(s)
    return s


def build_L1():
    s = Sink()
    s.box(-PX - MOULD, PX + MOULD, PY0 - MOULD, PY1 + MOULD, SKIRT, PTOP, 'travertine')
    s.outline(platform_outline(), SKIRT + 1.0, WTOP, 'travertine')
    prof = stair_profile(LS_YTOP, LS_STEPS, LS_TREAD, WTOP - 0.05, 1, SKIRT + 1.0)
    prof = [prof[0], prof[1], prof[2], prof[-2], prof[-1]]
    s.prism_x(prof, LS_X0, LS_X1, 'marble')
    s.prism_x(prof, -LS_X1, -LS_X0, 'marble')
    s.box(-CELLA_X, CELLA_X, CELLA_Y0, CELLA_Y1, PTOP - 0.05, Z_ARCH + 0.05, 'marble')
    for x in COL_X:
        for sx in (-1, 1):
            s.box(sx * x - 0.65, sx * x + 0.65, COL_YF - 0.65, COL_YF + 0.65, PTOP - 0.05, Z_ARCH, 'marble')
    s.tee(9.3, COL_YF + 1.6, CELLA_X + 0.75, CELLA_Y0 - 0.9, CELLA_Y1 - 0.6, Z_ARCH - 0.05, Z_EAVE, 'marble')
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
