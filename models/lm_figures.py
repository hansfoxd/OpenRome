"""Bronze and marble statues of gods for the builds of the monuments: standing figures with the signs they are known by.

Not a build script. Every figure faces +Y about (0, 0), its feet at z0, and is drawn for a height of 1.8 m times `k`. Draw it through
`lm_common.Turned` to stand it somewhere else or turn it. Works with every Sink that has `poly`. About 500 triangles each.
"""
import math

from lm_cella import box, drum


def limb(s, p, q, rp, rq, mat, n=7):
    """A closed frustum of `n` sides from point p (radius rp) to point q (radius rq), in any direction."""
    d = [b - a for a, b in zip(p, q)]
    l = math.sqrt(sum(c * c for c in d))
    d = [c / l for c in d]
    a = (1.0, 0.0, 0.0) if abs(d[0]) < 0.8 else (0.0, 1.0, 0.0)
    u = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]
    m = math.sqrt(sum(c * c for c in u))
    u = [c / m for c in u]
    v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]

    def P(c, r, i):
        t = 2 * math.pi * i / n
        return tuple(c[j] + r * (math.cos(t) * u[j] + math.sin(t) * v[j]) for j in range(3))
    for i in range(n):
        t = 2 * math.pi * (i + 0.5) / n
        look = tuple(math.cos(t) * u[j] + math.sin(t) * v[j] for j in range(3))
        s.poly([P(p, rp, i), P(p, rp, i + 1), P(q, rq, i + 1), P(q, rq, i)], look, mat)
    s.poly([P(p, rp, i) for i in range(n)], tuple(-c for c in d), mat)
    s.poly([P(q, rq, i) for i in range(n)], tuple(d), mat)


def _tools(s, z0, k, mat):
    at = lambda p: (p[0] * k, p[1] * k, z0 + p[2] * k)

    def L(p, q, rp, rq, n=7):
        limb(s, at(p), at(q), rp * k, rq * k, mat, n)

    def D(x, y, r0, r1, a, b, n=9):
        drum(s, x * k, y * k, r0 * k, r1 * k, z0 + a * k, z0 + b * k, mat, n)

    def B(x0, x1, y0, y1, a, b):
        box(s, x0 * k, x1 * k, y0 * k, y1 * k, z0 + a * k, z0 + b * k, mat)
    return L, D, B


def _head(D, B, y=0.02, beard=False):
    D(0, y - 0.01, 0.055, 0.055, 1.44, 1.58, 7)
    D(0, y, 0.075, 0.105, 1.54, 1.66)
    D(0, y, 0.105, 0.07, 1.65, 1.79)
    B(-0.017, 0.017, y + 0.08, y + 0.125, 1.63, 1.69)                 # nose
    if beard:
        B(-0.06, 0.06, y + 0.03, y + 0.12, 1.5, 1.61)


def _nude(L, D):
    """Legs with the weight on the left one, hips and chest."""
    L((-0.1, 0.0, 0.05), (-0.1, 0.0, 0.5), 0.055, 0.07)               # the leg it stands on
    L((-0.1, 0.0, 0.48), (-0.09, 0.0, 0.94), 0.07, 0.1)
    L((0.16, -0.08, 0.05), (0.14, 0.06, 0.49), 0.05, 0.068)           # the free leg, its knee forward
    L((0.14, 0.06, 0.47), (0.09, 0.0, 0.94), 0.068, 0.1)
    for x, y in ((-0.1, 0.05), (0.17, -0.02)):
        L((x, y - 0.1, 0.035), (x, y + 0.12, 0.03), 0.045, 0.03)
    D(0, 0.0, 0.16, 0.145, 0.86, 1.08)
    D(0, 0.0, 0.14, 0.195, 1.06, 1.32)
    D(0, 0.0, 0.2, 0.09, 1.31, 1.48)


