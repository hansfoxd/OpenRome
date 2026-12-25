/**
 * Neighbourhood blocks, the layout half. Pure 2D, like plan/edgefill.js: no
 * three.js and no drawing. Inside each `neighbourhoods` record, every piece of free ground is cut into lanes and
 * lots in five deterministic steps:
 *
 *  1 free ground  a raster of G (1 m) cells, the claim raster of S14: a cell is free when its centre is in a zone
 *                 and in no occupancy shape (world/occupancy.js) and not on a cliff. Connected free cells are one
 *                 block, so the drawn streets cut blocks apart on their own.
 *  2 lanes        while a block has a cell farther than TRIGGER (times the region's `blocks.lanes`) from every
 *                 street and lane, a lane is laid through its farthest cell along the block's shorter axis, turned a
 *                 little, sometimes doglegged, sometimes stopping in a small dead-end court.
 *  3 lots         every street side and lane side next to free ground is a frontage line. Lines are cut into lots,
 *                 convex quadrilaterals A B C D (A B the front, seen from the street left to right), corner lots
 *                 first (the wider street claims the corner), then by street width, then lanes. A lot that runs into
 *                 something loses depth down to MIN_DEPTH, else is dropped. Its sides follow the street's normal, or,
 *                 at the end of a row, the edge of whatever ends the row, so a row meets a crossing street square on.
 *  4 backs        every lot then grows backwards one metre at a time, all lots in turn, to share the ground behind
 *                 them; what is left is a shared court (a large patch beside a lane) or yard ground of its nearest lot.
 *                 Where that leaves a wide bare patch (BARE), a passage is run into it and lots are cut along that, and
 *                 what no passage reaches is a walled garden; not in a quarter of great houses, whose gardens it is.
 *  5 use          each lot gets a type, storeys and quality from the tables below.
 *
 *     Rome.blocks.layout(zones, shapes, roads, regionAt, opts) -> { lots, lanes, courts, blocks, grid, at(x, z), ... }
 *
 * `zones` [{ id, ring, seed, quality, mix, storeysMax, lanes }] (higher id wins an overlap); `shapes` occupancy
 * entries (rect or ring); `roads` the road network (plan/roadnet.js); `regionAt(x, z)` a density region
 * (plan/regions.js). `opts.saved` a saved layout (plan/plots.js), and `opts.fill(x, z)` where its bare ground is to be built on.
 * `opts.height(x, z)` is the ground (for the front rise), `opts.steep` the metres it may differ across 2 m before it is a cliff.
 * Everything random comes from a hash of the zone seed and the place, so an edit far away does not reshuffle a block.
 */
