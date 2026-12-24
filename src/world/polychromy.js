/**
 * Polychromy: finds what was painted on the marble of a model, so that no monument has to be made
 * again for it. Models come as plain blocks with a palette key (world/models.js); `paint` reads their shapes once, when a model
 * is first used, and moves the painted triangles to parts of their own:
 *
 *   capitals     marble blocks that sit on the top of a shaft (of any stone) and share its axis
 *   entablature  long upright faces that rest on those capitals: the lowest is the architrave, the next the frieze, the rest the
 *                cornice; one beam alone is divided into the three. A face with an inscription (data/city/decor.js) stays plain.
 *   courses      the same bands where they run round a wall or an arch without columns
 *   gables       the triangle of a pediment over such a front
 *   figures      statues and reliefs: a head and what hangs together under it; skin, hair, clothes, and gold for what they hold
 *
 * Walls, shafts, steps and floors stay bare stone, and bronze and gilding are never touched. A painted part has `ornament`, two
 * numbers a vertex, for render/ornament.js, or a plain palette key `paint_…`.
 */
(function (Rome) {
  'use strict';

  const { KIND, VARIANTS, at } = Rome.ornament;
  const STONE = 'marble';
  const SHAFT = { least: 0.25, most: 3, slender: 2.8, height: 1.8, pier: 3 }; // m, m, height to width, m, and m for a square one
  const NEAR = 0.15; // m within which one course rests on another
  const COURSE = { long: 6, least: 0.3, most: 1.7, above: 3.5 }; // m: a string course on a wall without columns, and how high up it is at least
  const ROWS = /circus|theatrum|odeum|stadium|colosseum|ludus|naumachia/; // whose long blocks are mostly rows of seats

  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ (h >>> 15)) >>> 0; };

  /** The blocks of a part: triangles that share corners. Each is { tris: [first index of each], n: corners, lo, hi, w, h, d, x, z }. */
  function blocksOf(part) {
    const P = part.positions, I = part.indices, ids = new Map(), up = [], of = new Int32Array(P.length / 3);
    for (let i = 0; i < of.length; i++) {
      const k = Math.round(P[i * 3] * 100) + ',' + Math.round(P[i * 3 + 1] * 100) + ',' + Math.round(P[i * 3 + 2] * 100);
      let id = ids.get(k);
      if (id === undefined) { ids.set(k, id = up.length); up.push(id); }
      of[i] = id;
    }
    const root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    for (let k = 0; k < I.length; k += 3) { const a = root(of[I[k]]); up[root(of[I[k + 1]])] = a; up[root(of[I[k + 2]])] = a; }
    const out = new Map(), seen = new Set();
    for (let k = 0; k < I.length; k += 3) {
      const r = root(of[I[k]]);
      let b = out.get(r);
      if (!b) out.set(r, b = { tris: [], n: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
      b.tris.push(k);
      for (let j = 0; j < 3; j++) {
        const v = I[k + j];
        if (!seen.has(of[v])) { seen.add(of[v]); b.n++; }
        for (let c = 0; c < 3; c++) { const q = P[v * 3 + c]; if (q < b.lo[c]) b.lo[c] = q; if (q > b.hi[c]) b.hi[c] = q; }
      }
    }
    for (const b of out.values()) {
      b.w = b.hi[0] - b.lo[0]; b.h = b.hi[1] - b.lo[1]; b.d = b.hi[2] - b.lo[2];
      b.x = (b.lo[0] + b.hi[0]) / 2; b.z = (b.lo[2] + b.hi[2]) / 2; b.y = (b.lo[1] + b.hi[1]) / 2;
    }
    return Array.from(out.values());
  }

  /** The unit normal of triangle `k` of a part. */
  function normalOf(part, k) {
    const P = part.positions, I = part.indices, a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }

  /** Blocks by where they stand, for finding what is near a point. */
  function grid(list, size) {
    const cells = new Map(), key = (i, j) => i * 100003 + j;
    for (const b of list) {
      for (let i = Math.floor(b.lo[0] / size); i <= Math.floor(b.hi[0] / size); i++) for (let j = Math.floor(b.lo[2] / size); j <= Math.floor(b.hi[2] / size); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(b);
      }
    }
    return (x0, z0, x1, z1) => {
      const out = new Set();
      for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) for (const b of cells.get(key(i, j)) || []) out.add(b);
      return out;
    };
  }

  /** The bands of the inscriptions on model `id`, as decor records give them. */
  function textsOf(id) {
    const at = new Set((Rome.data.get('landmarks') || []).filter((r) => r.modelId === id).map((r) => r.id));
    return (Rome.data.get('decor') || []).filter((r) => r.decorType !== 'gable' && at.has(r.landmarkId) && Number.isFinite(r.z));
  }
  /** Is there writing on the face from `a` to `b` (x, z) between heights y0 and y1? */
  function written(texts, a, b, y0, y1) {
    return texts.some((r) => {
      if (r.y1 < y0 + 0.05 || r.y0 > y1 - 0.05) return false;
      const c = r.axis === 'x' ? 0 : 1, planes = r.face === 'both' ? [r.z, Number.isFinite(r.zBack) ? r.zBack : -r.z] : [r.face === 'back' ? (Number.isFinite(r.zBack) ? r.zBack : -r.z) : r.z];
      const lo = Math.min(a[1 - c], b[1 - c]), hi = Math.max(a[1 - c], b[1 - c]);
      return Math.abs(a[c] - b[c]) < 0.3 && hi > r.x0 && lo < r.x1 && planes.some((z) => Math.abs(z - a[c]) < 0.6);
    });
  }

  // ------------------------------------------------------------------ figures
  /**
   * The statues and reliefs among `blocks`: { head, blocks, low, high, r, side: [x, z] of the front }. A head is a small round block with
   * nothing on it but a hat; the figure is what hangs together below, no wider than a body and without its pedestal.
   */
  function figuresOf(blocks) {
    const round = blocks.filter((b) => b.n >= 10 && b.n <= 24 && b.w < 1.1 && b.h < 1.7 && Math.abs(b.w - b.d) < 0.25 * Math.max(b.w, b.d) && b.h > 0.75 * b.w && b.h < 2.2 * b.w);
    if (!round.length) return [];
    const near = grid(blocks, 2), taken = new Set(), out = [];
    const touch = (a, b, e) => a.lo[0] < b.hi[0] + e && b.lo[0] < a.hi[0] + e && a.lo[1] < b.hi[1] + e && b.lo[1] < a.hi[1] + e && a.lo[2] < b.hi[2] + e && b.lo[2] < a.hi[2] + e;
    for (const head of round.sort((a, b) => b.hi[1] - a.hi[1])) {
      if (taken.has(head)) continue;
      const tall = head.h * 5.6, reach = tall * 0.42, e = tall * 0.012, found = new Set([head]), queue = [head];
      const around = Array.from(near(head.x - reach, head.z - reach, head.x + reach, head.z + reach)).filter((b) => b !== head && !taken.has(b)
        && Math.abs(b.x - head.x) < reach && Math.abs(b.z - head.z) < reach && b.hi[1] < head.hi[1] + tall * 0.45 && b.lo[1] > head.hi[1] - tall * 1.3
        && b.w < tall * 0.62 && b.d < tall * 0.62 && !(b.n === 8 && b.w * b.h * b.d > 0.02 * tall * tall * tall));
      const body = around.find((b) => b.n >= 10 && Math.hypot(b.x - head.x, b.z - head.z) < head.w * 0.7 && b.lo[1] < head.lo[1] && b.hi[1] > head.lo[1] - e && b.hi[1] < head.y + head.h * 0.2 && Math.max(b.w, b.d) > head.w * 1.15);
      if (!body) continue;
      while (queue.length) { const a = queue.pop(); for (const b of around) if (!found.has(b) && touch(a, b, e)) { found.add(b); queue.push(b); } }
      const rounds = Array.from(found).filter((b) => b.n >= 10), low = Math.min(...rounds.map((b) => b.lo[1])), high = head.hi[1], size = high - low;
      for (const b of found) if (b.n === 8 && b.hi[1] < low + 0.03 * size) found.delete(b);
      if (found.size < 4 || size < head.h * 3 || size > head.h * 11) continue;
      let fx = 0, fz = 0;
      for (const b of found) if (b !== head) { fx += b.x - head.x; fz += b.z - head.z; }
      for (const b of found) taken.add(b);
      const l = Math.hypot(fx, fz);
      out.push({ head, blocks: found, low, high, size, side: l > 1e-3 ? [fx / l, fz / l] : [0, -1] });
    }
    return out;
  }

  /** What a block of a figure is: head, skin, cloth, or gold for a staff, a spear or a bowl. */
  function roleOf(f, b) {
    if (b === f.head) return 'head';
    const mid = (b.y - f.low) / f.size, off = Math.hypot(b.x - f.head.x, b.z - f.head.z) / f.size, wide = Math.max(b.w, b.d) / f.size, thin = Math.min(b.w, b.d) / f.size;
    if (b.y > f.head.lo[1] + f.head.h * 0.3 && off < 0.08) return 'hair'; // a hat, a veil or a helmet
    if (thin < 0.05 && b.h > 0.45 * f.size) return 'gold';
    if (off > 0.1 && wide < 0.3 && thin < 0.09 && mid > 0.42) return 'skin'; // arms and hands
    if (f.nude && mid < 0.52 && thin < 0.14) return 'skin';
    return f.nude && mid < 0.6 ? 'skin' : 'cloth';
  }

  // ------------------------------------------------------------------ the whole model
  /**
   * What is painted in `parts`: a Map from a part to its painted triangles, [{ k, kind or key, variant, uv(x, y, z) }].
   * `id` settles the colours, so that a building is all of a piece. `from`: the levels of the capitals of the full model, for its plain one.
   */
  function study(id, parts, whole, from) {
    const paint = new Map(), stone = parts.filter((p) => p.key === STONE), seed = hash(id);
    const ground = seed & 1, motif = (seed >>> 3) % 4, band = ground + 2 * motif;
    const add = (part, k, o) => { if (!paint.has(part)) paint.set(part, []); paint.get(part).push(Object.assign({ k }, o)); };
    const known = new Map(stone.map((p) => [p, blocksOf(p)])), used = new Set();
    let nth = 0;

    for (const part of stone) for (const f of figuresOf(known.get(part))) {
      const v = (seed + 3 * nth++) % VARIANTS, legs = Array.from(f.blocks).filter((b) => b.n >= 8 && b.y < f.low + 0.3 * f.size && Math.max(b.w, b.d) < 0.17 * f.size);
      f.nude = legs.length > 1 && !Array.from(f.blocks).some((b) => b.n >= 10 && b.y < f.low + 0.4 * f.size && Math.min(b.w, b.d) > 0.2 * f.size);
      const { head, low, size, side } = f, turn = (x, z) => Math.atan2((x - head.x) * -side[1] + (z - head.z) * side[0], (x - head.x) * side[0] + (z - head.z) * side[1]) / Math.PI;
      for (const b of f.blocks) {
        used.add(b);
        const role = roleOf(f, b);
        for (const k of b.tris) {
          if (role === 'head') add(part, k, { kind: KIND.HEAD, variant: v, round: turn, up: (y) => (y - b.lo[1]) / b.h });
          else if (role === 'cloth') add(part, k, { kind: KIND.CLOTH, variant: v, round: turn, up: (y) => (y - low) / (size * 0.84) });
          else add(part, k, { key: role === 'gold' ? 'paint_gold' : role === 'hair' ? 'paint_hair' : v < 4 ? 'paint_skin' : 'paint_skin_pale' });
        }
      }
    }
    if (!whole) return { paint, gables: false, levels: [] };

    // capitals
    const shafts = parts.flatMap((p) => (known.get(p) || blocksOf(p)).filter((b) => (b.n >= 12 || (b.n === 8 && b.h > SHAFT.pier && !ROWS.test(id))) && !used.has(b) && b.w > SHAFT.least && b.w < SHAFT.most
      && Math.abs(b.w - b.d) < (b.n === 8 ? 0.5 : 0.2) * b.w && b.h > SHAFT.height && b.h > SHAFT.slender * Math.max(b.w, b.d)));
    const tops = [];
    for (const part of stone) {
      const near = grid(known.get(part), 4);
      for (const s of shafts) {
        const top = s.hi[1], own = Array.from(near(s.x, s.z, s.x, s.z)).filter((b) => !used.has(b) && b !== s && Math.abs(b.x - s.x) < 0.15 * s.w && Math.abs(b.z - s.z) < 0.15 * s.w
          && Math.max(b.w, b.d) < 2.3 * s.w && Math.min(b.w, b.d) > 0.9 * s.w && b.h < 1.8 * s.w && b.lo[1] > top - 1.3 * s.w && b.lo[1] < top + 0.1 && b.hi[1] > top - 0.1 && b.hi[1] < top + 1.2 * s.w);
        if (!own.length) { if (s.n === 8) tops.push({ x: s.x, z: s.z, y: top, w: s.w }); continue; } // a pier runs straight up to its beam
        const lo = Math.min(...own.map((b) => b.lo[1])), hi = Math.max(...own.map((b) => b.hi[1])), half = Math.max(...own.map((b) => Math.max(b.w, b.d))) / 2;
        tops.push({ x: s.x, z: s.z, y: hi, w: s.w });
        for (const b of own) {
          used.add(b);
          for (const k of b.tris) {
            const n = normalOf(part, k), across = Math.abs(n[0]) > Math.abs(n[2]);
            const flat = Math.abs(n[1]) > 0.7;
            if (flat && n[1] > 0) continue;
            add(part, k, { kind: KIND.CAPITAL, variant: ground, along: (x, z) => (across ? z - s.z : x - s.x) / half, up: flat ? () => 0.02 : (y) => (y - lo) / (hi - lo || 1) });
          }
        }
      }
    }
    if (!tops.length && !from && ROWS.test(id)) return { paint, gables: false, levels: [] };

    // upright faces over the capitals
    const levels = from || [];
    for (const t of tops) { const l = levels.find((q) => Math.abs(q.y - t.y) < NEAR); if (l) { l.at.push(t); l.w = Math.max(l.w, t.w); } else levels.push({ y: t.y, w: t.w, at: [t] }); }
    const courseLike = (b) => b.n === 8 && !ROWS.test(id) && Math.max(b.w, b.d) > COURSE.long && b.h > COURSE.least && b.h < COURSE.most && b.lo[1] > COURSE.above;
    const texts = textsOf(id), faces = [];
    let gables = false;
    for (const part of stone) for (const b of known.get(part)) {
      if (used.has(b) || !levels.some((l) => b.hi[1] > l.y && b.lo[1] < l.y + 9 * l.w) && !courseLike(b)) continue;
      const planes = new Map();
      for (const k of b.tris) {
        const n = normalOf(part, k);
        if (Math.abs(n[1]) > 0.2) continue;
        const P = part.positions, I = part.indices, v = [I[k], I[k + 1], I[k + 2]].map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
        const l = Math.hypot(n[0], n[2]), tx = -n[2] / l, tz = n[0] / l, key = [Math.round(n[0] * 40), Math.round(n[2] * 40), Math.round((v[0][0] * n[0] + v[0][2] * n[2]) * 10)].join();
        if (!planes.has(key)) planes.set(key, { part, b, tris: [], tx, tz, u0: Infinity, u1: -Infinity, y0: Infinity, y1: -Infinity, n });
        const f = planes.get(key);
        f.tris.push([k, v]);
        for (const q of v) { const u = q[0] * tx + q[2] * tz; f.u0 = Math.min(f.u0, u); f.u1 = Math.max(f.u1, u); f.y0 = Math.min(f.y0, q[1]); f.y1 = Math.max(f.y1, q[1]); }
      }
      for (const f of planes.values()) {
        const off = f.tris[0][1][0][0] * f.n[0] + f.tris[0][1][0][2] * f.n[2], put = (u) => [f.tx * u + f.n[0] * off, f.tz * u + f.n[2] * off];
        f.a = put(f.u0); f.b2 = put(f.u1); f.h = f.y1 - f.y0; f.long = f.u1 - f.u0;
        if (f.long > 0.6 && f.h > 0.12) faces.push(f);
      }
    }
    const beside = (f, t, r) => {
      const dx = f.b2[0] - f.a[0], dz = f.b2[1] - f.a[1], k = Math.max(0, Math.min(1, ((t.x - f.a[0]) * dx + (t.z - f.a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(f.a[0] + dx * k - t.x, f.a[1] + dz * k - t.z) < r;
    };
    for (const f of faces) {
      if (f.tris.length === 1) { // the triangle of a pediment
        const v = f.tris[0][1].slice().sort((p, q) => p[1] - q[1]), half = f.long / 2, apex = v[2][0] * f.tx + v[2][2] * f.tz, mid = (f.u0 + f.u1) / 2;
        const foot = Math.abs(v[0][1] - v[1][1]) < 0.06 && f.long > 3.5 && Math.abs(apex - mid) < 0.12 * f.long && f.h > 0.1 * f.long && f.h < 0.55 * f.long;
        if (foot && levels.some((l) => f.y0 > l.y && f.y0 < l.y + 7 * l.w && l.at.some((t) => beside(f, t, 4 * l.w + 2)))) {
          gables = true;
          f.done = true;
          add(f.part, f.tris[0][0], { kind: KIND.GABLE, variant: ground, along: (x, z) => (x * f.tx + z * f.tz - mid) / half, up: (y) => (y - f.y0) / f.h });
          continue;
        }
      }
      f.level = levels.find((l) => f.y0 > l.y - 0.2 && f.y0 < l.y + 3.6 * l.w && f.h < 3.2 * l.w + 0.4 && l.at.some((t) => beside(f, t, 1.6 * t.w + 2)));
    }
    if (from) { // the plain model for far off: one beam stands for the courses the full one has
      for (const f of faces) {
        const l = !f.done && levels.find((q) => q.top && Math.abs(f.y0 - q.y) < 0.6 && f.y1 > q.top - 0.35 * (q.top - q.y) && f.y1 < q.top + 0.9 && f.long > 2);
        if (l && !written(texts, f.a, f.b2, f.y0, f.y1)) for (const [k] of f.tris) add(f.part, k, { kind: KIND.WHOLE, variant: band, along: (x, z) => (x * f.tx + z * f.tz) / f.h, up: (y) => (y - f.y0) / f.h });
      }
      return { paint, gables, levels };
    }
    for (const l of levels) {
      const own = faces.filter((f) => f.level === l && !f.done), rests = (f, g) => Math.abs(f.y0 - g.y1) < NEAR && Math.min(f.b.hi[0], g.b.hi[0]) > Math.max(f.b.lo[0], g.b.lo[0]) - 1.2 && Math.min(f.b.hi[2], g.b.hi[2]) > Math.max(f.b.lo[2], g.b.lo[2]) - 1.2;
      let row = own.filter((f) => Math.abs(f.y0 - l.y) < 0.2);
      row.forEach((f) => { f.rank = 0; });
      for (let r = 1; r < 5 && row.length; r++) {
        const next = own.filter((f) => f.rank === undefined && row.some((g) => rests(f, g)));
        next.forEach((f) => { f.rank = r; });
        for (const g of row) g.under = next.some((f) => rests(f, g));
        row = next;
      }
      const top = Math.max(0, ...own.map((f) => f.rank || 0));
      for (const f of own) {
        if (f.rank === undefined || f.rank > 3 || written(texts, f.a, f.b2, f.y0, f.y1)) continue;
        let kind = [KIND.ARCHITRAVE, KIND.FRIEZE, KIND.CORNICE, KIND.CORNICE][f.rank];
        if (f.rank === 0 && !f.under) kind = f.h > 0.7 * l.w ? KIND.WHOLE : KIND.FRIEZE;
        else if (f.rank === 0 && top === 1) kind = KIND.LOWER;
        else if (f.rank === 1 && top === 1) kind = KIND.CORNICE;
        if (kind === KIND.CORNICE && f.h > 1.4 * l.w + 0.3) continue;
        l.top = Math.max(l.top || 0, f.y1);
        for (const [k] of f.tris) add(f.part, k, { kind, variant: band, along: (x, z) => (x * f.tx + z * f.tz) / f.h, up: (y) => (y - f.y0) / f.h });
      }
    }
    // courses that run round a wall or an arch without columns under them: one to three on top of each other
    const rows = Array.from(new Set(faces.filter((f) => !f.done && f.rank === undefined && courseLike(f.b) && !shafts.some((c) => c.n !== 8 && Math.abs(c.lo[1] - f.b.hi[1]) < 1 && c.x > f.b.lo[0] && c.x < f.b.hi[0] && c.z > f.b.lo[2] && c.z < f.b.hi[2])).map((f) => f.b)));
    const on = (a, b) => Math.abs(a.lo[1] - b.hi[1]) < NEAR && a.lo[0] < b.hi[0] && b.lo[0] < a.hi[0] && a.lo[2] < b.hi[2] && b.lo[2] < a.hi[2];
    const under = new Map(rows.map((a) => [a, rows.find((b) => b !== a && on(a, b))])), over = new Set(under.values());
    const deep = (b) => { let n = 0; for (let q = under.get(b); q && n < 4; q = under.get(q)) n++; return n; };
    for (const f of faces) {
      if (f.done || f.rank !== undefined || !under.has(f.b) || written(texts, f.a, f.b2, f.y0, f.y1)) continue;
      const n = deep(f.b), last = !over.has(f.b);
      const kind = n === 0 ? (last ? (f.h > 0.6 ? KIND.WHOLE : KIND.CORNICE) : rows.some((b) => deep(b) === 2 && under.get(under.get(b)) === f.b) ? KIND.ARCHITRAVE : KIND.LOWER) : last ? KIND.CORNICE : KIND.FRIEZE;
      for (const [k] of f.tris) add(f.part, k, { kind, variant: band, along: (x, z) => (x * f.tx + z * f.tz) / f.h, up: (y) => (y - f.y0) / f.h });
    }
    return { paint, gables, levels };
  }

  /** `part` in two or more: what stays as it is, and its painted triangles. */
  function split(part, list) {
    if (!list || !list.length) return [part];
    const P = part.positions, I = part.indices, on = new Set(list.map((o) => o.k)), out = [];
    const pick = (tris, more) => {
      const indices = new (I.constructor)(tris.length * 3), ao = part.ao && new Uint8Array(tris.length * 3);
      tris.forEach((k, i) => { for (let j = 0; j < 3; j++) { indices[i * 3 + j] = I[k + j]; if (ao) ao[i * 3 + j] = part.ao[k + j]; } });
      return Object.assign({}, part, { indices, ao }, more);
    };
    const rest = [];
    for (let k = 0; k < I.length; k += 3) if (!on.has(k)) rest.push(k);
    if (rest.length) out.push(pick(rest));
    const plain = new Map();
    for (const o of list) if (o.key) { if (!plain.has(o.key)) plain.set(o.key, []); plain.get(o.key).push(o.k); }
    for (const [key, tris] of plain) out.push(pick(tris, { key }));
    const drawn = list.filter((o) => !o.key);
    if (drawn.length) { // corners of their own, since each knows where on its ornament it lies
      const n = drawn.length * 3, positions = new Float32Array(n * 3), ornament = new Float32Array(n * 2), indices = n > 65535 ? new Uint32Array(n) : new Uint16Array(n), ao = part.ao && new Uint8Array(n);
      drawn.forEach((o, i) => {
        const c = [0, 1, 2].map((j) => { const v = I[o.k + j] * 3; return [P[v], P[v + 1], P[v + 2]]; });
        let u = c.map((p) => (o.along ? o.along(p[0], p[2]) : o.round(p[0], p[2])));
        if (o.round && Math.max(...u) - Math.min(...u) > 1) u = u.map((a) => (a < 0 ? a + 2 : a)); // across the back
        for (let j = 0; j < 3; j++) {
          const v = i * 3 + j;
          positions.set(c[j], v * 3);
          ornament[v * 2] = u[j];
          ornament[v * 2 + 1] = at(o.kind, o.variant, o.up(c[j][1]));
          indices[v] = v;
          if (ao) ao[v] = part.ao[o.k + j];
        }
      });
      out.push(Object.assign({}, part, { positions, indices, ao, ornament }));
    }
    return out;
  }

  const painted = new Set(), paintedFar = new Set(); // ids of the models whose own gables carry paint, close by and far off
  /** `parts` with the statues in them painted: what stands in the rooms of a building. */
  function statues(id, parts) {
    if (!parts.some((p) => p.key === STONE)) return parts;
    const s = study(id, parts, false);
    return parts.flatMap((p) => split(p, s.paint.get(p)));
  }

  /** Paints the marble of the decoded model `id`: L0 in full, and the beams and gables of L1 to match. */
  function paint(id, model) {
    if (!model.L0 || !model.L0.some((p) => p.key === STONE)) return;
    const s = study(id, model.L0, true);
    if (s.gables) painted.add(id);
    model.L0 = model.L0.flatMap((p) => split(p, s.paint.get(p)));
    if (!model.L1 || !s.levels.length) return;
    const far = study(id, model.L1, true, s.levels);
    if (far.gables) paintedFar.add(id);
    model.L1 = model.L1.flatMap((p) => split(p, far.paint.get(p)));
  }

  Rome.polychromy = { paint, statues, hasGable: (id, far) => (far ? paintedFar : painted).has(id) };
})(window.Rome);
