"""Walled courts with a covered walk round them, plain columns and a temple roof on a ring of columns.

Shared by the temples of the Quirinal, the Portico of Vipsania and other precincts of the gap list (lm-0188 onwards).
All take any object with poly(points, look, key), like lm_cella.
"""
import math

import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as H


def doric(s, x, y, z, d, h, shaft, trim, n=8):
    """A column without a base: a tapered shaft, a swelling ring and a square slab. About 45 triangles."""
    a = [2 * math.pi * i / n for i in range(n + 1)]
    hc = 0.45 * d
    for p, q in zip(a, a[1:]):
        P = lambda r, t, zz: (x + r * math.cos(t), y + r * math.sin(t), zz)
        look = (math.cos((p + q) / 2), math.sin((p + q) / 2), 0)
        s.poly([P(d / 2, p, z - 0.03), P(d / 2, q, z - 0.03), P(d * 0.41, q, z + h - hc), P(d * 0.41, p, z + h - hc)], look, shaft)
        s.poly([P(d * 0.41, p, z + h - hc), P(d * 0.41, q, z + h - hc), P(d * 0.58, q, z + h - hc * 0.45), P(d * 0.58, p, z + h - hc * 0.45)], look, trim)
    k = d * 0.6
    cella.box(s, x - k, x + k, y - k, y + k, z + h - hc * 0.5, z + h, trim)


def roof(s, hx, y0, y1, z, d, ent, rise, trim, tile, ceiling, over=0.75, gilt=None):
    """Beam, frieze, cornice and gable roof on columns of diameter `d` whose axes stand at x = +-hx from y0 to y1; z: top of the
    columns. Returns (height of the eaves, height of the ridge, plane of the front gable, half width of the gable)."""
    cy, hy, w = (y0 + y1) / 2, (y1 - y0) / 2, d * 1.05
    Q.frame(s, hx + w / 2, hy + w / 2, w, z - 0.02, z + ent * 0.42, trim, cy=cy)
    Q.frame(s, hx + w / 2 - 0.07, hy + w / 2 - 0.07, w - 0.14, z + ent * 0.4, z + ent * 0.78, trim, cy=cy)
    o = over * 0.65
    Q.frame(s, hx + w / 2 + o, hy + w / 2 + o, w + o + 0.1, z + ent * 0.76, z + ent, trim, cy=cy)
    cella.box(s, -hx + 0.1, hx - 0.1, y0 + 0.1, y1 - 0.1, z + ent * 0.5, z + ent * 0.7, ceiling)
    ox, a, b, ze = hx + w / 2 + over, y0 - w / 2 - over, y1 + w / 2 + over, z + ent
    H._gable(s, ox, a, b, ze - 0.03, rise, tile, trim)
    H.raking(s, ox, b, 1, ze - 0.03, rise, 0.34, 0.3, trim)
    H.raking(s, ox, a, -1, ze - 0.03, rise, 0.34, 0.22, trim)
    if gilt:
        cella.drum(s, 0, b - 0.35, 0.42 * d, 0.1 * d, ze + rise + 0.03, ze + rise + 1.4 * d, gilt, 6)
        for e in (-1, 1):
            cella.drum(s, e * (ox - 0.35), b - 0.35, 0.36 * d, 0.1 * d, ze + 0.02, ze + 1.15 * d, gilt, 6)
    return ze, ze + rise, b, ox


def triglyphs(s, hx, y, z, d, ent, n, mat, look=1):
    """`n` grooved blocks on the frieze across the plane y, evenly from corner to corner."""
    w = d * 0.36
    f = y + look * (d * 1.05 / 2 - 0.07)
    for i in range(n):
        x = -hx + 2 * hx * i / (n - 1)
        cella.box(s, x - w, x + w, min(f, f + look * 0.09) - 0.02, max(f, f + look * 0.09), z + ent * 0.43, z + ent * 0.755, mat)


