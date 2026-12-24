"""lm-0047 Ludus Dacicus.

    blender --background --factory-startup --python models/lm-0047_ludus_dacicus_build.py

Builds lm-0047_ludus_dacicus_L0 and _L1 in collection `export`, saves the .blend and exports the .glb next
to this script. The shared builder is models/ludus_common.py. Origin: block centre at court-floor level.
Form from the Marble Plan type (grade C for the type, D for size): a smaller Magnus, porticoed court with an oval cavea.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import ludus_common as lc

NAME = 'lm-0047_ludus_dacicus'
P = dict(
    ax=17.0, ay=11.5,            # arena 34 x 23 m (est)
    rows=5, dx=1.0, dy=0.65,     # five rows, cavea 44 x 29.5 (half-axes 22, 14.75)
    rise_total=1.46,             # 0.29 m a row; the top one 4 cm under the court floor, whose rim laps over it
    portico=3.5,
    cell_ew=5.0, cell_ns=8.0,
    col_pitch=3.0, per_x=9, per_y=8,
    gate=(0.0, 4.0), side_gate=(-17.0, 2.0), passage_y=None, fountain=(4.0, 3.5),
)

if __name__ == '__main__':
    lc.run(NAME, P, HERE)
