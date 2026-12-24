/**
 * Guides: what a straight line drawn on the ground keeps to while snapping is on (the Ground tab, ecs/systems/paintedit.js).
 * Pure 2D: an edge is [a, b], two points in plan metres, or [a, b, true] for a piece of a longer line, whose ends are no corners.
 *
 * `edges(plan)` has the sides of the streets and the outlines of squares and buildings. `place(g, o)` moves the point `g`
 * under the pointer to where the line should begin or go on:
 *   - with `from`, first to a direction: along or square to an edge close by or the line before, else a step of 15 degrees;
 *     the length then ends on an edge it meets, level with the first point (`first`), or at a whole metre;
 *   - otherwise onto the nearest edge, or beside it by `half`, so that a strip that wide lies flush with it;
 *   - otherwise to whole metres, or halves if `odd`, so that a strip covers whole squares of the painted ground.
 */
(function (Rome) {
  'use strict';

  const NEAR = 15; // m from either end of a line within which an edge gives it a direction
  const STEP = Math.PI / 12;
  const SQUARE = (4 * Math.PI) / 180, STEPPED = (2.5 * Math.PI) / 180; // how far off a direction still takes the line

  function edges(plan) {
    const out = [];
    const path = (pts, piece) => { for (let i = 0; i < pts.length - 1; i++) out.push([pts[i], pts[i + 1], !!piece]); };
    for (const s of plan.records('streets')) {
      if (!Array.isArray(s.points) || s.points.length < 2) continue;
      const line = Rome.roadnet.curve(s.points, 6), half = (s.width || 4) / 2;
      for (const by of [-half, half]) path(line.map((p, i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by];
      }), true);
    }
    for (const f of plan.records('footprints')) if (Array.isArray(f.polygon) && f.polygon.length > 2) path(f.polygon.concat([f.polygon[0]]));
    return out;
  }

  /** The nearest point to `g` on `edge` moved `by` metres to its left: { p, d }. The ends of the edge hold it. */
  function onto(g, edge, by) {
    const [a, b] = edge, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 1e-6) return { p: a, d: Infinity };
    const ox = (-dz / l) * by, oz = (dx / l) * by;
    const t = Math.max(0, Math.min(l, ((g[0] - a[0] - ox) * dx + (g[1] - a[1] - oz) * dz) / l));
    const p = [a[0] + ox + (dx / l) * t, a[1] + oz + (dz / l) * t];
    return { p, d: Math.hypot(g[0] - p[0], g[1] - p[1]), t, l };
  }

  /** The direction the line from `from` to `g` takes, as a unit vector, or null if it is near none. */
  function direction(from, g, o) {
    const angle = Math.atan2(g[1] - from[1], g[0] - from[0]), far = Math.hypot(g[0] - from[0], g[1] - from[1]);
    let best = null, score = 1;
    const offer = (base, step, within) => {
      const at = base + Math.round((angle - base) / step) * step, off = Math.abs(angle - at);
      if (off / within < score && Math.sin(off) * far < o.reach * 4) { score = off / within; best = at; }
    };
    if (o.before !== undefined) offer(o.before, Math.PI / 2, SQUARE);
    for (const e of o.edges) {
      if (Math.min(onto(from, e, 0).d, onto(g, e, 0).d) < NEAR) offer(Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]), Math.PI / 2, SQUARE);
    }
    if (!best && best !== 0) {
      offer(0, STEP, STEPPED);
      if (o.before !== undefined) offer(o.before, STEP, STEPPED);
    }
    return best === null ? null : [Math.cos(best), Math.sin(best)];
  }

  /**
   * @param o { edges, reach (m the point may be moved), half, odd, from, before (direction of the line before, radians), first }
   * @returns [x, z]
   */
  function place(g, o) {
    const u = o.from && Math.hypot(g[0] - o.from[0], g[1] - o.from[1]) > 0.5 ? direction(o.from, g, o) : null;
    if (u) {
      const f = o.from, l = (g[0] - f[0]) * u[0] + (g[1] - f[1]) * u[1];
      let end = Math.max(1, Math.round(l)), off = o.reach;
      const offer = (s) => { if (s > 0.5 && Math.abs(s - l) < off) { off = Math.abs(s - l); end = s; } };
      if (o.first) offer((o.first[0] - f[0]) * u[0] + (o.first[1] - f[1]) * u[1]);
      for (const [a, b] of o.edges) {
        const dx = b[0] - a[0], dz = b[1] - a[1], k = u[0] * dz - u[1] * dx;
        if (Math.abs(k) < 0.2 * Math.hypot(dx, dz)) continue; // it runs along the line
        const t = ((a[0] - f[0]) * u[1] - (a[1] - f[1]) * u[0]) / -k;
        if (t >= 0 && t <= 1) offer(((a[0] - f[0]) * dz - (a[1] - f[1]) * dx) / k);
      }
      return [f[0] + u[0] * end, f[1] + u[1] * end];
    }
    let best = null, d = o.reach;
    for (const e of o.edges) {
      for (const by of o.half ? [-o.half, o.half] : [0]) {
        const at = onto(g, e, by);
        if (at.d >= d) continue;
        d = at.d;
        best = at.p;
        if (!e[2] && (at.t < o.reach || at.l - at.t < o.reach)) { // near a corner: the corner itself
          const end = onto(e[at.t < at.l / 2 ? 0 : 1], e, by).p;
          if (Math.hypot(end[0] - g[0], end[1] - g[1]) < o.reach) best = end;
        }
      }
    }
    return best || (o.odd ? g.map((v) => Math.floor(v) + 0.5) : g.map(Math.round));
  }

  /** Those of `list` within `far` metres of one of `points`. */
  function near(list, points, far) {
    return list.filter((e) => points.some((p) => onto(p, e, 0).d < far));
  }

  Rome.guides = { edges, near, place };
})(window.Rome);
