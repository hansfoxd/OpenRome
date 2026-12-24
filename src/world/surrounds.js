/**
 * Landmark surrounds: the ground round a modelled landmark that no street
 * runs beside, which the street-edge fill never reaches. Derived from the landmark's footprint (world/foundations.js),
 * the streets and the density regions (plan/regions.js); nothing is stored. Registered as a 'late' derived
 * source (plan/derived.js), so it can keep off the fill's floors. Everything is grade D.
 *
 *  apron      a paved band round the footprint, `ring` wide by region (travertine where busy, worn basalt where not)
 *  forecourt  a paved rectangle at the entrance this system assumes: the footprint's edge nearest a street, `paths` of them by
 *             region; none for a monument (`Rome.occupancy.setting`), whose model has its own steps and doors. There are no footpaths: those are roads of kind `footpath`, drawn by hand (K01g)
 *  props      along the apron by region: benches, amphorae, crates, barrels, and in busy regions stalls and carts;
 *             none on the way in to a door (the landmark's `approach`);
 *             round a monument benches only
 *  markets    in medium and high regions, a stall and goods, or a bench, square to the wall, on the open ground
 *             within `open` metres of the apron; none round a monument
 *
 * Paving is laid in 2 m cells at ground height + LIFT with a skirt on free edges; a cell is left out wherever
 * any corner touches something else that stands on the ground (world/occupancy.js: roads, other landmarks,
 * footprints, water, aqueducts, walls, gates) or the fill's floors, or the ground is steep. Entrances are a guess
 * (no model declares its doors yet): the footprint cell nearest each street.
 * A drawable is as in world/edgefill.js: a triangle { v, n, k, owner } or a model part { m, p, o, ax, ay, s, solid, owner }.
 */
