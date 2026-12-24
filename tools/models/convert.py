"""Turns a Blender .glb into a data script the game can load from file://.

    python3 tools/models/convert.py models/M14_colosseum.glb

writes data/models/M14_colosseum.js. Run it again whenever the .glb is
rebuilt, and commit the two together. Standard library only, but see the
ambient occlusion below, which wants Blender.

The .glb must follow the Blender design rules: one mesh object per level or
part, named <id>_<name>[_L<level>] or <id>_<part>[_<cm>], no node transforms
(rotation and scale applied), the game's axes (+X east, +Y up, -Z north), and
every face given a material pal_<key> where <key> is in src/render/palette.js.
Anything else stops the conversion with a message.

Mesh check and repair (see "Modelling checklist" in the design). Every
object is welded by position and its triangles are checked, per connected
shell, for: consistent winding (each edge used once in each direction), outward
orientation (a closed shell with negative volume is inside out), open edges,
edges shared by more than two faces, degenerate triangles, duplicate or
back-to-back coincident triangles, and tiny slivers. A shell that is closed but
wound inconsistently or inside out is repaired in the output and reported as
REPAIRED, so the game never sees it; fix the Blender source too (select all,
Mesh > Normals > Recalculate Outside). Degenerate and duplicate triangles are removed. A shell whose winding cannot be
made consistent stops the conversion with the report. Open edges (a box built
without its bottom is normal) and edges shared by solids that touch are listed
as notes and warnings; `--strict` turns REPAIRED and open edges (except on
`_surf` parts or with `--allow-open`) into failures, for use when a build script
should already export clean meshes. The full report goes to
models/<name>_check.txt.

The script holds no colours. It keeps each material's palette key, and the
game takes the colour from the palette when it builds a chunk.

Ambient occlusion. The game has no global illumination, so the converter
bakes how open to the sky each corner of each triangle is: from every corner
it casts rays over the hemisphere of the face and counts how many meet the
model within a few metres (a monument also stands on the ground, which shuts
off what looks down). Corners in creases, under arches and behind columns come
out dark, and the game dims the light of the sky there. The rays are cast with
Blender's BVH (mathutils), so when run with plain python3 the script starts
itself again inside `blender -b`. Without Blender on the PATH, or with
`--no-ao`, the model is written without occlusion and the game lights it evenly.

Rooms. An object `<name>_rooms` holds boxes round the rooms one can enter. It is not written out; the occlusion inside
the boxes is lifted (ROOM_LIGHT), since light through a door and from lamps is not baked.

Interiors. An object `<name>_inside` holds what stands in the rooms. It is written to data/interiors/<name>.js as
Rome.data.define("interior/<name>", ...), with what models/<name>_inside.json adds (lamps, steam, people), and the game
loads that file only when one comes near (src/world/interiors.js). In such a model the faces inside the rooms are entries
of their own with `room: 1`, which the game lights as a hall and not as a street (MARK.hall in src/world/shoplife.js).

Layouts. What models/<name>_layout.json holds is added to the model's data as `layout`: where the repeated buildings of a
camp stand (src/world/camps.js). The model's build script writes it.

Output: Rome.data.define("model/<file name>", { id, parts: { <object name
without the file name>: [ { key, positions, indices, triangles } ] } }).
Each entry is one palette key of one object. `positions` is base64 of
little-endian Int16 x, y, z in centimetres (so a model reaches at most
327 m from its origin), and `indices` base64 of little-endian Uint16, three
per triangle. `ao`, when present, is base64 of one byte per index: the
occlusion of that corner, 0 (shut in) to 255 (open). A monument's parts are
its levels, "L0" and "L1".
"""
import base64
import json
import math
import os
import re
import shutil
import struct
import subprocess
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FLOAT, U8, U16, U32 = 5126, 5121, 5123, 5125
COMPONENT = {FLOAT: ('f', 4), U8: ('B', 1), U16: ('H', 2), U32: ('I', 4)}
WIDTH = {'SCALAR': 1, 'VEC3': 3}


def fail(msg):
    sys.stderr.write('convert.py: ' + msg + '\n')
    sys.stderr.flush()
    sys.exit(1)


def palette_keys():
    text = open(os.path.join(ROOT, 'src', 'render', 'palette.js'), encoding='utf-8').read()
    return set(re.findall(r'^\s*(\w+)\s*:\s*0x[0-9a-fA-F]+', text, re.M))


