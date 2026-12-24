"""lm-0037 Aedes Herculis Victoris et Portuni: the two small temples of the Forum Boarium by the Tiber port, as in AD 211:
the round marble temple of Hercules Victor (20 Corinthian columns round a circular cella) and the rectangular Temple of
Portunus (tufa and travertine under white stucco, a tetrastyle Ionic porch, half-columns on the cella). Spec:
the design.

    blender --background --factory-startup --python models/lm-0037_aedes_herculis_victoris_et_portuni_build.py

Builds lm-0037_aedes_herculis_victoris_et_portuni_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the group on the ground (Z = 0). +Y is the front of the Temple of Portunus, towards the round temple,
which stands in front of it at +Y.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as CE
import lm_campus_common as K
from lm_common import Sink, column, ring

NAME = 'lm-0037_aedes_herculis_victoris_et_portuni'
PX, PY = -5.0, -14.0             # Temple of Portunus: its own origin in the group frame
HX, HY = 4.0, 14.0               # round temple centre
# Portunus (local frame: +Y front): podium 10.9 by 19.2 m (est)
P_HX, P_Y0, P_Y1 = 5.45, -9.6, 9.6
P_POD = 2.4
P_COL_D, P_COL_H = 0.75, 6.6
P_CX = 4.35                      # column axes (x)
P_CELLA_Y0, P_CELLA_Y1 = -8.6, 2.6
STEPS, RISE, TREAD, SW = 9, 0.27, 0.5, 2.4
# round temple (est radii; diameter 14.8 m and column height 10.66 m from Wikipedia)
H_COL_R, H_COL_D, H_COL_H = 6.45, 0.96, 10.66
H_STY = 1.6                      # stylobate level


def portunus(s):
    s.gbox(-P_HX - 0.4, P_HX + 0.4, P_Y0 - 0.4, P_Y1 + 0.4, -1.5, 0.0, 'travertine')                                  # footing
    s.gbox(-SW - 0.4, SW + 0.4, P_Y1, P_Y1 + TREAD * STEPS + 0.2, -1.5, 0.0, 'travertine')
    s.step(-P_HX, P_HX, P_Y0, P_Y1, -0.1, P_POD, 'tufa')
    s.gbox(-P_HX - 0.25, P_HX + 0.25, P_Y0 - 0.25, P_Y1 + 0.25, -0.1, 0.5, 'travertine')                             # base moulding
    s.step(-P_HX - 0.25, P_HX + 0.25, P_Y0 - 0.25, P_Y1 + 0.25, P_POD - 0.45, P_POD + 0.03, 'travertine')                   # crown moulding
    for k in range(-1, STEPS + 1):               # two under the ground plane, where the street lies lower
        w = SW + 0.011 * (k + 2)
        s.step(-w, w, P_Y1 - 0.5, P_Y1 + TREAD * (STEPS + 1 - k) + 0.2, -1.4, RISE * k - (0.0 if k > 0 else 0.02), 'travertine')
    CE.room(s, P_CX + 0.5, P_CELLA_Y0, P_CELLA_Y1, P_POD, P_POD + 6.6, (2.0, 4.0), t=0.9, wall='stucco_white', floor='travertine', ceiling='tufa',
            trim='travertine', throne='bronze')                                                                      # cella, its door open
    xs = [-P_CX, -P_CX / 3, P_CX / 3, P_CX]
    for y in (7.6, 4.1):                                  # the free porch columns: four across, two deep
        for x in xs:
            if y == 4.1 and abs(x) < P_CX - 0.1:
                continue
            column(s, x, y, P_POD, P_COL_D, P_COL_H, shaft='travertine', base='travertine')
    for y in (-7.6, -5.1, -2.6, -0.1, 2.4):               # half columns on the cella flanks (engaged, half sunk in the wall)
        for x in (-P_CX, P_CX):
            column(s, x, y, P_POD, P_COL_D, P_COL_H, shaft='travertine', base='travertine')
    for x in xs:                                          # and four on the back
        column(s, x, P_CELLA_Y0, P_POD, P_COL_D, P_COL_H, shaft='travertine', base='travertine')
    # entablature on the porch and round the cella, then a gabled roof
    zc = P_POD + P_COL_H
    e0, e1, f0, f1 = -P_CX - 0.55, P_CX + 0.55, P_CELLA_Y0 - 0.55, 7.6 + 0.55
    s.gbox(e0, e1, f0, f1, zc - 0.05, zc + 0.9, 'stucco_white')
    s.gbox(e0 - 0.15, e1 + 0.15, f0 - 0.15, f1 + 0.15, zc + 0.85, zc + 1.4, 'travertine')
    zb, zt = zc + 1.4, zc + 3.0
    xa, xb, ya, yb = e0 - 0.4, e1 + 0.4, f0 - 0.4, f1 + 0.4
    s.poly([(xa, ya, zb), (0, ya, zt), (0, yb, zt), (xa, yb, zb)], (-1, 0, 1), 'tile')
    s.poly([(xb, ya, zb), (xb, yb, zb), (0, yb, zt), (0, ya, zt)], (1, 0, 1), 'tile')
    s.poly([(xa, ya, zb), (xb, ya, zb), (0, ya, zt)], (0, -1, 0), 'stucco_white')
    s.poly([(xa, yb, zb), (0, yb, zt), (xb, yb, zb)], (0, 1, 0), 'stucco_white')
    s.poly([(xa, ya, zb), (xa, yb, zb), (xb, yb, zb), (xb, ya, zb)], (0, 0, -1), 'stucco_white')


def hercules(s):
    cx, cy = HX, HY
    K.revolve(s, [(0, -1.5), (9.3, -1.5), (9.3, 0.0), (0, 0.0)], 'travertine', sides=32, cx=cx, cy=cy)               # footing
    for k in range(1, 5):                                                                                            # steps all round (est)
        r = 7.7 + 0.34 * (5 - k)
        K.revolve(s, [(0, -0.1), (r, -0.1), (r, H_STY * k / 5), (0, H_STY * k / 5)], 'travertine', sides=32, cx=cx, cy=cy)
    K.revolve(s, [(0, 0.5), (7.7, 0.5), (7.7, H_STY), (0, H_STY)], ['tufa', 'tufa', 'marble', 'tufa'], sides=32, cx=cx, cy=cy)   # podium
    CE.round_room(s, cx, cy, 4.7, H_STY, 13.3, (2.0, 4.2), t=0.6, ceiling='tufa', throne='bronze')                    # cella, its door open on +Y
    for k in range(20):
        a = 2 * math.pi * (k + 0.5) / 20                                # a gap, not a column, before the door
        x, y, z = cx + H_COL_R * math.cos(a), cy + H_COL_R * math.sin(a), H_STY       # round bases: square ones would close the gaps
        s.cyl(x, y, 0.62, z, z + 0.35, 'marble', sides=10, bottom=True)
        s.cyl(x, y, H_COL_D / 2, z + 0.3, z + H_COL_H - 1.0, 'marble', sides=10, bottom=True)
        s.cyl(x, y, 0.7, z + H_COL_H - 1.05, z + H_COL_H, 'marble', sides=10, bottom=True)
    zc = H_STY + H_COL_H
    ring(s, 4.5, 7.35, zc - 0.05, zc + 1.0, 'marble', sides=20, cx=cx, cy=cy)                                       # architrave and frieze
    ring(s, 4.5, 7.75, zc + 0.95, zc + 1.6, 'marble', sides=20, cx=cx, cy=cy)                                       # cornice
    K.revolve(s, [(0, zc + 1.55), (8.0, zc + 1.55), (0.5, zc + 4.4), (0, zc + 4.5)], ['marble', 'tile', 'tile', 'tile'], sides=20, cx=cx, cy=cy)


def build_L0():
    s = Sink()
    portunus(K.Xf(s, p=(PX, PY)))
    hercules(s)
    return s


def build_L1():
    s = Sink()
    x = K.Xf(s, p=(PX, PY))
    x.gbox(-P_HX - 0.4, P_HX + 0.4, P_Y0 - 0.4, P_Y1 + 4.8, -1.5, 0.0, 'travertine')
    x.gbox(-P_HX, P_HX, P_Y0, P_Y1, -0.1, P_POD, 'tufa')
    x.gbox(-P_CX - 0.5, P_CX + 0.5, P_CELLA_Y0 - 0.5, 8.2, P_POD - 0.1, P_POD + P_COL_H + 1.4, 'stucco_white')
    zb, zt = P_POD + P_COL_H + 1.4, P_POD + P_COL_H + 3.0
    xa, xb, ya, yb = -P_CX - 0.95, P_CX + 0.95, P_CELLA_Y0 - 0.95, 8.75
    x.poly([(xa, ya, zb), (0, ya, zt), (0, yb, zt), (xa, yb, zb)], (-1, 0, 1), 'tile')
    x.poly([(xb, ya, zb), (xb, yb, zb), (0, yb, zt), (0, ya, zt)], (1, 0, 1), 'tile')
    x.poly([(xa, ya, zb), (xb, ya, zb), (0, ya, zt)], (0, -1, 0), 'stucco_white')
    x.poly([(xa, yb, zb), (0, yb, zt), (xb, yb, zb)], (0, 1, 0), 'stucco_white')
    x.poly([(xa, ya, zb), (xa, yb, zb), (xb, yb, zb), (xb, ya, zb)], (0, 0, -1), 'stucco_white')
    K.revolve(s, [(0, -1.5), (9.3, -1.5), (9.3, 0.0), (0, 0.0)], 'travertine', sides=16, cx=HX, cy=HY)
    K.revolve(s, [(0, -0.1), (7.7, -0.1), (7.7, H_STY), (0, H_STY)], 'tufa', sides=16, cx=HX, cy=HY)
    K.revolve(s, [(0, H_STY - 0.1), (7.3, H_STY - 0.1), (7.3, H_STY + H_COL_H + 1.6), (8.0, H_STY + H_COL_H + 1.55),
                  (0.5, H_STY + H_COL_H + 4.4), (0, H_STY + H_COL_H + 4.5)], ['marble'] * 3 + ['tile'] * 3, sides=16, cx=HX, cy=HY)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
