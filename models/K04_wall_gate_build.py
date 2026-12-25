"""K4, walls and gates: the parts the game tiles along a wall record and stands at a gate.

    blender --background --python models/K04_wall_gate_build.py
    python3 tools/models/convert.py models/K04_wall_gate.glb

Writes models/K04_wall_gate.blend and .glb.
Every part is at the origin in the `export` collection; `ref` holds a sample run.

Frame: +X runs along the wall, +Y is out of the city, Z is up, the wall line is
Y = 0 and the wall is 4.0 thick (Y -2 to +2). A bay is 4.0 long on X 0..4.
A gate part is centred on X = 0 at the opening; its origin is on the wall line
at ground level and it reaches 1 m below.

Parts:
  wall_bay_0400    curtain wall, 10 m, wall walk with a parapet and merlons on the
                   outer side. Stretched in X to fit a piece, in Z above 0 to the
                   record's height.
  wall_stump_0400  broken length of an absorbed wall, up to 3.4 m.
  agger_bank_0400  earth bank behind the agger wall, 15 m thick, ground colour.
  gate_towers      old tufa gate: a gatehouse with a gallery of three windows over the arch,
                   between two towers that stand forward, and the torn ends of the wall.
  gate_tower       the plainer sort: one tower, a wall walk over the arch, the other side in ruin.
  gate_double      the Porta Carmentalis: a second, narrow passage with its doors shut.
  gate_aqueduct    the Porta Capena: an old arch that carries a water channel, wet and mossy.
  gate_horned_head the bronze head with horns over the arch of the Porta Raudusculana, laid on gate_towers.
  gate_arch_single standing travertine arch of the consuls.
  gate_arch_triple the Esquiline arch: a tall middle with pilasters, a lower opening set back on each side.
  gate_agger       the gate through the rampart: two towers and an arch, the wall walk carried over it.
  Every main opening is 4.8 m wide (5.0 in the triple arch).

Heights, tower sizes and windows are estimates: no gate of the republican wall stands to its full height.
"""
import sys, os, math, random
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for glTF export
import bpy
import bmesh

NAME = 'K04_wall_gate'
PALETTE = {'tufa_block': 0xb2a88e, 'peperino': 0x9a9384, 'travertine': 0xddd2bc, 'travertine_block': 0xe4dac6, 'ground': 0x9c9273,
           'timber': 0x7b5b3d, 'bronze_dark': 0x6e5530, 'shadow': 0x2b2622, 'roof_moss': 0x5b573f, 'tile_red': 0xa9705a}
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else '.'
ARCH_SIDES = 15       # per half circle: one to a wedge stone, with a keystone in the middle
T = 4.0               # wall thickness
PROUD = 0.2           # cornices and caps stand this far out


class Sink:
    """Collects flat polygons, each wound to face outward by its own normal."""

    def __init__(self):
        self.V, self.F, self.M = [], [], []

    def poly(self, pts, look, mat):
        """`look` is a direction the face must point towards (dot > 0)."""
        nx = ny = nz = 0.0
        for i in range(len(pts)):          # Newell normal
            a, b = pts[i], pts[(i + 1) % len(pts)]
            nx += (a[1] - b[1]) * (a[2] + b[2])
            ny += (a[2] - b[2]) * (a[0] + b[0])
            nz += (a[0] - b[0]) * (a[1] + b[1])
        if nx * look[0] + ny * look[1] + nz * look[2] < 0:
            pts = list(reversed(pts))
        n = len(self.V)
        self.V.extend(pts)
        self.F.append(list(range(n, n + len(pts))))
        self.M.append(mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, faces='xXyYZz'):
        if 'x' in faces:
            self.poly([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), mat)
        if 'X' in faces:
            self.poly([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), mat)
        if 'y' in faces:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), mat)
        if 'Y' in faces:
            self.poly([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), mat)
        if 'Z' in faces:
            self.poly([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), mat)
        if 'z' in faces:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), mat)

    def prism(self, profile, x0, x1, mat):
        """A profile in (y, z), a closed convex-or-not polygon, extruded along X from x0 to x1."""
        self.poly([(x0, y, z) for y, z in profile], (-1, 0, 0), mat)
        self.poly([(x1, y, z) for y, z in profile], (1, 0, 0), mat)
        for i in range(len(profile)):
            (ya, za), (yb, zb) = profile[i], profile[(i + 1) % len(profile)]
            # Outward is to the right of the edge as the profile runs counter-clockwise in (y, z).
            self.poly([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], (0, zb - za, ya - yb), mat)


def r2(v):
    return round(v, 2)


