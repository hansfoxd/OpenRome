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
import lm_figures as G
import lm_ornament as O
import lm_relief as R
from lm_common import Sink, Turned, column, ring, wall

C.kit_common.PALETTE.update({'bronze_dark': 0x6e5530, 'marble_black': 0x2b2a2c, 'mosaic_dark': 0x5f6b7a, 'foliage_vine': 0x5f7d3b})


# ---------------------------------------------------------------- shared helpers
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
    """Temple of Janus (Ianus Geminus): a small bronze shrine 4.0 by 5.6 m on a marble step, a double door in each end. In AD 210
    Rome is at war, so they stand open, and the god can be seen inside: bronze, five cubits high, one face to each door
    (Procopius, who also says that the shrine is just big enough for him). The lattice over the doors and the rest est."""
    s = Sink()
    if lod:
        block(s, 2.2, 3.0, 4.6)
        return s
    s.box(-2.9, 2.9, -3.7, 3.7, -0.5, 0.2, 'marble')
    s.box(-2.4, 2.4, -3.2, 3.2, -0.5, 0.4, 'marble')
    for sx in (-1, 1):
        a, b = sorted((sx * 1.78, sx * 2.0))
        s.box(a, b, -2.8, 2.8, 0.35, 4.42, 'bronze')
        t = Turned(s, sx * 2.0, 0, -90 * sx)                                              # plates on the long sides
        for i in range(3):
            for z0, z1 in ((0.75, 2.35), (2.6, 4.0)):
                R.field(t, -2.45 + 1.7 * i, -0.95 + 1.7 * i, z0, z1, 'bronze_dark', frame='bronze', w=0.08, d=0.05)
        for i in range(4):
            O.box(t, -2.68 + 1.7 * i, -2.42 + 1.7 * i, -0.05, 0.09, 0.4, 4.3, 'bronze')
    for deg in (0, 180):
        t = Turned(s, 0, 0, deg)
        for sx in (-1, 1):
            a, b = sorted((sx * 1.05, sx * 1.85))
            O.box(t, a, b, 2.55, 2.79, 0.36, 4.41, 'bronze')
            a, b = sorted((sx * 1.05, sx * 1.27))
            O.box(t, a, b, 2.7, 2.86, 0.38, 3.4, 'bronze')
            a, b = sorted((sx * 1.62, sx * 2.04))
            O.box(t, a, b, 2.7, 2.87, 0.38, 4.38, 'bronze')
            x0, x1 = sorted((sx * 1.6, sx * 1.67))                                         # the leaves, folded back inside
            O.box(t, x0, x1, 1.5, 2.54, 0.45, 3.3, 'bronze_dark')
            x0, x1 = sorted((sx * 1.56, sx * 1.62))
            for z0, z1 in ((0.65, 1.75), (1.95, 3.1)):
                O.box(t, x0, x1, 1.62, 2.42, z0, z1, 'bronze')
        O.box(t, -1.27, 1.27, 2.56, 2.88, 3.3, 3.52, 'bronze')                               # lintel, lattice, top beam
        O.box(t, -1.1, 1.1, 2.57, 2.78, 4.15, 4.4, 'bronze')
        for i in range(7):
            O.box(t, -0.95 + 0.3 * i, -0.85 + 0.3 * i, 2.63, 2.7, 3.5, 4.2, 'bronze')
        O.box(t, -1.06, 1.06, 2.62, 2.71, 3.78, 3.88, 'bronze')
        O.limb(t, (0, 2.85, 4.93), (0, 3.06, 4.93), 0.26, 0.2, 'bronze_gilt', 10)             # a shield in the gable
    s.box(-2.2, 2.2, -2.95, 2.95, 4.38, 4.62, 'bronze')
    s.prism([(-2.35, 4.6), (2.35, 4.6), (2.35, 4.72), (0.0, 5.5), (-2.35, 4.72)], -3.0, 3.0, 'bronze', 'bronze', axis='y')
    s.box(-0.1, 0.1, -3.05, 3.05, 5.4, 5.58, 'bronze_dark')
    for sx in (-1, 1):
        for i in range(8):                                                                # ribs of the roof
            y = -2.8 + 0.8 * i
            O.limb(s, (sx * 2.33, y, 4.75), (sx * 0.06, y, 5.51), 0.05, 0.05, 'bronze_dark', 4)
    s.box(-0.5, 0.5, -0.5, 0.5, 0.35, 0.62, 'marble')
    G.janus(s, 0.6, 1.24, 'bronze_gilt')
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
    """The place of the fig, olive and vine in the Forum square (Pliny): a low kerb 9.6 by 3.6 m round bare earth, and the vine on
    its stakes on the right. The fig (left) and the olive (middle) are real trees of V01, set in data/city/plantings.js. Sizes est."""
    s = Sink()
    if lod:
        block(s, 4.8, 1.8, 0.3)
        return s
    frame(s, -4.8, 4.8, -1.8, 1.8, -0.3, 0.3, 0.3, 'travertine')
    s.box(-4.6, 4.6, -1.6, 1.6, -0.3, 0.12, 'ground')
    for x in (2.0, 4.0):                                                                 # a frame of poles for the vine
        for y in (-0.6, 0.6):
            O.limb(s, (x, y, 0.0), (x, y * 0.9, 2.45), 0.06, 0.05, 'timber', 6)
        O.limb(s, (x, -0.95, 2.4), (x, 0.95, 2.4), 0.045, 0.045, 'timber', 5)
    for y in (-0.7, 0.0, 0.7):
        O.limb(s, (1.6, y, 2.48), (4.4, y, 2.48), 0.04, 0.04, 'timber', 5)
    path = [(3.0, 0.1, 0.0), (2.85, 0.05, 0.6), (3.08, -0.05, 1.2), (2.92, 0.0, 1.8), (3.05, 0.05, 2.5)]
    for i in range(4):
        O.limb(s, path[i], path[i + 1], 0.13 - 0.015 * i, 0.115 - 0.015 * i, 'bark', 7)
    for q in ((1.7, -0.5, 2.62), (1.9, 0.6, 2.62), (4.3, -0.55, 2.62), (4.2, 0.65, 2.62)):
        O.limb(s, path[4], q, 0.06, 0.025, 'bark', 5)
    for i in range(110):                                                                 # its leaves, on top and hanging over the edges
        u, v, w = [math.sin((i + 1) * f) * 43758.5453 % 1 for f in (12.9898, 78.233, 39.425)]
        x, y, z = 1.5 + 3.0 * u, -0.95 + 1.9 * v, 2.6 + 0.25 * w
        if i % 3 == 0:
            y, z = (0.95 if v > 0.5 else -0.95) + 0.1 * (w - 0.5), 1.75 + 0.9 * w
        a, r = 6.283 * w, 0.17 + 0.1 * u
        p = [(x + r * math.cos(a + 6.283 * j / 5), y + r * math.sin(a + 6.283 * j / 5), z + 0.13 * math.sin(a * 3 + 2.5 * j)) for j in range(5)]
        s.poly(p, (0, 0, 1), 'foliage_vine')
        s.poly(p, (0, 0, -1), 'foliage_vine')
    return s


