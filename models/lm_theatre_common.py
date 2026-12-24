"""A Roman theatre for lm-0031 (Marcellus) and lm-0032 (Pompey): a polygonal arcaded facade of one bay per facet, a stepped
cavea behind it, an orchestra, a stage platform and a scaena block. Built on lm_campus_common.

Not a build script. Frame: origin the centre of the orchestra on the ground (Z = 0); the cavea lies on the -Y side, the stage
and the scaena on +Y (the front of the model faces the stage side).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_common as C
import lm_campus_common as K
from lm_common import Sink, column, wall


END = 0.0008      # radians: the cavea stops 3 to 6 cm short of the facade's two ends, so their end faces do not share a plane


def corner(r, nb):
    """Radius of the facet corners of a polygon of nb facets over half a circle with apothem r."""
    return r / math.cos(math.pi / (2 * nb))


def facade(s, nb, ro, wall_t, tiers, attic_top, cornices, mat='travertine', mat_in='tufa'):
    """Arcade tiers (z0, z1, opening half width, spring above z0), solid attic, string courses (z0, z1, projection)."""
    ri = ro - wall_t
    hw = ro * math.tan(math.pi / (2 * nb))
    for i in range(nb):
        phi = math.pi + (i + 0.5) * math.pi / nb
        for z0, z1, a, sp in tiers:
            K.bay(s, K.bay_sec(hw, z0, z1, a, z0 + sp), phi, ro, ri, mat, mat_in, seams=(i == 0, i == nb - 1))
        K.bay(s, K.bay_sec(hw, tiers[-1][1] - 0.1, attic_top, None), phi, ro, ri, mat, mat_in, seams=(i == 0, i == nb - 1))
    rc_o, rc_i = corner(ro, nb), corner(ri, nb)
    for z0, z1, pr in cornices:                  # 4 cm inside the wall's inner face, not level with it
        K.revolve(s, [(rc_i + 0.04, z0), (rc_o + pr, z0), (rc_o + pr, z1), (rc_i + 0.04, z1)], mat, sides=nb, a0=math.pi, a1=2 * math.pi)


def cavea(s, nb, ri, seats, r_orch, mat_core='tufa', mat_seat='travertine', ways=None):
    """Solid cavea behind the facade: seats = [(r, z)] from the back wall inwards and down; the orchestra edge at r_orch.
    `ways` (see `passages`) hollows a corridor behind the arcade and radial passages through it; None leaves it solid."""
    rc = corner(ri, nb) + 0.6
    if ways:
        return passages(s, nb, rc, corner(ri, nb), seats, r_orch, ways, mat_core, mat_seat)
    prof = [(rc, -1.2)] + [(rc, seats[0][1])] + list(seats) + [(r_orch, -1.2)]
    K.revolve(s, prof, [mat_core] + [mat_seat] * (len(prof) - 2) + [mat_core], sides=nb, a0=math.pi + END, a1=2 * math.pi - END)


def passages(s, nb, rc, r_in, seats, r_orch, w, mat_core, mat_seat):
    """The cavea with its ground-floor ways in, one facade bay wide, so the side walls of every way are radial.

    w = dict(amb: inner radius of the annular corridor behind the arcade, spring: where its barrel vault springs,
    gates: bays (0 at -X, counted through -Y) of the radial passages from the corridor to the seats,
    cells: bays of the blind vaults (stores and shops), cell_r: radius of their back wall, cell_z: their height,
    door: height of a passage at the corridor, mouth: (radius, floor height) where it comes out on the seats,
    head: (radius, underside, top) of the lintel over the mouth; the top lies on the slope of the seats)."""
    top, n = seats[0][1], len(seats)
    ra, sp = w['amb'], w['spring']
    rm, half = (ra + r_in) / 2, (r_in - ra) / 2
    r_out = r_in + 0.1                       # just inside the facade wall, clear of its arches
    vault = [(rm + half * math.cos(math.pi * k / 6), sp + half * math.sin(math.pi * k / 6)) for k in range(7)]   # from the facade side in
    crown = [(r_out, sp), (r_out, sp + 0.2), (rc, sp + 0.2), (rc, top)]
    inner = list(seats) + [(r_orch, -1.2)]

    def sector(i0, i1, prof, mats, e=0.0):
        K.revolve(s, prof, mats, sides=i1 - i0, a0=math.pi * (1 + i0 / nb) - e + (END if i0 == 0 else 0.0),
                  a1=math.pi * (1 + i1 / nb) + e - (END if i1 == nb else 0.0))

    def fill(i, prof, mats):
        """A hollowed bay: it reaches a few cm into the solid bays beside it and lies 2 cm lower, so no edge or face is shared."""
        sector(i, i + 1, [(r - 0.02, z - 0.02) for r, z in prof], mats, 0.0012)

    def upper(foot):
        """Profile from `foot` (points up the corridor's inner wall, then on to the vault) over the seats."""
        return foot + vault[::-1] + crown

    def solid(i0, i1):
        prof = upper([(ra, -1.2)]) + inner
        sector(i0, i1, prof, [mat_core] * (len(prof) - len(inner)) + [mat_seat] * (n - 1) + [mat_seat, mat_core])

    def cell(i):
        z, r = w['cell_z'], w['cell_r']
        prof = upper([(r, -1.2), (r, z), (ra, z)]) + inner
        fill(i, prof, [mat_core] * (len(prof) - len(inner)) + [mat_seat] * (n - 1) + [mat_seat, mat_core])

    def gate(i):
        (r_m, z_m), (r_h, z_u, z_h) = w['mouth'], w['head']
        low = [q for q in seats if q[0] <= r_m + 1e-6 and q[1] <= z_m + 1e-6]
        floor = [(ra - 0.6, -1.2), (ra - 0.6, 0.0), (r_h, z_m)] + ([] if low and abs(low[0][0] - r_m) < 1e-6 else [(r_m, z_m)]) + low
        fill(i, floor + [(r_orch, -1.2)], [mat_core, mat_seat])
        roof = upper([(r_h, z_u), (ra, w['door'])]) + [q for q in seats if q[0] > r_h] + [(r_h, z_h)]
        fill(i, roof, [mat_core] * (len(roof) - 1 - sum(q[0] > r_h for q in seats)) + [mat_seat])

    i = 0
    while i < nb:
        if i in w['gates']:
            gate(i)
            i += 1
        elif i in w['cells']:
            cell(i)
            i += 1
        else:
            j = i
            while j < nb and j not in w['gates'] and j not in w['cells']:
                j += 1
            solid(i, j)
            i = j


def stair(s, x0, x1, y0, y1, height, n, mat, sink=-0.4):
    """A flight across X from Z = 0 at y0 up to `height` at y1 (either way along Y): one closed solid with n - 1 steps, the last
    riser being the edge of the floor it leads to, which it reaches 3 cm into."""
    d, dy = (1 if y1 > y0 else -1), abs(y1 - y0) / (n - 1)
    at = lambda k: y0 + d * (dy * k + 0.006 * k * (n - 1 - k))   # treads a few cm uneven, so no three corners line up and the ends triangulate cleanly
    sec = [(y0, sink)]
    for k in range(1, n):
        sec += [(at(k - 1), height * k / n), (at(k) + (d * 0.03 if k == n - 1 else 0.0), height * k / n)]
    sec.append((y1 + d * 0.03, sink))
    s.prism(sec, x0, x1, mat, mat, axis='x')


def orchestra_steps(s, r_orch, height, half=1.2, n=7, tread=0.34, mat='marble'):
    """A stair on the axis from the orchestra (Z = 0) up to the edge of the seats at `height`."""
    stair(s, -half, half, -r_orch + (n - 1) * tread, -r_orch, height, n, mat)


def footing(s, nb, ro, depth_y, half_x, r_orch):
    """The D-shaped footprint: half disc of the facade plus the scaena rectangle; top at Z = 0."""
    rc = corner(ro, nb) + 0.5
    pts = [(rc * math.cos(math.pi + math.pi * k / nb), rc * math.sin(math.pi + math.pi * k / nb)) for k in range(nb + 1)]
    pts += [(half_x, depth_y), (-half_x, depth_y)]
    K.slab_poly(s, pts, -1.5, 0.0, 'travertine', 'tufa')


def door_frame(s, xc, half, z0, z1, y, out, mat='marble', w=0.45, proud=0.18):
    """A plain architrave round a square-headed doorway in a wall face at `y`, standing `proud` out of it towards `out` (+1 or -1)."""
    y0, y1 = sorted((y - out * 0.1, y + out * proud))
    for sx in (-1, 1):
        a, b = sorted((xc + sx * half, xc + sx * (half + w)))
        s.box(a, b, y0, y1, z0 - 0.2, z1 + 0.02, mat)
    s.box(xc - half - w - 0.15, xc + half + w + 0.15, y0 - 0.05, y1 + 0.05, z1, z1 + w + 0.1, mat)


def scaena(s, half_x, depth, wing_in, h_wing, h_back, stage_mat='timber', col_mat='marble', ways=None):
    """Stage platform, a two-tier columnar front wall, the wings (versurae) and a shed roof. Returns the back wall y.

    `ways` = dict(doors=[(x, half width, height)], pas=(y0, y1, spring), flights=[x], hall=(x0, x1, y0, y1, spring))
    opens it: doors through the back wall with steps up to the stage, a vaulted passage `pas` through both wings between the
    seats and the stage, flights of steps from it up to the stage, and in each wing a vaulted hall behind a row of
    columns along the passage. None leaves every part solid."""
    yb = depth
    front = -0.3
    if ways:
        front = ways['pas'][1] + 0.3
        wings(s, half_x, depth, wing_in, h_wing, ways, col_mat)
        wall(s, -wing_in - 0.2, wing_in + 0.2, -1.0, h_back, [(x - a, x + a, h, False) for x, a, h in ways['doors']], yb - 3.0, yb, 'tufa')
        s.box(-wing_in - 0.05, wing_in + 0.05, front, yb - 2.95, -1.5, 1.6, stage_mat)
        for x, a, h in ways['doors']:
            door_frame(s, x, a, 0.0, h, yb, 1, col_mat)
            door_frame(s, x, a, 1.6, h, yb - 3.0, -1, col_mat)
            stair(s, x - a - 0.05, x + a + 0.05, yb - 0.1, yb - 2.95, 1.6, 8, 'travertine')   # up through the thickness of the wall
        for x in ways['flights']:
            stair(s, x - 1.3, x + 1.3, front - 2.3, front, 1.6, 8, 'travertine')
    else:
        s.gbox(-half_x, -wing_in, -0.3, depth, -1.0, h_wing, 'tufa')
        s.gbox(wing_in, half_x, -0.3, depth, -1.0, h_wing, 'tufa')
        s.gbox(-wing_in - 0.2, wing_in + 0.2, yb - 3.0, yb, -1.0, h_back, 'tufa')
        s.gbox(-wing_in, wing_in, -0.3, yb - 3.0, -1.5, 1.6, stage_mat, top=stage_mat)
    n = int(round(2 * wing_in / 4.2))
    n += n % 2 if ways else 0                    # an even row leaves the middle door free
    p = (2 * wing_in - 1.6) / (n - 1)
    z1 = 1.6
    for tier, h in enumerate((7.0, 6.5)):
        for i in range(n):
            column(s, -wing_in + 0.8 + i * p, yb - 3.6, z1, 0.8, h, shaft=col_mat)
        s.gbox(-wing_in, wing_in, yb - 4.5, yb - 2.7, z1 + h - 0.05, z1 + h + 1.0, col_mat)
        z1 += h + 1.0
    s.prism([(2.0, h_back - 4.8), (yb, h_back - 0.8), (yb, h_back + 0.4), (2.0, h_back - 3.6)], -half_x + 1.0, half_x - 1.0, ['tile'] * 4, 'tufa', axis='x')
    return yb


def wings(s, half_x, depth, wing_in, h, ways, col_mat):
    """The two wings with the side passage (aditus) through them and the hall (aula) that opens on it."""
    p0, p1, sp = ways['pas']
    x0, x1, h0, h1, hs = ways['hall']
    arch = lambda a, b, z: [((a + b) / 2 - (b - a) / 2 * math.cos(math.pi * k / C.ARCH), z + (b - a) / 2 * math.sin(math.pi * k / C.ARCH)) for k in range(C.ARCH + 1)]
    for sx in (-1, 1):
        for a, b in ((wing_in, x0), (x1, half_x)):       # solid ends, pierced by the passage only
            wall(s, -0.3, depth, -1.0, h, [(p0, p1, sp, True)], *sorted((sx * a, sx * b)), 'tufa', axis='y')
        sec = [(-0.27, -1.0), (p0 - 0.02, -1.0)] + arch(p0 - 0.02, p1 + 0.02, sp) + arch(h0, h1, hs) + [(h1, -1.0), (depth - 0.03, -1.0), (depth - 0.03, h - 0.03), (-0.27, h - 0.03)]
        i = sec.index((h0, hs)) if (h0, hs) in sec else 2 + C.ARCH + 1
        sec.insert(i, (h0, sp))                          # the beam between passage and hall, on the columns
        s.prism(sec, *sorted((sx * (x0 - 0.05), sx * (x1 + 0.05))), 'tufa', 'tufa', axis='x')
        n = int(round((x1 - x0) / 4.1))
        for k in range(1, n):
            column(s, sx * (x0 + (x1 - x0) * k / n), (p1 + h0) / 2, 0.0, 0.8, sp + 0.03, shaft=col_mat)
        # the arch of the passage on the flank of the building
        wall(s, p0 - 0.7, p1 + 0.7, -0.4, sp + (p1 - p0) / 2 + 0.8, [(p0 - 0.01, p1 + 0.01, sp, True)], *sorted((sx * (half_x - 0.1), sx * (half_x + 0.25))), 'travertine', axis='y')
