import bpy, bmesh, math
from mathutils import Vector

# ---------------------------------------------------------------- dimensions
A, B = 94.0, 78.0        # outer semi-axes: 188 x 156 m
NB = 80                  # bays (80 arches per storey)
D = 50.5                 # depth of cavea: arena 87 x 55 m
R = 2.1                  # arch radius (4.2 m opening)
PIER = 2.6               # depth of the outer piers
AMB = 7.6                # inset of the wall behind the outer ambulatory
Z = Vector((0, 0, 1))

PALETTE = {
    'travertine': 0xddd2bc, 'marble': 0xeeeae0, 'brick': 0xa8654a,
    'bronze': 0x9a7a3c, 'wood_weathered': 0x8a7050, 'sand': 0xd9c48f,
    'stucco_white': 0xeee6d3, 'stucco_ochre': 0xcfa763, 'terracotta': 0xbf6b45,
    'marble_giallo': 0xd8b765, 'marble_pavonazzetto': 0xa890a8,
}

# ------------------------------------------------- outer polygon, equal arcs
def _ring():
    n = 40000
    th = [2 * math.pi * k / n for k in range(n + 1)]
    pts = [(A * math.cos(t), B * math.sin(t)) for t in th]
    cum = [0.0]
    for k in range(n):
        cum.append(cum[-1] + math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]))
    L = cum[-1]
    out = []
    j = 0
    for k in range(NB):
        s = ((k - 0.5) / NB) % 1.0 * L
        if k == 0:
            j = 0
            while cum[j + 1] < s:
                j += 1
            jj = j
            j = 0
        else:
            jj = j
            while cum[jj + 1] < s:
                jj += 1
            j = jj
        f = (s - cum[jj]) / (cum[jj + 1] - cum[jj])
        t = th[jj] + f * (th[jj + 1] - th[jj])
        out.append(Vector((A * math.cos(t), B * math.sin(t), 0)))
    return out

P = _ring()
U, N, W = [], [], []
for i in range(NB):
    d = P[(i + 1) % NB] - P[i]
    W.append(d.length)
    u = d.normalized()
    U.append(u)
    N.append(Vector((u.y, -u.x, 0)))
MI, MH, TV = [], [], []
for i in range(NB):
    a, b = N[i - 1], N[i]
    MI.append((a + b) / (1 + a.dot(b)))
    mh = (a + b).normalized()
    MH.append(mh)
    TV.append(Vector((-mh.y, mh.x, 0)))


def Q(i, off, z):
    i %= NB
    v = P[i] + MI[i] * off
    return Vector((v.x, v.y, z))


def xr(i, off):
    i %= NB
    return off * MI[i].dot(U[i]), W[i] + off * MI[(i + 1) % NB].dot(U[i])


class Fr:
    def __init__(s, o, t, n):
        s.o, s.t, s.n = o, t, n

    def pt(s, t, o, z):
        v = s.o + s.t * t + s.n * o
        return Vector((v.x, v.y, z))


def bayf(i):
    i %= NB
    return Fr(P[i], U[i], N[i])


def pierf(i, off=0.0):
    i %= NB
    return Fr(P[i] + MI[i] * off, TV[i], MH[i])


