"""lm-0186 Casa Romuli: the hut of Romulus on the corner of the Palatine, kept up with straw and wattle.

    blender --background --factory-startup --python models/lm-0186_casa_romuli_build.py

Builds lm-0186_casa_romuli_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the hut on its rock floor (Z = 0). +Y is the front with the door.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
from lm_common import Sink, Turned

NAME = 'lm-0186_casa_romuli'
C.kit_common.PALETTE.update({'daub': 0xb49a72, 'straw': 0x9e9476})
RX, RY, WALL, EAVE = 2.45, 1.8, 1.7, 0.75                   # the oval found in the rock: 4.9 by 3.6 m
N = 20
DAUB, STRAW, WOOD, ROCK, STONE = 'daub', 'straw', 'timber', 'tufa', 'travertine'
RIDGE, RL = 3.7, 1.0                                        # height of the ridge and half its length


def oval(k, z, grow=0.0):
    a = 2 * math.pi * k / N
    return ((RX + grow) * math.sin(a), (RY + grow) * math.cos(a), z)


def rim(k):
    x = oval(k, 0)[0]
    return (max(-RL, min(RL, x * 0.75)), 0.0, RIDGE)


def hut(s, fine=True):
    gap = (N - 1, 0) if fine else ()                        # two bays of the oval are the door
    for k in range(N):
        a, b = oval(k, 0), oval(k + 1, 0)
        n = ((a[0] + b[0]) / RX ** 2, (a[1] + b[1]) / RY ** 2, 0)
        lo = 1.45 if k in gap else 0.0
        P, Q = oval(k, 0, -0.2), oval(k + 1, 0, -0.2)
        up = lambda p, z: (p[0], p[1], z)
        s.poly([up(a, lo - (0.5 if not lo else 0)), up(b, lo - (0.5 if not lo else 0)), up(b, WALL + 0.1), up(a, WALL + 0.1)], n, DAUB)
        if fine:
            s.poly([up(P, lo), up(Q, lo), up(Q, WALL + 0.3), up(P, WALL + 0.3)], tuple(-c for c in n), DAUB)
            if lo:
                s.poly([up(P, lo), up(Q, lo), up(b, lo), up(a, lo)], (0, 0, -1), WOOD)
            for g, i, f in ((gap[0], k, 1), (gap[1] + 1, k, -1)):
                if k == g:
                    s.poly([up(P, 0), up(a, 0), up(a, 1.45), up(P, 1.45)], (f, 0, 0), WOOD)
        # the thatch: a thick skirt over the wall, drawn up to a short ridge
        A, B, R0, R1 = oval(k, WALL - 0.32, EAVE), oval(k + 1, WALL - 0.32, EAVE), rim(k), rim(k + 1)
        m = (n[0] * 1.2, n[1] * 1.2, 0.9)
        A1, B1 = up(A, A[2] + 0.28), up(B, B[2] + 0.28)
        s.poly([A, B, B1, A1], n, STRAW)
        top = [A1, B1, R1] + ([R0] if abs(R0[0] - R1[0]) > 1e-6 else [])
        s.poly(top, m, STRAW)
        if fine:
            low = [A, B, up(R1, RIDGE - 0.3)] + ([up(R0, RIDGE - 0.3)] if abs(R0[0] - R1[0]) > 1e-6 else [])
            s.poly(low, tuple(-c for c in m), STRAW)
    if fine:
        s.box(-RL - 0.35, RL + 0.35, -0.16, 0.16, RIDGE - 0.12, RIDGE + 0.16, STRAW)
        for i in range(5):                                  # crossed poles hold the ridge down
            x = -RL + RL * i / 2.0
            for e in (-1, 1):
                p = [(x + e * 0.05, -e * 0.42, RIDGE - 0.35), (x + e * 0.05, e * 0.3, RIDGE + 0.62)]
                d = 0.05
                for sg in (-1, 1):
                    s.poly([(p[0][0] + sg * d, p[0][1] - d, p[0][2]), (p[0][0] + sg * d, p[0][1] + d, p[0][2]), (p[1][0] + sg * d, p[1][1] + d, p[1][2]), (p[1][0] + sg * d, p[1][1] - d, p[1][2])], (sg, 0, 0), WOOD)
                    s.poly([(p[0][0] - d, p[0][1] + sg * d, p[0][2]), (p[0][0] + d, p[0][1] + sg * d, p[0][2]), (p[1][0] + d, p[1][1] + sg * d, p[1][2]), (p[1][0] - d, p[1][1] + sg * d, p[1][2])], (0, sg, 0), WOOD)


def post(s, x, y, z0, z1, r, mat=WOOD, n=6):
    cella.drum(s, x, y, r, r * 0.85, z0, z1, mat, n)


def build_L0():
    s = Sink()
    s.box(-4.3, 4.3, -3.7, 5.2, -2.5, -0.02, ROCK)          # the rock, cut flat, with a kerb and a low fence
    for i in range(4):                                      # steps cut in the rock
        s.box(-1.25, 1.25, 5.1, 5.55 + 0.36 * i, -2.5, -0.26 * (i + 1), ROCK)
    hut(s)
    s.poly([oval(k, 0.02, -0.21) for k in range(N)], (0, 0, 1), ROCK)
    post(s, 0, 0, 0.0, RIDGE - 0.25, 0.11)
    for x in (-0.75, 0.75):                                 # the little porch before the door
        post(s, x, RY + 0.95, -0.1, 1.75, 0.08)
    s.box(-0.95, 0.95, RY + 0.87, RY + 1.03, 1.7, 1.84, WOOD)
    s.prism([(-1.15, 1.72), (1.15, 1.72), (0, 2.45)], RY - 0.1, RY + 1.35, [STRAW, STRAW, STRAW], STRAW, axis='y')
    # inside: the hearth, a bed of leaves, a jar, the shepherd's staff
    cella.drum(s, 0.9, -0.2, 0.42, 0.36, 0.0, 0.16, STONE, 8)
    s.box(-1.9, -0.75, -0.75, 0.55, 0.0, 0.22, STRAW)
    cella.drum(s, 1.55, -0.75, 0.12, 0.22, 0.0, 0.3, DAUB, 8)
    cella.drum(s, 1.55, -0.75, 0.22, 0.1, 0.28, 0.55, DAUB, 8)
    fence = [(-4.1, 5.0), (-4.1, -3.5), (4.1, -3.5), (4.1, 5.0)]
    for (x0, y0), (x1, y1) in list(zip(fence, fence[1:])) + [((-4.1, 5.0), (-1.3, 5.0)), ((1.3, 5.0), (4.1, 5.0))]:
        n = max(1, round(math.hypot(x1 - x0, y1 - y0) / 1.45))
        for k in range(n + 1):
            x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
            s.box(x - 0.055, x + 0.055, y - 0.055, y + 0.055, -0.1, 0.98, WOOD, faces='xXyYZ')
        for z in (0.42, 0.8):
            a, b, c, d = min(x0, x1) - 0.03, max(x0, x1) + 0.03, min(y0, y1) - 0.03, max(y0, y1) + 0.03
            s.box(a, b, c, d, z, z + 0.07, WOOD)
    s.box(2.1, 3.0, 3.1, 3.8, -0.1, 0.85, STONE)            # an altar for the priests
    s.box(2.02, 3.08, 3.02, 3.88, 0.83, 0.97, STONE)
    return s


def build_L1():
    s = Sink()
    s.box(-4.3, 4.3, -3.7, 5.2, -2.5, 0.0, ROCK)
    hut(s, False)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 5000, NAME + '_L1': 300})
