"""Fixed decoration of rich rooms: marble veneer, wall painting, coffered ceilings, cut-marble floors, statues, fountains.

Not a build script. First used by the palace on the Palatine (lm-0015_domus_augustana_et_flavia_build.py). Works with any Sink that
has `add(points, direction to face, palette key)`, like lm_halls.py. Frame: X right, Y the model's front, Z up, 1 unit = 1 m.
A wall is named by a `Face`: the plane one looks at, with u along it and z up. What is put on a wall stands 2 to 12 cm proud of it.
The converter keeps whole centimetres, so layers lie at least one apart. All patterns are inventions in the manner of the period (grade D) unless the caller says otherwise.
"""
import math

import lm_halls as H

FLOOR = 0.05              # a laid floor lies this far over the rough floor of the shell


class Face:
    """A wall as one sees it: `axis` it runs along, its plane `c`, the side `look` (+1 or -1) it faces, its floor `z`."""
    def __init__(f, axis, c, look, z=0.0):
        f.axis, f.c, f.look, f.z = axis, c, look, z
        f.n = (0, look, 0) if axis == 'x' else (look, 0, 0)

    def at(f, d=0.0):
        v = f.c + f.look * d
        return (lambda u, z: (u, v, f.z + z)) if f.axis == 'x' else (lambda u, z: (v, u, f.z + z))

    def quad(f, s, u0, u1, z0, z1, d, mat):
        P = f.at(d)
        s.add([P(u0, z0), P(u1, z0), P(u1, z1), P(u0, z1)], f.n, mat)

    def poly(f, s, pts, d, mat):
        P = f.at(d)
        s.add([P(u, z) for u, z in pts], f.n, mat)

    def ledge(f, s, u0, u1, z0, z1, d, mat):
        """A moulding: a bar along the wall, `d` proud, closed but for its back."""
        P, Q = f.at(d), f.at(0.0)
        f.quad(s, u0, u1, z0, z1, d, mat)
        s.add([P(u0, z1), P(u1, z1), Q(u1, z1), Q(u0, z1)], (0, 0, 1), mat)
        s.add([P(u0, z0), P(u1, z0), Q(u1, z0), Q(u0, z0)], (0, 0, -1), mat)
        along = (1, 0, 0) if f.axis == 'x' else (0, 1, 0)
        for u, k in ((u0, -1), (u1, 1)):
            s.add([P(u, z0), Q(u, z0), Q(u, z1), P(u, z1)], tuple(k * c for c in along), mat)


def faces(room, z=0.0):
    """The four walls of a rectangular room (x0, x1, y0, y1), seen from inside: n, k, r, l (+Y, -Y, +X, -X), each with its two ends."""
    x0, x1, y0, y1 = room[:4]
    return {'n': (Face('x', y1, -1, z), x0, x1), 'k': (Face('x', y0, 1, z), x0, x1), 'r': (Face('y', x1, -1, z), y0, y1), 'l': (Face('y', x0, 1, z), y0, y1)}


def runs(u0, u1, holes, z0, z1):
    """What is left of u0..u1 beside the holes that reach into the band z0..z1."""
    out, cur = [], u0
    for a, b in sorted((h[0], h[1]) for h in holes if h[2] < z1 and h[3] > z0):
        if a - cur > 0.02:
            out.append((cur, a))
        cur = max(cur, b)
    if u1 - cur > 0.02:
        out.append((cur, u1))
    return out


def band(s, f, u0, u1, z0, z1, d, mat, holes=()):
    for a, b in runs(u0, u1, holes, z0, z1):
        f.quad(s, a, b, z0, z1, d, mat)


def ledge(s, f, u0, u1, z0, z1, d, mat, holes=()):
    for a, b in runs(u0, u1, holes, z0, z1):
        f.ledge(s, a, b, z0, z1, d, mat)


def veneer(s, f, u0, u1, h, holes=(), base='marble_pavonazzetto', field='marble', frame='marble_giallo', slab=('marble_cipollino', 'porphyry'), pitch=2.4, cornice='marble', dado=1.1):
    """A wall faced with marble to the height h: plinth, dado, tall slabs in frames of another colour, a cornice."""
    m = [(a - 0.12, b + 0.12, c, d + 0.12) for a, b, c, d in (q[:4] for q in holes)]
    band(s, f, u0, u1, 0.0, dado, 0.05, base, m)
    ledge(s, f, u0, u1, dado, dado + 0.12, 0.1, 'marble', m)
    top = h - 0.55
    band(s, f, u0, u1, dado + 0.12, top, 0.03, field, m)
    n = 0
    for a, b in runs(u0, u1, m, dado, top):
        k = max(1, int(round((b - a) / pitch)))
        w = (b - a) / k
        if w < 0.6:
            continue
        for i in range(k):
            x0, x1, z0, z1 = a + w * i + 0.16, a + w * (i + 1) - 0.16, dado + 0.32, top - 0.2
            f.quad(s, x0, x1, z0, z1, 0.05, frame)
            f.quad(s, x0 + 0.13, x1 - 0.13, z0 + 0.13, z1 - 0.13, 0.07, slab[n % len(slab)])
            n += 1
    ledge(s, f, u0, u1, top, h - 0.2, 0.08, frame, m)
    ledge(s, f, u0, u1, h - 0.2, h, 0.22, cornice, m)
    trims(s, f, holes)


