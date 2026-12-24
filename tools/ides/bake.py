"""bake.py: puts the people and the hall together, lights everything like the painting and writes the scene's data files to out/data/."""
import os, time, json, base64, io, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.ndimage import zoom, gaussian_filter
from PIL import Image
import hall; from hall import *; from blocks import person, POSES; from people import STATUES; from eye import CX, CY, F
SUN = np.array((-.62, -.58, .62)); SUN /= np.linalg.norm(SUN); KEY = np.array((1.0, .84, .66)) * 1.06; SKY = np.array((.205, .19, .195)) * 1.0
def normals(V, T): n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
def hemi(n, k, r):
    """k directions round every normal, more of them near it."""
    u, v = r.rand(len(n), k), r.rand(len(n), k) * 2 * np.pi; s, c = np.sqrt(u), np.sqrt(1 - u); a = np.where(np.abs(n[:, :1]) > .8, [[0, 1., 0]], [[1., 0, 0]]); t = np.cross(n, a); t /= np.linalg.norm(t, axis=1)[:, None]; b = np.cross(n, t); return (t[:, None] * (s * np.cos(v))[..., None] + b[:, None] * (s * np.sin(v))[..., None] + n[:, None] * c[..., None])
def caster(V, T): from trimesh.ray.ray_pyembree import RayMeshIntersector; return RayMeshIntersector(trimesh.Trimesh(V, T, process=False))
def merge(parts):
    """Pieces as one: vertices, triangles, colours, normals, folds, the face a corner is of, and whether it is inside a block."""
    o, f, out = 0, 0, [[] for _ in range(7)]
    for V, T, C, N, *more in parts:
        F, face, hid = more or (np.zeros((len(V), 2)), np.zeros(len(V), int), np.zeros(len(V), bool)); [a.append(b) for a, b in zip(out, (V, T + o, C, N, F, face + f, hid))]; o += len(V); f += face.max() + 1
    return [np.concatenate(a) for a in out]
def pieces():
    chunks = [(n, *person(n, None if n not in STATUES else MARBLE if n == 'pompey' else NICHE * 1.15)) for n in POSES]; groups = {}; stone, blocks = hall.build()
    for n, V, T, C, s in stone:
        if not s: V, C, T = V[T].reshape(-1, 3), C[T].reshape(-1, 3), np.arange(T.size).reshape(-1, 3); N = np.repeat(np.cross(V[1::3] - V[::3], V[2::3] - V[::3]), 3, 0); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]; k = np.concatenate([np.round(V, 4), np.round(N, 2) + 0.], 1); _, i, j = np.unique(k, axis=0, return_index=True, return_inverse=True); V, C, N, T = V[i], C[i], N[i], j.ravel()[T]
        else: N = normals(V, T)
        key = 'columns' if n in ('base', 'shaft', 'capital', 'abacus', 'architrave', 'soffit') else 'pedestal' if n == 'pedestal' else 'stone'; groups.setdefault(key, []).append((V, T, C, N))
    for n, p in blocks: groups.setdefault(n, []).append(p)
    return chunks + [(k, *merge(v)) for k, v in groups.items()]
def lit(light, V, N, face, hid):
    """A corner inside another block is dark; its side takes the light of the nearest corner that shows, so that no shadow creeps out from there."""
    E = light(V, N); hid = hid | (light.inside & (face > 0))
    if hid.any() and not hid.all(): far = lambda V: np.concatenate([V, face[:, None] * 50.], 1); _, j = cKDTree(far(V)[~hid]).query(far(V)[hid]); E[hid] = E[~hid][j]
    return E
# ---- the light
def shade_line(P):
    """How much of the light reaches a point: it falls in under an edge, which draws the slanting shadow on the back wall."""
    k = (BACK - P[:, 1]) / -SUN[1]; Q = P - SUN * k[:, None]; g = 1 - smooth(-.28, .28, Q[:, 2] - (5.75 - .33 * (Q[:, 0] + 2.3))); g = np.where(P[:, 1] < 7.2, 1, g); left = smooth(-4.6, -2.9, P[:, 0]); return g * (1 - (1 - left) * smooth(6.8, 8.2, P[:, 1]) * .85)
