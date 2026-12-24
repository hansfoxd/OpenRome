"""look.py out.jpg [eye x,y,z look x,y,z f]: the baked scene as the game will show it, unlit."""
import os, sys; from prev import *
z = np.load('out/scene.npz'); reset()
def emit(o, link):
    M = o.data.materials[0]; nt = M.node_tree; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(link(nt), e.inputs[0]); g = nt.nodes.new('ShaderNodeNewGeometry'); m = nt.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = -.5; m.inputs[2].default_value = 1; nt.links.new(g.outputs['Backfacing'], m.inputs[0]); nt.links.new(m.outputs[0], e.inputs[1]); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
for i, n in enumerate(z['names']):
    V, T, C = z[f'V{i}'], z[f'T{i}'], z[f'C{i}']; o = mesh(str(n), V, T); a = o.data.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
    def link(nt): nd = nt.nodes.new('ShaderNodeVertexColor'); nd.layer_name = 'c'; return nd.outputs[0]
    emit(o, link)
o = mesh('sheets', z['sv'], z['st'], smooth=False); uv = o.data.uv_layers.new(name='u'); uv.data.foreach_set('uv', z['su'][z['st'].ravel()].astype(np.float32).ravel())
def link(nt): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath('out/atlas.png')); return t.outputs[0]
emit(o, link)
if len(sys.argv) > 2: camera(tuple(map(float, sys.argv[2].split(','))), tuple(map(float, sys.argv[3].split(','))), float(sys.argv[4]) if len(sys.argv) > 4 else 800)
else: camera()
s = bpy.context.scene; s.cycles.max_bounces = 0; render(sys.argv[1], 1280, 726, 8)
