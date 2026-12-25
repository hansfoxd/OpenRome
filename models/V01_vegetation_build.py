"""V01 vegetation: the trees and shrubs the game scatters over green ground.

    blender --background --factory-startup --python models/V01_vegetation_build.py
    python3 tools/models/convert.py --strict models/V01_vegetation.glb

Winter AD 211 (evergreens in leaf, planes bare). Every part has its origin on the ground at the middle of the
trunk, Blender +Z up; the trunk reaches 0.3 m below ground. Two variants (a, b) per tree species; a `_far`
twin of each part is a few faces of the same silhouette (for the level of detail of S11, drawn from far off).
Only the trunk (`bark`, `bark_plane`) is solid in the game; leaves are not.

  stone_pine_a/b   umbrella crown 8 and 10 m across on a bare trunk 6 and 9 m high (Pinus pinea)
  cypress_a/b      spindle 2.2 and 2.6 m across, 11 and 14 m high (Cupressus sempervirens)
  holm_oak_a/b     round crown 8 and 7 m across, 8 and 7 m high (Quercus ilex)
  olive_a/b        twin trunk, flat crown 5 and 4 m across, 4.6 and 3.8 m high (Olea europaea)
  laurel_a/b       a tree 4 m across and 6 m high; a shrub 3.4 m across and 3.2 m high (Laurus nobilis)
  fig_a/b          short trunk that forks near the ground, wide low crown 4.4 and 3.8 m across, 4.2 and 3.6 m high (Ficus carica)
  plane_a/b        pale trunk 7 and 9 m, five bare limbs, a few leaf clumps, 11 and 14 m high (Platanus orientalis)
  myrtle           round shrub 1.8 m across, 1.5 m high (Myrtus communis)
  oleander         three stems, 2.6 m high (Nerium oleander)
  box_ball         clipped ball 1.2 m across (Buxus sempervirens)
  box_hedge_0200   2 m of clipped hedge 0.7 wide and 0.9 high, tiling along +X from its start, y centred
All sizes are estimates from the species (grade D); no tree is a particular ancient tree.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

ROUND = [(0, 0), (0.6, 0.12), (1.0, 0.45), (0.9, 0.78), (0.5, 0.96), (0, 1)]
UMBRELLA = [(0, 0), (0.65, 0.1), (1.0, 0.45), (0.8, 0.85), (0, 1)]
SPINDLE = [(0, 0), (0.8, 0.1), (1.0, 0.4), (0.7, 0.75), (0.3, 0.92), (0, 1)]
OVOID = [(0, 0), (0.7, 0.15), (1.0, 0.4), (0.85, 0.7), (0.45, 0.92), (0, 1)]
BUSH = [(0, 0), (0.85, 0.2), (1.0, 0.55), (0.6, 0.9), (0, 1)]
STEM = [(0, 0), (1.0, 0.35), (0.7, 0.8), (0, 1)]
FAR = [(0, 0), (1.0, 0.45), (0, 1)]
BED = 0.22   # a shrub has no trunk: this much of its height lies under the ground, or it would stand on the point it ends in


def shrub(s, cx, cy, rx, ry, h, *rest):
    """A blob that grows from the ground: its top is at `h`, its lowest point below the earth."""
    blob(s, cx, cy, -BED * h, rx, ry, (1 + BED) * h, *rest)


def blob(s, cx, cy, z0, rx, ry, h, prof, sides, key, seed, far=False, jit=0.12):
    """A closed faceted lump: rings of `sides` points (radius fraction, height fraction), jittered by `seed`."""
    if far:
        prof, sides, jit = FAR, 5, 0.0
    rng = random.Random(seed)
    rings = []
    for f, zf in prof:
        z = z0 + zf * h
        if f == 0:
            rings.append([(cx, cy, z)])
            continue
        ring = []
        for i in range(sides):
            a = 2 * math.pi * (i + 0.5) / sides + seed
            k = f * (1 + jit * (rng.random() * 2 - 1))
            ring.append((cx + rx * k * math.cos(a), cy + ry * k * math.sin(a), z + jit * h * 0.15 * (rng.random() * 2 - 1)))
        rings.append(ring)
    mid = (cx, cy, z0 + h * 0.5)

    def face(pts):
        c = [sum(p[i] for p in pts) / len(pts) for i in range(3)]
        s.poly(pts, (c[0] - mid[0], c[1] - mid[1], c[2] - mid[2]), key)

    for a, b in zip(rings, rings[1:]):
        if len(a) == 1:
            for i in range(sides):
                face([a[0], b[i], b[(i + 1) % sides]])
        elif len(b) == 1:
            for i in range(sides):
                face([a[i], a[(i + 1) % sides], b[0]])
        else:
            for i in range(sides):
                j = (i + 1) % sides
                face([a[i], a[j], b[j], b[i]])


def trunk(s, x, y, r, z0, z1, key, far=False, sides=10):
    s.cyl(x, y, r, z0, z1, key, sides=4 if far else sides, top=True, bottom=True)


def limb(s, p0, p1, r, key):
    """A 4-sided prism from p0 to p1 with flat ends (a bare branch)."""
    d = [p1[i] - p0[i] for i in range(3)]
    l = math.sqrt(sum(c * c for c in d))
    d = [c / l for c in d]
    ref = (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0)
    u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]
    ul = math.sqrt(sum(c * c for c in u))
    u = [c / ul for c in u]
    v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
    corners = [(u, v), (v, [-c for c in u]), ([-c for c in u], [-c for c in v]), ([-c for c in v], u)]
    ring = lambda p: [tuple(p[i] + r * (a[i] + b[i]) for i in range(3)) for a, b in corners]
    a, b = ring(p0), ring(p1)
    for i in range(4):
        j = (i + 1) % 4
        look = [(a[i][k] + a[j][k]) / 2 - p0[k] for k in range(3)]
        s.poly([a[i], a[j], b[j], b[i]], look, key)
    s.poly(a, [-c for c in d], key)
    s.poly(b, d, key)


# -------------------------------------------------------------------------------------------- the species
def stone_pine(v, far):
    s = Sink()
    if v == 'a':
        trunk(s, 0, 0, 0.35, -0.3, 7.4, 'bark', far)
        blob(s, 0, 0, 6.0, 4.0, 3.7, 2.8, UMBRELLA, 9, 'foliage_pine', 1.1, far)
    else:
        trunk(s, 0, 0, 0.45, -0.3, 10.0, 'bark', far)
        blob(s, 0, 0, 8.8, 5.0, 4.6, 3.2, UMBRELLA, 9, 'foliage_pine', 2.3, far)
        if not far:
            blob(s, -2.4, 1.6, 8.0, 2.6, 2.4, 2.2, UMBRELLA, 7, 'foliage_pine', 3.7)
    return s


def cypress(v, far):
    s = Sink()
    h, r = (11.0, 1.1) if v == 'a' else (14.0, 1.3)
    trunk(s, 0, 0, 0.2, -0.3, 1.2, 'bark', far, 8)
    blob(s, 0, 0, 0.8, r, r, h, SPINDLE, 8, 'foliage_cypress', 4.1 if v == 'a' else 5.3, far, 0.08)
    return s


def holm_oak(v, far):
    s = Sink()
    if v == 'a':
        trunk(s, 0, 0, 0.4, -0.3, 3.4, 'bark', far)
        blob(s, 0, 0, 2.4, 4.0, 3.7, 5.6, ROUND, 9, 'foliage_oak', 6.2, far)
    else:
        trunk(s, 0, 0, 0.35, -0.3, 2.8, 'bark', far)
        blob(s, 0, 0, 2.0, 3.3, 3.0, 5.0, ROUND, 8, 'foliage_oak', 7.4, far)
        if not far:
            blob(s, 1.8, -1.2, 1.8, 2.0, 1.9, 3.4, ROUND, 7, 'foliage_oak', 8.6)
    return s


def olive(v, far):
    s = Sink()
    if v == 'a':
        trunk(s, 0.25, 0, 0.22, -0.3, 2.6, 'bark', far, 8)
        if not far:
            trunk(s, -0.3, 0.1, 0.18, -0.3, 2.3, 'bark', far, 8)
        blob(s, 0, 0, 2.0, 2.6, 2.4, 2.6, ROUND, 8, 'foliage_olive', 9.3, far)
    else:
        trunk(s, 0, 0, 0.26, -0.3, 2.2, 'bark', far, 8)
        blob(s, 0.2, 0, 1.6, 2.0, 1.9, 2.2, ROUND, 8, 'foliage_olive', 10.1, far)
    return s


def laurel(v, far):
    s = Sink()
    if v == 'a':
        trunk(s, 0, 0, 0.15, -0.3, 1.6, 'bark', far, 8)
        blob(s, 0, 0, 0.9, 2.0, 2.0, 5.1, OVOID, 8, 'foliage_laurel', 11.2, far)
    else:
        shrub(s, 0, 0, 1.7, 1.6, 3.2, OVOID, 8, 'foliage_laurel', 12.4, far)
    return s


def fig(v, far):
    s = Sink()
    k = 1.0 if v == 'a' else 0.86
    trunk(s, 0, 0, 0.24 * k, -0.3, 1.0 * k, 'bark', far, 8)
    for i in range(0 if far else 4):
        a = 2 * math.pi * i / 4 + (0.5 if v == 'a' else 1.2)
        limb(s, (0, 0, 0.75 * k), (1.15 * k * math.cos(a), 1.15 * k * math.sin(a), (2.3 + 0.2 * (i % 2)) * k), 0.075 * k, 'bark')
    blob(s, 0, 0, 1.35 * k, 2.2 * k, 2.0 * k, 2.85 * k, UMBRELLA, 9, 'foliage_laurel', 18.3 if v == 'a' else 19.9, far, 0.2)
    return s


def plane(v, far):
    s = Sink()
    zt, spread, top = (6.5, 3.5, 11.0) if v == 'a' else (8.5, 4.4, 14.0)
    trunk(s, 0, 0, 0.45 if v == 'a' else 0.55, -0.3, zt, 'bark_plane', far)
    n = 3 if far else 5
    for i in range(n):
        a = 2 * math.pi * i / n + (0.4 if v == 'a' else 1.1)
        tip = (spread * math.cos(a), spread * math.sin(a), top - (0.6 if i % 2 else 0.0))
        if not far:
            limb(s, (0, 0, zt - 0.3), tip, 0.13, 'bark_plane')
        blob(s, tip[0], tip[1], tip[2] - 0.9, 1.3, 1.2, 1.6, [(0, 0), (0.85, 0.3), (1.0, 0.6), (0.5, 0.9), (0, 1)], 6, 'foliage_plane', 13.0 + i + (v == 'b'), far, 0.1)
    return s


def myrtle(far):
    s = Sink()
    shrub(s, 0, 0, 0.9, 0.9, 1.5, BUSH, 7, 'foliage_shrub', 14.5, far)
    return s


def oleander(far):
    s = Sink()
    for dx, dy, r, h, sd in ((0, 0, 0.9, 2.6, 15.1), (0.7, 0.4, 0.8, 2.2, 15.7), (-0.6, -0.5, 0.7, 2.0, 16.3)):
        shrub(s, dx, dy, r, r, h, STEM, 6, 'foliage_shrub', sd, far)
        if far:
            break
    return s


def box_ball(far):
    s = Sink()
    shrub(s, 0, 0, 0.6, 0.6, 1.0, BUSH, 8, 'foliage_box', 17.0, far, 0.04)
    return s


def box_hedge():
    s = Sink()
    s.prism_x([(-0.35, -0.2), (0.35, -0.2), (0.35, 0.7), (0.2, 0.9), (-0.2, 0.9), (-0.35, 0.7)], 0.0, 2.0, 'foliage_box')
    return s


parts = {}
for name, fn in (('stone_pine', stone_pine), ('cypress', cypress), ('holm_oak', holm_oak), ('olive', olive),
                 ('laurel', laurel), ('fig', fig), ('plane', plane)):
    for v in 'ab':
        parts['V01_%s_%s' % (name, v)] = fn(v, False)
        parts['V01_%s_%s_far' % (name, v)] = fn(v, True)
for name, fn in (('myrtle', myrtle), ('oleander', oleander), ('box_ball', box_ball)):
    parts['V01_' + name] = fn(False)
    parts['V01_%s_far' % name] = fn(True)
parts['V01_box_hedge_0200'] = box_hedge()

budget = {k: (40 if k.endswith('_far') else 200) for k in parts}
budget.update({'V01_plane_a_far': 70, 'V01_plane_b_far': 70, 'V01_plane_a': 300, 'V01_plane_b': 300, 'V01_myrtle': 70, 'V01_oleander': 130, 'V01_box_ball': 70, 'V01_box_hedge_0200': 40})
run('V01_vegetation', parts, HERE, budget=budget)
