/**
 * Fencing: the course and the shapes of the fences drawn in the builder (records of `fences`; the kinds are in
 * plan/fencekinds.js). A fence is a line of points on the plan. `layout` divides each stretch of it into pieces of the same length,
 * so that it fits from corner to corner and a post is shared by what meets there, and leaves the openings free:
 *
 *   stations   [{ x, z, end }]: the places of the posts, or of the joints of a wall. `end`: the fence begins or ends there
 *   spans      [{ a, b, way }]: what is between two of them (places in `stations`); `way` is the opening, if it is one
 *   stretches  [{ key, from, to }]: the stations from one point of the line to the next; the same `key` means the same division
 *
 * `shape` adds the heights: a fence follows the ground, or what stands there (steps, a paved court), by the `lifts` of its record: how
 * far each station is above the bare ground. `pieces` are the things to draw, each with its place, so that a long fence can be shared
 * out over several meshes (render/fences.js). Pieces are sheared along a slope, not turned: what is upright stays so.
 */
(function (Rome) {
  'use strict';

  const TIGHT = 0.15; // m: what is left of a stretch beside an opening and is shorter gets no piece of its own
  const DEEP = 0.4; // m that posts and walls reach into the ground
  const THICK = 0.12; // m: how thick a thin fence is for whoever walks into it
  const MITRE = 2; // how many times as wide as the wall its corner can get
  const GRADE = [0.27, 0.27, 0.27]; // the evidence colours are not shown on it

  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

  // ---------------------------------------------------------------- the course

  /** The openings of `rec` by stretch: [[{ from, to, way }]], m along it, in order and clear of one another. */
  function openings(rec, pts, closed) {
    const n = closed ? pts.length : pts.length - 1, out = Array.from({ length: n }, () => []);
    (rec.openings || []).forEach((way, no) => {
      let best = null;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], l = dist(a, b);
        if (l < 0.3) continue;
        const t = Math.max(0, Math.min(l, ((way.at[0] - a[0]) * (b[0] - a[0]) + (way.at[1] - a[1]) * (b[1] - a[1])) / l));
        const d = Math.hypot(a[0] + ((b[0] - a[0]) * t) / l - way.at[0], a[1] + ((b[1] - a[1]) * t) / l - way.at[1]);
        if (!best || d < best.d - 1e-6) best = { i, t, l, d };
      }
      if (!best) return;
      const w = Math.min(way.width || 1.6, best.l), from = Math.max(0, Math.min(best.l - w, best.t - w / 2));
      out[best.i].push({ from, to: from + w, way, no });
    });
    for (const list of out) {
      list.sort((a, b) => a.from - b.from);
      for (let i = 1; i < list.length; i++) list[i].from = Math.max(list[i].from, list[i - 1].to);
    }
    return out.map((list) => list.filter((o) => o.to - o.from > 0.4));
  }

  function layout(rec) {
    const kind = Rome.fenceKinds.get(rec.kind) || Rome.fenceKinds.get('timber');
    const pts = rec.points.filter((p, i) => !i || dist(p, rec.points[i - 1]) > 0.02), closed = !!rec.closed && pts.length > 2;
    const stations = [], spans = [], stretches = [], ways = openings(rec, pts, closed), n = closed ? pts.length : pts.length - 1;
    const add = (p) => stations.push({ x: p[0], z: p[1], end: false }) - 1;
    let last = pts.length ? add(pts[0]) : -1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], l = dist(a, b), from = last, home = closed && i === n - 1;
      let at = 0;
      /** On to `to` m along the stretch: over an opening, or in pieces. */
      const go = (to, way, no) => {
        const count = way ? 1 : Math.max(1, Math.round((to - at) / kind.bay));
        for (let k = 1; k <= count; k++) {
          const s = at + ((to - at) * k) / count, done = l - s < 1e-6;
          const next = done && home ? 0 : add(done ? b : [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l]);
          spans.push({ a: last, b: next, way: way || null, no: way ? no : -1 });
          last = next;
        }
        at = to;
      };
      for (const o of ways[i]) {
        if (o.from - at > TIGHT) go(o.from);
        go(l - o.to > TIGHT ? o.to : l, o.way, o.no);
      }
      if (l - at > 1e-6) go(l);
      stretches.push({ key: [rec.kind, a, b, ways[i].map((o) => [o.from.toFixed(2), o.to.toFixed(2)])].join('|'), from, to: last, home });
    }
    if (!closed && stations.length) stations[0].end = stations[stations.length - 1].end = true;
    return { kind, closed, stations, spans, stretches };
  }

  /** `lifts` for `n` stations: as they are, or taken from the same share of the way if the fence is divided otherwise by now. */
  function liftsFor(rec, n) {
    const l = rec.lifts;
    if (!Array.isArray(l) || !l.length) return null;
    return l.length === n ? l : Array.from({ length: n }, (_, i) => l[Math.round((i / Math.max(1, n - 1)) * (l.length - 1))]);
  }

  /** The layout of `rec` with its heights: `h`, how high the fence is, and for each station `y`, its foot, and the way along it there, `dx`, `dz`. */
  function shape(rec, terrain) {
    const s = layout(rec), lifts = liftsFor(rec, s.stations.length);
    s.h = rec.height || s.kind.height;
    s.stations.forEach((p, i) => { p.y = terrain.heightAt(p.x, p.z) + ((lifts && lifts[i]) || 0); p.dx = p.dz = 0; p.ways = []; });
    for (const q of s.spans) {
      const a = s.stations[q.a], b = s.stations[q.b], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      q.l = l; q.dx = (b.x - a.x) / l; q.dz = (b.z - a.z) / l;
      for (const p of [a, b]) p.ways.push(q);
    }
    for (const p of s.stations) {
      for (const q of p.ways) { p.dx += q.dx; p.dz += q.dz; }
      const l = Math.hypot(p.dx, p.dz), q = p.ways[0];
      if (l > 0.05) { p.dx /= l; p.dz /= l; } else { p.dx = q ? q.dx : 1; p.dz = q ? q.dz : 0; }
      // how much further out the corner of a wall is than its side
      p.wide = Math.min(MITRE, 1 / Math.max(0.1, q ? Math.abs(p.dx * q.dx + p.dz * q.dz) : 1));
      p.jamb = p.ways.some((w) => w.way);
    }
    return s;
  }

  // ---------------------------------------------------------------- the shapes

  /** A Shaper (world/propkit.js) that draws along the fence: x along it, y up from its foot, z across. The foot may rise from one end to the other. */
  let Pen = null;
  const penClass = () => Pen || (Pen = class extends Rome.propkit.Shaper {
    /** From (x, z) at height `y` along (dx, dz), rising by `rise` for each metre. */
    from(x, z, y, dx, dz, rise) { this.f = [x, z, y, dx, dz, rise || 0]; return this; }

    face(pts, from, key) {
      const [x, z, y, dx, dz, rise] = this.f, at = (p) => {
        const q = [x + dx * p[0] - dz * p[2], y + p[1] + rise * p[0], z + dz * p[0] + dx * p[2]];
        if (p[1] < 0.04) q.push(0.62); // darker where it meets the ground
        return q;
      };
      const w = pts.map(at), f = at(from), [a, b, c] = w, u = b.map((v, i) => v - a[i]), v = c.map((t, i) => t - a[i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const side = n[0] * (a[0] - f[0]) + n[1] * (a[1] - f[1]) + n[2] * (a[2] - f[2]) < 0 ? -1 : 1;
      for (let i = 1; i < w.length - 1; i++) this.mb.tri(a, w[i], w[i + 1], n[0] * side, n[1] * side, n[2] * side, surf(key), GRADE);
    }

    /** Something slack from (0, y) to (l, y), `sag` lower in the middle, in `n` parts. */
    slack(l, y, sag, n, t, key) {
      const at = (i) => { const u = i / n; return [l * u, y - sag * 4 * u * (1 - u), 0]; };
      for (let i = 0; i < n; i++) this.bar(at(i), at(i + 1), Array.isArray(t) && i % 2 ? [t[1], t[0]] : t, key);
    }
  });

  const surfaces = {};
  function surf(key) {
    if (surfaces[key]) return surfaces[key];
    const c = new THREE.Color(Rome.palette[key]), s = surfaces[key] = [c.r, c.g, c.b];
    s.tex = Rome.textures.of(key);
    s.key = key;
    return s;
  }

  /** `n` upright bars over `l` m, evenly spread between two posts. */
  const spread = (l, gap, fn) => { const n = Math.max(1, Math.round(l / gap)); for (let i = 1; i < n; i++) fn((l * i) / n, i); };

  /**
   * How each kind is drawn, `h` high. Either in pieces: `post(s, h)` at a station and `bay(s, l, h)` between two of them, `l` m apart; or as a
   * wall, `wall(h)`: layers [half its thickness, from, to, surface] that run through round the corners, with a `pier` beside an opening.
   */
  const DRAW = {
    marble: {
      post(s, h) { s.box(0, -DEEP, 0, 0.18, h + DEEP, 0.18, 'marble'); s.turn(0, h, 0, [[0.05, 0], [0.12, 0.12], [0, 0.24]], 8, 'marble'); },
      bay(s, l, h) {
        const m = l / 2, w = l - 0.16, k = h - 0.33, y = 0.14 + k / 2, a = 0.09, b = l - 0.09;
        s.box(m, -0.15, 0, w, 0.29, 0.1, 'marble');
        s.box(m, h - 0.19, 0, w, 0.1, 0.1, 'marble');
        s.bar([a, 0.14, 0], [b, 0.14 + k, 0], [0.05, 0.06], 'marble');
        s.bar([a, 0.14 + k, 0], [b, 0.14, 0], [0.046, 0.056], 'marble');
        s.bar([a, y, 0], [b, y, 0], [0.042, 0.05], 'marble');
      },
    },
    slabs: {
      post(s, h) { s.box(0, -DEEP, 0, 0.22, h + DEEP + 0.08, 0.22, 'marble'); s.box(0, h + 0.08, 0, 0.27, 0.06, 0.27, 'marble'); },
      bay(s, l, h) {
        const m = l / 2, w = l - 0.2, y = h * 0.46, a = Math.min(w * 0.42, 0.62), b = h * 0.33;
        s.box(m, -0.2, 0, w, h + 0.12, 0.08, 'marble');
        s.box(m, h - 0.08, 0, w, 0.09, 0.15, 'marble');
        s.box(m, -0.15, 0, w, 0.24, 0.12, 'marble');
        for (const [p, q] of [[[m - a, y, 0], [m, y + b, 0]], [[m, y + b, 0], [m + a, y, 0]], [[m + a, y, 0], [m, y - b, 0]], [[m, y - b, 0], [m - a, y, 0]]]) s.bar(p, q, [0.115, 0.045], 'marble');
      },
    },
    bronze: {
      post(s, h) {
        s.box(0, -DEEP, 0, 0.09, h + DEEP - 0.02, 0.09, 'bronze_dark');
        s.turn(0, h - 0.02, 0, [[0.05, 0], [0.035, 0.03], [0.065, 0.09], [0.06, 0.15], [0, 0.2]], 7, 'bronze');
      },
      bay(s, l, h) {
        for (const y of [0.1, h - 0.12]) s.box(l / 2, y, 0, l - 0.08, 0.05, 0.045, 'bronze');
        spread(l, 0.15, (x) => s.box(x, 0.15, 0, 0.022, h - 0.27, 0.022, 'bronze'));
      },
    },
    iron: {
      post(s, h) { s.box(0, -DEEP, 0, 0.07, h + DEEP, 0.07, 'cartIron'); s.turn(0, h, 0, [[0.05, 0], [0.055, 0.04], [0, 0.16]], 4, 'cartIron'); },
      bay(s, l, h) {
        for (const y of [0.14, h * 0.82]) s.box(l / 2, y, 0, l - 0.06, 0.05, 0.03, 'cartIron');
        spread(l, 0.15, (x) => { s.box(x, 0.06, 0, 0.026, h - 0.1, 0.026, 'cartIron'); s.turn(x, h - 0.04, 0, [[0.03, 0], [0, 0.13]], 4, 'cartIron'); });
      },
    },
    timber: {
      post(s, h) { s.turn(0, -DEEP, 0, [[0.085, 0], [0.075, h + DEEP - 0.03], [0.05, h + DEEP + 0.02]], 7, 'timber'); },
      bay(s, l, h) { [0.27, 0.58, 0.88].forEach((k, i) => s.bar([-0.1, h * k + (i % 2 ? 0.03 : 0), 0], [l + 0.1, h * k - (i % 2 ? 0.02 : 0), 0], [0.045 - i * 0.002, 0.095], i === 1 ? 'timber' : 'wood_weathered')); },
    },
    stakes: {
      stake(s, x, h, i) { const up = h - 0.05 + 0.09 * Math.sin(i * 2.4); s.turn(x, -DEEP, 0, [[0.058, 0], [0.055, up + DEEP - 0.12], [0, up + DEEP]], 5, i % 3 ? 'wood_weathered' : 'timber'); },
      post(s, h, i) { DRAW.stakes.stake(s, 0, h + 0.05, i); },
      bay(s, l, h, i) {
        spread(l, 0.15, (x, k) => DRAW.stakes.stake(s, x, h, k + i * 5));
        for (const y of [0.28, 0.72]) s.box(l / 2, h * y, 0.07, l, 0.08, 0.04, 'timber');
      },
    },
    wattle: {
      post(s, h) { s.box(0, -DEEP, 0, 0.06, h + DEEP + 0.12, 0.06, 'timber'); },
      bay(s, l, h) {
        const n = Math.max(3, Math.round(h / 0.13));
        spread(l, 0.36, (x, i) => s.box(x, -DEEP, 0, 0.045, h + DEEP + 0.06 + 0.04 * Math.sin(i * 2), 0.045, 'timber'));
        for (let k = 0; k < n; k++) s.box(l / 2, (k ? 0.02 : -0.1) + (k * (h - 0.04)) / n, k % 2 ? 0.035 : -0.035, l, (k ? 0 : 0.12) + ((h - 0.04) / n) * 0.9, 0.035, ['wood_weathered', 'hemp', 'timber', 'hemp'][k % 4]);
      },
    },
    cane: {
      post(s, h) { s.box(0, -DEEP, 0, 0.06, h + DEEP + 0.08, 0.06, 'timber'); },
      bay(s, l, h) {
        const n = Math.max(2, Math.round(l / 0.3)), w = l / n, y0 = 0.08, k = h - 0.13;
        for (const y of [0.06, h - 0.05]) s.box(l / 2, y, 0, l, 0.04, 0.045, 'wood_weathered');
        // every cane leans over one and a half gaps; those at the ends stop at the post
        for (let i = -1; i <= n; i++) for (const e of [-1, 1]) {
          const x0 = e > 0 ? i * w : (n - i) * w, x1 = x0 + e * w * 1.5, a = Math.max(0, Math.min(l, x0)), b = Math.max(0, Math.min(l, x1));
          if (Math.abs(b - a) < 0.03) continue;
          const at = (x) => y0 + (k * (x - x0)) / (x1 - x0);
          s.bar([a, at(a), e * 0.02], [b, at(b), e * 0.02], 0.025, 'hay');
        }
      },
    },
    stone: { wall: (h) => [[0.23, -DEEP, h - 0.12, 'tufa'], [0.26, h - 0.12, h, 'tufa_rock']], pier: (s, h) => s.box(0, -DEEP, 0, 0.56, h + DEEP + 0.12, 0.56, 'tufa') },
    brick: {
      wall: (h) => [[0.24, -DEEP, 0.2, 'brick_old'], [0.2, 0.2, h - 0.08, 'brick'], [0.27, h - 0.08, h, 'travertine']],
      pier(s, h) { s.box(0, -DEEP, 0, 0.54, h + DEEP + 0.15, 0.54, 'brick'); s.box(0, h + 0.15, 0, 0.66, 0.09, 0.66, 'travertine'); },
    },
    hedge: { wall: (h) => [[0.29, -0.2, h * 0.5, 'foliage_box'], [0.32, h * 0.5, h, 'foliage_box']], pier: (s, h, i, gate) => { if (gate) s.box(0, -DEEP, 0, 0.14, h + DEEP + 0.1, 0.14, 'timber'); } },
    chain: {
      post(s, h) { s.turn(0, -DEEP, 0, [[0.21, 0], [0.19, h + DEEP - 0.12], [0.13, h + DEEP]], 8, 'travertine'); s.turn(0, h, 0, [[0.045, 0], [0.045, 0.05]], 6, 'cartIron'); },
      bay(s, l, h) { s.slack(l, h + 0.03, Math.min(0.32, h * 0.28), Math.max(6, Math.round(l / 0.2)), [0.06, 0.025], 'cartIron'); },
    },
    rope: {
      post(s, h) { s.turn(0, -DEEP, 0, [[0.055, 0], [0.045, h + DEEP]], 6, 'timber'); s.turn(0, h - 0.12, 0, [[0.05, 0], [0.066, 0.03], [0.05, 0.06]], 6, 'hemp'); },
      bay(s, l, h) { s.slack(l, h - 0.09, 0.16, 7, 0.035, 'hemp'); },
    },
  };

  /** A leaf of a gate, hung at x = 0 and `w` wide, `h` high. */
  const LEAF = {
    timber(s, w, h) {
      for (const y of [0.16, h * 0.78]) s.box(w / 2, y, 0.03, w, 0.1, 0.04, 'timber');
      s.bar([0.05, 0.24, 0.03], [w - 0.05, h * 0.78, 0.03], [0.036, 0.08], 'timber');
      const n = Math.max(2, Math.round(w / 0.17));
      for (let i = 0; i < n; i++) s.box((w * (i + 0.5)) / n, 0.06, -0.01, (w / n) * 0.8, h - 0.08 + 0.02 * Math.sin(i * 2), 0.03, i % 3 ? 'wood_weathered' : 'timber');
    },
    bars(s, w, h, key) {
      for (const y of [0.08, h * 0.5, h - 0.07]) s.box(w / 2, y, 0, w, 0.05, 0.04, key);
      for (const x of [0.02, w - 0.02]) s.box(x, 0.06, 0, 0.045, h - 0.04, 0.045, key);
      spread(w, 0.13, (x) => s.box(x, 0.1, 0, 0.022, h - 0.14, 0.022, key));
    },
    bronze(s, w, h) { LEAF.bars(s, w, h, 'bronze'); },
    iron(s, w, h) { LEAF.bars(s, w, h, 'cartIron'); },
  };
  const FOLDED = 1.35; // radians that a leaf standing open is turned in

  /** The gate in span `q`: one leaf or two, shut or turned in. */
  function gate(s, S, q) {
    const a = S.stations[q.a], b = S.stations[q.b], rise = (b.y - a.y) / q.l, open = q.way.gate === 'open', two = q.l > 1.3;
    const pier = DRAW[S.kind.key].wall ? 0.26 : 0.1, w = (q.l - 2 * pier) / (two ? 2 : 1) - 0.01, h = Math.max(0.7, S.h - 0.05), draw = LEAF[S.kind.gate];
    if (w < 0.2) return;
    for (const [p, dir] of two ? [[a, 1], [b, -1]] : [[a, 1]]) {
      const x = p.x + q.dx * dir * pier, z = p.z + q.dz * dir * pier, t = open ? FOLDED * dir : 0, c = Math.cos(t), n = Math.sin(t);
      const dx = (q.dx * c - q.dz * n) * dir, dz = (q.dz * c + q.dx * n) * dir;
      draw(s.from(x, z, p.y + rise * dir * pier + 0.03, dx, dz, open ? 0 : rise * dir), w, h);
    }
  }

  /** One stretch of a wall, from station `a` to `b`, `ends` being where it is cut off: its layers, their corners meeting those of the next stretch. */
  function wall(mb, layers, a, b, ends) {
    const at = (p, side, y) => [p.x - p.dz * side * p.wide, p.y + y, p.z + p.dx * side * p.wide].concat(y < 0.04 ? [0.62] : []);
    const straight = (p, side, y) => { const l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; return [p.x + nx * side, p.y + y, p.z + nz * side].concat(y < 0.04 ? [0.62] : []); };
    const A = ends[0] ? straight : at, B = ends[1] ? straight : at, dx = b.x - a.x, dz = b.z - a.z;
    layers.forEach(([half, y0, y1, key], i) => {
      const quad = (p, q, r, t, n) => { mb.tri(p, q, r, n[0], n[1], n[2], surf(key), GRADE); mb.tri(p, r, t, n[0], n[1], n[2], surf(key), GRADE); };
      for (const e of [-1, 1]) quad(A(a, e * half, y0), B(b, e * half, y0), B(b, e * half, y1), A(a, e * half, y1), [-dz * e, 0, dx * e]);
      const next = layers[i + 1], before = layers[i - 1];
      if (!next || next[0] < half) quad(A(a, -half, y1), B(b, -half, y1), B(b, half, y1), A(a, half, y1), [0, 1, 0]);
      if (before && before[0] < half) quad(A(a, -half, y0), B(b, -half, y0), B(b, half, y0), A(a, half, y0), [0, -1, 0]);
      if (ends[0]) quad(A(a, -half, y0), A(a, half, y0), A(a, half, y1), A(a, -half, y1), [-dx, 0, -dz]);
      if (ends[1]) quad(B(b, -half, y0), B(b, half, y0), B(b, half, y1), B(b, -half, y1), [dx, 0, dz]);
    });
  }

  /** What there is to draw of `S` (of `shape`): [{ x, z, station (if it is a post), draw(mb) }]. */
  function pieces(S) {
    const D = DRAW[S.kind.key], P = penClass(), out = [], h = S.h, layers = D.wall && D.wall(h);
    const cut = (p) => p.jamb || p.ways.length < 2;
    S.stations.forEach((p, i) => {
      const shut = p.jamb && !!S.kind.gate && p.ways.some((q) => q.way && q.way.gate && q.way.gate !== 'none');
      const draw = D.wall ? p.jamb && D.pier : D.post;
      if (draw) out.push({ x: p.x, z: p.z, station: p, draw: (mb) => draw(new P(mb).from(p.x, p.z, p.y, p.dx, p.dz, 0), h, i, shut) });
    });
    S.spans.forEach((q, i) => {
      const a = S.stations[q.a], b = S.stations[q.b], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      if (q.way) { if (S.kind.gate && q.way.gate && q.way.gate !== 'none') out.push({ x, z, draw: (mb) => gate(new P(mb), S, q) }); } else if (layers) out.push({ x, z, draw: (mb) => wall(mb, layers, a, b, [cut(a), cut(b)]) });
      else out.push({ x, z, draw: (mb) => D.bay(new P(mb).from(a.x, a.z, a.y, q.dx, q.dz, (b.y - a.y) / q.l), q.l, h, i) });
    });
    return out;
  }

  /** What stops whoever walks: [{ x, z, tris }], a slab for each span that is not open. */
  function solids(S) {
    const D = DRAW[S.kind.key], half = D.wall ? Math.max(...D.wall(S.h).map((l) => l[0])) : THICK / 2, out = [];
    for (const q of S.spans) {
      if (q.way && !(S.kind.gate && q.way.gate === 'shut')) continue;
      const a = S.stations[q.a], b = S.stations[q.b], c = [];
      for (const p of [a, b]) for (const [e, y] of [[-1, -DEEP], [1, -DEEP], [1, S.h], [-1, S.h]]) c.push([p.x - q.dz * half * e, p.y + y, p.z + q.dx * half * e]);
      const tris = [];
      // wound so that every face looks out
      for (const [i, j, k, l] of [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]) tris.push(...c[i], ...c[j], ...c[k], ...c[i], ...c[k], ...c[l]);
      out.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, tris });
    }
    return out;
  }

  const FLAT = { heightAt: () => 0 };
  /** A sample of `kind` round the origin into a MeshBuilder, for its picture (render/previews.js). */
  function sample(mb, kind) {
    const l = Rome.fenceKinds.get(kind).bay, w = Math.max(1, Math.round(1.6 / l)) * l;
    for (const p of pieces(shape({ kind, points: [[-w, 0.3], [w * 0.4, 0.3], [w * 0.4, 0.3 + w * 0.8]] }, FLAT))) p.draw(mb);
  }

  Rome.fencing = { layout, shape, pieces, solids, sample, looks: Object.keys(DRAW) };
})(window.Rome);
