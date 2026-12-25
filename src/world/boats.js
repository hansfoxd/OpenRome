/**
 * River traffic: the boats of the Tiber and what they do. render/boats.js draws them.
 *
 * What happens at the berths is in world/unloading.js.
 *
 *   codicaria   the barge of the sea trade. It comes up from Ostia and Portus on a rope, hauled along either bank by a gang of
 *               men or yokes of oxen, as far as the ports below the Pons Sublicius and no further, is poled along the last quay to
 *               its berth, unloads, swings round and drifts home down the middle of the river with its mast lowered.
 *   freighter   a flat boat of the upper river. It drifts down from the hills under the northern bridges to the warehouses
 *               above the island and is rowed back up in the slack water by the bank.
 *   raft        timber floated down the upper river. At its berth it is taken apart, log by log.
 *   skiff       light oared boats going about between landings all over the river, the arms of the island included.
 *   ferry       crosses from bank to bank, held up into the stream.
 *   fisher      small fishing boats round the island and the mouth of the sewers, some of them out at night with a fire.
 *
 * Unlike the carts these are not functions of time but a small running world: some eighty boats, moved every frame
 * wherever the camera is, that see each other. A boat slows down behind another, waits to cast off or to cross until the
 * way is free, takes a berth only if one is empty, and goes through the middle of a bridge's opening. Places are (s, o) on
 * an axis of the river (world/river.js). By night nobody sets out, except a few fishers; whoever is under way comes in.
 * When the hour is moved by hand the river is dealt out anew for that hour. All grade D, no boat has a name.
 */
