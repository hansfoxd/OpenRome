/**
 * Neighbourhood blocks, the building half.
 * Inside every `neighbourhoods` record the free ground becomes an ordinary quarter of AD 211: the layout comes from
 * plan/blocks.js (lanes and lots); this file turns each lot into a building (insula, shophouse, taberna row, house,
 * courtyard tenement, modest domus, workshop) or a vacant plot, and floors the lanes, yards and courts.
 *
 * A derived source (plan/derived.js), phase 'early', after the density regions: the street-edge fill, indexed after
 * it, sees the buildings as ordinary footprints (stand-in records, `shapes`), keeps their doors clear and fills the
 * strip between them and the street. `index` works out the layout, the wings, faces, finish and roof of every
 * building and files them by chunk; `draw` generates the walls with their openings, shop rooms, passages, roofs,
 * yard walls, fittings (Blender kits K09_insula and K09b_insula_life, and K19, K20, K28 parts) and the block ground
 * layer (layer `block` of world/surfaces.js), within CAP triangles a chunk (S14, Budget).
 *
 * All shares in the tables below are estimates chosen for variety (K09, Open): tune them here.
 * Everything is grade D.
 */
(function (Rome) {
  'use strict';

  const BL = Rome.blocks;
  const SL = Rome.shoplife; // trades and street life of the shops (world/shoplife.js)

  // ------------------------------------------------------------------ dimensions (K09, metres; estimates)
  const STOREY = 3.2, SHOP_STOREY = 4.8, DOMUS_STOREY = 3.8, GRAND_STOREY = 4.4, HOUSE_STOREY = 3.4, WORK_STOREY = 4.0, ATTIC = 2.6;
  const BAY = 4.5; // a bay along a face; fitted so bays fill the face
  const UPSTAND = [0, 0.15, 0.3];
  const ROOM_LEAST = 2.1; // m: the shallowest shop room, for a counter to stand in
  /** Shop rooms where two streets meet at a slant (`groundPlan`), m: the wall kept behind a room, the narrowest room and opening, the narrowest room a trade
   *  with its own fittings goes in, how thick the wall may be between a room and its opening on the other street, and the narrowest such opening. */
  const FIT = { wall: 0.12, room: 2.4, open: 1.6, trade: 3.6, thick: 0.95, second: 1.4 };
  const REVEAL = 0.25;
  /** Share of buildings of a type with a flue on the roof (a bakery, cook-shop, smithy or furnace): K29. */
  const FLUE = { workshop: 0.5, dock_shed: 0.05 };
  /** Share of those without one whose cooking smoke comes out between the tiles at mealtimes. */
  const COOKING = { house: 0.22, shophouse: 0.2, insula: 0.24, court_insula: 0.26, domus: 0.35, domus_grand: 0.4 };
  const SHOP = { margin: 1.2, h: 2.9, room: 4.5, clear: 3.4, pergula: [0.8, 0.6, 3.7] };
  const DOOR = { stair: [1.1, 2.3], house: [1.2, 2.4], entrance: [1.6, 2.6], passage: [2.4, 3.0] };
  /** Windows: width, height, sill above its floor (triple: each of three, with 0.45 piers). */
  const WIN = { std: [0.9, 1.3, 1.1], small: [0.6, 0.8, 1.5], triple: [0.8, 1.4, 1.0], slit: [0.4, 0.6, 2.4] };
  const TRIPLE_PIER = 0.45;
  /** Wing depth by type: one wing (court types: the depth of each wing round the court). */
  const WING = { tabernae: [5, 9], shophouse: [8, 12], house: [7, 10], insula: [10, 16], court_insula: [5.5, 7.5], domus: [5, 6.5], domus_grand: [7, 9], workshop: [6, 10], horreum: [6, 8], store_hall: [14, 22], dock_shed: [9, 14] };
  const STORE_STOREY = 5.2, STORE_TYPES = ['horreum', 'store_hall', 'dock_shed']; // warehouses (S15)
  const DOMUS_ONE = [10, 14]; // a domus on a lot too small for a court
  const BACK_WING = 1 / 3, BACK_DEPTH = [5, 7];
  const SOLID = 15, BACK_COURT = [3, 4.5]; // m, in a whole block: the deepest a tenement is without a light well, and the court between its front and its back
  // central blocks: the pier arcade along a street front, and how the fronts are finished
  const ARCADE = { deep: 3.0, shallow: 2.4, pier: 0.9, clear: 3.75, minWing: 5.5 };
  const CENTRAL_WING = [8, 9.5], CENTRAL_DEPTH = 20, CENTRAL_FRONT = 16;
  const CENTRAL_FINISH = { brick_bare: 72, brick_washed: 16, plaster_dado: 12 };
  const COURT_MIN = 5; // m across, else the court lot is a plain one
  const PITCH = 0.36; // rise per metre of run (20 degrees)
  const OVERHANG = { street: 0.45, court: 0.3, open: 0.3, party: 0, inner: 0 };
  const SLAB = 0.12;
  const PARAPET = [0.9, 0.3];
  const YARD_WALL = [2.4, 0.45];
  const GARDEN_STEP = 6.5; // m between the trees on the open ground of a quarter of great houses
  const GARDEN_TREES = { foliage_olive: 2, foliage_plane: 2, foliage_laurel: 1 };
  /** The houses whose passage to the court has a door that swings (world/doors.js). That of a tenement stands open. */
  const SHUTS = {
    domus: { of: 'the house', noun: 'door', leaves: 2 }, domus_grand: { of: 'the great house', noun: 'door', leaves: 2 },
    horreum: { of: 'the warehouse', leaves: 2, day: true },
  };
  const GATE = 1.2;
  const MONUMENT_CLEAR = 6; // m of open ground kept round a modelled monument
  const APPROACH_CLEAR = 0.8; // m, each side of the way in to a door
  const WALL_TUCK = 0.6; // m, `wallRing`: half a cell's diagonal and most of a wall's thickness
  const AQUEDUCT_CLEAR = 4.5; // m each side of an arcade's line kept free (Frontinus' 15 feet, as K18)
  const STEEP = 3; // m of ground across a 2 m cell: a cliff, left natural
  const CAP = 50000; // triangles of the quarter in one chunk at near detail (render/lod.js: a near chunk may hold 60,000 in all)
  const LAST = 8; // the last level of the drop order: a piece still too heavy is drawn as at mid detail
  const STEP = 1500; // triangles worked out or handed over in one step of `drawSteps`: a millisecond or two
  const LIFT = 0.1, SKIRT = 0.3;
  const MERGE = 16, MERGE_LANE = 3; // cells of 2 m that far floors are laid together in, a side; in a lane, whose corners the shader reads
  const FOOT_AO = 0.55, ROOM_AO = 0.35, BACK_AO = 0.3;

  // ------------------------------------------------------------------ shares (K09; estimates)
  const SHOP_SHARE = { main: 0.85, side: 0.65, alley: 0.12, court: 0.12 }, SHOP_MOST = 0.78;
  const STAIR_BAY = 2.0, SHOP_BAY = 4.3; // m of a front that a stair door and a shop take, where there are both
  const STAIR_SHUT = 1 / 4; // of the street stairs, a plank door; the others stand open and show their flight
  const LIGHT_WELL = 3.4, WELL_WING = [4.6, 6.5]; // m: the least width of a tenement's light well, and the depth of the wings round it
  const OVER_WINDOWS = 0.6; // of the bays of a side wall that stands clear of the neighbour's roof
  const LOFT = 0.6; // of the shops with a room above and depth for it, that have the steps and ladder up to it
  const PIPES = { 'well kept': 0.7, ordinary: 0.5, shabby: 0.3 }; // of the houses of two floors and more, a rain pipe down the front
  const PIPED = new Set(['insula', 'court_insula', 'shophouse']);
  const TALL = [1.15, 1.65, 0.95]; // w, h, sill: windows of the good lower floors of a tenement, on the street
  const BALCONIES = { masonry: 0.6, timber: 0.4 }; // of the fronts that may have one
  const SHOP_KINDS = { shop: 55, bar: 15, craft: 15, shut: 15 };
  const WRITTEN = { wall: 0.3, shop: 0.6, bar: 0.35, avenue: 0.85 }; // of the blank street bays, and of the shops (avenue: K38) whose trade has a sign (world/writing.js)
  const COURT_BAYS = { blank: 70, door: 15, craft: 10 };
  const ROOFS = {
    tabernae: { gable: 30, pent: 70 },
    shophouse: { gable: 65, gable_end: 15, pent: 15, terrace: 5 },
    house: { gable: 65, gable_end: 15, pent: 15, terrace: 5 },
    insula: { gable: 50, hip: 25, pent: 10, terrace: 15 },
    court_insula: { ring: 78, terrace: 22 },
    domus: { gable: 40, ring: 60 },
    domus_grand: { ring: 100 },
    horreum: { ring: 100 },
    store_hall: { gable: 100 },
    dock_shed: { pent: 50, gable: 50 },
    workshop: { gable: 40, pent: 60 },
  };
  /**
   * The clays of the roofs, by tier, as weights: every tilery fired a colour of its own, and a roof keeps its tiles for a century.
   * `ROOF_WEAR`: how worn and how old the roofs of a tier are, least and most, 0 to 15 (`romeTiles` in render/textures.js).
   */
  const TILES = {
    monument: { tile: 4, tile_red: 3, tile_rose: 4, tile_buff: 1, tile_brown: 1 },
    'well kept': { tile: 4, tile_red: 3, tile_rose: 3, tile_buff: 3, tile_weathered: 1 },
    ordinary: { tile: 3, tile_red: 2, tile_rose: 3, tile_buff: 3, tile_weathered: 3, tile_brown: 3, tile_grey: 2 },
    shabby: { tile_weathered: 3, tile_dark: 2, tile_brown: 3, tile_grey: 3, tile_buff: 1, tile_rose: 1 },
  };
  const ROOF_WEAR = { 'well kept': [0, 4, 0, 8], ordinary: [3, 10, 3, 13], shabby: [9, 15, 7, 15] };
  /** The clay of a house's roof: never that of the house before it, `not`. */
  const tileOf = (tier, seed, not) => {
    const own = Object.assign({}, TILES[tier] || TILES.ordinary);
    delete own[not];
    return pick(own, (h2(seed, 67, 11) >>> 0) / 4294967296);
  };
  /** [worn, old] of a house's roof. */
  const roofWear = (b) => {
    const [w0, w1, o0, o1] = ROOF_WEAR[b.mon ? 'well kept' : b.tier] || ROOF_WEAR.ordinary, h = h2(b.seed, 71, 13) >>> 0;
    return [w0 + (h % (w1 - w0 + 1)), o0 + ((h >>> 8) % (o1 - o0 + 1))];
  };
  /** Wall finishes: body keys, ground storey key, types and tiers it is used for. */
  const FINISHES = {
    brick_bare: { body: ['brick'], types: ['court_insula', 'insula', 'domus_grand', 'horreum', 'store_hall'], tiers: ['well kept', 'ordinary'], arches: true },
    brick_washed: { body: ['brick_pale', 'brick_old'], types: ['insula', 'tabernae', 'workshop', 'horreum', 'store_hall', 'dock_shed'], tiers: ['ordinary', 'shabby'], lintels: true },
    plaster_plain: { body: ['plaster_cream'], types: ['tabernae', 'shophouse', 'house', 'insula', 'court_insula', 'domus', 'domus_grand', 'workshop'], tiers: ['ordinary'] },
    plaster_dado: { body: ['stucco_white', 'plaster_cream'], dado: true, types: ['shophouse', 'insula', 'tabernae', 'domus', 'domus_grand'], tiers: ['ordinary', 'well kept'] },
    plaster_ochre: { body: ['stucco_ochre'], faded: 'plaster_ochre_faded', band: 'stucco_white', types: ['domus', 'domus_grand', 'shophouse', 'house'], tiers: ['well kept', 'ordinary'] },
    // the great house faced in travertine ashlar (K10): only where the owner could pay for it
    ashlar: { body: ['travertine'], types: ['domus_grand'], tiers: ['well kept'], brick: 'brick' },
    plaster_failing: { body: ['plaster_grey'], patches: ['brick_old', 'reticulatum'], types: ['insula', 'shophouse', 'house'], tiers: ['shabby'] },
    craticium: { body: ['daub'], ground: 'plaster_grey', frame: true, types: ['shophouse', 'house'], tiers: ['shabby', 'ordinary'] },
    reticulate: { body: ['reticulatum'], types: ['tabernae', 'workshop', 'house', 'store_hall', 'dock_shed'], tiers: ['shabby', 'ordinary'], brick: 'brick_old' },
    rubble: { body: ['tufa'], types: ['workshop', 'horreum', 'store_hall', 'dock_shed'], tiers: ['shabby', 'ordinary', 'well kept'] },
  };
  /** The shades of bare brick, by the house: never the one of the house before it, `not`. */
  const BRICKS = ['brick', 'brick_rose', 'brick_brown'];
  const brickOf = (seed, not) => {
    const own = BRICKS.filter((k) => k !== not);
    return own[h2(seed, 31, 5) % own.length];
  };
  /** Upper windows by tier: weights of the kinds a panel may take. */
  const WINDOWS = {
    shabby: { std: 4, small: 3, std_shut: 3, blank: 1, bricked: 1 },
    ordinary: { std: 5, small: 2, std_shut: 3, triple: 1 },
    'well kept': { std: 4, triple: 3, std_shut: 2 },
  };
  const LIFE = { shabby: { laundry: 1 / 4, planter: 0, sign: 0 }, ordinary: { laundry: 1 / 8, planter: 1 / 10, sign: 0.1 }, 'well kept': { laundry: 0, planter: 1 / 5, sign: 0.25 } };
  /** The chance that a line is strung over an alley at a place where it could be, by the houses beside it. */
  const STRUNG = { shabby: 0.8, ordinary: 0.6, 'well kept': 0.12 };
  const WORDS = {
    tabernae: 'Row of shops under one roof',
    shophouse: 'House over a shop',
    house: 'Small house',
    insula: 'Tenement',
    court_insula: 'Courtyard tenement',
    domus: 'Modest house round a court',
    domus_grand: 'Great house with atrium and peristyle',
    horreum: 'Warehouse round a court',
    store_hall: 'Long storehouse',
    dock_shed: 'Quay shed',
    workshop: 'Workshop',
  };
  /** The text of data/history.js that tells of a kind of building: nobody knows a thing about the one house, but a good deal about its like. */
  const HISTORY = {
    tabernae: 'kind-shops', market: 'kind-shops', shophouse: 'kind-shops', insula: 'kind-flats', court_insula: 'kind-flats', house: 'kind-houses', domus: 'kind-houses', domus_grand: 'kind-mansions',
    horreum: 'kind-stores', store_hall: 'kind-stores', dock_shed: 'kind-stores', horrea_court: 'kind-stores', workshop: 'kind-workshops',
  };
  const CENTRAL_WORDS = { insula: 'Brick city block', court_insula: 'Brick city block round a court', shophouse: 'Narrow brick house' };
  const FLOORS = ['', 'of one floor', 'of two floors', 'of three floors', 'of four floors', 'of five floors'];
  const VACANT_WORDS = {
    burnt: ['Burnt-out lot', 'Rubble and a stub of wall where a house burned.'],
    site: ['Building site', 'A new house going up in scaffolding.'],
    garden: ['Garden plot', 'A walled kitchen garden.'],
    yard: ['Timber yard', 'Stacks of beams and firewood behind a wall.'],
    stacks: ['Open store', 'Amphorae, crates and sacks stacked in a walled yard.'],
    vats: ['Vat yard', 'Sunk jars and pits for tanning or dyeing behind a wall.'],
    kilns: ['Kiln yard', 'A potter\'s kilns, clay and firewood in a walled yard.'],
    hortus: ['Walled garden', 'The garden of a great house: trees, a pavilion, a pool, behind a high wall.'],
  };

  /** K28 props of a yard by trade (S15). */
  const TRADE_PROPS = {
    docks: ['crate_pile', 'barrel_pile', 'sack_heap', 'cart'], riverside: ['crate_pile', 'barrel_pile', 'sack_heap', 'beam_stack', 'stone_pile', 'cart'], tanning: ['barrel_pile', 'wood_pile', 'sack_heap', 'cart'],
    pottery: ['oven', 'oven', 'wood_pile', 'crate_pile', 'stone_pile'], mills: ['sack_heap', 'sack_heap', 'cart', 'barrel_pile', 'stone_pile'],
    shipyard: ['beam_stack', 'plank_stack', 'wood_pile', 'wood_pile'], horrea: ['crate_pile', 'barrel_pile', 'sack_heap', 'cart'],
  };
  const STACK_PROPS = { stacks: ['crate_pile', 'barrel_pile', 'sack_heap', 'sack_heap', 'cart'], vats: ['barrel_pile', 'wood_pile', 'sack_heap'], kilns: ['oven', 'wood_pile', 'stone_pile', 'crate_pile'] };

  const K09 = 'K09_insula', K09B = 'K09b_insula_life', K19 = 'K19_street_clutter', K20 = 'K20_leanto', K28 = 'K28_yard';

  // ------------------------------------------------------------------ small helpers
  /** The name of a building: a workshop takes its trade's name in an industrial quarter (plan/blocks.js, TRADES). */
  function wordOf(b) {
    const t = b.type === 'workshop' && b.lot.trade && BL.TRADES[b.lot.trade];
    if (b.central && CENTRAL_WORDS[b.type]) return CENTRAL_WORDS[b.type];
    return t ? t.workshop : WORDS[b.type];
  }
  let told = null; // Map title -> key of data/history.js
  /** The key of the text in data/history.js about the kind of a building of the quarters, or null. By its title, which the saved quarters (plan/districts.js) keep too. */
  function historyOf(standin) {
    if (!told) {
      told = new Map();
      for (const words of [WORDS, CENTRAL_WORDS, Rome.monumental.WORDS]) for (const type of Object.keys(words)) if (HISTORY[type]) told.set(words[type], HISTORY[type]);
      for (const t of Object.values(BL.TRADES)) told.set(t.workshop, HISTORY.workshop);
    }
    return (standin && standin.category === 'building' && told.get(standin.title)) || null;
  }
  const h2 = BL.h2, rng = BL.rng, hashStr = BL.hashStr;
  function pick(weights, r) {
    let total = 0;
    for (const k in weights) total += weights[k];
    if (total <= 0) return null;
    let t = r * total;
    for (const k in weights) { t -= weights[k]; if (t < 0) return k; }
    return Object.keys(weights)[0];
  }
  const range = (r, ab) => ab[0] + (ab[1] - ab[0]) * r();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  function signedArea(r) { return Rome.geom.signedArea(r); }
  const segDist = (x, z, a, b) => Rome.geom.distToSegment(x, z, a, b).d;
  /** Point where line p + s d meets line q + t e (null if parallel). */
  function meet(p, d, q, e) {
    const den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-9) return null;
    const s = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den;
    return [p[0] + d[0] * s, p[1] + d[1] * s];
  }
  /** Outward unit normal of edge a -> b of a ring whose signed area has sign `sg`. */
  function outward(a, b, sg) {
    const l = dist(a, b) || 1;
    return [((b[1] - a[1]) / l) * sg, (-(b[0] - a[0]) / l) * sg];
  }
  /** A convex ring with each edge moved outward by off[k] (negative: inward). Null if it turns inside out. */
  function offsetRing(ring, off) {
    const n = ring.length, sg = Math.sign(signedArea(ring)) || 1;
    const lines = ring.map((a, k) => {
      const b = ring[(k + 1) % n], o = outward(a, b, sg), d = [b[0] - a[0], b[1] - a[1]];
      return { p: [a[0] + o[0] * off[k], a[1] + o[1] * off[k]], d };
    });
    const out = [];
    for (let k = 0; k < n; k++) {
      const L0 = lines[(k + n - 1) % n], L1 = lines[k];
      const q = meet(L0.p, L0.d, L1.p, L1.d);
      if (!q) return null;
      out.push(q);
    }
    if (Math.sign(signedArea(out)) !== sg || !BL.convex(out)) return null;
    return out;
  }
  /** The least distance between the two pairs of opposite edges of a quad (its narrower width). */
  function quadWidth(q) {
    const w1 = Math.min(segDist(q[2][0], q[2][1], q[0], q[1]), segDist(q[3][0], q[3][1], q[0], q[1]));
    const w2 = Math.min(segDist(q[3][0], q[3][1], q[1], q[2]), segDist(q[0][0], q[0][1], q[1], q[2]));
    return Math.min(w1, w2);
  }

  /** Triangles of a model part, or -1 if the model is not loaded. */
  const trisCache = new Map();
  function partOf(model, part) {
    const m = Rome.models.get(model);
    if (!m) return null;
    return m[part] || m[model.slice(0, model.indexOf('_')) + '_' + part] || null;
  }
  function trisOf(model, part) {
    const k = model + '/' + part;
    if (!trisCache.has(k)) {
      const p = partOf(model, part);
      trisCache.set(k, p ? p.reduce((n, q) => n + q.indices.length / 3, 0) : -1);
    }
    return trisCache.get(k);
  }

  // ------------------------------------------------------------------ index
  const TOPS = new WeakMap();
  const FACES = 3, FACED = 14; // m from a front to the edge of its street; and to the edge of another one that it is taken to face instead
  /**
   * The footway level of the street that lot `lot` fronts, at the point of it nearest to p, a point of its front; null where it faces none.
   * A saved house stays where it is when its street is led on another line: it then faces the street before its front now, not the one it is named after.
   */
  function streetTop(edges, lot, p, ground) {
    const rid = lot.front.id.replace(/\.[lr]\..*$/, ''), ox = -(lot.sides[0][0] + lot.sides[1][0]), oz = -(lot.sides[0][1] + lot.sides[1][1]), spare = (lot.push || 0) + (lot.gap || 0);
    let own = null, od = FACES + spare, other = null, bd = FACED;
    for (const e of edges) {
      if (!e.record) continue;
      const named = e.record.id === rid;
      // nearest point on the sampled line, not the nearest sample: a straight stretch has few samples
      for (let i = 0; i + 1 < e.samples.length; i++) {
        const a = e.samples[i], c = e.samples[i + 1], dx = c.x - a.x, dz = c.z - a.z;
        const t = Math.max(0, Math.min(1, ((p[0] - a.x) * dx + (p[1] - a.z) * dz) / Math.max(1e-6, dx * dx + dz * dz)));
        const qx = a.x + dx * t - p[0], qz = a.z + dz * t - p[1], l = Math.hypot(qx, qz), d = l - (a.half || 0);
        if (named && d < od) { od = d; own = [e, i, t]; }
        if (d < bd && qx * ox + qz * oz > l) { bd = d; other = [e, i, t]; } // before the front, not beside or behind it
      }
    }
    const best = own || other;
    if (!best) return null;
    let h = TOPS.get(best[0]);
    if (!h) { h = Rome.roads.heights(best[0], ground); TOPS.set(best[0], h); }
    const [e, i, t] = best;
    return h[i] + (h[i + 1] - h[i]) * t + ((t < 0.5 ? e.samples[i] : e.samples[i + 1]).foot > 0 ? 0.2 : 0);
  }

  const CACHE = new Map(); // zone id -> { sig, res }: layouts kept between indexings
  function boxOf(s) {
    if (s.rect) return s.rect;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of s.ring || s) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  }
  /** The box round the footprint of landmark `rec`, turned as it is, WALL_TUCK inside its outer cells: the cells of a turned model stand out past its walls as teeth. */
  function wallRing(rec) {
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, cs = Math.cos(h), sn = Math.sin(h), [px, pz] = rec.position;
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const r of Rome.foundations.cover(rec)) for (const [x, z] of [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]) {
      const u = (x - px) * cs + (z - pz) * sn, v = (z - pz) * cs - (x - px) * sn;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    u0 += WALL_TUCK; v0 += WALL_TUCK; u1 -= WALL_TUCK; v1 -= WALL_TUCK;
    return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [px + u * cs - v * sn, pz + u * sn + v * cs]);
  }
  /** `indexSteps` in one go. */
  function index(plan, ground, only) {
    const steps = indexSteps(plan, ground, only);
    let r;
    do r = steps.next(); while (!r.done);
    return r.value;
  }
  /**
   * Lays out the neighbourhoods. With `only` (a Set of record ids, after an edit in the game: CityPlan.reindexZones) just those and
   * the ones whose surroundings have changed since are worked out; what is returned then holds those zones alone, named in `redone`.
   * In steps: it stops before every zone and between the parts of its layout, so that the game can go on in between.
   */
  function* indexSteps(plan, ground, only) {
    const none = { pieces: [], cover: [], standins: new Map(), shapes: [], lots: [], lanes: [], courts: [], buildings: [], at: () => null, stats: null };
    const isPoint = Rome.schema.isPoint;
    const recs = (plan.records('neighbourhoods') || []).filter((r) => Array.isArray(r.polygon) && r.polygon.length >= 3 && r.polygon.every(isPoint));
    if (!recs.length || !BL) return none;
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    const zones = recs.map((r) => ({ id: r.id, ring: r.polygon, seed: r.seed, quality: r.quality, mix: r.mix, storeysMax: r.storeysMax, lanes: r.lanes, density: r.density, trade: r.trade, title: r.title, character: r.character }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    // what stands on the ground; aqueduct arcades keep 4.5 m clear each side
    const shapes = [];
    const seenAq = new Set(), housed = new Set();
    for (const s of Rome.occupancy.shapes(plan)) {
      if (s.kind === 'aqueducts' && s.record && Array.isArray(s.record.points)) {
        if (!seenAq.has(s.record)) {
          seenAq.add(s.record);
          for (const r of Rome.occupancy.strip(s.record.points, (s.record.width || 2) / 2 + AQUEDUCT_CLEAR)) shapes.push({ ring: r });
        }
        continue;
      }
      // a monument keeps MONUMENT_CLEAR of open ground round it: a street or a square, never a house against its wall
      if (s.kind === 'landmarks' && s.rect) {
        if (s.record.clearMargin === 0) { // a house among the others: they stand wall to wall with it, and its lane is paved up to it
          if (!housed.has(s.record)) { housed.add(s.record); shapes.push({ kind: 'landmarks', record: s.record, ring: wallRing(s.record), cover: false }); }
          continue;
        }
        const c = MONUMENT_CLEAR, r = s.rect;
        shapes.push({ kind: 'landmarks', record: s.record, rect: [r[0] - c, r[1] - c, r[2] + c, r[3] + c], cover: false });
        continue;
      }
      shapes.push(s);
    }
    // A monument's levelled platform (`pad` with `footprint`) is kept whole, not just the floors the model draws on it:
    // the open court of a porticus, a forum or a camp is part of the monument, and no lot may stand in it.
    for (const lm of plan.records('landmarks') || []) {
      const pad = lm.pad;
      if (!pad || pad.shape !== 'rect' || !pad.footprint || !isPoint(lm.position) || !(pad.a > 0) || !(pad.b > 0)) continue;
      const h = ((lm.headingDeg || 0) * Math.PI) / 180, cs = Math.cos(h), sn = Math.sin(h), c = lm.position;
      shapes.push({ kind: 'landmarks', record: lm, cover: false,
        ring: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c[0] + u * pad.a * cs - v * pad.b * sn, c[1] + u * pad.a * sn + v * pad.b * cs]) });
    }
    // The same for a court its model closes in, where the pad is smaller than the monument (the Porticus Pompeianae).
    const laid = plan.limit ? zones.map((zone) => boxOf(zone.ring)).filter((b) => plan.builtBox(b, 40)) : null; // the zones that are laid out below
    for (const lm of plan.records('landmarks') || []) {
      if (laid && isPoint(lm.position)) {
        const [x, z] = lm.position, r = Rome.foundations.reach(lm) + 8;
        if (!laid.some((b) => b[2] >= x - r && b[0] <= x + r && b[3] >= z - r && b[1] <= z + r)) continue; // its courts are near none of them
      }
      for (const r of Rome.occupancy.courts(lm)) shapes.push({ kind: 'landmarks', record: lm, rect: r, cover: false });
    }
    // The way in from the street to a door (`approach` of a landmark) stays open.
    for (const lm of plan.records('landmarks') || []) {
      if (!Array.isArray(lm.approach) || !lm.approach.every(isPoint)) continue;
      for (const r of Rome.occupancy.strip(lm.approach, APPROACH_CLEAR)) shapes.push({ kind: 'landmarks', record: lm, ring: r, cover: false });
    }
    const H = (x, z) => ground.heightAt(x, z);
    const regions = Rome.regions ? Rome.regions.of(plan) : null;
    const regionAt = regions ? (x, z) => regions.at(x, z) : null;
    for (const sh of shapes) sh._box = sh._box || boxOf(sh);
    const regionSig = regions ? hashStr(JSON.stringify(plan.records('regions') || [])) : 0;

    const standins = new Map();
    const outShapes = [];
    const cover = [];
    const pieces = new Map();
    const buildings = [];
    const results = [];
    const sigAdd = (p, v) => { p.sig = (Math.imul(p.sig, 31) + (v | 0)) >>> 0; };
    let reused = 0, nLaundry = 0;
    const plots = Rome.data.get('plots') || {}; // the lanes and lots as saved (plan/plots.js)
    // what is set down by hand: ground laid out anew keeps off it
    const keepOff = (plan.records('props') || []).filter((r) => isPoint(r.position)).map((r) => [r.position[0], r.position[1], (Rome.propKinds && (Rome.propKinds.get(r.type) || {}).room) || 1]);
    const redone = [];
    const roadEdges = ((plan.roads && plan.roads.edges) || []).filter((e) => e.samples && e.samples.length > 1).map((e) => ({ e, box: boxOf(e.samples.map((q) => [q.x, q.z])) }));
    // Each zone is laid out on its own raster (a map-wide raster would be far too large), and kept until what it
    // stands among changes: an edit far away re-indexes nothing here.
    for (let zi = 0; zi < zones.length; zi++) {
    const zone = zones[zi];
    yield zone.id;
    const zb = boxOf(zone.ring), m = 8;
    const near = (b) => b[2] >= zb[0] - m && b[0] <= zb[2] + m && b[3] >= zb[1] - m && b[1] <= zb[3] + m;
    // the higher id wins an overlap: a later zone's outline is ground this one keeps off
    if (!plan.builtBox(zb, 40)) continue; // outside the part of the city that is built
    const own = shapes.filter((sh) => near(sh._box));
    for (const o of zones.slice(zi + 1)) if (near(boxOf(o.ring))) own.push({ ring: o.ring });
    const edges = roadEdges.filter((r) => near(r.box)).map((r) => r.e);
    let sig = hashStr(JSON.stringify(zone)) ^ regionSig;
    for (const sh of own) sig = (Math.imul(sig, 31) + hashStr(JSON.stringify(sh.rect || sh.ring))) >>> 0;
    const mixIn = (v) => { sig = (Math.imul(sig, 31) + Math.round(v * 100)) >>> 0; };
    for (const e of edges) {
      for (const q of e.samples) { mixIn(q.x); mixIn(q.z); mixIn(q.half); }
      mixIn(e.width);
      sig = (Math.imul(sig, 31) + hashStr((e.kind || '') + (e.record && e.record.frontage || ''))) >>> 0;
    }
    let res;
    const hit = CACHE.get(zone.id);
    if (only && !only.has(zone.id) && hit && hit.sig === sig) continue;
    redone.push(zone.id);
    if (hit && hit.sig === sig) { res = hit.res; reused++; }
    else {
      const saved = Rome.plots ? Rome.plots.unpack(zone, plots[zone.id]) : null;
      const DI = Rome.districts, keys = DI && DI.wanted(zone.id) ? { look: DI.lookKey(zone, regionSig), sig: DI.groundKey(zone, own, edges, plots[zone.id], H) } : null;
      const kept = keys && DI.housing(zone, saved, keys); // what is saved of the houses themselves (plan/districts.js)
      if (kept && kept.layout && !(BL.fill && BL.fill(zone.id))) res = kept.layout();
      else {
        const steps = BL.layoutSteps([zone], own, { edges, nodes: (plan.roads && plan.roads.nodes) || [] }, regionAt,
          { height: H, steep: STEEP, keepOff, saved, fill: BL.fill ? BL.fill(zone.id) : null }); // `fill`: tools/plots.js
        let r;
        while (!(r = steps.next()).done) yield zone.id;
        res = r.value;
        if (kept) for (const lot of res.lots) { const house = kept.house(lot.id); if (house) kept.use(lot, house); }
      }
      res.keys = keys;
      res.kept = kept;
      CACHE.set(zone.id, { sig, res });
    }
    yield zone.id;
    results.push(res);

    // ---------------------------------------------------------------- buildings: wings, faces, finish, roof
    const prevByFront = new Map();
    const zoneBuildings = [];
    const MO = Rome.monumental; // the monumental frontage (K38): its lots share platforms and covered walks along a street
    if (MO && zone.density === 'monumental') MO.plan(res.lots, (lot, p) => (Rome.roads && Rome.roads.heights ? streetTop(edges, lot, p, ground) : null), H);
    for (const lot of res.lots) {
      const r = rng(h2(lot.seed, 7, 1));
      const [A, B] = lot.ring;
      const fm = mid(A, B);
      const sA = lot.sides[0], sB = lot.sides[1], dA = lot.dirs[0], dB = lot.dirs[1];
      const across = (d) => [[A[0] + sA[0] * d / dA, A[1] + sA[1] * d / dA], [B[0] + sB[0] * d / dB, B[1] + sB[1] * d / dB]];
      const inward = [(sA[0] + sB[0]) / 2, (sA[1] + sB[1]) / 2];
      let floorY = H(fm[0] + inward[0] * 0.3, fm[1] + inward[1] * 0.3) + 0.15;
      // A front that stands back from an arcaded avenue takes the avenue's footway as its floor where the ground
      // has fallen away by the front line, so the building and the portico before it stand level with the street
      // on a plinth, not in a dip behind a parapet.
      let streetFloor = null, frontFloor = null;
      if (lot.front.arc && Rome.roads && Rome.roads.heights) {
        const top = streetTop(edges, lot, fm, ground);
        if (top !== null && top > floorY - 0.15) { floorY = top + 0.02; streetFloor = top; }
        if (top !== null) frontFloor = floorY - 0.02; // the fill takes the strip up to this floor, not down to the ground between
      }
      const b = { lot, id: lot.id, type: lot.type, storeys: lot.storeys, tier: lot.tier, quality: lot.quality, seed: lot.seed, floorY, streetFloor, frontFloor, wings: [], yard: null, court: null };
      if (lot.type === 'vacant') {
        b.vacant = lot.vacant;
        buildings.push(b); zoneBuildings.push(b);
        continue;
      }
      if (MO && lot.monumental) {
        MO.shape(b, lot, res);
        buildings.push(b); zoneBuildings.push(b);
        continue;
      }
      const T = lot.type;
      const own = (res.kept && res.kept.house(lot.id) || {}).choice; // as it was saved, else chosen here
      const c = (b.choice = own || { shape: 'closed', wing: 0, back: 0 });
      // wings
      let court = null;
      if (own) { if (own.shape !== 'closed') { court = offsetRing(lot.ring, [-own.wing, -own.wing, -own.wing, -own.wing]); if (own.shape === 'well') b.well = true; } }
      else if (T === 'court_insula' || T === 'domus_grand' || T === 'horreum' || (T === 'domus' && (lot.plot ? quadWidth(lot.ring) >= 15 : lot.depth >= 16 && lot.frontage >= 12))) {
        const wd = Math.min(range(r, lot.central && T === 'court_insula' ? CENTRAL_WING : WING[T]), lot.depth / 3);
        const inner = offsetRing(lot.ring, [-wd, -wd, -wd, -wd]);
        if (inner && quadWidth(inner) >= COURT_MIN) { court = inner; c.shape = 'court'; c.wing = wd; }
      }
      // a deep tenement gets its light from a well between four wings (Ostia, Insula of Diana)
      const flats = lot.plot && (T === 'insula' || T === 'court_insula' || T === 'shophouse'); // in a whole block, which is built up to its edges
      if (!own && !court && (T === 'insula' || flats) && !lot.central && !lot.front.arcade) {
        const wd = Math.min(WELL_WING[1], ((lot.plot ? quadWidth(lot.ring) : Math.min(lot.frontage, lot.depth)) - LIGHT_WELL) / 2);
        const inner = wd >= WELL_WING[0] ? offsetRing(lot.ring, [-wd, -wd, -wd, -wd]) : null;
        if (inner && quadWidth(inner) >= LIGHT_WELL - 0.4) { court = inner; b.well = true; c.shape = 'well'; c.wing = wd; }
      }
      if (court) {
        const o = lot.ring, i = court;
        for (let k = 0; k < 4; k++) {
          // wing k on lot edge k: outer edge, mitre, inner edge (the court), mitre
          b.wings.push({ ring: [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], role: k === 0 ? 'front' : 'ring', storeys: lot.storeys, inner: [1, 3], courtEdge: 2 });
        }
        b.court = court;
      } else {
        let wd = own ? own.wing : range(r, T === 'domus' || T === 'domus_grand' ? DOMUS_ONE : WING[T] || WING.shophouse);
        // a central block fills its lot from the street to the back line; only a very deep lot keeps a paved yard
        if (!own && lot.central && T !== 'domus') wd = lot.depth <= CENTRAL_DEPTH ? lot.depth : CENTRAL_FRONT;
        if (!own && lot.trade && lot.front.arcade) wd = Math.max(wd, 8); // room for a shop or a store behind the covered walk
        if (!own && flats) wd = lot.depth <= SOLID ? lot.depth : Math.min(wd, SOLID - 2);
        if (lot.depth - wd < 3) wd = lot.depth;
        wd = c.wing = Math.min(wd, lot.depth);
        const [D1, C1] = across(wd);
        b.wings.push({ ring: [A, B, C1, D1], role: 'front', storeys: lot.storeys, inner: [] });
        const left = lot.depth - wd;
        if (own ? own.back : flats ? left >= BACK_DEPTH[0] + 3 : (T === 'shophouse' || T === 'insula') && left >= BACK_DEPTH[0] + 3 && r() < BACK_WING && lot.storeys > 1) {
          const bd = (c.back = own ? own.back : flats ? Math.min(SOLID, left - range(r, BACK_COURT)) : range(r, BACK_DEPTH));
          const [D2, C2] = across(lot.depth - bd), [D3, C3] = across(lot.depth);
          b.wings.push({ ring: [D2, C2, C3, D3], role: 'back', storeys: Math.max(1, lot.storeys - 1), inner: [] });
          if (lot.depth - bd - wd > 0.5) b.yard = [D1, C1, C2, D2];
        } else if (left > 0.5) {
          const [D3, C3] = across(lot.depth);
          b.yard = [D1, C1, C3, D3];
        }
      }
      // faces of every wing
      for (const w of b.wings) {
        w.sg = Math.sign(signedArea(w.ring)) || 1;
        w.faces = w.ring.map((a, k) => {
          const c = w.ring[(k + 1) % 4];
          const o = outward(a, c, w.sg);
          if (w.inner.includes(k)) return { kind: 'inner', o };
          if (w.courtEdge === k) return { kind: 'court', o };
          if (w.role === 'front' && k === 0 && !court) return { kind: 'street', cls: lot.front.cls, o, front: true };
          if (court && w.role === 'front' && k === 0) return { kind: 'street', cls: lot.front.cls, o, front: true };
          return Object.assign(classify(res, a, c, o, lot), { o });
        });
      }
      // finish: a type and tier fit, never the same finish and body as the neighbour before
      const fits = Object.keys(FINISHES).filter((f) => FINISHES[f].types.includes(T) && FINISHES[f].tiers.includes(lot.tier));
      const choose = () => {
        if (lot.central && T !== 'domus') { const f = pick(CENTRAL_FINISH, r()); const F = FINISHES[f]; return { name: f, body: f === 'brick_washed' ? 'brick_pale' : F.body[Math.floor(r() * F.body.length)] }; }
        const f = fits.length ? fits[Math.floor(r() * fits.length)] : 'plaster_plain';
        const F = FINISHES[f];
        let body = F.body[Math.floor(r() * F.body.length)];
        if (f === 'plaster_ochre' && lot.tier !== 'well kept') body = F.faded;
        return { name: f, body };
      };
      const prev = prevByFront.get(lot.front.id);
      if (!own) {
        let fin = choose();
        if (prev && prev.fin && prev.fin.name === fin.name && prev.fin.kind === fin.body) fin = choose();
        fin.kind = fin.body; // before its shade
        if (fin.body === 'brick') fin.body = brickOf(lot.seed, prev && prev.fin && prev.fin.body);
        c.fin = fin;
      }
      const fin = (b.fin = c.fin);
      prevByFront.set(lot.front.id, b);
      const F = FINISHES[fin.name];
      b.brick = F.brick || (fin.body.startsWith('brick') ? fin.body : 'brick');
      b.groundKey = F.ground || fin.body;
      b.dado = F.dado ? (lot.tier === 'shabby' ? 'painted_red_faded' : 'painted_red') : null;
      b.eavesBand = F.band && lot.tier === 'well kept' ? F.band : null;
      b.frame = !!F.frame;
      b.patches = F.patches || null;
      // storeys and heights
      b.ground = STORE_TYPES.includes(T) ? STORE_STOREY : T === 'domus_grand' ? GRAND_STOREY : T === 'domus' ? DOMUS_STOREY : T === 'house' ? HOUSE_STOREY : T === 'workshop' ? WORK_STOREY : SHOP_STOREY;
      if (!own) {
        c.upstand = UPSTAND[Math.floor(r() * 3)];
        c.attic = lot.tier === 'shabby' && lot.storeys >= 3 && r() < 0.25;
        c.roof = pick(ROOFS[T], r()) || 'gable';
        r(); // once the roof's colour: kept, so that what is drawn by lot after it stays as it is
        c.roofKey = tileOf(lot.tier, lot.seed, prev && prev.roofKey);
        c.sag = lot.tier === 'shabby' ? 0.1 + r() * 0.15 : 0;
      }
      b.upstand = c.upstand; b.attic = c.attic; b.roofKey = c.roofKey; b.sag = c.sag;
      // roof by type, one per building (a court type: ring or terrace for all four wings)
      b.roof = c.roof;
      if (b.roof === 'ring' && !court) b.roof = 'gable';
      if (court && b.roof !== 'terrace') b.roof = 'ring';
      if (b.roof === 'gable' && lot.corner && T === 'insula') b.roof = 'hip';
      b.inward = (T === 'domus' || T === 'domus_grand') && court && b.roof === 'ring';
      // a central block on a drawn street stands over a pier arcade (not on an arcaded avenue: K21 stands there already)
      b.central = !!lot.central;
      b.arcade = 0;
      if ((lot.central && T !== 'domus' && !lot.front.arc || lot.front.arcade) && lot.front.line === 'street' && (b.ground === SHOP_STOREY || STORE_TYPES.includes(T))) {
        const fw = wingDepth(b.wings[0], 0);
        if (fw >= ARCADE.minWing) b.arcade = fw >= 8 ? ARCADE.deep : ARCADE.shallow;
      }
      if (lot.central && b.roof === 'pent') b.roof = 'gable';
      buildings.push(b); zoneBuildings.push(b);
    }
    // who stands beside whom under one run of arcades: where the floors differ the lower walk climbs to the higher
    const walks = new Map();
    for (const b of zoneBuildings) if (b.arcade && !b.mon) { const k = b.lot.front.id; if (!walks.has(k)) walks.set(k, []); walks.get(k).push(b); }
    for (const list of walks.values()) {
      list.sort((a, b) => a.lot.span[0] - b.lot.span[0]);
      for (let i = 1; i < list.length; i++) if (Math.abs(list[i].lot.span[0] - list[i - 1].lot.span[1]) < 0.6) { list[i - 1].walkNext = list[i]; list[i].walkPrev = list[i - 1]; }
    }

    // ---------------------------------------------------------------- shapes, stand-ins, pieces
    const zonePieces = [];
    const byChunk = new Map();
    let last = null;
    const pieceOf = (x, z) => {
      const col = plan.chunkCol(x), row = plan.chunkRow(z);
      if (last && last.col === col && last.row === row) return last;
      const k = col * 65536 + row;
      last = byChunk.get(k);
      if (!last) {
        last = { id: 'blocks@' + zone.id + '@' + col + ',' + row, col, row, record: { id: zone.id + '.ground' }, items: [], sig: 0, ground: [], res };
        byChunk.set(k, last); pieces.set(last.id, last); zonePieces.push(last);
      }
      return last;
    };
    for (const b of zoneBuildings) {
      const lot = b.lot;
      const c = lot.centre;
      if (b.vacant) {
        const w = VACANT_WORDS[b.vacant];
        standins.set(lot.id, { id: lot.id, title: w[0], category: 'open space', description: w[1], grade: 'D' });
        outShapes.push({ kind: 'blocks', record: null, ring: lot.ring, cover: false, layer: 'block' });
      } else {
        const words = b.mon ? MO.STORIES[b.type] : wordOf(b) + (b.type === 'tabernae' ? '' : ' ' + FLOORS[b.storeys]) + (b.type === 'insula' || b.type === 'court_insula' || b.type === 'shophouse' ? (b.arcade ? ' over an arcade of shops' : ' over shops') : '') + '.';
        const doorEdges = [0];
        const fw = b.wings[0];
        for (const k of [1, 3]) if (fw.faces[k].kind === 'street') doorEdges.push(k);
        const standin = { id: lot.id, title: b.mon ? MO.WORDS[b.type] : wordOf(b), category: 'building', description: words.slice(0, 140), grade: 'D',
          type: BL.TYPES[b.type].schema, storeys: b.storeys, doorEdges, polygon: lot.ring, neighbourhood: lot.zone };
        if (b.frontFloor !== null) standin.streetFloor = b.frontFloor; // world/edgefill.js floors the strip before it at this level
        standins.set(lot.id, standin);
        for (const w of b.wings) outShapes.push({ kind: 'footprints', record: standin, ring: w.ring, cover: true, concave: false });
        if (b.platform) outShapes.push({ kind: 'footprints', record: standin, ring: b.platform, cover: true, concave: false });
        if (b.seam) { cover.push(b.seam); standin.meetsStreet = true; } // its own paving runs to the street: no fill between (world/edgefill.js)
        if (b.yard) outShapes.push({ kind: 'blocks', record: null, ring: b.yard, cover: false, layer: 'block' });
        // the peristyle of a great house is a floor of its own: the ground under it is cut, K10
        if (b.court) outShapes.push(b.type === 'domus_grand' || b.mon ? { kind: 'footprints', record: standin, ring: b.court, cover: true, concave: false } : { kind: 'blocks', record: null, ring: b.court, cover: false, layer: 'block' });
      }
      const p = pieceOf(c[0], c[1], lot.zone);
      p.items.push({ t: b.vacant ? 'v' : 'b', b });
      sigAdd(p, hashStr(lot.id)); sigAdd(p, b.storeys * 131 + (lot.seed & 1023));
    }
    const lotB = new Map();
    for (const b of zoneBuildings) lotB.set(b.lot.id, b);
    res.lotB = lotB;
    for (const ln of res.lanes) {
      standins.set(ln.id, { id: ln.id, title: ln.kind === 'vicus' ? 'Lane' : 'Alley', category: 'street',
        description: (ln.kind === 'vicus' ? 'A lane between the blocks' : 'A narrow alley between the houses') + (ln.court ? ', ending in a small court' : '') + '.', grade: 'D' });
      for (const poly of ln.polys || []) outShapes.push({ kind: 'blocks', record: null, ring: poly, cover: false, layer: 'block' });
      if (ln.kind === 'alley') {
        for (const it of Rome.lanes.arches(res, ln)) { const p = pieceOf(...mid(it.p, it.q)); p.items.push(it); sigAdd(p, Math.round(it.p[0] * 4) ^ Math.round(it.p[1] * 4)); }
      }
      {
        // item 3: a washing line strung across where a house of two floors or more stands on both sides: often over an alley between poor
        // houses, less often between good ones, and now and then, higher up, over a wider lane between tenements
        const wide = ln.kind !== 'alley';
        const lr = rng(h2(hashStr(ln.id), 3, 99));
        const w2 = (ln.width || 2.7) / 2 + 0.9;
        const gi = res.grid;
        const sideB = (x, z) => {
          const idx = res.lotIndexCell(Math.floor(x) - gi.i0, Math.floor(z) - gi.j0);
          const lt = idx >= 0 ? res.lots[idx] : null;
          const bb = lt && lotB.get(lt.id);
          return bb && !bb.vacant && bb.storeys >= (wide ? 3 : 2) && !bb.arcade && !bb.mon ? bb : null;
        };
        let s = 6 + lr() * 10;
        for (let k = 0, last = ln.points.length - 2; k <= last; k++) {
          const a = ln.points[k], e = ln.points[k + 1], L = dist(a, e), d = dirOf(a, e), n = [-d[1], d[0]];
          if (k) s = ln.bent ? s - dist(ln.points[k - 1], a) : 6 + lr() * 10; // round a bend the lines go on at the same distances
          for (; s < L - (ln.bent && k < last ? 0 : 4); s += 14 + lr() * 14) {
            const roll = lr();
            if (roll > 0.8) continue;
            const x = a[0] + d[0] * s, z = a[1] + d[1] * s;
            const B1 = sideB(x + n[0] * w2, z + n[1] * w2), B2 = sideB(x - n[0] * w2, z - n[1] * w2);
            if (!B1 || !B2) continue;
            const tier = [B1.tier, B2.tier].includes('shabby') ? 'shabby' : B1.tier === B2.tier ? B1.tier : 'ordinary';
            if (roll > STRUNG[tier] * (wide ? 0.5 : 1)) continue;
            const p = pieceOf(x, z, ln.zone);
            const it = { t: 'l', p: [x - n[0] * (w2 - 0.9), z - n[1] * (w2 - 0.9)], n, span: (w2 - 0.9) * 2, owner: ln.id, hi: Math.min(B1.storeys, B2.storeys), tier };
            p.items.push(it); nLaundry++;
            sigAdd(p, Math.round(x * 4) ^ Math.round(z * 4));
          }
        }
      }
    }
    const garden = zone.density === 'patrician';
    for (const ct of res.courts) standins.set(ct.id, { id: ct.id, title: garden ? 'Garden' : 'Court', category: 'open space', description: garden ? 'Garden ground between the great houses.' : 'A shared court behind the houses, open to the lane.', grade: 'D' });
    standins.set(zone.id + '.ground', { id: zone.id + '.ground', title: 'Yard ground', category: 'open space', description: 'Trampled yards and back ground of an ordinary quarter.', grade: 'D' });

    // ground cells, 2 m, aligned to the world grid; loose back ground is published as rects (row runs)
    const g = res.grid;
    const CELL = 2;
    const I0 = Math.floor(g.i0 / 2), J0 = Math.floor(g.j0 / 2), I1 = Math.ceil((g.i0 + g.W) / 2), J1 = Math.ceil((g.j0 + g.N) / 2);
    for (let J = J0; J < J1; J++) {
      let run = null; // a cell index may be negative: null is no run
      for (let I = I0; I <= I1; I++) {
        let any = false, loose = false;
        if (I < I1) {
          for (let a = 0; a < 2; a++) for (let c2 = 0; c2 < 2; c2++) {
            const code = res.groundCell(I * 2 + a - g.i0, J * 2 + c2 - g.j0);
            if (code >= 1 && code <= 5) any = true;
            if (code === 3 || code === 4 || code === 5) loose = true;
          }
        }
        if (any) {
          const x = (I + 0.5) * CELL, z = (J + 0.5) * CELL;
          const p = pieceOf(x, z);
          p.ground.push(I, J);
        }
        if (loose && run === null) run = I;
        if (!loose && run !== null) { outShapes.push({ kind: 'blocks', record: null, rect: [run * CELL, J * CELL, I * CELL, (J + 1) * CELL], cover: false, layer: 'block' }); run = null; }
      }
    }
    // in a quarter of great houses the ground left between the houses is garden: trees on what is wide enough for them
    if (garden) {
      const bare = (i, j) => { const code = res.groundCell(i - g.i0, j - g.j0); return code === 3 || code === 4; };
      for (let J = Math.floor(g.j0 / GARDEN_STEP); J * GARDEN_STEP < g.j0 + g.N; J++) for (let I = Math.floor(g.i0 / GARDEN_STEP); I * GARDEN_STEP < g.i0 + g.W; I++) {
        const r = rng(h2(I + 4096, J + 4096, 23));
        const x = (I + 0.2 + r() * 0.6) * GARDEN_STEP, z = (J + 0.2 + r() * 0.6) * GARDEN_STEP;
        let clear = r() < 0.8;
        for (let a = -2; a <= 2 && clear; a++) for (let c2 = -2; c2 <= 2 && clear; c2++) clear = bare(Math.floor(x) + a, Math.floor(z) + c2);
        if (!clear) continue;
        const p = pieceOf(x, z), kind = r() < 0.3 ? 'cypress' : 'round';
        p.items.push({ t: 'o', p: [x, z], kind, size: 0.8 + r() * 0.5, key: kind === 'cypress' ? 'foliage_cypress' : pick(GARDEN_TREES, r()), owner: zone.id + '.ground' });
        sigAdd(p, Math.round(x * 8) * 8191 + Math.round(z * 8));
      }
    }
    for (const p of zonePieces) {
      sigAdd(p, p.ground.length);
      p.items.push({ t: 'g', cells: p.ground });
      delete p.ground;
    }
    }
    for (const id of Array.from(CACHE.keys())) if (!zones.some((z) => z.id === id)) CACHE.delete(id);
    const t1 = (typeof performance !== 'undefined' ? performance : Date).now();
    const all = (k) => results.reduce((a, r) => a.concat(r[k]), []);
    const stats = { ms: Math.round(t1 - t0), zones: zones.length, reused, lots: all('lots').length, lanes: all('lanes').length, courts: all('courts').length, buildings: buildings.filter((b) => !b.vacant).length, laundry: nLaundry,
      saved: results.filter((r) => r.saved === 'all' || r.saved === 'fixed').length, fixed: results.filter((r) => r.saved === 'fixed').length, patched: results.filter((r) => r.saved === 'part').length };
    const zoneAt = (x, z) => results.find((r) => r.grid && x >= r.grid.i0 && z >= r.grid.j0 && x < r.grid.i0 + r.grid.W && z < r.grid.j0 + r.grid.N && r.ground(x, z));
    return { pieces: Array.from(pieces.values()), cover, standins, shapes: outShapes, lots: all('lots'), lanes: all('lanes'), courts: all('courts'), buildings, results, redone,
      at: (x, z) => { const r = zoneAt(x, z); return r ? r.at(x, z) : null; },
      ground: (x, z) => { const r = zoneAt(x, z); return r ? r.ground(x, z) : 0; }, stats };
  }

  /** What a wing edge faces: a street or lane (with its class), the lot's own yard or court, another lot (party) or open ground. */
  function classify(res, a, c, o, lot) {
    const votes = {};
    let cls = null;
    for (const t of [0.25, 0.5, 0.75]) {
      const p = lerp2(a, c, t);
      let kind = 'open';
      for (const d of [0.7, 1.8, 3.2]) {
        const x = p[0] + o[0] * d, z = p[1] + o[1] * d;
        const k = res.classAt(x, z);
        if (k) { kind = 'street'; cls = BL.CLASS_NAME[k]; break; }
        const hit = res.at(x, z);
        if (hit) {
          if (hit.kind === 'lot') kind = hit.item === lot ? 'court' : 'party';
          else if (hit.kind === 'court') kind = 'court';
          else if (hit.kind === 'lane') { kind = 'street'; cls = hit.item.kind === 'vicus' ? 'side' : 'alley'; }
          break;
        }
        if (res.ground(x, z) !== 6) break; // the fill's strip in front of a lot: look further
      }
      votes[kind] = (votes[kind] || 0) + 1;
    }
    let best = 'open', n = 0;
    for (const k in votes) if (votes[k] > n) { n = votes[k]; best = k; }
    return best === 'street' ? { kind: 'street', cls: cls || 'side' } : { kind: best };
  }

  // ------------------------------------------------------------------ emitting
  /** Collects triangles and model parts for one chunk, so the chunk cap can be checked before anything is drawn. */
  // Wall tint (item 1): a building and each bay of each floor take a small shift of value and warmth, so a street of
  // one finish does not read as one colour. Packed in an int: 1 + (value + 8) * 5 + (warmth + 2); 0 is none.
  const TINT_V = 0.012, TINT_MAX = 8;
  const packTint = (v, w) => 1 + (Math.max(-TINT_MAX, Math.min(TINT_MAX, Math.round(v))) + TINT_MAX) * 5 + (Math.max(-2, Math.min(2, Math.round(w))) + 2);
  function tintRgb(t) {
    const v = Math.floor((t - 1) / 5) - TINT_MAX, w = (t - 1) % 5 - 2;
    return [1 + TINT_V * (v + w), 1 + TINT_V * v, 1 + TINT_V * (v - w)];
  }
  function tintedSurf(cache, base, id, m) {
    let t = cache.get(id);
    if (!t) {
      t = [Math.min(1, base[0] * m[0]), Math.min(1, base[1] * m[1]), Math.min(1, base[2] * m[2])];
      t.tex = base.tex;
      t.key = base.key;
      cache.set(id, t);
    }
    return t;
  }
  // Stains of the timber fittings that open and shut (item 2): colour multipliers on the weathered-wood keys, one per
  // building. [r, g, b, id]: natural, dark oak, red ochre, green-grey paint.
  const STAINS = [null, [0.72, 0.7, 0.68, 1], [1.3, 0.78, 0.62, 2], [0.82, 1.0, 0.9, 3], [1.15, 1.05, 0.8, 4]];
  const STAIN_WEIGHTS = { 0: 40, 1: 20, 2: 15, 3: 15, 4: 10 };
  const STAIN_PART = /shutter|door|lattice/;
  const STAIN_KEYS = { timber: 1, wood_weathered: 1 };

  const PLANT = /^(foliage|bark)/; // the parts of a yard's trees, which sway (render/textures.js)
  class Emit {
    constructor() { this.t = []; this.m = []; this.s = []; this.w = []; this.p = []; this.d = []; this.h = []; this.c = []; this.f = null; this.leafy = false; this.count = 0; this.owner = null; this.solid = true; this.repair = 0; this.tint = 0; this.btint = 0; this.bv = 0; this.bw = 0; this.stain = null; this.grime = 0; this.mark = 0; this.loose = false; }
    tri(a, b, c, n, k) {
      const mark = this.mark || (this.repair && Math.abs(n[1]) < 0.3 && Rome.textures.ages(k) ? this.repair : 0); // `repair`: the mark of the house's state of repair (REPAIR in plan/schema.js)
      this.t.push(this.owner, this.solid, a, b, c, n, k, this.tint, mark, this.loose);
      this.count++;
    }
    quad(a, b, c, d, n, k) { this.tri(a, b, c, n, k); this.tri(a, c, d, n, k); }
    /** A plume of smoke from (x, y, z): kind 'oven', 'kiln' (world/emitters.js). Drawn as particles, no triangles. */
    smoke(x, y, z, kind) { this.s.push([x, y, z, kind]); }
    /** A text of world/writing.js. Its letters are drawn by render/writing.js, no triangles. */
    text(t) { this.w.push(t); }
    /** Something people come for (world/errands.js). */
    spot(s) { this.p.push(s); }
    /** A door or gate that swings (world/doors.js): (x, y) the middle of its foot on face F, `out` from the face; `how`: { of, noun, style, leaves, day }. */
    door(F, x, y, out, w, h, how) {
      const p = F.P(x, y, out), n = this.d.filter((d) => d.rec === this.owner).length;
      this.d.push(Object.assign({ id: this.owner + ':' + n, kind: 'blocks', rec: this.owner, noun: 'gate', x: p[0], y, z: p[2], ox: F.o[0], oz: F.o[1], ax: F.e[0], az: F.e[1], w, h, style: 'timber', leaves: 1, day: false, arch: false }, how));
    }
    /**
     * Where people hang and set out things (world/livedin.js), drawn apart near the camera: around the middle of the foot of a field
     * `w` by `h` of face F, at (x, y); `how`: { t: 'window' | 'rail' | 'wall', tier, ... }.
     */
    nook(F, x, y, w, h, how) {
      const p = F.P(x, y, 0);
      this.h.push(Object.assign({ rec: this.owner, x: p[0], y, z: p[2], ox: F.o[0], oz: F.o[1], w, h }, how));
    }
    /** A kit part at origin o (x, y, z), +X along ax ([x, z]), +Y out along ay; s [along, out, up] scale. */
    model(model, part, o, ax, ay, s, solid, swap) {
      const n = trisOf(model, part);
      if (n < 0) return false;
      this.m.push({ owner: this.owner, model, part, o, ax, ay, s: s || [1, 1, 1], solid: !!solid, swap, mark: this.mark, loose: this.loose, stain: STAIN_PART.test(part) ? this.stain : null });
      this.count += n;
      return true;
    }
    /** Hands everything over to the mesh builder: a generator that yields every STEP triangles. */
    *flushSteps(mb, surf, grade) {
      const solid = mb.solid;
      const T = this.t;
      if (this.f) for (const f of this.f) mb.flat(f);
      const tinted = new Map();
      for (let i = 0; i < T.length; i += 10) {
        mb.owner('blocks', T[i]);
        mb.loose = T[i + 9];
        mb.solid = solid && T[i + 1];
        mb.mark = T[i + 8];
        const n = T[i + 5];
        let base = surf(T[i + 6]);
        const tn = T[i + 7];
        if (tn) base = tn[3] ? tintedSurf(tinted, base, T[i + 6] + '|' + tn[3], tn) : tintedSurf(tinted, base, T[i + 6] + '|' + tn, tintRgb(tn)); // washing has shades of its own (world/washing.js)
        mb.tri(T[i + 2], T[i + 3], T[i + 4], n[0], n[1], n[2], base, grade);
        if (i % (STEP * 10) === (STEP - 1) * 10) yield;
      }
      let last = mb.count;
      for (const it of this.m) {
        if (mb.count - last > STEP * 3) { last = mb.count; yield; }
        const parts = partOf(it.model, it.part);
        if (!parts) continue;
        mb.owner('blocks', it.owner);
        mb.loose = it.loose;
        mb.solid = solid && it.solid;
        mb.mark = it.mark;
        const [ox, oy, oz] = it.o, [ax, az] = it.ax, [bx, bz] = it.ay, [sx, sy, sz] = it.s;
        for (const part of parts) {
          const key = it.swap && it.swap[part.key] ? it.swap[part.key] : part.key;
          let base = surf(key);
          if (it.stain && STAIN_KEYS[key]) base = tintedSurf(tinted, base, key + '|s' + it.stain[3], it.stain);
          const p = part.positions, ix = part.indices, ao = part.ao;
          const plant = PLANT.test(part.key) && mb.detail === 'near';
          const v = (i, k) => {
            const along = p[i * 3] * sx, out = -p[i * 3 + 2] * sy;
            const q = [ox + ax * along + bx * out, oy + p[i * 3 + 1] * sz, oz + az * along + bz * out];
            if (ao) q[3] = ao[k] / 255;
            if (plant) q[4] = Rome.textures.plantSway(p[i * 3 + 1] * sz);
            return q;
          };
          for (let k = 0; k < ix.length; k += 3) mb.raw(v(ix[k], k), v(ix[k + 1], k + 1), v(ix[k + 2], k + 2), base, grade);
        }
      }
      mb.solid = solid;
      mb.mark = 0;
      mb.loose = false;
      for (const s of this.s) Rome.emitters.smoke(mb, s[0], s[1], s[2], s[3]);
      if (mb.text) for (const t of this.w) mb.text(t); // a counting stand-in (tools/check.js) has none
      if (mb.spot) for (const s of this.p) mb.spot(s);
      if (mb.door) for (const d of this.d) mb.door(d);
      if (mb.nook) for (const h of this.h) mb.nook(h);
      for (const c of this.c) mb.crown(c);
    }
  }

  /** Detail flags by level of the drop order (S14, Budget). */
  function detailOf(level, lod) {
    if (lod === 'far') return { far: true, fittings: false, flat: true, life: false, rooms: false, trim: false };
    if (lod === 'mid' || level >= LAST) return { fittings: false, flat: true, life: false, rooms: true, trim: false };
    // one thing goes at a time, so that a piece just over the cap loses little. yard: 2 everything in the yards, 1 only the gardens, well and big things, 0 none
    return { fittings: true, flat: false, yard: Math.max(0, 2 - level), life: level < 3, antefixes: level < 1, trim: level < 4, alleyFlat: level >= 5, courtFit: level < 6, halfFlat: level >= 7, rooms: true };
  }

  // ------------------------------------------------------------------ one face
  /**
   * A wall face: from S along e (length L), outward o. P(x, y, out) is a point of it; points near the floor carry
   * the foot's occlusion.
   */
  function faceOf(a, c, o, floorY) {
    const e = [-o[1], o[0]];
    const d = (c[0] - a[0]) * e[0] + (c[1] - a[1]) * e[1];
    const S = d >= 0 ? a : c;
    const L = Math.abs(d);
    const P = (x, y, out) => {
      const q = [S[0] + e[0] * x + o[0] * (out || 0), y, S[1] + e[1] * x + o[1] * (out || 0)];
      if (y < floorY + 2.5) q[3] = Math.max(FOOT_AO, Math.min(1, FOOT_AO + (1 - FOOT_AO) * (y - floorY + 0.4) / 2.9));
      // soot and damp under the eaves: the top metre of a wall darkens towards the roof (item 1)
      if (F.grime && y > F.top - 1.1) {
        const g = 1 - F.grime * Math.min(1, (y - (F.top - 1.1)) / 1.1);
        q[3] = q[3] === undefined ? g : Math.min(q[3], g);
      }
      return q;
    };
    const F = { S, e, o, L, P, n: [o[0], 0, o[1]], floorY, top: 0, grime: 0 };
    return F;
  }

  /** A wall rectangle of face F in face coordinates, at `out` from the face. */
  function rect(E, F, x0, x1, y0, y1, key, out) {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
    // a bay of a floor takes its own small shift of tone (item 1): one draw for every piece of the bay
    if (F.top && key !== 'shadow') {
      const hh = h2(Math.round(F.S[0] * 7) + 4096, Math.round(F.S[1] * 7) + 4096, Math.floor(x0 / BAY) * 64 + Math.floor((y0 - F.floorY) / STOREY) + 32);
      const j = (hh & 7) - 3.5, w = ((hh >> 3) & 3) - 1.5;
      E.tint = packTint(E.bv + j * 0.9, E.bw + w * 0.7);
    }
    E.quad(F.P(x0, y0, out), F.P(x1, y0, out), F.P(x1, y1, out), F.P(x0, y1, out), F.n, key);
    E.tint = E.btint;
  }

  /**
   * A panel x0..x1, y0..y1 of face F with rectangular holes (all on one row: same y0, y1), split across by colour
   * bands [[ya, yb, key], ...] and with an inlay { x0, x1, y0, y1, key } (a patch, a bricked-up or flat window).
   */
  function panel(E, F, x0, x1, y0, y1, key, holes, bands, inlay) {
    const rects = [];
    if (!holes || !holes.length) rects.push([x0, x1, y0, y1]);
    else {
      const hy0 = Math.max(y0, holes[0].y0), hy1 = Math.min(y1, holes[0].y1);
      rects.push([x0, x1, y0, hy0], [x0, x1, hy1, y1]);
      const hs = holes.slice().sort((p, q) => p.x0 - q.x0);
      let x = x0;
      for (const h of hs) { rects.push([x, h.x0, hy0, hy1]); x = h.x1; }
      rects.push([x, x1, hy0, hy1]);
    }
    for (const r0 of rects) {
      if (r0[1] - r0[0] < 1e-3 || r0[3] - r0[2] < 1e-3) continue;
      let parts = [r0.concat([key])];
      if (inlay && inlay.x0 >= r0[0] - 1e-6 && inlay.x1 <= r0[1] + 1e-6 && inlay.y0 >= r0[2] - 1e-6 && inlay.y1 <= r0[3] + 1e-6) {
        const [a, b, c, d] = r0;
        parts = [[a, b, c, inlay.y0, key], [a, b, inlay.y1, d, key], [a, inlay.x0, inlay.y0, inlay.y1, key], [inlay.x1, b, inlay.y0, inlay.y1, key], [inlay.x0, inlay.x1, inlay.y0, inlay.y1, inlay.key]];
      }
      for (const p of parts) {
        // split across at the bands
        let cuts = [p[2], p[3]];
        if (bands) for (const bd of bands) { if (bd[0] > p[2] && bd[0] < p[3]) cuts.push(bd[0]); if (bd[1] > p[2] && bd[1] < p[3]) cuts.push(bd[1]); }
        cuts = Array.from(new Set(cuts)).sort((u, v) => u - v);
        for (let k = 0; k + 1 < cuts.length; k++) {
          const ya = cuts[k], yb = cuts[k + 1], ym = (ya + yb) / 2;
          let kk = p[4];
          if (bands && p[4] === key) for (const bd of bands) if (ym > bd[0] && ym < bd[1]) kk = bd[2];
          rect(E, F, p[0], p[1], ya, yb, kk);
        }
      }
    }
  }

  /** The reveal of hole h (jambs, sill, head) and, unless `open`, its dark back. */
  function reveal(E, F, h, jamb, open, depth) {
    const d = -(depth || REVEAL);
    const up = [0, 1, 0], down = [0, -1, 0], ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]];
    E.quad(F.P(h.x0, h.y0, 0), F.P(h.x0, h.y1, 0), F.P(h.x0, h.y1, d), F.P(h.x0, h.y0, d), ex, jamb);
    E.quad(F.P(h.x1, h.y0, 0), F.P(h.x1, h.y1, 0), F.P(h.x1, h.y1, d), F.P(h.x1, h.y0, d), nex, jamb);
    E.quad(F.P(h.x0, h.y1, 0), F.P(h.x1, h.y1, 0), F.P(h.x1, h.y1, d), F.P(h.x0, h.y1, d), down, jamb);
    if (!h.noSill) E.quad(F.P(h.x0, h.y0, 0), F.P(h.x1, h.y0, 0), F.P(h.x1, h.y0, d), F.P(h.x0, h.y0, d), up, jamb);
    if (!open) {
      // One `shadow` rectangle: the shader draws the room behind it, or shutters, a lattice, a curtain (render/openings.js).
      const m = E.mark;
      E.mark = h.noSill ? Rome.openings.DOOR : 0;
      E.quad(F.P(h.x0, h.y0, d), F.P(h.x1, h.y0, d), F.P(h.x1, h.y1, d), F.P(h.x0, h.y1, d), F.n, 'shadow');
      E.mark = m;
    }
  }

  /**
   * A shop room behind hole h: rx0..rx1 wide, `deep` deep, floor y0, ceiling y1, closed on every side but the hole. `gaps`: { left or
   * right: { d0, d1, top } }, the opening on another street through that side wall, d0 to d1 behind the front and `top` high. `dim`
   * darkens it. `band`: [key, height, key of the thin line over it], the painted foot of its walls (world/wallart.js).
   */
  function room(E, F, h, rx0, rx1, y0, y1, deep, floorKey, wallKey, dim, band, gaps) {
    const d0 = -REVEAL, d1 = -REVEAL - deep;
    const inward = [-F.o[0], 0, -F.o[1]], ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]];
    const P = (x, y, o, ao) => { const q = F.P(x, y, o); q[3] = ao * (dim || 1); return q; };
    // the inside of the front wall, round the hole
    const fr = (x0, x1, ya, yb) => { if (x1 - x0 > 1e-3 && yb - ya > 1e-3) E.quad(P(x0, ya, d0, 0.7), P(x1, ya, d0, 0.7), P(x1, yb, d0, 0.7), P(x0, yb, d0, 0.7), inward, wallKey); };
    fr(rx0, h.x0, y0, h.y1); fr(h.x1, rx1, y0, h.y1); fr(rx0, rx1, h.y1, y1);
    // the jambs between the front face and the room
    // back, sides, floor, ceiling
    const walls = (ya, yb, key) => {
      E.quad(P(rx0, ya, d1, ROOM_AO), P(rx1, ya, d1, ROOM_AO), P(rx1, yb, d1, ROOM_AO), P(rx0, yb, d1, ROOM_AO), F.n, key);
      for (const [x, n, gap] of [[rx0, ex, gaps && gaps.left], [rx1, nex, gaps && gaps.right]]) {
        const side = (o0, o1, y2, y3) => { // from o0 to o1 behind the front, darker towards the back
          if (o0 - o1 < 1e-3 || y3 - y2 < 1e-3) return;
          const ao = (y, o) => { const near = 0.6 + (0.1 * (y - y0)) / (y1 - y0); return near + ((ROOM_AO - near) * (d0 - o)) / deep; };
          E.quad(P(x, y2, o0, ao(y2, o0)), P(x, y3, o0, ao(y3, o0)), P(x, y3, o1, ao(y3, o1)), P(x, y2, o1, ao(y2, o1)), n, key);
        };
        if (!gap) { side(d0, d1, ya, yb); continue; }
        const top = Math.max(ya, Math.min(yb, y0 + gap.top));
        side(d0, -gap.d0, ya, top); side(-gap.d1, d1, ya, top); side(d0, d1, top, yb);
      }
    };
    if (band) { const top = y0 + band[1]; walls(y0, top, band[0]); walls(top, top + 0.05, band[2]); walls(top + 0.05, y1, wallKey); } else walls(y0, y1, wallKey);
    E.quad(P(rx0, y0, d0, 0.8), P(rx1, y0, d0, 0.8), P(rx1, y0, d1, 0.5), P(rx0, y0, d1, 0.5), [0, 1, 0], floorKey);
    E.quad(P(rx0, y1, d0, 0.6), P(rx1, y1, d0, 0.6), P(rx1, y1, d1, ROOM_AO), P(rx0, y1, d1, ROOM_AO), [0, -1, 0], 'timber');
  }

  /** Whether two convex quads [[x, z] x 4] overlap by more than 5 cm (separating axes). */
  function quadsMeet(p, q) {
    for (const r of [p, q]) for (let i = 0; i < 2; i++) {
      const dx = r[i + 1][0] - r[i][0], dz = r[i + 1][1] - r[i][1], l = Math.hypot(dx, dz) || 1;
      const a = p.map((c) => (c[0] * dx + c[1] * dz) / l), b = q.map((c) => (c[0] * dx + c[1] * dz) / l);
      if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) < 0.05) return false;
    }
    return true;
  }

  /** A box of face coordinates x0..x1, out o0..o1, y0..y1 (sides as listed: f front, b back, l, r, t top). */
  function box(E, F, x0, x1, o0, o1, y0, y1, key, sides) {
    const s = sides || 'fblrt';
    const ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]], on = F.n, off = [-F.o[0], 0, -F.o[1]];
    if (s.includes('f')) E.quad(F.P(x0, y0, o1), F.P(x1, y0, o1), F.P(x1, y1, o1), F.P(x0, y1, o1), on, key);
    if (s.includes('b')) E.quad(F.P(x0, y0, o0), F.P(x1, y0, o0), F.P(x1, y1, o0), F.P(x0, y1, o0), off, key);
    if (s.includes('l')) E.quad(F.P(x0, y0, o0), F.P(x0, y0, o1), F.P(x0, y1, o1), F.P(x0, y1, o0), nex, key);
    if (s.includes('r')) E.quad(F.P(x1, y0, o0), F.P(x1, y0, o1), F.P(x1, y1, o1), F.P(x1, y1, o0), ex, key);
    if (s.includes('t')) E.quad(F.P(x0, y1, o0), F.P(x1, y1, o0), F.P(x1, y1, o1), F.P(x0, y1, o1), [0, 1, 0], key);
  }

  // ------------------------------------------------------------------ one building
  function drawBuilding(E, b, terrain, D) {
    const H = (x, z) => terrain.heightAt(x, z);
    const lot = b.lot;
    const r = rng(h2(b.seed, 9, 3));
    E.owner = lot.id;
    E.solid = true;
    const floorY = b.floorY;
    const tier = b.tier;
    const life = LIFE[tier];
    const lifeK = lot.life || 1;
    const swap = { brick: b.brick };
    // item 1: the building's own tone (shabby darker, well kept lighter), item 2: the stain of its shutters and doors
    const tr = rng(h2(b.seed, 77, 5));
    E.bv = (tr() - 0.5) * 6 + (tier === 'shabby' ? -2 : tier === 'well kept' ? 1 : 0);
    E.bw = Math.round((tr() - 0.5) * 3);
    E.btint = E.tint = D.far ? 0 : packTint(E.bv, E.bw);
    E.stain = D.far ? null : STAINS[+pick(STAIN_WEIGHTS, tr())];
    const grime = tier === 'shabby' ? 0.2 : tier === 'ordinary' ? 0.13 : 0.06;
    let bottom = Infinity;
    for (const w of b.wings) for (const p of w.ring) bottom = Math.min(bottom, H(p[0], p[1]));
    bottom -= 1;
    const body = D.far ? b.groundKey : b.fin.body;
    const groundKey = D.far ? b.groundKey : b.groundKey;
    const roomFloor = tier === 'shabby' ? 'trampled' : tier === 'well kept' ? 'basalt_floor' : 'cocciopesto';
    let stairsLeft = 1; // one outside stair per court
    let doorsMade = 0;
    const signs = new Set(); // the texts already on this house
    const grounds = D.far ? null : groundPlan(b); // what the ground-floor bays are, and where the shop rooms lie
    const stairs = [], windows = [], floors = []; // what flats/fit.js looks for its flats by: noted down only while the flats are switched on

    for (let wi = 0; wi < b.wings.length; wi++) {
      const w = b.wings[wi];
      const storeys = w.storeys;
      // storey heights: the ground storey, then 3.2 (the last 2.6 in an attic), then the upstand
      const levels = [floorY];
      const gh = storeys === 1 && b.type === 'tabernae' ? SHOP_STOREY : b.ground;
      levels.push(floorY + gh);
      for (let s = 1; s < storeys; s++) levels.push(levels[levels.length - 1] + (b.attic && s === storeys - 1 ? ATTIC : STOREY));
      const eaves = levels[levels.length - 1] + b.upstand;
      w.eaves = eaves;
      floors.push(levels);
      const shopStorey = gh >= SHOP_STOREY - 0.01;

      for (let k = 0; k < 4; k++) {
        const fc = w.faces[k];
        if (fc.kind === 'inner') continue;
        const a = w.ring[k], c = w.ring[(k + 1) % 4];
        const F = faceOf(a, c, fc.o, floorY);
        if (F.L < 0.3) continue;
        if (!D.far) { F.top = eaves; F.grime = grime; }
        // the plinth, from below the ground to the floor
        if (floorY > bottom) rect(E, F, 0, F.L, bottom, floorY, groundKey);
        // the pier arcade of a central block (K34): the ground storey of the front stands `arc` behind the piers, and
        // the two walls that end the walk are opened so it runs on into the next block
        const arc = !D.far && b.arcade && wi === 0 && k === 0 ? b.arcade : 0;
        // the strip of this face beside the walk, in face coordinates, and the opening in it
        const strip = D.far ? null : walkStrip(b, wi, k, F);
        const stripHole = strip ? { x0: strip[2], x1: strip[3], y0: floorY, y1: floorY + ARCADE.clear, noSill: true } : null;
        if (D.far || fc.kind === 'party') {
          if (strip && fc.kind === 'party') panel(E, F, 0, F.L, floorY, eaves, body, [stripHole]);
          else if (!D.far && !D.flat && storeys >= 3 && fc.kind === 'party') overNeighbour(E, F, b, levels, eaves, body);
          else rect(E, F, 0, F.L, floorY, eaves, fc.kind === 'party' ? body : groundKey);
          continue;
        }
        const n = Math.max(1, Math.round(F.L / BAY));
        const bw = F.L / n;
        const street = fc.kind === 'street';
        const cls = fc.cls || 'court';
        const alley = street && cls === 'alley';
        const G = grounds[wi][k], fr = G.fr;
        // colour bands of the ground storey
        const gBands = [];
        if (b.dado) gBands.push([floorY - 0.01, floorY + (shopStorey ? gh : 1.5), b.dado]);
        else if (G.soot) gBands.push([floorY - 0.01, floorY + G.soot, 'plaster_soot']);
        if (b.frame && !gBands.length) { /* craticium: masonry ground storey only */ }
        // ---------------------------------------------------- ground storey
        const GF = arc ? G.F : F, { kinds, joints, bays } = G; // on the wall behind the arcade, where there is one
        if (strip) { panel(E, F, strip[0], strip[1], floorY, levels[1], groundKey, [stripHole], gBands); reveal(E, F, stripHole, groundKey, true, 0.5); }
        if (arc) arcade(E, F, b, n, bw, floorY, levels[1], arc, H, roomFloor, swap);
        // the court end of a passage through this wing
        const pipe = D.fittings && wi === 0 && k === 0 && street && !arc ? pipeAt(b, w, F) : null;
        const pb = w.passageBack && k === w.courtEdge ? (w.passageBack[0] - F.S[0]) * F.e[0] + (w.passageBack[1] - F.S[1]) * F.e[1] : null;
        ((F, n) => {
        for (let i = 0; i < n; i++) {
          const x0 = joints[i], x1 = joints[i + 1], xm = (x0 + x1) / 2, bw = x1 - x0;
          const kind = kinds[i];
          const y0 = floorY, y1 = levels[1];
          // small things of the lane against the wall, where there is no opening (world/lanes.js)
          const aside = (u0, u1, n = 0) => { if (D.life && D.fittings && street && (alley || cls === 'side') && !altarAt(F, u0, u1)) Rome.lanes.beside(E, F, u0, u1, b, b.res, cls, terrain, rng(h2(b.seed, wi * 64 + k * 8 + i, 912 + n))); };
          // a stone bench against the wall, most of all beside a door
          const bench = (u0, u1) => {
            if (!D.life || !D.fittings || !street || alley || F.arc || altarAt(F, u0, u1) || (pipe !== null && pipe > u0 - 0.1 && pipe < u1 + 0.1)) return false;
            const by = kinds[i - 1] === 'entrance' || kinds[i + 1] === 'entrance' || kinds[i - 1] === 'passage' || kinds[i + 1] === 'passage';
            const door = by && /^domus/.test(b.type) ? (tier === 'well kept' || b.type === 'domus_grand' ? 'rich' : 'house') : by || kinds[i - 1] === 'door' || kinds[i + 1] === 'door' ? 'house' : '';
            return Rome.benches.against(E, F, u0, u1, { door, terrain, r: rng(h2(b.seed, wi * 64 + k * 8 + i, 793)) });
          };
          // HAVE, in the footway before the door of a rich house
          const greet = (x) => { if (D.life && D.fittings && street && !F.arc && /^domus/.test(b.type) && rng(h2(b.seed, wi * 64 + k * 8 + i, 787))() < Rome.footways.WELCOME[tier]) Rome.footways.welcome(E, F, x, floorY, terrain); };
          if (pb !== null && pb >= x0 && pb < x1) {
            const hw = Math.min(DOOR.passage[0], bw - 0.4) / 2, xc = Math.max(x0 + 0.2 + hw, Math.min(x1 - 0.2 - hw, pb));
            panel(E, F, x0, x1, y0, y1, groundKey, [{ x0: xc - hw, x1: xc + hw, y0: floorY, y1: floorY + DOOR.passage[1] }], gBands);
            continue;
          }
          const tr = SL.TRADES[kind], base = tr ? tr.base : kind;
          if (SL.isShop(kind)) {
            const { room: own, joins } = bays[i], hw = bays[i].h1 - bays[i].h0, om = (bays[i].h0 + bays[i].h1) / 2;
            // a bay at the low end of a falling front steps down
            const gp = [F.S[0] + F.e[0] * xm + F.o[0] * 0.8, F.S[1] + F.e[1] * xm + F.o[1] * 0.8];
            const drop = F.arc || (b.streetFloor !== null && fc.front) ? 0 : floorY - H(gp[0], gp[1]);
            // (the two openings of one room are on one floor)
            const sunk = drop > 0.6 && kind !== 'shut' && !joins && !(own && own.gaps) ? 0.4 : 0;
            const fy = floorY - sunk;
            const h = { x0: bays[i].h0, x1: bays[i].h1, y0: fy, y1: fy + SHOP.h, noSill: true };
            const deep = own ? own.deep : bays[i].deep, roomOk = !!own && D.rooms, sx0 = own ? own.x0 - 0.2 : x0, sx1 = own ? own.x1 + 0.2 : x1; // the bay, as far as its room goes
            panel(E, F, x0, x1, y0 - sunk, Math.min(y1, fy + SHOP.clear), groundKey, [h], gBands);
            if (sunk) rect(E, F, x0, x1, y0 - sunk, y0, groundKey);
            // lamps or shutters after dark (K31): rolls of its own, so nothing else of the building changes
            // a second opening of a room keeps the hours of the first
            const dr = rng(h2(b.seed, joins ? joins.id : wi * 64 + k * 8 + i, 419)), dark = kind === 'shut' ? null : tr && tr.open ? { room: SL.MARK.lit, shutter: 0 } : SL.afterDark(kind, dr(), dr());
            const mark = roomOk || (joins && D.rooms) ? dark.room : 0;
            // what is painted in the room (K52), by a roll of its own
            const art = roomOk && D.fittings && street && !(tr && tr.furnish) ? Rome.wallart.room(kind, tier, rng(h2(b.seed, wi * 64 + k * 8 + i, 781))) : null;
            E.mark = mark;
            if (joins && D.rooms) throughWall(E, F, h, joins, groundKey, (tr && tr.floor) || roomFloor); else reveal(E, F, h, groundKey, roomOk);
            if (art && own.gaps) art.pics = art.pics.filter((q) => !own.gaps[q.on]);
            if (roomOk) room(E, F, h, own.x0, own.x1, fy, fy + SHOP.clear, deep, (tr && tr.floor) || roomFloor, (art && art.wall) || (tr && tr.walls) || (base === 'bar' || (tr && tr.soot) ? 'plaster_soot' : 'plaster_cream'), tr && tr.dim, art && art.band, own.gaps);
            if (art) Rome.wallart.hang(E, F, art, { rx0: own.x0, rx1: own.x1, fy, deep, R: REVEAL });
            E.mark = 0;
            if (dark && dark.shutter) SL.shutters(E, SL.faceCtx(F), h.x0, h.x1, fy + (D.fittings ? 0.1 : 0), h.y1, dark.shutter, !D.fittings, dr);
            // the pergula window above the shop
            const top = Math.min(y1, fy + SHOP.clear);
            if (y1 - top > 0.9 && shopStorey) {
              const pw = SHOP.pergula;
              const ph = { x0: xm - pw[0] / 2, x1: xm + pw[0] / 2, y0: fy + pw[2], y1: fy + pw[2] + pw[1] };
              if (ph.y1 < y1 - 0.1 && ph.y0 > top + 0.05 && !D.flat) { panel(E, F, x0, x1, top, y1, groundKey, [ph], gBands); reveal(E, F, ph, groundKey, false); }
              else panel(E, F, x0, x1, top, y1, groundKey, null, gBands, D.flat ? { x0: ph.x0, x1: ph.x1, y0: Math.max(top + 0.05, ph.y0), y1: Math.min(y1 - 0.05, ph.y1), key: 'shadow' } : null);
            } else if (y1 > top) panel(E, F, x0, x1, top, y1, groundKey, null, gBands);
            if (D.fittings) {
              const ox = h.x0, sc = hw / 3;
              E.solid = true;
              E.model(K09, 'shop_threshold_0300', F.P(ox, fy, 0.01), F.e, F.o, [sc, 1, 1], true, swap);
              if (b.fin.name === 'brick_bare') E.model(K09, 'shop_arch_0300', F.P(ox, fy, 0), F.e, F.o, [sc, 1, 1], false, swap);
              else E.model(K09, 'shop_lintel_0300', F.P(ox, fy, 0), F.e, F.o, [sc, 1, 1], false, swap);
              if (kind === 'shut') E.model(K09, fr() < 0.6 ? 'shop_shutter_0300' : 'shop_shutter_half_0200', F.P(ox, fy, -0.05), F.e, F.o, [hw / (fr() < 2 ? 3 : 2), 1, 1], false, swap);
              E.mark = mark;
              if (dark && !dark.shutter && roomOk) SL.lamps(E, SL.faceCtx(F), h.x0, h.x1, -0.6, fy + 2.1, fy + SHOP.clear);
              if (base === 'bar' && !joins) E.model(K20, 'counter', F.P(Math.min(ox + 0.1, sx1 - 0.25 - SL.COUNTER), fy, -0.4), F.e, F.o, [1, 1, 1], true);
              if (kind === 'craft' && roomOk) {
                const items = ['bench_0200', 'barrels', 'amphora_group', 'crate_stack', 'dolium'];
                E.model(K19, items[Math.floor(fr() * items.length)], F.P(om, fy, -REVEAL - deep + 0.6), F.e, F.o, [1, 1, 1], false);
              } else if (kind === 'shop' && roomOk && fr() < 0.7) {
                E.model(K19, fr() < 0.5 ? 'crate_stack' : 'amphora_group', F.P(om, fy, -REVEAL - deep + 0.5), F.e, F.o, [1, 1, 1], false);
              }
              E.mark = 0;
              // up to the room behind the pergula window (K09, Shops): against the side wall that has no picture, never the oven's, and
              // not near a corner with another street, where a shop of that front may open into this one
              if (roomOk && shopStorey && !(tr && tr.furnish) && dark && !own.gaps && deep >= SL.LADDER.run + 1.2) {
                const lr = rng(h2(b.seed, wi * 64 + k * 8 + i, 785)), hung = (side) => art && art.pics.some((q) => q.on === side);
                const [start, end] = besides(w, k, F), reach = SHOP.room + REVEAL + SL.LADDER.w;
                const free = ['left', 'right'].filter((side) => {
                  const u = side === 'left' ? sx0 : sx1;
                  return !hung(side) && !(side === 'right' && kind === 'bakery') && !(start === 'street' && u < reach) && !(end === 'street' && F.L - u < reach);
                });
                if (free.length && lr() < LOFT) {
                  const left = free[Math.floor(lr() * free.length)] === 'left', u = left ? own.x0 : own.x1 - SL.LADDER.w;
                  E.mark = mark;
                  SL.ladder(E, SL.faceCtx(F), u, u + SL.LADDER.w, left ? -1 : 1, -REVEAL - 1.1, fy, fy + SHOP.clear);
                  E.mark = 0;
                }
              }
              let ownAwn = false;
              if ((tr || kind === 'shop') && !joins) ownAwn = SL.fit(E, F, kind, { h, xm: om, hw, x0: sx0, x1: sx1, fy, deep, roomOk, mark, R: REVEAL, street, cls, drop, sunk, yG: F.arc ? fy + 0.02 : H(gp[0], gp[1]) + 0.05, D, r: rng(h2(b.seed, wi * 64 + k * 8 + i, 311)), lifeK, b, top: eaves });
              const yG = F.arc ? fy + 0.02 : H(gp[0], gp[1]) + 0.05, at = F.P(om, fy, 0);
              if (tr && tr.furnish) { E.mark = mark; tr.furnish(E, SL.faceCtx(F), { h, x0: own ? own.x0 : x0 + 0.2, x1: own ? own.x1 : x1 - 0.2, fy, deep, roomOk, R: REVEAL, yG, top: y1, seed: b.seed }); E.mark = 0; E.solid = true; }
              else if (roomOk && street && !sunk && drop < 0.45) E.spot({ t: 'shop', kind, x: at[0], y: fy, z: at[2], dx: F.o[0], dz: F.o[1], hw, deep: REVEAL + deep, g: yG, late: !dark.shutter, bar: base === 'bar' && !joins ? Math.min(ox + 0.1, sx1 - 0.25 - SL.COUNTER) - h.x0 : undefined });
              const hood = !ownAwn && !F.arc && (kind === 'shop' || base === 'bar') && street && fr() < 0.2 * Math.min(3, lot.shops || 1);
              if (hood) E.model(K20, 'awning_0300', F.P(ox, H(gp[0], gp[1]), 0.05), F.e, F.o, [sc, alley ? 0.5 : 1, 1], false); // in an alley its poles keep to the wall
              const relief = D.life && street && fr() < life.sign * lifeK;
              const front = F.P((h.x0 + h.x1) / 2, 0, 0), forum = Rome.footways.kept(terrain, front[0], front[2]); // there the walls stay plain
              if (relief) {
                E.model(K09, 'sign_relief', F.P(h.x1 + 0.15, fy + 2.0, 0), F.e, F.o, [1, 1, 1], false);
                if (!forum) Rome.wallart.plaque(E, F, kind, h.x1 + 0.4, fy + 2.2, 0.07, rng(h2(b.seed, wi * 64 + k * 8 + i, 794)));
              }
              // gods over the opening, on plaster, where nothing hangs before them and the wall goes up past them
              const gods = D.life && street && !forum && !ownAwn && !hood && !F.arc && kind !== 'shut' && !b.fin.name.startsWith('brick') && y1 > fy + 3.75 &&
                Rome.wallart.gods(E, F, (h.x0 + h.x1) / 2, fy + 3.4, Math.min(hw + 0.4, bw - 0.3), tier, alley, rng(h2(b.seed, wi * 64 + k * 8 + i, 792)));
              // the painted sign beside the door, on the side the relief leaves free (K52)
              if (street && kind !== 'shut' && !(tr && tr.furnish)) Rome.wallart.sign(E, F, kind, { h, x0: x0 + (pipe !== null && pipe >= x0 && pipe < x0 + 0.2 ? 0.07 : 0), x1: x1 - (pipe !== null && pipe <= x1 && pipe > x1 - 0.2 ? 0.07 : 0), y: Math.max(fy, yG - 0.05), tier, alley, not: relief ? 1 : 0, r: rng(h2(b.seed, wi * 64 + k * 8 + i, 782)) });
              // the written sign, on the wall over the opening and to one side of the window there; behind an arcade a little
              // lower, so that it shows under the arch from the street
              if (street) {
                const low = F.arc ? 0.15 : 0;
                const sr = rng(h2(b.seed, wi * 64 + k * 8 + i, 778)), s = sr() < 0.5 ? -1 : 1, half = shopStorey ? SHOP.pergula[0] / 2 + 0.12 : -bw / 2 + 0.3;
                if (!gods && sr() < (base === 'bar' ? WRITTEN.bar : WRITTEN.shop)) SL.sign(E, F, kind, xm + (s * (bw / 2 - 0.15 + half)) / 2, fy + 3.55 - low, Math.min(y1 - 0.15, fy + 4.5 - low), bw / 2 - 0.15 - half, signs);
              }
              if (drop > 0.3 && !sunk) steps(E, F, h.x0 - 0.1, h.x1 + 0.1, floorY, drop);
            } else if (drop > 0.3 && !sunk) steps(E, F, h.x0 - 0.1, h.x1 + 0.1, floorY, drop);
          } else if (kind === 'stair' && D.fittings && bays[i].flight) {
            const h = { x0: xm - FLIGHT.w / 2, x1: xm + FLIGHT.w / 2, y0: floorY, y1: floorY + FLIGHT.head, noSill: true };
            panel(E, F, x0, x1, y0, y1, groundKey, [h], gBands);
            const from = E.t.length / 10, end = streetStair(E, F, h), leaf = E.t.length / 10;
            stairDoor(E, F, h, STAIR_WOOD[(h2(b.seed, 61, 3) >>> 0) % STAIR_WOOD.length]);
            if (Rome.flats) stairs.push({ wi, k, i, F, h, from, end, leaf, to: E.t.length / 10 });
            if (b.fin.name === 'brick_bare') E.model(K09, 'win_arch', F.P(h.x0 - 0.1, h.y1, 0), F.e, F.o, [(FLIGHT.w + 0.2) / 1.1, 1, 1.5], false, swap);
            else E.model(K09, 'shop_lintel_0300', F.P(h.x0, h.y1 - 2.9, 0), F.e, F.o, [FLIGHT.w / 3, 1, 1], false, swap);
            const drop = b.streetFloor !== null ? 0 : floorY - H(F.S[0] + F.e[0] * xm + F.o[0] * 0.8, F.S[1] + F.e[1] * xm + F.o[1] * 0.8);
            if (drop > 0.3) steps(E, F, h.x0 - 0.1, h.x1 + 0.1, floorY, drop);
            doorsMade++;
          } else if (kind === 'stair' || kind === 'door' || kind === 'entrance') {
            const dd = kind === 'stair' ? DOOR.stair : kind === 'entrance' ? DOOR.entrance : DOOR.house;
            const h = { x0: xm - dd[0] / 2, x1: xm + dd[0] / 2, y0: floorY, y1: floorY + dd[1], noSill: true };
            panel(E, F, x0, x1, y0, y1, groundKey, [h], gBands);
            reveal(E, F, h, groundKey, false, 0.2);
            if (D.fittings && (D.courtFit || street)) {
              const part = kind === 'stair' ? 'door_stair' : kind === 'entrance' ? 'door_entrance' : 'door_house';
              E.model(K09, part, F.P(h.x0, floorY, 0), F.e, F.o, [1, 1, 1], true, swap);
            }
            const gp = [F.S[0] + F.e[0] * xm + F.o[0] * 0.8, F.S[1] + F.e[1] * xm + F.o[1] * 0.8];
            const drop = b.streetFloor !== null && fc.front ? 0 : floorY - H(gp[0], gp[1]);
            if (drop > 0.45) steps(E, F, h.x0 - 0.15, h.x1 + 0.15, floorY - 0.3, drop - 0.3);
            if (D.life && D.fittings && street) Rome.devotion.door(E, F, h, kind, tier, floorY - Math.max(0, drop) + 0.02, rng(h2(b.seed, wi * 64 + k * 8 + i, 783)));
            if (kind === 'entrance') greet(xm);
            aside(x0, h.x0 - 0.3, 1); aside(h.x1 + 0.3, x1, 2);
            doorsMade++;
          } else if (kind === 'passage') {
            const dd = DOOR.passage;
            const h = { x0: xm - dd[0] / 2, x1: xm + dd[0] / 2, y0: floorY, y1: floorY + dd[1], noSill: true };
            panel(E, F, x0, x1, y0, y1, groundKey, [h], gBands);
            passage(E, F, h, w, k, groundKey, roomFloor);
            if (SHUTS[b.type]) E.door(F, xm, floorY, -0.35, dd[0], dd[1], SHUTS[b.type]);
            greet(xm);
            if (D.life && D.fittings && street && /^domus/.test(b.type)) Rome.devotion.door(E, F, h, kind, tier, floorY + 0.02, rng(h2(b.seed, wi * 64 + k * 8 + i, 783)));
            doorsMade++;
          } else {
            // blank, with a high slit one in two
            if (kind === 'slit' && !D.flat) {
              const s = WIN.slit, h = { x0: xm - s[0] / 2, x1: xm + s[0] / 2, y0: floorY + s[2], y1: floorY + s[2] + s[1] };
              if (h.y1 < y1 - 0.1) {
                panel(E, F, x0, x1, y0, y1, groundKey, [h], gBands);
                reveal(E, F, h, groundKey, false);
                if (!bench(x0, x1)) aside(x0, x1);
                continue;
              }
            }
            let inlay = null;
            if (b.patches && fr() < (0.7 - b.quality) / 3) {
              const pw = 0.6 + fr() * 1.4, ph = 0.4 + fr() * 0.9, px = x0 + 0.2 + fr() * Math.max(0, bw - pw - 0.4), py = floorY + 1.3 + fr() * Math.max(0, (y1 - floorY) - ph - 1.5);
              if (px + pw < x1 - 0.1 && py + ph < y1 - 0.1) inlay = { x0: px, x1: px + pw, y0: py, y1: py + ph, key: b.patches[Math.floor(fr() * b.patches.length)] };
            } else if (tier === 'ordinary' && fr() < 0.1) {
              const pw = 0.8 + fr(), ph = 0.6 + fr() * 0.6, px = x0 + 0.3, py = floorY + 1.4;
              if (px + pw < x1 - 0.1 && py + ph < y1 - 0.1 && /^(plaster|stucco)/.test(groundKey)) inlay = { x0: px, x1: px + pw, y0: py, y1: py + ph, key: 'plaster_patch' }; // plaster is mended with plaster; on bare brick it would be a white spot
            }
            panel(E, F, x0, x1, y0, y1, groundKey, null, gBands, inlay);
            const altar = street && altarAt(F, x0, x1); // a shrine of the Lares stands against this bay (world/edgefill.js)
            let likeness = false, snakes = false; // the emperor's portrait hangs here (K57), or two snakes are painted (K52)
            if (altar) { /* nothing else on the wall */ }
            else if (D.fittings && street && bw > 2.4 && !inlay && rng(h2(b.seed, wi * 64 + k * 8 + i, 777))() < WRITTEN.wall * Math.min(2, lifeK)) SL.notice(E, F, xm, floorY + 1.3, Math.min(y1 - 0.3, floorY + 2.4), Math.min(2.4, bw - 0.6), alley);
            else if (D.life && D.fittings && street && cls === 'main' && bw > 1.6 && !inlay && y1 > floorY + 2.6) {
              const lr = rng(h2(b.seed, wi * 64 + k * 8 + i, 784));
              likeness = lr() < Rome.devotion.settings.likeness;
              if (likeness) Rome.devotion.likeness(E, F, xm, floorY, lr);
            }
            else if (D.life && D.fittings && street && (alley || cls === 'side') && bw > 1.9 && !inlay && y1 > floorY + 2.2 && rng(h2(b.seed, wi * 64 + k * 8 + i, 786))() < Rome.wallart.SNAKES) {
              snakes = true;
              Rome.wallart.snakes(E, F, xm, floorY + 1.15, bw - 0.4);
            }
            const seat = !snakes && bench(x0, x1);
            if (!snakes && !seat) aside(x0, x1);
            if (street && !D.flat && !inlay && !likeness && !snakes && !altar && !seat) E.nook(F, xm, floorY + 0.5, bw - 0.3, y1 - floorY - 0.8, { t: 'wall', tier, key: groundKey });
            if (D.life && D.fittings && street && tier === 'shabby' && i === 0 && fr() < 1 / 6) { E.solid = false; E.model(K09B, 'shore', F.P(xm, H(F.S[0] + F.e[0] * xm, F.S[1] + F.e[1] * xm), 0), F.e, F.o, [1, 1, 1], false); E.solid = true; }
          }
        }
        })(GF, kinds.length);
        // ---------------------------------------------------- upper storeys
        const winByCol = [], winByFloor = [];
        for (let s = 1; s < levels.length - 1; s++) {
          const y0 = levels[s], y1 = levels[s + 1];
          const top = s === levels.length - 2;
          const key = b.frame ? 'daub' : body;
          const bands = [];
          if (tier === 'well kept' && b.fin.name.startsWith('brick') === false) bands.push([y0 - 0.01, y0 + 0.15, b.brick]); // string course
          if (top && b.eavesBand && b.upstand < 0.01) bands.push([y1 - 0.3, y1 + 0.01, b.eavesBand]);
          for (let i = 0; i < n; i++) {
            const x0 = i * bw, x1 = (i + 1) * bw, xm = (x0 + x1) / 2;
            let kind = upperKind(b, fc, s, i, top, alley, fr, winByCol, winByFloor);
            if (alley && fr() < 0.5) kind = 'blank';
            const flat = D.flat || (b.well && !street) || (D.alleyFlat && !street) || (D.alleyFlat && alley) || (D.halfFlat && (i + s) % 2 === 1);
            const holes = windowHoles(kind, xm, bw, y0, b, fc);
            if (!holes.length) {
              let inlay = null;
              if (kind === 'bricked') inlay = { x0: xm - 0.45, x1: xm + 0.45, y0: y0 + 1.1, y1: y0 + 2.4, key: b.brick === 'brick_old' || b.brick === 'brick_pale' ? 'brick' : 'brick_old' };
              else if (b.patches && fr() < (0.7 - b.quality) / 3) {
                const pw = 0.6 + fr(), ph = 0.5 + fr() * 0.8, px = x0 + 0.2 + fr() * Math.max(0, bw - pw - 0.4);
                if (px + pw < x1 - 0.1) inlay = { x0: px, x1: px + pw, y0: y0 + 0.3, y1: Math.min(y1 - 0.2, y0 + 0.3 + ph), key: b.patches[Math.floor(fr() * b.patches.length)] };
              }
              panel(E, F, x0, x1, y0, y1, key, null, bands, inlay);
              continue;
            }
            if (holes[0].y1 > y1 - 0.1) { panel(E, F, x0, x1, y0, y1, key, null, bands); continue; }
            if (flat) {
              if (holes.length > 1) { const cs = [x0]; for (let q = 1; q < holes.length; q++) cs.push((holes[q - 1].x1 + holes[q].x0) / 2); cs.push(x1); holes.forEach((o, q) => panel(E, F, cs[q], cs[q + 1], y0, y1, key, null, bands, { x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1, key: 'shadow' })); continue; }
              const hh = holes[0];
              panel(E, F, x0, x1, y0, y1, key, null, bands, { x0: holes[0].x0, x1: holes[holes.length - 1].x1, y0: hh.y0, y1: hh.y1, key: 'shadow' });
              continue;
            }
            panel(E, F, x0, x1, y0, y1, key, holes, bands);
            for (const h of holes) {
              reveal(E, F, h, key, false);
              if (Rome.flats && street) windows.push({ wi, k, s, F, h, kind, at: E.t.length / 10 - 2 });
            }
            if (D.fittings && (street || D.courtFit)) {
              const hw = holes[0].x1 - holes[0].x0, hh = holes[0].y1 - holes[0].y0;
              for (const h of holes) {
                if (tier !== 'shabby' || fr() < 0.5) E.model(K09, 'win_sill', F.P(h.x0 - 0.1, h.y0 - 0.15, 0), F.e, F.o, [(hw + 0.2) / 1.1, 1, 1], true, swap);
                if (b.fin.name === 'brick_bare') E.model(K09, 'win_arch', F.P(h.x0 - 0.1, h.y1, 0), F.e, F.o, [(hw + 0.2) / 1.1, 1, 1], false, swap);
                if (kind === 'std_shut') E.model(K09, 'win_shutters_shut', F.P(h.x0, h.y0, -0.04), F.e, F.o, [hw / 0.9, 1, hh / 1.3], false, swap);
                else if (kind === 'std' && tier === 'shabby' && fr() < 0.4) E.model(K09, 'win_shutter_hanging', F.P(h.x0, h.y0, 0), F.e, F.o, [1, 1, hh / 1.3], false, swap);
                else if (kind === 'std' && fr() < 0.6) E.model(K09, 'win_shutters_open', F.P(h.x0, h.y0, 0), F.e, F.o, [1, 1, hh / 1.3], false, swap);
              }
              const bare = E.count;
              if (D.life && street) {
                const h = holes[0];
                if (fr() < life.laundry * lifeK) Rome.washing.pole(E, F, (h.x0 + h.x1) / 2, h.y0, rng(h2(b.seed, wi * 64 + k * 8 + s, 700 + i)), { tier, open: kind !== 'std_shut' });
                else if (fr() < life.planter * lifeK) E.model(K09B, 'planter', F.P((h.x0 + h.x1) / 2, h.y0, 0.05), F.e, F.o, [1, 1, 1], false);
                else if (i < n - 1) { const sr = rng(h2(b.seed, wi * 64 + k * 8 + s, 900 + i)); if (sr() < life.laundry * lifeK * 0.8) SL.windowLine(E, F, xm, xm + bw, h.y1 - 0.05, sr, tier); }
              }
              if (street) {
                for (const h of holes) E.nook(F, (h.x0 + h.x1) / 2, h.y0, hw, hh, { t: 'window', tier, up: s, busy: (E.count > bare && h === holes[0]), shut: kind === 'std_shut' });
                if (!b.frame) E.nook(F, x0 + (holes[0].x0 - x0) / 2, y0 + 0.3, holes[0].x0 - x0 - 0.1, y1 - y0 - 0.6, { t: 'wall', tier, key });
              }
            }
          }
          // timber frame of craticium: a post at every bay joint and a rail at the floor line
          if (b.frame && !D.flat) {
            for (let i = 0; i <= n; i++) box(E, F, Math.max(0, i * bw - 0.1), Math.min(F.L, i * bw + 0.1), 0, 0.15, y0, y1, 'timber', 'flrt'.replace(i === 0 ? 'l' : '#', '').replace(i === n ? 'r' : '#', ''));
            box(E, F, 0, F.L, 0, 0.15, y0 - 0.1, y0 + 0.12, 'timber', 'ft');
          }
        }
        // the upstand and the strip of a wall above the last storey
        const lastTop = levels[levels.length - 1];
        if (eaves > lastTop + 1e-3) rect(E, F, 0, F.L, lastTop, eaves, b.frame ? 'daub' : body);
        if (pipe !== null) rainPipe(E, F, pipe, bottom, eaves);
        // timber balcony at the first floor of a tenement or shophouse front
        if (D.fittings && street && !alley && fc.front && !arc && storeys >= 2 && (b.type === 'insula' || b.type === 'shophouse' || b.type === 'court_insula')) balcony(E, F, b, n, bw, levels[1], fr, swap);
      }
      // the roof
      roof(E, b, w, eaves, D);
    }
    if (b.type === 'domus_grand' && b.court && !D.far) drawGrandCourt(E, b, D);
    // the court: a cistern and an outside stair
    if (b.court && D.fittings && D.courtFit) {
      const c = Rome.geom.centroid(b.court);
      E.solid = true;
      if (b.type === 'court_insula') E.model(K09B, 'cistern_head', [c[0], H(c[0], c[1]) + LIFT, c[1]], [1, 0], [0, -1], [1, 1, 1], true);
      if (b.type === 'court_insula' && stairsLeft) {
        const w = b.wings[2], fc = w.faces[2];
        const F = faceOf(w.ring[2], w.ring[3], fc.o, b.floorY);
        if (F.L > 4.5) { E.model(K09, 'stair_outside', F.P(0.6, b.floorY, 0.02), F.e, F.o, [1, 1, 1], true, swap); stairsLeft--; }
      }
    }
    // the yard: walls round it, a gate where it meets a street or lane; props of a workshop
    if (b.yard && D.rooms) yard(E, b, terrain, D, b.yard);
    // a tenement's court and a modest domus's court are filled like yards (a great house has its own peristyle)
    if (b.court && D.yard && D.fittings && (b.type === 'court_insula' || b.type === 'domus')) yardLife(E, b, terrain, D, b.court);
    E.solid = true;
    if (Rome.flats && !D.far) Rome.flats.house(E, b, grounds, stairs, windows, floors);
  }

  /** A side wall of a tall building: blank against the neighbour, with plain windows from the first floor that clears its roof. */
  function overNeighbour(E, F, b, levels, eaves, body) {
    const m = F.P(F.L / 2, 0, 1), hit = b.res && b.res.at(m[0], m[2]);
    const nb = hit && hit.kind === 'lot' && b.res.lotB ? b.res.lotB.get(hit.item.id) : null;
    const top = nb && !nb.vacant && nb.ground ? nb.floorY + nb.ground + (nb.storeys - 1) * STOREY + 1.6 : levels[1];
    const last = levels.length - 1;
    let s = 1;
    while (s < last && levels[s] < top) s++;
    rect(E, F, 0, F.L, levels[0], levels[s], body);
    const n = Math.max(1, Math.round(F.L / BAY)), bw = F.L / n, r = rng(h2(b.seed, Math.round(F.S[0]), Math.round(F.S[1])));
    for (; s < last; s++) for (let i = 0; i < n; i++) {
      const xm = (i + 0.5) * bw, y = levels[s] + 1.3, open = r() < OVER_WINDOWS && y + 0.9 < levels[s + 1] - 0.1;
      panel(E, F, i * bw, (i + 1) * bw, levels[s], levels[s + 1], body, null, null, open ? { x0: xm - 0.35, x1: xm + 0.35, y0: y, y1: y + 0.9, key: 'shadow' } : null);
    }
    rect(E, F, 0, F.L, levels[last], eaves, body);
  }

  /** Depth of wing w behind its face k (to the opposite edge). */
  function wingDepth(w, k) {
    const a = w.ring[k], c = w.ring[(k + 1) % 4], p = w.ring[(k + 2) % 4], q = w.ring[(k + 3) % 4];
    return Math.min(segDist(p[0], p[1], a, c), segDist(q[0], q[1], a, c));
  }

  /** Kinds of the ground-floor bays of one face (K09, Ground-floor bays). */
  function groundBays(b, w, fc, n, bw, r, shopStorey, wi) {
    const kinds = new Array(n).fill('blank');
    if (STORE_TYPES.includes(b.type)) return storeBays(b, fc, n, r);
    const T = b.type === 'domus_grand' ? 'domus' : b.type; // a great house takes the bays of a domus
    if (fc.kind === 'street') {
      const share = T === 'tabernae' ? 1 : T === 'house' ? 0 : Math.min(SHOP_MOST, (SHOP_SHARE[fc.cls] || 0.12) * (b.lot.shops || 1));
      const fixed = new Array(n).fill(false);
      // the one entrance of a court type, on its front
      if ((T === 'court_insula' || T === 'domus') && fc.front) {
        const m = Math.floor(n / 2);
        kinds[m] = b.court ? 'passage' : 'entrance';
        fixed[m] = true;
      }
      // stair doors straight off the street, one per four upper bays
      if (w.storeys > 1 && fc.front && T !== 'domus') {
        const stairs = Math.max(1, Math.round(n / 4));
        for (let s = 0; s < stairs && s < n; s++) {
          let k = Math.min(n - 1, Math.floor(((s + 0.5) * n) / stairs));
          if (fixed[k]) k = (k + 1) % n;
          if (n > 1 && k === n - 1 && b.lot.corner) k = Math.max(0, k - 1);
          kinds[k] = 'stair'; fixed[k] = true;
        }
      }
      if (T === 'house' && fc.front) { kinds[Math.min(n - 1, Math.floor(r() * n))] = 'door'; }
      let shops = 0;
      for (let i = 0; i < n; i++) {
        if (fixed[i] || kinds[i] !== 'blank') continue;
        if (!shopStorey && T !== 'workshop') { kinds[i] = r() < 0.5 ? 'slit' : 'blank'; continue; }
        if (T === 'domus' && shops >= 2) { kinds[i] = r() < 0.5 ? 'slit' : 'blank'; continue; }
        if (T === 'workshop') { kinds[i] = r() < 0.7 ? pick(SL.workshopWeights(b), r()) : 'shut'; continue; }
        if (r() < share) {
          const w2 = SL.shopWeights(SHOP_KINDS, b);
          w2.bar *= b.lot.counters || 1; w2.shut *= b.lot.shut || 1;
          kinds[i] = pick(w2, r());
          if (i > 0 && SL.TRADES[kinds[i]] && kinds[i - 1] === kinds[i]) kinds[i] = 'shop'; // never two of a trade side by side
          shops++;
        } else kinds[i] = r() < 0.5 ? 'slit' : 'blank';
      }
      // a corner on two streets: a bar open to both
      if (b.lot.corner && fc.front && n > 1 && shopStorey && T !== 'house' && T !== 'domus') {
        const end = kinds[0] === 'stair' ? n - 1 : 0;
        if (!fixed[end]) {
          kinds[end] = r() < 0.5 ? 'tavern' : 'bar';
          // or, on one corner in three, one of the trades of the quarter (plan/quarters.js)
          const own = rng(h2(b.seed, wi, 631));
          if (own() < 1 / 3) { const k = pick(SL.shopWeights({ shop: 10 }, b), own()); if (kinds[end ? end - 1 : 1] !== k) kinds[end] = k; }
        }
      }
      if (fc.front && !kinds.some((k) => k === 'stair' || k === 'door' || k === 'entrance' || k === 'passage' || (SL.isShop(k) && k !== 'shut'))) kinds[Math.floor(n / 2)] = 'door';
      if (fc.front && shopStorey && Rome.publicRooms) Rome.publicRooms.take(b, kinds);
    } else if (b.well && fc.kind === 'court') {
      for (let i = 0; i < n; i++) kinds[i] = i === 0 && wi === 1 ? 'door' : 'slit';
    } else {
      for (let i = 0; i < n; i++) kinds[i] = b.type === 'domus_grand' ? (r() < 0.2 ? 'door' : 'blank') : pick(COURT_BAYS, r());
      if (!shopStorey) for (let i = 0; i < n; i++) if (kinds[i] === 'craft') kinds[i] = 'door';
    }
    return kinds;
  }

  /**
   * Ground bays of a warehouse (S15): blank walls with high slits, a loading door or two; a court store enters by
   * one passage on its front, a long hall has open loading bays now and then, a quay shed is open in most bays.
   */
  function storeBays(b, fc, n, r) {
    const T = b.type, kinds = new Array(n).fill('blank');
    if (fc.kind === 'street') {
      for (let i = 0; i < n; i++) {
        const x = r();
        if (T === 'dock_shed') kinds[i] = x < 0.65 ? 'craft' : x < 0.75 ? 'door' : 'blank';
        else if (T === 'store_hall') kinds[i] = x < 0.2 ? 'craft' : x < 0.3 ? 'door' : x < 0.65 ? 'slit' : 'blank';
        else kinds[i] = x < 0.45 ? 'slit' : 'blank';
      }
      if (T === 'horreum' && fc.front) kinds[Math.floor(n / 2)] = b.court ? 'passage' : 'entrance';
      else if (!kinds.some((k) => k === 'craft' || k === 'door')) kinds[Math.floor(n / 2)] = 'entrance';
    } else {
      for (let i = 0; i < n; i++) kinds[i] = pick({ blank: 3, craft: T === 'dock_shed' ? 6 : 3, door: 2 }, r());
    }
    return kinds;
  }

  /** The kind of an upper window (K09, Upper bays). */
  function upperKind(b, fc, s, i, top, alley, r, byCol, byFloor) {
    if (STORE_TYPES.includes(b.type)) return r() < 0.5 ? 'small' : 'blank';
    if (top && b.storeys >= 3) return 'small';
    if (alley) return 'small';
    const W = WINDOWS[b.tier];
    if (b.tier === 'shabby') return pick(W, r());
    if (b.tier === 'ordinary') {
      if (byCol[i] === undefined) byCol[i] = pick(W, r());
      return byCol[i];
    }
    if (byFloor[s] === undefined) byFloor[s] = (s === 1 || s === 2) && b.type !== 'house' ? pick(W, r()) : pick({ std: 4, std_shut: 2 }, r());
    return byFloor[s];
  }

  /** Holes of a window kind in a bay centred on xm, on a floor starting at y0. */
  function windowHoles(kind, xm, bw, y0, b, fc) {
    if (kind === 'blank' || kind === 'bricked') return [];
    if (kind === 'triple') {
      const s = WIN.triple, total = 3 * s[0] + 2 * TRIPLE_PIER;
      if (total > bw - 0.6) return windowHoles('std', xm, bw, y0, b, fc);
      const out = [];
      for (let k = 0; k < 3; k++) { const x = xm - total / 2 + k * (s[0] + TRIPLE_PIER); out.push({ x0: x, x1: x + s[0], y0: y0 + s[2], y1: y0 + s[2] + s[1] }); }
      return out;
    }
    const tall = (b.type === 'insula' || b.type === 'court_insula') && b.tier !== 'shabby' && fc.kind === 'street' && y0 < b.floorY + b.ground + STOREY + 0.1 && kind !== 'small';
    const s = tall ? TALL : WIN[kind === 'std_shut' ? 'std' : kind] || WIN.std;
    if ((b.type === 'insula' || b.type === 'court_insula') && bw >= 4.4 && kind !== 'small') {
      // two windows in a wide bay
      const g = bw / 4;
      return [{ x0: xm - g - s[0] / 2, x1: xm - g + s[0] / 2, y0: y0 + s[2], y1: y0 + s[2] + s[1] }, { x0: xm + g - s[0] / 2, x1: xm + g + s[0] / 2, y0: y0 + s[2], y1: y0 + s[2] + s[1] }];
    }
    return [{ x0: xm - s[0] / 2, x1: xm + s[0] / 2, y0: y0 + s[2], y1: y0 + s[2] + s[1] }];
  }

  const FLIGHT = { w: 1.2, head: 2.7, n: 10, rise: 0.2, going: 0.28, foot: 0.25, landing: 0.33, room: 2.4 };
  const FLIGHT_DEEP = FLIGHT.foot + FLIGHT.n * FLIGHT.going + FLIGHT.landing; // m from the wall of the house to the wall at the head of the stair
  /** The wood of the door up there, one a house: [key, the shade of its boards by turns, that of its frame]. A shade is a multiplier with a name of its own (`Emit.tint`). */
  const STAIR_WOOD = [
    ['timber', [[1.12, 1.1, 1.06, 'leafA'], [1, 0.98, 0.95, 'leafB']], [0.72, 0.7, 0.68, 'leafC']],
    ['timber', [[0.7, 0.66, 0.62, 'leafD'], [0.62, 0.58, 0.55, 'leafE']], [0.95, 0.92, 0.88, 'leafF']],
    ['wood_weathered', [[1.15, 1.17, 1.2, 'leafG'], [1.03, 1.05, 1.08, 'leafH']], [0.7, 0.7, 0.7, 'leafI']],
  ];

  /** A shut plank door in a frame on the wall at the head of a street stair: three boards on two battens, and an iron ring. Flat faces, one before the other. */
  function stairDoor(E, F, h, [key, boards, frame]) {
    const y0 = h.y0 + FLIGHT.n * FLIGHT.rise, xm = (h.x0 + h.x1) / 2, W = 0.45, H = 1.95, JAMB = 0.1, AO = 0.5, was = [E.tint, E.solid];
    const P = (x, y, out, ao) => { const q = F.P(xm + x, y0 + y, out - FLIGHT_DEEP); q[3] = ao; return q; };
    const flat = (xa, xb, ya, yb, out, k, ao) => E.quad(P(xa, ya, out, ao), P(xb, ya, out, ao), P(xb, yb, out, ao), P(xa, yb, out, ao), F.n, k);
    const ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]], front = 0.1;
    E.solid = false; // the wall behind it is
    E.tint = frame;
    flat(-W, W, 0, H, 0.03, key, 0.12); // the dark between the boards
    for (const s of [-1, 1]) {
      const a = s * W, c = s * (W + JAMB);
      flat(Math.min(a, c), Math.max(a, c), 0, H + JAMB, front, key, AO);
      E.quad(P(a, 0, front, AO), P(a, H, front, AO), P(a, H, 0.03, 0.3), P(a, 0, 0.03, 0.3), s < 0 ? ex : nex, key);
    }
    flat(-W, W, H, H + JAMB, front, key, AO);
    E.quad(P(-W, H, front, AO), P(W, H, front, AO), P(W, H, 0.03, 0.3), P(-W, H, 0.03, 0.3), [0, -1, 0], key);
    const board = (2 * W) / 3;
    for (let i = 0; i < 3; i++) { E.tint = boards[i % 2]; flat(-W + i * board + 0.006, -W + (i + 1) * board - 0.006, 0.015, H - 0.01, 0.05, key, AO); }
    E.tint = frame;
    for (const y of [0.3, 1.5]) flat(-W + 0.03, W - 0.03, y, y + 0.13, 0.07, key, AO);
    E.tint = 0;
    flat(0.27, 0.35, 0.98, 1.1, 0.07, 'cartIron', AO);
    const N = 6, ring = (i, r) => P(0.31 + r * Math.sin((i * 2 * Math.PI) / N), 0.96 + r * Math.cos((i * 2 * Math.PI) / N), 0.085, AO);
    for (let i = 0; i < N; i++) E.quad(ring(i, 0.055), ring(i, 0.08), ring(i + 1, 0.08), ring(i + 1, 0.055), F.n, 'cartIron');
    [E.tint, E.solid] = was;
  }

  /** The flight behind an open street door: travertine steps between two walls, up to a small landing. Returns the triangles that shut it off, [from, to]: its ceiling, of boards, and the wall at its end. */
  function streetStair(E, F, h) {
    const { n, rise, going, foot, landing } = FLIGHT, deep = FLIGHT_DEEP, top = h.y0 + n * rise + FLIGHT.room, wall = 'plaster_cream';
    const P = (x, y, o, ao) => { const q = F.P(x, y, -o); q[3] = ao; return q; };
    const quad = (a, b, c, d, nr, key) => E.quad(P(...a), P(...b), P(...c), P(...d), nr, key);
    const ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]], up = [0, 1, 0], { x0, x1, y0, y1 } = h;
    quad([x0, y0, 0, 0.7], [x0, y1, 0, 0.7], [x0, top, deep, 0.3], [x0, y0, deep, 0.3], ex, wall);
    quad([x1, y0, 0, 0.7], [x1, y1, 0, 0.7], [x1, top, deep, 0.3], [x1, y0, deep, 0.3], nex, wall);
    const end = E.t.length / 10;
    quad([x0, y1, 0, 0.45], [x1, y1, 0, 0.45], [x1, top, deep, 0.25], [x0, top, deep, 0.25], [0, -1, 0], 'timber'); // pale plaster would glow here with the light thrown up from the street
    quad([x0, y0 + n * rise, deep, 0.3], [x1, y0 + n * rise, deep, 0.3], [x1, top, deep, 0.3], [x0, top, deep, 0.3], F.n, wall);
    quad([x0, y0, 0, 0.85], [x1, y0, 0, 0.85], [x1, y0, foot, 0.85], [x0, y0, foot, 0.85], up, 'travertine');
    for (let i = 0; i < n; i++) {
      const o = foot + i * going, y = y0 + (i + 1) * rise, ao = 0.85 - 0.045 * i, back = o + going + (i === n - 1 ? landing : 0);
      quad([x0, y - rise, o, ao], [x1, y - rise, o, ao], [x1, y, o, ao], [x0, y, o, ao], F.n, 'travertine');
      quad([x0, y, o, ao], [x1, y, o, ao], [x1, y, back, ao], [x0, y, back, ao], up, 'travertine');
    }
    return [end, end + 4];
  }

  /** Steps down from floor y in front of an opening x0..x1, for a drop of `drop` metres (risers about 0.2). */
  function steps(E, F, x0, x1, y, drop) {
    const n = Math.min(4, Math.max(1, Math.round(drop / 0.2)));
    const rise = drop / (n + 1);
    for (let k = 1; k <= n; k++) box(E, F, x0, x1, 0, 0.3 * k, y - drop - 0.2, y - k * rise, 'travertine', 'flrt');
  }

  /** A court passage through wing w, from hole h on its face k to the court. */
  function passage(E, F, h, w, k, wallKey, floorKey) {
    const deep = wingDepth(w, k) - (F.arc || 0);
    const d = -deep - 0.05;
    const ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]];
    const P = (x, y, o, ao) => { const q = F.P(x, y, o); q[3] = ao; return q; };
    E.quad(P(h.x0, h.y0, 0, 0.6), P(h.x0, h.y1, 0, 0.7), P(h.x0, h.y1, d, 0.7), P(h.x0, h.y0, d, 0.6), ex, wallKey);
    E.quad(P(h.x1, h.y0, 0, 0.6), P(h.x1, h.y1, 0, 0.7), P(h.x1, h.y1, d, 0.7), P(h.x1, h.y0, d, 0.6), nex, wallKey);
    E.quad(P(h.x0, h.y1, 0, 0.6), P(h.x1, h.y1, 0, 0.6), P(h.x1, h.y1, d, 0.6), P(h.x0, h.y1, d, 0.6), [0, -1, 0], 'timber');
    E.quad(P(h.x0, h.y0, 0, 0.8), P(h.x1, h.y0, 0, 0.8), P(h.x1, h.y0, d, 0.8), P(h.x0, h.y0, d, 0.8), [0, 1, 0], floorKey);
    // the court face of the wing gets the other end of the tunnel cut in it: drawn by that face as a passage bay
    const xm = (h.x0 + h.x1) / 2;
    w.passageBack = [F.S[0] + F.e[0] * xm, F.S[1] + F.e[1] * xm];
  }

  /**
   * Steps inside a covered walk, up to the floor of the next building `rise` higher. The joint runs from a to c, points
   * [x, depth behind the front] of face F; the steps come down from it in direction s (1 or -1) along x. Returns their run.
   */
  function walkSteps(E, F, a, c, s, y0, rise) {
    const n = Math.max(1, Math.ceil(rise / 0.21)), h = rise / n, T = 0.3, P = F.P, face = [F.e[0] * s, 0, F.e[1] * s];
    for (let i = 1; i < n; i++) {
      const y = y0 + i * h, w0 = (n - i - 1) * T * s, w1 = (n - i) * T * s;
      E.quad(P(a[0] + w0, y, -a[1]), P(c[0] + w0, y, -c[1]), P(c[0] + w1, y, -c[1]), P(a[0] + w1, y, -a[1]), [0, 1, 0], 'travertine');
      E.quad(P(a[0] + w1, y - h, -a[1]), P(c[0] + w1, y - h, -c[1]), P(c[0] + w1, y, -c[1]), P(a[0] + w1, y, -a[1]), face, 'travertine');
      E.quad(P(a[0], y - h, -a[1]), P(a[0] + w1, y - h, -a[1]), P(a[0] + w1, y, -a[1]), P(a[0], y, -a[1]), F.n, 'travertine');
    }
    return (n - 1) * T;
  }

  /**
   * The point of side wall i of an arcaded building (0 at the front's first corner, 1 at its second) that lies `d` behind
   * the front line. A side seldom stands square to the front, so the walk's floor, ceiling and back wall end here.
   */
  function sideAt(b, i, d) {
    const front = b.wings[0], p = front.ring[i], o = front.faces[0].o;
    // round a court the side is the outer edge of the next wing; else the front wing's own
    const [q, r] = b.court ? [b.wings[i ? 1 : 3].ring[0], b.wings[i ? 1 : 3].ring[1]] : [p, front.ring[i ? 2 : 3]];
    const far = dist(q, p) < 0.01 ? r : q;
    const v = [far[0] - p[0], far[1] - p[1]], deep = -(v[0] * o[0] + v[1] * o[1]);
    const k = deep > 0.1 ? d / deep : 0;
    return k ? [p[0] + v[0] * k, p[1] + v[1] * k] : [p[0] - o[0] * d, p[1] - o[1] * d];
  }

  /**
   * The pier arcade of a central block: brick piers at the bay joints on the front line, a segmental
   * arch between each pair (K09 parts), the walk behind them floored at the lot floor and ceiled under the first
   * floor, and steps in the openings where the street lies lower.
   */
  function arcade(E, F, b, n, bw, floorY, top, arc, H, floorKey, swap) {
    const xs = [];
    for (let i = 0; i <= n; i++) xs.push(Math.max(ARCADE.pier / 2, Math.min(F.L - ARCADE.pier / 2, i * bw)));
    const P = (x, y, o, ao) => { const q = F.P(x, y, o); q[3] = ao; return q; };
    E.solid = true;
    const A = b.wings[0].ring[0], fromA = dist(A, F.S) < 0.01;
    /** Where the side wall at the foot (k 0) or the end (k 1) of the face stands, `d` behind it. */
    const side = (k, d) => { const q = sideAt(b, (k === 0) === fromA ? 0 : 1, d); return (q[0] - F.S[0]) * F.e[0] + (q[1] - F.S[1]) * F.e[1]; };
    const l1 = side(0, arc), r1 = side(1, arc);
    E.quad(P(l1, floorY, -arc, 0.6), P(r1, floorY, -arc, 0.6), P(F.L, floorY, 0, 0.85), P(0, floorY, 0, 0.85), [0, 1, 0], floorKey);
    E.quad(P(l1, top - 0.02, -arc, 0.5), P(r1, top - 0.02, -arc, 0.5), P(F.L, top - 0.02, 0, 0.7), P(0, top - 0.02, 0, 0.7), [0, -1, 0], 'plaster_cream');
    for (let i = 0; i <= n; i++) E.model(K09, 'arcade_pier', F.P(xs[i], floorY, 0), F.e, F.o, [1, 1, 1], true, swap);
    for (let i = 0; i < n; i++) {
      const x0 = xs[i] + ARCADE.pier / 2, x1 = xs[i + 1] - ARCADE.pier / 2;
      if (x1 - x0 < 1) { rect(E, F, x0, x1, floorY, top, b.groundKey); continue; }
      E.model(K09, 'arcade_arch_0360', F.P(x0, floorY, 0), F.e, F.o, [(x1 - x0) / 3.6, 1, 1], false, swap);
      const xm = (x0 + x1) / 2;
      const drop = floorY - H(F.S[0] + F.e[0] * xm + F.o[0] * 0.8, F.S[1] + F.e[1] * xm + F.o[1] * 0.8);
      if (drop > 0.3) steps(E, F, x0, x1, floorY, drop);
    }
    // up to a higher neighbour's walk (its lot runs on from the end of the front that faces it)
    for (const [nb, atA] of [[b.walkPrev, true], [b.walkNext, false]]) {
      const rise = nb ? nb.floorY - floorY : 0, k = atA === fromA ? 0 : 1;
      if (rise > 0.05 && rise < 2.6) walkSteps(E, F, [side(k, ARCADE.pier), ARCADE.pier], [side(k, arc), arc], k ? -1 : 1, floorY, rise);
    }
  }

  /** Where the walk of a pier arcade runs on through face k of wing wi, drawn as F: [the strip of the face from, to, the opening in it from, to], or null. */
  function walkStrip(b, wi, k, F) {
    if (!b.arcade) return null;
    const a = b.wings[wi].ring[k], c = b.wings[wi].ring[(k + 1) % 4];
    const endAt = b.court ? (k === 0 && wi === 1 ? a : k === 0 && wi === 3 ? c : null) : wi === 0 && k === 1 ? a : wi === 0 && k === 3 ? c : null;
    if (!endAt) return null;
    // both are longer along a side that stands at a slant to the front
    const o = b.wings[0].faces[0].o, sl = 1 / Math.max(0.3, Math.abs(F.e[0] * o[0] + F.e[1] * o[1])), wide = b.arcade * sl, pier = ARCADE.pier * sl;
    if (F.L <= wide + 1) return null;
    return F.S === endAt ? [0, wide, pier, wide] : [F.L - wide, F.L, F.L - wide, F.L - pier];
  }

  /**
   * The rooms of the ground floor of house `b`: { at, quad, free, taken }. `taken` holds the ground plans of those given out, `free` says whether there is
   * place for another; `at` is the point x along face F and d behind it, `quad` a ground plan from such points.
   */
  function roomsOf(b) {
    const rings = b.wings.map((w) => w.ring), taken = [];
    const at = (F, x, d) => [F.S[0] + F.e[0] * x - F.o[0] * d, F.S[1] + F.e[1] * x - F.o[1] * d];
    const quad = (F, x0, x1, d0, d1) => [at(F, x0, d0), at(F, x1, d0), at(F, x1, d1), at(F, x0, d1)];
    const inside = (p) => rings.some((r) => Rome.geom.pointInRing(p[0], p[1], r));
    /** Whether x0..x1, `deep` behind the front wall, is inside the house with a wall round it, and free. */
    const free = (F, x0, x1, deep) => {
      const a = x0 - FIT.wall, c = x1 + FIT.wall, d = REVEAL + deep + FIT.wall;
      if (![[a, 0.05], [c, 0.05], [a, d / 2], [c, d / 2], [a, d], [(a + c) / 2, d], [c, d]].every((q) => inside(at(F, q[0], q[1])))) return false;
      const own = quad(F, a, c, REVEAL, d);
      return !taken.some((q) => quadsMeet(q, own));
    };
    return { at, quad, free, taken };
  }

  /**
   * The ground floor of house `b`, worked out before it is drawn: per wing and face null (no bays) or
   * { F, fr, soot, kinds, joints, bays }. F is the face the bays are on (behind the arcade, where there is one), `fr` the face's random numbers from here on, `soot`
   * the height of a dirty foot of the wall or 0, bay i lies between joints i and i + 1. bays[i], for a shop: { h0, h1, deep, room, joins }, its opening, its
   * room { x0, x1, deep, gaps } in face coordinates or null, and the room of another front that it opens into instead: { id, F, x, s }.
   * For a stair: { flight }, whether there is room for an open one.
   *
   * A shop room is a rectangle behind its front. It has to lie inside the house and clear of the other rooms and the stairs. At a corner
   * that is not square a full one would stand out through the wall on the other street, so there it is pushed away from the corner, with its
   * opening, and made shallower. The bay round that corner opens into the same room if the wall between is thin enough. A bay without
   * place for a room is shut, or plain wall, and so is one that an altar of the Lares stands against (`bare`: these are not looked at).
   */
  function groundPlan(b, bare) {
    const out = b.wings.map(() => [null, null, null, null]), shops = [], { at, quad, free, taken } = roomsOf(b);

    for (let wi = 0; wi < b.wings.length; wi++) {
      const w = b.wings[wi], gh = w.storeys === 1 && b.type === 'tabernae' ? SHOP_STOREY : b.ground, shopStorey = gh >= SHOP_STOREY - 0.01;
      for (let k = 0; k < 4; k++) {
        const fc = w.faces[k];
        if (fc.kind === 'inner' || fc.kind === 'party') continue;
        const F0 = faceOf(w.ring[k], w.ring[(k + 1) % 4], fc.o, b.floorY);
        if (F0.L < 0.3) continue;
        const fr = rng(h2(b.seed, wi * 8 + k, 5)), street = fc.kind === 'street';
        const soot = !b.dado && street && (b.tier === 'shabby' || (b.tier === 'ordinary' && fr() < 0.5)) ? 0.6 + fr() * 0.6 : 0;
        // the ground bays run on the wall behind the arcade, or beside the strip that ends the walk
        const arc = b.arcade && wi === 0 && k === 0 ? b.arcade : 0, strip = walkStrip(b, wi, k, F0);
        let F = F0;
        if (arc) { F = faceOf(sideAt(b, 0, arc), sideAt(b, 1, arc), fc.o, b.floorY); F.arc = arc; }
        const gx0 = strip && strip[0] === 0 ? strip[1] : 0, gx1 = strip && strip[0] > 0 ? strip[0] : F.L, gl = gx1 - gx0;
        const gn = Math.max(1, Math.round((strip ? gl : F0.L) / BAY));
        // a stair takes a narrow bay (K09), so the shops beside it keep their full width
        const slimStair = street && fc.front && !arc && w.storeys > 1 && b.type !== 'domus' && b.type !== 'domus_grand' && !STORE_TYPES.includes(b.type) && gl >= STAIR_BAY + 2.8;
        let n = gn;
        if (slimStair) { const st = Math.max(1, Math.round(gn / 4)); n = st + Math.max(1, Math.round((gl - st * STAIR_BAY) / SHOP_BAY)); }
        const kinds = groundBays(b, w, fc, n, gl / n, fr, shopStorey, wi);
        const stairs = kinds.filter((q) => q === 'stair').length, slim = slimStair && stairs > 0 && stairs < n;
        const shopWide = slim ? (gl - stairs * STAIR_BAY) / (n - stairs) : gl / n, joints = [gx0];
        for (const q of kinds) joints.push(joints[joints.length - 1] + (slim && q === 'stair' ? STAIR_BAY : shopWide));
        const bays = kinds.map((kind, i) => {
          const x0 = joints[i], x1 = joints[i + 1], xm = (x0 + x1) / 2, id = wi * 64 + k * 8 + i;
          if (kind === 'stair' && street) {
            const run = FLIGHT_DEEP + 0.1;
            if (wingDepth(w, k) <= FLIGHT_DEEP + 0.7 || rng(h2(b.seed, id, 523))() < STAIR_SHUT || !free(F, xm - FLIGHT.w / 2, xm + FLIGHT.w / 2, run - REVEAL)) return { flight: false };
            taken.push(quad(F, xm - FLIGHT.w / 2, xm + FLIGHT.w / 2, 0, run));
            return { flight: true };
          }
          if (!SL.isShop(kind)) return null;
          const hw = Math.max(1.6, Math.min(3.6, x1 - x0 - SHOP.margin)), mid = at(F, xm, 0);
          if (!bare && street && !arc && Rome.compita && Rome.compita.stands('fills', mid[0], mid[1], hw / 2 + 0.3)) { kinds[i] = 'blank'; return null; }
          const bay = { h0: xm - hw / 2, h1: xm + hw / 2, deep: Math.min(SHOP.room, wingDepth(w, k) - 0.8 - arc), room: null, joins: null };
          shops.push({ bay, id, i, F, kinds, x0, x1, xm, hw, fc, first: !!(SL.TRADES[kind] && SL.TRADES[kind].furnish) });
          return bay;
        });
        out[wi][k] = { F, fr, soot, kinds, joints, bays };
      }
    }

    /** Opens shop `s` into a room of another front, through its side wall, if one lies close behind. */
    const join = (s) => {
      if (s.F.arc) return false;
      for (const t of shops) {
        const R = t.bay.room, T = t.F;
        if (!R || t.F === s.F || t.first) continue;
        for (const side of ['left', 'right']) {
          const sg = side === 'left' ? -1 : 1, x = side === 'left' ? R.x0 : R.x1, turn = (s.F.o[0] * T.e[0] + s.F.o[1] * T.e[1]) * sg;
          if (turn < 0.8 || (R.gaps && R.gaps[side])) continue;
          // from the opening straight in to the side wall: how far that is, and where on it, as distance behind the front of the room
          const hit = (u) => { const p = at(s.F, u, 0), v = [p[0] - T.S[0], p[1] - T.S[1]], g = ((v[0] * T.e[0] + v[1] * T.e[1]) - x) * sg / turn; const q = at(s.F, u, g); return [g, -((q[0] - T.S[0]) * T.o[0] + (q[1] - T.S[1]) * T.o[1])]; };
          let from = null, to = null;
          for (let u = s.bay.h0; u <= s.bay.h1 + 1e-6; u += 0.1) {
            const [g, d] = hit(u), ok = g > 0.02 && g < FIT.thick && d > REVEAL + 0.15 && d < REVEAL + R.deep - 0.15;
            if (ok) { if (from === null) from = u; to = u; } else if (from !== null) break;
          }
          if (from === null || to - from < FIT.second) continue;
          const d = [hit(from)[1], hit(to)[1]].sort((p, q) => p - q);
          R.gaps = R.gaps || {};
          R.gaps[side] = { d0: d[0], d1: d[1], top: SHOP.h };
          Object.assign(s.bay, { h0: from, h1: to, joins: { id: t.id, g0: hit(from)[0], g1: hit(to)[0] } });
          s.kinds[s.i] = t.kinds[t.i];
          return true;
        }
      }
      return false;
    };
    const take = (s, x0, x1, deep) => { s.bay.room = { x0, x1, deep, gaps: null }; s.bay.deep = deep; taken.push(quad(s.F, x0, x1, REVEAL, REVEAL + deep)); };
    // the rooms that serve the neighbourhood first (world/publicrooms.js), in a bay with place for them whole, then front by front
    const whole = (s) => free(s.F, s.x0 + 0.2, s.x1 - 0.2, s.bay.deep);
    for (const s of shops.filter((q) => q.first && !whole(q))) {
      const t = shops.find((q) => q.F === s.F && !q.first && whole(q));
      if (!t) continue;
      [s.kinds[s.i], t.kinds[t.i]] = [t.kinds[t.i], s.kinds[s.i]];
      s.first = false; t.first = true;
    }
    for (const s of shops.filter((q) => q.first).concat(shops.filter((q) => !q.first))) {
      const { bay, F, x0, x1 } = s, most = bay.deep;
      if (s.kinds[s.i] === 'shut' || most <= 1.5) continue;
      if (free(F, x0 + 0.2, x1 - 0.2, most)) { take(s, x0 + 0.2, x1 - 0.2, most); continue; }
      if (join(s)) continue;
      let best = null;
      for (let deep = most; deep >= Math.min(most, ROOM_LEAST) - 1e-6; deep -= 0.25) {
        for (let a = x0 + 0.2; x1 - 0.2 - a >= FIT.room; a += 0.15) {
          if (best && (x1 - 0.2 - a) * deep <= best.area) break;
          for (let c = x1 - 0.2; c - a >= FIT.room; c -= 0.15) {
            const area = (c - a) * deep;
            if ((best && area <= best.area) || Math.min(bay.h1, c - 0.1) - Math.max(bay.h0, a + 0.1) < FIT.open) break;
            if (free(F, a, c, deep)) { best = { a, c, deep, area }; break; }
          }
        }
      }
      if (best) {
        take(s, best.a, best.c, best.deep);
        bay.h0 = Math.max(bay.h0, best.a + 0.1); bay.h1 = Math.min(bay.h1, best.c - 0.1);
        if (best.c - best.a < FIT.trade && x1 - x0 - 0.4 >= FIT.trade && SL.TRADES[s.kinds[s.i]] && !s.first) s.kinds[s.i] = 'shop';
        else if (best.c - best.a < FIT.trade && s.kinds[s.i] === 'bar') s.kinds[s.i] = 'shop';
        continue;
      }
      const way = (q) => q === 'stair' || q === 'door' || q === 'entrance' || q === 'passage' || (SL.isShop(q) && q !== 'shut');
      s.kinds[s.i] = 'shut';
      if (s.fc.front && !s.kinds.some(way)) s.kinds[s.i] = 'door';
      else if (rng(h2(b.seed, s.id, 632))() < 0.5) s.kinds[s.i] = 'slit';
    }
    return out;
  }

  /** The way in from opening h of face F through the wall to a room of another front (`joins` of `groundPlan`): jambs, head and sill, as deep as the wall is thick. */
  function throughWall(E, F, h, joins, jamb, floorKey) {
    const { g0, g1 } = joins, ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]];
    const p = (x, y, g) => F.P(x, y, -g);
    E.quad(p(h.x0, h.y0, 0), p(h.x0, h.y1, 0), p(h.x0, h.y1, g0), p(h.x0, h.y0, g0), ex, jamb);
    E.quad(p(h.x1, h.y0, 0), p(h.x1, h.y1, 0), p(h.x1, h.y1, g1), p(h.x1, h.y0, g1), nex, jamb);
    E.quad(p(h.x0, h.y1, 0), p(h.x1, h.y1, 0), p(h.x1, h.y1, g1), p(h.x0, h.y1, g0), [0, -1, 0], jamb);
    E.quad(p(h.x0, h.y0, 0), p(h.x1, h.y0, 0), p(h.x1, h.y0, g1), p(h.x0, h.y0, g0), [0, 1, 0], floorKey);
  }

  /** Whether an altar of the Lares (world/edgefill.js) stands against x0..x1 of face F. */
  function altarAt(F, x0, x1) {
    const p = F.P((x0 + x1) / 2, 0, 0);
    return !!Rome.compita && Rome.compita.stands('fills', p[0], p[2], (x1 - x0) / 2 + 0.9);
  }

  /**
   * The outer walls of house `b` at street level, for what is set against them: [{ a, c, o, gaps }], from a to c with the outward
   * normal o, and where they are open or have a window low enough to be in the way: [from, to, spare] in m from a. `spare`: the middle of a shop that the house
   * can do without, whose bay is drawn as plain wall when an altar is set there. The front over an arcade is left out.
   */
  function streetWalls(b) {
    const out = [], plan = groundPlan(b, true), way = (q) => q === 'stair' || q === 'door' || q === 'entrance' || q === 'passage' || (SL.isShop(q) && q !== 'shut');
    for (let wi = 0; wi < b.wings.length; wi++) for (let k = 0; k < 4; k++) {
      const G = plan[wi][k];
      if (!G || G.F.arc) continue;
      const { F, kinds, joints, bays } = G, gaps = [], strip = walkStrip(b, wi, k, F);
      if (strip) gaps.push([strip[0], strip[1]]);
      kinds.forEach((kind, i) => {
        const xm = (joints[i] + joints[i + 1]) / 2, w = SL.isShop(kind) ? 0 : { stair: Math.max(FLIGHT.w, DOOR.stair[0]), door: DOOR.house[0], entrance: DOOR.entrance[0], passage: DOOR.passage[0], slit: WIN.slit[0] }[kind];
        if (SL.isShop(kind)) gaps.push([bays[i].h0, bays[i].h1, b.wings[wi].faces[k].kind === 'street' && !(SL.TRADES[kind] && SL.TRADES[kind].furnish) && kinds.some((q, j) => j !== i && way(q)) ? xm : null]);
        else if (w) gaps.push([xm - w / 2, xm + w / 2]);
      });
      out.push({ a: F.S, c: [F.S[0] + F.e[0] * F.L, F.S[1] + F.e[1] * F.L], o: F.o, gaps });
    }
    return out;
  }

  /** The kinds of the faces that meet face k of wing w, drawn as F: at its start, and at its end. */
  function besides(w, k, F) {
    const a = w.ring[k], c = w.ring[(k + 1) % 4], along = (c[0] - a[0]) * F.e[0] + (c[1] - a[1]) * F.e[1] > 0;
    const before = w.faces[(k + 3) % 4].kind, after = w.faces[(k + 1) % 4].kind;
    return along ? [before, after] : [after, before];
  }
  /**
   * Where along the front F of wing w the rain pipe of house b runs down, or null: at the joint with the next house, so that
   * it meets no window or door. None on a timber frame, whose corner post stands there, or under a gable, which sheds no water.
   */
  function pipeAt(b, w, F) {
    if (!PIPED.has(b.type) || b.storeys < 2 || b.frame || b.arcade || b.roof === 'gable_end' || F.L < 4) return null;
    if (rng(h2(b.seed, 786, 3))() >= (PIPES[b.tier] || PIPES.ordinary)) return null;
    const [start, end] = besides(w, 0, F);
    return start === 'party' ? 0.07 : end === 'party' ? F.L - 0.07 : null;
  }
  /** A rain pipe of terracotta set in a groove of the wall at u, from below the ground to the eaves: the mortar round it, the pipe and its collars. */
  function rainPipe(E, F, u, y0, y1) {
    const solid = E.solid, piece = 1.6;
    E.solid = false;
    rect(E, F, u - 0.075, u + 0.075, y0, y1, 'cocciopesto', 0.012);
    E.tint = packTint(-TINT_MAX, -2); // old and stained: far duller than a new tile
    box(E, F, u - 0.045, u + 0.045, 0.012, 0.06, y0, y1, 'terracotta', 'flr');
    for (let y = y1 - 0.3; y > y0 + 1; y -= piece) box(E, F, u - 0.06, u + 0.06, 0.012, 0.08, y, y + 0.1, 'terracotta', 'flrt');
    E.tint = E.btint;
    E.solid = solid;
  }

  /** Timber or masonry balcony along the first floor of a front (K09, Projections). */
  function balcony(E, F, b, n, bw, y, r, swap) {
    if (n < 2) return;
    const masonry = b.tier === 'well kept' || (b.fin.body.startsWith('brick') && b.tier === 'ordinary');
    const share = masonry ? BALCONIES.masonry : BALCONIES.timber;
    if (r() > share) return;
    const from = masonry ? 0 : Math.floor(r() * Math.max(1, n - 2)), to = masonry ? n : Math.min(n, from + 2 + Math.floor(r() * (n - 1)));
    const part = masonry ? 'balcony_masonry_bay_0450' : 'balcony_timber_bay_0450';
    const roofed = !masonry && r() < 1 / 3;
    E.solid = true;
    for (let i = from; i < to; i++) {
      E.nook(F, (i + 0.5) * bw, y + (masonry ? 0.9 : 1), bw - 0.6, 0.7, { t: 'rail', tier: b.tier, out: masonry ? 0.9 : 0.95, roofed });
      E.model(K09, part, F.P(i * bw, y, 0), F.e, F.o, [bw / 4.5, 1, 1], true, swap);
      if (roofed) E.model(K09, 'balcony_roof_bay_0450', F.P(i * bw, y, 0), F.e, F.o, [bw / 4.5, 1, 1], false, swap);
    }
    const green = Rome.greenery ? rng(h2(b.seed, 5150, from)) : null; // its own stream, so the layout of the street does not shift
    if (green && (b.tier !== 'shabby' || green() < 0.5)) {
      E.solid = false;
      Rome.greenery.balconyPots(E, SL.faceCtx(F), from, to, bw, y, masonry, green);
      E.solid = true;
    }
    const end = masonry ? 'balcony_masonry_end' : 'balcony_timber_end';
    E.model(K09, end, F.P(from * bw, y, 0), F.e, F.o, [1, 1, 1], false, swap);
    E.model(K09, end, F.P(to * bw, y, 0), [-F.e[0], -F.e[1]], [F.o[0], F.o[1]], [1, 1, 1], false, swap);
  }

  // ------------------------------------------------------------------ roofs
  /**
   * The roof of wing w at eaves height Y (K09, Roofs): planes on the wing's outline moved out by the overhang of each
   * edge, a slab with a closed underside and a rim, and the gable walls that close the space between the eaves and
   * the roof on each wall.
   */
  function roof(E, b, w, Y, D) {
    E.solid = true;
    const ring = w.ring, faces = w.faces;
    const kind = b.roof === 'ring' ? (b.inward ? 'inward' : 'ringgable') : b.roof;
    if (kind === 'terrace') return terrace(E, b, w, Y, D);
    const off = faces.map((f) => (OVERHANG[f.kind] || 0) * (D.far ? 0.5 : 1));
    const R = offsetRing(ring, off) || ring;
    // the roof's own frame: edge 0 the front (low side of a pent; ridge parallel to it for a gable)
    let e0 = 0;
    if (b.roof === 'pent' && w.role === 'back') e0 = 2; // a back wing sheds to the yard
    if (kind === 'inward' || kind === 'ringgable') e0 = 0; // edge 0 of a court wing is its outer edge
    const q = [0, 1, 2, 3].map((i) => R[(i + e0) % 4]), qw = [0, 1, 2, 3].map((i) => ring[(i + e0) % 4]);
    const fk = [0, 1, 2, 3].map((i) => faces[(i + e0) % 4]);
    const depthOf = (p0, p1, p2, p3) => (segDist(p2[0], p2[1], p0, p1) + segDist(p3[0], p3[1], p0, p1)) / 2;
    const key = b.roofKey;
    const alt = (b.seed & 3) === 0 && b.tier !== 'well kept' ? (key === 'tile_weathered' ? 'tile_brown' : 'tile_weathered') : key; // one roof in four has a part relaid
    const tris = []; // [a, b, c, key, eave] with a, b, c [x, y, z], and the edge its tiles are laid up from
    const T3 = (p, y) => [p[0], y, p[1]];
    let eave = null;
    const add = (a, b2, c, k) => tris.push([a, b2, c, k, eave]);
    // tiles are laid from the eaves up, in whole pans from one end of the roof to the other (`roofUv` in render/textures.js)
    const TU = Rome.textures.roofUv, [worn, old] = roofWear(b), turned = Math.sign(signedArea(q)) || 1;
    const eaveOf = (i, y) => {
      const a = q[i], c = q[(i + 1) % 4], L = Math.max(dist(a, c), 1e-3), o = outward(a, c, turned), e = [-o[1], o[0]];
      const from = (a[0] - c[0]) * e[0] + (a[1] - c[1]) * e[1] < 0 ? a : c, pans = Math.max(1, Math.round(L / TU.pan));
      return { i, from, o, e, y, pans, wide: L / pans };
    };
    const laid = (p, s) => {
      const x = p[0] - s.from[0], z = p[2] - s.from[1];
      const uv = TU.at((x * s.e[0] + z * s.e[1]) * (TU.pan / s.wide), Math.hypot(x * s.o[0] + z * s.o[1], p[1] - s.y), worn, old);
      return [p[0], p[1], p[2], 1, 0, uv[0], uv[1]];
    };
    let ridge = null; // [a, b, height, sag point, sag height] of the ridge, for its cap (item 4)
    let walls = []; // per wall edge of the wing: heights above Y at its start, middle, end (start = ring[k])
    const hOf = new Map();
    if (kind === 'gable' || kind === 'hip' || kind === 'ringgable') {
      // ridge along the front, between the mid points of the two sides
      const d = depthOf(qw[0], qw[1], qw[2], qw[3]);
      const rise = PITCH * d / 2;
      let r1 = mid(q[1], q[2]), r3 = mid(q[3], q[0]);
      if (kind === 'hip') {
        const L = dist(r1, r3), k = Math.min(0.45, (d / 2) / Math.max(L, 1e-6));
        const a1 = lerp2(r1, r3, k), a3 = lerp2(r3, r1, k);
        r1 = a1; r3 = a3;
      }
      const top = Y + rise;
      const sag = b.sag;
      ridge = sag > 0 && kind !== 'hip' ? [r3, r1, top, mid(r1, r3), top - sag] : [r3, r1, top];
      if (sag > 0 && kind !== 'hip') {
        const rm = mid(r1, r3), m01 = mid(q[0], q[1]), m23 = mid(q[2], q[3]);
        eave = eaveOf(0, Y);
        add(T3(q[0], Y), T3(m01, Y), T3(rm, top - sag), key); add(T3(q[0], Y), T3(rm, top - sag), T3(r3, top), key);
        add(T3(m01, Y), T3(q[1], Y), T3(r1, top), alt); add(T3(m01, Y), T3(r1, top), T3(rm, top - sag), alt);
        eave = eaveOf(2, Y);
        add(T3(r3, top), T3(rm, top - sag), T3(m23, Y), alt); add(T3(r3, top), T3(m23, Y), T3(q[3], Y), alt);
        add(T3(rm, top - sag), T3(r1, top), T3(q[2], Y), key); add(T3(rm, top - sag), T3(q[2], Y), T3(m23, Y), key);
      } else {
        eave = eaveOf(0, Y);
        add(T3(q[0], Y), T3(q[1], Y), T3(r1, top), key); add(T3(q[0], Y), T3(r1, top), T3(r3, top), key);
        eave = eaveOf(2, Y);
        add(T3(r3, top), T3(r1, top), T3(q[2], Y), alt); add(T3(r3, top), T3(q[2], Y), T3(q[3], Y), alt);
        if (kind === 'hip') {
          eave = eaveOf(1, Y); add(T3(q[1], Y), T3(q[2], Y), T3(r1, top), key);
          eave = eaveOf(3, Y); add(T3(q[3], Y), T3(q[0], Y), T3(r3, top), key);
        }
      }
      // gable walls on the two sides (not for a hip, nor on the mitres of a court wing)
      if (kind !== 'hip') { hOf.set(1, rise); hOf.set(3, rise); }
    } else if (kind === 'gable_end') {
      const d = depthOf(qw[1], qw[2], qw[3], qw[0]);
      const rise = PITCH * d / 2;
      const rf = mid(q[0], q[1]), rb = mid(q[2], q[3]), top = Y + rise;
      ridge = [rf, rb, top];
      eave = eaveOf(3, Y);
      add(T3(q[3], Y), T3(q[0], Y), T3(rf, top), key); add(T3(q[3], Y), T3(rf, top), T3(rb, top), key);
      eave = eaveOf(1, Y);
      add(T3(rf, top), T3(q[1], Y), T3(q[2], Y), alt); add(T3(rf, top), T3(q[2], Y), T3(rb, top), alt);
      hOf.set(0, rise); hOf.set(2, rise);
      w.gable = [q[0], rf, q[1], top]; // its front edge, for the cornice of a hall (world/monumental.js)
    } else if (kind === 'pent' || kind === 'inward') {
      // pent: low at the front edge, high at the back; inward (a domus round its court): high outside, low at the court
      const d = depthOf(qw[0], qw[1], qw[2], qw[3]);
      const rise = Math.min(4, PITCH * d);
      const lowFront = kind === 'pent';
      const yf = lowFront ? Y : Y + rise, yb = lowFront ? Y + rise : Y;
      eave = eaveOf(lowFront ? 0 : 2, Y);
      add(T3(q[0], yf), T3(q[1], yf), T3(q[2], yb), key); add(T3(q[0], yf), T3(q[2], yb), T3(q[3], yb), key);
      walls = { pent: true, rise, lowFront };
    }
    // the slab: top as drawn, underside SLAB below, rim along the outline
    for (const t of tris) {
      const n = normalOf(t[0], t[1], t[2]);
      E.tri(laid(t[0], t[4]), laid(t[1], t[4]), laid(t[2], t[4]), n[1] >= 0 ? n : [-n[0], -n[1], -n[2]], t[3]);
      if (!D.far) {
        const dn = (p) => [p[0], p[1] - SLAB, p[2], 0.6];
        E.tri(dn(t[0]), dn(t[1]), dn(t[2]), [0, -1, 0], 'timber');
      }
    }
    if (!D.far) {
      // rim: every outline edge, from its height on the roof down by SLAB
      const heightAt = (p) => roofHeight(tris, p, Y);
      for (let i = 0; i < 4; i++) {
        const a = q[i], c = q[(i + 1) % 4], ya = heightAt(a), yc = heightAt(c);
        const o = outward(a, c, Math.sign(signedArea(q)) || 1);
        E.quad([a[0], ya - SLAB, a[1]], [c[0], yc - SLAB, c[1]], [c[0], yc, c[1]], [a[0], ya, a[1]], [o[0], 0, o[1]], 'timber');
      }
    }
    if (D.trim) roofTrim(E, b, q, fk, kind, ridge, walls, Y, key, worn, D.antefixes && b.tier !== 'shabby' ? eaveOf : null);
    // gable walls: between the eaves and the roof, on the wall line of each wing edge
    for (let i = 0; i < 4; i++) {
      const f = fk[i];
      if (f.kind === 'inner') continue;
      const a = qw[i], c = qw[(i + 1) % 4];
      const o3 = [f.o[0], 0, f.o[1]];
      const wk = D.far ? b.groundKey : b.frame ? 'daub' : b.fin.body;
      if (walls.pent) {
        // sides 1 and 3 rise from the front to the back; the high edge gets a strip
        const lo = walls.lowFront, rise = walls.rise;
        if (i === 1) E.tri([a[0], Y, a[1]], [c[0], Y, c[1]], [lo ? c[0] : a[0], Y + rise, lo ? c[1] : a[1]], o3, wk);
        if (i === 3) E.tri([a[0], Y, a[1]], [c[0], Y, c[1]], [lo ? a[0] : c[0], Y + rise, lo ? a[1] : c[1]], o3, wk);
        if ((i === 2 && lo) || (i === 0 && !lo)) E.quad([a[0], Y, a[1]], [c[0], Y, c[1]], [c[0], Y + rise, c[1]], [a[0], Y + rise, a[1]], o3, wk);
        continue;
      }
      if (!hOf.has(i)) continue;
      const m = mid(a, c);
      E.tri([a[0], Y, a[1]], [c[0], Y, c[1]], [m[0], Y + hOf.get(i) - (b.sag && i % 2 ? 0 : 0), m[1]], o3, wk);
    }
    // a flue and its smoke: a bakery or cook-shop, a smithy, a dyer's furnace
    if (!D.far && w.role === 'front' && (b.flueWant || rng(h2(b.seed, 41, 3))() < (FLUE[b.type] || 0))) {
      const c = Rome.geom.centroid(ring), ax = dirOf(ring[0], ring[1]), ay = w.faces[0].o;
      const y0 = roofHeight(tris, c, Y) - 0.2, y1 = y0 + 1.5, hw = 0.25;
      if (D.fittings) { // further off only the smoke is drawn
        const at = (u, v) => [c[0] + ax[0] * u + ay[0] * v, c[1] + ax[1] * u + ay[1] * v];
        const P = [at(-hw, -hw), at(hw, -hw), at(hw, hw), at(-hw, hw)];
        const nrm = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([u, v]) => { const d = at(u, v); return [d[0] - c[0], 0, d[1] - c[1]]; });
        for (let i = 0; i < 4; i++) {
          const p = P[i], q = P[(i + 1) % 4];
          E.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], nrm[i], 'plaster_soot');
        }
        E.quad([P[0][0], y1, P[0][1]], [P[1][0], y1, P[1][1]], [P[2][0], y1, P[2][1]], [P[3][0], y1, P[3][1]], [0, 1, 0], 'shadow');
      }
      const trade = rng(h2(b.seed, 43, 3))();
      E.smoke(c[0], y1 + 0.1, c[1], b.type !== 'workshop' || trade > 0.85 ? 'oven' : trade > 0.6 ? 'vat' : 'kiln');
    } else if (!D.far && w.role === 'front' && rng(h2(b.seed, 47, 3))() < (COOKING[b.type] || 0)) {
      const c = Rome.geom.centroid(ring);
      E.smoke(c[0], roofHeight(tris, c, Y) + 0.05, c[1], 'cooking');
    }
    // a roof hut or a pergola on some shabby roofs
    if (D.life && D.fittings && b.tier === 'shabby' && (b.seed % 6) === 0 && w.role === 'front' && kind === 'pent') {
      const c = Rome.geom.centroid(ring);
      E.model(K09B, 'roof_hut', [c[0], roofHeight(tris, c, Y) - 0.1, c[1]], dirOf(ring[0], ring[1]), w.faces[0].o, [1, 1, 1], true);
    }
  }

  /**
   * Item 4: a cap of tiles along the ridge and down the hips (4 triangles a run), and under the eaves of a street face the ends of
   * the rafters (2 triangles each, one a metre), which the slab alone leaves as a plain band. On the edge of the roof above
   * them stand the antefixes, the plates that close the open ends of the covers (3 triangles each), if the caller gives `eaveOf` (not on shabby houses).
   */
  function roofTrim(E, b, q, fk, kind, ridge, walls, Y, key, worn, eaveOf) {
    const TU = Rome.textures.roofUv, k = b.tier === 'shabby' ? key : ['tile_dark', key, 'tile_weathered', 'tile_buff'][(b.seed >>> 4) & 3], capKey = k === key && key === 'tile_dark' ? 'tile_weathered' : k;
    const cap = (p, yp, c, yc) => {
      const d = dirOf(p, c), n = [-d[1], d[0]], w = 0.15, L = Math.hypot(dist(p, c), yc - yp);
      const at = (o, y, side, along) => [o[0] + n[0] * w * side, y + (side ? -0.03 : 0.1), o[1] + n[1] * w * side, 1, 0].concat(TU.ridge(along, side, worn));
      for (const side of [1, -1]) E.quad(at(p, yp, side, 0), at(c, yc, side, L), at(c, yc, 0, L), at(p, yp, 0, 0), [n[0] * side * 0.6, 0.8, n[1] * side * 0.6], capKey);
    };
    if (ridge) {
      const pts = ridge.length > 3 ? [[ridge[0], ridge[2]], [ridge[3], ridge[4]], [ridge[1], ridge[2]]] : [[ridge[0], ridge[2]], [ridge[1], ridge[2]]];
      for (let i = 0; i + 1 < pts.length; i++) cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (kind === 'hip') for (let i = 0; i < 4; i++) cap(q[i], Y, i === 1 || i === 2 ? ridge[1] : ridge[0], ridge[2]);
    }
    // the eave edges of the roof (those with a rafter overhang): the long sides of a gable, the sides of a gable end, the front of a pent
    const eave = kind === 'gable_end' ? [1, 3] : kind === 'pent' ? [walls && walls.lowFront ? 0 : 2] : kind === 'inward' ? [] : [0, 2];
    for (const i of eave) {
      if (!fk[i] || fk[i].kind !== 'street') continue;
      const a = q[i], c = q[(i + 1) % 4], L = dist(a, c);
      if (L < 2.5) continue;
      if (eaveOf) {
        const s = eaveOf(i, Y), solid = E.solid;
        E.solid = false;
        for (let j = 1; j < s.pans; j++) {
          const at = (t, h) => [s.from[0] + s.e[0] * (j * s.wide + t) + s.o[0] * 0.02, Y + h, s.from[1] + s.e[1] * (j * s.wide + t) + s.o[1] * 0.02];
          const foot = at(-0.085, -0.03), out = [s.o[0], 0, s.o[1]];
          E.tri(foot, at(0.085, -0.03), at(0.085, 0.06), out, key); E.tri(foot, at(0.085, 0.06), at(0, 0.125), out, key); E.tri(foot, at(0, 0.125), at(-0.085, 0.06), out, key);
        }
        E.solid = solid;
      }
      const d = dirOf(a, c), o = fk[i].o, k = Math.floor(L);
      for (let s = 0.5; s < L - 0.3; s += L / k) {
        const x = a[0] + d[0] * s + o[0] * 0.03, z = a[1] + d[1] * s + o[1] * 0.03, h = 0.06;
        E.quad([x - d[0] * h, Y - SLAB - 0.13, z - d[1] * h], [x + d[0] * h, Y - SLAB - 0.13, z + d[1] * h], [x + d[0] * h, Y - SLAB, z + d[1] * h], [x - d[0] * h, Y - SLAB, z - d[1] * h], [o[0], 0, o[1]], 'wood_weathered');
      }
    }
  }

  function dirOf(a, c) { const l = dist(a, c) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; }
  function normalOf(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  }
  /** The roof's height over (x, z): the highest triangle there, else Y. */
  function roofHeight(tris, p, Y) {
    let best = -Infinity;
    for (const t of tris) {
      const [a, b, c] = t;
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-9) continue;
      const l1 = ((b[2] - c[2]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[2])) / d;
      const l2 = ((c[2] - a[2]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[2])) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue;
      best = Math.max(best, l1 * a[1] + l2 * b[1] + l3 * c[1]);
    }
    return best === -Infinity ? Y : best;
  }

  /** A flat terrace: cocciopesto on the slab, a parapet round every outer edge; sometimes a hut or pergola. */
  function terrace(E, b, w, Y, D) {
    const ring = w.ring, sg = w.sg;
    const top = Y + SLAB;
    const tri = (a, c, d) => E.tri([a[0], top, a[1]], [c[0], top, c[1]], [d[0], top, d[1]], [0, 1, 0], 'cocciopesto');
    tri(ring[0], ring[1], ring[2]); tri(ring[0], ring[2], ring[3]);
    const wk = D.far ? b.groundKey : b.fin.body;
    // the wall up to the terrace's top all round
    for (let k = 0; k < 4; k++) {
      if (w.faces[k].kind === 'inner') continue;
      const a = ring[k], c = ring[(k + 1) % 4], o = w.faces[k].o;
      E.quad([a[0], Y, a[1]], [c[0], Y, c[1]], [c[0], top, c[1]], [a[0], top, a[1]], [o[0], 0, o[1]], wk);
      if (D.far) continue;
      // the parapet: outer face, top and inner face, PARAPET[1] thick inside the wall line
      const t = PARAPET[1], ph = top + PARAPET[0];
      const ai = [a[0] - o[0] * t, a[1] - o[1] * t], ci = [c[0] - o[0] * t, c[1] - o[1] * t];
      E.quad([a[0], top, a[1]], [c[0], top, c[1]], [c[0], ph, c[1]], [a[0], ph, a[1]], [o[0], 0, o[1]], wk);
      E.quad([a[0], ph, a[1]], [c[0], ph, c[1]], [ci[0], ph, ci[1]], [ai[0], ph, ai[1]], [0, 1, 0], b.fin.name === 'brick_bare' ? 'travertine' : wk);
      E.quad([ai[0], top, ai[1]], [ci[0], top, ci[1]], [ci[0], ph, ci[1]], [ai[0], ph, ai[1]], [-o[0], 0, -o[1]], wk);
    }
    if (Rome.greenery && D.life && D.fittings && w.role === 'front' && (b.seed % 5) === 2 && b.tier !== 'shabby') {
      // a row of potted evergreens inside the front parapet
      const a = ring[0], c2 = ring[1], o = w.faces[0].o, L = dist(a, c2), ex = dirOf(a, c2), inw = PARAPET[1] + 0.35;
      if (L > 3) {
        E.solid = false;
        Rome.greenery.terracePots(E, SL.frameCtx([a[0] - o[0] * inw, a[1] - o[1] * inw], ex, [-o[0], -o[1]]), L, top, rng(h2(b.seed, 5151, 3)));
        E.solid = true;
      }
    }
    if (D.life && D.fittings && w.role === 'front' && (b.seed % 4) === 1) {
      const c = Rome.geom.centroid(ring);
      E.model(K09B, (b.seed >> 3) % 2 ? 'roof_hut' : 'pergola', [c[0], top, c[1]], dirOf(ring[0], ring[1]), w.faces[0].o, [1, 1, 1], true);
    } else if (D.life && D.fittings && w.role === 'front' && (b.seed % 3) === 0 && dist(ring[0], ring[1]) > 4.5) {
      // washing on the terrace
      SL.yardProp(E, 'washline', Rome.geom.centroid(ring), dirOf(ring[0], ring[1]), w.faces[0].o, top, rng(h2(b.seed, 55, 2)), null, b.tier);
    }
    void sg;
  }


  // ------------------------------------------------------------------ the great house and the horti (K10)
  /** A frame on the ground: origin o, unit axes ex and ey (2D), so P(u, v, y) is a world point. */
  function frameOf(o, ex, ey) {
    const P = (u, v, y) => [o[0] + ex[0] * u + ey[0] * v, y, o[1] + ex[1] * u + ey[1] * v];
    const X = [ex[0], 0, ex[1]], Y = [ey[0], 0, ey[1]];
    return { P, X, Y, nX: [-X[0], 0, -X[2]], nY: [-Y[0], 0, -Y[2]] };
  }
  /** A box u0..u1, v0..v1, y0..y1 in frame f; sides as `box`: f (v1), b (v0), l (u0), r (u1), t (top). */
  function fbox(E, f, u0, u1, v0, v1, y0, y1, key, sides) {
    const s = sides || 'fblrt';
    const P = f.P;
    if (s.includes('f')) E.quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), f.Y, key);
    if (s.includes('b')) E.quad(P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1), f.nY, key);
    if (s.includes('l')) E.quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), f.nX, key);
    if (s.includes('r')) E.quad(P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1), f.X, key);
    if (s.includes('t')) E.quad(P(u0, v0, y1), P(u1, v0, y1), P(u1, v1, y1), P(u0, v1, y1), [0, 1, 0], key);
  }
  /** A column: 10-sided shaft, square base and capital, centred at (u, v) of frame f. Triangles 40. */
  function column(E, f, u, v, y0, y1, key, R) {
    const r = R || 0.28, N = 10;
    const ring = [];
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; ring.push([u + Math.cos(a) * r, v + Math.sin(a) * r]); }
    for (let i = 0; i < N; i++) {
      const a = ring[i], c = ring[(i + 1) % N];
      const m = f.P((a[0] + c[0]) / 2 - u, (a[1] + c[1]) / 2 - v, 0);
      const n = [m[0] - f.P(0, 0, 0)[0], 0, m[2] - f.P(0, 0, 0)[2]];
      E.quad(f.P(a[0], a[1], y0 + 0.12), f.P(c[0], c[1], y0 + 0.12), f.P(c[0], c[1], y1 - 0.22), f.P(a[0], a[1], y1 - 0.22), n, key);
    }
    fbox(E, f, u - r - 0.08, u + r + 0.08, v - r - 0.08, v + r + 0.08, y0, y0 + 0.12, 'travertine', 'fblrt');
    fbox(E, f, u - r - 0.16, u + r + 0.16, v - r - 0.16, v + r + 0.16, y1 - 0.22, y1, 'travertine', 'fblrt');
  }
  /** A tree at world (x, z) on ground y: 'cypress' a dark spire, others a trunk and a faceted crown. 14 to 20 triangles. */
  function tree(E, x, z, y, kind, size, key) {
    const s = size || 1;
    if (E.leafy) { // near the camera: the crown of a tree of V01 of the same size (render/leaves.js) on a trunk of its own
      const olive = key === 'foliage_olive', turn = x * 1.7 + z * 2.3, f = frameOf([x, z], [1, 0], [0, 1]);
      const c = kind === 'cypress' ? { p: 'cypress_a', s: 0.72 * s, sy: 0.56 * s } : olive ? { p: 'olive_a', s: 0.8 * s, sy: 0.95 * s } : { p: 'holm_oak_b', s: 0.62 * s, sy: 0.63 * s };
      E.c.push(Object.assign(c, { x, y, z, r: turn }));
      const r = (kind === 'cypress' ? 0.1 : 0.14) * s;
      fbox(E, f, -r, r, -r, r, y, y + (kind === 'cypress' ? 1.2 : 2.4) * s, 'timber', 'fblr');
      return;
    }
    if (kind === 'cypress') {
      const r = 0.75 * s, top = 6.5 * s, ring = [];
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; ring.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
      for (let i = 0; i < 5; i++) {
        const a = ring[i], c = ring[(i + 1) % 5], m = [(a[0] + c[0]) / 2 - x, (a[1] + c[1]) / 2 - z];
        E.tri([a[0], y + 0.3, a[1]], [c[0], y + 0.3, c[1]], [x, y + top, z], [m[0], 0.2, m[1]], key || 'foliage_cypress');
      }
      return;
    }
    const th = 2.0 * s, cr = 2.0 * s, ch = 2.4 * s;
    const f = frameOf([x, z], [1, 0], [0, 1]);
    fbox(E, f, -0.14 * s, 0.14 * s, -0.14 * s, 0.14 * s, y, y + th, 'timber', 'fblr');
    const ring = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ring.push([x + Math.cos(a) * cr, z + Math.sin(a) * cr]); }
    const cy = y + th + ch * 0.35;
    for (let i = 0; i < 6; i++) {
      const a = ring[i], c = ring[(i + 1) % 6], m = [(a[0] + c[0]) / 2 - x, (a[1] + c[1]) / 2 - z];
      E.tri([a[0], cy, a[1]], [c[0], cy, c[1]], [x, y + th + ch, z], [m[0], 0.6, m[1]], key || 'foliage_olive');
      E.tri([c[0], cy, c[1]], [a[0], cy, a[1]], [x, y + th - 0.3, z], [m[0], -0.5, m[1]], key || 'foliage_olive');
    }
  }

  /**
   * The inside of a great house (K10): the court the four wings round is cut in two. Behind the front wing an atrium
   * hall (roofed, an opening over the impluvium, four columns, the tablinum open at its back); behind that the
   * peristyle: a walk of 2.8 to 3 under a lean-to roof on columns, round a garden of beds, hedges, a long pool, shrubs,
   * a tree and two statue plinths. A court too small for the hall is a peristyle all through.
   */
  function drawGrandCourt(E, b, D) {
    const c = b.court;
    const r = rng(h2(b.seed, 41, 2));
    const y0 = b.floorY, yd = y0 - 0.05;
    const ex0 = dirOf(c[0], c[1]);
    let ey0 = [-ex0[1], ex0[0]];
    if ((c[3][0] - c[0][0]) * ey0[0] + (c[3][1] - c[0][1]) * ey0[1] < 0) ey0 = [ex0[1], -ex0[0]];
    const f = frameOf(c[0], ex0, ey0);
    const W = Math.min(dist(c[0], c[1]), dist(c[3], c[2])), Dp = Math.min(dist(c[0], c[3]), dist(c[1], c[2]));
    const eaves = Math.min.apply(null, b.wings.map((w) => w.eaves));
    const wallKey = b.fin.body, floor = 'cocciopesto';
    E.solid = true;
    // atrium hall: the front of the court, if it is wide and deep enough
    const hall = W >= 9 && Dp >= 15;
    const Da = hall ? Math.max(6.5, Math.min(9.5, Dp * 0.4)) : 0;
    // deck: the whole court at the floor level (the ground under it is cut away)
    const quad = (pts, key, y) => E.quad([pts[0][0], y, pts[0][1]], [pts[1][0], y, pts[1][1]], [pts[2][0], y, pts[2][1]], [pts[3][0], y, pts[3][1]], [0, 1, 0], key);
    const at = (s, t) => {
      const a = [c[0][0] + (c[1][0] - c[0][0]) * s, c[0][1] + (c[1][1] - c[0][1]) * s];
      const d = [c[3][0] + (c[2][0] - c[3][0]) * s, c[3][1] + (c[2][1] - c[3][1]) * s];
      return [a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t];
    };
    const td = hall ? Da / Dp : 0;
    if (hall) quad([at(0, 0), at(1, 0), at(1, td), at(0, td)], 'travertine', yd);
    quad([at(0, td), at(1, td), at(1, 1), at(0, 1)], floor, yd);
    const Yp = y0 + b.ground + 0.8 + b.upstand;
    if (hall) {
      // the hall's walls above the wings' eaves, the tablinum wall at its back
      const strip = (a, d) => { // a -> d along the wall, outward from the hall
        if (Yp <= eaves + 0.05) return;
        const o = outward(a, d, Math.sign(signedArea([at(0, 0), at(1, 0), at(1, td), at(0, td)])) || 1);
        E.quad([a[0], eaves, a[1]], [d[0], eaves, d[1]], [d[0], Yp, d[1]], [a[0], Yp, a[1]], [o[0], 0, o[1]], wallKey);
      };
      strip(at(0, 0), at(1, 0)); strip(at(1, 0), at(1, td)); strip(at(0, td), at(0, 0));
      // the tablinum wall
      const a = at(0, td), d = at(1, td);
      const o = [ey0[0], ey0[1]];
      const F = faceOf(a, d, o, y0);
      const half = Math.min(1.7, F.L / 4);
      const h = { x0: F.L / 2 - half, x1: F.L / 2 + half, y0: y0, y1: y0 + 3.4, noSill: true };
      panel(E, F, 0, F.L, y0, Yp, wallKey, [h]);
      reveal(E, F, h, 'travertine', true, 0.4);
      // the roof over the hall: four planes down to the opening, a rim on its underside
      const ow = Math.min(3.6, W * 0.3), od = Math.min(2.8, Da * 0.32), um = W / 2, vm = Da / 2;
      const O = [[um - ow / 2, vm - od / 2], [um + ow / 2, vm - od / 2], [um + ow / 2, vm + od / 2], [um - ow / 2, vm + od / 2]];
      const Yo = Yp - 0.9;
      const H4 = [at(0, 0), at(1, 0), at(1, td), at(0, td)].map((p) => [p[0], Yp, p[1]]);
      const O4 = O.map((q) => f.P(q[0], q[1], Yo));
      for (let k = 0; k < 4; k++) {
        const q = [H4[k], H4[(k + 1) % 4], O4[(k + 1) % 4], O4[k]];
        const n = normalOf(q[0], q[1], q[2]);
        E.quad(q[0], q[1], q[2], q[3], n[1] >= 0 ? n : [-n[0], -n[1], -n[2]], b.roofKey);
        const dn = (p) => [p[0], p[1] - SLAB, p[2], 0.6];
        E.quad(dn(q[0]), dn(q[1]), dn(q[2]), dn(q[3]), [0, -1, 0], 'timber');
      }
      // the impluvium: a basin under the opening, a rim and the water
      const bw = ow - 0.4, bd = od - 0.4, iu = um, iv = vm;
      E.solid = true;
      fbox(E, f, iu - bw / 2 - 0.3, iu + bw / 2 + 0.3, iv - bd / 2 - 0.3, iv - bd / 2, yd, yd + 0.3, 'travertine', 'fblrt');
      fbox(E, f, iu - bw / 2 - 0.3, iu + bw / 2 + 0.3, iv + bd / 2, iv + bd / 2 + 0.3, yd, yd + 0.3, 'travertine', 'fblrt');
      fbox(E, f, iu - bw / 2 - 0.3, iu - bw / 2, iv - bd / 2, iv + bd / 2, yd, yd + 0.3, 'travertine', 'fblrt');
      fbox(E, f, iu + bw / 2, iu + bw / 2 + 0.3, iv - bd / 2, iv + bd / 2, yd, yd + 0.3, 'travertine', 'fblrt');
      E.quad(f.P(iu - bw / 2, iv - bd / 2, yd + 0.2), f.P(iu + bw / 2, iv - bd / 2, yd + 0.2), f.P(iu + bw / 2, iv + bd / 2, yd + 0.2), f.P(iu - bw / 2, iv + bd / 2, yd + 0.2), [0, 1, 0], 'water');
      if (D.fittings) for (const q of O) column(E, f, q[0] + (q[0] < um ? -0.5 : 0.5), q[1] + (q[1] < vm ? -0.5 : 0.5), yd, Yo - 0.05, 'stucco_white');
    }
    // the peristyle: walk Wk deep, columns round the garden
    const v0 = hall ? Da : 0, Dg = Dp - v0;
    const Wk = Math.min(3, (W - 3) / 2, (Dg - 3) / 2);
    if (Wk < 1.6 || D.far) return;
    const cu0 = Wk, cu1 = W - Wk, cv0 = v0 + Wk, cv1 = Dp - Wk;
    const topC = y0 + 3.2, wallTop = y0 + 3.8;
    E.solid = false;
    // lean-to roof: from the wall (sides, back and the hall's back wall) down to the entablature
    const roofQ = (p0, p1, p2, p3) => { // p0 p1 on the wall at wallTop, p2 p3 on the columns at topC
      const n = normalOf(p0, p1, p2);
      E.quad(p0, p1, p2, p3, n[1] >= 0 ? n : [-n[0], -n[1], -n[2]], 'tile');
      const dn = (p) => [p[0], p[1] - SLAB, p[2], 0.6];
      E.quad(dn(p0), dn(p1), dn(p2), dn(p3), [0, -1, 0], 'timber');
    };
    const wl = (u, v) => f.P(u, v, wallTop), cl = (u, v) => f.P(u, v, topC);
    // four strips: back wall side (v0), left (u = 0), right (u = W), rear (v = Dp)
    const strips = [
      [wl(0, v0), wl(W, v0), cl(cu1, cv0), cl(cu0, cv0)],
      [wl(W, v0), wl(W, Dp), cl(cu1, cv1), cl(cu1, cv0)],
      [wl(W, Dp), wl(0, Dp), cl(cu0, cv1), cl(cu1, cv1)],
      [wl(0, Dp), wl(0, v0), cl(cu0, cv0), cl(cu0, cv1)],
    ];
    for (const q of strips) roofQ(q[0], q[1], q[2], q[3]);
    E.solid = true;
    // columns and the entablature on them
    const cols = [];
    const run = (ua, va, ub, vb) => {
      const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(L / 2.8));
      for (let i = 0; i < n; i++) cols.push([ua + ((ub - ua) * i) / n, va + ((vb - va) * i) / n]);
    };
    run(cu0, cv0, cu1, cv0); run(cu1, cv0, cu1, cv1); run(cu1, cv1, cu0, cv1); run(cu0, cv1, cu0, cv0);
    if (D.fittings) for (const q of cols) column(E, f, q[0], q[1], yd, topC, 'stucco_white');
    E.solid = false;
    const eb = (ua, va, ub, vb) => fbox(E, f, Math.min(ua, ub) - 0.3, Math.max(ua, ub) + 0.3, Math.min(va, vb) - 0.3, Math.max(va, vb) + 0.3, topC - 0.45, topC, 'travertine', 'fblrt');
    eb(cu0, cv0, cu1, cv0); eb(cu1, cv0, cu1, cv1); eb(cu1, cv1, cu0, cv1); eb(cu0, cv1, cu0, cv0);
    E.solid = true;
    // the garden: beds, a box hedge round them, a long pool, shrubs, a tree, statues
    const gy = yd + 0.07, gw = cu1 - cu0, gd = cv1 - cv0;
    if (gw < 2.5 || gd < 2.5) return;
    E.quad(f.P(cu0 + 0.3, cv0 + 0.3, gy), f.P(cu1 - 0.3, cv0 + 0.3, gy), f.P(cu1 - 0.3, cv1 - 0.3, gy), f.P(cu0 + 0.3, cv1 - 0.3, gy), [0, 1, 0], 'ground');
    // pool down the middle (along the longer side)
    const alongU = gw >= gd;
    const pl = Math.max(2, (alongU ? gw : gd) * 0.55), pw = Math.min(2.2, (alongU ? gd : gw) * 0.3);
    const pu = (cu0 + cu1) / 2, pv = (cv0 + cv1) / 2;
    const pa = alongU ? [pl / 2, pw / 2] : [pw / 2, pl / 2];
    fbox(E, f, pu - pa[0] - 0.3, pu + pa[0] + 0.3, pv - pa[1] - 0.3, pv - pa[1], gy, gy + 0.3, 'travertine', 'fblrt');
    fbox(E, f, pu - pa[0] - 0.3, pu + pa[0] + 0.3, pv + pa[1], pv + pa[1] + 0.3, gy, gy + 0.3, 'travertine', 'fblrt');
    fbox(E, f, pu - pa[0] - 0.3, pu - pa[0], pv - pa[1], pv + pa[1], gy, gy + 0.3, 'travertine', 'fblrt');
    fbox(E, f, pu + pa[0], pu + pa[0] + 0.3, pv - pa[1], pv + pa[1], gy, gy + 0.3, 'travertine', 'fblrt');
    E.quad(f.P(pu - pa[0], pv - pa[1], gy + 0.22), f.P(pu + pa[0], pv - pa[1], gy + 0.22), f.P(pu + pa[0], pv + pa[1], gy + 0.22), f.P(pu - pa[0], pv + pa[1], gy + 0.22), [0, 1, 0], 'water');
    // a low box hedge along the garden edge: four runs, 0.5 high
    fbox(E, f, cu0 + 0.3, cu1 - 0.3, cv0 + 0.3, cv0 + 0.8, gy, gy + 0.5, 'foliage_box', 'fltr');
    fbox(E, f, cu0 + 0.3, cu1 - 0.3, cv1 - 0.8, cv1 - 0.3, gy, gy + 0.5, 'foliage_box', 'bltr');
    fbox(E, f, cu0 + 0.3, cu0 + 0.8, cv0 + 0.8, cv1 - 0.8, gy, gy + 0.5, 'foliage_box', 'fbrt');
    fbox(E, f, cu1 - 0.8, cu1 - 0.3, cv0 + 0.8, cv1 - 0.8, gy, gy + 0.5, 'foliage_box', 'fblt');
    // statue plinths at the ends of the pool; a tree and shrubs in the corners of the beds
    const sp = alongU ? [[pu - pa[0] - 1.2, pv], [pu + pa[0] + 1.2, pv]] : [[pu, pv - pa[1] - 1.2], [pu, pv + pa[1] + 1.2]];
    for (const q of sp) {
      if (q[0] < cu0 + 1 || q[0] > cu1 - 1 || q[1] < cv0 + 1 || q[1] > cv1 - 1) continue;
      fbox(E, f, q[0] - 0.4, q[0] + 0.4, q[1] - 0.4, q[1] + 0.4, gy, gy + 1.0, 'travertine', 'fblrt');
      fbox(E, f, q[0] - 0.22, q[0] + 0.22, q[1] - 0.18, q[1] + 0.18, gy + 1.0, gy + 2.6, 'stucco_white', 'fblrt');
    }
    const kinds = ['foliage_laurel', 'foliage_shrub', 'foliage_olive'];
    for (const q of [[cu0 + 1.4, cv0 + 1.4], [cu1 - 1.4, cv0 + 1.4], [cu0 + 1.4, cv1 - 1.4], [cu1 - 1.4, cv1 - 1.4]]) {
      if (r() < 0.25) continue;
      const w = f.P(q[0], q[1], 0);
      tree(E, w[0], w[2], gy, r() < 0.4 ? 'cypress' : 'round', 0.45 + r() * 0.2, r() < 0.4 ? 'foliage_cypress' : kinds[Math.floor(r() * 3)]);
    }
  }

  /** A walled garden of the rich (vacant kind hortus, K10 and K15): high walls, a gate, a pavilion, a pool, trees. */
  function drawHortus(E, b, terrain, D) {
    const H = (x, z) => terrain.heightAt(x, z);
    const lot = b.lot, ring = lot.ring;
    const r = rng(h2(b.seed, 17, 4));
    const c = lot.centre;
    const ax = dirOf(ring[0], ring[1]), ay = [-lot.sides[0][0], -lot.sides[0][1]];
    const at = (u, v) => [c[0] + ax[0] * u - ay[0] * v, c[1] + ax[1] * u - ay[1] * v];
    yard(E, Object.assign({}, b, { wallKey: 'stucco_white' }), terrain, D, ring);
    const sg = Math.sign(signedArea(ring)) || 1, o = outward(ring[0], ring[1], sg), F = faceOf(ring[0], ring[1], o, -1e9);
    const m = F.L / 2;
    wallSeg(E, F, 0, m - GATE / 2 - 0.4, H, 'stucco_white'); wallSeg(E, F, m + GATE / 2 + 0.4, F.L, H, 'stucco_white');
    gateIn(E, F, m, GATE + 0.8, H, b);
    if (!D.fittings) return;
    const hw = Math.max(0.5, lot.frontage / 2 - 2.5), hd = Math.max(0.5, lot.depth / 2 - 2.5);
    // pavilion at the back: 5 by 4.5, walls 3.4, a pyramid roof, a door facing the gate
    const pc = at(0, hd * 0.55), py = H(pc[0], pc[1]) + LIFT;
    if (hw > 4 && hd > 4) {
      const f = frameOf([pc[0], pc[1]], ax, ay);
      E.solid = true;
      fbox(E, f, -2.5, 2.5, -2.25, 2.25, py - 0.8, py + 3.4, 'stucco_ochre', 'fblr');
      fbox(E, f, -2.7, 2.7, -2.45, 2.45, py + 3.4, py + 3.55, 'travertine', 'fblrt');
      const a = [f.P(-2.7, -2.45, py + 3.55), f.P(2.7, -2.45, py + 3.55), f.P(2.7, 2.45, py + 3.55), f.P(-2.7, 2.45, py + 3.55)], top = f.P(0, 0, py + 5.4);
      for (let k = 0; k < 4; k++) { const p = a[k], q = a[(k + 1) % 4], mm = [(p[0] + q[0]) / 2 - top[0], (p[2] + q[2]) / 2 - top[2]]; E.tri(p, q, top, [mm[0], 0.5, mm[1]], 'tile'); }
      // the door on the side that faces the lot's front, dark
      E.quad(f.P(-0.6, -2.26, py), f.P(0.6, -2.26, py), f.P(0.6, -2.26, py + 2.5), f.P(-0.6, -2.26, py + 2.5), f.nY, 'shadow');
    }
    // a pool in the middle and trees round the edge
    const pcn = at(0, -hd * 0.1), gy = H(pcn[0], pcn[1]) + LIFT;
    if (hw > 3 && hd > 3) {
      const f = frameOf(pcn, ax, ay);
      E.solid = true;
      const pw = Math.min(3, hw * 0.5), pd = Math.min(2, hd * 0.3);
      fbox(E, f, -pw - 0.3, pw + 0.3, -pd - 0.3, pd + 0.3, gy - 0.3, gy + 0.3, 'travertine', 'fblr');
      E.quad(f.P(-pw, -pd, gy + 0.22), f.P(pw, -pd, gy + 0.22), f.P(pw, pd, gy + 0.22), f.P(-pw, pd, gy + 0.22), [0, 1, 0], 'water');
    }
    const n = Math.max(3, Math.min(10, Math.round((hw * hd) / 40)));
    for (let k = 0; k < n; k++) {
      const p = at((r() * 2 - 1) * hw, (r() * 2 - 1) * hd);
      if (Math.hypot(p[0] - pcn[0], p[1] - pcn[1]) < 3.5 || Math.hypot(p[0] - pc[0], p[1] - pc[1]) < 4.2) continue;
      E.solid = false;
      const kind = r() < 0.45 ? 'cypress' : 'round';
      tree(E, p[0], p[1], H(p[0], p[1]) + LIFT, kind, 0.8 + r() * 0.5, kind === 'cypress' ? 'foliage_cypress' : ['foliage_olive', 'foliage_plane', 'foliage_laurel'][Math.floor(r() * 3)]);
    }
    E.solid = true;
  }

  // ------------------------------------------------------------------ yards and vacant lots
  /** Walls round a yard quad, stepping with the ground bay by bay, open by a gate onto a street or lane. */
  function yard(E, b, terrain, D, ring) {
    const H = (x, z) => terrain.heightAt(x, z);
    const sg = Math.sign(signedArea(ring)) || 1;
    const key = b.wallKey || (b.vacant ? 'tufa' : b.groundKey === 'daub' ? 'plaster_grey' : b.groundKey);
    E.solid = true;
    let gate = false;
    // edges 1, 2, 3 (edge 0 is the back of the front wing)
    for (const k of [1, 2, 3]) {
      const a = ring[k], c = ring[(k + 1) % 4], L = dist(a, c);
      if (L < 0.5) continue;
      const o = outward(a, c, sg);
      const res = classify(b.res || { classAt: () => 0, at: () => null, ground: () => 0 }, a, c, o, b.lot);
      const opens = res.kind === 'street' && !gate;
      const n = Math.max(1, Math.round(L / BAY));
      const F = faceOf(a, c, o, -1e9);
      for (let i = 0; i < n; i++) {
        let x0 = (i * F.L) / n, x1 = ((i + 1) * F.L) / n;
        if (opens && i === Math.floor(n / 2)) {
          const m = (x0 + x1) / 2;
          if (x1 - x0 > GATE + 1) { wallSeg(E, F, x0, m - GATE / 2, H, key); wallSeg(E, F, m + GATE / 2, x1, H, key); gateIn(E, F, m, GATE, H, b); gate = true; continue; }
        }
        wallSeg(E, F, x0, x1, H, key);
      }
    }
    // what stands in it (K09, Yards); a trade workshop and a dock shed keep their own stacks below
    if (D.yard && D.fittings && !(b.lot.trade && (b.type === 'workshop' || b.type === 'dock_shed')) && (!b.vacant || b.vacant === 'garden')) yardLife(E, b, terrain, D, ring);
    // a trade workshop's yard: sheds, an oven, stacks
    if ((b.type === 'dock_shed' || (b.type === 'workshop' && b.lot.trade)) && D.fittings) {
      const r = rng(h2(b.seed, 77, 1));
      const c = Rome.geom.centroid(ring);
      const ax = dirOf(ring[0], ring[1]), ay = [ax[1], -ax[0]];
      const props = TRADE_PROPS[b.lot.trade] || ['oven', 'wood_pile', 'sack_heap', 'beam_stack', 'barrel_pile', 'stone_pile', 'cart'];
      const span = Math.min(dist(ring[0], ring[1]), dist(ring[1], ring[2])) / 2 - 1.5;
      for (let k = 0; k < 3 && span > 0.5; k++) {
        const u = (r() * 2 - 1) * span, v = (r() * 2 - 1) * span;
        const p = [c[0] + ax[0] * u + ay[0] * v, c[1] + ax[1] * u + ay[1] * v];
        E.solid = false;
        const prop = props[Math.floor(r() * props.length)];
        E.model(K28, prop, [p[0], H(p[0], p[1]) + LIFT - 0.02, p[1]], ax, ay, [1, 1, 1], false);
        if (prop === 'oven') E.smoke(p[0], H(p[0], p[1]) + LIFT + 1.8, p[1], 'kiln');
      }
      E.solid = true;
    }
  }

  // ------------------------------------------------------------------ what fills a yard (K09, Yards)
  const K09C = 'K09c_yard_life', V01 = 'V01_vegetation', K22 = 'K22_pocket_square';
  /** Parts a yard is filled from: [model, part, half length along +X, half depth along +Y, solid, wall-backed]. */
  const YARD_PART = {
    veg_bed: [K09C, 'veg_bed', 1.5, 0.6, false], herb_bed: [K09C, 'herb_bed', 0.6, 0.6, false],
    vine_pergola: [K09C, 'vine_pergola', 1.6, 1.3, true], coop: [K09C, 'coop', 0.9, 1.1, true], sty: [K09C, 'sty', 1.3, 1.0, true],
    stable: [K09C, 'stable', 1.95, 1.3, true, true], hearth: [K09C, 'hearth', 0.5, 0.4, true], dung_heap: [K09C, 'dung_heap', 0.7, 0.5, false],
    latrine: [K09C, 'latrine', 0.6, 0.6, true, true], water_jars: [K09C, 'water_jars', 0.6, 0.5, false], loom: [K09C, 'loom', 0.9, 0.35, false, true],
    washline: ['js', 'washline', 1.5, 0.15, false], drying_rack: ['js', 'drying_rack', 1.3, 0.3, false], dye_vats: ['js', 'dye_vats', 1.2, 0.5, false],
    statue: [K09C, 'statue', 0.35, 0.35, true], well: [K09B, 'cistern_head', 0.45, 0.45, true],
    oven: [K28, 'oven', 0.9, 0.9, true], wood_pile: [K28, 'wood_pile', 1.3, 0.6, false], cart: [K28, 'cart', 1.3, 0.6, false],
    trough: [K28, 'trough', 1.1, 0.4, false], beast: [K28, 'beast', 1.1, 0.4, false], beam_stack: [K28, 'beam_stack', 0.7, 0.7, false],
    dolium: [K19, 'dolium', 0.5, 0.5, true], amphorae: [K19, 'amphora_group', 1.0, 0.5, false, true], barrels: [K19, 'barrels', 0.9, 0.6, false, true],
    bench: [K19, 'bench_0200', 1.0, 0.3, true, true], hedge: [V01, 'box_hedge_0200', 1.0, 0.3, false], box_ball: [V01, 'box_ball', 0.4, 0.4, false],
    myrtle: [V01, 'myrtle', 0.6, 0.6, false], fig: [K22, 'tree_fig', 1.6, 1.6, false], olive: [V01, 'olive_b', 1.8, 1.8, false],
  };
  /**
   * What each kind of yard holds, nearest the house first (the near band: water, cooking, work) then the far band
   * (gardens and animals). Each entry: [part, chance, count]; chances by tier are scaled below. `yard: 1` keeps only
   * the entries marked big (gardens, the well, pens).
   */
  const YARD_KINDS = {
    house: { near: [['washline', 0.4], ['well', 0.6], ['water_jars', 0.7], ['hearth', 0.45], ['bench', 0.35], ['latrine', 0.3], ['loom', 0.15], ['wood_pile', 0.4]],
      far: [['veg_bed', 0.9, 3], ['herb_bed', 0.5], ['vine_pergola', 0.35], ['fig', 0.3], ['coop', 0.5], ['sty', 0.25], ['dung_heap', 0.35]] },
    work: { near: [['drying_rack', 0.5], ['dye_vats', 0.25], ['washline', 0.3], ['oven', 0.7], ['dolium', 0.7, 2], ['amphorae', 0.6], ['barrels', 0.4], ['water_jars', 0.5], ['loom', 0.25]],
      far: [['wood_pile', 0.8, 2], ['beam_stack', 0.5], ['cart', 0.6], ['trough', 0.5], ['beast', 0.5], ['dung_heap', 0.4], ['veg_bed', 0.4]] },
    court: { near: [['washline', 0.3], ['water_jars', 0.8], ['latrine', 0.5], ['hearth', 0.4], ['bench', 0.5], ['wood_pile', 0.4]],
      far: [['herb_bed', 0.4], ['coop', 0.3], ['dung_heap', 0.25], ['vine_pergola', 0.3]] },
    plot: { near: [['well', 0.5], ['water_jars', 0.4]], far: [['veg_bed', 1, 6], ['herb_bed', 0.6, 2], ['vine_pergola', 0.4], ['fig', 0.5], ['olive', 0.3]] },
  };
  const YARD_BIG = { veg_bed: 1, herb_bed: 1, well: 1, vine_pergola: 1, sty: 1, stable: 1, oven: 1, fig: 1, olive: 1, hedge: 1, statue: 1 };
  const YARD_MESS = { dung_heap: 2.2, sty: 1.8, coop: 1.4, wood_pile: 1.5, cart: 1.3, beast: 1.3, vine_pergola: 0.4, herb_bed: 0.6, fig: 0.7, bench: 0.6 };
  const YARD_TIDY = { dung_heap: 0, sty: 0.2, coop: 0.6, wood_pile: 0.6, cart: 0.5, vine_pergola: 1.8, herb_bed: 1.6, fig: 1.6, bench: 1.6, well: 1.3 };

  /**
   * Fills a walled yard or court laid out in rows along its walls: a path down the middle from the house (left clear),
   * a near band by the house (water, cooking, work) and a far band (kitchen garden and animals), or a peristyle
   * garden (hedges round beds, shrubs, a statue at the end of the path) in a good house. `ring` is the yard quad with
   * edge 0 against the house.
   */
  function yardLife(E, b, terrain, D, ring) {
    const H = (x, z) => terrain.heightAt(x, z);
    const lot = b.lot;
    const r = rng(h2(b.seed, 61, 4));
    const L0 = dist(ring[0], ring[1]);
    if (L0 < 3) return;
    const ax = dirOf(ring[0], ring[1]);
    const sg = Math.sign(signedArea(ring)) || 1;
    const o0 = outward(ring[0], ring[1], sg), av = [-o0[0], -o0[1]]; // into the yard
    const depth = Math.min(segDist(ring[2][0], ring[2][1], ring[0], ring[1]), segDist(ring[3][0], ring[3][1], ring[0], ring[1]));
    // how far along u the yard reaches at depth v (its sides may slope): the narrower of the two ends
    const inset = 0.8;
    const uAt = (v) => {
      const p = [ring[0][0] + av[0] * v, ring[0][1] + av[1] * v];
      const cut = (a, c) => { const q = meet(p, ax, a, [c[0] - a[0], c[1] - a[1]]); return q ? (q[0] - ring[0][0]) * ax[0] + (q[1] - ring[0][1]) * ax[1] : null; };
      const u0 = cut(ring[3], ring[0]), u1 = cut(ring[1], ring[2]);
      return [(u0 === null ? 0 : u0) + inset, (u1 === null ? L0 : u1) - inset];
    };
    const V0 = 0.7, V1 = depth - inset;
    if (V1 - V0 < 1.2) return;
    const zone = b.res && b.res.zones && b.res.zones[0];
    const density = zone && zone.density, mix = zone && zone.mix;
    const W = (u, v) => [ring[0][0] + ax[0] * u + av[0] * v, ring[0][1] + ax[1] * u + av[1] * v];
    const put = (key, u, v, along, out) => {
      const def = YARD_PART[key];
      const p = W(u, v);
      const a = along || ax, ay = [a[1], -a[0]];
      if (def[0] === 'js') {
        // generated props stay below the eaves of their own building (a rack on a hillside yard must not stand over a low roof)
        const top = b.wings && b.wings.length ? Math.max(...b.wings.map((w2) => w2.eaves || 0)) : Infinity;
        const gy = H(p[0], p[1]) + LIFT - 0.02;
        if (gy + 2.2 <= top) SL.yardProp(E, def[1], p, a, ay, gy, r, H, b.tier);
        return;
      }
      E.solid = !!def[4];
      E.model(def[0], def[1], [p[0], H(p[0], p[1]) + LIFT - 0.02, p[1]], a, ay, [1, 1, 1], !!def[4]);
      if ((key === 'coop' || key === 'beast') && E.spot) E.spot({ t: key, x: p[0], y: H(p[0], p[1]) + LIFT, z: p[1] }); // its animals are heard (ecs/systems/audio.js)
      void out;
    };
    const peristyle = density === 'patrician' || b.type === 'domus' || b.type === 'domus_grand' || (b.tier === 'well kept' && lot.type === 'house' && r() < 0.4);
    const mid = (uAt(V0)[0] + uAt(V0)[1]) / 2;
    const PATH = 0.9;
    E.solid = false;
    if (peristyle) {
      // a path on the axis, hedged beds either side, shrubs at the corners, a statue at the far end
      const pv0 = V0, pv1 = V1;
      const p0 = W(mid - PATH, pv0), p1 = W(mid + PATH, pv0), p2 = W(mid + PATH, pv1), p3 = W(mid - PATH, pv1);
      const y = (p) => [p[0], H(p[0], p[1]) + LIFT + 0.04, p[1]];
      E.solid = true;
      E.quad(y(p0), y(p1), y(p2), y(p3), [0, 1, 0], 'footpath');
      E.solid = false;
      if (D.yard >= 1 && V1 - V0 > 3) put('statue', mid, V1 - 0.6);
      for (const side of [-1, 1]) {
        for (let v = V0 + 0.6; v + 1.4 < V1 - 0.6; v += 2.8) {
          const [ua, ub] = uAt(v + 0.7);
          const uin = side < 0 ? ua + 0.3 : mid + PATH + 0.5, uout = side < 0 ? mid - PATH - 0.5 : ub - 0.3;
          if (uout - uin < 1.4) continue;
          const uc = (uin + uout) / 2;
          // a bed with a hedge along the path side
          put('herb_bed', uc, v + 0.7);
          if (uout - uin > 2.6) { put('herb_bed', uc - 1.3 * Math.sign(uc - mid), v + 0.7); }
          if (D.yard >= 2) put('hedge', side < 0 ? uout - 0.35 : uin + 0.35, v + 0.7, av);
          if (D.yard >= 2 && r() < 0.5) put(r() < 0.5 ? 'box_ball' : 'myrtle', side < 0 ? uin + 0.2 : uout - 0.2, v + 1.9);
        }
      }
      if (D.yard >= 2 && V1 - V0 > 8 && r() < 0.6) { const [ua, ub] = uAt(V1 - 2); put(r() < 0.5 ? 'fig' : 'olive', r() < 0.5 ? ua + 1.8 : ub - 1.8, V1 - 2); }
    } else {
      const kind = b.vacant === 'garden' ? 'plot' : (b.court && ring === b.court) || b.central ? 'court' : b.type === 'workshop' || mix === 'trades' && r() < 0.5 ? 'work' : 'house';
      const T = YARD_KINDS[kind];
      const mess = b.tier === 'shabby' ? YARD_MESS : b.tier === 'well kept' ? YARD_TIDY : null;
      const lifeK = Math.min(1.5, lot.life || 1);
      const want = (list) => {
        const out = [];
        for (const [key, chance, count] of list) {
          if (D.yard < 2 && !YARD_BIG[key]) continue;
          const c = chance * (mess && mess[key] !== undefined ? mess[key] : 1) * (YARD_BIG[key] ? 1 : lifeK);
          for (let n = 0; n < (count || 1); n++) if (r() < c) out.push(key);
        }
        return out;
      };
      // the near band by the house, then the far band, then rows of the yard's filler until it is full; each side of
      // the path is packed in rows across its width, from the house outward
      const items = want(T.near).concat(want(T.far));
      const filler = kind === 'work' ? ['wood_pile', 'beam_stack', 'dolium', 'cart'] : kind === 'court' ? [] :
        b.tier === 'shabby' ? ['veg_bed', 'dung_heap', 'wood_pile', 'veg_bed', 'coop'] : ['veg_bed', 'veg_bed', 'herb_bed'];
      const sides = [0, 1].map((si) => ({ si, v: V0, u: null, h: 0, full: false }));
      const place = (key) => {
        const def = YARD_PART[key];
        for (const s2 of r() < 0.5 ? [sides[0], sides[1]] : [sides[1], sides[0]]) {
          if (s2.full) continue;
          for (let tries = 0; tries < 2; tries++) {
            const [ua, ub] = uAt(s2.v + 1.5);
            const uin = s2.si === 0 ? ua : mid + PATH, uout = s2.si === 0 ? mid - PATH : ub;
            if (s2.u === null) s2.u = uin;
            let along = ax, hl = def[2], hd = def[3];
            if (2 * hl > uout - uin && 2 * hd <= uout - uin) { along = av; const t = hl; hl = hd; hd = t; }
            if (s2.u + 2 * hl > uout) {
              // the row is full: start the next one
              if (s2.u === uin) break;
              s2.v += s2.h + 0.5; s2.u = null; s2.h = 0;
              if (s2.v + 1 > V1) { s2.full = true; break; }
              continue;
            }
            if (s2.v + 2 * hd > V1) { if (s2.u === uin) s2.full = true; break; }
            put(key, s2.u + hl, s2.v + hd, along);
            s2.u += 2 * hl + 0.4; s2.h = Math.max(s2.h, 2 * hd);
            return true;
          }
        }
        return false;
      };
      for (const key of items) place(key);
      if (D.yard >= 2 || kind === 'plot') {
        for (let n = 0; n < 40 && filler.length && !(sides[0].full && sides[1].full); n++) {
          const key = filler[Math.floor(r() * filler.length)];
          if (D.yard < 2 && !YARD_BIG[key]) continue;
          if (!place(key) && sides[0].full && sides[1].full) break;
        }
      }
      // a beast stands in a stable if there is one
    }
    // a household shrine on the left wall, facing into the yard
    if (D.yard >= 2 && !b.vacant && r() < 0.5 && V1 - V0 > 2.5) {
      const v = V0 + 0.5 + r() * Math.min(3, V1 - V0 - 1.5);
      const [ua] = uAt(v);
      const p = W(ua - inset + YARD_WALL[1] + 0.02, v);
      const out = ax, along = [-out[1], out[0]];
      E.solid = false;
      E.model(K09C, 'lararium', [p[0], H(p[0], p[1]), p[1]], along, out, [1, 1, 1], false);
    }
    E.solid = true;
  }

  /** One bay of yard wall on face F from x0 to x1: YARD_WALL high over the ground at its middle, thick inward. */
  function wallSeg(E, F, x0, x1, H, key) {
    if (x1 - x0 < 0.2) return;
    const pa = F.P(x0, 0, 0), pb = F.P(x1, 0, 0), pm = F.P((x0 + x1) / 2, 0, 0);
    const base = Math.min(H(pa[0], pa[2]), H(pb[0], pb[2])) - 0.3, top = H(pm[0], pm[2]) + YARD_WALL[0];
    const G = { S: F.S, e: F.e, o: F.o, n: F.n, P: (x, y, o) => { const q = F.P(x, y, o); q.length = 3; if (y < base + 0.5) q[3] = FOOT_AO; return q; } };
    box(E, G, x0, x1, -YARD_WALL[1], 0, base, top, key, 'fblrt');
  }

  /** The gate in the gap `w` wide round x of a yard wall on face F. Those of gardens are shut; where people work they stand open by day. */
  function gateIn(E, F, x, w, H, b) {
    const p = F.P(x, 0, -YARD_WALL[1] / 2), green = b.vacant === 'hortus' || b.vacant === 'garden', work = (b.vacant && !green) || b.type === 'workshop' || b.type === 'dock_shed';
    E.door(F, x, H(p[0], p[2]), -YARD_WALL[1] / 2, w, YARD_WALL[0] - 0.15, { of: green ? 'the garden' : 'the yard', style: green ? 'garden' : 'timber', leaves: w > 1.5 ? 2 : 1, day: !!work });
  }

  /** A vacant lot (S14, Use): a building site or a burnt-out house (world/worksites.js), a walled garden or a timber yard. */
  function drawVacant(E, b, terrain, D) {
    if (b.vacant === 'hortus') { E.owner = b.lot.id; return drawHortus(E, b, terrain, D); }
    if (b.vacant === 'site' || b.vacant === 'burnt') { E.owner = b.lot.id; return Rome.worksites.draw(E, b, terrain, D, kit); }
    const H = (x, z) => terrain.heightAt(x, z);
    const lot = b.lot, ring = lot.ring;
    E.owner = lot.id;
    E.solid = true;
    const r = rng(h2(b.seed, 13, 2));
    const c = lot.centre;
    const ax = dirOf(ring[0], ring[1]), ay = [-lot.sides[0][0], -lot.sides[0][1]];
    const at = (u, v) => [c[0] + ax[0] * u - ay[0] * v, c[1] + ax[1] * u - ay[1] * v];
    if (b.vacant === 'garden' || b.vacant === 'yard' || STACK_PROPS[b.vacant]) {
      yard(E, Object.assign({}, b, { groundKey: 'tufa', vacant: b.vacant }), terrain, D, ring);
      // the front of a walled plot too
      const sg = Math.sign(signedArea(ring)) || 1, o = outward(ring[0], ring[1], sg), F = faceOf(ring[0], ring[1], o, -1e9);
      const m = F.L / 2;
      wallSeg(E, F, 0, m - GATE / 2, H, 'tufa'); wallSeg(E, F, m + GATE / 2, F.L, H, 'tufa');
      gateIn(E, F, m, GATE, H, b);
    }
    if (!D.fittings) return;
    const span = Math.max(0.5, Math.min(lot.frontage, lot.depth) / 2 - 2);
    if (STACK_PROPS[b.vacant]) {
      const parts = STACK_PROPS[b.vacant], n = Math.max(3, Math.min(9, Math.round((lot.frontage * lot.depth) / 70)));
      for (let k = 0; k < n; k++) {
        const p = at((r() * 2 - 1) * span, (r() * 2 - 1) * span);
        E.solid = false;
        if (b.vacant === 'vats' && k % 2 === 0) E.model(K19, 'dolium', [p[0], H(p[0], p[1]) + LIFT, p[1]], ax, ay, [1, 1, 1], false);
        else {
          const prop = parts[Math.floor(r() * parts.length)];
          E.model(K28, prop, [p[0], H(p[0], p[1]) + LIFT - 0.02, p[1]], ax, ay, [1, 1, 1], false);
          if (prop === 'oven') E.smoke(p[0], H(p[0], p[1]) + LIFT + 1.8, p[1], 'kiln');
        }
      }
    } else if (b.vacant === 'yard') {
      const parts = ['beam_stack', 'wood_pile', 'plank_stack'];
      for (let k = 0; k < 4; k++) { const p = at((r() * 2 - 1) * span, (r() * 2 - 1) * span); E.solid = false; E.model(K28, parts[Math.floor(r() * 3)], [p[0], H(p[0], p[1]) + LIFT - 0.02, p[1]], ax, ay, [1, 1, 1], false); }
    }
    E.solid = true;
  }

  // ------------------------------------------------------------------ the block ground layer
  /**
   * The floor of a quarter's ground at cell (i, j) of its grid, 1 m: { key, owner, lane } or null where it has none.
   * `drawGround` lays it, and world/groundcover.js reads it for the picture of the ground the shader blends.
   */
  function floorAt(res, zoneId, i, j) {
    const code = res.groundCell(i, j);
    if (code < 1 || code > 5) return null;
    const zone = res.zones && res.zones[0];
    const central = !!zone && (zone.density === 'central' || zone.density === 'monumental'); // K34, K37: every lane, court and yard paved
    const garden = !!zone && zone.density === 'patrician'; // the open ground between great houses is planted
    if (code === 1) { const ln = res.lanes[res.laneCell(i, j)]; return { key: 'trampled', owner: ln.id, lane: ln }; }
    if (code === 3) { const ct = res.courts[res.courtCell(i, j)]; return { key: garden ? 'pasture' : ct.seed & 1 ? 'cocciopesto' : central ? 'basalt_wear' : 'trampled', owner: ct.id }; }
    if (code === 2) {
      const lot = res.lots[res.lotIndexCell(i, j)];
      let key = central ? 'cocciopesto' : 'trampled';
      if (lot.type === 'vacant') key = lot.vacant === 'garden' || lot.vacant === 'hortus' ? 'ground' : 'trampled';
      else if (lot.type === 'horreum') key = 'basalt_wear';
      else if (lot.type === 'court_insula') key = lot.quality > 0.5 ? 'basalt_wear' : 'cocciopesto';
      else if (lot.type === 'domus' || lot.type === 'domus_grand') key = 'cocciopesto';
      return { key, owner: lot.type === 'vacant' ? lot.id : zoneId };
    }
    return { key: garden && code === 4 ? 'pasture' : central ? 'basalt_wear' : 'trampled', owner: zoneId };
  }

  /**
   * Floors of a chunk's share of the quarter (S14, Ground): 2 m cells laid LIFT over the drawn ground, cut to what the
   * terrain leaves uncovered (so they meet kerbs and walls exactly), single metres where kinds meet or the zone ends,
   * a skirt where the zone ends on open ground. A lane, and the earth beside it, is one floor whose corners say where in the lane
   * they are; its surface is drawn by the shader (world/lanes.js).
   * Seen from afar (`D.flat`, `D.far`) the cells of one floor are laid together in rectangles of up to MERGE cells a side:
   * cell by cell the open ground was a quarter of all the triangles in view. At mid distance only whole cells outside the lanes
   * are, so the picture stays the same; far away all are, without skirts, a lane in shorter ones for its corners' sake.
   */
  function drawGround(E, piece, terrain, res, D) {
    const g = res.grid;
    const Hm = terrain.meshHeightAt ? (x, z) => terrain.meshHeightAt(x, z) : (x, z) => terrain.heightAt(x, z);
    const zoneId = piece.record.id;
    const floorOf = (i, j) => floorAt(res, zoneId, i, j);
    const corner = new Map();
    const Hc = (x, z) => {
      const k = x * 100003 + z;
      let v = corner.get(k);
      if (v === undefined) { v = Hm(x, z) + LIFT; corner.set(k, v); }
      return v;
    };
    const far = !!(D && D.far), wide = D && (D.far || D.flat) ? new Map() : null; // the cells to lay together, by place
    const laneAt = (f, x, z) => (f.key === 'trampled' ? f.lane || field.lane(x, z) : null);
    const cell = (x0, z0, w, h, f) => {
      const x1 = x0 + w, z1 = z0 + h, q = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
      E.owner = f.owner;
      const ln = laneAt(f, x0 + w / 2, z0 + h / 2);
      E.mark = ln ? Rome.schema.LANE_GROUND : Rome.schema.PAINTABLE;
      const tell = (p) => { if (ln) { const c = field.corner(ln, p[0], p[2]); p.push(c[0], 0, c[1], c[2]); } return p; };
      const left = terrain.uncovered ? terrain.uncovered(q) : [q];
      const whole = left.length === 1 && left[0] === q;
      let parts = null, flat = whole && Math.abs(Hc(x0, z0) + Hc(x1, z1) - Hc(x1, z0) - Hc(x0, z1)) < 0.02; // four corners in one plane
      if (flat && (w > 2 || h > 2) && terrain.drape) { // and so is the ground between them
        const y = Hc(x0, z0) - LIFT, dx = (Hc(x1, z0) - LIFT - y) / w, dz = (Hc(x0, z1) - LIFT - y) / h, off = far ? 0.06 : 0.02;
        parts = terrain.drape(q);
        flat = parts.every((v) => v.every((p) => Math.abs(Hm(p[0], p[1]) - y - (p[0] - x0) * dx - (p[1] - z0) * dz) < off));
      }
      if (flat || (whole && !terrain.drape)) {
        const [a, b, c, d] = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map((p) => tell([p[0], Hc(p[0], p[1]), p[1]]));
        E.tri(a, c, b, [0, 1, 0], f.key); E.tri(b, c, d, [0, 1, 0], f.key);
        return;
      }
      // on twisted ground a piece is cut along the edges of the drawn ground's triangles (Terrain.drape), so that it lies
      // parallel to them and the ground never shows through it
      if (!parts) parts = terrain.drape ? left.flatMap((pc) => terrain.drape(pc)) : left;
      for (const piece2 of parts) {
        const v = piece2.map((p) => tell([p[0], Hm(p[0], p[1]) + LIFT, p[1]]));
        for (let k = 1; k < v.length - 1; k++) {
          const a = v[0], b = v[k], c = v[k + 1];
          // the clipping can repeat a point: skip the slivers it leaves
          if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) < 1e-4) continue;
          E.tri(a, b, c, [0, 1, 0], f.key);
        }
      }
    };
    const natural = (i, j) => res.groundCell(i, j) === 0 && !res.occupiedCell(i, j);
    const skirt = (i, j, x0, z0) => {
      const f = floorOf(i, j);
      const side = (ni, nj, ax, az, bx, bz) => {
        if (!natural(ni, nj)) return;
        const a = [ax, Hc(ax, az), az], b = [bx, Hc(bx, bz), bz];
        const n = [ni - i, 0, nj - j];
        E.mark = Rome.schema.PAINTABLE;
        E.quad(a, b, [bx, b[1] - LIFT - SKIRT, bz], [ax, a[1] - LIFT - SKIRT, az], n, f.key);
      };
      side(i, j - 1, x0, z0, x0 + 1, z0); side(i, j + 1, x0, z0 + 1, x0 + 1, z0 + 1);
      side(i - 1, j, x0, z0, x0, z0 + 1); side(i + 1, j, x0 + 1, z0, x0 + 1, z0 + 1);
    };
    E.solid = true;
    const cells = piece.items.find((it) => it.t === 'g');
    if (!cells) return;
    const L = cells.cells, S = 2, box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < L.length; k += 2) { box[0] = Math.min(box[0], L[k] * S); box[1] = Math.min(box[1], L[k + 1] * S); box[2] = Math.max(box[2], L[k] * S + S); box[3] = Math.max(box[3], L[k + 1] * S + S); }
    const field = Rome.lanes.field(res, box);
    for (let k = 0; k < L.length; k += 2) {
      const I = L[k], J = L[k + 1];
      const x0 = I * 2, z0 = J * 2;
      const subs = [];
      for (let b2 = 0; b2 < 2; b2++) for (let a = 0; a < 2; a++) subs.push([x0 + a - g.i0, z0 + b2 - g.j0, x0 + a, z0 + b2]);
      const fs = subs.map((s) => floorOf(s[0], s[1]));
      const same = fs.every((f) => f && f.key === fs[0].key && f.owner === fs[0].owner && f.lane === fs[0].lane);
      const f = far ? fs.find(Boolean) : fs[0];
      if (wide && (far ? f : same && !laneAt(f, x0 + 1, z0 + 1))) wide.set(I * 65536 + J, { I, J, f, done: false });
      else if (same) cell(x0, z0, 2, 2, f);
      else subs.forEach((s, q) => { if (fs[q]) cell(s[2], s[3], 1, 1, fs[q]); });
      if (!far) subs.forEach((s, q) => { if (fs[q]) skirt(s[0], s[1], s[2], s[3]); });
    }
    if (wide) for (const c of wide.values()) {
      if (c.done) continue;
      const most = c.f.lane ? MERGE_LANE : MERGE;
      const joins = (I, J) => { const o = wide.get(I * 65536 + J); return !!o && !o.done && o.f.key === c.f.key && o.f.owner === c.f.owner; };
      const row = (J, w) => { for (let a = 0; a < w; a++) if (!joins(c.I + a, J)) return false; return true; };
      let w = 1, h = 1;
      while (w < most && joins(c.I + w, c.J)) w++;
      while (h < most && row(c.J + h, w)) h++;
      for (let b2 = 0; b2 < h; b2++) for (let a = 0; a < w; a++) wide.get((c.I + a) * 65536 + c.J + b2).done = true;
      cell(c.I * 2, c.J * 2, w * 2, h * 2, c.f);
    }
    E.mark = 0;
  }

  /** Item 3: a washing line across an alley or a lane (world/washing.js), from window to window above the first floor or higher, seldom level. */
  function drawLaundry(E, it, terrain) {
    const H = (x, z) => terrain.meshHeightAt ? terrain.meshHeightAt(x, z) : terrain.heightAt(x, z);
    const ax = [it.n[0] * 1, it.n[1] * 1];
    const r = rng(h2(Math.round(it.p[0] * 10) + 65536, Math.round(it.p[1] * 10) + 65536, 701)), up = Math.floor(r() * Math.min(3, it.hi - 1)); // how many floors above the first
    const y = Math.max(H(it.p[0], it.p[1]), H(it.p[0] + ax[0] * it.span, it.p[1] + ax[1] * it.span)) + 4.9 + r() * 0.6 + up * 3.2, rise = (r() - 0.5) * 0.7;
    E.owner = it.owner;
    Rome.washing.line(E, SL.frameCtx(it.p, ax, [-ax[1], ax[0]]), 0, it.span, 0, y - rise / 2, r, { tier: it.tier, rise });
  }

  /** The bare plot of a building that was cleared away by hand (world/massing.js `weeded`): the ground was cut under its wings and its court. */
  function drawPlot(E, b, terrain) {
    const H = (x, z) => (terrain.meshHeightAt ? terrain.meshHeightAt(x, z) : terrain.heightAt(x, z));
    E.owner = b.id;
    E.solid = false;
    E.mark = Rome.schema.PAINTABLE;
    for (const ring of (b.wings || []).map((w) => w.ring).concat([b.court, b.platform])) {
      if (!ring || ring.length < 3) continue;
      for (const q of terrain.drape ? terrain.drape(ring) : [ring]) {
        for (let i = 1; i < q.length - 1; i++) E.tri(...[q[0], q[i], q[i + 1]].map((p) => [p[0], H(p[0], p[1]), p[1]]), [0, 1, 0], 'trampled');
      }
    }
    E.mark = 0;
    E.solid = true;
  }

  // ------------------------------------------------------------------ draw
  /**
   * Draws one chunk's piece: its buildings, vacant lots, floors and drains, at detail `mb.detail` ('near' unless the
   * caller says 'mid' or 'far'). Over CAP triangles the drop order of S14 is followed, one step at a time.
   */
  function draw(mb, piece, terrain, surf, grade) {
    const steps = drawSteps(mb, piece, terrain, surf, grade);
    while (!steps.next().done);
  }

  /** `draw` some houses at a time (a full quarter takes several frames' time): a generator, run by massing.js while the city streams in. */
  function* drawSteps(mb, piece, terrain, surf, grade) {
    const lod = mb.detail || piece.detail || 'near', near = lod === 'near', known = near && piece.fits && piece.fits.sig === piece.sig;
    let E = null, level = known ? piece.fits.level : 0; // the level that was found to fit last time
    for (; level <= LAST; level++) {
      const D = detailOf(level, lod);
      D.leafy = near && !!mb.crown && !!Rome.leaves && Rome.leaves.on;
      E = yield* buildSteps(piece, terrain, D, near && level < LAST ? CAP : Infinity);
      if (E) break;
    }
    if (near) piece.fits = { sig: piece.sig, level };
    piece.triangles = E.count;
    yield;
    yield* E.flushSteps(mb, surf, grade);
  }

  function build(piece, terrain, D) {
    const steps = buildSteps(piece, terrain, D, Infinity);
    let r;
    do r = steps.next(); while (!r.done);
    return r.value;
  }

  /** What `piece` is made of at detail `D`: a generator that returns an Emit, or null as soon as it is more than `cap` triangles. */
  function* buildSteps(piece, terrain, D, cap) {
    const E = new Emit();
    E.leafy = !!D.leafy;
    const res = piece.res;
    let last = 0;
    for (const it of piece.items) {
      if (E.count > cap) return null;
      if (E.count - last > STEP) { last = E.count; yield; }
      if (it.t === 'b') {
        it.b.res = res;
        E.repair = Rome.schema.REPAIR[it.b.mon ? 'well kept' : it.b.tier] || 0;
        (it.b.mon ? Rome.monumental.draw : drawBuilding)(E, it.b, terrain, D);
        E.repair = E.tint = E.btint = 0;
        E.stain = null;
      }
      else if (it.t === 'l') { if (D.life && !D.far) drawLaundry(E, it, terrain); }
      else if (it.t === 'v') { it.b.res = res; drawVacant(E, it.b, terrain, D); }
      else if (it.t === 'a') { if (!D.far) Rome.lanes.drawArch(E, it, terrain); }
      else if (it.t === 'x') drawPlot(E, it.b, terrain);
      else if (it.t === 'o') { E.owner = it.owner; E.solid = false; tree(E, it.p[0], it.p[1], terrain.heightAt(it.p[0], it.p[1]) + LIFT, it.kind, it.size, it.key); E.solid = true; }
    }
    if (res && E.count <= cap) { yield; drawGround(E, piece, terrain, res, D); }
    return E.count > cap ? null : E;
  }

  /** Triangles a piece would take at each level of the drop order (0 everything ... LAST mid detail), for tuning. */
  function measure(piece, terrain) {
    const out = [];
    for (let level = 0; level <= LAST; level++) out.push(build(piece, terrain, detailOf(level, 'near')).count);
    return out;
  }

  /** What world/monumental.js (K38) builds with. */
  const kit = { brickOf, tileOf, PITCH, OVERHANG, WRITTEN, faceOf, rect, panel, reveal, room, box, steps, walkSteps, passage, roof, yard, frameOf, fbox, column, wingDepth, roomsOf, quadsMeet, ROOM_LEAST, classify, outward, offsetRing, quadWidth, h2, rng, pick, dist, lerp2 };
  Rome.blockfill = { phase: 'early', index, indexSteps, draw, drawSteps, measure, floorAt, CAP, WORDS, historyOf, FINISHES, ROOFS, WING, kit, streetWalls };
  if (Rome.derived) Rome.derived.register('blocks', Rome.blockfill);
})(window.Rome);
