"""The people of the scene, built like those of the streets (src/render/garments.js): blocks that narrow and lean, with eight sides for what is broad,
and folds drawn on them. The heads are the crowd's own rows; the body has the crowd's measures, with knees, elbows and a back that bends.

poses.json has the joints of everybody in metres of the scene. A direction is a unit vector.
    size: 1 is the crowd's 1.7 m. floor: the height they stand on. hips, neck, head: [place, their left, their front]
    leftArm, rightArm: [shoulder, elbow, wrist, along the hand, out of the palm, the fingers]. leftLeg, rightLeg: [hip, knee, ankle, along the foot]

`person(name)` gives vertices, quads as triangles, colours, normals, `folds` (where in the pattern of folds, and how deep), the face each corner is of,
and which corners are inside another block."""
import json, os, subprocess, numpy as np
from eye import norm
from people import W
HERE = os.path.dirname(os.path.abspath(__file__))
G = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'garments.js')])) # the tables of the game itself
POSES = json.load(open(os.path.join(HERE, 'poses.json')))
GRID = .06 # m, the size of the squares a side is cut into, for the light
UP = np.array([0, 0, 1.])
RING8 = [(.5, -.25), (.5, .25), (.25, .5), (-.25, .5), (-.5, .25), (-.5, -.25), (-.25, -.5), (.25, -.5)]; RING4 = [(.5, -.5), (.5, .5), (-.5, .5), (-.5, -.5)] # ringOf of garments.js
def linear(hexa): c = np.array([hexa >> 16 & 255, hexa >> 8 & 255, hexa & 255]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

class Frame:
    """A place with axes: x their left, y up along the body, z their front, as in garments.js. `y0` is the height of the place in the crowd's figure."""
    def __init__(s, o, left, front, size=1, y0=0):
        s.o = np.asarray(o, float); s.X = norm(left); f = np.asarray(front, float); s.Z = norm(f - s.X * (f @ s.X)); s.Y = np.cross(s.Z, s.X); s.size, s.y0 = size, y0
    def __call__(s, x, y, z): return s.o + (s.X * x + s.Y * (y - s.y0) + s.Z * z) * s.size
    def ring(s, w, d, x=0, y=0, z=0): return (s(x, y, z), s.X * w * s.size, s.Z * d * s.size)
def between(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))
def along(p, q, side, w0, d0, w1, d1): # rings at the ends of a limb; `side` is the way of its width
    y = norm(q - p); x = norm(side - y * (side @ y)); z = np.cross(x, y); return (p, x * w0, z * d0), (q, x * w1, z * d1)

