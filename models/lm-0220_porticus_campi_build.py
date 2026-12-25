"""lm-0220 Porticus et aedicula campi: a colonnade along the drill ground of the Guard, with a shrine in the middle of it.

    blender --background --factory-startup --python models/lm-0220_porticus_campi_build.py

Builds lm-0220_porticus_campi_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the row on the ground (Z = 0). +Y is the front, towards the field; +X is to the right of the front.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_cella as cella
import lm_court_common as Q
from lm_common import Sink, run, here_of

NAME = 'lm-0220_porticus_campi'
TUFA, STONE, PLASTER, TILE, WOOD, MARBLE = 'tufa', 'travertine', 'stucco_white', 'tile', 'timber', 'marble'
HALF, FOOT = 46.0, -1.0                                # half the length of the row; walls reach this far under the ground
YB, YF, AXIS = -3.4, 2.9, 2.3                          # back of the wall, edge of the floor, line of the columns
FLOOR, D, HC, PITCH, WALL = 0.3, 0.6, 4.0, 3.5, 0.5    # floor of the walk; columns; thickness of the back wall
SX, SF, TOP = 3.3, 3.4, 1.2                            # the shrine: half its width, front and top of its base
CELLA, HS = 0.5, 4.3                                   # front of its side walls; height of its columns


def walk(s, x0, x1, end, far):
    """One wing from x0 to x1, with a closed wall at `end` (its outer side)."""
    beam = FLOOR + HC
    s.box(x0, x1, YB, YF, FOOT, FLOOR, STONE, faces='xXyYZ')
    s.box(x0, x1, YB, YB + WALL, FLOOR - 0.05, 6.0, PLASTER, faces='xXyY')
    a, b = sorted((end, end - WALL * (1 if end > 0 else -1)))
    s.prism([(YB + 0.02, FLOOR - 0.05), (YF - 0.2, FLOOR - 0.05), (YF - 0.2, 4.75), (YB + 0.02, 5.95)], a + 0.02, b - 0.02, PLASTER, PLASTER, axis='x')
    s.box(x0, x1, AXIS - 0.3, AXIS + 0.3, beam - 0.02, beam + 0.42, STONE)
    s.prism([(YB - 0.35, 6.0), (YF + 0.35, 4.62), (YF + 0.35, 4.84), (YB - 0.35, 6.22)], x0 - (0.3 if x0 < 0 and end < 0 else 0), x1 + (0.3 if end > 0 else 0), [WOOD, STONE, TILE, STONE], STONE, axis='x')
    n = round((x1 - x0 - 1.6) / PITCH)
    for i in range(n + 1):
        x = x0 + 0.8 + (x1 - x0 - 1.6) * i / n
        if far:
            s.box(x - 0.25, x + 0.25, AXIS - 0.25, AXIS + 0.25, FLOOR, beam, TUFA, faces='xXyY')
        else:
            Q.small_column(s, x, AXIS, FLOOR, D, HC, TUFA, STONE)
    if not far:                                         # a bench along the wall
        s.box(x0 + 0.7, x1 - 0.7, YB + WALL - 0.05, YB + WALL + 0.45, FLOOR - 0.05, FLOOR + 0.45, STONE, faces='xXYZ')


def shrine(s, far):
    s.box(-SX, SX, YB - 0.15, SF, FOOT, TOP, STONE, faces='xXyYZ')
    for k in range(3):                                  # three steps up, each as deep as a foot
        s.box(-1.7 - 0.004 * k, 1.7 + 0.004 * k, SF - 0.05, SF + 0.36 * (k + 1), FOOT, TOP - 0.3 * (k + 1), STONE, faces='xXYZ')
    head = TOP + HS
    s.box(-SX + 0.2, SX - 0.2, YB, YB + 0.5, TOP - 0.05, head + 0.05, PLASTER, faces='xXyY')
    for sg in (-1, 1):
        a, b = sorted((sg * (SX - 0.2), sg * (SX - 0.7)))
        s.box(a, b, YB + 0.45, CELLA, TOP - 0.05, head + 0.05, PLASTER, faces='xXyY')
    s.box(-SX, SX, YB - 0.1, SF - 0.1, head, head + 0.6, STONE)
    s.prism([(-SX - 0.3, head + 0.58), (SX + 0.3, head + 0.58), (0, head + 2.2)], YB - 0.3, SF + 0.15, [STONE, TILE, TILE], PLASTER, axis='y')
    if far:
        return
    for x in (-SX + 0.55, SX - 0.55):
        Q.small_column(s, x, SF - 0.55, TOP, 0.55, HS, MARBLE, MARBLE, n=10)
    s.box(-0.7, 0.7, YB + 0.7, YB + 1.9, TOP - 0.05, TOP + 0.9, STONE, faces='xXyYZ')
    cella.figure(s, 0.0, YB + 1.3, TOP + 0.88, 2.0, MARBLE)
    s.box(-0.55, 0.55, 5.6, 6.5, -0.5, 1.05, STONE, faces='xXyY')       # the altar before the steps
    s.box(-0.7, 0.7, 5.45, 6.65, 1.0, 1.2, STONE)


def build(far=False):
    s = Sink()
    walk(s, -HALF, -SX + 0.25, -HALF, far)
    walk(s, SX - 0.25, HALF, HALF, far)
    shrine(s, far)
    return s


if __name__ == '__main__':
    run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(True)}, here_of(__file__ if '__file__' in globals() else '.'), budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
