"""M43 Septizodium.

    blender --background --factory-startup --python models/M43_septizodium_build.py

Builds M43_septizodium_L0 and _L1 in collection `export`, saves the .blend and exports the .glb next to this
script. Origin: centre of the footprint on the ground (Z = 0). The screen runs along X, the facade (+Y) faces the
street and the three exedrae cut into it; the Palatine is at -Y. Every shell is closed; overlapping shells
never share a plane.
"""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import severan_common as sc
from severan_common import Sink, prism_poly, cyl

NAME = 'M43_septizodium'
PALETTE = {'brick': 0xa8654a, 'marble': 0xeeeae0, 'travertine': 0xddd2bc, 'bronze': 0x9a7a3c,
           'marble_giallo': 0xd8b765, 'marble_pavonazzetto': 0xa890a8}

XH = 44.5                       # core half length (89 m)
YB, YF = -12.0, 5.2             # core back and front (17.2 m deep)
POD_OUT = 2.5                   # podium projects in front of the wall
NICHES = (-30.0, 0.0, 30.0)     # exedra centres
CHORD, DEPTH = 22.0, 5.5        # exedra span and depth
RAD = (CHORD * CHORD / 4 + DEPTH * DEPTH) / (2 * DEPTH)
TIER = 8.4                      # tier height; podium top is 2.8
POD_TOP = 2.8
ENT = 1.3                       # entablature depth under each tier top
SETBACK = 1.2
PITCH = 3.5


def front(x, off=0.0):
    """Facade line y at x: straight between the exedrae, a circular segment cut into it at each one."""
    for c in NICHES:
        if abs(x - c) < CHORD / 2:
            return YF + off - DEPTH + RAD - math.sqrt(max(RAD * RAD - (x - c) ** 2, 0.0))
    return YF + off


def front_pts(off, xh, nseg):
    """Front line from right to left (x decreasing), corners and arc points only."""
    xs = [xh]
    for c in sorted(NICHES, reverse=True):
        for i in range(nseg + 1):
            xs.append(c + CHORD / 2 - CHORD * i / nseg)
    xs.append(-xh)
    out = []
    for x in xs:
        p = (x, front(x, off))
        if not out or abs(out[-1][0] - p[0]) > 1e-6 or abs(out[-1][1] - p[1]) > 1e-6:
            out.append(p)
    # drop collinear points on the straight runs
    res = [out[0]]
    for i in range(1, len(out) - 1):
        a, b, c = res[-1], out[i], out[i + 1]
        cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(cross) > 1e-9:
            res.append(b)
    res.append(out[-1])
    return res


def outline(off, xh, yb, nseg):
    return [(-xh, yb), (xh, yb)] + front_pts(off, xh, nseg)


def band(off, xh, nseg, depth_out):
    """Strip between the facade line (set back 0.2) and depth_out in front of it."""
    lo = [(x, y - 0.2) for x, y in front_pts(off, xh, nseg)]
    hi = [(x, y + depth_out) for x, y in lo]
    return lo + hi[::-1]


def build(level):
    s = Sink()
    nseg = 16 if level == 0 else 6
    t, br, m, bz = 'travertine', 'brick', 'marble', 'bronze'
    col = ('marble_giallo', 'marble_pavonazzetto', 'marble_giallo')
    # foundation skirt and podium (the podium front follows the exedrae, 2.5 m proud of the wall)
    s.box(-46.0, 46.0, -13.0, 13.0, -3.0, -0.2, t)
    prism_poly(s, outline(POD_OUT, XH + 0.5, YB - 0.6, nseg), -0.5, POD_TOP, m)
    z0 = POD_TOP
    for k in range(3):
        xh = XH - 0.3 * k
        zt = POD_TOP + TIER * (k + 1)
        off = -SETBACK * k
        prism_poly(s, outline(off, xh, YB + 0.3 * k, nseg), z0 - 0.2, zt, br)
        if level == 0:
            # entablature band over the colonnade, a little above the wall top
            prism_poly(s, band(off, xh, nseg, 1.9), zt - ENT, zt + 0.3, m)
            # colonnade: marble base, coloured shaft, marble capital
            n = int(2 * 42.0 / PITCH) + 1
            for i in range(n):
                x = -42.0 + i * PITCH
                y = front(x, off) + 1.0
                zb = z0 if k == 0 else z0 + 0.0
                s.box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, zb - 0.1, zb + 0.5, m)
                cyl(s, x, y, 0.45, zb + 0.4, zt - ENT - 0.55, col[k])
                s.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, zt - ENT - 0.65, zt - ENT + 0.1, m)
        z0 = zt
    # roof mass and crowning figures
    prism_poly(s, outline(-SETBACK * 2 - 0.2, XH - 0.9, YB + 0.9, nseg), z0 - 0.2, z0 + 1.6, m)
    if level == 0:
        n = int(2 * 42.0 / PITCH) + 1
        for i in range(n):
            x = -42.0 + i * PITCH
            y = front(x, -SETBACK * 2) + 0.2
            s.box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, z0 + 1.5, z0 + 1.9, m)
            s.box(x - 0.4, x + 0.4, y - 0.4, y + 0.4, z0 + 1.8, z0 + 3.2, bz)
        # a basin in front of each exedra: marble kerb 1.1 m high round a travertine floor
        for c in NICHES:
            ox, oy, ix, iy = 7.0, 2.1, 6.3, 1.4
            cy = 10.5
            sk = Sink()
            sc.lc.ring(sk, ox, oy, ix, iy, -0.2, 1.1, m, m, m)
            for v in sk.V:
                v.x += c
                v.y += cy
            b0 = len(s.V)
            s.V.extend(sk.V)
            s.F.extend([tuple(i + b0 for i in f) for f in sk.F])
            s.M.extend(sk.M)
            s.box(c - ix - 0.1, c + ix + 0.1, cy - iy - 0.1, cy + iy + 0.1, -0.5, 0.3, t)
    return s


if __name__ == '__main__':
    sc.export(NAME, build, HERE, PALETTE)