(function (Rome) {
  'use strict';

  const CELL = 2; // m, paving cell
  const LIFT = 0.12; // floor above the ground it lies on
  const WAY_CLEAR = 1.8; // m, each side of the way in to a door: half a bench and room to pass
  const SKIRT = 0.35;
  const STEEP = 1.2; // m of ground height across one cell above which no paving is laid
  const APRON_STEEP = 4; // m: the same limit for the apron itself, which is draped on the ground; the bank a levelled monument stands on is paved up to its foot, not left as a ragged gap in 2 m steps
  const MAX_PATH = 160; // m, farthest street an entrance looks towards
  const SEARCH = 12; // m, how far the apron is searched from the footprint
  const BLOCK = 16; // m, cell of the blocker index
  const SUBS = 8; // pieces per side of a paving cell where it is cut by an outline (0.25 m: the edge of the apron on a rotated footprint no longer shows its steps)
  const SOFT = 2, BLUR = 3; // the outer edge of the paving is a smooth line through squares of SOFT pieces, over BLUR pieces to either side
  const FORUM_RING = 14; // m, apron of a temple beside a travertine square: the square's paving runs on round it
  const FLOOR_LIFT = 0.03; // the Forum's slab floor lies level with the square (world/squares.js TOP), not 0.12 above the ground
  const FORUM_FLOOR = 36; // m, round a travertine square every free bit of ground is paved the same, rank 0 (under every apron); streets are flush as far out (plan/cityplan.js)
  const FLOOR_RISE = 2.5; // m above the square's level beyond which the Forum's slab floor is not laid
  const FORUM_NEAR = 45; // m, how close to such a square a temple's marker lies for that
  const KIT = 'K19_street_clutter';
  const UP = [0, 1, 0];
  const SNAP = Rome.surfaces ? Rome.surfaces.SNAP : 3; // m, the widest strip the apron closes between it and its neighbours
  const FAN = [-0.15, 0, 0.15]; // radians either side of straight out from the wall: the rays that look for a neighbour
  const isPoint = (p) => Rome.schema.isPoint(p);
  const WHOLE = true, TAKEN = 0, OUT = 1, PAVED = 2; // a cell of paving, and the pieces of one that is cut (`evalCell`)

  const WORDS = {
    apron: ['Monument apron', 'open space', 'Paving round the foot of a monument.'],
    forecourt: ['Forecourt', 'open space', 'A paved forecourt at the entrance this system assumes.'],
    props: ['Street furniture', 'street', 'Benches, jars and crates round a monument.'],
    market: ['Market stalls', 'building', 'A few stalls and goods on open ground near a monument.'],
  };

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function polyArea(q) {
    let a = 0;
    for (let i = 0; i < q.length; i++) a += q[i][0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * q[i][1];
    return Math.abs(a) / 2;
  }

  /** Distance from (x, z) to the outline of a ring. */
  function ringDistance(x, z, r) {
    if (Rome.geom.pointInRing(x, z, r)) return 0;
    let best = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return best;
  }

  /** True when landmark `host` is a temple (Templum, Aedes) whose position lies within FORUM_NEAR of a travertine square. */
  function forumTemple(host, squares) {
    const lm = host.record;
    if (host.kind !== 'landmarks' || !/^(Templum|Aedes)\b/.test(lm.name || '') || !isPoint(lm.position)) return false;
    const [x, z] = lm.position;
    return squares.some((r) => {
      if (Rome.geom.pointInRing(x, z, r)) return true;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) <= FORUM_NEAR) return true;
      }
      return false;
    });
  }

  // ------------------------------------------------------------------ what is in the way
  /** Is (x, z) inside entry `e` of the blocker index? */
  function within(e, x, z) {
    if (!(x >= e.x0 && x <= e.x1 && z >= e.z0 && z <= e.z1)) return false;
    if (e.sides) { // as `pointInRing`, over the sides that count here
      const s = e.sides;
      let inside = false;
      for (let i = 0; i < s.length; i += 4) if (s[i + 1] > z !== s[i + 3] > z && x < ((s[i + 2] - s[i]) * (z - s[i + 1])) / (s[i + 3] - s[i + 1]) + s[i]) inside = !inside;
      return inside;
    }
    return !e.ring || Rome.geom.pointInRing(x, z, e.ring);
  }

  const LONG = 8; // points of an outline from which `clipped` pays

  /**
   * Entry `e` for points in the box (x0, z0)-(x1, z1) alone: of a long outline (a street's junction, a square: hundreds of
   * points) only the sides that a ray from such a point towards +x can cross. The answers are the same.
   */
  function clipped(e, x0, z0, x1, z1) {
    if (!e.ring || e.ring.length <= LONG) return e;
    const sides = [], ring = e.ring;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > z1 && b[1] > z1) || (a[1] <= z0 && b[1] <= z0) || (a[0] < x0 && b[0] < x0)) continue;
      sides.push(a[0], a[1], b[0], b[1]);
    }
    return { ring, sides, x0: e.x0, z0: e.z0, x1: e.x1, z1: e.z1, rec: e.rec, cover: e.cover };
  }

  /** Is (x, z) inside one of the entries `list` (`blockers.near`)? `solid` as for `blockers.hit`. */
  function hitIn(list, x, z, solid) {
    for (let k = 0; k < list.length; k++) {
      const e = list[k];
      if (!(solid && e.cover) && within(e, x, z)) return true;
    }
    return false;
  }

  /** A grid over every shape that stands on the ground and the fill's floors; `hit(x, z)` is true inside one. */
  function blockers(plan) {
    const grid = new Map();
    const add = (box, e) => {
      for (let i = Math.floor(box[0] / BLOCK); i <= Math.floor(box[2] / BLOCK); i++) {
        for (let j = Math.floor(box[1] / BLOCK); j <= Math.floor(box[3] / BLOCK); j++) {
          const k = cellKey(i, j), list = grid.get(k);
          if (list) list.push(e); else grid.set(k, [e]);
        }
      }
    };
    const ring = (r, rec) => {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      add([x0, z0, x1, z1], { ring: r, x0, z0, x1, z1, rec, cover });
    };
    let cover = true;
    for (const s of Rome.occupancy.shapes(plan)) {
      cover = !!s.cover;
      if (s.rect) add(s.rect, { ring: null, x0: s.rect[0], z0: s.rect[1], x1: s.rect[2], z1: s.rect[3], rec: s.record, cover });
      else ring(s.ring, s.record);
    }
    cover = true;
    if (plan.fill) for (const r of plan.fill.cover) ring(r);
    return {
      /**
       * True inside a shape; shapes of record `skip` (the building whose ground this is) are ignored. `solid`: only
       * the shapes the terrain is not cut under (water, walls, aqueducts, gates), whose outline the paving keeps off
       * by whole pieces; the others' outlines it is clipped to exactly.
       */
      hit(x, z, skip, solid) {
        const list = grid.get(cellKey(Math.floor(x / BLOCK), Math.floor(z / BLOCK)));
        if (!list) return false;
        for (let k = 0; k < list.length; k++) {
          const e = list[k];
          if (!(skip && e.rec === skip) && !(solid && e.cover) && within(e, x, z)) return true;
        }
        return false;
      },
      /** The shapes whose box meets this one, but for those of `skip`: for many questions about one small place, put to `hitIn`. */
      near(x0, z0, x1, z1, skip) {
        const out = [];
        for (let i = Math.floor(x0 / BLOCK); i <= Math.floor(x1 / BLOCK); i++) {
          for (let j = Math.floor(z0 / BLOCK); j <= Math.floor(z1 / BLOCK); j++) {
            const list = grid.get(cellKey(i, j));
            if (list) for (let k = 0; k < list.length; k++) { const e = list[k]; if (e.x0 <= x1 && e.x1 >= x0 && e.z0 <= z1 && e.z1 >= z0 && !(skip && e.rec === skip)) out.push(clipped(e, x0, z0, x1, z1)); }
          }
        }
        return out;
      },
    };
  }

  // ------------------------------------------------------------------ one landmark's footprint
  // A cell is a small integer (i, j each within 8192), not a string: the cached rasters of the big monuments held 114 MB as strings.
  const cellKey = (i, j) => (i + 8192) * 16384 + (j + 8192);
  /** { covered: the 1 m cells of it (iterates over their `cellKey`s; `has(key)`), edge: [[x, z]] centres of footprint cells with free neighbours, box } or null. */
  const fpCache = new Map(); // record -> { sig, fp }: the raster is the costly part, and a record rarely changes
  function footprint(host) {
    const rec = host.record;
    const sig = host.ring ? host.ring.map((p) => p[0] + ',' + p[1]).join(' ') : [rec.position, rec.headingDeg, rec.modelId].join('|');
    const hit = fpCache.get(rec);
    if (hit && hit.sig === sig) return hit.fp;
    const fp = rasterFootprint(host);
    fpCache.set(rec, { sig, fp });
    return fp;
  }

  function rasterFootprint(host) {
    let rects = [];
    if (host.ring) {
      // a footprint record: its polygon, 1 m cells whose centre is inside
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const p of host.ring) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }
      for (let i = Math.floor(a); i <= Math.floor(c); i++) {
        for (let j = Math.floor(b); j <= Math.floor(d); j++) if (Rome.geom.pointInRing(i + 0.5, j + 0.5, host.ring)) rects.push([i, j, i + 1, j + 1]);
      }
    } else rects = Rome.foundations ? Rome.foundations.cover(host.record) : [];
    if (!rects.length) return null;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const r of rects) { x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[2]); z1 = Math.max(z1, r[3]); }
    // one byte a cell, with a rim of free ones: sets of cells held 150 MB for all monuments, and looking things up in them was slow
    const i0 = Math.floor(x0) - 1, j0 = Math.floor(z0) - 1, nx = Math.floor(x1) + 2 - i0, nz = Math.floor(z1) + 2 - j0;
    const mask = new Uint8Array(nx * nz), order = [];
    for (const r of rects) {
      for (let i = Math.floor(r[0]); i <= Math.floor(r[2]); i++) {
        for (let j = Math.floor(r[1]); j <= Math.floor(r[3]); j++) {
          const k = (i - i0) + (j - j0) * nx;
          if (!mask[k] && i + 0.5 >= r[0] && i + 0.5 <= r[2] && j + 0.5 >= r[1] && j + 0.5 <= r[3]) { mask[k] = 1; order.push(k); }
        }
      }
    }
    const edge = []; // in the order the cells were found, on which the seeded choices below depend
    for (const k of order) if (!mask[k + 1] || !mask[k - 1] || !mask[k + nx] || !mask[k - nx]) edge.push([(k % nx) + i0 + 0.5, Math.floor(k / nx) + j0 + 0.5]);
    const covered = {
      has(key) {
        const i = Math.floor(key / 16384) - 8192 - i0, j = (key % 16384) - 8192 - j0;
        return i >= 0 && j >= 0 && i < nx && j < nz && mask[i + j * nx] === 1;
      },
      *[Symbol.iterator]() { for (let k = 0; k < mask.length; k++) if (mask[k]) yield cellKey((k % nx) + i0, Math.floor(k / nx) + j0); },
    };
    // exact inside test: the 0.5 m cells of the model's floor (the terrain is cut under the same ones), or the polygon
    let inside;
    if (host.ring) inside = (x, z) => Rome.geom.pointInRing(x, z, host.ring);
    else {
      const f = Rome.foundations.rasterOf(host.record), C = Rome.foundations.CELL, a = Math.round(f.x0 / C), b = Math.round(f.z0 / C);
      inside = (x, z) => {
        const i = Math.floor(x / C) - a, j = Math.floor(z / C) - b;
        if (i < 0 || j < 0 || i >= f.nx || j >= f.nz) return false;
        const y = f.top[j * f.nx + i];
        return y === y;
      };
    }
    return { covered, edge, box: [x0, z0, x1, z1], inside };
  }

  /**
   * Distance from (x, z) to the nearest edge cell, and the unit vector from it to (x, z). With `max`: null if it is farther than that.
   */
  function nearestEdge(fp, x, z, max) {
    // The edge cells of a big monument number in the thousands and every apron cell around it asks, so they are kept on a
    // grid and the nearest is found ring by ring. The same answer as scanning them all in order: the lowest index wins a tie.
    const g = fp._grid || (fp._grid = edgeGrid(fp)), { CS, nx, nz, start, list, ex, ez } = g;
    const cx = Math.floor(x / CS) - g.i0, cz = Math.floor(z / CS) - g.j0;
    let best = max === undefined ? Infinity : max < 0 ? -1 : max * max, bn = -1;
    const look = (i, j) => {
      const c = i + j * nx;
      for (let k = start[c], end = start[c + 1]; k < end; k++) {
        const n = list[k], dx = ex[n] - x, dz = ez[n] - z, d = dx * dx + dz * dz;
        if (d < best || (d === best && (bn < 0 || n < bn))) { best = d; bn = n; }
      }
    };
    // the first ring that reaches the grid, and the last
    const first = Math.max(0, -cx, cx - nx + 1, -cz, cz - nz + 1), last = Math.max(Math.abs(cx), Math.abs(cx - nx + 1), Math.abs(cz), Math.abs(cz - nz + 1));
    for (let r = first; r <= last; r++) {
      if (best < (r - 1) * CS * (r - 1) * CS && r > 0) break; // nothing in this ring or beyond is nearer
      const i0 = Math.max(0, cx - r), i1 = Math.min(nx - 1, cx + r), j0 = Math.max(0, cz - r), j1 = Math.min(nz - 1, cz + r);
      for (let i = i0; i <= i1; i++) {
        if (i === cx - r || i === cx + r) { for (let j = j0; j <= j1; j++) look(i, j); continue; }
        if (cz - r >= 0) look(i, cz - r);
        if (r && cz + r < nz) look(i, cz + r);
      }
    }
    if (bn < 0) {
      if (max !== undefined) return null;
      best = Infinity;
    }
    return outFrom(x, z, best, bn >= 0 ? ex[bn] : 0, bn >= 0 ? ez[bn] : 0);
  }

  function outFrom(x, z, best, bx, bz) {
    const d = Math.sqrt(best) || 1e-6;
    return { d, n: [(x - bx) / d, (z - bz) / d], at: [bx, bz] };
  }

  /** The edge cells within `r` of (x, z), in order: [x, z, x, z, ...]. For many questions about points near (x, z), put to `nearestOf`. */
  function edgesWithin(fp, x, z, r) {
    const { CS, i0, j0, nx, nz, start, list, ex, ez } = fp._grid, found = [];
    for (let i = Math.max(0, Math.floor((x - r) / CS) - i0), i1 = Math.min(nx - 1, Math.floor((x + r) / CS) - i0); i <= i1; i++) {
      for (let j = Math.max(0, Math.floor((z - r) / CS) - j0), j1 = Math.min(nz - 1, Math.floor((z + r) / CS) - j0); j <= j1; j++) {
        for (let k = start[i + j * nx], end = start[i + j * nx + 1]; k < end; k++) {
          const n = list[k], dx = ex[n] - x, dz = ez[n] - z;
          if (dx * dx + dz * dz <= r * r) found.push(n);
        }
      }
    }
    found.sort((a, b) => a - b);
    const out = new Float64Array(found.length * 2);
    for (let k = 0; k < found.length; k++) { out[k * 2] = ex[found[k]]; out[k * 2 + 1] = ez[found[k]]; }
    return out;
  }

  /** As `nearestEdge`, among the edge cells `by` alone. */
  function nearestOf(by, x, z, max) {
    let best = max * max, bn = -1;
    for (let k = 0; k < by.length; k += 2) {
      const dx = by[k] - x, dz = by[k + 1] - z, d = dx * dx + dz * dz;
      if (d < best || (d === best && bn < 0)) { best = d; bn = k; }
    }
    return bn < 0 ? null : outFrom(x, z, best, by[bn], by[bn + 1]);
  }

  /** The edge cells of a footprint by squares of CS metres: those of square c are list[start[c]] to list[start[c + 1] - 1], in order. */
  function edgeGrid(fp) {
    const CS = 8, n = fp.edge.length, ex = new Float64Array(n), ez = new Float64Array(n);
    let i0 = Infinity, j0 = Infinity, i1 = -Infinity, j1 = -Infinity;
    fp.edge.forEach((e, k) => {
      ex[k] = e[0]; ez[k] = e[1];
      const i = Math.floor(e[0] / CS), j = Math.floor(e[1] / CS);
      i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
    });
    if (!n) i0 = i1 = j0 = j1 = 0;
    const nx = i1 - i0 + 1, nz = j1 - j0 + 1, start = new Int32Array(nx * nz + 1), list = new Int32Array(n);
    const at = (k) => Math.floor(ex[k] / CS) - i0 + (Math.floor(ez[k] / CS) - j0) * nx;
    for (let k = 0; k < n; k++) start[at(k) + 1]++;
    for (let c = 0; c < nx * nz; c++) start[c + 1] += start[c];
    const next = start.slice();
    for (let k = 0; k < n; k++) list[next[at(k)]++] = k;
    return { CS, i0, j0, nx, nz, start, list, ex, ez };
  }

  // ------------------------------------------------------------------ index
  function index(plan, ground) {
    const regions = Rome.regions ? Rome.regions.of(plan) : null;
    const reg = (x, z) => (regions ? regions.at(x, z) : Rome.regions && Rome.regions.UNMAPPED);
    const mod = (x, z, k) => { const r = reg(x, z); return r ? r.mod('surrounds', k) : 1; };
    const level = (x, z) => { const r = reg(x, z); return r ? r.level : 1; };
    const stalls = (x, z) => { const r = reg(x, z); return r ? r.mod('edgefill', 'stalls') : 1; };
    const block = blockers(plan);
    const H = (x, z) => ground.heightAt(x, z);

    const paving = new Map(); // `cellKey` of a 2 m cell -> { key, owner, rank }
    const props = []; // placed props, [x, z] for spacing
    const drawn = []; // { owner, what, items }
    const items = (owner) => {
      let d = drawn.find((e) => e.owner === owner);
      if (!d) drawn.push((d = { owner, items: [] }));
      return d.items;
    };
    const cellOf = (x, z) => cellKey(Math.floor(x / CELL), Math.floor(z / CELL));
    const free = (x, z) => !block.hit(x, z);
    /**
     * True when, looking straight out from the wall (and a fan either side), something other than the building being
     * surrounded stands within `reach` of the outline: the strip left between the apron's edge and it is under SNAP wide,
     * so it is paved. Cast from the wall, not probed round the point, so every piece between the apron and the neighbour
     * qualifies together and the closed strip is solid, with no seam or speckle.
     */
    const sliver = (x, z, d, n, reach, around) => {
      if (!around.length) return false;
      const far = reach - d;
      for (const a of FAN) {
        const c = Math.cos(a), s = Math.sin(a), u = n[0] * c - n[1] * s, v = n[0] * s + n[1] * c, ex = x + u * far, ez = z + v * far;
        for (let k = 0; k < around.length; k++) {
          const e = around[k];
          if ((x < e.x0 && ex < e.x0 - 0.01) || (x > e.x1 && ex > e.x1 + 0.01) || (z < e.z0 && ez < e.z0 - 0.01) || (z > e.z1 && ez > e.z1 + 0.01)) continue; // the ray ends short of it, or leads away
          for (let t = 0.5; d + t <= reach; t += 0.5) if (within(e, x + u * t, z + v * t)) return true;
        }
      }
      return false;
    };
    let curFp = null, curRec = null; // the building whose ground is being laid
    // A 2 m cell is WHOLE when all of it is free, an array of SUBS * SUBS bytes (0.25 m pieces, row by row) when the
    // building's own floor or something else cuts it, or null when none of it is free or the ground is a cliff.
    // The pieces are what makes the apron meet the building's floor exactly and follow other outlines. A piece that is
    // out only because `lim` ends there is OUT, one that something stands on is TAKEN, the others are PAVED: the first kind of edge is
    // drawn smooth, the second is followed exactly (`assemble`).
    const SUB = CELL / SUBS;
    const evalCell = (i, j, lim, steep) => {
      const x = i * CELL, z = j * CELL;
      const h0 = H(x, z), h1 = H(x + CELL, z), h2 = H(x, z + CELL), h3 = H(x + CELL, z + CELL);
      if (Math.max(h0, h1, h2, h3) - Math.min(h0, h1, h2, h3) > (steep || STEEP)) return null;
      // what the terrain's cover (buildings, streets, squares, the fill's floors) leaves of the cell: the paving is
      // clipped to it exactly, so it neither reaches onto those nor leaves a strip of ground short of them
      const quad = [[x, z], [x, z + CELL], [x + CELL, z + CELL], [x + CELL, z]];
      const left = ground.uncovered ? ground.uncovered(quad) : [quad];
      if (!left.length) return null;
      const whole = left.length === 1 && left[0] === quad;
      const here = block.near(x, z, x + CELL, z + CELL, curRec), solid = here.some((e) => !e.cover);
      const clear = (px, pz) => !(curFp && curFp.inside(px, pz)) && !hitIn(here, px, pz);
      if (!lim && whole && clear(x, z) && clear(x + CELL, z) && clear(x, z + CELL) && clear(x + CELL, z + CELL) && clear(x + CELL / 2, z + CELL / 2)) return WHOLE;
      const sub = new Uint8Array(SUBS * SUBS); // TAKEN
      let n = 0;
      for (let b = 0; b < SUBS; b++) {
        for (let a = 0; a < SUBS; a++) {
          const px = x + (a + 0.5) * SUB, pz = z + (b + 0.5) * SUB;
          // a piece touching any water, wall, aqueduct, gate or block outline is left out whole (not just where its centre is)
          const e = SUB / 2 - 0.02;
          let ok = !solid || (!hitIn(here, px, pz, true) && !hitIn(here, px - e, pz - e, true) && !hitIn(here, px + e, pz - e, true) &&
            !hitIn(here, px - e, pz + e, true) && !hitIn(here, px + e, pz + e, true));
          // a piece whose middle is covered still counts when some of it is not: it is clipped to the outline
          if (ok && !clear(px, pz)) {
            const sx = x + a * SUB, sz = z + b * SUB;
            ok = !whole && ground.uncovered([[sx, sz], [sx, sz + SUB], [sx + SUB, sz + SUB], [sx + SUB, sz]]).some((q) => polyArea(q) > 0.01);
          }
          if (!ok) continue;
          ok = !lim || !!lim(px, pz);
          sub[b * SUBS + a] = ok ? PAVED : OUT;
          if (ok) n++;
        }
      }
      if (n === 0) return null;
      if (n === SUBS * SUBS && whole) return WHOLE;
      cutCell = !whole;
      return sub;
    };
    let cutCell = false; // whether the cell `evalCell` returned last is cut by an outline
    // `lim(x, z)`, if given, cuts the cell by a distance from the building (the apron's outer edge, which is then
    // smooth instead of stepped); such a cell is `soft`: the yards (K28) floor it too, under the apron.
    const pave = (i, j, key, owner, rank, lim, steep) => {
      const k = cellKey(i, j), old = paving.get(k);
      if (old && old.rank >= rank) return;
      if (old) { old.key = key; old.owner = owner; old.rank = rank; return; }
      const sub = evalCell(i, j, lim, steep);
      if (sub === null) return;
      paving.set(k, { i, j, key, owner, rank, sub, cut: sub !== WHOLE && cutCell, soft: !!lim && sub !== WHOLE });
    };

    const model = (owner, part, o, ax, solid) => items(owner).push({ m: KIT, p: part, o, ax, ay: [ax[1], -ax[0]], s: [1, 1, 1], solid, owner });
    /** A prop at (x, z) facing out along n (wall-backed: its back to the building). */
    const place = (owner, part, x, z, n, solid, wallAt) => {
      const p = wallAt || [x, z];
      if (block.hit(p[0], p[1], curRec)) return; // never on a square, a street or anything else above the apron
      if (routes.some((r) => Rome.geom.pointInRing(p[0], p[1], r))) return; // nor in the way over a square
      model(owner, part, [p[0], H(p[0], p[1]) + LIFT - 0.02, p[1]], [-n[1], n[0]], solid);
      props.push([p[0], p[1]]);
    };
    const routes = plan.roads ? Rome.roads.routePolygons(plan.roads) : [];
    const crowded = (x, z, d) => props.some((q) => Math.hypot(q[0] - x, q[1] - z) < d);

    // streets: every edge sample, for the nearest-street search
    const samples = [];
    if (plan.roads) for (const e of plan.roads.edges) for (const s of e.samples) samples.push([s.x, s.z, s.half || 3]);

    // landmarks with a model and footprint records, except where `fillEdge` is 0 (Rome.occupancy.fillEdges)
    const hosts = Rome.occupancy.hosts(plan).filter((h) => h.kind !== 'landmarks' || Rome.models.get(h.record.modelId));
    const squares = plan.records('footprints').filter((r) => r.type === 'plaza' && (!r.paving || r.paving === 'travertine') && Array.isArray(r.polygon)).map((r) => r.polygon);
    // The Forum's floor: the ground round a travertine square that nothing else owns is laid with the same slabs, so no
    // patch of dirt, grass or yard is left between the square, the buildings and the streets beside it.
    curFp = null; curRec = null;
    const zones = Rome.roadnet.floorZones(plan.records('footprints'), plan.records('landmarks')); // the square, and the pads of the buildings on it
    const onFloor = (px, pz) => zones.some((q) => ringDistance(px, pz, q.ring) <= q.reach);
    for (const zone of zones) {
      let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
      for (const q of zone.ring) { bx0 = Math.min(bx0, q[0]); bx1 = Math.max(bx1, q[0]); bz0 = Math.min(bz0, q[1]); bz1 = Math.max(bz1, q[1]); }
      for (let i = Math.floor((bx0 - zone.reach) / CELL); i <= Math.floor((bx1 + zone.reach) / CELL); i++) {
        for (let j = Math.floor((bz0 - zone.reach) / CELL); j <= Math.floor((bz1 + zone.reach) / CELL); j++) {
          if (paving.has(cellKey(i, j))) continue;
          const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
          if (!plan.built(x, z, CELL)) continue;
          let inside = -Infinity; // how far inside the floor's edge the cell's middle lies
          let top = -Infinity; // the highest ground the floor reaches here: the level of the square or of the pad of a building on it, plus FLOOR_RISE
          for (const q of zones) {
            const k = q.reach - ringDistance(x, z, q.ring);
            inside = Math.max(inside, k);
            if (k >= -CELL) top = Math.max(top, Number.isFinite(q.level) ? q.level + FLOOR_RISE : Infinity);
          }
          if (inside < -CELL) continue;
          // Every cell is laid, cut to what streets, buildings and the square leave of it (`evalCell`), so the floor
          // meets them edge to edge; the outer edge is cut by the distance itself, in 0.5 m pieces, not in whole cells.
          // It stops where the ground has climbed FLOOR_RISE above the square (the foot of a hill behind it), along
          // the contour, instead of running up the slope and breaking off where that gets steep.
          const hi = Math.max(H(i * CELL, j * CELL), H(i * CELL + CELL, j * CELL), H(i * CELL, j * CELL + CELL), H(i * CELL + CELL, j * CELL + CELL));
          const lo = Math.min(H(i * CELL, j * CELL), H(i * CELL + CELL, j * CELL), H(i * CELL, j * CELL + CELL), H(i * CELL + CELL, j * CELL + CELL));
          if (lo > top) continue;
          const edge = inside < CELL;
          pave(i, j, 'travertine_paving', 'surround-forum-floor', 0, hi > top ? (px, pz) => H(px, pz) <= top && (!edge || onFloor(px, pz)) : edge ? onFloor : null);
        }
      }
    }
    const nearSquare = (host) => {
      const c = host.record.position;
      return isPoint(c) && squares.some((r) => Rome.geom.pointInRing(c[0], c[1], r) || ringDistance(c[0], c[1], r) <= FORUM_NEAR);
    };
    for (const host of hosts) {
      const lm = host.record;
      const forum = forumTemple(host, squares);
      const grand = Rome.occupancy.setting(host) === 'monumental'; // benches only, no guessed forecourt, no stalls
      const quiet = forum || nearSquare(host); // no props or stalls round a building on the square
      const ringOf = (x, z) => (forum ? Math.max(FORUM_RING, mod(x, z, 'ring')) : mod(x, z, 'ring'));
      const search = SEARCH + (forum ? FORUM_RING : 0);
      if (!plan.builtRecord(lm, search + 40)) continue;
      const fp = footprint(host);
      curFp = fp; curRec = lm;
      if (!fp || fp.edge.length < 4) continue;
      const rand = rng(hash(lm.id));
      const cx = (fp.box[0] + fp.box[2]) / 2, cz = (fp.box[1] + fp.box[3]) / 2;
      const perimeter = fp.edge.length; // 1 m cells
      const base = 'surround-' + lm.id;

      // apron
      const x0 = Math.floor((fp.box[0] - search) / CELL), x1 = Math.floor((fp.box[2] + search) / CELL);
      const z0 = Math.floor((fp.box[1] - search) / CELL), z1 = Math.floor((fp.box[3] + search) / CELL);
      const band = []; // apron cells near the wall, for props: { x, z, d, n }
      for (let i = x0; i <= x1; i++) {
        for (let j = z0; j <= z1; j++) {
          const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
          const ring = ringOf(x, z);
          // Beyond its width the apron still takes a strip narrower than SNAP between it and something else on the
          // ground (a square, a street, another building), so no sliver of natural ground is left (world/surfaces.js).
          const reach = ring > 0 ? ring + SNAP : ring;
          const ne = nearestEdge(fp, x, z, reach + 2);
          if (!ne) continue;
          const out = ne.d - 0.5; // from the outline: the edge cells' centres lie half a cell inside it
          if (out > reach + 1.5) continue;
          if (ne.d <= 2.6 && ne.d >= 0.9) band.push({ x, z, n: ne.n, at: ne.at, d: ne.d });
          let around = null, by = null; // what stands within reach of the cell, and the edge cells nearest to some point of it
          const beside = () => around || (around = block.near(x - CELL / 2 - reach, z - CELL / 2 - reach, x + CELL / 2 + reach, z + CELL / 2 + reach, curRec));
          if (out - CELL * 0.71 > ring && !paving.has(cellKey(i, j)) && !beside().length) continue; // all of it beyond the apron, and no strip to close
          pave(i, j, forum ? 'travertine_paving' : level(x, z) >= 1 ? 'travertine' : 'basalt_wear', base, 1, out > ring - 1.5 ? (px, pz) => {
            if (!by) by = edgesWithin(fp, x, z, ne.d + CELL * 1.42);
            const ne2 = nearestOf(by, px, pz, reach + 0.6);
            if (!ne2) return false;
            const d = ne2.d - 0.5;
            if (d <= ring) return true;
            if (d > reach) return false;
            return sliver(px, pz, d, ne2.n, reach, beside());
          } : null, APRON_STEEP);
        }
      }

      // entrances: the edge cell nearest each street, and a forecourt there (no path: footpaths are drawn by hand, K01g)
      const nPaths = forum || grand ? 0 : Math.round(mod(cx, cz, 'paths')); // a monument's model has its own steps and doors: no guessed forecourt
      const used = [];
      for (let n = 0; n < nPaths; n++) {
        let best = null;
        for (const s of samples) {
          if (s[0] < fp.box[0] - MAX_PATH || s[0] > fp.box[2] + MAX_PATH || s[1] < fp.box[1] - MAX_PATH || s[1] > fp.box[3] + MAX_PATH) continue;
          for (let k = 0; k < fp.edge.length; k += 2) {
            const e = fp.edge[k];
            const d = Math.hypot(e[0] - s[0], e[1] - s[1]) - s[2];
            if (d < MAX_PATH && (!best || d < best.d) && used.every((u) => Math.hypot(u[0] - e[0], u[1] - e[1]) > 35)) best = { d, e, s };
          }
        }
        if (!best) break;
        used.push(best.e);
        const [ex, ez] = best.e;
        const lvl = level(ex, ez);
        const fr = mod(ex, ez, 'forecourt');
        const kf = base + '-forecourt';
        // forecourt: a rectangle square to the wall, `fr` to either side of the entrance and `fr` out from it
        const cl = Math.hypot(ex - cx, ez - cz) || 1, out = nearestEdge(fp, ex + ((ex - cx) / cl) * 3, ez + ((ez - cz) / cl) * 3).n; // the wall's normal there
        const inRect = (px, pz) => {
          const dx = px - ex, dz = pz - ez, o = dx * out[0] + dz * out[1], a = Math.abs(dx * out[1] - dz * out[0]);
          return o >= -1 && o <= fr && a <= fr;
        };
        for (let i = Math.floor((ex - fr) / CELL) - 1; i <= Math.floor((ex + fr) / CELL) + 1; i++) {
          for (let j = Math.floor((ez - fr) / CELL) - 1; j <= Math.floor((ez + fr) / CELL) + 1; j++) pave(i, j, lvl >= 1 ? 'travertine' : 'basalt_wear', kf, 3, inRect, APRON_STEEP); // draped like the apron: on a bank a 1.2 m limit left the forecourt's edge in 2 m steps
        }
      }

      // props along the apron
      const pr = (x, z) => (quiet ? 0 : mod(x, z, 'props'));
      const so = base + '-props';
      // the way in from the street to the door (`approach`) stays open, as the houses keep it (world/blocks.js)
      const ways = Array.isArray(lm.approach) && lm.approach.every(isPoint) ? Rome.occupancy.strip(lm.approach, WAY_CLEAR) : [];
      for (const c of band) {
        if (rand() > pr(c.x, c.z)) continue;
        if (!paving.has(cellOf(c.x, c.z)) || crowded(c.x, c.z, 3)) continue;
        if (ways.some((r) => Rome.geom.pointInRing(c.at[0], c.at[1], r))) continue;
        propAt(so, c, rand, grand ? 0 : stalls(c.x, c.z), place);
      }

      // small markets on the open ground beyond the apron
      const open = quiet || grand ? 0 : mod(cx, cz, 'open'), clusters = mod(cx, cz, 'clusters');
      if (open > 0 && clusters > 0) {
        const count = Math.round((clusters * perimeter) / 100);
        const mo = base + '-market';
        for (let n = 0, tries = 0; n < count && tries < count * 40; tries++) {
          const e = fp.edge[Math.floor(rand() * fp.edge.length)];
          // a spot at a random bearing and distance from an edge cell, kept if it is outside the footprint and in range
          const ring = mod(e[0], e[1], 'ring');
          const th = rand() * Math.PI * 2, d = ring + 3 + rand() * open;
          const x = e[0] + Math.cos(th) * d, z = e[1] + Math.sin(th) * d;
          const away = fp.covered.has(cellKey(Math.floor(x), Math.floor(z))) ? 0 : nearestEdge(fp, x, z).d;
          if (away < ring + 2.5 || away > ring + open) continue;
          if (level(x, z) < 1 || crowded(x, z, 8)) continue;
          if (![[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every((q) => free(x + q[0], z + q[1]))) continue;
          if (Math.abs(H(x + 2, z) - H(x - 2, z)) > 0.5 || Math.abs(H(x, z + 2) - H(x, z - 2)) > 0.5) continue;
          const here = stalls(x, z);
          // square to the nearest wall, its back to the building; it stands on the ground, with no pad of its own
          const wn = nearestEdge(fp, x, z).n, tn = [-wn[1], wn[0]];
          const stall = here > 1 || rand() < 0.4; // medium: a lone stall now and then, more often a bench and jars
          place(mo, stall ? 'stall' : 'bench_0200', x, z, wn, false);
          if (!stall) place(mo, 'amphora_group', x + tn[0] * 1.75, z + tn[1] * 1.75, wn, false);
          else {
            const goods = here > 1 ? ['crate_stack', 'barrels', 'amphora_stack', 'cart'] : ['crate_stack', 'barrels'];
            for (let g = 0, ng = 1 + Math.floor(rand() * (here > 1 ? 2 : 1)); g < ng; g++) {
              const part = goods[Math.floor(rand() * goods.length)];
              // at the end of the stall and in line with it; a cart's shafts point away from it
              const cart = part === 'cart', a = (g ? -1 : 1) * (cart ? 2.1 : GOODS_BESIDE), back = cart ? 0 : goodsBack(part);
              const px = x + tn[0] * a - wn[0] * back, pz = z + tn[1] * a - wn[1] * back;
              if (free(px, pz)) place(mo, part, px, pz, cart && g ? [-wn[0], -wn[1]] : wn, part !== 'amphora_stack');
            }
          }
          n++;
        }
      }
    }

    // market squares: stalls laid out on the paving itself (Rome.occupancy.isMarket)
    for (const rec of plan.records('footprints')) {
      if (!Rome.occupancy.isMarket(rec) || !Array.isArray(rec.polygon) || rec.polygon.length < 3) continue;
      curFp = null; curRec = rec; // its own paving is no obstacle
      marketStalls(rec, rec.polygon, rec, place, crowded);
    }

    return assemble(plan, ground, paving, drawn);
  }

  /**
   * Stalls on a market square (Forum Holitorium, Forum Boarium ...): paired rows of booths back to back along the
   * square's long axis, with an aisle between the pairs, goods in the gaps between booths (never in the aisle) and a cart now and then. Kept
   * MARKET_EDGE from the kerb so the streets and the buildings round the square stay clear. Seed per record; grade D.
   */
  const MARKET_EDGE = 4; // m, left clear inside the outline
  const MARKET_ROW = 9; // m between the centre lines of two pairs of rows (6.8 m aisle)
  const MARKET_STEP = 3.2; // m between booths along a row
  const GOODS_BESIDE = 1.6; // m from the middle of a booth to goods set down at its end: the middle of the gap to the next booth
  const goodsBack = (part) => (part === 'amphora_stack' ? 0.43 : 0.28); // m, half the part's depth: its origin is its back, a booth's its middle
  function marketStalls(rec, ring, _rec, place, crowded) {
    const owner = 'surround-' + rec.id + '-market';
    const rand = rng(hash(rec.id + '-market'));
    // frame: u along the longest edge, v across it
    let best = 0, u = [1, 0];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > best) { best = l; u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
    }
    const v = [-u[1], u[0]];
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) {
      const a = p[0] * u[0] + p[1] * u[1], b = p[0] * v[0] + p[1] * v[1];
      u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b);
    }
    const inner = (x, z) => Rome.geom.pointInRing(x, z, ring) && edgeDistance(x, z, ring) >= MARKET_EDGE;
    const goods = ['crate_stack', 'barrels', 'amphora_stack'];
    const nRows = Math.max(1, Math.floor((v1 - v0 - 2 * MARKET_EDGE) / MARKET_ROW));
    const vStart = (v0 + v1) / 2 - ((nRows - 1) * MARKET_ROW) / 2;
    for (let r = 0; r < nRows; r++) {
      const vc = vStart + r * MARKET_ROW;
      const late = []; // goods are set down after both rows, so they never count as crowding a booth's place
      for (const side of [1, -1]) {
        let beside = null; // goods at the end of the last booth, dropped if a cart comes next (its shafts need the gap)
        const vv = vc + side * 1.2, n = [v[0] * side, v[1] * side];
        let gap = 0;
        for (let t = u0 + MARKET_EDGE; t <= u1 - MARKET_EDGE; t += MARKET_STEP) {
          if (gap > 0) { gap--; continue; }
          if (rand() < 0.06) { gap = 1 + Math.floor(rand() * 2); continue; } // a break in the row
          const x = u[0] * t + v[0] * vv, z = u[1] * t + v[1] * vv;
          if (!inner(x, z) || crowded(x, z, 2.4)) continue;
          const q = rand();
          if (q < 0.72) place(owner, 'stall', x, z, n, false);
          else if (q < 0.9) late.push([goods[Math.floor(rand() * goods.length)], x, z, n]);
          else {
            place(owner, 'cart', x, z, n, true);
            if (beside && t - beside.t < MARKET_STEP * 1.5) late.splice(late.indexOf(beside.item), 1);
          }
          beside = null;
          if (q < 0.72 && rand() < 0.35) {
            const part = goods[Math.floor(rand() * goods.length)];
            const gx = x + u[0] * GOODS_BESIDE, gz = z + u[1] * GOODS_BESIDE;
            if (inner(gx, gz)) { beside = { t, item: [part, gx, gz, n] }; late.push(beside.item); }
          }
        }
      }
      for (const [part, x, z, n] of late) place(owner, part, x - n[0] * goodsBack(part), z - n[1] * goodsBack(part), n, true);
    }
  }

  /** Distance from (x, z) to the nearest edge of a ring, inside or out. */
  function edgeDistance(x, z, r) {
    let best = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return best;
  }

  /** One apron prop by the region's mix, backed against the wall where it is wall-backed. */
  function propAt(owner, c, rand, st, place) {
    const g = Math.min(0.6, 0.2 * (st - 1)), r = rand();
    let part, solid = true, wall = true;
    if (st === 0) part = 'bench_0200'; // a monument: a bench against the wall and nothing else
    else if (g > 0 && r < g) {
      const q = r / g;
      if (q < 0.3) { part = 'stall'; solid = false; wall = false; }
      else if (q < 0.5) { part = 'cart'; wall = false; }
      else if (q < 0.7) { part = 'amphora_stack'; solid = false; }
      else if (q < 0.85) part = 'crate_stack';
      else part = 'barrels';
    } else {
      const q = g > 0 ? (r - g) / (1 - g) : r;
      if (q < 0.5) part = 'bench_0200';
      else if (q < 0.75) { part = 'amphora_group'; solid = false; }
      else { part = 'rubble_heap'; solid = false; wall = false; }
    }
    const at = wall ? [c.at[0] + c.n[0] * 0.3, c.at[1] + c.n[1] * 0.3] : null;
    place(owner, part, c.x, c.z, c.n, solid, at);
  }

  /** How far above the ground paving of palette key `key` lies. */
  const liftOf = (key) => (key === 'travertine_paving' ? FLOOR_LIFT : LIFT);

  /** True when p lies within a millimetre of the line through a and b. */
  function onLine(p, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    return Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) <= 1e-3 * Math.hypot(dx, dz);
  }

  /** Convex polygon `q` cut to a rectangle. */
  function clipRect(q, xa, za, xb, zb) {
    for (const [axis, at, sign] of [[0, xa, 1], [0, xb, -1], [1, za, 1], [1, zb, -1]]) {
      const out = [];
      for (let k = 0; k < q.length; k++) {
        const p = q[k], r = q[(k + 1) % q.length], fp = sign * (p[axis] - at), fr = sign * (r[axis] - at);
        if (fp >= 0) out.push(p);
        if (fp >= 0 !== fr >= 0) { const t = fp / (fp - fr); out.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]); }
      }
      q = out;
    }
    return q;
  }

  // ------------------------------------------------------------------ paving to triangles, and pieces by chunk
  function assemble(plan, ground, paving, drawn) {
    const Hm = ground.meshHeightAt ? (x, z) => ground.meshHeightAt(x, z) : (x, z) => ground.heightAt(x, z);
    const drape = ground.drape ? (q) => ground.drape(q) : (q) => [q];
    const pieces = new Map(), standins = new Map();
    let last = null; // the piece the item before went into: most go into the same
    /** The piece of `owner` in the chunk of (x, z), and its signature with the point q in it. */
    const pieceAt = (owner, x, z, q) => {
      const col = plan.chunkCol(x), row = plan.chunkRow(z);
      if (!last || last.col !== col || last.row !== row || last.record.id !== owner) {
        const id = owner + '@' + col + ',' + row;
        last = pieces.get(id);
        if (!last) pieces.set(id, (last = { id, col, row, record: { id: owner }, items: new Rome.derived.Items(), sig: 0 }));
        if (!standins.has(owner)) {
          const what = /-forecourt$/.test(owner) ? 'forecourt' : /-props$/.test(owner) ? 'props' : /-market$/.test(owner) ? 'market' : 'apron';
          const w = WORDS[what];
          standins.set(owner, { id: owner, title: w[0], category: w[1], description: w[2], grade: 'D' });
        }
      }
      last.sig = (last.sig * 31 + Math.round(q[0] * 100) * 7 + Math.round(q[1] * 100) * 13 + Math.round(q[2] * 100)) >>> 0;
      return last;
    };
    const tri = (owner, a, b, c, n, k) => pieceAt(owner, (a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3, a).items.tri(a, b, c, n, k, owner);
    /**
     * The smooth outer edge of the cell (i, j): at each corner of its squares of SOFT pieces, row by row, the share of
     * paving over BLUR pieces to every side, less a half. The edge runs where that is 0. Pieces that something stands on
     * count as paved, so the edge does not bend away from it.
     */
    const edgeOf = (i, j) => {
      const N = 3 * SUBS, on = new Uint8Array(N * N); // the cell and its eight neighbours
      for (let c = 0; c < 9; c++) {
        const ni = i - 1 + (c % 3), nj = j - 1 + Math.floor(c / 3), near = paving.get(cellKey(ni, nj));
        for (let v = SUBS * Math.floor(c / 3) + (c < 3 ? SUBS - BLUR : 0), v1 = c > 5 ? v + BLUR : SUBS * (Math.floor(c / 3) + 1); v < v1; v++) {
          for (let u = SUBS * (c % 3) + (c % 3 ? 0 : SUBS - BLUR), u1 = c % 3 === 2 ? u + BLUR : SUBS * ((c % 3) + 1); u < u1; u++) {
            on[v * N + u] = near ? near.sub === WHOLE || near.sub[(v % SUBS) * SUBS + (u % SUBS)] !== OUT
              : ground.covered && ground.covered((i - 1 + (u + 0.5) / SUBS) * CELL, (j - 1 + (v + 0.5) / SUBS) * CELL);
          }
        }
      }
      const f = [];
      for (let b = SUBS; b <= 2 * SUBS; b += SOFT) {
        for (let a = SUBS; a <= 2 * SUBS; a += SOFT) {
          let n = 0;
          for (let v = b - BLUR; v < b + BLUR; v++) for (let u = a - BLUR; u < a + BLUR; u++) n += on[v * N + u];
          f.push(n / (4 * BLUR * BLUR) - 0.5);
        }
      }
      return f;
    };
    for (const cell of paving.values()) {
      const { i, j } = cell;
      const x0 = i * CELL, z0 = j * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
      const lift = liftOf(cell.key);
      // on the drawn ground, piece by piece along its triangles (Terrain.drape), so the ground never shows through
      const P = (x, z) => [x, Hm(x, z) + lift, z];
      const floor = (q) => {
        for (const piece of drape(q)) {
          const v = piece.map((p) => P(p[0], p[1]));
          for (let k = 1; k < v.length - 1; k++) tri(cell.owner, v[0], v[k], v[k + 1], UP, cell.key);
        }
      };
      // a skirt reaches below the true ground too: where the drawn ground's mesh stands above it (the coarse mesh climbing to a
      // levelled bank beside a square), the cut edge against the square's floor is a step deeper than SKIRT
      const lo = (v) => [v[0], Math.min(v[1] - lift - SKIRT, ground.heightAt(v[0], v[2]) - 0.05), v[2]];
      const skirt = (p, q, n) => {
        tri(cell.owner, p, q, lo(q), n, 'basalt_dark');
        tri(cell.owner, p, lo(q), lo(p), n, 'basalt_dark');
      };
      // the edges of a clipped piece that lie on a building's, square's or street's outline, not on the piece's own sides
      const cutSkirt = (q, xa, xb, za, zb, whole) => {
        let cx = 0, cz = 0;
        for (const p of q) { cx += p[0] / q.length; cz += p[1] / q.length; }
        const on = (u, w, lo2, hi2) => Math.abs(u - lo2) < 1e-6 && Math.abs(w - lo2) < 1e-6 || Math.abs(u - hi2) < 1e-6 && Math.abs(w - hi2) < 1e-6;
        for (let k = 0; k < q.length; k++) {
          const p = q[k], r = q[(k + 1) % q.length];
          if (on(p[0], r[0], xa, xb) || on(p[1], r[1], za, zb)) continue;
          if (whole && whole.some((c, m) => onLine(p, c, whole[(m + 1) % whole.length]) && onLine(r, c, whole[(m + 1) % whole.length]))) continue; // its own smooth edge
          const dx = r[0] - p[0], dz = r[1] - p[1], l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          let n = [dz / l, 0, -dx / l];
          if ((((p[0] + r[0]) / 2) - cx) * n[0] + (((p[1] + r[1]) / 2) - cz) * n[2] < 0) n = [-n[0], 0, -n[2]];
          skirt(P(p[0], p[1]), P(r[0], r[1]), n);
        }
      };
      if (cell.sub === WHOLE) {
        const a = P(x0, z0), b = P(x1, z0), c = P(x1, z1), d = P(x0, z1);
        floor([[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
        const edge = (p, q, n, ni, nj) => { if (!paving.get(cellKey(i + ni, j + nj))) skirt(p, q, n); };
        edge(a, b, [0, 0, -1], 0, -1);
        edge(b, c, [1, 0, 0], 1, 0);
        edge(c, d, [0, 0, 1], 0, 1);
        edge(d, a, [-1, 0, 0], -1, 0);
        continue;
      }
      const S = CELL / SUBS, sub = cell.sub;
      if (cell.soft) {
        // the outer edge of the paving, cut by a distance: squares of SOFT pieces, cut along a smooth line (`edgeOf`)
        const D = SOFT * S, edge = edgeOf(i, j), W = SUBS / SOFT + 1;
        const lay = (q, xa, xb, za, zb) => {
          if (!cell.cut) { floor(q); return; }
          for (const left of ground.uncovered(q)) { floor(left); cutSkirt(left, xa, xb, za, zb, q); }
        };
        for (let r = 0; r < SUBS; r += SOFT) {
          let from = -1; // the first of a run of whole squares
          const za = z0 + r * S, zb = za + D;
          const run = (to) => { if (from >= 0) { const xa = x0 + from * S, xb = x0 + to * S; lay([[xa, za], [xa, zb], [xb, zb], [xb, za]], xa, xb, za, zb); } from = -1; };
          for (let a = 0; a < SUBS; a += SOFT) {
            let shut = false; // something stands on part of the square
            for (let b = 0; b < SOFT * SOFT; b++) if (sub[(r + Math.floor(b / SOFT)) * SUBS + a + (b % SOFT)] === TAKEN) shut = true;
            const e = (r / SOFT) * W + a / SOFT, f = [edge[e], edge[e + W], edge[e + W + 1], edge[e + 1]];
            const inside = f.filter((v) => v >= 0).length;
            if (inside === 4 && !shut) { if (from < 0) from = a; continue; }
            run(a);
            if (!inside) continue;
            const xa = x0 + a * S, corners = [[xa, za], [xa, zb], [xa + D, zb], [xa + D, za]], q = [];
            for (let k = 0; k < 4; k++) {
              const n = (k + 1) % 4, p = corners[k], u = corners[n];
              if (f[k] >= 0) q.push(p);
              if (f[k] >= 0 !== f[n] >= 0) { const t = f[k] / (f[k] - f[n]); q.push([p[0] + (u[0] - p[0]) * t, p[1] + (u[1] - p[1]) * t]); }
            }
            if (!shut) { lay(q, xa, xa + D, za, zb); continue; }
            // piece by piece round what stands there
            for (let b = 0; b < SOFT * SOFT; b++) {
              const c = a + (b % SOFT), d = r + Math.floor(b / SOFT);
              if (sub[d * SUBS + c] === TAKEN) continue;
              const xc = x0 + c * S, zc = z0 + d * S;
              const part = clipRect(q, xc, zc, xc + S, zc + S);
              if (part.length >= 3) lay(part, xc, xc + S, zc, zc + S);
            }
          }
          run(SUBS);
        }
        const open = (ni, nj, p, q, n) => { if (!paving.get(cellKey(i + ni, j + nj))) skirt(p, q, n); };
        for (let a = 0; a < SUBS; a += SOFT) {
          const u = x0 + a * S, w = z0 + a * S;
          if (sub[a] === PAVED && sub[a + 1] === PAVED) open(0, -1, P(u, z0), P(u + D, z0), [0, 0, -1]);
          if (sub[(SUBS - 1) * SUBS + a] === PAVED && sub[(SUBS - 1) * SUBS + a + 1] === PAVED) open(0, 1, P(u + D, z1), P(u, z1), [0, 0, 1]);
          if (sub[a * SUBS] === PAVED && sub[(a + 1) * SUBS] === PAVED) open(-1, 0, P(x0, w + D), P(x0, w), [-1, 0, 0]);
          if (sub[a * SUBS + SUBS - 1] === PAVED && sub[(a + 1) * SUBS + SUBS - 1] === PAVED) open(1, 0, P(x1, w), P(x1, w + D), [1, 0, 0]);
        }
        continue;
      }
      // cut by an outline: runs of the free pieces in each row, so the paving ends exactly on the outline
      for (let r = 0; r < SUBS; r++) {
        for (let a0 = 0; a0 < SUBS; a0++) {
          if (sub[r * SUBS + a0] !== PAVED) continue;
          let a1 = a0 + 1;
          while (a1 < SUBS && sub[r * SUBS + a1] === PAVED) a1++;
          const xa = x0 + a0 * S, xb = x0 + a1 * S, za = z0 + r * S, zb = za + S;
          const A = P(xa, za), B = P(xb, za), C = P(xb, zb), D = P(xa, zb);
          if (cell.cut) {
            // clipped to the outlines that cut the cell
            for (const q of ground.uncovered([[xa, za], [xa, zb], [xb, zb], [xb, za]])) {
              floor(q);
              cutSkirt(q, xa, xb, za, zb);
            }
          } else floor([[xa, za], [xa, zb], [xb, zb], [xb, za]]);
          // skirts only on the cell's own free sides (a cut side is the building's floor or another outline)
          if (r === 0 && !paving.get(cellKey(i, j - 1))) skirt(A, B, [0, 0, -1]);
          if (r === SUBS - 1 && !paving.get(cellKey(i, j + 1))) skirt(C, D, [0, 0, 1]);
          if (a0 === 0 && !paving.get(cellKey(i - 1, j))) skirt(D, A, [-1, 0, 0]);
          if (a1 === SUBS && !paving.get(cellKey(i + 1, j))) skirt(B, C, [1, 0, 0]);
          a0 = a1 - 1;
        }
      }
    }
    // from here on a piece only is paved or not (tools/check.js reads it)
    for (const cell of paving.values()) if (cell.sub !== WHOLE) for (let k = 0; k < cell.sub.length; k++) cell.sub[k] = cell.sub[k] === PAVED ? 1 : 0;
    for (const d of drawn) {
      for (const it of d.items) {
        if (it.m) pieceAt(it.owner, it.o[0], it.o[2], it.o).items.push(it);
        else tri(it.owner, it.v[0], it.v[1], it.v[2], it.n, it.k);
      }
    }
    return { pieces: Array.from(pieces.values()), cover: [], standins, paving };
  }

  /** Draws one piece into the chunk's MeshBuilder, as world/edgefill.js does. */
  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    const small = mb.detail && mb.detail !== 'near'; // beyond the near level (render/lod.js) the props are left out: floors only, unless a prop sets `keep`
    for (const it of piece.items) {
      if (small && it.m && !it.keep) continue;
      mb.owner(piece.source || 'surrounds', it.owner);
      if (!it.m) {
        mb.solid = solid;
        mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
        continue;
      }
      const model = Rome.models.get(it.m);
      const parts = model && model[it.p];
      if (!parts) continue;
      mb.solid = solid && it.solid;
      const [ox, oy, oz] = it.o, [ax, az] = it.ax, [bx, bz] = it.ay, [sx, sy, sz] = it.s;
      if (it.p === 'beast' && mb.spot) mb.spot({ t: 'beast', x: ox, y: oy, z: oz }); // it is heard (ecs/systems/audio.js)
      for (const part of parts) {
        const base = surf(part.key);
        const p = part.positions, ix = part.indices, ao = part.ao;
        const v = (i, k) => {
          const along = p[i * 3] * sx, out = -p[i * 3 + 2] * sy;
          const q = [ox + ax * along + bx * out, oy + p[i * 3 + 1] * sz, oz + az * along + bz * out];
          if (ao) q[3] = ao[k] / 255;
          return q;
        };
        for (let k = 0; k < ix.length; k += 3) mb.raw(v(ix[k], k), v(ix[k + 1], k + 1), v(ix[k + 2], k + 2), base, grade);
      }
    }
    mb.solid = solid;
  }

  Rome.surrounds = { phase: 'late', index, draw, WORDS, footprint, nearestEdge, blockers, liftOf, cellKey, CELL, PIECES: SUBS * SUBS, LIFT, SKIRT };
  if (Rome.derived) Rome.derived.register('surrounds', Rome.surrounds);
})(window.Rome);
