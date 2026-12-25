/**
 * River quays: the stone face, paving, mooring blocks and landing steps that the
 * industrial river districts imply along the Tiber. Nothing here is stored as a record. It is derived from the
 * open Tiber outlines (`data/city/waters.js`), the `docks` and `shipyard` neighbourhoods (`neighbourhoods.js`) and the
 * ground, and registered as a derived source (plan/derived.js), like the waterworks: no CityPlan, massing or schema code.
 *
 *   wall      a tufa and concrete face from just under the water to the quay top, 1.2 m thick
 *   paving    a travertine coping and a paved strip behind it
 *   mooring   a travertine block that bulges from the face every 9 m, for the ships' ropes
 *   steps     a stair down to the water every 70 m, as the Emporium had (Wikipedia, Roman Emporium)
 *
 *   cranes    the platform of a crane every 120 m; the crane that turns on it works with the boats (world/unloading.js)
 *   barges    a flat river barge moored along a straight run of the face, every 90 m, one in three with amphorae aboard
 *   amphorae  a stack of amphorae (K19 part) on the paving strip, every 36 m
 *   outlet    the arched mouth of the Cloaca Maxima where its line meets the river bank (K36)
 *
 * A bank edge is a quay where a docks or shipyard zone lies within NEAR metres of it. Cut edges between two
 * reaches of the river and the banks of the island away from a zone get nothing. Grade D throughout.
 */
