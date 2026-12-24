"""lm-0040 Ludus Magnus.

    blender --background --factory-startup --python models/lm-0040_ludus_magnus_build.py

Builds lm-0040_ludus_magnus_L0 and _L1 in collection `export`, saves the .blend and exports the .glb next
to this script. The shared builder is models/ludus_common.py. Origin: block centre at court-floor level.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import ludus_common as lc

NAME = 'lm-0040_ludus_magnus'
P = dict(
    ax=31.5, ay=21.0,            # arena 63 x 42 m (Wikipedia, Ludus Magnus)
    rows=9, dx=1.0, dy=0.5,      # nine gradus, so the cavea reaches 40.5 x 25.5 (half-axes)
    rise_total=2.75,             # cavea base raised 2.75 m above the arena floor (Stanford fr. 6bcdf)
    portico=4.0,                 # two-storey colonnade (est)
    cell_ew=6.0, cell_ns=12.0,   # cells at the ends; cells plus shops on the long sides (est)
    col_pitch=3.0, per_x=14, per_y=10,
    gate=(0.0, 5.0), side_gate=(-30.0, 2.4), passage_y=30.0, fountain=(7.0, 5.0),
    low=(2, 7),                  # the street is 0.4 m lower at the narrow entrance and 1.8 m lower at the west door
)

if __name__ == '__main__':
    lc.run(NAME, P, HERE)
