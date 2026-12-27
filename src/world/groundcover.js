/**
 * Ground cover: what the open ground is made of where nobody painted it. The quarters lay
 * floors of trodden earth, mortar and paving (world/blocks.js), the monuments have paved aprons (world/surrounds.js) and
 * the rest is natural ground. This source gathers them into one picture of the whole map, a type of
 * `Rome.schema.GROUND_TYPES` for each cell of 2 m, and adds what belongs to a place: silt and sand along the river, bare
 * rock where the hills are steep, the sherds of the jar mound, mud round troughs and fountains, straw, ash, chips of
 * marble and sherds in the yards of the trades that leave them, beds in the gardens, and paths worn across open ground.
 * Derived from the plan and the ground; nothing is stored, and everything is grade D.
 *
 * The shader draws the picture under the paint (render/textures.js `setCover`), on the natural ground and on every
 * floor that paint may replace. Between cells the type with the most weight wins and the line is frayed, so two kinds of
 * ground meet in a ragged edge, not in the steps of the cells the floors are laid in. A cell says
 *   0        nothing: it has no say in what its neighbours are (buildings, streets, ground that is as it was);
 *   1        natural ground, set only beside other types, so that they fray into it;
 *   2 to 30  a type; the floor there may be of another key, the picture rules;
 *   OWN      a floor that keeps the surface it was built with (lanes, farmland, cart yards).
 *
 * What `index` returns has, besides the pieces of the reeds: `map` (the picture), `at(x, z)` (the type there, 0 for
 * none) and `bareAt(x, z)` (nothing grows there: world/vegetation.js keeps its trees off).
 */
