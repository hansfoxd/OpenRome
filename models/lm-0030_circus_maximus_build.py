"""lm-0030 Circus Maximus (plan id M18).

    blender --background --factory-startup --python models/lm-0030_circus_maximus_build.py

Builds lm-0030_circus_maximus_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the outer outline on the arena floor (Z = 0). Long axis along X: the carceres end at -X, the
curved end (Arch of Titus) at +X. +Y is the front, the Palatine side with the imperial pulvinar; the Aventine
side is -Y. Every shell is closed; overlapping shells never share a plane.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, wall

NAME = 'lm-0030_circus_maximus'

LEN, WID = 621.0, 150.0            # outer outline (Dionysius, Wikipedia: 621 m; width est from the 150 m track-and-stands figure)
XE = LEN / 2                       # outer ends at +-XE
RO = WID / 2                       # outer half width, curved end radius
XC = XE - RO                       # centre of the curved end
RA = 42.0                          # arena half width (Platner and Ashby: 75 to 87 m wide)
D_OUT = RO - RA                    # outer wall seen from the arena edge
XS = -XE + 23.5                    # arena end at the carceres (arena 564.5 m long, Platner 568)
RING_T = 3.0
BAY = 8.8                          # arcade pitch (est)
Z1, Z2, Z3 = 9.5, 18.5, 26.5       # tops of the three arcade storeys (est)
NSEG = 16
SPINA_L, SPINA_W, SPINA_H = 344.0, 7.0, 1.6    # spina 344 m (Platner and Ashby), width and height est
SPINA_X = 8.0                      # centre of the spina, a little towards the curved end (est)
OBELISK_H = 23.4


class Xf(Sink):
    """A frame on the outline: a point p, the direction ex along the path, ey the outward normal. Writes into `tgt`."""
    def __init__(self, tgt, p, ex, ey):
        super().__init__()
        self.tgt, self.p, self.ex, self.ey = tgt, p, ex, ey

    def poly(self, pts, look, mat):
        (px, py), (ex, ey) = self.p, (self.ex, self.ey)
        w = lambda x, y: (px + x * ex[0] + y * ey[0], py + x * ex[1] + y * ey[1])
        out = []
        for x, y, z in pts:
            a, b = w(x, y)
            out.append((a, b, z))
        lx, ly = look[0] * ex[0] + look[1] * ey[0], look[0] * ex[1] + look[1] * ey[1]
        self.tgt.poly(out, (lx, ly, look[2]), mat)


def outline(d, left=-XS, closed=False):
    """Stations of the offset `d` from the arena edge, counter-clockwise from the carceres end on the -Y side: along -Y,
    round the curved end, back along +Y. Returns points and outward normals."""
    r = RA + d
    pts, nrm = [], []
    x0 = -XE if closed else XS
    pts.append((x0, -r)); nrm.append((0.0, -1.0))
    pts.append((XC, -r)); nrm.append((0.0, -1.0))
    for k in range(1, NSEG):
        a = -math.pi / 2 + math.pi * k / NSEG
        pts.append((XC + r * math.cos(a), r * math.sin(a))); nrm.append((math.cos(a), math.sin(a)))
    pts.append((XC, r)); nrm.append((0.0, 1.0))
    pts.append((x0, r)); nrm.append((0.0, 1.0))
    return pts, nrm


def loft(s, profile, mats, closed_ends=True):
    """Sweep a closed polygon `profile` of (d, z) points, counter-clockwise (d to the right, z up), along the cavea path."""
    paths = [outline(d)[0] for d, z in profile]
    nrm = outline(0)[1]
    n = len(paths[0])
    m = len(profile)
    for i in range(n - 1):
        for k in range(m):
            k2 = (k + 1) % m
            (d0, z0), (d1, z1) = profile[k], profile[k2]
            a, b, c, e = paths[k][i], paths[k][i + 1], paths[k2][i + 1], paths[k2][i]
            nd, nz = (z1 - z0), -(d1 - d0)
            nx = (nrm[i][0] + nrm[i + 1][0]) / 2
            ny = (nrm[i][1] + nrm[i + 1][1]) / 2
            if abs(nd) + abs(nz) < 1e-9:
                continue
            s.poly([(a[0], a[1], z0), (b[0], b[1], z0), (c[0], c[1], z1), (e[0], e[1], z1)], (nx * nd, ny * nd, nz), mats[k])
    if closed_ends:
        for i, sgn in ((0, -1), (n - 1, -1)):
            s.poly([(paths[k][i][0], paths[k][i][1], profile[k][1]) for k in range(m)], (sgn, 0, 0), mats[0])


def slab_poly(s, pts, z0, z1, top, side):
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cy = sum(p[1] for p in pts) / n
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
        s.poly([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], (mx, my, 0), side)
    s.poly([(p[0], p[1], z1) for p in pts], (0, 0, 1), top)
    s.poly([(p[0], p[1], z0) for p in pts], (0, 0, -1), side)


def arena_pts():
    """The arena floor outline, pushed 0.3 m under the podium wall and the carceres wall so the solids overlap."""
    pts = outline(0.3)[0]
    pts[0] = (XS - 1.0, pts[0][1])
    pts[-1] = (XS - 1.0, pts[-1][1])
    return pts


def closed_outline(r_off):
    """Outer outline as a closed polygon at half width RO + r_off."""
    r = RO + r_off
    pts = [(-XE - r_off, -r), (XC, -r)]
    for k in range(1, NSEG):
        a = -math.pi / 2 + math.pi * k / NSEG
        pts.append((XC + r * math.cos(a), r * math.sin(a)))
    pts += [(XC, r), (-XE - r_off, r)]
    return pts


# cavea section (d from the arena edge, z): podium, three zones of seats; lower tier stone, upper two timber (Dionysius)
CAVEA = [(0.0, -1.5), (D_OUT - RING_T, -1.5), (D_OUT - RING_T, 25.0), (D_OUT - 8.5, 25.0), (23.0, 18.2), (23.0, 17.2), (13.5, 10.8),
         (13.5, 9.8), (0.8, 3.4), (0.0, 3.4)]
CAVEA_MATS = ['tufa', 'timber', 'timber', 'timber', 'timber', 'timber', 'tufa', 'tufa', 'tufa', 'tufa']


def ring_wall_bays(s, mode):
    """The three-storey outer arcade: bays along the closed outline, the face at the outer outline."""
    r = RO
    segs = []   # (start point, direction, count) for straight parts; arcs listed separately
    # long sides: along +X on -Y (counter-clockwise), back along -X on +Y
    nl = round((XC + XE) / BAY)
    pl = (XC + XE) / nl
    for sy, ex, ey, x0 in ((-1, (1.0, 0.0), (0.0, -1.0), -XE), (1, (-1.0, 0.0), (0.0, 1.0), XC)):
        for k in range(nl):
            x = x0 + ex[0] * (k + 0.5) * pl
            bay(s, (x, sy * r), ex, ey, pl + 0.1, mode)
    # the carceres end, along +Y... on the -X side, travelling towards -Y
    ne = round(WID / BAY)
    pe = WID / ne
    for k in range(ne):
        y = r - (k + 0.5) * pe
        bay(s, (-XE, y), (0.0, -1.0), (-1.0, 0.0), pe + 0.1, mode, gate=(k == ne // 2))
    # the curved end
    na = round(math.pi * r / BAY)
    pa = math.pi * r / na
    for k in range(na):
        a = -math.pi / 2 + math.pi * (k + 0.5) / na
        bay(s, (XC + r * math.cos(a), r * math.sin(a)), (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a)), pa + 0.1, mode, gate=(k == na // 2))


def bay(s, p, ex, ey, w, mode, gate=False):
    """One bay of the arcade; local x along the path (centred), local y outward, the outer face at y = 0."""
    f = Xf(s, p, ex, ey)
    x0, x1 = -w / 2, w / 2
    ow = (7.0 if gate else 5.4) if mode == 0 else 0
    if mode == 0:
        yb = -RING_T - 0.2          # the wall overlaps the cavea back wall instead of sharing its plane
        wall(f, x0, x1, -0.2, Z1, [(-ow / 2, ow / 2, 5.5 if gate else 5.6, True)], yb, 0.0, 'travertine', 'travertine')
        wall(f, x0, x1, Z1 - 0.1, Z2, [(-ow / 2, ow / 2, 14.6, True)], yb, 0.0, 'travertine', 'travertine')
        wall(f, x0, x1, Z2 - 0.1, Z3, [(-1.4, 1.4, 22.2, False)], yb, 0.0, 'travertine', 'travertine')
        # engaged piers (pilasters standing for the engaged columns, est) with a capital block, three storeys
        for z0, z1 in ((0.0, Z1), (Z1, Z2), (Z2, Z3)):
            f.gbox(x0 - 0.5, x0 + 0.5, -0.1, 0.5, z0, z1 - 0.9, 'marble')
            f.gbox(x0 - 0.75, x0 + 0.75, -0.1, 0.7, z1 - 0.9, z1 - 0.4, 'marble')
        # string courses and the crowning cornice
        f.gbox(x0, x1, -0.1, 0.35, Z1 - 0.4, Z1 + 0.25, 'marble')
        f.gbox(x0, x1, -0.1, 0.35, Z2 - 0.4, Z2 + 0.25, 'marble')
        f.gbox(x0, x1, -0.4, 0.8, Z3 - 0.3, Z3 + 0.5, 'marble')
        # ground arch: a taberna (shutters with a doorway) or, every third bay, an entrance with a stair up to the seats (est)
        self_n = getattr(Xf, 'count', 0)
        if gate:
            # a main gate: the ground opening stays clear through the ring (7 m wide), framed by marble jambs and crowned
            # by a pediment over the third storey (est)
            for sx in (-1, 1):
                f.gbox(sx * 3.9 - 0.5, sx * 3.9 + 0.5, -0.3, 1.0, 0.0, 8.0, 'marble')
            f.prism([(-5.2, Z3 + 0.5), (5.2, Z3 + 0.5), (0.0, Z3 + 4.0)], -1.5, 1.5, 'marble', 'marble', axis='y')
            return
        Xf.count = self_n + 1
        if self_n % 3 == 0:
            f.prism([(-0.5, 0.0), (-3.3, 7.0), (-3.3, 0.0)], -1.9, 1.9, 'tufa', 'tufa', axis='x')
        else:
            wall(f, -2.7, 2.7, -0.2, 5.6, [(-1.1, 1.1, 3.6, False)], -1.6, -1.2, 'timber', 'timber')
    else:
        f.gbox(x0, x1, -RING_T, 0.0, 0.0, Z3, 'travertine')


def ground(s):
    """What the game reads as the footprint (upward faces at or under 0.6 m): a slab under the whole outline, sunk under the
    sand and inside the stands so that it is never seen, and a paved apron 4 m wide round the outer wall."""
    inner = closed_outline(-0.3)
    slab_poly(s, inner, -1.4, -0.1, 'tufa', 'tufa')
    A, B = closed_outline(4.0), inner
    n = len(A)
    cx = sum(p[0] for p in A) / n
    cy = sum(p[1] for p in A) / n
    for i in range(n):
        j = (i + 1) % n
        a, b, c, d = A[i], A[j], B[j], B[i]
        s.poly([(a[0], a[1], 0.0), (b[0], b[1], 0.0), (c[0], c[1], 0.0), (d[0], d[1], 0.0)], (0, 0, 1), 'travertine')
        s.poly([(a[0], a[1], -1.0), (b[0], b[1], -1.0), (c[0], c[1], -1.0), (d[0], d[1], -1.0)], (0, 0, -1), 'tufa')
        s.poly([(a[0], a[1], -1.0), (b[0], b[1], -1.0), (b[0], b[1], 0.0), (a[0], a[1], 0.0)], ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0), 'tufa')
        s.poly([(c[0], c[1], -1.0), (d[0], d[1], -1.0), (d[0], d[1], 0.0), (c[0], c[1], 0.0)], (cx - (c[0] + d[0]) / 2, cy - (c[1] + d[1]) / 2, 0), 'tufa')


def build_L0():
    s = Sink()
    ground(s)
    # arena floor and its footing
    slab_poly(s, arena_pts(), -1.2, 0.0, 'sand', 'tufa')
    # cavea
    loft(s, CAVEA, CAVEA_MATS)
    # outer arcade
    ring_wall_bays(s, 0)
    # carceres block: gate front, solid back, two towers, the end wall of the ring
    # the block is split by the porta pompae, the processional gate in the middle of the carceres, 7 m wide, aligned with
    # the gate bay of the end wall; a lintel closes the gap above 9 m (est: the sources do not fix its place or size)
    for a, b in ((-RO + 1.0, -3.5), (3.5, RO - 1.0)):
        s.gbox(-XE + RING_T - 0.1, XS - 3.0, a, b, -1.5, 14.0, 'travertine')
    s.gbox(-XE + RING_T - 0.1, XS - 3.0, -3.8, 3.8, 9.0, 14.0, 'travertine')
    g = Xf(s, (XS, 0.0), (0.0, 1.0), (1.0, 0.0))
    pitch = 5.7
    notches = []
    for k in range(12):
        if k in (5, 6):
            continue                   # the two middle openings give way to the porta pompae
        yc = (k - 5.5) * pitch
        notches.append((yc - 1.9, yc + 1.9, 4.6, False))
    notches.append((-3.5, 3.5, 4.6, True))
    wall(s, -34.2, 34.2, -0.3, 9.0, notches, XS - 3.1, XS, 'travertine', 'travertine', axis='y')
    for sy in (-1, 1):                                                                                          # porta pompae: jambs and attic
        s.gbox(XS - 3.6, XS + 0.8, sy * 4.1 - 0.7, sy * 4.1 + 0.7, 0.0, 11.0, 'marble')
    s.gbox(XS - 3.6, XS + 0.8, -5.0, 5.0, 11.0, 14.6, 'marble')
    for sy in (-1, 1):
        a, b = sorted((sy * 34.0, sy * 42.4))
        s.gbox(XS - 8.0, XS + 1.0, a, b, 0.0, 16.0, 'travertine', top='marble')       # the two gate towers (oppida)
    # spina
    x0, x1 = SPINA_X - SPINA_L / 2, SPINA_X + SPINA_L / 2
    s.gbox(x0, x1, -SPINA_W / 2, SPINA_W / 2, -1.0, SPINA_H, 'marble')
    s.gbox(x0 + 6, x1 - 6, -SPINA_W / 2 + 0.9, SPINA_W / 2 - 0.9, SPINA_H - 0.05, SPINA_H + 0.3, 'tufa')      # the euripus kerb, plain
    xo = SPINA_X
    s.gbox(xo - 3.0, xo + 3.0, -3.0, 3.0, SPINA_H - 0.05, SPINA_H + 2.8, 'marble')                             # obelisk pedestal
    s.lathe(xo, 0.0, [(1.7, SPINA_H + 2.7), (1.0, SPINA_H + 2.8 + OBELISK_H - 2.4), (0.0, SPINA_H + 2.8 + OBELISK_H)], 'granite', sides=4)
    for sx in (-1, 1):                                                                                          # the metae, three cones each
        for k in (-1, 0, 1):
            s.lathe(SPINA_X + sx * (SPINA_L / 2 - 3.0), k * 3.2, [(1.5, SPINA_H - 0.1), (1.2, SPINA_H + 6.0), (0.0, SPINA_H + 8.0)], 'marble', sides=10)
    for k in range(7):                                                                                          # small shrines and lap-counter plinths
        xk = SPINA_X - 80.0 + k * 26.0
        if abs(xk - SPINA_X) < 6:
            continue
        s.gbox(xk - 1.6, xk + 1.6, -1.6, 1.6, SPINA_H - 0.05, SPINA_H + 3.2, 'marble')
    # imperial pulvinar on the Palatine side
    px0, px1 = -34.0, -10.0
    s.gbox(px0, px1, RA + 1.0, RA + 11.0, 3.0, 12.8, 'marble')
    for i in range(6):
        xx = px0 + 2.0 + i * (px1 - px0 - 4.0) / 5
        C.column(s, xx, RA + 11.0 + 0.6, 12.5, 0.9, 6.5, shaft='marble')
    s.prism([(RA + 0.4, 19.0), (RA + 12.4, 19.0), (RA + 6.4, 22.0)], px0 - 0.6, px1 + 0.6, ['marble', 'marble', 'marble'], 'marble', axis='x')
    # the Arch of Titus in the middle of the curved end (triple arch)
    wall(s, -12.0, 12.0, -0.3, 15.5, [(-9.0, -4.6, 6.5, True), (-3.4, 3.4, 9.5, True), (4.6, 9.0, 6.5, True)], XE - 1.5, XE + 7.0, 'marble', 'marble', axis='y')
    s.gbox(XE + 5.0, XE + 7.4, -12.4, 12.4, 15.4, 19.0, 'marble')                                              # attic with the inscription
    for sy in (-1, 1):
        for yy in (4.1, 9.9):
            s.gbox(XE + 6.5, XE + 8.0, sy * yy - 0.7, sy * yy + 0.7, 0.0, 14.5, 'marble')                       # engaged piers on the front
    return s


def build_L1():
    s = Sink()
    ground(s)
    slab_poly(s, arena_pts(), -1.2, 0.0, 'sand', 'tufa')
    loft(s, CAVEA, CAVEA_MATS)
    ring = [(D_OUT - 0.5 - RING_T + 0.0, -1.5), (D_OUT, -1.5), (D_OUT, Z3), (D_OUT - RING_T - 0.5, Z3)]
    loft(s, ring, ['travertine'] * 4, closed_ends=True)
    for za, zb in ((0.5, 6.0), (10.0, 15.0), (19.0, 24.0)):      # the rows of arches and windows as dark bands
        loft(s, [(D_OUT - 0.1, za), (D_OUT + 0.12, za), (D_OUT + 0.12, zb), (D_OUT - 0.1, zb)], ['timber'] * 4, closed_ends=True)
    s.gbox(-XE, XS, -RO, RO, -1.5, 16.0, 'travertine')
    x0, x1 = SPINA_X - SPINA_L / 2, SPINA_X + SPINA_L / 2
    s.gbox(x0, x1, -SPINA_W / 2, SPINA_W / 2, -1.0, SPINA_H, 'marble')
    s.lathe(SPINA_X, 0.0, [(1.7, SPINA_H), (0.0, SPINA_H + OBELISK_H)], 'granite', sides=4)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 60000, NAME + '_L1': 3500})
