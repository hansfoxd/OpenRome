"""The columned stage front of a great theatre: a wall with a square niche between two round ones, five doors, three orders of
columns on podia, half domes over the round niches, a stage of planks and the roof over it. First used by lm-0032 (Pompey).

Not a build script. Frame as in lm_theatre_common.py: the audience on -Y, the stage front looks towards it, the back of the stage
building at y = YB. Plan after the Marble Plan (fragment 39: two round niches, a square one, five openings, one to three rows of
columns); every height and the pairing of the columns are estimates.
"""
import math

import lm_common as C
import palace_rooms as R

X1 = 32.1                                    # half length of the stage front, 10 cm into the wings
Y0, YB = 13.0, 22.0                          # its face and its back
SQ = (7.0, 4.0)                              # square niche: half width, depth
RN, XN, SEG = 5.5, 19.0, 8                   # round niches: radius, their middles at x = -XN and XN, facets
STAGE_Z, STAGE_Y = 1.6, 4.4                  # the stage: height, front edge
DOORS = [(-29.0, 1.2, 6.0), (-XN, 1.2, 6.2), (0.0, 1.6, 7.6), (XN, 1.2, 6.2), (29.0, 1.2, 6.0)]     # x, half width, height over the ground
Z_LINTEL, Z_CONCH, Z_WALL = 7.6, 20.9, 29.0
# three orders: podium from, columns from, columns to, entablature to, diameter
ORDERS = [(STAGE_Z, 3.2, 11.0, 12.4, 1.05), (12.4, 13.4, 19.6, 20.8, 0.85), (20.8, 21.6, 26.4, 27.5, 0.7)]
SHAFTS = [('marble_giallo', 'granite_red', 'marble_giallo'), ('granite_red', 'marble_giallo', 'marble'), ('marble_giallo', 'granite_red', 'marble_giallo')]


def path(e=0.0, rounds=True):
    """The line of the stage front in plan from left to right, `e` metres in front of the wall."""
    f, out = Y0 - e, [(-X1, Y0 - e)]

    def niche(xc):
        r = RN - e
        out.append((xc - r, f))
        out.extend((xc - r * math.cos(math.pi * k / SEG), Y0 + r * math.sin(math.pi * k / SEG)) for k in range(SEG + 1))
        out.append((xc + r, f))
    if rounds:
        niche(-XN)
    w = SQ[0] - e
    out += [(-w, f), (-w, f + SQ[1]), (w, f + SQ[1]), (w, f)]
    if rounds:
        niche(XN)
    out.append((X1, f))
    return [p for i, p in enumerate(out) if not i or math.dist(p, out[i - 1]) > 1e-6]


def clip(line, xa, xb):
    """The part of a line in plan between two x."""
    out = []
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        if x1 - x0 < 1e-9:
            if xa < x0 < xb:
                out += [(x0, y0), (x1, y1)]
            continue
        a, b = max(xa, x0), min(xb, x1)
        if a < b:
            y = lambda x: y0 + (y1 - y0) * (x - x0) / (x1 - x0)
            out += [(a, y(a)), (b, y(b))]
    return [p for i, p in enumerate(out) if not i or math.dist(p, out[i - 1]) > 1e-6]


def upright(s, line, yb, z0, z1, mat, top=None, back=True):
    """A closed upright solid between a line in plan (left to right) and the straight line y = yb behind it."""
    pts = line + [(line[-1][0], yb), (line[0][0], yb)]
    n = len(pts)
    for i in range(n):
        (xa, ya), (xb, yb_) = pts[i], pts[(i + 1) % n]
        if i == n - 2 and not back:
            continue
        s.poly([(xa, ya, z0), (xb, yb_, z0), (xb, yb_, z1), (xa, ya, z1)], (yb_ - ya, xa - xb, 0), mat)
    # the caps strip by strip, since the outline is not convex
    for (xa, ya), (xb, yb_) in zip(line, line[1:]):
        if xb - xa > 1e-6:
            for z, k in ((z0, -1), (z1, 1)):
                s.poly([(xa, ya, z), (xb, yb_, z), (xb, yb, z), (xa, yb, z)], (0, 0, k), top or mat if k > 0 else mat)


def sector(s, xc, r0, r1, a0, a1, z0, z1, mat, n):
    """A block on the curve of a round niche; angles in degrees, 90 the back of it."""
    P = lambda r, i, z: (xc + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), Y0 + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)), z)
    for i in range(n):
        m = math.radians(a0 + (a1 - a0) * (i + 0.5) / n)
        s.poly([P(r0, i, z0), P(r0, i + 1, z0), P(r0, i + 1, z1), P(r0, i, z1)], (-math.cos(m), -math.sin(m), 0), mat)
        for z, k in ((z0, -1), (z1, 1)):
            s.poly([P(r0, i, z), P(r0, i + 1, z), P(r1, i + 1, z), P(r1, i, z)], (0, 0, k), mat)
    for i, k in ((0, 1), (n, -1)):
        a = math.radians(a0 if i == 0 else a1)
        s.poly([P(r0, i, z0), P(r1, i, z0), P(r1, i, z1), P(r0, i, z1)], (k * math.sin(a), -k * math.cos(a), 0), mat)


