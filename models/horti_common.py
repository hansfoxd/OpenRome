"""Pieces shared by the four horti builds (lm-0059 to lm-0062): garden walls, colonnades and porticoes, halls with an
apse, niched nymphaea, pools, a tholos, a domed rotunda, stairs and trees. Built on lm_common.Sink.

Not a build script. Frame as in the other monument builds: origin at the centre of the estate core on the pad level,
+Y the front (the entrance side), +X to the right of the front, Z up, 1 unit = 1 m. Everything is a closed shell; solids
that butt grow by 0 to 12 cm (Sink.gbox), so no two faces share a plane. Floors whose top is at Z = 0 are the footprint.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, column, wall, ring

FOOT = -1.0


def slab(s, x0, x1, y0, y1, mat='marble', z1=0.0, z0=FOOT):
    """A floor or footing whose top face at z1 is what the game reads as footprint."""
    s.gbox(x0, x1, y0, y1, z0, z1, mat, top=mat)


def arc_wall(s, cx, cy, ri, ro, a0, a1, z0, z1, mat, sides=14, ends=True, top=True):
    """A ring wall between inner radius ri and outer ro from angle a0 to a1 (degrees, 0 = +X, 90 = +Y)."""
    def P(r, i, z):
        a = math.radians(a0 + (a1 - a0) * i / sides)
        return (cx + r * math.cos(a), cy + r * math.sin(a), z)
    for i in range(sides):
        am = math.radians(a0 + (a1 - a0) * (i + 0.5) / sides)
        out = (math.cos(am), math.sin(am), 0)
        s.poly([P(ro, i, z0), P(ro, i + 1, z0), P(ro, i + 1, z1), P(ro, i, z1)], out, mat)
        s.poly([P(ri, i, z0), P(ri, i + 1, z0), P(ri, i + 1, z1), P(ri, i, z1)], (-out[0], -out[1], 0), mat)
        if top:
            s.poly([P(ri, i, z1), P(ro, i, z1), P(ro, i + 1, z1), P(ri, i + 1, z1)], (0, 0, 1), mat)
    if ends and abs(a1 - a0) < 359.9:
        for i, sg in ((0, -1), (sides, 1)):
            a = math.radians(a0 + (a1 - a0) * i / sides)
            look = (-sg * math.sin(a), sg * math.cos(a), 0)
            s.poly([P(ri, i, z0), P(ro, i, z0), P(ro, i, z1), P(ri, i, z1)], look, mat)


def disc_slab(s, cx, cy, r, z0, z1, mat, a0=0, a1=360, sides=16):
    """A solid slab in the shape of a disc or a sector, for floors, basins, roofs and steps."""
    pts = lambda z: [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / sides)),
                      cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / sides)), z) for i in range(sides + 1)]
    full = abs(a1 - a0) >= 359.9
    n = sides if full else sides + 1
    top, bot = pts(z1)[:n], pts(z0)[:n]
    s.poly(top, (0, 0, 1), mat)
    s.poly(bot, (0, 0, -1), mat)
    for i in range(n if full else n - 1):
        j = (i + 1) % n
        mx, my = (top[i][0] + top[j][0]) / 2 - cx, (top[i][1] + top[j][1]) / 2 - cy
        s.poly([bot[i], bot[j], top[j], top[i]], (mx, my, 0), mat)
    if not full:
        s.poly([bot[0], (cx, cy, z0), (cx, cy, z1), top[0]], (math.sin(math.radians(a0)), -math.cos(math.radians(a0)), 0), mat)
        s.poly([bot[-1], top[-1], (cx, cy, z1), (cx, cy, z0)], (-math.sin(math.radians(a1)), math.cos(math.radians(a1)), 0), mat)


def pool(s, x0, x1, y0, y1, rim=0.55, wall_t=0.6, mat='marble', z=0.0):
    """A rectangular basin: a marble kerb on four sides and a water slab 0.15 above the floor line."""
    s.gbox(x0 + wall_t, x1 - wall_t, y0 + wall_t, y1 - wall_t, z - 0.8, z + 0.15, 'water', top='water')
    s.gbox(x0, x1, y0, y0 + wall_t, z - 0.8, z + rim, mat, top=mat)
    s.gbox(x0, x1, y1 - wall_t, y1, z - 0.8, z + rim, mat, top=mat)
    s.gbox(x0, x0 + wall_t, y0 + wall_t - 0.1, y1 - wall_t + 0.1, z - 0.8, z + rim, mat, top=mat)
    s.gbox(x1 - wall_t, x1, y0 + wall_t - 0.1, y1 - wall_t + 0.1, z - 0.8, z + rim, mat, top=mat)


def round_basin(s, cx, cy, r, mat='marble', sides=16):
    s.cyl(cx, cy, r, -0.8, 0.55, mat, sides=sides, top=True)
    s.cyl(cx, cy, r - 0.5, -0.8, 0.62, 'water', sides=sides, top=True)


def garden_wall(s, hx, y0, y1, t, h, gate=4.0, mat='stucco_white', front_gate=True):
    """A walled rectangle x -hx..hx, y0..y1 (front at y1) with one gate in the front side and two piers."""
    s.gbox(-hx, hx, y0, y0 + t, FOOT, h, mat)
    for sx in (-1, 1):
        a, b = sorted((sx * hx, sx * (hx - t)))
        s.gbox(a, b, y0, y1, FOOT, h, mat)
    if front_gate:
        s.gbox(-hx, -gate / 2, y1 - t, y1, FOOT, h, mat)
        s.gbox(gate / 2, hx, y1 - t, y1, FOOT, h, mat)
        for sx in (-1, 1):
            s.gbox(sx * gate / 2 - 0.5, sx * gate / 2 + 0.5, y1 - t - 0.2, y1 + 0.2, FOOT, h + 1.4, 'marble')
    else:
        s.gbox(-hx, hx, y1 - t, y1, FOOT, h, mat)


def colonnade(s, a0, a1, c, z, h, pitch=3.6, d=0.7, axis='x', mat='marble', beam=True):
    """A row of columns along `axis` from a0 to a1 at the cross position c, with an architrave course on top."""
    n = max(2, int(round((a1 - a0) / pitch)) + 1)
    step = (a1 - a0) / (n - 1)
    for i in range(n):
        a = a0 + i * step
        column(s, a if axis == 'x' else c, c if axis == 'x' else a, z, d, h, shaft=mat, base=mat)
    if beam:
        if axis == 'x':
            s.gbox(a0 - 0.5, a1 + 0.5, c - 0.55, c + 0.55, z + h - 0.05, z + h + 1.1, mat)
        else:
            s.gbox(c - 0.55, c + 0.55, a0 - 0.5, a1 + 0.5, z + h - 0.05, z + h + 1.1, mat)
    return n


def portico(s, a0, a1, cf, cb, h, wall_h, axis='x', pitch=3.6, d=0.7, mat_wall='stucco_white', notches=None, z=0.0):
    """A single-row portico: columns at cross position cf, a back wall at cb (0.9 thick, outside), floor slab and a tile
    shed roof between them. Along X (axis 'x') or along Y."""
    sg = 1 if cb > cf else -1
    lo, hi = sorted((cf - sg * 0.7, cb + sg * 0.9))
    colonnade(s, a0, a1, cf, z, h, pitch, d, axis)
    wlo, whi = sorted((cb, cb + sg * 0.9))
    if axis == 'x':
        slab(s, a0 - 0.5, a1 + 0.5, lo, hi, 'marble')
        if notches:
            wall(s, a0, a1, z - 0.1, wall_h, notches, wlo, whi, mat_wall, axis='x')
        else:
            s.gbox(a0, a1, wlo, whi, z - 0.1, wall_h, mat_wall)
    else:
        slab(s, lo, hi, a0 - 0.5, a1 + 0.5, 'marble')
        if notches:
            wall(s, a0, a1, z - 0.1, wall_h, notches, wlo, whi, mat_wall, axis='y')
        else:
            s.gbox(wlo, whi, a0, a1, z - 0.1, wall_h, mat_wall)
    ze = z + h + 1.05
    sec = [(cf, ze), (cb + sg * 0.45, wall_h - 0.8), (cb + sg * 0.45, wall_h - 0.2), (cf, ze + 0.5)]
    s.prism(sec, a0 - 0.5, a1 + 0.5, ['tile'] * 4, 'tile', axis=axis)


def room(s, x0, x1, y0, y1, h, t=0.9, mat='stucco_white', door=None, z0=0.0, back_door=None):
    """A hollow rectangular room, closed all round except a door in the front (+Y) wall: door = (x centre, width)."""
    if door:
        xc, w = door
        sp = min(3.4, h - 1.5 - w / 2)
        wall(s, x0, x1, z0 - 0.1, z0 + h, [(xc - w / 2, xc + w / 2, sp, True)], y1 - t, y1, mat, axis='x')
    else:
        s.gbox(x0, x1, y1 - t, y1, z0 - 0.1, z0 + h, mat)
    if back_door:
        xc, w = back_door
        sp = min(3.4, h - 1.5 - w / 2)
        wall(s, x0, x1, z0 - 0.1, z0 + h, [(xc - w / 2, xc + w / 2, sp, True)], y0, y0 + t, mat, axis='x')
    else:
        s.gbox(x0, x1, y0, y0 + t, z0 - 0.1, z0 + h, mat)
    s.gbox(x0, x0 + t, y0 + t - 0.1, y1 - t + 0.1, z0 - 0.1, z0 + h, mat)
    s.gbox(x1 - t, x1, y0 + t - 0.1, y1 - t + 0.1, z0 - 0.1, z0 + h, mat)
    slab(s, x0 + t, x1 - t, y0 + t, y1 - t, 'marble', z1=z0 + 0.1, z0=z0 - 1.0)


def gable(s, x0, x1, y0, y1, ze, rise, mat='tile', over=0.6, ridge='y'):
    """A gabled roof over the rectangle, ridge along Y or X."""
    if ridge == 'y':
        xc, hw = (x0 + x1) / 2, (x1 - x0) / 2 + over
        s.prism([(xc - hw, ze), (xc + hw, ze), (xc, ze + rise)], y0 - over, y1 + over, mat, mat, axis='y')
    else:
        yc, hw = (y0 + y1) / 2, (y1 - y0) / 2 + over
        s.prism([(yc - hw, ze), (yc + hw, ze), (yc, ze + rise)], x0 - over, x1 + over, mat, mat, axis='x')


def pyramid(s, cx, cy, hx, z0, z1, mat='tile', over=0.5):
    """A square pyramid roof over a square of half side hx."""
    s.lathe(cx, cy, [((hx + over) * math.sqrt(2), z0), (0, z1)], mat, sides=4)


def apse_hall(s, cx, y0, y1, w, h, t=0.9, mat='stucco_white', door=3.6, z0=0.0):
    """A long hall along Y with a semicircular apse at the back (y0 is the apse's chord line's far end)."""
    ya = y0 + w / 2                       # chord line where the apse starts
    arc_wall(s, cx, ya, w / 2, w / 2 + t, 180, 360, z0 - 0.1, z0 + h, mat, sides=14)
    sp = min(3.6, h - 1.5 - door / 2)
    wall(s, cx - w / 2 - t, cx + w / 2 + t, z0 - 0.1, z0 + h, [(cx - door / 2, cx + door / 2, sp, True)], y1 - t, y1, mat, axis='x')
    for sx in (-1, 1):
        a, b = sorted((cx + sx * (w / 2), cx + sx * (w / 2 + t)))
        s.gbox(a, b, ya - 0.05, y1, z0 - 0.1, z0 + h, mat)
    disc_slab(s, cx, ya, w / 2, z0 - 1.0, z0 + 0.1, 'marble', 180, 360)
    slab(s, cx - w / 2, cx + w / 2, ya, y1 - t, 'marble', z1=z0 + 0.1, z0=z0 - 1.0)
    disc_slab(s, cx, ya, w / 2 + t + 0.4, z0 + h, z0 + h + 0.6, 'tile', 180, 360)
    gable(s, cx - w / 2 - t, cx + w / 2 + t, ya, y1, z0 + h + 0.6, w * 0.22, ridge='y', over=0.5)


def niche_wall(s, x0, x1, y, h, n=5, nw=2.4, t=1.6, mat='marble', back='stucco_white', z0=0.0):
    """A wall facing +Y with n arched niches (nymphaeum front): a thick facing with arched openings and a backing wall."""
    pitch = (x1 - x0) / n
    notches = [(x0 + pitch * (i + 0.5) - nw / 2, x0 + pitch * (i + 0.5) + nw / 2, h * 0.45, True) for i in range(n)]
    wall(s, x0, x1, z0 - 0.1, h, notches, y, y + t, mat, axis='x')
    s.gbox(x0, x1, y - 1.0, y + 0.05, FOOT, h, back)
    s.gbox(x0 - 0.3, x1 + 0.3, y - 0.3, y + t + 0.5, h - 0.2, h + 0.6, mat)


def rotunda(s, cx, cy, ri, h, dome, t=1.2, mat='marble', sides=16, z0=0.0, gap_deg=30, door_dir=90, dome_mat='tile'):
    """A round hall with a doorway gap facing door_dir and a domed roof."""
    a0 = door_dir + gap_deg / 2
    arc_wall(s, cx, cy, ri, ri + t, a0, a0 + 360 - gap_deg, z0 - 0.1, z0 + h, mat, sides=sides)
    disc_slab(s, cx, cy, ri, z0 - 1.0, z0 + 0.1, 'marble', sides=sides)
    ro = ri + t
    rings = [(ro + 0.2, z0 + h), (ro * 0.97, z0 + h + dome * 0.28), (ro * 0.82, z0 + h + dome * 0.6),
             (ro * 0.55, z0 + h + dome * 0.85), (ro * 0.25, z0 + h + dome * 0.97), (0, z0 + h + dome)]
    s.lathe(cx, cy, rings, dome_mat, sides=sides)


def tholos(s, cx, cy, r, h, n=10, z0=0.0, d=0.6):
    """A small round temple: stylobate, n columns, a round cella, entablature ring and a conical tile roof."""
    s.cyl(cx, cy, r + 1.5, -1.0, z0 + 0.6, 'marble', sides=14, top=True)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        column(s, cx + r * math.cos(a), cy + r * math.sin(a), z0 + 0.6, d, h)
    s.cyl(cx, cy, r * 0.6, z0 + 0.5, z0 + 0.6 + h, 'marble', sides=10, top=False)
    ring(s, r - 0.7, r + 0.7, z0 + 0.6 + h - 0.05, z0 + 0.6 + h + 1.1, 'marble', sides=12, cx=cx, cy=cy)
    s.lathe(cx, cy, [(r + 1.0, z0 + 0.6 + h + 1.0), (0, z0 + 0.6 + h + 1.0 + r * 0.7)], 'tile', sides=12)


def stairs(s, x0, x1, y_wall, rise, run=0.75, steps=16, mat='marble', up=-1):
    """A flight of steps in front of a wall at y_wall, rising towards -Y (up = -1) to `rise` at the wall."""
    for k in range(steps):
        z = rise * (k + 1) / steps
        d = run * (steps - k)
        ya, yb = (y_wall, y_wall + d) if up == -1 else (y_wall - d, y_wall)
        s.gbox(x0, x1, ya, yb, FOOT, z, mat, top=mat)


def cypress(s, x, y, z=0.0, h=9.0, w=1.1):
    s.lathe(x, y, [(w * 0.5, z), (w, z + h * 0.3), (w * 0.85, z + h * 0.65), (0, z + h)], 'foliage_cypress', sides=6)


def oak(s, x, y, z=0.0, h=7.0, w=3.2):
    s.cyl(x, y, 0.25, z, z + h * 0.45, 'foliage_oak', sides=5, top=True, bottom=True)
    s.lathe(x, y, [(w * 0.5, z + h * 0.38), (w, z + h * 0.58), (w * 0.7, z + h * 0.86), (0, z + h)], 'foliage_oak', sides=7)


def scatter(s, rect, n, seed, avoid=(), z=0.0, cyp=0.35, gap=5.5):
    """n trees at random places in rect (x0, x1, y0, y1), outside the `avoid` rects and at least `gap` apart.
    Deterministic from the seed."""
    rnd = random.Random(seed)
    placed, tries = [], 0
    while len(placed) < n and tries < n * 40:
        tries += 1
        x, y = rnd.uniform(rect[0], rect[1]), rnd.uniform(rect[2], rect[3])
        if any(a[0] - 2 < x < a[1] + 2 and a[2] - 2 < y < a[3] + 2 for a in avoid):
            continue
        if any((x - p[0]) ** 2 + (y - p[1]) ** 2 < gap * gap for p in placed):
            continue
        placed.append((x, y))
        if rnd.random() < cyp:
            cypress(s, x, y, z, rnd.uniform(8.0, 12.0), rnd.uniform(0.9, 1.3))
        else:
            oak(s, x, y, z, rnd.uniform(5.5, 8.0), rnd.uniform(2.6, 3.8))
    return placed
