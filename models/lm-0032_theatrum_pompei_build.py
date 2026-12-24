"""lm-0032 Theatrum Pompei with its Porticus Pompeiana: Pompey's theatre of 55 BC, the Temple of Venus Victrix at the top of the
cavea, the stage building and the four-sided portico garden behind it, with the Curia at its east end, as in AD 211.
 The same model serves the city and the shows (src/theatre/).

    blender --background --factory-startup --python models/lm-0032_theatrum_pompei_build.py

Builds _L0, _L1, what stands in the rooms and porticoes (_inside, with lm-0032_theatrum_pompei_inside.json) and the boxes of the
rooms (_rooms) in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the orchestra on the ground (Z = 0). The cavea is on -Y, the stage, scaena and portico garden on +Y (north at heading 0).
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
import lm_common as C
import lm_forum_common as F
import lm_campus_common as K
import lm_theatre_common as T
import lm_scaenae_frons as S
import lm_cella as L
import lm_halls as H
import palace_rooms as R
import MT_thermae_titi_build as B

NAME = 'lm-0032_theatrum_pompei'
B.PALETTE.update(tile=0xb06a48, tufa=0x9c8a68, granite=0xb0b0ac, granite_red=0xb58a7a, marble_giallo=0xd8b765, marble_pavonazzetto=0xa890a8, marble_black=0x2b2a2c,
                 bronze_gilt=0xd4af4e, shadow=0x2b2622, porphyry=0x6b2f36, serpentine=0x44624c, painted_black=0x2f2a28, painted_green=0x5f7a58, cocciopesto=0xb98a72,
                 wood_weathered=0x8a7050, hemp=0x9b8a62, woolPurple=0x6e2c4c, basalt_wear=0x8a867d)


class Sink(C.Sink):
    """The Sink of the monuments, which the helpers of the interiors (`add`) can write into as well."""
    def add(self, pts, look, mat):
        self.poly(pts, look, mat)


NB = 45
RO = 74.8                        # facade apothem: about 150 m across (Wikipedia en and it)
WALL = 3.6
RI = RO - WALL
R_ORCH = 22.0                    # est
# three arcades one over the other (Doric, Ionic, Corinthian) and an attic; heights est, about 35 m in all
TIERS = [(-0.2, 10.6, 1.7, 7.4), (10.5, 20.2, 1.6, 5.4), (20.1, 28.7, 1.5, 4.7)]
ATTIC = 36.4
CORN = [(10.1, 11.0, 0.5), (19.8, 20.6, 0.5), (28.3, 29.1, 0.5), (35.8, 36.8, 0.6)]
ORDER = [(0.0, 10.12, 0.95, 'granite_red'), (11.0, 19.82, 0.85, 'travertine'), (20.6, 28.32, 0.75, 'travertine')]       # columns on the piers
Z_TOP = 30.0                     # the top walk of the cavea, where the temple stands
# Four tiers at 32 to 38 degrees (est), so that rows can be sat on and the stairs between them climbed; the seating.js table repeats them.
SEATS = [(60.0, Z_TOP), (47.0, 20.0), (47.0, 19.2), (34.0, 9.8), (34.0, 9.0), (27.0, 4.6), (R_ORCH, 1.4)]
# Ways in after the pattern of the Theatre of Marcellus (est): a corridor behind the arcade, six vaults through to the lowest seats
# (none on the axis, where the stair to the temple stands), blind vaults between them; the side passages with a hall on each.
WAYS = dict(amb=67.7, spring=8.5, gates=(4, 10, 16, 28, 34, 40), cells=(2, 6, 8, 12, 14, 18, 20, 24, 26, 30, 32, 36, 38, 42), cell_r=60.0,
            cell_z=4.4, door=4.6, mouth=(27.0, 4.6), head=(32.0, 7.2, 7.74))
STAGE = dict(pas=(0.1, 4.1, 4.6), flights=(-8.32, 8.32), hall=(35.0, 71.0, 5.5, 20.0, 8.0))
TERRACE = 51.8                   # radius of the front of the temple's terrace, which stands out over the upper seats
GAP = (19, 26)                   # facets of the top colonnade left out for the temple
R_COL, Z_COL = 64.2, 4.2         # top colonnade: radius, height of its columns (est)
SHRINES = (10, 16, 28, 34)       # facets with the small shrines: Honos, Virtus, Felicitas and one whose name is not certain
SCAFFOLD = (33, 39)              # facets under repair (AD 209 to 211; that part of the wall est)
DEPTH, WING_IN, H_WING = 22.0, 32.0, 30.0
HALF_X = T.corner(RO, NB)
HX, DEPTH_P, LEN_P = 90.0, 15.0, 135.0       # porticus: 180 by 135 m (est), porticoes 15 m deep
YS0 = DEPTH + 0.3
YS1 = YS0 + LEN_P
GATE = (79.4, 82.6, 5.4)          # doorways in the ends of the south portico: from x, to x, head (est); the ends of the north one are closed
ROWS = (3.0, 9.0)
PITCH, D, HC, WALL_H = 5.0, 1.1, 9.0, 14.0
# The Curia: a hall of about 20 by 24 m (the remains in Largo Argentina), walled up after 44 BC, with a latrine before it (Cassius Dio)
CX0, CX1, CY0, CY1 = -84.0, -52.0, YS1 + 0.3, YS1 + 30.0             # its paved platform
HALL = (-80.0, -56.0, CY0 + 8.6, CY0 + 28.6)                          # clear: x0, x1, y0, y1
LATR = (-80.0, -56.0, CY0 + 1.2, CY0 + 6.8)
DOOR_L = (-69.1, -66.9, 3.4)
FL = 0.1                                                              # their floor
AT = lambda k: math.pi * (1 + k / NB)
LAMPS, TEXTS, WATERS = [], [], []


def spot(a, r):
    return r * math.cos(a), r * math.sin(a)


def radial(s, a, r=0.0, z=0.0):
    """A frame at radius r: local +X along the wall, +Y outwards."""
    c, n = math.cos(a), math.sin(a)
    return K.Xf(s, (r * c, r * n), ex=(-n, c), ey=(c, n), dz=z)


# ---------------------------------------------------------------- the theatre
def temple(s):
    """Venus Victrix on her terrace, and the stair up the middle of the seats that leads to her (the seats were its steps, Tertullian)."""
    s.step(-11.0, 11.0, -RI - 0.5, -TERRACE, 14.0, Z_TOP + 0.03, 'tufa', top='travertine')
    z0, n, r0 = SEATS[-1][1], 96, R_ORCH + 0.35
    d, rise = (TERRACE - r0) / (n - 1), (Z_TOP + 0.03 - z0) / n
    for k in range(1, n):                        # each step a block down into the seats under it
        r = r0 + d * (k - 1)
        low = z0 + (r - R_ORCH) * 0.6            # just under the slope of the seats
        s.box(-2.5, 2.5, -r - d - 0.02, -r, low - 0.5, z0 + rise * k, 'marble')
    t = K.Xf(s, (0.0, -64.4), dz=Z_TOP + 0.03)
    F.temple(t, 9.2, 8.0, -7.5, 2.4, 6, 5, 7.4, 6.0, -5.5, 1.1, 8.6, (5.6, -5.2, 2.6), stair=3.2, steps=8, tread=0.4, rise=3.0)


def facade_orders(s):
    """Columns on the piers of the three arcades: red granite below (found on the site), stone above; the masts of the awning at the top."""
    rc = T.corner(RO, NB)
    for k in range(NB + 1):
        a = AT(k)
        if k in (0, NB):
            a += (0.004 if k == 0 else -0.004)
        for z0, z1, d, m in ORDER:
            x, y = spot(a, rc + 0.08)
            t = radial(s, a, rc + 0.08)
            s.cyl(x, y, d / 2, z0 + 0.35, z1 - 0.4, m, sides=8, top=False)
            t.box(-d * 0.7, d * 0.7, -0.3, d * 0.7, z0 - 0.02, z0 + 0.4, 'travertine')
            t.box(-d * 0.7, d * 0.7, -0.3, d * 0.7, z1 - 0.45, z1 + 0.02, 'travertine')
        t = radial(s, a, rc)
        t.box(-0.3, 0.3, -0.1, 0.95, 30.0, 30.6, 'travertine')
        s.cyl(*spot(a, rc + 0.62), 0.16, 30.55, 41.5, 'wood_weathered', sides=5)


def top_colonnade(s):
    """The covered walk above the seats, with the four small shrines in it, either side of the temple's terrace."""
    r_in = T.corner(RI, NB) + 0.25
    for i0, i1 in ((0, GAP[0]), (GAP[1], NB)):
        a0, a1 = AT(i0) + (0.002 if i0 == 0 else 0), AT(i1) - (0.002 if i1 == NB else 0)
        K.revolve(s, [(R_COL + 0.45, Z_TOP + Z_COL - 0.03), (R_COL + 0.45, Z_TOP + Z_COL + 0.8), (R_COL - 0.45, Z_TOP + Z_COL + 0.8), (R_COL - 0.45, Z_TOP + Z_COL - 0.03)], 'marble', sides=i1 - i0, a0=a0, a1=a1)
        K.revolve(s, [(r_in, 36.0), (r_in, 36.35), (R_COL - 1.0, 35.3), (R_COL - 1.0, 34.95)], ['timber', 'tile', 'tile', 'timber'], sides=i1 - i0, a0=a0, a1=a1)
        for k in range(i0, i1 + 1):
            a = min(max(AT(k), a0 + 0.008), a1 - 0.008)
            t = radial(s, a, R_COL, Z_TOP)
            t.box(-0.45, 0.45, -0.45, 0.45, -0.05, 0.3, 'marble')
            t.cyl(0, 0, 0.34, 0.28, Z_COL - 0.4, 'marble_cipollino', sides=8, top=False)
            t.box(-0.42, 0.42, -0.42, 0.42, Z_COL - 0.42, Z_COL, 'marble')
    for i in SHRINES:
        a = AT(i + 0.5)
        t = radial(s, a, 0.0, Z_TOP)                 # local +Y points out of the theatre: the shrine looks the other way
        t.box(-2.0, -1.6, 66.4, 71.0, -0.05, 5.0, 'marble')
        t.box(1.6, 2.0, 66.4, 71.0, -0.05, 5.0, 'marble')
        t.box(-1.65, 1.65, 70.6, 71.0, -0.05, 5.0, 'marble')
        t.box(-1.65, 1.65, 66.4, 66.8, 3.6, 5.0, 'marble')
        t.box(-1.65, 1.65, 66.5, 70.7, -0.05, 0.14, 'marble_giallo')
        t.box(-2.7, 2.7, 62.6, 71.0, 4.98, 5.5, 'marble')
        t.prism([(-2.9, 5.48), (2.9, 5.48), (0.0, 7.1)], 62.4, 71.0, ['tile'] * 3, 'marble', axis='y')
        K_ = t.box
        for x in (-1.9, 1.9):
            K_(x - 0.35, x + 0.35, 62.85, 63.55, -0.05, 0.25, 'marble')
            t.cyl(x, 63.2, 0.27, 0.2, 4.7, 'porphyry', sides=8, top=False)
            K_(x - 0.33, x + 0.33, 62.87, 63.53, 4.65, 5.0, 'marble')


