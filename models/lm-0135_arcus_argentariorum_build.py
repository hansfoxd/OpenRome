"""lm-0135 Arcus Argentariorum (Arch of the Moneychangers): the marble gate with a flat lintel that the bankers and cattle dealers of
the Forum Boarium set up to Septimius Severus and his house in AD 204, as it stood in AD 210.

    blender --background --factory-startup --python models/lm-0135_arcus_argentariorum_build.py

Builds lm-0135_arcus_argentariorum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the opening on the ground (Z = 0). +Y is the front with the inscription, which faces south (heading 180).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0135_arcus_argentariorum'
OPEN = 1.65                # half the opening of 3.30 m
PIER, DEEP = 1.30, 1.05    # width of a pier; half its depth (est)
BASE = 1.75                # height of the plain travertine foot
SPRING = 5.0               # underside of the lintel
TOP = 6.9                  # height as built
CX = OPEN + PIER / 2       # axis of a pier


def pier(s, sx):
    a, b = CX - PIER / 2, CX + PIER / 2
    x0, x1 = sorted((sx * a, sx * b))
    s.box(x0 - 0.22, x1 + 0.22, -DEEP - 0.22, DEEP + 0.22, -1.0, 0.25, 'travertine')
    s.box(x0 - 0.1, x1 + 0.1, -DEEP - 0.1, DEEP + 0.1, 0.2, BASE, 'travertine')
    s.box(x0, x1, -DEEP, DEEP, BASE - 0.05, SPRING + 0.1, 'marble')
    s.box(x0 - 0.07, x1 + 0.07, -DEEP - 0.07, DEEP + 0.07, BASE, BASE + 0.16, 'marble')
    for x in (x0, x1):                                                 # pilasters at the four corners, with gilded capitals
        for y in (-DEEP, DEEP):
            s.box(x - 0.09 if x == x0 else x - 0.13, x + 0.13 if x == x0 else x + 0.09, y - (0.09 if y < 0 else 0.13), y + (0.13 if y < 0 else 0.09), BASE + 0.1, SPRING - 0.36, 'marble')
            s.box(x - 0.15 if x == x0 else x - 0.17, x + 0.17 if x == x0 else x + 0.15, y - (0.15 if y < 0 else 0.17), y + (0.17 if y < 0 else 0.15), SPRING - 0.4, SPRING - 0.02, 'bronze_gilt')
    w = PIER / 2 - 0.27
    for y, deg in ((DEEP, 0), (-DEEP, 180)):                           # front and back: soldiers over captives
        t = Turned(s, sx * CX, y, deg)
        R.field(t, -w, w, 2.55, 4.42, 'painted_blue')
        R.person(t, -0.16, 2.57, 1.55, 'marble', 'soldier', turn=-1)
        R.person(t, 0.2, 2.57, 1.4, 'marble', 'captive', turn=1)
        R.field(t, -w, w, 2.05, 2.32, 'painted_blue', w=0.05)
        for i in range(4):                                             # the tools of sacrifice, as a row of bosses
            R.box(t, -w + 0.06 + i * 0.19, -w + 0.16 + i * 0.19, 0.0, 0.09, 2.1, 2.27, 'marble')
    t = Turned(s, sx * (CX + PIER / 2), 0, -90 * sx)                   # outer side: a driver with his ox
    d = DEEP - 0.27
    R.field(t, -d, d, 2.55, 4.42, 'painted_blue')
    R.person(t, -0.35, 2.57, 1.5, 'marble', 'captive', turn=1)
    R.person(t, 0.4, 2.57, 1.45, 'marble', 'soldier', turn=1)
    t = Turned(s, sx * (CX - PIER / 2), 0, 90 * sx)                    # in the passage: the imperial house at sacrifice
    R.field(t, -d, d, 2.55, 4.42, 'painted_blue')
    if sx > 0:      # west: Caracalla alone. Plautianus fell in 205 and Plautilla was banished; their places are chiselled rough
        R.person(t, -0.45, 2.57, 1.62, 'marble', 'toga', turn=1)
        for x in (0.12, 0.5):
            R.box(t, x - 0.15, x + 0.15, -0.02, 0.05, 2.6, 4.1, 'travertine')
    else:           # east: Severus, Julia Domna and Geta, who was cut out only after AD 211
        R.person(t, -0.42, 2.57, 1.62, 'marble', 'toga', turn=1)
        R.person(t, 0.1, 2.57, 1.55, 'marble', 'dress', turn=-1)
        R.person(t, 0.54, 2.57, 1.35, 'marble', 'toga', turn=-1)
    R.box(t, -0.12, 0.08, 0.0, 0.2, 2.57, 3.1, 'marble')      # the tripod
    R.field(t, -d, d, 2.05, 2.32, 'painted_blue', w=0.05)
    for i in range(6):
        R.box(t, -d + 0.06 + i * 0.25, -d + 0.2 + i * 0.25, 0.0, 0.09, 2.1, 2.27, 'marble')


def build_L0():
    s = Sink()
    for sx in (-1, 1):
        pier(s, sx)
    X = CX + PIER / 2
    s.box(-X, X, -DEEP, DEEP, SPRING, TOP - 0.45, 'marble')                                        # lintel
    s.box(-X - 0.08, X + 0.08, -DEEP - 0.08, DEEP + 0.08, SPRING + 0.02, SPRING + 0.14, 'marble')  # its lower fillet
    for i, (d, z) in enumerate(((0.12, TOP - 0.48), (0.26, TOP - 0.34), (0.4, TOP - 0.2))):          # cornice
        s.box(-X - d, X + d, -DEEP - d, DEEP + d, z, z + 0.16 if i < 2 else TOP, 'marble')
    for i in range(5):                                                                              # coffers under the lintel, gilded
        x = -1.3 + 0.65 * i
        for y in (-0.45, 0.45):
            s.poly([(x - 0.24, y - 0.33, SPRING - 0.012), (x + 0.24, y - 0.33, SPRING - 0.012), (x + 0.24, y + 0.33, SPRING - 0.012), (x - 0.24, y + 0.33, SPRING - 0.012)], (0, 0, -1), 'painted_blue')
            s.box(x - 0.08, x + 0.08, y - 0.08, y + 0.08, SPRING - 0.06, SPRING + 0.05, 'bronze_gilt')
    s.box(-1.6, 1.6, -0.5, 0.5, TOP - 0.05, TOP + 0.35, 'marble')                                   # the imperial family in gilded bronze (est)
    for x, h in ((-1.15, 1.6), (-0.4, 1.8), (0.4, 1.7), (1.15, 1.5)):
        cella.figure(s, x, 0.0, TOP + 0.33, h, 'bronze_gilt')
    t = Turned(s, 0, DEEP, 0)
    for sx, kind in ((1, 'hero'), (-1, 'genius')):                                                  # Hercules and the Genius beside the text
        u0, u1 = sorted((sx * 2.0, sx * 2.72))
        R.field(t, u0, u1, SPRING + 0.24, TOP - 0.62, 'painted_blue', w=0.07)
        R.person(t, sx * 2.36, SPRING + 0.25, 0.98, 'marble', kind, turn=-sx)
    return s


def build_L1():
    s = Sink()
    X = CX + PIER / 2
    for sx in (-1, 1):
        x0, x1 = sorted((sx * OPEN, sx * X))
        s.box(x0 - 0.1, x1 + 0.1, -DEEP - 0.1, DEEP + 0.1, -1.0, BASE, 'travertine')
        s.box(x0, x1, -DEEP, DEEP, BASE - 0.05, SPRING + 0.1, 'marble')
    s.box(-X, X, -DEEP, DEEP, SPRING, TOP - 0.45, 'marble')
    s.box(-X - 0.3, X + 0.3, -DEEP - 0.3, DEEP + 0.3, TOP - 0.48, TOP, 'marble')
    s.box(-1.5, 1.5, -0.25, 0.25, TOP - 0.05, TOP + 1.7, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
