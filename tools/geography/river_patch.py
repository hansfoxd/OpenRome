#!/usr/bin/env python3
"""Close the holes in the Tiber: places inside the open river that the modern outline left as land.

Run after relief_ground.py, from this folder:   python3 river_patch.py ../..   and then node tools/ground.js --write

Each patch adds one open river polygon over the hole and cuts the heightfield cells under it down to the river bed (3.0 m,
as build.py cuts the bed). Logged in `controls`; a patch that is there already is left alone, so a second run changes
nothing. build.py does not know about them: a rebuild from the DEM must be followed by this script (the DEM inputs are not
in the repository).
"""
import json, os, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else '../..'
CITY = os.path.join(ROOT, 'data', 'city')
BASE = os.path.join(ROOT, 'tools', 'ground', 'base.js')  # the ground with nothing built on it
BED = 3.0
PATCHES = [
    dict(id='wat-0029', name='Close the Tiber hole at the Pons Aemilius (wat-0029)', margin=5,
         poly=[[-452, 360], [-400, 360], [-400, 396], [-452, 396]],
         where='The Tiber beside the Pons Aemilius.',
         why='The outline of reach wat-0017 has a notch beside the Pons Aemilius whose inside stayed land and showed as an island under the bridge.'),
    dict(id='wat-0030', name='Close the Tiber holes at the Ponte Sisto (wat-0030)', margin=1,
         poly=[[-1180, 58], [-1130, 7], [-1112, 25], [-1167, 80]],
         where='The Tiber below the Pons Agrippae.',
         why='The modern outline leaves out the three piers of the Ponte Sisto (1479), which stood as small islands in the ancient river.'),
    dict(id='wat-0031', name='Close the Tiber holes at the modern Ponte Sublicio (wat-0031)', margin=1,
         poly=[[-782, 1024], [-749, 1055], [-775, 1080], [-805, 1048]],
         where='The Tiber at the upper end of the Emporium.',
         why='The modern outline leaves out the two piers of the Ponte Sublicio of 1918, which stood as small islands in the ancient river.'),
    dict(id='wat-0032', name='Shorten the Tiber Island, north side (wat-0032)', margin=1,
         poly=[[-862, 172], [-662, 149], [-684, 189], [-862, 197]],
         where='The Tiber above the Tiber Island.',
         why='The modern outline has a long tail on the island: 420 m from end to end against about 270 m today. The land beyond the point is taken away.'),
    dict(id='wat-0033', name='Shorten the Tiber Island, south side (wat-0033)', margin=1,
         poly=[[-862, 186], [-684, 189], [-641, 254], [-690, 245], [-862, 206]],
         where='The Tiber above the Tiber Island.',
         why='The other half of the same cut.'),
]


def read(name):
    s = open(BASE if name == 'terrain' else os.path.join(CITY, name + '.js'), encoding='utf-8').read()
    return s, json.loads(s[s.index('(', s.index('define')) + 1:s.rindex(')')].split(',', 1)[1])


def dist_inside(x, z, poly):
    """Metres from (x, z) to the edge of the convex polygon, negative outside."""
    best, sign = 1e9, 0
    n = len(poly)
    area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n))
    for i in range(n):
        (ax, az), (bx, bz) = poly[i], poly[(i + 1) % n]
        l = ((bx - ax) ** 2 + (bz - az) ** 2) ** 0.5
        best = min(best, ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l * (1 if area > 0 else -1))
    return best


ts, terrain = read('terrain')
ws = open(os.path.join(CITY, 'waters.js'), encoding='utf-8').read().rstrip()
done = {c['name'] for c in terrain['controls']}
cols, cell, ox, oz = terrain['cols'], terrain['cellSize'], terrain['originX'], terrain['originZ']
h, dirty, wet = terrain['heights'], False, False
for P in PATCHES:
    poly = P['poly']
    if P['name'] not in done:
        n, m = 0, P['margin']
        xs, zs = [p[0] for p in poly], [p[1] for p in poly]
        for j in range(int((min(zs) - m - oz) // cell), int((max(zs) + m - oz) // cell) + 2):
            for i in range(int((min(xs) - m - ox) // cell), int((max(xs) + m - ox) // cell) + 2):
                k = j * cols + i
                if dist_inside(ox + i * cell, oz + j * cell, poly) >= -m and h[k] > BED:
                    h[k] = BED
                    n += 1
        terrain['controls'].append({'name': P['name'], 'kind': 'level', 'at': [round(sum(xs) / len(xs)), round(sum(zs) / len(zs))], 'change': -3,
                                    'sourceIds': ['src-0005'], 'notes': '%s %d cells cut to the bed (3.0 m).' % (P['why'], n)})
        dirty = True
        print(P['id'], 'cells cut', n)
    if '"%s"' % P['id'] not in ws:
        rec = {"id": P['id'], "polygon": poly, "name": "Tiberis", "type": "river", "state": "open", "surface": 6.0, "category": "water",
               "description": P['where'], "grade": "C", "sourceIds": ["src-0002"],
               "notes": "Patch over a hole in the outline (tools/geography/river_patch.py); the outline is the modern channel."}
        ws = ws[:-3].rstrip()
        ws += ('' if ws.endswith(',') else ',') + '\n' + json.dumps(rec, separators=(',', ':')) + '\n]);'
        wet = True
if dirty:
    open(BASE, 'w', encoding='utf-8').write('Rome.data.define("terrain", %s);\n' % json.dumps(terrain, ensure_ascii=False, separators=(',', ':')))
if wet:
    open(os.path.join(CITY, 'waters.js'), 'w', encoding='utf-8').write(ws + '\n')
if not dirty and not wet:
    print('already applied')