def _robe(L, D, B):
    """A long dress with a cloak drawn over it: feet, folds, girdle and shoulders."""
    D(0, 0.0, 0.25, 0.19, 0.0, 0.55, 10)
    D(0, 0.0, 0.19, 0.17, 0.53, 0.98, 10)
    for i in range(7):                                                # folds
        a = math.radians(-20 + 220 * i / 6)
        L((0.235 * math.cos(a), 0.235 * math.sin(a), 0.02), (0.165 * math.cos(a), 0.165 * math.sin(a), 0.98), 0.032, 0.02, 5)
    D(0, 0.0, 0.2, 0.14, 0.92, 1.1, 10)
    D(0, 0.0, 0.14, 0.185, 1.08, 1.32)
    D(0, 0.0, 0.19, 0.085, 1.31, 1.48)
    B(-0.12, -0.02, 0.17, 0.3, 0.0, 0.05)
    B(0.03, 0.13, 0.15, 0.27, 0.0, 0.05)


def hercules(s, z0, k, mat):
    """Leaning on his club, the lion's skin over his left arm."""
    L, D, B = _tools(s, z0, k, mat)
    _nude(L, D)
    _head(D, B, beard=True)
    L((0.165, 0.0, 1.395), (0.34, 0.0, 1.1), 0.065, 0.05)                # right arm down to the club
    L((0.34, 0.0, 1.11), (0.38, 0.14, 0.86), 0.05, 0.038)
    L((0.38, 0.15, 0.9), (0.4, 0.2, 0.0), 0.035, 0.085)
    L((-0.165, 0.0, 1.395), (-0.32, -0.02, 1.1), 0.065, 0.05)            # left arm bent, with the skin
    L((-0.32, -0.02, 1.11), (-0.28, 0.24, 1.1), 0.05, 0.038)
    L((-0.29, 0.1, 1.18), (-0.34, 0.08, 0.45), 0.085, 0.11, 6)
    B(-0.42, -0.26, 0.02, 0.18, 0.3, 0.5)
    L((-0.38, 0.05, 0.34), (-0.4, 0.02, 0.0), 0.032, 0.026, 5)


def mercury(s, z0, k, mat):
    """The winged hat, the herald's staff in his left arm, a purse in his right hand and a short cloak."""
    L, D, B = _tools(s, z0, k, mat)
    _nude(L, D)
    _head(D, B)
    D(0, 0.02, 0.17, 0.16, 1.71, 1.735)
    D(0, 0.02, 0.11, 0.05, 1.73, 1.82)
    for sx in (-1, 1):
        L((sx * 0.1, 0.02, 1.74), (sx * 0.21, -0.05, 1.86), 0.045, 0.02, 4)
    L((0.165, 0.0, 1.395), (0.3, 0.02, 1.1), 0.06, 0.047)
    L((0.3, 0.02, 1.11), (0.31, 0.27, 1.02), 0.047, 0.035)
    L((0.31, 0.29, 1.02), (0.31, 0.3, 0.84), 0.025, 0.07, 6)
    L((-0.165, 0.0, 1.395), (-0.29, -0.03, 1.1), 0.06, 0.047)
    L((-0.29, -0.03, 1.11), (-0.27, 0.22, 1.06), 0.047, 0.035)
    L((-0.27, 0.23, 0.85), (-0.3, 0.16, 1.62), 0.022, 0.022, 5)
    for a, b in ((1.42, 0.07), (1.55, 0.055)):                         # the two snakes, as two loops
        L((-0.3 - b, 0.18, a), (-0.3 + b, 0.18, a), 0.045, 0.045, 5)
    D(0.0, 0.0, 0.235, 0.12, 1.28, 1.45, 8)                           # the cloak, pinned on the shoulder and hanging behind
    B(-0.36, -0.08, -0.17, -0.09, 0.62, 1.4)


def ceres(s, z0, k, mat):
    """Veiled, a long torch in her right hand and ears of corn in her left."""
    L, D, B = _tools(s, z0, k, mat)
    _robe(L, D, B)
    _head(D, B)
    D(0, -0.045, 0.14, 0.085, 1.46, 1.84)                              # the veil
    B(-0.17, 0.17, -0.2, -0.13, 0.75, 1.5)
    L((0.16, 0.0, 1.39), (0.3, 0.05, 1.2), 0.06, 0.05)
    L((0.3, 0.05, 1.19), (0.34, 0.22, 1.42), 0.05, 0.036)
    L((0.35, 0.24, 0.0), (0.35, 0.24, 1.8), 0.022, 0.035, 6)
    L((0.35, 0.24, 1.78), (0.35, 0.24, 1.98), 0.06, 0.022, 6)
    L((-0.16, 0.0, 1.39), (-0.28, 0.0, 1.1), 0.06, 0.05)
    L((-0.28, 0.0, 1.11), (-0.2, 0.25, 1.1), 0.05, 0.036)
    for x in (-0.24, -0.19, -0.14):
        L((x, 0.27, 1.02), (1.6 * x + 0.114, 0.3, 1.36), 0.022, 0.034, 5)


