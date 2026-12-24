"""lm-0189 Templum Gentis Flaviae: the round tomb temple of the Flavian emperors in its court on the Quirinal.

    blender --background --factory-startup --python models/lm-0189_templum_gentis_flaviae_build.py

Builds lm-0189_templum_gentis_flaviae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the court on the ground (Z = 0). +Y is the front, to the south-east.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as H
import lm_precinct_common as W
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0189_templum_gentis_flaviae'
HX, HY, DEPTH = 31.0, 33.0, 5.0
YC, RT, TOP, ZW = -13.0, 10.6, 2.4, 13.6                    # the round hall: middle, radius, floor, top of the wall
PX, YP = 7.6, 2.4                                           # the porch: half width and front row of columns
D, HC, ENT, RISE = 0.95, 8.6, 1.7, 3.0
YA, AX, AY, AH = 17.0, 5.4, 5.0, 4.0                        # the altar court before the temple


def dome(s, sides, fine=True):
    prof = [(RT + 0.35, ZW - 0.6), (RT + 0.35, ZW)]
    for r, z in ((10.0, 0.75), (9.1, 1.5)):                 # two steps, then the cap
        prof += [(r + 0.75, ZW + z - 0.75 + 0.01), (r, ZW + z - 0.75 + 0.01), (r, ZW + z)][1:]
    R0, H0 = 9.1, 5.2
    m = 6 if fine else 3
    prof += [(R0 * math.cos(math.pi / 2 * i / m), ZW + 1.5 + H0 * math.sin(math.pi / 2 * i / m)) for i in range(1, m)]
    prof += [(0.0, ZW + 1.5 + H0), (0.0, ZW - 0.6)]
    mats = ['marble'] * 6 + ['tile'] * (len(prof) - 6)
    K.revolve(s, prof, mats, sides=sides, cy=YC)
    cella.drum(s, 0, YC, 0.7, 0.35, ZW + 6.6, ZW + 7.7, 'bronze_gilt', 8)


def hall(s):
    K.revolve(s, [(0, -1.5), (RT + 1.0, -1.5), (RT + 1.0, 0.5), (RT + 0.7, 0.5), (RT + 0.7, TOP - 0.35), (RT + 0.95, TOP - 0.35), (RT + 0.95, TOP), (0, TOP)], 'travertine', sides=28, cy=YC)
    cella.round_room(s, 0, YC, RT, TOP, ZW - 0.05, (2.8, 6.0), t=1.3, wall='marble', floor='marble_giallo', ceiling='bronze_gilt', trim='marble', leaf='bronze_gilt', image='marble', throne='bronze_gilt', image_h=3.8, n=28)
    for i in range(8):                                      # flat columns inside, urns of the family between them
        a = math.radians(40 + 40 * i)
        t = Turned(s, 8.55 * math.sin(a), YC + 8.55 * math.cos(a), 180 - math.degrees(a))
        if i in (3, 4):
            continue
        cella.box(t, -0.6, 0.6, -0.45, 0.45, TOP + 0.02, TOP + 1.15, 'marble')
        cella.drum(t, 0, 0, 0.16, 0.36, TOP + 1.13, TOP + 1.6, 'bronze_gilt', 8)
        cella.drum(t, 0, 0, 0.36, 0.08, TOP + 1.58, TOP + 1.95, 'bronze_gilt', 8)
    for i in range(9):
        a = math.radians(20 + 40 * i)
        if i == 4:
            continue
        Q.small_column(s, 8.35 * math.sin(a), YC + 8.35 * math.cos(a), TOP + 0.04, 0.6, 7.6, 'marble_giallo', 'marble')
    K.revolve(s, [(7.7, TOP + 7.6), (9.4, TOP + 7.6), (9.4, TOP + 8.3), (7.7, TOP + 8.3)], 'marble', sides=28, cy=YC)
    dome(s, 28)


def porch(s):
    hx, yb, yf = PX + 1.0, YC + 6.0, YP + 1.0
    cella.box(s, -hx, hx, yb, yf, -1.5, TOP + 0.01, 'travertine')
    cella.box(s, -hx - 0.15, hx + 0.15, -1.0, yf + 0.15, TOP - 0.35, TOP + 0.02, 'marble')
    Q.flight(s, 0, yf + 0.13, 0, hx - 1.0, 0.0, TOP, 'marble')
    for e in (-1, 1):
        cella.box(s, *sorted((e * (hx - 0.98), e * (hx - 0.05))), yf - 0.05, yf + 2.4, -0.5, TOP - 0.02, 'travertine')
        cella.box(s, *sorted((e * (hx - 1.05), e * (hx + 0.03))), yf + 0.02, yf + 2.46, TOP - 0.2, TOP, 'marble')
        H._column(s, e * PX, YP - 3.04, TOP + 0.01, D, HC, 'marble', 'marble', 8)
    for i in range(6):
        H._column(s, -PX + 3.04 * i, YP, TOP + 0.01, D, HC, 'marble', 'marble', 8)
    z = TOP + HC
    W.roof(s, PX, YC + 7.4, YP, z, D, ENT, RISE, 'marble', 'tile', 'timber', gilt='bronze_gilt')
    t = Turned(s, 0, YP + D * 0.525 + 0.76, 0)
    for x, h, kind, turn in ((0, 1.9, 'toga', 1), (1.7, 1.5, 'toga', -1), (-1.7, 1.5, 'dress', 1), (3.4, 1.42, 'dress', -1), (-3.4, 1.42, 'toga', 1)):
        R.person(t, x, z + ENT + 0.12, h, 'marble', kind, turn)


def altar_court(s):
    """A small walled court with an altar; men stand before palm trees that carry the beam."""
    C.wall(W._Moved(s, 0, YA), -AX, AX, -0.3, AH, [(-1.5, 1.5, 3.3, False)], AY - 0.5, AY, 'marble')
    C.wall(W._Moved(s, 0, YA), -AX, AX, -0.3, AH, [(-1.5, 1.5, 3.3, False)], -AY, -AY + 0.5, 'marble')
    for e in (-1, 1):
        cella.box(s, *sorted((e * AX, e * (AX - 0.5))), YA - AY + 0.02, YA + AY - 0.02, -0.3, AH, 'marble')
        t = Turned(s, e * AX, YA, -90 * e)                  # the two reliefs: a sacrifice, and Vespasian's return
        R.field(t, -4.3, 4.3, 0.9, 3.4, 'marble')
        for i in range(8):
            R.person(t, -3.6 + 1.03 * i, 1.0, 1.95 if i != 4 else 2.15, 'marble', ('toga', 'toga', 'soldier', 'dress', 'toga', 'genius', 'toga', 'soldier')[(i + (e > 0)) % 8], -1 if i > 4 else 1, y=0.1)
    Q.frame(s, AX + 0.35, AY + 0.75, 1.35, AH - 0.02, AH + 0.75, 'marble', cy=YA)
    Q.frame(s, AX + 0.55, AY + 0.95, 1.55, AH + 0.73, AH + 1.0, 'marble', cy=YA)
    for face, y in ((0, YA + AY), (180, YA - AY)):
        for x in (-4.6, -2.3, 2.3, 4.6):
            t = Turned(s, x, y, face)
            cella.box(t, -0.45, 0.45, 0.05, 0.78, -0.3, 0.5, 'marble')
            cella.drum(t, 0, 0.3, 0.2, 0.15, 0.48, 3.5, 'marble', 7)
            cella.drum(t, 0, 0.3, 0.17, 0.5, 3.45, AH, 'marble', 8)
            R.person(t, 0, 0.48, 2.35, 'marble', 'captive', 1 if x > 0 else -1, y=0.5)
    H.altar(s, 0, YA, 2.0, 1.4, 1.3, 'marble')


def build_L0():
    s = Sink()
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, 'travertine')
    W.walk(s, HX, HY, DEPTH, 0.65, 5.2, 3.6, 7.4, wall='travertine', shaft='marble_giallo', trim='marble', gate=(2.4, 4.6))
    W.porch(s, HY, 3.9, 0.6, 5.2, 1.7, 'marble_giallo', 'marble', 'tile')
    hall(s)
    porch(s)
    altar_court(s)
    return s


def build_L1():
    s = Sink()
    s.box(-HX + 0.3, HX - 0.3, -HY + 0.3, HY - 0.3, -1.0, 0.0, 'travertine')
    W.walk(s, HX, HY, DEPTH, 0.65, 5.2, 3.6, 7.4, wall='travertine', shaft='marble_giallo', trim='marble', fine=False)
    cella.drum(s, 0, YC, RT, RT, -1.0, ZW, 'marble', 14)
    dome(s, 14, False)
    cella.box(s, -PX - 1.0, PX + 1.0, YC + 6, YP + 1.0, -1.0, TOP, 'travertine')
    for i in range(6):
        x = -PX + 3.04 * i
        cella.box(s, x - 0.4, x + 0.4, YP - 0.4, YP + 0.4, TOP - 0.1, TOP + HC + 0.1, 'marble')
    cella.box(s, -PX - 0.5, PX + 0.5, YC + 7.4, YP + 0.5, TOP + HC, TOP + HC + ENT, 'marble')
    H._gable(s, PX + 1.2, YC + 7, YP + 1.2, TOP + HC + ENT - 0.03, RISE, 'tile', 'marble')
    Q.frame(s, AX + 0.5, AY + 0.9, 1.4, 0.0, AH + 1.0, 'marble', cy=YA, faces='oit')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 24000, NAME + '_L1': 1200})
