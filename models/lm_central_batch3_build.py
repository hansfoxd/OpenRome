"""Eleven more monuments of the central audit, second batch.

    blender --background --factory-startup --python models/lm_central_batch3_build.py [-- <model name> ...]

Frame as in the other Forum builds: +Y front, +X right of the front, Z up, ground Z = 0, 1 unit = 1 m, origin at the centre of the
footprint on the ground. Sizes are estimates (grade D) except the few the sources give; the spec lists which.
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import lm_common as C
import lm_forum_common as F
import lm_cella as CE
import lm_forum_batch2_build as B2
from lm_common import Sink, column, wall, ring


def merge(dst, src, dx=0.0, dy=0.0):
    """Append the polygons of `src` to `dst`, moved by (dx, dy)."""
    n = len(dst.V)
    dst.V.extend([(v[0] + dx, v[1] + dy, v[2]) for v in src.V])
    dst.F.extend([[i + n for i in f] for f in src.F])
    dst.M.extend(src.M)


def temple_args(px, yf, yb, ptop, nf, ns, cx, y_cf, y_cb, d, h, cella, stair, steps, rise, y_rear, entab=(0.7, 0.6, 0.7), door=(1.6, 3.8),
                tread=0.34, ent=2.2, rear=False, shaft='marble', cellas=1):
    return dict(cellas=cellas, px=px, yf=yf, yb=yb, ptop=ptop, nf=nf, ns=ns, cx=cx, y_cf=y_cf, y_cb=y_cb, d=d, h=h, cella=cella, stair=stair, steps=steps, rise=rise,
                y_rear=y_rear, entab=entab, door=door, tread=tread, ent=ent, rear=rear, shaft=shaft)


def front_edge(a):
    return a['yf'] + 0.4 + a['tread'] * a['steps']


def temple(a, lod, off=(0.0, None)):
    """One temple on its podium, the front steps' edge at Y = 0 (so several can stand in a row), centred on X = 0."""
    s = Sink(off=(0.0, front_edge(a)))
    if lod:
        F.temple_l1(s, a['px'], a['yf'], a['yb'], a['ptop'], a['cx'], a['y_cf'], a['y_cb'], a['h'], a['rise'], stair=a['stair'], ent=a['ent'], y_rear=a['y_rear'])
    else:
        F.temple(s, a['px'], a['yf'], a['yb'], a['ptop'], a['nf'], a['ns'], a['cx'], a['y_cf'], a['y_cb'], a['d'], a['h'], a['cella'], stair=a['stair'],
                 steps=a['steps'], tread=a['tread'], rise=a['rise'], ent=a['entab'], door=a['door'], base_mat='tufa', y_rear=a['y_rear'],
                 rear=a['rear'], shaft=a['shaft'], cellas=a['cellas'])
    return s


def centred(a, lod):
    """A single temple, shifted so the origin is the middle of its footprint (back of podium to front edge)."""
    s = Sink()
    merge(s, temple(a, lod), 0.0, (front_edge(a) - (a['yb'] - 0.5)) / 2)
    return s


# ---------------------------------------------------------------- lm-0091 the three temples of the Forum Holitorium
JANUS = temple_args(7.0, 13.0, -13.0, 2.8, 6, 9, 5.0, 10.5, -8.7, 0.7, 6.4, (3.6, -12.4, 8.0), 3.0, 9, 2.2, -12.0, entab=(0.7, 0.6, 0.7), door=(2.0, 4.6), shaft='travertine')
SPES = temple_args(7.5, 15.0, -15.0, 3.0, 6, 2, 5.8, 12.5, -12.5, 0.9, 8.7, (5.2, -11.8, 11.0), 4.0, 12, 2.6, -12.6, entab=(0.9, 0.8, 0.9), door=(2.4, 5.4), rear=True)
JUNO = temple_args(5.5, 11.0, -11.0, 2.4, 6, 7, 3.9, 8.5, -8.5, 0.7, 5.2, (2.9, -8.0, 7.0), 2.4, 7, 1.9, -8.2, door=(1.6, 3.6), shaft='travertine')


