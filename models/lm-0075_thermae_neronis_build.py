"""lm-0075 Thermae Neronis (Baths of Nero), with halls one can walk through: built 62 to 64, the first baths with all their halls
on one axis, as in AD 211, before Alexander Severus rebuilt them.

    blender --background --factory-startup --python models/lm-0075_thermae_neronis_build.py

Builds lm-0075_thermae_neronis_L0, _L1, _inside and _rooms, the .blend, the .glb and _inside.json. The block is lm_thermae.py.
Origin: the middle of the floor slab on the ground (Z = 0). +Y is the north front with the open pool; the hot side is south.
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import lm_halls as H
import lm_thermae as B
import MT_thermae_titi_build as T

NAME = 'lm-0075_thermae_neronis'
HX, HY = 95.0, 60.0          # 190 by 120 m (Wikipedia)


class Nero(B.Plan):
    x1 = 93.0
    portico = True
    outer, court = 'stucco_white', 'painted_red'
    order, order2, stone, inlay = 'granite', 'marble_pavonazzetto', 'marble_cipollino', 'painted_red'
    bathers, clothed = 50, 14


def slab(s):
    H.box(s, -HX, HX, -HY, HY, -1.6, 0.0, 'travertine', 'fklr')
    H.flat(s, -HX, HX, -HY, HY, 0.0, 'travertine_paving')


def shell(s):
    slab(s)
    B.shell(s, Nero)
    B.beds(s, [(sx * a if sx > 0 else -b, sx * b if sx > 0 else -a, y0, y1) for sx in (-1, 1) for a, b in ((52.0, 69.0), (74.0, 91.0)) for y0, y1 in ((-57.0, -32.5), (-20.0, -4.0))])
    B.beds(s, [(20.0, 44.0, -57.0, -46.0), (-44.0, -20.0, -57.0, -46.0)])


def far(s):
    slab(s)
    B.far(s, Nero)


if __name__ == '__main__':
    T.build(NAME, dict(_L0=shell, _L1=far, _inside=lambda s: B.inside(s, Nero), _rooms=lambda s: B.rooms(s, Nero)), lambda: (*B.lights(Nero), B.people(Nero)))