# ---------------------------------------------------------------- mesh sink
class Sink:
    def __init__(s):
        s.V, s.F, s.M = [], [], []

    def add(s, pts, hint, mat):
        pts = [Vector(p) for p in pts]
        nrm = Vector((0, 0, 0))
        for k in range(len(pts)):
            a, b = pts[k], pts[(k + 1) % len(pts)]
            nrm += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
        if nrm.dot(hint) < 0:
            pts.reverse()
        base = len(s.V)
        s.V.extend(pts)
        s.F.append(tuple(range(base, base + len(pts))))
        s.M.append(mat)

    def sweep(s, segs, skip=()):
        for (o1, z1, o2, z2, mat, ho, hz) in segs:
            for i in range(NB):
                if i in skip:
                    continue
                s.add([Q(i, o1, z1), Q(i + 1, o1, z1), Q(i + 1, o2, z2), Q(i, o2, z2)],
                      N[i] * ho + Z * hz, mat)

    def box(s, fr, t0, t1, o0, o1, z0, z1, faces, mat):
        p = fr.pt
        if 'f' in faces:
            s.add([p(t0, o1, z0), p(t1, o1, z0), p(t1, o1, z1), p(t0, o1, z1)], fr.n, mat)
        if 'k' in faces:
            s.add([p(t0, o0, z0), p(t1, o0, z0), p(t1, o0, z1), p(t0, o0, z1)], -fr.n, mat)
        if 'l' in faces:
            s.add([p(t0, o0, z0), p(t0, o1, z0), p(t0, o1, z1), p(t0, o0, z1)], -fr.t, mat)
        if 'r' in faces:
            s.add([p(t1, o0, z0), p(t1, o1, z0), p(t1, o1, z1), p(t1, o0, z1)], fr.t, mat)
        if 'u' in faces:
            s.add([p(t0, o0, z1), p(t1, o0, z1), p(t1, o1, z1), p(t0, o1, z1)], Z, mat)
        if 'd' in faces:
            s.add([p(t0, o0, z0), p(t1, o0, z0), p(t1, o1, z0), p(t0, o1, z0)], -Z, mat)

    def cyl(s, fr, tc, oc, r, z0, z1, mat, n=10, half=False, cap=False):
        steps = n // 2 if half else n
        span = math.pi if half else 2 * math.pi
        ang = [span * k / steps for k in range(steps + 1)]
        for k in range(steps):
            a0, a1 = ang[k], ang[k + 1]
            am = (a0 + a1) / 2
            s.add([fr.pt(tc + r * math.cos(a0), oc + r * math.sin(a0), z0),
                   fr.pt(tc + r * math.cos(a1), oc + r * math.sin(a1), z0),
                   fr.pt(tc + r * math.cos(a1), oc + r * math.sin(a1), z1),
                   fr.pt(tc + r * math.cos(a0), oc + r * math.sin(a0), z1)],
                  fr.t * math.cos(am) + fr.n * math.sin(am), mat)
        if cap:
            s.add([fr.pt(tc + r * math.cos(a), oc + r * math.sin(a), z1) for a in ang[:-1]], Z, mat)

    def arch_wall(s, i, off, zb, zt, sill, spring, sign, mat):
        fr = bayf(i)
        x0, x1 = xr(i, off)
        xc = W[i % NB] / 2
        xl, xr_ = xc - R, xc + R
        h = fr.n * sign
        p = lambda x, z: fr.pt(x, off, z)
        for za, zc in ((zb, sill), (sill, spring), (spring, zt)):
            if zc - za < 1e-6:
                continue
            s.add([p(x0, za), p(xl, za), p(xl, zc), p(x0, zc)], h, mat)
            s.add([p(xr_, za), p(x1, za), p(x1, zc), p(xr_, zc)], h, mat)
        if sill - zb > 1e-6:
            s.add([p(xl, zb), p(xr_, zb), p(xr_, sill), p(xl, sill)], h, mat)
        a = [p(xc - R * math.cos(k * math.pi / 8), spring + R * math.sin(k * math.pi / 8)) for k in range(9)]
        TL, TR = p(xl, zt), p(xr_, zt)
        for k in range(4):
            s.add([TL, a[k], a[k + 1]], h, mat)
        s.add([TL, a[4], TR], h, mat)
        for k in range(4, 8):
            s.add([TR, a[k], a[k + 1]], h, mat)

    def reveal(s, i, sill, spring, mat, depth=PIER):
        fr = bayf(i)
        xc = W[i % NB] / 2
        xl, xr_ = xc - R, xc + R
        p = fr.pt
        s.add([p(xl, 0, sill), p(xl, -depth, sill), p(xl, -depth, spring), p(xl, 0, spring)], fr.t, mat)
        s.add([p(xr_, 0, sill), p(xr_, -depth, sill), p(xr_, -depth, spring), p(xr_, 0, spring)], -fr.t, mat)
        s.add([p(xl, 0, sill), p(xr_, 0, sill), p(xr_, -depth, sill), p(xl, -depth, sill)], Z, mat)
        for k in range(8):
            a0, a1 = k * math.pi / 8, (k + 1) * math.pi / 8
            am = (a0 + a1) / 2
            q = lambda a, o: p(xc - R * math.cos(a), o, spring + R * math.sin(a))
            s.add([q(a0, 0), q(a1, 0), q(a1, -depth), q(a0, -depth)],
                  fr.t * math.cos(am) - Z * math.sin(am), mat)


