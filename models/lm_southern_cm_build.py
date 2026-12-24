"""Four monuments of the southern Campus Martius: lm-0115 Porticus Minucia Frumentaria,
lm-0116 Porticus Minucia Vetus, lm-0117 Diribitorium, lm-0118 Templum Bellonae with the Columna Bellica.

    blender --background --factory-startup --python models/lm_southern_cm_build.py [-- <model name> ...]

Frame as in the other builds: +Y front, +X right of the front, Z up, ground Z = 0, 1 unit = 1 m, origin the middle of the footprint.
All sizes are estimates (grade D) unless the spec says otherwise.
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_common as C
import lm_forum_common as F
from lm_common import Sink, column, wall


def colonnade_ring(s, hx, hy, depth, h, d, pitch, wall_h, wall_t, roof=True, gate=None, back=None):
    """A court of half sizes hx, hy (outer wall faces) with a single colonnade `depth` deep inside the wall on all four sides.
    `gate`, `back`: openings (x0, x1, height, arched) in the front and the rear wall."""
    ci_x, ci_y = hx - wall_t - depth, hy - wall_t - depth      # the court side of the column line
    # outer wall (closed boxes) and the paved floor under the portico
    for ways, ya, yb in ((back, -hy, -hy + wall_t), (gate, hy - wall_t, hy)):
        if ways:
            wall(s, -hx, hx, 0.0, wall_h, ways, ya, yb, 'tufa')
            for x0, x1, zt, _ in ways:                          # a frame of travertine round each opening
                y = yb if ya > 0 else ya
                for a, b in ((x0 - 0.7, x0), (x1, x1 + 0.7)):
                    s.box(a, b, y - 0.16, y + 0.16, 0.0, zt + 0.02, 'travertine')
                s.box(x0 - 0.9, x1 + 0.9, y - 0.2, y + 0.2, zt, zt + 0.8, 'travertine')
        else:
            s.gbox(-hx, hx, ya, yb, 0.0, wall_h, 'tufa')
    s.gbox(-hx, -hx + wall_t, -hy, hy, 0.0, wall_h, 'tufa')
    s.gbox(hx - wall_t, hx, -hy, hy, 0.0, wall_h, 'tufa')
    z_ent = h + 0.6
    # columns along the four sides on the court line
    nx = max(3, int(round(2 * ci_x / pitch)))
    ny = max(3, int(round(2 * ci_y / pitch)))
    for i in range(nx + 1):
        x = -ci_x + 2 * ci_x * i / nx
        for y, ways in ((-ci_y, back), (ci_y, gate)):
            if any(x0 - 0.8 < x < x1 + 0.8 for x0, x1, _, _ in ways or []) and len(ways) == 1:
                continue                                        # the way in stays clear
            column(s, x, y, 0.0, 0.9, h)
    for j in range(1, ny):
        y = -ci_y + 2 * ci_y * j / ny
        for x in (-ci_x, ci_x):
            column(s, x, y, 0.0, 0.9, h)
    # entablature ring
    s.gbox(-ci_x - 0.6, ci_x + 0.6, -ci_y - 0.6, -ci_y + 0.6, h - 0.05, z_ent + 0.8, 'marble')
    s.gbox(-ci_x - 0.6, ci_x + 0.6, ci_y - 0.6, ci_y + 0.6, h - 0.05, z_ent + 0.8, 'marble')
    s.gbox(-ci_x - 0.6, -ci_x + 0.6, -ci_y, ci_y, h - 0.05, z_ent + 0.8, 'marble')
    s.gbox(ci_x - 0.6, ci_x + 0.6, -ci_y, ci_y, h - 0.05, z_ent + 0.8, 'marble')
    if roof:   # four shed roofs rising to the wall (closed prisms)
        zi, zo = z_ent + 0.7, wall_h - 0.3
        xo, yo = hx - wall_t + 0.2, hy - wall_t + 0.2
        for sy in (-1, 1):
            a, b = sorted((sy * (ci_y - 0.2), sy * yo))
            s.prism([(a, zi if sy > 0 else zo), (b, zo if sy > 0 else zi), (b, zo + 0.5 if sy > 0 else zi + 0.5), (a, (zi + 0.5) if sy > 0 else zo + 0.5)],
                    -xo, xo, ['tile'] * 4, 'tufa', axis='x')
        for sx in (-1, 1):
            a, b = sorted((sx * (ci_x - 0.2), sx * xo))
            s.prism([(a, zi if sx > 0 else zo), (b, zo if sx > 0 else zi), (b, zo + 0.5 if sx > 0 else zi + 0.5), (a, (zi + 0.5) if sx > 0 else zo + 0.5)],
                    -yo, yo, ['tile'] * 4, 'tufa', axis='y')


def court_floor(s, hx, hy):
    F.footing(s, -hx, hx, -hy, hy, 'travertine')


def build_frumentaria(l1=False):
    s = Sink()
    hx, hy = 70.0, 48.0
    court_floor(s, hx, hy)
    if l1:
        s.gbox(-hx, hx, -hy, hy, 0.0, 11.0, 'tufa')
        return s
    colonnade_ring(s, hx, hy, 9.0, 7.5, 1.0, 5.6, 11.0, 1.6, gate=[(-2.2, 2.2, 6.0, False)], back=[(-1.6, 1.6, 4.6, False)])
    # the counters of the corn dole: a row of small stalls with arched doors along the rear (north) inner side (est)
    for i in range(15):
        x = -hx + 14 + i * (2 * hx - 28) / 14
        s.gbox(x - 1.7, x + 1.7, -hy + 11.0, -hy + 14.5, 0.0, 3.2, 'travertine')
    # a central dais with an altar
    s.gbox(-3.0, 3.0, -2.0, 2.0, 0.0, 1.2, 'travertine')
    return s


def build_vetus(l1=False):
    s = Sink()
    hx, hy = 40.0, 36.0
    court_floor(s, hx, hy)
    if l1:
        s.gbox(-hx, hx, -hy, hy, 0.0, 9.5, 'tufa')
        return s
    colonnade_ring(s, hx, hy, 7.0, 6.5, 0.85, 4.8, 9.5, 1.4, gate=[(-2.0, 2.0, 5.4, False)])
    # a small tetrastyle shrine in the middle of the garden, facing front (est)
    s.gbox(-5.0, 5.0, -7.0, 7.0, 0.0, 1.6, 'travertine')
    s.gbox(-3.0, 3.0, -6.0, 2.0, 1.5, 6.5, 'stucco_white')
    for x in (-4.0, -1.4, 1.4, 4.0):
        column(s, x, 5.5, 1.5, 0.7, 5.0)
    s.prism([(-5.2, 6.6), (5.2, 6.6), (0.0, 8.6)], -6.5, 6.5, ['tile'] * 3, 'travertine', axis='y')
    return s


def build_diribitorium(l1=False):
    """Against the south end of the Saepta: no colonnade, tall windows on the long sides, doors towards the voters."""
    s = Sink()
    hx, hy = 60.0, 16.8
    F.footing(s, -hx, hx, -hy - 0.8, hy + 0.8, 'travertine')
    wh = 21.0
    if l1:
        s.gbox(-hx, hx, -hy, hy, 0.0, wh, 'tufa')
        s.prism([(-hy - 0.8, wh), (hy + 0.8, wh), (0.0, wh + 8.5)], -hx - 0.8, hx + 0.8, ['tile'] * 3, 'tufa', axis='x')
        return s
    n = 13
    xs = [-hx + 6 + i * (2 * hx - 12) / (n - 1) for i in range(n)]
    doors = (1, 3, 5, 7, 9, 11)
    low = [(x - 1.5, x + 1.5, 5.0, True) for i, x in enumerate(xs) if i in doors]
    for y0, y1, k in ((hy - 1.8, hy, 1), (-hy, -hy + 1.8, -1)):
        wall(s, -hx, hx, 0.0, 8.0, low if k > 0 else low[1::3], y0, y1, 'tufa', axis='x')
        wall(s, -hx, hx, 8.0, wh, [(x - 1.6, x + 1.6, 16.0, True) for x in xs], y0, y1, 'tufa', axis='x')
        a, b = sorted((k * hy, k * (hy + 0.45)))
        for za, zb in ((7.6, 8.05), (18.6, 18.95), (wh - 0.75, wh - 0.02)):
            s.box(-hx - 0.45, hx + 0.45, a - (0.1 if k > 0 else 0), b + (0 if k > 0 else 0.1), za, zb, 'marble')
        for i in range(n + 1):                                    # flat pillars between the windows
            x = -hx + 1.2 + i * (2 * hx - 2.4) / n
            s.box(x - 0.55, x + 0.55, a - (0.1 if k > 0 else 0) , b - 0.15 if k > 0 else b + 0.1, -0.1 if k > 0 else -0.1, wh - 0.7, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * (hx - 1.8), sx * hx))
        wall(s, -hy + 1.75, hy - 1.75, 0.0, wh, [(-1.8, 1.8, 6.0, True)], a, b, 'tufa', axis='y')
        a, b = sorted((sx * (hx - 0.1), sx * (hx + 0.45)))
        for za, zb in ((7.6, 8.05), (wh - 0.75, wh - 0.02)):
            s.box(a, b, -hy - 0.45, hy + 0.45, za, zb, 'marble')
    s.gbox(-hx + 1.8, hx - 1.8, -hy + 1.8, hy - 1.8, 0.0, 0.3, 'travertine')
    for k in range(9):                                            # the tables where the votes were sorted
        x = -48.0 + 12.0 * k
        s.box(x - 3.0, x + 3.0, -0.7, 0.7, 1.05, 1.2, 'timber')
        for d in (-2.6, 2.6):
            s.box(x + d - 0.2, x + d + 0.2, -0.5, 0.5, 0.2, 1.1, 'timber')
    # the great timber roof, one span of 100 Roman feet (29.6 m) between the walls, on beams of larch
    s.prism([(-hy - 0.8, wh), (hy + 0.8, wh), (0.0, wh + 8.5)], -hx - 0.8, hx + 0.8, ['timber', 'tile', 'tile'], 'tufa', axis='x')
    for i in range(12):
        x = -55.0 + 10.0 * i
        s.box(x - 0.3, x + 0.3, -hy + 1.7, hy - 1.7, wh - 1.1, wh - 0.2, 'timber')
    return s


BELLONA = dict(px=7.0, yf=13.0, yb=-13.0, ptop=2.8, nf=6, ns=2, cx=5.2, y_cf=10.5, y_cb=-10.5, d=0.8, h=7.5, cella=(4.6, -10.0, 9.0),
               stair=3.6, steps=10, rise=2.4, y_rear=-10.6, ent=(0.8, 0.7, 0.8), door=(2.2, 5.0), tread=0.34, rear=True)
YC = 5.25   # origin shift: the temple runs from -13.5 to the column and forecourt at +24


def build_bellona(l1=False):
    s = Sink(off=(0.0, YC))
    a = BELLONA
    F.footing(s, -9.0, 9.0, 13.5, 24.0, 'tufa')
    if l1:
        F.temple_l1(s, a['px'], a['yf'], a['yb'], a['ptop'], a['cx'], a['y_cf'], a['y_cb'], a['h'], a['rise'], stair=a['stair'], ent=2.2, y_rear=a['y_rear'])
    else:
        F.temple(s, a['px'], a['yf'], a['yb'], a['ptop'], a['nf'], a['ns'], a['cx'], a['y_cf'], a['y_cb'], a['d'], a['h'], a['cella'], stair=a['stair'],
                 steps=a['steps'], tread=a['tread'], rise=a['rise'], ent=a['ent'], door=a['door'], base_mat='tufa', y_rear=a['y_rear'], rear=True)
    # the Columna Bellica, a plain column on a block before the temple, where the spear was thrown (est)
    s.gbox(-1.3, 1.3, 19.0, 21.6, 0.0, 1.0, 'travertine')
    column(s, 0.0, 20.3, 1.0, 1.1, 7.0)
    return s


MODELS = {
    'lm-0115_porticus_minuciae_frumentariae': (build_frumentaria, 30000),
    'lm-0116_porticus_minuciae_veteris': (build_vetus, 10000),
    'lm-0117_diribitorium': (build_diribitorium, 30000),
    'lm-0118_templum_bellonae': (build_bellona, 10000),
}

if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(MODELS)
    for name in want:
        fn, budget = MODELS[name]
        C.run(name, {name + '_L0': fn(False), name + '_L1': fn(True)}, HERE, budget={name + '_L0': budget, name + '_L1': budget // 10})
