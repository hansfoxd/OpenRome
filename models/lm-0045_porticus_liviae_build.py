"""lm-0045 Porticus Liviae: Augustus's colonnaded garden square on the Oppian, dedicated 7 BC in Livia's name.

    blender --background --factory-startup --python models/lm-0045_porticus_liviae_build.py

Builds lm-0045_porticus_liviae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the platform on the pad level (Z = 0). +Y is the north entrance end, on the Clivus Suburanus (two
flights of steps); the rear backs on the Vicus Sabuci. The long axis runs along Y (120 m), the short along X (75 m).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, column, wall

NAME = 'lm-0045_porticus_liviae'
HX, HY = 37.5, 60.0                 # outer wall faces: 75 by 120 m (Stanford and Roman Gardens say 120 by 70-75; Wikipedia 95: see spec)
XC, YC = 24.0, 48.0                 # court edge: the porticoes are 13.5 deep at the sides, 12 at the ends
ROWS_X, ROWS_Y = (25.5, 31.5), (49.5, 55.5)
D, H, PITCH, WALL_H, WALL_T = 0.9, 8.0, 4.2, 11.5, 1.5    # double colonnade, columns 8 m (est)
FL = F.FLOOR
GATES = (-16.0, 16.0)               # the two flights of steps on the north end
GATE_W, STEPS, RISE, TREAD = 6.4, 8, 0.3, 0.4


def portico_ends(s, sy, gates):
    """The end porticoes along X, between the side porticoes, at +Y (sy=1, with the two gates) or -Y (sy=-1)."""
    x0, x1 = -XC - 1.0, XC + 1.0
    Y = lambda v: sy * v
    srt = lambda a, b: (min(a, b), max(a, b))
    ya, yb = srt(Y(YC), Y(HY))
    s.gbox(x0, x1, ya, yb, F.FOOT, 0.15, 'travertine', top='travertine')
    s.gbox(x0, x1, *srt(Y(YC + 0.6), Y(HY)), 0.0, FL, 'travertine', top='travertine')
    n = int(round(2 * XC / PITCH))
    p = (2 * XC - D * 1.6) / (n - 1)
    for r in ROWS_Y:
        for i in range(n):
            x = -XC + D * 0.8 + i * p
            if gates and any(abs(x - g) < GATE_W / 2 + 0.4 for g in gates):
                continue                      # the gate bays are left open for the steps
            column(s, x, Y(r), FL, D, H)
    z_ent = FL + H
    for r in ROWS_Y:
        s.gbox(x0, x1, *srt(Y(r) - 0.55, Y(r) + 0.55), z_ent - 0.05, z_ent + 1.3, 'marble')
    notch = [(g - GATE_W / 2, g + GATE_W / 2, 4.2, True) for g in (gates or ())]
    wlo, whi = srt(Y(HY) - sy * WALL_T, Y(HY))
    wall(s, x0, x1, FL - 0.1, WALL_H, notch, wlo, whi, 'brick', axis='x')
    z_in = z_ent + 1.25
    yi, yo = Y(ROWS_Y[0]) - sy * 0.9, Y(HY) - sy * WALL_T * 0.9
    s.prism([(yi, z_in), (yo, WALL_H - 0.8), (yo, WALL_H - 0.2), (yi, z_in + 0.5)], x0, x1,
            ['tile', 'tile', 'tile', 'tile'], 'tufa', axis='x')


def base_ring(s):
    """The retaining base under the outer wall, 8 m deep, split at the two gates."""
    t = 1.3
    s.gbox(-HX - t, HX + t, -HY - t, -HY, -8.0, 0.0, 'tufa')
    for sx in (-1, 1):
        a, b = sorted((sx * HX, sx * (HX + t)))
        s.gbox(a, b, -HY, HY, -8.0, 0.0, 'tufa')
    cuts = [-HX - t] + [v for g in GATES for v in (g - GATE_W / 2, g + GATE_W / 2)] + [HX + t]
    for i in range(0, len(cuts), 2):
        s.gbox(cuts[i], cuts[i + 1], HY, HY + t, -8.0, 0.0, 'tufa')


def steps(s):
    for g in GATES:
        for k in range(1, STEPS + 1):
            z = -STEPS * RISE + RISE * k
            s.gbox(g - GATE_W / 2, g + GATE_W / 2, HY + 1.0, HY + 1.3 + TREAD * (STEPS + 1 - k), -STEPS * RISE - 0.6, z, 'travertine')


def ara(s):
    """The Ara Concordiae in the middle (scholars' reading of the central rectangle): a walled precinct with two doors, an altar."""
    ax, ay, t, h = 15.0, 9.0, 0.9, 3.2
    for sy in (-1, 1):
        s.gbox(-ax, ax, sy * ay - t / 2, sy * ay + t / 2, 0.0, h, 'marble')
    for sx in (-1, 1):
        for sy in (-1, 1):
            a, b = sorted((sy * 2.6, sy * ay))
            s.gbox(sx * ax - t / 2, sx * ax + t / 2, a, b, 0.0, h, 'marble')
    s.gbox(-8.0, 8.0, -4.0, 4.0, 0.0, 0.6, 'marble')
    s.gbox(-5.0, 5.0, -2.0, 2.0, 0.5, 2.4, 'marble')


def corner_fountains(s):
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * 20.0, sy * 44.0
            s.gbox(cx - 2.5, cx + 2.5, cy - 2.5, cy + 2.5, 0.0, 0.6, 'travertine')      # the basin kerb, brim full
            s.gbox(cx - 2.1, cx + 2.1, cy - 2.1, cy + 2.1, 0.5, 0.66, 'water')
            s.gbox(cx - 1.4, cx + 1.4, cy - 1.4, cy + 1.4, 0.5, 2.6, 'marble')


def pergola(s):
    """The walk of the one great vine: timber posts and rails along the middle of the court, from the gates' line to the Ara."""
    for sy in (-1, 1):
        for j in range(0, 5):
            y = sy * (12.5 + j * 6.0)
            for sx in (-1, 1):
                s.gbox(sx * 2.7 - 0.2, sx * 2.7 + 0.2, y - 0.2, y + 0.2, 0.0, 3.4, 'tufa')
            s.gbox(-3.0, 3.0, y - 0.2, y + 0.2, 3.3, 3.7, 'tufa')
        a, b = sorted((sy * 12.5, sy * 38.5))
        for sx in (-1, 1):
            s.gbox(sx * 2.7 - 0.15, sx * 2.7 + 0.15, a, b, 3.5, 3.8, 'tufa')


def exedrae(s):
    """Behind the back walls: a semicircular exedra and a rectangular tetrastyle niche on the west, a larger exedra on the east."""
    F.exedra(s, -HX - 0.1, -22.0, 8.5, -1, 9.0)
    F.exedra(s, HX + 0.1, 4.0, 11.5, 1, 10.0)
    xa, xb, ya, yb = -HX - 9.0, -HX, 14.0, 26.0
    s.gbox(xa - 1.0, xa, ya, yb, F.FOOT, 8.5, 'brick')
    for y0, y1 in ((ya - 1.0, ya), (yb, yb + 1.0)):
        s.gbox(xa - 1.0, xb, y0, y1, F.FOOT, 8.5, 'brick')
    s.gbox(xa - 1.0, xb, ya - 1.0, yb + 1.0, 8.5, 9.1, 'tile')
    s.gbox(xa, xb, ya, yb, F.FOOT, FL, 'travertine', top='travertine')
    for y in (ya + 1.5, ya + 4.5, yb - 4.5, yb - 1.5):
        column(s, xb + 0.3 - 1.5, y, FL, D, 7.5)


def side(s, sx):
    notes = {-1: [(-22.0 - 6.9, -22.0 + 6.9, 5.4, True), (13.0, 27.0, 6.8, False)], 1: [(4.0 - 9.6, 4.0 + 9.6, 5.4, True)]}
    F.portico(s, XC, HX, -HY, HY, sx, ROWS_X, PITCH, D, H, WALL_H, WALL_T, 'brick', notches=notes[sx])


def build_L0():
    s = Sink()
    base_ring(s)
    steps(s)
    for sx in (-1, 1):
        side(s, sx)
    portico_ends(s, 1, GATES)
    portico_ends(s, -1, None)
    ara(s)
    corner_fountains(s)
    pergola(s)
    exedrae(s)
    return s


def build_L1():
    s = Sink()
    base_ring(s)
    for sx in (-1, 1):
        a, b = sorted((sx * XC, sx * HX))
        s.gbox(a, b, -HY, HY, FL, WALL_H - 0.8, 'marble')
    for sy in (-1, 1):
        a, b = sorted((sy * YC, sy * HY))
        s.gbox(-XC - 1.0, XC + 1.0, a, b, FL, WALL_H - 0.8, 'marble')
    s.gbox(-15.0, 15.0, -9.0, 9.0, 0.0, 3.2, 'marble')
    F.exedra(s, -HX - 0.1, -22.0, 8.5, -1, 9.0)
    F.exedra(s, HX + 0.1, 4.0, 11.5, 1, 10.0)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