STOREYS = [
    dict(fl=0.0, zb=-1.0, sill=0.2, spring=4.95, ped=None, cb=8.7, bt=9.9, ct=10.5, cap=0.6),
    dict(fl=10.5, zb=10.5, sill=11.6, spring=15.4, ped=12.3, cb=20.55, bt=21.75, ct=22.35, cap=0.7),
    dict(fl=22.35, zb=22.35, sill=23.45, spring=27.25, ped=24.15, cb=32.15, bt=33.35, ct=33.95, cap=0.9),
]
ATT0, ATT1, ATT2, ATT3, TOP = 33.95, 36.2, 46.0, 47.3, 48.5
ROOF = 45.6
GATES = [(0, 1), (40, 1), (20, 0), (60, 0)]   # (axial bay, extra bays each side at the arena mouth)
AXIAL = {g[0] for g in GATES}
MOUTH = set()
for g, k in GATES:
    for j in range(g - k, g + k + 1):
        MOUTH.add(j % NB)

CAVEA = [  # (off1, z1, off2, z2, material, hint_off, hint_z)
    (-12, ROOF, -12, 44.9, 'marble', -1, 0),          # fascia over the colonnade
    (-12, 44.9, -4, 44.9, 'wood_weathered', 0, -1),           # portico ceiling
    (-4, 44.9, -4, 42.5, 'stucco_ochre', -1, 0),             # back wall of the gallery
    (-4, 42.5, -11, 38.3, 'wood_weathered', -0.5, 1),         # maenianum summum in ligneis
    (-11, 38.3, -12, 38.3, 'marble', 0, 1),           # stylobate of the colonnade
    (-12, 38.3, -12, 33.6, 'travertine', -1, 0),      # high wall below the gallery
    (-12, 33.6, -26, 24.2, 'stucco_white', -0.5, 1),        # maenianum secundum summum
    (-26, 24.2, -26, 21.2, 'travertine', -1, 0),
    (-26, 21.2, -38, 13.0, 'marble', -0.5, 1),        # maenianum secundum imum
    (-38, 13.0, -38, 11.0, 'travertine', -1, 0),
    (-38, 11.0, -46, 6.2, 'marble', -0.5, 1),         # maenianum primum
    (-46, 6.2, -46, 5.2, 'travertine', -1, 0),
    (-46, 5.2, -49.5, 3.6, 'marble_pavonazzetto', -0.5, 1),        # podium (senatorial platforms)
    (-49.5, 3.6, -D, 3.6, 'marble_giallo', 0, 1),
]


