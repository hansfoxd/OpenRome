"""Carved ornament for the builds of the monuments: fluted columns, leafy capitals, small figures for busy reliefs, spiral bands, scrolls.

Not a build script. As in lm_relief, what belongs on a wall is drawn on one that faces +Y with its face at y = 0; draw it through
`lm_common.Turned` to put it on another. Counts are triangles.
"""
import math

import lm_relief                          # its palette keys
from lm_cella import box, drum
from lm_figures import limb


# ---------------------------------------------------------------- columns
def fluted(s, cx, cy, r0, r1, z0, z1, mat, n=16):
    """A shaft with `n` flutes, closed: 4n triangles and its two ends."""
    P = lambda i, r, z: (cx + r * (1 if i % 2 else 0.9) * math.cos(math.pi * i / n), cy + r * (1 if i % 2 else 0.9) * math.sin(math.pi * i / n), z)
    for i in range(2 * n):
        a = math.pi * (i + 0.5) / n
        s.poly([P(i, r0, z0), P(i + 1, r0, z0), P(i + 1, r1, z1), P(i, r1, z1)], (math.cos(a), math.sin(a), 0), mat)
    s.poly([P(i, r0, z0) for i in range(2 * n)], (0, 0, -1), mat)
    s.poly([P(i, r1, z1) for i in range(2 * n)], (0, 0, 1), mat)


def base(s, cx, cy, r, z0, h, mat, n=10):
    """A square block, two rolls and the hollow between them, `h` high in all. About 110 triangles."""
    box(s, cx - 1.42 * r, cx + 1.42 * r, cy - 1.42 * r, cy + 1.42 * r, z0, z0 + 0.36 * h, mat)
    rings = [(1.3 * r, z0 + 0.34 * h), (1.38 * r, z0 + 0.5 * h), (1.1 * r, z0 + 0.65 * h), (1.18 * r, z0 + 0.84 * h), (1.0 * r, z0 + h)]
    P = lambda q, i, z: (cx + q * math.cos(2 * math.pi * i / n), cy + q * math.sin(2 * math.pi * i / n), z)
    for (ra, za), (rb, zb) in zip(rings, rings[1:]):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            s.poly([P(ra, i, za), P(ra, i + 1, za), P(rb, i + 1, zb), P(rb, i, zb)], (math.cos(a) * (zb - za), math.sin(a) * (zb - za), ra - rb), mat)
    s.poly([P(rings[0][0], i, rings[0][1]) for i in range(n)], (0, 0, -1), mat)
    s.poly([P(rings[-1][0], i, rings[-1][1]) for i in range(n)], (0, 0, 1), mat)


def leaf(s, cx, cy, a, r, z0, h, w, out, mat):
    """One acanthus leaf on a bell of radius r at angle a: it stands up and its tip rolls over. 10 triangles."""
    c, n = math.cos(a), math.sin(a)
    P = lambda d, t, z: (cx + c * d - n * t, cy + n * d + c * t, z0 + z)
    lo, mid, tip = (r - 0.02, w * 0.42, 0.0), (r + out * 0.35, w * 0.5, h * 0.68), (r + out, w * 0.2, h)
    front, up = (c, n, 0.15), (0, 0, 1)
    for p, q in ((lo, mid), (mid, tip)):
        s.poly([P(p[0], -p[1], p[2]), P(p[0], p[1], p[2]), P(q[0], q[1], q[2]), P(q[0], -q[1], q[2])], front if p is lo else (c, n, -0.6), mat)
    back = (r - 0.02, w * 0.3, h * 0.92)
    s.poly([P(tip[0], -tip[1], tip[2]), P(tip[0], tip[1], tip[2]), P(back[0], back[1], back[2]), P(back[0], -back[1], back[2])], up, mat)
    for e in (-1, 1):
        s.poly([P(lo[0], e * lo[1], lo[2]), P(mid[0], e * mid[1], mid[2]), P(tip[0], e * tip[1], tip[2]), P(back[0], e * back[1], back[2])], (-n * e, c * e, 0), mat)


