"""The two basalt pavings of the streets, for tools/textures/build.py: a height field of separate stones with earth between
them, coloured and shaded. Seamless squares, made from nothing but numbers (Pillow and numpy).

    great   the main streets: big blocks worn round, 0.74 m across on average, earth in the joints, as on the Via Appia
    small   the lanes: stones of 0.165 m set close

`layer(name)` gives (picture, mask, mean colour): the picture holds each channel over its mean, half of it, in linear light, so
that the palette's colour (the mean) times this layer gives the paving; the mask holds a number of its own, 0 to 1, for
every stone with the joint round it, by which `romeLane` (src/render/textures.js) leaves out stones where a lane is worn.

Lengths are metres. Light falls from the south, the foot of the picture. To try another look, change DESIGNS and run

    python3 tools/textures/paving.py out.png great
"""
import sys

import numpy as np
from PIL import Image

N = 2048      # px the stones are worked out at
SIZE = 512    # px of a layer


def lin(c):
    c = np.asarray(c, dtype=np.float32) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def of_hex(h):
    return lin([(h >> 16) & 255, (h >> 8) & 255, h & 255])


# size: metres of a repeat; stone, spread: how large the stones are and how unequal; merge: share of neighbours that are one stone;
# warp: how far their sides wander; soft, round: rounding of the corners and of the shoulders; joint: half the width of a joint;
# dome, tilt, level: how uneven the tops lie; rough, pits, chips, crack: the state of the stone; fill, fillvar: how high the earth stands;
# stain, staindepth: earth washed over the edges; wear: how much paler the tops are; lichen; tones: colours and their shares.
DESIGNS = {
    'great': dict(seed=40, size=5.4, stone=0.74, spread=0.20, merge=0.10, warp=0.012, soft=0.030, joint=0.009, round=0.10, dome=0.022, tilt=0.012, level=0.006,
                  rough=0.0030, pits=0.35, chips=0.5, crack=0.18, fill=-0.034, fillvar=0.006, stain=0.45, staindepth=0.06, wear=0.50, lichen=0.40,
                  tones=[(0x7b7d80, 5), (0x8a8a88, 4), (0x6d7074, 3), (0x928b80, 2)], tonevar=0.10, earth=(0x574d40, 0x776b5a)),
    'small': dict(seed=46, size=3.0, stone=0.165, spread=0.18, merge=0.04, warp=0.0035, soft=0.010, joint=0.004, round=0.042, dome=0.011, tilt=0.008, level=0.003,
                  rough=0.0010, pits=0.10, chips=0.3, crack=0.0, fill=-0.020, fillvar=0.003, stain=0.30, staindepth=0.018, wear=0.6, lichen=0.0,
                  tones=[(0x787b7f, 5), (0x8a8a88, 4), (0x666a70, 3), (0x93897c, 2.2), (0x7e726a, 1)], tonevar=0.13, earth=(0x4a4134, 0x685c48)),
}
SUN = 0.55                                  # share of the light that comes from one side
LIGHT = np.array([-0.45, 0.62, 0.80]) / np.linalg.norm([-0.45, 0.62, 0.80])   # x right, y down the picture, up


class Field:
    """Fields that repeat every `size` metres: noise, and blurring round the edges of the square."""

    def __init__(self, seed, size):
        self.rng = np.random.default_rng(seed)
        f = np.fft.fftfreq(N, 1 / N).astype(np.float32)
        fx = f[:N // 2 + 1].copy()
        fx[-1] = N / 2
        self.k = np.hypot(f[:, None], np.abs(fx)[None, :]) / size             # waves to the metre
        self.k[0, 0] = 1e-6

    def noise(self, lo, hi, beta):
        """Waves from `hi` down to `lo` metres long, the longer the stronger by `beta`: mean 0, deviation 1."""
        k = self.k
        g = k ** -beta * np.exp(-(k * lo) ** 2 * 1.2) * (1 - np.exp(-(k * hi) ** 2 * 1.2))
        g[0, 0] = 0
        a = np.fft.irfft2(np.fft.rfft2(self.rng.standard_normal((N, N), dtype=np.float32)) * g, s=(N, N)).astype(np.float32)
        return a / a.std()

    def blur(self, a, metres):
        return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * metres * self.k) ** 2), s=(N, N)).astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def wrap(d, s):
    return d - s * np.round(d / s)