class Light:
    def __init__(s, chunks):
        occ = [c for c in chunks if c[0] != 'columns']; V = np.concatenate([c[1] for c in occ]); o = np.cumsum([0] + [len(c[1]) for c in occ]); T = np.concatenate([c[2] + q for c, q in zip(occ, o)]); C = np.concatenate([c[3] for c in occ]); s.key = caster(V, T)
        col = next(c for c in chunks if c[0] == 'columns'); s.all = caster(np.concatenate([V, col[1]]), np.concatenate([T, col[2] + len(V)])); s.r = np.random.RandomState(1); V, T, C = np.concatenate([V, col[1]]), np.concatenate([T, col[2] + len(V)]), np.concatenate([C, col[3]])
        c = V[T].mean(1); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); f /= np.maximum(np.linalg.norm(f, axis=1), 1e-12)[:, None]; s.out = f; s.sent = C[T].mean(1) * (s.direct(c, f, 2) + SKY * .6)
    def direct(s, P, N, k):
        out = np.zeros(len(P)); ndl = N @ SUN
        for i in range(k): d = SUN + s.r.randn(len(P), 3) * .045; d /= np.linalg.norm(d, axis=1)[:, None]; m = ndl > 0; h = np.zeros(len(P)); h[m] = ~s.key.intersects_any(P[m] + N[m] * .006, d[m]); out += h
        return (np.maximum(ndl, 0) * out / k * shade_line(P))[:, None] * KEY
    def env(s, d): z = d[:, 2:3]; return SKY * np.where(z > 0, .75 + .45 * z, .75 + .1 * z) * (1 + .35 * np.maximum(0, -d[:, :1])) * np.where(z < 0, [[1.12, 1.0, .88]], [[1., 1., 1.04]])
    def __call__(s, P, N, k=6, a=32):
        N = np.nan_to_num(N); s.inside = np.zeros(len(P), bool) # inside: what is stuck in somebody else sees them from behind
        out = s.direct(P, N, k); B = 60000
        for i in range(0, len(P), B):
            p, n = P[i:i + B], N[i:i + B]; d = hemi(n, a, s.r).reshape(-1, 3); q = np.repeat(p + n * .006, a, 0); hit = s.all.intersects_first(q, d); g = s.env(d); m = hit >= 0; g[m] = s.sent[hit[m]] * .8; s.inside[i:i + B] = (m & ((s.out[hit] * d).sum(1) > 0)).reshape(-1, a).mean(1) > .5; out[i:i + B] += g.reshape(-1, a, 3).mean(1)
        return out
# ---- the flat walls and floors, painted into one picture
AW, AH = 2048, 1490
def marb(P, s, seed): return 1 + .10 * noise(P, s, seed) + .06 * noise(P, s * 4, seed + 1)
def tone(n, *c): return np.tile(np.array(c, float), (n, 1))
def paint_floor(P):
    x, y = P[:, 0], P[:, 1]; n = len(P); p = .98; u, v = (x + .5) / p + .5, (y - 5.2) / p + .5; i, j = np.floor(u), np.floor(v); a, b = np.abs(u - i - .5) * 2, np.abs(v - j - .5) * 2; m = np.maximum(a, b); r = np.random.RandomState(5).rand(97)[((i * 7 + j * 13) % 97).astype(int)]
    C = tone(n, .37, .36, .355) * marb(P, 2.2, 1)[:, None]; dark = tone(n, .085, .09, .10) * (.75 + .7 * r)[:, None] * marb(P, 5, 2)[:, None]; mid = tone(n, .19, .185, .19) * marb(P, 3, 3)[:, None]; tan = tone(n, .25, .165, .075) * (.8 + .5 * r)[:, None] * marb(P, 6, 4)[:, None]
    disc = (i + j) % 2 == 0; rr = np.hypot(a, b); C = np.where((m < .78)[:, None], mid, C); C = np.where((m < .72)[:, None] & ~disc[:, None], dark, C); C = np.where((disc & (rr < .72))[:, None], tone(n, .33, .32, .31), C); C = np.where((disc & (rr < .66))[:, None], np.where((r > .45)[:, None], tan, dark), C); return np.where((np.abs(m - .985) < .012)[:, None], C * .72, C)
