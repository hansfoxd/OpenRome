"""The weather on walls and terraces: two layers of the texture array, `worn` and `worn2`, whose channels each hold a grey picture of their own.
The pictures were painted by the picture tool of ChatGPT into the templates in wear/, from the words beside them.

worn    red    places where plaster has fallen off, each half the width and the whole height: a large one, and two small ones; 127.5 is plain wall
        green  where the masonry lies open in them
        blue   the stain of rain under the eaves, from the top of the picture down
        alpha  the brushwork of a plastered wall 13 m wide, around 128
worn2   red    the floor of a terrace 9 m wide, around 128
        green  nothing yet
        blue   how soon paint comes off a wall 8 m wide: 0 last, 255 first
        alpha  a wall of squared blocks, 8 to a course and 16 courses, around 128

What the game does with them is `romeAged` in src/render/textures.js.
"""
import os

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wear')
S = 512


def load(name, mode='L'):
    return np.asarray(Image.open(os.path.join(HERE, name + '.webp')).convert(mode), dtype=np.float64)


def picture(a):
    return Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8))


def size(a, w, h=None):
    return np.asarray(picture(a).resize((w, h or w), Image.LANCZOS), dtype=np.float64)


def blur(a, r):
    return np.asarray(picture(a).filter(ImageFilter.GaussianBlur(r)), dtype=np.float64)


def even(w, contrast, over=0.14):
    """A picture without its broad light and dark, its sides melted into each other so that it repeats, around 128."""
    w = w - blur(w, w.shape[0] * 0.2)
    e = int(w.shape[0] * over)
    for _ in range(2):
        c = w.shape[1] - e
        f = np.linspace(0, 1, e)[None, :]
        o = w[:, :c].copy()
        o[:, :e] = w[:, :e] * f + w[:, c:] * (1 - f)
        w = o.T
    w = size(128 + w * contrast, S)
    return w + 128 - w.mean()


def whole(w):
    """A picture without its thin dark lines: the cracks, which have no reason to be where they are."""
    k = max(3, int(w.shape[0] / 1254 * 17) | 1)
    im = picture(w)
    shut = np.asarray(im.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k)), dtype=np.float64)
    line = np.asarray(picture((shut - w > 14) * 255.0).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(2)), dtype=np.float64) / 255
    return w * (1 - line) + blur(shut, 3) * line


def margin(n, soft=22):
    y, x = np.mgrid[0:n, 0:n]
    return np.clip((np.minimum.reduce([x, y, n - 1 - x, n - 1 - y]) - 4) / soft, 0, 1)


def plaster():
    m = load('marks', 'RGB')
    base = np.median(m.reshape(-1, 3), axis=0)
    grey = np.array([.3, .59, .11])
    lum = m @ grey / (base @ grey)
    red = np.clip(((m[..., 0] - m[..., 2]) / (m[..., 0] + 1) - (base[0] - base[2]) / base[0] - .28) / .12, 0, 1)
    H = S // 2
    tone, hole = np.zeros((S, S)), np.zeros((S, S))
    for i in range(2):
        box = slice(0, 512), slice(i * 512, i * 512 + 512)
        im = picture(red[box] * 255)
        for f in (ImageFilter.MaxFilter, ImageFilter.MaxFilter, ImageFilter.MinFilter, ImageFilter.MinFilter):  # the mortar between the bricks, too
            im = im.filter(f(9))
        h = np.asarray(im, dtype=np.float64) / 255
        # the game lays its own bricks in a hole: of the picture only the shade under the broken rim stays
        shade = np.clip(.55 + .62 * np.clip(np.roll(blur(h * 255, 14) / 255, 14, axis=0) * 1.6 - .6, 0, 1), 0, 1.05)
        w = margin(512)
        t = 1 + (lum[box] * (1 - h) + shade * h - 1) * w
        q = slice(0, S), slice(i * H, i * H + H)
        tone[q], hole[q] = size(t * 127.5, H, S), size(h * w * 255, H, S)
    s = size(np.clip(1 - lum[545:1000, 612:912], 0, 1) * 255, 256, S) / 255  # the stain, and beside it the same shorter and turned over
    at = np.linspace(0, 1, S)
    short = np.stack([np.interp(at * 1.55, at, s[:, k], right=0) for k in range(256)], 1)
    s = np.concatenate([s, short[:, ::-1]], 1)
    s = np.clip((.5 * s + .25 * np.roll(s, 9, 1) + .25 * np.roll(s, -9, 1)) * 1.6, 0, 1)
    s[-14:] = 0
    w = load('wall')
    for a, b in ((255, 288), (358, 392), (858, 894), (648, 680)):  # pale straight streaks that do not look like rain
        for k in range(a, b):
            f = (k - a) / (b - a)
            w[:, k] = w[:, a - 1] * (1 - f) + w[:, b] * f
    w = whole(w)
    return np.stack([tone, hole, s * 255], -1), even(w, 2.4)


def others():
    p = size(load('paint'), S)
    lo, hi = np.percentile(p, 2), np.percentile(p, 99.5)
    d = load('stone')
    d = size(128 + (d - d.mean()) * 2.6, S)
    return np.stack([even(whole(load('terrace')), 2.2), np.zeros((S, S)), (p - lo) / (hi - lo) * 255], -1), d


def layers():
    """[(name, colour picture, grey picture for the fourth channel)]"""
    out = []
    for name, make in (('worn', plaster), ('worn2', others)):
        rgb, a = make()
        out.append((name, picture(rgb), picture(a)))
    return out


if __name__ == '__main__':
    for name, rgb, a in layers():
        rgb.save('/tmp/' + name + '.png')
        a.save('/tmp/' + name + '-a.png')
