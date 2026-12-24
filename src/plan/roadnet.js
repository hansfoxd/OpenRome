/**
 * Road network: turns the street records into edges and junctions. Pure 2D
 * (metres, [x, z]); it knows nothing of the ground or of three.js. Heights and
 * meshes come later (world/roads.js).
 *
 * Each street's points are smoothed into a curve (centripetal Catmull-Rom,
 * the same as `curve` in tools/ground.js, which levels the
 * ground under it). Streets are then joined:
 *   - a street end within SNAP of another street ends on it (a T junction);
 *   - two street ends within CLUSTER of each other meet (a bend or a fork);
 *   - two streets that cross get a junction where they cross.
 * Each street is cut at its junctions into edges. At every junction the edges
 * stop short of the junction point by a "mouth" distance, set so that the kerbs
 * of neighbouring edges meet with a small radius; the junction itself is one
 * polygon (`ring`) that fills the space between the mouths. Each edge is
 * sampled every STEP metres between its mouths, level across its width, and
 * cut into pieces of PIECE samples that the chunks draw.
 *
 * A route through a square (`unseen` in plan/roadkinds.js, K01h) is an edge like any other for whoever walks the
 * network, but junctions are shaped as if it were not there. A street that only meets routes runs up to the
 * junction point and ends there on a sill (`sillStart`, `sillEnd`), level with the square and without its footways.
 *
 * A rural road that is worn into the ground (`worn`, K01j) changes nothing of the paved roads it meets either, if there are
 * two or more: they keep their course and their kerbs, and it begins at their outer edge. A road that only rural roads
 * meet is not even interrupted there (`through`): its two edges touch, and no junction is drawn.
 * `streets` of a junction counts the ends of streets there without the rural roads: what belongs to a crossing in the city
 * (a shrine of the Lares, a fountain) goes by that, not by `ends`.
 */