def templa_holitorium(lod=0):
    """The three temples of the Forum Holitorium side by side, facing the forum: Janus (north: Ionic, hexastyle, peripteral except at
    the back, columns 0.70 m across), Spes (middle, the largest: Ionic, amphiprostyle hexastyle, columns 8.7 m, about 30 m long) and Juno
    Sospita (south, the smallest: Doric, hexastyle amphiprostyle peripteral, travertine). Platner and Ashby; the rest est."""
    s = Sink()
    for a, x in ((JANUS, -20.6), (SPES, 0.0), (JUNO, 19.5)):  # 3.2 m between the widest parts (roof eaves and steps)
        merge(s, temple(a, lod), x, 17.5)
    return s


# ---------------------------------------------------------------- lm-0094 Templum Apollinis Sosiani
APOLLO = temple_args(12.5, 20.5, -20.5, 4.0, 6, 9, 9.6, 17.0, -17.0, 1.6, 14.15, (7.0, -15.0, 12.0), 4.8, 17, 4.8, None, entab=(1.6, 1.2, 1.4),
                     door=(3.6, 8.5), tread=0.36, ent=4.2, rear=True)


def templum_apollinis(lod=0):
    """The temple of Apollo Medicus, rebuilt by Sosius about 32 BC: Corinthian, hexastyle, peripteral with nine columns on each flank; three
    columns of the Augustan building still stand, 14.15 m high (memory). Podium and layout est."""
    return centred(APOLLO, lod)


# ---------------------------------------------------------------- lm-0098 Aedes Cereris, Liberi et Liberae
CERES = temple_args(14.0, 18.5, -18.5, 3.2, 6, 3, 11.0, 14.5, 3.5, 1.2, 8.6, (10.4, -17.5, 2.5), 6.0, 13, 3.6, -18.0, entab=(1.0, 0.8, 1.0),
                    door=(2.4, 6.0), tread=0.36, ent=3.0, cellas=3)


def aedes_cereris(lod=0):
    """Temple of Ceres, Liber and Libera on the Aventine: Tuscan, araeostyle (wide-spaced columns), a deep porch and a wide cella, the pediment
    carrying terracotta or gilt statues (Vitruvius; rebuilt AD 17). Everything dimensional est."""
    return centred(CERES, lod)


# ---------------------------------------------------------------- lm-0100 Aedes Veiovis
VEIOVIS = temple_args(5.5, 9.5, -9.5, 2.0, 4, 2, 3.3, 6.3, 3.0, 0.7, 5.6, (5.0, -9.0, 2.2), 2.2, 6, 1.6, -9.3, door=(1.8, 3.4))


def aedes_veiovis(lod=0):
    """Small temple of Veiovis in the Asylum between the two Capitoline summits: a wide cella and a four-column porch. Size and plan est."""
    return centred(VEIOVIS, lod)


# ---------------------------------------------------------------- lm-0101 Aedes Iovis Tonantis
TONANS = temple_args(8.0, 13.0, -13.0, 2.6, 6, 2, 5.5, 9.2, 5.5, 0.9, 8.0, (6.3, -12.5, 4.3), 3.5, 9, 2.4, -12.8, entab=(1.0, 0.9, 1.0), door=(2.4, 5.4))


def aedes_tonantis(lod=0):
    """Augustus's small temple of Jupiter the Thunderer on the Capitol (22 BC), faced in Carrara marble: hexastyle prostyle. Size est."""
    return centred(TONANS, lod)


# ---------------------------------------------------------------- lm-0111 Aedes Herculis Pompeiani
HERCULES = temple_args(8.5, 13.5, -13.5, 2.6, 4, 3, 5.4, 10.0, 4.0, 0.9, 6.3, (6.5, -13.0, 4.5), 3.2, 8, 2.8, -13.2, door=(2.2, 4.4))


