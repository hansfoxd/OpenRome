"""The hall as the painter shows it and the things in it: columns, platform, steps, pedestal, niches, Caesar's dais, chair and footstool, and the daggers.
Scene frame: X right, Y away from the painter, Z up, metres, the origin on the floor under the painter's eye."""
import numpy as np
from eye import at_depth, norm, EYE
from blocks import Body, along, grip
X0, X1, Y0, TOP = -7.05, 16.85, -7.25, 13.4          # the room of lm-0032, 24 by 20 m, a hand's breadth inside its walls; its back wall is brought forward for the niches
BACK = 11.9; PLAT = 8.3; STAGE = 1.0; PARA = 8.66; PARX = 1.12  # wall with the niches; the platform and its height; the parapet left of the steps, up to PARX
RISE, TREAD, N = .2, .2, 5; STEPS = PLAT - TREAD * (N - 1)
COLX = (-4.0, 13.8); COLY = (8.35, 9.7, 11.05, 4.3, 1.3, -1.7, -4.7); COLR = .33; ARCH = 6.3; GALLERY = 7.3
NICHES = ((2.6, .48), (4.9, .49), (7.1, .48)); NZ0, NZ1 = 3.18, 5.16  # centre, half width; sill, spring of the arch
SF = 1.04; PX0, PX1, PY0, PY1, PZ = -2.66, -1.5, 6.70, 7.52, EYE + (1.575 - EYE) * SF  # Pompey is set 4% farther from the eye than he was posed
GREEN = np.array((.022, .040, .036)); STONE = np.array((.30, .28, .26)); GREY = np.array((.23, .215, .22)); PALE = np.array((.42, .40, .38)); CLOTH = np.array((.016, .042, .045)); GOLD = np.array((.52, .33, .09)); RED = np.array((.50, .045, .03)); WOOD = np.array((.36, .19, .07)); STEEL = np.array((.30, .31, .33)); DARKSTEEL = np.array((.05, .05, .055)); GRIP = np.array((.035, .025, .02)); MARBLE = np.array((.62, .53, .41)); NICHE = np.array((.20, .19, .20))
OUT = []; PIECES = []
def noise(P, s, seed=0):
    r = np.random.RandomState(seed); o = np.zeros(len(P))
    for i in range(6): d = r.randn(3) * s; o += np.sin(P @ d + r.rand() * 6.3 + 1.3 * np.sin(P @ np.roll(d, 1) * .7))
    return o / 3
def put(name, V, T, col, smooth=False, vein=.06):
    V = np.asarray(V, float); C = np.tile(col, (len(V), 1)) if np.ndim(col) == 1 else np.asarray(col, float)
    OUT.append((name, V, np.asarray(T, int), C * (1 + vein * noise(V, 4, len(name)))[:, None], smooth))
def quads(nu, nv, wrap=False):
    T = []
    for j in range(nv - 1):
        for i in range(nu - (0 if wrap else 1)): a, b = j * nu + i, j * nu + (i + 1) % nu; T += [(a, b, b + nu), (a, b + nu, a + nu)]
    return T
def rect(o, u, v, h=.35):
    """A flat sheet from corner o along u and v, cut in squares of about h; faces along u x v."""
    o, u, v = map(np.asarray, (o, u, v)); nu, nv = int(np.linalg.norm(u) / h) + 2, int(np.linalg.norm(v) / h) + 2
    return np.array([o + u * i / (nu - 1) + v * j / (nv - 1) for j in range(nv) for i in range(nu)], float), quads(nu, nv)
def join(parts):
    V, T, n = [], [], 0
    for v, t in parts: V.append(np.asarray(v, float)); T.append(np.asarray(t) + n); n += len(v)
    return np.concatenate(V), np.concatenate(T)
