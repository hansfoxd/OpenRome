"""Trajan's Market, Mercatus Traiani (lm-0089).

    blender --background --factory-startup --python models/lm-0089_mercatus_traiani_build.py

Frame as in the other Forum builds: +Y front (towards the forum), +X right of the front (north-west), Z up, ground Z = 0, 1 unit = 1 m,
origin at the centre of the footprint. Everything below is drawn in CIRCLE coordinates: the centre of the forum's north-east exedra,
round which the hemicycle turns, is (0, 0) and lies CIRCLE_Y in front of the origin.

From the forum up the slope: the Great Hemicycle (eleven shops, a corridor with arched windows, a terrace), a hall at each of its ends,
then the Via Biberatica on a platform 11 m above the forum street, and behind that the Great Hall and the Central Body. The arrangement
follows the standing remains (sources in the research file); the only measured sizes are the hall's 32 by 8 m, all others are estimates.
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import kit_common
import lm_common as C
import lm_campus_common as K
import lm_central_batch3_build as B3
import lm_ways as W
from lm_common import Sink, ARCH

kit_common.PALETTE.update({'shadow': 0x2b2420, 'cocciopesto': 0xb98f78})

NAME = 'lm-0089_mercatus_traiani'
CIRCLE_Y = 37.5                    # the circle's centre in the model frame
SIDES, FACES = 28, range(15, 26)   # eleven faces, 6.7 m each at the inner radius: one for each of the eleven shops
RI, RT, RO = 30.0, 33.0, 39.0      # hemicycle: front wall, back of the terrace, back wall on the Via Biberatica
STREET = 11.0                      # the Via Biberatica over the forum street
BASE = -0.6                        # walls start this far under the ground
XW, XE, YB = -48.0, 48.0, -76.5    # sides and back of the platform (the levelled pad is 49 by 39)


# ---------------------------------------------------------------- plan helpers
def ccw(pts):
    a = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
    return list(pts) if a > 0 else list(pts)[::-1]


def offset(pts, d):
    """The convex polygon `pts` with every side moved out by d (in if negative), corners mitred."""
    pts = ccw(pts)
    n, lines = len(pts), []
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        l = math.hypot(bx - ax, by - ay)
        nx, ny = (by - ay) / l, -(bx - ax) / l
        lines.append((nx, ny, nx * ax + ny * ay + d))
    out = []
    for i in range(n):
        (a, b, c), (e, f, g) = lines[i - 1], lines[i]
        det = a * f - b * e
        out.append(((c * f - b * g) / det, (a * g - c * e) / det))
    return out


def slab(s, pts, z0, z1, side, top=None, bottom=True):
    """A closed upright prism over the polygon `pts` (it may be concave)."""
    pts = ccw(pts)
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        s.poly([(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], (by - ay, ax - bx, 0), side)
    s.poly([(x, y, z1) for x, y in pts], (0, 0, 1), top or side)
    if bottom:
        s.poly([(x, y, z0) for x, y in pts], (0, 0, -1), side)


def parapet(s, pts, z0, z1, t=0.45):
    """A low wall along the edge of a flat roof, coped in travertine."""
    def hoop(o, i, za, zb, side, cap):
        n = len(o)
        for k in range(n):
            a, b, c, d = o[k], o[(k + 1) % n], i[(k + 1) % n], i[k]
            look = (b[1] - a[1], a[0] - b[0], 0)
            s.poly([(*a, za), (*b, za), (*b, zb), (*a, zb)], look, side)
            s.poly([(*d, za), (*c, za), (*c, zb), (*d, zb)], (-look[0], -look[1], 0), side)
            s.poly([(*a, zb), (*b, zb), (*c, zb), (*d, zb)], (0, 0, 1), cap)
            s.poly([(*a, za), (*b, za), (*c, za), (*d, za)], (0, 0, -1), side)
    hoop(offset(pts, 0.05), offset(pts, -t), z0 - 0.1, z1, 'brick', 'brick')
    hoop(offset(pts, 0.17), offset(pts, -t - 0.12), z1 - 0.05, z1 + 0.13, 'travertine', 'travertine')


def hip(s, pts, z, rise, over=0.7):
    """A hipped tile roof over a four-sided plan: the ridge runs between the two shorter sides, eaves `over` outside the walls."""
    e = offset(pts, over)
    if math.dist(e[0], e[1]) + math.dist(e[2], e[3]) < math.dist(e[1], e[2]) + math.dist(e[3], e[0]):
        e = e[1:] + e[:1]
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    m1, m2 = mid(e[1], e[2]), mid(e[3], e[0])
    L = math.dist(m1, m2)

    def ridge(m, to, a, b):
        k = min(0.46, math.dist(a, b) / 2 / L)
        return (m[0] + (to[0] - m[0]) * k, m[1] + (to[1] - m[1]) * k, z + 0.22 + rise)
    r1, r2 = ridge(m1, m2, e[1], e[2]), ridge(m2, m1, e[3], e[0])
    up = lambda p: (p[0], p[1], z + 0.22)
    p = [up(q) for q in e]
    for t in ((p[0], p[1], r1), (p[0], r1, r2), (p[1], p[2], r1), (p[2], p[3], r2), (p[2], r2, r1), (p[3], p[0], r2)):
        s.poly(list(t), (0, 0, 1), 'tile')
    for a, b in zip(e, e[1:] + e[:1]):
        s.poly([(*a, z), (*b, z), up(b), up(a)], (b[1] - a[1], a[0] - b[0], 0), 'tile')
    s.poly([(x, y, z) for x, y in e], (0, 0, -1), 'tile')


# ---------------------------------------------------------------- openings
def opening(f, u, z, w, h, kind, near):
    """One opening on a wall face, in the frame f (x along the wall, y out of it): the dark rectangle that the game draws a room in
    (the design), and round it, standing proud, what makes it a window or a shop. Far off only the rectangle is left."""
    a, b, y = u - w / 2, u + w / 2, 0.06
    f.poly([(a, y, z), (b, y, z), (b, y, z + h), (a, y, z + h)], (0, 1, 0), 'shadow')
    if not near:
        return
    bx = lambda x0, x1, d, z0, z1, m: f.box(x0, x1, -0.05, d, z0, z1, m, faces='xXYZz')
    if kind == 'shop':                                                             # a travertine frame, and the window of the loft over it
        bx(a - 0.3, a, 0.24, z, z + h, 'travertine')
        bx(b, b + 0.3, 0.24, z, z + h, 'travertine')
        bx(a - 0.36, b + 0.36, 0.3, z + h, z + h + 0.34, 'travertine')
        bx(a - 0.3, b + 0.3, 0.34, z - 0.12, z + 0.05, 'travertine')
        opening(f, u, z + h + 0.62, 0.95, 0.7, 'small', near)
    elif kind == 'small':
        bx(a - 0.14, b + 0.14, 0.2, z - 0.14, z, 'travertine')
        bx(a - 0.14, b + 0.14, 0.16, z + h, z + h + 0.18, 'brick')
    elif kind == 'win':
        bx(a - 0.22, a, 0.17, z, z + h, 'brick')
        bx(b, b + 0.22, 0.17, z, z + h, 'brick')
        bx(a - 0.3, b + 0.3, 0.3, z - 0.18, z, 'travertine')
        bx(a - 0.28, b + 0.28, 0.21, z + h, z + h + 0.3, 'brick')
    else:                                                                          # a round head: a plate of brick cut to the arch
        r, W2, d = w / 2, w / 2 + 0.34, 0.22
        zs, zt = z + h - r, z + h + 0.3
        arc = [(u - r * math.cos(math.pi * i / ARCH), zs + r * math.sin(math.pi * i / ARCH)) for i in range(ARCH + 1)]
        f.poly([(u - W2, d, zs)] + [(x, d, q) for x, q in arc] + [(u + W2, d, zs), (u + W2, d, zt), (u - W2, d, zt)], (0, 1, 0), 'brick')
        for (xa, za), (xb, zb) in zip(arc, arc[1:]):
            f.poly([(xa, 0, za), (xb, 0, zb), (xb, d, zb), (xa, d, za)], (u - (xa + xb) / 2, 0, zs - (za + zb) / 2 - 0.01), 'brick')
        f.poly([(u - W2, 0, zt), (u + W2, 0, zt), (u + W2, d, zt), (u - W2, d, zt)], (0, 0, 1), 'brick')
        for sg in (-1, 1):
            f.poly([(u + sg * W2, 0, zs), (u + sg * W2, d, zs), (u + sg * W2, d, zt), (u + sg * W2, 0, zt)], (sg, 0, 0), 'brick')
            p, q = sorted((u + sg * r, u + sg * W2))
            bx(p, q, d, z, zs, 'brick')                                            # the pilasters beside it, with base and capital
            bx(p - 0.05, q + 0.05, d + 0.08, zs - 0.16, zs + 0.06, 'travertine')
        bx(u - W2 - 0.08, u + W2 + 0.08, d + 0.1, z - 0.22, z, 'travertine')


def pediment(f, u, z, half, k):
    """The gable over a window of the hemicycle: triangular and segmental by turns (after the standing front; est in detail)."""
    d = 0.42
    top = [(-half, 0.0), (half, 0.0), (half, 0.16)] + ([(0.0, 0.85)] if k % 2 else [(half * math.cos(a), 0.16 + 0.62 * math.sin(a)) for a in (math.pi / 5, 2 * math.pi / 5, 3 * math.pi / 5, 4 * math.pi / 5)]) + [(-half, 0.16)]
    pts = [(u + x, z + q) for x, q in top]
    f.poly([(x, d, q) for x, q in pts], (0, 1, 0), 'brick')
    for (xa, za), (xb, zb) in zip(pts, pts[1:] + pts[:1]):
        f.poly([(xa, 0, za), (xb, 0, zb), (xb, d, zb), (xa, d, za)], (zb - za, 0, xa - xb), 'travertine')


def facade(s, a, b, rows, near, ends=0.9):
    """Openings along the wall from a to b, which has the building on its left hand (counter-clockwise plans).
    rows: [(sill height, kind, width, height, spacing[, from, to])], from and to as shares of the wall's length."""
    L = math.dist(a, b)
    t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    f = K.Xf(s, p=a, ex=t, ey=(t[1], -t[0]))
    for z, kind, w, h, step, *part in rows:
        u0, u1 = (part[0] * L, part[1] * L) if part else (0.0, L)
        u0, u1 = max(u0, ends), min(u1, L - ends)
        n = int((u1 - u0 - w) / step) + 1 if u1 - u0 >= w else 0
        for i in range(n):
            opening(f, (u0 + u1) / 2 + (i - (n - 1) / 2) * step, z, w, h, kind, near)


