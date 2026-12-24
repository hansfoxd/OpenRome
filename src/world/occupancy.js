/**
 * Occupancy: the one list of what stands on the ground. The terrain (which hides the ground under
 * paving and buildings) and the street-edge fill (which keeps clear of everything) both read it, so a new
 * kind of thing is added here once and cannot be forgotten by one of them.
 *
 * `shapes(plan)` returns entries { kind, record, rect | ring, cover, concave }:
 *  - `kind`, `record`: the plan record the shape belongs to (`kind` is the plan file, as in `plan.get`);
 *    roads have no single record, so `record` is null and `kind` is 'roads';
 *  - `rect` [x0, z0, x1, z1] or `ring` [[x, z], ...];
 *  - `cover`: the ground under it is hidden by the terrain (paving, floors and footprints, which close the
 *    ground themselves). Aqueduct piers, walls, gates and water only keep other things away: the ground
 *    must stay under them, so they are `cover: false`;
 *  - `concave`: the ring may be concave, so a caller that needs convex pieces triangulates it first.
 *
 * What cannot be listed here: the fill's own floors (`plan.fill.cover`), because the fill is built from this list.
 */
(function (Rome) {
  'use strict';

  /** Quads for a polyline buffered by `half`: one ring per segment. */
  function strip(points, half) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      const nx = (-(b[1] - a[1]) / l) * half, nz = ((b[0] - a[0]) / l) * half;
      out.push([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]);
    }
    return out;
  }

  const BRIDGE_MARGIN = 4; // m, beyond the half width of a bridge deck
  const BRIDGE_APPROACH = 40; // m, of approach road kept clear beyond each end of the deck
  const GATE_HALF = 6; // m, the square a gate keeps clear
  const AQUEDUCT_MARGIN = 0.3; // m, beyond the half width of an arcade
  const WALL_MIN_WIDTH = 2;
  const WALL_DEFAULT_WIDTH = 4;

  function shapes(plan) {
    const isPoint = Rome.schema.isPoint;
    const out = [];
    const ring = (kind, record, r, cover, concave) => out.push({ kind, record, ring: r, cover, concave: !!concave });

    for (const rec of plan.records('landmarks')) {
      if (!isPoint(rec.position)) continue;
      for (const r of (Rome.foundations ? Rome.foundations.cover(rec) : [])) out.push({ kind: 'landmarks', record: rec, rect: r, cover: true });
    }
    // A bridge keeps its deck, its approach road and its landing clear: houses and fill never stand on them.
    for (const rec of plan.records('landmarks')) {
      const b = rec.bridge;
      if (!b || !isPoint(rec.position) || !(b.length > 0) || !(b.width > 0)) continue;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180;
      const d = [Math.sin(h), -Math.cos(h)], left = [-Math.cos(h), -Math.sin(h)], c = rec.position;
      const half = b.width / 2 + BRIDGE_MARGIN, reach = b.length / 2 + BRIDGE_APPROACH;
      const at = (u, v) => [c[0] + d[0] * u + left[0] * v, c[1] + d[1] * u + left[1] * v];
      for (const r of strip([at(-reach, 0), at(reach, 0)], half)) ring('bridges', rec, r, false);
      const L = b.landing;
      if (L && L.width > 0) {
        const sg = L.end < 0 ? -1 : 1;
        for (const r of strip([at(sg * (b.length / 2 - 20), L.offset), at(sg * reach, L.offset)], L.width / 2 + BRIDGE_MARGIN)) ring('bridges', rec, r, false);
      }
    }
    const squares = [];
    for (const rec of plan.records('footprints')) {
      if (!Array.isArray(rec.polygon) || rec.polygon.length < 3 || !rec.polygon.every(isPoint)) continue;
      if (Rome.surfaces && Rome.surfaces.isSquare(rec)) squares.push(rec);
      else ring('footprints', rec, rec.polygon, rec.type !== 'open', true); // open ground (a garden) keeps its terrain
    }
    if (plan.roads && Rome.roads && Rome.roads.coverPolygons) {
      for (const r of Rome.roads.coverPolygons(plan.roads, false)) ring('roads', null, r, true);
      for (const r of Rome.roads.coverPolygons(plan.roads, true)) ring('roads', null, r, false); // rural roads: the ground runs on under them
    }
    // Squares come after buildings and streets (world/surfaces.js): each is snapped out to meet the ones next to it.
    if (squares.length) {
      const snapped = Rome.surfaces.snapSquares(plan, squares, out);
      for (const rec of squares) ring('footprints', rec, snapped.get(rec.id).ring, true, true);
    }
    for (const rec of plan.records('waters')) {
      if (rec.state === 'open' && Array.isArray(rec.polygon) && rec.polygon.length >= 3) ring('waters', rec, rec.polygon, false, true);
    }
    for (const rec of plan.records('aqueducts')) {
      if (rec.structure === 'underground' || !Array.isArray(rec.points) || !rec.points.every(isPoint)) continue;
      for (const r of strip(rec.points, (rec.width || 2) / 2 + AQUEDUCT_MARGIN)) ring('aqueducts', rec, r, false);
    }
    for (const rec of plan.records('walls')) {
      if (rec.state === 'gone' || !Array.isArray(rec.points) || !rec.points.every(isPoint)) continue;
      for (const r of strip(rec.points, Math.max(rec.width || WALL_DEFAULT_WIDTH, WALL_MIN_WIDTH) / 2)) ring('walls', rec, r, false);
    }
    for (const rec of plan.records('gates')) {
      if (!isPoint(rec.position)) continue;
      const [x, z] = rec.position;
      out.push({ kind: 'gates', record: rec, rect: [x - GATE_HALF, z - GATE_HALF, x + GATE_HALF, z + GATE_HALF], cover: false });
    }
    // Tombs set down by hand: what the game lays out keeps off them.
    for (const rec of (Rome.tombs && plan.records('tombs')) || []) if (isPoint(rec.position)) ring('tombs', rec, Rome.tombs.placed(rec).ring, false);
    // Shapes published by derived sources (plan/derived.js: `shapes` in what `index` returns): things the fill
    // and the surroundings have put on the ground, so a source indexed after them keeps off them.
    if (plan.derivedSources) for (const src of Object.values(plan.derivedSources)) if (src.shapes) for (const sh of src.shapes) out.push(sh); // a loop: a source can publish more shapes than a spread passes as arguments
    return out;
  }

  const COURT_CELL = 1; // m
  const COURT_GAP = 3; // m, half the widest opening (a gate, a gap between two wings) that still counts as closed
  const COURT_MIN = 40; // m2, smaller holes are light wells and gaps between roofs
  const courtCache = new Map();

  /**
   * The open courts of landmark `rec`: ground its model leaves bare but closes in on every side (the garden of a
   * porticus, the court of a forum), as rectangles [x0, z0, x1, z1]. Read from the model's plan-view shadow
   * (`Rome.foundations.shadow`): what cannot be reached from outside through an opening wider than twice COURT_GAP.
   * It does not depend on the landmark's `pad`, which may be smaller than the monument.
   */
  function courts(rec) {
    if (!Rome.foundations || !Rome.foundations.shadow || !Rome.schema.isPoint(rec.position)) return [];
    const key = rec.id + '|' + rec.modelId + '|' + rec.position + '|' + (rec.headingDeg || 0);
    if (courtCache.has(key)) return courtCache.get(key);
    const rects = Rome.foundations.shadow(rec), out = [];
    if (rects.length) {
      const g = Math.ceil(COURT_GAP / COURT_CELL), C = COURT_CELL;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const r of rects) { x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[2]); z1 = Math.max(z1, r[3]); }
      x0 -= (g + 2) * C; z0 -= (g + 2) * C;
      const nx = Math.round((x1 - x0) / C) + g + 2, nz = Math.round((z1 - z0) / C) + g + 2;
      const built = new Uint8Array(nx * nz);
      for (const r of rects) {
        const i0 = Math.round((r[0] - x0) / C), i1 = Math.round((r[2] - x0) / C);
        for (let j = Math.round((r[1] - z0) / C); j < Math.round((r[3] - z0) / C); j++) built.fill(1, j * nx + i0, j * nx + i1);
      }
      /** `mask` grown by g cells in every direction (a square), one axis at a time. */
      const grow = (mask) => {
        const a = new Uint8Array(nx * nz), b = new Uint8Array(nx * nz);
        for (let j = 0; j < nz; j++) {
          for (let i = 0; i < nx; i++) {
            if (!mask[j * nx + i]) continue;
            const from = i;
            while (i + 1 < nx && mask[j * nx + i + 1]) i++;
            a.fill(1, j * nx + Math.max(0, from - g), j * nx + Math.min(nx, i + g + 1));
          }
        }
        const count = new Uint8Array(nx); // cells of `a` in the rows j - g to j + g of each column
        for (let j = -g; j < nz; j++) {
          const add = (j + g) * nx, drop = (j - g - 1) * nx, row = j * nx;
          if (j + g < nz) for (let i = 0; i < nx; i++) count[i] += a[add + i];
          if (j - g - 1 >= 0) for (let i = 0; i < nx; i++) count[i] -= a[drop + i];
          if (j >= 0) for (let i = 0; i < nx; i++) if (count[i]) b[row + i] = 1;
        }
        return b;
      };
      const wall = grow(built), seen = new Uint8Array(nx * nz), stack = [0];
      seen[0] = 1;
      while (stack.length) {
        const k = stack.pop(), i = k % nx, j = (k - i) / nx;
        const go = (q) => { if (!seen[q] && !wall[q]) { seen[q] = 1; stack.push(q); } };
        if (i > 0) go(k - 1);
        if (i < nx - 1) go(k + 1);
        if (j > 0) go(k - nx);
        if (j < nz - 1) go(k + nx);
      }
      const outside = grow(seen);
      let n = 0, prev = new Map();
      for (let j = 0; j < nz; j++) {
        const next = new Map();
        for (let i = 0; i < nx; i++) {
          const from = i;
          while (i < nx && !outside[j * nx + i] && !built[j * nx + i]) i++;
          if (i === from) continue;
          n += i - from;
          const run = from + ',' + i;
          let r = prev.get(run); // the same run in the row before: one rectangle
          if (r) r[3] += C;
          else out.push(r = [x0 + from * C, z0 + j * C, x0 + i * C, z0 + (j + 1) * C]);
          next.set(run, r);
        }
        prev = next;
      }
      if (n * C * C < COURT_MIN) out.length = 0;
    }
    courtCache.set(key, out);
    return out;
  }

  /**
   * What the street-edge fill and the landmark surrounds treat as a fill line round its outline:
   * landmarks and footprints, except a footprint of type `open`, unless the record has `fillEdge` 0.
   * Fill-line records themselves (kind `filllines`) stand on nothing, so they are not in `shapes`.
   */
  function fillEdges(plan) {
    const out = [];
    for (const rec of plan.records('landmarks')) if (rec.fillEdge !== 0 && Rome.schema.isPoint(rec.position)) out.push({ kind: 'landmarks', record: rec });
    for (const rec of plan.records('footprints')) {
      if (rec.fillEdge === 0 || rec.type === 'open' || !Array.isArray(rec.polygon) || rec.polygon.length < 3 || !rec.polygon.every(Rome.schema.isPoint)) continue;
      out.push({ kind: 'footprints', record: rec, ring: rec.polygon });
    }
    return out;
  }

  /**
   * The buildings that the landmark surrounds (K26) and the yards (K28) grow round: the fill lines of `fillEdges`
   * without the squares. A square is a surface of its own (world/surfaces.js), not a building: paving, props or
   * yards round it would stand between it and the buildings it meets.
   */
  function hosts(plan) {
    return fillEdges(plan).filter((h) => !(h.kind === 'footprints' && Rome.surfaces && Rome.surfaces.isSquare(h.record)));
  }

  /**
   * What kind of ground a host makes round itself: the record's `setting`, else a guess from its name.
   *   monumental  a temple, arch, forum, theatre, bath ...: clean ground, paving and benches, no stalls or yards;
   *   working     a warehouse, market, workshop or store: yards of cargo, carts, sheds and stalls (K28);
   *   military    a camp, barracks or gladiators' school: tent lines, huts and stores.
   * A landmark nobody has classed is a monument; a plain footprint is a working building.
   */
  const SETTINGS = ['monumental', 'working', 'military'];
  const MILITARY_NAME = /\b(castra|ludus|armamentarium|praetor|statio|excubitorium)/i;
  const WORKING_NAME = /\b(horre|emporium|navalia|macellum|choragium|pistrin|portus|figlin|officina|tabern)/i;
  function setting(host) {
    const rec = host.record || host;
    if (SETTINGS.includes(rec.setting)) return rec.setting;
    const name = rec.name || '';
    if (MILITARY_NAME.test(name)) return 'military';
    if (WORKING_NAME.test(name)) return 'working';
    return host.kind === 'footprints' ? 'working' : 'monumental';
  }

  /**
   * A market square: a plaza whose record says `market` 1, or whose name is a known market (Forum Holitorium, Boarium,
   * Suarium, Piscarium, Cuppedinis, a macellum or mercatus). The surrounds (K26) lay stalls on it.
   */
  const MARKET_NAME = /\b(holitorium|boarium|suarium|piscarium|cuppedinis|vinarium|macellum|mercatus)\b/i;
  function isMarket(rec) {
    if (!rec || rec.type !== 'plaza' || rec.market === 0) return false;
    return rec.market === 1 || MARKET_NAME.test(rec.name || '');
  }

  Rome.occupancy = { shapes, courts, strip, fillEdges, hosts, setting, isMarket, SETTINGS };
})(window.Rome);
