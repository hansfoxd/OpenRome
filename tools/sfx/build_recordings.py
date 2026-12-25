#!/usr/bin/env python3
"""Builds data/sounds/{beds,street,games,water}.js, the recordings a person picked for the game, from the originals on Freesound.

    python3 tools/sfx/build_recordings.py <folder>      needs ffmpeg and numpy

<folder> holds the originals as <id>.ogg; data/sounds/CREDITS.md has the page of each, all of them CC0 1.0. They are too large to
keep here, and nothing but a change of the cuts needs them. A pack with an original missing from <folder> is left as it is.

`LOOPS` are the backgrounds: cut from a stretch without anything of today in it, held at an even loudness and closed so
that the end runs on into the beginning. `CLIPS` are the single sounds. A name is the thing, the tool or take (a letter)
and a number: hammerA1 and hammerA2 are two blows of one hammer, and a run of blows keeps to one letter (audio/samples.js).

Loudness is weighted as the ear hears it (the K curve of ITU-R BS.1770), so a low thud and a high chink come out equal:
the loudest 50 ms of a clip at LOUD, the whole of a loop at BED. How loud each is played is data/city/sounds.js.
Base64 Ogg Opus, because the browser may not read sound files next to an index.html that is opened from disk.
"""
import base64, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

SR = 48000
LOUD, BED, PEAK = 0.2, 0.1, 0.95
PAD = 0.1  # s of the loop again before and after it, so that the codec has something to run into (audio/samples.js knows)

# name: (id, start s, length s of the loop, Hz below which it is cut, channels, how far loud moments are held down 0 to 1)
LOOPS = {
    'beds': {
        'street': (452466, 101.0, 32, 90, 2, 0.5),
        'market': (570913, 33.0, 28, 110, 2, 0.6),
        'tavern': (28204, 34.0, 26, 130, 2, 0.6),
        'square': (461060, 29.5, 26, 130, 2, 0.6),
        'group': (861594, 0.6, 34, 110, 2, 0.5),
        'inn': (334140, 21.5, 28, 130, 2, 0.6),
        'laneDawn': (690166, 141.4, 18, 160, 2, 0.4),
        'laneNoon': (397801, 39.0, 24, 200, 2, 0.5),
        'wind': (669113, 36.0, 16, 90, 2, 0.3),
        'river': (722875, 113.0, 20, 60, 2, 0.3),
        'fountain': (863058, 14.5, 13, 80, 1, 0.3),
        'rain': (393728, 30.0, 20, 80, 2, 0.3),
        'rainRoof': (669487, 22.4, 17, 150, 2, 0.3),
        'cartOx': (437078, 3.8, 12, 50, 1, 0.5),
        'cartMule': (480042, 4.0, 10, 50, 1, 0.5),
        'gallop': (479682, 2.33, 4.68, 50, 1, 0.0),
        'rush': (454092, 29.0, 16, 60, 1, 0.3),
    },
}
# Loops put together from several stretches (from s, how long) of one recording, laid over one another by `over` s. The big crowd was
# recorded as five cheers with silence between; in the night the dogs come close now and then, and those barks would come round again.
# name: (pack, id, stretches, over, Hz below which it is cut, whether it is brought to one loudness throughout)
JOINED = {
    'crowd': ('games', 829453, [(35.2, 8.6), (54.4, 5.4), (8.0, 4.2), (36.6, 6.6)], 1.2, 90, True),
    'night': ('beds', 705299, [(88.2, 23.4), (38.1, 11.3), (67.4, 5.8)], 1.5, 150, False),
}

