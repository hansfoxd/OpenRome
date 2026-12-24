/**
 * Seating (K33): the rows of the Colosseum and the Circus Maximus, generated in code
 * on top of the solid cavea of their models. The model gives the slope of each maenianum; this puts a sawtooth of
 * treads and risers on it, stairs in the aisles between the wedges (cunei), the dark mouths of the vomitoria in the
 * walls between the tiers, the podium parapet, and what the two buildings have of their own: the imperial
 * boxes of the Colosseum; the carceres gates, the starting line and the lap counters of the Circus.
 *
 * Nothing here is placed by hand. A table per model id (`SPECS`) names the tiers by the same offsets and heights
 * as the model's build script (keep the two in step), and a path (the oval of the Colosseum, the stadium
 * outline of the Circus) gives every point of a row. The geometry is built once per model and level in the model's
 * own frame (a template) and stamped into each chunk mesh that draws the landmark, so it costs the same as a
 * model: merged into the chunk, one mesh.
 *
 *   near  full rows (about 0.9 m a step), aisles, vomitoria, parapet, boxes, gates, lap counters.
 *   mid   rows three times as coarse, on the tiers the L1 model shares with L0; nothing else.
 *   far   nothing (the L1 slope is enough from there).
 *
 * Hook for seated crowds: `Rome.seating.rows(record, terrain)` lists every row of seat as a line in world
 * coordinates (see below). Nothing draws spectators yet; crowdgen can place people along these lines.
 */