def capital(s, cx, cy, r, z0, h, mat, gilt=None, volutes='big', leaves=8):
    """A leafy capital `h` high on a shaft of radius r: a bell, two rows of leaves, volutes at the corners (small ones for a
    Corinthian capital, big ones for a Composite) and a square top. About 350 triangles."""
    gilt = gilt or mat
    drum(s, cx, cy, r * 0.98, r * 1.2, z0, z0 + 0.86 * h, mat, 12)
    for i in range(leaves):
        leaf(s, cx, cy, 2 * math.pi * (i + 0.5) / leaves, r * 0.99, z0 + 0.03 * h, 0.4 * h, 0.75 * r, 0.24 * r, mat)
        leaf(s, cx, cy, 2 * math.pi * i / leaves, r * 1.03, z0 + 0.22 * h, 0.48 * h, 0.75 * r, 0.32 * r, mat)
    v = (0.27 if volutes == 'big' else 0.19) * r
    for a in (45, 135, 225, 315):
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a))
        d, z = 1.5 * r, z0 + 0.86 * h - v
        limb(s, (cx + c * d - n * 0.13 * r, cy + n * d + c * 0.13 * r, z), (cx + c * d + n * 0.13 * r, cy + n * d - c * 0.13 * r, z), v, v, gilt, 7)
    t = 1.36 * r
    box(s, cx - t, cx + t, cy - t, cy + t, z0 + 0.85 * h, z0 + h, mat)
    for a in (0, 90, 180, 270):                                       # the flower in the middle of each side
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a))
        limb(s, (cx + c * (t - 0.03), cy + n * (t - 0.03), z0 + 0.91 * h), (cx + c * (t + 0.09 * r), cy + n * (t + 0.09 * r), z0 + 0.91 * h), 0.18 * r, 0.1 * r, gilt, 4)


# ---------------------------------------------------------------- reliefs with many figures
def fighter(s, x, z0, h, mat, turn=1, act='march', y=0.02, arms=None, cloak=None, n=5):
    """A small figure in relief, `h` tall, for crowds. act: march (spear on the shoulder), strike (arm raised), fall (on his knees),
    dead (lying), pray (hands out), carry (a load on his shoulder), robe (standing in a long cloak). 40 to 80 triangles.
    With n = 5 the paint of the game takes his head for one; with n = 4 he stays stone."""
    k = h / 1.8
    arms, cloak = arms or mat, cloak or mat

    def L(p, q, a, b, m=mat, e=4):
        limb(s, (x + turn * p[0] * k, y + p[1] * k, z0 + p[2] * k), (x + turn * q[0] * k, y + q[1] * k, z0 + q[2] * k), a * k, b * k, m, e)
    if act == 'dead':
        L((-0.5, 0.08, 0.14), (0.3, 0.08, 0.2), 0.12, 0.17, mat, n)
        L((0.3, 0.08, 0.2), (0.62, 0.08, 0.16), 0.1, 0.12, mat, n)
        L((-0.45, 0.08, 0.14), (-1.0, 0.08, 0.08), 0.1, 0.05)
        return
    d = -0.5 if act == 'fall' else 0.0
    if act == 'robe':
        L((0, 0, 0), (0, 0, 1.0), 0.27, 0.2, cloak, n)
    elif act == 'fall':
        L((-0.5, 0.05, 0.08), (0, 0.05, 0.42), 0.08, 0.13)
        L((0.32, 0.05, 0.0), (0.05, 0.05, 0.45), 0.07, 0.12)
    else:
        L((-0.3, 0.02, 0), (-0.04, 0.02, 0.9), 0.07, 0.13)
        L((0.26, 0.05, 0), (0.04, 0.05, 0.9), 0.07, 0.13)
        L((0, 0.03, 0.68), (0, 0.03, 1.0), 0.24, 0.17, cloak, n)
    L((0, 0.03, 0.95 + d), (0.05, 0.05, 1.46 + d), 0.17, 0.2, cloak if act == 'robe' else mat, n)
    L((0.06, 0.05, 1.46 + d), (0.08, 0.06, 1.8 + d), 0.11, 0.12, mat, n)
    if act == 'march':
        L((0.12, 0.12, 0.5), (0.02, 0.12, 2.15), 0.025, 0.025, arms, 3)
        L((-0.12, 0.12, 1.05), (-0.12, 0.26, 1.05), 0.33, 0.27, arms, 6)
    elif act == 'strike':
        L((0.12, 0.08, 1.4), (-0.12, 0.12, 1.9), 0.07, 0.05)
        L((-0.3, 0.12, 1.86), (0.55, 0.12, 2.0), 0.03, 0.02, arms, 3)
        L((0.3, 0.14, 1.12), (0.34, 0.26, 1.12), 0.3, 0.26, arms, 6)
    elif act in ('fall', 'pray'):
        L((0.12, 0.1, 1.35 + d), (0.52, 0.16, 1.2 + d), 0.07, 0.045)
    elif act == 'carry':
        L((0.12, 0.1, 1.35), (0.28, 0.14, 1.75), 0.07, 0.05)
        L((-0.3, 0.12, 1.85), (0.5, 0.12, 1.95), 0.15, 0.15, arms, 4)
    else:
        L((0.1, 0.12, 1.3), (0.34, 0.16, 1.05), 0.07, 0.05)