(function (Rome) {
  'use strict';

  // ------------------------------------------------------------------ tunable tables (S14, all estimates)
  const G = 1; // m, layout and claim raster
  const TRIGGER = 26; // m from every street and lane beyond which a lane is cut (times blocks.lanes)
  const MAX_LANES = 40; // per block
  const LANE = { alley: { share: 0.6, width: [2.9, 3.9] }, vicus: { share: 0.4, width: [4, 6] }, dead: { width: [2.2, 3] } }; // dead: one that ends in a court
  const TURN = 8; // degrees either way a lane is turned off the block's axis
  const DEAD_END = 0.25, DEAD_STOP = [0.6, 0.75], DEAD_COURT = [6, 9];
  const DOGLEG = 1 / 3, DOGLEG_OFF = [2, 4], DOGLEG_MIN = 30; // share of lanes over DOGLEG_MIN long that jog sideways
  /**
   * How crooked the lanes are (the record's `lanes`; `auto` takes the variant's `bend`, else AUTO_BEND). `straight` lays them on
   * the block's two axes, turned by TURN at most. The others let the axes drift over the quarter: the heading swings by up to
   * `swing` degrees, over about `scale` m, and each lane by up to `turn` more, so lanes bend and blocks come out as wedges and
   * trapezoids, as the Subura has them on the Marble Plan (Stanford FUR 10g, 10opqr; the amounts are estimates).
   */
  const SAME = 4; // m2 that may differ from the ground a saved layout was made on before it counts as changed
  const BENDS = { slight: { swing: 30, scale: 130, turn: 9 }, crooked: { swing: 50, scale: 100, turn: 14 } };
  const AUTO_BEND = 'slight';
  const BEND_STEP = 12, BEND_MIN = 5; // m between the corners of a bent lane, and the shortest last piece
  const MIN_CHORD = 10; // m: a block narrower than this through its farthest point gets no lane there
  /** Gap between the street's outer edge and a lot's front: [share, min, max]. */
  const GAPS = [[0.6, 0.05, 0.05], [0.3, 0.6, 1.5], [0.1, 1.5, 2.8]];
  /** Frontage classes: share, frontage min and max, depth min and max (m). `great` only on a street of 5 or more. */
  const CLASSES = {
    narrow: { share: 0.25, front: [5, 8], depth: [8, 12] },
    middle: { share: 0.45, front: [9, 15], depth: [10, 16] },
    wide: { share: 0.25, front: [16, 26], depth: [16, 26] },
    great: { share: 0.05, front: [27, 40], depth: [24, 40] },
  };
  const MIN_FRONT = 5, MIN_RISE_FRONT = 4.5, MIN_DEPTH = 5, RISE = 0.8;
  const GROW = 25; // m a lot may grow backwards into the ground behind it
  const COURT_AREA = 150, TINY = 6; // m2
  const PLOT_LEAST = 90, HOLE = 12; // m2: the least ground that whole blocks are cut from, and the least hole they go round
  const PLOT_VACANT = 0.6; // a plot in a whole block is this much less often left empty: it is a large one
  /**
   * Ground the rows of houses leave over is built on from inside: into a patch wider than twice BARE a passage of PASSAGE m runs
   * from the nearest street or lane to its middle and on to its far side, with houses along it, up to ROUNDS times over.
   * It keeps ROOM m from what stands there. What no passage reaches becomes a walled garden, GARDEN m across at the most; its lot
   * has a front of its own, whose name ends in GREEN.
   */
  const widthOf = (kind, t, dead) => { const [a, b] = LANE[dead ? 'dead' : kind].width; return a + (b - a) * t; };
  const BARE = 7, PASSAGE = [2.9, 3.4], ROOM = 2, ROUNDS = 6, GARDEN = 40, GREEN = 'garden';
  const BEHIND = /\.P\d+n*\./; // a front on such a passage; behind a monumental street the blocks along it are central ones (K34)
  const CLASS_CODE = { none: 0, main: 1, side: 2, alley: 3, court: 4 };
  const CLASS_NAME = ['none', 'main', 'side', 'alley', 'court'];

  /** Building types (K09, Variants): floors [min, max], middle of the range, weights by lot class. */
  const TYPES = {
    tabernae: { floors: [1, 1], mid: 1, weights: { narrow: 15, middle: 15, wide: 10, great: 10 }, schema: 'taberna' },
    shophouse: { floors: [2, 3], mid: 2.5, weights: { narrow: 55, middle: 15, wide: 0, great: 0 }, schema: 'insula' },
    house: { floors: [1, 2], mid: 1.5, weights: { narrow: 20, middle: 0, wide: 0, great: 0 }, schema: 'other' },
    insula: { floors: [3, 5], mid: 4, weights: { narrow: 0, middle: 45, wide: 25, great: 0 }, schema: 'insula' },
    court_insula: { floors: [4, 5], mid: 4.5, low: [3, 4], weights: { narrow: 0, middle: 0, wide: 35, great: 80 }, schema: 'insula' },
    domus: { floors: [1, 2], mid: 1.5, weights: { narrow: 0, middle: 10, wide: 15, great: 0 }, schema: 'domus' },
    workshop: { floors: [1, 2], mid: 1.5, weights: { narrow: 10, middle: 15, wide: 15, great: 10 }, schema: 'other' },
    // the great house of K10: atrium behind the fauces, peristyle garden behind that. Only in a zone of density `patrician`.
    domus_grand: { floors: [1, 2], mid: 1.3, weights: { narrow: 0, middle: 10, wide: 45, great: 100 }, schema: 'domus', only: 'patrician' },
    // warehouse types (S15): only in a zone of density `industrial`. horreum: a store round a court, store_hall: a long
    // blank-walled hall of one floor (Porticus Aemilia type), dock_shed: a quay or boat shed open along its front.
    horreum: { floors: [1, 2], mid: 1.4, weights: { narrow: 0, middle: 10, wide: 60, great: 100 }, schema: 'horrea', only: 'industrial' },
    store_hall: { floors: [1, 1], mid: 1, weights: { narrow: 12, middle: 15, wide: 50, great: 80 }, schema: 'horrea', only: 'industrial' },
    dock_shed: { floors: [1, 1], mid: 1, weights: { narrow: 5, middle: 30, wide: 30, great: 20 }, schema: 'horrea', only: 'industrial' },
    // the monumental avenue (K38): only in a zone of density `monumental`. market: shops behind a tall stone arcade, halls
    // above; horrea_court: a warehouse round a court behind the same arcade; hall: a public hall behind a columned porch.
    market: { floors: [2, 3], mid: 2.35, weights: { narrow: 60, middle: 60, wide: 55, great: 25 }, schema: 'taberna', only: 'monumental' },
    horrea_court: { floors: [2, 2], mid: 2, weights: { narrow: 0, middle: 0, wide: 45, great: 75 }, schema: 'horrea', only: 'monumental' },
    hall: { floors: [1, 1], mid: 1, weights: { narrow: 0, middle: 30, wide: 14, great: 0 }, schema: 'other', only: 'monumental' },
  };
  /** What each `mix` doubles. */
  const MIX = { tenements: ['insula', 'court_insula'], houses: ['shophouse', 'domus'], trades: ['tabernae', 'workshop'] };
  const MEAN_STOREYS = 2.8;
  /** Mean quality by the record's `quality`; `auto` is 0.5 times the region's blocks.quality. */
  const QUALITY = { shabby: 0.3, mixed: 0.5, 'well kept': 0.72, auto: 0.5 };
  const QUALITY_BLOCK = 0.12, QUALITY_OWN = 0.2, QUALITY_FRONT = { main: 0.08, side: 0, alley: -0.08, court: -0.04 };
  /**
   * Density variants (the record's `density`): each overrules the region's `blocks` keys for its quarter, and
   * reweights building types (multipliers), vacant kinds, lane widths and how far yards grow, so the four look
   * clearly different. `auto` (or blank) follows the density region alone.
   *  dense      tall court insulae and tenements, narrow alleys, almost every lot built
   *  ordinary   two- to three-floor shophouses and insulae
   *  sparse     one- and two-floor houses and workshops, deep yards and gardens
   *  outskirts  low houses, workshops, timber yards, walled gardens, many vacant lots and wide gaps
   */
  const VARIANTS = {
    dense: { keys: { cover: 0.98, storeys: 1.45, shops: 1.4, lanes: 0.8, grain: 1.2, life: 1.8, quality: 0.8 },
      types: { court_insula: 4, insula: 4, shophouse: 0.35, house: 0.05, domus: 0.2, workshop: 0.3, tabernae: 0.3 }, alley: 0.6, grow: 12, minFloors: 3, narrowInsula: 60, whole: [220, 380, 520, 700], climb: 1.8,
      classes: { narrow: 0.12, middle: 0.46, wide: 0.34, great: 0.08 }, rise: 1.4, split: 'middle' }, // fronts of 10 to 15 m, as at Ostia and on the Marble Plan
    ordinary: { keys: { cover: 0.93, storeys: 1.1, shops: 1, lanes: 1, grain: 1, life: 1, quality: 1 },
      types: { shophouse: 1.2, insula: 3, court_insula: 2.5, house: 0.15, tabernae: 0.35, workshop: 0.45 }, alley: 0.45, grow: 25, minFloors: 2, narrowInsula: 45, whole: [150, 240, 340, 480, 640], climb: 1.6 },
    sparse: { keys: { cover: 0.8, storeys: 0.6, shops: 0.5, lanes: 1.3, grain: 1.2, life: 0.7, quality: 1.05 },
      types: { house: 3, workshop: 2, domus: 1.5, shophouse: 1, tabernae: 0.6, insula: 0.25, court_insula: 0 }, alley: 0.5, grow: 35,
      vacant: { burnt: 1, site: 1, garden: 4, yard: 2 } },
    outskirts: { keys: { cover: 0.55, storeys: 0.45, shops: 0.3, lanes: 1.6, grain: 1.4, life: 0.4, quality: 1 },
      types: { house: 3, workshop: 3, tabernae: 0.4, shophouse: 0.5, domus: 0.5, insula: 0, court_insula: 0 }, alley: 0.4, grow: 40, skip: 0.15,
      vacant: { burnt: 1, site: 1, garden: 5, yard: 5 } },
    /**
     * patrician (K10): the quarter of the rich, AD 211. Few, large lots of one or two floors behind near-blank
     * fronts; great houses with atrium and peristyle, some modest domus and the clients' lodgings; shops only as
     * the two lets beside a door; wide quiet lanes, big blocks, deep gardens, walled horti on the vacant lots.
     */
    patrician: { keys: { cover: 0.82, storeys: 0.65, shops: 0.25, lanes: 1.9, grain: 1.7, life: 0.35, quality: 1.3 },
      classes: { narrow: 0.1, middle: 0.3, wide: 0.4, great: 0.2 }, rise: 3.5, // terraced villas: the front may rise 3.5 before a lot is split
      allow: ['domus_grand', 'domus', 'house', 'shophouse', 'insula'],
      types: { domus_grand: 1, domus: 1.5, house: 0.3, shophouse: 0.08, insula: 0.05 }, alley: 0.15, grow: 40,
      vacant: { hortus: 10, garden: 1, site: 1.2, burnt: 0.2, yard: 0 }, green: true }, // green: what the houses leave over is their garden, not built on (BARE)
  };
  VARIANTS.industrial = {
    /**
     * industrial (S15): warehouses and trades, AD 211. Long storehouses and court horrea of one or two floors with
     * blank street walls, quay sheds, workshops, open stacks (amphorae, sacks, beams); few shops, wide lanes for
     * carts, big lots. The record's `trade` picks what dominates (TRADES).
     */
    industrial: true, bend: 'straight',
    keys: { cover: 0.92, storeys: 0.8, shops: 0.15, lanes: 1.5, grain: 1.5, life: 0.45, quality: 0.9 },
    types: { horreum: 4, store_hall: 1, dock_shed: 1.5, workshop: 1, tabernae: 0.12, shophouse: 0.04, house: 0.03, insula: 0, court_insula: 0, domus: 0 },
    alley: 0.3, grow: 30,
    vacant: { stacks: 6, yard: 3, site: 1, burnt: 0.5, garden: 0.1 },
  };
  VARIANTS.central = {
    /**
     * central: the monumental core, AD 211, where no monument stands. Brick-faced
     * blocks of three to five floors, wall to wall on the street line with no gap, vacant lot or garden; shops in
     * every street bay behind a pier arcade (world/blocks.js draws it); paved lanes and courts. A few shop-houses
     * on the narrowest lots and the odd rich house.
     */
    central: true, flush: true, bend: 'straight',
    keys: { cover: 1, storeys: 1.3, shops: 1.5, lanes: 1.1, grain: 1.25, life: 0.6, quality: 1.25 },
    classes: { narrow: 0.1, middle: 0.4, wide: 0.38, great: 0.12 },
    allow: ['insula', 'court_insula', 'shophouse', 'domus'],
    types: { insula: 3, court_insula: 3, shophouse: 0.4, domus: 0.5 }, alley: 0.25, grow: 30, minFloors: 3, narrowInsula: 40,
  };
  VARIANTS.monumental = {
    /**
     * monumental: the frontage of the processional street, AD 210. No housing:
     * long buildings of two or three tall storeys, shops behind a continuous arcade on a stepped platform, court
     * warehouses and public halls. A front may climb 2.2 m before it is split (the platform's steps take it up).
     */
    monumental: true, flush: true, bend: 'straight',
    keys: { cover: 1, storeys: 1, shops: 1.5, lanes: 1.5, grain: 1.1, life: 0.3, quality: 1.4 },
    classes: { narrow: 0, middle: 0.35, wide: 0.5, great: 0.15 }, rise: 2.2, riseSide: 1.2, split: 'middle',
    depths: { narrow: [14, 18], middle: [16, 22], wide: [20, 27], great: [28, 40] },
    allow: ['market', 'horrea_court', 'hall'], types: {}, alley: 0, grow: 30,
  };
  /** What may stand on a street whose `frontage` is `arcade` (K34, Arcaded streets): blocks over shops, wall to wall. */
  const ARCADE_TYPES = { narrow: { shophouse: 60, insula: 40 }, middle: { insula: 85, shophouse: 15 }, wide: { insula: 55, court_insula: 45 }, great: { insula: 30, court_insula: 70 } };
  const ARCADE_FLOORS = 3, ARCADE_CLASSES = { narrow: 0.12, middle: 0.5, wide: 0.32, great: 0.06 }, ARCADE_RISE = 1.2;
  /** The record's `trade` in an industrial zone: multipliers on the variant's types, and the vacant kinds it wants. */
  const TRADES = {
    general: { types: {}, vacant: {}, workshop: 'Workshop' },
    horrea: { types: { horreum: 3, store_hall: 2, dock_shed: 0.3, workshop: 0.4 }, vacant: { stacks: 8 }, workshop: 'Workshop' },
    docks: { types: { dock_shed: 4, store_hall: 2, horreum: 1, workshop: 0.6 }, vacant: { stacks: 8, yard: 2 }, workshop: 'Quay workshop' },
    tanning: { types: { workshop: 6, horreum: 0.2, store_hall: 0.3, dock_shed: 0.1 }, vacant: { vats: 8, stacks: 1, yard: 1 }, workshop: 'Tannery' },
    pottery: { types: { workshop: 6, horreum: 0.3, store_hall: 0.4, dock_shed: 0.1 }, vacant: { kilns: 6, stacks: 4 }, workshop: 'Pottery' },
    mills: { types: { workshop: 5, store_hall: 0.6, horreum: 0.4, dock_shed: 0.1 }, vacant: { stacks: 3, yard: 1 }, workshop: 'Mill' },
    shipyard: { types: { dock_shed: 6, store_hall: 0.3, horreum: 0.2, workshop: 1 }, vacant: { yard: 8, stacks: 1 }, workshop: 'Shipwright\'s shop' },
    // the bank of the Tiber as the Marble Plan has it (fragment 602): a covered walk along the river, closed rooms behind it. `arcade`: what stands on
    // a street with arcades, by lot class; the flats begin behind this row. The bank before it is kept open (world/quays.js).
    riverside: { types: { horreum: 1.5, store_hall: 2, dock_shed: 0.5, workshop: 1, tabernae: 2 }, vacant: { stacks: 6, yard: 4 }, workshop: 'Workshop',
      arcade: { narrow: { tabernae: 60, shophouse: 25, store_hall: 15 }, middle: { tabernae: 40, store_hall: 40, shophouse: 20 }, wide: { horreum: 45, store_hall: 40, tabernae: 15 }, great: { horreum: 80, store_hall: 20 } } },
  };
  /** Vacant lots by kind: weights at low and high quality. */
  const VACANT = { burnt: [4, 1], site: [1, 3], garden: [2, 3], yard: [3, 2], hortus: [0, 0], stacks: [0, 0], vats: [0, 0], kilns: [0, 0] };

  // ------------------------------------------------------------------ hashing
  function h2(i, j, k) {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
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
  function pick(weights, r) {
    let total = 0;
    for (const k in weights) total += weights[k];
    if (total <= 0) return null;
    let t = r * total;
    for (const k in weights) { t -= weights[k]; if (t < 0) return k; }
    return Object.keys(weights)[0];
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  /** Smooth noise from -1 to 1 over a lattice of 1. */
  function drift(seed, x, z) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, e = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const g = (a, b) => (h2(seed ^ Math.imul(a, 7919), b, 67) / 4294967296) * 2 - 1;
    return lerp(lerp(g(i, j), g(i + 1, j), e(u)), lerp(g(i, j + 1), g(i + 1, j + 1), e(u)), e(v));
  }
  const turned = (d, a) => [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)];
  /** The two sides of a bent lane, `h` m off its line, mitred at the corners, with the outward normal of the left one. */
  function sidesOf(pts, h) {
    const left = [], right = [], nrm = [], m = pts.length;
    const n = (k) => { const a = pts[k], b = pts[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    for (let k = 0; k < m; k++) {
      const a = n(Math.max(0, k - 1)), b = n(Math.min(m - 2, k)), l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      const v = [(a[0] + b[0]) / l, (a[1] + b[1]) / l], r = h / Math.max(0.5, v[0] * a[0] + v[1] * a[1]);
      left.push([pts[k][0] + v[0] * r, pts[k][1] + v[1] * r]);
      right.push([pts[k][0] - v[0] * r, pts[k][1] - v[1] * r]);
      nrm.push(v);
    }
    return { left, right, nrm };
  }
  const range = (r, ab) => lerp(ab[0], ab[1], r());

  function area2(ring) {
    let a = 0;
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a / 2;
  }
  function convex(ring) {
    let sign = 0;
    for (let i = 0; i < ring.length; i++) {
      const o = ring[i], a = ring[(i + 1) % ring.length], b = ring[(i + 2) % ring.length];
      const c = (a[0] - o[0]) * (b[1] - a[1]) - (a[1] - o[1]) * (b[0] - a[0]);
      if (Math.abs(c) < 1e-6) continue;
      if (!sign) sign = Math.sign(c);
      else if (Math.sign(c) !== sign) return false;
    }
    return sign !== 0;
  }

  // ------------------------------------------------------------------ the raster
  /**
   * Calls fn(from, end) for every run of cells whose centres are inside ring (even-odd scanline) or rect, clamped to the grid:
   * the cells `from` up to, not including, `end` of the raster, which lie in one row.
   * Grid cell (i, j), number i + j W, has its centre at ((i0 + i + 0.5) G, (j0 + j + 0.5) G).
   */
  function runs(grid, shape, fn) {
    const { i0, j0, W, N } = grid;
    if (shape.rect) {
      const r = shape.rect;
      const ia = Math.max(0, Math.ceil(r[0] / G - 0.5) - i0), ib = Math.min(W - 1, Math.floor(r[2] / G - 0.5) - i0);
      const ja = Math.max(0, Math.ceil(r[1] / G - 0.5) - j0), jb = Math.min(N - 1, Math.floor(r[3] / G - 0.5) - j0);
      if (ia <= ib) for (let j = ja; j <= jb; j++) fn(ia + j * W, ib + 1 + j * W);
      return;
    }
    const ring = shape.ring || shape;
    let z0 = Infinity, z1 = -Infinity;
    for (const p of ring) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const ja = Math.max(0, Math.ceil(z0 / G - 0.5) - j0), jb = Math.min(N - 1, Math.floor(z1 / G - 0.5) - j0);
    const xs = [];
    for (let j = ja; j <= jb; j++) {
      const z = (j0 + j + 0.5) * G;
      xs.length = 0;
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k], b = ring[(k + 1) % ring.length];
        if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      Rome.geom.ascending(xs);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const ia = Math.max(0, Math.ceil(xs[k] / G - 0.5) - i0), ib = Math.min(W - 1, Math.floor(xs[k + 1] / G - 0.5) - i0);
        if (ia <= ib) fn(ia + j * W, ib + 1 + j * W);
      }
    }
  }

  /** `runs`, a cell at a time: fn(i, j). */
  function scan(grid, shape, fn) {
    runs(grid, shape, (from, end) => {
      const j = Math.floor(from / grid.W), row = j * grid.W;
      for (let c = from; c < end; c++) fn(c - row, j);
    });
  }

  /**
   * The patches of cells that touch side to side and have the same `key` (a cell with a key below 0 is in none), numbered by
   * their first cell. Put together from the runs along the rows, not cell by cell. Returns, for each, its number of `cells`,
   * its `box`, its first cell (`anchor`) and its `runs`: [from, end, ...].
   */
  function patches(key, W, N) {
    const from = [], end = [], up = []; // each run, and an earlier one of the same patch (itself: the first of all)
    const first = (r) => { while (up[r] !== r) r = up[r] = up[up[r]]; return r; };
    let above = 0; // the first run of the row before
    for (let j = 0; j < N; j++) {
      const own = from.length, row = j * W;
      let a = above;
      for (let c = row; c < row + W;) {
        const v = key[c], c0 = c;
        while (++c < row + W && key[c] === v);
        if (v < 0) continue;
        const r = from.length;
        from.push(c0); end.push(c); up.push(r);
        while (a < own && end[a] + W <= c0) a++;
        for (let b = a; b < own && from[b] + W < c; b++) {
          if (key[from[b]] !== v) continue;
          const p = first(b), q = first(r);
          if (p < q) up[q] = p; else up[p] = q;
        }
      }
      above = own;
    }
    const out = [], at = new Map();
    for (let r = 0; r < from.length; r++) {
      const f = first(r), i = from[r] % W, j = (from[r] - i) / W, k = end[r] - from[r];
      let p = at.get(f);
      if (!p) { at.set(f, (p = { cells: 0, box: [W, N, -1, -1], anchor: from[r], runs: [] })); out.push(p); }
      p.cells += k;
      p.runs.push(from[r], end[r]);
      const b = p.box;
      if (i < b[0]) b[0] = i; if (i + k - 1 > b[2]) b[2] = i + k - 1; if (j < b[1]) b[1] = j; if (j > b[3]) b[3] = j;
    }
    return out;
  }

  function boxOf(s) {
    if (s.rect) return s.rect;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of s.ring || s) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  }

  /** Two-pass chamfer distance in cells from the cells where d is 0. */
  function chamfer(d, W, N, ia, ja, ib, jb) {
    const D = Math.SQRT2;
    ia = ia || 0; ja = ja || 0; ib = ib === undefined ? W - 1 : ib; jb = jb === undefined ? N - 1 : jb;
    for (let j = ja; j <= jb; j++) {
      for (let i = ia; i <= ib; i++) {
        const c = i + j * W;
        let v = d[c];
        if (i > ia && d[c - 1] + 1 < v) v = d[c - 1] + 1;
        if (j > ja) {
          if (d[c - W] + 1 < v) v = d[c - W] + 1;
          if (i > ia && d[c - W - 1] + D < v) v = d[c - W - 1] + D;
          if (i < ib && d[c - W + 1] + D < v) v = d[c - W + 1] + D;
        }
        d[c] = v;
      }
    }
    for (let j = jb; j >= ja; j--) {
      for (let i = ib; i >= ia; i--) {
        const c = i + j * W;
        let v = d[c];
        if (i < ib && d[c + 1] + 1 < v) v = d[c + 1] + 1;
        if (j < jb) {
          if (d[c + W] + 1 < v) v = d[c + W] + 1;
          if (i < ib && d[c + W + 1] + D < v) v = d[c + W + 1] + D;
          if (i > ia && d[c + W - 1] + D < v) v = d[c + W - 1] + D;
        }
        d[c] = v;
      }
    }
  }

  const tierOf = (quality) => (quality < 0.38 ? 'shabby' : quality >= 0.68 ? 'well kept' : 'ordinary');

  /** The ground of a lane as polygons, one a stretch, and its court. */
  function lanePolys(ln) {
    const polys = [];
    if (ln.bent) {
      const P = ln.points, e = P.length - 1, on = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + ((b[0] - a[0]) / l) * 0.5, b[1] + ((b[1] - a[1]) / l) * 0.5]; };
      const S = sidesOf([on(P[1], P[0])].concat(P.slice(1, e), [on(P[e - 1], P[e])]), ln.width / 2);
      for (let k = 0; k < e; k++) polys.push([S.left[k], S.left[k + 1], S.right[k + 1], S.right[k]]);
    } else for (let k = 0; k + 1 < ln.points.length; k++) {
      const p = ln.points[k], q = ln.points[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-6) continue;
      const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, h = ln.width / 2;
      // runs a little past its ends so it opens fully onto what it meets
      const a = [p[0] - ux * 0.5, p[1] - uz * 0.5], e = [q[0] + ux * 0.5, q[1] + uz * 0.5];
      polys.push([[a[0] - uz * h, a[1] + ux * h], [e[0] - uz * h, e[1] + ux * h], [e[0] + uz * h, e[1] - ux * h], [a[0] + uz * h, a[1] - ux * h]]);
    }
    if (ln.court) polys.push(ln.court);
    return polys;
  }

  // ------------------------------------------------------------------ layout
  function layout(zones, shapes, roads, regionAt, opts) {
    const steps = layoutSteps(zones, shapes, roads, regionAt, opts);
    let r;
    do r = steps.next(); while (!r.done);
    return r.value;
  }

  /** `layout` in steps: it stops between its parts, so that the game can go on in between. */
  function* layoutSteps(zones, shapes, roads, regionAt, opts) {
    opts = opts || {};
    const empty = { lots: [], lanes: [], courts: [], blocks: [], grid: null, at: () => null, classAt: () => 0, ground: () => 0 };
    const zs = zones.filter((z) => Array.isArray(z.ring) && z.ring.length >= 3).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (!zs.length) return empty;
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (const z of zs) { const b = boxOf(z.ring); bx0 = Math.min(bx0, b[0]); bz0 = Math.min(bz0, b[1]); bx1 = Math.max(bx1, b[2]); bz1 = Math.max(bz1, b[3]); }
    const M = 4;
    const i0 = Math.floor(bx0 / G) - M, j0 = Math.floor(bz0 / G) - M;
    const W = Math.ceil(bx1 / G) + M - i0, N = Math.ceil(bz1 / G) + M - j0;
    const grid = { i0, j0, W, N, G };
    const n = W * N;
    const cx = (i) => (i0 + i + 0.5) * G, cz = (j) => (j0 + j + 0.5) * G;
    const cellOf = (x, z) => { const i = Math.floor(x / G) - i0, j = Math.floor(z / G) - j0; return i < 0 || j < 0 || i >= W || j >= N ? -1 : i + j * W; };
    const gbox = [i0 * G, j0 * G, (i0 + W) * G, (j0 + N) * G];
    const touches = (b) => b[2] >= gbox[0] && b[0] <= gbox[2] && b[3] >= gbox[1] && b[1] <= gbox[3];

    // 1 ---------------------------------------------------------------- free ground
    const zone = new Int16Array(n).fill(-1);
    zs.forEach((z, k) => runs(grid, z.ring, (a, b) => zone.fill(k, a, b)));
    const occ = new Uint8Array(n); // 1 taken by something on the ground
    for (const s of shapes) if (touches(boxOf(s))) runs(grid, s, (a, b) => occ.fill(1, a, b));
    const cls = new Uint8Array(n); // class of the street or lane a cell is part of (CLASS_CODE)
    const roadEdges = (roads && roads.edges) || [];
    const RK = Rome.roadkinds;
    // a route through a square (`unseen`) is open ground people cross, not an alley: what faces it has shops by its width
    const classOfEdge = (e) => (RK && RK.of(e.kind).alley && !RK.of(e.kind).unseen ? CLASS_CODE.alley : e.width >= 5 ? CLASS_CODE.main : CLASS_CODE.side);
    for (const e of roadEdges) {
      const S = e.samples;
      if (!S || S.length < 2) continue;
      const code = classOfEdge(e);
      for (let k = 0; k + 1 < S.length; k++) {
        const a = S[k], b = S[k + 1];
        const q = [[a.x + a.nx * a.half, a.z + a.nz * a.half], [b.x + b.nx * b.half, b.z + b.nz * b.half], [b.x - b.nx * b.half, b.z - b.nz * b.half], [a.x - a.nx * a.half, a.z - a.nz * a.half]];
        if (touches(boxOf(q))) runs(grid, q, (from, end) => { for (let c = from; c < end; c++) if (!cls[c] || code < cls[c]) cls[c] = code; });
      }
    }
    for (const node of (roads && roads.nodes) || []) {
      if (node.ring && node.ring.length >= 3 && touches(boxOf(node.ring))) runs(grid, node.ring, (a, b) => cls.fill(CLASS_CODE.main, a, b));
    }
    const free = new Uint8Array(n);
    {
      // a cliff is left natural: more than `opts.steep` m between the four points a metre off the cell's centre. Four cells ask
      // for the height at each of those points, so it is kept
      const steep = opts.height && opts.steep > 0 ? opts.steep : 0, L = W + 2, hs = steep ? new Float64Array(L * (N + 2)).fill(NaN) : null;
      const height = (i, j) => { const k = i + j * L, h = hs[k]; return h === h ? h : (hs[k] = opts.height(cx(i - 1), cz(j - 1))); };
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < W; i++) {
          const c = i + j * W;
          if (zone[c] < 0 || occ[c] || cls[c]) continue;
          if (steep) {
            const p = height(i, j), q = height(i + 2, j), r = height(i, j + 2), s = height(i + 2, j + 2);
            if (Math.max(p, q, r, s) - Math.min(p, q, r, s) > steep) continue;
          }
          free[c] = 1;
        }
      }
    }

    // A saved layout (plan/plots.js) stands as it was saved. Where the free ground is no longer what it was laid out on (a street
    // drawn through it, a monument moved, the outline changed), only what is hit goes, and only that ground is laid out anew.
    const saved = opts.saved || null;
    const Index = n < 900000 ? Int16Array : Int32Array; // lots, lanes and courts take far more than 30 cells each
    const claim = new Index(n).fill(-1); // lot index; -2 the strip in front of a lot (the street-edge fill's); -3 and below: the yard ground of lot -3 - it
    let gone = null, open = null; // cells taken since the layout was saved; with a saved layout, the ones that may be built on anew
    if (saved) {
      const diff = [], was = saved.cells(grid);
      for (let c = 0; c < n; c++) if (was[c] !== free[c]) diff.push(c);
      if (diff.length >= SAME) {
        gone = new Uint8Array(n); open = new Uint8Array(n);
        for (const c of diff) if (free[c]) reopen(c); else gone[c] = 1;
      }
    }
    function reopen(c) {
      const i = c % W, j = (c - i) / W;
      for (let b = Math.max(0, j - 2); b <= Math.min(N - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(W - 1, i + 2); a++) open[a + b * W] = 1;
    }
    /** True when something is laid out here; else the saved layout stands as it is, and what only a new one needs is left out. */
    const fresh = !saved || !!open || !!opts.fill;
    /** Ground a new lot or lane keeps off: 1 beside things set down by hand, 2 where only a lane would run into them. */
    let kept = fresh ? new Uint8Array(n) : null;
    if (fresh) for (const [x, z, half] of opts.keepOff || []) {
      for (const [d, v] of [[half + 2, 2], [half + 0.7, 1]]) {
        if (touches([x - d, z - d, x + d, z + d])) runs(grid, { rect: [x - d, z - d, x + d, z + d] }, (a, b) => kept.fill(v, a, b));
      }
    }

    // blocks: connected free cells
    let block = new Int32Array(n).fill(-1);
    const blocks = [];
    {
      const key = new Int16Array(n);
      for (let c = 0; c < n; c++) key[c] = free[c] ? zone[c] : -1;
      for (const p of patches(key, W, N)) {
        const index = blocks.length;
        blocks.push({ index, zone: zone[p.anchor], cells: p.cells, box: p.box, anchor: p.anchor });
        for (let r = 0; r < p.runs.length; r += 2) block.fill(index, p.runs[r], p.runs[r + 1]);
      }
    }
    const zoneSeed = zs.map((z) => (Number.isFinite(z.seed) ? z.seed | 0 : hashStr(z.id)));
    const regionOf = (x, z) => (regionAt ? regionAt(x, z) : null);
    const variant = zs.map((z) => VARIANTS[z.density] || null);
    /** A density key at (x, z) in zone zi: the zone's variant, else its density region. */
    const mod = (x, z, key, zi) => {
      const v = zi >= 0 && variant[zi];
      if (v && Number.isFinite(v.keys[key])) return v.keys[key];
      const r = regionOf(x, z);
      return r ? r.mod('blocks', key) : 1;
    };

    // block axis: the heading of the street that runs along most of its edge; else the zone's longest edge
    if (fresh) for (const b of blocks) {
      const tally = new Map();
      for (const e of roadEdges) {
        const S = e.samples;
        if (!S) continue;
        for (const s of S) {
          for (const side of [1, -1]) {
            const c = cellOf(s.x + s.nx * side * (s.half + 1.5), s.z + s.nz * side * (s.half + 1.5));
            if (c >= 0 && block[c] === b.index) {
              const t = tally.get(e) || { n: 0, tx: 0, tz: 0 };
              // headings are folded to a half turn so opposite directions add up
              const fx = s.tx >= 0 ? s.tx : -s.tx, fz = s.tx >= 0 ? s.tz : -s.tz;
              t.n++; t.tx += fx; t.tz += fz;
              tally.set(e, t);
            }
          }
        }
      }
      let best = null;
      for (const t of tally.values()) if (!best || t.n > best.n) best = t;
      if (best && Math.hypot(best.tx, best.tz) > 0) {
        const l = Math.hypot(best.tx, best.tz);
        b.axis = [best.tx / l, best.tz / l];
      } else {
        const ring = zs[b.zone].ring;
        let L = 0;
        b.axis = [1, 0];
        for (let k = 0; k < ring.length; k++) {
          const p = ring[k], q = ring[(k + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (l > L) { L = l; b.axis = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }
        }
      }
    }

    // 2 ---------------------------------------------------------------- lanes
    yield;
    const lane = new Index(n).fill(-1); // lane index of a lane cell
    const lanes = [];
    let access = null; // how far a cell is from a street or lane
    if (fresh) {
      access = new Float32Array(n);
      for (let c = 0; c < n; c++) access[c] = cls[c] ? 0 : 1e9;
      chamfer(access, W, N);
    }
    const stampLane = (ln, b) => {
      const polys = (ln.polys = lanePolys(ln));
      for (const poly of polys) {
        runs(grid, poly, (from, end) => {
          for (let c = from; c < end; c++) {
            if ((b && block[c] !== b.index) || !free[c] || claim[c] !== -1) continue;
            free[c] = 0; lane[c] = ln.index; cls[c] = ln.code;
            if (access) access[c] = 0;
          }
        });
      }
    };
    /** The block that most of a way lies in, or -1. */
    const blockOf = (points) => {
      const tally = new Map();
      let best = -1;
      for (let k = 0; k + 1 < points.length; k++) {
        const p = points[k], q = points[k + 1], m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1])));
        for (let t = 0; t < m; t++) {
          const c = cellOf(lerp(p[0], q[0], (t + 0.5) / m), lerp(p[1], q[1], (t + 0.5) / m)), b = c >= 0 ? block[c] : -1;
          if (b < 0) continue;
          tally.set(b, (tally.get(b) || 0) + 1);
          if (best < 0 || tally.get(b) > tally.get(best)) best = b;
        }
      }
      return best;
    };
    const inBlock = (x, z, b) => { const c = cellOf(x, z); return c >= 0 && block[c] === b.index && free[c] && !kept[c] && (!open || open[c]) && !(beside && beside[c]); };
    /** Distance from p along d until the block ends (0.5 m steps). */
    const reach = (p, d, b, max) => {
      let t = 0;
      while (t < max && inBlock(p[0] + d[0] * (t + 0.5), p[1] + d[1] * (t + 0.5), b)) t += 0.5;
      return t;
    };
    const lots = [];
    let beside = null; // the lots that still stand and a lane's half width round them
    const usedIds = new Set();
    const own = (id) => { while (usedIds.has(id)) id += 'n'; usedIds.add(id); return id; };
    if (saved) {
      const lost = new Set();
      for (const l of saved.lanes) {
        const ln = Object.assign(l, { index: lanes.length, zone: zs[0].id });
        if (open) { // a lane that has lost most of its way goes
          let on = 0, all = 0;
          for (let k = 0; k + 1 < ln.points.length; k++) {
            const p = ln.points[k], q = ln.points[k + 1], m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1])));
            for (let t = 0; t < m; t++) { const c = cellOf(lerp(p[0], q[0], (t + 0.5) / m), lerp(p[1], q[1], (t + 0.5) / m)); all++; if (c >= 0 && free[c]) on++; }
          }
          if (on < all / 2) { lost.add(ln.id); continue; }
        }
        usedIds.add(ln.id);
        lanes.push(ln);
        ln.block = blockOf(ln.points); // blocks are numbered anew each time, and a change of the ground shifts the numbers
        stampLane(ln, open || ln.block < 0 ? null : { index: ln.block });
      }
      for (const l of saved.lots) {
        const lot = Object.assign(l, { index: lots.length, zone: zs[0].id, zoneIndex: 0, kept: true });
        if (open) {
          const [A, B] = lot.ring, [sA, sB] = lot.sides, [dA, dB] = lot.dirs;
          const m = [(sA[0] / dA + sB[0] / dB) / 2, (sA[1] / dA + sB[1] / dB) / 2], base = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          // its street or lane is gone, or something stands in it: it goes, or gives up its back
          let hit = Infinity, lone = lost.has(lot.front.lane);
          for (const t of [0.25, 0.5, 0.75]) {
            const d = lot.push + lot.gap + 0.8, c = cellOf(lerp(A[0], B[0], t) - m[0] * d, lerp(A[1], B[1], t) - m[1] * d);
            if (c < 0 || (free[c] && open[c] && !cls[c])) lone = true;
          }
          scan(grid, lot.ring, (i, j) => { if (gone[i + j * W]) hit = Math.min(hit, (cx(i) - base[0]) * m[0] + (cz(j) - base[1]) * m[1]); });
          const depth = hit < Infinity ? Math.floor(hit - 0.6) : lot.depth;
          if (lone || depth < MIN_DEPTH) { scan(grid, lot.ring, (i, j) => reopen(i + j * W)); continue; }
          if (depth < lot.depth) {
            scan(grid, lot.ring, (i, j) => reopen(i + j * W));
            lot.depth = depth; lot.built = Math.min(lot.built, depth);
            lot.ring = [A, B, [B[0] + sB[0] * depth / dB, B[1] + sB[1] * depth / dB], [A[0] + sA[0] * depth / dA, A[1] + sA[1] * depth / dA]];
          }
        }
        usedIds.add(lot.id);
        lots.push(lot);
        claimLot(lot);
      }
      if (opts.fill) { // everything stands as it was saved, and what is bare may be built on
        open = open || new Uint8Array(n);
        for (let c = 0; c < n; c++) if (free[c] && claim[c] === -1 && opts.fill(cx(c % W), cz((c - (c % W)) / W))) open[c] = 1;
      }
      if (open) {
        beside = new Uint8Array(n);
        for (let c = 0; c < n; c++) if (claim[c] >= 0) { const i = c % W, j = (c - i) / W; for (let b = Math.max(0, j - 2); b <= Math.min(N - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(W - 1, i + 2); a++) beside[a + b * W] = 1; }
        chamfer(access, W, N);
      }
    }
    /** Takes a lot's cells, and the strip between the street and its front, which belongs to the street-edge fill. */
    function claimLot(lot) {
      const [A, B] = lot.ring, [sA, sB] = lot.sides, [dA, dB] = lot.dirs, d = lot.push + lot.gap;
      runs(grid, lot.ring, (from, end) => { for (let q = from; q < end; q++) if (claim[q] === -1) claim[q] = lot.index; });
      if (lot.front.line === 'street' && lot.gap > 0.3) {
        const A0 = [A[0] - sA[0] * d / dA, A[1] - sA[1] * d / dA], B0 = [B[0] - sB[0] * d / dB, B[1] - sB[1] * d / dB];
        runs(grid, [A0, B0, B, A], (from, end) => { for (let q = from; q < end; q++) if (claim[q] === -1 && free[q]) claim[q] = -2; });
      }
    }
    const bendOf = (z) => (z.lanes === 'straight' || BENDS[z.lanes] ? z.lanes : (VARIANTS[z.density] || {}).bend || AUTO_BEND);
    if (fresh) for (const b of blocks) {
      const zrec = zs[b.zone];
      if (zrec.lanes === 'none' || b.cells < 200) continue;
      const ia = Math.max(0, b.box[0] - 2), ja = Math.max(0, b.box[1] - 2), ib = Math.min(W - 1, b.box[2] + 2), jb = Math.min(N - 1, b.box[3] + 2);
      const r = rng(h2(zoneSeed[b.zone], b.anchor, 31));
      const skip = new Uint8Array((ib - ia + 1) * (jb - ja + 1));
      const bend = BENDS[bendOf(zrec)] || null;
      /** From p along the drifting axis `d` (turned by `t` more) to the block's end: the corners passed, p left out, and the length. */
      const trace = (p, d, t) => {
        const pts = [];
        let q = p, len = 0, since = 0, dir = d;
        while (len < 400) {
          if (since === 0) dir = turned(d, t + (drift(zoneSeed[b.zone], q[0] / bend.scale, q[1] / bend.scale) * bend.swing * Math.PI) / 180);
          const o = [q[0] + dir[0] * 0.5, q[1] + dir[1] * 0.5];
          if (!inBlock(o[0], o[1], b)) break;
          q = o; len += 0.5; since += 0.5;
          if (since >= BEND_STEP) { pts.push(q); since = 0; }
        }
        // a last piece too short to build on is drawn into the one before it
        if (since > 0) { if (since < BEND_MIN && pts.length) pts.pop(); pts.push(q); }
        return { pts, len, dir };
      };
      for (let count = 0; count < MAX_LANES; count++) {
        let far = -1, fd = 0;
        for (let j = ja; j <= jb; j++) {
          for (let i = ia; i <= ib; i++) {
            const c = i + j * W;
            if (block[c] !== b.index || !free[c] || (open && (!open[c] || claim[c] !== -1)) || skip[(i - ia) + (j - ja) * (ib - ia + 1)]) continue;
            if (access[c] > fd) { fd = access[c]; far = c; }
          }
        }
        if (far < 0) break;
        const fi = far % W, fj = (far - fi) / W;
        const px = cx(fi), pz = cz(fj);
        if (fd * G <= TRIGGER * mod(px, pz, 'lanes', b.zone)) break;
        const p = [px, pz];
        const ax = b.axis, nx = [-ax[1], ax[0]];
        if (bend) {
          const back = (d) => [-d[0], -d[1]], sum = (d) => trace(p, d, 0).len + trace(p, back(d), 0).len;
          const base = sum(ax) <= sum(nx) ? ax : nx, t = ((r() * 2 - 1) * bend.turn * Math.PI) / 180;
          let f = trace(p, base, t), g = trace(p, back(base), t);
          if (f.len + g.len < MIN_CHORD) {
            for (let j = Math.max(ja, fj - 3); j <= Math.min(jb, fj + 3); j++) for (let i = Math.max(ia, fi - 3); i <= Math.min(ib, fi + 3); i++) skip[(i - ia) + (j - ja) * (ib - ia + 1)] = 1;
            continue;
          }
          const met = (e, from) => { const q = e.pts.length ? e.pts[e.pts.length - 1] : from, c = cellOf(q[0] + e.dir[0] * 1.5, q[1] + e.dir[1] * 1.5); return c >= 0 ? cls[c] : 0; };
          let code = r() < (variant[b.zone] ? 1 - variant[b.zone].alley : LANE.vicus.share) ? CLASS_CODE.side : CLASS_CODE.alley;
          const mf = met(f, p), mg = met(g, p);
          if (mf === CLASS_CODE.main || mg === CLASS_CODE.main) code = CLASS_CODE.side;
          const kind = code === CLASS_CODE.side ? 'vicus' : 'alley', wide = r();
          const dead = r() < DEAD_END && (mf || mg) && f.len + g.len > 24, width = widthOf(kind, wide, dead);
          if (dead && !mg) { const o = f; f = g; g = o; }
          // corners from the far end of g to the far end of f; p itself is one only when the pieces beside it are long enough
          let points = g.pts.slice().reverse().concat([p], f.pts);
          const at0 = g.pts.length, gap = (a, c) => (a && c ? Math.hypot(a[0] - c[0], a[1] - c[1]) : Infinity);
          if (points.length > 2 && Math.min(gap(points[at0 - 1], p), gap(points[at0 + 1], p)) < BEND_MIN) points.splice(at0, 1);
          let court = null;
          if (dead) {
            let left = 0;
            for (let k = 0; k + 1 < points.length; k++) left += gap(points[k], points[k + 1]);
            left *= range(r, DEAD_STOP);
            const cut = [points[0]];
            for (let k = 0; k + 1 < points.length && left > 0; k++) {
              const l = gap(points[k], points[k + 1]), u = Math.min(1, left / l);
              cut.push([lerp(points[k][0], points[k + 1][0], u), lerp(points[k][1], points[k + 1][1], u)]);
              left -= l;
            }
            if (cut.length > 2 && gap(cut[cut.length - 1], cut[cut.length - 2]) < BEND_MIN) cut.splice(cut.length - 2, 1);
            points = cut;
            const e = points[points.length - 1], o = points[points.length - 2], l = gap(e, o), d = [(e[0] - o[0]) / l, (e[1] - o[1]) / l];
            const s = range(r, DEAD_COURT) / 2, m = [e[0] + d[0] * s * 0.6, e[1] + d[1] * s * 0.6], q = [-d[1], d[0]];
            court = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [m[0] + d[0] * s * u + q[0] * s * v, m[1] + d[1] * s * u + q[1] * s * v]);
          }
          const ln = { index: lanes.length, id: own(zrec.id + '.b' + b.index + '.L' + count), zone: zrec.id, block: b.index, points, width, kind, code, court, bent: true };
          lanes.push(ln);
          stampLane(ln, b);
          chamfer(access, W, N, ia, ja, ib, jb);
          continue;
        }
        const chord = (d) => reach(p, d, b, 400) + reach(p, [-d[0], -d[1]], b, 400);
        let dir = chord(ax) <= chord(nx) ? ax : nx;
        const ang = ((r() * 2 - 1) * TURN * Math.PI) / 180, c0 = Math.cos(ang), s0 = Math.sin(ang);
        dir = [dir[0] * c0 - dir[1] * s0, dir[0] * s0 + dir[1] * c0];
        const t1 = reach(p, dir, b, 400), t2 = reach(p, [-dir[0], -dir[1]], b, 400);
        if (t1 + t2 < MIN_CHORD) {
          // too narrow here: leave this spot (and its neighbours) and look for the next farthest
          for (let j = Math.max(ja, fj - 3); j <= Math.min(jb, fj + 3); j++) for (let i = Math.max(ia, fi - 3); i <= Math.min(ib, fi + 3); i++) skip[(i - ia) + (j - ja) * (ib - ia + 1)] = 1;
          continue;
        }
        let e1 = [p[0] + dir[0] * t1, p[1] + dir[1] * t1], e2 = [p[0] - dir[0] * t2, p[1] - dir[1] * t2];
        // which end opens onto a street or lane
        const opens = (e, d) => { const c = cellOf(e[0] + d[0] * 1.5, e[1] + d[1] * 1.5); return c >= 0 && cls[c] > 0; };
        const o1 = opens(e1, dir), o2 = opens(e2, [-dir[0], -dir[1]]);
        let code = r() < (variant[b.zone] ? 1 - variant[b.zone].alley : LANE.vicus.share) ? CLASS_CODE.side : CLASS_CODE.alley;
        for (const [e, d] of [[e1, dir], [e2, [-dir[0], -dir[1]]]]) {
          const c = cellOf(e[0] + d[0] * 1.5, e[1] + d[1] * 1.5);
          if (c >= 0 && cls[c] === CLASS_CODE.main) code = CLASS_CODE.side;
        }
        const kind = code === CLASS_CODE.side ? 'vicus' : 'alley';
        const wide = r();
        let court = null;
        if (r() < DEAD_END && (o1 || o2) && t1 + t2 > 24) {
          // a dead end: from the open end most of the way across, then a small court
          if (!o2) { const t = e1; e1 = e2; e2 = t; }
          const L = t1 + t2, stop = L * range(r, DEAD_STOP);
          const d = [(e1[0] - e2[0]) / L, (e1[1] - e2[1]) / L];
          e1 = [e2[0] + d[0] * stop, e2[1] + d[1] * stop];
          const s = range(r, DEAD_COURT) / 2, m = [e1[0] + d[0] * s * 0.6, e1[1] + d[1] * s * 0.6], q = [-d[1], d[0]];
          court = [[m[0] - d[0] * s - q[0] * s, m[1] - d[1] * s - q[1] * s], [m[0] + d[0] * s - q[0] * s, m[1] + d[1] * s - q[1] * s],
            [m[0] + d[0] * s + q[0] * s, m[1] + d[1] * s + q[1] * s], [m[0] - d[0] * s + q[0] * s, m[1] - d[1] * s + q[1] * s]];
        }
        let points = [e2, e1];
        const L = Math.hypot(e1[0] - e2[0], e1[1] - e2[1]);
        if (!court && L > DOGLEG_MIN && r() < DOGLEG) {
          // a jog sideways at mid length, so lanes do not line up across blocks
          const d = [(e1[0] - e2[0]) / L, (e1[1] - e2[1]) / L], q = [-d[1], d[0]], off = range(r, DOGLEG_OFF) * (r() < 0.5 ? -1 : 1);
          const m1 = [e2[0] + d[0] * (L / 2 - 1.5), e2[1] + d[1] * (L / 2 - 1.5)];
          const m2 = [e2[0] + d[0] * (L / 2 + 1.5) + q[0] * off, e2[1] + d[1] * (L / 2 + 1.5) + q[1] * off];
          const end = [e1[0] + q[0] * off, e1[1] + q[1] * off];
          const back = reach(m2, d, b, 400); // the shifted half runs to where the block ends
          points = [e2, m1, m2, [m2[0] + d[0] * Math.max(back, 0), m2[1] + d[1] * Math.max(back, 0)]];
          if (back < 2) points = [e2, end];
        }
        const ln = { index: lanes.length, id: own(zrec.id + '.b' + b.index + '.L' + count), zone: zrec.id, block: b.index, points, width: widthOf(kind, wide, court), kind, code, court };
        lanes.push(ln);
        stampLane(ln, b);
        chamfer(access, W, N, ia, ja, ib, jb);
      }
    }

    // 3 ---------------------------------------------------------------- frontage lines and lots
    yield;
    const lines = [];
    /** A frontage line from a polyline of points with normals into the ground beside it. */
    const addLine = (id, pts, nrm, code, width, order, arc, arcade) => {
      // resample every metre
      const P = [], Nn = [], U = [];
      let u = 0;
      for (let k = 0; k + 1 < pts.length; k++) {
        const a = pts[k], b2 = pts[k + 1], l = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
        const steps = Math.max(1, Math.ceil(l / 1));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          P.push([lerp(a[0], b2[0], t), lerp(a[1], b2[1], t)]);
          const nx = lerp(nrm[k][0], nrm[k + 1][0], t), nz = lerp(nrm[k][1], nrm[k + 1][1], t), nl = Math.hypot(nx, nz) || 1;
          Nn.push([nx / nl, nz / nl]);
          U.push(u + l * t);
        }
        u += l;
      }
      P.push(pts[pts.length - 1].slice()); Nn.push(nrm[nrm.length - 1].slice()); U.push(u);
      if (u < MIN_FRONT) return;
      lines.push({ id, P, N: Nn, U, L: u, code, width, order, arc: !!arc, arcade: !!arcade, lane: order ? id.slice(0, id.lastIndexOf('.')) : null });
    };
    if (fresh) for (const e of roadEdges) {
      const S = e.samples;
      if (!S || S.length < 2) continue;
      if (!touches(boxOf(S.map((s) => [s.x, s.z])))) continue;
      if (RK && RK.of(e.kind).backs) continue; // a stairway: its side walls leave no room for doors
      const code = classOfEdge(e);
      for (const side of [1, -1]) {
        const pts = S.map((s) => [s.x + s.nx * side * s.half, s.z + s.nz * side * s.half]);
        const nrm = S.map((s) => [s.nx * side, s.nz * side]);
        // u runs so that, seen from the street, the lot is ahead and u grows to the right
        if (side < 0) { pts.reverse(); nrm.reverse(); }
        addLine(e.record.id + '.' + (side > 0 ? 'l' : 'r') + '.' + (e.from ? Math.round(e.from.x) + '_' + Math.round(e.from.z) : '0'), pts, nrm, code, e.width, 0,
          RK && RK.of(e.kind).arcaded && RK.of(e.kind).grand, e.record.frontage === 'arcade');
      }
    }
    const laneLines = (ln) => {
      const h = ln.width / 2;
      if (ln.bent) { // a row of houses follows the bend, as along a street
        const S = sidesOf(ln.points, h);
        addLine(ln.id + '.0l', S.left, S.nrm, ln.code, ln.width, 1);
        addLine(ln.id + '.0r', S.right.slice().reverse(), S.nrm.map((v) => [-v[0], -v[1]]).reverse(), ln.code, ln.width, 1);
      } else for (let k = 0; k + 1 < ln.points.length; k++) {
        const p = ln.points[k], q = ln.points[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < MIN_FRONT) continue;
        const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l;
        for (const side of [1, -1]) {
          const nx = -uz * side, nz = ux * side;
          let a = [p[0] + nx * h, p[1] + nz * h], c = [q[0] + nx * h, q[1] + nz * h];
          if (side < 0) { const t = a; a = c; c = t; }
          addLine(ln.id + '.' + k + (side > 0 ? 'l' : 'r'), [a, c], [[nx, nz], [nx, nz]], ln.code, ln.width, 1);
        }
      }
      if (ln.court) {
        const ring = area2(ln.court) > 0 ? ln.court : ln.court.slice().reverse();
        for (let k = 0; k < 4; k++) {
          const a = ring[k], c = ring[(k + 1) % 4], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
          // outward normal of a counter-clockwise ring (x right, z down the screen: signed area > 0)
          const nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l;
          addLine(ln.id + '.c' + k, [a, c], [[nx, nz], [nx, nz]], CLASS_CODE.court, ln.width, 2);
        }
      }
    };
    if (fresh) lanes.forEach(laneLines);
    // wider streets first, then lanes, then courts; by id within a rank, so the order is stable
    lines.sort((a, b) => a.order - b.order || b.width - a.width || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    const spare = (c) => c >= 0 && free[c] && claim[c] === -1 && kept[c] !== 1 && (!open || open[c]);
    const okCell = (c, z) => spare(c) && zone[c] === z;
    const probe = (x, z, nx, nz, d) => cellOf(x + nx * d, z + nz * d);
    /** Point and normal at u along a line, straight on past its ends. */
    const at = (L, u) => {
      const U = L.U, n2 = U.length;
      if (u <= 0) { const t = [L.P[1][0] - L.P[0][0], L.P[1][1] - L.P[0][1]], l = Math.hypot(t[0], t[1]) || 1; return { p: [L.P[0][0] + (t[0] / l) * u, L.P[0][1] + (t[1] / l) * u], n: L.N[0], t: [t[0] / l, t[1] / l] }; }
      if (u >= L.L) { const a = L.P[n2 - 2], b2 = L.P[n2 - 1], t = [b2[0] - a[0], b2[1] - a[1]], l = Math.hypot(t[0], t[1]) || 1; return { p: [b2[0] + (t[0] / l) * (u - L.L), b2[1] + (t[1] / l) * (u - L.L)], n: L.N[n2 - 1], t: [t[0] / l, t[1] / l] }; }
      let lo = 0, hi = n2 - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (U[m] <= u) lo = m; else hi = m; }
      const f = (u - U[lo]) / ((U[hi] - U[lo]) || 1);
      const t = [L.P[hi][0] - L.P[lo][0], L.P[hi][1] - L.P[lo][1]], l = Math.hypot(t[0], t[1]) || 1;
      const nx = lerp(L.N[lo][0], L.N[hi][0], f), nz = lerp(L.N[lo][1], L.N[hi][1], f), nl = Math.hypot(nx, nz) || 1;
      return { p: [lerp(L.P[lo][0], L.P[hi][0], f), lerp(L.P[lo][1], L.P[hi][1], f)], n: [nx / nl, nz / nl], t: [t[0] / l, t[1] / l] };
    };

    let badAt = 0; // where along the front the last `firstBad` found its cell: below 0 on the side of A, above on that of B
    /** Cells of quad `ring`: the depth along `side` of the nearest one that is not free for zone z (Infinity if none). */
    const firstBad = (ring, z, base, sdir) => {
      let best = Infinity;
      const [A, B] = ring;
      scan(grid, ring, (i, j) => {
        const c = i + j * W;
        if (okCell(c, z)) return;
        const x = cx(i) - base[0], y = cz(j) - base[1], d = x * sdir[0] + y * sdir[1];
        if (d < best) { best = d; badAt = x * (B[0] - A[0]) + y * (B[1] - A[1]); }
      });
      return best;
    };

    // whole blocks (plan/parcels.js) come after the rows along streets with arcades of their own, and before those that fill what is left
    if (fresh && zs.some((z, k) => variant[k] && variant[k].whole)) {
      for (const L of lines) if (L.arc || L.arcade) cutLine(L);
      wholeBlocks();
    }
    lines.forEach(cutLine);
    /** Cuts every patch of open ground in a quarter of whole blocks into plots that reach from street to street and share their walls. */
    function wholeBlocks() {
      // the frontage lines beside each cell, so that the edge of a plot finds its street
      const beside2 = new Map(), points = [];
      for (const L of lines) for (let k = 0; k < L.P.length; k++) {
        let c0 = -1;
        for (const d of [0.4, 1.2, 2, 2.8]) {
          const c = probe(L.P[k][0], L.P[k][1], L.N[k][0], L.N[k][1], d);
          if (c === c0 || c < 0 || !free[c]) continue;
          c0 = c;
          const l = beside2.get(c);
          if (l) l.push(points.length); else beside2.set(c, [points.length]);
        }
        points.push([L, k]);
      }
      /** The point of a frontage line next to (x, z) whose ground lies along the normal n, or null. */
      const lineBy = (x, z, n) => {
        let best = null, bd = 3.2 * 3.2;
        const i = Math.floor(x / G) - grid.i0, j = Math.floor(z / G) - grid.j0;
        for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) for (const q of beside2.get(a + b * W) || []) {
          const [L, k] = points[q], d = (L.P[k][0] - x) ** 2 + (L.P[k][1] - z) ** 2;
          if (d < bd && L.N[k][0] * n[0] + L.N[k][1] * n[1] > 0.7) { bd = d; best = points[q]; }
        }
        return best;
      };
      const along = (a, b, fn) => { // every metre of an edge, half a metre inside it
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l)), n = [-(b[1] - a[1]) / (l || 1), (b[0] - a[0]) / (l || 1)];
        for (let k = 0; k < m; k++) { const t = (k + 0.5) / m; fn(lineBy(lerp(a[0], b[0], t) + n[0] * 0.5, lerp(a[1], b[1], t) + n[1] * 0.5, n), l / m); }
      };
      const door = (a, b) => { let s = 0; along(a, b, (q, l) => { if (q) s += l; }); return s; };
      const rise = (a, b) => (opts.height ? Math.abs(opts.height(a[0], a[1]) - opts.height(b[0], b[1])) : 0);
      const rest = new Int8Array(n);
      for (let round = 0; round < 2; round++) { // the second goes into what the first left over
        for (let c = 0; c < n; c++) rest[c] = spare(c) && !kept[c] && variant[zone[c]] && variant[zone[c]].whole ? 0 : -1;
        for (const p of patches(rest, W, N)) if (p.cells * G * G >= PLOT_LEAST) wholeBlock(p);
      }
      function wholeBlock(p) {
        const z = zone[p.anchor], V = variant[z], mine = new Set(), box = [Infinity, Infinity, -1, -1];
        for (let k = 0; k < p.runs.length; k += 2) for (let c = p.runs[k]; c < p.runs[k + 1]; c++) {
          if (zone[c] !== z) continue;
          const i = c % W, j = (c - i) / W;
          mine.add(c);
          box[0] = Math.min(box[0], i); box[1] = Math.min(box[1], j); box[2] = Math.max(box[2], i); box[3] = Math.max(box[3], j);
        }
        const r = rng(h2(zoneSeed[z], p.anchor, 43)), rings = Rome.parcels.trace((i, j) => i >= 0 && i < W && mine.has(i + j * W), box);
        const holes = rings.slice(1).filter((h) => -Rome.parcels.area(h) > HOLE);
        if (holes.length) { // round a hole: a straight wall through it takes the block apart
          const h = holes[0], x = h.reduce((s, q) => s + q[0], 0) / h.length, y = h.reduce((s, q) => s + q[1], 0) / h.length, [ux, uz] = blocks[block[p.anchor]].axis;
          const parts = new Int8Array(n).fill(-1);
          for (const c of mine) { const i = c % W; parts[c] = (i + 0.5 - x) * -uz + ((c - i) / W + 0.5 - y) * ux < 0 ? 0 : 1; }
          for (const q of patches(parts, W, N)) if (q.cells * G * G >= PLOT_LEAST) wholeBlock(q);
          return;
        }
        for (const raw of rings) {
          if (Rome.parcels.area(raw) < PLOT_LEAST) continue;
          const ring = Rome.parcels.straighten(raw.map(([i, j]) => [(grid.i0 + i) * G, (grid.j0 + j) * G]));
          if (!ring) continue;
          const mid = ring[0], size = () => { const w = V.whole[Math.floor(r() * V.whole.length)]; return w * lerp(0.8, 1.25, r()) * mod(mid[0], mid[1], 'grain', z); };
          for (const q of Rome.parcels.cut(ring, { r, size, door, rise, climb: V.climb })) plot(q, z);
        }
      }
      /** One plot { p: four corners, cut: 1 for a wall it shares } as a lot: its front is the edge on the widest street. */
      function plot(q, z) {
        let p = q.p;
        for (let tries = 0; ; tries++) { // the outline is only good to half a metre: an edge that runs into a street or a monument gives way
          const bad = [0, 0, 0, 0];
          let any = 0;
          scan(grid, p, (i, j) => {
            const c = i + j * W;
            if (okCell(c, z)) return;
            any++;
            let k0 = -1, d0 = Infinity;
            for (let k = 0; k < 4; k++) { const d = Rome.geom.distToSegment(cx(i), cz(j), p[k], p[(k + 1) % 4]).d + (q.cut[k] ? 0.7 : 0); if (d < d0) { d0 = d; k0 = k; } }
            bad[k0]++;
          });
          if (!any) break;
          if (tries > 28) return;
          const k = bad.indexOf(Math.max(...bad));
          p = Rome.parcels.moveIn(p, k, 0.15);
          if (!p) return;
        }
        if (Math.min(...Rome.parcels.spans(p)) < Rome.parcels.LEAST - 1) return;
        let front = -1, best = 0, streets = 0;
        const at4 = [];
        for (let k = 0; k < 4; k++) {
          const on = new Map(), a = p[k], b = p[(k + 1) % 4];
          let first = null, gap = 0;
          along(a, b, (e, l) => { if (e) on.set(e[0], (on.get(e[0]) || 0) + l); });
          let L = null;
          for (const [o, l] of on) if (!L || l > on.get(L)) L = o;
          if (!L || on.get(L) < 3) continue;
          streets++;
          for (let i = 0; i < L.P.length; i++) { // the stretch of the line before it
            const t = ((L.P[i][0] - a[0]) * (b[0] - a[0]) + (L.P[i][1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
            if (t < 0 || t > 1) continue;
            const d = Math.hypot(L.P[i][0] - lerp(a[0], b[0], t), L.P[i][1] - lerp(a[1], b[1], t));
            if (d > 4) continue;
            if (first === null) first = L.U[i];
            gap = Math.max(gap, d);
          }
          if (first === null) continue;
          at4[k] = { L, first, gap };
          const s = Math.min(16, on.get(L)) * (L.width + 2);
          if (s > best) { best = s; front = k; }
        }
        if (front < 0) return;
        const [A, B, C, D] = [0, 1, 2, 3].map((k) => p[(front + k) % 4]), { L, first, gap } = at4[front];
        const w = Math.hypot(B[0] - A[0], B[1] - A[1]), m = [-(B[1] - A[1]) / w, (B[0] - A[0]) / w], a = Math.hypot(D[0] - A[0], D[1] - A[1]), b = Math.hypot(C[0] - B[0], C[1] - B[1]);
        const depth = Math.round((((D[0] - A[0]) * m[0] + (D[1] - A[1]) * m[1] + (C[0] - B[0]) * m[0] + (C[1] - B[1]) * m[1]) / 2) * 100) / 100;
        let u = Math.round(first * 100) / 100;
        const name = () => zs[z].id + '.' + L.id + '.' + Math.round(u);
        while (usedIds.has(name())) u += 1;
        const least = Math.min(w, depth), lot = {
          index: lots.length, id: own(name()), zone: zs[z].id, zoneIndex: z, block: -1, ring: [A, B, C, D],
          front: { id: L.id, cls: CLASS_NAME[L.code], width: L.width, line: L.order === 0 ? 'street' : 'lane', arc: false, avenue: false, arcade: false, lane: L.lane },
          span: [u, u + w], frontage: w, depth, built: depth, gap, push: 0, sizeClass: least < 9 ? 'narrow' : least < 14 ? 'middle' : least < 21 ? 'wide' : 'great',
          // the sides run to the back corners, which need not lie equally deep: `dirs` is what turns depth into length along each
          sides: [[(D[0] - A[0]) / a, (D[1] - A[1]) / a], [(C[0] - B[0]) / b, (C[1] - B[1]) / b]], dirs: [depth / a, depth / b],
          seed: h2(zoneSeed[z], hashStr(L.id), Math.round(u * 10)), runIndex: 0, corner: streets > 1, plot: true,
        };
        const ci = cellOf((A[0] + B[0]) / 2 + m[0] * 2, (A[1] + B[1]) / 2 + m[1] * 2);
        lot.block = ci >= 0 ? block[ci] : -1;
        lots.push(lot);
        claimLot(lot);
      }
    }
    function cutLine(L) {
      // runs of the line with free ground beside it
      const runs = [];
      let start = -1, zr = -1;
      for (let k = 0; k <= L.P.length; k++) {
        let ok = false, z = -1;
        if (k < L.P.length) {
          const c = probe(L.P[k][0], L.P[k][1], L.N[k][0], L.N[k][1], 1.6);
          ok = !!spare(c);
          z = ok ? zone[c] : -1;
          if (ok && start >= 0 && z !== zr) ok = false;
        }
        if (ok && start < 0) { start = k; zr = z; }
        if ((!ok || k === L.P.length) && start >= 0) {
          const end = k - 1;
          if (L.U[end] - L.U[start] >= MIN_FRONT - 1) runs.push({ u0: L.U[start], u1: L.U[end], zone: zr });
          start = -1;
          if (k < L.P.length) { const c = probe(L.P[k][0], L.P[k][1], L.N[k][0], L.N[k][1], 1.6); if (spare(c)) { start = k; zr = zone[c]; } }
        }
      }
      for (const run of runs) cutRun(L, run);
    }

    /**
     * Side direction at one end of a run: along whatever ends the row (a crossing street, a landmark), found by
     * marching from the front at two depths, when that edge is near; else the line's own normal. Returns the run's
     * end moved to where that edge meets the front line, and the side direction there.
     */
    function fitEnd(L, u, sgn, z) {
      const f = at(L, u);
      const t = [f.t[0] * sgn, f.t[1] * sgn], nn = f.n;
      const march = (d) => {
        const o = [f.p[0] + nn[0] * d, f.p[1] + nn[1] * d];
        let s = 0;
        while (s < 14 && okCell(cellOf(o[0] + t[0] * (s + 0.5), o[1] + t[1] * (s + 0.5)), z)) s += 0.5;
        return s;
      };
      const d1 = 1.6, d2 = 9, s1 = march(d1), s2 = march(d2);
      if (s1 >= 14) return { u, side: nn };
      const q1 = [f.p[0] + nn[0] * d1 + t[0] * s1, f.p[1] + nn[1] * d1 + t[1] * s1];
      const q2 = [f.p[0] + nn[0] * d2 + t[0] * s2, f.p[1] + nn[1] * d2 + t[1] * s2];
      let sd = [q2[0] - q1[0], q2[1] - q1[1]];
      const sl = Math.hypot(sd[0], sd[1]);
      sd = [sd[0] / sl, sd[1] / sl];
      const dot = sd[0] * nn[0] + sd[1] * nn[1];
      if (s2 >= 14 || dot < 0.57) return { u, side: nn };
      // where that edge crosses the front line (n = 0), pulled in by 0.4 for the coarse raster
      const back = d1 / dot;
      const ex = q1[0] - sd[0] * back, ez = q1[1] - sd[1] * back;
      const along = (ex - f.p[0]) * t[0] + (ez - f.p[1]) * t[1] - 0.4 / Math.max(0.5, Math.abs(sd[0] * t[0] + sd[1] * t[1]) < 0.99 ? 1 : 1);
      // the side must run back into the lot (away from the edge it follows), never across the run
      const tilt = sd[0] * t[0] + sd[1] * t[1];
      if (tilt > 0.6) return { u, side: nn };
      return { u: u + sgn * Math.max(-3, Math.min(8, along)), side: sd };
    }

    function cutRun(L, run) {
      const z = run.zone, zrec = zs[z];
      const seed = h2(zoneSeed[z], hashStr(L.id), Math.round(run.u0));
      const r = rng(seed);
      const s0 = fitEnd(L, run.u0, -1, z), s1 = fitEnd(L, run.u1, 1, z);
      const ua = s0.u, ub = s1.u;
      if (ub - ua < MIN_FRONT) return;
      const mid = at(L, (ua + ub) / 2).p;
      const grain = mod(mid[0], mid[1], 'grain', z);
      // frontages: drawn by class, never three of one class running, the remainder added to a neighbour
      const fronts = [], V = variant[z], classes = arcaded(L, z) ? ARCADE_CLASSES : V && V.classes;
      let left = ub - ua, prev = null, prev2 = null;
      while (left > 0) {
        const shares = {};
        for (const k in CLASSES) shares[k] = k === 'great' && L.width < 5 ? 0 : classes ? classes[k] : CLASSES[k].share;
        let c = pick(shares, r());
        if (c === prev && c === prev2) c = pick(shares, r());
        let w = range(r, CLASSES[c].front) * grain;
        if (left - w < MIN_FRONT) {
          if (left <= CLASSES[c].front[1] * grain * 1.25 || !fronts.length) w = left;
          else w = left - MIN_FRONT;
        }
        if (w < MIN_FRONT && fronts.length) { fronts[fronts.length - 1].w += w; break; }
        fronts.push({ w, c });
        left -= w;
        prev2 = prev; prev = c;
        if (left < MIN_FRONT && left > 0) { fronts[fronts.length - 1].w += left; break; }
      }
      // the front rise: a lot whose front rises more than RISE is split, so a row steps up a hill lot by lot
      if (opts.height) {
        const rise = arcaded(L, z) ? ARCADE_RISE : V && (L.arc ? V.rise : V.riseSide || V.rise) || RISE, part = arcaded(L, z) ? 'middle' : V && V.split || 'narrow';
        for (let k = 0; k < fronts.length; k++) {
          const u = ua + fronts.slice(0, k).reduce((s, f) => s + f.w, 0);
          const pa = at(L, u).p, pb = at(L, u + fronts[k].w).p;
          if (Math.abs(opts.height(pa[0], pa[1]) - opts.height(pb[0], pb[1])) > rise && fronts[k].w >= MIN_RISE_FRONT * 2) {
            const w = fronts[k].w / 2;
            fronts.splice(k, 1, { w, c: part }, { w, c: part });
            k--;
          }
        }
      }
      let u = ua, index = 0, prevStoreys = -1;
      for (let k = 0; k < fronts.length; k++) {
        const f = fronts[k];
        let x0 = u, x1 = u + f.w;
        u = x1;
        // the outskirts leave gaps between lots: ground the backs share out
        if (variant[z] && variant[z].skip && k > 0 && r() < variant[z].skip) continue;
        fit(x0, x1, f.c, k === 0 ? s0.side : null, k === fronts.length - 1 ? s1.side : null);
      }
      /** One lot from x0 to x1: a front that is blocked at one end gives way there; one that finds no depth is tried again as two. */
      function fit(x0, x1, c, sideA, sideB) {
        const from = x0, to = x1;
        for (let tries = 0; tries < 12 && x1 - x0 >= MIN_FRONT; tries++) {
          const res = place(L, run, x0, x1, c, sideA, sideB, r, index);
          if (res === 'front') { if (badAt > 0) x1 -= 1; else x0 += 1; continue; }
          if (res) { res.prevStoreys = prevStoreys; index++; return; }
          break;
        }
        if (to - from < MIN_FRONT * 2) return;
        const mid2 = (from + to) / 2;
        fit(from, mid2, 'narrow', sideA, null);
        fit(mid2, to, 'narrow', null, sideB);
      }
    }

    /** True where line L is a street with continuous arcades and zone z builds what can stand on them: blocks of flats, or riverside stores. */
    function arcaded(L, z) {
      const V = variant[z];
      if (V && V.industrial) return !!L.arcade && !!(TRADES[zs[z].trade] || TRADES.general).arcade;
      return !!L.arcade && !(V && (V.monumental || V.allow && !V.allow.includes('insula')));
    }

    /** Places one lot from u = x0 to x1 along line L. Returns the lot, 'front' if its front is blocked, or null. */
    function place(L, run, x0, x1, c, sideA, sideB, r, index) {
      const z = run.zone;
      const fa = at(L, x0), fb = at(L, x1);
      let sA = sideA || fa.n, sB = sideB || fb.n;
      const A0 = fa.p, B0 = fb.p;
      // the chord pushed back until no part of the line between is in front of it
      const cl = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]);
      if (cl < MIN_FRONT * 0.8) return null;
      const m = [-(B0[1] - A0[1]) / cl, (B0[0] - A0[0]) / cl];
      const mm = m[0] * fa.n[0] + m[1] * fa.n[1] < 0 ? [-m[0], -m[1]] : m;
      let push = 0;
      for (let k = 0; k < L.U.length; k++) {
        if (L.U[k] <= x0 || L.U[k] >= x1) continue;
        const d = (L.P[k][0] - A0[0]) * mm[0] + (L.P[k][1] - A0[1]) * mm[1];
        if (d > push) push = d;
      }
      let gap = 0.05;
      const mon = !!(variant[z] && variant[z].monumental);
      if (mon || arcaded(L, z)) {
        gap = 0.05; // the arcade is the building's own and stands on the street line
      } else if (L.arc) {
        // an arcaded processional street (K01c): fronts stand 5.6 to 6.4 back, the gap K18 fills with a K21 arcade
        gap = range(r, [5.6, 6.4]);
      } else if (variant[z] && variant[z].flush) {
        gap = 0.05; // a central quarter builds on the street line
      } else if (L.order === 0) {
        const g = pick({ 0: GAPS[0][0], 1: GAPS[1][0], 2: GAPS[2][0] }, r());
        gap = range(r, [GAPS[g][1], GAPS[g][2]]);
      }
      const dA = Math.max(0.3, sA[0] * mm[0] + sA[1] * mm[1]), dB = Math.max(0.3, sB[0] * mm[0] + sB[1] * mm[1]);
      const A = [A0[0] + sA[0] * (push + gap) / dA, A0[1] + sA[1] * (push + gap) / dA];
      const B = [B0[0] + sB[0] * (push + gap) / dB, B0[1] + sB[1] * (push + gap) / dB];
      const cls0 = CLASSES[c];
      let depth = range(r, variant[z] && variant[z].depths ? variant[z].depths[c] : cls0.depth);
      const quad = (d) => [A, B, [B[0] + sB[0] * d / dB, B[1] + sB[1] * d / dB], [A[0] + sA[0] * d / dA, A[1] + sA[1] * d / dA]];
      // the sides must not cross within the depth
      while (depth >= MIN_DEPTH && !convex(quad(depth))) depth -= 1;
      if (depth < MIN_DEPTH) return null;
      const base = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      const bad = firstBad(quad(depth), z, base, mm);
      if (bad < 1.5) return 'front';
      if (bad < depth + 0.5) depth = Math.floor(bad - 0.6);
      if (depth < MIN_DEPTH) return null;
      let ring = quad(depth);
      if (firstBad(ring, z, base, mm) < Infinity) {
        depth -= 1;
        ring = quad(depth);
        if (depth < MIN_DEPTH || firstBad(ring, z, base, mm) < Infinity) return null;
      }
      const lot = {
        index: lots.length, id: own(zs[z].id + '.' + L.id + '.' + Math.round(x0)), zone: zs[z].id, zoneIndex: z, block: -1,
        ring, front: { id: L.id, cls: CLASS_NAME[L.code], width: L.width, line: L.order === 0 ? 'street' : 'lane', arc: !!L.arc && !mon, avenue: !!L.arc, arcade: arcaded(L, z), lane: L.lane },
        span: [x0, x1], // where the front lies along its line, so neighbours can be found
        frontage: Math.hypot(B[0] - A[0], B[1] - A[1]), depth, built: depth, gap, push, sizeClass: c,
        sides: [sA.slice(), sB.slice()], dirs: [dA, dB], seed: h2(zoneSeed[z], hashStr(L.id), Math.round(x0 * 10)), runIndex: index,
        corner: !!(sideA && sideA !== fa.n) || !!(sideB && sideB !== fb.n),
      };
      const ci = cellOf(base[0] + mm[0] * 2, base[1] + mm[1] * 2);
      lot.block = ci >= 0 ? block[ci] : -1;
      lots.push(lot);
      claimLot(lot);
      return lot;
    }

    // 4 ---------------------------------------------------------------- backs
    yield;
    // every lot grows backwards a metre at a time, all in turn, into the free ground behind it
    const byWall = wallTest(), beyond = []; // runs of ground beyond a wall, which is not the quarter's
    grow(lots.filter((l) => !l.kept && !l.plot));
    if (fresh) fillBare();
    function grow(growing) {
      for (let step = 0; step < 40 && growing.length; step++) {
        for (let k = growing.length - 1; k >= 0; k--) {
          const lot = growing[k];
          if (step >= (variant[lot.zoneIndex] ? variant[lot.zoneIndex].grow : GROW)) { growing.splice(k, 1); continue; }
          const [A, B] = lot.ring, [sA, sB] = lot.sides, [dA, dB] = lot.dirs;
          const d0 = lot.depth, d1 = d0 + 1;
          const strip = [[B[0] + sB[0] * d0 / dB, B[1] + sB[1] * d0 / dB], [A[0] + sA[0] * d0 / dA, A[1] + sA[1] * d0 / dA],
            [A[0] + sA[0] * d1 / dA, A[1] + sA[1] * d1 / dA], [B[0] + sB[0] * d1 / dB, B[1] + sB[1] * d1 / dB]];
          const full = [A, B, strip[3], strip[2]];
          let ok = convex(full);
          if (ok) scan(grid, strip, (i, j) => { const q = i + j * W; if (claim[q] !== lot.index && !okCell(q, lot.zoneIndex)) ok = false; });
          if (!ok) { growing.splice(k, 1); continue; }
          lot.depth = d1;
          lot.ring = full;
          scan(grid, strip, (i, j) => { const q = i + j * W; if (claim[q] === -1) claim[q] = lot.index; });
        }
      }
    }
    /** Whether a standing city wall borders a patch, or null if there is none near. */
    function wallTest() {
      const walls = shapes.filter((s) => s.kind === 'walls' && s.record && s.record.state === 'standing' && touches(boxOf(s)));
      if (!walls.length) return null;
      const wall = new Uint8Array(n);
      for (const s of walls) runs(grid, s, (a, b) => wall.fill(1, a, b));
      return (p) => {
        for (let r = 0; r < p.runs.length; r += 2) for (let c = p.runs[r]; c < p.runs[r + 1]; c++) if ((c % W && wall[c - 1]) || ((c + 1) % W && wall[c + 1]) || (c >= W && wall[c - W]) || (c + W < n && wall[c + W])) return true;
        return false;
      };
    }
    /** Builds on the wide patches of ground that the rows of houses left over (BARE). */
    function fillBare() {
      const rest = new Int8Array(n), room = new Float32Array(n), done = new Uint8Array(n);
      const wanted = (c) => spare(c) && !kept[c] && !(variant[zone[c]] && variant[zone[c]].green);
      for (let round = 0; round < ROUNDS; round++) {
        for (let c = 0; c < n; c++) { const f = wanted(c); rest[c] = f ? 0 : -1; room[c] = f ? 1e9 : 0; }
        chamfer(room, W, N);
        const first = lanes.length;
        for (const p of patches(rest, W, N)) {
          let mid = -1;
          for (let r = 0; r < p.runs.length; r += 2) for (let c = p.runs[r]; c < p.runs[r + 1]; c++) if (!done[c] && room[c] >= BARE / G && (mid < 0 || room[c] > room[mid])) mid = c;
          if (mid < 0) continue;
          const way = passage(mid);
          if (!way) { for (let r = 0; r < p.runs.length; r += 2) done.fill(1, p.runs[r], p.runs[r + 1]); continue; }
          done[mid] = 1;
          const z = zone[mid], r = rng(h2(zoneSeed[z], mid, 37)), b = block[mid];
          const ln = { index: lanes.length, id: own(zs[z].id + '.b' + b + '.P' + mid), zone: zs[z].id, block: b, points: way, width: range(r, PASSAGE), kind: 'alley', code: CLASS_CODE.alley, court: null, bent: way.length > 2 };
          lanes.push(ln);
          stampLane(ln, null);
        }
        if (lanes.length === first) break;
        const old = lines.length, count = lots.length;
        for (const ln of lanes.slice(first)) laneLines(ln);
        lines.slice(old).forEach(cutLine);
        grow(lots.slice(count));
      }
      // ground no passage reaches, or where no house fitted: a walled garden, a yard in a quarter of trades
      for (let c = 0; c < n; c++) { rest[c] = wanted(c) ? 0 : -1; room[c] = rest[c] ? 0 : 1e9; }
      if (byWall) for (const p of patches(rest, W, N)) if (byWall(p)) for (let r = 0; r < p.runs.length; r += 2) room.fill(0, p.runs[r], p.runs[r + 1]);
      chamfer(room, W, N);
      const wide = [];
      for (let c = 0; c < n; c++) if (room[c] >= BARE / G) wide.push(c);
      wide.sort((a, b) => room[b] - room[a] || a - b);
      for (const c of wide) garden(c);
      /** The largest walled plot round cell `mid`, square to its block. */
      function garden(mid) {
        const [ux, uz] = blocks[block[mid]].axis, vx = -uz, vz = ux, x = cx(mid % W), y = cz((mid - (mid % W)) / W), z = zone[mid];
        const ringOf = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(([u, v]) => [x + ux * u + vx * v, y + uz * u + vz * v]);
        const clear = (e) => { let ok = true; scan(grid, ringOf(e), (i, j) => { if (!okCell(i + j * W, z)) ok = false; }); return ok; };
        const s = Math.floor(room[mid] * G * 0.6);
        let e = [-s, s, -s, s];
        if (!clear(e)) return;
        for (const stuck = new Set(); stuck.size < 4;) for (let k = 0; k < 4; k++) {
          if (stuck.has(k)) continue;
          const o = e.slice();
          o[k] += k % 2 ? 1 : -1;
          if (o[1] - o[0] > GARDEN || o[3] - o[2] > GARDEN || !clear(o)) stuck.add(k); else e = o;
        }
        const ring = ringOf(e), id = zs[z].id + '.b' + block[mid] + '.G' + mid + '.' + GREEN, w = e[1] - e[0], depth = e[3] - e[2];
        const lot = {
          index: lots.length, id: own(id + '.0'), zone: zs[z].id, zoneIndex: z, block: block[mid], ring,
          front: { id, cls: 'court', width: PASSAGE[1], line: 'lane', arc: false, avenue: false, arcade: false, lane: id.slice(0, id.lastIndexOf('.')) },
          span: [0, w], frontage: w, depth, built: depth, gap: 0, push: 0, sizeClass: 'great', sides: [[vx, vz], [vx, vz]], dirs: [1, 1],
          seed: h2(zoneSeed[z], hashStr(id), 0), runIndex: 0, corner: false, prevStoreys: -1,
        };
        lots.push(lot);
        claimLot(lot);
      }
      /** The way from the nearest street or lane to cell `mid` and on across the patch: its corners, or null when there is none. */
      function passage(mid) {
        const from = new Map([[mid, -1]]), queue = [mid], P = (c) => [cx(c % W), cz((c - (c % W)) / W)];
        let end = -1;
        for (let h = 0; h < queue.length && end < 0; h++) {
          const c = queue[h];
          for (const o of [c - 1, c + 1, c - W, c + W]) {
            if (o < 0 || o >= n || from.has(o)) continue;
            if (cls[o]) { from.set(o, c); end = o; break; }
            // the way may narrow only where it opens: a passage between two houses
            if (rest[o] === 0 && (room[o] >= ROOM || nearRoad(o))) { from.set(o, c); queue.push(o); }
          }
        }
        if (end < 0) return null;
        const cells = [];
        for (let c = end; c >= 0; c = from.get(c)) cells.push(c);
        // drawn tight: from each corner straight on to the last cell in sight
        const sees = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l * 2); for (let k = 1; k < m; k++) { const c = cellOf(lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)); if (c < 0 || (rest[c] !== 0 && !cls[c]) || (room[c] < ROOM && !nearRoad(c) && !cls[c])) return false; } return true; };
        const pts = [P(cells[0])];
        for (let k = 0; k < cells.length - 1;) {
          let e = cells.length - 1;
          while (e > k + 1 && !sees(P(cells[k]), P(cells[e]))) e--;
          pts.push(P(cells[e]));
          k = e;
        }
        // on past the middle, as far as a house still fits at its end
        const a = pts[pts.length - 2], e = pts[pts.length - 1], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, d = [(e[0] - a[0]) / l, (e[1] - a[1]) / l];
        let on = 0;
        for (let c = mid; on < 60 && c >= 0 && rest[c] === 0 && room[c] >= ROOM; c = cellOf(e[0] + d[0] * on, e[1] + d[1] * on)) on += 1;
        on -= 1;
        if (on > 1) pts[pts.length - 1] = [e[0] + d[0] * on, e[1] + d[1] * on];
        for (let k = pts.length - 2; k > 0; k--) if (Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) < BEND_MIN) pts.splice(k, 1);
        return Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) >= BARE ? pts : null;
      }
      function nearRoad(c) { const i = c % W, j = (c - i) / W; for (let b = Math.max(0, j - 2); b <= Math.min(N - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(W - 1, i + 2); a++) if (cls[a + b * W]) return true; return false; }
    }
    // what is left: patches of free ground. A large one beside a lane is a court of its own; the rest is yard
    // ground of the nearest lot (or, cut off from every lot, plain floor)
    const courts = [];
    const back = new Index(n).fill(-1); // court index of a court cell
    {
      const left = new Int8Array(n);
      for (let c = 0; c < n; c++) left[c] = free[c] && claim[c] === -1 ? 0 : -1;
      const byLane = (p) => { // whether a lane runs along it
        for (let r = 0; r < p.runs.length; r += 2) {
          const from = p.runs[r], end = p.runs[r + 1];
          if ((from % W && lane[from - 1] >= 0) || (end % W && lane[end] >= 0)) return true;
          for (let q = from; q < end; q++) if ((q >= W && lane[q - W] >= 0) || (q + W < n && lane[q + W] >= 0)) return true;
        }
        return false;
      };
      for (const p of patches(left, W, N)) {
        if (p.cells * G * G <= COURT_AREA || !byLane(p)) continue;
        const c0 = p.anchor, ct = { index: courts.length, id: zs[zone[c0]].id + '.court' + courts.length, zone: zs[zone[c0]].id, cells: p.cells, seed: h2(zoneSeed[zone[c0]], c0, 41) };
        courts.push(ct);
        for (let r = 0; r < p.runs.length; r += 2) back.fill(ct.index, p.runs[r], p.runs[r + 1]);
      }
      // the rest goes to the nearest lot: a breadth-first spread from every lot cell beside it
      const queue = [], loose = (c) => left[c] === 0 && claim[c] === -1 && back[c] < 0;
      for (let c = 0; c < n; c++) {
        if (claim[c] < 0) continue;
        const i = c % W;
        if ((i > 0 && loose(c - 1)) || (i < W - 1 && loose(c + 1)) || (c >= W && loose(c - W)) || (c + W < n && loose(c + W))) queue.push(c);
      }
      for (let h = 0; h < queue.length; h++) {
        const q = queue[h], i = q % W, yard = claim[q] >= 0 ? -3 - claim[q] : claim[q];
        const take = (o) => { if (loose(o)) { claim[o] = yard; queue.push(o); } };
        if (i > 0) take(q - 1);
        if (i < W - 1) take(q + 1);
        if (q >= W) take(q - W);
        if (q + W < n) take(q + W);
      }
      // what no lot reached and a standing city wall borders is ground beyond the wall, where the outline of the quarter
      // runs over it: not the quarter's, so it stays as it is
      if (byWall) {
        const over = new Int8Array(n);
        for (let c = 0; c < n; c++) over[c] = loose(c) ? 0 : -1;
        for (const p of patches(over, W, N)) if (byWall(p)) for (let r = 0; r < p.runs.length; r += 2) { free.fill(0, p.runs[r], p.runs[r + 1]); beyond.push(p.runs[r], p.runs[r + 1]); }
      }
    }

    // 5 ---------------------------------------------------------------- use
    yield;
    const blockOffset = new Map();
    const lotsByRun = new Map();
    for (const lot of lots) {
      const z = lot.zoneIndex, zrec = zs[z], r = rng(lot.seed);
      const [A, B, C, D] = lot.ring;
      const mx = (A[0] + B[0] + C[0] + D[0]) / 4, mz = (A[1] + B[1] + C[1] + D[1]) / 4;
      lot.centre = [mx, mz];
      const m = (k) => mod(mx, mz, k, z);
      const V = variant[z] && variant[z].monumental && BEHIND.test(lot.front.id) ? VARIANTS.central : variant[z];
      // built or vacant
      if (lot.front.id.endsWith('.' + GREEN)) {
        lot.type = 'vacant';
        lot.vacant = V && V.industrial ? 'yard' : 'garden';
        lot.storeys = 0;
      } else if (r() > (lot.front.arcade ? 1 : lot.plot ? 1 - (1 - m('cover')) * PLOT_VACANT : m('cover'))) {
        const q = 0.5 * m('quality');
        const w = {};
        for (const k in VACANT) w[k] = V && V.vacant ? V.vacant[k] || 0 : lerp(VACANT[k][0], VACANT[k][1], Math.min(1, Math.max(0, q)));
        const TR = V && V.industrial ? TRADES[zrec.trade] || TRADES.general : null;
        if (TR) for (const k in TR.vacant) w[k] = TR.vacant[k];
        lot.type = 'vacant';
        lot.vacant = pick(w, r());
        lot.storeys = lot.vacant === 'site' ? 1 : 0;
      } else {
        const weights = {};
        const row = lot.front.arcade && V && V.industrial ? TRADES[zrec.trade].arcade : null; // stores and shops, not flats
        if (lot.front.arcade) Object.assign(weights, (row || ARCADE_TYPES)[lot.sizeClass]);
        else for (const t in TYPES) {
          let w = TYPES[t].weights[lot.sizeClass] || 0;
          if (zrec.mix && MIX[zrec.mix] && MIX[zrec.mix].includes(t)) w *= 2;
          if (TYPES[t].only && !(V && zrec.density === TYPES[t].only)) w = 0;
          if (V && V.allow && !V.allow.includes(t)) w = 0;
          if (V && V.types[t] !== undefined) w *= V.types[t];
          if (V && V.industrial && (TRADES[zrec.trade] || TRADES.general).types[t] !== undefined) w *= (TRADES[zrec.trade] || TRADES.general).types[t];
          // a dense quarter builds tenements on narrow lots too
          if (V && V.narrowInsula && t === 'insula' && lot.sizeClass === 'narrow') w = V.narrowInsula;
          weights[t] = w;
        }
        // a court needs depth for four wings round at least 5 m
        if (lot.plot ? Math.min(...Rome.parcels.spans(lot.ring)) < 16.5 : lot.depth < (V && V.minFloors ? 17 : 22) || lot.frontage < (V && V.minFloors ? 15 : 20)) weights.court_insula = 0;
        if (lot.depth < 16 || lot.frontage < 12) weights.domus = Math.min(weights.domus, 2);
        // an atrium and a peristyle need room: 17 across (two wings of 7 round a court of 3 at the least), 22 deep
        if (lot.depth < 22 || lot.frontage < 17) weights.domus_grand = 0;
        // a court warehouse needs a court: 20 deep and 18 across; otherwise the long hall is the better fit
        if (lot.depth < 20 || lot.frontage < 18) weights.horreum *= 0.15;
        if (V && V.monumental) {
          // a court warehouse needs room behind its platform; a hall wants a street before it and a front like a temple's
          if (lot.depth < 27 || lot.frontage < 20) weights.horrea_court = 0;
          if (lot.front.line !== 'street' || lot.front.width < 5 || lot.frontage < 10.5 || lot.frontage > 20 || lot.depth < 15) weights.hall = 0;
        }
        if (lot.front.cls === 'alley') { weights.insula *= 0.5; weights.court_insula *= 0.3; }
        lot.type = pick(weights, r()) || 'shophouse';
        const T = TYPES[lot.type];
        const mean = MEAN_STOREYS * m('storeys');
        let fl = T.low && m('storeys') < 0.8 ? T.low : T.floors;
        let s = Math.round(T.mid + (mean - MEAN_STOREYS) + (r() * 2 - 1));
        s = Math.max(fl[0], Math.min(fl[1], s));
        if (V && V.minFloors && fl[1] >= V.minFloors) s = Math.max(s, V.minFloors);
        if (lot.front.arcade && !row) s = Math.max(s, ARCADE_FLOORS);
        if (Number.isFinite(zrec.storeysMax)) s = Math.min(s, Math.max(1, zrec.storeysMax));
        if (lot.front.line === 'lane' && lot.front.width < 3) s = Math.max(fl[0] === 1 ? 1 : fl[0] - 1, s - 1);
        lot.storeys = Math.max(1, s);
      }
      // quality: zone mean + block offset + own + front
      const qbase = zrec.quality && QUALITY[zrec.quality] !== undefined && zrec.quality !== 'auto' ? QUALITY[zrec.quality] : QUALITY.auto * m('quality');
      if (!blockOffset.has(lot.block)) blockOffset.set(lot.block, (rng(h2(zoneSeed[z], lot.block, 51))() * 2 - 1) * QUALITY_BLOCK);
      lot.quality = Math.max(0, Math.min(1, qbase + blockOffset.get(lot.block) + (r() * 2 - 1) * QUALITY_OWN + (QUALITY_FRONT[lot.front.cls] || 0)));
      lot.tier = tierOf(lot.quality);
      lot.schemaType = lot.type === 'vacant' ? null : TYPES[lot.type].schema;
      lot.central = !!(V && V.central);
      lot.monumental = !!(V && V.monumental);
      lot.trade = V && V.industrial ? zrec.trade || 'general' : null;
      lot.character = Rome.quarters ? Rome.quarters.of(zrec) : null; // plan/quarters.js
      lot.life = m('life');
      lot.shops = m('shops');
      const key = lot.front.id;
      if (!lotsByRun.has(key)) lotsByRun.set(key, []);
      lotsByRun.get(key).push(lot);
    }
    // public halls stand apart: never two within three fronts of each other
    for (const list of lotsByRun.values()) {
      for (let k = 0; k < list.length; k++) {
        if (list[k].type !== 'hall') continue;
        if (list.slice(Math.max(0, k - 3), k).some((l) => l.type === 'hall')) { list[k].type = 'market'; list[k].storeys = 2 + (list[k].seed & 1); list[k].schemaType = TYPES.market.schema; }
      }
    }
    // two equal neighbours: one moves a step within its range
    for (const list of lotsByRun.values()) {
      for (let k = 1; k < list.length; k++) {
        const a = list[k - 1], b = list[k];
        if (a.type === 'vacant' || b.type === 'vacant' || a.storeys !== b.storeys || b.monumental) continue; // the monumental frontage keeps one height
        const T = TYPES[b.type], fl = T.floors;
        if (b.storeys + 1 <= fl[1] && (!Number.isFinite(zs[b.zoneIndex].storeysMax) || b.storeys + 1 <= zs[b.zoneIndex].storeysMax)) b.storeys++;
        else if (b.storeys - 1 >= Math.max(fl[0], Math.min(fl[1], (variant[b.zoneIndex] && variant[b.zoneIndex].minFloors) || (b.front.arcade ? ARCADE_FLOORS : 0)))) b.storeys--;
      }
    }

    // The frontage lines (every metre of every street front) are done with; the closures here share this scope, so
    // without this they stay alive with the cached layout (81 MB); the same goes for the rasters that only the work here reads.
    lines.length = 0;
    block = access = kept = beside = null;
    return lookups({ lots, lanes, courts, blocks, grid, zones: zs, saved: !saved ? 'none' : open ? 'part' : 'all', rasters: { free, cls, zone, occ, claim, lane, back }, beyond });
  }

  /**
   * A layout as the rest of the game reads it: its lists, and what lies where on its rasters. `r`: { lots, lanes, courts, blocks,
   * grid, zones, saved, rasters: { free, cls, zone, occ, claim, lane, back }, beyond }, from `layoutSteps` or read back by plan/districts.js.
   */
  function lookups(r) {
    const { lots, lanes, courts, grid, beyond } = r, { free, cls, zone, occ, claim, lane, back } = r.rasters;
    const { i0, j0, W, N } = grid;
    const cellOf = (x, z) => { const i = Math.floor(x / G) - i0, j = Math.floor(z / G) - j0; return i < 0 || j < 0 || i >= W || j >= N ? -1 : i + j * W; };
    /** Ground code of a cell: 0 none, 1 lane, 2 lot parcel, 3 court, 4 yard ground of a lot, 5 loose floor, 6 the fill's strip. */
    const groundCode = (c) => {
      if (c < 0) return 0;
      if (lane[c] >= 0) return 1;
      if (!free[c]) return 0;
      if (claim[c] >= 0) return 2;
      if (back[c] >= 0) return 3;
      if (claim[c] <= -3) return 4;
      if (claim[c] === -2) return 6;
      return 5;
    };
    return {
      lots, lanes, courts, blocks: r.blocks, grid, zones: r.zones,
      /** How much of a saved layout was used: 'all', 'part' (its ground has changed), 'none' (laid out here), or 'fixed' (plan/districts.js). */
      saved: r.saved,
      /** The rasters themselves, for plan/districts.js, which saves them. */
      rasters: () => ({ ...r.rasters, beyond }),
      /** 1 where the ground was free before the lanes and lots were laid. */
      openCell(i, j) {
        if (i < 0 || j < 0 || i >= W || j >= N) return 0;
        const c = i + j * W;
        if (free[c] || lane[c] >= 0) return 1;
        for (let k = 0; k < beyond.length; k += 2) if (c >= beyond[k] && c < beyond[k + 1]) return 1; // free too, though left as it is
        return 0;
      },
      /** The lot, lane or court at (x, z): { kind: 'lot'|'lane'|'court', item }, or null. */
      at(x, z) {
        const c = cellOf(x, z);
        if (c < 0) return null;
        if (lane[c] >= 0) return { kind: 'lane', item: lanes[lane[c]] };
        if (claim[c] >= 0) return { kind: 'lot', item: lots[claim[c]] };
        if (claim[c] <= -3) return { kind: 'lot', item: lots[-3 - claim[c]], yard: true };
        if (back[c] >= 0) return { kind: 'court', item: courts[back[c]] };
        return null;
      },
      /** Class code of the street or lane at (x, z) (CLASS_CODE), 0 for none. */
      classAt(x, z) { const c = cellOf(x, z); return c < 0 ? 0 : cls[c]; },
      /** True where the layout's ground is (lanes, lots, courts, yards), for the floors and the checks. */
      ground(x, z) { return groundCode(cellOf(x, z)); },
      groundCell(i, j) { return i < 0 || j < 0 || i >= W || j >= N ? 0 : groundCode(i + j * W); },
      lotIndexCell(i, j) { if (i < 0 || j < 0 || i >= W || j >= N) return -1; const c = i + j * W; return claim[c] >= 0 ? claim[c] : claim[c] <= -3 ? -3 - claim[c] : -1; },
      laneCell(i, j) { return i < 0 || j < 0 || i >= W || j >= N ? -1 : lane[i + j * W]; },
      courtCell(i, j) { return i < 0 || j < 0 || i >= W || j >= N ? -1 : back[i + j * W]; },
      zoneCell(i, j) { return i < 0 || j < 0 || i >= W || j >= N ? -1 : zone[i + j * W]; },
      occupiedCell(i, j) { return i < 0 || j < 0 || i >= W || j >= N ? 1 : occ[i + j * W] || (cls[i + j * W] && lane[i + j * W] < 0) ? 1 : 0; },
    };
  }

  Rome.blocks = { layout, layoutSteps, lookups, lanePolys, tierOf, VARIANTS, TRADES, G, BARE, TRIGGER, CLASSES, TYPES, MIX, QUALITY, VACANT, CLASS_CODE, CLASS_NAME, h2, rng, hashStr, convex, area2, scan, chamfer };
})(window.Rome);