def arched_block(s, xc, half, spring, top, y0, y1, mat, top_face=True):
    """The masonry over one arched opening: x xc-half..xc+half, from the springing line up to `top`,
    cut by a semicircle, faces front and back, the soffit and the top. No sides: piers stand there."""
    curve = [(r2(xc - half * math.cos(math.pi * i / ARCH_SIDES)), r2(spring + half * math.sin(math.pi * i / ARCH_SIDES)))
             for i in range(ARCH_SIDES + 1)]
    for y, look in ((y0, (0, -1, 0)), (y1, (0, 1, 0))):
        s.poly([(x, y, z) for x, z in curve] + [(xc + half, y, top), (xc - half, y, top)], look, mat)
    for i in range(ARCH_SIDES):
        (xa, za), (xb, zb) = curve[i], curve[i + 1]
        s.poly([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], (0, 0, -1), mat)
    if top_face:   # left off where a slab sits on it, so no two faces share the plane
        s.poly([(xc - half, y0, top), (xc + half, y0, top), (xc + half, y1, top), (xc - half, y1, top)], (0, 0, 1), mat)


# ------------------------------------------------------------------- the parts
def wall_bay():
    s = Sink()
    s.box(0, 4, -2, 2, -1.0, 9.0, 'tufa_block', 'xXyY')                  # the body, its top shows only inside the parapets
    s.poly([(0, -2, 9.0), (4, -2, 9.0), (4, 2, 9.0), (0, 2, 9.0)], (0, 0, 1), 'tufa_block')
    s.box(0, 4, 1.4, 2.0, 9.0, 9.4, 'tufa_block', 'xXyYZ')              # outer parapet
    s.box(0, 4, -2.0, -1.6, 9.0, 9.6, 'tufa_block', 'xXyYZ')            # inner rail
    for x0, x1 in ((0.4, 1.6), (2.4, 3.6)):
        s.box(x0, x1, 1.4, 2.0, 9.4, 10.0, 'tufa_block', 'xXyYZ')       # merlons
    return s


def wall_stump():
    s = Sink()
    s.box(0, 4, -2, 2, -1.0, 2.4, 'tufa_block', 'xXyYZ')
    s.box(0.3, 2.1, -1.8, 1.9, 2.4, 3.4, 'tufa_block', 'xXyYZ')
    s.box(2.7, 3.7, -1.6, 2.0, 2.4, 2.9, 'tufa_block', 'xXyYZ')
    return s


def agger_bank():
    s = Sink()
    # Profile (y, z), counter-clockwise: inner toe, up the slope to the flat top, wall side, down.
    s.prism([(-17.0, -1.0), (-2.0, -1.0), (-2.0, 8.0), (-5.0, 8.0)], 0, 4, 'ground')
    return s


HALF = 2.4            # the way through every tufa gate
SPRING = 3.0          # and the height its arch springs from
BAND = 6.3            # floor of the room over it, marked all round by a string course


def wedges(s, xc, half, spring, ring, y, side, mat, proud=0.12, key=0.12):
    """The wedge stones round an arch, standing `proud` of the face at `y` on the side `side` (-1 or 1), with open joints; the
    keystone is `key` longer and prouder."""
    n, gap = ARCH_SIDES, 0.007
    for i in range(n):
        mid = i == n // 2
        a0, a1 = math.pi * (i / n + gap / 2), math.pi * ((i + 1) / n - gap / 2)
        out, ro = proud + (key if mid else (0.03 if i % 2 else 0.0)), half + ring + (key if mid else 0)
        p = [(xc - r * math.cos(a), spring + r * math.sin(a)) for r, a in ((half, a0), (ro, a0), (ro, a1), (half, a1))]
        cx, cz = sum(q[0] for q in p) / 4, sum(q[1] for q in p) / 4
        s.poly([(x, y + side * out, z) for x, z in p], (0, side, 0), mat)
        for j in range(4):
            (xa, za), (xb, zb) = p[j], p[(j + 1) % 4]
            look = ((xa + xb) / 2 - cx, 0, (za + zb) / 2 - cz)
            s.poly([(xa, y, za), (xb, y, zb), (xb, y + side * out, zb), (xa, y + side * out, za)], look, mat)


def imposts(s, xc, half, spring, y0, y1, reach, mat, proud=0.12):
    """The moulding an arch springs from: along both jambs of the passage and `reach` along the faces."""
    for sign in (-1, 1):
        x0, x1 = sorted((xc + sign * (half - proud), xc + sign * (half + reach)))
        s.box(x0, x1, y0 - proud, y1 + proud, spring - 0.32, spring - 0.12, mat)
        x0, x1 = sorted((xc + sign * (half - proud / 2), xc + sign * (half + reach - 0.05)))
        s.box(x0, x1, y0 - proud / 2, y1 + proud / 2, spring - 0.48, spring - 0.32, mat, 'xXyYz')


