"""lm-0008 Aedes Castoris (Temple of Castor and Pollux, Tiberian rebuild).

    blender --background --factory-startup --python models/lm-0008_aedes_castoris_build.py

Builds lm-0008_aedes_castoris_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the whole footprint (podium and the front stair) on the Forum ground (Z = 0).
+Y is the front, the stair side facing the Forum (heading 28, north-north-east on the plan); -X is the Basilica Iulia
side (Vicus Tuscus), +X the Fons Iuturnae side.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as CE
from lm_common import Sink, column

NAME = 'lm-0008_aedes_castoris'
PX, PY = 16.0, 24.75           # podium half width and half length (32 by 49.5 m, Wikipedia)
PTOP = 7.0                     # podium height (Wikipedia)
STAIR_W, STEPS, TREAD = 3.5, 24, 0.3     # central stair half width, 24 risers of 0.29 (est; 0.35 cannot be climbed)
YO = 2.75                      # footprint centre is 2.75 in front of the podium centre (stair); footprint 33 by 56.0 m
CX, CY = 13.5, 21.5            # column axes: 8 across the front, 11 along the sides
COL_D, COL_H = 1.45, 12.5
Z0 = PTOP
Z_ARCH = Z0 + COL_H            # 19.5
Z_FR = Z_ARCH + 1.0
Z_CORN = Z_FR + 1.0
Z_EAVE = Z_CORN + 1.2          # 22.7
RISE = 3.6
CELLA_X, CELLA_Y0, CELLA_Y1 = 8.5, -18.5, 12.9


def podium(s):
    s.step(-PX, PX, -PY, PY, -3.0, PTOP, 'tufa', top='marble')
    s.gbox(-PX - 0.5, PX + 0.5, -PY - 0.5, PY + 0.5, 0.0, 0.8, 'marble')            # base moulding
    s.step(-PX - 0.5, PX + 0.5, -PY - 0.5, PY + 0.5, PTOP - 0.8, PTOP - 0.02, 'marble')    # crowning moulding
    for k in range(-1, STEPS + 1):         # two under the ground plane, where the Forum lies lower; each step a little wider than the one below, so no two share a side plane
        w = STAIR_W + 0.011 * (k + 2)
        s.step(-w, w, PY - 0.3, PY + TREAD * (STEPS + 1 - k), -1.4, PTOP / STEPS * k - (0.0 if k > 0 else 0.02), 'marble')


def positions():
    P = 2 * CX / 7
    for i in range(8):
        for y in (CY, -CY):
            yield -CX + i * P, y
    for j in range(1, 10):
        for x in (CX, -CX):
            yield x, CY - j * (2 * CY / 10)


def colonnade(s):
    for x, y in positions():
        column(s, x, y, Z0, COL_D, COL_H, shaft='marble')
    # architrave, frieze, cornice: rings
    for (hx, hy, z0, z1, o) in ((CX + 0.9, CY + 0.9, Z_ARCH - 0.05, Z_FR, 0.0), (CX + 0.8, CY + 0.8, Z_FR - 0.05, Z_CORN, 0.0),
                                (CX + 1.5, CY + 1.5, Z_CORN - 0.05, Z_EAVE, 0.0)):
        w = 1.8 if hx < CX + 1.0 else 1.5
        s.gbox(-hx, hx, hy - w, hy, z0, z1, 'marble')
        s.gbox(-hx, hx, -hy, -hy + w, z0, z1, 'marble')
        for sx in (-1, 1):
            a, b = sorted((sx * (hx - w), sx * hx))
            s.gbox(a, b, -hy + 0.1, hy - 0.1, z0, z1, 'marble')


def cella(s):
    """A room with its bronze doors open (est): Castor and Pollux stand side by side on one base at the back."""
    CE.room(s, CELLA_X, CELLA_Y0, CELLA_Y1, PTOP, Z_ARCH + 0.05, (3.6, 8.0), t=1.1, ceiling='tufa', image=None, cols=6, col_h=7.0)
    y = CELLA_Y0 + 3.2
    CE.box(s, -2.6, 2.6, y - 1.0, y + 1.0, PTOP, PTOP + 1.3, 'marble')
    for x in (-1.3, 1.3):
        CE.figure(s, x, y, PTOP + 1.28, 3.4, 'marble')


def roof(s):
    ex, y0, y1 = CX + 1.9, -CY - 1.5, CY + 1.5
    s.prism([(-ex, Z_EAVE - 0.05), (ex, Z_EAVE - 0.05), (0.0, Z_EAVE - 0.05 + RISE)], y0, y1, ['tile', 'tile', 'tile'], 'marble', axis='y')
    z = Z_EAVE + RISE - 0.1
    s.gbox(-1.2, 1.2, y1 - 1.0, y1 + 0.2, z, z + 1.2, 'bronze_gilt')
    s.gbox(-1.2, 1.2, y0 - 0.2, y0 + 1.0, z, z + 1.2, 'bronze_gilt')
    for sx in (-1, 1):
        s.gbox(sx * ex - 0.6, sx * ex + 0.6, y1 - 1.0, y1 + 0.2, Z_EAVE - 0.1, Z_EAVE + 1.1, 'bronze_gilt')
        s.gbox(sx * ex - 0.6, sx * ex + 0.6, y0 - 0.2, y0 + 1.0, Z_EAVE - 0.1, Z_EAVE + 1.1, 'bronze_gilt')


def build_L0():
    s = Sink(off=(0, YO))
    podium(s)
    cella(s)
    colonnade(s)
    roof(s)
    return s


def build_L1():
    s = Sink(off=(0, YO))
    s.gbox(-PX, PX, -PY, PY, -3.0, PTOP, 'tufa', top='marble')
    s.gbox(-STAIR_W, STAIR_W, PY - 0.3, PY + TREAD * STEPS * 0.5, 0.0, 3.5, 'marble')
    s.gbox(-CX - 0.9, CX + 0.9, -CY - 0.9, CY + 0.9, PTOP - 0.1, Z_ARCH, 'marble')
    s.gbox(-CX - 1.5, CX + 1.5, -CY - 1.5, CY + 1.5, Z_ARCH - 0.1, Z_EAVE, 'marble')
    s.prism([(-CX - 1.9, Z_EAVE - 0.05), (CX + 1.9, Z_EAVE - 0.05), (0.0, Z_EAVE - 0.05 + RISE)], -CY - 1.5, CY + 1.5,
            ['tile', 'tile', 'tile'], 'marble', axis='y')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 30000, NAME + '_L1': 3000})
