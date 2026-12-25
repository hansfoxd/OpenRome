"""lm-0073 Thermae Agrippae (Baths of Agrippa), with halls one can walk through: the first of Rome's great public baths, begun
25 BC, rebuilt by Domitian after AD 80 and enlarged by Hadrian, as in AD 211.

    blender --background --factory-startup --python models/lm-0073_thermae_agrippae_build.py

Builds lm-0073_thermae_agrippae_L0, _L1, _inside (what stands in the rooms, loaded by the game when one comes near) and
_rooms (for the shading), the .blend, the .glb and _inside.json. Helpers: lm_halls.py and the Baths of Titus.
Origin: the middle of the floor slab on the ground (Z = 0). +Y is north, towards the Pantheon, where the entrance portico
stands. The round hall is the surviving wall of the Arco della Ciambella; the hot rooms and the exercise court lie west of it,
on the east the Saepta leaves room only for a covered walk.
"""
import math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import lm_halls as H
import MT_thermae_titi_build as T

T.PALETTE.update(tile=0xb06a48, cocciopesto=0xb98a72, marble_giallo=0xd8b765, marble_pavonazzetto=0xa890a8, granite=0xb0b0ac)
NAME = 'lm-0073_thermae_agrippae'
W, white, ochre, red, brick = H.wall, 'stucco_white', 'stucco_ochre', 'painted_red', 'brick'

# ---------------------------------------------------------------- dimensions: the round hall and the hall of 45 by 19 with its
# 9 m apse are measured, the rest is estimated
HX, HY = 64.0, 53.5
XE, WX = 38.5, 37.0                                       # the east edge of the slab, by the Saepta's lane; inner face of the wall there
RX, RY, R_IN, R_OUT, R_N = 0.0, -34.5, 12.5, 14.5, 24     # round hall
APO, APO_OUT = R_IN * math.cos(math.pi / R_N), R_OUT * math.cos(math.pi / R_N)
DRUM, D_Z, D_H, EYE = 16.0, 14.5, 11.0, 2.2               # drum height; inner dome: springing, rise, radius of the eye
DO_R, DO_H = 14.0, 11.8                                    # outer dome
S, PAR, CEIL = 9.0, 9.5, 8.2                               # roof of the lesser rooms, their parapet, their ceilings
FRIG = (-15.0, 15.0, -19.0, 3.0, 20.0)                     # vault along X, springing at S
HALL = (-22.5, 22.5, 4.0, 23.0, 20.5)                      # vault along X, springing at HS
HS = 11.0
HOT = (16.0, 37.0, -46.0, -27.0, 18.5)                     # on the west (drawn mirrored): vault along X, springing at S
TEPID = (16.0, 37.0, -26.0, -14.0, CEIL)                   # west: warm room; east: oiling and massage
LOUNGE, DRY = (16.0, 27.0, -46.0, -27.0, CEIL), (28.0, 37.0, -46.0, -27.0, CEIL)   # east
DRY_C, DRY_R = (32.5, -36.5), 3.8
DRESS = (16.0, 31.0, -13.0, 3.0, CEIL)
SIDE = (24.5, 31.0, 4.0, 23.0, CEIL)                       # west: reading room; east: latrine
VEST = (8.5, 31.0, 24.2, 34.0, CEIL)
APSE = (0.0, 23.2, 4.5, 8.2)                               # centre, radius, ceiling
COURT, CRING = (32.0, 62.5, -13.0, 34.0), (36.0, 58.5, -9.0, 30.0)     # the exercise court, on the west only
YC = [-12.0 + 4.83 * k for k in range(10)]                  # columns of the covered walk on the east
# doors: (from, to, sill, head[, round])
D_ROT = (-1.1, 1.1, 0, 3.6)
D_FH = (-1.7, 1.7, 0, 5.2, True)
D_FT, D_FD, D_DH = (-17.5, -15.5, 0, 3.6), (-9.3, -6.7, 0, 4.6, True), (18.5, 20.9, 0, 4.0, True)
D_HV, D_VP = (8.95, 11.45, 0, 4.4, True), (14.5, 17.5, 0, 5.4, True)
D_DC, D_SC, D_VC = (-6.0, -3.6, 0, 4.0, True), (16.8, 19.2, 0, 4.0, True), (28.0, 30.4, 0, 4.2, True)
D_DT, D_OUT, D_CP = (22.0, 24.2, 0, 3.6), (9.0, 12.0, 0, 4.8, True), (45.6, 48.4, 0, 4.6, True)
D_CE = (32.8, 35.2, 0, 4.4, True)
D_TH, D_OL, D_LS = (25.1, 27.5, 0, 4.2, True), (20.0, 22.2, 0, 3.6), (-37.6, -35.4, 0, 2.6)
D_RC = (RY - 1.1, RY + 1.1, 0, 3.6)
STOKE = (38.0, 43.5, -45.0, -28.0, 5.0)


def facet(i):
    """Angle of the middle of facet `i` of the round hall: 0 east, 6 north, 12 west, 18 south."""
    return 2 * math.pi * i / R_N


def shell(s):
    H.box(s, -HX, XE, -HY, HY, -1.6, 0.0, 'travertine', 'fklr')
    H.flat(s, -HX, XE, -HY, HY, 0.0, 'travertine_paving')
    round_hall(s)
    # --- on the axis: the cold hall and Hadrian's hall
    W(s, 'x', -20.0, -19.0, -16.0, 16.0, 0.0, S, [D_ROT], white, white, skin1=(-15.0, 15.0))
    W(s, 'x', 3.0, 4.0, -31.0, 31.0, 0.0, S, [(-D_DH[1], -D_DH[0], *D_DH[2:]), D_FH, D_DH], white, white, cuts0=(-15.5, 15.5), cuts1=(-23.0, 23.0))
    W(s, 'x', 3.0, 4.0, -23.5, 23.5, S, HS, [], brick, white, ends='ab', skin1=(-22.5, 22.5))
    W(s, 'x', 23.0, 24.2, -31.0, 31.0, 0.0, S, [(-D_HV[1], -D_HV[0], *D_HV[2:]), (-APSE[2], APSE[2], 0, APSE[3] - 0.3, True), D_HV], white, white, trim='marble', cuts0=(-23.0, 23.0), cuts1=(-8.0, 8.0))
    W(s, 'x', 23.0, 24.2, -23.5, 23.5, S, HS, [], white, brick, ends='ab', skin0=(-22.5, 22.5))
    H.barrel(s, -16.0, 16.0, -8.0, 11.8, S, 'tile', False, 10)
    H.barrel(s, *FRIG[:2], -8.0, 11.0, S, white, True, 10)
    H.barrel(s, -23.5, 23.5, 13.5, 10.4, HS, 'tile', False, 10)
    H.barrel(s, *HALL[:2], 13.5, 9.5, HS, white, True, 10)
    # the apse, under the roof of the vestibules
    cx, cy, r, zc = APSE
    A = H.ring(cx, cy, r, 10, 0.0, math.pi)
    for p, q in zip(A, A[1:]):
        s.add([(*p, 0), (*q, 0), (*q, zc), (*p, zc)], (cx - (p[0] + q[0]) / 2, cy - (p[1] + q[1]) / 2, 0), 'painted_blue')
    s.add([(x, y, zc) for x, y in A], (0, 0, -1), white)
    # entrance portico along the whole north front
    W(s, 'x', 34.0, 35.0, -32.0, 32.0, 0.0, PAR, [(-D_VP[1], -D_VP[0], *D_VP[2:]), D_VP], white, red, top='travertine', ends='ab', skin0=(-31.0, 31.0), cuts0=(-8.0, 8.0), level=S)
    for x in [-62.0 + 4.0 * i for i in range(25)] + [37.4]:
        H.column(s, x, 43.0, 6.4, 0.8, 'granite')
    H.box(s, -63.2, 38.2, 42.5, 43.5, 6.4, 7.3, 'marble', 'fkblr')
    s.add([(-63.4, 35.0, 8.9), (38.4, 35.0, 8.9), (38.4, 44.0, 7.3), (-63.4, 44.0, 7.3)], (0, 0.2, 1), 'tile')
    s.add([(-63.4, 35.0, 8.6), (38.4, 35.0, 8.6), (38.4, 44.0, 7.15), (-63.4, 44.0, 7.15)], (0, -0.2, -1), 'timber')
    H.box(s, -63.4, 38.4, 43.99, 44.0, 7.15, 7.3, 'terracotta', 'f')
    for x, k in ((-63.4, -1), (38.4, 1)):
        s.add([(x, 35.0, 8.6), (x, 44.0, 7.15), (x, 44.0, 7.3), (x, 35.0, 8.9)], (k, 0, 0), 'terracotta')
    # --- both sides
    for m, west in ((H.Mirror(s), True), (s, False)):
        side(m, west)


