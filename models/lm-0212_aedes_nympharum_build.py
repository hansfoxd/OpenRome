"""lm-0212 Aedes Nympharum: the temple in the Porticus Minucia, in today's Via delle Botteghe Oscure, as Domitian left it.

    blender --background --factory-startup --python models/lm-0212_aedes_nympharum_build.py

Builds lm-0212_aedes_nympharum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the base on the paving (Z = 0). +Y is the front, to the west.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_peripteral as T
from lm_common import Sink

NAME = 'lm-0212_aedes_nympharum'
CX, Y0, Y1 = 11.55, -18.15, 18.15                           # axes of the columns: eight across, twelve along
D, HC, TOP, ENT, RISE = 1.25, 11.8, 1.5, 2.7, 5.6
PX, PY = 12.9, 19.5                                         # the base
ROOM = (7.6, -13.6, 11.4)                                   # the room: half width, back, front
STONE, WHITE, MARBLE, TILE, WOOD, GILT = 'travertine', 'stucco_white', 'marble', 'tile', 'timber', 'bronze_gilt'


def nymphs(s, z):
    """Three nymphs with their jars on one long base."""
    y = ROOM[1] + 2.3
    s.box(-4.4, 4.4, y - 0.8, y + 0.9, z - 0.1, z + 1.3, STONE)
    s.box(-4.55, 4.55, y - 0.95, y + 1.05, z + 1.28, z + 1.48, MARBLE)
    for x, h in ((-2.9, 2.9), (0.0, 3.3), (2.9, 2.9)):
        cella.figure(s, x, y - 0.1, z + 1.46, h, MARBLE)
        k = h / 2.0
        cella.drum(s, x + 0.27 * k, y + 0.42 * k, 0.1 * k, 0.17 * k, z + 1.46 + 1.12 * k, z + 1.46 + 1.45 * k, GILT, 8)


def build(fine):
    s = Sink()
    hw, a, b = ROOM
    if not fine:
        s.box(-PX, PX, -PY, PY, -1.2, TOP, STONE)
        s.box(-7.5, 7.5, PY - 0.1, PY + 1.0, -0.5, TOP * 0.55, STONE)
        T.far(s, CX, Y0, Y1, 8, TOP, D, HC, ENT, RISE, WHITE, WHITE, WHITE, TILE, ROOM)
        return s
    T.base(s, PX, -PY, PY, TOP, 7.5, STONE, STONE)
    T.body(s, CX, Y0, Y1, 8, 12, TOP, D, HC, ENT, RISE, WHITE, STONE, TILE, WOOD, GILT)
    cella.room(s, hw, a, b, TOP, TOP + HC + 0.05, (3.4, 7.2), t=0.9, wall=WHITE, inner=WHITE, floor=MARBLE, ceiling=WOOD, trim=MARBLE, leaf=GILT, image=None,
               cols=6, col_d=0.7, col_h=6.4)
    for e in (-1, 1):                                       # flat pillars at the corners of the room
        for y in (a + 0.5, b - 0.5):
            s.box(*sorted((e * (hw - 0.1), e * (hw + 0.14))), y - 0.55, y + 0.55, TOP, TOP + HC + 0.04, STONE)
    nymphs(s, TOP + 0.06)
    s.box(-1.1, 1.1, PY + 6.6, PY + 7.9, -0.3, 0.2, STONE)                                            # the altar in the court
    s.box(-0.8, 0.8, PY + 6.8, PY + 7.7, 0.18, 1.2, MARBLE)
    s.box(-0.95, 0.95, PY + 6.68, PY + 7.82, 1.18, 1.36, MARBLE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(True), NAME + '_L1': build(False)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 12000, NAME + '_L1': 400})