def paint_plat(P): u, v = P[:, 0] / 1.2, P[:, 1] / .9; e = np.minimum(np.abs(u - np.round(u)) * 1.2, np.abs(v - np.round(v)) * .9); return tone(len(P), .35, .33, .315) * marb(P, 2, 7)[:, None] * np.where(e < .012, .7, 1)[:, None]
def pil(x, c, w): return np.abs(x - c) < w
def paint_back(P):
    x, z = P[:, 0], P[:, 2]; n = len(P); C = tone(n, .225, .195, .185) * (1 + .5 * (marb(P, 1.2, 8) - 1))[:, None]; C = np.where(((x > -2.95) & (x < 1.2))[:, None], C * 1.12, C)
    for c in (-3.25, 1.52, 8.3, 12.6): m = pil(x, c, .27); C = np.where(m[:, None], tone(n, .25, .225, .22), C); C = np.where((m & (np.abs(x - c) > .235))[:, None], C * .8, C)
    C = np.where((z < 1.3)[:, None], C * .75, C)
    for z0, z1, k in ((6.55, 6.65, 1.25), (6.65, 7.25, .9), (7.25, 7.33, 1.3), (7.33, 7.40, .55), (12.6, 12.7, 1.3), (12.7, 13.5, .85)): C = np.where(((z >= z0) & (z < z1))[:, None], C * k, C)
    return C
def paint_side(P):
    y, z = P[:, 1], P[:, 2]; n = len(P); C = tone(n, .17, .15, .145) * marb(P, 1.5, 9)[:, None]; e = np.abs((y + 8) / 3 - np.round((y + 8) / 3)) * 3; return np.where((e < .2)[:, None], C * 1.35, C) * np.where((z < 1.0) | ((z > 6.4) & (z < 6.7)), .7, 1)[:, None]
def paint_gallery(P):
    y, z = P[:, 1], P[:, 2]; n = len(P); C = tone(n, .24, .21, .20) * marb(P, 1.5, 10)[:, None]; u = (y + 8) / 3.32; e = np.abs(u - np.floor(u) - .5) * 3.32; top = 11.2 + np.sqrt(np.maximum(0, .8 ** 2 - np.minimum(e, .8) ** 2)); win = (e < .8) & (z > 9) & (z < top); bar = (np.abs(e / .4 - np.round(e / .4)) * .4 < .03) | (np.abs(z / .45 - np.round(z / .45)) * .45 < .03)
    C = np.where(((e < .95) & (z > 8.85) & (z < top + .15))[:, None], C * 1.3, C); C = np.where((win & bar)[:, None], .05, C); C[win & ~bar] = (-1, -1, -1); return C
def paint_front(P):
    x, z = P[:, 0] - 4.9, P[:, 2]; n = len(P); C = tone(n, .22, .195, .185) * marb(P, 1.3, 11)[:, None]; a = np.abs(x)
    C = np.where(((a < 2.1) & (z < 6.2))[:, None], tone(n, .36, .33, .31), C); d = (a < 1.7) & (z < 5.8); pu, pv = np.abs((a - .85) / .6), np.abs((z % 1.4 - .7) / .55); C = np.where(d[:, None], tone(n, .075, .05, .022) * np.where(np.maximum(pu, pv) < 1, np.where(np.maximum(pu, pv) > .9, 1.8, .75), 1.15)[:, None], C); C = np.where(((a < .015) & d)[:, None], .01, C); C = np.where(((a < 2.4) & (z > 6.2) & (z < 6.55))[:, None], tone(n, .40, .37, .35), C)
    for c in (4.6, 8.2): C = np.where((np.abs(a - c) < .27)[:, None], C * 1.25, C)
    return C
