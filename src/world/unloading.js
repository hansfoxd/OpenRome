/**
 * Unloading: what happens where the boats of world/boats.js lie at a berth.
 *
 *   porters   go aboard over one gangplank, take a load on the shoulder, come ashore over the other, set it down and go back for more,
 *             as on the relief of the Torlonia collection; a clerk with a tablet stands at the head of the plank. If the boat takes
 *             on a load they carry the other way. Rows of the crowd (render/crowd.js), so they cost no draw call.
 *   piles     what has come ashore lies on the quay and grows as the boat empties; later the stores take it in.
 *   cranes    on the quays (world/quays.js gives their platforms) a crane that turns, worked by a man in a treadwheel. Vitruvius (10.2.10)
 *             has cranes on turning platforms to load and unload ships. It lifts the blocks out of a boat with stone.
 *   sledge    eight men drag each block along the quay on a sledge, towards the marble yard, and stack it there.
 *
 * Boats, cranes and sledges are a small running world, as the traffic is; render/boats.js draws them. Which way people go is worked out when
 * the camera is near, on the solids of the city (world/footing.js). All grade D.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Porters at a barge and at a boat of the upper river; m from the camera to which they are out; their pace with and without a load (m/s). */
    porters: 6, few: 3, radius: 170, pace: [0.85, 1.15],
    /** s before a boat casts off at which nobody goes aboard any more; s in which the stores take in a whole pile. */
    last: 70, cleared: 420,
    /** Metres on the quay from its edge: the lane that people and the sledge take, the piles. */
    lane: 1.0, pile: 2.9,
    crane: { reach: 5.6, tip: 7.2, in: 2.2, turn: 0.13, hoist: 0.32, slack: 0.7, up: 2.1, block: 1.35, hold: 6 },
    /** The sledge: m it goes at most and at least, its pace with a block and without, men, how many blocks make a full stack. */
    sledge: { far: 26, near: 7, pace: [0.32, 0.8], men: 8, stack: 6 },
    deck: 0.52, rim: 1.14, // m over the water: the floor and the rim of a barge
  };

  /** What a porter has on the shoulder, by load (world/boats.js): sacks, amphorae, timber, stone, bricks, barrels. */
  const HOLDS = ['', 'load on the back', 'amphora', 'load on the back', 'crate', 'crate', 'crate'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
  /** `x` moved towards `to` by at most `d`. */
  const near = (x, to, d) => x + clamp(to - x, -d, d);

  // ------------------------------------------------------------------ porters
  const stand = (t, a, b, s) => ({ seg: [a[0], a[1], a[2], t, b[0], a[1], b[2], 0], at: t + s });

  /** Goes round between the boat of `site` and the pile. */
  class Porter {
    constructor(site, k) {
      const r = (this.r = Rome.crowdgen.rng(Rome.crowdgen.hash(site.key + k))), a = Rome.errands.person(r, 'porter');
      this.site = site; this.k = k;
      this.look = a.look; this.phase = a.misc[0]; this.dress = a.dress; this.rank = undefined;
      this.aboard = k % 2 === 1; // half of them begin on the boat
      this.done = false; this.full = 0; this.way = [];
      this.at = null; this.geo = null;
      this._hold(0);
    }
    /** Takes `load` up, or nothing. */
    _hold(load) {
      this.full = load;
      this.dress = [this.dress[0], this.dress[1], load ? Rome.schema.CLOTHES.HANDS.indexOf(HOLDS[load]) : 0, this.dress[3]];
      this.misc = [this.phase, load ? 1 : 0, 0, 0];
    }
    chatty() { return false; }
    start(t) {
      const G = (this.geo = this.site.geo);
      this.at = this.aboard ? G.take : G.drop[this.k % G.drop.length];
      const out = this.next(t);
      out.at = t + 0.5 + this.k * 4; // not all at once
      return out;
    }
    next(t) {
      if (this.way.length) {
        const a = this.at, b = (this.at = this.way.shift()), d = Math.max(0.2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / settings.pace[this.full ? 0 : 1]);
        return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], d], at: t + d };
      }
      const S = this.site;
      if (!this.aboard && S.geo && S.geo.heap) this.geo = S.geo; // another boat may lie there by now
      const G = this.geo, mode = S.mode(), wait = 2.5 + this.r() * 2.5;
      if (!this.done) { // sets down or takes up, by which way the load goes
        this.done = true;
        this._hold(this.aboard === (mode === 'ashore') && mode ? S.load : 0);
        return Object.assign(stand(t, this.at, this.aboard ? G.hold : G.heap, wait), { misc: this.misc });
      }
      const drop = G.drop[this.k % G.drop.length];
      if (this.aboard) this.way = [G.up[0], G.up[1], ...G.home, drop];
      else {
        if (!mode) return stand(t, this.at, this.r() < 0.5 ? G.heap : G.hold, 5 + this.r() * 8);
        this.way = [...G.back, G.down[1], G.down[0], G.take];
      }
      this.aboard = !this.aboard;
      this.done = false;
      return this.next(t);
    }
  }

  // ------------------------------------------------------------------ the quayside
  /** One berth: the boat that lies there, its planks, its pile and its people. */
  class Site {
    constructor(all, berth, i) {
      this.all = all; this.berth = berth; this.key = 'berth-' + i;
      const p = all.river.net.axes[berth.k].at(berth.s, berth.o);
      this.x = p[0]; this.z = p[1];
      this.pile = { load: 0, amount: 0 };
      this.boat = null; this.geo = null; this.was = 0;
    }

    /** The boat that is moored here now, if porters unload it. */
    now() { const b = this.berth.by; return b && b.on && b.state === 'moor' && b.name !== 'raft' && !b.craned ? b : null; }

    get load() { return this.boat ? this.boat.load : 0; }

    /** 'ashore' or 'aboard': the way the load goes; null when there is nothing to do, or no time left. */
    mode() {
      const b = this.now();
      if (!b || b !== this.boat || b.t < settings.last || !this.all.river.day) return null;
      const u = 1 - b.t / b.stay;
      return u < 0.6 && b.fill > 0.01 ? 'ashore' : u > 0.66 && b.back ? 'aboard' : null;
    }

    step(dt) {
      const b = this.now(), P = this.pile;
      if (b !== this.boat) { this.boat = b; this.geo = null; this.was = b ? b.fill : 0; }
      if (b) {
        const d = this.was - b.fill;
        this.was = b.fill;
        if (d > 0) { if (P.load !== b.load) { P.load = b.load; P.amount = 0; } P.amount = Math.min(1, P.amount + d); return; }
        if (d < 0 && P.load === b.load) { P.amount = Math.max(0, P.amount + d); return; }
        if (1 - b.t / b.stay < 0.62) return;
      }
      P.amount = Math.max(0, P.amount - dt / settings.cleared);
    }

    /** Works out where the planks lie and how people go, for the boat that is here. False if the city is not there yet. */
    plan(footing) {
      const b = this.boat, all = this.all, A = all.river.net.axes[b.k], q = this.berth, big = b.name === 'codicaria', y = all.river.net.surface;
      const s = Math.sin(b.yaw), c = Math.cos(b.yaw), t = A.at(q.s, 0), up = t[2] * s + t[3] * c < 0 ? -1 : 1; // the bow points downstream or up
      const land = A.at(q.s, q.side), side = (land[0] - t[0]) * c - (land[1] - t[1]) * s > 0 ? 1 : -1; // on which side of the boat the bank is
      const at = (lx, ly, lz) => [b.x + lx * side * c + lz * s, y + ly, b.z - lx * side * s + lz * c];
      const shore = (l, inland) => all.shore(q, l, inland, footing);
      if (footing && !footing.known(this.x, this.z)) return false;
      const deck = big ? settings.deck : 0.12, rim = big ? settings.rim : 0.68, wide = big ? 2.5 : 1.45, ends = big ? [2.9, -2.4] : [1.9, 0.7], hold = big ? 2.06 : 0.9;
      const plank = (z, dir) => { // from the rim up to the quay, slanting along it as the height needs
        let best = null;
        for (const inland of [0.45, 1.2, 2, 3, 4, 5.5, 7]) {
          const l0 = up * z, p = shore(l0, inland), rise = p[1] - (y + rim);
          if (rise < -0.5 || (rise < 0.1 && inland < 5)) continue;
          best = shore(l0 + up * dir * clamp(rise * 1.7 - inland * 0.4, 0.4, 6), inland);
          break;
        }
        return best && [at(wide, rim + 0.05, z), best];
      };
      const a = plank(ends[0], 1), d = plank(ends[1], big ? -1 : 0);
      if (!a || !d) return (this.geo = { planks: [] });
      const G = (this.geo = { planks: [a, d], take: at(hold, deck, big ? 0.6 : ends[0]), hold: at(0, deck, big ? -0.6 : -1), up: [at(wide, rim + 0.08, ends[0]), a[1]], down: [at(wide, rim + 0.08, ends[1]), d[1]] });
      const mid = (up * (ends[0] + ends[1])) / 2, ok = (...w) => !footing || w.every((p, i) => !footing.blocked(p[0], p[2], p[1]) && (!i || footing.clear(w[i - 1], p)));
      for (const inland of [settings.pile, 3.6, 5, 2.4]) for (const l of [0, 2, -2, 4, -4, 7, -7]) { // a free place for the pile, near by
        const heap = shore(mid + l, inland), before = [0, -1, 1, -2, 2, -3, 3].map((k) => shore(mid + l + k, inland - 1.35));
        if (!ok(heap) || !ok(a[1], before[0], d[1])) continue;
        const ax = shore(mid + l + 1, inland);
        return Object.assign(G, { heap, yaw: Math.atan2(ax[0] - heap[0], ax[2] - heap[2]), drop: before.filter((p) => ok(before[0], p)), home: [], back: [], clerk: shore(mid + l + 2.9, inland + 0.3) });
      }
      return G;
    }
  }

  class Quayside {
    constructor(plan, terrain, river) {
      this.city = plan; this.terrain = terrain; this.river = river;
      this.sites = (river.allBerths || []).filter((q) => q.k === 0 && !q.guest).map((q, i) => new Site(this, q, i));
      this.yard = plan.records('neighbourhoods').filter((r) => r.density === 'industrial' && r.character === 'marble').map((r) => Rome.geom.centroid(r.polygon));
      const at = new Map((river.allBerths || []).filter((q) => q.crane).map((q) => [q.crane, q]));
      this.cranes = (plan._quayCranes || []).map((k, i) => this._crane(k, at.get(k) || null, i));
      this._dealt = river.dealt;
    }

    /** Height of the paving of a quay at (x, z), or null where there is none. */
    top(x, z) {
      for (const q of this.city._quayTops || []) {
        const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], l = Math.hypot(dx, dz), u = ((x - q.a[0]) * dx + (z - q.a[1]) * dz) / l, w = (x - q.a[0]) * q.n[0] + (z - q.a[1]) * q.n[1];
        if (u > -0.3 && u < l + 0.3 && w > 0 && w < 3.7) return q.top - 0.05;
      }
      return null;
    }

    /** [x, y, z] on the bank of berth `q`: l metres downstream of its middle, `inland` metres from the water's edge. */
    shore(q, l, inland, footing) {
      const A = this.river.net.axes[q.k], p = A.at(q.s + l, q.side * (A.bank(q.s + l, q.side) + inland)), top = this.top(p[0], p[1]);
      const y = top !== null ? top : this.terrain.meshHeightAt(p[0], p[1]);
      return [p[0], footing && footing.known(p[0], p[1]) ? footing.floor(p[0], p[1], y) + 0.01 : y, p[1]];
    }

    // ---------------------------------------------------------------- cranes
    /** The crane on platform `k`. `q` is the berth it serves; without one it stands idle. */
    _crane(k, q, i) {
      const C = settings.crane;
      if (!q) return { q, i, x: k.x, y: k.top, z: k.z, yaw: Math.atan2(k.n[1], -k.n[0]), drop: C.up, state: 'rest', walked: i * 3, tread: 0, load: 0, phase: i * 1.7 };
      const off = (dir) => Math.min(...this.yard.map((p) => Math.hypot(p[0] - k.x - dir[0] * 30, p[1] - k.z - dir[1] * 30)), 1e9);
      const t = this.river.net.axes[0].at(q.s, 0), way = off([t[2], t[3]]) < off([-t[2], -t[3]]) ? 1 : -1; // along the quay, the way the marble yard lies
      const c = { q, i, x: k.x, y: k.top, z: k.z, way, yaw: 0, drop: C.up, state: 'rest', wait: 0, walked: i * 3, tread: 0, load: 0, phase: i * 1.7, path: null, checked: false };
      c.water = Math.atan2(-k.n[0], -k.n[1]);
      this._aim(c, way);
      c.yaw = c.along;
      c.sledge = { u: 0, far: settings.sledge.near, side: 1, load: 0, state: 'home', wait: 0, walked: 0, moving: 0, stack: 0.35 };
      return c;
    }

    /** Has crane `c` set its loads down on the side `way` of it (1 downstream): `along` its heading then, `l0` where the sledge waits. */
    _aim(c, way) {
      const C = settings.crane;
      c.way = way;
      c.l0 = way * Math.sqrt(C.reach ** 2 - (C.in - settings.lane) ** 2);
      const p = this.shore(c.q, c.l0, settings.lane);
      c.along = Math.atan2(p[0] - c.x, p[2] - c.z);
    }

    /** How far the sledge can go: to where something stands on the quay, or it ends. */
    _track(c, footing) {
      const S = settings.sledge, free = (l, inland) => {
        const p = this.shore(c.q, l, inland, footing);
        return this.top(p[0], p[2]) !== null && !footing.blocked(p[0], p[2], p[1]);
      };
      const run = () => {
        let far = 0;
        for (let d = 0; d <= S.far + 7.5 && free(c.l0 + c.way * d, settings.lane); d += 0.5) far = d;
        far -= 7.5; // the men go before it
        while (far > S.near && ![-1.5, 0, 1.5].every((e) => free(c.l0 + c.way * (far + e), settings.pile))) far -= 0.5;
        return far > S.near ? far : 0; // no room: the crane sets the blocks down where it stands
      };
      c.sledge.far = run();
      if (!c.sledge.far) { this._aim(c, -c.way); if (!(c.sledge.far = run())) this._aim(c, -c.way); } // the other way, if there is room
      c.checked = true;
    }

    _work(c, dt) {
      const C = settings.crane, b = c.q.by, S = c.sledge, y = this.river.net.surface;
      const boat = b && b.on && b.state === 'moor' && b.craned && b.fill > 0.01 && this.river.day ? b : null;
      const low = c.y + C.tip - (y + settings.deck + C.block), ground = C.tip - 0.05 - C.block - (S.far ? 0.3 : 0);
      let yaw = c.along, drop = C.up;
      c.wait -= dt;
      const there = () => Math.abs(wrap(yaw - c.yaw)) < 0.01 && Math.abs(drop - c.drop) < 0.02;
      if (c.state === 'rest') { if (boat && there()) c.state = 'out'; }
      if (c.state === 'out' || c.state === 'down' || c.state === 'hook' || c.state === 'up') {
        yaw = boat ? Math.atan2(boat.x - Math.sin(boat.yaw) * 0.7 - c.x, boat.z - Math.cos(boat.yaw) * 0.7 - c.z) : c.water;
        if (c.state === 'out' && there()) c.state = boat ? 'down' : 'rest';
        if (c.state === 'down' || c.state === 'hook') drop = low;
        if (c.state === 'down' && there()) { c.state = 'hook'; c.wait = C.hold; }
        if (c.state === 'hook' && c.wait <= 0) { if (boat) { c.load = 4; boat.fill = Math.max(0, boat.fill - 0.5); } c.state = 'up'; }
        if (c.state === 'up') { drop = C.up; if (there()) c.state = c.load ? 'in' : 'rest'; }
      } else if (c.state === 'in') { if (there() && S.state === 'home' && !S.load) c.state = 'set'; }
      else if (c.state === 'set') { drop = ground; if (there()) { c.state = 'free'; c.wait = C.hold; } }
      else if (c.state === 'free') {
        if (c.wait > 0) drop = ground;
        else { if (c.load) { c.load = 0; if (S.far) S.load = 4; else S.stack = Math.min(1, S.stack + 1 / settings.sledge.stack); } if (there()) c.state = 'rest'; }
      }
      const turned = clamp(wrap(yaw - c.yaw), -C.turn * dt, C.turn * dt), rope = near(c.drop, drop, (c.load ? C.hoist : C.slack) * dt) - c.drop;
      if (Math.abs(rope) < 1e-6 || c.drop <= C.up + 0.3) c.yaw = wrap(c.yaw + turned); // it turns only with the rope up
      c.drop += rope;
      c.tread += ((Math.abs(rope) > 1e-5 ? 1 : 0) - c.tread) * Math.min(1, dt * 4);
      c.walked -= rope * 2.6; // up: he walks forward; down: back
      c.busy = c.state !== 'rest';
    }

    _drag(c, dt) {
      const S = c.sledge, L = settings.sledge;
      S.stack = Math.max(0.17, S.stack - dt / (settings.cleared * 4)); // the yard fetches them
      S.moving = 0;
      if (!S.far) return;
      S.wait -= dt;
      if (S.state === 'home') { if (S.load && S.wait < -4) S.state = 'go'; }
      if (S.state === 'go' || S.state === 'back') {
        const go = S.state === 'go', to = go ? S.far : 0, v = L.pace[go ? 0 : 1] * dt, was = S.u;
        S.u = near(S.u, to, v);
        S.walked += Math.abs(S.u - was); S.moving = 1;
        if (S.u === to) { S.state = go ? 'off' : 'turn'; S.wait = go ? 14 : 8; S.now = 0; }
      } else if (S.state === 'off' || S.state === 'turn') { // the block is levered off; the men go round to the other end
        S.now += dt;
        if (S.state === 'off' && S.load && S.wait < 8) { S.load = 0; S.stack = Math.min(1, S.stack + 1 / L.stack); }
        if (S.wait < 8) { const k = clamp(1 - S.wait / 8, 0, 1); S.side = (S.state === 'off' ? 1 - 2 * k : 2 * k - 1); S.moving = 1; S.walked += dt * 0.9; }
        if (S.wait <= 0) { S.side = S.state === 'off' ? -1 : 1; S.state = S.state === 'off' ? 'back' : 'home'; }
      }
    }

    /** Where the sledge, `on` metres further along its way and `off` to the side, is: [x, y, z]. */
    track(c, on, off) { return this.shore(c.q, c.l0 + c.way * on, settings.lane + (off || 0)); }

    // ---------------------------------------------------------------- one step, and who is near
    step(dt) {
      if (!(dt > 0)) return;
      for (const s of this.sites) s.step(dt);
      for (const c of this.cranes) if (c.q) { this._work(c, dt); this._drag(c, dt); }
    }

    /** Lets the porters in and out of the crowd round the camera. Called with the other scans (ecs/systems/crowd.js). */
    scan(crowd, cam, now, reach) {
      const R = settings.radius * (reach || 1), footing = crowd.footing, again = this._dealt !== this.river.dealt;
      this._dealt = this.river.dealt;
      for (const c of this.cranes) if (c.q && !c.checked && Math.hypot(c.x - cam.x, c.z - cam.z) < R && footing.known(c.x, c.z)) this._track(c, footing);
      for (const s of this.sites) {
        const d = Math.hypot(s.x - cam.x, s.z - cam.z, cam.y - this.river.net.surface), has = crowd.has(s.key);
        if (has && (again || d > R + 40 || (!s.boat && d > 60))) { crowd.dropChunk(s.key); s.geo = null; } // the hour was moved by hand: the boat they were on is gone
        if (d > R || !s.boat) continue;
        if (!s.geo && !s.plan(footing)) continue;
        if (crowd.has(s.key) || !s.geo.drop || !s.geo.drop.length || !s.mode()) continue;
        crowd.reserve(s.key);
        for (let k = 0; k < (s.boat.name === 'codicaria' ? settings.porters : settings.few); k++) if (!crowd.add(s.key, new Porter(s, k), now)) return;
        const r = Rome.crowdgen.rng(Rome.crowdgen.hash(s.key + 'clerk')), G = s.geo, a = Rome.errands.person(r, 'merchant', 'scroll');
        if (!footing.blocked(G.clerk[0], G.clerk[2], G.clerk[1])) crowd.add(s.key, new Rome.errands.Resident(a, G.clerk, [[G.up[1][0], G.up[1][2]], [G.heap[0], G.heap[2]]], 7), now);
      }
    }

    /** What is heard of the work, for ecs/systems/audio.js: [{ of, x, y, z, sounds }]. */
    heard() {
      const out = [];
      for (const s of this.sites) if (s.geo && s.geo.heap && s.mode()) out.push({ of: s, x: s.geo.heap[0], y: s.geo.heap[1] + 0.8, z: s.geo.heap[2], sounds: s.load === 2 ? { crock: 2, crate: 1 } : { crate: 3, cloth: 1 } });
      for (const c of this.cranes) if (c.tread > 0.5) out.push({ of: c, x: c.x, y: c.y + 3, z: c.z, sounds: { creak: 1 } });
      return out;
    }
  }

  Rome.unloading = { settings, Quayside };
})(window.Rome);