def build_L0():
    s = Sink()
    T, BR = 'travertine', 'brick'
    # ---- three arcaded storeys
    for si, st in enumerate(STOREYS):
        ceil = st['ct'] - 0.5
        infl = st['sill'] if si == 0 else st['fl']
        for i in range(NB):
            s.arch_wall(i, 0, st['zb'], st['cb'], st['sill'], st['spring'], 1, T)
            s.reveal(i, st['sill'], st['spring'], T)
            # the same wall seen from the ambulatory, with a parapet under the upper arches
            s.arch_wall(i, -PIER, infl, ceil, st['sill'], st['spring'], -1, T)
            # wall behind the ambulatory
            fr = bayf(i)
            xa, xb = xr(i, -AMB)
            p = lambda x, z: fr.pt(x, -AMB, z)
            if si == 0 and i in AXIAL:
                xc = W[i] / 2
                for za, zc in ((infl, 6.5), (6.5, ceil)):
                    s.add([p(xa, za), p(xc - R, za), p(xc - R, zc), p(xa, zc)], fr.n, BR)
                    s.add([p(xc + R, za), p(xb, za), p(xb, zc), p(xc + R, zc)], fr.n, BR)
                s.add([p(xc - R, 6.5), p(xc + R, 6.5), p(xc + R, ceil), p(xc - R, ceil)], fr.n, BR)
            else:
                s.add([p(xa, infl), p(xb, infl), p(xb, ceil), p(xa, ceil)], fr.n, BR)
        last = si == 2
        back = 0.2 if last else 0.0
        s.sweep([
            (-PIER, infl, -AMB, infl, T, 0, 1),            # ambulatory floor
            (-PIER, ceil, -AMB, ceil, 'stucco_white', 0, -1),          # ambulatory ceiling
            (0, st['cb'], 0.5, st['cb'], T, 0, -1),        # entablature, two square steps
            (0.5, st['cb'], 0.5, st['bt'], T, 1, 0),
            (0.5, st['bt'], 0.9, st['bt'], T, 0, -1),
            (0.9, st['bt'], 0.9, st['ct'], T, 1, 0),
            (0.9, st['ct'], back, st['ct'], T, 0, 1),
        ])
        # engaged half columns on the piers
        for i in range(NB):
            fr = pierf(i, -0.03)
            if si == 0:
                s.box(fr, -0.6, 0.6, 0, 0.6, -1.0, 0.45, 'flru', T)
                z0 = 0.45
            else:
                s.box(fr, -0.7, 0.7, 0, 0.6, st['fl'], st['ped'], 'flru', T)
                z0 = st['ped']
            z1 = st['cb'] - st['cap']
            s.cyl(fr, 0, 0, 0.45, z0, z1, T, half=True)
            s.box(fr, -0.55, 0.55, 0, 0.53, z1, st['cb'], 'flrd', T)
        # statues in the upper arcades
        if si > 0:
            for i in range(NB):
                fr = bayf(i)
                xc, o, z0 = W[i] / 2, -1.2, st['sill']
                M = 'marble'
                s.box(fr, xc - 0.5, xc + 0.5, o - 0.5, o + 0.5, z0, z0 + 0.9, 'fklr', M)
                zb_, zt_ = z0 + 0.9, z0 + 2.9
                b = [(-0.42, -0.28), (0.42, -0.28), (0.42, 0.28), (-0.42, 0.28)]
                t = [(-0.32, -0.2), (0.32, -0.2), (0.32, 0.2), (-0.32, 0.2)]
                for k, h in ((0, -fr.n), (1, fr.t), (2, fr.n), (3, -fr.t)):
                    k2 = (k + 1) % 4
                    s.add([fr.pt(xc + b[k][0], o + b[k][1], zb_), fr.pt(xc + b[k2][0], o + b[k2][1], zb_),
                           fr.pt(xc + t[k2][0], o + t[k2][1], zt_), fr.pt(xc + t[k][0], o + t[k][1], zt_)], h, M)
                s.add([fr.pt(xc + q[0], o + q[1], zt_) for q in t], Z, M)
                s.box(fr, xc - 0.17, xc + 0.17, o - 0.17, o + 0.17, zt_, zt_ + 0.45, 'fklru', M)
    # ---- attic
    s.sweep([
        (0.2, ATT0, 0.2, ATT1, T, 1, 0),
        (0.2, ATT1, 0, ATT1, T, 0, 1),
        (0, ATT2, 0.3, ATT2, T, 0, -1),
        (0.3, ATT2, 0.3, ATT3, T, 1, 0),
        (0.3, ATT3, 0.9, ATT3, T, 0, -1),
        (0.9, ATT3, 0.9, TOP, T, 1, 0),
        (0.9, TOP, -1.5, TOP, T, 0, 1),
        (-1.5, TOP, -1.5, ROOF, T, -1, 0),
        (-1.5, ROOF, -12, ROOF, 'terracotta', 0, 1),               # terrace roof of the gallery
    ])
    for i in range(NB):
        fr = bayf(i)
        w = W[i]
        xc = w / 2
        p = lambda x, z: fr.pt(x, 0, z)
        if i % 2 == 0:      # window bay
            xl, xr_, z1, z2 = xc - 0.8, xc + 0.8, 38.4, 40.9
            for za, zc in ((ATT1, z1), (z1, z2), (z2, ATT2)):
                s.add([p(0, za), p(xl, za), p(xl, zc), p(0, zc)], fr.n, T)
                s.add([p(xr_, za), p(w, za), p(w, zc), p(xr_, zc)], fr.n, T)
            s.add([p(xl, ATT1), p(xr_, ATT1), p(xr_, z1), p(xl, z1)], fr.n, T)
            s.add([p(xl, z2), p(xr_, z2), p(xr_, ATT2), p(xl, ATT2)], fr.n, T)
            dpt = 0.8
            q = fr.pt
            s.add([q(xl, 0, z1), q(xl, -dpt, z1), q(xl, -dpt, z2), q(xl, 0, z2)], fr.t, T)
            s.add([q(xr_, 0, z1), q(xr_, -dpt, z1), q(xr_, -dpt, z2), q(xr_, 0, z2)], -fr.t, T)
            s.add([q(xl, 0, z1), q(xr_, 0, z1), q(xr_, -dpt, z1), q(xl, -dpt, z1)], Z, T)
            s.add([q(xl, 0, z2), q(xr_, 0, z2), q(xr_, -dpt, z2), q(xl, -dpt, z2)], -Z, T)
            s.add([q(xl, -dpt, z1), q(xr_, -dpt, z1), q(xr_, -dpt, z2), q(xl, -dpt, z2)], fr.n, BR)
        else:               # shield bay
            s.add([p(0, ATT1), p(w, ATT1), p(w, ATT2), p(0, ATT2)], fr.n, T)
            s.add([fr.pt(xc + 0.95 * math.cos(2 * math.pi * k / 10), 0.06,
                         40.2 + 0.95 * math.sin(2 * math.pi * k / 10)) for k in range(10)], fr.n, 'bronze')
        # corbels and masts for the awning, three per bay
        for k in range(3):
            x = w * (k + 0.5) / 3
            s.box(fr, x - 0.25, x + 0.25, 0, 0.8, 43.2, 44.1, 'flrud', T)
            s.cyl(fr, x, 0.45, 0.2, 44.1, 54.5, 'wood_weathered', cap=True)
        # attic pilaster on the pier line
        s.box(pierf(i, -0.03), -0.45, 0.45, 0, 0.23, ATT1, ATT2, 'flr', T)
    # ---- cavea
    s.sweep(CAVEA)
    s.sweep([(-D, 3.6, -D, 0.2, 'marble', -1, 0)], skip=MOUTH)
    s.sweep([(-D, 3.6, -D, 3.2, 'marble', -1, 0)], skip=set(range(NB)) - MOUTH)
    for i in range(NB):     # gallery colonnade
        fr = pierf(i, -11.55)
        s.box(fr, -0.5, 0.5, -0.5, 0.5, 38.3, 38.55, 'fklru', 'marble')
        s.cyl(fr, 0, 0, 0.4, 38.55, 44.5, 'marble')
        s.box(fr, -0.5, 0.5, -0.5, 0.45, 44.5, 44.9, 'fklrd', 'marble')
    # ---- arena
    C = Vector((0, 0, 0.2))
    for i in range(NB):
        s.add([C, Q(i, -D, 0.2), Q(i + 1, -D, 0.2)], Z, 'sand')
    # ---- axial passages to the arena
    for g, k in GATES:
        fr = bayf(g)
        xc = W[g] / 2
        zf, zi, zm = 0.2, 6.5, 3.2
        Ab = lambda z: fr.pt(xc - R, -AMB, z)
        Bb = lambda z: fr.pt(xc + R, -AMB, z)
        ms = [g - k + j for j in range(2 * k + 2)]
        s.add([Ab(zf), Q(ms[0], -D, zf), Q(ms[0], -D, zm), Ab(zi)], fr.t, BR)
        s.add([Bb(zf), Q(ms[-1], -D, zf), Q(ms[-1], -D, zm), Bb(zi)], -fr.t, BR)
        for zA, zM, h, mat in ((zi, zm, -Z, BR), (zf, zf, Z, T)):
            if k == 0:
                s.add([Ab(zA), Q(ms[0], -D, zM), Q(ms[1], -D, zM), Bb(zA)], h, mat)
            else:
                half = len(ms) // 2
                for j in range(half):
                    s.add([Ab(zA), Q(ms[j], -D, zM), Q(ms[j + 1], -D, zM)], h, mat)
                s.add([Ab(zA), Q(ms[half], -D, zM), Bb(zA)], h, mat)
                for j in range(half, len(ms) - 1):
                    s.add([Bb(zA), Q(ms[j], -D, zM), Q(ms[j + 1], -D, zM)], h, mat)
    # ---- porch of the north (imperial) entrance, bay 20, facing +Y
    fr = bayf(20)
    xc = W[20] / 2
    for sx in (-2.6, 2.6):
        s.cyl(fr, xc + sx, 3.6, 0.45, -1.0, 8.1, T)
        s.box(fr, xc + sx - 0.55, xc + sx + 0.55, 3.05, 4.15, 8.1, 8.7, 'fklrd', T)
    s.box(fr, xc - 3.3, xc + 3.3, 0.9, 4.2, 8.7, 10.5, 'flrd', T)
    s.add([fr.pt(xc - 3.3, 4.2, 10.5), fr.pt(xc + 3.3, 4.2, 10.5), fr.pt(xc, 4.2, 11.9)], fr.n, T)
    s.add([fr.pt(xc - 3.3, 4.2, 10.5), fr.pt(xc, 4.2, 11.9), fr.pt(xc, 0.9, 11.9), fr.pt(xc - 3.3, 0.9, 10.5)],
          Z - fr.t, T)
    s.add([fr.pt(xc + 3.3, 4.2, 10.5), fr.pt(xc, 4.2, 11.9), fr.pt(xc, 0.9, 11.9), fr.pt(xc + 3.3, 0.9, 10.5)],
          Z + fr.t, T)
    return s


