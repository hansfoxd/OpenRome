"""lm-0086 Horrea Piperataria (Domitian's pepper and spice warehouses on the Velia).

    blender --background --factory-startup --python models/lm-0086_horrea_piperataria_build.py

Builds lm-0086_horrea_piperataria_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the complex on the pad level (Z = 0). +Y is the front (the shop range, towards the Temple of Venus and Roma),
+X to the right of the front. Two porticoed courts with a pool each, divided by a cross range, inside a ring of two-storey store
ranges. Plan, sizes and heights are estimates (grade D); the site, the courts, the pools and the storeys are from the sources.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, column

NAME = 'lm-0086_horrea_piperataria'
HX, HY = 20.0, 32.0            # outer half sizes: 40 by 64 (est)
SIDE = 13.0                    # inner face of the side ranges (7 deep)
END = 25.0                     # inner face of the front and rear ranges (7 deep)
CROSS = 3.0                    # half depth of the cross range
GATE = 2.5                     # half width of the gate through the front range and of the passage through the cross range
H = 8.0                        # eave height of the ranges, two storeys (est)
FLOOR = 4.3                    # first floor level
RISE = 1.6                     # shed roof rise over a range
CX = 10.0                      # portico column line x = +-10
COL_D, COL_H = 0.7, 3.8
LEAN = 1.3                     # rise of a portico lean-to roof


def gb(s, x0, x1, y0, y1, z0, z1, mat, **kw):
    s.gbox(min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1), z0, z1, mat, **kw)


def wedge(s, line, wall, a0, a1, z0, along):
    """Lean-to roof from a column line up to a wall: section in (across, z) run along `along` ('y' or 'x') from a0 to a1."""
    d = 1 if wall > line else -1
    cin, cout = line - d * 0.4, wall + d * 0.1
    s.prism([(cin, z0), (cout, z0), (cout, z0 + LEAN)], a0, a1, ['brick', 'brick', 'tile'], 'brick', axis=along)


def courts(s):
    for sy in (1, -1):
        gb(s, -SIDE, SIDE, sy * CROSS, sy * END, -1.0, 0.05, 'sand')                       # court floor
        y0, y1 = sy * 9.0, sy * 19.0                                                        # pool: kerb ring and water
        gb(s, -3.2, 3.2, y0, y1, -0.4, 0.05, 'travertine')
        gb(s, -3.2, -2.6, y0, y1, 0.0, 0.5, 'travertine')
        gb(s, 2.6, 3.2, y0, y1, 0.0, 0.5, 'travertine')
        gb(s, -3.2, 3.2, y0, y0 + sy * 0.6, 0.0, 0.5, 'travertine')
        gb(s, -3.2, 3.2, y1 - sy * 0.6, y1, 0.0, 0.5, 'travertine')
        gb(s, -2.6, 2.6, y0 + sy * 0.6, y1 - sy * 0.6, 0.0, 0.3, 'water')
        ys = [sy * (6.0 + 4.0 * k) for k in range(5)]                                      # 5 columns a side, pitch 4
        ya, yb = min(ys), max(ys)
        xs = [-CX + 4.0 * k for k in range(6)]                                              # 6 on the end lines
        for sx in (-1, 1):
            gb(s, sx * (CX - 0.8), sx * SIDE, ya - 0.8, yb + 0.8, -0.2, 0.25, 'travertine')   # stylobate strips
            for y in ys:
                column(s, sx * CX, y, 0.25, COL_D, COL_H, shaft='travertine', base='travertine')
        for y in (ys[0], ys[-1]):
            gb(s, -CX + 0.8, CX - 0.8, y - 0.8, y + 0.8, -0.2, 0.25, 'travertine')
            for x in xs[1:-1]:
                column(s, x, y, 0.25, COL_D, COL_H, shaft='travertine', base='travertine')
        zt = 0.25 + COL_H
        for sx in (-1, 1):                                                                  # architraves
            gb(s, sx * CX - 0.4, sx * CX + 0.4, ya - 0.4, yb + 0.4, zt - 0.05, zt + 0.55, 'travertine')
        for y in (ya, yb):
            gb(s, -CX - 0.4, CX + 0.4, y - 0.4, y + 0.4, zt - 0.05, zt + 0.55, 'travertine')
        z0 = zt + 0.5                                                                       # lean-to roofs: ys[0] is the row by the cross range, ys[-1] the one by the end range
        for sx in (-1, 1):
            wedge(s, sx * CX, sx * SIDE, ya - 0.4, yb + 0.4, z0, 'y')
        wedge(s, ys[0], sy * CROSS, -SIDE - 0.1, SIDE + 0.1, z0, 'x')
        wedge(s, ys[-1], sy * END, -SIDE - 0.1, SIDE + 0.1, z0, 'x')


def ranges(s):
    gb(s, -HX, HX, -HY, HY, -1.5, -0.1, 'brick')                                            # base slab: the pad footprint (0.02 once grown, under the court floors)
    for sx in (-1, 1):                                                                      # side ranges, full length
        gb(s, sx * SIDE, sx * HX, -HY, HY, 0.0, H, 'brick')
        gb(s, sx * (SIDE - 0.15), sx * (HX + 0.1), -HY - 0.1, HY + 0.1, FLOOR - 0.15, FLOOR + 0.15, 'travertine')
        s.prism([(sx * (SIDE - 0.5), H - 0.05), (sx * (HX + 0.4), H - 0.05), (sx * (HX + 0.4), H + RISE)], -HY - 0.4, HY + 0.4,
                ['brick', 'brick', 'tile'], 'brick', axis='y')
    for sy in (1, -1):                                                                      # front and rear ranges
        if sy > 0:
            gb(s, -SIDE, -GATE, END, HY, 0.0, H, 'brick')
            gb(s, GATE, SIDE, END, HY, 0.0, H, 'brick')
            gb(s, -GATE - 0.1, GATE + 0.1, END, HY, 5.2, H, 'brick')
            gb(s, -GATE - 0.4, GATE + 0.4, HY - 0.05, HY + 0.35, 4.6, 5.4, 'travertine')        # lintel of the gate
        else:
            gb(s, -SIDE, SIDE, -HY, -END, 0.0, H, 'brick')
        gb(s, -SIDE, SIDE, sy * (END - 0.15), sy * (HY + 0.1), FLOOR - 0.15, FLOOR + 0.15, 'travertine')
        s.prism([(sy * (END - 0.5), H - 0.05), (sy * (HY + 0.4), H - 0.05), (sy * (HY + 0.4), H + RISE)], -HX - 0.4, HX + 0.4,
                ['brick', 'brick', 'tile'], 'brick', axis='x')
    for sx in (-1, 1):                                                                      # cross range and its passage
        gb(s, sx * GATE, sx * SIDE, -CROSS, CROSS, 0.0, H, 'brick')
    gb(s, -GATE - 0.1, GATE + 0.1, -CROSS, CROSS, 5.0, H, 'brick')
    gb(s, -SIDE, SIDE, -CROSS - 0.1, CROSS + 0.1, FLOOR - 0.15, FLOOR + 0.15, 'travertine')
    s.prism([(-CROSS - 0.5, H - 0.05), (CROSS + 0.5, H - 0.05), (0.0, H + 2.0)], -SIDE - 0.3, SIDE + 0.3,
            ['brick', 'tile', 'tile'], 'brick', axis='x')


def openings(s):
    for sy in (1, -1):
        for k in range(4):                          # court faces of the side ranges: store door and upper window per bay
            y = sy * (7.5 + 5.0 * k)
            for sx in (-1, 1):
                gb(s, sx * (SIDE - 0.15), sx * (SIDE + 0.05), y - 1.2, y + 1.2, 0.0, 3.4, 'timber')
                gb(s, sx * (SIDE - 0.15), sx * (SIDE + 0.05), y - 0.5, y + 0.5, 6.0, 7.4, 'timber')
        for k in range(5):                          # court faces of the front, rear and cross ranges
            x = -10.0 + 5.0 * k
            if sy > 0 and abs(x) < GATE + 1.3:
                continue
            for yw, d in ((sy * END, -sy),):
                gb(s, x - 1.2, x + 1.2, yw + d * 0.15, yw - d * 0.05, 0.0, 3.4, 'timber')
                gb(s, x - 0.5, x + 0.5, yw + d * 0.15, yw - d * 0.05, 6.0, 7.4, 'timber')
            if abs(x) > GATE + 1.3:
                gb(s, x - 1.2, x + 1.2, sy * CROSS, sy * (CROSS + 0.15), 0.0, 3.4, 'timber')
                gb(s, x - 0.5, x + 0.5, sy * CROSS, sy * (CROSS + 0.15), 6.0, 7.4, 'timber')
    for k in range(13):                             # outer faces: upper windows every 5 m
        y = -30.0 + 5.0 * k
        for sx in (-1, 1):
            gb(s, sx * (HX - 0.1), sx * (HX + 0.12), y - 0.5, y + 0.5, 5.2, 6.7, 'timber')
    for k in range(7):                              # rear face
        x = -15.0 + 5.0 * k
        gb(s, x - 0.5, x + 0.5, -HY - 0.12, -HY + 0.1, 5.2, 6.7, 'timber')
    for k in range(9):                              # front: pilasters, shops, upper windows
        gb(s, -20.0 + 5.0 * k - 0.35, -20.0 + 5.0 * k + 0.35, HY - 0.05, HY + 0.4, 0.0, FLOOR - 0.15, 'travertine')
    for x in (-17.5, -12.5, -7.5, 7.5, 12.5, 17.5):
        gb(s, x - 1.8, x + 1.8, HY - 0.05, HY + 0.15, 0.0, 3.4, 'timber')
    for x in (-17.5, -12.5, -7.5, 7.5, 12.5, 17.5):
        gb(s, x - 0.5, x + 0.5, HY - 0.1, HY + 0.12, 5.2, 6.7, 'timber')


def build_L0():
    s = Sink()
    ranges(s)
    courts(s)
    openings(s)
    return s


def build_L1():
    s = Sink()
    gb(s, -HX, HX, -HY, HY, -1.5, 0.05, 'brick')
    for sx in (-1, 1):
        gb(s, sx * SIDE, sx * HX, -HY, HY, 0.0, H, 'brick')
        gb(s, sx * (SIDE - 0.2), sx * (HX + 0.3), -HY - 0.3, HY + 0.3, H, H + 0.9, 'tile')
    for sy in (-1, 1):
        gb(s, -SIDE, SIDE, sy * END, sy * HY, 0.0, H, 'brick')
        gb(s, -SIDE, SIDE, sy * CROSS, sy * END, -0.1, 0.1, 'sand')
    gb(s, -SIDE, SIDE, -CROSS, CROSS, 0.0, H + 1.0, 'brick')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
