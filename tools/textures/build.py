"""Packs the surface textures of the game into data/textures.js.

    python3 tools/textures/build.py

The game opens from file://, where browsers refuse image files in WebGL, so
the textures travel as JPEG data URIs inside a data script. Each layer is
shrunk to SIZE pixels and rescaled so its average colour is mid grey (128).
The game multiplies it by twice the palette colour, so the palette stays the
only source of colour and the texture only adds detail. Layer order is the
layer index of the game's texture array. Needs Pillow and numpy.
Earth, sand, rock, leaves, timber, mortar and dressed stone are made in tools/textures/natural.py, the pavings of the
streets and the lanes in paving.py, the mortar footways before the houses in footways.py, the roof tiles in rooftiles.py, and water, the opus reticulatum, plain basalt,
gravel and travertine slabs here; the weather on walls and terraces is laid out by wear.py. The brick is a picture of its own, and the rest are CC0 maps from ambientCG.
A layer may carry a `mask`: a grey picture that goes in the fourth channel of the array.
"""
import base64
import io
import json
import os

import numpy as np
from PIL import Image, ImageFilter

import footways
import natural
import paving
import rooftiles
import wear

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
AMBIENT = os.path.join(ROOT, 'tools', 'textures', 'ambientcg')
SIZE = 512
QUALITY = 62

# The layers of natural.py, first in the array. Which palette key uses which layer is in src/render/textures.js.
NATURAL = ('ashlar', 'cliff', 'moss', 'concrete', 'dirt', 'timber', 'sand')

# CC0 colour maps from ambientCG (tools/textures/ambientcg/LICENSE.md):
# (layer name, file, contrast). Contrast stretches the grey values around the
# mean, for maps so even that the palette colour would show no detail.
SMOOTH = ('painted', 'stucco', 'plaster')
AMBIENT_LAYERS = [
    ('stucco', 'Plaster003_Color.jpg', 1.6),
    ('plaster', 'Plaster002_Color.jpg', 2.2),
    ('painted', 'PaintedPlaster017_Color.jpg', 1.4),
    ('marble_white', 'Marble021_Color.jpg', 3.0),
    ('marble_veined', 'Marble014_Color.jpg', 1.4),
    ('travertine', 'Travertine009_Color.jpg', 1.7),
    ('terracotta', 'RoofingTiles014A_Color.jpg', 1.5),
    ('mosaic', 'Tiles066_Color.jpg', 1.0),
    ('wood', 'Wood049_Color.jpg', 1.3),
    ('bronze', 'Metal008_Color.jpg', 1.0),
]


def water():
    """Seamless ripples: waves with whole-number frequencies tile exactly."""
    rng = np.random.default_rng(210)
    y, x = np.mgrid[0:SIZE, 0:SIZE] * (2 * np.pi / SIZE)
    h = np.zeros((SIZE, SIZE))
    for _ in range(14):
        fx, fy = rng.integers(-7, 8, 2)
        if fx == 0 and fy == 0:
            continue
        h += np.sin(fx * x + fy * y + rng.uniform(0, 6.28)) / np.hypot(fx, fy)
    h = 128 + 40 * h / h.std()
    g = np.clip(h, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([g, g, g], axis=-1), 'RGB')


def basalt():
    """Irregular polygonal paving slabs with tight joints (a Voronoi pattern
    that tiles). 7 x 7 slabs per repeat; the game maps a repeat to 3 m, so a
    slab is about 0.43 m across. For floors of rooms and things of basalt; the
    streets have their own (paving.py)."""
    rng = np.random.default_rng(211)
    G = 7
    jit = 0.5 + rng.uniform(-0.38, 0.38, (G, G, 2))
    tone = rng.uniform(0.72, 1.22, (G, G))
    y, x = (np.mgrid[0:SIZE, 0:SIZE] + 0.5) / SIZE * G
    best = np.full((SIZE, SIZE), 1e9)
    second = best.copy()
    cell = np.zeros((SIZE, SIZE), dtype=int)
    for gy in range(G):
        for gx in range(G):
            for oy in (-G, 0, G):
                for ox in (-G, 0, G):
                    px, py = gx + jit[gy, gx, 0] + ox, gy + jit[gy, gx, 1] + oy
                    d = np.hypot(x - px, y - py)
                    closer = d < best
                    second = np.where(closer, best, np.minimum(second, d))
                    cell = np.where(closer, gy * G + gx, cell)
                    best = np.where(closer, d, best)
    edge = (second - best) * SIZE / G          # pixels to the joint
    h = tone.reshape(-1)[cell] * (0.9 + 0.1 * np.clip(edge / 12, 0, 1))
    grain = rng.normal(0, 0.05, (SIZE, SIZE))
    h = h * (1 + grain)
    h = np.where(edge < 1.6, h * 0.25, np.where(edge < 3.0, h * (0.25 + 0.75 * (edge - 1.6) / 1.4), h))
    g = np.clip(128 * h, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([g, g, g], axis=-1), 'RGB')