class Body:
    def __init__(s): s.V, s.T, s.C, s.N, s.F, s.face, s.solid, s.of, s.faces = [], [], [], [], [], [], [], [], 0
    def _patch(s, a, b, c, d, fa, fb, fc, fd, col, depth, part): # corners round the face, with their places in the folds
        n = np.cross(b - a, d - a) + np.cross(d - c, b - c); l = np.linalg.norm(n)
        if l < 1e-9: return
        nu = max(1, int(np.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / GRID))); nv = max(1, int(np.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / GRID))); k = sum(map(len, s.V))
        u, v = np.meshgrid(np.arange(nu + 1) / nu, np.arange(nv + 1) / nv); u, v = u.ravel()[:, None], v.ravel()[:, None]; mix = lambda p, q, r, t: (p * (1 - u) + q * u) * (1 - v) + (t * (1 - u) + r * u) * v
        s.V.append(mix(a, b, c, d)); m = len(u); s.F.append(np.concatenate([mix(fa, fb, fc, fd), np.full((m, 1), depth)], 1)); s.C.append(np.tile(col, (m, 1))); s.N.append(np.tile(n / l, (m, 1))); s.face.append(np.full(m, s.faces)); s.of.append(np.full(m, part)); s.faces += 1
        i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel() + k; s.T.append(np.concatenate([np.stack([i, i + 1, i + nu + 2], 1), np.stack([i, i + nu + 2, i + nu + 1], 1)]))
    def loft(s, rings, col, broad=False, fold=0, phase=0, caps=(True, True), size=1):
        """Rings (middle, whole width, whole depth) from below upwards, joined by flat sides."""
        shape = RING8 if broad else RING4; k = len(shape); P = [[c + x * u + z * v for u, v in shape] for c, x, z in rings]; high = np.cumsum([0] + [np.linalg.norm(b[0] - a[0]) for a, b in zip(rings, rings[1:])]) / size
        for j in range(len(rings) - 1):
            lo, hi, part = P[j], P[j + 1], len(s.solid); planes = []
            for i in range(k):
                a, b = i, (i + 1) % k; (u0, v0), (u1, v1) = shape[a], shape[b]; front = abs(u1 - u0) >= abs(v1 - v0) # the pattern runs across the front, or from front to back
                f = lambda r, u, v, y: np.array([(u * np.linalg.norm(r[1]) if front else v * np.linalg.norm(r[2])) / size * 62 + y * 5 + phase * 3])
                s._patch(lo[b], lo[a], hi[a], hi[b], f(rings[j], u1, v1, high[j]), f(rings[j], u0, v0, high[j]), f(rings[j + 1], u0, v0, high[j + 1]), f(rings[j + 1], u1, v1, high[j + 1]), col, fold, part)
                n = np.cross(lo[a] - lo[b], hi[b] - lo[b]) + np.cross(hi[b] - hi[a], lo[a] - hi[a]); planes.append((norm(n), min(norm(n) @ p for p in (lo[a], lo[b], hi[a], hi[b])))) # a twisted side counts from its innermost corner
            y = rings[j + 1][0] - rings[j][0]
            for pts, sg in ((lo, -1), (hi, 1)): n = norm(np.cross(pts[2] - pts[0], pts[1] - pts[0])); n = n if n @ y * sg > 0 else -n; planes.append((n, max(n @ p for p in pts)))
            s.solid.append(planes)
        zero = np.zeros(1)
        for on, pts, turn in ((caps[1], P[-1], 1), (caps[0], P[0], -1)):
            if not on: continue
            q = pts[::-1] if turn > 0 else pts
            for i in range(1, k - 1, 2): s._patch(q[0], q[i], q[i + 1], q[(i + 2) % k] if i + 2 < k else q[0], *[zero] * 4, col, 0, len(s.solid) - 1)
    def box(s, frame, b, colours, phase=0, broad=False): # one block of a table of garments.js
        x, z = b.get('x', 0), b.get('z', 0); s.loft([frame.ring(*b['low'], x, b['y0'], z), frame.ring(*b['high'], x + b.get('dx', 0), b['y1'], z + b.get('dz', 0))], colours[b['colour']], broad, b.get('fold', 0), phase, size=frame.size)
    def done(s):
        V, T, C, N, F, face, of = [np.concatenate(q) for q in (s.V, s.T, s.C, s.N, s.F, s.face, s.of)]; hid, gone = np.zeros(len(V), bool), np.zeros(len(T), bool)
        for i, planes in enumerate(s.solid): inside = np.all([V @ n < d - .001 for n, d in planes], 0) & (of != i); hid |= inside; gone |= inside[T].all(1) # a triangle goes when one block holds all of it
        T = T[~gone]; u, i = np.unique(T, return_inverse=True); return V[u], i.reshape(-1, 3), C[u], N[u], F[u], face[u], hid[u]