def box(x0, x1, y0, y1, z0, z1, h=.35, skip=''):
    dx, dy, dz = x1 - x0, y1 - y0, z1 - z0; P = []
    if 'f' not in skip: P.append(rect((x0, y0, z0), (dx, 0, 0), (0, 0, dz), h))
    if 'b' not in skip: P.append(rect((x1, y1, z0), (-dx, 0, 0), (0, 0, dz), h))
    if 'l' not in skip: P.append(rect((x0, y1, z0), (0, -dy, 0), (0, 0, dz), h))
    if 'r' not in skip: P.append(rect((x1, y0, z0), (0, dy, 0), (0, 0, dz), h))
    if 't' not in skip: P.append(rect((x0, y0, z1), (dx, 0, 0), (0, dy, 0), h))
    if 'u' not in skip: P.append(rect((x0, y1, z0), (dx, 0, 0), (0, -dy, 0), h))
    return join(P)
def turned(cx, cy, prof, n=20):
    V = [(cx + r * np.cos(a), cy + r * np.sin(a), z) for r, z in prof for a in np.arange(n) * 2 * np.pi / n]; return np.array(V), quads(n, len(prof), True)
def moulded(x0, x1, y0, y1, prof, h=.3):
    """A block with a moulded outline: prof is (out, z)."""
    P = []
    for (a, z), (b, w) in zip(prof, prof[1:]):
        for c0, c1, d0, d1 in (((x0 - a, y0 - a), (x1 + a, y0 - a), (x0 - b, y0 - b), (x1 + b, y0 - b)), ((x1 + a, y0 - a), (x1 + a, y1 + a), (x1 + b, y0 - b), (x1 + b, y1 + b)), ((x1 + a, y1 + a), (x0 - a, y1 + a), (x1 + b, y1 + b), (x0 - b, y1 + b)), ((x0 - a, y1 + a), (x0 - a, y0 - a), (x0 - b, y1 + b), (x0 - b, y0 - b))):
            c0, c1, d0, d1 = np.array([*c0, z]), np.array([*c1, z]), np.array([*d0, w]), np.array([*d1, w]); nu, nv = int(np.linalg.norm(c1 - c0) / h) + 2, max(2, int(np.linalg.norm(d0 - c0) / h) + 2)
            P.append(([(c0 + (c1 - c0) * i / (nu - 1)) * (1 - j / (nv - 1)) + (d0 + (d1 - d0) * i / (nu - 1)) * j / (nv - 1) for j in range(nv) for i in range(nu)], quads(nu, nv)))
    a, z = prof[-1]; P.append(rect((x0 - a, y0 - a, z), (x1 - x0 + 2 * a, 0, 0), (0, y1 - y0 + 2 * a, 0), h)); return join(P)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def columns():
    for cx in COLX:
        for cy in COLY:
            z = STAGE if cy > PARA else 0; r = COLR; s = [(r * 1.42, z), (r * 1.42, z + .07), (r * 1.3, z + .1), (r * 1.36, z + .16), (r * 1.16, z + .2), (r * 1.2, z + .26), (r * 1.02, z + .3)]
            zs = np.linspace(z + .3, ARCH - .5, 9); s += [(r * (1 - .13 * ((q - z) / (ARCH - z)) ** 2), q) for q in zs]; put('base', *turned(cx, cy, s[:7]), PALE * .8, True); put('shaft', *turned(cx, cy, s[6:]), GREEN, True, .25)
            c = [(r * .9, ARCH - .5), (r * .98, ARCH - .44), (r * .95, ARCH - .38), (r * 1.3, ARCH - .14), (r * 1.25, ARCH - .12)]; put('capital', *turned(cx, cy, c), PALE, True); put('abacus', *box(cx - r * 1.4, cx + r * 1.4, cy - r * 1.4, cy + r * 1.4, ARCH - .12, ARCH), PALE)
        for z0, z1, e in ((ARCH, ARCH + .3, .3), (ARCH + .3, ARCH + .62, .33), (ARCH + .62, ARCH + .74, .45), (ARCH + .74, GALLERY, .38)): put('architrave', *box(cx - e, cx + e, Y0, BACK, z0, z1, .9, 'fb'), PALE * .85)
def aisles():
    for x0, x1 in ((X0, COLX[0]), (COLX[1], X1)): put('soffit', *rect((x0, BACK, GALLERY - .02), (x1 - x0, 0, 0), (0, Y0 - BACK, 0), 1.4), GREY * .8)