def minerva(s, z0, k, mat):
    """Helmet with a crest, spear in her right hand, a round shield standing at her left side."""
    L, D, B = _tools(s, z0, k, mat)
    _robe(L, D, B)
    _head(D, B)
    D(0, 0.01, 0.125, 0.07, 1.69, 1.84)
    B(-0.02, 0.02, -0.18, 0.13, 1.8, 1.96)
    L((0.16, 0.0, 1.39), (0.34, 0.02, 1.3), 0.06, 0.05)
    L((0.34, 0.02, 1.29), (0.38, 0.17, 1.52), 0.05, 0.036)
    L((0.39, 0.19, 0.0), (0.39, 0.19, 2.2), 0.022, 0.022, 5)
    L((0.39, 0.19, 2.19), (0.39, 0.19, 2.4), 0.045, 0.02, 4)
    L((-0.16, 0.0, 1.39), (-0.31, 0.02, 1.12), 0.06, 0.05)
    L((-0.31, 0.02, 1.13), (-0.36, 0.18, 0.95), 0.05, 0.036)
    L((-0.42, 0.14, 0.47), (-0.37, 0.24, 0.47), 0.46, 0.4, 12)


def neptune(s, z0, k, mat):
    """The trident upright in his right hand, one foot on a rock, a dolphin with its tail in the air at his left side."""
    L, D, B = _tools(s, z0, k, mat)
    _nude(L, D)
    _head(D, B, beard=True)
    L((0.165, 0.0, 1.395), (0.34, 0.03, 1.3), 0.065, 0.052)
    L((0.34, 0.03, 1.29), (0.4, 0.2, 1.5), 0.052, 0.038)
    L((0.41, 0.22, 0.0), (0.41, 0.22, 2.15), 0.022, 0.022, 5)
    B(0.28, 0.54, 0.2, 0.24, 1.98, 2.03)
    for x in (0.3, 0.41, 0.52):
        L((x, 0.22, 2.0), (x, 0.22, 2.32), 0.02, 0.012, 4)
    L((-0.165, 0.0, 1.395), (-0.33, -0.01, 1.1), 0.065, 0.05)
    L((-0.33, -0.01, 1.11), (-0.3, 0.24, 1.02), 0.05, 0.038)
    L((-0.31, 0.06, 1.14), (-0.36, -0.04, 0.35), 0.07, 0.12, 6)          # the cloak over his arm
    L((-0.42, 0.34, 0.12), (-0.38, 0.12, 0.16), 0.05, 0.13, 6)           # the dolphin, head down
    L((-0.38, 0.12, 0.16), (-0.4, 0.02, 0.6), 0.13, 0.05, 6)
    B(-0.52, -0.28, -0.02, 0.05, 0.58, 0.66)


def pedestal(s, hx, hy, z, h, mat, foot=1.2):
    """A moulded base about (0, 0) for a statue: a step that counts as footprint, plinth, die and cornice. The top lies at z + h;
    everything reaches `foot` below z, for ground that falls away."""
    for d, a, b in ((0.3, -foot, 0.2), (0.16, 0.1, 0.45), (0.0, 0.4, h - 0.22), (0.1, h - 0.3, h - 0.12), (0.18, h - 0.14, h)):
        box(s, -hx - d, hx + d, -hy - d, hy + d, z + a, z + b, mat)


