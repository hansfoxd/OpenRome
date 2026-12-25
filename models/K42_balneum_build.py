"""K42 Balneum: the small neighbourhood bath, in three variants.

    blender --background --factory-startup --python models/K42_balneum_build.py

Builds K42_balneum_a, _b and _c, each with _L0, _L1, _inside (what stands in the rooms, loaded by the game when one comes
near) and _rooms (for the shading), and writes a .blend, a .glb and an _inside.json for each. The helpers come from the
Baths of Titus (MT_thermae_titi_build.py) and lm_halls.py.
Origin: the middle of the street front, on the ground; +Y is the street, the building runs back to Y -26. Its floor lies
FLOOR over the ground, so that one steps up from the footway.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import bpy
import lm_halls as H
import MT_thermae_titi_build as T

T.PALETTE.update(tile=0xb06a48, cocciopesto=0xb98a72)

# ---------------------------------------------------------------- dimensions, all estimates
HX, DEPTH, WALL, FLOOR = 9.0, 26.0, 0.6, 0.3
X = HX - WALL
ROOF, PARAPET, CEIL, SPRING = 5.0, 5.6, 4.2, 3.0      # flat roof over the front, its parapet; ceilings; where the vaults spring
# clear rooms: x0, x1, y0, y1, ceiling
HALL = (-X, -0.9, -6.0, -0.6, CEIL)
SHOP = (-0.3, X, -6.0, -0.6, CEIL)
DRESS = (-X, 2.2, -13.0, -6.6, CEIL)
COLD = (2.8, X, -13.0, -6.6, CEIL)
WARM = (-X, 2.2, -18.6, -13.6, SPRING + 2.5)
SWEAT = (2.8, X, -18.6, -13.6, 3.6)
HOT = (-X, 3.2, -25.4, -19.2, SPRING + 3.1)
FURNACE = (3.8, HX, -26.0, -19.2, 4.2)
# doors and windows: (from, to, sill, head[, round])
D_STREET, D_SHOP = (-5.5, -3.7, 0, 3.3, True), (1.2, 6.9, 0, 3.0)
D_HD, D_DC, D_DW, D_WS, D_WH = (-6.7, -5.1, 0, 2.7), (-10.7, -9.1, 0, 2.7), (-1.7, -0.1, 0, 2.6), (-16.75, -15.45, 0, 2.2), (-6.5, -4.9, 0, 2.6)
VARIANTS = {
    'a': dict(mirror=False, wall='stucco_ochre', base='painted_red', dado='painted_red', trim='travertine', front='parapet', jars='terracotta'),
    'b': dict(mirror=True, wall='stucco_white', base='painted_blue', dado='painted_blue', trim='travertine', front='gable', jars='bronze'),
    'c': dict(mirror=False, wall='brick', base='travertine', dado='marble_cipollino', trim='marble', front='porch', jars='terracotta'),
}


class Place:
    """The sink of one variant: lifted to the floor, and mirrored if it is. Lamps, steam and people go the same way."""
    def __init__(p, sink, v):
        p.v, p.e = v, -1 if v['mirror'] else 1
        up = H.Turned(sink, 0.0, 0.0, 0.0, FLOOR)
        p.m = H.Mirror(up) if v['mirror'] else up
        p.lamps, p.steam, p.air = [], [], []

    def at(p, x, y, z):
        return [round(p.e * x, 2), round(y, 2), round(z + FLOOR, 2)]

    def fill(p, room, z, amount):
        """Steam in a clear room up to z above its floor, as `air` in the Baths of Titus."""
        x0, x1, y0, y1 = room[:4]
        p.air.append([*sorted((round(p.e * x0, 2), round(p.e * x1, 2))), y0, y1, FLOOR, round(z + FLOOR, 2), amount])

    def lamp(p, x, y, h=1.6, glow=2.0):
        H.lampstand(p.m, x, y, h)
        p.lamps.append([*p.at(x, y, h + 0.06), glow])


def shell(p):
    m, v, W = p.m, p.v, H.wall
    white, out = 'stucco_white', v['wall']
    # the slab it stands on, down into the ground, and the step at the door
    H.box(m, -HX, HX, -DEPTH, 0.0, -1.8, 0.0, 'travertine', 'fklr')
    H.flat(m, -HX, HX, -DEPTH, 0.0, 0.0, 'travertine_paving')
    H.box(m, -5.8, -3.4, 0.0, 0.36, -0.9, -0.14, 'travertine', 'ftlr')
    # outer walls
    front = PARAPET + (0.5 if v['front'] == 'porch' else 0.0)
    W(m, 'x', -WALL, 0.0, -HX, HX, 0.0, front, [D_STREET, D_SHOP], white, out, trim=v['trim'], top='travertine', ends='ab', skin0=(-X, X), cuts0=(-0.6,), level=ROOF)
    for side in (-1, 1):
        c0, c1 = sorted((side * X, side * HX))
        m0, m1 = (out, white) if side < 0 else (white, out)
        inner = {'skin1' if side < 0 else 'skin0': (-13.3, -WALL), 'cuts1' if side < 0 else 'cuts0': (-6.3,), 'level': ROOF}
        W(m, 'y', c0, c1, -13.3, 0.0, 0.0, PARAPET, [], m0, m1, top='travertine', ends='a', **inner)
    hole = lambda yc: (yc - 0.95, yc + 0.95, 3.3, 5.0, True)
    W(m, 'y', -HX, -X, -DEPTH, -13.3, 0.0, 6.8, [hole(-22.3), hole(-16.1)], out, white, trim=v['trim'], top='travertine', ends='ab', skin1=(-25.4, -13.6), cuts1=(-18.9,))
    W(m, 'y', X, HX, -19.2, -13.3, 0.0, PARAPET, [], white, out, top='travertine', ends='a', skin0=(-18.6, -13.6), level=ROOF)
    W(m, 'x', -DEPTH, -25.4, -HX, 3.8, 0.0, SPRING + 0.4, [(c - 0.4, c + 0.4, 1.5, 2.8, True) for c in (-5.6, -3.4)], out, white, trim=v['trim'], ends='a', skin1=(-X, 3.2), level=SPRING)
    # walls between the rooms
    W(m, 'x', -6.6, -6.0, -X, X, 0.0, ROOF, [D_HD], white, white, cuts0=(2.5,), cuts1=(-0.6,))
    W(m, 'y', -0.9, -0.3, -6.0, -WALL, 0.0, ROOF, [], white, white)
    W(m, 'y', 2.2, 2.8, -13.0, -6.6, 0.0, ROOF, [D_DC], white, white)
    W(m, 'x', -13.6, -13.0, -X, X, 0.0, PARAPET, [D_DW], white, white, top='travertine', cuts0=(2.5,), cuts1=(2.5,), level=ROOF)
    W(m, 'y', 2.2, 2.8, -18.6, -13.6, 0.0, 6.2, [D_WS], white, white, top='travertine', level=ROOF)
    W(m, 'x', -19.2, -18.6, -X, X, 0.0, SPRING + 0.4, [D_WH], white, white, cuts0=(3.5,), cuts1=(2.5,), level=SPRING)
    W(m, 'y', 3.2, 3.8, -DEPTH, -18.6, 0.0, 6.8, [], white, out, top='travertine', ends='ab', skin0=(-25.4, -19.2), level=6.4)
    # the furnace room at the back, shut, with its chimney
    x0, x1, y0, y1, z = FURNACE
    H.box(m, x0, x1, y0, y1, 0.0, z, out, 'fklr')
    H.flat(m, x0, x1, y0, y1, z, 'tile')
    H.box(m, 5.2, 6.4, y0 - 0.06, y0, 0.0, 2.1, 'timber', 'ktlr')
    H.box(m, 7.0, 8.0, -23.0, -22.0, z, 8.0, 'brick', 'fklr')
    H.box(m, 6.9, 8.1, -23.1, -21.9, 8.0, 8.2, 'travertine', 'fktblr')
    # ceilings and roofs
    for r in (HALL, SHOP, DRESS, COLD):
        H.flat(m, *r[:4], r[4], white, -1)
    H.flat(m, -X, X, -13.0, -WALL, ROOF, 'cocciopesto')
    # unseen skins just under the roofs, facing down: only a face turned from the sun casts its shadow, and the ceilings alone
    # are too near the tops of the walls to keep the sun off them
    H.flat(m, -X, X, -13.0, -WALL, ROOF - 0.02, white, -1)
    H.barrel(m, -HX, 2.8, -16.1, 3.05, SPRING, white, True, 6)
    H.barrel(m, -HX, 3.8, -22.3, 3.65, SPRING, white, True, 6)
    H.barrel(m, -HX, 2.8, -16.1, 3.1, SPRING, 'tile', False)
    H.barrel(m, -X, 2.2, -16.1, 2.5, SPRING, white, True)
    H.barrel(m, -HX, 3.8, -22.3, 3.7, SPRING, 'tile', False)
    H.barrel(m, -X, 3.2, -22.3, 3.1, SPRING, white, True)
    cx, cy = 5.6, -16.1
    H.pierced(m, *SWEAT[:4], cx, cy, 2.1, SWEAT[4], white, -1, 16)
    H.dome(m, cx, cy, 2.1, SWEAT[4], 1.8, 0, white, True, 16, 3)
    H.pierced(m, 2.8, X, -19.2, -13.6, cx, cy, 2.4, ROOF, 'cocciopesto', 1, 16)
    H.dome(m, cx, cy, 2.42, ROOF, 1.1, 0, 'terracotta', False, 16, 3)
    street_front(p)


def street_front(p):
    """What makes the three differ on the street."""
    m, v = p.m, p.v
    base, trim = v['base'], v['trim']
    d = 0.06
    for a, b in ((-HX, D_STREET[0] - 0.3), (D_STREET[1] + 0.3, D_SHOP[0] - 0.3), (D_SHOP[1] + 0.3, HX)):   # painted foot of the wall
        H.box(m, a, b, 0.0, d, -1.0, 1.2, base, 'ftlr')
    for a, b, h in ((D_STREET[0], D_STREET[1], 2.4), (D_SHOP[0], D_SHOP[1], 3.0)):                      # door posts
        for x in (a - 0.3, b):
            H.box(m, x, x + 0.3, 0.0, 0.1, -0.9, h, trim, 'ftlr')
    H.box(m, D_SHOP[0] - 0.3, D_SHOP[1] + 0.3, 0.0, 0.14, 3.0, 3.3, 'timber', 'ftblr')
    H.box(m, D_STREET[0] - 0.5, D_STREET[1] + 0.5, 0.0, 0.16, 3.62, 3.8, trim, 'ftblr')
    if v['front'] == 'parapet':
        H.box(m, -HX, HX, 0.0, 0.22, 4.75, 5.0, trim, 'ftblr')
    elif v['front'] == 'gable':          # a low pediment over the whole front
        H.box(m, -HX - 0.15, HX + 0.15, -0.6, 0.3, PARAPET, PARAPET + 0.25, trim, 'fktblr')
        z0, z1 = PARAPET + 0.25, PARAPET + 2.3
        for y, k in ((0.0, 1), (-0.6, -1)):
            m.add([(-HX, y, z0), (HX, y, z0), (0, y, z1)], (0, k, 0), v['wall'])
        for sx in (-1, 1):
            m.add([(sx * (HX + 0.2), 0.3, z0), (0, 0.3, z1 + 0.05), (0, -0.8, z1 + 0.05), (sx * (HX + 0.2), -0.8, z0)], (sx * 0.25, 0, 1), 'tile')
            m.add([(sx * (HX + 0.2), 0.3, z0 - 0.14), (0, 0.3, z1 - 0.09), (0, 0.3, z1 + 0.05), (sx * (HX + 0.2), 0.3, z0)], (0, 1, 0), trim)
            m.add([(sx * (HX + 0.2), 0.3, z0 - 0.14), (0, 0.3, z1 - 0.09), (0, -0.8, z1 - 0.09), (sx * (HX + 0.2), -0.8, z0 - 0.14)], (sx * -0.25, 0, -1), trim)
            m.add([(sx * (HX + 0.2), -0.8, z0 - 0.14), (0, -0.8, z1 - 0.09), (0, -0.8, z1 + 0.05), (sx * (HX + 0.2), -0.8, z0)], (0, -1, 0), trim)
    else:                                # a small tiled roof on brackets over the door and the shop
        for a, b in ((-6.4, -2.8), (0.6, 7.5)):
            m.add([(a, 0.0, 4.3), (b, 0.0, 4.3), (b, 1.0, 3.85), (a, 1.0, 3.85)], (0, 0.4, 1), 'tile')
            m.add([(a, 0.0, 4.2), (b, 0.0, 4.2), (b, 1.0, 3.75), (a, 1.0, 3.75)], (0, -0.4, -1), 'timber')
            m.add([(a, 1.0, 3.75), (b, 1.0, 3.75), (b, 1.0, 3.85), (a, 1.0, 3.85)], (0, 1, 0), 'timber')
            for x, k in ((a, -1), (b, 1)):
                m.add([(x, 0.0, 4.2), (x, 1.0, 3.75), (x, 1.0, 3.85), (x, 0.0, 4.3)], (k, 0, 0), 'timber')
            for x in (a + 0.25, b - 0.35):
                H.box(m, x, x + 0.1, 0.0, 0.8, 3.72, 3.84, 'timber', 'fblr')
        H.box(m, -HX, HX, 0.0, 0.18, 5.3, 5.55, 'travertine', 'ftblr')


def far(p):
    m, v = p.m, p.v
    H.box(m, -HX, HX, -13.3, 0.0, -1.8, ROOF, v['wall'], 'fklr', None)
    H.flat(m, -HX, HX, -13.3, 0.0, ROOF, 'cocciopesto')
    H.box(m, -HX, HX, -DEPTH, -13.3, -1.8, SPRING + 0.4, v['wall'], 'klr')
    H.barrel(m, -HX, 2.8, -16.1, 3.1, SPRING, 'tile', False, 4)
    H.barrel(m, -HX, 3.8, -22.3, 3.7, SPRING, 'tile', False, 4)
    H.flat(m, 2.8, HX, -DEPTH, -13.3, SPRING + 0.4, 'cocciopesto')
    H.box(m, D_SHOP[0], D_SHOP[1], 0.0, 0.02, 0.0, 3.0, 'sewer_dark', 'f')
    H.box(m, D_STREET[0], D_STREET[1], 0.0, 0.02, 0.0, 3.0, 'sewer_dark', 'f')


def rooms(p):
    e = 0.06
    doors = ((-5.5, -3.7, -0.6, 0.0, 3.3), (1.2, 6.9, -0.6, 0.0, 3.0), (*D_HD[:2], -6.6, -6.0, 2.7), (2.2, 2.8, *D_DC[:2], 2.7), (*D_DW[:2], -13.6, -13.0, 2.6),
             (2.2, 2.8, *D_WS[:2], 2.2), (*D_WH[:2], -19.2, -18.6, 2.6))
    for x0, x1, y0, y1, z in (HALL, SHOP, DRESS, COLD, WARM, (*SWEAT[:4], 5.4), HOT, *doors):
        H.box(p.m, x0 - e, x1 + e, y0 - e, y1 + e, -0.02, z + e, 'travertine', 'fkbtlr')


def fittings(p):
    m, v, red = p.m, p.v, p.v['dado']
    # entrance hall: the keeper's table, a bench
    T.floor(m, *HALL[:4], 'mosaic', v['base'] if v['base'] != 'travertine' else 'terracotta', 'marble', 2.2)
    T.dado(m, HALL, 1.4, red, n=[D_STREET], k=[D_HD])
    H.box(m, -3.0, -1.6, -3.6, -2.9, 0.84, 0.92, 'timber', 'fktblr')
    for x in (-2.95, -1.8):
        H.box(m, x, x + 0.13, -3.55, -2.95, 0.05, 0.85, 'timber', 'fklr')
    H.box(m, -2.0, -1.7, -3.4, -3.1, 0.92, 1.1, 'bronze', 'fktlr')
    H.bench(m, -8.35, -7.75, -4.9, -1.5, mat='timber')
    T.statue(m, -1.5, -5.4, 0, 0.9, 1.1, 0.3)
    p.lamp(-3.3, -5.5)
    # the shop: a counter with jars let into it, shelves, something hot
    T.floor(m, *SHOP[:4], 'terracotta', 'travertine')
    H.box(m, 1.3, 5.4, -1.6, -0.9, 0.0, 0.95, v['base'], 'fklr')
    H.box(m, 1.25, 5.45, -1.65, -0.85, 0.95, 1.05, 'marble', 'fktblr')
    H.box(m, 1.3, 1.95, -3.4, -1.6, 0.0, 0.95, v['base'], 'klr')
    H.box(m, 1.25, 2.0, -3.45, -1.65, 0.95, 1.05, 'marble', 'ktblr')
    for x in (2.6, 3.5, 4.4):
        H.flat(m, x - 0.22, x + 0.22, -1.47, -1.03, 1.065, 'sewer_dark')
    for k in range(3):
        H.drum(m, 1.62, -2.1 - 0.45 * k, 0.17, 0.1, 1.05, 1.15, 'stucco_ochre', 6)
    for z in (1.3, 1.9, 2.5):
        H.box(m, 2.4, 7.6, -5.95, -5.55, z, z + 0.05, 'timber', 'ftblr')
        for k in range(8):
            if (k * 5 + int(z * 10)) % 4:
                H.jar(m, 2.8 + 0.62 * k, -5.75, z + 0.05, 0.3 + 0.05 * (k % 3), v['jars'] if k % 3 else 'terracotta')
    for x in (6.4, 7.1, 7.8):
        H.jar(m, x, -5.0, 0.05, 0.9)
    H.bench(m, 7.75, 8.35, -4.4, -1.6, mat='timber')
    p.lamp(5.9, -4.7)
    # changing room: shelves for the clothes over the benches
    T.floor(m, *DRESS[:4], 'mosaic', 'marble', 'marble_cipollino', 1.9)
    T.dado(m, DRESS, 1.1, red, n=[D_HD], k=[D_DW], r=[D_DC])
    for x0, x1, y, k in ((-4.5, 1.8, -6.6, -1), (-8.1, -2.4, -13.0, 1)):
        H.lockers(m, x0, x1, y, 0.4, k, seed=int(x0 * 7 + y * 3) & 0xffff)
        ya, yb = sorted((y + k * 0.05, y + k * 0.65))
        H.bench(m, x0, x1, ya, yb, mat='timber' if v['front'] == 'porch' else 'marble')
    p.lamp(-7.9, -9.8)
    p.lamp(1.7, -12.4)
    # cold room: a plunge in the corner, a basin
    T.floor(m, *COLD[:4], 'marble', v['base'] if v['base'] != 'travertine' else 'marble_cipollino')
    T.dado(m, COLD, 1.8, 'painted_blue', l=[D_DC])
    H.plunge(m, 5.0, X, -13.0, -9.2, 'lf')
    H.basin(m, 7.3, -7.6, 0.6, 'marble', 0.95)
    p.lamp(3.3, -12.4)
    # warm room: benches and a brazier
    T.floor(m, *WARM[:4], 'mosaic', 'terracotta', 'marble', 1.8)
    T.dado(m, WARM, 1.5, red, n=[D_DW], k=[D_WH], r=[D_WS])
    H.bench(m, -8.1, -2.3, -14.25, -13.65)
    H.bench(m, -4.3, 1.9, -18.55, -17.95)
    H.box(m, -3.6, -2.4, -16.5, -15.7, 0.35, 0.75, 'bronze', 'fkblr')
    H.flat(m, -3.6, -2.4, -16.5, -15.7, 0.7, 'lampGlow')
    for x in (-3.55, -2.45):
        for y in (-16.45, -15.75):
            H.box(m, x - 0.06, x + 0.06, y - 0.06, y + 0.06, 0.05, 0.36, 'bronze_dark', 'fklr')
    p.lamps.append([*p.at(-3.0, -16.1, 0.8), 2.6])
    p.lamp(-7.9, -18.0)
    # sweating room: benches on three sides under the little dome
    T.floor(m, *SWEAT[:4], 'terracotta', 'marble')
    T.dado(m, SWEAT, 0.9, red, l=[D_WS])
    H.bench(m, 3.2, 7.7, -14.3, -13.65)
    H.bench(m, 3.2, 7.7, -18.55, -17.9)
    H.bench(m, 7.7, 8.35, -18.55, -13.65)
    p.steam.append([*p.at(5.6, -16.1, 0.5), 0.6])
    p.fill(SWEAT, 5.4, 1.5)
    p.fill(WARM, 5.4, 0.5)
    p.lamp(3.2, -17.4)
    # hot room: the hot pool across one end, a basin at the other
    T.floor(m, *HOT[:4], 'marble', 'marble_cipollino', 'painted_red', 2.0)
    T.dado(m, HOT, 1.4, 'marble_cipollino', n=[D_WH])
    H.plunge(m, 0.2, 3.2, -25.4, -19.2, 'l')
    H.basin(m, -7.1, -23.9, 0.75, 'marble', 0.95)
    H.bench(m, -5.6, -0.7, -25.35, -24.75)
    H.bench(m, -4.3, -0.9, -19.85, -19.25)
    p.steam += [[*p.at(1.8, -23.6, 0.6), 1.0], [*p.at(1.8, -20.8, 0.6), 1.0]]
    p.fill(HOT, 6.0, 1.5)
    p.lamp(-8.0, -20.2)
    p.lamp(-0.6, -24.2)


def people(p):
    """Way points, ways and places for world/bathers.js, as in the Baths of Titus. `c` 1: a place to undress and dress."""
    N, S = {}, []
    for k, x, y in (('H', -4.6, -2.0), ('Hd', -5.9, -4.9), ('A', -5.9, -8.1), ('Am', -3.0, -9.9), ('Ad', 0.9, -9.9), ('F', 4.0, -9.9), ('Fb', 4.2, -8.0), ('Aw', -0.9, -11.6), ('W', -0.9, -15.0),
                    ('Wm', -1.2, -17.0), ('Ws', 1.3, -16.1), ('L', 3.6, -16.1), ('Lm', 5.4, -16.1), ('Wh', -5.7, -17.1), ('C', -5.7, -20.6), ('Cm', -3.2, -22.3)):
        N[k] = p.at(x, y, 0.09)
    N['S'] = [round(p.e * -4.6, 2), 1.3, 0.28]
    L = [[a, b] for w in (('S', 'H', 'Hd', 'A', 'Am', 'Ad', 'F', 'Fb'), ('Am', 'Aw', 'W', 'Wm', 'Ws', 'L', 'Lm'), ('Wm', 'Wh', 'C', 'Cm'), ('A', 'Am')) for a, b in zip(w, w[1:])]
    D = lambda d: (d if p.e > 0 else 360 - d) % 360

    def spot(k, at, x, y, deg, wet, z=0.09, via=None, c=0):
        q = dict(k=k, n=at, p=p.at(x, y, z), h=D(deg), w=wet)
        if via: q['via'] = p.at(*via)
        if c: q['c'] = 1
        S.append(q)
    for x in (-3.6, -1.6, 0.6):
        spot('sit', 'Am', x, -7.0, 180, 1 if x < 0 else 0, c=1)
    for x in (-7.2, -5.2, -3.4):
        spot('sit', 'Am', x, -12.6, 0, 1, c=1)
    spot('stand', 'Am', -1.0, -8.2, 330, 1, c=1)
    spot('pool', 'F', 6.4, -11.8, 300, 1, -0.52, (5.2, -10.6, 0.58)); spot('pool', 'F', 7.4, -10.6, 270, 1, -0.52, (5.2, -10.6, 0.58))
    spot('stand', 'Fb', 6.3, -7.6, 90, 1)
    for x in (-7.0, -5.4, -3.6):
        spot('sit', 'Wh', x, -14.05, 180, 1)
    for x in (-3.4, -0.4, 1.0):
        spot('sit', 'Wm', x, -18.15, 0, 1)
    spot('sit', 'Lm', 4.6, -14.05, 180, 1); spot('sit', 'Lm', 6.2, -18.15, 0, 1); spot('sit', 'Lm', 7.95, -16.4, 270, 1)
    for x in (-4.6, -2.4):
        spot('sit', 'Cm', x, -24.95, 0, 1)
    spot('sit', 'Cm', -2.6, -19.65, 180, 1)
    spot('stand', 'C', -6.0, -23.4, 230, 1)
    spot('pool', 'Cm', 2.0, -21.0, 250, 1, -0.52, (0.45, -22.3, 0.58)); spot('pool', 'Cm', 2.2, -23.8, 290, 1, -0.52, (0.45, -22.3, 0.58))
    # in their clothes: the hall
    spot('sit', 'H', -7.95, -2.4, 90, 0); spot('sit', 'H', -7.95, -4.0, 90, 0); spot('stand', 'H', -3.9, -3.6, 100, 0); spot('stand', 'H', -2.4, -1.6, 250, 0)
    return dict(nodes=N, links=L, spots=S, doors=['S'], floor=FLOOR, bathers=11, clothed=3, radius=55)


def main():
    for key, v in VARIANTS.items():
        name = 'K42_balneum_' + key
        bpy.ops.wm.read_factory_settings(use_empty=True)
        exp = bpy.data.collections.new('export')
        bpy.context.scene.collection.children.link(exp)
        out = {}
        for part, make in (('_L0', shell), ('_L1', far), ('_inside', fittings), ('_rooms', rooms)):
            s = T.Sink()
            p = Place(s, v)
            make(p)
            ob = T.make_object(name + part, s, exp)
            ob.data.calc_loop_triangles()
            out[part] = len(ob.data.loop_triangles)
            if part == '_inside':
                with open(os.path.join(HERE, name + '_inside.json'), 'w', encoding='utf-8') as f:
                    json.dump(dict(lamps=p.lamps, steam=p.steam, air=p.air, people=people(p)), f, separators=(',', ':'))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'))
        bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, name + '.glb'), export_format='GLB', use_active_collection=True, export_yup=True, export_apply=True,
                                  export_materials='EXPORT', export_texcoords=False, export_normals=False, export_tangents=False, export_vertex_color='NONE',
                                  export_image_format='NONE', export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
        print('TRIS', name, out)


if __name__ == '__main__':
    main()