def platform():
    for i in range(N):
        y, z = STEPS + TREAD * i, RISE * i; put('step', *rect((PARX - .03, y, z), (X1 - PARX + .03, 0, 0), (0, 0, RISE), .3), PALE)
        if i < N - 1: put('tread', *rect((PARX - .03, y, z + RISE), (X1 - PARX + .03, 0, 0), (0, TREAD, 0), .3), PALE)
    p = [(.03, 0), (.03, .16), (0, .2), (0, 1.44), (.03, 1.47), (.05, 1.56), (.05, 1.66)]; put('parapet', *moulded(X0, PARX - .4, PARA, PARA + .1, p), GREY * 1.15)
    q = [(.05, 0), (.05, .2), (.0, .25), (0, 1.5), (.03, 1.53), (.09, 1.62), (.09, 1.72)]; put('pier', *moulded(PARX - .42, PARX + .02, STEPS + .02, PARA + .12, q), GREY * 1.3)
    put('seat', *moulded(1.75, 2.75, 9.0, 9.6, [(0, STAGE), (0, STAGE + .36), (.03, STAGE + .38), (.03, STAGE + .42)]), PALE); put('seat', *moulded(3.35, 4.3, 9.75, 10.3, [(0, STAGE), (0, STAGE + .5), (.03, STAGE + .52), (.03, STAGE + .57)]), PALE)
    for s in (6.0, 8.6, 11.2): put('seat', *moulded(s, s + 1.7, 10.6, 11.2, [(0, STAGE), (0, STAGE + .4), (.03, STAGE + .42), (.03, STAGE + .47)]), PALE)
def niches():
    for i, (c, w) in enumerate(NICHES):
        n, d = 15, .62; a = np.linspace(0, np.pi, n); V = [(c - w * np.cos(t), BACK + d * np.sin(t), z) for z in np.linspace(NZ0, NZ1, 7) for t in a]; put('niche', V, [t[::-1] for t in quads(n, 7)], NICHE, True)
        V = [(c - w * np.cos(t) * np.cos(e), BACK + d * np.sin(t) * np.cos(e), NZ1 + w * np.sin(e)) for e in np.linspace(0, np.pi / 2, 7) for t in a]; put('conch', V, [t[::-1] for t in quads(n, 7)], NICHE, True)
        V = [(c, BACK, NZ0)] + [(c - w * np.cos(t), BACK + d * np.sin(t), NZ0) for t in a]; put('sill', V, [(0, k + 2, k + 1) for k in range(n - 1)], PALE * .7); put('sillstone', *box(c - w - .08, c + w + .08, BACK - .06, BACK + .02, NZ0 - .1, NZ0, .3, 'b'), GREY * 1.2)
def pompey():
    p = [(.10, 0), (.10, .16), (.04, .24), (0, .28), (0, 1.27), (.03, 1.3), (.05, 1.36), (.11, 1.43), (.11, 1.52), (.07, PZ)]; put('pedestal', *moulded(PX0 + .11, PX1 - .11, PY0 + .11, PY1 - .11, p, .15), PALE * 1.05)
    c = np.array([-2.42 * SF, 6.98 * SF, PZ - .02]); B = Body() # the palm trunk beside the leg, and the globe in his hand
    for i in range(6): B.loft([(c + [0, 0, .16 * i], np.array([.24 - .008 * i, 0, 0]), np.array([0, .008 * i - .24, 0])), (c + [0, 0, .16 * i + .17], np.array([.31 - .008 * i, 0, 0]), np.array([0, .008 * i - .31, 0]))], MARBLE * .95, True)
    g = at_depth(423, 168, 6.86 * SF); B.loft([(g + [0, 0, h], np.array([r, 0, 0]), np.array([0, -r, 0])) for h, r in ((-.09, .09), (-.045, .17), (.045, .17), (.09, .09))], MARBLE * .85, True); PIECES.append(('pedestal', B.done()))