def scaffolding(s):
    """Poles, ledgers, planks and ladders before six bays of the facade, a hoist at the top: the repairs of AD 209 to 211."""
    i0, i1 = SCAFFOLD
    n, lift, r0, r1 = 2 * (i1 - i0), 2.45, RO + 0.75, RO + 2.45
    tops = [6, 9, 11, 13, 13, 14, 14, 14, 13, 13, 12, 10, 8]                     # lifts at each pole
    wood = 'wood_weathered'
    A = lambda j: AT(i0 + j / 2)
    r_at = lambda j, r: r / math.cos((j % 2 == 0) * math.pi / (2 * NB))
    for j in range(n + 1):
        h = tops[j] * lift
        s.cyl(*spot(A(j), r_at(j, r1)), 0.11, -0.4, h + 1.1, wood, sides=5)
        for q in range(1, tops[j] + 1):                                          # putlogs into the wall
            radial(s, A(j), 0.0).box(-0.07, 0.07, RO - 0.2, r_at(j, r1) + 0.3, q * lift - 0.24, q * lift - 0.1, wood)
    for j in range(n):
        top = min(tops[j], tops[j + 1])
        am = (A(j) + A(j + 1)) / 2
        t = radial(s, am, 0.0)
        w = math.dist(spot(A(j), r_at(j, r1)), spot(A(j + 1), r_at(j + 1, r1))) / 2 + 0.1
        for q in range(1, top + 1):
            t.box(-w, w, r1 - 0.2, r1 - 0.06, q * lift - 0.36, q * lift - 0.22, wood)
            if q % 2 == 0 or q == top:
                t.box(-w, w, r0 + 0.1, r1 + 0.15, q * lift - 0.1, q * lift - 0.03, 'timber')
                t.box(-w, w, r1 - 0.13, r1 - 0.03, q * lift + 0.95, q * lift + 1.05, wood)
        if j % 3 == 1:                                                           # a brace across two lifts
            for q in range(0, top - 2, 3):
                z0, z1 = q * lift + 0.2, (q + 3) * lift - 0.3
                t.poly([(-w, r1 + 0.14, z0), (-w, r1 + 0.14, z0 + 0.22), (w, r1 + 0.14, z1 + 0.22), (w, r1 + 0.14, z1)], (0, 1, 0), wood)
                t.poly([(-w, r1 + 0.12, z0), (-w, r1 + 0.12, z0 + 0.22), (w, r1 + 0.12, z1 + 0.22), (w, r1 + 0.12, z1)], (0, -1, 0), wood)
    for q in range(0, 12, 2):                                                    # ladders from deck to deck
        j = 5 + (q // 2) % 3
        t = radial(s, (A(j) + A(j + 1)) / 2, 0.0)
        z0, z1 = q * lift - (0.03 if q else 0.2), (q + 2) * lift + 0.9
        for x in (-0.25, 0.22):
            t.prism([(r1 - 0.35, z0), (r1 - 0.25, z0), (r0 + 0.6, z1), (r0 + 0.5, z1)], x, x + 0.06, wood, wood, axis='x')
        for i in range(11):
            f = (i + 0.7) / 12
            y, z = r1 - 0.3 + (r0 + 0.55 - r1 + 0.3) * f, z0 + (z1 - z0) * f
            t.box(-0.22, 0.24, y - 0.03, y + 0.03, z - 0.03, z + 0.03, wood, faces='yYZz')
    # the hoist: two legs leaning out over the street, a pulley, a rope with a block of stone on its way up
    t = radial(s, A(7), 0.0)
    zt = 14 * lift
    for x in (-1.2, 1.2):
        t.prism([(r0 + 0.2, zt), (r0 + 0.45, zt), (r1 + 1.6, zt + 5.2), (r1 + 1.35, zt + 5.2)], x - 0.1 if x < 0 else x - 0.1, x + 0.1, wood, wood, axis='x')
    t.box(-1.5, 1.5, r1 + 1.3, r1 + 1.6, zt + 5.0, zt + 5.3, wood)
    t.box(-0.15, 0.15, r1 + 1.25, r1 + 1.65, zt + 4.5, zt + 5.0, 'bronze_dark')
    t.box(-0.04, 0.04, r1 + 1.41, r1 + 1.49, 19.4, zt + 4.6, 'hemp')
    t.box(-0.7, 0.7, r1 + 1.0, r1 + 1.9, 18.2, 19.1, 'travertine')
    for x in (-0.5, 0.42):
        t.prism([(x, 19.0), (x + 0.08, 19.0), (0.05, 19.55), (-0.03, 19.55)], r1 + 1.41, r1 + 1.49, 'hemp', 'hemp', axis='y')


def stage_building(s):
    y0, y1, sp = STAGE['pas']
    w = Sink()
    T.wings(w, HALF_X, DEPTH, WING_IN, H_WING, STAGE, 'marble')
    for f, m in zip(w.F, w.M):                       # as in the Theatre of Marcellus, but plastered
        n = len(s.V)
        s.V.extend(w.V[i] for i in f)
        s.F.append(list(range(n, n + len(f))))
        s.M.append('stucco_white' if m == 'tufa' else m)
    S.wall(s)
    S.orders(s)
    S.stage(s, WING_IN)
    S.roof(s, 35.2)
    for x, a, h in S.DOORS:
        front = S.Y0 + (S.SQ[1] if x == 0 else S.RN if abs(x) == S.XN else 0.0)
        T.door_frame(s, x, a, 0.0, h, DEPTH, 1)
        T.door_frame(s, x, a, S.STAGE_Z, h, front - (0.12 if abs(x) == S.XN else 0.0), -1, w=0.4)
        T.stair(s, x - a - 0.05, x + a + 0.05, DEPTH - 0.1, DEPTH - 2.95, S.STAGE_Z, 8, 'travertine')      # up through the thickness of the wall
    for x in STAGE['flights']:
        T.stair(s, x - 1.3, x + 1.3, S.STAGE_Y - 2.3, S.STAGE_Y, S.STAGE_Z, 8, 'travertine')
    # doors in the ends of the wings on the stage, for the ways to the forum and abroad (Vitruvius V 6): closed
    for k in (-1, 1):
        face = R.Face('y', k * WING_IN, -k, S.STAGE_Z)
        for a, b, z, z2, d, m in ((7.5, 9.7, 0.0, 4.4, 0.05, 'bronze_dark'), (7.1, 7.5, 0.0, 4.8, 0.16, 'marble'), (9.7, 10.1, 0.0, 4.8, 0.16, 'marble'), (6.9, 10.3, 4.8, 5.3, 0.25, 'marble')):
            face.ledge(s, a, b, z, z2, d, m)
    # roofs of the wings; bands and flat pillars outside, in line with the arcades and over the roof of the portico
    for k in (-1, 1):
        a, b = sorted((k * 35.0, k * (HALF_X + 0.5)))
        s.prism([(-0.75, H_WING - 0.05), (DEPTH + 0.6, H_WING - 0.05), (DEPTH / 2, H_WING + 3.4)], a, b, ['tile'] * 3, 'travertine', axis='x')
        for z0, z1, pr in CORN[:3]:
            a, b = sorted((k * (HALF_X - 0.1), k * (HALF_X + pr)))
            s.box(a, b, 0.35, DEPTH + 0.3, z0, z1, 'travertine')
        for y in (6.0, 11.2, 16.4, 21.4):
            for z0, z1, d, m in ORDER:
                a, b = sorted((k * (HALF_X - 0.1), k * (HALF_X + 0.28)))
                s.box(a, b, y - 0.45, y + 0.45, z0 - 0.2, z1, 'travertine')
        for y in (8.6, 13.8, 18.9):
            for z in (13.0, 22.4):
                blind(s, R.Face('y', k * HALF_X, k), y, z, 1.6, 3.6)
    s.box(-HALF_X, HALF_X, DEPTH - 0.1, DEPTH + 0.35, 20.3, 20.9, 'travertine')
    s.box(-HALF_X, HALF_X, DEPTH - 0.1, DEPTH + 0.45, 28.3, 29.05, 'travertine')
    f = R.Face('x', DEPTH, 1)
    for i in range(-9, 10):
        x = 8.0 * i
        s.box(x - 0.5, x + 0.5, DEPTH - 0.1, DEPTH + 0.25, 13.0, 28.4, 'travertine')
        if i < 9:
            blind(s, f, x + 4.0, 15.2, 1.8, 3.6)
            blind(s, f, x + 4.0, 22.6, 1.8, 3.6)


def blind(s, f, u, z, w, h):
    """A blind window: a dark field in a stone frame."""
    f.quad(s, u - w / 2, u + w / 2, z, z + h, 0.03, 'shadow')
    f.ledge(s, u - w / 2 - 0.25, u - w / 2, z - 0.3, z + h, 0.14, 'travertine')
    f.ledge(s, u + w / 2, u + w / 2 + 0.25, z - 0.3, z + h, 0.14, 'travertine')
    f.ledge(s, u - w / 2 - 0.45, u + w / 2 + 0.45, z + h, z + h + 0.35, 0.22, 'travertine')
    f.ledge(s, u - w / 2, u + w / 2, z - 0.3, z, 0.2, 'travertine')


# ---------------------------------------------------------------- the portico and the Curia
def porticus(s):
    XC = HX - DEPTH_P
    gate = [(*GATE, False)]
    for sx in (-1, 1):
        F.portico(s, XC, HX, YS0, YS1, sx, (XC + ROWS[0], XC + ROWS[1]), PITCH, D, HC, WALL_H, 1.6, 'tufa', shaft='granite', floor_in=0.05, ends=(gate, gate) if sx > 0 else ([], []))
    for y, out in ((YS0, -1), (YS1, 1)):                    # the two gates of the garden, from the street on the south flank
        T.door_frame(s, (GATE[0] + GATE[1]) / 2, (GATE[1] - GATE[0]) / 2, F.FLOOR, GATE[2], y, out, 'travertine')
        s.box(GATE[0] - 0.6, GATE[1] + 0.6, *sorted((y - out * 0.1, y + out * 0.55)), -0.6, 0.15, 'travertine')
    east = K.Xf(s, (0.0, YS1 - DEPTH_P), ex=(0.0, 1.0), ey=(1.0, 0.0))
    F.portico(east, 0.0, DEPTH_P, -XC, XC, 1, ROWS, PITCH, D, HC, WALL_H, 1.6, 'tufa', shaft='granite', floor_in=0.05,
              notches=[(DOOR_L[0], DOOR_L[1], DOOR_L[2], False)])
    west = K.Xf(s, (0.0, YS0 + DEPTH_P), ex=(0.0, -1.0), ey=(1.0, 0.0))
    F.portico(west, 0.0, DEPTH_P, -XC, XC, 1, ROWS, PITCH, D, HC, WALL_H, 1.6, 'tufa', shaft='granite', floor_in=0.05,
              notches=[(x - a - 0.1, x + a + 0.1, h + 0.2, False) for x, a, h in S.DOORS])                  # the stage doors go through


BREACH = [(-58.25, -0.6), (-58.2, 0.7), (-57.95, 0.75), (-57.95, 1.7), (-57.7, 1.72), (-57.7, 2.25), (-56.85, 2.2), (-56.85, 1.5), (-56.6, 1.45), (-56.6, -0.6)]


def curia(s):
    """The hall where Caesar fell, against the east end wall of the portico, behind Temples B and C. At heading 90 +Y is east and +X
    is south, so x -84 to -52 puts it on the north half. A latrine lies before the walled-up hall; somebody has broken a hole into it."""
    s.box(CX0, CX1, CY0, CY1, -1.5, 0.0, 'travertine')
    x0, x1, y0, y1 = HALL
    s.box(x0 - 0.2, x1 + 0.2, LATR[2] - 0.2, y1 + 0.2, -0.6, FL, 'travertine')
    a, b, h = DOOR_L
    C.wall(s, x0 - 2.0, x1 + 2.0, -0.6, 15.5, [(a, b, h, False)], CY0 - 0.32, LATR[2], 'tufa')
    s.box(a, b, CY0 - 1.95, LATR[2] - 0.1, -0.5, 0.22, 'travertine')
    s.box(x0 - 2.0, x0, LATR[2] - 0.05, y1 + 1.0, -0.6, 15.5, 'tufa')
    s.box(x1, x1 + 2.0, LATR[2] - 0.05, y1 + 1.0, -0.6, 15.5, 'tufa')
    s.box(x0 - 0.05, x1 + 0.05, y1, y1 + 1.0, -0.6, 15.5, 'tufa')
    s.prism([(x0 - 0.1, -0.6)] + BREACH + [(x1 + 0.1, -0.6), (x1 + 0.1, 15.0), (x0 - 0.1, 15.0)], LATR[3], HALL[2], 'tufa', 'tufa', axis='y')
    s.box(x0 - 0.1, x1 + 0.1, LATR[2] - 0.1, LATR[3] + 0.1, 5.2, 5.6, 'timber')
    s.box(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, 13.6, 14.0, 'timber')
    for k in range(1, 7):
        x = x0 + (x1 - x0) * k / 7
        s.box(x - 0.25, x + 0.25, y0 - 0.1, y1 + 0.1, 13.0, 13.7, 'timber')
    s.prism([(x0 - 2.7, 15.4), (x1 + 2.7, 15.4), ((x0 + x1) / 2, 20.6)], CY0 + 0.05, y1 + 1.5, ['tile'] * 3, 'tufa', axis='y')
    s.box(x0 - 2.2, x1 + 2.2, CY0 + 0.02, y1 + 1.2, 14.9, 15.45, 'travertine')
    for x in (x0 - 2.0, x1 + 2.0):                                 # flat pillars on the long sides
        for i in range(6):
            y = y0 - 5.5 + i * 5.1
            s.box(x - 0.2, x + 0.2, y - 0.5, y + 0.5, -0.3, 15.0, 'travertine')
    s.box(LATR[0] - 0.02, LATR[1] + 0.02, LATR[2] - 0.02, LATR[3] + 0.02, FL - 0.02, 5.2, L.ROOM)
    s.box(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, FL - 0.02, 13.65, L.ROOM)


def build_L0(s):
    T.facade(s, NB, RO, WALL, TIERS, ATTIC, CORN)
    facade_orders(s)
    T.cavea(s, NB, RI, SEATS, R_ORCH, ways=WAYS)
    T.orchestra_steps(s, R_ORCH, SEATS[-1][1], half=2.5)
    T.footing(s, NB, RO, DEPTH, HALF_X, R_ORCH)
    K.revolve(s, [(0, -1.5), (R_ORCH, -1.5), (R_ORCH, 0.0), (0, 0.0)], ['travertine'] * 3, sides=24, a0=math.pi, a1=2 * math.pi)
    top_colonnade(s)
    stage_building(s)
    temple(s)
    scaffolding(s)
    porticus(s)
    curia(s)


def build_L1(s):
    rc = T.corner(RO, NB)
    K.revolve(s, [(R_ORCH, -1.0), (rc, -1.0), (rc, ATTIC), (RI, ATTIC), (RI - 8.0, 35.2), (RI - 8.0, Z_TOP), (60.0, Z_TOP), (R_ORCH, 1.4)], ['travertine'] * 3 + ['tile'] + ['travertine'] * 4, sides=24, a0=math.pi, a1=2 * math.pi)
    s.gbox(-HALF_X, HALF_X, -0.3, DEPTH, -1.0, H_WING, 'tufa', top='tile')
    T.footing(s, NB, RO, DEPTH, HALF_X, R_ORCH)
    s.gbox(-11.0, 11.0, -RI, -TERRACE, 14.0, Z_TOP, 'travertine')
    s.gbox(-8.0, 8.0, -72.0, -57.0, Z_TOP - 0.1, Z_TOP + 13.0, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - DEPTH_P), sx * HX))
        s.gbox(a, b, YS0, YS1, -1.0, WALL_H - 1.0, 'tufa', top='tile')
    for y0, y1 in ((YS0, YS0 + DEPTH_P), (YS1 - DEPTH_P, YS1)):
        s.gbox(-HX + DEPTH_P, HX - DEPTH_P, y0, y1, -1.0, WALL_H - 1.0, 'tufa', top='tile')
    s.gbox(CX0, CX1, CY0, CY1, -1.0, 0.0, 'travertine')
    s.gbox(HALL[0] - 2.0, HALL[1] + 2.0, CY0, HALL[3] + 1.0, -1.0, 15.5, 'tufa', top='tile')