def body(s, pts, z0, z1, near, walls, courses=(), roof=None, rise=2.4):
    """A building over a convex plan: brick walls, `walls` {(from point, to point): rows}, string courses, and a hipped roof ('hip')
    or a terrace with a parapet ('flat')."""
    pts = ccw(pts)
    slab(s, pts, z0, z1, 'brick', 'cocciopesto')
    for (a, b), rows in walls.items():
        i = pts.index(a)
        if pts[(i + 1) % len(pts)] != b:
            a, b = b, a
        facade(s, a, b, rows, near)
    if near:
        for z in courses:
            slab(s, offset(pts, 0.14), z - 0.14, z + 0.14, 'brick')
    if roof == 'hip':
        if near:
            slab(s, offset(pts, 0.32), z1 - 0.45, z1 - 0.05, 'travertine')
        hip(s, pts, z1 - 0.06, rise)
    elif roof == 'flat':
        parapet(s, pts, z1, z1 + 0.95)


# ---------------------------------------------------------------- the hemicycle
def at(r, k):
    a = 2 * math.pi * (k + 0.5) / SIDES
    return (r * math.cos(a), r * math.sin(a))


def hemicycle(s, near):
    for i in FACES:
        e = (i == FACES[0], i == FACES[-1])
        a0, a1 = 2 * math.pi * (i + 0.5) / SIDES, 2 * math.pi * (i + 1.5) / SIDES
        am = (a0 + a1) / 2
        face = lambda r, sg: K.Xf(s, p=(r * math.cos(am) * math.cos((a1 - a0) / 2), r * math.sin(am) * math.cos((a1 - a0) / 2)),
                                  ex=(-math.sin(am), math.cos(am)), ey=(sg * math.cos(am), sg * math.sin(am)))
        front, back = face(RI, -1), face(RO, 1)
        seg = lambda r0, r1, z0, z1, m, on=e: B3.ring_seg(s, r0, r1, z0, z1, m, SIDES, i, ends=on)
        if not near:
            seg(RI, RO, BASE, STREET, 'brick')
        else:                                                                      # the shop, a shallow open room (4.4 m)
            W.segment(s, at(RO, i), at(RO, i + 1), at(RI, i + 1), at(RI, i), -0.2, STREET, [((front.p[0], front.p[1]), 1.5, 3.7, 4.4)], 'brick', inside='travertine', mt='cocciopesto', mb='brick')
            for k, on, sg in ((i, e[0], 1), (i + 1, e[1], -1)):
                if on:
                    (p, q), (u, v) = at(RI, k), at(RO, k)
                    a = 2 * math.pi * (k + 0.5) / SIDES
                    s.poly([(p, q, -0.2), (u, v, -0.2), (u, v, STREET), (p, q, STREET)], (sg * math.sin(a), -sg * math.cos(a), 0), 'brick')
            for sx in (-1, 1):
                p, q = sorted((sx * 1.48, sx * 1.8))
                front.box(p, q, -0.2, 0.14, -0.1, 3.72, 'travertine')
            front.box(-1.9, 1.9, -0.22, 0.18, 3.68, 4.05, 'travertine')
            opening(front, 0.0, 4.35, 0.95, 0.65, 'small', near)
            front.box(-1.47, 0.2, -0.95, -0.35, -0.1, 0.95, 'travertine')          # the counter, a way in beside it
            for z in (1.0, 1.85):
                front.box(-1.45, 1.45, -4.38, -3.9, z, z + 0.08, 'travertine')      # shelves, with jars
            for k in range(4):
                front.box(-1.12 + 0.63 * k, -0.84 + 0.63 * k, -4.26, -3.98, 1.07, 1.5, 'brick', faces='xXyYZ')
            seg(RI - 0.18, RI + 0.5, 5.35, 5.75, 'travertine')                     # string course under the windows
            seg(RI - 0.3, RI + 0.5, 10.45, 10.8, 'travertine')                     # cornice
        for k, d in enumerate((-1.66, 1.66)):                                      # the corridor's arched windows
            opening(front, d, 6.3, 1.5, 2.75, 'arch', near)
            if near:
                pediment(front, d, 9.37, 1.0, i * 2 + k)
        seg(RI, RI + 0.45, STREET - 0.1, STREET + 0.95, 'brick')                    # parapet of the terrace
        seg(RI - 0.1, RI + 0.55, STREET + 0.9, STREET + 1.08, 'travertine')
        seg(RT, RO, STREET - 0.1, 15.0, 'brick')                                   # the third storey, open to the Via Biberatica behind
        terrace = face(RT, -1)
        opening(terrace, 0.0, STREET + 0.05, 1.15, 2.2, 'win', near)
        for d in (-2.3, 2.3) if near else ():
            opening(terrace, d, 12.3, 0.9, 1.1, 'small', near)
        for d in (-2.15, 2.15):
            opening(back, d, STREET + 0.15, 2.3, 2.6, 'shop', False) if not near else shop_low(back, d)
        P = lambda r, k, z: (*at(r, k), z)                                         # a low double-pitched roof of tiles
        for r, rr, sg in ((RT - 0.5, 36.0, -1), (RO + 0.5, 36.0, 1)):
            s.poly([P(r, i, 15.2), P(r, i + 1, 15.2), P(rr, i + 1, 16.7), P(rr, i, 16.7)], (sg * math.cos(am), sg * math.sin(am), 2), 'tile')
            s.poly([P(r, i, 14.95), P(r, i + 1, 14.95), P(r, i + 1, 15.2), P(r, i, 15.2)], (sg * math.cos(am), sg * math.sin(am), 0), 'tile')
        s.poly([P(RT - 0.5, i, 14.95), P(RT - 0.5, i + 1, 14.95), P(RO + 0.5, i + 1, 14.95), P(RO + 0.5, i, 14.95)], (0, 0, -1), 'tile')
        for k, on, sg in ((i, e[0], 1), (i + 1, e[1], -1)):
            if on:
                a = 2 * math.pi * (k + 0.5) / SIDES
                s.poly([P(RT - 0.5, k, 14.95), P(RO + 0.5, k, 14.95), P(RO + 0.5, k, 15.2), P(36.0, k, 16.7), P(RT - 0.5, k, 15.2)], (sg * math.sin(a), -sg * math.cos(a), 0), 'brick')


