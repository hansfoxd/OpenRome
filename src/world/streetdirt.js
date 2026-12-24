/**
 * Street dirt: the droppings of mules, donkeys and oxen, the dirt that gathers along the kerbs,
 * straw where animals are fed and a little rubbish. A derived source (plan/derived.js) that stores only which stretch of which
 * street lies in a chunk and how dirty it is; the bits are thrown down when a near chunk is drawn, always the same way.
 *
 * How dirty: by the kind of street, more where carts drive, near a gate, a food or cattle market and a cart yard, times the
 * litter of the quarter (plan/quarters.js). There was no street cleaning by the city that we know of: the owners of the houses had to keep the
 * street before them, and dung was gathered to be sold. So the middle of a main street is fairly clean and the lanes are not.
 * No measure survives: all amounts are estimates. The squares, stairs and the Forum Romanum are left as they are. What
 * stands and lies along the walls of the back lanes is in world/lanes.js.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** On 100 m of an ordinary vicus: droppings, drifts along the kerbs, bits of rubbish. */
    dung: 10, drift: 19, refuse: 10,
    kind: { vicus: 1, via_publica: 1.1, clivus: 0.8, via_monumentalis: 0.3, angiportus: 1.7, glareata: 1, terrena: 1 },
    /** Factors where carts drive, near a gate, a market, a cart yard; m that near is. */
    driven: 1.5, gate: 1.8, market: 1.7, yard: 2.2, reach: 110,
    /** Droppings on the open road beyond the city, as a share. */
    open: 0.3,
    /** m over the paving: enough that the two never fight for the same pixel close by. */
    lift: 0.012,
  };
  const MARKET = /^(Macellum|Forum Boarium|Forum Holitorium|Emporium)/;

  function rng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function index(plan) {
    const pieces = [], out = { pieces, cover: [], standins: new Map(), shapes: [] };
    if (!Rome.streetlife || !Rome.carts || !plan.roads || !plan.bounds) return out;
    const forum = Rome.streetlife.forumTest(plan), carts = Rome.streetlife.driven(plan), bu = Rome.carts.builtUp(plan);
    const middle = (r) => r.position || (r.polygon && Rome.geom.centroid(r.polygon));
    const gates = (plan.records('gates') || []).map(middle).filter(Boolean), markets = plan.records('landmarks').concat(plan.records('footprints')).filter((r) => MARKET.test(r.name || '')).map(middle).filter(Boolean);
    const yards = ((plan.derivedSources && plan.derivedSources.cartyards) || { shapes: [] }).shapes.map((s) => s.ring[0]);
    const by = (list, x, z) => list.some((p) => Math.abs(p[0] - x) < settings.reach && Math.hypot(p[0] - x, p[1] - z) < settings.reach);
    const chunks = new Map();
    for (const e of plan.roads.edges) {
      const S = e.samples, k = settings.kind[e.kind];
      if (!S || S.length < 4 || !k) continue;
      for (let a = 0; a < S.length - 1;) {
        const col = plan.chunkCol(S[a].x), row = plan.chunkRow(S[a].z);
        let b = a + 1;
        while (b < S.length - 1 && plan.chunkCol(S[b].x) === col && plan.chunkRow(S[b].z) === row) b++;
        const m = S[(a + b) >> 1], from = a;
        a = b;
        if (!plan.built(m.x, m.z) || forum(m.x, m.z)) continue;
        const town = bu.dist(m.x, m.z) < 10, q = (Rome.quarters && Rome.quarters.at(plan, m.x, m.z).litter) || {}, yard = by(yards, m.x, m.z);
        let dung = settings.dung * k * (q.dung || 1) * (town ? 1 : settings.open);
        if (carts.near(m.x, m.z, 6)) dung *= settings.driven;
        if (by(gates, m.x, m.z)) dung *= settings.gate;
        if (by(markets, m.x, m.z)) dung *= settings.market;
        if (yard) dung *= settings.yard;
        const dirt = town ? k * Math.sqrt((q.refuse || 1) * (q.dung || 1)) : 0;
        const it = { e, a: from, b, dung, drift: settings.drift * dirt, refuse: town ? settings.refuse * k * (q.refuse || 1) : 0, straw: (q.straw || 1) * (yard ? 3 : 1), sherds: q.sherds || 1 };
        const key = col + ',' + row;
        if (!chunks.has(key)) { const id = 'dirt@' + key, p = { id, col, row, record: { id }, items: [], sig: 0 }; chunks.set(key, p); pieces.push(p); out.standins.set(id, { id, kind: 'streetdirt', title: 'Street dirt', category: 'infrastructure', grade: 'D', sourceIds: [], description: 'Droppings, straw and kitchen scraps. Owners had to keep the street before their door clear, and dung was gathered for the gardens.' }); }
        const p = chunks.get(key);
        p.items.push(it);
        p.sig = (Math.imul(p.sig, 31) + Math.round(S[from].x * 10) * 7 + Math.round(S[b].z * 10) * 13 + Math.round(m.half * 100) + Math.round(dung * 10)) >>> 0;
      }
    }
    return out;
  }

  function draw(mb, piece, terrain, surf, grade) {
    if (mb.detail && mb.detail !== 'near') return;
    const solid = mb.solid, L = settings.lift;
    mb.solid = false;
    mb.loose = true;
    mb.owner('streetdirt', piece.record.id);
    const DUNG = surf('dung'), OLD = surf('street_dirt'), HAY = surf('hay');
    for (const it of piece.items) {
      const S = it.e.samples, H = Rome.roads.heights(it.e, terrain), len = (it.b - it.a) * Rome.roadnet.STEP;
      const r = rng(Math.round(S[it.a].x * 10) * 7919 + Math.round(S[it.a].z * 10));
      /** The paving at `f` samples along and v m off the axis: [x, y, z], or null on steps. */
      const at = (f, v, up) => {
        const i = Math.max(0, Math.min(S.length - 2, Math.floor(f))), u = f - i, a = S[i], b = S[i + 1];
        return [a.x + (b.x - a.x) * u + (a.nx + (b.nx - a.nx) * u) * v, H[i] + (H[i + 1] - H[i]) * u + up, a.z + (b.z - a.z) * u + (a.nz + (b.nz - a.nz) * u) * v];
      };
      const level = (f) => { const i = Math.max(1, Math.min(S.length - 3, Math.floor(f))); return !S[i].flush && Math.abs(H[i + 2] - H[i - 1]) < 0.6 && S[i].half > 0.8; };
      const some = (n) => Math.floor((n * len) / 100 + r());
      const flat = (a, b, c, key) => mb.tri(a, b, c, 0, 1, 0, key, grade);
      /** A low heap of `n` sides round (f, v), uneven, `h` high. */
      const heap = (f, v, w, h, n, key) => {
        const top = at(f, v, L + h), ring = [], t0 = r() * 6.3;
        for (let i = 0; i < n; i++) { const t = t0 + (i / n) * 6.283, q = w * (0.75 + r() * 0.5); ring.push(at(f + (Math.cos(t) * q) / Rome.roadnet.STEP, v + Math.sin(t) * q, L * 0.4)); }
        for (let i = 0; i < n; i++) flat(ring[i], ring[(i + 1) % n], top, key);
      };
      const some2 = (f) => S[Math.max(0, Math.min(S.length - 1, Math.round(f)))];

      for (let k = some(it.dung); k > 0; k--) {
        const f = it.a + r() * (it.b - it.a), s = some2(f), side = r() < 0.5 ? 1 : -1, half = s.foot > 0 ? s.carriage : s.half - 0.3;
        // where the animals walk, between the wheels, or pushed aside
        const v = r() < 0.65 ? (r() - 0.5) * half * 0.9 : side * half * (0.6 + r() * 0.3), kind = r();
        if (!level(f)) continue;
        if (kind < 0.28) { heap(f, v, 0.17 + r() * 0.08, 0.035, 7, DUNG); if (r() < 0.5) heap(f + 0.12, v + 0.06, 0.1, 0.02, 5, DUNG); } // an ox
        else if (kind < 0.55) heap(f, v, 0.16 + r() * 0.16, 0.012, 7, r() < 0.5 ? DUNG : OLD); // trodden flat and dry
        else { // a mule: a handful of balls
          heap(f, v, 0.1, 0.07, 5, DUNG);
          for (let i = 3 + Math.floor(r() * 3); i > 0; i--) { const t = r() * 6.3, d = 0.09 + r() * 0.16; heap(f + (Math.cos(t) * d) / 2, v + Math.sin(t) * d, 0.042, 0.05, 4, DUNG); }
        }
      }
      for (let k = some(it.drift); k > 0; k--) { // dirt swept and washed against the kerb, or the wall where there is none
        const f = it.a + r() * (it.b - it.a), s = some2(f), side = r() < 0.5 ? 1 : -1, edge = (s.foot > 0 ? s.carriage : s.half) - 0.01, l = 0.35 + r() * 0.9, w = 0.12 + r() * 0.26, h = 0.025 + r() * 0.035, key = r() < 0.3 ? DUNG : OLD;
        if (!level(f) || !level(f + l) || !level(f - l)) continue;
        const A = at(f - l, side * edge, L), B = at(f - l * 0.25, side * edge, h), C = at(f + l * 0.4, side * edge, h * 0.8), D = at(f + l, side * edge, L);
        const b = at(f - l * 0.3, side * (edge - w), L * 0.5), c = at(f + l * 0.35, side * (edge - w * 0.8), L * 0.5);
        flat(A, B, b, key); flat(B, C, b, key); flat(C, c, b, key); flat(C, D, c, key);
      }
      for (let k = some(it.refuse); k > 0; k--) { // leaves and peelings, sherds, a wisp of straw, by the edge
        const f = it.a + r() * (it.b - it.a), s = some2(f), side = r() < 0.5 ? 1 : -1, edge = s.foot > 0 ? s.carriage : s.half - 0.1, v = side * (edge - 0.1 - r() * 0.5), pick = r() * (1 + it.sherds * 0.6 + it.straw * 0.8);
        if (!level(f)) continue;
        const bits = 2 + Math.floor(r() * 3), what = pick < 1 ? surf(r() < 0.6 ? 'crop_green' : 'stucco_ochre') : pick < 1 + it.sherds * 0.6 ? surf('terracotta') : HAY, thin = what === HAY;
        for (let i = 0; i < bits + (thin ? 3 : 0); i++) {
          const t = r() * 6.3, l = thin ? 0.12 + r() * 0.14 : 0.05 + r() * 0.05, w = thin ? 0.012 : l * 0.7, du = (r() - 0.5) * 0.25, dv = (r() - 0.5) * 0.4, c = Math.cos(t), n = Math.sin(t);
          flat(at(f + du + (c * l) / 2, v + dv + n * l, L), at(f + du - (c * l + n * w) / 2, v + dv - n * l + c * w, L), at(f + du - (c * l - n * w) / 2, v + dv - n * l - c * w, L + (thin ? 0 : 0.02)), what);
        }
      }
    }
    mb.solid = solid;
    mb.loose = false;
  }

  Rome.streetdirt = { phase: 'late', index, draw, settings };
  if (Rome.derived) Rome.derived.register('streetdirt', Rome.streetdirt, 'farms');
})(window.Rome);
