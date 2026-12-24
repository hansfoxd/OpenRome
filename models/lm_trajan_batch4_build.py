"""The Temple of Trajan and Plotina (lm-0097), third batch of the central audit. Trajan's Market has a script of its own:
models/lm-0089_mercatus_traiani_build.py.

    blender --background --factory-startup --python models/lm_trajan_batch4_build.py [-- <model name> ...]

Frame as in the other Forum builds: +Y front, +X right of the front, Z up, ground Z = 0, 1 unit = 1 m, origin at the centre of the
footprint on the ground. Sizes are estimates (grade D) except the few figures the sources give.
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_common as C
import lm_forum_common as F
import lm_forum_batch2_build as B2
import lm_central_batch3_build as B3
from lm_common import Sink, column, wall


# ---------------------------------------------------------------- lm-0097 Templum Divi Traiani et Plotinae
HW, YB, YF = 38.0, -62.0, 27.0     # precinct half width, rear wall and front wall (Y)


def templum_traiani(lod=0):
    """The temple of the deified Trajan and Plotina, built by Hadrian (125 to 138), in a colonnaded precinct: an octastyle peripteral
    temple on a high podium with granite columns 2 m across (one survives), side porticoes, a rear wall and a front colonnade with a
    gateway towards the Column court. Its place is disputed (Wikipedia), so the model sits at the traditional site behind the Column
    court; sizes est."""
    s = Sink()
    ymid = (YB + YF) / 2
    if lod:
        B2.block(s, -22, 22, -63.0, 11.0, 28.0, 'marble', z0=-0.5)
        s.gbox(-HW, HW, YB, YF, -0.5, 10.0, 'tufa')
        s.gbox(-HW + 12, HW - 12, YB + 12, YF - 12, 9.9, 10.0, 'marble')
        return _shift(s, ymid)
    # temple: podium 42 by 63 m, columns 2 m across and 16.5 high, eight by eleven, peripteral
    PX, PYF, PYB, PTOP = 21.0, 3.0, -60.0, 4.2
    CX, YCF, YCB = 17.5, -1.5, -55.5
    F.temple(s, PX, PYF, PYB, PTOP, 8, 11, CX, YCF, YCB, 2.0, 16.5, (12.0, -50.5, -8.0), stair=7.0, steps=20, tread=0.38, rise=5.6, ent=(2.2, 1.8, 2.0),
             door=(5.0, 11.0), base_mat='tufa', rear=True, shaft='granite')
    # precinct: side porticoes 10 m deep, a rear wall and a front colonnade
    for sx in (-1, 1):
        F.portico(s, HW - 10.0, HW, YB, YF, sx, [HW - 7.4], 4.4, 1.1, 9.5, 17.0, wall_t=1.6, mat_wall='tufa')
    s.gbox(-HW, HW, YB - 1.6, YB, -1.0, 17.0, 'tufa')                                  # rear wall
    F.footing(s, -HW + 10.0, HW - 10.0, YB, YF, 'travertine')                            # court paving (the footprint)
    n = 15
    for i in range(n + 1):
        x = -HW + 10.0 + i * (2 * (HW - 10.0)) / n
        if abs(x) < 5.5:
            continue                                                                       # the gateway, 11 m wide
        column(s, x, YF - 2.0, 0.3, 1.1, 9.5, shaft='marble')
    s.gbox(-HW + 9.0, -5.0, YF - 3.0, YF - 1.0, 9.8, 11.0, 'marble')
    s.gbox(5.0, HW - 9.0, YF - 3.0, YF - 1.0, 9.8, 11.0, 'marble')
    for sx in (-1, 1):                                                                    # gate piers
        a, b = sorted((sx * 5.2, sx * 7.6))
        s.gbox(a, b, YF - 1.6, YF + 0.4, 0.0, 12.0, 'marble')
    s.gbox(-7.8, 7.8, YF - 1.6, YF + 0.4, 12.0, 13.6, 'marble')                          # lintel over the gate
    for k in range(1, 4):                                                                 # three steps out of the gate
        s.gbox(-5.5, 5.5, YF, YF + 0.8 * (4 - k) + 0.2, -1.2, -0.2 * k, 'travertine')
    return _shift(s, ymid)


def _shift(s, ymid):
    t = Sink()
    B3.merge(t, s, 0.0, -ymid)
    return t


MODELS = [
    ('lm-0097_templum_divi_traiani', templum_traiani, 30000),
]

if __name__ == '__main__':
    only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    for name, fn, cap in MODELS:
        if only and name not in only:
            continue
        C.run(name, {name + '_L0': fn(0), name + '_L1': fn(1)}, HERE, budget={name + '_L0': cap, name + '_L1': max(60, cap // 10)})
