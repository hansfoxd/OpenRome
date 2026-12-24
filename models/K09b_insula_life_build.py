"""K09b insula life: the clutter of lived-in tenements, roofs and courts.
(Parts). Every size is an estimate (grade D).

    blender --background --factory-startup --python models/K09b_insula_life_build.py
    python3 tools/models/convert.py --strict --allow-open models/K09b_insula_life.glb

Frame: +X along, +Y out or front, Z up. Free-standing parts (roof hut, pergola, cistern head, rubble, wall stub)
have their origin at the centre on the ground. Wall-mounted parts have it at the wall fixing on the wall line
(the wall face is the plane Y = 0), +Y out of the wall:
  K09b_laundry_pole        at the window sill (sill top Z = 0); pole 2.2 out with two cloths
  K09b_laundry_line_0300   at the left end of the line (Z = 0 on the line), running 3.0 along +X to the far wall
  K09b_planter             at the window sill (sill top Z = 0), left end of a std window (0.9)
  K09b_shore, K09b_buttress, K09b_scaffold_bay_0300   at the foot of the wall (ground Z = 0)
Bottoms below ground and backs inside the wall are left open; cloths are 2 cm thick with open edges.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run


def laundry_pole():
    """A pole from the sill, rising 0.3 over 2.2 out, with two cloths 0.5 wide hanging 0.8 under it."""
    s = Sink()
    y0, z0, y1, z1 = -0.05, 0.05, 2.2, 0.35
    s.beam((0, y0, z0), (0, y1, z1), 0.05, 0.05, 'timber', faces='sSuU')
    zp = lambda y: z0 + (z1 - z0) * (y - y0) / (y1 - y0)
    for a, b in ((0.7, 1.2), (1.45, 1.95)):
        s.prism([(a, zp(a) - 0.8), (b, zp(b) - 0.8), (b, zp(b)), (a, zp(a))], 'x', -0.01, 0.01, 'cloth', skip=(2,))
    return s


def laundry_line():
    """A line 3.0 across an alley with three cloths hanging from it."""
    s = Sink()
    s.beam((0, 0, 0), (3.0, 0, 0), 0.03, 0.03, 'timber', faces='sSuU')
    for a, b, h in ((0.3, 0.9, 0.8), (1.2, 1.7, 0.6), (2.0, 2.7, 0.9)):
        s.box(a, b, -0.01, 0.01, -h, 0.0, 'cloth', 'yYz')
    return s


def pot(s, cx, cy):
    """Tapered terracotta pot 0.2 high, a pyramid of leaves filling and spilling over its mouth."""
    b, t, h = 0.08, 0.11, 0.2
    lo = [(cx - b, cy - b), (cx + b, cy - b), (cx + b, cy + b), (cx - b, cy + b)]
    hi = [(cx - t, cy - t), (cx + t, cy - t), (cx + t, cy + t), (cx - t, cy + t)]
    for i in range(4):
        j = (i + 1) % 4
        mx, my = (lo[i][0] + lo[j][0]) / 2 - cx, (lo[i][1] + lo[j][1]) / 2 - cy
        s.poly([(lo[i][0], lo[i][1], -0.02), (lo[j][0], lo[j][1], -0.02), (hi[j][0], hi[j][1], h), (hi[i][0], hi[i][1], h)],
               (mx, my, 0), 'terracotta')
    f, zb, apex = 0.125, h - 0.01, h + 0.27
    base = [(cx - f, cy - f), (cx + f, cy - f), (cx + f, cy + f), (cx - f, cy + f)]
    for i in range(4):
        j = (i + 1) % 4
        mx, my = (base[i][0] + base[j][0]) / 2 - cx, (base[i][1] + base[j][1]) / 2 - cy
        s.poly([(base[i][0], base[i][1], zb), (base[j][0], base[j][1], zb), (cx, cy, apex)], (mx, my, 0.1), 'foliage')


def planter():
    """Two pots and a trough on a std window sill (0.9 wide, 0.25 reveal and 0.1 proud)."""
    s = Sink()
    pot(s, 0.05, -0.04)
    pot(s, 0.85, -0.04)
    s.box(0.25, 0.65, -0.14, 0.06, -0.02, 0.15, 'terracotta', 'xXyY')
    s.prism([(-0.16, 0.12), (0.08, 0.12), (-0.04, 0.34)], 'x', 0.23, 0.67, 'foliage', skip=(0,))
    return s


def roof_hut():
    """Plank hut 3.0 by 2.4 on a roof terrace, a pent of planks from 2.2 at the back, a door at the front."""
    s = Sink()
    hb, hf = 2.1, 1.85          # wall tops, 2 to 3 cm up inside the pent
    s.prism([(-1.2, 0), (1.2, 0), (1.2, hf), (-1.2, hb)], 'x', -1.5, 1.5, 'timber', skip=(0, 2))
    s.prism([(-1.4, 2.1), (1.4, 1.8), (1.4, 1.9), (-1.4, 2.2)], 'x', -1.65, 1.65, 'wood_weathered',
            mats=['timber', 'wood_weathered', 'wood_weathered', 'wood_weathered'])
    s.box(-0.4, 0.4, 1.15, 1.25, -0.02, 1.7, 'wood_weathered', 'xXYZ')
    return s


def pergola():
    """Four posts 2.3 high on 3.0 by 2.4, two beams along X on them, two rafter boards across the beams."""
    s = Sink()
    for x in (-1.4, 1.4):
        for y in (-1.1, 1.1):
            s.box(x - 0.06, x + 0.06, y - 0.06, y + 0.06, -0.05, 2.25, 'timber', 'xXyY')
    for y in (-1.1, 1.1):
        s.box(-1.6, 1.6, y - 0.07, y + 0.07, 2.2, 2.38, 'timber', 'xXyYz')
    for x in (-0.75, 0.75):
        s.box(x - 0.02, x + 0.02, -1.3, 1.3, 2.36, 2.48, 'wood_weathered', 'xX')
    return s


def shore():
    """Raking prop 4.5 long from a sole plate 2.65 out to a wall plate at 3.7."""
    s = Sink()
    s.box(-0.12, 0.12, -0.05, 0.15, 2.6, 4.4, 'timber', 'xXYzZ')
    s.box(-0.15, 0.15, 2.2, 3.2, -0.05, 0.15, 'timber', 'xXyYZ')
    s.beam((0, 2.65, 0.08), (0, 0.02, 3.7), 0.2, 0.2, 'wood_weathered', faces='sSuU')
    return s


def buttress():
    """Brick buttress 0.9 wide, 1.2 out at the foot, sloping back to the wall at 3.6."""
    s = Sink()
    s.prism([(-0.05, -0.3), (1.2, -0.3), (1.2, 0.9), (0.25, 3.6), (-0.05, 3.6)], 'x', -0.45, 0.45, 'brick',
            skip=(0, 4))
    return s


def scaffold_bay():
    """One 3.0 bay of pole scaffold 1.2 out: standards at 0.75 and 2.25, plank lifts at 2.2 and 4.4 on
    ledgers, a guard rail over each, a brace across the front."""
    s = Sink()
    for x in (0.75, 2.25):
        for y in (0.2, 1.1):
            s.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, -0.1, 6.4, 'wood_weathered', 'xXyYZ')
    for z in (2.2, 4.4):
        s.box(0, 3.0, 0.1, 1.2, z, z + 0.05, 'timber', 'yYzZ')
        for y in (0.2, 1.1):
            s.box(0, 3.0, y - 0.04, y + 0.04, z - 0.07, z + 0.01, 'wood_weathered', 'yYz')
        s.box(0, 3.0, 1.07, 1.13, z + 0.97, z + 1.03, 'wood_weathered', 'yYzZ')
    s.beam((0.75, 1.185, 0.1), (2.25, 1.185, 2.12), 0.06, 0.06, 'wood_weathered', up=(0, 1, 0))
    return s


def cistern_head():
    """Brick well head 0.9 across (10 sides), 0.8 high, a timber lid let into its top."""
    s = Sink()
    s.cyl(0, 0, 0.45, -0.1, 0.8, 'brick', sides=10)
    s.cyl(0, 0, 0.42, 0.78, 0.86, 'timber', sides=10)
    return s


def rubble_heap():
    """Fallen brick 3.0 by 2.0, 0.9 high, with two charred beams lying in it."""
    s = Sink()
    s.hull([(-1.5, -0.5, -0.1), (-0.6, -1.0, -0.1), (1.1, -0.9, -0.1), (1.5, 0.4, -0.1), (-0.4, 1.0, -0.1),
            (-0.2, 0.0, 0.9), (0.6, -0.2, 0.7), (-0.9, 0.3, 0.5), (0.9, 0.5, 0.35), (-0.7, -0.6, 0.3)], 'brick')
    s.beam((-1.35, 0.75, 0.02), (0.5, -0.35, 0.95), 0.2, 0.18, 'wood_weathered')
    s.beam((0.15, 0.95, 0.05), (1.6, -0.55, 0.3), 0.18, 0.16, 'wood_weathered')
    return s


def wall_stub():
    """Broken brick wall 3.0 long and 0.45 thick, stepping down from 2.4 to 0.6."""
    s = Sink()
    out = [(-1.5, -0.2), (1.5, -0.2), (1.5, 0.6), (0.45, 0.7), (0.4, 1.55), (-0.45, 1.65), (-0.5, 2.4), (-1.5, 2.4)]
    s.prism(out, 'y', -0.225, 0.225, 'brick', skip=(0,))
    return s


PARTS = [
    ('K09b_laundry_pole', laundry_pole, 28),
    ('K09b_laundry_line_0300', laundry_line, 30),
    ('K09b_planter', planter, 40),
    ('K09b_roof_hut', roof_hut, 44),
    ('K09b_pergola', pergola, 60),
    ('K09b_shore', shore, 36),
    ('K09b_buttress', buttress, 16),
    ('K09b_scaffold_bay_0300', scaffold_bay, 120),
    ('K09b_cistern_head', cistern_head, 60),
    ('K09b_rubble_heap', rubble_heap, 40),
    ('K09b_wall_stub', wall_stub, 30),
]

run('K09b_insula_life', {n: f() for n, f, _ in PARTS}, HERE, budget={n: b for n, _, b in PARTS})
