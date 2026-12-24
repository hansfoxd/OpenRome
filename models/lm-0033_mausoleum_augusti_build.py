"""lm-0033 Mausoleum Augusti: the tomb of Augustus in the northern Campus Martius, a travertine drum under concentric planted terraces,
a column of earth crowned by a bronze statue of Augustus, with two granite obelisks and two bronze pillars at the entrance, as in AD 211.

    blender --background --factory-startup --python models/lm-0033_mausoleum_augusti_build.py

Builds lm-0033_mausoleum_augusti_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the tomb on the ground (Z = 0). +Y is the entrance side (south at heading 180).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
from lm_common import Sink

NAME = 'lm-0033_mausoleum_augusti'
R = 45.0                         # outer drum radius (90 m across, Wikipedia)
SIDES = 64                       # one segment 4.4 m wide: the entrance is one segment
SEG = 2 * math.pi / SIDES
A0 = math.pi / 2 - SEG / 2       # grid so that a segment boundary pair brackets +Y
DOOR_H = 5.5
CORE = 36.0                      # radius of the solid core behind the entrance passage
TOP = 35.8                       # top of the mound


def terrace_z(r):
    """Height of the earth surface at radius r on the lower two terraces (for the cypresses)."""
    if r >= 38.0:
        return 12.0 + (44.2 - r) / 6.2 * 2.0
    return 20.0 + (38.0 - r) / 8.0 * 2.5


def tree(s, x, y, z, h=8.0, w=1.5):
    K.revolve(s, [(0, z - 0.2), (w, z - 0.2), (w * 0.7, z + h * 0.45), (0, z + h)], 'foliage_cypress', sides=6, cx=x, cy=y)


def obelisk(s, x, y):
    s.gbox(x - 1.2, x + 1.2, y - 1.2, y + 1.2, 0.0, 1.0, 'granite')
    K.revolve(s, [(0, 1.0), (1.45, 1.0), (0.95, 13.2), (0, 14.8)], 'granite', sides=4, cx=x, cy=y, a0=math.pi / 4, a1=math.pi / 4 + 2 * math.pi)


def build_L0():
    s = Sink()
    K.revolve(s, [(0, -1.5), (R + 1.5, -1.5), (R + 1.5, 0.0), (0, 0.0)], ['travertine'] * 4, sides=SIDES)      # footprint
    K.revolve(s, [(0, -1.2), (CORE, -1.2), (CORE, DOOR_H + 0.1), (0, DOOR_H + 0.1)], 'tufa', sides=SIDES)      # solid core
    K.revolve(s, [(CORE - 1.0, -1.0), (R, -1.0), (R, DOOR_H + 0.1), (CORE - 1.0, DOOR_H + 0.1)], 'travertine',
              sides=SIDES - 1, a0=A0 + SEG, a1=A0 + 2 * math.pi)       # the drum wall, open at the entrance segment
    prof = [(0, DOOR_H - 0.1), (R, DOOR_H - 0.1), (R, 11.0), (R + 0.8, 11.0), (R + 0.8, 12.0), (44.2, 12.0), (38.0, 14.0), (38.0, 20.0), (30.0, 22.5),
            (30.0, 27.5), (20.0, 31.0), (10.0, 34.0), (3.5, TOP), (0, TOP)]
    mats = ['travertine'] * 3 + ['travertine', 'foliage_shrub', 'foliage_shrub', 'tufa', 'foliage_shrub', 'tufa', 'foliage_shrub', 'foliage_shrub',
                                 'foliage_shrub', 'foliage_shrub', 'foliage_shrub']
    K.revolve(s, prof, mats, sides=SIDES, a0=A0, a1=A0 + 2 * math.pi)
    K.revolve(s, [(0, TOP - 0.2), (3.2, TOP - 0.2), (3.2, 38.5), (0, 38.5)], 'travertine', sides=12)       # pedestal
    K.revolve(s, [(0, 38.4), (1.4, 38.4), (1.2, 40.5), (0.8, 41.8), (0.6, 43.0), (0, 43.4)], 'bronze_gilt', sides=10)   # the statue
    for r, n, ph in ((41.5, 22, 0.0), (34.0, 17, 0.2)):
        for k in range(n):
            a = 2 * math.pi * (k + ph) / n
            tree(s, r * math.cos(a), r * math.sin(a), terrace_z(r))
    for sx in (-1, 1):
        obelisk(s, sx * 6.5, 50.0)
        s.gbox(sx * 3.4 - 0.4, sx * 3.4 + 0.4, 47.6, 48.4, 0.0, 6.0, 'bronze_gilt')   # bronze pillars with the Res Gestae
    return s


def build_L1():
    s = Sink()
    K.revolve(s, [(0, -1.5), (R + 1.5, -1.5), (R, 11.0), (R, 12.0), (38.0, 14.0), (38.0, 20.0), (30.0, 22.5), (30.0, 27.5), (10.0, 34.0), (3.5, TOP), (0, TOP)],
              ['travertine'] * 3 + ['foliage_shrub'] * 8, sides=24)
    s.gbox(-1.4, 1.4, -1.4, 1.4, TOP, 43.4, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