def window_row(s, x0, x1, z0, z1, y, side, windows, mat, deep=0.4):
    """A wall face at `y` that looks to `side`, from x0 to x1 and z0 to z1, with round-headed windows cut in it:
    (middle, half width, sill, height). What is behind them is one `shadow` rectangle each, `deep` in."""
    look, back = (0, side, 0), y - side * deep
    n, at, left = 6, x0, []      # `left`: the heights at which the window before meets the wall beside it, so that the edges match
    for xc, half, sill, height in sorted(windows):
        a, b, spring = xc - half, xc + half, sill + height - half
        s.poly([(at, y, z0), (a, y, z0), (a, y, sill), (a, y, spring), (a, y, z1), (at, y, z1)] + [(at, y, z) for z in left], look, mat)
        s.poly([(a, y, z0), (b, y, z0), (b, y, sill), (a, y, sill)], look, mat)
        curve = [(xc - half * math.cos(math.pi * i / n), spring + half * math.sin(math.pi * i / n)) for i in range(n + 1)]
        s.poly([(x, y, z) for x, z in curve] + [(b, y, z1), (a, y, z1)], look, mat)
        for (xa, za), (xb, zb) in zip(curve, curve[1:]):
            s.poly([(xa, y, za), (xb, y, zb), (xb, back, zb), (xa, back, za)], (xc - (xa + xb) / 2, 0, spring - (za + zb) / 2), mat)
        s.poly([(a, y, sill), (a, y, spring), (a, back, spring), (a, back, sill)], (1, 0, 0), mat)
        s.poly([(b, y, sill), (b, y, spring), (b, back, spring), (b, back, sill)], (-1, 0, 0), mat)
        s.poly([(a, y, sill), (b, y, sill), (b, back, sill), (a, back, sill)], (0, 0, 1), mat)
        s.poly([(a, back, sill), (b, back, sill), (b, back, sill + height), (a, back, sill + height)], look, 'shadow')
        at, left = b, [spring, sill]
    s.poly([(at, y, z0), (x1, y, z0), (x1, y, z1), (at, y, z1)] + [(at, y, z) for z in left], look, mat)


def crown(s, x0, x1, y0, y1, z, sides, lost=(), mat='tufa_block'):
    """A string course, a parapet and broad merlons with cap stones on the edge of a flat top at `z`. `sides` are the edges
    that carry the parapet (x, X, y, Y); `lost` the merlons that have fallen, by their number: a stump is left."""
    p, t, wide = 0.18, 0.5, 1.15
    s.box(x0 - p, x1 + p, y0 - p, y1 + p, z, z + 0.3, 'peperino')
    p, z, k = 0.1, z + 0.3, 0
    x0, x1, y0, y1 = x0 - p, x1 + p, y0 - p, y1 + p
    for c in sides:      # the runs along Y stop inside those along X, so that no two solids share a corner
        if c in 'yY':
            a0, a1 = x0, x1
        else:
            a0, a1 = y0 + (t if 'y' in sides else 0), y1 - (t if 'Y' in sides else 0)
        lo, hi = {'x': (x0, x0 + t), 'X': (x1 - t, x1), 'y': (y0, y0 + t), 'Y': (y1 - t, y1)}[c]

        def put(u0, u1, v0, v1, za, zb, m, faces='xXyYZ'):
            s.box(*((u0, u1, v0, v1) if c in 'yY' else (v0, v1, u0, u1)), za, zb, m, faces)
        put(a0, a1, lo, hi, z, z + 0.55, mat)
        n = max(2, round((a1 - a0 + 0.8) / 2.0))
        if c in 'xX':
            n = max(1, n - 1)
        for i in range(n):
            k += 1
            u = a0 + (a1 - a0 - wide) * (i / (n - 1)) if c in 'yY' else a0 + (a1 - a0) * (i + 1) / (n + 1) - wide / 2
            if k in lost:
                put(u + 0.1, u + wide * 0.6, lo + 0.03, hi - 0.05, z + 0.55, z + 0.78, mat)
                continue
            put(u, u + wide, lo + 0.03, hi - 0.03, z + 0.55, z + 1.15, mat)
            put(u - 0.06, u + wide + 0.06, lo - 0.04, hi + 0.04, z + 1.15, z + 1.28, 'peperino', 'xXyYZz')