def round_hall(s):
    a0 = -math.pi / R_N
    O, I = H.ring(RX, RY, R_OUT, R_N, a0, a0 + 2 * math.pi), H.ring(RX, RY, R_IN, R_N, a0, a0 + 2 * math.pi)
    for i in range(R_N):
        H.skew_wall(s, O[i], O[i + 1], I[i], I[i + 1], 0.0, S, [D_ROT] if i in (0, 6, 12) else [], brick, white)
        H.skew_wall(s, O[i], O[i + 1], I[i], I[i + 1], S, DRUM, [(-0.85, 0.85, 10.2, 13.4, True)] if i % 3 == 0 else [], brick, white)
    Q = H.ring(RX, RY, DO_R, R_N, a0, a0 + 2 * math.pi)
    for i in range(R_N):
        s.add([(*O[i], DRUM), (*O[i + 1], DRUM), (*Q[i + 1], DRUM), (*Q[i], DRUM)], (0, 0, 1), 'travertine')
        for r, z0, z1, k in ((R_OUT + 0.4, DRUM - 0.7, DRUM - 0.1, 1),):          # a cornice under the dome
            C = H.ring(RX, RY, r, R_N, a0, a0 + 2 * math.pi)
            s.add([(*C[i], z0), (*C[i + 1], z0), (*C[i + 1], z1), (*C[i], z1)], (C[i][0] - RX, C[i][1] - RY, 0), 'travertine')
            s.add([(*O[i], z1), (*O[i + 1], z1), (*C[i + 1], z1), (*C[i], z1)], (0, 0, 1), 'travertine')
            s.add([(*O[i], z0), (*O[i + 1], z0), (*C[i + 1], z0), (*C[i], z0)], (0, 0, -1), 'travertine')
    t = H.Turned(s, RX, RY, math.degrees(a0))
    hi = H.dome(t, 0, 0, DO_R, DRUM, DO_H, EYE, 'tile', False, R_N, 5)
    lo = H.dome(t, 0, 0, R_IN + 0.02, D_Z, D_H, EYE, white, True, R_N, 6)
    H.tube(t, 0, 0, EYE, lo, hi, 'bronze', True, R_N)
    # the ways through its thick wall into the square rooms round it
    for d in (0, 90, 180):
        t = H.Turned(s, RX, RY, d)
        end = 14.52 if d == 90 else 15.02
        for y, k in ((-1.1, 1), (1.1, -1)):
            t.add([(APO_OUT - 0.02, y, 0), (end, y, 0), (end, y, 3.6), (APO_OUT - 0.02, y, 3.6)], (0, k, 0), 'travertine')
        H.flat(t, APO_OUT - 0.02, end, -1.1, 1.1, 3.6, 'travertine', -1)
    # the roof round it, and the outside of the block behind it
    H.pierced(s, -16.0, 16.0, -50.5, -20.0, RX, RY, APO_OUT - 0.1, S, 'cocciopesto', 1, R_N)
    H.box(s, -16.0, 16.0, -50.5, -46.5, 0.0, PAR, ochre, 'klr')
    H.box(s, -16.0, 16.0, -50.1, -46.5, S, PAR, 'travertine', 'f')
    H.box(s, -16.2, 16.2, -50.7, -50.1, PAR - 0.05, PAR + 0.2, 'travertine', 'fktblr')