def cart(s, x, z0, h, mat, load, turn=1, y=0.02):
    """An ox cart with captured arms on it, `h` high."""
    k = h / 1.6
    L = lambda p, q, a, b, m=mat, e=4: limb(s, (x + turn * p[0] * k, y + p[1] * k, z0 + p[2] * k), (x + turn * q[0] * k, y + q[1] * k, z0 + q[2] * k), a * k, b * k, m, e)
    a, b = sorted((x - turn * 0.9 * k, x + turn * 0.5 * k))
    box(s, a, b, y - 0.05, y + 0.12 * k, z0 + 0.55 * k, z0 + 0.95 * k, mat)
    for c in (-0.6, 0.25):
        L((c, 0.12, 0.35), (c, 0.24, 0.35), 0.35, 0.35, mat, 8)
    for i in range(3):
        L((-0.65 + 0.4 * i, 0.08, 1.1), (-0.6 + 0.4 * i, 0.2, 1.1), 0.27, 0.22, load, 6)
    L((0.85, 0.05, 0.85), (1.75, 0.05, 0.9), 0.27, 0.25)
    L((1.75, 0.05, 1.0), (2.1, 0.05, 1.05), 0.17, 0.1)
    for c in (0.95, 1.65):
        L((c, 0.06, 0.0), (c, 0.06, 0.8), 0.07, 0.1)


def town(s, x0, x1, z0, h, mat, y=0.0, d=0.09):
    """The walls of a town with towers, a gate and roofs behind them."""
    w, n = x1 - x0, max(2, round((x1 - x0) / (1.1 * h)))
    box(s, x0, x1, y - 0.05, y + d * 0.6, z0, z0 + 0.6 * h, mat)
    for i in range(n + 1):
        c, t = x0 + 0.13 * h + (w - 0.26 * h) * i / n, 0.15 * h
        box(s, c - t, c + t, y - 0.05, y + d * 1.3, z0 - 0.02, z0 + 0.8 * h, mat)
        for e in (-1, 1):
            box(s, c + e * t * 0.66 - t * 0.3, c + e * t * 0.66 + t * 0.3, y - 0.04, y + d * 1.2, z0 + 0.78 * h, z0 + 0.92 * h, mat)
        if i < n:
            m, g = c + (w - 0.26 * h) / n / 2, 0.16 * h
            s.poly([(m - g, y - 0.03, z0 + 0.55 * h), (m + g, y - 0.03, z0 + 0.55 * h), (m + g, y + d * 0.4, z0 + 0.78 * h), (m - g, y + d * 0.4, z0 + 0.78 * h)], (0, 1, 0.1), mat)
            s.poly([(m - g, y + d * 0.4, z0 + 0.78 * h), (m + g, y + d * 0.4, z0 + 0.78 * h), (m, y + d * 0.4, z0 + 1.0 * h)], (0, 1, 0), mat)


