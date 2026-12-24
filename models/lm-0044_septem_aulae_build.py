"""lm-0044 Septem Aulae (Sette Sale): the two-storey cistern of the Baths of Trajan, nine parallel vaulted halls.

    blender --background --factory-startup --python models/lm-0044_septem_aulae_build.py

Builds lm-0044_septem_aulae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: centre of the footprint on the pad level (Z = 0, the ground in front of the façade). +Y is the straight niched
front wall (towards the baths); the curved back wall and the curved east flank are towards -Y and +X.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
from lm_common import Sink, wall

NAME = 'lm-0044_septem_aulae'
N, CH, WT = 9, 5.2, 2.4                     # nine halls, 5.2 m wide (est from "more than 5 m"), 2.4 m walls (est)
PITCH = CH + WT                             # 7.6
HW = (N * CH + (N + 1) * WT) / 2            # 35.4 half width
YF, YB = 22.0, -24.0                        # front face, deepest back point (halls 30 to 40 m long)
Z1, Z2 = 7.0, 14.5                          # lower storey top, roof of the upper storey (est)
WALL_T = 1.0                                # the niched facing layer
OFF = (0.0, (YF + YB) / 2)


def outline(grow=0.0):
    """The footprint: straight front, curved east flank and back (the page: a curved back wall and eastern wall)."""
    g = grow
    pts = [(-HW - g, YF + g), (HW + g, YF + g), (HW + g, 5.0)]
    cx, cy, rx, ry = HW - 24.0, 5.0, 24.0, 29.0     # quarter ellipse from the east flank round to the back
    for i in range(1, 7):
        a = (math.pi / 2) * i / 6
        pts.append((cx + (rx + g) * math.cos(a), cy - (ry + g) * math.sin(a)))
    pts += [(-12.0, YB - 0.8 - g), (-HW - g, YB + 1.6 - g)]   # slightly bowed back wall
    return pts


def ext(s, pts, z0, z1, mat, cap=None):
    """A closed prism of the (convex) outline `pts` between z0 and z1."""
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
        s.poly([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], (mx, my, 0), mat)
    s.poly([(p[0], p[1], z1) for p in pts], (0, 0, 1), cap or mat)
    s.poly([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)


def notches(storey):
    out = []
    for i in range(N):
        xc = (i - (N - 1) / 2) * PITCH
        rect = (i % 2 == 0)
        if storey == 1:     # lower: rectangular and semicircular niches alternate
            w, spring = 4.4, (5.4 if rect else 3.6)
        else:               # upper: the big ventilation openings in the niches
            w, spring = 3.2, (4.4 if rect else 3.2)
        out.append((xc - w / 2, xc + w / 2, spring, not rect))
    return out


def build_L0():
    s = Sink(off=OFF)
    ext(s, outline(0.5), -1.0, 0.0, 'tufa')                       # footing slab: its top at Z = 0 is the footprint
    ext(s, outline(0.0), -6.0, Z2 - 0.1, 'brick')                 # the mass, its skirt buried
    ext(s, [(x * 0.97, (y - OFF[1]) * 0.97 + OFF[1]) for x, y in outline(0.0)], Z2 - 0.2, Z2 + 0.2, 'sand')   # earth over the vaults
    # the niched front: a facing wall in two storeys, in front of the mass
    wall(s, -HW, HW, 0.0, Z1, notches(1), YF - WALL_T, YF, 'brick', axis='x')
    wall(s, -HW, HW, Z1 + 0.1, Z2, notches(2), YF - WALL_T, YF, 'brick', axis='x')
    s.gbox(-HW - 0.3, HW + 0.3, YF - 0.3, YF + 0.45, Z1 - 0.5, Z1 + 0.1, 'travertine')     # string course
    s.gbox(-HW - 0.3, HW + 0.3, YF - 0.5, YF + 0.5, Z2 - 0.1, Z2 + 0.55, 'travertine')    # cornice
    # buttresses on the west flank, one per wall between halls
    for k in range(-4, 5):
        y = k * 4.6 - 1.0
        s.gbox(-HW - 1.0, -HW, y - 0.6, y + 0.6, -1.0, Z2 - 1.5, 'brick')
    # the straight front wall ends in two corner piers
    for sx in (-1, 1):
        s.gbox(sx * HW - 1.1, sx * HW + 1.1, YF - 0.2, YF + 1.0, -1.0, Z2 + 0.55, 'travertine')
    return s


def build_L1():
    s = Sink(off=OFF)
    ext(s, outline(0.5), -1.0, 0.0, 'tufa')
    ext(s, outline(0.0), -6.0, Z2, 'brick')
    s.gbox(-HW - 0.3, HW + 0.3, YF - 0.5, YF + 0.5, Z2 - 0.1, Z2 + 0.55, 'travertine')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 10000, NAME + '_L1': 1000})