def shop_low(f, u):
    """A shop on the Via Biberatica with its loft window close over the lintel."""
    z, w, h = STREET + 0.15, 2.3, 2.35
    a, b = u - w / 2, u + w / 2
    f.poly([(a, 0.06, z), (b, 0.06, z), (b, 0.06, z + h), (a, 0.06, z + h)], (0, 1, 0), 'shadow')
    bx = lambda x0, x1, d, z0, z1: f.box(x0, x1, -0.05, d, z0, z1, 'travertine', faces='xXYZz')
    bx(a - 0.28, a, 0.24, z, z + h)
    bx(b, b + 0.28, 0.24, z, z + h)
    bx(a - 0.34, b + 0.34, 0.3, z + h, z + h + 0.3)
    opening(f, u, z + h + 0.5, 0.95, 0.55, 'small', True)


# ---------------------------------------------------------------- behind it
SHOPS = (STREET + 0.15, 'shop', 2.4, 2.5, 3.9)


def end_halls(s, near):
    """A hall under a half-dome at each end of the hemicycle: the northern one with two rows of windows and a door in the middle, the
    southern with one row of three large windows; over both fronts an arch of brick like a round pediment."""
    for x0, x1, north in ((31.0, 41.5, True), (-46.5, -32.5, False)):
        pts = [(x0, -22.0), (x1, -22.0), (x1, -5.5), (x0, -5.5)]
        front, side = ((x1, -5.5), (x0, -5.5)), ((x1, -22.0), (x1, -5.5)) if north else ((x0, -5.5), (x0, -22.0))
        rows = [(5.6, 'arch', 1.7, 3.2, 3.0), (0.9, 'arch', 1.5, 3.4, 6.4)] if north else [(3.4, 'arch', 2.6, 5.4, 4.2)]
        body(s, pts, BASE, 11.6, near, {front: rows, side: [(6.2, 'arch', 1.6, 3.0, 4.6)]}, (), 'hip', 3.0)
        f = K.Xf(s, p=((x0 + x1) / 2, -5.5), ex=(1, 0), ey=(0, 1))
        if north:
            opening(f, 0.0, 0.1, 2.2, 3.5, 'win', near)
        if near:                                                                   # the arch over the front
            h, n = (x1 - x0) / 2 - 0.4, 10
            o = [(-h * math.cos(math.pi * i / n), 9.2 + 1.9 * math.sin(math.pi * i / n)) for i in range(n + 1)]
            for (xa, za), (xb, zb) in zip(o, o[1:]):
                q = [(xa, za), (xb, zb), (xb, zb + 0.42), (xa, za + 0.42)]
                f.poly([(x, 0.34, z) for x, z in q], (0, 1, 0), 'brick')
                f.poly([(xa, 0, za + 0.42), (xb, 0, zb + 0.42), (xb, 0.34, zb + 0.42), (xa, 0.34, za + 0.42)], (za - zb, 0, xb - xa), 'travertine')
                f.poly([(xa, 0, za), (xb, 0, zb), (xb, 0.34, zb), (xa, 0.34, za)], (zb - za, 0, xa - xb), 'brick')