def victory(s, x, z, k, mat, gilt, turn=1, y=0.05):
    """A winged Victory flying towards +X (`turn` 1), about 1.9 m long at k = 1, a trophy on her shoulder. (x, z): her waist."""
    L = lambda p, q, a, b, m=mat, n=6: limb(s, (x + turn * p[0] * k, y + p[1] * k, z + p[2] * k), (x + turn * q[0] * k, y + q[1] * k, z + q[2] * k), a * k, b * k, m, n)
    L((-0.05, 0.02, -0.02), (0.3, 0.06, 0.42), 0.15, 0.2, mat, 7)          # chest, neck and head
    L((0.29, 0.06, 0.4), (0.38, 0.07, 0.56), 0.14, 0.06, mat, 7)
    L((0.38, 0.08, 0.53), (0.47, 0.09, 0.78), 0.1, 0.1, mat, 7)
    L((0.02, 0.02, 0.05), (-0.45, 0.04, -0.38), 0.18, 0.2, mat, 7)          # the dress, streaming back
    L((-0.42, 0.04, -0.34), (-1.0, 0.02, -0.62), 0.2, 0.27, mat, 7)
    L((-0.35, 0.1, -0.35), (-1.15, 0.08, -0.5), 0.07, 0.05, mat, 4)
    L((-0.3, 0.1, -0.42), (-1.05, 0.08, -0.85), 0.07, 0.04, mat, 4)
    L((-0.95, 0.06, -0.62), (-1.15, 0.12, -0.72), 0.06, 0.04, mat, 5)       # feet
    L((0.32, 0.12, 0.36), (0.72, 0.16, 0.3), 0.06, 0.04, mat, 5)            # arms, the pole and the arms on it
    L((0.2, 0.14, 0.32), (0.45, 0.2, 0.1), 0.06, 0.05, mat, 5)
    L((0.3, 0.2, -0.1), (0.95, 0.18, 0.75), 0.028, 0.028, gilt, 4)
    L((0.82, 0.16, 0.52), (0.98, 0.16, 0.74), 0.15, 0.11, gilt, 6)
    for i, (dx, dz) in enumerate(((-0.75, 0.75), (-0.95, 0.5), (-1.0, 0.25))):     # the feathers of her wing, fanned out
        L((0.1, 0.0, 0.34), (dx + 0.1, 0.0, dz + 0.3), 0.13, 0.05, mat, 4)