# ---------------------------------------------------------------- emperors, citizens, horses
def emperor(s, z0, k, mat, turn=1):
    """A general in cuirass and cloak: a spear upright in his raised hand, an orb in the other. `turn` -1 swaps the hands."""
    l, D, B = _tools(s, z0, k, mat)
    L = lambda p, q, rp, rq, n=6: l((turn * p[0], p[1], p[2]), (turn * q[0], q[1], q[2]), rp, rq, n)
    _nude(l, D)
    _head(D, B)
    D(0, 0.0, 0.25, 0.165, 0.66, 1.0, 10)                              # the leather strips under the cuirass
    D(0, 0.0, 0.17, 0.215, 0.97, 1.33, 10)
    D(0, 0.0, 0.22, 0.09, 1.32, 1.48, 10)
    L((0.19, 0.0, 1.39), (0.38, 0.03, 1.42), 0.065, 0.05)
    L((0.38, 0.03, 1.41), (0.42, 0.14, 1.68), 0.05, 0.036)
    L((0.43, 0.17, 0.0), (0.43, 0.17, 2.35), 0.022, 0.022, 5)
    L((-0.19, 0.0, 1.39), (-0.3, -0.02, 1.1), 0.065, 0.05)
    L((-0.3, -0.02, 1.11), (-0.27, 0.25, 1.14), 0.05, 0.036)
    L((-0.27, 0.29, 1.15), (-0.27, 0.29, 1.29), 0.075, 0.05)
    L((-0.2, -0.05, 1.42), (-0.32, -0.1, 0.45), 0.1, 0.13, 6)            # the cloak: over the shoulder, down the back
    B(-0.22, 0.22, -0.23, -0.12, 0.5, 1.44)


def citizen(s, z0, k, mat, turn=1):
    """A man in a toga, one hand out as he speaks, a scroll in the other."""
    l, D, B = _tools(s, z0, k, mat)
    L = lambda p, q, rp, rq, n=6: l((turn * p[0], p[1], p[2]), (turn * q[0], q[1], q[2]), rp, rq, n)
    _head(D, B)
    D(0, 0.0, 0.24, 0.215, 0.05, 0.6, 10)
    D(0, 0.0, 0.215, 0.2, 0.58, 1.05, 10)
    D(0, 0.0, 0.2, 0.205, 1.03, 1.32, 10)
    D(0, 0.0, 0.205, 0.085, 1.31, 1.48, 10)
    for x in (-0.09, 0.1):
        L((x, 0.02, 0.03), (x, 0.3, 0.03), 0.05, 0.035, 5)
    for i in range(5):                                                # folds that hang from the left shoulder
        a = math.radians(35 + 27 * i)
        L((0.225 * math.cos(a), 0.225 * math.sin(a), 0.06), (0.1 * math.cos(a) - 0.09, 0.2 * math.sin(a), 0.98), 0.036, 0.022, 5)
    L((0.2, 0.07, 0.8), (-0.14, 0.15, 1.38), 0.075, 0.07)               # the fold across the chest
    L((0.18, 0.12, 0.78), (-0.17, 0.2, 0.86), 0.075, 0.06)
    L((-0.18, 0.02, 1.38), (-0.27, 0.03, 0.5), 0.08, 0.06)
    L((0.18, 0.0, 1.39), (0.33, 0.06, 1.16), 0.06, 0.05)
    L((0.33, 0.06, 1.17), (0.4, 0.32, 1.3), 0.048, 0.034)
    L((-0.21, 0.05, 1.12), (-0.19, 0.27, 1.07), 0.055, 0.04)
    L((-0.25, 0.28, 1.09), (-0.12, 0.28, 1.09), 0.032, 0.032, 5)


def janus(s, z0, k, mat):
    """The god of the gates with his two bearded faces, one to each door, a staff in his right hand and a key in his left."""
    L, D, B = _tools(s, z0, k, mat)
    _robe(L, D, B)
    D(0, 0.01, 0.06, 0.06, 1.44, 1.58, 7)
    D(0, 0.0, 0.085, 0.115, 1.54, 1.66)
    D(0, 0.0, 0.115, 0.07, 1.65, 1.79)
    for e in (-1, 1):
        a, b = sorted((e * 0.09, e * 0.14))
        B(-0.017, 0.017, a, b, 1.62, 1.69)
        a, b = sorted((e * 0.04, e * 0.13))
        B(-0.065, 0.065, a, b, 1.49, 1.6)
    L((0.17, 0.0, 1.39), (0.32, 0.05, 1.14), 0.062, 0.05)
    L((0.32, 0.05, 1.15), (0.36, 0.25, 1.3), 0.05, 0.036)
    L((0.36, 0.27, 0.0), (0.36, 0.27, 1.75), 0.022, 0.022, 5)
    L((-0.17, 0.0, 1.39), (-0.31, 0.03, 1.12), 0.062, 0.05)
    L((-0.31, 0.03, 1.13), (-0.27, 0.27, 1.08), 0.05, 0.036)
    L((-0.27, 0.3, 0.85), (-0.27, 0.3, 1.18), 0.018, 0.018, 4)
    B(-0.34, -0.26, 0.285, 0.315, 0.86, 0.94)


