"""Halls one can walk through: walls with real openings, vaults with an inside, and the fittings of a bath.

Not a build script. Works with any Sink that has `add(points, direction to face, palette key)`. Frame: X right, Y north
(or the model's front), Z up, 1 unit = 1 m, floor at Z = 0. First used by the Baths of Titus (MT_thermae_titi_build.py).

A wall is two skins, its openings lined, and a thin core between them: the game casts shadows from the far side of a
solid, so with the skins alone a line of sun would creep in along the foot of the wall (as in lm_cella.room).
An opening is (from, to, sill, head) or (from, to, sill, crown, True) for a round arch, measured along the wall.
"""
import math

ARC = 8   # faces to a half circle (Blender design rules)


class Mirror:
    """A Sink seen in a mirror: what is added at x lands at -x. Winding follows from the direction each face is given."""
    def __init__(s, sink):
        s.sink = sink

    def add(s, pts, look, mat):
        s.sink.add([(-x, y, z) for x, y, z in pts], (-look[0], look[1], look[2]), mat)


class Turned:
    """A Sink whose local frame stands at (x, y, z), turned `deg` degrees counter-clockwise."""
    def __init__(s, sink, x, y, deg=0.0, z=0.0):
        s.sink, s.x, s.y, s.z = sink, x, y, z
        s.c, s.s = math.cos(math.radians(deg)), math.sin(math.radians(deg))

    def add(s, pts, look, mat):
        r = lambda x, y: (x * s.c - y * s.s, x * s.s + y * s.c)
        s.sink.add([(s.x + r(p[0], p[1])[0], s.y + r(p[0], p[1])[1], s.z + p[2]) for p in pts], (*r(look[0], look[1]), look[2]), mat)


def box(s, x0, x1, y0, y1, z0, z1, mat, faces='fktlr', top=None):
    """f front +Y, k back -Y, t top, b bottom, l left -X, r right +X."""
    if 'f' in faces: s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
    if 'k' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
    if 'b' in faces: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)
    if 't' in faces: s.add([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), top or mat)
    if 'l' in faces: s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
    if 'r' in faces: s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)


def flat(s, x0, x1, y0, y1, z, mat, up=1):
    s.add([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, up), mat)


def drum(s, x, y, r0, r1, z0, z1, mat, n=10, top=True):
    P = lambda r, i, z: (x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        s.add([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)], (math.cos(a), math.sin(a), 0.5 * (r0 - r1)), mat)
    if top and r1 > 0:
        s.add([P(r1, i, z1) for i in range(n)], (0, 0, 1), mat)


def arc(a, b, head):
    """Points of the round arch over the opening a..b with its crown at `head`, left to right."""
    r, c = (b - a) / 2, (a + b) / 2
    return [(c - r * math.cos(math.pi * i / ARC), head - r + r * math.sin(math.pi * i / ARC)) for i in range(ARC + 1)]


def split(poly, axis, c):
    """The two sides of a convex polygon of (u, z) points cut at u = c (axis 0) or z = c (axis 1)."""
    lo, hi = [], []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        (lo if p[axis] <= c else hi).append(p)
        if p[axis] == c:
            hi.append(p)
        if (p[axis] - c) * (q[axis] - c) < 0:
            t = (c - p[axis]) / (q[axis] - p[axis])
            m = tuple(a + (b - a) * t for a, b in zip(p, q))
            lo.append(m)
            hi.append(m)
    return [r for r in (lo, hi) if len(r) > 2]


