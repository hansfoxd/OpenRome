"""K44 castra: the buildings that stand in rows inside a permanent camp, as repeated parts.

    blender --background --factory-startup --python models/K44_castra_build.py

Frame of every part: its origin the middle of the building on the ground (Z = 0), +Y its front, long side along X. A part `x`
has a cheap twin `x_far`, drawn beyond the near level of detail. Which part stands where is the layout of a camp
(models/<landmark>_layout.json, written by the camp's own build script) and drawn by src/world/camps.js.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import kit_common
from kit_common import here_of, run
kit_common.PALETTE.update({'shadow': 0x2b2622, 'painted_red_faded': 0xb5654f, 'gravel': 0xa89d88})
from lm_common import Sink

NAME = 'K44_castra'
FOOT = -1.2           # walls reach this far under the ground
E = 0.1               # a flat patch stands this far off its wall


# ------------------------------------------------------------------ shared
def pane(s, side, at, u0, u1, z0, z1, mat='shadow', off=E):
    """An upright rectangle on a wall: `side` y/Y/x/X is the way it looks, `at` the wall's plane, u0..u1 along it."""
    sg = 1 if side in 'XY' else -1
    p = at + sg * off
    if side in 'yY':
        s.poly([(u0, p, z0), (u1, p, z0), (u1, p, z1), (u0, p, z1)], (0, sg, 0), mat)
    else:
        s.poly([(p, u0, z0), (p, u1, z0), (p, u1, z1), (p, u0, z1)], (sg, 0, 0), mat)


def roof_mats(sec, top='tile', under='timber'):
    """Tiles above and boards below, for a roof given as a section run along its ridge (Sink.prism)."""
    n = len(sec)
    turn = sum(sec[i][0] * sec[(i + 1) % n][1] - sec[(i + 1) % n][0] * sec[i][1] for i in range(n))
    return [under if (sec[(i + 1) % n][0] - sec[i][0]) * turn > 1e-6 else top for i in range(n)]


def gable(s, x0, x1, hy, zw, zr, over, wall, roof='tile', along='x', cy=0.0, ends=0.35, foot=FOOT):
    """A house with a ridge: walls hy either side of cy up to zw, ridge zr, eaves `over` out. `along` is the way of the ridge."""
    k = (zr - zw) / hy
    e, ze, t = hy + over, zw - k * over, 0.22
    s.prism([(cy - hy, foot), (cy + hy, foot), (cy + hy, zw), (cy, zr), (cy - hy, zw)], x0, x1, wall, wall, axis=along)
    sec = [(cy - e, ze + 0.02), (cy, zr + 0.02), (cy + e, ze + 0.02), (cy + e, ze + t), (cy, zr + t), (cy - e, ze + t)]
    s.prism(sec, x0 - ends, x1 + ends, roof_mats(sec, roof), roof, axis=along)


def ring(s, hx, hy, d, zw, rise, wall, over=0.5, roof='tile', floor=None):
    """Four wings, `d` deep, round a court: outer half sides hx, hy; walls to zw, one ridge all round."""
    R = lambda a, b, z: [(-a, -b, z), (a, -b, z), (a, b, z), (-a, b, z)]
    looks = [(0, -1), (1, 0), (0, 1), (-1, 0)]
    k = rise / (d / 2)
    out, mid, inn = R(hx + over, hy + over, zw - k * over), R(hx - d / 2, hy - d / 2, zw + rise), R(hx - d - over, hy - d - over, zw - k * over)
    lo, li = R(hx, hy, FOOT), R(hx - d, hy - d, FOOT)
    to, ti = R(hx, hy, zw), R(hx - d, hy - d, zw)
    for i in range(4):
        j, (lx, ly) = (i + 1) % 4, looks[i]
        s.poly([lo[i], lo[j], to[j], to[i]], (lx, ly, 0), wall)
        s.poly([li[i], li[j], ti[j], ti[i]], (-lx, -ly, 0), wall)
        s.poly([out[i], out[j], mid[j], mid[i]], (lx * .3, ly * .3, 1), roof)
        s.poly([inn[i], inn[j], mid[j], mid[i]], (-lx * .3, -ly * .3, 1), roof)
        s.poly([out[i], out[j], to[j], to[i]], (0, 0, -1), roof)
        s.poly([inn[i], inn[j], ti[j], ti[i]], (0, 0, -1), roof)
    if floor:
        a, b = hx - d, hy - d
        s.poly(R(a, b, 0.12), (0, 0, 1), floor)


