"""lm-0059 Horti Sallustiani: the Gardens of Sallust in the valley between the Quirinal and the Pincian, as in AD 211.

    blender --background --factory-startup --python models/lm-0059_horti_sallustiani_build.py

Builds lm-0059_horti_sallustiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the built core (150 by 120 m) on the pad level, Z = 0. +Y is the front, down the valley; the hill
(the Quirinal) rises behind, at -Y, held by a niched terrace wall. Palette: marble, brick, tile, water, cypress, oak.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import horti_common as H
from lm_common import Sink, column

NAME = 'lm-0059_horti_sallustiani'
BACK = -50.0                       # the retaining terrace wall under the hill
HALL = (-11.0, 11.0, -14.0, 14.0)  # the basilica hall (x0, x1, y0, y1)


def terrace(s):
    """The long retaining wall at the foot of the hill: a niched nymphaeum front in the middle, plain brick with
    buttresses to either side."""
    H.niche_wall(s, -38.0, 38.0, BACK, 9.5, n=7, nw=2.8, mat='marble', back='brick')
    for sx in (-1, 1):
        a, b = sorted((sx * 38.0, sx * 75.0))
        s.gbox(a, b, BACK - 1.0, BACK + 1.2, H.FOOT, 9.0, 'brick')
        for k in range(5):
            x = sx * (44.0 + k * 7.5)
            s.gbox(x - 0.7, x + 0.7, BACK + 1.1, BACK + 3.0, H.FOOT, 7.5, 'brick')


def pavilion(s):
    """The great hall (the 'Nymphaeum' of the excavations): a basilica hall with a round domed hall behind it, framed by
    two two-storey blocks, with a porch on the front. Brick, as the brick stamps of AD 126 say."""
    x0, x1, y0, y1 = HALL
    H.room(s, x0, x1, y0, y1, 11.0, t=1.1, mat='brick', door=(0, 5.0), back_door=(0, 4.2))
    H.gable(s, x0, x1, y0, y1, 11.0, 4.5, 'tile', ridge='y')
    for sx in (-1, 1):                      # the two side blocks, two storeys
        a, b = sorted((sx * 11.6, sx * 25.0))
        H.room(s, a, b, y0, y1, 7.4, t=0.9, mat='brick', door=(sx * 18.3, 3.0))
        s.gbox(a - 0.3, b + 0.3, y0 - 0.3, y1 + 0.3, 3.6, 3.9, 'marble')     # floor band between the storeys
        H.gable(s, a, b, y0, y1, 7.4, 2.6, 'tile', ridge='y', over=0.5)
    H.rotunda(s, 0.0, -23.0, 5.5, 8.8, 4.2, t=1.3, mat='brick', sides=16, door_dir=90)   # the domed round hall, 11 m
    H.colonnade(s, -6.0, 6.0, 17.0, 0.0, 8.2, pitch=4.0, d=0.8)                          # the porch
    s.gbox(-7.0, 7.0, 15.0, 19.0, 9.2, 9.8, 'tile')
    H.slab(s, -7.0, 7.0, 14.0, 19.0, 'marble')


def pools_and_trees(s):
    H.pool(s, -3.5, 3.5, 21.0, 54.0)                                   # the long pool on the axis
    for y in range(24, 53, 5):
        H.cypress(s, -8.0, y, 0.0, 10.5)
        H.cypress(s, 8.0, y, 0.0, 10.5)
    H.slab(s, -9.0, 9.0, 52.0, 58.0, 'marble')                         # landing at the front


def west_portico(s):
    """A long garden portico along the west side, looking east over the pools."""
    H.portico(s, -34.0, 30.0, -52.0, -61.0, 6.6, 9.0, axis='y', pitch=4.0, d=0.7, mat_wall='brick')


def venus_temple(s):
    H.tholos(s, -42.0, 32.0, 4.2, 5.4, n=10)                           # temple of Venus Erycina, a tholos


def east_nymphaeum(s):
    """The Hadrianic nymphaeum: a semicircular exedra open to the west with a basin before it."""
    H.arc_wall(s, 50.0, -8.0, 9.0, 10.6, -90, 90, -1.0, 8.5, 'marble', sides=12)
    H.disc_slab(s, 50.0, -8.0, 9.4, -1.0, 0.05, 'marble', -90, 90)
    H.pool(s, 36.0, 46.0, -14.0, -2.0)
    s.gbox(48.5, 51.5, -9.5, -6.5, 0.0, 2.2, 'marble')


def build_L0():
    s = Sink()
    terrace(s)
    pavilion(s)
    pools_and_trees(s)
    west_portico(s)
    venus_temple(s)
    east_nymphaeum(s)
    avoid = [(-12.0, 12.0, -52.0, 60.0), (-64.0, -30.0, -36.0, 36.0), (-30.0, -14.0, -35.0, 35.0),
             (30.0, 60.0, -20.0, 5.0), (-30.0, -10.0, 20.0, 45.0)]
    H.scatter(s, (-70.0, 72.0, -46.0, 56.0), 46, 59, avoid=avoid, gap=7.0)
    return s


def build_L1():
    s = Sink()
    s.gbox(-38.0, 38.0, BACK - 1.0, BACK + 1.6, H.FOOT, 9.5, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * 38.0, sx * 75.0))
        s.gbox(a, b, BACK - 1.0, BACK + 1.2, H.FOOT, 9.0, 'brick')
    s.gbox(-25.0, 25.0, -28.0, 14.0, H.FOOT, 11.0, 'brick')
    s.gbox(-3.5, 3.5, 21.0, 54.0, H.FOOT, 0.15, 'water', top='water')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
