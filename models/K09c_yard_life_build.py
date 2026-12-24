"""K09c yard life: what fills the walled yards and courts of an ordinary quarter (kitchen gardens, animals, a well,
workshop spill-over, household clutter, a lararium) and the peristyle gardens of the better houses. Spec:
the design (Yards). Every size is an estimate (grade D).

    blender --background --factory-startup --python models/K09c_yard_life_build.py
    python3 tools/models/convert.py --strict --allow-open models/K09c_yard_life.glb

Frame: +X along, +Y front, Z up, origin at the centre on the ground; the lararium has its origin at the foot of
the wall on the wall line (the wall face is the plane Y = 0), +Y out of the wall. Bottoms on the ground are left
open; plant rows and leaves are closed prisms.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run


def veg_bed():
    """A raised bed 3.0 by 1.2, a timber edge 0.25 high, earth, three rows of greens."""
    s = Sink()
    s.box(-1.5, 1.5, -0.6, 0.6, 0.0, 0.25, 'timber', 'xXyY')
    s.box(-1.5, 1.5, -0.6, 0.6, 0.0, 0.25, 'ground', 'Z')
    for y in (-0.35, 0.0, 0.35):
        s.prism([(y - 0.12, 0.25), (y + 0.12, 0.25), (y, 0.5)], 'x', -1.35, 1.35, 'foliage_shrub', skip=(0,))
    return s


def herb_bed():
    """A square bed 1.2 by 1.2 edged in tufa with four clumps of herbs."""
    s = Sink()
    s.box(-0.6, 0.6, -0.6, 0.6, 0.0, 0.2, 'tufa', 'xXyY')
    s.box(-0.6, 0.6, -0.6, 0.6, 0.0, 0.2, 'ground', 'Z')
    for cx, cy in ((-0.27, -0.27), (0.27, -0.27), (-0.27, 0.27), (0.27, 0.27)):
        s.box(cx - 0.18, cx + 0.18, cy - 0.18, cy + 0.18, 0.2, 0.55, 'foliage', 'xXyYZ')
    return s


def vine_pergola():
    """Four posts, two beams and a vine canopy 3.0 by 2.4, 2.4 high."""
    s = Sink()
    for x in (-1.4, 1.4):
        for y in (-1.1, 1.1):
            s.box(x - 0.07, x + 0.07, y - 0.07, y + 0.07, 0.0, 2.3, 'timber', 'xXyY')
    for y in (-1.1, 1.1):
        s.box(-1.5, 1.5, y - 0.08, y + 0.08, 2.3, 2.42, 'timber', 'xXyYz')
    s.box(-1.6, 1.6, -1.3, 1.3, 2.42, 2.62, 'foliage', 'xXyYzZ')
    return s


def coop():
    """A chicken coop 1.4 by 1.0 on four legs, a pent roof, a ramp, and a fenced run in front."""
    s = Sink()
    for x in (-0.6, 0.6):
        for y in (-0.4, 0.4):
            s.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, 0.0, 0.45, 'timber', 'xXyY')
    s.box(-0.7, 0.7, -0.5, 0.5, 0.45, 1.2, 'wood_weathered', 'xXyYz')
    s.prism([(-0.6, 1.25), (0.6, 1.1), (0.6, 1.16), (-0.6, 1.31)], 'x', -0.8, 0.8, 'tile')
    s.prism([(0.5, 0.45), (0.55, 0.5), (1.1, 0.03), (1.05, 0.0)], 'x', -0.12, 0.12, 'timber', ends=(False, False))
    s.box(-0.9, 0.9, 1.6, 1.64, 0.0, 0.6, 'wood_weathered', 'yY')
    for x in (-0.9, 0.9):
        s.box(x - 0.02, x + 0.02, 0.5, 1.6, 0.0, 0.6, 'wood_weathered', 'xX')
    return s


def sty():
    """A pig sty 2.6 by 2.0: low rubble walls 0.9 high, a tiled lean-to over the back half, a trough."""
    s = Sink()
    t = 0.25
    s.box(-1.3, 1.3, -1.0, -1.0 + t, 0.0, 0.9, 'tufa', 'xXyYZ')
    s.box(-1.3, -0.3, 1.0 - t, 1.0, 0.0, 0.9, 'tufa', 'xXyYZ')
    s.box(0.5, 1.3, 1.0 - t, 1.0, 0.0, 0.9, 'tufa', 'xXyYZ')
    for x0, x1 in ((-1.3, -1.3 + t), (1.3 - t, 1.3)):
        s.box(x0, x1, -1.0 + t, 1.0 - t, 0.0, 0.9, 'tufa', 'xXZ')
    s.prism([(-1.1, 1.7), (0.0, 1.3), (0.0, 1.36), (-1.1, 1.76)], 'x', -1.4, 1.4, 'tile')
    for x in (-1.2, 1.2):
        s.box(x - 0.06, x + 0.06, -0.06, 0.06, 0.9, 1.3, 'timber', 'xXyY')
    s.box(-0.5, 0.5, 0.3, 0.6, 0.0, 0.35, 'tufa', 'xXyYZ')
    return s


def stable():
    """A lean-to stable 3.6 by 2.6: a back wall, two posts, a tiled pent roof, a manger and a heap of straw."""
    s = Sink()
    s.box(-1.8, 1.8, -1.3, -1.05, 0.0, 2.6, 'brick', 'xXyYZ')
    for x in (-1.7, 1.7):
        s.box(x - 0.1, x + 0.1, 1.0, 1.2, 0.0, 2.0, 'timber', 'xXyY')
    s.prism([(-1.4, 2.7), (1.4, 2.0), (1.4, 2.08), (-1.4, 2.78)], 'x', -1.95, 1.95, 'tile')
    s.box(-1.2, 0.4, -1.05, -0.55, 0.0, 0.8, 'timber', 'xXyYZ')
    s.prism([(-0.9, 0.0), (0.0, 0.0), (0.0, 0.0), (-0.45, 0.55)], 'x', 0.6, 1.6, 'sand', skip=(0,))
    return s


def hearth():
    """An open cooking hearth: a stone block 1.0 by 0.8, 0.5 high, with a pot on it."""
    s = Sink()
    s.box(-0.5, 0.5, -0.4, 0.4, 0.0, 0.5, 'tufa', 'xXyY')
    s.box(-0.5, 0.5, -0.4, 0.4, 0.0, 0.5, 'basalt_dark', 'Z')
    s.cyl(0.0, 0.0, 0.2, 0.5, 0.8, 'terracotta', sides=6)
    return s


def dung_heap():
    """A heap of dung and straw 1.4 by 1.0, 0.5 high."""
    s = Sink()
    s.prism([(-0.5, 0.0), (0.5, 0.0), (0.25, 0.45), (-0.2, 0.5)], 'x', -0.7, 0.7, 'trampled', skip=(0,))
    return s


def latrine():
    """A timber privy 1.0 by 1.0, 2.0 high, with a pent roof; door at the front."""
    s = Sink()
    s.box(-0.5, 0.5, -0.5, 0.5, 0.0, 1.9, 'wood_weathered', 'xXyY')
    s.prism([(-0.6, 2.05), (0.6, 1.85), (0.6, 1.92), (-0.6, 2.12)], 'x', -0.6, 0.6, 'timber')
    s.box(-0.3, 0.3, 0.5, 0.52, 0.0, 1.7, 'timber', 'Y')
    return s


def water_jars():
    """Three water jars on the ground, 0.7 high."""
    s = Sink()
    for cx, cy, h in ((-0.35, 0.0, 0.7), (0.3, -0.15, 0.6), (0.2, 0.35, 0.55)):
        s.lathe(cx, cy, [(0.12, 0.0), (0.24, h * 0.45), (0.1, h)], 'terracotta', sides=6)
    return s


def loom():
    """An upright warp-weighted loom 1.6 wide, 1.9 high, leaning on two posts, with the warp and a cloth started."""
    s = Sink()
    for x in (-0.8, 0.8):
        s.beam((x, 0.0, 0.0), (x, -0.25, 1.9), 0.1, 0.1, 'timber', faces='sSuUE')
    s.beam((-0.9, -0.22, 1.8), (0.9, -0.22, 1.8), 0.09, 0.09, 'timber')
    s.box(-0.72, 0.72, -0.16, -0.13, 0.5, 1.75, 'cloth', 'yY')
    s.box(-0.72, 0.72, -0.12, -0.04, 0.35, 0.45, 'terracotta', 'xXyYzZ')
    return s


def statue():
    """A garden statue: a travertine plinth 0.7 square, 1.0 high, and a draped marble figure 1.6 high."""
    s = Sink()
    s.box(-0.35, 0.35, -0.35, 0.35, 0.0, 1.0, 'travertine', 'xXyYZ')
    s.lathe(0.0, 0.0, [(0.22, 0.95), (0.2, 1.9), (0.16, 2.35), (0.11, 2.45), (0.0, 2.6)], 'marble', sides=8)
    return s


def lararium():
    """A household shrine on a yard wall: a painted niche 0.8 wide, 0.9 high, its sill 1.2 up, under a pediment."""
    s = Sink()
    s.box(-0.5, 0.5, -0.02, 0.06, 1.05, 2.15, 'stucco_white', 'xXyYzZ')
    s.box(-0.4, 0.4, 0.03, 0.05, 1.2, 1.95, 'painted_red', 'Y')
    s.box(-0.5, 0.5, 0.06, 0.3, 1.05, 1.2, 'travertine', 'xXyYzZ')
    s.prism([(-0.55, 2.15), (0.55, 2.15), (0.0, 2.45)], 'y', -0.02, 0.18, 'terracotta')
    return s


PARTS = [
    ('K09c_veg_bed', veg_bed, 40),
    ('K09c_herb_bed', herb_bed, 60),
    ('K09c_vine_pergola', vine_pergola, 80),
    ('K09c_coop', coop, 80),
    ('K09c_sty', sty, 100),
    ('K09c_stable', stable, 70),
    ('K09c_hearth', hearth, 30),
    ('K09c_dung_heap', dung_heap, 12),
    ('K09c_latrine', latrine, 24),
    ('K09c_water_jars', water_jars, 100),
    ('K09c_loom', loom, 50),
    ('K09c_statue', statue, 80),
    ('K09c_lararium', lararium, 40),
]

run('K09c_yard_life', {n: f() for n, f, _ in PARTS}, HERE, budget={n: b for n, _, b in PARTS})
