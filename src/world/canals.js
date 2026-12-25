/**
 * Canals: each open watercourse of type `canal` (`data/city/watercourses.js`) as a sunken
 * channel between stone walls, not a strip of water on the grass. Derived from the record, the road network and the
 * ground, and registered as a derived source (plan/derived.js); triangles belong to the watercourse record.
 *
 *   channel   the ground is cut along it; tufa faces go down to the water, with a travertine parapet on top
 *   water     level with the low ground at its head, falling only where the ground does, and down to the river at a mouth
 *   crossing  where a street crosses, the parapets stop and the paving carries over the water, with a parapet each side
 *   ends      a headwall with an arch where a covered canal carries on; a sill where a basin feeds it; else a plain wall
 *
 * An open basin (`waters.js`, type `basin`, no `surface`) is dug out the same way: its water lies just over the lowest ground
 * on its outline (world/water.js draws it), so without the cut any higher ground would bury it. Along the edges in `stepsEdges` it has steps
 * down into the water instead of a wall.
 *
 * Covered canals draw nothing. Grade D for every dimension but the width.
 */
(function (Rome) {
  'use strict';

  const D = {
    wall: 0.6,        // thickness of the side walls
    parapet: 0.85,    // above the ground: a walker cannot step over it
    coping: 0.15,     // travertine shows this far down inside the wall's foot
    skirt: 0.5,       // the outer face goes this far under the ground
    below: 0.4,       // the walls go this far under the water
    free: 0.9,        // water under the lowest ground beside it, at least
    head: 25,         // m from the upstream end whose lowest ground sets the first level
    step: 4,          // longest piece made at once
    join: 3,          // an end this near a covered canal's end, or a basin, is joined to it
    mouth: 6,         // an end this near the river (or in it) is a mouth
    deck: 0.35,       // thickness of a street's paving over the water
    rail: 0.35,       // thickness of the parapets along a crossing street
    arch: { r: 1.3, tunnel: 4, under: 0.35 },
    steps: { rise: 0.24, tread: 0.36, under: 0.6 }, // at most so high, so deep, and so far down under the water
  };
  const UP = [0, 1, 0];

  const usable = (r) => r.type === 'canal' && Array.isArray(r.points) && r.points.length >= 2 && r.points.every(Rome.schema.isPoint);
  const near = (p, ring, reach) => Rome.geom.pointInRing(p[0], p[1], ring)
    || ring.some((a, i) => Rome.geom.distToSegment(p[0], p[1], a, ring[(i + 1) % ring.length]).d <= reach);

  /** Where streets cross the line a-b: { s along it, c, d the street's direction, half, y its height, id }. */
  function crossings(plan, ground, a, b, len) {
    const out = [];
    if (!plan.roads) return out;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    for (const e of plan.roads.edges) {
      const S = e.samples;
      for (let i = 0; i < S.length - 1; i++) {
        const p = S[i], q = S[i + 1];
        const f = (o) => (o.x - a[0]) * -uz + (o.z - a[1]) * ux; // distance to the left of the canal
        const fp = f(p), fq = f(q);
        if ((fp >= 0) === (fq >= 0)) continue;
        const t = fp / (fp - fq), c = [p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t];
        const s = (c[0] - a[0]) * ux + (c[1] - a[1]) * uz;
        if (s < 0 || s > len) continue;
        const l = Math.hypot(q.x - p.x, q.z - p.z) || 1, h = Rome.roads.heights(e, ground);
        out.push({ s, c, d: [(q.x - p.x) / l, (q.z - p.z) / l], half: p.half, y: Math.min(h[i], h[i + 1]), top: Math.max(h[i], h[i + 1]) });
      }
    }
    return out;
  }

  /** The cross-sections of a canal every D.step m: { s, x, z, nx, nz (mitred, to the left), low, g: [left, right] }. */
  function stations(rec, ground) {
    const P = rec.points, half = rec.width / 2, out = [];
    const dirs = P.slice(1).map((q, i) => { const l = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]) || 1; return [(q[0] - P[i][0]) / l, (q[1] - P[i][1]) / l, l]; });
    let cum = 0;
    const add = (x, z, d0, d1, seg) => {
      let nx = -(d0[1] + d1[1]), nz = d0[0] + d1[0];
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const m = 1 / Math.max(0.3, nx * -d0[1] + nz * d0[0]);
      nx *= m; nz *= m;
      const at = (t) => ground.heightAt(x + nx * t, z + nz * t);
      const g = [1, -1].map((sg) => Math.max(at(sg * half), at(sg * (half + D.wall))));
      out.push({ s: cum, x, z, nx, nz, g, low: Math.min(at(half), at(-half), at(0)), seg });
    };
    dirs.forEach((d, i) => {
      const n = Math.max(1, Math.ceil(d[2] / D.step));
      for (let k = i ? 1 : 0; k <= n; k++) {
        if (k) cum += d[2] / n;
        add(P[i][0] + d[0] * d[2] * k / n, P[i][1] + d[1] * d[2] * k / n, d, k === n && dirs[i + 1] ? dirs[i + 1] : d, i);
      }
    });
    return out;
  }

  function buildOne(plan, ground, rec, canals, put, cover, shapes) {
    const half = rec.width / 2, outer = half + D.wall;
    const S = stations(rec, ground), last = S.length - 1;
    const end = (p) => {
      const c = canals.find((o) => o !== rec && o.state === 'covered' && [o.points[0], o.points[o.points.length - 1]].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= D.join));
      if (c) return { kind: 'covered' };
      for (const w of plan.records('waters')) {
        if (w.state !== 'open' || !Array.isArray(w.polygon) || !near(p, w.polygon, w.type === 'river' ? D.mouth : D.join)) continue;
        let y = w.surface;
        if (!Number.isFinite(y)) y = Math.min(...w.polygon.map((q) => ground.heightAt(q[0], q[1]))) + 0.05; // as world/water.js
        return { kind: w.type === 'river' ? 'river' : 'basin', y };
      }
      return { kind: 'wall' };
    };
    const ends = [end(rec.points[0]), end(rec.points[rec.points.length - 1])];

    // The water: never uphill, never above the ground beside it, and at the river's own level at a mouth.
    let w = Math.min(...S.filter((q) => q.s <= D.head).map((q) => q.low)) - D.free;
    if (ends[0].kind === 'basin') w = Math.min(w, ends[0].y - 0.05); // the basin feeds it
    const floor = ends[1].kind === 'river' ? ends[1].y + 0.03 : -Infinity;
    for (const q of S) q.w = w = Math.max(floor, Math.min(w, q.low - D.free));

    const items = []; // of the piece being made
    const quad = (a, b, c, d, n, k, solid = true) => items.push({ v: [a, b, c], n, k, solid }, { v: [a, c, d], n, k, solid });
    const flush = (x, z) => { if (items.length) put(rec, [x, z], items.splice(0)); };
    const mix = (a, b, f) => a + (b - a) * f;

    const cross = [];
    for (let i = 1; i < rec.points.length; i++) {
      const a = rec.points[i - 1], b = rec.points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len) cross.push(...crossings(plan, ground, a, b, len));
    }
    /** How far (x, z) is beyond the edge of the nearest crossing street, and that street. */
    const street = (x, z) => {
      let best = null;
      for (const c of cross) {
        const dx = x - c.c[0], dz = z - c.c[1];
        if (Math.abs(dx * c.d[0] + dz * c.d[1]) > 3 * outer + c.half) continue;
        const o = Math.abs(dx * -c.d[1] + dz * c.d[0]) - c.half;
        if (!best || o < best.o) best = { o, c };
      }
      return best;
    };

    for (let i = 0; i < last; i++) {
      const a = S[i], b = S[i + 1];
      const P = (f, t, y) => [mix(a.x + a.nx * t, b.x + b.nx * t, f), y, mix(a.z + a.nz * t, b.z + b.nz * t, f)];
      const G = (f, k) => mix(a.g[k], b.g[k], f);
      const W = (f) => mix(a.w, b.w, f);
      quad(P(0, half, a.w), P(1, half, b.w), P(1, -half, b.w), P(0, -half, a.w), UP, 'water', false);
      const ring = [[1, 0, 1], [1, 1, 1], [-1, 1, 1], [-1, 0, 1]].map(([sg, f]) => { const p = P(f, sg * outer, 0); return [p[0], p[2]]; });
      cover.push(ring);
      shapes.push({ kind: 'canals', record: null, ring, cover: false });
      [1, -1].forEach((sg, k) => {
        const inn = [-a.nx * sg, 0, -a.nz * sg], out = [a.nx * sg, 0, a.nz * sg];
        // Cut the side where a street's edge passes, so its parapet stops there.
        const cuts = [0, 1], N = 40;
        const o = (f) => { const p = P(f, sg * (half + D.wall / 2), 0), q = street(p[0], p[2]); return q ? q.o : Infinity; };
        for (let j = 0; j < N; j++) {
          const o0 = o(j / N), o1 = o((j + 1) / N);
          if ((o0 > 0) !== (o1 > 0)) cuts.push(Number.isFinite(o0) && Number.isFinite(o1) ? (j + o0 / (o0 - o1)) / N : j / N);
        }
        cuts.sort((x, y) => x - y);
        for (let j = 0; j < cuts.length - 1; j++) {
          const f0 = cuts[j], f1 = cuts[j + 1];
          if (f1 - f0 < 1e-4) continue;
          const m = P((f0 + f1) / 2, sg * (half + D.wall / 2), 0), under = street(m[0], m[2]);
          const I = (f, y) => P(f, sg * half, y), O = (f, y) => P(f, sg * outer, y);
          const face = (y0, y1, key) => quad(I(f0, y0(f0)), I(f1, y0(f1)), I(f1, y1(f1)), I(f0, y1(f0)), inn, key);
          const foot = (f) => W(f) - D.below;
          if (under && under.o <= 0) { // carries the street
            face(foot, () => under.c.y - 0.02, 'tufa');
            continue;
          }
          const g = (f) => G(f, k), top = (f) => g(f) + D.parapet, line = (f) => Math.max(g(f) - D.coping, W(f) + 0.1);
          face(foot, line, 'tufa');
          face(line, top, 'travertine');
          quad(I(f0, top(f0)), I(f1, top(f1)), O(f1, top(f1)), O(f0, top(f0)), UP, 'travertine');
          quad(O(f0, g(f0) - D.skirt), O(f1, g(f1) - D.skirt), O(f1, top(f1)), O(f0, top(f0)), out, 'travertine');
          for (const [f, dir] of [[f0, -1], [f1, 1]]) { // ends of the parapet: at a street, and at the canal's own ends
            if (!(cuts.length > 2 && f > 0 && f < 1) && !(i === 0 && f === 0) && !(i === last - 1 && f === 1)) continue;
            const n = [(b.x - a.x) * dir, 0, (b.z - a.z) * dir];
            quad(I(f, g(f) - D.skirt), O(f, g(f) - D.skirt), O(f, top(f)), I(f, top(f)), n, 'travertine');
          }
        }
      });
      flush((a.x + b.x) / 2, (a.z + b.z) / 2);
    }

    // The streets over it: a parapet along each edge of the paving, wall to wall, and the underside.
    for (const c of cross) {
      const q = S.reduce((m, p) => (Math.hypot(p.x - c.c[0], p.z - c.c[1]) < Math.hypot(m.x - c.c[0], m.z - c.c[1]) ? p : m));
      const l = Math.hypot(q.nx, q.nz), cl = [q.nx / l, q.nz / l]; // the canal's normal
      const along = c.d[0] * cl[0] + c.d[1] * cl[1]; // metres across the canal for each along the street
      if (Math.abs(along) < 0.3) continue; // runs along it rather than across
      const n = [-c.d[1], c.d[0]], skew = (n[0] * cl[0] + n[1] * cl[1]) / along;
      const R = (u, v, y) => [c.c[0] + c.d[0] * (u - v * skew) + n[0] * v, y, c.c[1] + c.d[1] * (u - v * skew) + n[1] * v];
      const reach = outer / Math.abs(along), y0 = c.y - D.deck, y1 = c.top + D.parapet;
      quad(R(-reach, -c.half, y0), R(reach, -c.half, y0), R(reach, c.half, y0), R(-reach, c.half, y0), [0, -1, 0], 'tufa', false);
      for (const sg of [1, -1]) {
        const v0 = sg * c.half, v1 = sg * (c.half + D.rail), O = [n[0] * sg, 0, n[1] * sg], A = [c.d[0], 0, c.d[1]];
        quad(R(-reach, v1, y0), R(reach, v1, y0), R(reach, v1, y1), R(-reach, v1, y1), O, 'travertine');
        quad(R(-reach, v0, y0), R(reach, v0, y0), R(reach, v0, y1), R(-reach, v0, y1), [-O[0], 0, -O[2]], 'travertine');
        quad(R(-reach, v0, y1), R(reach, v0, y1), R(reach, v1, y1), R(-reach, v1, y1), UP, 'travertine');
        quad(R(-reach, v0, y0), R(reach, v0, y0), R(reach, v1, y0), R(-reach, v1, y0), [0, -1, 0], 'travertine');
        for (const u of [-reach, reach]) quad(R(u, v0, y0), R(u, v1, y0), R(u, v1, y1), R(u, v0, y1), [A[0] * Math.sign(u), 0, A[2] * Math.sign(u)], 'travertine');
      }
      flush(c.c[0], c.c[1]);
    }

    // The ends.
    ends.forEach((e, k) => {
      if (e.kind === 'river') return; // open to the water
      const q = S[k ? last : 0], r = S[k ? last - 1 : 1];
      const l = Math.hypot(q.x - r.x, q.z - r.z) || 1, d = [(q.x - r.x) / l, (q.z - r.z) / l]; // out of the canal
      const P = (u, t, y) => [q.x + d[0] * u + q.nx * t, y, q.z + d[1] * u + q.nz * t];
      const inn = [-d[0], 0, -d[1]], out = [d[0], 0, d[1]], foot = q.w - D.below;
      if (e.kind === 'basin') { // the basin's water runs in over a sill
        quad(P(0, half, foot), P(0, -half, foot), P(0, -half, e.y - 0.02), P(0, half, e.y - 0.02), inn, 'tufa');
        quad(P(0.05, half, e.y), P(0.05, -half, e.y), P(-0.5, -half, q.w), P(-0.5, half, q.w), [inn[0], 0.6, inn[2]], 'water', false);
        flush(q.x, q.z);
        return;
      }
      const ground0 = Math.max(q.g[0], q.g[1]), top = ground0 + D.parapet;
      if (e.kind === 'wall') quad(P(0, half, foot), P(0, -half, foot), P(0, -half, top), P(0, half, top), inn, 'tufa');
      else { // an arch in the headwall, and the dark of the covered canal behind it
        const R = Math.min(D.arch.r, half - 0.2), N = 10;
        const crown = Math.max(q.w + 0.4, Math.min(q.w + 0.6 + R, ground0 - D.arch.under)), spring = Math.max(q.w + 0.2, crown - R);
        const T = D.arch.tunnel, pts = [];
        for (let i = 0; i <= N; i++) { const th = Math.PI * i / N; pts.push([-R * Math.cos(th), spring + (crown - spring) * Math.sin(th)]); }
        for (const sg of [1, -1]) {
          quad(P(0, sg * R, foot), P(0, sg * half, foot), P(0, sg * half, top), P(0, sg * R, top), inn, 'tufa');
          quad(P(0, sg * R, foot), P(T, sg * R, foot), P(T, sg * R, spring), P(0, sg * R, spring), [-q.nx * sg, 0, -q.nz * sg], 'sewer_dark', false);
        }
        for (let i = 0; i < N; i++) {
          const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
          quad(P(0, t0, h0), P(0, t1, h1), P(0, t1, top), P(0, t0, top), inn, 'tufa');
          quad(P(0, t0, h0), P(0, t1, h1), P(T, t1, h1), P(T, t0, h0), [0, -1, 0], 'sewer_dark', false);
          quad(P(T, t0, foot), P(T, t1, foot), P(T, t1, h1), P(T, t0, h0), inn, 'sewer_dark', false);
          const o = (t, h) => [t * 1.18, spring + (h - spring) * 1.18 + (h > spring + 1e-6 ? 0.02 : 0)]; // the travertine ring
          const [a0, b0] = o(t0, h0), [a1, b1] = o(t1, h1);
          quad(P(-0.04, t0, h0), P(-0.04, t1, h1), P(-0.04, a1, b1), P(-0.04, a0, b0), inn, 'travertine', false);
        }
        quad(P(0, R, q.w), P(0, -R, q.w), P(T, -R, q.w), P(T, R, q.w), UP, 'water', false);
      }
      // the top and back of the wall, on the ground beyond the cut
      quad(P(0, outer, top), P(0, -outer, top), P(D.wall, -outer, top), P(D.wall, outer, top), UP, 'travertine');
      quad(P(D.wall, outer, ground0 - 2 * D.skirt), P(D.wall, -outer, ground0 - 2 * D.skirt), P(D.wall, -outer, top), P(D.wall, outer, top), out, 'travertine');
      for (const sg of [1, -1]) quad(P(0, sg * outer, ground0 - 2 * D.skirt), P(D.wall, sg * outer, ground0 - 2 * D.skirt), P(D.wall, sg * outer, top), P(0, sg * outer, top), [q.nx * sg, 0, q.nz * sg], 'travertine');
      flush(q.x, q.z);
    });
    return { stations: S, ends, cross };
  }

  /** The rim of a basin: a wall round the outline from under the water to a parapet, open where a canal leaves. */
  function buildBasin(plan, ground, rec, canals, put, cover, shapes) {
    const ring = Rome.geom.signedArea(rec.polygon) > 0 ? rec.polygon : rec.polygon.slice().reverse(), n = ring.length;
    const y = Math.min(...ring.map((q) => ground.heightAt(q[0], q[1]))) + 0.05; // as world/water.js
    const dir = (i) => { const a = ring[i % n], b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    const flip = Rome.geom.pointInRing(ring[0][0] + (ring[1][0] - ring[0][0]) / 2 + dir(0)[1] * 0.1, ring[0][1] + (ring[1][1] - ring[0][1]) / 2 - dir(0)[0] * 0.1, ring) ? -1 : 1;
    const off = ring.map((p, i) => { // the outline moved out by the wall's thickness, mitred
      const d0 = dir(i + n - 1), d1 = dir(i), a = [d0[1] * flip, -d0[0] * flip], b = [d1[1] * flip, -d1[0] * flip];
      const k = D.wall / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]);
      return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
    });
    // the edges with steps, by the numbers of the record's own outline
    const turned = ring !== rec.polygon, stepped = new Set((rec.stepsEdges || []).map((k) => (turned ? (2 * n - 2 - k) % n : k)));
    const contour = off.map((q) => new THREE.Vector2(q[0], q[1]));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) cover.push([off[i], off[j], off[k]]);
    for (let i = 0; i < n; i++) {
      const d = dir(i), a = ring[i], b = ring[(i + 1) % n], oa = off[i], ob = off[(i + 1) % n];
      shapes.push({ kind: 'canals', record: null, ring: [a, b, ob, oa], cover: false });
      const cuts = [0, 1], gaps = [];
      const pieces = Math.ceil(d[2] / 10);
      for (let k = 1; k < pieces; k++) cuts.push(k / pieces);
      for (const c of canals) for (const p of c.state === 'open' ? [c.points[0], c.points[c.points.length - 1]] : []) {
        const q = Rome.geom.distToSegment(p[0], p[1], a, b);
        if (q.d > D.join) continue;
        const w = (c.width / 2 + D.wall) / d[2];
        gaps.push([q.t - w, q.t + w]);
        cuts.push(Math.max(0, q.t - w), Math.min(1, q.t + w));
      }
      cuts.sort((p, q) => p - q);
      const at = (o, f) => (o ? [oa[0] + (ob[0] - oa[0]) * f, oa[1] + (ob[1] - oa[1]) * f] : [a[0] + d[0] * d[2] * f, a[1] + d[1] * d[2] * f]);
      const out = [d[1] * flip, 0, -d[0] * flip], inn = [-out[0], 0, -out[2]];
      const high = (f) => Math.max(...[0, 1].map((o) => { const q = at(o, f); return ground.heightAt(q[0], q[1]); }));
      const low = y - D.steps.under, flight = stepped.has(i) ? Math.ceil((Math.max(...cuts.map(high)) - low) / D.steps.rise) : 0;
      for (let k = 0; k < cuts.length - 1; k++) {
        const f0 = cuts[k], f1 = cuts[k + 1], m = (f0 + f1) / 2;
        if (f1 - f0 < 1e-6 || gaps.some((g) => m > g[0] && m < g[1])) continue;
        const g = [f0, f1].map(high);
        const V = (o, j, h) => { const q = at(o, j ? f1 : f0); return [q[0], h, q[1]]; };
        const items = [];
        const quad = (p, q, r, s, nn, key) => items.push({ v: [p, q, r], n: nn, k: key, solid: true }, { v: [p, r, s], n: nn, k: key, solid: true });
        if (flight) { // the coping, level with the ground, and the steps from it into the water, all as long as the edge
          const S = (s, j, h) => { const q = at(0, j ? f1 : f0); return [q[0] + inn[0] * s * D.steps.tread, h, q[1] + inn[2] * s * D.steps.tread]; };
          const H = (s) => g.map((h) => h + 0.02 - ((h + 0.02 - low) * s) / flight);
          quad(S(0, 0, g[0] + 0.02), S(0, 1, g[1] + 0.02), V(1, 1, g[1] + 0.02), V(1, 0, g[0] + 0.02), UP, 'travertine');
          quad(V(1, 0, g[0] - D.skirt), V(1, 1, g[1] - D.skirt), V(1, 1, g[1] + 0.02), V(1, 0, g[0] + 0.02), out, 'travertine');
          for (let s = 0; s < flight; s++) {
            const a = H(s), b = H(s + 1);
            quad(S(s, 0, b[0]), S(s, 1, b[1]), S(s, 1, a[1]), S(s, 0, a[0]), inn, 'travertine');
            quad(S(s, 0, b[0]), S(s, 1, b[1]), S(s + 1, 1, b[1]), S(s + 1, 0, b[0]), UP, 'travertine');
          }
          put(rec, at(0, m), items, 'waters');
          continue;
        }
        const line = g.map((h) => Math.max(h - D.coping, y + 0.05)), top = g.map((h) => h + D.parapet);
        quad(V(0, 0, y - D.below), V(0, 1, y - D.below), V(0, 1, line[1]), V(0, 0, line[0]), inn, 'tufa');
        quad(V(0, 0, line[0]), V(0, 1, line[1]), V(0, 1, top[1]), V(0, 0, top[0]), inn, 'travertine');
        quad(V(0, 0, top[0]), V(0, 1, top[1]), V(1, 1, top[1]), V(1, 0, top[0]), UP, 'travertine');
        quad(V(1, 0, g[0] - D.skirt), V(1, 1, g[1] - D.skirt), V(1, 1, top[1]), V(1, 0, top[0]), out, 'travertine');
        const c = at(0, m);
        put(rec, c, items, 'waters');
      }
    }
  }

  /** `index(plan, ground)` -> { pieces, cover, standins, shapes } in the shape plan/derived.js files by chunk. */
  function index(plan, ground) {
    const pieces = new Map(), cover = [], shapes = [], built = [];
    const put = (rec, at, items, kind) => {
      const col = plan.chunkCol(at[0]), row = plan.chunkRow(at[1]), id = rec.id + '@' + col + ',' + row;
      let p = pieces.get(id);
      if (!p) pieces.set(id, (p = { id, col, row, record: rec, kind: kind || 'watercourses', items: [], sig: 0 }));
      for (const it of items) for (const v of it.v) p.sig = (p.sig * 31 + Math.round(v[0] * 100) * 7 + Math.round(v[1] * 100) * 13 + Math.round(v[2] * 100)) >>> 0;
      p.items.push(...items);
    };
    const canals = plan.records('watercourses').filter(usable);
    for (const rec of canals) if (rec.state === 'open') built.push(buildOne(plan, ground, rec, canals, put, cover, shapes));
    for (const rec of plan.records('waters')) {
      if (rec.type !== 'basin' || rec.state !== 'open' || Number.isFinite(rec.surface)) continue;
      if (Array.isArray(rec.polygon) && rec.polygon.length >= 3 && rec.polygon.every(Rome.schema.isPoint)) buildBasin(plan, ground, rec, canals, put, cover, shapes);
    }
    return { pieces: Array.from(pieces.values()), cover, standins: new Map(), shapes, built };
  }

  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    mb.owner(piece.kind, piece.record.id);
    for (const it of piece.items) {
      mb.solid = it.solid;
      mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    }
    mb.solid = solid;
  }

  Rome.canals = { index, draw, D };
  if (Rome.derived) Rome.derived.register('canals', Rome.canals);
})(window.Rome);