def side(m, west):
    window = T.window
    # cold hall and Hadrian's hall: their ends
    W(m, 'y', 15.0, 16.0, -20.0, 4.0, 0.0, S, [D_FT, D_FD], white, white, skin0=(-19.0, 3.0), cuts1=(-13.5, 3.5))
    H.lunettes(m, 15.0, 16.0, -8.0, 11.0, 11.8, S, 6.4, 9.9, brick, white)
    W(m, 'y', 22.5, 23.5, 4.0, 23.0, 0.0, S, [], white, white)
    W(m, 'y', 22.5, 23.5, 4.0, 23.0, S, HS, [], white, brick)
    H.lunettes(m, 22.5, 23.5, 13.5, 9.5, 10.4, HS, 5.4, 11.8, brick, white)
    # changing room, side room, vestibule
    W(m, 'x', -14.0, -13.0, 16.0, 31.5, 0.0, S, [D_DT], white, white)
    W(m, 'y', 31.0, 32.0, -14.0, 35.0, 0.0, PAR, [D_DC, D_SC, D_VC], white, red, top='travertine', skin0=(-13.0, 34.0), skin1=(-13.0, 34.0), cuts0=(3.5, 23.6), level=S)
    W(m, 'y', 7.5, 8.5, 24.2, 34.0, 0.0, S, [], white, white)
    for r in (DRESS, SIDE, VEST, TEPID) + (() if west else (LOUNGE,)):
        H.flat(m, *r[:4], r[4], white, -1)
    H.flat(m, 16.0, 31.0, -13.5, 3.5, S, 'cocciopesto')
    H.flat(m, 23.5, 31.0, 3.5, 24.2, S, 'cocciopesto')
    H.flat(m, 0.0, 31.0, 24.2, 34.0, S, 'cocciopesto')
    H.flat(m, 16.0, 37.0, -26.5, -13.5, S, 'cocciopesto')
    # unseen skins just under those roofs, facing down: only a face turned from the sun casts its shadow, and a ceiling is too near
    # the tops of the walls to keep the sun off them
    for x0, x1, y0, y1 in ((16.0, 31.0, -13.5, 3.5), (23.5, 31.0, 3.5, 24.2), (0.0, 31.0, 24.2, 34.0), (16.0, 37.0, -26.5, -13.5)) + (() if west else ((16.0, 28.0, -46.0, -26.5),)):
        H.flat(m, x0, x1, y0, y1, S - 0.02, white, -1)
    # the southern rooms
    W(m, 'x', -14.0, -13.0, 31.5, 38.0, 0.0, PAR, [], white, red, top='travertine', ends='b', skin0=(31.5, 37.0), level=S)
    W(m, 'y', 15.0, 16.0, -47.0, -20.0, 0.0, S, [D_RC], white, white, skin1=(-46.0, -20.0), cuts1=(-26.5,))
    W(m, 'x', -27.0, -26.0, 16.0, 37.0, 0.0, S, [D_TH if west else D_OL], white, white, cuts0=(27.5,))
    holes = [window(c, 1.3, 2.6, 7.6) for c in (20.0, 26.5, 33.0)] if west else [window(21.5, 1.1, 4.2, 7.6)]
    W(m, 'x', -47.0, -46.0, 15.0, 38.0, 0.0, PAR, holes, ochre, white, top='travertine', ends='b', skin0=(16.0, 38.0), skin1=(16.0, 37.0), cuts1=(27.5,), level=S)
    W(m, 'y', 37.0, 38.0, -46.0, -14.0, 0.0, S if west else PAR, [window(-20.0, 1.1, 4.2, 7.6)] + ([] if west else [window(-36.5, 0.7, 5.2, 7.2)]), white, ochre, top=None if west else 'travertine',
      skin1=(-47.0, -13.0), cuts0=(-26.5,), level=None if west else S)
    if west:
        H.barrel(m, 15.0, 38.0, -36.5, 10.5, S, 'tile', False, 10)
        H.barrel(m, *HOT[:2], -36.5, 9.5, S, white, True, 10)
        H.lunettes(m, 37.0, 38.0, -36.5, 9.5, 10.5, S, 5.6, 9.9, brick, white)
        for x, r, k, mat in ((16.0, 9.5, 1, white), (15.0, 10.5, -1, brick)):       # the closed end towards the round hall
            m.add([(x, -36.5 - r * math.cos(math.pi * i / 10), S + r * math.sin(math.pi * i / 10)) for i in range(11)], (k, 0, 0), mat)
        H.box(m, 37.0, 38.2, -26.5, -13.0, S, PAR, 'travertine', 'fktlr')
        x0, x1, y0, y1, z = STOKE
        H.box(m, x0, x1, y0, y1, 0.0, z, brick, 'fkr')
        m.add([(x0, y0 - 0.3, z + 1.2), (x0, y1 + 0.3, z + 1.2), (x1 + 0.4, y1 + 0.3, z), (x1 + 0.4, y0 - 0.3, z)], (0.2, 0, 1), 'tile')
        for y, k in ((y0, -1), (y1, 1)):
            m.add([(x0, y, z), (x1, y, z), (x0, y, z + 1.2)], (0, k, 0), brick)
        H.box(m, x1, x1 + 0.06, -37.6, -35.6, 0.0, 2.4, 'timber', 'frtk')
        for y in (-42.0, -31.0):
            H.box(m, 40.2, 41.6, y - 0.7, y + 0.7, z - 0.5, 12.0, brick, 'fklr')
            H.box(m, 40.0, 41.8, y - 0.9, y + 0.9, 12.0, 12.3, 'travertine', 'fktblr')
    else:
        W(m, 'y', 27.0, 28.0, -46.0, -27.0, 0.0, S, [D_LS], white, white)
        cx, cy = DRY_C
        H.pierced(m, *DRY[:4], cx, cy, DRY_R, CEIL, white, -1, 16)
        H.dome(m, cx, cy, DRY_R + 0.02, CEIL, 3.0, 0, white, True, 16, 3)
        H.dome(m, cx, cy, DRY_R + 0.6, S, 3.2, 0, 'tile', False, 16, 3)
        H.flat(m, 16.0, 37.0, -46.0, -26.5, S, 'cocciopesto')
    if not west:
        # the covered walk between the block and the lane along the Saepta, with a planted bed in front of it
        W(m, 'x', 34.0, 35.0, 32.0, 38.0, 0.0, 8.3, [D_CE], red, red, top='travertine', ends='b', skin0=(32.0, WX))
        W(m, 'y', WX, 38.0, -13.0, 34.0, 0.0, 8.0, [D_OUT], red, ochre, top='travertine')
        for y in YC:
            H.drum(m, 35.2, y, 0.32, 0.27, 0.0, 5.65, 'marble', 10, top=False)
        H.box(m, 31.95, 35.65, -13.05, 34.05, 5.6, 6.05, 'tile', 'rtb')
        for ya, yb in ((-12.4, 7.6), (13.4, 33.4)):
            H.box(m, 35.95, WX, ya, yb, 0.0, 0.4, 'travertine', 'fkl')
            H.box(m, 35.95, WX, ya, yb, 0.0, 0.4, 'foliage', 't')
            H.box(m, 36.2, WX, ya + 0.3, yb - 0.3, 0.38, 1.2, 'foliage', 'fktl')
        return
    # the palaestra: walls, a walk behind columns, sand
    W(m, 'x', 34.0, 35.0, 32.0, 63.5, 0.0, 8.3, [D_CP], red, red, top='travertine', skin0=(32.0, 62.5))
    W(m, 'x', -14.0, -13.0, 38.0, 63.5, 0.0, 8.0, [], ochre, red, top='travertine', skin1=(38.0, 62.5))
    W(m, 'y', 62.5, 63.5, -14.0, 35.0, 0.0, 8.0, [D_OUT], red, ochre, top='travertine', ends='ab', skin0=(-13.0, 34.0))
    X0, X1, Y0, Y1 = CRING
    nx, ny = 6, 11
    pts = [(X0 + (X1 - X0) * k / nx, y) for k in range(nx + 1) for y in (Y0, Y1)] + [(x, Y0 + (Y1 - Y0) * k / ny) for k in range(1, ny) for x in (X0, X1)]
    for x, y in pts:
        H.drum(m, x, y, 0.36, 0.31, 0.0, 5.65, 'marble', 10, top=False)
    x0, x1, y0, y1 = COURT
    e, z, zt = 0.05, 5.6, 6.05
    H.box(m, x0 - e, x1 + e, y0 - e, Y0 + 0.5, z, zt, 'tile', 'ftb')
    H.box(m, x0 - e, x1 + e, Y1 - 0.5, y1 + e, z, zt, 'tile', 'ktb')
    H.box(m, x0 - e, X0 + 0.5, Y0 + 0.5, Y1 - 0.5, z, zt, 'tile', 'rtb')
    H.box(m, X1 - 0.5, x1 + e, Y0 + 0.5, Y1 - 0.5, z, zt, 'tile', 'ltb')
    H.flat(m, X0 + 0.6, X1 - 0.6, Y0 + 0.6, Y1 - 0.6, 0.05, 'sand')
    # the garden in the southern corner
    for a, b, ya, yb in ((46.0, 53.0, -51.0, -35.5), (56.0, 62.5, -51.0, -35.5), (46.0, 53.0, -31.5, -16.0), (56.0, 62.5, -31.5, -16.0)):
        H.box(m, a, b, ya, yb, 0.0, 0.4, 'travertine', 'fklr')
        H.box(m, a, b, ya, yb, 0.0, 0.4, 'foliage', 't')
        H.box(m, a + 0.8, b - 0.8, ya + 0.8, yb - 0.8, 0.38, 1.1, 'foliage', 'fktlr')