(function (Rome) {
  'use strict';

  const isPoint = (p) => Rome.schema.isPoint(p);
  const UP = [0, 1, 0];

  // Dimensions in metres. Estimates (grade D) except where the spec says otherwise.
  const D = {
    near: 25,          // a bank this near a quay zone is a quay
    step: 10,          // longest piece of wall made at once, so the top follows the ground
    below: 1.0,        // the wall goes this far under the water
    set: 0.15,         // the face stands this far inside the water's edge
    wall: 1.2,         // thickness of the face
    paving: 3.5,       // width of the paved strip, coping included
    guests: 58,        // m at the end of the longest quay kept clear of steps, cranes and barges, for ships on a visit (world/warships.js)
    open: 9,           // depth of the working ground along the edge, which nothing is built on
    coping: 0.9,       // width of the travertine coping
    freeMin: 1.8,      // quay top above the water, at least
    freeMax: 4.5,      // and at most
    stepUp: 0.3,       // from one piece to the next, at most
    mooringEvery: 9,
    mooring: { len: 0.7, proud: 0.35, deep: 0.15, high: 0.4, drop: 0.5 },
    stairEvery: 70,
    stair: { half: 1.5, rise: 0.2, tread: 0.32 },
    bridgeMargin: 6,   // a quay keeps this far from the side of a bridge (cutwaters, parapets)
    crane: { every: 120, first: 45, in: 2.2, half: 1.15, clear: 12 }, // its post stands this far in from the face, on a platform of twice `half`
    barge: { every: 90, first: 25, len: 11, half: 1.5, halfBottom: 1.1, high: 0.65, draft: 0.45, off: 0.9, rake: 1.0, aligned: 0.985, clear: 9 },
    amph: { every: 36, first: 14, in: 2.7 },
    outlet: { reach: 80, half: 4.5, depth: 3.0, tunnel: 3.5, r: 1.65, ring: 0.5, invert: 0.15, springing: 1.3, headTop: 4.4 },
    landing: { reach: 18, ramp: 5, rampTread: 1.0, tread: 0.4 }, // wide landing steps (Portus Tiberinus) and the ramp beside them
  };

  const KIND = 'quay';
  const WORDS = [
    'River quay', 'river',
    'The stone face of the river bank at a port: a wall under a paved strip with mooring blocks and landing steps.',
  ];

  function ringDistance(x, z, ring) {
    if (Rome.geom.pointInRing(x, z, ring)) return 0;
    let best = Infinity;
    for (let i = 0; i < ring.length; i++) {
      best = Math.min(best, Rome.geom.distToSegment(x, z, ring[i], ring[(i + 1) % ring.length]).d);
    }
    return best;
  }

  const ringOk = (ring) => Array.isArray(ring) && ring.length >= 3 && ring.every(isPoint);

  /** Rings of the open river, and of the zones where ships were handled. */
  function sources(plan) {
    const rivers = plan.records('waters').filter((r) => r.state === 'open' && r.type === 'river' && ringOk(r.polygon));
    const zones = plan.records('neighbourhoods').filter(
      (r) => r.density === 'industrial' && (r.trade === 'docks' || r.trade === 'shipyard') && ringOk(r.polygon)
    );
    return { rivers, zones };
  }

  /** The quarters that keep the bank before them open without a quay: stores and shops that look on the river over a covered walk (plan/blocks.js, TRADES). */
  const openBanks = (plan) => plan.records('neighbourhoods').filter((r) => r.density === 'industrial' && r.trade === 'riverside' && ringOk(r.polygon));

  /** Bridge landmarks (`bridge` {length, width, landing}): centre, axis, left normal and the half width kept clear. */
  function bridges(plan) {
    const out = [];
    for (const r of plan.records('landmarks')) {
      const b = r.bridge;
      if (!b || !isPoint(r.position)) continue;
      const h = ((r.headingDeg || 0) * Math.PI) / 180;
      out.push({ id: r.id, c: r.position, d: [Math.sin(h), -Math.cos(h)], left: [-Math.cos(h), -Math.sin(h)],
        len: b.length, half: b.width / 2 + D.bridgeMargin, landing: b.landing || null });
    }
    return out;
  }

  function onBridge(br, x, z) {
    const dx = x - br.c[0], dz = z - br.c[1];
    return Math.abs(dx * br.d[0] + dz * br.d[1]) <= br.len / 2 && Math.abs(dx * br.left[0] + dz * br.left[1]) <= br.half;
  }

  /** Where a bridge's landing is: the water's edge on the axis at its `end`, moved `offset` m to the left. */
  function landings(brs, rivers) {
    const out = [];
    for (const br of brs) {
      const L = br.landing;
      if (!L) continue;
      const sgn = L.end < 0 ? -1 : 1;
      let t = 0;
      const at = (u) => [br.c[0] + br.d[0] * sgn * u, br.c[1] + br.d[1] * sgn * u];
      while (t < br.len && rivers.some((r) => Rome.geom.pointInRing(at(t)[0], at(t)[1], r.polygon))) t++;
      const e = at(t);
      out.push({ id: br.id, p: [e[0] + br.left[0] * L.offset, e[1] + br.left[1] * L.offset], width: L.width || 12, best: null });
    }
    return out;
  }

  /**
   * Bank pieces: [{ id, a, b, n, water, zone }] with a to b along the edge and `n` the unit normal pointing
   * onto the land. Edges are cut into pieces of at most D.step.
   */
  function banks(plan, zones = sources(plan).zones, near = D.near) {
    const { rivers } = sources(plan);
    const out = [];
    const brs = bridges(plan);
    const lands = landings(brs, rivers);
    for (const rec of rivers) {
      const ring = rec.polygon;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 1) continue;
        const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        // The normal that points out of this reach.
        let n = [-dz, dx];
        if (Rome.geom.pointInRing(mx + n[0] * 2, mz + n[1] * 2, ring)) n = [dz, -dx];
        // Land only: a cut edge between two reaches has more river on the far side.
        if (rivers.some((o) => o !== rec && Rome.geom.pointInRing(mx + n[0] * 2, mz + n[1] * 2, o.polygon))) continue;
        const pieces = Math.max(1, Math.ceil(len / D.step));
        for (let k = 0; k < pieces; k++) {
          const p = [a[0] + dx * len * k / pieces, a[1] + dz * len * k / pieces];
          const q = [a[0] + dx * len * (k + 1) / pieces, a[1] + dz * len * (k + 1) / pieces];
          const cx = (p[0] + q[0]) / 2 + n[0] * 3, cz = (p[1] + q[1]) / 2 + n[1] * 3;
          const mx2 = (p[0] + q[0]) / 2, mz2 = (p[1] + q[1]) / 2;
          if (brs.some((br) => onBridge(br, mx2, mz2) || onBridge(br, cx, cz))) continue; // never wall across a bridge
          let zone = zones.find((z) => ringDistance(cx, cz, z.polygon) <= near);
          const land = lands.find((l) => Math.hypot(mx2 - l.p[0], mz2 - l.p[1]) <= D.landing.reach);
          if (!zone && land) zone = { id: 'landing-' + land.id };
          if (!zone) continue;
          const piece = { id: rec.id + '-' + i + '-' + k, rec, a: p, b: q, n, zone, water: Number.isFinite(rec.surface) ? rec.surface : 6.0 };
          for (const l of lands) {
            const q2 = Rome.geom.distToSegment(l.p[0], l.p[1], p, q);
            if (q2.d <= D.landing.reach && (!l.best || q2.d < l.best.d)) l.best = { d: q2.d, piece, t: q2.t, l };
          }
          out.push(piece);
        }
      }
    }
    for (const l of lands) if (l.best) l.best.piece.landing = { at: l.best.t * Math.hypot(l.best.piece.b[0] - l.best.piece.a[0], l.best.piece.b[1] - l.best.piece.a[1]), width: l.width };
    return out;
  }

  /** Collects triangles { v, n, k, solid } in a frame: s along `dir`, t to its left, y up. */
  class Shape {
    constructor(at, dir, items) { this.o = at; this.u = dir; this.items = items; }

    p(s, y, t) { return [this.o[0] + this.u[0] * s - this.u[1] * t, y, this.o[1] + this.u[1] * s + this.u[0] * t]; }

    quad(a, b, c, d, n, k, solid = true) {
      this.items.push({ v: [a, b, c], n, k, solid });
      this.items.push({ v: [a, c, d], n, k, solid });
    }

    /** A square beam of side w from a to b, each [s, y, t]; ends left open. */
    prism(a, b, w, k, solid = false) {
      const A = this.p(a[0], a[1], a[2]), B = this.p(b[0], b[1], b[2]);
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
      const l = Math.hypot(d[0], d[1], d[2]) || 1;
      d[0] /= l; d[1] /= l; d[2] /= l;
      let sd = [d[2], 0, -d[0]]; // d x up, horizontal
      const sl = Math.hypot(sd[0], sd[2]);
      sd = sl < 1e-6 ? [1, 0, 0] : [sd[0] / sl, 0, sd[2] / sl];
      const up = [sd[1] * d[2] - sd[2] * d[1], sd[2] * d[0] - sd[0] * d[2], sd[0] * d[1] - sd[1] * d[0]];
      const h = w / 2;
      const c = (P, x, y) => [P[0] + sd[0] * x * h + up[0] * y * h, P[1] + sd[1] * x * h + up[1] * y * h, P[2] + sd[2] * x * h + up[2] * y * h];
      const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let i = 0; i < 4; i++) {
        const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % 4];
        const n = [sd[0] * (x0 + x1) / 2 + up[0] * (y0 + y1) / 2, sd[1] * (x0 + x1) / 2 + up[1] * (y0 + y1) / 2, sd[2] * (x0 + x1) / 2 + up[2] * (y0 + y1) / 2];
        const nl = Math.hypot(n[0], n[1], n[2]) || 1;
        this.quad(c(A, x0, y0), c(B, x0, y0), c(B, x1, y1), c(A, x1, y1), [n[0] / nl, n[1] / nl, n[2] / nl], k, solid);
      }
    }

    /** A block s0..s1, t0..t1, y0..y1 with no underside. */
    box(s0, s1, t0, t1, y0, y1, k, solid = true) {
      const p = (s, y, t) => this.p(s, y, t);
      const L = [-this.u[1], 0, this.u[0]], A = [this.u[0], 0, this.u[1]];
      const neg = (v) => [-v[0], -v[1], -v[2]];
      this.quad(p(s0, y1, t0), p(s1, y1, t0), p(s1, y1, t1), p(s0, y1, t1), UP, k, solid);
      this.quad(p(s0, y0, t1), p(s1, y0, t1), p(s1, y1, t1), p(s0, y1, t1), L, k, solid);
      this.quad(p(s0, y0, t0), p(s1, y0, t0), p(s1, y1, t0), p(s0, y1, t0), neg(L), k, solid);
      this.quad(p(s1, y0, t0), p(s1, y0, t1), p(s1, y1, t1), p(s1, y1, t0), A, k, solid);
      this.quad(p(s0, y0, t0), p(s0, y0, t1), p(s0, y1, t1), p(s0, y1, t0), neg(A), k, solid);
    }
  }

  /**
   * How high each piece lies, as `top`, with `low`, the lowest ground under its paving. The top is the ground a few metres inland,
   * within bounds, so the paving never sinks below it; along a run it changes by no more than a step a person can take.
   */
  function level(list, ground) {
    for (const b of list) {
      let hi = -Infinity, lo = Infinity;
      for (const back of [1, 3, D.paving]) for (const u of [0, 0.5, 1]) {
        const h = ground.heightAt(b.a[0] + (b.b[0] - b.a[0]) * u + b.n[0] * (D.set + back), b.a[1] + (b.b[1] - b.a[1]) * u + b.n[1] * (D.set + back));
        hi = Math.max(hi, h); lo = Math.min(lo, h);
      }
      b.top = Math.min(Math.max(hi + 0.05, b.water + D.freeMin), b.water + D.freeMax);
      b.low = lo;
    }
    const joined = (p, q) => Math.hypot(p.b[0] - q.a[0], p.b[1] - q.a[1]) < 0.1;
    for (let k = 1; k < list.length; k++) if (joined(list[k - 1], list[k])) list[k].top = Math.max(list[k].top, list[k - 1].top - D.stepUp);
    for (let k = list.length - 2; k >= 0; k--) if (joined(list[k], list[k + 1])) list[k].top = Math.max(list[k].top, list[k + 1].top - D.stepUp);
  }

  /** The face, paving and moorings of one piece, and the stairs when `stairAt` is a metre along it. */
  function build(b, ground, items, stairAt) {
    const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
    const d = [(b.b[0] - b.a[0]) / len, (b.b[1] - b.a[1]) / len];
    const sh = new Shape(b.a, d, items);
    // Which side of the frame is the land: t is to the left, n is the land's normal.
    const sg = b.n[0] * -d[1] + b.n[1] * d[0] > 0 ? 1 : -1;
    const tr = (t0, t1) => (sg > 0 ? [t0, t1] : [-t1, -t0]);

    const top = b.top, lo = b.low;
    const base = b.water - D.below;

    const w = tr(D.set, D.set + D.wall);
    sh.box(0, len, w[0], w[1], base, top - 0.3, 'tufa');
    const cop = tr(D.set, D.set + D.coping);
    sh.box(0, len, cop[0], cop[1], top - 0.3, top, 'travertine');
    const pav = tr(D.set + D.coping, D.set + D.paving);
    sh.box(0, len, pav[0], pav[1], Math.min(top - 0.3, lo - 0.4), top - 0.05, 'travertine_paving');

    // Mooring blocks bulge from the face: one at each multiple of `mooringEvery` along the edge.
    const m = D.mooring;
    const first = Math.ceil(b.cum / D.mooringEvery) * D.mooringEvery - b.cum;
    for (let s = first; s < len; s += D.mooringEvery) {
      const t = tr(D.set - m.proud, D.set + m.deep);
      sh.box(Math.max(0, s - m.len / 2), Math.min(len, s + m.len / 2), t[0], t[1], top - m.drop, top - m.drop + m.high, 'travertine');
    }

    // Landing steps, going down to the water along the edge's normal.
    const flight = (at, half, tread, off) => {
      const c = [b.a[0] + d[0] * at, b.a[1] + d[1] * at];
      const out = [-b.n[0], -b.n[1]];
      const st = new Shape([c[0] - out[0] * D.set, c[1] - out[1] * D.set], out, items);
      const drop = top - (b.water + 0.1);
      const n = Math.max(1, Math.ceil(drop / D.stair.rise));
      const rise = drop / n;
      for (let k = 1; k <= n; k++) {
        const y1 = top - rise * k;
        st.box(-0.1, tread * k, off - half, off + half, y1 - rise, y1, 'travertine');
      }
    };
    if (stairAt !== null) flight(stairAt, D.stair.half, D.stair.tread, 0);
    // Portus Tiberinus: a wide flight with a stepped cart ramp beside it
    if (b.landing) {
      const at = Math.min(Math.max(b.landing.at, 1), len - 1);
      const hw = b.landing.width / 2;
      flight(at, hw, D.landing.tread, 0);
      const rw = D.landing.ramp / 2;
      flight(at, rw, D.landing.rampTread, hw + rw + 1);
    }
    return { top };
  }


  const K19 = 'K19_street_clutter';
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };

  /** The frame of a piece: its direction, and `sg` so that landward distance tl is t = sg * tl. */
  function frame(b) {
    const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
    const d = [(b.b[0] - b.a[0]) / len, (b.b[1] - b.a[1]) / len];
    const sg = b.n[0] * -d[1] + b.n[1] * d[0] > 0 ? 1 : -1;
    return { len, d, sg };
  }

  /** The platform of a crane at `s` metres along the piece, and the ring on it that the crane turns on: what turns is drawn by render/boats.js, as it works (world/unloading.js). */
  function crane(b, top, s, items) {
    const { d, sg } = frame(b), C = D.crane, y0 = top - 0.05, sh = new Shape(b.a, d, items), m = D.set + C.in;
    const at = (w) => (sg > 0 ? [m - w, m + w] : [-m - w, -m + w]);
    for (const [w, h0, h1, k] of [[C.half, -0.2, 0.3, 'timber'], [C.half * 0.62, 0.3, 0.42, 'wood_weathered']]) { const t = at(w); sh.box(s - w, s + w, t[0], t[1], y0 + h0, y0 + h1, k); }
    return { x: b.a[0] + d[0] * s + b.n[0] * m, z: b.a[1] + d[1] * s + b.n[1] * m, top: y0, n: b.n };
  }

  /** A flat river barge lying along the face at `s` (its middle), the water at `water`. */
  function barge(b, s, items, seed) {
    const { d, sg } = frame(b);
    const G = D.barge, y1 = b.water + G.high, y0 = b.water - G.draft;
    const sh = new Shape(b.a, d, items);
    const mid = -(G.off + G.half); // water-ward, from the outline
    const T = (w) => sg * (mid + w); // across the barge: w to the landward side
    const hl = G.len / 2;
    const P = (ss, y, w) => sh.p(s + ss, y, T(w));
    const n = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const L = [-d[1], 0, d[0]];
    const side = (w, wb, dir) => { // the hull's side at width w on top and wb at the bottom, facing `dir`
      const nn = n(L[0] * dir * sg, 0.35, L[2] * dir * sg);
      sh.quad(P(-hl + G.rake, y0, wb), P(hl - G.rake, y0, wb), P(hl, y1, w), P(-hl, y1, w), nn, 'wood_weathered');
    };
    side(G.half, G.halfBottom, 1); side(-G.half, -G.halfBottom, -1);
    for (const e of [-1, 1]) { // the raked ends
      const nn = n(d[0] * e, 0.6, d[1] * e);
      sh.quad(P(e * (hl - G.rake), y0, -G.halfBottom), P(e * (hl - G.rake), y0, G.halfBottom), P(e * hl, y1, G.half), P(e * hl, y1, -G.half), nn, 'wood_weathered');
    }
    sh.quad(P(-hl + G.rake, y0, -G.halfBottom), P(hl - G.rake, y0, -G.halfBottom), P(hl - G.rake, y0, G.halfBottom), P(-hl + G.rake, y0, G.halfBottom), [0, -1, 0], 'wood_weathered');
    sh.quad(P(-hl, y1 - 0.08, -G.half), P(hl, y1 - 0.08, -G.half), P(hl, y1 - 0.08, G.half), P(-hl, y1 - 0.08, G.half), UP, 'timber'); // the deck
    // a raised gunwale along each side
    for (const w of [-G.half, G.half - 0.12]) {
      const a0 = sg * (mid + w), a1 = sg * (mid + w + 0.12);
      sh.box(s - hl, s + hl, Math.min(a0, a1), Math.max(a0, a1), y1 - 0.08, y1 + 0.18, 'wood_weathered');
    }
    // a stub mast with its furled sail, and the cargo
    sh.prism([s + 1.2, y1 - 0.08, T(0)], [s + 1.2, y1 + 3.0, T(0)], 0.2, 'timber');
    sh.prism([s + 1.2, y1 + 2.7, T(-1.3)], [s + 1.2, y1 + 2.7, T(1.3)], 0.12, 'hemp');
    const aboard = seed < 0.34;
    const crates = [[-3.4, 1.0, 0.6], [-2.4, 0.9, 0.6], [3.2, 1.1, 0.5]];
    for (const [c0, w, h] of crates) {
      if (aboard && c0 < 0) continue;
      const a0 = sg * (mid - w / 2), a1 = sg * (mid + w / 2);
      sh.box(s + c0 - 0.5, s + c0 + 0.5, Math.min(a0, a1), Math.max(a0, a1), y1 - 0.08, y1 - 0.08 + h, 'timber');
    }
    if (aboard) {
      const o = sh.p(s - 2.3, y1 - 0.06, T(0));
      items.push({ m: K19, p: 'amphora_stack', o, ax: d, ay: [d[1], -d[0]], s: [1, 1, 1], solid: false });
    }
  }

  /** A stack of amphorae (a K19 part) on the paving strip, backed toward the land, `s` m along. */
  function amphorae(b, top, s, items, seed) {
    const { d } = frame(b);
    const c = [b.a[0] + d[0] * s + b.n[0] * (D.set + D.amph.in), b.a[1] + d[1] * s + b.n[1] * (D.set + D.amph.in)];
    items.push({ m: K19, p: seed < 0.5 ? 'amphora_stack' : 'amphora_group', o: [c[0], top - 0.02, c[1]], ax: [-b.n[1], b.n[0]], ay: [b.n[0], b.n[1]], s: [1, 1, 1], solid: false });
  }

  /**
   * The mouth of the Cloaca Maxima (K36): where the last point of the sewer's line is nearest the river bank, a
   * tufa headwall with an arch 3.3 m across ringed with travertine, and the dark tunnel behind it.
   */
  function outlet(plan, ground, rivers, put) {
    const wc = plan.records('watercourses').find((r) => r.name === 'Cloaca Maxima' && Array.isArray(r.points) && r.points.length >= 2);
    if (!wc) return;
    const e = wc.points[wc.points.length - 1];
    let best = null;
    for (const rec of rivers) {
      const ring = rec.polygon;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        const q = Rome.geom.distToSegment(e[0], e[1], a, c);
        if (!best || q.d < best.d) best = { d: q.d, rec, a, c, t: q.t };
      }
    }
    if (!best || best.d > D.outlet.reach) return;
    const { rec, a, c } = best;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const d = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    let n = [-d[1], d[0]];
    if (Rome.geom.pointInRing(mx + n[0] * 2, mz + n[1] * 2, rec.polygon)) n = [d[1], -d[0]];
    const at = [a[0] + (c[0] - a[0]) * best.t, a[1] + (c[1] - a[1]) * best.t];
    const water = Number.isFinite(rec.surface) ? rec.surface : 6.0;
    const sg = n[0] * -d[1] + n[1] * d[0] > 0 ? 1 : -1;
    const items = [];
    const sh = new Shape(at, d, items);
    const O = D.outlet;
    let hi = -Infinity;
    for (const back of [1, 3, 6]) hi = Math.max(hi, ground.heightAt(...(() => { const q = sh.p(0, 0, sg * (D.set + back)); return [q[0], q[2]]; })()));
    const top = Math.max(Math.min(Math.max(hi + 0.05, water + D.freeMin), water + D.freeMax), water + O.headTop);
    const base = water - D.below;
    const front = D.set - 0.3, back = D.set + O.depth, inner = D.set + O.tunnel + O.depth;
    const T = (tl) => sg * tl;
    const P = (s, y, tl) => sh.p(s, y, T(tl));
    const out = [-n[0], 0, -n[1]]; // water-ward
    const inn = [n[0], 0, n[1]];
    const r = O.r, yb = water + O.invert, ys = yb + O.springing;
    // the arch curve: N segments from the left springing to the right
    const N = 12, arch = [];
    for (let i = 0; i <= N; i++) { const th = Math.PI * i / N; arch.push([-r * Math.cos(th), ys + r * Math.sin(th)]); }
    const tb = (t0, t1) => (sg > 0 ? [T(t0), T(t1)] : [T(t1), T(t0)]);
    // piers either side, and the wall above the arch
    const W = O.half, R = r + O.ring;
    let tt = tb(front, back);
    sh.box(-W, -R, tt[0], tt[1], base, top, 'tufa');
    sh.box(R, W, tt[0], tt[1], base, top, 'tufa');
    sh.box(-R, R, tt[0], tt[1], base, yb - 0.05, 'tufa'); // under the invert
    sh.quad(P(-R, top, front), P(R, top, front), P(R, top, back), P(-R, top, back), UP, 'tufa');
    for (let i = 0; i < N; i++) {
      const [s0, y0] = arch[i], [s1, y1] = arch[i + 1];
      const hi0 = Math.max(y0, y1);
      sh.quad(P(s0, y0, front), P(s1, y1, front), P(s1, top, front), P(s0, top, front), out, 'tufa'); // face above
      sh.quad(P(s0, y0, front), P(s1, y1, front), P(s1, y1, inner), P(s0, y0, inner), [0, -1, 0], 'sewer_dark', false); // soffit
      void hi0;
    }
    sh.quad(P(-R, ys, front), P(-r, ys, front), P(-r, top, front), P(-R, top, front), out, 'tufa');
    sh.quad(P(r, ys, front), P(R, ys, front), P(R, top, front), P(r, top, front), out, 'tufa');
    // the travertine ring round the arch and its two jambs, a little proud of the face
    const pf = front - 0.05;
    for (let i = 0; i < N; i++) {
      const th0 = Math.PI * i / N, th1 = Math.PI * (i + 1) / N;
      const o0 = [-R * Math.cos(th0), ys + R * Math.sin(th0)], o1 = [-R * Math.cos(th1), ys + R * Math.sin(th1)];
      sh.quad(P(arch[i][0], arch[i][1], pf), P(arch[i + 1][0], arch[i + 1][1], pf), P(o1[0], o1[1], pf), P(o0[0], o0[1], pf), out, 'travertine');
    }
    sh.quad(P(-R, yb - 0.05, pf), P(-r, yb - 0.05, pf), P(-r, ys, pf), P(-R, ys, pf), out, 'travertine');
    sh.quad(P(r, yb - 0.05, pf), P(R, yb - 0.05, pf), P(R, ys, pf), P(r, ys, pf), out, 'travertine');
    sh.quad(P(-0.35, ys + R, pf - 0.05), P(0.35, ys + R, pf - 0.05), P(0.35, ys + R + 0.55, pf - 0.05), P(-0.35, ys + R + 0.55, pf - 0.05), out, 'travertine'); // keystone
    // inside: walls, floor with the stream, and the end
    sh.quad(P(-r, yb, front), P(-r, yb, inner), P(-r, ys, inner), P(-r, ys, front), inn, 'sewer_dark', false);
    sh.quad(P(r, yb, front), P(r, yb, inner), P(r, ys, inner), P(r, ys, front), inn, 'sewer_dark', false);
    sh.quad(P(-r, yb, front), P(r, yb, front), P(r, yb, inner), P(-r, yb, inner), UP, 'sewer_dark', false);
    const pts = [[-r, yb]].concat(arch, [[r, yb]]);
    for (let i = 0; i < pts.length - 1; i++) {
      items.push({ v: [P(0, yb, inner), P(pts[i][0], pts[i][1], inner), P(pts[i + 1][0], pts[i + 1][1], inner)], n: out, k: 'sewer_dark', solid: false });
    }
    // the stream: a strip along the floor that falls to the river
    sh.quad(P(-0.7, yb + 0.03, inner), P(0.7, yb + 0.03, inner), P(0.7, yb + 0.03, front), P(-0.7, yb + 0.03, front), UP, 'water', false);
    sh.quad(P(-0.7, yb + 0.03, front), P(0.7, yb + 0.03, front), P(0.7, water + 0.02, front - 1.6), P(-0.7, water + 0.02, front - 1.6), n.length ? [out[0] * 0.3, 0.95, out[2] * 0.3] : UP, 'water', false);
    put('cloaca-outlet', at, items, ['Cloaca Maxima outlet', 'water', 'The arched mouth of the great sewer in the bank of the Tiber, a tufa headwall with a travertine ring.']);
  }

  /** `index(plan, ground)` -> { pieces, cover, standins } in the shape plan/derived.js files by chunk. */
  function index(plan, ground) {
    const pieces = new Map();
    const standins = new Map();
    const put = (id, at, items, words) => {
      const col = plan.chunkCol(at[0]), row = plan.chunkRow(at[1]);
      const pid = id + '@' + col + ',' + row;
      let sig = 0;
      for (const it of items) { const a = it.v ? it.v[0] : it.o; sig = (sig * 31 + Math.round(a[0] * 100) * 7 + Math.round(a[1] * 100) * 13 + Math.round(a[2] * 100)) >>> 0; }
      if (!pieces.has(pid)) pieces.set(pid, { id: pid, col, row, record: { id }, items, sig });
      else { const p = pieces.get(pid); p.items.push(...items); p.sig = (p.sig + sig) >>> 0; }
      if (!standins.has(id)) {
        const w = words || WORDS;
        standins.set(id, { id, kind: KIND, title: w[0], category: w[1], description: w[2], grade: 'D', sourceIds: [] });
      }
    };

    // Walk each reach's edges in order, so that moorings, steps and gear keep their spacing along a run.
    let cum = 0, nextStair = D.stairEvery / 2;
    const last = { stair: -99, crane: -99, barge: -99 }; // m along the walk: steps keep clear of the boats that lie at a crane or are moored for good
    plan._quayStairs = []; // where steps go down to the water, [x, z]
    let nextCrane = D.crane.first, nextBarge = D.barge.first, nextAmph = D.amph.first;
    const list = banks(plan);
    level(list, ground);
    const same = (p, q) => p && q && p.rec === q.rec && Math.hypot(p.b[0] - q.a[0], p.b[1] - q.a[1]) < 0.01;
    const dirOf = (p) => { const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1; return [(p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l]; };
    plan._quayTops = []; // the pieces with a paved strip, and how high it lies; and where the cranes stand (world/unloading.js)
    plan._quayCranes = [];
    plan._quayBarges = []; // where the moored barges lie, [x, z]: the boats of the river keep off them (world/boats.js)
    const visit = new Set(guests(list, bridges(plan)));
    plan._quayGuests = Array.from(visit);
    list.forEach((b, k) => {
      const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
      b.cum = cum;
      let stairAt = null;
      const steps = Math.max(0, nextStair - cum);
      if (steps < len && !visit.has(b) && cum + steps - last.crane > D.crane.clear && cum + steps - last.barge > D.barge.clear) {
        stairAt = steps; last.stair = cum + steps; nextStair = Math.max(nextStair, cum) + D.stairEvery;
        plan._quayStairs.push([b.a[0] + ((b.b[0] - b.a[0]) * steps) / len, b.a[1] + ((b.b[1] - b.a[1]) * steps) / len]);
      }
      const items = [];
      const { top } = build(b, ground, items, stairAt);
      plan._quayTops.push({ a: b.a, b: b.b, n: b.n, top });
      const seed = hash(b.id);
      if (!b.landing) {
        const taken = visit.has(b);
        if (cum + len > nextAmph) { const s = Math.min(Math.max(nextAmph - cum, 1), len - 1); amphorae(b, top, s, items, seed); nextAmph += D.amph.every; }
        if (!taken && cum + len > nextCrane && cum - last.stair > D.crane.clear && len > 6) { last.crane = cum + len; plan._quayCranes.push(crane(b, top, Math.min(Math.max(nextCrane - cum, 3), len - 3), items)); nextCrane += D.crane.every; }
        if (!taken && cum + len > nextBarge && len > 6 && cum + len / 2 - last.stair > D.barge.clear) {
          // only along a straight run, where the hull lies parallel to the face
          const p = list[k - 1], q = list[k + 1], dd = dirOf(b);
          const ok = same(p, b) && same(b, q) && dirOf(p)[0] * dd[0] + dirOf(p)[1] * dd[1] > D.barge.aligned && dirOf(q)[0] * dd[0] + dirOf(q)[1] * dd[1] > D.barge.aligned;
          nextBarge += ok ? D.barge.every : 10;
          if (ok) {
            last.barge = cum + len / 2;
            barge(b, len / 2, items, hash(b.id + 'b'));
            const out = D.barge.off + D.barge.half;
            plan._quayBarges.push([(b.a[0] + b.b[0]) / 2 - b.n[0] * out, (b.a[1] + b.b[1]) / 2 - b.n[1] * out]);
          }
        }
      }
      cum += len;
      const mid = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2];
      put('quay-' + b.rec.id + '~' + b.zone.id, mid, items);
    });
    outlet(plan, ground, sources(plan).rivers, put);
    return { pieces: Array.from(pieces.values()), cover: [], standins, shapes: working(list.concat(banks(plan, openBanks(plan), 2).filter((b) => !b.landing && !list.some((q) => q.id === b.id)))) };
  }

  /** The pieces of the stretch for ships on a visit: the end of the longest run of quay that is nearer to a bridge. */
  function guests(list, brs) {
    let run = [], best = [], long = 0;
    const length = (r) => r.reduce((t, b) => t + Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), 0);
    list.forEach((b, k) => {
      const p = list[k - 1];
      if (!p || p.rec !== b.rec || Math.hypot(p.b[0] - b.a[0], p.b[1] - b.a[1]) > 0.1) run = [];
      run.push(b);
      if (length(run) > long) { long = length(run); best = run; }
    });
    if (long < D.guests * 3 || !brs.length) return [];
    const far = (p) => Math.min(...brs.map((br) => Math.hypot(br.c[0] - p[0], br.c[1] - p[1]))), from = far(best[0].a) < far(best[best.length - 1].b) ? best.slice() : best.slice().reverse(), out = [];
    while (from.length && length(out) < D.guests) out.push(from.shift());
    return out;
  }

  /** The open ground along the quays and before the riverside stores, as occupancy shapes: the houses and stores laid out after them stand back from it. */
  function working(list) {
    return list.filter((b) => !b.landing).map((b) => {
      const l = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), d = [(b.b[0] - b.a[0]) / l, (b.b[1] - b.a[1]) / l];
      const at = (s, m) => [b.a[0] + d[0] * s + b.n[0] * m, b.a[1] + d[1] * s + b.n[1] * m]; // a metre over at either end closes the bends
      return { kind: 'quays', record: null, ring: [at(-1, 0), at(l + 1, 0), at(l + 1, D.open), at(-1, D.open)], cover: false };
    });
  }

  /** Draws a piece into `mb`. Model parts (amphorae) are left out beyond the near level of detail. */
  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    const small = mb.detail && mb.detail !== 'near';
    mb.owner('quays', piece.record.id);
    for (const it of piece.items) {
      if (!it.m) {
        mb.solid = it.solid;
        mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
        continue;
      }
      if (small) continue;
      const model = Rome.models.get(it.m);
      const parts = model && model[it.p];
      if (!parts) continue;
      mb.solid = it.solid;
      const [ox, oy, oz] = it.o, [ax, az] = it.ax, [bx, bz] = it.ay, [sx, sy, sz] = it.s;
      for (const part of parts) {
        const base = surf(part.key), pp = part.positions, ix = part.indices, ao = part.ao;
        const v = (i, k) => {
          const along = pp[i * 3] * sx, o = -pp[i * 3 + 2] * sy;
          const q = [ox + ax * along + bx * o, oy + pp[i * 3 + 1] * sz, oz + az * along + bz * o];
          if (ao) q[3] = ao[k] / 255;
          return q;
        };
        for (let k = 0; k < ix.length; k += 3) mb.raw(v(ix[k], k), v(ix[k + 1], k + 1), v(ix[k + 2], k + 2), base, grade);
      }
    }
    mb.solid = solid;
  }

  Rome.quays = { banks, bridges, index, draw, WORDS, D };
  if (Rome.derived) Rome.derived.register('quays', Rome.quays);
})(window.Rome);
