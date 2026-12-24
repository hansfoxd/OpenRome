"""lm-0077 Theatrum Balbi: the small theatre built in 13 BC by L. Cornelius Balbus, with the Crypta Balbi, the colonnaded court
behind its stage.

    blender --background --factory-startup --python models/lm-0077_theatrum_balbi_build.py

Builds lm-0077_theatrum_balbi_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the centre of the orchestra on the ground (Z = 0). The cavea is on -Y; the stage, scaena and the crypta court on +Y (the front).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_theatre_common as T
import lm_forum_common as F
import lm_baths_common as B
from lm_common import Sink

NAME = 'lm-0077_theatrum_balbi'
NB = 24
RO = 42.0                        # facade apothem: about 84 m across (est; the smallest of the three Roman stone theatres)
WALL = 3.0
R_ORCH = 14.0
TIERS = [(-0.2, 8.4, 1.4, 5.2), (8.3, 16.4, 1.3, 4.4)]
ATTIC = 21.0
CORN = [(8.0, 8.8, 0.4), (16.0, 16.8, 0.4), (20.4, 21.1, 0.5)]
SEATS = [(RO - WALL - 0.5, 18.0), (33.0, 13.0), (33.0, 12.4), (25.0, 7.5), (25.0, 6.9), (19.0, 3.0), (16.0, 1.8), (R_ORCH, 1.4)]
DEPTH, WING_IN = 12.0, 20.0
# Ways in after the pattern of the Theatre of Marcellus (est): a corridor behind the arcade, six vaults to the lowest seats, four blind
# vaults; side passages with a hall on each; three stage doors to the court of the Crypta.
WAYS = dict(amb=36.2, spring=5.4, gates=(2, 6, 10, 13, 17, 21), cells=(4, 8, 15, 19), cell_r=30.0, cell_z=3.6, door=3.8, mouth=(19.0, 3.0), head=(23.5, 5.4, 5.92))
STAGE = dict(doors=[(0.0, 1.3, 5.6), (-8.53, 1.0, 4.6), (8.53, 1.0, 4.6)], pas=(0.1, 3.6, 4.0), flights=(-8.53, 8.53), hall=(23.0, 39.0, 4.6, 10.6, 6.0))
HALF_X = T.corner(RO, NB)


def build_L0():
    s = Sink()
    T.facade(s, NB, RO, WALL, TIERS, ATTIC, CORN)
    T.cavea(s, NB, RO - WALL, SEATS, R_ORCH, ways=WAYS)
    T.orchestra_steps(s, R_ORCH, SEATS[-1][1])
    T.footing(s, NB, RO, DEPTH, HALF_X, R_ORCH)
    K.revolve(s, [(0, -1.5), (R_ORCH, -1.5), (R_ORCH, 0.0), (0, 0.0)], ['travertine'] * 3, sides=20, a0=math.pi, a1=2 * math.pi)
    T.scaena(s, HALF_X, DEPTH, WING_IN, 16.0, 18.0, ways=STAGE)
    # the Crypta Balbi: a court of 60 by 34 m in a colonnade, behind the scaena
    F.footing(s, -37.0, 37.0, DEPTH, DEPTH + 49.0, 'travertine')
    B.peristyle(s, 0.0, DEPTH + 25.0, 30.0, 17.0, 7.0, d=0.8, h=7.0, pitch=4.4, ends=(1, 0), floor_in=0.05)
    return s


def build_L1():
    s = Sink()
    rc = T.corner(RO, NB)
    K.revolve(s, [(R_ORCH, -1.0), (rc, -1.0), (rc, ATTIC), (RO - WALL, ATTIC), (RO - WALL, 18.0), (R_ORCH, 1.4)], ['travertine'] * 6, sides=14, a0=math.pi, a1=2 * math.pi)
    s.gbox(-HALF_X, HALF_X, -0.3, DEPTH, -1.0, 18.0, 'tufa', top='tile')
    T.footing(s, NB, RO, DEPTH, HALF_X, R_ORCH)
    F.footing(s, -37.0, 37.0, DEPTH, DEPTH + 49.0, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * 30.0, sx * 37.5))
        s.gbox(a, b, DEPTH + 1.0, DEPTH + 49.0, 0.0, 10.5, 'tufa')
    s.gbox(-37.0, 37.0, DEPTH + 47.0, DEPTH + 49.0, 0.0, 10.5, 'tufa')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
