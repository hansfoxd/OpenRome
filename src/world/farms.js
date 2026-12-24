/**
 * Farmland: what the open country round the city is used for. Nearly all of it is worked: market
 * gardens and flower beds by the city, then vineyards, olives, fruit, grain and fallow, meadows, willow beds by the river and
 * coppice on the steep ground, with a farmstead or a villa to every block of fields. Nothing is stored. It is derived from the
 * plan (what is free comes from world/occupancy.js), the ground, the roads and the density regions, and registered as a 'late'
 * derived source (plan/derived.js), after the yards and before the vegetation, so the trees and shrubs keep off the parcels
 * (the parcels are published as occupancy `shapes`). Everything is grade D.
 *
 * How a parcel is found (deterministic; nothing is random at run time):
 *  1 raster   the whole map is rastered at G metres from the occupancy shapes (and the fill's floors), with the distance from
 *             what stands there and from the roads, and the share of taken ground within 100 m and 400 m. Rural roads (K01j)
 *             do not count as taken there, so laying one never changes what the fields round it are.
 *  2 lattice  the map is cut into districts of DISTRICT m. Each has its own angle (steps of 15 degrees) and a lattice
 *             of CELL m squares (a heredium, 2 iugera, 71 m = 240 Roman feet, the size of a chunk). A cell is kept whole,
 *             split into two iugera strips (35.5 by 71 m) or into four quarter plots. A parcel loses INSET m to a
 *             headland all round, so neighbours are separated by a lane of about two INSET.
 *  3 fit      in each of these the largest rectangle is taken that is CLEAR m from anything standing and CLEAR_ROAD m from a
 *             road, on ground its use allows; then the next largest of what is left. So a field is cut back by a road, a river or
 *             a neighbour of another district, and not lost. What is too steep for the plough goes to coppice and rough pasture.
 *  4 use      by weights from slope, nearness to the city and to the river (`useOf`).
 *  5 farms    BLOCK by BLOCK cells are one farm. Its buildings stand in the field that is nearest to a road, with their gate
 *             towards it (`stead.gate`, which tools/ruralroads.js leads the rural roads to).
 * A parcel is drawn when a chunk that it reaches into is (`partsOf`), at that chunk's level of detail: `index` only finds them.
 * Summer: the vines are in leaf, the beds hold vegetables and flowers, the grain fields stand as stubble or fallow.
 */
