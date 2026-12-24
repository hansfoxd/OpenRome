"""lm-0139 Obeliscus Horologii Augusti: the obelisk of Psammetichus II from Heliopolis that Augustus set up in 10 BC as the pointer of a
noon line, with the line of bronze in its pavement as it was laid again in the first century.

    blender --background --factory-startup --python models/lm-0139_obeliscus_horologii_build.py

Builds lm-0139_obeliscus_horologii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the axis of the obelisk on the ground (Z = 0). +Y is the front of the base, which stands in line with the Ara Pacis and the
Via Flaminia, 16 degrees west of north (SKEW, the record's heading 344); the noon line leaves it at that angle, so that it runs true north.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_figures as G
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0139_obeliscus_horologii'
SKEW = 16.0                               # degrees west of north
SHAFT, WB, WT, TIP = 21.79, 1.22, 0.77, 1.9   # the obelisk: height, half widths at foot and under the point (est), height of the point
BASE = 6.0                                # steps and base together, so that the ball stands 100 Roman feet (29.6 m) up (est)
GLOBE = 0.42
LAT, TILT = 41.9, 23.7
ZT = BASE + SHAFT
GNOMON = ZT + 1.0 + GLOBE
HALF = 3.6                                # half the width of the pavement with the noon line (est)


def noon(lon):
    """How far north of the foot the shadow of the ball falls at noon when the sun stands at `lon` degrees of the zodiac (0 the spring equinox)."""
    d = math.degrees(math.asin(math.sin(math.radians(TILT)) * math.sin(math.radians(lon))))
    return GNOMON * math.tan(math.radians(LAT - d))


NEAR, FAR = noon(90), noon(270)


def taper(s, h0, h1, z0, z1, mat, top=True):
    P = lambda h, z: [(-h, -h, z), (h, -h, z), (h, h, z), (-h, h, z)]
    a, b = P(h0, z0), P(h1, z1)
    for i, look in enumerate(((0, -1, 0.1), (1, 0, 0.1), (0, 1, 0.1), (-1, 0, 0.1))):
        j = (i + 1) % 4
        s.poly([a[i], a[j], b[j], b[i]] if h1 > 0.01 else [a[i], a[j], (0, 0, z1)], look, mat)
    if top and h1 > 0.01:
        s.poly(b, (0, 0, 1), mat)
    s.poly(a, (0, 0, -1), mat)


def signs(s):
    """The king's name and titles down the middle of each side, as rows of cut signs."""
    shapes = [((-0.2, 0.2, 0, 0.12),), ((-0.16, -0.06, 0, 0.42), (0.04, 0.2, 0.1, 0.34)), ((-0.18, 0.18, 0.2, 0.3), (-0.05, 0.05, 0, 0.42)),
              ((-0.2, -0.08, 0, 0.3), (0.0, 0.2, 0.0, 0.08), (0.0, 0.2, 0.18, 0.26)), ((-0.12, 0.12, 0, 0.36),), ((-0.2, 0.0, 0.0, 0.2), (0.06, 0.2, 0.0, 0.42))]
    for k in range(4):
        t = Turned(s, 0, 0, 90 * k)
        z, i = BASE + 6.2, k
        while z < BASE + SHAFT - TIP - 1.0:
            h = WB + (WT - WB) * (z - BASE) / (SHAFT - TIP)
            h1 = WB + (WT - WB) * (z + 0.45 - BASE) / (SHAFT - TIP)
            for x0, x1, a, b in shapes[i % len(shapes)]:
                y = lambda q: h + (h1 - h) * q / 0.45 + 0.02
                t.poly([(1.5 * x0, y(a), z + a), (1.5 * x1, y(a), z + a), (1.5 * x1, y(b), z + b), (1.5 * x0, y(b), z + b)], (0, 1, 0), 'porphyry')
            z, i = z + 0.6, i + 1