def far(s):
    H.box(s, -HX, XE, -HY, HY, -1.6, 0.0, 'travertine', 'fklr', None)
    H.flat(s, -HX, XE, -HY, HY, 0.0, 'travertine_paving')
    H.box(s, -38.0, 38.0, -47.0, -13.0, 0.0, S, ochre, 'fklr'); H.flat(s, -38.0, 38.0, -47.0, -13.0, S, 'cocciopesto')
    H.box(s, -32.0, 32.0, -13.0, 35.0, 0.0, S, ochre, 'fklr'); H.flat(s, -32.0, 32.0, -13.0, 35.0, S, 'cocciopesto')
    H.drum(s, RX, RY, R_OUT, R_OUT, S - 0.1, DRUM, brick, 12, top=False)
    H.dome(s, RX, RY, R_OUT, DRUM, DO_H, 0, 'tile', False, 12, 3)
    for x0, x1, yc, r, z in ((-16.0, 16.0, -8.0, 11.8, S), (-23.5, 23.5, 13.5, 10.4, HS), (-38.0, -15.0, -36.5, 10.5, S)):
        H.barrel(s, x0, x1, yc, r, z, 'tile', False, 4)
        for x, k in ((x0, -1), (x1, 1)):
            s.add([(x, yc - r * math.cos(math.pi * i / 4), z + r * math.sin(math.pi * i / 4)) for i in range(5)], (k, 0, 0), brick)
    H.box(s, -23.5, 23.5, 3.1, 23.9, S, HS, brick, 'fklr')
    H.box(s, -63.5, -32.0, 34.0, 35.0, 0, 8.3, ochre, 'fktlr'); H.box(s, -63.5, -32.0, -14.0, -13.0, 0, 8.0, ochre, 'fktlr')
    H.box(s, -63.5, -62.5, -14.0, 35.0, 0, 8.0, ochre, 'fktlr')
    for a, b in ((-36.5, -32.0), (-62.5, -58.0), (32.0, 35.65)):
        H.box(s, a, b, -13.0, 34.0, 5.6, 6.0, 'tile', 'tlr')
    H.box(s, 32.0, 38.0, 34.0, 35.0, 0, 8.3, ochre, 'fktr'); H.box(s, WX, 38.0, -13.0, 34.0, 0, 8.0, ochre, 'tlr')
    H.box(s, -63.4, 38.4, 35.0, 44.0, 6.4, 8.0, 'tile', 'fktblr')


def rooms(s):
    e = 0.06
    def put(m, x0, x1, y0, y1, z, z0=-0.02):
        H.box(m, x0 - e, x1 + e, y0 - e, y1 + e, z0, z + e, 'travertine', 'fkbtlr')
    for r in (FRIG, HALL, (-4.5, 4.5, 23.0, 27.8, APSE[3])):
        put(s, *r)
    # the round hall in upright slices that keep between the inner and the outer skin
    cut = [(-0.02, D_Z, R_IN)]
    end = math.acos(EYE / (R_IN + 0.02))
    B = [((R_IN + 0.02) * math.cos(end * i / 6), D_Z + D_H * math.sin(end * i / 6)) for i in range(7)]
    cut += [(p[1], q[1], p[0]) for p, q in zip(B, B[1:])]
    for z0, z1, r in cut:
        for d in (4, 11.5, 19, 26.5, 34, 41.5, 49, 56.5, 64, 71.5, 79, 86):
            a, b = 1.07 * r * math.cos(math.radians(d)), 1.07 * r * math.sin(math.radians(d))
            H.box(s, RX - a, RX + a, RY - b, RY + b, z0 + 0.01, z1 - 0.01 + (0.02 if z0 < 0 else 0), 'travertine', 'fkbtlr')
    for r in ((D_FH[0], D_FH[1], 3.0, 4.0, 5.2), (-1.1, 1.1, -21.0, -19.0, 3.6)):
        put(s, *r)
    for m, west in ((H.Mirror(s), True), (s, False)):
        for r in (DRESS, SIDE, VEST, TEPID) + ((HOT,) if west else (LOUNGE, DRY)):
            put(m, *r)
        for r in ((15.0, 16.0, *D_FT[:2], 3.6), (15.0, 16.0, *D_FD[:2], 4.6), (*D_DH[:2], 3.0, 4.0, 4.0), (*D_HV[:2], 23.0, 24.2, 4.4), (*D_VP[:2], 34.0, 35.0, 5.4), (31.0, 32.0, *D_DC[:2], 4.0),
                  (31.0, 32.0, *D_SC[:2], 4.0), (31.0, 32.0, *D_VC[:2], 4.2), (*D_DT[:2], -14.0, -13.0, 3.6), (*(D_TH if west else D_OL)[:2], -27.0, -26.0, 4.2 if west else 3.6), (13.6, 16.0, *D_RC[:2], 3.6)):
            put(m, *r)
        if not west:
            put(m, 27.0, 28.0, *D_LS[:2], 2.6)
            H.dome_boxes(m, *DRY_C, DRY_R + 0.02, CEIL, 3.0, 0, 3)


# ---------------------------------------------------------------- what stands in the rooms
def disc(s, r, z, mat, n=R_N):
    s.add([(x, y, z) for x, y in H.ring(RX, RY, r, n, -math.pi / n, 2 * math.pi - math.pi / n)[:-1]], (0, 0, 1), mat)