def hipped(s, x0, x1, y0, y1, z, rise=1.35, over=0.45):
    """A low roof of tiles on four slopes, its eaves `over` the walls: a tower that people live in now."""
    s.box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, z - 0.25, z, 'peperino', 'xXyYz')
    a, b, c, d = x0 - over, x1 + over, y0 - over, y1 + over
    xm, r = (x0 + x1) / 2, (x1 - x0) / 2 + over                                          # the ridge runs along Y
    ridge = ((xm, c + r, z + 0.12 + rise), (xm, d - r, z + 0.12 + rise))
    lo = [(a, c, z + 0.12), (b, c, z + 0.12), (b, d, z + 0.12), (a, d, z + 0.12)]
    s.poly([lo[0], lo[1], ridge[0]], (0, -1, 1), 'tile_red')
    s.poly([lo[2], lo[3], ridge[1]], (0, 1, 1), 'tile_red')
    s.poly([lo[1], lo[2], ridge[1], ridge[0]], (1, 0, 1), 'tile_red')
    s.poly([lo[3], lo[0], ridge[0], ridge[1]], (-1, 0, 1), 'tile_red')
    s.box(a, b, c, d, z, z + 0.12, 'timber', 'xXyYz')


def tower(s, x0, x1, y0, y1, top, lost=(), roof=False):
    """A square tower on a plinth, with a string course in line with the gatehouse, narrow windows and a battlement or a roof."""
    s.box(x0 - 0.15, x1 + 0.15, y0 - 0.15, y1 + 0.15, -1.0, 0.75, 'tufa_block', 'xXyYZ')
    s.box(x0, x1, y0, y1, 0.75, BAND, 'tufa_block', 'xX')
    s.box(x0, x1, y0, y1, BAND, top, 'tufa_block', 'xX')
    mid = (x0 + x1) / 2
    for y, side in ((y0, -1), (y1, 1)):
        window_row(s, x0, x1, 0.75, BAND, y, side, [(mid, 0.2, 4.1, 1.3)], 'tufa_block')
        window_row(s, x0, x1, BAND, top, y, side, [(mid - 0.8, 0.38, BAND + 0.95, 1.5), (mid + 0.8, 0.38, BAND + 0.95, 1.5)], 'tufa_block')
    s.box(x0 - 0.14, x1 + 0.14, y0 - 0.14, y1 + 0.14, BAND + 0.45, BAND + 0.7, 'peperino')
    if roof:
        hipped(s, x0, x1, y0, y1, top)
    else:
        crown(s, x0, x1, y0, y1, top, 'xXyY', lost)


def torn_wall(s, x, steps, y0=-1.9, y1=1.8):
    """The end of the city wall where it was pulled down: courses that step down away from the gate. `steps`: (length, height)."""
    sign = 1 if x > 0 else -1
    for i, (length, height) in enumerate(steps):
        a, b = sorted((x, x + sign * length))
        d = 0.12 * i
        s.box(a, b, y0 + d, y1 - 2 * d, -1.0, height, 'tufa_block', 'xXyYZ')
        x += sign * length


def leaves(s, half, y0, spring, shut=False):
    """The two leaves of the gate, of planks with bronze bands: open against the jambs, or shut."""
    w, t, top = half - 0.1, 0.12, spring - 0.55
    for sign in (-1, 1):
        def put(a0, a1, b0, b1, z0, z1, mat):      # a along the leaf from its hinge, b through it
            if shut:
                x = sorted((sign * (half - a0), sign * (half - a1)))
                s.box(x[0], x[1], y0 + b0, y0 + b1, z0, z1, mat)
            else:
                x = sorted((sign * (half - 0.05 - b0), sign * (half - 0.05 - b1)))
                s.box(x[0], x[1], y0 + a0, y0 + a1, z0, z1, mat)
        put(0.0, w + (0.08 if shut else 0), 0.0, t, 0.12, top, 'timber')
        for z in (0.5, top / 2, top - 0.5):
            put(0.02, w - 0.1, -0.05 if shut else t - 0.02, t + 0.05, z, z + 0.16, 'bronze_dark')


def jamb(s, x0, x1, y0, y1, spring, top, mat):
    """The masonry beside an opening. It is cut at the springing line, where the arch begins, so that the edges match."""
    s.box(x0, x1, y0, y1, -1.0, spring, mat, 'xXyY')
    s.box(x0, x1, y0, y1, spring, top, mat, 'xXyY')


def passage(s, x0, x1, y0, y1, top, mat='tufa_block', ring=0.75, trim='peperino'):
    """The masonry round the way through, from x0 to x1 and up to `top`, with its arch, wedge stones and imposts on both faces."""
    jamb(s, x0, -HALF, y0, y1, SPRING, top, mat)
    jamb(s, HALF, x1, y0, y1, SPRING, top, mat)
    arched_block(s, 0.0, HALF, SPRING, top, y0, y1, mat, top_face=False)
    for y, side in ((y0, -1), (y1, 1)):
        wedges(s, 0.0, HALF, SPRING, ring, y, side, trim)
    imposts(s, 0.0, HALF, SPRING, y0, y1, ring + 0.03, trim)


