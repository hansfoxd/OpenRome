/**
 * Squares: the generator of kit K17. A footprint
 * of type `plaza` becomes a flat paved surface at its record's `level`, edged
 * by a raised travertine kerb with a skirt that reaches down to the ground
 * outside. Callers mark the builder solid, so the square is walkable and the
 * kerb is climbed as a step.
 *
 * The ground inside the outline has been levelled to `level`
 * (tools/ground.js), and the terrain hides the ground under
 * every footprint, so the paving needs only a hair of lift. Where something
 * else already covers the ground just outside an edge (a street, another
 * paved platform), the kerb is left off that stretch and the paving runs on
 * flush, so streets enter a square without a step.
 */
(function (Rome) {
  'use strict';

  const TOP = 0.03; // paving above the level, clear of the (equal) ground
  const KERB_H = 0.2; // kerb top above the level
  const KERB_W = 0.6; // kerb width
  const PIECE = 5; // longest stretch of kerb drawn as one piece, m
  const DEPTH = 0.5; // skirt reaches this far below the lowest ground it meets
  const LIP = 0.3; // where the ground beside an edge stands higher than the kerb, a wall rises this far above it
  const GAP = 0.25; // ground this far above the kerb needs that wall
  const PAVED = 0.13; // paving laid round a monument lies this high above the ground (LIFT of world/surrounds.js, and a hair)
  const STEP = 0.33; // but no higher over the kerb than one can step
  const WALL_IN = 0.02; // the wall stands this far inside the edge
  const PROBE = 1.5; // how far outside an edge to ask whether something covers the ground
  const NEAR = 0.4; // and, for a building, how far outside it still stands against the edge

  const UP = [0, 1, 0];

  function quad(mb, a, b, c, d, n, base, grade) {
    mb.tri(a, b, c, n[0], n[1], n[2], base, grade);
    mb.tri(a, c, d, n[0], n[1], n[2], base, grade);
  }

  /**
   * The ring of the outline cut into pieces of at most PIECE metres. Each
   * point carries the outward direction there (mitred at the corners).
   */
  function pieces(ring) {
    const n = ring.length;
    const nrm = ring.map((a, i) => {
      const b = ring[(i + 1) % n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / len, -(b[0] - a[0]) / len]; // outward when the ring runs counter-clockwise
    });
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const prev = nrm[(i + n - 1) % n], cur = nrm[i];
      const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / PIECE));
      for (let j = 0; j < k; j++) {
        const t = j / k;
        let o = cur;
        if (j === 0) {
          // a corner: the bisector, lengthened so the kerb keeps its width, within reason
          const mx = prev[0] + cur[0], mz = prev[1] + cur[1];
          const ml = Math.hypot(mx, mz);
          if (ml > 1e-6) {
            const c = Math.max(0.5, (mx * cur[0] + mz * cur[1]) / ml);
            o = [(mx / ml) / c, (mz / ml) / c];
          }
        }
        pts.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, o, edge: i });
      }
    }
    return pts;
  }

  function polyArea(q) {
    let a = 0;
    for (let i = 0; i < q.length; i++) a += q[i][0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * q[i][1];
    return Math.abs(a) / 2;
  }

  /** True when something already covers the ground just outside the stretch a to b (a street, another platform). */
  function coveredOutside(terrain, a, b, out) {
    if (!terrain.uncovered) return false;
    const mx = (a.x + b.x) / 2 + out[0] * PROBE, mz = (a.z + b.z) / 2 + out[1] * PROBE;
    const tx = -out[1] * 0.4, tz = out[0] * 0.4; // along the edge
    const tri = [[mx + tx, mz + tz], [mx - tx, mz - tz], [mx + out[0] * 0.4, mz + out[1] * 0.4]];
    const left = terrain.uncovered(tri).reduce((s, q) => s + polyArea(q), 0);
    return left < 0.05 * polyArea(tri);
  }

  /**
   * @param mat paving surfaces by `rec.paving`: { travertine, marble, basalt, gravel, sand, kerb }
   */
  function draw(mb, rec, terrain, mat, grade) {
    // the outline snapped to the buildings and streets beside it (world/surfaces.js), as the terrain is cut by
    let ring = Rome.surfaces ? Rome.surfaces.squareRing(terrain.plan, rec) : rec.polygon;
    if (Rome.geom.signedArea(ring) < 0) ring = ring.slice().reverse();
    let level = rec.level;
    if (!Number.isFinite(level)) {
      level = -Infinity;
      for (const p of ring) level = Math.max(level, terrain.heightAt(p[0], p[1]));
    }
    const top = level + TOP;
    const paving = mat[rec.paving] || mat.travertine;
    const kerb = rec.paving === 'marble' ? mat.marble : mat.kerb;

    // The paving: the whole outline, flat, but for the pits of the monuments that stand on it (the Lacus Curtius).
    const vec = (r) => r.map((q) => new THREE.Vector2(q[0], q[1]));
    const pits = Rome.foundations ? Rome.foundations.openings(rec, ring, terrain) : [];
    const pt = ring.concat(...pits);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(vec(ring), pits.map(vec))) {
      mb.tri([pt[i][0], top, pt[i][1]], [pt[j][0], top, pt[j][1]], [pt[k][0], top, pt[k][1]], 0, 1, 0, paving, grade);
    }

    // The edge: kerb where nothing else covers the ground outside, else a flush edge. Both have a skirt.
    const pts = pieces(ring);
    const n = pts.length;
    const raised = pts.map((a, i) => {
      const b = pts[(i + 1) % n];
      return !coveredOutside(terrain, a, b, ring.length ? edgeOut(ring, a.edge) : [0, 0]);
    });
    const claims = Rome.surfaces && terrain.plan ? Rome.surfaces.claimsOf(terrain.plan) : null;
    const housed = pts.map((a, i) => {
      if (raised[i] || !claims) return false;
      const b = pts[(i + 1) % n], out = edgeOut(ring, a.edge);
      // near the edge too: a corner of a podium farther out leaves a strip of ground between, whose cut edge needs the wall
      return [NEAR, PROBE].every((d) => claims.layerAt((a.x + b.x) / 2 + out[0] * d, (a.z + b.z) / 2 + out[1] * d, rec) === 'building');
    });
    const low = (p) => Math.min(level, terrain.heightAt(p.x + p.o[0] * 2, p.z + p.o[1] * 2), terrain.heightAt(p.x, p.z)) - DEPTH;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const out = edgeOut(ring, a.edge);
      const hi = raised[i] ? level + KERB_H : top;
      const loA = low(a), loB = low(b);
      const A = [a.x, hi, a.z], B = [b.x, hi, b.z];
      // skirt, facing outward
      quad(mb, [a.x, loA, a.z], [b.x, loB, b.z], B, A, [out[0], 0, out[1]], kerb, grade);
      // Ground beside the edge higher than the kerb: its cut edge stands open, so the wall goes up to it, facing the square.
      // Not where a building stands outside: its foundation closes its own side, and the wall would rise into it.
      // It stands a hair inside the edge, in front of the dark skirt of paving laid there (world/surrounds.js).
      const ga = wallTop(hi, terrain.heightAt(a.x, a.z)), gb = wallTop(hi, terrain.heightAt(b.x, b.z));
      const wall = (p, y) => [p.x - p.o[0] * WALL_IN, y, p.z - p.o[1] * WALL_IN];
      if (!housed[i] && (ga > hi || gb > hi)) quad(mb, wall(a, hi), wall(b, hi), wall(b, gb), wall(a, ga), [-out[0], 0, -out[1]], kerb, grade);
      if (!raised[i]) continue;
      const qa = [a.x - a.o[0] * KERB_W, hi, a.z - a.o[1] * KERB_W];
      const qb = [b.x - b.o[0] * KERB_W, hi, b.z - b.o[1] * KERB_W];
      quad(mb, A, B, qb, qa, UP, kerb, grade); // kerb top
      const pa = [qa[0], top, qa[2]], pb = [qb[0], top, qb[2]];
      quad(mb, qa, qb, pb, pa, [-out[0], 0, -out[1]], kerb, grade); // step down to the paving
      const dir = [(b.x - a.x), 0, (b.z - a.z)];
      if (!raised[(i + n - 1) % n]) quad(mb, A, qa, pa, [a.x, top, a.z], [-dir[0], 0, -dir[2]], kerb, grade); // end of the kerb
      if (!raised[(i + 1) % n]) quad(mb, B, qb, pb, [b.x, top, b.z], dir, kerb, grade);
    }
  }

  /**
   * Top of the wall at an edge whose kerb stands at `hi` and whose ground outside stands at `ground`. Ground a step higher
   * gets a wall with a lip. Ground hardly higher is closed level with the paving laid on it: left open, the cut edge showed
   * as a dark strip with holes in it, as before the Temple of Concord.
   */
  function wallTop(hi, ground) {
    return ground > hi + GAP ? ground + LIP : Math.max(hi, Math.min(ground + PAVED, hi + STEP));
  }

  /** Outward unit vector of edge `i` of a counter-clockwise ring. */
  function edgeOut(ring, i) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
  }

  Rome.squares = { draw, wallTop, KERB_H, DEPTH };
})(window.Rome);