def south_blocks(s, near):
    """The rooms between the hemicycle's southern half and the Via Biberatica."""
    a, b, c, d = (-33.2, -20.0), (-20.5, -32.5), (-17.0, -43.5), (-33.0, -50.0)
    up = [(16.0, 'win', 1.2, 1.7, 3.4)]
    body(s, [a, b, c, d], BASE, 18.9, near, {(c, b): [SHOPS] + up, (d, c): [SHOPS] + up}, (15.5,), 'hip', 2.6)
    a, b, c, d = (-47.0, -22.0), (-33.2, -20.0), (-33.0, -50.0), (-47.0, -67.0)
    body(s, [a, b, c, d], BASE, 15.9, near, {(d, c): [SHOPS],
         (a, d): [(12.2, 'win', 1.2, 1.7, 3.6), (7.9, 'win', 1.2, 1.7, 3.6, 0, 0.8), (0.2, 'shop', 2.4, 2.7, 4.4, 0, 0.41)]}, (6.6, 11.0), 'hip', 2.6)


def small_hemicycle(s, near):
    """The Small Hemicycle north of the great one: rooms round a half-round hall, on three levels, and the stair from the forum street."""
    p = [(33.0, -20.5), (21.0, -32.5), (16.5, -42.0), (18.0, -50.0), (41.5, -50.0), (41.5, -22.0)]
    body(s, p, BASE, 15.6, near, {(p[2], p[1]): [SHOPS], (p[3], p[2]): [SHOPS], (p[4], p[3]): [SHOPS],
         (p[5], p[4]): [(12.3, 'win', 1.2, 1.7, 3.6), (7.2, 'win', 1.2, 1.7, 3.6, 0, 0.55), (0.2, 'shop', 2.4, 2.7, 4.4, 0, 0.4)]}, (11.0,), 'flat')
    cx, cy, r, n, z0, z1 = 30.0, -35.0, 9.0, 12, 15.5, 19.6
    A = lambda rr, k: (cx + rr * math.cos(math.pi + math.pi * k / n), cy + rr * math.sin(math.pi + math.pi * k / n))
    slab(s, [A(r, k) for k in range(n + 1)], z0, z1, 'brick')
    e = [A(r + 0.5, k) for k in range(n + 1)]
    e[0], e[-1] = (e[0][0], cy + 0.5), (e[-1][0], cy + 0.5)
    for k in range(n):                                                             # its half-dome, tiled in two pitches
        m = A(1.0, k + 0.5)
        look = (m[0] - cx, m[1] - cy, 1.5)
        i0, i1 = A(r * 0.55, k), A(r * 0.55, k + 1)
        s.poly([(*e[k], z1 + 0.2), (*e[k + 1], z1 + 0.2), (*i1, z1 + 2.4), (*i0, z1 + 2.4)], look, 'tile')
        s.poly([(*i0, z1 + 2.4), (*i1, z1 + 2.4), (cx, cy, z1 + 3.3)], look, 'tile')
        s.poly([(*e[k], z1 - 0.1), (*e[k + 1], z1 - 0.1), (*e[k + 1], z1 + 0.2), (*e[k], z1 + 0.2)], look[:2] + (0,), 'tile')
    i0, i1 = A(r * 0.55, 0), A(r * 0.55, n)
    s.poly([(*e[0], z1 + 0.2), (*e[-1], z1 + 0.2), (*i1, z1 + 2.4), (cx, cy, z1 + 3.3), (*i0, z1 + 2.4)][::1], (0, 1, 0.1), 'brick')
    s.poly([(*e[0], z1 - 0.1), (*e[-1], z1 - 0.1), (*e[-1], z1 + 0.2), (*e[0], z1 + 0.2)], (0, 1, 0), 'tile')
    s.poly([(x, y, z1 - 0.1) for x, y in e], (0, 0, -1), 'tile')
    for k in range(1, n, 2):
        a, b = A(r, k), A(r, k + 1)
        facade(s, a, b, [(16.9, 'win', 1.1, 1.6, 9)], near, 0.2)
    facade(s, A(r, n), A(r, 0), [(15.75, 'win', 1.3, 2.3, 4.4)], near)
    # the stair from the forum street up to the Via Biberatica, between this block and the outer wall
    N, tread = 40, 0.4
    if near:
        for k in range(N):
            y = -50.0 + tread * (N - k)
            s.step(41.4, 47.4, max(y - 1.0, -50.2), y, BASE, STREET * (k + 1) / N - (0.1 if k == N - 1 else 0), 'travertine')
    else:
        s.prism([(-50.0, BASE), (-34.0, BASE), (-34.0, 0.1), (-50.0, STREET - 0.1)], 41.4, 47.4, 'travertine', 'travertine', axis='x')
    s.prism([(YB, BASE - 1.5), (-5.5, BASE - 1.5), (-5.5, 1.1), (-33.5, 1.1), (-49.5, STREET + 1.05), (YB, STREET + 1.05)], 47.3, 48.1, 'brick', 'brick', axis='x')
    s.prism([(YB - 0.1, STREET + 1.0), (-49.45, STREET + 1.0), (-33.45, 1.05), (-5.4, 1.05), (-5.4, 1.22), (-33.4, 1.22), (-49.4, STREET + 1.17), (YB - 0.1, STREET + 1.17)],
            47.2, 48.2, 'travertine', 'travertine', axis='x')


