"""K24 retaining wall: the substruction bay.

    blender --background --factory-startup --python models/K24_retaining_build.py
    python3 tools/models/convert.py --strict --allow-open models/K24_retaining.glb

Raised walks, terrace walls, parapets and steps are generators (src/world/edgefill.js); only the faced
substruction wall, for rises over 4 m, is modelled. Frame: origin on the wall line (its outer face) at the
bay's start, Z = 0 at the street edge; +X along, +Y out to the street; the wall is 0.6 thick behind its face
(Y -0.6 to 0) and the top is the level of the ground behind it, modelled at 6.0. The game scales heights to
the wall (heights under the springing only once it is 6 m or more, so the arch stays round).
  K24_substruction_bay_0400  brick pier 0.9 wide, 0.45 proud, at the bay's start; a blind arch 2.4 wide
                             springing at 3.2, its recess 0.2 deep and faced in reticulatum; brick string
                             course 0.3 at the top.
  K24_substruction_end_0090  the closing pier, with the wall's end face.
The foot reaches 1.2 below Z = 0 and is open.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run, arch_face, arch_soffit

BAY, H, T, FOOT = 4.0, 6.0, 0.6, -1.2
PIER, PROUD = 0.9, 0.45
SPRING, RECESS = 3.2, 0.2


def bay():
    s = Sink()
    xa, xb = PIER + 0.35, BAY - 0.35
    s.box(0, PIER, -0.05, PROUD, FOOT, H - 0.3, 'brick', 'xXY')                     # pier, its back in the wall
    # wall face: strips beside the recess, the arched spandrel over it
    s.poly([(PIER, 0, FOOT), (xa, 0, FOOT), (xa, 0, H - 0.3), (PIER, 0, H - 0.3)], (0, 1, 0), 'brick')
    s.poly([(xb, 0, FOOT), (BAY, 0, FOOT), (BAY, 0, H - 0.3), (xb, 0, H - 0.3)], (0, 1, 0), 'brick')
    curve = arch_face(xa, xb, xa, xb, SPRING, H - 0.3, 0.0, (0, 1, 0), 'brick', s)
    arch_soffit(curve, -RECESS, 0.0, 'brick', s)
    # the recess: back face and jambs
    s.poly([(xa, -RECESS, FOOT), (xb, -RECESS, FOOT), (xb, -RECESS, SPRING)] +
           [(x, -RECESS, z) for x, z in reversed(curve[1:-1])] + [(xa, -RECESS, SPRING)], (0, 1, 0), 'reticulatum')
    s.poly([(xa, -RECESS, FOOT), (xa, 0, FOOT), (xa, 0, SPRING), (xa, -RECESS, SPRING)], (1, 0, 0), 'brick')
    s.poly([(xb, -RECESS, FOOT), (xb, 0, FOOT), (xb, 0, SPRING), (xb, -RECESS, SPRING)], (-1, 0, 0), 'brick')
    s.box(0, BAY, -0.05, 0.1, H - 0.3, H, 'brick', 'xXYZ', mats={'Z': 'travertine'})   # string course and coping line
    s.poly([(0, -T, H), (BAY, -T, H), (BAY, -0.05, H), (0, -0.05, H)], (0, 0, 1), 'travertine')   # wall top
    s.poly([(0, -T, FOOT), (BAY, -T, FOOT), (BAY, -T, H), (0, -T, H)], (0, -1, 0), 'brick')        # back, against the fill
    return s


def end():
    s = Sink()
    s.box(0, PIER, -T, PROUD, FOOT, H - 0.3, 'brick', 'xXyY')
    s.box(0, PIER, -T, 0.1, H - 0.3, H, 'brick', 'xXyYZ', mats={'Z': 'travertine'})
    return s


run('K24_retaining', {
    'K24_substruction_bay_0400': bay(),
    'K24_substruction_end_0090': end(),
}, HERE, budget={'K24_substruction_bay_0400': 200})