# ---------------------------------------------------------------- spiral bands
class Coil:
    """A Sink wound round a column: x runs along the band (metres on the face), y out of the face, z up from the foot of the band.
    The band climbs `turns` times from z0 to z1 round (cx, cy) while the shaft goes from r0 to r1; seen from outside it rises to
    the right. Figures drawn through it bend with the shaft."""

    def __init__(self, s, cx, cy, r0, r1, z0, z1, turns, start=0.0):
        self.s, self.c, self.r0, self.r1, self.z0, self.z1, self.turns, self.start = s, (cx, cy), r0, r1, z0, z1, turns, start
        self.pitch = (z1 - z0) / turns

    def radius(self, z):
        return self.r0 + (self.r1 - self.r0) * min(1, max(0, (z - self.z0) / (self.z1 - self.z0)))

    def at(self, t, up=0.0, out=0.0):
        """The point `t` turns along the band, `up` m over its foot and `out` m proud of the shaft."""
        z = self.z0 + t * self.pitch + up
        a, r = self.start + 2 * math.pi * t, self.radius(z) + out
        return (self.c[0] + r * math.cos(a), self.c[1] + r * math.sin(a), z)

    def here(self, t):
        """A Sink whose (0, 0, 0) is the foot of the band at `t` turns."""
        coil, a = self, self.start + 2 * math.pi * t
        z0 = self.z0 + t * self.pitch
        r = self.radius(z0 + self.pitch / 2)

        class At:
            def poly(self, pts, look, mat):
                q = []
                for x, y, z in pts:
                    b, d = a + x / r, r + y
                    q.append((coil.c[0] + d * math.cos(b), coil.c[1] + d * math.sin(b), z0 + z + coil.pitch * x / (2 * math.pi * r)))
                x = sum(p[0] for p in pts) / len(pts)
                b = a + x / r
                coil.s.poly(q, (look[1] * math.cos(b) - look[0] * math.sin(b), look[1] * math.sin(b) + look[0] * math.cos(b), look[2]), mat)
        return At()

    def ledge(self, w, d, mat, steps=16):
        """The raised line between one turn and the next, from the first to the last turn, closed: 8 triangles a step."""
        n = round(self.turns * steps)
        ring = lambda i: [self.at(i / steps, -w / 2, -0.05), self.at(i / steps, -w / 2, d), self.at(i / steps, w / 2, d), self.at(i / steps, w / 2, -0.05)]
        for i in range(n):
            a, b = ring(i), ring(i + 1)
            t = self.start + 2 * math.pi * (i + 0.5) / steps
            for j, look in ((0, (0, 0, -1)), (1, (math.cos(t), math.sin(t), 0)), (2, (0, 0, 1))):
                self.s.poly([a[j], a[j + 1], b[j + 1]], look, mat)
                self.s.poly([a[j], b[j + 1], b[j]], look, mat)
        for i, e in ((0, 1), (n, -1)):
            t = self.start + 2 * math.pi * i / steps
            self.s.poly(ring(i), (math.sin(t) * e, -math.cos(t) * e, 0), mat)


def chip(s, x, h, mat, turn=1, act='march', arms=None, cloak=None, d=0.13):
    """The simplest figure in relief, for bands seen from far below: a cloaked body, a head, a shield, a raised arm. Its back is open to
    the wall. 18 to 26 triangles."""
    arms, cloak = arms or mat, cloak or mat
    f, w = s.poly, 0.17 * h
    z0, lean = 0.0, turn * 0.07 * h
    top, zt = w * 0.95, z0 + (0.55 if act == 'fall' else 0.79) * h
    a, b = (-w * 1.15, 0.0, z0), (w * 1.15, 0.0, z0)
    c, e = (lean + top, 0.0, zt), (lean - top, 0.0, zt)
    m, n = (turn * w * 0.4, d, z0 + 0.03 * h), (lean + turn * w * 0.1, d, zt - 0.02 * h)
    f([a, m, n, e], (-1, 0.8, 0), cloak)
    f([b, m, n, c], (1, 0.8, 0), cloak)
    f([c, e, n], (0, 0.2, 1), cloak)
    r, hx, hz = 0.085 * h, lean * 1.4, zt - 0.01 * h
    q = [(hx - r, 0.0), (hx - r * 0.7, d * 0.9), (hx + r * 0.7, d * 0.9), (hx + r, 0.0)]
    for i in range(3):
        f([(q[i][0], q[i][1], hz), (q[i + 1][0], q[i + 1][1], hz), (q[i + 1][0], q[i + 1][1], hz + 0.2 * h), (q[i][0], q[i][1], hz + 0.2 * h)], ((-1, 0.3, 0), (0, 1, 0), (1, 0.3, 0))[i], mat)
    f([(u, v, hz + 0.2 * h) for u, v in q], (0, 0, 1), mat)
    if act in ('march', 'strike'):
        cx, cz, u, v = lean + turn * w * 0.9, z0 + 0.47 * h, 0.13 * h, 0.2 * h
        P = [(cx - u, d * 0.8, cz), (cx, d * 0.8, cz - v), (cx + u, d * 0.8, cz), (cx, d * 0.8, cz + v)]
        for i in range(4):
            g, k = P[i], P[(i + 1) % 4]
            f([g, k, (cx, d * 1.7, cz)], (g[0] + k[0] - 2 * cx, 0.3, g[2] + k[2] - 2 * cz), arms)
    if act in ('strike', 'plead'):
        zs = zt - 0.08 * h
        tip = (lean + turn * 2.6 * w, d * 0.7, zs + (0.24 if act == 'strike' else 0.04) * h)
        f([(lean + turn * w * 0.4, d * 0.5, zs - 0.05 * h), tip, (lean + turn * w * 0.4, d * 0.9, zs + 0.05 * h)], (0, 0.6, 1), mat)
        f([(lean + turn * w * 0.4, d * 0.5, zs - 0.05 * h), tip, (lean + turn * w * 0.4, d * 0.9, zs + 0.05 * h)], (0, 0.6, -1), mat)


