"""lm-0156 Odeum Domitiani: Domitian's roofed theatre for music and poetry south of his stadium, as in AD 210.

    blender --background --factory-startup --python models/lm-0156_odeum_domitiani_build.py

Builds lm-0156_odeum_domitiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the orchestra on the ground (Z = 0). The seats are on -Y (south in the plan), the stage and the porch on +Y.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_theatre_common as T
import lm_cella as cella
from lm_common import Turned, column, wall

NAME = 'lm-0156_odeum_domitiani'
NB, RO, WALL, R_ORCH = 24, 42.0, 2.6, 14.0
TIERS = [(-0.2, 8.4, 1.4, 5.2), (8.3, 16.4, 1.3, 4.4), (16.3, 23.4, 1.2, 3.7)]
EAVE, APEX = 24.6, 37.0
CORN = [(8.0, 8.8, 0.4), (16.0, 16.8, 0.4), (23.9, EAVE - 0.02, 0.6)]
SEATS = [(RO - WALL - 0.5, 18.0), (33.0, 13.0), (33.0, 12.4), (25.0, 7.5), (25.0, 6.9), (19.0, 3.0), (16.0, 1.8), (R_ORCH, 1.4)]
DEPTH, WING_IN = 14.0, 20.0
WAYS = dict(amb=36.2, spring=5.4, gates=(2, 6, 10, 13, 17, 21), cells=(4, 8, 15, 19), cell_r=30.0, cell_z=3.6, door=3.8, mouth=(19.0, 3.0), head=(23.5, 5.4, 5.92))
STAGE = dict(doors=[(0.0, 1.5, 6.0), (-8.53, 1.1, 4.8), (8.53, 1.1, 4.8)], pas=(0.1, 3.6, 4.0), flights=(-8.53, 8.53), hall=(23.0, 39.0, 4.8, 11.6, 6.0))
HX = T.corner(RO, NB)
RE = HX + 0.9                                               # edge of the roof
STONE, BRICK, WHITE, GREEN = 'travertine', 'brick', 'marble', 'marble_cipollino'


class Sink(C.Sink):
    """The theatre helpers build in tufa; this theatre is of brick."""
    def poly(self, pts, look, mat):
        super().poly(pts, look, BRICK if mat == 'tufa' else mat)


def under(r):
    """Height of the underside of the roof at the distance r from the middle."""
    return APEX - 0.6 - (APEX - EAVE) * r / RE


def roof(s, nb=NB, fine=True):
    """Half a cone over the seats, running into a gable over the stage house."""
    P = lambda r, i, z: (r * math.cos(math.pi * (1 + i / nb)), r * math.sin(math.pi * (1 + i / nb)), z)
    for i in range(nb):
        a = math.pi * (1 + (i + 0.5) / nb)
        c, d = math.cos(a), math.sin(a)
        s.poly([P(RE, i, EAVE), P(RE, i + 1, EAVE), (0, 0, APEX)], (c, d, 2), 'tile')
        s.poly([P(RE, i, EAVE - 0.6), P(RE, i + 1, EAVE - 0.6), (0, 0, APEX - 0.6)], (-c, -d, -2), 'timber')
        s.poly([P(RE, i, EAVE - 0.6), P(RE, i + 1, EAVE - 0.6), P(RE, i + 1, EAVE), P(RE, i, EAVE)], (c, d, 0), STONE)
        if fine:                                                            # rafters
            t = Turned(s, 0, 0, math.degrees(math.pi * (1 + i / nb)) - 90)
            if i:
                t.poly([(-0.22, 0.6, under(0.6) - 0.5), (0.22, 0.6, under(0.6) - 0.5), (0.22, 39.6, under(39.6) - 0.5), (-0.22, 39.6, under(39.6) - 0.5)], (0, 0, -1), 'timber')
                for e in (-1, 1):
                    t.poly([(e * 0.22, 0.6, under(0.6) - 0.5), (e * 0.22, 39.6, under(39.6) - 0.5), (e * 0.22, 39.6, under(39.6) + 0.1), (e * 0.22, 0.6, under(0.6) + 0.1)], (e, 0, 0), 'timber')
    y1 = DEPTH + 2.0
    s.poly([(-RE, 0, EAVE), (0, 0, APEX), (0, y1, APEX), (-RE, y1, EAVE)], (-1, 0, 3), 'tile')
    s.poly([(RE, 0, EAVE), (0, 0, APEX), (0, y1, APEX), (RE, y1, EAVE)], (1, 0, 3), 'tile')
    s.poly([(-RE, 0, EAVE - 0.6), (0, 0, APEX - 0.6), (0, y1, APEX - 0.6), (-RE, y1, EAVE - 0.6)], (1, 0, -3), 'timber')
    s.poly([(RE, 0, EAVE - 0.6), (0, 0, APEX - 0.6), (0, y1, APEX - 0.6), (RE, y1, EAVE - 0.6)], (-1, 0, -3), 'timber')
    for e in (-1, 1):
        s.poly([(e * RE, 0, EAVE - 0.6), (e * RE, y1, EAVE - 0.6), (e * RE, y1, EAVE), (e * RE, 0, EAVE)], (e, 0, 0), STONE)
        s.poly([(e * RE, y1, EAVE - 0.6), (0, y1, APEX - 0.6), (0, y1, APEX), (e * RE, y1, EAVE)], (0, 1, 0), STONE)


def trusses(s):
    """The nine columns on the upper walk that carry the roof, their beams, and the trusses over the stage."""
    r = 27.0
    top = under(r) - 0.5
    pts = [(r * math.cos(a), r * math.sin(a)) for a in [math.pi * (1 + k / 10) for k in range(11)]]
    for x, y in pts[1:-1]:
        s.box(x - 1.15, x + 1.15, y - 1.15, y + 1.15, 7.4, 9.7, WHITE)
        column(s, x, y, 9.65, 1.5, top - 1.1 - 9.65, shaft=GREEN)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        l = math.hypot(x1 - x0, y1 - y0)
        t = Turned(s, (x0 + x1) / 2, (y0 + y1) / 2, math.degrees(math.atan2(y1 - y0, x1 - x0)))
        cella.box(t, -l / 2 - 0.1, l / 2 + 0.1, -0.55, 0.55, top - 1.15, top + 0.02, 'timber')
    for y in (0.3, DEPTH - 0.8):
        s.box(-HX + 1.0, HX - 1.0, y - 0.35, y + 0.35, 23.2, 24.1, 'timber')
        s.box(-0.4, 0.4, y - 0.33, y + 0.33, 24.0, APEX - 0.8, 'timber')
        for e in (-1, 1):
            for a, b in ((14.0, 0.4), (14.0, 26.0)):
                za, zb = 24.0, under(b)
                s.prism([(e * a - 0.35, za), (e * a + 0.35, za), (e * b + 0.35, zb), (e * b - 0.35, zb)], y - 0.25, y + 0.25, 'timber', 'timber', axis='y')
    for e in (-1, 1):                                                       # piers beside the stage
        s.box(*sorted((e * 20.2, e * 22.4)), -0.25, 1.95, 15.9, 23.3, WHITE)
        s.box(*sorted((e * (r - 1.0), e * (r + 1.0))), -0.24, 1.94, 15.9, top - 1.1, WHITE)


def house(s, fine=True):
    """The street front of the stage house: a wall under a gable, with a porch before the three doors."""
    y0, y1 = DEPTH - 0.05, DEPTH + 1.1
    if fine:
        doors = [(x - a, x + a, h, False) for x, a, h in STAGE['doors']]
        wall(s, -HX - 0.1, HX + 0.1, -1.0, 12.4, doors, y0, y1, BRICK)
        s.box(-HX - 0.1, HX + 0.1, y0 + 0.02, y1 - 0.02, 12.35, 16.0, BRICK)
        wins = [(x - 1.3, x + 1.3, 19.6, True) for x in (-36, -30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36)]
        wall(s, -HX - 0.1, HX + 0.1, 15.9, EAVE - 0.5, wins, y0, y1, BRICK)
        for x, a, h in STAGE['doors']:
            T.door_frame(s, x, a, 0.0, h, y1, 1, WHITE)
        for x in [-HX + 0.9 + (2 * HX - 1.8) * i / 14 for i in range(15)]:
            if abs(x) > 15:
                s.box(x - 0.7, x + 0.7, y1 - 0.05, y1 + 0.35, -1.0, 15.3, STONE)
            s.box(x - 0.6, x + 0.6, y1 - 0.05, y1 + 0.3, 16.5, 23.4, STONE)
        for z0, z1, d in ((15.2, 16.55, 0.55), (23.3, EAVE - 0.45, 0.6)):
            s.box(-HX - 0.4, HX + 0.4, y1 - 0.1, y1 + d, z0, z1, STONE)
        for e in (-1, 1):                                                   # upper walls of the wings
            wall(s, 0.02, y0 + 0.1, 15.9, EAVE - 0.3, [(4.0, 6.4, 19.6, True), (8.6, 11.0, 19.6, True)], *sorted((e * (HX - 1.6), e * (HX + 0.08))), BRICK, axis='y')
    s.prism([(-HX - 0.1, EAVE - 0.55), (HX + 0.1, EAVE - 0.55), (0, APEX - 0.75)], y0 + 0.03, y1 - 0.03, BRICK, BRICK, axis='y')
    if fine:                                                                # Apollo between Muses in the gable, and on its corners
        for x, h in ((0, 6.0), (-5.0, 4.6), (5.0, 4.6), (-10.0, 3.8), (10.0, 3.8), (-15.0, 3.0), (15.0, 3.0), (-20.0, 2.2), (20.0, 2.2)):
            cella.figure(Turned(s, x, y1 + 0.32, -x * 1.2), 0, 0, EAVE - 0.5, h, WHITE)
        for x, z in ((0, APEX - 0.05), (-HX + 0.4, EAVE + 0.1), (HX - 0.4, EAVE + 0.1)):
            cella.figure(Turned(s, x, y1 + 0.2, 0), 0, 0, z, 3.6, WHITE)
    # the porch
    yc = DEPTH + 5.6
    s.box(-15.4, 15.4, DEPTH, yc + 1.3, -1.0, -0.02, STONE)
    for i in range(8):
        x = -14.0 + 4.0 * i
        if fine:
            column(s, x, yc, -0.03, 1.1, 9.2, shaft=GREEN)
        else:
            s.box(x - 0.5, x + 0.5, yc - 0.5, yc + 0.5, -0.03, 9.2, GREEN)
    s.box(-14.8, 14.8, yc - 0.75, yc + 0.75, 9.15, 10.5, WHITE)
    s.box(-15.2, 15.2, yc - 0.8, yc + 1.25, 10.45, 10.95, WHITE)
    for e in (-1, 1):
        s.box(*sorted((e * 13.3, e * 14.75)), y1 - 0.1, yc - 0.7, 9.17, 10.9, WHITE)
        if fine:
            s.box(*sorted((e * 13.4, e * 14.6)), y1 - 0.05, y1 + 0.5, -0.5, 9.2, WHITE)
    s.prism([(y1 - 0.05, 10.8), (yc + 1.3, 10.8), (yc + 1.3, 11.1), (y1 - 0.05, 13.6)], -15.25, 15.25, [WHITE, WHITE, 'tile', WHITE], WHITE, axis='x')
    if fine:
        s.box(-13.4, 13.4, y1 - 0.02, yc - 0.7, 10.3, 10.85, 'timber')


def floor(s):
    rc = T.corner(RO, NB) + 0.5
    pts = [(rc * math.cos(math.pi * (1 + k / NB)), rc * math.sin(math.pi * (1 + k / NB))) for k in range(NB + 1)]
    K.slab_poly(s, pts + [(rc, DEPTH + 1.3), (-rc, DEPTH + 1.3)], -1.5, 0.0, STONE, STONE)


def build_L0():
    s = Sink()
    floor(s)
    T.facade(s, NB, RO, WALL, TIERS, EAVE - 0.5, CORN, mat_in=BRICK)
    T.cavea(s, NB, RO - WALL, SEATS, R_ORCH, mat_core=BRICK, mat_seat=WHITE, ways=WAYS)
    T.orchestra_steps(s, R_ORCH, SEATS[-1][1])
    K.revolve(s, [(0, -0.5), (R_ORCH - 0.4, -0.5), (R_ORCH - 0.4, 0.02), (0, 0.02)], [WHITE] * 3, sides=20, a0=math.pi, a1=2 * math.pi)
    K.revolve(s, [(0, -0.4), (6.0, -0.4), (6.0, 0.035), (0, 0.035)], [GREEN] * 3, sides=16, a0=math.pi, a1=2 * math.pi)
    T.scaena(s, HX, DEPTH, WING_IN, 16.0, 20.5, col_mat=WHITE, ways=STAGE)
    roof(s)
    trusses(s)
    house(s)
    for i in range(0, NB, 2):                                               # poets and singers in the arches of the second storey
        a = math.pi * (1 + (i + 0.5) / NB)
        t = Turned(s, (RO - 0.9) * math.cos(a), (RO - 0.9) * math.sin(a), math.degrees(a) - 90)
        cella.box(t, -0.6, 0.6, -0.5, 0.5, 8.2, 9.5, WHITE)
        cella.figure(t, 0, 0, 9.48, 2.6, WHITE)
    for x0, y0, y1 in ((38.6, -8.0, DEPTH - 0.1), (35.0, -17.0, 0.0), (28.0, -26.5, 0.0), (18.0, -34.0, 0.0), (8.0, -37.6, 0.0)):
        cella.box(s, -x0, x0, y0, y1, -0.02, 36.4, cella.ROOM)
    return s


def build_L1():
    s = Sink()
    K.revolve(s, [(R_ORCH, -1.0), (HX, -1.0), (HX, EAVE - 0.5), (R_ORCH, EAVE - 0.5)], [STONE] * 4, sides=12, a0=math.pi, a1=2 * math.pi)
    s.box(-HX, HX, -0.3, DEPTH + 1.1, -1.0, EAVE - 0.5, BRICK)
    roof(s, 12, False)
    house(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