def paint_ceiling(P):
    u, v = (P[:, 0] - 4.9) / 1.48, P[:, 1] / 1.42; m = np.maximum(np.abs(u - np.round(u)), np.abs(v - np.round(v))) * 2; r = np.hypot(u - np.round(u), v - np.round(v)) * 2; n = len(P); C = tone(n, .15, .085, .04); C = np.where((m < .74)[:, None], tone(n, .30, .18, .05), C); C = np.where((m < .66)[:, None], tone(n, .045, .06, .085), C); return np.where((r < .3)[:, None], tone(n, .36, .22, .06), C)
A = np.array
XG0, XG1 = COLX[0] + .3, COLX[1] - .3
SHEETS = [ # name, place in the picture, corner, two sides, normal, painter, light samples per metre
    ('floor', (0, 0, 1152, 816), (X0, Y0 + 17, 0), (X1 - X0, 0, 0), (0, -17, 0), (0, 0, 1), paint_floor, 14), ('plat', (0, 816, 1152, 173), (X0, BACK, STAGE), (X1 - X0, 0, 0), (0, -(BACK - PLAT), 0), (0, 0, 1), paint_plat, 14),
    ('back', (0, 989, 960, 500), (X0, BACK, TOP), (X1 - X0, 0, 0), (0, 0, STAGE - TOP), (0, -1, 0), paint_back, 12), ('front', (1152, 0, 672, 378), (X1, Y0, TOP), (X0 - X1, 0, 0), (0, 0, -TOP), (0, 1, 0), paint_front, 3),
    ('left', (1152, 378, 478, 175), (X0, Y0, GALLERY), (0, BACK - Y0, 0), (0, 0, -GALLERY), (1, 0, 0), paint_side, 3), ('right', (1152, 553, 478, 175), (X1, BACK, GALLERY), (0, Y0 - BACK, 0), (0, 0, -GALLERY), (-1, 0, 0), paint_side, 3),
    ('galleryL', (1152, 728, 398, 124), (XG0, Y0, TOP), (0, BACK - Y0, 0), (0, 0, GALLERY - TOP), (1, 0, 0), paint_gallery, 3), ('galleryR', (1550, 728, 398, 124), (XG1, BACK, TOP), (0, Y0 - BACK, 0), (0, 0, GALLERY - TOP), (-1, 0, 0), paint_gallery, 3),
    ('ceiling', (1152, 852, 356, 400), (XG0, Y0, TOP), (XG1 - XG0, 0, 0), (0, BACK - Y0, 0), (0, 0, -1), paint_ceiling, 2)]
def enc(C): C = np.clip(C, 0, 1); return np.where(C <= .0031308, C * 12.92, 1.055 * C ** (1 / 2.4) - .055)
def atlas(light):
    img = np.zeros((AH, AW, 3), np.uint8)
    for n, (x, y, w, h), o, u, v, N, f, k in SHEETS:
        o, u, v, N = A(o, float), A(u, float), A(v, float), A(N, float); lu, lv = np.linalg.norm(u), np.linalg.norm(v); a, b = int(lu * k), max(4, int(lv * k)); s, t = np.meshgrid((np.arange(a) + .5) / a, (np.arange(b) + .5) / b); P = o + s.reshape(-1, 1) * u + t.reshape(-1, 1) * v; E = light(P, np.tile(N, (len(P), 1)), 8, 40).reshape(b, a, 3)
        if n in ('front', 'galleryL', 'galleryR', 'ceiling', 'left', 'right'): E = E * .85
        E = np.stack([zoom(gaussian_filter(E[..., c], .6), (h / b, w / a), order=1, grid_mode=True, mode='nearest') for c in range(3)], -1)[:h, :w]; m = 3 if n in ('floor', 'galleryL', 'galleryR') else 1; s, t = np.meshgrid((np.arange(w * m) + .5) / w / m, (np.arange(h * m) + .5) / h / m); C = f(o + s.reshape(-1, 1) * u + t.reshape(-1, 1) * v).reshape(h, m, w, m, 3).mean((1, 3)); glow = C[..., :1] < 0; img[y:y + h, x:x + w] = (enc(np.where(glow, A((.92, .86, .74)), C * E)) * 255 + .5).astype(np.uint8)
    return Image.fromarray(img)
