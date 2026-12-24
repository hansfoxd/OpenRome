"""lm-0219 Area Capitolina: the walled court round the temple of Jupiter on the Capitol, with its forecourt on a high wall.

    blender --background --factory-startup --python models/lm-0219_area_capitolina_build.py

Builds lm-0219_area_capitolina_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the forecourt on the paving (Z = 0), 52 m in front of the origin of lm-0014 on its axis. +Y is the front, to the
south-east (heading 145); +X is to the right of the front, to the south-west. The paving round the temple itself is the square fp-0011;
the model paves the forecourt and the bay of the temple of Fides, which stand out over the slope.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import kit_common
import lm_cella as cella
import lm_court_common as Q
import lm_precinct_common as W
import lm_relief as R
import lm_shrine_common as H
import lm_stable_common as S
from lm_common import Sink, Turned, wall
kit_common.PALETTE.update({'travertine_paving': 0xddd2bc})

NAME = 'lm-0219_area_capitolina'
XL, XR, XB = -62.0, 57.0, 76.0                              # outside of the walls: left, right, bay of Fides
YF, YS, YK, YN = 16.0, -8.0, -48.0, -102.0                  # front wall; side halls end; bay and back halls begin; back wall
PLAZA = -16.0                                               # edge of the square fp-0011
TUFA, WHITE, PAVE, TILE, WOOD, GILT = 'tufa', 'marble', 'travertine_paving', 'tile', 'timber', 'bronze_gilt'
UP = 0.03                                                   # the paving, level with that of the square
D, HC, AXIS, FLOOR = 0.72, 5.0, 5.2, 0.3                    # columns; their axis from the outside of the wall; floor of the halls
GATE, OPEN, GY0, GY1 = 6.5, 2.4, 11.4, 16.9                 # the arch: half width, half opening, back and front
DROP, LX, LY, WAY = 4.0, 8.5, 26.3, 20.7                            # landing before the gate, where the Clivus Capitolinus ends, its middle at WAY
FX, FY, FHX, FHY = 67.6, -31.3, 6.0, 14.0                   # ground of the temple of Fides (lm-0102)
FRONT_R, FRONT_L = [(XR, YS), (XR, YF), (GATE - 0.1, YF)], [(-GATE + 0.1, YF), (XL, YF), (XL, YS)]
BACK = [(XL, YK), (XL, YN), (XR, YN), (XR, YK)]
PANDANA = (2.6, 1.5, 3.0)                                   # half width and half opening of the small gate, height of its spring


def offset(path, d):
    """The line `d` to the left of a line with right angles, square at its ends."""
    out = []
    for i, (x, y) in enumerate(path):
        nx = ny = 0
        for a, b in ((i - 1, i), (i, i + 1)):
            if a >= 0 and b < len(path):
                ux, uy = path[b][0] - path[a][0], path[b][1] - path[a][1]
                l = abs(ux) + abs(uy)
                if (-uy / l, ux / l) != (nx, ny):
                    nx, ny = nx - uy / l, ny + ux / l
        out.append((x + nx * d, y + ny * d))
    return out


def sweep(s, path, sec, mats, cap=None):
    """A section of (metres to the left of the line, height), counter-clockwise, drawn along `path`. mats: a key, or one for each side."""
    rows = [offset(path, d) for d, _ in sec]
    n = len(sec)
    for k in range(n):
        m = mats if isinstance(mats, str) else mats[k]
        if m is None:
            continue
        (d0, z0), (d1, z1) = sec[k], sec[(k + 1) % n]
        for i in range(len(path) - 1):
            ux, uy = path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]
            l = abs(ux) + abs(uy)
            nx, ny = -uy / l, ux / l
            A, B = rows[k], rows[(k + 1) % n]
            s.poly([(*A[i], z0), (*A[i + 1], z0), (*B[i + 1], z1), (*B[i], z1)], (nx * (z1 - z0), ny * (z1 - z0), d0 - d1), m)
    c = cap or (mats if isinstance(mats, str) else mats[0])
    for i, j, sg in ((0, 1, -1), (-1, -2, -1)):
        ux, uy = path[j][0] - path[i][0], path[j][1] - path[i][1]
        s.poly([(*rows[k][i], sec[k][1]) for k in range(n)], (sg * ux, sg * uy, 0), c)


def rampart(s, path, low, h, t=0.9):
    """The wall of the court with what holds up the ground under it: a tufa face half a metre out, a pale course at the paving, a coping."""
    sweep(s, path, [(-0.5, -low), (t, -low), (t, h), (0.0, h), (0.0, -0.1), (-0.5, -0.1)], [TUFA, WHITE, TUFA, TUFA, TUFA, TUFA])
    sweep(s, path, [(-0.62, -0.62), (-0.44, -0.62), (-0.44, -0.06), (-0.62, -0.06)], PAVE)
    sweep(s, path, [(-0.22, h - 0.03), (t + 0.12, h - 0.03), (t + 0.12, h + 0.32), (-0.22, h + 0.32)], WHITE)


def hall(s, path, fine=True):
    """The covered walk along the inside of the wall."""
    top = FLOOR + HC
    sweep(s, path, [(0.86, -0.6), (AXIS + 0.62, -0.6), (AXIS + 0.62, FLOOR), (0.86, FLOOR)], PAVE)
    sweep(s, path, [(AXIS - 0.38, top - 0.04), (AXIS + 0.38, top - 0.04), (AXIS + 0.38, top + 0.62), (AXIS - 0.38, top + 0.62)], WHITE)
    sweep(s, path, [(0.84, 6.62), (AXIS + 0.95, top + 0.58), (AXIS + 0.95, top + 0.82), (0.84, 6.9)], [WOOD, WHITE, TILE, TILE])
    line = offset(path, AXIS)
    for i in range(len(line) - 1):
        (x0, y0), (x1, y1) = line[i], line[i + 1]
        l = math.hypot(x1 - x0, y1 - y0)
        a = 0.5 if i == 0 else 0.0
        b = l - (0.5 if i == len(line) - 2 else 0.0)
        n = max(1, round((b - a) / (3.7 if fine else 11.0)))
        for k in range(1 if i else 0, n + 1):
            u = (a + (b - a) * k / n) / l
            x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u
            if fine:
                Q.small_column(s, x, y, FLOOR - 0.02, D, HC, WHITE, WHITE)
                if 0 < k < n and k % 2 and i % 2 == 0 or 0 < k < n and k % 3 == 1:   # bronze tablets with laws and treaties on the wall
                    nx, ny = (y0 - y1) / l, (x1 - x0) / l
                    px, py = x - nx * (AXIS - 0.93), y - ny * (AXIS - 0.93)
                    hx, hy = (0.45, 0.05) if ny else (0.05, 0.45)
                    s.box(px - hx, px + hx, py - hy, py + hy, 1.7, 3.0, GILT)
            else:
                s.box(x - 0.36, x + 0.36, y - 0.36, y + 0.36, FLOOR - 0.1, top, WHITE, faces='xXyY')


def shell(s, fine=True):
    """Walls, ground, halls."""
    for p in (FRONT_R, FRONT_L):
        rampart(s, p, 20.0, 7.0)
        hall(s, p, fine)
    rampart(s, BACK, 5.0, 7.0)
    hall(s, BACK, fine)
    rampart(s, [(XL, YS + 0.02), (XL, YK - 0.02)], 4.0, 5.0)              # beside the temple of Jupiter Tonans: a wall alone
    k = PANDANA[0] - 0.1
    rampart(s, [(XR - 0.02, YK), (XB, YK), (XB, YS), (FX + k, YS)], 24.0, 4.2)
    rampart(s, [(FX - k, YS), (XR - 0.02, YS)], 14.0, 4.2)
    s.box(XL + 0.4, XR - 0.4, PLAZA, YF - 0.5, -3.0, UP, PAVE, faces='xXyYZ')                     # the forecourt
    a, b, c, e = XR - 0.05, XB - 0.5, YK + 0.5, YS - 0.5                    # the bay, round the ground of Fides
    x0, x1, y0, y1 = FX - FHX + 0.15, FX + FHX - 0.15, FY - FHY + 0.15, FY + FHY - 0.15
    for q in ((a, x0, c, e), (x1, b, c, e), (x0, x1, c, y0), (x0, x1, y1, e)):
        s.box(*q, -3.0, UP, PAVE, faces='xXyYZ')


def buttresses(s):
    """Pillars against the high walls, on the ground outside and above it."""
    n = 9
    for e, a, b in ((-1, XL + 1.0, -LX - 1.6), (1, LX + 1.6, XR - 1.0)):
        for i in range(n):
            x = a + (b - a) * i / (n - 1)
            s.box(x - 0.75, x + 0.75, YF + 0.4, YF + 1.15, -20.0, -0.66, TUFA)
            s.box(x - 0.5, x + 0.5, YF - 0.1, YF + 0.22, -0.08, 6.99, TUFA)
    for y in (13.5, 8.0, 2.5, -3.0):
        for x, o in ((XL, -1), (XR, 1)):
            a, b = sorted((x + o * 0.4, x + o * 1.15))
            s.box(a, b, y - 0.75, y + 0.75, -20.0, -0.66, TUFA)
            a, b = sorted((x - o * 0.1, x + o * 0.22))
            s.box(a, b, y - 0.5, y + 0.5, -0.08, 6.99, TUFA)
    for i in range(7):
        y = YK + 2 + (YS - YK - 4) * i / 6
        s.box(XB + 0.4, XB + 1.15, y - 0.75, y + 0.75, -24.0, -0.66, TUFA)


def gate(s, fine=True):
    """The way in from the Clivus Capitolinus: the arch of Scipio Africanus with seven gilded figures and two horses."""
    s.box(-GATE - 0.2, GATE + 0.2, GY0 + 0.3, GY1 + 0.45, -20.0, 0.02, TUFA)
    wall(s, -GATE, GATE, -0.4, 9.0, [(-OPEN, OPEN, 5.0, True)], GY0, GY1, WHITE)
    s.box(-OPEN - 0.1, OPEN + 0.1, GY0 - 0.02, GY1 + 0.47, -0.4, UP + 0.03, PAVE)
    s.box(-GATE - 0.35, GATE + 0.35, GY0 - 0.35, GY1 + 0.35, 8.95, 9.5, WHITE)
    s.box(-GATE + 0.25, GATE - 0.25, GY0 + 0.25, GY1 - 0.25, 9.45, 11.4, WHITE)
    s.box(-GATE + 0.05, GATE - 0.05, GY0 + 0.05, GY1 - 0.05, 11.35, 11.7, WHITE)
    # the landing and the steps up to the gate
    s.box(-LX, LX, GY1 + 0.3, LY, -21.0, -DROP + 0.06, TUFA, mats={'Z': PAVE})
    Q.flight(s, 0, GY1 + 0.47, 0, 4.4, -DROP + 0.05, UP + 0.02, PAVE, low=-DROP - 0.5)
    s.box(-LX + 0.02, LX - 0.02, LY - 0.55, LY - 0.03, -DROP - 0.4, -DROP + 0.95, TUFA)          # parapet
    s.box(LX - 0.55, LX - 0.04, GY1 + 0.6, LY - 0.5, -DROP - 0.4, -DROP + 0.94, TUFA)
    s.box(-LX + 0.04, -LX + 0.55, WAY + 2.6, LY - 0.5, -DROP - 0.4, -DROP + 0.94, TUFA)
    if not fine:
        return
    for a, b, c, e in ((-LX - 0.08, LX + 0.08, LY - 0.65, LY + 0.07), (LX - 0.65, LX + 0.07, GY1 + 0.7, LY - 0.6), (-LX - 0.07, -LX + 0.65, WAY + 2.5, LY - 0.6)):
        s.box(a, b, c, e, -DROP + 0.92, -DROP + 1.07, WHITE)
    for y, deg in ((GY1, 0), (GY0, 180)):
        t = Turned(s, 0, y, deg)
        for e in (-1, 1):
            for x in (3.05, 5.9):
                cella.box(t, e * x - 0.42, e * x + 0.42, -0.2, 0.42, -0.3, 0.8, WHITE)
                cella.drum(t, e * x, 0.04, 0.3, 0.26, 0.78, 8.3, WHITE, 10)
                cella.drum(t, e * x, 0.04, 0.27, 0.42, 8.25, 8.8, WHITE, 8)
                cella.box(t, e * x - 0.4, e * x + 0.4, -0.2, 0.4, 8.75, 8.97, WHITE)
            q = Turned(t, e * 4.47, 0, 0)
            R.field(q, -0.7, 0.7, 2.4, 5.4, TUFA)
            R.trophy(q, 0, 2.5, 2.6, WHITE, WHITE)
    kinds = ('soldier', 'toga', 'dress', 'hero', 'dress', 'toga', 'soldier')
    ym = (GY0 + GY1) / 2
    for i, k in enumerate(kinds):
        R.person(s, -3.75 + 1.25 * i, 11.68, 2.45 if k == 'hero' else 2.2, GILT, k, turn=1 if i < 3.5 else -1, y=ym + 1.4)
    for e in (-1, 1):
        S.horse(s, e * 5.15, ym + 0.9, 0, GILT, k=1.25, z=11.69)
        for r0, r1, z0, z1 in ((0.45, 0.28, 0, 0.35), (0.28, 0.28, 0.33, 0.75), (0.35, 1.15, 0.73, 1.15)):  # marble basins
            cella.drum(s, e * 6.1, 24.3, r0, r1, -DROP + 0.04 + z0, -DROP + 0.04 + z1, WHITE, 16)


def pandana(s, fine=True):
    """The Porta Pandana, the small gate by the corner that was never shut."""
    hw, o, sp = PANDANA
    s.box(FX - hw - 0.1, FX + hw + 0.1, YS - 1.7, YS + 0.62, -14.0, 0.01, TUFA)
    wall(s, FX - hw, FX + hw, -0.3, 5.7, [(FX - o, FX + o, sp, True)], YS - 1.5, YS + 0.4, TUFA)
    s.box(FX - o - 0.1, FX + o + 0.1, YS - 1.72, YS + 0.64, -0.3, UP + 0.02, PAVE)
    s.box(FX - hw - 0.2, FX + hw + 0.2, YS - 1.7, YS + 0.6, 5.65, 6.0, WHITE)


def trophy(s, x, y, deg):
    """A trophy of Marius: captured arms on a high base, in gilded bronze."""
    t = Turned(s, x, y, deg)
    W.base(t2(t), 0, 0, 1.0, 1.0, 2.0, WHITE)
    R.trophy(t, 0, 1.98, 3.6, GILT, GILT)
    for e in (-1, 1):
        R.shield(t, e * 0.62, 2.55, 0.7, 1.15, GILT, WHITE, y=0.35, tilt=e * 0.35)


class t2:
    """A Turned with the box of a Sink, for lm_precinct_common.base."""

    def __init__(self, t):
        self.t = t

    def box(self, *a, **k):
        cella.box(self.t, *a)


def furniture(s):
    # the great altar on the axis of the temple, on three steps
    for i in range(3):
        d = 0.45 * (2 - i)
        s.box(-5.6 - d, 5.6 + d, -5.7 - d, 2.9 + d, -0.2, UP + 0.27 * (i + 1), PAVE)
    H.altar(s, 0, -1.9, 7.0, 3.0, 2.0, WHITE, step=WHITE, z=UP + 0.8)
    # Jupiter on a high column, turned to the east and the Forum
    W.base(s, -21.5, -4.0, 1.5, 1.5, 2.6, WHITE)
    H._column(s, -21.5, -4.0, 2.58, 1.6, 12.6, WHITE, WHITE, 12)
    t = Turned(s, -21.5, -4.0, 55)
    R.person(t, 0, 15.15, 3.6, GILT, 'genius')
    # the colossus of Jupiter that Carvilius made of Samnite arms, and the two of Hercules
    W.base(s, 23.0, -4.5, 2.1, 2.1, 3.2, WHITE)
    R.person(s, 23.0, 3.18, 9.0, GILT, 'toga', y=-4.5)
    C_ = Turned(s, 23.0, -4.5, 0)
    cella.drum(C_, 1.95, 0.5, 0.09, 0.09, 3.1, 13.4, GILT, 6)                                    # his sceptre
    W.base(s, 36.5, -6.0, 1.4, 1.4, 2.2, WHITE)
    R.person(s, 36.5, 2.18, 5.2, GILT, 'hero', y=-6.0)
    # the kings and Brutus before the hall on the left, men of the Republic on the right
    for e, kinds in ((-1, ('hero', 'toga', 'toga', 'soldier', 'toga', 'toga', 'toga', 'hero')), (1, ('toga', 'soldier', 'toga', 'toga', 'soldier', 'toga', 'toga', 'soldier'))):
        for i, k in enumerate(kinds):
            x = e * (11.5 + 3.1 * i)
            t = Turned(s, x, 8.2, 180)
            W.base(t2(t), 0, 0, 0.62, 0.62, 1.5, WHITE)
            R.person(t, 0, 1.48, 2.2, GILT if e < 0 else WHITE, k, turn=e)
    # the altar of the Julian house, with Numa beside it
    H.altar(s, 46.0, 1.0, 1.9, 1.2, 1.35, WHITE, step=WHITE, z=UP)
    W.base(s, 42.6, 1.0, 0.6, 0.6, 1.4, WHITE)
    R.person(s, 42.6, 1.38, 2.1, WHITE, 'dress', y=1.0)
    for x, d in ((-16.5, 0), (16.5, 0)):
        trophy(s, x, -19.6, d)
    for i in range(6):                                       # statues along the halls behind
        y = -56.5 - 6.6 * i
        for x, d in ((XL + 8.2, -90), (XR - 8.2, 90)):
            t = Turned(s, x, y, d)
            W.base(t2(t), 0, 0, 0.55, 0.55, 1.3, WHITE)
            R.person(t, 0, 1.28, 2.0, WHITE, ('toga', 'soldier', 'dress')[(i + (d > 0)) % 3], turn=1 if i % 2 else -1)


def shrines(s, fine=True):
    # Jupiter the Guardian, built by Domitian: to the right of the great temple as one looks at it
    H.prostyle(Turned(s, -46.0, -2.4, -90), 4.9, -7.2, 7.0, 1.5, 4, 0.8, 7.2, deep=1, base=WHITE, wall=WHITE, ceiling=WOOD, fine=fine)
    # Jupiter Feretrius: the oldest temple of Rome, not 15 feet long, as Augustus restored it
    H.prostyle(Turned(s, -38.5, -74.0, -90), 2.7, -3.4, 3.2, 0.9, 4, 0.5, 4.2, deep=1, base=TUFA, wall=TUFA, ceiling=WOOD, image=None, fine=fine)
    # Mars the Avenger: a round temple for the standards won back from the Parthians
    x, y = 38.5, -74.0
    if not fine:
        cella.drum(s, x, y, 4.2, 4.2, -0.2, 6.6, WHITE, 8)
        cella.drum(s, x, y, 5.0, 0.4, 6.5, 9.8, TILE, 8)
        return
    Q.tholos(s, x, y, UP, 4.3, 5.8, 10, 0.62, WHITE, WHITE, TILE)
    W.base(s, x, y, 0.8, 0.8, 1.2, WHITE, z=0.5)
    t = Turned(s, x, y, 90)
    R.person(t, 0, 1.68, 2.5, GILT, 'soldier')
    for e in (-1, 1):
        cella.drum(t, e * 1.7, 0.2, 0.05, 0.04, 0.5, 3.9, GILT, 6)
        for z in (2.6, 3.0, 3.4):
            cella.drum(t, e * 1.7, 0.2, 0.2, 0.2, z, z + 0.12, GILT, 8)
        R.eagle(Turned(t, e * 1.7, 0.1, 0), 0, 3.85, 0.9, GILT)


def build_L0():
    s = Sink()
    shell(s)
    buttresses(s)
    gate(s)
    pandana(s)
    furniture(s)
    shrines(s)
    return s


def build_L1():
    s = Sink()
    shell(s, False)
    gate(s, False)
    pandana(s, False)
    shrines(s, False)
    s.box(-3.6, 3.6, -3.5, -0.3, 0.0, 2.9, WHITE)
    s.box(-22.3, -20.7, -4.8, -3.2, 0.0, 15.2, WHITE)
    cella.drum(s, -21.5, -4.0, 0.5, 0.3, 15.1, 18.7, GILT, 6)
    s.box(20.9, 25.1, -6.6, -2.4, 0.0, 3.2, WHITE)
    cella.drum(s, 23.0, -4.5, 1.4, 1.0, 3.1, 10.4, GILT, 6)
    cella.drum(s, 23.0, -4.5, 0.55, 0.5, 10.3, 12.1, GILT, 6)
    for i in range(7):                                       # the figures on the arch
        cella.drum(s, -3.75 + 1.25 * i, (GY0 + GY1) / 2 + 1.4, 0.32, 0.18, 11.6, 13.85, GILT, 5)
    for e in (-1, 1):
        s.box(e * 5.15 - 0.3, e * 5.15 + 0.3, 13.9, 16.0, 12.7, 13.6, GILT)
        s.box(e * 5.15 - 0.2, e * 5.15 + 0.2, 14.2, 15.7, 11.6, 12.75, GILT)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
