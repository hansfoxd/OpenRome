"""lm-0031 Theatrum Marcelli (plan id M19): the theatre begun by Caesar and dedicated by Augustus in 13 or 11 BC, as in AD 211.

    blender --background --factory-startup --python models/lm-0031_theatrum_marcelli_build.py

Builds lm-0031_theatrum_marcelli_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the orchestra on the ground (Z = 0). The cavea is on -Y, the stage and scaena on +Y (the front).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_theatre_common as T
from lm_common import Sink

NAME = 'lm-0031_theatrum_marcelli'
NB = 41                          # arches in the facade (Wikipedia it)
RO = 64.8                        # facade apothem: cavea 129.8 m across (Wikipedia it; en says 111, see the spec)
WALL = 3.4
R_ORCH = 18.5                    # orchestra 37 m across
TIERS = [(-0.2, 10.9, 1.6, 6.8), (10.8, 21.6, 1.5, 5.6)]    # Doric then Ionic arcade: z0, z1, half opening, spring above z0
ATTIC = 32.6                     # height of the facade (Wikipedia it: 32.60 m)
CORN = [(10.4, 11.4, 0.5), (21.1, 22.1, 0.5), (32.0, 32.9, 0.6)]
SEATS = [(61.0 - 3.4, 27.0), (50.0, 19.2), (50.0, 18.4), (38.0, 11.2), (38.0, 10.4), (26.0, 3.8), (21.0, 2.4), (R_ORCH, 1.8)]
DEPTH, WING_IN = 16.0, 26.0      # stage building depth and half width of the stage (est)
HALF_X = T.corner(RO, NB)
# Ways in. The corridor 3.5 m wide behind the arcade and the seven vaults that run through to the lowest seats are read
# (Ancient Theatre Archive), the vaults repeating in groups of six (Wikipedia it); lengths, heights and which bays are est.
WAYS = dict(amb=57.9, spring=8.5, gates=(2, 8, 14, 20, 26, 32, 38), cells=(4, 6, 10, 12, 16, 18, 22, 24, 28, 30, 34, 36), cell_r=50.0,
            cell_z=4.4, door=4.6, mouth=(26.0, 3.8), head=(32.0, 6.6, 7.1))
# The passage between stage and cavea and the halls on it are on the Marble Plan (fragment 31); the three stage doors are the usual
# Roman ones (est). doors: x, half width, height above the porch.
STAGE = dict(doors=[(0.0, 1.5, 6.4), (-9.17, 1.1, 5.2), (9.17, 1.1, 5.2)], pas=(0.1, 4.1, 4.6), flights=(-9.17, 9.17), hall=(29.0, 61.5, 5.5, 14.4, 8.0))


def build_L0():
    s = Sink()
    T.facade(s, NB, RO, WALL, TIERS, ATTIC, CORN)
    T.cavea(s, NB, RO - WALL, SEATS, R_ORCH, ways=WAYS)
    T.orchestra_steps(s, R_ORCH, SEATS[-1][1])
    T.footing(s, NB, RO, DEPTH, HALF_X, R_ORCH)
    K.revolve(s, [(0, -1.5), (R_ORCH, -1.5), (R_ORCH, 0.0), (0, 0.0)], ['travertine'] * 3, sides=24, a0=math.pi, a1=2 * math.pi)
    T.scaena(s, HALF_X, DEPTH, WING_IN, 24.0, 24.0, ways=STAGE)
    # a six-column portico on the outer side of the scaena, towards the river (Wikipedia it)
    for i in range(6):
        C.column(s, -10.5 + i * 4.2, DEPTH + 4.0, 0.0, 1.0, 9.0, shaft='marble')
    s.gbox(-12.4, 12.4, DEPTH + 3.0, DEPTH + 5.0, 8.95, 10.2, 'marble')
    s.gbox(-12.4, 12.4, DEPTH - 0.2, DEPTH + 5.4, -1.5, 0.0, 'travertine', top='travertine')
    return s


def build_L1():
    s = Sink()
    rc = T.corner(RO, NB)
    K.revolve(s, [(R_ORCH, -1.0), (rc, -1.0), (rc, 32.6), (RO - WALL, 32.6), (RO - WALL, 27.0), (R_ORCH, 1.8)], ['travertine'] * 6, sides=20, a0=math.pi, a1=2 * math.pi)
    s.gbox(-HALF_X, HALF_X, -0.3, DEPTH, -1.0, 24.0, 'tufa', top='tile')
    T.footing(s, NB, RO, DEPTH, HALF_X, R_ORCH)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
