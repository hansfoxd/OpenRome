#!/usr/bin/env python3
"""Builds data/sounds/made/*.js, the backgrounds and single sounds that were made with ChatGPT's sound tool, one pack for each.

    python3 tools/sfx/build_made.py <folder> [name ...]      needs ffmpeg and numpy

<folder> holds the clips as <name>.wav; what was asked for in each is in data/sounds/CREDITS.md. They are too large to keep here. A clip that is
missing is passed over and its pack stays as it is. Like the loops of build_recordings.py they are held at an even loudness, brought to the same
level and closed so that the end runs on into the beginning; how loud each is played is data/city/sounds.js. Each is a file of its own, so that
the game asks only for what is near (`pack` in the match table, src/audio/samples.js). `SINGLE` are the single sounds, cut out of one clip or a few.
How loud a new one may be, how far it may carry and how to measure that: the head of src/audio/measure.js. Do that before it is saved.
"""
import base64, os, subprocess, sys
import numpy as np
from build_recordings import BED, LOUD, SR, bend, cut, ear, encode, hold, level, ring

# name: (Hz below which it is cut, channels, how far loud moments are held down 0 to 1 (0 where they are what one is to hear), whether it has a beat that the join has to keep)
MADE = {
    'romanMarket': (110, 2, 0.6, False),
    'romanStreet': (100, 2, 0.6, False),
    'forumCrowd': (90, 2, 0.5, False),
    'bathHall': (90, 2, 0.5, False),
    'basilica': (90, 2, 0.5, False),
    'oxCart': (50, 1, 0.5, False),
    'muleCart': (50, 1, 0.5, True),
    'march': (50, 1, 0, True),
    'drill': (70, 1, 0, False),
    'funeral': (90, 1, 0.4, False),
    'sacrifice': (70, 1, 0.4, False),
    'children': (150, 1, 0.3, False),
    'quay': (70, 1, 0.3, False),
    'flock': (120, 1, 0, False),
    'murmur': (90, 1, 0.5, False),
}
# pack: { clip: (Hz below which it is cut, [(from s, to s), ...], kbps) }. The sounds are the clip's name with 1, 2, ..., or have their name as a third in the brackets.
SINGLE = {
    # the lines of the `talks` records with a `voice`: <voice>1, <voice>2, ... in the order in which they are said
    'talk': {
        'talkMan1': (80, [(0.07, 2.28, 'salve1'), (4.79, 8.12, 'salve3')], 40),
        'talkMan2': (80, [(0.15, 1.80, 'smell1'), (2.19, 3.52, 'smell3'), (3.93, 5.34, 'father2'), (5.69, 7.02, 'sons2'), (7.49, 8.86, 'snake2'), (9.23, 10.92, 'snake4')], 40),
        'talkMan3': (80, [(0.09, 1.56, 'swim1'), (2.15, 3.96, 'swim3'), (4.57, 6.14, 'drinks2'), (6.59, 9.04, 'ship1'), (9.43, 11.28, 'ship3')], 40),
        'talkWoman1': (80, [(2.31, 4.82, 'salve2'), (7.93, 10.04, 'salve4')], 40),
        'talkWoman2': (80, [(0.13, 2.70, 'father1'), (3.09, 4.60, 'father3'), (5.03, 6.68, 'smell2'), (7.13, 8.96, 'smell4'), (9.35, 12.34, 'sons1'), (12.75, 14.00, 'sons3')], 40),
        'talkWoman3': (80, [(0.27, 1.86, 'snake1'), (2.41, 3.86, 'snake3'), (4.33, 5.46, 'swim2'), (6.15, 7.90, 'drinks1'), (8.47, 9.56, 'drinks3'), (10.31, 11.64, 'ship2')], 40),
    },
    'meow': {'meow': (150, [(0.08, 1.12), (2.18, 3.3)], 56)},
    'feet': {
        'walkStone': (70, [(0.98, 1.30), (1.93, 2.25), (2.90, 3.22), (3.83, 4.15), (5.69, 6.01), (6.63, 6.95), (7.55, 7.87), (8.52, 8.84), (11.26, 11.58)], 40),
        'runStone': (70, [(0.53, 0.81), (1.71, 1.99), (2.31, 2.59), (2.89, 3.17), (3.48, 3.76), (4.08, 4.36), (5.23, 5.51), (6.38, 6.66), (7.52, 7.80)], 40),
        'walkEarth': (70, [(0.19, 0.53), (2.00, 2.34), (2.86, 3.20), (3.68, 4.02), (5.51, 5.85), (7.41, 7.75), (8.39, 8.73), (9.30, 9.64), (10.32, 10.66)], 40),
        'runEarth': (70, [(1.95, 2.25), (2.70, 3.00), (3.47, 3.77), (4.25, 4.55), (5.06, 5.36), (5.85, 6.15), (6.68, 6.98), (7.47, 7.77), (8.28, 8.58)], 40),
    },
}
# speaker: { what kind of remark: how many }. A pack for each, of clips that are cut already, <speaker><Kind>.wav, with 1, 2, ... where there are more than one (src/audio/voices.js)
LIVELY = {'Greet': 1, 'Ask': 1, 'Haggle': 1, 'Grumble': 1, 'Laugh': 1, 'Start': 1, 'Agree': 1}
SPEAKERS = {
    'latinMan': {**LIVELY, 'Calm': 3, 'Sad': 3, 'Angry': 7},
    'rhineRough': {**LIVELY, 'Calm': 2},
    **{who: {**LIVELY, 'Calm': 3} for who in ('latinWoman', 'latinOld', 'latinGirl', 'rhineMan', 'rhineWoman')},
}
for who, kinds in SPEAKERS.items():
    SINGLE[who] = {who + kind + (str(k + 1) if n > 1 else ''): (65, [(0, 9, who + kind + (str(k + 1) if n > 1 else ''))], 32) for kind, n in kinds.items() for k in range(n)}
