"""K49 Popina: the cook-shop with tables one can walk into, in three variants.

    blender --background --factory-startup --python models/K49_popina_build.py

Builds K49_popina_a, _b and _c, each with _L0, _L1, _inside (what stands in the rooms, loaded by the game when one comes
near) and _rooms (for the shading), and writes a .blend, a .glb and an _inside.json for each. The helpers come from the Baths
of Titus (MT_thermae_titi_build.py), lm_halls.py and the house of K45.
Origin: the middle of the street front, on the ground; +Y is the street, the house runs back to Y -11.9. The popina has the
ground floor: a bar room with a counter on the street, behind it the room of the dice players and the kitchen. Over it lie
one to three floors of rented rooms, which are shut.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import bpy
import lm_halls as H
import MT_thermae_titi_build as T
import K45_house_gathering_build as K

T.PALETTE.update(tile_weathered=0x9a6a52, cocciopesto=0xb98a72, plaster_grey=0xb3aa98, plaster_cream=0xd9ccb0, plaster_ochre_faded=0xc8b07e, plaster_soot=0x8a7f70,
                 painted_red_faded=0xb5654f, wood_weathered=0x8a7050, shadow=0x2b2622, tufa=0x9c8a68, brick_old=0x8f5a44, hemp=0x9b8a62, painted_black=0x2f2a28,
                 painted_green=0x5f7a58, skinMid=0xc08a62, hairDark=0x3a2d24, woolOchre=0xb8893c, woolBlue=0x4f6478, woolGreen=0x66704a, woolWhite=0xe8e0cc, lampGlow=0xff9d4a, marble_giallo=0xd8b765, marble_pavonazzetto=0xa890a8, leatherDark=0x4a3524)

# ---------------------------------------------------------------- dimensions, all estimates
HX, DEPTH, WALL, FLOOR = 5.2, 11.9, 0.45, 0.15
X = HX - WALL
CEIL, GROUND, STOREY, PITCH = 3.5, 3.9, 3.0, 0.36
BAR = (-X, X, -7.2, -WALL, CEIL)
DICE = (-X, 1.4, -11.45, -7.6, 3.0)
KITCHEN = (1.8, X, -11.45, -7.6, 3.0)
# doors and windows: (from, to, sill, head)
D_STREET, D_COUNTER = (-4.2, -2.4, 0, 2.7), (-1.7, 2.9, 0, 2.7)
D_DICE, D_KITCHEN = (-4.4, -3.2, 0, 2.2), (3.75, 4.65, 0, 2.2)
IN, TRIM = 'plaster_cream', 'wood_weathered'
VARIANTS = {
    'a': dict(mirror=False, floors=3, wall='plaster_ochre_faded', base='painted_red_faded', dado='painted_red', counter='painted_red', awning='painted_red', sign='rooster', balcony=True,
              name=['AD GALLVM', 'POPINA'], en='At the Rooster. Eating house.'),
    'b': dict(mirror=True, floors=2, wall='brick_old', base='tufa', dado='painted_red', counter='painted_green', awning='painted_green', sign='wheel', balcony=False,
              name=['AD QVADRIGAM', 'POPINA'], en='At the Four-Horse Chariot. Eating house.'),
    'c': dict(mirror=False, floors=1, wall='plaster_grey', base='tufa', dado='painted_blue', counter='brick_old', awning='hemp', sign='dolphin', balcony=False,
              name=['AD DELPHINVM', 'POPINA'], en='At the Dolphin. Eating house.'),
}


class Place:
    """The sink of one variant: lifted to the floor, and mirrored if it is. Lamps, words, steam and people go the same way."""
    def __init__(p, sink, v):
        p.v, p.e = v, -1 if v['mirror'] else 1
        up = H.Turned(sink, 0.0, 0.0, 0.0, FLOOR)
        p.m = H.Mirror(up) if v['mirror'] else up
        p.lamps, p.steam, p.texts = [], [], []
        p.eaves = GROUND + STOREY * v['floors']

    def at(p, x, y, z):
        return [round(p.e * x, 3), round(y, 3), round(z + FLOOR, 3)]

    def light(p, x, y, z, glow, dusk=0):
        p.lamps.append([*p.at(x, y, z), glow] + ([1] if dusk else []))

    def hanging(p, x, y, top, drop, glow, dusk=0):
        """A bronze lamp on a chain under a ceiling at `top`."""
        z = top - drop
        H.box(p.m, x - 0.012, x + 0.012, y - 0.012, y + 0.012, z + 0.1, top, 'bronze_dark', 'fklr')
        H.drum(p.m, x, y, 0.05, 0.13, z, z + 0.06, 'bronze', 8)
        H.drum(p.m, x, y, 0.13, 0.03, z + 0.06, z + 0.12, 'bronze', 8)
        p.light(x, y, z + 0.14, glow, dusk)

    def text(p, k, la, en, x, y, z, o, w, h, **more):
        p.texts.append(dict(at=p.at(x, y, z), o=[p.e * o[0], o[1]], w=w, h=h, entry=dict(k=k, la=la, en=en, **more)))


def roof(m, z, under=True, over=0.4):
    """A gable roof along X with its eaves at z; the gables are wall."""
    y0, y1, t, e, wall = -DEPTH, 0.0, 0.12, HX, 'plaster_grey'
    ym, zr, lo = (y0 + y1) / 2, z + PITCH * (y1 - y0) / 2, z - PITCH * over
    for a, k in ((y0 - over, -1), (y1 + over, 1)):
        m.add([(-e, a, lo + t), (e, a, lo + t), (e, ym, zr + t), (-e, ym, zr + t)], (0, k * PITCH, 1), 'tile_weathered')
        if under:
            m.add([(-e, a, lo), (e, a, lo), (e, ym, zr), (-e, ym, zr)], (0, -k * PITCH, -1), 'timber')
            m.add([(-e, a, lo), (e, a, lo), (e, a, lo + t), (-e, a, lo + t)], (0, k, 0), 'tile_weathered')
            for s in (-1, 1):
                m.add([(s * e, a, lo), (s * e, ym, zr), (s * e, ym, zr + t), (s * e, a, lo + t)], (s, 0, 0), 'tile_weathered')
    for s in (-1, 1):
        m.add([(s * (e - 0.03), y0, z), (s * (e - 0.03), y1, z), (s * (e - 0.03), ym, zr)], (s, 0, 0), wall)
        if under:
            m.add([(s * (e - 0.2), y0, z), (s * (e - 0.2), y1, z), (s * (e - 0.2), ym, zr)], (-s, 0, 0), wall)


def poly(m, P, pts, look, mat):
    """A flat painted shape on a wall, a fan of triangles from its first point (so it must be seen whole from there)."""
    for a, b in zip(pts[1:], pts[2:]):
        m.add([P(*pts[0]), P(*a), P(*b)], look, mat)


def shell(p):
    m, v, W, out = p.m, p.v, H.wall, p.v['wall']
    ev = p.eaves
    H.box(m, -HX, HX, -DEPTH, 0.0, -1.4, 0.0, 'tufa', 'fklr')
    H.flat(m, -HX, HX, -DEPTH, 0.0, 0.0, 'cocciopesto')
    # the outer walls of the ground floor
    W(m, 'x', -WALL, 0.0, -HX, HX, 0.0, GROUND, [D_STREET, D_COUNTER], IN, out, trim=TRIM, skin0=(-X, X), level=CEIL)
    W(m, 'x', -DEPTH, DICE[2], -HX, HX, 0.0, GROUND, [(-2.2, -1.4, 1.9, 2.6)], out, IN, trim=TRIM, skin1=(-X, X), cuts1=(1.6,), level=3.0)
    W(m, 'y', -HX, -X, -DEPTH, 0.0, 0.0, GROUND, [], out, IN, skin1=(DICE[2], -WALL), cuts1=(-7.4,), level=3.0)
    W(m, 'y', X, HX, -DEPTH, 0.0, 0.0, GROUND, [], IN, out, skin0=(DICE[2], -WALL), cuts0=(-7.4,), level=3.0)
    # between the rooms
    W(m, 'x', -7.6, -7.2, -X, X, 0.0, CEIL + 0.1, [D_DICE, D_KITCHEN], IN, IN, trim=TRIM, cuts0=(1.6,), level=3.0)
    W(m, 'y', 1.4, 1.8, DICE[2], -7.6, 0.0, 3.1, [], IN, 'plaster_soot')
    for r in (BAR, DICE, KITCHEN):
        H.flat(m, *r[:4], r[4], IN if r is not KITCHEN else 'plaster_soot', -1)
    # an unseen skin that faces down over the ceilings, to cast the shadow (see K45)
    H.flat(m, -HX, HX, -DEPTH, 0.0, GROUND, IN, -1)
    # the rented floors above: shut windows with the dark behind them
    n = v['floors']
    xs = (-3.6, -1.2, 1.2, 3.6)
    front = [(x - 0.42, x + 0.42, GROUND + STOREY * k + 0.9, GROUND + STOREY * k + 2.05) for k in range(n) for x in xs]
    if v['balcony']:
        front[1] = (-1.65, -0.75, GROUND + 0.1, GROUND + 2.15)
    back = [(x - 0.36, x + 0.36, GROUND + STOREY * k + 1.0, GROUND + STOREY * k + 1.9) for k in range(n) for x in (-2.6, 1.8)]
    for k in range(n):
        z0, z1 = GROUND + STOREY * k, GROUND + STOREY * (k + 1)
        K.face_x(m, 0.0, 1, -HX, HX, z0, z1, [w for w in front if z0 <= w[2] < z1], out)
        K.face_x(m, -DEPTH, -1, -HX, HX, z0, z1, [w for w in back if z0 <= w[2] < z1], out)
    for s in (-1, 1):
        H.pane(m, lambda u, z: (s * HX, u, z), (s, 0, 0), -DEPTH, 0.0, GROUND, ev, [], out)
        H.pane(m, lambda u, z: (s * (HX - 0.2), u, z), (-s, 0, 0), -DEPTH + 0.2, -0.2, GROUND, ev, [], out)
    roof(m, ev)
    # the chimney over the hearth
    H.box(m, 3.9, 4.5, -10.6, -10.0, ev, ev + 2.1, 'brick_old', 'fklr')
    H.box(m, 3.82, 4.58, -10.68, -9.92, ev + 2.1, ev + 2.25, 'tufa', 'fktblr')
    street_front(p)


def street_front(p):
    m, v = p.m, p.v
    f = (0, 1, 0)
    # the painted foot of the wall, the timber lintels, the door to the stair of the rented rooms
    for a, b in ((-HX, D_STREET[0]), (D_STREET[1], D_COUNTER[0]), (D_COUNTER[1], 3.75), (4.75, HX)):
        H.box(m, a, b, 0.0, 0.05, -1.0, 1.05, v['base'], 'ftlr')
    for a, b in ((D_STREET[0] - 0.2, D_STREET[1] + 0.2), (D_COUNTER[0] - 0.2, D_COUNTER[1] + 0.2)):
        H.box(m, a, b, 0.0, 0.07, 2.7, 2.95, 'timber', 'ftblr')
    K.plank_door(m, 3.8, 4.7, 0.0, 1, 2.2)
    H.box(m, 3.7, 4.8, 0.0, 0.08, 2.2, 2.38, TRIM, 'ftblr')
    # the street door stands open against the side wall
    H.box(m, -X + 0.02, -X + 0.08, -2.05, -0.5, 0.02, 2.55, 'timber', 'fktr')
    # a stone bench beside the door, for those who wait or cannot go home yet
    H.box(m, 2.98, 3.68, 0.05, 0.5, -0.9, 0.42, 'tufa', 'ftlr')
    # the awning over the counter: a cloth on two poles from the wall
    a, b, z0, z1, d = D_COUNTER[0] - 0.15, D_COUNTER[1] + 0.15, 3.42, 2.72, 1.25
    k = 6
    for i in range(k):
        x0, x1 = a + (b - a) * i / k, a + (b - a) * (i + 1) / k
        c = v['awning'] if i % 2 == 0 else 'cloth'
        m.add([(x0, 0.03, z0), (x1, 0.03, z0), (x1, d, z1), (x0, d, z1)], (0, 0.5, 1), c)
        m.add([(x0, 0.03, z0 - 0.02), (x1, 0.03, z0 - 0.02), (x1, d, z1 - 0.02), (x0, d, z1 - 0.02)], (0, -0.5, -1), c)
        m.add([(x0, d, z1 - 0.24), (x1, d, z1 - 0.24), (x1, d, z1), (x0, d, z1)], f, c)
        m.add([(x0, d - 0.02, z1 - 0.24), (x1, d - 0.02, z1 - 0.24), (x1, d - 0.02, z1), (x0, d - 0.02, z1)], (0, -1, 0), c)
    if v['balcony']:   # a timber balcony along the first floor, as on the Via di Diana at Ostia
        z = GROUND
        H.box(m, -4.4, 2.0, 0.0, 1.0, z - 0.02, z + 0.1, 'timber', 'ftblr')
        for x in (-4.2, -2.2, -0.2, 1.7):
            H.box(m, x, x + 0.16, 0.0, 0.85, z - 0.22, z - 0.02, 'timber', 'fblr')
        H.box(m, -4.4, 2.0, 0.93, 1.0, z + 0.95, z + 1.03, TRIM, 'fktblr')
        for i in range(17):
            x = -4.38 + 0.395 * i
            H.box(m, x, x + 0.05, 0.94, 0.99, z + 0.1, z + 0.95, TRIM, 'fklr')
        for x in (-4.4, 1.94):
            H.box(m, x, x + 0.06, 0.0, 0.93, z + 0.95, z + 1.03, TRIM, 'tblr')
    sign(p)
    # words on the street: the name, the prices, a painted notice
    p.text('s', v['name'], v['en'], -3.3, 0.02, 3.3, (0, 1), 1.9, 0.42)


def sign(p):
    """The painted sign on the pier between the door and the counter: a white field with what the house is called after."""
    m, v, f = p.m, p.v, (0, 1, 0)
    cx, cz = -2.05, 1.72
    P = lambda u, z: (cx + u, 0.03, cz + z)
    Q = lambda u, z: (cx + u, 0.045, cz + z)
    R = lambda u, z: (cx + u, 0.06, cz + z)
    poly(m, P, [(-0.32, -0.34), (0.32, -0.34), (0.32, 0.34), (-0.32, 0.34)], f, 'stucco_white')
    if v['sign'] == 'rooster':
        poly(m, Q, [(0.02, -0.12), (0.12, 0.0), (0.12, 0.17), (0.02, 0.15), (-0.06, 0.02), (-0.16, 0.04), (-0.14, -0.08), (-0.06, -0.14)], f, 'painted_red')
        poly(m, R, [(0.05, 0.12), (0.14, 0.1), (0.13, 0.22), (0.06, 0.22)], f, 'marble_giallo')
        poly(m, Q, [(0.13, 0.18), (0.21, 0.16), (0.13, 0.13)], f, 'marble_giallo')
        poly(m, Q, [(0.05, 0.22), (0.13, 0.22), (0.14, 0.29), (0.1, 0.26), (0.07, 0.3), (0.04, 0.26)], f, 'painted_red')
        for a, b in (((-0.12, 0.0), (-0.26, 0.16)), ((-0.13, -0.02), (-0.29, 0.06)), ((-0.12, -0.05), (-0.27, -0.05))):
            K.stroke(m, Q, [a, b], 0.06, 'painted_green', f)
        for u in (-0.02, 0.05):
            K.stroke(m, Q, [(u, -0.12), (u, -0.27), (u + 0.08, -0.28)], 0.02, 'marble_giallo', f)
    elif v['sign'] == 'wheel':
        import math
        ring = [(0.24 * math.cos(math.pi * i / 6), 0.24 * math.sin(math.pi * i / 6)) for i in range(13)]
        K.stroke(m, Q, ring, 0.05, 'painted_red', f)
        for i in range(4):
            u, z = ring[i * 3]
            K.stroke(m, Q, [(u * 0.9, z * 0.9), (u * 0.1, z * 0.1)], 0.035, 'painted_red', f)
        poly(m, R, [(-0.06, -0.06), (0.06, -0.06), (0.06, 0.06), (-0.06, 0.06)], f, 'painted_black')
    else:
        poly(m, Q, [(0.06, 0.01), (0.27, 0.0), (0.2, 0.1), (0.08, 0.16), (-0.06, 0.14), (-0.03, 0.02)], f, 'painted_blue')
        poly(m, Q, [(-0.03, 0.02), (-0.06, 0.14), (-0.16, 0.04), (-0.21, -0.1), (-0.13, -0.05)], f, 'painted_blue')
        poly(m, Q, [(-0.2, -0.08), (-0.29, -0.06), (-0.26, -0.18), (-0.19, -0.23), (-0.16, -0.12)], f, 'painted_blue')
        poly(m, Q, [(0.0, 0.14), (-0.08, 0.24), (-0.1, 0.12)], f, 'painted_blue')
        for z in (-0.22, -0.28):
            K.stroke(m, Q, [(-0.12, z), (-0.02, z + 0.03), (0.08, z), (0.18, z + 0.03), (0.28, z)], 0.02, 'painted_blue', f)
    H.box(m, cx - 0.35, cx + 0.35, 0.0, 0.06, cz + 0.34, cz + 0.38, 'timber', 'ftblr')
    H.box(m, cx - 0.35, cx + 0.35, 0.0, 0.06, cz - 0.38, cz - 0.34, 'timber', 'ftblr')


def far(p):
    m, v = p.m, p.v
    H.box(m, -HX, HX, -DEPTH, 0.0, -1.4, p.eaves, v['wall'], 'fklr')
    roof(m, p.eaves, under=False)
    for d in (D_STREET, D_COUNTER):
        H.box(m, d[0], d[1], 0.0, 0.02, 0.0, d[3], 'sewer_dark', 'f')
    m.add([(D_COUNTER[0], 0.03, 3.4), (D_COUNTER[1], 0.03, 3.4), (D_COUNTER[1], 1.25, 2.7), (D_COUNTER[0], 1.25, 2.7)], (0, 0.5, 1), v['awning'])


def rooms(p):
    e = 0.06
    doors = ((*D_STREET[:2], -WALL, 0.0, 2.7), (*D_COUNTER[:2], -WALL, 0.0, 2.7), (*D_DICE[:2], -7.6, -7.2, 2.2), (*D_KITCHEN[:2], -7.6, -7.2, 2.2))
    for x0, x1, y0, y1, z in (BAR, DICE, KITCHEN, *doors):
        H.box(p.m, x0 - e, x1 + e, y0 - e, y1 + e, -0.02, z + e, 'travertine', 'fkbtlr')


# ---------------------------------------------------------------- what stands in the rooms

def stool(m, x, y):
    H.box(m, x - 0.19, x + 0.19, y - 0.17, y + 0.17, 0.4, 0.46, 'timber', 'fktblr')
    for sx in (-1, 1):
        for sy in (-1, 1):
            H.box(m, x + sx * 0.15 - 0.025, x + sx * 0.15 + 0.025, y + sy * 0.13 - 0.025, y + sy * 0.13 + 0.025, 0.05, 0.41, 'timber', 'fklr')


def table(m, x, y, w, d, h=0.74):
    H.box(m, x - w / 2, x + w / 2, y - d / 2, y + d / 2, h - 0.06, h, 'wood_weathered', 'fktblr')
    for sx in (-1, 1):
        cx = x + sx * (w / 2 - 0.16)
        H.box(m, cx - 0.04, cx + 0.04, y - d / 2 + 0.08, y + d / 2 - 0.08, 0.05, h - 0.05, 'timber', 'fklr')


def cup(m, x, y, z, mat='terracotta'):
    H.drum(m, x, y, 0.03, 0.05, z, z + 0.09, mat, 6)


def bowl(m, x, y, z, food, mat='terracotta'):
    H.drum(m, x, y, 0.06, 0.12, z, z + 0.06, mat, 8, top=False)
    H.drum(m, x, y, 0.1, 0.1, z + 0.03, z + 0.05, food, 8)


def loaf(m, x, y, z):
    H.drum(m, x, y, 0.13, 0.1, z, z + 0.07, 'woolOchre', 8)


def person(m, P, Q, look, u, z, k, coat, sits=True, arm=0.0):
    """A painted figure, `k` 1 facing up u, -1 down: about 0.6 high, as in the tavern scenes of the Caupona of Salvius."""
    U = lambda a: u + k * a
    foot = z
    if sits:
        poly(m, P, [(U(-0.1), foot), (U(0.06), foot), (U(0.06), foot + 0.17), (U(-0.1), foot + 0.17)], look, 'timber')
        poly(m, P, [(U(0.13), foot), (U(0.19), foot), (U(0.17), foot + 0.24), (U(0.1), foot + 0.24)], look, 'skinMid')
        poly(m, Q, [(U(-0.1), foot + 0.17), (U(0.17), foot + 0.17), (U(0.16), foot + 0.26), (U(-0.1), foot + 0.28)], look, coat)
        base = foot + 0.24
    else:
        for a in (-0.05, 0.03):
            poly(m, P, [(U(a), foot), (U(a + 0.04), foot), (U(a + 0.04), foot + 0.2), (U(a), foot + 0.2)], look, 'skinMid')
        poly(m, Q, [(U(-0.09), foot + 0.17), (U(0.1), foot + 0.17), (U(0.07), foot + 0.36), (U(-0.07), foot + 0.36)], look, coat)
        base = foot + 0.32
    poly(m, Q, [(U(-0.09), base), (U(0.07), base), (U(0.08), base + 0.2), (U(-0.08), base + 0.2)], look, coat)
    K.stroke(m, Q, [(U(0.04), base + 0.16), (U(0.2), base + 0.1 + arm)], 0.04, 'skinMid', look)
    h = base + 0.2
    poly(m, P, [(U(-0.04), h - 0.01), (U(0.05), h - 0.01), (U(0.07), h + 0.05), (U(0.05), h + 0.12), (U(-0.04), h + 0.12)], look, 'skinMid')
    poly(m, Q, [(U(-0.06), h + 0.03), (U(-0.01), h + 0.06), (U(0.05), h + 0.1), (U(0.03), h + 0.14), (U(-0.05), h + 0.13)], look, 'hairDark')


def scenes(p):
    """Four painted scenes with words over them on the side wall by the door, after the Caupona of Salvius at Pompeii."""
    m = p.m
    look = (1, 0, 0)
    P = lambda u, z: (-X + 0.035, u, z)
    Q = lambda u, z: (-X + 0.05, u, z)
    back = lambda u, z: (-X + 0.02, u, z)
    y0, y1, lo, hi = -6.9, -2.2, 1.28, 2.42
    poly(m, back, [(y0, lo), (y1, lo), (y1, hi), (y0, hi)], look, 'stucco_white')
    for z in (lo, hi - 0.04):
        poly(m, P, [(y0, z), (y1, z), (y1, z + 0.04), (y0, z + 0.04)], look, 'painted_red')
    w = (y1 - y0) / 4
    for i in range(5):
        u = y0 + w * i
        poly(m, P, [(u - 0.02, lo), (u + 0.02, lo), (u + 0.02, hi), (u - 0.02, hi)], look, 'painted_red')
    f = lo + 0.12
    at = lambda i: y0 + w * (i + 0.5)
    # 1: a maid brings wine, and two want it
    u = at(0)
    person(m, P, Q, look, u - 0.42, f, 1, 'woolGreen', True, 0.12); person(m, P, Q, look, u - 0.05, f, 1, 'woolOchre', True, 0.1); person(m, P, Q, look, u + 0.4, f, -1, 'painted_red', False, 0.05)
    H.drum(m, -X + 0.05, u + 0.17, 0.02, 0.02, f + 0.38, f + 0.5, 'terracotta', 4)
    # 2 and 3: two play at dice over a board, and disagree
    for i, (a, b) in ((1, ('woolBlue', 'woolOchre')), (2, ('woolOchre', 'woolBlue'))):
        u = at(i)
        person(m, P, Q, look, u - 0.38, f, 1, a, True, 0.02 if i == 1 else 0.16); person(m, P, Q, look, u + 0.38, f, -1, b, True, 0.02)
        poly(m, Q, [(u - 0.2, f + 0.27), (u + 0.2, f + 0.27), (u + 0.2, f + 0.31), (u - 0.2, f + 0.31)], look, 'timber')
        poly(m, P, [(u - 0.03, f), (u + 0.03, f), (u + 0.03, f + 0.27), (u - 0.03, f + 0.27)], look, 'timber')
    # 4: they fight, and the keeper puts them out
    u = at(3)
    person(m, P, Q, look, u - 0.3, f, 1, 'woolBlue', False, 0.2); person(m, P, Q, look, u + 0.02, f, -1, 'woolOchre', False, 0.18); person(m, P, Q, look, u + 0.4, f, -1, 'woolGreen', False, 0.02)
    real = 'the Caupona of Salvius at Pompeii, CIL IV 3494'
    z = hi - 0.2
    X1 = -X + 0.07
    e = p.e
    words = [(['QVI VOL SVMAT', 'OCEANE VENI BIBE'], 'Whoever wants it, take it. Oceanus, come and drink!'), (['EXSI'], 'I am out! (I have won.)'),
             (['NON TRIA', 'DVAS EST'], 'It is not three, it is two.'), (['ITIS FORIS', 'RIXSATIS'], 'Out you go! Do your fighting outside.')]
    for i, (la, en) in enumerate(words):
        p.text('m', la, en, X1, at(i), z, (1, 0), w - 0.2, 0.2, real=real)


def fittings(p):
    m, v = p.m, p.v
    x0, x1, y0, y1, top = BAR
    T.floor(m, *BAR[:4], 'cocciopesto', 'cocciopesto')
    T.dado(m, BAR, 1.15, v['dado'], n=[D_STREET, D_COUNTER], k=[D_DICE, D_KITCHEN])
    for x in (-3.2, -1.1, 1.0, 3.1):
        H.box(m, x - 0.1, x + 0.1, y0, y1, top - 0.22, top - 0.01, 'timber', 'blr')
    # the counter: an L in the street opening, faced with scraps of marble, jars sunk into its top
    c, st = v['counter'], 'marble'
    H.box(m, -1.68, 2.88, -1.15, -0.42, 0.0, 0.95, c, 'fkr')
    H.box(m, -1.68, -1.0, -3.4, -1.15, 0.0, 0.95, c, 'kr')
    H.box(m, -1.68, -1.68 + 0.01, -3.4, -0.42, 0.0, 0.95, c, 'l')
    H.box(m, -1.74, 2.89, -1.2, -0.36, 0.95, 1.03, st, 'fktblr')
    H.box(m, -1.74, -0.94, -3.46, -1.2, 0.95, 1.03, st, 'ktblr')
    for i, (a, b, q) in enumerate(((-1.5, -0.7, 'marble_giallo'), (-0.6, 0.1, 'marble_cipollino'), (0.2, 1.1, 'marble'), (1.2, 1.7, 'marble_pavonazzetto'), (1.8, 2.7, 'marble_cipollino'))):
        H.box(m, a, b, -0.42, -0.4, 0.14 + 0.04 * (i % 2), 0.82, q, 'ftblr')
    for i, x in enumerate((-0.35, 0.55, 1.45)):       # sunk jars: beans, stew, chickpeas
        H.drum(m, x, -0.78, 0.25, 0.23, 1.03, 1.06, 'terracotta', 12, top=False)
        H.flat(m, x - 0.16, x + 0.16, -0.94, -0.62, 1.055, ('woolGreen', 'painted_red_faded', 'woolOchre')[i])
        H.drum(m, x, -0.78, 0.235, 0.235, 1.02, 1.04, 'terracotta', 12)
    H.drum(m, -1.34, -2.6, 0.24, 0.24, 1.03, 1.05, 'terracotta', 12)
    H.drum(m, -1.34, -2.6, 0.19, 0.19, 1.05, 1.07, 'sewer_dark', 12)
    # the water heater, for the wine: a bronze kettle over embers on the end of the counter
    H.box(m, 2.2, 2.7, -1.05, -0.6, 1.03, 1.17, 'brick_old', 'fktlr')
    H.box(m, 2.3, 2.6, -1.06, -1.04, 1.06, 1.13, 'lampGlow', 'k')
    H.drum(m, 2.45, -0.82, 0.15, 0.19, 1.17, 1.4, 'bronze', 10); H.drum(m, 2.45, -0.82, 0.19, 0.05, 1.4, 1.5, 'bronze', 10)
    p.steam.append([*p.at(2.45, -0.82, 1.52), 0.22])
    for x, y in ((-1.15, -0.7), (-1.0, -0.88), (-1.32, -0.95), (-1.5, -1.6), (-1.2, -1.75), (-1.45, -3.15)):
        cup(m, x, y, 1.03)
    H.jar(m, -1.45, -2.05, 1.03, 0.3)
    loaf(m, 0.08, -0.6, 1.03); loaf(m, 0.12, -0.92, 1.03); loaf(m, 1.0, -0.62, 1.03)
    # stepped shelves behind the counter against the side wall, with the good cups
    for k, (z, d) in enumerate(((0.95, 0.62), (1.25, 0.42), (1.55, 0.22))):
        H.box(m, x1 - d, x1 - 0.02, -3.3, -1.5, 0.0 if k == 0 else z - 0.3, z, 'marble' if k else v['counter'], 'fktl', top='marble')
        for j in range(4):
            y = -3.05 + 0.42 * j + 0.1 * (k % 2)
            (cup if (j + k) % 2 else lambda *a: H.jar(m, a[1], a[2], a[3], 0.24, 'bronze' if k == 2 else 'terracotta'))(m, x1 - d + 0.12, y, z)
    H.box(m, x1 - 0.32, x1 - 0.02, -3.4, -1.4, 2.05, 2.1, 'timber', 'fktbl')
    for j in range(5):
        H.jar(m, x1 - 0.17, -3.2 + 0.4 * j, 2.1, 0.32 + 0.04 * (j % 2), 'terracotta')
    # what hangs from the beams: hams, sausages, garlic
    H.box(m, 1.6, 3.4, -2.62, -2.58, 2.95, 2.99, 'timber', 'fktblr')
    for x, mat, h, r in ((1.8, 'painted_red_faded', 0.42, 0.11), (2.2, 'terracotta', 0.34, 0.05), (2.4, 'terracotta', 0.38, 0.05), (2.8, 'painted_red_faded', 0.46, 0.12), (3.2, 'woolWhite', 0.3, 0.07)):
        H.drum(m, x, -2.6, r * 0.5, r, 2.93 - h, 2.93 - h * 0.35, mat, 6); H.drum(m, x, -2.6, r, 0.02, 2.93 - h * 0.35, 2.96, mat, 6, top=False)
    # amphorae leaning in the corner behind the counter
    for x, y in ((3.4, -4.05), ):
        H.box(m, x - 0.05, x1 - 0.02, y, y + 0.06, 0.05, 0.7, 'timber', 'fktl')
    for x in (3.6, 3.98, 4.36):
        H.jar(m, x, -3.72, 0.05, 0.95)
    # the tables along the back wall, a bench behind them and stools before them
    H.bench(m, -2.0, 3.4, y0 + 0.05, y0 + 0.52, 0.46, 'timber')
    for x in (-0.9, 2.0):
        table(m, x, -6.05, 1.6, 0.7)
        for dx in (-0.45, 0.45):
            stool(m, x + dx, -5.2)
            cup(m, x + dx, -6.2 + 0.28 * (dx > 0), 0.74)
        H.jar(m, x + 0.05, -6.05, 0.74, 0.28)
    bowl(m, -1.4, -5.95, 0.74, 'woolGreen'); loaf(m, -0.5, -5.85, 0.74); bowl(m, 2.5, -6.2, 0.74, 'painted_red_faded'); bowl(m, 1.6, -5.9, 0.74, 'woolGreen')
    scenes(p)
    # a small painted shrine of the house: Mercury's niche over the bench
    H.box(m, 0.25, 0.85, y0, y0 + 0.16, 1.55, 1.62, 'marble', 'ftblr')
    H.box(m, 0.25, 0.32, y0, y0 + 0.12, 1.62, 2.2, 'stucco_white', 'flr'); H.box(m, 0.78, 0.85, y0, y0 + 0.12, 1.62, 2.2, 'stucco_white', 'flr')
    m.add([(0.2, y0 + 0.13, 2.2), (0.9, y0 + 0.13, 2.2), (0.55, y0 + 0.13, 2.42)], (0, 1, 0), 'painted_red')
    m.add([(0.2, y0 + 0.13, 2.2), (0.9, y0 + 0.13, 2.2), (0.9, y0, 2.2), (0.2, y0, 2.2)], (0, 0, -1), 'painted_red')
    for s in (0.2, 0.9):
        m.add([(s, y0 + 0.13, 2.2), (0.55, y0 + 0.13, 2.42), (0.55, y0, 2.42), (s, y0, 2.2)], (s - 0.55, 0, 0.3), 'painted_red')
    H.drum(m, 0.55, y0 + 0.08, 0.05, 0.07, 1.62, 1.92, 'bronze', 6); H.drum(m, 0.55, y0 + 0.08, 0.045, 0.045, 1.93, 2.03, 'bronze', 6)
    H.drum(m, 0.72, y0 + 0.1, 0.04, 0.03, 1.62, 1.66, 'terracotta', 6); p.light(0.72, y0 + 0.1, 1.7, 0.5)
    p.hanging(-2.6, -4.3, top - 0.01, 1.05, 2.0)
    p.hanging(2.05, -4.6, top - 0.01, 1.0, 2.0, 1)
    p.hanging(0.6, -1.7, top - 0.01, 0.95, 1.8, 1)
    dice_room(p)
    kitchen(p)
    # a lantern at the door after dark
    H.box(m, D_STREET[1] + 0.12, D_STREET[1] + 0.16, 0.0, 0.42, 2.42, 2.46, 'bronze_dark', 'fktblr')
    H.box(m, D_STREET[1] + 0.05, D_STREET[1] + 0.23, 0.3, 0.48, 2.1, 2.14, 'bronze_dark', 'fktblr'); H.box(m, D_STREET[1] + 0.05, D_STREET[1] + 0.23, 0.3, 0.48, 2.36, 2.42, 'bronze_dark', 'fktblr')
    for a in (0.05, 0.2):
        for b in (0.3, 0.45):
            H.box(m, D_STREET[1] + a, D_STREET[1] + a + 0.03, b, b + 0.03, 2.14, 2.36, 'bronze_dark', 'fklr')
    p.light(D_STREET[1] + 0.14, 0.39, 2.24, 1.8, 1)
    # words
    p.text('n', ['HEDONE DICIT', 'ASSIBVS HIC BIBITVR', 'DVPVNDIVM SI DEDERIS', 'MELIORA BIBES', 'QVATTVS SI DEDERIS', 'VINA FALERNA BIBES'],
           'Hedone says: here you drink for one as. Pay two and you drink better. Pay four and you drink Falernian.', 3.32, 0.02, 1.62, (0, 1), 0.8, 0.62, real='the Bar of Hedone at Pompeii, CIL IV 1679', cut=True)
    p.text('m', ['CRAS CREDO', 'HODIE NIHIL'], 'Credit tomorrow, nothing today.', -2.05, y1 - 0.02, 2.0, (0, -1), 0.62, 0.3)


def dice_room(p):
    m = p.m
    x0, x1, y0, y1, top = DICE
    T.floor(m, *DICE[:4], 'cocciopesto', 'cocciopesto')
    T.dado(m, DICE, 1.0, 'painted_red_faded', n=[D_DICE])
    for x in (-3.2, -1.7, -0.2):
        H.box(m, x - 0.09, x + 0.09, y0, y1, top - 0.18, top - 0.01, 'timber', 'blr')
    for k, (x, y) in enumerate(((-2.6, -9.6), (0.2, -9.6))):
        table(m, x, y, 1.15, 0.72)
        stool(m, x - 0.22, y - 0.8); stool(m, x + 0.22, y + 0.8)
        # the board: a frame and three rows of twelve points; the dice, their shaker, the stakes
        z = 0.74
        H.box(m, x - 0.38, x + 0.38, y - 0.2, y + 0.2, z, z + 0.025, 'timber', 'fktlr')
        for r in (-0.13, 0.0, 0.13):
            for j in range(12):
                u = x - 0.34 + 0.055 * j + (0.03 if j > 5 else 0)
                H.flat(m, u, u + 0.035, y + r - 0.03, y + r + 0.03, z + 0.035, 'marble' if (j + k) % 2 else 'painted_red')
        for a, b in ((0.05, -0.06), (0.13, 0.03), (-0.04, 0.05)):
            H.box(m, x + a, x + a + 0.03, y + b, y + b + 0.03, z + 0.035, z + 0.065, 'woolWhite', 'fktlr')
        H.drum(m, x - 0.46, y + 0.12, 0.035, 0.05, z, z + 0.13, 'leatherDark', 6)
        cup(m, x + 0.46, y - 0.22, z); cup(m, x - 0.48, y - 0.2, z)
        for a, b in ((0.44, 0.1), (0.5, 0.16), (0.43, 0.2)):
            H.drum(m, x + a, y + b, 0.02, 0.02, z, z + 0.02, 'bronze', 6)
    H.bench(m, -4.7, -4.2, -11.3, -9.6, 0.46, 'timber')
    p.hanging(-2.6, -9.6, top - 0.01, 0.85, 1.9)
    p.hanging(0.2, -9.6, top - 0.01, 0.85, 1.9)
    p.text('m', ['LVDERE NESCIS', 'DA LVSORI LOCVM'], 'You do not know how to play. Make room for a player.', -0.4, y0 + 0.02, 1.75, (0, 1), 1.5, 0.36, like='gaming boards from Rome and Ostia')
    p.text('g', ['VICI NVCERIAE IN ALEA', 'X DCCCLV S FIDE BONA'], 'I won 855 and a half denarii at dice at Nuceria, honestly.', -X + 0.02, -8.7, 1.45, (1, 0), 0.9, 0.2, real='Pompeii, CIL IV 2119')


def kitchen(p):
    m = p.m
    x0, x1, y0, y1, top = KITCHEN
    T.floor(m, *KITCHEN[:4], 'cocciopesto', 'tufa')
    # a masonry hearth with an arch for the wood under it, pots on their stands over the embers
    H.box(m, 3.9, x1 - 0.02, -11.2, -9.2, 0.0, 0.88, 'brick_old', 'fkl')
    H.box(m, 3.84, x1 - 0.02, -11.26, -9.14, 0.88, 0.96, 'tufa', 'fktl')
    H.box(m, 3.88, 3.9, -10.6, -9.8, 0.05, 0.55, 'sewer_dark', 'ktfl')
    H.flat(m, 4.1, 4.6, -10.8, -9.5, 0.975, 'lampGlow')
    for y, r, h in ((-10.5, 0.2, 0.32), (-9.85, 0.16, 0.24)):
        for a in (-0.14, 0.14):
            H.box(m, 4.33 + a, 4.36 + a, y - 0.12, y + 0.12, 0.96, 1.07, 'bronze_dark', 'fktlr')
        H.drum(m, 4.35, y, r * 0.8, r, 1.07, 1.07 + h, 'bronze_dark', 10); H.drum(m, 4.35, y, r * 0.86, r * 0.86, 1.05 + h, 1.08 + h, 'painted_red_faded', 10)
        p.steam.append([*p.at(4.35, y, 1.1 + h), 0.3])
    H.box(m, 3.8, x1, -11.3, -9.1, 2.2, top, 'plaster_soot', 'fkbl')
    p.light(4.2, -10.2, 1.1, 1.6)
    # the work table with a board, vegetables, a knife; jars and sacks along the back
    table(m, 2.35, -8.6, 0.9, 0.7, 0.85)
    H.box(m, 2.1, 2.6, -8.8, -8.4, 0.85, 0.88, 'timber', 'fktlr')
    for a, b, q in ((0.02, 0.1, 'woolGreen'), (-0.12, -0.05, 'woolGreen'), (0.14, -0.08, 'woolOchre')):
        H.drum(m, 2.35 + a, -8.6 + b, 0.06, 0.03, 0.88, 0.96, q, 6)
    for x, y, h in ((2.1, -11.15, 0.95), (2.5, -11.2, 0.9), (2.9, -11.15, 0.95), (3.3, -11.2, 0.9), (2.1, -10.7, 0.85)):
        H.jar(m, x, y, 0.05, h)
    for x, y in ((2.15, -9.9), (2.6, -10.2)):
        H.drum(m, x, y, 0.22, 0.26, 0.05, 0.4, 'cloth', 8, top=False); H.drum(m, x, y, 0.26, 0.05, 0.4, 0.62, 'cloth', 8)
    H.box(m, 2.0, 3.5, y0 + 0.02, y0 + 0.3, 1.7, 1.75, 'timber', 'ftblr')
    for j in range(4):
        H.jar(m, 2.2 + 0.38 * j, y0 + 0.17, 1.75, 0.3 + 0.03 * (j % 2), 'terracotta')


def people(p):
    """Way points, ways and places for the guests (world/bathers.js). `t`: what one talks about there (world/bathtalk.js)."""
    N, S = {}, []
    for k, x, y in (('D', -3.2, -0.9), ('A', -2.9, -3.9), ('B', -0.9, -4.3), ('Bm', 0.55, -4.4), ('C', 2.0, -4.4), ('G0', -3.8, -6.6), ('G1', -3.8, -8.1), ('G2', -1.2, -8.1), ('G3', -1.2, -10.75)):
        N[k] = p.at(x, y, 0.09)
    for k, x, y in (('S', -3.3, 1.5), ('Sb', 0.6, 1.6)):
        N[k] = [round(p.e * x, 2), y, 0.03]
    L = [['S', 'D'], ['S', 'Sb'], ['D', 'A'], ['A', 'B'], ['B', 'Bm'], ['Bm', 'C'], ['A', 'G0'], ['G0', 'G1'], ['G1', 'G2'], ['G2', 'G3']]
    D = lambda d: (d if p.e > 0 else 360 - d) % 360

    def spot(k, at, x, y, deg, t, via=None, out=False):
        q = dict(k=k, n=at, p=[round(p.e * x, 2), y, 0.03] if out else p.at(x, y, 0.09), h=D(deg), w=0, t=t)
        if via: q['via'] = p.at(*via)
        S.append(q)
    for x, n in ((-1.35, 'B'), (-0.45, 'B'), (1.55, 'C'), (2.45, 'C')):
        spot('sit', n, x, -5.2, 180, 'table')
    for x in (-1.35, -0.45):
        spot('sit', 'A', x, -6.95, 0, 'table', (-2.2, -6.6, 0.09))
    for x in (1.55, 2.45):
        spot('sit', 'Bm', x, -6.95, 0, 'table', (0.55, -6.6, 0.09))
    spot('sit', 'G2', -2.38, -8.8, 180, 'dice'); spot('sit', 'G3', -2.82, -10.4, 0, 'dice')
    spot('sit', 'G2', 0.42, -8.8, 180, 'dice'); spot('sit', 'G3', -0.02, -10.4, 0, 'dice')
    spot('stand', 'G2', -1.35, -9.35, 230, 'dice')
    spot('stand', 'A', -2.15, -2.35, 90, 'bar'); spot('stand', 'D', -2.15, -1.6, 100, 'bar')
    spot('stand', 'Sb', -0.4, 0.5, 180, 'bar', out=True); spot('stand', 'Sb', 1.5, 0.5, 180, 'bar', out=True)
    # guests: [from this hour, so many]; the dice come out in the evening
    return dict(nodes=N, links=L, spots=S, doors=['S'], floor=FLOOR, bathers=0, clothed=8, radius=45, tavern=1, hours=[6, 2], women=0.14,
                guests=[[6, 4], [11, 9], [14, 6], [17, 11], [20, 13], [24, 8]])


def main():
    for key, v in VARIANTS.items():
        name = 'K49_popina_' + key
        bpy.ops.wm.read_factory_settings(use_empty=True)
        exp = bpy.data.collections.new('export')
        bpy.context.scene.collection.children.link(exp)
        out, words = {}, []
        for part, make in (('_L0', shell), ('_L1', far), ('_inside', fittings), ('_rooms', rooms)):
            s = T.Sink()
            p = Place(s, v)
            make(p)
            words += p.texts
            ob = T.make_object(name + part, s, exp)
            ob.data.calc_loop_triangles()
            out[part] = len(ob.data.loop_triangles)
            if part == '_inside':
                with open(os.path.join(HERE, name + '_inside.json'), 'w', encoding='utf-8') as f:
                    json.dump(dict(lamps=p.lamps, steam=p.steam, texts=words, people=people(p)), f, separators=(',', ':'))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'))
        bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, name + '.glb'), export_format='GLB', use_active_collection=True, export_yup=True, export_apply=True,
                                  export_materials='EXPORT', export_texcoords=False, export_normals=False, export_tangents=False, export_vertex_color='NONE',
                                  export_image_format='NONE', export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
        print('TRIS', name, out)


if __name__ == '__main__':
    main()
