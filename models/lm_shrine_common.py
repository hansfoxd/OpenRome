"""Small Roman temples with a porch in front and a room one can walk into, for the builds of the monuments.

Not a build script. Frame as in the monument builds: +Y front, +X to the right of the front, Z up, ground Z = 0, 1 unit = 1 m. Works
with every Sink that has `poly`, also with lm_common.Turned. Columns, room, beam and roof scale with the diameter of the columns.
"""
import math

import lm_cella as cella
import lm_common as C
import lm_court_common as Q


def _gable(s, hx, y0, y1, z, rise, roof, face):
    """A roof along Y from y0 to y1: two slopes, two gables, a flat underside."""
    s.poly([(-hx, y0, z), (-hx, y1, z), (0, y1, z + rise), (0, y0, z + rise)], (-rise, 0, hx), roof)
    s.poly([(hx, y0, z), (hx, y1, z), (0, y1, z + rise), (0, y0, z + rise)], (rise, 0, hx), roof)
    s.poly([(-hx, y0, z), (hx, y0, z), (0, y0, z + rise)], (0, -1, 0), face)
    s.poly([(-hx, y1, z), (hx, y1, z), (0, y1, z + rise)], (0, 1, 0), face)
    s.poly([(-hx, y0, z), (hx, y0, z), (hx, y1, z), (-hx, y1, z)], (0, 0, -1), face)


def raking(s, hx, y, k, z, rise, t, proud, mat):
    """The sloping cornices of a gable in the plane y, standing `proud` out of it towards k (+1 or -1)."""
    y0, y1 = sorted((y - k * 0.3, y + k * proud))
    for e in (-1, 1):
        P = lambda x, d, yy: (e * x, yy, z + rise * (1 - x / hx) + d)
        a, b = (hx, 0.0)
        s.poly([P(a, -t, y0), P(b, -t, y0), P(b, -t, y1), P(a, -t, y1)], (-e * rise, 0, -hx), mat)
        s.poly([P(a, 0.12, y0), P(b, 0.12, y0), P(b, 0.12, y1), P(a, 0.12, y1)], (e * rise, 0, hx), mat)
        for yy, d in ((y0, -1), (y1, 1)):
            s.poly([P(a, -t, yy), P(b, -t, yy), P(b, 0.12, yy), P(a, 0.12, yy)], (0, d, 0), mat)
        s.poly([P(a, -t, y0), P(a, -t, y1), P(a, 0.12, y1), P(a, 0.12, y0)], (e, 0, 0), mat)