def trims(s, f, holes, mat='marble', w=0.3):
    """Marble frames round the openings of a wall."""
    for q in holes:
        a, b, sill, head = q[:4]
        if len(q) > 4 and q[4]:
            continue
        f.ledge(s, a - w, a, sill, head, 0.13, mat)
        f.ledge(s, b, b + w, sill, head, 0.13, mat)
        f.ledge(s, a - w - 0.08, b + w + 0.08, head, head + w + 0.05, 0.2, mat)


def candelabrum(s, f, u, z0, z1, mat='stucco_ochre'):
    """A painted stem with leaves, the thin columns of late wall painting."""
    f.quad(s, u - 0.03, u + 0.03, z0, z1, 0.03, mat)
    n = int((z1 - z0) / 0.55)
    for i in range(n):
        z = z0 + 0.3 + 0.55 * i
        f.poly(s, [(u, z), (u + 0.14, z + 0.13), (u, z + 0.1), (u - 0.14, z + 0.13)], 0.04, mat)


def fresco(s, f, u0, u1, h, holes=(), dado='painted_black', fields=('painted_red', 'stucco_ochre'), top='stucco_white', pitch=2.3, seed=0):
    """A painted wall: a dark dado, coloured fields with a thin border and a small picture, slight columns between, a light upper zone."""
    m = [(a - 0.05, b + 0.05, c, d + 0.05) for a, b, c, d in (q[:4] for q in holes)]
    zd, zt = 0.95, h * 0.72
    band(s, f, u0, u1, 0.0, zd, 0.02, dado, m)
    band(s, f, u0, u1, zd, zd + 0.08, 0.03, 'stucco_white', m)
    band(s, f, u0, u1, zt, h, 0.02, top, m)
    band(s, f, u0, u1, zt, zt + 0.12, 0.03, 'painted_green', m)
    n = seed
    for a, b in runs(u0, u1, m, zd, zt):
        k = max(1, int(round((b - a) / pitch)))
        w = (b - a) / k
        for i in range(k):
            x0, x1, z0, z1 = a + w * i, a + w * (i + 1), zd + 0.08, zt
            f.quad(s, x0, x1, z0, z1, 0.02, fields[n % len(fields)])
            if w > 1.0:
                e, t = 0.17, 0.03
                for q in ((x0 + e, x1 - e, z0 + e, z0 + e + t), (x0 + e, x1 - e, z1 - e - t, z1 - e), (x0 + e, x0 + e + t, z0 + e + t, z1 - e - t), (x1 - e - t, x1 - e, z0 + e + t, z1 - e - t)):
                    f.quad(s, *q, 0.03, 'stucco_white')
                vignette(s, f, (x0 + x1) / 2, (z0 + z1) / 2 + 0.1, min(0.95, w * 0.42), n)
            if i:
                candelabrum(s, f, x0, z0, z1)
            n += 1
    for a, b in runs(u0, u1, m, zt, h):              # slight painted architecture in the upper zone
        k = max(1, int((b - a) / 1.5))
        for i in range(k):
            u = a + (b - a) * (i + 0.5) / k
            for d in (-0.32, 0.32):
                f.quad(s, u + d - 0.02, u + d + 0.02, zt + 0.12, h - 0.35, 0.03, 'painted_red')
            f.poly(s, [(u - 0.42, h - 0.35), (u + 0.42, h - 0.35), (u, h - 0.14)], 0.03, 'stucco_ochre')


def vignette(s, f, u, z, w, n):
    """A small framed picture: a landscape with a shrine, a bird or a figure."""
    q = w * 0.8
    f.quad(s, u - w / 2, u + w / 2, z - q / 2, z + q / 2, 0.03, 'painted_black')
    f.quad(s, u - w / 2 + 0.04, u + w / 2 - 0.04, z - q / 2 + 0.04, z + q / 2 - 0.04, 0.04, 'painted_blue' if n % 3 else 'stucco_white')
    if n % 3 == 0:
        painted_figure(s, f, u, z - q / 2 + 0.07, q - 0.16, 'painted_red', d=0.05)
        return
    f.quad(s, u - w / 2 + 0.04, u + w / 2 - 0.04, z - q / 2 + 0.04, z - q * 0.15, 0.05, 'painted_green')
    if n % 3 == 1:                                    # a round shrine among trees
        for d in (-0.1, 0.0, 0.1):
            f.quad(s, u + (d - 0.015) * w, u + (d + 0.015) * w, z - q * 0.2, z + q * 0.12, 0.06, 'marble')
        f.poly(s, [(u - 0.16 * w, z + q * 0.12), (u + 0.16 * w, z + q * 0.12), (u, z + q * 0.27)], 0.06, 'terracotta')
        f.poly(s, [(u + 0.27 * w, z - q * 0.2), (u + 0.37 * w, z - q * 0.05), (u + 0.32 * w, z + q * 0.2), (u + 0.24 * w, z)], 0.06, 'painted_black')
    else:                                             # a bird on a branch
        f.poly(s, [(u - 0.2 * w, z - 0.02), (u - 0.02 * w, z - q * 0.13), (u + 0.14 * w, z + 0.02), (u + 0.05 * w, z + q * 0.14), (u - 0.05 * w, z + q * 0.1)], 0.06, 'stucco_white')
        f.poly(s, [(u + 0.09 * w, z + q * 0.07), (u + 0.24 * w, z + q * 0.12), (u + 0.09 * w, z + q * 0.16)], 0.06, 'terracotta')


