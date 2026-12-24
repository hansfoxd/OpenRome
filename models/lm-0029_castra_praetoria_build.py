"""lm-0029 Castra Praetoria: the wall and gates of the praetorian camp as they stood about AD 210.

    blender --background --factory-startup --python models/lm-0029_castra_praetoria_build.py

Frame: origin the middle of the camp on its levelled ground (Z = 0), +Y towards the north gate, X to the right of that. The
outer faces of the wall are at X = +-190 and Y = +-220. There is no floor: the levelled ground is the floor of the camp.

The buildings inside are repeated parts (K44_castra, K44b_principia). This script writes where they stand, with the sentries' posts
and the drill ground, to models/lm-0029_castra_praetoria_layout.json; convert.py adds it to the model's data as `layout` and
src/world/camps.js draws it.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import kit_common
from kit_common import here_of, run
kit_common.PALETTE.update({'shadow': 0x2b2622, 'brick_pale': 0xc08a68})
from lm_common import Sink, wall

NAME = 'lm-0029_castra_praetoria'
HX, HY = 190.0, 220.0
THICK, WALK, PARAPET, TOP = 5.0, 3.35, 4.0, 4.73      # depth of wall and rooms (est), wall-walk, foot and top of the battlements
FOOT = -4.0
CROSS = 30.0                    # the long sides' gates lie 190 m from the north side and 250 m from the south side
R = 14.0                        # rounded corners (radius est)
GATE = 4.4                      # clear width of the passage (est)
TOWER = 8.6                     # outer edge of the gate towers from the middle of the gate
SECTION = [(0, FOOT), (THICK, FOOT), (THICK, WALK), (0.5, WALK), (0.5, PARAPET), (0, PARAPET)]


class Side(Sink):
    """A Sink in the frame of one side of the camp: x along the wall, y inward from its outer face, z up."""

    def __init__(self, to, origin, along, inward):
        super().__init__()
        self.to, self.o, self.a, self.i = to, origin, along, inward

    def poly(self, pts, look, mat):
        o, a, i = self.o, self.a, self.i
        self.to.poly([(o[0] + p[0] * a[0] + p[1] * i[0], o[1] + p[0] * a[1] + p[1] * i[1], p[2]) for p in pts],
                     (look[0] * a[0] + look[1] * i[0], look[0] * a[1] + look[1] * i[1], look[2]), mat)


# side: middle of its gate on the outer face, way along, way inward, from and to along the wall between the corners
SIDES = {
    'north': ((0, HY), (1, 0), (0, -1), -(HX - R), HX - R),
    'south': ((0, -HY), (-1, 0), (0, 1), -(HX - R), HX - R),
    'east': ((HX, CROSS), (0, -1), (-1, 0), -(HY - R - CROSS), HY - R + CROSS),
    'west': ((-HX, CROSS), (0, 1), (1, 0), -(HY - R + CROSS), HY - R - CROSS),
}


def pane(s, x0, x1, y, z0, z1, mat='shadow', inward=True):
    s.poly([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], (0, 1 if inward else -1, 0), mat)


def stretch(s, u0, u1):
    """The wall from u0 to u1 with its battlements, a cornice, and the row of rooms under the wall-walk."""
    s.prism(SECTION, u0, u1, 'brick', 'brick', axis='x')
    n = max(1, int((u1 - u0) // 2.6))
    for i in range(n):
        c = u0 + (u1 - u0) * (i + 0.5) / n
        s.box(c - 0.75, c + 0.75, 0.02, 0.47, PARAPET - 0.02, TOP, 'brick', faces='xXyYZ')
    n = max(1, round((u1 - u0) / 20))                      # in lengths of 20 m: a face 170 m long and a hand wide shows through what stands before it
    for i in range(n):
        a, b = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n
        s.box(a, b, -0.08, 0.1, 2.1, 2.35, 'brick_pale', faces='yZz')
        s.box(a, b, THICK - 0.1, THICK + 0.12, WALK - 0.22, WALK + 0.05, 'travertine', faces='YZz')
    n = max(1, int((u1 - u0) // 3.6))
    for i in range(n):
        c = u0 + (u1 - u0) * (i + 0.5) / n
        pane(s, c - 0.6, c + 0.6, THICK + 0.05, 0.02, 2.05)
        a = [(c + 0.85 * math.cos(math.pi * k / 4), THICK + 0.05, 2.12 + 0.8 * math.sin(math.pi * k / 4)) for k in range(5)]
        s.poly(a, (0, 1, 0), 'brick_pale')


def stair(s, u, way):
    """Thirteen steps up to the wall-walk against the front of the rooms, starting at u and rising towards `way`."""
    n, run_ = 13, 0.36
    for k in range(n):
        a, b = sorted((u + way * run_ * k, u + way * run_ * (n + 3)))
        s.box(a, b, THICK - 0.05, THICK + 1.45, WALK * k / n - (0.3 if k == 0 else 0.02), WALK * (k + 1) / n, 'brick', faces='xXYZ')


def gate(s):
    g, d0, d1, top = GATE / 2, -0.6, 5.4, 8.2
    wall(s, -4.3, 4.3, FOOT, top, [(-g, g, 3.0, True)], d0, d1, 'brick', 'brick')          # the passage under its vault, the guard room over it
    s.box(-4.35, 4.35, d0 - 0.18, d1 + 0.18, 5.75, 6.0, 'travertine')
    for y, inward in ((d0 - 0.05, False), (d1 + 0.05, True)):
        for u in (-2.6, 0.0, 2.6):
            pane(s, u - 0.45, u + 0.45, y, 6.35, 7.6, inward=inward)
    s.prism([(d0 - 0.5, top - 0.1), (d1 + 0.5, top - 0.1), ((d0 + d1) / 2, top + 1.35)], -4.3, 4.3, 'tile', 'brick', axis='x')
    for k in range(9):                                                                      # voussoirs in paler brick round the arch
        a0, a1 = math.pi * k / 9, math.pi * (k + 1) / 9
        for y, inward in ((d0 - 0.05, False), (d1 + 0.05, True)):
            s.poly([(r * math.cos(a), y, 3.0 + r * math.sin(a)) for r, a in ((g + 0.03, a0), (g + 0.55, a0), (g + 0.55, a1), (g + 0.03, a1))], (0, 1 if inward else -1, 0), 'brick_pale')
    for sg in (1, -1):
        a, b = sorted((sg * (g - 0.16), sg * (g - 0.03)))
        s.box(a, b, 2.4, 4.7, 0.06, 4.0, 'timber')                                          # the leaves, folded back against the side
        a, b = sorted((sg * 4.2, sg * TOWER))
        s.box(a, b, -1.8, 5.6, FOOT, 9.0, 'brick', faces='xXyYZ')
        for z in (2.1, 5.75):
            s.box(a - 0.1, b + 0.1, -1.9, 5.7, z, z + 0.25, 'brick_pale' if z < 3 else 'travertine')
        for y0, y1 in ((-1.8, -1.35), (5.15, 5.6)):                                         # parapet and battlements of the tower
            s.box(a, b, y0, y1, 8.95, 9.55, 'brick', faces='xXyYZ')
            for c in (a + 0.7, (a + b) / 2, b - 0.7):
                s.box(c - 0.5, c + 0.5, y0 + 0.02, y1 - 0.02, 9.5, 10.25, 'brick', faces='xXyYZ')
        for x0, x1 in ((a, a + 0.45), (b - 0.45, b)):
            s.box(x0, x1, -1.4, 5.2, 8.95, 9.55, 'brick', faces='xXZ')
            for c in (0.4, 3.4):
                s.box(x0 + 0.02, x1 - 0.02, c - 0.5, c + 0.5, 9.5, 10.25, 'brick', faces='xXyYZ')
        c = (a + b) / 2
        for z in (3.6, 6.6):
            pane(s, c - 0.3, c + 0.3, -1.85, z, z + 1.1, inward=False)
            pane(s, c - 0.3, c + 0.3, 5.65, z, z + 1.1)
        pane(s, c - 0.55, c + 0.55, 5.65, 0.02, 2.05)
        x, o = (b + 0.05, 1) if sg > 0 else (a - 0.05, -1)                                  # the door to the wall-walk
        s.poly([(x, 1.9, WALK + 0.02), (x, 3.0, WALK + 0.02), (x, 3.0, WALK + 2.0), (x, 1.9, WALK + 2.0)], (o, 0, 0), 'shadow')
        stair(s, sg * (TOWER + 0.9), sg)


CORNERS = [((HX - R, HY - R), 0), ((-HX + R, HY - R), 90), ((-HX + R, -HY + R), 180), ((HX - R, -HY + R), 270)]


def corner(s, c, a0, steps, section, merlons):
    ri, ps = R, []
    for k in range(steps + 1):
        a = math.radians(a0 + 90 * k / steps)
        ps.append((math.cos(a), math.sin(a)))
    P = lambda d, v, z: (c[0] + d[0] * (ri - v), c[1] + d[1] * (ri - v), z)
    n = len(section)
    for k in range(steps):
        d0, d1 = ps[k], ps[k + 1]
        m = (d0[0] + d1[0], d0[1] + d1[1])
        for i in range(n):
            (v0, z0), (v1, z1) = section[i], section[(i + 1) % n]
            nv, nz = z1 - z0, v0 - v1                      # outward normal of the section (v inward)
            s.poly([P(d0, v0, z0), P(d1, v0, z0), P(d1, v1, z1), P(d0, v1, z1)], (-m[0] * nv, -m[1] * nv, nz * 2), 'brick')
        if merlons:
            q = lambda d, e, t: (d0[0] + (d1[0] - d0[0]) * t, d0[1] + (d1[1] - d0[1]) * t)
            e0, e1 = q(0, 0, 0.23), q(0, 0, 0.77)
            for (da, db, v, look) in ((e0, e1, 0.02, m), (e1, e0, 0.47, (-m[0], -m[1]))):
                s.poly([P(da, v, PARAPET - 0.02), P(db, v, PARAPET - 0.02), P(db, v, TOP), P(da, v, TOP)], (look[0], look[1], 0), 'brick')
            for da, sg in ((e0, -1), (e1, 1)):
                s.poly([P(da, 0.02, PARAPET - 0.02), P(da, 0.47, PARAPET - 0.02), P(da, 0.47, TOP), P(da, 0.02, TOP)], ((d1[0] - d0[0]) * sg, (d1[1] - d0[1]) * sg, 0), 'brick')
            s.poly([P(e0, 0.02, TOP), P(e1, 0.02, TOP), P(e1, 0.47, TOP), P(e0, 0.47, TOP)], (0, 0, 1), 'brick')


def build_L0():
    s = Sink()
    for o, a, i, u0, u1 in SIDES.values():
        f = Side(s, o, a, i)
        stretch(f, u0, -TOWER + 0.05)
        stretch(f, TOWER - 0.05, u1)
        gate(f)
    for c, a0 in CORNERS:
        corner(s, c, a0, 8, SECTION, True)
    return s


def build_L1():
    """The far level: battlements as a plain higher parapet, no openings but the gate passages."""
    s = Sink()
    sec = [(0, FOOT), (THICK, FOOT), (THICK, WALK), (0.5, WALK), (0.5, 4.4), (0, 4.4)]
    g = GATE / 2
    for o, a, i, u0, u1 in SIDES.values():
        f = Side(s, o, a, i)
        f.prism(sec, u0, -TOWER + 0.05, 'brick', 'brick', axis='x')
        f.prism(sec, TOWER - 0.05, u1, 'brick', 'brick', axis='x')
        wall(f, -4.3, 4.3, FOOT, 8.2, [(-g, g, 4.6, False)], -0.6, 5.4, 'brick', 'brick')
        f.prism([(-1.1, 8.1), (5.9, 8.1), (2.4, 9.55)], -4.3, 4.3, 'tile', 'brick', axis='x')
        for sg in (1, -1):
            a0, b0 = sorted((sg * 4.2, sg * TOWER))
            f.box(a0, b0, -1.8, 5.6, FOOT, 10.0, 'brick', faces='xXyYZ')
    for c, a0 in CORNERS:
        corner(s, c, a0, 3, sec, False)
    return s


# ------------------------------------------------------------------ what stands inside: [model, part, x, y, turn (degrees, clockwise from the north gate), name]
K, KB = 'K44_castra', 'K44b_principia'


def layout():
    P = [[KB, 'near', 0, -13, 0, 'principia']]
    # beside the headquarters: the prefects' houses and the armoury to the west, the hospital and the granaries to the east
    P += [[K, 'house', x, y, t, 'praetorium'] for x in (-62, -90) for y, t in ((8, 0), (-19, 180))]
    P += [[K, 'armoury', -141, -14, 0, 'armamentarium'], [K, 'hospital', 75, -14, 0, 'valetudinarium']]
    P += [[K, 'granary', 146, y, 180, 'horreum'] for y in (6, -22)]
    # across the street: the shrine of Mars, the altar of Fortuna Restitutrix, and the tribunes' houses
    P += [[K, 'temple', -23, 50, 180, 'mars'], [K, 'altar', 23, 47, 180, 'fortuna']]
    P += [[K, 'house', sx * (49 + 27 * k), 50.5, 180, 'tribune'] for sx in (-1, 1) for k in range(5)]
    # the barracks: six rows before the headquarters, five behind it
    rows = [79 + 21 * k for k in range(6)] + [-91 - 21 * k for k in range(5)]
    P += [[K, 'barrack', sx * x, y, 0 if sx > 0 else 180, 'barrack'] for y in rows for sx in (-1, 1) for x in (51.5, 135.5)]
    P += [[K, 'stable', x, -70, 0, 'stable'] for x in (-135.5, -51.5, 51.5)] + [[K, 'workshop', 133, -70, 0, 'fabrica']]
    # exercise posts and boards along the south wall, and on the drill ground
    P += [[K, 'stakes', x, -199, 0, 'practice'] for x in (-130, -95, 95)] + [[K, 'targets', x, -199, 0, 'practice'] for x in (-55, -40, 60, 135)]
    # basins beside the main street and between the rows
    P += [['K13_lacus', 'lacus', x, y, t, 'lacus'] for x, y, t in ((-31, 38, 180), (31, 38, 180), (-91.4, 67, 180), (91.4, 67, 180), (-91.4, -57, 0), (91.4, -57, 0))]
    campus = [[-306, 84], [-204, 84], [-204, 176], [-306, 176]]
    P += [[K, 'tribunal', -298, 130, 90, 'tribunal'], [K, 'stakes', -272, 168, 0, 'practice']]
    P += [[K, 'targets', x, 88, 180, 'practice'] for x in (-292, -277)]
    drill = [[-234, 108, 20, 9], [-234, 146, 20, 9], [-278, 122, 8, 20]]        # where squads march: middle and half sides
    # sentries: x, y, height, turn
    S = []
    for o, a, i, u0, u1 in SIDES.values():
        turn = round(math.degrees(math.atan2(-i[0], -i[1]))) % 360
        at = lambda u, v, z: S.append([round(o[0] + u * a[0] + v * i[0], 2), round(o[1] + u * a[1] + v * i[1], 2), z, turn])
        for u in (-3.4, 3.4):
            at(u, -3.0, 0)
        for u in (-3.6, 3.6):
            at(u, 7.6, 0)
        for u in range(int(u0) + 12, int(u1) - 8, 45):
            if abs(u) > 16:
                at(u, 1.3, WALK)
        for sg in (1, -1):
            at(sg * 6.4, -0.6, 9.0)
    S += [[sx * 6.4, 20.4, 0, 0] for sx in (-1, 1)] + [[sx * 4.1, -32.2, 0.16, 0] for sx in (-1, 1)]
    return {'pieces': P, 'posts': S, 'campus': campus, 'drill': drill, 'inside': [-HX, -HY, HX, HY],
            'gates': [[0, HY, 0], [HX, CROSS, 90], [0, -HY, 180], [-HX, CROSS, 270]]}


if __name__ == '__main__':
    here = here_of(__file__ if '__file__' in globals() else '.')
    with open(os.path.join(here, NAME + '_layout.json'), 'w', encoding='utf-8') as f:
        json.dump(layout(), f, separators=(',', ':'))
    run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, here, budget={NAME + '_L0': 14000, NAME + '_L1': 1000})