def gallery(s, x0, x1, y0, y1, z0, z1, middles):
    """The room over the way through: a storey with a row of windows in both faces, on a sill course."""
    s.box(x0, x1, y0, y1, z0, z1, 'tufa_block', 'xX')
    for y, side in ((y0, -1), (y1, 1)):
        window_row(s, x0, x1, z0, z1, y, side, [(m, 0.47, z0 + 0.75, 1.65) for m in middles], 'tufa_block')
        a, b = sorted((y, y + side * 0.14))
        s.box(x0, x1, a, b, z0 + 0.45, z0 + 0.7, 'peperino', 'xXyYZz')


def gate_towers():
    s = Sink()
    passage(s, -3.3, 3.3, -3.0, 3.0, 6.3)
    gallery(s, -3.3, 3.3, -3.0, 3.0, 6.3, 9.3, (-1.9, 0.0, 1.9))
    crown(s, -3.3, 3.3, -3.0, 3.0, 9.3, 'yY', lost=(3,))
    leaves(s, HALF, -0.6, SPRING)
    tower(s, -7.1, -3.3 - 0.02, -2.7, 4.0, 10.3, roof=True)
    tower(s, 3.3 + 0.02, 7.1, -2.7, 4.0, 10.3, (3, 6))
    torn_wall(s, -7.1, ((0.45, 8.3), (0.45, 7.1)))
    torn_wall(s, 7.1, ((0.4, 5.9), (0.5, 3.5)))
    return s


def gate_tower():
    s = Sink()
    passage(s, -3.3, 4.3, -2.6, 2.6, 7.6)
    crown(s, -3.3, 4.3, -2.6, 2.6, 7.6, 'yY', lost=(1, 4, 8))
    leaves(s, HALF, -0.6, SPRING)
    tower(s, -7.3, -3.3 - 0.02, -2.3, 3.7, 10.0, (3, 5))
    torn_wall(s, -7.3, ((0.7, 6.5),))
    torn_wall(s, 4.3, ((0.9, 7.1), (0.9, 5.3), (1.1, 3.5), (0.8, 1.8)))
    return s


def gate_double():
    s = Sink()
    xc, half, spring, top = 5.0, 1.15, 2.6, 6.3
    jamb(s, -3.3, -HALF, -3.0, 3.0, SPRING, top, 'tufa_block')
    jamb(s, HALF, (HALF + xc - half) / 2, -3.0, 3.0, SPRING, top, 'tufa_block')
    jamb(s, (HALF + xc - half) / 2, xc - half, -3.0, 3.0, spring, top, 'tufa_block')
    jamb(s, xc + half, 7.4, -3.0, 3.0, spring, top, 'tufa_block')
    for c, h, z in ((0.0, HALF, SPRING), (xc, half, spring)):
        arched_block(s, c, h, z, top, -3.0, 3.0, 'tufa_block', top_face=False)
        for y, side in ((-3.0, -1), (3.0, 1)):
            wedges(s, c, h, z, 0.6 if c == 0 else 0.5, y, side, 'peperino')
        imposts(s, c, h, z, -3.0, 3.0, 0.62 if c == 0 else 0.52, 'peperino')
    leaves(s, HALF, -0.6, SPRING)
    # The second passage is shut: a wall of planks up to the crown of its arch, with bands, deep in the opening.
    s.box(xc - half - 0.05, xc + half + 0.05, 1.7, 1.86, -1.0, spring + half - 0.02, 'timber', 'yY')
    for z in (0.5, 1.3, 2.1, 2.9):
        s.box(xc - half + (0.2 if z > spring else 0.02), xc + half - (0.2 if z > spring else 0.02), 1.64, 1.92, z, z + 0.14, 'bronze_dark')
    gallery(s, -3.3, 7.4, -3.0, 3.0, top, 9.3, (-1.9, 0.0, 1.9, 4.1, 5.9))
    crown(s, -3.3, 7.4, -3.0, 3.0, 9.3, 'yYX', lost=(2, 7))
    tower(s, -7.1, -3.3 - 0.02, -2.7, 4.0, 10.3, roof=True)
    torn_wall(s, -7.1, ((0.4, 7.7), (0.5, 5.3)))
    torn_wall(s, 7.4, ((0.6, 4.1),))
    return s


