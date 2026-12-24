"""Helpers for the Campus Martius builds (lm-0027, lm-0028, lm-0031, lm-0032, lm-0033): a frame transform, a solid of
revolution with a closed profile (optionally a sector with cut ends), an arcade bay on a polygonal facade and a slab.

Not a build script. Frame as in the other monument builds: +Y front, +X to the right of the front, Z up, ground Z = 0,
1 unit = 1 m. Built on lm_common.Sink.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_common as C
from lm_common import Sink, column, wall

ARCH = C.ARCH


class Xf(Sink):
    """A frame inside the model: local (x, y, z) -> p + x*ex + y*ey, z + dz. Writes into `tgt`. Faces are wound from
    their look vector, so a mirrored frame (ex, ey left-handed) is fine."""
    def __init__(self, tgt, p=(0.0, 0.0), ex=(1.0, 0.0), ey=(0.0, 1.0), dz=0.0):
        super().__init__()
        self.tgt, self.p, self.ex, self.ey, self.dz = tgt, p, ex, ey, dz

    def poly(self, pts, look, mat):
        (px, py), (ex, ey) = self.p, (self.ex, self.ey)
        out = [(px + x * ex[0] + y * ey[0], py + x * ex[1] + y * ey[1], z + self.dz) for x, y, z in pts]
        lx, ly = look[0] * ex[0] + look[1] * ey[0], look[0] * ex[1] + look[1] * ey[1]
        self.tgt.poly(out, (lx, ly, look[2]), mat)


def revolve(s, prof, mats, sides=32, cx=0.0, cy=0.0, a0=0.0, a1=2 * math.pi):
    """Solid of revolution. `prof` is a closed polygon of (r, z) points, counter-clockwise with r to the right and z up
    (up the outer side, in over the top, down the inner side, out along the bottom). `mats` is one palette key or one per
    edge (edge i runs from point i to i + 1). A partial turn from a0 to a1 gets a cap at each end."""
    n = len(prof)
    angs = [a0 + (a1 - a0) * i / sides for i in range(sides + 1)]
    P = lambda r, z, a: (cx + r * math.cos(a), cy + r * math.sin(a), z)
    for e in range(n):
        (r0, z0), (r1, z1) = prof[e], prof[(e + 1) % n]
        dr, dz = r1 - r0, z1 - z0
        if abs(dr) + abs(dz) < 1e-9:
            continue
        m = mats[min(e, len(mats) - 1)] if isinstance(mats, (list, tuple)) else mats
        for i in range(sides):
            am = (angs[i] + angs[i + 1]) / 2
            look = (math.cos(am) * dz, math.sin(am) * dz, -dr)
            if r0 < 1e-9 and r1 < 1e-9:
                continue
            if r0 < 1e-9:
                q = [P(0, z0, angs[i]), P(r1, z1, angs[i + 1]), P(r1, z1, angs[i])]
            elif r1 < 1e-9:
                q = [P(r0, z0, angs[i]), P(r0, z0, angs[i + 1]), P(0, z1, angs[i])]
            else:
                q = [P(r0, z0, angs[i]), P(r0, z0, angs[i + 1]), P(r1, z1, angs[i + 1]), P(r1, z1, angs[i])]
            s.poly(q, look, m)
    if abs((a1 - a0) - 2 * math.pi) > 1e-6:
        cm = mats[0] if isinstance(mats, (list, tuple)) else mats
        s.poly([P(r, z, a0) for r, z in prof], (math.sin(a0), -math.cos(a0), 0), cm)
        s.poly([P(r, z, a1) for r, z in prof], (-math.sin(a1), math.cos(a1), 0), cm)


def bay_sec(hw, zb, zt, opening=None, spring=None):
    """Section of one facade bay as (u, z) points counter-clockwise seen from outside: half width hw (m) from zb to zt, with an
    arched opening of half width `opening` springing at `spring` (None for a blank bay)."""
    if not opening:
        return [(-hw, zb), (hw, zb), (hw, zt), (-hw, zt)]
    a = opening
    pts = [(-hw, zb), (-a, zb), (-a, spring)]
    pts += [(-a * math.cos(math.pi * k / ARCH), spring + a * math.sin(math.pi * k / ARCH)) for k in range(1, ARCH)]
    pts += [(a, spring), (a, zb), (hw, zb), (hw, zt), (-hw, zt)]
    return pts


def bay(s, sec, phi, ro, ri, mat, mat_in=None, seams=(False, False)):
    """One bay of a polygonal facade about the origin: the section `sec` (u metres along the facet, z) extruded from the
    outer facet at apothem ro to the inner at ri, facing angle phi (radians). The two side faces are left off unless
    `seams` asks for them (the neighbours close them), so bays laid edge to edge make one shell."""
    c, sn = math.cos(phi), math.sin(phi)
    t = (-sn, c)
    k = ri / ro
    outer = [(ro * c + u * t[0], ro * sn + u * t[1], z) for u, z in sec]
    inner = [(ri * c + u * k * t[0], ri * sn + u * k * t[1], z) for u, z in sec]
    s.poly(outer, (c, sn, 0), mat)
    s.poly(inner, (-c, -sn, 0), mat_in or mat)
    hw = max(abs(u) for u, z in sec)
    n = len(sec)
    for i in range(n):
        j = (i + 1) % n
        (u0, z0), (u1, z1) = sec[i], sec[j]
        if abs(u0 - u1) < 1e-9 and abs(abs(u0) - hw) < 1e-9 and not seams[0 if u0 < 0 else 1]:
            continue
        if abs(u0 - u1) < 1e-9 and abs(z0 - z1) < 1e-9:
            continue
        s.poly([outer[i], outer[j], inner[j], inner[i]], (t[0] * (z1 - z0), t[1] * (z1 - z0), -(u1 - u0)), mat)


def slab_poly(s, pts, z0, z1, top, side):
    """A closed slab of the plan polygon `pts` between z0 and z1 (top face at z1: a footprint when z1 = 0)."""
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cy = sum(p[1] for p in pts) / n
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
        s.poly([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], (mx, my, 0), side)
    s.poly([(p[0], p[1], z1) for p in pts], (0, 0, 1), top)
    s.poly([(p[0], p[1], z0) for p in pts], (0, 0, -1), side)