def great_hall(s, near):
    """The Great Hall over a row of shops on the Via Biberatica: a middle space of 32 by 8 m under six cross vaults, rooms on both sides,
    over the front ones an open gallery whose piers take the thrust of the vaults through small arches."""
    X0, X1, F, G, H, B = 6.0, 42.0, -56.0, -61.0, -71.0, YB + 0.1
    bay = (X1 - X0) / 6
    body(s, [(X0, G), (X1, G), (X1, F), (X0, F)], 10.0, 19.7, near, {
        ((X0, F), (X1, F)): [(STREET + 0.15, 'shop', 2.6, 2.5, bay), (16.3, 'arch', 2.1, 2.6, bay / 2)],
        ((X1, G), (X1, F)): [(16.4, 'win', 1.2, 1.8, 3)]}, (15.6,), None)
    parapet(s, [(X0, G + 0.3), (X1, G + 0.3), (X1, F), (X0, F)], 19.7, 20.6)
    # the middle, with a window under each vault
    mid = [(X0, H), (X1, H), (X1, G), (X0, G)]
    rows = [(23.7, 'arch', 3.4, 3.0, bay), (19.8, 'win', 1.4, 2.3, bay)]
    body(s, mid, 10.0, 27.5, near, {((X0, G), (X1, G)): rows,
         ((X1, H), (X1, G)): [(20.2, 'arch', 3.6, 5.2, 9), (15.35, 'win', 1.7, 2.8, 9)],
         ((X0, G), (X0, H)): [(20.2, 'arch', 3.6, 5.2, 9), (15.35, 'win', 2.0, 2.9, 9)]}, (19.7,), None)
    if near:
        slab(s, offset(mid, 0.35), 27.0, 27.45, 'travertine')
    s.prism([(H - 0.8, 27.42), (G + 0.8, 27.42), (G + 0.8, 27.66), ((G + H) / 2, 30.0), (H - 0.8, 27.66)], X0 - 0.6, X1 + 0.6, ['brick', 'tile', 'tile', 'tile', 'tile'], 'brick', axis='x')
    # the piers of the gallery and the arches from them to the wall of the hall
    for k in range(7):
        x = min(max(X0 + bay * k, X0 + 0.45), X1 - 0.45)
        s.box(x - 0.42, x + 0.42, F - 0.9, F - 0.02, 19.6, 23.2, 'brick')
        if near:
            s.box(x - 0.5, x + 0.5, F - 0.98, F + 0.08, 22.5, 22.75, 'travertine')
        y0, y1, n = F - 0.9, G, 5
        arc = [(y0 + (y1 - y0) * i / n, 22.7 + 1.0 * math.sin(math.pi * (0.12 + 0.76 * i / n))) for i in range(n + 1)]
        s.prism(arc + [(y1 - 0.2, 25.0), (F - 0.02, 23.95), (F - 0.02, 23.1), (y0, 23.1)][0:3], x - 0.38, x + 0.38, 'brick', 'brick', axis='x')
        if near:
            s.box(x - 0.55, x + 0.55, H - 5.65, H - 5.1, 10.0, 21.4, 'brick')      # buttresses on the hill side
    # the hill side: rooms on three levels, hardly any windows, under a roof that leans on the hall
    body(s, [(X0, B), (X1, B), (X1, H), (X0, H)], 10.0, 22.6, near, {
        ((X0, B), (X1, B)): [(19.8, 'win', 0.9, 1.3, bay), (15.9, 'win', 0.9, 1.3, bay), (12.4, 'small', 0.9, 0.8, bay)],
        ((X1, B), (X1, H)): [(19.4, 'win', 1.1, 1.6, 3), (15.8, 'win', 1.1, 1.6, 3)],
        ((X0, B), (X0, H)): [(20.0, 'win', 1.1, 1.6, 3)]}, (15.0, 19.0), None)
    s.prism([(B - 0.7, 22.5), (H + 0.05, 22.5), (H + 0.05, 24.7), (B - 0.7, 22.75)], X0 - 0.5, X1 + 0.5, ['brick', 'brick', 'tile', 'tile'], 'brick', axis='x')
    # steps up to its two doors: from the Via Biberatica in the south, from the paved road in the north
    N, rise = 15, 4.25 / 15
    slab(s, [(-1.2, F - 0.5), (6.1, F - 0.5), (6.1, -69.0), (-1.2, -69.0)], 10.0, STREET + 0.05, 'travertine')
    slab(s, [(41.9, F + 0.1), (47.4, F + 0.1), (47.4, YB + 0.1), (41.9, YB + 0.1)], 10.0, STREET + 0.05, 'travertine')
    for x0, x1, y0 in ((-1.1, 6.1, -57.4), (41.9, 44.8, -58.0)):
        for k in range(1, N) if near else (N // 2,):
            s.step(x0, x1, y0 - 0.4 * k - 0.4, y0 - 0.4 * (k - 1), 10.5, STREET + 0.05 + rise * k, 'travertine')
        s.step(x0, x1, y0 - 0.4 * N - 4.4, y0 - 0.4 * (N - 1), 10.5, STREET + 0.05 + rise * N, 'travertine')
    s.box(44.7, 45.05, -68.3, -64.0, 10.5, 16.2, 'brick')
    s.box(41.9, 45.05, -68.75, -68.3, 10.5, 16.2, 'brick')
    body(s, [(-1.2, B), (6.2, B), (6.2, -69.0), (-1.2, -69.0)], 10.0, 19.4, near, {((-1.2, -69.0), (6.2, -69.0)): [(15.4, 'win', 1.1, 1.8, 3)],
         ((-1.2, B), (6.2, B)): [(16.2, 'win', 1.1, 1.6, 3), (12.4, 'small', 0.9, 0.8, 3)]}, (), None)
    s.prism([(B - 0.6, 19.3), (-68.5, 19.3), (-68.5, 19.55), (B - 0.6, 21.0)], -1.0, 6.05, ['brick', 'tile', 'tile', 'tile'], 'brick', axis='x')


def central_body(s, near):
    """The Central Body: shops on the Via Biberatica and three storeys of rooms over them, stepping down to the south where the street
    leaves the market. Its hill side stood on the lane above (the later Via della Torre)."""
    a, b, c, d = (-1.0, -46.5), (-27.0, -54.5), (-27.0, YB + 0.1), (-1.0, YB + 0.1)
    w = lambda z: (z, 'win', 1.2, 1.8, 3.4)
    body(s, [a, b, c, d], 10.0, 19.6, near, {(a, b): [SHOPS, (16.3, 'arch', 1.6, 2.3, 3.9)], (d, a): [(16.3, 'win', 1.2, 1.8, 3.4)],
         (c, d): [w(16.4), (12.6, 'win', 1.2, 1.6, 3.4)]}, (15.6,), 'flat')
    u = [(-1.7, -51.5), (-26.3, -59.1), (-26.3, YB + 0.7), (-1.7, YB + 0.7)]
    body(s, u, 19.5, 27.0, near, {(u[0], u[1]): [(19.75, 'win', 1.3, 2.3, 3.6), w(23.8)], (u[3], u[0]): [w(20.6), w(23.8)],
         (u[2], u[3]): [w(20.6), w(23.8)], (u[1], u[2]): [w(23.8)]}, (23.2,), 'hip', 3.0)
    a, b, c, d = (-27.0, -54.5), (-43.0, -72.0), (-43.0, YB + 0.1), (-27.0, YB + 0.1)
    body(s, [a, b, c, d], 10.0, 21.4, near, {(a, b): [SHOPS, w(16.2)], (c, d): [w(16.4), (12.6, 'win', 1.2, 1.6, 3.4)],
         (b, c): [w(16.2), (11.15, 'win', 1.3, 2.3, 3.4)]}, (15.6, 19.4), 'hip', 2.6)


def ground(s, near):
    """The forum street round the hemicycle, the platform and the Via Biberatica on it: basalt between two footways."""
    n = 11
    arc = [at(RI - 1.0, 15 + k) for k in range(n + 1)]                              # as wide as the first paving: the forum's own meets it here
    slab(s, [(-50.5, -1.0), (-50.5, -40.5), (-46.0, -40.5), (-46.0, -24.0), (-40.0, -24.0)] + [at(RT + 1.0, 15 + k) for k in range(n + 1)] + [(40.0, -24.0), (41.3, -24.0), (41.3, -34.2), (47.4, -34.2), (47.4, -1.0), (29.0, -1.0)]
         + arc[::-1] + [(-29.0, -1.0)], -1.0, 0.0, 'travertine')
    slab(s, [(XW, YB), (XE - 0.4, YB), (XE - 0.4, -50.0), (40.0, -50.0), (38.0, -45.0), (20.0, -29.0), (8.0, -35.0), (-8.0, -35.0), (-20.0, -29.0), (-45.0, -40.0), (-45.0, -64.5), (XW, -67.5), (-53.0, -69.0), (-54.5, -73.5), (-51.5, -76.0)],
         BASE - 1.0, STREET - 0.1, 'brick', 'basalt_wear')
    if not near:
        return
    walks = [((41.5, -50.0), (18.0, -50.0)), ((18.0, -50.0), (16.5, -42.0)), ((-17.0, -43.5), (-33.0, -50.0)), ((-33.0, -50.0), (-47.0, -67.0)),
             ((6.0, -56.0), (42.0, -56.0)), ((-27.0, -54.5), (-1.0, -46.5)), ((-43.0, -72.0), (-27.0, -54.5))]
    for a, b in walks:
        f = K.Xf(s, p=a, ex=((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)), ey=((a[1] - b[1]) / math.dist(a, b), (b[0] - a[0]) / math.dist(a, b)))
        f.box(0.0, math.dist(a, b), -0.2, 1.15, 10.4, STREET + 0.1, 'travertine', faces='xXYZ')
    for i in FACES:
        B3.ring_seg(s, RO - 0.2, RO + 1.1, 10.4, STREET + 0.1, 'travertine', SIDES, i, ends=(i == FACES[0], i == FACES[-1]))


def mercatus_traiani(lod=0):
    s = Sink(off=(0.0, -CIRCLE_Y))
    for part in (ground, hemicycle, end_halls, south_blocks, small_hemicycle, central_body, great_hall):
        part(s, not lod)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': mercatus_traiani(0), NAME + '_L1': mercatus_traiani(1)}, HERE, budget={NAME + '_L0': 40000, NAME + '_L1': 4000})
