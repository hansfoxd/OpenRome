"""lm-0084 Carcer and Tullianum (the Mamertine prison): the state prison at the foot of the Arx beside the Gemonian stairs, a
travertine-faced two-room block over the spring chamber (the Tullianum, below ground and not modelled). The Gemonian stairs are
the street st-0175, not part of this model.

    blender --background --factory-startup --python models/lm-0084_carcer_tullianum_build.py

Builds lm-0084_carcer_tullianum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint on the pad level (Z = 0). +Y is the front, facing the Forum and the Curia (heading 116); the
Gemonian stairs pass on the +X side.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
import lm_cella as CE
from lm_common import Sink

NAME = 'lm-0084_carcer_tullianum'
HX, YF, YB = 6.5, 9.0, -9.0                       # block 13 by 18 m (est)
WALL_H, RISE = 6.8, 1.7                           # eaves and gable rise (est)


def low_steps(s):
    """The street in front lies 1.5 to 2.3 m lower: a flight up to the door (est, no source)."""
    for k in range(1, 10):
        s.step(-1.9 + 0.01 * k, 1.9 - 0.01 * k, YF + 0.4, YF + 0.8 + 0.36 * k, -3.2 - 0.02 * k, 0.1 - 0.29 * k, 'travertine')


def build_L0():
    s = Sink()
    low_steps(s)
    F.footing(s, -HX - 0.8, HX + 0.8, YB - 0.8, YF + 0.8, 'tufa')
    # the upper room, its door open: a vaulted chamber of tufa blocks, bare but for the hole down to the Tullianum (est)
    CE.room(s, HX, YB, YF, 0.05, WALL_H, (1.6, 2.7), t=1.8, wall='travertine', inner='tufa', floor='tufa', ceiling='tufa', trim='travertine', image=None)
    for x0, x1, y0, y1 in ((-HX - 0.3, HX + 0.3, YB - 0.3, YB + 0.5), (-HX - 0.27, -HX + 0.5, YB, YF + 0.27), (HX - 0.5, HX + 0.27, YB, YF + 0.27),
                           (-HX, -1.25, YF - 0.5, YF + 0.3), (1.25, HX, YF - 0.5, YF + 0.3)):
        s.gbox(x0, x1, y0, y1, 0.0, 0.9, 'tufa')                                         # plinth
    CE.drum(s, 0.0, -2.0, 0.75, 0.75, 0.05, 0.17, 'travertine', 12)                       # the rim of the hole the condemned were let down by
    CE.drum(s, 0.0, -2.0, 0.5, 0.5, 0.05, 0.19, 'bronze', 12)                             # shut with a bronze lid
    for x in (-3.2, 3.2):                                                                 # two stone benches
        s.box(x - 0.35, x + 0.35, -5.5, 2.5, 0.0, 0.55, 'tufa')
    s.gbox(-3.8, 3.8, YF - 0.05, YF + 0.06, WALL_H - 2.3, WALL_H - 1.1, 'marble')       # the inscription of the consuls of AD 22
    s.prism([(-HX - 0.5, WALL_H - 0.05), (HX + 0.5, WALL_H - 0.05), (0.0, WALL_H - 0.05 + RISE)], YB - 0.5, YF + 0.5,
            ['tile'] * 3, 'travertine', axis='y')
    return s


def build_L1():
    s = Sink()
    F.footing(s, -HX - 0.8, HX + 0.8, YB - 0.8, YF + 0.8, 'tufa')
    s.gbox(-HX, HX, YB, YF, -1.5, WALL_H + RISE * 0.5, 'travertine')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
