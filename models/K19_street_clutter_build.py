"""K19 street margin: the props of a widened footway.

    blender --background --factory-startup --python models/K19_street_clutter_build.py
    python3 tools/models/convert.py --strict --allow-open models/K19_street_clutter.glb

The paving is a generator (src/world/edgefill.js); these are the props it sets down by seed.
Origin on the ground. Wall-backed parts (bench, door step, amphorae): origin on the wall line, +Y out,
centred on X. Every size but the bench's is an estimate, as in the spec. Bottoms below ground are open.
  K19_bench_0200       masonry bench 2.0 by 0.4, 0.4 high, stretched along X 1 to 4 m.
  K19_guard_stone      10-sided post 0.3 across, 0.6 high, rounded top.
  K19_door_step        0.9 by 0.45, 0.2 high.
  K19_amphora_group    three jars upright in a low crate of straw, 1.2 by 0.5, 0.9 high; stands free.
  K19_dolium           storage jar sunk in the ground, 1.0 across, 0.7 showing.
  K19_rubble_heap      1.6 by 1.0, 0.45 high, broken tile and stone.
  K19_stall            trestle table 1.6 by 0.7, 0.8 high, cloth on four poles at 2.3; centred.
Added for high-density regions:
  K19_cart             two-wheeled hand cart 2.6 long with shafts, 1.1 wide, load 0.9 high; centred, shafts to +X.
  K19_amphora_stack    five jars upright in a low crate of straw, 1.2 by 0.9, 0.9 high; stands free.
  K19_crate_stack      three timber crates and a sack, 1.1 by 0.6, 0.9 high, against the wall.
  K19_barrels          two barrels 0.5 across, 0.8 high, against the wall.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

FOOT = -0.1


def bench():
    s = Sink()
    s.box(-1.0, 1.0, 0.0, 0.4, FOOT, 0.4, 'stucco_white', 'xXYZ')   # its back is against the wall
    return s


def guard_stone():
    s = Sink()
    s.lathe(0, 0, [(0.15, FOOT), (0.15, 0.5), (0.0, 0.6)], 'travertine')
    return s


def door_step():
    s = Sink()
    s.box(-0.45, 0.45, 0.0, 0.45, FOOT, 0.2, 'travertine', 'xXYZ')
    return s


# The part of an amphora that shows above the straw it is packed in: belly, shoulder, neck and lip, 6 sides.
AMPHORA = [(0.14, 0.25), (0.18, 0.5), (0.12, 0.7), (0.06, 0.78), (0.08, 0.92)]


def amphora_crate(x, depth, jars):
    """Jars standing upright in a low timber crate filled with straw. An amphora has a pointed foot and cannot stand
    or lie by itself, and most of these are set down in the open, so the crate holds them: no wall is needed."""
    s = Sink()
    s.box(-x, x, 0.0, depth, FOOT, 0.30, 'timber', 'xXyYZ')
    s.box(-x + 0.05, x - 0.05, 0.05, depth - 0.05, 0.30, 0.34, 'sand', 'xXyYZ')   # straw
    for cx, cy, k in jars:
        s.lathe(cx, cy, [(r, z * k if z > 0.3 else z) for r, z in AMPHORA], 'terracotta', sides=6)
    return s


def amphora_group():
    return amphora_crate(0.58, 0.48, [(-0.36, 0.24, 1.0), (0.0, 0.24, 0.95), (0.36, 0.24, 0.98)])


def dolium():
    s = Sink()
    s.lathe(0, 0, [(0.5, -0.3), (0.5, 0.52), (0.36, 0.66), (0.30, 0.70)], 'terracotta')
    return s


def rubble_heap():
    s = Sink()
    s.hull([(-0.8, -0.3, -0.05), (-0.5, -0.5, -0.05), (0.1, -0.5, -0.05), (0.8, -0.2, -0.05), (0.7, 0.35, -0.05),
            (0.0, 0.5, -0.05), (-0.6, 0.4, -0.05), (-0.3, -0.1, 0.38), (0.2, 0.05, 0.45), (0.45, -0.15, 0.25),
            (-0.15, 0.25, 0.3)], 'terracotta')
    s.hull([(-0.75, 0.1, -0.05), (-0.2, -0.45, -0.05), (0.25, -0.3, -0.05), (0.1, 0.4, -0.05),
            (-0.5, 0.45, -0.05), (-0.35, 0.05, 0.33), (-0.05, -0.1, 0.36)], 'travertine')
    return s


def stall():
    s = Sink()
    s.box(-0.8, 0.8, -0.35, 0.35, 0.74, 0.8, 'timber')                 # table top
    for x in (-0.55, 0.55):
        s.box(x - 0.04, x + 0.04, -0.3, 0.3, FOOT, 0.74, 'timber', 'xXyY')   # trestles
    for x in (-0.9, 0.9):
        for y in (-0.5, 0.5):
            s.box(x - 0.03, x + 0.03, y - 0.03, y + 0.03, FOOT, 2.3, 'timber', 'xXyY')   # poles, under the cloth
    s.box(-0.97, 0.97, -0.57, 0.57, 2.28, 2.34, 'sand')                # cloth
    return s


def cart():
    s = Sink()
    s.box(-0.85, 0.85, -0.45, 0.45, 0.50, 0.58, 'timber', 'xXyYZ')            # bed
    s.box(-0.55, 0.45, -0.35, 0.35, 0.58, 0.95, 'timber', 'xXyYZ')            # load: boxes and sacks
    for sy in (-1, 1):                                                       # wheels, outer face only: the bed hides the inside
        yo, yi = sy * 0.60, sy * 0.54
        ring = [(0.55 * math.cos(2 * math.pi * (i + 0.5) / 10), 0.55 * math.sin(2 * math.pi * (i + 0.5) / 10) + 0.55) for i in range(10)]
        s.poly([(x, yo, z) for x, z in ring], (0, sy, 0), 'timber')
        for i in range(10):
            (xa, za), (xb, zb) = ring[i], ring[(i + 1) % 10]
            s.poly([(xa, yo, za), (xb, yo, zb), (xb, yi, zb), (xa, yi, za)], ((xa + xb) / 2, 0, (za + zb) / 2 - 0.55), 'timber')
        s.box(0.85, 1.70, sy * 0.28, sy * 0.28 + 0.07, 0.55, 0.62, 'timber', 'xXyYZ')              # shaft, bed to the puller
    return s


def amphora_stack():
    return amphora_crate(0.60, 0.86, [(-0.37, 0.24, 1.0), (0.0, 0.24, 0.97), (0.37, 0.24, 1.0),
                                      (-0.37, 0.62, 0.95), (0.0, 0.62, 1.0)])     # one is sold


def crate_stack():
    s = Sink()
    s.box(-0.55, -0.02, 0.0, 0.55, FOOT, 0.4, 'timber', 'xXyYZ')
    s.box(0.02, 0.5, 0.0, 0.55, FOOT, 0.4, 'timber', 'xXyYZ')
    s.box(-0.45, 0.1, 0.02, 0.5, 0.4, 0.8, 'timber', 'xXyYZ')
    s.hull([(0.2, 0.08, 0.4), (0.52, 0.06, 0.4), (0.6, 0.3, 0.4), (0.5, 0.52, 0.4), (0.22, 0.5, 0.4),
            (0.18, 0.28, 0.55), (0.3, 0.1, 0.78), (0.5, 0.15, 0.8), (0.52, 0.42, 0.75), (0.3, 0.42, 0.82)], 'sand')   # a sack
    return s


def barrels():
    s = Sink()
    for cx in (-0.3, 0.3):
        s.lathe(cx, 0.28, [(0.2, FOOT), (0.25, 0.4), (0.2, 0.8)], 'timber', sides=8)
    return s


run('K19_street_clutter', {
    'K19_bench_0200': bench(),
    'K19_guard_stone': guard_stone(),
    'K19_door_step': door_step(),
    'K19_amphora_group': amphora_group(),
    'K19_dolium': dolium(),
    'K19_rubble_heap': rubble_heap(),
    'K19_stall': stall(),
    'K19_cart': cart(),
    'K19_amphora_stack': amphora_stack(),
    'K19_crate_stack': crate_stack(),
    'K19_barrels': barrels(),
}, HERE, budget={**{k: 100 for k in ('K19_bench_0200', 'K19_guard_stone', 'K19_door_step', 'K19_amphora_group',
                                   'K19_dolium', 'K19_rubble_heap', 'K19_stall', 'K19_cart', 'K19_amphora_stack',
                                   'K19_crate_stack', 'K19_barrels')}, 'K19_amphora_group': 200, 'K19_amphora_stack': 320})
