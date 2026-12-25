"""lm-0004 Arch of Septimius Severus: the marble arch of AD 203 for the wars against the Parthians.

    blender --background --factory-startup --python models/lm-0004_arch_of_septimius_severus_build.py

Builds lm-0004_arch_of_septimius_severus_L0 and _L1 in collection `export`, saves the .blend and exports the
.glb next to this script. Origin: centre of the central passage on the ground (Z = 0). The passages run along Y;
the front (+Y) faces the Forum. Overlapping shells never share a plane.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_figures as G
import lm_ornament as O
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0004_arch_of_septimius_severus'
HW, HD = 23.27 / 2, 11.20 / 2          # body half width and depth
CR, CS = 3.4, 8.5                       # central arch half span, springing height (crown 11.9)
SR, SS, SX = 1.5, 5.5, 7.5              # side arch half span, springing height (crown 7.0), its middle
FOOT = -0.2                             # body feet, buried in the skirt
BODY_TOP = 12.4
COLS = (4.7, 10.3)                      # column axes
COL_R = 0.5
YC = HD + 0.95                          # their distance from the middle
TOP = 20.88                             # floor of the bronze group


def profile(nc, ns):
    pts = [(-HW, FOOT)]
    for x, z, r, n in ((-SX, SS, SR, ns), (0.0, CS, CR, nc), (SX, SS, SR, ns)):
        pts += [(x - r, FOOT)] + [(x - r * math.cos(math.pi * i / n), z + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(x + r, FOOT)]
    return pts + [(HW, FOOT), (HW, BODY_TOP), (-HW, BODY_TOP)]


def body(s, fine):
    b = lambda dx, dy, z0, z1, m='marble': s.box(-HW - dx, HW + dx, -HD - dy, HD + dy, z0, z1, m)
    b(0.2, 0.2, -3.0, -0.05, 'travertine')      # foundation, its top low enough for the paving of the passages
    s.prism(profile(16, 12) if fine else profile(6, 4), -HD, HD, 'marble', 'marble')
    b(0.15, 0.15, 12.1, 13.0)                    # architrave, frieze, cornice, attic, its cornice, plinth of the chariot
    b(0.0, 0.0, 12.9, 13.9)
    b(0.5, 0.5, 13.8, 14.5)
    b(-0.15, -0.25, 14.3, 19.6)
    b(0.4, 0.4, 19.5, 20.3)
    b(-0.6, -0.6, 20.2, TOP)


def ring(t, x, z, r, w, n):
    """The moulded ring round an arch on the face, 12 cm proud."""
    P = lambda q, a, y: (x + q * math.cos(a), y, z + q * math.sin(a))
    y0, y1, r0, r1 = HD - 0.05, HD + 0.12, r + 0.01, r + w
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        m = (a + b) / 2
        t.poly([P(r0, a, y1), P(r1, a, y1), P(r1, b, y1), P(r0, b, y1)], (0, 1, 0), 'marble')
        t.poly([P(r1, a, y1), P(r1, a, y0), P(r1, b, y0), P(r1, b, y1)], (math.cos(m), 0, math.sin(m)), 'marble')
        t.poly([P(r0, a, y1), P(r0, a, y0), P(r0, b, y0), P(r0, b, y1)], (-math.cos(m), 0, -math.sin(m)), 'marble')


def coffers(s, x, z, r, n, rows, depth):
    """Blue fields with a gilded rose in the vault of a passage, one to each side of its curve."""
    for i in range(1, n - 1):
        a = math.pi * (i + 0.5) / n
        q = r * math.cos(math.pi / n / 2) - 0.012
        w = r * math.sin(math.pi / n / 2) * 0.74
        c, u = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        for j in range(rows):
            y, h = (j + 0.5 - rows / 2) * depth / rows, depth / rows * 0.36
            P = lambda e, f, d: (x + c[0] * (q - d) + u[0] * e, y + f, z + c[1] * (q - d) + u[1] * e)
            look = (-c[0], 0, -c[1])
            s.poly([P(-w, -h, 0), P(w, -h, 0), P(w, h, 0), P(-w, h, 0)], look, 'painted_blue')
            g = min(w, h) * 0.6
            for e, f in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                s.poly([P(e * g - f * g, f * g + e * g, 0.01), P(e * g + f * g, f * g - e * g, 0.01), P(0, 0, 0.09)], (look[0] + u[0] * e, f, look[2] + u[1] * e), 'bronze_gilt')


def war(t, sx, plan):
    """One of the four great panels: a town of the Parthians over the fight for it, over the army on the march."""
    x0, x1, z0, z1 = 5.42, 9.58, 7.95, 11.75
    q = Turned(t, sx * SX, HD, 0)
    x0, x1 = x0 - SX, x1 - SX
    R.field(q, x0, x1, z0, z1, 'painted_blue', w=0.14, d=0.12)
    f = lambda x, z, h, turn=1, act='march', cloak='marble': O.fighter(q, sx * x, z, h, 'marble', sx * turn, act, arms='bronze_gilt', cloak=cloak)
    ground = lambda a, b, z: R.box(q, a, b, -0.02, 0.11, z - 0.1, z, 'marble')
    ground(x0, x1, z0 + 0.1)
    for i in range(6):                                                      # the army leaves its camp
        f(-1.75 + 0.66 * i + 0.09 * (i * 2 % 3), z0 + 0.1, 0.9 + 0.03 * (i % 3), 1, 'march', 'marble')
    ground(x0, x1, z0 + 1.32)
    z = z0 + 1.32
    if plan % 2 == 0:                                                       # the battle, or the siege with its ram
        R.horseman(q, sx * -1.2, z, 1.15, 'marble', sx)
        f(-0.35, z, 0.9, 1, 'strike')
        f(0.35, z, 0.88, -1, 'strike')
        f(0.95, z, 0.85, -1, 'fall')
        f(1.6, z, 0.88, 1, 'strike')
    else:
        R.box(q, sx * 0.25 - 0.4, sx * 0.25 + 0.4, -0.02, 0.2, z, z + 0.62, 'marble')
        q.poly([(sx * 0.25 - 0.46, 0.2, z + 0.6), (sx * 0.25 + 0.46, 0.2, z + 0.6), (sx * 0.25 + 0.46, 0.0, z + 0.95), (sx * 0.25 - 0.46, 0.0, z + 0.95)], (0, 1, 1), 'marble')
        G.limb(q, (sx * 0.2, 0.14, z + 0.32), (sx * 1.12, 0.14, z + 0.4), 0.06, 0.08, 'bronze_gilt', 6)
        f(-1.7, z, 0.92, 1, 'march')
        f(-1.05, z, 0.9, 1, 'strike')
        f(-0.45, z, 0.88, 1, 'strike')
        f(1.6, z, 0.85, -1, 'fall')
    z = z0 + 2.5
    ground(x0, x1, z)
    O.town(q, x0 + 0.1 if sx * (plan - 1.5) > 0 else x0 + 1.5, x1 - 1.5 if sx * (plan - 1.5) > 0 else x1 - 0.1, z, 1.2, 'marble')
    side = 1 if sx * (plan - 1.5) > 0 else -1                                    # beside it the emperor speaks to his men, or the Parthians give up
    g = lambda x, h, turn, act: O.fighter(q, side * x, z, h, 'marble', side * turn, act, arms='bronze_gilt')
    g(1.75, 1.05, -1, 'robe')
    g(1.25, 0.85, 1, 'pray' if plan > 1 else 'march')
    g(0.82, 0.85, 1, 'fall' if plan > 1 else 'march')
    R.field(q, x0 + 0.15, x1 - 0.15, 7.2, 7.68, 'painted_blue', w=0.07, d=0.07)         # the spoils on their way to Rome
    O.cart(q, sx * -0.9, 7.2, 0.44, 'marble', 'bronze_gilt', -sx)
    for i, a in enumerate(('robe', 'carry', 'robe', 'fall', 'carry')):
        O.fighter(q, sx * (-0.15 + 0.42 * i), 7.2, 0.44, 'marble', -sx, a, arms='bronze_gilt', n=4)


def face(s, deg):
    t = Turned(s, 0, 0, deg)
    for sx in (-1, 1):
        for i, c in enumerate(COLS):                                         # columns on pedestals, the entablature stepping out over each
            x = sx * c
            y0 = HD - 0.2
            R.box(t, x - 0.95, x + 0.95, y0, HD + 1.7, FOOT, 0.32, 'marble')
            R.box(t, x - 0.83, x + 0.83, y0, HD + 1.6, 0.3, 2.3, 'marble')
            R.box(t, x - 0.95, x + 0.95, y0, HD + 1.72, 2.28, 2.6, 'marble')
            O.base(t, x, YC, COL_R, 2.58, 0.5, 'marble')
            O.fluted(t, x, YC, COL_R, COL_R * 0.88, 3.02, 11.05, 'marble')
            O.capital(t, x, YC, COL_R * 0.9, 11.02, 1.14, 'marble', 'bronze_gilt')
            R.box(t, x - 0.8, x + 0.8, HD - 0.1, HD + 1.62, 12.13, 12.98, 'marble')
            R.box(t, x - 0.7, x + 0.7, HD - 0.1, HD + 1.52, 12.95, 13.72, 'marble')
            R.box(t, x - 0.95, x + 0.95, HD - 0.1, HD + 1.8, 13.7, 14.3, 'marble')
            R.box(t, x - 0.42, x + 0.42, HD - 0.05, HD + 0.16, 2.58, 11.1, 'marble')         # pilaster behind
            R.box(t, x - 0.52, x + 0.52, HD - 0.05, HD + 0.26, 11.08, 12.12, 'marble')
            q = Turned(t, x, HD + 1.6, 0)                                      # a Parthian and the soldier who leads him
            m = sx * (1 if i else -1)
            R.person(q, -0.32 * m, 0.33, 1.72, 'marble', 'soldier', turn=m)
            R.person(q, 0.36 * m, 0.33, 1.62, 'marble', 'captive', turn=m)
        war(t, sx, (1 if sx > 0 else 0) + (2 if deg else 0))
        x = sx * SX
        ring(t, x, SS, SR, 0.3, 12)
        for e in (-1, 1):                                                    # river gods lie over the side arches
            L = lambda p, r, a, b, n=5: G.limb(t, (x + e * p[0], HD + 0.06, p[1]), (x + e * r[0], HD + 0.06, r[1]), a, b, 'marble', n)
            L((1.25, 6.86), (1.68, 6.42), 0.17, 0.15)
            L((1.66, 6.46), (1.84, 5.8), 0.14, 0.08)
            L((1.26, 6.84), (1.1, 7.06), 0.1, 0.1)
            a, b = sorted((x + e * (SR - 0.06), x + e * (SR + 0.36)))
            R.box(t, a, b, HD - 0.1, HD + 0.2, SS - 0.32, SS + 0.02, 'marble')
        R.box(t, x - 0.16, x + 0.16, HD - 0.1, HD + 0.24, SS + SR - 0.05, SS + SR + 0.42 - 0.35, 'marble')
        a, b = sorted((sx * (CR - 0.06), sx * (CR + 0.42)))
        R.box(t, a, b, HD - 0.1, HD + 0.24, CS - 0.42, CS + 0.02, 'marble')
        O.victory(Turned(t, 0, HD, 0), sx * 2.62, 11.42, 0.74, 'marble', 'bronze_gilt', -sx)
        R.person(Turned(t, sx * 3.72, HD, 0), 0, CS + 0.02, 1.15, 'marble', 'genius', turn=sx)
        for x in (8.55, 11.0):                                                # corner pilasters of the attic
            x *= sx
            R.box(t, x - 0.38, x + 0.38, HD - 0.3, HD - 0.1, 14.4, 19.55, 'marble')
            R.box(t, x - 0.46, x + 0.46, HD - 0.3, HD - 0.02, 18.85, 19.56, 'marble')
            R.box(t, x - 0.46, x + 0.46, HD - 0.3, HD - 0.03, 14.42, 14.95, 'marble')
    ring(t, 0.0, CS, CR, 0.34, 16)
    R.box(t, -0.36, 0.36, HD - 0.2, HD + 0.36, CS + CR - 0.06, 12.12, 'marble')          # keystone, Mars before it
    R.person(Turned(t, 0, HD + 0.3, 0), 0, CS + CR - 0.36, 1.1, 'marble', 'soldier')
    R.box(t, -8.0, 8.0, HD - 0.45, HD - 0.19, 15.4, 18.4, 'bronze')                       # the inscription


def group(s):
    """On top, in gilded bronze: Severus between his sons in a chariot with six horses, with soldiers and riders."""
    g = 'bronze_gilt'
    s.box(-3.7, 3.7, -1.5, 4.3, TOP - 0.05, TOP + 0.8, 'marble')
    G.team(Turned(s, 0, 1.1), TOP + 0.78, 1.32, g)
    for sx in (-1, 1):
        G.rider(Turned(s, sx * 8.9, 2.6), TOP - 0.02, 1.12, g, fine=False)
        R.person(Turned(s, sx * 6.3, 3.6), 0, TOP - 0.02, 2.3, g, 'soldier', turn=sx, y=0.0)


def build_L0():
    s = Sink()
    body(s, True)
    s.box(-CR - 0.3, CR + 0.3, -HD - 0.2, HD + 0.2, -0.3, 0.02, 'basalt_street')
    for sx in (-1, 1):
        s.box(sx * SX - SR - 0.3, sx * SX + SR + 0.3, -HD - 0.2, HD + 0.2, -0.3, 0.02, 'travertine')
        coffers(s, sx * SX, SS, SR, 12, 5, 2 * HD)
        for e in (-1, 1):                                                    # the impost runs through every passage
            a, b = sorted((sx * SX + e * (SR - 0.06), sx * SX + e * (SR + 0.3)))
            s.box(a, b, -HD - 0.04, HD + 0.04, SS - 0.3, SS, 'marble')
        a, b = sorted((sx * (CR - 0.06), sx * (CR + 0.3)))
        s.box(a, b, -HD - 0.04, HD + 0.04, CS - 0.4, CS, 'marble')
    coffers(s, 0.0, CS, CR, 16, 7, 2 * HD)
    face(s, 0)
    face(s, 180)
    group(s)
    return s


def build_L1():
    s = Sink()
    body(s, False)
    for sy in (-1, 1):
        for sx in (-1, 1):
            for c in COLS:
                x = sx * c
                b = lambda w, d0, d1, z0, z1, m='marble': s.box(x - w, x + w, *sorted((sy * (HD + d0), sy * (HD + d1))), z0, z1, m)
                b(0.9, -0.2, 1.68, FOOT, 2.6)
                b(0.44, 0.51, 1.39, 2.5, 11.2)
                b(0.62, 0.33, 1.57, 11.1, 12.2)
                b(0.9, -0.1, 1.76, 12.15, 14.3)
            x0, x1 = sorted((sx * 5.42, sx * 9.58))
            s.box(x0, x1, *sorted((sy * (HD - 0.1), sy * (HD + 0.03))), 7.95, 11.75, 'painted_blue')
        s.box(-8.0, 8.0, *sorted((sy * (HD - 0.45), sy * (HD - 0.19))), 15.4, 18.4, 'bronze')
    g = 'bronze_gilt'
    s.box(-3.7, 3.7, -1.5, 4.3, TOP - 0.05, TOP + 0.8, 'marble')
    s.box(-2.9, 2.9, 1.3, 3.4, TOP + 0.75, TOP + 3.0, g)
    s.box(-1.2, 1.2, -0.7, 0.5, TOP + 0.75, TOP + 3.8, g)
    for sx in (-1, 1):
        s.box(sx * 8.9 - 0.4, sx * 8.9 + 0.4, 1.5, 3.7, TOP - 0.05, TOP + 2.6, g)
        s.box(sx * 6.3 - 0.3, sx * 6.3 + 0.3, 3.3, 3.9, TOP - 0.05, TOP + 2.2, g)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 27000, NAME + '_L1': 1500})
