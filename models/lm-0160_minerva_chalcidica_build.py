"""lm-0160 Minerva Chalcidica: the round temple before the gate of the Porticus Divorum, rebuilt by Domitian.

    blender --background --factory-startup --python models/lm-0160_minerva_chalcidica_build.py

Builds lm-0160_minerva_chalcidica_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the temple on the ground (Z = 0); its door looks to +Y.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_figures as G
from lm_common import Sink, Turned, column

NAME = 'lm-0160_minerva_chalcidica'
RP, TOP = 8.4, 2.1                                # platform
RC, N, D, HC = 7.4, 16, 0.8, 7.2                  # ring of columns
RI = 4.7                                          # the round room, outside
ZE = TOP + HC                                     # underside of the entablature
STONE, WHITE = 'travertine', 'marble'


def build(fine=True):
    s = Sink()
    n = 32 if fine else 12
    K.revolve(s, [(0, -1.0), (RP + 0.3, -1.0), (RP + 0.3, 0.35), (RP, 0.5), (RP, TOP - 0.3), (RP + 0.25, TOP - 0.2), (RP + 0.25, TOP), (0, TOP)], [STONE, STONE, WHITE, WHITE, WHITE, WHITE, WHITE, STONE], n)
    steps = 7
    if fine:
        for q in range(4):                          # four flights
            t = Turned(s, 0, 0, 90 * q)
            for k in range(steps):
                cella.box(t, -2.3 - 0.01 * k, 2.3 + 0.01 * k, RP - 1.0, RP + 0.3 + 0.36 * (k + 1), -0.6, TOP - 0.02 - TOP / steps * k, WHITE)
            for sx in (-1, 1):
                a, b = sorted((sx * 2.4, sx * 3.1))
                cella.box(t, a, b, RP - 1.0, RP + 2.4, -0.6, 1.5, STONE)
                cella.box(t, a - 0.06, b + 0.06, RP - 0.9, RP + 2.46, 1.45, 1.65, WHITE)
        for i in range(N):
            a = 2 * math.pi * (i + 0.5) / N
            column(s, RC * math.sin(a), RC * math.cos(a), TOP, D, HC)
        cella.round_room(s, 0, 0, RI, TOP, ZE + 0.4, (2.0, 4.6), t=0.6, wall=WHITE, inner=STONE, floor=WHITE, ceiling='tile', trim=WHITE, leaf='bronze_gilt', image=None)
        q = Turned(s, 0, -1.6, 0)
        cella.box(q, -0.9, 0.9, -0.9, 0.9, TOP, TOP + 1.2, WHITE)
        G.minerva(q, TOP + 1.18, 1.7, 'bronze_gilt')
    else:
        K.revolve(s, [(0, TOP), (RI, TOP), (RI, ZE + 0.3), (0, ZE + 0.3)], [WHITE] * 4, 8)
        for i in range(8):
            t = Turned(s, 0, 0, 45 * i + 11)
            cella.box(t, -0.4, 0.4, RC - 0.4, RC + 0.4, TOP, ZE + 0.1, WHITE)
    m = N if fine else 12
    K.revolve(s, [(RC - 0.5, ZE - 0.02), (RC + 0.5, ZE - 0.02), (RC + 0.5, ZE + 0.75), (RC + 0.42, ZE + 0.75), (RC + 0.42, ZE + 1.3), (RC + 0.95, ZE + 1.5), (RC + 0.95, ZE + 1.8), (RC - 0.5, ZE + 1.8)], [WHITE] * 8, m * 2)
    K.revolve(s, [(RI - 0.5, ZE + 0.3), (RC - 0.3, ZE + 0.3), (RC - 0.3, ZE + 0.6), (RI - 0.5, ZE + 0.6)], [WHITE] * 4, m)
    P = [(RC + 1.05, ZE + 1.78), (RC + 1.05, ZE + 2.0), (5.2, ZE + 3.4), (2.6, ZE + 4.4), (0.5, ZE + 4.9), (0.5, ZE + 5.2), (0, ZE + 5.2), (0, ZE + 1.78)]
    K.revolve(s, P, ['bronze_gilt', 'tile', 'tile', 'tile', 'bronze_gilt', 'bronze_gilt', 'tile', 'tile'], m)
    if fine:
        cella.drum(s, 0, 0, 0.7, 0.35, ZE + 5.15, ZE + 5.8, 'bronze_gilt', 10)
        G.minerva(s, ZE + 5.75, 1.2, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(False)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
