"""A temple cella one can walk into: a hollow box with an open doorway, for the builds of the monuments.

Not a build script. Works with the Sink of kit_common / lm_common (`poly`) and with the one of lm-0026 (`add`): both take
(points, direction to face, palette key). Frame: the door is in the +Y wall, X across, Z up, 1 unit = 1 m.
The room is a plain estimate everywhere (grade D): walls, one door with its leaves folded back, a floor, a beamed ceiling, a
cult image on a base against the back wall and, in a wide room, a row of columns along each side.
"""
import math


ROOM = '__room__'     # polygons of this key are not drawn: they box in a room for convert.py, which lifts its occlusion (split_rooms)


def split_rooms(sink):
    """Takes the room boxes out of a Sink (faces of key ROOM) and returns them as a Sink of their own, or None."""
    if ROOM not in sink.M:
        return None
    out = type(sink)()
    key = next(m for m in sink.M if m != ROOM)      # any key of the model: the boxes are not drawn
    keep = ([], [])
    for f, m in zip(sink.F, sink.M):
        if m == ROOM:
            n = len(out.V)
            out.V.extend(sink.V[i] for i in f)
            out.F.append(type(f)(range(n, n + len(f))))
            out.M.append(key)
        else:
            keep[0].append(f)
            keep[1].append(m)
    used = sorted({i for f in keep[0] for i in f})
    new = {i: k for k, i in enumerate(used)}
    sink.V, sink.F, sink.M = [sink.V[i] for i in used], [type(f)(new[i] for i in f) for f in keep[0]], keep[1]
    return out


def _face(s):
    return getattr(s, 'poly', None) or s.add


