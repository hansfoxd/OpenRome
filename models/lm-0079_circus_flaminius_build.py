"""lm-0079 Circus Flaminius: the open racecourse ground of the southern Campus Martius, laid out in 221 BC, with no permanent seats
and no walls, paved under Augustus, with arches at each end (Drusus here; that of Germanicus is lm-0162) and monuments round its edge. By AD 211 buildings
(the Porticus Octaviae, the Theatre of Marcellus) had eaten into it and only a long piazza remained.

    blender --background --factory-startup --python models/lm-0079_circus_flaminius_build.py

Builds lm-0079_circus_flaminius_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the piazza on the ground (Z = 0). The long axis is Y; +Y is the east end, where the Arch of Germanicus (lm-0162) stands.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, Turned, column, rider, wall
from lm_cella import figure

NAME = 'lm-0079_circus_flaminius'
HX, HY = 25.0, 100.0         # the piazza 50 by 200 m (est; Wikipedia: no more than 300 m long by AD 200)


def arch(s, y, face):
    """A single-bay arch across the piazza end (est): block 12 wide, 11 high, opening 4.4, attic 1.8."""
    wall(s, -6.0, 6.0, -0.1, 11.0, [(-2.2, 2.2, 6.0, True)], y - 1.8, y + 1.8, 'marble', axis='x')
    s.gbox(-6.3, 6.3, y - 2.1, y + 2.1, 10.9, 12.8, 'marble')
    for sx in (-1, 1):
        column(s, sx * 4.4, y + face * 2.0, 0.0, 0.7, 6.0)


def build_L0():
    s = Sink()
    F.footing(s, -HX, HX, -HY, HY, 'travertine')
    arch(s, -HY + 6.0, -1)
    # the "monuments in circo" along both edges, looking in on the course (est): bronze figures on plinths, every third one on a
    # column, and one rider a side
    for sx in (-1, 1):
        x = sx * (HX - 3.0)
        for i in range(8):
            y = -84.0 + i * 24.0
            mounted = (sx, i) in ((-1, 5), (1, 2))
            wx = 1.8 if mounted else 1.0
            s.gbox(x - wx, x + wx, y - 1.0, y + 1.0, 0.0, 2.2, 'travertine')
            t = Turned(s, x, y, 90 * sx, flip=i % 2 == 1)
            if mounted:
                rider(t, 2.18, 1.2, 'bronze')
            elif i % 3 == 0:
                column(s, x, y, 2.15, 0.6, 3.6)
                figure(t, 0, 0, 5.73, 1.9, 'bronze')
            else:
                figure(t, 0, 0, 2.18, 2.8 if i % 2 else 2.6, 'bronze')
    # low kerb of the course (the Flaminian course had no wall)
    for sx in (-1, 1):
        a, b = sorted((sx * (HX - 0.4), sx * (HX - 0.05)))          # 5 cm in from the edge of the paving
        s.gbox(a, b, -HY + 0.05, HY - 0.05, 0.0, 0.3, 'basalt_wear')
    return s


def build_L1():
    s = Sink()
    F.footing(s, -HX, HX, -HY, HY, 'travertine')
    arch(s, -HY + 6.0, -1)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
