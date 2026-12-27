/**
 * Carts and carriages. The Lex Iulia Municipalis kept wheeled traffic out of
 * Rome by day (from sunrise to about the tenth hour) in the city and the suburbs where houses ran on without a gap,
 * with exceptions for building materials, rubbish and a few privileged riders. So:
 *
 *   outskirts   ox-drawn plaustra, mule carts, stone wagons and travelling carriages (raedae, cisia) on the roads
 *               beyond the continuously built-up edge, day and night, going between that edge and the far end of the road.
 *   centre      by day only: stone and timber wagons between the yards and the building sites, rubble carts to the
 *               river, and now and then a carpentum carrying a matron or a Vestal.
 *   night       what was let in after the tenth hour: from the ends of the roads to the markets and the stores, and from the
 *               quays to the stores, until sunrise. A boy with a lantern goes before each (world/rhythm.js).
 *
 * "Built up" is read from the plan, not drawn here: ground inside a neighbourhood zone of density dense, ordinary,
 * industrial or patrician, or inside a density region that is not low, and within `settings.buffer` m of one. Sparse and
 * outskirt zones, horti and open country are not built up. Change a zone and the cart roads move with it.
 *
 * A vehicle is a pure function of time like a troop (world/troops.js): it shuttles along a street route between its two
 * ends, halting at each, so one far from the camera costs nothing and one that comes into range is put exactly where it
 * would be. It joins `Rome.Vehicles` (render/vehicles.js) as rails of straight segments, and the shader does the rest.
 * Every vehicle is grade D and has no name. People let it pass before they cross (`wait` in render/vehicles.js) and step
 * aside where they walk its way (`_makeWay` in render/crowd.js). Not simulated: carts waiting for people or each other.
 */