SKIN = 'terracotta'


def painted_figure(s, f, u, z, h, tunic='stucco_white', hold=None, d=0.03, turn=1):
    """A standing servant painted on the wall, `h` tall: short tunic with two stripes, shoes, one hand out with what it holds."""
    k = h / 1.7
    Q = lambda pts, e, m: f.poly(s, [(u + turn * a * k, z + b * k) for a, b in pts], d + e, m)
    for a in (-0.1, 0.09):
        Q([(a - 0.045, 0.06), (a + 0.045, 0.06), (a + 0.055, 0.62), (a - 0.055, 0.62)], 0, SKIN)
        Q([(a - 0.05, 0.0), (a + 0.09, 0.0), (a + 0.05, 0.09), (a - 0.05, 0.09)], 0.01, 'painted_black')
    Q([(-0.24, 0.55), (0.24, 0.55), (0.16, 1.0), (0.21, 1.4), (-0.21, 1.4), (-0.16, 1.0)], 0.01, tunic)
    for a in (-0.09, 0.09):
        Q([(a - 0.018, 0.56), (a + 0.018, 0.56), (a + 0.018, 1.39), (a - 0.018, 1.39)], 0.02, 'porphyry')
    Q([(-0.21, 1.38), (-0.15, 1.2), (-0.26, 0.86), (-0.33, 0.9)], 0.01, SKIN)
    Q([(0.19, 1.38), (0.14, 1.22), (0.37, 1.02), (0.42, 1.1)], 0.01, SKIN)
    Q([(-0.04, 1.38), (0.04, 1.38), (0.04, 1.46), (-0.04, 1.46)], 0, SKIN)
    Q([(0.105 * math.cos(math.pi * i / 4), 1.56 + 0.13 * math.sin(math.pi * i / 4)) for i in range(8)], 0.01, SKIN)
    Q([(0.115 * math.cos(math.pi * i / 6), 1.6 + 0.1 * math.sin(math.pi * i / 6)) for i in range(7)], 0.02, 'painted_black')
    if hold == 'staff':
        Q([(0.39, 0.1), (0.42, 0.1), (0.42, 1.75), (0.39, 1.75)], 0.02, 'timber')
    elif hold == 'wreath':
        n = 10
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            Q([(0.42 + r * math.cos(t), 1.14 + r * math.sin(t)) for r, t in ((0.09, a), (0.14, a), (0.14, b), (0.09, b))], 0.02, 'painted_green')
    elif hold == 'box':
        Q([(0.28, 1.06), (0.54, 1.06), (0.54, 1.22), (0.28, 1.22)], 0.02, 'timber')
    elif hold == 'scroll':
        Q([(0.33, 1.05), (0.51, 1.05), (0.51, 1.11), (0.33, 1.11)], 0.02, 'mosaic')


def aedicula(s, f, u, z, w, h, mat='stucco_ochre', d=0.03):
    """A painted frame: two thin columns and a gable."""
    for a in (u - w / 2, u + w / 2 - 0.07):
        f.quad(s, a, a + 0.07, z, z + h, d, mat)
    f.quad(s, u - w / 2 - 0.08, u + w / 2 + 0.08, z + h, z + h + 0.09, d, mat)
    f.poly(s, [(u - w / 2 - 0.08, z + h + 0.09), (u + w / 2 + 0.08, z + h + 0.09), (u, z + h + 0.38)], d, 'painted_red')


# ------------------------------------------------------------------ ceilings and floors

