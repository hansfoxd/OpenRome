"""lm-0188 Aedes Quirini: the Doric temple of Quirinus on the Quirinal, a double ring of columns in a walled court.

    blender --background --factory-startup --python models/lm-0188_aedes_quirini_build.py

Builds lm-0188_aedes_quirini_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court on the ground (Z = 0). +Y is the front, to the south-east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as H
import lm_precinct_common as W
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0188_aedes_quirini'
HX, HY, DEPTH = 26.0, 34.0, 5.0                             # the court with its covered walk
P, D, HC = 2.55, 0.95, 7.3                                  # 8 by 15 columns, 2.55 from axis to axis: 17.85 by 35.7 m
CX, Y1 = P * 3.5, 9.4
Y0 = Y1 - P * 14
TOP, ENT, RISE = 1.8, 1.7, 3.3


def ring(k):
    """The places of the outer (k = 0) or the inner (k = 1) ring of columns."""
    for i in range(k, 8 - k):
        for j in range(k, 15 - k):
            if i in (k, 7 - k) or j in (k, 14 - k):
                yield -CX + P * i, Y1 - P * j


def temple(s, fine=True):
    hx, yb, yf = CX + 1.1, Y0 - 1.1, Y1 + 1.1
    cella.box(s, -hx, hx, yb, yf, -1.5, TOP, 'travertine')
    z = TOP + HC
    if fine:
        cella.box(s, -hx - 0.2, hx + 0.2, yb - 0.2, yf + 0.2, -0.5, 0.45, 'marble')
        cella.box(s, -hx - 0.14, hx + 0.14, yb - 0.14, yf + 0.14, TOP - 0.35, TOP + 0.015, 'marble')
        Q.flight(s, 0, yf + 0.12, 0, hx - 1.0, 0.0, TOP, 'marble')
        for e in (-1, 1):
            cella.box(s, *sorted((e * (hx - 0.98), e * (hx - 0.1))), yf - 0.05, yf + 1.9, -0.5, TOP - 0.02, 'travertine')
        for k in (0, 1):
            for x, y in ring(k):
                W.doric(s, x, y, TOP + 0.01, D, HC - 0.01, 'marble', 'marble')
        cella.room(s, 5.0, Y0 + 2 * P + 0.4, Y1 - 2 * P - 0.6, TOP, z + 0.05, (2.4, 4.8), t=0.7, wall='marble', floor='marble', ceiling='timber', trim='marble', leaf='bronze_gilt', image='marble', throne='bronze_gilt', image_h=3.6)
        # the figure of Caesar that the senate put up here in 45 BC
        cella.box(s, -3.6, -2.5, -17.6, -16.5, TOP, TOP + 1.0, 'marble')
        cella.figure(s, -3.05, -17.05, TOP + 0.98, 2.0, 'bronze_gilt')
    else:
        cella.box(s, -5.0, 5.0, Y0 + 2 * P, Y1 - 2 * P, TOP - 0.1, z + 0.1, 'marble')
        for i in range(0, 8):
            for y in (Y0, Y1):
                cella.box(s, -CX + P * i - 0.4, -CX + P * i + 0.4, y - 0.4, y + 0.4, TOP - 0.1, z + 0.1, 'marble')
        for j in range(2, 14, 2):
            for e in (-1, 1):
                cella.box(s, e * CX - 0.4, e * CX + 0.4, Y1 - P * j - 0.4, Y1 - P * j + 0.4, TOP - 0.1, z + 0.1, 'marble')
        H._gable(s, CX + 1.25, Y0 - 1.25, Y1 + 1.25, z + ENT - 0.03, RISE, 'tile', 'marble')
        cella.box(s, -CX - 0.5, CX + 0.5, Y0 - 0.5, Y1 + 0.5, z, z + ENT, 'marble')
        return
    ze, zr, yg, ox = W.roof(s, CX, Y0, Y1, z, D, ENT, RISE, 'marble', 'tile', 'timber', gilt='bronze_gilt')
    for y, l in ((Y1, 1), (Y0, -1)):
        W.triglyphs(s, CX, y, z, D, ENT, 15, 'travertine', l)
    # the gable: Romulus and Remus watch the birds, Victory between them
    t = Turned(s, 0, yg + 0.01, 0)
    for x, h, kind, turn in ((0, 2.1, 'dress', 1), (1.9, 1.75, 'toga', 1), (-1.9, 1.75, 'toga', -1), (3.6, 1.45, 'soldier', 1), (-3.6, 1.45, 'soldier', -1)):
        R.person(t, x, ze + 0.12, h, 'marble', kind, turn)
    for x, zz, w in ((5.2, 0.55, 0.9), (6.3, 0.35, 0.8), (-5.2, 0.55, 0.9)):
        R.eagle(t, x, ze + zz, w, 'bronze_gilt')


def sundial(s, x, y):
    """The first sundial of Rome, a hollowed block on a pillar."""
    cella.box(s, x - 0.35, x + 0.35, y - 0.35, y + 0.35, -0.2, 1.15, 'travertine')
    s.prism([(y - 0.42, 1.13), (y + 0.42, 1.13), (y + 0.3, 1.75), (y - 0.42, 1.75)], x - 0.42, x + 0.42, 'marble', 'marble', axis='x')
    cella.box(s, x - 0.02, x + 0.02, y - 0.3, y + 0.22, 1.74, 1.79, 'bronze_gilt')


def build_L0():
    s = Sink()
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, 'travertine')
    W.walk(s, HX, HY, DEPTH, 0.6, 4.7, 3.24, 6.9, wall='tufa', shaft='marble', trim='marble', gate=(2.0, 4.2))
    W.porch(s, HY, 3.4, 0.55, 4.7, 1.5, 'marble', 'marble', 'tile')
    temple(s)
    H.altar(s, 0, 17.6, 2.6, 1.4, 1.25, 'marble')
    sundial(s, 11.5, 16.0)
    cella.box(s, -12.2, -10.8, 15.4, 16.6, -0.2, 0.25, 'travertine')        # the old gift of the praetor Aemilius
    cella.box(s, -12.0, -11.0, 15.55, 16.45, 0.23, 1.25, 'travertine')
    cella.box(s, -12.08, -10.92, 15.47, 16.53, 1.23, 1.4, 'travertine')
    cella.figure(s, -11.5, 16.0, 1.38, 1.5, 'bronze_gilt')
    return s


def build_L1():
    s = Sink()
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, 'travertine')
    W.walk(s, HX, HY, DEPTH, 0.6, 4.7, 3.24, 6.9, wall='tufa', shaft='marble', trim='marble', fine=False)
    temple(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 22000, NAME + '_L1': 900})