# name: (id, [(from s, to s), ...]) and, where needed, Hz below which it is cut, fade in and out (s), Hz above which it is softened
CLIPS = {
    'street': {
        'stepStone': (558472, [(1.84, 2.2), (3.72, 4.16), (4.68, 5.05), (6.47, 6.86), (7.42, 7.75), (8.33, 8.64), (9.26, 9.63), (11.23, 11.55), (13.17, 13.56), (15.05, 15.36)]),
        'stepEarth': (591515, [(8.97, 9.4), (9.57, 9.95), (10.92, 11.24), (11.42, 11.93), (12.11, 12.4), (12.82, 13.14), (14.78, 15.05), (16.84, 17.32), (21.02, 21.28)]),
        'stepGrass': (521587, [(0.07, 0.42), (0.77, 1.1), (1.46, 1.7), (2.25, 2.5), (3.03, 3.35), (3.77, 4.05)], 250),
        'scuff': (591515, [(8.97, 9.4), (9.57, 9.95), (11.42, 11.93), (12.11, 12.4), (16.84, 17.32)], 1200, 0.02, 0.12, 6000),
        'hammerA': (321889, [(0.16, 1.3), (2.51, 4.0), (5.2, 6.8), (14.38, 16.2), (17.63, 19.6), (20.69, 22.6)], 200, 0.002, 0.5),
        'hammerB': (434339, [(0.2, 1.1), (4.14, 4.9), (5.71, 6.7), (12.13, 12.9), (13.75, 14.6), (15.41, 16.2), (18.66, 19.4)], 200, 0.002, 0.3),
        'hammerD': (103071, [(3.17, 4.4), (5.96, 7.2), (9.27, 10.6), (15.64, 16.9)], 200, 0.002, 0.4),
        'hammerRun': (321889, [(8.03, 13.6)], 200, 0.002, 0.8),
        'nailA': (204946, [(1.3, 2.4), (6.95, 7.75), (8.2, 9.7), (10.5, 11.35)], 80, 0.004, 0.1),
        'nailC': (337814, [(1.27, 4.2), (4.4, 7.3), (8.4, 11.3)], 70, 0.004, 0.1),
        'knock': (679772, [(3.17, 3.75), (4.72, 5.25), (6.19, 6.75)], 80, 0.004, 0.1),
        'sawA': (383725, [(8.46, 11.55), (14.56, 16.85), (17.56, 19.08)], 90, 0.02, 0.06),
        'sawB': (566037, [(1.0, 4.3), (4.35, 7.6), (7.62, 10.68)], 90, 0.02, 0.06),
        'chisel': (841053, [(0.2, 2.45), (3.02, 5.3), (5.34, 8.05), (12.22, 14.55), (19.26, 21.5)], 300, 0.004, 0.12),
        'mill': (642772, [(4.0, 9.4), (10.6, 16.2)], 80, 0.5, 0.8),
        'clayA': (353794, [(3.64, 4.0), (5.37, 5.8), (9.34, 9.9), (11.92, 12.35), (12.68, 13.15), (14.27, 14.7), (18.17, 18.5)], 200, 0.002, 0.1),
        'clayB': (353793, [(0.05, 0.42)], 200, 0.002, 0.1),
        'clayC': (206145, [(0.49, 1.2), (4.87, 5.65)], 200, 0.002, 0.15),
        'pots': (209002, [(0.15, 0.7), (0.72, 1.25), (1.3, 2.95)], 150, 0.003, 0.15),
        'knifeB': (634119, [(14.8, 18.5), (21.22, 23.1), (24.92, 27.35)], 60, 0.004, 0.1),
        'knifeC': (795433, [(2.43, 4.7), (4.75, 7.65), (7.93, 11.35)], 60, 0.004, 0.1),
        'clothA': (701647, [(0.14, 2.6), (3.2, 4.7), (7.46, 8.7), (9.0, 11.3)], 120, 0.03, 0.15),
        'coinsA': (439221, [(0.12, 0.55), (4.33, 4.85), (5.6, 6.05), (3.9, 5.4)], 300, 0.003, 0.1),
        'coinsB': (565699, [(0.1, 1.1)], 300, 0.003, 0.1),
        'crate': (443958, [(0.05, 0.75), (1.86, 2.4), (4.05, 4.55), (6.54, 7.1), (7.91, 8.4)], 50, 0.004, 0.1),
        'creak': (438350, [(19.85, 21.9), (22.1, 25.6), (27.5, 28.6)], 120, 0.03, 0.12),
        'doorC': (216877, [(0.5, 2.96)], 90, 0.05, 0.06),
        'doorD': (393800, [(3.35, 4.15), (6.35, 7.5), (2.17, 2.55)], 60, 0.01, 0.12),
        'diceA': (629982, [(0.08, 1.05)], 150, 0.002, 0.08),
        'diceB': (235484, [(0.2, 2.25)], 150, 0.01, 0.1),
        'diceC': (485950, [(0.9, 2.1), (4.32, 5.05)], 150, 0.002, 0.08),
        'dieC': (485950, [(1.1, 1.22), (1.225, 1.345), (4.45, 4.565), (4.57, 4.7)], 200, 0.002, 0.03),
        'drip': (166325, [(0.17, 0.6)], 60, 0.004, 0.1),
        'sparrowA': (543827, [(2.86, 4.45), (6.45, 8.15), (9.5, 11.2), (12.9, 14.6), (15.48, 17.55), (18.4, 20.4), (31.3, 32.7)], 1200, 0.04, 0.12),
        'sparrowB': (628951, [(0.25, 2.1), (3.15, 5.4), (6.95, 8.5)], 1200, 0.04, 0.15),
        'coo': (701282, [(3.35, 4.8), (6.05, 7.5), (8.7, 10.2), (10.25, 11.8), (12.35, 13.95), (14.0, 15.35), (17.3, 18.85)], 150, 0.05, 0.12),
        'wings': (616623, [(1.05, 5.0)], 150, 0.1, 1.2),
        'dogA': (440865, [(0.75, 2.75), (5.0, 7.1), (8.6, 9.95), (11.4, 13.4), (15.6, 16.6)], 120, 0.02, 0.2),
        'dogB': (516904, [(0.55, 1.35), (2.05, 3.5), (4.02, 4.85), (5.5, 6.35), (7.9, 8.75)], 120, 0.02, 0.2),
        'hens': (724216, [(0.12, 2.5), (3.65, 4.85), (10.6, 12.7)], 250, 0.05, 0.2),
        'flies': (46938, [(8.35, 11.85), (13.95, 15.3), (15.75, 18.7)], 90, 0.25, 0.3),
        'clop': (481917, [(29.5, 29.86), (70.1, 70.46), (70.4, 70.76), (70.8, 71.16), (77.55, 77.91), (126.85, 127.21)], 80, 0.003, 0.06),
        'thunder': (581123, [(2.4, 15.5), (8.7, 21.2)], 25, 0.05, 4),
        'donkey': (787564, [(0.08, 5.72)], 120, 0.02, 0.25),
    },
    'games': {
        'sword': (326787, [(0.0, 1.2)], 250, 0.001, 0.3),
        'swordB': (326862, [(0.0, 1.5)], 250, 0.001, 0.4),
        'swordC': (326789, [(0.0, 1.8)], 250, 0.001, 0.5),
        'lion': (69570, [(11.95, 13.3), (13.85, 15.6), (16.1, 17.7), (18.05, 19.7), (21.8, 24.8)], 50, 0.06, 0.25),
        'hornA': (539956, [(0.05, 2.1)], 90, 0.02, 0.5),
        'hornB': (512490, [(0.1, 6.6), (9.68, 16.4)], 90, 0.02, 1),
        'swingA': (422510, [(0.03, 0.34)], 120, 0.01, 0.08),
        'swingC': (733890, [(0.0, 0.6)], 120, 0.004, 0.25),
        'stab': (259542, [(0.16, 0.42), (1.48, 1.74), (2.7, 3.0), (3.94, 4.2), (5.14, 5.4), (6.24, 6.52), (7.34, 7.62), (8.385, 8.66)], 60, 0.004, 0.06),
        'swordBody': (411122, [(0.25, 1.15)], 60, 0.004, 0.1),
        'smash': (395358, [(0.09, 0.48)], 45, 0.004, 0.1),
        'whip': (351267, [(0.3, 1.2)], 80, 0.02, 0.3),
        'boo': (324893, [(0.8, 6.4), (8.1, 14.0), (16.8, 23.0)], 100, 0.15, 0.6),
        'cheer': (829453, [(0.3, 5.0), (7.1, 12.4), (22.1, 28.0)], 90, 0.15, 1),
        'flute': (191885, [(0.12, 2.2)], 300, 0.03, 0.2),
        'lyre': (191883, [(6.05, 7.4), (11.64, 12.95), (10.23, 11.55), (8.84, 10.2), (1.88, 3.2), (4.0, 5.3)], 90, 0.002, 0.25),
    },
    'water': {
        'wade': (342932, [(0.5, 1.1), (4.7, 5.3), (6.35, 6.9), (7.22, 7.8), (9.0, 9.6), (12.36, 12.95), (13.38, 13.95), (16.5, 17.0), (18.76, 19.4), (24.16, 24.8)], 90, 0.03, 0.18),
        'stroke': (530158, [(3.3, 4.1), (4.2, 4.95), (5.38, 6.1), (6.25, 6.95), (8.55, 9.15), (9.2, 9.8)], 90, 0.06, 0.22),
        'splash': (320330, [(2.4, 4.6)], 50, 0.005, 0.5),
        'splashB': (442773, [(0.0, 2.1)], 50, 0.005, 0.4),
    },
}