def coffers(s, x0, x1, y0, y1, z, nx, ny, beam='bronze_gilt', field='painted_blue', boss='bronze_gilt', w=0.42, deep=0.45):
    """A coffered ceiling at height z (its deepest face): a grid of beams hanging `deep` below it, a boss in each field."""
    H.flat(s, x0, x1, y0, y1, z, field, -1)
    cx, cy = (x1 - x0) / nx, (y1 - y0) / ny
    for i in range(nx + 1):
        x = x0 + cx * i
        a, b = max(x0, x - w / 2), min(x1, x + w / 2)
        H.box(s, a, b, y0, y1, z - deep, z, beam, 'b' + ('l' if i else '') + ('r' if i < nx else ''))
    for j in range(ny + 1):
        y = y0 + cy * j
        a, b = max(y0, y - w / 2), min(y1, y + w / 2)
        for i in range(nx):
            p, q = x0 + cx * i + w / 2, x0 + cx * (i + 1) - w / 2
            H.box(s, p, q, a, b, z - deep + 0.03, z, beam, 'b' + ('k' if j else '') + ('f' if j < ny else ''))
    if boss:
        for i in range(nx):
            for j in range(ny):
                x, y, r = x0 + cx * (i + 0.5), y0 + cy * (j + 0.5), min(cx, cy) * 0.2
                s.add([(x + r * math.cos(math.pi * k / 4), y + r * math.sin(math.pi * k / 4), z - 0.06) for k in range(8)], (0, 0, -1), boss)


def sectile(s, x0, x1, y0, y1, step=2.0, ground='marble', a='marble_giallo', b='marble_pavonazzetto', c='porphyry', d='serpentine', edge=0.6, border='serpentine', z=0.0, disc=True, plain=False):
    """A floor of cut marble: a border, then squares with a turned square or a disc in them, one after the other. `plain`: squares within squares only."""
    z += FLOOR
    H.flat(s, x0, x1, y0, y1, z, border)
    X0, X1, Y0, Y1 = x0 + edge, x1 - edge, y0 + edge, y1 - edge
    H.flat(s, X0, X1, Y0, Y1, z + 0.02, ground)
    nx, ny = max(1, int(round((X1 - X0) / step))), max(1, int(round((Y1 - Y0) / step)))
    wx, wy = (X1 - X0) / nx, (Y1 - Y0) / ny
    for i in range(nx):
        for j in range(ny):
            cx, cy, o = X0 + wx * (i + 0.5), Y0 + wy * (j + 0.5), (i + j) % 2
            p, q = wx * 0.43, wy * 0.43
            H.flat(s, cx - p, cx + p, cy - q, cy + q, z + 0.04, a if o else b)
            if plain:
                H.flat(s, cx - p * 0.66, cx + p * 0.66, cy - q * 0.66, cy + q * 0.66, z + 0.06, c if o else d)
                H.flat(s, cx - p * 0.4, cx + p * 0.4, cy - q * 0.4, cy + q * 0.4, z + 0.08, b if o else a)
            elif o and disc:
                s.add([(cx + p * 0.82 * math.cos(math.pi * (k + 0.5) / 4), cy + q * 0.82 * math.sin(math.pi * (k + 0.5) / 4), z + 0.06) for k in range(8)], (0, 0, 1), c)
            else:
                s.add([(cx - p, cy, z + 0.06), (cx, cy - q, z + 0.06), (cx + p, cy, z + 0.06), (cx, cy + q, z + 0.06)], (0, 0, 1), ground if disc else c)
                H.flat(s, cx - p * 0.3, cx + p * 0.3, cy - q * 0.3, cy + q * 0.3, z + 0.08, d)


def mosaic(s, x0, x1, y0, y1, z=0.0, step=1.2):
    """A black and white floor: a white field, a black band round it and a net of small black lozenges."""
    z += FLOOR
    H.flat(s, x0, x1, y0, y1, z, 'mosaic')
    for a, b, c, d in ((x0 + 0.3, x1 - 0.3, y0 + 0.3, y0 + 0.45), (x0 + 0.3, x1 - 0.3, y1 - 0.45, y1 - 0.3), (x0 + 0.3, x0 + 0.45, y0 + 0.45, y1 - 0.45), (x1 - 0.45, x1 - 0.3, y0 + 0.45, y1 - 0.45)):
        H.flat(s, a, b, c, d, z + 0.02, 'mosaic_dark')
    nx, ny = max(1, int((x1 - x0 - 1.2) / step)), max(1, int((y1 - y0 - 1.2) / step))
    for i in range(nx):
        for j in range(ny):
            cx, cy, r = x0 + (x1 - x0) * (i + 0.5) / nx, y0 + (y1 - y0) * (j + 0.5) / ny, 0.16
            s.add([(cx - r, cy, z + 0.02), (cx, cy - r, z + 0.02), (cx + r, cy, z + 0.02), (cx, cy + r, z + 0.02)], (0, 0, 1), 'mosaic_dark')


# ------------------------------------------------------------------ curved walls

def curved(s, pts, c, z0, z1, mat, d=0.03, inset=0.0):
    """A strip of colour along a curved wall whose plan is the open line `pts`, `d` proud of it towards the point `c`; `inset` leaves
    that much free at both ends of each flat piece, so that it reads as a row of slabs."""
    for a, b in zip(pts, pts[1:]):
        l = math.dist(a, b)
        e, m = ((b[0] - a[0]) / l, (b[1] - a[1]) / l), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        t = (-e[1], e[0])
        if t[0] * (c[0] - m[0]) + t[1] * (c[1] - m[1]) < 0:
            t = (-t[0], -t[1])
        P = lambda u, z: (m[0] + e[0] * u + t[0] * d, m[1] + e[1] * u + t[1] * d, z)
        h = l / 2 - inset
        s.add([P(-h, z0), P(h, z0), P(h, z1), P(-h, z1)], (*t, 0), mat)