# ---------------------------------------------------------------- what stands inside
def lamp(s, x, y, z=0.0, h=1.75, glow=2.2):
    H.drum(s, x, y, 0.2, 0.06, z, z + 0.14, 'bronze_dark', 6)
    H.drum(s, x, y, 0.03, 0.025, z + 0.12, z + h - 0.06, 'bronze_dark', 6, top=False)
    H.drum(s, x, y, 0.05, 0.14, z + h - 0.08, z + h, 'bronze_dark', 6)
    LAMPS.append([x, y, z + h + 0.06, glow])


def sconce(s, f, u, z, glow=1.4):
    f.ledge(s, u - 0.09, u + 0.09, z, z + 0.05, 0.2, 'bronze_dark')
    LAMPS.append([*f.at(0.13)(u, z + 0.14), glow])


def text(f, u, z, kind, w, h, la, en, d=0.02, **more):
    """Words on a wall, written by the game (world/writing.js): `real` where they were read, `like` where a known text gave the idea."""
    TEXTS.append(dict(at=list(f.at(d)(u, z)), o=list(f.n[:2]), w=w, h=h, entry=dict(k=kind, la=la, en=en, **more)))


def orchestra(s):
    """A floor of coloured marble in rings and rays, and the chairs of the senators and priests on the low steps before the seats."""
    n = 24
    P = lambda r, i, z: (*spot(AT(NB * i / n), r), z)
    rings = [(0.0, 2.2, 'porphyry'), (2.2, 2.7, 'marble'), (2.7, 7.0, None), (7.0, 7.6, 'serpentine'), (7.6, 12.6, None), (12.6, 13.2, 'porphyry'), (13.2, 18.4, None), (18.4, 19.6, 'marble')]
    for q, (r0, r1, m) in enumerate(rings):
        for i in range(n):
            mm = m or ('marble', 'marble_pavonazzetto' if q != 4 else 'marble_giallo')[(i + q // 2) % 2]
            pts = [P(r0, i, 0.02), P(r1, i, 0.02), P(r1, i + 1, 0.02), P(r0, i + 1, 0.02)] if r0 else [P(r1, i, 0.02), P(r1, i + 1, 0.02), (0, 0, 0.02)]
            s.poly(pts, (0, 0, 1), mm)
    for x0, x1 in ((-WING_IN + 1, -9.8), (-6.8, 6.8), (9.8, WING_IN - 1)):         # and before the stage: long slabs
        H.flat(s, x0, x1, 0.2, 2.0, 0.02, 'marble_pavonazzetto')
    for i in range(2, NB - 2):                                                     # a row of marble chairs on the level floor, the axis and the aisles free
        a = AT(i + 0.5)
        if abs(i - 22) < 3 or i % 5 in (0, 4):
            continue
        for du in (-0.42, 0.42):
            t = radial(s, a, 20.6)
            chair(t, du)


def chair(t, u, m='marble'):
    """A senator's chair looking to the stage: seat, curved back, legs like a lion's."""
    t.box(u - 0.33, u + 0.33, -0.3, 0.3, 0.0, 0.44, m)
    t.box(u - 0.36, u + 0.36, 0.22, 0.36, 0.0, 1.02, m)
    for k in (-1, 1):
        a, b = sorted((u + k * 0.27, u + k * 0.37))
        t.box(a, b, -0.26, 0.24, 0.4, 0.68, m)


def stage_inside(s):
    """Panels, statues and gilding of the stage front, planks, the slot of the curtain, the painted ceiling."""
    z = S.STAGE_Z
    for k in range(-32, 32, 2):                      # planks
        H.flat(s, k + 0.02, k + 0.07, S.STAGE_Y + 1.3, S.Y0 - 2.5, z + 0.02, 'shadow')
    H.flat(s, -WING_IN + 0.6, WING_IN - 0.6, S.STAGE_Y + 0.45, S.STAGE_Y + 0.95, z + 0.02, 'shadow')          # where the curtain sinks (aulaeum)
    H.flat(s, -WING_IN + 0.6, WING_IN - 0.6, S.STAGE_Y + 0.6, S.STAGE_Y + 0.8, z + 0.04, 'woolPurple')
    f = R.Face('x', S.STAGE_Y, -1)                   # the front of the stage: small niches in turn round and square
    for i in range(-15, 16):
        x = 2.05 * i
        if abs(abs(x) - 8.32) < 2.0:
            continue
        f.quad(s, x - 0.55, x + 0.55, 0.3, 1.2, 0.02, 'porphyry' if i % 2 else 'serpentine')
        for a in (x - 0.75, x + 0.58):
            f.ledge(s, a, a + 0.17, 0.12, 1.3, 0.12, 'marble')
    for a, b in ((-WING_IN, -9.7), (-6.95, 6.95), (9.7, WING_IN)):
        f.ledge(s, a, b, 1.3, 1.58, 0.16, 'marble_giallo')
        f.ledge(s, a, b, 0.0, 0.12, 0.16, 'marble_giallo')
    # wall panels behind the columns
    w = R.Face('x', S.Y0, -1)
    n = R.Face('x', S.Y0 + S.SQ[1], -1)
    for t, (z0, z1, z2, z3, d) in enumerate(S.ORDERS):
        a, b = z1 + 0.25, z2 - 0.5
        slab = ('marble_pavonazzetto', 'marble_cipollino', 'marble_pavonazzetto')[t]
        for k in (-1, 1):
            for u0, u1 in ((7.5, 13.0), (25.0, 27.4), (30.6, 31.8)) if t == 0 else ((7.5, 13.0), (25.0, 31.8)):
                u0, u1 = sorted((k * u0, k * u1))
                w.quad(s, u0, u1, a, b, 0.03, slab)
                if u1 - u0 > 3:
                    m = (u0 + u1) / 2
                    w.quad(s, m - 1.35, m + 1.35, a, b - 0.6, 0.05, 'porphyry' if t % 2 == 0 else 'serpentine')
                    kind = [('draped', 'nude'), ('cuirass', 'victory'), ('draped', 'draped')][t][(abs(m) > 20) + 0]
                    if not (t == 0 and abs(m) > 20):
                        R.statue(s, m, S.Y0 - 0.75, 180, 0.5, min(2.5, (b - a) * 0.5), kind, 'marble', z1 - 0.02, 0.45)
                        s.box(m - 1.5, m - 1.25, S.Y0 - 0.25, S.Y0, a, b - 0.4, 'marble_giallo')
                        s.box(m + 1.25, m + 1.5, S.Y0 - 0.25, S.Y0, a, b - 0.4, 'marble_giallo')
        for u0, u1 in ((-6.8, -2.2), (2.2, 6.8)) if t == 0 else ((-6.8, 6.8),):
            n.quad(s, u0, u1, a, b, 0.03, slab)
        for x in (-S.XN, S.XN):                      # the round niches: one colour to each order
            if t == 2:
                continue
            q = [(x - S.RN * math.cos(math.pi * i / S.SEG), S.Y0 + S.RN * math.sin(math.pi * i / S.SEG)) for i in range(S.SEG + 1)]
            for i, (p, o) in enumerate(zip(q, q[1:])):
                if t == 0 and i in (3, 4):
                    continue
                e = 0.05
                g = lambda c: (c[0] + (x - c[0]) / S.RN * e, c[1] + (S.Y0 - c[1]) / S.RN * e)
                p1, o1 = g(p), g(o)
                s.poly([(*p1, a), (*o1, a), (*o1, b), (*p1, b)], (x - (p[0] + o[0]) / 2, S.Y0 - (p[1] + o[1]) / 2, 0), 'marble_cipollino' if t == 0 else 'marble_pavonazzetto')
            if t == 1:
                R.statue(s, x, S.Y0 + S.RN - 1.0, 180, 0.7, 3.0, 'venus' if x < 0 else 'nude', 'marble', z1 - 0.02, 0.6)
    # the emperor over the middle door, gilded; Victories at his sides
    zz = S.ORDERS[1][1]
    R.statue(s, 0.0, S.Y0 + S.SQ[1] - 1.2, 180, 0.9, 3.9, 'cuirass', 'bronze_gilt', zz - 0.02, 0.8)
    for k in (-1, 1):
        R.statue(s, k * 4.55, S.Y0 + S.SQ[1] - 1.2, 180, 0.6, 2.3, 'victory', 'marble', zz - 0.02, 0.45)
    # doors: bronze leaves folded back on the stage side
    for x, a, h in S.DOORS:
        y = S.Y0 + (S.SQ[1] if x == 0 else S.RN if abs(x) == S.XN else 0.0)
        for k in (-1, 1):
            p, q = sorted((x + k * (a - 0.02), x + k * (a - 0.1)))
            s.box(p, q, y + 0.1, y + 0.1 + a, z + 0.02, h - 0.1, 'bronze_dark')
    # ceiling of the stage: painted and gilded fields between the beams
    for i in range(16):
        x = -32.0 + 4.0 * i
        for j, (a, b) in enumerate(((4.3, 7.0), (7.4, 10.0), (10.4, 12.8))):
            u = lambda y: 31.3 - 2.2 * (y - 3.4) / 18.9 - 0.03
            s.poly([(x + 0.5, a, u(a)), (x + 3.5, a, u(a)), (x + 3.5, b, u(b)), (x + 0.5, b, u(b))], (0, 0, -1), 'painted_blue' if (i + j) % 2 else 'painted_red')
            c, e = (a + b) / 2, 0.55
            s.poly([(x + 2 - e, c, u(c) - 0.03), (x + 2, c - e, u(c - e) - 0.03), (x + 2 + e, c, u(c) - 0.03), (x + 2, c + e, u(c + e) - 0.03)], (0, 0, -1), 'bronze_gilt')


def shrines_inside(s):
    names = ((['HONORI'], 'To Honos, honour.'), (['VIRTVTI'], 'To Virtus, courage.'), (['FELICITATI'], 'To Felicitas, good fortune.'), (['V'], 'A fourth shrine. The calendar that lists them breaks off after a letter, so its god is not certain.'))
    for i, (la, en) in zip(SHRINES, names):
        a = AT(i + 0.5)
        x, y = spot(a, 69.4)
        deg = math.degrees(a) + 90                    # facing the stage
        R.statue(s, x, y, deg, 0.7, 2.1, 'cuirass' if i == 16 else 'draped', 'marble', Z_TOP + 0.14, 0.5)
        ox, oy = -math.cos(a), -math.sin(a)
        p = spot(a, 62.6 - 0.02)
        TEXTS.append(dict(at=[*p, Z_TOP + 5.24], o=[ox, oy], w=3.4, h=0.36, entry=dict(k='e', la=la, en=en, like='the calendars of Amiternum and the Allifani')))


def portico_inside(s):
    """Painted back walls with pictures, statues before them, gold curtains between the outer columns (Propertius II 32: 'aulaeis nobilis Attalicis')."""
    XC, zf = HX - DEPTH_P, F.FLOOR
    back = HX - 1.6 - 0.12
    ends = (YS0 + 1.72, YS1 - 1.72)
    sides = [(R.Face('y', back, -1, zf), YS0 + 2.0, YS1 - 2.0, ()), (R.Face('y', -back, 1, zf), YS0 + 2.0, YS1 - 2.0, ()),
             (R.Face('x', ends[1], -1, zf), -back + 0.2, back - 0.2, [(DOOR_L[0], DOOR_L[1], 0, DOOR_L[2]), (GATE[0], GATE[1], 0, GATE[2] - zf)]),
             (R.Face('x', ends[0], 1, zf), -back + 0.2, back - 0.2, [(x - a, x + a, 0, h + 0.2) for x, a, h in S.DOORS] + [(GATE[0], GATE[1], 0, GATE[2] - zf)])]
    n = 0
    for f, u0, u1, holes in sides:
        m = [(a - 0.35, b + 0.35, c, d) for a, b, c, d in holes]
        R.band(s, f, u0, u1, 0.0, 1.3, 0.02, 'marble_pavonazzetto', m)
        R.ledge(s, f, u0, u1, 1.3, 1.45, 0.1, 'marble', m)
        R.band(s, f, u0, u1, 1.45, 6.6, 0.02, 'painted_red', [(a, b, c, min(d, 6.5)) for a, b, c, d in m])
        R.ledge(s, f, u0, u1, 6.6, 6.85, 0.12, 'stucco_white', [h for h in m if h[3] > 6.6])
        R.band(s, f, u0, u1, 6.85, 8.8, 0.02, 'stucco_ochre', [h for h in m if h[3] > 6.85])
        R.trims(s, f, holes)
        k = int((u1 - u0) / 6.2)
        w = (u1 - u0) / k
        for i in range(k):
            u = u0 + w * (i + 0.5)
            if any(a - 1.2 < u < b + 1.2 for a, b, *_ in m):
                continue
            n += 1
            if n % 2:                                  # a picture on the wall
                R.vignette(s, f, u, 3.9, 2.5, n)
            else:                                      # a statue on a base before it
                p = f.at(1.0)(u, 0.0)
                deg = math.degrees(math.atan2(f.n[1], f.n[0])) - 90
                kind = ('draped', 'nude', 'venus', 'toga', 'draped', 'bacchus')[n // 2 % 6]
                gilt = f is sides[2][0] and n % 14 == 0
                R.statue(s, p[0], p[1], deg, 1.0, 2.1, 'hercules' if gilt else kind, 'bronze_gilt' if gilt else 'marble', zf, 0.46)
    # curtains tied back at the columns that look on the garden
    def drape(x, y, along):
        z0, z1 = zf + 1.6, zf + HC - 0.3
        P = lambda u, d, z: (x + u, y + d, z) if along == 'x' else (x + d, y + u, z)
        for k in (-1, 1):
            q = [k * (0.62 + 0.2 * i) for i in range(5)]
            for i in range(4):
                d0, d1 = 0.09 * (-1) ** i, -0.09 * (-1) ** i
                z = lambda c: z0 + (abs(c) - 0.6) * 1.1
                for g in (1, -1):
                    look = (0, g, 0) if along == 'x' else (g, 0, 0)
                    s.poly([P(q[i], d0, z(q[i])), P(q[i + 1], d1, z(q[i + 1])), P(q[i + 1] * 1.25, d1, z1), P(q[i], d0, z1)], look, 'bronze_gilt' if i % 2 else 'marble_giallo')
    m = int(round(LEN_P / PITCH))
    p = (LEN_P - D * 1.6) / (m - 1)
    for i in range(4, m - 4):
        for k in (-1, 1):
            drape(k * (XC + ROWS[0]), YS0 + D * 0.8 + i * p, 'y')
    m = int(round(2 * XC / PITCH))
    p = (2 * XC - D * 1.6) / (m - 1)
    for i in range(1, m - 1):
        for y in (YS0 + DEPTH_P - ROWS[0], YS1 - DEPTH_P + ROWS[0]):
            drape(-XC + D * 0.8 + i * p, y, 'x')


def curia_inside(s):
    # ---- the latrine
    x0, x1, y0, y1 = LATR
    a, b, h = DOOR_L
    F4 = R.faces((x0, x1, y0, y1), FL)
    hole = [(-58.3, -56.6, 0, 2.3)]
    for k, holes in (('k', [(a, b, 0, h)]), ('r', []), ('l', []), ('n', hole)):
        f, u0, u1 = F4[k]
        R.band(s, f, u0, u1, 0.0, 1.0, 0.02, 'painted_black', holes)
        R.band(s, f, u0, u1, 1.0, 3.4, 0.02, 'stucco_ochre', holes)
        R.band(s, f, u0, u1, 1.0, 1.08, 0.03, 'painted_red', holes)
        R.band(s, f, u0, u1, 3.4, 5.1, 0.02, 'stucco_white', holes)
    R.trims(s, F4['k'][0], [(a, b, 0, h)])
    H.flat(s, x0, x1, y0, y1, FL + 0.02, 'cocciopesto')
    # marble seats with holes over a drain, a gutter before them
    H.latrine_seat(s, x0 + 0.05, -60.6, y1 - 0.62, y1 - 0.03, '-y', FL, a=x0 + 0.9)
    H.latrine_seat(s, x0 + 0.03, x0 + 0.62, y0 + 0.05, y1 - 0.62, '+x', FL, a=y0 + 0.9, b=y1 - 0.9)
    H.latrine_seat(s, x0 + 0.62, -70.6, y0 + 0.03, y0 + 0.62, '+y', FL, a=x0 + 0.9)
    H.flat(s, x0 + 0.9, -60.8, y1 - 0.95, y1 - 0.8, FL + 0.04, 'water')
    H.flat(s, x0 + 0.9, -70.8, y0 + 0.8, y0 + 0.95, FL + 0.04, 'water')
    H.flat(s, x0 + 0.8, x0 + 0.95, y0 + 0.8, y1 - 0.8, FL + 0.04, 'water')
    H.basin(H.Turned(s, -63.2, (y0 + y1) / 2 - 0.6, 0, FL), 0, 0, 0.55, 'marble', 0.9)
    for i in range(5):                                # sponges on sticks in a jar
        H.box(s, -61.6 + 0.05 * i, -61.57 + 0.05 * i, y1 - 0.3, y1 - 0.27, FL + 0.2, FL + 0.95 + 0.04 * (i % 3), 'timber')
        H.box(s, -61.63 + 0.05 * i, -61.54 + 0.05 * i, y1 - 0.34, y1 - 0.24, FL + 0.92 + 0.04 * (i % 3), FL + 1.02 + 0.04 * (i % 3), 'sand')
    H.jar(s, -61.48, y1 - 0.28, FL, 0.5)
    for u, w, z1 in ((-59.6, 0.3, 2.3), (-59.2, 0.34, 2.5), (-58.8, 0.3, 2.15), (-58.42, 0.32, 2.4)):               # planks leant beside the hole, which hide it from the door
        s.prism([(y1 - 0.75, FL), (y1 - 0.69, FL), (y1 - 0.02, z1), (y1 - 0.08, z1)], u - w / 2, u + w / 2, 'wood_weathered', 'wood_weathered', axis='x')
    for x, y, r in ((-57.7, y1 - 0.5, 0.2), (-56.6, y1 - 0.35, 0.16), (-56.45, y1 - 0.9, 0.13), (-57.1, y1 - 1.0, 0.1)):      # tufa broken out
        H.box(s, x - r, x + r, y - r * 0.8, y + r * 0.8, FL, FL + r * 1.3, 'tufa')
    sconce(s, F4['l'][0], y0 + 2.9, 2.2, 1.6)
    sconce(s, F4['k'][0], -64.8, 2.3, 1.6)
    sconce(s, F4['n'][0], -66.5, 2.3, 1.4)
    text(F4['k'][0], -61.8, 1.75, 'n', 1.7, 0.6, ['CACATOR', 'CAVE MALVM'], 'Shitter, beware of trouble.', real='Pompeii, CIL IV 7714')
    text(F4['r'][0], (y0 + y1) / 2 - 0.6, 1.8, 'g', 1.5, 0.45, ['HIC SEDIT', 'QVI NESCIT VBI'], 'He sits here who does not know where he is sitting. A joke for those who know what lies behind the wall.')
    # ---- the hall, as it was left
    x0, x1, y0, y1 = HALL
    F4 = R.faces((x0, x1, y0, y1), FL)
    R.sectile(s, x0, x1, y0, y1, step=2.0, z=FL - R.FLOOR, disc=False, plain=False, edge=1.0, a='marble_pavonazzetto', b='marble', c='porphyry')
    for k in 'rlnk':
        f, u0, u1 = F4[k]
        holes = [(-58.3, -56.6, 0, 2.3)] if k == 'k' else []
        for i in range(8):                            # marble facing, most of it carried off
            w = (u1 - u0) / 8
            if (i * 5 + ord(k)) % 7 in (1, 4):
                continue
            a, b = u0 + w * i + 0.1, u0 + w * (i + 1) - 0.1
            R.band(s, f, a, b, 2.0 if (i + ord(k)) % 3 else 0.0, 5.0 if (i + ord(k)) % 4 else 3.4, 0.04, 'marble_pavonazzetto' if i % 2 else 'marble', holes)
        R.ledge(s, f, u0, u1, 5.4, 5.75, 0.25, 'marble', holes)
        R.ledge(s, f, u0, u1, 11.4, 11.8, 0.3, 'marble', holes)
    for k in (-1, 1):                                 # three broad steps down each side for the senators' chairs
        xm = (x0 + x1) / 2
        for i in range(3):
            a, b = sorted((xm + k * (12.0 - 1.35 * (3 - i)), xm + k * 12.0))
            H.box(s, a, b, y0 + 4.0, y1 - 0.02, FL, FL + 0.3 * (i + 1), 'marble', 'fktlr')
    H.box(s, -73.5, -62.5, y1 - 4.4, y1 - 0.01, FL, FL + 0.3, 'marble_giallo')                                 # the platform of the consuls
    H.box(s, -73.1, -62.9, y1 - 4.0, y1 - 0.01, FL + 0.3, FL + 0.55, 'marble')
    H.box(s, -69.5, -66.5, y1 - 2.4, y1 - 0.3, FL + 0.5, FL + 2.6, 'reticulatum', 'fktlr', top='cocciopesto')      # the block that covers the place (CSIC, 2012)
    H.box(s, -69.62, -66.38, y1 - 2.52, y1 - 0.2, FL + 0.5, FL + 0.75, 'marble')
    R.plinth(s, -71.6, y1 - 1.3, FL + 0.54, 0.75, 1.5)                                                        # Pompey stood here
    for dx in (-0.28, 0.22):
        H.flat(s, -71.6 + dx, -71.6 + dx + 0.14, y1 - 1.4, y1 - 1.2, FL + 0.54 + 1.52, 'shadow')
    for x, y, d in ((-66.0, y0 + 6.2, 24), (-70.4, y0 + 8.0, 95), (-64.1, y0 + 9.3, 160), (-73.4, y0 + 3.0, 60)):    # chairs that nobody took away
        chair_wood(H.Turned(s, x, y, d, FL + 0.04), x < -73 or x > -65)
    for i in range(7):                                # a beam and plaster that came down
        H.box(s, -62.0 + 0.9 * (i % 4) - 0.2, -62.0 + 0.9 * (i % 4) + 0.15, y0 + 11.0 + 0.7 * (i // 3), y0 + 11.3 + 0.7 * (i // 3), FL + 0.05, FL + 0.18 + 0.05 * (i % 3), 'stucco_white')
    t = H.Turned(s, -63.0, y0 + 12.0, 32, FL + 0.05)
    H.box(t, -2.6, 2.6, -0.17, 0.17, 0.0, 0.34, 'wood_weathered')
    lamp(s, -65.2, y1 - 3.2, FL + 0.55, 1.6, 2.6)
    lamp(s, -57.6, y0 + 1.6, FL + 0.04, 0.35, 1.5)
    LAMPS.append([-68.0, y1 - 2.0, FL + 2.75, 1.2])
    n = F4['n'][0]
    f = R.Face('x', y1 - 2.52, -1, FL)
    text(R.Face('x', y1 - 2.4, -1, FL), -68.0, 1.6, 'g', 2.3, 0.95, ['CVRIAM IN QVA', 'OCCISVS EST', 'OBSTRVI PLACVIT'], 'They resolved to wall up the hall in which he was killed. After Suetonius, who adds that the Ides of March were named the Day of Parricide and that the Senate was never to meet on that date.', like='Suetonius, Life of Caesar 88')
    text(n, -75.4, 1.9, 'g', 2.0, 0.4, ['ISTA QVIDEM VIS EST'], 'But this is violence! What Caesar cried when Cimber seized his toga, by Suetonius\u2019 account. Casca struck first, from behind.', d=0.06, like='Suetonius, Life of Caesar 82')
    text(n, -60.6, 1.9, 'g', 1.9, 0.4, ['KAI CY TEKNON'], 'You too, child? The Greek words that some said he spoke to Marcus Brutus. Suetonius himself believed that he only groaned at the first of 23 wounds.', d=0.06, like='Suetonius, Life of Caesar 82')
    text(R.Face('x', y1 - 2.05, -1, FL + 0.54), -71.6, 0.8, 'e', 1.25, 0.55, ['CN POMPEIO', 'MAGNO COS III'], 'To Gnaeus Pompeius the Great, three times consul. The base of the statue at whose feet Caesar fell. Augustus had the statue carried out to a marble arch opposite the theatre\u2019s main door.', d=0.03)
    text(F4['k'][0], -62.4, 1.7, 'g', 2.2, 0.6, ['IDVS MARTIAE', 'NVMQVAM HIC SENATVS'], 'The Ides of March: never again a Senate here. The way in is the hole by which you came. The men who emptied the latrine must have made it.')


def chair_wood(t, fallen):
    """A folding chair of a senator, one or two of them on their side."""
    k = (lambda x, y, z: (x, y, z)) if not fallen else (lambda x, y, z: (x, 0.45 - z, y + 0.25))
    for x in (-0.25, 0.25):
        for a, b in ((-0.24, 0.24), (0.24, -0.24)):
            R.limb(t, k(x, a, 0.02), k(x, b, 0.46), 0.03, 0.03, 'timber', 4)
    p, q = k(-0.28, -0.24, 0.46), k(0.28, 0.24, 0.52)
    H.box(t, min(p[0], q[0]), max(p[0], q[0]), min(p[1], q[1]), max(p[1], q[1]), min(p[2], q[2]), max(p[2], q[2]), 'marble_pavonazzetto')


def scaffold_inside(s):
    """The board of the works and what the masons left on the decks."""
    a = AT((SCAFFOLD[0] + SCAFFOLD[1]) / 2 + 0.25)
    r = RO + 2.62
    t = radial(s, a, 0.0)
    t.box(-1.15, 1.15, r, r + 0.06, 2.7, 4.3, 'stucco_white')
    t.box(-1.22, 1.22, r - 0.02, r + 0.09, 4.3, 4.4, 'timber')
    t.box(-1.22, 1.22, r - 0.02, r + 0.09, 2.6, 2.7, 'timber')
    p = spot(a, r + 0.08)
    TEXTS.append(dict(at=[*p, 3.5], o=[math.cos(a), math.sin(a)], w=2.1, h=1.4, entry=dict(k='n', la=['OPVS THEATRI', 'POMPEIANI', 'CVRANTE', 'Q ACILIO FVSCO', 'PROCVRATORE'], en='Works on Pompey\u2019s Theatre, in the charge of the procurator Quintus Acilius Fuscus.', like='two inscriptions that name him in this office, CIL VIII 1439 and XIV 154')))
    for j, q, m in ((4.4, 4, 'travertine'), (7.2, 6, 'brick'), (8.6, 8, 'travertine'), (6.3, 10, 'marble'), (9.4, 8, 'brick'), (3.3, 6, 'travertine')):
        k = radial(s, AT(SCAFFOLD[0] + j / 2), 0.0)
        z = q * 2.45 - 0.03
        k.box(-0.35, 0.3, RO + 1.0, RO + 1.5, z, z + 0.45, m)
        k.box(0.42, 0.75, RO + 1.1, RO + 1.45, z, z + 0.3, 'timber')


def build_inside(s):
    orchestra(s)
    stage_inside(s)
    shrines_inside(s)
    portico_inside(s)
    curia_inside(s)
    scaffold_inside(s)


# ---------------------------------------------------------------- export
def part(make, boxes=None):
    """Runs `make` on a Sink of the monuments and hands the faces to the one that is exported; room boxes go to `boxes`."""
    def run(out):
        s = Sink()
        make(s)
        rooms = L.split_rooms(s)
        if boxes is not None and rooms:
            boxes.append(rooms)
        out.V, out.F, out.M = s.V, s.F, s.M
    return run


def main():
    rooms = []

    def room_boxes(out):
        s = rooms[0]
        out.V, out.F, out.M = s.V, s.F, ['tufa'] * len(s.F)
    B.build(NAME, {'_L0': part(build_L0, rooms), '_L1': part(build_L1), '_inside': part(build_inside), '_rooms': room_boxes}, lambda: (LAMPS, [], None))
    near = lambda v: round(v, 3) if isinstance(v, float) else [near(q) for q in v] if isinstance(v, (list, tuple)) else {k: near(q) for k, q in v.items()} if isinstance(v, dict) else v
    with open(os.path.join(HERE, NAME + '_inside.json'), 'w', encoding='utf-8') as f:
        json.dump(near(dict(lamps=LAMPS, texts=TEXTS)), f, separators=(',', ':'), ensure_ascii=True)


if __name__ == '__main__':
    main()