def person(name, marble=None):
    p, w = POSES[name], W[name]; k = p['size']; A = lambda v: np.asarray(v, float); b = Body(); phase = (sum(map(ord, name)) % 17) / 3
    hue = {c: linear(v) for c, v in G['colours'].items()}; shade = 1 + .1 * np.sin(phase * 7)
    colours = {'skin': hue[w['skin']], 'hair': hue[w['hair']], 'tunic': hue[w['tunic'] or 'woolWhite'] * shade, 'cloak': hue[w['cloak'] or 'woolWhite'] * shade, 'trim': hue[w['trim'] or 'woolPurple'], **{a: hue[c] for a, c in zip(G['names'][5:], G['fixed'])}}
    if marble is not None: colours = {c: np.asarray(marble) * (.8 if c == 'hair' else 1) for c in colours}
    skin, tunic, cloak, trim = (colours[c] for c in ('skin', 'tunic', 'cloak', 'trim')); shoe = colours['shoe'] if w['trim'] else colours['leather']; bare = w['tunic'] is None
    hips, chest, head = Frame(*p['hips'], k, .9), Frame(*p['neck'], k, 1.45), Frame(*p['head'], k, 1.575)
    # ---- the trunk, bending between hips and chest
    lo, hi = hips.ring(.37, .24, y=.92), chest.ring(.37, .2, y=1.43); mid = between(hips.ring(.36, .24, y=1.17), chest.ring(.37, .23, y=1.17), .5); b.loft([lo, mid, hi], skin if bare else tunic, True, 0 if bare else .35, phase, size=k)
    b.box(chest, dict(colour='skin', y0=1.36, y1=1.5, low=[.13, .13], high=[.12, .12]), colours) # the neck: the crowd hides it, but these look down and up
    if w['trim'] and not bare: # the broad stripes of a senator
        for x in (-.075, .075): b.loft([(r[0] + norm(r[1]) * x * k + r[2] * .5, norm(r[1]) * .034 * k, norm(r[2]) * .012 * k) for r in (lo, mid, hi)], trim)
    for i, block in enumerate(G['heads'][w['head']]['blocks']): b.box(head, block, colours, phase, i == 1)
    # ---- arms
    ends = {}
    for S, side in (('left', 1), ('right', -1)):
        sh, el, wr, hand, palm, _ = p[S + 'Arm']; el, wr = A(el), A(wr); lift = max(0, (el - chest(side * .25, 1.38, 0)) @ chest.Y); q = chest(side * (.245 - .10 * lift), 1.375 + .16 * lift, 0); tip = wr + (A(hand) + norm(wr - el)) * .055 * k
        hinge = np.cross(el - q, tip - el); hinge = chest.X if np.linalg.norm(hinge) < .004 else hinge; u = norm(el - q); v = norm(tip - el)
        b.loft(along(el + u * .035 * k, q - u * .03 * k, hinge, .09 * k, .1 * k, .1 * k, .12 * k), skin); b.loft(along(tip, el - v * .04 * k, hinge, .08 * k, .085 * k, .092 * k, .1 * k), skin); ends[S] = (q, el, wr, tip, hinge, u)
        if not bare: L = np.linalg.norm(el - q); b.loft(along(q + u * min(.3 * k, L * .85), q - u * .045 * k, hinge, .15 * k, .175 * k, .128 * k, .16 * k), tunic, fold=.4, phase=phase, size=k)
    # ---- legs and feet
    long = w['hem'] < .5; legs = []
    for S, side in (('left', 1), ('right', -1)):
        hp, kn, an, toe = map(A, p[S + 'Leg']); u, v = norm(kn - hp), norm(an - kn); col = cloak if long and w['wear'] != 'tunic' and marble is None and w['hem'] < .3 else skin
        b.loft(along(kn + u * .04 * k, hp, hips.X, .13 * k, .14 * k, .15 * k, .16 * k), col); b.loft(along(an, kn - v * .05 * k, hips.X, .11 * k, .12 * k, .132 * k, .142 * k), col)
        up = UP if abs(toe[2]) < .7 else norm(kn - an); f = Frame(an - up * .085 * k, np.cross(up, toe), toe, k); b.box(f, dict(colour='shoe', y0=0, y1=.1, low=[.115, .26], high=[.115, .17], z=.045, dz=-.035), dict(shoe=skin if marble is not None else shoe)); legs.append((hp, kn, an))
    # ---- what hangs from the hips: rings round both knees and both ankles, as wide as they stand apart
    (h1, k1, a1), (h2, k2, a2) = legs; X = norm(hips.X * [1, 1, .3])
    def round_legs(p, q, w0, d0, down):
        m = (p + q) / 2; y = norm(-down); x = norm(X - y * (X @ y)); z = np.cross(x, y); e = p - q; return m, x * (abs(e @ x) + w0 * k), z * (abs(e @ z) + d0 * k)
    H = hips.ring(.35, .23, y=.96); K = round_legs(k1, k2, .25, .27, (k1 + k2) / 2 - H[0]); E = round_legs(a1, a2, .27, .27, UP * -1.)
    t = (.49 - w['hem']) / .41; col = tunic if w['wear'] == 'tunic' else cloak
    if w['wear'] == 'fallen': return fallen(b, p, w, k, colours, hips, chest, ends, legs, phase)
    if t <= 0: rings = [between(H, K, (.96 - w['hem']) / .47), H]
    else: rings = [between(K, E, t), K, H]
    def hem(rings, at, wide): # a stripe of the trim's colour just over the lower edge
        r, q = rings[at], rings[at + 1]; L = np.linalg.norm(q[0] - r[0]) + 1e-6; g = lambda r: (r[0], r[1] * 1.012, r[2] * 1.012); return [g(between(r, q, .02 * k / L)), g(between(r, q, (.02 + wide) * k / L))]
    b.loft(rings, col, True, 1 if long else .8, phase, size=k)
    if w['wear'] == 'tunic':
        if w['trim']: b.loft(hem(rings, 0, .032), trim, True, caps=(False, False))
        b.loft([hips.ring(.385, .26, y=.925), hips.ring(.385, .26, y=.975)], colours['leather'], True)
    if w['wear'] == 'mantle': b.loft([between(H, rings[-2], .22)[:1] + tuple(v * 1.2 for v in between(H, rings[-2], .22)[1:]), hips.ring(.43, .31, y=.98), hips.ring(.385, .265, y=1.05)], cloak, True, .9, phase + 1, size=k)
    if w['wear'] == 'toga':
        low = between(H, rings[-2], .62); low = (low[0], low[1] * 1.14, low[2] * 1.14); belly = hips.ring(.43, .33, y=1.0); high = chest.ring(.37, .3, x=.05, y=1.2); sinus = [low, belly, high]; b.loft(sinus, cloak, True, .9, phase + 1, size=k)
        if w['trim']: b.loft(hem(sinus, 0, .034), trim, True, caps=(False, False))
        q, el, wr, tip, hinge, u = ends['left']; b.loft([chest.ring(.3, .34, x=.09, y=1.04), chest.ring(.18, .25, x=.15, y=1.475)], cloak, False, .9, phase, size=k) # over the left shoulder
        drape(b, p, k, q, el, wr, chest, cloak, trim if w['trim'] else None, phase)
    return b.done()