def inside(s):
    # --- the round hall: a floor of rings, columns under a ring of marble, ribs in the dome, a fountain
    disc(s, R_IN - 0.02, 0.05, 'marble_giallo'); disc(s, 9.6, 0.08, 'marble'); disc(s, 6.2, 0.11, 'marble_pavonazzetto'); disc(s, 5.4, 0.14, 'marble')
    H.basin(s, RX, RY, 2.0, 'marble', 1.1)
    for i in range(R_N):
        if i in (0, 6, 12):
            continue
        t = H.Turned(s, RX, RY, math.degrees(facet(i)))
        h = R_IN * math.sin(math.pi / R_N) - 0.01
        t.add([(APO - 0.05, -h, 0), (APO - 0.05, h, 0), (APO - 0.05, h, 3.2), (APO - 0.05, -h, 3.2)], (-1, 0, 0), 'marble_cipollino')
        t.add([(APO - 0.05, -h, 3.2), (APO - 0.05, h, 3.2), (APO, h, 3.2), (APO, -h, 3.2)], (0, 0, 1), 'marble')
    N = 16
    a0 = math.pi / N
    for i in range(N):
        t = H.Turned(s, RX, RY, math.degrees(2 * math.pi * i / N + a0))
        if i % 2 == 0 or i in (1, 5, 9, 13):
            H.column(t, 11.0, 0.0, 8.0, 0.9, 'marble_pavonazzetto' if i % 2 else 'marble_giallo')
        w = 11.6 * math.sin(math.pi / N)
        q = [(x, y) for x, y in ((10.4, w * 10.4 / 11.6), (10.4, -w * 10.4 / 11.6))]
        t.add([(*q[0], 8.0), (*q[1], 8.0), (*q[1], 8.9), (*q[0], 8.9)], (-1, 0, 0), 'marble')
        o = [(12.7, w * 12.7 / 11.6), (12.7, -w * 12.7 / 11.6)]
        t.add([(*q[0], 8.0), (*q[1], 8.0), (*o[1], 8.0), (*o[0], 8.0)], (0, 0, -1), 'marble')
        t.add([(*q[0], 8.9), (*q[1], 8.9), (*o[1], 8.9), (*o[0], 8.9)], (0, 0, 1), 'marble')
    end = math.acos(EYE / R_IN)
    for i in range(12):
        t = H.Turned(s, RX, RY, 30.0 * i + 15.0)
        P = [(k * R_IN * math.cos(end * j / 6), D_Z + k2 * D_H * math.sin(end * j / 6)) for k, k2 in ((0.96, 0.965),) for j in range(7)]
        Q = [(R_IN * 0.995 * math.cos(end * j / 6), D_Z + D_H * 0.995 * math.sin(end * j / 6)) for j in range(7)]
        for j in range(6):
            t.add([(P[j][0], -0.3, P[j][1]), (P[j][0], 0.3, P[j][1]), (P[j + 1][0], 0.3, P[j + 1][1]), (P[j + 1][0], -0.3, P[j + 1][1])], (-1, 0, -0.6), 'travertine')
            for y, k in ((-0.3, -1), (0.3, 1)):
                t.add([(P[j][0], y, P[j][1]), (P[j + 1][0], y, P[j + 1][1]), (Q[j + 1][0], y, Q[j + 1][1]), (Q[j][0], y, Q[j][1])], (0, k, 0), 'travertine')
    for d in (45, 135, 225, 315):
        x, y = RX + 10.0 * math.cos(math.radians(d + 7)), RY + 10.0 * math.sin(math.radians(d + 7))
        T.statue(s, x, y, d + 7 + 90, 1.0, 2.1, 0.5)
    for d in (250, 290):
        T.lamp(s, RX + 8.4 * math.cos(math.radians(d)), RY + 8.4 * math.sin(math.radians(d)))
    for d in (60, 120, 180 + 18, 342):
        T.lamp(s, RX + 8.8 * math.cos(math.radians(d)), RY + 8.8 * math.sin(math.radians(d)))
    # --- the cold hall
    T.floor(s, *FRIG[:4], 'marble', 'marble_cipollino', 'marble_giallo', 3.4)
    T.dado(s, FRIG, 2.4, 'marble_cipollino', n=[D_FH], k=[D_ROT], r=[D_FT, D_FD], l=[D_FT, D_FD])
    H.basin(s, 0.0, -8.0, 1.7, 'marble', 1.05)
    H.ribs(s, (-5.0, 5.0), -8.0, 11.0, S)
    # --- Hadrian's hall: four columns along each long side, a colossal statue in the apse
    T.floor(s, *HALL[:4], 'marble', 'marble_pavonazzetto', 'marble_giallo', 4.2)
    T.dado(s, HALL, 2.6, 'marble_pavonazzetto', n=[(-D_HV[1], -D_HV[0]), (-4.5, 4.5), D_HV], k=[(-D_DH[1], -D_DH[0]), D_FH, D_DH])
    for x in (-15.0, -5.6, 5.6, 15.0):
        for y in (5.0, 22.0):
            H.column(s, x, y, HS + 0.1, 1.1, 'marble_pavonazzetto' if y < 10 else 'granite')
    H.ribs(s, (-15.0, -5.6, 5.6, 15.0), 13.5, 9.5, HS)
    H.box(s, -1.5, 1.5, 24.0, 26.4, 0.0, 1.5, 'marble_giallo', 'fktlr')
    T.cella.figure(H.Turned(s, 0.0, 25.2, 180), 0, 0, 1.48, 4.2, 'marble')
    H.box(s, 0.95, 1.03, 24.55, 24.63, 1.5, 6.6, 'bronze', 'fktlr')                    # Neptune's trident
    H.box(s, 0.6, 1.38, 24.55, 24.63, 6.0, 6.1, 'bronze', 'fktblr')
    for x in (0.6, 1.3):
        H.box(s, x, x + 0.08, 24.55, 24.63, 6.1, 6.6, 'bronze', 'fktlr')
    for m, west in ((H.Mirror(s), True), (s, False)):
        side_fittings(m, west)