def pane(s, P, look, u0, u1, z0, z1, holes, mat, cuts=(), level=None):
    """An upright flat face from u0 to u1 and z0 to z1 with `holes` left open. P(u, z) gives the point in the model.
    `cuts` (places along u) and `level` (a height) part it where it passes from one room into another or out through a roof,
    so that each piece is shaded as what it belongs to."""
    def q(*uz):
        polys = [list(uz)]
        for axis, c in [(0, c) for c in cuts] + ([(1, level)] if level else []):
            polys = [r for p in polys for r in split(p, axis, c)]
        for p in polys:
            s.add([P(u, z) for u, z in p], look, mat)
    cur = u0
    for h in sorted(holes):
        a, b, sill, head = h[:4]
        if a > cur + 1e-6:
            q((cur, z0), (a, z0), (a, z1), (cur, z1))
        if sill > z0 + 1e-6:
            q((a, z0), (b, z0), (b, sill), (a, sill))
        if len(h) > 4 and h[4]:
            A = arc(a, b, head)
            for (ua, za), (ub, zb) in zip(A, A[1:]):
                q((ua, za), (ub, zb), (ub, z1), (ua, z1))
        elif head < z1 - 1e-6:
            q((a, head), (b, head), (b, z1), (a, z1))
        cur = b
    if u1 > cur + 1e-6:
        q((cur, z0), (u1, z0), (u1, z1), (cur, z1))


def lining(s, P0, P1, along, h, mat):
    """The jambs, sill and head of an opening between the skins P0 and P1; `along` is the direction u runs in."""
    a, b, sill, head = h[:4]
    round_ = len(h) > 4 and h[4]
    spring = head - (b - a) / 2 if round_ else head
    neg = tuple(-c for c in along)
    s.add([P0(a, sill), P1(a, sill), P1(a, spring), P0(a, spring)], along, mat)
    s.add([P0(b, sill), P1(b, sill), P1(b, spring), P0(b, spring)], neg, mat)
    if sill > 0.01:
        s.add([P0(a, sill), P0(b, sill), P1(b, sill), P1(a, sill)], (0, 0, 1), mat)
    if round_:
        A, c = arc(a, b, head), (a + b) / 2
        for (ua, za), (ub, zb) in zip(A, A[1:]):
            k = c - (ua + ub) / 2
            s.add([P0(ua, za), P0(ub, zb), P1(ub, zb), P1(ua, za)], (along[0] * k, along[1] * k, spring - (za + zb) / 2 - 0.01), mat)
    else:
        s.add([P0(a, head), P0(b, head), P1(b, head), P1(a, head)], (0, 0, -1), mat)


def wall(s, axis, c0, c1, a0, a1, z0, z1, holes=(), m0='stucco_white', m1=None, trim='travertine', top=None, ends='', skin0=None, skin1=None, cuts0=(), cuts1=(), level=None):
    """A wall along `axis` ('x' or 'y') from a0 to a1, its skins at c0 (colour m0, facing down the other axis) and c1 (m1).
    `ends`: 'a' and 'b' close the ends that show. `top`: colour of the top, None where a roof lies on it.
    `skin0`, `skin1`: (from, to) of a skin that ends short of the wall, where it meets another wall in the corner of a room.
    `cuts0`, `cuts1`, `level`: see `pane`."""
    m1 = m1 or m0
    at = (lambda c: lambda u, z: (u, c, z)) if axis == 'x' else (lambda c: lambda u, z: (c, u, z))
    out = (0, 1, 0) if axis == 'x' else (1, 0, 0)
    along = (1, 0, 0) if axis == 'x' else (0, 1, 0)
    neg = lambda v: tuple(-c for c in v)
    pane(s, at(c0), neg(out), *(skin0 or (a0, a1)), z0, z1, holes, m0, cuts0, level)
    pane(s, at(c1), out, *(skin1 or (a0, a1)), z0, z1, holes, m1, cuts1, level)
    cm = (c0 + c1) / 2
    foot = z0 - 0.4 if z0 < 0.01 else z0
    deep = [(h[0], h[1], foot if h[2] < 0.01 else h[2]) + tuple(h[3:]) for h in holes]
    pane(s, at(cm - 0.05), neg(out), a0 + 0.02, a1 - 0.02, foot, z1 - 0.03, deep, m0)
    pane(s, at(cm + 0.05), out, a0 + 0.02, a1 - 0.02, foot, z1 - 0.03, deep, m1)
    for h in holes:
        lining(s, at(c0), at(c1), along, h, trim)
    if top:
        s.add([at(c0)(a0, z1), at(c0)(a1, z1), at(c1)(a1, z1), at(c1)(a0, z1)], (0, 0, 1), top)
    for k, u, look in (('a', a0, neg(along)), ('b', a1, along)):
        if k in ends:
            s.add([at(c0)(u, z0), at(c1)(u, z0), at(c1)(u, z1), at(c0)(u, z1)], look, m1)