def load(folder, i, ch, t0=0, t1=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(max(0, t0))] + (['-t', str(t1 - t0)] if t1 else []) + ['-i', os.path.join(folder, '%s.ogg' % i), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, check=True, capture_output=True).stdout, '<f4').astype('f8').reshape(-1, ch)


def spectrum(a, gain):
    """`a` with every frequency f times gain(f); no phase, so nothing is moved."""
    n = len(a); N = n + SR // 2
    return np.fft.irfft(np.fft.rfft(a, N, axis=0) * gain(np.fft.rfftfreq(N, 1 / SR))[:, None], N, axis=0)[:n]


def cut(a, low, soft=None):
    def g(f):
        k = 1 / np.sqrt(1 + (low / np.maximum(f, 1e-3)) ** 6)
        return k if not soft else k / np.sqrt(1 + (f / soft) ** 2)
    return spectrum(a, g)


def ear(a):
    """The K curve: nothing much below 60 Hz, 4 dB more above 2 kHz."""
    return spectrum(a, lambda f: (f ** 2 / (f ** 2 + 60 ** 2)) * (1 + (10 ** 0.2 - 1) * f ** 4 / (f ** 4 + 1500 ** 4)))


def level(a, w):
    """RMS of the channels together over w samples, by the middle."""
    p = np.concatenate([[0], np.cumsum((a ** 2).mean(1))]); n = len(a); k = np.arange(n)
    lo, hi = np.maximum(0, k - w // 2), np.minimum(n, k + w // 2)
    return np.sqrt((p[hi] - p[lo]) / w)


def bend(a):
    """Brings the few highest peaks under PEAK rather than making the whole quieter."""
    knee, m = 0.6, np.abs(a)
    if m.max() > PEAK:
        over = m > knee
        a[over] = np.sign(a[over]) * (knee + (PEAK - knee) * np.tanh((m[over] - knee) / (PEAK - knee)))
    return a


def hold(a, how):
    """Holds moments louder than the usual down by `how` of what they are over it, slowly enough not to be heard."""
    if not how: return a
    e = level(ear(a), int(SR * 0.12)); usual = np.median(e)
    g = np.minimum(1, (usual * 1.25 / np.maximum(e, 1e-9)) ** how)
    w = int(SR * 0.08); k = np.hanning(w); g = np.convolve(np.pad(g, w, 'edge'), k / k.sum(), 'same')[w:-w]
    a = a * g[:, None]
    e = level(ear(a), int(SR * 0.01)); w = int(SR * 0.012); k = np.hanning(w) # and single knocks, which would come round again and again
    g = np.minimum(1, usual * 2.6 / np.maximum(e, 1e-9)); g = -np.max(np.lib.stride_tricks.sliding_window_view(np.pad(-g, w // 2, 'edge'), w + 1)[:, ::16], axis=1)[:len(a)]
    return a * np.convolve(np.pad(g, w, 'edge'), k / k.sum(), 'same')[w:-w][:, None]


def ring(a, n):
    """The first n samples closed to a loop: what follows them is faded over the beginning. With PAD of it on both sides."""
    f = len(a) - n; k = np.linspace(0, np.pi / 2, f)[:, None]
    y = a[:n].copy(); y[:f] = a[:f] * np.sin(k) + a[n:] * np.cos(k)
    p = int(PAD * SR)
    return np.concatenate([y[-p:], y, y[:p]])


def loop(folder, i, at, secs, low, ch, how):
    over = min(1.5, secs * 0.2) if secs > 5 else 0.04
    a = hold(cut(load(folder, i, ch, at - 0.5, at + secs + over + 0.5), low), how)[SR // 2:]
    a = ring(a[:int((secs + over) * SR)], int(secs * SR))
    return bend(a * BED / np.sqrt((ear(a) ** 2).mean()))


def joined(folder, i, parts, x, low, even):
    out = None
    for at, secs in parts:
        a = cut(load(folder, i, 2, at, at + secs), low)
        a = a * (0.1 / level(a, int(SR * 0.6))[:, None]) if even else hold(a, 0.4)
        if out is None: out = a; continue
        n = int(x * SR); k = np.linspace(0, np.pi / 2, n)[:, None]
        out = np.concatenate([out[:-n], out[-n:] * np.cos(k) + a[:n] * np.sin(k), a[n:]])
    n = int((len(out) / SR - x) // 1 * SR)
    a = ring(out[:n + int(x * SR)], n)
    return bend(a * BED / np.sqrt((ear(a) ** 2).mean()))


def clip(folder, i, span, low=60, fin=0.004, fout=0.08, soft=None):
    a = cut(load(folder, i, 1, span[0] - 0.3 if span[0] > 0.3 else 0, span[1] + 0.3), low, soft)
    s = int((0.3 if span[0] > 0.3 else span[0]) * SR); a = a[s:s + int((span[1] - span[0]) * SR)].copy()
    n = min(len(a), int(fin * SR)); a[:n] *= np.linspace(0, 1, n)[:, None]
    n = min(len(a), int(fout * SR)); a[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * 0.5 + 0.5)[:, None]
    return bend(a * LOUD / level(ear(a), int(SR * 0.05)).max())


def encode(a, kbps):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]), '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact',
                           '-flags:a', '+bitexact', '-c:a', 'libopus', '-b:a', '%dk' % kbps, '-f', 'ogg', '-'], input=a.astype('<f4').tobytes(), check=True, capture_output=True).stdout


def build(folder, out, wav=None):
    jobs, there = [], lambda i: os.path.exists(os.path.join(folder, '%s.ogg' % i))
    ids = [(p, d[0]) for p, L in LOOPS.items() for d in L.values()] + [(d[0], d[1]) for d in JOINED.values()] + [(p, d[0]) for p, C in CLIPS.items() for d in C.values()]
    left = {p for p, i in ids if not there(i)}
    for pack, L in LOOPS.items():
        for name, d in L.items(): jobs.append((pack, name, lambda d=d: loop(folder, *d), 44 if d[4] == 2 else 40))
    for name, (pack, *d) in JOINED.items(): jobs.append((pack, name, lambda d=d: joined(folder, *d), 48 if d[4] else 44))
    for pack, C in CLIPS.items():
        for name, (i, spans, *how) in C.items():
            for k, s in enumerate(spans): jobs.append((pack, '%s%d' % (name, k + 1), lambda i=i, s=s, how=how: clip(folder, i, s, *how), 56))

    jobs = [j for j in jobs if j[0] not in left]

    def run(j):
        a = j[2]()
        if wav: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]), '-i', '-', os.path.join(wav, j[1] + '.wav')], input=a.astype('<f4').tobytes(), check=True)
        return j[0], j[1], encode(a, j[3]), len(a) / SR
    with ThreadPoolExecutor(os.cpu_count()) as pool: done = list(pool.map(run, jobs))
    for pack in ('beds', 'street', 'games', 'water'):
        if pack in left: print(pack + ': left as it is'); continue
        rows = [(n, b, s) for p, n, b, s in done if p == pack]
        text = ('/** Written by tools/sfx/build_recordings.py from recordings on Freesound, all CC0 1.0; who made them: data/sounds/CREDITS.md. Base64 Ogg Opus. */\n'
                'Object.assign((window.Rome.soundPack = window.Rome.soundPack || {}), {\n' + ',\n'.join('%s:"%s"' % (n, base64.b64encode(b).decode()) for n, b, s in rows) + '\n});\n')
        open(os.path.join(out, pack + '.js'), 'w').write(text)
        print('%s: %d sounds, %.0f s, %d KB' % (pack, len(rows), sum(s for _, _, s in rows), len(text) // 1024))


if __name__ == '__main__':
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    if len(sys.argv) < 2: sys.exit(__doc__)
    build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'data', 'sounds'), sys.argv[3] if len(sys.argv) > 3 else None)
