"""Roman roof tiles as a layer of the game's texture array: flat pans (tegulae) with a raised rim along each side, and half-round
covers (imbrices) over the joints between them. Used by build.py; run on its own it writes a picture to look at:

    python3 tools/textures/rooftiles.py out.png

One repeat holds COLS pans across and ROWS courses down the slope: u runs along the eaves, v down the slope. A cover lies on every
whole number of columns and a pan between two of them. `romeTiles` in src/render/textures.js deals the pans and the covers of a roof
out from this picture at random, one by one, so everything here keeps inside its own cell and no two roofs repeat. What differs
from roof to roof (the clay, repairs, soot, moss, broken tiles) is the shader's work; the picture holds only the shape and the wear of
the single tiles, in tones round 1.

`layer()` returns the tones (a mean of mid grey, as every layer) and a mask for the fourth channel: how far the surface leans along
the eaves, 128 for not at all, so that the covers are lit from the side the sun stands on.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

COLS, ROWS = 8, 7
SIZE = 512
FINE = 4                      # drawn this many times as large
COVER = (0.150, 0.185)        # half the width of a cover at its upper and its lower end, in columns
RIM = 0.045                   # the raised rim of a pan beside it


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(rng, cells_x, cells_y, n):
    """Smooth noise from -1 to 1 that repeats, with `cells_x` by `cells_y` cells in the picture."""
    g = rng.uniform(-1, 1, (cells_y, cells_x)).astype(np.float32)
    g = np.pad(g, 2, mode='wrap')
    k = n // 4
    im = Image.fromarray(g, 'F').resize((round(k * (cells_x + 4) / cells_x), round(k * (cells_y + 4) / cells_y)), Image.BICUBIC)
    x, y = round(k * 2 / cells_x), round(k * 2 / cells_y)
    return np.asarray(im.crop((x, y, x + k, y + k)).resize((n, n), Image.BILINEAR))


def draw():
    rng = np.random.default_rng(217)
    n = SIZE * FINE
    y, x = (np.mgrid[0:n, 0:n].astype(np.float32) + 0.5) / n
    gx, gy = x * COLS, y * ROWS
    row = np.floor(gy).astype(int)
    f = gy - row                                    # 0 under the lip of the tile above, 1 at a tile's own lower edge
    pan = np.floor(gx).astype(int)
    mid = np.floor(gx + 0.5).astype(int)
    off = gx - mid                                  # from the middle of the nearest cover, in columns
    half = COVER[0] + (COVER[1] - COVER[0]) * f
    s = np.clip(off / half, -1, 1)
    cover = np.abs(off) < half
    cell = np.where(np.abs(off) < 0.21, row * COLS + mid % COLS, ROWS * COLS + row * COLS + pan)      # the shader deals by the same line
    cells = 2 * ROWS * COLS

    # the clay: every tile a little lighter or darker, blotched by the fire, rough
    tone = 1 + rng.normal(0, 0.035, cells).astype(np.float32)[cell]
    blotch = 0.6 * noise(rng, 31, 23, n) + 0.4 * noise(rng, 83, 61, n)
    grain = 0.5 * noise(rng, 171, 171, n) + 0.5 * noise(rng, 401, 401, n)
    streak = noise(rng, 97, 13, n)
    h = tone * (1 + 0.15 * blotch + 0.07 * grain + 0.07 * streak)
    pits = smooth(0.74, 0.86, noise(rng, 263, 263, n))
    h *= 1 - 0.18 * pits

    # pans: hollow between their rims, dark at the foot of the covers, a shadow under the lip above and a light lower edge
    a = np.abs(off)
    foot = 1 - smooth(half, half + 0.075, a)
    rim = np.exp(-((a - half - RIM) / 0.016) ** 2)
    lip = np.where(f < 0.5, 1 - smooth(0.0, 0.14, f), 0)
    edge = smooth(0.945, 0.965, f) * (1 - smooth(0.985, 1.0, f))
    p = h * (0.98 - 0.5 * foot + 0.10 * rim) * (1 - 0.5 * lip ** 1.5) * (1 + 0.16 * edge) * (1 - 0.5 * smooth(0.988, 1.0, f))
    # covers: round, lighter along the crown, each lying over the end of the next
    clip = np.where(f < 0.5, 1 - smooth(0.0, 0.10, f), 0)
    c = h * (0.62 + 0.70 * np.sqrt(np.clip(1 - s * s, 0, 1))) * (1 - 0.5 * clip ** 1.5) * (1 + 0.13 * edge) * (1 - 0.5 * smooth(0.985, 1.0, f))
    t = np.where(cover, c, p)

    # what is on some of the pans only: a corner knocked off, a crack, the arcs a tile maker drew with the fingers, a stamp
    order = rng.permutation(ROWS * COLS)
    px = gx - pan - 0.5                             # across the pan from its middle
    m = f - 1                                       # up from its lower edge
    for k, i in enumerate(order[:26]):
        r0, c0 = divmod(int(i), COLS)
        at = (row == r0) & (pan == c0) & ~cover
        q, v = px[at], m[at] * 1.14                 # the same length both ways
        if k < 7:                                   # a corner gone: the tile below shows, in shade
            side = 1 if k % 2 else -1
            cut = (q * side - 0.30 + 0.02 * rng.uniform(-1, 1)) + (v + rng.uniform(0.03, 0.12)) * rng.uniform(0.7, 1.3) + 0.03 * grain[at]
            t[at] *= 1 - 0.55 * smooth(-0.004, 0.012, cut) * (1 - 0.4 * smooth(0.03, 0.16, cut))
        elif k < 13:                                # a crack
            slope, start = rng.uniform(-0.6, 0.6), rng.uniform(-0.15, 0.15)
            d = np.abs(q - start - slope * v - 0.012 * np.sin(v * 17 + k) - 0.006 * np.sin(v * 53))
            t[at] *= 1 - 0.5 * (1 - smooth(0.004, 0.013, d))
        elif k < 21:                                # two or three finger strokes in an arc at the lower edge
            d = np.hypot(q - rng.uniform(-0.04, 0.04), v + 0.03)
            w = np.zeros_like(d)
            for j in range(2 + k % 2):
                w = np.maximum(w, 1 - smooth(0.007, 0.019, np.abs(d - 0.13 - 0.045 * j)))
            t[at] *= 1 - 0.2 * w
        else:                                       # a round stamp
            d = np.hypot(q - rng.uniform(-0.08, 0.08), v + 0.3)
            t[at] *= 1 - 0.24 * (1 - smooth(0.004, 0.012, np.abs(d - 0.062))) - 0.12 * (1 - smooth(0.02, 0.05, d))

    # how the surface leans along the eaves: the round of the covers, and the rims
    lean = np.where(cover, 0.86 * np.sign(s) * np.abs(s) ** 1.3, 0)
    lean = lean + np.where(cover, 0, 0.35 * np.sign(off) * np.where(a > half + RIM, 1, -1) * np.exp(-((a - half - RIM) / 0.022) ** 2))
    return t, lean


def layer():
    t, lean = draw()
    shrink = lambda a: a.reshape(SIZE, FINE, SIZE, FINE).mean(axis=(1, 3))
    t, lean = shrink(t), shrink(lean)
    t = np.clip(t / t.mean() * 128, 0, 255)
    im = Image.fromarray((t + 0.5).astype(np.uint8)).convert('RGB')
    mask = Image.fromarray(np.clip(128 + 127 * lean + 0.5, 0, 255).astype(np.uint8), 'L')
    return im, mask


if __name__ == '__main__':
    im, mask = layer()
    out = Image.new('RGB', (SIZE * 2, SIZE))
    out.paste(im, (0, 0))
    out.paste(mask, (SIZE, 0))
    out.save(sys.argv[1])
