"""K13 lacus, the neighbourhood street fountain.

    blender --background --factory-startup --python models/K13_lacus_build.py
    python3 tools/models/convert.py --strict --allow-open models/K13_lacus.glb

Parts (origin on the ground at the basin's centre, +Y towards the spout side; `wall`: origin on the wall
line, +Y out of the wall):
  K13_lacus        four upright slabs, 1.70 by 1.45 outside, 0.85 high; the long slabs run past the short
                   ones; spout block on the +Y slab with a bronze mask panel; water 0.10 below the rim.
  K13_lacus_tufa   the same in tufa.
  K13_lacus_wall   half basin 1.50 by 0.75 against a wall, spout panel on the wall.
Slabs go 0.3 below the floor, so a sloping floor never shows under them. Bottoms are left open.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

L, W, H, T = 1.70, 1.45, 0.85, 0.28   # outside length, width, rim height, slab thickness
FOOT = -0.3
WATER = H - 0.10


def lacus(stone):
    s = Sink()
    hl, hw = L / 2, W / 2
    for sign in (-1, 1):                                          # long slabs, the full length
        y0, y1 = sorted((sign * hw, sign * (hw - T)))
        s.box(-hl, hl, y0, y1, FOOT, H, stone, 'xXyYZ')
    for sign in (-1, 1):                                          # short slabs, sunk 3 cm into the long ones
        x0, x1 = sorted((sign * hl - sign * 0.0, sign * (hl - T)))
        x0, x1 = sorted((sign * (hl - 0.02), sign * (hl - T)))
        s.box(x0, x1, -(hw - T) - 0.03, (hw - T) + 0.03, FOOT, H - 0.02, stone, 'xXZ')
    s.box(-hl + T - 0.01, hl - T + 0.01, -(hw - T) - 0.01, (hw - T) + 0.01, FOOT, WATER, 'water', 'Z')   # water face
    s.box(-0.225, 0.225, hw - T - 0.05, hw + 0.05, H - 0.05, H + 0.60, stone, 'xXyYZ')   # spout block, 5 cm proud
    s.box(-0.10, 0.10, hw - T - 0.08, hw - T - 0.04, H + 0.18, H + 0.38, 'bronze', 'xXyZz')   # mask panel
    return s


def lacus_wall():
    s = Sink()
    hl, d = 0.75, 0.75
    s.box(-hl, hl, d - T, d, FOOT, H, 'travertine', 'xXyYZ')           # front slab
    for sign in (-1, 1):
        x0, x1 = sorted((sign * (hl - 0.02), sign * (hl - T)))
        s.box(x0, x1, -0.05, d - T + 0.03, FOOT, H - 0.02, 'travertine', 'xXZ')
    s.box(-hl + T - 0.01, hl - T + 0.01, -0.05, d - T + 0.01, FOOT, WATER, 'water', 'Z')
    s.box(-0.35, 0.35, -0.05, 0.10, H - 0.30, H + 0.75, 'travertine', 'xXyYZz')   # spout panel on the wall
    s.box(-0.10, 0.10, 0.08, 0.13, H + 0.25, H + 0.45, 'bronze', 'xXYZz')
    return s


run('K13_lacus', {
    'K13_lacus': lacus('travertine'),
    'K13_lacus_tufa': lacus('tufa'),
    'K13_lacus_wall': lacus_wall(),
}, HERE, budget={'K13_lacus': 150, 'K13_lacus_tufa': 150, 'K13_lacus_wall': 150})
