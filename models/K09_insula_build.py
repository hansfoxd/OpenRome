"""K09 insula fittings: what goes into and onto the generated walls of ordinary houses, shops and tenements.
 Every size is an estimate (grade D).

    blender --background --factory-startup --python models/K09_insula_build.py
    python3 tools/models/convert.py --strict --allow-open models/K09_insula.glb

Frame: origin at the opening's left foot on the wall line (the wall face is the plane Y = 0), +X along the wall,
+Y out of the wall, Z up. The generator cuts the hole to the sizes in the spec (shop 3.0 by 2.9, stair door
1.1 by 2.3, house door 1.2 by 2.4, entrance 1.6 by 2.6, `std` window 0.9 by 1.3, `small` 0.6 by 0.8) with a
reveal 0.25 deep. Fittings stand 0.03 to 0.05 off the wall face, never on it; where one meets the top of the
hole it reaches 0.05 down past it, and planks run 0.03 into the jambs, so no face lies on a reveal.
A name ending in a length (cm) is that opening's width along +X; lintels and arch bands bear past it.
Other origins:
  balconies     the bay's start on the wall line at the balcony floor (first floor, 4.8 over the lot floor);
                `_end` parts are centred on the joint, so one part closes either end.
  jetty bracket the bracket's centre on the wall line at the jetty's underside.
  arcade pier   the pier's centre on the front line at the lot floor; the arch starts at the pier's face.
  stair         the foot of the first riser on the wall line; it climbs along +X.
  sign          the plaque's lower left corner on the wall face.
Bottoms below the floor and backs inside the wall are left open.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

SHOP_W, SHOP_H = 3.0, 2.9


def lintel(s, w, top, bear):
    """Timber lintel 0.25 square over an opening `w` wide and `top` high, 0.05 proud, 0.05 below the head."""
    s.box(-bear, w + bear, -0.2, 0.05, top - 0.05, top + 0.2, 'timber')


def leaf(s, x0, x1, top, mat='timber', bottom=0.03):
    """A plank leaf in the hole, its face 0.05 inside the wall face; edges run into the jambs and the head."""
    s.box(x0, x1, -0.1, -0.05, bottom, top + 0.03, mat, 'yY')


# ------------------------------------------------------------------ shops
def shop_lintel():
    s = Sink()
    lintel(s, SHOP_W, SHOP_H, 0.3)
    return s


def shop_arch():
    """Flat brick arch band 0.45 high over the shop, travertine imposts under its springing."""
    s = Sink()
    z0 = SHOP_H - 0.05
    s.prism([(-0.38, z0), (SHOP_W + 0.38, z0), (SHOP_W + 0.6, z0 + 0.45), (-0.6, z0 + 0.45)], 'y', -0.22, 0.05, 'brick')
    for x0, x1 in ((-0.35, -0.03), (SHOP_W + 0.03, SHOP_W + 0.35)):
        s.box(x0, x1, -0.03, 0.03, 2.70, z0 + 0.03, 'travertine', 'xXYz')
    return s


def shop_threshold():
    s = Sink()
    s.box(-0.05, SHOP_W + 0.05, -0.28, 0.05, -0.05, 0.15, 'travertine', 'xXyYZ')
    return s


def shop_shutter():
    """Planks filling the opening, a door leaf of weathered boards 0.85 wide and 2.3 high at the right."""
    s = Sink()
    x0, x1, xd, zb, zt, zd = -0.03, SHOP_W + 0.03, 2.1, 0.12, SHOP_H + 0.03, 2.3
    y = -0.05
    s.poly([(x0, y, zb), (xd, y, zb), (xd, y, zd), (xd, y, zt), (x0, y, zt)], (0, 1, 0), 'timber')
    s.poly([(xd, y, zd), (x1, y, zd), (x1, y, zt), (xd, y, zt)], (0, 1, 0), 'timber')
    s.poly([(xd, y, zb), (x1, y, zb), (x1, y, zd), (xd, y, zd)], (0, 1, 0), 'wood_weathered')
    s.box(x0, x1, -0.12, -0.05, zb, zt, 'timber', 'y')
    return s


def shop_shutter_half():
    """Planks over the left two thirds (2.0); the door leaf stands open into the shop."""
    s = Sink()
    s.box(-0.03, 2.0, -0.12, -0.05, 0.12, SHOP_H + 0.03, 'timber', 'yYX')
    s.box(1.93, 1.99, -0.97, -0.1, 0.02, 2.3, 'wood_weathered', 'xXy')
    return s


# ------------------------------------------------------------------ doors
def step(s, x0, x1, y0, y1, top, faces='xXYZ'):
    s.box(x0, x1, y0, y1, top - 0.45, top, 'travertine', faces)


def door_stair():
    s = Sink()
    w, h = 1.1, 2.3
    leaf(s, -0.03, w + 0.03, h)
    lintel(s, w, h, 0.25)
    step(s, -0.15, w + 0.15, -0.15, 0.3, 0.05)
    step(s, -0.25, w + 0.25, 0.25, 0.62, -0.10)
    return s


def door_house():
    s = Sink()
    w, h = 1.2, 2.4
    leaf(s, -0.03, w + 0.03, h)
    lintel(s, w, h, 0.25)
    step(s, -0.15, w + 0.15, -0.15, 0.3, 0.05)
    return s


def door_entrance():
    """Double leaf in a brick frame: pilasters 0.3 wide, a band over the head and a stepped pediment."""
    s = Sink()
    w, h = 1.6, 2.6
    m = w / 2
    s.box(-0.03, m - 0.01, -0.1, -0.05, -0.03, h + 0.03, 'timber', 'yYX')
    s.box(m + 0.01, w + 0.03, -0.1, -0.05, -0.03, h + 0.03, 'timber', 'yYx')
    for x0, x1 in ((-0.3, 0.02), (w - 0.02, w + 0.3)):
        s.box(x0, x1, -0.03, 0.03, -0.05, h + 0.02, 'brick', 'xXyY')
    zb, zt = h - 0.05, h + 0.25
    s.box(-0.4, w + 0.4, -0.22, 0.05, zb, zt, 'brick')
    steps = [(-0.2, w + 0.2), (0.1, w - 0.1), (0.45, w - 0.45)]
    z = zt - 0.02
    prof = [(steps[0][0], z), (steps[0][1], z)]
    right, left = [], []
    zz = zt
    for i, (a, b) in enumerate(steps):
        zz += 0.15
        nxt = steps[i + 1] if i + 1 < len(steps) else None
        right += [(b, zz)] + ([(nxt[1], zz)] if nxt else [])
        left += [(a, zz)] + ([(nxt[0], zz)] if nxt else [])
    prof += right + list(reversed(left))
    s.prism(prof, 'y', -0.03, 0.03, 'brick', skip=(0,), ends=(False, True))
    return s


# ------------------------------------------------------------------ windows (std 0.9 by 1.3 unless named)
WW, WH = 0.9, 1.3


def win_sill():
    s = Sink()
    s.box(-0.1, WW + 0.1, -0.2, 0.1, -0.1, 0.05, 'travertine', 'xXYzZ')
    return s


def win_shutters_open():
    s = Sink()
    for x0, x1 in ((-0.47, -0.02), (WW + 0.02, WW + 0.47)):
        s.box(x0, x1, 0.01, 0.05, 0.0, WH, 'timber')
    return s


def win_shutters_shut():
    s = Sink()
    s.box(-0.03, WW + 0.03, -0.1, -0.05, -0.03, WH + 0.03, 'timber', 'yY')
    s.box(WW / 2 - 0.03, WW / 2 + 0.03, -0.1, -0.02, -0.03, WH + 0.03, 'timber', 'xXY')   # meeting stile
    return s


def win_shutter_hanging():
    """The right leaf folded back on the wall, dropped 10 degrees from its top hinge; the left is gone."""
    s = Sink()
    hx, hz, a = WW + 0.02, WH, math.radians(10)
    rot = lambda dx, dz: (hx + dx * math.cos(a) + dz * math.sin(a), hz - dx * math.sin(a) + dz * math.cos(a))
    b0, b1 = rot(0.225, -WH), rot(0.225, 0.0)
    s.beam((b0[0], 0.03, b0[1]), (b1[0], 0.03, b1[1]), 0.45, 0.04, 'wood_weathered', up=(0, 1, 0))
    return s


def win_lattice():
    """Timber lattice for a `small` window (0.6 by 0.8): 3 upright and 4 cross bars, 0.04 square."""
    s = Sink()
    w, h = 0.6, 0.8
    for i in range(1, 4):
        x = w * i / 4
        s.box(x - 0.02, x + 0.02, -0.09, -0.05, -0.03, h + 0.03, 'timber', 'xXyY')
    for j in range(1, 5):
        z = h * j / 5
        s.box(-0.03, w + 0.03, -0.07, -0.03, z - 0.02, z + 0.02, 'timber', 'yYzZ')
    return s


def win_arch():
    s = Sink()
    z0 = WH - 0.05
    s.prism([(-0.1, z0), (WW + 0.1, z0), (WW + 0.25, z0 + 0.3), (-0.25, z0 + 0.3)], 'y', -0.2, 0.05, 'brick')
    return s


# ------------------------------------------------------------------ balconies (z 0 = balcony floor)
BAY = 4.5


def balcony_timber_bay():
    """Plank floor 1.0 out on 3 joists, a rail of 9 posts with a top and a middle rail."""
    s = Sink()
    s.box(0, BAY, -0.05, 1.0, -0.1, 0.0, 'wood_weathered', 'xXYzZ')
    for x in (0.75, 2.25, 3.75):
        s.box(x - 0.075, x + 0.075, -0.1, 1.05, -0.3, -0.08, 'timber', 'xXYz')
    for k in range(9):
        x = 0.25 + 0.5 * k
        s.box(x - 0.04, x + 0.04, 0.86, 0.94, -0.02, 0.96, 'timber', 'xXyY')
    for z0, z1 in ((0.45, 0.51), (0.92, 1.0)):
        s.box(0, BAY, 0.85, 0.95, z0, z1, 'timber', 'yYzZ')
    return s


def balcony_timber_end():
    s = Sink()
    s.box(-0.04, 0.04, 0.86, 0.94, -0.02, 0.96, 'timber', 'xXyY')
    for z0, z1 in ((0.45, 0.51), (0.92, 1.0)):
        s.box(-0.03, 0.03, -0.05, 0.9, z0, z1, 'timber', 'xXzZ')
    return s


def balcony_roof_bay():
    """Tiled pent from 2.85 under it at the wall, falling 20 degrees to 1.25 out, on a beam and 2 posts."""
    s = Sink()
    k, zw, y1 = 0.36, 2.85, 1.25
    zf = zw - k * (y1 + 0.05)
    s.prism([(-0.05, zw), (y1, zf), (y1, zf + 0.08), (-0.05, zw + 0.08)], 'x', 0, BAY, 'tile',
            mats=['timber', 'tile', 'tile', 'tile'])
    s.box(0, BAY, 0.84, 0.96, 2.40, 2.55, 'timber', 'xXyYz')
    for x in (1.0, 3.5):
        s.box(x - 0.06, x + 0.06, 0.84, 0.96, -0.02, 2.45, 'timber', 'xXyY')
    return s


def balcony_masonry_bay():
    """Brick slab 0.9 out on 3 travertine corbels, brick parapet 0.9 with a travertine coping."""
    s = Sink()
    s.box(0, BAY, -0.05, 0.9, -0.2, 0.0, 'brick', 'xXYzZ')
    s.box(0, BAY, 0.6, 0.85, -0.05, 0.8, 'brick', 'xXyY')
    s.box(0, BAY, 0.57, 0.9, 0.78, 0.9, 'travertine')
    corbel = [(-0.05, -0.7), (0.2, -0.7), (0.75, -0.25), (0.75, -0.15), (-0.05, -0.15)]
    for x in (0.75, 2.25, 3.75):
        s.prism(corbel, 'x', x - 0.15, x + 0.15, 'travertine', skip=(3, 4))
    return s


def balcony_masonry_end():
    s = Sink()
    s.box(-0.13, 0.13, -0.05, 0.88, -0.22, 0.8, 'brick', 'xXYz')
    s.box(-0.15, 0.15, -0.05, 0.93, 0.74, 0.94, 'travertine', 'xXYzZ')
    return s


def jetty_bracket():
    """A cantilevered joist 0.9 out under the jetty, propped by a raking strut from 1.0 down the wall."""
    s = Sink()
    s.box(-0.08, 0.08, -0.05, 0.95, -0.22, 0.03, 'timber', 'xXYz')
    s.beam((0, -0.06, -1.0), (0, 0.72, -0.12), 0.12, 0.12, 'timber', faces='sSuU')
    return s


# ------------------------------------------------------------------ arcade (z 0 = lot floor)
def arcade_pier():
    """Brick pier 0.9 square on a travertine base, travertine impost at 3.6; the brick runs on to 4.85."""
    s = Sink()
    s.box(-0.5, 0.5, -0.9, 0.1, -0.5, 0.3, 'travertine', 'xXyYZ')
    s.box(-0.45, 0.45, -0.85, 0.05, 0.25, 4.85, 'brick', 'xXyY')
    s.box(-0.5, 0.5, -0.9, 0.1, 3.6, 3.75, 'travertine')
    return s


def arcade_arch():
    """Segmental brick arch over 3.6 between piers: springing 3.75, crown 4.35 (4.2 clear), 8 segments."""
    s = Sink()
    span, spring, rise, top, y0, y1 = 3.6, 3.75, 0.6, 4.85, -0.55, 0.05
    R = ((span / 2) ** 2 + rise ** 2) / (2 * rise)
    cz, half = spring + rise - R, math.asin(span / 2 / R)
    curve = [(span / 2 - R * math.sin(half - 2 * half * i / 8), cz + R * math.cos(half - 2 * half * i / 8))
             for i in range(9)]
    curve[0], curve[-1] = (0.0, spring), (span, spring)
    face = curve + [(span, top), (0.0, top)]
    for y, look in ((y0, -1), (y1, 1)):
        s.poly([(x, y, z) for x, z in face], (0, look, 0), 'brick')
    for i in range(8):
        (xa, za), (xb, zb) = curve[i], curve[i + 1]
        s.poly([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)],
               (span / 2 - (xa + xb) / 2, 0, cz - (za + zb) / 2), 'brick')
    s.box(0, span, y0, y1, spring, top, 'brick', 'xXZ')
    return s


# ------------------------------------------------------------------ outside stair
def stair_outside():
    """Brick stair 1.0 wide against a wall: 15 risers of 0.2 on goings of 0.28 to a landing 1.4 long at 3.0,
    travertine treads, a brick parapet 0.25 thick and 0.9 high, a plank door with a lintel off the landing."""
    s = Sink()
    G, R, N, L, y0, y1 = 0.28, 0.2, 15, 1.4, -0.12, 1.0
    xl = (N - 1) * G
    xe = xl + L
    zt = N * R
    # outer side, triangulated by hand: the inner corners of the steps are collinear, so an ngon would give
    # zero-area triangles. A fan from the far foot under the line of inner corners, a tooth above it per step.
    E = (xe, -0.1)
    line = [(i * G, i * R) for i in range(N)]
    tris = [[(0, -0.1), E, line[0]], [E, (xe, zt), (xl, zt)], [E, (xl, zt), line[-1]]]
    for i in range(N - 1):
        tris += [[E, line[i], line[i + 1]], [line[i], (i * G, (i + 1) * R), line[i + 1]]]
    for t in tris:
        s.poly([(x, y1, z) for x, z in t], (0, 1, 0), 'brick')
    s.box(xe - 0.5, xe, y0, y1, -0.1, zt, 'brick', 'X')
    for i in range(N):
        z0 = -0.1 if i == 0 else i * R
        s.poly([(i * G, y0, z0), (i * G, y1, z0), (i * G, y1, (i + 1) * R), (i * G, y0, (i + 1) * R)],
               (-1, 0, 0), 'brick')
        x1 = (i + 1) * G if i < N - 1 else xe
        s.poly([(i * G, y0, (i + 1) * R), (x1, y0, (i + 1) * R), (x1, y1, (i + 1) * R), (i * G, y1, (i + 1) * R)],
               (0, 0, 1), 'travertine')
    k = R / G
    xs = -0.05
    xd = (zt + 0.95 - 1.1) / k
    par = [(xs, k * xs - 0.05), (xl, k * xl - 0.05), (xl, zt - 0.05), (xe + 0.05, zt - 0.05),
           (xe + 0.05, zt + 0.95), (xd, zt + 0.95), (xs, k * xs + 1.1)]
    s.prism(par, 'y', 0.8, 1.05, 'brick', skip=(0, 1, 2))
    dx = xl + 0.15
    leaf(s, dx - 0.03, dx + 1.13, zt + 2.3, bottom=zt - 0.03)
    s.box(dx - 0.25, dx + 1.35, -0.2, 0.05, zt + 2.25, zt + 2.5, 'timber')
    return s


def sign_relief():
    s = Sink()
    s.box(0, 0.5, -0.02, 0.06, 0, 0.4, 'terracotta', 'xXYzZ')
    return s


PARTS = [
    ('K09_shop_lintel_0300', shop_lintel, 12),
    ('K09_shop_arch_0300', shop_arch, 28),
    ('K09_shop_threshold_0300', shop_threshold, 12),
    ('K09_shop_shutter_0300', shop_shutter, 16),
    ('K09_shop_shutter_half_0200', shop_shutter_half, 12),
    ('K09_door_stair', door_stair, 40),
    ('K09_door_house', door_house, 30),
    ('K09_door_entrance', door_entrance, 90),
    ('K09_win_sill', win_sill, 12),
    ('K09_win_shutters_open', win_shutters_open, 24),
    ('K09_win_shutters_shut', win_shutters_shut, 12),
    ('K09_win_shutter_hanging', win_shutter_hanging, 12),
    ('K09_win_lattice', win_lattice, 56),
    ('K09_win_arch', win_arch, 12),
    ('K09_balcony_timber_bay_0450', balcony_timber_bay, 180),
    ('K09_balcony_timber_end', balcony_timber_end, 30),
    ('K09_balcony_roof_bay_0450', balcony_roof_bay, 60),
    ('K09_balcony_masonry_bay_0450', balcony_masonry_bay, 110),
    ('K09_balcony_masonry_end', balcony_masonry_end, 20),
    ('K09_jetty_bracket', jetty_bracket, 20),
    ('K09_arcade_pier', arcade_pier, 36),
    ('K09_arcade_arch_0360', arcade_arch, 160),
    ('K09_stair_outside', stair_outside, 220),
    ('K09_sign_relief', sign_relief, 12),
]

run('K09_insula', {n: f() for n, f, _ in PARTS}, HERE, budget={n: b for n, _, b in PARTS})
