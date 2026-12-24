"""lm-0140 Columna Antonini Pii (Column of Antoninus Pius): a plain shaft of red granite on a carved marble base, set up in AD 161 by
Marcus Aurelius and Lucius Verus beside the place where Antoninus was burned.

    blender --background --factory-startup --python models/lm-0140_columna_antonini_pii_build.py

Builds lm-0140_columna_antonini_pii_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the axis of the column on the ground (Z = 0). +Y is the side with the ascent to heaven, towards the altar of the burning (north).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_figures as G
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0140_columna_antonini_pii'
STEP = 0.28                               # three steps under the base (est)
W, BASE = 1.69, 2.47                      # the base: 3.38 m wide, 2.47 m high (Vatican Museums)
Z0 = 3 * STEP                             # foot of the base
ZB = Z0 + BASE                            # top of the base
SHAFT, D = 14.75, 1.90                    # the shaft, one block of granite of Syene
ZS = ZB + 0.95                            # top of the marble foot of the column (est)
ZC = ZS + SHAFT                           # top of the shaft
CAP = 2.1                                 # Corinthian capital (est)
F0, F1 = Z0 + 0.42, ZB - 0.36             # the carved field
FENCE = 5.4                               # half the side of the railing (coins; size est)


def apotheosis(t):
    """The winged spirit carries Antoninus and Faustina up; the Field of Mars with the obelisk below left, Roma below right."""
    m = 'marble'
    at = lambda x, z: (x, 0.1, z)
    G.limb(t, at(0.3, F0 + 0.62), at(-0.22, F0 + 0.98), 0.12, 0.15, m, 7)                      # the spirit, stretched across the field
    G.limb(t, at(0.95, F0 + 0.42), at(0.28, F0 + 0.62), 0.045, 0.1, m, 6)
    G.limb(t, at(0.78, F0 + 0.62), at(0.28, F0 + 0.68), 0.045, 0.09, m, 6)
    G.limb(t, at(-0.24, F0 + 1.0), at(-0.4, F0 + 1.2), 0.08, 0.1, m, 7)
    G.limb(t, at(-0.18, F0 + 0.9), at(-0.62, F0 + 0.78), 0.055, 0.045, m, 5)
    G.limb(t, at(-0.62, F0 + 0.7), at(-0.62, F0 + 0.92), 0.1, 0.1, m, 7)                       # the globe on his hand
    for a, b, c, d in ((-0.2, 0.92, -1.45, 1.16), (0.0, 0.86, 1.3, 1.22)):                     # great wings
        for i in range(5):
            G.limb(t, (a, 0.05, F0 + b - 0.05 * i), (c * (1 - 0.12 * i), 0.04, F0 + d - 0.13 * i), 0.09, 0.05, m, 4)
    for x, kind in ((-0.18, 'dress'), (0.16, 'toga')):                                         # the pair, as busts on his back
        R.person(t, x, F0 + 0.98, 0.72, m, kind, y=0.06)
    for sx in (-1, 1):
        R.eagle(t, sx * 0.95, F0 + 1.36, 0.6, m)
    G.limb(t, at(1.25, F0 + 0.05), at(0.75, F0 + 0.12), 0.12, 0.17, m, 6)                      # the Field of Mars, lying
    G.limb(t, at(0.75, F0 + 0.12), at(0.7, F0 + 0.55), 0.15, 0.12, m, 6)
    G.limb(t, at(0.7, F0 + 0.55), at(0.7, F0 + 0.74), 0.08, 0.08, m, 6)
    G.limb(t, (1.2, 0.08, F0 + 0.1), (1.2, 0.08, F0 + 0.95), 0.08, 0.05, m, 4)
    R.box(t, -1.35, -0.95, -0.05, 0.16, F0, F0 + 0.3, m)                                       # Roma, seated on captured arms
    G.limb(t, at(-1.15, F0 + 0.28), at(-1.13, F0 + 0.68), 0.14, 0.12, m, 7)
    G.limb(t, at(-1.13, F0 + 0.68), at(-1.1, F0 + 0.9), 0.08, 0.07, m, 7)
    G.limb(t, at(-1.1, F0 + 0.86), at(-1.1, F0 + 0.99), 0.09, 0.03, m, 7)
    G.limb(t, at(-1.12, F0 + 0.3), at(-0.82, F0 + 0.3), 0.08, 0.07, m, 6)
    G.limb(t, at(-0.82, F0 + 0.32), at(-0.8, F0 + 0.02), 0.07, 0.05, m, 6)
    G.limb(t, at(-1.05, F0 + 0.62), at(-0.8, F0 + 0.82), 0.045, 0.035, m, 5)
    R.shield(t, -0.72, F0 + 0.22, 0.34, 0.34, m, m, y=0.04)


def parade(t):
    """The parade round the pyre: two standard bearers in the middle, riders in a ring about them."""
    for x in (-0.3, 0.3):
        R.person(t, x, F0 + 0.55, 0.62, 'marble', 'soldier', turn=1 if x > 0 else -1)
    n = 5
    for i in range(n):
        x = -1.2 + 2.4 * i / (n - 1)
        R.horseman(t, x, F0 + 0.03 + 0.05 * (i % 2), 0.55, 'marble', turn=1)
        R.horseman(t, x, F0 + 1.12 + 0.05 * ((i + 1) % 2), 0.5, 'marble', turn=-1)
    for sx in (-1, 1):
        R.horseman(t, sx * 1.15, F0 + 0.6, 0.5, 'marble', turn=-sx)


def railing(s):
    """A bronze lattice between marble posts, open on the north."""
    e, n = FENCE, 4
    for k in range(4):
        t = Turned(s, 0, 0, 90 * k)
        for i in range(n):
            x = -e + 2 * e * i / n
            R.box(t, x - 0.17, x + 0.17, e - 0.17, e + 0.17, -0.6, 1.25, 'marble')
            R.box(t, x - 0.22, x + 0.22, e - 0.22, e + 0.22, 1.2, 1.35, 'marble')
            if k == 0 and i in (1, 2):
                continue
            x1 = x + 2 * e / n
            for z in (0.18, 1.0):
                R.box(t, x + 0.12, x1 - 0.12, e - 0.04, e + 0.04, z, z + 0.07, 'bronze_dark')
            for j in range(6):
                a = x + 0.2 + (x1 - x - 0.4) * j / 6
                b = a + (x1 - x - 0.4) / 6
                for p, q in ((a, b), (b, a)):
                    t.poly([(p - 0.02, e, 0.22), (p + 0.02, e, 0.22), (q + 0.02, e, 1.02), (q - 0.02, e, 1.02)], (0, 1, 0), 'bronze_dark')
                    t.poly([(p - 0.02, e - 0.01, 0.22), (p + 0.02, e - 0.01, 0.22), (q + 0.02, e - 0.01, 1.02), (q - 0.02, e - 0.01, 1.02)], (0, -1, 0), 'bronze_dark')


def build_L0():
    s = Sink()
    s.box(-FENCE - 0.4, FENCE + 0.4, -FENCE - 0.4, FENCE + 0.4, -1.0, 0.0, 'travertine')
    for i in range(3):
        h = W + 0.35 + 0.36 * (3 - i)
        s.box(-h, h, -h, h, -0.05, STEP * (i + 1), 'marble')
    s.box(-W, W, -W, W, Z0 - 0.05, ZB - 0.05, 'marble')
    for d, a, b in ((0.16, Z0, Z0 + 0.16), (0.09, Z0 + 0.15, Z0 + 0.3), (0.08, ZB - 0.27, ZB - 0.16), (0.2, ZB - 0.17, ZB)):
        s.box(-W - d, W + d, -W - d, W + d, a, b, 'marble')
    for k, face in enumerate((apotheosis, parade, None, parade)):
        t = Turned(s, 0, -W if k == 2 else 0, 180) if k == 2 else Turned(s, -W * math.sin(math.pi / 2 * k), W * math.cos(math.pi / 2 * k), 90 * k)
        for z0, z1 in ((F0 - 0.08, F0), (F1, F1 + 0.08)):
            R.box(t, -W + 0.12, W - 0.12, -0.05, 0.06, z0, z1, 'marble')
        if face:
            face(t)
    s.box(-1.4, 1.4, -1.4, 1.4, ZB - 0.02, ZB + 0.3, 'marble')                                    # plinth, torus and scotia of the column
    r = D / 2
    K.revolve(s, [(0, ZB + 0.25), (r + 0.4, ZB + 0.25), (r + 0.44, ZB + 0.5), (r + 0.16, ZB + 0.58), (r + 0.14, ZB + 0.7), (r + 0.24, ZB + 0.78), (r + 0.2, ZS + 0.02), (0, ZS + 0.02)], 'marble', sides=16)
    K.revolve(s, [(0, ZS - 0.02), (r, ZS - 0.02), (r * 0.98, ZS + SHAFT * 0.33), (r * 0.87, ZC), (0, ZC)], 'granite_red', sides=16)
    K.revolve(s, [(0, ZC - 0.05), (r * 0.98, ZC - 0.05), (r * 0.9, ZC + 0.12), (r * 1.02, ZC + 0.75), (r * 1.3, ZC + CAP - 0.32), (0, ZC + CAP - 0.32)], 'marble', sides=16)
    for i in range(8):                                                                            # two rows of leaves and the corner scrolls
        a = math.pi / 4 * i + math.pi / 8
        for z, q, w in ((ZC + 0.05, 0.0, 0.6), (ZC + 0.6, math.pi / 8, 0.72)):
            c, n = math.cos(a + q), math.sin(a + q)
            G.limb(s, (c * r * 0.93, n * r * 0.93, z), (c * r * 1.22, n * r * 1.22, z + w), 0.2, 0.13, 'marble', 4)
    h = r * 1.42
    for sx in (-1, 1):
        for sy in (-1, 1):
            G.limb(s, (sx * r * 0.75, sy * r * 0.75, ZC + 1.1), (sx * h * 0.92, sy * h * 0.92, ZC + CAP - 0.32), 0.16, 0.2, 'marble', 5)
    s.box(-h, h, -h, h, ZC + CAP - 0.35, ZC + CAP, 'marble')
    s.box(-0.72, 0.72, -0.72, 0.72, ZC + CAP - 0.05, ZC + CAP + 0.7, 'marble')
    t = Turned(s, 0, 0, 0)                                                                        # Antoninus in gilded bronze, holding an orb (coins)
    z, k = ZC + CAP + 0.68, 1.9
    R.person(t, 0, z, 1.8 * k, 'bronze_gilt', 'toga', turn=-1)
    G.limb(t, (0.8, 0.1, z), (0.8, 0.1, z + 3.7), 0.05, 0.05, 'bronze_gilt', 5)
    railing(s)
    return s


def build_L1():
    s = Sink()
    s.box(-FENCE - 0.4, FENCE + 0.4, -FENCE - 0.4, FENCE + 0.4, -1.0, 0.0, 'travertine')
    s.box(-W - 0.8, W + 0.8, -W - 0.8, W + 0.8, -0.05, Z0, 'marble')
    s.box(-W, W, -W, W, Z0 - 0.05, ZB, 'marble')
    s.box(-1.4, 1.4, -1.4, 1.4, ZB - 0.02, ZS, 'marble')
    s.cyl(0, 0, D / 2, ZS - 0.02, ZC, 'granite_red', sides=8)
    s.box(-1.25, 1.25, -1.25, 1.25, ZC - 0.02, ZC + CAP, 'marble')
    s.box(-0.5, 0.5, -0.5, 0.5, ZC + CAP - 0.02, ZC + CAP + 4.0, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 14000, NAME + '_L1': 1000})