def horse(s, z0, k, mat, x=0.0, y=0.0, n=6, legs='walk', plain=False):
    """A horse facing +Y, 1.5 m at the withers for k = 1, one foreleg lifted. `plain` leaves out ears, bridle and hooves."""
    at = lambda p: (x + p[0] * k, y + p[1] * k, z0 + p[2] * k)
    L = lambda p, q, a, b, m=n: limb(s, at(p), at(q), a * k, b * k, mat, m)
    L((0, -0.62, 1.2), (0, 0.05, 1.12), 0.31, 0.3)
    L((0, 0.0, 1.12), (0, 0.6, 1.2), 0.29, 0.27)
    L((0, -0.6, 1.2), (0, -0.88, 1.1), 0.3, 0.17)
    L((0, 0.42, 1.22), (0, 0.86, 1.85), 0.27, 0.13)                      # neck, crest, head
    L((0, 0.32, 1.45), (0, 0.72, 1.98), 0.09, 0.07, 4)
    L((0, 0.76, 1.93), (0, 1.12, 1.6), 0.14, 0.085)
    L((0, -0.92, 1.3), (0, -1.1, 0.95), 0.07, 0.1, 5)
    L((0, -1.1, 0.97), (0, -1.08, 0.35), 0.1, 0.03, 5)
    fore, up = (-1, 1) if legs == 'walk' else (1, -1)
    for sx in (-1, 1):
        L((sx * 0.15, -0.68, 1.12), (sx * 0.16, -0.62 + 0.08 * sx, 0.62), 0.16, 0.085, 5)
        L((sx * 0.16, -0.62 + 0.08 * sx, 0.64), (sx * 0.16, -0.78 + 0.16 * sx, 0.0), 0.07, 0.055, 5)
    L((fore * 0.15, 0.5, 1.1), (fore * 0.15, 0.52, 0.55), 0.13, 0.07, 5)
    L((fore * 0.15, 0.52, 0.57), (fore * 0.15, 0.5, 0.0), 0.06, 0.055, 5)
    L((up * 0.15, 0.5, 1.1), (up * 0.15, 0.92, 0.86), 0.13, 0.07, 5)
    L((up * 0.15, 0.91, 0.88), (up * 0.15, 0.84, 0.42), 0.06, 0.05, 5)
    if not plain:
        for sx in (-1, 1):
            L((sx * 0.07, 0.72, 2.0), (sx * 0.09, 0.7, 2.14), 0.04, 0.012, 4)
        L((0, 1.0, 1.64), (0, 1.04, 1.68), 0.115, 0.115)                # noseband, girth and breast strap
        L((0, 0.2, 1.14), (0, 0.27, 1.14), 0.315, 0.315, 8)


