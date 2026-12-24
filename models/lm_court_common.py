"""Square courts with walks round them, for the builds of the monuments: rings of floor, beam and roof with mitred corners, rows of
columns along a ring, flights of steps in any direction and low fences.

Not a build script. Frame as in the monument builds: +Y front, +X to the right of the front, Z up, 1 unit = 1 m. Works with every
Sink that has `poly`. A ring is given by its half sizes (hx, hy) about (cx, cy).
"""
import math

import lm_cella as cella
import lm_common as C

SIDES = ((1, 0), (0, 1), (-1, 0), (0, -1))                    # +X, +Y, -X, -Y


def _corner(hx, hy, i, z, cx, cy):
    sx, sy = ((1, -1), (1, 1), (-1, 1), (-1, -1), (1, -1))[i]
    return (cx + sx * hx, cy + sy * hy, z)


def frame(s, hx, hy, w, z0, z1, mat, cx=0.0, cy=0.0, top=None, faces='oitb', sides=(0, 1, 2, 3)):
    """A closed ring of rectangular section, `w` wide inwards from (hx, hy). `sides`: which of +X +Y -X -Y (0 to 3) are built; the
    ends of a ring that is not whole are closed."""
    for i in sides:
        P = lambda h, k, z: _corner(hx - h, hy - h, i + k, z, cx, cy)
        o = (*SIDES[i], 0)
        if 'o' in faces: s.poly([P(0, 0, z0), P(0, 1, z0), P(0, 1, z1), P(0, 0, z1)], o, mat)
        if 'i' in faces: s.poly([P(w, 0, z0), P(w, 1, z0), P(w, 1, z1), P(w, 0, z1)], (-o[0], -o[1], 0), mat)
        if 't' in faces: s.poly([P(0, 0, z1), P(0, 1, z1), P(w, 1, z1), P(w, 0, z1)], (0, 0, 1), top or mat)
        if 'b' in faces: s.poly([P(0, 0, z0), P(0, 1, z0), P(w, 1, z0), P(w, 0, z0)], (0, 0, -1), mat)
        for k, j, sg in ((0, (i - 1) % 4, -1), (1, (i + 1) % 4, 1)):
            if j not in sides:
                a = SIDES[(i + 1) % 4]
                s.poly([P(0, k, z0), P(w, k, z0), P(w, k, z1), P(0, k, z1)], (sg * a[0], sg * a[1], 0), mat)


def shed(s, inner, outer, t, mat='tile', under='timber', edge='travertine', cx=0.0, cy=0.0, sides=(0, 1, 2, 3)):
    """A roof ring `t` thick from inner = (hx, hy, z) to outer = (hx, hy, z): z is the height of its top there."""
    (ax, ay, az), (bx, by, bz) = inner, outer
    for i in sides:
        A = lambda k, d: _corner(ax, ay, i + k, az - d, cx, cy)
        B = lambda k, d: _corner(bx, by, i + k, bz - d, cx, cy)
        o = SIDES[i]
        l = math.hypot(bx - ax, bz - az)
        n = (o[0] * (az - bz) / l, o[1] * (az - bz) / l, abs(bx - ax) / l)
        s.poly([A(0, 0), A(1, 0), B(1, 0), B(0, 0)], n, mat)
        s.poly([A(0, t), A(1, t), B(1, t), B(0, t)], tuple(-c for c in n), under)
        s.poly([A(0, t), A(1, t), A(1, 0), A(0, 0)], (-o[0], -o[1], 0), edge)
        s.poly([B(0, t), B(1, t), B(1, 0), B(0, 0)], (o[0], o[1], 0), edge)
        for k, j, sg in ((0, (i - 1) % 4, -1), (1, (i + 1) % 4, 1)):
            if j not in sides:
                a = SIDES[(i + 1) % 4]
                s.poly([A(k, t), B(k, t), B(k, 0), A(k, 0)], (sg * a[0], sg * a[1], 0), edge)


def along(hx, hy, pitch, cx=0.0, cy=0.0, sides=(0, 1, 2, 3)):
    """Places of the columns of a ring, corners once, about `pitch` apart: [(x, y, side)]."""
    out = {}
    for i in sides:
        (x0, y0, _), (x1, y1, _) = _corner(hx, hy, i, 0, cx, cy), _corner(hx, hy, i + 1, 0, cx, cy)
        n = max(1, round(math.hypot(x1 - x0, y1 - y0) / pitch))
        for k in range(n + 1):
            x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
            out.setdefault((round(x, 3), round(y, 3)), i)
    return [(x, y, i) for (x, y), i in out.items()]


def flight(s, x, y, deg, half, z0, z1, mat, tread=0.34, low=None):
    """Steps that go down from z1 at (x, y) towards `deg` (counter-clockwise from +Y) to z0. Returns their length."""
    n = max(1, math.ceil((z1 - z0) / 0.3 - 1e-6))
    t = C.Turned(s, x, y, deg)
    for k in range(1, n):
        cella.box(t, -half - 0.004 * k, half + 0.004 * k, -0.06, tread * (n - k), low if low is not None else z0 - 0.5, z0 + (z1 - z0) * k / n, mat)
    return tread * (n - 1)


def small_column(s, x, y, z, d, h, shaft, trim, n=8):
    """A column of about 60 triangles for long rows and small shrines."""
    k = d * 0.68
    cella.box(s, x - k, x + k, y - k, y + k, z, z + 0.45 * d, trim, bottom=False)
    a = [2 * math.pi * i / n for i in range(n + 1)]
    for p, q in zip(a, a[1:]):
        P = lambda r, t, zz: (x + r * math.cos(t), y + r * math.sin(t), zz)
        s.poly([P(d / 2, p, z + 0.4 * d), P(d / 2, q, z + 0.4 * d), P(d * 0.43, q, z + h - 0.8 * d), P(d * 0.43, p, z + h - 0.8 * d)], (math.cos((p + q) / 2), math.sin((p + q) / 2), 0), shaft)
    cella.box(s, x - k, x + k, y - k, y + k, z + h - 0.85 * d, z + h, trim)


def tholos(s, x, y, z, r, h, n, d, shaft, trim, roof, rise=None, m=24):
    """A small round shrine without walls: two steps, `n` columns, a beam and a cone."""
    import lm_campus_common as K
    K.revolve(s, [(0, z - 0.5), (r + 0.9, z - 0.5), (r + 0.9, z + 0.25), (r + 0.5, z + 0.25), (r + 0.5, z + 0.5), (0, z + 0.5)], trim, sides=m, cx=x, cy=y)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n + math.pi / 2
        small_column(s, x + r * math.cos(a), y + r * math.sin(a), z + 0.48, d, h, shaft, trim)
    zt = z + 0.48 + h
    C.ring(s, r - 0.35, r + 0.35, zt - 0.02, zt + 0.55, trim, sides=m, cx=x, cy=y)
    rise = rise or r * 0.75
    K.revolve(s, [(0, zt + 0.5), (r + 0.55, zt + 0.5), (r + 0.55, zt + 0.7), (0, zt + 0.7 + rise)], [trim, trim, roof], sides=m, cx=x, cy=y)
    return zt + 0.7 + rise