def side_fittings(m, west):
    e = -1 if west else 1
    # cold hall: a pool in the corner by Hadrian's hall, statues
    H.plunge(m, 8.0, 15.0, -4.2, 3.0, 'kl')
    T.statue(m, 5.6, -18.2, 0, 1.1, 2.2, 0.55); T.statue(m, 3.2, 2.2, 180, 1.1, 2.2, 0.5)
    H.bench(m, 7.4, 13.6, -18.95, -18.25)
    T.lamp(m, 6.6, -4.4); T.lamp(m, 14.2, -11.0)
    # Hadrian's hall
    T.statue(m, 21.4, 13.5, 90, 1.2, 2.4, 0.6); T.statue(m, 21.4, 8.6, 90, 1.2, 2.4, 0.6); T.statue(m, 21.4, 18.4, 90, 1.2, 2.4, 0.6)
    H.bench(m, 9.0, 13.4, 4.05, 4.75)
    T.lamp(m, 6.6, 21.0, 2.0, 2.6); T.lamp(m, 17.2, 6.2, 2.0, 2.6)
    # changing room
    T.floor(m, *DRESS[:4], 'mosaic', 'marble', 'marble_cipollino')
    T.dado(m, DRESS, 1.1, red, n=[D_DH], k=[D_DT], r=[D_DC], l=[D_FD])
    for x0, x1, y, k in ((21.6, 30.4, 3.0, -1), (16.4, 21.4, -13.0, 1), (25.0, 30.6, -13.0, 1)):
        H.lockers(m, x0, x1, y, 0.42, k, seed=int(x0 * 7 + y * 3 + e) & 0xffff)
        ya, yb = sorted((y + k * 0.05, y + k * 0.7))
        H.bench(m, x0, x1, ya, yb)
    H.bench(m, 22.6, 27.6, -5.4, -4.6)
    T.lamp(m, 16.8, -3.0); T.lamp(m, 30.3, -10.4)
    # vestibule: the keeper's table, benches; west: the Man with the Scraper
    T.floor(m, *VEST[:4], 'mosaic', 'marble', red)
    T.dado(m, VEST, 1.6, red, n=[D_VP], k=[D_HV], r=[D_VC])
    H.box(m, 19.4, 21.0, 30.2, 30.9, 0.86, 0.95, 'timber', 'fktblr')
    for x in (19.5, 20.75):
        H.box(m, x, x + 0.15, 30.3, 30.8, 0.05, 0.87, 'timber', 'fklr')
    H.box(m, 19.6, 20.0, 30.4, 30.7, 0.95, 1.17, 'bronze', 'fktlr')
    H.bench(m, 20.0, 26.5, 24.25, 24.95)
    H.bench(m, 8.55, 9.2, 28.0, 32.4)
    T.statue(m, 29.8, 25.4, 60, 1.0, 1.9, 0.45)
    T.lamp(m, 12.8, 25.0); T.lamp(m, 24.4, 33.2)
    # the side room by Hadrian's hall
    T.floor(m, *SIDE[:4], 'terracotta' if west else 'travertine_paving', 'marble', 'mosaic' if west else None)
    T.dado(m, SIDE, 1.2, 'painted_blue', r=[D_SC])
    T.lamp(m, 30.2, 5.0); T.lamp(m, 30.2, 21.8)
    if west:       # books
        for y0, y1 in ((5.0, 12.6), (14.4, 22.0)):
            H.box(m, 24.55, 25.15, y0, y1, 0.05, 0.55, 'timber', 'fktr')
            for k in range(5):
                H.box(m, 24.55, 25.1, y0, y1, 0.95 + 0.42 * k, 1.0 + 0.42 * k, 'timber', 'fkrtb')
            n = 9
            for i in range(n + 1):
                y = y0 + (y1 - y0) * i / n
                H.box(m, 24.55, 25.08, y - 0.03, y + 0.03, 0.55, 2.68, 'timber', 'fkr')
                for k in range(5):
                    if i < n and (i * 7 + k * 3) % 5:
                        z = 1.0 + 0.42 * k if k < 4 else 0.55
                        H.box(m, 24.6, 25.0, y + 0.08, y + (y1 - y0) / n - 0.1, z, z + 0.14 + 0.05 * ((i + k) % 3), 'cloth', 'tr')
        for y in (7.4, 11.4, 21.0):
            H.bench(m, 27.0, 29.6, y, y + 0.65, mat='timber')
    else:          # latrine
        H.latrine_seat(m, 24.55, 25.3, 4.75, 22.25, '+x', a=5.0, b=22.0)
        H.latrine_seat(m, 24.55, 29.4, 22.25, 22.95, '-y', a=25.6)
        H.latrine_seat(m, 24.55, 29.4, 4.05, 4.75, '+y', a=25.6)
        for x0, x1, y0, y1 in ((25.7, 25.9, 5.35, 21.65), (25.7, 29.4, 21.45, 21.65), (25.7, 29.4, 5.35, 5.55)):
            H.flat(m, x0, x1, y0, y1, 0.11, 'water')
        H.basin(m, 28.8, 13.2, 0.55, 'marble', 0.9)
    H.bench(m, 32.05, 32.7, 5.0, 14.0)
    if west:       # the exercise court
        for y0, y1 in ((-8.0, -1.0), (2.0, 8.0), (13.0, 19.0), (21.0, 27.0)):
            H.bench(m, 61.8, 62.45, y0, y1)
        for x in (40.0, 52.0):
            T.statue(m, x, 33.2, 180, 1.1, 2.0)
        for x in (41.0, 47.2, 53.4):
            T.statue(m, x, -12.2, 0, 1.1, 2.0)
    else:          # the covered walk
        T.statue(m, 33.6, -12.1, 0, 1.1, 2.0)
        for y0, y1 in ((-3.0, 3.0), (19.6, 24.0)):
            H.bench(m, 32.05, 32.7, y0, y1)
    (warm_rooms if west else oil_rooms)(m, e)


def warm_rooms(m, e):
    # warm room: a brazier, the small painted panels Agrippa had set in the wall
    T.floor(m, *TEPID[:4], 'mosaic', 'terracotta', 'marble')
    T.dado(m, TEPID, 2.0, red, n=[D_DT], k=[D_TH], l=[D_FT])
    H.box(m, 30.0, 32.0, -20.5, -19.5, 0.35, 0.8, 'bronze', 'fkblr')
    H.flat(m, 30.0, 32.0, -20.5, -19.5, 0.74, 'lampGlow')
    for x in (30.1, 31.9):
        for y in (-20.4, -19.6):
            H.box(m, x - 0.07, x + 0.07, y - 0.07, y + 0.07, 0.05, 0.36, 'bronze_dark', 'fklr')
    T.LAMPS.append((e * 31.0, -20.0, 0.8, 3.0))
    H.bench(m, 26.0, 36.6, -14.75, -14.05); H.bench(m, 29.0, 36.6, -25.95, -25.25); H.bench(m, 16.6, 23.6, -25.95, -25.25)
    for x, a, b in ((27.0, 'painted_blue', 'cloth'), (30.0, 'stucco_ochre', 'painted_red'), (33.0, 'marble_cipollino', 'cloth')):
        H.picture(m, x, -14.0, 2.5, 1.6, 1.2, -1, a, b)
    T.lamp(m, 17.0, -23.6); T.lamp(m, 36.2, -17.0)
    # hot room: the pool under the great window, a basin
    T.floor(m, *HOT[:4], 'marble', 'marble_giallo', red, 3.2)
    T.dado(m, HOT, 2.6, 'marble_giallo', n=[D_TH], l=[D_RC])
    H.plunge(m, 32.4, 37.0, -46.0, -27.0, 'l')
    H.basin(m, 26.4, -38.2, 1.6, 'marble', 1.0)
    H.bench(m, 17.0, 30.0, -45.95, -45.25)
    H.bench(m, 16.05, 16.7, -44.0, -38.0)
    H.ribs(m, (23.0, 30.0), -36.5, 9.5, S)
    for x in (23.0, 30.0):
        H.column(m, x, -27.6, S, 0.9, 'marble_giallo'); H.column(m, x, -45.4, S, 0.9, 'marble_giallo')
    T.air(e, HOT, 16.0, 1.0); T.air(e, TEPID, CEIL, 0.3)
    T.STEAM.extend([(e * 34.8, -42.0, 0.6, 1.3), (e * 34.8, -36.5, 0.6, 1.3), (e * 34.8, -31.0, 0.6, 1.3), (e * 26.4, -38.2, 1.1, 0.8)])
    T.lamp(m, 17.0, -28.2); T.lamp(m, 31.2, -29.0); T.lamp(m, 31.2, -44.0)


