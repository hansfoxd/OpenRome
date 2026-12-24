"""K45 House of the gathering: an ordinary house in Trastevere where Christians meet.

    blender --background --factory-startup --python models/K45_house_gathering_build.py

Builds K45_house_gathering with _L0, _L1, _inside (what stands in the room and the court, loaded by the game when one comes
near) and _rooms (for the shading), and writes the .blend, the .glb and the _inside.json. The helpers come from the Baths of
Titus (MT_thermae_titi_build.py) and lm_halls.py.
Origin: the middle of the street front, on the ground; +Y is the lane, the house runs back to Y -17.4. A passage beside a shut
front room leads to a small court, and the room of the gathering lies behind that, its door out of line with the street door.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path[:0] = [HERE]
sys.path.append('/usr/lib64/python3.14/site-packages')   # numpy for the glTF export
import bpy
import lm_halls as H
import MT_thermae_titi_build as T

T.PALETTE.update(tile_weathered=0x9a6a52, cocciopesto=0xb98a72, plaster_grey=0xb3aa98, plaster_cream=0xd9ccb0, painted_red_faded=0xb5654f, wood_weathered=0x8a7050, shadow=0x2b2622, tufa=0x9c8a68)
NAME = 'K45_house_gathering'

# ---------------------------------------------------------------- dimensions, all estimates
HX, DEPTH, WALL, FLOOR = 4.95, 17.4, 0.45, 0.2
X = HX - WALL
STREET, COURT = -5.4, -10.2          # the back of the front block; the front of the room behind the court
PASS = (-X, -2.9)                    # the passage from the street door to the court
GROUND, EAVES, LOW, YARD = 3.2, 6.2, 4.0, 3.0   # first floor, eaves of the front block and of the room, court walls
ROOM = (-X, X, -16.95, -10.65, 3.6)
PITCH = 0.36
# doors and windows: (from, to, sill, head)
D_STREET, D_BACK, D_ROOM = (-4.3, -3.1, 0, 2.35), (-4.5, -2.9, 0, 2.6), (1.5, 2.8, 0, 2.3)
W_ROOM = [(-3.4, -2.6, 1.9, 2.7), (-0.9, -0.1, 1.9, 2.7)]
OUT, IN, TRIM = 'plaster_grey', 'plaster_cream', 'wood_weathered'
LAMPS = []


def lamp(m, x, y, z, glow):
    LAMPS.append([round(x, 2), round(y, 2), round(z + FLOOR, 2), glow])


def face_x(m, y, look, x0, x1, z0, z1, windows, mat):
    """An outer face along X with shut windows in it: a reveal and the dark behind, which the game fills with a room."""
    P = lambda d: lambda u, z: (u, y - look * d, z)
    H.pane(m, P(0), (0, look, 0), x0, x1, z0, z1, windows, mat)
    for w in windows:
        H.lining(m, P(0.22), P(0), (1, 0, 0), w, TRIM)
        a, b, lo, hi = w
        m.add([(a, y - look * 0.22, lo), (b, y - look * 0.22, lo), (b, y - look * 0.22, hi), (a, y - look * 0.22, hi)], (0, look, 0), 'shadow')


def roof(m, y0, y1, z, over=0.35, mat='tile_weathered', under=True):
    """A gable roof along X over y0..y1 with its eaves at z; the gables are wall."""
    ym, t, e = (y0 + y1) / 2, 0.12, HX
    zr, lo = z + PITCH * (y1 - y0) / 2, z - PITCH * over
    for a, k in ((y0 - over, -1), (y1 + over, 1)):
        m.add([(-e, a, lo + t), (e, a, lo + t), (e, ym, zr + t), (-e, ym, zr + t)], (0, k * PITCH, 1), mat)
        if under:
            m.add([(-e, a, lo), (e, a, lo), (e, ym, zr), (-e, ym, zr)], (0, -k * PITCH, -1), 'timber')
            m.add([(-e, a, lo), (e, a, lo), (e, a, lo + t), (-e, a, lo + t)], (0, k, 0), mat)
            for s in (-1, 1):
                m.add([(s * e, a, lo), (s * e, ym, zr), (s * e, ym, zr + t), (s * e, a, lo + t)], (s, 0, 0), mat)
    for s in (-1, 1):
        for d, k in ((0.03, s), (0.2, -s)):   # and the inner skin, which casts the shadow
            if under or k == s:
                m.add([(s * (e - d), y0, z), (s * (e - d), y1, z), (s * (e - d), ym, zr)], (k, 0, 0), OUT)


def plank_door(m, x0, x1, y, look, h):
    """A shut door of planks on a wall that faces `look` along Y."""
    ya, yb = sorted((y, y + look * 0.05))
    H.box(m, x0, x1, ya, yb, 0.0, h, 'timber', ('f' if look > 0 else 'k') + 'tlr')
    for z in (0.35, h - 0.5):
        H.box(m, x0 + 0.05, x1 - 0.05, *sorted((y, y + look * 0.08)), z, z + 0.14, TRIM, ('f' if look > 0 else 'k') + 'tblr')


def stroke(m, P, pts, w, mat, look):
    """A line of flat strokes `w` wide through the points (u, z) of a wall: scratched or painted signs."""
    for (a, b), (c, d) in zip(pts, pts[1:]):
        l = ((c - a) ** 2 + (d - b) ** 2) ** 0.5
        nu, nz = -(d - b) / l * w / 2, (c - a) / l * w / 2
        m.add([P(a + nu, b + nz), P(c + nu, d + nz), P(c - nu, d - nz), P(a - nu, b - nz)], look, mat)


def fish(m, P, u, z, l, w, mat, look, way=1):
    """Two bows that cross at the tail."""
    top = [(u + way * l * a, z + l * b) for a, b in ((-0.5, 0.0), (-0.32, 0.15), (-0.08, 0.2), (0.16, 0.13), (0.34, 0.0), (0.5, -0.14))]
    for k in (1, -1):
        stroke(m, P, [(a, z + k * (b - z)) for a, b in top], w, mat, look)


def shell(sink):
    m = H.Turned(sink, 0.0, 0.0, 0.0, FLOOR)
    W = H.wall
    # the slab, down into the ground, and the threshold
    H.box(m, -HX, HX, -DEPTH, 0.0, -1.2, 0.0, 'tufa', 'fklr')
    H.flat(m, -HX, HX, -DEPTH, 0.0, 0.0, 'cocciopesto')
    # front block: the street wall
    W(m, 'x', -WALL, 0.0, -HX, -2.5, 0.0, GROUND, [D_STREET], IN, OUT, trim=TRIM, skin0=PASS)
    face_x(m, 0.0, 1, -2.5, HX, 0.0, GROUND, [(1.5, 2.1, 2.0, 2.65)], OUT)
    face_x(m, 0.0, 1, -HX, HX, GROUND, EAVES, [(-3.5, -2.7, 4.2, 5.3), (0.0, 0.8, 4.2, 5.3), (2.9, 3.7, 4.2, 5.3)], OUT)
    # its side walls and its back on the court
    W(m, 'y', -HX, -X, STREET, 0.0, 0.0, EAVES, [], OUT, IN, skin1=(STREET + WALL, -WALL))
    H.pane(m, lambda u, z: (HX, u, z), (1, 0, 0), STREET, 0.0, 0.0, EAVES, [], OUT)
    W(m, 'x', STREET, STREET + WALL, -HX, -2.5, 0.0, GROUND, [D_BACK], IN, IN, trim=IN, skin0=(-X, -2.5), skin1=PASS)
    face_x(m, STREET, -1, -2.5, X, 0.0, GROUND, [(-0.6, 0.0, 1.9, 2.6)], IN)
    face_x(m, STREET, -1, -HX, HX, GROUND, EAVES, [(-2.4, -1.6, 4.2, 5.3), (1.9, 2.7, 4.2, 5.3)], IN)
    # the passage beside the shut front room
    H.pane(m, lambda u, z: (PASS[1], u, z), (-1, 0, 0), STREET, 0.0, 0.0, GROUND, [], IN)
    H.pane(m, lambda u, z: (-2.5, u, z), (1, 0, 0), STREET, 0.0, 0.0, GROUND, [], IN)
    H.flat(m, *PASS, STREET + WALL, -WALL, 2.9, IN, -1)
    roof(m, STREET, 0.0, EAVES)
    # walls of the court
    W(m, 'y', -HX, -X, COURT, STREET, 0.0, YARD, [], OUT, IN, top='tile_weathered')
    W(m, 'y', X, HX, COURT, STREET, 0.0, YARD, [], IN, OUT, top='tile_weathered')
    # the room of the gathering
    W(m, 'x', ROOM[3], COURT, -HX, HX, 0.0, LOW, [D_ROOM] + W_ROOM, IN, IN, trim=TRIM, skin0=(-X, X), level=ROOM[4])
    W(m, 'x', -DEPTH, ROOM[2], -HX, HX, 0.0, LOW, [], OUT, IN, skin1=(-X, X), level=ROOM[4])
    W(m, 'y', -HX, -X, -DEPTH, COURT, 0.0, LOW, [], OUT, IN, skin1=ROOM[2:4], level=ROOM[4])
    W(m, 'y', X, HX, -DEPTH, COURT, 0.0, LOW, [], IN, OUT, skin0=ROOM[2:4], level=ROOM[4])
    H.flat(m, *ROOM[:4], ROOM[4], IN, -1)
    # unseen skins that face down over the ceilings: only a face turned from the sun casts its shadow, and the ceilings alone are too near the tops of the walls
    H.flat(m, -HX, HX, -DEPTH, COURT, LOW - 0.02, IN, -1)
    H.flat(m, -HX, HX, STREET, 0.0, GROUND, IN, -1)
    roof(m, -DEPTH, COURT, LOW)
    # doors: the street door stands open against the passage wall, the front room's is shut
    H.box(m, -X + 0.02, -X + 0.08, -1.6, -0.48, 0.02, 2.3, 'timber', 'fktr')
    plank_door(m, 1.2, 2.2, STREET, -1, 2.1)
    # the sign: a fish a hand long, scratched into the plaster beside the door, where the eye passes over it
    fish(m, lambda u, z: (u, 0.012, z), -2.55, 1.32, 0.34, 0.028, 'bronze_dark', (0, 1, 0))


def far(sink):
    m = H.Turned(sink, 0.0, 0.0, 0.0, FLOOR)
    H.box(m, -HX, HX, STREET, 0.0, -1.2, EAVES, OUT, 'fklr')
    roof(m, STREET, 0.0, EAVES, under=False)
    H.box(m, -HX, HX, COURT, STREET, -1.2, 0.0, 'cocciopesto', 't')
    for x in (-HX + 0.2, HX - 0.2):
        H.box(m, x - 0.2, x + 0.2, COURT, STREET, -1.2, YARD, OUT, 'tlr')
    H.box(m, -HX, HX, -DEPTH, COURT, -1.2, LOW, OUT, 'fklr')
    roof(m, -DEPTH, COURT, LOW, under=False)
    H.box(m, D_STREET[0], D_STREET[1], 0.0, 0.02, 0.0, D_STREET[3], 'sewer_dark', 'f')


def rooms(sink):
    m = H.Turned(sink, 0.0, 0.0, 0.0, FLOOR)
    e = 0.06
    for x0, x1, y0, y1, z in (ROOM, (*PASS, STREET, 0.0, 2.9), (D_ROOM[0], D_ROOM[1], ROOM[3], COURT, D_ROOM[3])):
        H.box(m, x0 - e, x1 + e, y0 - e, y1 + e, -0.02, z + e, 'travertine', 'fkbtlr')


def jug(m, x, y, z, h, mat='terracotta'):
    H.jar(m, x, y, z, h, mat)


def fittings(sink):
    m = H.Turned(sink, 0.0, 0.0, 0.0, FLOOR)
    # the passage and the court: a well head, water jars, a basin to wash one's hands before the prayer
    H.lampstand(m, -3.15, -4.6, 1.4); lamp(m, -3.15, -4.6, 1.46, 1.6)
    H.drum(m, -2.7, -8.6, 0.5, 0.46, 0.0, 0.72, 'travertine', 10)
    H.drum(m, -2.7, -8.6, 0.33, 0.33, 0.7, 0.73, 'sewer_dark', 10)
    H.basin(m, 3.7, -9.4, 0.42, 'travertine', 0.85)
    H.bench(m, -0.9, 0.9, -5.95, -5.45, mat='timber')
    for x, y, h in ((3.9, -6.0, 0.95), (3.3, -5.95, 0.8), (4.05, -6.7, 0.7), (-4.1, -9.8, 0.75)):
        jug(m, x, y, 0.0, h)
    # the room: a plain red dado, beams, benches on three sides
    x0, x1, y0, y1, top = ROOM
    T.floor(m, x0, x1, y0, y1, 'mosaic', 'cocciopesto')
    T.dado(m, ROOM, 1.0, 'painted_red_faded', n=[D_ROOM])
    for x in (-2.7, -0.9, 0.9, 2.7):
        H.box(m, x - 0.1, x + 0.1, y0, y1, top - 0.2, top - 0.01, 'timber', 'blr')
    H.bench(m, -2.6, 3.6, y0 + 0.05, y0 + 0.55, mat='timber')
    H.bench(m, x1 - 0.55, x1 - 0.05, -15.9, -12.4, mat='timber')
    H.bench(m, -2.6, 0.9, y1 - 0.55, y1 - 0.05, mat='timber')
    # the low platform at the end, with a chair, a reading desk and the box of scrolls
    px = -3.0
    H.box(m, x0 + 0.05, px, -15.4, -12.2, 0.0, 0.24, 'timber', 'ftkr')
    H.box(m, -4.4, -3.9, -14.1, -13.5, 0.24, 0.7, 'wood_weathered', 'fktr')
    H.box(m, -4.43, -4.35, -14.1, -13.5, 0.7, 1.35, 'wood_weathered', 'fktlr')
    for y in (-14.1, -13.56):
        H.box(m, -4.35, -3.92, y, y + 0.06, 0.7, 0.95, 'wood_weathered', 'fktlr')
    H.box(m, -3.42, -3.34, -12.84, -12.76, 0.24, 1.25, 'timber', 'fklr')
    m.add([(-3.62, -13.1, 1.32), (-3.16, -13.1, 1.2), (-3.16, -12.5, 1.2), (-3.62, -12.5, 1.32)], (0.25, 0, 1), 'timber')
    m.add([(-3.62, -13.1, 1.29), (-3.16, -13.1, 1.17), (-3.16, -12.5, 1.17), (-3.62, -12.5, 1.29)], (-0.25, 0, -1), 'timber')
    m.add([(-3.56, -13.0, 1.33), (-3.22, -13.0, 1.24), (-3.22, -12.6, 1.24), (-3.56, -12.6, 1.33)], (0.25, 0, 1), 'marble')
    H.drum(m, -4.15, -14.75, 0.2, 0.2, 0.24, 0.68, 'timber', 8)
    for a, b in ((-0.07, 0.05), (0.06, 0.07), (0.0, -0.08)):
        H.drum(m, -4.15 + a, -14.75 + b, 0.045, 0.045, 0.66, 0.84, 'marble', 6)
    # the table: bread, wine and water, a lamp
    tx0, tx1, ty0, ty1, th = -0.9, 1.1, -14.2, -13.3, 0.78
    H.box(m, tx0, tx1, ty0, ty1, th - 0.07, th, 'timber', 'fktblr')
    for x in (tx0 + 0.08, tx1 - 0.18):
        for y in (ty0 + 0.08, ty1 - 0.18):
            H.box(m, x, x + 0.1, y, y + 0.1, 0.08, th - 0.06, 'timber', 'fklr')
    for x, y in ((-0.6, -13.9), (-0.25, -13.95), (-0.42, -13.6)):
        H.drum(m, x, y, 0.16, 0.12, th, th + 0.07, 'cocciopesto', 10)
    jug(m, 0.45, -13.95, th, 0.34); jug(m, 0.75, -13.8, th, 0.3, 'bronze')
    H.drum(m, 0.35, -13.55, 0.04, 0.08, th, th + 0.12, 'bronze', 8)
    H.drum(m, 0.08, -13.72, 0.09, 0.06, th, th + 0.06, 'terracotta', 6); lamp(m, 0.08, -13.72, th + 0.12, 1.5)
    # the chest for the poor, bound with bronze, a slot in its lid
    H.box(m, 3.25, 4.35, -11.3, -10.75, 0.0, 0.62, 'timber', 'fktlr')
    for x in (3.42, 4.08):
        H.box(m, x, x + 0.1, -11.33, -10.75, 0.0, 0.645, 'bronze_dark', 'ktlr')
    H.flat(m, 3.7, 3.9, -11.05, -11.0, 0.63, 'sewer_dark')
    for x, y in ((-4.15, -11.05), (4.1, -16.45), (-3.6, -16.45)):
        H.lampstand(m, x, y, 1.6); lamp(m, x, y, 1.66, 2.0)
    # the one sign inside: an anchor between two fishes, painted by hand over the chair
    P = lambda u, z: (x0 + 0.02, u, z)
    red, look, c = 'painted_red', (1, 0, 0), -13.8
    stroke(m, P, [(c, 1.72), (c, 2.5)], 0.055, red, look)
    stroke(m, P, [(c - 0.2, 2.36), (c + 0.2, 2.36)], 0.05, red, look)
    stroke(m, P, [(c - 0.36, 1.98), (c - 0.26, 1.8), (c, 1.7), (c + 0.26, 1.8), (c + 0.36, 1.98)], 0.055, red, look)
    stroke(m, P, [(c, 2.5), (c - 0.07, 2.57), (c, 2.64), (c + 0.07, 2.57), (c, 2.5)], 0.03, red, look)
    fish(m, P, c - 0.72, 2.1, 0.42, 0.035, red, look, 1)
    fish(m, P, c + 0.72, 2.1, 0.42, 0.035, red, look, -1)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    exp = bpy.data.collections.new('export')
    bpy.context.scene.collection.children.link(exp)
    out = {}
    for part, make in (('_L0', shell), ('_L1', far), ('_inside', fittings), ('_rooms', rooms)):
        s = T.Sink()
        make(s)
        ob = T.make_object(NAME + part, s, exp)
        ob.data.calc_loop_triangles()
        out[part] = len(ob.data.loop_triangles)
    with open(os.path.join(HERE, NAME + '_inside.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(lamps=LAMPS, steam=[]), f, separators=(',', ':'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'))
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + '.glb'), export_format='GLB', use_active_collection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_texcoords=False, export_normals=False, export_tangents=False, export_vertex_color='NONE',
                              export_image_format='NONE', export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
    print('TRIS', NAME, out)


if __name__ == '__main__':
    main()