def apse_marble(s, pts, c, z, h, dado, slab, frame='marble_giallo'):
    """The curved wall of an apse faced like `veneer`: dado, slabs in frames, a gilt band at the springing h."""
    curved(s, pts, c, z, z + 1.1, dado, 0.03)
    curved(s, pts, c, z + 1.35, z + h - 0.7, frame, 0.03, 0.12)
    curved(s, pts, c, z + 1.5, z + h - 0.85, slab, 0.05, 0.24)
    curved(s, pts, c, z + h - 0.4, z + h, 'bronze_gilt', 0.05)

def conch(s, cx, y0, way, half, deep, spring, wall, dome, n=8, z=0.0, rings=4, floor=None):
    """An apse in a wall: the opening is `2 * half` wide at y0 and arched, its crown at spring + half; the apse goes `deep` in the
    direction `way` (+1 or -1 along Y) on the curve of a circle and closes in a half dome. Returns the plan of its wall."""
    P = [(half * math.cos(math.pi - math.pi * i / n), deep * math.sin(math.pi * i / n)) for i in range(n + 1)]
    at = lambda q, k, h: (cx + q[0] * k, y0 + way * q[1] * k, z + h)
    for p, q in zip(P, P[1:]):
        look = (-(p[0] + q[0]) / 2, -way * (p[1] + q[1]) / 2, 0)
        s.add([at(p, 1, 0), at(q, 1, 0), at(q, 1, spring), at(p, 1, spring)], look, wall)
        for r in range(rings):
            a, b = math.pi / 2 * r / rings, math.pi / 2 * (r + 1) / rings
            k0, k1, h0, h1 = math.cos(a), math.cos(b), spring + half * math.sin(a), spring + half * math.sin(b)
            pts = [at(p, k0, h0), at(q, k0, h0), at(q, k1, h1), at(p, k1, h1)] if r < rings - 1 else [at(p, k0, h0), at(q, k0, h0), at((0, 0), 1, h1)]
            s.add(pts, (look[0], look[1], -half * (math.sin(a) + 0.2)), dome)
    if floor:
        s.add([at(p, 1, 0) for p in P], (0, 0, 1), floor)
    return [(cx + p[0], y0 + way * p[1]) for p in P]


def ring_room(s, pts, z0, z1, mat, doors=(), arched=False):
    """The inside of a room whose plan is the polygon `pts` (counter-clockwise): one upright face to each side. `doors` maps the
    number of a side to its openings, (from, to, sill, head[, round]) measured from the middle of the side."""
    doors = dict(doors)
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        l = math.hypot(bx - ax, by - ay)
        d, m = ((bx - ax) / l, (by - ay) / l), ((ax + bx) / 2, (ay + by) / 2)
        P = lambda u, z, m=m, d=d: (m[0] + d[0] * u, m[1] + d[1] * u, z)
        H.pane(s, P, (mx - m[0], my - m[1], 0), -l / 2, l / 2, z0, z1, doors.get(i, []), mat)


def passage(s, x0, x1, y0, y1, z0, z1, along, mat, floor=None):
    """The sides, floor and soffit of an opening cut straight through a thick wall, running along 'x' or 'y'."""
    if along == 'y':
        s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (1, 0, 0), mat)
        s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (-1, 0, 0), mat)
    else:
        s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, 1, 0), mat)
        s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, -1, 0), mat)
    H.flat(s, x0, x1, y0, y1, z1, mat, -1)
    H.flat(s, x0, x1, y0, y1, z0 + 0.02, floor or mat)


def ngon(cx, cy, apothem, n=8, turn=0.5):
    r = apothem / math.cos(math.pi / n)
    return [(cx + r * math.cos(2 * math.pi * (i - turn) / n), cy + r * math.sin(2 * math.pi * (i - turn) / n)) for i in range(n)]


def oval(cx, cy, rx, ry, n=20):
    return [(cx + rx * math.cos(2 * math.pi * (i + 0.5) / n), cy + ry * math.sin(2 * math.pi * (i + 0.5) / n)) for i in range(n)]


def vault_to(s, pts, z0, z1, mat, eye=0.0, rings=4):
    """A vault over the polygon `pts`, rising from z0 to z1 in as many folds as it has sides, seen from below; open at the top within
    `eye` (a share of the plan)."""
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    end = math.acos(eye) if eye else math.pi / 2
    R = [(math.cos(end * i / rings), z0 + (z1 - z0) * math.sin(end * i / rings) / math.sin(end)) for i in range(rings + 1)]
    at = lambda p, r: (mx + (p[0] - mx) * r[0], my + (p[1] - my) * r[0], r[1])
    for i in range(n):
        p, q = pts[i], pts[(i + 1) % n]
        look = (mx - (p[0] + q[0]) / 2, my - (p[1] + q[1]) / 2)
        for a, b in zip(R, R[1:]):
            s.add([at(p, a), at(q, a), at(q, b), at(p, b)] if b[0] > 1e-6 else [at(p, a), at(q, a), (mx, my, b[1])], (look[0], look[1], -2.0), mat)


