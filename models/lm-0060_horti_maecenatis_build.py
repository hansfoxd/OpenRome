"""lm-0060 Horti Maecenatis: the Gardens of Maecenas on the Esquiline, on the buried agger of the Servian Wall, AD 211.

    blender --background --factory-startup --python models/lm-0060_horti_maecenatis_build.py

Builds lm-0060_horti_maecenatis_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the core (120 by 96 m) on the lower garden level, Z = 0. +Y is the front; the raised garden on the
agger (5 m up) lies behind, at -Y. Palette: reticulatum, marble, tile, water, cypress, oak.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import horti_common as H
from lm_common import Sink

NAME = 'lm-0060_horti_maecenatis'
TOP = 5.0                           # the upper garden on the agger, above the lower one
WALL_Y = -8.0                       # front face of the retaining wall under the upper garden


def upper_garden(s):
    """The raised garden: a reticulate retaining wall with buttresses, a lawn on top, and a stair up."""
    s.gbox(-60.0, 60.0, WALL_Y - 40.0, WALL_Y, H.FOOT, TOP, 'reticulatum', top='foliage_oak')
    for i in range(-5, 6):
        x = i * 10.0
        if abs(x) < 8:
            continue
        s.gbox(x - 0.8, x + 0.8, WALL_Y, WALL_Y + 1.6, H.FOOT, TOP - 0.8, 'reticulatum')
    s.gbox(-60.5, 60.5, WALL_Y - 0.4, WALL_Y + 0.5, TOP - 0.1, TOP + 0.9, 'marble')       # parapet course
    H.stairs(s, -4.0, 4.0, WALL_Y, TOP, run=0.75, steps=16)


def auditorium(s):
    """The so-called Auditorium: a banqueting hall 10.6 by 24.4 m let into the terrace, with a water channel down the
    middle and a stepped apse at the back; here a hall with its apse buried in the agger, a channel and a door."""
    cx = -28.0
    H.apse_hall(s, cx, WALL_Y - 3.0, WALL_Y + 22.0, 10.6, 8.2, t=1.0, mat='reticulatum', door=3.4)
    s.gbox(cx - 0.9, cx + 0.9, WALL_Y + 1.0, WALL_Y + 20.6, -0.3, 0.12, 'water', top='water')
    for k in range(4):                    # the steps of the apse, in marble
        H.disc_slab(s, cx, WALL_Y - 3.0 + 5.3, 5.0 - k * 1.2, 0.0, 0.3 + k * 0.3, 'marble', 180, 360, sides=10)


def tower(s):
    """The turris Maecenatiana: a tower on the upper garden, 24 m (est), from which Nero is said to have watched Rome burn."""
    x, y = 44.0, -34.0
    H.room(s, x - 4.0, x + 4.0, y - 4.0, y + 4.0, 24.0, t=1.2, mat='reticulatum', door=(x, 2.6), z0=TOP)
    s.gbox(x - 4.6, x + 4.6, y - 4.6, y + 4.6, TOP + 24.0, TOP + 24.8, 'marble')
    H.pyramid(s, x, y, 4.4, TOP + 24.8, TOP + 29.0, 'tile')


def residence(s):
    """The residential sector on the upper garden: four wings round a peristyle court, flat tile roofs."""
    x0, x1, y0, y1 = -58.0, -8.0, -46.0, -16.0
    for a in ((x0, x1, y1 - 8.0, y1), (x0, x1, y0, y0 + 8.0), (x0, x0 + 9.0, y0 + 7.5, y1 - 7.5), (x1 - 9.0, x1, y0 + 7.5, y1 - 7.5)):
        s.gbox(a[0], a[1], a[2], a[3], TOP - 0.1, TOP + 6.2, 'reticulatum')
        s.gbox(a[0] - 0.5, a[1] + 0.5, a[2] - 0.5, a[3] + 0.5, TOP + 6.2, TOP + 6.9, 'tile')
    H.slab(s, x0 + 9.0, x1 - 9.0, y0 + 8.0, y1 - 8.0, 'marble', z1=TOP + 0.15, z0=TOP - 0.5)
    ix0, ix1, iy0, iy1 = x0 + 9.5, x1 - 9.5, y0 + 8.5, y1 - 8.5
    H.colonnade(s, ix0, ix1, iy0 + 1.0, TOP + 0.15, 4.2, pitch=3.5, d=0.6)
    H.colonnade(s, ix0, ix1, iy1 - 1.0, TOP + 0.15, 4.2, pitch=3.5, d=0.6)
    H.pool(s, ix0 + 6.0, ix1 - 6.0, iy0 + 4.0, iy1 - 4.0, z=TOP)


def hot_pool(s):
    """The heated swimming pool, a first at Rome (Cassius Dio), with a colonnade down both long sides."""
    H.pool(s, 18.0, 46.0, 14.0, 26.0)
    for y in (11.0, 29.0):
        H.colonnade(s, 18.0, 46.0, y, 0.0, 5.0, pitch=3.5, d=0.6)
    H.slab(s, 16.0, 48.0, 9.0, 31.0, 'marble', z1=0.0, z0=-0.8)


def build_L0():
    s = Sink()
    upper_garden(s)
    auditorium(s)
    tower(s)
    residence(s)
    hot_pool(s)
    avoid = [(-60.0, 60.0, -48.0, WALL_Y + 14.0), (14.0, 50.0, 6.0, 34.0), (-34.0, -22.0, -12.0, 16.0)]
    H.scatter(s, (-58.0, 58.0, -4.0, 46.0), 30, 60, avoid=avoid, cyp=0.5, gap=6.5)
    H.scatter(s, (-58.0, 58.0, WALL_Y - 40.0, WALL_Y - 3.0), 0, 61)
    return s


def build_L1():
    s = Sink()
    s.gbox(-60.0, 60.0, WALL_Y - 40.0, WALL_Y, H.FOOT, TOP, 'reticulatum', top='foliage_oak')
    s.gbox(-28.0 - 6.0, -28.0 + 6.0, WALL_Y - 3.0, WALL_Y + 22.0, H.FOOT, 8.2, 'reticulatum')
    s.gbox(40.0, 48.0, -38.0, -30.0, TOP, TOP + 24.8, 'reticulatum')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
