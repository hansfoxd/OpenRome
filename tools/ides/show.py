"""show.py out.jpg [names|all] [x,y,w]: the people alone, quickly lit; x,y,w: a part of the picture, in px."""
import sys; from prev import *; from blocks import person, POSES; from people import STATUES
def colored(n, V, T, C, smooth=False):
    o = mesh(n, V, T, smooth=smooth); m = o.data; a = m.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel()); M = m.materials[0]; nd = M.node_tree.nodes.new('ShaderNodeVertexColor'); nd.layer_name = 'c'; M.node_tree.links.new(nd.outputs[0], M.node_tree.nodes['Principled BSDF'].inputs['Base Color']); return o
if __name__ == '__main__':
    names = list(POSES) if len(sys.argv) < 3 or sys.argv[2] == 'all' else sys.argv[2].split(','); reset(); tris = 0
    for n in names: V, T, C, N, *_ = person(n, (.6, .55, .45) if n in STATUES else None); colored(n, V, T, C); tris += len(T)
    print('triangles', tris); Y = 12.; mesh('floor', [(-9, 0, 0), (9, 0, 0), (9, Y, 0), (-9, Y, 0)], [(0, 1, 2, 3)], (.3, .3, .3)); mesh('dais', [(-9, 8.75, 0), (9, 8.75, 0), (9, 8.75, 1.0), (-9, 8.75, 1.0), (9, Y, 1.0), (-9, Y, 1.0), (9, Y, 8), (-9, Y, 8)], [(0, 1, 2, 3), (3, 2, 4, 5), (5, 4, 6, 7)], (.25, .25, .27), False)
    light()
    if len(sys.argv) > 3: x, y, w = map(float, sys.argv[3].split(',')); c = camera(); s = W / w; c.data.lens *= s; c.data.shift_x = (x - CX) / w; c.data.shift_y = (CY - y) / w; render(sys.argv[1], 1100, 800, 12)
    else: camera(); render(sys.argv[1], 1280, 726, 12)