def aedes_herculis_pompeiani(lod=0):
    """Temple of Hercules Pompeianus by the Circus Maximus: Tuscan, araeostyle (Vitruvius), terracotta or gilt figures on the pediment. Size est."""
    return centred(HERCULES, lod)


# ---------------------------------------------------------------- lm-0103 Porticus Deorum Consentium
N_ROOM, ROOM_W = 12, 2.4
PD_FRONT = 4.0                                                                          # platform edge in front of the colonnade


def porticus_deorum(lod=0):
    """The portico of the Dii Consentes at the foot of the Clivus Capitolinus (Flavian): a marble-paved platform over a substructure, a row of twelve
    brick-faced rooms 4 m high and 3.7 m deep, and a Corinthian colonnade in front (Platner and Ashby). The remains are two wings of 19 and 11 m
    meeting at an obtuse angle (OpenStreetMap); this one is straight, 28.8 m long, with the platform edge just in front of the columns and a
    stair down to the clivus. Platform height, room width and the colonnade's proportions est."""
    s = Sink()
    L = N_ROOM * ROOM_W
    if lod:
        B2.block(s, -L / 2, L / 2, -4.0, PD_FRONT - 0.3, 7.6, 'brick', z0=-0.5)
        return s
    F.footing(s, -L / 2 - 0.6, L / 2 + 0.6, -4.6, PD_FRONT + 0.5, 'tufa')
    s.gbox(-L / 2, L / 2, -4.0, PD_FRONT - 0.3, -0.5, 3.0, 'brick')                    # substructure
    s.step(-L / 2 - 0.3, L / 2 + 0.3, -4.3, PD_FRONT, 3.0, 3.3, 'marble')              # marble-paved platform
    for i in range(N_ROOM):
        x0 = -L / 2 + i * ROOM_W
        CE.room(s, ROOM_W / 2 - 0.02, -4.0, -0.3, 3.32, 7.3, (1.1, 2.6), t=0.3, wall='brick', trim='marble', leaf='timber', image=None,
                xc=x0 + ROOM_W / 2)                                                    # one room, with the statue of a god
        s.box(x0 + ROOM_W / 2 - 0.35, x0 + ROOM_W / 2 + 0.35, -3.65, -2.95, 3.3, 4.1, 'marble')
        CE.figure(s, x0 + ROOM_W / 2, -3.3, 4.08, 1.7, 'marble')
    s.prism([(-4.1, 7.2), (-0.1, 7.2), (-0.1, 7.9), (-4.1, 8.6)], -L / 2, L / 2, ['brick', 'brick', 'tile', 'tile'], 'brick', axis='x')
    for i in range(N_ROOM + 1):                                                         # colonnade in front of the rooms
        C.column(s, -L / 2 + i * ROOM_W, 3.0, 3.3, 0.6, 4.6, shaft='marble')
    s.gbox(-L / 2 - 0.3, L / 2 + 0.3, 2.6, 3.4, 7.8, 8.6, 'marble')
    s.gbox(-L / 2 - 0.3, L / 2 + 0.3, -0.6, 3.4, 8.5, 8.8, 'marble')
    for k in range(1, 12):                                                              # a stair from the paving up to the platform
        s.step(-2.5 - 0.01 * k, 2.5 + 0.01 * k, PD_FRONT - 0.4 - 0.02 * k, PD_FRONT + 0.34 * (12 - k), -0.02 * k, 0.3 * k, 'marble')
    return s