def sheet_mesh():
    """The sheets as triangles with their places in the picture; the back wall leaves the niches open."""
    V, U, T = [], [], []
    def add(name, pts, tris):
        n, (x, y, w, h), o, u, v, *_ = next(s for s in SHEETS if s[0] == name); o, u, v = A(o, float), A(u, float), A(v, float); k = len(V)
        for p in pts: q = A(p, float) - o; s, t = q @ u / (u @ u), q @ v / (v @ v); V.append(p); U.append(((x + .5 + s * (w - 1)) / AW, 1 - (y + .5 + t * (h - 1)) / AH))
        T.extend([[a + k for a in t] for t in tris])
    def quad(name, a, b, c, d): add(name, (a, b, c, d), ((0, 1, 2), (0, 2, 3)))
    quad('floor', (X0, Y0, 0), (X1, Y0, 0), (X1, 8.9, 0), (X0, 8.9, 0)); quad('plat', (PARX, PLAT, STAGE), (X1, PLAT, STAGE), (X1, BACK, STAGE), (PARX, BACK, STAGE)); quad('plat', (X0, PARA + .05, STAGE), (PARX, PARA + .05, STAGE), (PARX, BACK, STAGE), (X0, BACK, STAGE))
    for n in ('front', 'left', 'right', 'galleryL', 'galleryR', 'ceiling'): _, _, o, u, v, *_ = next(s for s in SHEETS if s[0] == n); o, u, v = A(o, float), A(u, float), A(v, float); quad(n, o, o + v, o + u + v, o + u)
    W = lambda x0, x1, z0, z1: quad('back', (x0, BACK, z0), (x1, BACK, z0), (x1, BACK, z1), (x0, BACK, z1)); zt = NZ1 + .7; xs = [X0]
    for c, w in NICHES: xs += [c - w, c + w]
    xs.append(X1); W(X0, X1, STAGE, NZ0); W(X0, X1, zt, TOP)
    for i in range(0, len(xs), 2): W(xs[i], xs[i + 1], NZ0, zt)
    for c, w in NICHES: a = np.linspace(np.pi, 0, 15); p = [(c + w * np.cos(t), BACK, NZ1 + w * np.sin(t)) for t in a]; q = [(x, BACK, zt) for x, _, _ in p]; add('back', p + q, [t for i in range(14) for t in ((i, i + 1, i + 16), (i, i + 16, i + 15))])
    return A(V, float), A(U, float), A(T)
def rounds(done):
    """Where one cannot walk because somebody stands there: x, y, radius."""
    out = []
    for n, V, T, *_ in done:
        if n not in POSES or n in STATUES: continue
        z0 = POSES[n]['floor']; m = (V[:, 2] > z0 + .15) & (V[:, 2] < z0 + 1.25); p = V[m, :2]; c = np.median(p, 0); out.append([round(float(v), 2) for v in (*c, np.clip(np.percentile(np.hypot(*(p - c).T), 65), .24, .42))])
        if n == 'caesar': out += [[round(q[0], 2), round(q[1], 2), .2] for S in ('left', 'right') for q in POSES[n][S + 'Leg'][1:3]]
    return out
def solids():
    """x0, x1, y0, y1, z0, z1 of what stops one, and the floors one can stand on: x0, x1, y0, y1, z."""
    b = [(PX0, PX1, PY0, PY1, 0, 3), (X0, PARX - .4, PARA - .05, PARA + .15, 0, 1.7), (PARX - .47, PARX + .07, STEPS, PARA + .2, 0, 1.75), (1.75, 2.75, 9.0, 9.6, 1, 1.42), (3.35, 4.3, 9.75, 10.3, 1, 1.57), (2.45, 3.15, 5.95, 6.55, .3, 1)] + [(s, s + 1.7, 10.6, 11.2, 1, 1.47) for s in (6.0, 8.6, 11.2)]
    f = [(PARX, X1, STEPS + TREAD * i, BACK, RISE * (i + 1)) for i in range(hall.N)] + [(X0, PARX, PARA + .1, BACK, STAGE), (1.12, 3.75, 5.5, 6.95, .19), (1.42, 3.6, 5.8, 6.8, .38)]
    return [[round(float(v), 2) for v in q] for q in b], [[round(float(v), 2) for v in q] for q in f], [[x, y, .45] for x in COLX for y in COLY]