def drape(b, p, k, q, el, wr, chest, cloak, trim, phase, drop=.72):
    """The end of the toga, falling from the left arm, or down the back from the shoulder when that arm is raised."""
    if el[2] < q[2] - .1 * k: top = el + (wr - el) * .3 - UP * .03; x = wr - el; x[2] = 0; x = norm(x) if np.linalg.norm(x) > .08 else chest.Z; z = np.cross(x, UP)
    else: top = chest(.13, 1.36, -.15); x = norm(chest.X * [1, 1, 0]); z = np.cross(x, UP); drop = 1.0
    foot = max(p['floor'] + .16, top[2] - drop * k); L = top[2] - foot; low = top - UP * L
    if drop == 1: m = (np.array(p['leftLeg'][1]) + p['rightLeg'][1]) / 2 - chest.Z * .2 * k; low[:2] = low[:2] * .3 + m[:2] * .7 # it follows a back that bends
    r = [(low, x * .27 * k, z * .16 * k), (top, x * .2 * k, z * .125 * k)]; b.loft(r, cloak, False, 1, phase, size=k)
    if trim is not None and L > .15: g = lambda r: (r[0], r[1] * 1.03, r[2] * 1.03); b.loft([g(between(r[0], r[1], .02 * k / L)), g(between(r[0], r[1], .054 * k / L))], trim, caps=(False, False))

def fallen(b, p, w, k, colours, hips, chest, ends, legs, phase):
    """Caesar: sunk down, one leg out before him and one folded under, the toga round his legs and up over the right shoulder."""
    cloak = colours['cloak']
    for hp, kn, an in legs:
        u, v = norm(kn - hp), norm(an - kn); side = np.cross(u, UP); e = an - v * .1 * k
        b.loft(list(along(kn + u * .03, hp - u * .08, side, .27 * k, .25 * k, .33 * k, .3 * k)), cloak, True, 1, phase, size=k); b.loft(list(along(e, kn - v * .05, side, .25 * k, .2 * k, .27 * k, .25 * k)), cloak, True, 1, phase, size=k)
    b.loft([hips.ring(.42, .34, y=.8), hips.ring(.45, .36, y=.93), hips.ring(.39, .27, y=1.04)], cloak, True, .9, phase, size=k)
    b.loft([chest.ring(.25, .33, x=-.13, y=.98), chest.ring(.17, .25, x=-.16, y=1.475)], cloak, False, .9, phase, size=k)
    top = chest(-.14, 1.42, -.13); x = norm(chest.X * [1, 1, 0]); z = np.cross(x, UP); low = np.array([*(top[:2] - chest.Z[:2] * .28), .03]); b.loft([(low, x * .62 * k, z * .2 * k), ((low + top) / 2 + chest.Z * .02, x * .42 * k, z * .15 * k), (top, x * .28 * k, z * .11 * k)], cloak, True, 1, phase, size=k)
    return b.done()

def grip(name): p = POSES[name]; _, el, wr, hand, _, _ = p['rightArm']; el, wr = np.array(el), np.array(wr); return wr + (np.array(hand) + norm(wr - el)) * .04 * p['size'] # the middle of the fist
