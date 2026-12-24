"""lm-0138 Insula Arae Caeli: the apartment block below the Capitol, two houses with a vaulted alley between them, as in AD 210.

    blender --background --factory-startup --python models/lm-0138_insula_arae_caeli_build.py

Builds lm-0138_insula_arae_caeli_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: in the alley, halfway along it, on its paving (Z = 0). +Y is the front on the street (west), -Y the hill.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_insula_common as I
import lm_cella as cella
from lm_common import Sink, wall

NAME = 'lm-0138_insula_arae_caeli'
HX = 15.5
YE = -3.8                                                   # front of the shops of the east house, behind its portico
YP = -1.5                                                   # its portico
YW, YS = 2.2, 13.0                                          # back and front of the west house
EB = -15.0                                                  # back of the east house, in the hill
H1, HM = 3.4, 5.9                                           # ceiling of the shops, floor of the flats
E_TOP, W_TOP = 19.6, 12.4
PX = (8.4, 12.0)                                            # the vaulted passage from the street through the west house
BRICK, STONE, WOOD, DARK, PLASTER = 'brick', 'travertine', 'wood_weathered', 'basalt_dark', 'stucco_white'


def flats(f, x0, x1, zs, big=False):
    """The floors above the shops on one wall: large windows below, small ones in pairs above."""
    L = x1 - x0
    for i, z in enumerate(zs):
        large = big and i == 0
        I.windows(f, x0 + 0.6, x1 - 0.6, max(1, round(L / (3.4 if large else 2.5))), z + (0.9 if large else 1.1), 1.7 if large else 1.0, 2.3 if large else 1.35, shutter=WOOD, lintel=None if i % 2 else STONE)
        f.box(x0 - 0.05, x1 + 0.05, -0.05, 0.14, z - 0.12, z + 0.1, STONE, faces='xXYZz')


def shopfront(f, mid, w):
    """Lintel, mezzanine window and awning post over each shop."""
    for m in mid:
        f.box(m - w / 2 - 0.25, m + w / 2 + 0.25, -0.05, 0.08, 2.85, 3.15, STONE, faces='xXYZz')
        f.box(m - 0.5, m + 0.5, -0.05, 0.05, 3.9, 4.8, DARK, faces='xXYZ')
        f.box(m - 0.62, m + 0.62, -0.05, 0.14, 3.76, 3.91, STONE, faces='xXYZz')


def counter(f, m, goods):
    f.box(m - 1.4, m + 0.2, -1.6, -0.95, 0.0, 0.95, BRICK, mats={'Z': STONE})
    f.box(m - 1.5, m + 1.5, -5.2, -4.8, 1.0, 1.08, WOOD)
    f.box(m - 1.5, m + 1.5, -5.2, -4.8, 1.9, 1.98, WOOD)
    f.box(m + 1.1, m + 1.55, -4.4, -4.3, 0.0, H1, WOOD)     # the ladder to the mezzanine
    if goods:
        for i in range(4):
            cella.drum(f, m - 1.2 + 0.7 * i, -5.0, 0.12, 0.17, 1.07, 1.45, 'tile', n=6)


def east(s):
    f = K.Xf(s, p=(0, YE))
    mid = I.rooms(f, -HX, HX, 7, YE - EB - 4.6, H1, HM, 2.7, 2.85, BRICK, PLASTER, STONE)
    shopfront(f, mid, 2.7)
    for i, m in enumerate(mid):
        counter(f, m, i % 2 == 0)
    s.box(-HX, HX, EB, EB + 4.7, -1.0, HM, BRICK)
    s.box(-HX, HX, EB, YE, HM - 0.03, 16.4, BRICK)
    s.box(-HX + 0.01, HX - 0.01, EB + 3.0, YE - 0.01, 16.38, E_TOP, BRICK)                   # the fifth floor stands back from the hill
    s.prism([(EB - 0.4, 16.2), (EB + 3.1, 16.2), (EB + 3.1, 17.6)], -HX - 0.3, HX + 0.3, [STONE, BRICK, 'tile'], BRICK, axis='x')
    flats(f, -HX, HX, (HM, 10.2, 13.3, 16.4), True)
    for e in (-1, 1):
        g = K.Xf(s, p=(e * HX, (EB + YE) / 2), ex=(0, 1), ey=(e, 0))
        w = (YE - EB) / 2
        flats(g, -w, w, (HM, 10.2, 13.3), True)
    b = K.Xf(s, p=(0, EB), ex=(-1, 0), ey=(0, -1))
    I.windows(b, -HX, HX, 9, 11.4, 1.0, 1.3, shutter=WOOD)
    I.windows(b, -HX, HX, 9, 14.4, 1.0, 1.3, shutter=WOOD)
    I.tiled(s, -HX, HX, EB + 3.0, YE, E_TOP - 0.02, 2.2, 0.7)
    # portico on brick piers with a balcony over it
    n = 7
    bay = 2 * HX / n
    wall(s, -HX, HX, -1.0, 5.6, [(-HX + bay * i + 0.45, -HX + bay * (i + 1) - 0.45, 2.7, True) for i in range(n)], YP - 0.8, YP, BRICK)
    s.box(-HX, HX, YE - 0.02, YP, 5.45, 5.75, STONE, mats={'z': PLASTER})
    s.box(-HX, HX, YP - 0.14, YP - 0.02, 5.7, 6.7, WOOD)


def west(s):
    f = K.Xf(s, p=(0, YS))
    d = YS - YW
    for x0, x1, n in ((-HX, PX[0], 5), (PX[1], HX, 1)):
        mid = I.rooms(f, x0, x1, n, d - 4.0 if n > 1 else d - 0.02, H1, HM, 2.8, 2.85, BRICK, PLASTER, STONE)
        shopfront(f, mid, 2.8)
        for i, m in enumerate(mid):
            if n > 1:
                counter(f, m, i % 2)
    s.box(-HX, PX[0], YW, YW + 4.1, -1.0, HM, BRICK)
    s.box(-HX, HX, YW, YS - 0.01, HM - 0.03, W_TOP, BRICK, mats={'z': BRICK})
    wall(s, PX[0] - 0.05, PX[1] + 0.05, 0.0, HM, [(PX[0] + 0.35, PX[1] - 0.35, 3.0, True)], YS - 0.6, YS - 0.02, BRICK)
    wall(s, PX[0] - 0.05, PX[1] + 0.05, 0.0, HM, [(PX[0] + 0.35, PX[1] - 0.35, 3.0, True)], YW + 0.02, YW + 0.6, BRICK)
    s.box(PX[0], PX[1], YW, YS, -1.0, 0.03, STONE, faces='Z')
    flats(f, -HX, HX, (HM, 9.2), True)
    b = K.Xf(s, p=(0, YW), ex=(-1, 0), ey=(0, -1))
    flats(b, -HX, HX, (HM, 9.2))
    for e in (-1, 1):
        g = K.Xf(s, p=(e * HX, (YS + YW) / 2), ex=(0, 1), ey=(e, 0))
        flats(g, -d / 2, d / 2, (HM, 9.2), True)
    I.tiled(s, -HX, HX, YW, YS, W_TOP - 0.02, 2.4, 0.6)


def alley(s):
    s.box(-HX, HX, YE + 0.02, YW - 0.02, -1.0, 0.0, STONE)
    for x in (-13.2, -6.6, 0.0, 6.6):                       # arches across the alley hold the two houses apart
        s.prism([(YP - 0.05, 4.4), (YP + 0.9, 5.0), (YP + 1.85, 5.2), (YP + 2.8, 5.0), (YW + 0.05, 4.4), (YW + 0.05, 5.7), (YP - 0.05, 5.7)], x - 0.5, x + 0.5, BRICK, BRICK, axis='x')
    # the house over the north end of the alley, with the stairs to the flats
    s.box(HX - 1.6, HX, YP - 0.1, YW + 0.05, -1.0, W_TOP - 1.0, BRICK)
    s.box(HX - 1.62, HX - 1.55, 0.0, 1.2, 0.0, 2.3, WOOD)
    s.box(HX - 1.7, HX + 0.1, YP - 0.1, YW + 0.05, W_TOP - 1.02, W_TOP - 0.8, 'tile')


def build_L0():
    s = Sink()
    east(s)
    west(s)
    alley(s)
    return s


def build_L1():
    s = Sink()
    s.box(-HX, HX, EB, YE, -1.0, 16.4, BRICK)
    s.box(-HX + 0.01, HX - 0.01, EB + 3.0, YE - 0.01, 16.38, E_TOP, BRICK)
    s.box(-HX, HX, YW, YS, -1.0, W_TOP, BRICK)
    s.box(-HX, HX, YE, YP, 0.0, 5.7, BRICK)
    I.tiled(s, -HX, HX, EB + 3.0, YE, E_TOP - 0.02, 2.2, 0.7)
    I.tiled(s, -HX, HX, YW, YS, W_TOP - 0.02, 2.4, 0.6)
    s.prism([(EB - 0.4, 16.2), (EB + 3.1, 16.2), (EB + 3.1, 17.6)], -HX - 0.3, HX + 0.3, [STONE, BRICK, 'tile'], BRICK, axis='x')
    for y, zs, d in ((YS, (0.2, 7.0, 10.3), 1), (YE, (7.0, 11.3, 14.4, 17.5), 1), (YW, (7.0, 10.3), -1)):
        for z in zs:
            for i in range(7):
                x = -HX + 1.4 + 4.2 * i
                s.box(x, x + 1.8, *sorted((y - 0.05 * d, y + 0.05 * d)), z, z + (2.7 if z < 1 else 1.4), DARK, faces='xXYyZ')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
