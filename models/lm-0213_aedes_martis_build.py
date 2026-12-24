"""lm-0213 Aedes Martis in Circo: the marble temple of Mars by the Circus Flaminius, under San Salvatore in Campo.

    blender --background --factory-startup --python models/lm-0213_aedes_martis_build.py

Builds lm-0213_aedes_martis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the temple on the ground (Z = 0). +Y is the front, to the north-east.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_peripteral as T
import lm_relief as R
import lm_shrine_common as H
from lm_common import Sink, wall

NAME = 'lm-0213_aedes_martis'
HX, HY = 7.3, 13.9                                          # the floor the columns stand on: 14.6 by 27.8
CX, CY = 6.6, 13.2                                          # axes of the columns: six across, eleven along
D, HC, ENT, RISE = 1.1, 11.0, 2.3, 3.6
N, STEP, TREAD = 6, 0.28, 0.36                              # six steps all round
TOP = N * STEP
ROOM = (4.5, -10.6, 10.6)
INNER = -2.6                                                # wall before the inmost room
WHITE, TILE, WOOD, GILT, RED, STONE = 'marble', 'tile', 'timber', 'bronze_gilt', 'painted_red', 'travertine'


def inmost(s, z, top):
    """The wall with the second door, Mars on his throne behind it and Venus beside him, both by Scopas."""
    hw = ROOM[0] - 0.7
    wall(s, -hw, hw, z - 0.1, top, [(-1.7, 1.7, z + 6.2, False)], INNER - 0.7, INNER, WHITE)
    for e in (-1, 1):
        s.box(*sorted((e * 1.7, e * 2.1)), INNER - 0.1, INNER + 0.14, z, z + 6.2, STONE)
    s.box(-2.25, 2.25, INNER - 0.1, INNER + 0.24, z + 6.18, z + 6.8, STONE)
    y = ROOM[1] + 2.9
    s.box(-2.9, 2.9, y - 1.7, y + 1.7, z - 0.1, z + 1.1, STONE)
    s.box(-3.0, 3.0, y - 1.8, y + 1.8, z + 1.08, z + 1.26, WHITE)
    cella.enthroned(s, -0.75, y - 0.1, z + 1.25, 4.2, WHITE, GILT)
    cella.figure(s, 1.85, y + 0.3, z + 1.25, 2.9, WHITE)


def build(fine):
    s = Sink()
    T.steps_round(s, HX, -HY, HY, N if fine else 2, STEP if fine else TOP / 2, TREAD if fine else 1.0, STONE)
    if not fine:
        T.far(s, CX, -CY, CY, 6, TOP, D, HC, ENT, RISE, WHITE, WHITE, WHITE, TILE, ROOM)
        return s
    s.box(-HX + 0.05, HX - 0.05, -HY + 0.05, HY - 0.05, TOP - 0.2, TOP + 0.012, WHITE)
    T.body(s, CX, -CY, CY, 6, 11, TOP, D, HC, ENT, RISE, WHITE, WHITE, TILE, WOOD, GILT)
    cella.room(s, ROOM[0], ROOM[1], ROOM[2], TOP, TOP + HC + 0.05, (2.8, 6.4), t=0.7, wall=WHITE, inner=WHITE, floor=WHITE, ceiling=WOOD, trim=WHITE, leaf=GILT, image=None)
    inmost(s, TOP + 0.06, TOP + HC - 0.42)
    for e in (-1, 1):                                       # shields taken in war along both walls
        g = K.Xf(s, p=(e * (ROOM[0] - 0.72), 4.0), ex=(0.0, -e * 1.0), ey=(-e * 1.0, 0.0))
        g.box(-6.2, 6.2, -0.1, 0.05, TOP + 5.3, TOP + 5.5, RED, faces='xXYZz')
        g.box(-6.2, 6.2, -0.1, 0.05, TOP + 2.7, TOP + 2.9, RED, faces='xXYZz')
        for i in range(5):
            R.shield(g, -4.8 + 2.4 * i, TOP + 4.1, 1.0, 1.7, GILT, RED, y=0.02)
    H.altar(s, 0, HY + 7.2, 2.2, 1.2, 1.2, WHITE, step=STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(True), NAME + '_L1': build(False)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 400})