# ------------------------------------------------------------------ water

def rim(s, outer, inner, z0, z1, mat, water=None, wz=0.0):
    """A kerb between two like polygons, and the water inside it."""
    n = len(outer)
    mx, my = sum(p[0] for p in outer) / n, sum(p[1] for p in outer) / n
    for i in range(n):
        a, b, c, d = outer[i], outer[(i + 1) % n], inner[(i + 1) % n], inner[i]
        out = ((a[0] + b[0]) / 2 - mx, (a[1] + b[1]) / 2 - my, 0)
        s.add([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], out, mat)
        s.add([(*d, z0), (*c, z0), (*c, z1), (*d, z1)], (-out[0], -out[1], 0), mat)
        s.add([(*a, z1), (*b, z1), (*c, z1), (*d, z1)], (0, 0, 1), mat)
    if water:
        s.add([(*p, wz) for p in inner], (0, 0, 1), water)


def prism(s, pts, z0, z1, mat, top=None, bottom=False):
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        s.add([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], ((a[0] + b[0]) / 2 - mx, (a[1] + b[1]) / 2 - my, 0), mat)
    s.add([(*p, z1) for p in pts], (0, 0, 1), top or mat)
    if bottom:
        s.add([(*p, z0) for p in pts], (0, 0, -1), mat)


def pelta(s, cx, cy, r, way, z0, z1, mat, top, n=8):
    """A crescent shield in plan, its hollow side towards `way` (degrees): three bays of its edge cut in, as on the fountain of the
    sunken court. Drawn as strips between the outer and the inner curve."""
    c, t = math.cos(math.radians(way)), math.sin(math.radians(way))
    W = lambda p: (cx + p[0] * c - p[1] * t, cy + p[0] * t + p[1] * c)
    out = [(-r * math.sin(math.pi * i / n), r * math.cos(math.pi * i / n)) for i in range(n + 1)]                       # the round back
    q = r / 2
    inn = []
    for i in range(n + 1):                                                                                          # two small bays with a point between
        y = r - 2 * r * i / n
        m = q if y >= 0 else -q
        inn.append((-0.62 * math.sqrt(max(0.0, q * q - (y - m) ** 2)), y))
    for i in range(n):
        a, b, p, d = W(out[i]), W(out[i + 1]), W(inn[i + 1]), W(inn[i])
        ring_ = [a, b, p, d]
        ring_ = [v for k, v in enumerate(ring_) if math.dist(v, ring_[k - 1]) > 1e-6]
        if len(ring_) < 3:
            continue
        s.add([(*v, z1) for v in ring_], (0, 0, 1), top)
        mo, mi = W(((out[i][0] + out[i + 1][0]) / 2, (out[i][1] + out[i + 1][1]) / 2)), W(((inn[i][0] + inn[i + 1][0]) / 2, (inn[i][1] + inn[i + 1][1]) / 2))
        s.add([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], (mo[0] - cx, mo[1] - cy, 0), mat)
        s.add([(*d, z0), (*p, z0), (*p, z1), (*d, z1)], (mi[0] - mo[0], mi[1] - mo[1], 0), mat)


# ------------------------------------------------------------------ statues

def limb(s, p, q, r0, r1, mat, n=6, flat=1.0, cap=True):
    """A tapering round between two points; `flat` below 1 makes it thinner from front to back (along Y)."""
    d = [b - a for a, b in zip(p, q)]
    l = math.sqrt(sum(c * c for c in d))
    d = [c / l for c in d]
    e = (0.0, 1.0, 0.0) if abs(d[1]) < 0.8 else (0.0, 0.0, 1.0)
    u = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]
    k = math.sqrt(sum(c * c for c in u))
    u = [c / k for c in u]
    v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
    P = lambda o, r, i: tuple(o[j] + r * (math.cos(2 * math.pi * i / n) * u[j] + flat * math.sin(2 * math.pi * i / n) * v[j]) for j in range(3))
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        s.add([P(p, r0, i), P(p, r0, i + 1), P(q, r1, i + 1), P(q, r1, i)], tuple(math.cos(a) * u[j] + math.sin(a) * v[j] for j in range(3)), mat)
    if cap:
        s.add([P(q, r1, i) for i in range(n)], tuple(d), mat)
        s.add([P(p, r0, i) for i in range(n)], tuple(-c for c in d), mat)


