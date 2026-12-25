/**
 * Vegetation: trees and shrubs scattered over the ground that nothing else stands on.
 * Nothing here is stored as a record. It is derived from the plan (what is free comes from world/occupancy.js),
 * the ground and the density regions, and registered as a derived source (plan/derived.js), so the chunk builder,
 * the crosshair and the re-derive after an edit need no code of their own for it. Always grade D.
 *
 * How a spot is chosen (all deterministic, nothing random at run time):
 *  - the map is cut into cells of CELL metres; each cell has at most one plant, jittered inside it by a hash of
 *    the cell's own number, so an edit elsewhere never moves a tree that is not near it;
 *  - the plant must clear every occupancy shape by a margin that depends on its crown: walls, aqueducts, gates and
 *    landmark floors most, streets next, buildings, squares and open water least; ground steeper than the species
 *    allows stays bare;
 *  - how likely a plant is comes from the density region there (`region.mod('vegetation', 'density')`, else a
 *    table by density level: the city centre is almost bare, the horti thick), from a slow noise that makes groves
 *    and clearings, and from the context: a garden (a footprint of type `open`, or a region whose `garden` modifier
 *    is 1, which a low-density region is unless it says otherwise), a public square (within PUBLIC m of a plaza), the
 *    water's edge, or open country;
 *  - which species comes from the context's weights (STONE pine, cypress, holm oak, olive, bay laurel,
 *    myrtle, oleander, box). Planes are no longer drawn (their bare limbs looked wrong); box is clipped; hedges stand only in gardens.
 *
 * It works one chunk at a time on a small raster, and keeps each chunk's result under a signature of the shapes that
 * reach it, so after a street or building edit only the chunks that edit touches are worked out again.
 *
 * Trunks are solid (palette keys `bark*`), leaves are not. Models: data/models/V01_vegetation.js (models/V01_vegetation_build.py).
 * The `_far` twin of each part is for the level of detail of S11: `Rome.vegetation.far(piece)` picks it, and answers
 * false until a LodSystem exists.
 */