def layout(rng, size, stone, spread):
    """Centres of the stones and their weights: the largest first, each where there is most room, then evened out a little."""
    n = int(round((size / stone) ** 2))
    r = stone * 0.5 * np.exp(rng.normal(0, spread, n))
    p = np.zeros((0, 3))
    for i in np.argsort(-r):
        c = rng.uniform(0, size, (14, 2))
        if len(p):
            d = np.hypot(*np.moveaxis(wrap(c[:, None] - p[None, :, :2], size), -1, 0)) - p[None, :, 2] - r[i]
            c = c[np.argmax(d.min(1))][None]
        p = np.vstack([p, [c[0, 0], c[0, 1], r[i]]])
    pts, w = p[:, :2], p[:, 2] ** 2 * 0.55
    G = 220
    g = (np.mgrid[0:G, 0:G].reshape(2, -1).T[:, ::-1] + 0.5) * size / G
    for _ in range(2):
        d = wrap(g[:, None] - pts[None], size)
        own = np.argmin((d ** 2).sum(-1) - w[None], 1)
        for i in range(n):
            m = own == i
            if m.any():
                pts[i] = (pts[i] + 0.6 * d[m, i].mean(0)) % size
    return pts, w


def stones(size, stone, pts, w, warp, group, soft):
    """For every pixel the stone it belongs to, how far it is from that stone's edge, and where it lies from its centre."""
    off = np.array([(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)]) * size
    P = (pts[None] + off[:, None]).reshape(-1, 2)
    of = np.tile(np.arange(len(pts)), 9)
    own, edge, rel = np.empty((N, N), np.int32), np.empty((N, N), np.float32), np.empty((N, N, 2), np.float32)
    xs = (np.arange(N) + 0.5) * size / N
    B = 64
    reach = B * size / N * 0.71 + 2.6 * stone
    for y0 in range(0, N, B):
        for x0 in range(0, N, B):
            X, Y = np.meshgrid(xs[x0:x0 + B], xs[y0:y0 + B])
            q = np.stack([X + warp[0][y0:y0 + B, x0:x0 + B], Y + warp[1][y0:y0 + B, x0:x0 + B]], -1).reshape(-1, 2)
            j = np.flatnonzero(np.hypot(*(P - q.mean(0)).T) < reach)
            c, g = P[j], group[of[j]]
            pw = ((q[:, None] - c[None]) ** 2).sum(-1) - w[of[j]]
            o = np.argmin(pw, 1)
            sep = np.linalg.norm(c[:, None] - c[None], axis=2)
            e = (pw - pw[np.arange(len(q)), o][:, None]) / (2 * np.maximum(sep[o], 1e-6))
            e[g[None] == g[o][:, None]] = 9
            here = np.s_[y0:y0 + B, x0:x0 + B]
            edge[here] = (-soft * np.log(np.exp(-np.minimum(e, 1.0) / soft).sum(1) + 1e-30)).reshape(B, B)
            own[here] = g[o].reshape(B, B)
            rel[here] = (q - c[o]).reshape(B, B, 2)
    return own, edge, rel


