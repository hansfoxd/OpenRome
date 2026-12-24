"""K23 compital shrine: the shrine of the Lares at a crossroads.

    blender --background --factory-startup --python models/K23_compitum_build.py
    python3 tools/models/convert.py --strict --allow-open models/K23_compitum.glb

Sized from the measured podium in the spec, never named for any shrine (grade D).
  K23_aedicula  podium 2.80 by 2.38, 1.40 high, with base and cap mouldings of one 0.15 step; four steps of
                0.35 rise (the top one 3 cm under the cap, so no two faces share a plane); cella 2.0 by 1.0,
                2.2 high, open at the front; two 10-sided columns 0.30 across; entablature 0.3 and a pediment
                0.6 with tile slopes. Origin on the ground at the middle of the podium's back edge, +Y to the steps.
  K23_altar     masonry altar 0.9 by 0.7, 1.0 high, on a 0.15 step, under a painted panel 1.6 by 1.2 with a
                red border. Origin on the wall line, +Y out.
  K23_cippus    round altar 0.7 across, 1.0 high, on a square step 1.0 by 0.2. Origin at the centre.
Bottoms reach 1 m below ground (aedicula) or 0.3 m (others) and are open.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

PW, PD, PH = 2.80, 2.38, 1.40


def column(s, x, y, z0, z1):
    s.box(x - 0.18, x + 0.18, y - 0.18, y + 0.18, z0 - 0.05, z0 + 0.10, 'marble', 'xXyYZ')
    s.cyl(x, y, 0.15, z0 + 0.08, z1 - 0.10, 'marble', top=False)
    s.box(x - 0.18, x + 0.18, y - 0.18, y + 0.18, z1 - 0.12, z1 + 0.05, 'marble', 'xXyYz')


def aedicula():
    s = Sink()
    hw = PW / 2
    s.box(-hw - 0.15, hw + 0.15, -0.15, PD + 0.15, -1.0, 0.15, 'travertine', 'xXyYZ')     # base moulding
    s.box(-hw, hw, 0, PD, 0.1, PH - 0.12, 'travertine', 'xXyY')                            # core
    s.box(-hw - 0.15, hw + 0.15, -0.15, PD + 0.15, PH - 0.15, PH, 'travertine', 'xXyYZz')  # cap moulding
    for k in range(1, 5):                                                                  # four steps, 1.6 wide
        top = min(0.35 * k, PH - 0.03)
        s.box(-0.8, 0.8, PD - 0.05, PD + 0.15 + 0.30 * (4 - k) + 0.15, -1.0 if k == 1 else 0.35 * (k - 1) - 0.05, top,
              'travertine', 'xXYZ')
    zc, zt = PH - 0.02, PH + 2.2
    s.box(-1.0, 1.0, 0.1, 0.3, zc, zt, 'stucco_white', 'xXyY')                            # cella: back wall
    s.box(-0.9, 0.9, 0.28, 0.32, zc + 0.2, zt - 0.2, 'painted_red', 'Y')                   # painted inside
    for sign in (-1, 1):
        x0, x1 = sorted((sign * 1.0, sign * 0.8))
        s.box(x0, x1, 0.28, 1.1, zc, zt, 'stucco_white', 'xXY' if sign else '')            # side walls
    for x in (-0.7, 0.7):
        column(s, x, 1.9, PH, zt)
    s.box(-1.15, 1.15, 0.05, 2.15, zt, zt + 0.3, 'marble', 'xXyYz')                        # entablature
    # pediment along Y: gable ends marble, slopes tile
    prof = [(-1.25, zt + 0.28), (1.25, zt + 0.28), (0.0, zt + 0.9)]
    s.poly([(x, 0.0, z) for x, z in prof], (0, -1, 0), 'marble')
    s.poly([(x, 2.2, z) for x, z in prof], (0, 1, 0), 'marble')
    for (xa, za), (xb, zb) in ((prof[1], prof[2]), (prof[2], prof[0])):
        s.poly([(xa, 0.0, za), (xb, 0.0, zb), (xb, 2.2, zb), (xa, 2.2, za)], (zb - za, 0, xa - xb), 'tile')
    s.poly([(-1.25, 0.0, zt + 0.28), (1.25, 0.0, zt + 0.28), (1.25, 2.2, zt + 0.28), (-1.25, 2.2, zt + 0.28)], (0, 0, -1), 'stucco_white')
    return s


def altar():
    s = Sink()
    s.box(-0.55, 0.55, -0.02, 0.85, -0.3, 0.15, 'travertine', 'xXYZ')
    s.box(-0.45, 0.45, -0.02, 0.7, 0.1, 1.05, 'travertine', 'xXY')
    s.box(-0.5, 0.5, -0.02, 0.75, 1.0, 1.15, 'travertine', 'xXYZz')
    s.box(-0.8, 0.8, -0.03, 0.05, 1.4, 2.6, 'stucco_white', 'xXYZz')            # panel, 5 cm proud
    for x0, x1, z0, z1 in ((-0.8, 0.8, 1.4, 1.5), (-0.8, 0.8, 2.5, 2.6), (-0.8, -0.7, 1.5, 2.5), (0.7, 0.8, 1.5, 2.5)):
        s.box(x0 - 0.01, x1 + 0.01, 0.0, 0.07, z0 - 0.01, z1 + 0.01, 'painted_red', 'Y' + ('x' if x0 < -0.75 else '') + ('X' if x1 > 0.75 else '') + ('Z' if z1 > 2.55 else '') + ('z' if z0 < 1.45 else ''))
    return s


def cippus():
    s = Sink()
    s.box(-0.5, 0.5, -0.5, 0.5, -0.3, 0.2, 'travertine', 'xXyYZ')
    s.lathe(0, 0, [(0.35, 0.15), (0.35, 1.05), (0.39, 1.2)], 'marble')
    return s


run('K23_compitum', {
    'K23_aedicula': aedicula(),
    'K23_altar': altar(),
    'K23_cippus': cippus(),
}, HERE, budget={'K23_aedicula': 600, 'K23_altar': 100, 'K23_cippus': 80})