(function (Rome) {
  'use strict';

  const MODEL = 'V01_vegetation';
  const SEED = 211;
  const CELL = 8; // m, one plant at most per cell
  const RES = 2; // m, the raster of one chunk
  const MARGIN = 12; // m, how far outside a chunk a shape still matters
  const PUBLIC = 12; // m, oaks line a square this far out
  const WATER_EDGE = 12; // m, oaks and oleander by open water
  const FAR_SLOPE = 0.45; // rise over run beyond which trees do not grow (shrubs 0.7)

  // Occupancy classes, each with its own distance field.
  const STRUCT = 0, ROAD = 1, BODY = 2, PLAZA = 3, WATER = 4;
  const CLASSES = 5;

  // r: crown radius (m); clear: [struct, road, body, plaza, water] = base + share of r; slope: steepest ground (rise over run).
  const SPECIES = {
    stone_pine: { v: ['stone_pine_a', 'stone_pine_b'], r: 4.5, slope: FAR_SLOPE, name: 'stone pine', plural: 'stone pines' },
    cypress: { v: ['cypress_a', 'cypress_b'], r: 1.2, slope: 0.6, name: 'cypress', plural: 'cypresses' },
    holm_oak: { v: ['holm_oak_a', 'holm_oak_b'], r: 3.8, slope: FAR_SLOPE, name: 'holm oak', plural: 'holm oaks' },
    olive: { v: ['olive_a', 'olive_b'], r: 2.4, slope: 0.5, name: 'olive', plural: 'olives' },
    fig: { v: ['fig_a', 'fig_b'], r: 2.2, slope: 0.5, name: 'fig', plural: 'figs' }, // only where data/city/plantings.js puts one
    laurel: { v: ['laurel_a', 'laurel_b'], r: 1.9, slope: FAR_SLOPE, name: 'bay laurel', plural: 'bay laurels' },
    myrtle: { v: ['myrtle'], r: 0.9, slope: 0.7, shrub: true, name: 'myrtle', plural: 'myrtles' },
    oleander: { v: ['oleander'], r: 1.0, slope: 0.7, shrub: true, name: 'oleander', plural: 'oleanders' },
    box_ball: { v: ['box_ball'], r: 0.6, slope: 0.4, shrub: true, name: 'clipped box', plural: 'clipped box' },
    box_hedge: { v: ['box_hedge_0200'], r: 0.4, slope: 0.3, shrub: true, name: 'box hedge', plural: 'box hedge' },
  };
  const clearance = (sp) => [3.5 + 0.5 * sp.r, 2.4 + 0.3 * sp.r, 1.2 + 0.3 * sp.r, 1.0 + 0.2 * sp.r, 1.0 + 0.2 * sp.r];

  // Weights of species in each context (relative; the rest of the cell is bare).
  const MIX = {
    wild: { stone_pine: 3, holm_oak: 3, olive: 2, cypress: 1, laurel: 0.6, myrtle: 3, oleander: 0.5 },
    garden: { cypress: 3, stone_pine: 2, laurel: 2, holm_oak: 2.5, olive: 1, myrtle: 2, oleander: 2, box_ball: 3 },
    water: { holm_oak: 3, oleander: 3, laurel: 2, cypress: 1, myrtle: 0.6 },
    public: { holm_oak: 4, laurel: 2, cypress: 2 },
  };
  // Chance that a cell holds a plant before region, grove noise and the clutter of the place.
  const BASE = { wild: 0.7, garden: 0.85, water: 0.55, public: 0.55 };
  /** What a density level does when the region record has no `vegetation` modifier. */
  const LEVEL_DENSITY = [0.9, 0.45, 0.12]; // by region.level: low, medium, high

  // ------------------------------------------------------------------ hashing and noise
  function hash(a, b, k) {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul((k | 0) + SEED, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  function valueNoise(x, z, k) {
    const x0 = Math.floor(x), z0 = Math.floor(z), tx = smooth(x - x0), tz = smooth(z - z0);
    const a = hash(x0, z0, k), b = hash(x0 + 1, z0, k), c = hash(x0, z0 + 1, k), d = hash(x0 + 1, z0 + 1, k);
    return a * (1 - tx) * (1 - tz) + b * tx * (1 - tz) + c * (1 - tx) * tz + d * tx * tz;
  }
  /** 0 to 1, slow: groves and clearings. */
  const grove = (x, z) => 0.6 * valueNoise(x / 110, z / 110, 501) + 0.4 * valueNoise(x / 34, z / 34, 502);

  // ------------------------------------------------------------------ shapes of one plan
  function ringOf(sh) {
    if (sh.ring) return sh.ring;
    const r = sh.rect;
    return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  }

  /** The occupancy shapes with a class, a box and a hash each; open footprints (gardens) are set aside. */
  function gather(plan) {
    const blockers = [], gardens = [];
    for (const sh of Rome.occupancy.shapes(plan)) {
      const ring = ringOf(sh);
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, h = ring.length;
      for (const p of ring) {
        x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]);
        h = (Math.imul(h, 31) + Math.round(p[0] * 10)) | 0;
        h = (Math.imul(h, 31) + Math.round(p[1] * 10)) | 0;
      }
      if (sh.kind === 'footprints' && sh.record.type === 'open') {
        gardens.push({ ring, box: [x0, z0, x1, z1], hash: h, rec: sh.record });
        continue;
      }
      let cls = STRUCT;
      if (sh.kind === 'roads') cls = ROAD;
      else if (sh.kind === 'footprints') cls = sh.record.type === 'plaza' ? PLAZA : BODY;
      else if (sh.kind === 'waters') cls = WATER;
      // Water and plazas also keep the plants off (the same margins as bodies), through their own fields.
      blockers.push({ ring, box: [x0, z0, x1, z1], hash: (h + cls * 977) | 0, cls });
    }
    if (plan.roads) for (const ring of Rome.roads.routePolygons(plan.roads)) { // no road is seen there, but people pass
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      blockers.push({ ring, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], hash: ring.reduce((h, p) => (Math.imul(h, 31) + Math.round(p[0] * 10) + Math.round(p[1] * 10)) | 0, ROAD), cls: ROAD });
    }
    // A landmark's model can stand well above its footprint cover (a hall on a podium, a paved court, a roof): whatever
    // the model has over the ground keeps plants off, as a structure. Courts the model leaves open stay free, and
    // a landmark of use `gardens` (the horti) is planted on purpose, so only its own cover keeps plants off.
    for (const rec of plan.records('landmarks')) {
      if (rec.use === 'gardens' || !Rome.schema.isPoint(rec.position) || !Rome.foundations || !Rome.foundations.shadow) continue;
      for (const r of Rome.foundations.shadow(rec)) {
        const ring = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
        let h = 7;
        for (const v of r) h = (Math.imul(h, 31) + Math.round(v * 10)) | 0;
        blockers.push({ ring, box: r, hash: (h + STRUCT * 977) | 0, cls: STRUCT });
      }
    }
    return { blockers, gardens };
  }

  // ------------------------------------------------------------------ raster of one chunk
  /** Fills the cells of `grid` (n by n, RES metres, origin wx, wz) that lie inside `ring` (even-odd, by scanline). */
  function fillRing(grid, n, wx, wz, ring, box) {
    const j0 = Math.max(0, Math.floor((box[1] - wz) / RES)), j1 = Math.min(n - 1, Math.floor((box[3] - wz) / RES));
    const xs = [];
    for (let j = j0; j <= j1; j++) {
      const z = wz + (j + 0.5) * RES;
      xs.length = 0;
      for (let k = 0, m = ring.length; k < m; k++) {
        const a = ring[k], b = ring[(k + 1) % m];
        if ((a[1] <= z && b[1] > z) || (b[1] <= z && a[1] > z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      Rome.geom.ascending(xs);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - wx) / RES - 0.5)), i1 = Math.min(n - 1, Math.floor((xs[k + 1] - wx) / RES - 0.5));
        for (let i = i0; i <= i1; i++) grid[j * n + i] = 1;
      }
    }
  }

  /** Chamfer distance (3 per cell, 4 on the diagonal; divide by 3 for metres) from the filled cells, as bytes. */
  function distance(mask, n) {
    const d = new Uint8Array(n * n);
    for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 255;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        let v = d[k], u;
        if (i > 0 && (u = d[k - 1] + 3) < v) v = u;
        if (j > 0) {
          if ((u = d[k - n] + 3) < v) v = u;
          if (i > 0 && (u = d[k - n - 1] + 4) < v) v = u;
          if (i < n - 1 && (u = d[k - n + 1] + 4) < v) v = u;
        }
        d[k] = v > 255 ? 255 : v;
      }
    }
    for (let j = n - 1; j >= 0; j--) {
      for (let i = n - 1; i >= 0; i--) {
        const k = j * n + i;
        let v = d[k], u;
        if (i < n - 1 && (u = d[k + 1] + 3) < v) v = u;
        if (j < n - 1) {
          if ((u = d[k + n] + 3) < v) v = u;
          if (i < n - 1 && (u = d[k + n + 1] + 4) < v) v = u;
          if (i > 0 && (u = d[k + n - 1] + 4) < v) v = u;
        }
        d[k] = v > 255 ? 255 : v;
      }
    }
    return d;
  }

  const inBox = (b, x0, z0, x1, z1) => b[0] <= x1 && b[2] >= x0 && b[1] <= z1 && b[3] >= z0;

  function pickWeighted(mix, r) {
    let total = 0;
    for (const k in mix) total += mix[k];
    let t = r * total;
    for (const k in mix) { t -= mix[k]; if (t < 0) return k; }
    return Object.keys(mix)[0];
  }

  // ------------------------------------------------------------------ one chunk
  function work(plan, ground, col, row, near, regions) {
    const cs = plan.chunkSize;
    const cx0 = plan.bounds.minX + col * cs, cz0 = plan.bounds.minZ + row * cs;
    const wx = cx0 - MARGIN, wz = cz0 - MARGIN;
    const n = Math.ceil((cs + 2 * MARGIN) / RES);
    const win = [wx, wz, wx + n * RES, wz + n * RES];
    const masks = [];
    for (const b of near.blockers) {
      if (!masks[b.cls]) masks[b.cls] = new Uint8Array(n * n);
      fillRing(masks[b.cls], n, wx, wz, b.ring, b.box);
      if (b.cls === PLAZA || b.cls === WATER) { // they are kept off like bodies, with their own context field
        if (!masks[BODY]) masks[BODY] = new Uint8Array(n * n);
        fillRing(masks[BODY], n, wx, wz, b.ring, b.box);
      }
    }
    const dist = [];
    for (let c = 0; c < CLASSES; c++) dist[c] = masks[c] && masks[c].some((v) => v) ? distance(masks[c], n) : null;
    const metres = (c, i, j) => (dist[c] ? dist[c][j * n + i] / 3 : 99);

    const items = [];
    const laid = plan.derivedSources && plan.derivedSources.groundcover;
    const gx0 = Math.floor((cx0 - plan.bounds.minX) / CELL), gx1 = Math.floor((cx0 + cs - 1e-6 - plan.bounds.minX) / CELL);
    const gz0 = Math.floor((cz0 - plan.bounds.minZ) / CELL), gz1 = Math.floor((cz0 + cs - 1e-6 - plan.bounds.minZ) / CELL);
    const bx0 = plan.bounds.minX, bz0 = plan.bounds.minZ;

    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const x = bx0 + (gx + 0.1 + 0.8 * hash(gx, gz, 1)) * CELL, z = bz0 + (gz + 0.1 + 0.8 * hash(gx, gz, 2)) * CELL;
        if (x < cx0 || x >= cx0 + cs || z < cz0 || z >= cz0 + cs) continue; // another chunk's
        if (x < plan.bounds.minX || x > plan.bounds.maxX || z < plan.bounds.minZ || z > plan.bounds.maxZ) continue;
        const i = Math.min(n - 1, Math.max(0, Math.floor((x - wx) / RES))), j = Math.min(n - 1, Math.max(0, Math.floor((z - wz) / RES)));

        if (plan.paint && plan.paint.bareAt(x, z)) continue; // paving or ploughed soil painted by hand
        if (laid && laid.bareAt(x, z)) continue; // or laid out by the game: rock, mud, a path, a yard of sherds (world/groundcover.js)

        // Context.
        let garden = null;
        for (const g of near.gardens) {
          if (x >= g.box[0] && x <= g.box[2] && z >= g.box[1] && z <= g.box[3] && Rome.geom.pointInRing(x, z, g.ring)) { garden = g; break; }
        }
        const region = regions.at(x, z);
        const regionGarden = !garden && region.mod('vegetation', 'garden', region.level === 0 ? 1 : 0) >= 1;
        let ctx = 'wild';
        if (garden || regionGarden) ctx = 'garden';
        else if (metres(PLAZA, i, j) <= PUBLIC) ctx = 'public';
        else if (metres(WATER, i, j) <= WATER_EDGE) ctx = 'water';

        let p = BASE[ctx];
        if (!garden) p *= region.mod('vegetation', 'density', LEVEL_DENSITY[region.level] === undefined ? LEVEL_DENSITY[1] : LEVEL_DENSITY[region.level]);
        const roll = hash(gx, gz, 3);
        if (roll >= p) continue; // the grove noise below can only lower p
        const g = grove(x, z);
        p *= ctx === 'garden' ? 0.6 + 0.4 * smooth(Math.min(1, g / 0.6)) : 0.15 + 0.85 * smooth(Math.min(1, Math.max(0, (g - 0.3) / 0.4)));
        if (roll >= p) continue;

        // Hedges: a short row in a garden, along its first edge.
        let name;
        if (garden && hash(gx, gz, 4) < 0.16) name = 'box_hedge';
        else name = pickWeighted(MIX[ctx], hash(gx, gz, 5));
        const sp = SPECIES[name];

        const cl = clearance(sp);
        const free = (px, pz, scale) => {
          const pi = Math.floor((px - wx) / RES), pj = Math.floor((pz - wz) / RES);
          if (pi < 0 || pj < 0 || pi >= n || pj >= n) return false;
          return metres(STRUCT, pi, pj) >= cl[STRUCT] * scale && metres(ROAD, pi, pj) >= cl[ROAD] * scale
            && metres(BODY, pi, pj) >= cl[BODY] * scale && metres(PLAZA, pi, pj) >= cl[PLAZA] * scale && metres(WATER, pi, pj) >= cl[WATER] * scale;
        };
        if (!free(x, z, 1)) continue;

        // Ground: the terrain, in a garden too (an open footprint draws nothing and leaves the ground as it is).
        const y = ground.heightAt(x, z);
        if (!garden || !sp.shrub) { // a garden may be planted on a bank, but no tree stands there
          const d = 3;
          const slope = Math.max(Math.abs(ground.heightAt(x + d, z) - ground.heightAt(x - d, z)), Math.abs(ground.heightAt(x, z + d) - ground.heightAt(x, z - d))) / (2 * d);
          if (slope > sp.slope) continue;
        }

        const pick = (u) => sp.v[Math.min(sp.v.length - 1, Math.floor(u * sp.v.length))];
        if (name === 'box_hedge') {
          // Rows follow the garden's first edge so they read as laid out, 2 or 3 bays of 2 m.
          const e0 = garden.ring[0], e1 = garden.ring[1];
          const th = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]) + (hash(gx, gz, 6) < 0.5 ? 0 : Math.PI / 2);
          const bays = 2 + Math.floor(hash(gx, gz, 7) * 2);
          const c = Math.cos(th), s = Math.sin(th);
          for (let b = 0; b < bays; b++) {
            const px = x + c * 2 * b, pz = z + s * 2 * b, mx = px + c, mz = pz + s;
            if (!free(px, pz, 1) || !free(mx, mz, 1) || !free(px + 2 * c, pz + 2 * s, 1)) break;
            if (!Rome.geom.pointInRing(mx, mz, garden.ring)) break;
            items.push({ p: pick(0), x: px, y: Math.min(ground.heightAt(px, pz), ground.heightAt(mx, mz)), z: pz, r: -th, s: 1, sy: 1 });
          }
          continue;
        }
        const s = 0.85 + 0.35 * hash(gx, gz, 8);
        items.push({ p: pick(hash(gx, gz, 9)), sp: name, x, y, z, r: hash(gx, gz, 10) * Math.PI * 2, s, sy: s * (0.92 + 0.16 * hash(gx, gz, 11)) });
      }
    }
    return items;
  }

  // ------------------------------------------------------------------ the derived source
  const caches = new WeakMap();

  function regionSignature(plan) {
    let h = 7;
    for (const r of plan.records('regions') || []) {
      h = (Math.imul(h, 31) + (r.density ? r.density.length : 0) + (r.priority || 0) * 3) | 0;
      const m = r.modifiers && r.modifiers.vegetation ? JSON.stringify(r.modifiers.vegetation) : '';
      for (let i = 0; i < m.length; i++) h = (Math.imul(h, 31) + m.charCodeAt(i)) | 0;
      for (const q of r.polygon || []) h = (Math.imul(h, 31) + Math.round(q[0] * 10) + Math.round(q[1] * 7)) | 0;
    }
    return h;
  }

  function describe(items) {
    const count = {};
    for (const it of items) if (it.sp) count[it.sp] = (count[it.sp] || 0) + 1;
    const hedge = items.length - Object.values(count).reduce((a, b) => a + b, 0);
    const parts = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 4).map((k) => count[k] + ' ' + (count[k] === 1 ? SPECIES[k].name : SPECIES[k].plural));
    if (hedge) parts.push('box hedge');
    return 'On the open ground here: ' + parts.join(', ') + '.';
  }

  /** `index(plan, ground)` -> { pieces, cover, standins } in the shape plan/derived.js files by chunk. */
  function index(plan, ground) {
    const pieces = [], standins = new Map();
    if (!Rome.occupancy || !Rome.models.get(MODEL)) return { pieces, cover: [], standins };
    const regions = Rome.regions ? Rome.regions.of(plan) : { at: () => ({ level: 1, mod: (s, k, f) => (f === undefined ? 1 : f) }) };
    const rsig = regionSignature(plan);
    let cache = caches.get(plan);
    if (!cache || cache.rsig !== rsig) { cache = { rsig, chunks: new Map() }; caches.set(plan, cache); }
    const { blockers, gardens } = gather(plan);
    const cs = plan.chunkSize;
    const cols = Math.ceil((plan.bounds.maxX - plan.bounds.minX) / cs), rows = Math.ceil((plan.bounds.maxZ - plan.bounds.minZ) / cs);

    // Which shapes reach each chunk (their boxes grown by the margin), in a stable order.
    const reach = new Map();
    const put = (list, key, e) => { if (!list.has(key)) list.set(key, []); list.get(key).push(e); };
    const spread = (e, kind) => {
      const c0 = Math.max(0, plan.chunkCol(e.box[0] - MARGIN)), c1 = Math.min(cols - 1, plan.chunkCol(e.box[2] + MARGIN));
      const r0 = Math.max(0, plan.chunkRow(e.box[1] - MARGIN)), r1 = Math.min(rows - 1, plan.chunkRow(e.box[3] + MARGIN));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) put(reach, c + ',' + r + kind, e);
    };
    for (const b of blockers) spread(b, 'b');
    for (const g of gardens) spread(g, 'g');

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (!plan.built(plan.chunkCentre(col, row)[0], plan.chunkCentre(col, row)[1])) continue;
        const key = col + ',' + row;
        const near = { blockers: reach.get(key + 'b') || [], gardens: reach.get(key + 'g') || [] };
        let sig = near.blockers.length * 7 + near.gardens.length;
        for (const b of near.blockers) sig = (Math.imul(sig, 31) + b.hash) | 0;
        for (const g of near.gardens) sig = (Math.imul(sig, 31) + g.hash) | 0;
        let hit = cache.chunks.get(key);
        if (!hit || hit.sig !== sig) {
          hit = { sig, items: work(plan, ground, col, row, near, regions) };
          if (hit.items.length) hit.description = describe(hit.items);
          cache.chunks.set(key, hit);
        }
        if (!hit.items.length) continue;
        const id = 'veg@' + key;
        pieces.push({ id, col, row, record: { id }, items: hit.items, sig: hit.sig >>> 0 });
        standins.set(id, { id, kind: 'vegetation', title: 'Trees and shrubs', category: 'vegetation', description: hit.description, grade: 'D', sourceIds: [] });
      }
    }
    return { pieces, cover: [], standins };
  }

  /** True for the pieces that should draw the cheap `_far` parts. Chunks beyond the near level (render/lod.js) get them. */
  function far(piece) {
    return Rome.lod ? Rome.lod.cheap(piece) : false;
  }

  /** Draws a piece into `mb`. Trunks (`bark*`) are solid, leaves are not. */
  function draw(mb, piece, terrain, surf, grade) {
    const model = Rome.models.get(MODEL);
    if (!model) return;
    const solid = mb.solid;
    const suffix = far(piece) ? '_far' : '';
    const still = !!suffix; // beyond near nothing sways: it could not be seen
    mb.owner('vegetation', piece.record.id);
    for (const it of piece.items) {
      const parts = model[it.p + suffix] || model[it.p];
      if (!parts) continue;
      const c = Math.cos(it.r) * it.s, s = Math.sin(it.r) * it.s;
      const leafy = !suffix && mb.crown && mb.crown({ p: it.p, x: it.x, y: it.y, z: it.z, r: it.r, s: it.s, sy: it.sy }); // its leaves are drawn apart (render/leaves.js)
      for (const part of parts) {
        if (leafy && part.key.startsWith('foliage')) continue;
        mb.solid = solid && part.key.startsWith('bark');
        const base = surf(part.key), pos = part.positions, ix = part.indices, ao = part.ao;
        const v = (a, k) => {
          const px = pos[a * 3], py = pos[a * 3 + 1], pz = pos[a * 3 + 2];
          const q = [it.x + c * px + s * pz, it.y + py * it.sy, it.z - s * px + c * pz];
          if (ao) q[3] = ao[k] / 255;
          if (!still) q[4] = Rome.textures.plantSway(py * it.sy);
          return q;
        };
        for (let k = 0; k < ix.length; k += 3) mb.raw(v(ix[k], k), v(ix[k + 1], k + 1), v(ix[k + 2], k + 2), base, grade);
      }
    }
    mb.solid = solid;
  }

  Rome.vegetation = { index, draw, far, SPECIES, MIX, BASE, LEVEL_DENSITY, MODEL };
  Rome.vegetation.phase = 'late'; // after the yards (K28), so plants keep off the lots they publish as shapes
  if (Rome.derived) Rome.derived.register('vegetation', Rome.vegetation);
})(window.Rome);
