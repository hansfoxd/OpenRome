"""Blender as a quick camera: meshes, the painter's view, light, a picture."""
import bpy, numpy as np
from eye import *
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name, V, F, col=(.8,.8,.8), smooth=True, colors=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in V], [], [list(map(int,f)) for f in F]); m.update()
    if smooth: m.polygons.foreach_set('use_smooth', [True]*len(m.polygons))
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    M = bpy.data.materials.new(name); M.use_nodes = True; b = M.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .8
    m.materials.append(M); return o
def camera(pos=(0,0,EYE), look=None, f=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o)
    c.sensor_width = 36; c.sensor_fit='HORIZONTAL'; c.lens = 36*(f or F)/W; o.location = pos
    if look is None:
        o.rotation_euler = (np.pi/2,0,0); c.shift_x = (W/2-CX)/W; c.shift_y = (CY-H_/2)/W
    else:
        import mathutils; d = mathutils.Vector(look)-mathutils.Vector(pos); o.rotation_euler = d.to_track_quat('-Z','Y').to_euler()
    bpy.context.scene.camera = o; return o
def light():
    s = bpy.data.lights.new('s','SUN'); s.energy = 3.2; s.angle=.15; o = bpy.data.objects.new('s', s); bpy.context.scene.collection.objects.link(o)
    import mathutils; o.rotation_euler = mathutils.Vector((.55,.55,-.75)).to_track_quat('-Z','Y').to_euler()
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.32,.34,.4,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
def render(path, w=1280, h=726, spp=8, border=None):
    s = bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=spp; s.cycles.use_denoising=False; s.cycles.max_bounces=2
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.filepath=path; s.render.image_settings.file_format='JPEG'; s.view_settings.view_transform='Standard'
    s.render.threads_mode='AUTO'; bpy.ops.render.render(write_still=True)
