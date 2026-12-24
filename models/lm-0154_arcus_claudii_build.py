"""lm-0154 Arcus Claudii: the arch of AD 51 for the conquest of Britain, which carried the Aqua Virgo over the Via Lata.

    blender --background --factory-startup --python models/lm-0154_arcus_claudii_build.py

Builds lm-0154_arcus_claudii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the passage on the ground (Z = 0). +Y is the north face, towards travellers coming in on the Via Flaminia; the
aqueduct runs along X and ends in the two short sides.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_figures as G
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0154_arcus_claudii'
OPEN = 2.6                                 # half the passage
SPRING = 4.9                               # its crown at 7.5
HX, HY = 7.0, 2.3                          # half length and half depth of the body
PLINTH, COL = 2.5, 7.4                     # pedestals and columns
ENT = PLINTH + COL                         # foot of the entablature
ATTIC = ENT + 1.75
TOP = ATTIC + 4.45
AXES = (3.55, 6.2)                         # the pair of columns on each side of the passage
D = 0.78                                   # columns of yellow Numidian marble
YC = HY + 0.62                             # their distance from the middle


def face(s, deg):
    """One long face: four columns on pedestals, reliefs between them and beside the inscription."""
    t = Turned(s, 0, 0, deg)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (AXES[0] - 0.68), sx * (AXES[1] + 0.68)))
        R.box(t, x0, x1, HY - 0.3, YC + 0.66, -1.0, 0.3, 'travertine')                             # one foot under each pair
        for x in AXES:
            x *= sx
            R.box(t, x - 0.55, x + 0.55, HY - 0.2, YC + 0.54, 0.25, PLINTH, 'marble')
            R.box(t, x - 0.63, x + 0.63, HY - 0.2, YC + 0.62, 0.28, 0.55, 'marble')
            R.box(t, x - 0.64, x + 0.64, HY - 0.2, YC + 0.63, PLINTH - 0.22, PLINTH + 0.02, 'marble')
            cella.drum(t, x, YC, 0.56, 0.46, PLINTH, PLINTH + 0.3, 'marble', 10)
            cella.drum(t, x, YC, D / 2, D / 2 * 0.87, PLINTH + 0.28, ENT - 0.85, 'marble_giallo', 10)
            cella.drum(t, x, YC, 0.36, 0.56, ENT - 0.88, ENT - 0.16, 'marble', 8)                  # capital
            R.box(t, x - 0.52, x + 0.52, YC - 0.52, YC + 0.52, ENT - 0.18, ENT + 0.02, 'marble')
            R.box(t, x - 0.36, x + 0.36, HY - 0.05, HY + 0.12, PLINTH, ENT + 0.02, 'marble')       # pilaster behind
            R.box(t, x - 0.46, x + 0.46, HY - 0.1, YC + 0.44, ENT, ENT + 1.12, 'marble')           # the entablature steps out over it
            R.box(t, x - 0.62, x + 0.62, HY - 0.1, YC + 0.6, ENT + 1.1, ENT + 1.42, 'marble')
            R.box(t, x - 0.76, x + 0.76, HY - 0.1, YC + 0.74, ENT + 1.4, ATTIC, 'marble')
            R.box(t, x - 0.4, x + 0.4, HY - 0.6, YC + 0.3, ATTIC - 0.02, ATTIC + 0.35, 'marble')   # foot of a captive in the round
            q = Turned(t, x, YC - 0.12, 0)
            R.person(q, 0, ATTIC + 0.33, 2.15, 'marble', 'captive', turn=sx, y=0.0)
        c = sx * (AXES[0] + AXES[1]) / 2
        q = Turned(t, c, HY, 0)                                                                   # Romans against Britons
        R.field(q, -0.72, 0.72, PLINTH + 0.55, PLINTH + 2.95, 'painted_blue')
        R.person(q, -0.3 * sx, PLINTH + 0.58, 2.1, 'marble', 'soldier', turn=sx)
        R.person(q, 0.34 * sx, PLINTH + 0.58, 1.75, 'marble', 'captive', turn=-sx)
        R.field(q, -0.72, 0.72, PLINTH + 3.6, PLINTH + 5.7, 'painted_blue')
        R.horseman(q, -0.05 * sx, PLINTH + 3.62, 1.75, 'marble', turn=sx)
        q = Turned(t, sx * 4.92, HY - 0.25, 0)                                                    # attic: ships and arms from the Ocean
        R.field(q, -0.92, 0.92, ATTIC + 0.75, ATTIC + 3.35, 'painted_blue')
        R.trophy(q, 0.0, ATTIC + 0.78, 2.35, 'marble', 'bronze_gilt')
    R.box(t, -0.34, 0.34, HY - 0.3, HY + 0.34, SPRING + OPEN - 0.12, ENT + 0.02, 'marble')          # keystone
    for i in range(16):                                                                           # the arch's moulded ring
        a, b = math.pi * i / 16, math.pi * (i + 1) / 16
        P = lambda r, w, y: (r * math.cos(w), y, SPRING + r * math.sin(w))
        r0, r1, y = OPEN + 0.01, OPEN + 0.62, HY + 0.12
        t.poly([P(r0, a, y), P(r1, a, y), P(r1, b, y), P(r0, b, y)], (0, 1, 0), 'marble')
        m = (a + b) / 2
        t.poly([P(r1, a, y), P(r1, a, HY - 0.05), P(r1, b, HY - 0.05), P(r1, b, y)], (math.cos(m), 0, math.sin(m)), 'marble')
        t.poly([P(r0, a, y), P(r0, a, HY - 0.05), P(r0, b, HY - 0.05), P(r0, b, y)], (-math.cos(m), 0, -math.sin(m)), 'marble')
    for sx in (-1, 1):                                                                            # Victories in the corners over the arch
        a, b = sorted((sx * (OPEN - 0.02), sx * (OPEN + 0.72)))
        R.box(t, a, b, HY - 0.05, HY + 0.2, SPRING - 0.3, SPRING + 0.03, 'marble')
        L = lambda p, q, rp, rq, m='marble': G.limb(t, (sx * p[0], HY + 0.05, p[1]), (sx * q[0], HY + 0.05, q[1]), rp, rq, m, 5)
        L((2.75, SPRING + 2.05), (2.15, SPRING + 2.72), 0.2, 0.15)
        L((2.12, SPRING + 2.75), (1.98, SPRING + 2.98), 0.1, 0.09)
        L((2.15, SPRING + 2.7), (1.35, SPRING + 2.92), 0.06, 0.04)
        L((2.35, SPRING + 2.6), (2.85, SPRING + 3.05), 0.13, 0.03)
    R.box(t, -3.3, 3.3, HY - 0.3, HY - 0.12, ATTIC + 0.45, ATTIC + 3.72, 'marble')                  # frame of the inscription
    R.box(t, -3.12, 3.12, HY - 0.3, HY - 0.07, ATTIC + 0.6, ATTIC + 3.57, 'marble')


def body(s, fine=True):
    sec = [(-HX, -1.0), (-OPEN, -1.0), (-OPEN, SPRING)]
    n = 16 if fine else 6
    sec += [(-OPEN * math.cos(math.pi * i / n), SPRING + OPEN * math.sin(math.pi * i / n)) for i in range(1, n)]
    sec += [(OPEN, SPRING), (OPEN, -1.0), (HX, -1.0), (HX, ENT + 0.1), (-HX, ENT + 0.1)]
    s.prism(sec, -HY, HY, 'marble', 'marble')
    b = lambda dx, z0, z1, m='marble': s.box(-HX - dx, HX + dx, -HY - dx, HY + dx, z0, z1, m)
    b(0.06, ENT, ENT + 1.12)
    if fine:
        b(0.24, ENT + 1.1, ENT + 1.42)
    b(0.42, ENT + 1.4, ATTIC)
    s.box(-HX + 0.25, HX - 0.25, -HY + 0.25, HY - 0.25, ATTIC - 0.05, TOP - 0.3, 'marble')
    if fine:
        s.box(-HX + 0.1, HX - 0.1, -HY + 0.1, HY - 0.1, ATTIC - 0.02, ATTIC + 0.3, 'marble')
        s.box(-HX + 0.05, HX - 0.05, -HY + 0.05, HY - 0.05, TOP - 0.55, TOP - 0.25, 'marble')
    s.box(-HX - 0.15, HX + 0.15, -HY - 0.15, HY + 0.15, TOP - 0.3, TOP, 'marble')


def build_L0():
    s = Sink()
    body(s)
    for sx in (-1, 1):
        for x0, z0, z1 in ((0.22, -1.0, 0.3), (0.12, 0.25, 0.6), (0.1, PLINTH - 0.2, PLINTH + 0.05)):     # foot and dado of the piers
            a, b = sorted((sx * (OPEN - x0 * 0.6), sx * (HX + x0)))
            s.box(a, b, -HY - x0, HY + x0, z0, z1, 'travertine' if z0 < 0 else 'marble')
        t = Turned(s, sx * OPEN, 0, 90 * sx)                                                              # in the passage
        R.field(t, -1.75, 1.75, PLINTH + 0.35, SPRING - 0.55, 'painted_blue')
        for i, k in enumerate(('soldier', 'toga', 'captive', 'captive')):
            R.person(t, -1.2 + 0.8 * i, PLINTH + 0.37, 1.5, 'marble', k, turn=-1 if i < 2 else 1)
        a, b = sorted((sx * (OPEN - 0.14), sx * (OPEN + 0.5)))
        s.box(a, b, -HY - 0.03, HY + 0.03, SPRING - 0.31, SPRING + 0.02, 'marble')
    for i in range(1, 7):                                                                                 # gilded roses in the vault
        a = math.pi * (i + 0.0) / 7
        for y in (-1.4, 0.0, 1.4):
            t = OPEN - 0.05
            x, z = t * math.cos(a), SPRING + t * math.sin(a)
            u = (-math.sin(a), math.cos(a))
            q = lambda e, f, d: (x + u[0] * e - math.cos(a) * d, y + f, z + u[1] * e - math.sin(a) * d)
            s.poly([q(-0.3, -0.3, 0.0), q(0.3, -0.3, 0.0), q(0.3, 0.3, 0.0), q(-0.3, 0.3, 0.0)], (-math.cos(a), 0, -math.sin(a)), 'painted_blue')
            s.poly([q(-0.13, -0.13, 0.03), q(0.13, -0.13, 0.03), q(0.13, 0.13, 0.03), q(-0.13, 0.13, 0.03)], (-math.cos(a), 0, -math.sin(a)), 'bronze_gilt')
    face(s, 0)
    face(s, 180)
    s.box(-1.4, 1.4, -1.7, 1.7, TOP - 0.05, TOP + 0.75, 'marble')                                           # as on the coins: Claudius on horseback
    C.rider(s, TOP + 0.73, 1.45, 'bronze_gilt')
    for sx in (-1, 1):                                                                                    # between two trophies
        s.box(sx * 4.6 - 0.45, sx * 4.6 + 0.45, -0.45, 0.45, TOP - 0.05, TOP + 0.35, 'marble')
        R.trophy(Turned(s, sx * 4.6, 0, 0), 0, TOP + 0.33, 3.0, 'bronze_gilt', 'bronze_gilt', y=0.0)
    return s


def build_L1():
    s = Sink()
    body(s, False)
    for y in (-1, 1):
        for sx in (-1, 1):
            a, b = sorted((sx * (AXES[0] - 0.6), sx * (AXES[1] + 0.6)))
            c, d = sorted((y * (HY - 0.2), y * (YC + 0.55)))
            s.box(a, b, c, d, -1.0, PLINTH, 'marble')
            s.box(a + 0.1, b - 0.1, c + 0.02, d - 0.05, ENT, ATTIC - 0.05, 'marble')
            for x in AXES:
                s.box(sx * x - 0.36, sx * x + 0.36, y * YC - 0.36, y * YC + 0.36, PLINTH - 0.05, ENT + 0.05, 'marble_giallo')
    s.box(-0.5, 0.5, -1.4, 1.4, TOP - 0.05, TOP + 4.2, 'bronze_gilt')
    for sx in (-1, 1):
        s.box(sx * 4.6 - 0.6, sx * 4.6 + 0.6, -0.25, 0.25, TOP - 0.05, TOP + 3.0, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