def head(s, x, y, z, k, mat, hair=None, beard=False):
    n = 8
    R = [(0.05, 0.0), (0.095, 0.05), (0.115, 0.13), (0.1, 0.21), (0.05, 0.26)]
    P = lambda r, h, i: (x + k * r * math.cos(2 * math.pi * i / n), y + k * r * 1.12 * math.sin(2 * math.pi * i / n), z + k * h)
    for (r0, h0), (r1, h1) in zip(R, R[1:]):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            s.add([P(r0, h0, i), P(r0, h0, i + 1), P(r1, h1, i + 1), P(r1, h1, i)], (math.cos(a), math.sin(a), 2 * (r0 - r1)), hair if hair and h0 > 0.12 else mat)
    s.add([P(0.05, 0.26, i) for i in range(n)], (0, 0, 1), hair or mat)
    H.box(s, x - 0.018 * k, x + 0.018 * k, y + 0.1 * k, y + 0.15 * k, z + 0.09 * k, z + 0.15 * k, mat, 'ftblr')           # nose
    if beard:
        H.box(s, x - 0.06 * k, x + 0.06 * k, y + 0.06 * k, y + 0.14 * k, z - 0.05 * k, z + 0.06 * k, mat, 'fkblr')


def person(s, x, y, z, h, mat, kind='draped', deg=0.0, cloth=None):
    """A statue facing its local +Y, `h` tall. kind: draped, toga, nude, hercules, bacchus, cuirass, victory, venus."""
    t = H.Turned(s, x, y, deg)
    k = h / 1.8
    Z = lambda v: z + v * k
    L = lambda p, q, a, b, m=mat, n=6, flat=1.0: limb(t, (p[0] * k, p[1] * k, Z(p[2])), (q[0] * k, q[1] * k, Z(q[2])), a * k, b * k, m, n, flat)
    cloth = cloth or mat
    bare = kind in ('nude', 'hercules', 'bacchus', 'cuirass')
    wide = 1.35 if kind == 'hercules' else 1.0
    if bare:
        L((0.1, 0.0, 0.0), (0.1, 0.01, 0.48), 0.055 * wide, 0.075 * wide); L((0.1, 0.01, 0.46), (0.09, 0.0, 0.93), 0.07 * wide, 0.11 * wide)
        L((-0.14, -0.08, 0.0), (-0.12, 0.05, 0.48), 0.055 * wide, 0.075 * wide); L((-0.12, 0.05, 0.46), (-0.08, 0.0, 0.93), 0.07 * wide, 0.11 * wide)
        for a, b in ((0.1, 0.03), (-0.14, -0.05)):
            H.box(t, (a - 0.05) * k, (a + 0.05) * k, (b - 0.09) * k, (b + 0.17) * k, Z(0.0), Z(0.07), mat, 'fktlr')
    else:
        L((0, 0, 0.0), (0, 0, 0.98), 0.25, 0.17, cloth, 10, 0.8)
        for i, a in enumerate((-0.15, -0.05, 0.06, 0.16)):                                                          # folds
            L((a, 0.17 - 0.3 * abs(a), 0.0), (a * 0.6, 0.12, 0.95 - 0.1 * (i % 2)), 0.032, 0.02, cloth, 4)
    if kind == 'cuirass':
        L((0, 0, 0.72), (0, 0, 0.98), 0.21, 0.165, cloth, 8, 0.8)
        for i in range(-2, 3):
            H.box(t, (i * 0.07 - 0.03) * k, (i * 0.07 + 0.03) * k, 0.12 * k, 0.17 * k, Z(0.68), Z(0.95), mat, 'fblrt')
    L((0, 0, 0.9), (0, 0, 1.1), 0.165 * wide, 0.15 * wide, mat if bare else cloth, 8, 0.72)
    L((0, 0, 1.08), (0, 0, 1.4), 0.15 * wide, 0.215 * wide, mat if bare else cloth, 8, 0.66)
    L((0, 0, 1.39), (0, 0.01, 1.5), 0.21 * wide, 0.065 * wide, mat if bare else cloth, 8, 0.66)
    L((0, 0.01, 1.47), (0, 0.02, 1.56), 0.06 * wide, 0.055 * wide)
    head(t, 0.0, 0.025 * k, Z(1.53), k * (1.05 if wide > 1 else 1), mat, beard=kind in ('hercules', 'toga'))
    arm = 0.06 * wide
    sh = 0.23 * wide
    if kind == 'hercules':                              # leaning on the club, the lion's skin over it, one hand behind him
        L((-sh, 0, 1.38), (-0.42, -0.02, 1.1), arm, arm * 0.9); L((-0.42, -0.02, 1.12), (-0.48, 0.1, 0.9), arm * 0.9, arm * 0.7)
        L((-0.47, 0.1, 0.0), (-0.45, 0.08, 1.0), 0.13, 0.05, mat, 7)
        L((-0.46, 0.09, 0.45), (-0.45, 0.07, 1.06), 0.17, 0.1, mat, 5)
        L((sh, 0, 1.38), (0.36, -0.1, 1.08), arm, arm * 0.9); L((0.36, -0.1, 1.1), (0.2, -0.22, 0.95), arm * 0.9, arm * 0.7)
    elif kind == 'bacchus':                             # an arm over his head's side with grapes, a small satyr by him
        L((sh, 0, 1.38), (0.44, 0.02, 1.5), arm, arm * 0.9); L((0.43, 0.02, 1.48), (0.4, 0.12, 1.78), arm * 0.8, arm * 0.6)
        L((0.4, 0.12, 1.6), (0.4, 0.12, 1.76), 0.03, 0.08, mat, 6)
        L((-sh, 0, 1.38), (-0.4, 0.02, 1.16), arm, arm * 0.9); L((-0.4, 0.02, 1.18), (-0.5, 0.12, 1.08), arm * 0.8, arm * 0.6)
        L((-0.5, 0.05, 0.0), (-0.5, 0.05, 0.62), 0.1, 0.08, mat, 6); L((-0.5, 0.05, 0.6), (-0.5, 0.05, 0.9), 0.09, 0.13, mat, 6)
        head(t, -0.5 * k, 0.07 * k, Z(0.9), k * 0.72, mat)
        for a in (-0.09, 0.0, 0.09):
            L((a, 0.0, 1.76), (a * 1.5, 0.05, 1.86), 0.035, 0.02, mat, 5)
    else:
        L((-sh, 0, 1.38), (-0.3, 0.0, 1.08), arm, arm * 0.9); L((-0.3, 0.0, 1.1), (-0.27, 0.16, 0.88), arm * 0.85, arm * 0.65)
        if kind in ('cuirass', 'victory'):
            L((sh, 0, 1.38), (0.42, 0.06, 1.36), arm, arm * 0.85); L((0.42, 0.06, 1.35), (0.5, 0.12, 1.66), arm * 0.8, arm * 0.6)
        else:
            L((sh, 0, 1.38), (0.31, 0.02, 1.1), arm, arm * 0.9); L((0.31, 0.02, 1.12), (0.27, 0.27, 1.12), arm * 0.8, arm * 0.6)
        if kind == 'cuirass':
            L((0.5, 0.12, 0.05), (0.5, 0.12, 2.05), 0.016, 0.016, 'bronze_dark', 5)
            L((-0.05, -0.15, 0.5), (0.0, -0.13, 1.42), 0.24, 0.2, cloth, 6, 0.25)
        if kind == 'toga':
            L((0.16, 0.13, 0.5), (-0.17, 0.1, 1.42), 0.07, 0.05, cloth, 5)
            L((-0.3, 0.05, 0.45), (-0.29, 0.03, 1.1), 0.08, 0.06, cloth, 5)
        if kind == 'victory':
            for e in (-1, 1):
                t.add([(0.05 * e * k, -0.14 * k, Z(1.35)), (0.6 * e * k, -0.3 * k, Z(1.75)), (0.5 * e * k, -0.28 * k, Z(0.95)), (0.12 * e * k, -0.16 * k, Z(0.85))], (0, 1, 0), mat)
                t.add([(0.05 * e * k, -0.15 * k, Z(1.35)), (0.6 * e * k, -0.31 * k, Z(1.75)), (0.5 * e * k, -0.29 * k, Z(0.95)), (0.12 * e * k, -0.17 * k, Z(0.85))], (0, -1, 0), mat)
    if kind == 'nude':
        L((0.23, -0.1, 0.0), (0.2, -0.08, 0.75), 0.09, 0.07, mat, 6)                                               # the tree trunk behind the leg


