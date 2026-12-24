"""K28 yard kit: the temporary and semi-permanent things that cover open ground.

    blender --background --factory-startup --python models/K28_yard_build.py
    python3 tools/models/convert.py --strict --allow-open models/K28_yard.glb

Origin at the part's centre on the ground (Z = 0), +X along its long side, +Y its front. Every size is an estimate
(grade D). Bottoms below ground are open. Triangles are kept low because a lot holds up to a dozen parts.
  K28_tent        hide tent 3.2 by 3.2, ridge 2.3
  K28_hut         barrack hut 8.0 by 3.6, eaves 2.4, ridge 3.4, tile roof
  K28_shed        open timber shed 4.0 by 3.0, roof 2.6 at the back falling to 2.2
  K28_booth       market booth 2.2 by 1.6: counter, four posts, cloth at 2.3
  K28_crate_pile  three crates in two tiers, 2.4 by 0.9, 1.05 high
  K28_sack_heap   a heap of sacks 2.0 by 1.4, 0.8 high
  K28_beam_stack  three tiers of squared timber 1.2 by 1.4, 1.1 high
  K28_stone_pile  four dressed blocks, 2.6 by 1.8, 1.1 high
  K28_cart        hand cart without a load 2.4 by 1.1, wheels 0.9 across, shafts to +X
  K28_beast       an ox or mule standing, 1.8 by 0.7, 1.2 high
  K28_pen         fence 8.0 by 5.0, two rails, 1.2 high
  K28_workshop    open workshop 5.0 by 3.6: roof on four posts, bench, anvil block
  K28_pavilion    large tent 5.0 by 4.0, walls 1.6, ridge 3.0
  K28_awning      cloth lean-to 3.2 by 2.5 on two poles, a chest under it
  K28_wagon       four-wheeled wagon with a covered load, 3.2 by 1.4, pole to +X
  K28_hay_stack   a rounded stack of hay or straw 2.4 across, 1.7 high
  K28_trough      water trough 2.2 by 0.7, 0.55 high
  K28_barrel_pile three standing casks, 1.9 by 1.2, 0.95 high
  K28_wood_pile   a ridge of split firewood 2.6 by 1.2, 0.9 high
  K28_oven        domed bread oven or kiln 1.8 across, 1.3 high
  K28_tarp_heap   a large heap of goods under a cloth, 4.4 by 2.6, 1.3 high
  K28_plank_stack long stack of planks in two tiers, 6.0 by 1.5, 0.85 high
  K28_stall_row   a run of market stalls 6.2 by 1.8: one counter, six posts, cloth at 2.3
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

FOOT = -0.1


def tent():
    s = Sink()
    w, l, h = 1.6, 1.6, 2.3
    s.prism_x([(-w, FOOT), (w, FOOT), (w, 0.0), (0, h), (-w, 0.0)], -l, l, 'sand', ends=True)
    return s


def hut():
    s = Sink()
    L, W, E, R = 4.0, 1.8, 2.4, 3.4
    s.box(-L, L, -W, W, FOOT, E, 'timber', 'xXyY')                                       # walls
    s.prism_x([(-W - 0.4, E - 0.05), (W + 0.4, E - 0.05), (W + 0.4, E + 0.02), (0, R), (-W - 0.4, E + 0.02)],
              -L - 0.4, L + 0.4, 'tile', ends=True)                                      # gabled roof
    s.box(-0.5, 0.5, W, W + 0.05, FOOT, 2.0, 'tufa', 'Y')                                # door panel
    return s


def shed():
    s = Sink()
    for x in (-1.9, 1.9):
        for y in (-1.4, 1.4):
            s.box(x - 0.06, x + 0.06, y - 0.06, y + 0.06, FOOT, 2.6 if y < 0 else 2.2, 'timber', 'xXyY')
    prof = [(-1.7, 2.6), (1.7, 2.2), (1.7, 2.3), (-1.7, 2.7)]
    s.prism_x(prof, -2.2, 2.2, 'tile', ends=True)
    return s


def booth():
    s = Sink()
    s.box(-1.0, 1.0, 0.1, 0.7, FOOT, 0.9, 'timber', 'xXyYZ')                              # counter
    for x in (-1.05, 1.05):
        for y in (-0.7, 0.7):
            s.box(x - 0.04, x + 0.04, y - 0.04, y + 0.04, FOOT, 2.3, 'timber', 'xXyY')
    s.box(-1.15, 1.15, -0.85, 0.85, 2.28, 2.34, 'sand')                                   # cloth
    return s


def crate_pile():
    s = Sink()
    s.box(-1.2, -0.08, -0.42, 0.42, FOOT, 0.5, 'timber', 'xXyYZ')
    s.box(0.02, 1.2, -0.36, 0.46, FOOT, 0.56, 'timber', 'xXyYZ')
    s.box(-0.62, 0.5, -0.33, 0.33, 0.56, 1.05, 'timber', 'xXyYZ')
    return s


def sack_heap():
    s = Sink()
    s.hull([(-1.0, -0.6, FOOT), (1.0, -0.6, FOOT), (1.0, 0.6, FOOT), (-1.0, 0.6, FOOT),
            (-0.6, -0.3, 0.8), (0.5, -0.3, 0.75), (0.5, 0.3, 0.8), (-0.6, 0.3, 0.7)], 'sand')
    return s


def beam_stack():
    s = Sink()
    for k, half in enumerate((0.6, 0.4, 0.19)):                                             # three tiers, each a slab of beams
        s.box(-half, half, -0.7 + 0.04 * k, 0.7 - 0.03 * k, FOOT if k == 0 else k * 0.36, (k + 1) * 0.36, 'timber', 'xXyYZ')
    return s


def stone_pile():
    s = Sink()
    s.box(-1.2, -0.1, -0.7, 0.7, FOOT, 0.55, 'travertine', 'xXyYZ')
    s.box(0.1, 1.2, -0.8, 0.5, FOOT, 0.7, 'travertine', 'xXyYZ')
    s.box(-0.9, 0.0, -0.6, 0.6, 0.55, 1.1, 'travertine', 'xXyYZ')
    s.box(0.2, 1.1, -0.5, 0.4, 0.7, 1.0, 'tufa', 'xXyYZ')
    return s


def cart():
    s = Sink()
    s.box(-0.85, 0.85, -0.45, 0.45, 0.50, 0.58, 'timber', 'xXyYZ')
    for sy in (-1, 1):
        yo = sy * 0.58
        ring = [(0.45 * math.cos(2 * math.pi * (i + 0.5) / 8), 0.45 * math.sin(2 * math.pi * (i + 0.5) / 8) + 0.45) for i in range(8)]
        s.poly([(x, yo, z) for x, z in ring], (0, sy, 0), 'timber')
        s.box(0.85, 1.55, sy * 0.28, sy * 0.28 + 0.06, 0.52, 0.58, 'timber', 'xXZ')
    return s


def beast():
    s = Sink()
    s.hull([(-0.9, -0.3, 0.45), (0.9, -0.3, 0.5), (0.9, 0.3, 0.5), (-0.9, 0.3, 0.45), (-0.8, -0.3, 1.1),
            (0.6, -0.3, 1.15), (0.6, 0.3, 1.15), (-0.8, 0.3, 1.1), (1.2, 0.0, 1.0), (1.2, 0.0, 1.25)], 'bark')
    for x in (-0.7, 0.7):
        for y in (-0.22, 0.22):
            s.box(x - 0.07, x + 0.07, y - 0.07, y + 0.07, FOOT, 0.45, 'bark', 'xXyY')
    return s


def pen():
    s = Sink()
    for z0, z1 in ((0.35, 0.45), (0.85, 0.95)):
        for (xa, xb, ya, yb, f) in ((-4, 4, -2.5, -2.44, 'yYZ'), (-4, 4, 2.44, 2.5, 'yYZ'), (-4, -3.94, -2.5, 2.5, 'xXZ'), (3.94, 4, -2.5, 2.5, 'xXZ')):
            s.box(xa, xb, ya, yb, z0, z1, 'timber', f)
    for x, y in ((-4, -2.5), (4, -2.5), (-4, 2.5), (4, 2.5)):
        s.box(x - 0.07, x + 0.07, y - 0.07, y + 0.07, FOOT, 1.2, 'timber', 'xXyY')
    return s


def workshop():
    s = Sink()
    for x in (-2.4, 2.4):
        for y in (-1.7, 1.7):
            s.box(x - 0.07, x + 0.07, y - 0.07, y + 0.07, FOOT, 2.8 if y < 0 else 2.4, 'timber', 'xXyY')
    s.prism_x([(-1.9, 2.8), (1.9, 2.4), (1.9, 2.5), (-1.9, 2.9)], -2.8, 2.8, 'tile', ends=True)
    s.box(-2.2, 0.2, -1.5, -0.9, FOOT, 0.85, 'timber', 'xXyYZ')                          # bench
    s.box(0.9, 1.5, 0.1, 0.7, FOOT, 0.7, 'travertine', 'xXyYZ')                          # anvil block
    return s


def pavilion():
    s = Sink()
    s.prism_x([(-2.0, FOOT), (2.0, FOOT), (2.0, 1.6), (0, 3.0), (-2.0, 1.6)], -2.5, 2.5, 'sand', ends=True)
    s.box(2.5, 2.55, -0.5, 0.5, FOOT, 1.9, 'timber', 'X')                                 # door flap, dark
    return s


def awning():
    s = Sink()
    s.prism_x([(-1.3, 0.0), (1.2, 2.0), (1.2, 2.07), (-1.3, 0.09)], -1.6, 1.6, 'sand', ends=True)
    for x in (-1.5, 1.5):
        s.box(x - 0.05, x + 0.05, 1.05, 1.15, FOOT, 1.95, 'timber', 'xXyY')
    s.box(-0.9, 0.3, 0.0, 0.7, FOOT, 0.6, 'timber', 'xXyYZ')                               # chest
    return s


def wagon():
    s = Sink()
    s.box(-1.5, 1.5, -0.6, 0.6, 0.70, 0.85, 'timber', 'xXyYZz')                            # bed
    s.hull([(-1.4, -0.55, 0.85), (1.4, -0.55, 0.85), (1.4, 0.55, 0.85), (-1.4, 0.55, 0.85),
            (-1.1, -0.35, 1.5), (1.0, -0.35, 1.45), (1.0, 0.35, 1.5), (-1.1, 0.35, 1.4)], 'sand')   # covered load
    for sy in (-1, 1):
        for xc in (-0.95, 0.95):
            ring = [(xc + 0.5 * math.cos(2 * math.pi * (i + 0.5) / 8), 0.5 * math.sin(2 * math.pi * (i + 0.5) / 8) + 0.5) for i in range(8)]
            s.poly([(x, sy * 0.68, z) for x, z in ring], (0, sy, 0), 'timber')
    s.box(1.5, 3.0, -0.04, 0.04, 0.68, 0.76, 'timber', 'xXyYZ')                            # pole
    return s


def hay_stack():
    s = Sink()
    pts = []
    for k, (r, z) in enumerate(((1.2, FOOT), (1.15, 0.8), (0.7, 1.4))):
        for i in range(6):
            a = 2 * math.pi * (i + 0.5 * k) / 6
            pts.append((r * math.cos(a), r * math.sin(a), z))
    pts.append((0.0, 0.0, 1.7))
    s.hull(pts, 'sand')
    return s


def trough():
    s = Sink()
    s.box(-1.1, 1.1, -0.35, 0.35, FOOT, 0.55, 'travertine', 'xXyY')
    s.box(-1.1, 1.1, -0.35, 0.35, 0.40, 0.48, 'water', 'Z')
    for x in (-1.1, 1.0):                                                                  # rim ends, so the water sits inside
        s.box(x, x + 0.1, -0.35, 0.35, 0.48, 0.55, 'travertine', 'Z')
    return s


def barrel_pile():
    s = Sink()
    for (x, y, r, h) in ((-0.55, -0.1, 0.38, 0.95), (0.4, -0.2, 0.36, 0.9), (0.05, 0.42, 0.34, 0.85)):
        s.cyl(x, y, r, FOOT, h, 'timber', sides=6)
    return s


def wood_pile():
    s = Sink()
    s.prism_x([(-0.6, FOOT), (0.6, FOOT), (0.25, 0.9), (-0.25, 0.9)], -1.3, 1.3, 'timber', ends=True)
    return s


def oven():
    s = Sink()
    s.lathe(0.0, 0.0, [(0.9, FOOT), (0.9, 0.5), (0.55, 1.1), (0.0, 1.3)], 'brick', sides=6)
    s.box(-0.25, 0.25, 0.74, 0.86, 0.0, 0.45, 'basalt_dark', 'xXYZ')                       # mouth, as a dark block
    return s


def tarp_heap():
    s = Sink()
    s.hull([(-2.2, -1.3, FOOT), (2.2, -1.3, FOOT), (2.2, 1.3, FOOT), (-2.2, 1.3, FOOT),
            (-2.0, -1.1, 0.7), (2.0, -1.15, 0.6), (2.0, 1.1, 0.7), (-2.0, 1.15, 0.65),
            (-1.2, -0.5, 1.3), (1.0, -0.4, 1.15), (1.1, 0.5, 1.25), (-1.1, 0.4, 1.2)], 'sand')
    return s


def plank_stack():
    s = Sink()
    s.box(-3.0, 3.0, -0.75, 0.75, FOOT, 0.45, 'timber', 'xXyYZ')
    s.box(-2.8, 2.2, -0.6, 0.62, 0.45, 0.85, 'timber', 'xXyYZ')
    return s


def stall_row():
    s = Sink()
    s.box(-2.9, 2.9, 0.1, 0.7, FOOT, 0.9, 'timber', 'xXyYZ')                              # one long counter
    for x in (-3.0, 0.0, 3.0):
        for y in (-0.75, 0.75):
            s.box(x - 0.04, x + 0.04, y - 0.04, y + 0.04, FOOT, 2.3, 'timber', 'xXyY')
    s.box(-3.15, 3.15, -0.9, 0.9, 2.28, 2.35, 'sand')                                     # cloth
    return s


parts = {
    'K28_tent': tent(), 'K28_hut': hut(), 'K28_shed': shed(), 'K28_booth': booth(), 'K28_crate_pile': crate_pile(),
    'K28_sack_heap': sack_heap(), 'K28_beam_stack': beam_stack(), 'K28_stone_pile': stone_pile(), 'K28_cart': cart(),
    'K28_beast': beast(), 'K28_pen': pen(), 'K28_workshop': workshop(),
    'K28_pavilion': pavilion(), 'K28_awning': awning(), 'K28_wagon': wagon(), 'K28_hay_stack': hay_stack(),
    'K28_trough': trough(), 'K28_barrel_pile': barrel_pile(), 'K28_wood_pile': wood_pile(), 'K28_oven': oven(),
    'K28_tarp_heap': tarp_heap(), 'K28_plank_stack': plank_stack(), 'K28_stall_row': stall_row(),
}
run('K28_yard', parts, HERE, budget={k: 100 for k in parts})