def write(done, im, sv, su, st):
    """Five data files of under a megabyte or so each, read only when the scene is called up."""
    def b64(a): return base64.b64encode(a.tobytes()).decode()
    def pack(V, T, col, key):
        lo, hi = V.min(0), V.max(0); u, i = np.unique(T, return_inverse=True); assert len(u) < 65536; q = np.round((V[u] - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')
        return dict(lo=[round(float(v), 4) for v in lo], size=[round(float(v), 4) for v in hi - lo], positions=b64(q), indices=b64(i.astype('<u2')), **{key: b64(col[u])})
    parts = []
    for n, V, T, C, S in done:
        parts.append(dict(name=n, **pack(V, T, (enc(C) * 255 + .5).astype(np.uint8), 'colors'))) # folds: 1/256 of the pattern's radians from its least, and the depth
        if S[:, 1].any(): u = np.unique(T); lo = np.floor(S[:, 0].min()); assert np.ptp(S[:, 0]) < 255; parts[-1].update(folds=b64(np.stack([(S[u, 0] - lo) * 256, S[u, 1] * 65535], 1).round().astype('<u2')))
    f = io.BytesIO(); im.save(f, 'JPEG', quality=80); boxes, floors, cols = solids()
    sheet = pack(sv, st, np.round(np.clip(su, 0, 1) * 65535).astype('<u2'), 'uvs'); sheet['picture'] = 'data:image/jpeg;base64,' + base64.b64encode(f.getvalue()).decode()
    files = [dict(sheets=sheet, solids=dict(rounds=rounds(done) + cols, boxes=boxes, floors=floors, room=[X0, X1, Y0, BACK]), eye=dict(height=EYE, focal=F, size=[1280, 726], centre=[CX, CY]), parts=[]), dict(parts=[]), dict(parts=[]), dict(parts=[]), dict(parts=[])]
    for p in sorted(parts, key=lambda p: -len(json.dumps(p))): min(files, key=lambda d: len(json.dumps(d)))['parts'].append(p)

    for i, d in enumerate(files):
        t = '// Written by tools/ides/bake.py. Do not edit by hand.\nRome.data.define(' + json.dumps('ides/' + str(i + 1)) + ', ' + json.dumps(d, separators=(',', ':')) + ');\n'; open(f'out/data/ides-{i + 1}.js', 'w').write(t); print('ides', i + 1, len(t))
if __name__ == '__main__':
    os.makedirs('out/data', exist_ok=True); t = time.time(); ch = pieces(); print('pieces', len(ch), 'tris', sum(len(c[2]) for c in ch), 'verts', sum(len(c[1]) for c in ch), time.time() - t); light = Light(ch); done = []
    for n, V, T, C, N, S, face, hid in ch:
        k = 1 if n != 'columns' else np.where(V[:, 2] > 6, .6, 1)[:, None]; done.append((n, V, T, np.nan_to_num(C * lit(light, V, N, face, hid) * k), S))
    print('lit', time.time() - t); im = atlas(light); im.save('out/atlas.png'); print('atlas', time.time() - t); sv, su, st = sheet_mesh()
    np.savez('out/scene.npz', names=[d[0] for d in done], sv=sv, su=su, st=st, **{f'V{i}': d[1] for i, d in enumerate(done)}, **{f'T{i}': d[2] for i, d in enumerate(done)}, **{f'C{i}': d[3] for i, d in enumerate(done)})
    write(done, im, sv, su, st)
