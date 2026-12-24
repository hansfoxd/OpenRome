"""Bridges of the Tiber standing in AD 211 (lm-0064 to lm-0070): one parametric build for the arched stone bridges and one
for the timber Pons Sublicius. Rows are in models/bridge_table.py, the layout maths in models/bridge_layout.py,
specs in the design and the specs after it.

    blender --background --factory-startup --python models/lm_bridges_build.py [-- lm-0067_pons_fabricius ...]

Builds `<name>_L0` and `<name>_L1` per bridge in collection `export`, saves `<name>.blend` and exports `<name>.glb`.
Frame: +Y along the bridge (end towards `headingDeg`), +X across it, Z up; origin at the middle on the river bed (water at
Z = 3.0). The model has no face within 0.6 m of the origin facing up, so it has no footprint and levels no ground.
"""
import sys, os, math, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_common as C
from lm_common import Sink
import bridge_layout as BL

spec = importlib.util.spec_from_file_location('bridge_table', os.path.join(HERE, 'bridge_table.py'))
TBL = importlib.util.module_from_spec(spec)
spec.loader.exec_module(TBL)

ZB = -1.5      # foundations go this far under the bed
PARAPET = 1.0  # height of the parapet above the road
PARA_T = 0.55  # its thickness


def _top_stations(L, P):
    """y of every kink of the deck line, from yN to yS."""
    g, crown = P['grade'], L['crown']
    ys = [L['yN']]
    a = L['yN'] + (crown - P['endN']) / g
    b = L['yS'] - (crown - P['endS']) / g
    for y in (a, b):
        if L['yN'] + 0.01 < y < L['yS'] - 0.01:
            ys.append(y)
    ys.append(L['yS'])
    return sorted(set(round(y, 3) for y in ys))


def build_arch_L0(P):
    L = BL.layout(P)
    s = Sink()
    W = P['width']
    deck = L['deck']
    pts = []   # (y, z, material of the edge leaving this point)
    pts.append((L['yN'], ZB, 'tufa'))
    for (y0, y1, sp, rise) in L['arches']:
        pts += [(y0, ZB, 'travertine'), (y0, sp, 'travertine')]
        pts += [(y, z, 'travertine') for (y, z) in BL.arch_pts((y0, y1, sp, rise))]
        pts += [(y1, sp, 'travertine'), (y1, ZB, 'tufa')]
    pts.append((L['yS'], ZB, 'tufa'))
    top = _top_stations(L, P)
    for y in reversed(top):
        pts.append((y, deck(y), 'basalt_wear'))
    # the last top point leads back to the first bottom point along the north end face
    pts[-1] = (pts[-1][0], pts[-1][1], 'tufa')
    # the edge from the south bottom corner up to the south end of the deck is the south end face
    k = [i for i, p in enumerate(pts) if p[0] == L['yS'] and p[1] == ZB][0]
    pts[k] = (pts[k][0], pts[k][1], 'tufa')
    sec = [(y, z) for (y, z, m) in pts]
    mats = [m for (y, z, m) in pts]
    s.prism(sec, -W / 2, W / 2, mats, 'travertine', axis='x')

    # parapets, 0.55 thick, a little proud of the side faces
    ys = top
    for side in (-1, 1):
        x0, x1 = (W / 2 - PARA_T, W / 2 + 0.05) if side > 0 else (-W / 2 - 0.05, -W / 2 + PARA_T)
        upper = [(y, deck(y) + PARAPET) for y in ys]
        lower = [(y, deck(y) - 0.15) for y in reversed(ys)]
        s.prism(upper + lower, x0, x1, 'travertine', 'travertine', axis='x')

    # cutwaters on both faces of every pier: a pointed wedge, its top below the parapet
    for (y0, y1) in L['piers']:
        yc, pw = (y0 + y1) / 2, y1 - y0
        z1 = P['spring'] + 2.2
        proj = 0.9 * pw
        for side in (-1, 1):
            x_in, x_out = side * (W / 2 - 0.3), side * (W / 2 + proj)
            s.hull([(x_in, yc - pw / 2, ZB), (x_in, yc + pw / 2, ZB), (x_in, yc - pw / 2, z1), (x_in, yc + pw / 2, z1),
                    (x_out, yc, ZB), (x_out, yc, z1 - 0.9)], 'travertine')
    return s


def build_arch_L1(P):
    L = BL.layout(P)
    s = Sink()
    W = P['width']
    top = _top_stations(L, P)
    sec = [(y, L['deck'](y)) for y in top] + [(y, L['deck'](y) - 2.2) for y in reversed(top)]
    s.prism(sec, -W / 2, W / 2, ['basalt_wear'] * (len(top) - 1) + ['tufa'] + ['travertine'] * (len(top) - 1) + ['tufa'], 'travertine', axis='x')
    for (y0, y1) in L['piers']:
        s.gbox(-W / 2, W / 2, y0, y1, ZB, P['spring'] + 2.2, 'travertine')
    return s


def build_timber_L0(P):
    s = Sink()
    W, Ln, dz = P['width'], P['length'], P['deck']
    h = Ln / 2
    ramp = 8.0
    dk = lambda y: dz if abs(y) <= h - ramp else (P['endN'] if y < 0 else P['endS']) + (dz - (P['endN'] if y < 0 else P['endS'])) * (h - abs(y)) / ramp
    ys = [-h, -h + ramp, h - ramp, h]
    top = [(y, dk(y)) for y in ys]
    low = [(y, dk(y) - 0.6) for y in reversed(ys)]
    s.prism(top + low, -W / 2, W / 2, ['timber', 'timber', 'timber', 'wood_weathered', 'wood_weathered', 'wood_weathered', 'wood_weathered', 'timber'][:len(top + low)], 'wood_weathered', axis='x')
    # trestle bents: round piles driven into the bed, a cap beam across them
    n = int((Ln - 2 * ramp) / P['bent'])
    for k in range(n + 1):
        y = -h + ramp + k * (Ln - 2 * ramp) / n
        for i in range(P['piles']):
            x = -W / 2 + 0.6 + i * (W - 1.2) / (P['piles'] - 1)
            s.cyl(x, y, 0.3, ZB, dz - 0.45, 'wood_weathered', sides=10)
        s.gbox(-W / 2 - 0.2, W / 2 + 0.2, y - 0.4, y + 0.4, dz - 0.95, dz - 0.5, 'timber')
        # rail posts
        for sx in (-1, 1):
            s.gbox(sx * (W / 2 - 0.15) - 0.1, sx * (W / 2 - 0.15) + 0.1, y - 0.1, y + 0.1, dz, dz + 1.1, 'timber')
    for sx in (-1, 1):   # hand rail
        s.gbox(sx * (W / 2 - 0.15) - 0.07, sx * (W / 2 - 0.15) + 0.07, -h + ramp, h - ramp, dz + 0.9, dz + 1.05, 'timber')
    return s


def build_timber_L1(P):
    s = Sink()
    W, Ln, dz = P['width'], P['length'], P['deck']
    s.gbox(-W / 2, W / 2, -Ln / 2, Ln / 2, dz - 0.7, dz, 'timber')
    return s


def main():
    names = [a for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])] or list(TBL.BRIDGES)
    for name in names:
        P = TBL.BRIDGES[name]
        if P['kind'] == 'arch':
            l0, l1 = build_arch_L0(P), build_arch_L1(P)
        else:
            l0, l1 = build_timber_L0(P), build_timber_L1(P)
        C.run(name, {name + '_L0': l0, name + '_L1': l1}, HERE, budget={name + '_L0': 10000, name + '_L1': 1000})


main()
