"""lm-0145 Aedes Minervae Aventinensis: the temple of Minerva on the Aventine, rebuilt by Augustus, where the guilds, the writers and
the actors met, as in AD 210.

    blender --background --factory-startup --python models/lm-0145_aedes_minervae_build.py

Builds lm-0145_aedes_minervae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the paved plot (Z = 0). +Y is the front.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import lm_common as C
import lm_cella as cella
import lm_figures as G
import lm_forum_common as F
from lm_common import Sink, Turned

NAME = 'lm-0145_aedes_minervae'
HX, YF, YB = 11.0, 26.0, -26.0
STONE, WHITE = 'travertine', 'marble'
P, N, M, D, H, TOP = 3.0, 6, 13, 0.95, 8.4, 2.1
CX, Y0 = P * (N - 1) / 2, 12.6
Y1 = Y0 - P * (M - 1)
T = dict(px=CX + 1.2, yf=Y0 + 1.1, yb=Y1 - 1.1, ptop=TOP, nf=N, ns=M, cx=CX, y_cf=Y0, y_cb=Y1, d=D, h=H, cella=(CX - P + 0.1, Y1 + P * 2 - 0.4, Y0 - P * 2), stair=6.0, steps=7, tread=0.36, rise=4.0,
         ent=(0.8, 0.7, 0.8), door=(2.2, 5.6), base_mat=STONE, rear=True, image=None)


def build(fine=True):
    s = Sink()
    s.box(-HX, HX, YB, YF, -1.2, 0.0, STONE)
    if not fine:
        F.temple_l1(s, T['px'], T['yf'], T['yb'], TOP, CX, Y0, Y1, H, T['rise'], stair=6.0, ent=2.3)
        return s
    F.temple(s, **T)
    y = T['cella'][1] + 2.6
    s.box(-1.2, 1.2, y - 1.1, y + 1.1, TOP, TOP + 1.4, WHITE)
    G.minerva(Turned(s, 0, y, 0), TOP + 1.38, 1.9, 'bronze_gilt')
    s.box(-1.8, 1.8, 20.4, 22.6, -0.1, 0.35, STONE)                              # the altar
    s.box(-1.2, 1.2, 20.9, 22.1, 0.3, 1.5, WHITE)
    s.box(-1.35, 1.35, 20.75, 22.25, 1.45, 1.65, WHITE)
    for sx in (-1, 1):                                                          # two writers of comedies: Livius Andronicus and Plautus (est)
        s.box(sx * 8.6 - 0.6, sx * 8.6 + 0.6, 20.8, 22.0, -0.1, 1.5, WHITE)
        cella.figure(Turned(s, sx * 8.6, 21.4, -12 * sx), 0, 0, 1.48, 2.0, 'bronze_gilt')
    return s


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build(), NAME + '_L1': build(False)}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 20000, NAME + '_L1': 1500})
