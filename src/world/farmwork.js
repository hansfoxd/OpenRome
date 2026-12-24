/**
 * Work on the land: the people in the fields and the carts of the farms.
 * Nothing is placed by hand and nothing is stored: all of it is grade D and follows the farmland (world/farms.js).
 *
 *   gangs   two to five people in some of the fields, by day. Each keeps to a lane between two rows, works at a place for a while
 *           and moves on a step or two: hoeing under the vines and trees, weeding and picking in the beds, gathering what the
 *           reapers left, raking hay. One of a gang may carry things to and from the edge. They are rows of the crowd
 *           (render/crowd.js, roles 9 and 10), so they cost no draw call.
 *   carts   ox carts and mule carts that belong to a farm (vehicles of world/carts.js). Each goes from the gate of its farm along the
 *           rural roads to the city's edge or to another farm, and back. A rural road is one cart wide, so none is on the
 *           way of two of them: they never meet there.
 *
 * `scan` runs twice a second with the crowd's (ecs/systems/crowd.js).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Share of the fields with a gang, people in one, metres from the camera (times the crowd's reach) to which they are out, and kept beyond it. */
    share: 0.24, gang: [2, 5], radius: 300, keep: 50,
    /** Hours of work (solar), and how much earlier or later a gang begins and stops. */
    hours: [5.4, 18.2], spread: 0.8,
    /** Seconds at one place, metres to the next, walking speed there, share of carriers in a gang. */
    stay: [10, 26], step: [0.8, 1.8], pace: 0.7, carriers: 0.2,
    /** Carts at most, share of them that go to the city's edge, and how long the ways are (m along the road): to a neighbour, to the city. */
    carts: 48, market: 0.55, visit: [220, 1300], trip: [200, 2600],
    /** Halts, s: at the farm, at the other end. */
    haltFarm: [60, 260], haltEnd: [60, 180],
  };

  // By crop: where the lanes between the rows lie (m between them, and the first from the edge), who works there and what they do.
  // `dig`: share of the time with the hoe, the rest bent to the ground; `carry`: what the carrier has.
  const CROPS = {
    vineyard: { pitch: 3, from: 2, half: true, dig: 0.8, carry: 'basket', inset: 2 },
    garden: { pitch: 2, from: 0, dig: 0.4, carry: 'yoke' },
    flowers: { pitch: 2, from: 0, dig: 0.15, carry: 'basket' },
    plough: { pitch: 1.8, from: 0, dig: 0.1, carry: 'load on the back' },
    orchard: { pitch: 9.135, from: 4, half: true, dig: 0.7, carry: 'basket', loose: true },
    fruit: { pitch: 8.265, from: 4, half: true, dig: 0.3, carry: 'basket', loose: true },
    meadow: { pitch: 3, from: 3, dig: 0.7, carry: 'load on the back' },
    osier: { pitch: 2.8, from: 2, half: true, dig: 0, carry: 'load on the back', inset: 2 },
  };
  const DIG = 9, LOW = 10; // roles of a crowd row
  const FLOOR = 0.1; // m of a field above the ground as it is drawn

  const { rng, hash } = Rome.crowdgen;
  const range = (r, [a, b]) => a + r() * (b - a);

  // ------------------------------------------------------------------ gangs
  /** The people of one field. */
  class Gang {
    constructor(parcel, n, terrain) {
      this.p = parcel; this.terrain = terrain;
      this.key = 'gang-' + n;
      const r = (this.r = rng(hash(this.key)));
      this.x = parcel.cx; this.z = parcel.cz;
      this.ca = Math.cos(parcel.ang); this.sa = Math.sin(parcel.ang);
      this.hours = settings.hours.map((h) => h + (r() - 0.5) * settings.spread);
    }

    world(u, v) {
      const p = this.p, x = p.cx + this.ca * u - this.sa * v, z = p.cz + this.sa * u + this.ca * v;
      return [x, this.terrain.meshHeightAt(x, z) + FLOOR, z];
    }

    /** The lanes of the field that are long enough: [v, from u, to u], cut off where the farmyard is. */
    lanes() {
      const p = this.p, C = CROPS[p.type], s = p.stead, inset = 1 + (C.inset || 0), out = [], len = p.v1 - p.v0;
      const across = C.loose || C.pitch === 3 && !C.half ? len : len - 2 * C.from, count = Math.max(1, Math.round(across / C.pitch)), pitch = C.loose ? C.pitch : across / count;
      for (let k = 0; k <= count; k++) {
        const v = p.v0 + C.from + pitch * (k + (C.half ? 0.5 : 0));
        if (v < p.v0 + 0.8 || v > p.v1 - 0.8) continue;
        let a = p.u0 + inset, b = p.u1 - inset;
        if (s && v > s.v0 - 2 && v < s.v1 + 2) { if (s.u0 - p.u0 > p.u1 - s.u1) b = Math.min(b, s.u0 - 3); else a = Math.max(a, s.u1 + 3); }
        if (b - a > 6) out.push([v, a, b]);
      }
      return out;
    }

    people() {
      const r = this.r, lanes = this.lanes(), out = [];
      if (!lanes.length) return out;
      const n = Math.round(range(r, settings.gang)), first = Math.floor(r() * lanes.length), at = r();
      for (let i = 0; i < n; i++) {
        const lane = lanes[(first + i) % lanes.length];
        out.push(i > 0 && r() < settings.carriers ? new Carrier(this, lane, at) : new Hand(this, lane, at));
      }
      return out;
    }
  }

  /** One who stands at A looking towards B, or walks from A to B. */
  const stand = (t, a, b, s) => ({ seg: [a[0], a[1], a[2], t, b[0], a[1], b[2], 0], at: t + s });
  const walk = (t, a, b, v) => { const d = Math.max(0.3, Math.hypot(b[0] - a[0], b[2] - a[2]) / v); return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], d], at: t + d }; };

  /** Works along a lane, back and forth. */
  class Hand {
    constructor(gang, lane, at) {
      const r = gang.r, C = CROPS[gang.p.type], sort = r() < 0.28 ? 'workwoman' : r() < 0.55 ? 'countryman' : 'labourer';
      this.g = gang; this.lane = lane; this.dig = C.dig;
      this.u = Math.max(lane[1], Math.min(lane[2], lane[1] + (lane[2] - lane[1]) * at + (r() - 0.5) * 7));
      this.dir = r() < 0.5 ? 1 : -1;
      const a = Rome.errands.person(r, sort);
      this.look = a.look; this.own = a.dress; this.phase = a.misc[0];
      this.moved = true;
      this._task();
    }
    /** What to do at the next place. */
    _task() {
      const role = this.g.r() < this.dig ? DIG : LOW;
      if (role === this.role) return false;
      this.role = role;
      this.misc = [this.phase, 0, 0, role];
      this.dress = Rome.wardrobe.atWork(this.own, role);
      return true;
    }
    start(t) { return this.next(t); }
    next(t) {
      const r = this.g.r, [v, lo, hi] = this.lane, a = this.g.world(this.u, v);
      this.moved = !this.moved;
      if (this.moved) {
        let u = this.u + this.dir * range(r, settings.step);
        if (u < lo || u > hi) { this.dir = -this.dir; u = Math.max(lo, Math.min(hi, this.u + this.dir)); }
        this.u = u;
        return walk(t, a, this.g.world(u, v), settings.pace);
      }
      const side = r() < 0.55 ? 0 : r() < 0.5 ? 1 : -1; // towards the next place, or the row beside
      const out = stand(t, a, this.g.world(this.u + this.dir * (side ? 0.5 : 1), v + side), range(r, settings.stay));
      if (this._task()) out.misc = this.misc; // hands the crowd the new role and `dress`
      return out;
    }
  }

  /** Carries water in, or what was picked out: walks the whole lane, and rests at its ends. */
  class Carrier {
    constructor(gang, lane, at) {
      const r = gang.r, C = CROPS[gang.p.type], a = Rome.errands.person(r, r() < 0.3 && C.carry === 'basket' ? 'workwoman' : 'labourer', C.carry);
      this.g = gang; this.lane = lane;
      this.u = lane[1] + (lane[2] - lane[1]) * at;
      this.dir = r() < 0.5 ? 1 : -1;
      this.look = a.look; this.misc = a.misc; this.dress = a.dress;
    }
    start(t) { return this.next(t); }
    next(t) {
      const [v, lo, hi] = this.lane, a = this.g.world(this.u, v), end = this.dir > 0 ? hi : lo;
      if (Math.abs(end - this.u) < 0.1) { this.dir = -this.dir; return stand(t, a, this.g.world(this.u + this.dir, v), 15 + this.g.r() * 40); }
      this.u += this.dir * Math.min(6, Math.abs(end - this.u)); // in stretches, for the ground is not flat
      return walk(t, a, this.g.world(this.u, v), 1.05);
    }
  }

  let made = null;
  /** The gangs of the farmland, worked out once per state of it. The meadows with a flock (world/animalgen.js) have none. */
  function gangs(plan, terrain) {
    const parcels = Rome.farms.parcelsOf(plan);
    if (made && made.parcels === parcels) return made;
    const grazed = new Set(Rome.animalgen.build(plan, terrain).flocks.map((f) => f.p)), list = [];
    parcels.forEach((p, n) => { if (CROPS[p.type] && !grazed.has(p) && rng(hash('work' + n))() < settings.share) list.push(new Gang(p, n, terrain)); });
    made = { parcels, list, old: made ? made.list.map((g) => g.key) : [] };
    return made;
  }

  // ------------------------------------------------------------------ carts
  /** A stretch that is not an edge of the network, for a Vehicle: along `pts` ({ x, z, nx, nz }), on the ground, or from height `a` to `b`. */
  function stretch(pts, a, b) {
    const edge = { kind: 'vicinalis', worn: true, samples: pts.map((s) => ({ x: s.x, z: s.z, tx: s.nz, tz: -s.nx, nx: s.nx, nz: s.nz, half: 1.5, foot: 0, carriage: 1.5 })) };
    if (a !== undefined) edge.h = edge.h0 = Float32Array.from(pts, (_, i) => a + ((b - a) * i) / (pts.length - 1));
    return { edge, forward: true };
  }

  /** The steps of a Vehicle along `way` ([{ edge, forward }]), with a curve wherever a rural road turns into the next road, as its ruts do. */
  function steps(way, terrain) {
    const run = way.map(({ edge, forward }) => {
      const H = Rome.roads.heights(edge, terrain), S = edge.samples, k = forward ? 1 : -1;
      return S.map((_, i) => { const j = forward ? i : S.length - 1 - i, s = S[j]; return { s, h: H[j], t: [s.tx * k, s.tz * k] }; });
    });
    const out = [];
    run.forEach((r, i) => {
      const { edge } = way[i], next = run[i + 1], worn = edge.worn, to = next && way[i + 1].edge;
      const lead = i && way[i - 1].edge.worn && !worn ? Math.min(3, r.length - 2) : 0; // one is well on the paved road before one is in line with it
      const tail = next && to.worn && !worn ? Math.min(3, r.length - 2 - lead) : 0;
      const part = r.slice(lead, r.length - tail);
      if (part.length > 1) {
        const own = { kind: edge.kind, worn, samples: part.map((q) => Object.assign({}, q.s)) };
        own.h = own.h0 = Float32Array.from(part, (q) => q.h);
        if (!way[i].forward) { own.samples.reverse(); own.h.reverse(); }
        out.push({ edge: own, forward: way[i].forward });
      }
      if (!next || !(worn || to.worn)) return;
      const a = part[part.length - 1], b = next[worn && !to.worn ? Math.min(3, next.length - 2) : 0], d = Math.hypot(b.s.x - a.s.x, b.s.z - a.s.z);
      if (d > 0.5) out.push(stretch(Rome.Tracks.curve([a.s.x, a.s.z], [b.s.x, b.s.z], a.t, b.t, d * 1.15), a.h, b.h));
    });
    return out;
  }

  /** Rounds off where two junctions of rural roads lie so close that a curve ends in the next: a cart cannot turn on the spot. False if it still would have to. */
  function ease(all) {
    const S = [], hard = [];
    for (const { edge, forward } of all) { const q = forward ? edge.samples : edge.samples.slice().reverse(); for (const s of q) S.push([s, edge.worn]); }
    for (let i = 1; i < S.length - 1; i++) {
      const [a, b, c] = [S[i - 1][0], S[i][0], S[i + 1][0]], ax = b.x - a.x, az = b.z - a.z, cx = c.x - b.x, cz = c.z - b.z;
      if (S[i][1] && ax * cx + az * cz < 0.6 * Math.hypot(ax, az) * Math.hypot(cx, cz)) hard.push(i);
    }
    const near = new Set(hard.flatMap((i) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => i + k)).filter((i) => i > 0 && i < S.length - 1 && S[i][1]));
    for (let pass = 0; near.size && pass < 12; pass++) {
      const to = Array.from(near, (i) => [S[i][0], ['x', 'z'].map((k) => (S[i - 1][0][k] + 2 * S[i][0][k] + S[i + 1][0][k]) / 4)]);
      for (const [s, [x, z]] of to) { s.x = x; s.z = z; }
    }
    const P = S.map((q) => q[0]).filter((s, i, a) => !i || Math.hypot(s.x - a[i - 1].x, s.z - a[i - 1].z) > 0.05);
    return !P.some((b, i) => {
      if (!i || i > P.length - 2) return false;
      const a = P[i - 1], c = P[i + 1], ax = b.x - a.x, az = b.z - a.z, cx = c.x - b.x, cz = c.z - b.z;
      return ax * cx + az * cz < 0.2 * Math.hypot(ax, az) * Math.hypot(cx, cz);
    });
  }

  /** Adds the carts of the farms to those of the roads, once the farmland is there; again after the roads were worked out anew. */
  function carts(plan, terrain) {
    const list = Rome.carts.build(plan, terrain), C = plan._carts, src = plan.derivedSources && plan.derivedSources.farms;
    if (!src || C.farms || !plan.roads) return;
    C.farms = [];
    const net = plan.roads, RK = Rome.roadkinds, bu = Rome.carts.builtUp(plan);
    const gates = new Map(); // node at the end of a rural road -> the way there from the gate
    for (const g of new Rome.Tracks(plan, terrain, {}).gates(net)) if (g.end && g.path.length > 1) gates.set(g.end, g.path);
    const city = new Set(); // where the roads leave the city: the carts of the great roads begin there
    for (const v of list) {
      if (v.where !== 'outskirts') continue;
      let best = null, d = 20;
      for (const n of net.nodes) { const l = Math.hypot(n.x - v.x[0], n.z - v.z[0]); if (l < d) { d = l; best = n; } }
      if (best) city.add(best);
    }
    const free = new Map(); // edge -> whether a farm cart may go there: rural and not another's, or open road
    for (const e of net.edges) {
      const S = e.samples, k = RK.of(e.kind), m = S.length && S[S.length >> 1];
      free.set(e, S.length > 1 && !e.unseen && !k.draw.stairs && e.kind !== 'footpath' && (k.rural || bu.dist(m.x, m.z) > 0));
    }
    const rand = rng(hash('farmcarts')), order = Array.from(gates.keys()).map((n) => [rand(), n]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), busy = new Set();
    for (const from of order) {
      if (C.farms.length >= settings.carts) break;
      if (busy.has(from)) continue;
      const market = rand() < settings.market, [least, most] = market ? settings.trip : settings.visit, goals = market ? city : gates;
      const dist = new Map([[from, 0]]), via = new Map(), todo = [from];
      let to = null;
      while (todo.length) {
        let k = 0;
        for (let i = 1; i < todo.length; i++) if (dist.get(todo[i]) < dist.get(todo[k])) k = i;
        const n = todo.splice(k, 1)[0], d = dist.get(n);
        if (n !== from && goals.has(n) && !busy.has(n) && d >= least) { to = n; break; }
        for (const { edge: e, end } of n.ends) {
          const m = end ? e.from : e.to, nd = d + e.len;
          if (!free.get(e) || nd > most || nd >= (dist.has(m) ? dist.get(m) : Infinity)) continue;
          dist.set(m, nd); via.set(m, { edge: e, forward: end === 0, from: n }); todo.push(m);
        }
      }
      if (!to) continue;
      const way = [];
      for (let n = to; n !== from; n = way[0].from) way.unshift(via.get(n));
      const all = steps(way, terrain), first = gates.get(from), last = gates.get(to);
      if (!all.length) continue;
      // from the gate, whose ruts take the place of the last samples of the road
      const cut = (st, start) => {
        const S = st.edge.samples, n = Math.min(Rome.Tracks.TURN, S.length - 2), low = start === st.forward;
        if (n < 1) return;
        const trim = (a) => (low ? a.slice(n) : a.slice(0, a.length - n));
        st.edge.samples = trim(S); st.edge.h = st.edge.h0 = trim(st.edge.h);
      };
      cut(all[0], true);
      all.unshift(stretch(first));
      if (last) { cut(all[all.length - 1], false); all.push(stretch(last.slice().reverse().map((s) => ({ x: s.x, z: s.z, nx: -s.nx, nz: -s.nz })))); }
      if (!ease(all)) continue;
      busy.add(from);
      if (!market) busy.add(to);
      for (const w of way) if (RK.of(w.edge.kind).rural) free.set(w.edge, false);
      const ox = rand() < 0.75, load = ox ? [1, 1, 2, 6, 6, 0][Math.floor(rand() * 6)] : [0, 1, 2][Math.floor(rand() * 3)];
      const cart = new Rome.carts.Vehicle(list.length, { kind: ox ? 0 : 2, load, dayOnly: !market, where: 'farm', label: market ? 'farm to city' : 'farm to farm', haltA: settings.haltFarm, haltB: settings.haltEnd }, all, hash('farmcart' + C.farms.length), terrain);
      list.push(cart);
      C.farms.push(cart);
    }
  }

  // ------------------------------------------------------------------ who is near
  function scan(plan, terrain, crowd, cam, now, reach) {
    if (!Rome.farms || !Rome.farms.parcelsOf) return;
    const M = gangs(plan, terrain), k = reach || 1, h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z)), R = settings.radius * k;
    if (M.old.length) { for (const key of M.old) crowd.dropChunk(key); M.old = []; }
    const hour = Rome.sky && typeof Rome.sky.hour === 'number' ? Rome.sky.hour : 12;
    for (const g of M.list) {
      const d = Math.hypot(g.x - cam.x, g.z - cam.z, h), has = crowd.has(g.key), out = hour >= g.hours[0] && hour <= g.hours[1];
      if (!has) {
        if (d > R || !out) continue;
        crowd.reserve(g.key);
        for (const p of g.people()) if (!crowd.add(g.key, p, now)) break;
      } else if (d > R + settings.keep || (!out && (d > 90 || Math.abs(hour - g.hours[1]) > 0.7))) crowd.dropChunk(g.key); // home, but not under one's eyes
    }
  }

  Rome.farmwork = { scan, carts, gangs, settings, CROPS };
})(window.Rome);
