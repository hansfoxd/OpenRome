"""Shared helpers for the Severan monuments (Arch of Septimius Severus, Septizodium).

Not a build script. Builds on ludus_common.Sink (closed shells, normal hints) and adds a prism on any
simple polygon (convex or concave) and the common export step.
"""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import ludus_common as lc
from ludus_common import Sink


def area2(pts):
    return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))


def prism_poly(s, pts, z0, z1, mat, mats=None):
    """Closed prism on a simple polygon `pts` (x, y) in the XY plane; side faces take `mats` if given."""
    pts = list(pts)
    if area2(pts) < 0:
        pts.reverse()
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        if math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6:
            continue
        s.add([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], (b[1] - a[1], a[0] - b[0], 0), mats or mat)
    s.add([(p[0], p[1], z1) for p in pts], (0, 0, 1), mat)
    s.add([(p[0], p[1], z0) for p in pts], (0, 0, -1), mat)


def prism_xz(s, pts, y0, y1, mat):
    """Closed prism on a simple polygon (x, z) extruded along Y from y0 to y1 (front +Y)."""
    pts = list(pts)
    if area2(pts) < 0:
        pts.reverse()
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        if math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6:
            continue
        s.add([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], (b[1] - a[1], 0, a[0] - b[0]), mat)
    s.add([(p[0], y1, p[1]) for p in pts], (0, 1, 0), mat)
    s.add([(p[0], y0, p[1]) for p in pts], (0, -1, 0), mat)


def cyl(s, cx, cy, r, z0, z1, mat, n=10):
    pts = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    prism_poly(s, pts, z0, z1, mat)


def export(NAME, build, here, palette):
    lc.PALETTE.update(palette)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    exp = bpy.data.collections.new('export')
    ref = bpy.data.collections.new('ref')
    sc.collection.children.link(exp)
    sc.collection.children.link(ref)
    l0 = lc.make_object(NAME + '_L0', build(0), exp)
    l1 = lc.make_object(NAME + '_L1', build(1), exp)
    l1.hide_viewport = True
    out = {}
    for ob in (l0, l1):
        ob.data.calc_loop_triangles()
        out[ob.name] = len(ob.data.loop_triangles)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(here, NAME + '.blend'))
    for o in bpy.data.objects:
        o.hide_set(False)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children['export']
    kw = dict(filepath=os.path.join(here, NAME + '.glb'), export_format='GLB', use_active_collection=True,
              export_yup=True, export_apply=True, export_materials='EXPORT', export_texcoords=False,
              export_normals=False, export_tangents=False, export_vertex_color='NONE', export_image_format='NONE',
              export_animations=False, export_draco_mesh_compression_enable=False, use_visible=False)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=kw['filepath'], export_format='GLB', use_active_collection=True, export_yup=True)
    print('TRIS', out)
