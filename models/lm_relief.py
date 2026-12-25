"""Figures in high relief on the faces of a monument, for arches, altars and the bases of columns.

Not a build script. Everything is drawn on a wall that faces +Y with its face at y = 0, about x = 0, feet at z = z0; draw it through
`lm_common.Turned` to put it on another face. The figures stand half out of the wall, so nothing lies flat on it.
"""
import math

import kit_common
from lm_cella import box, drum
from lm_figures import limb

kit_common.PALETTE.update(painted_blue=0x56789a, painted_red=0xa3402e, painted_green=0x5f7a58, granite_red=0xb58a7a, porphyry=0x6b2f36, bronze_dark=0x6e5530)


def field(s, x0, x1, z0, z1, mat, frame='marble', w=0.12, d=0.09):
    """A sunk field with a raised frame round it."""
    box(s, x0, x1, -0.05, 0.02, z0, z1, mat)
    for a, b, c, e in ((x0 - w, x1 + w, z1, z1 + w), (x0 - w, x1 + w, z0 - w, z0)):
        box(s, a, b, -0.06, d, c, e, frame)
    for a, b in ((x0 - w + 0.01, x0), (x1, x1 + w - 0.01)):
        box(s, a, b, -0.05, d - 0.01, z0 - w + 0.01, z1 + w - 0.01, frame)


def person(s, x, z0, h, mat, kind='toga', turn=1, y=0.03):
    """A standing figure `h` tall. kind: toga (a bowl held out), dress (veiled), soldier (helmet, spear, round shield), captive (hands
    bound, bent head), hero (nude, a club and a skin), genius (nude, a horn of plenty and a bowl). `turn` +1 or -1: which side it faces."""
    k = h / 1.8

    def L(p, q, rp, rq, n=5):
        limb(s, (x + turn * p[0] * k, y + p[1] * k, z0 + p[2] * k), (x + turn * q[0] * k, y + q[1] * k, z0 + q[2] * k), rp * k, rq * k, mat, n)

    def D(a, b, r0, r1, cx=0.0, n=7):
        drum(s, x + turn * cx * k, y, r0 * k, r1 * k, z0 + a * k, z0 + b * k, mat, n)
    nude = kind in ('hero', 'genius', 'soldier')
    if nude:
        L((-0.1, 0, 0), (-0.09, 0, 0.92), 0.06, 0.1)
        L((0.15, 0, 0), (0.09, 0, 0.92), 0.06, 0.1)
        D(0.86, 1.1, 0.17, 0.15)
        if kind == 'soldier':
            D(0.66, 1.0, 0.24, 0.17)
    else:
        D(0.0, 1.02, 0.27, 0.18)
        L((-0.17, 0.12, 0.05), (0.12, 0.15, 1.02), 0.05, 0.04, 4)
        L((0.1, 0.18, 0.05), (0.17, 0.1, 0.9), 0.05, 0.035, 4)
    D(1.0, 1.34, 0.16, 0.21)
    D(1.33, 1.48, 0.21, 0.08)
    lean = 0.06 if kind == 'captive' else 0.0
    D(1.46 - lean, 1.78 - lean, 0.09, 0.1, lean)
    if kind == 'dress':
        D(1.42, 1.83, 0.15, 0.1, -0.03)
    if kind == 'soldier':
        D(1.68, 1.86, 0.13, 0.05)
        L((0.18, 0.02, 1.36), (0.36, 0.05, 1.2), 0.055, 0.045)
        L((0.38, 0.06, 0.0), (0.38, 0.06, 2.05), 0.022, 0.022, 4)
        L((-0.2, 0.1, 1.05), (-0.2, 0.22, 1.05), 0.3, 0.26, 10)
    elif kind == 'captive':
        L((0.18, 0.02, 1.36), (0.05, 0.2, 1.02), 0.055, 0.045)
        L((-0.18, 0.02, 1.36), (-0.02, 0.2, 1.02), 0.055, 0.045)
    elif kind == 'hero':
        L((0.18, 0.02, 1.38), (0.36, 0.06, 1.02), 0.06, 0.045)
        L((0.38, 0.08, 1.05), (0.42, 0.08, 0.1), 0.035, 0.09)
        L((-0.18, 0.02, 1.38), (-0.34, 0.06, 1.08), 0.06, 0.045)
        L((-0.33, 0.08, 1.15), (-0.36, 0.06, 0.5), 0.1, 0.06)
    elif kind == 'genius':
        L((0.18, 0.02, 1.38), (0.4, 0.1, 1.05), 0.06, 0.045)
        L((-0.18, 0.02, 1.38), (-0.3, 0.1, 1.1), 0.06, 0.045)
        L((-0.27, 0.12, 0.95), (-0.36, 0.12, 1.62), 0.03, 0.12, 6)
    else:
        L((0.18, 0.02, 1.38), (0.38, 0.12, 1.08), 0.06, 0.045)
        L((-0.17, 0.02, 1.36), (-0.12, 0.2, 1.1), 0.06, 0.045)


