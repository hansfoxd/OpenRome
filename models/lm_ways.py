"""Openings through solid rings: a gate or a passage cut into one side of a closed ring wall, or a room sunk into its inner face.

Not a build script. Works with every Sink of the builds (`poly` or `add`: points, direction to face, palette key). The side keeps
being one closed shell: the outer and inner faces get a door-shaped notch, the passage its walls and ceiling.
"""


def segment(s, a, b, c, d, z0, z1, ways, mo, mi=None, mt=None, mb=None, inside=None):
    """One side of a ring in plan: outer edge a to b, inner edge d to c (d behind a, c behind b), from z0 to z1.

    ways: [(point, half width, top, depth)]. The opening lies square to the edge a-b, at the foot of the normal through `point`.
    depth None goes right through; a number is a room that deep, open at the inner face. Keys: mo outside, mi inside, mt top,
    mb bottom, inside for the walls and ceilings of the openings. The ends (a-d and b-c) are left open for the next side."""
    f = getattr(s, 'poly', None) or s.add
    mi, mt = mi or mo, mt or mo
    mb, inside = mb or mt, inside or mi
    L = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
    t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    n = (t[1], -t[0])                                                       # out of the ring, away from c and d
    if (c[0] - b[0]) * n[0] + (c[1] - b[1]) * n[1] > 0:
        n = (-n[0], -n[1])
    back = (-n[0], -n[1])
    u = lambda p: (p[0] - a[0]) * t[0] + (p[1] - a[1]) * t[1]
    v = lambda p: (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]
    P = lambda uu, vv, z: (a[0] + t[0] * uu + n[0] * vv, a[1] + t[1] * uu + n[1] * vv, z)
    vi = v(d)
    outer, inner = [(0.0, z0)], [(u(d), z0)]
    bottoms, edge_o, edge_i = [], [(0.0, 0.0)], [(u(d), vi)]
    for point, w, zt, depth in sorted(ways, key=lambda q: u(q[0])):
        u0, u1 = u(point) - w, u(point) + w
        door = [(u0, z0), (u0, zt), (u1, zt), (u1, z0)]
        inner += door
        v1 = 0.0 if depth is None else vi + depth
        f([P(u0, vi, z0), P(u0, v1, z0), P(u0, v1, zt), P(u0, vi, zt)], (*t, 0), inside)
        f([P(u1, vi, z0), P(u1, v1, z0), P(u1, v1, zt), P(u1, vi, zt)], (-t[0], -t[1], 0), inside)
        f([P(u0, vi, zt), P(u1, vi, zt), P(u1, v1, zt), P(u0, v1, zt)], (0, 0, -1), inside)
        if depth is None:
            outer += door
            bottoms.append(edge_o + [(u0, 0.0)] + ([(u0, vi)] + edge_i[::-1]))
            edge_o, edge_i = [(u1, 0.0)], [(u1, vi)]
        else:
            f([P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, zt), P(u0, v1, zt)], (*back, 0), inside)
            edge_i += [(u0, vi), (u0, v1), (u1, v1), (u1, vi)]
    outer += [(L, z0), (L, z1), (0.0, z1)]
    inner += [(u(c), z0), (u(c), z1), (u(d), z1)]
    bottoms.append(edge_o + [(L, 0.0), (u(c), vi)] + edge_i[::-1])
    f([P(uu, 0.0, z) for uu, z in outer], (*n, 0), mo)
    f([P(uu, vi, z) for uu, z in inner], (*back, 0), mi)
    f([P(0.0, 0.0, z1), P(L, 0.0, z1), P(u(c), vi, z1), P(u(d), vi, z1)], (0, 0, 1), mt)
    for q in bottoms:
        f([P(uu, vv, z0) for uu, vv in q], (0, 0, -1), mb)


def frame(box, axis, x, w, y0, y1, z0, h, top, jamb, leaf=None, leaf_in=None, t=0.5):
    """A gate frame round an opening of half width w and height h centred on x, in a wall that runs along `axis` ('x' or 'y').
    y0..y1: how far the frame reaches across the wall face. Its lintel goes up to `top`. leaf: key of the two door leaves, folded back
    into the passage, `leaf_in` = (from, to) across the wall. box(x0, x1, y0, y1, z0, z1, key) is the Sink's box."""
    B = (lambda a, b, c, d, *r: box(a, b, c, d, *r)) if axis == 'x' else (lambda a, b, c, d, *r: box(c, d, a, b, *r))
    for sx in (-1, 1):
        p, q = sorted((x + sx * (w - 0.02), x + sx * (w + t)))
        B(p, q, y0, y1, z0, h + 0.02, jamb)
        if leaf:
            p, q = sorted((x + sx * (w - 0.14), x + sx * (w + 0.02)))
            B(p, q, leaf_in[0], leaf_in[1], z0 + 0.05, h - 0.06, leaf)
    B(x - w - t - 0.1, x + w + t + 0.1, y0 - 0.02, y1 + 0.02, h - 0.01, top, jamb)