def gate_aqueduct():
    s = Sink()
    x, d, top = 5.0, 2.25, 7.0
    passage(s, -x, x, -d, d, top)
    s.box(-x - 0.12, x + 0.12, -d - 0.15, d + 0.15, top, top + 0.3, 'peperino')
    s.box(-x, x, -1.3, 1.3, top + 0.3, top + 2.0, 'tufa_block', 'xXyY')                 # the channel
    for i in range(6):                                                                  # and its cover slabs, one shifted
        a = -x - 0.1 + i * 1.7
        s.box(a + 0.03, a + 1.67, -1.5, 1.5, top + 2.0, top + 2.24 + (0.06 if i == 3 else 0), 'peperino')
    # Where it leaks: moss under the slabs and under the string course, ragged below, with a few long runs.
    rng = random.Random(6)
    for side in (-1, 1):
        for y, z1, deep, runs in ((1.36, top + 2.0, 0.35, (-3.8, 1.1, 3.4)), (d + 0.06, top, 0.3, (-4.2, -3.1, 2.9, 4.0))):
            u = -x + 0.05
            while u < x - 0.4:
                end = min(x - 0.05, u + rng.uniform(1.2, 2.6))
                pts, v = [(u, z1), (end, z1)], end
                while v > u + 0.12:
                    v = max(u, v - rng.uniform(0.09, 0.22))
                    near = min(abs(v - r) for r in runs)
                    long = max(0.0, 1.0 - near / 0.45) * rng.uniform(1.0, 1.9)
                    if v > u:
                        pts.append((v, z1 - (rng.uniform(0.06, deep) + long) * min(1.0, (v - u) / 0.3 + 0.15, (end - v) / 0.3 + 0.15)))
                s.poly([(px, side * y, pz) for px, pz in pts], (0, side, 0), 'roof_moss')
                u = end + rng.uniform(0.1, 0.5)
    return s


def gate_horned_head():
    """A head with two horns, in the middle over the arch of gate_towers, on the side away from the city."""
    s = Sink()
    y, z = 3.24, 6.05
    s.box(-0.52, 0.52, 3.0, y, z - 0.62, z + 0.62, 'peperino', 'xXyYZz')
    rows = ((-0.42, 0.10, 0.16), (-0.22, 0.24, 0.30), (0.1, 0.29, 0.36), (0.32, 0.22, 0.26), (0.42, 0.08, 0.12))   # height, half width, how far out
    for (za, wa, da), (zb, wb, db) in zip(rows, rows[1:]):
        for side in (-1, 1):
            s.poly([(side * wa, y, z + za), (side * wa * 0.55, y + da, z + za), (side * wb * 0.55, y + db, z + zb), (side * wb, y, z + zb)], (side, 0.6, 0), 'bronze_dark')
        s.poly([(-wa * 0.55, y + da, z + za), (wa * 0.55, y + da, z + za), (wb * 0.55, y + db, z + zb), (-wb * 0.55, y + db, z + zb)], (0, 1, 0), 'bronze_dark')
    for (h, w, d), up in ((rows[0], -1), (rows[-1], 1)):
        s.poly([(-w, y, z + h), (w, y, z + h), (w * 0.55, y + d, z + h), (-w * 0.55, y + d, z + h)], (0, 0, up), 'bronze_dark')
    s.poly([(-0.06, y + 0.35, z - 0.08), (0.06, y + 0.35, z - 0.08), (0.0, y + 0.45, z - 0.08)], (0, 0, -1), 'bronze_dark')     # the nose
    for side in (-1, 1):
        s.poly([(side * 0.06, y + 0.34, z - 0.08), (0.0, y + 0.45, z - 0.08), (0.0, y + 0.34, z + 0.14)], (side, 0.3, 0.1), 'bronze_dark')
        path = [(0.16, 0.30, 0.09), (0.36, 0.40, 0.075), (0.46, 0.60, 0.05), (0.40, 0.80, 0.0)]                                  # a horn: out, up, thickness
        for (xa, za, ra), (xb, zb, rb) in zip(path, path[1:]):
            ax, az = xb - xa, zb - za
            l = math.hypot(ax, az)
            nx, nz = -az / l, ax / l
            def ringed(x0, z0, r):
                return [(side * (x0 + nx * r * c), y + 0.16 + r * e, z + z0 + nz * r * c) for c, e in ((1, 0), (0, 1), (-1, 0), (0, -1))]
            p, q = ringed(xa, za, ra), ringed(xb, zb, rb)
            for i in range(4):
                j = (i + 1) % 4
                look = tuple((p[i][k] + p[j][k]) / 2 - (side * xa, y + 0.16, z + za)[k] for k in range(3))
                s.poly([p[i], p[j], q[i]] if rb == 0 else [p[i], p[j], q[j], q[i]], look, 'bronze_dark')
    return s


