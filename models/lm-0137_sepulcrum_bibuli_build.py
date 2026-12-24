"""lm-0137 Sepulcrum Bibuli: the tomb of Gaius Publicius Bibulus at the foot of the Capitol by the Via Lata, as in AD 210.

    blender --background --factory-startup --python models/lm-0137_sepulcrum_bibuli_build.py

Builds lm-0137_sepulcrum_bibuli_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the plan on the ground (Z = 0). +Y is the front on the street.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
from lm_common import Sink, Turned, wall

NAME = 'lm-0137_sepulcrum_bibuli'
HX, HY = 3.25, 2.9
ZB, ZE, ZT = 3.9, 9.0, 10.6                                 # base, capitals of the pilasters, top of the attic
STONE, BASE, DARK = 'travertine', 'tufa', 'basalt_dark'


def body(s):
    s.box(-HX, HX, -HY, HY, -2.5, ZB, BASE)
    s.box(-HX - 0.15, HX + 0.15, -HY - 0.15, HY + 0.15, -2.5, 0.35, STONE)
    s.box(-HX - 0.14, HX + 0.14, -HY - 0.14, HY + 0.14, ZB - 0.3, ZB + 0.02, STONE)


def build_L0():
    s = Sink()
    body(s)
    z0 = ZB
    x = HX - 0.2
    wall(s, -x, x, z0, ZE, [(-0.75, 0.75, 7.4, False)], HY - 0.95, HY - 0.32, STONE)          # the front with its niche
    s.box(-x, x, -HY + 0.2, HY - 1.75, z0, ZE, STONE)
    for e in (-1, 1):
        s.box(*sorted((e * (x - 0.9), e * (x - 0.01))), HY - 1.8, HY - 0.9, z0, ZE - 0.02, STONE)
    s.box(-x + 0.8, x - 0.8, HY - 1.8, HY - 0.9, z0 - 0.02, z0 + 0.3, STONE)
    s.box(-x + 0.8, x - 0.8, HY - 1.8, HY - 0.9, 7.6, ZE - 0.03, STONE)
    cella.figure(Turned(s, 0, HY - 1.3, 0), 0, 0, z0 + 0.28, 2.6, 'marble')
    for e in (-1, 1):
        for a in (1.1, 2.55):                               # four Tuscan pilasters, tapering
            c, w = e * a if a < 2 else e * (x - 0.28), 0.28
            s.prism([(c - w, z0), (c + w, z0), (c + w * 0.86, ZE - 0.2), (c - w * 0.86, ZE - 0.2)], HY - 0.4, HY - 0.2, STONE, STONE, axis='y')
            s.box(c - w - 0.07, c + w + 0.07, HY - 0.4, HY - 0.12, z0, z0 + 0.25, STONE)
            s.box(c - w - 0.05, c + w + 0.05, HY - 0.4, HY - 0.13, ZE - 0.3, ZE, STONE)
        c = e * 1.85                                        # framed panels between them
        s.box(c - 0.38, c + 0.38, HY - 0.4, HY - 0.25, 6.7, 7.6, STONE)
        s.box(c - 0.28, c + 0.28, HY - 0.27, HY - 0.235, 6.8, 7.5, 'marble')
    s.box(-0.95, 0.95, HY - 0.4, HY - 0.2, 7.38, 7.62, STONE)
    s.box(-HX, HX, -HY, HY - 0.1, ZE - 0.02, ZE + 0.35, STONE)
    s.box(-HX + 0.08, HX - 0.08, -HY + 0.08, HY - 0.2, ZE + 0.33, ZE + 1.0, STONE)
    n = 8                                                   # garlands between skulls of oxen, a rosette in each
    for i in range(n + 1):
        c = -HX + 0.35 + (2 * HX - 0.7) * i / n
        s.prism([(c - 0.12, ZE + 0.86), (c - 0.05, ZE + 0.45), (c + 0.05, ZE + 0.45), (c + 0.12, ZE + 0.86)], HY - 0.23, HY - 0.1, 'marble', 'marble', axis='y')
        if i < n:
            m, h = c + (HX - 0.35) / n, (HX - 0.35) / n - 0.12
            s.prism([(m - h, ZE + 0.8), (m - h * 0.5, ZE + 0.55), (m, ZE + 0.46), (m + h * 0.5, ZE + 0.55), (m + h, ZE + 0.8),
                     (m + h * 0.45, ZE + 0.68), (m, ZE + 0.6), (m - h * 0.45, ZE + 0.68)], HY - 0.23, HY - 0.12, 'marble', 'marble', axis='y')
            s.box(m - 0.07, m + 0.07, HY - 0.23, HY - 0.13, ZE + 0.72, ZE + 0.86, 'marble')
    s.box(-HX - 0.25, HX + 0.25, -HY - 0.25, HY + 0.1, ZE + 0.98, ZE + 1.25, STONE)
    s.box(-HX + 0.1, HX - 0.1, -HY + 0.1, HY - 0.25, ZE + 1.23, ZT, STONE)
    s.box(-HX, HX, -HY, HY - 0.15, ZT - 0.02, ZT + 0.2, STONE)
    return s


def build_L1():
    s = Sink()
    body(s)
    x = HX - 0.2
    s.box(-x, x, -HY + 0.2, HY - 0.32, ZB, ZE + 1.0, STONE)
    s.box(-0.75, 0.75, HY - 0.35, HY - 0.29, ZB, 7.4, DARK)
    s.box(-HX - 0.25, HX + 0.25, -HY - 0.25, HY + 0.1, ZE + 0.98, ZE + 1.25, STONE)
    s.box(-HX, HX, -HY, HY - 0.15, ZE + 1.24, ZT + 0.2, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 4000, NAME + '_L1': 400})
