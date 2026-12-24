"""lm-0113 Domus Severiana: Septimius Severus's extension of the palace on the south-east corner of the Palatine, a platform of
arcaded brick substructures about 110 by 64 m level with Domitian's palace, with a bath hall, a long hall block and a front
colonnade, standing over the Septizodium and the Via Appia.

    blender --background --factory-startup --python models/lm-0113_domus_severiana_build.py

Builds lm-0113_domus_severiana_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the platform at its floor level (Z = 0), foundations to -20. +Y is the front, facing the Septizodium and the
Via Appia (heading 155 on the plan); +X is to the right of the front.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, column, wall

NAME = 'lm-0113_domus_severiana'
HX, HY = 55.0, 32.0                 # platform 110 by 64 m (est)
FOUND = -20.0
TIERS = [(-19.5, -13.0), (-12.9, -6.6), (-6.5, -0.6)]   # three tiers of blind arcade on the front, two on the sides


def arcade_face(s, length, y0, y1, axis, n, tiers):
    """A blind arcade of `n` bays on a face, one row of wall prisms per tier (zb, zt)."""
    w = 4.2
    p = (length - n * w) / (n + 1)
    for (zb, zt) in tiers:
        nots = []
        for i in range(n):
            xa = -length / 2 + p + i * (w + p)
            nots.append((xa, xa + w, zb + (zt - zb) * 0.62, True))
        wall(s, -length / 2, length / 2, zb, zt, nots, y0, y1, 'brick', axis=axis)


def block(s, x0, x1, y0, y1, h, axis='x'):
    s.gbox(x0, x1, y0, y1, -0.1, h, 'brick')
    s.gbox(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, h - 0.9, h, 'travertine')
    if axis == 'x':
        s.prism([(y0 - 0.5, h - 0.05), (y1 + 0.5, h - 0.05), ((y0 + y1) / 2, h - 0.05 + (y1 - y0) * 0.14)], x0 - 0.3, x1 + 0.3,
                ['tile'] * 3, 'brick', axis='x')
    else:
        s.prism([(x0 - 0.5, h - 0.05), (x1 + 0.5, h - 0.05), ((x0 + x1) / 2, h - 0.05 + (x1 - x0) * 0.14)], y0 - 0.3, y1 + 0.3,
                ['tile'] * 3, 'brick', axis='y')


def build_L0():
    s = Sink()
    s.gbox(-HX, HX, -HY, HY, FOUND, 0.0, 'tufa', top='travertine')
    s.gbox(-HX - 0.4, HX + 0.4, -HY - 0.4, HY + 0.4, -1.4, -0.0, 'travertine')
    arcade_face(s, 2 * HX, HY - 0.3, HY + 2.2, 'x', 20, TIERS)
    arcade_face(s, 2 * HY, -HX - 2.2, -HX + 0.3, 'y', 11, TIERS[1:])
    arcade_face(s, 2 * HY, HX - 0.3, HX + 2.2, 'y', 11, TIERS[1:])
    # long hall block along the back, a great bath hall in the middle, side halls
    block(s, -52.0, 52.0, -30.0, -12.0, 16.0)
    block(s, -26.0, 26.0, -8.0, 12.0, 20.0)
    block(s, -52.0, -32.0, -8.0, 12.0, 12.0)
    block(s, 32.0, 52.0, -8.0, 12.0, 12.0)
    # front colonnade on the terrace edge, entablature and a tile roof behind
    nx = int(round(2 * 50.0 / 4.5))
    for i in range(nx + 1):
        column(s, -50.0 + i * 100.0 / nx, 24.0, 0.0, 0.9, 6.8)
    s.gbox(-50.6, 50.6, 23.4, 24.6, 6.7, 7.8, 'travertine')
    s.gbox(-50.4, 50.4, 14.0, 23.6, 7.5, 8.4, 'tile')
    # pool in the front court
    s.gbox(-14.0, 14.0, 15.0, 22.0, 0.0, 0.5, 'travertine')
    s.gbox(-13.2, 13.2, 15.8, 21.2, 0.4, 0.47, 'water')
    return s


def build_L1():
    s = Sink()
    s.gbox(-HX, HX, -HY, HY, FOUND, 0.0, 'tufa', top='travertine')
    s.gbox(-52.0, 52.0, -30.0, -12.0, -0.1, 17.0, 'brick')
    s.gbox(-26.0, 26.0, -8.0, 12.0, -0.1, 21.0, 'brick')
    s.gbox(-52.0, 52.0, 14.0, 25.0, -0.1, 8.4, 'brick')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
