"""lm-0061 Horti Lamiani: the Lamian Gardens on the Esquiline round the later Piazza Vittorio, imperial property in AD 211.

    blender --background --factory-startup --python models/lm-0061_horti_lamiani_build.py

Builds lm-0061_horti_lamiani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the core (150 by 100 m) on the pad level, Z = 0. +Y is the front (the entrance and the gardens);
the cryptoporticus and the terrace over it lie behind, at -Y. Palette: marble, stucco_white, tile, water, cypress, oak.
Left out on purpose: the hall of Alexander Severus and the nymphaeum of Alexander (AD 222 to 235, after the plan).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import horti_common as H
from lm_common import Sink, column

NAME = 'lm-0061_horti_lamiani'
CY0, CY1 = -34.0, -25.0            # the cryptoporticus, y from back to front
CH = 4.6                           # its height, the floor of the terrace above


def cryptoporticus(s):
    """The great gallery Lanciani saw in 1875: 79 m long, floor of alabaster, 24 giallo antico columns, lit from the
    garden side by arched openings. The roof is the terrace of the upper garden."""
    x0, x1 = -39.5, 39.5
    n = 24
    pitch = (x1 - x0 - 2.0) / n
    notches = [(x0 + 1.0 + pitch * (i + 0.5) - 1.1, x0 + 1.0 + pitch * (i + 0.5) + 1.1, 2.0, True) for i in range(n)]
    C.wall(s, x0, x1, -0.1, CH, notches, CY0, CY0 + 0.9, 'stucco_white', axis='x')   # lit from the back: the front is under the terrace
    s.gbox(x0, x1, CY1 - 0.9, CY1, H.FOOT, CH, 'stucco_white')
    for sx in (-1, 1):
        a, b = sorted((sx * x1, sx * (x1 - 0.9)))
        s.gbox(a, b, CY0, CY1, H.FOOT, CH, 'stucco_white')
    H.slab(s, x0, x1, CY0 + 0.9, CY1 - 0.9, 'marble', z1=0.1, z0=-1.0)
    for i in range(n):
        column(s, x0 + 1.0 + pitch * (i + 0.5), (CY0 + CY1) / 2, 0.1, 0.5, CH - 0.7, shaft='marble', base='marble')
    s.gbox(x0 - 0.6, x1 + 0.6, CY0 - 0.6, CY1 + 0.6, CH, CH + 0.7, 'marble', top='marble')   # the terrace floor over it


def terrace_platform(s, z):
    """The solid terrace the residence stands on, level with the roof of the cryptoporticus (z = 5.3): 108 by 33 m,
    walled in stucco with a marble cornice and pilasters, one broad flight of steps at the front. Without it the hall,
    wings and pavilions would hang in the air in front of the gallery."""
    X, Y0, Y1 = 54.0, CY1 + 0.6, 9.0
    s.gbox(-X, X, Y0, Y1, H.FOOT, z, 'stucco_white', top='marble')
    for sx in (-1, 1):                                   # the ends of the terrace beside the gallery
        a, b = sorted((sx * (X), sx * (40.0)))
        s.gbox(a, b, CY0 - 0.6, Y0 + 0.2, H.FOOT, z, 'stucco_white', top='marble')
    s.gbox(-X - 0.3, X + 0.3, Y1 - 0.2, Y1 + 0.3, z - 0.7, z + 0.05, 'marble')           # cornice on the front
    for i in range(-8, 9):
        if abs(i * 6.0) < 7.0:
            continue
        s.gbox(i * 6.0 - 0.4, i * 6.0 + 0.4, Y1, Y1 + 0.4, H.FOOT, z - 0.7, 'stucco_white')
    H.stairs(s, -6.0, 6.0, Y1 + 0.3, z, run=0.38, steps=14, up=-1)


def residence(s):
    """The main residence on the terrace: a long hall with an apse behind a front colonnade, two wings and two
    two-storey terrace pavilions at the ends."""
    z = CH + 0.7
    terrace_platform(s, z)
    H.apse_hall(s, 0.0, -24.0, 4.0, 14.0, 9.0, t=1.0, door=4.0, z0=z)
    for sx in (-1, 1):
        a, b = sorted((sx * 8.5, sx * 28.0))
        H.room(s, a, b, -20.0, 0.0, 6.4, t=0.9, door=(sx * 18.0, 3.0), z0=z)
        H.gable(s, a, b, -20.0, 0.0, z + 6.4, 2.4, 'tile', ridge='x', over=0.5)
        px = sx * 46.0
        H.room(s, px - 7.0, px + 7.0, -22.0, -8.0, 8.8, t=1.0, door=(px, 3.2), z0=z)
        H.pyramid(s, px, -15.0, 7.0, z + 8.8, z + 12.6, 'tile')
    H.colonnade(s, -28.0, 28.0, 8.0, z, 6.0, pitch=4.0, d=0.7)
    s.gbox(-28.5, 28.5, 3.2, 8.7, z + 7.0, z + 7.6, 'tile')


def court_and_pools(s):
    H.pool(s, -18.0, 18.0, 16.0, 22.0)
    for sx in (-1, 1):
        H.round_basin(s, sx * 42.0, 16.0, 3.4)
        H.round_basin(s, sx * 22.0, 34.0, 2.2)
    for x in (-18, -14, -10, 10, 14, 18):               # either side of the steps up to the terrace
        H.cypress(s, x, 12.0, 0.0, 8.0)


def kitchen_garden(s):
    """The vegetable plots the pollen studies found beside the ornamental garden: low beds in rows."""
    for k in range(7):
        s.gbox(-70.0, -52.0, 11.0 + k * 3.2, 12.4 + k * 3.2, 0.0, 0.5, 'foliage_oak', top='foliage_oak')
    for ix in range(4):               # a small orchard of pear and apple
        for iy in range(3):
            H.oak(s, -60.0 + ix * 6.0, 33.0 + iy * 5.0 if iy < 3 else 0.0, 0.0, 4.6, 2.2)


def build_L0():
    s = Sink()
    cryptoporticus(s)
    residence(s)
    court_and_pools(s)
    kitchen_garden(s)
    H.garden_wall(s, 72.0, -46.0, 47.0, 0.7, 3.2, gate=5.0)
    avoid = [(-72.0, 72.0, -46.0, 10.0), (-3.0, 3.0, 24.0, 47.0), (-24.0, 24.0, 10.0, 26.0), (-70.0, -48.0, 6.0, 40.0), (-20.0, 20.0, 10.0, 26.0), (-52.0, -36.0, 10.0, 22.0), (36.0, 48.0, 10.0, 22.0)]
    H.scatter(s, (-68.0, 68.0, -20.0, 44.0), 22, 61, avoid=avoid, cyp=0.5, gap=7.0)
    return s


def build_L1():
    s = Sink()
    s.gbox(-40.1, 40.1, CY0 - 0.6, CY1 + 0.6, H.FOOT, CH + 0.7, 'stucco_white')
    s.gbox(-30.0, 30.0, -24.0, 4.0, CH, CH + 10.0, 'stucco_white')
    s.gbox(-3.4 - 18.0, 3.4 + 18.0, 16.0, 22.0, H.FOOT, 0.15, 'water', top='water')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