def slab(B, x0, x1, y0, y1, z0, z1, col, spread=0, fold=0, broad=False): m = np.array([(x0 + x1) / 2, (y0 + y1) / 2, 0]); w = lambda e: (np.array([x1 - x0 + 2 * e, 0, 0]), np.array([0, y0 - y1 - 2 * e, 0])); B.loft([(m + [0, 0, z0], *w(spread)), (m + [0, 0, z1], *w(0))], col, broad, fold)
def dais():
    """Two steps under a green cloth that spreads on the floor, the ivory chair with its cushion and the footstool, made of blocks like the people."""
    B = Body(); slab(B, .86, 3.95, 5.22, 7.1, .0, .02, CLOTH, .03); slab(B, 1.12, 3.75, 5.5, 6.95, .015, .19, CLOTH, .07, 1); slab(B, 1.42, 3.6, 5.8, 6.8, .185, .38, CLOTH, .05, 1)
    x0, x1, y0, y1, z = 2.50, 3.10, 6.0, 6.5, .38; h = z + .43; side = np.array([0, 1., 0])
    for y in (y0 + .04, y1 - .04): # two crossed legs in front and at the back
        for a, b in ((x0 + .04, x1 - .04), (x1 - .04, x0 + .04)): B.loft(along(np.array([a, y, z + .03]), np.array([b, y, h]), side, .05, .055, .05, .055), GOLD * .8); slab(B, a - .045, a + .045, y - .07, y + .05, z, z + .05, GOLD * .7)
        slab(B, (x0 + x1) / 2 - .04, (x0 + x1) / 2 + .04, y - .04, y + .04, z + .19, z + .27, GOLD)
    slab(B, x0 - .02, x1 + .02, y0 - .02, y1 + .02, h - .11, h + .02, GOLD, .0, 1); slab(B, x0, x1, y0, y1, h + .0, h + .05, WOOD); slab(B, x0 - .05, x1 + .05, y0 - .05, y1 + .05, h + .05, h + .13, RED, -.03); slab(B, x0 - .01, x1 + .01, y0 - .01, y1 + .01, h + .13, h + .18, RED, .04)
    for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)): slab(B, x - .025, x + .025, y - .055, y - .015, h - .06, h + .07, GOLD, .01)
    slab(B, 1.86, 2.36, 5.76, 6.14, z + .06, z + .11, WOOD * 1.2); slab(B, 1.9, 2.32, 5.8, 6.1, z, z + .06, WOOD * .7); PIECES.append(('dais', B.done()))
def blade(B, grip, tip, L, w, steel=STEEL):
    """A dagger or sword held in the fist at `grip`, point towards `tip`."""
    d = norm(np.asarray(tip) - grip); flat = np.cross(d, [.2, 1, .1]); at = lambda q: grip + d * q
    B.loft(along(at(-.09), at(.06), flat, .035, .03, .035, .03), GRIP); B.loft(along(at(-.115), at(-.085), flat, .055, .04, .055, .04), GOLD * .5); B.loft(along(at(.055), at(.08), flat, .11, .035, .11, .035), GOLD * .5)
    B.loft([*along(at(.08), at(.08 + L * .7), flat, w * 2, .012, w * 1.7, .012), along(at(.08 + L * .7), at(.08 + L), flat, w, .01, .004, .004)[1]], steel)
BLADES = dict(casca=((160, 326), (181, 362), .0, .23), orange=((268, 537), (313, 544), -.02, .22), brutus=((688, 381), (751, 403), -.05, .42), cassius=((515, 357), (495, 393), -.03, .24), blond=((486, 366), (471, 402), -.02, .24), fist1=((349, 354), (354, 374), -.05, .20), fist2=((381, 342), (381, 375), -.03, .24), back1=((550, 361), (531, 377), -.05, .16), lurker=((462, 402), (438, 407), -.08, .16))
def blades():
    B = Body()
    for n, (h, t, dy, L) in BLADES.items(): g = grip(n); a = at_depth(*h, g[1]); b = at_depth(*t, g[1] + dy); blade(B, g, g + (b - a), L * 1.15, .036 if n == 'brutus' else .024, DARKSTEEL if n in ('brutus', 'orange') else STEEL)
    PIECES.append(('arms', B.done()))
def build():
    """Pieces of stone as (name, vertices, triangles, colours, smooth), and pieces made of blocks as (name, what Body.done gives)."""
    OUT.clear(); PIECES.clear(); [f() for f in (columns, aisles, platform, niches, pompey, dais, blades)]; return OUT, PIECES