def plinth(s, x, y, z, w, h, mat='marble', cap='marble'):
    H.box(s, x - w, x + w, y - w, y + w, z, z + h - 0.12, mat, 'fklr')
    H.box(s, x - w - 0.07, x + w + 0.07, y - w - 0.07, y + w + 0.07, z + h - 0.13, z + h, cap, 'fktblr')
    H.box(s, x - w - 0.05, x + w + 0.05, y - w - 0.05, y + w + 0.05, z, z + 0.14, cap, 'fktlr')


def statue(s, x, y, deg, base, h, kind='draped', mat='marble', z=0.0, w=0.42):
    plinth(s, x, y, z, w, base)
    person(s, x, y, z + base - 0.01, h, mat, kind, deg)


def bust(s, x, y, deg, z, mat='marble', shaft='marble_cipollino', beard=False):
    """A herm: a head and shoulders on a square shaft."""
    t = H.Turned(s, x, y, deg)
    H.box(t, -0.17, 0.17, -0.14, 0.14, z, z + 1.25, shaft, 'fklr')
    limb(t, (0, 0, z + 1.24), (0, 0, z + 1.48), 0.26, 0.17, mat, 8, 0.6)
    head(t, 0, 0.02, z + 1.52, 1.15, mat, beard=beard)
    limb(t, (0, 0, z + 1.42), (0, 0, z + 1.56), 0.08, 0.07, mat, 6)


# ------------------------------------------------------------------ scratches

def strokes(f, lines, u, z, k):
    """Lines scratched into plaster, `k` metres to a unit, as points in the model for `drawings` in <name>_inside.json: the game
    draws them (world/interiors.js), as the models are written to the centimetre and these lines are finer."""
    P = f.at(0.02)
    return [[P(u + a * k, z + b * k) for a, b in line] for line in lines]
