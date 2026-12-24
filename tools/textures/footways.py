"""The mortar footways that house owners at Pompeii laid before their doors, for
tools/textures/build.py. Seamless squares made from numbers; u runs along the street, v across it (world/footways.js).

    grid      white stones set in rows in a dark ground, as before the House of the Faun
    lattice   crushed brick in mortar with white chips in a net of long diamonds, as before the House of the Boar
    chips     pieces of many-coloured marble thrown into a thick mortar, as before the House of the Cockerel

`layer(name)` gives (picture, colour): the picture holds half of each channel over that colour, in linear light. White
stones are far more than twice as bright as the ground they lie in, so the colour is not the mean, as in paving.py, but one
that keeps them in range.
"""
import sys

import numpy as np
from PIL import Image

from paving import of_hex, smooth, srgb

N = 1024
SIZE = 512
# size: metres of a repeat (as in src/render/textures.js); base: the colour the layer is made for (render/palette.js)
DESIGNS = {
    'grid': dict(seed=71, size=1.44, base=0x8f8b84),
    'lattice': dict(seed=72, size=1.44, base=0xb08c78),
    'chips': dict(seed=73, size=1.8, base=0xb39a88),
}


def noise(rng, waves, beta=1.2):
    """Seamless noise of up to `waves` waves to the side: mean 0, deviation 1."""
    f = np.fft.fftfreq(N, 1 / N)
    k = np.hypot(f[:, None], f[None, :])
    k[0, 0] = 1e9
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * k ** -beta * (k < waves)).real
    return a / a.std()


def pieces(rng, col, at, tones, size, turn=None):
    """Sets a stone at each of `at` (metres): a polygon of `size` (least, most half width), worn at the rim."""
    s = N / size
    for x, y, r0, r1 in at:
        r = rng.uniform(r0, r1) * s
        n = int(r * 1.6) + 2
        cx, cy = x * s, y * s
        ix, iy = np.arange(int(cx) - n, int(cx) + n + 1), np.arange(int(cy) - n, int(cy) + n + 1)
        X, Y = np.meshgrid(ix + 0.5 - cx, iy + 0.5 - cy)
        sides = rng.integers(4, 7)
        way = rng.uniform(0, 6.28) + (np.arange(sides) + rng.uniform(-0.22, 0.22, sides)) * 2 * np.pi / sides
        far = rng.uniform(0.72, 1.05, sides) * r
        e = np.min([f - (X * np.cos(w) + Y * np.sin(w)) for w, f in zip(way, far)], axis=0)       # px inside the rim
        cover = np.clip(e + 0.5, 0, 1)[..., None]
        tone = of_hex(tones[rng.integers(len(tones))]) * rng.uniform(0.82, 1.12)
        lit = 0.8 + 0.2 * smooth(0, 3, e)[..., None]
        J, I = np.meshgrid(ix % N, iy % N)
        rim = np.clip(1.6 - np.abs(e + 0.8), 0, 1)[..., None] * 0.35                              # a dark line round it
        col[I, J] = col[I, J] * (1 - rim) * (1 - cover) + cover * tone * lit
    return col


def ground(rng, dark, pale, specks, share):
    a = smooth(-1.6, 1.6, 0.7 * noise(rng, 9) + 0.5 * noise(rng, 60, 0.6))[..., None]
    col = of_hex(dark) * (1 - a) + of_hex(pale) * a
    grit = noise(rng, 330, 0.0)
    for k, tone in enumerate(specks):                                                          # crushed brick, lava and lime in the mortar
        g = smooth(share, share + 0.35, noise(rng, 200, 0.0))[..., None] * 0.8
        col = col * (1 - g) + g * of_hex(tone)
    return col * (1 + 0.07 * grit)[..., None]


def make(name):
    c = DESIGNS[name]
    rng, s = np.random.default_rng(c['seed']), c['size']
    white = [0xe6dfd0, 0xd9d0bd, 0xefeade, 0xcfc8b8]
    j = lambda k: rng.normal(0, k)
    if name == 'grid':
        col = ground(rng, 0x35322f, 0x4a4540, [0x5e5850, 0x26241f], 1.5)
        n = 12
        at = [((i + 0.5) * s / n + j(0.004), (k + 0.5) * s / n + j(0.004), 0.014, 0.021) for i in range(n) for k in range(n) if rng.random() > 0.03]
        col = pieces(rng, col, at, white, s)
    elif name == 'lattice':
        col = ground(rng, 0x8f5f49, 0xa87860, [0xb5674a, 0x6b4a3c, 0xc9b49c], 1.55)
        at = []
        across, along = 4, 2                                                                    # diamonds 0.36 m across the street and 0.72 m along it
        for sign in (1, -1):
            for k in range(across):
                steps = 40 // along * along
                for i in range(steps):
                    u = (i + 0.5) / steps
                    at.append((u * s + j(0.003), ((k / across + sign * u * along / across) % 1) * s + j(0.003), 0.010, 0.016))
        col = pieces(rng, col, at, white, s)
    else:
        col = ground(rng, 0xa08672, 0xbba48e, [0x9c5f48, 0xd8cdb8, 0x6f6458], 1.45)
        marble = [0xe8e2d6, 0xe8e2d6, 0xd9cfbc, 0xd2a84e, 0x9d4a3c, 0x7d8f72, 0x5b6468, 0xb7a3a8, 0x6a3b4a, 0xc9c4b8]
        at, r = [], []
        for _ in range(9000):
            x, y, q = rng.uniform(0, s), rng.uniform(0, s), 0.012 + 0.034 * rng.random() ** 2
            if all(np.hypot((x - a + s / 2) % s - s / 2, (y - b + s / 2) % s - s / 2) > (q + p) * 0.98 for (a, b, _, _), p in zip(at, r)):
                at.append((x, y, q, q * 1.02))
                r.append(q)
            if len(at) >= 520:
                break
        col = pieces(rng, col, at, marble, s)
    worn = smooth(-1.8, 1.8, noise(rng, 5))[..., None]                                          # dirt trodden in here and there
    col = col * (0.84 + 0.2 * worn)
    return np.clip(col, 0, 1)


def layer(name):
    a = make(name)
    f = N // SIZE
    a = a.reshape(SIZE, f, SIZE, f, 3).mean(axis=(1, 3))
    return Image.fromarray(np.clip(a / of_hex(DESIGNS[name]['base']) * 127.5 + 0.5, 0, 255).astype(np.uint8), 'RGB'), DESIGNS[name]['base']


if __name__ == '__main__':
    Image.fromarray((srgb(make(sys.argv[2])) * 255 + 0.5).astype(np.uint8)).save(sys.argv[1])
