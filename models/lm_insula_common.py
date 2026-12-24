"""Parts of apartment houses and warehouses with a plan of their own: rows of windows, rows of open shops or store rooms.

Not a build script. Frame as in the other monument builds: a wall looks along +Y of the sink it is given (use lm_campus_common.Xf to
turn it), Z up, 1 unit = 1 m.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_cella as cella
from lm_common import wall


def windows(f, x0, x1, n, z, w, h, y=0.0, pane='basalt_dark', sill='travertine', shutter=None, lintel=None):
    """`n` windows between x0 and x1 with their sill at z, on the wall plane y. Every third pair of shutters stands closed."""
    bay = (x1 - x0) / n
    for i in range(n):
        x = x0 + bay * (i + 0.5)
        f.box(x - w / 2, x + w / 2, y - 0.05, y + 0.05, z, z + h, shutter if shutter and i % 3 == 2 else pane, faces='xXYZ')
        if sill:
            f.box(x - w / 2 - 0.12, x + w / 2 + 0.12, y - 0.05, y + 0.16, z - 0.14, z + 0.01, sill, faces='xXYZz')
        if lintel:
            f.box(x - w / 2 - 0.2, x + w / 2 + 0.2, y - 0.05, y + 0.1, z + h - 0.01, z + h + 0.28, lintel, faces='xXYZz')
        if shutter and i % 3 != 2:
            for e in (-1, 1):
                a, b = sorted((x + e * (w / 2 + 0.03), x + e * (w / 2 + 0.03 + w * 0.45)))
                f.box(a, b, y - 0.03, y + 0.09, z, z + h, shutter, faces='xXYZz')


def rooms(f, x0, x1, n, depth, h, top, opening, high, mat, inner=None, floor=None, back=0.6, thick=0.7, arched=False, base=-1.0, room=True, party=0.5, lift=0.04):
    """A row of `n` rooms open to +Y: front wall from y = 0 inwards, back wall, party walls, floor and ceiling at `h`; the walls end at `top`.
    `opening` wide, `high` to the lintel (or the spring of the arch). Returns the middles of the rooms."""
    inner, bay = inner or mat, (x1 - x0) / n
    mid = [x0 + bay * (i + 0.5) for i in range(n)]
    wall(f, x0, x1, base, top, [(m - opening / 2, m + opening / 2, high, arched) for m in mid], -thick, 0.0, mat)
    f.box(x0, x1, -depth, -depth + back, base, top - 0.02, mat, mats={'Y': inner})
    for i in range(n + 1):
        t = back if i in (0, n) else party
        a = x0 if i == 0 else x1 - t if i == n else x0 + bay * i - t / 2
        f.box(a, a + t, -depth + 0.02, -0.02, base, top - 0.04, mat, mats={'x': mat if i == 0 else inner, 'X': mat if i == n else inner})
    f.box(x0 + 0.05, x1 - 0.05, -depth + 0.05, -0.03, base + 0.05, lift, floor or mat, faces='Z')
    f.box(x0 + 0.05, x1 - 0.05, -depth + 0.05, -0.05, h, h + 0.05, inner, faces='z')
    if room:
        for i, m in enumerate(mid):
            cella.box(f, m - bay / 2 + 0.2, m + bay / 2 - 0.2, -depth + back - 0.02, -thick + 0.02, 0.0, h, cella.ROOM)
    return mid


def tiled(f, x0, x1, y0, y1, z, rise, over, tile='tile', gable='brick', under='travertine', axis='x'):
    """A saddle roof over the rectangle, ridge along `axis`, its eaves `over` beyond the walls."""
    a0, a1, b0, b1 = (x0, x1, y0, y1) if axis == 'x' else (y0, y1, x0, x1)
    f.prism([(b0 - over, z), (b1 + over, z), ((b0 + b1) / 2, z + rise)], a0 - over * 0.5, a1 + over * 0.5, [under, tile, tile], gable, axis=axis)
