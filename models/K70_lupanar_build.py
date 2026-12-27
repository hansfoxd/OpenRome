"""K70 Lupanar: a small brothel one can walk into, after the purpose-built one at Pompeii (VII.12.18), in three variants.

    blender --background --factory-startup --python models/K70_lupanar_build.py

Builds K70_lupanar_a, _b and _c, each with _L0, _L1, _inside (what stands in the rooms, loaded by the game when one comes
near) and _rooms (for the shading), and writes a .blend, a .glb and an _inside.json for each. The helpers come from the Baths
of Titus (MT_thermae_titi_build.py), lm_halls.py, the house of K45 and the popina of K49.
Origin: the middle of the street front, on the ground; +Y is the street, the house runs back to Y -10.9. A narrow door leads
into a hall with the keeper's table and a bench. Behind it a corridor runs to the back wall, with five small rooms on it, each
with a bed of masonry and a tablet with a name and a price over the door, and a latrine at the end. The floors above have a stair
door of their own on the street, which is shut.
The erotic panels over the doors at Pompeii are left out on purpose: here the wall has painted garlands.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import bpy
import lm_halls as H
import MT_thermae_titi_build as T
import K45_house_gathering_build as K
import K49_popina_build as P

# ---------------------------------------------------------------- dimensions, all estimates
HX, DEPTH, WALL, FLOOR = 4.4, 10.9, 0.45, 0.15
X = HX - WALL
CEIL, GROUND, STOREY = 3.0, 3.4, 3.0
P.HX, P.DEPTH, P.GROUND, P.STOREY, P.FLOOR = HX, DEPTH, GROUND, STOREY, FLOOR   # the size of the house, for Place and roof of the popina
C, THIN = 1.0, 0.2                                   # half the corridor; the walls between the rooms
BACK, FRONT, MID = -DEPTH + WALL, -WALL, -2.75       # the back wall, the front wall, the wall behind the hall
HALL = (-C, X, MID, FRONT, CEIL)
STAIR = (-X, -C - THIN, MID, FRONT, CEIL)            # the foot of the stair, shut
CORRIDOR = (-C, C, BACK, MID - THIN, CEIL)
ROWS = ((-5.1, -2.95), (-7.45, -5.3), (BACK, -7.65))  # the rooms along the corridor, from the front
CELLS = [(s, y0, y1) for s in (-1, 1) for y0, y1 in ROWS][:5]
LATRINE = (C + THIN, X, *ROWS[2], CEIL)
# doors and windows: (from, to, sill, head)
D_STREET, D_HALL, W_HALL, W_BACK = (-0.55, 0.55, 0, 2.25), (-0.6, 0.6, 0, 2.2), (2.35, 3.05, 1.95, 2.55), (-0.35, 0.35, 2.1, 2.65)
DOOR = lambda y0, y1: ((y0 + y1) / 2 - 0.4, (y0 + y1) / 2 + 0.4, 0, 2.0)
IN, TRIM = 'plaster_cream', 'wood_weathered'
COVERS = ('woolBlue', 'woolOchre', 'painted_red_faded', 'woolGreen', 'woolBlue')
VARIANTS = {
    'a': dict(mirror=False, floors=2, wall='plaster_ochre_faded', base='painted_red_faded', dado='painted_red_faded', balcony=True,
              sign='lamp', name=['AD LVCERNAM', 'LVPANAR'], en='At the Lamp. Brothel.',
              names=(('VICTORIA', 2), ('FORTVNATA', 3), ('IAS', 2), ('HELPIS', 2), ('RESTITVTA', 4))),
    'b': dict(mirror=True, floors=1, wall='plaster_grey', base='tufa', dado='painted_blue', balcony=False,
              sign='dove', name=['AD COLVMBAM', 'LVPANAR'], en='At the Dove. Brothel.',
              names=(('FELICVLA', 2), ('NICE', 2), ('IANVARIA', 3), ('SPES', 2), ('CRESSA', 2))),
    'c': dict(mirror=False, floors=1, wall='brick_old', base='tufa', dado='painted_red_faded', balcony=True,
              sign='palm', name=['AD PALMAM', 'LVPANAR'], en='At the Palm. Brothel.',
              names=(('PRIMA', 2), ('MVSA', 4), ('SECVNDA', 2), ('ATTICE', 3), ('SYRA', 2))),
}
ASSES = {2: ('A II', 'two asses'), 3: ('A III', 'three asses'), 4: ('A IIII', 'four asses')}
# names and greetings from the walls of the brothel at Pompeii
GREETINGS = [(['VICTRIX', 'VICTORIA VA'], 'Victoria, winner, farewell.', 2212), (['SABINVS PROCLO', 'SALVTEM'], 'Sabinus greets Proclus.', 2208),
             (['IAS MAGNO', 'SALVTE'], 'Ias greets Magnus.', 2231), (['PVTEOLANIS', 'FELICITER'], 'Good luck to the people of Puteoli.', 2183),
             (['MARCVS SCEPSINI', 'VBIQVE SAL'], 'Marcus greets Scepsis, wherever.', 2201)]
DRAWINGS = []


def shell(p):
    m, v, W, out = p.m, p.v, H.wall, p.v['wall']
    ev = p.eaves
    H.box(m, -HX, HX, -DEPTH, 0.0, -1.4, 0.0, 'tufa', 'fklr')
    H.flat(m, -HX, HX, -DEPTH, 0.0, 0.0, 'cocciopesto')
    # the outer walls of the ground floor
    W(m, 'x', -WALL, 0.0, -HX, HX, 0.0, GROUND, [D_STREET, W_HALL], IN, out, trim=TRIM, skin0=(-X, X), cuts0=(-C - THIN, -C), level=CEIL)
    W(m, 'x', -DEPTH, BACK, -HX, HX, 0.0, GROUND, [W_BACK], out, IN, trim=TRIM, skin1=(-X, X), cuts1=(-C - THIN, -C, C, C + THIN), level=CEIL)
    sides = [y for r in ROWS for y in r][1:-1]
    W(m, 'y', -HX, -X, -DEPTH, 0.0, 0.0, GROUND, [], out, IN, skin1=(BACK, FRONT), cuts1=(*sides, MID), level=CEIL)
    W(m, 'y', X, HX, -DEPTH, 0.0, 0.0, GROUND, [], IN, out, skin0=(BACK, FRONT), cuts0=(*sides, MID), level=CEIL)
    # between the hall and the corridor, and beside the stair
    top = CEIL + 0.1
    W(m, 'x', MID - THIN, MID, -X, X, 0.0, top, [D_HALL], IN, IN, trim=TRIM, cuts0=(-C - THIN, -C, C, C + THIN), cuts1=(-C - THIN, -C), level=CEIL)
    W(m, 'y', -C - THIN, -C, MID, FRONT, 0.0, top, [], IN, IN)
    # the walls of the corridor, and between the rooms on it
    doors = [DOOR(*r) for r in ROWS]
    W(m, 'y', -C - THIN, -C, BACK, MID - THIN, 0.0, top, doors, IN, IN, trim=TRIM, cuts0=sides[:-1] if len(sides) % 2 else sides, level=CEIL)
    W(m, 'y', C, C + THIN, BACK, MID - THIN, 0.0, top, doors, IN, IN, trim=TRIM, cuts1=sides[:-1] if len(sides) % 2 else sides, level=CEIL)
    for (y0, _), (_, y1) in zip(ROWS, ROWS[1:]):
        for a, b in ((-X, -C - THIN), (C + THIN, X)):
            W(m, 'x', y1, y0, a, b, 0.0, top, [], IN, IN)
    for r in (HALL, CORRIDOR, LATRINE, *(cell_room(c) for c in CELLS)):
        H.flat(m, *r[:4], r[4], IN, -1)
    # an unseen skin that faces down over the ceilings, to cast the shadow (see K45)
    H.flat(m, -HX, HX, -DEPTH, 0.0, GROUND, IN, -1)
    # the floors above: shut windows with the dark behind them
    n = v['floors']
    xs = (-2.9, -0.2, 2.5)
    front = [(x - 0.38, x + 0.38, GROUND + STOREY * k + 0.95, GROUND + STOREY * k + 1.95) for k in range(n) for x in xs]
    if v['balcony']:
        front[1] = (-0.6, 0.2, GROUND + 0.1, GROUND + 2.1)
    back = [(x - 0.3, x + 0.3, GROUND + STOREY * k + 1.1, GROUND + STOREY * k + 1.9) for k in range(n) for x in (-2.2, 2.2)]
    for k in range(n):
        z0, z1 = GROUND + STOREY * k, GROUND + STOREY * (k + 1)
        K.face_x(m, 0.0, 1, -HX, HX, z0, z1, [w for w in front if z0 <= w[2] < z1], out)
        K.face_x(m, -DEPTH, -1, -HX, HX, z0, z1, [w for w in back if z0 <= w[2] < z1], out)
    for s in (-1, 1):
        H.pane(m, lambda u, z: (s * HX, u, z), (s, 0, 0), -DEPTH, 0.0, GROUND, ev, [], out)
        H.pane(m, lambda u, z: (s * (HX - 0.2), u, z), (-s, 0, 0), -DEPTH + 0.2, -0.2, GROUND, ev, [], out)
    P.roof(m, ev)
    street_front(p)


def street_front(p):
    m, v = p.m, p.v
    s0, s1 = -3.35, -2.45                                                                       # the door of the stair
    for a, b in ((-HX, s0 - 0.1), (s1 + 0.1, D_STREET[0]), (D_STREET[1], HX)):
        H.box(m, a, b, 0.0, 0.05, -1.0, 1.0, v['base'], 'ftlr')
    H.box(m, D_STREET[0] - 0.2, D_STREET[1] + 0.2, 0.0, 0.07, 2.25, 2.47, 'timber', 'ftblr')
    H.box(m, D_STREET[0], D_STREET[1], -WALL, 0.12, -0.3, 0.03, 'travertine', 'ftlr')             # a worn threshold
    K.plank_door(m, s0, s1, 0.0, 1, 2.15)
    H.box(m, s0 - 0.1, s1 + 0.1, 0.0, 0.08, 2.15, 2.33, TRIM, 'ftblr')
    # the street door stands open against the wall of the hall; bars in the window beside it
    H.box(m, -C + 0.02, -C + 0.08, -1.6, -0.5, 0.02, 2.2, 'timber', 'fktr')
    for i in range(3):
        x = W_HALL[0] + 0.175 * (i + 1)
        H.box(m, x - 0.015, x + 0.015, -0.2, -0.17, W_HALL[2], W_HALL[3], 'bronze_dark', 'fklr')
    # a stone bench on the street
    H.box(m, 1.0, 2.1, 0.05, 0.45, -0.9, 0.42, 'tufa', 'ftlr')
    signs(p)
    if v['balcony']:   # a timber balcony along the first floor, as the one at Pompeii has
        z, a, b = GROUND, -2.6, 2.6
        H.box(m, a, b, 0.0, 0.95, z - 0.02, z + 0.1, 'timber', 'ftblr')
        for x in (a + 0.15, -0.85, 0.7, b - 0.31):
            H.box(m, x, x + 0.16, 0.0, 0.8, z - 0.22, z - 0.02, 'timber', 'fblr')
        H.box(m, a, b, 0.88, 0.95, z + 0.95, z + 1.03, TRIM, 'fktblr')
        for i in range(14):
            x = a + 0.02 + (b - a - 0.09) * i / 13
            H.box(m, x, x + 0.05, 0.89, 0.94, z + 0.1, z + 0.95, TRIM, 'fklr')
        for x in (a, b - 0.06):
            H.box(m, x, x + 0.06, 0.0, 0.88, z + 0.95, z + 1.03, TRIM, 'tblr')


def picture(m, at, look, kind):
    """What the house is called after, about 0.5 across. `at`(d) gives the map (u, z) -> point of a plane `d` before the board."""
    A, B = at(0.012), at(0.024)
    poly = lambda F, pts, mat: P.poly(m, F, pts, look, mat)
    line = lambda F, pts, w, mat: K.stroke(m, F, pts, w, mat, look)
    if kind == 'lamp':
        poly(A, [(-0.02, -0.17), (0.12, -0.13), (0.17, -0.03), (0.1, 0.03), (-0.14, 0.03), (-0.27, 0.01), (-0.15, -0.12)], 'terracotta')
        poly(A, [(-0.1, -0.22), (0.1, -0.22), (0.06, -0.16), (-0.06, -0.16)], 'terracotta')
        line(A, [(0.15, -0.09), (0.25, -0.08), (0.26, 0.02), (0.14, 0.01)], 0.035, 'terracotta')
        poly(A, [(-0.25, 0.03), (-0.17, 0.06), (-0.16, 0.13), (-0.23, 0.27), (-0.29, 0.13), (-0.29, 0.07)], 'painted_red')
        poly(B, [(-0.24, 0.05), (-0.2, 0.08), (-0.23, 0.17), (-0.26, 0.09)], 'marble_giallo')
    elif kind == 'dove':
        poly(A, [(-0.12, -0.02), (0.0, -0.11), (0.12, -0.06), (0.17, 0.05), (0.1, 0.12), (-0.02, 0.07)], 'painted_blue')
        poly(A, [(0.1, 0.08), (0.18, 0.05), (0.22, 0.13), (0.17, 0.19), (0.11, 0.16)], 'painted_blue')
        poly(A, [(0.21, 0.15), (0.27, 0.11), (0.21, 0.11)], 'painted_red')
        poly(A, [(-0.27, -0.05), (-0.26, -0.12), (-0.05, -0.07), (-0.1, 0.01)], 'painted_blue')
        poly(B, [(-0.16, 0.01), (0.03, -0.05), (0.08, 0.04), (-0.02, 0.08)], 'woolBlue')
        for u in (0.0, 0.05):
            line(A, [(u, -0.09), (u, -0.19)], 0.018, 'painted_red')
        line(A, [(-0.24, -0.2), (0.24, -0.19)], 0.03, 'painted_green')
    else:
        stem = [(-0.12, -0.25), (-0.05, -0.08), (0.04, 0.1), (0.16, 0.26)]
        line(A, stem, 0.03, 'painted_green')
        for i in range(6):
            t = 0.7 + 0.42 * i
            k = int(t); a, b = stem[k], stem[k + 1]
            u, z = a[0] + (b[0] - a[0]) * (t - k), a[1] + (b[1] - a[1]) * (t - k)
            line(A, [(u, z), (u - 0.15 + 0.015 * i, z + 0.1)], 0.03, 'painted_green'); line(A, [(u, z), (u + 0.16 - 0.015 * i, z + 0.03)], 0.03, 'painted_green')
        line(B, [(-0.18, -0.17), (-0.02, -0.19)], 0.04, 'painted_red')


def signs(p):
    """The name over the door, a painted sign on the wall beside it, and a board on an iron arm that is seen from down the street."""
    m, v = p.m, p.v
    cx, cz, bx, by, bz = 1.55, 1.75, -1.2, 0.52, 2.66
    H.box(m, cx - 0.35, cx + 0.35, 0.0, 0.03, cz - 0.35, cz + 0.35, 'stucco_white', 'ftblr')
    for z in (cz - 0.39, cz + 0.35):
        H.box(m, cx - 0.36, cx + 0.36, 0.0, 0.06, z, z + 0.04, 'timber', 'ftblr')
    picture(m, lambda d: lambda u, z: (cx + u, 0.03 + d, cz + z), (0, 1, 0), v['sign'])
    H.box(m, bx - 0.02, bx + 0.02, 0.0, 0.9, 3.05, 3.09, 'bronze_dark', 'fktblr')
    for y in (by - 0.22, by + 0.22):
        H.box(m, bx - 0.01, bx + 0.01, y - 0.01, y + 0.01, bz + 0.3, 3.06, 'bronze_dark', 'fklr')
    H.box(m, bx - 0.03, bx + 0.03, by - 0.32, by + 0.32, bz - 0.31, bz + 0.31, 'stucco_white', 'fktblr')
    for z in (bz - 0.34, bz + 0.3):
        H.box(m, bx - 0.04, bx + 0.04, by - 0.33, by + 0.33, z, z + 0.04, 'timber', 'fktblr')
    for s in (-1, 1):
        picture(m, lambda d: lambda u, z: (bx + s * (0.03 + d), by - s * u, bz + z), (s, 0, 0), v['sign'])
    H.box(m, -0.98, 0.98, 0.0, 0.03, 2.53, 3.1, 'stucco_white', 'ftblr')
    p.text('s', v['name'], v['en'], 0.0, 0.04, 2.815, (0, 1), 1.8, 0.5)


def far(p):
    m, v = p.m, p.v
    H.box(m, -HX, HX, -DEPTH, 0.0, -1.4, p.eaves, v['wall'], 'fklr')
    P.roof(m, p.eaves, under=False)
    H.box(m, D_STREET[0], D_STREET[1], 0.0, 0.02, 0.0, D_STREET[3], 'sewer_dark', 'f')


def cell_room(c):
    s, y0, y1 = c
    return (*sorted((s * (C + THIN), s * X)), y0, y1, CEIL)


def rooms(p):
    e = 0.06
    doors = [(*D_STREET[:2], FRONT, 0.0, 2.25), (*D_HALL[:2], MID - THIN, MID, 2.2)]
    for r in ROWS:
        a, b, _, h = DOOR(*r)
        doors += [(-C - THIN, -C, a, b, h), (C, C + THIN, a, b, h)]
    for x0, x1, y0, y1, z in (HALL, CORRIDOR, LATRINE, *(cell_room(c) for c in CELLS), *doors):
        H.box(p.m, x0 - e, x1 + e, y0 - e, y1 + e, -0.02, z + e, 'travertine', 'fkbtlr')


# ---------------------------------------------------------------- what stands in the rooms

def clay_lamp(p, x, y, z, glow, dusk=0):
    """A clay oil lamp with its flame."""
    H.drum(p.m, x, y, 0.035, 0.055, z, z + 0.035, 'terracotta', 8)
    p.light(x, y + 0.05, z + 0.06, glow, dusk)


def garland(m, x, look, y0, y1, z):
    """A painted garland that hangs from two nails, on a wall of the corridor."""
    Q = lambda u, h: (x, u, h)
    n = 6
    pts = [(y0 + (y1 - y0) * i / n, z - 0.16 * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]
    K.stroke(m, Q, pts, 0.05, 'painted_green', (look, 0, 0))
    for u in (y0, y1):
        K.stroke(m, Q, [(u, z + 0.03), (u, z - 0.14)], 0.03, 'painted_red', (look, 0, 0))


def cell(p, i):
    """One small room: the bed of masonry along the outer wall with a raised end, a mattress and a folded blanket, a lamp, a stool, a jug."""
    m, (s, y0, y1), v = p.m, CELLS[i], p.v
    m = H.Mirror(m) if s < 0 else m                      # drawn on the right, x from C + THIN to X
    at = lambda x: s * x
    T.floor(m, C + THIN, X, y0, y1, 'cocciopesto', 'cocciopesto', edge=0.1)
    b0, b1, head = X - 0.92, X, 1 if i % 2 else -1        # the bed, and the end where the head lies
    H.box(m, b0, b1, y0, y1, 0.0, 0.5, IN, 'tl')
    ya, yb = (y1 - 0.34, y1) if head > 0 else (y0, y0 + 0.34)
    H.box(m, b0 + 0.02, b1, ya, yb, 0.49, 0.64, IN, 'fktl')
    ma, mb = (y0 + 0.05, y1 - 0.38) if head > 0 else (y0 + 0.38, y1 - 0.05)
    H.box(m, b0 + 0.05, b1 - 0.04, ma, mb, 0.5, 0.58, 'cloth', 'fktl')
    fa, fb = (ma + 0.06, ma + 0.46) if head > 0 else (mb - 0.46, mb - 0.06)
    H.box(m, b0 + 0.12, b1 - 0.12, fa, fb, 0.58, 0.68, COVERS[i], 'fktl')
    # a shelf with the lamp in the corner, a stool with a bowl, a jug on the floor, a cloak on its peg
    w = y1 if head < 0 else y0
    k = -1 if head < 0 else 1
    H.box(m, 1.75, 2.15, *sorted((w, w + 0.16 * k)), 1.4, 1.44, 'timber', 'fktblr')
    q = P.Place.at(p, at(1.95), w + 0.08 * k, 1.475)
    H.drum(m, 1.95, w + 0.08 * k, 0.035, 0.055, 1.44, 1.475, 'terracotta', 8)
    p.lamps.append([q[0], q[1], round(q[2] + 0.025, 3), 0.8])
    P.stool(m, 1.55, w + 0.32 * k)
    H.drum(m, 1.55, w + 0.32 * k, 0.05, 0.1, 0.46, 0.52, 'terracotta', 8)
    H.jar(m, 2.1, w + 0.25 * k, 0.05, 0.36)
    o = y0 if head < 0 else y1
    e = -k
    H.box(m, 1.5, 2.3, *sorted((o, o + 0.03 * e)), 1.72, 1.79, 'timber', 'fktblr')
    H.box(m, 1.62, 1.92, *sorted((o + 0.03 * e, o + 0.09 * e)), 0.95, 1.74, COVERS[(i + 2) % 5], 'fktblr')
    # the curtain, drawn to one side of the door, and its rod; the tablet over it
    a, b, _, h = DOOR(y0, y1)
    H.box(m, C - 0.07, C - 0.04, a - 0.18, b + 0.12, h + 0.03, h + 0.06, 'bronze_dark', 'fktbl')
    for j in range(4):
        H.box(m, C - 0.09 - 0.02 * (j % 2), C - 0.02, a - 0.16 + 0.07 * j, a - 0.09 + 0.07 * j, 0.12, h + 0.04, COVERS[(i + 1) % 5], 'fktbl')
    c = (a + b) / 2
    H.box(m, C - 0.03, C, c - 0.36, c + 0.36, h + 0.14, h + 0.46, 'timber', 'fktbl')
    m.add([(C - 0.035, c - 0.32, h + 0.17), (C - 0.035, c + 0.32, h + 0.17), (C - 0.035, c + 0.32, h + 0.43), (C - 0.035, c - 0.32, h + 0.43)], (-1, 0, 0), 'stucco_white')
    name, price = v['names'][i]
    p.text('m', [name, ASSES[price][0]], '%s, %s.' % (name.replace('V', 'U').capitalize() if name != 'VICTORIA' else 'Victoria', ASSES[price][1]),
           at(C - 0.045), c, h + 0.3, (-s, 0), 0.56, 0.22, like='the names and prices written in the brothel at Pompeii')
    # greetings scratched into the wall over the bed
    if i < 4:
        la, en, cil = GREETINGS[(i + 'abc'.index(p.key)) % len(GREETINGS)]
        p.text('g', la, en, at(X - 0.012), (y0 + y1) / 2 + 0.1, 1.45, (-s, 0), 0.8, 0.24, real='the brothel at Pompeii, CIL IV %d' % cil)


def ship(p):
    """A ship scratched into the plaster of the last room: there is one on a wall of the brothel at Pompeii."""
    s, y0, y1 = CELLS[2]
    k, c, z = 0.5, (y0 + y1) / 2 + 0.75, 1.35
    hull = [(-0.5, 0.1), (-0.42, 0.0), (-0.3, -0.07), (0.25, -0.07), (0.42, 0.02), (0.52, 0.16), (0.36, 0.06), (-0.38, 0.06), (-0.5, 0.1)]
    lines = [hull, [(0, 0.06), (0, 0.56)], [(-0.27, 0.48), (0.27, 0.48)], [(-0.27, 0.48), (-0.22, 0.2), (0.22, 0.2), (0.27, 0.48)], [(0, 0.56), (0.45, 0.08)], [(0, 0.56), (-0.4, 0.07)],
             *[[(u, -0.05), (u - 0.09, -0.17)] for u in (-0.2, -0.08, 0.04, 0.16)]]
    DRAWINGS.append(dict(o=[-s * p.e, 0], pen=0.006, lines=[[p.at(s * (X - 0.012), c + k * u, z + k * h) for u, h in l] for l in lines]))


def fittings(p):
    m, v = p.m, p.v
    DRAWINGS.clear()
    x0, x1, y0, y1, top = HALL
    T.floor(m, *HALL[:4], 'cocciopesto', 'cocciopesto', edge=0.2)
    T.dado(m, (x0, x1, y0, y1), 1.0, v['dado'], n=[D_STREET], k=[D_HALL])
    # the keeper's table with a money box and writing tablets, a stool behind it, a shelf with jugs
    P.table(m, 2.85, -1.2, 0.6, 1.1)
    H.box(m, 2.72, 2.98, -1.0, -0.8, 0.74, 0.9, 'timber', 'fktlr'); H.box(m, 2.7, 3.0, -1.02, -0.78, 0.9, 0.93, 'bronze_dark', 'fktlr')
    for a, b in ((2.7, -1.45), (2.86, -1.42)):
        H.box(m, a, a + 0.13, b, b + 0.2, 0.74, 0.765, 'timber', 'fktlr'); H.flat(m, a + 0.015, a + 0.115, b + 0.02, b + 0.18, 0.77, 'painted_black')
    for a, b in ((2.75, -1.2), (2.8, -1.17), (2.76, -1.14)):
        H.drum(m, a, b, 0.018, 0.018, 0.74, 0.755, 'bronze', 6)
    H.box(m, x1 - 0.26, x1 - 0.02, y0 + 0.1, y0 + 1.0, 1.6, 1.65, 'timber', 'fktbl')
    for j in range(3):
        H.jar(m, x1 - 0.15, y0 + 0.28 + 0.28 * j, 1.65, 0.28)
    # the bench for those who wait
    H.bench(m, 0.95, 2.75, y0 + 0.05, y0 + 0.5, 0.45, 'tufa')
    # a niche with a lamp that burns, a garland under it
    H.box(m, 1.55, 2.05, y0, y0 + 0.14, 1.5, 1.56, 'marble', 'ftblr')
    for a in (1.55, 1.99):
        H.box(m, a, a + 0.06, y0, y0 + 0.1, 1.56, 2.0, 'stucco_white', 'flr')
    H.box(m, 1.5, 2.1, y0, y0 + 0.12, 2.0, 2.06, 'painted_red', 'ftblr')
    H.drum(m, 1.72, y0 + 0.07, 0.04, 0.03, 1.56, 1.82, 'terracotta', 6)
    clay_lamp(p, 1.9, y0 + 0.07, 1.56, 0.5)
    p.hanging(1.4, -1.35, top - 0.01, 0.75, 1.6)
    # the corridor: a painted foot, red lines on white, garlands between the doors, two lamps
    c0, c1, d0, d1, _ = CORRIDOR
    T.floor(m, *CORRIDOR[:4], 'cocciopesto', 'cocciopesto', edge=0.1)
    doors = [DOOR(*r) for r in ROWS]
    T.dado(m, (c0, c1, d0, d1), 0.95, v['dado'], n=[D_HALL], r=doors, l=doors)
    for s in (-1, 1):
        x = s * (C - 0.012)
        for z in (2.56, 2.64):
            m.add([(x, d0, z), (x, d1, z), (x, d1, z + 0.025), (x, d0, z + 0.025)], (-s, 0, 0), 'painted_red')
        for (a, _), (_, b) in zip([(q[0], q[1]) for q in doors], [(q[0], q[1]) for q in doors][1:]):
            garland(m, x, -s, b + 0.3, a - 0.35, 2.3)
    p.hanging(0.0, -4.2, top - 0.01, 0.55, 1.6)
    p.hanging(0.0, -7.6, top - 0.01, 0.55, 1.6)
    for i in range(5):
        cell(p, i)
    ship(p)
    # the latrine at the end, behind its door: a bench with one seat, a jug
    lx0, lx1, ly0, ly1 = LATRINE[:4]
    T.floor(m, *LATRINE[:4], 'cocciopesto', 'cocciopesto', edge=0.1)
    H.latrine_seat(m, lx1 - 0.55, lx1, ly0, ly1, '-x', z=0.03, a=ly0 + 0.9, b=ly1 - 0.9, mat='tufa')
    H.jar(m, lx0 + 0.3, ly0 + 0.3, 0.05, 0.4)
    H.box(m, lx0 + 0.6, lx0 + 0.9, ly1 - 0.16, ly1, 1.4, 1.44, 'timber', 'fktblr')
    clay_lamp(p, lx0 + 0.75, ly1 - 0.1, 1.44, 0.6)
    # the lantern at the entrance, lit after dark
    x = D_STREET[1] + 0.1
    H.box(m, x + 0.07, x + 0.11, 0.0, 0.4, 2.32, 2.36, 'bronze_dark', 'fktblr')
    for z0, z1 in ((2.0, 2.04), (2.26, 2.32)):
        H.box(m, x, x + 0.18, 0.28, 0.46, z0, z1, 'bronze_dark', 'fktblr')
    for a in (0.0, 0.15):
        for b in (0.28, 0.43):
            H.box(m, x + a, x + a + 0.03, b, b + 0.03, 2.04, 2.26, 'bronze_dark', 'fklr')
    p.light(x + 0.09, 0.37, 2.14, 1.8, 1)


def people(p):
    """Way points and places for those who come in (world/bathers.js). They stay in the hall: nobody goes to the rooms."""
    D = lambda d: (d if p.e > 0 else 360 - d) % 360
    N = {'S': [0, 1.6, 0.03], 'D': p.at(0.0, -0.9, 0.09), 'H': p.at(1.2, -1.55, 0.09)}
    spot = lambda k, x, y, deg: dict(k=k, n='H', p=p.at(x, y, 0.09), h=D(deg), w=0, t='waiting')
    S = [spot('sit', 1.3, -2.48, 0), spot('sit', 1.95, -2.48, 0), spot('stand', 2.0, -1.1, 90), spot('stand', 0.7, -1.95, 60)]
    return dict(nodes=N, links=[['S', 'D'], ['D', 'H']], spots=S, doors=['S'], floor=FLOOR, bathers=0, clothed=2, radius=35, tavern=1, hush=1, hours=[15, 2], women=0,
                called=['Visitor', 'Somebody who came in from the street and is waiting in the hall.'], guests=[[15, 1], [18, 2], [21, 3], [24, 1]])


def main():
    for key, v in VARIANTS.items():
        name = 'K70_lupanar_' + key
        bpy.ops.wm.read_factory_settings(use_empty=True)
        exp = bpy.data.collections.new('export')
        bpy.context.scene.collection.children.link(exp)
        out, words = {}, []
        for part, make in (('_L0', shell), ('_L1', far), ('_inside', fittings), ('_rooms', rooms)):
            s = T.Sink()
            p = P.Place(s, v)
            p.key = key
            make(p)
            words += p.texts
            ob = T.make_object(name + part, s, exp)
            ob.data.calc_loop_triangles()
            out[part] = len(ob.data.loop_triangles)
            if part == '_inside':
                with open(os.path.join(HERE, name + '_inside.json'), 'w', encoding='utf-8') as f:
                    json.dump(dict(lamps=p.lamps, texts=words, drawings=DRAWINGS, people=people(p)), f, separators=(',', ':'))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'))
        bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, name + '.glb'), export_format='GLB', use_active_collection=True, export_yup=True, export_apply=True,
                                  export_materials='EXPORT', export_texcoords=False, export_normals=False, export_tangents=False, export_vertex_color='NONE',
                                  export_image_format='NONE', export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
        print('TRIS', name, out)


if __name__ == '__main__':
    main()
