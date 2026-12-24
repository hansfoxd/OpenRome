"""lm-0007 Basilica Iulia.

    blender --background --factory-startup --python models/lm-0007_basilica_iulia_build.py

Builds lm-0007_basilica_iulia_L0, _L1, _inside (the court and its benches) and _rooms (for the shading) in collection `export`, saves
the .blend and exports the .glb, with _inside.json (lamps, people).
Origin: centre of the whole footprint (podium and front steps) on the Forum pavement (Z = 0); the hall floor is at +1.5.
+Y is the front, the arcaded Forum side with the steps (heading 28, north-north-east on the plan); +X runs along the
hall towards the Temple of Castor and the Vicus Tuscus (east-south-east), -X towards the Vicus Iugarius.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, wall, column
import lm_cella as CE
import lm_inside as I

C.kit_common.PALETTE.setdefault('bronze_dark', 0x6e5530)
NAME = 'lm-0007_basilica_iulia'
HX, HY = 50.5, 24.5            # outer half length and half depth (101 by 49 m, Platner and Ashby / Wikipedia)
YO = 0.6                       # footprint centre is 0.6 in front of the hall centre (steps)
ZF = 1.5                       # hall floor
T = 1.8                        # outer wall thickness
WALL_IN = HY - T               # 22.7
NAVE_X, NAVE_Y = 41.0, 8.5     # clear nave 82 by 17 m (82 by 18 on the page; est)
ARC_Y = (8.5, 9.9)             # nave arcade wall
MID_Y = (15.4, 17.0)           # arcade between the two aisles
B1 = ZF + 8.0                  # top of the lower storey 9.5
B2 = B1 + 0.9                  # top of the band 10.4
B3 = B2 + 5.8                  # top of the upper storey 16.2
B4 = B3 + 1.2                  # cornice 17.4
EAVE, RIDGE = 24.0, 28.2       # nave eaves and ridge
LEAN_IN = 20.4                 # lean-to height at the clerestory wall


def arcade(s, axis, a0, a1, c0, c1, nb, open_w, mat, band_mat, lower=(ZF, B1), upper=(B2, B3), engaged=None):
    """Two-storey arcaded wall: nb bays between a0 and a1 along `axis`, thickness c0..c1 across. Piers carry the arches."""
    P = (a1 - a0) / nb
    for (zb, zt, sp) in ((lower[0], lower[1], lower[0] + 4.6), (upper[0], upper[1], upper[0] + 2.5)):
        notches = [(a0 + (i + 0.5) * P - open_w / 2, a0 + (i + 0.5) * P + open_w / 2, sp, True) for i in range(nb)]
        wall(s, a0, a1, zb, zt, notches, c0, c1, mat, axis=axis)
    if axis == 'x':
        s.gbox(a0, a1, c0 - 0.2, c1 + 0.2, B1 - 0.05, B2, band_mat)
    else:
        s.gbox(c0 - 0.2, c1 + 0.2, a0, a1, B1 - 0.05, B2, band_mat)


def podium(s):
    s.gbox(-HX - 0.6, HX + 0.6, -HY - 0.6, HY, 0.0, ZF, 'tufa', top='marble')
    for k in range(1, 6):     # five marble steps of 0.30 along the whole Forum side
        s.step(-HX - 0.6 - 0.01 * k, HX + 0.6 + 0.01 * k, HY - 0.4 - 0.02 * k, HY + 0.6 + 0.36 * (5 - k), 0.0, ZF * k / 5, 'marble')


def outer_ring(s):
    arcade(s, 'x', -HX, HX, WALL_IN, HY, 18, 3.8, 'travertine', 'marble')           # front, Forum
    arcade(s, 'x', -HX, HX, -HY, -WALL_IN, 18, 3.8, 'travertine', 'marble')          # rear
    arcade(s, 'y', -WALL_IN - 0.1, WALL_IN + 0.1, HX - T, HX, 8, 3.8, 'travertine', 'marble')    # east end (Vicus Tuscus)
    arcade(s, 'y', -WALL_IN - 0.1, WALL_IN + 0.1, -HX, -HX + T, 8, 3.8, 'travertine', 'marble')  # west end (Vicus Iugarius)
    # cornice
    s.gbox(-HX - 0.5, HX + 0.5, HY - T, HY + 0.5, B3, B4, 'marble')
    s.gbox(-HX - 0.5, HX + 0.5, -HY - 0.5, -HY + T, B3, B4, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - T), sx * (HX + 0.5)))
        s.gbox(a, b, -HY, HY, B3, B4, 'marble')
    # engaged columns on the Forum front: one on each pier, two storeys
    P = 2 * HX / 18
    for i in range(19):
        x = -HX + i * P
        column(s, x, HY + 0.05, ZF, 1.0, 8.0 - 0.2)
        column(s, x, HY + 0.05, B2, 0.85, B3 - B2 - 0.1)


def aisles(s):
    # arcade between the two aisles, long sides only; the end aisle is one bay deep
    for sy in (-1, 1):
        y0, y1 = sorted((sy * MID_Y[0], sy * MID_Y[1]))
        arcade(s, 'x', -NAVE_X - 7.0, NAVE_X + 7.0, y0, y1, 15, 3.8, 'marble', 'marble')
    # gallery floors over the aisles (travertine slabs)
    for sy in (-1, 1):
        a, b = sorted((sy * 9.5, sy * (WALL_IN + 0.2)))
        s.gbox(-HX + T - 0.2, HX - T + 0.2, a, b, B1 - 0.35, B1 + 0.45, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * (NAVE_X + 0.4), sx * (HX - T + 0.2)))
        s.gbox(a, b, -9.9, 9.9, B1 - 0.35, B1 + 0.45, 'travertine')


def nave(s):
    for sy in (-1, 1):
        y0, y1 = sorted((sy * ARC_Y[0], sy * ARC_Y[1]))
        arcade(s, 'x', -NAVE_X, NAVE_X, y0, y1, 14, 4.2, 'marble', 'marble', upper=(B2, B4))
        # clerestory: a low wall and 14 arched windows a side
        s.gbox(-NAVE_X, NAVE_X, y0 + 0.1 * sy, y1 - 0.1 * sy, B4 - 0.1, 20.75, 'brick')
        P = 2 * NAVE_X / 14
        win = [(-NAVE_X + (i + 0.5) * P - 1.2, -NAVE_X + (i + 0.5) * P + 1.2, 22.0, True) for i in range(14)]
        wall(s, -NAVE_X + 0.3, NAVE_X - 0.3, 20.6, EAVE, win, y0 + 0.1 * sy, y1 - 0.1 * sy, 'brick')
    for sx in (-1, 1):   # nave end walls and gables
        a, b = sorted((sx * NAVE_X, sx * (NAVE_X + 1.6)))
        s.gbox(a, b, -9.9, 9.9, ZF - 0.1, EAVE, 'brick')
        s.prism([(-9.9, EAVE - 0.05), (9.9, EAVE - 0.05), (0.0, RIDGE - 0.4)], a, b, 'brick', 'brick', axis='x')
    # gable roof (a closed wedge; its underside is hidden)
    s.prism([(-10.7, EAVE - 0.4), (10.7, EAVE - 0.4), (0.0, RIDGE)], -NAVE_X - 1.9, NAVE_X + 1.9, ['tile', 'tile', 'tile'], 'tile', axis='x')


def lean_tos(s):
    ex = HX + 0.5
    for sy in (-1, 1):   # long sides: a wedge from the cornice rising to the clerestory wall
        sec = [(sy * (HY + 0.4), B4 - 0.1), (sy * (HY + 0.4), B4 + 0.5), (sy * 9.4, LEAN_IN), (sy * 9.4, B4 - 0.1)]
        s.prism(sec, -ex, ex, ['tile'] * 4, 'tile', axis='x')
    for sx in (-1, 1):   # end aisles
        sec = [(sx * (HX + 0.4), B4 - 0.1), (sx * (HX + 0.4), B4 + 0.5), (sx * (NAVE_X + 0.2), LEAN_IN), (sx * (NAVE_X + 0.2), B4 - 0.1)]
        s.prism(sec, -9.4, 9.4, ['tile'] * 4, 'tile', axis='y')


def build_L0():
    s = Sink(off=(0, -YO))
    podium(s)
    outer_ring(s)
    aisles(s)
    nave(s)
    lean_tos(s)
    return s


def rooms(s):
    """The hall for the shading, clear of the roofs: both storeys of the aisles, and the nave above them."""
    CE.box(s, -HX + T - 0.05, HX - T + 0.05, -WALL_IN - 0.05, WALL_IN + 0.05, 1.4, 17.2, CE.ROOM)
    CE.box(s, -NAVE_X - 0.05, NAVE_X + 0.05, -8.65, 8.65, 17.3, 24.1, CE.ROOM)


def court(s):
    """A sitting of the hundred men's court (centumviri) at the east end of the nave, all est: the praetor's tribunal against the end
    wall, benches for the judges on both sides, one for each party, the water clock that measures the speeches, a rail, and
    benches for the hearers. The west half and the aisles are left to people with other business. Returns lamps and people."""
    z = ZF + 0.12                                                                       # gbox grows the podium by 12 cm
    hall = I.Hall(off=(0.0, YO))
    # the tribunal, 1 m high, with three steps in front
    CE.box(s, 34.6, 40.9, -4.6, 4.6, z - 0.02, z + 1.0, 'marble')
    for k in range(1, 4):
        CE.box(s, 34.7 - 0.36 * (4 - k), 34.65, -1.6 - 0.02 * k, 1.6 + 0.02 * k, z - 0.02, z + 0.25 * k, 'marble')
    CE.box(s, 37.6, 38.1, -0.35, 0.35, z + 1.42, z + 1.5, 'bronze')                      # the praetor's folding chair
    for y in (-0.3, 0.3):
        CE.box(s, 37.62, 38.08, y - 0.04, y + 0.04, z + 0.98, z + 1.44, 'bronze')
    for y in (-3.0, 3.0):                                                               # his clerks
        I.table(s, 36.2, 36.8, y - 0.7, y + 0.7, z + 1.0)
        CE.box(s, 36.35, 36.6, y - 0.35, y - 0.05, z + 1.77, z + 1.81, 'cloth')
        CE.box(s, 36.35, 36.65, y + 0.15, y + 0.4, z + 1.77, z + 1.83, 'bronze_dark')
    # the water clock beside the speakers
    CE.drum(s, 32.2, 1.9, 0.22, 0.3, z - 0.01, z + 0.62, 'marble', 10)
    CE.drum(s, 32.2, 1.9, 0.12, 0.26, z + 0.95, z + 1.3, 'bronze', 10)
    for a in (0, 1, 2):
        x, y = 32.2 + 0.24 * math.cos(2.1 * a), 1.9 + 0.24 * math.sin(2.1 * a)
        CE.box(s, x - 0.02, x + 0.02, y - 0.02, y + 0.02, z + 0.55, z + 1.25, 'bronze')
    for sy in (-1, 1):                                                                  # judges, two rows a side, and the parties
        for r in (4.5, 6.3):
            for x0 in (20.4, 26.2):
                a, b = sorted((sy * r, sy * (r + 0.42)))
                I.bench(s, x0, x0 + 5.2, a, b, z)
        a, b = sorted((sy * 1.0, sy * 3.2))
        I.bench(s, 27.0, 27.42, a, b, z)
        a, b = sorted((sy * 1.1, sy * 8.3))                                             # the rail, open in the middle
        CE.box(s, 18.4, 18.48, a, b, z + 0.86, z + 0.94, 'timber')
        for k in range(5):
            y = a + 0.05 + (b - a - 0.1) * k / 4
            CE.box(s, 18.4, 18.48, y - 0.04, y + 0.04, z - 0.01, z + 0.9, 'timber')
        for x in (14.6, 16.4):                                                          # hearers
            a, b = sorted((sy * 1.2, sy * 6.6))
            I.bench(s, x, x + 0.42, a, b, z)
    # the west half: notaries' tables and benches by the piers
    for x in (-10.5, -22.0):
        for sy in (-1, 1):
            I.table(s, x - 0.8, x + 0.8, sy * 5.6 - 0.35, sy * 5.6 + 0.35, z)
            CE.box(s, x - 0.5, x - 0.15, sy * 5.6 - 0.15, sy * 5.6 + 0.15, z + 0.77, z + 0.81, 'cloth')
            CE.box(s, x + 0.2, x + 0.5, sy * 5.6 - 0.12, sy * 5.6 + 0.12, z + 0.77, z + 0.83, 'bronze_dark')
    for x in (-34.0, -28.0):
        for sy in (-1, 1):
            a, b = sorted((sy * 7.2, sy * 7.62))
            I.bench(s, x, x + 2.6, a, b, z)
    # lamps: by the piers of the nave, on the tribunal, and in the aisles
    P = 2 * NAVE_X / 14
    for i in range(1, 14, 2):
        for sy in (-1, 1):
            hall.stand(s, -NAVE_X + i * P, sy * 7.95, z, 2.0, 2.4)
    for sy in (-1, 1):
        hall.stand(s, 39.8, sy * 4.0, z + 1.0, 1.8, 2.4)
        for i in (-4, -2, 2, 4):
            hall.stand(s, i * 6.4 + 3.2, sy * 14.9, z, 2.0, 2.2)

    # the ways: in through the three straight openings on the Forum side, along the aisle, and up and down the nave
    N = lambda name, x, y, *to, **k: hall.node(name, x, y, k.pop('z', z), *to, **k)
    for name, x in (('a', -13.9), ('b', 1.4), ('c', 13.9)):
        N('S' + name, x, HY + 3.6, z=0.0, door=True)
        N('T' + name, x, HY + 2.3, 'S' + name, z=0.0)
        N('U' + name, x, HY - 0.6, 'T' + name)
        N('O' + name, x, 19.8, 'U' + name)
        N('I' + name, x, 12.6, 'O' + name)
        N('N' + name, x, 2.6 if x > 13 else 0.0, 'I' + name)
    hall.links += [['Oa', 'Ob'], ['Ob', 'Oc'], ['Ia', 'Ib'], ['Ib', 'Ic'], ['Na', 'Nb']]
    N('W', -24.5, 0, 'Na')
    N('W2', -33, 0, 'W')
    N('OW', -27, 19.8, 'Oa')
    N('OE', 27, 19.8, 'Oc')
    N('H', 12.4, 0, 'Nb', 'Nc')                   # behind the hearers' benches
    N('G', 18.0, 0, 'H')                          # the gap in the rail
    N('C', 19.6, 0, 'G')
    N('M', 23.5, 0, 'C')
    for sy, side in ((-1, 's'), (1, 'n')):
        for r, k in ((3.8, 1), (5.6, 2)):         # in front of each row of judges
            N('J%s%d' % (side, k), 19.6, sy * r, 'C' if k == 1 else 'J%s1' % side)
        for x, k in ((14.0, 1), (15.8, 2)):       # and of each row of hearers
            N('H%s%d' % (side, k), x, sy * 0.6, 'H' if k == 1 else 'H%s1' % side)
    for sy, side in ((-1, 's'), (1, 'n')):
        for r, k in ((4.71, 1), (6.51, 2)):
            for x0 in (20.4, 26.2):
                for i in range(6):
                    hall.spot('sit', 'J%s%d' % (side, k), x0 + 0.35 + 0.9 * i, sy * r, z, 180 if sy > 0 else 0, 'court', keep=1)
        for i in range(3):
            hall.spot('sit', 'M', 27.21, sy * (1.35 + 0.75 * i), z, 90, 'court', keep=1)
        for x, k in ((14.81, 1), (16.61, 2)):
            for i in range(6):
                hall.spot('sit', 'H%s%d' % (side, k), x, sy * (1.6 + 0.92 * i), z, 90, 'hearers')
        for i in range(5):
            hall.spot('stand', 'H', 12.6 - 0.3 * (i % 2), sy * (1.2 + 1.0 * i), z, 90, 'hearers')
        for x in (-10.5, -22.0):                  # a notary behind his table, a client before it
            node = 'Na' if x > -15 else 'W'
            hall.spot('stand', node, x + 1.15, sy * 5.6, z, 270, 'business', keep=1)
            hall.spot('stand', node, x, sy * 4.75, z, 0 if sy > 0 else 180, 'business')
        for x in (-34.0, -28.0):
            for i in range(3):
                hall.spot('sit', 'W2', x + 0.45 + 0.85 * i, sy * 7.41, z, 180 if sy > 0 else 0, 'business')
    for node, x, y, n in (('Nb', 3.8, -3.2, 3), ('Nb', -3.4, 2.6, 2), ('Na', -16.0, -1.8, 3), ('W', -27.5, 2.2, 3), ('W2', -36.5, -1.4, 2),
                          ('Oa', -8.6, 19.9, 2), ('OW', -25, 19.4, 3), ('Oc', 8.6, 20.2, 3), ('OE', 25.5, 19.6, 2), ('Ib', 5.6, 12.6, 2)):
        hall.group(node, x, y, z, n, 'business', 0.7, x)
    people = hall.people('court', ['Visitor', 'Someone with business in the Basilica Iulia.'], [7, 17.5], [[7, 70], [8.5, 100], [13, 84], [16, 60]],
                         women=0.12, stay=dict(sit=[120, 500]), radius=100, words=dict(
                             court=['Judge', 'One of the judges, or of those the case is about.'], hearers=['Hearer', 'Someone who has come to listen to the speeches.']))
    return hall, people


def build_L1():
    s = Sink(off=(0, -YO))
    podium(s)
    s.gbox(-HX, HX, -HY, HY, ZF - 0.1, B4, 'travertine')
    s.gbox(-NAVE_X - 1.6, NAVE_X + 1.6, -9.9, 9.9, B4 - 0.1, EAVE, 'brick')
    s.prism([(-10.7, EAVE - 0.4), (10.7, EAVE - 0.4), (0.0, RIDGE)], -NAVE_X - 1.9, NAVE_X + 1.9, ['tile', 'tile', 'tile'], 'tile', axis='x')
    lean_tos(s)
    return s


def main():
    here = C.here_of(__file__ if '__file__' in globals() else '.')
    near, fit = build_L0(), Sink(off=(0, -YO))
    rooms(near)
    hall, people = court(fit)
    C.run(NAME, {NAME + '_L0': near, NAME + '_L1': build_L1(), NAME + '_inside': fit}, here,
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000, NAME + '_inside': 6000})
    I.write_json(here, NAME, hall, people)


if __name__ == '__main__':
    main()