def tree(s, x, h, mat, d=0.1):
    """A tree in relief: a stem and three tufts of leaves."""
    f = s.poly
    f([(x - 0.03 * h, 0.0, 0.0), (x, d * 0.7, 0.0), (x, d * 0.7, 0.6 * h), (x - 0.03 * h, 0.0, 0.6 * h)], (-1, 1, 0), mat)
    f([(x + 0.03 * h, 0.0, 0.0), (x, d * 0.7, 0.0), (x, d * 0.7, 0.6 * h), (x + 0.03 * h, 0.0, 0.6 * h)], (1, 1, 0), mat)
    for cx, cz, r in ((-0.17, 0.6, 0.16), (0.17, 0.62, 0.16), (0.0, 0.82, 0.19)):
        P = [(x + (cx + r * math.cos(1.257 * i)) * h, 0.0, (cz + r * math.sin(1.257 * i)) * h) for i in range(5)]
        for i in range(5):
            g, k = P[i], P[(i + 1) % 5]
            f([g, k, (x + cx * h, d * 1.3, cz * h)], (g[0] + k[0] - 2 * x - 2 * cx * h, 0.4 * h, g[2] + k[2] - 2 * cz * h), mat)


def story(s, coil, mat, arms, cloaks, seed=1, near=4.0, tall=0.66, d=0.13, room=0.52):
    """A war told on the band of `coil`: scene after scene from its first turn to its last, chosen by `seed`. The first `near` turns, which
    a person can see well from the ground, have whole figures. `tall`: a man's height as a part of the band's. `cloaks`: a list of keys.
    `room`: the space a figure takes, as a part of his height: more is fewer figures."""
    count = [seed]

    def r():
        count[0] += 1
        return math.sin(count[0] * 12.9898) * 43758.5453 % 1
    t, last, kind = 0.03, coil.turns - 0.4, None
    h = coil.pitch * tall
    while t < last:
        kind = [k for k in ('march', 'battle', 'speech', 'camp', 'wood', 'captives') if k != kind][int(r() * 4.999)]
        n = 6 + int(r() * 4)
        side = 1 if r() < 0.7 else -1
        for i in range(n):
            if t >= last:
                break
            fine = t < near
            at = coil.here(t)
            step = room * h * (0.85 + 0.4 * r())
            k = h * (0.93 + 0.14 * r())
            cloak = cloaks[int(r() * len(cloaks))]
            turn, act = side, 'march'
            if kind == 'battle':
                turn, act = (1 if i < n / 2 else -1), ('strike', 'march', 'fall', 'strike')[int(r() * 4)]
            elif kind == 'speech':                                          # the emperor on a platform, the men before him
                turn, act = (side if i else -side), ('robe' if i == 0 else 'march')
                if i == 0:
                    box(at, -0.3 * h, 0.3 * h, -0.03, d * 1.2, 0.0, 0.3 * h, mat)
                    at = Lift(at, 0.29 * h)
                    k *= 0.95
            elif kind == 'captives':
                turn, act = side, ('robe', 'plead', 'march')[i % 3]
            elif kind == 'camp' and i % 3 == 0:                              # the wall of a camp or a town, men behind it
                box(at, -0.55 * h, 0.55 * h, -0.03, d, 0.0, 0.55 * h, mat)
                for e in (-0.42, 0.0, 0.42):
                    box(at, (e - 0.13) * h, (e + 0.13) * h, -0.03, d * 0.95, 0.54 * h, 0.7 * h, mat)
                at, k, step = Lift(at, 0.5 * h), 0.72 * h, 0.95 * h
            elif kind == 'wood' and i % 3 == 1:
                tree(at, 0.0, coil.pitch * 0.86, mat, d)
                t += 0.6 * h / (2 * math.pi * coil.radius(coil.z0 + t * coil.pitch))
                continue
            if fine:
                fighter(at, 0.0, 0.0, k, mat, turn, 'pray' if act == 'plead' else act, y=0.01, arms=arms, cloak=cloak, n=4)
            else:
                chip(at, 0.0, k, mat, turn, act, arms, cloak, d)
            t += step / (2 * math.pi * coil.radius(coil.z0 + t * coil.pitch))


