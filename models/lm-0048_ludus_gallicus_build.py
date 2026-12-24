"""lm-0048 Ludus Gallicus.

    blender --background --factory-startup --python models/lm-0048_ludus_gallicus_build.py

Builds lm-0048_ludus_gallicus_L0 and _L1 in collection `export`, saves the .blend and exports the .glb next
to this script. The shared builder is models/ludus_common.py. Origin: block centre at court-floor level.
Form inferred (grade D): the same school type as the Dacicus, a little smaller.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import ludus_common as lc

NAME = 'lm-0048_ludus_gallicus'
P = dict(
    ax=15.0, ay=10.0,            # arena 30 x 20 m (est)
    rows=5, dx=1.0, dy=0.65,     # five rows, cavea 40 x 26.5 (half-axes 20, 13.25)
    rise_total=1.46,             # the top row 4 cm under the court floor, whose rim laps over it
    portico=3.5,
    cell_ew=5.0, cell_ns=7.0,
    col_pitch=3.0, per_x=8, per_y=7,
    gate=(0.0, 4.0), side_gate=(-15.0, 2.0), passage_y=None, fountain=(4.0, 3.5),
)

if __name__ == '__main__':
    lc.run(NAME, P, HERE)
