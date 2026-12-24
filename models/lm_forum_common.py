"""Helpers for the imperial fora and the Temple of Saturn (lm-0003, lm-0022, lm-0023, lm-0024): a peripteral temple on a
podium, a colonnaded portico along Y, a semicircular exedra and a footing slab. Built on lm_common.Sink.

Not a build script. Frame as in the other monument builds: +Y front (towards the entrance or the Forum), +X to the right
of the front, Z up, ground Z = 0, 1 unit = 1 m. Floors that count as the footprint (upward faces at or under 0.6 m) are
the portico floors, the exedra floors and the footings; the open court is the square's (footprints.js), not the model's.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_common as C
import lm_cella
from lm_common import Sink, column, wall

FOOT = -1.0     # footings go this far under the ground (plinths 1 m below)
FLOOR = 0.30    # portico and exedra floors above the court (a step of 0.15 in front of them)


def footing(s, x0, x1, y0, y1, mat='tufa'):
    """A slab under a building: its top face at Z = 0 is what the game takes as the footprint."""
    s.gbox(x0, x1, y0, y1, FOOT, 0.0, mat, top=mat)


def beam_ring(s, hx, y0, y1, z0, z1, w, mat='marble'):
    """A rectangular ring of beams (architrave, frieze, cornice) round the column axes: half width hx, y0 to y1, w thick."""
    s.gbox(-hx - w / 2, hx + w / 2, y1 - w / 2, y1 + w / 2, z0, z1, mat)
    s.gbox(-hx - w / 2, hx + w / 2, y0 - w / 2, y0 + w / 2, z0, z1, mat)
    for sx in (-1, 1):
        a, b = sorted((sx * (hx - w / 2), sx * (hx + w / 2)))
        s.gbox(a, b, y0 + w / 2 - 0.1, y1 - w / 2 + 0.1, z0, z1, mat)


def descend(s, hw, y0, drop, front_len, mid_len, foot_len=2.0, rise=0.30, tread=0.38, base_mat='tufa', depth=11.0):
    """A broad flight from the stair's landing at Z = 0 down to lower ground, for a temple whose forecourt was cut into a slope.

    hw: half width; y0: where the landing starts (the foot of the temple stair); drop: metres down to the foot
    (a multiple of `rise`); front_len: the landing at Z = 0; mid_len: a landing half way down; foot_len: the paved
    landing at the foot. Steps are `rise` high and `tread` deep; cheek walls rise 0.9 above the nosings; everything
    reaches `depth` below Z = 0 so no ground shows under it. Returns the Y of the foot edge (the lane meets it).
    """
    n = int(round(drop / rise))
    n1 = n // 2 + n % 2
    y = y0
    s.step(-hw - 1.0, hw + 1.0, y, y + front_len, -depth, 0.0, base_mat, top='marble')
    for sx in (-1, 1):
        s.step(*sorted((sx * hw, sx * (hw + 1.0))), y, y + front_len, 0.0, 0.9, base_mat)
    y += front_len
    z = 0.0
    for flight, count in enumerate((n1, n - n1)):
        for k in range(count):
            z -= rise
            s.step(-hw, hw, y, y + tread + 0.02, -depth, z, 'marble')
            for sx in (-1, 1):
                s.step(*sorted((sx * hw, sx * (hw + 1.0))), y, y + tread + 0.02, -depth, z + 0.9, base_mat)
            y += tread
        if flight == 0:
            s.step(-hw - 1.0, hw + 1.0, y, y + mid_len, -depth, z, base_mat, top='marble')
            for sx in (-1, 1):
                s.step(*sorted((sx * hw, sx * (hw + 1.0))), y, y + mid_len, z, z + 0.9, base_mat)
            y += mid_len
    s.step(-hw - 1.0, hw + 1.0, y, y + foot_len, -depth, z, base_mat, top='marble')
    return y + foot_len


def climbable(rise, steps, tread):
    """(steps, tread) of a flight a visitor can climb: risers of 0.3 at most, treads of 0.3 at least, the run kept if it can be."""
    n = max(steps, int(math.ceil(rise / 0.3 - 1e-6)))
    return n, max(0.3, tread * steps / n)


def temple(s, px, yf, yb, ptop, nf, ns, cx, y_cf, y_cb, d, h, cella, stair=None, steps=17, tread=0.36,
           rise=4.0, shaft='marble', ent=(1.6, 1.2, 1.4), door=(2.4, 6.5), base_mat='tufa', two_stairs=None, y_rear=None, rear=False, roof_mat='tile', skirt=2.0, descent=None, riser_mat=None, cheek=0.0, cellas=1, low=2, image='marble'):
    """A peripteral temple on a podium; the front faces +Y.

    px: podium half width; yf, yb: podium front and back planes (yf > yb); ptop: podium height.
    nf: columns across the front; ns: columns along each flank (corners counted); cx: half width of the column axes;
    y_cf, y_cb: the front and rear column axes (Y); d, h: column diameter and height.
    cella: (half width, y0, y1), a room one can walk into through the open `door` (width, height); `cellas`: rooms side by side.
    stair: half width of the central stair (None for none). Its steps are made as many as it takes to be climbed: climbable().
    two_stairs: (x0, x1) of a flight on each side of the front instead of a central one.
    rear: also a row of nf columns on the back axis y_cb (a fully peripteral temple).
    roof_mat: palette key of the roof slopes ('tile', or 'bronze_gilt' for a gilded roof).
    skirt: how far below the ground plane the podium walls reach (raise it where the ground falls away).
    descent: (drop, landing_y, landing_len, mid_len) a second flight below the stair down to lower ground: see descent().
    riser_mat: palette key for the stair risers (treads stay marble), so the steps read as steps; cheek: width of a stepped
    cheek wall each side of the stair, 0.9 above the nosings, topped in marble (0 for none).
    image: palette key of the seated image in the cella (None: the build puts up its own).
    low: steps carried on under the ground plane, so the flight still starts at the foot where the street lies lower.
    y_rear: where the entablature and roof end at the back (default y_cb; further back when the temple has no rear
    colonnade). Returns the ridge height above the ground.
    """
    footing(s, -px - 0.5, px + 0.5, yb - 0.5, yf + 0.5, base_mat)
    s.step(-px, px, yb, yf, -skirt, ptop, base_mat, top='marble')
    s.gbox(-px - 0.4, px + 0.4, yb - 0.4, yf + 0.4, 0.0, 0.7, 'marble')
    s.step(-px - 0.4, px + 0.4, yb - 0.4, yf + 0.4, ptop - 0.7, ptop - 0.02, 'marble')
    steps, tread = climbable(ptop, steps, tread)
    riser = ptop / steps
    low = 1 if descent else 1 - low
    if stair:
        for k in range(low, steps + 1):
            wd = stair + 0.011 * (k + 2)
            yk = yf + 0.4 + tread * (steps + 1 - k)
            z = riser * k - (0.0 if k > 0 else 0.02)
            s.step(-wd, wd, yf - 0.3, yk, min(FOOT, z - 0.4), z, riser_mat or 'marble', top='marble')
            if cheek and k > 0:
                for sx in (-1, 1):
                    s.step(*sorted((sx * wd, sx * (wd + cheek))), yf - 0.3, yk, 0.0, riser * k + 0.9, base_mat, top='marble')
    if stair and descent:
        descend(s, stair, yf + 0.4 + tread * steps, *descent, base_mat=base_mat)
    if two_stairs:
        for sx in (-1, 1):
            for k in range(low, steps + 1):
                a, b = sorted((sx * (two_stairs[0] - 0.011 * (k + 2)), sx * (two_stairs[1] + 0.011 * (k + 2))))
                s.step(a, b, yf - 0.3, yf + 0.4 + tread * (steps + 1 - k), FOOT, riser * k - (0.0 if k > 0 else 0.02), 'marble')
    xs = [-cx + i * 2 * cx / (nf - 1) for i in range(nf)]
    for x in xs:
        column(s, x, y_cf, ptop, d, h, shaft=shaft)
    for j in range(1, ns):
        y = y_cf + j * (y_cb - y_cf) / (ns - 1)
        for x in (-cx, cx):
            column(s, x, y, ptop, d, h, shaft=shaft)
    yr = y_cb if y_rear is None else y_rear
    if rear:
        for x in xs[1:-1]:
            column(s, x, y_cb, ptop, d, h, shaft=shaft)
    a, f, c = ent
    z_arch = ptop + h
    z_fr, z_corn = z_arch + a, z_arch + a + f
    z_eave = z_corn + c
    beam_ring(s, cx, yr, y_cf, z_arch - 0.05, z_fr, 1.9)
    beam_ring(s, cx, yr, y_cf, z_fr - 0.05, z_corn, 1.7)
    beam_ring(s, cx + 0.2, yr - 0.2, y_cf + 0.2, z_corn - 0.05, z_eave, 2.4)
    chx, cy0, cy1 = cella
    # the cella is a room with its door open (lm_cella; only keys the temple already uses, for the six of the palette);
    # `cellas` rooms side by side under one roof (the Capitoline temple has three)
    w = chx / cellas
    for i in range(cellas):
        lm_cella.room(s, w + (0.01 if cellas > 1 else 0.0), cy0, cy1, ptop, z_arch + 0.05, door, t=min(1.2, max(0.45, w * 0.13)), wall='marble',
                      floor='marble', ceiling=base_mat if base_mat == 'tufa' else 'tile', trim='marble', leaf='bronze_gilt',
                      image=image, throne='bronze_gilt', cols=max(3, int((cy1 - cy0) / 4.5)) if w > 8.0 else 0,
                      col_d=0.8, xc=-chx + w * (2 * i + 1))
    ex = cx + 2.6
    ry0, ry1 = yr - 1.6, y_cf + 1.8
    s.prism([(-ex, z_eave - 0.05), (ex, z_eave - 0.05), (0.0, z_eave - 0.05 + rise)], ry0, ry1, [roof_mat] * 3, 'marble', axis='y')
    z = z_eave + rise - 0.1
    for yy in (ry1 - 1.0, ry0 - 0.2):
        s.gbox(-1.1, 1.1, yy, yy + 1.2, z, z + 1.4, 'bronze_gilt')
    for sx in (-1, 1):
        s.gbox(sx * ex - 0.6, sx * ex + 0.6, ry1 - 1.0, ry1 + 0.2, z_eave - 0.1, z_eave + 1.1, 'bronze_gilt')
    return z_eave + rise


def temple_l1(s, px, yf, yb, ptop, cx, y_cf, y_cb, h, rise, stair=None, ent=4.2, y_rear=None, roof_mat='tile', skirt=2.0, descent=None, tread=0.34, steps=14):
    y_cb = y_cb if y_rear is None else y_rear
    s.gbox(-px, px, yb, yf, -skirt, ptop, 'tufa', top='marble')
    if stair:
        s.gbox(-stair, stair, yf - 0.3, yf + 3.5, 0.0, ptop * 0.55, 'marble')
    if stair and descent:
        drop, front_len, mid_len = descent
        y0 = yf + 0.4 + tread * steps
        yend = y0 + front_len + mid_len + 2.0 + (drop / 0.30) * 0.38
        sec = [(y0, -11.0), (yend, -11.0), (yend, -drop), (y0 + front_len, 0.0), (y0, 0.0)]
        s.prism(sec, -stair - 1.0, stair + 1.0, ['tufa'] * 5, 'tufa', axis='x')
    s.gbox(-cx - 0.9, cx + 0.9, y_cb - 0.9, y_cf + 0.9, ptop - 0.1, ptop + h, 'marble')
    ze = ptop + h + ent
    s.gbox(-cx - 1.6, cx + 1.6, y_cb - 1.6, y_cf + 1.6, ptop + h - 0.1, ze, 'marble')
    s.prism([(-cx - 2.6, ze - 0.05), (cx + 2.6, ze - 0.05), (0.0, ze - 0.05 + rise)], y_cb - 1.6, y_cf + 1.8,
            [roof_mat] * 3, 'marble', axis='y')


def portico(s, xa, xb, y0, y1, sx, rows, pitch, d, h, wall_h, wall_t=1.5, mat_wall='tufa', notches=None, shaft='marble', floor_in=0.0, gate=0.0, gate_d=6.5, ends=None):
    """A portico along Y on side sx (+1 or -1): from the court line |x| = xa out to the back wall at |x| = xb.

    rows: |x| of the column rows (inner first). A step 0.15 high and 0.6 wide, then the floor at FLOOR (the footprint, xa
    to xb). The back wall is wall_t thick against xb, wall_h high, with `notches` [(ya, yb, spring, arched)] cut up from the
    floor. The roof is a shed of tile over the colonnade, rising to the back wall. `floor_in` draws the two floor slabs in
    from the back wall's outer face and from the ends, where they can come out level with the wall and flicker. `gate`: half width of a gate house in the middle: there the back
    wall, the outer columns and the outer `gate_d` metres of the roof are left out. `ends`: a wall across each end (y0, y1) from the
    court line to the back wall and as high as that, in place of the last columns: ([openings], [openings]) with openings (xa, xb, head, arched) in |x|.
    """
    X = lambda v: sx * v
    srt = lambda a, b: (min(a, b), max(a, b))
    s.gbox(*srt(X(xa), X(xb - floor_in)), y0 + floor_in, y1 - floor_in, FOOT, 0.15, 'travertine', top='travertine')
    s.gbox(*srt(X(xa + 0.6), X(xb - floor_in)), y0 + floor_in, y1 - floor_in, 0.0, FLOOR, 'travertine', top='travertine')
    n = max(2, int(round((y1 - y0) / pitch)))
    p = (y1 - y0 - d * 1.6) / (n - 1)
    for r in rows:
        for i in range(1, n - 1) if ends else range(n):
            y = y0 + d * 0.8 + i * p
            if gate and abs(y - (y0 + y1) / 2) < (gate + 1.2 if r != rows[0] else 1.2):
                continue
            column(s, X(r), y, FLOOR, d, h, shaft=shaft)
    z_ent = FLOOR + h
    ym = (y0 + y1) / 2
    in_end = wall_t / 2 if ends else 0.0                    # beams and roof stop inside the end walls
    halves = [(y0, ym - gate), (ym + gate, y1)] if gate else [(y0, y1)]
    for r in rows:
        for a, b in (halves if r != rows[0] else [(y0, y1)]):
            s.gbox(*srt(X(r) - 0.55, X(r) + 0.55), a + in_end, b - in_end, z_ent - 0.05, z_ent + 1.3, 'marble')
    wlo, whi = srt(X(xb) - sx * wall_t, X(xb))
    if notches:
        wall(s, y0, y1, FLOOR - 0.1, wall_h, notches, wlo, whi, mat_wall, axis='y')
    else:
        for a, b in halves:
            s.gbox(wlo, whi, a, b, FLOOR - 0.1, wall_h, mat_wall)
    z_in = z_ent + 1.25
    xi, xo = X(rows[0]) - sx * 0.9, X(xb) - sx * wall_t * 0.9
    for a, b in halves:
        s.prism([(xi, z_in), (xo, wall_h - 0.8), (xo, wall_h - 0.2), (xi, z_in + 0.5)], a + in_end, b - in_end, ['tile'] * 4, 'tufa', axis='y')
    if ends:
        for (a, b), holes in zip(((y0, y0 + wall_t), (y1 - wall_t, y1)), ends):
            holes = [(*srt(X(p), X(q)), head, arched) for p, q, head, arched in holes]
            wall(s, *srt(X(xa), X(xb - wall_t)), FLOOR - 0.1, wall_h, holes, a, b, mat_wall)
    if gate:
        xg = xo - sx * gate_d
        zg = z_in + (wall_h - 0.8 - z_in) * (xg - xi) / (xo - xi)
        s.prism([(xi, z_in), (xg, zg), (xg, zg + 0.6), (xi, z_in + 0.5)], ym - gate - 0.03, ym + gate + 0.03, ['tile'] * 4, 'tufa', axis='y')


def exedra(s, cx, cy, r, sx, wall_h, wall_t=1.6, sides=14, mat='tufa'):
    """A semicircular room open towards the court: a half ring wall of outer radius r about the point (cx, cy) on the
    portico back wall line, bulging towards sx (+1 or -1) along X. Floor at FLOOR (footprint), flat tile roof."""
    ri = r - wall_t

    def P(rr, i, z):
        a = -math.pi / 2 + math.pi * i / sides
        return (cx + sx * rr * math.cos(a), cy + rr * math.sin(a), z)
    z0, z1 = FLOOR - 0.1, wall_h
    for i in range(sides):
        mx = (P(r, i, 0)[0] + P(r, i + 1, 0)[0]) / 2 - cx
        my = (P(r, i, 0)[1] + P(r, i + 1, 0)[1]) / 2 - cy
        s.poly([P(r, i, z0), P(r, i + 1, z0), P(r, i + 1, z1), P(r, i, z1)], (mx, my, 0), mat)
        s.poly([P(ri, i, z0), P(ri, i + 1, z0), P(ri, i + 1, z1), P(ri, i, z1)], (-mx, -my, 0), mat)
        s.poly([P(ri, i, z1), P(r, i, z1), P(r, i + 1, z1), P(ri, i + 1, z1)], (0, 0, 1), mat)
    for i in (0, sides):   # the two ends of the half ring lie on the chord and face the court
        s.poly([P(ri, i, z0), P(r, i, z0), P(r, i, z1), P(ri, i, z1)], (-sx, 0, 0), mat)
    fl = [P(r, i, FLOOR) for i in range(sides + 1)]
    s.poly(fl, (0, 0, 1), 'travertine')
    s.poly([P(r, i, FOOT) for i in range(sides + 1)], (0, 0, -1), 'travertine')
    # roof slab over the whole half disc, resting on the wall
    zr0, zr1 = wall_h, wall_h + 0.6
    top = [P(r + 0.4, i, zr1) for i in range(sides + 1)]
    bot = [P(r + 0.4, i, zr0) for i in range(sides + 1)]
    s.poly(top, (0, 0, 1), 'tile')
    s.poly(bot, (0, 0, -1), 'tile')
    for i in range(sides):
        mx = (top[i][0] + top[i + 1][0]) / 2 - cx
        my = (top[i][1] + top[i + 1][1]) / 2 - cy
        s.poly([bot[i], bot[i + 1], top[i + 1], top[i]], (mx, my, 0), 'tile')
    s.poly([bot[0], bot[-1], top[-1], top[0]], (-sx, 0, 0), 'tile')
