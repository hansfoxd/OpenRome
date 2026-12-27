/**
 * Level: rides the loudness of a recording as a sound engineer does with one hand on the fader. A tour goes from a race with a full circus to an
 * evening over the roofs, and who turns up the one is deafened by the other. So quiet stretches come up and loud ones go down, each most of the
 * way to the middle of the tour, slowly enough that nobody hears it: this is no compressor, a single blow or shout stays as loud as it was next to
 * what is around it. The gain turns down before a loud stretch comes, and starts afresh where the tour leaps to another place.
 */
'use strict';
const fs = require('fs');

const RATE = 48000, HOP = 4800; // samples; the gain has one value for each hop, 0.1 s
const RUMBLE = 80; // Hz: what is lower is hardly heard, and not counted
const LISTEN = 15, CALM = 25; // hops to either side over which the loudness is taken (3 s), and then smoothed (5 s)
const SHARE = 0.65, UP = 18, DOWN = 9; // how far of the way to the middle, and dB at most
const SILENT = 36; // dB under the middle where nothing is to be heard: no lift there, and less and less in the 8 dB before
const FAST = 0.6, LEAP = 5; // dB a hop at most, and hops to either side of a leap in which the gain goes over

/** The mean of `v` around each place, within the stretch from one leap to the next. */
const around = (v, reach, edges) => {
  const sum = [0], out = [];
  for (const x of v) sum.push(sum[sum.length - 1] + x);
  for (let e = 1; e < edges.length; e++) for (let i = edges[e - 1]; i < edges[e]; i++) { const a = Math.max(edges[e - 1], i - reach), b = Math.min(edges[e], i + reach + 1); out.push((sum[b] - sum[a]) / (b - a)); }
  return out;
};

/** Evens out the sound in `file` (two channels of 32 bit floats) where it lies. `leaps`: the seconds at which another place begins.
 *  Gives `gain`, dB for each hop, and `peak`, the dB that the sound then passes in one hop out of a hundred only: a few knocks are far louder. */
function level(file, leaps) {
  const raw = fs.readFileSync(file), s = new Float32Array(raw.buffer, raw.byteOffset, raw.length >> 2), n = Math.ceil(s.length / 2 / HOP), power = new Array(n).fill(0);
  const w = (2 * Math.PI * RUMBLE) / RATE, c = Math.cos(w), q = Math.sin(w) / Math.SQRT2, b = (1 + c) / 2 / (1 + q), a1 = (-2 * c) / (1 + q), a2 = (1 - q) / (1 + q); // a high pass of the second order
  for (const side of [0, 1]) {
    for (let i = side, x1 = 0, x2 = 0, y1 = 0, y2 = 0; i < s.length; i += 2) {
      const y = b * (s[i] - 2 * x1 + x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = s[i]; y2 = y1; y1 = y;
      power[Math.floor(i / 2 / HOP)] += (y * y) / HOP;
    }
  }
  const edges = [0, ...leaps.map((t) => Math.round((t * RATE) / HOP)).filter((h) => h > 0 && h < n).sort((x, y) => x - y), n];
  const loud = around(around(power, LISTEN, edges).map((p) => 10 * Math.log10(p + 1e-10)), CALM, edges);
  const top = loud.reduce((x, y) => Math.max(x, y)), heard = loud.filter((l) => l > top - 60).sort((x, y) => x - y), middle = heard[heard.length >> 1];
  const gain = loud.map((l) => { const g = Math.min(UP, Math.max(-DOWN, SHARE * (middle - l))); return g > 0 ? g * Math.min(1, Math.max(0, (l - middle + SILENT) / 8)) : g; });
  for (let e = 1; e < edges.length; e++) { // slower where it is too fast, always towards the softer side
    for (let i = edges[e - 1] + 1; i < edges[e]; i++) gain[i] = Math.min(gain[i], gain[i - 1] + FAST);
    for (let i = edges[e] - 2; i >= edges[e - 1]; i--) gain[i] = Math.min(gain[i], gain[i + 1] + FAST);
  }
  const even = around(gain, LEAP, [0, n]), by = even.map((g) => 10 ** (g / 20)), peaks = new Array(n).fill(0);
  for (let i = 0; i < s.length; i++) { const h = (i >> 1) / HOP, k = Math.floor(h), f = h - k; s[i] *= by[k] * (1 - f) + by[Math.min(n - 1, k + 1)] * f; peaks[k] = Math.max(peaks[k], Math.abs(s[i])); }
  fs.writeFileSync(file, raw);
  return { gain: even, peak: 20 * Math.log10(peaks.sort((x, y) => y - x)[Math.floor(n / 100)] + 1e-5) };
}

module.exports = level;
