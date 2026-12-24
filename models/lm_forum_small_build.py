"""Small monuments of the Forum Romanum square, lm-0050 to lm-0058.

    blender --background --factory-startup --python models/lm_forum_small_build.py

One script, one shared set of helpers, nine models: each gets its own .blend and .glb with _L0 and _L1 objects in
collection `export`. Frame as in the other Forum builds: +Y is the front (towards the Forum), +X to the right of the front,
Z up, ground Z = 0, 1 unit = 1 m, origin at the centre of the footprint on the ground.
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_common as C
from lm_common import Sink, column, ring, wall

C.kit_common.PALETTE.update({'bronze_dark': 0x6e5530, 'marble_black': 0x2b2a2c, 'mosaic_dark': 0x5f6b7a, 'foliage_olive': 0x7d8963})


# ---------------------------------------------------------------- shared helpers
def lump(cx, cy, cz, rx, ry, rz, n, seed):
    """Points on a squashed ellipsoid, jittered by a fixed sequence, for a faceted crown."""
    pts = []
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(1 - z * z)
        a = golden * i + seed
        j = 0.85 + 0.3 * ((math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1)
        pts.append((cx + rx * r * math.cos(a) * j, cy + ry * r * math.sin(a) * j, cz + rz * z * j))
    return pts


def statue(s, x, y, z0, h=2.2, mat='bronze', facing=1):
    """A plain standing figure (legs, body, head, one raised arm block), `h` tall, front towards +Y."""
    k = h / 2.2
    s.gbox(x - 0.28 * k, x + 0.28 * k, y - 0.2 * k, y + 0.2 * k, z0, z0 + 0.95 * k, mat)
    s.gbox(x - 0.36 * k, x + 0.36 * k, y - 0.22 * k, y + 0.22 * k, z0 + 0.9 * k, z0 + 1.75 * k, mat)
    s.gbox(x - 0.16 * k, x + 0.16 * k, y - 0.16 * k, y + 0.16 * k, z0 + 1.75 * k, z0 + 2.2 * k, mat)
    s.gbox(x + 0.36 * k, x + 0.52 * k, y - 0.1 * k, y + 0.1 * k, z0 + 1.2 * k, z0 + 2.0 * k, mat)


def frame(s, x0, x1, y0, y1, z0, z1, t, mat, top=None):
    """A rectangular kerb: four boxes of thickness `t` round the rectangle."""
    s.gbox(x0, x1, y0, y0 + t, z0, z1, mat, top=top)
    s.gbox(x0, x1, y1 - t, y1, z0, z1, mat, top=top)
    s.gbox(x0, x0 + t, y0 + t, y1 - t, z0, z1, mat, top=top)
    s.gbox(x1 - t, x1, y0 + t, y1 - t, z0, z1, mat, top=top)


def sunk_slab(s, half, top, steps, mat, well, floor, foot=-1.2):
    """A square slab, `half` to its edge, with a stepped pit in the middle, as one closed shell. `steps` = [(half width
    of the opening, height of the tread or floor inside it)] going down; the slab's top and the first riser are `mat`,
    the treads and lower risers `well`, the bottom `floor`."""
    def sq(h, z):
        return [(-h, -h, z), (h, -h, z), (h, h, z), (-h, h, z)]
    out = [(0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0)]

    def band(a, b, look, m):   # the four quads between two squares: a riser (look = 1 out, -1 in) or a flat ring (look = None)
        for i in range(4):
            j = (i + 1) % 4
            n = (0, 0, 1) if look is None else tuple(look * c for c in out[i])
            s.poly([a[i], a[j], b[j], b[i]], n, m)
    band(sq(half, foot), sq(half, top), 1, mat)
    r, z = half, top
    for k, (h, down) in enumerate(steps):
        band(sq(r, z), sq(h, z), None, mat if k == 0 else well)
        band(sq(h, z), sq(h, down), -1, mat if k == 0 else well)
        r, z = h, down
    s.poly(sq(r, z), (0, 0, 1), floor)
    s.poly(sq(half, foot), (0, 0, -1), mat)


def block(s, hx, hy, hz, mat='marble', z0=0.0):
    """L1 stand-in: one closed block."""
    s.gbox(-hx, hx, -hy, hy, z0, hz, mat)


# ---------------------------------------------------------------- lm-0050 Arcus Augusti
def arcus_augusti(lod=0):
    """Triple arch of Augustus (Parthian arch, 19 BC) across the Via Sacra: 10.6 by 3.6 m, central opening 3.8 m wide,
    side openings 1.4 m, attic carrying a quadriga (coins). Heights est."""
    s = Sink()
    HW, D = 5.3, 1.8
    if lod:
        block(s, HW, D, 8.0)
        block(s, 2.9, D, 10.6, z0=8.0)
        return s
    # Flush floor through all three openings and 0.4 m beyond each face: basalt, 4 cm over the ground so the Via Sacra
    # (ground + 6 cm) runs over it with no step. No raised plinth: it made a step and a pad in every opening.
    s.box(-HW - 0.4, HW + 0.4, -D - 0.4, D + 0.4, -1.0, 0.04, 'basalt_street', faces='xXyYZz')
    wall(s, -HW, HW, 0.0, 7.2, [(-1.9, 1.9, 3.3, True), (-4.1, -2.7, 2.8, True), (2.7, 4.1, 2.8, True)], -D, D, 'marble')
    s.gbox(-HW - 0.3, HW + 0.3, -D - 0.3, D + 0.3, 7.2, 8.1, 'marble')                # entablature
    s.gbox(-2.9, 2.9, -D + 0.2, D - 0.2, 8.1, 10.2, 'marble')                         # central attic (inscription)
    s.gbox(-3.5, 3.5, -D + 0.1, D - 0.1, 10.2, 10.5, 'marble')
    for sx in (-1, 1):                                                                # low side attics
        s.gbox(sx * 3.9 - 1.0, sx * 3.9 + 1.0, -D + 0.3, D - 0.3, 8.1, 9.2, 'marble')
        statue(s, sx * 3.9, 0.0, 9.2, h=2.2, mat='bronze')                              # Parthian figures
    for sx in (-1, 1):                                                                # engaged columns, front and back
        for sy in (-1, 1):
            column(s, sx * 2.5, sy * (D + 0.25), 0.0, 0.7, 7.1, shaft='marble')
    s.gbox(-1.3, 1.3, -0.9, 0.9, 10.5, 10.9, 'bronze')                                # quadriga: base, car, four horses
    s.gbox(-0.6, 0.6, -0.6, 0.3, 10.9, 11.7, 'bronze_gilt')
    statue(s, 0.0, -0.3, 11.7, h=1.4, mat='bronze_gilt')
    for i in range(4):
        x = -0.9 + 0.6 * i
        s.gbox(x - 0.22, x + 0.22, 0.2, 1.6, 10.9, 11.9, 'bronze_gilt')
    return s


# ---------------------------------------------------------------- lm-0051 Arcus Tiberii
def arcus_tiberii(lod=0):
    """Arch of Tiberius (AD 16) over the Vicus Iugarius beside the Temple of Saturn: a single arch with a Corinthian
    column each side (relief on the Arch of Constantine), 7.4 by 3.4 m, opening 4.2 m. Heights est."""
    s = Sink()
    HW, D = 3.7, 1.7
    if lod:
        block(s, HW, D, 8.8)
        block(s, 2.6, D - 0.2, 10.8, z0=8.8)
        return s
    s.gbox(-HW - 0.4, HW + 0.4, -D - 0.4, D + 0.4, -1.0, 0.5, 'travertine')
    wall(s, -HW, HW, 0.0, 8.0, [(-2.1, 2.1, 4.2, True)], -D, D, 'marble')
    s.gbox(-HW - 0.3, HW + 0.3, -D - 0.3, D + 0.3, 8.0, 8.9, 'marble')
    s.gbox(-2.8, 2.8, -D + 0.2, D - 0.2, 8.9, 10.6, 'marble')
    s.gbox(-3.2, 3.2, -D + 0.1, D - 0.1, 10.6, 10.9, 'marble')
    for sx in (-1, 1):
        for sy in (-1, 1):
            column(s, sx * (HW + 0.35), sy * (D + 0.1), 0.0, 0.75, 8.0, shaft='marble')   # flanking columns
    s.gbox(-1.5, 1.5, -0.9, 0.9, 10.9, 11.3, 'bronze')                                  # statue group: Tiberius in a car
    s.gbox(-0.6, 0.6, -0.6, 0.3, 11.3, 12.0, 'bronze_gilt')
    statue(s, 0.0, -0.3, 12.0, h=1.4, mat='bronze_gilt')
    for sx in (-1, 1):
        statue(s, sx * 2.0, 0.0, 10.9, h=1.7, mat='bronze')
    return s


# ---------------------------------------------------------------- lm-0052 Lapis Niger
def lapis_niger(lod=0):
    """Black marble pavement over the Comitium shrine, 3.6 by 4.0 m, in a white marble kerb with a low parapet on the
    back and sides (est), in front of the Curia."""
    s = Sink()
    if lod:
        block(s, 2.1, 2.3, 0.35)
        return s
    s.gbox(-2.1, 2.1, -2.3, 2.3, -0.5, 0.18, 'travertine')                              # step-up slab
    s.gbox(-1.8, 1.8, -2.0, 2.0, 0.1, 0.28, 'marble_black')                             # the black pavement (0.28: level with no kerb once grown)
    frame(s, -1.95, 1.95, -2.15, 2.15, 0.1, 0.34, 0.15, 'marble')
    for sx in (-1, 1):                                                                  # parapet slabs, back and sides
        s.gbox(sx * 1.95 - 0.12 * sx - 0.12, sx * 1.95 - 0.12 * sx + 0.12, -2.15, 2.15, 0.34, 0.9, 'marble')
    s.gbox(-1.95, 1.95, -2.15, -1.9, 0.34, 0.9, 'marble')
    return s


# ---------------------------------------------------------------- lm-0053 Lacus Curtius
def lacus_curtius(lod=0):
    """Lacus Curtius: a paved enclosure in the Forum pavement, 7.6 m square, marble parapet 0.9 m high with an opening
    on the front, a pit 2.8 m wide going down 0.9 m in three steps to a dark floor, and a small altar (Augustan; est).
    The risers are 0.3 m, so a walker who steps in can climb out."""
    s = Sink()
    if lod:
        block(s, 3.8, 3.8, 0.9)
        return s
    sunk_slab(s, 3.8, 0.12, [(1.4, -0.18), (1.1, -0.48), (0.8, -0.78)], 'travertine', 'tufa', 'mosaic_dark')
    # parapet: back and sides full, front in two pieces round an opening 1.8 m wide
    s.gbox(-3.4, 3.4, -3.4, -3.1, 0.12, 0.95, 'marble')
    s.gbox(-3.4, -3.1, -3.1, 3.4, 0.12, 0.95, 'marble')
    s.gbox(3.1, 3.4, -3.1, 3.4, 0.12, 0.95, 'marble')
    s.gbox(-3.4, -0.9, 3.1, 3.4, 0.12, 0.95, 'marble')
    s.gbox(0.9, 3.4, 3.1, 3.4, 0.12, 0.95, 'marble')
    s.gbox(1.6, 2.6, -2.7, -1.7, 0.12, 1.1, 'marble')                                  # altar
    s.gbox(1.5, 2.7, -2.8, -1.6, 1.1, 1.3, 'marble')
    return s


# ---------------------------------------------------------------- lm-0054 Sacellum Cloacinae
def sacellum_cloacinae(lod=0):
    """Shrine of Venus Cloacina: a round marble platform 4.4 m across with a balustrade 1.0 m high and two statues of
    the goddess on pedestals (coins of Mussidius Longus; est)."""
    s = Sink()
    if lod:
        s.cyl(0, 0, 2.2, -0.5, 1.8, 'marble', sides=10, bottom=True)
        return s
    s.cyl(0, 0, 2.2, -0.5, 0.4, 'marble', sides=16, bottom=True)
    ring(s, 1.55, 1.85, 0.35, 1.45, 'marble', sides=16)
    for sx in (-1, 1):
        s.gbox(sx * 0.65 - 0.3, sx * 0.65 + 0.3, -0.3, 0.3, 0.35, 1.2, 'marble')
        statue(s, sx * 0.65, 0.0, 1.2, h=1.8, mat='bronze')
    return s


# ---------------------------------------------------------------- lm-0055 Ianus Geminus
def ianus_geminus(lod=0):
    """Temple of Janus (Ianus Geminus): a small bronze-faced shrine 4.0 by 5.6 m and 4.2 m high with a double door at
    each end (the gates open in war), flat gabled bronze roof, on a marble step. Procopius: just big enough for the
    2.3 m statue; the rest est."""
    s = Sink()
    if lod:
        block(s, 2.2, 3.0, 4.6)
        return s
    s.gbox(-2.4, 2.4, -3.2, 3.2, -0.5, 0.4, 'marble')
    wall(s, -2.0, 2.0, 0.4, 4.4, [], -2.8, 2.8, 'bronze', axis='x')
    for sy in (-1, 1):                                                                  # the two doors, panels proud of the wall
        ya, yb = sorted((sy * 2.8, sy * 2.8 + sy * 0.12))
        s.gbox(-1.0, 1.0, ya, yb, 0.4, 3.4, 'bronze_dark')
        ya, yb = sorted((sy * 2.88, sy * 2.88 + sy * 0.2))
        s.gbox(-0.05, 0.05, ya, yb, 0.4, 3.4, 'bronze')
    s.prism([(-2.3, 4.3), (2.3, 4.3), (2.3, 4.6), (0.0, 5.4), (-2.3, 4.6)], -3.0, 3.0, 'bronze', 'bronze', axis='y')
    return s


# ---------------------------------------------------------------- lm-0056 Lacus Iuturnae
def lacus_iuturnae(lod=0):
    """Lacus Iuturnae: marble-kerbed pool 5.4 by 9.2 m, a round well-head, an altar and the aedicula of Juturna
    (two columns, pediment) at the back end. Sizes est from the excavated basin."""
    s = Sink()
    if lod:
        block(s, 3.2, 5.8, 0.6)
        block(s, 1.8, 1.2, 4.2, z0=0.5)
        return s
    s.gbox(-3.4, 3.4, -5.6, 5.6, -0.5, 0.1, 'travertine')
    frame(s, -3.1, 3.1, -4.9, 4.9, 0.1, 0.55, 0.35, 'marble')
    s.gbox(-2.75, 2.75, -4.55, 4.55, 0.0, 0.3, 'water')
    s.cyl(2.0, 1.5, 0.55, 0.3, 1.0, 'marble', sides=10, bottom=True)                    # well-head in the pool
    s.gbox(-3.3, -2.5, 0.2, 1.2, 0.1, 1.2, 'marble')                                    # altar on the kerb
    s.gbox(-1.9, 1.9, -5.5, -3.3, 0.0, 0.7, 'marble')                                   # aedicula podium
    for sx in (-1, 1):
        column(s, sx * 1.35, -3.65, 0.7, 0.5, 2.9, shaft='marble')
    s.gbox(-1.6, 1.6, -5.2, -3.4, 3.6, 4.1, 'marble')
    s.prism([(-1.7, 4.1), (1.7, 4.1), (0.0, 4.9)], -5.3, -3.3, 'tile', 'marble', axis='y')
    s.gbox(-1.0, 1.0, -5.3, -4.9, 0.7, 3.6, 'marble')                                   # back wall (cella)
    return s


# ---------------------------------------------------------------- lm-0057 Arbores sacrae (fig, olive, vine)
def arbores(lod=0):
    """The fig, olive and vine in the Forum square (Pliny), in a low marble kerb 9.6 by 3.6 m: fig on the left, olive
    in the middle, vine on a stake on the right. Winter: the fig and vine bare, the olive grey-green. Sizes est."""
    s = Sink()
    if lod:
        block(s, 4.8, 1.8, 0.3)
        s.cyl(-3.0, 0, 0.8, 0, 3.5, 'bark', sides=8, bottom=True)
        s.cyl(0.0, 0, 1.6, 0, 5.0, 'foliage_olive', sides=8, bottom=True)
        return s
    frame(s, -4.8, 4.8, -1.8, 1.8, -0.3, 0.3, 0.3, 'travertine')
    # fig: short trunk, bare limbs (thin bark blocks) -- foliage_shrub is left out in winter, a few dry leaves kept
    s.lathe(-3.0, 0, [(0.35, -0.2), (0.3, 1.2), (0.2, 2.2)], 'bark', sides=10)
    s.hull(lump(-3.0, 0.0, 3.1, 1.9, 1.7, 1.2, 22, 0.7), 'foliage')
    for i, a in enumerate((0.4, 2.2, 4.0)):                                            # bare limbs
        s.gbox(-3.0 + 0.9 * math.cos(a) - 0.1, -3.0 + 0.9 * math.cos(a) + 0.1, 0.9 * math.sin(a) - 0.1, 0.9 * math.sin(a) + 0.1, 2.0, 3.3, 'bark')
    # olive: gnarled trunk, wide grey-green crown
    s.lathe(0.0, 0, [(0.5, -0.2), (0.38, 1.0), (0.3, 2.0)], 'bark', sides=10)
    s.hull(lump(0.0, 0.0, 3.6, 2.4, 2.1, 1.6, 30, 1.9), 'foliage_olive')
    s.hull(lump(-0.7, 0.5, 4.6, 1.5, 1.4, 1.0, 20, 4.2), 'foliage_olive')
    # vine: a stake with a cross-bar and long bare canes
    s.cyl(3.0, 0, 0.12, -0.2, 3.2, 'timber', sides=8, bottom=True)
    s.gbox(2.0, 4.0, -0.07, 0.07, 2.6, 2.75, 'timber')
    s.cyl(3.0, 0, 0.17, -0.2, 1.4, 'bark', sides=8, bottom=True)
    for sx in (-1, 1):
        s.gbox(3.0 + sx * 1.0 - 0.06, 3.0 + sx * 1.0 + 0.06, -0.06, 0.06, 1.2, 2.7, 'bark')
    s.hull(lump(3.0, 0.0, 2.3, 1.0, 0.5, 0.45, 12, 3.1), 'foliage_shrub')
    return s


# ---------------------------------------------------------------- lm-0058 Columnae honorariae
N_COL, COL_STEP = 6, 4.6


def columnae(lod=0):
    """A row of six honorific columns with bronze statues, in front of the Basilica Iulia: marble shaft 0.9 m across and
    7.0 m high on a 1.5 m square plinth, plain capital, statue 2.2 m on a block. Numbers and heights est (grade D)."""
    s = Sink()
    for i in range(N_COL):
        x = (i - (N_COL - 1) / 2) * COL_STEP
        if lod:
            s.gbox(x - 0.6, x + 0.6, -0.6, 0.6, -0.5, 7.6, 'marble')
            s.gbox(x - 0.3, x + 0.3, -0.3, 0.3, 7.6, 10.0, 'bronze')
            continue
        s.gbox(x - 0.75, x + 0.75, -0.75, 0.75, -0.5, 1.0, 'marble')                    # plinth
        s.gbox(x - 0.6, x + 0.6, -0.6, 0.6, 0.9, 1.3, 'marble')
        s.cyl(x, 0, 0.45, 1.2, 8.0, 'marble', sides=10, bottom=True)                     # shaft
        s.gbox(x - 0.65, x + 0.65, -0.65, 0.65, 7.9, 8.5, 'marble')                       # capital
        s.gbox(x - 0.45, x + 0.45, -0.45, 0.45, 8.5, 9.0, 'marble')
        statue(s, x, 0.0, 9.0, h=2.2, mat='bronze')
    return s


MODELS = [
    ('lm-0050_arcus_augusti', arcus_augusti, 4000),
    ('lm-0051_arcus_tiberii', arcus_tiberii, 3000),
    ('lm-0052_lapis_niger', lapis_niger, 500),
    ('lm-0053_lacus_curtius', lacus_curtius, 500),
    ('lm-0054_sacellum_cloacinae', sacellum_cloacinae, 500),
    ('lm-0055_ianus_geminus', ianus_geminus, 500),
    ('lm-0056_lacus_iuturnae', lacus_iuturnae, 1500),
    ('lm-0057_arbores_sacrae', arbores, 1500),
    ('lm-0058_columnae_honorariae', columnae, 1500),
]

if __name__ == '__main__':
    only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    for name, fn, cap in MODELS:
        if only and name not in only:
            continue
        C.run(name, {name + '_L0': fn(0), name + '_L1': fn(1)}, HERE, budget={name + '_L0': cap, name + '_L1': max(60, cap // 10)})
