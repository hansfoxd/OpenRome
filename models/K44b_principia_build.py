"""K44b principia: the headquarters of a permanent camp, which one can walk through.

    blender --background --factory-startup --python models/K44b_principia_build.py

Frame: origin the middle of the plan on the ground, +Y the front, on the main street. 74 m wide, 66 m deep. From the front:
the gate, a court with a colonnade on three sides and rooms behind it, the cross hall (basilica) over the full width with two
rows of columns and the commander's platform at its west end, and behind it five rooms, the shrine of the standards in the middle.
`near` is the whole; `far` the same roofs without columns or rooms.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import kit_common
from kit_common import here_of, run
kit_common.PALETTE.update({'shadow': 0x2b2622})
from lm_common import Sink, wall
from K44_castra_build import pane, column, roof_mats

NAME = 'K44b_principia'
W, FRONT, BACK = 37.0, 32.0, -32.0
HALL0, HALL1 = -20.0, -4.0        # the cross hall, back and front
T = 0.6
FL = 0.16                          # floors
FT = -1.0
STEP = 0.26


def roof(s, x0, x1, sec, along='x', over=0.4):
    s.prism(sec, x0 - over, x1 + over, roof_mats(sec), 'timber', axis=along)


def shell(s):
    """Walls and roofs that near and far share."""
    # front range and gate
    for sg in (1, -1):
        a, b = sorted((sg * 4.4, sg * W))
        s.box(a, b, FRONT - T, FRONT, FT, 7.4, 'stucco_white', faces='xXyY')
        roof(s, *((a, b - 0.3) if sg > 0 else (a + 0.3, b)), [(FRONT + 0.5, 7.55), (FRONT + 0.5, 7.75), (26.9, 4.3), (26.9, 4.1)], over=0.0)
        # side ranges: rooms 8 m deep, the colonnade 3.6 m before them, one roof falling to the court from the outer wall
        x0, x1 = sorted((sg * W, sg * (W - T)))
        s.box(x0, x1, HALL1 - 0.1, FRONT - 0.05, FT, 7.4, 'stucco_white', faces='xXyY')
        c = [(sg * (W + 0.5), 7.55), (sg * (W + 0.5), 7.75), (sg * 25.0, 4.3), (sg * 25.0, 4.1)]
        s.prism(c, HALL1 + 0.05, FRONT - 0.3, roof_mats(c), 'timber', axis='y')
    # the cross hall: nave with windows over the lower aisles
    for y0, y1 in ((HALL0, HALL0 + T), (HALL1 - T, HALL1)):
        if y1 == HALL1:
            wall(s, -W, W, FT, 7.6, [(x - 1.7, x + 1.7, 4.0, True) for x in (-20, -10, 0, 10, 20)], y0, y1, 'stucco_white', 'stucco_white')
        else:
            wall(s, -W, W, FT, 7.6, [(-3.2, 3.2, 4.0, True)] + [(x - 0.8, x + 0.8, 2.7, False) for x in (-26, -14, 14, 26)], y0, y1, 'stucco_white', 'stucco_white')
    for y0, y1 in ((-16.5, -16.0), (-8.0, -7.5)):
        s.box(-W, W, y0, y1, 6.6, 11.6, 'stucco_white')
    for sg in (1, -1):
        x0, x1 = sorted((sg * W, sg * (W - T)))
        s.prism([(HALL0, FT), (HALL1, FT), (HALL1, 7.5), (-7.5, 9.3), (-7.5, 11.5), (-12.0, 13.6), (-16.5, 11.5), (-16.5, 9.3), (HALL0, 7.5)], x0, x1, 'stucco_white', 'stucco_white', axis='x')
    roof(s, -W, W, [(-17.3, 11.3), (-12, 13.75), (-6.7, 11.3), (-6.7, 11.52), (-12, 13.98), (-17.3, 11.52)])
    roof(s, -W, W, [(-7.52, 9.15), (-7.52, 9.4), (HALL1 + 0.6, 7.5), (HALL1 + 0.6, 7.3)])
    roof(s, -W, W, [(-16.48, 9.15), (-16.48, 9.4), (HALL0 - 0.6, 7.5), (HALL0 - 0.6, 7.3)])
    # the rooms behind: a lower range, the shrine higher and deeper
    for sg in (1, -1):
        a, b = sorted((sg * 5.2, sg * W))
        s.box(a, b, BACK, BACK + T, FT, 5.0, 'stucco_white', faces='xXyY')
        roof(s, a, b, [(HALL0 + 0.05, 6.75), (HALL0 + 0.05, 6.95), (BACK - 0.5, 4.95), (BACK - 0.5, 4.75)], over=0.0)
        x0, x1 = sorted((sg * W, sg * (W - T)))
        s.prism([(BACK, FT), (HALL0, FT), (HALL0, 6.75), (BACK, 5.0)], x0, x1, 'stucco_white', 'stucco_white', axis='x')
        x0, x1 = sorted((sg * 4.6, sg * 5.2))
        s.box(x0, x1, -35.0, HALL0 + 0.05, FT, 7.6, 'stucco_white', faces='xXyYZ')
    s.box(-5.2, 5.2, -35.6, -35.0, FT, 7.6, 'stucco_white', faces='xXyYZ')
    c = [(-5.7, 7.35), (0, 9.6), (5.7, 7.35), (5.7, 7.6), (0, 9.85), (-5.7, 7.6)]
    s.prism(c, -36.0, HALL0 + 0.1, roof_mats(c), 'timber', axis='y')
    s.prism([(-5.2, 7.4), (5.2, 7.4), (0, 9.5)], -35.6, -35.0, 'stucco_white', 'stucco_white', axis='y')


def far():
    s = Sink()
    shell(s)
    s.box(-4.5, 4.5, 26.5, 32.6, FT, 8.0, 'stucco_white', faces='xXyYZ')
    pane(s, 'Y', 32.6, -2.1, 2.1, 0.0, 5.0)
    s.prism([(-5.0, 7.8), (5.0, 7.8), (0, 9.9)], 26.2, 33.0, ['timber', 'tile', 'tile'], 'stucco_white', axis='y')
    return s


def near():
    s = Sink()
    shell(s)
    # the gate: a passage 4.2 m wide between two piers, a gable over it
    for y0, y1 in ((31.6, 32.6), (26.5, 27.3)):
        wall(s, -4.5, 4.5, FT, 8.0, [(-2.1, 2.1, 3.7, True)], y0, y1, 'stucco_white', 'stucco_white')
    for sg in (1, -1):
        a, b = sorted((sg * 4.5, sg * 3.8))
        s.box(a, b, 27.2, 31.7, FT, 8.0, 'stucco_white', faces='xXyY')
        column(s, sg * 3.1, 33.3, 0.0, 6.3, 0.7, 'travertine')
        a, b = sorted((sg * 2.1, sg * 1.98))
        s.box(a, b, 29.4, 31.5, 0.05, 4.4, 'timber')                 # the leaves, folded back
    s.box(-4.2, 4.2, 32.55, 33.9, 6.3, 6.9, 'travertine')
    s.prism([(-5.0, 7.8), (5.0, 7.8), (0, 9.9)], 26.2, 33.95, ['timber', 'tile', 'tile'], 'stucco_white', axis='y')
    s.box(-4.0, 4.0, 32.5, 33.9, 6.85, 7.85, 'stucco_white', faces='xXyYz')
    # windows to the street and the sides
    for sg in (1, -1):
        for x in (9, 14, 19, 24, 29, 34):
            pane(s, 'Y', FRONT, sg * x - 0.5, sg * x + 0.5, 2.6, 3.9)
        sd = 'X' if sg > 0 else 'x'
        for y in (0, 5, 10, 15, 20, 25):
            pane(s, sd, sg * W, y - 0.5, y + 0.5, 3.0, 4.2)
            pane(s, sd, sg * W, y - 0.4, y + 0.4, 5.6, 6.3)
        for x in (9, 15, 21, 27, 33):
            pane(s, 'y', BACK, sg * x - 0.5, sg * x + 0.5, 2.6, 3.8)
        # the clerestory, seen from both sides
        for x in (5, 10, 15, 20, 25, 31):
            for sd2, at in (('Y', -7.5), ('y', -16.5)):
                pane(s, sd2, at, sg * x - 0.8, sg * x + 0.8, 9.75, 11.1)
    # colonnade round three sides of the court; its floor is a pavement a hand high
    for sg in (1, -1):
        a, b = sorted((sg * 25.2, sg * 36.5))
        s.box(a, b, HALL1 - 0.05, 31.5, FT, FL, 'travertine', faces='xXyYZ')
        a, b = sorted((sg * 4.4, sg * 25.3))
        s.box(a, b, 27.2, 31.5, FT, FL - 0.02, 'travertine', faces='xXyYZ')
        for i in range(8):
            y = -2.0 + i * 4.2
            if y < 27.0:
                column(s, sg * 25.6, y, FL, 3.75, 0.5, 'travertine')
        for x in (7.5, 11.1, 14.7, 18.3, 21.9, 25.6):
            column(s, sg * x, 27.6, FL, 3.75, 0.5, 'travertine')
        a, b = sorted((sg * 25.3, sg * 25.9))
        s.box(a, b, HALL1, 27.9, 3.85, 4.2, 'timber', faces='xXyYz')
        a, b = sorted((sg * 4.4, sg * 25.3))
        s.box(a, b, 27.3, 27.9, 3.85, 4.2, 'timber', faces='xXyYz')
        # rooms of the side ranges: their front wall with five doors, dark within (the arms of the cohorts)
        a, b = sorted((sg * 29.2, sg * 29.6))
        s.box(a, b, HALL1 - 0.02, 31.5, FT, 5.6, 'stucco_white', faces='xXyY')
        sd = 'x' if sg > 0 else 'X'
        for y in (0.5, 6.5, 12.5, 18.5, 24.5):
            pane(s, sd, sg * 29.2, y - 0.7, y + 0.7, FL, 2.6)
        pane(s, sd, sg * 29.2, HALL1, 31.5, FL, 1.2, 'painted_red', 0.05)
    # the cross hall: floor, columns, platform
    s.box(-W + 0.3, W - 0.3, HALL0 + 0.3, HALL1 - 0.3, FT, FL, 'travertine', faces='xXyYZ')
    s.box(-24.0, 24.0, HALL1 - 0.31, HALL1 + 0.7, FT, FL - 0.03, 'travertine', faces='xXyYZ')
    for x in (-25, -15, -5, 5, 15, 25):                                # between the arches, so the way to the shrine is open
        for y in (-16.25, -7.75):
            column(s, x, y, FL, 6.5, 0.85, 'travertine')
    for sd, y in (('Y', HALL0 + T), ('y', HALL1 - T)):                 # a red band to the height of a man, between the doors
        gaps = [(-3.2, 3.2)] + [(x - 0.8, x + 0.8) for x in (-26, -14, 14, 26)] if sd == 'Y' else [(x - 1.7, x + 1.7) for x in (-20, -10, 0, 10, 20)]
        at = -W + T
        for a, b in sorted(gaps) + [(W - T, W - T)]:
            pane(s, sd, y, at, a, FL, 1.5, 'painted_red', 0.05)
            at = b
    pane(s, 'X', -W + T, HALL0 + T, HALL1 - T, FL, 1.5, 'painted_red', 0.05)
    pane(s, 'x', W - T, HALL0 + T, HALL1 - T, FL, 1.5, 'painted_red', 0.05)
    s.box(-W + 0.5, -31.0, -15.5, -8.5, FT, FL + 4 * STEP, 'travertine', faces='xXyYZ')
    for k in range(3):
        s.box(-31.05 + 0.34 * k, -31.0 + 0.34 * (k + 1), -13.2, -10.8, FT, FL + (3 - k) * STEP, 'travertine', faces='xXyYZ')
    # the shrine of the standards: three steps up, red walls, a bench along three sides for the standards to stand on
    s.box(-4.7, 4.7, -35.1, HALL0 + 0.4, FT, FL + 3 * STEP, 'travertine', faces='xXyYZ')
    for k in range(2):
        s.box(-3.1, 3.1, HALL0 + 0.38 + 0.34 * k, HALL0 + 0.4 + 0.34 * (k + 1), FT, FL + (2 - k) * STEP, 'travertine', faces='xXyYZ')
    z = FL + 3 * STEP
    pane(s, 'Y', -35.0, -4.6, 4.6, z, 5.2, 'painted_red', 0.05)
    pane(s, 'X', -4.6, -35.0, HALL0, z, 5.2, 'painted_red', 0.05)
    pane(s, 'x', 4.6, -35.0, HALL0, z, 5.2, 'painted_red', 0.05)
    s.box(-4.55, 4.55, -34.95, -33.4, z - 0.1, z + 0.75, 'travertine', faces='xXyYZ')
    for sg in (1, -1):
        a, b = sorted((sg * 4.55, sg * 3.7))
        s.box(a, b, -33.45, -24.5, z - 0.1, z + 0.5, 'travertine', faces='xXyYZ')
    # the rooms either side, with a floor and a wall between them
    for sg in (1, -1):
        a, b = sorted((sg * 5.1, sg * (W - 0.3)))
        s.box(a, b, BACK + 0.3, HALL0 + 0.35, FT, FL - 0.02, 'travertine', faces='xXyYZ')
        a, b = sorted((sg * 20.0, sg * 20.4))
        s.box(a, b, BACK + 0.1, HALL0 + 0.05, FT, 6.3, 'stucco_white', faces='xXyY')
    return s


def rooms():
    s = Sink()
    s.box(-W + T, W - T, BACK + T, HALL1 - T, 0.0, 13.7, 'timber')
    s.box(-4.6, 4.6, -35.0, BACK + T + 0.1, 0.0, 9.7, 'timber')
    return s


if __name__ == '__main__':
    run(NAME, {NAME + '_near': near(), NAME + '_far': far(), NAME + '_rooms': rooms()}, here_of(__file__ if '__file__' in globals() else '.'))
