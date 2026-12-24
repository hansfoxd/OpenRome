"""K21 street portico: a pier portico along the face of a tenement.

    blender --background --factory-startup --python models/K21_portico_build.py
    python3 tools/models/convert.py --strict --allow-open models/K21_portico.glb

Frame: origin on the host wall line, Z = 0 at the footway in front; +X along the wall, +Y out. Depth is
modelled 4.0 (wall to the outer pier face) and stretched by the game to 3.0 to 5.0; a span is 4.0 from pier
centre to pier centre and stretched to 3.4 to 4.6. The spec's bay (left pier plus span) is split in two so a
row closes cleanly at both ends: the game lays spans end to end and stands a pier at every joint and an
end pier at each end.
  K21_portico_span_0400          floor 0.2 up (worn basalt, travertine edge 0.3), timber beam on the piers,
                                 pent tile roof 4.6 at the wall to 3.8 at the front, 0.3 overhang, white soffit.
  K21_portico_terrace_span_0400  the same with a flat slab, top at 3.9, and a front parapet 0.9 high.
  K21_portico_arcade_span_0400   brick arches between 0.75 piers (8 segments a half), roof 6.0 to 5.45.
  K21_portico_pier               0.6 brick pier centred on X = 0: travertine base 0.7 square, 0.3 high, and impost.
  K21_portico_arcade_pier        the same, 0.75.
  K21_portico_end_0090           end pier, 0.9 along from X = 0 (5 cm proud of the row at both sides).
  K21_portico_terrace_end_0030   parapet across an end of the terrace roof.
Clear height under beam and impost: 3.2 above the floor. Plinths reach 1 m below. Bottoms are open.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
from kit_common import Sink, run, arch_face, arch_soffit

SPAN, D = 4.0, 4.0
FLOOR, FOOT = 0.2, -1.0
IMPOST = FLOOR + 3.2              # top of the impost, underside of the beam
P0 = D - 0.6                      # inner face of the piers


def floor(s, x1):
    s.box(0, x1, 0, D - 0.25, FOOT, FLOOR, 'basalt_wear', 'xXZ')
    s.box(0, x1, D - 0.3, D, FOOT, FLOOR + 0.02, 'travertine', 'xXYZ')


def pent_roof(s, x1, hi, lo, over=0.3, t=0.15):
    k = (hi - lo) / D
    y1 = D + over
    s.prism_x([(0, hi), (y1, hi - k * y1), (y1, hi - k * y1 + t), (0, hi + t)], 0, x1, 'tile',
              mats=['stucco_white', 'tile', 'tile', 'tile'])
    return k


def span():
    s = Sink()
    floor(s, SPAN)
    k = pent_roof(s, SPAN, 4.6, 3.8)
    # beam on the piers, its sloping top 5 cm up inside the roof
    s.prism_x([(P0, IMPOST - 0.05), (D, IMPOST - 0.05), (D, 4.6 - k * D + 0.05), (P0, 4.6 - k * P0 + 0.05)],
              0, SPAN, 'timber', mats=['timber', 'timber', 'timber', 'timber'])
    return s


def terrace_span():
    s = Sink()
    floor(s, SPAN)
    s.box(0, SPAN, P0, D, IMPOST - 0.05, 3.65, 'timber', 'xXyYz')                   # beam, top in the slab
    s.box(0, SPAN, 0, D + 0.1, 3.6, 3.9, 'tile', 'xXyYZz', mats={'z': 'stucco_white', 'Y': 'stucco_white'})
    s.box(0, SPAN, D - 0.25, D + 0.05, 3.85, 4.8, 'stucco_white', 'xXyYZ')         # front parapet
    return s


def arcade_span():
    s = Sink()
    floor(s, SPAN)
    hp = 0.375
    top = 5.55
    for y, look in ((P0, (0, -1, 0)), (D, (0, 1, 0))):
        curve = arch_face(0, SPAN, hp, SPAN - hp, IMPOST, top, y, look, 'brick', s)
    arch_soffit(curve, P0, D, 'brick', s)
    for x, look in ((0, (-1, 0, 0)), (SPAN, (1, 0, 0))):
        s.poly([(x, P0, IMPOST), (x, D, IMPOST), (x, D, top), (x, P0, top)], look, 'brick')
    pent_roof(s, SPAN, 6.0, 5.45)
    return s


def pier(half, x0=None, x1=None):
    s = Sink()
    x0 = -half if x0 is None else x0
    x1 = half if x1 is None else x1
    s.box(x0 - 0.05, x1 + 0.05, P0 - 0.05, D + 0.05, FOOT, FLOOR + 0.3, 'travertine', 'xXyYZ')     # base
    s.box(x0, x1, P0, D, FLOOR + 0.25, IMPOST - 0.1, 'brick', 'xXyY')                              # shaft
    s.box(x0 - 0.05, x1 + 0.05, P0 - 0.05, D + 0.05, IMPOST - 0.15, IMPOST, 'travertine', 'xXyYz')  # impost
    return s


def terrace_end():
    s = Sink()
    s.box(0, 0.3, 0, D + 0.05, 3.85, 4.8, 'stucco_white', 'xXyYZ')
    return s


run('K21_portico', {
    'K21_portico_span_0400': span(),
    'K21_portico_terrace_span_0400': terrace_span(),
    'K21_portico_arcade_span_0400': arcade_span(),
    'K21_portico_pier': pier(0.3),
    'K21_portico_arcade_pier': pier(0.375),
    'K21_portico_end_0090': pier(None, -0.05, 0.95),
    'K21_portico_terrace_end_0030': terrace_end(),
}, HERE, budget={'K21_portico_span_0400': 200, 'K21_portico_terrace_span_0400': 200,
                 'K21_portico_arcade_span_0400': 350, 'K21_portico_pier': 50, 'K21_portico_arcade_pier': 50})
