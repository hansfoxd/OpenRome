"""lm-0034 Ara Pacis Augustae: the Altar of Augustan Peace in the northern Campus Martius, a rectangular marble
enclosure of 11.65 by 10.55 m on a stepped platform with two doors (the main one on the west), and the sacrificial altar on
its own steps inside, as in AD 211.

    blender --background --factory-startup --python models/lm-0034_ara_pacis_augustae_build.py

Builds lm-0034_ara_pacis_augustae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the enclosure on the ground (Z = 0). +Y is the front (the main door and stair, on the west side);
+X is to the right of the front, which is north.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink

NAME = 'lm-0034_ara_pacis_augustae'
WX, WY = 11.65 / 2, 10.55 / 2    # outer half sides of the enclosure (Wikipedia): the long ones are the doored walls
TW = 0.8                         # wall thickness (est)
Z_PL = 1.5                       # platform top (est)
Z_W = Z_PL + 3.7                 # wall top (est)
DOOR = 1.8                       # half width of a doorway (3.6 m, est)
STEPS, RISE, TREAD = 5, 0.3, 0.45


def stair(s, sy, width):
    """A stair of STEPS steps going down from the platform edge on side sy (+1 front, -1 back)."""
    y_edge = sy * (WY + 1.2)
    for k in range(1, STEPS + 1):
        w = width + 0.011 * k
        d = TREAD * (STEPS + 1 - k)
        ya, yb = (y_edge - 0.3 * sy, y_edge + sy * d)
        s.step(-w, w, min(ya, yb) + 0.01 * k, max(ya, yb), 0.0, RISE * k, 'travertine')
    ys = y_edge + sy * (TREAD * STEPS)
    s.gbox(-width - 0.4, width + 0.4, min(y_edge, ys), max(y_edge, ys), -1.5, 0.0, 'travertine')   # footing under the stair


def enclosure(s, detail=True):
    s.gbox(-WX - 1.5, WX + 1.5, -WY - 1.2, WY + 1.2, -1.5, 0.0, 'travertine')                          # footing, top at the ground
    s.step(-WX - 1.3, WX + 1.3, -WY - 1.0, WY + 1.0, -0.1, Z_PL, 'travertine')                         # platform
    # long walls (front and back) with a doorway each, short walls plain
    for sy in (1, -1):
        y0, y1 = (WY - TW, WY) if sy > 0 else (-WY, -WY + TW)
        for sx in (-1, 1):
            a, b = (DOOR, WX) if sx > 0 else (-WX, -DOOR)
            s.gbox(a, b, y0, y1, Z_PL - 0.1, Z_W - 1.0, 'marble')                                       # acanthus register and dado
            s.gbox(a, b, y0 + 0.05, y1 - 0.05, Z_PL + 1.4, Z_W - 0.4, 'stucco_white')                   # panel register
            s.gbox(a - 0.1 * (sx < 0), b + 0.1 * (sx > 0), y0 - 0.1 * (sy > 0), y1 + 0.1 * (sy < 0), Z_W - 0.45, Z_W, 'marble')   # cornice
        s.gbox(-DOOR - 0.1, DOOR + 0.1, y0 - 0.05, y1 + 0.05, Z_PL - 0.1, Z_PL + 0.1, 'travertine')    # threshold
    for sx in (1, -1):
        x0, x1 = (WX - TW, WX) if sx > 0 else (-WX, -WX + TW)
        ya, yb = -WY + TW - 0.1, WY - TW + 0.1
        s.gbox(x0, x1, ya, yb, Z_PL - 0.1, Z_W - 1.0, 'marble')
        s.gbox(x0 + (0.05 if sx < 0 else 0.08), x1 - (0.08 if sx < 0 else 0.05), ya, yb, Z_PL + 1.4, Z_W - 0.4, 'stucco_white')
        s.gbox(x0 - 0.1 * (sx < 0), x1 + 0.1 * (sx > 0), ya, yb, Z_W - 0.45, Z_W, 'marble')
    stair(s, 1, DOOR + 0.6)
    stair(s, -1, DOOR + 0.2)
    # the altar: three steps, the altar block with a crowning moulding, a volute block at each end
    for k, (hx, hy) in enumerate(((3.3, 3.6), (3.0, 3.3), (2.7, 3.0))):
        s.step(-hx, hx, -hy, hy, Z_PL - 0.1, Z_PL + 0.3 * (k + 1), 'travertine')
    s.gbox(-2.2, 2.2, -1.7, 1.7, Z_PL + 0.8, Z_PL + 2.3, 'marble')
    s.gbox(-2.4, 2.4, -1.9, 1.9, Z_PL + 2.2, Z_PL + 2.6, 'marble')
    for sx in (-1, 1):
        s.gbox(sx * 2.3 - 0.3, sx * 2.3 + 0.3, -1.6, 1.6, Z_PL + 2.55, Z_PL + 3.0, 'marble')


def build_L0():
    s = Sink()
    enclosure(s)
    return s


def build_L1():
    s = Sink()
    s.gbox(-WX - 1.5, WX + 1.5, -WY - 1.2, WY + 1.2, -1.5, 0.0, 'travertine')
    s.gbox(-WX - 1.3, WX + 1.3, -WY - 1.0, WY + 1.0, -0.1, Z_PL, 'travertine')
    for sy in (1, -1):
        s.gbox(-WX, WX, sy * WY - TW / 2, sy * WY + TW / 2, Z_PL - 0.1, Z_W, 'marble')
    for sx in (1, -1):
        s.gbox(sx * WX - TW / 2, sx * WX + TW / 2, -WY, WY, Z_PL - 0.1, Z_W, 'marble')
    s.gbox(-2.4, 2.4, -1.9, 1.9, Z_PL - 0.1, Z_PL + 2.6, 'marble')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
