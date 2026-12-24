"""lm-0028 Mausoleum Hadriani (plan id M16): Hadrian's tomb on the right bank, a marble-faced square base carrying a drum and a planted
mound topped by a gilded quadriga, inside a low precinct wall, as in AD 211 (Caracalla's ashes were laid there only in 217).

    blender --background --factory-startup --python models/lm-0028_mausoleum_hadriani_build.py

Builds lm-0028_mausoleum_hadriani_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the tomb on the ground (Z = 0). +Y is the entrance side, towards the Pons Aelius and the river.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
from lm_common import Sink, wall
import kit_common
kit_common.PALETTE.setdefault('travertine_paving', 0xddd2bc)     # the forecourt slabs (key as in render/palette.js)

NAME = 'lm-0028_mausoleum_hadriani'
HB, ZB = 44.5, 15.0              # base half side (89 m square, est from the remains) and height (est)
RD, ZD = 32.0, 36.0              # drum radius (64 m across, est) and its top
Z_MOUND = 44.8                   # top of the planted mound
HP = 62.0                        # precinct half side (est, limited by the river bank), wall 3.6 high
SIDES = 32


def build_L0():
    s = Sink()
    s.gbox(-HB - 1.8, HB + 1.8, -HB - 1.8, HB + 1.8, -1.5, 0.0, 'travertine', top='travertine')     # footprint apron
    # The doorway of the base: a barrel-vaulted passage 5.4 wide, open from the front face to the middle of the base (the dromos),
    # its floor rising as the ramp that climbs inside the tomb. The solid block is behind it.
    s.gbox(-HB, HB, -HB, 0.0, -1.2, ZB, 'marble')
    wall(s, -HB, HB, 0.0, ZB, [(-2.7, 2.7, 6.2, True)], 0.0, HB, 'marble', axis='x')
    s.prism([(0.0, -1.0), (HB, -1.0), (HB, 0.06), (0.0, 3.0)], -2.8, 2.8, 'travertine', 'travertine', axis='x')
    s.gbox(-HB - 0.8, HB + 0.8, -HB - 0.8, HB + 0.8, ZB - 1.3, ZB + 0.2, 'marble')              # cornice of the base (bucranion frieze not modelled)
    # a plain course carrying the inscription band, as strips round the faces so it does not close the doorway
    c = 0.4
    s.gbox(-HB - c, HB + c, -HB - c, -HB + 0.2, 3.0, 4.4, 'travertine')
    s.gbox(-HB - c, -HB + 0.2, -HB, HB, 3.0, 4.4, 'travertine')
    s.gbox(HB - 0.2, HB + c, -HB, HB, 3.0, 4.4, 'travertine')
    s.gbox(-HB - c, -2.7, HB - 0.2, HB + c, 3.0, 4.4, 'travertine')
    s.gbox(2.7, HB + c, HB - 0.2, HB + c, 3.0, 4.4, 'travertine')
    K.revolve(s, [(0, ZB - 0.3), (RD, ZB - 0.3), (RD, ZD), (0, ZD)], 'travertine', sides=SIDES)
    K.revolve(s, [(RD - 0.5, ZD - 2.4), (RD + 1.0, ZD - 2.4), (RD + 1.0, ZD - 1.0), (RD - 0.5, ZD - 1.0)], 'travertine', sides=SIDES)
    K.revolve(s, [(0, ZD - 0.1), (RD - 2.0, ZD - 0.1), (RD - 8.0, 40.0), (14.0, 43.0), (6.0, Z_MOUND), (0, Z_MOUND)], 'foliage_shrub', sides=SIDES)
    for k in range(24):          # the marble statues round the foot of the mound
        a = 2 * math.pi * k / 24
        x, y = (RD - 1.6) * math.cos(a), (RD - 1.6) * math.sin(a)
        s.gbox(x - 0.5, x + 0.5, y - 0.5, y + 0.5, ZD - 0.2, ZD + 2.8, 'marble')
    K.revolve(s, [(0, Z_MOUND - 0.2), (4.5, Z_MOUND - 0.2), (4.5, Z_MOUND + 3.5), (0, Z_MOUND + 3.5)], 'marble', sides=16)
    z = Z_MOUND + 3.4
    s.gbox(-1.1, 1.1, -2.0, 2.0, z, z + 1.0, 'bronze_gilt')            # the quadriga: car, four horses abreast, the driver
    s.gbox(-1.0, 1.0, -0.8, 0.8, z + 0.9, z + 3.0, 'bronze_gilt')
    for i in range(4):
        x = -2.4 + i * 1.6
        s.gbox(x - 0.45, x + 0.45, 1.9, 5.2, z + 0.3, z + 2.6, 'bronze_gilt')
    # precinct wall with the gate on +Y, 3.6 high; the bronze railing and peacocks are not modelled
    t = 1.4
    s.gbox(-HP, HP, -HP - t, -HP, -1.0, 3.6, 'brick')
    for sx in (-1, 1):
        a, b = sorted((sx * HP, sx * (HP + t)))
        s.gbox(a, b, -HP - t, HP + t, -1.0, 3.6, 'brick')
    for a, b in ((-HP - t, -4.5), (4.5, HP + t)):
        s.gbox(a, b, HP, HP + t, -1.0, 3.6, 'brick')
    # the paved forecourt between the gate and the doorway, and the threshold through the gate, on the axis the Pons Aelius lies on
    s.gbox(-HB - 1.8, HB + 1.8, HB + 1.8, HP, -0.5, 0.05, 'travertine_paving')
    s.gbox(-4.5, 4.5, HP - 0.1, HP + t + 0.1, -0.5, 0.05, 'travertine_paving')
    s.gbox(-2.7, 2.7, HB + 1.7, HB + 1.9, -0.5, 0.05, 'travertine_paving')
    return s


def build_L1():
    s = Sink()
    s.gbox(-HB - 1.8, HB + 1.8, -HB - 1.8, HB + 1.8, -1.5, 0.0, 'travertine', top='travertine')
    s.gbox(-HB, HB, -HB, HB, -1.2, ZB, 'marble')
    K.revolve(s, [(0, ZB - 0.3), (RD, ZB - 0.3), (RD, ZD), (RD - 8.0, 40.0), (14.0, 43.0), (6.0, Z_MOUND), (0, Z_MOUND)],
              ['travertine'] * 2 + ['foliage_shrub'] * 4, sides=16)
    s.gbox(-2.5, 2.5, -2.5, 4.0, Z_MOUND, Z_MOUND + 7.0, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
