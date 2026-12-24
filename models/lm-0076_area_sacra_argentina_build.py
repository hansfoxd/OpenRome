"""lm-0076 Area Sacra di Largo Argentina: four Republican temples (A, B, C, D) on a common platform fronting a paved street,
at the east end of Pompey's porticus.

    blender --background --factory-startup --python models/lm-0076_area_sacra_argentina_build.py

Builds lm-0076_area_sacra_argentina_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the platform on the ground (Z = 0). +Y is the front (east, the paved street); the row runs along X,
temple A at -X (north at heading 90) to temple D at +X.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as CE
import lm_forum_common as F
import lm_campus_common as K
from lm_common import Sink, column

NAME = 'lm-0076_area_sacra_argentina'
HX, Y0, Y1 = 62.0, -34.0, 14.0
# (centre x, width, depth, podium height, front columns, column height)  all est
TEMPLES = {'A': (-42.0, 12.0, 20.0, 2.6, 4, 6.0), 'C': (9.0, 13.0, 24.0, 3.0, 4, 6.5), 'D': (42.0, 20.0, 31.0, 3.6, 6, 7.5)}


def prostyle(s, cx, w, depth, pt, nc, ch, flank=True):
    """A temple on a podium, front at y = 0: stair, cella, front columns and (peripteral sine postico) side columns."""
    s.step(cx - w / 2, cx + w / 2, -depth, 0.0, -1.0, pt, 'tufa', top='travertine')
    steps = max(3, int(math.ceil(pt / 0.3 - 1e-6)))
    for k in range(1, steps + 1):
        s.step(cx - w * 0.3, cx + w * 0.3, 0.0, 0.4 * (steps + 1 - k) + 0.3, -1.0, pt * k / steps, 'travertine')
    cw = w / 2 - 1.6
    ncol_s = 3 if depth < 25 else 4
    cdepth = depth * 0.55
    CE.room(s, cw, -depth + 1.0, -depth + 1.0 + cdepth, pt, pt + ch + 1.2, (min(3.0, cw * 0.44), ch * 0.62), t=min(0.9, cw * 0.14), wall='stucco_white',
            floor='travertine', ceiling='tufa', trim='travertine', leaf='tile', throne='travertine', xc=cx)      # the cella, its door open
    cd = 0.7
    xs = [cx - w / 2 + 1.1 + i * (w - 2.2) / (nc - 1) for i in range(nc)]
    for x in xs:
        column(s, x, -1.3, pt, cd, ch)
    if flank:
        for j in range(1, ncol_s + 1):
            y = -1.3 - j * (depth * 0.6) / ncol_s
            for x in (xs[0], xs[-1]):
                column(s, x, y, pt, cd, ch)
    ze = pt + ch
    ydeep = -depth + 1.0
    s.gbox(cx - w / 2 + 0.3, cx + w / 2 - 0.3, ydeep, -0.4, ze - 0.05, ze + 1.3, 'travertine')
    hw = w / 2 + 0.3
    s.prism([(cx - hw, ze + 1.25), (cx + hw, ze + 1.25), (cx, ze + 1.25 + hw * 0.32)], ydeep - 0.3, 0.4, ['tile'] * 3, 'travertine', axis='y')


def tholos(s, cx, cy, r, pt, ch, n=18):
    K.revolve(s, [(0, -1.0), (r + 1.2, -1.0), (r + 1.2, pt), (0, pt)], ['tufa', 'tufa', 'travertine'], sides=24, cx=cx, cy=cy)
    CE.round_room(s, cx, cy, r - 1.3, pt, pt + ch + 0.95, (2.0, 4.0), wall='stucco_white', floor='travertine', ceiling='tufa', trim='travertine',
                  leaf='tile', throne='travertine')                                                   # the cella, its door open
    for k in range(1, 9):                                                                              # stair on +Y (est)
        s.step(cx - 2.4, cx + 2.4, cy + r - 0.4, cy + r + 1.0 + 0.36 * (9 - k), -1.0, pt * k / 8, 'travertine')
    for i in range(n):
        a = 2 * math.pi * i / n + math.pi / 2 + math.pi / n
        column(s, cx + (r - 0.5) * math.cos(a), cy + (r - 0.5) * math.sin(a), pt, 0.6, ch)
    K.revolve(s, [(r - 0.3, pt + ch), (r + 0.5, pt + ch), (r + 0.5, pt + ch + 1.1), (r - 0.3, pt + ch + 1.1)], 'travertine', sides=24, cx=cx, cy=cy)
    K.revolve(s, [(0, pt + ch + 1.0), (r + 0.4, pt + ch + 1.0), (0, pt + ch + 5.0)], ['tile'] * 2, sides=18, cx=cx, cy=cy)


def build_L0():
    s = Sink()
    F.footing(s, -HX, HX, Y0, Y1, 'travertine')
    for k, (cx, w, d, pt, nc, ch) in TEMPLES.items():
        prostyle(s, cx, w, d, pt, nc, ch, flank=(k != 'C'))
    tholos(s, -17.0, -9.0, 7.0, 2.4, 6.0)
    # the colonnade of the later paved street frontage: a low kerb and the altar of each temple (est)
    for cx in (-42.0, -17.0, 9.0, 42.0):
        s.gbox(cx - 1.4, cx + 1.4, 7.4, 9.4, 0.0, 1.0, 'travertine')
    return s


def build_L1():
    s = Sink()
    F.footing(s, -HX, HX, Y0, Y1, 'travertine')
    for k, (cx, w, d, pt, nc, ch) in TEMPLES.items():
        s.gbox(cx - w / 2, cx + w / 2, -d, 0.0, -1.0, pt + ch + 1.3, 'tufa')
        hw = w / 2 + 0.3
        s.prism([(cx - hw, pt + ch + 1.25), (cx + hw, pt + ch + 1.25), (cx, pt + ch + 1.25 + hw * 0.32)], -d - 0.3, 0.4, ['tile'] * 3, 'tile', axis='y')
    K.revolve(s, [(0, -1.0), (8.0, -1.0), (8.0, 9.5), (0, 13.0)], ['tufa', 'tufa', 'tile'], sides=10, cx=-17.0, cy=-9.0)
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
