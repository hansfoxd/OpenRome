"""Helpers for the Forum monument builds (lm-0007, lm-0008, lm-0009 and later): a Sink on top of kit_common.Sink
that adds an overlap-growing box, a prism along either axis, arched wall prisms and ten-sided columns.

Not a build script. Frame as in the monument builds: +Y is the front (towards the Forum), +X to the right of the
front, Z up, ground Z = 0, 1 unit = 1 m. `Sink(off=(dx, dy))` moves every vertex by -off, so a plan drawn about its
own centre can be shifted so that the origin is the centre of the footprint.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit_common
from kit_common import run, here_of

kit_common.PALETTE.update({'marble_cipollino': 0x8fa58c, 'bronze_gilt': 0xd4af4e, 'mosaic': 0xb59b6a,
                           'marble_giallo': 0xd9b66a, 'granite': 0x8b8b88, 'stucco_white': 0xeee6d3})
ARCH = 8   # per half circle (Blender design rules)


class Sink(kit_common.Sink):
    def __init__(self, off=(0.0, 0.0)):
        super().__init__()
        self.off = off
        self.n = 0

    def poly(self, pts, look, mat):
        ox, oy = self.off
        super().poly([(p[0] - ox, p[1] - oy, p[2]) for p in pts], look, mat)

    def gbox(self, x0, x1, y0, y1, z0, z1, mat, top=None, bottom=True):
        """Closed box grown by 0 to 12 cm in a repeating pattern, so butting solids overlap and never share a plane."""
        self.n += 1
        e = 0.04 * ((self.n * 7) % 4)
        mats = {'Z': top} if top else None
        self.box(x0 - e, x1 + e, y0 - e, y1 + e, z0 - e, z1 + e, mat, faces='xXyYZz' if bottom else 'xXyYZ', mats=mats)

    def step(self, x0, x1, y0, y1, z0, z1, mat, top=None):
        """A block of a stair: as gbox, but its top and its front and back stay where they are put. A tread grown by up to
        12 cm makes the next riser too high for the player to climb (0.34 at most)."""
        self.n += 1
        e = 0.04 * ((self.n * 7) % 4)
        self.box(x0 - e, x1 + e, y0, y1, z0 - e, z1, mat, mats={'Z': top} if top else None)

    def prism(self, sec, a0, a1, mats, cap, axis='y'):
        """Closed prism: the polygon `sec` of (across, z) points run along `axis` from a0 to a1."""
        area = sum(sec[i][0] * sec[(i + 1) % len(sec)][1] - sec[(i + 1) % len(sec)][0] * sec[i][1] for i in range(len(sec)))
        if area < 0:
            if isinstance(mats, list):
                mats = [mats[(len(sec) - 2 - j) % len(sec)] for j in range(len(sec))]
            sec = sec[::-1]

        def P(c, a, z):
            return (c, a, z) if axis == 'y' else (a, c, z)
        n = len(sec)
        for i in range(n):
            (c0, z0), (c1, z1) = sec[i], sec[(i + 1) % n]
            m = mats[i] if isinstance(mats, list) else mats
            self.poly([P(c0, a0, z0), P(c1, a0, z1), P(c1, a1, z1), P(c0, a1, z0)],
                      (z1 - z0, 0, c0 - c1) if axis == 'y' else (0, z1 - z0, c0 - c1), m)
        self.poly([P(c, a0, z) for c, z in sec], (0, -1, 0) if axis == 'y' else (-1, 0, 0), cap)
        self.poly([P(c, a1, z) for c, z in sec], (0, 1, 0) if axis == 'y' else (1, 0, 0), cap)


def wall(s, x0, x1, zb, zt, notches, y0, y1, mat, cap=None, axis='x'):
    """A wall along `axis` from x0 to x1, thickness y0..y1 across it, with openings cut up from the bottom edge:
    notches = [(xa, xb, spring, arched)]. One closed prism."""
    pts = [(x0, zb)]
    for xa, xb, spring, arched in sorted(notches):
        pts += [(xa, zb), (xa, spring)]
        if arched:
            half, xc = (xb - xa) / 2, (xa + xb) / 2
            pts += [(xc - half * math.cos(math.pi * i / ARCH), spring + half * math.sin(math.pi * i / ARCH)) for i in range(1, ARCH)]
        pts += [(xb, spring), (xb, zb)]
    pts += [(x1, zb), (x1, zt), (x0, zt)]
    if axis == 'x':   # the wall runs along X, thickness along Y
        s.prism(pts, y0, y1, mat, cap or mat, axis='y')
    else:             # runs along Y; the section's across-coordinate is Y
        s.prism(pts, y0, y1, mat, cap or mat, axis='x')


def column(s, cx, cy, z0, d, h, shaft='marble', base='marble', n=10):
    """Base block, ten-sided shaft, capital block (plain, per the style rules)."""
    pw, cw = d * 0.8, d * 0.75
    s.gbox(cx - pw, cx + pw, cy - pw, cy + pw, z0, z0 + 0.35 * min(1, d), base)
    s.cyl(cx, cy, d / 2, z0 + 0.3 * min(1, d), z0 + h - 0.5 * min(1, d + 0.3), shaft, sides=n, bottom=True)
    s.gbox(cx - cw, cx + cw, cy - cw, cy + cw, z0 + h - 0.55 * min(1, d + 0.3), z0 + h, base)


def ring(s, ri, ro, z0, z1, mat, sides=32, cx=0.0, cy=0.0, rot=0.0):
    """A closed annular prism (a round entablature course): inner radius ri, outer ro, between z0 and z1."""
    def pt(r, i, z):
        a = 2 * math.pi * (i + 0.5) / sides + rot
        return (cx + r * math.cos(a), cy + r * math.sin(a), z)
    for i in range(sides):
        j = (i + 1) % sides
        am = 2 * math.pi * (i + 1.0) / sides + rot
        out = (math.cos(am), math.sin(am), 0)
        s.poly([pt(ro, i, z0), pt(ro, j, z0), pt(ro, j, z1), pt(ro, i, z1)], out, mat)
        s.poly([pt(ri, i, z0), pt(ri, j, z0), pt(ri, j, z1), pt(ri, i, z1)], (-out[0], -out[1], 0), mat)
        s.poly([pt(ri, i, z1), pt(ro, i, z1), pt(ro, j, z1), pt(ri, j, z1)], (0, 0, 1), mat)
        s.poly([pt(ri, i, z0), pt(ro, i, z0), pt(ro, j, z0), pt(ri, j, z0)], (0, 0, -1), mat)


class Turned:
    """A Sink seen from a place of its own: what is drawn facing +Y about (0, 0) stands at (x, y) and faces `deg`
    (counter-clockwise from +Y); `flip` swaps left and right. For figures drawn by lm_cella and `rider`."""

    def __init__(self, s, x, y, deg=0.0, flip=False):
        self.s, self.x, self.y = s, x, y
        self.c, self.n = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        self.f = -1 if flip else 1

    def _turn(self, p):
        x = p[0] * self.f
        return (x * self.c - p[1] * self.n, x * self.n + p[1] * self.c, p[2])

    def poly(self, pts, look, mat):
        q = [self._turn(p) for p in pts]
        self.s.poly([(a + self.x, b + self.y, z) for a, b, z in q], self._turn(look), mat)


def rider(s, z0, k, mat):
    """A mounted figure facing +Y about (0, 0), 2.75 m high at k = 1: the `equestrian` of src/world/statues.js without its base."""
    from lm_cella import box, drum

    def b(x0, x1, y0, y1, a, c):
        box(s, x0 * k, x1 * k, y0 * k, y1 * k, z0 + a * k, z0 + c * k, mat)
    b(-0.3, 0.3, -0.95, 0.85, 1.0, 1.75)                                    # the horse's body
    for x, y in ((-0.18, -0.75), (0.18, -0.75), (-0.18, 0.65)):
        b(x - 0.07, x + 0.07, y - 0.07, y + 0.07, -0.02, 1.02)
    b(0.1, 0.24, 0.62, 1.0, 0.82, 1.03)                                     # the raised foreleg
    b(0.1, 0.24, 0.88, 1.0, 0.45, 0.85)
    b(-0.12, 0.12, 0.7, 0.98, 1.45, 2.15)                                   # neck, head, tail
    b(-0.1, 0.1, 0.9, 1.45, 1.85, 2.13)
    b(-0.05, 0.05, -1.2, -0.93, 1.0, 1.7)
    for x0, x1 in ((-0.4, -0.28), (0.28, 0.4)):                             # the rider's legs
        b(x0, x1, -0.15, 0.1, 1.1, 1.83)
    drum(s, 0, -0.05 * k, 0.18 * k, 0.21 * k, z0 + 1.73 * k, z0 + 2.4 * k, mat, 8)
    drum(s, 0, -0.05 * k, 0.1 * k, 0.09 * k, z0 + 2.38 * k, z0 + 2.7 * k, mat, 6)
    b(0.17, 0.27, -0.1, 0.35, 2.15, 2.28)                                   # the right arm, held out