(function (Rome) {
  'use strict';

  /** Kinds, the same numbers as render/boats.js. */
  const KIND = { codicaria: 0, freighter: 1, raft: 2, skiff: 3, ferry: 4, fisher: 5 };
  const NAMES = Object.keys(KIND);
  // Loads, the same numbers as render/boats.js: 1 sacks, 2 amphorae, 3 timber, 4 stone, 5 bricks, 6 barrels
  const LOADS = { up: [[1, 4], [2, 5], [4, 1]], down: [[5, 3], [4, 1]], upper: [[6, 3], [1, 2], [3, 3], [4, 1]] };

  const settings = {
    /** How many of each there are, on and off the map. */
    count: { codicaria: 30, freighter: 16, raft: 7, skiff: 16, ferry: 5, fisher: 10 },
    size: { codicaria: [17, 5.2], freighter: [12, 3], raft: [15, 4.6], skiff: [6.4, 1.8], ferry: [8.4, 2.2], fisher: [5, 1.5] },
    /** Metres a second over the ground: hauled, poled along a quay, rowed or drifting. The stream runs at `stream`. */
    stream: 0.9,
    speed: { hauled: 0.7, poled: 0.42, drift: 1.1, raft: 0.95, freightUp: 0.5, skiffDown: 1.7, skiffUp: 0.85, ferry: 0.75 },
    /** Minutes at the berth, and away beyond the edge of the map. */
    stay: { codicaria: [9, 20], freighter: [6, 12], raft: [6, 10], skiff: [0.6, 4], ferry: [0.6, 2] },
    away: { codicaria: [1, 9], freighter: [1, 14], raft: [2, 16] },
    /** Share of the time under way, at a berth and away, for dealing the boats out. */
    deal: { codicaria: [0.5, 0.42, 0.08], freighter: [0.7, 0.22, 0.08], raft: [0.7, 0.22, 0.08] },
    /** Hours between which boats set out (solar time). */
    day: [5, 19.2],
    late: 21.5, // skiffs and ferries run a little longer, with a lamp
    berth: { every: 36, gap: 1.0, near: 25, quayBarge: 17, bridge: 30 },
    /** Lanes: metres off the bank for a boat close in, by an open bank and past berths. */
    close: 8, closeQuay: 13.5,
    /** The hauling gang: metres of rope before the boat, men, metres between them, water left to the next hauled boat, seconds they rest after casting off. */
    team: { ahead: 26, men: 8, gap: 1.35, space: 46, rest: 25, home: 1.25, oxen: 0.4 },
    /** Metres before the end of the upper row at which a boat takes a berth; share of the barges bound for the quays the left towpath leads to; how much sooner a quay is taken than an open bank. */
    reserve: 700, emporium: 0.62, quayFirst: 12,
  };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (t) => Rome.river.smoothstep(t);
  const mix = (a, b, f) => a + (b - a) * f;
  const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  class River {
    constructor(plan, terrain) {
      this.plan = plan;
      this.terrain = terrain;
      this.rand = rng(210);
      this.boats = [];
      this.gangs = []; // hauling gangs on their way home
      this.net = Rome.river.build(plan, terrain);
      this.hour = 12;
      this._last = null;
      this._look = 0;
      if (!this.net.axes.length || this.net.axes[0].L < 400) return;
      this._lanes();
      this._berths();
      this._landings();
      for (const name of NAMES) for (let i = 0; i < settings.count[name]; i++) this._make(name, i);
      this.deal(Rome.sky ? Rome.sky.hour : 12);
    }

    between([a, b]) { return a + this.rand() * (b - a); }
    pick(table) { let t = 0; for (const [, w] of table) t += w; let x = this.rand() * t; for (const [v, w] of table) { x -= w; if (x <= 0) return v; } return table[0][0]; }
    get day() { return this.hour >= settings.day[0] && this.hour <= settings.day[1]; }
    get late() { return this.hour >= settings.day[0] && this.hour <= settings.late; }

    // ---- lanes, berths and landings ---------------------------------------------------------------------------

    _lanes() {
      const N = this.net, S = settings, R = Rome.river;
      this.low = R.lowest(N); // the lowest bridge: the sea trade stops below it
      this.paths = R.towpaths(N);
      this.zones = this.plan.records('neighbourhoods').filter((r) => r.density === 'industrial' && Array.isArray(r.polygon) && r.polygon.length > 2);
      this.lanes = N.axes.map((A, k) => {
        const mid = (s) => (A.free(s, 1) - A.free(s, -1)) / 2, wide = (s) => Math.min(1, (A.free(s, 1) + A.free(s, -1)) / 62);
        const close = (side) => (s) => side * (A.free(s, side) - (this._port(k, s, side) ? S.closeQuay : S.close));
        return {
          left: R.lane(N, k, close(1), 5, 5.2), right: R.lane(N, k, close(-1), 5, 5.2),
          down: R.lane(N, k, (s) => mid(s) - 2 * wide(s), 6, 5.2),
          skiffDown: R.lane(N, k, (s) => mid(s) + 7 * wide(s), 3.5, 2.4), skiffUp: R.lane(N, k, (s) => mid(s) - 11 * wide(s), 3.5, 2.4),
        };
      });
    }

    /** Is the bank on `side` at s a place where ships are handled? */
    _port(k, s, side) {
      const A = this.net.axes[k];
      if (Rome.river.quayAt(this.net, k, s, side, 14)) return true;
      const p = A.at(s, side * (A.bank(s, side) + 4)), m = settings.berth.near;
      return this.zones.some((r) => Rome.geom.pointInRing(p[0], p[1], r.polygon) || r.polygon.some((a, i) => Rome.geom.distToSegment(p[0], p[1], a, r.polygon[(i + 1) % r.polygon.length]).d <= m));
    }

    /** A place alongside the bank for a boat L by B: { k, s, side, o, skew }. */
    _alongside(k, s, side, L, B, gap) {
      const A = this.net.axes[k], a = A.bank(s - L / 2, side), b = A.bank(s + L / 2, side);
      const w = Math.min(a, b, A.bank(s, side), A.bank(s - L / 4, side), A.bank(s + L / 4, side));
      return { k, s, side, o: side * (w - gap - B / 2), skew: Math.atan2((b - a) * side, L) * 0.7 };
    }

    /** Is (s, side) of axis k free of bridges, quay barges, ferries and berths, `m` metres either way? */
    _freeBank(k, s, side, m, others) {
      const A = this.net.axes[k];
      if (this.net.bridges[k].some((b) => Math.abs(b.s - s) < m + settings.berth.bridge / 2 + b.width / 2)) return false;
      const p = A.at(s, side * (A.bank(s, side) - 3));
      if ((this.plan._quayBarges || []).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 5.5 + m)) return false;
      return !others.some((b) => { const q = this.net.axes[b.k].at(b.s, b.o); return Math.hypot(q[0] - p[0], q[1] - p[1]) < (b.half || 3) + m; });
    }

    _berths() {
      const A = this.net.axes[0], S = settings, sea = S.size.codicaria, up = S.size.raft;
      this.berths = { left: [], right: [], upper: [] };
      const all = this.allBerths = (this.plan._warships || []).map((q) => ({ k: q.k, s: q.s, side: q.side, o: q.o, skew: 0, half: q.half + 1, by: null, quay: true, guest: true })); // where the warships lie (world/warships.js)
      const steps = (this.plan._quayStairs || []).map((p) => A.locate(p[0], p[1])); // nobody lies across the steps of a quay
      const onSteps = (s, side, half) => steps.some((q) => q.o * side > 0 && Math.abs(q.s - s) < half + 1.8 && Math.abs(Math.abs(q.o) - A.bank(q.s, side)) < 8);
      const add = (list, s, side, size) => { if (onSteps(s, side, size[0] / 2) || !this._port(0, s, side) || !this._freeBank(0, s, side, size[0] / 2 + 3, all)) return false; const b = Object.assign(this._alongside(0, s, side, size[0], size[1], S.berth.gap), { half: size[0] / 2, by: null, quay: Rome.river.quayAt(this.net, 0, s, side, 4) }); list.push(b); all.push(b); return b; };
      const leftEnd = (this.paths.find((p) => p.side > 0) || { from: A.L }).from;
      const rowOf = (s, side) => (side > 0 && s > leftEnd - 650 ? this.berths.left : this.berths.right);
      for (const crane of this.plan._quayCranes || []) { // first under the cranes, for the boats with stone
        const l = A.locate(crane.x, crane.z), side = l.o > 0 ? 1 : -1;
        if (l.s < this.low + 45 || l.s > A.L - 60 || Math.abs(Math.abs(l.o) - A.bank(l.s, side)) > 6) continue;
        const b = add(rowOf(l.s, side), l.s, side, sea);
        if (b) b.crane = crane;
      }
      // below the bridges: the quays beside which the left-hand gangs stop take the boats of the left bank, all others those of the right
      for (const side of [1, -1]) for (let s = this.low + 45; s < A.L - 60;) s += add(rowOf(s, side), s, side, sea) ? S.berth.every : 4;
      const split = this.net.split[0];
      for (const side of [1, -1]) for (let s = split - 40; s > 300;) s -= add(this.berths.upper, s, side, up) ? S.berth.every - 4 : 4;
    }

    _landings() {
      const N = this.net, S = settings;
      this.ferries = [];
      const A = N.axes[0], stops = [0].concat(N.bridges[0].map((b) => b.s).filter((s) => s < N.split[0] || s > N.merge[0]), [A.L]);
      for (let i = 1; i < stops.length; i++) { // half way between two bridges far apart, or a bridge and the edge of the map
        const a = stops[i - 1], b = stops[i];
        if (b - a < 420 || (a < N.split[0] && b > N.merge[0])) continue;
        const n = b - a > 1300 ? 2 : 1;
        for (let j = 1; j <= n; j++) for (let k = 0, s0 = a + ((b - a) * j) / (n + 1); k < 60; k++) {
          const s = s0 + (k % 2 ? 1 : -1) * k * 5;
          if (![1, -1].every((side) => this._freeBank(0, s, side, 8, this.allBerths))) continue;
          const [L, B] = S.size.ferry, l = this._alongside(0, s, 1, L, B, 0.5), r = this._alongside(0, s, -1, L, B, 0.5);
          this.ferries.push({ s, left: l, right: r, half: 5 }); l.half = r.half = 5;
          break;
        }
      }
      const taken = this.allBerths.concat(...this.ferries.map((f) => [f.left, f.right]));
      this.stops = []; // landings of the skiffs, with a place on every axis that passes them
      const [L, B] = S.size.skiff;
      N.axes.forEach((X, k) => {
        for (const side of [1, -1]) for (let s = k ? N.split[k] + 30 : 40; s < (k ? N.merge[k] - 30 : X.L - 40); s += 55) {
          if (!this._freeBank(k, s, side, L / 2 + 1.5, taken)) continue;
          const at = [];
          at[k] = this._alongside(k, s, side, L, B, 0.5);
          const p = X.at(s, at[k].o);
          N.axes.forEach((Y, j) => {
            if (j === k || (s > N.split[k] - 40 && s < N.merge[k] + 40)) return;
            const q = Y.locate(p[0], p[1]);
            at[j] = Object.assign({}, at[k], { k: j, s: q.s, o: q.o });
          });
          this.stops.push({ at, by: null, half: 4 });
        }
      });
    }

    // ---- the boats ----------------------------------------------------------------------------------------------

    _make(name, i) {
      const r = this.rand, [L, B] = settings.size[name];
      if (name === 'ferry' && !this.ferries[i]) return;
      this.boats.push({
        name, kind: KIND[name], id: this.boats.length, L, B, k: 0, s: 0, o: 0, x: 0, z: 0, yaw: 0, v: 0, vx: 0, vz: 0, on: false,
        state: 'away', t: 0, berth: null, run: null, turn: null, gang: null, fill: 1, load: 0,
        work: 0, stroke: r() * 6, mast: 0, lamp: false, phase: r() * 6.28, tunic: Math.floor(r() * 12), tone: 0.93 + r() * 0.14,
        idle: 0, blind: 0, night: r(), oxen: r() < settings.team.oxen, seat: i,
      });
    }

    _lift(b) { if (b.berth) { b.berth.by = null; b.berth = null; } }
    _axis(b) { return this.net.axes[b.k]; }

    /** World place of a boat from (s, o); its speed over the ground from the last one. */
    _put(b, dt) {
      const p = this._axis(b).at(b.s, b.o);
      if (dt > 0) { b.vx = (p[0] - b.x) / dt; b.vz = (p[1] - b.z) / dt; } else b.vx = b.vz = 0;
      b.x = p[0]; b.z = p[1];
      return p;
    }

    /** Heading of the axis at s, going `dir` along it (0: +z, turning towards +x). */
    _along(b, s, dir) { const p = this._axis(b).at(s, 0); return Math.atan2(p[2] * dir, p[3] * dir); }

    _lane(b, name) { return this.lanes[b.k][name]; }

    /** The offset at s of a boat on its run: its lane, and near the end the way in to its place. */
    _offset(b, s) {
      const r = b.run, o = this._axis(b).value(r.lane, s) + r.err;
      if (!r.to) return o;
      const rem = (r.to.s - s) * r.dir;
      return rem < r.blend ? mix(o, r.to.o, smooth(1 - rem / r.blend)) : o;
    }

    /** Sets a boat off along `lane`; `to` a place alongside, or `end` a station past the edge of the map. */
    _sail(b, dir, lane, speed, to, end) {
      const A = this._axis(b);
      b.state = 'run';
      b.run = { dir, lane, speed, err: 0, to: null, blend: 0, end, crossed: false, waited: 0 };
      b.run.err = b.o - A.value(lane, b.s);
      if (to) this._aim(b, to);
    }

    _aim(b, to) {
      const r = b.run;
      r.to = to;
      const across = Math.abs(to.o - this._axis(b).value(r.lane, to.s));
      r.blend = Math.max(b.L * 1.75, across * 2.3);
      r.crossed = across < 18;
    }

    /** Is the way from where b lies to (x, z) free of others for the next T seconds? */
    clear(b, x, z, T) {
      for (const j of this.boats) {
        if (!j.on || j === b) continue;
        const need = (b.L + j.L) / 2 + 3;
        for (let i = 0; i <= 5; i++) {
          const f = i / 5, dx = b.x + (x - b.x) * f - j.x - j.vx * T * f, dz = b.z + (z - b.z) * f - j.z - j.vz * T * f;
          if (dx * dx + dz * dz < need * need) return false;
        }
      }
      return true;
    }

    /** The speed another boat ahead leaves to b (Infinity: none in the way). */
    _ahead(b) {
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), k = b.L > 9 ? 0.07 : 0.16, keep = b.L > 9 ? 4 : 2;
      let lim = Infinity;
      b.side = 0;
      for (const j of this.boats) {
        if (!j.on || j === b) continue;
        const dx = j.x - b.x, dz = j.z - b.z, on = dx * fx + dz * fz;
        if (on <= 0 || on > 90) continue;
        const swings = j.state === 'turn', c = swings ? 1 : Math.abs(Math.sin(j.yaw) * fx + Math.cos(j.yaw) * fz), n = swings ? 1 : Math.sqrt(Math.max(0, 1 - c * c));
        const lat = dx * fz - dz * fx, need = b.B / 2 + (c * j.B + n * j.L) / 2 + 0.7;
        if (on < 28 && Math.abs(lat) < need + 1.2) b.side = lat > 0 ? -1 : 1; // a light boat goes round by the side with more room (_run)
        if (Math.abs(lat) > need) continue;
        const gap = on - b.L / 2 - (c * j.L + n * j.B) / 2;
        lim = Math.min(lim, Math.max(0, j.vx * fx + j.vz * fz + (gap - (b.gang && j.gang ? settings.team.space : keep)) * k)); // a gang walks beside the next boat's wake, not beside the boat
      }
      return lim;
    }

    // ---- one step ---------------------------------------------------------------------------------------------------

    /** Moves everything on by `dt` seconds. `hour`: the solar hour now. */
    step(dt, hour) {
      if (!this.boats.length) return;
      if (this._last !== null) { const d = Math.abs(wrap(((hour - this._last) * Math.PI) / 12)) * 12 / Math.PI; if (d > 0.4) this.deal(hour); }
      this._last = this.hour = hour;
      if (!(dt > 0)) return;
      this._look = (this._look + 1) % 12;
      for (const b of this.boats) {
        b.lamp = b.on && !this.day && (b.state !== 'moor' || b.name === 'codicaria' ? b.night < 0.6 || b.name === 'fisher' : b.night < 0.2);
        this[b.name === 'ferry' ? '_ferry' : b.name === 'fisher' ? '_fisher' : '_' + b.state](b, dt);
        const full = b.name === 'codicaria' ? 3.0 : 2.4;
        if (b.work > 0) b.stroke += (dt * 6.2832 * b.work) / full;
      }
      for (let i = this.gangs.length - 1; i >= 0; i--) {
        const g = this.gangs[i];
        g.rest -= dt;
        g.moving = g.rest <= 0;
        if (g.moving) { g.s += settings.team.home * dt; g.walked += settings.team.home * dt; }
        if (g.s > this.net.axes[0].L + 20) this.gangs.splice(i, 1);
      }
    }

    _away(b, dt) {
      b.on = false;
      b.t -= dt;
      if (b.t > 0 || !this.day) return;
      this._enter(b);
    }

    /** Brings a boat onto the map at its end of the river, if there is room. */
    _enter(b) {
      const S = settings, A = this.net.axes[0], sea = b.name === 'codicaria';
      b.k = 0;
      let lane, group = 'upper', side = 0;
      if (sea) {
        const L = this.berths.left, R = this.berths.right;
        if (!L.length && !R.length) { b.t = 1e9; return; }
        group = !R.length || (L.length && this.rand() < settings.emporium) ? 'left' : 'right';
        side = group === 'left' ? 1 : -1;
        lane = group;
      } else { if (!this.berths.upper.length) { b.t = 1e9; return; } lane = 'down'; }
      b.group = group;
      b.s = sea ? A.L + b.L * 0.6 : -b.L * 0.6;
      b.o = A.value(this._lane(b, lane), b.s);
      this._put(b, 0);
      if (this.boats.some((j) => j.on && Math.hypot(j.x - b.x, j.z - b.z) < (sea && j.gang ? S.team.space + b.L + 4 : 48))) { b.t = 8; return; }
      b.on = true;
      b.fill = 1; b.mast = 0;
      b.load = b.name === 'raft' ? 3 : this.pick(sea ? LOADS.up : LOADS.upper);
      b.yaw = this._along(b, b.s, sea ? -1 : 1);
      this._sail(b, sea ? -1 : 1, this._lane(b, lane), sea ? settings.speed.hauled : b.name === 'raft' ? settings.speed.raft : settings.speed.drift * 0.95);
      b.v = b.run.speed;
      b.gang = sea ? { side, s: b.s - b.L / 2 - settings.team.ahead, oxen: b.oxen, walked: 0, moving: true, rest: 0, seed: b.id } : null;
    }

    /**
     * Looks for an empty berth ahead, for a boat that has none yet: quays before open banks. A barge knows its berth when it comes
     * onto the map, a boat of the upper river when it nears the row, or the first berths would take them all.
     */
    _reserve(b) {
      const r = b.run, row = this.berths[b.group], ahead = (q) => (q.s - b.s) * r.dir;
      if (b.name !== 'codicaria' && !row.every((q) => ahead(q) < settings.reserve)) return;
      const list = row.filter((q) => !q.by && ahead(q) > 60);
      if (!list.length) return;
      const q = this.pick(list.map((a) => [a, a.quay ? settings.quayFirst : 1]));
      q.by = b; b.berth = q;
      this._suit(b);
      this._aim(b, q);
    }

    /** Stone goes to a berth with a crane, all else to the others: what one barge in ten or so carries is settled with its berth, at the edge of the map. */
    _suit(b) {
      if (b.name !== 'codicaria') return;
      if (b.berth.crane) b.load = 4;
      else if (b.load === 4) b.load = 2;
    }

    _castOff(b) {
      if (!b.gang) return;
      b.gang.rest = settings.team.rest; b.gang.moving = false;
      this.gangs.push(b.gang);
      b.gang = null;
    }

    _cruise(b) {
      const S = settings.speed, r = b.run;
      if (b.name === 'codicaria') return r.dir < 0 ? (b.gang ? S.hauled : S.poled) : S.drift;
      return r.speed;
    }

    /** Under way along its lane, and in to its place at the end. */
    _run(b, dt) {
      const r = b.run, S = settings, A = this._axis(b);
      let want = this._cruise(b);
      if (b.group && !r.to && !b.leaving) {
        if (((b.id + this._look) % 12) === 0) this._reserve(b);
        if (!r.to) { // no berth yet: hold before the last one of the row
          const far = this.berths[b.group].reduce((m, q) => Math.max(m, (q.s - b.s) * r.dir), -1e9);
          want = Math.min(want, Math.max(0.0, (far - 90) * 0.03));
        }
      }
      if (b.gang) { // the towpath ends at the quay, and the rope goes when the boat turns in to its berth
        const p = this.paths.find((q) => q.side === b.gang.side);
        if (!p || b.gang.s < p.from || (r.to && (b.s - r.to.s) < r.blend)) this._castOff(b);
      }
      let rem = Infinity;
      if (r.to) {
        rem = (r.to.s - b.s) * r.dir;
        want = Math.min(want, Math.sqrt(Math.max(0, 2 * (b.L > 9 ? 0.012 : 0.09) * rem)) + 0.04);
        if (!r.crossed && rem < r.blend + 4) { // across the stream to the other bank: wait for a gap
          const p = A.at(r.to.s, r.to.o);
          r.waited += dt;
          if (((b.id + this._look) % 6) === 0 && (r.waited > 150 || this.clear(b, p[0], p[1], rem / Math.max(0.2, want)))) r.crossed = true;
          if (!r.crossed) want = Math.min(want, Math.max(0, (rem - r.blend) * 0.1));
        }
      }
      if (((b.id + this._look) % 4) === 0 || b.lim === undefined) b.lim = this._ahead(b);
      if (b.blind > 0) b.blind -= dt;
      else if (b.lim < want) want = b.lim;
      b.idle = b.v < 0.03 ? b.idle + dt : 0;
      if (b.idle > 45) { b.idle = 0; b.blind = 25; } // two boats waiting for each other: one goes on
      const acc = b.L > 9 ? 0.04 : 0.2;
      b.v += clamp(want - b.v, -acc * 2.5 * dt, acc * dt);
      const ds = b.v * dt;
      if (b.name === 'skiff' && b.side && !(rem < r.blend * 0.6)) { // `side` is seen from the boat: +1 its left hand
        const err = r.err + b.side * r.dir * dt * 0.9, o = A.value(r.lane, b.s) + err;
        if (o < A.free(b.s, 1) - 2.5 && o > 2.5 - A.free(b.s, -1)) r.err = err;
      } else r.err *= Math.exp(-ds / (this._bridge(b, 35) ? 5 : 14));
      b.s += r.dir * ds;
      b.o = this._offset(b, b.s);
      const p = this._put(b, dt), q = A.at(b.s + r.dir * 2, this._offset(b, b.s + r.dir * 2));
      const along = Math.atan2(p[2] * r.dir, p[3] * r.dir);
      let yaw = along + wrap(Math.atan2(q[0] - p[0], q[1] - p[1]) - along) * 0.75;
      if (r.to) yaw += r.to.skew * smooth(1 - rem / r.blend);
      b.yaw += clamp(wrap(yaw - b.yaw), -0.5 * dt, 0.5 * dt);
      if (b.gang) { b.gang.s = b.s - b.L / 2 - S.team.ahead; b.gang.walked += ds; b.gang.moving = b.v > 0.05; }
      // what the crew does: oars and poles when it goes against the stream or comes alongside
      const against = r.dir < 0 && !b.gang;
      b.work += (((against || (r.to && rem < r.blend) || b.name === 'skiff') && b.v > 0.05 ? 1 : 0) - b.work) * Math.min(1, dt);
      if (b.name === 'skiff' && this._tight(b)) b.work = Math.max(0, b.work - dt * 2.5); // oars in, between piles
      if (b.name === 'codicaria') b.mast = clamp(b.mast + (b.gang ? -1 : r.dir > 0 ? 1 : 0) * dt * 0.06, 0, 1);
      if (r.to && rem < 0.15) this._arrive(b);
      else if (!r.to && r.end !== undefined && (r.end - b.s) * r.dir < 0) this._leave(b);
    }

    /** The bridge within `m` metres, if any; and is it one with narrow openings? */
    _bridge(b, m) { return this.net.bridges[b.k].find((q) => Math.abs(q.s - b.s) < q.width / 2 + m); }
    _tight(b) { const q = this._bridge(b, 7); return !!q && q.openings.length > 0 && q.openings[0].half < 3.5; }

    _arrive(b) {
      b.state = 'moor'; b.v = 0; b.vx = b.vz = 0; b.run = null; b.idle = 0; b.lim = undefined;
      b.stay = b.t = this.between(settings.stay[b.name]) * 60;
      b.back = b.name === 'codicaria' ? this.rand() < 0.45 : b.name === 'freighter' ? this.rand() < 0.3 : false;
      b.start = b.fill;
      b.craned = !!(b.berth && b.berth.crane) && b.load === 4; // the crane empties it (world/unloading.js)
      if (b.craned) b.back = false;
      this._castOff(b);
    }

    _leave(b) {
      this._lift(b); this._castOff(b);
      b.on = false; b.leaving = false; b.run = null; b.state = 'away'; b.group = null; b.lim = undefined;
      b.t = this.between(settings.away[b.name] || [1, 5]) * 60;
    }

    /** At a berth: the load goes ashore, sometimes another comes aboard, then the boat waits for a gap and swings out. */
    _moor(b, dt) {
      b.t -= dt;
      b.work = Math.max(0, b.work - dt);
      const u = 1 - Math.max(0, b.t) / b.stay;
      if (b.name === 'raft') { b.fill = 1 - clamp(u * 1.05 - 0.05, 0, 1); if (b.t <= 0) this._leave(b); return; }
      if (b.name === 'codicaria') b.mast = clamp(b.mast + dt * 0.05, 0, 1);
      if (b.craned) { if (b.fill > 0.01) b.t = Math.max(b.t, 45); } else if (b.name !== 'skiff') {
        if (u < 0.65) b.fill = Math.min(b.fill, b.start * (1 - clamp((u - 0.05) / 0.55, 0, 1)));
        else if (b.back && b.t > 0) { if (b.fill <= 0.01) { b.load = b.name === 'codicaria' ? this.pick(LOADS.down) : 1; this._suit(b); } b.fill = Math.max(b.fill, clamp((u - 0.68) / 0.3, 0, 1) * 0.7); }
      }
      if (b.t > 0 || ((b.id + this._look) % 12) !== 0) return;
      if (b.name === 'skiff' ? !this.late : !this.day) return;
      if (b.name === 'skiff') { this._skiffTrip(b); return; }
      const sea = b.name === 'codicaria';
      this._swing(b, sea ? 1 : -1, this._lane(b, sea ? 'down' : 'left'), sea ? settings.speed.drift : settings.speed.freightUp, sea ? 52 : 34, null, sea ? this.net.axes[0].L + b.L * 0.6 : -b.L * 0.6);
    }

    _skiffTrip(b) {
      const here = b.stop, opts = [];
      for (const q of this.stops) {
        if (q.by || q === here) continue;
        for (let k = 0; k < this.net.axes.length; k++) { const a = here.at[k], c = q.at[k]; if (a && c && Math.abs(a.s - c.s) > 160 && Math.abs(a.s - c.s) < 1300) opts.push([q, k]); }
      }
      if (!opts.length) { b.t = 60; return; }
      const [q, k] = opts[Math.floor(this.rand() * opts.length)], a = here.at[k], c = q.at[k], dir = c.s > a.s ? 1 : -1;
      const old = [b.k, b.s, b.o];
      b.k = k; b.s = a.s; b.o = a.o;
      if (this._swing(b, dir, this._lane(b, dir > 0 ? 'skiffDown' : 'skiffUp'), dir > 0 ? settings.speed.skiffDown : settings.speed.skiffUp, 14, c)) {
        here.by = null; q.by = b; b.stop = q; b.fill = Math.floor(this.rand() * 4) / 3; b.load = this.rand() < 0.4 ? 1 : 0;
      } else [b.k, b.s, b.o] = old;
    }

    /** Casts off, if the way out is free: out to `lane` in T seconds while the boat comes round to `dir`. */
    _swing(b, dir, lane, speed, T, to, end) {
      const A = this._axis(b);
      T = Math.max(T, Math.abs(A.value(lane, b.s) - b.o) / 0.7); // no faster sideways than a boat can go
      const s1 = b.s + (dir * speed * T) / 2, o1 = A.value(lane, s1), p = A.at(s1, o1);
      b.tries = (b.tries || 0) + 1;
      if (b.tries < 90 && !this.clear(b, p[0], p[1], T)) return false;
      b.tries = 0;
      const yaw1 = this._along(b, s1, dir);
      let d = wrap(yaw1 - b.yaw);
      if (Math.abs(d) > 2) { // the bow goes round through midstream, never through the bank
        const m = b.yaw + d / 2, out = Math.sign(o1 - b.o), c = A.at(b.s, 0), ox = c[3] * out, oz = -c[2] * out;
        if (Math.sin(m) * ox + Math.cos(m) * oz < 0) d -= Math.sign(d) * 2 * Math.PI;
      }
      b.state = 'turn'; b.leaving = true; b.lim = undefined;
      b.turn = { u: 0, T, dir, lane, speed, s0: b.s, o0: b.o, o1, yaw0: b.yaw, d, to, end };
      this._lift(b);
      return true;
    }

    _turn(b, dt) {
      const t = b.turn;
      t.u = Math.min(1, t.u + dt / t.T);
      const u = t.u;
      b.s = t.s0 + (t.dir * t.speed * t.T * u * u) / 2;
      b.o = mix(t.o0, t.o1, smooth(u * 1.05));
      b.yaw = t.yaw0 + t.d * smooth((u - 0.22) / 0.72);
      b.v = t.speed * u;
      b.work += (1 - b.work) * Math.min(1, dt);
      this._put(b, dt);
      if (u >= 1) { b.turn = null; this._sail(b, t.dir, t.lane, t.speed, t.to, t.end); }
    }

    /** Back and forth between two landings, the bow held up into the stream. */
    _ferry(b, dt) {
      const f = this.ferries[b.seat], S = settings;
      if (b.state !== 'cross') {
        b.t -= dt;
        b.work = Math.max(0, b.work - dt);
        if (b.t > 0 || !this.late || ((b.id + this._look) % 12) !== 0) return;
        const to = b.side > 0 ? f.right : f.left, p = this._axis(b).at(to.s, to.o), T = Math.hypot(p[0] - b.x, p[1] - b.z) / S.speed.ferry + 14;
        b.tries = (b.tries || 0) + 1;
        if (b.tries < 120 && !this.clear(b, p[0], p[1], T)) return;
        b.tries = 0; b.state = 'cross'; b.u = 0; b.T = T; b.fill = Math.ceil(this.rand() * 5) / 5;
      }
      b.u = Math.min(1, b.u + dt / b.T);
      const a = b.side > 0 ? f.left : f.right, c = b.side > 0 ? f.right : f.left, u = b.u;
      b.o = mix(a.o, c.o, 0.5 * smooth(u) + 0.5 * u);
      b.s = f.s - 6 * Math.sin(Math.PI * u);
      const h = this._along(b, b.s, -1), p = this._axis(b).at(b.s, 0), sgn = Math.sign(c.o - a.o);
      const cross = Math.atan2(p[3] * sgn, -p[2] * sgn);
      b.yaw = h + wrap(cross - h) * 0.62 * smooth(u / 0.16) * smooth((1 - u) / 0.16);
      b.work += (1 - b.work) * Math.min(1, dt);
      this._put(b, dt);
      if (u >= 1) { b.state = 'moor'; b.side = -b.side; b.vx = b.vz = 0; b.t = this.between(S.stay.ferry) * 60; }
    }

    /** Drifts down its own reach with the net out, and is rowed back up. */
    _fisher(b, dt) {
      const h = b.home;
      if (!h) return;
      b.on = this.day ? true : b.night < 0.4;
      const up = b.state === 'row';
      b.t += dt * (up ? 0.45 : -0.12);
      if (b.t <= -h.len) b.state = 'row';
      else if (b.t >= 0) { b.t = 0; b.state = 'net'; }
      b.s = h.s - b.t;
      b.o = h.o + Math.sin(b.t / 9 + b.phase) * 0.8;
      b.work += ((up ? 1 : 0) - b.work) * Math.min(1, dt);
      this._put(b, dt);
      const yaw = this._along(b, b.s, -1) + (up ? 0 : 0.35 * Math.sin(b.t / 5 + b.phase));
      b.yaw += clamp(wrap(yaw - b.yaw), -0.2 * dt, 0.2 * dt);
    }

    // ---- dealing the boats out ------------------------------------------------------------------------------------------

    /** Puts every boat somewhere sensible for `hour`: on its way, at a berth or away, clear of the others. */
    deal(hour) {
      this.hour = this._last = hour;
      this.dealt = (this.dealt || 0) + 1;
      this.gangs.length = 0;
      for (const q of this.allBerths) q.by = null;
      for (const q of this.stops) q.by = null;
      for (const b of this.boats) Object.assign(b, { on: false, run: null, turn: null, gang: null, berth: null, group: null, leaving: false, v: 0, vx: 0, vz: 0, state: 'away', t: 0, work: 0, idle: 0, blind: 0, lim: undefined, tries: 0, towed: false });
      const S = settings, apart = (b) => this.boats.every((j) => j === b || !j.on || Math.hypot(j.x - b.x, j.z - b.z) > (j.L + b.L) / 2 + (b.towed && j.towed ? S.team.space + 4 : 5));
      const tries = (b, fn) => { for (let i = 0; i < 25; i++) if (fn() !== false && apart(b)) { b.on = true; return true; } b.on = false; return false; };
      for (const b of this.boats) b.home = null;
      for (const b of this.boats) this['_deal_' + (settings.deal[b.name] ? 'cargo' : b.name)](b, tries);
    }

    _deal_cargo(b, tries) {
      const S = settings, sea = b.name === 'codicaria', N = this.net, A = N.axes[0];
      let [way, berth] = S.deal[b.name];
      if (!this.day) { berth = 0.75; way = 0; }
      const x = this.rand();
      b.k = 0; b.mast = 0;
      if (x < berth) {
        const list = (sea ? this.berths.left.concat(this.berths.right) : this.berths.upper).filter((q) => !q.by);
        if (list.length) {
          const q = this.pick(list.map((a) => [a, a.quay ? S.quayFirst : 1]));
          b.s = q.s; b.o = q.o; b.group = sea ? 'left' : 'upper';
          this._put(b, 0);
          b.yaw = this._along(b, b.s, sea ? -1 : 1) + q.skew;
          b.on = true; q.by = b; b.berth = q; b.fill = 1; b.load = b.name === 'raft' ? 3 : this.pick(sea ? LOADS.up : LOADS.upper);
          this._suit(b);
          this._arrive(b);
          b.t = b.stay * this.rand(); b.mast = sea ? 1 : 0;
          if (1 - b.t / b.stay > 0.6 && !b.craned) b.fill = 0;
          return;
        }
      } else if (x < berth + way) {
        const down = sea ? this.rand() < 0.4 : b.name === 'raft' || this.rand() < 0.4;
        const top = Math.max(...this.berths.upper.map((q) => q.s), 0), dir = down ? 1 : -1;
        const group = sea ? (this.rand() < S.emporium && this.berths.left.length ? 'left' : 'right') : 'upper';
        if (this.berths[group].length) {
          const lane = this._lane(b, down ? 'down' : sea ? group : 'left'), least = Math.min(...this.berths[group].map((q) => q.s));
          const from = sea ? (down ? this.low + 200 : Math.min(least + 150, A.L - 150)) : 60, to = sea ? A.L - 20 : top - 160;
          b.towed = sea && !down;
          const ok = tries(b, () => { b.s = mix(from, to, this.rand()); b.o = A.value(lane, b.s); this._put(b, 0); });
          if (ok) {
            b.yaw = this._along(b, b.s, dir);
            const loaded = sea ? !down : down;
            b.leaving = !loaded; b.group = group;
            b.fill = loaded ? 1 : this.rand() < 0.4 ? 0.6 : 0;
            b.load = b.name === 'raft' ? 3 : this.pick(sea ? (down ? LOADS.down : LOADS.up) : LOADS.upper);
            b.mast = sea && down ? 1 : 0;
            this._sail(b, dir, lane, sea ? (down ? S.speed.drift : S.speed.hauled) : down ? (b.name === 'raft' ? S.speed.raft : S.speed.drift * 0.95) : S.speed.freightUp, null, loaded ? undefined : sea ? A.L + b.L * 0.6 : -b.L * 0.6);
            b.v = b.run.speed; b.work = !sea && !down ? 1 : 0;
            if (sea && !down) b.gang = { side: group === 'left' ? 1 : -1, s: b.s - b.L / 2 - S.team.ahead, oxen: b.oxen, walked: this.rand() * 9, moving: true, rest: 0, seed: b.id };
            return;
          }
        }
      }
      b.t = this.between(S.away[b.name]) * 60 * this.rand();
    }

    _deal_skiff(b, tries) {
      const free = this.stops.filter((q) => !q.by);
      if (!free.length) return;
      tries(b, () => {
        const q = free[Math.floor(this.rand() * free.length)];
        if (q.by && q.by !== b) return false;
        const k = q.at.findIndex((a) => a), a = q.at[k];
        if (b.stop && b.stop.by === b) b.stop.by = null;
        b.stop = q; q.by = b; b.k = k; b.s = a.s; b.o = a.o;
        this._put(b, 0);
        b.yaw = this._along(b, b.s, -1) + a.skew;
        return true;
      });
      b.state = 'moor'; b.stay = b.t = this.between(settings.stay.skiff) * 60 * this.rand();
      b.fill = 0; b.load = 0;
    }

    _deal_ferry(b) {
      const f = this.ferries[b.seat], side = this.rand() < 0.5 ? 1 : -1, a = side > 0 ? f.left : f.right;
      Object.assign(b, { k: 0, side, s: a.s, o: a.o, on: true, state: 'moor', t: this.rand() * 40, fill: 0 });
      this._put(b, 0);
      b.yaw = this._along(b, b.s, -1);
    }

    /** Fishers keep to the arms of the island and just above it, out of the way of the barges. */
    _deal_fisher(b, tries) {
      const N = this.net, k = b.seat % N.axes.length, A = N.axes[k], isle = N.merge[k] > N.split[k];
      const from = isle ? N.split[k] - 260 : 200, to = isle ? N.merge[k] + 30 : A.L - 200;
      const ok = tries(b, () => {
        const s = mix(from, to, this.rand()), side = this.rand() < 0.5 ? 1 : -1, len = 25 + this.rand() * 30;
        if (N.bridges[k].some((q) => q.s > s - 14 && q.s < s + len + 14)) return false;
        for (let i = 0; i <= 3; i++) if (this._port(k, s + (len * i) / 3, side)) return false;
        if ((this.weirs || []).some((q) => q.k === k && q.side === side && q.s1 > s - 3 && q.s0 < s + len + 3)) return false; // a fence of nets (world/fishing.js)
        const w = Math.min(A.free(s, side), A.free(s + len, side), A.free(s + len / 2, side));
        b.home = { s, o: side * Math.max(w * 0.5, w - 5), len };
        const p = A.at(s + len / 2, b.home.o);
        if (this.boats.some((j) => j !== b && j.home && Math.hypot(j.home.x - p[0], j.home.z - p[1]) < (j.home.len + len) / 2 + 8)) return false; // each has its own reach
        b.home.x = p[0]; b.home.z = p[1];
        b.k = k; b.t = -this.rand() * len; b.s = s - b.t; b.o = b.home.o;
        this._put(b, 0);
        return true;
      });
      if (!ok) b.home = null;
      b.state = this.rand() < 0.7 ? 'net' : 'row';
      b.yaw = this._along(b, b.s, -1);
      b.fill = 1; b.load = 0;
    }
  }

  Rome.boats = { River, KIND, NAMES, settings };
})(window.Rome);