def paving(name):
    """The paving as seen from above in even light: (linear colour N x N x 3, the stone of every pixel)."""
    c = DESIGNS[name]
    s = c['size']
    rng, F = np.random.default_rng(c['seed']), Field(c['seed'] + 1000, s)
    pts, w = layout(rng, s, c['stone'], c['spread'])
    n = len(pts)
    group, taken = np.arange(n), np.zeros(n, bool)           # some neighbours are one stone, so that not every stone is a plain convex cell
    d = np.hypot(*np.moveaxis(wrap(pts[:, None] - pts[None], s), -1, 0))
    np.fill_diagonal(d, 9)
    for i in rng.permutation(n)[:int(c['merge'] * n)]:
        j = int(np.argmin(d[i] + taken * 9))
        if not taken[i] and not taken[j] and w[i] + w[j] < 3 * w.mean():
            group[j] = i
            taken[i] = taken[j] = True
    warp = [c['warp'] * F.noise(0.16, 0.7, 1.6) + 0.0012 * F.noise(0.02, 0.12, 1.0) for _ in range(2)]
    own, edge, rel = stones(s, c['stone'], pts, w, warp, group, c['soft'])
    M = 2 * n
    fine, mid, broad = F.noise(0.012, 0.09, 1.0), F.noise(0.05, 0.35, 1.2), F.noise(0.3, 2.0, 1.2)
    e = edge - c['joint'] * (1 + 0.28 * mid) - c['chips'] * 0.006 * np.maximum(fine - 0.7, 0)       # flakes are off the rims

    # height of the stones over the level of the street, and of the earth between them
    tilt, level = rng.normal(0, c['tilt'], (M, 2)).astype(np.float32), rng.normal(0, c['level'], M).astype(np.float32)
    depth = max(0.016, c['round'] * 0.42)
    shoulder = np.sqrt(np.clip(1 - (1 - np.clip(e / c['round'], 0, 1)) ** 2, 0, 1)) - 1
    inner = np.clip(e / (c['stone'] * 0.42), 0, 1)
    h = depth * shoulder - c['dome'] * (1 - inner) ** 2 + level[own] + (tilt[own] * rel).sum(-1)
    waves = F.noise(0.05, 0.45, 1.6)
    h += c['rough'] * waves * 1.5 + c['rough'] * 0.22 * F.noise(0.008, 0.05, 1.0)
    pit = smooth(1.55, 2.1, F.noise(0.004, 0.012, 0.2) + 0.45 * mid) * c['pits']
    h -= 0.004 * pit
    h = np.where(e > 0, h, -depth - 0.02 + 0.5 * e).astype(np.float32)
    grit = F.noise(0.004, 0.02, 0.3)
    fill = np.maximum(c['fill'] + c['fillvar'] * (0.9 * broad + 0.6 * mid) + 0.0011 * grit, -depth - 0.012)
    earthy = smooth(-0.0012, 0.0016, fill - h)

    # the stones: each its own tone, clouded and flecked; a little greyer than they are, for the game's grading makes colours stronger
    share = np.array([q for _, q in c['tones']], dtype=float)
    tone = np.array([of_hex(k) for k, _ in c['tones']])[rng.choice(len(share), M, p=share / share.sum())] * np.exp(rng.normal(0, c['tonevar'], (M, 1)))
    grey = tone.mean(1, keepdims=True)
    col = (grey + (tone - grey) * 0.62)[own].astype(np.float32)
    speck = F.noise(0.003, 0.010, 0.0)
    col *= (1 + 0.055 * waves + 0.055 * F.noise(0.03, 0.5, 1.5) + 0.085 * speck + 0.05 * F.noise(0.007, 0.03, 0.5))[..., None]
    col *= 1 + 0.018 * F.noise(0.08, 0.9, 1.3)[..., None] * np.array([1.0, 0.2, -1.0], np.float32)          # iron in one place, blue in another
    if c['crack']:                                                                                        # a few are cracked across
        r2 = np.random.default_rng(c['seed'] + 77)
        a = r2.uniform(0, np.pi, M)[own]
        off = np.abs(rel[..., 0] * np.cos(a) + rel[..., 1] * np.sin(a) + r2.uniform(-0.12, 0.12, M)[own] + 0.012 * F.noise(0.12, 0.8, 2.6) + 0.007 * mid + 0.0025 * fine)
        line = smooth(0.0028, 0.0010, off) * (rng.random(M) < c['crack'])[own] * (e > 0.004)
        col *= (1 - 0.62 * line)[..., None]
        h -= 0.004 * line
    if c['lichen']:
        crust = smooth(1.55, 2.3, F.noise(0.04, 0.26, 1.3) + 0.45 * broad + 0.22 * fine) * smooth(0.0, 0.02, e) * c['lichen']
        col = col * (1 - crust[..., None]) + crust[..., None] * of_hex(0xb4b3a2) * (1 + 0.1 * speck)[..., None]
    top = smooth(-0.5 * depth, 0.2 * depth, h - F.blur(h, 0.25)) * smooth(0.0, 0.7, inner)
    col *= (1 + c['wear'] * (0.42 * top - 0.10))[..., None]                                               # tops are worn pale
    rim = np.exp(-((e - 0.006) / 0.006) ** 2) * smooth(0.6, 1.8, fine) * (0.5 + 0.5 * c['chips'])
    col *= (1 + 0.35 * rim)[..., None] * (1 - 0.72 * pit)[..., None]

    # the earth, in the joints and washed over the edges and into the hollows
    dark, pale = of_hex(c['earth'][0]), of_hex(c['earth'][1])
    earth = (dark + (pale - dark) * smooth(-1.4, 1.4, 0.7 * mid + 0.6 * broad)[..., None]) * (1 + 0.17 * grit + 0.08 * fine)[..., None]
    pebble = 0.6 * smooth(1.25, 1.7, F.noise(0.006, 0.016, 0.1))[..., None]
    earth = earth * (1 - pebble) + pebble * of_hex(0x9a958b) * (0.8 + 0.2 * speck)[..., None]
    stain = c['stain'] * np.exp(-np.maximum(e, 0) / c['staindepth']) * smooth(-1.2, 1.2, mid + 0.6 * fine)
    stain = np.clip(stain + smooth(0.004, -0.010, h - F.blur(h, 0.12)) * 0.35 * c['stain'], 0, 0.9)[..., None]
    col = col * (1 - stain) + stain * (0.45 * col + 0.55 * earth)
    col = col * (1 - earthy[..., None]) + earthy[..., None] * earth

    # light: hollows see less of the sky, and one side of every stone is a little brighter
    H = F.blur(np.maximum(h, fill), 0.0016)
    shut = sum(k * np.maximum(F.blur(H, r) - H, 0) for r, k in ((0.008, 26), (0.025, 17), (0.07, 9)))
    gx, gy = [np.clip((np.roll(H, -1, a) - np.roll(H, 1, a)) * N / (2 * s), -2.2, 2.2) for a in (1, 0)]
    facing = np.clip((LIGHT[2] - gx * LIGHT[0] - gy * LIGHT[1]) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, None) / LIGHT[2]
    col = np.maximum(col, 0.004) * (np.exp(-1.15 * shut) * np.clip(1 - SUN + SUN * facing, 0.12, 1.65))[..., None]
    return np.clip(col, 0, 1).astype(np.float32), own


def layer(name):
    col, own = paving(name)
    f = N // SIZE
    a = col.reshape(SIZE, f, SIZE, f, 3).mean(axis=(1, 3))
    mean = a.reshape(-1, 3).mean(axis=0)
    mask = np.random.default_rng(DESIGNS[name]['seed'] + 5).random(own.max() + 1)[own[f // 2::f, f // 2::f]]
    return (Image.fromarray(np.clip(a / mean * 127.5 + 0.5, 0, 255).astype(np.uint8), 'RGB'), Image.fromarray((mask * 255 + 0.5).astype(np.uint8), 'L'),
            [int(v) for v in srgb(mean) * 255 + 0.5])


if __name__ == '__main__':
    Image.fromarray((srgb(paving(sys.argv[2])[0]) * 255 + 0.5).astype(np.uint8)).save(sys.argv[1])
