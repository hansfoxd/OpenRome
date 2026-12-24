"""A temple with columns all round, on a base with a stair in front or on steps on all sides. Used by lm-0212 and lm-0213.

Not a build script. Frame as in the other monument builds: +Y front, Z up, ground Z = 0, 1 unit = 1 m.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lm_cella as cella
import lm_court_common as Q
import lm_precinct_common as W
import lm_shrine_common as H


def places(cx, y0, y1, nf, ns):
    """The columns of a ring: `nf` across the front, `ns` along each side, corners counted once."""
    out = [(-cx + 2 * cx * i / (nf - 1), y) for y in (y1, y0) for i in range(nf)]
    return out + [(e * cx, y0 + (y1 - y0) * j / (ns - 1)) for e in (-1, 1) for j in range(1, ns - 1)]


def steps_round(s, hx, y0, y1, n, rise, tread, mat, low=1.2):
    """`n` steps on all four sides up to a floor of half width hx from y0 to y1. Returns its height."""
    for k in range(n):
        o = tread * (n - 1 - k)
        s.box(-hx - o, hx + o, y0 - o, y1 + o, -low if k == 0 else rise * k - 0.25, rise * (k + 1), mat)
    return rise * n


def base(s, px, y0, y1, top, stair, stone, trim, low=1.2):
    """A moulded base with a stair of half width `stair` down its front."""
    s.box(-px, px, y0, y1, -low, top, stone)
    m = min(0.42, top * 0.28)
    s.box(-px - 0.24, px + 0.24, y0 - 0.24, y1 + 0.24, -0.4, m, trim)
    s.box(-px - 0.18, px + 0.18, y0 - 0.18, y1 + 0.18, top - m * 0.7, top - 0.015, trim)
    l = Q.flight(s, 0, y1 + 0.16, 0, stair, 0.0, top, trim)
    for e in (-1, 1):
        a, b = sorted((e * (stair + 0.03), e * (stair + 0.8)))
        s.box(a, b, y1 - 0.1, y1 + l * 0.8, -0.6, top - 0.03, stone)
    return y1 + 0.16 + l


def body(s, cx, y0, y1, nf, ns, top, d, h, ent, rise, shaft, trim, tile, ceiling, gilt=None, sides=8):
    """Columns, beam, frieze, cornice and roof. Returns what lm_precinct_common.roof returns."""
    for x, y in places(cx, y0, y1, nf, ns):
        H._column(s, x, y, top - 0.01, d, h, shaft, trim, sides)
    return W.roof(s, cx, y0, y1, top + h, d, ent, rise, trim, tile, ceiling, gilt=gilt)


def far(s, cx, y0, y1, nf, top, d, h, ent, rise, wall, shaft, trim, tile, room):
    """The far model: a room, the front columns, a beam and the roof."""
    hw, a, b = room
    s.box(-hw, hw, a, b, top - 0.1, top + h, wall)
    for i in range(nf):
        x = -cx + 2 * cx * i / (nf - 1)
        s.box(x - d * 0.42, x + d * 0.42, y1 - d * 0.42, y1 + d * 0.42, top - 0.1, top + h + 0.05, shaft)
    s.box(-cx - d * 0.6, cx + d * 0.6, y0 - d * 0.6, y1 + d * 0.6, top + h, top + h + ent, trim)
    H._gable(s, cx + d * 0.55 + 0.75, y0 - d * 0.55 - 0.75, y1 + d * 0.55 + 0.75, top + h + ent - 0.03, rise, tile, trim)