def build_L1():
    s = Sink()
    T = 'travertine'
    s.sweep([
        (0, -1.0, 0, TOP, T, 1, 0),
        (0, TOP, -1.5, TOP, T, 0, 1),
        (-1.5, TOP, -1.5, ROOF, T, -1, 0),
        (-1.5, ROOF, -12, ROOF, 'terracotta', 0, 1),
        (-12, ROOF, -12, 33.6, T, -1, 0),
        (-12, 33.6, -26, 24.2, 'marble', -0.5, 1),
        (-26, 24.2, -26, 21.2, T, -1, 0),
        (-26, 21.2, -38, 13.0, 'marble', -0.5, 1),
        (-38, 13.0, -38, 11.0, T, -1, 0),
        (-38, 11.0, -49.5, 3.6, 'marble', -0.5, 1),
        (-49.5, 3.6, -D, 3.6, 'marble', 0, 1),
        (-D, 3.6, -D, 0.2, 'marble', -1, 0),
    ])
    C = Vector((0, 0, 0.2))
    for i in range(NB):
        fr = bayf(i)
        xc = W[i] / 2
        for st in STOREYS:      # arcades as slots
            za, zc = st['sill'], st['spring'] + 1.5
            s.add([fr.pt(xc - R, 0.05, za), fr.pt(xc + R, 0.05, za), fr.pt(xc + R, 0.05, zc), fr.pt(xc - R, 0.05, zc)],
                  fr.n, 'brick')
        xa, xb = xr(i, -12.05)   # gallery colonnade as a slotted block
        s.add([fr.pt(xa + 0.5, -12.05, 38.6), fr.pt(xb - 0.5, -12.05, 38.6),
               fr.pt(xb - 0.5, -12.05, 44.6), fr.pt(xa + 0.5, -12.05, 44.6)], -fr.n, 'wood_weathered')
        s.add([C, Q(i, -D, 0.2), Q(i + 1, -D, 0.2)], Z, 'sand')
    return s


