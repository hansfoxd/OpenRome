"""lm-0071 Porticus Aemilia: the great warehouse of the Emporium at the foot of the Aventine, 487 by 60 m, fifty
parallel barrel-vaulted aisles of 8.3 m divided by arcaded walls of opus incertum, as in AD 211 (rebuilt 174 BC, in use
as a store for the corn and goods that came up the Tiber).

    blender --background --factory-startup --python models/lm-0071_porticus_aemilia_build.py

Builds lm-0071_porticus_aemilia_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the floor on the ground (Z = 0). The long axis is X; +Y is the long side towards the river.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, wall

C.ARCH = 6   # six segments on the arch of an opening (the Blender rules give eight; the building repeats it 350 times)

NAME = 'lm-0071_porticus_aemilia'
AISLES = 50
BAY = 8.3          # clear width of an aisle (Wikipedia)
WALL = 1.4         # thickness of a dividing wall: 50 * 8.3 + 51 * 1.4 = 486.4 m, the 487 m of the sources
PITCH = BAY + WALL
LENGTH = AISLES * BAY + (AISLES + 1) * WALL
DEPTH = 60.0       # across the aisles (Wikipedia)
OPENINGS = 7       # arched openings in each dividing wall, between eight piers (est)
PIER = 1.5
WALL_TOP = 7.6
SPRING = 3.6       # springing of the openings
VAULT_Z = 7.5      # the vaults stand on the walls
RISE = 3.2         # rise of an aisle vault over its 9.7 m (est)


def wall_x(j):
    return -LENGTH / 2 + WALL / 2 + PITCH * j


def openings():
    w = (DEPTH - (OPENINGS + 1) * PIER) / OPENINGS
    return [(-DEPTH / 2 + PIER * (k + 1) + w * k, -DEPTH / 2 + PIER * (k + 1) + w * (k + 1), SPRING, True) for k in range(OPENINGS)]


def build_L0():
    s = Sink()
    # floor slab with its top at the ground: the footprint
    s.gbox(-LENGTH / 2 - 1.0, LENGTH / 2 + 1.0, -DEPTH / 2 - 1.0, DEPTH / 2 + 1.0, -1.5, 0.0, 'travertine')
    notches = openings()
    for j in range(AISLES + 1):
        x = wall_x(j)
        # the two end walls are solid; the dividing walls are arcaded
        wall(s, -DEPTH / 2, DEPTH / 2, -0.2, WALL_TOP, [] if j in (0, AISLES) else notches,
             x - WALL / 2, x + WALL / 2, 'tufa', axis='y')
    # a barrel vault over every aisle, from wall centre to wall centre, a little proud at both long sides
    for j in range(AISLES):
        x0, x1 = wall_x(j), wall_x(j + 1)
        xc, half = (x0 + x1) / 2, (x1 - x0) / 2
        top = [(xc + half * math.cos(math.pi * i / 6), VAULT_Z + RISE * math.sin(math.pi * i / 6)) for i in range(0, 7)]
        sec = [(x0, VAULT_Z)] + [(x, z) for (x, z) in top[1:-1]] + [(x1, VAULT_Z)]
        # section points are (across = X, z); run along Y
        s.prism(sec, -DEPTH / 2 - 0.4, DEPTH / 2 + 0.4, 'tile', 'tile', axis='y')
    return s


def build_L1():
    s = Sink()
    s.gbox(-LENGTH / 2 - 1.0, LENGTH / 2 + 1.0, -DEPTH / 2 - 1.0, DEPTH / 2 + 1.0, -1.5, 0.0, 'travertine')
    s.gbox(-LENGTH / 2, LENGTH / 2, -DEPTH / 2, DEPTH / 2, -0.2, WALL_TOP, 'tufa')
    s.prism([(-LENGTH / 2, VAULT_Z), (-LENGTH / 2 + 8, VAULT_Z + RISE), (LENGTH / 2 - 8, VAULT_Z + RISE), (LENGTH / 2, VAULT_Z)],
            -DEPTH / 2 - 0.4, DEPTH / 2 + 0.4, 'tile', 'tile', axis='y')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
