#!/usr/bin/env python3
"""Builds data/sounds/pack.js, the recordings the game plays, from the originals in data/Audio (which it only reads).

    python3 tools/sfx/build_samples.py            from the project folder; needs ffmpeg and numpy

data/Audio is Kenney's "RPG Audio" pack (https://www.kenney.nl/assets/rpg-audio, CC0 1.0: no credit needed). Every file
in it is packed, so that any of them can be chosen in sounds.html. tools/sfx/drip.ogg is from the SFX Kit
(https://github.com/wyzowl/sfx-kit, CC0 1.0). A new sound dropped into data/Audio is packed under its file name.

Each one is mixed to mono 44.1 kHz, trimmed of the silence before and after, made equally loud (the loudest 20 ms at RMS,
peaks held under PEAK) and written as base64 Ogg Opus, because the browser may not read sound files next to an
index.html that is opened from disk. Which sound is played for what is data/city/sounds.js.
"""
import base64, glob, os, re, subprocess
import numpy as np

SR = 44100
RMS, PEAK = 0.25, 0.95
KEEP = {'drip'}  # already level: only encoded
EXT = ('.ogg', '.wav', '.mp3', '.flac', '.m4a', '.aif', '.aiff', '.opus')

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').astype('f8')

def level(a, w):
    """RMS of every window of w samples, by its middle."""
    return np.sqrt(np.maximum(0, np.convolve(a * a, np.ones(w) / w, 'same')))

def shape(a):
    env = level(a, SR // 200)
    on = np.nonzero(env > env.max() * 0.03)[0]
    end = np.nonzero(env > env.max() * 0.006)[0][-1] + SR // 50
    a = a[max(0, on[0] - SR // 500):end].copy()
    a -= a.mean()
    n = min(len(a), SR // 500); a[:n] *= np.linspace(0, 1, n)
    n = min(len(a), SR // 40); a[-n:] *= np.linspace(1, 0, n)
    a *= RMS / level(a, SR // 50).max()
    peak = np.abs(a).max()
    if peak > PEAK:  # bend the few highest peaks down rather than making the whole sound quieter
        knee = 0.6
        over = np.abs(a) > knee
        a[over] = np.sign(a[over]) * (knee + (PEAK - knee) * np.tanh((np.abs(a[over]) - knee) / (PEAK - knee)))
    return a

def encode(a):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                           '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libopus', '-b:a', '72k', '-f', 'ogg', '-'],
                          input=a.astype('<f4').tobytes(), check=True, capture_output=True).stdout

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
paths = sorted(p for p in glob.glob(os.path.join(root, 'data', 'Audio', '**', '*'), recursive=True) if p.lower().endswith(EXT))
paths.append(os.path.join(root, 'tools', 'sfx', 'drip.ogg'))
lines, secs = {}, 0
for p in paths:
    name = re.sub(r'[^A-Za-z0-9_]+', '_', os.path.splitext(os.path.basename(p))[0])
    a = load(p)
    if name not in KEEP: a = shape(a)
    secs += len(a) / SR
    lines[name] = '%s:"%s"' % (name if re.match(r'^[A-Za-z_]\w*$', name) else '"%s"' % name, base64.b64encode(encode(a)).decode())
out = os.path.join(root, 'data', 'sounds', 'pack.js')
text = ('/** Written by tools/sfx/build_samples.py from data/Audio (Kenney, RPG Audio, CC0) and tools/sfx/drip.ogg (SFX Kit, CC0). Base64 Ogg Opus, mono. */\n'
        'Object.assign((window.Rome.soundPack = window.Rome.soundPack || {}), {\n' + ',\n'.join(lines.values()) + '\n});\n')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w').write(text)
print('%d sounds, %.1f s, %d KB' % (len(lines), secs, len(text) // 1024))