# ---------------------------------------------------------------- lm-0058 Columnae honorariae
N_COL, COL_STEP = 6, 4.6


def columnae(lod=0):
    """A row of six honorific columns with bronze statues, in front of the Basilica Iulia: marble shaft 0.9 m across and
    6.7 m high on a 1.5 m square plinth, Corinthian capital, statue 2.2 m on a block. Numbers and heights est (grade D)."""
    s = Sink()
    for i in range(N_COL):
        x = (i - (N_COL - 1) / 2) * COL_STEP
        if lod:
            s.gbox(x - 0.6, x + 0.6, -0.6, 0.6, -0.5, 1.4, 'marble')
            s.gbox(x - 0.42, x + 0.42, -0.42, 0.42, 1.3, 8.0, 'marble')
            s.gbox(x - 0.6, x + 0.6, -0.6, 0.6, 7.9, 8.9, 'marble')
            s.gbox(x - 0.3, x + 0.3, -0.3, 0.3, 8.8, 11.0, 'bronze')
            continue
        s.box(x - 0.86, x + 0.86, -0.86, 0.86, -0.5, 0.24, 'marble')                     # plinth
        s.box(x - 0.74, x + 0.74, -0.74, 0.74, 0.2, 1.02, 'marble')
        s.box(x - 0.84, x + 0.84, -0.84, 0.84, 1.0, 1.18, 'marble')
        O.base(s, x, 0, 0.45, 1.16, 0.42, 'marble')
        O.drum(s, x, 0, 0.45, 0.39, 1.55, 7.75, 'marble', 14)                              # shaft
        O.capital(s, x, 0, 0.4, 7.7, 0.95, 'marble', volutes='small', leaves=6)
        s.box(x - 0.42, x + 0.42, -0.42, 0.42, 8.6, 9.0, 'marble')
        t = Turned(s, x, 0, 12 * (i % 3 - 1), flip=i % 2 == 0)
        (G.emperor if i % 3 != 1 else G.citizen)(t, 8.98, 2.2 / 1.8, 'bronze')
    return s


MODELS = [
    ('lm-0050_arcus_augusti', arcus_augusti, 4000),
    ('lm-0051_arcus_tiberii', arcus_tiberii, 3000),
    ('lm-0052_lapis_niger', lapis_niger, 500),
    ('lm-0053_lacus_curtius', lacus_curtius, 500),
    ('lm-0054_sacellum_cloacinae', sacellum_cloacinae, 500),
    ('lm-0055_ianus_geminus', ianus_geminus, 2500),
    ('lm-0056_lacus_iuturnae', lacus_iuturnae, 1500),
    ('lm-0057_arbores_sacrae', arbores, 1500),
    ('lm-0058_columnae_honorariae', columnae, 7000),
]

if __name__ == '__main__':
    only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    for name, fn, cap in MODELS:
        if only and name not in only:
            continue
        C.run(name, {name + '_L0': fn(0), name + '_L1': fn(1)}, HERE, budget={name + '_L0': cap, name + '_L1': max(60, cap // 10)})
