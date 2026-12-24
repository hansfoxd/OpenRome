"""lm-0215 Schola Praeconum: the hall of the heralds at the foot of the Palatine, facing the Circus Maximus.

    blender --background --factory-startup --python models/lm-0215_schola_praeconum_build.py

Builds lm-0215_schola_praeconum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the building on the paving (Z = 0). +Y is the front, to the street along the Circus.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
C.kit_common.PALETTE.setdefault('shadow', 0x2a2622)
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_insula_common as I
import lm_relief as R
from lm_common import Sink, wall

NAME = 'lm-0215_schola_praeconum'
HX, YB, YR, YF = 12.5, -9.0, -1.4, 9.0                      # back, front of the rooms, front on the street
T = 0.8
MID = 4.4                                                   # half width of the middle room
FLOOR2, TOP = 6.3, 10.6
KX, KY = HX - 3.1, 6.2                                      # the pillars of the court
BRICK, WHITE, RED, STONE, TILE, DARK = 'brick', 'stucco_white', 'painted_red', 'travertine', 'tile', 'shadow'
ROOMS = ((-HX + T, -MID - T, 1.75, 2.9), (-MID, MID, 3.0, 2.7), (MID + T, HX - T, 1.75, 2.9))       # x from, to, half opening, spring of the arch


def rooms(s):
    """Three vaulted rooms that open wide on the court, the middle one the largest."""
    s.box(-HX, HX, YB, YB + T, -1.2, FLOOR2, BRICK, mats={'Y': WHITE})
    wall(s, -HX, HX, -1.2, FLOOR2 - 0.01, [((a + b) / 2 - w, (a + b) / 2 + w, z, True) for a, b, w, z in ROOMS], YR - T, YR, BRICK)
    for e in (-1, 1):
        s.box(*sorted((e * (HX - T), e * (HX - 0.01))), YB + 0.05, YR - 0.05, -1.2, FLOOR2 - 0.02, BRICK, mats={('x' if e > 0 else 'X'): WHITE})
        s.box(*sorted((e * MID, e * (MID + T))), YB + 0.05, YR - 0.05, -1.2, FLOOR2 - 0.03, WHITE)
    for a, b, w, z in ROOMS:
        r, m, n = (b - a) / 2, (a + b) / 2, 8
        rise = min(0.62 * r, 2.2)
        zs = 5.95 - rise
        sec = [(a - 0.05, zs)] + [(m - r * math.cos(math.pi * i / n), zs + rise * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(b + 0.05, zs), (b + 0.05, FLOOR2 - 0.05), (a - 0.05, FLOOR2 - 0.05)]
        s.prism(sec, YB + T - 0.03, YR - T + 0.03, WHITE, WHITE, axis='y')
        cella.box(s, a, b, YB + T, YR - T, 0.05, zs, cella.ROOM)


def paintings(s):
    """Servants of the house between painted columns, a little over life size, on the back and side walls of the middle room."""
    for p, ex, ey, w, n in (((0, YB + T), (1, 0), (0, 1), MID, 5), ((-MID, (YB + YR) / 2), (0, -1), (1, 0), 2.9, 3), ((MID, (YB + YR) / 2), (0, 1), (-1, 0), 2.9, 3)):
        f = K.Xf(s, p=p, ex=ex, ey=ey)
        f.box(-w + 0.03, w - 0.03, -0.05, 0.035, 0.05, 0.95, RED, faces='xXYZ')
        f.box(-w + 0.03, w - 0.03, -0.05, 0.05, 3.3, 3.42, RED, faces='xXYZz')
        for i in range(n + 1):
            x = -w + 0.12 + (2 * w - 0.24) * i / n
            f.box(x - 0.06, x + 0.06, -0.05, 0.045, 0.94, 3.32, STONE, faces='xXYZ')
        for i in range(n):
            x = -w + 2 * w * (i + 0.5) / n
            R.person(f, x, 1.02, 1.9, (RED, TILE, BRICK)[i % 3], 'toga', 1 if i < n / 2 else -1, y=-0.02)


def court(s):
    ch = (YF - YR) / 2
    cy = (YF + YR) / 2
    s.box(-HX + 0.05, HX - 0.05, YB + 0.05, YF + 0.02, -1.15, 0.05, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * HX, e * (HX - 0.6))), YR - 0.05, YF - 0.01, -1.2, 5.0, BRICK, mats={('x' if e > 0 else 'X'): WHITE})
    wall(s, -HX + 0.02, HX - 0.02, -1.2, 4.98, [(-1.5, 1.5, 3.1, False)], YF - 0.6, YF, BRICK)
    # brick pillars with arches carry the walk on three sides
    n = 5
    b = 2 * KX / n
    wall(s, -KX - 0.35, KX + 0.35, -1.0, 4.15, [(-KX + b * i + 0.36, -KX + b * (i + 1) - 0.36, 2.35, True) for i in range(n)], KY - 0.7, KY, BRICK)
    for e in (-1, 1):
        g = K.Xf(s, p=(e * KX, 0), ex=(0, -e), ey=(e, 0))
        y0, y1 = YR, KY - 0.35
        k = 2
        c = (y1 - y0) / k
        notch = [sorted((-e * (y0 + c * i + 0.36), -e * (y0 + c * (i + 1) - 0.36))) for i in range(k)]
        wall(g, *sorted((-e * (y0 - 0.05), -e * (y1 + 0.02))), -1.0, 4.14, [(p, q, 2.35, True) for p, q in notch], -0.35, 0.35, BRICK)
        s.prism([(e * (KX - 0.6), 4.1), (e * (HX + 0.25), 4.9), (e * (HX + 0.25), 5.2), (e * (KX - 0.6), 4.4)], YR - 0.02, YF - 0.3, [STONE, STONE, TILE, STONE] if e > 0 else [STONE, STONE, TILE, STONE], STONE, axis='y')
    s.prism([(KY - 0.95, 4.12), (YF + 0.25, 4.95), (YF + 0.25, 5.25), (KY - 0.95, 4.42)], -HX - 0.25, HX + 0.25, [STONE, STONE, TILE, STONE], STONE, axis='x')
    for e in (-1, 1):                                       # benches along the walls
        s.box(*sorted((e * (HX - 0.6), e * (HX - 1.1))), YR + 1.0, YF - 1.4, 0.0, 0.5, STONE)
    s.box(-1.1, 1.1, cy - 1.6, cy - 0.5, 0.0, 1.0, STONE)   # the base for the heralds' staffs and standards
    s.box(-1.22, 1.22, cy - 1.72, cy - 0.38, 0.98, 1.14, STONE)


def upper(s, fine=True):
    """The floor above the rooms, from which the guests of the house watch the Circus."""
    s.box(-HX, HX, YB, YR - 0.02, FLOOR2 - 0.06, TOP, WHITE)
    s.box(-HX - 0.12, HX + 0.12, YR - 0.4, YR + 0.12, FLOOR2 - 0.12, FLOOR2 + 0.14, STONE)
    I.tiled(s, -HX, HX, YB, YR - 0.02, TOP - 0.03, 1.9, 0.5, tile=TILE, gable=WHITE, under=STONE)
    f = K.Xf(s, p=(0, YR - 0.02))
    n = 7
    for i in range(n):
        x = -HX + 2 * HX * (i + 0.5) / n
        f.box(x - 1.05, x + 1.05, -0.05, 0.04, FLOOR2 + 0.95, FLOOR2 + 3.3, DARK, faces='xXYZ')
        if fine:
            f.box(x - 1.15, x + 1.15, -0.05, 0.16, FLOOR2 + 0.8, FLOOR2 + 0.96, STONE, faces='xXYZz')
            f.box(x - 1.2, x + 1.2, -0.05, 0.12, FLOOR2 + 3.28, FLOOR2 + 3.55, STONE, faces='xXYZz')
    if fine:
        for i in range(n + 1):
            x = -HX + 0.3 + (2 * HX - 0.6) * i / n
            f.box(x - 0.25, x + 0.25, -0.05, 0.12, FLOOR2 + 0.13, TOP - 0.02, BRICK, faces='xXYZ')


def build_L0():
    s = Sink()
    rooms(s)
    paintings(s)
    court(s)
    upper(s)
    f = K.Xf(s, p=(0, YF))
    for e in (-1, 1):
        f.box(*sorted((e * 1.5, e * 1.95)), -0.1, 0.18, -0.8, 3.12, STONE)
    f.box(-2.15, 2.15, -0.1, 0.26, 3.1, 3.55, STONE)
    f.prism([(-2.3, 3.53), (2.3, 3.53), (0, 4.5)], -0.1, 0.32, [STONE] * 3, STONE, axis='y')
    f.box(-2.0, 2.0, -0.4, 0.6, -0.8, 0.03, STONE)
    I.windows(f, -HX + 0.8, -2.6, 3, 2.9, 0.8, 1.0, pane=DARK)
    I.windows(f, 2.6, HX - 0.8, 3, 2.9, 0.8, 1.0, pane=DARK)
    return s


def build_L1():
    s = Sink()
    s.box(-HX, HX, YB, YR, -1.2, FLOOR2, BRICK)
    upper(s, False)
    s.box(-HX, HX, YF - 0.6, YF, -1.2, 4.98, BRICK)
    for e in (-1, 1):
        s.box(*sorted((e * HX, e * (HX - 0.6))), YR - 0.05, YF - 0.01, -1.2, 5.0, BRICK)
    s.prism([(KY - 0.95, 4.12), (YF + 0.25, 4.95), (YF + 0.25, 5.25), (KY - 0.95, 4.42)], -HX - 0.25, HX + 0.25, [STONE, STONE, TILE, STONE], STONE, axis='x')
    s.box(-HX + 0.1, HX - 0.1, YR, YF - 0.1, -1.0, 0.05, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 6000, NAME + '_L1': 350})
