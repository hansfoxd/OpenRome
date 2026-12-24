/**
 * Outlines that lie edge to edge (the neighbourhoods): changing one without tearing it from its neighbours. Pure 2D; the
 * rings that are given are never changed, new ones are returned.
 *
 * Two outlines need not have the same corners along the edge they share: a corner of one may lie in the middle of an edge
 * of the other. So before a corner moves, everything whose outline passes there gets a corner there, and the edges on both
 * sides of it end at the same places in all of them (`meet`). Then they can only move together.
 */
(function (Rome) {
  'use strict';

  const TOL = 0.05; // m: points this near are one, and a point this near an edge lies on it
  const LEAST = 300; // m2: no part of an outline that is cut is smaller
  const HOLE = 20; // m2: ground this small that is closed in when two are joined goes with them

  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const same = (p, q) => dist(p, q) < TOL;
  const area = (ring) => Math.abs(Rome.geom.signedArea(ring));
  const round = (p) => p.map((v) => Math.round(v * 100) / 100);
  const place = (ring, p) => ring.findIndex((q) => same(q, p));

  /** Where along edge a-b point `p` lies, 0 to 1, or -1: not on it, or at one of its ends. */
  function on(p, a, b) {
    if (same(p, a) || same(p, b)) return -1;
    const s = Rome.geom.distToSegment(p[0], p[1], a, b);
    return s.d < TOL ? s.t : -1;
  }

  /** Gives `ring` a corner at `p` if its outline passes there. Returns its index, or -1. */
  function corner(ring, p) {
    const i = place(ring, p);
    if (i >= 0) return i;
    for (let k = 0; k < ring.length; k++) if (on(p, ring[k], ring[(k + 1) % ring.length]) >= 0) { ring.splice(k + 1, 0, p.slice()); return k + 1; }
    return -1;
  }

  /** `ring` without corners that are there twice and without spikes (out and back along the same line). */
  function tidy(ring) {
    const out = ring.map((p) => p.slice());
    for (let i = 0; i < out.length && out.length > 2;) {
      const n = out.length, p = out[(i + n - 1) % n], q = out[(i + 1) % n];
      if (same(out[i], q) || same(p, q)) { out.splice(i, 1); i = Math.max(0, i - 2); } else i++;
    }
    return out;
  }

  /**
   * Of `rings`, those that pass through `p`, as copies with a corner there and the edges beside it cut where a corner of
   * another touches them: [{ k, ring, i }], `k` the place in `rings` and `i` that of the corner.
   */
  function meet(rings, p) {
    const held = [];
    rings.forEach((r, k) => {
      const ring = r.map((q) => q.slice()), i = corner(ring, p);
      if (i >= 0) held.push({ k, ring, i });
    });
    for (const h of held) {
      for (const by of [1, -1]) {
        const n = h.ring.length, q = h.ring[(h.i + by + n) % n];
        let best = 2, at = null;
        for (const r of rings) for (const c of r) { const t = on(c, p, q); if (t >= 0 && t < best) { best = t; at = c; } }
        if (!at) continue;
        h.ring.splice(by > 0 ? h.i + 1 : h.i, 0, at.slice());
        if (by < 0) h.i++;
      }
    }
    return held;
  }

  /** Takes corner `i` of rings[own] out, of all that share it: it is drawn into the nearer one beside it. As `meet`, or null if one would have nothing left. */
  function drop(rings, own, i) {
    const p = rings[own][i], held = meet(rings, p), mine = held.find((h) => h.k === own);
    const n = mine.ring.length, a = mine.ring[(mine.i + n - 1) % n], b = mine.ring[(mine.i + 1) % n], to = dist(p, a) < dist(p, b) ? a : b;
    for (const h of held) {
      h.ring[h.i] = to.slice();
      h.ring = tidy(h.ring);
      if (h.ring.length < 3 || area(h.ring) < 1) return null;
    }
    return held;
  }

  /** The place on the outline of `ring` nearest `p`: { p, d }. */
  function nearest(ring, p) {
    let best = { p: null, d: Infinity };
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length], s = Rome.geom.distToSegment(p[0], p[1], a, b);
      if (s.d < best.d) best = { d: s.d, p: round([a[0] + (b[0] - a[0]) * s.t, a[1] + (b[1] - a[1]) * s.t]) };
    });
    return best;
  }

  /** Where a-b and c-d cross, away from the ends of a-b: 0 to 1 along a-b, or -1. */
  function crossing(a, b, c, d) {
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-9) return -1;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : -1;
  }

  /** Cuts `ring` along `path`, which begins and ends on its outline: [the larger part, the other], or null if it leaves the ring on its way. */
  function cut(ring, path) {
    const whole = ring.map((p) => p.slice()), ends = [path[0], path[path.length - 1]];
    if (same(...ends) || ends.some((p) => corner(whole, p) < 0)) return null;
    for (let k = 0; k < path.length - 1; k++) {
      const a = path[k], b = path[k + 1];
      if (!Rome.geom.pointInRing((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, whole)) return null;
      for (let i = 0; i < whole.length; i++) {
        const t = crossing(a, b, whole[i], whole[(i + 1) % whole.length]), l = dist(a, b);
        if (t >= 0 && !(k === 0 && t * l < TOL) && !(k === path.length - 2 && (1 - t) * l < TOL)) return null;
      }
    }
    const i = place(whole, ends[0]), j = place(whole, ends[1]), n = whole.length, inner = path.slice(1, -1), walk = (from, to) => { const out = []; for (let k = from; ; k = (k + 1) % n) { out.push(whole[k].slice()); if (k === to) return out; } };
    const parts = [walk(i, j).concat(inner.slice().reverse().map((p) => p.slice())), walk(j, i).concat(inner.map((p) => p.slice()))].map(tidy);
    if (parts.some((r) => r.length < 3 || area(r) < LEAST || Rome.geom.selfIntersects(r))) return null;
    return parts.sort((a, b) => area(b) - area(a));
  }

  /** One outline round `a` and `b`: a ring, or 'apart' if they do not touch along an edge, or 'round' if they would close in other ground. */
  function join(a, b) {
    const turned = (r) => (Rome.geom.signedArea(r) < 0 ? r.slice().reverse() : r), rings = [turned(a), turned(b)], known = [];
    const point = (p) => { let q = known.find((k) => same(k, p)); if (!q) known.push((q = round(p))); return q; };
    rings[0].forEach(point);
    rings[1].forEach(point);
    // The edges of each, cut wherever the other touches or crosses them.
    const edges = rings.map((ring, k) => {
      const other = rings[1 - k], out = [];
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], cuts = [];
        for (const c of other) { const t = on(c, p, q); if (t >= 0) cuts.push([t, point(c)]); }
        other.forEach((c, j) => { const t = crossing(p, q, c, other[(j + 1) % other.length]); if (t >= 0) cuts.push([t, point([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])]); });
        const line = [point(p)].concat(cuts.sort((x, y) => x[0] - y[0]).map((c) => c[1]), [point(q)]);
        for (let m = 0; m + 1 < line.length; m++) if (line[m] !== line[m + 1]) out.push([line[m], line[m + 1]]);
      });
      return out;
    });
    const has = (list, p, q) => list.some((e) => e[0] === p && e[1] === q);
    let met = false;
    const left = [];
    edges.forEach((list, k) => {
      for (const [p, q] of list) {
        if (has(edges[1 - k], q, p)) { met = true; continue; } // the edge they share
        if (has(edges[1 - k], p, q)) { met = true; if (!k) left.push([p, q]); continue; }
        if (Rome.geom.pointInRing((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, rings[1 - k])) { met = true; continue; }
        left.push([p, q]);
      }
    });
    if (!met) return 'apart';
    const out = [];
    while (left.length) {
      const [from, to] = left.shift(), ring = [from];
      for (let at = to, was = from; at !== from;) {
        ring.push(at);
        // Where several go on from here: the one that keeps furthest out.
        let best = -1, turn = Infinity;
        left.forEach((e, i) => {
          if (e[0] !== at) return;
          const u = Math.atan2(at[1] - was[1], at[0] - was[0]), v = Math.atan2(e[1][1] - at[1], e[1][0] - at[0]), d = Math.atan2(Math.sin(v - u), Math.cos(v - u));
          if (d < turn) { turn = d; best = i; }
        });
        if (best < 0) return 'round';
        was = at;
        at = left.splice(best, 1)[0][1];
      }
      out.push(ring);
    }
    out.sort((r, s) => area(s) - area(r));
    if (out.slice(1).some((r) => area(r) > HOLE)) return 'round';
    // Corners that no longer turn go.
    const ring = tidy(out[0]).filter((p, i, all) => { const n = all.length; return Rome.geom.distToSegment(p[0], p[1], all[(i + n - 1) % n], all[(i + 1) % n]).d > 0.02; });
    return ring.length > 2 ? ring : 'round';
  }

  /** A place well inside `ring`, for its name. */
  function middle(ring) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0;
    let best = Rome.geom.centroid(ring), far = -1;
    for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
      const p = [x0 + (w * i) / 16, z0 + (h * j) / 16];
      if (!Rome.geom.pointInRing(p[0], p[1], ring)) continue;
      const d = nearest(ring, p).d;
      if (d > far) { far = d; best = p; }
    }
    return best;
  }

  Rome.outlines = { TOL, same, corner, tidy, meet, drop, nearest, cut, join, middle, area };
})(window.Rome);