(function (Rome) {
  'use strict';

  const settings = {
    drop: 0.25,        // risers reach this far below the slope, so a chord across a bay never shows a gap
    inset: 0.05,       // the first riser of a tier stands this far from the wall below it (no coplanar faces)
    riserAo: 0.72,     // risers a little darker than treads, so the rows read from afar
    aisleAo: 0.9,
    midRiser: 3,       // mid detail: riser height times this
    aisleWidth: 1.6,
    endInset: 0.05,    // an open path's rows stop this far short of the end cap of the model
    /** Seated crowd hook (not drawn): spacing of seats along a row, m. */
    seatSpacing: 0.55,
  };

  // ---------------------------------------------------------------- paths
  // A path is a closed or open run of vertices round the arena. `vert(o, k)` is vertex k at offset `o` outwards from
  // the line the model's cavea sweep is measured from (the same offsets as its build script), `aisle(k)` says where
  // a stair goes, `centre(x, y)` the point of the arena axis nearest a point (to tell outward from inward).

  /** The Colosseum's oval: the equal-arc bays of models/M14_colosseum_build.py, offset along the mitred normals. */
  function ovalPath(A, B, NB) {
    const n = 40000, th = new Float64Array(n + 1), cum = new Float64Array(n + 1);
    let px = A, py = 0;
    for (let k = 1; k <= n; k++) {
      th[k] = 2 * Math.PI * k / n;
      const x = A * Math.cos(th[k]), y = B * Math.sin(th[k]);
      cum[k] = cum[k - 1] + Math.hypot(x - px, y - py);
      px = x; py = y;
    }
    const L = cum[n], P = [], U = [], N = [], MI = [];
    for (let k = 0; k < NB; k++) {
      const s = ((((k - 0.5) / NB) % 1) + 1) % 1 * L;
      let lo = 0, hi = n - 1; // first j with cum[j + 1] >= s
      while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m + 1] >= s) hi = m; else lo = m + 1; }
      const f = (s - cum[lo]) / (cum[lo + 1] - cum[lo]);
      const t = th[lo] + f * (th[lo + 1] - th[lo]);
      P.push([A * Math.cos(t), B * Math.sin(t)]);
    }
    for (let i = 0; i < NB; i++) {
      const a = P[i], b = P[(i + 1) % NB], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
      U.push([ux, uy]);
      N.push([uy, -ux]);
    }
    for (let i = 0; i < NB; i++) {
      const a = N[(i + NB - 1) % NB], b = N[i], k = 1 + a[0] * b[0] + a[1] * b[1];
      MI.push([(a[0] + b[0]) / k, (a[1] + b[1]) / k]);
    }
    return {
      closed: true, nseg: NB,
      vert(o, k) { k = ((k % NB) + NB) % NB; return [P[k][0] + MI[k][0] * o, P[k][1] + MI[k][1] * o]; },
      aisle(k, every) { return k % (every || 2) === 0; },
      centre() { return [0, 0]; },
    };
  }

  /** The Circus stadium outline of models/lm-0030_circus_maximus_build.py: two straights joined by a half circle. */
  function stadiumPath(c) {
    const M = c.cunei, S = c.arcSegs, nseg = 2 * M + S;
    return {
      closed: false, nseg,
      vert(o, k) {
        const r = c.RA + o;
        k = Math.max(0, Math.min(nseg, k));
        if (k <= M) return [c.XS + (c.XC - c.XS) * k / M, -r];
        if (k <= M + S) { const a = -Math.PI / 2 + Math.PI * (k - M) / S; return [c.XC + r * Math.cos(a), r * Math.sin(a)]; }
        return [c.XC - (c.XC - c.XS) * (k - M - S) / M, r];
      },
      aisle(k) { return k > 0 && k < nseg && (k > M && k < M + S ? (k - M) % 2 === 0 : true); },
      centre(x) { return [Math.max(c.XS, Math.min(c.XC, x)), 0]; },
    };
  }

  /**
   * A theatre's cavea: the half polygon of lm_theatre_common.revolve (nb facets over the half circle at -Y, vertices on
   * the circle of radius `o`). A vertex is added on the axis when nb is odd (3 cm off the facet), so a central stair
   * can stand on it; aisles every `every` vertices counted from the axis.
   */
  function arcPath(nb, every) {
    const ang = [];
    for (let k = 0; k <= nb; k++) ang.push(Math.PI + k * Math.PI / nb);
    let ka = nb / 2;
    if (nb % 2) { ka = (nb + 1) / 2; ang.splice(ka, 0, 1.5 * Math.PI); }
    const nseg = ang.length - 1;
    return {
      closed: false, nseg, axisK: ka,
      vert(o, k) { const a = ang[Math.max(0, Math.min(nseg, k))]; return [o * Math.cos(a), o * Math.sin(a)]; },
      aisle(k, ev) { return k > 0 && k < nseg && ((((k - ka) % (ev || every)) + (ev || every)) % (ev || every)) === 0; },
      centre() { return [0, 0]; },
    };
  }

  /** The outline of lm-0036 Stadium Domitiani (flat end, two flanks, rounded end), `o` = depth in from the outer wall. */
  function stadiumOutlinePath(c) {
    const vs = [{ t: 'c' }]; // v0: the right corner of the flat end
    for (let m = 1; m < c.ms; m++) vs.push({ t: 'r', m });
    for (let k = 0; k <= c.N; k++) vs.push({ t: 'a', k });
    for (let m = 1; m < c.ms; m++) vs.push({ t: 'l', m });
    vs.push({ t: 'e' });
    for (let m = 1; m < c.mf; m++) vs.push({ t: 'f', m });
    const n = vs.length;
    return {
      closed: true, nseg: n,
      vert(o, k) {
        const v = vs[((k % n) + n) % n], r = c.R - o, ye = c.YE + o;
        switch (v.t) {
          case 'c': return [r, ye];
          case 'r': return [r, ye + (c.YC - ye) * v.m / c.ms];
          case 'a': return [r * Math.cos(Math.PI * v.k / c.N), c.YC + r * Math.sin(Math.PI * v.k / c.N)];
          case 'l': return [-r, c.YC + (ye - c.YC) * v.m / c.ms];
          case 'e': return [-r, ye];
          default: return [-r + 2 * r * v.m / c.mf, ye];
        }
      },
      aisle(k) { const v = vs[k]; return v.t !== 'a' || v.k % 3 === 0; },
      centre() { return [0, (c.YE + c.YC) / 2]; },
    };
  }

  // ---------------------------------------------------------------- specs
  // Offsets and heights are those of the model's cavea (M14: CAVEA in M14_colosseum_build.py, o from the outer wall,
  // negative inwards; lm-0030: CAVEA in lm-0030_circus_maximus_build.py, o = d from the arena edge). Estimates carry
  // over from the design specs; riser, aisle spacing and materials are this file's own (est).

  const D_COL = 50.5;
  const COL_MOUTH = [79, 0, 1, 39, 40, 41, 20, 60]; // bays open at the arena wall (GATES in the build script)

  const SPECS = {
    M14_colosseum: {
      id: 'M14_colosseum',
      path: () => ovalPath(94, 78, 80),
      outer: [94, 78], bays: 80,
      merge: 2,
      tiers: [
        { name: 'podium', o0: -49.5, z0: 3.6, o1: -46, z1: 5.2, riser: 0.8, seat: 'marble_pavonazzetto', aisle: 'marble', merge: 1, skipSegs: [20, 60] },
        { name: 'primum', o0: -46, z0: 6.2, o1: -38, z1: 11.0, riser: 0.95, seat: 'marble', aisle: 'travertine', vom: { w: 1.8, h: 1.6 } },
        { name: 'imum', o0: -38, z0: 13.0, o1: -26, z1: 21.2, riser: 0.92, seat: 'marble', aisle: 'travertine', mid: true, vom: { w: 1.8, h: 2.4 } },
        { name: 'secundum', o0: -26, z0: 24.2, o1: -12, z1: 33.6, riser: 0.94, seat: 'stucco_white', aisle: 'travertine', mid: true, vom: { w: 1.8, h: 2.6 } },
        { name: 'summum', o0: -11, z0: 38.3, o1: -4, z1: 42.5, riser: 0.85, seat: 'wood_weathered', aisle: 'timber', every: 4 },
      ],
      parapet: { oA: -D_COL + 0.1, oB: -D_COL + 0.45, z0: 3.6, z1: 4.5, mat: 'marble', skip: COL_MOUTH },
      // the imperial boxes: on the short axis, bays 20 and 60 (est; the build script puts the north entrance at bay 20)
      boxes: [{ seg: 20 }, { seg: 60 }].map((b) => Object.assign(b, { oA: -49.7, oB: -46, z0: 3.6, z1: 5.8, front: 'marble_pavonazzetto', top: 'marble' })),
    },
    'lm-0030_circus_maximus': {
      id: 'lm-0030_circus_maximus',
      arena: { XS: -287.0, XC: 235.5, RA: 42.0 }, // the arena outline in the model's frame: carceres end, centre of the curved end, half width
      path: () => stadiumPath({ XS: -287.0, XC: 235.5, RA: 42.0, cunei: 20, arcSegs: 16 }),
      merge: 1,
      tiers: [
        { name: 'lower', o0: 0.8, z0: 3.4, o1: 13.5, z1: 9.8, riser: 0.8, seat: 'tufa', aisle: 'travertine', mid: true },
        { name: 'middle', o0: 13.5, z0: 10.8, o1: 23, z1: 17.2, riser: 0.8, seat: 'timber', aisle: 'wood_weathered', mid: true,
          // the back wall of the middle tier is nearly upright in the model: (23, 18.2) to (24.5, 25)
          vom: { w: 1.8, h: 2.6, oB: 23, zB: 18.2, oT: 23.57, zT: 20.8 } },
        // the model's upper tier is a flat terrace at 25 m, 24.5 to 30 from the arena edge: benches stand on it
        { name: 'upper', o0: 24.6, z0: 25.0, o1: 30, z1: 26.5, riser: 0.3, seat: 'wood_weathered', aisle: 'timber' },
      ],
      parapet: { oA: 0.0, oB: 0.35, z0: 3.4, z1: 4.3, mat: 'tufa', skip: [] },
      carceres: { XS: -287.0, RA: 42.0, pitch: 5.7, count: 12, half: 1.85, height: 4.4, setback: 0.6, line: 62 },
      spina: { x0: -164.0, x1: 180.0, top: 1.9, ends: 14, eggs: 7, dolphins: 7 },
    },
  };

  Object.assign(SPECS, {
    // Theatre of Pompey (lm-0032): SEATS and WAYS in lm-0032_theatrum_pompei_build.py, 45 facets (gates at bays 4, 10, 16, 28, 34, 40). The
    // stair up the axis to the Temple of Venus Victrix is part of the model.
    'lm-0032_theatrum_pompei': {
      id: 'lm-0032_theatrum_pompei', path: () => arcPath(45, 5), every: 5, merge: 3, climb: { steps: 3, tread: 0.32 },
      tiers: [
        { name: 'proedria', o0: 22, z0: 1.4, o1: 27, z1: 4.6, riser: 0.29, seat: 'marble', aisle: 'travertine' },
        { name: 'ima', o0: 27, z0: 4.6, o1: 34, z1: 9.0, riser: 0.55, seat: 'marble', aisle: 'travertine', walk: 'travertine', gaps: { segs: [4, 10, 16, 29, 35, 41], to: 32 }, landing: 1.5 },
        { name: 'media', o0: 34, z0: 9.8, foot: 9.0, o1: 47, z1: 19.2, riser: 0.59, seat: 'travertine', aisle: 'marble', walk: 'travertine', landing: 1.5 },
        { name: 'summa', o0: 47, z0: 20.0, foot: 19.2, o1: 60, z1: 30.0, riser: 0.59, seat: 'travertine', aisle: 'marble' },
      ],
    },
    // Theatre of Marcellus (lm-0031). `gaps`: the mouths of the seven radial passages (WAYS in the build script: bays 2, 8, 14, 20,
    // 26, 32, 38, under a lintel at 32 m), as segments of the path, which has one vertex more on the axis: bay 20 is two segments.
    'lm-0031_theatrum_marcelli': {
      id: 'lm-0031_theatrum_marcelli', path: () => arcPath(41, 5), every: 5, merge: 3, climb: { steps: 3, tread: 0.32 },
      tiers: [
        { name: 'proedria', o0: 21, z0: 2.4, o1: 26, z1: 3.8, riser: 0.35, seat: 'marble', aisle: 'travertine' },
        { name: 'ima', o0: 26, z0: 3.8, o1: 38, z1: 10.4, riser: 0.55, seat: 'marble', aisle: 'travertine', walk: 'travertine', gaps: { segs: [2, 8, 14, 20, 21, 27, 33, 39], to: 32 }, landing: 1.5 },
        { name: 'media', o0: 38, z0: 11.2, foot: 10.4, o1: 50, z1: 18.4, riser: 0.6, seat: 'travertine', aisle: 'marble', walk: 'travertine', landing: 1.5 },
        { name: 'summa', o0: 50, z0: 19.2, foot: 18.4, o1: 57.6, z1: 27, riser: 0.6, seat: 'travertine', aisle: 'marble' },
      ],
    },
    // Theatre of Balbus (lm-0077)
    'lm-0077_theatrum_balbi': {
      id: 'lm-0077_theatrum_balbi', path: () => arcPath(24, 4), every: 4, merge: 2, climb: { steps: 2, tread: 0.32 },
      tiers: [
        { name: 'proedria', o0: 16, z0: 1.8, o1: 19, z1: 3.0, riser: 0.3, seat: 'marble', aisle: 'travertine' },
        { name: 'ima', o0: 19, z0: 3.0, o1: 25, z1: 6.9, riser: 0.5, seat: 'marble', aisle: 'travertine', walk: 'travertine', gaps: { segs: [2, 6, 10, 13, 17, 21], to: 23.5 }, landing: 1.3 },
        { name: 'media', o0: 25, z0: 7.5, foot: 6.9, o1: 33, z1: 12.4, riser: 0.5, seat: 'travertine', aisle: 'marble', walk: 'travertine', landing: 1.3 },
        { name: 'summa', o0: 33, z0: 13.0, foot: 12.4, o1: 38.5, z1: 18.0, riser: 0.55, seat: 'travertine', aisle: 'marble' },
      ],
    },
    // Stadium of Domitian (lm-0036): the six plateaus of cavea() in lm-0036_stadium_domitiani_build.py, d from the outer wall
    'lm-0036_stadium_domitiani': {
      id: 'lm-0036_stadium_domitiani', path: () => stadiumOutlinePath({ R: 53, YE: -137.5, YC: 84.5, N: 24, ms: 8, mf: 4 }), merge: 1,
      tiers: [
        [28, 4.5, 24, 9.0], [24, 9.0, 20, 13.5], [20, 13.5, 16, 18.0], [16, 18.0, 12, 22.0], [12, 22.0, 8, 24.0], [8, 24.0, 3.4, 25.2],
      ].map(([o0, z0, o1, z1], i) => ({ name: 'maenianum' + (i + 1), o0, z0, o1, z1, riser: 0.5, seat: i ? 'travertine' : 'marble', aisle: i ? 'marble' : 'travertine' })),
    },
  });

  // ---------------------------------------------------------------- output
  /** Triangles grouped by palette key, in model space (x east, y up, z = minus Blender y) with the winding already right. */
  class Out {
    constructor() { this.groups = new Map(); this.tris = 0; }

    _group(mat) {
      let g = this.groups.get(mat);
      if (!g) this.groups.set(mat, g = { pos: [], ao: [] });
      return g;
    }

    /** One triangle of [x, y, z] points in Blender axes, wound to face `hint`. */
    tri(mat, a, b, c, hint, ao) {
      const A = [a[0], a[2], -a[1]], B = [b[0], b[2], -b[1]], C = [c[0], c[2], -c[1]];
      const h = [hint[0], hint[2], -hint[1]];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const d = (uy * vz - uz * vy) * h[0] + (uz * vx - ux * vz) * h[1] + (ux * vy - uy * vx) * h[2];
      if (!(Math.abs(d) > 1e-12)) return; // zero area
      const g = this._group(mat);
      if (d < 0) g.pos.push(A[0], A[1], A[2], C[0], C[1], C[2], B[0], B[1], B[2]);
      else g.pos.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
      g.ao.push(ao, ao, ao);
      this.tris++;
    }

    quad(mat, a, b, c, d, hint, ao) {
      this.tri(mat, a, b, c, hint, ao);
      this.tri(mat, a, c, d, hint, ao);
    }

    /** An axis-aligned box in Blender axes without its bottom. */
    box(mat, x0, x1, y0, y1, z0, z1, ao) {
      const p = (x, y, z) => [x, y, z];
      this.quad(mat, p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), [0, 0, 1], ao);
      this.quad(mat, p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), [0, -1, 0], ao);
      this.quad(mat, p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), [0, 1, 0], ao);
      this.quad(mat, p(x0, y0, z0), p(x0, y1, z0), p(x0, y1, z1), p(x0, y0, z1), [-1, 0, 0], ao);
      this.quad(mat, p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1), [1, 0, 0], ao);
    }

    /** A spindle (egg, dolphin) from `p0` to `p1` with a ring of `sides` points of radius `r` at its middle. */
    spindle(mat, p0, p1, r, sides, ao) {
      const ax = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(ax[0], ax[1], ax[2]);
      const w = [ax[0] / L, ax[1] / L, ax[2] / L];
      const t = Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]];
      const ul = Math.hypot(u[0], u[1], u[2]); u = [u[0] / ul, u[1] / ul, u[2] / ul];
      const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
      const ring = [];
      for (let i = 0; i < sides; i++) {
        const a = 2 * Math.PI * i / sides, c = Math.cos(a) * r, s = Math.sin(a) * r;
        ring.push([m[0] + u[0] * c + v[0] * s, m[1] + u[1] * c + v[1] * s, m[2] + u[2] * c + v[2] * s]);
      }
      for (let i = 0; i < sides; i++) {
        const a = ring[i], b = ring[(i + 1) % sides];
        const mid = [(a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1], (a[2] + b[2]) / 2 - m[2]];
        this.tri(mat, a, b, p1, [mid[0] + w[0] * 0.3, mid[1] + w[1] * 0.3, mid[2] + w[2] * 0.3], ao);
        this.tri(mat, b, a, p0, [mid[0] - w[0] * 0.3, mid[1] - w[1] * 0.3, mid[2] - w[2] * 0.3], ao);
      }
    }
  }

  // ---------------------------------------------------------------- rows
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const at = (path, o, k, t) => lerp(path.vert(o, k), path.vert(o, k + 1), t);

  /**
   * Seat runs and stairs of a tier: a list of pieces { type, k0, t0, k1, t1 } where (k, t) is a point t of the way
   * along segment k. Seat runs go from one aisle to the next (cut into chords of `merge` segments); an aisle is the
   * strip of width `w` centred on an aisle vertex. An open path's runs stop `endInset` short of its ends.
   * The segments of `tier.gaps.segs` (a passage comes out there, below offset `tier.gaps.to`) are pieces of their own,
   * marked `gap`, whole, without an aisle; the pieces either side of them are marked `capA` / `capB`.
   */
  function layout(path, tier, spec) {
    const n = path.nseg, ref = tier.o0 + (tier.o1 - tier.o0) / 2;
    const every = tier.every || spec.every || 2, merge = tier.merge || spec.merge || 1;
    const isAisle = (k) => (path.closed ? path.aisle(((k % n) + n) % n, every) : path.aisle(k, every));
    const aw = () => settings.aisleWidth;
    const len = (k) => dist(path.vert(ref, k), path.vert(ref, k + 1));
    const tsA = (k) => Math.min(0.4, aw(k) / 2 / len(k));      // half an aisle, as a share of segment k, at its start
    const tsB = (k) => Math.min(0.4, aw(k + 1) / 2 / len(k));  // and at its end
    const end = (k) => settings.endInset / len(k);
    const pieces = [];
    // segments in order, starting at an aisle for a closed path
    let first = 0;
    if (path.closed) { while (first < n && !isAisle(first)) first++; if (first >= n) first = 0; }
    const gaps = tier.gaps ? new Set(tier.gaps.segs) : null;
    let run = [];
    const flush = () => {
      for (let i = 0; i < run.length; i += merge) {
        const a = run[i], b = run[Math.min(run.length, i + merge) - 1];
        pieces.push({ type: 'seat', k0: a.k, t0: a.a, k1: b.k, t1: b.b, segs: run.slice(i, i + merge).map((s) => s.k), capA: a.capA });
      }
      run = [];
    };
    for (let i = 0; i < n; i++) {
      const k = (first + i) % n, k1 = (k + 1) % n;
      if (gaps && gaps.has(k)) {
        flush();
        const prev = pieces[pieces.length - 1];
        if (prev && !prev.gap) prev.capB = true;
        pieces.push({ type: 'seat', gap: true, k0: k, t0: 0, k1: k, t1: 1, segs: [k] });
        continue;
      }
      const afterGap = gaps && gaps.has(k - 1);
      const startAisle = isAisle(k), endAisle = isAisle(k + 1) && (path.closed || k + 1 < n);
      const a = startAisle && (path.closed || k > 0) ? tsA(k) : (!path.closed && k === 0 ? end(k) : 0);
      const b = endAisle ? 1 - tsB(k) : (!path.closed && k === n - 1 ? 1 - end(k) : 1);
      run.push({ k, a, b, capA: afterGap });
      if (endAisle) {
        flush();
        pieces.push({ type: 'aisle', k0: k, t0: 1 - tsB(k), k1, t1: tsA(k1), segs: [k] });
      }
    }
    flush();
    return pieces;
  }

  function outward(path, p, q) {
    // unit vector (x, y) perpendicular to the piece p -> q, pointing away from the arena axis
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    let nx = dy / l, ny = -dx / l;
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], c = path.centre(mid[0], mid[1]);
    if (nx * (mid[0] - c[0]) + ny * (mid[1] - c[1]) < 0) { nx = -nx; ny = -ny; }
    return [nx, ny];
  }

  /**
   * Treads, risers and end caps of one tier. Pushes the lines of seat to `rows` when given. With `spec.climb` the aisles
   * are stairs one can walk: two steps to a row of seats, and `climb.steps` more up the wall at the foot of a tier that
   * stands above the one before it (`tier.foot`, the height of that walk). The stair below such a wall climbs a little
   * faster than the seats and ends in a landing `tier.landing` m deep, so that the steps up the wall have room.
   */
  function buildTier(out, path, spec, tier, fine, rows) {
    const rise = tier.riser * (fine ? 1 : settings.midRiser);
    const rowsN = Math.max(1, Math.round(Math.abs(tier.z1 - tier.z0) / rise));
    const skip = tier.skipSegs ? new Set(tier.skipSegs) : null;
    const drop = settings.drop;
    for (const p of layout(path, tier, spec)) {
      if (skip && p.type === 'seat' && p.segs.some((k) => skip.has(k))) continue;
      const base = p.type === 'aisle' ? tier.aisle : tier.seat;
      const n = p.type === 'aisle' && fine && spec.climb ? rowsN * 2 : rowsN;
      if (p.type === 'aisle' && fine && spec.climb && tier.foot !== undefined) buildFootSteps(out, path, spec.climb, tier, p);
      const stair = n !== rowsN, oEnd = tier.o1 - (stair && tier.landing ? tier.landing : 0);
      for (let j = 0; j < n; j++) {
        const oa = tier.o0 + (oEnd - tier.o0) * j / n + (j === 0 ? settings.inset : 0), ob = j === n - 1 ? tier.o1 : tier.o0 + (oEnd - tier.o0) * (j + 1) / n;
        const za = tier.z0 + (tier.z1 - tier.z0) * j / n, zb = tier.z0 + (tier.z1 - tier.z0) * (j + 1) / n;
        if (p.gap && oa < tier.gaps.to - 0.1) continue; // the mouth of a passage
        const Aa = at(path, oa, p.k0, p.t0), Ba = at(path, oa, p.k1, p.t1), Ab = at(path, ob, p.k0, p.t0), Bb = at(path, ob, p.k1, p.t1);
        const nrm = outward(path, Aa, Ba);
        const z0 = j === 0 ? za : za - drop;
        const mat = j === n - 1 && tier.walk && p.type === 'seat' ? tier.walk : base; // the praecinctio: the last course of a tier
        out.quad(mat, [Aa[0], Aa[1], zb], [Ba[0], Ba[1], zb], [Bb[0], Bb[1], zb], [Ab[0], Ab[1], zb], [0, 0, 1], p.type === 'aisle' ? settings.aisleAo : 1);
        out.quad(mat, [Aa[0], Aa[1], z0], [Ba[0], Ba[1], z0], [Ba[0], Ba[1], zb], [Aa[0], Aa[1], zb], [-nrm[0], -nrm[1], 0], settings.riserAo);
        if (stair) { // the sides of the stair, which stands up to a step above the seats beside it
          for (const [E, Eb, F] of [[Aa, Ab, Ba], [Ba, Bb, Aa]]) {
            out.quad(mat, [E[0], E[1], zb - 0.8], [Eb[0], Eb[1], zb - 0.8], [Eb[0], Eb[1], zb], [E[0], E[1], zb], [E[0] - F[0], E[1] - F[1], 0], settings.riserAo);
          }
        }
        if (!path.closed) { // caps at the open ends of the run (the carceres end)
          const cap = (E, Eb, dir) => out.quad(mat, [E[0], E[1], z0], [Eb[0], Eb[1], zb - drop], [Eb[0], Eb[1], zb], [E[0], E[1], zb], [dir[0], dir[1], 0], settings.riserAo);
          if (p.k0 === 0 && p.type === 'seat' && p.t0 < 0.05) cap(Aa, Ab, [Aa[0] - Ba[0], Aa[1] - Ba[1]]);
          if (p.k1 === path.nseg - 1 && p.type === 'seat' && p.t1 > 0.95) cap(Ba, Bb, [Ba[0] - Aa[0], Ba[1] - Aa[1]]);
          if (tier.gaps && oa < tier.gaps.to) { // and beside the mouth of a passage
            if (p.capA) cap(Aa, Ab, [Aa[0] - Ba[0], Aa[1] - Ba[1]]);
            if (p.capB) cap(Ba, Bb, [Ba[0] - Aa[0], Ba[1] - Aa[1]]);
          }
        }
        if (rows && p.type === 'seat' && (fine)) {
          const o = (oa + ob) / 2, A = at(path, o, p.k0, p.t0), B = at(path, o, p.k1, p.t1);
          rows.push({ tier: tier.name, row: j, a: [A[0], A[1], zb], b: [B[0], B[1], zb], face: [-nrm[0], -nrm[1]] });
        }
      }
    }
  }

  /** Steps of an aisle up the low wall between two tiers: they stand on the walk at `tier.foot`, against the wall at `tier.o0`. */
  function buildFootSteps(out, path, climb, tier, p) {
    const n = climb.steps, rise = (tier.z0 - tier.foot) / n;
    for (let j = 1; j <= n; j++) { // the last one is level with the top of the wall
      const oa = tier.o0 - (n - j + 1) * climb.tread, z0 = tier.foot - settings.drop, z = tier.foot + rise * j;
      const A = at(path, oa, p.k0, p.t0), B = at(path, oa, p.k1, p.t1);
      const oc = tier.o0 - (n - j) * climb.tread + settings.inset, C = at(path, oc, p.k0, p.t0), D = at(path, oc, p.k1, p.t1);
      const nrm = outward(path, A, B), P = (q, h) => [q[0], q[1], h];
      out.quad(tier.aisle, P(A, z), P(B, z), P(D, z), P(C, z), [0, 0, 1], settings.aisleAo);
      out.quad(tier.aisle, P(A, z0), P(B, z0), P(B, z), P(A, z), [-nrm[0], -nrm[1], 0], settings.riserAo);
      out.quad(tier.aisle, P(A, z0), P(C, z0), P(C, z), P(A, z), [A[0] - B[0], A[1] - B[1], 0], settings.riserAo);
      out.quad(tier.aisle, P(B, z0), P(D, z0), P(D, z), P(B, z), [B[0] - A[0], B[1] - A[1], 0], settings.riserAo);
    }
  }

  /** The dark mouths of the vomitoria, in the wall behind a tier, at the aisles. */
  function buildVomitoria(out, path, spec, tier) {
    const v = tier.vom, n = path.nseg, every = tier.every || spec.every || 2;
    const oB = v.oB === undefined ? tier.o1 : v.oB, zB = v.zB === undefined ? tier.z1 : v.zB;
    const oT = v.oT === undefined ? oB : v.oT, zT = v.zT === undefined ? zB + v.h : v.zT;
    const kmax = path.closed ? n : n + 1;
    for (let k = 0; k < kmax; k++) {
      if (!path.aisle(k, every) || (v.skipAxis && k === path.axisK)) continue;
      const pB = path.vert(oB, k), pT = path.vert(oT, k);
      const tan = (p0, p1) => { const l = dist(p0, p1) || 1; return [(p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l]; };
      const t = tan(path.vert(oB, k - 1), path.vert(oB, k + 1));
      const nrm = outward(path, [pB[0] - t[0], pB[1] - t[1]], [pB[0] + t[0], pB[1] + t[1]]);
      for (const [mat, grow, off, top] of [['travertine', 0.3, 0.04, 0.35], ['shadow', 0, 0.08, 0]]) {
        const hw = v.w / 2 + grow;
        const c = (p, z, s, a) => [p[0] + t[0] * hw * s - nrm[0] * a, p[1] + t[1] * hw * s - nrm[1] * a, z];
        out.quad(mat, c(pB, zB, -1, off), c(pB, zB, 1, off), c(pT, zT + top, 1, off), c(pT, zT + top, -1, off), [-nrm[0], -nrm[1], 0], 1);
      }
    }
  }

  /** A low wall along the arena edge: the balteus of the Colosseum, the podium wall of the Circus. */
  function buildParapet(out, path, par) {
    const skip = new Set(par.skip || []);
    for (let k = 0; k < path.nseg; k++) {
      if (skip.has(k)) continue;
      const a0 = path.vert(par.oA, k), a1 = path.vert(par.oA, k + 1), b0 = path.vert(par.oB, k), b1 = path.vert(par.oB, k + 1);
      const nrm = outward(path, a0, a1), P = (p, z) => [p[0], p[1], z];
      out.quad(par.mat, P(a0, par.z0), P(a1, par.z0), P(a1, par.z1), P(a0, par.z1), [-nrm[0], -nrm[1], 0], settings.riserAo);
      out.quad(par.mat, P(b0, par.z0), P(b1, par.z0), P(b1, par.z1), P(b0, par.z1), [nrm[0], nrm[1], 0], 1);
      out.quad(par.mat, P(a0, par.z1), P(a1, par.z1), P(b1, par.z1), P(b0, par.z1), [0, 0, 1], 1);
    }
  }

  /** The Colosseum's imperial boxes: a raised marble platform over the podium, one bay wide. */
  function buildBoxes(out, path, boxes) {
    for (const b of boxes) {
      const k = b.seg, P = (p, z) => [p[0], p[1], z];
      const a0 = path.vert(b.oA, k), a1 = path.vert(b.oA, k + 1), c0 = path.vert(b.oB, k), c1 = path.vert(b.oB, k + 1);
      const nrm = outward(path, a0, a1), t = [(a1[0] - a0[0]) / dist(a0, a1), (a1[1] - a0[1]) / dist(a0, a1)];
      out.quad(b.front, P(a0, b.z0), P(a1, b.z0), P(a1, b.z1), P(a0, b.z1), [-nrm[0], -nrm[1], 0], 1);
      out.quad(b.top, P(a0, b.z1), P(a1, b.z1), P(c1, b.z1), P(c0, b.z1), [0, 0, 1], 1);
      out.quad(b.front, P(a0, b.z0), P(c0, b.z0), P(c0, b.z1), P(a0, b.z1), [-t[0], -t[1], 0], settings.riserAo);
      out.quad(b.front, P(a1, b.z0), P(c1, b.z0), P(c1, b.z1), P(a1, b.z1), [t[0], t[1], 0], settings.riserAo);
    }
  }

  /** The Circus carceres end: timber gate leaves in the twelve openings and the white starting line. */
  function buildCarceres(out, c) {
    const RA = c.RA;
    for (let k = 0; k < c.count; k++) {
      const yc = (k - (c.count - 1) / 2) * c.pitch, x = c.XS - c.setback;
      for (const s of [-1, 1]) { // two leaves, each with three bars
        const y0 = yc + (s < 0 ? -c.half : 0.04), y1 = yc + (s < 0 ? -0.04 : c.half);
        out.quad('timber', [x, y0, 0], [x, y1, 0], [x, y1, c.height], [x, y0, c.height], [1, 0, 0], 0.85);
        for (const zb of [0.7, 2.1, 3.5]) out.quad('wood_weathered', [x + 0.05, y0, zb], [x + 0.05, y1, zb], [x + 0.05, y1, zb + 0.3], [x + 0.05, y0, zb + 0.3], [1, 0, 0], 0.9);
      }
    }
    const xl = c.XS + c.line;
    out.quad('marble', [xl, -RA, 0.05], [xl + 0.4, -RA, 0.05], [xl + 0.4, RA, 0.05], [xl, RA, 0.05], [0, 0, 1], 1);
  }

  /** The lap counters on the spina: seven eggs on a bar at one end, seven dolphins at the other (Livy, Varro). */
  function buildLapCounters(out, sp, y) {
    const bar = (xc, mat) => {
      for (const s of [-1, 1]) out.box('marble', xc + s * 5.7 - 0.25, xc + s * 5.7 + 0.25, y - 0.25, y + 0.25, sp.top, sp.top + 1.1, 1);
      out.box(mat, xc - 6, xc + 6, y - 0.22, y + 0.22, sp.top + 1.1, sp.top + 1.4, 1);
    };
    const zb = sp.top + 1.4;
    const xe = sp.x0 + sp.ends, xd = sp.x1 - sp.ends;
    bar(xe, 'bronze');
    bar(xd, 'bronze');
    for (let i = 0; i < sp.eggs; i++) {
      const x = xe + (i - (sp.eggs - 1) / 2) * 1.6;
      out.spindle('marble', [x, y, zb], [x, y, zb + 0.75], 0.27, 6, 1);
    }
    for (let i = 0; i < sp.dolphins; i++) {
      const x = xd + (i - (sp.dolphins - 1) / 2) * 1.6;
      out.spindle('bronze', [x - 0.7, y, zb + 0.55], [x + 0.75, y, zb + 0.1], 0.2, 5, 1);
    }
  }

  // ---------------------------------------------------------------- build and cache
  const cache = new Map();

  function build(spec, detail) {
    const key = spec.id + '|' + detail;
    if (cache.has(key)) return cache.get(key);
    const path = spec.path(), fine = detail === 'near', out = new Out(), rows = fine ? [] : null;
    for (const tier of spec.tiers) {
      if (!fine && !tier.mid) continue;
      buildTier(out, path, spec, tier, fine, rows);
      if (fine && tier.vom) buildVomitoria(out, path, spec, tier);
    }
    if (fine) {
      if (spec.parapet) buildParapet(out, path, spec.parapet);
      if (spec.boxes) buildBoxes(out, path, spec.boxes);
      if (spec.carceres) buildCarceres(out, spec.carceres);
      if (spec.spina) buildLapCounters(out, spec.spina, 0);
    }
    const built = { groups: out.groups, tris: out.tris, rows };
    cache.set(key, built);
    return built;
  }

  /**
   * Draws the seating of landmark `rec` placed at (x, y, z) and turned by `headingDeg`, if it has any. `surf` is
   * massing's palette lookup (key -> colour with its texture layer), `grade` the colour of the record's evidence grade.
   */
  function draw(mb, rec, x, y, z, headingDeg, grade, surf) {
    const spec = SPECS[rec.modelId];
    if (!spec || mb.detail === 'far') return;
    const built = build(spec, mb.detail === 'near' || !mb.detail ? 'near' : 'mid');
    const h = (headingDeg * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    const v = (p, i, ao) => {
      const px = p[i], pz = p[i + 2];
      return [x + px * c - pz * s, y + p[i + 1], z + px * s + pz * c, ao];
    };
    for (const [mat, g] of built.groups) {
      const base = surf(mat), p = g.pos, ao = g.ao;
      for (let t = 0, k = 0; t < p.length; t += 9, k += 3) {
        mb.raw(v(p, t, ao[k]), v(p, t + 3, ao[k + 1]), v(p, t + 6, ao[k + 2]), base, grade);
      }
    }
  }

  /**
   * Seated crowd hook (nothing uses it yet): the rows of seat of a landmark with seating, as lines in world
   * coordinates, each { tier, row, a: [x, y, z], b: [x, y, z], face: [fx, fz] (unit vector the spectators look
   * towards, the arena), seats (how many fit at `settings.seatSpacing`) }. A crowd places people at
   * a + (b - a) * (i + 0.5) / seats. The list is built from the near template and cached per record.
   */
  const worldRows = new Map();
  function rows(rec, terrain) {
    const spec = SPECS[rec.modelId];
    if (!spec) return [];
    const sig = rec.id + '|' + rec.position + '|' + rec.headingDeg;
    if (worldRows.has(sig)) return worldRows.get(sig);
    const x = rec.position[0], z = rec.position[1], y = terrain ? terrain.heightAt(x, z) : 0;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    const w = (p) => { const px = p[0], pz = -p[1]; return [x + px * c - pz * s, y + p[2], z + px * s + pz * c]; };
    const out = build(spec, 'near').rows.map((r) => {
      const a = w(r.a), b = w(r.b), fx = r.face[0], fz = -r.face[1];
      return { tier: r.tier, row: r.row, a, b, face: [fx * c - fz * s, fx * s + fz * c], seats: Math.floor(Math.hypot(b[0] - a[0], b[2] - a[2]) / settings.seatSpacing) };
    });
    worldRows.set(sig, out);
    return out;
  }

  Rome.seating = {
    settings, has: (id) => !!SPECS[id], draw, rows,
    /** The track numbers of a model with a circus (arena, carceres, spina), in the model's frame; read by the race mode (src/circus/). */
    trackOf: (id) => { const s = SPECS[id]; return s && s.arena && s.carceres && s.spina ? { arena: s.arena, carceres: s.carceres, spina: s.spina } : null; },
    /** The arena of an amphitheatre in the model's frame (x along the long axis, y across, z up), for the games mode (src/arena/). Null for any other model. */
    arenaOf: (id) => {
      const s = SPECS[id];
      if (!s || !s.outer || id !== 'M14_colosseum') return null;
      return {
        axes: [s.outer[0] - D_COL, s.outer[1] - D_COL], outer: s.outer.slice(), bays: s.bays, mouths: COL_MOUTH.slice(),
        boxes: s.boxes.map((b) => b.seg), podiumTop: s.parapet.z0, floorZ: 0,
        tiers: s.tiers.map((t) => ({ name: t.name, z0: t.z0, z1: t.z1, o0: t.o0, o1: t.o1 })),
      };
    },
    /** Triangles of a model's seating at 'near' or 'mid' (for tools and checks). */
    triangles: (id, detail) => (SPECS[id] ? build(SPECS[id], detail || 'near').tris : 0),
  };
})(window.Rome);
