"""lm-0170 Moneta Caesaris: the imperial mint in the valley between the Oppian and the Caelian, the tufa building under San Clemente.

    blender --background --factory-startup --python models/lm-0170_moneta_caesaris_build.py

Builds lm-0170_moneta_caesaris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the building on the ground (Z = 0). +Y is the short side with the gate.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_horrea_common as W
from lm_common import Sink, Turned

NAME = 'lm-0170_moneta_caesaris'
HX, HY = 14.8, 29.0                                         # one hundred by some two hundred Roman feet
W.BRICK = 'tufa'                                            # walls of great blocks of tufa in place of brick
OPENED = ({1, 5, 8}, {3, 6, 9}, {1})


def furnace(s, x, y, deg):
    """A melting furnace with its bellows."""
    t = Turned(s, x, y, deg)
    cella.drum(t, 0, 0, 0.85, 0.7, -0.1, 1.25, W.TILE, 10)
    cella.drum(t, 0, 0, 0.5, 0.42, 1.2, 1.32, W.DARK, 10)
    cella.box(t, -0.25, 0.25, 0.6, 0.9, 0.05, 0.5, W.DARK)
    cella.box(t, 0.9, 1.9, -0.3, 0.3, 0.25, 0.6, W.WOOD)
    cella.drum(t, -1.4, 0.2, 0.4, 0.3, 0.0, 0.45, W.DARK, 8)                                         # charcoal


def bench(s, x, y, deg):
    """An anvil on its block with the hammer, and a table with trays of blanks."""
    t = Turned(s, x, y, deg)
    cella.drum(t, 0, 0, 0.38, 0.36, 0.0, 0.62, W.WOOD, 8)
    cella.box(t, -0.14, 0.14, -0.14, 0.14, 0.6, 0.86, W.DARK)
    cella.box(t, 0.55, 0.65, -0.35, 0.35, 0.0, 0.08, W.WOOD)
    cella.box(t, 0.5, 0.7, 0.25, 0.4, 0.0, 0.14, W.DARK)
    cella.box(t, -2.5, -1.1, -0.45, 0.45, 0.72, 0.8, W.WOOD)
    for a in (-2.4, -1.25):
        for b in (-0.38, 0.3):
            cella.box(t, a, a + 0.08, b, b + 0.08, 0.0, 0.73, W.WOOD)
    for i in range(3):
        cella.box(t, -2.35 + 0.42 * i, -2.0 + 0.42 * i, -0.3, 0.3, 0.79, 0.86, W.TILE if i % 2 else W.STONE)


def build_L0():
    s = Sink()
    W.yard(s, 0, 0, HX, HY, 5.6, 2.6, 11, 4, OPENED, gate=3.4, front_n=1, pitch=4.4, piers=True)
    for i, y in enumerate((-15, -5, 5, 14)):
        furnace(s, -3.2 if i % 2 else 3.2, y, 90 if i % 2 else -90)
        bench(s, 3.4 if i % 2 else -3.0, y + 0.5, 0)
        bench(s, 0.6, y + 4.4, 90)
    for x, z in ((-2.6, 0.0), (0.0, 0.0), (2.6, 0.0)):       # three bases the workmen gave, along the back of the court
        s.box(x - 0.55, x + 0.55, -19.6, -18.8, -0.05, 0.25, W.STONE)
        s.box(x - 0.42, x + 0.42, -19.5, -18.9, 0.2, 1.3, W.STONE)
        s.box(x - 0.52, x + 0.52, -19.6, -18.8, 1.28, 1.5, W.STONE)
        cella.figure(Turned(s, x, -19.2), 0, 0, 1.48, 1.3, W.STONE)
    return s


def build_L1():
    s = Sink()
    W.yard(s, 0, 0, HX, HY, 5.6, 2.6, 11, 4, OPENED, gate=3.4, front_n=1, far=True)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 1200})