# ---------------------------------------------------------------- blender side
def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(key):
    name = 'pal_' + key
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
    h = PALETTE[key]
    col = (srgb((h >> 16) & 255), srgb((h >> 8) & 255), srgb(h & 255), 1.0)
    m.diffuse_color = col
    try:
        m.use_nodes = True
    except Exception:
        pass
    if m.node_tree:
        for nd in m.node_tree.nodes:
            if nd.type == 'BSDF_PRINCIPLED':
                nd.inputs['Base Color'].default_value = col
                nd.inputs['Roughness'].default_value = 0.9
    return m


def collection(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def make_object(name, sink, coll):
    old = bpy.data.objects.get(name)
    if old is not None:
        me_old = old.data
        bpy.data.objects.remove(old)
        if me_old.users == 0:
            bpy.data.meshes.remove(me_old)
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
    bm.to_mesh(me)
    bm.free()
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def stats(ob):
    me = ob.data
    me.calc_loop_triangles()
    tris = len(me.loop_triangles)
    per = {}
    for t in me.loop_triangles:
        k = me.materials[t.material_index].name
        per[k] = per.get(k, 0) + 1
    nonplanar, minedge, zero = 0, 1e9, 0
    for pl in me.polygons:
        vs = [me.vertices[v].co for v in pl.vertices]
        if pl.area < 1e-6:
            zero += 1
        for k in range(len(vs)):
            minedge = min(minedge, (vs[k] - vs[(k + 1) % len(vs)]).length)
        if len(vs) > 3:
            for v in vs:
                if abs((v - vs[0]).dot(pl.normal)) > 0.002:
                    nonplanar += 1
                    break
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    return dict(tris=tris, faces=len(me.polygons), per_material=per, nonplanar=nonplanar,
                min_edge=round(minedge, 3), zero_area=zero, smooth=sum(1 for p in me.polygons if p.use_smooth),
                size=[round(max(xs) - min(xs), 2), round(max(ys) - min(ys), 2), round(max(zs) - min(zs), 2)],
                zmin=round(min(zs), 2), zmax=round(max(zs), 2))


def main():
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    exp = collection('export')
    collection('ref')
    l0 = make_object('M14_colosseum_L0', build_L0(), exp)
    l1 = make_object('M14_colosseum_L1', build_L1(), exp)
    l1.hide_viewport = True
    return dict(L0=stats(l0), L1=stats(l1), bay_width=[round(min(W), 2), round(max(W), 2)])
