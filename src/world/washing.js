/**
 * Washing hung out to dry: tunics, cloaks, cloths and towels on the poles before the windows, on lines between windows and across
 * alleys, and in yards. A tunic is a T of cloth with short sleeves and a slit for the head, some with the two stripes down the
 * front; on a pole the pole goes through its sleeves. Every piece is a few upright strips set to and fro, which read as folds, with a
 * hem that is not level; it hangs down from the line as that sags, and moves in the wind (`swaying` in render/textures.js).
 *
 * `c` is a frame of world/shoplife.js (`faceCtx`, `frameCtx`): u along the line, v across it, y up. `top(u)` is the height of the line.
 * 8 to 32 triangles a piece, seen from both sides. Sizes and shares are estimates.
 */
(function (Rome) {
  'use strict';

  /** Wool and linen as they were worn: mostly undyed, the bleached seldom. */
  const DYES = ['woolUndyed', 'woolUndyed', 'woolTan', 'woolUndyed', 'woolRed', 'woolOchre', 'woolBrown', 'woolWhite', 'woolRust', 'woolBlue', 'woolGrey', 'woolSky', 'woolGreen', 'woolRose'];
  const LINEN = ['cloth', 'woolUndyed', 'woolOchre', 'woolSky', 'woolTan', 'woolRust', 'woolRose'], BORDERS = ['woolRed', 'woolBlue', 'woolBrown', 'woolRust', 'woolGreen'];
  const STRIPES = ['woolPurple', 'woolRed', 'woolDark'];
  const FOLD = [0.014, 0.05]; // m that a fold stands out, at the line and at the hem
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  /** Upright strips side by side: `cols` is [u at the top, height there, u at the hem, height there] from one side to the other; `keys` a colour, or one a strip. */
  function strips(E, c, v, top, cols, keys) {
    const pts = cols.map(([u0, y0, u1, y1], i) => {
      const s = i % 2 ? 1 : -1, foot = c.P(u1, v + s * FOLD[1], y1);
      foot[4] = Math.min(1, Math.max(0, top(u1) - y1)); // free to move, the more the further it is from the line
      return [c.P(u0, v + s * FOLD[0], y0), foot];
    });
    for (let i = 0; i < cols.length - 1; i++) {
      const [a, d] = pts[i], [b, e] = pts[i + 1], key = Array.isArray(keys) ? keys[i] : keys;
      // the way this strip faces: across the line, turned half as far to one side as it lies, for cloth is soft
      const w = Math.max(0.05, cols[i + 1][2] - cols[i][2]), t = ((i % 2 ? 1 : -1) * FOLD[1]) / w, n = [0, 1, 2].map((k) => c.Y[k] + c.X[k] * t);
      E.quad(d, e, b, a, n, key);
      E.quad(e, d, a, b, n.map((q) => -q), key);
    }
  }

  /** A tunic round u, `s` its size (1 for a man's: 1 m long), `on` a pole through its sleeves, or pegged to a line by its shoulders. */
  function tunic(E, c, u, v, top, s, on, r) {
    const b = 0.27 * s, a = 0.52 * s, hem = (0.33 + r() * 0.05) * s, key = pick(r, DYES), striped = s > 0.8 && r() < 0.4, line = pick(r, STRIPES), long = (0.92 + r() * 0.16) * s;
    const cols = (striped ? [-1, -0.62, -0.4, 0, 0.4, 0.62, 1] : [-1, -0.45, 0, 0.45, 1]).map((k) => {
      const x = u + k * b;
      return [x, top(x) - (k === 0 ? 0.1 * s : 0), u + k * hem, top(u) - long + (r() - 0.5) * 0.07];
    });
    strips(E, c, v, top, cols, striped ? [key, line, key, key, line, key] : key);
    for (const k of [-1, 1]) {
      const x0 = u + k * b, x1 = u + k * a, drop = on ? 0 : 0.13 * s, d = (0.25 + r() * 0.05) * s;
      const q = [[x0, top(x0)], [x1, top(x1) - drop], [x1 - k * 0.02, top(x1) - drop - d], [x0, top(x0) - d * 1.12]].map(([x, y], i) => { const p = c.P(x, v - FOLD[0], y); if (i > 1) p[4] = 0.25; return p; });
      E.quad(q[0], q[1], q[2], q[3], c.Y, key);
      E.quad(q[1], q[0], q[3], q[2], c.nY, key);
    }
  }

  /** A cloth `w` wide and about `long` down, thrown over the line: it sags between its pegs, and one side hangs lower. */
  function sheet(E, c, u, v, top, w, long, key, r) {
    const n = Math.max(2, Math.min(4, Math.round(w / 0.2))), lean = (r() - 0.5) * 0.16, cols = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = u + (k - 0.5) * w;
      cols.push([x, top(x) - (i % 2 ? 0.03 : 0), u + (k - 0.5) * w * 0.9, top(u) - long + lean * (k - 0.5) * 2 + (r() - 0.5) * 0.08]);
    }
    const edge = n > 2 && r() < 0.6 ? pick(r, BORDERS) : key; // a blanket with a woven border down its sides
    strips(E, c, v, top, cols, cols.slice(1).map((_, i) => (i === 0 || i === n - 1 ? edge : key)));
  }

  /** A cloak, half a round of wool hung by its straight side. */
  function cloak(E, c, u, v, top, w, r) {
    const n = 5, long = 0.7 * w + 0.1, cols = [], key = pick(r, DYES);
    for (let i = 0; i <= n; i++) {
      const k = (i / n) * 2 - 1, x = u + (k * w) / 2;
      cols.push([x, top(x) - (i % 2 ? 0.04 : 0), u + k * w * 0.47, top(u) - 0.2 - (long - 0.2) * Math.sqrt(Math.max(0, 1 - k * k)) + (r() - 0.5) * 0.05]);
    }
    strips(E, c, v, top, cols, key);
  }

  /** Washing on a line from u0 to u1, piece by piece until it is full. */
  function fill(E, c, u0, u1, v, top, r, on) {
    let u = u0, last = null, n = 0;
    while (n < 12) {
      const left = u1 - u;
      const kinds = [['tunic', 1.06], ['child', 0.72], ['cloak', 1.25], ['sheet', 0.62 + r() * 0.35], ['towel', 0.32 + r() * 0.12]].filter(([k, w]) => w <= left && (k !== last || k === 'sheet'));
      if (!kinds.length) return;
      // first something to wear, so that it is seen at once what hangs here; then whatever there is room for
      const roll = r(), worn = kinds.filter((q) => q[0] === 'tunic' || q[0] === 'child'), [kind, w] = worn.length && (!n || roll < 0.55) ? worn[!n && roll < 0.7 ? 0 : Math.floor(roll * 97) % worn.length] : pick(r, kinds), m = u + w / 2;
      if (kind === 'tunic') tunic(E, c, m, v, top, 0.96 + r() * 0.06, on, r);
      else if (kind === 'child') tunic(E, c, m, v, top, 0.6 + r() * 0.08, on, r);
      else if (kind === 'cloak') cloak(E, c, m, v, top, w, r);
      else sheet(E, c, m, v, top, w, kind === 'towel' ? 0.4 + r() * 0.25 : 0.65 + r() * 0.35, pick(r, LINEN), r);
      last = kind;
      n++;
      u += w + 0.05 + r() * 0.16;
    }
  }

  /** A pole or a rope of four sides from (u0, y0) to (u1, y1), `t` thick; `end`: closed at u1. */
  function rod(E, c, u0, y0, u1, y1, v, t, key, end) {
    const P = c.P, h = t / 2;
    E.quad(P(u0, v + h, y0 - h), P(u1, v + h, y1 - h), P(u1, v + h, y1 + h), P(u0, v + h, y0 + h), c.Y, key);
    E.quad(P(u0, v - h, y0 - h), P(u1, v - h, y1 - h), P(u1, v - h, y1 + h), P(u0, v - h, y0 + h), c.nY, key);
    E.quad(P(u0, v - h, y0 + h), P(u1, v - h, y1 + h), P(u1, v + h, y1 + h), P(u0, v + h, y0 + h), [0, 1, 0], key);
    E.quad(P(u0, v - h, y0 - h), P(u1, v - h, y1 - h), P(u1, v + h, y1 - h), P(u0, v + h, y0 - h), [0, -1, 0], key);
    if (end) E.quad(P(u1, v - h, y1 - h), P(u1, v + h, y1 - h), P(u1, v + h, y1 + h), P(u1, v - h, y1 + h), c.X, key);
  }

  /** A pole that stands out 2.2 m from a sill of face F at (x, y), and rises 0.3, with washing. */
  function pole(E, F, x, y, r) {
    const p = F.P(x, y, 0), c = Rome.shoplife.frameCtx([p[0], p[2]], F.o, F.e), top = (u) => y + 0.05 + (u + 0.05) * 0.133;
    const solid = E.solid;
    E.solid = false;
    rod(E, c, -0.05, top(-0.05), 2.2, top(2.2), 0, 0.045, 'timber', true);
    fill(E, c, 0.38 + r() * 0.12, 2.16, 0, top, r, true);
    E.solid = solid;
  }

  /** A rope from u0 to u1 at height y in frame `c`, at `v` across, that sags with its washing. */
  function line(E, c, u0, u1, v, y, r) {
    const L = u1 - u0, n = L > 2 ? 4 : 2, sag = Math.min(0.28, L * 0.045), solid = E.solid;
    const at = (i) => y - sag * (1 - (1 - (2 * i) / n) ** 2);
    const top = (u) => { const k = Math.max(0, Math.min(n - 1e-6, ((u - u0) / L) * n)), i = Math.floor(k); return at(i) + (at(i + 1) - at(i)) * (k - i); };
    E.solid = false;
    for (let i = 0; i < n; i++) rod(E, c, u0 + (L * i) / n, at(i), u0 + (L * (i + 1)) / n, at(i + 1), v, 0.02, 'hemp');
    fill(E, c, u0 + 0.12 + r() * 0.15, u1 - 0.1, v, top, r, false);
    E.solid = solid;
  }

  Rome.washing = { pole, line, sheet };
})(window.Rome);
