/**
 * Roadside tombs (kit K16): the dead were buried outside the city, along the great roads.
 * A derived source (plan/derived.js): no real tomb is meant (grade D), and nothing is stored but the tombs set down by hand
 * (records of kind `tombs`), which stay where they are and take the place of any the game would lay out there. Both sides of every paved
 * road whose name begins with Via are walked where it runs beyond the built-up city (world/carts.js `builtUp`), and a
 * tomb is set facing the road where the ground is free and level enough: thick by the city's edge, thinner further out.
 *
 *   cella      a brick house for the dead with a gable, a stone doorway and an inscription; often several in a row
 *   altar      a stone altar on steps
 *   temple     a tall tomb of two-coloured brick on a high base, with pilasters
 *   round      a drum on a square base under a mound of earth
 *   tower      two or three blocks, one on the other
 *   enclosure  a low wall round a plot, with a stele
 *   stelae     a few standing slabs
 *   pyramid    small and steep
 *   grave      a grave in the earth, as Christians were buried: a kerb, a low mound and a stone at the head; only set down by hand
 *
 * Late phase, before the farms and the trees, so both keep off (`shapes`). A piece holds only the tomb's numbers; its
 * triangles are made when its chunk is drawn: 22 to 138 near, 14 to 50 beyond. The epitaphs come from world/writing.js.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Metres beyond the built-up ground where tombs begin. */
    from: 20,
    /** Chance that a free place is used, by the metres beyond the built-up ground. */
    share: [[0, 0.5], [300, 0.38], [900, 0.2], [2500, 0.1]],
    /** Metres from the road's edge to a front, and between neighbours that do not touch. */
    setback: [1.8, 4.5], gap: [3, 13],
    /** Most rise of the ground under one tomb (m), and what it keeps clear of an aqueduct (Frontinus 127: 15 feet). */
    rise: 1.1, aqueduct: 4.6,
    /** Chance that a cella has another built against it. */
    row: 0.4,
    /** Roads that carry the name of a Via but were streets of the city by now. */
    inside: /Campus Martius|Caelimontana/,
  };

  // [weight, frontage min max, depth min max, title, description]
  const TYPES = {
    cella: [5, 3, 4.7, 3.4, 4.8, 'House tomb', 'A brick tomb like a small house, with a stone doorway and an inscription over it. Urns and coffins stood in niches inside.'],
    altar: [2, 2.4, 2.8, 2.2, 2.6, 'Altar tomb', 'A tomb in the shape of an altar on steps, faced with stone.'],
    stelae: [1.8, 3, 5, 1.2, 1.6, 'Gravestones', 'Inscribed slabs standing over urns in the ground.'],
    enclosure: [1.4, 5, 8, 5, 7, 'Burial plot', 'A family plot inside a low wall, with a gravestone.'],
    temple: [0.8, 5, 6.2, 6, 7.6, 'Temple tomb', 'A tall tomb of red and yellow brick like a small temple, on a high base that held the burials.'],
    tower: [0.7, 3.6, 4.8, 3.6, 4.8, 'Tower tomb', 'Blocks of masonry set one on the other.'],
    round: [0.4, 7.5, 10, 7.5, 10, 'Round tomb', 'A drum faced with stone, on a square base, with a mound of earth on top.'],
    pyramid: [0.1, 3.4, 4.2, 3.4, 4.2, 'Pyramid tomb', 'A small steep pyramid faced with stone.'],
    grave: [0, 1.15, 1.15, 2.2, 2.2, 'Grave', 'A grave in the earth, with a standing stone at its head.'], // never laid out by the game
  };

  function rng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const seedAt = (x, z) => (Math.imul(Math.round(x * 2), 374761393) ^ Math.imul(Math.round(z * 2), 668265263)) | 0;

  function shareAt(d) {
    const T = settings.share;
    for (let i = 1; i < T.length; i++) if (d < T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (d - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
    return T[T.length - 1][1];
  }

  function pickType(r) {
    let total = 0;
    for (const k in TYPES) total += TYPES[k][0];
    let x = r() * total;
    for (const k in TYPES) { x -= TYPES[k][0]; if (x <= 0) return k; }
    return 'cella';
  }

  // ------------------------------------------------------------------ where they stand
  /** A tomb set down by hand: { t, w, d, x, z, T, N, seed, ring } as `place` has them, from its record. */
  function placed(rec) {
    const t = TYPES[rec.type] ? rec.type : 'altar', D = TYPES[t], [x, z] = rec.position, h = ((rec.headingDeg || 0) * Math.PI) / 180;
    const w = rec.width || (D[1] + D[2]) / 2, d = rec.depth || (D[3] + D[4]) / 2, N = [-Math.sin(h), Math.cos(h)], T = [-N[1], N[0]];
    const at = (u, v) => [x + T[0] * u + N[0] * v, z + T[1] * u + N[1] * v];
    return { t, w, d, x, z, T, N, seed: Number.isFinite(rec.seed) ? rec.seed : seedAt(x, z), ring: [at(-w / 2, 0), at(w / 2, 0), at(w / 2, d), at(-w / 2, d)] };
  }
  /** Whether two rectangles (rings of four) meet. */
  function meet(a, b) {
    for (const r of [a, b]) for (let i = 0; i < 2; i++) {
      const nx = r[i + 1][1] - r[i][1], nz = r[i][0] - r[i + 1][0], on = (q) => q.map((p) => p[0] * nx + p[1] * nz), A = on(a), B = on(b);
      if (Math.max(...A) <= Math.min(...B) || Math.max(...B) <= Math.min(...A)) return false;
    }
    return true;
  }

  const indexed = new WeakSet(); // plans this has run for
  function index(plan, ground) {
    const pieces = [], standins = new Map(), shapes = [];
    const found = { pieces, cover: [], standins, shapes };
    if (!Rome.carts || !plan.roads || !plan.bounds) return found;
    // At load the carts have just read the ground; after an edit it is read again (0.6 s: the squares are snapped anew).
    const fresh = !indexed.has(plan) && plan._carts && plan._carts.taken;
    indexed.add(plan);
    if (plan._carts) plan._carts.taken = null; // nobody asks after this, and it holds 66 MB
    const taken = fresh || Rome.carts.groundTaken(plan), built = Rome.carts.builtUp(plan), b = plan.bounds;
    const yards = ((plan.derivedSources && plan.derivedSources.cartyards) || { shapes: [] }).shapes.map((s) => s.ring);
    const near = (ring, x, z) => Math.abs(ring[0][0] - x) < 80 && Math.abs(ring[0][1] - z) < 80;
    const aqueducts = (plan.records('aqueducts') || []).filter((a) => Array.isArray(a.points));
    const rings = []; // tombs so far, for the crossings of two roads
    const own = (plan.records('tombs') || []).filter((r) => Rome.schema.isPoint(r.position)).map((r) => Object.assign(placed(r), { rec: r })), altars = [];
    const height = (x, z) => (ground.meshHeightAt ? ground.meshHeightAt(x, z) : ground.heightAt(x, z));

    const byAqueduct = (x, z, m) => aqueducts.some((a) => {
      for (let i = 1; i < a.points.length; i++) if (Rome.geom.distToSegment(x, z, a.points[i - 1], a.points[i]).d < m + (a.width || 2) / 2) return true;
      return false;
    });

    /** The tomb of type `t`, `w` wide and `d` deep, its front middle at (x, z), with road direction T and outward N; or null. */
    function place(t, w, d, x, z, T, N, seed, record) {
      const at = (u, v) => [x + T[0] * u + N[0] * v, z + T[1] * u + N[1] * v];
      const M = 0.5, mid = at(0, d / 2);
      const ring = [at(-w / 2, 0), at(w / 2, 0), at(w / 2, d), at(-w / 2, d)];
      if (own.some((o) => meet(o.ring, ring))) { // it gives way to one set down by hand, and the row goes on as if it stood
        rings.push(ring);
        if (t === 'altar') altars.push(null);
        return {};
      }
      if (mid[0] < b.minX + 12 || mid[0] > b.maxX - 12 || mid[1] < b.minZ + 12 || mid[1] > b.maxZ - 12 || !plan.built(mid[0], mid[1])) return null;
      let lo = Infinity, hi = -Infinity;
      const nu = Math.ceil(w / 1.5), nv = Math.ceil(d / 1.5);
      const spots = yards.filter((r) => near(r, mid[0], mid[1])).concat(rings.filter((r) => near(r, mid[0], mid[1])));
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        // neighbours in a row share a wall, so along the road the test stays just inside the plot
        const p = at((w / 2 - 0.05) * ((2 * i) / nu - 1), -M + ((d + 2 * M) * j) / nv);
        if (taken(p[0], p[1])) return null;
        for (const r of spots) if (Rome.geom.pointInRing(p[0], p[1], r)) return null;
        const h = height(p[0], p[1]);
        lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      if (hi - lo > settings.rise || byAqueduct(mid[0], mid[1], settings.aqueduct + Math.max(w, d) / 2)) return null;
      rings.push(ring);
      shapes.push({ kind: 'tombs', record: null, ring, cover: false });
      const id = 'tomb@' + Math.round(mid[0]) + ',' + Math.round(mid[1]);
      const item = { t, w, d, x, z, T, N, lo: lo - 0.4, y: hi + 0.05, seed };
      if (t === 'altar') altars.push(item);
      pieces.push({ id, col: plan.chunkCol(mid[0]), row: plan.chunkRow(mid[1]), record: { id }, items: [item], sig: (seed ^ Math.round(lo * 100) ^ Math.imul(Math.round(hi * 100), 31) ^ Math.round(w * 1000)) >>> 0 });
      standins.set(id, { id, kind: 'tombs', title: TYPES[t][5], category: 'monument', grade: 'D', sourceIds: [], description: TYPES[t][6] + (record.name ? ' It stands on the ' + record.name + '.' : '') });
      return item;
    }

    for (const edge of plan.roads.edges) {
      const S = edge.samples, rec = edge.record;
      if (edge.kind !== 'via_publica' || !/^Via /.test(rec.name || '') || settings.inside.test(rec.name) || !S || S.length < 6) continue;
      const step = Rome.roadnet.STEP;
      for (const side of [1, -1]) {
        let s = 3, chain = null; // m along the edge; the cella the next one may lean on
        while (s < (S.length - 1) * step - 3) {
          const p = S[Math.round(s / step)], out = built.dist(p.x, p.z), r = rng(seedAt(p.x + side * 3, p.z));
          if (out < settings.from) { s += 10; chain = null; continue; }
          const t = chain ? 'cella' : pickType(r), D = TYPES[t];
          const w = D[1] + r() * (D[2] - D[1]), d = D[3] + r() * (D[4] - D[3]);
          const q = S[Math.min(S.length - 1, Math.round((s + w / 2) / step))];
          if (!chain && r() > shareAt(out)) { s += w + 4 + r() * 8; continue; }
          let x, z, T, N, back;
          if (chain) { // against the last one, in its line
            ({ T, N, back } = chain);
            const k = (chain.w + w) / 2;
            x = chain.x + T[0] * k * side; z = chain.z + T[1] * k * side;
          } else {
            back = settings.setback[0] + r() * (settings.setback[1] - settings.setback[0]);
            N = [q.nx * side, q.nz * side]; T = [-N[1], N[0]];
            // T runs along the road for one side and against it for the other; `side` undoes that where a row goes on
            if ((T[0] * q.tx + T[1] * q.tz) * side < 0) T = [-T[0], -T[1]];
            const along = s + w / 2 - Math.round((s + w / 2) / step) * step;
            x = q.x + q.tx * along + N[0] * (q.half + back); z = q.z + q.tz * along + N[1] * (q.half + back);
          }
          const it = place(t, w, d, x, z, T, N, seedAt(x, z), rec);
          if (!it) { s += chain ? 1 : 4; chain = null; continue; }
          s += w;
          chain = t === 'cella' && r() < settings.row ? { T, N, back, w, x, z } : null;
          if (!chain) s += settings.gap[0] + r() * (settings.gap[1] - settings.gap[0]) * (out < 300 ? 0.6 : 1);
        }
      }
    }
    // the surviving epitaphs of particular people stand once each, on altar tombs spread over the roads
    const known = (Rome.writing && Rome.writing.PEOPLE) || [];
    known.forEach((e, i) => { const k = Math.floor(((i + 0.5) * altars.length) / known.length), it = altars[k] || altars[k + 1]; if (it) it.known = e; });
    // those set down by hand, on the ground as it is there; their ground is in Rome.occupancy.shapes already
    for (const o of own) {
      const { t, w, d, x, z, T, N, seed, rec } = o, mid = [x + (N[0] * d) / 2, z + (N[1] * d) / 2], nu = Math.ceil(w / 1.5), nv = Math.ceil((d + 1) / 1.5);
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = w * (i / nu - 0.5), v = -0.5 + ((d + 1) * j) / nv, h = height(x + T[0] * u + N[0] * v, z + T[1] * u + N[1] * v);
        lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      const item = { t, w, d, x, z, T, N, lo: lo - 0.4, y: hi + 0.05, seed, sign: rec.sign, byHand: true };
      if (rec.epitaph) item.known = { k: 'e', la: rec.epitaph.normalize('NFC').split('/').map((s) => s.trim()), en: rec.epitaphEnglish || '', own: true };
      let sig = 17;
      for (const c of JSON.stringify([item, rec.id])) sig = (Math.imul(sig, 31) + c.charCodeAt(0)) >>> 0;
      pieces.push({ id: rec.id, col: plan.chunkCol(mid[0]), row: plan.chunkRow(mid[1]), record: rec, items: [item], sig });
    }
    return found;
  }

  // ------------------------------------------------------------------ how they look
  /** Draws in a tomb's frame: u along the road, v away from it (0 at the front), y up. */
  class Pen {
    constructor(mb, it, surf, grade) { this.mb = mb; this.it = it; this.surf = surf; this.grade = grade; }
    p(u, v, y) {
      const { x, z, T, N, y: floor } = this.it;
      const q = [x + T[0] * u + N[0] * v, y, z + T[1] * u + N[1] * v];
      if (y < floor + 0.3) q[3] = 0.6; // darker at the foot
      return q;
    }
    face(pts, n, key) {
      const { T, N } = this.it, base = this.surf(key), q = pts.map((a) => this.p(a[0], a[1], a[2]));
      const nx = T[0] * n[0] + N[0] * n[1], nz = T[1] * n[0] + N[1] * n[1];
      for (let i = 1; i + 1 < q.length; i++) this.mb.tri(q[0], q[i], q[i + 1], nx, n[2], nz, base, this.grade);
    }
    /** Sides: f towards the road, b, l, r, t; `inset` narrows the top. */
    box(u0, u1, v0, v1, y0, y1, key, sides, inset) {
      const s = sides || 'fblrt', i = inset || 0;
      const a = [u0, v0, y0], b = [u1, v0, y0], c = [u1, v1, y0], d = [u0, v1, y0];
      const A = [u0 + i, v0 + i, y1], B = [u1 - i, v0 + i, y1], C = [u1 - i, v1 - i, y1], D = [u0 + i, v1 - i, y1];
      if (s.includes('f')) this.face([a, b, B, A], [0, -1, 0], key);
      if (s.includes('b')) this.face([d, c, C, D], [0, 1, 0], key);
      if (s.includes('l')) this.face([a, d, D, A], [-1, 0, 0], key);
      if (s.includes('r')) this.face([b, c, C, B], [1, 0, 0], key);
      if (s.includes('t')) this.face([A, B, C, D], [0, 0, 1], key);
    }
    /** A gable roof with its ridge running back from the road; the ends are in `end`. */
    gable(u0, u1, v0, v1, y, rise, key, end) {
      const m = (u0 + u1) / 2, h = (u1 - u0) / 2;
      this.face([[u0, v0, y], [u1, v0, y], [m, v0, y + rise]], [0, -1, 0], end);
      this.face([[u0, v1, y], [u1, v1, y], [m, v1, y + rise]], [0, 1, 0], end);
      this.face([[u0, v0, y], [u0, v1, y], [m, v1, y + rise], [m, v0, y + rise]], [-rise, 0, h], key);
      this.face([[u1, v0, y], [u1, v1, y], [m, v1, y + rise], [m, v0, y + rise]], [rise, 0, h], key);
      this.face([[u0, v0, y], [u1, v0, y], [u1, v1, y], [u0, v1, y]], [0, 0, -1], end);
    }
    drum(v, r0, r1, y0, y1, key, n, lid) {
      const P = (r, a, y) => [Math.cos(a) * r, v + Math.sin(a) * r, y];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, m = (a + b) / 2, up = (r0 - r1) / (y1 - y0);
        if (r1 > 0.01) this.face([P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1)], [Math.cos(m), Math.sin(m), up], key);
        else this.face([P(r0, a, y0), P(r0, b, y0), [0, v, y1]], [Math.cos(m), Math.sin(m), up], key);
        if (lid) this.face([[0, v, y1], P(r1, a, y1), P(r1, b, y1)], [0, 0, 1], key);
      }
    }
    /** An inscribed slab on a front: a raised frame and a marble field. */
    slab(u, v, y, w, h, o) {
      this.box(u - w / 2 - 0.08, u + w / 2 + 0.08, v - 0.06, v, y - 0.08, y + h + 0.08, 'travertine', 'flrt');
      this.face([[u - w / 2, v - 0.07, y], [u + w / 2, v - 0.07, y], [u + w / 2, v - 0.07, y + h], [u - w / 2, v - 0.07, y + h]], [0, -1, 0], 'marble');
      this.words(u, v - 0.07, y + h / 2, w - 0.06, h - 0.06, 0, Object.assign({ wide: true, house: true }, o));
    }
    /** The epitaph `n` of this tomb on the face at v towards the road, its middle at (u, y), in a field w by h. `o` as in Rome.writing.epitaph. */
    words(u, v, y, w, h, n, o) {
      if (!Rome.writing) return;
      const { N, seed } = this.it, p = this.p(u, v - 0.01, y);
      this.mb.text(Rome.writing.onWall((n === 0 && this.it.known) || Rome.writing.epitaph(seed + n * 7919, o), p, [-N[0], -N[1]], w, h));
    }
    /** A sign (`Rome.writing.SIGNS_CARVED`) on the face at v, its middle at (u, y), in a field w by h. */
    carve(sign, u, v, y, w, h) {
      const { N } = this.it;
      this.mb.text(Rome.writing.onWall(sign, this.p(u, v - 0.01, y), [-N[0], -N[1]], w, h));
    }
    /** A doorway in stone with its plank door, on the front at v. */
    door(v, y, w, h) {
      const f = 0.2;
      for (const s of [-1, 1]) this.box(s * (w / 2 + f / 2) - f / 2, s * (w / 2 + f / 2) + f / 2, v - 0.12, v, y, y + h, 'travertine', 'flr');
      this.box(-w / 2 - f - 0.05, w / 2 + f + 0.05, v - 0.16, v, y + h, y + h + 0.24, 'travertine', 'flrt');
      this.face([[-w / 2, v - 0.03, y], [w / 2, v - 0.03, y], [w / 2, v - 0.03, y + h], [-w / 2, v - 0.03, y + h]], [0, -1, 0], 'timber');
    }
    slit(u, v, y) { this.face([[u - 0.07, v - 0.02, y], [u + 0.07, v - 0.02, y], [u + 0.07, v - 0.02, y + 0.5], [u - 0.07, v - 0.02, y + 0.5]], [0, -1, 0], 'cartIron'); }
  }

  const pick = (r, list) => list[Math.floor(r() * list.length)];

  const DRAW = {
    cella(g, it, r, near) {
      const h = it.w / 2, wall = pick(r, ['brick', 'brick', 'brick_pale', 'reticulatum', 'brick_old']), e = it.y + 2.9 + r() * 0.8, k = 0.18, f = 0.12;
      g.box(-h, h, 0, it.d, it.lo, it.y + 0.3, 'travertine');
      g.box(-h + f, h - f, f, it.d - f, it.y + 0.3, e, wall, 'fblr');
      g.gable(-h - 0.02, h + 0.02, -k + f, it.d, e, it.w * 0.21, 'tile_weathered', wall);
      if (!near) return;
      g.door(f, it.y + 0.3, 0.8, 1.45);
      g.slab(0, f, it.y + 2.15, 0.95, 0.5);
      for (const s of [-1, 1]) g.slit(s * 0.95, f, it.y + 2.1);
      g.box(-h - 0.04, h + 0.04, -k + 0.06, f, e - 0.16, e, 'travertine', 'flr');
      if (r() < 0.4) for (const s of [-1, 1]) g.box(s > 0 ? 0.75 : -h, s > 0 ? h : -0.75, -0.75, 0, it.lo, it.y + 0.42, 'brick_pale', 'flrt'); // benches for the meals of the dead
    },
    altar(g, it, r, near) {
      const h = it.w / 2, stone = pick(r, ['travertine', 'marble', 'travertine']), y = it.y, top = y + 2.3 + r() * 0.7, d = it.d;
      g.box(-h, h, 0, d, it.lo, y + 0.3, 'travertine');
      if (near) g.box(-h + 0.2, h - 0.2, 0.2, d - 0.2, y + 0.3, y + 0.6, 'travertine');
      g.box(-h + 0.4, h - 0.4, 0.4, d - 0.4, y + (near ? 0.6 : 0.3), top, stone, near ? 'fblr' : null);
      if (!near) return;
      g.box(-h + 0.27, h - 0.27, 0.27, d - 0.27, top, top + 0.2, stone);
      g.face([[-h + 0.27, 0.27, top], [h - 0.27, 0.27, top], [h - 0.27, d - 0.27, top], [-h + 0.27, d - 0.27, top]], [0, 0, -1], stone);
      for (const s of [-1, 1]) g.box(s * (h - 0.42) - 0.13, s * (h - 0.42) + 0.13, 0.27, d - 0.27, top + 0.2, top + 0.44, stone, null, 0.05); // bolsters
      g.slab(0, 0.4, y + 1.05, it.w - 1.3, 0.75);
    },
    stelae(g, it, r, near) {
      const n = 3 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const u = -it.w / 2 + ((i + 0.5) * it.w) / n, w = 0.5 + r() * 0.3, h = 1.1 + r() * 0.9, v = 0.2 + r() * 0.5, stone = pick(r, ['travertine', 'marble', 'tufa']);
        g.box(u - w / 2, u + w / 2, v, v + 0.22, it.lo, it.y + h, stone);
        if (near) { const top = it.y + h - 0.12, low = Math.max(it.y + 0.26, top - 0.95); g.words(u, v, (top + low) / 2, w - 0.08, top - low, i, {}); g.gable(u - w / 2, u + w / 2, v, v + 0.22, it.y + h, 0.22, stone, stone); g.box(u - w / 2 - 0.1, u + w / 2 + 0.1, v - 0.1, v + 0.32, it.lo, it.y + 0.18, 'travertine'); }
      }
    },
    enclosure(g, it, r, near) {
      const h = it.w / 2, d = it.d, top = it.y + 1.1 + r() * 0.4, wall = pick(r, ['tufa', 'reticulatum', 'travertine']), T = 0.35, a = 0.6;
      g.box(-h, h, d - T, d, it.lo, top, wall);
      for (const s of [-1, 1]) {
        g.box(s < 0 ? -h : h - T, s < 0 ? -h + T : h, 0, d - T, it.lo, top, wall);
        g.box(s < 0 ? -h + T : a, s < 0 ? -a : h - T, 0, T, it.lo, top, wall);
        if (near) for (const v of [0, d - T]) g.box(s < 0 ? -h - 0.06 : h - T - 0.06, s < 0 ? -h + T + 0.06 : h + 0.06, v - 0.06, v + T + 0.06, top, top + 0.45, 'travertine', null, 0.1);
      }
      if (!near) return;
      const v = d * 0.62;
      g.box(-0.75, 0.75, v - 0.35, v + 0.45, it.lo, it.y + 0.35, 'travertine');
      g.box(-0.5, 0.5, v, v + 0.28, it.y + 0.35, it.y + 2, 'marble', 'fblr');
      g.gable(-0.56, 0.56, v - 0.05, v + 0.33, it.y + 2, 0.35, 'marble', 'marble');
      g.words(0, v, it.y + 1.4, 0.88, 1, 0, { plot: [it.w, it.d] });
    },
    temple(g, it, r, near) {
      const h = it.w / 2, d = it.d, y = it.y, pod = y + 2.2, e = pod + 4 + r(), f = 0.25, body = pick(r, ['brick_pale', 'brick']), trim = body === 'brick' ? 'brick_pale' : 'brick';
      g.box(-h, h, 0, d, it.lo, pod, trim);
      g.box(-h + f, h - f, f, d - f, pod, e, body, 'fblr');
      g.gable(-h + 0.02, h - 0.02, 0.02, d - 0.02, e, it.w * 0.24, 'tile_weathered', body);
      if (!near) return;
      g.box(-h - 0.12, h + 0.12, -0.12, d + 0.12, pod - 0.2, pod, 'travertine');
      g.box(-h + 0.05, h - 0.05, 0.05, d - 0.05, e - 0.4, e - 0.02, trim, 'fblr');
      g.door(0, y + 0.1, 0.8, 1.5);
      const at = h - f - 0.25;
      for (const u of [-at, -at / 3, at / 3, at]) g.box(u - 0.22, u + 0.22, f - 0.12, f, pod, e - 0.4, trim, 'flr');
      for (const s of [-1, 1]) for (const v of [d * 0.36, d * 0.68]) g.box(s < 0 ? -h + f - 0.12 : h - f, s < 0 ? -h + f : h - f + 0.12, v - 0.22, v + 0.22, pod, e - 0.4, trim, s < 0 ? 'fbl' : 'fbr');
      g.slab(0, f, pod + 2.1, 0.9, 0.6);
    },
    tower(g, it, r, near) {
      const n = r() < 0.5 ? 3 : 2, stone = pick(r, ['tufa', 'travertine', 'tufa']);
      let y0 = it.lo, y = it.y, i = 0;
      for (let k = 0; k < n; k++) {
        const h = 2.9 - k * 0.45, top = y + h, a = it.w / 2 - i;
        g.box(-a, a, i, it.d - i, y0, top, k ? 'travertine' : stone);
        if (near) {
          g.box(-a - 0.14, a + 0.14, i - 0.14, it.d - i + 0.14, top - 0.26, top - 0.02, 'travertine', 'fblrt');
          if (k === n - 1) { g.box(-0.55, 0.55, i - 0.03, i, y + 0.4, y + 1.7, 'cartIron', 'f'); g.box(-0.2, 0.2, i - 0.16, i - 0.03, y + 0.4, y + 1.45, 'marble', 'flrt', 0.03); } // a niche with a bust
          else if (!k) g.slab(0, 0, y + 1.1, 1.3, 0.8);
        }
        y0 = y = top; i += 0.55;
      }
    },
    round(g, it, r, near) {
      const h = it.w / 2, R = h - 0.35, y = it.y + 1.1, top = y + 2.6 + r() * 1.4, n = near ? 16 : 8, stone = pick(r, ['travertine', 'marble']);
      g.box(-h, h, 0, it.d, it.lo, y, 'travertine');
      g.drum(it.d / 2, R, R, y, top, stone, n);
      if (near) g.drum(it.d / 2, R + 0.22, R + 0.22, top, top + 0.4, 'travertine', n, true);
      g.drum(it.d / 2, R - 0.2, 0, top + (near ? 0.4 : 0), top + R * 0.62, 'pasture', n);
      if (near) { g.slab(0, it.d / 2 - R, y + 0.9, 1.5, 0.9); g.door(0, it.y, 0.7, 0.8); }
    },
    grave(g, it, r, near) {
      const h = it.w / 2 - 0.1, y = it.y, v = it.d - 0.3, foot = v - 0.12, k = 0.1, W = 0.46, top = y + 1.3; // v: the front of the stone
      if (near) for (const s of [-1, 1]) g.box(s < 0 ? -h : h - k, s < 0 ? -h + k : h, 0, foot, it.lo, y + 0.08, 'travertine', 'fblrt');
      if (near) g.box(-h + k, h - k, 0, k, it.lo, y + 0.08, 'travertine', 'fbt');
      g.box(-h + k, h - k, near ? k : 0, foot, near ? y : it.lo, y + 0.17, 'pasture', 'fblrt', 0.09);
      g.box(-W - 0.09, W + 0.09, v - 0.12, it.d, it.lo, y + 0.14, 'travertine');
      g.box(-W, W, v, v + 0.18, y + 0.14, top, 'marble', 'fblr');
      g.gable(-W - (near ? 0.05 : 0), W + (near ? 0.05 : 0), v - 0.04, v + 0.22, top + (near ? 0.07 : 0), 0.21, 'marble', 'marble');
      if (!near) return;
      g.box(-W - 0.05, W + 0.05, v - 0.04, v + 0.22, top, top + 0.07, 'marble', 'fblr');
      g.face([[-W - 0.05, v - 0.04, top], [W + 0.05, v - 0.04, top], [W + 0.05, v + 0.22, top], [-W - 0.05, v + 0.22, top]], [0, 0, -1], 'marble');
      const sign = Rome.writing && Rome.writing.SIGNS_CARVED[it.sign];
      if (sign) g.carve(sign, 0, v, top - 0.21, 0.8, it.sign === 'dove' ? 0.4 : 0.27);
      g.words(0, v, y + 0.59, 2 * W - 0.08, 0.5, 0, {});
      // a few flowers laid at the foot of the stone
      const a = r() * 0.24 - 0.12, bloom = pick(r, [['crop_rose', 'crop_violet'], ['crop_violet', 'crop_rose']]);
      g.face([[a - 0.02, foot - 0.44, y + 0.185], [a + 0.02, foot - 0.44, y + 0.185], [a + 0.11, foot - 0.2, y + 0.2], [a - 0.11, foot - 0.2, y + 0.2]], [0, 0, 1], 'foliage_shrub');
      [[-0.09, 0.2], [0, 0.17], [0.09, 0.2], [-0.05, 0.27], [0.05, 0.26]].forEach((p, i) => g.box(a + p[0] - 0.035, a + p[0] + 0.035, foot - p[1] - 0.035, foot - p[1] + 0.035, y + 0.17, y + 0.24, bloom[i % 2], 'fblrt', 0.015));
    },
    pyramid(g, it, r, near) {
      const h = it.w / 2, y = it.y + 0.5, m = it.d / 2, top = [0, m, y + it.w * 1.5];
      g.box(-h, h, 0, it.d, it.lo, y, 'travertine');
      const a = [-h + 0.2, 0.2, y], b = [h - 0.2, 0.2, y], c = [h - 0.2, it.d - 0.2, y], d = [-h + 0.2, it.d - 0.2, y];
      for (const [p, q, n] of [[a, b, [0, -1, 0.3]], [b, c, [1, 0, 0.3]], [c, d, [0, 1, 0.3]], [d, a, [-1, 0, 0.3]]]) g.face([p, q, top], n, 'marble');
      if (near) { g.box(-0.55, 0.55, -0.02, 0.6, y, y + 1.0, 'travertine', 'flrt'); g.words(0, -0.02, y + 0.52, 0.96, 0.8, 0, { wide: true, house: true }); }
    },
  };

  function draw(mb, piece, terrain, surf, grade) {
    const near = !(Rome.lod && Rome.lod.cheap(piece));
    mb.owner('tombs', piece.record.id);
    for (const it of piece.items) DRAW[it.t](new Pen(mb, it, surf, grade), it, rng(it.seed), near);
  }

  /** A tomb of type `t`, `w` wide and `d` deep, with its middle at the origin and its front to -Z: a prop (world/props/art.js). Its slab bears no words. */
  function model(mb, t, w, d, seed) {
    const surf = (key) => { const c = new THREE.Color(Rome.palette[key]), s = [c.r, c.g, c.b]; s.tex = Rome.textures.of(key); return s; };
    const it = { t, w, d, x: 0, z: -d / 2, T: [1, 0], N: [0, 1], lo: -0.3, y: 0.05, seed }, pen = new Pen(mb, it, surf, [0.27, 0.27, 0.27]);
    pen.words = () => {};
    DRAW[t](pen, it, rng(seed), true);
  }

  Rome.tombs = { phase: 'late', index, draw, model, placed, TYPES, settings };
  if (Rome.derived) { Rome.derived.neighbourhood.add('tombs'); Rome.derived.register('tombs', Rome.tombs, 'farms'); } // after the cart yards, before the farms and the trees
})(window.Rome);