def monument(s, fine=True):
    t = s
    b = lambda h, z0, z1, m: R.box(t, -h, h, -h, h, z0, z1, m)
    b(4.6, -1.0, 0.3, 'travertine')
    b(4.2, 0.25, 0.6, 'travertine')
    b(3.8, 0.55, 0.9, 'travertine')
    if fine:
        b(2.45, 0.85, 1.35, 'marble')
        b(2.3, 1.3, 1.65, 'marble')
        b(1.95, 1.6, 5.2, 'granite_red')
        b(2.12, 5.1, 5.45, 'granite_red')
        b(1.75, 5.4, 5.75, 'granite_red')
        for sx in (-1, 1):                                       # the obelisk stands on four bronze feet
            for sy in (-1, 1):
                R.box(t, sx * 1.0 - 0.17, sx * 1.0 + 0.17, sy * 1.0 - 0.17, sy * 1.0 + 0.17, 5.7, 6.05, 'bronze_gilt')
    else:
        b(2.2, 0.85, 5.8, 'granite_red')
    taper(t, WB, WT, BASE, ZT - TIP, 'granite_red', top=False)
    taper(t, WT, 0.0, ZT - TIP, ZT, 'granite_red')
    G.limb(t, (0, 0, ZT - 0.35), (0, 0, ZT + 1.05), 0.07, 0.05, 'bronze_gilt', 6)
    if fine:
        signs(t)
        s.lathe(0, 0, [(0, ZT + 1.0)] + [(GLOBE * math.sin(math.pi * i / 6), GNOMON - GLOBE * math.cos(math.pi * i / 6)) for i in range(1, 6)] + [(0, GNOMON + GLOBE)], 'bronze_gilt', sides=10)
        G.limb(t, (0, 0, GNOMON + GLOBE - 0.05), (0, 0, GNOMON + GLOBE + 0.6), 0.05, 0.02, 'bronze_gilt', 5)
    else:
        b(GLOBE * 0.8, ZT + 1.0, GNOMON + GLOBE, 'bronze_gilt')


def line(s, fine=True):
    """The pavement of travertine with the noon line, a cross stroke for every other degree the sun moves, a long one for each sign."""
    s = Turned(s, 0, 0, -SKEW)
    y0, y1 = 5.9, FAR + 3.0
    R.box(s, -HALF - 0.35, HALF + 0.35, y0, y1 + 0.35, -1.0, 0.06, 'marble')
    R.box(s, -HALF, HALF, y0 + 0.02, y1, -0.5, 0.12, 'travertine_paving' if fine else 'travertine')
    if not fine:
        return
    q = lambda x0, x1, a, b: s.poly([(x0, a, 0.145), (x1, a, 0.145), (x1, b, 0.145), (x0, b, 0.145)], (0, 0, 1), 'bronze_gilt')
    q(-0.045, 0.045, NEAR - 0.6, FAR + 0.6)
    lon = 90.0
    while lon <= 270.0:
        d, sign = noon(lon), lon % 30 == 0
        w = 1.7 if sign else 0.75 if lon % 10 == 0 else 0.38
        h = 0.05 if sign else 0.03
        if sign or noon(lon + 2) - d > 0.14 or lon % 10 == 0:
            q(-w, -0.045, d - h, d + h)
            q(0.045, w, d - h, d + h)
        lon += 2.0
    for lon in range(105, 270, 30):                               # a letter's place beside each sign, on both sides: the year runs down and up
        for sx in (-1, 1):
            d = noon(lon)
            for i in range(5):
                x = sx * (1.9 + 0.24 * i)
                q(x - 0.02, x + 0.02, d - 0.15, d + 0.15)
                if i % 2:
                    q(x + 0.02, x + 0.14, d + 0.11, d + 0.15)


def build_L0():
    s = Sink()
    monument(s)
    line(s)
    return s


def build_L1():
    s = Sink()
    monument(s, False)
    line(s, False)
    return s


if __name__ == '__main__':
    C.kit_common.PALETTE.update(travertine_paving=0xddd2bc)
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