def horseman(s, x, z0, h, mat, turn=1, y=0.03):
    """A rider at a canter, `h` from hoof to crown."""
    k = h / 2.3

    def L(p, q, rp, rq, n=4):
        limb(s, (x + turn * p[0] * k, y + p[1] * k, z0 + p[2] * k), (x + turn * q[0] * k, y + q[1] * k, z0 + q[2] * k), rp * k, rq * k, mat, n)
    L((-0.6, 0, 1.1), (0.55, 0, 1.15), 0.24, 0.22, 6)
    L((0.5, 0, 1.2), (0.85, 0.02, 1.75), 0.17, 0.1)
    L((0.8, 0.02, 1.78), (1.12, 0.02, 1.55), 0.1, 0.07)
    L((0.5, 0.05, 1.0), (0.95, 0.05, 0.72), 0.08, 0.05)
    L((0.95, 0.05, 0.74), (0.85, 0.05, 0.42), 0.05, 0.04)
    L((0.4, 0.05, 1.0), (0.42, 0.05, 0.0), 0.08, 0.05)
    L((-0.55, 0.05, 1.0), (-0.75, 0.05, 0.0), 0.1, 0.05)
    L((-0.45, 0.05, 1.0), (-0.3, 0.05, 0.05), 0.1, 0.05)
    L((-0.65, 0, 1.2), (-0.95, 0, 0.7), 0.05, 0.03)
    L((0.0, 0.05, 1.25), (0.02, 0.05, 1.9), 0.19, 0.17, 6)
    L((0.0, 0.06, 1.35), (0.15, 0.16, 0.75), 0.09, 0.06)
    L((0.02, 0.05, 1.95), (0.02, 0.05, 2.28), 0.11, 0.09, 6)
    L((0.1, 0.1, 1.75), (0.35, 0.14, 1.55), 0.06, 0.05)


def eagle(s, x, z0, w, mat, y=0.05):
    """An eagle with its wings spread, `w` across."""
    k = w / 2.0

    def L(p, q, rp, rq, n=5):
        limb(s, (x + p[0] * k, y + p[1] * k, z0 + p[2] * k), (x + q[0] * k, y + q[1] * k, z0 + q[2] * k), rp * k, rq * k, mat, n)
    L((0, 0, 0.1), (0, 0.05, 0.75), 0.14, 0.2)
    L((0, 0.05, 0.72), (0.06, 0.1, 1.0), 0.11, 0.08)
    L((0, 0, 0.15), (0, 0, -0.2), 0.12, 0.2, 4)
    for sx in (-1, 1):
        L((sx * 0.12, 0, 0.6), (sx * 0.6, 0.02, 0.95), 0.14, 0.12, 4)
        L((sx * 0.55, 0.02, 0.95), (sx * 1.0, 0, 0.45), 0.13, 0.05, 4)
        L((sx * 0.4, 0, 0.75), (sx * 0.7, 0, 0.3), 0.12, 0.05, 4)


