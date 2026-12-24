"""Helpers for the Campus Martius bath and porticus builds (lm-0073 Baths of Agrippa, lm-0074 Saepta Iulia, lm-0075 Baths
of Nero, lm-0078 Porticus Octaviae): a peristyle court, a barrel-vaulted block, a domed rotunda and a stepped pool.

Not a build script. Frame as in the other monument builds: +Y front, +X to the right of the front, Z up, ground Z = 0,
1 unit = 1 m. Built on lm_common.Sink, lm_forum_common (portico) and lm_campus_common (Xf, revolve).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_common as C
import lm_forum_common as F
import lm_campus_common as K
from lm_common import Sink, column, wall

FLOOR = F.FLOOR


def along_x(s, cx, cy):
    """A frame in which local +x runs along world +Y and local y along world -X: lets F.portico lay a portico along X."""
    return K.Xf(s, p=(cx, cy), ex=(0.0, 1.0), ey=(-1.0, 0.0))


def peristyle(s, cx, cy, hx, hy, depth, d=0.7, h=6.0, pitch=4.0, wall_h=None, shaft='marble', wall_t=1.4, ends=(1, 1), double=False, floor_in=0.0, gate=0.0):
    """Four porticoes round an open court centred on (cx, cy): the court is 2 hx by 2 hy, the porticoes `depth` deep outside
    it with one row of columns at 1 m from the court line. Floors are the footprint (0.3 m). ends = (north, south) switches.
    `floor_in` as in F.portico. `gate`: half width of a gap in the wall and the roof of the front (+Y) portico, for a gate house,
    with the columns in front of it left out."""
    wh = wall_h or (h + 3.5)
    rows = lambda a: (a + 1.0, a + depth - 4.0) if double else (a + 1.0,)
    for sx in (-1, 1):
        sub = K.Xf(s, p=(cx, cy))
        F.portico(sub, hx, hx + depth, -hy - depth, hy + depth, sx, rows(hx), pitch, d, h, wh, wall_t=wall_t, shaft=shaft, floor_in=floor_in)
    for sy, on in zip((1, -1), ends):
        if on:
            sub = along_x(s, cx, cy)
            if gate and sy > 0:
                F.portico(sub, hy, hy + depth, -hx, hx, sy, rows(hy), pitch, d, h, wh, wall_t=wall_t, shaft=shaft, floor_in=floor_in, gate=gate)
                continue
            F.portico(sub, hy, hy + depth, -hx, hx, sy, rows(hy), pitch, d, h, wh, wall_t=wall_t, shaft=shaft, floor_in=floor_in)


def barrel(s, x0, x1, y0, y1, z0, zs, rise, mat_wall='brick', mat_roof='tile', n=6, axis='y'):
    """A hall: walls of brick from z0 to the springing zs and a barrel vault of rise `rise` over them, running along `axis`
    ('y': the vault runs along Y, the span is x0..x1; 'x': the reverse). One closed wall box and one closed vault prism."""
    if axis == 'y':
        s.gbox(x0, x1, y0, y1, z0, zs, mat_wall)
        a0, a1, c0, c1 = y0, y1, x0, x1
    else:
        s.gbox(x0, x1, y0, y1, z0, zs, mat_wall)
        a0, a1, c0, c1 = x0, x1, y0, y1
    xc, hw = (c0 + c1) / 2, (c1 - c0) / 2 + 0.2
    sec = [(xc - hw * math.cos(math.pi * i / n), zs - 0.05 + rise * math.sin(math.pi * i / n)) for i in range(n + 1)]
    s.prism(sec, a0 - 0.2, a1 + 0.2, mat_roof, mat_wall, axis=axis)


def rotunda(s, cx, cy, r, zd, rise, mat='brick', roof='tile', sides=24, rings=6):
    """A drum of radius r to height zd under a segmented dome of the given rise (six rings), solid."""
    prof = [(0.0, -1.0), (r, -1.0), (r, zd)]
    for k in range(1, rings + 1):
        ph = (math.pi / 2) * k / rings
        prof.append((r * math.cos(ph) if k < rings else 0.0, zd + rise * math.sin(ph)))
    K.revolve(s, prof, [mat, mat, mat] + [roof] * rings, sides=sides, cx=cx, cy=cy)
    K.revolve(s, [(r + 0.2, zd - 1.4), (r + 0.5, zd - 1.4), (r + 0.5, zd - 0.4), (r + 0.2, zd - 0.4)], 'travertine', sides=sides, cx=cx, cy=cy)


def pool(s, x0, x1, y0, y1, depth=1.6, mat='travertine'):
    """A rectangular basin on a slab floor: a kerb ring 0.6 m wide, 0.35 high, water a little above the floor."""
    k = 0.6
    s.gbox(x0 - k, x1 + k, y0 - k, y0, -1.0, 0.35, mat)
    s.gbox(x0 - k, x1 + k, y1, y1 + k, -1.0, 0.35, mat)
    s.gbox(x0 - k, x0, y0, y1, -1.0, 0.35, mat)
    s.gbox(x1, x1 + k, y0, y1, -1.0, 0.35, mat)
    s.gbox(x0, x1, y0, y1, -depth, 0.12, 'water', top='water')


C.kit_common.PALETTE.setdefault('water', 0x5f7f86)