def gate_arch_single():
    s = Sink()
    half, pier, depth, spring, top = 2.4, 2.6, 2.25, 4.5, 9.0
    m, t = 'travertine_block', 'travertine'
    for sign in (-1, 1):
        x0, x1 = sorted((sign * half, sign * (half + pier)))
        jamb(s, x0, x1, -depth, depth, spring, top, m)
        x0, x1 = sorted((sign * (half - 0.08), sign * (half + pier + 0.12)))
        s.box(x0, x1, -depth - 0.12, depth + 0.12, -1.0, 0.55, m, 'xXyYZ')                  # plinth
    arched_block(s, 0.0, half, spring, top, -depth, depth, m, top_face=False)
    for y, side in ((-depth, -1), (depth, 1)):
        wedges(s, 0.0, half, spring, 0.62, y, side, t, proud=0.08, key=0.1)
    imposts(s, 0.0, half, spring, -depth, depth, pier + 0.12, t)
    w = half + pier
    for p, z0, z1 in ((0.1, 7.45, 7.7), (0.28, 7.7, 7.9), (0.42, 7.9, 8.1)):                # the cornice, in three steps
        s.box(-w - p, w + p, -depth - p, depth + p, z0, z1, t)
    s.box(-w - 0.2, w + 0.2, -depth - 0.2, depth + 0.2, top, top + 0.22, t)                  # the top of the attic, which carries the letters
    s.box(-w + 0.1, w - 0.1, -depth + 0.1, depth - 0.1, top + 0.22, top + 0.6, m, 'xXyYZ')
    return s


def pilaster(s, x0, x1, y, side, z0, z1, mat):
    """A flat pilaster with a stepped base and a leafy capital that widens upwards."""
    def slab(grow, out, a, b, faces='xXyYZz'):
        lo, hi = sorted((y, y + side * out))
        s.box(x0 - grow, x1 + grow, lo, hi, a, b, mat, faces)
    slab(0.12, 0.34, z0, z0 + 0.3)
    slab(0.06, 0.28, z0 + 0.3, z0 + 0.5, 'xXyYZ')
    slab(0.0, 0.2, z0 + 0.5, z1 - 1.0, 'xXyY')
    slab(0.05, 0.25, z1 - 1.0, z1 - 0.9)
    for grow, out, a, b in ((0.0, 0.21, 0.9, 0.55), (0.06, 0.29, 0.55, 0.2)):                # two rows of leaves, each leaning out
        n, w = 3, (x1 - x0 + 2 * grow) / 3
        for i in range(n):
            u0, u1 = x0 - grow + i * w + 0.02, x0 - grow + (i + 1) * w - 0.02
            za, zb, y0, y1 = z1 - a, z1 - b, y + side * out, y + side * (out + 0.1)
            s.poly([(u0, y0, za), (u1, y0, za), (u1, y1, zb), (u0, y1, zb)], (0, side, 0), mat)
            s.poly([(u0, y1, zb), (u1, y1, zb), (u1, y, zb), (u0, y, zb)], (0, 0, 1), mat)
            for u, look in ((u0, -1), (u1, 1)):
                s.poly([(u, y, za), (u, y0, za), (u, y1, zb), (u, y, zb)], (look, 0, 0), mat)
    slab(0.0, 0.24, z1 - 0.2, z1 - 0.14, 'xXyY')
    slab(0.16, 0.42, z1 - 0.14, z1)


def gate_arch_triple():
    s = Sink()
    m, t = 'travertine_block', 'travertine'
    half, spring, w, depth, top = 2.5, 4.7, 4.5, 2.0, 8.2
    for sign in (-1, 1):
        x0, x1 = sorted((sign * half, sign * w))
        jamb(s, x0, x1, -depth, depth, spring, top, m)
        for y, side in ((-depth, -1), (depth, 1)):
            pilaster(s, min(sign * 3.5, sign * 4.25), max(sign * 3.5, sign * 4.25), y, side, 0.6, top, t)
        x0, x1 = sorted((sign * (half - 0.08), sign * (w + 0.12)))
        s.box(x0, x1, -depth - 0.45, depth + 0.45, -1.0, 0.6, m, 'xXyYZ')
    arched_block(s, 0.0, half, spring, top, -depth, depth, m, top_face=False)
    for y, side in ((-depth, -1), (depth, 1)):
        wedges(s, 0.0, half, spring, 0.6, y, side, t, proud=0.08, key=0.16)
    imposts(s, 0.0, half, spring, -depth, depth, 0.7, t)
    for p, z0, z1 in ((0.24, 0.0, 0.28), (0.3, 0.28, 0.6), (0.36, 0.6, 0.7), (0.26, 0.7, 1.4), (0.42, 1.4, 1.55), (0.62, 1.55, 1.75), (0.72, 1.75, 1.95)):
        s.box(-w - p, w + p, -depth - p, depth + p, top + z0, top + z1, t if p != 0.26 else m)            # architrave, frieze, cornice
    s.box(-w - 0.1, w + 0.1, -depth - 0.1, depth + 0.1, top + 1.95, top + 2.4, m, 'xXyYZ')
    # The side openings, lower and set back.
    xc, h, sp, d, st = 6.75, 1.35, 3.1, 1.45, 6.0
    for sign in (-1, 1):
        for a, b in ((w, xc - h), (xc + h, 10.2)):
            x0, x1 = sorted((sign * a, sign * b))
            jamb(s, x0, x1, -d, d, sp, st, m)
        arched_block(s, sign * xc, h, sp, st, -d, d, m, top_face=False)
        for y, side in ((-d, -1), (d, 1)):
            wedges(s, sign * xc, h, sp, 0.48, y, side, t, proud=0.08, key=0.1)
        imposts(s, sign * xc, h, sp, -d, d, 0.55, t)
        x0, x1 = sorted((sign * (w + 0.05), sign * 10.2))
        for p, z0, z1 in ((0.1, 0.0, 0.3), (0.24, 0.3, 0.5), (0.36, 0.5, 0.7)):
            s.box(x0 - (p if sign < 0 else 0), x1 + (p if sign > 0 else 0), -d - p, d + p, st + z0, st + z1, t)
        s.box(x0, x1, -d + 0.1, d - 0.1, st + 0.7, st + 1.05, m, 'xXyYZ')
    return s