def walk(s, hx, hy, depth, d, h, pitch, wall_h, wall='brick', shaft='marble', trim='travertine', floor='travertine', tile='tile', under='timber',
         sides=(0, 1, 2, 3), gate=None, cx=0.0, cy=0.0, t=0.7, base=1.5, plain=False, fine=True, lift=0.3):
    """A covered walk round a court: outer half sizes hx, hy, `depth` from the outside of the wall to the axis of the columns.
    `gate`: (half width, height) of the way in through the middle of the front wall (+Y side), whose floor then has no step."""
    col = doric if plain else Q.small_column
    others = tuple(i for i in sides if i != 1) if gate else sides
    if fine:
        Q.frame(s, hx, hy, t, -base, wall_h, wall, cx=cx, cy=cy, sides=others, faces='oit')
    else:
        Q.frame(s, hx, hy, t, -base, wall_h, wall, cx=cx, cy=cy, sides=sides, faces='oit')
    if gate and fine:
        C.wall(_Moved(s, cx, cy), -hx + 0.01, hx - 0.01, -base, wall_h - 0.01, [(-gate[0], gate[0], gate[1], False)], hy - t, hy, wall)
        cella.box(s, cx - gate[0] - 0.02, cx + gate[0] + 0.02, cy + hy - t - 0.05, cy + hy + 0.1, -base + 0.2, lift * 0.5, floor)
    Q.frame(s, hx - t + 0.02, hy - t + 0.02, depth - t + 0.55, -0.4, lift, floor, cx=cx, cy=cy, sides=sides, faces='it')
    if fine:
        for x, y, i in Q.along(hx - depth, hy - depth, pitch, cx, cy, sides):
            col(s, x, y, lift - 0.02, d, h, shaft, trim)
    top = lift - 0.02 + h
    b = d * 0.55
    Q.frame(s, hx - depth + b, hy - depth + b, 2 * b, top - 0.02, top + 0.55, trim, cx=cx, cy=cy, sides=sides)
    Q.shed(s, (hx - depth - 0.6, hy - depth - 0.6, top + 0.78), (hx + 0.35, hy + 0.35, wall_h + 0.45), 0.24, tile, under=under, edge=trim, cx=cx, cy=cy, sides=sides)
    return top


class _Moved(C.Turned):
    """A Turned without a turn that also knows prism, for lm_common.wall."""

    def __init__(self, s, x, y):
        super().__init__(s, x, y, 0.0)

    def prism(self, sec, a0, a1, mats, cap, axis='y'):
        self.s.prism([(p + (self.x if axis == 'y' else self.y), z) for p, z in sec], a0 + (self.y if axis == 'y' else self.x), a1 + (self.y if axis == 'y' else self.x), mats, cap, axis=axis)


def porch(s, y, hw, d, h, rise, shaft, trim, tile, n=4, out=2.6, under='timber', z=0.0):
    """A small gabled porch on `n` columns before a gate in the plane y."""
    yc = y + out - d * 0.7
    cella.box(s, -hw - d, hw + d, y + 0.02, yc + d * 0.9, z - 1.0, z + 0.15, trim)
    for i in range(n):
        Q.small_column(s, -hw + 2 * hw * i / (n - 1), yc, z + 0.13, d, h, shaft, trim)
    a = z + 0.13 + h
    cella.box(s, -hw - d * 0.6, hw + d * 0.6, y - 0.05, yc + d * 0.55, a - 0.02, a + 0.55, trim)
    H._gable(s, hw + d + 0.3, y - 0.1, yc + d + 0.2, a + 0.53, rise, tile, trim)
    H.raking(s, hw + d + 0.3, yc + d + 0.2, 1, a + 0.53, rise, 0.2, 0.2, trim)
    return a + 0.53 + rise


