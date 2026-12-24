"""lm-0015 Domus Augustana et Flavia (Domitian's palace on the Palatine), with rooms one can walk through.

    blender --background --factory-startup --python models/lm-0015_domus_augustana_et_flavia_build.py

Builds _L0 (walls, roofs, courts), _L1 (far view), _inside (floors, veneer, paintings, columns and statues of the rooms, loaded when
one comes near) and _rooms (boxes for the shading), the .blend, the .glb and _inside.json (lamps, fountains, texts).
Origin: centre of the palace terrace on the upper terrace level (Z = 0). +Y is the front, the Area Palatina side (north-east at heading
35). -X is the public wing (Domus Flavia), +X the private wing (Domus Augustana), -Y the drop towards the Circus Maximus.
Three levels: the state rooms at 0, the sunken court and the service corridors at -10, the Paedagogium on the slope at -26.
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
import lm_common as C
import lm_halls as H
import palace_rooms as R
import MT_thermae_titi_build as T

NAME = 'lm-0015_domus_augustana_et_flavia'
W, white, brick, trav, giallo, pavo, cipo = H.wall, 'stucco_white', 'brick', 'travertine', 'marble_giallo', 'marble_pavonazzetto', 'marble_cipollino'
T.PALETTE.update(tile=0xb06a48, tufa=0x9c8a68, granite=0xb0b0ac, cocciopesto=0xb98a72, marble_giallo=0xd8b765, marble_pavonazzetto=0xa890a8, marble_black=0x2b2a2c,
                 bronze_gilt=0xd4af4e, shadow=0x2b2622, mosaic_dark=0x5f6b7a, granite_red=0xb58a7a, porphyry=0x6b2f36, serpentine=0x44624c, basalt_green=0x4b5a50,
                 painted_black=0x2f2a28, painted_green=0x5f7a58, ink_scratch=0x8f8a84, plaster_cream=0xd9ccb0, foliage_box=0x3e5934, foliage_shrub=0x587245)

# ---------------------------------------------------------------- dimensions (spec)
HX, HY = 98.0, 57.0                 # terrace half sizes: 196 by 114 m (est)
DEPTH = -36.0                       # foot of the terrace walls: the hill falls about 30 m to the Circus
LOW = -10.0                         # the sunken court: 10 m below the upper level (Wikipedia)
PED = -26.0                         # court of the Paedagogium
FRONT = (48.5, 50.5)                # front wall of the halls
YB = 7.0                            # their back, on the peristyle
# halls of the front range, clear: x0, x1, y0, y1
BASILICA, AULA, LARARIUM = (-96.5, -75.0, 17.0, 48.5), (-73.0, -42.5, 11.0, 48.5), (-40.5, -17.5, 22.0, 48.5)
STAIR_HALL = (-40.5, -17.5, 8.5, 20.5)
H_BAS, H_AULA, H_LAR = 17.0, 30.0, 12.0
AX = -57.75                         # axis of the audience hall, the garden court and the dining hall
PERI = (-82.0, -34.0, -23.5, 7.0)   # garden court, clear of its walls
PCOL = (-77.6, -38.4, -18.9, 2.4)   # axes of its columns
PCY = -8.25
CENATIO = (-72.5, -43.5, -50.5, -25.0)
H_CEN = 24.0
NYM_W, NYM_E = (-96.5, -74.0, -55.5, -25.0), (-42.0, -17.5, -55.5, -25.0)
OCT = (-89.85, PCY)                 # octagonal hall on the west side
OECUS = (-32.8, -17.5, -23.5, -1.0)
LINK = (-32.8, -14.0, 0.5, 5.5)     # way from the garden court to the private wing
# private wing, upper level
COURT_A = (-6.0, 36.0, 8.0, 46.0)
ACOL = (-1.8, 31.8, 12.2, 41.8)
R1, R2, R3, R4 = (-12.5, 3.5, -5.5, 6.5), (5.0, 25.0, -5.5, 6.5), (26.5, 42.0, -5.5, 6.5), (43.5, 61.0, -5.5, 6.5)
COURT_B = (54.0, 90.0, 8.0, 48.0)
# round the sunken court
CX = 43.0
SUNK = (25.0, 61.0, -41.0, -7.0)    # clear of its walls, on both levels
HOLE = (29.0, 57.0, -37.0, -11.0)   # open to the sky
SCOL = (29.4, 56.6, -36.6, -11.4)
STAIR_W = (10.0, 23.5, -39.5, -21.0)
# lower rooms
HALL_L = (34.0, 52.0, -5.5, 5.5)
OCT_L = ((26.0, 0.1), (60.0, 0.1))
OCT_A = 5.6
NYM_L = (10.0, 23.5, -19.5, -8.5)
NYM_R, CUB_1, CUB_2 = (62.5, 76.0, -19.5, -8.5), (62.5, 74.0, -29.5, -21.0), (62.5, 74.0, -39.5, -31.0)
# the curved front: a circle of radius 40 about a point in the air, so that it is hollow towards the Circus
FC = (CX, -HY - 32.0)
FR, FT, GAL = 40.0, 1.4, 44.6       # outer face, thickness, back of the gallery
FA = math.asin(24.0 / 40.0)         # half its angle
F0, F1 = CX - 24.0, CX + 24.0
FN = 11                             # odd, so that an arch and not a pier stands on the axis
# service level
COR_A = (-20.5, -17.5, -25.0, 12.0)
COR_B = (-20.5, 8.5, -25.0, -22.0)
SX0, SX1 = -6.6, -3.6               # the way down to the Paedagogium
CELLS = [(-16.4 + 5.6 * i, -11.4 + 5.6 * i, -20.4, -13.4) for i in range(4)]
KITCHEN, STORE = (-17.0, -8.2, -36.0, -26.2), (-2.0, 7.4, -36.0, -26.2)
# Paedagogium
PX0, PX1 = -18.9, 35.1
PY = (-95.0, -85.5, -81.5, -81.0, -75.5)    # front of the court, columns, front wall of the rooms (two skins), back wall
P_ROOM, P_WALL, P_EX = 5.025, 0.6, 9.0


def paed_rooms():
    """x range of the nine rooms on the hill side, from the left as one enters: four, the round one, four."""
    out, x = [], PX0
    for i in range(9):
        w = P_EX if i == 4 else P_ROOM
        out.append((x, x + w))
        x += w + P_WALL
    return out


PROOMS = paed_rooms()
PCX = sum(PROOMS[4]) / 2


class Sink(C.Sink):
    """The Sink of the monuments, with the name the halls know it by."""
    def add(s, pts, look, mat):
        """Leaves out what is no more than a line once the converter has brought it to whole centimetres."""
        q = [tuple(round(c, 2) for c in p) for p in pts]
        q = [p for i, p in enumerate(q) if p != q[i - 1]]
        cross = lambda o, p, r: sum(((p[k - 2] - o[k - 2]) * (r[k - 1] - o[k - 1]) - (p[k - 1] - o[k - 1]) * (r[k - 2] - o[k - 2])) ** 2 for k in range(3))
        q = [p for i, p in enumerate(q) if cross(p, q[i - 1], q[(i + 1) % len(q)]) > 1e-9]
        if len(q) > 2:
            s.poly(q, look, mat)


LAMPS, WATERS, TEXTS, DRAWINGS = [], [], [], []


def lamp(s, x, y, z=0.0, h=1.75, glow=2.2):
    """A bronze candelabrum on the floor: the one light a windowless hall has (its flame comes from the game)."""
    H.drum(s, x, y, 0.2, 0.06, z, z + 0.14, 'bronze_dark', 6)
    H.drum(s, x, y, 0.03, 0.025, z + 0.12, z + h - 0.06, 'bronze_dark', 6, top=False)
    H.drum(s, x, y, 0.05, 0.14, z + h - 0.08, z + h, 'bronze_dark', 6)
    LAMPS.append([x, y, z + h + 0.06, glow])


def sconce(s, f, u, z, glow=1.4):
    """An oil lamp on a bracket in a service corridor."""
    f.ledge(s, u - 0.09, u + 0.09, z, z + 0.05, 0.2, 'bronze_dark')
    P = f.at(0.13)(u, z + 0.14)
    LAMPS.append([*P, glow])


def spray(x, y, z, h, r, drop, n=14, size=0.07):
    WATERS.append(dict(t='spray', at=[x, y, z], h=h, r=r, drop=drop, n=n, size=size))


def jet(x, y, z, dx, dy, v, drop, n=10, size=0.06):
    WATERS.append(dict(t='jet', at=[x, y, z], d=[dx, dy], v=v, drop=drop, n=n, size=size))


def pieces(x0, x1, y0, y1, holes):
    """The rectangle without its holes, as rectangles."""
    xs = sorted({x0, x1} | {min(max(v, x0), x1) for h in holes for v in h[:2]})
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-6:
            continue
        cur = y0
        for p, q in sorted((h[2], h[3]) for h in holes if h[0] < b - 1e-6 and h[1] > a + 1e-6):
            if p > cur + 1e-6:
                yield a, b, cur, min(p, y1)
            cur = max(cur, q)
        if y1 > cur + 1e-6:
            yield a, b, cur, y1


def storeys(s, axis, c0, c1, a0, a1, parts, *mats, **more):
    """A tall wall with openings one over another: `parts` are its bands (from, to, openings), as one band of `wall` takes only one
    opening above any point of its foot."""
    for z0, z1, holes in parts:
        W(s, axis, c0, c1, a0, a1, z0, z1, holes, *mats, **more)


def deck(s, x0, x1, y0, y1, z, mat, holes=(), up=1):
    for r in pieces(x0, x1, y0, y1, holes):
        H.flat(s, *r, z, mat, up)


def well(s, x0, x1, y0, y1, z0, z1, mat, sides='fklr'):
    """The four walls of a shaft, seen from inside it."""
    if 'f' in sides: s.add([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, -1, 0), mat)
    if 'k' in sides: s.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, 1, 0), mat)
    if 'l' in sides: s.add([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (1, 0, 0), mat)
    if 'r' in sides: s.add([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (-1, 0, 0), mat)


def cell(s, room, z0, z1, mat, holes={}, vault=None, rise=None):
    """A room dug into the terrace: its four walls seen from inside, with openings by side ('n', 'k', 'r', 'l'), and its ceiling or
    a vault along `vault` ('x' or 'y'), round or pressed down to the height `rise`, that ends at z1. Openings stay below its springing."""
    x0, x1, y0, y1 = room
    if vault:
        r = ((y1 - y0) if vault == 'x' else (x1 - x0)) / 2
        rise = rise or r
        spring = z1 - rise
    top = {k: (spring if vault and k in ('nk' if vault == 'x' else 'rl') else z1) for k in 'nkrl'}
    for k, (f, a, b) in R.faces(room).items():
        P = f.at(0.0)
        if vault and k in ('rl' if vault == 'x' else 'nk'):
            H.pane(s, P, f.n, a, b, z0, spring, holes.get(k, []), mat)
            c, n = (a + b) / 2, 10
            s.add([P(c - r * math.cos(math.pi * i / n), spring + rise * math.sin(math.pi * i / n)) for i in range(n + 1)], f.n, mat)
        else:
            H.pane(s, P, f.n, a, b, z0, top[k], holes.get(k, []), mat)
    if vault:
        n, a, b = 10, (x0 if vault == 'x' else y0), (x1 if vault == 'x' else y1)
        c = (y0 + y1) / 2 if vault == 'x' else (x0 + x1) / 2
        A = [(c - r * math.cos(math.pi * i / n), spring + rise * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for (p, za), (q, zb) in zip(A, A[1:]):
            pts = [(a, p, za), (b, p, za), (b, q, zb), (a, q, zb)] if vault == 'x' else [(p, a, za), (p, b, za), (q, b, zb), (q, a, zb)]
            m = c - (p + q) / 2
            s.add(pts, (0, m, -r * 0.7) if vault == 'x' else (m, 0, -r * 0.7), mat)
    else:
        H.flat(s, x0, x1, y0, y1, z1, mat, -1)
    H.flat(s, x0, x1, y0, y1, z0, 'cocciopesto')


def gable(s, x0, x1, y0, y1, z, rise, over=0.8, ridge='y', soffit=trav):
    """A tiled roof with its two gables and eaves."""
    a, b, c, d = x0 - over, x1 + over, y0 - over, y1 + over
    if ridge == 'y':
        m = (a + b) / 2
        s.add([(a, c, z), (a, d, z), (m, d, z + rise), (m, c, z + rise)], (-rise, 0, m - a), 'tile')
        s.add([(b, c, z), (b, d, z), (m, d, z + rise), (m, c, z + rise)], (rise, 0, m - a), 'tile')
        for y, k in ((c, -1), (d, 1)):
            s.add([(a, y, z), (b, y, z), (m, y, z + rise)], (0, k, 0), 'marble')
    else:
        m = (c + d) / 2
        s.add([(a, c, z), (b, c, z), (b, m, z + rise), (a, m, z + rise)], (0, -rise, m - c), 'tile')
        s.add([(a, d, z), (b, d, z), (b, m, z + rise), (a, m, z + rise)], (0, rise, m - c), 'tile')
        for x, k in ((a, -1), (b, 1)):
            s.add([(x, c, z), (x, d, z), (x, m, z + rise)], (k, 0, 0), 'marble')
    H.box(s, a, b, c, d, z - 0.7, z, trav, 'fklr')
    H.flat(s, a, b, c, d, z - 0.7, soffit, -1)


def hip(s, x0, x1, y0, y1, z, rise, over=0.5):
    a, b, c, d = x0 - over, x1 + over, y0 - over, y1 + over
    q = min(b - a, d - c) / 2
    if b - a > d - c:
        p, r = (a + q, (c + d) / 2, z + rise), (b - q, (c + d) / 2, z + rise)
        s.add([(a, c, z), (b, c, z), r, p], (0, -rise, q), 'tile'); s.add([(a, d, z), (b, d, z), r, p], (0, rise, q), 'tile')
        s.add([(a, c, z), (a, d, z), p], (-rise, 0, q), 'tile'); s.add([(b, c, z), (b, d, z), r], (rise, 0, q), 'tile')
    else:
        p, r = ((a + b) / 2, c + q, z + rise), ((a + b) / 2, d - q, z + rise)
        s.add([(a, c, z), (a, d, z), r, p], (-rise, 0, q), 'tile'); s.add([(b, c, z), (b, d, z), r, p], (rise, 0, q), 'tile')
        s.add([(a, c, z), (b, c, z), p], (0, -rise, q), 'tile'); s.add([(a, d, z), (b, d, z), r], (0, rise, q), 'tile')
    H.box(s, a, b, c, d, z - 0.5, z, trav, 'fkblr')


def window(m, f, u, z0, z1, w=1.1):
    """A window in a closed block: a frame round a flat dark field (render/openings.js draws what is in it)."""
    f.quad(m, u - w / 2, u + w / 2, z0, z1, 0.03, 'shadow')
    f.ledge(m, u - w / 2 - 0.15, u + w / 2 + 0.15, z0 - 0.16, z0, 0.16, trav)
    f.ledge(m, u - w / 2 - 0.15, u + w / 2 + 0.15, z1, z1 + 0.16, 0.14, trav)


def block(s, x0, x1, y0, y1, h, mat=brick, wins='', rise=2.6, z=0.0, step=4.4):
    """A closed range of rooms one does not enter: walls, windows on the sides named, a hipped roof."""
    H.box(s, x0, x1, y0, y1, z - 0.3, z + h, mat, 'fklr')
    F = {'f': (R.Face('x', y1, 1, z), x0, x1), 'k': (R.Face('x', y0, -1, z), x0, x1), 'r': (R.Face('y', x1, 1, z), y0, y1), 'l': (R.Face('y', x0, -1, z), y0, y1)}
    for k in wins:
        f, a, b = F[k]
        n = max(1, int((b - a) / step))
        for i in range(n):
            u = a + (b - a) * (i + 0.5) / n
            window(s, f, u, h - 3.4, h - 1.6)
            if h > 11 and k == 'f':          # the sides on the courts have a portico there
                window(s, f, u, h - 7.8, h - 5.6, 1.2)
    hip(s, x0, x1, y0, y1, z + h + 0.5, rise)


def portico(s, wall, axes, h, eave, back, soffit='timber', beam='marble', half=0.45, z=0.0, tile='tile'):
    """The roofed walk between the walls `wall` and the columns `axes` (both x0, x1, y0, y1): architrave, ceiling and lean-to roof."""
    X0, X1, Y0, Y1 = wall
    x0, x1, y0, y1 = axes
    a, b, c, d = x0 + half, x1 - half, y0 + half, y1 - half            # the edge towards the open middle
    ring = lambda p, q, zp, zq, mat, up: [s.add(v, k, mat) for v, k in (
        ([(p[0], p[2], zp), (p[1], p[2], zp), (q[1], q[2], zq), (q[0], q[2], zq)], (0, (zq - zp) * (p[2] - q[2]) and 0.2, up)),
        ([(p[0], p[3], zp), (p[1], p[3], zp), (q[1], q[3], zq), (q[0], q[3], zq)], (0, 0, up)),
        ([(p[0], p[2], zp), (p[0], p[3], zp), (q[0], q[3], zq), (q[0], q[2], zq)], (0, 0, up)),
        ([(p[1], p[2], zp), (p[1], p[3], zp), (q[1], q[3], zq), (q[1], q[2], zq)], (0, 0, up)))]
    inner, outer = (a, b, c, d), (x0 - half, x1 + half, y0 - half, y1 + half)
    H.box(s, *inner, z + h, z + eave - 0.02, beam, '')
    for v, k in (([(a, c), (b, c)], (0, 1)), ([(a, d), (b, d)], (0, -1)), ([(a, c), (a, d)], (1, 0)), ([(b, c), (b, d)], (-1, 0))):
        s.add([(*v[0], z + h), (*v[1], z + h), (*v[1], z + eave), (*v[0], z + eave)], (*k, 0), beam)
    o = outer
    for v, k in (([(o[0], o[2]), (o[1], o[2])], (0, -1)), ([(o[0], o[3]), (o[1], o[3])], (0, 1)), ([(o[0], o[2]), (o[0], o[3])], (-1, 0)), ([(o[1], o[2]), (o[1], o[3])], (1, 0))):
        s.add([(*v[0], z + h), (*v[1], z + h), (*v[1], z + h + 0.6), (*v[0], z + h + 0.6)], (*k, 0), beam)
    ring(inner, outer, z + h, z + h, beam, -1)
    ring(outer, wall, z + h + 0.6, z + h + 0.6, soffit, -1)
    ring(inner, wall, z + eave, z + back, tile, 1)


def colonnade(s, axes, nx, ny, h, d, shaft, z=0.0, trim='marble'):
    x0, x1, y0, y1 = axes
    for i in range(nx + 1):
        for y in (y0, y1):
            H.column(s, x0 + (x1 - x0) * i / nx, y, h, d, shaft, trim, z)
    for j in range(1, ny):
        for x in (x0, x1):
            H.column(s, x, y0 + (y1 - y0) * j / ny, h, d, shaft, trim, z)


# ---------------------------------------------------------------- openings
D_AULA = [(AX - 2.6, AX + 2.6, 0, 9.0), (AX - 11.6, AX - 9.2, 0, 5.0), (AX + 9.2, AX + 11.6, 0, 5.0)]
W_AULA = [(AX + k - 1.7, AX + k + 1.7, 16.0, 24.0, True) for k in (-9.0, 0.0, 9.0)]
D_APSE = [(AX - 9.7, AX - 7.3, 0, 4.6), (AX + 7.3, AX + 9.7, 0, 4.6)]
D_BA, D_AL = (22.8, 25.2, 0, 4.6), (22.8, 25.2, 0, 4.6)
NICHE_Y, NICHE = (17.5, 30.0, 42.5), (3.2, 1.3, 7.6)                    # middle, width, sill, crown of the niches of the audience hall
D_BAS, D_LAR = (-87.35, -84.15, 0, 5.6), (-30.6, -27.4, 0, 5.4)
D_LS, D_SP = (-39.6, -37.6, 0, 3.6), (-38.6, -36.4, 0, 3.8)
D_BP = (-79.3, -77.0, 0, 4.2)
D_OCT = (PCY - 1.6, PCY + 1.6, 0, 5.2, True)
D_LINK, D_OEC = (1.5, 4.5, 0, 5.0, True), (-18.5, -6.0, 0, 6.6)
D_NW, D_NE = (-80.6, -78.2, 0, 4.2), (-37.8, -35.4, 0, 4.2)
CEN_OPEN = (AX - 12.0, AX + 12.0, 0, 13.2)
CEN_WIN = [(y - 1.6, y + 1.6, 1.0, 8.4, True) for y in (-46.6, -41.8, -32.4, -28.0)]
D_CEN = (-38.4, -35.8, 0, 4.8)
D_12, D_1A, D_23, D_2A = (4.2, 6.2, 0, 3.8), (-1.2, 1.0, 0, 4.2), (4.2, 6.2, 0, 3.8), (8.0, 22.0, 0, 6.0)
D_3G, W_3G, D_34, D_4G, D_4B = (33.0, 35.4, 0, 4.4), [(28.4, 30.6, 1.0, 4.2), (37.8, 40.0, 1.0, 4.2)], (-1.2, 1.2, 0, 3.8), (51.0, 53.4, 0, 4.4), (56.2, 58.6, 0, 4.2)
D_ST, D_STL = (-25.6, -23.0, 0, 4.2), (-25.4, -22.6, LOW, LOW + 4.2)
D_BEL = (41.4, 44.6, 0, 5.0)
D_GAL = (41.2, 44.8, LOW, LOW + 5.4, True)
D_HL = (41.0, 45.0, LOW, LOW + 5.6, True)
D_OL = [(-1.1, 1.1, LOW, LOW + 3.8)]
D_NL = [(y - 1.4, y + 1.4, LOW, LOW + 5.0, True) for y in (-17.4, -14.0, -10.6)]
D_C1, D_C2 = (-26.4, -24.2, LOW, LOW + 3.8), (-36.4, -34.2, LOW, LOW + 3.8)


# ---------------------------------------------------------------- the terrace and its outer walls
def on_front(r, a):
    """A point of the curved front: `a` measured from its middle, towards +X."""
    return FC[0] + r * math.sin(a), FC[1] + r * math.cos(a)


def cell_wall(x):
    """y of the outer face of the curved front at x."""
    return FC[1] + math.sqrt(FR * FR - (x - CX) ** 2)


def outer_walls(s):
    """The arcaded faces of the terrace. Each tier stands 3 cm prouder than the one below and laps it, so no ledge shows."""
    zs = [DEPTH + (-1.0 - DEPTH) * k / 3 for k in range(4)]
    n, a, b = 17, -HX, F0
    p = (b - a) / n
    door = next(k for k in range(n) if a + k * p < (SX0 + SX1) / 2 < a + (k + 1) * p)
    runs = [('S', a + k * p, p) for k in range(n) if k != door]
    m = 5
    runs += [('S', F1 + (HX - F1) * k / m, (HX - F1) / m) for k in range(m)]
    for f, x, w in runs + [('W', -HY + 114.0 * k / 16, 114.0 / 16) for k in range(16)] + [('E', -HY + 114.0 * k / 16, 114.0 / 16) for k in range(16)]:
        tiers = zs if f == 'S' else [z for z in zs if z > -25] if f == 'W' else zs[2:]
        for i in range(len(tiers) - 1):
            zb, zt, g, t = tiers[i] - (0.1 if i else 0.0), tiers[i + 1], 0.03 * i, 0.1 * i
            notch = [(x + 1.2, x + w - 1.2, tiers[i] + 6.5, True)]
            if f == 'S':
                C.wall(s, x, x + w + 0.02, zb, zt, notch, -HY - 0.4 - g, -HY + 1.2 - t, brick, brick)
            elif f == 'W':
                C.wall(s, x, x + w + 0.02, zb, zt, notch, -HX - 0.4 - g, -HX + 1.2 - t, brick, brick, axis='y')
            else:
                C.wall(s, x, x + w + 0.02, zb, zt, notch, HX - 1.2 + t, HX + 0.4 + g, brick, brick, axis='y')
    # behind the arches; the bay with the way down to the Paedagogium has a doorway
    x0, x1 = a + door * p, a + (door + 1) * p
    for q0, q1 in ((-HX, x0), (x1, F0), (F1, HX)):
        s.add([(q0, -HY + 0.6, DEPTH), (q1, -HY + 0.6, DEPTH), (q1, -HY + 0.6, 0.0), (q0, -HY + 0.6, 0.0)], (0, -1, 0), 'tufa')
    for x, k in ((-HX, -1), (HX, 1)):
        s.add([(x - 0.6 * k, -HY, -25.0), (x - 0.6 * k, HY, -25.0), (x - 0.6 * k, HY, 0.0), (x - 0.6 * k, -HY, 0.0)], (k, 0, 0), 'tufa')
    W(s, 'x', -HY - 0.45, -HY + 1.2, x0, x1 + 0.02, DEPTH, -0.95, [(SX0, SX1, LOW - 8.0, LOW - 4.6)], brick, white)
    # a band and a parapet along the top
    for q0, q1 in ((-HX, F0), (F1, HX)):
        H.box(s, q0 - 0.55, q1 + (0.55 if q1 == HX else 0.0), -HY - 0.55, -HY + 0.15, -1.05, -0.25, trav, 'fktblr')
        H.box(s, q0 - 0.4, q1 + (0.4 if q1 == HX else 0.0), -HY - 0.4, -HY, -0.3, 1.0, 'marble', 'fktlr')
    for x, k in ((-HX, -1), (HX, 1)):
        a, b = sorted((x - 0.15 * k, x + 0.55 * k))
        H.box(s, a, b, -HY - 0.5, HY - 0.3, -1.05, -0.02, trav, 'fktblr')
    H.box(s, -HX - 0.4, HX + 0.4, HY - 1.0, HY - 0.3, -2.0, -0.04, trav, 'fklr')


def curved_front(s):
    """The hollow front over the Circus: two blind tiers, the gallery of the lower level, and an open colonnade on the upper level."""
    A = [-FA + 2 * FA * i / FN for i in range(FN + 1)]
    for a, b in zip(A, A[1:]):
        O, I = (on_front(FR, a), on_front(FR, b)), (on_front(FR + FT, a), on_front(FR + FT, b))
        l = math.dist(*O) / 2
        d = ((O[1][0] - O[0][0]) / (2 * l), (O[1][1] - O[0][1]) / (2 * l))
        M, N = ((O[0][0] + O[1][0]) / 2, (O[0][1] + O[1][1]) / 2), ((I[0][0] + I[1][0]) / 2, (I[0][1] + I[1][1]) / 2)
        P = lambda u, z, M=M, d=d: (M[0] + d[0] * u, M[1] + d[1] * u, z)
        Q = lambda u, z, N=N, d=d: (N[0] + d[0] * u, N[1] + d[1] * u, z)
        out = (M[0] - N[0], M[1] - N[1], 0)
        for z0, z1 in ((DEPTH, -23.4), (-23.4, LOW - 0.6)):
            h = [(-1.7, 1.7, z0 + 0.8, z1 - 2.2, True)]
            H.pane(s, P, out, -l, l, z0, z1, h, brick)
            H.lining(s, P, Q, (d[0], d[1], 0), h[0], brick)
            s.add([Q(-1.8, z0), Q(1.8, z0), Q(1.8, z1), Q(-1.8, z1)], out, 'tufa')
        H.skew_wall(s, *O, *I, LOW - 0.6, -0.4, [(-1.6, 1.6, LOW + 1.0, -2.6, True)], brick, white)
        for z0, z1, r in ((-24.0, -23.2, 0.3), (LOW - 0.9, LOW - 0.3, 0.3), (-0.6, 0.02, 0.35)):     # bands
            B = on_front(FR - r, a), on_front(FR - r, b)
            s.add([(*B[0], z0), (*B[1], z0), (*B[1], z1), (*B[0], z1)], out, trav)
            for z, k in ((z0, -1), (z1, 1)):
                s.add([(*B[0], z), (*B[1], z), (*O[1], z), (*O[0], z)], (0, 0, k), trav)
        # the upper level: parapet, architrave and roof
        o, i = (on_front(FR + 0.2, a), on_front(FR + 0.2, b)), (on_front(FR + 0.5, a), on_front(FR + 0.5, b))
        s.add([(*o[0], 0.0), (*o[1], 0.0), (*o[1], 0.95), (*o[0], 0.95)], out, 'marble')
        s.add([(*i[0], 0.0), (*i[1], 0.0), (*i[1], 0.95), (*i[0], 0.95)], (-out[0], -out[1], 0), 'marble')
        s.add([(*o[0], 0.95), (*o[1], 0.95), (*i[1], 0.95), (*i[0], 0.95)], (0, 0, 1), 'marble')
        for r0, r1 in ((FR + 0.1, FR + 1.0), (GAL - 0.9, GAL)):
            c, e = (on_front(r0, a), on_front(r0, b)), (on_front(r1, a), on_front(r1, b))
            s.add([(*c[0], 5.4), (*c[1], 5.4), (*c[1], 6.2), (*c[0], 6.2)], out, 'marble')
            s.add([(*e[0], 5.4), (*e[1], 5.4), (*e[1], 6.2), (*e[0], 6.2)], (-out[0], -out[1], 0), 'marble')
            s.add([(*c[0], 5.4), (*c[1], 5.4), (*e[1], 5.4), (*e[0], 5.4)], (0, 0, -1), 'marble')
        lo, mid, hi = (on_front(FR - 0.3, a), on_front(FR - 0.3, b)), (on_front((FR + GAL) / 2 + 0.3, a), on_front((FR + GAL) / 2 + 0.3, b)), (on_front(GAL + 0.4, a), on_front(GAL + 0.4, b))
        s.add([(*lo[0], 6.2), (*lo[1], 6.2), (*mid[1], 7.3), (*mid[0], 7.3)], (out[0], out[1], 4), 'tile')
        s.add([(*hi[0], 6.2), (*hi[1], 6.2), (*mid[1], 7.3), (*mid[0], 7.3)], (-out[0], -out[1], 4), 'tile')
        s.add([(*lo[0], 6.18), (*lo[1], 6.18), (*hi[1], 6.18), (*hi[0], 6.18)], (0, 0, -1), 'timber')
        # the gallery behind the arches of the lower level
        g = on_front(GAL, a), on_front(GAL, b)
        L = math.dist(*g) / 2
        s.add([(*I[0], LOW), (*I[1], LOW), (*g[1], LOW), (*g[0], LOW)], (0, 0, 1), 'travertine_paving')
        s.add([(*I[0], -1.0), (*I[1], -1.0), (*g[1], -1.0), (*g[0], -1.0)], (0, 0, -1), white)
        s.add([(*O[0], 0.0), (*O[1], 0.0), (*g[1], 0.0), (*g[0], 0.0)], (0, 0, 1), 'travertine_paving')
        s.add([(*g[0], 0.0), (*g[1], 0.0), (g[1][0], -41.0, 0.0), (g[0][0], -41.0, 0.0)], (0, 0, 1), 'travertine_paving')
        mx = (g[0][0] + g[1][0]) / 2
        if abs(mx - CX) > 1:
            s.add([(*g[0], LOW), (*g[1], LOW), (*g[1], -1.0), (*g[0], -1.0)], out, white)
    # the back wall of the gallery at its middle, with the way in from the court
    k0, k1 = on_front(GAL, A[FN // 2]), on_front(GAL, A[FN // 2 + 1])
    R.passage(s, D_GAL[0], D_GAL[1], FC[1] + GAL - 0.06, SUNK[2], LOW, D_GAL[3], 'y', 'marble')
    H.pane(s, lambda u, z: (u, FC[1] + math.sqrt(GAL ** 2 - (u - CX) ** 2), z), (0, -1, 0), k0[0], D_GAL[0], LOW, -1.0, [], white)
    H.pane(s, lambda u, z: (u, FC[1] + math.sqrt(GAL ** 2 - (u - CX) ** 2), z), (0, -1, 0), D_GAL[0], D_GAL[1], LOW, -1.0, [D_GAL], white)
    H.pane(s, lambda u, z: (u, FC[1] + math.sqrt(GAL ** 2 - (u - CX) ** 2), z), (0, -1, 0), D_GAL[1], k1[0], LOW, -1.0, [], white)
    for a, k in ((-FA, 1), (FA, -1)):                  # the ends
        p, q, r = on_front(FR + FT, a), on_front(GAL, a), on_front(FR, a)
        s.add([(*p, LOW), (*q, LOW), (*q, -1.0), (*p, -1.0)], (k, 0, 0), white)
        lo, mid, hi = on_front(FR - 0.3, a), on_front((FR + GAL) / 2 + 0.3, a), on_front(GAL + 0.4, a)
        s.add([(*lo, 6.18), (*hi, 6.18), (*mid, 7.3)], (-k, 0, 0), 'marble')
    for a in A:
        for r in (FR + 0.55, GAL - 0.45):
            H.column(s, *on_front(r, a), 5.4, 0.55, cipo)


def ground_floor(s):
    """The upper terrace with the openings to the level below, and the open terraces beside the curved front."""
    holes = [(-36.0, -17.5, 12.0, 15.0), HOLE, (12.0, 23.0, -34.0, -26.0)]
    deck(s, -HX, HX, -41.0, HY - 0.3, 0.0, trav, holes)
    for x0, x1 in ((-HX, F0), (F1, HX)):
        H.flat(s, x0, x1, -HY, -41.0, 0.0, trav)


# ---------------------------------------------------------------- the state rooms (Domus Flavia)
def niche(s, f, u, w, sill, crown, wall, dome, deep=0.9):
    """A round-headed niche in a wall: back, sides, sill and arch."""
    P, Q = f.at(0.0), f.at(-deep)
    h = (u - w / 2, u + w / 2, sill, crown, True)
    along = (1, 0, 0) if f.axis == 'x' else (0, 1, 0)
    H.lining(s, P, Q, along, h, dome)
    s.add([Q(a, z) for a, z in [(h[0], sill), (h[1], sill)] + H.arc(h[0], h[1], crown)[::-1]], f.n, wall)


def flavia(s):
    N = FRONT
    x0, x1 = -HX, -16.0
    # front range: basilica
    storeys(s, 'x', *N, x0, -75.0, [(0.0, 8.0, [D_BAS]), (8.0, H_BAS, [(c - 1.2, c + 1.2, 10.0, 14.0, True) for c in (-92.0, -85.75, -79.5)])], white, brick, skin0=(-96.5, -75.0))
    W(s, 'y', x0, -96.5, YB, N[1], 0.0, H_BAS, [(c - 1.0, c + 1.0, 10.0, 14.0, True) for c in (21.0, 27.0, 33.0, 39.0, 45.0)], brick, white, skin1=(17.0, N[0]))
    # audience hall
    storeys(s, 'x', *N, -75.0, -40.5, [(0.0, 13.0, D_AULA), (13.0, H_AULA, W_AULA)], white, brick, trim='marble', skin0=(-73.0, -42.5), ends='ab')
    for c0, c1, look, door, low in ((-75.0, -73.0, 1, D_BA, H_BAS), (-42.5, -40.5, -1, D_AL, H_LAR)):
        fin, fout = R.Face('y', c1 if look > 0 else c0, look), R.Face('y', c0 if look > 0 else c1, -look)
        nn = [(y - NICHE[0] / 2, y + NICHE[0] / 2, NICHE[1], NICHE[2], True) for y in NICHE_Y]
        win = [(y - 1.5, y + 1.5, 18.6, 25.0, True) for y in NICHE_Y]
        H.pane(s, fin.at(), fin.n, AULA[2], AULA[3], 0.0, 17.5, [door] + nn, white)
        H.pane(s, fin.at(), fin.n, AULA[2], AULA[3], 17.5, H_AULA, win, white)
        H.pane(s, fout.at(), fout.n, YB, N[1], 0.0, 17.5, [door], white)
        H.pane(s, fout.at(), fout.n, YB, N[1], 17.5, H_AULA, win, brick)
        for h in [door] + win:
            H.lining(s, fout.at(), fin.at(), (0, 1, 0), h, 'marble')
        for y in NICHE_Y:
            niche(s, fin, y, *NICHE, 'marble_giallo', 'stucco_white')
    # its back wall, 4 m thick, with the apse between two doors
    fin, fout = R.Face('x', AULA[2], 1), R.Face('x', YB, -1)
    H.pane(s, fin.at(), fin.n, AULA[0], AULA[1], 0.0, H_AULA, D_APSE + [(AX - 4.5, AX + 4.5, 0, 12.5, True)], white)
    H.pane(s, fout.at(), fout.n, -75.0, -40.5, 0.0, H_AULA, D_APSE, white)
    for h in D_APSE:
        H.lining(s, fout.at(), fin.at(), (1, 0, 0), h, 'marble')
    R.conch(s, AX, AULA[2], -1, 4.5, 3.2, 8.0, 'marble', white)
    gable(s, -75.0, -40.5, YB, N[1], H_AULA + 0.7, 5.5)
    gable(s, x0, -75.0, YB, N[1], H_BAS + 0.7, 4.0, 0.6)
    # basilica: the back wall with its apse
    fin = R.Face('x', BASILICA[2], 1)
    H.pane(s, fin.at(), fin.n, BASILICA[0], BASILICA[1], 0.0, H_BAS, [(-91.75, -79.75, 0, 13.0, True), D_BP], white)
    H.pane(s, lambda u, z: (u, YB, z), (0, -1, 0), x0, -75.0, 0.0, H_BAS, [D_BP], white)
    H.lining(s, lambda u, z: (u, YB, z), lambda u, z: (u, BASILICA[2], z), (1, 0, 0), D_BP, 'marble')
    R.conch(s, -85.75, BASILICA[2], -1, 6.0, 5.2, 7.0, 'marble', white)
    # the room called the lararium, and the hall with the stair behind it
    W(s, 'x', *N, -40.5, x1, 0.0, H_LAR, [D_LAR, (-37.0, -35.0, 6.0, 9.6, True), (-23.0, -21.0, 6.0, 9.6, True)], white, brick, skin0=(-40.5, -17.5))
    W(s, 'y', -17.5, x1, YB, N[1], 0.0, H_LAR, [(c - 0.9, c + 0.9, 6.0, 9.4, True) for c in (28.0, 35.0, 42.0)], white, brick, skin0=(YB, N[0]))
    W(s, 'x', 20.5, 22.0, -40.5, -17.5, 0.0, H_LAR, [D_LS], white, white)
    W(s, 'x', YB, 8.5, -40.5, x1, 0.0, H_LAR, [D_SP], white, white, skin1=(-40.5, -17.5))
    hip(s, -40.5, x1, YB, N[1], H_LAR + 0.5, 2.8)
    # the portico along the front: sixteen columns of Carystian marble
    for i in range(16):
        H.column(s, -96.3 + 5.27 * i, 54.9, 10.0, 1.1, cipo)
    H.box(s, -97.6, x1 - 0.2, 54.2, 55.6, 10.0, 11.3, 'marble', 'fkblr')
    H.box(s, -98.2, x1 + 0.3, 53.9, 55.95, 11.25, 11.6, 'marble', 'ftblr')
    s.add([(-98.2, 55.95, 11.6), (x1 + 0.3, 55.95, 11.6), (x1 + 0.3, N[1], 13.0), (-98.2, N[1], 13.0)], (0, 0.2, 1), 'tile')
    s.add([(-98.0, 54.2, 11.2), (x1, 54.2, 11.2), (x1, N[1], 11.2), (-98.0, N[1], 11.2)], (0, 0, -1), 'timber')
    for x, k in ((-98.2, -1), (x1 + 0.3, 1)):
        s.add([(x, N[1], 11.2), (x, 55.95, 11.2), (x, 55.95, 11.6), (x, N[1], 13.0)], (k, 0, 0), 'marble')
    peristyle(s)
    dining(s)


def peristyle(s):
    X0, X1, Y0, Y1 = PERI
    z = 10.0
    W(s, 'y', X0 - 1.2, X0, Y0, Y1, 0.0, z, [D_OCT, (-20.4, -18.2, 0, 4.2), (1.7, 3.9, 0, 4.2)], white, white, trim='marble')
    W(s, 'y', X1, X1 + 1.2, Y0, Y1, 0.0, z, [D_OEC, D_LINK], white, white, trim='marble', skin1=(-23.5, 5.5))
    colonnade(s, PCOL, 10, 6, 7.4, 0.85, giallo)
    portico(s, PERI, PCOL, 7.4, 8.6, 9.8)
    # west side: an octagonal hall between two rooms of curved plan, under one flat roof
    W(s, 'y', -HX, -96.5, -HY, YB, 0.0, z, [(PCY - 1.3, PCY + 1.3, 2.6, 6.2, True)] + [(c - 1.0, c + 1.0, 3.0, 6.0, True) for c in (-50.0, -40.2, -30.4)], brick, white, top=trav)
    ox, oy = OCT
    p = R.ngon(ox, oy, 5.3)
    R.ring_room(s, p, 0.0, 7.0, white, {0: [(-1.6, 1.6, 0, 5.2, True)], 2: [(-1.0, 1.0, 0, 3.8)], 6: [(-1.0, 1.0, 0, 3.8)], 4: [(-1.3, 1.3, 2.6, 6.2, True)],
                                         1: [(-1.5, 1.5, 0, 5.0, True)], 3: [(-1.5, 1.5, 0, 5.0, True)], 5: [(-1.5, 1.5, 0, 5.0, True)], 7: [(-1.5, 1.5, 0, 5.0, True)]})
    R.vault_to(s, p, 7.0, 9.7, white)
    for a in (45, 135, 225, 315):                      # apses in the four diagonal sides
        t = H.Turned(s, ox, oy, a - 90)
        R.conch(t, 0.0, 5.3, 1, 1.5, 1.3, 3.5, 'marble', white, 6, rings=3)
    R.passage(s, ox + 5.3, X0 - 1.2, oy - 1.6, oy + 1.6, 0.0, 5.2, 'x', 'marble')
    s.add([(-96.5, oy - 1.3, 2.6), (ox - 5.3, oy - 1.3, 2.6), (ox - 5.3, oy + 1.3, 2.6), (-96.5, oy + 1.3, 2.6)], (0, 0, 1), 'marble')
    R.passage(s, -96.5, ox - 5.3, oy - 1.3, oy + 1.3, 2.58, 6.2, 'x', 'marble')
    for k, dy in ((1, 2.8), (-1, -19.3)):
        o = R.oval(ox, dy, 6.4, 3.9, 16)
        yj = max(v[1] for v in o) if k < 0 else min(v[1] for v in o)
        side = next(i for i in range(16) if abs((o[i][1] + o[(i + 1) % 16][1]) / 2 - yj) < 1e-6)
        east = next(i for i in range(16) if abs((o[i][0] + o[(i + 1) % 16][0]) / 2 - max(v[0] for v in o)) < 1e-6)
        R.ring_room(s, o, 0.0, 6.0, white, {side: [(-1.0, 1.0, 0, 3.8)], east: [(-0.7, 0.7, 0, 3.6)]})
        R.vault_to(s, o, 6.0, 8.6, white)
        ya, yb = sorted((yj, oy + k * 5.3))
        R.passage(s, ox - 1.0, ox + 1.0, ya, yb, 0.0, 3.8, 'y', 'marble')
        R.passage(s, max(v[0] for v in o), X0 - 1.2, dy - 0.7, dy + 0.7, 0.0, 3.6, 'x', 'marble')
    deck(s, -96.5, X0 - 1.2, Y0, Y1, z - 0.3, 'cocciopesto')
    deck(s, -96.5, X0 - 1.2, Y0, Y1, z - 0.33, white, up=-1)
    # east side: a hall open to the walk, and the vaulted way to the private wing
    W(s, 'y', -17.5, -14.0, -HY, YB, 0.0, z, [(1.5, 4.5, 0, 5.0, True)], white, brick, top=trav, trim='marble', skin0=(-55.5, 5.5))
    W(s, 'x', -1.0, 0.5, -32.8, -17.5, 0.0, z, [], white, white)
    W(s, 'x', 5.5, YB, -32.8, -17.5, 0.0, z, [], white, white)
    H.barrel(s, -32.8, -17.5, 3.0, 2.5, 5.4, white, True)
    for x, k in ((-32.8, 1), (-17.5, -1)):
        s.add([(x + 0.01 * k, 3.0 - 2.5 * math.cos(math.pi * i / 8), 5.4 + 2.5 * math.sin(math.pi * i / 8)) for i in range(9)], (k, 0, 0), white)
    H.flat(s, -32.8, -17.5, OECUS[2], -1.0, 9.0, white, -1)
    deck(s, X1 + 1.2, -14.0, Y0, Y1, z - 0.3, 'cocciopesto')
    # the wall between this court and the dining hall with its two fountain courts
    for a, b, d in ((-HX, -74.0, D_NW), (-42.0, -14.0, D_NE)):
        W(s, 'x', -25.0, -23.5, a, b, 0.0, z, [d], white, white, top=trav, trim='marble')


def dining(s):
    x0, x1, y0, y1 = CENATIO
    top = H_CEN
    storeys(s, 'x', y1, y1 + 1.5, x0 - 1.5, x1 + 1.5, [(0.0, 14.0, [CEN_OPEN]), (14.0, top, [(AX + k - 1.5, AX + k + 1.5, 15.6, 20.6, True) for k in (-8.0, 0.0, 8.0)])], white, white, trim='marble', ends='ab', skin0=(x0, x1))
    for c0, c1, a, b in ((x0 - 1.5, x0, brick, white), (x1, x1 + 1.5, white, brick)):
        storeys(s, 'y', c0, c1, -HY + 0.6, y1, [(0.0, 12.0, CEN_WIN + [D_CEN]), (12.0, top, [(q[0], q[1], 14.2, 19.6, True) for q in CEN_WIN])], a, b, trim='marble', **{'skin1' if c1 == x0 else 'skin0': (y0, y1)})
    f = R.Face('x', y0, 1)
    H.pane(s, f.at(), f.n, x0, x1, 0.0, top, [(AX - 7.0, AX + 7.0, 0, 15.0, True)], white)
    R.conch(s, AX, y0, -1, 7.0, 4.6, 8.0, 'marble', white, 10)
    s.add([(x0 - 1.5, -HY + 0.6, 0.0), (x1 + 1.5, -HY + 0.6, 0.0), (x1 + 1.5, -HY + 0.6, top), (x0 - 1.5, -HY + 0.6, top)], (0, -1, 0), brick)
    gable(s, x0 - 1.5, x1 + 1.5, -HY + 0.6, y1 + 1.5, top + 0.7, 5.0)
    # the two courts of the fountains: their outer walls and the walk along the hall
    for a, b in ((-HX, x0 - 1.5), (x1 + 1.5, -14.0)):
        W(s, 'x', -HY + 0.4, -55.5, a, b, 0.0, 9.0, [((a + b) / 2 + k - 1.4, (a + b) / 2 + k + 1.4, 1.1, 5.6, True) for k in (-6.6, 0.0, 6.6)], brick, white, top=trav, trim='marble')


# ---------------------------------------------------------------- the private wing (Domus Augustana)
def augustana(s):
    # upper level: the court with the great pool and the open garden court, closed ranges round them
    block(s, -14.0, -6.0, 8.0, 54.0, 14.0, brick, 'frl')
    block(s, 36.0, 54.0, 8.0, 54.0, 14.0, brick, 'frl')
    block(s, 90.0, 98.0, 8.0, 54.0, 14.0, brick, 'frl')
    for a, b, g in ((-6.0, 36.0, 15.0), (54.0, 90.0, 72.0)):          # the front ranges, each with a gateway
        y0 = 46.0 if a < 0 else 48.0
        block(s, a, g - 2.0, y0, 54.0, 14.0, brick, 'fk')
        block(s, g + 2.0, b, y0, 54.0, 14.0, brick, 'fk')
        H.box(s, g - 2.0, g + 2.0, y0 + 0.4, 53.6, 6.0, 15.0, brick, 'fkbt')
        H.box(s, g - 2.6, g + 2.6, 53.9, 54.5, 6.0, 7.0, 'marble', 'ftblr')
        for x in (g - 2.6, g + 2.0):
            H.box(s, x, x + 0.6, 53.9, 54.4, 0.0, 6.02, 'marble', 'ftlr')
    colonnade(s, ACOL, 9, 8, 5.8, 0.75, cipo)
    portico(s, COURT_A, ACOL, 5.8, 6.8, 7.9)
    colonnade(s, (58.2, 85.8, 12.2, 43.8), 7, 8, 5.8, 0.75, giallo)
    portico(s, COURT_B, (58.2, 85.8, 12.2, 43.8), 5.8, 6.8, 7.9)
    # the suite between the courts and the sunken court
    h = 9.0
    W(s, 'x', 6.5, 8.0, -14.0, 62.5, 0.0, h, [D_1A, D_2A, D_4B], white, white, trim='marble', skin0=(-12.5, 61.0), ends='b')
    W(s, 'x', -7.0, -5.5, -14.0, 62.5, 0.0, h, [D_3G, D_4G] + W_3G, white, white, trim='marble', skin1=(-12.5, 61.0))
    W(s, 'y', -14.0, -12.5, -7.0, 8.0, 0.0, h, [(1.5, 4.5, 0, 5.0, True)], brick, white, trim='marble', skin1=(-5.5, 6.5))
    W(s, 'y', 61.0, 62.5, -7.0, 8.0, 0.0, h, [], white, brick, skin0=(-5.5, 6.5))
    for c, d in ((3.5, D_12), (25.0, D_23), (42.0, D_34)):
        W(s, 'y', c, c + 1.5, -5.5, 6.5, 0.0, h - 0.6, [d], white, white, trim='marble')
    for r in (R1, R3, R4):
        H.flat(s, *r, 7.6, white, -1)
    hip(s, -14.0, 62.5, -7.0, 8.0, h + 0.5, 2.4)
    # the round-backed hall: the curve stands inside the square room
    A = [math.pi + math.pi * i / 12 for i in range(13)]
    P = [(15.0 + 9.0 * math.cos(a), 4.0 + 9.0 * math.sin(a)) for a in A]
    for p, q in zip(P, P[1:]):
        s.add([(*p, 0.0), (*q, 0.0), (*q, 7.6), (*p, 7.6)], (15.0 - (p[0] + q[0]) / 2, 4.0 - (p[1] + q[1]) / 2, 0), 'marble')
    for x0, x1, k in ((5.0, 6.0, 1), (24.0, 25.0, -1)):
        s.add([(x0, 4.0, 0.0), (x1, 4.0, 0.0), (x1, 4.0, 7.6), (x0, 4.0, 7.6)], (0, 1, 0), 'marble')
    H.flat(s, *R2, 7.6, white, -1)
    # closed ranges beside the sunken court
    block(s, -14.0, 8.5, -41.0, -7.02, 9.0, brick, 'k', 2.4)
    block(s, 62.5, 98.0, -41.0, 7.98, 9.0, brick, 'fkr', 2.6)
    block(s, 8.5, 23.5, -19.5, -7.02, 9.0, brick, '', 2.0)
    # stair hall
    x0, x1, y0, y1 = STAIR_W
    W(s, 'y', x0 - 1.5, x0, -41.0, -19.5, 0.0, 9.0, [], brick, white, skin1=(y0, y1))
    W(s, 'x', -41.0, y0, x0 - 1.5, 25.0, 0.0, 9.0, [(15.0, 18.0, 2.0, 6.0, True)], brick, white, skin1=(x0, x1))
    W(s, 'x', y1, -19.5, x0, 23.5, 0.0, 9.0, [], white, brick)
    H.flat(s, x0, x1, y0, y1, 7.8, white, -1)
    hip(s, x0 - 1.5, 25.0, -41.0, -19.5, 9.5, 2.0)
    # the walls of the upper walk round the sunken court
    W(s, 'y', x1, 25.0, -42.5, -7.0, 0.0, 9.0, [D_ST], white, white, trim='marble', skin1=(-41.0, -7.0), ends='a')
    W(s, 'y', 61.0, 62.5, -42.5, -7.0, 0.0, 9.0, [], white, white, skin0=(-41.0, -7.0), ends='a')
    W(s, 'x', -42.5, -41.0, 25.0, 61.0, 0.0, 9.0, [D_BEL] + [(c - 1.3, c + 1.3, 1.0, 5.0, True) for c in (30.0, 36.0, 50.0, 56.0)], white, white, trim='marble')
    portico(s, SUNK, SCOL, 5.4, 6.4, 8.4)
    colonnade(s, SCOL, 7, 6, 5.4, 0.6, giallo)
    x0, x1, y0, y1 = HOLE                               # a marble parapet between the upper columns
    for a, b, c, d in ((x0 - 0.12, x1 + 0.12, y0 - 0.12, y0 + 0.06), (x0 - 0.12, x1 + 0.12, y1 - 0.06, y1 + 0.12), (x0 - 0.12, x0 + 0.06, y0 + 0.06, y1 - 0.06), (x1 - 0.06, x1 + 0.12, y0 + 0.06, y1 - 0.06)):
        H.box(s, a, b, c, d, 0.0, 0.95, 'marble', 'fktlr')


def sunken(s):
    """The court 10 m down, the rooms round it and the stair to it."""
    X0, X1, Y0, Y1 = SUNK
    H.flat(s, *SUNK, LOW, 'travertine_paving')
    F = R.faces(SUNK)
    P = lambda k: F[k][0].at()
    H.pane(s, P('n'), (0, -1, 0), X0, X1, LOW, 0.0, [D_HL] + [(c - 1.1, c + 1.1, LOW, LOW + 3.8) for c in (26.4, 59.6)], white)
    H.pane(s, P('k'), (0, 1, 0), X0, X1, LOW, 0.0, [D_GAL], white)
    H.pane(s, P('l'), (1, 0, 0), Y0, Y1, LOW, 0.0, [D_STL] + D_NL, white)
    H.pane(s, P('r'), (-1, 0, 0), Y0, Y1, LOW, 0.0, [D_C1, D_C2] + D_NL, white)
    # the lower columns carry the floor of the walk above
    colonnade(s, SCOL, 7, 6, 8.2, 0.85, 'granite_red', LOW)
    x0, x1, y0, y1 = SCOL
    e = 0.5
    o, i = (x0 - e, x1 + e, y0 - e, y1 + e), (HOLE[0], HOLE[1], HOLE[2], HOLE[3])
    for q, k in ((o, -1), (i, 1)):
        s.add([(q[0], q[2], -1.8), (q[1], q[2], -1.8), (q[1], q[2], 0.0), (q[0], q[2], 0.0)], (0, k, 0), 'marble')
        s.add([(q[0], q[3], -1.8), (q[1], q[3], -1.8), (q[1], q[3], 0.0), (q[0], q[3], 0.0)], (0, -k, 0), 'marble')
        s.add([(q[0], q[2], -1.8), (q[0], q[3], -1.8), (q[0], q[3], 0.0), (q[0], q[2], 0.0)], (k, 0, 0), 'marble')
        s.add([(q[1], q[2], -1.8), (q[1], q[3], -1.8), (q[1], q[3], 0.0), (q[1], q[2], 0.0)], (-k, 0, 0), 'marble')
    deck(s, *o, -1.8, 'marble', [i], -1)
    deck(s, *SUNK, -1.0, white, [o], -1)
    # the three halls on the north side: a vaulted one between two of eight sides
    cell(s, HALL_L, LOW, -0.9, white, {'k': [D_HL], 'l': [(-1.0, 1.2, LOW, LOW + 3.8)], 'r': [(-1.0, 1.2, LOW, LOW + 3.8)]}, 'x', 3.4)
    R.passage(s, *D_HL[:2], -7.0, -5.5, LOW, LOW + 5.6, 'y', 'marble')
    for (cx, cy), k in zip(OCT_L, (1, -1)):
        p = R.ngon(cx, cy, OCT_A)
        d = 26.4 - 26.0 if k > 0 else 59.6 - 60.0
        doors = {6: [(d - 1.1, d + 1.1, LOW, LOW + 3.8)], (0 if k > 0 else 4): [(-1.1, 1.1, LOW, LOW + 3.8)]}
        for j in (1, 3, 5, 7):
            doors[j] = [(-1.5, 1.5, LOW, LOW + 4.8, True)]
        R.ring_room(s, p, LOW, -5.0, white, doors)
        s.add([(*v, LOW) for v in p], (0, 0, 1), 'cocciopesto')
        R.vault_to(s, p, -5.0, -0.9, white, 0.0, 5)
        for a in (45, 135, 225, 315):
            t = H.Turned(s, cx, cy, a - 90, LOW)
            R.conch(t, 0.0, OCT_A, 1, 1.5, 1.3, 3.3, 'painted_blue', white, 6, rings=3, floor='marble')
        R.passage(s, cx + d - 1.1, cx + d + 1.1, -7.0, cy - OCT_A, LOW, LOW + 3.8, 'y', 'marble')
        a, b = sorted((cx + k * OCT_A, HALL_L[0] if k > 0 else HALL_L[1]))
        R.passage(s, a, b, -1.0, 1.2, LOW, LOW + 3.8, 'x', 'marble')
    # fountain rooms and bedrooms to the sides
    for r, k in ((NYM_L, 'r'), (NYM_R, 'l')):
        cell(s, r, LOW, -1.2, white, {k: D_NL}, 'x', 3.2)
        a, b = (r[1], X0) if k == 'r' else (X1, r[0])
        for d in D_NL:
            H.lining(s, lambda u, z: (a, u, z), lambda u, z: (b, u, z), (0, 1, 0), d, 'marble')
            H.flat(s, a, b, d[0], d[1], LOW + 0.02, 'marble')
    for r, d in ((CUB_1, D_C1), (CUB_2, D_C2)):
        cell(s, r, LOW, -3.4, white, {'l': [d]}, 'x', 2.4)
        R.passage(s, X1, r[0], d[0], d[1], LOW, LOW + 3.8, 'x', 'marble')
    # the stair: two flights side by side, down to a landing and back
    x0, x1, y0, y1 = STAIR_W
    H.pane(s, lambda u, z: (u, y1, z), (0, -1, 0), x0, x1, LOW, 0.0, [], white)
    H.pane(s, lambda u, z: (u, y0, z), (0, 1, 0), x0, x1, LOW, 0.0, [], white)
    H.pane(s, lambda u, z: (x0, u, z), (1, 0, 0), y0, y1, LOW, 0.0, [(-24.8, -22.2, LOW, LOW + 3.4)], white)
    H.pane(s, lambda u, z: (x1, u, z), (-1, 0, 0), y0, y1, LOW, 0.0, [D_STL], white)
    R.passage(s, x1, X0, D_STL[0], D_STL[1], LOW, D_STL[3], 'x', 'marble')
    H.flat(s, x0, x1, y0, y1, LOW, 'travertine_paving')
    deck(s, x0, x1, y0, y1, -0.6, white, [(12.0, 23.0, -34.0, -26.0)], -1)
    n, rise, tread = 25, 0.2, 0.32
    for i in range(n):                                  # down towards -Y on the left, back towards +Y on the right
        z, y = -rise * (i + 1), -26.0 - tread * i
        step_block(s, 12.0, 17.2, y - tread, y, z, rise, 'y', -1)
        z, y = -5.0 - rise * (i + 1), -34.0 + tread * i
        step_block(s, 17.8, 23.0, y, y + tread, z, rise, 'y', 1)
    H.flat(s, 12.0, 23.0, -38.0, -34.0, -5.0, 'travertine_paving')
    H.flat(s, 12.0, 23.0, -38.0, -34.0, -5.4, white, -1)
    H.box(s, 12.0, 23.0, -38.0, -34.0, -5.4, -5.0, trav, 'fkl')
    for x, k in ((12.0, -1), (17.2, 1)):                # sides and undersides of the flights
        s.add([(x, -26.0, 0.0), (x, -34.0, -5.0), (x, -34.0, -5.4), (x, -26.0, -0.6)], (k, 0, 0), trav)
    s.add([(12.0, -26.0, -0.6), (17.2, -26.0, -0.6), (17.2, -34.0, -5.4), (12.0, -34.0, -5.4)], (0, -0.5, -1), white)
    for x, k in ((17.8, -1), (23.0, 1)):
        s.add([(x, -34.0, -5.0), (x, -26.0, LOW), (x, -34.0, LOW)], (k, 0, 0), trav)
    s.add([(17.8, -34.0, LOW), (23.0, -34.0, LOW), (23.0, -34.0, -5.4), (17.8, -34.0, -5.4)], (0, -1, 0), trav)
    well(s, 12.0, 23.0, -34.0, -26.0, -0.6, 0.0, trav)
    H.box(s, 17.2, 17.8, -34.0, -26.0, -5.4, 1.0, trav, 'fktlr')
    H.box(s, 11.85, 12.0, -34.0, -26.0, 0.0, 1.0, 'marble', 'fktlr')
    H.box(s, 11.85, 23.2, -34.15, -34.0, 0.0, 1.0, 'marble', 'fktlr')
    H.box(s, 17.8, 23.0, -26.0, -25.85, 0.0, 1.0, 'marble', 'fktlr')
    H.box(s, 11.85, 12.0, -38.0, -34.0, -5.0, -4.0, 'marble', 'fktlr'); H.box(s, 11.85, 23.0, -38.15, -38.0, -5.0, -4.0, 'marble', 'fktlr')
    s.add([(17.3, -34.0, -5.4), (17.3, -26.0, -5.4), (17.3, -26.0, LOW), (17.3, -34.0, LOW)], (-1, 0, 0), white)
    H.box(s, 23.0, 23.5, -34.0, -26.0, -5.0, 0.0, trav, '')


def step_block(s, a, b, y0, y1, z, rise, axis, way, mat=trav):
    """One step: its tread at z and the riser at its upper end. `way`: the direction one goes down in."""
    if axis == 'y':
        s.add([(a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z)], (0, 0, 1), mat)
        y = y1 if way < 0 else y0
        s.add([(a, y, z), (b, y, z), (b, y, z + rise), (a, y, z + rise)], (0, way, 0), mat)
    else:
        s.add([(y0, a, z), (y1, a, z), (y1, b, z), (y0, b, z)], (0, 0, 1), mat)
        x = y0 if way > 0 else y1
        s.add([(x, a, z), (x, b, z), (x, b, z + rise), (x, a, z + rise)], (way, 0, 0), mat)


# ---------------------------------------------------------------- the service level
DOWN = -8.0                                             # how far the way to the Paedagogium has come down where it leaves the terrace


def service(s):
    grey = 'plaster_cream'
    # stair behind the lararium: one flight of fifty steps
    x0, x1, y0, y1 = -36.0, -17.5, 12.0, 15.0
    xe = x0 + 50 * 0.3
    for i in range(50):
        step_block(s, y0, y1, x0 + 0.3 * i, x0 + 0.3 * (i + 1), -0.2 * (i + 1), 0.2, 'x', 1)
    for y, k in ((y0, 1), (y1, -1)):
        hole = [(COR_A[0], COR_A[1], LOW, LOW + 3.2)] if y == y0 else []
        H.pane(s, lambda u, z, y=y: (u, y, z), (0, k, 0), xe, x1, LOW, 0.0, hole, grey)
        s.add([(x0, y, 0.0), (xe, y, 0.0), (xe, y, LOW - 0.25), (x0, y, -0.25)], (0, k, 0), grey)
    s.add([(x1, y0, LOW), (x1, y1, LOW), (x1, y1, 0.0), (x1, y0, 0.0)], (-1, 0, 0), grey)
    H.flat(s, xe, x1, y0, y1, LOW, 'cocciopesto')
    for a, b in ((y0 - 0.17, y0 - 0.02), (y1 + 0.02, y1 + 0.17)):
        H.box(s, x0 + 0.02, x1, a, b, 0.0, 1.0, trav, 'fktlr')
    # the corridors
    B, dA = COR_B, COR_A
    W_ST = (-24.8, -22.2, LOW, LOW + 3.4)
    cell(s, (dA[0], dA[1], B[3], 12.0), LOW, LOW + 3.6, grey, {'n': [(dA[0], dA[1], LOW, LOW + 3.2)], 'k': [(dA[0], dA[1], LOW, LOW + 2.4)]}, 'y', 0.4)
    n_doors = [(sum(c[:2]) / 2 - 0.7, sum(c[:2]) / 2 + 0.7, LOW, LOW + 2.3) for c in CELLS]
    k_doors = [(sum(c[:2]) / 2 - 0.9, sum(c[:2]) / 2 + 0.9, LOW, LOW + 2.3) for c in (KITCHEN, STORE)]
    cell(s, B, LOW, LOW + 3.6, grey, {'n': n_doors + [(dA[0], dA[1], LOW, LOW + 2.4)], 'k': k_doors + [(SX0, SX1, LOW, LOW + 2.1)], 'r': [(-24.8, -22.2, LOW, LOW + 2.1)]}, 'x', 1.0)
    R.passage(s, B[1], STAIR_W[0], -24.8, -22.2, LOW, LOW + 2.1, 'x', trav)
    H.pane(s, lambda u, z: (STAIR_W[0] + 0.01, u, z), (1, 0, 0), -24.8, -22.2, LOW + 2.1, LOW + 3.4, [], white)
    for c, d in zip(CELLS, n_doors):
        cell(s, c, LOW, LOW + 4.0, grey, {'k': [d]}, 'y', 1.6)
        R.passage(s, d[0], d[1], B[3], c[2], LOW, d[3], 'y', trav)
    for c, d in zip((KITCHEN, STORE), k_doors):
        cell(s, c, LOW, LOW + 4.8, grey, {'n': [d]}, 'y', 2.3)
        R.passage(s, d[0], d[1], c[3], B[2], LOW, d[3], 'y', trav)
    # the way down under the terrace to its south face, then down the hillside under a roof of its own
    a, b = SX0, SX1
    y = B[2]
    H.flat(s, a, b, y - 4.0, y, LOW, 'cocciopesto')
    H.flat(s, a, b, y - 4.0, y, LOW + 3.0, grey, -1)
    s.add([(a, y, LOW + 2.1), (b, y, LOW + 2.1), (b, y, LOW + 3.0), (a, y, LOW + 3.0)], (0, -1, 0), grey)
    n, t = 40, 0.32
    y1 = y - 4.0
    for i in range(n):
        step_block(s, a, b, y1 - t * (i + 1), y1 - t * i, LOW - 0.2 * (i + 1), 0.2, 'y', -1)
    y2, z2 = y1 - n * t, LOW + DOWN
    s.add([(a, y1, LOW + 3.0), (b, y1, LOW + 3.0), (b, y2, z2 + 3.4), (a, y2, z2 + 3.4)], (0, 0, -1), grey)
    H.flat(s, a, b, -HY + 1.15, y2, z2, 'cocciopesto')
    H.flat(s, a, b, -HY + 1.15, y2, z2 + 3.4, grey, -1)
    H.flat(s, a, b, -HY - 0.45, -HY + 1.2, z2 + 0.01, trav)
    for x, k in ((a, 1), (b, -1)):
        s.add([(x, y, LOW), (x, y1, LOW), (x, y1, LOW + 3.0), (x, y, LOW + 3.0)], (k, 0, 0), grey)
        s.add([(x, y1, LOW - 0.25), (x, y2, z2 - 0.25), (x, y2, z2 + 3.4), (x, y1, LOW + 3.0)], (k, 0, 0), grey)
        s.add([(x, y2, z2), (x, -HY + 1.15, z2), (x, -HY + 1.15, z2 + 3.4), (x, y2, z2 + 3.4)], (k, 0, 0), grey)
    ya, yb = -HY - 0.45, PY[4] + 0.0
    n = int(round((z2 - PED) / 0.2))
    t = 0.34
    ys = ya - 1.4
    ye = ys - n * t
    for i in range(n):
        step_block(s, a, b, ys - t * (i + 1), ys - t * i, z2 - 0.2 * (i + 1), 0.2, 'y', -1)
    H.flat(s, a, b, ys, ya + 0.05, z2, 'cocciopesto')
    H.flat(s, a, b, yb, ye, PED, 'cocciopesto')
    line = [(ya + 0.05, z2), (ys, z2), (ye, PED), (yb, PED)]
    a, b = a - 0.02, b + 0.02                           # a hair wider than the way through the wall, so the two do not share an edge
    for (p, zp), (q, zq) in zip(line, line[1:]):
        for x, k in ((a, 1), (b, -1)):                  # walls inside and out, the ceiling, the roof on top
            s.add([(x, p, zp - 0.25), (x, q, zq - 0.25), (x, q, zq + 3.4), (x, p, zp + 3.4)], (k, 0, 0), grey)
            s.add([(x - 0.7 * k, p, zp - 6.0), (x - 0.7 * k, q, zq - 6.0), (x - 0.7 * k, q, zq + 5.4), (x - 0.7 * k, p, zp + 5.4)], (-k, 0, 0), brick)
        s.add([(a, p, zp + 3.4), (b, p, zp + 3.4), (b, q, zq + 3.4), (a, q, zq + 3.4)], (0, 0, -1), grey)
        s.add([(a - 0.9, p, zp + 5.4), (b + 0.9, p, zp + 5.4), (b + 0.9, q, zq + 5.4), (a - 0.9, q, zq + 5.4)], (0, 0, 1), 'tile')
        for x, k in ((a - 0.9, -1), (b + 0.9, 1)):
            s.add([(x, p, zp + 5.1), (x, q, zq + 5.1), (x, q, zq + 5.4), (x, p, zp + 5.4)], (k, 0, 0), 'terracotta')


# ---------------------------------------------------------------- the Paedagogium
P_H, P_TOP = 4.6, 8.6                                   # clear height of the rooms; top of their walls


def paedagogium(s):
    z, (yf, yc, yw, yr, yb) = PED, PY
    xa, xb = PX0 - 1.0, PX1 + 1.0
    plaster = 'plaster_cream'
    # the rooms against the hill, a closed storey over them
    fronts = []
    for i, (a, b) in enumerate(PROOMS):
        m = (a + b) / 2
        w = 2.4 if i == 4 else 0.75
        fronts.append((m - w, m + w, z, z + (4.2 if i == 4 else 2.7), True) if i == 4 else (m - w, m + w, z, z + 2.7))
    W(s, 'x', yw, yr, xa, xb, z, z + P_TOP, fronts, brick, plaster, skin1=(PX0, PX1))
    W(s, 'x', yb, yb + 1.0, xa, xb, z, z + P_TOP, [(SX0, SX1, z, z + 3.0)], plaster, brick, skin0=(PX0, PX1), ends='ab')
    for x0, x1, k in ((xa, PX0, -1), (PX1, xb, 1)):
        W(s, 'y', x0, x1, yf - 1.0, yb + 1.0, z - 12.0, z + P_TOP, [], brick if k < 0 else plaster, plaster if k < 0 else brick)
    for (a, b), (c, d) in zip(PROOMS, PROOMS[1:]):
        for x, k in ((b, -1), (c, 1)):
            s.add([(x, yr, z), (x, yb, z), (x, yb, z + P_H), (x, yr, z + P_H)], (k, 0, 0), plaster)
    H.flat(s, PX0, PX1, yr, yb, z, 'cocciopesto')
    H.flat(s, PX0, PX1, yr, yb, z + P_H, plaster, -1)
    a, b = PROOMS[4]                                    # the round room: a curve inside the straight walls
    Q = [((a + b) / 2 - 4.5 * math.cos(math.pi * i / 10), yr + 0.9 + 4.5 * math.sin(math.pi * i / 10)) for i in range(11)]
    for p, q in zip(Q, Q[1:]):
        s.add([(*p, z), (*q, z), (*q, z + P_H), (*p, z + P_H)], ((a + b) / 2 - (p[0] + q[0]) / 2, yr + 0.9 - (p[1] + q[1]) / 2, 0), 'marble')
    f = R.Face('x', yw, -1, z)
    for i, (a, b) in enumerate(PROOMS):
        window(s, f, (a + b) / 2, 6.0, 7.4, 1.0)
    s.add([(xa - 0.5, yw - 0.6, z + P_TOP), (xb + 0.5, yw - 0.6, z + P_TOP), (xb + 0.5, yb + 1.4, z + P_TOP + 1.9), (xa - 0.5, yb + 1.4, z + P_TOP + 1.9)], (0, -0.2, 1), 'tile')
    s.add([(xa - 0.5, yw - 0.6, z + P_TOP - 0.05), (xb + 0.5, yw - 0.6, z + P_TOP - 0.05), (xb + 0.5, yb + 1.4, z + P_TOP + 1.85), (xa - 0.5, yb + 1.4, z + P_TOP + 1.85)], (0, 0.2, -1), 'timber')
    s.add([(xa - 0.5, yb + 1.4, z + P_TOP - 0.3), (xb + 0.5, yb + 1.4, z + P_TOP - 0.3), (xb + 0.5, yb + 1.4, z + P_TOP + 1.9), (xa - 0.5, yb + 1.4, z + P_TOP + 1.9)], (0, 1, 0), brick)
    for x, k in ((xa - 0.5, -1), (xb + 0.5, 1)):
        s.add([(x, yw - 0.6, z + P_TOP - 0.05), (x, yb + 1.4, z + P_TOP - 0.05), (x, yb + 1.4, z + P_TOP + 1.9)], (k, 0, 0), brick)
    # the walk in front of them on granite columns, and the open court to the edge of its terrace
    H.flat(s, PX0, PX1, yf, yr, z, 'travertine_paving')
    n = 12
    for i in range(n + 1):
        if 0 < i < n:
            H.column(s, PX0 + (PX1 - PX0) * i / n, yc, 3.6, 0.5, 'granite', 'marble', z)
    H.box(s, PX0, PX1, yc - 0.35, yc + 0.35, z + 3.6, z + 4.2, trav, 'fkb')
    s.add([(PX0, yc - 0.7, z + 4.2), (PX1, yc - 0.7, z + 4.2), (PX1, yw, z + 5.3), (PX0, yw, z + 5.3)], (0, -0.2, 1), 'tile')
    s.add([(PX0, yc - 0.7, z + 4.15), (PX1, yc - 0.7, z + 4.15), (PX1, yw, z + 5.2), (PX0, yw, z + 5.2)], (0, 0.2, -1), 'timber')
    s.add([(PX0, yc - 0.7, z + 4.15), (PX1, yc - 0.7, z + 4.15), (PX1, yc - 0.7, z + 4.2), (PX0, yc - 0.7, z + 4.2)], (0, -1, 0), 'terracotta')
    # the front: a low wall over the drop, a gate at its right end and a stair down to the street along the Circus
    g0, g1 = PX1 - 3.4, PX1 - 0.4
    W(s, 'x', yf - 1.0, yf, xa, xb, z - 12.0, z + 3.4, [(g0, g1, z, z + 2.8)] + [(PX0 + 5.4 * i + 2.0, PX0 + 5.4 * i + 4.4, z + 1.1, z + 2.7) for i in range(9)], brick, plaster, top=trav, ends='', skin1=(PX0, PX1))
    H.flat(s, g0, g1, yf - 1.0, yf, z + 0.01, trav)
    y0, y1 = yf - 3.6, yf - 1.0
    H.flat(s, g0, g1 + 0.6, y0, y1, z, 'travertine_paving')
    n, t = 20, 0.36                                     # down to the ground there, 3 m above the street and 5 m from it
    for i in range(n):
        x = g0 - t * i
        zi = z - 0.25 * (i + 1)
        step_block(s, y0, y1, x - t, x, zi, 0.25, 'x', -1)
        s.add([(x - t, y0, zi - 6.0), (x, y0, zi - 6.0), (x, y0, zi), (x - t, y0, zi)], (0, -1, 0), brick)
    s.add([(g0, y0, z - 12.0), (g1 + 0.6, y0, z - 12.0), (g1 + 0.6, y0, z), (g0, y0, z)], (0, -1, 0), brick)
    s.add([(g1 + 0.6, y0, z - 12.0), (g1 + 0.6, y1, z - 12.0), (g1 + 0.6, y1, z), (g1 + 0.6, y0, z)], (1, 0, 0), brick)
    H.box(s, g0, g1 + 0.6, y0, y0 + 0.2, z, z + 1.0, trav, 'fktlr')
    H.box(s, g1 + 0.4, g1 + 0.6, y0 + 0.2, y1, z, z + 1.0, trav, 'fktlr')
    H.box(s, PX0 - 1.3, PX1 + 1.3, yf - 1.12, yf - 0.9, z - 0.9, z - 0.3, trav, 'fktb')


def build_L0(s):
    outer_walls(s)
    ground_floor(s)
    curved_front(s)
    flavia(s)
    augustana(s)
    sunken(s)
    service(s)
    paedagogium(s)
    gardens(s)


def gardens(s):
    """Pools and beds that are seen from above: they belong to the outside."""
    # the garden court: a pool with an octagonal island of low walls, a maze of channels
    H.plunge(s, AX - 13.0, AX + 13.0, PCY - 7.2, PCY + 7.2, 'fklr', rim=0.7)
    for r, h, w, turn in ((6.0, 0.8, 0.55, 0), (4.5, 0.8, 0.5, 4), (3.0, 0.8, 0.5, 0)):
        o, i = R.ngon(AX, PCY, r), R.ngon(AX, PCY, r - w)
        for k in range(8):                              # each ring is open on one side, turn about, so the water finds its way in
            if k == turn:
                continue
            a, b, c, d = o[k], o[(k + 1) % 8], i[(k + 1) % 8], i[k]
            m = ((a[0] + b[0]) / 2 - AX, (a[1] + b[1]) / 2 - PCY, 0)
            s.add([(*a, 0.3), (*b, 0.3), (*b, h), (*a, h)], m, 'marble')
            s.add([(*d, 0.3), (*c, 0.3), (*c, h), (*d, h)], (-m[0], -m[1], 0), 'marble')
            s.add([(*a, h), (*b, h), (*c, h), (*d, h)], (0, 0, 1), giallo)
            for p, q, e in ((a, d, 1), (b, c, -1)):
                s.add([(*p, 0.3), (*q, 0.3), (*q, h), (*p, h)], (e * (a[0] - b[0]), e * (a[1] - b[1]), 0), 'marble')
    R.prism(s, R.ngon(AX, PCY, 1.3), 0.3, 1.3, 'marble', giallo)
    # the great pool of the second court, its edge broken by round bays, with a shrine on an island and a bridge of arches to it
    x0, x1, y0, y1 = 3.0, 27.0, 17.0, 37.0
    H.plunge(s, x0, x1, y0, y1, 'fklr', rim=0.7)
    cx, cy = 15.0, 28.0
    H.box(s, cx - 4.6, cx + 4.6, cy - 5.2, cy + 5.2, 0.3, 1.2, 'marble', 'fktlr')
    for i in range(3):
        H.box(s, cx - 1.6, cx + 1.6, cy - 5.2 - 0.36 * (3 - i), cy - 5.2 - 0.36 * (2 - i), 0.3, 0.3 * (i + 1) + 0.02, 'marble', 'fktlr')
    H.box(s, cx - 3.0, cx + 3.0, cy - 2.4, cy + 4.2, 1.2, 2.1, 'marble', 'fktlr')
    for i in range(3):
        H.box(s, cx - 1.4, cx + 1.4, cy - 2.4 - 0.34 * (3 - i), cy - 2.4 - 0.34 * (2 - i), 1.2, 1.2 + 0.3 * (i + 1), 'marble', 'fktlr')
    for x in (-2.5, -0.9, 0.9, 2.5):
        H.column(s, cx + x, cy - 1.8, 3.9, 0.45, giallo, 'marble', 2.1)
    H.box(s, cx - 2.6, cx - 2.2, cy - 0.4, cy + 3.8, 2.1, 6.0, 'marble', 'fklr'); H.box(s, cx + 2.2, cx + 2.6, cy - 0.4, cy + 3.8, 2.1, 6.0, 'marble', 'fklr')
    H.box(s, cx - 2.2, cx + 2.2, cy + 3.4, cy + 3.8, 2.1, 6.0, 'marble', 'fk')
    gable(s, cx - 2.7, cx + 2.7, cy - 2.2, cy + 3.8, 6.7, 1.5, 0.35, soffit='marble')
    bridge(s, cx, y0 - 0.4, cy - 6.3)
    # beds along the terraces over the Circus and in the open court
    B = [(-12.0, 4.0, -54.0, -46.0), (72.0, 94.0, -54.0, -46.0), (62.0, 82.0, 15.0, 19.0), (62.0, 82.0, 37.0, 41.0)]
    for a, b, c, d in B:
        H.box(s, a, b, c, d, 0.0, 0.35, trav, 'fklr'); H.flat(s, a, b, c, d, 0.35, 'foliage')
        H.box(s, a + 0.7, b - 0.7, c + 0.7, d - 0.7, 0.33, 0.95, 'foliage_box', 'fktlr')
        H.flat(s, a + 1.3, b - 1.3, c + 1.3, d - 1.3, 0.98, 'foliage_shrub')
    H.box(s, 67.0, 77.0, 23.0, 33.0, 0.0, 0.4, 'marble', 'fktlr')              # a pavilion in the open court
    for x in (68.0, 72.0, 76.0):
        for y in (24.0, 28.0, 32.0):
            if (x, y) != (72.0, 28.0):
                H.column(s, x, y, 3.8, 0.5, 'marble', 'marble', 0.4)
    H.box(s, 67.4, 76.6, 23.4, 32.6, 4.2, 4.8, 'marble', 'fkblr')
    hip(s, 67.4, 76.6, 23.4, 32.6, 5.3, 1.8, 0.4)
    # the fountain of the sunken court: a pool with four crescent islands
    x0, x1, y0, y1 = CX - 9.0, CX + 9.0, -32.6, -15.4
    out, inn = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], [(x0 + 0.6, y0 + 0.6), (x1 - 0.6, y0 + 0.6), (x1 - 0.6, y1 - 0.6), (x0 + 0.6, y1 - 0.6)]
    R.rim(s, out, inn, LOW, LOW + 0.55, 'marble', 'water', LOW + 0.42)
    for w, (dx, dy) in ((0, (-4.3, 0)), (180, (4.3, 0)), (90, (0, -4.3)), (270, (0, 4.3))):
        R.pelta(s, CX + dx, -24.0 + dy, 3.5, w, LOW + 0.3, LOW + 0.95, 'marble', giallo)
    R.prism(s, R.ngon(CX, -24.0, 1.1), LOW + 0.3, LOW + 1.5, 'marble', giallo)


def bridge(s, x, y0, y1, w=1.5, n=3):
    """A low bridge on `n` arches from the rim of the pool to the island, climbed by a few steps at the near end."""
    top, z = 1.2, 0.35
    H.flat(s, x - w, x + w, y0, y1, top, 'marble')
    p = (y1 - y0) / n
    holes = [(y0 + p * i + 0.5, y0 + p * (i + 1) - 0.5, z, 0.98, False) for i in range(n)]
    for k in (-1, 1):
        H.pane(s, lambda u, v: (x + k * w, u, v), (k, 0, 0), y0, y1, 0.3, top, holes, 'marble')
        a, b = sorted((x + k * (w - 0.02), x + k * (w - 0.2)))
        H.box(s, a, b, y0, y1, top, top + 0.5, 'marble', 'fktlr')
    for h in holes:
        H.lining(s, lambda u, v: (x - w, u, v), lambda u, v: (x + w, u, v), (0, 1, 0), h, 'marble')
    for i in range(3):                                  # outside the rim
        H.box(s, x - w, x + w, y0 - 0.36 * (i + 1), y0 - 0.36 * i, 0.0, top - 0.3 * (i + 1), 'marble', 'fktlr')
    s.add([(x - w, y0, 0.0), (x + w, y0, 0.0), (x + w, y0, top), (x - w, y0, top)], (0, -1, 0), 'marble')


def far(s):
    box = lambda x0, x1, y0, y1, z0, z1, mat, top: (H.box(s, x0, x1, y0, y1, z0, z1, mat, 'fklr'), H.flat(s, x0, x1, y0, y1, z1, top))
    box(-HX, F0, -HY, HY - 0.3, DEPTH, 0.0, brick, trav)
    box(F1, HX, -HY, HY - 0.3, DEPTH, 0.0, brick, trav)
    A = [-FA + 2 * FA * i / 6 for i in range(7)]
    for a, b in zip(A, A[1:]):
        p, q = on_front(FR, a), on_front(FR, b)
        s.add([(*p, DEPTH), (*q, DEPTH), (*q, 0.0), (*p, 0.0)], (FC[0] - (p[0] + q[0]) / 2, FC[1] - (p[1] + q[1]) / 2, 0), brick)
        s.add([(*p, 0.0), (*q, 0.0), (q[0], -41.0, 0.0), (p[0], -41.0, 0.0)], (0, 0, 1), trav)
        g, h = on_front(GAL, a), on_front(GAL, b)
        s.add([(*p, 6.8), (*q, 6.8), (*h, 6.8), (*g, 6.8)], (0, 0, 1), 'tile')
    deck(s, F0, F1, -41.0, HY - 0.3, 0.0, trav, [HOLE])
    well(s, *HOLE, LOW, 0.0, white)
    H.flat(s, *HOLE, LOW, trav)
    H.flat(s, CX - 8, CX + 8, -32.0, -16.0, LOW + 0.4, 'water')
    gable(s, -75.0, -40.5, YB, FRONT[1], H_AULA + 0.7, 5.5); H.box(s, -75.0, -40.5, YB, FRONT[1], 0.0, H_AULA, brick, 'fklr')
    gable(s, -HX, -75.0, YB, FRONT[1], H_BAS + 0.7, 4.0); H.box(s, -HX, -75.0, YB, FRONT[1], 0.0, H_BAS, brick, 'fklr')
    box(-40.5, -16.0, YB, FRONT[1], 0.0, H_LAR + 1.4, brick, 'tile')
    box(-HX, -16.0, FRONT[1], 55.9, 10.0, 12.2, 'marble', 'tile')
    box(-HX, -83.2, -23.5, YB, 0.0, 9.7, brick, 'cocciopesto')
    box(-32.8, -14.0, -23.5, YB, 0.0, 9.7, brick, 'cocciopesto')
    for a, b, c, d in ((-83.2, -32.8, 2.6, YB), (-83.2, -32.8, -25.0, -19.0), (-83.2, -77.4, -19.0, 2.6), (-38.6, -32.8, -19.0, 2.6)):
        box(a, b, c, d, 7.4, 9.2, 'marble', 'tile')
    gable(s, -74.0, -42.0, -HY + 0.6, -23.5, H_CEN + 0.7, 5.0); H.box(s, -74.0, -42.0, -HY + 0.6, -23.5, 0.0, H_CEN, brick, 'fklr')
    for a, b in ((-HX, -96.0), (-19.0, -14.0)):
        box(a, b, -HY, -25.0, 0.0, 9.5, brick, trav)
    for q in ((-14.0, -6.0, 8.0, 54.0, 15.5), (36.0, 54.0, 8.0, 54.0, 15.5), (90.0, 98.0, 8.0, 54.0, 15.5), (-6.0, 36.0, 46.0, 54.0, 15.5), (54.0, 90.0, 48.0, 54.0, 15.5), (-14.0, 98.0, -7.0, 8.0, 10.5),
              (-14.0, 25.0, -41.0, -7.0, 10.5), (61.0, 98.0, -41.0, -7.0, 10.5)):
        box(*q[:4], 0.0, q[4], brick, 'tile')
    box(PX0 - 1, PX1 + 1, PY[0] - 1, PY[1] + 4.0, PED - 12.0, PED, brick, trav)
    box(PX0 - 1, PX1 + 1, PY[2], PY[4] + 1.4, PED, PED + 9.6, brick, 'tile')


# ---------------------------------------------------------------- boxes for the shading
def rooms(s):
    e = 0.06
    def put(x0, x1, y0, y1, z0, z1):
        H.box(s, x0 - e, x1 + e, y0 - e, y1 + e, z0 - 0.02, z1 + e, trav, 'fkbtlr')
    put(*BASILICA, 0, H_BAS); put(-91.8, -79.7, 11.7, 17.0, 0, 13.1); put(D_BP[0], D_BP[1], YB + 0.05, 17.0, 0, 4.2)
    put(*AULA, 0, H_AULA); put(AX - 4.5, AX + 4.5, 7.7, 11.0, 0, 12.5)
    for h in D_APSE:
        put(h[0], h[1], YB + 0.05, 11.0, 0, 4.6)
    for x0, x1 in ((-74.95, -73.0), (-42.5, -40.55)):
        put(x0, x1, 11.0, 48.0, 0, 7.7)
    put(*LARARIUM, 0, H_LAR); put(*STAIR_HALL, 0, H_LAR); put(D_LS[0], D_LS[1], 20.5, 22.0, 0, 3.6)
    ox, oy = OCT
    put(-96.4, -83.3, -23.3, 6.8, 0, 9.4)
    put(*OECUS, 0, 9.0); put(*LINK, 0, 8.0)
    put(CENATIO[0], CENATIO[1], CENATIO[2], CENATIO[3], 0, H_CEN); put(AX - 7, AX + 7, -55.2, -50.5, 0, 15.1)
    for r in (R1, R2, R3, R4):
        put(*r, 0, 7.6)
    for x, d in ((3.5, D_12), (25.0, D_23), (42.0, D_34)):
        put(x, x + 1.5, d[0], d[1], 0, 3.8)
    put(*STAIR_W, LOW, 7.8)
    put(-36.0, -17.5, 12.0, 15.0, LOW, 0)
    # the lower level
    put(*HALL_L, LOW, -0.9)
    for cx, cy in OCT_L:
        put(cx - 7.2, cx + 7.2, cy - 6.9, cy + 6.9, LOW, -0.9)
    put(31.6, 34.0, -1.0, 1.2, LOW, LOW + 3.8); put(52.0, 54.4, -1.0, 1.2, LOW, LOW + 3.8)
    put(D_HL[0], D_HL[1], -6.9, -5.5, LOW, LOW + 6.0)
    for r in (NYM_L, NYM_R, CUB_1, CUB_2):
        put(*r, LOW, -1.2)
    for d in (D_C1, D_C2, D_STL):
        a, b = (61.1, 62.5) if d is not D_STL else (23.5, 24.9)
        put(a, b, d[0], d[1], LOW, LOW + 4.2)
    for c in CELLS + [KITCHEN, STORE, COR_B, (COR_A[0], COR_A[1], -22.0, 12.0)]:
        put(*c, LOW, LOW + 4.8)
    put(-18, 8, -22.0, -20.4, LOW, LOW + 2.4); put(-18, 8, -26.2, -25.0, LOW, LOW + 2.4); put(8.5, 10.0, -24.8, -22.2, LOW, LOW + 2.2)
    put(D_GAL[0], D_GAL[1], -44.7, -41.1, LOW, LOW + 5.4)
    n = 10
    for i in range(n):                                  # the gallery of the curved front, in upright boxes
        a, b = -FA + 2 * FA * i / n, -FA + 2 * FA * (i + 1) / n
        q = [on_front(r, t) for r in (FR + FT, GAL) for t in (a, b)]
        put(min(v[0] for v in q), max(v[0] for v in q), min(v[1] for v in q), max(v[1] for v in q), LOW, -1.0)
    put(SX0, SX1, -HY - 0.4, -25.0, LOW + DOWN - 0.2, LOW + 3.0); put(SX0, SX1, PY[4], -HY - 0.4, PED, LOW + DOWN + 3.4)
    put(PX0, PX1, PY[3], PY[4], PED, PED + P_H)
    for a, b in PROOMS:
        put((a + b) / 2 - 0.75, (a + b) / 2 + 0.75, PY[2] + 0.05, PY[3], PED, PED + 2.7)


# ---------------------------------------------------------------- the decoration
def lined(s, room, h, holes={}, z=0.0, sides='nkrl', **look):
    """Marble on the walls of a room up to h; `holes` by side as in `cell`."""
    F = R.faces(room, z)
    for k in sides:
        f, a, b = F[k]
        R.veneer(s, f, a, b, h, [(q[0], q[1], q[2] - z, q[3] - z) + tuple(q[4:]) for q in holes.get(k, [])], **look)


def painted(s, room, h, holes={}, z=0.0, sides='nkrl', **look):
    F = R.faces(room, z)
    for n, k in enumerate(sides):
        f, a, b = F[k]
        R.fresco(s, f, a, b, h, [(q[0], q[1], q[2] - z, q[3] - z) + tuple(q[4:]) for q in holes.get(k, [])], seed=n, **look)


def walk(s, wall, axes, z=0.0, half=0.45, **look):
    """The floor of a portico: four strips between the walls and the columns."""
    x0, x1, y0, y1 = wall
    a, b, c, d = axes[0] + half, axes[1] - half, axes[2] + half, axes[3] - half
    for q in ((x0, x1, y0, c), (x0, x1, d, y1), (x0, a, c, d), (b, x1, c, d)):
        R.sectile(s, *q, z=z, **look)


def rounds(s, pts, z, mats):
    """A floor of rings inside one another, on the plan `pts`: (share, colour) from the outside in."""
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    for i, (k, m) in enumerate(mats):
        s.add([(mx + (p[0] - mx) * k, my + (p[1] - my) * k, z + R.FLOOR + 0.02 * i) for p in pts], (0, 0, 1), m)


def order(s, x, ys, wall, h, d, shaft, z, high=1.1, trim='marble'):
    """Columns before a wall that runs along Y, each with its own piece of the entablature reaching back to the wall."""
    a, b = sorted((wall, x + math.copysign(d * 0.75, x - wall)))
    for y in ys:
        H.column(s, x, y, h, d, shaft, trim, z)
        H.box(s, a, b, y - d * 0.75, y + d * 0.75, z + h, z + h + high, trim, 'fktblr')


def audience_hall(s):
    x0, x1, y0, y1 = AULA
    R.sectile(s, *AULA, step=3.1, edge=1.0, a='marble_giallo', b='marble_pavonazzetto')
    nn = [(y - NICHE[0] / 2, y + NICHE[0] / 2, NICHE[1], NICHE[2], True) for y in NICHE_Y]
    lined(s, AULA, 10.0, {'n': D_AULA, 'k': D_APSE + [(AX - 4.5, AX + 4.5, 0, 12.5, True)], 'l': [D_BA] + nn, 'r': [D_AL] + nn}, pitch=2.6, dado=1.25)
    F = R.faces(AULA)
    ys = [14.4, 20.4, 26.8, 33.2, 39.3, 45.7]
    for k, w, e in (('l', x0, 1), ('r', x1, -1)):
        order(s, w + 1.0 * e, ys, w, 10.0, 1.0, pavo, 0.0, 1.3)
        f, a, b = F[k]
        R.ledge(s, f, a, b, 10.0, 11.3, 0.35, 'marble')
        R.band(s, f, a, b, 11.3, 17.3, 0.04, cipo)
        for u in (17.4, 23.6, 30.0, 36.2, 42.5):        # tall slabs between the upper columns
            f.quad(s, u - 1.7, u + 1.7, 12.2, 16.4, 0.06, giallo); f.quad(s, u - 1.5, u + 1.5, 12.4, 16.2, 0.08, 'porphyry')
        order(s, w + 0.7 * e, ys, w, 6.0, 0.7, giallo, 11.3, 0.9)
        R.ledge(s, f, a, b, 17.3, 18.2, 0.3, 'bronze_gilt')
        R.ledge(s, f, a, b, 28.2, 29.2, 0.5, 'marble')
    for k in 'nk':
        f, a, b = F[k]
        R.ledge(s, f, a, b, 10.0, 11.0, 0.3, 'marble', [(AX - 4.7, AX + 4.7, 0, 12.6)] if k == 'k' else ())
        R.ledge(s, f, a, b, 28.2, 29.2, 0.5, 'marble')
        for i in range(-2, 3):
            if k == 'k' and i == 0:
                continue
            u = AX + i * 5.6
            f.quad(s, u - 1.6, u + 1.6, 12.2, 15.2, 0.04, giallo); f.quad(s, u - 1.4, u + 1.4, 12.4, 15.0, 0.06, cipo if i % 2 else 'porphyry')
    # the colossi: two of green stone survive, Hercules and Bacchus; the others are guesses
    kinds = {('l', 1): ('hercules', 'basalt_green'), ('r', 1): ('bacchus', 'basalt_green'), ('l', 0): ('cuirass', 'marble'), ('l', 2): ('toga', 'marble'), ('r', 0): ('draped', 'marble'), ('r', 2): ('nude', 'marble')}
    for (k, i), (kind, mat) in kinds.items():
        x = x0 - 0.12 if k == 'l' else x1 + 0.12
        R.statue(s, x, NICHE_Y[i], -90 if k == 'l' else 90, 0.35, 3.9, kind, mat, NICHE[1], 0.62)
    for u, kind in ((AX - 5.9, 'victory'), (AX + 5.9, 'venus')):
        R.statue(s, u, y1 - 0.95, 180, 1.4, 3.4, kind, 'marble', 0.0, 0.62)
    R.apse_marble(s, [(AX + 4.5 * math.cos(math.pi - math.pi * i / 8), y0 - 3.2 * math.sin(math.pi * i / 8)) for i in range(9)], (AX, y0), 0.0, 8.0, pavo, 'porphyry')
    # the apse of the throne: a low platform and nothing on it yet
    for r, z in ((4.35, 0.22), (3.7, 0.42)):
        pts = [(AX + r * math.cos(math.pi * i / 10), y0 - 2.95 * r / 4.35 * math.sin(math.pi * i / 10)) for i in range(11)]
        R.prism(s, pts, 0.0, z, 'marble', 'porphyry' if z > 0.3 else giallo)
    for e in (-1, 1):
        H.column(s, AX + 5.45 * e, y0 + 0.95, 9.2, 0.9, 'porphyry', 'marble')
        H.box(s, AX + 5.45 * e - 0.7, AX + 5.45 * e + 0.7, y0, y0 + 1.65, 9.2, 10.0, 'marble', 'fktblr')
    R.coffers(s, x0, x1, y0, y1, 29.85, 6, 7)
    for x, y in ((AX - 9.5, 14.0), (AX + 9.5, 14.0), (AX - 9.5, 44.5), (AX + 9.5, 44.5)):
        lamp(s, x, y, 0.0, 2.3, 3.0)


def basilica(s):
    x0, x1, y0, y1 = BASILICA
    R.sectile(s, *BASILICA, step=2.6, a='marble_giallo', b='serpentine', c='porphyry', d=pavo, border=pavo)
    lined(s, BASILICA, 6.6, {'n': [D_BAS], 'r': [D_BA], 'k': [(-91.75, -79.75, 0, 13.0), D_BP]}, base='serpentine', slab=(giallo, cipo))
    ys = [19.6 + 4.3 * i for i in range(7)]
    for x in (-93.4, -78.1):
        for y in ys:
            H.column(s, x, y, 7.4, 0.8, giallo)
            H.column(s, x, y, 5.2, 0.6, cipo, 'marble', 8.6)
        H.box(s, x - 0.55, x + 0.55, y0 + 0.4, y1, 7.4, 8.6, 'marble', 'ktblr')
        H.box(s, x - 0.45, x + 0.45, y0 + 0.4, y1, 13.8, 16.6, 'stucco_white', 'kblr')
        for a, b in ((x0, -93.95),) if x < -90 else ((-77.55, x1),):         # the ceiling of the side aisle
            H.flat(s, a, b, y0, y1, 8.0, 'stucco_ochre', -1); H.flat(s, a, b, y0, y1, 8.05, 'stucco_white')
    R.coffers(s, -92.9, -78.6, y0, y1, 16.9, 4, 8, 'stucco_white', 'painted_red')
    R.apse_marble(s, [(-85.75 + 6.0 * math.cos(math.pi - math.pi * i / 8), y0 - 5.2 * math.sin(math.pi * i / 8)) for i in range(9)], (-85.75, y0), 0.0, 7.0, 'serpentine', cipo)
    r = 5.7
    R.prism(s, [(-85.75 + r * math.cos(math.pi * i / 10), y0 - 4.8 * math.sin(math.pi * i / 10)) for i in range(11)], 0.0, 0.3, 'marble', 'porphyry')
    for a, b in ((-91.4, -86.7), (-84.8, -80.1)):       # the marble rail before the apse, a piece of which still stands
        H.box(s, a, b, y0 + 0.55, y0 + 0.7, 0.0, 0.95, 'marble', 'fktlr')
        for i in range(4):
            u = a + 0.25 + i * (b - a) / 4
            f = R.Face('x', y0 + 0.7, 1)
            f.quad(s, u, u + (b - a) / 4 - 0.35, 0.2, 0.78, 0.02, giallo)
    for x, y, k in ((-86.8, y0 - 3.6, 'toga'), (-84.7, y0 - 3.6, 'draped')):
        R.statue(s, x, y, 0, 0.9, 2.1, k, 'marble', 0.3)
    for y in (24.0, 41.0):
        lamp(s, -91.8, y); lamp(s, -79.7, y)


def lararium(s):
    x0, x1, y0, y1 = LARARIUM
    R.sectile(s, *LARARIUM, step=2.2, a=pavo, b='marble_giallo', c='serpentine', d='porphyry', border='porphyry')
    lined(s, LARARIUM, 5.6, {'n': [D_LAR], 'l': [D_AL], 'k': [D_LS]}, base=cipo, slab=(giallo, pavo))
    # a shrine against the back wall: a podium with columns, a gable and the gods of the house
    a, b = -33.4, -24.6
    H.box(s, a, b, y0, y0 + 2.2, 0.0, 1.1, 'marble', 'ftlr'); H.box(s, a - 0.1, b + 0.1, y0, y0 + 2.3, 1.0, 1.15, giallo, 'fbtlr')
    for u in (a + 0.45, a + 3.1, b - 3.1, b - 0.45):
        H.column(s, u, y0 + 1.75, 4.2, 0.45, 'porphyry', 'marble', 1.15)
    H.box(s, a, b, y0, y0 + 2.2, 5.35, 6.0, 'marble', 'fbtlr')
    m = (a + b) / 2
    s.add([(a - 0.2, y0 + 2.25, 6.0), (b + 0.2, y0 + 2.25, 6.0), (m, y0 + 2.25, 7.7)], (0, 1, 0), 'marble')
    for u, e in ((a - 0.2, -1), (b + 0.2, 1)):
        s.add([(u, y0, 6.0), (u, y0 + 2.25, 6.0), (m, y0 + 2.25, 7.7), (m, y0, 7.7)], (e, 0, 1.5), 'bronze_gilt')
    for u, k in ((a + 1.8, 'venus'), (m, 'toga'), (b - 1.8, 'draped')):
        R.statue(s, u, y0 + 0.8, 0, 0.5, 2.4, k, 'marble', 1.15, 0.4)
    for u in (x0 + 1.4, x1 - 1.4):
        for y in (26.6, 32.0, 37.5, 43.0):
            H.column(s, u, y, 5.9, 0.6, cipo)
        H.box(s, u - 0.45, u + 0.45, 25.6, 44.0, 5.9, 6.7, 'marble', 'fktblr')
    R.coffers(s, x0, x1, y0, y1, 11.9, 7, 8, 'stucco_white', 'painted_blue')
    for u in (-36.5, -21.5):
        lamp(s, u, 25.0); lamp(s, u, 45.0)
    # the hall behind it
    painted(s, STAIR_HALL, 6.0, {'n': [D_LS], 'k': [D_SP]}, fields=('stucco_ochre', 'painted_red'))
    H.flat(s, *STAIR_HALL, 11.9, white, -1)
    H.flat(s, *STAIR_HALL[:2], 15.2, 20.5, R.FLOOR, 'mosaic'); H.flat(s, *STAIR_HALL[:2], 8.5, 11.8, R.FLOOR, 'mosaic'); H.flat(s, STAIR_HALL[0], -36.1, 11.8, 15.2, R.FLOOR, 'mosaic')
    lamp(s, -20.0, 18.8); lamp(s, -39.4, 14.0)
    for x in (-33.0, -25.5):
        sconce(s, R.Face('x', 15.0, -1, -(x + 36.0) * 2 / 3), x, 1.95)
    sconce(s, R.Face('x', 15.0, -1, LOW), -18.6, 1.95)


def garden_court(s):
    walk(s, PERI, PCOL, step=2.2, plain=True, edge=0.35, a='marble_giallo', b=pavo, c='serpentine', d='porphyry', border='marble_black')
    b = PERI
    lined(s, PERI, 7.6, {'n': D_APSE + [D_BP, D_SP], 'k': [CEN_OPEN, D_NW, D_NE], 'l': [D_OCT, (-20.4, -18.2, 0, 4.2), (1.7, 3.9, 0, 4.2)], 'r': [D_OEC, D_LINK]}, slab=('marble', cipo), frame=giallo, pitch=2.8)
    for x, y, d, k in ((-72.0, 6.3, 180, 'nude'), (-43.6, 6.3, 180, 'venus'), (-81.3, -14.6, -90, 'toga'), (-81.3, -2.6, -90, 'draped'), (-34.7, -22.2, 90, 'cuirass')):
        R.statue(s, x, y, d, 1.1, 2.1, k)
    for i in (-1, 1):                                   # herms at the ends of the pool
        for j in (-1, 1):
            R.bust(s, AX + 15.6 * i, PCY + 8.7 * j, -90 * i, 0.0, 'marble', giallo, beard=i * j > 0)
    spray(AX, PCY, 1.35, 1.9, 0.75, 0.9, 26, 0.09)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        spray(AX + 9.6 * math.cos(a) * 1.05, PCY + 6.0 * math.sin(a), 0.48, 1.0, 0.3, 0.02, 12)
    # the octagonal hall and the two oval rooms
    ox, oy = OCT
    p = R.ngon(ox, oy, 5.3)
    rounds(s, p, 0.0, ((1.0, 'serpentine'), (0.93, 'marble'), (0.72, giallo), (0.66, pavo), (0.36, 'marble'), (0.32, 'porphyry')))
    for i, kind in zip((1, 3, 5, 7), ('venus', 'nude', 'draped', 'toga')):
        a = 2 * math.pi * i / 8
        R.statue(s, ox + 5.75 * math.cos(a), oy + 5.75 * math.sin(a), math.degrees(a) + 90, 0.9, 1.9, kind, 'marble', 0.0, 0.33)
    ring_band(s, p, 0.0, 1.0, pavo, 0.03, {0: 1.6, 2: 1.0, 6: 1.0, 1: 1.5, 3: 1.5, 5: 1.5, 7: 1.5})
    ring_band(s, p, 6.3, 7.0, 'bronze_gilt', 0.06)
    for dy, c in ((2.8, 'painted_red'), (-19.3, 'painted_blue')):
        o = R.oval(ox, dy, 6.4, 3.9, 16)
        rounds(s, o, 0.0, ((1.0, 'marble_black'), (0.94, 'marble'), (0.6, giallo), (0.52, 'porphyry')))
        north = dy < 0
        side = {(3 if north else 11): 1.0, 15: 0.7}
        ring_band(s, o, 0.0, 0.9, 'painted_black', 0.02, side); ring_band(s, o, 0.98, 3.4, c, 0.02, side, 0.1); ring_band(s, o, 5.3, 5.6, 'painted_green', 0.03)
        lamp(s, ox - 4.6, dy)
    lamp(s, ox + 3.2, oy - 3.0); lamp(s, ox + 3.2, oy + 3.0)
    # the hall on the east side and the way to the private wing
    R.sectile(s, *OECUS, step=1.9, plain=True, a=pavo, b=cipo)
    lined(s, OECUS, 6.4, {'l': [D_OEC]}, slab=(giallo, 'porphyry'))
    for y in (-15.8, -12.25, -8.7):
        H.column(s, -33.4, y, 6.0, 0.7, giallo)
    H.box(s, -33.9, -32.9, -18.5, -6.0, 6.0, 6.6, 'marble', 'fkblr')
    R.coffers(s, *OECUS, 8.95, 6, 8, 'stucco_white', 'painted_red')
    R.statue(s, -18.7, -12.25, 90, 1.0, 2.3, 'bacchus')
    lamp(s, -19.0, -21.8); lamp(s, -19.0, -2.6)
    R.mosaic(s, *LINK)
    painted(s, (LINK[0], -17.5, 0.5, 5.5), 5.3, {'l': [D_LINK], 'r': [D_LINK]}, sides='nk')
    lamp(s, -25.0, 1.1)


def ring_band(s, pts, z0, z1, mat, d, doors={}, inset=0.0):
    """A strip of colour round the walls of a many-sided room, `d` proud; `doors`: half the width of the opening in a side."""
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        l = math.dist(a, b)
        e = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        q = math.hypot(mx - m[0], my - m[1])
        t = ((mx - m[0]) / q, (my - m[1]) / q)
        h = l / 2 - inset
        for u0, u1 in (((-h, -doors[i]), (doors[i], h)) if i in doors else ((-h, h),)):
            if u1 - u0 > 0.05:
                P = lambda u, z: (m[0] + e[0] * u + t[0] * d, m[1] + e[1] * u + t[1] * d, z)
                s.add([P(u0, z0), P(u1, z0), P(u1, z1), P(u0, z1)], (*t, 0), mat)


def dining_hall(s):
    x0, x1, y0, y1 = CENATIO
    R.sectile(s, *CENATIO, step=2.6, edge=0.8, a='marble_giallo', b=pavo, c='porphyry', d='serpentine', border='serpentine')
    H.flat(s, AX - 12.0, AX + 12.0, y1, y1 + 1.5, R.FLOOR, giallo)
    side = CEN_WIN + [D_CEN]
    lined(s, CENATIO, 9.0, {'n': [CEN_OPEN], 'k': [(AX - 7.0, AX + 7.0, 0, 15.0)], 'l': side, 'r': side}, slab=('porphyry', cipo), pitch=1.8)
    F = R.faces(CENATIO)
    ys = [-49.2, -44.2, -39.6, -34.7, -30.2, -26.0]
    for k, w, e in (('l', x0, 1), ('r', x1, -1)):
        f, a, b = F[k]
        order(s, w + 0.9 * e, ys, w, 9.0, 0.9, 'granite_red', 0.0, 1.2)
        R.ledge(s, f, a, b, 9.0, 10.2, 0.32, 'marble')
        order(s, w + 0.65 * e, ys, w, 8.6, 0.7, giallo, 10.2, 1.0)
        R.ledge(s, f, a, b, 19.8, 20.6, 0.3, 'bronze_gilt')
        order(s, w + 0.5 * e, ys, w, 2.6, 0.5, pavo, 20.6, 0.4)
        for u in (-46.6, -41.8, -37.1, -32.4, -28.0):
            f.quad(s, u - 1.5, u + 1.5, 10.7, 13.6, 0.04, giallo); f.quad(s, u - 1.35, u + 1.35, 10.85, 13.45, 0.06, 'porphyry')
    for u in (AX - 10.4, AX - 6.6, AX - 2.6, AX + 2.6, AX + 6.6, AX + 10.4):
        H.column(s, u, y1 + 0.75, 12.2, 1.15, 'granite_red')
    H.box(s, AX - 12.0, AX + 12.0, y1 + 0.05, y1 + 1.45, 12.2, 13.2, 'marble', 'fkb')
    f, a, b = F['k']
    for q in ((AX - 12.9, AX - 8.6), (AX + 8.6, AX + 12.9)):
        f.quad(s, *q, 10.6, 18.6, 0.04, giallo); f.quad(s, q[0] + 0.25, q[1] - 0.25, 10.85, 18.35, 0.06, pavo)
    R.ledge(s, f, a, b, 19.8, 20.6, 0.3, 'bronze_gilt')
    R.apse_marble(s, [(AX + 7.0 * math.cos(math.pi - math.pi * i / 10), y0 - 4.6 * math.sin(math.pi * i / 10)) for i in range(11)], (AX, y0), 0.0, 8.0, pavo, giallo, 'porphyry')
    pts = [(AX + 6.75 * math.cos(math.pi * i / 12), y0 - 4.35 * math.sin(math.pi * i / 12)) for i in range(13)]
    R.prism(s, pts, 0.0, 0.28, 'marble', giallo)
    s.add([(AX + (p[0] - AX) * 0.8, y0 - 0.4 + (p[1] - y0) * 0.75, 0.3) for p in pts], (0, 0, 1), 'porphyry')
    for u, k in ((AX - 3.6, 'nude'), (AX, 'bacchus'), (AX + 3.6, 'venus')):
        R.statue(s, u, y0 - (3.3 if u == AX else 2.5), 0, 1.1, 2.3, k, 'marble', 0.28)
    R.coffers(s, x0, x1, y0, y1, 23.85, 7, 6)
    for u in (AX - 9.0, AX + 9.0):
        lamp(s, u, y0 + 1.6, 0.0, 2.2, 2.8); lamp(s, u, y1 - 2.0, 0.0, 2.2, 2.8)
    # the fountain courts to both sides
    for q, c in ((NYM_W, giallo), (NYM_E, pavo)):
        R.sectile(s, *q, step=1.9, a=giallo, b='serpentine', c='porphyry', d=pavo, border='marble_black')
        m, n = (q[0] + q[1]) / 2, (q[2] + q[3]) / 2
        west = q is NYM_W
        door = [D_NW] if west else [D_NE]
        w3 = [(m0 + k - 1.4, m0 + k + 1.4, 1.1, 5.6) for m0 in ((-HX + x0 - 1.5) / 2 if west else (x1 + 1.5 - 14.0) / 2,) for k in (-6.6, 0.0, 6.6)]
        sides = {'n': door, 'k': w3, ('r' if west else 'l'): side}
        if west:
            sides['l'] = [(c0 - 1.0, c0 + 1.0, 3.0, 6.0) for c0 in (-50.0, -40.2, -30.4)]
        lined(s, q, 6.8, sides, slab=(cipo, 'marble'), pitch=2.6)
        for rx, ry, z, wz in ((6.2, 9.6, 0.62, 0.5), (3.4, 6.4, 1.15, 1.02), (1.5, 3.4, 1.7, 1.58)):       # basins one in another
            R.rim(s, R.oval(m, n, rx, ry, 24), R.oval(m, n, rx - 0.45, ry - 0.45, 24), 0.0, z, 'marble', 'water', wz)
        for k in range(8):                              # small statues stand on the outer rim of the middle basin
            a = math.pi * (k + 0.5) / 4
            if k % 2:
                R.person(s, m + 3.15 * math.cos(a), n + 6.15 * math.sin(a), 1.12, 1.2, 'marble', 'nude' if k % 4 == 1 else 'venus', math.degrees(a) - 90)
            else:
                jet(m + 3.4 * math.cos(a), n + 6.4 * math.sin(a), 1.1, math.cos(a), math.sin(a), 0.9, 0.6)
        spray(m, n, 1.6, 2.2, 0.8, 0.02, 28, 0.1); spray(m, n - 1.8, 1.6, 1.2, 0.4, 0.02, 14); spray(m, n + 1.8, 1.6, 1.2, 0.4, 0.02, 14)
        for i, y in enumerate((-52.0, -45.5, -39.0, -32.5)):
            x = q[0] + 1.0 if west else q[1] - 1.0
            H.column(s, x, y - 1.6, 5.6, 0.55, c); H.column(s, x, y + 1.6, 5.6, 0.55, c)
            e = 1 if west else -1
            H.box(s, *sorted((x - 1.0 * e, x + 0.45 * e)), y - 2.05, y + 2.05, 5.6, 6.3, 'marble', 'fktblr')
            if not (west and i in (1,)):
                R.statue(s, x - 0.35 * e, y, -90 * e, 1.2, 1.9, ('draped', 'nude', 'toga', 'venus')[i], 'marble', 0.0, 0.3)


def private_wing(s):
    walk(s, COURT_A, ACOL, step=2.0, edge=0.3, a=cipo, b=giallo, c='porphyry', d='serpentine', border=pavo)
    gate = [(12.9, 17.1, 0, 6.0)]
    lined(s, COURT_A, 5.8, {'n': gate, 'k': [D_1A, D_2A]}, slab=(pavo, 'marble'), sides='nk')
    painted(s, COURT_A, 5.8, sides='rl', fields=('painted_red', 'painted_black'))
    walk(s, COURT_B, (58.2, 85.8, 12.2, 43.8), step=2.2, plain=True, edge=0.3, a='marble', b=cipo, c=giallo, d='porphyry', border='serpentine')
    painted(s, COURT_B, 5.8, {'n': [(69.9, 74.1, 0, 6.0)], 'k': [D_4B]}, fields=('stucco_ochre', 'painted_red'), pitch=2.8)
    R.statue(s, 15.0, 30.6, 180, 0.6, 2.1, 'draped', 'marble', 2.1, 0.4)                    # Minerva in her shrine on the island
    for x, y, d, k in ((-4.6, 27.0, -90, 'venus'), (34.6, 27.0, 90, 'nude'), (4.0, 44.6, 180, 'toga'), (26.0, 44.6, 180, 'draped')):
        R.statue(s, x, y, d, 1.0, 2.0, k)
    for x in (5.5, 24.5):
        spray(x, 21.0, 0.48, 1.6, 0.5, 0.02, 16); spray(x, 33.0, 0.48, 1.6, 0.5, 0.02, 16)
    # the rooms between the courts
    west = [(1.5, 4.5, 0, 5.0, True)]
    R.sectile(s, *R1, step=1.8, plain=True, a=giallo, b=cipo, c='serpentine', d='porphyry')
    lined(s, R1, 5.6, {'n': [D_1A], 'l': west, 'r': [D_12]}, slab=(pavo, giallo), pitch=2.0)
    R.coffers(s, *R1, 7.55, 7, 5, 'stucco_white', 'painted_blue')
    lamp(s, -11.7, -4.7)
    lamp(s, 2.6, -4.7)
    H.flat(s, *R2, R.FLOOR, 'marble')
    for r, z, m in ((8.8, 0.02, 'serpentine'), (8.3, 0.04, 'marble'), (5.4, 0.06, giallo), (5.0, 0.08, pavo), (1.9, 0.1, 'porphyry')):
        s.add([(15.0 + r * math.cos(math.pi + math.pi * i / 16), 4.0 + r * math.sin(math.pi + math.pi * i / 16), R.FLOOR + z) for i in range(17)], (0, 0, 1), m)
    for i in range(1, 12, 2):                           # columns before the curve and a statue between each two
        a = math.pi + math.pi * i / 12
        H.column(s, 15.0 + 8.2 * math.cos(a), 4.0 + 8.2 * math.sin(a), 6.0, 0.5, cipo)
    A = [math.pi + math.pi * i / 12 for i in range(13)]
    for p, q in zip(A, A[1:]):
        P = lambda r, a, z: (15.0 + r * math.cos(a), 4.0 + r * math.sin(a), z)
        look = (-math.cos((p + q) / 2), -math.sin((p + q) / 2), 0)
        s.add([P(7.85, p, 6.0), P(7.85, q, 6.0), P(7.85, q, 6.7), P(7.85, p, 6.7)], look, 'marble')
        s.add([P(7.85, p, 6.0), P(7.85, q, 6.0), P(8.98, q, 6.0), P(8.98, p, 6.0)], (0, 0, -1), 'marble')
        s.add([P(7.85, p, 6.7), P(7.85, q, 6.7), P(8.98, q, 6.7), P(8.98, p, 6.7)], (0, 0, 1), 'marble')
    R.apse_marble(s, [(15.0 + 9.0 * math.cos(a), 4.0 + 9.0 * math.sin(a)) for a in A], (15.0, 4.0), 0.0, 6.0, pavo, giallo, 'porphyry')
    for i, k in zip((4, 6, 8), ('draped', 'cuirass', 'venus')):
        a = math.pi + math.pi * i / 12
        R.statue(s, 15.0 + 8.2 * math.cos(a), 4.0 + 8.2 * math.sin(a), math.degrees(a) + 90, 0.8, 2.0, k, 'marble', 0.0, 0.32)
    for x in (12.0, 18.0):
        H.column(s, x, 7.25, 5.4, 0.6, giallo); H.box(s, x - 0.4, x + 0.4, 6.85, 7.65, 5.4, 6.0, 'marble', 'fklr')
    lamp(s, 8.6, 3.0); lamp(s, 21.4, 3.0)
    R.mosaic(s, *R3)
    painted(s, R3, 7.2, {'k': [D_3G] + W_3G, 'l': [D_23], 'r': [D_34]}, fields=('painted_black', 'painted_red'))
    R.coffers(s, *R3, 7.55, 8, 6, 'stucco_white', 'stucco_ochre', None, 0.2, 0.2)
    lamp(s, 27.6, -4.4); lamp(s, 40.9, 5.4)
    R.sectile(s, *R4, step=1.7, a=pavo, b=giallo, c='serpentine', d='porphyry', border='porphyry')
    painted(s, R4, 7.2, {'k': [D_4G], 'l': [D_34], 'n': [D_4B]}, fields=('stucco_ochre', 'painted_blue'))
    R.coffers(s, *R4, 7.55, 9, 6, 'stucco_white', 'painted_red', None, 0.2, 0.2)
    lamp(s, 44.6, 5.4); lamp(s, 59.8, -4.4)
    R.statue(s, 60.0, 1.0, 90, 0.9, 1.9, 'nude', 'marble', 0.0, 0.32)
    # the upper walk round the sunken court, the stair hall and the open belvedere
    walk(s, SUNK, (28.55, 57.45, -37.45, -10.55), step=2.0, edge=0.3, a=giallo, b=cipo, c='porphyry', d='serpentine', border='marble')
    painted(s, SUNK, 5.2, {'n': [D_3G, D_4G] + W_3G, 'k': [D_BEL] + [(c - 1.3, c + 1.3, 1.0, 5.0) for c in (30.0, 36.0, 50.0, 56.0)], 'l': [D_ST]}, fields=('painted_red', 'stucco_ochre'), pitch=2.6)
    painted(s, STAIR_W, 5.4, {'r': [D_ST], 'k': [(15.0, 18.0, 2.0, 6.0)]}, fields=('stucco_ochre', 'painted_red'))
    lamp(s, 11.0, -22.0); lamp(s, 22.6, -36.4, -5.0)
    LAMPS.append([10.35, -30.0, -7.4, 1.5])
    for a in (-0.42, 0.42):
        x, y = on_front(GAL - 1.0, a)
        R.statue(s, x, y, 180 - math.degrees(a), 1.0, 2.1, 'victory' if a < 0 else 'cuirass')


def lower_level(s):
    walk(s, SUNK, (SCOL[0] - 0.95, SCOL[1] + 0.95, SCOL[2] - 0.95, SCOL[3] + 0.95), z=LOW, step=2.0, edge=0.3, a='marble', b=pavo, plain=True, c=giallo, d='serpentine', border='porphyry')
    doors = {'n': [D_HL] + [(c - 1.1, c + 1.1, LOW, LOW + 3.8) for c in (26.4, 59.6)], 'k': [D_GAL], 'l': [D_STL] + D_NL, 'r': [D_C1, D_C2] + D_NL}
    lined(s, SUNK, 7.4, doors, LOW, slab=(cipo, giallo), pitch=2.4)
    for x, y, d, k in ((38.6, -8.0, 180, 'venus'), (47.4, -8.0, 180, 'nude'), (38.4, -40.0, 0, 'draped'), (47.6, -40.0, 0, 'toga')):
        R.statue(s, x, y, d, 1.0, 2.0, k, 'marble', LOW)
    spray(CX, -24.0, LOW + 1.55, 1.8, 0.8, 1.1, 28, 0.1)
    for dx, dy in ((-7.6, -7.0), (7.6, -7.0), (-7.6, 7.0), (7.6, 7.0)):
        spray(CX + dx, -24.0 + dy, LOW + 0.44, 1.3, 0.4, 0.02, 14)
    # the vaulted hall: two square recesses are painted on its long side
    R.sectile(s, *HALL_L, z=LOW, step=1.8, a=giallo, b='serpentine', c='porphyry', d=pavo, border=pavo)
    side = [(-1.0, 1.2, LOW, LOW + 3.8)]
    lined(s, HALL_L, 4.5, {'k': [D_HL], 'l': side, 'r': side}, LOW, base='serpentine', slab=('porphyry', cipo), pitch=2.0)
    for x in (36.2, 40.2, 45.8, 49.8):
        H.column(s, x, 4.7, 4.0, 0.5, giallo, 'marble', LOW); H.column(s, x, -4.7, 4.0, 0.5, giallo, 'marble', LOW)
        for y0, y1 in ((4.2, 5.5), (-5.5, -4.2)):
            H.box(s, x - 0.4, x + 0.4, y0, y1, LOW + 4.0, LOW + 4.5, 'marble', 'fktblr')
    for x, k in ((38.2, 'draped'), (43.0, 'bacchus'), (47.8, 'venus')):
        R.statue(s, x, 4.8, 180, 0.9, 1.9, k, 'marble', LOW, 0.32)
    for x in (34.8, 51.2):
        lamp(s, x, 4.2, LOW, 1.75, 2.4); lamp(s, x, -4.2, LOW, 1.75, 2.4)
    for (cx, cy), k, c in zip(OCT_L, (1, -1), ('painted_red', 'stucco_ochre')):
        p = R.ngon(cx, cy, OCT_A)
        d = 0.4 * k
        rounds(s, p, LOW, ((1.0, 'marble_black'), (0.94, 'mosaic'), (0.7, 'mosaic_dark'), (0.66, 'mosaic'), (0.34, giallo), (0.29, 'porphyry')))
        op = {(0 if k > 0 else 4): 1.15, 1: 1.55, 3: 1.55, 5: 1.55, 7: 1.55, 6: 1.55}
        ring_band(s, p, LOW, LOW + 0.95, 'painted_black', 0.02, op); ring_band(s, p, LOW + 1.0, LOW + 3.4, c, 0.02, op, 0.08); ring_band(s, p, LOW + 4.1, LOW + 4.35, 'painted_green', 0.04)
        for i, kind in zip((1, 3, 5, 7), ('nude', 'venus', 'draped', 'nude')):
            a = 2 * math.pi * i / 8
            R.statue(s, cx + (OCT_A + 0.45) * math.cos(a), cy + (OCT_A + 0.45) * math.sin(a), math.degrees(a) + 90, 0.8, 1.7, kind, 'marble', LOW, 0.3)
        lamp(s, cx - k * 4.4, cy, LOW, 1.75, 2.6)
    # the fountain rooms: a pool before three niches, water running down steps between them
    for q, k, e in ((NYM_L, 'r', -1), (NYM_R, 'l', 1)):
        R.sectile(s, *q, z=LOW, step=1.5, a='painted_blue', b=giallo, c='marble', d='serpentine', border='marble_black')
        painted(s, q, 3.4, {k: D_NL}, LOW, fields=('painted_blue', 'painted_green'), dado=pavo)
        w = q[0] if e < 0 else q[1]
        for i, (d, h) in enumerate(((3.0, 0.5), (1.7, 1.1), (0.9, 1.8))):
            a, b = sorted((w, w - e * d))
            H.box(s, a, b, -17.6 + i * 0.6, -10.4 - i * 0.6, LOW, LOW + h, 'marble', 'fktlr')
            a, b = sorted((w - e * (d - 0.25), w - e * ((1.7, 0.9, 0.0)[i])))
            H.flat(s, a, b, -17.3 + i * 0.6, -10.7 - i * 0.6, LOW + h + 0.012, 'water')
        for y in (-16.0, -14.0, -12.0):
            jet(w - e * 0.9, y, LOW + 1.78, -e, 0, 0.45, 0.65); jet(w - e * 1.7, y, LOW + 1.08, -e, 0, 0.5, 0.55)
        R.person(s, w - e * 0.5, -14.0, LOW + 1.8, 1.5, 'marble', 'venus', -90 if e < 0 else 90)
        lamp(s, w - e * 4.2, -18.6, LOW); lamp(s, w - e * 4.2, -9.4, LOW)
    for q, d, c in ((CUB_1, D_C1, ('painted_black', 'painted_red')), (CUB_2, D_C2, ('stucco_white', 'stucco_ochre'))):
        R.mosaic(s, *q, z=LOW)
        painted(s, q, 4.0, {'l': [(d[0], d[1], LOW, LOW + 3.8)]}, LOW, fields=c, pitch=1.9)
        lamp(s, q[1] - 0.9, q[2] + 0.9, LOW)
    # the gallery behind the arches: bands painted along its back wall
    A = [-FA + 2 * FA * i / FN for i in range(FN + 1)]
    for i, (a, b) in enumerate(zip(A, A[1:])):
        if i == FN // 2:
            continue
        p, q = on_front(GAL - 0.03, a), on_front(GAL - 0.03, b)
        out = (FC[0] - p[0], FC[1] - p[1], 0)
        for z0, z1, m in ((0.0, 0.95, 'painted_black'), (1.0, 4.6, ('painted_red', 'stucco_ochre')[i % 2]), (4.75, 5.0, 'painted_green')):
            s.add([(*p, LOW + z0), (*q, LOW + z0), (*q, LOW + z1), (*p, LOW + z1)], out, m)
        n0, n1, o0, o1 = on_front(FR + FT + 0.3, a), on_front(FR + FT + 0.3, b), on_front(GAL - 0.3, a), on_front(GAL - 0.3, b)
        s.add([(*n0, LOW + 0.05), (*n1, LOW + 0.05), (*o1, LOW + 0.05), (*o0, LOW + 0.05)], (0, 0, 1), 'mosaic')
        c = on_front((FR + FT + GAL) / 2, (a + b) / 2)
        s.add([(c[0] + 0.7 * math.cos(t), c[1] + 0.7 * math.sin(t), LOW + 0.07) for t in [math.pi / 2 * j + 0.4 for j in range(4)]], (0, 0, 1), 'mosaic_dark')


def service_rooms(s):
    """Lime plaster with a red skirting, lamps on brackets, a hearth and a tank of brick. Nothing that can be carried."""
    def skirt(room, holes={}, h=1.15, z=LOW):
        F = R.faces(room, z)
        for k, (f, a, b) in F.items():
            hs = [(q[0], q[1], q[2] - z, q[3] - z) for q in holes.get(k, [])]
            R.band(s, f, a, b, 0.0, h, 0.02, 'painted_red', hs); R.band(s, f, a, b, h, h + 0.05, 0.02, 'painted_black', hs)
        return F
    A = (COR_A[0], COR_A[1], COR_B[3], 12.0)
    F = skirt(A, {'n': [(A[0], A[1], LOW, LOW + 4)], 'k': [(A[0], A[1], LOW, LOW + 4)]})
    for y in (8.0, -4.0, -16.0):
        sconce(s, F['l'][0], y, 1.9)
    nd = [(sum(c[:2]) / 2 - 0.7, sum(c[:2]) / 2 + 0.7, LOW, LOW + 2.3) for c in CELLS]
    kd = [(sum(c[:2]) / 2 - 0.9, sum(c[:2]) / 2 + 0.9, LOW, LOW + 2.3) for c in (KITCHEN, STORE)]
    F = skirt(COR_B, {'n': nd + [(A[0], A[1], LOW, LOW + 3)], 'k': kd + [(SX0, SX1, LOW, LOW + 3)], 'r': [(-24.8, -22.2, LOW, LOW + 3)]})
    for x in (-15.6, -7.3, 0.4, 6.0):
        sconce(s, F['k'][0], x, 1.9)
    for c, d in zip(CELLS, nd):
        F = skirt(c, {'k': [d]})
        sconce(s, F['r'][0], c[2] + 2.0, 1.75)
    F = skirt(KITCHEN, {'n': [kd[0]]})
    x0, x1, y0, y1 = KITCHEN                            # the hearth: a brick bench on arches with a tiled top
    H.box(s, x0, x0 + 1.2, y0, y1 - 1.6, LOW, LOW + 0.95, 'brick', 'fr'); H.box(s, x0, x0 + 1.28, y0, y1 - 1.55, LOW + 0.95, LOW + 1.05, 'terracotta', 'ftbr')
    f = R.Face('y', x0 + 1.2, 1, LOW)
    for i in range(4):
        u = y0 + 1.1 + 1.85 * i
        f.poly(s, [(u - 0.5, 0.05), (u + 0.5, 0.05), (u + 0.5, 0.4), (u + 0.35, 0.65), (u, 0.76), (u - 0.35, 0.65), (u - 0.5, 0.4)], 0.02, 'shadow')
    sconce(s, F['r'][0], -31.0, 1.9); sconce(s, F['k'][0], -12.6, 2.0)
    F = skirt(STORE, {'n': [kd[1]]})
    x0, x1, y0, y1 = STORE                              # the tank: brick lined with waterproof mortar
    H.box(s, x1 - 3.4, x1, y0, y0 + 4.2, LOW, LOW + 1.1, 'brick', 'fl')
    H.box(s, x1 - 3.4, x1 - 3.05, y0, y0 + 4.2, LOW, LOW + 1.1, 'cocciopesto', 'tr'); H.box(s, x1 - 3.05, x1, y0 + 3.85, y0 + 4.2, LOW, LOW + 1.1, 'cocciopesto', 'tk')
    H.flat(s, x1 - 3.05, x1, y0, y0 + 3.85, LOW + 0.85, 'water')
    jet(x1 - 1.6, y0 + 0.15, LOW + 1.7, 0, 1, 0.5, 0.85)
    H.box(s, x1 - 1.75, x1 - 1.45, y0, y0 + 0.2, LOW + 1.6, LOW + 1.85, 'travertine', 'fblrt')
    sconce(s, F['l'][0], -31.0, 1.9); sconce(s, F['r'][0], -28.4, 1.9)
    # lamps down the way to the Paedagogium
    for y, z in ((-31.5, -11.0), (-39.0, -15.7), (-48.0, -18.0), (-55.0, -18.0), (-62.5, -21.0), (-70.0, -25.2)):
        sconce(s, R.Face('y', SX0, 1, z), y, 1.95)


# the scratched drawing on the plaster of the Paedagogium: a man with an ass's head on a cross, seen from behind, and another who
# salutes him. 1 unit = 1 m; the piece of plaster is 0.39 m wide (Palatine Museum)
def alexamenos():
    L = [[(0.115, 0.265), (0.335, 0.262)], [(0.225, 0.30), (0.226, 0.262)], [(0.225, 0.095), (0.226, 0.02)], [(0.165, 0.088), (0.29, 0.086)],                    # the cross and its foot rest
         [(0.205, 0.215), (0.196, 0.15), (0.186, 0.126), (0.268, 0.125), (0.258, 0.152), (0.25, 0.215)],                                                     # the short tunic
         [(0.205, 0.215), (0.205, 0.243), (0.16, 0.252), (0.12, 0.27), (0.118, 0.258), (0.158, 0.236), (0.196, 0.2)],                                         # his arms on the beam
         [(0.25, 0.215), (0.25, 0.243), (0.292, 0.25), (0.332, 0.268), (0.334, 0.256), (0.296, 0.234), (0.258, 0.2)],
         [(0.202, 0.125), (0.2, 0.09)], [(0.216, 0.125), (0.216, 0.09)], [(0.238, 0.125), (0.24, 0.09)], [(0.254, 0.125), (0.258, 0.09)],                      # legs
         [(0.216, 0.246), (0.214, 0.272), (0.2, 0.29), (0.176, 0.3), (0.168, 0.292), (0.176, 0.282), (0.196, 0.272), (0.204, 0.25)],                          # the ass's head turned to the left
         [(0.212, 0.28), (0.222, 0.312), (0.216, 0.286)], [(0.204, 0.288), (0.206, 0.318), (0.212, 0.29)], [(0.193, 0.288), (0.196, 0.289)],
         # the man below on the left, one hand raised
         [(0.06, 0.155), (0.05, 0.166), (0.052, 0.182), (0.064, 0.188), (0.076, 0.18), (0.076, 0.165), (0.066, 0.155), (0.06, 0.155)],
         [(0.05, 0.15), (0.038, 0.1), (0.03, 0.07), (0.09, 0.068), (0.082, 0.1), (0.078, 0.15), (0.05, 0.15)],
         [(0.078, 0.145), (0.104, 0.16), (0.118, 0.186), (0.124, 0.18), (0.11, 0.152), (0.08, 0.13)], [(0.05, 0.145), (0.03, 0.12), (0.036, 0.098)],
         [(0.046, 0.068), (0.044, 0.03), (0.036, 0.026)], [(0.056, 0.068), (0.056, 0.03)], [(0.07, 0.068), (0.072, 0.03)], [(0.08, 0.068), (0.084, 0.03), (0.092, 0.026)],
         [(0.31, 0.3), (0.322, 0.288)], [(0.322, 0.302), (0.312, 0.288)], [(0.317, 0.289), (0.317, 0.276)]]                                                   # the letter Y at the upper right
    return L


def donkey_mill():
    """An ass that turns a mill, as on the plaster of another room."""
    return [[(0.02, 0.12), (0.05, 0.17), (0.1, 0.18), (0.2, 0.17), (0.25, 0.19), (0.29, 0.23), (0.33, 0.215), (0.335, 0.2), (0.3, 0.19), (0.27, 0.14), (0.25, 0.115), (0.08, 0.115), (0.05, 0.13)],
            [(0.28, 0.228), (0.27, 0.262), (0.292, 0.235)], [(0.06, 0.12), (0.055, 0.02)], [(0.08, 0.115), (0.085, 0.02)], [(0.235, 0.115), (0.225, 0.02)], [(0.252, 0.118), (0.262, 0.02)], [(0.025, 0.13), (0.005, 0.07)],
            [(0.4, 0.02), (0.54, 0.02), (0.505, 0.12), (0.435, 0.12), (0.4, 0.02)], [(0.435, 0.12), (0.42, 0.21), (0.52, 0.21), (0.505, 0.12)], [(0.2, 0.17), (0.43, 0.165)], [(0.41, 0.24), (0.53, 0.24)], [(0.47, 0.21), (0.47, 0.24)]]


def text(f, u, z, kind, w, h, la, en, **more):
    """Words on a wall, written by the game (world/writing.js): `real` where they are recorded at this very building."""
    TEXTS.append(dict(at=list(f.at(0.02)(u, z)), o=list(f.n[:2]), w=w, h=h, entry=dict(k=kind, la=la, en=en, **more)))


def school(s):
    z, (yf, yc, yw, yr, yb) = PED, PY
    HERE_ = 'the Paedagogium on the Palatine'
    front = R.Face('x', yw, -1, z)
    doors = [((a + b) / 2 - (2.4 if i == 4 else 0.75), (a + b) / 2 + (2.4 if i == 4 else 0.75), 0, 4.2 if i == 4 else 2.7) for i, (a, b) in enumerate(PROOMS)]
    # the wall of the walk: servants of the house painted between the doors, each in a slight frame
    R.band(s, front, PX0, PX1, 0.0, 0.9, 0.02, 'painted_red', doors); R.band(s, front, PX0, PX1, 0.9, 4.1, 0.02, 'stucco_white', doors); R.band(s, front, PX0, PX1, 0.9, 0.96, 0.03, 'painted_black', doors)
    n = 0
    for a, b in R.runs(PX0, PX1, doors, 0.9, 4.0):
        k = 2 if b - a > 3.2 else 1
        for i in range(k):
            u = a + (b - a) * (i + 0.5) / k
            R.aedicula(s, front, u, 0.98, 1.35, 2.1)
            R.painted_figure(s, front, u, 1.02, 1.72, ('stucco_ochre', 'painted_green', 'marble')[n % 3], ('staff', 'wreath', 'box', 'scroll')[n % 4], 0.03, 1 if n % 2 else -1)
            n += 1
    for i in range(6):                                  # the floor of the walk: a black and white mosaic in lengths
        w = (PX1 - PX0) / 6
        R.mosaic(s, PX0 + w * i, PX0 + w * (i + 1), yc + 0.4, yw, z)
    for i, (a, b) in enumerate(PROOMS):
        room = (a, b, yr, yb)
        F = R.faces(room, z)
        d = [(doors[i][0], doors[i][1], 0, doors[i][3])]
        stairs = [(SX0, SX1, 0, 3.0)] if a < SX0 < b else []
        if i == 4:
            m, y = (a + b) / 2, yr + 0.9
            half = [(m - 4.45 * math.cos(math.pi * j / 10), y + 4.45 * math.sin(math.pi * j / 10)) for j in range(11)]
            s.add([(*p, z + 0.05) for p in [(a, yr), (b, yr)] + half[::-1]], (0, 0, 1), 'marble')
            for k, c, e in ((0.8, 'mosaic_dark', 0.07), (0.76, giallo, 0.09), (0.35, 'porphyry', 0.11)):
                s.add([(m + (p[0] - m) * k, y + (p[1] - y) * k, z + e) for p in half], (0, 0, 1), c)
            R.apse_marble(s, half, (m, y), z, 4.0, pavo, cipo)
            R.statue(s, m, y + 3.7, 180, 1.0, 1.9, 'draped', 'marble', z)
            lamp(s, m - 2.9, y + 1.6, z); lamp(s, m + 2.9, y + 1.6, z)
            continue
        H.flat(s, *room, z + 0.03, 'mosaic' if i % 2 else 'cocciopesto')
        for k, (f, u0, u1) in F.items():
            hs = d if k == 'k' else stairs if k == 'n' else []
            R.band(s, f, u0, u1, 0.0, 0.8, 0.02, 'painted_red', hs); R.band(s, f, u0, u1, 0.8, 0.84, 0.02, 'painted_black', hs)
        if not stairs:
            f = F['n'][0]                               # a masonry couch along the back wall
            H.box(s, a, b, yb - 0.95, yb, z, z + 0.5, 'cocciopesto', 'kt')
        sconce(s, F['r'][0], yr + 2.2, 1.95, 1.7)
    F = lambda i: R.faces((*PROOMS[i], yr, yb), z)
    # what is written there: the wording as read at the site
    f = F(3)['l'][0]
    DRAWINGS.append(dict(o=list(f.n[:2]), pen=0.006, lines=R.strokes(f, alexamenos(), yr + 1.75, 1.35, 1.25)))
    text(f, yr + 1.98, 1.27, 'g', 0.42, 0.16, ['A\u039bE\u039eAMENOC', 'CEBETE', '\u0398EON'], 'Alexamenos worships his god. The words stand by the drawing of a man who salutes a crucified figure with the head of an ass: probably the oldest mockery of the Crucifixion known.', real=HERE_ + ', about AD 200')
    text(f, yr + 3.7, 1.55, 'g', 0.8, 0.2, ['MARIANVS AFER', 'EXIT DE PAEDAGOGIO'], 'Marianus the African leaves the school of pages.', real=HERE_)
    sconce(s, f, yr + 2.9, 1.95, 1.5)
    f = F(5)['r'][0]
    text(f, yr + 1.6, 1.5, 'g', 0.75, 0.2, ['A\u039bE\u039eAMENOC', 'FIDELIS'], 'Alexamenos the faithful. Another hand wrote it in the next room, perhaps in answer to the mockery.', real=HERE_)
    f = F(0)['r'][0]
    text(f, yr + 1.7, 1.5, 'g', 0.85, 0.2, ['CORINTHVS EXIT', 'DE PAEDAGOGIO'], 'Corinthus leaves the school of pages.', real=HERE_)
    f = F(1)['l'][0]
    DRAWINGS.append(dict(o=list(f.n[:2]), pen=0.006, lines=R.strokes(f, donkey_mill(), yr + 1.5, 1.5, 1.1)))
    text(f, yr + 1.85, 1.36, 'g', 0.85, 0.26, ['LABORA ASELLE', 'QVOMODO EGO LABORAVI', 'ET PRODERIT TIBI'], 'Work, little ass, as I have worked, and it will do you good.', real=HERE_)
    f = F(6)['r'][0]
    text(f, yr + 1.8, 1.5, 'g', 0.8, 0.2, ['HILARVS VERNA', 'DOMINI NOSTRI'], 'Hilarus, born a slave in our lord\u2019s house.')
    # a basin in the court
    q = R.oval(PCX, -90.2, 3.2, 2.0, 16)
    R.rim(s, q, R.oval(PCX, -90.2, 2.9, 1.7, 16), z, z + 0.6, 'travertine', 'water', z + 0.48)
    H.drum(s, PCX, -90.2, 0.35, 0.25, z, z + 1.3, 'marble', 8)
    spray(PCX, -90.2, z + 1.32, 0.7, 0.45, 0.84, 18)


def build_inside(s):
    audience_hall(s)
    basilica(s)
    lararium(s)
    garden_court(s)
    dining_hall(s)
    private_wing(s)
    lower_level(s)
    service_rooms(s)
    school(s)


def with_sink(make):
    """Runs `make` on a Sink of the monuments and hands the faces to the one that is exported."""
    def run(out):
        s = Sink()
        make(s)
        out.V, out.F, out.M = s.V, s.F, s.M
    return run


def main():
    T.build(NAME, {'_L0': with_sink(build_L0), '_L1': with_sink(far), '_inside': with_sink(build_inside), '_rooms': with_sink(rooms)}, lambda: (LAMPS, [], None))
    path = os.path.join(HERE, NAME + '_inside.json')
    near = lambda v: round(v, 3) if isinstance(v, float) else [near(q) for q in v] if isinstance(v, (list, tuple)) else {k: near(q) for k, q in v.items()} if isinstance(v, dict) else v
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(near(dict(lamps=LAMPS, water=WATERS, texts=TEXTS, drawings=DRAWINGS)), f, separators=(',', ':'), ensure_ascii=True)


if __name__ == '__main__':
    main()