def rider(s, z0, k, mat, fine=True):
    """An emperor on horseback facing +Y about (0, 0), 2.75 m high at k = 1: his right hand raised in greeting, his cloak behind him.
    `fine` False: for one that stands high up."""
    horse(s, z0, k, mat, n=8 if fine else 5, plain=not fine)
    at = lambda p: (p[0] * k, p[1] * k, z0 + p[2] * k)
    L = lambda p, q, a, b, n=6: limb(s, at(p), at(q), a * k, b * k, mat, n if fine else 4)
    D = lambda y, a, b, r0, r1, n=9: drum(s, 0.0, y * k, r0 * k, r1 * k, z0 + a * k, z0 + b * k, mat, n if fine else 6)
    box(s, -0.27 * k, 0.27 * k, -0.42 * k, 0.24 * k, z0 + 1.34 * k, z0 + 1.45 * k, mat)       # saddle cloth
    for sx in (-1, 1):
        L((sx * 0.12, -0.08, 1.52), (sx * 0.36, 0.2, 1.16), 0.115, 0.085)
        L((sx * 0.36, 0.19, 1.19), (sx * 0.38, 0.06, 0.74), 0.08, 0.05)
        L((sx * 0.38, 0.0, 0.72), (sx * 0.39, 0.22, 0.7), 0.05, 0.035, 5)
    D(-0.1, 1.4, 1.62, 0.24, 0.165)
    D(-0.1, 1.6, 2.02, 0.165, 0.22)
    D(-0.1, 2.01, 2.2, 0.225, 0.085)
    D(-0.1, 2.16, 2.32, 0.06, 0.06, 7)
    D(-0.09, 2.28, 2.44, 0.085, 0.115, 10)
    D(-0.09, 2.43, 2.62, 0.115, 0.07, 10)
    box(s, -0.02 * k, 0.02 * k, 0.0, 0.05 * k, z0 + 2.38 * k, z0 + 2.46 * k, mat)               # nose and beard
    box(s, -0.07 * k, 0.07 * k, -0.07 * k, 0.025 * k, z0 + 2.23 * k, z0 + 2.35 * k, mat)
    L((0.2, -0.1, 2.1), (0.42, 0.06, 2.08), 0.075, 0.058)                 # the greeting hand
    L((0.42, 0.06, 2.07), (0.45, 0.32, 2.32), 0.055, 0.04)
    L((0.45, 0.32, 2.31), (0.455, 0.38, 2.46), 0.045, 0.03, 5)
    L((-0.2, -0.1, 2.1), (-0.33, -0.04, 1.8), 0.075, 0.055)                # the hand with the reins
    L((-0.33, -0.04, 1.81), (-0.14, 0.26, 1.72), 0.052, 0.038)
    L((-0.13, 0.28, 1.72), (-0.06, 0.95, 1.66), 0.014, 0.014, 4)
    L((-0.1, -0.24, 2.12), (-0.06, -0.62, 1.5), 0.13, 0.24, 7)
    L((-0.06, -0.6, 1.52), (-0.02, -0.72, 1.3), 0.24, 0.2, 7)


def team(s, z0, k, mat, horses=6, riders=3):
    """A state chariot facing +Y: `horses` abreast and up to three men on the car, the middle one the tallest."""
    for i in range(horses):
        horse(s, z0, k, mat, x=(i - (horses - 1) / 2) * 0.82 * k, y=(1.0 + 0.08 * (i % 2)) * k, n=5, legs=('walk', 'canter')[i % 2], plain=True)
    b = lambda x0, x1, y0, y1, a, c: box(s, x0 * k, x1 * k, y0 * k, y1 * k, z0 + a * k, z0 + c * k, mat)
    b(-1.0, 1.0, -1.45, -0.45, 0.5, 0.64)                                    # floor, curved front, sides
    b(-0.8, 0.8, -0.56, -0.44, 0.6, 1.35)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * 0.9, sx * 1.02))
        b(x0, x1, -1.3, -0.5, 0.6, 1.2)
        limb(s, (sx * 1.04 * k, -1.0 * k, z0 + 0.52 * k), (sx * 1.16 * k, -1.0 * k, z0 + 0.52 * k), 0.52 * k, 0.52 * k, mat, 12)
        limb(s, (sx * 1.1 * k, -1.0 * k, z0 + 0.52 * k), (sx * 1.24 * k, -1.0 * k, z0 + 0.52 * k), 0.13 * k, 0.09 * k, mat, 6)
    limb(s, (0.0, -0.5 * k, z0 + 0.6 * k), (0.0, 1.6 * k, z0 + 1.05 * k), 0.05 * k, 0.04 * k, mat, 5)
    from lm_relief import person
    for x, h, kind in ((0.0, 1.98, 'toga'), (-0.62, 1.7, 'soldier'), (0.62, 1.7, 'soldier'))[:riders]:
        person(s, x * k, z0 + 0.62 * k, h * k, mat, kind, turn=1 if x >= 0 else -1, y=-0.98 * k)
