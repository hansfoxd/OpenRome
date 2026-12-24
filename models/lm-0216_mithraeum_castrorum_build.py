"""lm-0216 Mithraeum Castrorum Peregrinorum: the cave of Mithras in a barrack room of the Castra Peregrina, under Santo Stefano Rotondo.

    blender --background --factory-startup --python models/lm-0216_mithraeum_castrorum_build.py

Builds lm-0216_mithraeum_castrorum_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the room at the height of the camp's court (Z = 0); its floor lies three steps lower. +Y is the front with the door
to the court. It fills the room that lm-0099 leaves open for it (`barracks(room=...)`).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
C.kit_common.PALETTE.setdefault('painted_blue', 0x4a6d8c)
C.kit_common.PALETTE.setdefault('bronze_gilt', 0xc79a3e)
import lm_campus_common as K
import lm_cella as cella
import lm_shrine_common as H
from lm_common import Sink, Turned, wall

NAME = 'lm-0216_mithraeum_castrorum'
HX, YB, YF = 2.75, -5.6, 5.6                                # inside: 5.5 by 11.2
OUT = 0.32                                                  # thickness of the lining
LOW, TOP, SPRING = -0.45, 4.3, 1.9
WALL, RED, STONE, GILT, BLUE, WHITE = 'stucco_white', 'painted_red', 'travertine', 'bronze_gilt', 'painted_blue', 'marble'


def shell(s):
    for e in (-1, 1):
        s.box(*sorted((e * HX, e * (HX + OUT))), YB - OUT, YF, -1.2, TOP, WALL, mats={('x' if e > 0 else 'X'): RED})
    s.box(-HX - 0.02, HX + 0.02, YB - OUT + 0.01, YB, -1.2, TOP - 0.01, WALL, mats={'Y': RED})
    wall(s, -HX - OUT + 0.01, HX + OUT - 0.01, -1.2, TOP - 0.02, [(-0.85, 0.85, 2.35, False)], YF - 0.4, YF + 0.02, WALL)
    n = 10                                                  # a low vault, blue with stars
    arc = [(-HX * math.cos(math.pi * i / n), SPRING + 0.56 * HX * math.sin(math.pi * i / n)) for i in range(n + 1)]
    s.prism([(-HX - 0.04, SPRING)] + arc + [(HX + 0.04, SPRING), (HX + 0.04, TOP - 0.05), (-HX - 0.04, TOP - 0.05)], YB - 0.03, YF - 0.38, BLUE, BLUE, axis='y')
    cella.box(s, -HX, HX, YB, YF - 0.4, LOW, 3.3, cella.ROOM)
    s.box(-HX - 0.05, HX + 0.05, YB - 0.05, YF - 1.55, -1.25, LOW, STONE)
    for k in range(3):                                      # three steps down from the door
        s.box(-0.95 - 0.02 * k, 0.95 + 0.02 * k, YF - 1.7, YF - 0.35 - 0.38 * k + (0.4 if k == 0 else 0.0), -1.2 - 0.01 * k, 0.03 - 0.16 * k, STONE)
    s.box(-HX - 0.05, HX + 0.05, YF - 1.6, YF - 0.3, -1.22, LOW + 0.005, STONE)
    for i in range(6):                                      # stars
        for j, w in enumerate((0.24, 0.4, 0.6, 0.76)):
            a, r = math.pi * w, 0.11 if (i + j) % 2 else 0.17
            y = YB + 0.8 + 1.7 * i + (0.7 if j % 2 else 0.0)
            c, h = -(HX - 0.03) * math.cos(a), SPRING + 0.56 * (HX - 0.03) * math.sin(a)
            u = (math.sin(a), 0.56 * math.cos(a)); m = math.hypot(*u); u = (u[0] / m, u[1] / m)
            q = lambda p, v: (c + u[0] * p, y + v, h + u[1] * p - 0.012)
            s.poly([q(-r, 0), q(0, -r), q(r, 0), q(0, r)], (math.cos(a), 0, -math.sin(a)), GILT)


def couches(s):
    for e in (-1, 1):
        a, b = sorted((e * 1.05, e * (HX + 0.02)))
        s.box(a, b, YB + 1.9, YF - 2.0, LOW - 0.3, LOW + 0.86, WALL, mats={'Z': RED})
        s.box(*sorted((e * 0.98, e * 1.35)), YB + 1.85, YF - 1.95, LOW + 0.84, LOW + 0.96, STONE)
        for k in range(3):
            s.box(*sorted((e * 1.06, e * 1.7)), YF - 2.05, YF - 1.95 + 0.26 * (2 - k), LOW - 0.2, LOW + 0.24 * (k + 1), STONE)
        s.box(*sorted((e * 1.0, e * 1.12)), 0.6, 1.2, LOW + 0.2, LOW + 0.62, BLUE)                    # a small niche in the front of each couch
        t = Turned(s, e * 0.78, YB + 2.35, 0)                                                         # the torch bearers, one torch up, one down
        cella.box(t, -0.22, 0.22, -0.22, 0.22, LOW - 0.1, LOW + 0.7, STONE)
        cella.figure(t, 0, 0, LOW + 0.68, 0.95, WHITE)
        cella.box(t, 0.12, 0.18, 0.25, 0.31, LOW + (1.2 if e > 0 else 0.85), LOW + (1.65 if e > 0 else 1.3), GILT)


def god(s):
    """Mithras and the bull in painted and gilded stucco, in a niche over the altar, with the Sun and the Moon painted beside it."""
    f = Turned(s, 0, YB, 0)
    b = lambda x0, x1, y0, y1, z0, z1, m: cella.box(f, x0, x1, y0, y1, LOW + z0, LOW + z1, m)
    b(-1.6, 1.6, -0.05, 1.05, -0.2, 1.05, STONE)
    b(-1.7, 1.7, -0.05, 1.15, 1.03, 1.18, WHITE)
    b(-1.5, -1.25, -0.05, 0.75, 1.16, 2.75, WALL)
    b(1.25, 1.5, -0.05, 0.75, 1.16, 2.75, WALL)
    b(-1.27, 1.27, -0.05, 0.06, 1.16, 2.75, BLUE)
    s.prism([(-1.5, LOW + 2.73), (1.5, LOW + 2.73), (0.9, LOW + 3.25), (-0.9, LOW + 3.25)], YB - 0.03, YB + 0.78, WALL, WALL, axis='y')
    b(-0.75, 0.55, 0.2, 0.55, 1.55, 1.98, WHITE)            # the bull on its knees
    b(0.45, 0.72, 0.2, 0.55, 1.72, 2.22, WHITE)
    b(0.6, 1.0, 0.26, 0.5, 1.98, 2.25, WHITE)
    for y in (0.24, 0.46):
        b(0.62, 0.7, y, y + 0.06, 2.22, 2.42, GILT)
    for x, w in ((-0.75, 0.4), (-0.5, 0.35), (0.25, 0.45)):
        b(x, x + w, 0.22, 0.4, 1.17, 1.32, WHITE)
        b(x, x + 0.14, 0.22, 0.4, 1.3, 1.6, WHITE)
    b(-0.85, -0.75, 0.33, 0.42, 1.3, 2.05, GILT)            # its tail ends in ears of grain
    cella.drum(f, -0.05, 0.36, 0.26, 0.19, LOW + 1.93, LOW + 2.42, GILT, 8)                           # the god, his cap and his cloak
    cella.drum(f, -0.05, 0.38, 0.11, 0.1, LOW + 2.4, LOW + 2.62, GILT, 8)
    cella.drum(f, -0.05, 0.38, 0.12, 0.03, LOW + 2.6, LOW + 2.76, RED, 8)
    b(-0.62, -0.18, 0.16, 0.3, 2.02, 2.42, RED)
    b(0.05, 0.42, 0.42, 0.52, 2.12, 2.22, GILT)
    b(0.15, 0.42, 0.55, 0.65, 1.17, 1.62, WALL)             # dog and snake
    b(-0.45, 0.3, 0.6, 0.68, 1.17, 1.25, GILT)
    for e, m in ((-1, GILT), (1, WALL)):                    # Sun and Moon on the wall
        c = e * 2.1
        disc = [(c + 0.32 * math.cos(math.pi * i / 6), YB + 0.03, LOW + 2.15 + 0.32 * math.sin(math.pi * i / 6)) for i in range(12)]
        s.poly(disc, (0, 1, 0), m)
        if e > 0:
            s.poly([(c + 0.12 + 0.26 * math.cos(math.pi * i / 6), YB + 0.045, LOW + 2.2 + 0.26 * math.sin(math.pi * i / 6)) for i in range(12)], (0, 1, 0), RED)
        else:
            for i in range(8):
                a = math.pi * i / 4
                p = lambda r, t: (c + r * math.cos(t), YB + 0.03, LOW + 2.15 + r * math.sin(t))
                s.poly([p(0.36, a - 0.12), p(0.36, a + 0.12), p(0.55, a)], (0, 1, 0), m)


def build_L0():
    s = Sink()
    shell(s)
    couches(s)
    god(s)
    H.altar(s, 0, YB + 2.75, 0.6, 0.45, 1.05, WHITE, z=LOW)
    for e in (-1, 1):                                       # the door
        s.box(*sorted((e * 0.85, e * 1.1)), YF - 0.08, YF + 0.16, -0.3, 2.37, STONE)
    s.box(-1.25, 1.25, YF - 0.08, YF + 0.22, 2.35, 2.65, STONE)
    return s


def build_L1():
    s = Sink()
    s.box(-HX - OUT, HX + OUT, YB - OUT, YF, -1.0, TOP - 0.05, WALL)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 3000, NAME + '_L1': 60})
