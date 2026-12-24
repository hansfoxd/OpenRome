"""What stands in a public hall, and who is there: for the builds of the Curia, the Basilicas of the Forum and the Rostra.

Not a build script. The solids go through lm_cella, so they work with the Sink of lm_common (`poly`) and with the ones of the
older scripts (`add`). `Hall` gathers the lamps, the ways and the places of the people in the frame a script is written in, and
writes them as models/<name>_inside.json, which tools/models/convert.py adds to data/interiors/<name>.js (world/interiors.js and
world/bathers.js say what the entries mean). Furniture and numbers of people are estimates everywhere (grade D).
"""
import json
import math
import os

import lm_cella as CE

SEAT = 0.46       # height of a seat over the feet, as render/crowd.js bends the seated


def lampstand(s, x, y, z, h=1.7):
    """A bronze candelabrum. The game adds the flame (Hall.lamp)."""
    CE.drum(s, x, y, 0.2, 0.06, z, z + 0.14, 'bronze_dark', 6)
    CE.drum(s, x, y, 0.03, 0.025, z + 0.1, z + h - 0.05, 'bronze_dark', 6)
    CE.drum(s, x, y, 0.05, 0.14, z + h - 0.08, z + h, 'bronze_dark', 6)


def bench(s, x0, x1, y0, y1, z, mat='timber'):
    """A plain bench: a board on two trestles, along its longer side."""
    CE.box(s, x0, x1, y0, y1, z + SEAT - 0.07, z + SEAT, mat)
    along = x1 - x0 > y1 - y0
    for k in (0.12, 0.88):
        if along:
            x = x0 + (x1 - x0) * k
            CE.box(s, x - 0.04, x + 0.04, y0 + 0.04, y1 - 0.04, z - 0.01, z + SEAT - 0.05, mat)
        else:
            y = y0 + (y1 - y0) * k
            CE.box(s, x0 + 0.04, x1 - 0.04, y - 0.04, y + 0.04, z - 0.01, z + SEAT - 0.05, mat)


def table(s, x0, x1, y0, y1, z, mat='timber', top=None, h=0.78):
    """A table: a board on two solid ends."""
    CE.box(s, x0, x1, y0, y1, z + h - 0.06, z + h, top or mat)
    for k in (0.1, 0.9):
        if x1 - x0 > y1 - y0:
            x = x0 + (x1 - x0) * k
            CE.box(s, x - 0.05, x + 0.05, y0 + 0.06, y1 - 0.06, z - 0.01, z + h - 0.04, mat)
        else:
            y = y0 + (y1 - y0) * k
            CE.box(s, x0 + 0.06, x1 - 0.06, y - 0.05, y + 0.05, z - 0.01, z + h - 0.04, mat)


def chest(s, x0, x1, y0, y1, z, h=0.7):
    """A strongbox bound with bronze (arca)."""
    CE.box(s, x0, x1, y0, y1, z - 0.01, z + h, 'timber')
    CE.box(s, x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, z + h - 0.12, z + h + 0.05, 'bronze_dark')
    for k in (0.2, 0.8):
        x = x0 + (x1 - x0) * k
        CE.box(s, x - 0.05, x + 0.05, y0 - 0.02, y1 + 0.02, z, z + h, 'bronze_dark')


class Hall:
    """Lamps, ways and places. Everything is given in the script's own frame and written `off` further on (x, y)."""

    def __init__(self, off=(0.0, 0.0)):
        self.off = off
        self.lamps, self.nodes, self.links, self.spots, self.doors = [], {}, [], [], []

    def _at(self, x, y, z):
        return [round(x + self.off[0], 2), round(y + self.off[1], 2), round(z, 2)]

    def lamp(self, x, y, z, glow=2.0, dusk=False):
        self.lamps.append([*self._at(x, y, z), glow] + ([1] if dusk else []))

    def stand(self, s, x, y, z, h=1.7, glow=2.0):
        lampstand(s, x, y, z, h)
        self.lamp(x, y, z + h + 0.06, glow)

    def node(self, name, x, y, z, *to, door=False):
        """A way point, linked to the ones named `to`."""
        self.nodes[name] = self._at(x, y, z)
        self.links += [[name, t] for t in to]
        if door:
            self.doors.append(name)
        return name

    def spot(self, kind, node, x, y, z, head, talk, **more):
        """A place to `stand` or `sit`, looking to `head` (0: +Y, 90: +X). `keep` 1: whoever is there keeps the place, and it is filled first."""
        self.spots.append(dict(k=kind, n=node, p=self._at(x, y, z), h=round(head) % 360, w=0, t=talk, **more))

    def group(self, node, x, y, z, n, talk, r=0.75, turn=0.0):
        """`n` places round a point, facing each other."""
        for i in range(n):
            a = 2 * math.pi * i / n + turn
            self.spot('stand', node, x + r * math.sin(a), y + r * math.cos(a), z, math.degrees(a) + 180, talk)

    def people(self, folk, called, hours, guests, women=0.0, **more):
        known = {k for k in self.nodes}
        bad = [l for l in self.links if not known.issuperset(l)] + [p['n'] for p in self.spots if p['n'] not in known]
        assert not bad, 'no such way point: %s' % bad[:5]
        assert max(n for _, n in guests) <= len(self.spots), 'more people than places'
        return dict(nodes=self.nodes, links=self.links, spots=self.spots, doors=self.doors, tavern=1, folk=folk, called=called,
                    hours=hours, guests=guests, women=women, **more)


def write_json(here, name, hall, people):
    with open(os.path.join(here, name + '_inside.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(lamps=hall.lamps, people=people), f, separators=(',', ':'))


def write_people(here, name, people):
    """For a model without rooms (`PEOPLED` in world/interiors.js): the data script itself."""
    with open(os.path.join(os.path.dirname(here), 'data', 'interiors', name + '.js'), 'w', encoding='utf-8') as f:
        f.write('// Written by the build script of the model. Do not edit. Loaded on demand (src/world/interiors.js).\n')
        f.write('Rome.data.define("interior/%s", %s);\n' % (name, json.dumps(dict(id=name, parts=[], people=people), separators=(',', ':'))))