class Lift:
    """A Sink whose floor is `z` higher."""

    def __init__(self, s, z):
        self.s, self.z = s, z

    def poly(self, pts, look, mat):
        self.s.poly([(x, y, z + self.z) for x, y, z in pts], look, mat)


# ---------------------------------------------------------------- vines
def scroll(s, x, z, r, mat, turn=1, y=0.0, d=0.07, flower=None, n=11):
    """One coil of an acanthus vine about (x, z), `r` in radius: a stem that winds inwards to a flower, with leaves along its outside."""
    pts = []
    for i in range(n + 1):
        t = i / n
        a = math.pi * (-0.5 + 2.3 * t)
        q = r * (1 - 0.62 * t)
        pts.append((x + turn * q * math.cos(a), z + q * math.sin(a), 0.11 * r * (1 - 0.45 * t)))
    for i in range(n):                                                # the stem: a ridge, two faces
        (xa, za, wa), (xb, zb, wb) = pts[i], pts[i + 1]
        ca, cb = [((p[0] - x), (p[1] - z)) for p in (pts[i], pts[i + 1])]
        la, lb = math.hypot(*ca), math.hypot(*cb)
        for e in (-1, 1):
            A = (xa + e * wa * ca[0] / la, y - 0.01, za + e * wa * ca[1] / la)
            B = (xb + e * wb * cb[0] / lb, y - 0.01, zb + e * wb * cb[1] / lb)
            s.poly([A, B, (xb, y + d, zb), (xa, y + d, za)], (e * ca[0] / la, 0.8, e * ca[1] / la), mat)
        if i % 2 == 1 and i < n - 2:                                      # a leaf that springs from it
            t = (-(zb - za), xb - xa)
            m = math.hypot(*t) or 1
            sg = 1 if t[0] * ca[0] + t[1] * ca[1] > 0 else -1
            tip = (xa + sg * t[0] / m * 0.42 * r + (xb - xa) * 0.9, y + d * 1.3, za + sg * t[1] / m * 0.42 * r + (zb - za) * 0.9)
            mid = ((xa + xb) / 2 + sg * t[0] / m * 0.1 * r, y + d * 1.1, (za + zb) / 2 + sg * t[1] / m * 0.1 * r)
            A, B = (xa, y - 0.01, za), (xb + (xb - xa) * 0.4, y - 0.01, zb + (zb - za) * 0.4)
            for q in ((A, tip, mid), (B, tip, mid)):
                s.poly(list(q), (0, 1, 0), mat)
    fx, fz, fr = pts[-1][0], pts[-1][1], 0.27 * r
    fx, fz = x + (fx - x) * 0.3, z + (fz - z) * 0.3
    for i in range(6):
        a, b = math.pi * i / 3, math.pi * (i + 1) / 3
        s.poly([(fx + fr * math.cos(a), y - 0.01, fz + fr * math.sin(a)), (fx + fr * math.cos(b), y - 0.01, fz + fr * math.sin(b)), (fx, y + 1.5 * d, fz)],
               (math.cos((a + b) / 2), 1, math.sin((a + b) / 2)), flower or mat)


