/**
 * The river as a waterway: what a boat needs to know of the open Tiber. Nothing here is
 * stored as a record. It is worked out from the open river outlines (`data/city/waters.js`), the bridges and their models,
 * the quays (world/quays.js) and the industrial neighbourhoods, so it moves with them.
 *
 *   axis      the line down the middle of the water, from where the river enters the map to where it leaves it. With an
 *             island in the river there are two, one through each arm, the same line above and below it. A place on the
 *             water is (s, o): metres along the axis downstream, and metres across it, towards the left bank (looking
 *             downstream) above 0 and the right bank below.
 *   openings  of a bridge: the gaps between its piers at the height of a boat, read from the model itself, so a bridge that
 *             is rebuilt with other arches moves the boats too.
 *   lane      an offset `o` for every metre of an axis, wide of the banks, that goes through an opening of every bridge.
 *   towpath   a trodden path along the bank below the lowest bridge, where the hauling teams walk. A derived source
 *             (plan/derived.js), so houses, fields and trees keep off it.
 */
(function (Rome) {
  'use strict';

  const D = {
    cell: 4,        // grid on which the way down the river is found, m
    step: 4,        // metres between two stations of an axis
    smooth: 6,      // stations over which the axis is smoothed (standard deviation)
    island: 4000,   // land in the river smaller than this (m2) does not divide it
    boatHigh: 1.6,  // the openings of a bridge are read this far above the water
    straight: 16,   // a lane is straight for this far either side of a bridge
    ease: 60,       // and comes back to its own offset over this many metres
    path: { off: 2.2, half: 1.0, step: 6, lift: 0.06, keep: 30 }, // the towpath: metres inland, half its width, piece, height over the ground, clear of a bridge
  };

  const smoothstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

  // ---- the water ----------------------------------------------------------------------------------------------

  /** { inside(x, z), rings, surface } of the open river. */
  function water(plan) {
    const rings = [];
    let surface = 6;
    for (const r of plan.records('waters')) {
      if (r.state !== 'open' || r.type !== 'river' || !Array.isArray(r.polygon) || r.polygon.length < 3 || !r.polygon.every(Rome.schema.isPoint)) continue;
      if (Number.isFinite(r.surface)) surface = r.surface;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of r.polygon) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      rings.push({ p: r.polygon, x0, x1, z0, z1 });
    }
    const inside = (x, z) => rings.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && Rome.geom.pointInRing(x, z, r.p));
    return { rings, inside, surface };
  }

  /** The water on a grid, with the distance of every wet cell from the land. */
  function raster(W) {
    const G = D.cell;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const r of W.rings) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
    x0 -= G * 2; z0 -= G * 2;
    const w = Math.ceil((x1 - x0) / G) + 3, h = Math.ceil((z1 - z0) / G) + 3, d = new Float32Array(w * h);
    for (const r of W.rings) {
      for (let j = Math.max(0, Math.floor((r.z0 - z0) / G)); j <= Math.min(h - 1, Math.ceil((r.z1 - z0) / G)); j++) {
        const z = z0 + (j + 0.5) * G, cut = [];
        for (let i = 0, k = r.p.length - 1; i < r.p.length; k = i++) {
          const a = r.p[i], b = r.p[k];
          if ((a[1] > z) !== (b[1] > z)) cut.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]));
        }
        cut.sort((a, b) => a - b);
        for (let c = 0; c + 1 < cut.length; c += 2) for (let i = Math.ceil((cut[c] - x0) / G - 0.5); i <= Math.floor((cut[c + 1] - x0) / G - 0.5); i++) d[j * w + i] = 1e6;
      }
    }
    const near = (k, i, j, c) => { if (i >= 0 && j >= 0 && i < w && j < h) d[k] = Math.min(d[k], d[j * w + i] + c); };
    // past the ends of the river (the edge of the map) there is no bank, so the top and bottom rows do not count as land
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (d[k]) { near(k, i - 1, j, G); near(k, i, j - 1, j > 2 ? G : 1e6); near(k, i - 1, j - 1, j > 2 ? G * 1.41 : 1e6); near(k, i + 1, j - 1, j > 2 ? G * 1.41 : 1e6); } }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (d[k]) { near(k, i + 1, j, G); near(k, i, j + 1, j < h - 4 ? G : 1e6); near(k, i + 1, j + 1, j < h - 4 ? G * 1.41 : 1e6); near(k, i - 1, j + 1, j < h - 4 ? G * 1.41 : 1e6); } }
    return { x0, z0, w, h, d, at: (k) => [x0 + ((k % w) + 0.5) * G, z0 + (Math.floor(k / w) + 0.5) * G] };
  }

  /** Cells of the land that the river flows round, or null. */
  function islandCells(R) {
    const { w, h, d } = R, seen = new Uint8Array(w * h), out = [];
    const flood = (k0) => {
      const list = [k0];
      seen[k0] = 1;
      for (let n = 0; n < list.length; n++) {
        const k = list[n], i = k % w;
        for (const q of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < w * h && !seen[q] && !d[q]) { seen[q] = 1; list.push(q); }
      }
      return list;
    };
    flood(0);
    for (let k = 0; k < w * h; k++) if (!d[k] && !seen[k]) { const c = flood(k); if (c.length * D.cell * D.cell >= D.island) out.push(c); }
    out.sort((a, b) => b.length - a.length);
    return out[0] || null;
  }

  /** The way from cell a to cell b that keeps to the middle; `cost(k)` multiplies a cell. */
  function way(R, a, b, cost) {
    const { w, h, d } = R, best = new Float64Array(w * h).fill(Infinity), from = new Int32Array(w * h).fill(-1);
    const heap = [[0, a]];
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => {
      const top = heap[0], e = heap.pop();
      if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; }
      return top;
    };
    best[a] = 0;
    while (heap.length) {
      const [g, k] = pop();
      if (k === b) break;
      if (g > best[k]) continue;
      const i = k % w, j = (k - i) / w;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const x = i + di, y = j + dj, q = y * w + x;
        if ((!di && !dj) || x < 0 || y < 0 || x >= w || y >= h || !d[q]) continue;
        const c = g + (di && dj ? 1.414 : 1) * (1 + 900 / (d[q] * d[q])) * cost(q);
        if (c < best[q]) { best[q] = c; from[q] = k; push([c, q]); }
      }
    }
    const out = [];
    for (let k = b; k >= 0; k = from[k]) out.push(k);
    return out.reverse();
  }

  // ---- the axis -----------------------------------------------------------------------------------------------

  class Axis {
    constructor(pts, W) {
      // even stations, smoothed, with the ends held
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const even = (P, C) => {
        const L = C[C.length - 1], n = Math.round(L / D.step), out = [];
        for (let k = 0, i = 0; k <= n; k++) { const s = (L * k) / n; while (i < P.length - 2 && C[i + 1] < s) i++; const f = (s - C[i]) / (C[i + 1] - C[i] || 1); out.push([P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]); }
        return out;
      };
      let P = even(pts, cum);
      P = P.map((p, i) => [0, 1].map((c) => blur((k) => 2 * P[Math.min(Math.max(k, 0), P.length - 1)][c] - (k < 0 ? P[Math.min(-k, P.length - 1)][c] : k >= P.length ? P[Math.max(0, 2 * (P.length - 1) - k)][c] : P[k][c]), i, D.smooth)));
      const c2 = [0];
      for (let i = 1; i < P.length; i++) c2.push(c2[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      P = even(P, c2);
      const n = this.n = P.length;
      this.L = c2[c2.length - 1];
      this.step = this.L / (n - 1);
      this.p = P;
      this.t = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
      // the banks: `edge` where the water ends on either side, `room` a safe width that no point of the bank comes into
      this.edge = [1, -1].map((side) => {
        const raw = P.map((p, i) => { const nx = this.t[i][1] * side, nz = -this.t[i][0] * side; let r = 1; while (r < 120 && W.inside(p[0] + nx * r, p[1] + nz * r)) r++; while (r > 0 && !W.inside(p[0] + nx * r, p[1] + nz * r)) r -= 0.2; return Math.max(1, r); });
        const e = Math.min(12, n - 1); // at the edge of the map a line across the river leaves the outline by its end
        for (let i = 0; i < e; i++) { raw[i] = raw[e]; raw[n - 1 - i] = raw[n - 1 - e]; }
        return raw;
      });
      this.room = this.edge.map((raw) => {
        const low = raw.map((_, i) => { let m = Infinity; for (let k = -4; k <= 4; k++) m = Math.min(m, raw[Math.min(Math.max(i + k, 0), n - 1)]); return m; });
        return low.map((_, i) => blur((k) => low[Math.min(Math.max(k, 0), n - 1)], i, 4));
      });
    }

    /** Value at s of a list with one number a station; the ends carry on. */
    value(list, s) { const u = Math.min(Math.max(s / this.step, 0), this.n - 1.0001), i = Math.floor(u), f = u - i; return list[i] + (list[i + 1] - list[i]) * f; }

    /** Metres from the axis to the water's edge at s, on side +1 (left bank) or -1. */
    bank(s, side) { return this.value(this.edge[side > 0 ? 0 : 1], s); }
    free(s, side) { return this.value(this.room[side > 0 ? 0 : 1], s); }

    /** [x, z, tx, tz] at (s, o): the place, and the direction downstream there. Past the ends the axis runs on straight. */
    at(s, o) {
      const u = Math.min(Math.max(s / this.step, 0), this.n - 1.0001), i = Math.floor(u), f = u - i, a = this.p[i], b = this.p[i + 1], ta = this.t[i], tb = this.t[i + 1];
      let tx = ta[0] + (tb[0] - ta[0]) * f, tz = ta[1] + (tb[1] - ta[1]) * f;
      const l = Math.hypot(tx, tz) || 1, over = s < 0 ? s : s > this.L ? s - this.L : 0;
      tx /= l; tz /= l;
      return [a[0] + (b[0] - a[0]) * f + tx * over + tz * o, a[1] + (b[1] - a[1]) * f + tz * over - tx * o, tx, tz];
    }

    /** { s, o, d } of the point of the axis nearest (x, z), |o| = d. */
    locate(x, z) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < this.n; i++) { const d = (this.p[i][0] - x) ** 2 + (this.p[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } }
      const p = this.p[best], t = this.t[best], dx = x - p[0], dz = z - p[1];
      return { s: best * this.step + dx * t[0] + dz * t[1], o: dx * t[1] - dz * t[0], d: Math.sqrt(bd) };
    }
  }

  function blur(get, i, sd) {
    let sum = 0, w = 0;
    const r = Math.ceil(sd * 2.5);
    for (let k = -r; k <= r; k++) { const g = Math.exp(-(k * k) / (2 * sd * sd)); sum += g * get(i + k); w += g; }
    return sum / w;
  }

  // ---- bridges ------------------------------------------------------------------------------------------------

  /** Gaps between the piers of `model` at height y (model metres): [[from, to]] along the bridge (its -z, the way it heads). */
  function gaps(model, y) {
    const solid = [];
    for (const part of model.L0) {
      const P = part.positions, I = part.indices;
      for (let k = 0; k < I.length; k += 3) {
        const at = [];
        for (let e = 0; e < 3; e++) {
          const a = I[k + e] * 3, b = I[k + ((e + 1) % 3)] * 3, ya = P[a + 1] - y, yb = P[b + 1] - y;
          if ((ya > 0) !== (yb > 0)) at.push(-(P[a + 2] + (P[b + 2] - P[a + 2]) * (ya / (ya - yb))));
        }
        if (at.length === 2 && Math.abs(at[0] - at[1]) > 0.02) solid.push([Math.min(at[0], at[1]), Math.max(at[0], at[1])]);
      }
    }
    solid.sort((a, b) => a[0] - b[0]);
    const out = [];
    let end = null;
    for (const [a, b] of solid) { if (end !== null && a > end + 1) out.push([end, a]); end = end === null ? b : Math.max(end, b); }
    return out;
  }

  /** The bridges across `axis`: { id, name, s, openings: [{ s, o, half }] }, in the order they come downstream. */
  function bridgesOn(plan, axis, terrain, surface) {
    const out = [];
    for (const r of plan.records('landmarks')) {
      if (!r.bridge || !Rome.schema.isPoint(r.position)) continue;
      const [x, z] = r.position, q = axis.locate(x, z);
      if (Math.abs(q.o) > Math.max(axis.free(q.s, 1), axis.free(q.s, -1)) || q.d > r.bridge.length / 2) continue;
      const h = ((r.headingDeg || 0) * Math.PI) / 180, d = [Math.sin(h), -Math.cos(h)];
      const model = Rome.models.get(r.modelId), y = surface - terrain.heightAt(x, z) + D.boatHigh;
      const list = model && model.L0 ? gaps(model, y) : [];
      const openings = list.map(([a, b]) => { const m = (a + b) / 2, c = axis.locate(x + d[0] * m, z + d[1] * m), across = Math.abs(d[0] * axis.at(c.s, 0)[3] - d[1] * axis.at(c.s, 0)[2]); return { s: c.s, o: c.o, half: ((b - a) / 2) * across }; })
        .filter((g) => g.o + g.half < axis.bank(g.s, 1) + g.half && g.o - g.half > -axis.bank(g.s, -1) - g.half);
      out.push({ id: r.id, name: r.name, s: q.s, width: r.bridge.width || 8, openings });
    }
    return out.sort((a, b) => a.s - b.s);
  }

  // ---- the whole ----------------------------------------------------------------------------------------------

  /** The waterway of a plan, worked out once and kept on it: { W, axes, split, merge, bridges, surface, quay }, or null without a river. */
  function build(plan, terrain) {
    if (plan._river && plan._river.records === plan._records) return plan._river;
    const W = water(plan), out = (plan._river = { records: plan._records, W, surface: W.surface, axes: [] });
    if (!W.rings.length) return out;
    const R = raster(W), { d, w } = R;
    const wet = [];
    for (let k = 0; k < d.length; k++) if (d[k]) wet.push(k);
    if (!wet.length) return out;
    // the ends: the widest places in the first and the last rows of the river (the Tiber runs from north to south)
    const end = (row) => { let a = -1; for (const k of wet) if (Math.floor(k / w) === row && (a < 0 || Math.abs((k % w) - mid(row)) < Math.abs((a % w) - mid(row)))) a = k; return a; };
    const mid = (row) => { let s = 0, n = 0; for (const k of wet) if (Math.floor(k / w) === row) { s += k % w; n++; } return s / n; };
    let a = end(Math.floor(wet[0] / w)), b = end(Math.floor(wet[wet.length - 1] / w));
    if (plan.config.flow === 'north') [a, b] = [b, a]; // a river that runs the other way
    const first = way(R, a, b, () => 1);
    if (first.length < 20) return out;
    const isle = islandCells(R), ways = [first];
    if (isle) { // the other arm: the way again, with the water beside the island that the first way took made dear
      const dear = new Uint8Array(d.length), shore = isle.filter((k) => d[k - 1] || d[k + 1] || d[k - w] || d[k + w]).map(R.at);
      for (const k of first) {
        const [x, z] = R.at(k), i = k % w, j = (k - i) / w;
        if (!shore.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 1600)) continue;
        for (let y = -3; y <= 3; y++) for (let q = -3; q <= 3; q++) if (j + y >= 0 && j + y < R.h && i + q >= 0 && i + q < w) dear[(j + y) * w + i + q] = 1;
      }
      const second = way(R, a, b, (k) => (dear[k] ? 60 : 1));
      ways.push(second);
    }
    const ends = (cells) => { // out to the edge of the map
      const pts = cells.map(R.at), b0 = plan.bounds;
      if (b0) for (const k of [0, pts.length - 1]) { if (pts[k][1] - b0.minZ < 12) pts[k] = [pts[k][0], b0.minZ]; else if (b0.maxZ - pts[k][1] < 12) pts[k] = [pts[k][0], b0.maxZ]; }
      return pts;
    };
    out.axes = ways.map((c) => new Axis(ends(c), W));
    // where the arms part and meet again, on each axis
    out.split = out.axes.map((A) => A.L); out.merge = out.axes.map(() => 0);
    if (out.axes.length > 1) {
      out.axes.forEach((A, k) => {
        const B = out.axes[1 - k];
        for (let s = 0; s <= A.L; s += 4) { const p = A.at(s, 0); if (B.locate(p[0], p[1]).d > 6) { out.split[k] = Math.min(out.split[k], s); out.merge[k] = Math.max(out.merge[k], s); } }
      });
    }
    out.bridges = out.axes.map((A) => bridgesOn(plan, A, terrain, W.surface));
    // stations with a quay on that side
    out.quay = out.axes.map((A) => [new Uint8Array(A.n), new Uint8Array(A.n)]);
    if (Rome.quays) for (const b1 of Rome.quays.banks(plan)) {
      const x = (b1.a[0] + b1.b[0]) / 2, z = (b1.a[1] + b1.b[1]) / 2;
      out.axes.forEach((A, k) => {
        const q = A.locate(x, z);
        if (Math.abs(Math.abs(q.o) - A.bank(q.s, q.o)) > 12) return;
        for (let i = Math.floor((q.s - 8) / A.step); i <= Math.ceil((q.s + 8) / A.step); i++) if (i >= 0 && i < A.n) out.quay[k][q.o > 0 ? 0 : 1][i] = 1;
      });
    }
    return out;
  }

  /** Is there a quay within `m` metres of station s on `side` of axis k? */
  function quayAt(river, k, s, side, m) {
    const A = river.axes[k], q = river.quay[k][side > 0 ? 0 : 1];
    for (let i = Math.max(0, Math.floor((s - m) / A.step)); i <= Math.min(A.n - 1, Math.ceil((s + m) / A.step)); i++) if (q[i]) return true;
    return false;
  }

  /**
   * A lane of axis k: offsets o, one a station, from the wish `want(s)`, kept `clear` m off both banks and led through an opening
   * at least `beam` + 2 m wide of every bridge (the widest one near the wish).
   */
  function lane(river, k, want, clear, beam) {
    const A = river.axes[k], out = new Float32Array(A.n), raw = [];
    for (let i = 0; i < A.n; i++) {
      const s = i * A.step, l = A.free(s, 1) - clear, r = -(A.free(s, -1) - clear);
      raw.push(l < r ? (l + r) / 2 : Math.min(l, Math.max(r, want(s))));
    }
    for (let i = 0; i < A.n; i++) out[i] = blur((j) => raw[Math.min(Math.max(j, 0), A.n - 1)], i, 5);
    for (const br of river.bridges[k]) {
      const w0 = A.value(out, br.s);
      let best = null;
      for (const g of br.openings) {
        if (g.half * 2 < beam + 2 || g.o > A.bank(g.s, 1) - beam / 2 - 1.5 || g.o < -A.bank(g.s, -1) + beam / 2 + 1.5) continue;
        const c = Math.abs(g.o - w0) - g.half * 0.6;
        if (!best || c < best.c) best = { c, g };
      }
      if (!best) continue;
      const g = best.g;
      for (let i = 0; i < A.n; i++) {
        const far = Math.abs(i * A.step - g.s) - D.straight - br.width / 2;
        if (far > D.ease) continue;
        const f = 1 - smoothstep(far / D.ease);
        out[i] += (g.o - out[i]) * f;
      }
    }
    return out;
  }

  // ---- the towpath --------------------------------------------------------------------------------------------

  /** The lowest bridge on axis 0: boats from the sea go no further. Metres along the axis, 0 without a bridge. */
  const lowest = (river) => river.bridges[0].reduce((m, b) => Math.max(m, b.s), 0);

  /** Where the haulers can walk: for each side { side, from } with the path running from `from` to the end of the river. */
  function towpaths(river) {
    if (!river.axes.length) return [];
    const A = river.axes[0], stop = lowest(river) + D.path.keep;
    return [1, -1].map((side) => {
      let from = stop;
      for (let i = 0; i < A.n; i++) if (i * A.step > stop && river.quay[0][side > 0 ? 0 : 1][i]) from = i * A.step + 6; // up to the last quay on this side
      return { side, from };
    });
  }

  /** A place on the towpath: [x, z, tx, tz] at s, `off` metres further inland. */
  function pathAt(river, side, s, off) {
    const A = river.axes[0];
    return A.at(s, side * (blur((k) => A.edge[side > 0 ? 0 : 1][Math.min(Math.max(k, 0), A.n - 1)], Math.round(s / A.step), 1.5) + D.path.off + (off || 0)));
  }

  function index(plan, ground) {
    const river = build(plan, ground), pieces = new Map(), standins = new Map(), shapes = [];
    for (const t of towpaths(river)) {
      const id = 'towpath-' + (t.side > 0 ? 'left' : 'right'), P = D.path, A = river.axes[0];
      if (A.L - t.from < 60) continue;
      standins.set(id, { id, kind: 'towpath', title: 'Towpath', category: 'river', grade: 'D', sourceIds: [],
        description: 'The trodden path along the bank on which gangs of men and yokes of oxen haul the barges up from the sea ports.' });
      const row = (s) => { const q = pathAt(river, t.side, s, 0), n = [q[3] * t.side, -q[2] * t.side]; return [-1, 1].map((k) => [q[0] + n[0] * P.half * k, q[1] + n[1] * P.half * k]); };
      const n = Math.floor((A.L - t.from) / P.step), UP = [0, 1, 0], lift = (p) => [p[0], ground.meshHeightAt(p[0], p[1]) + P.lift, p[1]];
      let a = row(t.from);
      for (let i = 1; i <= n; i++) {
        const b = row(t.from + i * P.step), ring = [a[0], b[0], b[1], a[1]], col = plan.chunkCol(a[0][0]), r = plan.chunkRow(a[0][1]), pid = id + '@' + col + ',' + r;
        if (!pieces.has(pid)) pieces.set(pid, { id: pid, col, row: r, record: { id }, items: [], sig: 0 });
        const p = pieces.get(pid);
        for (const bit of ground.drape(ring)) { const v = bit.map(lift); for (let k = 1; k + 1 < v.length; k++) p.items.push({ v: [v[0], v[k], v[k + 1]], n: UP, k: 'trampled' }); }
        p.sig = (p.sig * 31 + Math.round(a[0][0] * 100) + Math.round(a[0][1] * 100) * 7) >>> 0;
        shapes.push({ kind: 'towpaths', record: null, ring, cover: false });
        a = b;
      }
    }
    return { pieces: Array.from(pieces.values()), cover: [], standins, shapes };
  }

  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    mb.solid = false;
    mb.owner('towpaths', piece.record.id);
    for (const it of piece.items) mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    mb.solid = solid;
  }

  Rome.river = { build, lane, gaps, quayAt, lowest, towpaths, pathAt, smoothstep, D };
  Rome.towpaths = { index, draw };
  if (Rome.derived) Rome.derived.register('towpaths', Rome.towpaths);
})(window.Rome);
