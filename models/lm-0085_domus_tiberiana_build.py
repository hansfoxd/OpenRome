"""lm-0085 Domus Tiberiana: the first imperial palace on the north-west Palatine, on a platform of arcaded brick substructures about
150 by 120 m above the Velabrum and the west end of the Forum, as Domitian and Hadrian left it: a great peristyle with room blocks
round it, a long east cryptoporticus, a pool, and a tall vestibule at the front.

    blender --background --factory-startup --python models/lm-0085_domus_tiberiana_build.py

Builds lm-0085_domus_tiberiana_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the platform at its floor level (Z = 0), foundations to -22. +Y is the front, facing the Forum and the Temple
of Castor (heading 28, north-north-east on the plan); +X is to the right of the front.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, column, wall

NAME = 'lm-0085_domus_tiberiana'
HX, HY = 75.0, 60.0                 # platform 150 by 120 m
FOUND = -22.0
NB = (36.0, 56.0, 15.0)             # north block: Y from, Y to, wall height
SB = (-56.0, -36.0, 16.0)           # south block
WX = (58.0, 72.0)                   # side wings, |x| from to
WH_W, WH_E = 12.0, 8.0              # west wing, east cryptoporticus block
VEST = (14.0, 22.0)                 # vestibule half width, wall height
GATE = (3.4, 7.6)                   # the passages on the axis: half width, clear height


def arcade_face(s, length, y0, y1, axis, n, tiers):
    """A blind arcade of `n` bays on a face: wall prisms from -length/2 to length/2, y0..y1 thick, one per tier (zb, zt)."""
    w = 4.6
    p = (length - n * w) / (n + 1)
    for (zb, zt) in tiers:
        nots = []
        for i in range(n):
            xa = -length / 2 + p + i * (w + p)
            nots.append((xa, xa + w, zb + (zt - zb) * 0.62, True))
        wall(s, -length / 2, length / 2, zb, zt, nots, y0, y1, 'brick', axis=axis)


def build_L0():
    s = Sink()
    s.gbox(-HX, HX, -HY, HY, FOUND, 0.0, 'tufa', top='travertine')
    s.gbox(-HX - 0.4, HX + 0.4, -HY - 0.4, HY + 0.4, -1.4, -0.0, 'travertine')
    arcade_face(s, 2 * HX, HY - 0.3, HY + 2.4, 'x', 18, [(-18.5, -9.6), (-9.7, -0.6)])
    arcade_face(s, 2 * HY, -HX - 2.4, -HX + 0.3, 'y', 14, [(-18.5, -9.6), (-9.7, -0.6)])
    # room blocks round the peristyle (walls brick, flat tile roofs on a low pitch)
    def block(x0, x1, y0, y1, h, axis, gate=False):
        if gate:   # a passage through the middle of the block, on the axis, closed above by a lintel under the cornice
            s.gbox(x0, -GATE[0], y0, y1, -0.1, h, 'brick')
            s.gbox(GATE[0], x1, y0, y1, -0.1, h, 'brick')
            s.gbox(-GATE[0] - 0.1, GATE[0] + 0.1, y0, y1, GATE[1], h, 'brick')
            s.gbox(-GATE[0] - 0.5, GATE[0] + 0.5, y0 - 0.15, y1 + 0.15, GATE[1] - 0.5, GATE[1] + 0.3, 'travertine')
        else:
            s.gbox(x0, x1, y0, y1, -0.1, h, 'brick')
        s.gbox(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, h - 0.9, h, 'travertine')
        if axis == 'x':
            s.prism([(y0 - 0.5, h - 0.05), (y1 + 0.5, h - 0.05), ((y0 + y1) / 2, h - 0.05 + (y1 - y0) * 0.14)], x0 - 0.2, x1 + 0.2,
                    ['tile'] * 3, 'brick', axis='x')
        else:
            s.prism([(x0 - 0.5, h - 0.05), (x1 + 0.5, h - 0.05), ((x0 + x1) / 2, h - 0.05 + (x1 - x0) * 0.14)], y0 - 0.2, y1 + 0.2,
                    ['tile'] * 3, 'brick', axis='y')
    block(-72.0, 72.0, NB[0], NB[1], NB[2], 'x', gate=True)      # front passage, through the vestibule into the court
    block(-72.0, 72.0, SB[0], SB[1], SB[2], 'x', gate=True)      # back gate, on level ground towards the Palatine
    block(-WX[1], -WX[0], SB[1] + 0.2, NB[0] - 0.2, WH_W, 'y')
    block(WX[0], WX[1], SB[1] + 0.2, NB[0] - 0.2, WH_E, 'y')
    # the tall vestibule at the front, in the middle of the north block
    vy1 = NB[1] + 1.8
    s.gbox(-VEST[0], -GATE[0], NB[0] + 3.0, vy1, -0.1, VEST[1], 'brick')
    s.gbox(GATE[0], VEST[0], NB[0] + 3.0, vy1, -0.1, VEST[1], 'brick')
    s.gbox(-GATE[0] - 0.1, GATE[0] + 0.1, NB[0] + 3.0, vy1, GATE[1], VEST[1], 'brick')
    s.gbox(-GATE[0] - 0.6, GATE[0] + 0.6, vy1 - 0.2, vy1 + 0.2, GATE[1] - 0.5, GATE[1] + 0.3, 'travertine')
    s.gbox(-VEST[0] - 0.3, VEST[0] + 0.3, NB[0] + 2.7, NB[1] + 2.1, VEST[1] - 1.0, VEST[1], 'travertine')
    s.prism([(-VEST[0] - 0.6, VEST[1] - 0.05), (VEST[0] + 0.6, VEST[1] - 0.05), (0.0, VEST[1] - 0.05 + 5.0)], NB[0] + 2.7, NB[1] + 2.1,
            ['tile'] * 3, 'brick', axis='y')
    for x in (-10.0, -5.8, 5.8, 10.0):
        column(s, x, NB[1] + 3.2, 0.0, 1.0, 9.0)
    # peristyle: columns round the court, a tile roof on the portico and a pool
    CXA, CYA, PITCH = 53.0, 33.0, 4.5
    nx = int(round(2 * CXA / PITCH))
    ny = int(round(2 * CYA / PITCH))
    for i in range(nx + 1):
        x = -CXA + i * 2 * CXA / nx
        for y in (-CYA, CYA):
            column(s, x, y, 0.0, 0.9, 6.8)
    for j in range(1, ny):
        y = -CYA + j * 2 * CYA / ny
        for x in (-CXA, CXA):
            column(s, x, y, 0.0, 0.9, 6.8)
    s.gbox(-CXA - 0.6, CXA + 0.6, CYA - 0.6, CYA + 0.6, 6.7, 7.8, 'travertine')
    s.gbox(-CXA - 0.6, CXA + 0.6, -CYA - 0.6, -CYA + 0.6, 6.7, 7.8, 'travertine')
    s.gbox(-CXA - 0.6, -CXA + 0.6, -CYA + 0.5, CYA - 0.5, 6.7, 7.8, 'travertine')
    s.gbox(CXA - 0.62, CXA + 0.62, -CYA + 0.5, CYA - 0.5, 6.7, 7.8, 'travertine')
    s.gbox(-CXA - 0.4, CXA + 0.4, CYA - 0.2, NB[0] + 0.1, 7.5, 8.4, 'tile')
    s.gbox(-CXA - 0.4, CXA + 0.4, SB[1] - 0.1, -CYA + 0.2, 7.5, 8.4, 'tile')
    s.gbox(-WX[0] - 0.1, -CXA + 0.4, -CYA + 0.45, CYA - 0.45, 7.5, 8.4, 'tile')
    s.gbox(CXA - 0.4, WX[0] + 0.1, -CYA + 0.45, CYA - 0.45, 7.5, 8.4, 'tile')
    for (x0, x1, y0, y1) in ((-9.5, 9.5, -14.0, 14.0),):
        s.gbox(x0, x1, y0, y1, 0.0, 0.7, 'travertine')
    s.gbox(-8.6, 8.6, -13.1, 13.1, 0.55, 0.62, 'water')
    s.cyl(40.0, -22.0, 4.0, 0.0, 0.5, 'travertine', sides=16, bottom=False)       # the oval fish basin (est), as a round basin
    s.cyl(40.0, -22.0, 3.3, 0.45, 0.52, 'water', sides=16, bottom=False)
    return s


def build_L1():
    s = Sink()
    s.gbox(-HX, HX, -HY, HY, FOUND, 0.0, 'tufa', top='travertine')
    s.gbox(-72.0, 72.0, NB[0], NB[1], -0.1, NB[2] + 1.0, 'brick')
    s.gbox(-72.0, 72.0, SB[0], SB[1], -0.1, SB[2] + 1.0, 'brick')
    s.gbox(-WX[1], -WX[0], SB[1], NB[0], -0.1, WH_W + 0.7, 'brick')
    s.gbox(WX[0], WX[1], SB[1], NB[0], -0.1, WH_E + 0.7, 'brick')
    s.gbox(-VEST[0], VEST[0], NB[0] + 3.0, NB[1] + 1.8, -0.1, VEST[1] + 2.5, 'brick')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