def reticulatum():
    """Opus reticulatum: small square tufa blocks set on the diagonal, thin
    mortar joints. 12 x 12 blocks per repeat (the game maps a repeat to 1.5 m,
    so a block is about 12 cm across). Tiles because both lattice axes cross a
    whole number of blocks per repeat."""
    rng = np.random.default_rng(212)
    G = 12
    tone = rng.uniform(0.7, 1.25, (G, G))
    y, x = (np.mgrid[0:SIZE, 0:SIZE] + 0.5) / SIZE
    u, v = (x + y) * G, (x - y) * G
    iu, iv = np.floor(u).astype(int) % G, np.floor(v).astype(int) % G
    fu, fv = u - np.floor(u), v - np.floor(v)
    edge = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)) * SIZE / (G * 1.41)
    h = tone[iu, iv] * (1 + rng.normal(0, 0.05, (SIZE, SIZE)))
    h = np.where(edge < 0.9, h * 1.15 + 0.2, h)      # lighter mortar line
    g = np.clip(128 * h, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([g, g, g], axis=-1), 'RGB')


def gravel():
    """Loose river gravel: stones of 2 to 7 cm (a repeat is 3 m on a road) lying over one another on earth. Each stone is a
    rounded polygon with a domed top; the highest at a pixel is seen. The game takes brightness for height where it lets
    earth show between the stones (`romeGravel` in src/render/textures.js), so gaps are dark and the tops light."""
    rng = np.random.default_rng(213)
    S = SIZE
    rocks = np.array([[1.00, 0.98, 0.93], [1.06, 0.99, 0.86], [0.78, 0.79, 0.80], [1.30, 1.27, 1.19], [0.94, 0.80, 0.65], [0.55, 0.55, 0.56], [0.92, 0.74, 0.65]])
    share = [0.30, 0.24, 0.17, 0.12, 0.09, 0.05, 0.03]
    top = np.zeros((S, S))
    out = np.empty((S, S, 3))
    out[:] = np.array([0.44, 0.39, 0.32]) * (1 + rng.normal(0, 0.10, (S, S, 1)))   # the earth and grit under them
    radii = np.sort(np.clip(rng.lognormal(np.log(3.6), 0.38, 7600), 2.0, 9.5))
    for r in radii:
        cx, cy = rng.uniform(0, S, 2)
        n = int(np.ceil(r * 1.5)) + 1
        ix, iy = np.arange(int(cx) - n, int(cx) + n + 1), np.arange(int(cy) - n, int(cy) + n + 1)
        x, y = np.meshgrid(ix + 0.5 - cx, iy + 0.5 - cy)
        turn, long = rng.uniform(0, np.pi), rng.uniform(1.0, 1.45)
        u, v = (x * np.cos(turn) + y * np.sin(turn)) / long, -x * np.sin(turn) + y * np.cos(turn)
        sides = rng.integers(5, 8)
        way = (np.arange(sides) + rng.uniform(-0.3, 0.3, sides)) * 2 * np.pi / sides
        far = rng.uniform(0.8, 1.05, sides) * r
        d = np.max([(u * np.cos(w) + v * np.sin(w)) / f for w, f in zip(way, far)], axis=0)
        d = 0.65 * d + 0.35 * np.hypot(u, v) / r        # a polygon with its corners worn off
        dome = np.sqrt(np.clip(1 - d * d, 0, 1))
        z = np.where(d < 1, rng.uniform(0.3, 1.0) + 0.5 * dome, 0)
        J, I = np.meshgrid(ix % S, iy % S)
        seen = z > top[I, J]
        tone = rocks[rng.choice(len(rocks), p=share)] * rng.uniform(0.86, 1.14)
        lit = (0.42 + 0.62 * dome ** 0.8) * (1 + rng.normal(0, 0.035, dome.shape))
        lit *= 0.80 + 0.22 * np.clip(z, 0, 1.4)            # what lies deeper is darker
        top[I[seen], J[seen]] = z[seen]
        out[I[seen], J[seen]] = (lit[..., None] * tone)[seen]
    g = np.clip(118 * out, 0, 255).astype(np.uint8)
    return Image.fromarray(g, 'RGB')


