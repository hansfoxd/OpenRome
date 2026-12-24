"""lm-0166 Sepulcrum Galbae: the tomb of the consul Servius Sulpicius Galba on the street before the Horrea Galbana.

    blender --background --factory-startup --python models/lm-0166_sepulcrum_galbae_build.py

Builds lm-0166_sepulcrum_galbae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the tomb on the ground (Z = 0). +Y is the front on the street, with the inscription.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_relief as R
from lm_common import Sink, Turned

NAME = 'lm-0166_sepulcrum_galbae'
H = 4.45                                                    # half a side: thirty Roman feet
TUFA, GREY, STONE = 'tufa', 'granite', 'travertine'


def body(s):
    s.box(-H, H, -H, H, -1.0, 0.45, TUFA)
    s.box(-H + 0.25, H - 0.25, -H + 0.25, H - 0.25, 0.4, 3.35, TUFA)
    s.box(-H - 0.02, H + 0.02, -H - 0.02, H + 0.02, 3.3, 3.55, GREY)
    s.box(-H - 0.3, H + 0.3, -H - 0.3, H + 0.3, 3.53, 3.85, GREY)
    s.box(-H + 0.3, H - 0.3, -H + 0.3, H - 0.3, 3.82, 4.35, TUFA)


def build_L0():
    s = Sink()
    body(s)
    F = H - 0.25
    for d in (0, 90, 180, 270):                             # joints of the ashlar as narrow ledges
        t = Turned(s, 0, 0, d)
        for i, z in enumerate((0.95, 1.45, 1.95, 2.45, 2.95)):
            n = 6
            for k in range(n):
                a = -F + 2 * F * (k + (0.03 if i % 2 else 0.53)) / n
                b = min(F - 0.02, a + 2 * F / n - 0.05)
                if a < F - 0.4:
                    cella.box(t, a, b, F - 0.1, F + 0.035, z - 0.47, z - 0.03, TUFA)
    cella.box(s, -2.1, 2.1, F - 0.1, F + 0.1, 1.42, 2.93, STONE)            # the inscription
    cella.box(s, -2.25, 2.25, F - 0.1, F + 0.07, 1.3, 3.05, STONE)
    return s


def build_L1():
    s = Sink()
    body(s)
    s.box(-2.2, 2.2, H - 0.4, H - 0.15, 1.35, 3.0, STONE)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 3000, NAME + '_L1': 200})
