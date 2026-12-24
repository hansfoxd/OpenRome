"""lm-0152 Aedes Fortunae et Matris Matutae: the twin temples of Fortuna and Mater Matuta by the Vicus Iugarius (Sant'Omobono), as in
AD 210.

    blender --background --factory-startup --python models/lm-0152_aedes_fortunae_build.py

Builds lm-0152_aedes_fortunae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the terrace on its paving (Z = 0). +Y is the front (south in the plan); the shops at the back stand up the slope,
on the street, UP above the terrace.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
import lm_shrine_common as T
from lm_common import Sink, Turned, wall

NAME = 'lm-0152_aedes_fortunae'
HX, YB, YF = 23.5, -16.4, 20.0
YS = -27.0                                                  # street front of the shops
UP = 3.8
STONE, WHITE, TUFA, BRICK, GILT = 'travertine', 'marble', 'tufa', 'brick', 'bronze_gilt'
SHOPS = ((2.1, 7.3, 3.4), (7.3, 12.5, 2.9), (12.5, 17.7, 2.5), (17.7, 23.5, 2.1))   # from, to, height of the floor


def terrace(s):
    s.box(-HX, HX, YB, YF, -7.0, 0.0, TUFA, mats={'Z': STONE})
    s.box(-HX - 0.15, HX + 0.15, YF - 0.5, YF + 0.15, -0.35, -0.01, STONE)
    Q.flight(s, 0, YF, 0, 5.0, -4.5, 0.0, STONE, low=-7.0)
    for e in (-1, 1):
        s.box(*sorted((e * 5.05, e * 6.0)), YF - 0.05, YF + 5.0, -7.0, -0.36, TUFA, mats={'Z': STONE})
        s.box(*sorted((e * 6.0, e * HX)), YF - 0.45, YF - 0.1, -0.1, 0.9, STONE)
        s.box(*sorted((e * (HX - 0.4), e * (HX - 0.05))), YB, YF - 0.12, -0.1, 0.9, STONE)


def shops(s, fine=True):
    """The brick block along the street, two floors of it under the hill: four shops, the way down to the terrace, a wall against the hill."""
    zt = 8.8
    if not fine:
        s.box(-HX, HX, YS, YB, -1.5, zt, BRICK)
        s.prism([(YS - 0.4, zt - 0.1), (YB + 0.4, zt - 0.1), (YB + 0.4, zt + 0.3), (YS - 0.4, zt + 2.0)], -HX - 0.3, HX + 0.3, [BRICK, BRICK, 'tile', BRICK], BRICK, axis='x')
        return
    s.box(-HX, -2.0, YS, YB, -1.5, zt, BRICK)                          # holds back the foot of the Capitoline
    for i in range(4):                                                 # blind arches with buttresses towards the temples
        s.box(-HX + 0.3 + 5.2 * i, -HX + 1.5 + 5.2 * i, YB - 0.05, YB + 0.45, -0.1, zt - 0.6, BRICK)
    s.box(-2.02, 2.12, YS, YB - 4.2, -1.5, UP - 0.02, BRICK, mats={'Z': STONE})
    Q.flight(s, 0, YB - 4.22, 0, 2.0, 0.0, UP, STONE, low=-1.4)
    s.box(-2.05, 2.13, YS + 0.05, YB - 0.05, 7.4, zt, BRICK, mats={'z': STONE})
    for x0, x1, f in SHOPS:
        s.box(x0, x1, YS, YB, -1.5, f, BRICK, mats={'Z': STONE})
        s.box(x0 + (0.0 if x0 > 3 else 0.02), x0 + 0.45, YS + 0.02, YB - 0.02, f - 0.1, zt - 0.02, BRICK)
        wall(s, x0 + 0.4, x1 + 0.02, f - 0.05, zt - 0.03, [(x0 + 1.0, x1 - 0.55, f + 3.0, False)], YS + 0.01, YS + 0.6, BRICK)
        s.box(x0 + 0.42, x1 + 0.01, YB - 0.6, YB - 0.01, f - 0.06, zt - 0.04, BRICK)
        wall(s, x0 + 0.42, x1 + 0.01, f - 0.05, f + 4.1, [(x0 + 2.2, x0 + 3.4, f + 2.1, False)], YS + 5.6, YS + 6.0, BRICK)      # the back room
        s.box(x0 + 0.4, x1, YS + 0.55, YB - 0.55, f + 3.9, f + 4.2, 'tile')
        s.box(x0 + 0.85, x1 - 0.4, YS - 0.08, YS + 0.2, f + 3.0, f + 3.3, STONE)
        s.box(x0 + 1.0, x1 - 2.1, YS + 0.15, YS + 0.8, f - 0.05, f + 1.0, STONE)
        cella.box(s, x0 + 0.45, x1, YS + 0.6, YB - 0.6, f - 0.02, f + 3.9, cella.ROOM)
        for u in ((x0 + x1) / 2 - 0.2,):                                # window of the loft
            s.box(u - 0.5, u + 1.0, YS - 0.04, YS + 0.1, f + 4.2, f + 5.0, 'tile')
    s.box(HX - 0.5, HX, YS + 0.02, YB - 0.02, 0.0, zt - 0.02, BRICK)
    s.prism([(YS - 0.4, zt - 0.1), (YB + 0.4, zt - 0.1), (YB + 0.4, zt + 0.3), (YS - 0.4, zt + 2.0)], -HX - 0.3, HX + 0.3, [BRICK, BRICK, 'tile', BRICK], BRICK, axis='x')


def precinct(s):
    for e in (-1, 1):                                                   # the two old altars, open to the east like a U
        t = Turned(s, e * 11.6, 15.4, 0)
        cella.box(t, -2.2, 2.2, -1.6, 1.6, -0.2, 0.35, TUFA)
        cella.box(t, -1.9, 1.9, -1.3, -0.5, 0.3, 1.6, TUFA)
        for k in (-1, 1):
            a, b = sorted((k * 1.9, k * 1.1))
            cella.box(t, a, b, -0.55, 1.3, 0.3, 1.6, TUFA)
        cella.box(t, -2.0, 2.0, -1.4, -0.4, 1.55, 1.75, STONE)
        for k in (-1, 1):
            a, b = sorted((k * 2.0, k * 1.0))
            cella.box(t, a, b, -0.45, 1.4, 1.55, 1.75, STONE)
    # the round base of Fulvius Flaccus with small bronzes taken from Volsinii
    K.revolve(s, [(0, -0.2), (2.3, -0.2), (2.3, 0.3), (1.9, 0.3), (1.9, 1.1), (2.05, 1.1), (2.05, 1.3), (0, 1.3)], TUFA, sides=20, cy=14.6)
    s.box(-1.0, 1.0, 14.6, 16.75, 0.25, 1.12, TUFA)          # its front block with the name of Flaccus (dec-0049)
    for i in range(8):
        a = 2 * math.pi * i / 8
        cella.figure(Turned(s, 1.55 * math.sin(a), 14.6 + 1.55 * math.cos(a), -math.degrees(a)), 0, 0, 1.28, 0.95, GILT)


def build(fine=True):
    s = Sink()
    if fine:
        terrace(s)
    else:
        s.box(-HX, HX, YB, YF, -7.0, 0.0, TUFA, mats={'Z': STONE})
        s.box(-5.0, 5.0, YF - 0.1, YF + 2.6, -7.0, -2.2, STONE)
    shops(s, fine)
    for e in (-1, 1):
        T.prostyle(Turned(s, e * 11.6, 0), 8.6, -15.4, 8.2, 1.9, 4, 0.95, 7.8, deep=2, shaft=STONE, wall=STONE, inner=WHITE, base=TUFA, trim=WHITE, ceiling='tile', image=WHITE if e > 0 else GILT, fine=fine)
    if fine:
        precinct(s)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(False)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