# ---------------------------------------------------------------- lm-0106 Horrea Agrippiana
def horrea_agrippiana(lod=0):
    """One cohort of the Horrea Agrippiana (Augustan; excavated since 1904 and on two Marble Plan fragments): a court 24 by 14 m ringed by
    rectangular chambers of tuff blocks 6 m deep, engaged Corinthian columns on the court face, a brick upper storey added later, and a
    gateway on the Vicus Tuscus side. The real court is trapezoidal; sizes est."""
    s = Sink()
    HX, HY, T = 18.0, 13.0, 6.0
    if lod:
        B2.block(s, -HX, HX, -HY, HY, 11.0, 'tufa', z0=-0.5)
        return s
    F.footing(s, -HX - 0.6, HX + 0.6, -HY - 0.6, HY + 0.6, 'travertine')
    cx, cy = HX - T, HY - T                                                             # court half sizes 12 and 7
    s.gbox(-cx, cx, -cy, cy, -0.5, 0.1, 'travertine')
    G0, G1 = 5.2, 9.6                                                                    # ground storey, brick storey above
    for sx in (-1, 1):
        a, b = sorted((sx * cx, sx * HX))
        s.gbox(a, b, -HY, HY, 0.0, G0, 'tufa')
        s.gbox(a, b, -HY, HY, G0 - 0.05, G1, 'brick')
    for sy in (-1, 1):
        a, b = sorted((sy * cy, sy * HY))
        if sy > 0:                                                                       # the gateway, 4 m wide, in the front range
            for x0, x1 in ((-cx, -2.0), (2.0, cx)):
                s.gbox(x0, x1, a, b, 0.0, G0, 'tufa')
                s.gbox(x0, x1, a, b, G0 - 0.05, G1, 'brick')
            s.gbox(-2.0, 2.0, a, b, 4.0, G1, 'brick')
        else:
            s.gbox(-cx, cx, a, b, 0.0, G0, 'tufa')
            s.gbox(-cx, cx, a, b, G0 - 0.05, G1, 'brick')
    for sx in (-1, 1):                                                                   # chamber doors between the columns
        for i in range(-3, 3):
            xa, xb = sorted((sx * (cx - 0.17), sx * (cx + 0.2)))
            s.gbox(xa, xb, i * 3.4 + 1.2, i * 3.4 + 2.2, 0.0, 2.8, 'timber')
    for sy in (-1, 1):
        for i in (-2, -1, 0, 1, 2):
            if sy > 0 and i == 0:
                continue
            ya, yb = sorted((sy * (cy - 0.17), sy * (cy + 0.2)))
            s.gbox(i * 3.6 + 1.5 - 0.5, i * 3.6 + 1.5 + 0.5, ya, yb, 0.0, 2.8, 'timber')
    for k in range(1, 4):                                                                # steps down to the street from the gateway
        s.gbox(-2.6, 2.6, HY - 0.3, HY + 0.7 * (4 - k) + 0.2, -1.2, -0.18 * k, 'travertine')
    for sx in (-1, 1):                                                                   # engaged columns (half columns) on the court faces
        for i in range(-3, 4):
            C.column(s, sx * (cx - 0.45), i * 3.4, 0.0, 0.8, 4.8, shaft='travertine')
    for sy in (-1, 1):
        for i in (-3, -2, -1, 1, 2, 3):
            C.column(s, i * 3.6, sy * (cy - 0.45), 0.0, 0.8, 4.8, shaft='travertine')
    for sx in (-1, 1):
        xo, xi = (HX, cx) if sx > 0 else (-HX, -cx)
        s.prism([(xo, G1 - 0.1), (xi, G1 - 0.1), (xi, G1 + 1.4), (xo, G1 + 0.8)], -HY, HY, ['brick', 'brick', 'tile', 'tile'], 'tile', axis='y')
    for sy in (-1, 1):
        yo, yi = (HY, cy) if sy > 0 else (-HY, -cy)
        s.prism([(yo, G1), (yi, G1), (yi, G1 + 1.5), (yo, G1 + 0.9)], -cx, cx, ['brick', 'brick', 'tile', 'tile'], 'tile', axis='x')
    return s


