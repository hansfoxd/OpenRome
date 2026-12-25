/**
 * Fishing round the island: the reach "between the two bridges" whose bass the Roman writers praise, worked by the guild of the
 * fishermen and divers of the Tiber (corpus piscatorum et urinatorum, CIL VI 1872).
 *
 *   weirs     fences of nets on stakes, slanting out from the bank with the stream, an eel basket at the end; a man wades along each.
 *   baskets   a man on the bank hauls one up on its line, looks into it and throws it out again.
 *   anglers   sit at the water's edge with a rod, and have something on the hook now and then.
 *   divers    jump in, swim out, go down for a while and come back to the bank.
 *
 * Where they are is read from the course of the river (world/river.js), its edge (world/shore.js) and the lanes of the boats, so
 * nothing has a place of its own. By day only; the nets and baskets stay out. render/boats.js draws them. Who stood where is estimated, grade D.
 */
(function (Rome) {
  'use strict';

  const settings = {
    radius: 340,              // m from the island at which anything happens
    below: 60,                // m past the end of the island, to the mouths of the sewers
    every: 7,                 // m of bank to one place
    weirs: 6, baskets: 5, divers: 5, anglers: 20,
    apart: { weir: 34, basket: 12, diver: 16, angler: 7 },
    weir: { panel: 3, most: 4, least: 2, slant: 0.62, clear: 1.8 }, // its panels, how far it slants downstream (radians off the bank's normal), m kept from a boat
    basket: { wait: [18, 55], pull: 7, look: 5, cast: 1.6, out: 3.4, deep: 0.95 },
    angler: { wait: [12, 45], lift: 2.6, luck: 0.3 },
    diver: { rest: [10, 35], leap: 0.8, swim: 0.9, out: 7, down: [8, 16], climb: 2.2 },
    splash: 70,               // m from the eye within which water is thrown up
  };

  const lerp = (a, b, u) => a + (b - a) * u;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  class Fishery {
    /** `at(x, z)`: how far (x, z) is out from the edge of the open water, m, below 0 on land. */
    constructor(plan, terrain, river, at, ripples) {
      this.terrain = terrain; this.river = river; this.net = river.net; this.at = at; this.ripples = ripples;
      this.y = river.net.surface;
      this.weirs = []; this.baskets = []; this.anglers = []; this.divers = [];
      this.near = false; this.eye = null;
      this._seed = 1;
      const k = this.net.axes.findIndex((_, i) => this.net.merge[i] > this.net.split[i]);
      if (k < 0) return; // no island, no reach between two bridges
      const mid = this.net.axes[k].at((this.net.merge[k] + this.net.split[k]) / 2, 0);
      this.x = mid[0]; this.z = mid[1];
      this.places = this._places();
    }

    /**
     * Takes up the places, once the solids of the city round the island are there to say which of them are free. `footing` is
     * world/footing.js, or null where nobody keeps one.
     */
    settle(footing) {
      if (!this.places) return;
      const F = footing, free = (p) => {
        const out = [p.x + p.nx * 0.9, p.z + p.nz * 0.9], back = [p.x - p.nx * 0.4, p.z - p.nz * 0.4], y = p.y + 0.05;
        return !F.blocked(p.x, p.z, y) && !F.blocked(out[0], out[1], y) && !F.blocked(back[0], back[1], y) && Math.abs(F.floor(p.x, p.z, y) - p.y) < 0.5;
      };
      const isle = this.places.filter((p) => p.isle);
      if (F && isle.filter((p) => F.known(p.x, p.z)).length < isle.length * 0.75) return; // the island is not there yet; a part without any solids never is known
      this._lay(F ? this.places.filter((p) => F.known(p.x, p.z) && free(p)) : this.places);
      this.places = null;
      this.river.weirs = this.weirs; // the fishing boats keep off them
      for (const b of this.river.boats) if (b.home && this.weirs.some((w) => Math.hypot(b.home.x - w.x, b.home.z - w.z) < b.home.len / 2 + w.len + 3)) { b.home = null; b.on = false; }
    }

    rand() { this._seed += 1; return hash(this._seed); }
    between([a, b]) { return lerp(a, b, this.rand()); }

    /** The edge of the water on the bank `side` of axis `k` at `s`: { x, z, y, nx, nz, o } with n out over the water, or null where nobody can stand. */
    _edge(k, s, side) {
      const A = this.net.axes[k], end = A.bank(s, side) + 3;
      let o = 0;
      while (o < end && this.at(...A.at(s, side * o)) > 0.05) o += 0.4;
      if (o < 6 || o >= end) return null;
      const p = A.at(s, side * o), q = A.at(s, side * (o + 0.7)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, y = this.terrain.meshHeightAt(q[0], q[1]);
      if (y > this.y + 2.2) return null; // the bank is too high
      return { k, s, side, o, x: q[0], z: q[1], y: Math.max(y, this.y + 0.08), nx: (p[0] - q[0]) / l, nz: (p[1] - q[1]) / l, yaw: Math.atan2(p[0] - q[0], p[1] - q[1]) };
    }

    /** Room between the edge at `o` and the nearest lane of the boats, m. */
    _room(k, s, side, o) {
      const A = this.net.axes[k], lanes = this.river.lanes[k];
      let most = 0;
      for (const name in lanes) most = Math.max(most, side * A.value(lanes[name], s) + (/skiff/.test(name) ? 1 : 2.6));
      return o - most - settings.weir.clear;
    }

    /** Every place on the banks where somebody could fish, in the order in which they are taken. */
    _places() {
      const N = this.net, S = settings, places = [];
      N.axes.forEach((A, k) => {
        const to = k ? N.merge[k] - 12 : N.merge[k] + S.below;
        for (const side of [1, -1]) for (let s = N.split[k] + 45; s < to; s += S.every) {
          if (N.bridges[k].some((q) => Math.abs(q.s - s) < q.width / 2 + 5)) continue;
          if (this.river.stops.some((q) => q.at[k] && q.at[k].side === side && Math.abs(q.at[k].s - s) < q.half + 3)) continue;
          if (this.river.allBerths.some((q) => q.k === k && q.side === side && Math.abs(q.s - s) < q.half + 3)) continue;
          if (this.river.ferries.some((f) => [f.left, f.right].some((q) => q.k === k && q.side === side && Math.abs(q.s - s) < q.half + 3))) continue;
          const e = this._edge(k, s, side);
          if (e) places.push(Object.assign(e, { rank: hash(s * 0.37 + side * 3.1 + k * 17), isle: s < N.merge[k] && (k === 0) === (side > 0) }));
        }
      });
      return places.sort((a, b) => a.rank - b.rank);
    }

    _lay(places) {
      const S = settings, used = [];
      const take = (list, most, apart, make, first) => {
        for (const p of first ? places.filter((q) => q.isle).concat(places.filter((q) => !q.isle)) : places) {
          if (list.length >= most) return;
          if (used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < Math.max(6, u.r)) || list.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < apart)) continue;
          const one = make(p);
          if (one) { list.push(one); used.push({ x: p.x, z: p.z, r: one.r || 6 }); }
        }
      };
      take(this.weirs, S.weirs, S.apart.weir, (p) => this._weir(p), true);
      take(this.divers, S.divers, S.apart.diver, (p) => (this.at(p.x + p.nx * (S.diver.out + 1), p.z + p.nz * (S.diver.out + 1)) > 3 ? Object.assign({ r: 9, state: 'rest', t: this.rand() * 20, px: p.x, pz: p.z, py: p.y, lean: 0, walked: 0, moving: 0 }, p) : null), true);
      take(this.baskets, S.baskets, S.apart.basket, (p) => Object.assign({ state: 'wait', t: this.rand() * 40, u: 0, full: 0 }, p), true);
      take(this.anglers, S.anglers, S.apart.angler, (p) => Object.assign({ state: 'wait', t: this.rand() * 40, lift: 0, full: 0, turn: (this.rand() - 0.5) * 0.7 }, p));
    }

    /** A fence of nets from the place `p` out into the stream, or null where there is no room for one. */
    _weir(p) {
      const W = settings.weir, A = this.net.axes[p.k], t = A.at(p.s, 0), c = Math.cos(W.slant), q = Math.sin(W.slant);
      const dx = p.nx * c + t[2] * q, dz = p.nz * c + t[3] * q, l = Math.hypot(dx, dz), panels = [];
      for (let i = 0; i < W.most; i++) {
        const far = (i + 1) * W.panel, x = p.x + (dx / l) * (far + 0.2), z = p.z + (dz / l) * (far + 0.2), at = A.locate(x, z);
        if (at.o * p.side < 0 || this._room(p.k, at.s, p.side, Math.abs(at.o)) < 0 || this.net.bridges[p.k].some((b) => Math.abs(b.s - at.s) < b.width / 2 + 3)) break;
        panels.push([p.x + (dx / l) * (far - W.panel + 0.2), p.z + (dz / l) * (far - W.panel + 0.2)]);
      }
      if (panels.length < W.least) return null;
      const n = panels.length * W.panel;
      return Object.assign({}, p, { r: n + 3, dx: dx / l, dz: dz / l, len: n, yaw: Math.atan2(dx, dz), panels, end: [p.x + (dx / l) * (n + 0.9), p.z + (dz / l) * (n + 0.9)], go: 1, on: this.rand() * n, wait: 0, walked: 0, moving: 0, s0: p.s - 4, s1: p.s + n + 4 });
    }

    // ---------------------------------------------------------------- one step
    step(dt, eye, footing) {
      this.eye = eye;
      this.near = this.x !== undefined && Math.hypot(eye.x - this.x, eye.z - this.z) < settings.radius + 260;
      if (this.near && this.places) this.settle(footing);
      if (!this.near || !(dt > 0) || !this.river.day) return;
      for (const w of this.weirs) this._tend(w, dt);
      for (const b of this.baskets) this._haul(b, dt);
      for (const a of this.anglers) this._angle(a, dt);
      for (const d of this.divers) this._dive(d, dt);
    }

    _splash(x, z, strong) {
      if (!this.ripples || Math.hypot(x - this.eye.x, z - this.eye.z) > settings.splash) return;
      const y = this.y + 0.02;
      this.ripples.ring(x, y, z, 0.2, 1.2 + strong, 1.8, 0.4 + 0.4 * strong, null);
      if (strong > 0.3) this.ripples.spray(x, y, z, Math.round(6 + 16 * strong), 1 + 2 * strong, 0.5 + strong * 0.6, 0.045, [0, 0]);
    }

    /** The man at a fence wades up and down along it, on its lower side. */
    _tend(w, dt) {
      w.wait -= dt;
      w.moving = w.wait > 0 ? 0 : 1;
      if (!w.moving) return;
      const most = Math.min(w.len - 0.5, 4.5); // no farther than he can stand
      w.on += w.go * dt * 0.35; w.walked += dt * 0.35;
      if (w.on > most || w.on < 1) { w.on = Math.max(1, Math.min(most, w.on)); w.go = -w.go; w.wait = 4 + this.rand() * 14; }
      else if (this.rand() < dt * 0.12) w.wait = 3 + this.rand() * 9;
      if (this.rand() < dt * 0.9) this._splash(...this.tender(w), 0.1);
    }

    /** Where the man of fence `w` is, [x, z]. */
    tender(w) { return [w.x + w.dx * w.on + w.dz * 0.7 * w.side, w.z + w.dz * w.on - w.dx * 0.7 * w.side]; }

    _haul(b, dt) {
      const S = settings.basket;
      b.t -= dt;
      if (b.state === 'wait') { if (b.t <= 0) { b.state = 'pull'; b.t = S.pull; } }
      else if (b.state === 'pull') {
        const was = b.u;
        b.u = Math.min(1, 1 - b.t / S.pull);
        if (was < 0.55 && b.u >= 0.55) { this._splash(...this.basket(b).slice(0, 3).filter((_, i) => i !== 1), 0.35); b.full = this.rand() < 0.45 ? 1 : 0; }
        if (b.t <= 0) { b.u = 1; b.state = 'look'; b.t = S.look; }
      } else if (b.state === 'look') { if (b.t < S.look * 0.3) b.full = 0; if (b.t <= 0) { b.state = 'cast'; b.t = S.cast; } }
      else {
        b.u = Math.max(0, b.t / S.cast);
        if (b.t <= 0) { b.u = 0; b.state = 'wait'; b.t = this.between(S.wait); this._splash(b.x + b.nx * S.out, b.z + b.nz * S.out, 0.6); }
      }
    }

    /** Where the basket of `b` is, [x, y, z]: on the bed, up its line, in his hands, thrown out in a bow. */
    basket(b) {
      const S = settings.basket, u = b.u, cast = b.state === 'cast', out = lerp(S.out, 0.6, cast ? u : Math.min(1, u * 1.25)), low = this.y - S.deep, high = b.y + 0.85;
      const y = cast ? lerp(this.y - 0.1, high, u) + 1.1 * Math.sin(Math.PI * u) : lerp(low, high, Math.pow(u, 1.5));
      return [b.x + b.nx * out, y, b.z + b.nz * out];
    }

    _angle(a, dt) {
      const S = settings.angler;
      a.t -= dt;
      if (a.state === 'wait') { if (a.t <= 0) { a.state = 'lift'; a.t = S.lift; a.full = this.rand() < S.luck ? 1 : 0; this._splash(a.x + a.nx * 3.3, a.z + a.nz * 3.3, a.full ? 0.32 : 0.05); } }
      else if (a.t <= 0) { a.state = 'wait'; a.t = this.between(S.wait); a.lift = 0; a.full = 0; this._splash(a.x + a.nx * 3.3, a.z + a.nz * 3.3, 0); }
      else a.lift = Math.sin(Math.PI * (1 - a.t / S.lift));
    }

    _dive(d, dt) {
      const S = settings.diver, swim = this.y - 1.02, was = d.t;
      d.t -= dt;
      const to = (x, z, v) => { const ax = x - d.px, az = z - d.pz, l = Math.hypot(ax, az), m = Math.min(l, v * dt); if (l > 0.01) { d.px += (ax / l) * m; d.pz += (az / l) * m; d.head = Math.atan2(ax, az); } d.walked += m; return l - m < 0.05; };
      d.moving = 0;
      if (d.state === 'rest') { d.head = d.yaw; if (d.t <= 0) { d.state = 'leap'; d.t = S.leap; d.turn = (this.rand() - 0.5) * 0.9; } }
      else if (d.state === 'leap') {
        const u = Math.min(1, 1 - d.t / S.leap);
        d.px = d.x + d.nx * 2.6 * u; d.pz = d.z + d.nz * 2.6 * u; d.py = lerp(d.y, swim, u * u) + 0.9 * Math.sin(Math.PI * u) * (1 - u * 0.5); d.lean = 1.2 * u;
        if (d.t <= 0) { d.state = 'out'; this._splash(d.px, d.pz, 1); }
      } else if (d.state === 'out' || d.state === 'back') {
        d.py += (swim - d.py) * Math.min(1, dt * 3); d.lean += (1.3 - d.lean) * Math.min(1, dt * 3); d.moving = 1;
        const c = Math.cos(d.turn), q = Math.sin(d.turn), out = d.state === 'out' ? S.out : 1;
        const there = out > 1 ? to(d.x + (d.nx * c - d.nz * q) * out, d.z + (d.nz * c + d.nx * q) * out, S.swim) : to(d.x + d.nx, d.z + d.nz, S.swim);
        if (Math.floor(was * 1.1) !== Math.floor(d.t * 1.1)) this._splash(d.px + Math.sin(d.head) * 0.6, d.pz + Math.cos(d.head) * 0.6, 0.12);
        if (there) { if (out > 1) { d.state = 'down'; d.t = d.long = this.between(S.down); this._splash(d.px, d.pz, 0.5); } else { d.state = 'climb'; d.t = S.climb; } }
      } else if (d.state === 'down') { // out of sight; a ring now and then tells where he is
        const u = 1 - d.t / d.long;
        d.py = swim - 1.6 * Math.min(1, Math.min(u, 1 - u) * d.long);
        d.px += d.nx * dt * 0.12;
        if (this.rand() < dt * 0.5) this._splash(d.px, d.pz, 0);
        if (d.t <= 0) { d.state = 'back'; d.py = swim; this._splash(d.px, d.pz, 0.45); }
      } else { // up the bank
        const u = Math.min(1, 1 - d.t / S.climb);
        d.px = lerp(d.x + d.nx, d.x, u); d.pz = lerp(d.z + d.nz, d.z, u); d.py = lerp(this.y - 0.9, d.y, u); d.lean = 1.3 * (1 - Math.min(1, u * 2)); d.moving = 1; d.walked += dt * 0.6; d.head = d.yaw + Math.PI;
        if (d.t <= 0) { d.state = 'rest'; d.t = this.between(S.rest); d.lean = 0; d.py = d.y; }
      }
    }
  }

  Rome.fishing = { settings, Fishery };
})(window.Rome);
