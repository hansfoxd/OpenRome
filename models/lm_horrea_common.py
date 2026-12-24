"""A warehouse yard: store rooms on four sides of a court, a covered walk before them, one gate. Used by lm-0149 and lm-0150.

Not a build script. Frame as in the other monument builds: +Y front, Z up, ground Z = 0, 1 unit = 1 m.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_court_common as Y
import lm_campus_common as K
import lm_insula_common as I
import lm_cella as cella
from lm_common import wall

BRICK, NET, STONE, TILE, WOOD, DARK = 'brick', 'reticulatum', 'travertine', 'tile', 'wood_weathered', 'basalt_dark'
H, TOP, RIDGE = 5.0, 8.4, 10.4                              # ceiling of the store rooms, eaves on the court, top of the outer wall
TOP0, RIDGE0 = TOP, RIDGE


def goods(f, m, kind, deep):
    """What lies in an open store: jars, sacks or beams, against the walls."""
    if kind % 3 == 0:
        for i in range(5):
            for k in range(2):
                cella.drum(f, m - 2.2 + 0.55 * i, -deep + 1.1 + 0.6 * k, 0.12, 0.2, 0.04, 0.95, TILE, n=6)
    elif kind % 3 == 1:
        for i, (x, z, w) in enumerate(((m - 1.5, 0.04, 2.0), (m - 1.4, 0.55, 1.6), (m - 1.2, 1.05, 0.9))):
            f.box(x - w / 2 - 0.3, x + w / 2 + 0.3, -deep + 1.0, -deep + 2.4 - 0.2 * i, z, z + 0.55, STONE)
    else:
        for i in range(3):
            f.box(m + 1.2 - 0.5 * i, m + 1.6 - 0.5 * i, -deep + 0.9, -2.2, 0.04 + 0.32 * i, 0.38 + 0.32 * i, WOOD)


def wing(f, x0, x1, n, deep, opened=(), w=2.6, high=3.1):
    """`n` stores in a row that look along +Y of f; those in `opened` stand open, the others have their doors shut."""
    bay = (x1 - x0) / n
    i = 0
    while i < n:
        a = x0 + bay * i
        if i in opened:
            m, = I.rooms(f, a, a + bay, 1, deep, H, TOP, w, high, BRICK, NET, STONE, back=0.7)
            goods(f, m, i, deep)
            i += 1
        else:
            j = i
            while j < n and j not in opened:
                m = x0 + bay * (j + 0.5)
                f.box(m - w / 2, m + w / 2, -0.05, 0.05, 0.0, high, WOOD, faces='xXYZ')
                f.box(m - 0.03, m + 0.03, -0.05, 0.09, 0.0, high, DARK, faces='xXYZ')
                f.box(m - w / 2, m + w / 2, -0.05, 0.1, 1.45, 1.6, DARK, faces='xXYZz')
                j += 1
            f.box(a, x0 + bay * j, -deep, 0.0, -1.0, TOP, BRICK)
            i = j
    for k in range(n):
        m = x0 + bay * (k + 0.5)
        f.box(m - w / 2 - 0.2, m + w / 2 + 0.2, -0.05, 0.08, high, high + 0.35, STONE, faces='xXYZz')
        f.box(m - 0.6, m + 0.6, -0.05, 0.05, 6.3, 7.1, DARK, faces='xXYZ')
        f.box(m - 0.75, m + 0.75, -0.05, 0.12, 6.12, 6.31, STONE, faces='xXYZz')


def yard(s, cx, cy, hx, hy, deep, walk, long_n, back_n, opened, gate=4.6, front_n=2, pitch=4.0, low=-1.0, piers=False, far=False, up=0.0, face=None, pane=None):
    """One yard with its middle at (cx, cy) and half sizes hx, hy over the walls, the gate in the middle of the +Y side.
    `opened`: the stores that stand open on the west, east and south sides. `up`: height of a floor of dwellings on top, its walls
    of the key `face` with windows of the key `pane`."""
    TOP, RIDGE = TOP0 + up, RIDGE0 + up
    ix, iy = hx - deep, hy - deep
    if far:
        for e in (-1, 1):
            s.box(*sorted((cx + e * ix, cx + e * hx)), cy - hy + 0.01, cy + hy - 0.01, low, TOP, BRICK)
        for e in (-1, 1):
            s.box(cx - ix - 0.04, cx + ix + 0.04, *sorted((cy + e * iy, cy + e * hy)), low + 0.02, TOP - 0.02, BRICK)
        Y.shed(s, (ix - 0.4, iy - 0.4, TOP), (hx, hy, RIDGE), 0.3, TILE, BRICK, STONE, cx, cy)
        Y.frame(s, hx + 0.1, hy + 0.1, 0.6, TOP - 0.5, RIDGE + 0.2, BRICK, cx, cy)
        Y.shed(s, (ix - walk - 0.5, iy - walk - 0.5, 4.5), (ix + 0.02, iy + 0.02, 5.8), 0.25, TILE, BRICK, STONE, cx, cy)
        s.box(cx - gate / 2, cx + gate / 2, cy + hy - 0.05, cy + hy + 0.15, 0.0, 4.6, DARK, faces='xXYZ')
        return
    for e, op in ((-1, opened[0]), (1, opened[1])):
        wing(K.Xf(s, p=(cx + e * ix, cy), ex=(0, 1), ey=(-e, 0)), -iy, iy, long_n, deep, op)
        for g in (-1, 1):                                   # corners
            s.box(*sorted((cx + e * (ix - 0.04), cx + e * hx)), *sorted((cy + g * (iy - 0.04), cy + g * hy)), low - 0.02, TOP0 - 0.02, BRICK)
    wing(K.Xf(s, p=(cx, cy - iy)), -ix, ix, back_n, deep, opened[2])
    f = K.Xf(s, p=(cx, cy + iy), ey=(0, -1))
    a = gate / 2 + 0.9
    for x0, x1 in ((-ix, -a), (a, ix)):
        wing(f, x0, x1, front_n, deep, ())
    for y0, y1 in ((cy + hy - 0.9, cy + hy), (cy + iy, cy + iy + 0.9)):                       # the gate
        wall(s, cx - a - 0.02, cx + a + 0.02, low, TOP0, [(cx - gate / 2, cx + gate / 2, 3.2, True)], y0, y1, BRICK)
    for e in (-1, 1):
        s.box(*sorted((cx + e * gate / 2, cx + e * (a + 0.02))), cy + iy + 0.5, cy + hy - 0.5, low, TOP0 - 0.05, BRICK)
        s.box(*sorted((cx + e * (gate / 2 + 0.1), cx + e * (gate / 2 + 0.8))), cy + hy - 0.05, cy + hy + 0.2, low, 6.2, STONE)
    s.box(cx - gate / 2 - 0.05, cx + gate / 2 + 0.05, cy + iy + 0.5, cy + hy - 0.5, 5.9, 6.2, BRICK)
    s.box(cx - gate / 2 - 1.0, cx + gate / 2 + 1.0, cy + hy - 0.05, cy + hy + 0.35, 6.15, 6.75, STONE)
    s.prism([(cx - gate / 2 - 1.2, 6.7), (cx + gate / 2 + 1.2, 6.7), (cx, 8.0)], cy + hy - 0.05, cy + hy + 0.45, [STONE, STONE, STONE], BRICK, axis='y')
    if up:
        Y.frame(s, hx - 0.02, hy - 0.02, deep - 0.02, TOP0 - 0.04, TOP + 0.02, face or BRICK, cx, cy)
        for (nx, ny), L, D in (((0, 1), hx, hy), ((0, -1), hx, hy), ((1, 0), hy, hx), ((-1, 0), hy, hx)):
            g = K.Xf(s, p=(cx + nx * (D - 0.02), cy + ny * (D - 0.02)), ex=(ny, -nx), ey=(nx, ny))
            I.windows(g, -L + 0.8, L - 0.8, round(2 * L / 3.4), TOP0 + 1.0, 1.1, 1.6, pane=pane or DARK, shutter=WOOD)
            g.box(-L - 0.02, L + 0.02, -0.05, 0.14, TOP0 - 0.1, TOP0 + 0.12, STONE, faces='xXYZz')
            k = L - deep
            g = K.Xf(s, p=(cx - nx * (D - deep), cy - ny * (D - deep)), ex=(ny, -nx), ey=(nx, ny))
            I.windows(g, -k + 0.5, k - 0.5, max(1, round(2 * k / 3.2)), TOP0 + 1.0, 1.1, 1.6, pane=pane or DARK, shutter=WOOD)
    # roofs, the outer wall over them, high slits outside
    Y.shed(s, (ix - 0.5, iy - 0.5, TOP), (hx - 0.3, hy - 0.3, RIDGE), 0.3, TILE, WOOD, STONE, cx, cy)
    Y.frame(s, hx + 0.04, hy + 0.04, 0.5, TOP - 0.5, RIDGE + 0.25, BRICK, cx, cy)
    Y.frame(s, hx + 0.16, hy + 0.16, 0.74, RIDGE + 0.23, RIDGE + 0.5, STONE, cx, cy)
    # the walk: columns, or piers with arches between them
    kx, ky = ix - walk, iy - walk
    if piers:
        for i, (h, k) in enumerate(((ky, kx), (kx, ky), (ky, kx), (kx, ky))):
            n = max(1, round(2 * h / pitch))
            b = 2 * h / n
            o = Y.SIDES[i]
            g = K.Xf(s, p=(cx + o[0] * k, cy + o[1] * k), ex=(-o[1], o[0]), ey=(o[0], o[1]))
            wall(g, -h - 0.35, h + 0.35, low, 4.55, [(-h + b * j + 0.38, -h + b * (j + 1) - 0.38, 2.3, True) for j in range(n)], -0.35, 0.35, BRICK)
    else:
        for x, y, i in Y.along(kx, ky, pitch, cx, cy):
            if y > cy + ky - 0.1 and abs(x - cx) < 1.5:     # the way in from the gate
                continue
            Y.small_column(s, x, y, 0.0, 0.62, 4.0, STONE, STONE, n=6)
        Y.frame(s, kx + 0.32, ky + 0.32, 0.64, 3.97, 4.45, STONE, cx, cy)
    Y.shed(s, (kx - 0.6, ky - 0.6, 4.7), (ix + 0.02, iy + 0.02, 5.8), 0.22, TILE, WOOD, WOOD, cx, cy)
    s.box(cx - ix, cx + ix, cy - iy, cy + iy, low, 0.0, STONE, faces='Z')
    s.box(cx - gate / 2, cx + gate / 2, cy + iy, cy + hy + 0.6, low, 0.0, STONE)


def altar(s, x, y, w=1.0, h=1.45):
    """A small altar that looks along +Y, its face plane at y + 0.4 between 0.35 and h."""
    s.box(x - w / 2 - 0.12, x + w / 2 + 0.12, y - 0.52, y + 0.52, -0.05, 0.3, STONE)
    s.box(x - w / 2, x + w / 2, y - 0.4, y + 0.4, 0.28, h, STONE)
    s.box(x - w / 2 - 0.1, x + w / 2 + 0.1, y - 0.5, y + 0.5, h - 0.02, h + 0.2, STONE)


def pile(s, x, y, n=5, m=3):
    """Oil jars stacked in the open."""
    for i in range(n):
        for j in range(m):
            cella.drum(s, x + 0.6 * i, y + 0.6 * j, 0.14, 0.24, 0.0, 0.85, TILE, n=6)


def cart(s, x, y, deg=0.0):
    """A cart with sacks, its pole on the ground."""
    from lm_common import Turned
    t = Turned(s, x, y, deg)
    cella.box(t, -0.8, 0.8, -1.4, 1.4, 0.75, 0.9, WOOD)
    cella.box(t, -0.65, 0.65, -1.2, 0.9, 0.88, 1.5, STONE)
    for e in (-1, 1):
        cella.box(t, *sorted((e * 0.85, e * 0.97)), -0.55, 0.55, 0.0, 1.1, WOOD)
    cella.box(t, -0.07, 0.07, 1.4, 3.6, 0.45, 0.58, WOOD)
