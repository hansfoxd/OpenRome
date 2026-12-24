"""lm-0041 Ludus Matutinus.

    blender --background --factory-startup --python models/lm-0041_ludus_matutinus_build.py

Builds lm-0041_ludus_matutinus_L0 and _L1 in collection `export`, saves the .blend and exports the .glb next
to this script. The shared builder is models/ludus_common.py. Origin: block centre at court-floor level.
Form is inferred (grade D): a smaller copy of the Magnus type.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import ludus_common as lc

NAME = 'lm-0041_ludus_matutinus'
P = dict(
    ax=20.0, ay=13.5,            # arena 40 x 27 m (est)
    rows=6, dx=1.0, dy=0.65,     # six rows, cavea 26 x 17.4 (half-axes)
    rise_total=1.8,              # 0.3 m a row
    portico=3.5,
    cell_ew=5.0, cell_ns=9.0,
    col_pitch=3.0, per_x=10, per_y=8,
    gate=(0.0, 4.0), side_gate=(-20.0, 2.0), passage_y=None, fountain=(5.0, 4.0),
)

if __name__ == '__main__':
    lc.run(NAME, P, HERE)
