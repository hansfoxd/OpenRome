/**
 * Ground surfaces: which system owns each piece of ground, in one strict order. Every system that lays something
 * on the ground asks here instead of keeping its own list, so two of them never both claim a spot and no strip
 * of natural ground is left between them.
 *
 * The order, highest first (LAYERS):
 *   structure   what only keeps others away and leaves the ground under it: water, aqueduct piers, walls, gates
 *   building    landmark floors (world/foundations.js) and building footprints
 *   street      streets and junctions out to the outer edge of the footway
 *   square      paved squares (footprints of type `plaza`, K17), snapped to the outlines next to them (below)
 *   block       the ground of an ordinary quarter (S14, world/blocks.js): its lanes, yards, courts and vacant lots;
 *               indexed before the fill, so the fill leaves it alone; laid on the ground, not cut
 *   fill        the floors of the street-edge fill (K18): it is laid along streets before anything else
 *   apron       the paving round a landmark (K26)
 *   yard        the yards (K28)
 *   vegetation  trees and shrubs (V01)
 *   terrain     natural ground: whatever is left
 * A layer only takes what the layers above it left. Building, street, square and fill cut the terrain (their
 * outlines are the terrain's cover); block, apron and yard are laid just above the ground, so they hide it without a cut.
 *
 * Squares snap: an edge of a square that runs within SNAP metres of a building or a street is pushed out to
 * meet it, TUCK metres under it, so the paving runs up to the wall or the kerb with no strip between. The snapped
 * outline is what the terrain, the other systems and the square's own drawing (world/squares.js) use. A square
 * is not a building: nothing grows round it (no apron, props or yards); see `Rome.occupancy.hosts`.
 *
 * `claims(plan)` is the resolved ground as a query: the layer at a point, and whether a point is taken by a layer
 * above a given one. tools/check.js scans it round every square for slivers of natural ground and overlaps.
 */