def post(s, x, y, z0, z1, w, mat, cap=False):
    s.box(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z0, z1, mat, faces='xXyY' + ('Z' if cap else ''))


def column(s, x, y, z0, h, d, mat):
    s.box(x - d * .7, x + d * .7, y - d * .7, y + d * .7, z0 - 0.05, z0 + 0.25, mat, faces='xXyYZ')
    s.cyl(x, y, d / 2, z0 + 0.2, z0 + h - 0.2, mat, sides=8, top=False)
    s.box(x - d * .72, x + d * .72, y - d * .72, y + d * .72, z0 + h - 0.28, z0 + h, mat, faces='xXyYz')


# ------------------------------------------------------------------ barracks: two rows of rooms back to back on two floors
BAY, BAYS, HALF = 4.2, 15, 5.2
X0 = -36.5
X1 = X0 + BAY * BAYS             # the men's rooms; the officers' end follows
X2 = X1 + 10.0
DECK, GAL = 3.35, 7.0            # floor and outer edge of the gallery


def barrack(s):
    gable(s, X0, X1 + 0.3, HALF, 6.7, 8.7, 1.95, 'brick')
    gable(s, -7.3, 7.3, 5.0, 7.0, 9.1, 0.45, 'brick', along='y', cy=(X1 + X2) / 2)
    for sg, sd in ((1, 'Y'), (-1, 'y')):
        y0, y1 = sorted((sg * (HALF - 0.05), sg * GAL))
        s.box(X0, X1, y0, y1, DECK - 0.22, DECK, 'timber')
        pane(s, sd, sg * HALF, X0, X1, 0.0, 1.15, 'painted_red_faded', 0.05)
        for i in range(BAYS + 1):
            x = min(X0 + 0.12 + i * BAY, X1 - 0.12)
            post(s, x, sg * (GAL - 0.12), FOOT, 6.12, 0.2, 'timber')
        for z in (DECK + 0.5, DECK + 0.98):
            a, b = sorted((sg * (GAL - 0.16), sg * (GAL - 0.08)))
            for i in range(3):                                      # in lengths of 21 m: a longer thin face shows through what stands before it
                s.box(X0 + 5 * BAY * i, X0 + 5 * BAY * (i + 1), a, b, z, z + 0.09, 'timber', faces='yYZ')
        for i in range(BAYS):
            x = X0 + i * BAY
            flip = i % 2
            for z in (0.02, DECK + 0.02):
                d0 = x + (0.55 if not flip else BAY - 1.6)
                w0 = x + (2.35 if not flip else 0.75)
                pane(s, sd, sg * HALF, d0, d0 + 1.05, z, z + 2.15, off=0.1)
                pane(s, sd, sg * HALF, w0, w0 + 1.05, z + 1.25, z + 2.15, off=0.1)
        # the officers' rooms
        for u, w, z, h in ((X1 + 2.0, 1.2, 0.02, 2.3), (X1 + 5.6, 1.1, 1.2, 1.2), (X1 + 2.0, 1.1, 4.4, 1.2), (X1 + 5.6, 1.1, 4.4, 1.2)):
            pane(s, sd, sg * 7.3, u, u + w, z, z + h)
        # the stair to the gallery, twelve steps of 28 cm
        for k in range(12):
            a, b = sorted((sg * 5.35, sg * 6.75))
            s.box(X0 - 0.36 * (12 - k), X0 - 0.36 * (11 - k) + 0.02, a, b, DECK * (k + 1) / 12 - 0.34, DECK * (k + 1) / 12, 'timber', faces='xyYZz')
    for u in (-5.5, -1.5, 2.5):
        pane(s, 'X', X2, u, u + 1.1, 1.2, 2.4)
        pane(s, 'X', X2, u, u + 1.1, 4.4, 5.6)


def barrack_far(s):
    gable(s, X0, X1 + 0.3, HALF, 6.7, 8.7, 1.95, 'brick')
    gable(s, -7.3, 7.3, 5.0, 7.0, 9.1, 0.45, 'brick', along='y', cy=(X1 + X2) / 2)
    for sg, sd in ((1, 'Y'), (-1, 'y')):
        pane(s, sd, sg * HALF, X0, X1, DECK - 0.3, DECK, 'timber', 1.6)