def oil_rooms(m, e):
    # oiling and massage
    T.floor(m, *TEPID[:4], 'marble', 'terracotta', 'mosaic')
    T.dado(m, TEPID, 1.6, 'painted_blue', n=[D_DT], k=[D_OL], l=[D_FT])
    for x in (27.0, 30.5, 34.0):
        H.box(m, x - 0.42, x + 0.42, -24.6, -22.5, 0.68, 0.8, 'marble', 'fktblr')
        for y in (-24.3, -23.0):
            H.box(m, x - 0.34, x + 0.34, y, y + 0.2, 0.05, 0.69, 'travertine', 'fklr')
    H.box(m, 27.0, 34.0, -14.6, -14.05, 1.0, 1.06, 'timber', 'ktblr')
    H.box(m, 27.0, 34.0, -14.6, -14.05, 0.05, 0.6, 'timber', 'ktlr')
    for k in range(11):
        H.jar(m, 27.5 + 0.6 * k, -14.35, 1.06, 0.3 + 0.05 * (k % 3), ('terracotta', 'bronze', red)[k % 3])
    T.lamp(m, 25.2, -24.8); T.lamp(m, 36.2, -18.4)
    # where one rests after the bath
    T.floor(m, *LOUNGE[:4], 'mosaic', 'marble', 'marble_pavonazzetto')
    T.dado(m, LOUNGE, 1.6, red, n=[D_OL], r=[D_LS], l=[D_RC])
    H.bench(m, 26.3, 26.95, -34.0, -28.0); H.bench(m, 26.3, 26.95, -45.0, -39.0); H.bench(m, 17.4, 25.4, -45.95, -45.25)
    H.basin(m, 20.6, -40.6, 0.8, 'marble', 0.95)
    T.statue(m, 17.2, -44.6, 300, 1.0, 1.9, 0.45)
    T.lamp(m, 16.8, -30.0); T.lamp(m, 26.2, -38.2)
    # the dry sweating room
    T.floor(m, *DRY[:4], 'terracotta', 'marble')
    T.dado(m, DRY, 1.0, red, l=[D_LS])
    H.bench(m, 28.6, 36.3, -27.7, -27.05); H.bench(m, 28.6, 36.3, -45.95, -45.3); H.bench(m, 36.3, 36.95, -45.3, -27.7)
    H.box(m, 31.9, 33.1, -37.1, -35.9, 0.05, 0.6, brick, 'fklr'); H.flat(m, 31.9, 33.1, -37.1, -35.9, 0.58, 'lampGlow')
    T.LAMPS.append((e * 32.5, -36.5, 0.7, 2.6))
    T.STEAM.append((e * 32.5, -36.5, 0.9, 0.7)); T.air(e, DRY, CEIL, 0.5)
    T.lamp(m, 28.8, -30.0); T.lamp(m, 28.8, -43.4)


def outside_statue(s):
    """Lysippus' bronze of a man with a scraper, which Agrippa set up before his baths."""
    for x, h in ((22.5, 2.05),):
        H.box(s, x - 0.6, x + 0.6, 38.4, 39.6, 0.0, 1.3, 'marble', 'fktlr')
        T.cella.figure(s, x, 39.0, 1.28, h, 'bronze')


