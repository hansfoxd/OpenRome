"""Ten monuments round the Forum Romanum that the audit found missing.

    blender --background --factory-startup --python models/lm_forum_batch2_build.py [-- <model name> ...]

One script, ten models, each with its own .blend and .glb holding _L0 and _L1 objects in collection `export`. Frame as in the other
Forum builds: +Y front, +X right of the front, Z up, ground Z = 0, 1 unit = 1 m, origin at the centre of the footprint on the ground.
Every size here is an estimate (grade D) except the few figures the sources give; the spec lists which.
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_common as C
import lm_forum_common as F
import lm_cella as CE
import lm_figures as G
import lm_inside as I
from lm_common import Sink, Turned, column, wall

ARCH = 8


def block(s, x0, x1, y0, y1, z1, mat='marble', z0=0.0):
    s.gbox(x0, x1, y0, y1, z0, z1, mat)


def statue(s, x, y, z0, h=2.0, mat='bronze'):
    """A plain standing figure, `h` tall (legs, body, head, one raised arm block)."""
    k = h / 2.2
    s.gbox(x - 0.28 * k, x + 0.28 * k, y - 0.2 * k, y + 0.2 * k, z0, z0 + 0.95 * k, mat)
    s.gbox(x - 0.36 * k, x + 0.36 * k, y - 0.22 * k, y + 0.22 * k, z0 + 0.9 * k, z0 + 1.75 * k, mat)
    s.gbox(x - 0.16 * k, x + 0.16 * k, y - 0.16 * k, y + 0.16 * k, z0 + 1.75 * k, z0 + 2.2 * k, mat)
    s.gbox(x + 0.36 * k, x + 0.52 * k, y - 0.1 * k, y + 0.1 * k, z0 + 1.2 * k, z0 + 2.0 * k, mat)


# ---------------------------------------------------------------- lm-0090 Atrium Vestae
V_CX, V_CY = 12.0, 34.5            # court half width 12 (24 m) and half length 34.5 (69 m): Platner and Ashby, Severan form
V_SIDE, V_END = 8.0, 8.0           # ranges of rooms round the court (est)
V_H = 11.4                         # three storeys of 3.8 m (Wikipedia: three storeys)


def atrium_vestae(lod=0):
    """House of the Vestal Virgins as Julia Domna left it after the fire of AD 191: an elongated court 69 by 24 m with a double
    pool, ringed by three-storey ranges of rooms (about 50 rooms), a colonnade round the court and a row of Vestal statues."""
    s = Sink()
    ox, oy = V_CX + V_SIDE, V_CY + V_END
    if lod:
        for sx in (-1, 1):
            a, b = sorted((sx * V_CX, sx * ox))
            block(s, a, b, -oy, oy, V_H + 1.5, 'brick')
        for sy in (-1, 1):
            a, b = sorted((sy * V_CY, sy * oy))
            block(s, -V_CX, V_CX, a, b, V_H + 1.7, 'brick')
        return s
    F.footing(s, -ox - 0.5, ox + 0.5, -oy - 0.5, oy + 0.5, 'travertine')
    s.gbox(-V_CX, V_CX, -V_CY, V_CY, -0.5, 0.1, 'travertine')                        # court paving
    for sx in (-1, 1):                                                              # side ranges, three storeys
        a, b = sorted((sx * V_CX, sx * ox))
        s.gbox(a, b, -oy, oy, 0.0, V_H, 'brick')
        xo, xi = (ox, V_CX) if sx > 0 else (-ox, -V_CX)                              # shed roof falling to the court
        s.prism([(xo, V_H - 0.1), (xi, V_H - 0.1), (xi, V_H + 1.6), (xo, V_H + 0.9)], -oy, oy, ['brick', 'brick', 'tile', 'tile'], 'tile', axis='y')
        for k in (1, 2):                                                            # storey string courses on the court face
            xa, xb = sorted((sx * (V_CX - 0.25), sx * (V_CX + 0.05)))
            s.gbox(xa, xb, -V_CY, V_CY, 3.8 * k - 0.15, 3.8 * k + 0.15, 'marble')
    for sy in (-1, 1):                                                              # end ranges
        a, b = sorted((sy * V_CY, sy * oy))
        if sy > 0:                                                                  # the entrance, Forum and Temple of Vesta side: a vestibule 5 m wide, arched
            wall(s, -V_CX, V_CX, 0.0, V_H + 0.1, [(-2.5, 2.5, 4.2, True)], a, b, 'brick', axis='x')
            s.gbox(-3.1, 3.1, a - 0.3, b + 0.3, 5.9, 6.5, 'marble')                     # lintel course over the doorway
            for k in range(1, 5):                                                    # four low steps down to the paving outside
                s.gbox(-3.4, 3.4, b - 0.3, b + 0.7 * (5 - k) + 0.3, -1.2, -0.2 * k + 0.0, 'marble')
            for sx in (-1, 1):
                s.gbox(sx * 2.75 - 0.15, sx * 2.75 + 0.15, a - 0.1, b + 0.2, 0.0, 5.4, 'marble')    # door jambs
        else:
            s.gbox(-V_CX, V_CX, a, b, 0.0, V_H + 0.1, 'brick')
        yo, yi = (oy, V_CY) if sy > 0 else (-oy, -V_CY)
        s.prism([(yo, V_H + 0.0), (yi, V_H + 0.0), (yi, V_H + 1.8), (yo, V_H + 1.1)], -V_CX, V_CX, ['brick', 'brick', 'tile', 'tile'], 'tile', axis='x')
    for sx in (-1, 1):                                                              # doors from the colonnade into the rooms, every 4 m
        for i in range(-8, 9):
            xa, xb = sorted((sx * (V_CX - 0.05), sx * (V_CX + 0.2)))
            s.gbox(xa, xb, i * 4.0 - 0.8, i * 4.0 + 0.8, 0.0, 2.8, 'bronze')
    # colonnade round the court: columns 0.7 across, 4.2 high, 4 m pitch, one entablature course
    for sx in (-1, 1):
        for i in range(-8, 9):
            column(s, sx * (V_CX - 1.2), i * 4.0, 0.0, 0.7, 4.2, shaft='marble')
        a, b = sorted((sx * (V_CX - 1.7), sx * (V_CX - 0.7)))
        s.gbox(a, b, -33.0, 33.0, 4.15, 4.8, 'marble')
    for sy in (-1, 1):
        for i in (-2, -1, 0, 1, 2):
            column(s, i * 4.0 * 1.5, sy * (V_CY - 1.2), 0.0, 0.7, 4.2, shaft='marble')
        a, b = sorted((sy * (V_CY - 1.7), sy * (V_CY - 0.7)))
        s.gbox(-V_CX + 1.5, V_CX - 1.5, a, b, 4.15, 4.8, 'marble')
    # the double pool, a marble kerb round two basins
    PX, PY = 4.6, 26.0
    for sy in (-1, 1):
        yc = sy * PY / 2
        s.gbox(-PX, PX, yc - PY / 2, yc + PY / 2, 0.0, 0.5, 'marble')
        s.gbox(-PX + 0.4, PX - 0.4, yc - PY / 2 + 0.4, yc + PY / 2 - 0.4, 0.2, 0.62, 'water')
    # Vestal statues on pedestals down both sides of the pools
    for sx in (-1, 1):
        for i in range(-5, 6):
            x, y = sx * 8.3, i * 5.6
            s.gbox(x - 0.45, x + 0.45, y - 0.45, y + 0.45, 0.0, 1.0, 'marble')
            statue(s, x, y, 1.0, h=2.0, mat='bronze')
    return s


# ---------------------------------------------------------------- lm-0092 Rostra Augusti
def prow(t, z, mat='bronze'):
    """The bow of a warship cut off and set against a wall at y = 0, its keel at height z: the hull, the ram with its three blades, a small
    second ram over it and the stem that curls back at the top."""
    f = t.poly
    A, B, C1, D1 = (-0.52, -0.05, z + 0.15), (0.52, -0.05, z + 0.15), (0.6, -0.05, z + 1.3), (-0.6, -0.05, z + 1.3)     # at the wall
    k, m, h = (0.0, 0.95, z + 0.1), (0.0, 1.02, z + 0.62), (0.0, 1.2, z + 1.42)                                          # down the stem
    for e, lo, hi in ((-1, A, D1), (1, B, C1)):
        f([lo, k, m], (e, 0.4, -0.1), mat)
        f([lo, m, hi], (e, 0.4, 0), mat)
        f([hi, m, h], (e, 0.4, 0), mat)
        G.limb(t, (e * 0.57, -0.03, z + 0.78), (e * 0.03, 1.1, z + 0.8), 0.06, 0.05, mat, 5)                                # wale
        G.limb(t, (e * 0.62, -0.03, z + 1.27), (e * 0.03, 1.2, z + 1.4), 0.06, 0.05, mat, 5)
        G.limb(t, (e * 0.3, 0.55, z + 1.02), (e * 0.36, 0.61, z + 1.02), 0.11, 0.08, mat, 8)                                 # the eye
    f([A, B, k], (0, 0, -1), mat)
    f([D1, C1, h], (0, 0, 1), mat)
    f([A, B, C1, D1], (0, -1, 0), mat)
    for i in range(3):
        G.box(t, -0.2, 0.2, 0.75, 1.72, z + 0.14 + 0.15 * i, z + 0.22 + 0.15 * i, mat)
    G.box(t, -0.09, 0.09, 0.7, 1.62, z + 0.12, z + 0.54, mat)
    G.limb(t, (0, 0.95, z + 0.98), (0, 1.5, z + 1.02), 0.12, 0.09, mat, 6)
    path = [(1.14, 1.32), (1.36, 1.66), (1.3, 1.95), (1.05, 2.02), (0.95, 1.86)]
    for i in range(4):
        G.limb(t, (0, path[i][0], z + path[i][1]), (0, path[i + 1][0], z + path[i + 1][1]), 0.12 - 0.018 * i, 0.102 - 0.018 * i, mat, 6)


def rostra_augusti(lod=0):
    """The imperial Rostra: a speakers' platform 24 m long, 10 m deep and 3.5 m high (Platner and Ashby; Caesar's core 3.50 m),
    marble faced, with bronze ships' prows (rostra) on the front, a back parapet, a short flight at each end and honorific
    statues on top. Prow count, parapet and statues est."""
    s = Sink()
    if lod:
        block(s, -12.5, 12.5, -5.3, 5.3, 3.6, 'marble', z0=-0.5)
        return s
    F.footing(s, -12.6, 12.6, -5.6, 5.6, 'tufa')
    s.step(-12.0, 12.0, -5.0, 5.0, -0.5, 3.6, 'marble', top='marble')
    s.gbox(-12.3, 12.3, -5.3, 5.3, 0.0, 0.7, 'marble')                                  # base moulding
    s.gbox(-12.3, 12.3, -5.3, 5.3, 2.8, 3.5, 'marble')                                   # cornice course
    s.gbox(-12.3, 12.3, -5.3, -4.4, 3.5, 4.6, 'marble')                                  # back parapet
    for sx in (-1, 1):
        a, b = sorted((sx * 12.3, sx * 11.5))
        s.gbox(a, b, -5.3, 1.0, 3.5, 4.3, 'marble')                                      # side parapets, open at the stair
        s.gbox(a, b, 4.4, 5.3, 3.5, 4.3, 'marble')
        for k in range(1, 15):                                                         # 14 steps, riser 0.25 m, tread 0.34 m
            a, b = sorted((sx * 12.0, sx * (12.0 + 0.34 * (15 - k))))
            s.box(a - 0.01, b + 0.01, 1.0 + 0.01 * k, 4.4 - 0.01 * k, -0.01 * k, 0.25 * k, 'marble')
    for i in range(7):                                                                  # the prows, on the front face
        prow(Turned(s, -9.0 + 3.0 * i, 5.3), 1.1)
    for x, who in ((-6.0, G.emperor), (0.0, G.citizen), (6.0, G.emperor)):
        s.gbox(x - 0.55, x + 0.55, 1.0, 2.1, 3.5, 4.5, 'marble')
        who(Turned(s, x, 1.55, flip=x > 0), 4.5, 1.25, 'bronze')
    return s


def listeners():
    """The crowd before the Rostra while somebody speaks there (est): rows bent round the speaker, who stands at (0, 3.9), closer
    together in front. A few stay on between the speech of the morning and that of the afternoon (data/city/characters.js)."""
    hall = I.Hall()
    for name, x, y in (('W', -21, 14), ('E', 21, 14), ('B', 0, 27)):
        hall.node(name, x, y, 0.04, door=True)
    hall.node('M', 0, 21.5, 0.04, 'B')
    hall.node('MW', -13, 17, 0.04, 'M', 'W')
    hall.node('ME', 13, 17, 0.04, 'M', 'E')
    for row in range(8):
        r, n = 6.6 + 1.25 * row + 0.05 * row * row, 7 + row
        for i in range(n):
            j = math.sin(12.9898 * (row * 31 + i)) * 43758.5453 % 1 - 0.5                 # nobody stands in a line
            a = (-52 + 104 * (i + 0.5 * (row % 2)) / (n - 0.5)) + 5 * j
            x, y = (r + 0.7 * j) * math.sin(math.radians(a)), 3.9 + (r + 0.7 * j) * math.cos(math.radians(a))
            hall.spot('stand', 'M' if abs(x) < 5 else 'ME' if x > 0 else 'MW', x, y, 0.04, a + 180, 'listening')
    return hall.people('forum', ['Listener', 'Someone in the crowd before the Rostra.'], [8.5, 17], [[8.5, 80], [11.5, 12], [14.5, 72]], women=0.2,
                       stay=dict(stand=[120, 420]), radius=100)


# ---------------------------------------------------------------- lm-0093 Regia
def regia(lod=0):
    """The Regia as rebuilt in marble in 36 BC: a rectangular range 22 by 8 m (Platner and Ashby, the trapezoid's mean) at the
    back with three rooms, gabled and tiled, and a paved court in front inside a low wall with a timber portico along one side;
    the whole area 22 by 17.4 m (the sources give 12 to 27 m; kept compact so it fits between lm-0010 and lm-0011). Heights and the gate est."""
    s = Sink()
    if lod:
        block(s, -11, 11, -8.7, -0.7, 7.4)
        block(s, -11, 11, -0.7, 8.7, 1.9)
        return s
    s.gbox(-11.5, 11.5, -9.2, 9.2, -1.0, 0.0, 'tufa', top='tufa')                      # tuff paving of the court, and the footprint
    s.prism([(-8.7, 5.1), (-0.7, 5.1), (-4.7, 7.4)], -11.0, 11.0, ['marble', 'tile', 'tile'], 'marble', axis='x')   # the range, gabled
    for x0, w in ((-7.4, 1.5), (0.0, 1.9), (7.4, 1.5)):                                    # its three rooms, their doors open
        CE.room(s, 3.68, -8.7, -0.7, 0.02, 5.15, (w, 3.3), t=0.5, wall='marble', ceiling='timber', leaf='timber', image=None, xc=x0)
        s.box(x0 - 0.7, x0 + 0.7, -7.6, -6.7, 0.0, 1.05, 'marble')                         # an altar in each
    for i in range(6):                                                                    # the spears of Mars, in the west room
        s.box(-10.3, -10.22, -7.0 + 0.9 * i, -6.92 + 0.9 * i, 0.0, 2.6, 'timber')
    s.gbox(-11.4, 11.4, -9.1, -0.3, 4.9, 5.4, 'marble')                                 # cornice course
    for sx in (-1, 1):                                                                   # court side walls
        a, b = sorted((sx * 10.5, sx * 11.2))
        s.gbox(a, b, -0.7, 8.7, 0.0, 1.9, 'marble')
    s.gbox(-11.2, -1.8, 8.0, 8.7, 0.0, 1.9, 'marble')                                  # front wall, gate 3.6 m wide
    s.gbox(1.8, 11.2, 8.0, 8.7, 0.0, 1.9, 'marble')
    for k in range(5):                                                                   # timber portico along the west wall
        y = 0.6 + 1.7 * k
        s.gbox(-9.6, -9.2, y - 0.2, y + 0.2, 0.0, 3.1, 'timber')
    s.gbox(-10.8, -9.0, 0.2, 8.7, 3.0, 3.3, 'timber')
    s.prism([(-10.8, 3.2), (-8.4, 3.2), (-8.4, 3.9), (-10.8, 3.5)], -0.2, 8.7, ['timber', 'timber', 'tile', 'tile'], 'timber', axis='y')
    s.gbox(-1.8, 1.8, 8.7, 9.5, -1.0, -0.12, 'tufa')                                     # a step out of the gate
    s.cyl(2.5, 4.0, 1.265, 0.0, 0.18, 'tufa', sides=10, bottom=True)                      # the round tuff base (2.53 m) in the court
    return s


# ---------------------------------------------------------------- temples, built with lm_forum_common.temple
def prostyle(name_args, lod, y_front_stair):
    """A small tetrastyle prostyle temple. name_args: dict of podium and column numbers."""
    a = name_args
    s = Sink(off=(0, a['yc']))
    if lod:
        F.temple_l1(s, a['px'], a['yf'], a['yb'], a['ptop'], a['cx'], a['y_cf'], a['y_cb'], a['h'], a['rise'], stair=a['stair'], ent=a['ent'], y_rear=a['y_rear'])
        return s
    F.temple(s, a['px'], a['yf'], a['yb'], a['ptop'], a['nf'], a['ns'], a['cx'], a['y_cf'], a['y_cb'], a['d'], a['h'], a['cella'], stair=a['stair'],
             steps=a['steps'], tread=a['tread'], rise=a['rise'], ent=a['entab'], door=a['door'], base_mat='tufa', y_rear=a['y_rear'])
    return s


def _t(px, yf, yb, ptop, nf, ns, cx, y_cf, y_cb, d, h, cella, stair, steps, rise, y_rear, entab=(0.7, 0.6, 0.7), door=(1.6, 3.8), tread=0.34, ent=2.2):
    yc = (yb + (yf + 0.4 + tread * steps)) / 2
    return dict(px=px, yf=yf, yb=yb, ptop=ptop, nf=nf, ns=ns, cx=cx, y_cf=y_cf, y_cb=y_cb, d=d, h=h, cella=cella, stair=stair, steps=steps, rise=rise,
                y_rear=y_rear, entab=entab, door=door, tread=tread, ent=ent, yc=yc)


FIDES = _t(5.5, 11.0, -11.0, 2.4, 4, 2, 3.6, 7.5, 3.5, 0.75, 6.2, (4.2, -10.4, 2.4), 2.3, 8, 1.8, -10.8)
OPS = _t(5.0, 10.0, -10.0, 2.2, 4, 2, 3.3, 6.8, 3.2, 0.7, 5.8, (3.8, -9.5, 2.0), 2.1, 7, 1.7, -9.8)
PENATES = _t(4.6, 8.5, -8.5, 2.0, 4, 2, 2.9, 5.6, 2.6, 0.62, 5.2, (3.5, -8.0, 1.6), 1.8, 6, 1.5, -8.3, ent=2.0)
AUGUSTI = _t(17.0, 23.0, -23.0, 3.6, 8, 7, 14.5, 18.5, -14.5, 1.4, 12.6, (11.0, -21.5, 13.0), 6.5, 16, 4.4, -22.0,
             entab=(1.5, 1.2, 1.3), door=(3.6, 8.0), tread=0.36, ent=4.2)


def templum_divi_augusti(lod=0):
    """Antonine temple of the deified Augustus: octastyle, Corinthian, on a high podium, columns along each flank and a
    cella with no rear colonnade (coins from AD 158; the size is not known: est)."""
    return prostyle(AUGUSTI, lod, 6.5)


def aedes_fidei(lod=0):
    """Temple of Fides in the south-east corner of the Capitoline court: a small tetrastyle prostyle temple (est)."""
    return prostyle(FIDES, lod, 2.3)


def aedes_opis(lod=0):
    """Temple of Ops on the Capitol, a little smaller than that of Fides (est)."""
    return prostyle(OPS, lod, 2.1)


def aedes_penatium(lod=0):
    """Temple of the Penates on the Velia, small ("not large", Dionysius), restored by Augustus: tetrastyle prostyle (est)."""
    return prostyle(PENATES, lod, 1.8)


# ---------------------------------------------------------------- lm-0109 Basilica Argentaria
B_HL = 21.9                         # half length of the arcades (44 m)
B_ROW, B_OUT = 3.0, 7.5             # arcade rows at x = +-3.0, outer walls at +-7.5


def basilica_argentaria(lod=0):
    """Trajanic portico of tuff piers beside the Forum of Caesar: three barrel-vaulted naves between two arcades of seven
    arches, outer walls and a tiled gable above (Wikipedia: two rows of tuff pillars, barrel vaults). Size est."""
    s = Sink()
    if lod:
        block(s, -8.1, 8.1, -B_HL - 1.0, B_HL + 1.0, 12.2, 'tufa')
        return s
    F.footing(s, -8.7, 8.7, -B_HL - 1.6, B_HL + 1.6, 'tufa')
    s.gbox(-8.9, 8.9, -B_HL - 1.8, B_HL + 1.8, -1.2, -0.3, 'travertine')
    pier, opening = 1.8, 4.2
    notches = []
    y = -B_HL + pier
    for i in range(7):
        notches.append((y, y + opening, 4.0, True))
        y += opening + pier
    for sx in (-1, 1):
        wall(s, -B_HL, B_HL, 0.0, 7.0, notches, sx * B_ROW - 0.8, sx * B_ROW + 0.8, 'tufa', axis='y')
        a, b = sorted((sx * B_OUT - 0.6, sx * B_OUT + 0.6))
        wall(s, -B_HL - 0.8, B_HL + 0.8, 0.0, 10.2, [(-1.3, 1.3, 3.6, True)], a, b, 'tufa', axis='y')   # outer walls, a door in the middle
        for k in range(1, 3):                                                          # two steps outside each side door
            xa, xb = sorted((sx * (B_OUT + 0.6), sx * (B_OUT + 0.6 + 0.6 * (3 - k) + 0.1)))
            s.gbox(xa, xb, -2.0, 2.0, -1.0, -0.2 * k, 'travertine')
    for sy in (-1, 1):
        a, b = sorted((sy * (B_HL + 0.2), sy * (B_HL + 1.0)))
        if sy > 0:                                                                       # the main entrance, at the end towards the Forum: the central nave open
            wall(s, -B_OUT, B_OUT, 0.0, 10.2, [(-2.2, 2.2, 4.6, True)], a, b, 'tufa', axis='x')
            for k in range(1, 4):
                s.gbox(-3.0, 3.0, b - 0.2, b + 0.8 * (4 - k) + 0.2, -1.2, -0.2 * k, 'travertine')
        else:
            s.gbox(-B_OUT, B_OUT, a, b, 0.0, 10.2, 'tufa')                               # end walls
    # barrel vaults over the three naves: closed prisms along Y, arched underside from spring 7.0
    for xl, xr in ((-B_OUT + 0.6, -B_ROW - 0.8), (-B_ROW + 0.8, B_ROW - 0.8), (B_ROW + 0.8, B_OUT - 0.6)):
        r, xc = (xr - xl) / 2, (xl + xr) / 2
        sec = [(xl - 0.1, 7.0)] + [(xc - r * math.cos(math.pi * i / ARCH), 7.0 + 0.8 * r * math.sin(math.pi * i / ARCH)) for i in range(1, ARCH)] + [(xr + 0.1, 7.0), (xr + 0.1, 10.2), (xl - 0.1, 10.2)]
        s.prism(sec, -B_HL, B_HL, 'tufa', 'tufa', axis='y')
    s.prism([(-B_OUT - 0.9, 10.1), (B_OUT + 0.9, 10.1), (0.0, 12.2)], -B_HL - 1.0, B_HL + 1.0, ['tile', 'tile', 'tile'], 'tufa', axis='y')
    return s


# ---------------------------------------------------------------- lm-0105 Porticus Margaritaria
def porticus_margaritaria(lod=0):
    """A long Neronian portico of travertine piers by the Sacra Via, east of the House of the Vestals (Platner and Ashby:
    foundations of a very large portico, piers of travertine, later partitioned and used as horrea): a two-tier arcade on the street
    front (ten bays of 4.0 m, openings 2.9 m wide, the lower 5.2 m high), a second arcade of the lower tier inside, a brick back wall
    and a low tiled gable (rise 2.0 on 21.6 m). The ground floor is level with the street, no step. Size est."""
    s = Sink()
    HL, HW = 20.0, 10.4
    if lod:
        block(s, -HL - 0.5, HL + 0.5, -HW, HW, 13.6, 'brick')
        return s
    F.footing(s, -HL - 1.0, HL + 1.0, -HW - 0.6, HW + 0.6, 'tufa')
    nb = 10
    low = [(-HL + 4.0 * i + 0.55, -HL + 4.0 * i + 3.45, 3.6, True) for i in range(nb)]     # lower openings: 2.9 wide, crown 5.05
    wall(s, -HL, HL, 0.0, 6.4, low, HW - 1.2 - 0.7, HW - 1.2 + 0.7, 'travertine')           # street front, lower tier
    s.gbox(-HL - 0.2, HL + 0.2, HW - 2.0, HW - 0.2, 6.2, 6.8, 'travertine')                  # entablature between the tiers
    up = [(-HL + 4.0 * i + 0.75, -HL + 4.0 * i + 3.25, 9.0, True) for i in range(nb)]       # upper tier: 2.5 wide, springing 9.0
    wall(s, -HL, HL, 6.7, 11.2, up, HW - 1.2 - 0.6, HW - 1.2 + 0.6, 'travertine')
    for i in range(nb):                                                                       # parapets in the upper openings
        s.gbox(-HL + 4.0 * i + 0.75, -HL + 4.0 * i + 3.25, HW - 1.2 - 0.45, HW - 1.2 + 0.45, 6.7, 7.7, 'travertine')
    s.gbox(-HL - 0.3, HL + 0.3, HW - 2.1, HW + 0.1, 11.0, 11.7, 'travertine')                # cornice
    wall(s, -HL, HL, 0.0, 11.4, low, -0.7, 0.7, 'travertine')                                # inner pier row: lower arcade only
    s.gbox(-HL, HL, -HW, -HW + 1.2, 0.0, 11.4, 'brick')                                       # back wall
    for sx in (-1, 1):
        a, b = sorted((sx * HL, sx * (HL + 1.0)))
        s.gbox(a, b, -HW, HW - 0.4, 0.0, 11.4, 'brick')
    s.prism([(-HW - 0.4, 11.5), (HW + 0.4, 11.5), (0.0, 13.5)], -HL - 1.0, HL + 1.0, ['tile', 'tile', 'tile'], 'brick', axis='x')
    return s


# ---------------------------------------------------------------- lm-0110 Umbilicus Urbis Romae
def umbilicus(lod=0):
    """The Umbilicus as rebuilt under Septimius Severus when his arch encroached on it: a round core 4.45 m across and 2 m high
    (Wikipedia), once faced in marble, on a low stepped base (est)."""
    s = Sink()
    if lod:
        s.cyl(0, 0, 2.2, -0.5, 2.2, 'brick', sides=10, bottom=True)
        return s
    s.cyl(0, 0, 3.4, -0.5, 0.25, 'travertine', sides=16, bottom=True)
    s.cyl(0, 0, 2.225, 0.2, 2.0, 'brick', sides=16, bottom=True)
    s.cyl(0, 0, 2.4, 2.0, 2.25, 'marble', sides=16, bottom=True)
    return s


MODELS = [
    ('lm-0090_atrium_vestae', atrium_vestae, 30000),
    ('lm-0092_rostra_augusti', rostra_augusti, 6000),
    ('lm-0093_regia', regia, 3000),
    ('lm-0095_templum_divi_augusti', templum_divi_augusti, 30000),
    ('lm-0102_aedes_fidei', aedes_fidei, 6000),
    ('lm-0112_aedes_opis', aedes_opis, 6000),
    ('lm-0104_aedes_penatium', aedes_penatium, 6000),
    ('lm-0105_porticus_margaritaria', porticus_margaritaria, 6000),
    ('lm-0109_basilica_argentaria', basilica_argentaria, 8000),
    ('lm-0110_umbilicus_urbis_romae', umbilicus, 500),
]

if __name__ == '__main__':
    only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    for name, fn, cap in MODELS:
        if only and name not in only:
            continue
        C.run(name, {name + '_L0': fn(0), name + '_L1': fn(1)}, HERE, budget={name + '_L0': cap, name + '_L1': max(60, cap // 10)})
        if name == 'lm-0092_rostra_augusti':
            I.write_people(HERE, name, listeners())
