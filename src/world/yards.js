/**
 * Yards: open ground that nothing else stands on, near a building, is taken over by
 * temporary and semi-permanent things: market booths, cargo heaps, cart parks, tent lines, barrack huts, sheds,
 * workshops, animal pens, timber and stone yards. Derived from the plan and the density regions; nothing is
 * stored. A 'late' derived source (plan/derived.js): it keeps off everything on the ground (world/occupancy.js),
 * the fill's floors and the landmark surrounds, and publishes its ground as occupancy shapes so the vegetation,
 * indexed after it, keeps off.
 *
 * It works on the true shape of the free ground, in three steps:
 *  1 zone    a raster of 2 m cells (the grid of world/surrounds.js): a cell is yard when it is within the region's
 *            `yards.reach` of a building's edge and free. Cells that a street, a floor or a footprint cuts are
 *            kept and clipped to its outline (the terrain's own cover), so the yard meets it edge to edge.
 *  2 ground  nothing is laid on the ground. The zone is handed to the terrain as a raster of wear (one byte per
 *            cell, `wear` in what `index` returns; render/textures.js draws it): the ground is tinted to worn
 *            earth, full strength inside the zone and fading to nothing over FADE metres at its open edge, so a
 *            yard has no outline, no steps and no patches.
 *  3 lots    the zone is divided among scattered seeds (a weighted Voronoi diagram, about 23 m apart), the strips
 *            between them left as lanes, wider ones between groups of lots. Each lot has a type by seed, region
 *            and host, and a heading along the nearest wall of its host, so neighbouring lots line up. Its layout
 *            is rows or groups of K28 parts square to that heading, then a few single things beside what already
 *            stands. Every part is tested against the zone's edge, the lanes and what already stands.
 * What a host is decides what grows round it (`Rome.occupancy.setting`): a monument gets a narrow band of worn
 * ground and nothing on it; a working or military building gets the lots.
 * The region's `yards.fill` sets how many lots are packed and how many are left almost empty; the ground is
 * worn either way. A chunk's parts are capped at CAP triangles: loose things go first.
 * Everything is grade D.
 */