def ring_seg(s, ri, ro, z0, z1, mat, sides, i, ends=(False, False)):
    """One face of lm_common.ring's annular prism (index i of `sides`): same angles, so segments line up with the full ring."""
    def pt(r, k, z):
        a = 2 * math.pi * (k + 0.5) / sides
        return (r * math.cos(a), r * math.sin(a), z)
    j = (i + 1) % sides
    am = 2 * math.pi * (i + 1.0) / sides
    out = (math.cos(am), math.sin(am), 0)
    s.poly([pt(ro, i, z0), pt(ro, j, z0), pt(ro, j, z1), pt(ro, i, z1)], out, mat)
    s.poly([pt(ri, i, z0), pt(ri, j, z0), pt(ri, j, z1), pt(ri, i, z1)], (-out[0], -out[1], 0), mat)
    s.poly([pt(ri, i, z1), pt(ro, i, z1), pt(ro, j, z1), pt(ri, j, z1)], (0, 0, 1), mat)
    s.poly([pt(ri, i, z0), pt(ro, i, z0), pt(ro, j, z0), pt(ri, j, z0)], (0, 0, -1), mat)
    for k in [k for k, on in ((i, ends[0]), (j, ends[1])) if on]:                       # end faces only where the wall meets a gateway
        d = (math.sin(2 * math.pi * (k + 0.5) / sides) * (1 if k == i else -1), -math.cos(2 * math.pi * (k + 0.5) / sides) * (1 if k == i else -1), 0)
        s.poly([pt(ri, k, z0), pt(ro, k, z0), pt(ro, k, z1), pt(ri, k, z1)], d, mat)


# ---------------------------------------------------------------- lm-0107 Macellum Magnum
def macellum_magnum(lod=0):
    """Nero's market on the Caelian (AD 59), under Santo Stefano Rotondo: a two-storey circular colonnade of 22 columns carrying a dome, an
    outer ring of 36 columns under a lean-to roof and a circular enclosure wall (coins; Platner and Ashby). Radii and heights est."""
    s = Sink()
    if lod:
        s.cyl(0, 0, 33.5, -0.5, 8.4, 'travertine', sides=16, bottom=True)
        s.cyl(0, 0, 11.8, 8.0, 17.0, 'tile', sides=16, bottom=True)
        return s
    s.cyl(0, 0, 33.5, -1.0, 0.0, 'travertine', sides=32, bottom=True)
    GATES = (7, 15, 23, 31)                                                              # wall faces left open: centred on 90, 180, 270 and 0 degrees
    for i in range(32):                                                                  # enclosure wall, with four gateways 6.5 m wide
        if i in GATES:
            continue
        ring_seg(s, 32.0, 33.2, 0.0, 8.6, 'travertine', 32, i, ends=((i - 1) % 32 in GATES, (i + 1) % 32 in GATES))
    for k, a in enumerate((0.0, 0.5 * math.pi, math.pi, 1.5 * math.pi)):                 # lintels over the gates and two steps outside each
        ca, sa = math.cos(a), math.sin(a)
        for j in range(1, 3):
            r0, r1 = 33.0, 33.0 + 0.9 * (3 - j) + 0.2
            pts = [(r0 * ca - 3.4 * sa, r0 * sa + 3.4 * ca), (r1 * ca - 3.4 * sa, r1 * sa + 3.4 * ca), (r1 * ca + 3.4 * sa, r1 * sa - 3.4 * ca), (r0 * ca + 3.4 * sa, r0 * sa - 3.4 * ca)]
            s.poly([(x, y, -0.2 * j) for x, y in pts], (0, 0, 1), 'travertine')
            for e in range(4):
                (x0, y0), (x1, y1) = pts[e], pts[(e + 1) % 4]
                cxm, cym = sum(q[0] for q in pts) / 4, sum(q[1] for q in pts) / 4
                s.poly([(x0, y0, -1.0), (x1, y1, -1.0), (x1, y1, -0.2 * j), (x0, y0, -0.2 * j)], ((x0 + x1) / 2 - cxm, (y0 + y1) / 2 - cym, 0), 'travertine')
            s.poly([(x, y, -1.0) for x, y in pts], (0, 0, -1), 'travertine')
    for i in range(36):                                                                  # outer colonnade
        if i % 9 == 0:
            continue                                                                     # none in front of a gateway
        a = 2 * math.pi * i / 36
        C.column(s, 25.0 * math.cos(a), 25.0 * math.sin(a), 0.0, 0.9, 6.5, shaft='marble')
    ring(s, 24.2, 25.8, 6.4, 7.5, 'marble', sides=36)
    ring(s, 12.5, 26.0, 7.4, 7.9, 'tile', sides=32)                                      # lean-to roof, flat in this model
    for i in range(22):                                                                  # inner colonnade, two storeys
        a = 2 * math.pi * i / 22
        for z0, h in ((0.0, 5.6), (6.2, 5.0)):
            C.column(s, 10.5 * math.cos(a), 10.5 * math.sin(a), z0, 0.8, h, shaft='marble')
    ring(s, 9.8, 11.2, 5.5, 6.3, 'marble', sides=22)
    ring(s, 9.8, 11.2, 11.1, 12.0, 'marble', sides=22)
    s.cyl(0, 0, 11.6, 11.9, 12.6, 'tile', sides=22, bottom=True)
    s.lathe(0, 0, [(11.4, 12.5), (10.8, 13.7), (9.2, 15.0), (6.8, 16.1), (4.0, 16.9), (2.4, 17.3), (1.0, 17.5)], 'tile', sides=22)
    return s