OVER = 1.5  # s of the end laid over the beginning; 0.3 where there is a beat


def on_beat(a, n, over):
    """The length near n (samples) after which the sound is most like its beginning, so that the steps go on as they were."""
    hop = SR // 200
    e = level(ear(a), int(SR * 0.02))[::hop]
    e = np.diff(np.log(e + 1e-4), append=0).clip(0)
    w, best, at = int(4 * SR / hop), -1, n
    for m in range(n // hop - int(2 * SR / hop), n // hop):
        k = min(w, len(e) - m)
        c = np.corrcoef(e[:k], e[m:m + k])[0, 1]
        if c > best: best, at = c, m * hop
    return at // (SR // 100) * (SR // 100)  # whole hundredths of a second, as audio/samples.js counts them


def write(out, name, sounds, note):
    text = ("/** Written by tools/sfx/build_made.py from a clip made with ChatGPT's sound tool: data/sounds/CREDITS.md. Base64 Ogg Opus. */\n"
            'Object.assign((window.Rome.soundPack = window.Rome.soundPack || {}), {\n' + ''.join('%s:"%s",\n' % (n, base64.b64encode(encode(a, kbps)).decode()) for n, a, kbps in sounds) + '});\n')
    with open(os.path.join(out, name + '.js'), 'w') as f: f.write(text)
    print('%s: %s, %d KB' % (name, note, len(text) // 1024))


def singles(a, low, spans):
    out = []
    for s, t, *_ in spans:
        b = cut(a, low)[int(s * SR):int(t * SR)].copy()
        n, m = int(0.01 * SR), int(0.08 * SR)
        b[:n] *= np.linspace(0, 1, n)[:, None]
        b[-m:] *= (np.cos(np.linspace(0, np.pi, m)) * 0.5 + 0.5)[:, None]
        out.append(bend(b * LOUD / level(ear(b), int(SR * 0.05)).max()))
    return out


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'sounds', 'made')
    os.makedirs(out, exist_ok=True)
    def clip(name, ch):
        path = os.path.join(sys.argv[1], name + '.wav')
        if (len(sys.argv) > 2 and name not in sys.argv[2:]) or not os.path.exists(path): return None
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
        return np.frombuffer(raw, '<f4').astype('f8').reshape(-1, ch)
    for pack, clips in SINGLE.items():
        parts = [(name, clip(name, 1), *how) for name, how in clips.items()]
        if any(p[1] is None for p in parts): continue
        write(out, pack, sounds := [(spans[k][2] if len(spans[k]) > 2 else '%s%d' % (name, k + 1), b, kbps) for name, a, low, spans, kbps in parts for k, b in enumerate(singles(a, low, spans))], '%d sounds' % len(sounds))
    for name, (low, ch, how, beat) in MADE.items():
        a = clip(name, ch)
        if a is None: continue
        a = hold(cut(a * BED / np.sqrt((a ** 2).mean()), low), how)[SR // 4:-SR // 4]  # the first and last moment may fade
        over = 0.3 if beat else OVER
        n = (len(a) - int(over * SR)) // (SR // 100) * (SR // 100)
        if beat: n = on_beat(a, n - 2 * SR, over)
        a = ring(a[:n + int(over * SR)], n)
        write(out, name, [(name, bend(a * BED / np.sqrt((ear(a) ** 2).mean())), 44 if ch == 2 else 40)], '%.2f s' % (n / SR))


if __name__ == '__main__': main()
