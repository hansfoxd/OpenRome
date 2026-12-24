"""lm-0087 Templum Minervae (the Temple of Minerva in the Forum Transitorium, the forum of Nerva): a Corinthian hexastyle prostyle
temple on a high podium at the north-east end of the long narrow forum, begun by Domitian (a devotee of Minerva) and dedicated by
Nerva in AD 97.

    blender --background --factory-startup --python models/lm-0087_templum_minervae_build.py

Also the court's two long side walls with their projecting paired columns (the "Colonnacce"), a marble attic and the rear wall
that hid the back of the temple.
Builds lm-0087_templum_minervae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint (podium and frontal stair) on the forum floor (Z = 0). +Y is the front, facing down the forum
(heading 232, south-west on the plan, towards the Forum Romanum end).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_forum_common as F
from lm_common import Sink

NAME = 'lm-0087_templum_minervae'
PX, YF, YB, PTOP = 11.0, 0.0, -28.0, 4.0          # podium 22 by 28 m, 4 m high (est)
STAIR, STEPS, TREAD = 4.0, 12, 0.34
CX, T_YCF, T_YCB = 8.2, -2.4, -8.0                # six columns across, two deep each side
T_D, T_H = 1.3, 12.0                              # Corinthian columns (est)
T_CELLA = (8.6, -27.0, -9.0)   # the back is hidden by the rear wall
T_RISE = 3.0
COURT_HW, COURT_L = 20.0, 118.0                    # court half width (40 m) and its length in front of the podium (plan fp-0004)
WALL_T, WALL_H = 1.6, 13.0                        # marble-faced peperino wall; paired columns stand 1.6 m proud of it
COL_D, COL_H, COL_PITCH = 1.0, 10.4, 7.4          # engaged Corinthian columns, one pair per bay (est)
ENT_H = 2.6                                       # entablature with the Arachne frieze
Y_REAR = -27.6
GATE_X0, GATE_X1 = 11.8, 17.8                    # passage in the rear wall for the Argiletum (street centre 14.8 m from the axis)
PACIS = (24.4, 28.8, 7.5)                        # way through the south-east (-X) wall to the porch of the Templum Pacis: from, to, height (est)
YC = (YB + (YF + 0.4 + TREAD * STEPS)) / 2


def court_walls(s, detail):
    """The long walls of the forum from the rear wall to the open end, and the rear wall behind the temple."""
    for sx in (-1, 1):
        x0, x1 = sorted((sx * COURT_HW, sx * (COURT_HW + WALL_T)))
        runs = [(YB - WALL_T, PACIS[0]), (PACIS[1], COURT_L)] if sx < 0 else [(YB - WALL_T, COURT_L)]
        for ya, yb in runs:
            s.step(x0, x1, ya, yb, 0.0, WALL_H, 'marble')
        if sx < 0:
            s.box(x0 + 0.01, x1 - 0.01, PACIS[0] - 0.1, PACIS[1] + 0.1, PACIS[2], WALL_H - 0.02, 'marble')
        if not detail:
            continue
        xin = sx * (COURT_HW - 0.8)                                  # column axes 1.6 m proud of the wall face
        y = 3.0
        while y < COURT_L - 3.0:
            if sx < 0 and y - 0.8 < PACIS[1] and y + 3.2 > PACIS[0]:       # no columns in front of the way through
                y += COL_PITCH
                continue
            for yy in (y, y + 2.4):
                C.column(s, xin, yy, 0.0, COL_D, COL_H, 'marble', 'marble')
            xa, xb = sorted((sx * (COURT_HW - 1.7), sx * COURT_HW))
            s.gbox(xa, xb, y - 0.8, y + 3.2, COL_H, COL_H + ENT_H, 'marble')      # the entablature break over each pair
            y += COL_PITCH
        xa, xb = sorted((sx * (COURT_HW - 0.5), sx * COURT_HW))
        s.gbox(xa, xb, 0.0, COURT_L, WALL_H - 1.4, WALL_H - 0.15, 'bronze_gilt')     # frieze band: Arachne and the provinces
        # outer face (est.): a plinth course, buttress piers every 9 m and a coping, so the back of the wall is not a blank sheet
        xo = sx * (COURT_HW + WALL_T)
        xa, xb = sorted((xo, xo + sx * 0.25))
        for ya, yb in runs:
            s.step(xa, xb, ya, yb, 0.0, 1.4, 'marble')
        xa, xb = sorted((xo, xo + sx * 0.3))
        s.gbox(xa, xb, YB - WALL_T, COURT_L, WALL_H - 0.6, WALL_H + 0.05, 'marble')
        xa, xb = sorted((xo, xo + sx * 0.45))
        y = 2.0
        while y < COURT_L - 1.0:
            s.gbox(xa, xb, y, y + 1.2, 1.35, WALL_H - 0.55, 'marble')
            y += 9.0
        xa, xb = sorted((sx * (COURT_HW - 0.3), xo + sx * 0.45))                      # the free end of the wall: a pier with a cap
        s.gbox(xa, xb, COURT_L - 0.05, COURT_L + 0.6, 0.0, WALL_H + 0.05, 'marble')
    # rear wall, with the passage of the Argiletum at its north-west end (+X): 6 m wide, beside the podium, for the street st-0005
    s.gbox(-COURT_HW - WALL_T, GATE_X0, YB - WALL_T - 0.4, YB, 0.0, WALL_H, 'marble')
    s.gbox(GATE_X1, COURT_HW + WALL_T, YB - WALL_T - 0.4, YB, 0.0, WALL_H, 'marble')


def build_L0():
    s = Sink(off=(0, YC))
    court_walls(s, True)
    F.temple(s, PX, YF, YB, PTOP, 6, 3, CX, T_YCF, T_YCB, T_D, T_H, T_CELLA, stair=STAIR, steps=STEPS, tread=TREAD,
             rise=T_RISE, ent=(1.3, 1.1, 1.2), door=(3.0, 6.5), base_mat='tufa', y_rear=Y_REAR)
    return s


def build_L1():
    s = Sink(off=(0, YC))
    court_walls(s, False)
    F.temple_l1(s, PX, YF, YB, PTOP, CX, T_YCF, T_YCB, T_H, T_RISE, stair=STAIR, ent=3.6, y_rear=Y_REAR)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