(function (Rome) {
  'use strict';

  const CELL = 2; // m: the grid of world/surrounds.js and world/yards.js
  const OWN = Rome.schema.GROUND_SLOTS - 1, ALONE = 128; // as render/textures.js reads them
  const TYPES = Rome.schema.GROUND_TYPES;
  const T = { natural: 1 };
  TYPES.forEach((t, i) => { if (t.key) T[t.key] = i + 1; });
  /** The type a floor of a palette key is. A key that is not here keeps its own surface. */
  const KEY_TYPE = Object.assign({ ground: T.natural, travertine: T.travertine_paving }, T);
  const BARE = TYPES.map((t) => !!t.bare);
  /** Ground that gives way to what lies or is worn on it: mud forms on it, a path is trodden across it. */
  const SOFT = new Set([T.natural, T.trampled, T.pasture, T.garden_soil, T.straw]);

  // All distances in metres, all shares estimates.
  const FORUM = 36; // round a travertine square nothing is laid: the Forum's own floor runs as far (world/surrounds.js FORUM_FLOOR)
  const RING = 2; // cells of natural ground said to be so round every other type
  const BANK = { silt: 9, dry: 15, low: 2.4, high: 5.5, sand: 0.3, reeds: 7, under: 1.6 }; // from the water: wet silt, then silt that dries out; how far above the water each reaches; the share of the dry part that is sand; reeds; how far under the water the silt goes on
  const MARSH = 11; // mud round a marsh
  const ROCK = { bare: 0.78, earth: 0.42, river: 40 }; // rise over run: always rock, never rock (between them it shows in patches); none this near the river, whose banks are earth
  const MOUND = { reach: 200, foot: 3.5 }; // a mound of sherds: how far from its top its slopes are followed, and how high above the plain round it they begin
  const BEDS = { garden: 0.3, vacant: 0.55 }; // share that is dug: of the grass of a great house's garden, of a lot kept as a kitchen garden
  const PATCH = 0.5; // share of a yard that what its trade leaves covers
  const PATHS = { per: 1500, most: 30, short: 12, long: 110, cross: 1 }; // one path to so many m2 of open ground in a quarter, at most so many, each this long, crossing at most so many others
  // What a thing standing in a yard (world/yards.js PART) leaves on the ground round it: [type, radius].
  const LEAVES = {
    trough: ['mud', 2.8], pen: ['straw', 5.2], beast: ['straw', 2.2], hay_stack: ['straw', 2.8], stone_pile: ['marble_chips', 3.4],
    oven: ['ash', 2.6], workshop: ['ash', 3.6], booth: ['straw', 1.8], stall_row: ['straw', 2.6],
  };
  /** Besides its litter (plan/quarters.js), what the work of a quarter leaves in its yards: shares of their ground. */
  const WORK = { potters: { ash: 0.16 }, tanners: { mud: 0.2, ash: 0.04 }, subura: { ash: 0.04 }, mills: { ash: 0.03 } };

  function hash(i, j, k) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h | 0;
  }
  /** Smooth noise, 0 to 1, one swell to a unit of x and z. */
  function noise(x, z, k) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const p = hash(i, j, k), q = hash(i + 1, j, k), r = hash(i, j + 1, k), s = hash(i + 1, j + 1, k);
    return p + (q - p) * a + (r + (s - r) * a - p - (q - p) * a) * b;
  }

  /** Calls `fn(i, j)` for every cell whose middle lies in the ring, within the cells i0 .. i0 + W, j0 .. j0 + N. */
  function eachCellIn(ring, i0, j0, W, N, fn) {
    let z0 = Infinity, z1 = -Infinity;
    for (const p of ring) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const ja = Math.max(j0, Math.ceil(z0 / CELL - 0.5)), jb = Math.min(j0 + N - 1, Math.floor(z1 / CELL - 0.5));
    const xs = [];
    for (let j = ja; j <= jb; j++) {
      const z = (j + 0.5) * CELL;
      xs.length = 0;
      for (let k = 0, n = ring.length; k < n; k++) {
        const a = ring[k], b = ring[(k + 1) % n];
        if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const ia = Math.max(i0, Math.ceil(xs[k] / CELL - 0.5)), ib = Math.min(i0 + W - 1, Math.floor(xs[k + 1] / CELL - 0.5));
        for (let i = ia; i <= ib; i++) fn(i, j);
      }
    }
  }
  const ringOf = (s) => s.ring || [[s.rect[0], s.rect[1]], [s.rect[2], s.rect[1]], [s.rect[2], s.rect[3]], [s.rect[0], s.rect[3]]];

  /** What the trodden ground of a quarter is besides: [[type, share], ...] from its character, most first. */
  function leavings(q) {
    if (!q) return [];
    const l = q.litter || {}, w = WORK[q.id] || {}, out = [];
    const add = (key, share) => { if (share > 0.015) out.push([T[key], Math.min(share, 0.4)]); };
    add('sherds', ((l.sherds || 1) - 1) * 0.08);
    add('marble_chips', (l.chips || 0) * 0.06);
    add('straw', ((l.straw || 1) - 1) * 0.11 + 0.025);
    add('mud', ((l.dung || 1) - 1) * 0.05 + (w.mud || 0));
    add('ash', (w.ash || 0) + 0.02);
    return out.sort((a, b) => b[1] - a[1]);
  }
  /** One of `mix` by the number `r` (0 to 1), or 0 for none of them. */
  function pick(mix, r) {
    for (const [type, share] of mix) { if (r < share) return type; r -= share; }
    return 0;
  }

  /**
   * A mound (a landform of type `mound`) on ground of height `heightAt(x, z)`: { ring, foot }, its outline, followed from
   * the top out every way as far as its slopes stand clear of the plain round it, and the height of that plain. Null if
   * the record is no mound. world/farms.js keeps its fields off the ring.
   */
  function mound(rec, heightAt) {
    if (!rec || rec.type !== 'mound' || !Rome.schema.isPoint(rec.position)) return null;
    const [px, pz] = rec.position, ring = [], STEP = 4, N = 32;
    let foot = Infinity;
    for (let a = 0; a < N; a++) foot = Math.min(foot, heightAt(px + Math.cos((a * 2 * Math.PI) / N) * MOUND.reach, pz + Math.sin((a * 2 * Math.PI) / N) * MOUND.reach));
    for (let a = 0; a < N; a++) {
      const dx = Math.cos((a * 2 * Math.PI) / N), dz = Math.sin((a * 2 * Math.PI) / N);
      let r = 0;
      while (r < MOUND.reach && heightAt(px + dx * (r + STEP), pz + dz * (r + STEP)) >= foot + MOUND.foot) r += STEP;
      ring.push([px + dx * r, pz + dz * r]);
    }
    return { ring, foot };
  }

  function show(map) {
    if (Rome.textures && Rome.textures.setCover) Rome.textures.setCover(map);
  }

  function index(plan, ground) {
    const t0 = Date.now();
    const none = { pieces: [], cover: [], standins: new Map(), map: null, at: () => 0, bareAt: () => false, stats: null };
    if (!plan.bounds || !ground || !ground.field || !Rome.geom) { show(null); return none; }
    const b = plan.bounds, i0 = Math.floor(b.minX / CELL), j0 = Math.floor(b.minZ / CELL);
    const W = Math.ceil(b.maxX / CELL) - i0, N = Math.ceil(b.maxZ / CELL) - j0;
    const map = new Uint8Array(W * N), shut = new Uint8Array(W * N), known = new Uint8Array(W * N);
    const WATER = 1, FLOOR = 2, KEPT = 4;
    const at = (i, j) => i - i0 + (j - j0) * W;
    const inside = (i, j) => i >= i0 && j >= j0 && i < i0 + W && j < j0 + N;
    const mid = (i) => (i + 0.5) * CELL;
    const H = ground._fastHeight ? ground._fastHeight() : (x, z) => ground.heightAt(x, z);
    const sources = plan.derivedSources || {};
    const isPoint = Rome.schema.isPoint;
    const count = {}, took = {};
    let mark = Date.now();
    const lap = (name) => { const now = Date.now(); took[name] = now - mark; mark = now; };
    const set = (c, type) => { map[c] = type; };

    /** Whether the natural ground shows in a cell: nothing stands on its middle, no floor of another source lies there, and it is built. */
    const free = (i, j) => {
      if (!inside(i, j)) return false;
      const c = at(i, j);
      if (!known[c]) known[c] = !shut[c] && plan.built(mid(i), mid(j)) && !ground.covered(mid(i), mid(j)) ? 1 : 2;
      return known[c] === 1;
    };
    /** Lays `type` within about `r` of (x, z), on ground that takes it: the edge wanders. */
    const stamp = (x, z, r, type, seed) => {
      const reach = r * 1.4;
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) {
        if (!inside(i, j)) continue;
        const d = Math.hypot(mid(i) - x, mid(j) - z);
        if (d > r * (0.75 + 0.65 * noise(mid(i) * 0.31, mid(j) * 0.31, seed))) continue;
        const c = at(i, j);
        if (map[c] ? SOFT.has(map[c]) : free(i, j)) set(c, type);
      }
    };

    // ---------------------------------------------------------------- what is kept as it is
    // Water; the floors of sources that draw their own (PAINTED_SOURCES of world/massing.js, but for the quarters and the
    // aprons, which are read below); and the Forum's travertine with what lies round it.
    const waters = [];
    for (const rec of plan.records('waters') || []) {
      if (!Array.isArray(rec.polygon) || rec.polygon.length < 3 || !rec.polygon.every(isPoint) || rec.state === 'covered') continue;
      waters.push(rec);
      eachCellIn(rec.polygon, i0, j0, W, N, (i, j) => { shut[at(i, j)] |= WATER; });
    }
    for (const name of ['farms', 'cartyards']) {
      for (const s of (sources[name] && sources[name].shapes) || []) eachCellIn(ringOf(s), i0, j0, W, N, (i, j) => { shut[at(i, j)] |= FLOOR; });
    }
    for (const rec of plan.records('footprints') || []) {
      if (rec.type !== 'plaza' || (rec.paving && rec.paving !== 'travertine') || !Array.isArray(rec.polygon) || rec.polygon.length < 3) continue;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of rec.polygon) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
      for (let j = Math.floor((z0 - FORUM) / CELL); j <= Math.floor((z1 + FORUM) / CELL); j++) for (let i = Math.floor((x0 - FORUM) / CELL); i <= Math.floor((x1 + FORUM) / CELL); i++) {
        if (!inside(i, j) || shut[at(i, j)] & KEPT) continue;
        const x = mid(i), z = mid(j);
        let near = Rome.geom.pointInRing(x, z, rec.polygon);
        for (let k = 0, n = rec.polygon.length; k < n && !near; k++) near = Rome.geom.distToSegment(x, z, rec.polygon[k], rec.polygon[(k + 1) % n]).d <= FORUM;
        if (near) shut[at(i, j)] |= KEPT;
      }
    }

    lap('kept');
    // ---------------------------------------------------------------- the quarters: their floors, and what the trades leave on them
    const blocks = sources.blocks, floorAt = Rome.blockfill && Rome.blockfill.floorAt;
    const open = []; // per quarter, the cells a path may cross: { res, cells }
    for (const res of (floorAt && blocks && blocks.results) || []) {
      const g = res.grid, zone = res.zones && res.zones[0];
      if (!g || !zone) continue;
      const seed = hashStr(zone.id), mix = leavings(Rome.quarters ? Rome.quarters.of(zone) : null), garden = zone.density === 'patrician';
      const paved = zone.density === 'central' || zone.density === 'monumental';
      const byLot = new Uint8Array(res.lots.length), byCourt = new Uint8Array(res.courts.length), rest = new Uint8Array(8); // the type of a floor, worked out once
      const typeOf = (f) => (f.lane ? OWN : KEY_TYPE[f.key] || OWN);
      const cells = [];
      for (let J = Math.floor(g.j0 / CELL); J < Math.ceil((g.j0 + g.N) / CELL); J++) for (let I = Math.floor(g.i0 / CELL); I < Math.ceil((g.i0 + g.W) / CELL); I++) {
        if (!inside(I, J)) continue;
        const c = at(I, J);
        if (map[c] || shut[c] || !plan.built(mid(I), mid(J))) continue; // an earlier quarter has it, or it is water, a field or kept
        // the four square metres of the cell: the kind of floor most of them have
        let best = 0, most = 0, bestCode = 0, bestOf = -1, n1 = 0, t1 = 0, n2 = 0, t2 = 0;
        for (let q = 0; q < 4; q++) {
          const i = I * CELL + (q & 1) - g.i0, j = J * CELL + (q >> 1) - g.j0, code = res.groundCell(i, j);
          if (code < 1 || code > 5) continue;
          let type, of = -1;
          if (code === 1) type = OWN;
          else if (code === 2) { of = res.lotIndexCell(i, j); type = byLot[of] || (byLot[of] = typeOf(floorAt(res, zone.id, i, j))); }
          else if (code === 3) { of = res.courtCell(i, j); type = byCourt[of] || (byCourt[of] = typeOf(floorAt(res, zone.id, i, j))); }
          else type = rest[code] || (rest[code] = typeOf(floorAt(res, zone.id, i, j)));
          const k = type * 8 + code;
          if (!n1 || t1 === k) { t1 = k; n1++; if (n1 > most) { most = n1; best = type; bestCode = code; bestOf = of; } }
          else if (!n2 || t2 === k) { t2 = k; n2++; if (n2 > most) { most = n2; best = type; bestCode = code; bestOf = of; } }
        }
        if (!best) continue;
        const x = mid(I), z = mid(J);
        let type = best;
        if (type === T.trampled) {
          // a yard, a court or back ground of trodden earth: what the quarter's trades leave lies on it in patches, one kind to a yard
          const patch = bestCode === 2 ? hash(bestOf, 11, seed) : bestCode === 3 ? hash(bestOf, 23, seed) : hash(Math.floor(x / 18), Math.floor(z / 18), seed);
          const left = pick(mix, patch);
          if (left && noise(x * 0.11, z * 0.11, seed) > 1 - PATCH * 1.05) type = left;
        } else if (type === T.cocciopesto && !paved) {
          // one court or house yard in five has a floor of bricks on edge
          if (hash(bestOf, bestCode === 3 ? 31 : 37, seed) < 0.2) type = T.opus_spicatum;
        } else if (type === T.pasture && garden) {
          if (noise(x * 0.085, z * 0.085, seed + 5) > 1 - BEDS.garden * 0.92) type = T.garden_soil;
        } else if (type === T.natural) {
          // a vacant lot kept as a garden: mostly dug
          if (noise(x * 0.11, z * 0.11, seed + 7) > 1 - BEDS.vacant) type = T.garden_soil;
        }
        set(c, type);
        if (SOFT.has(type)) cells.push(I, J);
      }
      if (cells.length) open.push({ res, cells, seed });
    }

    lap('quarters');
    // ---------------------------------------------------------------- the aprons of the monuments
    const paving = sources.surrounds && sources.surrounds.paving;
    if (paving) for (const cell of paving.values()) {
      if (!inside(cell.i, cell.j)) continue;
      const c = at(cell.i, cell.j);
      if (shut[c]) continue;
      if (cell.sub !== true) {
        // a cell that an outline cuts: paving if most of what shows of it is
        const SUBS = Math.round(Math.sqrt(cell.sub.length));
        let on = 0, off = 0;
        for (let k = 0; k < cell.sub.length; k++) {
          if (cell.sub[k]) { on++; continue; }
          const x = (cell.i + ((k % SUBS) + 0.5) / SUBS) * CELL, z = (cell.j + (Math.floor(k / SUBS) + 0.5) / SUBS) * CELL;
          if ((k % 3 === 0) && !ground.covered(x, z)) off += 3; // a third of the pieces are looked at
        }
        if (on < off) continue;
      }
      set(c, KEY_TYPE[cell.key] || OWN);
    }

    lap('aprons');
    // ---------------------------------------------------------------- the banks of the river and the marsh
    // Distance from open water, by cells, as far as the rock is kept away.
    const far = Math.ceil(ROCK.river / CELL), dist = new Uint8Array(W * N).fill(255), from = new Uint8Array(W * N), wet = [];
    const reach = Math.ceil((BANK.dry + 4) / CELL), shore = [];
    let front = [];
    const bed = []; // cells inside the outline of the river: its slopes run some way in under the water, and stand out of it in places
    for (const rec of waters) {
      if (rec.type !== 'river' && rec.type !== 'marsh' || wet.length > 254) continue;
      wet.push({ level: Number.isFinite(rec.surface) ? rec.surface : 0, marsh: rec.type === 'marsh' });
      eachCellIn(rec.polygon, i0, j0, W, N, (i, j) => { const c = at(i, j); if (dist[c]) { dist[c] = 0; from[c] = wet.length - 1; front.push(c); if (rec.type === 'river') bed.push(c); } });
    }
    for (let d = 1; d <= far && front.length; d++) {
      const next = [];
      for (const c of front) {
        const i = c % W, j = (c - i) / W;
        for (let k = 0; k < 4; k++) {
          const di = k === 0 ? 1 : k === 1 ? -1 : 0, dj = k === 2 ? 1 : k === 3 ? -1 : 0;
          if (i + di < 0 || j + dj < 0 || i + di >= W || j + dj >= N) continue;
          const n = c + di + dj * W;
          if (dist[n] <= d) continue;
          dist[n] = d; from[n] = from[c]; next.push(n);
          if (d <= reach) shore.push(n);
        }
      }
      front = next;
    }
    shore.sort((a, b) => a - b); // row by row, whatever way the water was followed
    const reeds = []; // x, z, size
    const quay = new Uint8Array(W * N); // the working ground along the quays (world/quays.js)
    for (const s of (plan.derivedSources && plan.derivedSources.quays && plan.derivedSources.quays.shapes) || []) eachCellIn(s.ring, i0, j0, W, N, (i, j) => { quay[at(i, j)] = 1; });
    for (const c of shore) {
      const i = i0 + (c % W), j = j0 + Math.floor(c / W), d = dist[c] * CELL;
      if (map[c] && !SOFT.has(map[c]) || shut[c] & KEPT) continue;
      if (!map[c] && !free(i, j)) continue;
      if (quay[c]) { set(c, T.trampled); continue; }
      const x = mid(i), z = mid(j), marsh = wet[from[c]].marsh, up = H(x, z) - wet[from[c]].level;
      const wob = (noise(x * 0.07, z * 0.07, 3) - 0.5) * 7, near = d + wob;
      if (marsh) {
        if (near > MARSH) continue;
        set(c, T.mud);
      } else if (near <= BANK.silt && up <= BANK.low + wob * 0.2) set(c, T.river_silt);
      else if (near <= BANK.dry && up <= BANK.high) set(c, noise(x * 0.05, z * 0.05, 23) > 1 - BANK.sand * 1.1 ? T.sand : T.river_silt);
      else continue;
      if (map[c] !== T.sand && d <= BANK.reeds && noise(x * 0.045, z * 0.045, 17) > 0.42 && hash(i, j, 5) < 0.3) reeds.push(x - 0.8 + 1.6 * hash(i, j, 6), z - 0.8 + 1.6 * hash(i, j, 7), 0.75 + 0.6 * hash(i, j, 8));
    }

    bed.sort((a, b) => a - b);
    const quays = Rome.quays && bed.length ? Rome.quays.banks(plan) : [];
    for (const c of bed) {
      if (shut[c] & (KEPT | FLOOR)) continue;
      const i = i0 + (c % W), j = j0 + Math.floor(c / W), x = mid(i), z = mid(j);
      if (!plan.built(x, z)) continue;
      const up = H(x, z) - wet[from[c]].level;
      if (up < -BANK.under) continue;
      set(c, up > 0.6 && noise(x * 0.05, z * 0.05, 23) > 1 - BANK.sand * 1.1 ? T.sand : T.river_silt);
      // reeds stand in beds, with their feet in the water
      if (up < -0.5 || up > 1 || noise(x * 0.035, z * 0.035, 29) < 0.5 || hash(i, j, 5) > 0.55) continue;
      if (!ground.covered(x, z) && !quays.some((q) => Rome.geom.distToSegment(x, z, q.a, q.b).d < 8)) reeds.push(x - 0.8 + 1.6 * hash(i, j, 6), z - 0.8 + 1.6 * hash(i, j, 7), 0.75 + 0.6 * hash(i, j, 8));
    }

    lap('banks');
    // ---------------------------------------------------------------- bare rock where the hills are steep
    const f = ground.field, cs = f.cellSize, hs = f.heights;
    for (let fj = 0; fj < f.rows - 1; fj++) for (let fi = 0; fi < f.cols - 1; fi++) {
      const k = fj * f.cols + fi, h00 = hs[k], h10 = hs[k + 1], h01 = hs[k + f.cols], h11 = hs[k + f.cols + 1];
      const steep = Math.max(Math.abs(h10 - h00), Math.abs(h11 - h01), Math.abs(h01 - h00), Math.abs(h11 - h10)) / cs;
      if (steep * 1.42 < ROCK.earth) continue;
      const xa = f.originX + fi * cs, za = f.originZ + fj * cs;
      for (let j = Math.floor(za / CELL); j < Math.floor((za + cs) / CELL); j++) for (let i = Math.floor(xa / CELL); i < Math.floor((xa + cs) / CELL); i++) {
        if (!inside(i, j)) continue;
        const c = at(i, j);
        if (map[c] && map[c] !== T.natural && map[c] !== T.pasture || dist[c] <= far || shut[c] & KEPT) continue;
        const x = mid(i), z = mid(j), slope = Math.hypot(H(x + 1, z) - H(x - 1, z), H(x, z + 1) - H(x, z - 1)) / 2;
        if (slope < ROCK.earth + (ROCK.bare - ROCK.earth) * noise(x * 0.12, z * 0.12, 9)) continue;
        if (map[c] || free(i, j)) set(c, T.tufa_rock);
      }
    }

    lap('rock');
    // ---------------------------------------------------------------- a mound of sherds (Mons Testaceus)
    for (const rec of plan.records('landforms') || []) {
      const m = mound(rec, H);
      if (m) eachCellIn(m.ring, i0, j0, W, N, (i, j) => {
        const c = at(i, j), x = mid(i), z = mid(j);
        if (H(x, z) < m.foot + MOUND.foot + 2.5 * noise(x * 0.06, z * 0.06, 13)) return; // the foot of the heap wanders
        if (map[c] ? SOFT.has(map[c]) || map[c] === T.tufa_rock : free(i, j)) set(c, T.sherds);
      });
    }

    // ---------------------------------------------------------------- what stands in the yards, and the fountains
    const yards = sources.yards;
    for (const p of (yards && yards.pieces) || []) for (const it of p.items) {
      const left = it.m && it.o && LEAVES[it.p];
      if (left && hash(Math.round(it.o[0] * 4), Math.round(it.o[2] * 4), 41) < 0.8) stamp(it.o[0], it.o[2], left[1], T[left[0]], 19);
    }
    for (const p of (sources.streetlife && sources.streetlife.pieces) || []) {
      if (!String(p.id).startsWith('lacus@')) continue;
      for (const it of p.items) if (it.m === 'K13_lacus' && it.o) stamp(it.o[0], it.o[2], 3.2, T.mud, 29);
    }

    lap('yards');
    // ---------------------------------------------------------------- paths worn across the open ground of a quarter
    let paths = 0, slivers = 0;
    for (const { res, cells, seed } of open) {
      // where the open ground meets a street or a lane: there people step onto it
      const doors = [];
      for (let k = 0; k < cells.length; k += 2) {
        const I = cells[k], J = cells[k + 1];
        if (hash(I, J, seed) >= 0.35 || !SOFT.has(map[at(I, J)])) continue;
        if (res.classAt(mid(I + 1), mid(J)) || res.classAt(mid(I - 1), mid(J)) || res.classAt(mid(I), mid(J + 1)) || res.classAt(mid(I), mid(J - 1))) doors.push(I, J);
      }
      const want = Math.min(PATHS.most, Math.round((cells.length / 2) * CELL * CELL / PATHS.per)), n = doors.length / 2;
      if (n < 2 || !want) continue;
      let made = 0;
      for (let tryNo = 0; tryNo < want * 8 && made < want; tryNo++) {
        const a = Math.floor(hash(tryNo, 1, seed) * n) * 2, e = Math.floor(hash(tryNo, 2, seed) * n) * 2;
        const ax = mid(doors[a]), az = mid(doors[a + 1]), ex = mid(doors[e]), ez = mid(doors[e + 1]), len = Math.hypot(ex - ax, ez - az);
        if (len < PATHS.short || len > PATHS.long) continue;
        // a slight bend, then every cell on the way has to be open ground of this quarter
        const bend = (hash(tryNo, 3, seed) - 0.5) * 0.3 * len, mx = (ax + ex) / 2 - ((ez - az) / len) * bend, mz = (az + ez) / 2 + ((ex - ax) / len) * bend;
        const way = [];
        let ok = true, last = -1, was = [NaN, NaN], worn = 0, met = 0, on = false;
        for (let s = 0, steps = Math.ceil(len / 0.5); s <= steps && ok; s++) {
          const t = s / steps, x = (1 - t) * (1 - t) * ax + 2 * t * (1 - t) * mx + t * t * ex, z = (1 - t) * (1 - t) * az + 2 * t * (1 - t) * mz + t * t * ez;
          const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
          if (!inside(i, j)) { ok = false; break; }
          const c = at(i, j);
          if (c === last) continue;
          if (map[c] === T.path_worn) { worn++; if (!on) met++; on = true; }
          else { on = false; if (!SOFT.has(map[c])) ok = false; }
          // no cell is reached corner to corner: the path would break there
          if (last >= 0 && i !== was[0] && j !== was[1]) { const c2 = at(i, was[1]); if (SOFT.has(map[c2]) || map[c2] === T.path_worn) way.push(c2); else ok = false; }
          way.push(c); last = c; was = [i, j];
        }
        if (!ok || worn > way.length * 0.4 || met > PATHS.cross) continue; // not along a path that is there already, nor across several
        for (const c of way) set(c, T.path_worn);
        made++;
      }
      paths += made;
    }

    lap('paths');
    // ---------------------------------------------------------------- natural ground beside the types, floors that keep their own, and the cells with nothing else near
    for (let c = 0; c < W * N; c++) if (!map[c] && shut[c] & FLOOR) map[c] = OWN;
    // slivers of bare ground shut in by the floors of a quarter take the floor of their neighbours
    for (let pass = 0; pass < 2; pass++) {
      const fill = [];
      for (let j = j0 + 1; j < j0 + N - 1; j++) for (let i = i0 + 1; i < i0 + W - 1; i++) {
        const c = at(i, j);
        if (map[c]) continue;
        const around = [map[c - 1], map[c + 1], map[c - W], map[c + W]].filter((v) => v > 1 && v !== OWN);
        if (around.length < 3 || !free(i, j)) continue;
        around.sort();
        fill.push(c, around[1]); // of three or four, the middle one is of the kind there is most of
      }
      for (let k = 0; k < fill.length; k += 2) map[fill[k]] = fill[k + 1];
      if (pass === 0) slivers = fill.length / 2;
    }
    // natural ground is said to be so within RING cells of a type: found along the rows, then along the columns
    const rows = new Uint8Array(W * N);
    for (let j = 0; j < N; j++) {
      let last = -1e9;
      for (let i = 0; i < W; i++) {
        const v = map[j * W + i];
        if (v >= 2 && v !== OWN) { count[v] = (count[v] || 0) + 1; for (let k = Math.max(last + RING + 1, i - RING, 0); k < i; k++) rows[j * W + k] = 1; last = i; }
        if (i - last <= RING) rows[j * W + i] = 1;
      }
    }
    for (let i = 0; i < W; i++) {
      let done = -1;
      for (let j = 0; j < N; j++) {
        if (!rows[j * W + i]) continue;
        // every cell from j - RING to j + RING is within reach of the marked one at j
        for (let k = Math.max(done + 1, j - RING, 0); k <= Math.min(N - 1, j + RING); k++) { const c = k * W + i; if (!map[c] && free(i0 + i, j0 + k)) map[c] = T.natural; }
        done = Math.min(N - 1, j + RING);
      }
    }
    lap('ring');
    // a cell is alone if the 24 round it are the same
    const differs = new Uint8Array(W * N);
    for (let j = 0; j < N; j++) {
      const r = j * W;
      for (let i = 0; i < W; i++) {
        const v = map[r + i];
        if ((i + 1 < W && map[r + i + 1] !== v) || (j + 1 < N && map[r + i + W] !== v)) {
          for (let dj = -2; dj <= 3; dj++) {
            if (j + dj < 0 || j + dj >= N) continue;
            const rr = (j + dj) * W;
            for (let di = Math.max(0, i - 2); di <= Math.min(W - 1, i + 3); di++) differs[rr + di] = 1;
          }
        }
      }
    }
    const data = new Uint8Array(W * N);
    for (let c = 0; c < W * N; c++) data[c] = map[c] | (differs[c] ? 0 : ALONE);
    const picture = { data, cols: W, rows: N, x0: i0 * CELL, z0: j0 * CELL, cell: CELL };
    show(picture);
    lap('alone');

    // ---------------------------------------------------------------- the reeds, by chunk
    const pieces = new Map(), standins = new Map();
    if (plan.config.reeds === false) reeds.length = 0; // a plan that plants its own
    if (reeds.length) standins.set('reeds', { id: 'reeds', kind: 'groundcover', title: 'Reeds', category: 'vegetation', description: 'Reeds and rushes on the wet bank of the river.', grade: 'D', sourceIds: [] });
    for (let k = 0; k < reeds.length; k += 3) {
      const x = reeds[k], z = reeds[k + 1];
      if (map[at(Math.floor(x / CELL), Math.floor(z / CELL))] === T.sand || !(shut[at(Math.floor(x / CELL), Math.floor(z / CELL))] & WATER) && !free(Math.floor(x / CELL), Math.floor(z / CELL))) continue;
      const col = plan.chunkCol(x), row = plan.chunkRow(z), id = 'reeds@' + col + ',' + row;
      let p = pieces.get(id);
      if (!p) pieces.set(id, (p = { id, col, row, record: { id: 'reeds' }, items: [], sig: 0 }));
      p.items.push({ x, z, s: reeds[k + 2] });
      p.sig = (p.sig * 31 + Math.round(x * 10) * 7 + Math.round(z * 10)) >>> 0;
    }

    const typeAt = (x, z) => {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL), v = inside(i, j) ? map[at(i, j)] : 0;
      return v === OWN ? 0 : v;
    };
    const stats = { ms: Date.now() - t0, took, cells: count, paths, slivers, reeds: reeds.length / 3 };
    return { pieces: Array.from(pieces.values()), cover: [], standins, map: picture, at: typeAt, bareAt: (x, z) => { const v = typeAt(x, z); return v > 0 && BARE[v - 1]; }, stats };
  }

  /** Reeds: a clump of blades of 1.5 to 2.5 m that lean apart and sway, 18 triangles. Beyond the near level they are left out. */
  function draw(mb, piece, terrain, surf, grade) {
    if (Rome.lod && Rome.lod.cheap(piece)) return;
    const solid = mb.solid, base = surf('reed');
    mb.solid = false;
    mb.owner('groundcover', piece.record.id);
    for (const it of piece.items) {
      const y = terrain.heightAt(it.x, it.z) - 0.1, seed = Math.round(it.x * 8) * 31 + Math.round(it.z * 8);
      for (let k = 0; k < 6; k++) {
        const a = (k + hash(seed, k, 1)) * 1.0472, out = 0.12 + 0.3 * hash(seed, k, 2), h = (1.5 + hash(seed, k, 3)) * it.s, lean = 0.25 + 0.5 * hash(seed, k, 4);
        const cx = it.x + Math.cos(a) * out * 0.5, cz = it.z + Math.sin(a) * out * 0.5, w = 0.07;
        const tip = [cx + Math.cos(a) * lean * it.s, y + h, cz + Math.sin(a) * lean * it.s, 1, Rome.textures.plantSway(h * 3)];
        const foot = [0, 1, 2].map((q) => [cx + Math.cos(a + q * 2.0944) * w, y, cz + Math.sin(a + q * 2.0944) * w, 0.6]);
        for (let q = 0; q < 3; q++) {
          const p0 = foot[q], p1 = foot[(q + 1) % 3], ang = a + (q + 0.5) * 2.0944;
          mb.tri(p0, p1, tip, Math.cos(ang), 0.1, Math.sin(ang), base, grade);
        }
      }
    }
    mb.solid = solid;
  }

  Rome.groundcover = { phase: 'late', index, draw, mound, CELL, OWN };
  if (Rome.derived) Rome.derived.register('groundcover', Rome.groundcover, 'vegetation'); // in front of the trees, which keep off bare ground
})(window.Rome);
