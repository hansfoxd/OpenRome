"""lm-0062 Horti Luculliani: the Gardens of Lucullus on the south-west slope of the Pincian, imperial in AD 211.

    blender --background --factory-startup --python models/lm-0062_horti_luculliani_build.py

Builds lm-0062_horti_luculliani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the core (140 by 110 m) on the pad level, Z = 0. +Y is the front, down the slope towards the city;
the range of halls and the library lie behind, at -Y. Palette: marble, stucco_white, tile, water, cypress, oak.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import horti_common as H
from lm_common import Sink, column

NAME = 'lm-0062_horti_luculliani'
GARDEN = (-28.0, 28.0, -22.0, 34.0)   # the four-part garden: x0, x1, y0, y1 (56 by 56 m)
FRONT = 46.0                          # the retaining wall on the slope below


def front_terrace(s):
    s.gbox(-62.0, 62.0, FRONT, FRONT + 1.4, H.FOOT, 3.2, 'stucco_white')
    s.gbox(-62.5, 62.5, FRONT - 0.3, FRONT + 1.7, 3.1, 3.6, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * 4.2, sx * 12.0))
        s.gbox(a, b, FRONT - 1.0, FRONT + 6.0, H.FOOT, 1.2, 'marble', top='marble')   # the broad stair up
    H.stairs(s, -4.0, 4.0, FRONT + 0.6, 3.2, run=0.6, steps=11, up=-1)


def persian_garden(s):
    """A garden in four parts, as Lucullus knew the satraps' paradeisoi: two canals crossing at a pool with a kiosk."""
    x0, x1, y0, y1 = GARDEN
    xc, yc = (x0 + x1) / 2, (y0 + y1) / 2
    s.gbox(x0, x1, yc - 1.2, yc + 1.2, -0.6, 0.12, 'water', top='water')
    s.gbox(xc - 1.2, xc + 1.2, y0, y1, -0.6, 0.12, 'water', top='water')
    H.pool(s, xc - 5.0, xc + 5.0, yc - 5.0, yc + 5.0)
    H.slab(s, xc - 2.6, xc + 2.6, yc - 2.6, yc + 2.6, 'marble', z1=0.55, z0=-0.2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            column(s, xc + sx * 2.2, yc + sy * 2.2, 0.55, 0.5, 4.2)
    H.pyramid(s, xc, yc, 3.0, 5.4, 7.6, 'tile')
    for qx in (-1, 1):                         # cypress screens round each quarter
        for k in range(6):
            H.cypress(s, xc + qx * (4.0 + k * 4.0), y0 + 1.0, 0.0, 9.0)
            H.cypress(s, xc + qx * (4.0 + k * 4.0), y1 - 1.0, 0.0, 9.0)


def range_of_halls(s):
    """The range along the hill: a front portico, a central library hall with an apse, two wings of rooms, and a
    bath block to the east."""
    H.portico(s, -48.0, 48.0, -26.0, -32.0, 6.0, 9.0, axis='x', pitch=4.0, d=0.7, mat_wall='stucco_white')
    H.apse_hall(s, 0.0, -52.0, -32.0, 14.0, 10.0, t=1.0, door=3.6)
    for sx in (-1, 1):
        a, b = sorted((sx * 8.5, sx * 48.0))
        H.room(s, a, b, -46.0, -33.0, 7.4, t=0.9, door=(sx * 20.0, 3.0))
        H.gable(s, a, b, -46.0, -33.0, 7.4, 2.8, 'tile', ridge='x', over=0.5)
    H.room(s, 36.0, 56.0, -10.0, 8.0, 8.0, t=1.0, door=(46.0, 3.4))               # the bath block
    H.pyramid(s, 46.0, -1.0, 10.0, 8.0, 11.5, 'tile')


def build_L0():
    s = Sink()
    front_terrace(s)
    persian_garden(s)
    range_of_halls(s)
    H.pool(s, -60.0, -40.0, 8.0, 14.0)
    avoid = [(-62.0, 62.0, -54.0, -24.0), (-30.0, 30.0, -24.0, 36.0), (34.0, 58.0, -12.0, 10.0)]
    H.scatter(s, (-66.0, 66.0, -50.0, 42.0), 36, 62, avoid=avoid, cyp=0.4, gap=6.5)
    return s


def build_L1():
    s = Sink()
    s.gbox(-62.0, 62.0, FRONT, FRONT + 1.4, H.FOOT, 3.2, 'stucco_white')
    s.gbox(-48.0, 48.0, -52.0, -26.0, H.FOOT, 9.0, 'stucco_white')
    s.gbox(-5.0, 5.0, -5.0 + 6.0, 5.0 + 6.0, H.FOOT, 0.15, 'water', top='water')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
