"""K20 lean-to tabernae: one-room shops under a pent roof against a blank wall.

    blender --background --factory-startup --python models/K20_leanto_build.py
    python3 tools/models/convert.py --strict --allow-open models/K20_leanto.glb

Frame: origin on the host wall line at the bay's start, Z = 0 at the margin paving in front; +X along the
wall, +Y out to the street. A bay is 3.6 along and modelled 3.0 deep; the game stretches X to the span
(3.06 to 4.14) and Y to the depth (1.8 to 4.0). There is no back wall: the host is the back.
  K20_leanto_bay_0360         floor slab 0.15 up, threshold, left party wall (brick, ochre front return),
                              pent roof 3.4 at the wall to 2.5 at the front with 0.4 overhang, timber lintel
                              with its underside at 2.3.
  K20_leanto_end_0030         the closing party wall and roof verge, at the row's far end.
  K20_leanto_timber_bay_0360  timber booth: posts, plank back, roof 3.0 to 2.3, plank floor.
  K20_leanto_timber_end_0020  closing posts and roof verge.
Fittings, origin at the opening's start on the bay's front line, Z = 0 at the shop floor, opening 3.3 wide
(moved, not stretched, by the game):
  K20_counter                 L-shaped masonry counter, 1.6 along the front and 0.9 back, 0.9 high, at the far end.
  K20_shutter_0330            plank shutters filling the opening, 0.05 inside the lintel face (stretched along X).
  K20_awning_0300             cloth 3.0 by 1.2 on two poles 2.2 high, out over the margin (Z = 0 at the margin).
Plinths reach 1 m below the floor so no ground shows under a step between bays. Bottoms are open.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run

BAY, D, PW = 3.6, 3.0, 0.3          # bay length, depth, party wall thickness
FLOOR, FOOT = 0.15, -1.0
OVER = 0.4                          # roof overhang at the front
SLAB = 0.12


def roof(s, x0, x1, hi, lo, over, ends=True):
    """Pent roof slab: underside `hi` at the wall (y 0) falling to `lo` at the front (y D), out to D + over."""
    k = (hi - lo) / D
    y1 = D + over
    prof = [(0, hi), (y1, hi - k * y1), (y1, hi - k * y1 + SLAB), (0, hi + SLAB)]
    # sides: underside, front edge, top, back edge
    s.prism_x(prof, x0, x1, 'tile', ends=ends, mats=['timber', 'tile', 'tile', 'tile'])
    return k


def party_wall(s, x0, x1, hi, lo):
    """Masonry party wall from the host to the front, its top 5 cm up inside the roof slab."""
    k = (hi - lo) / D
    side = [(0, FOOT), (D, FOOT), (D, lo + 0.05), (0, hi + 0.05)]
    s.poly([(x0, y, z) for y, z in side], (-1, 0, 0), 'brick')
    s.poly([(x1, y, z) for y, z in side], (1, 0, 0), 'brick')
    s.poly([(x0, D, FOOT), (x1, D, FOOT), (x1, D, lo + 0.05), (x0, D, lo + 0.05)], (0, 1, 0), 'stucco_ochre')


def bay():
    s = Sink()
    s.box(0, BAY, 0, D - 0.25, FOOT, FLOOR, 'brick', 'Z')                         # floor slab (sides hidden)
    s.box(PW, BAY, D - 0.3, D, FOOT, FLOOR + 0.02, 'travertine', 'YZ')            # threshold, 2 cm proud
    party_wall(s, 0, PW, 3.4, 2.5)
    roof(s, 0, BAY, 3.4, 2.5, OVER)
    s.box(PW - 0.02, BAY + 0.02, D - 0.18, D + 0.04, 2.3, 2.62, 'timber', 'xXyYz')   # lintel, its top in the slab
    return s


def end():
    s = Sink()
    party_wall(s, 0, PW, 3.4, 2.5)
    roof(s, 0, PW, 3.4, 2.5, OVER)
    return s


def timber_bay():
    s = Sink()
    s.box(0, BAY, 0, D, FOOT, FLOOR, 'timber', 'YZ')                              # plank floor on a sill
    s.box(0, BAY, 0, 0.06, FLOOR - 0.02, 3.05, 'timber', 'xXYZ')                  # plank back against the host
    k = (3.0 - 2.3) / D
    for y0, y1 in ((0.06, 0.26), (D - 0.2, D)):
        s.box(0, 0.2, y0, y1, FOOT, 3.0 - k * y1 + 0.05, 'timber', 'xXyY')        # posts, tops in the roof
    roof(s, 0, BAY, 3.0, 2.3, 0.2)
    return s


def timber_end():
    s = Sink()
    k = (3.0 - 2.3) / D
    for y0, y1 in ((0.06, 0.26), (D - 0.2, D)):
        s.box(0, 0.2, y0, y1, FOOT, 3.0 - k * y1 + 0.05, 'timber', 'xXyY')
    roof(s, 0, 0.2, 3.0, 2.3, 0.2)
    return s


def counter():
    s = Sink()
    s.box(1.7, 3.3, -0.8, -0.3, -0.05, 0.9, 'stucco_ochre', 'xXyYZ', mats={'Y': 'painted_red', 'Z': 'travertine'})
    s.box(2.8, 3.3, -1.7, -0.78, -0.05, 0.88, 'stucco_ochre', 'xXyZ', mats={'Z': 'travertine'})
    return s


def shutter():
    s = Sink()
    s.box(0, 3.3, -0.12, -0.05, -0.02, 2.15, 'timber', 'yYZ')    # its ends meet the party walls
    return s


def awning():
    s = Sink()
    s.prism_x([(0.0, 2.40), (1.2, 2.18), (1.2, 2.23), (0.0, 2.45)], 0.15, 3.15, 'sand')
    for x in (0.25, 3.05):
        s.box(x - 0.03, x + 0.03, 1.12, 1.18, -0.1, 2.2, 'timber', 'xXyY')
    return s


run('K20_leanto', {
    'K20_leanto_bay_0360': bay(),
    'K20_leanto_end_0030': end(),
    'K20_leanto_timber_bay_0360': timber_bay(),
    'K20_leanto_timber_end_0020': timber_end(),
    'K20_counter': counter(),
    'K20_shutter_0330': shutter(),
    'K20_awning_0300': awning(),
}, HERE, budget={'K20_leanto_bay_0360': 180, 'K20_leanto_timber_bay_0360': 180, 'K20_counter': 40,
                 'K20_shutter_0330': 12, 'K20_awning_0300': 40})
