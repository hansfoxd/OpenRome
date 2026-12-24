/**
 * Foundations: what a model stands on. Every landmark model has a footprint at
 * ground level: the upward faces within COVER_TOP of its origin (floors,
 * platforms, steps). This file rasterises that footprint into 0.5 m cells,
 * each with the height of the highest such face, and uses it three ways:
 *
 *  - `cover(rec)` gives the terrain the cells to hide (world/terrain.js cuts
 *    the ground away inside them, and only inside them);
 *  - `draw(mb, rec, terrain)` closes the footprint from below: a cap just
 *    under every cell, at ground level for the cells on the edge (so a cut ground
 *    never leaves a slit round a face, and nothing stands out of the model's wall),
 *    and masonry walls just behind the model's own edge where the footprint meets bare
 *    ground, from below the lowest ground there up to the model's floor, or,
 *    where the ground is higher, up to the ground (a retaining wall seen from
 *    the model's side). Steps inside the footprint are the model's own, no
 *    risers are drawn between cells. Nothing can float and no sky shows underneath;
 *  - `scan(plan, terrain)` lists the footprint edges that would show a gap
 *    without the walls (tools/geography/gapscan.js, and `?gaps` in the game).
 *
 * A model that stands on a paved square (`squareUnder`) needs none of that where the square's own paving runs under it:
 * the 0.5 m cells of a model turned off the grid would only stand out past its edge as teeth over the paving. If such a
 * model has a pit (`opening`), the square's paving is cut open there (world/squares.js).
 *
 * The footprint is the same one the ground levelling uses
 * (tools/ground.js): keep COVER_TOP and CELL in step.
 */
