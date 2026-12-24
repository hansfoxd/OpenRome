"""The plan's frames, matching src/geo/frames.js, and the terrain grid."""
import math
import numpy as np

# Anchor: Umbilicus Urbis Romae. Must equal data/city/config.js.
ANCHOR = (41.8927278, 12.4845667)
# The marble plan's 4,344 by 3,120 m rectangle centred on the anchor, widened by
# whole 71 m chunks to take in the republican wall (Porta Collina in the north,
# the Lesser Aventine in the south) and the aqueduct trunks at the Porta
# Praenestina in the east. Written to data/city/config.js by build.py.
BOUNDS = dict(minX=-2172, maxX=-2172 + 68 * 71, minZ=-1560 - 4 * 71, maxZ=-1560 - 4 * 71 + 53 * 71)
CELL = 10  # metres per terrain cell

_A = 6378137.0
_E2 = 0.00669437999014
_RAD = math.pi / 180


def _metres_per_degree(lat):
    s = math.sin(lat * _RAD)
    w = math.sqrt(1 - _E2 * s * s)
    return (_A * (1 - _E2)) / (w ** 3) * _RAD, _A / w * math.cos(lat * _RAD) * _RAD


MN, ME = _metres_per_degree(ANCHOR[0])


def g2w(lat, lon):
    """Latitude, longitude to world x (east), z (south)."""
    return (np.asarray(lon) - ANCHOR[1]) * ME, -(np.asarray(lat) - ANCHOR[0]) * MN


def w2g(x, z):
    return ANCHOR[0] - np.asarray(z) / MN, ANCHOR[1] + np.asarray(x) / ME


COLS = math.ceil((BOUNDS['maxX'] - BOUNDS['minX']) / CELL) + 1
ROWS = math.ceil((BOUNDS['maxZ'] - BOUNDS['minZ']) / CELL) + 1
XS = BOUNDS['minX'] + np.arange(COLS) * CELL
ZS = BOUNDS['minZ'] + np.arange(ROWS) * CELL


def cell(x, z):
    """Nearest grid column and row of a world position."""
    i = int(round((x - BOUNDS['minX']) / CELL))
    j = int(round((z - BOUNDS['minZ']) / CELL))
    return min(max(i, 0), COLS - 1), min(max(j, 0), ROWS - 1)
