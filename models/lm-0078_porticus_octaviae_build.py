"""lm-0078 Porticus Octaviae: Metellus's portico of 146 BC, rebuilt by Augustus for his sister Octavia, burned in AD 80, restored by
Domitian and again by Septimius Severus and Caracalla after the fire of 203 (the inscription on the propylon). Spec:
the design.

    blender --background --factory-startup --python models/lm-0078_porticus_octaviae_build.py

Builds lm-0078_porticus_octaviae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the floor on the ground (Z = 0). +Y is the front: the propylon of six columns stands on the short
(119 m) side; the temples of Jupiter Stator (front) and Juno Regina (rear) stand on the axis in the court.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
import lm_baths_common as B
from lm_common import Sink, column, wall

NAME = 'lm-0078_porticus_octaviae'
HX, HY = 59.5, 66.0            # 119 by 132 m (Platner and Ashby, recalled; Wikipedia gives no size)
DEPTH = 14.0
CX_T, ND, NF, NS = 7.0, 0.9, 6, 9


def temple(s, yf):
    F.temple(s, 8.5, yf, yf - 28.0, 3.0, NF, NS, CX_T, yf - 2.0, yf - 26.0, ND, 8.0, (4.6, yf - 23.0, yf - 8.0),
             stair=2.6, steps=9, tread=0.4, rise=3.0, ent=(1.0, 0.9, 1.0), door=(2.4, 5.5), base_mat='tufa', shaft='marble')


def build_L0():
    s = Sink()
    F.footing(s, -HX - 0.05, HX + 0.05, -HY - 0.05, HY + 0.05, 'travertine')     # 5 cm out from the back walls; the floors stay 5 cm inside them
    B.peristyle(s, 0.0, 0.0, HX - DEPTH, HY - DEPTH, DEPTH, d=0.9, h=8.5, pitch=4.4, wall_h=13.0, double=True, floor_in=0.05, gate=11.2)
    temple(s, 22.0)
    temple(s, -14.0)
    # propylon on the front: six Corinthian columns on a stepped base, an entablature and a pediment
    zp = 1.2
    s.step(-12.5, 12.5, HY - 6.0, HY + 2.2, -0.2, zp, 'marble')
    for k in (1, 2, 3):                                                   # steps up from the street and down into the court
        s.step(-12.5, 12.5, HY + 2.0, HY + 2.2 + 0.35 * (4 - k), -0.2, 0.3 * k, 'marble')
        s.step(-12.5, 12.5, HY - 6.0 - 0.35 * (4 - k), HY - 5.8, -0.2, 0.3 * k, 'marble')
    for k in (0, 1):                                                      # and on down to the street, which lies 0.3 m lower
        s.step(-12.5, 12.5, HY + 2.0, HY + 3.25 + 0.36 * (k + 1), -1.4 - 0.02 * k, -0.27 * k, 'marble')
    for i in range(6):
        column(s, -9.5 + i * 3.8, HY + 1.2, 1.2, 1.1, 11.0)
    s.gbox(-12.0, 12.0, HY - 0.2, HY + 2.4, 12.1, 14.4, 'marble')
    s.prism([(-12.3, 14.3), (12.3, 14.3), (0.0, 17.8)], HY - 0.2, HY + 2.4, ['tile'] * 3, 'marble', axis='y')
    # the gate chamber behind them: side walls, a front wall with three doorways, open to the court between two columns
    wall(s, -11.0, 11.0, zp - 0.1, 14.0, [(-7.4, -4.2, 5.6, False), (-1.9, 1.9, 7.6, False), (4.2, 7.4, 5.6, False)], HY - 1.45, HY - 0.15, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * 9.6, sx * 11.0))
        s.gbox(a, b, HY - 5.6, HY - 1.4, zp - 0.1, 12.4, 'marble')
        column(s, sx * 3.4, HY - 5.2, zp, 1.0, 10.2)
    s.gbox(-10.9, 10.9, HY - 5.9, HY - 4.5, 11.3, 12.6, 'marble')
    s.gbox(-11.2, 11.2, HY - 6.1, HY - 0.3, 12.5, 14.0, 'marble', top='tile')
    return s


def build_L1():
    s = Sink()
    F.footing(s, -HX, HX, -HY, HY, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - DEPTH), sx * (HX + 0.3)))
        s.gbox(a, b, -HY, HY, 0.0, 13.0, 'tufa')
    for sy in (-1, 1):
        a, b = sorted((sy * (HY - DEPTH), sy * (HY + 0.3)))
        s.gbox(-HX, HX, a, b, 0.0, 13.0, 'tufa')
    for yf in (22.0, -14.0):
        F.temple_l1(s, 8.5, yf, yf - 28.0, 3.0, CX_T, yf - 2.0, yf - 26.0, 8.0, 3.0, stair=2.6)
    s.gbox(-12.0, 12.0, HY - 7.0, HY + 2.4, 0.0, 14.4, 'marble')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