# ------------------------------------------------------------------ an officer's house round a court
def house(s, far=False):
    ring(s, 12.5, 10.0, 6.0, 4.2, 1.5, 'stucco_white', floor='gravel')
    if far:
        return
    s.box(-1.7, 1.7, 9.9, 11.0, -0.4, 0.14, 'gravel', faces='xXYZ')
    for x in (-1.45, 1.45):
        s.box(x - 0.22, x + 0.22, 9.95, 10.3, 0.1, 3.4, 'timber', faces='xXYZ')
    s.box(-1.9, 1.9, 9.95, 10.35, 3.2, 3.5, 'timber', faces='xXYzZ')
    pane(s, 'Y', 10.0, -1.2, 1.2, 0.14, 3.1)
    for a, b in ((-12.5, -1.75), (1.75, 12.5)):
        pane(s, 'Y', 10.0, a, b, 0.0, 1.2, 'painted_red_faded', 0.05)
    for x in (-10.0, -6.0, 5.0, 9.0):
        pane(s, 'Y', 10.0, x, x + 1.0, 2.0, 3.1)
        pane(s, 'y', -10.0, x, x + 1.0, 2.0, 3.1)
    for y in (-7.0, -2.0, 3.0):
        pane(s, 'X', 12.5, y, y + 1.0, 2.0, 3.1)
        pane(s, 'x', -12.5, y, y + 1.0, 2.0, 3.1)
    for x in (-5.2, -1.2, 3.0):
        pane(s, 'Y', -4.0, x, x + 1.2, 0.14, 2.4)
        pane(s, 'y', 4.0, x, x + 1.2, 0.14, 2.4)
    for x in (-5.4, 0.0, 5.4):
        for y in (-3.0, 3.0):
            post(s, x, y, 0.1, 3.75, 0.28, 'timber')


