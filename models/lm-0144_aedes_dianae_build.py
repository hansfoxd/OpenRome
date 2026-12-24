"""lm-0144 Aedes Dianae Aventinensis: the temple of Diana on the Aventine as Cornificius rebuilt it under Augustus, as in AD 210.

    blender --background --factory-startup --python models/lm-0144_aedes_dianae_build.py

Builds lm-0144_aedes_dianae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the precinct on its paving (Z = 0). +Y is the front of the temple, +X the side of the street.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_figures as G
import lm_forum_common as F
from lm_common import Sink, Turned, column, wall

NAME = 'lm-0144_aedes_dianae'
HX, HY = 24.0, 39.0
P, N, M, D, H = 3.7, 8, 14, 1.2, 11.0                      # spacing on the front, columns front and side, thickness, height
CX, Y0, Y1 = P * (N - 1) / 2, 15.4, -35.2                  # axes of the outer columns
Q = (Y0 - Y1) / (M - 1)
TOP, STONE, WHITE = 2.7, 'travertine', 'marble'
YG = 29.0                                                  # the gate on the street
DIANA = dict(px=CX + 1.3, yf=Y0 + 1.2, yb=Y1 - 1.2, ptop=TOP, nf=N, ns=M, cx=CX, y_cf=Y0, y_cb=Y1, d=D, h=H, cella=(CX - 2 * P + 0.35, Y1 + 2 * Q - 0.4, Y0 - 2 * Q + 0.4), stair=10.0, steps=9,
             tread=0.36, rise=5.6, ent=(1.1, 0.9, 1.0), door=(3.0, 7.2), base_mat=STONE, rear=True, image=None)


def precinct(s, fine=True):
    s.box(-HX, HX, -HY, HY, -1.2, 0.0, STONE)
    h = 6.4
    gate = [(YG - 2.0, YG + 2.0, 4.0, True)]
    s.box(-HX, -HX + 0.8, -HY, HY, -0.5, h, STONE)
    wall(s, -HY, HY, -0.5, h, gate if fine else [], HX - 0.8, HX, STONE, axis='y')
    s.box(-HX + 0.8, HX - 0.8, -HY, -HY + 0.8, -0.5, h, STONE)
    s.box(-HX + 0.8, HX - 0.8, HY - 0.8, HY, -0.5, h, STONE)
    if fine:
        for a in ((-HX - 0.2, -HX + 1.0, -HY - 0.2, HY + 0.2), (HX - 1.0, HX + 0.2, -HY - 0.2, HY + 0.2), (-HX, HX, -HY - 0.2, -HY + 1.0), (-HX, HX, HY - 1.0, HY + 0.2)):
            s.box(*a, h - 0.1, h + 0.3, WHITE)
        # the gate house on the street
        for y in (YG - 2.9, YG + 2.9):
            s.box(HX - 1.3, HX + 0.5, y - 0.6, y + 0.6, -0.5, 6.9, WHITE)
        s.box(HX - 1.4, HX + 0.6, YG - 3.7, YG + 3.7, 6.5, 7.4, WHITE)
        s.prism([(YG - 4.0, 7.35), (YG + 4.0, 7.35), (YG, 9.1)], HX - 1.7, HX + 0.9, ['tile'] * 3, WHITE, axis='x')
    # walks along both sides, open at the gate
    for sx, y0, y1 in ((-1, -HY + 0.8, HY - 0.8), (1, -HY + 0.8, YG - 4.2)):
        n = round((y1 - y0 - 1.2) / 3.4)
        if fine:
            for i in range(n + 1):
                column(s, sx * (HX - 5.2), y0 + 0.6 + (y1 - y0 - 1.2) * i / n, 0.0, 0.6, 4.4)
            a, b = sorted((sx * (HX - 5.55), sx * (HX - 4.85)))
            s.box(a, b, y0, y1, 4.35, 5.0, WHITE)
        s.prism([(sx * (HX - 0.7), 5.9), (sx * (HX - 0.7), 6.2), (sx * (HX - 5.9), 5.15), (sx * (HX - 5.9), 4.85)], y0 - 0.05, y1 + 0.1, ['tile'] * 4, 'tile', axis='y')


def goddess(s):
    """The old image, made after the Artemis of Marseilles and so of Ephesus: a stiff wrapped body with rows of offerings, arms held out."""
    z, m = TOP, 'bronze_gilt'
    y = DIANA['cella'][1] + 4.0
    s.box(-1.5, 1.5, y - 1.5, y + 1.5, z, z + 1.5, WHITE)
    z += 1.45
    cella.drum(s, 0, y, 0.5, 0.78, z, z + 2.3, m, 8)
    cella.drum(s, 0, y, 0.78, 0.62, z + 2.25, z + 3.35, m, 8)
    cella.drum(s, 0, y, 0.24, 0.3, z + 3.3, z + 4.0, m, 8)
    cella.drum(s, 0, y, 0.34, 0.5, z + 3.9, z + 4.5, m, 8)
    for k in range(4):
        cella.drum(s, 0, y, 0.6 + 0.07 * k, 0.6 + 0.07 * k, z + 0.35 + 0.5 * k, z + 0.45 + 0.5 * k, WHITE, 8)
    for r in range(3):
        for i in range(5):
            a = -0.9 + 0.45 * i
            G.limb(s, (0.62 * math.sin(a), y + 0.62 * math.cos(a), z + 2.4 + 0.26 * r), (0.8 * math.sin(a), y + 0.8 * math.cos(a), z + 2.32 + 0.26 * r), 0.13, 0.08, WHITE, 5)
    for sx in (-1, 1):
        G.limb(s, (sx * 0.6, y, z + 3.1), (sx * 0.85, y + 0.75, z + 2.35), 0.17, 0.1, m, 6)
        G.limb(s, (sx * 0.85, y + 0.75, z + 0.1), (sx * 0.85, y + 0.75, z + 2.35), 0.05, 0.05, m, 5)
        t = Turned(s, sx * 2.2, y + 0.3, 0)                                   # a hind on each side
        G.limb(t, (0, -0.6, TOP + 0.95), (0, 0.5, TOP + 1.0), 0.24, 0.2, m, 7)
        G.limb(t, (0, 0.45, TOP + 1.05), (0, 0.75, TOP + 1.55), 0.13, 0.09, m, 6)
        G.limb(t, (0, 0.7, TOP + 1.55), (0, 1.0, TOP + 1.45), 0.1, 0.05, m, 5)
        for yy in (-0.55, 0.45):
            for xx in (-0.13, 0.13):
                G.limb(t, (xx, yy, TOP), (xx, yy, TOP + 0.9), 0.04, 0.07, m, 4)


def build_L0():
    s = Sink()
    precinct(s)
    F.temple(s, **DIANA)
    n = N - 2                                                                 # the second row inside the first
    for i in range(n):
        for y in (Y0 - Q, Y1 + Q):
            column(s, -CX + P * (i + 1), y, TOP, D, H)
    for j in range(2, M - 2):
        for sx in (-1, 1):
            column(s, sx * (CX - P), Y0 - Q * j, TOP, D, H)
    zc = TOP + H - 0.02
    s.box(-CX - 0.5, CX + 0.5, Y1 - 0.5, Y1 + 2 * Q - 0.3, zc, zc + 0.4, STONE)          # ceiling of the walks
    s.box(-CX - 0.5, CX + 0.5, Y0 - 2 * Q + 0.3, Y0 + 0.5, zc, zc + 0.4, STONE)
    for sx in (-1, 1):
        a, b = sorted((sx * (CX - 2 * P + 0.3), sx * (CX + 0.5)))
        s.box(a, b, Y1 + 2 * Q - 0.35, Y0 - 2 * Q + 0.35, zc, zc + 0.4, STONE)
    goddess(s)
    yd = DIANA['cella'][2]                                                     # the horns of the giant cow, over the door (Livy 1.45)
    for sx in (-1, 1):
        G.limb(s, (sx * 0.15, yd + 0.35, TOP + 8.7), (sx * 1.0, yd + 0.5, TOP + 9.0), 0.17, 0.12, 'bronze_gilt', 6)
        G.limb(s, (sx * 1.0, yd + 0.5, TOP + 9.0), (sx * 1.15, yd + 0.6, TOP + 9.9), 0.12, 0.03, 'bronze_gilt', 6)
    # the altar, and the bronze pillar with the treaty of the Latins in old letters
    y = YG
    for k in range(3):
        s.box(-3.6 + 0.4 * k, 3.6 - 0.4 * k, y - 2.3 + 0.4 * k, y + 2.3 - 0.4 * k, -0.1, 0.28 * (k + 1), WHITE)
    s.box(-2.0, 2.0, y - 0.9, y + 0.9, 0.8, 2.0, WHITE)
    s.box(-2.2, 2.2, y - 1.1, y + 1.1, 1.95, 2.2, WHITE)
    s.box(-9.7, -8.3, y - 0.7, y + 0.7, -0.1, 0.6, STONE)
    s.box(-9.35, -8.65, y - 0.35, y + 0.35, 0.55, 3.0, 'bronze_gilt')
    return s


def build_L1():
    s = Sink()
    precinct(s, False)
    d = DIANA
    s.box(-d['px'], d['px'], d['yb'], d['yf'], -0.2, TOP, STONE)
    s.box(-d['stair'], d['stair'], d['yf'] - 0.2, d['yf'] + 3.2, -0.2, TOP * 0.5, WHITE)
    c = d['cella']
    s.box(-c[0], c[0], c[1], c[2], TOP - 0.1, TOP + H, WHITE)
    for i in range(N):
        for y in (Y0, Y1):
            s.box(-CX + P * i - 0.5, -CX + P * i + 0.5, y - 0.5, y + 0.5, TOP - 0.1, TOP + H, WHITE)
    for j in range(2, M - 1, 2):
        for sx in (-1, 1):
            s.box(sx * CX - 0.5, sx * CX + 0.5, Y0 - Q * j - 0.5, Y0 - Q * j + 0.5, TOP - 0.1, TOP + H, WHITE)
    z = TOP + H + 3.0
    s.box(-CX - 1.2, CX + 1.2, Y1 - 1.2, Y0 + 1.2, TOP + H - 0.05, z, WHITE)
    s.prism([(-CX - 2.6, z - 0.05), (CX + 2.6, z - 0.05), (0, z + 5.5)], Y1 - 1.6, Y0 + 1.8, ['tile'] * 3, WHITE, axis='y')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