def read_glb(path):
    data = open(path, 'rb').read()
    magic, version, _ = struct.unpack_from('<III', data, 0)
    if magic != 0x46546C67 or version != 2:
        fail(path + ' is not a glTF 2 binary file')
    pos, doc, binary = 12, None, b''
    while pos < len(data):
        length, kind = struct.unpack_from('<II', data, pos)
        chunk = data[pos + 8:pos + 8 + length]
        if kind == 0x4E4F534A:
            doc = json.loads(chunk)
        elif kind == 0x004E4942:
            binary = chunk
        pos += 8 + length
    return doc, binary


def accessor(doc, binary, index):
    acc = doc['accessors'][index]
    view = doc['bufferViews'][acc['bufferView']]
    fmt, size = COMPONENT[acc['componentType']]
    width = WIDTH[acc['type']]
    stride = view.get('byteStride') or size * width
    start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    out = []
    for i in range(acc['count']):
        out.extend(struct.unpack_from('<' + fmt * width, binary, start + i * stride))
    return out


# ---------------------------------------------------------------- mesh check

SLIVER = 1e-4  # triangle area in m2 under which a face is reported as a sliver


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def check_mesh(pos_cm, idx, tags):
    """Checks and repairs one object's triangles.

    pos_cm: flat list of integer centimetres; idx: flat triangle corner list;
    tags: one value per triangle (its material entry). Returns (points, tris,
    report): welded points, [(tag, a, b, c)] with the repaired winding, and a
    dict of message lists: repaired, errors, warnings.
    """
    rep = {'repaired': [], 'errors': [], 'open': [], 'warnings': []}
    weld, vid = {}, []
    for i in range(len(pos_cm) // 3):
        key = tuple(pos_cm[i * 3:i * 3 + 3])
        vid.append(weld.setdefault(key, len(weld)))
    pts = [None] * len(weld)
    for key, v in weld.items():
        pts[v] = key
    tris = [(vid[idx[k]], vid[idx[k + 1]], vid[idx[k + 2]]) for k in range(0, len(idx), 3)]
    keep, seen, ktag = [], {}, []
    for n, t in enumerate(tris):
        a, b, c = (pts[v] for v in t)
        area = 0.5 * math.sqrt(dot(cross(sub(b, a), sub(c, a)), cross(sub(b, a), sub(c, a)))) / 10000.0
        if len(set(t)) < 3 or area == 0:
            rep['repaired'].append('removed degenerate triangle (zero area) at %s' % fmt(a))
            continue
        if area < SLIVER:
            rep['warnings'].append('sliver triangle (%.1f cm2) at %s' % (area * 10000, fmt(a)))
        same = tuple(sorted(t))
        if same in seen:
            if seen[same] == t or rotate_eq(seen[same], t):
                rep['repaired'].append('removed duplicate triangle at %s' % fmt(a))
                continue
            rep['warnings'].append('two triangles back to back at %s (hidden contact face; harmless, remove in Blender)' % fmt(a))
            seen[same] = t
        seen[same] = t
        keep.append(t)
        ktag.append(tags[n])
    tris, tags = keep, ktag

    # Edge use: undirected edge -> list of (triangle, direction).
    edges = {}
    for n, t in enumerate(tris):
        for i in range(3):
            u, v = t[i], t[(i + 1) % 3]
            edges.setdefault((min(u, v), max(u, v)), []).append((n, 1 if u < v else -1))
    nonman = [e for e, l in edges.items() if len(l) > 2]
    for e in nonman[:5]:
        rep['warnings'].append('edge shared by %d faces (solids touching along an edge) at %s' % (len(edges[e]), fmt(pts[e[0]])))
    if len(nonman) > 5:
        rep['warnings'].append('... and %d more edges shared by more than two faces' % (len(nonman) - 5))

    # Shells: triangles connected through edges used by exactly two faces.
    adj = [[] for _ in tris]
    for e, l in edges.items():
        if len(l) == 2:
            (n1, d1), (n2, d2) = l
            adj[n1].append((n2, d1 == d2))  # same direction -> one of them is flipped
            adj[n2].append((n1, d1 == d2))
    shell, flip = [-1] * len(tris), [False] * len(tris)
    shells = 0
    conflict = set()
    for s0 in range(len(tris)):
        if shell[s0] >= 0:
            continue
        shell[s0] = shells
        stack = [s0]
        while stack:
            n = stack.pop()
            for m, need in adj[n]:
                want = flip[n] != need
                if shell[m] < 0:
                    shell[m], flip[m] = shells, want
                    stack.append(m)
                elif flip[m] != want:
                    conflict.add(shells)  # cannot be oriented (Moebius-like or bad topology)
        shells += 1
    open_edges = {}
    for e, l in edges.items():
        if len(l) == 1:
            open_edges.setdefault(shell[l[0][0]], []).append(e)
    for s in range(shells):
        members = [n for n in range(len(tris)) if shell[n] == s]
        if s in conflict:
            rep['errors'].append('shell %d (%d faces) has winding that cannot be made consistent' % (s, len(members)))
            continue
        nflip = sum(1 for n in members if flip[n])
        # Volume with the proposed orientation, to choose which of the two orientations is outward.
        vol = 0.0
        for n in members:
            a, b, c = (pts[v] for v in tris[n])
            if flip[n]:
                b, c = c, b
            vol += dot(a, cross(b, c)) / 6.0
        closed = s not in open_edges
        where = fmt(pts[tris[members[0]][0]])
        if closed:
            inside_out = vol < 0
            if nflip or inside_out:
                # Choose the orientation with positive volume.
                if inside_out:
                    flip = [(not f) if shell[n] == s else f for n, f in enumerate(flip)]
                what = []
                if nflip and nflip != len(members):
                    what.append('%d of %d faces wound against their neighbours' % (min(nflip, len(members) - nflip) if not inside_out else nflip, len(members)))
                if inside_out:
                    what.append('normals pointed inward')
                rep['repaired'].append('closed shell at %s (%d faces): %s' % (where, len(members), ', '.join(what) or 'flipped'))
        else:
            # Open shell: winding made consistent, but outward cannot be known from volume.
            if nflip and nflip != len(members):
                rep['repaired'].append('open shell at %s (%d faces): %d faces wound against their neighbours; '
                                       'side chosen from the majority, check it' % (where, len(members), min(nflip, len(members) - nflip)))
                if nflip > len(members) / 2:
                    flip = [(not f) if shell[n] == s else f for n, f in enumerate(flip)]
            rep['open'].append(len(open_edges[s]))
    out = []
    for n, t in enumerate(tris):
        a, b, c = t
        if flip[n]:
            b, c = c, b
        out.append((tags[n], a, b, c))
    return pts, out, rep


def rotate_eq(a, b):
    return a == b or a == (b[1], b[2], b[0]) or a == (b[2], b[0], b[1])


def fmt(p):
    return '(%.2f, %.2f, %.2f) m' % (p[0] / 100.0, p[1] / 100.0, p[2] / 100.0)


# ---------------------------------------------------------- ambient occlusion

AO_REACH = 5.0  # metres: geometry further off than this does not darken a corner
AO_RAYS = 32  # rays per corner
AO_FLOOR = 0.12  # no corner goes quite black
ROOM_LIGHT = 0.6  # the darkest corner of a room marked with an object `<name>_rooms` (models/lm_cella.py)
AO_COVERED = AO_RAYS // 4  # a corner from which this many rays meet a face from behind lies inside another solid
AO_BURIED = 0.5  # such a corner of a face that comes out of the solid nowhere near: the visible part runs into a crease there


def bvh():
    """Blender's BVH tree class, or None outside Blender."""
    try:
        from mathutils.bvhtree import BVHTree
        return BVHTree
    except ImportError:
        return None


def hemisphere(n):
    """AO_RAYS directions round unit normal n, cosine weighted, the same for every corner."""
    t = cross(n, (0.0, 1.0, 0.0) if abs(n[1]) < 0.9 else (1.0, 0.0, 0.0))
    l = math.sqrt(dot(t, t))
    t = (t[0] / l, t[1] / l, t[2] / l)
    b = cross(n, t)
    out = []
    for i in range(AO_RAYS):
        u = (i + 0.5) / AO_RAYS
        phi = i * 2.399963229728653  # golden angle
        r, z = math.sqrt(u), math.sqrt(1.0 - u)
        x, y = r * math.cos(phi), r * math.sin(phi)
        out.append((t[0] * x + b[0] * y + n[0] * z, t[1] * x + b[1] * y + n[1] * z, t[2] * x + b[2] * y + n[2] * z))
    return out


def room_boxes(doc, binary, mesh):
    """The boxes of an object `<name>_rooms`: one per connected piece, as (min corner, max corner) in cm."""
    boxes = []
    for prim in mesh['primitives']:
        pos = accessor(doc, binary, prim['attributes']['POSITION'])
        idx = accessor(doc, binary, prim['indices'])
        at = lambda i: tuple(int(round(v * 100)) for v in pos[i * 3:i * 3 + 3])
        parent = {}

        def find(a):
            parent.setdefault(a, a)
            while parent[a] != a:
                a = parent[a]
            return a
        for k in range(0, len(idx), 3):
            a, b, c = (find(at(i)) for i in idx[k:k + 3])
            parent[b] = a
            parent[find(c)] = find(a)
        groups = {}
        for p in list(parent):
            groups.setdefault(find(p), []).append(p)
        boxes += [(tuple(min(p[i] for p in g) for i in range(3)), tuple(max(p[i] for p in g) for i in range(3))) for g in groups.values()]
    return boxes


def in_rooms(pts, tris, boxes):
    """For every triangle, whether its middle lies in a room box."""
    out = []
    for _, a, b, c in tris:
        m = [(pts[a][i] + pts[b][i] + pts[c][i]) / 3 for i in range(3)]
        out.append(any(all(lo[i] <= m[i] <= hi[i] for i in range(3)) for lo, hi in boxes))
    return out


def lift_rooms(ao, room):
    """A room gets its light from the door and from lamps, which the bake does not see: it would come out black. Inside a
    room box the occlusion runs from ROOM_LIGHT up instead of from AO_FLOOR."""
    for n, inside in enumerate(room):
        if inside:
            ao[n] = tuple(int(round(255 * ROOM_LIGHT + v * (1 - ROOM_LIGHT))) for v in ao[n])


def bake_ao(BVHTree, pts, tris, ground):
    """Occlusion of every corner of tris [(tag, a, b, c)] over points pts (cm): a list of (ao_a, ao_b, ao_c), 0 to 255.

    Corners that share a point and a facing share a value, so the shading runs
    unbroken over the triangles of one flat face. A corner that lies inside
    another solid (a wall that runs in behind a corner pier, a plinth and a
    cornice) is not seen itself, so it takes the value of the place where the
    face comes out: measured at the corner, all of a wide wall came out black.
    """
    pm = [(p[0] / 100.0, p[1] / 100.0, p[2] / 100.0) for p in pts]
    polys = [(a, b, c) for _, a, b, c in tris]
    verts = list(pm)
    if ground:
        base = len(verts)
        verts += [(-500.0, 0.0, -500.0), (500.0, 0.0, -500.0), (500.0, 0.0, 500.0), (-500.0, 0.0, 500.0)]
        polys = polys + [(base, base + 2, base + 1), (base, base + 3, base + 2)]  # facing up
    tree = BVHTree.FromPolygons(verts, polys, all_triangles=True, epsilon=0.0)
    # Group corners by (point, facing); remember where each face lies from the corner.
    groups, corner = {}, []
    for _, a, b, c in tris:
        pa, pb, pc = pm[a], pm[b], pm[c]
        n = cross(sub(pb, pa), sub(pc, pa))
        l = math.sqrt(dot(n, n)) or 1.0
        n = (n[0] / l, n[1] / l, n[2] / l)
        g = ((pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3)
        keys = []
        for v in (a, b, c):
            key = (v, round(n[0], 2), round(n[1], 2), round(n[2], 2))
            grp = groups.setdefault(key, [n, [0.0, 0.0, 0.0], 0.0])
            d = sub(g, pm[v])
            dl = math.sqrt(dot(d, d)) or 1.0
            grp[2] = max(grp[2], dl)
            for i in range(3):
                grp[1][i] += d[i] / dl
            keys.append(key)
        corner.append(keys)
    value, rays = {}, {}

    def measure(start, dirs):
        """How open `start` is, 0 to 1, and how many rays met a face from behind."""
        shut, inside = 0.0, 0
        for d in dirs:
            loc, hn, _, dist = tree.ray_cast(start, d, AO_REACH)
            if loc is None:
                continue
            if hn[0] * d[0] + hn[1] * d[1] + hn[2] * d[2] > 0.0:
                inside += 1
                shut += 1.0
            else:
                shut += 1.0 - dist / AO_REACH
        return 1.0 - shut / AO_RAYS, inside

    for key, (n, inward, reach) in groups.items():
        p = pm[key[0]]
        il = math.sqrt(dot(inward, inward)) or 1.0
        dirs = rays.get(key[1:])
        if dirs is None:
            dirs = rays[key[1:]] = hemisphere(n)
        # Start a little off the face and a little in from the corner, clear of the corner's own edges.
        at = lambda step: tuple(p[i] + n[i] * 0.03 + inward[i] / il * step for i in range(3))
        ao, inside = measure(at(0.04), dirs)
        if inside >= AO_COVERED:
            step, out = 0.1, None
            while out is None and step < reach:  # `reach`: as far as the middle of the face
                open_, behind = measure(at(step), dirs)
                if behind == 0:
                    out = open_
                step *= 1.3
            ao = max(ao, out or 0.0, AO_BURIED if inside > AO_RAYS // 2 else 0.0)
        value[key] = int(round(255 * max(AO_FLOOR, min(1.0, ao))))
    return [tuple(value[k] for k in keys) for keys in corner]


def b64(fmt, values):
    return base64.b64encode(struct.pack('<%d%s' % (len(values), fmt), *values)).decode('ascii')


def convert(path, allow_open=False, strict=False, BVHTree=None):
    name = os.path.splitext(os.path.basename(path))[0]
    model_id = name.split('_')[0]
    keys = palette_keys()
    doc, binary = read_glb(path)
    for node in doc.get('nodes', []):
        if any(k in node for k in ('rotation', 'scale', 'matrix', 'translation')):
            fail('object %s has a transform; apply rotation and scale in Blender' % node.get('name'))
    parts, total = {}, {}
    lines, bad, fixed = [], 0, 0
    rooms = [b for mesh in doc['meshes'] if mesh['name'] == name + '_rooms' for b in room_boxes(doc, binary, mesh)]
    halls = any(mesh['name'] == name + '_inside' for mesh in doc['meshes'])   # one can walk about inside: the faces of the rooms go apart
    for mesh in doc['meshes']:
        obj = mesh['name']
        if obj == name + '_rooms':   # not drawn
            continue
        if not obj.startswith(model_id + '_'):
            fail('object %s does not start with the id %s' % (obj, model_id))
        part = obj[len(name) + 1:] if obj.startswith(name + '_') else obj[len(model_id) + 1:]
        # All primitives (materials) of the object are checked together: a shell
        # often changes material, and its edges are shared across the change.
        pos_all, idx_all, tags, prim_keys = [], [], [], []
        for prim in mesh['primitives']:
            if prim.get('mode', 4) != 4:
                fail('object %s has faces that are not triangles' % obj)
            if 'material' not in prim:
                fail('object %s has faces with no material' % obj)
            mat = doc['materials'][prim['material']]['name']
            key = mat[4:] if mat.startswith('pal_') else None
            if key not in keys:
                fail('material %s on %s is not pal_<key> for a key in render/palette.js' % (mat, obj))
            pos = accessor(doc, binary, prim['attributes']['POSITION'])
            idx = accessor(doc, binary, prim['indices']) if 'indices' in prim else list(range(len(pos) // 3))
            cm = [int(round(v * 100)) for v in pos]
            if any(abs(v) > 32767 for v in cm):
                fail('object %s reaches more than 327 m from its origin' % obj)
            base = len(pos_all) // 3
            pos_all.extend(cm)
            idx_all.extend(i + base for i in idx)
            tags.extend([len(prim_keys)] * (len(idx) // 3))
            prim_keys.append(key)
        pts, tris, rep = check_mesh(pos_all, idx_all, tags)
        surface = part.endswith('_surf') or '_surf_' in part or part == 'surf'
        problems = rep['errors'] + (['open'] if strict and rep['open'] and not (allow_open or surface) else [])
        if rep['open']:
            lines.append('note %s: %d open shell(s), %d open edges (faces omitted on purpose are fine; '
                         'a see-through solid is not: close it, or make that face part of the shell)'
                         % (obj, len(rep['open']), sum(rep['open'])))
        for kind, label in (('repaired', 'REPAIRED'), ('errors', 'ERROR'), ('warnings', 'warning')):
            msgs = rep[kind]
            for m in msgs[:20]:
                lines.append('%s %s: %s' % (label, obj, m))
            if len(msgs) > 20:
                lines.append('%s %s: ... and %d more' % (label, obj, len(msgs) - 20))
        bad += len(problems)
        fixed += len(rep['repaired'])
        entries = parts.setdefault(part or 'L0', [])
        # A monument's level stands on the ground at y = 0; a kit part is placed by the game at any height.
        ao = bake_ao(BVHTree, pts, tris, re.fullmatch(r'L\d+|inside', part or 'L0') is not None) if BVHTree and tris else None
        room = in_rooms(pts, tris, rooms) if rooms else [False] * len(tris)
        if ao:
            lift_rooms(ao, room)
        for t, key, hall in [(t, key, hall) for t, key in enumerate(prim_keys) for hall in ((False, True) if halls else (None,))]:
            used, remap, pc, ic, ac = [], {}, [], [], []
            for n, (tag, a, b, c) in enumerate(tris):
                if tag != t or (hall is not None and room[n] != hall):
                    continue
                if ao:
                    ac.extend(ao[n])
                for v in (a, b, c):
                    if v not in remap:
                        remap[v] = len(used)
                        used.append(v)
                        pc.extend(pts[v])
                    ic.append(remap[v])
            if len(used) > 65535:
                fail('object %s has more than 65,535 corners in material pal_%s; split it' % (obj, key))
            if not ic:
                continue
            entry = {'key': key, **({'room': 1} if hall else {}), 'triangles': len(ic) // 3,
                     'positions': b64('h', pc), 'indices': b64('H', ic)}
            if ao:
                entry['ao'] = b64('B', ac)
            entries.append(entry)
            total[part] = total.get(part, 0) + len(ic) // 3
    report = os.path.join(ROOT, 'models', name + '_check.txt')
    with open(report, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n' if lines else 'clean\n')
    if lines:
        print('\n'.join(lines))
    if bad or (strict and fixed):
        fail('%s has %d mesh problem(s) (report above, also in %s); %d shell(s) needed repair. '
             'Fix them in Blender (Recalculate Outside, close solids).' % (name, bad, report, fixed))
    fit = parts.pop('inside', None)
    if fit:
        extra = os.path.join(ROOT, 'models', name + '_inside.json')
        doc_in = dict({'id': name, 'parts': fit}, **(json.load(open(extra, encoding='utf-8')) if os.path.exists(extra) else {}))
        os.makedirs(os.path.join(ROOT, 'data', 'interiors'), exist_ok=True)
        with open(os.path.join(ROOT, 'data', 'interiors', name + '.js'), 'w', encoding='utf-8') as f:
            f.write('// Written by tools/models/convert.py from models/%s.glb. Do not edit. Loaded on demand (src/world/interiors.js).\n' % name)
            f.write('Rome.data.define(%s, %s);\n' % (json.dumps('interior/' + name), json.dumps(doc_in, separators=(',', ':'))))
    out = os.path.join(ROOT, 'data', 'models', name + '.js')
    # where the repeated parts of a camp stand (world/camps.js), written by the model's build script
    plan = os.path.join(ROOT, 'models', name + '_layout.json')
    layout = {'layout': json.load(open(plan, encoding='utf-8'))} if os.path.exists(plan) else {}
    body = json.dumps({'id': name, **layout, 'parts': parts}, separators=(',', ':'))
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Written by tools/models/convert.py from models/%s.glb. Do not edit.\n' % name)
        f.write('Rome.data.define(%s, %s);\n' % (json.dumps('model/' + name), body))
    print(out, ', '.join('%s %d triangles' % kv for kv in total.items()),
          '(%d shell(s) repaired)' % fixed if fixed else '(mesh check clean)',
          '' if BVHTree else '(no ambient occlusion)')


if __name__ == '__main__':
    # Inside Blender the script's own arguments follow "--".
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    args = [a for a in argv if not a.startswith('--')]
    if not args:
        fail('give one or more .glb files')
    tree = None if '--no-ao' in argv else bvh()
    if tree is None and '--no-ao' not in argv:
        blender = shutil.which('blender')
        if blender:
            sys.exit(subprocess.call([blender, '-b', '--factory-startup', '--python-exit-code', '1',
                                      '--python', os.path.abspath(__file__), '--'] + argv))
        print('convert.py: Blender is not on the PATH, so no ambient occlusion is baked')
    for p in args:
        convert(p, '--allow-open' in argv, '--strict' in argv, tree)