def seated(s, x, z0, h, mat, turn=1, y=0.02, seat=None, helmet=False):
    """A goddess on a rock or a heap of arms, `h` high from her feet to her head; she looks towards +X (`turn` 1)."""
    k = h / 1.45
    L = lambda p, q, a, b, n=6: limb(s, (x + turn * p[0] * k, y + p[1] * k, z0 + p[2] * k), (x + turn * q[0] * k, y + q[1] * k, z0 + q[2] * k), a * k, b * k, mat, n)
    a, b = sorted((x - turn * 0.42 * k, x + turn * 0.16 * k))
    box(s, a, b, y - 0.05, y + 0.2 * k, z0, z0 + 0.5 * k, seat or mat)
    L((-0.1, 0.12, 0.58), (0.42, 0.2, 0.6), 0.19, 0.15)
    L((0.42, 0.2, 0.62), (0.5, 0.16, 0.02), 0.15, 0.2)
    L((-0.12, 0.08, 0.5), (-0.1, 0.1, 1.12), 0.18, 0.21)
    L((-0.1, 0.1, 1.1), (-0.08, 0.1, 1.26), 0.2, 0.08)
    L((-0.07, 0.11, 1.2), (-0.05, 0.12, 1.45), 0.1, 0.11, 6)
    if helmet:
        L((-0.05, 0.12, 1.4), (-0.08, 0.12, 1.58), 0.13, 0.05, 6)
    else:
        L((-0.12, 0.05, 1.2), (-0.1, 0.05, 1.5), 0.15, 0.1)
    L((0.08, 0.16, 1.05), (0.3, 0.24, 0.82), 0.07, 0.05, 5)


def ox_skull(s, x, z, w, mat, gilt, y=0.0):
    """The skull of an ox with ribbons on its horns, `w` across the horns."""
    L = lambda p, q, a, b, m=mat, n=5: limb(s, (x + p[0] * w, y + p[1] * w, z + p[2] * w), (x + q[0] * w, y + q[1] * w, z + q[2] * w), a * w, b * w, m, n)
    L((0, 0.03, 0.05), (0, 0.06, -0.45), 0.2, 0.1)
    for e in (-1, 1):
        L((e * 0.12, 0.03, 0.05), (e * 0.4, 0.05, 0.1), 0.07, 0.05, mat, 4)
        L((e * 0.4, 0.05, 0.08), (e * 0.48, 0.05, 0.32), 0.05, 0.015, mat, 4)
        L((e * 0.42, 0.03, 0.1), (e * 0.36, 0.03, -0.55), 0.03, 0.045, gilt, 4)


def perched(s, x, z0, h, mat, y=0.0):
    """An eagle that stands with folded wings, `h` high, looking over its shoulder."""
    L = lambda p, q, a, b, n=5: limb(s, (x + p[0] * h, y + p[1] * h, z0 + p[2] * h), (x + q[0] * h, y + q[1] * h, z0 + q[2] * h), a * h, b * h, mat, n)
    L((0, 0.05, 0.12), (0, 0.1, 0.66), 0.15, 0.2, 7)
    L((0, 0.1, 0.62), (0, 0.12, 0.86), 0.17, 0.1, 6)
    L((0, 0.12, 0.82), (0.05, 0.16, 1.0), 0.1, 0.08, 6)
    L((0.05, 0.2, 0.92), (0.1, 0.33, 0.87), 0.05, 0.015, 4)
    for e in (-1, 1):
        L((e * 0.2, 0.04, 0.78), (e * 0.17, -0.14, 0.02), 0.1, 0.05)
        L((e * 0.08, 0.1, 0.0), (e * 0.08, 0.08, 0.2), 0.05, 0.07, 4)


def garland(s, x0, x1, z, sag, r, mat, y=0.0, n=7):
    """A heavy garland that hangs between two points."""
    P = lambda t: (x0 + (x1 - x0) * t, y, z - 4 * sag * t * (1 - t))
    for i in range(n):
        a, b = i / n, (i + 1) / n
        limb(s, P(a - 0.01), P(b + 0.01), r * (0.55 + 1.8 * a * (1 - a)), r * (0.55 + 1.8 * b * (1 - b)), mat, 6)