def prostyle(s, hx, yb, yf, top, n, d, h, deep=1, stair=None, shaft='marble', wall='marble', inner=None, base='travertine', trim='marble', roof='tile', gilt='bronze_gilt',
             ceiling='timber', door=None, image='marble', rise=None, ground=0.0, fine=True, sides=8, foot=1.2):
    """A temple on a base of half width `hx` from yb to yf, `top` high: `n` columns of diameter `d` and height `h` across the front,
    `deep` more on each side of the porch, a room behind them with its door open. `stair`: half width of the steps (None: nearly the
    whole front; 0: none), which go down to the height `ground`. Returns the height of the ridge."""
    box = lambda *a, **k: cella.box(s, *a, **k)
    cx = hx - d * 0.95
    p = 2 * cx / (n - 1)
    yc = yf - d * 0.95
    y1 = yc - p * deep - d * 0.35                                # front of the room
    y0 = yb + d * 0.45
    hw = cx + d * 0.4
    ent = 0.2 * h
    ze = top + h + ent
    rise = rise or hx * 0.44
    box(-hx, hx, yb, yf, -foot, top, base)
    if not fine:
        box(-hw, hw, y0, y1, top - 0.1, ze - 0.02, wall)
        box(-hw - 0.2, hw + 0.2, y0 - 0.2, yc + d * 0.5, top + h, ze, trim)
        for i in range(n):
            x = -cx + p * i
            box(x - d * 0.42, x + d * 0.42, yc - d * 0.42, yc + d * 0.42, top - 0.1, top + h + 0.05, shaft)
        _gable(s, hw + 0.7, y0 - 0.6, yc + d * 0.5 + 0.6, ze - 0.03, rise, roof, trim)
        return ze + rise
    box(-hx + 0.05, hx - 0.05, y1 - 0.1, yf - 0.05, top - 0.2, top + 0.012, trim)
    m = min(0.45, top * 0.3)
    box(-hx - 0.22, hx + 0.22, yb - 0.22, yf + 0.22, -0.4, m, trim)
    box(-hx - 0.16, hx + 0.16, yb - 0.16, yf + 0.16, top - m * 0.7, top - 0.015, trim)
    if stair != 0:
        w = stair or hx - 0.7
        l = Q.flight(s, 0, yf + 0.14, 0, w, ground, top, trim)
        for e in (-1, 1):                                       # cheeks beside the steps
            a, b = sorted((e * (w + 0.02), e * (w + 0.62)))
            box(a, b, yf - 0.1, yf + min(l * 0.55, 2.2), ground - 0.6, top - 0.03, base)
            box(a - 0.06, b + 0.06, yf - 0.05, yf + min(l * 0.55, 2.2) + 0.06, top - 0.18, top + 0.02, trim)
    cols = [(-cx + p * i, yc) for i in range(n)] + [(e * cx, yc - p * j) for e in (-1, 1) for j in range(1, deep + 1)]
    for x, y in cols:
        _column(s, x, y, top - 0.01, d, h, shaft, trim, sides)
    dw = door[0] if door else min(3.0, p * 0.62 if n % 2 == 0 else p * 0.9)
    dh = door[1] if door else min(h * 0.62, dw * 2.1)
    t = min(1.0, max(0.45, hx * 0.075))
    cella.room(s, hw, y0, y1, top, top + h + 0.05, (dw, dh), t=t, wall=wall, inner=inner, floor=trim, ceiling=ceiling, trim=trim, leaf=gilt, image=image, throne=gilt)
    k = max(1, round((y1 - y0) / p))
    for e in (-1, 1):                                           # flat pillars on the walls
        for j in range(k + 1):
            y = y1 - d * 0.42 - (y1 - y0 - d * 0.84) * j / k
            a, b = sorted((e * (hw - 0.1), e * (hw + d * 0.13)))
            box(a, b, y - d * 0.4, y + d * 0.4, top - 0.01, top + h + 0.04, trim)
        a, b = sorted((e * (hw + d * 0.12), e * (hw - d * 0.72)))
        box(a, b, y1 - 0.1, y1 + d * 0.12, top - 0.01, top + h + 0.03, trim)
    ya, yz = y0 - 0.02, yc + d * 0.48                           # beam, frieze and cornice round the whole
    cy, hy = (ya + yz) / 2, (yz - ya) / 2
    w = d * 1.0
    Q.frame(s, hw + d * 0.1, hy + 0.02, w, top + h - 0.02, top + h + ent * 0.4, trim, cy=cy)
    Q.frame(s, hw + d * 0.02, hy - 0.05, w, top + h + ent * 0.38, top + h + ent * 0.76, trim, cy=cy)
    Q.frame(s, hw + 0.55 * d + 0.12, hy + 0.55 * d + 0.12, w + 0.3, top + h + ent * 0.74, ze, trim, cy=cy)
    box(-hw + 0.1, hw - 0.1, y1 - 0.3, yz - 0.3, top + h + ent * 0.3, top + h + ent * 0.7, ceiling)
    ox, oy = hw + 0.55 * d + 0.35, 0.55 * d + 0.35
    _gable(s, ox, ya - oy, yz + oy, ze - 0.03, rise, roof, trim)
    raking(s, ox, yz + oy, 1, ze - 0.03, rise, 0.32, 0.28, trim)
    raking(s, ox, ya - oy, -1, ze - 0.03, rise, 0.32, 0.2, trim)
    C_ = lambda x, y, z, r, hh: cella.drum(s, x, y, r, r * 0.25, z, z + hh, gilt, 6)
    a = d * 0.42
    C_(0, yz + oy - 0.4, ze + rise + 0.05, a, a * 3.2)
    for e in (-1, 1):
        C_(e * (ox - 0.35), yz + oy - 0.4, ze + 0.02, a * 0.85, a * 2.6)
    disc = [(rise * 0.27 * math.cos(math.pi * i / 6), rise * 0.36 + rise * 0.27 * math.sin(math.pi * i / 6)) for i in range(12)]
    s.poly([(x, yz + oy + 0.07, ze + z) for x, z in disc], (0, 1, 0), gilt)
    return ze + rise


def _column(s, x, y, z, d, h, shaft, trim, n):
    """Base, shaft and a capital of two blocks, about 90 triangles."""
    k = d * 0.7
    cella.box(s, x - k, x + k, y - k, y + k, z, z + 0.24 * d, trim, bottom=False)
    cella.drum(s, x, y, d * 0.62, d * 0.54, z + 0.22 * d, z + 0.48 * d, trim, n)
    a = [2 * math.pi * i / n for i in range(n + 1)]
    for p, q in zip(a, a[1:]):
        P = lambda r, t, zz: (x + r * math.cos(t), y + r * math.sin(t), zz)
        s.poly([P(d / 2, p, z + 0.45 * d), P(d / 2, q, z + 0.45 * d), P(d * 0.43, q, z + h - 1.02 * d), P(d * 0.43, p, z + h - 1.02 * d)], (math.cos((p + q) / 2), math.sin((p + q) / 2), 0), shaft)
    cella.drum(s, x, y, d * 0.44, d * 0.62, z + h - 1.06 * d, z + h - 0.22 * d, trim, n)
    cella.box(s, x - k, x + k, y - k, y + k, z + h - 0.26 * d, z + h, trim)


def altar(s, x, y, w, l, h, mat, step='travertine', z=0.0):
    """An altar on a step, with rolls at its two ends."""
    cella.box(s, x - w / 2 - 0.45, x + w / 2 + 0.45, y - l / 2 - 0.45, y + l / 2 + 0.45, z - 0.3, z + 0.22, step)
    cella.box(s, x - w / 2, x + w / 2, y - l / 2, y + l / 2, z + 0.2, z + h - 0.2, mat)
    cella.box(s, x - w / 2 - 0.12, x + w / 2 + 0.12, y - l / 2 - 0.12, y + l / 2 + 0.12, z + h - 0.22, z + h, mat)
    for e in (-1, 1):
        a, b = sorted((x + e * (w / 2 + 0.06), x + e * (w / 2 - 0.24)))
        cella.box(s, a, b, y - l / 2, y + l / 2, z + h - 0.02, z + h + 0.24, mat)
