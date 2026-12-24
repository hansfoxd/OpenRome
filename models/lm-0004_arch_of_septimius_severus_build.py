"""lm-0004 Arch of Septimius Severus.

    blender --background --factory-startup --python models/lm-0004_arch_of_septimius_severus_build.py

Builds lm-0004_arch_of_septimius_severus_L0 and _L1 in collection `export`, saves the .blend and exports the
.glb next to this script. Origin: centre of the central passage on the ground (Z = 0). The passages run along Y;
the front (+Y) faces the Forum. Every shell is closed; overlapping shells never share a plane.
"""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import severan_common as sc
from severan_common import Sink, prism_xz, cyl

NAME = 'lm-0004_arch_of_septimius_severus'
PALETTE = {'marble': 0xeeeae0, 'travertine': 0xddd2bc, 'bronze': 0x9a7a3c, 'basalt_street': 0x817f7d}

HW, HD = 23.27 / 2, 11.20 / 2          # body half width and depth
CR, CS = 3.4, 8.5                       # central arch half span, springing height (crown 11.9)
SR, SS = 1.5, 5.5                       # side arch half span, springing height (crown 7.0)
SX0, SX1 = 6.0, 9.0                     # side arch opening, x range (mirrored)
FOOT = -0.2                             # body feet, buried in the skirt
BODY_TOP = 12.4
ARC = 8                                 # segments per half circle
COLS = (4.7, 10.3)                      # column axes
COL_R = 0.5


def arch_pts(x0, x1, spring, r):
    """Opening from the left foot, over the crown, to the right foot (x increasing)."""
    cx = (x0 + x1) / 2
    pts = [(x0, FOOT)]
    for i in range(ARC + 1):
        a = math.pi - math.pi * i / ARC
        pts.append((cx + r * math.cos(a), spring + r * math.sin(a)))
    pts.append((x1, FOOT))
    return pts


def profile():
    pts = [(-HW, FOOT)]
    for (x0, x1, sp, r) in ((-SX1, -SX0, SS, SR), (-CR, CR, CS, CR), (SX0, SX1, SS, SR)):
        pts += arch_pts(x0, x1, sp, r)
    pts += [(HW, FOOT), (HW, BODY_TOP), (-HW, BODY_TOP)]
    return pts


def build(level):
    s = Sink()
    m, t, b, d = 'marble', 'travertine', 'bronze', 'basalt_street'
    # foundation skirt (top at -0.05 so the passage floors show through the notches)
    s.box(-HW - 0.2, HW + 0.2, -HD - 0.2, HD + 0.2, -3.0, -0.05, t)
    # body: one prism on the profile of three arched openings
    prism_xz(s, profile(), -HD, HD, m)
    # entablature courses (architrave, frieze, cornice), attic, crown cornice, quadriga plinth
    s.box(-HW - 0.15, HW + 0.15, -HD - 0.15, HD + 0.15, 12.1, 13.0, m)
    s.box(-HW, HW, -HD, HD, 12.9, 13.9, m)
    s.box(-HW - 0.5, HW + 0.5, -HD - 0.5, HD + 0.5, 13.8, 14.5, m)
    s.box(-HW + 0.15, HW - 0.15, -HD + 0.25, HD - 0.25, 14.3, 19.6, m)
    s.box(-HW - 0.4, HW + 0.4, -HD - 0.4, HD + 0.4, 19.5, 20.3, m)
    s.box(-HW + 0.6, HW - 0.6, -HD + 0.6, HD - 0.6, 20.2, 20.88, m)
    if level == 0:
        # passage paving: basalt in the central passage, travertine in the side ones
        s.box(-CR - 0.3, CR + 0.3, -HD - 0.2, HD + 0.2, -0.3, 0.02, d)
        for sg in (-1, 1):
            x0, x1 = sorted((sg * (SX0 - 0.3), sg * (SX1 + 0.3)))
            s.box(x0, x1, -HD - 0.2, HD + 0.2, -0.3, 0.02, t)
        # eight columns on pedestals, four to a face, each with a forward break of the entablature
        for sy in (-1, 1):
            yf = sy * HD
            for sx in (-1, 1):
                for cx in COLS:
                    x = sx * cx
                    y0, y1 = sorted((yf - sy * 0.2, yf + sy * 1.7))
                    s.box(x - 0.95, x + 0.95, y0, y1, FOOT, 2.6, m)
                    yc = yf + sy * 0.95
                    s.box(x - 0.8, x + 0.8, yc - 0.8, yc + 0.8, 2.5, 3.0, m)
                    cyl(s, x, yc, COL_R, 2.9, 11.2, m)
                    s.box(x - 0.65, x + 0.65, yc - 0.65, yc + 0.65, 11.1, 11.7, m)
                    s.box(x - 0.8, x + 0.8, yc - 0.8, yc + 0.8, 11.6, 12.3, m)
                    y0, y1 = sorted((yf - sy * 0.1, yf + sy * 1.8))
                    s.box(x - 0.95, x + 0.95, y0, y1, 12.2, 14.2, m)
        # inscription plates in bronze, 6 cm proud of the attic faces
        for sy in (-1, 1):
            ya = sy * (HD - 0.25)
            y0, y1 = sorted((ya - sy * 0.2, ya + sy * 0.06))
            s.box(-8.0, 8.0, y0, y1, 15.4, 18.4, b)
        # quadriga: chariot, four horses abreast, three figures, two flanking standing figures
        s.box(-1.3, 1.3, -1.6, -0.2, 21.4, 22.6, b)
        for cx in (-3.15, -1.05, 1.05, 3.15):
            s.box(cx - 0.4, cx + 0.4, 0.0, 1.5, 22.1, 23.0, b)
            s.box(cx - 0.3, cx + 0.3, 0.1, 1.3, 20.8, 22.2, b)
            s.box(cx - 0.2, cx + 0.2, 1.3, 1.6, 22.6, 24.4, b)
        for fx in (-0.8, 0.0, 0.8):
            s.box(fx - 0.3, fx + 0.3, -1.1, -0.5, 22.5, 24.2, b)
        for fx in (-6.6, 6.6):
            s.box(fx - 0.5, fx + 0.5, -0.5, 0.5, 20.8, 22.9, b)
    else:
        s.box(-4.5, 4.5, -1.6, 1.6, 20.8, 24.2, b)
    return s


if __name__ == '__main__':
    sc.export(NAME, build, HERE, PALETTE)