(function (Rome) {
  'use strict';

  const SEED = 211;
  const G = 2; // m, raster cell of the whole map
  const COARSE = 4; // raster cells to a cell of the share of taken ground and of the slopes
  const DISTRICT = 639; // m (nine chunks): one lattice angle
  const CELL = 71; // m, lattice cell (240 Roman feet)
  const BLOCK = 3; // cells to the side of the land of one farm (about 4.5 ha)
  const INSET = 1.2; // m, headland lost on each side of a parcel
  const CLEAR = 5; // m from anything standing on the ground
  const CLEAR_ROAD = 3; // m from a road, between raster cells: a hedge about 2 m off it
  const NODE = 2; // m between the points of a parcel that are looked at
  const STEP = 4; // m, ground cell
  const SEG = 6; // m, length of a furrow segment
  const LIFT = 0.09; // field surface above the drawn ground
  const FIELD = { area: 420, side: 13, steep: 0.28, tries: 3 }; // smallest field (m2, m), its steepest ground, how many are fitted into one plot
  const ROUGH = { area: 420, side: 13, steep: 0.55, tries: 2 }; // the same for coppice and rough pasture
  const NEAR = 12, WIDE = 50; // coarse cells: windows of 200 m and 800 m (side) for the built share
  const FULL_NEAR = 0.6, NONE_NEAR = 0.8; // built share (200 m window) up to which all land is farmed, and from which none is
  const FULL_WIDE = 0.62, NONE_WIDE = 0.72; // the same for the 800 m window: gaps inside the city stay as they are
  const LEVEL_DENSITY = [1, 1, 0]; // by region.level: low, medium, high
  const VILLA = 0.16; // share of the farms that are villas
  const TYPES = {
    plough: ['Grain field', 'Stubble of the harvested grain, or land lying fallow and ploughed for the autumn.'],
    garden: ['Market garden', 'Raised beds of summer vegetables (gourd, leek, beet) for the city.'],
    flowers: ['Flower garden', 'Beds of roses and violets, grown near the city for garlands and perfume.'],
    vineyard: ['Vineyard', 'Rows of vines trained on posts and rails, in summer leaf.'],
    orchard: ['Olive grove', 'Olives set out in staggered rows over grass.'],
    fruit: ['Orchard', 'Apple, pear, quince and fig trees in rows over grass.'],
    meadow: ['Meadow', 'Dry summer grass for hay and grazing.'],
    osier: ['Willow bed', 'Willows cut every year for basket rods and vine ties, on the damp ground by the river.'],
    wood: ['Coppice', 'Oak and laurel cut in turn for firewood and vine props, on ground too steep for the plough.'],
  };
  const FARMSTEAD = 'a farmstead', VILLA_NAME = 'a villa';

  function h2(i, j, k) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k + SEED, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

  function ringBox(ring) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  }
  function ringOf(sh) {
    if (sh.ring) return sh.ring;
    const r = sh.rect;
    return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  }

  // ------------------------------------------------------------------ the raster of the whole map
  /** Marks the cells of `grid` (W by H, G metres) inside `ring` or crossed by its outline. */
  function mark(b, W, H, grid, ring, xs) {
    const box = ringBox(ring);
    const j0 = Math.max(0, Math.floor((box[1] - b.minZ) / G)), j1 = Math.min(H - 1, Math.floor((box[3] - b.minZ) / G));
    for (let j = j0; j <= j1; j++) {
      const z = b.minZ + (j + 0.5) * G;
      xs.length = 0;
      for (let k = 0, m = ring.length; k < m; k++) {
        const a = ring[k], c = ring[(k + 1) % m];
        if ((a[1] <= z && c[1] > z) || (c[1] <= z && a[1] > z)) xs.push(a[0] + ((z - a[1]) / (c[1] - a[1])) * (c[0] - a[0]));
      }
      Rome.geom.ascending(xs);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - b.minX) / G - 0.5)), i1 = Math.min(W - 1, Math.floor((xs[k + 1] - b.minX) / G - 0.5));
        if (i1 >= i0) grid.fill(1, j * W + i0, j * W + i1 + 1);
      }
    }
    // thin strips (walls, aqueducts) can fall between cell centres: mark the cells their outline passes through
    for (let k = 0, m = ring.length; k < m; k++) {
      const a = ring[k], c = ring[(k + 1) % m];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.ceil(L / G));
      for (let s = 0; s <= n; s++) {
        const i = Math.floor((a[0] + ((c[0] - a[0]) * s) / n - b.minX) / G), j = Math.floor((a[1] + ((c[1] - a[1]) * s) / n - b.minZ) / G);
        if (i >= 0 && j >= 0 && i < W && j < H) grid[j * W + i] = 1;
      }
    }
  }

  /** Chamfer distance (3 per cell, 4 on the diagonal) from the taken cells, as bytes. */
  function distance(occ, W, H) {
    const d = new Uint8Array(W * H);
    for (let i = 0; i < d.length; i++) d[i] = occ[i] ? 0 : 255;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        let v = d[k], u;
        if (i > 0 && (u = d[k - 1] + 3) < v) v = u;
        if (j > 0) {
          if ((u = d[k - W] + 3) < v) v = u;
          if (i > 0 && (u = d[k - W - 1] + 4) < v) v = u;
          if (i < W - 1 && (u = d[k - W + 1] + 4) < v) v = u;
        }
        d[k] = v > 255 ? 255 : v;
      }
    }
    for (let j = H - 1; j >= 0; j--) {
      for (let i = W - 1; i >= 0; i--) {
        const k = j * W + i;
        let v = d[k], u;
        if (i < W - 1 && (u = d[k + 1] + 3) < v) v = u;
        if (j < H - 1) {
          if ((u = d[k + W] + 3) < v) v = u;
          if (i < W - 1 && (u = d[k + W + 1] + 4) < v) v = u;
          if (i > 0 && (u = d[k + W - 1] + 4) < v) v = u;
        }
        d[k] = v > 255 ? 255 : v;
      }
    }
    return d;
  }

  /** Integral image of the taken cells, by blocks of COARSE by COARSE of them: { S, w, h }; the share of taken ground in a window is one lookup. */
  function integral(occ, also, W, H) {
    const w = Math.floor(W / COARSE), h = Math.floor(H / COARSE), S = new Int32Array((w + 1) * (h + 1));
    for (let j = 0; j < h; j++) {
      let row = 0;
      for (let i = 0; i < w; i++) {
        let n = 0;
        for (let q = 0; q < COARSE; q++) for (let p = 0, k = (j * COARSE + q) * W + i * COARSE; p < COARSE; p++, k++) n += occ[k] | also[k];
        row += n;
        S[(j + 1) * (w + 1) + i + 1] = S[j * (w + 1) + i + 1] + row;
      }
    }
    return { S, w, h };
  }

  // ------------------------------------------------------------------ geometry helpers
  /** Collects the triangles and trees of one parcel, by the chunk they fall in. */
  class Sink {
    constructor(plan, level) { this.plan = plan; this.level = level; this.chunks = new Map(); this.key = NaN; this.last = null; this.small = false; this.n = [0, 0, 0]; } // `small`: what is put is drawn near only
    chunk(x, z) {
      const key = this.plan.chunkCol(x) + ',' + this.plan.chunkRow(z);
      if (key === this.key) return this.last;
      let c = this.chunks.get(key);
      if (!c) this.chunks.set(key, (c = new Rome.derived.Items()));
      this.key = key;
      return (this.last = c);
    }
    /** One triangle; `out` is a vector the face looks towards (the normal is taken from the corners). */
    tri(a, b, c, k, out, solid) {
      if (this.small && this.level !== 'near') return;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = this.n;
      n[0] = uy * vz - uz * vy; n[1] = uz * vx - ux * vz; n[2] = ux * vy - uy * vx;
      let L = Math.hypot(n[0], n[1], n[2]);
      if (L < 1e-6) return;
      if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) L = -L;
      n[0] /= L; n[1] /= L; n[2] /= L;
      this.chunk((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3).tri(a, b, c, n, k, undefined, solid ? true : undefined, this.small ? true : undefined);
    }
    quad(a, b, c, d, k, out, solid) { this.tri(a, b, c, k, out, solid); this.tri(a, c, d, k, out, solid); }
    plant(item) { this.chunk(item.x, item.z).push(item); }
  }
  const UP = [0, 1, 0];

  /** What a type looks like from afar, in strips across the rows: palette keys. */
  const FLAT = {
    plough: ['field_stubble'], garden: ['crop_green', 'field_ridge', 'foliage_laurel', 'crop_green'], flowers: ['crop_rose', 'crop_green', 'crop_violet', 'crop_green'],
    vineyard: ['vine_rows'], orchard: ['pasture'], fruit: ['pasture'], meadow: ['pasture'], osier: ['foliage_osier'],
  };
  const BEDS = { garden: ['crop_green', 'crop_green', 'foliage_laurel', 'crop_green', 'foliage_box'], flowers: ['crop_rose', 'crop_rose', 'crop_violet', 'crop_green'] };
  const TREES = { // spacing (m), species, their scale, how far out of line
    orchard: { sp: 10.5, mix: ['olive'], s: 0.85, jit: 1.6 },
    fruit: { sp: 9.5, mix: ['laurel', 'laurel', 'olive'], s: 0.62, jit: 0.8 },
    wood: { sp: 9.6, mix: ['holm_oak', 'laurel', 'holm_oak', 'laurel', 'myrtle', 'stone_pine'], s: 0.7, jit: 6 },
  };

  // ------------------------------------------------------------------ one parcel
  /**
   * Draws parcel `p` ({ cx, cz, ang, u0, u1, v0, v1, type, ... }, local frame u along `ang`, v across) into `sink`, at the
   * sink's level of detail. `ground(x, z)` is the drawn ground's height.
   */
  function drawParcel(sink, p, ground) {
    const near = sink.level === 'near', far = sink.level === 'far';
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    const W = (u, v) => [p.cx + ca * u - sa * v, p.cz + sa * u + ca * v];
    const P = (u, v, dy) => { const w = W(u, v); return [w[0], ground(w[0], w[1]) + dy, w[1]]; };
    const lenU = p.u1 - p.u0, lenV = p.v1 - p.v0;
    const stead = p.stead; // the yard of the farm in the parcel's frame, or null
    const inStead = (u, v, m) => stead && u > stead.u0 - m && u < stead.u1 + m && v > stead.v0 - m && v < stead.v1 + m;
    const rnd = (k) => h2(p.hi, p.hj, p.sub * 31 + k);

    // --- ground
    /** A floor in strips of `keys` across v, in cells of about `step` m, `lift` above the ground. */
    const flat = (keys, step, lift) => {
      const nu = Math.max(1, Math.round(lenU / step)), nv = Math.max(1, Math.round(lenV / step));
      const line = (j) => { const v = p.v0 + (lenV * j) / nv, l = []; for (let i = 0; i <= nu; i++) l.push(P(p.u0 + (lenU * i) / nu, v, lift)); return l; };
      let a = line(0);
      for (let j = 0; j < nv; j++) {
        const b = line(j + 1);
        for (let i = 0; i < nu; i++) {
          const ua = p.u0 + (lenU * i) / nu, ub = p.u0 + (lenU * (i + 1)) / nu, va = p.v0 + (lenV * j) / nv, vb = p.v0 + (lenV * (j + 1)) / nv;
          if (inStead((ua + ub) / 2, (va + vb) / 2, 0)) continue;
          sink.quad(a[i], a[i + 1], b[i + 1], b[i], keys[j % keys.length], UP);
        }
        a = b;
      }
    };
    /** Rows along u: `prof(r)` is the cross-section of row r, [[dv (0..1 of the pitch), dh, key of the strip that ends here], ...] from 0 to 1. */
    const rows = (pitch, prof) => {
      const nr = Math.max(1, Math.round(lenV / pitch)), pt = lenV / nr, ns = Math.max(1, Math.round(lenU / SEG));
      for (let r = 0; r < nr; r++) {
        const pr = prof(r);
        const across = (s) => pr.map((q) => P(p.u0 + (lenU * s) / ns, p.v0 + pt * (r + q[0]), LIFT + q[1])); // the cross-section at the start of segment s
        let a = null;
        for (let s = 0; s < ns; s++) {
          const ua = p.u0 + (lenU * s) / ns, ub = p.u0 + (lenU * (s + 1)) / ns;
          if (inStead((ua + ub) / 2, p.v0 + pt * r + pt / 2, 1)) { a = null; continue; }
          a = a || across(s);
          const b = across(s + 1);
          for (let q = 1; q < pr.length; q++) sink.quad(a[q - 1], b[q - 1], b[q], a[q], pr[q][2], UP);
          a = b;
        }
      }
    };
    const crest = p.fallow ? 'field_ridge' : 'field_stubble', beds = BEDS[p.type];

    if (p.type === 'wood') { /* the natural ground */
    } else if (!near) {
      const keys = p.type === 'plough' && p.fallow ? ['field_plough'] : FLAT[p.type];
      if (far) flat(keys, 9, 0.35); else flat(keys, 5, 0.13);
    } else if (p.type === 'plough') {
      const pr = [[0, 0, ''], [0.5, 0.17, crest], [1, 0, p.fallow ? 'field_plough' : 'field_ridge']];
      rows(1.8, () => pr);
    } else if (beds) {
      const kinds = beds.map((k) => [[0, 0, ''], [0.1, 0, 'field_plough'], [0.27, 0.22, 'field_ridge'], [0.73, p.type === 'flowers' ? 0.4 : 0.22, k], [0.9, 0, 'field_ridge'], [1, 0, 'field_plough']]);
      rows(2.0, (r) => kinds[Math.floor(r / 3) % kinds.length]);
    } else flat([p.type === 'vineyard' ? 'vine_soil' : 'pasture'], STEP, LIFT);

    // --- things standing in rows
    const free = (u, v, m) => u > p.u0 + m && u < p.u1 - m && v > p.v0 + m && v < p.v1 - m && !inStead(u, v, 3);
    /** Leaves along rows of u, `pitch` apart, from `lo` to `hi` above the ground, `w` to each side; `post`: a post at every end of a segment. */
    const hedgerows = (pitch, seg, lo, hi, w, key, post) => {
      const nrow = Math.max(1, Math.round((lenV - 4) / pitch)), pt = (lenV - 4) / nrow, nsp = Math.max(1, Math.round((lenU - 4) / seg)), span = (lenU - 4) / nsp;
      const side = [[-sa, 0.35, ca], [sa, 0.35, -ca]];
      for (let r = 0; r <= nrow; r++) {
        const v = p.v0 + 2 + pt * r;
        let prev = null;
        for (let s = 0; s <= nsp; s++) {
          const u = p.u0 + 2 + span * s;
          if (!free(u, v, 1.5)) { prev = null; continue; }
          const dy = near ? (h2(p.hi + r, p.hj + s, 77) - 0.5) * 0.3 : 0; // no two plants alike
          const here = { top: P(u, v, hi + dy), l: P(u, v + w, lo), r: P(u, v - w, lo), u };
          if (post) {
            const b = P(u, v, 0), t = 0.05;
            const c = [[-t, -t], [t, -t], [t, t], [-t, t]].map(([a, q]) => W(u + a, v + q));
            for (let k = 0; k < 4; k++) {
              const a = c[k], d = c[(k + 1) % 4];
              sink.quad([a[0], b[1] - 0.1, a[1]], [d[0], b[1] - 0.1, d[1]], [d[0], b[1] + lo + 0.5, d[1]], [a[0], b[1] + lo + 0.5, a[1]], 'timber', [(a[0] + d[0]) / 2 - b[0], 0, (a[1] + d[1]) / 2 - b[2]]);
            }
          }
          if (prev) {
            sink.quad(prev.l, here.l, here.top, prev.top, key, side[0]);
            sink.quad(prev.r, here.r, here.top, prev.top, key, side[1]);
          }
          prev = here;
        }
      }
    };
    if (p.type === 'vineyard' && !far) hedgerows(3, near ? 4.5 : 11, near ? 0.7 : 0.5, 1.9, 0.45, 'foliage_vine', near);
    else if (p.type === 'osier' && !far) hedgerows(2.8, near ? 3.5 : 11, 0.1, 2.3, 0.8, 'foliage_osier', false);
    else if (TREES[p.type]) {
      const T = TREES[p.type], sp = T.sp, V = Rome.vegetation.SPECIES;
      let row = 0;
      for (let v = p.v0 + 4; v < p.v1 - 3; v += sp * 0.87, row++) {
        let n = 0;
        for (let u = p.u0 + 4 + (row % 2 ? sp / 2 : 0); u < p.u1 - 3; u += sp, n++) {
          if (far && (n + row) % 2) continue; // half of them, a little larger
          const at = (k) => h2(Math.round(u * 3) + p.hi, Math.round(v * 3) + p.hj, k);
          const uu = Math.max(p.u0 + 2, Math.min(p.u1 - 2, u + (at(1) - 0.5) * T.jit)), vv = Math.max(p.v0 + 2, Math.min(p.v1 - 2, v + (at(2) - 0.5) * T.jit));
          if (!free(uu, vv, 1.5)) continue;
          const w2 = W(uu, vv), s = T.s * (0.85 + 0.35 * at(3)) * (far ? 1.25 : 1), name = T.mix[Math.floor(at(5) * T.mix.length)], vs = V[name].v;
          sink.plant({ p: vs[Math.floor(at(6) * vs.length)], sp: name, x: w2[0], y: ground(w2[0], w2[1]), z: w2[1], r: at(4) * 6.283, s, sy: s * 0.95 });
        }
      }
    } else if (p.type === 'meadow' && !far) {
      const stacks = Math.floor(rnd(6) * 3.4);
      for (let k = 0; k < stacks; k++) {
        const u = p.u0 + 6 + rnd(10 + k) * (lenU - 12), v = p.v0 + 6 + rnd(20 + k) * (lenV - 12);
        if (free(u, v, 4)) hayStack(sink, W(u, v), ground);
      }
    }

    // --- boundary
    if (p.boundary !== 'none' && !far && (near || p.boundary !== 'fence')) {
      const edges = [[p.u0, p.v0, p.u1, p.v0], [p.u1, p.v0, p.u1, p.v1], [p.u1, p.v1, p.u0, p.v1], [p.u0, p.v1, p.u0, p.v0]];
      const gapEdge = Math.floor(rnd(30) * 4), gapAt = 0.25 + 0.5 * rnd(31), GAP = 4.2, gate = stead && stead.at;
      edges.forEach((e, k) => {
        const L = Math.hypot(e[2] - e[0], e[3] - e[1]);
        let gap = !gate && k === gapEdge ? [gapAt * L - GAP / 2, gapAt * L + GAP / 2] : null;
        if (gate) { // the farm's own gate
          const t = ((gate[0] - e[0]) * (e[2] - e[0]) + (gate[1] - e[1]) * (e[3] - e[1])) / L;
          if (Math.hypot(e[0] + ((e[2] - e[0]) * t) / L - gate[0], e[1] + ((e[3] - e[1]) * t) / L - gate[1]) < 0.1) gap = [t - GAP / 2, t + GAP / 2];
        }
        boundary(sink, p, e, L, gap, W, ground);
      });
    }

    // --- farmstead
    if (stead) farmstead(sink, p, W, ground, stead, rnd);
    // cypresses at the corners, a boundary marker
    if (p.cypress) {
      for (const [u, v] of [[p.u0 + 0.2, p.v0 + 0.2], [p.u1 - 0.2, p.v1 - 0.2]]) {
        if (inStead(u, v, 2)) continue;
        const w2 = W(u, v), V = Rome.vegetation.SPECIES.cypress, s = 0.9 + 0.3 * rnd(40 + Math.round(u));
        sink.plant({ p: V.v[Math.floor(rnd(41) * 2) & 1], sp: 'cypress', x: w2[0], y: ground(w2[0], w2[1]), z: w2[1], r: rnd(42) * 6.283, s, sy: s });
      }
    }
  }

  function hayStack(sink, at, ground) {
    const y = ground(at[0], at[1]), R = 1.5, N = 8, H = 2.7, Y1 = y + 1.0;
    const ring = (r, yy) => Array.from({ length: N }, (_, k) => [at[0] + Math.cos((k / N) * 6.2832) * r, yy, at[1] + Math.sin((k / N) * 6.2832) * r]);
    const a = ring(R, y - 0.1), b = ring(R * 0.88, Y1), top = [at[0], y + H, at[1]];
    for (let k = 0; k < N; k++) {
      const k2 = (k + 1) % N, mid = [(a[k][0] + a[k2][0]) / 2 - at[0], 0.2, (a[k][2] + a[k2][2]) / 2 - at[1]];
      sink.quad(a[k], a[k2], b[k2], b[k], 'hay', mid);
      sink.tri(b[k], b[k2], top, 'hay', [mid[0], 1, mid[2]]);
    }
  }

  /** One edge of the boundary, from (e0, e1) to (e2, e3) in the parcel's frame, with an optional gap [from, to] in metres along it. */
  function boundary(sink, p, e, L, gap, W, ground) {
    const kind = p.boundary;
    const ux = (e[2] - e[0]) / L, uz = (e[3] - e[1]) / L; // unit along the edge in the local frame
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    const dir = [ca * ux - sa * uz, sa * ux + ca * uz]; // in the world
    const side = [-dir[1], dir[0]];
    const at = (t) => W(e[0] + ux * t, e[1] + uz * t);
    const spec = kind === 'wall' ? { w: 0.55, h: 0.95, key: 'tufa', solid: true } : kind === 'hedge' ? { w: 0.9, h: 1.25, key: 'foliage_shrub', solid: true } : { w: 0.1, h: 1.15, key: 'timber', solid: false };
    const n = Math.max(1, Math.round(L / (sink.level === 'near' ? STEP : 10))), dt = L / n;
    if (kind === 'fence') {
      const posts = Math.max(1, Math.round(L / 3));
      const hw = 0.07;
      let prevP = null;
      for (let s = 0; s <= posts; s++) {
        const t = (L * s) / posts;
        const inGap = gap && t > gap[0] && t < gap[1];
        if (inGap) { prevP = null; continue; }
        const w = at(t), y = ground(w[0], w[1]);
        const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [w[0] + dir[0] * a * hw + side[0] * b * hw, w[1] + dir[1] * a * hw + side[1] * b * hw]);
        for (let k = 0; k < 4; k++) {
          const a = cs[k], b = cs[(k + 1) % 4];
          sink.quad([a[0], y - 0.1, a[1]], [b[0], y - 0.1, b[1]], [b[0], y + spec.h, b[1]], [a[0], y + spec.h, a[1]], spec.key, [(a[0] + b[0]) / 2 - w[0], 0, (a[1] + b[1]) / 2 - w[1]]);
        }
        if (prevP) {
          for (const yy of [0.55, 0.95]) {
            const a = prevP, y0 = ground(a[0], a[1]) + yy, y1 = y + yy;
            for (const sg of [-1, 1]) {
              sink.quad([a[0], y0 - 0.04, a[1]], [w[0], y1 - 0.04, w[1]], [w[0], y1 + 0.04, w[1]], [a[0], y0 + 0.04, a[1]], spec.key, [side[0] * sg, 0, side[1] * sg]);
            }
          }
        }
        prevP = w;
      }
      return;
    }
    // wall or hedge: a box draped along the edge, with its ends past the corners and closed at a gap
    const hw = spec.w / 2;
    for (let s = 0; s < n; s++) {
      let t0 = dt * s, t1 = dt * (s + 1);
      if (gap && t1 > gap[0] && t0 < gap[1]) {
        const a0 = t0, a1 = Math.min(t1, gap[0]), b0 = Math.max(t0, gap[1]), b1 = t1;
        if (a1 - a0 > 0.1) segment(a0, a1, true);
        if (b1 - b0 > 0.1) segment(b0, b1, false, true);
        continue;
      }
      segment(t0, t1);
    }
    function segment(t0, t1, capEnd, capStart) {
      const ta = t0 + (t0 === 0 ? -hw : 0), tb = t1 + (t1 === L ? hw : 0);
      const A = at(ta), B = at(tb);
      const col = (w, o) => { const x = w[0] + side[0] * o, z = w[1] + side[1] * o; return [x, ground(x, z), z]; };
      const a0 = col(A, -hw), a1 = col(A, hw), b0 = col(B, -hw), b1 = col(B, hw);
      const top = (q) => [q[0], q[1] + spec.h, q[2]], low = (q) => [q[0], q[1] - 0.15, q[2]];
      sink.quad(top(a0), top(a1), top(b1), top(b0), spec.key, UP, spec.solid);
      sink.quad(low(a0), low(b0), top(b0), top(a0), spec.key, [-side[0], 0, -side[1]], spec.solid);
      sink.quad(low(a1), low(b1), top(b1), top(a1), spec.key, [side[0], 0, side[1]], spec.solid);
      if (capEnd) sink.quad(low(b0), low(b1), top(b1), top(b0), spec.key, [dir[0], 0, dir[1]], spec.solid);
      if (capStart) sink.quad(low(a0), low(a1), top(a1), top(a0), spec.key, [-dir[0], 0, -dir[1]], spec.solid);
    }
  }

  /**
   * House, barn, haystack, well and a trodden yard in one corner of the parcel, and a drive from the gate. A villa has a long
   * house with a wing on each side of its court.
   */
  function farmstead(sink, p, W, ground, st, rnd) {
    const su = st.su, sv = st.sv; // which corner: +1 builds from the low end of the parcel's u (v) towards the high end
    const LW = (a, b) => W(su > 0 ? st.u0 + a : st.u1 - a, sv > 0 ? st.v0 + b : st.v1 - b);
    const hAt = (a, b) => { const w = LW(a, b); return ground(w[0], w[1]); };
    const Y = (a, b, y) => { const w = LW(a, b); return [w[0], y, w[1]]; };
    // yard
    const nA = 7, nB = 5, A = st.u1 - st.u0, B = st.v1 - st.v0;
    for (let j = 0; j < nB; j++) {
      for (let i = 0; i < nA; i++) {
        const a0 = (A * i) / nA, a1 = (A * (i + 1)) / nA, b0 = (B * j) / nB, b1 = (B * (j + 1)) / nB;
        const q = (a, b) => Y(a, b, hAt(a, b) + LIFT + 0.04);
        sink.quad(q(a0, b0), q(a1, b0), q(a1, b1), q(a0, b1), 'trampled', UP);
      }
    }
    // the drive, from the yard to the gate, where it runs down to the ground; from there world/tracks.js leads ruts to the road (`gates`)
    if (sink.level !== 'far') {
      const D = st.drive, out = [0.4, -EDGE, -EDGE - 0.7], q = (a, b) => Y(a, b, hAt(a, b) + ((st.gateA ? a : b) < -EDGE - 0.1 ? -0.02 : LIFT + 0.05));
      for (let i = 0; i < 2; i++) {
        const t0 = out[i], t1 = out[i + 1];
        if (st.gateA) sink.quad(q(t0, D - 1.7), q(t0, D + 1.7), q(t1, D + 1.7), q(t1, D - 1.7), 'trampled', UP);
        else sink.quad(q(D - 1.7, t0), q(D + 1.7, t0), q(D + 1.7, t1), q(D - 1.7, t1), 'trampled', UP);
      }
    }
    const floorAt = (Y, a0, b0, a1, b1) => {
      let lo = Infinity, hi = -Infinity;
      for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1], [(a0 + a1) / 2, (b0 + b1) / 2]]) { const w = Y(a, b, 0), h = ground(w[0], w[2]); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      return [lo, hi + 0.1];
    };
    /** A box a0..a1 by b0..b1 with a gable roof along a, in the frame `Y` (a, b, height) -> point (the yard's own, or turned). Doors and windows face -b. */
    const building = (Y, a0, b0, a1, b1, eave, rise, wall, roof, barn) => {
      const LW = (a, b) => { const p3 = Y(a, b, 0); return [p3[0], p3[2]]; };
      const [lo, fl] = floorAt(Y, a0, b0, a1, b1);
      const yb = lo - 0.3, ye = fl + eave, bm = (b0 + b1) / 2, ov = 0.45;
      const cs = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
      const cen = LW((a0 + a1) / 2, bm);
      for (let k = 0; k < 4; k++) {
        const [pa, pb] = [cs[k], cs[(k + 1) % 4]];
        const m = LW((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2);
        sink.quad(Y(pa[0], pa[1], yb), Y(pb[0], pb[1], yb), Y(pb[0], pb[1], ye), Y(pa[0], pa[1], ye), wall, [m[0] - cen[0], 0, m[1] - cen[1]], true);
      }
      // gable ends and roof
      const yr = ye + rise;
      for (const a of [a0, a1]) {
        const m = LW(a, bm);
        sink.tri(Y(a, b0, ye), Y(a, b1, ye), Y(a, bm, yr), wall, [m[0] - cen[0], 0, m[1] - cen[1]], true);
      }
      const drop = (ov * rise) / (bm - b0);
      for (const [bs, sgn] of [[b0, -1], [b1, 1]]) {
        const bo = bs + sgn * ov, out = LW((a0 + a1) / 2, bs + sgn * 3);
        const q = [Y(a0 - ov, bo, ye - drop), Y(a1 + ov, bo, ye - drop), Y(a1 + ov, bm, yr + 0.12), Y(a0 - ov, bm, yr + 0.12)];
        sink.quad(q[0], q[1], q[2], q[3], roof, [out[0] - cen[0], 1.2, out[1] - cen[1]], true);
        sink.quad(q[0], q[3], q[2], q[1], roof, [-(out[0] - cen[0]), -1.2, -(out[1] - cen[1])], false); // underside, so the eaves are not open sky
      }
      // plank doors and shuttered windows on the front (the joinery of world/shoplife.js), a little proud of the wall
      const SL = Rome.shoplife;
      if (!SL || sink.level === 'far') return;
      const o = LW(0, 0), ex = LW(1, 0), ey = LW(0, -1), X = [ex[0] - o[0], 0, ex[1] - o[1]], Z = [ey[0] - o[0], 0, ey[1] - o[1]];
      const c = { P: (u, v, y) => Y(u, b0 - v, y), X, Y: Z, nX: [-X[0], 0, -X[2]], nY: [-Z[0], 0, -Z[2]] };
      const E = { quad: (q0, q1, q2, q3, n, k) => { sink.small = true; sink.quad(q0, q1, q2, q3, k, n); sink.small = false; } }, wood = ['wood_weathered', 'timber'];
      const patch = (u0, u1, y0, y1, k) => sink.quad(c.P(u0, 0.02, y0), c.P(u1, 0.02, y0), c.P(u1, 0.02, y1), c.P(u0, 0.02, y1), k, Z); // an opening seen from afar
      if (barn) { // a pair of tall doors, one standing open on the dark
        const am = (a0 + a1) / 2, top = fl + 2.3;
        patch(am, am + 1.1, lo, top, 'shadow');
        SL.leaf(E, c, am - 1.1, am, 0.03, 0.08, fl, top, wood, 'f');
        SL.swungLeaf(E, c, am + 1.1, -1, 1.1, fl + 0.02, top - 0.02, 135, wood);
        SL.surround(E, c, am - 1.1, am + 1.1, lo, top, 'timber', 0.1);
        return;
      }
      const am = a1 - 2, open = rnd(52) < 0.5;
      patch(am - 0.6, am + 0.6, fl, fl + 2.1, open ? 'shadow' : 'wood_weathered');
      if (open) SL.swungLeaf(E, c, am - 0.6, 1, 1.2, fl + 0.02, fl + 2.08, 150, wood);
      else SL.leaf(E, c, am - 0.6, am + 0.6, 0.03, 0.08, fl, fl + 2.1, wood, 'f');
      SL.surround(E, c, am - 0.6, am + 0.6, lo, fl + 2.1, 'timber', 0.1);
      SL.box(E, c, am - 0.75, am + 0.75, 0, 0.35, lo - 0.1, fl, 'travertine', 'flrt'); // the step
      [am - 3.4, am - 6.4].forEach((x, i) => {
        const y0 = fl + 1.1, y1 = fl + 2.1;
        SL.box(E, c, x - 0.6, x + 0.6, 0, 0.12, y0 - 0.1, y0, 'travertine', 'flrt');
        const shut = rnd(53 + i) < 0.4;
        patch(x - 0.45, x + 0.45, y0, y1, shut ? 'wood_weathered' : 'shadow');
        if (shut) { for (const d of [-0.45, 0]) SL.leaf(E, c, x + d, x + d + 0.44, 0.03, 0.07, y0, y1, wood, 'f'); return; }
        for (const d of [-1, 1]) SL.swungLeaf(E, c, x + d * 0.45, -d, 0.45, y0, y1, 165, wood);
      });
    };
    const wall = ['stucco_ochre', 'plaster_cream', 'reticulatum', 'stucco_white'][Math.floor(rnd(50) * 4)];
    const clay = Rome.blockfill.kit.tileOf('ordinary', Math.floor(rnd(54) * 1e6));
    if (st.villa) {
      // the house along the back of the court, higher in the middle; the wings are turned to face the court
      const left = (a, b, y) => Y(13 - b, a, y), right = (a, b, y) => Y(A - 13 + b, a, y);
      building(Y, 2, 21, A - 2, 28.5, 4.2, 2.1, wall, clay, false);
      building(Y, A / 2 - 5, 20.4, A / 2 + 5, 28.8, 7.2, 1.9, wall, clay, false);
      building(left, 6, 6, 20.2, 11, 3.4, 1.4, wall, clay, false);
      building(right, 6, 6, 20.2, 11, 3.1, 1.4, 'reticulatum', 'tile_weathered', true);
    } else {
      building(Y, 2, 9, 12.5, 15, 3.2, 1.7, wall, clay, false);
      building(Y, 14, 9.5, 20, 14.5, 2.7, 1.3, 'wood_weathered', 'tile_weathered', true);
      if (sink.level !== 'far') hayStack(sink, LW(17.5, 3.2), ground);
    }
    if (sink.level === 'far') return;
    // well: a low travertine ring
    const wc = st.villa ? LW(A / 2 + 6, 13) : LW(5.5, 6), wy = ground(wc[0], wc[1]), N = 8, r = 0.7;
    const ring = (rr, y) => Array.from({ length: N }, (_, k) => [wc[0] + Math.cos((k / N) * 6.2832) * rr, y, wc[1] + Math.sin((k / N) * 6.2832) * rr]);
    const o0 = ring(r, wy - 0.1), o1 = ring(r, wy + 0.9), i1 = ring(r * 0.65, wy + 0.9);
    for (let k = 0; k < N; k++) {
      const k2 = (k + 1) % N, m = [(o0[k][0] + o0[k2][0]) / 2 - wc[0], 0, (o0[k][2] + o0[k2][2]) / 2 - wc[1]];
      sink.quad(o0[k], o0[k2], o1[k2], o1[k], 'travertine', m, true);
      sink.quad(o1[k], o1[k2], i1[k2], i1[k], 'travertine', UP, true);
    }
  }

  // ------------------------------------------------------------------ the derived source
  const caches = new WeakMap();
  const EDGE = 1; // m from the edge of the parcel to the yard
  const OUT = 2.2; // m beyond the edge: where a road to the gate begins (tools/ruralroads.js)
  const YARD = { farm: [22, 16], villa: [34, 30] }; // m, of the yard along the parcel's u and v

  function signature(plan, taken, regionHash) {
    let h = regionHash | 0;
    for (const list of taken) {
      h = (Math.imul(h, 31) + list.length) | 0;
      for (const r of list) {
        h = (Math.imul(h, 31) + r.length) | 0;
        for (const p of [r[0], r[r.length >> 1]]) h = (Math.imul(h, 31) + Math.round(p[0] * 4) + Math.round(p[1] * 3)) | 0;
      }
    }
    return h;
  }
  function regionHash(plan) {
    let h = 7;
    for (const r of plan.records('regions') || []) {
      h = (Math.imul(h, 31) + (r.density ? r.density.length : 0) + (r.priority || 0) * 3) | 0;
      const m = r.modifiers && r.modifiers.farms ? JSON.stringify(r.modifiers.farms) : '';
      for (let i = 0; i < m.length; i++) h = (Math.imul(h, 31) + m.charCodeAt(i)) | 0;
      for (const q of r.polygon || []) h = (Math.imul(h, 31) + Math.round(q[0] * 10) + Math.round(q[1] * 7)) | 0;
    }
    return h;
  }


  /**
   * The largest rectangle of nodes that are all free in `ok` (nu by nv, rows along v), within [i0, i1] by [j0, j1] and at least
   * `ni` by `nj` nodes: [i0, j0, i1, j1] inclusive, or null.
   */
  function largest(ok, nu, i0, j0, i1, j1, ni, nj) {
    const w = i1 - i0 + 1, high = new Int16Array(w + 1), stack = new Int16Array(w + 1);
    let best = null, most = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = 0; i < w; i++) high[i] = ok[j * nu + i0 + i] ? high[i] + 1 : 0;
      let top = -1;
      for (let i = 0; i <= w; i++) {
        while (top >= 0 && high[stack[top]] >= high[i]) {
          const h = high[stack[top--]], from = top >= 0 ? stack[top] + 1 : 0, n = i - from;
          if (n < ni || h < nj || (n - 1) * (h - 1) <= most) continue;
          most = (n - 1) * (h - 1);
          best = [i0 + from, j - h + 1, i0 + i - 1, j];
        }
        stack[++top] = i;
      }
    }
    return best;
  }

  /** What a parcel is used for (`TYPES`): `r` 0 to 1, the slope (mean and steepest), nearness to the city and damp ground by the river, 0 to 1. */
  function useOf(r, mean, steep, city, damp) {
    const flat = steep < 0.1 ? 1 : steep < 0.18 ? 0.45 : 0.08;
    const wts = steep > FIELD.steep ? { wood: 3, meadow: steep < 0.4 ? 1.5 : 0, orchard: steep < 0.35 ? 0.8 : 0 } : {
      garden: (0.35 + 7 * city * city) * (steep < 0.14 ? 1 : 0.25) * (1 + damp),
      flowers: 2.2 * city * city * (steep < 0.14 ? 1 : 0.3) * (1 - damp),
      vineyard: 2.6 * (0.45 + mean * 9) * (1 - 0.55 * city) * (1 - damp),
      orchard: 1.5 * (0.5 + mean * 6) * (1 - 0.4 * city) * (1 - damp),
      fruit: (0.7 + 1.1 * city) * (1 - 0.6 * damp),
      plough: 3 * flat * (1 - 0.85 * city),
      meadow: 1.2 * (1 + 2 * damp),
      osier: steep < 0.14 ? 5 * damp : 0,
      wood: 0.45 * (1 - city) + mean * 2,
    };
    let total = 0;
    for (const k in wts) total += wts[k];
    let t = r * total;
    for (const k in wts) { t -= wts[k]; if (t < 0) return k; }
    return 'meadow';
  }

  /** The rings of the paving of a road network, those of the rural roads apart: [others, rural]. */
  function roadRings(plan) {
    if (!plan.roads || !Rome.roads) return [[], []];
    const rural = (e) => Rome.roadkinds.of(e.kind).rural, { edges, nodes } = plan.roads;
    const of = (es, ns) => Rome.roads.coverPolygons({ edges: es, nodes: ns });
    const mixed = nodes.filter((n) => n.ends.some((e) => !rural(e.edge)));
    return [of(edges.filter((e) => !rural(e)), mixed), of(edges.filter(rural), nodes.filter((n) => n.ends.length && !mixed.includes(n)))];
  }

  /** The ground inside the walls of the camps: no field lies in a court or between two barracks. */
  function campRings(plan) {
    if (!Rome.camps) return [];
    return Rome.camps.camps(plan).map(({ rec, layout }) => {
      const to = Rome.camps.place(rec), [x0, y0, x1, y1] = layout.inside;
      return [to(x0, y0), to(x1, y0), to(x1, y1), to(x0, y1)];
    });
  }

  function index(plan, ground) {
    const empty = { pieces: [], cover: [], standins: new Map(), shapes: [], parcels: [], gates: [] };
    if (!Rome.occupancy || !Rome.vegetation || !plan.bounds) return empty;
    const hard = [], waters = [];
    for (const sh of Rome.occupancy.shapes(plan)) {
      if (sh.kind === 'farms' || sh.kind === 'roads') continue;
      hard.push(ringOf(sh));
      if (sh.kind === 'waters') waters.push(sh.ring);
    }
    if (plan.fill && Array.isArray(plan.fill.cover)) for (const c of plan.fill.cover) if (Array.isArray(c) && c.length >= 3) hard.push(c);
    // a mound of sherds is no farmland: world/groundcover.js lays the sherds
    if (Rome.groundcover && Rome.groundcover.mound && ground) for (const rec of plan.records('landforms') || []) {
      const m = Rome.groundcover.mound(rec, (x, z) => ground.heightAt(x, z));
      if (m) hard.push(m.ring);
    }
    const [paved, rural] = roadRings(plan), camps = campRings(plan);
    const regions = Rome.regions ? Rome.regions.of(plan) : { at: () => ({ level: 1, mod: (s, k, f) => f }) };
    const sig = signature(plan, [hard, paved, rural, camps], regionHash(plan));
    const hit = caches.get(plan);
    if (hit && hit.sig === sig && hit.ground === ground) return hit.found;

    const height = (g) => (g.meshHeightAt ? (x, z) => g.meshHeightAt(x, z) : (x, z) => g.heightAt(x, z));
    const hgt = height(ground);
    const b = plan.bounds, W = Math.ceil((b.maxX - b.minX) / G), H = Math.ceil((b.maxZ - b.minZ) / G), xs = [];
    const occ = new Uint8Array(W * H), way = new Uint8Array(W * H), wet = new Uint8Array(W * H);
    for (const r of hard) mark(b, W, H, occ, r, xs);
    for (const r of paved) mark(b, W, H, way, r, xs);
    const { S, w: sw, h: sh } = integral(occ, way, W, H); // before the rural roads, which are not built-up ground
    for (const r of rural) mark(b, W, H, way, r, xs);
    for (const r of camps) mark(b, W, H, occ, r, xs); // as the rural roads: the fields outside the wall stay what they are
    for (const r of waters) mark(b, W, H, wet, r, xs);
    const dist = distance(occ, W, H), dWay = distance(way, W, H), dWet = distance(wet, W, H);
    const M = G / 3; // m to a unit of a distance
    const share = (x, z, R) => {
      const i = Math.floor((x - b.minX) / (G * COARSE)), j = Math.floor((z - b.minZ) / (G * COARSE));
      const i0 = Math.max(0, i - R), i1 = Math.min(sw, i + R + 1), j0 = Math.max(0, j - R), j1 = Math.min(sh, j + R + 1);
      return (S[j1 * (sw + 1) + i1] - S[j0 * (sw + 1) + i1] - S[j1 * (sw + 1) + i0] + S[j0 * (sw + 1) + i0]) / ((i1 - i0) * (j1 - j0) * COARSE * COARSE);
    };
    // slopes, worked out where they are asked for
    const SG = G * COARSE, slopes = new Float32Array((sw + 1) * (sh + 1)).fill(-1);
    const slopeAt = (x, z) => {
      const i = Math.min(sw, Math.max(0, Math.floor((x - b.minX) / SG))), j = Math.min(sh, Math.max(0, Math.floor((z - b.minZ) / SG))), k = j * (sw + 1) + i;
      if (slopes[k] >= 0) return slopes[k];
      const cx = b.minX + (i + 0.5) * SG, cz = b.minZ + (j + 0.5) * SG, d = SG / 2;
      return (slopes[k] = Math.hypot(ground.heightAt(cx + d, cz) - ground.heightAt(cx - d, cz), ground.heightAt(cx, cz + d) - ground.heightAt(cx, cz - d)) / (2 * d));
    };
    const claimed = new Uint8Array(W * H); // by the number of the district + 1: neighbours in one lattice never overlap
    const cellAt = (x, z) => { const i = Math.floor((x - b.minX) / G), j = Math.floor((z - b.minZ) / G); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };

    const parcels = [], farms = new Map();
    const margin = 14; // m of the edge of the map
    const nDi = Math.ceil((b.maxX - b.minX) / DISTRICT), nDj = Math.ceil((b.maxZ - b.minZ) / DISTRICT);
    const NN = Math.round((CELL - 2 * INSET) / NODE) + 1, du = (CELL - 2 * INSET) / (NN - 1); // the nodes of a cell
    const slope = new Float32Array(NN * NN), field = new Uint8Array(NN * NN), rough = new Uint8Array(NN * NN);
    for (let dj = 0; dj < nDj; dj++) {
      for (let di = 0; di < nDi; di++) {
        const ang = Math.floor(h2(di, dj, 1) * 6) * (Math.PI / 12), ca = Math.cos(ang), sa = Math.sin(ang), own = dj * nDi + di + 1;
        const x0 = b.minX + di * DISTRICT, z0 = b.minZ + dj * DISTRICT, ox = x0 + DISTRICT / 2, oz = z0 + DISTRICT / 2;
        const nn = Math.ceil((DISTRICT * 0.75) / CELL) + 1;
        for (let bj = -nn; bj <= nn; bj++) for (let ai = -nn; ai <= nn; ai++) {
          const lu = ai * CELL, lv = bj * CELL; // cell centre offset in the lattice frame
          const cx = ox + ca * lu - sa * lv, cz = oz + sa * lu + ca * lv;
          // the cells on the seam belong to the district that holds their centre
          if (cx < x0 || cx >= x0 + DISTRICT || cz < z0 || cz >= z0 + DISTRICT) continue;
          const hi = di * 1000 + ai, hj = dj * 1000 + bj;
          const near = share(cx, cz, NEAR), wide = share(cx, cz, WIDE);
          const open = Math.min(1 - ramp(near, FULL_NEAR, NONE_NEAR), 1 - ramp(wide, FULL_WIDE, NONE_WIDE));
          if (open <= 0 || h2(hi, hj, 9) >= open * 2) continue;
          const region = regions.at(cx, cz);
          const rd = region.mod('farms', 'density', LEVEL_DENSITY[region.level] === undefined ? LEVEL_DENSITY[1] : LEVEL_DENSITY[region.level]);
          if (rd <= 0 || h2(hi, hj, 90) >= rd) continue;
          const city = Math.max(ramp(near, 0.03, 0.35), ramp(wide, 0.1, 0.45));
          // which nodes are free
          const h = CELL / 2, at0 = -h + INSET;
          let any = 0;
          for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
            const u = at0 + i * du, v = at0 + j * du, x = cx + ca * u - sa * v, z = cz + sa * u + ca * v, n = j * NN + i, k = cellAt(x, z);
            field[n] = rough[n] = 0;
            if (k < 0 || dist[k] * M < CLEAR || dWay[k] * M < CLEAR_ROAD || (claimed[k] && claimed[k] !== own)) continue;
            if (x < b.minX + margin || x > b.maxX - margin || z < b.minZ + margin || z > b.maxZ - margin) continue;
            const s = (slope[n] = slopeAt(x, z));
            if (s <= FIELD.steep) field[n] = 1;
            if (s <= ROUGH.steep) { rough[n] = 1; any++; }
          }
          if (any < 40) continue;
          // the plots of the cell, in nodes
          const m = NN - 1, half = m >> 1, split = h2(hi, hj, 3), plots = [];
          if (split < 0.55) plots.push([0, 0, m, m]);
          else if (split < 0.85) {
            if (h2(hi, hj, 4) < 0.5) plots.push([0, 0, half - 1, m], [half + 1, 0, m, m]);
            else plots.push([0, 0, m, half - 1], [0, half + 1, m, m]);
          } else plots.push([0, 0, half - 1, half - 1], [half + 1, 0, m, half - 1], [0, half + 1, half - 1, m], [half + 1, half + 1, m, m]);
          plots.forEach((q, n) => {
            let sub = n * 8;
            for (const [ok, rule] of [[field, FIELD], [rough, ROUGH]]) {
              const least = Math.ceil(rule.side / du) + 1;
              for (let t = 0; t < rule.tries; t++) {
                const r = largest(ok, NN, q[0], q[1], q[2], q[3], least, least);
                if (!r || (r[2] - r[0]) * (r[3] - r[1]) * du * du < rule.area) break;
                take(r, sub++, { cx, cz, ang, ca, sa, hi, hj, at0, city, own, block: di + ',' + dj + ',' + Math.floor(ai / BLOCK + 0.5) + ',' + Math.floor(bj / BLOCK + 0.5) });
              }
            }
          });
        }
      }
    }

    /** Makes a parcel of the nodes `r` of the cell `c`. */
    function take(r, sub, c) {
      let steep = 0, sum = 0, n = 0, damp = 0;
      const { ca, sa, at0 } = c;
      for (let j = r[1]; j <= r[3]; j++) for (let i = r[0]; i <= r[2]; i++) {
        const s = slope[j * NN + i];
        steep = Math.max(steep, s); sum += s; n++;
      }
      for (let j = Math.max(0, r[1] - 1); j <= Math.min(NN - 1, r[3] + 1); j++) for (let i = Math.max(0, r[0] - 1); i <= Math.min(NN - 1, r[2] + 1); i++) {
        const u = at0 + i * du, v = at0 + j * du, k = cellAt(c.cx + ca * u - sa * v, c.cz + sa * u + ca * v);
        field[j * NN + i] = rough[j * NN + i] = 0; // with a lane round it
        if (k >= 0) { claimed[k] = c.own; damp = Math.max(damp, 1 - ramp(dWet[k] * M, 25, 70)); }
      }
      const p = { cx: c.cx, cz: c.cz, ang: c.ang, u0: at0 + r[0] * du, u1: at0 + r[2] * du, v0: at0 + r[1] * du, v1: at0 + r[3] * du, hi: c.hi, hj: c.hj, sub, slope: sum / n, steep, city: c.city };
      const rnd = (k) => h2(c.hi, c.hj, sub + k);
      p.type = useOf(rnd(910), p.slope, steep, c.city, damp);
      p.fallow = p.type === 'plough' && rnd(950) < 0.35;
      p.boundary = p.type === 'wood' ? 'none' : ['hedge', 'wall', 'fence', 'none'][((v) => (v < 0.4 ? 0 : v < 0.62 ? 1 : v < 0.84 ? 2 : 3))(rnd(920))];
      p.cypress = p.type !== 'wood' && rnd(930) < 0.2;
      parcels.push(p);
      let f = farms.get(c.block);
      if (!f) farms.set(c.block, (f = { area: 0, parcels: [], r: h2(c.hi, c.hj, 940) }));
      f.area += (p.u1 - p.u0) * (p.v1 - p.v0);
      f.parcels.push(p);
    }

    for (const f of farms.values()) placeFarm(f);

    /** Puts the buildings of a farm in the field of its land that lies best: by a road, on level ground. */
    function placeFarm(f) {
      if (f.area < 7000) return; // too little land: it belongs to a neighbour
      for (const kind of f.r < VILLA ? ['villa', 'farm'] : ['farm']) {
        const [A, B] = YARD[kind];
        let best = null;
        for (const p of f.parcels) {
          if (p.type === 'wood' || p.type === 'osier' || p.u1 - p.u0 < A + 2 * EDGE || p.v1 - p.v0 < B + 2 * EDGE) continue;
          const ca = Math.cos(p.ang), sa = Math.sin(p.ang), Wd = (u, v) => [p.cx + ca * u - sa * v, p.cz + sa * u + ca * v];
          for (const su of [1, -1]) for (const sv of [1, -1]) {
            const u0 = su > 0 ? p.u0 + EDGE : p.u1 - EDGE - A, v0 = sv > 0 ? p.v0 + EDGE : p.v1 - EDGE - B;
            let lo = Infinity, hi = -Infinity;
            for (const [a, c] of [[0, 0], [A, 0], [A, B], [0, B], [A / 2, B / 2]]) { const w = Wd(u0 + a, v0 + c), y = hgt(w[0], w[1]); lo = Math.min(lo, y); hi = Math.max(hi, y); }
            if (hi - lo > (kind === 'villa' ? 2.6 : 2.2)) continue;
            for (const gateA of [false, true]) { // the gate: through the edge the house looks at, or the one beside the yard
              const drive = gateA ? 4.5 : kind === 'villa' ? A / 2 : 11;
              const at = gateA ? [su > 0 ? p.u0 : p.u1, sv > 0 ? v0 + drive : v0 + B - drive] : [su > 0 ? u0 + drive : u0 + A - drive, sv > 0 ? p.v0 : p.v1];
              const gate = Wd(at[0] - (gateA ? su * OUT : 0), at[1] - (gateA ? 0 : sv * OUT)), k = cellAt(gate[0], gate[1]);
              if (k < 0 || dist[k] * M < 3) continue;
              const score = dWay[k] * M + (hi - lo) * 12 + 25 * h2(p.hi, p.hj, p.sub + 970) + (gateA ? 2 : 0);
              if (!best || score < best.score) best = { score, p, su, sv, u0, u1: u0 + A, v0, v1: v0 + B, villa: kind === 'villa', gateA, drive, at, gate, road: dWay[k] * M };
            }
          }
        }
        if (!best) continue;
        best.p.stead = best;
        delete best.p;
        return;
      }
    }

    // file the parcels under the chunks they reach into; they are drawn when those are
    const shapes = [], byChunk = new Map(), cs = plan.chunkSize;
    parcels.forEach((p, n) => {
      const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
      const ring = [[p.u0, p.v0], [p.u1, p.v0], [p.u1, p.v1], [p.u0, p.v1]].map(([u, v]) => [p.cx + ca * u - sa * v, p.cz + sa * u + ca * v]);
      p.id = 'farm-' + n;
      shapes.push({ kind: 'farms', record: { id: p.id }, ring, cover: false });
      p.sig = [p.u0, p.u1, p.v0, p.v1, p.ang * 100, p.stead ? p.stead.u0 * 7 + p.stead.v0 + (p.stead.villa ? 1 : 0) + p.stead.drive + p.stead.road : 0, ...ring.map((q) => hgt(q[0], q[1])), hgt((ring[0][0] + ring[2][0]) / 2, (ring[0][1] + ring[2][1]) / 2)]
        .reduce((a, v) => (Math.imul(a, 31) + Math.round(v * 20)) | 0, p.type.length * 7 + p.hi);
      const bx = ringBox(ring);
      for (let r = plan.chunkRow(bx[1] - 1); r <= plan.chunkRow(bx[3] + 1); r++) for (let c = plan.chunkCol(bx[0] - 1); c <= plan.chunkCol(bx[2] + 1); c++) {
        // does the turned rectangle reach the chunk? its box does; test the chunk against the rectangle's own two axes
        const mx = b.minX + (c + 0.5) * cs - p.cx, mz = b.minZ + (r + 0.5) * cs - p.cz, half = (cs / 2) * (Math.abs(ca) + Math.abs(sa)) + 3;
        const u = ca * mx + sa * mz, v = -sa * mx + ca * mz;
        if (u + half < p.u0 || u - half > p.u1 || v + half < p.v0 || v - half > p.v1) continue;
        const key = c + ',' + r;
        if (!byChunk.has(key)) byChunk.set(key, { c, r, list: [] });
        byChunk.get(key).list.push(p);
      }
    });

    const drawn = new Map(); // parcel and level -> what `partsOf` made; a parcel lies in up to six chunks, which are drawn soon after each other
    /** The items of parcel `p` at a level of detail, by chunk. */
    function partsOf(p, level) {
      const key = p.id + level;
      let made = drawn.get(key);
      if (made) return made;
      const sink = new Sink(plan, level);
      drawParcel(sink, p, height(plan.ground || ground)); // the ground as it was laid out, if it was shaped by hand since
      for (const c of sink.chunks.values()) c.seal();
      drawn.set(key, (made = sink.chunks));
      if (drawn.size > 60) drawn.delete(drawn.keys().next().value);
      return made;
    }

    const pieces = [], standins = new Map();
    for (const [key, { c, r, list }] of byChunk) {
      const id = 'farm@' + key;
      pieces.push({
        id, col: c, row: r, record: { id }, count: list.length, sig: list.reduce((a, p) => (Math.imul(a, 31) + p.sig) | 0, 7) >>> 0,
        get items() {
          const out = [], level = this.detail || 'near';
          for (const p of list) { const part = partsOf(p, level).get(key); if (part) for (const it of part.list()) out.push(it); }
          return out;
        },
      });
      const names = Array.from(new Set(list.map((p) => p.type))), one = names.length === 1 ? TYPES[names[0]] : null;
      const inside = (p) => p.stead && plan.chunkCol(p.stead.gate[0]) === c && plan.chunkRow(p.stead.gate[1]) === r;
      const farm = list.find(inside), words = names.map((t) => TYPES[t][0].toLowerCase());
      standins.set(id, { id, kind: 'farms', title: one ? one[0] : 'Farmland', category: 'open space', grade: 'D', sourceIds: [],
        description: (one ? one[1] : 'Farmland near Rome: ' + words.join(', ') + '.') + (farm ? ' Here stands ' + (farm.stead.villa ? VILLA_NAME : FARMSTEAD) + '.' : '') });
    }
    // the gates, and which way out they lead: from there ruts run to the road (world/tracks.js)
    const gates = parcels.filter((p) => p.stead).map(({ cx, cz, ang, stead: s }) => ({ p: [cx + Math.cos(ang) * s.at[0] - Math.sin(ang) * s.at[1], cz + Math.sin(ang) * s.at[0] + Math.cos(ang) * s.at[1]], dir: s.gateA ? [-s.su * Math.cos(ang), -s.su * Math.sin(ang)] : [s.sv * Math.sin(ang), -s.sv * Math.cos(ang)] }));
    const found = { pieces, cover: [], standins, shapes, parcels, gates };
    caches.set(plan, { sig, ground, found });
    return found;
  }

  /** Draws a piece into `mb`: triangles (walls and houses solid), trees through the vegetation's own draw. */
  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    const plants = [];
    mb.owner(piece.source || 'farms', piece.record.id);
    for (const it of piece.items) {
      if (!it.v) { plants.push(it); continue; }
      mb.solid = solid && !!it.solid;
      mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    }
    mb.solid = solid;
    if (plants.length && Rome.vegetation) Rome.vegetation.draw(mb, Object.create(piece, { items: { value: plants } }), terrain, surf, grade); // not a copy: a piece that was weeded holds the rest in its prototype
    mb.solid = solid;
  }

  /** The parcels of the farmland as it was last worked out (world/animalgen.js puts flocks on the meadows). */
  const NONE = [];
  function parcelsOf(plan) { const hit = caches.get(plan); return hit ? hit.found.parcels : NONE; }

  Rome.farms = { phase: 'late', index, draw, parcelsOf, TYPES, LEVEL_DENSITY, raster: { G, mark, distance, roadRings, ringOf } }; // `raster`: for tools/ruralroads.js
  if (Rome.derived) Rome.derived.register('farms', Rome.farms);
})(window.Rome);