(function (Rome) {
  'use strict';

  const STEP = 2; // metres between samples along an edge
  const SNAP = 5; // a street end this near another street joins it
  const CLUSTER = 6; // junction points this near each other are one junction
  const CORNER = 1; // kerb return radius, m
  const MIN_MOUTH = 1;
  const MAX_MOUTH = 14;
  const TURNING = 5; // m from where rural roads meet: there the ruts of each begin to turn into the others
  const PIECE = 16; // samples per piece, so a piece is about 32 m
  const GRID = 20;
  const SILL_REACH = 4; // m: a street that ends on a sill this near a square takes the level of its paving
  const NO_CORNER = 2.6; // radians: a gap wider than about 150 degrees has no corner
  const STRAIGHT = 3.67; // radians: a gap wider than about 210 degrees bulges outward

  /**
   * Width of the raised footway on each side, m (the kerb is its inner 0.2 m).
   * By road kind: a vicus 0.9 to 2 m; a via publica a fixed
   * 1.2 to 1.5 m margin; a monumental via 0.2 of its width, up to 2.5 m (the
   * colonnade zone); a clivus as a vicus; angiportus, glareata and terrena none.
   */
  function footwayOf(width, kind) {
    return Rome.roadkinds.of(kind).footway(width); // table: plan/roadkinds.js
  }
  /** At a gate the way narrows to this half width, the opening of the gate parts (the gate throat). */
  const THROAT = 2.4, THROAT_LEN = 24, THROAT_FLAT = 6;
  const GATE_REACH = 4; // m from a gate's position within which a road belongs to it
  const GATE_ARM = 12; // m along a road over which its direction at a gate is taken

  /** Centripetal Catmull-Rom through `points`, a point about every `step` metres. */
  function curve(points, step) {
    const pts = [points[0]];
    for (const p of points.slice(1)) {
      const q = pts[pts.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) pts.push(p);
    }
    if (pts.length < 2) return pts.map((p) => p.slice());
    const n = pts.length;
    const ext = [[2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]]].concat(pts,
      [[2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]]]);
    const out = [];
    for (let i = 1; i < ext.length - 2; i++) {
      const p0 = ext[i - 1], p1 = ext[i], p2 = ext[i + 1], p3 = ext[i + 2];
      const d = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1]));
      const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
      const count = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let k = 0; k < count; k++) {
        const t = t1 + ((t2 - t1) * k) / count;
        const r = [0, 0];
        for (let c = 0; c < 2; c++) {
          const a1 = ((t1 - t) / (t1 - t0)) * p0[c] + ((t - t0) / (t1 - t0)) * p1[c];
          const a2 = ((t2 - t) / (t2 - t1)) * p1[c] + ((t - t1) / (t2 - t1)) * p2[c];
          const a3 = ((t3 - t) / (t3 - t2)) * p2[c] + ((t - t2) / (t3 - t2)) * p3[c];
          const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
          const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
          r[c] = ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
        }
        out.push(r);
      }
    }
    out.push(pts[n - 1].slice());
    return out;
  }

  /** The box round points: [x0, z0, x1, z1]. */
  function boxOf(pts) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  }

  /** Whether (x, z) lies in zone `q` ({ ring, reach }): inside its ring or within `reach` of it. */
  function inZone(q, x, z) {
    const b = q.box || (q.box = boxOf(q.ring)), r = (q.reach > 0 ? q.reach : 0) + 1e-6;
    if (x < b[0] - r || x > b[2] + r || z < b[1] - r || z > b[3] + r) return false;
    return Rome.geom.pointInRing(x, z, q.ring) || (q.reach > 0 && ringDistance(x, z, q.ring) <= q.reach);
  }

  /** A polyline with its running length. */
  function makeLine(pts) {
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, acc, len: acc[acc.length - 1] };
  }

  /** Position at distance s along a line, and the unit direction of travel there. */
  function pointAt(line, s) {
    const { pts, acc } = line;
    s = Math.min(Math.max(s, 0), line.len);
    let lo = 0, hi = acc.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (acc[mid] <= s) lo = mid; else hi = mid;
    }
    const seg = acc[hi] - acc[lo];
    const u = seg === 0 ? 0 : (s - acc[lo]) / seg;
    return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * u, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * u];
  }

  function directionAt(line, s) {
    const a = pointAt(line, s - 2), b = pointAt(line, s + 2);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  }

  /** Closest point of a polyline to (x, z): { d, s } with s the distance along it. */
  function closest(line, x, z) {
    let best = { d: Infinity, s: 0 };
    const { pts, acc } = line;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      const u = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const d = Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz);
      if (d < best.d) best = { d, s: acc[i] + u * Math.sqrt(l2) };
    }
    return best;
  }

  function smoothstep(t) {
    t = Math.min(Math.max(t, 0), 1);
    return t * t * (3 - 2 * t);
  }

  /** Distance from (x, z) to the outline of a ring. */
  function ringDistance(x, z, r) {
    let best = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return best;
  }

  function segCross(a, b, c, d) {
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
    const den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
    const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
  }

  /**
   * @param streets street records (points, width, kind, ...)
   * @param gates gate records; a street end at a gate narrows into a throat
   * @param passages { position, half } where a street runs through a model (an arch): the way
   *   narrows to `half` over the last stretch and loses its footways
   * @param squares { ring, reach, paved (the square's level, if any) } of the paved squares: a street inside one, or within `reach` m of its outline,
   *   is laid flush with the square, with no kerb or footway (sample.flush), as the Via Sacra was set into the
   *   Forum's pavement, and the paving ran on up the alleys
   * @param memo while a road is dragged: an object the caller keeps from one call to the next, {} at first. What the streets
   *   that did not change gave the last time is used again: a quarter of the work. The network is the same, but junctions may
   *   come in another order than at load, so the last call, when the road is let go, goes without it.
   * @returns { edges, nodes, lines }
   */
  function build(streets, gates, passages, squares, memo) {
    const isPoint = Rome.schema.isPoint;
    const round = memo && JSON.stringify([gates, passages, squares]), known = memo && memo.round === round ? memo.lines : null;
    const lines = [], fresh = []; // `fresh`: those that are new or have another course than the last time
    for (const rec of streets) {
      if (!Array.isArray(rec.points) || rec.points.length < 2 || !rec.points.every(isPoint)) continue;
      const course = memo && rec.points.join(' '), last = known && known.get(rec);
      let line = last && last.course === course ? last : null;
      if (!line) {
        const pts = curve(rec.points, 1);
        if (pts.length < 2) continue;
        line = Object.assign(makeLine(pts), { record: rec, box: boxOf(pts), course });
        fresh.push(line);
      }
      line.index = lines.length;
      lines.push(line);
    }
    const present = new Set(lines);

    // Candidate junction points: { line, s, x, z }.
    const cands = [];
    const add = (line, s, x, z) => cands.push({ line, s, x, z });
    for (const l of lines) {
      add(l, 0, l.pts[0][0], l.pts[0][1]);
      add(l, l.len, l.pts[l.pts.length - 1][0], l.pts[l.pts.length - 1][1]);
    }
    for (const l of lines) {
      const last = l.snaps && l.snaps.every((b) => !b || present.has(b.line)) ? l.snaps : null; // only a fresh line can be nearer
      l.snaps = [0, l.len].map((end, k) => {
        const [x, z] = pointAt(l, end);
        let best = last && last[k];
        for (const o of last ? fresh : lines) {
          if (o === l || x < o.box[0] - SNAP || x > o.box[2] + SNAP || z < o.box[1] - SNAP || z > o.box[3] + SNAP) continue;
          const c = closest(o, x, z);
          if (c.d <= SNAP && (!best || c.d < best.d)) best = { d: c.d, s: c.s, line: o };
        }
        return best;
      });
      for (const best of l.snaps) {
        if (!best) continue;
        const p = pointAt(best.line, best.s);
        add(best.line, best.s, p[0], p[1]);
      }
    }
    // Crossings: { la, sa, lb, sb, x, z }, line la at sa metres along it with lb at sb.
    const crossings = known ? memo.crossings.filter((c) => present.has(c.la) && present.has(c.lb)) : [];
    /** Whether two segments' boxes touch; nearly all pairs that are asked about lie apart. */
    const touch = (a, b, c, d) => !(Math.max(a[0], b[0]) < Math.min(c[0], d[0]) - 1e-6 || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) - 1e-6
      || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) - 1e-6 || Math.max(c[1], d[1]) < Math.min(a[1], b[1]) - 1e-6);
    const cross = (la, ia, lb, ib) => {
      const a = la.pts[ia], b = la.pts[ia + 1], hit = segCross(a, b, lb.pts[ib], lb.pts[ib + 1]);
      if (!hit) return;
      crossings.push({
        la, sa: la.acc[ia] + hit.t * (la.acc[ia + 1] - la.acc[ia]), lb, sb: lb.acc[ib] + hit.u * (lb.acc[ib + 1] - lb.acc[ib]),
        x: a[0] + (b[0] - a[0]) * hit.t, z: a[1] + (b[1] - a[1]) * hit.t,
      });
    };
    if (known) for (const la of fresh) {
      const within = (l, box) => { const out = []; for (let i = 0; i < l.pts.length - 1; i++) if (touch(l.pts[i], l.pts[i + 1], box, [box[2], box[3]])) out.push(i); return out; };
      for (const lb of lines) {
        if (lb === la || !touch(la.box, [la.box[2], la.box[3]], lb.box, [lb.box[2], lb.box[3]]) || (lb.index < la.index && fresh.includes(lb))) continue;
        const near = within(lb, la.box);
        if (near.length) for (const ia of within(la, lb.box)) for (const ib of near) if (touch(la.pts[ia], la.pts[ia + 1], lb.pts[ib], lb.pts[ib + 1])) cross(la, ia, lb, ib);
      }
    }
    // The first time they are found through a grid of segments.
    const grid = new Map();
    for (const l of known ? [] : lines) {
      for (let i = 0; i < l.pts.length - 1; i++) {
        const a = l.pts[i], b = l.pts[i + 1];
        for (let gx = Math.floor(Math.min(a[0], b[0]) / GRID); gx <= Math.floor(Math.max(a[0], b[0]) / GRID); gx++) {
          for (let gz = Math.floor(Math.min(a[1], b[1]) / GRID); gz <= Math.floor(Math.max(a[1], b[1]) / GRID); gz++) {
            const key = gx + ',' + gz;
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push([l, i]);
          }
        }
      }
    }
    const seen = new Set();
    for (const list of grid.values()) {
      for (let p = 0; p < list.length; p++) {
        for (let q = p + 1; q < list.length; q++) {
          const [la, ia] = list[p], [lb, ib] = list[q];
          if (la === lb || !touch(la.pts[ia], la.pts[ia + 1], lb.pts[ib], lb.pts[ib + 1])) continue;
          const key = la.index + ':' + ia + ':' + lb.index + ':' + ib;
          if (seen.has(key)) continue;
          seen.add(key);
          cross(la, ia, lb, ib);
        }
      }
    }
    for (const c of crossings) { add(c.la, c.sa, c.x, c.z); add(c.lb, c.sb, c.x, c.z); }
    if (memo) Object.assign(memo, { round, crossings, lines: new Map(lines.map((l) => [l.record, l])) });

    // Cluster the candidates into junctions.
    const parent = cands.map((_, i) => i);
    const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const cellOf = new Map();
    cands.forEach((c, i) => {
      const gx = Math.floor(c.x / CLUSTER), gz = Math.floor(c.z / CLUSTER);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (const j of cellOf.get((gx + dx) + ',' + (gz + dz)) || []) {
            if (Math.hypot(c.x - cands[j].x, c.z - cands[j].z) <= CLUSTER) parent[find(i)] = find(j);
          }
        }
      }
      const key = gx + ',' + gz;
      if (!cellOf.has(key)) cellOf.set(key, []);
      cellOf.get(key).push(i);
    });
    const nodes = [];
    const nodeOf = new Map();
    cands.forEach((c, i) => {
      const r = find(i);
      if (!nodeOf.has(r)) {
        const node = { x: 0, z: 0, count: 0, ends: [], ring: null, runs: null };
        nodeOf.set(r, node);
        nodes.push(node);
      }
      c.node = nodeOf.get(r);
    });
    for (const n of nodes) n.cands = [];
    for (const c of cands) c.node.cands.push(c);
    for (const n of nodes) { // in the middle of its points, but on the paved roads if there are any
      const paved = n.cands.filter((c) => !Rome.roadkinds.worn(c.line.record));
      for (const c of paved.length ? paved : n.cands) { n.x += c.x; n.z += c.z; n.count++; }
      delete n.cands;
    }
    for (const n of nodes) { n.x /= n.count; n.z /= n.count; }

    // Cut every line at its junctions.
    const edges = [], cutsOf = new Map(lines.map((l) => [l, []]));
    for (const c of cands) cutsOf.get(c.line).push({ s: c.s, node: c.node });
    for (const l of lines) {
      const cuts = cutsOf.get(l), ways = new Map(); // `ways`: the course of each edge, by where it is cut
      cuts.sort((a, b) => a.s - b.s);
      const merged = [];
      for (const c of cuts) {
        const last = merged[merged.length - 1];
        if (last && (last.node === c.node || c.s - last.s < 1)) { last.s = (last.s + c.s) / 2; continue; }
        merged.push(c);
      }
      for (let k = 0; k < merged.length - 1; k++) {
        const a = merged[k], b = merged[k + 1];
        if (b.s - a.s < 0.5) continue;
        const place = memo && [a.s, b.s, a.node.x, a.node.z, b.node.x, b.node.z].join(' ');
        let way = memo && l.ways && l.ways.get(place);
        if (!way) {
          const pts = [pointAt(l, a.s)];
          for (let i = 0; i < l.pts.length; i++) if (l.acc[i] > a.s + 1e-6 && l.acc[i] < b.s - 1e-6) pts.push(l.pts[i]);
          pts.push(pointAt(l, b.s));
          // Bring the ends onto their junction points, easing the shift out over 10 m.
          const e = makeLine(pts);
          const da = [a.node.x - pts[0][0], a.node.z - pts[0][1]], db = [b.node.x - pts[pts.length - 1][0], b.node.z - pts[pts.length - 1][1]];
          way = makeLine(pts.map((p, i) => {
            const wa = Math.max(0, 1 - e.acc[i] / 10), wb = Math.max(0, 1 - (e.len - e.acc[i]) / 10);
            return [p[0] + da[0] * wa + db[0] * wb, p[1] + da[1] * wa + db[1] * wb];
          }));
          way.box = boxOf(way.pts);
        }
        if (memo) ways.set(place, way);
        const edge = Object.assign({ pts: way.pts, acc: way.acc, len: way.len, box: way.box }, {
          record: l.record, street: l, from: a.node, to: b.node, d0: 0, d1: 0,
          width: l.record.width || 4,
        });
        edge.kind = l.record.kind || 'vicus';
        edge.unseen = Rome.roadkinds.of(edge.kind).unseen;
        edge.worn = Rome.roadkinds.worn(l.record);
        edge.foot = footwayOf(edge.width, edge.kind);
        edge.half = edge.width / 2;
        edge.carriage = edge.half - edge.foot;
        if (memo) edge.way = way;
        edges.push(edge);
        a.node.ends.push({ edge, end: 0 });
        b.node.ends.push({ edge, end: 1 });
      }
      if (memo) l.ways = ways;
    }

    /** The ends that shape a junction: those that are drawn, and of these the paved ones alone where two or more meet. */
    const shaping = (node) => {
      const seen = node.ends.filter((e) => !e.edge.unseen), paved = seen.filter((e) => !e.edge.worn);
      return paved.length > 1 ? paved : seen;
    };
    // Mouth distances at every junction.
    for (const node of nodes) {
      const drawn = node.ends.filter((e) => !e.edge.unseen).length, tracks = drawn > 1 && node.ends.every((e) => e.edge.worn || e.edge.unseen);
      node.streets = node.ends.filter((e) => !e.edge.unseen && !Rome.roadkinds.of(e.edge.kind).rural).length;
      for (const e of node.ends) {
        const s = Math.min(8, e.edge.len / 2);
        const p = e.end === 0 ? pointAt(e.edge, s) : pointAt(e.edge, e.edge.len - s);
        const l = Math.hypot(p[0] - node.x, p[1] - node.z) || 1;
        e.a = [(p[0] - node.x) / l, (p[1] - node.z) / l];
        e.n = [-e.a[1], e.a[0]];
        e.hw = e.edge.half;
        e.angle = Math.atan2(e.a[1], e.a[0]);
        e.need = drawn < 2 || e.edge.unseen ? 0 : tracks ? TURNING : MIN_MOUTH;
        if (drawn === 1 && node.ends.length > 1 && !e.edge.unseen) e.edge[e.end === 0 ? 'sillStart' : 'sillEnd'] = true;
      }
      node.ends.sort((p, q) => p.angle - q.angle);
      const ends = shaping(node);
      node.pairs = [];
      node.through = ends.length === 2 && ends.length < drawn && ends[0].edge.street === ends[1].edge.street && ends[0].end !== ends[1].end;
      if (node.through) for (const e of ends) e.need = 0;
      else if (ends.length >= 2) {
        for (let i = 0; i < ends.length; i++) {
          const p = ends[i], q = ends[(i + 1) % ends.length];
          const theta = (q.angle - p.angle + 2 * Math.PI) % (2 * Math.PI);
          node.pairs.push({ p, q, theta });
          if (theta < 0.05 || theta > NO_CORNER) continue;
          // Where the kerb line of p on its left meets the kerb line of q on its right.
          const rx = -p.n[0] * p.hw - q.n[0] * q.hw, rz = -p.n[1] * p.hw - q.n[1] * q.hw;
          const det = -(p.a[0] * q.a[1] - p.a[1] * q.a[0]);
          const t = (-rx * q.a[1] + q.a[0] * rz) / det;
          const u = (p.a[0] * rz - p.a[1] * rx) / det;
          p.need = Math.max(p.need, Math.min(t, MAX_MOUTH) + CORNER);
          q.need = Math.max(q.need, Math.min(u, MAX_MOUTH) + CORNER);
        }
      }
      for (const e of node.ends) {
        if (e.edge.unseen || ends.includes(e)) continue;
        // a rural road beside paved ones: from where it is clear of the two it lies between
        const clear = (o, side) => { const out = side * (e.a[0] * o.n[0] + e.a[1] * o.n[1]); return out > 0.05 ? o.hw / out : 0; };
        const turn = (o) => (e.angle - o.angle + 2 * Math.PI) % (2 * Math.PI), round = ends.slice().sort((a, b) => turn(a) - turn(b));
        e.need = Math.min(MAX_MOUTH, Math.max(clear(round[0], 1), clear(round[round.length - 1], -1)));
      }
      for (const e of node.ends) e.edge[e.end === 0 ? 'd0' : 'd1'] = e.need;
    }
    // An edge too short for both mouths gives each a share of what it has.
    for (const edge of edges) {
      const room = edge.len - 2;
      if (edge.d0 + edge.d1 > room) {
        const k = Math.max(0, room) / (edge.d0 + edge.d1);
        edge.d0 *= k; edge.d1 *= k;
      }
    }

    // Edge ends that stand at a gate.
    for (const g of gates || []) {
      if (!isPoint(g.position)) continue;
      for (const edge of edges) {
        if (Math.hypot(edge.from.x - g.position[0], edge.from.z - g.position[1]) < 4) edge.gateStart = true;
        if (Math.hypot(edge.to.x - g.position[0], edge.to.z - g.position[1]) < 4) edge.gateEnd = true;
      }
      const way = gateWay(edges, g.position);
      if (way && way.edge) (way.edge.gatesAt = way.edge.gatesAt || []).push(way.s);
    }

    for (const g of passages || []) {
      for (const edge of edges) {
        if (Math.hypot(edge.from.x - g.position[0], edge.from.z - g.position[1]) < 4) edge.passStart = g.half;
        if (Math.hypot(edge.to.x - g.position[0], edge.to.z - g.position[1]) < 4) edge.passEnd = g.half;
      }
    }

    // Samples along each edge between its mouths, and its pieces.
    for (const edge of edges) {
      const span = edge.len - edge.d0 - edge.d1;
      edge.samples = [];
      edge.pieces = [];
      if (span < 0.5) continue;
      const n = Math.max(1, Math.ceil(span / STEP)), way = edge.way;
      const shape = way && [edge.d0, edge.d1, edge.half, edge.foot, edge.kind, edge.gateStart, edge.gateEnd, edge.gatesAt, edge.passStart, edge.passEnd, edge.sillStart, edge.sillEnd].join(' ');
      const laid = way && way.shape === shape ? way.samples : null; // as the last time; the ends are copies, since a road that runs through turns them
      if (laid) edge.samples = laid.map((s, k) => (k && k < n ? s : Object.assign({}, s)));
      for (let k = 0; k <= n && !laid; k++) {
        const s = edge.d0 + (span * k) / n;
        const p = pointAt(edge, s);
        const t = directionAt(edge, s);
        // The gate throat: within THROAT_LEN of a gate, narrowing to its opening.
        let half = edge.half;
        const narrow = Math.min(edge.half, THROAT);
        for (const [at, dist] of [[edge.gateStart, s], [edge.gateEnd, edge.len - s]].concat((edge.gatesAt || []).map((g) => [true, Math.abs(s - g)]))) {
          if (at) half = Math.min(half, edge.half + (narrow - edge.half) * (1 - smoothstep((dist - THROAT_FLAT) / (THROAT_LEN - THROAT_FLAT))));
        }
        let foot = half === edge.half ? edge.foot : footwayOf(half * 2, edge.kind);
        // A passage (arch): down to the opening's half width, the footways tapering away.
        for (const [ph, dist] of [[edge.passStart, s], [edge.passEnd, edge.len - s]]) {
          if (!(ph > 0) || ph >= edge.half) continue;
          const w = 1 - smoothstep((dist - THROAT_FLAT) / (THROAT_LEN - THROAT_FLAT));
          half = Math.min(half, edge.half + (ph - edge.half) * w);
          foot = Math.min(foot, edge.foot * (1 - w));
        }
        // Inside a paved square the street is flush with it: no footway, so the whole width is carriageway.
        const flush = !!squares && squares.some((q) => inZone(q, p[0], p[1]));
        if (flush) foot = 0;
        // inside a paved square the paving stands at the square's level, so the street must not dip under it where the ground is a little lower
        const sq = flush && squares.find((q) => Number.isFinite(q.paved) && Rome.geom.pointInRing(p[0], p[1], q.ring));
        edge.samples.push({ x: p[0], z: p[1], tx: t[0], tz: t[1], nx: -t[1], nz: t[0], half, foot, carriage: half - foot, flush, paved: sq ? sq.paved : undefined });
      }
      for (const s of [edge.sillStart && edge.samples[0], edge.sillEnd && edge.samples[n]]) {
        if (!s || laid) continue;
        const q = (squares || []).find((o) => Rome.geom.pointInRing(s.x, s.z, o.ring) || ringDistance(s.x, s.z, o.ring) <= SILL_REACH);
        s.foot = 0;
        s.carriage = s.half;
        if (!q) continue;
        s.flush = true;
        if (Number.isFinite(q.paved)) s.paved = q.paved;
      }
      if (way && !laid) { way.shape = shape; way.samples = edge.samples.map((s, k) => (k && k < n ? s : Object.assign({}, s))); }
      for (let i0 = 0; i0 < n; i0 += PIECE) edge.pieces.push({ edge, i0, i1: Math.min(n, i0 + PIECE) });
    }

    // The two edges of a road that runs through end on one line across it.
    for (const node of nodes) {
      if (!node.through) continue;
      const S = shaping(node).map(({ edge, end }) => edge.samples[end ? edge.samples.length - 1 : 0]);
      if (!S[0] || !S[1]) continue;
      const x = S[0].tx + S[1].tx, z = S[0].tz + S[1].tz, l = Math.hypot(x, z) || 1;
      for (const s of S) { s.tx = x / l; s.tz = z / l; s.nx = -s.tz; s.nz = s.tx; }
    }

    // The ring of each junction: its mouths, in order round, and the kerb runs between them.
    for (const node of nodes) {
      const ends = shaping(node);
      if (ends.length < 2 || node.through) continue;
      const mouth = (e) => {
        const samples = e.edge.samples;
        if (!samples.length) return null;
        const s = e.end === 0 ? samples[0] : samples[samples.length - 1];
        const sign = e.end === 0 ? 1 : -1; // direction away from the junction
        const away = [s.tx * sign, s.tz * sign];
        const n = [-away[1], away[0]];
        return {
          e, away, n, sample: s,
          L: [s.x + n[0] * s.half, s.z + n[1] * s.half],
          R: [s.x - n[0] * s.half, s.z - n[1] * s.half],
        };
      };
      const mouths = ends.map(mouth);
      if (mouths.some((m) => !m)) continue;
      node.mouths = mouths;
      node.runs = [];
      const k = mouths.length;
      for (let i = 0; i < k; i++) {
        const p = mouths[i], q = mouths[(i + 1) % k];
        const theta = (q.e.angle - p.e.angle + 2 * Math.PI) % (2 * Math.PI);
        const A = p.L, B = q.R;
        const pts = [A];
        let control = null;
        if (theta >= 0.05 && theta <= NO_CORNER) {
          // The kerb line through A runs along p.away and the one through B along q.away;
          // A + p.away * t = B + q.away * u at the corner, with t and u negative when it lies towards the junction.
          const det = -(p.away[0] * q.away[1] - p.away[1] * q.away[0]);
          const rx = B[0] - A[0], rz = B[1] - A[1];
          const t = (-rx * q.away[1] + q.away[0] * rz) / det;
          const u = (p.away[0] * rz - p.away[1] * rx) / det;
          if (t < 0.5 && u < 0.5 && t > -40 && u > -40) control = [A[0] + p.away[0] * t, A[1] + p.away[1] * t];
        } else if (theta > STRAIGHT) {
          const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
          control = [mx + (mx - node.x) * 0.8, mz + (mz - node.z) * 0.8];
        }
        if (control) {
          const m = 4;
          for (let j = 1; j < m; j++) {
            const t = j / m, w = 1 - t;
            pts.push([w * w * A[0] + 2 * w * t * control[0] + t * t * B[0], w * w * A[1] + 2 * w * t * control[1] + t * t * B[1]]);
          }
        }
        pts.push(B);
        node.runs.push({ p, q, pts, foot: Math.min(p.sample.foot, q.sample.foot) });
      }
    }

    return { lines, edges, nodes, footwayOf };
  }

  const FLOOR_REACH = 36; // m, how far round the Forum Romanum its slab floor runs, and streets lie flush in it
  const FLOOR_NEAR = 80; // m, a building whose position is this close to the square stands on that floor (the temples under the Capitoline, 36 to 75 m off, are on it)
  const FLOOR_PAD = 8; // m, the floor runs on this far round such a building's levelled pad: up the alleys between them

  /**
   * Where the Forum's slab floor lies (world/surrounds.js lays it, and streets in it are flush): [{ ring, reach }],
   * a point being on the floor when it is inside a ring or within `reach` of it. The rings are the square itself
   * (the plaza named Forum Romanum) and the levelled pad (a rectangle) of every landmark that stands by it, so the
   * alleys between the buildings on the square are floored to their far end. `level` is the square's level: the
   * floor is not laid on ground that stands well above it (a hillside behind the square).
   */
  function floorZones(footprints, landmarks) {
    const isPoint = Rome.schema.isPoint;
    const squares = footprints.filter((r) => r.type === 'plaza' && r.name === 'Forum Romanum' && Array.isArray(r.polygon) && r.polygon.length > 2);
    const rings = squares.map((r) => r.polygon);
    const level = squares.length && Number.isFinite(squares[0].level) ? squares[0].level : undefined; // the square's own level: the floor stays near it
    const out = rings.map((ring) => ({ ring, reach: FLOOR_REACH, level }));
    for (const lm of landmarks) {
      const pad = lm.pad, c = lm.position;
      if (!pad || pad.shape !== 'rect' || !isPoint(c)) continue;
      if (!rings.some((r) => Rome.geom.pointInRing(c[0], c[1], r) || ringDistance(c[0], c[1], r) <= FLOOR_NEAR)) continue;
      const h = ((lm.headingDeg || 0) * Math.PI) / 180, cs = Math.cos(h), sn = Math.sin(h);
      out.push({ ring: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c[0] + u * pad.a * cs - v * pad.b * sn, c[1] + u * pad.a * sn + v * pad.b * cs]), reach: FLOOR_PAD, level: Number.isFinite(pad.level) && Number.isFinite(level) ? Math.max(level, pad.level) : level }); // a pad on a terrace (Concord, 19 m) is floored up to its own level
    }
    return out;
  }

  /** Where squares are paved, for finding what part of a street lies in one: [{ name, zones: [{ ring, reach }] }]. */
  function pavedSquares(footprints, landmarks) {
    return footprints.filter((r) => r.type === 'plaza' && Array.isArray(r.polygon) && r.polygon.length > 2).map((r) => ({
      name: r.name || r.label || 'the square',
      zones: r.name === 'Forum Romanum' ? floorZones([r], landmarks) : [{ ring: r.polygon, reach: 0 }],
    }));
  }

  /**
   * How the road runs through a gate at `p`: { at, axis } with the middle of the way and its direction there, or null when
   * no road does. Where roads end at the gate it is the junction, and the direction halves the bend between the two of them
   * that go on straightest; on a road that runs on past the gate (then with `edge` and `s`, metres along it) its own.
   */
  function gateWay(edges, p) {
    const arms = [];
    let at = null, near = null;
    for (const edge of edges) {
      if (edge.unseen) continue;
      for (const [node, end] of [[edge.from, 0], [edge.to, edge.len]]) {
        if (Math.hypot(node.x - p[0], node.z - p[1]) >= GATE_REACH) continue;
        const q = pointAt(edge, end ? edge.len - GATE_ARM : GATE_ARM), l = Math.hypot(q[0] - node.x, q[1] - node.z);
        if (l > 1) { arms.push([(q[0] - node.x) / l, (q[1] - node.z) / l]); at = [node.x, node.z]; }
      }
      const box = edge.box;
      if (p[0] < box[0] - GATE_REACH || p[0] > box[2] + GATE_REACH || p[1] < box[1] - GATE_REACH || p[1] > box[3] + GATE_REACH) continue; // no part of it is in reach
      const c = closest(edge, p[0], p[1]);
      if (c.d < GATE_REACH && (!near || c.d < near.d)) near = { d: c.d, s: c.s, edge };
    }
    if (arms.length) {
      let best = null;
      for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) {
        const dot = arms[i][0] * arms[j][0] + arms[i][1] * arms[j][1];
        if (!best || dot < best.dot) best = { dot, x: arms[i][0] - arms[j][0], z: arms[i][1] - arms[j][1] };
      }
      const l = best && Math.hypot(best.x, best.z);
      return { at, axis: best && l > 0.1 ? [best.x / l, best.z / l] : arms[0] };
    }
    return near && { at: pointAt(near.edge, near.s), axis: directionAt(near.edge, near.s), edge: near.edge, s: near.s };
  }

  /** Whether (x, z) is on the paving of `square`, one of `pavedSquares`. */
  function onPaving(square, x, z) {
    return square.zones.some((q) => inZone(q, x, z));
  }

  Rome.roadnet = { build, gateWay, curve, pavedSquares, onPaving, footwayOf, floorZones, STEP, PIECE };
})(window.Rome);