def gate_agger():
    s = Sink()
    passage(s, -3.4, 3.4, -2.0, 2.0, 8.7)
    s.box(-3.4, 3.4, -2.14, 2.14, 8.7, 9.0, 'peperino')
    s.box(-3.4, 3.4, 1.4, 2.0, 9.0, 9.6, 'tufa_block', 'xXyYZ')                              # outer parapet
    s.box(-3.4, 3.4, -2.0, -1.6, 9.0, 9.6, 'tufa_block', 'xXyYZ')                            # inner rail
    for x in (-2.75, -0.575, 1.6):
        s.box(x, x + 1.15, 1.45, 1.95, 9.6, 10.2, 'tufa_block', 'xXyYZ')
        s.box(x - 0.06, x + 1.21, 1.36, 2.04, 10.2, 10.33, 'peperino')
    leaves(s, HALF, -0.9, SPRING)
    tower(s, -7.2, -3.4, -2.25, 4.3, 11.6, (4,))
    tower(s, 3.4, 7.2, -2.25, 4.3, 11.6, (7,))
    return s


def parts():
    return {
        'K04_wall_bay_0400': wall_bay(),
        'K04_wall_stump_0400': wall_stump(),
        'K04_agger_bank_0400': agger_bank(),
        'K04_gate_towers': gate_towers(),
        'K04_gate_tower': gate_tower(),
        'K04_gate_double': gate_double(),
        'K04_gate_aqueduct': gate_aqueduct(),
        'K04_gate_horned_head': gate_horned_head(),
        'K04_gate_arch_single': gate_arch_single(),
        'K04_gate_arch_triple': gate_arch_triple(),
        'K04_gate_agger': gate_agger(),
    }


# -------------------------------------------------------------------- blender
def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    v = PALETTE[key]
    srgb = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    m.diffuse_color = lin + [1.0]
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = lin + [1.0]
        bsdf.inputs['Roughness'].default_value = 1.0
    return m


def collection(name):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def make_object(name, sink, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in sink.V], [], sink.F)
    keys = [k for k in PALETTE if k in set(sink.M)]
    for k in keys:
        me.materials.append(material(k))
    idx = {k: n for n, k in enumerate(keys)}
    me.polygons.foreach_set('material_index', [idx[m] for m in sink.M])
    me.polygons.foreach_set('use_smooth', [False] * len(sink.F))
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    me.calc_loop_triangles()
    return ob, len(me.loop_triangles)


def main():
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    exp, ref = collection('export'), collection('ref')
    objs = {}
    for name, sink in parts().items():
        ob, tris = make_object(name, sink, exp)
        objs[name] = ob
        print(name, 'tris', tris)
    # A sample run in `ref`: four bays, the gate with two towers, spaced along +X at Y = 30.
    x = 0.0
    for part, length in (('K04_wall_bay_0400', 4),) * 4 + (('K04_gate_towers', 8),):
        ob = bpy.data.objects.new('ref_' + part, objs[part].data)
        ob.location = (x + (length if part.startswith('K04_gate') else 0), 30, 0)
        ref.objects.link(ob)
        x += 16 if part.startswith('K04_gate') else length
    base = os.path.join(HERE, NAME)
    bpy.ops.wm.save_as_mainfile(filepath=base + '.blend')
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_active_collection=True,
                              export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_texcoords=False, export_normals=False, export_tangents=False,
                              export_vertex_color='NONE', export_image_format='NONE',
                              export_animations=False, export_draco_mesh_compression_enable=False)


main()
