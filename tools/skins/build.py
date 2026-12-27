"""Packs the drawings that the people of the city are painted with into data/skins.js.

    python3 tools/skins/build.py

Three sheets lie beside this file, all 1536 x 1024 and drawn by ChatGPT's picture tool over a template (paint.sh, templates.py):

  faces.webp   eight faces, four across and two down: a young man, a grown one, an old one and a boy, and below them the same of
               women. They are kept as what they are against the skin round them, so they go on skin of any colour; only the white
               of the eyes keeps its own (the mask). The mouth is painted out here: the game lays one of the next sheet there.
  mouths.webp  sixteen mouths, four across and four down, in the order of SHAPES in src/render/mouths.js. Kept as the faces are; the
               teeth keep their own colour.
  stuffs.webp  six grey materials, three across and two down: cloth, mantle, curls, long hair, leather, metal. They are made to
               repeat without a seam, with an average of mid grey (128). The game multiplies the colour of the thing by twice this.

The game dyes them in each person's own colours (src/render/skins.js), so nothing here is one person's. To draw one of them anew,
change its line in faces.txt, mouths.txt or stuffs.txt, run paint.sh and then this. Browsers refuse picture files in WebGL when the game is
opened from disk, so they travel as JPEG data URIs in a data script. Needs Pillow and numpy.
"""
import base64
import io
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'data', 'skins.js'))
SIZE = 512
SWATCH = 512   # px of a swatch in stuffs.webp
SEAM = 88      # px over which its far edge is laid over the near one

# name, column, row, contrast (how far the greys lie from the middle on average), and the part of the swatch that is used (x, y, px)
STUFFS = [('wool', 0, 0, 36, None), ('mantle', 1, 0, 38, None), ('curls', 2, 0, 40, None), ('waves', 0, 1, 40, None), ('leather', 1, 1, 7, None), ('metal', 2, 1, 14, None)]
CELL = (384, 512)   # px of a face in faces.webp
EYES = [(96, 195), (288, 195)]   # where the eyes are in each, and how far their white, and the grey of old brows, may reach
EYE = (62, 95)
MOUTH = (112, 358, 278, 420)     # what is painted out of each: x and y from, x and y to; close to the stubble of the grown man
SOFT = 5            # px over which that goes over into the rest
CLOSED = 1.25       # the mouths of the first row are drawn this much larger, to be as wide as those that the faces were painted with
DEEP = 1.5          # the inside of an open mouth is darker than it was painted by this power
FACE = 256          # px of a face in the game: a quarter of a layer
WIDE = 222          # px of that which the picture fills; skin on either side


def wrapped_blur(a, r):
    """A blur of `r` px that goes on over the edges, as the picture does when it repeats."""
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)), a.shape)


def seamless(a):
    """The far edge fades into the near one, first across, then down."""
    for _ in range(2):
        n = a.shape[1] - SEAM
        w = np.linspace(0, 1, SEAM)
        w = w * w * (3 - 2 * w)
        a = np.concatenate([a[:, :SEAM] * w + a[:, n:] * (1 - w), a[:, SEAM:n]], axis=1).T
    return a


def stuff(sheet, col, row, contrast, part):
    a = sheet[row * SWATCH + 6:(row + 1) * SWATCH - 6, col * SWATCH + 6:(col + 1) * SWATCH - 6].astype(np.float64)
    if part:
        x, y, n = part
        a = a[y:y + n, x:x + n]
    a = seamless(a)
    a = np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((SIZE, SIZE), Image.BICUBIC), dtype=np.float64)
    a -= wrapped_blur(a, 90)
    a *= contrast / a.std()
    a = 128 + 100 * np.tanh(a / 100)
    return np.clip(a - a.mean() + 128, 0, 255)


def skin():
    """Bare skin: nearly plain."""
    rng = np.random.default_rng(210)
    a = np.zeros((SIZE, SIZE))
    for r, k in ((36, 3), (10, 2)):
        n = wrapped_blur(rng.standard_normal((SIZE, SIZE)), r)
        a += k * n / n.std()
    return np.clip(128 + a, 0, 255)


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def face(sheet, col, row):
    """(rgb, mask): against the skin where the mask is 255; where it is 0 the root of the light itself, as the game squares it."""
    w, h = CELL
    lit = linear(sheet[row * h + 2:(row + 1) * h - 2, col * w + 2:(col + 1) * w - 2].astype(np.float64) / 255)
    ground = np.median(lit.reshape(-1, 3), axis=0)
    ratio = lit / ground
    y, x = np.mgrid[2:h - 2, 2:w - 2]
    near = np.min([np.hypot((x - ex) / EYE[0], (y - ey) / EYE[1]) for ex, ey in EYES], axis=0) < 1
    own = np.where(near & (ratio[..., 2] > 1.35), 1.0, 0.0)  # nothing else there is bluer than skin
    edge = np.minimum(np.minimum(x, w - x) / 30, np.minimum(y, h - y) / 26).clip(0, 1)  # skin and nothing else at the edges
    ratio = 1 + (ratio - 1) * edge[..., None]
    x0, y0, x1, y1 = MOUTH
    beyond = np.maximum(np.maximum(x0 - x, x - x1), np.maximum(y0 - y, y - y1))
    ratio = 1 + (ratio - 1) * np.clip(beyond / SOFT, 0, 1)[..., None]
    rgb = np.where(own[..., None] > 0.5, np.sqrt(np.clip(lit, 0, 1)), np.clip(ratio / 2, 0, 1)) * 255
    out, mask = np.full((FACE, FACE, 3), 127.5), np.full((FACE, FACE), 255.0)
    at = (FACE - WIDE) // 2
    size = (WIDE, FACE)
    small = [np.asarray(Image.fromarray(rgb[..., k].astype(np.float32), 'F').resize(size, Image.LANCZOS)) for k in range(3)]
    out[:, at:at + WIDE] = np.stack(small, axis=-1)
    mask[:, at:at + WIDE] = 255 * (1 - np.asarray(Image.fromarray((own > 0.5).astype(np.float32), 'F').resize(size, Image.LANCZOS)))
    return np.clip(out, 0, 255), np.clip(mask, 0, 255)