(function (Rome) {
  'use strict';

  const SURF = Rome.surrounds;
  const CELL = SURF.CELL; // m, raster cell (2): the same grid as the surrounds' paving, so the two meet cell to cell
  const SINK = 0.03; // parts stand this far into the drawn ground
  const FADE = 10; // m over which the worn ground fades out at the open edge of a zone
  const HALO = 0.45; // share of the region's reach that the worn ground round a monument takes
  const SOLID = 6; // m from the open edge of a zone before anything stands on it
  const STEEP = 3; // m of ground height across one cell above which it stays natural: cliffs only (parts have their own, gentler limits)
  const PITCH = 23; // m between lot seeds
  const MAIN = 70; // m between the seeds of the wider lanes
  const MAIN_HALF = 2.2; // m, half width of a wider lane
  const CAP = 4000; // triangles of parts in one chunk
  const LOOSE_THIN = 0.1; // the same for the single things set beside what a layout has placed
  const THIN = 0.4; // share of the groups and loose things the layouts ask for that are placed: fewer, tidier groups, more bare floor
  const FAR = 1e9;
  const MODEL = 'K28_yard';
  const K19 = 'K19_street_clutter';

  const TYPES = {
    market: ['Market lot', 'building', 'Rows of booths and awnings with goods heaped between.'],
    cargo: ['Cargo yard', 'building', 'Crates, sacks, casks, amphorae and stone stacked on trampled earth.'],
    carts: ['Cart park', 'open space', 'Carts, wagons and draught animals standing on trampled earth.'],
    tents: ['Tent lines', 'building', 'Rows of hide tents round a larger one.'],
    barracks: ['Barrack huts', 'building', 'Timber barrack huts in rows.'],
    sheds: ['Sheds', 'building', 'Open timber sheds round a yard of stores.'],
    workshop: ['Workshop yard', 'building', 'Open workshops with timber and stone stacked beside them.'],
    pen: ['Animal pen', 'open space', 'Fenced pens with livestock, hay and a trough.'],
    timber: ['Timber yard', 'building', 'Stacks of squared timber and firewood.'],
    open: ['Open lot', 'open space', 'Trampled ground with a few carts, beasts and heaps.'],
  };
  const CIVIL = { market: 24, cargo: 24, carts: 12, sheds: 10, workshop: 9, pen: 5, timber: 8, tents: 4, barracks: 3 };
  const MILITARY = { tents: 32, barracks: 30, carts: 10, sheds: 8, cargo: 10, pen: 5, workshop: 4 };

  // Parts: [model, half length along its +X, half width, solid, steepest ground it stands on]. Sizes from the kit.
  const PART = {
    tent: [MODEL, 1.6, 1.6, false, 0.14], hut: [MODEL, 4.4, 2.2, true, 0.1], shed: [MODEL, 2.2, 1.7, true, 0.12],
    booth: [MODEL, 1.15, 0.85, false, 0.14], crate_pile: [MODEL, 1.3, 0.5, false, 0.22], sack_heap: [MODEL, 1.0, 0.6, false, 0.25],
    beam_stack: [MODEL, 0.7, 0.7, false, 0.22], stone_pile: [MODEL, 1.2, 0.8, false, 0.22], cart: [MODEL, 1.3, 0.6, false, 0.2],
    beast: [MODEL, 1.1, 0.4, false, 0.3], pen: [MODEL, 4.1, 2.6, true, 0.1], workshop: [MODEL, 2.9, 2.0, true, 0.1],
    pavilion: [MODEL, 2.6, 2.1, true, 0.1], awning: [MODEL, 1.6, 1.3, false, 0.14], wagon: [MODEL, 2.2, 0.75, true, 0.16],
    hay_stack: [MODEL, 1.2, 1.2, false, 0.22], trough: [MODEL, 1.1, 0.4, false, 0.14], barrel_pile: [MODEL, 0.95, 0.75, false, 0.2],
    wood_pile: [MODEL, 1.3, 0.6, false, 0.25], oven: [MODEL, 0.9, 0.9, false, 0.14],
    tarp_heap: [MODEL, 2.2, 1.3, false, 0.18], plank_stack: [MODEL, 3.0, 0.75, false, 0.14], stall_row: [MODEL, 3.1, 0.9, false, 0.1],
    amphora_stack: [K19, 1.1, 0.6, false, 0.2], barrels: [K19, 0.9, 0.6, false, 0.2],
  };
  // What is set singly beside what a layout has placed: [part, weight] by lot type, and how much of it.
  const LOOSE = {
    market: [0.5, ['sack_heap', 4], ['crate_pile', 3], ['barrel_pile', 2], ['cart', 2], ['awning', 2], ['amphora_stack', 1]],
    cargo: [1.1, ['crate_pile', 4], ['sack_heap', 4], ['barrel_pile', 3], ['stone_pile', 2], ['beam_stack', 2], ['wagon', 1], ['cart', 2], ['amphora_stack', 1], ['barrels', 1], ['tarp_heap', 3], ['awning', 1]],
    carts: [0.6, ['beast', 5], ['hay_stack', 2], ['trough', 1], ['wood_pile', 1], ['sack_heap', 2], ['cart', 2]],
    tents: [0.3, ['wood_pile', 3], ['sack_heap', 2], ['barrel_pile', 1], ['oven', 1], ['cart', 1]],
    barracks: [0.45, ['wood_pile', 3], ['sack_heap', 2], ['barrel_pile', 2], ['oven', 1], ['trough', 1], ['cart', 1], ['tent', 2]],
    sheds: [0.9, ['crate_pile', 3], ['sack_heap', 3], ['barrel_pile', 2], ['cart', 2], ['wood_pile', 2], ['hay_stack', 1]],
    workshop: [0.7, ['stone_pile', 4], ['beam_stack', 3], ['wood_pile', 2], ['oven', 1], ['crate_pile', 1], ['cart', 1]],
    pen: [0.45, ['hay_stack', 4], ['trough', 2], ['beast', 2], ['cart', 1], ['wood_pile', 1]],
    timber: [0.6, ['beam_stack', 4], ['wood_pile', 4], ['cart', 1], ['wagon', 1]],
    open: [0.9, ['cart', 4], ['wagon', 2], ['beast', 3], ['wood_pile', 2], ['hay_stack', 2], ['sack_heap', 2], ['tent', 1], ['awning', 1], ['tarp_heap', 2]],
  };

  function h2(i, j, k) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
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
  /** Smooth noise in 0..1 with a period of one unit. */
  function noise(x, z, k) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const f = (a, b) => h2(a, b, k) / 4294967296;
    const a = f(i, j), b = f(i + 1, j), c = f(i, j + 1), d = f(i + 1, j + 1);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  }
  function pick(weights, rand) {
    let total = 0;
    for (const k in weights) total += weights[k];
    let t = rand() * total;
    for (const k in weights) { t -= weights[k]; if (t < 0) return k; }
    return Object.keys(weights)[0];
  }

  /**
   * What is in the way, rastered onto the cell corners and the cell centres of the grid: 0 nothing; 1 something the
   * terrain is cut under (streets, footprints, landmark floors, the fill's floors), which a yard may run up to;
   * 2 something it keeps a whole cell off (water, walls, aqueducts, gates).
   */
  function blockRaster(plan, i0, j0, W, N) {
    const corners = new Uint8Array((W + 1) * (N + 1)), centres = new Uint8Array(W * N);
    const mark = (type, box) => {
      for (let pass = 0; pass < 2; pass++) {
        const off = pass ? 0.5 : 0, into = pass ? centres : corners, w = pass ? W : W + 1, n = pass ? N : N + 1;
        const ia = Math.max(i0, Math.ceil(box[0] / CELL - off)), ib = Math.min(i0 + w - 1, Math.floor(box[2] / CELL - off));
        const ja = Math.max(j0, Math.ceil(box[1] / CELL - off)), jb = Math.min(j0 + n - 1, Math.floor(box[3] / CELL - off));
        for (let j = ja; j <= jb; j++) {
          for (let i = ia; i <= ib; i++) {
            const k = (i - i0) + (j - j0) * w;
            if (into[k] < type) into[k] = type;
          }
        }
      }
    };
    // a ring by scanline (even-odd): the crossings of each row of points, filled between pairs
    const ring = (r, type) => {
      let z0 = Infinity, z1 = -Infinity;
      for (const p of r) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let pass = 0; pass < 2; pass++) {
        const off = pass ? 0.5 : 0, into = pass ? centres : corners, w = pass ? W : W + 1, n = pass ? N : N + 1;
        for (let j = Math.max(j0, Math.ceil(z0 / CELL - off)), jb = Math.min(j0 + n - 1, Math.floor(z1 / CELL - off)); j <= jb; j++) {
          const z = (j + off) * CELL, xs = [];
          for (let k = 0; k < r.length; k++) {
            const a = r[k], b = r[(k + 1) % r.length];
            if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
          }
          Rome.geom.ascending(xs);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            for (let i = Math.max(i0, Math.ceil(xs[k] / CELL - off)), ib = Math.min(i0 + w - 1, Math.floor(xs[k + 1] / CELL - off)); i <= ib; i++) {
              const q = (i - i0) + (j - j0) * w;
              if (into[q] < type) into[q] = type;
            }
          }
        }
      }
    };
    for (const s of Rome.occupancy.shapes(plan)) {
      if (s.kind === 'yards') continue;
      if (s.rect) mark(s.cover ? 1 : 2, s.rect);
      else ring(s.ring, s.cover ? 1 : 2);
    }
    if (plan.fill) for (const r of plan.fill.cover) ring(r, 1);
    return { corners, centres };
  }

  /** Two-pass chamfer distance over a W by N grid, in cells, from the cells where `d` is 0; `label` follows the nearest. */
  function chamfer(d, W, N, label) {
    const D = Math.SQRT2;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < W; i++) {
        const c = i + j * W;
        let v = d[c], o = c, u;
        if (i > 0 && (u = Math.fround(d[c - 1] + 1)) < v) { v = u; o = c - 1; }
        if (j > 0) {
          if ((u = Math.fround(d[c - W] + 1)) < v) { v = u; o = c - W; }
          if (i > 0 && (u = Math.fround(d[c - W - 1] + D)) < v) { v = u; o = c - W - 1; }
          if (i < W - 1 && (u = Math.fround(d[c - W + 1] + D)) < v) { v = u; o = c - W + 1; }
        }
        if (o !== c) { d[c] = v; if (label) label[c] = label[o]; }
      }
    }
    for (let j = N - 1; j >= 0; j--) {
      for (let i = W - 1; i >= 0; i--) {
        const c = i + j * W;
        let v = d[c], o = c, u;
        if (i < W - 1 && (u = Math.fround(d[c + 1] + 1)) < v) { v = u; o = c + 1; }
        if (j < N - 1) {
          if ((u = Math.fround(d[c + W] + 1)) < v) { v = u; o = c + W; }
          if (i < W - 1 && (u = Math.fround(d[c + W + 1] + D)) < v) { v = u; o = c + W + 1; }
          if (i > 0 && (u = Math.fround(d[c + W - 1] + D)) < v) { v = u; o = c + W - 1; }
        }
        if (o !== c) { d[c] = v; if (label) label[c] = label[o]; }
      }
    }
  }

  function index(plan, ground) {
    const none = { pieces: [], cover: [], standins: new Map(), shapes: [], wear: null };
    if (!Rome.models.get(MODEL)) return none;
    const regions = Rome.regions ? Rome.regions.of(plan) : null;
    const UNMAPPED = Rome.regions.UNMAPPED;
    let maxReach = UNMAPPED.mod('yards', 'reach');
    if (regions) for (const r of regions.regions) maxReach = Math.max(maxReach, r.mod('yards', 'reach'));
    if (maxReach <= 0) return none;

    // ---------------------------------------------------------------- hosts and the grid round them
    const hosts = [];
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (const host of Rome.occupancy.hosts(plan)) {
      if (host.kind === 'landmarks' && !Rome.models.get(host.record.modelId)) continue;
      if (!plan.builtRecord(host.record, maxReach * 1.2)) continue;
      const fp = SURF.footprint(host);
      if (!fp || fp.edge.length < 4) continue;
      hosts.push({ fp, setting: Rome.occupancy.setting(host) });
      bx0 = Math.min(bx0, fp.box[0]); bz0 = Math.min(bz0, fp.box[1]); bx1 = Math.max(bx1, fp.box[2]); bz1 = Math.max(bz1, fp.box[3]);
    }
    if (!hosts.length) return none;
    const B = plan.area;
    const i0 = Math.floor(Math.max(B.minX, bx0 - maxReach * 1.2) / CELL), j0 = Math.floor(Math.max(B.minZ, bz0 - maxReach * 1.2) / CELL);
    const W = Math.ceil(Math.min(B.maxX, bx1 + maxReach * 1.2) / CELL) - i0, N = Math.ceil(Math.min(B.maxZ, bz1 + maxReach * 1.2) / CELL) - j0;
    if (W < 2 || N < 2) return none;
    const inGrid = (i, j) => i >= i0 && j >= j0 && i < i0 + W && j < j0 + N;
    const at = (i, j) => (i - i0) + (j - j0) * W;

    // distance to the nearest host, in cells, and which host that is
    const dist = new Float32Array(W * N).fill(FAR);
    const label = new Int16Array(W * N).fill(-1);
    hosts.forEach((h, n) => {
      for (const k of h.fp.covered) {
        const i = Math.floor((Math.floor(k / 16384) - 8192) / CELL), j = Math.floor(((k % 16384) - 8192) / CELL); // a surrounds cell key (world/surrounds.js cellKey)
        if (inGrid(i, j)) { dist[at(i, j)] = 0; label[at(i, j)] = n; }
      }
    });
    chamfer(dist, W, N, label);

    // Ground a building encloses (an arena, a court, the passages of the Colosseum) is not open ground: only what
    // can be reached from the edge of the grid without squeezing through a gap under 4 m counts as outside.
    const outside = new Float32Array(W * N).fill(FAR);
    {
      const stack = [];
      const visit = (c) => { if (outside[c] && dist[c] > 1.5) { outside[c] = 0; stack.push(c); } };
      for (let i = 0; i < W; i++) { visit(i); visit(i + (N - 1) * W); }
      for (let j = 0; j < N; j++) { visit(j * W); visit(W - 1 + j * W); }
      while (stack.length) {
        const c = stack.pop(), i = c % W;
        if (i > 0) visit(c - 1);
        if (i < W - 1) visit(c + 1);
        if (c >= W) visit(c - W);
        if (c < W * (N - 1)) visit(c + W);
      }
      chamfer(outside, W, N, null);
    }

    // ---------------------------------------------------------------- 1 zone
    const block = blockRaster(plan, i0, j0, W, N);
    const sur = plan.derivedSources && plan.derivedSources.surrounds;
    const paving = sur && sur.paving;
    // the cells paved by the surrounds; a soft one has its edge cut by distance: the yard floors it under the apron
    const pavedCells = new Uint8Array(W * N);
    if (paving) for (const c of paving.values()) if (!c.soft && inGrid(c.i, c.j)) pavedCells[at(c.i, c.j)] = 1;
    const paved = (i, j) => pavedCells[at(i, j)] === 1;
    const H = (x, z) => ground.heightAt(x, z);
    const Hm = ground.meshHeightAt ? (x, z) => ground.meshHeightAt(x, z) : H;
    const lattice = new Float32Array((W + 1) * (N + 1)).fill(NaN); // the drawn ground at the cell corners, as asked for
    const Hc = (i, j) => {
      const k = (i - i0) + (j - j0) * (W + 1);
      if (lattice[k] !== lattice[k]) lattice[k] = Hm(i * CELL, j * CELL);
      return lattice[k];
    };

    // How far the yards reach at a cell, looked up once per 8 m: the region's reach, which wanders by a fifth
    // either way so a zone on open ground does not end on a circle.
    const RB = 4;
    const RW = Math.ceil(W / RB), reachCache = new Float32Array(RW * Math.ceil(N / RB)).fill(-1);
    const reachAt = (i, j) => {
      const k = Math.floor((i - i0) / RB) + Math.floor((j - j0) / RB) * RW;
      if (reachCache[k] < 0) {
        const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
        reachCache[k] = (regions ? regions.at(x, z) : UNMAPPED).mod('yards', 'reach') * (0.8 + 0.4 * noise(x / 45, z / 45, 7));
      }
      return reachCache[k];
    };
    const cornerHit = (i, j) => block.corners[(i - i0) + (j - j0) * (W + 1)];

    const state = new Uint8Array(W * N); // 0 not yard, 1 yard cut by a street or a floor (ground only), 2 yard
    for (let j = j0; j < j0 + N; j++) {
      for (let i = i0; i < i0 + W; i++) {
        const c = at(i, j);
        // a cell on a host's own edge (distance 0) is kept: the part of it outside the building is floored too
        if (dist[c] * CELL > maxReach * 1.2 || outside[c] > 3.2) continue;
        const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
        if (x < B.minX + CELL || x > B.maxX - CELL || z < B.minZ + CELL || z > B.maxZ - CELL) continue;
        const hst = label[c] >= 0 ? hosts[label[c]] : null;
        if (dist[c] * CELL > reachAt(i, j) * (hst && hst.setting === 'monumental' ? HALO : 1)) continue;
        if (paved(i, j)) continue;
        const hits = [block.centres[c], cornerHit(i, j), cornerHit(i + 1, j), cornerHit(i, j + 1), cornerHit(i + 1, j + 1)];
        const hi = Math.max(...hits), lo = Math.min(...hits);
        if (hi === 2 || lo === 1) continue;
        const hs = [Hc(i, j), Hc(i + 1, j), Hc(i, j + 1), Hc(i + 1, j + 1)];
        if (Math.max(...hs) - Math.min(...hs) > STEEP) continue;
        // An outline can cut a corner of a cell between its sample points: a whole cell is only one nothing cuts,
        // else it counts as a cut one: worn ground, but nothing stands on it.
        let whole = hi === 0;
        if (whole && ground.uncovered) {
          const q = [[i * CELL, j * CELL], [i * CELL, (j + 1) * CELL], [(i + 1) * CELL, (j + 1) * CELL], [(i + 1) * CELL, j * CELL]];
          const left = ground.uncovered(q);
          whole = left.length === 1 && left[0] === q;
        }
        state[c] = whole ? 2 : 1;
      }
    }

    // room: distance in cells from each whole yard cell to the nearest cell that is not one
    const room = new Float32Array(W * N);
    for (let c = 0; c < W * N; c++) room[c] = state[c] === 2 ? FAR : 0;
    chamfer(room, W, N, null);
    /** Metres from (x, z) to the edge of the zone (0 outside it), between cell centres. */
    const roomAt = (x, z) => {
      const fx = x / CELL - 0.5, fz = z / CELL - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      if (!inGrid(i, j) || !inGrid(i + 1, j + 1)) return 0;
      const c = at(i, j), a = room[c], b = room[c + 1], d = room[c + W], e = room[c + W + 1];
      if (Math.min(a, b, d, e) <= 0 && state[at(Math.round(fx), Math.round(fz))] !== 2) return 0;
      return Math.max(0, (a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v - 0.5) * CELL);
    };
    // open: distance in cells from each cell to the nearest natural ground (not yard, with nothing standing on it):
    // the open edge of a zone, where its worn ground fades out and nothing stands
    const open = new Float32Array(W * N);
    for (let c = 0; c < W * N; c++) open[c] = state[c] || block.centres[c] || paved((c % W) + i0, Math.floor(c / W) + j0) ? FAR : 0;
    chamfer(open, W, N, null);
    const openAt = (x, z) => {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
      return inGrid(i, j) ? (open[at(i, j)] - 0.5) * CELL : 0;
    };
    /** The host nearest to (x, z), or null. */
    const hostAt = (x, z) => {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL), n = inGrid(i, j) ? label[at(i, j)] : -1;
      return n >= 0 ? hosts[n] : null;
    };

    // ---------------------------------------------------------------- 3 lots: seeds, lanes, types
    const a0 = Math.floor((i0 * CELL) / PITCH) - 4, b0 = Math.floor((j0 * CELL) / PITCH) - 4;
    const SW = Math.ceil(((i0 + W) * CELL) / PITCH) + 4 - a0, SN = Math.ceil(((j0 + N) * CELL) / PITCH) + 4 - b0;
    const sx = new Float64Array(SW * SN), sz = new Float64Array(SW * SN), sw = new Float64Array(SW * SN), seeds = new Array(SW * SN);
    for (let b = 0; b < SN; b++) {
      for (let a = 0; a < SW; a++) {
        const r = rng(h2(a + a0, b + b0, 11)), k = a + b * SW;
        sx[k] = (a + a0 + 0.5 + (r() - 0.5) * 0.85) * PITCH; sz[k] = (b + b0 + 0.5 + (r() - 0.5) * 0.85) * PITCH; sw[k] = 0.72 + r() * 0.66;
      }
    }
    const seedAt = (a, b) => {
      const k = (a - a0) + (b - b0) * SW;
      return seeds[k] || (seeds[k] = { a, b, x: sx[k], z: sz[k], w: sw[k], info: null });
    };
    const found = { s: null, gap: 0 };
    /** The lot at (x, z) and the distance from there to its boundary (half the lane is taken from each side). */
    const lotAt = (x, z) => {
      const ca = Math.min(Math.max(Math.floor(x / PITCH) - a0, 2), SW - 3), cb = Math.min(Math.max(Math.floor(z / PITCH) - b0, 2), SN - 3);
      let q1 = Infinity, q2 = Infinity, k1 = 0;
      for (let b = cb - 2; b <= cb + 2; b++) {
        for (let k = ca - 2 + b * SW, e = k + 5; k < e; k++) {
          const dx = sx[k] - x, dz = sz[k] - z, q = (dx * dx + dz * dz) / (sw[k] * sw[k]);
          if (q < q1) { q2 = q1; q1 = q; k1 = k; } else if (q < q2) q2 = q;
        }
      }
      found.s = seeds[k1] || seedAt((k1 % SW) + a0, Math.floor(k1 / SW) + b0);
      found.gap = (Math.sqrt(q2) - Math.sqrt(q1)) * 0.5;
      return found;
    };
    const ma0 = Math.floor((i0 * CELL) / MAIN) - 2, mb0 = Math.floor((j0 * CELL) / MAIN) - 2;
    const MW = Math.ceil(((i0 + W) * CELL) / MAIN) + 2 - ma0, MN = Math.ceil(((j0 + N) * CELL) / MAIN) + 2 - mb0;
    const mx = new Float64Array(MW * MN), mz = new Float64Array(MW * MN);
    for (let b = 0; b < MN; b++) {
      for (let a = 0; a < MW; a++) {
        mx[a + b * MW] = (a + ma0 + 0.2 + (h2(a + ma0, b + mb0, 21) / 4294967296) * 0.6) * MAIN;
        mz[a + b * MW] = (b + mb0 + 0.2 + (h2(a + ma0, b + mb0, 22) / 4294967296) * 0.6) * MAIN;
      }
    }
    /** Distance from (x, z) to the nearest wider lane: the boundaries of a coarser diagram. */
    const mainGap = (x, z) => {
      const ca = Math.min(Math.max(Math.floor(x / MAIN) - ma0, 1), MW - 2), cb = Math.min(Math.max(Math.floor(z / MAIN) - mb0, 1), MN - 2);
      let q1 = Infinity, q2 = Infinity;
      for (let b = cb - 1; b <= cb + 1; b++) {
        for (let k = ca - 1 + b * MW, e = k + 3; k < e; k++) {
          const dx = mx[k] - x, dz = mz[k] - z, q = dx * dx + dz * dz;
          if (q < q1) { q2 = q1; q1 = q; } else if (q < q2) q2 = q;
        }
      }
      return (Math.sqrt(q2) - Math.sqrt(q1)) * 0.5;
    };
    /** What a lot is: its region, type, heading and lane, by its seed alone. */
    const infoOf = (s) => {
      if (s.info) return s.info;
      const r = rng(h2(s.a, s.b, 12));
      const reg = regions ? regions.at(s.x, s.z) : UNMAPPED;
      const fill = reg.mod('yards', 'fill');
      const i = Math.floor(s.x / CELL), j = Math.floor(s.z / CELL);
      const host = inGrid(i, j) && label[at(i, j)] >= 0 ? hosts[label[at(i, j)]] : null;
      const mix = Object.assign({}, host && host.setting === 'military' ? MILITARY : CIVIL);
      if (mix.market) mix.market *= reg.mod('edgefill', 'stalls');
      let type = pick(mix, r);
      if (r() > fill) type = 'open';
      // heading: along the nearest wall of the host, so the lots round one building line up with it and each other
      let th = 0;
      if (host) { const n = SURF.nearestEdge(host.fp, s.x, s.z).n; th = Math.atan2(n[0], -n[1]); }
      const busy = fill >= 0.9;
      const lots = !!host && host.setting !== 'monumental'; // a monument's ground stays clear
      return (s.info = { fill, type: fill > 0 && lots ? type : null, th, busy, lane: (busy ? 0.5 : 0.7) + r() * 0.6, seed: h2(s.a, s.b, 13) });
    };

    // ---------------------------------------------------------------- placing
    const items = [];
    const tris = new Map(); // part -> triangles
    const trisOf = (part) => {
      if (!tris.has(part)) {
        const m = Rome.models.get(PART[part][0]), list = m && m[part];
        tris.set(part, list ? list.reduce((n, p) => n + p.indices.length / 3, 0) : -1);
      }
      return tris.get(part);
    };
    const taken = new Map(); // 4 m cell -> [x, z, r] of what stands
    const TB = 4;
    const clash = (x, z, r) => {
      const a = Math.floor(x / TB), b = Math.floor(z / TB);
      for (let i = a - 2; i <= a + 2; i++) {
        for (let j = b - 2; j <= b + 2; j++) {
          const l = taken.get(i * 65536 + j);
          if (!l) continue;
          for (let k = 0; k < l.length; k += 3) if (Math.hypot(l[k] - x, l[k + 1] - z) < l[k + 2] + r + 0.15) return true;
        }
      }
      return false;
    };
    const take = (x, z, r) => {
      const k = Math.floor(x / TB) * 65536 + Math.floor(z / TB);
      if (!taken.has(k)) taken.set(k, []);
      taken.get(k).push(x, z, r);
    };

    function lot(s, cells) {
      const info = infoOf(s);
      if (!info.type) return;
      const rand = rng(info.seed);
      const type = info.type, th = info.th;
      const owner = 'yard-' + s.a + '_' + s.b + '-' + type;
      const cu = Math.cos(th), su = Math.sin(th);
      const jit = (a) => (rand() - 0.5) * a;
      const quarter = () => Math.floor(rand() * 4) * Math.PI / 2;
      const mine = []; // [x, z, r] of what the layout has placed, for the single things set beside it

      /** Stands `part` at world (x, z), its +X along `ang`, if there is room. `o`: loose, scale, free (skip the tests). */
      const putW = (part, x, z, ang, o) => {
        const def = PART[part], n = trisOf(part);
        if (n < 0) return false;
        const sc = (o && o.scale) || 1, hl = def[1] * sc, hw = def[2] * sc;
        const ax = [Math.cos(ang), Math.sin(ang)];
        const circles = [];
        const nc = Math.max(1, Math.round(hl / hw));
        for (let k = 0; k < nc; k++) {
          const t = nc === 1 ? 0 : ((k / (nc - 1)) * 2 - 1) * (hl - hw);
          circles.push([x + ax[0] * t, z + ax[1] * t]);
        }
        if (!(o && o.free)) {
          for (const c of circles) {
            if (roomAt(c[0], c[1]) < hw + 0.1 || openAt(c[0], c[1]) < SOLID) return false;
            const near = hostAt(c[0], c[1]);
            if (!near || near.setting === 'monumental') return false;
            const l = lotAt(c[0], c[1]);
            if (l.s !== s || l.gap < info.lane + hw * 0.5) return false;
            if (mainGap(c[0], c[1]) < MAIN_HALF + hw * 0.5) return false;
            if (clash(c[0], c[1], hw)) return false;
          }
          const ha = H(x + ax[0] * hl, z + ax[1] * hl), hb = H(x - ax[0] * hl, z - ax[1] * hl);
          const hc = H(x + ax[1] * hw, z - ax[0] * hw), hd = H(x - ax[1] * hw, z + ax[0] * hw);
          if (Math.abs(ha - hb) > def[4] * 2 * hl || Math.abs(hc - hd) > def[4] * 2 * hw + 0.05) return false;
        }
        for (const c of circles) take(c[0], c[1], hw);
        if (!(o && o.loose)) mine.push([x, z, Math.max(hl, hw)]);
        const up = (o && o.tall) || sc;
        items.push({ m: def[0], p: part, o: [x, Hm(x, z) - SINK, z], ax, ay: [ax[1], -ax[0]], s: [sc, sc, up], solid: def[3], owner,
          t: n, rank: (o && o.loose ? 1 : 0) + rand() * 0.99 });
        return true;
      };
      /** The same in the lot's frame: x along its heading, v towards the front of a part with yaw 0. */
      const put = (part, x, v, yaw, o) => putW(part, s.x + cu * x + su * v, s.z + su * x - cu * v, th + (yaw || 0), o);
      /** A small block of one kind of heap, square to the lot: nx by nv of them, close together. */
      const group = (part, at, nx, nv) => {
        const ang = th + quarter() + jit(0.08), c = Math.cos(ang), sn = Math.sin(ang), def = PART[part];
        const px = def[1] * 2 + 0.35, pv = def[2] * 2 + 0.35;
        const gx = at[0], gz = at[1];
        for (let a = 0; a < nx; a++) {
          for (let b = 0; b < nv; b++) {
            const lx = (a - (nx - 1) / 2) * px, lv = (b - (nv - 1) / 2) * pv;
            putW(part, gx + c * lx - sn * lv, gz + sn * lx + c * lv, ang + jit(0.08) + (rand() < 0.5 ? Math.PI : 0), { scale: 0.9 + rand() * 0.2 });
          }
        }
      };
      /** A point of the lot, in the world: anywhere in one of its cells. */
      const spot = () => { const c = cells[Math.floor(rand() * cells.length)]; return [((c % W) + i0 + rand()) * CELL, (Math.floor(c / W) + j0 + rand()) * CELL]; };
      // the lot's extent in its own frame, for the layouts in rows
      let xa = Infinity, xb = -Infinity, va = Infinity, vb = -Infinity;
      for (const c of cells) {
        const dx = ((c % W) + i0 + 0.5) * CELL - s.x, dz = (Math.floor(c / W) + j0 + 0.5) * CELL - s.z;
        const x = cu * dx + su * dz, v = su * dx - cu * dz;
        xa = Math.min(xa, x); xb = Math.max(xb, x); va = Math.min(va, v); vb = Math.max(vb, v);
      }
      const area = cells.length * CELL * CELL;
      const count = (per, least) => Math.max(least ? 1 : 0, Math.round((area / per) * THIN * (0.75 + rand() * 0.5)));

      if (type === 'market') {
        const pitch = 5.0;
        if (rand() < 0.3) put('pavilion', jit(4), jit(4), quarter());
        for (let v0 = va + rand() * pitch; v0 <= vb; v0 += pitch + rand() * 0.8) {
          for (const side of [-1, 1]) {
            // each side of the row is its own run of single booths, awnings and longer stalls, with gaps
            for (let x = xa + rand() * 2; x <= xb;) {
              const part = rand() < 0.4 ? 'stall_row' : rand() < 0.2 ? 'awning' : 'booth', len = PART[part][1] * 2;
              if (rand() > 0.15) put(part, x + len / 2, v0 + side * (1.05 + jit(0.2)), (side < 0 ? Math.PI : 0) + jit(0.05), { tall: 0.9 + rand() * 0.25 });
              x += len + 0.3 + rand() * 0.7;
            }
          }
        }
      } else if (type === 'tents') {
        if (rand() < 0.6) put('pavilion', jit(2), jit(2), quarter());
        for (let j = Math.floor(va / 3.8); j <= Math.ceil(vb / 3.8); j++) {
          if (((j % 4) + 4) % 4 === 3) continue; // a street after every three rows
          for (let i = Math.floor(xa / 3.65); i <= Math.ceil(xb / 3.65); i++) {
            if (rand() < 0.06) continue;
            put('tent', i * 3.65 + jit(0.12), j * 3.8 + jit(0.2), jit(0.1));
          }
        }
      } else if (type === 'barracks') {
        for (let j = Math.floor(va / 5.2); j <= Math.ceil(vb / 5.2); j++) {
          for (let i = Math.floor(xa / 9.4); i <= Math.ceil(xb / 9.4); i++) {
            if (rand() < 0.1) { put('tent', i * 9.4 - 2, j * 5.2, 0); put('tent', i * 9.4 + 2, j * 5.2, 0); continue; }
            put('hut', i * 9.4 + jit(0.2), j * 5.2 + jit(0.2), (j & 1 ? Math.PI : 0) + jit(0.04));
          }
        }
      } else if (type === 'cargo') {
        const kinds = ['crate_pile', 'crate_pile', 'sack_heap', 'sack_heap', 'barrel_pile', 'stone_pile', 'beam_stack', 'amphora_stack', 'wood_pile', 'tarp_heap', 'tarp_heap', 'plank_stack'];
        if (rand() < 0.4) put('shed', jit(6), jit(6), quarter());
        for (let n = count(150); n > 0; n--) { const p = spot(); putW(rand() < 0.5 ? 'shed' : 'awning', p[0], p[1], th + quarter() + jit(0.06)); }
        for (let n = count(24, 2); n > 0; n--) group(kinds[Math.floor(rand() * kinds.length)], spot(), 1 + Math.floor(rand() * 3), 1 + Math.floor(rand() * 3));
      } else if (type === 'carts') {
        for (let j = Math.floor(va / 2.9); j <= Math.ceil(vb / 2.9); j++) {
          for (let i = Math.floor(xa / 3.8); i <= Math.ceil(xb / 3.8); i++) {
            if (rand() < 0.15) continue;
            put(rand() < 0.25 ? 'wagon' : 'cart', i * 3.8 + jit(0.5), j * 2.9 + jit(0.3), jit(0.2) + (rand() < 0.5 ? Math.PI : 0));
          }
        }
      } else if (type === 'sheds') {
        for (let n = count(40, 2); n > 0; n--) {
          // its open front towards the middle of the lot, square to the lot's heading
          const p = spot(), a = Math.atan2(p[1] - s.z, p[0] - s.x) - Math.PI / 2;
          putW('shed', p[0], p[1], th + Math.round((a - th) / (Math.PI / 2)) * (Math.PI / 2) + jit(0.06));
        }
        for (let n = count(80, 1); n > 0; n--) group(['crate_pile', 'sack_heap', 'tarp_heap'][Math.floor(rand() * 3)], spot(), 2, 1 + Math.floor(rand() * 2));
      } else if (type === 'workshop') {
        const q = quarter();
        put('workshop', jit(3), jit(3), q);
        for (let n = count(160); n > 0; n--) { const p = spot(); putW('workshop', p[0], p[1], th + quarter() + jit(0.06)); }
        for (let n = count(200, 1); n > 0; n--) { const p = spot(); putW('oven', p[0], p[1], th + quarter()); }
        for (let n = count(60, 2); n > 0; n--) group(rand() < 0.55 ? 'stone_pile' : 'beam_stack', spot(), 1 + Math.floor(rand() * 2), 1 + Math.floor(rand() * 2));
      } else if (type === 'pen') {
        for (let n = count(90, 1) * 2; n > 0; n--) {
          const p = n === 1 ? [s.x, s.z] : spot(), ang = th + (rand() < 0.3 ? Math.PI / 2 : 0) + jit(0.06);
          if (!putW('pen', p[0], p[1], ang)) continue;
          const c = Math.cos(ang), sn = Math.sin(ang);
          for (let b = 2 + Math.floor(rand() * 4); b > 0; b--) {
            const lx = jit(6.4), lv = jit(3.4);
            putW('beast', p[0] + c * lx - sn * lv, p[1] + sn * lx + c * lv, rand() * 6.3, { free: true, loose: true, scale: 0.85 + rand() * 0.3 });
          }
        }
      } else if (type === 'timber') {
        if (rand() < 0.5) put('shed', jit(5), jit(5), quarter());
        for (let n = count(26, 2); n > 0; n--) group(rand() < 0.4 ? 'plank_stack' : rand() < 0.6 ? 'beam_stack' : 'wood_pile', spot(), 2 + Math.floor(rand() * 3), 1 + Math.floor(rand() * 2));
      } else if (type === 'open' && rand() < 0.5) {
        // half the open lots hold a short row of carts; the rest are bare
        for (let k = 0, n = 2 + Math.floor(rand() * 3); k < n; k++) put(rand() < 0.3 ? 'wagon' : 'cart', jit(3), (k - (n - 1) / 2) * 2.4, jit(0.15));
      }

      // single things beside what the layout placed, square to the lot (beasts any way): nothing stands alone
      const loose = LOOSE[type], weights = {};
      for (let k = 1; k < loose.length; k++) weights[loose[k][0]] = loose[k][1];
      const settled = mine.length;
      for (let n = settled ? Math.round((loose[0] * area * LOOSE_THIN) / (info.busy ? 4 : 5)) : 0; n > 0; n--) {
        const b = mine[Math.floor(rand() * settled)], part = pick(weights, rand);
        const a = rand() * Math.PI * 2, d = b[2] + PART[part][1] + 0.4 + rand() * 1.6;
        putW(part, b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d, part === 'beast' ? a : th + quarter() + jit(0.2), { loose: true, scale: 0.85 + rand() * 0.3 });
      }
    }

    // every whole yard cell goes to its lot
    const lots = new Map();
    for (let j = j0; j < j0 + N; j++) {
      for (let i = i0; i < i0 + W; i++) {
        const c = at(i, j);
        if (state[c] !== 2) continue;
        const l = lotAt((i + 0.5) * CELL, (j + 0.5) * CELL);
        if (!lots.has(l.s)) lots.set(l.s, []);
        lots.get(l.s).push(c);
      }
    }
    for (const [s, cells] of lots) lot(s, cells);

    // the chunk cap: loose things are dropped first, then whatever ranks last
    const perChunk = new Map();
    for (const it of items) {
      const k = plan.chunkCol(it.o[0]) + ',' + plan.chunkRow(it.o[2]);
      if (!perChunk.has(k)) perChunk.set(k, []);
      perChunk.get(k).push(it);
    }
    const kept = [];
    let dropped = 0;
    for (const list of perChunk.values()) {
      list.sort((p, q) => p.rank - q.rank);
      let n = 0;
      for (const it of list) {
        if (n + it.t > CAP) { dropped++; continue; }
        n += it.t;
        kept.push(it);
      }
    }

    // ---------------------------------------------------------------- 2 ground: the wear the terrain draws
    // Full inside the zone, fading over FADE at its open edge; carried two cells on under whatever bounds the zone
    // (a street, a floor), so the tint does not thin out where the texture is read between cells there.
    const wear = new Uint8Array(W * N);
    for (let c = 0; c < W * N; c++) {
      if (!state[c]) continue;
      const t = Math.min(1, Math.max(0, ((open[c] - 0.5) * CELL) / FADE));
      wear[c] = Math.round(255 * t * t * (3 - 2 * t));
    }
    for (let pass = 0; pass < 2; pass++) {
      const from = wear.slice();
      for (let j = 1; j < N - 1; j++) {
        for (let i = 1; i < W - 1; i++) {
          const c = i + j * W;
          if (state[c] || open[c] === 0) continue;
          wear[c] = Math.max(from[c], from[c - 1], from[c + 1], from[c - W], from[c + W]);
        }
      }
    }
    const worn = { data: wear, width: W, height: N, x0: i0 * CELL, z0: j0 * CELL, cell: CELL };
    if (Rome.textures && Rome.textures.setWear) Rome.textures.setWear(worn);

    // the zone as occupancy shapes (runs of cells, grown downwards), so the vegetation keeps off it
    const shapes = [];
    let runsAbove = new Map(); // "i0,i1" of a run in the row above -> its rect
    for (let j = j0; j < j0 + N; j++) {
      const runs = new Map();
      let start = -1;
      for (let i = i0; i <= i0 + W; i++) {
        const on = i < i0 + W && state[at(i, j)] > 0 && open[at(i, j)] * CELL >= FADE / 2;
        if (on && start < 0) start = i;
        if (!on && start >= 0) {
          const k = start + ',' + i, r = runsAbove.get(k);
          if (r) { r.rect[3] = (j + 1) * CELL; runs.set(k, r); }
          else { const sh = { kind: 'yards', record: null, rect: [start * CELL, j * CELL, i * CELL, (j + 1) * CELL], cover: false }; shapes.push(sh); runs.set(k, sh); }
          start = -1;
        }
      }
      runsAbove = runs;
    }

    // ---------------------------------------------------------------- pieces by chunk, standins by owner
    const pieces = new Map();
    const standins = new Map();
    for (const it of kept) {
      if (!standins.has(it.owner)) {
        const w = TYPES[it.owner.slice(it.owner.lastIndexOf('-') + 1)];
        standins.set(it.owner, { id: it.owner, title: w[0], category: w[1], description: w[2], grade: 'D' });
      }
      const x = it.o[0], z = it.o[2];
      const col = plan.chunkCol(x), row = plan.chunkRow(z);
      const id = it.owner + '@' + col + ',' + row;
      if (!pieces.has(id)) pieces.set(id, { id, col, row, record: { id: it.owner }, items: [], sig: 0 });
      const p = pieces.get(id);
      p.items.push(it);
      const q = it.o;
      p.sig = (p.sig * 31 + Math.round(q[0] * 100) * 7 + Math.round(q[1] * 100) * 13 + Math.round(q[2] * 100)) >>> 0;
    }
    let cells = 0;
    for (let c = 0; c < W * N; c++) if (state[c]) cells++;
    return { pieces: Array.from(pieces.values()), cover: [], standins, shapes, wear: worn,
      stats: { cells, area: cells * CELL * CELL, lots: lots.size, parts: kept.length, dropped } };
  }

  Rome.yards = { phase: 'late', index, draw: SURF.draw, TYPES, PART, CAP };
  if (Rome.derived) Rome.derived.register('yards', Rome.yards);
})(window.Rome);
