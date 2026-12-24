"""lm-0027 Pantheon (plan id M15): Hadrian's rotunda with its granite portico, as it stood in AD 211 (Severan restoration of 202).

    blender --background --factory-startup --python models/lm-0027_pantheon_build.py

Builds lm-0027_pantheon_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the rotunda on its floor (Z = 0). +Y is the front (the portico, facing north); the door is on +Y.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
from lm_common import Sink, column, wall

NAME = 'lm-0027_pantheon'
RO, RI = 28.4, 21.65            # outer and inner radius of the drum (inner 43.3 m across; wall 6.4 m plus the buttressing, Wikipedia)
SIDES = 64                       # one segment is 5.6 degrees; the door gap is two segments
SEG = 2 * math.pi / SIDES
DOOR_Z = 7.4                     # top of the door opening (bronze doors 7.53 m, Wikipedia)
Z_SPR = 21.65                    # springing of the dome = inner radius (the hemisphere)
R_OC, R_OC_OUT = 4.55, 5.4       # oculus (9.1 m across) and the outer rim
RD, ZC = 24.0, 21.6              # outer cap: sphere of radius 24 about (0, 21.6)
ROWS = [(-14.7 + 4.2 * i) for i in range(8)]   # the eight front columns, pitch 4.2 (est)
Y_ROWS = (43.5, 39.0, 34.5)
COL_D, COL_H = 1.5, 14.1         # shaft 1.5 m by 11.9 m plus base and capital (Wikipedia: 40 Roman feet shaft)
Z_ENT = COL_H + 2.8              # architrave, frieze and cornice
PED = 4.6


def cap_z(r):
    return ZC + math.sqrt(RD * RD - r * r)


def inner_z(r):
    return Z_SPR + math.sqrt(RI * RI - r * r)


def shell_profile():
    p = [(RO, DOOR_Z), (RO, 10.0), (RO + 0.7, 10.0), (RO + 0.7, 10.9), (RO, 10.9), (RO, 15.0), (RO + 0.7, 15.0), (RO + 0.7, 15.8),
         (RO, 15.8), (RO, 21.2), (RO + 0.8, 21.2), (RO + 0.8, 22.2)]
    # stepped rings: each step goes in, then up
    for r, z in ((27.4, 23.9), (26.2, 25.5), (25.0, 27.0), (23.8, 28.4), (22.6, cap_z(22.6))):
        p += [(r, p[-1][1]), (r, z)]
    for r in (20.0, 17.0, 13.5, 9.5, R_OC_OUT):
        p.append((r, cap_z(r)))
    p += [(R_OC, cap_z(R_OC_OUT)), (R_OC, inner_z(R_OC))]
    for r in (8.0, 12.0, 15.5, 18.5, 20.5, 21.4):
        p.append((r, inner_z(r)))
    p += [(RI, Z_SPR), (RI, DOOR_Z)]
    return p


def mats_for(p):
    m = []
    for i, (a, b) in enumerate(zip(p, p[1:] + p[:1])):
        if a[0] >= RO - 0.01 and b[0] >= RO - 0.01 and a[1] < 22.3 and b[1] < 22.3:
            m.append('brick')
        elif a[1] >= 22.0 and b[1] >= 22.0 and (a[0] > R_OC_OUT - 0.01 or b[0] > R_OC_OUT - 0.01) and not (a[0] < RI and a[1] == inner_z(a[0])):
            m.append('bronze_gilt')
        else:
            m.append('marble')
    return m


def rotunda(s):
    p = shell_profile()
    ms = []
    outer_n = None
    # outside faces gilt bronze from the first step upward; drum brick; everything facing the inside marble
    k_oc = next(i for i, q in enumerate(p) if q[0] == R_OC and abs(q[1] - cap_z(R_OC_OUT)) < 1e-6)
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]
        if i < k_oc:
            ms.append('brick' if max(a[1], b[1]) <= 22.25 and a[0] >= RO - 0.01 else ('bronze_gilt' if a[1] >= 22.0 else 'brick'))
        else:
            ms.append('marble')
    ms[k_oc - 1] = 'bronze_gilt'
    K.revolve(s, p, ms, sides=SIDES, a0=math.pi / 2, a1=math.pi / 2 + 2 * math.pi)
    # lower drum: a ring sector with the two-segment gap for the door
    low = [(RI, -1.2), (RO, -1.2), (RO, DOOR_Z + 0.2), (RI, DOOR_Z + 0.2)]
    K.revolve(s, low, ['brick', 'brick', 'brick', 'marble'], sides=SIDES - 2, a0=math.pi / 2 + 2 * SEG, a1=math.pi / 2 + 2 * math.pi - 2 * SEG)
    # floor and footing: the footprint
    K.revolve(s, [(0, -1.5), (RO + 1.0, -1.5), (RO + 1.0, 0.0), (0, 0.0)], ['travertine', 'travertine', 'marble', 'marble'],
              sides=SIDES, a0=math.pi / 2, a1=math.pi / 2 + 2 * math.pi)


def portico(s):
    # floor, steps (the forecourt lies 1.3 m below), block behind
    s.gbox(-17.6, 17.6, 28.0, 46.0, -1.5, 0.0, 'travertine', top='travertine')
    for k in range(1, 7):
        s.gbox(-18.0, 18.0, 46.0, 46.0 + 0.55 * (8 - k), -1.6, -1.3 + 1.3 * k / 7.0, 'travertine', top='travertine')
    for i, x in enumerate(ROWS):
        column(s, x, Y_ROWS[0], 0.0, COL_D, COL_H, shaft='granite')
        if i in (1, 2, 5, 6):
            for y in Y_ROWS[1:]:
                column(s, x, y, 0.0, COL_D, COL_H, shaft='granite')
    # entablature: front beam, side beams, and a beam over each inner file
    s.gbox(-16.9, 16.9, Y_ROWS[0] - 1.0, Y_ROWS[0] + 1.0, COL_H - 0.05, Z_ENT, 'marble')
    for x in (ROWS[0], ROWS[7], ROWS[1], ROWS[2], ROWS[5], ROWS[6]):
        s.gbox(x - 1.0, x + 1.0, 30.0, Y_ROWS[0], COL_H - 0.05, Z_ENT, 'marble')
    s.gbox(-16.9, 16.9, 30.0, 32.0, COL_H - 0.05, Z_ENT, 'marble')
    # roof: bronze tiles on a gable, marble pediment at the front, a flat underside
    s.prism([(-18.0, Z_ENT - 0.05), (18.0, Z_ENT - 0.05), (0.0, Z_ENT - 0.05 + PED)], 29.5, 45.3, ['bronze_gilt'] * 3, 'marble', axis='y')
    # the block behind the portico, with the doorway through it (the second pediment is the unbuilt higher one)
    wall(s, -17.0, 17.0, -1.2, 22.5, [(-2.9, 2.9, 6.6, True)], 24.0, 31.0, 'brick', axis='x')
    s.prism([(-17.6, 22.4), (17.6, 22.4), (0.0, 27.0)], 24.0, 31.2, ['bronze_gilt'] * 3, 'brick', axis='y')


def build_L0():
    s = Sink()
    rotunda(s)
    portico(s)
    return s


def build_L1():
    s = Sink()
    prof = [(0, -1.0), (RO, -1.0), (RO, 22.0), (22.6, 22.0), (22.6, cap_z(22.6)), (20.0, cap_z(20.0)), (13.5, cap_z(13.5)), (R_OC_OUT, cap_z(R_OC_OUT)), (0, cap_z(R_OC_OUT))]
    K.revolve(s, prof, ['brick'] * 3 + ['bronze_gilt'] * (len(prof) - 3), sides=32)
    s.gbox(-17.6, 17.6, 28.0, 46.0, -1.5, 0.0, 'travertine', top='travertine')
    s.gbox(-16.9, 16.9, 33.5, 44.5, 0.0, Z_ENT, 'granite')
    s.prism([(-18.0, Z_ENT - 0.05), (18.0, Z_ENT - 0.05), (0.0, Z_ENT - 0.05 + PED)], 29.5, 45.3, ['bronze_gilt'] * 3, 'marble', axis='y')
    s.gbox(-17.0, 17.0, 24.0, 31.0, -1.2, 22.5, 'brick')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
