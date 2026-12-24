"""lm-0074 Saepta Iulia: the great voting enclosure of the Campus Martius, 310 by 120 m, begun by Caesar, dedicated by Agrippa
in 26 BC, rebuilt by Domitian and Hadrian.

    blender --background --factory-startup --python models/lm-0074_saepta_iulia_build.py

Builds lm-0074_saepta_iulia_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the floor on the ground (Z = 0). The long axis is Y; +Y is the north lobby, the south end joins the Diribitorium.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
import lm_baths_common as B
from lm_common import Sink, column, wall

NAME = 'lm-0074_saepta_iulia'
HX, HY = 60.0, 155.0        # outer faces 120 by 310 (Wikipedia)
DEPTH = 14.0                # portico depth (est)
H, D, PITCH = 8.0, 1.0, 5.5


def saepta(s):
    F.footing(s, -HX - 0.5, HX + 0.5, -HY - 0.5, HY + 0.5, 'travertine')
    # four porticoes of travertine columns (the 1.7 m piers found under Palazzo Doria are read as an upper arcade, not modelled)
    B.peristyle(s, 0.0, 0.0, HX - DEPTH, HY - DEPTH, DEPTH, d=D, h=H, pitch=PITCH, wall_h=H + 4.0, shaft='travertine', floor_in=0.1, gate=11.5)
    # north lobby: a gate block on the axis, with a pedimented front
    wall(s, -12.0, 12.0, 0.0, 14.0, [(-6.9, -3.9, 5.6, False), (-1.8, 1.8, 7.4, False), (3.9, 6.9, 5.6, False)], HY - 3.0, HY + 0.4, 'travertine')
    s.gbox(-12.0, 12.0, HY - 7.6, HY - 2.9, 10.6, 11.4, 'travertine', top='tile')            # the porch behind it
    for x in (-8.0, -2.7, 2.7, 8.0):
        column(s, x, HY - 0.2, 0.0, 1.2, 9.5, shaft='marble')
    s.gbox(-9.5, 9.5, HY - 1.2, HY + 1.0, 9.4, 11.0, 'marble')
    s.prism([(-9.8, 10.9), (9.8, 10.9), (0.0, 14.0)], HY - 1.2, HY + 1.0, ['tile'] * 3, 'marble', axis='y')
    # south end: the broad corridor to the Diribitorium, a lower block across the end
    s.gbox(-14.0, 14.0, -HY - 1.0, -HY + 4.0, 0.0, 12.0, 'travertine')
    # the voting pens: two long rows of low rails in the court (est)
    for sx in (-1, 1):
        a, b = sorted((sx * 12.0, sx * 14.0))
        s.gbox(a, b, -110.0, 110.0, 0.0, 1.0, 'travertine')


def build_L0():
    s = Sink()
    saepta(s)
    return s


def build_L1():
    s = Sink()
    F.footing(s, -HX - 0.5, HX + 0.5, -HY - 0.5, HY + 0.5, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - DEPTH), sx * (HX + 0.3)))
        s.gbox(a, b, -HY, HY, 0.0, H + 4.0, 'travertine')
    for sy in (-1, 1):
        a, b = sorted((sy * (HY - DEPTH), sy * (HY + 0.3)))
        s.gbox(-HX, HX, a, b, 0.0, H + 4.0, 'travertine')
    s.gbox(-12.0, 12.0, HY - 3.0, HY + 1.0, 0.0, 14.0, 'marble')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