(function (Rome) {
  'use strict';

  const CELL = 0.5; // m
  const CELL_FOUNDATION = CELL;
  const SHADOW_CELL = 1; // m, the plan-view shadow of `shadow` is coarser: it only keeps plants off
  const COVER_TOP = 0.6; // metres above a model's origin: faces higher than this are not ground
  const SINK = 0.05; // caps and risers lie this far under the model's own faces
  const RIM_RISE = 0.02; // paving beside a footprint that lies more than this above its floor is carried on to its wall
  const WALL_BUCKET = 4; // m
  const RIM_SINK = 0.02; // the cells on the footprint's edge lie this far under the ground they replace
  const DEPTH = 1.2; // walls reach this far below the lowest ground they meet (the ground mesh is not exactly heightAt)
  const LIP = 0.3; // a retaining wall stands this far above higher ground
  const IN = 0.03; // walls stand this far inside the model's own edge, clear of its wall
  const EDGE_REACH = 0.8; // m, how far from a cell corner the model's own edge is looked for
  const BIN = 4; // m, bins of the footprint's triangles
  const OWN_MIN = 1.5; // m, a wall this far above the ground is the model's own skirt where `ownSkirt` is set
  const LEVEL_TOL = 0.1; // m, a model whose origin is this close to a square's level stands on its paving
  const PIT = 0.1; // m below the origin from which an open floor counts as a pit
  const PIT_LAP = 0.05; // m, the paving is cut this far behind the pit's own walls
  const TOL = 0.25; // a floor and the ground outside it differing by more than this is a gap
  
  const cache = new Map();

  /** The height of the highest of `tris` ([x, z, height] corners) at the middle of every cell of a raster of nx by nz cells of `cell` m from (x0, z0), NaN where there is none. */
  function highest(tris, x0, z0, nx, nz, cell) {
    const top = new Float32Array(nx * nz).fill(NaN);
    for (const t of tris) {
      const ax = t[0][0], az = t[0][1], ah = t[0][2], bx = t[1][0], bz = t[1][1], bh = t[1][2], cx = t[2][0], cz = t[2][1], ch = t[2][2];
      const u1 = bz - cz, v1 = cx - bx, u2 = cz - az, v2 = ax - cx, den = u1 * v2 + v1 * (az - cz);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell - 0.5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell - 0.5));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / cell - 0.5)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) - z0) / cell - 0.5));
      for (let j = j0; j <= j1; j++) {
        const pz = z0 + (j + 0.5) * cell - cz, w1 = v1 * pz, w2 = v2 * pz;
        for (let i = i0; i <= i1; i++) {
          const px = x0 + (i + 0.5) * cell - cx, l1 = (u1 * px + w1) / den, l2 = (u2 * px + w2) / den, l3 = 1 - l1 - l2;
          if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
          const y = l1 * ah + l2 * bh + l3 * ch, k = j * nx + i;
          if (!(top[k] >= y)) top[k] = y;
        }
      }
    }
    return top;
  }

  const reaches = new Map(); // model id -> how far from its origin the model reaches
  /** Metres from the position of landmark `rec` within which its model stands, a cell to spare: tells cheaply what cannot matter somewhere. */
  function reach(rec) {
    let r = reaches.get(rec.modelId);
    if (r === undefined) {
      const model = Rome.models && Rome.models.get(rec.modelId);
      let most = 0;
      for (const part of (model && model.L0) || []) {
        const p = part.positions;
        for (let i = 0; i < p.length; i += 3) { const d = p[i] * p[i] + p[i + 2] * p[i + 2]; if (d > most) most = d; }
      }
      r = Math.sqrt(most) + SHADOW_CELL;
      reaches.set(rec.modelId, r);
    }
    return r;
  }

  /** The raster of landmark `rec` (null without a model): { x0, z0, nx, nz, top } where top is metres above the origin, NaN where nothing is. */
  function rasterOf(rec) {
    const model = Rome.models && Rome.models.get(rec.modelId);
    if (!model || !model.L0) return null;
    const key = rec.id + '|' + rec.modelId + '|' + rec.position + '|' + (rec.headingDeg || 0);
    if (cache.has(key)) return cache.get(key);
    const h = ((rec.headingDeg || 0) * Math.PI) / 180;
    const c = Math.cos(h), s = Math.sin(h);
    const [x, z] = rec.position;
    const tris = [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const part of model.L0) {
      const p = part.positions, ix = part.indices;
      for (let k = 0; k < ix.length; k += 3) {
        const a = ix[k] * 3, b = ix[k + 1] * 3, d = ix[k + 2] * 3;
        if (p[a + 1] > COVER_TOP || p[b + 1] > COVER_TOP || p[d + 1] > COVER_TOP) continue;
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        const vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (ny <= 0.9 * Math.hypot(nx, ny, nz)) continue; // not facing up
        const w = (i) => [x + p[i] * c - p[i + 2] * s, z + p[i] * s + p[i + 2] * c, p[i + 1]];
        const t = [w(a), w(b), w(d)];
        tris.push(t);
        for (const q of t) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      }
    }
    let out = null;
    if (tris.length) {
      x0 = Math.floor(x0 / CELL) * CELL; z0 = Math.floor(z0 / CELL) * CELL;
      const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1;
      out = { x0, z0, nx, nz, top: highest(tris, x0, z0, nx, nz, CELL), tris };
    }
    cache.set(key, out);
    return out;
  }

  /**
   * The lowest surface height found inside each cell of raster `r` (sampled every CELL / 2). A cell's `top` is
   * sampled at its centre only, so on steps and slopes a cap or wall drawn at `top` can stand above the
   * model's own surface elsewhere in the cell; everything the foundation draws uses this instead. Worked out when
   * the landmark is first drawn (`prepareSteps`), some rows a step, not for the whole city while it loads.
   */
  function* lowSteps(r) {
    if (r.low) return r.low;
    const { x0, z0, nx, nz, top, tris } = r, fx = nx * 2, rows = Math.max(1, Math.floor(PART / nx / 2));
    const low = Float32Array.from(top);
    for (let from = 0; from < nz; from += rows) {
      const n = Math.min(rows, nz - from), fine = highest(tris, x0, z0 + from * CELL, fx, n * 2, CELL / 2);
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < nx; i++) {
          const k = (from + j) * nx + i;
          if (top[k] !== top[k]) continue;
          let m = top[k];
          for (let b = 0; b < 4; b++) {
            const y = fine[(j * 2 + (b >> 1)) * fx + i * 2 + (b & 1)];
            if (y === y && y < m) m = y;
          }
          low[k] = m;
        }
      }
      yield;
    }
    return (r.low = low);
  }
  const lowOf = (r) => { const steps = lowSteps(r); let s; do s = steps.next(); while (!s.done); return s.value; };

  /**
   * How far the footprint of raster `r` really runs at (x, z) along the unit direction (ox, oz): the distance from the
   * point to the model's own edge, positive outwards, or null if no edge lies within EDGE_REACH. The cells only know
   * the edge to half a cell.
   */
  function edgeAlong(r, x, z, ox, oz) {
    if (!r.bins) {
      r.bins = new Map();
      for (const t of r.tris) {
        const i0 = Math.floor(Math.min(t[0][0], t[1][0], t[2][0]) / BIN), i1 = Math.floor(Math.max(t[0][0], t[1][0], t[2][0]) / BIN);
        const j0 = Math.floor(Math.min(t[0][1], t[1][1], t[2][1]) / BIN), j1 = Math.floor(Math.max(t[0][1], t[1][1], t[2][1]) / BIN);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const key = i + ',' + j, l = r.bins.get(key);
          if (l) l.push(t); else r.bins.set(key, [t]);
        }
      }
    }
    const on = (d) => {
      const px = x + ox * d, pz = z + oz * d;
      for (const [A, B, C] of r.bins.get(Math.floor(px / BIN) + ',' + Math.floor(pz / BIN)) || []) {
        const u = (B[0] - A[0]) * (pz - A[1]) - (B[1] - A[1]) * (px - A[0]);
        const v = (C[0] - B[0]) * (pz - B[1]) - (C[1] - B[1]) * (px - B[0]);
        const w = (A[0] - C[0]) * (pz - C[1]) - (A[1] - C[1]) * (px - C[0]);
        if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) return true;
      }
      return false;
    };
    // the edge nearest the point: the smallest step at which the model begins or ends
    const step = 0.05, n = Math.round(EDGE_REACH / step);
    let hit = null;
    const inside = on(0);
    for (let q = 1; q <= n && hit === null; q++) {
      if (inside ? !on(q * step) : on(-q * step)) hit = inside ? [(q - 1) * step, q * step] : [-q * step, -(q - 1) * step];
    }
    if (!hit) return null;
    let [a, b] = hit; // on at a, off at b
    for (let q = 0; q < 5; q++) { const m = (a + b) / 2; if (on(m)) a = m; else b = m; }
    return a;
  }

  /** Merges the cells for which `pick(k)` is true into rectangles [x0, z0, x1, z1] (world metres): runs along x, joined down z when equal. */
  function rects(r, pick, cell) {
    const CELL = cell || CELL_FOUNDATION;
    const out = [];
    let open = new Map(); // "i0,i1" -> rect index, for the previous row
    for (let j = 0; j < r.nz; j++) {
      const next = new Map();
      let i = 0;
      while (i < r.nx) {
        if (!pick(j * r.nx + i)) { i++; continue; }
        const i0 = i;
        while (i < r.nx && pick(j * r.nx + i)) i++;
        const key = i0 + ',' + i;
        let idx = open.get(key);
        if (idx === undefined) {
          idx = out.length;
          out.push([r.x0 + i0 * CELL, r.z0 + j * CELL, r.x0 + i * CELL, r.z0 + (j + 1) * CELL]);
        } else out[idx][3] = r.z0 + (j + 1) * CELL;
        next.set(key, idx);
      }
      open = next;
    }
    return out;
  }

  /** The cells of landmark `rec` the ground must not show through, as rectangles [x0, z0, x1, z1]. */
  function cover(rec) {
    const r = rasterOf(rec);
    if (!r) return [];
    return r.cover || (r.cover = rects(r, (k) => r.top[k] === r.top[k])); // each source asks for it while the plan is indexed: not to be written to
  }

  /** The outline of the paved square landmark `rec` stands on, level with its paving, or null. */
  function squareUnder(rec, terrain) {
    if (!terrain.plan || !Rome.surfaces) return null;
    const [x, z] = rec.position, y0 = terrain.heightAt(x, z);
    for (const sq of terrain.plan.records('footprints')) {
      if (!Rome.surfaces.isSquare(sq) || !Number.isFinite(sq.level) || Math.abs(sq.level - y0) > LEVEL_TOL) continue;
      const ring = Rome.surfaces.squareRing(terrain.plan, sq);
      if (Rome.geom.pointInRing(x, z, ring)) return ring;
    }
    return null;
  }

  /** The paved squares that reach the footprint raster `r`: [{ ring, level }]. */
  function squaresBeside(r, terrain) {
    if (!terrain.plan || !Rome.surfaces) return [];
    const x1 = r.x0 + r.nx * CELL, z1 = r.z0 + r.nz * CELL, out = [];
    for (const sq of terrain.plan.records('footprints')) {
      if (!Rome.surfaces.isSquare(sq) || !Number.isFinite(sq.level)) continue;
      const ring = Rome.surfaces.squareRing(terrain.plan, sq);
      const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
      if (Math.min(...xs) < x1 && Math.max(...xs) > r.x0 && Math.min(...zs) < z1 && Math.max(...zs) > r.z0) out.push({ ring, level: sq.level });
    }
    return out;
  }

  /**
   * The pit in the model of landmark `rec`, as a convex ring in the plan: the hull of its floors that lie more than PIT
   * below its origin with nothing over them. Null for a model without one. One pit per model.
   */
  function opening(rec) {
    const r = rasterOf(rec);
    if (!r || !r.top.some((y) => y < -PIT)) return null;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    const [x, z] = rec.position;
    const pts = [];
    for (const part of Rome.models.get(rec.modelId).L0) {
      const p = part.positions, ix = part.indices;
      for (let k = 0; k < ix.length; k += 3) {
        const t = [0, 1, 2].map((q) => { const i = ix[k + q] * 3; return [x + p[i] * c - p[i + 2] * s, z + p[i] * s + p[i + 2] * c, p[i + 1]]; });
        if (t.some((q) => q[2] > -PIT)) continue;
        if ((t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) <= 1e-6) continue; // not facing up
        const i = Math.floor(((t[0][0] + t[1][0] + t[2][0]) / 3 - r.x0) / CELL), j = Math.floor(((t[0][1] + t[1][1] + t[2][1]) / 3 - r.z0) / CELL);
        if (r.top[j * r.nx + i] < -PIT) pts.push(...t);
      }
    }
    if (pts.length < 3) return null;
    // convex hull (monotone chain), then pushed out by PIT_LAP from its middle
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const out = [];
      for (const q of list) {
        while (out.length > 1) {
          const a = out[out.length - 2], b = out[out.length - 1];
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 1e-4) break;
          out.pop();
        }
        out.push(q);
      }
      out.pop();
      return out;
    };
    const hull = half(pts).concat(half(pts.slice().reverse()));
    const mx = hull.reduce((a, q) => a + q[0], 0) / hull.length, mz = hull.reduce((a, q) => a + q[1], 0) / hull.length;
    return hull.map((q) => {
      const l = Math.hypot(q[0] - mx, q[1] - mz) || 1, k = 1 + (PIT_LAP * Math.SQRT2) / l;
      return [mx + (q[0] - mx) * k, mz + (q[1] - mz) * k];
    });
  }

  /** The pits of the models standing on square `rec` whose outline is `ring`: holes to leave in its paving. */
  function openings(rec, ring, terrain) {
    if (!terrain.plan || !Number.isFinite(rec.level)) return [];
    const out = [];
    for (const lm of terrain.plan.records('landmarks')) {
      if (!Rome.schema.isPoint(lm.position) || lm.drape || !Rome.geom.pointInRing(lm.position[0], lm.position[1], ring)) continue;
      if (Math.abs(terrain.heightAt(lm.position[0], lm.position[1]) - rec.level) > LEVEL_TOL) continue;
      const pit = opening(lm);
      if (pit && pit.every((q) => Rome.geom.pointInRing(q[0], q[1], ring))) out.push(pit);
    }
    return out;
  }

  const PART = 60000; // cells of a raster looked at in one step
  const SOME = 400; // corners or edges of its boundary handled in one step

  /** Runs a generator to its end and returns what it returns. */
  function run(steps) {
    let r;
    do r = steps.next(); while (!r.done);
    return r.value;
  }

  /** Floors of the footprint in world units, with `y0` the model's origin height: top[k] + y0. */
  function walls(rec, terrain, emit) {
    return run(wallSteps(rec, terrain, emit));
  }

  /** `walls` in steps of a few milliseconds: a generator. */
  function* wallSteps(rec, terrain, emit) {
    const r = rasterOf(rec);
    if (!r) return null;
    const y0 = terrain.heightAt(rec.position[0], rec.position[1]);
    const { nx, nz, top } = r, low = lowOf(r);
    const has = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && top[j * nx + i] === top[j * nx + i];
    const floor = (i, j) => y0 + low[j * nx + i] - SINK;
    // Boundary edges between a covered cell (i, j) and bare ground beyond it, on the cell grid (corner (ci, cj) is at
    // x0 + ci * CELL, z0 + cj * CELL). A model turned off the grid has a stair-stepped boundary, so the corners of
    // runs of one-cell steps are pulled onto the line through the middle of the steps (below), and the walls stand
    // on that line instead of in vertical strips with a ragged edge.
    const bedges = [];
    const addEdge = (i, j, di, dj) => {
      if (has(i + di, j + dj)) return;
      // Between two covered cells no riser is drawn: the model closes its own steps, and a riser at a cell
      // edge cannot know where inside the cell the model's real step lies, so it showed as blocks on the
      // lower tread (the Ludus cavea). Each cell's cap closes the ground below it.
      if (di) bedges.push({ i, j, di, dj, a: [di > 0 ? i + 1 : i, j], b: [di > 0 ? i + 1 : i, j + 1] });
      else bedges.push({ i, j, di, dj, a: [i, dj > 0 ? j + 1 : j], b: [i + 1, dj > 0 ? j + 1 : j] });
    };
    for (let j = 0, n = 0; j < nz; j++) {
      if ((n += nx) > PART) { n = 0; yield; }
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (top[k] !== top[k]) continue;
        // inside the footprint, as nearly all cells are: no edge
        if (i > 0 && j > 0 && i < nx - 1 && j < nz - 1 && top[k - 1] === top[k - 1] && top[k + 1] === top[k + 1] && top[k - nx] === top[k - nx] && top[k + nx] === top[k + nx]) continue;
        addEdge(i, j, 1, 0); addEdge(i, j, -1, 0); addEdge(i, j, 0, 1); addEdge(i, j, 0, -1);
      }
    }
    const vkey = (c) => c[0] * 65536 + c[1];
    const adj = new Map();
    const link = (u, v) => { const k = vkey(u); let l = adj.get(k); if (!l) adj.set(k, (l = [])); l.push(v); };
    for (const e of bedges) { link(e.a, e.b); link(e.b, e.a); }
    // Smoothing: the boundary corners are chained (`chains`: runs of corners between points where the boundary
    // forks, or closed loops). Round every corner, the longest window of the chain through it that is a monotone
    // stair (both x and z move one way only, and no corner strays more than STAIR_DEV cells from the chord) is
    // fitted with a straight line and the corner is projected onto it. A model turned by any angle then gets
    // straight walls, not just at 45 degrees (runs of one-cell steps) as before; real corners, notches and
    // axis-aligned edges are not stairs and stay where they are.
    const corners = new Map();
    for (const e of bedges) { corners.set(vkey(e.a), e.a); corners.set(vkey(e.b), e.b); }
    const pos = new Map(); // corner key -> smoothed [x, z] in cell units, only for stair corners
    const dir = new Map(); // corner key -> unit direction of the fitted line, to light the wall properly
    const used = new Set();
    // the edge between two corners a cell apart: the lower one, and whether it runs along x or z
    const ekey = (u, v) => { const a = vkey(u), b = vkey(v); return a < b ? a * 2 + (b - a > 1 ? 1 : 0) : b * 2 + (a - b > 1 ? 1 : 0); };
    const chains = [];
    const follow = (start, next, closed) => {
      const ch = [start];
      let prev = start, cur = next;
      used.add(ekey(prev, cur));
      for (;;) {
        ch.push(cur);
        const l = adj.get(vkey(cur));
        if (l.length !== 2) break;
        const nx2 = [l[0], l[1]].find((w) => !used.has(ekey(cur, w))) || null;
        if (!nx2) { if (closed) ch.pop(); break; }
        used.add(ekey(cur, nx2));
        prev = cur; cur = nx2;
      }
      return ch;
    };
    yield;
    for (const [k, v] of corners) {
      const l = adj.get(k);
      if (l.length === 2) continue;
      for (const w of l) if (!used.has(ekey(v, w))) chains.push({ ch: follow(v, w, false), closed: false });
    }
    yield;
    for (const [k, v] of corners) {
      const l = adj.get(k);
      if (l.length !== 2) continue;
      for (const w of l) if (!used.has(ekey(v, w))) chains.push({ ch: follow(v, w, true), closed: true });
    }
    yield;
    const KMAX = 20, STAIR_DEV = 1.0;
    let done = 0;
    for (const { ch, closed } of chains) {
      const n = ch.length;
      if (n < 5) continue;
      // how far on from each corner the chain keeps to one way in x and one in z, as every stair does: up to that corner
      // a window can be valid, past it none is
      const lim = n + 2 * KMAX + 2, far = new Int32Array(lim);
      {
        let px = 1e9, nxl = 1e9, pz = 1e9, nzl = 1e9; // the nearest step from here on that goes +x, -x, +z, -z
        for (let q = lim - 1; q >= 0; q--) {
          const i = q - KMAX;
          if (!closed && (i < 0 || i >= n - 1)) { far[q] = i; continue; }
          const u = closed ? ch[((i % n) + n) % n] : ch[i], w = closed ? ch[(((i + 1) % n) + n) % n] : ch[i + 1];
          if (w[0] > u[0]) px = i; else if (w[0] < u[0]) nxl = i;
          if (w[1] > u[1]) pz = i; else if (w[1] < u[1]) nzl = i;
          // the first step of the second way ends the run
          far[q] = Math.min(Math.max(px, nxl), Math.max(pz, nzl));
        }
      }
      const P = (i) => (closed ? ch[((i % n) + n) % n] : ch[i]);
      // the same window is asked for by every corner inside it (up to 40 of them): answer each once
      const seen = new Uint8Array((n + 2 * KMAX + 2) * 64); // 0 not asked, 1 valid, 2 not; by start and length (a Map here was most of the cost)
      const valid = (i0, i1) => {
        const key = (i0 + KMAX) * 64 + (i1 - i0);
        let v = seen[key];
        if (v === 0) { v = validWindow(i0, i1) ? 1 : 2; seen[key] = v; }
        return v === 1;
      };
      const validWindow = (i0, i1) => {
        if (i1 - i0 < 4 || i1 > far[i0 + KMAX] || (closed && i1 - i0 >= n)) return false;
        const A = P(i0), B = P(i1);
        const dx = B[0] - A[0], dz = B[1] - A[1];
        if (dx === 0 || dz === 0) return false;
        const len = Math.hypot(dx, dz);
        for (let i = i0 + 1; i < i1; i++) {
          const u = P(i);
          if (Math.abs((u[0] - A[0]) * dz - (u[1] - A[1]) * dx) / len > STAIR_DEV) return false;
        }
        return true;
      };
      for (let i = 0; i < n; i++) {
        if (++done % SOME === 0) yield;
        let best = null;
        for (let a = 0; a <= KMAX; a++) {
          if (!closed && i - a < 0) break;
          let b = Math.min(KMAX, closed ? n - 1 - a : n - 1 - i);
          if (!closed && i + b > n - 1) b = n - 1 - i;
          for (; b >= 0; b--) {
            if (valid(i - a, i + b)) { if (!best || a + b > best.a + best.b) best = { a, b }; break; }
          }
        }
        if (!best) continue;
        // least-squares line through the window (principal axis), the corner projected onto it
        let mx = 0, mz = 0, m = 0;
        for (let q = i - best.a; q <= i + best.b; q++) { const u = P(q); mx += u[0]; mz += u[1]; m++; }
        mx /= m; mz /= m;
        let sxx = 0, szz = 0, sxz = 0;
        for (let q = i - best.a; q <= i + best.b; q++) { const u = P(q); sxx += (u[0] - mx) ** 2; szz += (u[1] - mz) ** 2; sxz += (u[0] - mx) * (u[1] - mz); }
        const th = 0.5 * Math.atan2(2 * sxz, sxx - szz), tx = Math.cos(th), tz = Math.sin(th);
        const c = P(i), t = (c[0] - mx) * tx + (c[1] - mz) * tz;
        const key = vkey(c);
        pos.set(key, [mx + t * tx, mz + t * tz]);
        dir.set(key, [tx, tz]);
      }
    }
    // Each corner stands IN behind the model's own edge, found along the outward direction there (the fitted line's, or
    // the mean of its cell edges'). One place per corner: walls that meet there share it and leave no slit between them,
    // and none of them comes out in front of the model.
    const outward = new Map(); // corner key -> sum of the directions out of its cell edges
    for (const e of bedges) {
      for (const c of [e.a, e.b]) {
        const k = vkey(c), o = outward.get(k) || [0, 0];
        o[0] += e.di; o[1] += e.dj;
        outward.set(k, o);
      }
    }
    yield;
    const placed = new Map();
    const at = (c) => {
      const k = vkey(c);
      let out = placed.get(k);
      if (out) return out;
      const q = pos.get(k) || c, t = dir.get(k), o = outward.get(k);
      const x = r.x0 + q[0] * CELL, z = r.z0 + q[1] * CELL;
      let ox = o[0], oz = o[1];
      if (t) { const sgn = -t[1] * ox + t[0] * oz < 0 ? -1 : 1; ox = -t[1] * sgn; oz = t[0] * sgn; }
      const l = Math.hypot(ox, oz);
      if (l < 1e-6) out = [x, z];
      else {
        ox /= l; oz /= l;
        const d = edgeAlong(r, x, z, ox, oz);
        const m = (d === null ? 0 : d) - IN * (!t && o[0] && o[1] ? Math.SQRT2 : 1);
        out = [x + ox * m, z + oz * m];
      }
      placed.set(k, out);
      return out;
    };
    // Along a wall the floor the cells report jumps where the stair raster catches a second tread (0.3 m
    // higher): those cells made blocks standing above their neighbours. A wall keeps to the lowest floor
    // within 3 edges of it, as long as that is a riser's height lower, never a different level.
    const byEdge = new Map();
    for (const e of bedges) byEdge.set(ekey(e.a, e.b), e);
    for (const { ch, closed } of chains) {
      const n = ch.length, m = closed ? n : n - 1;
      const es = [];
      for (let q = 0; q < m; q++) es.push(byEdge.get(ekey(ch[q], ch[(q + 1) % n])));
      const fs = es.map((e) => (e ? floor(e.i, e.j) : 0));
      for (let q = 0; q < m; q++) {
        if (!es[q]) continue;
        let lo = fs[q];
        for (let d = -3; d <= 3; d++) {
          const w = closed ? ((q + d) % m + m) % m : q + d;
          if (w < 0 || w >= m || !es[w]) continue;
          if (fs[w] < lo && fs[q] - fs[w] <= 0.5) lo = fs[w];
        }
        es[q].fw = lo;
      }
    }
    yield;
    for (const e of bedges) {
      if (++done % SOME === 0) yield;
      const { i, j, di, dj } = e;
      const f = e.fw !== undefined ? e.fw : floor(i, j);
      const [ax, az] = at(e.a), [bx, bz] = at(e.b);
      // outward normal: that of the fitted line where the edge was smoothed (a wall turned off the grid is
      // lit as one flat face, not as strips alternately facing x and z), else the cell edge's own
      let ox = di, oz = dj;
      const dA = dir.get(vkey(e.a)), dB = dir.get(vkey(e.b));
      if (dA && dB) {
        let nxl = -(dA[1] + dB[1]), nzl = dA[0] + dB[0];
        const l = Math.hypot(nxl, nzl);
        if (l > 1e-6) { nxl /= l; nzl /= l; if (nxl * di + nzl * dj < 0) { nxl = -nxl; nzl = -nzl; } ox = nxl; oz = nzl; }
      }
      const ga = terrain.heightAt(ax, az), gb = terrain.heightAt(bx, bz);
      // a lip only where the ground stands clearly above the floor; a few cm of difference would show as a
      // stepped strip along a model turned off the grid (the Arch of Severus)
      emit('wall', ax, az, bx, bz, Math.min(ga, gb) - DEPTH, Math.min(ga, gb) - DEPTH,
        ga > f + TOL ? ga + LIP : Math.max(f, ga), gb > f + TOL ? gb + LIP : Math.max(f, gb), ox, oz, f, ga, gb);
    }
    return { y0 };
  }

  const DEBUG = /[?&]gaps/.test(window.location.search);

  // `walls` chains and smooths the whole footprint boundary; a chunk with a landmark in it is built again at every
  // level of detail and whenever it streams back in, and that cost 3.5 s over the far chunks of one pass of the plan
  // (about 3 ms a chunk, up to 250 ms for the big ones). The segments depend only on the footprint and the ground,
  // so they are worked out once per landmark and replayed.
  const wallCache = new WeakMap();
  const capCache = new WeakMap(); // raster -> [[floor height in 5 cm, rects]], with `rim`: [x, z, floor height] of the cells on the edge
  /** The wall segments of `rec`, from the cache or worked out in steps: a generator that returns their list. */
  function* wallsOnceSteps(rec, terrain, r) {
    let hit = wallCache.get(rec);
    if (!hit || hit.raster !== r || hit.terrain !== terrain) {
      const list = [];
      yield* wallSteps(rec, terrain, (...a) => list.push(a));
      hit = { raster: r, terrain, list };
      wallCache.set(rec, hit);
    }
    return hit.list;
  }

  /**
   * The caps of raster `r`, kept with it: a generator that yields every PART cells and returns them. Caps do not depend on
   * the ground.
   */
  function* capsSteps(r) {
    let caps = capCache.get(r);
    if (caps) return caps;
    caps = [];
    // A cap lies under the lowest floor in its own cell and the eight round it: on a model turned off the grid a
    // cell half on a kerb or a step would otherwise stand out past that edge as a tooth over the floor below.
    // A neighbour more than COVER_TOP lower is a pit, not a step, and does not count.
    // A cell on the footprint's edge runs up to half a cell past the model. At floor height that part would stand
    // out of the model's wall as a row of teeth, so those cells are kept apart (`rim`) and laid on the ground.
    const { nx, nz, top } = r, low = lowOf(r), rim = [], NOT = -32768;
    const capY = (k, i, j) => {
      const y = low[k];
      let m = y;
      for (let b = j > 0 ? j - 1 : 0; b <= j + 1 && b < nz; b++) {
        for (let a = i > 0 ? i - 1 : 0; a <= i + 1 && a < nx; a++) {
          const v = low[b * nx + a];
          if (v < m && v >= y - COVER_TOP) m = v;
        }
      }
      return m;
    };
    // The inner cells of one height (in 5 cm) are merged into rectangles as `rects` does it, all heights in one pass.
    const byHeight = new Map(); // height -> { list, open: "i0,i1" -> index of the rectangle that ended in row `row` }
    const line = new Int16Array(nx);
    for (let j = 0, n = 0; j < nz; j++) {
      if ((n += nx) > PART) { n = 0; yield; }
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        line[i] = NOT;
        if (top[k] !== top[k]) continue;
        const y = Math.fround(capY(k, i, j));
        if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1 || top[k - 1] !== top[k - 1] || top[k + 1] !== top[k + 1]
          || top[k - nx] !== top[k - nx] || top[k - nx - 1] !== top[k - nx - 1] || top[k - nx + 1] !== top[k - nx + 1]
          || top[k + nx] !== top[k + nx] || top[k + nx - 1] !== top[k + nx - 1] || top[k + nx + 1] !== top[k + nx + 1]) rim.push([r.x0 + i * CELL, r.z0 + j * CELL, y]);
        else line[i] = Math.round(y / 0.05);
      }
      for (let i = 0; i < nx;) {
        const q = line[i], i0 = i;
        i++;
        if (q === NOT) continue;
        while (i < nx && line[i] === q) i++;
        let h = byHeight.get(q);
        if (!h) byHeight.set(q, (h = { list: [], row: j, open: new Map(), next: new Map() }));
        if (h.row !== j) { // the runs of the row before, if it had any
          h.open = h.row === j - 1 ? h.next : new Map();
          h.next = new Map();
          h.row = j;
        }
        const key = i0 * 65536 + i;
        let at = h.open.get(key);
        if (at === undefined) {
          at = h.list.length;
          h.list.push([r.x0 + i0 * CELL, r.z0 + j * CELL, r.x0 + i * CELL, r.z0 + (j + 1) * CELL]);
        } else h.list[at][3] = r.z0 + (j + 1) * CELL;
        h.next.set(key, at);
      }
    }
    for (const [q, h] of byHeight) caps.push([q, h.list]);
    caps.rim = rim;
    capCache.set(r, caps);
    return caps;
  }

  /**
   * Does the work `draw` would do for `rec` (footprint raster, caps, wall segments) ahead of time, a few milliseconds a step:
   * the Circus Maximus covers a million cells. A generator; it returns true if the model has a footprint.
   */
  function* prepareSteps(rec, terrain) {
    const r = rasterOf(rec);
    if (!r) return false;
    yield;
    yield* lowSteps(r);
    yield* capsSteps(r);
    yield;
    yield* wallsOnceSteps(rec, terrain, r);
    return true;
  }

  /**
   * The paving round a landmark (world/surrounds.js) at a cell's corners `c`: { key, lift } or null. It is clipped to the
   * 0.5 m cells of the footprint, so between it and the model's real edge the cells on the edge carry it on.
   */
  function pavingAt(terrain, c) {
    const S = Rome.surrounds, src = terrain.plan && terrain.plan.derivedSources && terrain.plan.derivedSources.surrounds;
    if (!S || !src || !src.paving) return null;
    for (const [x, z] of c) {
      const cell = src.paving.get(S.cellKey(Math.floor(x / S.CELL), Math.floor(z / S.CELL)));
      if (cell) return { key: cell.key, lift: S.liftOf(cell.key) };
    }
    return null;
  }

  /** Convex polygon `q` ([x, z] points) cut by the line through (ax, az) square to (ox, oz): [the part on that side, the rest]. */
  function splitAt(q, ax, az, ox, oz) {
    const out = [], rest = [];
    q.forEach((p, k) => {
      const r = q[(k + 1) % q.length], f = (p[0] - ax) * ox + (p[1] - az) * oz, g = (r[0] - ax) * ox + (r[1] - az) * oz;
      (f >= 0 ? out : rest).push(p);
      if (f >= 0 !== g >= 0) { const t = f / (f - g), m = [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]; out.push(m); rest.push(m); }
    });
    return [out, rest];
  }

  /**
   * Draws the foundation of landmark `rec` into mesh builder `mb`: caps under the footprint, walls round it, in the colour
   * `base`; `surf(key)`, if given, is the palette, for the cells that carry on the paving beside them.
   */
  function draw(mb, rec, terrain, base, grade, surf) {
    run(drawSteps(mb, rec, terrain, base, grade, surf));
  }

  /** `draw` in steps of a few milliseconds: a generator. */
  function* drawSteps(mb, rec, terrain, base, grade, surf) {
    yield* prepareSteps(rec, terrain);
    const r = rasterOf(rec);
    if (!r) return;
    const y0 = terrain.heightAt(rec.position[0], rec.position[1]);
    const square = squareUnder(rec, terrain);
    const paved = square ? (x, z) => Rome.geom.pointInRing(x, z, square) : () => false; // the square's own paving closes the ground here
    // caps: rectangles of equal floor height (to 5 cm), worked out once per footprint (they do not depend on the ground)
    const caps = yield* capsSteps(r);
    // (a model with rooms under its floors, `ownFloor`, has them all itself: there a cap would jut out over the room or court below)
    for (const [hq, list] of rec.ownFloor ? [] : caps) {
      const y = y0 + hq * 0.05 - SINK;
      for (const [x0, z0, x1, z1] of list) {
        if (paved(x0, z0) && paved(x1, z0) && paved(x1, z1) && paved(x0, z1)) continue;
        mb.tri([x0, y, z0], [x1, y, z1], [x1, y, z0], 0, 1, 0, base, grade);
        mb.tri([x0, y, z0], [x0, y, z1], [x1, y, z1], 0, 1, 0, base, grade);
      }
    }
    const Hm = (x, z) => (terrain.meshHeightAt ? terrain.meshHeightAt(x, z) : terrain.heightAt(x, z));
    const H = (x, z) => Math.min(Hm(x, z), terrain.heightAt(x, z));
    const beside = squaresBeside(r, terrain);
    let done = 0;
    const segments = yield* wallsOnceSteps(rec, terrain, r);
    const kept = terrain.plan && Rome.streetlife ? Rome.streetlife.forumTest(terrain.plan) : () => false; // the Forum Romanum and close to it stay as they are
    let byBucket = null; // the wall segments by squares of WALL_BUCKET metres, made when a cell first asks
    const wallsAt = (x, z) => {
      if (!byBucket) {
        byBucket = new Map();
        for (const w of segments) {
          const i1 = Math.floor(Math.max(w[1], w[3]) / WALL_BUCKET), j1 = Math.floor(Math.max(w[2], w[4]) / WALL_BUCKET);
          for (let i = Math.floor(Math.min(w[1], w[3]) / WALL_BUCKET) - 1; i <= i1; i++) {
            for (let j = Math.floor(Math.min(w[2], w[4]) / WALL_BUCKET) - 1; j <= j1; j++) {
              const k = i + ',' + j;
              if (byBucket.has(k)) byBucket.get(k).push(w); else byBucket.set(k, [w]);
            }
          }
        }
      }
      return byBucket.get(Math.floor(x / WALL_BUCKET) + ',' + Math.floor(z / WALL_BUCKET)) || [];
    };
    const fan = (q, h, look) => {
      const v = q.map(([x, z]) => [x, h(x, z), z]);
      for (let k = 1; k + 1 < v.length; k++) mb.tri(v[0], v[k + 1], v[k], 0, 1, 0, look, grade);
    };
    for (const [x0, z0, capY] of caps.rim) {
      if (++done % SOME === 0) yield;
      const x1 = x0 + CELL, z1 = z0 + CELL, y = y0 + capY - SINK;
      if (paved(x0, z0) && paved(x1, z0) && paved(x1, z1) && paved(x0, z1)) continue;
      const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      // beside a paved square the ground here is still at the building's own level, and the paving runs on under the edge
      const sq = beside.find((q) => c.some(([x, z]) => Rome.geom.pointInRing(x, z, q.ring)));
      const pv = sq ? null : pavingAt(terrain, c);
      const g = c.map(([x, z]) => [x, Math.min(y, sq ? sq.level - RIM_SINK : pv ? Hm(x, z) + pv.lift : H(x, z) - RIM_SINK), z]);
      const own = pv ? pv.key : rec.clearMargin === 0 ? 'trampled' : null; // a house among the others stands on its lane's worn ground
      const look = own && surf && !DEBUG ? surf(own) : base;
      if (pv && pv.key !== 'travertine_paving' && c.some(([x, z]) => Hm(x, z) + pv.lift > y + RIM_RISE) && !kept(x0, z0)) {
        // paving that stands higher than the model's own floor runs on to the line of its wall, not to the steps of the cells
        let inner = c;
        for (const [, ax, az, bx, bz, , , , , ox, oz] of wallsAt(x0, z0)) {
          if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
          const [out, rest] = splitAt(inner, ax, az, ox, oz);
          fan(out, (x, z) => Hm(x, z) + pv.lift, look);
          inner = rest;
        }
        if (inner !== c) { fan(inner, () => y, base); continue; }
      }
      mb.tri(g[0], g[2], g[1], 0, 1, 0, look, grade);
      mb.tri(g[0], g[3], g[2], 0, 1, 0, look, grade);
    }
    for (const segment of segments) {
      const [kind, ax, az, bx, bz, bya, byb, , , ox, oz, f, ga, gb] = segment;
      let [, , , , , , , tya, tyb] = segment;
      if (++done % SOME === 0) yield;
      if (paved(ax, az) && paved(bx, bz)) continue;
      // A model with its own skirt (`ownSkirt`) shows its own wall over lower ground. The stepped cell edge
      // would stand out of that wall as vertical strips with a ragged foot, so there only a seam is drawn,
      // up to the ground line, to close the cut edge of the ground.
      if (rec.ownSkirt && kind === 'wall' && Math.max(ga, gb) < f - OWN_MIN) {
        const Hm = terrain.meshHeightAt ? (x, z) => Math.min(terrain.meshHeightAt(x, z), terrain.heightAt(x, z)) : (x, z) => terrain.heightAt(x, z);
        tya = Hm(ax, az) - 1.0; tyb = Hm(bx, bz) - 1.0;
      }
      // the outer face over the ground; the inner one too where the wall retains higher ground
      for (const sgn of (kind === 'wall' && Math.max(tya, tyb) <= f + 1e-6) ? [1] : [1, -1]) {
        const n = [ox * sgn, 0, oz * sgn];
        const A = [ax, bya, az], B = [bx, byb, bz], Bt = [bx, tyb, bz], At = [ax, tya, az];
        mb.tri(A, B, Bt, n[0], 0, n[2], base, grade);
        mb.tri(A, Bt, At, n[0], 0, n[2], base, grade);
      }
    }
  }

  /**
   * Counts the footprint edges that show a gap without the foundation: the
   * floor above the ground outside by more than TOL (sky under the edge), or
   * the ground above the floor by more than TOL (the cut edge of the ground
   * stands open). `closed` is how many of those the walls close (all, unless
   * a wall were shorter than the gap). Returns { models, edges, gaps, closed, list }.
   */
  function scan(plan, terrain) {
    const res = { models: 0, edges: 0, gaps: 0, floating: 0, exposed: 0, closed: 0, list: [] };
    for (const rec of plan.records('landmarks')) {
      const r = rasterOf(rec);
      if (!r) continue;
      res.models++;
      let gaps = 0, floating = 0, exposed = 0, closed = 0, edges = 0, worst = 0, at = null;
      walls(rec, terrain, (kind, ax, az, bx, bz, bya, byb, tya, tyb, ox, oz, f, ga, gb) => {
        if (kind !== 'wall') return;
        edges++;
        const below = Math.max(f - ga, f - gb), above = Math.max(ga - f, gb - f);
        if (below <= TOL && above <= TOL) return;
        gaps++;
        if (below > above) floating++; else exposed++;
        if (Math.max(below, above) > worst) { worst = Math.max(below, above); at = [Math.round((ax + bx) / 2), Math.round((az + bz) / 2)]; }
        // the wall covers the gap when it spans the ground and the floor
        if (bya <= Math.min(ga, gb) && byb <= Math.min(ga, gb) && tya >= Math.max(f, ga) && tyb >= Math.max(f, gb)) closed++;
      });
      res.edges += edges; res.gaps += gaps; res.floating += floating; res.exposed += exposed; res.closed += closed;
      if (gaps) res.list.push({ id: rec.id, name: rec.name || '', edges, gaps, floating, exposed, closed, worst: +worst.toFixed(1), at });
    }
    return res;
  }


  const shadowCache = new Map();
  /**
   * The plan-view shadow of landmark `rec`'s model, as rectangles [x0, z0, x1, z1] (world metres): every cell with
   * any surface of the model over it, at any height (floors above COVER_TOP, roofs, galleries, columns). `cover`
   * keeps only the faces near the origin (the ground the terrain must hide), so a hall on a podium 1.5 m high is
   * covered by its lowest step alone. Nothing is hidden or levelled by this: the vegetation uses it to keep trees
   * out of roofed halls and paved courts. A court the model leaves without a floor stays free.
   */
  function shadow(rec) {
    const model = Rome.models && Rome.models.get(rec.modelId);
    if (!model || !model.L0 || !Array.isArray(rec.position)) return [];
    const key = rec.id + '|' + rec.modelId + '|' + rec.position + '|' + (rec.headingDeg || 0);
    if (shadowCache.has(key)) return shadowCache.get(key);
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    const [x, z] = rec.position;
    let corners = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const part of model.L0) corners += part.indices.length;
    const at = new Float64Array(corners * 2); // x and z of the corners, six numbers a triangle
    let n = 0;
    for (const part of model.L0) {
      const p = part.positions, ix = part.indices;
      for (let k = 0; k < ix.length; k++) {
        const i = ix[k] * 3, wx = x + p[i] * c - p[i + 2] * s, wz = z + p[i] * s + p[i + 2] * c;
        at[n++] = wx; at[n++] = wz;
        if (wx < x0) x0 = wx; if (wx > x1) x1 = wx; if (wz < z0) z0 = wz; if (wz > z1) z1 = wz;
      }
    }
    let out = [];
    if (corners) {
      const C = SHADOW_CELL;
      x0 = Math.floor(x0 / C) * C; z0 = Math.floor(z0 / C) * C;
      const nx = Math.ceil((x1 - x0) / C) + 1, nz = Math.ceil((z1 - z0) / C) + 1;
      const mask = new Uint8Array(nx * nz);
      for (let t = 0; t < n; t += 6) {
        const ax = at[t], az = at[t + 1], bx = at[t + 2], bz = at[t + 3], dx = at[t + 4], dz = at[t + 5];
        const u1 = bz - dz, v1 = dx - bx, u2 = dz - az, v2 = ax - dx, den = u1 * v2 + v1 * (az - dz);
        if (Math.abs(den) < 1e-9) continue; // edge-on: a wall's thickness is not a shadow
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx, dx) - x0) / C - 0.5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, dx) - x0) / C - 0.5));
        const j0 = Math.max(0, Math.floor((Math.min(az, bz, dz) - z0) / C - 0.5)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, dz) - z0) / C - 0.5));
        for (let j = j0; j <= j1; j++) {
          const pz = z0 + (j + 0.5) * C - dz, w1 = v1 * pz, w2 = v2 * pz;
          for (let i = i0; i <= i1; i++) {
            const px = x0 + (i + 0.5) * C - dx, l1 = (u1 * px + w1) / den, l2 = (u2 * px + w2) / den;
            if (l1 < -1e-6 || l2 < -1e-6 || 1 - l1 - l2 < -1e-6) continue;
            mask[j * nx + i] = 1;
          }
        }
      }
      out = rects({ x0, z0, nx, nz }, (k) => mask[k] === 1, C);
    }
    shadowCache.set(key, out);
    return out;
  }

  Rome.foundations = { CELL, COVER_TOP, rasterOf, reach, cover, openings, shadow, draw, drawSteps, prepareSteps, scan, walls, debug: DEBUG };
})(window.Rome);
