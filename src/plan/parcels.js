/**
 * Whole blocks: the ground between the streets and lanes of an ordinary
 * quarter, cut up into few large plots that share their side walls and reach the edge of the block on every side.
 * Pure 2D in metres, no globals but `Rome`; plan/blocks.js calls it and turns the plots into lots.
 *
 * A block is traced from the raster as a ring with straight edges and cut in two, again and again, by a straight wall. Each
 * cut is the best of some tens: it leaves plots that are close to four-sided, not too narrow, and that all keep a street or lane.
 * A plot is always a convex quad, as every lot is.
 */
(function (Rome) {
  'use strict';

  const LEAN = 1.1; // m an outline may stray from the raster's edge
  const INSET = 0.1; // m the outline stands inside the raster's edge, whose cells are only good to half a metre
  const LEAST = 7, SLIM = 9.5; // m across: no plot is narrower than the first, and one below the second counts against a cut
  const TIP = 4; // m: how wide the narrow end of a three-cornered plot is
  const SMALL = 75; // m2: the smallest plot
  const DOOR = 5; // m of street or lane a plot needs
  const WASTE = 0.09; // of a plot, the part that may be lost by making it four-sided before it is cut again

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  function area(ring) {
    let a = 0;
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a / 2;
  }
  /** Where the lines p + s d and q + t e meet, or null. */
  function meet(p, d, q, e) {
    const den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-6) return null;
    const s = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den;
    return [p[0] + d[0] * s, p[1] + d[1] * s];
  }

  // ------------------------------------------------------------------ from the raster to a ring
  /**
   * The edges of a patch of cells, `inside(i, j)`, within the box [i0, j0, i1, j1], as closed rings of cell corners: the outer
   * one first (area above 0), then the holes.
   */
  function trace(inside, [i0, j0, i1, j1]) {
    const W = i1 - i0 + 3, next = new Map(), at = (i, j) => (i - i0 + 1) + (j - j0 + 1) * W;
    const add = (a, b) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!inside(i, j)) continue;
      if (!inside(i, j - 1)) add(at(i, j), at(i + 1, j));
      if (!inside(i + 1, j)) add(at(i + 1, j), at(i + 1, j + 1));
      if (!inside(i, j + 1)) add(at(i + 1, j + 1), at(i, j + 1));
      if (!inside(i - 1, j)) add(at(i, j + 1), at(i, j));
    }
    const rings = [];
    for (const from of Array.from(next.keys())) {
      while (next.get(from).length) {
        const ring = [];
        let p = from, d = 0;
        do {
          ring.push([(p % W) - 1 + i0, Math.floor(p / W) - 1 + j0]);
          const l = next.get(p);
          let k = 0;
          if (l.length > 1) { const right = d === 1 ? W : d === W ? -1 : d === -1 ? -W : 1; k = Math.max(0, l.findIndex((q) => q - p === right)); } // two cells that touch at a corner are apart
          const q = l.splice(k, 1)[0];
          d = q - p;
          p = q;
        } while (p !== from);
        rings.push(ring);
      }
    }
    return rings.sort((a, b) => area(b) - area(a));
  }

  /** A traced ring with straight edges: the corners that matter, each where the lines through the edges beside it meet. */
  function straighten(ring) {
    const n = ring.length;
    let a = 0, b = 0;
    for (let k = 0; k < n; k++) if (dist(ring[k], ring[0]) > dist(ring[a], ring[0])) a = k;
    for (let k = 0; k < n; k++) if (dist(ring[k], ring[a]) > dist(ring[b], ring[a])) b = k;
    if (a > b) { const t = a; a = b; b = t; }
    const keep = [];
    const thin = (i, j) => { // the corners from i up to, not including, j
      const p = ring[i % n], q = ring[j % n], l = dist(p, q) || 1;
      let far = 0, m = -1;
      for (let k = i + 1; k < j; k++) { const o = ring[k % n], d = Math.abs(cross(p, q, o)) / l; if (d > far) { far = d; m = k; } }
      if (far > LEAN) { thin(i, m); thin(m, j); } else keep.push(i % n);
    };
    thin(a, b); thin(b, a + n);
    if (keep.length < 3) return null;
    // the line through each edge: the middle of the raster's steps along it, moved in by INSET
    const lines = keep.map((i, e) => {
      const j = keep[(e + 1) % keep.length], m = (j - i + n) % n || n;
      let sx = 0, sz = 0, xx = 0, xz = 0, zz = 0;
      const P = [];
      for (let k = 0; k < m; k++) { const p = lerp2(ring[(i + k) % n], ring[(i + k + 1) % n], 0.5); P.push(p); sx += p[0]; sz += p[1]; }
      const c = [sx / m, sz / m], q = [ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]], l = Math.hypot(q[0], q[1]) || 1;
      let d = [q[0] / l, q[1] / l];
      if (m >= 6) {
        for (const p of P) { const x = p[0] - c[0], z = p[1] - c[1]; xx += x * x; xz += x * z; zz += z * z; }
        const t = Math.atan2(2 * xz, xx - zz) / 2, f = [Math.cos(t), Math.sin(t)], s = f[0] * d[0] + f[1] * d[1];
        if (Math.abs(s) > 0.9) d = s < 0 ? [-f[0], -f[1]] : f;
      }
      return { p: [c[0] - d[1] * INSET, c[1] + d[0] * INSET], d };
    });
    const out = [];
    for (let e = 0; e < keep.length; e++) {
      const A = lines[(e + keep.length - 1) % keep.length], B = lines[e], o = ring[keep[e]], q = meet(A.p, A.d, B.p, B.d);
      if (q && dist(q, o) < 3) out.push(q);
      else { const s = (o[0] - B.p[0]) * B.d[0] + (o[1] - B.p[1]) * B.d[1]; out.push([B.p[0] + B.d[0] * s, B.p[1] + B.d[1] * s]); }
    }
    return area(out) > 0 ? out : null;
  }

  // ------------------------------------------------------------------ what a ring is good for
  /** The four-sided plot inside a ring { p: corners, cut: 1 for an edge that is a wall between two plots }, or null: { p, cut, area }. */
  function quadOf(R) {
    let p = R.p.slice(), cut = R.cut.slice();
    // a corner on a straight edge says nothing
    while (p.length > 4) {
      let k = -1, least = Infinity;
      for (let i = 0; i < p.length; i++) {
        const c = cross(p[(i + p.length - 1) % p.length], p[i], p[(i + 1) % p.length]) / 2;
        if (c < -0.8) return null; // hollow there
        if (c < least) { least = c; k = i; }
      }
      const before = (k + p.length - 1) % p.length;
      cut[before] = cut[before] && cut[k] && least < 0.5 ? 1 : 0;
      p.splice(k, 1); cut.splice(k, 1);
    }
    if (p.length === 3) { // its sharpest corner is cut off
      let k = 0, sharp = Infinity;
      for (let i = 0; i < 3; i++) { const l = dist(p[(i + 1) % 3], p[(i + 2) % 3]) / Math.max(dist(p[i], p[(i + 1) % 3]), dist(p[i], p[(i + 2) % 3])); if (l < sharp) { sharp = l; k = i; } }
      const a = p[(k + 2) % 3], o = p[k], b = p[(k + 1) % 3], t = TIP / Math.max(TIP, dist(a, b));
      if (t > 0.6) return null;
      p = [lerp2(o, b, t), b, a, lerp2(o, a, t)];
      cut = [cut[k], cut[(k + 1) % 3], cut[(k + 2) % 3], 0];
    }
    for (let i = 0; i < 4; i++) if (cross(p[i], p[(i + 1) % 4], p[(i + 2) % 4]) <= 0.5) return null;
    return { p, cut, area: area(p) };
  }
  const off = (p, a, b) => Math.abs(cross(a, b, p)) / (dist(a, b) || 1);
  /** How wide and how deep a quad is, at its narrowest. */
  function spans([a, b, c, d]) {
    const mid = (p, q) => lerp2(p, q, 0.5);
    return [Math.min(off(mid(b, c), d, a), off(mid(d, a), b, c)), Math.min(off(mid(a, b), c, d), off(mid(c, d), a, b))];
  }
  /** What is wrong with a ring as a plot, from 0: ground lost, too narrow, too long, sharp corners. */
  function faults(R, whole) {
    const q = quadOf(R), a = area(R.p);
    if (a < SMALL) return 9;
    if (!q) { // still to be cut: what its hollows and its many corners will cost
      let hollow = 0;
      for (let i = 0, n = R.p.length; i < n; i++) if (cross(R.p[(i + n - 1) % n], R.p[i], R.p[(i + 1) % n]) < -1.6) hollow++;
      return 0.12 + 0.12 * hollow;
    }
    const [w, d] = spans(q.p), least = Math.min(w, d), most = Math.max(w, d);
    let f = ((a - q.area) / whole) * 2;
    if (least < LEAST) f += 3;
    else if (least < SLIM) f += (SLIM - least) * 0.12;
    if (most > least * 2.2) f += (most / least - 2.2) * 0.1;
    for (let i = 0; i < 4; i++) {
      const o = q.p[i], b = q.p[(i + 1) % 4], c = q.p[(i + 3) % 4], s = cross(o, b, c) / ((dist(o, b) * dist(o, c)) || 1);
      if (s < 0.75) f += (0.75 - s) * 0.5;
    }
    return f;
  }

  /** The two halves of ring R, cut from the point `at` on edge e (0 to 1 along it) in direction d; null if that crosses nothing. */
  function halves(R, e, t, d) {
    const n = R.p.length, o = lerp2(R.p[e], R.p[(e + 1) % n], t);
    let best = Infinity, hit = -1, u = 0;
    for (let k = 0; k < n; k++) {
      if (k === e || (t === 0 && k === (e + n - 1) % n)) continue;
      const a = R.p[k], b = R.p[(k + 1) % n], q = [b[0] - a[0], b[1] - a[1]], den = d[0] * q[1] - d[1] * q[0];
      if (Math.abs(den) < 1e-9) continue;
      const s = ((a[0] - o[0]) * q[1] - (a[1] - o[1]) * q[0]) / den, v = ((a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0]) / den;
      if (s > 0.5 && v >= 0 && v <= 1 && s < best) { best = s; hit = k; u = v; }
    }
    if (hit < 0) return null;
    // a cut that ends beside a corner ends in it
    const L = dist(R.p[hit], R.p[(hit + 1) % n]);
    if (u * L < 1.5) u = 0; else if ((1 - u) * L < 1.5) { hit = (hit + 1) % n; u = 0; }
    if (hit === e || (t === 0 && (hit === (e + n - 1) % n || hit === (e + 1) % n && u === 0)) || (t > 0 && u === 0 && hit === (e + 1) % n)) return null;
    const q = lerp2(R.p[hit], R.p[(hit + 1) % n], u);
    const walk = (p0, from, p1, to, frac) => { // from p0 on edge `from` round to p1 on edge `to`, and back by the cut
      const p = [p0], cut = [R.cut[from]];
      for (let k = (from + 1) % n; ; k = (k + 1) % n) {
        if (k === to && frac === 0) break;
        p.push(R.p[k]); cut.push(R.cut[k]);
        if (k === to) break;
      }
      p.push(p1); cut.push(1);
      return { p, cut };
    };
    const A = walk(o, e, q, hit, u), B = walk(q, hit, o, e, t);
    return A.p.length < 3 || B.p.length < 3 || area(A.p) < SMALL || area(B.p) < SMALL ? null : [A, B];
  }

  /**
   * Cuts a ring into plots. `o`: { r: random numbers, size: () => the ground of the next plot in m2, door(a, b): metres of street or lane
   * along an edge, rise(a, b): how far the ground rises along it, climb: how far it may along one front }. Returns [{ p, cut }], four corners each.
   */
  function cut(ring, o) {
    const out = [], doors = (R) => { let s = 0; for (let k = 0; k < R.p.length; k++) if (!R.cut[k]) s += o.door(R.p[k], R.p[(k + 1) % R.p.length]); return s; };
    const climbs = (R) => { let m = 0; for (let k = 0; k < R.p.length; k++) if (!R.cut[k]) m = Math.max(m, o.rise(R.p[k], R.p[(k + 1) % R.p.length])); return m; };
    const todo = [{ R: { p: ring, cut: ring.map(() => 0) }, want: o.size() }];
    while (todo.length) {
      const { R, want } = todo.pop(), n = R.p.length, a = area(R.p), q = quadOf(R), lost = q ? 1 - q.area / a : 1, climb = climbs(R);
      const done = q && a <= want * 1.35, steep = climb > o.climb;
      if (done && lost <= WASTE && !steep) { out.push(q); continue; }
      let best = null, score = Infinity;
      const aim = Math.min(0.5, Math.max(0.2, want / a)); // how much of it the smaller half should be
      const attempt = (e, t, d) => {
        const H = halves(R, e, t, d);
        if (!H) return;
        const share = area(H[0].p) / a, small = Math.min(share, 1 - share);
        let s = Math.max(0, aim * 0.75 - small) * 1.2 + o.r() * 0.05;
        for (const h of H) s += faults(h, a);
        if (s >= score) return;
        for (const h of H) { const m = doors(h); if (m < DOOR) return; if (m < SLIM) s += 0.1; if (steep) s += Math.max(0, climbs(h) - o.climb) * 0.2; }
        if (s < score) { score = s; best = H; }
      };
      for (let e = 0; e < n; e++) {
        const p = R.p[e], b = R.p[(e + 1) % n], z = R.p[(e + n - 1) % n], l = dist(p, b), d = [-(b[1] - p[1]) / l, (b[0] - p[0]) / l], m = dist(z, p), f = [-(p[1] - z[1]) / m, (p[0] - z[0]) / m];
        const k = Math.min(6, Math.floor(l / 9));
        for (let i = 1; i <= k; i++) attempt(e, (i + (o.r() - 0.5) * 0.5) / (k + 1), d);
        // from the corner: square to either edge, straight on along either, and halfway
        attempt(e, 0, d); attempt(e, 0, f);
        if (cross(z, p, b) < 0) { attempt(e, 0, [(p[0] - z[0]) / m, (p[1] - z[1]) / m]); attempt(e, 0, [(p[0] - b[0]) / l, (p[1] - b[1]) / l]); }
        else { const h = [d[0] + f[0], d[1] + f[1]], w = Math.hypot(h[0], h[1]) || 1; attempt(e, 0, [h[0] / w, h[1] / w]); }
      }
      // a plot that could stand as it is is cut only when that is better than leaving it
      if (!best || (done && score > (steep ? 1.2 : lost * 2 + 0.1)) || score > 5) { if (q) out.push(q); continue; }
      for (const h of best) todo.push({ R: h, want: o.size() });
    }
    return out;
  }

  /** A quad with edge k moved in by d; null when nothing is left. */
  function moveIn(p, k, d) {
    const a = p[k], b = p[(k + 1) % 4], z = p[(k + 3) % 4], c = p[(k + 2) % 4], l = dist(a, b) || 1, n = [-(b[1] - a[1]) / l * d, (b[0] - a[0]) / l * d], o = [a[0] + n[0], a[1] + n[1]], e = [b[0] - a[0], b[1] - a[1]];
    const A = meet(o, e, z, [a[0] - z[0], a[1] - z[1]]), B = meet(o, e, c, [b[0] - c[0], b[1] - c[1]]);
    if (!A || !B) return null;
    const out = p.slice();
    out[k] = A; out[(k + 1) % 4] = B;
    for (let i = 0; i < 4; i++) if (cross(out[i], out[(i + 1) % 4], out[(i + 2) % 4]) <= 0.5) return null;
    return out;
  }

  Rome.parcels = { trace, straighten, cut, moveIn, spans, area, LEAST };
})(window.Rome);
