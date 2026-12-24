"""lm-0158 Meta Romuli: the great pyramid tomb between Hadrian's mausoleum and the Vatican, as in AD 210.

    blender --background --factory-startup --python models/lm-0158_meta_romuli_build.py

Builds lm-0158_meta_romuli_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the pyramid on its paving (Z = 0). +Y is the side with the door.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_court_common as Y
from lm_common import Sink, Turned

NAME = 'lm-0158_meta_romuli'
B, Z0, H = 12.5, 1.2, 41.0                                  # half the base, top of its foot, tip
R = 3.5                                                     # half the chamber
ZV, ZC = 7.4, 10.5                                          # spring and crown of its vault
DW, DH = 0.95, 2.7                                          # half width and height of the passage
COURSE = 1.95
WHITE, STONE, TUFA, BRICK, BRONZE = 'marble', 'travertine', 'tufa', 'brick', 'bronze_gilt'


def half(z):
    return B * (H - z) / (H - Z0)


def pyramid(s):
    """Courses of white stone, each set back a finger from the one below; the lowest two are cut by the door."""
    z = Z0
    k = 0
    while z < H - 0.01:
        t = min(z + COURSE, H)
        if H - t < 1.2:
            t = H
        a, b = half(z) - (0.05 if k else 0), half(t)
        for q in range(4):
            c, n = (1, 0, -1, 0)[q], (0, 1, 0, -1)[q]
            turn = lambda x, y, zz: (x * c - y * n, x * n + y * c, zz)
            look = turn(0, 1, 0.3)
            if q == 0 and z < Z0 + 2 * COURSE - 0.01 and z < DH + Z0:
                for e in (-1, 1):
                    s.poly([turn(e * a, a, z), turn(e * DW, a, z), turn(e * DW, b, t), turn(e * b, b, t)], look, WHITE)
            elif t == H:
                s.poly([turn(-a, a, z), turn(a, a, z), turn(0, 0, t)], look, WHITE)
            else:
                s.poly([turn(-a, a, z), turn(a, a, z), turn(b, b, t), turn(-b, b, t)], look, WHITE)
            if t < H:                                       # the ledge
                e = b - 0.05
                if q == 0 and t < Z0 + DH:                  # not across the door
                    for g in (-1, 1):
                        s.poly([turn(g * DW, b, t), turn(g * b, b, t), turn(g * e, e, t), turn(g * DW, e, t)], (0, 0, 1), WHITE)
                else:
                    s.poly([turn(-b, b, t), turn(b, b, t), turn(e, e, t), turn(-e, e, t)], (0, 0, 1), WHITE)
        z = t
        k += 1
    s.box(-B - 0.5, B + 0.5, -B - 0.5, B + 0.5, -1.5, Z0 - 0.35, STONE)
    s.box(-B - 0.2, B + 0.2, -B - 0.2, B + 0.2, Z0 - 0.4, Z0, STONE)
    s.box(-0.35, 0.35, -0.35, 0.35, H - 1.4, H + 0.5, BRONZE)


def inside(s):
    """The long passage and the vaulted chamber with four niches."""
    f = Z0 + 0.02
    y1 = B + 0.35
    ym = R + 0.9
    s.poly([(-DW, ym, f), (DW, ym, f), (DW, y1, f), (-DW, y1, f)], (0, 0, 1), STONE)
    s.poly([(-DW, ym, f + DH), (DW, ym, f + DH), (DW, y1, f + DH), (-DW, y1, f + DH)], (0, 0, -1), TUFA)
    for e in (-1, 1):
        s.poly([(e * DW, ym, f), (e * DW, y1, f), (e * DW, y1, f + DH), (e * DW, ym, f + DH)], (-e, 0, 0), TUFA)
    s.poly([(-R, -R, f), (R, -R, f), (R, R, f), (-R, R, f)], (0, 0, 1), STONE)
    w, h, d = 1.05, 3.0, 0.9                                # niches; the one towards the door is the end of the passage
    for q in range(4):
        c, n = (1, 0, -1, 0)[q], (0, 1, 0, -1)[q]
        t = lambda x, y, zz: (x * c - y * n, x * n + y * c, zz)
        look = t(0, -1, 0)
        s.poly([t(-R, R, f), t(-w, R, f), t(-w, R, f + h), t(w, R, f + h), t(w, R, f), t(R, R, f), t(R, R, ZV), t(-R, R, ZV)], look, STONE)
        for e in (-1, 1):
            s.poly([t(e * w, R, f), t(e * w, R + d, f), t(e * w, R + d, f + h), t(e * w, R, f + h)], t(-e, 0, 0), STONE)
        s.poly([t(-w, R, f), t(w, R, f), t(w, R + d, f), t(-w, R + d, f)], (0, 0, 1), STONE)
        s.poly([t(-w, R, f + h), t(w, R, f + h), t(w, R + d, f + h), t(-w, R + d, f + h)], (0, 0, -1), STONE)
        if q:
            s.poly([t(-w, R + d, f), t(w, R + d, f), t(w, R + d, f + h), t(-w, R + d, f + h)], look, TUFA)
            x, y, _ = t(0, R + 0.35, 0)
            u = Turned(s, x, y, {1: -90, 2: 0, 3: 90}[q] + (180 if q in (1, 3) else 0))
            cella.box(u, -0.42, 0.42, -0.3, 0.3, f - 0.02, f + 0.85, WHITE)
            cella.drum(u, 0, 0, 0.16, 0.32, f + 0.83, f + 1.3, WHITE, n=10)
            cella.drum(u, 0, 0, 0.32, 0.1, f + 1.28, f + 1.6, WHITE, n=10)
        else:
            s.poly([t(-w, R + d, f), t(-DW + 0.001, R + d, f), t(-DW + 0.001, R + d, f + DH), t(w, R + d, f + DH), t(w, R + d, f + h), t(-w, R + d, f + h)], look, TUFA)
        for i in range(4):                                  # the vault: a dome of four sides
            a, b = math.pi / 2 * i / 4, math.pi / 2 * (i + 1) / 4
            ra, rb, za, zb = R * math.cos(a), R * math.cos(b), ZV + (ZC - ZV) * math.sin(a), ZV + (ZC - ZV) * math.sin(b)
            m = (a + b) / 2
            look2 = t(0, -math.cos(m), -math.sin(m))
            s.poly([t(-ra, ra, za), t(ra, ra, za), t(rb, rb, zb), t(-rb, rb, zb)] if i < 3 else [t(-ra, ra, za), t(ra, ra, za), (0, 0, ZC)], look2, TUFA)
    s.box(-1.1, 1.1, -0.5, 0.5, f - 0.02, f + 1.15, WHITE)  # the chest in the middle
    s.prism([(-1.2, f + 1.13), (1.2, f + 1.13), (0, f + 1.65)], -0.6, 0.6, WHITE, WHITE, axis='y')
    cella.box(s, -R - 0.02, R + 0.02, -R - 0.02, R + 0.02, Z0, ZC, cella.ROOM)
    cella.box(s, -DW - 0.02, DW + 0.02, R, y1 - 1.0, Z0, f + DH, cella.ROOM)


def gate(s):
    """A plain door frame against the slope, with steps up to it."""
    y0, y1 = half(Z0 + DH + 1.3) - 0.3, B + 0.35
    for e in (-1, 1):
        s.box(*sorted((e * DW, e * (DW + 0.6))), y0, y1, Z0 - 0.02, Z0 + DH + 0.05, STONE)
    s.box(-DW - 0.6, DW + 0.6, y0, y1, Z0 + DH + 0.02, Z0 + DH + 0.95, STONE)
    s.box(-DW - 0.85, DW + 0.85, y0, y1 + 0.25, Z0 + DH + 0.93, Z0 + DH + 1.3, STONE)
    Y.flight(s, 0, B + 0.45, 0, 1.9, 0.0, Z0, STONE)


def ground(s):
    """The paved square with its boundary posts and two altars."""
    q = 19.0
    s.box(-q, q, -q, q, -1.5, 0.0, STONE)
    for i in range(9):
        for x, y in ((-q + 0.5 + i * (2 * q - 1) / 8, q - 0.5), (-q + 0.5 + i * (2 * q - 1) / 8, -q + 0.5), (q - 0.5, -q + 0.5 + i * (2 * q - 1) / 8), (-q + 0.5, -q + 0.5 + i * (2 * q - 1) / 8)):
            if i == 4 and y == q - 0.5:
                continue
            cella.drum(s, x, y, 0.28, 0.24, -0.05, 1.0, STONE, n=6)
    for e in (-1, 1):
        s.box(e * 5.0 - 0.55, e * 5.0 + 0.55, 15.2, 16.2, -0.05, 1.3, WHITE)
        s.box(e * 5.0 - 0.7, e * 5.0 + 0.7, 15.05, 16.35, 1.28, 1.5, WHITE)


def build_L0():
    s = Sink()
    pyramid(s)
    gate(s)
    inside(s)
    ground(s)
    return s


def build_L1():
    s = Sink()
    s.box(-B - 0.5, B + 0.5, -B - 0.5, B + 0.5, -1.5, Z0, STONE)
    for q in range(4):
        c, n = (1, 0, -1, 0)[q], (0, 1, 0, -1)[q]
        t = lambda x, y, zz: (x * c - y * n, x * n + y * c, zz)
        s.poly([t(-B, B, Z0), t(B, B, Z0), (0, 0, H)], t(0, 1, 0.3), WHITE)
    s.box(-19, 19, -19, 19, -1.5, 0.0, STONE, faces='xXyYZ')
    s.box(-DW, DW, B - 0.9, B + 0.3, Z0, Z0 + DH, 'tufa')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 6000, NAME + '_L1': 200})