def terrace(s, hx, yb, yf, mat, paving=None, drop=0.0, stair=3.0, low=3.0, wall=None, h=3.4, front=None, gate=(1.3, 2.7), cope=None, t=0.5):
    """The levelled ground of a temple: a paved block from yb to yf, `drop` metres of steps down in front, and walls `h` high at
    the back and the sides (key `wall`, None for no walls). `front`: height of a front wall with a gate (half width, height)."""
    cope = cope or mat
    s.box(-hx + 0.06, hx - 0.06, yb + 0.06, yf - 0.06, -low, 0.0, mat, mats={'Z': paving or mat})
    n = math.ceil(drop / 0.3 - 1e-6)
    for k in range(1, n + 1):
        s.box(-stair - 0.03 * k, stair + 0.03 * k, yf - 0.4, yf + 0.36 * k, -low - 0.05 * k, -drop * k / n, mat)
    if not wall:
        return
    for e in (-1, 1):
        a, b = sorted((e * hx, e * (hx - t)))
        s.box(a, b, yb, yf, -low - 0.1, h, wall)
        s.box(a - 0.09, b + 0.09, yb - 0.09, yf + 0.09, h - 0.02, h + 0.2, cope)
    s.box(-hx + t - 0.04, hx - t + 0.04, yb + 0.01, yb + t, -low - 0.12, h - 0.01, wall)
    s.box(-hx + t + 0.06, hx - t - 0.06, yb - 0.08, yb + t + 0.09, h - 0.03, h + 0.19, cope)
    if front and gate[1] < front:
        C.wall(s, -hx + t - 0.04, hx - t + 0.04, -low - 0.12, front, [(-gate[0], gate[0], gate[1], False)], yf - t, yf - 0.01, wall)
        s.box(-hx + t + 0.06, hx - t - 0.06, yf - t - 0.09, yf + 0.08, front - 0.01, front + 0.19, cope)
    elif front:                                             # a gap in a low wall
        for e in (-1, 1):
            a, b = sorted((e * gate[0], e * (hx - t + 0.04)))
            s.box(a, b, yf - t, yf - 0.01, -low - 0.12, front, wall)
            a, b = sorted((e * gate[0], e * (hx - t - 0.06)))
            s.box(a, b, yf - t - 0.09, yf + 0.08, front - 0.01, front + 0.19, cope)
    if front:
        s.box(-gate[0], gate[0], yf - t, yf - 0.01, -low - 0.12, 0.02, mat)


def bed(s, x, y, hx, hy, stone, leaf, flowers=()):
    """A flower bed with a stone kerb; `flowers`: keys of the blooms that stand in rows."""
    s.box(x - hx, x + hx, y - hy, y + hy, -0.3, 0.2, stone)
    s.box(x - hx + 0.18, x + hx - 0.18, y - hy + 0.18, y + hy - 0.18, 0.0, 0.42, leaf)
    nx, ny = max(1, int(hx * 2 / 0.75)), max(1, int(hy * 2 / 0.75))
    for i in range(nx if flowers else 0):
        for j in range(ny):
            u, v = x - hx + (i + 0.5) * 2 * hx / nx, y - hy + (j + 0.5) * 2 * hy / ny
            if abs(u - x) < hx - 0.3 and abs(v - y) < hy - 0.3:
                m = flowers[(i + 2 * j) % len(flowers)]
                s.box(u - 0.13, u + 0.13, v - 0.13, v + 0.13, 0.36, 0.6 + 0.08 * ((i + j) % 2), m)


def base(s, x, y, hx, hy, h, mat, z=0.0):
    """A pedestal with foot and cap; its front face lies at y + hy."""
    s.box(x - hx - 0.1, x + hx + 0.1, y - hy - 0.1, y + hy + 0.1, z - 0.2, z + 0.2, mat)
    s.box(x - hx, x + hx, y - hy, y + hy, z + 0.18, z + h - 0.14, mat)
    s.box(x - hx - 0.08, x + hx + 0.08, y - hy - 0.08, y + hy + 0.08, z + h - 0.16, z + h, mat)