def travertine_slab():
    """Forum paving: large travertine slabs in a running bond, one repeat 4.8 m square (4 slabs of 1.2 m by 0.8 m
    each way), a hairline joint, a slightly different tone per slab, and the stone's own veining and wear."""
    rng = np.random.default_rng(211)
    S = SIZE
    base = Image.open(os.path.join(AMBIENT, 'Travertine009_Color.jpg')).convert('L').resize((S, S), Image.LANCZOS)
    v = np.asarray(base, dtype=np.float64)
    v = v / v.mean()
    cols, rows = 4, 6
    cw, rh = S / cols, S / rows
    ys, xs = np.mgrid[0:S, 0:S]
    row = (ys // rh).astype(int)
    shift = (row % 2) * cw / 2 + (row * 0.37 % 1) * 6
    col = (((xs + shift) % S) // cw).astype(int)
    tone = rng.normal(1.0, 0.07, (rows, cols))
    # each slab gets its own offset in the veining so no two look cut from the same block
    out = np.zeros((S, S))
    for r in range(rows):
        for c in range(cols):
            m = (row == r) & (col == c)
            dx, dy = rng.integers(0, S, 2)
            out[m] = np.roll(v, (dy, dx), (0, 1))[m] * tone[r, c]
    # joints: distance to the slab edge in pixels
    fy = ys - row * rh
    fx = (xs + shift) % cw
    d = np.minimum.reduce([fy, rh - fy, fx, cw - fx])
    joint = np.clip(d / 1.6, 0, 1)
    out = out * (0.55 + 0.45 * joint)
    # wear and dirt in the joints and some staining
    noise = np.asarray(Image.fromarray(rng.normal(0, 1, (16, 16)).astype(np.float32), 'F').resize((S, S), Image.BICUBIC), dtype=np.float64)
    out = out * (1 + 0.05 * noise)
    out = out * (128.0 / out.mean())
    g = np.clip(out, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([g, g, g], axis=-1), 'RGB')


MORTAR = (0.95, 0.68, 0.52)   # what painted_brick multiplies the mortar by
# (course from the top, place in it) of the bricks with a stamp nobody can read; one with SPQR is left, so stamps are rare
STAMPED = [(2, 2), (2, 5), (7, 2), (7, 4), (8, 4), (9, 3), (10, 1), (14, 2), (14, 5), (16, 4), (19, 1), (21, 0), (22, 4)]


def painted_brick():
    """The brick picture, data/new_brick_flat.webp: 24 courses of 6 flat Roman bricks, every second course
    shifted by half a brick, so its cells lie on a regular grid. `romeBricks` in src/render/textures.js deals the bricks out at
    random by that grid. Put right for it: the pebbles in the joints, which would be cut in two, are painted over with mortar;
    the bricks cut by the sides of the picture and those of STAMPED are replaced by whole, plain ones; and the picture is turned
    over, since v runs up the wall and the light falls from above. The game works in linear light, so the picture does too: each
    channel over its mean, a quarter of it, so that the palette's colour times this layer gives the picture."""
    rows, cols = 24, 6
    im = Image.open(os.path.join(ROOT, 'data', 'new_brick_flat.webp')).convert('RGB')
    s = np.asarray(im, dtype=np.float64) / 255
    S = s.shape[0]
    red = s[..., 0] / np.maximum(s[..., 1], 1e-3)      # mortar and pebbles about 1.2, bricks and their outlines over 1.4
    y, x = np.mgrid[0:S, 0:S] + 0.5
    course = np.floor(y * rows / S)
    joint = np.minimum(np.abs((y * rows / S + 0.5) % 1 - 0.5) * S / rows / 8, np.abs((x * cols / S - 0.5 * (course % 2) + 0.5) % 1 - 0.5) * S / cols / 11)
    pebble = Image.fromarray(((joint < 1) & (red < 1.55) & (s[..., 1] < 0.72)).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7))
    pebble = np.asarray(pebble.filter(ImageFilter.GaussianBlur(1)), dtype=np.float64)[..., None] / 255 * ((joint < 1.3) & (red < 1.6))[..., None]
    clean = np.median(s[(red < 1.3) & (s[..., 1] > 0.7)], axis=0)
    s = s * (1 - pebble) + clean * pebble
    red = s[..., 0] / np.maximum(s[..., 1], 1e-3)
    a = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    # brick in the palette is greyer than the picture's mean, which makes up for the game's strong colours; the mortar
    # would turn green and blue by it, so it is made that much warmer
    a = a * (1 - np.clip((1.42 - red) / 0.16, 0, 1)[..., None] * (joint < 1.5)[..., None] * (1 - np.array(MORTAR)))
    edge = [round(k * S / rows) for k in range(rows + 1)]
    cell = lambda r, c: (round((c + 0.5 * (r % 2)) * S / cols) + np.arange(S // cols + 1)) % S
    plain = [(r, c) for r in range(rows) for c in range(cols - r % 2) if (r, c) not in STAMPED and (r, c) != (4, 1)]
    pick = np.random.default_rng(214)
    for r, c in STAMPED + [(r, cols - 1) for r in range(1, rows, 2)]:
        fr, fc = plain[pick.choice([k for k, p in enumerate(plain) if p[0] % 2 == r % 2])]
        h = min(edge[r + 1] - edge[r], edge[fr + 1] - edge[fr])
        a[edge[r]:edge[r] + h, cell(r, c)] = a[edge[fr]:edge[fr] + h][:, cell(fr, fc)]
    a = np.roll(a, round(S / cols / 2), axis=1)         # after turning it over the second course from below is the shifted one
    a = a[::-1].reshape(SIZE, S // SIZE, SIZE, S // SIZE, 3).mean(axis=(1, 3))
    a = a / a.reshape(-1, 3).mean(axis=0) * 64
    return Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8), 'RGB')


def normalise(im, contrast=1.0, grey=False):
    if grey:   # keep brightness only: the palette is the one source of colour
        im = im.convert('L').convert('RGB')
    a = np.asarray(im.convert('RGB').resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float64)
    a = a * (128.0 / a.reshape(-1, 3).mean(axis=0))
    a = 128 + (a - 128) * contrast
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB')


def uri(im, quality=QUALITY, **kw):
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=quality, optimize=True, **kw)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')


def street_paving(name):
    """A paving of tools/textures/paving.py as a layer. Its colours are ratios in linear light already, so it is not evened out."""
    im, mask, mean = paving.layer(name)
    buf = io.BytesIO()
    mask.save(buf, 'PNG', optimize=True)
    out = {'name': 'basalt_' + name, 'uri': uri(im, 82, subsampling=0)}
    if name == 'small':     # only the lanes leave stones out
        out['mask'] = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')
    print(out['name'], 'is made for the colour #%02x%02x%02x (render/palette.js)' % tuple(mean))
    return out


def roof_tiles():
    """The pans and covers of tools/textures/rooftiles.py; the mask says how the surface leans."""
    im, mask = rooftiles.layer()
    buf = io.BytesIO()
    mask.save(buf, 'PNG', optimize=True)
    return {'name': 'tile', 'uri': uri(im, 84, subsampling=0), 'mask': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')}


def main():
    layers = [{'name': n, 'uri': uri(normalise(natural.layer(n)))} for n in NATURAL]
    layers.append({'name': 'brick', 'uri': uri(painted_brick(), 88, subsampling=0)})
    layers.append(roof_tiles())
    for n, f, c in AMBIENT_LAYERS:
        im = Image.open(os.path.join(AMBIENT, f)).convert('RGB')
        if n in SMOOTH:   # nearly flat maps: stretching their contrast would bring out the JPEG blocks
            im = im.filter(ImageFilter.GaussianBlur(1.2))
        layers.append({'name': n, 'uri': uri(normalise(im, c, True))})
    layers.append({'name': 'reticulatum', 'uri': uri(normalise(reticulatum()))})
    layers.append({'name': 'gravel', 'uri': uri(normalise(gravel()))})
    layers.append({'name': 'basalt', 'uri': uri(normalise(basalt()))})
    layers.append({'name': 'water', 'uri': uri(normalise(water()))})
    layers.append({'name': 'travertine_slab', 'uri': uri(normalise(travertine_slab()))})
    layers += [street_paving('great'), street_paving('small')]
    layers += [{'name': 'footway_' + n, 'uri': uri(footways.layer(n)[0], 66)} for n in footways.DESIGNS]  # ratios in linear light, too
    # last, so that the numbers of the others stay; the page for phones leaves out what is marked `wear`
    layers += [{'name': n, 'uri': uri(rgb, 82, subsampling=0), 'mask': uri(a, 74), 'wear': True} for n, rgb, a in wear.layers()]
    out = os.environ.get('OUT') or os.path.join(ROOT, 'data', 'textures.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Written by tools/textures/build.py. Do not edit.\n')
        f.write('Rome.data.define("textures", %s);\n' % json.dumps({'size': SIZE, 'layers': layers}, separators=(',', ':')))
    print(out, os.path.getsize(out) // 1024, 'KB', len(layers), 'layers')


if __name__ == '__main__':
    main()