(function (Rome) {
  'use strict';

  const SQUARE = 30; // a way through a square counts as this many times its length: carts take it only if there is no other

  const settings = {
    /** Dust raised on a paved road out of the city, as a share of that on an earth road. */
    verge: 0.45,
    /** Metres beyond the built-up zones before a road counts as open country. */
    buffer: 45,
    /** An outskirts route is at least this long and at most this long (m, along the road). */
    route: [450, 3200],
    /** Most outskirts routes, and vehicles on a route per 700 m of it (min, max). */
    maxRoutes: 16,
    perRoute: [3, 6],
    /** Speed, m/s, by kind: plaustrum, raeda, cisium, carpentum, wagon, rubble cart. Oxen walked about 0.9, mules 1.4 to 1.9. */
    speed: [0.95, 1.9, 1.6, 1.3, 0.85, 1.1],
    /** Halt at the ends of a route, s: [city end], [far end]. */
    haltNear: [40, 120],
    haltFar: [60, 200],
    /** Centre vehicles halt this long (s) at a site or a dump. */
    haltSite: [30, 90],
    haltCarpentum: [60, 150],
    /** A vehicle joins the render when within `radius` m of the camera (times the crowd's reach) and leaves beyond `radius + keep`. */
    radius: 650,
    keep: 150,
    /** Centre vehicles run by day only: sunrise to the tenth hour (est: 5.0 to 19.0 solar time in early summer). */
    day: [5.0, 19.0],
    /** Night: how many of the places in `STORES` each road from outside is driven to, the halt (s) there and at the edge of the city. */
    night: { goals: 2, haltStore: [40, 120], haltGate: [20, 90] },
    /** When the hour of the law comes, those in sight within `seen` m stay (or stay away) until nobody looks, for `grace` s at most. */
    seen: 300, grace: 120,
    /** Lane offset from the road axis, m (kept inside the carriageway), and the step between segments, m. */
    lane: 1.5,
    step: 6,
    trackStep: 2.5, // on a rural road, whose ruts bend more
    /** Staging yards where an outskirts road meets the built-up edge: carts wait there for the city to open to them. */
    yard: {
      slots: 10,
      /** Metres from the road's first point to the first row, between columns, from the carriageway edge to the first row, between rows. */
      start: 16, column: 7.5, off: 6, row: 5.5,
      /** How much further along the road a yard may move (m) to find free ground. */
      shift: 300,
      /** Share of the slots taken by the hour (solar): filling through the late night and the day, emptied after the tenth hour as the carts go in. */
      curve: [[0, 0], [1, 0.1], [16.3, 1], [22.5, 0], [24, 0]],
    },
  };

  // Kinds (the same numbers as render/vehicles.js): 0 plaustrum, 1 raeda, 2 cisium, 3 carpentum, 4 wagon, 5 rubble cart.
  // Loads: 0 none, 1 sacks, 2 amphorae, 3 timber, 4 stone blocks, 5 rubble.
  /** Mix on a road by name: weights for plaustrum, raeda, cisium, wagon. The Tiburtina brought travertine from Tibur. */
  const MIX = [
    [/tiburtina/i, [3, 1, 1, 4]],
    [/ostiensis|portuensis/i, [5, 1, 2, 3]],
    [/appia|latina|ardeatina|labicana|praenestina|tusculana/i, [3, 3, 3, 1]],
    [/flaminia|salaria|nomentana/i, [2, 4, 3, 1]],
    [/^/, [4, 2, 3, 1]],
  ];
  const LOADS = { 0: [[1, 3], [2, 3], [3, 1], [0, 1]], 2: [[0, 3], [1, 2], [2, 2]], 4: [[4, 3], [3, 2]] };

  /** Centre jobs, found by name in the plan (never by coordinates). Work going on in AD 210/211 is an estimate (grade D). */
  const SITES = [/septizodium/i, /domus severiana/i, /templum pacis/i];
  const YARDS = [/marble and stone yards/i, /emporium quays/i, /horrea by the vicus tuscus/i];
  const DUMPS = [/boarium river quays/i, /holitorium river market/i];
  /** Where the carts of the night unload, and what (loads as above): the markets, the storehouses, a building site. */
  const STORES = [[/^macellum magnum/i, 1], [/^macellum liviae/i, 1], [/^horrea agrippiana/i, 1], [/^horrea piperataria/i, 2], [/^porticus minucia frumentaria/i, 1], [/^cellae vinariae/i, 2], [/^septizodium/i, 4], [/^forum traiani/i, 1]];
  const QUAY = /emporium quays/i;
  const CARPENTA = [[/domus augustana/i, /forum traiani/i], [/atrium vestae/i, /^pantheon/i]];

  const rng = (seed) => Rome.crowdgen.rng(seed);
  const DRIVERS = [[1, 4], [2, 3], [6, 2], [3, 2], [0, 1], [5, 1], [9, 2], [11, 1], [15, 2]]; // the wool of a driver's tunic (schema.js, WOOLS) and how common
  const pick = (r, table) => { let t = 0; for (const [, w] of table) t += w; let x = r * t; for (const [v, w] of table) { x -= w; if (x <= 0) return v; } return table[table.length - 1][0]; };
  const between = (r, [a, b]) => a + r * (b - a);

  // ---- where the city is built up -----------------------------------------------------------------------------

  function pip(ring, x, z) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  function segDist(x, z, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    let t = l2 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
  }

  const BUILT = new Set(['dense', 'ordinary', 'industrial', 'patrician']);

  /** The same, with the great squares and monuments, and the thinly built quarters inside the city: all but the outskirts. */
  const CITY = new Set([...BUILT, 'central', 'monumental', 'sparse']);

  /** { dist(x, z): metres to the nearest built-up ground (0 inside), isBuilt(x, z) } from the plan's zones. */
  const builtUp = (plan) => groundOf(plan, '_builtUp', BUILT);
  /** The same for the whole city, its monuments too (`CITY`): where those go about who belong in its streets only (world/processions.js). */
  const cityOf = (plan) => groundOf(plan, '_cityGround', CITY);

  function groundOf(plan, key, sorts) {
    if (plan[key] && plan[key].records === plan._records) return plan[key];
    const rings = [];
    for (const n of plan.records('neighbourhoods')) if (sorts.has(n.density) && n.polygon) rings.push(n.polygon);
    for (const r of plan.records('regions')) if (r.density && r.density !== 'low' && r.polygon) rings.push(r.polygon);
    const boxes = rings.map((p) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return [x0, z0, x1, z1]; });
    const dist = (x, z) => {
      let best = 1e9;
      for (let k = 0; k < rings.length; k++) {
        const b = boxes[k], p = rings[k];
        if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && pip(p, x, z)) return 0;
        if (x < b[0] - best || x > b[2] + best || z < b[1] - best || z > b[3] + best) continue;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++) best = Math.min(best, segDist(x, z, p[i], p[j]));
      }
      return best;
    };
    const out = { records: plan._records, dist, isBuilt: (x, z) => dist(x, z) <= settings.buffer };
    plan[key] = out;
    return out;
  }

  // ---- a vehicle -------------------------------------------------------------------------------------------------

  const all = [];
  let builtNow = null; // the built-up ground of the plan last built

  /** How far beside the middle of a street a cart drives where its carriageway is `half` m to either side; 0: a rural road, in the middle. */
  const laneAt = (half) => (half ? Math.min(settings.lane, Math.max(0.2, half - 1.1)) : 0);

  class Vehicle {
    /** `steps` are the street edges of the route from end A to end B ({ edge, forward }); `job` carries the kind, load and halts. */
    constructor(id, job, steps, seed, terrain) {
      this.id = id;
      this.kind = job.kind;
      this.load = job.load;
      this.dayOnly = !!job.dayOnly;
      this.nightOnly = !!job.nightOnly;
      this.where = job.where; // 'outskirts' or 'centre', for reading and debugging
      this.label = job.label;
      const rand = rng(seed);
      this.v = settings.speed[job.kind] * (0.92 + rand() * 0.16);
      const X = [], Z = [], Y = [], CH = [], BARE = []; // 1 where the road is earth or gravel
      for (const step of steps) {
        const S = step.edge.samples, H = Rome.roads.heights(step.edge, terrain), bare = Rome.roadkinds.of(step.edge.kind).unpaved ? 1 : 0; // the paving as it is drawn
        for (let i = 0; i < S.length; i++) {
          const s = S[step.forward ? i : S.length - 1 - i];
          if (X.length && Math.hypot(X[X.length - 1] - s.x, Z[Z.length - 1] - s.z) < 0.4) continue;
          X.push(s.x); Z.push(s.z); Y.push(H[step.forward ? i : S.length - 1 - i]); CH.push(step.edge.worn ? 0 : Math.max(0.5, s.carriage > 0 ? s.carriage : s.half)); BARE.push(bare); // width 0: on a rural road one keeps to the middle, between the ruts
        }
      }
      this.x = X; this.z = Z; this.y = Y; this.ch = CH; this.bare = BARE;
      const n = X.length;
      this.n = n;
      this.cum = [0];
      for (let i = 1; i < n; i++) this.cum.push(this.cum[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]));
      this.L = this.cum[n - 1];
      this.h0 = between(rand(), job.haltA);
      this.h1 = between(rand(), job.haltB);
      this.T = 2 * this.L / this.v + this.h0 + this.h1;
      this.offset = rand() * this.T;
      this.look = [pick(rand(), DRIVERS), Math.floor(rand() * 3), job.load, 0.96 + rand() * 0.08];
      this.phase = rand() * 6.2832;
      all.push(this);
    }

    /** Where on the route the vehicle is at time `u` (route time): arc length s from end A, direction +1 or -1, and whether it is moving. */
    state(u) {
      const c = Math.floor(u / this.T), r = u - c * this.T, tm = this.L / this.v, h0 = this.h0, h1 = this.h1;
      let s, dir, moving = true, end;
      if (r < h0) { s = 0; dir = 1; moving = false; end = h0 - r; }
      else if (r < h0 + tm) { s = (r - h0) * this.v; dir = 1; }
      else if (r < h0 + tm + h1) { s = this.L; dir = -1; moving = false; end = h0 + tm + h1 - r; }
      else { s = this.L - (r - h0 - tm - h1) * this.v; dir = -1; }
      return { s: Math.max(0, Math.min(this.L, s)), dir, moving, end, cycle: c, r };
    }

    /** Metres driven by route time `u` (for the wheels and the animals' gait). */
    driven(u) {
      const c = Math.floor(u / this.T), r = u - c * this.T, tm = this.L / this.v, h0 = this.h0, h1 = this.h1;
      let d = c * 2 * this.L;
      if (r < h0) return d;
      if (r < h0 + tm) return d + (r - h0) * this.v;
      d += this.L;
      if (r < h0 + tm + h1) return d;
      return d + (r - h0 - tm - h1) * this.v;
    }

    _index(s) {
      let lo = 0, hi = this.n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
      return lo;
    }

    /** [x, y, z, tx, tz] at arc length s, in the lane of direction `dir`. */
    place(s, dir) {
      const i = this._index(Math.min(s, this.L - 1e-6)), j = Math.min(i + 1, this.n - 1);
      const seg = this.cum[j] - this.cum[i] || 1, f = Math.min(1, Math.max(0, (s - this.cum[i]) / seg));
      const dx = this.x[j] - this.x[i], dz = this.z[j] - this.z[i], l = Math.hypot(dx, dz) || 1;
      const tx = dx / l, tz = dz / l;
      const lat = (dir > 0 ? -1 : 1) * laneAt(Math.min(this.ch[i], this.ch[j]));
      return [this.x[i] + dx * f - tz * lat, this.y[i] + (this.y[j] - this.y[i]) * f, this.z[i] + dz * f + tx * lat, tx, tz];
    }

    /** Position (x, z) at world time `t`, for the camera test. */
    at(t) { const p = this.place(this.state(t + this.offset).s, 1); return [p[0], p[2]]; }

    /** The next straight segment from time `t`: { seg: [ax ay az t0 bx by bz dur], at, dist }. */
    next(t) {
      const u = t + this.offset, st = this.state(u), dist = this.driven(u);
      const dir = st.dir, a = this.place(st.s, dir);
      if (!st.moving) {
        const s2 = Math.max(0, Math.min(this.L, st.s + dir * 0.5)), b = this.place(s2, dir);
        const fx = s2 === st.s ? a[0] + a[3] * dir : b[0], fz = s2 === st.s ? a[2] + a[4] * dir : b[2];
        return { seg: [a[0], a[1], a[2], t, fx, a[1], fz, 0], at: t + st.end + 0.02, dist };
      }
      let s1 = st.s + dir * (this.ch[this._index(st.s)] ? settings.step : settings.trackStep);
      s1 = dir > 0 ? Math.min(s1, this.L) : Math.max(s1, 0);
      const dur = Math.max(0.2, Math.abs(s1 - st.s) / this.v), b = this.place(s1, dir);
      return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], dur], at: t + dur, dist, dust: this.dustAt(st.s, a) };
    }

    /** How much dust is raised at arc length `s` (0 to 1): most on earth and gravel, a little on the paved roads out of the city (render/dust.js). */
    dustAt(s, p) {
      if (this.bare[this._index(s)]) return 1;
      return builtNow && builtNow.dist(p[0], p[2]) > settings.buffer + 25 ? settings.verge : 0;
    }
  }

  // ---- staging yards -------------------------------------------------------------------------------------------

  /** Share of a yard's slots taken at solar hour `h`. */
  function yardFill(h) {
    const c = settings.yard.curve;
    for (let i = 1; i < c.length; i++) if (h <= c[i][0]) return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (h - c[i - 1][0]) / (c[i][0] - c[i - 1][0] || 1);
    return 0;
  }

  /** A cart standing in a yard: the render sees it as a vehicle that never moves. Present while the yard's fill is above its `threshold`. */
  class Parked {
    constructor(id, kind, load, pos, facing, threshold, seed, where) {
      const rand = rng(seed);
      this.id = id; this.kind = kind; this.load = load; this.where = 'yard'; this.label = where; this.parked = true;
      this.pos = pos; this.facing = facing; this.threshold = threshold; this.v = 0;
      this.look = [pick(rand(), DRIVERS), Math.floor(rand() * 3), load, 0.96 + rand() * 0.08];
      this.phase = rand() * 6.2832;
    }
    occupied() { const s = Rome.sky; return yardFill(s && typeof s.hour === 'number' ? s.hour : 12) > this.threshold; }
    at() { return [this.pos[0], this.pos[2]]; }
    next(t) {
      const p = this.pos, f = this.facing;
      return { seg: [p[0], p[1], p[2], t, p[0] + f[0], p[1], p[2] + f[1], 0], at: t + 3600, dist: 0 };
    }
  }

  // Derived sources that come after the yards or keep off them, and the yards' own shapes: never in a yard's way, so
  // working the yards out again later gives the same places.
  const LATER = new Set(['cartyards', 'tombs', 'streetlife', 'farms', 'statues', 'decor', 'vegetation', 'planting']);

  /** `taken(x, z)`: is something on the ground there (a street, a building, a quarter's lots, an aqueduct, the street-edge fill)? */
  function groundTaken(plan) {
    const B = 32, grid = new Map();
    const add = (ring) => {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      const it = { ring, x0, x1, z0, z1 };
      for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) {
        const k = i + ',' + j;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(it);
      }
    };
    for (const s of Rome.occupancy.shapes(plan)) {
      if (LATER.has(s.kind) && !(s.kind === 'tombs' && s.record)) continue; // a tomb set down by hand is there already
      const r = s.rect;
      add(s.ring || [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
    }
    for (const ring of (plan.fill && plan.fill.cover) || []) add(ring);
    return (x, z) => (grid.get(Math.floor(x / B) + ',' + Math.floor(z / B)) || []).some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && pip(q.ring, x, z));
  }

  /** Ground plan of a yard in its frame, [u0, u1, w0, w1] in metres (sizes are estimates; drawn by world/cartyards.js). */
  const YARD_PARTS = { surface: [10, 52, 1.5, 17], stabulum: [16, 40, 19, 26], caupona: [40, 52, 19, 27], office: [4, 9, 3, 8] };

  /** (u, w) of a yard -> [x, z]: u metres along the road (`def.from` at `def.base`), w metres out from the carriageway edge. */
  function yardMap(def) {
    const [bx, bz] = def.base, [tx, tz] = def.t, k = def.side;
    return (u, w) => [bx + tx * (u - def.from) - tz * k * (def.e + w), bz + tz * (u - def.from) + tx * k * (def.e + w)];
  }

  /**
   * The yard at the city end of `veh`'s route: slots in two rows beside the road. Of both sides of the road and a few
   * places along it, the one where the ground is freest and flattest; where the road bends towards it, it stands further off.
   */
  function makeYard(veh, terrain, kinds, rand, list, taken, defs) {
    const Y = settings.yard;
    let best = null;
    for (let shift = 0; shift <= Y.shift; shift += 30) {
      if (shift && veh.L < Y.start + shift + 60) break;
      const s = Y.start + shift, p = veh.place(s, 1), q = veh.place(s, -1); // the two lanes: the road's axis is between them
      for (const side of [1, -1]) for (let off = 0; off <= 6; off += 1) {
        const def = { base: [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2], y: p[1], t: [p[3], p[4]], side, e: veh.ch[veh._index(s)] + off, label: veh.label, from: Y.start };
        const at = yardMap(def);
        let cost = shift / 10 + off;
        for (const [u0, u1, w0, w1] of Object.values(YARD_PARTS)) {
          const nu = Math.ceil((u1 - u0) / 3), nw = Math.ceil((w1 - w0) / 3);
          let lo = Infinity, hi = -Infinity;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
            const [x, z] = at(u0 + ((u1 - u0) * i) / nu, w0 + ((w1 - w0) * j) / nw), h = terrain.heightAt(x, z);
            if (taken(x, z)) cost += 3;
            lo = Math.min(lo, h); hi = Math.max(hi, h);
          }
          cost += Math.max(0, hi - lo - 1) * 6;
        }
        if (!best || cost < best.cost) best = { cost, def };
      }
    }
    const def = best.def, at = yardMap(def), [tx, tz] = def.t;
    const n = Y.slots, slots = [];
    for (let k = 0; k < n; k++) {
      const col = Math.floor(k / 2), row = k % 2;
      const [x, z] = at(Y.start + col * Y.column, Y.off + row * Y.row);
      if (taken(x, z)) continue;
      // face the road end (towards the city), turned a little so the row looks parked and not drilled
      const a = Math.atan2(-tx, -tz) + (rand() - 0.5) * 0.5 + (row ? 0.15 : -0.15);
      slots.push({ x, z, f: [Math.sin(a), Math.cos(a)] });
    }
    if (slots.length < n / 2) return; // houses or streets all along the road here: no room for a yard
    defs.push(def);
    const order = slots.map((_, i) => i).sort(() => rand() - 0.5);
    slots.forEach((sl, i) => {
      const kind = pick(rand(), kinds), load = loadFor(rand, kind);
      list.push(new Parked(list.length, kind, load, [sl.x, terrain.heightAt(sl.x, sl.z), sl.z], sl.f, (order[i] + 0.5) / slots.length * 0.98, Rome.crowdgen.hash('park' + list.length), veh.label));
    });
  }

  // ---- finding the routes ------------------------------------------------------------------------------------------

  function mainPart(plan) {
    const seen = new Set();
    let main = [];
    for (const n0 of plan.roads.nodes) {
      if (seen.has(n0) || !n0.ends || !n0.ends.length) continue;
      const part = [n0], stack = [n0];
      seen.add(n0);
      while (stack.length) {
        const n = stack.pop();
        for (const e of n.ends) {
          const m = e.end === 0 ? e.edge.to : e.edge.from;
          if (m && !seen.has(m)) { seen.add(m); part.push(m); stack.push(m); }
        }
      }
      if (part.length > main.length) main = part;
    }
    return main;
  }

  /** Is the edge open country: most of its samples (every 6th) beyond the buffer of the built-up zones. */
  function edgeOpen(edge, bu) {
    const S = edge.samples;
    if (!S || S.length < 3) return false;
    let open = 0, n = 0;
    for (let i = 0; i < S.length; i += 6) { n++; if (bu.dist(S[i].x, S[i].z) > settings.buffer) open++; }
    return open / n >= 0.7;
  }

  /** From each node on the city edge, the farthest node reached over open roads: [{ steps, len, name, from, to }]. */
  function outskirtsRoutes(plan, bu) {
    // where only a rural road (K01j) leaves a great road, that road simply goes on: `past` looks through to the next real junction
    const through = (n) => { const l = n.ends.filter((q) => !Rome.roadkinds.of(q.edge.kind).rural); return l.length === 2 && l.length < n.ends.length ? l : null; };
    // the edges of one road between two real junctions, which are open country or not together
    const whole = new Map();
    for (const e of plan.roads.edges) {
      if (whole.has(e)) continue;
      const chain = [e];
      whole.set(e, chain);
      for (const way of [0, 1]) {
        let on = e, m = way ? e.to : e.from, l;
        while (m && (l = through(m))) {
          const q = l[0].edge === on ? l[1] : l[0];
          if (whole.has(q.edge)) break;
          chain.push(q.edge);
          whole.set(q.edge, chain);
          on = q.edge;
          m = q.end === 0 ? on.to : on.from;
        }
      }
    }
    const open = new Map();
    for (const e of plan.roads.edges) open.set(e, !e.unseen && !Rome.roadkinds.of(e.kind).draw.stairs && !Rome.roadkinds.of(e.kind).rural && e.kind !== 'footpath' && e.record && e.record.kind !== 'footpath' && edgeOpen({ samples: whole.get(e).flatMap((q) => q.samples || []) }, bu));
    const starts = [];
    const past = (q) => {
      let m = q.end === 0 ? q.edge.to : q.edge.from, l;
      for (let k = 0; k < 40 && m && (l = through(m)); k++) { q = l[0].edge === q.edge ? l[1] : l[0]; m = q.end === 0 ? q.edge.to : q.edge.from; }
      return m;
    };
    // a start is a junction at the city edge with open road leading out (and the road coming in, or the road simply beginning there)
    for (const n of plan.roads.nodes) {
      if (!n.ends || !n.ends.length || through(n)) continue;
      const eo = n.ends.filter((q) => open.get(q.edge)), ei = n.ends.filter((q) => !open.get(q.edge));
      const dn = bu.dist(n.x, n.z);
      if (!eo.length || dn >= settings.buffer * 4) continue;
      const outward = eo.every((q) => { const m = past(q); return !m || bu.dist(m.x, m.z) >= dn - 1; });
      if ((ei.length || n.ends.length === 1 || outward) && outward) starts.push(n);
    }
    const out = [], usedFar = new Set();
    for (const B of starts) {
      const dist = new Map([[B, 0]]), via = new Map(), todo = [B];
      while (todo.length) {
        let k = 0;
        for (let i = 1; i < todo.length; i++) if (dist.get(todo[i]) < dist.get(todo[k])) k = i;
        const n = todo.splice(k, 1)[0], d = dist.get(n);
        for (const q of n.ends) {
          const e = q.edge, m = q.end === 0 ? e.to : e.from;
          if (!m || !open.get(e) || !e.samples || e.samples.length < 2) continue;
          const nd = d + e.len;
          if (nd > settings.route[1] || nd >= (dist.has(m) ? dist.get(m) : Infinity)) continue;
          dist.set(m, nd); via.set(m, { edge: e, forward: q.end === 0, from: n }); todo.push(m);
        }
      }
      let A = null;
      for (const [n, d] of dist) if (d >= settings.route[0] && (!A || d > dist.get(A))) A = n;
      if (!A || usedFar.has(A)) continue;
      const steps = [];
      for (let n = A; n !== B;) { const v = via.get(n); steps.push({ edge: v.edge, forward: v.forward }); n = v.from; }
      steps.reverse();
      usedFar.add(A);
      // end A of the vehicle is the city end, so it is the start of this list
      let name = '', best = 0; // named for its longest stretch between two real junctions
      for (const st of steps) {
        const l = whole.get(st.edge).reduce((sum, e) => sum + e.len, 0);
        if (l > best && st.edge.record && st.edge.record.name) { best = l; name = st.edge.record.name; }
      }
      out.push({ steps, len: dist.get(A), name });
    }
    out.sort((a, b) => b.len - a.len);
    return out.slice(0, settings.maxRoutes);
  }

  function centroidOf(plan, source, re, field) {
    const rec = plan.records(source).find((r) => re.test(r[field] || ''));
    if (!rec) return null;
    const p = source === 'landmarks' ? rec.position : Rome.geom.centroid(rec.polygon);
    return Rome.schema.isPoint(p) ? { name: rec[field], p } : null;
  }

  function loadFor(rand, kind) {
    const t = LOADS[kind];
    return t ? pick(rand(), t) : kind === 5 ? 5 : 0;
  }

  /** The carts of the night: from the city end of each road in `routes`, and from the quays, to the nearest of `STORES` and another one. */
  function night(plan, main, routes, quay, make) {
    const S = settings.night, stores = [], starts = [], r = rng(Rome.crowdgen.hash('night carts'));
    for (const [re, load] of STORES) {
      const q = centroidOf(plan, 'landmarks', re, 'name'), n = q && Rome.troops.nearestNode(main, q.p[0], q.p[1]);
      if (n) stores.push({ name: q.name, n, load });
    }
    for (const R of routes) { const s = R.steps[0]; starts.push({ name: R.name, n: s.forward ? s.edge.from : s.edge.to }); }
    if (quay) for (let i = 0; i < 2; i++) starts.push({ name: quay.name, n: Rome.troops.nearestNode(main, quay.p[0], quay.p[1]) });
    const off = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    for (const A of starts) {
      const near = stores.slice().sort((a, b) => off(a.n, A.n) - off(b.n, A.n)), goals = [near.shift()];
      while (goals.length < S.goals && near.length) goals.push(near.splice(Math.floor(r() * near.length), 1)[0]);
      for (const B of goals) {
        const steps = B && A.n !== B.n && Rome.troops.route(A.n, B.n, SQUARE);
        if (!steps || !steps.length) continue;
        const kind = B.load === 4 ? 4 : pick(r(), [[0, 5], [2, 2]]);
        make({ kind, load: B.load, nightOnly: true, where: 'night', label: A.name + ' to ' + B.name, haltA: S.haltGate, haltB: S.haltStore }, steps, 'n' + A.name + B.name);
      }
    }
  }

  /** All vehicles of a plan, worked out once and kept on the plan. */
  function build(plan, terrain) {
    if (plan._carts && plan._carts.roads === plan.roads) return plan._carts.list;
    const list = [];
    plan._carts = { roads: plan.roads, list, routes: [], yardDefs: [] };
    if (!plan.roads || !plan.roads.nodes || !Rome.troops || !Rome.crowdgen) return list;
    all.length = 0;
    const main = mainPart(plan), bu = builtNow = builtUp(plan);
    const rand = rng(Rome.crowdgen.hash('carts'));
    const make = (job, steps, tag) => list.push(new Vehicle(list.length, job, steps, Rome.crowdgen.hash('cart' + tag + list.length), terrain));

    // outskirts, and a staging yard where each road starts at the city edge
    const yardKeys = new Set(), taken = plan._carts.taken = groundTaken(plan);
    const outside = outskirtsRoutes(plan, bu);
    for (const R of outside) {
      const mix = MIX.find((m) => m[0].test(R.name))[1];
      const count = Math.max(settings.perRoute[0], Math.min(settings.perRoute[1], 2 + Math.floor(R.len / 600)));
      plan._carts.routes.push({ name: R.name, len: Math.round(R.len), vehicles: count });
      const kinds = [[0, mix[0]], [1, mix[1]], [2, mix[2]], [4, mix[3]]];
      for (let i = 0; i < count; i++) {
        const kind = pick(rand(), kinds);
        make({ kind, load: loadFor(rand, kind), where: 'outskirts', label: R.name, haltA: settings.haltNear, haltB: settings.haltFar }, R.steps, 'o' + R.name);
      }
      const first = list[list.length - 1], at = first.place(0, 1), key = Math.round(at[0] / 70) + ',' + Math.round(at[2] / 70);
      if (!yardKeys.has(key) && first.L > settings.yard.start + 40) { yardKeys.add(key); makeYard(first, terrain, kinds, rand, list, taken, plan._carts.yardDefs); }
    }

    // centre, by day: the exceptions in the law
    const nodeOf = (a) => a && Rome.troops.nearestNode(main, a.p[0], a.p[1]);
    const lm = (re) => centroidOf(plan, 'landmarks', re, 'name'), nb = (re) => centroidOf(plan, 'neighbourhoods', re, 'title');
    const pairs = [];
    const sites = SITES.map(lm).filter(Boolean), yards = YARDS.map(nb).filter(Boolean), dumps = DUMPS.map(nb).filter(Boolean);
    sites.forEach((s, i) => { // stone and timber to each site, rubble away from it
      const y = yards[i % Math.max(1, yards.length)], d = dumps[i % Math.max(1, dumps.length)];
      if (y) pairs.push({ a: y, b: s, kind: 4, load: i % 2 ? 3 : 4 }, { a: yards[(i + 1) % yards.length], b: s, kind: 0, load: 3 });
      if (d) pairs.push({ a: s, b: d, kind: 5, load: 5 }, { a: s, b: d, kind: 5, load: 5 });
    });
    const subura = nb(/^subura$/i);
    if (subura && dumps[0]) pairs.push({ a: subura, b: dumps[0], kind: 5, load: 5 });
    for (const [ra, rb] of CARPENTA) {
      const a = lm(ra) || nb(ra), b = lm(rb) || nb(rb);
      if (a && b) pairs.push({ a, b, kind: 3, load: 0, carpentum: true });
    }
    const cache = new Map();
    for (const P of pairs) {
      const na = nodeOf(P.a), nb2 = nodeOf(P.b);
      if (!na || !nb2 || na === nb2) continue;
      const key = na.x + ',' + na.z + ',' + nb2.x + ',' + nb2.z;
      if (!cache.has(key)) cache.set(key, Rome.troops.route(na, nb2, SQUARE));
      const steps = cache.get(key);
      if (!steps || !steps.length) continue;
      make({ kind: P.kind, load: P.load, dayOnly: true, where: 'centre', label: P.a.name + ' to ' + P.b.name, haltA: P.carpentum ? settings.haltCarpentum : settings.haltSite, haltB: P.carpentum ? settings.haltCarpentum : settings.haltSite }, steps, 'c' + key);
    }
    night(plan, main, outside, nb(QUAY), make);
    return list;
  }

  function isDay() {
    const s = Rome.sky;
    if (!s || typeof s.hour !== 'number') return true;
    return s.hour >= settings.day[0] && s.hour <= settings.day[1];
  }

  let wasDay = null, hourWas = 0, turned = -Infinity; // the scan before, and when the hour of the law came by itself (not by hand)

  /** Puts vehicles near the camera into `vehicles` (render/vehicles.js) and takes the others out. Called by CrowdSystem. `ahead`: the way the camera looks. */
  function scan(plan, terrain, vehicles, cam, now, reach, ahead) {
    const k = reach || 1, day = isDay(), hour = Rome.sky && typeof Rome.sky.hour === 'number' ? Rome.sky.hour : 12, S = settings;
    if (wasDay !== null && day !== wasDay) turned = Math.abs(hour - hourWas) < 0.3 ? now : -Infinity;
    wasDay = day; hourWas = hour;
    const turning = !!ahead && now - turned < S.grace;
    const seen = (p) => { const dx = p[0] - cam.x, dz = p[1] - cam.z; return turning && dx * dx + dz * dz < S.seen * S.seen && dx * ahead.x + dz * ahead.z > -6; };
    const h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z));
    for (const v of build(plan, terrain)) {
      const key = v.id;
      const has = vehicles.has(key);
      if (v.parked && !v.occupied()) { if (has) vehicles.drop(key); continue; }
      if ((v.dayOnly && !day) || (v.nightOnly && day)) { if (has && !seen(v.at(now))) vehicles.drop(key); continue; }
      const p = v.at(now), d = plan.built(p[0], p[1]) ? Math.hypot(p[0] - cam.x, p[1] - cam.z, h) : Infinity;
      if (!has && d <= settings.radius * k && !((v.dayOnly || v.nightOnly) && seen(p))) vehicles.add(key, v, now);
      else if (has && d > (settings.radius + settings.keep) * k) vehicles.drop(key);
    }
  }

  Rome.carts = { build, laneAt, yardDefs: (plan, terrain) => { build(plan, terrain); return plan._carts.yardDefs; }, yardMap, YARD_PARTS, scan, builtUp, cityOf, groundTaken, outskirtsRoutes, settings, Vehicle, Parked, yardFill, isDay };
})(window.Rome);
