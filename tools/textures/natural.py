"""The natural surfaces of the game's texture array, for tools/textures/build.py: earth, sand, rock, leaves, timber, mortar and
dressed stone. Seamless squares, made from nothing but numbers (Pillow and numpy).

    dirt      trodden earth with grit and small stones     sand    fine grains, faint ripples, a few pebbles
    cliff     tufa and bare rock: fissures and ledges      moss    a mat of small leaves: trees, crops, grass, steep slopes
    concrete  mortar and grained stone, nearly even        timber  boards: the grain runs along u
    ashlar    squared blocks, courses of long sides and of ends in turn, 1.18 m by 0.59 m where a repeat is 4.72 m

`layer(name)` gives the picture. Only its brightness and a slight tint count: build.py brings the mean to mid grey, and the game
multiplies it by the palette's colour. The weather, the wear and the wood's fine grain are added by the shader
(src/render/textures.js), so the pictures stay calm. To look at them:

    python3 tools/textures/natural.py out.png
"""
import sys

import numpy as np
from PIL import Image

N = 1024      # px they are worked out at
SIZE = 512    # px of a layer


class Field:
    """Noise that repeats at the edges of the square. Lengths are parts of its side."""

    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.fy, self.fx = np.fft.fftfreq(N, 1 / N)[:, None], np.fft.rfftfreq(N, 1 / N)[None, :]

    def noise(self, lo, hi, beta=1.0, stretch=(1.0, 1.0)):
        """Waves from `hi` down to `lo` long, the longer the stronger by `beta`: mean 0, deviation 1. `stretch`: times as long along u, v."""
        k = np.hypot(self.fx * stretch[0], self.fy * stretch[1])
        k[0, 0] = 1e-6
        g = k ** -beta * np.exp(-(k * lo) ** 2 * 1.2) * (1 - np.exp(-(k * hi) ** 2 * 1.2))
        g[0, 0] = 0
        a = np.fft.irfft2(np.fft.rfft2(self.rng.standard_normal((N, N))) * g, s=(N, N))
        return a / a.std()

    def scatter(self, count, radius, spread=0.35, long=1.0, among=None):
        """Yields `count` shapes, the smallest first: where each lies (rows, columns), its own axes (-1 to 1 inside it) and its radius."""
        rng = self.rng
        for r in np.sort(radius * N * np.exp(rng.normal(0, spread, count))):
            cx, cy = rng.uniform(0, N, 2)
            n = int(np.ceil(r * long)) + 2
            ix, iy = np.arange(int(cx) - n, int(cx) + n + 1), np.arange(int(cy) - n, int(cy) + n + 1)
            x, y = np.meshgrid(ix + 0.5 - cx, iy + 0.5 - cy)
            a = rng.uniform(0, 2 * np.pi)
            yield np.ix_(iy % N, ix % N), (x * np.cos(a) + y * np.sin(a)) / (r * long), (y * np.cos(a) - x * np.sin(a)) / r, a


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def slope(h, scale):
    """Light from the upper left on a height field `h`: about 0, brighter where it faces the light."""
    return np.tanh(((np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.6 + (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.8) * scale)


def tint(g, t, amount):
    """Brightness `g` with a tint: warmer where `t` is high, cooler where it is low."""
    return g[..., None] * (1 + amount * np.clip(t, -2.5, 2.5)[..., None] * np.array([1.0, 0.1, -1.1]))


def dirt():
    F = Field(301)
    broad, mid, fine = F.noise(0.10, 0.6, 1.3), F.noise(0.02, 0.12, 1.1), F.noise(0.003, 0.02, 0.4)
    g = 1 + 0.022 * broad + 0.030 * mid + 0.050 * fine + 0.034 * slope(mid + 0.35 * fine, 2.0)
    for at, u, v, _ in F.scatter(1500, 0.0032, 0.42, 1.25):          # grit and small stones
        d = np.hypot(u, v)
        g[at] = np.where(d < 1, (0.94 + 0.42 * F.rng.random()) * (1.06 - 0.20 * d * d + 0.05 * (-u - v)), g[at] * (1 - 0.10 * smooth(1.6, 1.0, d)))
    return tint(g, broad + 0.6 * mid, 0.007)


def sand():
    F = Field(302)
    ripple, grain = F.noise(0.018, 0.09, 1.0, (1.7, 0.6)), F.noise(0.0022, 0.010, 0.1)
    g = 1 + 0.010 * F.noise(0.12, 0.6, 1.2) + 0.022 * ripple + 0.012 * slope(ripple, 3.0) + 0.048 * grain
    for at, u, v, _ in F.scatter(260, 0.0030, 0.35, 1.2):
        d = np.hypot(u, v)
        g[at] = np.where(d < 1, (0.84 + 0.22 * F.rng.random()) * (1.04 - 0.12 * d * d), g[at])
    return tint(g, ripple, 0.006)


def concrete():
    F = Field(303)
    g = 1 + 0.008 * F.noise(0.15, 0.7, 1.2) + 0.010 * F.noise(0.02, 0.15, 1.0) + 0.014 * F.noise(0.0025, 0.012, 0.2)
    g *= 1 - 0.05 * smooth(2.3, 2.9, F.noise(0.004, 0.012, 0.3))     # a few pores
    return np.repeat(g[..., None], 3, axis=2)


def cliff():
    F = Field(304)
    broad, mid, fine = F.noise(0.12, 0.6, 1.4, (0.8, 1.3)), F.noise(0.03, 0.16, 1.2, (0.7, 1.4)), F.noise(0.003, 0.03, 0.7)
    h = broad + 0.7 * mid + 0.16 * fine
    a, b = F.noise(0.05, 0.30, 1.7, (0.75, 1.25)), F.noise(0.03, 0.16, 1.5)
    crack = np.maximum(smooth(0.20, 0.02, np.abs(a + 0.08 * fine)) * smooth(-1.2, 0.2, mid), 0.7 * smooth(0.13, 0.02, np.abs(b + 0.08 * fine)) * smooth(-0.6, 0.6, broad))
    h += 0.5 * np.sign(a) * smooth(0.0, 0.5, np.abs(a))              # the rock on one side of a fissure stands out
    g = 1 + 0.016 * broad + 0.028 * mid + 0.050 * fine + 0.090 * slope(h, 5.0)
    g *= 1 - 0.34 * crack
    g *= 1 - 0.12 * smooth(1.7, 2.4, F.noise(0.005, 0.02, 0.4))      # the holes of tufa
    return tint(g, mid, 0.004)


def moss():
    """Leaves over leaves, the deeper the darker. The game uses it from 2 m (leaves of 3 to 6 cm) to 6 m a repeat (scrub on a slope)."""
    F = Field(305)
    clump = F.noise(0.04, 0.22, 1.1)
    g = np.full((N, N), 0.28) * (1 + 0.15 * F.noise(0.004, 0.02, 0.5))
    warm = np.zeros((N, N))
    top = np.zeros((N, N))
    for at, u, v, a in F.scatter(9000, 0.0085, 0.28, 1.9):
        wide = np.sqrt(np.clip(1 - np.abs(u) ** 1.6, 0, 1))          # pointed at both ends
        inside = np.abs(v) < wide
        z = F.rng.random() + 0.17 * clump[at] - 0.10 * (u * u + v * v)
        seen = inside & (z > top[at])
        tone = 0.52 + 0.58 * np.clip(z, 0, 1.4) + F.rng.normal(0, 0.07)
        lit = tone * (1 + 0.13 * v * np.cos(a + 0.9) - 0.10 * smooth(0.16, 0.0, np.abs(v)) - 0.13 * smooth(0.65, 1.0, np.abs(v) / np.maximum(wide, 1e-3)))
        g[at] = np.where(seen, lit, g[at])
        warm[at] = np.where(seen, F.rng.normal(0, 1), warm[at])
        top[at] = np.where(seen, z, top[at])
    out = tint(g, warm, 0.018)
    out[..., 1] *= 1.0 + 0.03 * np.clip(top, 0, 1)
    return out


def timber():
    F = Field(306)
    v = (np.arange(N) + 0.5)[:, None] / N
    boards = 12
    row = np.floor(v * boards).astype(int)
    grain, knots = F.noise(0.0035, 0.05, 0.9, (12.0, 1.0)), F.noise(0.02, 0.16, 1.2, (4.0, 1.0))
    rings = np.sin(2 * np.pi * (4.0 * boards * v + 0.55 * knots))
    g = 1 + 0.024 * grain + 0.020 * knots + 0.012 * rings + 0.012 * F.noise(0.0025, 0.01, 0.2, (6.0, 1.0))
    g = g * (1 + F.rng.normal(0, 0.020, boards))[row]
    edge = np.abs((v * boards + 0.5) % 1 - 0.5) * N / boards         # px to the joint of two boards
    g = g * (1 - 0.14 * smooth(3.0, 0.8, edge))
    return tint(g, knots, 0.005)


def ashlar():
    """Squared blocks as in the republican wall: a course of long sides, then a course of ends. Each block has its own tone, a
    worn edge and a few pits; the joints are open and dark."""
    F = Field(307)
    v, u = (np.mgrid[0:N, 0:N] + 0.5) / N
    rows = 8
    row = np.floor(v * rows).astype(int)
    cols = np.where(row % 2, 8, 4)
    x = u * cols + np.array([0, 0.45, 0.31, 0.62, 0.12, 0.4, 0.55, 0.7])[row] + 0.012 * F.noise(0.02, 0.2, 1.0)
    col = np.floor(x).astype(int) % cols
    d = np.minimum(np.abs((v * rows + 0.5) % 1 - 0.5) / rows, np.abs((x + 0.5) % 1 - 0.5) / cols) * N + 1.1 * F.noise(0.004, 0.03, 0.8)
    fine, broad = F.noise(0.0025, 0.02, 0.5), F.noise(0.03, 0.3, 1.2)
    tone = np.clip(F.rng.normal(1, 0.075, (rows, 8)), 0.84, 1.14)
    g = (1 + 0.022 * broad + 0.022 * fine) * tone[row, col]
    g *= 1 - 0.16 * smooth(1.5, 2.6, F.noise(0.006, 0.03, 0.6))                         # pits
    g *= (1 - 0.5 * smooth(5.0, 1.6, d)) * (1 + 0.05 * smooth(5, 8, d) * smooth(16, 8, d))
    return np.repeat(g[..., None], 3, axis=2)


MAKERS = {f.__name__: f for f in (ashlar, cliff, moss, concrete, dirt, timber, sand)}


def layer(name):
    a = MAKERS[name]()
    a = a.reshape(SIZE, N // SIZE, SIZE, N // SIZE, 3).mean(axis=(1, 3))
    return Image.fromarray(np.clip(a / a.mean() * 128 + 0.5, 0, 255).astype(np.uint8), 'RGB')


if __name__ == '__main__':
    sheet = Image.new('RGB', (len(MAKERS) * (SIZE + 4), SIZE))
    for i, name in enumerate(MAKERS):
        sheet.paste(layer(name), (i * (SIZE + 4), 0))
    sheet.save(sys.argv[1] if len(sys.argv) > 1 else 'natural.png')
