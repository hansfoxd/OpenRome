/**
 * Washing hung out to dry: on the poles before the windows, on lines between windows and across alleys and lanes, and in yards.
 *
 * What hangs together is the wash of one household on one day (`home`): some people, a few dyes that they all wear, and clothes,
 * bedding, a baby's things, heavy wool or good clothes, by what the house can afford. Most of it is undyed; the poor have it faded and
 * patched. Fresh washing is dark and heavy and drags the line down. How it hangs (`plan`) differs as much: a full line or two things
 * on it, spread out, pushed together, or slid to where the line is lowest.
 *
 * A tunic is a T of cloth with short sleeves and a slit for the head, some with the two narrow stripes down the front; on a pole the
 * pole goes through its sleeves. Every piece is a few upright strips set to and fro, which read as folds, with a hem that is not
 * level; it hangs down from the line as that sags, and moves in the wind by its weight (`swaying` in render/textures.js).
 *
 * `c` is a frame of world/shoplife.js (`faceCtx`, `frameCtx`): u along the line, v across it, y up. `top(u)` is the height of the line.
 * 8 to 36 triangles a piece. Everything comes from the numbers `r`, so that a line looks the same each time. Sizes and shares are
 * estimates.
 */
(function (Rome) {
  'use strict';

  /** Wool as it was worn: mostly as the sheep had it, then the cheap dyes, and seldom a dear one. */
  const PLAIN = ['woolUndyed', 'woolUndyed', 'woolUndyed', 'woolWhite', 'woolTan', 'woolWhite', 'woolBrown', 'woolGrey'];
  const DYED = ['woolRed', 'woolRust', 'woolOchre', 'woolBlue', 'woolSky', 'woolGreen', 'woolRose', 'woolRed', 'woolBlue'], DEAR = ['woolYellow', 'woolTeal', 'woolPurple', 'woolRed', 'woolBlue'];
  const DARK = ['woolBrown', 'woolDark', 'woolGrey', 'woolTan', 'woolRust'];
  const LINEN = ['cloth', 'woolWhite', 'woolUndyed', 'cloth'], BORDERS = ['woolRed', 'woolBlue', 'woolBrown', 'woolRust', 'woolGreen'];
  const STRIPES = ['woolPurple', 'woolRed', 'woolDark', 'woolPurple'];
  const FOLD = [0.014, 0.05]; // m that a fold stands out, at the line and at the hem
  const WOOL = 0, LIGHT = 1, HEAVY = 2; // how a cloth moves: what is added to the sway of its points (`swaying` in render/textures.js)
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  // ------------------------------------------------------------------ colour
  /** How much of its colour has gone to that of undyed wool, in steps of fading; and how dark wet cloth is. */
  const FADED = [0, 0.18, 0.34], WET = 0.62;
  const tones = new Map();
  /** What the colour `key` is multiplied by when it is faded or wet: [red, green, blue, a name of its own], or 0 (`Emit.tint` in world/blocks.js). */
  function tone(key, w) {
    if (!w.faded && !w.wet) return 0;
    const name = 'washed' + w.faded + (w.wet ? 'w' : ''), id = key + name;
    let t = tones.get(id);
    if (!t) {
      const own = new THREE.Color(Rome.palette[key]), pale = new THREE.Color(Rome.palette.woolUndyed), k = FADED[w.faded];
      t = ['r', 'g', 'b'].map((q) => ((own[q] * (1 - k) + pale[q] * k) / Math.max(0.01, own[q])) * (w.wet ? WET : 1));
      t.push(name);
      tones.set(id, t);
    }
    return t;
  }

  // ------------------------------------------------------------------ cloth
  /** The sway of a point `d` below its line, for a cloth of weight `kind`. */
  const free = (d, kind) => (d > 0.02 ? kind + Math.min(1, d) : 0);

  /**
   * Upright strips side by side: `cols` is [u at the top, height there, u at the hem, height there] from one side to the other; `keys`
   * a colour, or one a strip. `w`: { kind, faded, wet, deep: how far its folds stand out }. `side`: 1 or -1 if it is seen from there only.
   */
  function strips(E, c, v, top, cols, keys, w, side) {
    const pts = cols.map(([u0, y0, u1, y1], i) => {
      const s = i % 2 ? w.deep : -w.deep, head = c.P(u0, v + s * FOLD[0], y0), foot = c.P(u1, v + s * FOLD[1], y1);
      if (top(u0) - y0 > 0.12) head[4] = free(top(u0) - y0, w.kind); // a corner that has come off the line
      foot[4] = free(top(u1) - y1, w.kind); // free to move, the more the further it is from the line
      return [head, foot];
    });
    for (let i = 0; i < cols.length - 1; i++) {
      const [a, d] = pts[i], [b, e] = pts[i + 1], key = Array.isArray(keys) ? keys[i] : keys;
      // the way this strip faces: across the line, turned half as far to one side as it lies, for cloth is soft
      const wide = Math.max(0.05, cols[i + 1][2] - cols[i][2]), t = ((i % 2 ? 1 : -1) * FOLD[1] * w.deep) / wide, n = [0, 1, 2].map((k) => c.Y[k] + c.X[k] * t);
      E.tint = tone(key, w);
      if (side !== -1) E.quad(d, e, b, a, n, key);
      if (side !== 1) E.quad(e, d, a, b, n.map((q) => -q), key);
    }
    return pts;
  }

  /** A patch of `key` sewn on strip `i` of what `strips` made, on the side of v+: it lies on the cloth and moves with it. */
  function patch(E, c, pts, i, r, w, key) {
    const corners = [pts[i][0], pts[i + 1][0], pts[i][1], pts[i + 1][1]], x = 0.1 + r() * 0.2, y = 0.3 + r() * 0.35, h = 0.14 + r() * 0.12;
    const at = (s, t) => {
      const mix = (f) => (f(corners[0]) * (1 - s) + f(corners[1]) * s) * (1 - t) + (f(corners[2]) * (1 - s) + f(corners[3]) * s) * t;
      const p = [0, 1, 2].map((k) => c.Y[k] * 0.012 + mix((q) => q[k]));
      p[4] = w.kind + mix((q) => (q[4] ? q[4] - w.kind : 0));
      return p;
    };
    E.tint = tone(key, w);
    E.quad(at(x, y + h), at(x + 0.6, y + h), at(x + 0.6, y), at(x, y), c.Y, key);
  }

  /** The dye of a thing to wear, out of the household's own. */
  const dyeOf = (h, r) => pick(r, h.dyes);
  /** How a piece of this household is: a cloth of weight `kind`, pushed together to `q` of its width. */
  const cloth = (h, r, kind, q) => ({ kind: h.wet ? HEAVY : kind, wet: h.wet, faded: r() < h.fade ? (r() < 0.5 ? 2 : 1) : 0, deep: q < 0.85 ? 1.7 : 1 });

  /**
   * A tunic round u, at `q` of its width. `s`: { b, hem: half its width at the shoulders and at the hem, arm: how far its sleeves reach from the
   * middle (0: it has none), cuff: their depth, long }. `on`: a pole goes through its sleeves; else it is pegged to a line by its shoulders, now
   * and then by its hem, with the sleeves hanging down, or by one shoulder only.
   */
  function tunic(E, c, u, v, top, s, q, on, h, r) {
    const key = dyeOf(h, r), w = cloth(h, r, WOOL, q), striped = s.long > 0.8 && r() < h.stripes, stripe = pick(r, STRIPES);
    const b = s.b * q, hem = s.hem * (0.94 + r() * 0.12) * q, how = on || !s.arm ? 0.5 : r(), upside = how < 0.14, slip = how > 0.9 ? (how > 0.95 ? -1 : 1) : 0;
    const ks = striped ? [-1, -0.56, -0.4, 0, 0.4, 0.56, 1] : [-1, -0.45, 0, 0.45, 1];
    const cols = ks.map((k) => {
      const x = u + k * (upside ? hem : b), drop = Math.max(0, k * slip) * 0.24;
      return [x, top(x) - (k === 0 && !upside ? 0.1 * Math.min(1, s.long) : 0) - drop, u + k * (upside ? b : hem) - slip * 0.08, top(u) - s.long - k * slip * 0.1 + (r() - 0.5) * 0.07];
    });
    const pts = strips(E, c, v, top, cols, striped ? [key, stripe, key, key, stripe, key] : key, w);
    if (s.arm) for (const k of [-1, 1]) {
      let p;
      if (upside) {
        const y = top(u) - s.long + 0.03, l = (s.arm - s.b) * 1.1; // the sleeves have dropped down past the shoulders
        p = [[u + k * b, y + s.cuff * 0.5], [u + k * b * 0.5, y], [u + k * b * 0.62, y - l], [u + k * b * 1.08, y - l + 0.03]];
      } else {
        const x0 = u + k * b, x1 = x0 + k * (s.arm - s.b) * (0.4 + 0.6 * q), low = k === slip ? 0.24 : 0, drop = low + (on ? 0 : (s.arm - s.b) * 0.5);
        p = [[x0, top(x0) - low], [x1, top(x1) - drop], [x1 - k * 0.02, top(x1) - drop - s.cuff], [x0, top(x0) - low - s.cuff * 1.12]];
      }
      p = p.map(([x, y], i) => { const g = c.P(x, v - FOLD[0], y); if (i > 1 || top(x) - y > 0.2) g[4] = free(top(x) - y, w.kind); return g; });
      E.tint = tone(key, w);
      E.quad(p[0], p[1], p[2], p[3], c.Y, key);
      E.quad(p[1], p[0], p[3], p[2], c.nY, key);
    }
    if (r() < h.patched) patch(E, c, pts, striped ? 2 + Math.floor(r() * 2) : Math.floor(r() * 4), r, w, pick(r, PLAIN));
  }
  /** The tunics of a man, a woman, a child and a baby, in metres. A woman's reaches to the ankles, and may have no sleeves or wide ones. */
  const SIZES = {
    man: (r) => ({ b: 0.27, hem: 0.35, arm: 0.5 + r() * 0.04, cuff: 0.25 + r() * 0.05, long: 0.92 + r() * 0.18 }),
    woman: (r) => { const k = r(), bare = k < 0.35; return { b: bare ? 0.36 : 0.28, hem: 0.39, arm: bare ? 0 : 0.54, cuff: k > 0.7 ? 0.38 : 0.26, long: 1.18 + r() * 0.18 }; },
    child: (r) => { const s = 0.52 + r() * 0.28; return { b: 0.28 * s, hem: 0.38 * s, arm: 0.54 * s, cuff: 0.28 * s, long: s }; },
    baby: (r) => { const s = 0.36 + r() * 0.1; return { b: 0.3 * s, hem: 0.42 * s, arm: 0.6 * s, cuff: 0.32 * s, long: s }; },
  };

  /** A cloth `wide` and about `long` down, pegged to the line: it sags between its pegs, and one side hangs lower. */
  function sheet(E, c, u, v, top, wide, long, key, r, w) {
    const n = Math.max(2, Math.min(4, Math.round(wide / 0.2))), lean = (r() - 0.5) * 0.16, cols = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = u + (k - 0.5) * wide;
      cols.push([x, top(x) - (i % 2 ? 0.03 : 0), u + (k - 0.5) * wide * 0.9, top(u) - long + lean * (k - 0.5) * 2 + (r() - 0.5) * 0.08]);
    }
    const edge = n > 2 && r() < 0.6 ? pick(r, BORDERS) : key; // a woven border down its sides
    strips(E, c, v, top, cols, cols.slice(1).map((_, i) => (i === 0 || i === n - 1 ? edge : key)), w);
  }

  /**
   * Something big thrown over the line, so that it hangs down on both sides: `front` m before it and `back` m behind, in strips of `keys`.
   * `round`: by what share of that its corners are shorter than its middle, for the half round of a toga.
   */
  function over(E, c, u, v, top, wide, front, back, keys, r, w, round) {
    const n = keys.length;
    for (const [s, long] of [[1, front], [-1, back]]) {
      const lean = (r() - 0.5) * 0.09, cols = [];
      for (let i = 0; i <= n; i++) {
        const k = (i / n) * 2 - 1, x = u + (k * wide) / 2;
        cols.push([x, top(x) + 0.012, u + k * wide * 0.47, top(u) - long * (1 - (round || 0) * k * k) + lean * k + (r() - 0.5) * 0.05]);
      }
      strips(E, c, v + s * 0.045, top, cols, keys, w, long === Math.max(front, back) ? 0 : s); // the longer side shows its inside below the other
    }
  }

  /** A cloak, half a round of wool hung by its straight side; from some of them one corner has slipped. */
  function cloak(E, c, u, v, top, wide, q, h, r) {
    const n = 5, long = 0.68 * (wide / q) + 0.12, cols = [], key = r() < 0.3 ? pick(r, DARK) : dyeOf(h, r), slip = r() < 0.25 ? (r() < 0.5 ? -0.22 : 0.22) : 0;
    for (let i = 0; i <= n; i++) {
      const k = (i / n) * 2 - 1, x = u + (k * wide) / 2, drop = Math.max(0, k * slip);
      cols.push([x, top(x) - (i % 2 ? 0.04 : 0) - drop, u + k * wide * 0.47, top(u) - 0.2 - (long - 0.2) * Math.sqrt(Math.max(0, 1 - k * k)) - drop + (r() - 0.5) * 0.05]);
    }
    const w = cloth(h, r, HEAVY, q), pts = strips(E, c, v, top, cols, key, w);
    if (r() < h.patched) patch(E, c, pts, 1 + Math.floor(r() * 3), r, w, pick(r, DARK));
  }

  /** A travelling cloak: a bell of heavy wool hung up by the neck, its hood fallen forward. */
  function hooded(E, c, u, v, top, wide, q, h, r) {
    const key = pick(r, DARK), w = cloth(h, r, HEAVY, q), long = 0.95 + r() * 0.2, b = 0.16 * q;
    strips(E, c, v, top, [-1, -0.5, 0, 0.5, 1].map((k) => [u + k * b, top(u + k * b), u + k * wide * 0.48, top(u) - long + k * k * 0.16 + (r() - 0.5) * 0.05]), key, w);
    const hood = [[-0.15, 0.01, 0.05], [0.15, 0.01, 0.05], [0.02, -0.36, 0.11]].map(([x, y, out]) => c.P(u + x * q, v + out, top(u) + y));
    hood[2][4] = free(0.12, w.kind);
    E.tri(hood[0], hood[1], hood[2], c.Y, key);
  }

  /** A three-cornered shawl or kerchief, its point down. */
  function shawl(E, c, u, v, top, wide, q, h, r) {
    const long = 0.5 * (wide / q), a = u - wide / 2, b = u + wide / 2, key = dyeOf(h, r), x = u + (r() - 0.5) * 0.12;
    strips(E, c, v, top, [[a, top(a), a + 0.02, top(a) - 0.1], [u, top(u) - 0.03, x, top(u) - long], [b, top(b), b - 0.02, top(b) - 0.12]], key, cloth(h, r, LIGHT, q));
  }

  /** `n` narrow cloths side by side over `wide`, each `b` m to either side of its middle and long(): swaddling bands, foot wraps, loincloths. */
  function strings(E, c, u, v, top, wide, n, b, long, key, r, w) {
    for (let i = 0; i < n; i++) {
      const x = u + ((i + 0.5) / n - 0.5) * wide, y = top(x) - long(), d = (r() - 0.5) * b;
      strips(E, c, v + (i % 2 ? 0.02 : -0.02), top, [[x - b, top(x - b), x - b * 0.95 + d, y], [x + b, top(x + b), x + b * 0.95 + d, y - (r() - 0.5) * 0.07]], key, w);
    }
  }

  // ------------------------------------------------------------------ the household
  /** The strips of a rug or a blanket: striped, with a border, or plain. */
  function woven(h, r, n) {
    const main = r() < 0.6 ? pick(r, PLAIN) : dyeOf(h, r), band = pick(r, BORDERS), kind = r();
    return Array.from({ length: n }, (_, i) => (kind < 0.35 ? (i % 2 ? band : main) : kind < 0.75 && (i === 0 || i === n - 1) ? band : main));
  }

  /** A tunic of one of the `SIZES` among the `THINGS`. */
  const worn = (size, wide, low) => ({ wide: () => wide, low, wear: true, put: (E, c, u, v, top, w, q, h, r, on) => tunic(E, c, u, v, top, SIZES[size](r), q, on, h, r) });
  /** What may hang on a line: how `wide` it is, how far down it reaches at most (`low`), whether it is worn, and what draws it, at `w` wide, which is `q` of its width. */
  const THINGS = {
    man: worn('man', 1.08, 1.15),
    woman: worn('woman', 1.08, 1.4),
    child: worn('child', 0.76, 0.85),
    baby: worn('baby', 0.54, 0.52),
    cloak: { wide: () => 1.25, low: 1.2, put: cloak },
    hooded: { wide: () => 0.95, low: 1.2, put: hooded },
    shawl: { wide: (r) => 0.75 + r() * 0.35, low: 0.6, put: shawl },
    bands: { wide: (r) => 0.4 + r() * 0.35, low: 1.1, put: (E, c, u, v, top, w, q, h, r) => strings(E, c, u, v, top, w, Math.max(3, Math.round(w / 0.13)), 0.04, () => 0.4 + r() * 0.65, pick(r, LINEN), r, cloth(h, r, LIGHT, 1)) },
    small: { wide: (r) => 0.4 + r() * 0.4, low: 0.5, put(E, c, u, v, top, w, q, h, r) { const l = 0.22 + r() * 0.16; strings(E, c, u, v, top, w, Math.max(2, Math.round(w / 0.2)), 0.055 + r() * 0.025, () => l + r() * 0.05, r() < 0.6 ? pick(r, LINEN) : dyeOf(h, r), r, cloth(h, r, LIGHT, 1)); } },
    towel: { wide: (r) => 0.32 + r() * 0.14, low: 0.75, put: (E, c, u, v, top, w, q, h, r) => sheet(E, c, u, v, top, w, 0.4 + r() * 0.3, r() < 0.65 ? pick(r, LINEN) : dyeOf(h, r), r, cloth(h, r, LIGHT, q)) },
    sheet: { wide: (r) => 0.8 + r() * 0.5, low: 1.35, put: (E, c, u, v, top, w, q, h, r) => sheet(E, c, u, v, top, w, 0.85 + r() * 0.45, pick(r, LINEN), r, cloth(h, r, LIGHT, q)) },
    blanket: { wide: (r) => 0.85 + r() * 0.35, low: 1.15, put: (E, c, u, v, top, w, q, h, r) => over(E, c, u, v, top, w, 0.5 + r() * 0.55, 0.45 + r() * 0.6, woven(h, r, 5), r, cloth(h, r, HEAVY, q)) },
    folded: { // a tunic thrown over the line by its middle
      wide: () => 0.72, low: 0.7, wear: true,
      put(E, c, u, v, top, w, q, h, r) {
        const key = dyeOf(h, r), stripe = pick(r, STRIPES), a = 0.42 + r() * 0.2;
        over(E, c, u, v, top, w, a, 1.02 - a, r() < h.stripes ? [key, stripe, key, stripe, key] : [key, key, key], r, cloth(h, r, WOOL, q));
      },
    },
    toga: { wide: () => 1.35, low: 1.3, put: (E, c, u, v, top, w, q, h, r) => over(E, c, u, v, top, w, 0.7 + r() * 0.15, 1.1 + r() * 0.12, Array(4).fill('woolWhite'), r, cloth(h, r, HEAVY, q), 0.55) },
  };
  /** The kinds of wash: how often each is out at a shabby, an ordinary and a well kept house, and how much there is of what. */
  const DAYS = [
    [[0.55, 0.52, 0.3], { man: 3, woman: 2.6, child: 3, cloak: 0.8, shawl: 1.4, towel: 1, small: 0.8, folded: 1.4, hooded: 0.4 }],
    [[0.13, 0.15, 0.2], { sheet: 3, blanket: 3, towel: 1.6, child: 1, small: 0.8 }],
    [[0.16, 0.13, 0.08], { baby: 3, bands: 3, small: 1.5, towel: 1, woman: 0.8, child: 1 }],
    [[0.16, 0.1, 0.1], { cloak: 2, hooded: 1.6, man: 1.6, blanket: 1.2, folded: 1, towel: 1, small: 0.6, child: 0.8 }],
    [[0, 0.1, 0.32], { toga: 1.6, woman: 2, man: 2, sheet: 1, shawl: 1.2, towel: 1.2, child: 0.8 }],
  ];
  const TIERS = { shabby: 0, ordinary: 1, 'well kept': 2 };

  /** Whose washing this is: { day: [thing, how much of it], dyes, wet, and the chances that a piece is faded, patched or striped }. */
  function home(r, tier) {
    const t = tier in TIERS ? TIERS[tier] : 1;
    let roll = r(), what = DAYS[0][1];
    for (const [share, things] of DAYS) if ((roll -= share[t]) < 0) { what = things; break; }
    const day = Object.keys(what).map((k) => [k, what[k] * (r() < 0.25 ? 0.1 : 1)]); // not every house has everything
    const dyes = [pick(r, PLAIN), pick(r, PLAIN), pick(r, DYED), pick(r, DYED), r() < [0.04, 0.1, 0.35][t] ? pick(r, DEAR) : pick(r, DYED)];
    return { day, dyes, wet: r() < 0.13, fade: [0.45, 0.2, 0.05][t], patched: [0.4, 0.14, 0][t], stripes: [0.22, 0.4, 0.6][t] };
  }

  /**
   * What hangs on `long` metres of line, and where: [{ put, u: its middle, wide, q: how much of its width that is }]. `room`: how far down it may
   * reach; `low`: where along the line (0 to 1) things slide to.
   */
  function plan(h, long, room, low, r) {
    const how = r(), most = long * (how < 0.76 ? 1 : how < 0.93 ? 0.55 + r() * 0.25 : 0.25 + r() * 0.25), list = [];
    let used = 0, last = null;
    while (list.length < 10) {
      const left = (list.length ? most : Math.max(most, Math.min(long, 1.1))) - used;
      let can = h.day.filter(([k]) => THINGS[k].low <= room && k !== last).map(([k, n]) => [k, n, THINGS[k].wide(r)]).filter((q) => q[2] <= left);
      if (!list.length && r() < 0.8 && can.some((q) => THINGS[q[0]].wear)) can = can.filter((q) => THINGS[q[0]].wear); // first something to wear, so that it is seen at once what hangs here
      let roll = r() * can.reduce((n, q) => n + q[1], 0);
      const got = can.find((q) => (roll -= q[1]) <= 0);
      if (!got) {
        // a towel fits where nothing else does, whatever the day
        if (!list.length || left < 0.34 || last === 'fill' || room < THINGS.towel.low) break;
        list.push({ put: THINGS.towel.put, wide: 0.32, q: 1, u: 0 });
        used += 0.37;
        last = 'fill';
        continue;
      }
      const q = r() < 0.2 ? 0.55 + r() * 0.25 : 1, wide = got[2] * q; // now and then something is pushed together
      list.push({ put: THINGS[got[0]].put, wide, q, u: 0 });
      used += wide + 0.05;
      last = got[0] === 'child' || got[0] === 'towel' ? null : got[0];
    }
    // spread out, each gap as it comes; or slid together
    const slid = r() < 0.4, gaps = list.map(() => (slid ? 0.02 + r() * 0.05 : 0.15 + r())), sum = (l) => l.reduce((a, b) => a + b, 0);
    const spare = Math.max(0, long - sum(list.map((p) => p.wide))), inner = sum(gaps.slice(1)), k = slid ? Math.min(1, spare / Math.max(0.01, inner)) : spare / (sum(gaps) + 0.15 + r());
    let u = slid ? (spare - inner * k) * low : (gaps[0] || 0) * k;
    list.forEach((p, i) => { if (i) u += gaps[i] * k; p.u = u + p.wide / 2; u += p.wide; });
    return list;
  }
  function hang(E, c, list, from, v, top, h, r, on) {
    const tint = E.tint;
    for (const p of list) p.put(E, c, from + p.u, v, top, p.wide, p.q, h, r, on);
    E.tint = tint;
  }

  // ------------------------------------------------------------------ sills, poles and lines
  /** A pole or a rope of four sides from (u0, y0) to (u1, y1), `t` thick; `end`: closed at u1. */
  function rod(E, c, u0, y0, u1, y1, v, t, key, end) {
    const P = c.P, h = t / 2;
    E.quad(P(u0, v + h, y0 - h), P(u1, v + h, y1 - h), P(u1, v + h, y1 + h), P(u0, v + h, y0 + h), c.Y, key);
    E.quad(P(u0, v - h, y0 - h), P(u1, v - h, y1 - h), P(u1, v - h, y1 + h), P(u0, v - h, y0 + h), c.nY, key);
    E.quad(P(u0, v - h, y0 + h), P(u1, v - h, y1 + h), P(u1, v + h, y1 + h), P(u0, v + h, y0 + h), [0, 1, 0], key);
    E.quad(P(u0, v - h, y0 - h), P(u1, v - h, y1 - h), P(u1, v + h, y1 - h), P(u0, v + h, y0 - h), [0, -1, 0], key);
    if (end) E.quad(P(u1, v - h, y1 - h), P(u1, v + h, y1 - h), P(u1, v + h, y1 + h), P(u1, v - h, y1 + h), c.X, key);
  }

  /** A rug put out over the sill of face F at (x, y), woven in bands across. 16 triangles. */
  function rug(E, F, x, y, h, r) {
    const c = Rome.shoplife.faceCtx(F), b = 0.32 + r() * 0.12, long = 0.5 + r() * 0.45, keys = woven(h, r, 5), w = cloth(h, r, HEAVY, 1), lean = (r() - 0.5) * 0.1, tint = E.tint;
    const at = (s, v, k) => { const p = c.P(x + s * b, v, y + 0.03 - long * k + s * lean * k); if (k) p[4] = free(long * k * 0.5, HEAVY); return p; };
    const put = (p, n, key) => { E.tint = tone(key, w); E.quad(p[0], p[1], p[2], p[3], n, key); };
    put([at(-1, 0.17, 0), at(1, 0.17, 0), at(1, -0.14, 0), at(-1, -0.14, 0)], [0, 1, 0], keys[0]);
    keys.forEach((key, i) => { const a = i / 5, d = (i + 1) / 5; put([at(-1, 0.17 + 0.03 * d, d), at(1, 0.17 + 0.03 * d, d), at(1, 0.17 + 0.03 * a, a), at(-1, 0.17 + 0.03 * a, a)], c.Y, key); });
    for (const s of [-1, 1]) put([at(s, 0.14, 1), at(s, 0.2, 1), at(s, 0.17, 0), at(s, 0.11, 0)], s > 0 ? c.X : c.nX, keys[0]); // its edges, so that it is not a sheet of paper from the side
    E.tint = tint;
  }

  /** A pole that stands out up to 2.3 m from a sill of face F at (x, y), with washing; at an open window sometimes a rug over the sill. `how`: { tier, open }. */
  function pole(E, F, x, y, r, how) {
    const o = how || {}, h = home(r, o.tier), solid = E.solid;
    E.solid = false;
    if (o.open && r() < 0.08) rug(E, F, x, y, h, r);
    else {
      // some stand out straight and some to one side, some steep and some nearly level
      const turn = (r() - 0.5) * 0.6, cs = Math.cos(turn), sn = Math.sin(turn), p = F.P(x, y, 0);
      const c = Rome.shoplife.frameCtx([p[0], p[2]], [F.o[0] * cs + F.e[0] * sn, F.o[1] * cs + F.e[1] * sn], [F.e[0] * cs - F.o[0] * sn, F.e[1] * cs - F.o[1] * sn]);
      const long = 1.8 + r() * 0.5, rise = 0.03 + r() * 0.2, top = (u) => y + 0.05 + (u + 0.05) * rise, from = 0.36 + r() * 0.1;
      rod(E, c, -0.05, top(-0.05), long, top(long), 0, 0.045, 'timber', true);
      hang(E, c, plan(h, long - 0.04 - from, y - F.floorY - 2.2, 0.05, r), from, 0, top, h, r, true);
    }
    E.solid = solid;
  }

  /**
   * A rope from u0 to u1 at height y in frame `c`, at `v` across, that sags with its washing. `how`: { tier, room: how far down the washing may
   * reach, rise: how much higher its end at u1 is }.
   */
  function line(E, c, u0, u1, v, y, r, how) {
    const o = how || {}, h = home(r, o.tier), L = u1 - u0, from = 0.12 + r() * 0.15, n = L > 2 ? 4 : 2, solid = E.solid;
    // it is lowest where the weight is, and a slack one or one with wet things on it hangs further down
    const low = 0.36 + r() * 0.28, sag = Math.min(0.42, L * (0.025 + r() * 0.045) * (h.wet ? 1.5 : 1)), rise = o.rise || 0, bend = Math.log(0.5) / Math.log(low);
    const at = (i) => y + (rise * i) / n - sag * (1 - (1 - 2 * Math.pow(i / n, bend)) ** 2);
    const top = (u) => { const k = Math.max(0, Math.min(n - 1e-6, ((u - u0) / L) * n)), i = Math.floor(k); return at(i) + (at(i + 1) - at(i)) * (k - i); };
    E.solid = false;
    for (let i = 0; i < n; i++) rod(E, c, u0 + (L * i) / n, at(i), u0 + (L * (i + 1)) / n, at(i + 1), v, 0.02, 'hemp');
    hang(E, c, plan(h, L - from - 0.1, (o.room || 1.6) - sag, low, r), u0 + from, v, top, h, r, false);
    E.solid = solid;
  }

  Rome.washing = { pole, line };
})(window.Rome);