def mouth(sheet, i):
    """(rgb, mask) of mouth `i`, as of a face, a quarter of a layer wide and high."""
    row, col, w, h, n = i // 4, i % 4, 384, 256, SIZE // 4
    lit = linear(sheet[row * h:(row + 1) * h, col * w:(col + 1) * w].astype(np.float64) / 255)
    if row == 0:
        cw, ch = w / CLOSED, h / CLOSED
        box = ((w - cw) / 2, (h - ch) / 2, (w + cw) / 2, (h + ch) / 2)
        lit = np.stack([np.asarray(Image.fromarray(lit[..., k].astype(np.float32), 'F').resize((w, h), Image.BICUBIC, box=box)) for k in range(3)], axis=-1)
    ground = np.median(lit.reshape(-1, 3), axis=0)
    ratio = lit / ground
    own = np.where(ratio[..., 2] > 1.12, 1.0, 0.0)  # teeth
    dark = np.clip((0.75 - ratio[..., 1]) / 0.2, 0, 1)  # paint, not the unevenness of the skin round it
    ratio = 1 + (ratio - 1) * np.maximum(dark, own)[..., None]
    if row:
        ratio = ratio ** DEEP
    y, x = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(x, w - 1 - x) / 12, np.minimum(y, h - 1 - y) / 8).clip(0, 1)
    ratio = 1 + (ratio - 1) * edge[..., None]
    rgb = np.where(own[..., None] > 0.5, np.sqrt(np.clip(lit, 0, 1)), np.clip(ratio / 2, 0, 1)) * 255
    small = [np.asarray(Image.fromarray(rgb[..., k].astype(np.float32), 'F').resize((n, n), Image.LANCZOS)) for k in range(3)]
    mask = np.asarray(Image.fromarray(own.astype(np.float32), 'F').resize((n, n), Image.LANCZOS))
    return np.clip(np.stack(small, axis=-1), 0, 255), np.clip(255 * (1 - mask), 0, 255)


def uri(a, quality):
    buf = io.BytesIO()
    Image.fromarray(np.round(a).astype(np.uint8)).save(buf, 'JPEG', quality=quality, optimize=True, subsampling=0)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    grey = np.asarray(Image.open(os.path.join(HERE, 'stuffs.webp')).convert('L'))
    faces = np.asarray(Image.open(os.path.join(HERE, 'faces.webp')).convert('RGB'))
    layers = [{'name': n, 'uri': uri(stuff(grey, c, r, k, p), 70)} for n, c, r, k, p in STUFFS]
    layers.append({'name': 'skin', 'uri': uri(skin(), 60)})
    for row, name in enumerate(('men', 'women')):
        rgb, mask = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))
        for i in range(4):
            at = np.s_[(i // 2) * FACE:(i // 2 + 1) * FACE, (i % 2) * FACE:(i % 2 + 1) * FACE]
            rgb[at], mask[at] = face(faces, i, row)
        layers.append({'name': name, 'uri': uri(rgb, 88), 'mask': uri(mask, 75)})
    sheet = np.asarray(Image.open(os.path.join(HERE, 'mouths.webp')).convert('RGB'))
    rgb, mask, n = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE)), SIZE // 4
    for i in range(16):
        at = np.s_[(i // 4) * n:(i // 4 + 1) * n, (i % 4) * n:(i % 4 + 1) * n]
        rgb[at], mask[at] = mouth(sheet, i)
    layers.append({'name': 'mouths', 'uri': uri(rgb, 88), 'mask': uri(mask, 75)})
    with open(OUT, 'w') as f:
        f.write('// Written by tools/skins/build.py. Do not edit.\nRome.data.define("skins", '
                + json.dumps({'size': SIZE, 'layers': layers}, separators=(',', ':')) + ');\n')
    print(', '.join('%s %d KB' % (x['name'], len(x['uri']) // 1024) for x in layers), '; in all %d KB' % (os.path.getsize(OUT) // 1024))


if __name__ == '__main__':
    main()