def box(s, x0, x1, y0, y1, z0, z1, mat, bottom=True):
    f = _face(s)
    f([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
    f([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)
    f([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
    f([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
    f([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)
    if bottom:
        f([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)


def drum(s, cx, cy, r0, r1, z0, z1, mat, n=10):
    """An upright frustum of `n` sides, closed."""
    f = _face(s)
    P = lambda r, i, z: (cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), z)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        f([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)], (math.cos(a), math.sin(a), 0), mat)
    f([P(r1, i, z1) for i in range(n)], (0, 0, 1), mat)
    f([P(r0, i, z0) for i in range(n)], (0, 0, -1), mat)


def figure(s, x, y, z0, h, mat):
    """A standing draped figure facing +Y, `h` tall: robe, shoulders, head, one forearm held out."""
    k = h / 2.0
    drum(s, x, y, 0.36 * k, 0.24 * k, z0, z0 + 1.05 * k, mat, 8)
    drum(s, x, y, 0.27 * k, 0.33 * k, z0 + 1.0 * k, z0 + 1.5 * k, mat, 8)
    drum(s, x, y, 0.32 * k, 0.1 * k, z0 + 1.48 * k, z0 + 1.68 * k, mat, 8)
    drum(s, x, y + 0.02 * k, 0.13 * k, 0.12 * k, z0 + 1.64 * k, z0 + 2.0 * k, mat, 8)
    box(s, x + 0.2 * k, x + 0.33 * k, y + 0.1 * k, y + 0.62 * k, z0 + 1.08 * k, z0 + 1.2 * k, mat)


def enthroned(s, x, y, z0, h, mat, seat):
    """A seated figure facing +Y on a high-backed throne, `h` to the top of the head: the usual cult image of a god."""
    k = h / 3.0
    box(s, x - 0.75 * k, x + 0.75 * k, y - 0.7 * k, y + 0.45 * k, z0, z0 + 1.0 * k, seat)
    box(s, x - 0.75 * k, x + 0.75 * k, y - 0.95 * k, y - 0.68 * k, z0, z0 + 2.5 * k, seat)
    for sx in (-1, 1):
        a, b = sorted((x + sx * 0.58 * k, x + sx * 0.78 * k))
        box(s, a, b, y - 0.72 * k, y + 0.5 * k, z0 + 0.95 * k, z0 + 1.45 * k, seat)
    box(s, x - 0.52 * k, x + 0.52 * k, y - 0.5 * k, y + 0.8 * k, z0 + 0.96 * k, z0 + 1.32 * k, mat)       # lap
    box(s, x - 0.46 * k, x + 0.46 * k, y + 0.42 * k, y + 0.84 * k, z0 + 0.02, z0 + 1.0 * k, mat)          # robe over the shins
    drum(s, x, y - 0.25 * k, 0.4 * k, 0.5 * k, z0 + 1.25 * k, z0 + 2.15 * k, mat, 8)
    drum(s, x, y - 0.25 * k, 0.48 * k, 0.16 * k, z0 + 2.12 * k, z0 + 2.42 * k, mat, 8)
    drum(s, x, y - 0.22 * k, 0.2 * k, 0.18 * k, z0 + 2.36 * k, z0 + 3.0 * k, mat, 8)
    box(s, x + 0.42 * k, x + 0.62 * k, y - 0.1 * k, y + 0.75 * k, z0 + 1.55 * k, z0 + 1.75 * k, mat)       # right arm forward
    drum(s, x - 0.95 * k, y + 0.45 * k, 0.05 * k, 0.05 * k, z0, z0 + 2.9 * k, mat, 6)                      # sceptre


def room(s, hw, y0, y1, z0, z1, door, t=0.8, wall='marble', inner=None, floor='marble', ceiling='timber', trim='marble', leaf='bronze',
         image='marble', throne='marble', image_h=None, cols=0, col_d=0.7, col_h=None, xc=0.0):
    """The cella: outer half width `hw`, from y0 (back) to y1 (door wall), z0 to z1; `door` = (width, height), open.

    inner: key of the wall faces inside (default `wall`). cols: columns along each side wall of a wide room (0 none).
    image: key of the cult image (None for none), `image_h` tall (default from the room). The floor lies 6 cm over z0."""
    f = _face(s)
    inner = inner or wall
    dw, dh = door[0] / 2, door[1]
    X = lambda x: xc + x
    hi, yb, yf = hw - t, y0 + t, y1 - t
    box(s, X(-hi - 0.02), X(hi + 0.02), yb - 0.02, y1, z0 - 0.02, z1, ROOM)
    # Walls: one closed C-shaped solid, open at the door, 0.6 of the thickness, with the inner faces as a lining in front of
    # it. The game casts shadows from the far side of a wall, so a single shell lets a line of sun in along its foot.
    hc, yc0, yc1 = hw - 0.6 * t, y0 + 0.6 * t, y1 - 0.6 * t
    for (ax, ay), (bx, by), lk in (((-hi, yb), (hi, yb), (0, 1)), ((-hi, yb), (-hi, yf), (1, 0)), ((hi, yb), (hi, yf), (-1, 0)),
                                   ((-hi, yf), (-dw, yf), (0, -1)), ((dw, yf), (hi, yf), (0, -1)),
                                   ((-dw, yf), (-dw, yc1), (1, 0)), ((dw, yf), (dw, yc1), (-1, 0))):
        f([(X(ax), ay, z0), (X(bx), by, z0), (X(bx), by, z1 - 0.05), (X(ax), ay, z1 - 0.05)], (*lk, 0), inner)
    ring = [(-dw, y1), (-hw, y1), (-hw, y0), (hw, y0), (hw, y1), (dw, y1), (dw, yc1), (hc, yc1), (hc, yc0), (-hc, yc0), (-hc, yc1), (-dw, yc1)]
    look = [(0, 1), (-1, 0), (0, -1), (1, 0), (0, 1), (-1, 0), (0, -1), (-1, 0), (0, 1), (1, 0), (0, -1), (1, 0)]
    for i, (lx, ly) in enumerate(look):
        (ax, ay), (bx, by) = ring[i], ring[(i + 1) % 12]
        f([(X(ax), ay, z0), (X(bx), by, z0), (X(bx), by, z1), (X(ax), ay, z1)], (lx, ly, 0), wall if i < 5 else inner)
    for z, lz in ((z0, -1), (z1, 1)):
        f([(X(x), y, z) for x, y in ring], (0, 0, lz), wall)
    # the wall over the door, in two layers so that each side has the key of the wall it belongs to; the outer one lies flush with
    # the wall and fills the opening exactly, so its sides throw no shadow line
    ym = (yf + y1) / 2
    box(s, X(-dw - 0.05), X(dw + 0.05), yf + 0.02, ym, z0 + dh, z1 - 0.02, inner)
    box(s, X(-dw), X(dw), ym - 0.05, y1, z0 + dh, z1 - 0.02, wall)
    # floor and ceiling
    box(s, X(-hi - 0.1), X(hi + 0.1), yb - 0.1, yf + 0.1, z0 - 0.15, z0 + 0.06, floor)
    box(s, X(-dw - 0.05), X(dw + 0.05), yf + 0.05, y1 - 0.05, z0 - 0.15, z0 + 0.08, trim)
    zc = z1 - 0.5
    box(s, X(-hi - 0.1), X(hi + 0.1), yb - 0.1, yf + 0.1, zc, z1 - 0.1, ceiling)
    n = max(2, int(round((yf - yb) / 2.6)))
    for k in range(1, n):
        y = yb + (yf - yb) * k / n
        box(s, X(-hi - 0.06), X(hi + 0.06), y - 0.18, y + 0.18, zc - 0.4, zc + 0.05, ceiling)
    # architrave of the door, outside; leaves folded back into the room
    w = min(0.5, door[0] * 0.14)
    for sx in (-1, 1):
        a, b = sorted((X(sx * dw), X(sx * (dw + w))))
        box(s, a, b, y1 - 0.08, y1 + 0.14, z0 - 0.05, z0 + dh + 0.02, trim)
        a, b = sorted((X(sx * (dw + 0.02)), X(sx * (dw + 0.14))))
        box(s, a, b, yf - dw, yf + 0.04, z0 + 0.08, z0 + dh - 0.05, leaf)
    box(s, X(-dw - w - 0.12), X(dw + w + 0.12), y1 - 0.1, y1 + 0.24, z0 + dh, z0 + dh + w + 0.08, trim)
    # columns along the sides under a ledge
    if cols:
        h = col_h or (zc - z0) * 0.55
        for sx in (-1, 1):
            x = X(sx * (hi - col_d * 1.3))
            for k in range(cols):
                y = yb + (yf - yb) * (k + 0.5) / cols
                box(s, x - col_d * 0.7, x + col_d * 0.7, y - col_d * 0.7, y + col_d * 0.7, z0, z0 + 0.3, trim)
                drum(s, x, y, col_d / 2, col_d * 0.44, z0 + 0.28, z0 + h - 0.4, trim)
                box(s, x - col_d * 0.65, x + col_d * 0.65, y - col_d * 0.65, y + col_d * 0.65, z0 + h - 0.45, z0 + h + 0.02, trim)
            a, b = sorted((X(sx * (hi + 0.1)), x - sx * col_d * 0.75))
            box(s, a, b, yb - 0.08, yf + 0.08, z0 + h, z0 + h + 0.7, trim)
    # the cult image on its base
    if image:
        ih = image_h or min(4.5, (zc - z0) * 0.42)
        bh, bw = min(1.6, ih * 0.4), ih * 0.42
        yc = yb + ih * 0.5 + 0.25
        box(s, X(-bw), X(bw), yc - ih * 0.42, yc + ih * 0.42, z0, z0 + bh, trim)
        box(s, X(-bw - 0.12), X(bw + 0.12), yc - ih * 0.42 - 0.12, yc + ih * 0.42 + 0.12, z0 + bh - 0.02, z0 + bh + 0.16, trim)
        enthroned(s, X(0.0), yc - 0.02 * ih, z0 + bh + 0.14, ih, image, throne)


def round_room(s, cx, cy, r, z0, z1, door, t=0.6, wall='marble', inner=None, floor='marble', ceiling='timber', trim='marble', leaf='bronze',
               image='marble', throne='marble', image_h=None, n=20):
    """The cella of a round temple: outer radius `r` round (cx, cy), z0 to z1, its door (width, height) towards +Y, open.
    `n`: straight pieces of wall round the ring. The rest as in room()."""
    f = _face(s)
    inner = inner or wall
    ri, rc = r - t, r - 0.6 * t                      # the lining, and the inner face of the wall proper (see room())
    dw, dh = door[0] / 2, door[1]
    a0 = math.asin(dw / r)                            # the doorway takes this angle either side of +Y
    P = lambda rad, a, z: (cx + rad * math.sin(a), cy + rad * math.cos(a), z)      # a from +Y, clockwise seen from above
    arc = [a0 + (2 * math.pi - 2 * a0) * i / n for i in range(n + 1)]
    for a, b in zip(arc, arc[1:]):
        m = (a + b) / 2
        out = (math.sin(m), math.cos(m), 0)
        back = (-out[0], -out[1], 0)
        f([P(r, a, z0), P(r, b, z0), P(r, b, z1), P(r, a, z1)], out, wall)
        f([P(rc, a, z0), P(rc, b, z0), P(rc, b, z1), P(rc, a, z1)], back, inner)
        f([P(rc, a, z1), P(rc, b, z1), P(r, b, z1), P(r, a, z1)], (0, 0, 1), wall)
        f([P(rc, a, z0), P(rc, b, z0), P(r, b, z0), P(r, a, z0)], (0, 0, -1), wall)
        f([P(ri, a, z0), P(ri, b, z0), P(ri, b, z1 - 0.05), P(ri, a, z1 - 0.05)], back, inner)
    for a, sg in ((arc[0], -1), (arc[-1], 1)):        # the jambs, looking into the doorway, and the lining's edge
        look = (sg * math.cos(a), -sg * math.sin(a), 0)
        f([P(rc, a, z0), P(r, a, z0), P(r, a, z1), P(rc, a, z1)], look, wall)
        f([P(ri, a, z0), P(rc, a, z0), P(rc, a, z1 - 0.05), P(ri, a, z1 - 0.05)], look, inner)
    y1, yf = cy + r * math.cos(a0), cy + ri * math.cos(a0)
    box(s, cx - dw - 0.04, cx + dw + 0.04, yf + 0.03, y1 - 0.03, z0 + dh, z1 - 0.02, inner)
    drum(s, cx, cy, ri + 0.1, ri + 0.1, z0 - 0.15, z0 + 0.06, floor, n)
    box(s, cx - dw - 0.04, cx + dw + 0.04, yf - 0.1, y1 - 0.04, z0 - 0.15, z0 + 0.08, trim)
    zc = z1 - 0.4
    drum(s, cx, cy, ri + 0.1, ri + 0.1, zc, z1 - 0.1, ceiling, n)
    w = min(0.4, door[0] * 0.14)
    for sx in (-1, 1):
        a, b = sorted((cx + sx * (dw - 0.02), cx + sx * (dw + w)))
        box(s, a, b, y1 - 0.3, y1 + 0.14, z0 - 0.05, z0 + dh + 0.02, trim)
        a, b = sorted((cx + sx * (dw - 0.14), cx + sx * (dw - 0.02)))
        box(s, a, b, yf - dw, yf + 0.04, z0 + 0.08, z0 + dh - 0.05, leaf)
    box(s, cx - dw - w - 0.1, cx + dw + w + 0.1, y1 - 0.3, y1 + 0.22, z0 + dh, z0 + dh + w + 0.06, trim)
    for hx, hy in ((1.0, 0.4), (0.4, 1.0), (0.74, 0.74)):
        box(s, cx - ri * hx - 0.02, cx + ri * hx + 0.02, cy - ri * hy - 0.02, cy + ri * hy + 0.02, z0 - 0.02, z1, ROOM)
    if image:
        ih = image_h or min(4.0, (zc - z0) * 0.42)
        bh, bw = min(1.4, ih * 0.4), ih * 0.42
        yc = cy - ri + ih * 0.42 + 0.9
        box(s, cx - bw, cx + bw, yc - ih * 0.42, yc + ih * 0.42, z0, z0 + bh, trim)
        enthroned(s, cx, yc - 0.02 * ih, z0 + bh - 0.02, ih, image, throne)