def wall(s, mat='stucco_white', core='tufa'):
    line = path()
    cuts = [-X1] + [v for x, a, h in DOORS for v in (x - a, x + a)] + [X1]
    for a, b in zip(cuts[::2], cuts[1::2]):
        upright(s, clip(line, a, b), YB, -1.0, Z_LINTEL, mat)
    for x, a, h in DOORS:
        if h < Z_LINTEL - 0.01:
            upright(s, clip(line, x - a, x + a), YB, h, Z_LINTEL, mat)
    upright(s, line, YB, Z_LINTEL, Z_CONCH, mat)
    for a, b in ((-X1, -XN - RN), (-XN + RN, XN - RN), (XN + RN, X1)):
        upright(s, clip(path(rounds=False), a, b), YB, Z_CONCH, Z_WALL, mat)
    for x in (-XN, XN):
        arch = [(x - RN * math.cos(math.pi * k / SEG), Z_CONCH + 0.05 + RN * math.sin(math.pi * k / SEG)) for k in range(SEG + 1)]
        s.prism(arch + [(x + RN, Z_WALL), (x - RN, Z_WALL)], Y0, Y0 + 0.4, mat, mat, axis='y')
        R.conch(s, x, Y0, 1, RN, RN, 0.05, mat, 'painted_blue', n=SEG, z=Z_CONCH, rings=4)
        s.box(x - RN, x + RN, Y0 + RN + 0.1, YB, Z_CONCH, Z_WALL, core)
    s.box(-X1, X1, Y0, Y0 + 0.8, Z_WALL, Z_WALL + 1.25, mat)


def orders(s):
    """Podia, columns and entablatures: pairs between the niches and round the outer doors, four before the middle niche, four in each round one."""
    for t, (z0, z1, z2, z3, d) in enumerate(ORDERS):
        shaft = SHAFTS[t]

        def group(xa, xb, y, cols, solid, back):
            for a, b in ([(xa, xb)] if solid or t else [(x - 0.85, x + 0.85) for x, _ in cols]):
                a, b = max(a, xa), min(b, xb)
                s.box(a, b, y - 0.85, back, z0 - 0.03, z1, 'marble')
                s.box(a + 0.05, b - 0.05, y - 0.93, back, z1 - 0.22, z1 - 0.06, 'marble')
            for i, (x, m) in enumerate(cols):
                C.column(s, x, y, z1 - 0.02, d, z2 - z1 + 0.04, shaft=shaft[m])
            s.box(xa, xb, y - 0.6, back, z2, z3 - 0.45, 'marble')
            s.box(xa, xb, y - 0.68, back, z2 + (z3 - z2) * 0.32, z2 + (z3 - z2) * 0.42, 'bronze_gilt')
            s.box(xa - 0.12, xb + 0.12, y - 0.95, back, z3 - 0.46, z3, 'marble')
        yc, yn = Y0 - 1.5, Y0 + SQ[1] - 1.5
        for k in (-1, 1):
            a, b = sorted((k * 7.4, k * 13.1))
            group(a, b, yc, [(k * 8.3, 0), (k * 12.2, 0)], True, Y0 + 0.05)
            a, b = sorted((k * 25.9, k * 31.9))
            group(a, b, yc, [(k * 26.8, 1), (k * 31.1, 1)], False, Y0 + 0.05)
            if t == 2:                               # gables over the pairs at the top
                for a, b in (sorted((k * 7.3, k * 13.2)), sorted((k * 25.8, k * 32.0))):
                    s.prism([(a, z3 - 0.02), (b, z3 - 0.02), ((a + b) / 2, z3 + 1.25)], yc - 0.9, Y0 + 0.05, ['marble'] * 3, 'marble', axis='y')
        group(-6.86, 6.86, yn, [(-6.0, 2), (-3.1, 2), (3.1, 2), (6.0, 2)], False, Y0 + SQ[1] + 0.05)
        if t == 2:
            continue
        for x in (-XN, XN):
            for a, b, cols in ((3, 67, (20, 52)), (113, 177, (128, 160))):
                sector(s, x, RN - 2.0, RN + 0.03, a, b, z0 - 0.03, z1, 'marble', 3)
                for c in cols:
                    r = RN - 1.25
                    C.column(s, x + r * math.cos(math.radians(c)), Y0 + r * math.sin(math.radians(c)), z1 - 0.02, d * 0.9, z2 - z1 + 0.04, shaft=shaft[(c in (52, 128)) + 0])
            sector(s, x, RN - 1.9, RN + 0.03, 1, 179, z2, z3 - 0.45, 'marble', 8)
            sector(s, x, RN - 2.2, RN + 0.03, 1, 179, z3 - 0.46, z3 + (0.05 if t else 0), 'marble', 8)
    for z, rounds in ((12.0, True), (20.4, True), (27.1, False)):      # the mouldings run on along the wall between the columns
        upright(s, path(0.3, rounds), Y0 + 6.2, z, z + 0.42, 'marble', back=False)


def stage(s, wing_in, floor='timber'):
    s.box(-wing_in - 0.05, wing_in + 0.05, STAGE_Y, YB - 2.95, -1.5, STAGE_Z, floor)


def roof(s, half, z_front=31.3, z_back=29.1):
    """A shed over the stage, high in front so that the top seats see the stage; beams under it."""
    y0, y1 = 3.4, YB + 0.3
    under = lambda y: z_front - (z_front - z_back) * (y - y0) / (y1 - y0)
    s.prism([(y0, z_front), (y1, z_back), (y1, z_back + 0.6), (y0, z_front + 0.6)], -half, half, ['timber', 'timber', 'tile', 'timber'], 'timber', axis='x')
    for i in range(17):
        x = -32.0 + 4.0 * i
        s.prism([(y0 + 0.25, under(y0) - 0.75), (Y0 + 0.4, under(Y0) - 0.75), (Y0 + 0.4, under(Y0) + 0.1), (y0 + 0.25, under(y0) + 0.1)], x - 0.22, x + 0.22, 'timber', 'timber', axis='x')
    s.box(-32.05, 32.05, y0 + 0.02, y0 + 0.62, z_front - 1.05, z_front + 0.05, 'timber')
