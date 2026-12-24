"""Horses, racing chariots and stalls, shared by the stables of the chariot teams and the camp of the horse guards."""
import math

import lm_cella as cella
from lm_common import Turned
from lm_relief import limb


def horse(s, x, y, deg, mat, k=1.0, z=0.0, graze=False):
    """A standing horse that looks along +Y turned by `deg`, 1.65 m to the ears at k = 1. About 130 triangles."""
    t = Turned(s, x, y, deg)

    def L(p, q, rp, rq, n=5):
        limb(t, (p[0] * k, p[1] * k, z + p[2] * k), (q[0] * k, q[1] * k, z + q[2] * k), rp * k, rq * k, mat, n)
    L((0, -0.62, 1.08), (0, 0.55, 1.08), 0.26, 0.24, 6)
    top = (0, 0.95, 0.95) if graze else (0, 0.92, 1.58)
    L((0, 0.45, 1.15), top, 0.18, 0.11)
    L((0, top[1] - 0.05, top[2]), (0, top[1] + 0.36, top[2] - 0.3), 0.1, 0.07)
    for e in (-1, 1):
        L((e * 0.15, 0.48, 1.0), (e * 0.14, 0.5, 0.0), 0.08, 0.055, 4)
        L((e * 0.15, -0.55, 1.0), (e * 0.14, -0.62, 0.0), 0.1, 0.055, 4)
    L((0, -0.75, 1.2), (0, -0.98, 0.55), 0.05, 0.04, 4)


def racer(s, x, y, deg, wood, colour):
    """The light chariot of the races, its pole on the ground."""
    t = Turned(s, x, y, deg)
    cella.box(t, -0.4, 0.4, -0.45, 0.35, 0.42, 0.5, wood)
    cella.box(t, -0.42, 0.42, 0.3, 0.38, 0.48, 1.15, colour)
    for e in (-1, 1):
        cella.box(t, *sorted((e * 0.36, e * 0.42)), -0.1, 0.32, 0.48, 0.95, colour)
        n = 10
        X = lambda d: e * (0.66 + d)
        for a, b in ((0.0, 0.05),):
            ring = [(0.36 * math.cos(2 * math.pi * i / n) - 0.1, 0.38 + 0.36 * math.sin(2 * math.pi * i / n)) for i in range(n)]
            t.poly([(X(a), p, q) for p, q in ring], (-e, 0, 0), wood)
            t.poly([(X(b), p, q) for p, q in ring], (e, 0, 0), wood)
            for i in range(n):
                (p0, q0), (p1, q1) = ring[i], ring[(i + 1) % n]
                m = 2 * math.pi * (i + 0.5) / n
                t.poly([(X(a), p0, q0), (X(b), p0, q0), (X(b), p1, q1), (X(a), p1, q1)], (0, math.cos(m), math.sin(m)), wood)
    cella.box(t, -0.72, 0.72, -0.14, -0.06, 0.34, 0.42, wood)
    limb(t, (0, 0.3, 0.44), (0, 2.6, 0.08), 0.045, 0.035, wood, 4)
    cella.box(t, -0.7, 0.7, 2.5, 2.58, 0.02, 0.14, wood)


def trough(s, x0, x1, y0, y1, mat, water, h=0.7):
    """A long drinking trough."""
    import lm_court_common as Q
    cx, cy, a, b = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    Q.frame(s, a, b, 0.16, -0.2, h, mat, cx=cx, cy=cy)
    cella.box(s, x0 + 0.12, x1 - 0.12, y0 + 0.12, y1 - 0.12, -0.2, h - 0.14, water)