(function (Rome) {
  'use strict';

  const LAYERS = ['structure', 'building', 'street', 'square', 'block', 'fill', 'apron', 'yard', 'vegetation', 'terrain'];
  const RANK = {};
  LAYERS.forEach((l, i) => { RANK[l] = i; });

  const SNAP = 3; // m: a gap narrower than this between a square and a building or street is paved over
  const TUCK = 0.3; // m the snapped edge runs in under what it meets
  const STEP = 1; // m between the points of a snapped edge
  const FANS = [0.5, 1.0].flatMap((a) => [[Math.cos(a), Math.sin(a)], [Math.cos(a), -Math.sin(a)]]); // 29 and 57 degrees either side of the normal
  const GAP = 3; // points: a run of this many or fewer left behind between pushed ones is pushed too
  const BUCKET = 16;

  /** The layer of an occupancy shape (world/occupancy.js). */
  function layerOf(s) {
    if (s.layer) return s.layer;
    switch (s.kind) {
      case 'roads': return 'street';
      case 'footprints': return s.record && s.record.type === 'plaza' ? 'square' : 'building';
      case 'yards': return 'yard';
      case 'surrounds': return 'apron';
      case 'fill': return 'fill';
      case 'landmarks': return 'building';
      default: return s.cover ? 'building' : 'structure';
    }
  }

  const isSquare = (rec) => !!rec && rec.type === 'plaza';

  function boxOf(s) {
    if (s.rect) return s.rect;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of s.ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  }

  /** Nearest t in (0, max] where the ray p + t d enters shape `s` (rect or ring); Infinity when it does not. 0 if p is inside. */
  function rayHit(px, pz, dx, dz, s, box, max) {
    if (s.rect) {
      const r = s.rect;
      if (px >= r[0] && px <= r[2] && pz >= r[1] && pz <= r[3]) return 0;
      let t0 = 0, t1 = max;
      if (Math.abs(dx) < 1e-9) { if (px < r[0] || px > r[2]) return Infinity; } else {
        const a = (r[0] - px) / dx, b = (r[2] - px) / dx;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
        if (t0 > t1) return Infinity;
      }
      if (Math.abs(dz) < 1e-9) { if (pz < r[1] || pz > r[3]) return Infinity; } else {
        const a = (r[1] - pz) / dz, b = (r[3] - pz) / dz;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
        if (t0 > t1) return Infinity;
      }
      return t0;
    }
    if (px + dx * max < box[0] && px < box[0]) return Infinity;
    if (px + dx * max > box[2] && px > box[2]) return Infinity;
    if (pz + dz * max < box[1] && pz < box[1]) return Infinity;
    if (pz + dz * max > box[3] && pz > box[3]) return Infinity;
    if (Rome.geom.pointInRing(px, pz, s.ring)) return 0;
    let best = Infinity;
    const r = s.ring, n = r.length;
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n];
      const ex = b[0] - a[0], ez = b[1] - a[1];
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-12) continue;
      const qx = a[0] - px, qz = a[1] - pz;
      const t = (qx * ez - qz * ex) / den, u = (qx * dz - qz * dx) / den;
      if (t >= 0 && t <= max && u >= 0 && u <= 1 && t < best) best = t;
    }
    return best;
  }

  /**
   * The outline of square `ring` pushed out to the `obstacles` (occupancy shapes of the layers above) wherever they
   * stand within SNAP of it. Returns { ring, moved } (moved: how many points were pushed), or the ring as it was when
   * the pushed one would cross itself.
   */
  function snapRing(ring, obstacles) {
    if (Rome.geom.signedArea(ring) < 0) ring = ring.slice().reverse();
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const m = SNAP + 1;
    const near = [];
    for (const s of obstacles) {
      const b = boxOf(s);
      if (b[2] < x0 - m || b[0] > x1 + m || b[3] < z0 - m || b[1] > z1 + m) continue;
      near.push({ s, b });
    }
    if (!near.length) return { ring, moved: 0 };
    const n = ring.length;
    const nrm = ring.map((a, i) => {
      const b = ring[(i + 1) % n];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; // outward for a counter-clockwise ring
    });
    // each point of the outline, STEP apart, with the direction it looks out in and how far it is pushed (0: not)
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], o = nrm[i];
      const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
      for (let j = 0; j < k; j++) {
        const t = j / k;
        const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
        // a corner looks out along the bisector of its two edges, as far as the mitre reaches
        let dir = o, reach = SNAP;
        if (j === 0) {
          const p = nrm[(i + n - 1) % n], mx = p[0] + o[0], mz = p[1] + o[1], ml = Math.hypot(mx, mz);
          if (ml < 1e-6) { pts.push({ px, pz, dir: o, d: 0 }); continue; }
          dir = [mx / ml, mz / ml];
          reach = SNAP / Math.max(0.5, dir[0] * o[0] + dir[1] * o[1]);
        }
        // Along the edge it also looks out at FANS either side of the normal. Something within SNAP on any of them
        // (a street passing at a slant, which would leave a wedge of ground) pushes the point out along the normal
        // as far as it is to there, up to twice SNAP.
        const cast = (fx, fz, max) => {
          let h = Infinity;
          for (const e of near) h = Math.min(h, rayHit(px, pz, fx, fz, e.s, e.b, max));
          return h;
        };
        let best = cast(dir[0], dir[1], j === 0 ? reach : 2 * SNAP);
        if (j > 0 && best > SNAP) {
          let side = Infinity, proj = Infinity;
          for (const [c, sn] of FANS) {
            const h = cast(o[0] * c - o[1] * sn, o[1] * c + o[0] * sn, SNAP);
            if (h < side) { side = h; proj = h * c; }
          }
          if (side <= SNAP && best > 2 * SNAP) best = proj;
          else if (side > SNAP) best = Infinity;
        }
        if (j > 0) reach = 2 * SNAP;
        pts.push({ px, pz, dir, d: best > 0.02 && best <= reach ? best + TUCK : 0 });
      }
    }
    // Even out the pushed edge: a short run of points left behind between pushed ones is pushed too (by the mean of
    // its neighbours), and a single pushed point between ones left behind goes back. Either would leave a wedge of
    // natural ground beside it.
    const m2 = pts.length;
    const runsOf = (on) => {
      const runs = [];
      const start = pts.findIndex((p, k) => (p.d > 0) !== on && (pts[(k + 1) % m2].d > 0) === on);
      if (start < 0) return runs;
      for (let k = 1; k <= m2; k++) {
        const c = (start + k) % m2;
        if ((pts[c].d > 0) !== on) continue;
        let len = 0;
        while (len < m2 && (pts[(c + len) % m2].d > 0) === on) len++;
        runs.push([c, len]);
        k += len - 1;
      }
      return runs;
    };
    for (const [c, len] of runsOf(false)) {
      if (len > GAP) continue;
      const a = pts[(c + m2 - 1) % m2].d, b = pts[(c + len) % m2].d;
      for (let k = 0; k < len; k++) pts[(c + k) % m2].d = a + ((b - a) * (k + 1)) / (len + 1);
    }
    for (const [c, len] of runsOf(true)) if (len === 1) pts[c].d = 0;
    const out = pts.map((p) => [p.px + p.dir[0] * p.d, p.pz + p.dir[1] * p.d]);
    const moved = pts.filter((p) => p.d > 0).length;
    if (!moved) return { ring, moved: 0 };
    // drop points that lie on a straight line between their neighbours (a long unmoved edge)
    const slim = out.filter((p, i) => {
      const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length];
      return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) > 1e-3 * Math.hypot(b[0] - a[0], b[1] - a[1]);
    });
    if (Rome.geom.selfIntersects(slim)) return { ring, moved: 0, crossed: true };
    return { ring: slim, moved };
  }

  /**
   * Snapped outlines of every square, from the shapes of the layers above (buildings and streets, as occupancy
   * lists them). Kept on the plan by record, so a square's drawing reads the same outline the terrain was cut by.
   */
  function snapSquares(plan, recs, obstacles) {
    // The snapped outlines depend only on the squares and on the obstacles' outlines, and occupancy lists its shapes
    // about ten times while the plan is indexed (each source asks): the work (a quarter of the indexing) is done again
    // only when something it reads has changed. The same Map is handed back, so caches keyed on it (plan.squareRings) hold.
    let sig = recs.length * 31 + obstacles.length, k = 0;
    const mix = (v) => { sig = (Math.imul(sig, 31) + Math.round(v * 100)) | 0; };
    for (const rec of recs) { mix(rec.id.length); for (const p of rec.polygon) { mix(p[0]); mix(p[1]); } }
    for (const s of obstacles) { if (s.rect) { mix(s.rect[0]); mix(s.rect[1]); mix(s.rect[2]); mix(s.rect[3]); } else { mix(s.ring.length); for (const p of s.ring) { mix(p[0]); mix(p[1]); } } k++; }
    const memo = plan._snapMemo;
    if (memo && memo.sig === sig && memo.count === k && memo.recs.length === recs.length && memo.recs.every((r, i) => r === recs[i])) {
      plan.squareRings = memo.out;
      return memo.out;
    }
    const out = new Map();
    for (const rec of recs) out.set(rec.id, snapRing(rec.polygon, obstacles));
    plan.squareRings = out;
    plan._snapMemo = { sig, count: k, recs: recs.slice(), out };
    return out;
  }

  /** The outline a square is drawn and covered with: the snapped one once occupancy has worked it out. */
  function squareRing(plan, rec) {
    const s = plan && plan.squareRings && plan.squareRings.get(rec.id);
    return s ? s.ring : rec.polygon;
  }

  /**
   * The resolved ground as a query. Every occupancy shape and the fill's floors, by layer, on a bucket grid.
   *   layerAt(x, z, skip)       the highest layer there ('terrain' if none); shapes of record `skip` are ignored
   *   taken(x, z, layer, skip)  true when a layer above `layer` holds the point
   */
  function claims(plan) {
    const grid = new Map();
    const add = (e) => {
      const b = e.box;
      for (let i = Math.floor(b[0] / BUCKET); i <= Math.floor(b[2] / BUCKET); i++) {
        for (let j = Math.floor(b[1] / BUCKET); j <= Math.floor(b[3] / BUCKET); j++) {
          const k = i + ',' + j;
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push(e);
        }
      }
    };
    for (const s of Rome.occupancy.shapes(plan)) add({ s, box: boxOf(s), rank: RANK[layerOf(s)], rec: s.record });
    if (plan.fill) for (const r of plan.fill.cover) { const s = { ring: r }; add({ s, box: boxOf(s), rank: RANK.fill, rec: null }); }
    const inside = (e, x, z) => x >= e.box[0] && x <= e.box[2] && z >= e.box[1] && z <= e.box[3] && (e.s.rect || Rome.geom.pointInRing(x, z, e.s.ring));
    const rankAt = (x, z, skip) => {
      const l = grid.get(Math.floor(x / BUCKET) + ',' + Math.floor(z / BUCKET));
      let best = RANK.terrain;
      if (l) for (const e of l) if (e.rank < best && (!skip || e.rec !== skip) && inside(e, x, z)) best = e.rank;
      return best;
    };
    return {
      layerAt: (x, z, skip) => LAYERS[rankAt(x, z, skip)],
      taken: (x, z, layer, skip) => rankAt(x, z, skip) < RANK[layer],
    };
  }

  /** `claims(plan)`, kept until the next `Rome.occupancy.shapes` call works the squares out again (an edit). */
  function claimsOf(plan) {
    const key = plan.squareRings, fill = plan.fill;
    if (plan._claims && plan._claims.key === key && plan._claims.fill === fill && key) return plan._claims.q;
    const q = claims(plan);
    plan._claims = { key: plan.squareRings, fill, q };
    return q;
  }

  Rome.surfaces = { LAYERS, RANK, SNAP, TUCK, layerOf, isSquare, snapRing, snapSquares, squareRing, claims, claimsOf, rayHit };
})(window.Rome);