def shield(s, x, z, w, h, mat, boss, y=0.0, tilt=0.0):
    """An oval shield with a boss, for heaps of captured arms."""
    n = 10
    c, t = math.cos(tilt), math.sin(tilt)
    P = lambda i, r, d: (x + r * (w / 2 * math.cos(2 * math.pi * i / n) * c - h / 2 * math.sin(2 * math.pi * i / n) * t), y + d,
                         z + r * (w / 2 * math.cos(2 * math.pi * i / n) * t + h / 2 * math.sin(2 * math.pi * i / n) * c))
    f = getattr(s, 'poly', None) or s.add
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        look = (math.cos(a) * c - math.sin(a) * t, 0.6, math.cos(a) * t + math.sin(a) * c)
        f([P(i, 1, -0.03), P(i + 1, 1, -0.03), P(i + 1, 0.85, 0.09), P(i, 0.85, 0.09)], look, mat)
    f([P(i, 0.85, 0.09) for i in range(n)], (0, 1, 0), mat)
    b = min(w, h) * 0.14
    box(s, x - b, x + b, y + 0.05, y + 0.16, z - b, z + b, boss)


def trophy(s, x, z0, h, mat, metal, y=0.08):
    """Captured armour on a pole: helmet, cuirass, two shields, spears."""
    k = h / 2.4
    limb(s, (x, y, z0), (x, y, z0 + 2.0 * k), 0.05 * k, 0.05 * k, mat, 5)
    drum(s, x, y, 0.2 * k, 0.27 * k, z0 + 1.0 * k, z0 + 1.65 * k, metal, 8)
    drum(s, x, y, 0.27 * k, 0.1 * k, z0 + 1.63 * k, z0 + 1.8 * k, metal, 8)
    drum(s, x, y, 0.15 * k, 0.12 * k, z0 + 1.88 * k, z0 + 2.08 * k, metal, 8)
    drum(s, x, y, 0.12 * k, 0.03 * k, z0 + 2.07 * k, z0 + 2.25 * k, metal, 8)
    for sx in (-1, 1):
        shield(s, x + sx * 0.52 * k, z0 + 1.25 * k, 0.5 * k, 0.85 * k, mat, metal, y=y, tilt=sx * 0.35)
        limb(s, (x + sx * 0.1 * k, y, z0 + 0.3 * k), (x + sx * 0.75 * k, y, z0 + 2.1 * k), 0.025 * k, 0.02 * k, metal, 4)


def chariot(t, z, driver='dress'):
    """Four horses and their driver in gilded bronze, facing +Y, standing at height z."""
    t2 = lambda x0, x1, y0, y1, z0, z1: box(t, x0, x1, y0, y1, z0, z1, 'bronze_gilt')
    for x in (-1.5, -0.5, 0.5, 1.5):
        L = lambda p, q, a, b, n=6: limb(t, (x + p[0], p[1], z + p[2]), (x + q[0], q[1], z + q[2]), a, b, 'bronze_gilt', n)
        L((0, -0.55, 1.15), (0, 0.65, 1.2), 0.3, 0.28)
        L((0, 0.6, 1.3), (0, 1.0, 1.95), 0.2, 0.13)
        L((0, 0.95, 1.95), (0, 1.35, 1.72), 0.12, 0.08)
        for y in (-0.5, 0.55):
            L((-0.12, y, 0), (-0.12, y, 1.0), 0.06, 0.1, 4)
            L((0.12, y + 0.15, 0), (0.12, y, 1.0), 0.06, 0.1, 4)
    t2(-0.8, 0.8, -1.45, -0.75, z + 0.4, z + 1.25)
    for sx in (-1, 1):
        limb(t, (sx * 0.85, -1.2, z + 0.5), (sx * 0.98, -1.2, z + 0.5), 0.5, 0.5, 'bronze_gilt', 10)
    person(t, 0, z + 0.9, 2.1, 'bronze_gilt', driver, y=-1.2)