def people():
    N, L, SP = {}, [], []
    F = 0.09
    def link(*ks):
        L.extend([a, b] for a, b in zip(ks, ks[1:]))
    def spot(k, at, x, y, deg, wet, z=F, via=None, c=0):
        SP.append(dict(k=k, n=at, p=[round(x, 2), round(y, 2), round(z, 2)], h=round(deg % 360, 1), w=1 if wet else 0, **({'via': via} if via else {}), **({'c': 1} if c else {})))
    N.update(Fs=[0, -17], Fn=[0, 1], Hs=[0, 6.5], Hc=[0, 14], RN=[0, -24.6], RS=[0, -42.6])
    link('Fn', 'Hs', 'Hc'); link('Fs', 'RN')
    for q, e in (('E', 1), ('W', -1)):
        D = lambda d: d if e > 0 else (360 - d) % 360
        def sp(k, at, x, y, deg, wet, z=F, via=None, c=0):
            spot(k, at + q if at not in ('Fs', 'Fn', 'Hs', 'Hc', 'RN', 'RS') else at, e * x, y, D(deg), wet, z, [e * via[0], via[1], via[2]] if via else None, c)
        P = dict(F=(6, -8), Fd=(13.2, -8), Ft=(13.4, -16.5), Fp=(6.4, -6.2), R=(8.6, -34.5), D=(19.5, -8), Dm=(23.6, -8), Dh=(19.7, 0.6), Dc=(29.4, -4.8), Dt=(23.1, -11), Hd=(19.7, 6.6), Hw=(12.5, 13.5), Hn=(10.2, 19.8),
                 Vh=(10.2, 26.6), V=(16, 29.2), Vc=(29.2, 29.2), P0=(16, 38), P=(20, 41), Pc=(47, 38), G0=(16, 47.5), K1=(34, 32), K2=(60.4, 32), K3=(60.4, -11), K4=(34.2, -11), Kd=(34, -4.8), Ks=(34, 18), Kv=(34, 29.2),
                 Kp=(47, 32), Ke=(60.4, 10.5), Pi=(55, 10.5), Pm=(47, 10.5), Sm=(29.4, 18), Sn=(28.2, 14 if e < 0 else 16.5), T=(23.1, -17), Tf=(17.6, -16.5))
        P.update(dict(Tm=(27.4, -18), Td=(26.3, -24), C=(26.3, -29.4), Cw=(19, -34.5), Cp=(30.4, -36.5)) if e < 0 else dict(Tm=(28.7, -18.6), Td=(21.1, -24), C=(21.1, -29.4), Cw=(18.4, -34.5), Lw=(25, -36.5), Lm=(30, -36.5)))
        if e > 0:                                       # no exercise court on this side: a walk to the door on the lane
            for k in ('K2', 'K3', 'Kp', 'Pi', 'Pm'):
                del P[k]
            P.update(Pc=(34, 38), K1=(34, 32), Ke=(33.8, 10.5), X0=(40.2, 10.5))
        for k, (x, y) in P.items():
            N[k + q] = [e * x, y]
        for w in (('Fn', 'F', 'Fs'), ('F', 'Fp'), ('F', 'Fd', 'D', 'Dm', 'Dc', 'Kd'), ('F', 'Ft', 'Tf', 'T'), ('Fd', 'Ft'), ('RN', 'R', 'RS'), ('D', 'Dh', 'Hd', 'Hs'), ('D', 'Dt', 'T'), ('Dm', 'Dt'), ('Dh', 'Dm'),
                  ('Hs', 'Hw', 'Hc'), ('Hd', 'Hw', 'Hn', 'Vh', 'V', 'P0', 'G0'), ('V', 'Vc', 'Kv'), ('P0', 'P', 'Pc'), ('Ks', 'Sm', 'Sn'),
                  ('T', 'Tm'), ('T', 'Td', 'C', 'Cw', 'R')) + ((('C', 'Cp'),) if e < 0 else (('Cw', 'Lw', 'Lm'), ('C', 'Lw'))) + (
                  (('Pc', 'Kp'), ('K1', 'Kv', 'Ks', 'Kd', 'K4', 'K3', 'Ke', 'K2', 'Kp', 'K1'), ('Ke', 'Pi', 'Pm')) if e < 0 else (('Pc', 'K1', 'Kv', 'Ks', 'Ke', 'Kd', 'K4'), ('Ke', 'X0'))):
            link(*[k if k in N and k + q not in N else k + q for k in w])
        # cold hall
        for x, y in ((10.6, -1.6), (13.0, -0.4), (12.6, 1.8)):
            sp('pool', 'Fp', x, y, 250, 1, -0.52, (8.25, -1.4, 0.58))
        for x in (8.4, 10.4, 12.6):
            sp('sit', 'Ft', x, -18.6, 0, 1)
        sp('stand', 'F', 2.9, -7.0, 260, 1); sp('stand', 'F', 7.6, -12.6, 30, 1); sp('stand', 'F', 8.4, -11.6, 210, 1); sp('stand', 'Fn', 2.0, -0.6, 200, 1)
        # round hall
        sp('stand', 'R', 4.2, -31.0, 230, 1); sp('stand', 'R', 7.0, -39.2, 330, 1); sp('stand', 'R', 7.4, -37.8, 160, 1); sp('stand', 'RS', 3.0, -43.6, 300, 1); sp('stand', 'RN', 4.2, -26.4, 200, 1)
        # changing room
        for x in (23.4, 25.6, 28.2):
            sp('sit', 'Dm', x, 2.6, 180, 1, c=1)
        for x in (17.4, 19.6):
            sp('sit', 'Dt', x, -12.6, 0, 1, c=1)
        for x in (26.4, 28.8):
            sp('sit', 'Dm', x, -12.6, 0, 1, c=1)
        sp('sit', 'Dm', 24.0, -5.2, 180, 1, c=1); sp('stand', 'D', 17.6, -5.4, 120, 1, c=1)
        # Hadrian's hall, vestibule and portico: dressed
        for x in (9.8, 12.4):
            sp('sit', 'Hw', x, 4.4, 0, 0)
        sp('stand', 'Hw', 11.0, 11.0, 60, 0); sp('stand', 'Hw', 12.0, 11.8, 240, 0); sp('stand', 'Hc', 2.0, 19.4, 340, 0)
        for x in (21.4, 24.6):
            sp('sit', 'V', x, 24.6, 0, 0)
        sp('sit', 'Vh', 8.9, 30.0, 90, 0); sp('stand', 'V', 18.2, 32.2, 140, 0)
        sp('stand', 'P', 18.6, 39.6, 60, 0); sp('stand', 'P', 27.4, 40.8, 250, 0); sp('stand', 'Pc', 44.0 if e < 0 else 31.0, 37.2, 80, 0)
        sp('sit', 'Ks', 32.4, 7.0, 90, 0); sp('sit', 'Ks', 32.4, 12.0, 90, 1)
        if e < 0:                                       # the court: benches in the shade, exercise on the sand
            for y in (-5.0, 4.0):
                sp('sit', 'Ke' if y > 0 else 'K3', 62.1, y, 270, 1)
            sp('sit', 'Ke', 62.1, 15.0, 270, 0); sp('sit', 'K2', 62.1, 23.0, 270, 0)
            for x, y, d in ((44.0, 16.0, 90), (45.1, 16.0, 270), (52.0, 20.0, 200), (41.0, 3.0, 40), (50.5, 1.0, 330), (47.0, 24.0, 170)):
                sp('stand', 'Pm', x, y, d, 1, 0.06)
            sp('run', 'Pm', 38.6, -4.0, 0, 1, 0.06); sp('run', 'Pm', 55.6, 24.0, 0, 1, 0.06)
        else:                                           # the walk: benches, two who talk
            for y, k in ((-1.8, 'Kd'), (1.4, 'Kd'), (20.8, 'Ks'), (22.9, 'Ks')):
                sp('sit', k, 32.4, y, 90, 0)
            sp('stand', 'Kv', 34.4, 25.2, 200, 0); sp('stand', 'Kv', 33.9, 24.2, 20, 0)
        if e < 0:
            for y in (8.0, 12.0):
                sp('sit', 'Sn', 28.6, y - 0.3, 0, 0)
            sp('stand', 'Sn', 25.9, 10.0, 270, 0); sp('sit', 'Sm', 28.0, 21.35, 180, 0)
            for x in (27.0, 29.2, 33.0, 35.4):
                sp('sit', 'Tm', x, -14.4, 180, 1)
            sp('sit', 'Tf', 18.6, -25.6, 0, 1); sp('sit', 'Td', 22.4, -25.6, 0, 1); sp('sit', 'Tm', 33.4, -25.6, 0, 1)
            for y in (-44.0, -41.0, -38.0, -34.4, -31.0):
                sp('pool', 'Cp', 34.6, y, 90 + 180, 1, -0.52, (32.65, max(-40.0, y), 0.58))
            for x in (18.6, 21.0, 26.0, 28.4):
                sp('sit', 'Cw' if x < 22 else 'Cp', x, -45.6, 0, 1)
            sp('sit', 'Cw', 16.4, -40.0, 90, 1); sp('stand', 'C', 24.6, -33.6, 200, 1)
        else:
            for y in (8.28, 11.76, 17.56):
                sp('sit', 'Sn', 25.0, y, 90, 0)
            for x in (27.0, 34.0):
                sp('lie', 'Tm', x, -23.6, 0, 1, 0.8)
            sp('stand', 'Tm', 31.4, -20.6, 200, 1)
            for y in (-42.6, -32.4, -30.0):
                sp('sit', 'Lw', 26.6, y, 270, 1)
            for x in (19.4, 23.0):
                sp('sit', 'Lw', x, -45.6, 0, 1)
            sp('stand', 'Cw', 19.2, -38.6, 120, 1)
            for x, y, d in ((30.4, -27.4, 180), (34.0, -27.4, 180), (36.6, -31.0, 270), (36.6, -40.0, 270), (31.4, -45.6, 0)):
                sp('sit', 'Lm', x, y, d, 1)
    bare = [k for k in N if k.rstrip('EW') in ('Fn', 'Fs', 'F', 'Fd', 'Ft', 'Fp', 'R', 'RN', 'RS', 'T', 'Tf', 'Tm', 'Td', 'C', 'Cw', 'Cp', 'Lw', 'Lm') or k in ('RN', 'RS')]
    return dict(doors=['G0E', 'G0W', 'X0E'], bare=bare, nodes=N, links=L, spots=SP, 
                track=[[38.6, -6.0], [55.6, -6.0], [55.6, 27.0], [38.6, 27.0]], bathers=42, clothed=14)


if __name__ == '__main__':
    r2 = lambda P: [[round(v, 2) for v in p] for p in P]
    T.build(NAME, dict(_L0=lambda s: (shell(s), outside_statue(s)), _L1=far, _inside=inside, _rooms=rooms), lambda: (r2(T.LAMPS), r2(T.STEAM), people()))