def skew_wall(s, A, B, a, b, z0, z1, holes, m_out, m_in, trim='travertine'):
    """A flat piece of a round wall: the outer skin from A to B, the inner from a to b (plan points), both with their middle on
    one normal; holes are measured from that middle."""
    def frame(p, q):
        mx, my, l = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, math.hypot(q[0] - p[0], q[1] - p[1])
        d = ((q[0] - p[0]) / l, (q[1] - p[1]) / l)
        return (lambda u, z: (mx + d[0] * u, my + d[1] * u, z)), l / 2, d, (mx, my)
    P, L, d, M = frame(A, B)
    Q, l, _, m = frame(a, b)
    out = (M[0] - m[0], M[1] - m[1], 0)
    pane(s, P, out, -L, L, z0, z1, holes, m_out)
    pane(s, Q, (-out[0], -out[1], 0), -l, l, z0, z1, holes, m_in)
    for h in holes:
        lining(s, P, Q, (d[0], d[1], 0), h, trim)


def ring(cx, cy, r, n, a0=0.0, a1=2 * math.pi):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def barrel(s, x0, x1, yc, r, spring, mat, inside, n=ARC):
    """The skin of a barrel vault along X; `inside` True for the face one sees from below."""
    A = [(yc - r * math.cos(math.pi * i / n), spring + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    k = -1 if inside else 1
    for (ya, za), (yb, zb) in zip(A, A[1:]):
        s.add([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], (0, k * ((ya + yb) / 2 - yc), k * ((za + zb) / 2 - spring)), mat)


def lunette(s, x, look, yc, r, spring, win_r, win_z, mat, n=ARC):
    """The half-round end of a barrel vault with a half-round window (radius win_r, its sill at win_z) in it."""
    A = [(yc - r * math.cos(math.pi * i / n), spring + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    W = [(yc - win_r * math.cos(math.pi * i / n), win_z + win_r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for i in range(n):
        s.add([(x, *W[i]), (x, *W[i + 1]), (x, *A[i + 1]), (x, *A[i])], (look, 0, 0), mat)
    s.add([(x, *A[0]), (x, *A[-1]), (x, *W[-1]), (x, *W[0])], (look, 0, 0), mat)


def lunettes(m, x0, x1, yc, r0, r1, spring, win_r, win_z, out, inner, n=10):
    """The end of a barrel vault along X: inner skin at x0 (radius r0), outer at x1 (r1), a half-round window between them, its core of posts."""
    lunette(m, x1, 1, yc, r1, spring, win_r, win_z, out, n)
    lunette(m, x0, -1, yc, r0, spring, win_r, win_z, inner, n)
    P = [(yc - win_r * math.cos(math.pi * k / n), win_z + win_r * math.sin(math.pi * k / n)) for k in range(n + 1)]
    for p, q in zip(P, P[1:]):
        m.add([(x0, *p), (x1, *p), (x1, *q), (x0, *q)], (0, yc - (p[0] + q[0]) / 2, win_z - 0.05 - (p[1] + q[1]) / 2), inner)
    m.add([(x0, yc - win_r, win_z), (x1, yc - win_r, win_z), (x1, yc + win_r, win_z), (x0, yc + win_r, win_z)], (0, 0, 1), 'travertine')
    for y in (yc - win_r * 0.35, yc + win_r * 0.35):
        xm = (x0 + x1) / 2
        box(m, xm - 0.2, xm + 0.2, y - 0.2, y + 0.2, win_z - 0.05, win_z + win_r * 0.95, 'travertine', 'fklr')


def ribs(s, xs, yc, r, spring, n=10):
    """Marble ribs under a barrel vault along X, at the places `xs`."""
    arc = lambda q: [(yc - q * math.cos(math.pi * i / n), spring + q * math.sin(math.pi * i / n)) for i in range(n + 1)]
    A, B = arc(r - 0.45), arc(r)
    for x in xs:
        for i in range(n):
            mid = ((A[i][0] + A[i + 1][0]) / 2 - yc, (A[i][1] + A[i + 1][1]) / 2 - spring)
            s.add([(x - 0.55, *A[i]), (x + 0.55, *A[i]), (x + 0.55, *A[i + 1]), (x - 0.55, *A[i + 1])], (0, -mid[0], -mid[1]), 'marble')
            for k in (-1, 1):
                s.add([(x + 0.55 * k, *A[i]), (x + 0.55 * k, *A[i + 1]), (x + 0.55 * k, *B[i + 1]), (x + 0.55 * k, *B[i])], (k, 0, 0), 'marble')


def dome(s, cx, cy, r, z0, h, eye, mat, inside, n=32, rings=6):
    """The skin of a dome, open at the top within radius `eye`. Returns the height of its rim there."""
    k = -1 if inside else 1
    end = math.acos(eye / r) if eye else math.pi / 2
    R = [(r * math.cos(end * i / rings), z0 + h * math.sin(end * i / rings)) for i in range(rings + 1)]
    P = lambda i, q: (cx + q[0] * math.cos(2 * math.pi * i / n), cy + q[0] * math.sin(2 * math.pi * i / n), q[1])
    for lo, hi in zip(R, R[1:]):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            pts = [P(i, lo), P(i + 1, lo), P(i + 1, hi), P(i, hi)] if hi[0] > 1e-6 else [P(i, lo), P(i + 1, lo), (cx, cy, hi[1])]
            s.add(pts, (k * math.cos(a), k * math.sin(a), k * 0.6), mat)
    return R[-1][1]


def dome_boxes(s, cx, cy, r, z0, h, eye=0, rings=6, k=1.07):
    """Upright boxes that hold the inner skin of a dome (as `dome` draws it) and not the outer one, for `<name>_rooms`: the
    converter asks for every face whether its middle lies in a box, and boxes stand along the axes only."""
    end = math.acos(eye / r) if eye else math.pi / 2
    R = [(r * math.cos(end * i / rings), z0 + h * math.sin(end * i / rings)) for i in range(rings + 1)]
    for (q, a), (_, b) in zip(R, R[1:]):
        for d in range(12):
            t = math.radians(4 + 7.45 * d)
            x, y = k * q * math.cos(t), k * q * math.sin(t)
            box(s, cx - x, cx + x, cy - y, cy + y, a + 0.01, b - 0.01 + (0.05 if b == R[-1][1] else 0), 'travertine', 'fkbtlr')


def tube(s, cx, cy, r, z0, z1, mat, inside, n=32):
    k = -1 if inside else 1
    p = ring(cx, cy, r, n)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        s.add([(*p[i], z0), (*p[i + 1], z0), (*p[i + 1], z1), (*p[i], z1)], (k * math.cos(a), k * math.sin(a), 0), mat)


def pierced(s, x0, x1, y0, y1, cx, cy, r, z, mat, up, n=32):
    """A flat rectangle with a round hole in it: the ceiling, or the roof, under a dome."""
    ang = sorted({2 * math.pi * i / n for i in range(n)} | {math.atan2(y - cy, x - cx) % (2 * math.pi) for x in (x0, x1) for y in (y0, y1)})
    def edge(a):
        c, t = math.cos(a), math.sin(a)
        k = min([((x1 if c > 0 else x0) - cx) / c] if abs(c) > 1e-9 else [1e9]) 
        j = ((y1 if t > 0 else y0) - cy) / t if abs(t) > 1e-9 else 1e9
        k = min(k, j)
        return (cx + c * k, cy + t * k, z)
    circ = lambda a: (cx + r * math.cos(a), cy + r * math.sin(a), z)
    for i, a in enumerate(ang):
        b = ang[(i + 1) % len(ang)]
        s.add([circ(a), edge(a), edge(b), circ(b)], (0, 0, up), mat)


# ------------------------------------------------------------------ fittings

def column(s, x, y, h, d=0.6, shaft='marble_cipollino', trim='marble', z=0.0):
    k = d * 0.68
    box(s, x - k, x + k, y - k, y + k, z, z + 0.28, trim)
    drum(s, x, y, d / 2, d * 0.43, z + 0.27, z + h - d * 0.9, shaft, 10, top=False)
    box(s, x - k, x + k, y - k, y + k, z + h - d * 0.92, z + h, trim, 'fkblr')


def bench(s, x0, x1, y0, y1, h=0.45, mat='marble'):
    """A stone bench: a seat with a small overhang on a block."""
    box(s, x0 + 0.06, x1 - 0.06, y0 + 0.06, y1 - 0.06, 0.0, h - 0.09, 'travertine', 'fklr')
    box(s, x0, x1, y0, y1, h - 0.1, h, mat, 'fktblr')


def plunge(s, x0, x1, y0, y1, open_, rim=0.5, h=0.56, water=0.46, mat='marble'):
    """A raised cold or hot pool: a rim with a step outside and inside on the sides named in `open_` (f, k, l, r). The other
    sides stand against walls. The floor of the pool is the floor of the room."""
    X0, X1 = x0 + (rim if 'l' in open_ else 0), x1 - (rim if 'r' in open_ else 0)
    Y0, Y1 = y0 + (rim if 'k' in open_ else 0), y1 - (rim if 'f' in open_ else 0)
    st, sh = 0.36, 0.28
    if 'l' in open_:
        box(s, x0, X0, y0, y1, 0, h, mat, 'fktlr'); box(s, x0 - st, x0, y0, y1, 0, sh, mat, 'fktl'); box(s, X0, X0 + st, Y0, Y1, 0, sh, mat, 'tr')
    if 'r' in open_:
        box(s, X1, x1, y0, y1, 0, h, mat, 'fktlr'); box(s, x1, x1 + st, y0, y1, 0, sh, mat, 'fktr'); box(s, X1 - st, X1, Y0, Y1, 0, sh, mat, 'tl')
    if 'k' in open_:
        box(s, X0, X1, y0, Y0, 0, h, mat, 'fkt'); box(s, X0, X1, y0 - st, y0, 0, sh, mat, 'ktlr'); box(s, X0, X1, Y0, Y0 + st, 0, sh, mat, 'tf')
    if 'f' in open_:
        box(s, X0, X1, Y1, y1, 0, h, mat, 'fkt'); box(s, X0, X1, y1, y1 + st, 0, sh, mat, 'ftlr'); box(s, X0, X1, Y1 - st, Y1, 0, sh, mat, 'tk')
    flat(s, X0, X1, Y0, Y1, water, 'water')


SEAT = 0.58                      # m between the seats of a latrine: 0.56 was measured on the Palatine


def latrine_seat(s, x0, x1, y0, y1, to, z=0.0, a=None, b=None, mat='marble'):
    """A latrine's bench, 0.45 high, with as many seats as fit from a to b along it (its whole length if not given). `to`, one of
    +x -x +y -y, is the side of the feet: each seat is a round hole, a slot from it to that edge and the slot below in the front."""
    box(s, x0, x1, y0, y1, z, z + 0.45, mat, 'fktlr')
    lx, k = to[1] == 'y', 1 if to[0] == '+' else -1
    a, b = (x0 if lx else y0) if a is None else a, (x1 if lx else y1) if b is None else b
    n, edge = int((b - a) / SEAT), {'+x': x1, '-x': x0, '+y': y1, '-y': y0}[to]
    P = lambda u, d, h: (u, edge + k * d, z + h) if lx else (edge + k * d, u, z + h)        # u along, d out of the front
    look = (0, k, 0) if lx else (k, 0, 0)
    for i in range(n):
        c = (a + b) / 2 + (i - (n - 1) / 2) * SEAT
        s.add([P(c + 0.11 * math.cos(math.pi * (j + 0.5) / 4), -0.3 + 0.11 * math.sin(math.pi * (j + 0.5) / 4), 0.46) for j in range(8)], (0, 0, 1), 'sewer_dark')
        s.add([P(c - 0.04, -0.22, 0.462), P(c + 0.04, -0.22, 0.462), P(c + 0.04, 0.01, 0.462), P(c - 0.04, 0.01, 0.462)], (0, 0, 1), 'sewer_dark')
        s.add([P(c - 0.055, 0.01, 0.12), P(c + 0.055, 0.01, 0.12), P(c + 0.055, 0.01, 0.45), P(c - 0.055, 0.01, 0.45)], look, 'sewer_dark')


def basin(s, x, y, r, mat='marble', h=1.0):
    """A labrum: a wide shallow basin on a foot, full of water."""
    drum(s, x, y, 0.5, 0.42, 0.0, 0.2, mat, 10)
    drum(s, x, y, 0.28, 0.34, 0.2, h - 0.32, mat, 10, top=False)
    drum(s, x, y, 0.4, r, h - 0.32, h, mat, 16, top=False)
    p, q = ring(x, y, r, 16), ring(x, y, r - 0.16, 16)
    for i in range(16):
        s.add([(*p[i], h), (*p[i + 1], h), (*q[i + 1], h), (*q[i], h)], (0, 0, 1), mat)
    s.add([(*c, h - 0.05) for c in q[:-1]], (0, 0, 1), 'water')


def lampstand(s, x, y, h=1.7):
    """A bronze candelabrum. The flame is added by the game (world/interiors.js) at h + 0.06."""
    drum(s, x, y, 0.2, 0.06, 0.0, 0.14, 'bronze_dark', 6)
    drum(s, x, y, 0.03, 0.025, 0.12, h - 0.06, 'bronze_dark', 6, top=False)
    drum(s, x, y, 0.05, 0.14, h - 0.08, h, 'bronze_dark', 6)


def lockers(s, x0, x1, y, deep, look, z0=1.15, rows=2, cell=0.72, rh=0.62, seed=1):
    """Open shelves for clothes on a wall that faces `look` (+1 or -1 along Y) at `y`: boards, uprights, bundles in some."""
    ya, yb = sorted((y, y + look * deep))
    face = 'f' if look > 0 else 'k'
    n = max(1, int(round((x1 - x0) / cell)))
    c = (x1 - x0) / n
    for r in range(rows + 1):
        z = z0 + r * rh
        box(s, x0, x1, ya, yb, z, z + 0.05, 'timber', face + 'tblr')
    for i in range(n + 1):
        x = x0 + c * i
        box(s, x - 0.025, x + 0.025, ya, yb, z0 + 0.05, z0 + rows * rh, 'timber', face + 'lr')
    for i in range(n):
        for r in range(rows):
            seed = (seed * 1103515245 + 12345) & 0x7fffffff
            v = (seed >> 8) % 10
            if v < 6:
                m = ('cloth', 'cloth', 'stucco_ochre', 'painted_red', 'painted_blue', 'cloth')[v]
                w = 0.2 + 0.015 * v
                xm, z = x0 + c * (i + 0.5), z0 + r * rh + 0.05
                box(s, xm - w, xm + w, y + (0.06 if look > 0 else -deep + 0.08), y + (deep - 0.08 if look > 0 else -0.06), z, z + 0.16 + 0.02 * v, m, face + 'tlr')


def jar(s, x, y, z, h, mat='terracotta'):
    drum(s, x, y, 0.1 * h / 0.4, 0.17 * h / 0.4, z, z + h * 0.55, mat, 6, top=False)
    drum(s, x, y, 0.17 * h / 0.4, 0.07 * h / 0.4, z + h * 0.55, z + h, mat, 6)


def picture(m, x, y, z, w, h, k, mat, inner):
    """A framed picture on a wall that faces `k` along Y."""
    box(m, x - w / 2, x + w / 2, *sorted((y, y + 0.05 * k)), z, z + h, 'timber', ('f' if k > 0 else 'k') + 'tblr')
    f = y + 0.06 * k
    for a, b, c, d, q in ((x - w / 2 + 0.1, x + w / 2 - 0.1, z + 0.1, z + h - 0.1, mat), (x - w / 4, x + w / 5, z + 0.12, z + h * 0.62, inner)):
        m.add([(a, f, c), (b, f, c), (b, f, d), (a, f, d)], (0, k, 0), q)
        f += 0.01 * k