# ---------------------------------------------------------------- lm-0099 Castra Peregrina, lm-0108 Castra Nova Equitum Singularium
def barracks(hx, hy, t, lod, pedestals=0, shrine=False, room=None):
    """A barracks: a rectangular court ringed by two-storey brick ranges of width `t`, a gateway in the front range, niches and pedestals on the
    court face of the long sides, shed roofs falling to the court. Court and ranges est. `room`: (y0, y1, z) of a room through the whole
    depth of the range on the right that stays open for a model of its own (the cave of Mithras, lm-0216)."""
    s = Sink()
    H = 8.8
    if lod:
        B2.block(s, -hx, hx, -hy, hy, H + 1.6, 'brick', z0=-0.5)
        return s
    cx, cy = hx - t, hy - t
    F.footing(s, -hx - 0.6, hx + 0.6, -hy - 0.6, hy + 0.6, 'travertine')
    s.gbox(-cx, cx, -cy, cy, -0.5, 0.1, 'travertine')
    for sx in (-1, 1):
        a, b = sorted((sx * cx, sx * hx))
        if room and sx > 0:
            y0, y1, z = room
            s.box(a, b, -hy, y0, 0.0, H, 'brick')
            s.box(a, b, y1, hy, 0.0, H, 'brick')
            s.box(a + 0.01, b - 0.01, y0 - 0.05, y1 + 0.05, z, H - 0.01, 'brick')
            s.box(b - 0.3, b - 0.01, y0 - 0.05, y1 + 0.05, 0.0, z + 0.05, 'brick')
        else:
            s.gbox(a, b, -hy, hy, 0.0, H, 'brick')
        xo, xi = (hx + 0.15, cx) if sx > 0 else (-hx - 0.15, -cx)                        # the roof 15 cm proud of the walls, outside and at the ends
        s.prism([(xo, H - 0.1), (xi, H - 0.1), (xi, H + 1.5), (xo, H + 0.8)], -hy - 0.15, hy + 0.15, ['brick', 'brick', 'tile', 'tile'], 'tile', axis='y')
    for sy in (-1, 1):
        a, b = sorted((sy * cy, sy * hy))
        yo, yi = (hy, cy) if sy > 0 else (-hy, -cy)
        if sy > 0:                                                                       # the gate, 6 m wide
            for x0, x1 in ((-cx, -3.0), (3.0, cx)):
                s.gbox(x0, x1, a, b, 0.0, H, 'brick')
            s.gbox(-3.0, 3.0, a, b, 5.0, H, 'brick')
        else:
            s.gbox(-cx, cx, a, b, 0.0, H, 'brick')
        s.prism([(yo, H + 0.0), (yi, H + 0.0), (yi, H + 1.6), (yo, H + 0.9)], -cx, cx, ['brick', 'brick', 'tile', 'tile'], 'tile', axis='x')
    for sx in (-1, 1):                                                                   # niches (dark bays) and pedestals along the long walls
        n = int((2 * cy - 6) // 5.0)
        for i in range(n):
            y = -cy + 3.0 + i * 5.0
            if room and sx > 0 and room[0] - 1.1 < y < room[1] + 1.1:
                continue
            xa, xb = sorted((sx * (cx - 0.12), sx * (cx + 0.3)))
            s.gbox(xa, xb, y - 0.7, y + 0.7, 0.4, 3.2, 'travertine')
            if pedestals:
                a2, b2 = sorted((sx * (cx - 1.0), sx * (cx - 0.3)))
                s.gbox(a2, b2, y - 0.5, y + 0.5, 0.0, 1.1, 'marble')
    for sx in (-1, 1):                                                                   # doors of the barrack rooms on the court faces
        for i in range(int((2 * cy - 4) // 4.0)):
            y = -cy + 2.5 + i * 4.0
            if room and sx > 0 and room[0] - 1.0 < y < room[1] + 1.0:
                continue
            xa, xb = sorted((sx * (cx - 0.17), sx * (cx + 0.2)))
            s.gbox(xa, xb, y - 0.6, y + 0.6, 0.0, 2.6, 'tufa' if shrine else 'timber')
    for k in range(1, 4):                                                                # three steps down from the gate to the paving
        s.gbox(-3.4, 3.4, hy - 0.3, hy + 0.8 * (4 - k) + 0.2, -1.2, -0.18 * k, 'travertine')
    if shrine:                                                                           # the shrine of Jupiter Redux in the court
        t = temple(TEMPLE_JR, 0)
        merge(s, t, 0.0, -4.0)
    return s


TEMPLE_JR = temple_args(3.6, 6.0, -6.0, 1.6, 4, 2, 2.0, 4.0, 1.8, 0.5, 4.0, (3.0, -5.6, 1.4), 1.6, 5, 1.2, -5.8, door=(1.4, 2.8))


def castra_peregrina(lod=0):
    """Barracks of the peregrini, the frumentarii and other soldiers detached to Rome, on the Caelian: a court 48 by 24 m in two-storey ranges 12 m
    deep, with a shrine of Jupiter Redux in the court (Platner and Ashby). Everything dimensional est."""
    return barracks(36.0, 24.0, 12.0, lod, pedestals=0, shrine=True, room=(-3.1, 3.1, 4.35))


def castra_nova(lod=0):
    """Castra Nova of the equites singulares, Severus's barracks beside the older one: a large rectangular court with niches and inscribed
    pedestals along its walls (Platner and Ashby, found in 1885 by the Scala Santa). Court 72 by 42 m est, ranges 14 m."""
    return barracks(50.0, 35.0, 14.0, lod, pedestals=1)


MODELS = [
    ('lm-0091_templa_forum_holitorium', templa_holitorium, 20000),
    ('lm-0094_templum_apollinis_sosiani', templum_apollinis, 12000),
    ('lm-0098_aedes_cereris', aedes_cereris, 10000),
    ('lm-0099_castra_peregrina', castra_peregrina, 10000),
    ('lm-0100_aedes_veiovis', aedes_veiovis, 6000),
    ('lm-0101_aedes_iovis_tonantis', aedes_tonantis, 6000),
    ('lm-0103_porticus_deorum_consentium', porticus_deorum, 8000),
    ('lm-0106_horrea_agrippiana', horrea_agrippiana, 12000),
    ('lm-0107_macellum_magnum', macellum_magnum, 20000),
    ('lm-0108_castra_nova_equitum_singularium', castra_nova, 15000),
    ('lm-0111_aedes_herculis_pompeiani', aedes_herculis_pompeiani, 6000),
]

if __name__ == '__main__':
    only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    for name, fn, cap in MODELS:
        if only and name not in only:
            continue
        C.run(name, {name + '_L0': fn(0), name + '_L1': fn(1)}, HERE, budget={name + '_L0': cap, name + '_L1': max(60, cap // 10)})
