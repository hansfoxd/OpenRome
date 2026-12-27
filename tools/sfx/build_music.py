#!/usr/bin/env python3
"""Builds the music of data/sounds/ from the loops it was made as.

    python3 tools/sfx/build_music.py <folder of the loops> [name ...]      needs ffmpeg and numpy; without a name, all of PIECES

Each file is one round of its loop. Its last sample need not meet its first: the step between them is spread over SEAM on both sides, so
that it does not click. A loop that was cut a little short of its last bar (`round`) would skip a part of a beat each time it goes round: what is
missing, and what is spoilt at its start (`spoilt`, s), is taken from the bar in the same piece that is most like it.
One that has the beginning of a next note at its end is cut before that (`ends`, s). All pieces are brought to one loudness, LOUD, that of the first, so
that src/audio/music.js can play them alike. PAD of the loop stands once more before and after it, so that the codec has something to run into
(audio/samples.js knows), as in build_recordings.py. Base64 Ogg Opus, because the browser may not read sound files next to an index.html that
is opened from disk. Where they are from: data/sounds/CREDITS.md.
"""
import base64, os, re, subprocess, sys
import numpy as np

SR, PAD, SEAM, LOUD = 48000, 0.1, 0.02, -22.5  # LUFS
JOIN = 0.012  # s over which a mended place goes over into what is there
PIECES = {  # name in the pack: the loop, the file it goes to, kbit/s, and for one that is cut short: s of a whole round, s of a bar
    'porticoes': dict(src='Porticoes-Loop.wav', out='music', kbps=128),
    'porticoes2': dict(src='porticoes-Loop-2.wav', out='music2', kbps=96),
    'gates': dict(src='Gates-of-Rome.mp3', out='gates', kbps=96),
    'ambush': dict(src='Ambush_in_the_Subura.wav', out='ambush', kbps=96, round=96.0, bar=96.0 / 56, spoilt=0.045),
}


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).astype(np.float64)


def loudness(a):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=a.astype('<f4').tobytes(), capture_output=True, check=True).stderr.decode()
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', r[r.rfind('Summary'):])[1])


def shape(m):
    """How loud each band is, every 2.5 ms: what two places are compared by."""
    w = SR // 100
    f = np.lib.stride_tricks.sliding_window_view(m, w)[::w // 4] * np.hanning(w)
    return np.log1p(100 * np.abs(np.fft.rfft(f, axis=1)))[:, :80]


def mend(a, whole, bar):
    """Fills up a loop that ends too early: with the same moment of another bar, the one that is most like what comes before the gap and after it."""
    miss, near, j = int(round(whole * SR)) - len(a), int(0.4 * SR), int(JOIN * SR)
    if miss <= 0: return a
    round_ = np.concatenate([a[-near:], np.zeros((miss, 2)), a[:near]]).mean(1)  # as it goes round
    ends = [shape(round_[:near]), shape(round_[near + miss:])]
    best = None
    for k in range(1, int(whole / bar)):
        at = len(a) - int(round(k * bar * SR))
        if at < near or at + miss + near > len(a): continue
        m = a[at - near:at + miss + near].mean(1)
        off = sum(np.abs(shape(p) - e).mean() for p, e in zip([m[:near], m[near + miss:]], ends))
        if best is None or off < best[0]: best = (off, k, at)
    off, k, at = best
    p, up = a[at - j:at + miss + j].copy(), np.sin(np.linspace(0, np.pi / 2, j))[:, None]
    head, tail = a[:j] * up + p[-j:] * up[::-1], a[-j:] * up[::-1] + p[:j] * up
    print('  %.0f ms were missing: taken from %d bars before the end' % (1000 * miss / SR, k))
    return np.concatenate([p[j:-j], head, a[j:-j], tail])  # it begins with the mended place, on the beat


def close(a):
    """Brings the last sample and the first together, half each, along a smooth curve."""
    a, n = a.copy(), int(SEAM * SR)
    step, w = a[0] - a[-1], (0.5 + 0.5 * np.cos(np.pi * np.arange(n) / n))[:, None]
    a[:n] -= step / 2 * w
    a[-n:] += step / 2 * w[::-1]
    return a


def build(folder, name):
    p = PIECES[name]
    a = load(os.path.join(folder, p['src']))
    if 'ends' in p: a = a[:int(p['ends'] * SR)]
    if 'round' in p: a = mend(a[int(p['spoilt'] * SR):], p['round'], p['bar'])
    a = close(a)
    a = a[:len(a) // (SR // 100) * (SR // 100)]  # whole hundredths of a second, as audio/samples.js counts them
    was = loudness(a)
    a *= 10 ** ((LOUD - was) / 20)
    n = int(PAD * SR)
    wav = np.concatenate([a[-n:], a, a[:n]]).astype('<f4').tobytes()
    ogg = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '%dk' % p['kbps'], '-f', 'ogg', '-'], input=wav, capture_output=True, check=True).stdout
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'sounds', p['out'] + '.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/** Written by tools/sfx/build_music.py; where the music is from: data/sounds/CREDITS.md. Base64 Ogg Opus. */\n'
                'Object.assign((window.Rome.soundPack = window.Rome.soundPack || {}), {\n' + name + ':"' + base64.b64encode(ogg).decode() + '",\n});\n')
    print('%s: %.2f s, %.1f LUFS brought to %.1f, highest %.2f, %d KB' % (name, len(a) / SR, was, LOUD, np.abs(a).max(), os.path.getsize(out) // 1024))


if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    for name in sys.argv[2:] or PIECES: build(sys.argv[1], name)
