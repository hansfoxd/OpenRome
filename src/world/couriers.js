/**
 * Couriers and messengers: news and letters on their way through the city.
 *
 *   riders    couriers of the emperor on horseback. They come in along the great roads, trot down the middle of the main streets
 *             to the Palatine or the camps, wait there, and leave by one road or another. In the open country they gallop. In
 *             the streets they call for room (world/speech.js `courier`), and people step aside (`_makeWay` in render/crowd.js).
 *   runners   private messengers on foot, running through the smaller streets with a letter in the hand; now and then one stops
 *             at a door to hand it over.
 *
 * A rider is a pure function of time like a cart (world/carts.js): his round is a closed way with a pace for every point of it,
 * so far from the camera he costs nothing. He is drawn by render/vehicles.js. Only near the camera does he look out for what is
 * in front of him, and rides round carts, columns, the walker and whatever stands in the street. Runners are street walkers
 * (world/crowdgen.js) in a hurry, rows of the crowd like everybody. All of them are grade D and have no name.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Riders on their rounds in the whole city: more than there would have been, so that one is met now and then. */
    riders: 9,
    /** Pace, m/s: in the streets, in a square, in a sharp bend, in open country (one for each rider, between the two); how fast it changes, m/s2. */
    trot: [3.2, 4], square: 2.6, bend: 2.2, gallop: [7, 8.5], ease: 0.8,
    /** Faster than this, m/s, the horse gallops. */
    canter: 5.5,
    /** Halt, s: at the palace or a camp, and at the far end of a road. */
    haltGoal: [50, 140], haltFar: [15, 50],
    /** The far end of a great road is at least this many m from the built-up city. */
    away: 100,
    /** A rider joins the render when within `radius` m of the camera (times the crowd's reach) and leaves beyond `radius + keep`. */
    radius: 650, keep: 150,
    /** How many m ahead he looks, how fast he moves over (m to the side for each m ahead), and the room he leaves on each side of him. */
    look: [4, 9], swerve: 0.35, room: 0.55,
    /** Somebody this many m before him, and this near to his line, is called at once. */
    call: 22, callAside: 2.6,
    /** Runners for 100 m of street, by the density of the region, and what the kind of street makes of it. None in open country. */
    runners: { high: 1, medium: 0.7, low: 0.3 },
    kind: { angiportus: 1.2, via_publica: 0.6, via_monumentalis: 0.4, footpath: 0, iter: 0, glareata: 0.3, terrena: 0.2, vicinalis: 0 },
    run: [2.6, 3.2],
    /** Seconds from one door to the next, and at the door. */
    errand: [35, 120], door: [5, 14],
  };

  const COURIER = 6; // the kind of render/vehicles.js
  /** Where the letters go, found by name in the plan. */
  const GOALS = [/domus augustana/i, /castra peregrina/i, /castra praetoria/i];
  /** How often a road is taken: the Flaminia led to Gaul and Britain, where the emperor was in 210. */
  const ROADS = [[/flaminia/i, 5], [/ostiensis|portuensis/i, 2], [/appia/i, 2], [/^/, 1]];
  /** What a metre of each kind of street counts for a rider who looks for his way; the others 1.3. Never stairs, footpaths and country lanes. */
  const WAY = { via_publica: 1, via_monumentalis: 1, glareata: 1.2, terrena: 1.5, angiportus: 6, iter: 4 };

  const between = (r, [a, b]) => a + r * (b - a);
  const hash = (s) => Rome.crowdgen.hash(s), rng = (n) => Rome.crowdgen.rng(n);

  // ---- ways ------------------------------------------------------------------------------------------------------

  function rideable(e) {
    const k = Rome.roadkinds.of(e.kind);
    return !!e.samples && e.samples.length > 2 && !k.draw.stairs && !k.rural && e.kind !== 'footpath';
  }

  /** The best ways on horseback from node `a` to every other: node -> { edge, forward, from }. */
  function waysFrom(a) {
    const dist = new Map([[a, 0]]), via = new Map(), done = new Set(), open = [a];
    while (open.length) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[k])) k = i;
      const n = open.splice(k, 1)[0];
      done.add(n);
      for (const { edge: e, end } of n.ends) {
        const m = end === 0 ? e.to : e.from;
        if (!m || done.has(m) || !rideable(e)) continue;
        const d = dist.get(n) + e.len * (WAY[e.kind] || 1.3) * (e.width < 3.5 ? 3 : 1);
        if (d >= (dist.has(m) ? dist.get(m) : Infinity)) continue;
        if (!dist.has(m)) open.push(m);
        dist.set(m, d);
        via.set(m, { edge: e, forward: end === 0, from: n });
      }
    }
    return via;
  }

  /** The way out of the tree `via` from its root to `n`: [{ edge, forward }]. */
  function wayTo(via, n) {
    const out = [];
    for (let v = via.get(n); v; v = via.get(v.from)) out.unshift({ edge: v.edge, forward: v.forward });
    return out;
  }

  const back = (steps) => steps.slice().reverse().map((s) => ({ edge: s.edge, forward: !s.forward }));

  // ---- a rider ---------------------------------------------------------------------------------------------------

  let live = { vehicles: null, footing: null, eye: null, troops: [] }; // what a rider near the camera looks out for
  const near = new Set();

  class Rider {
    /** `legs`: arrays of steps, each up to a halt, the last one back to where the first begins; `halts`: how long, s; `open(edge)`: for each sample, is it open country? */
    constructor(id, legs, halts, seed, terrain, open, label) {
      const rand = rng(seed);
      this.id = id;
      this.kind = COURIER;
      this.where = 'courier';
      this.label = label;
      this.look = [[1, 2, 4, 9][Math.floor(rand() * 4)], Math.floor(rand() * 3), rand() < 0.5 ? 0 : 1, 0.97 + rand() * 0.06]; // tunic, horse, cloak, size
      this.phase = rand() * 6.2832;
      const trot = between(rand(), settings.trot), gallop = between(rand(), settings.gallop);
      this.v = trot;
      const X = [], Z = [], Y = [], W = [], V = [], out = [], bare = [], stops = []; // W: room to either side; V: the pace
      for (const leg of legs) {
        for (const { edge: e, forward } of leg) {
          const S = e.samples, H = Rome.roads.heights(e, terrain), far = open(e), k = Rome.roadkinds.of(e.kind);
          for (let j = 0; j < S.length; j++) {
            const i = forward ? j : S.length - 1 - j, s = S[i], n = X.length;
            if (n && Math.hypot(X[n - 1] - s.x, Z[n - 1] - s.z) < 0.4) continue;
            X.push(s.x); Z.push(s.z); Y.push(H[i]); W.push(Math.max(0, s.half - 0.6)); out.push(far[i]); bare.push(k.unpaved && !k.unseen);
            V.push(far[i] ? gallop : k.unseen ? settings.square : e.width < 4 ? trot * 0.8 : trot);
          }
        }
        stops.push(X.length - 1);
      }
      const built = Rome.troops.built();
      if (built) Rome.troops.goRound(X, Z, built);
      const n = X.length, cum = [0], T = [0];
      for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]));
      for (let i = 2; i < n - 2; i++) { // slower where the street turns
        const ax = X[i] - X[i - 2], az = Z[i] - Z[i - 2], bx = X[i + 2] - X[i], bz = Z[i + 2] - Z[i];
        const c = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1);
        if (c < 0.9) V[i] = Math.min(V[i], settings.bend + (V[i] - settings.bend) * Math.max(0, (c - 0.5) / 0.4));
      }
      V[0] = 1;
      for (const i of stops) V[i] = 1;
      const pull = (i, j) => { V[i] = Math.min(V[i], Math.sqrt(V[j] * V[j] + 2 * settings.ease * Math.abs(cum[i] - cum[j]))); };
      for (let i = 1; i < n; i++) pull(i, i - 1);
      for (let i = n - 2; i >= 0; i--) pull(i, i + 1);
      // T: when he comes to each point; `rest`: how long he halts there
      this.rest = new Map(stops.map((i, k) => [i, halts[k]]));
      for (let i = 1; i < n; i++) T.push(T[i - 1] + (this.rest.get(i - 1) || 0) + (2 * (cum[i] - cum[i - 1])) / (V[i] + V[i - 1]));
      Object.assign(this, { x: X, y: Y, z: Z, w: W, out, bare, cum, at_: T, n, L: cum[n - 1], T: T[n - 1] + this.rest.get(n - 1) });
      this.offset = rand() * this.T;
      this.lat = 0; // m to the side of the middle of the street
      this.seg = null;
      this.voice = this._voice();
    }

    /** The last point whose value in `a` is not above `v`. */
    _find(a, v) {
      let lo = 0, hi = this.n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m; else hi = m; }
      return lo;
    }

    /** Where on his round he is at time `u` (its own clock): { s, dir, moving, end (s until he goes on), i, cycle }. */
    state(u) {
      const cycle = Math.floor(u / this.T), r = u - cycle * this.T, A = this.at_;
      if (r >= A[this.n - 1]) return { s: this.L, dir: 1, moving: false, end: this.T - r, i: this.n - 2, cycle };
      const i = this._find(A, r), go = A[i] + (this.rest.get(i) || 0);
      if (r < go) return { s: this.cum[i], dir: 1, moving: false, end: go - r, i, cycle };
      return { s: this.cum[i] + ((this.cum[i + 1] - this.cum[i]) * (r - go)) / (A[i + 1] - go), dir: 1, moving: true, end: 0, i, cycle };
    }

    /** [x, y, z, tx, tz] at `s` metres of his round, `lat` m to the side. */
    place(s, dir, lat) {
      const i = this._find(this.cum, Math.min(s, this.L - 1e-6)), j = i + 1, f = Math.min(1, (s - this.cum[i]) / (this.cum[j] - this.cum[i] || 1));
      const dx = this.x[j] - this.x[i], dz = this.z[j] - this.z[i], l = Math.hypot(dx, dz) || 1, k = lat || 0;
      return [this.x[i] + dx * f - (dz / l) * k, this.y[i] + (this.y[j] - this.y[i]) * f, this.z[i] + dz * f + (dx / l) * k, dx / l, dz / l];
    }

    at(t) { const p = this.place(this.state(t + this.offset).s); return [p[0], p[2]]; }

    /** The next straight stretch from time `t`, as render/vehicles.js wants it. */
    next(t) {
      const st = this.state(t + this.offset), a = this._onFloor(st.s), dist = st.cycle * this.L + st.s;
      if (!st.moving) {
        this.seg = [a[0], a[1], a[2], t, a[0] + a[3], a[1], a[2] + a[4], 0];
        return { seg: this.seg, at: t + st.end + 0.02, dist };
      }
      let k = st.i + 1; // to the point after the next one, or where he halts
      while (k < this.n - 1 && !this.rest.has(k) && this.cum[k] - st.s < (this.out[k] ? 6 : 3.5)) k++;
      const s1 = this.cum[k], len = s1 - st.s, dur = Math.max(0.05, this.at_[k] - ((t + this.offset) - st.cycle * this.T));
      this._look(st.s, len);
      const b = this._onFloor(s1), pace = len / dur;
      this.seg = [a[0], a[1], a[2], t, b[0], b[1], b[2], dur];
      return { seg: this.seg, at: t + dur, dist, pace, gait: pace > settings.canter ? 2 : 1, dust: this.bare[st.i] ? 1 : this.out[st.i] ? Rome.carts.settings.verge : 0 };
    }

    /** His place at `s`, where he rides now, on the floor that is there: near the camera that of the solids, which a slope or a kerb lifts off the middle of the street. */
    _onFloor(s) {
      const p = this.place(s, 1, this.lat), f = live.footing;
      if (f && f.known(p[0], p[2])) p[1] = f.floor(p[0], p[2], p[1]) + 0.01;
      return p;
    }

    /** Moves over, in the next `len` metres, for what is in front of him. */
    _look(s, len) {
      const things = []; // [how far to the side, half its width]
      let p = null;
      for (const d of settings.look) {
        p = this.place(Math.min(this.L, s + d), 1);
        const add = (x, z, half, reach) => {
          const dx = x - p[0], dz = z - p[2];
          if (Math.abs(dx * p[3] + dz * p[4]) < reach) things.push([dz * p[3] - dx * p[4], half]);
        };
        for (const c of live.vehicles ? live.vehicles.around(p[0], p[2], 12, Rome.clock.t) : []) {
          if (c.of !== this) for (let z = c.box[1]; z <= c.box[2]; z += 1.5) add(c.x + c.fx * z, c.z + c.fz * z, c.box[0], 3);
        }
        for (const T of live.troops) {
          const S = T.S(Rome.clock.t + T.offset), h = T.place(S, 0);
          if (Math.hypot(h[0] - p[0], h[2] - p[2]) > T.length + 8) continue;
          for (let b = 0; b <= T.length; b += 2) { const q = T.place(S - b, 0); add(q[0], q[2], T.maxLat + 0.3, 3); }
        }
        if (live.eye) add(live.eye.x, live.eye.z, 0.5, 4);
      }
      const halt = this._find(this.cum, Math.min(s + settings.look[1], this.L - 1e-6)), stops = this.rest.has(halt) || this.rest.has(halt + 1);
      const i = this._find(this.cum, Math.min(s + settings.look[0], this.L - 1e-6)), room = this.w[i], q = this.place(this.cum[i], 1);
      let best = 0, least = Infinity;
      for (const k of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.2, -3.2]) {
        if (Math.abs(k) > room) continue;
        let cost = Math.abs(k - (stops ? Math.min(room, 2.4) : 0)) * 0.3 + // he waits at the side of the street
           Math.abs(k - this.lat) * 0.2;
        for (const [side, half] of things) cost += Math.max(0, half + settings.room - Math.abs(k - side)) * 10;
        if (live.footing && live.footing.blocked(q[0] - q[4] * k, q[2] + q[3] * k, q[1])) cost += 20;
        if (cost < least) { least = cost; best = k; }
      }
      this.lat += Math.max(-settings.swerve * len, Math.min(settings.swerve * len, best - this.lat));
    }

    /** Where he is now: [x, y, z]. */
    spot(now) {
      const s = this.seg, u = s[7] > 0 ? Math.min(1, Math.max(0, (now - s[3]) / s[7])) : 0;
      return [s[0] + (s[4] - s[0]) * u, s[1] + (s[5] - s[1]) * u, s[2] + (s[6] - s[2]) * u];
    }

    /** Metres ridden by now, if he rides: { dist, pace, bare }; null if he stands. For the hoofbeats (ecs/systems/audio.js). */
    ride(now) {
      const st = this.state(now + this.offset);
      return st.moving ? { dist: st.cycle * this.L + st.s, pace: this.seg[7] > 0 ? Math.hypot(this.seg[4] - this.seg[0], this.seg[6] - this.seg[2]) / this.seg[7] : 0, bare: this.bare[st.i] } : null;
    }

    _voice() {
      return {
        title: 'Imperial courier', category: 'person', tag: 'Invented', kind: 'speech', recordId: '', height: 2.45, partner: '',
        description: 'A soldier with letters for the palace. The emperors are at war in Britain, and their messengers ride through the city by day and by night.',
        now: (t, listener) => {
          const st = this.state(t + this.offset);
          if (!st.moving || this.out[st.i]) return { key: '', urgent: false, lines: [] };
          const p = this.spot(t), q = this.place(st.s, 1), dx = listener ? listener.x - p[0] : -1, dz = listener ? listener.z - p[2] : 0, ahead = dx * q[3] + dz * q[4];
          const you = ahead > 0 && ahead < settings.call && Math.abs(dz * q[3] - dx * q[4]) < settings.callAside;
          return { key: you ? 'you' : 'way', urgent: you, lines: Rome.speech.linesFor('courier', 'way') };
        },
      };
    }
  }

  /** The riders of a plan, worked out once and kept on the plan. */
  function build(plan, terrain) {
    if (plan._couriers && plan._couriers.roads === plan.roads) return plan._couriers.list;
    const list = [];
    plan._couriers = { roads: plan.roads, list };
    if (!plan.roads || !plan.roads.nodes) return list;
    Rome.troops.build(plan, terrain); // it knows what is built in the streets
    const bu = Rome.carts.builtUp(plan), known = new Map();
    const open = (e) => { // asked at every sixth sample
      let o = known.get(e);
      if (!o) {
        o = [];
        for (let i = 0; i < e.samples.length; i++) o.push(i % 6 ? o[i - 1] : bu.dist(e.samples[i].x, e.samples[i].z) > Rome.carts.settings.buffer);
        known.set(e, o);
      }
      return o;
    };
    // the largest part of the network that hangs together, the goals in it, and the far ends of its great roads
    let nodes = [], seen = new Set();
    for (const n of plan.roads.nodes) {
      if (seen.has(n) || !n.ends || !n.ends.length) continue;
      const part = [n, ...waysFrom(n).keys()];
      for (const m of part) seen.add(m);
      if (part.length > nodes.length) nodes = part;
    }
    const goals = [], roads = [];
    for (const re of GOALS) {
      const rec = plan.records('landmarks').find((r) => re.test(r.name || '') && Rome.schema.isPoint(r.position));
      const node = rec && Rome.troops.nearestNode(nodes, rec.position[0], rec.position[1]);
      if (node) goals.push({ name: rec.name, node, via: waysFrom(node) });
    }
    for (const n of nodes) {
      const e = n.ends[0].edge, name = e.record && e.record.name;
      if (n.ends.length === 1 && e.kind === 'via_publica' && name && bu.dist(n.x, n.z) > settings.away) roads.push([{ name, node: n }, ROADS.find((q) => q[0].test(name))[1]]);
    }
    if (!goals.length || !roads.length) return list;
    const rand = rng(hash('couriers'));
    const road = () => { let x = rand() * roads.reduce((sum, r) => sum + r[1], 0); for (const r of roads) { x -= r[1]; if (x <= 0) return r[0]; } return roads[0][0]; };
    for (let i = 0; i < settings.riders; i++) {
      const from = road(), to = road(), g = goals[rand() < 0.65 ? 0 : Math.floor(rand() * goals.length)], then = goals[Math.floor(rand() * goals.length)];
      const legs = [back(wayTo(g.via, from.node))], halts = [between(rand(), settings.haltGoal)];
      if (then !== g && g.via.has(then.node)) { legs.push(wayTo(g.via, then.node)); halts.push(between(rand(), settings.haltGoal)); }
      const last = legs.length > 1 ? then : g;
      legs.push(wayTo(last.via, to.node), back(wayTo(g.via, to.node)), wayTo(g.via, from.node));
      halts.push(between(rand(), settings.haltFar), between(rand(), settings.haltGoal), between(rand(), settings.haltFar));
      list.push(new Rider(i, legs, halts, hash('courier' + i), terrain, open, from.name + ', ' + g.name + (last !== g ? ', ' + last.name : '') + ', ' + to.name));
    }
    return list;
  }

  /** Puts riders near the camera into `vehicles` (render/vehicles.js) and takes the others out. Called by CrowdSystem. */
  function scan(plan, terrain, vehicles, crowd, cam, now, reach) {
    const k = reach || 1, h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z));
    live = { vehicles, footing: crowd.footing, eye: h < 4 ? { x: cam.x, z: cam.z } : null, troops: Rome.troops.build(plan, terrain) };
    for (const r of build(plan, terrain)) {
      const key = 'courier:' + r.id, p = r.at(now), has = vehicles.has(key);
      const d = plan.built(p[0], p[1]) ? Math.hypot(p[0] - cam.x, p[1] - cam.z, h) : Infinity;
      if (!has && d <= settings.radius * k) { r.lat = 0; vehicles.add(key, r, now); near.add(r); }
      else if (has && d > (settings.radius + settings.keep) * k) { vehicles.drop(key); near.delete(r); }
    }
    for (const r of near) if (!vehicles.has('courier:' + r.id)) near.delete(r);
  }

  // ---- runners ---------------------------------------------------------------------------------------------------

  const HEADS = ['short hair', 'full hair', 'beard', 'felt cap'], GARB = ['work tunic', 'tunic', 'tunic'], WOOL = ['undyed', 'tan', 'brown', 'green', 'pale blue', 'rust'];

  class Runner extends Rome.crowdgen.Walker {
    constructor(ctx, seed, look, init) {
      super(ctx, seed, look, init);
      this.speed = between(this.rand(), settings.run);
      this.rested = Infinity; // no fountain, no shop
      this.due = null; // when he is at the door
    }

    /** Nearer the middle of the street than those who walk. */
    _at(edge, i, dir, share) { return super._at(edge, i, dir, share === undefined || share === 1 ? 0.55 : share); }
    _enter() { return null; } // no square
    chatty() { return false; }

    _nextStreet(t) {
      if (this.due === null) this.due = t + between(this.rand(), settings.errand) * this.rand();
      if (t >= this.due && !this.atEnd) {
        const s = this.edge.samples[this.idx], hold = between(this.rand(), settings.door);
        this.due = t + hold + between(this.rand(), settings.errand);
        return this._stand(t, hold, s.nx * this.dir, s.nz * this.dir);
      }
      this.stopped = true; // he does not dawdle
      return super._nextStreet(t);
    }
  }

  /** The runners of one chunk, on top of its people (world/crowdgen.js `forChunk`). */
  function runners(plan, terrain, chunk) {
    const out = [], ctx = Rome.crowdgen.prepare(plan, terrain), regions = Rome.regions.of(plan), bu = Rome.carts.builtUp(plan), W = Rome.schema.CLOTHES.WOOLS;
    const rand = rng(hash('run' + chunk.key)), one = (list) => list[Math.floor(rand() * list.length)];
    for (const part of chunk.streetParts) {
      const e = part.edge, share = settings.kind[e.kind] === undefined ? 1 : settings.kind[e.kind];
      if (!share || e.samples.length < 4) continue;
      const mid = e.samples[(part.i0 + part.i1) >> 1];
      const rate = (settings.runners[regions.at(mid.x, mid.z).density] || settings.runners.medium) * share;
      if (rand() >= (rate * (part.i1 - part.i0) * Rome.roadnet.STEP) / 100 || !bu.isBuilt(mid.x, mid.z)) continue;
      const a = Rome.crowdgen.appearance(rand, 'ordinary');
      a.look[0] = Math.max(0, W.indexOf(one(WOOL)));
      a.look[3] = 0.9 + rand() * 0.12;
      a.misc = [a.misc[0], 0, 0, 0];
      a.dress = Rome.wardrobe.row(one(GARB), one(HEADS), 'scroll', 'none', 'brown');
      const idx = Math.max(1, Math.min(e.samples.length - 2, part.i0 + Math.floor(rand() * (part.i1 - part.i0))));
      out.push(new Runner(ctx, hash(chunk.key) + 7 * idx, a, { edge: e, idx, dir: rand() < 0.5 ? 1 : -1 }));
    }
    return out;
  }

  Rome.couriers = { settings, build, scan, near, runners, Rider, Runner };
})(window.Rome);