# ------------------------------------------------------------------ the great court buildings (hospital, armoury)
def court(s, hx, hy, d, zw, rise, wall, far=False, floor='gravel'):
    ring(s, hx, hy, d, zw, rise, wall, floor=floor, over=0.6)
    if far:
        return
    # the porch before the door
    gable(s, -4.6, 4.6, 0.6, zw + 0.6, zw + 1.0, 0.2, wall, along='x', cy=hy + 0.2)
    pane(s, 'Y', hy + 0.8, -1.5, 1.5, 0.05, 3.6)
    s.box(-3.4, 3.4, hy + 0.7, hy + 2.2, -0.5, 0.16, 'travertine', faces='xXYZ')
    for x in (-2.7, 2.7):
        column(s, x, hy + 1.7, 0.16, 3.9, 0.55, 'travertine')
    s.box(-3.5, 3.5, hy + 0.75, hy + 2.2, 4.0, 4.5, 'travertine', faces='xXYzZ')
    n = int((hx - 6.5) // 4.4)
    for sg in (1, -1):
        for i in range(n):
            x = sg * (6.2 + 4.4 * i)
            pane(s, 'Y', hy, x - 0.55, x + 0.55, 1.9, 3.3)
    n = int((2 * hx - 4) // 4.4)
    for i in range(n):
        x = -hx + 2 + (2 * hx - 4) * (i + 0.5) / n
        pane(s, 'y', -hy, x - 0.55, x + 0.55, 1.9, 3.3)
    m = int((2 * hy - 4) // 4.4)
    for i in range(m):
        y = -hy + 2 + (2 * hy - 4) * (i + 0.5) / m
        pane(s, 'X', hx, y - 0.55, y + 0.55, 1.9, 3.3)
        pane(s, 'x', -hx, y - 0.55, y + 0.55, 1.9, 3.3)
    # doors to the court, behind a row of posts
    a, b = hx - d, hy - d
    for i in range(int(2 * a // 4.4)):
        x = -a + 2.2 + 4.4 * i
        for sd, y in (('Y', -b), ('y', b)):
            pane(s, sd, y, x - 0.6, x + 0.6, 0.12, 2.5)
            post(s, x + 2.1, y + (0.45 if sd == 'Y' else -0.45), 0.1, zw - 0.25, 0.26, 'timber')
    for i in range(int(2 * b // 4.4)):
        y = -b + 2.2 + 4.4 * i
        for sd, x in (('X', -a), ('x', a)):
            pane(s, sd, x, y - 0.6, y + 0.6, 0.12, 2.5)


# ------------------------------------------------------------------ granary: thick walls with buttresses, a raised floor and a loading stage
def granary(s, far=False):
    gable(s, -29.0, 29.0, 6.6, 6.4, 8.9, 1.2, 'brick')
    if far:
        return
    for i in range(12):
        x = -27.5 + 5 * i
        for sg in (1, -1):
            y0, y1 = sorted((sg * 6.55, sg * 7.5))
            s.box(x - 0.45, x + 0.45, y0, y1, FOOT, 4.9, 'brick', faces='xXyYZ')
            if i < 11:
                pane(s, 'Y' if sg > 0 else 'y', sg * 6.6, x + 2.0, x + 3.0, 4.3, 4.9)
                pane(s, 'Y' if sg > 0 else 'y', sg * 6.6, x + 2.1, x + 2.9, 0.15, 0.65)
    # the loading stage across the end, with four steps
    s.box(29.0 - 0.05, 32.6, -5.0, 5.0, FOOT, 1.05, 'travertine', faces='XyYZ')
    for k in range(4):
        s.box(32.55 + 0.35 * k, 32.6 + 0.35 * (k + 1), -2.0, 2.0, FOOT, 1.05 - 0.21 * (k + 1), 'travertine', faces='XyYZ')
    pane(s, 'X', 29.0, -1.6, 1.6, 1.07, 4.2)
    for y in (-4.4, 4.4):
        post(s, 32.2, y, 1.0, 4.75, 0.3, 'timber')
    s.prism([(28.9, 5.45), (32.9, 4.65), (32.9, 4.85), (28.9, 5.65)], -5.4, 5.4, 'tile', 'tile', axis='y')


# ------------------------------------------------------------------ stable: open stalls either side of a middle wall, hay over them
def stable(s, far=False):
    L = 36.5
    gable(s, -L, L, 0.35, 5.6, 5.8, 0.02, 'brick') if not far else gable(s, -L, L, 5.0, 3.6, 5.9, 1.0, 'timber')
    if far:
        return
    sec = [(-6.0, 3.3), (0.0, 5.75), (6.0, 3.3), (6.0, 3.52), (0.0, 5.98), (-6.0, 3.52)]
    s.prism(sec, -L - 0.4, L + 0.4, roof_mats(sec), 'tile', axis='x')
    for x in (-L, L):
        x0, x1 = sorted((x, x - 0.4 * (1 if x > 0 else -1)))
        s.prism([(-5.4, FOOT), (5.4, FOOT), (5.4, 3.5), (0, 5.72), (-5.4, 3.5)], x0, x1, 'brick', 'brick', axis='x')
    n = 14
    for i in range(1, n):
        x = -L + 2 * L * i / n
        for sg in (1, -1):
            post(s, x, sg * 5.2, FOOT, 3.62, 0.26, 'timber')
            a, b = sorted((sg * 0.3, sg * 3.4))
            s.box(x - 0.06, x + 0.06, a, b, 0.0, 1.5, 'wood_weathered', faces='xXyYZ')
    for sg in (1, -1):
        a, b = sorted((sg * 0.3, sg * 0.95))
        s.box(-L + 0.4, L - 0.4, a, b, 0.5, 0.95, 'wood_weathered', faces='yYzZ')
        a, b = sorted((sg * 5.12, sg * 5.28))
        s.box(-L, L, a, b, 3.35, 3.62, 'timber', faces='yYz')


# ------------------------------------------------------------------ workshop: a long hall with wide doors
def workshop(s, far=False):
    gable(s, -28.0, 28.0, 7.5, 5.4, 8.2, 0.7, 'brick')
    if far:
        return
    s.box(-28.2, 28.2, -1.2, 1.2, 8.0, 9.0, 'brick', faces='xXyY')           # the lantern that lets the smoke out
    s.prism([(-1.8, 8.9), (0, 9.6), (1.8, 8.9), (1.8, 9.1), (0, 9.8), (-1.8, 9.1)], -28.5, 28.5, 'tile', 'tile', axis='x')
    for i in range(7):
        x = -24.0 + 8 * i
        for sd, y in (('Y', 7.5), ('y', -7.5)):
            pane(s, sd, y, x - 1.6, x + 1.6, 0.03, 3.4)
            pane(s, sd, y, x + 3.4, x + 4.6, 2.2, 3.4)
        pane(s, 'Y', 1.2, x - 1.6, x + 1.6, 8.3, 8.8)


# ------------------------------------------------------------------ a small temple (the shrine of Mars), an altar, the platform of the drill ground
def temple(s, far=False):
    s.box(-4.2, 4.2, -6.5, 5.0, FOOT, 1.6, 'travertine', faces='xXyYZ')
    for k in range(6):
        s.box(-3.0, 3.0, 4.95 + 0.32 * k, 5.0 + 0.32 * (k + 1), FOOT, 1.6 - 0.23 * (k + 1), 'travertine', faces='xXYZ')
    s.box(-3.6, 3.6, -6.0, 1.4, 1.55, 6.4, 'stucco_white', faces='xXyY')
    s.box(-4.0, 4.0, -6.2, 4.7, 6.3, 6.9, 'travertine', faces='xXyYz')
    s.prism([(-4.4, 6.88), (4.4, 6.88), (0, 8.7)], -6.4, 4.85, ['travertine', 'tile', 'tile'], 'stucco_white', axis='y')
    if far:
        return
    for x in (-3.4, -1.25, 1.25, 3.4):
        column(s, x, 4.2, 1.6, 4.7, 0.6, 'travertine')
    pane(s, 'Y', 1.4, -1.0, 1.0, 1.62, 4.9)


def altar(s):
    s.box(-1.7, 1.7, -1.4, 1.8, -0.5, 0.2, 'travertine', faces='xXyYZ')
    s.box(-0.8, 0.8, -0.55, 0.55, 0.15, 1.15, 'travertine', faces='xXyY')
    s.box(-0.95, 0.95, -0.7, 0.7, 1.12, 1.32, 'travertine')
    for x in (-0.8, 0.8):
        s.prism([(x - 0.13, 1.3), (x + 0.13, 1.3), (x, 1.5)], -0.65, 0.65, 'travertine', 'travertine', axis='y')


def tribunal(s):
    s.box(-6.0, 6.0, -3.5, 3.5, FOOT, 1.5, 'brick', faces='xXyY')
    s.box(-6.15, 6.15, -3.65, 3.65, 1.35, 1.62, 'travertine')
    for k in range(8):                                                  # the last two under the ground, which slopes on a drill ground
        s.box(-1.6, 1.6, -3.6 - 0.32 * (k + 1), -3.55 - 0.32 * k, FOOT, 1.62 - 0.232 * (k + 1), 'travertine', faces='xXyZ')
    for x in (-5.4, 5.4):
        s.box(x - 0.45, x + 0.45, 2.5, 3.4, 1.6, 2.7, 'travertine', faces='xXyYZ')


def stakes(s):
    """Six posts to fence against (Vegetius 1.11: six feet high), 5 m apart."""
    for i in range(6):
        x = -12.5 + 5 * i
        post(s, x, 0, -0.5, 1.8, 0.2, 'timber', cap=True)


def targets(s):
    """Two boards on trestles to throw at, 6 m apart."""
    for x in (-3.0, 3.0):
        s.box(x - 0.7, x + 0.7, -0.05, 0.05, 0.4, 2.0, 'wood_weathered')
        s.box(x - 0.25, x + 0.25, 0.05, 0.09, 0.95, 1.45, 'painted_red_faded', faces='xXYzZ')
        for u in (-0.55, 0.55):
            s.beam((x + u, -0.75, -0.2), (x + u, -0.04, 1.9), 0.09, 0.09, 'timber')


def part(fn, *a, **k):
    s = Sink()
    fn(s, *a, **k)
    return s


if __name__ == '__main__':
    P = {
        'barrack': part(barrack), 'barrack_far': part(barrack_far),
        'house': part(house), 'house_far': part(house, far=True),
        'hospital': part(court, 27, 31, 11, 5.0, 2.2, 'stucco_white'), 'hospital_far': part(court, 27, 31, 11, 5.0, 2.2, 'stucco_white', far=True),
        'armoury': part(court, 27, 31, 9, 5.6, 1.9, 'brick'), 'armoury_far': part(court, 27, 31, 9, 5.6, 1.9, 'brick', far=True),
        'granary': part(granary), 'granary_far': part(granary, far=True),
        'stable': part(stable), 'stable_far': part(stable, far=True),
        'workshop': part(workshop), 'workshop_far': part(workshop, far=True),
        'temple': part(temple), 'temple_far': part(temple, far=True),
        'altar': part(altar), 'tribunal': part(tribunal), 'stakes': part(stakes), 'targets': part(targets),
    }
    run(NAME, {'K44_' + k: v for k, v in P.items()}, here_of(__file__ if '__file__' in globals() else '.'), budget={'K44_barrack': 1000})
