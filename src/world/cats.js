/**
 * Street cats; render/animals.js draws them. A few in the built-up city, grade D, nothing
 * stored. A cat has a stretch of one side of one street. It sits at the foot of the wall or up on whatever is there to sit
 * on (a bench, a block, a step: any level top up to `ledge` over the paving), washes, moves on along the wall, and runs
 * from somebody who comes close, unless it is a bold one or they creep up on it; who gets to one can pet it (ecs/systems/cats.js).
 * In the rain there are none.
 *
 * The solids that say what can be sat on are loaded near the camera only (the crowd's `footing`, world/footing.js). Further off a
 * cat keeps to the paving. As with the other animals, `next(t)` -> { seg, at, pose }; pose[3] is -1 for one that sits.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Cats per 100 m of street in the built-up city; metres from the camera to which there are any. */
    cats: 0.7, radius: 130, keep: 60,
    /** How near one may come (m) by how one comes along: [a shy one, a bold one]; and the share that is bold. */
    shy: { creep: [0, 0], walk: [2.8, 0], run: [4.5, 2.8] }, bold: 0.35,
    /** Seconds for which one that was petted does not mind who stands there. */
    trust: 25,
    /** Seconds it sits; chance that it then goes on; chance that it looks for something to sit on. */
    sits: [15, 70], roam: 0.6, climbs: 0.75,
    /** Samples of the street either side of its home that are its own. */
    range: 10,
    /** Height of a ledge over the paving, m. */
    ledge: [0.18, 1.2],
  };
  const WALK = 0.8, RUN = 4.5; // m/s
  const EDGE = 0.38;           // m from the side of the street to where they walk
  const BODY = 0.17;           // m of room round a cat

  const { rng, hash } = Rome.crowdgen;
  const C = Rome.animalCoats;
  const COATS = [[C.brown, C.dark], [C.tan, C.brown], [C.grey, C.dark], [C.dark, C.dark], [C.cream, C.tan], [C.white, C.grey], [C.grey, C.white]];

  let footing = null;
  const eye = { x: 0, z: 0 };
  const at = { x: 0, z: 0 };

  /** True if nothing solid is within a cat's room of (x, z) over the floor at `y`. */
  function room(x, z, y) {
    at.x = x; at.z = z;
    return !footing.collision.pushOut(at, BODY, y + 0.06, y + 0.45);
  }

  class Cat {
    constructor(plan, terrain, seed, edge, idx, side) {
      const r = this.r = rng(seed), coat = COATS[Math.floor(r() * COATS.length)];
      this.kind = 'cat';
      this.look = [coat[0], coat[1], 0.92 + r() * 0.2, r() * 6.28];
      this.plan = plan; this.terrain = terrain;
      this.edge = edge; this.home = this.idx = idx; this.side = side;
      this.bold = r() < settings.bold;
      this.pos = this.foot(idx) || this.paving(idx);
      this.queue = []; // [x, y, z] still to go to; a fourth entry marks a jump
      this.below = null; // where it jumps down to from its ledge
      this.pace = WALK;
      this.sat = false;
      this.scared = false;
      this.petted = null; // while it is petted: { x, z: who does it, till: when it has had enough, half: until when it stands, then 0 }
      this.trusts = -1; // until when it does not mind the player
      this.due = 0;
      this.last = null;
    }

    /** The paving at the side of the street at sample `i`. */
    paving(i) {
      const s = this.edge.samples[i], lane = Math.max(0.3, s.half - EDGE) * this.side, x = s.x + s.nx * lane, z = s.z + s.nz * lane;
      const y = Rome.roads.heights(this.edge, this.terrain)[i] + (s.foot > 0 ? 0.2 : 0);
      return [x, footing && footing.known(x, z) ? footing.floor(x, z, y) + 0.01 : y, z];
    }

    /** The same, or null if something stands there. */
    foot(i) {
      const p = this.paving(i);
      if (footing && footing.known(p[0], p[2])) return room(p[0], p[2], p[1]) ? p : null;
      return Rome.crowdgen.prepare(this.plan, this.terrain).blocked(p[0], p[2]) ? null : p;
    }

    /** To the nearest free paving of its side, if something was built or loaded over where it sits. */
    settle() {
      if (this.below || !footing || !footing.known(this.pos[0], this.pos[2])) return;
      for (let k = 0; k < 24; k++) {
        const i = this.idx + (k % 2 ? 1 : -1) * ((k + 1) >> 1), p = i > 0 && i < this.edge.samples.length - 1 && this.foot(i);
        if (p) { this.idx = i; this.pos = p; return; }
      }
    }

    /** True if it can go straight from a to b along the ground. */
    way(a, b) {
      if (!footing) return true;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.3);
      for (let k = 1; k < n; k++) {
        const u = k / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u;
        if (footing.known(x, z) && (Math.abs(footing.floor(x, z, y) - y) > 0.12 || !room(x, z, y))) return false;
      }
      return true;
    }

    /** Goes along the street towards sample `to` as far as the way is free, at `pace`. */
    go(to, pace) {
      const last = this.edge.samples.length - 2, step = to > this.idx ? 1 : -1;
      let a = this.pos;
      if (this.below) { a = this.below; this.queue.push(a.concat(1)); this.below = null; }
      this.pace = pace;
      while (this.idx !== to && this.idx + step >= 1 && this.idx + step <= last) {
        const b = this.foot(this.idx + step);
        if (!b || !this.way(a, b)) break;
        this.queue.push(b);
        this.idx += step;
        a = b;
      }
      return a;
    }

    /** The things to sit on along its stretch, looked for once when they are there: [sample to jump from, x, y, z]. */
    ledges() {
      const w = footing && footing.collision, r = this.r, S = this.edge.samples;
      if (this.tops || !w || !footing.known(this.pos[0], this.pos[2])) return this.tops || [];
      this.tops = [];
      for (let i = Math.max(1, this.home - settings.range); i <= Math.min(S.length - 2, this.home + settings.range) && this.tops.length < 4; i++) {
        const a = this.foot(i);
        for (let k = 0; a && k < 12; k++) {
          const s = S[i], out = (r() * 1.3 - 0.3) * this.side, along = (r() - 0.5) * 2;
          const x = a[0] + s.nx * out - s.nz * along, z = a[2] + s.nz * out + s.nx * along, y = w.groundAt(x, z, a[1] + settings.ledge[1]);
          if (!(y >= a[1] + settings.ledge[0]) || w.insideAt(x, z, y + 0.05) > y || w.ceilingAt(x, z, y + 0.05) < y + 0.6) continue;
          if ([[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].some((q) => Math.abs(w.groundAt(x + q[0], z + q[1], y + 0.1) - y) > 0.03)) continue;
          if (room(x, z, y)) { this.tops.push([i, x, y + 0.005, z]); break; }
        }
      }
      return this.tops;
    }

    /** Leaves off what it was doing, there where it is. */
    stop(t) {
      const l = this.last && this.last.seg, S = this.edge.samples, near = (i) => Math.hypot(S[i].x - this.pos[0], S[i].z - this.pos[2]);
      if (this.queue.length) this.below = null; // it was not up yet
      this.queue.length = 0;
      if (!l || !(l[7] > 0) || t >= l[3] + l[7]) return;
      const u = Math.max(0, (t - l[3]) / l[7]);
      this.pos = [0, 1, 2].map((k) => l[k] + (l[4 + k] - l[k]) * u);
      let best = this.idx;
      for (let i = Math.max(1, this.idx - 14); i <= Math.min(S.length - 2, this.idx + 14); i++) if (near(i) < near(best)) best = i;
      this.idx = best;
    }

    /** It sits there, for anybody to come up to. */
    get still() { return !!this.last && this.last.pose[3] < 0 && !this.scared && !this.petted; }

    /** Petted for `time` s by somebody at (x, z): it gets up and puts its head to the hand, then sits and holds still for it. */
    pet(t, time, x, z) {
      this.petted = { x, z, till: t + time, half: t + time * 0.45 };
      this.trusts = t + time + settings.trust;
      this.due = t;
    }

    next(t) {
      if (this.last && t < this.due - 0.05 && !this.scared) return this.last; // another cat of its street was disturbed
      if (this.scared) this.petted = null;
      if (this.scared) this.stop(t);
      const r = this.r, was = this.pos, sky = Rome.sky;
      const give = (seg, till, pose) => { this.due = till; this.last = { seg, at: till, pose }; return this.last; };
      if (sky && sky.raining && Math.hypot(was[0] - eye.x, was[2] - eye.z) > 25) return give([was[0], was[1], was[2], t, was[0], was[1], was[2] + 1, 0], t + 15, [0, 0, 0, 1]);
      if (this.petted) {
        const { x, z, till, half } = this.petted;
        this.petted.half = 0;
        if (t < till - 0.05) return give([was[0], was[1], was[2], t, x, was[1], z, 0], half || till, [half ? -0.3 : -0.25, 0, 0, half ? 0 : -1]);
        this.petted = null;
      }
      if (this.scared) {
        this.scared = false;
        const S = this.edge.samples, i = this.idx, d = (S[i + 1].x - S[i].x) * (was[0] - eye.x) + (S[i + 1].z - S[i].z) * (was[2] - eye.z) > 0 ? 1 : -1;
        this.go(i + d * (4 + Math.floor(r() * 4)), RUN);
        this.sat = false;
      } else if (!this.queue.length && this.sat && r() < settings.roam) {
        const tops = this.ledges(), up = r() < settings.climbs && tops.length ? tops[Math.floor(r() * tops.length)] : null;
        const b = this.go(up ? up[0] : this.home + Math.round((r() - 0.5) * 2 * settings.range), WALK);
        if (up && this.idx === up[0]) { this.queue.push([up[1], up[2], up[3], 1]); this.below = b; }
        this.sat = false;
      }
      const q = this.queue.shift();
      if (!q) this.settle();
      if (q) {
        const d = Math.hypot(q[0] - was[0], q[2] - was[2]);
        this.pos = [q[0], q[1], q[2]];
        const dur = q[3] ? 0.4 + d * 0.15 : Math.max(0.15, d / this.pace);
        return give([was[0], was[1], was[2], t, q[0], q[1], q[2], dur], t + dur, [0, this.pace > 2 ? 24 : 11, q[3] ? 0.12 + Math.abs(q[1] - was[1]) * 0.35 : 0, 0]);
      }
      const a = this.pos;
      // sits, looking out over the street, and washes now and then
      const s = this.edge.samples[this.idx], h = Math.atan2(-s.nx * this.side, -s.nz * this.side) + (r() - 0.5) * 2;
      const wash = r() < 0.3;
      this.sat = true;
      return give([a[0], a[1], a[2], t, a[0] + Math.sin(h), a[1], a[2] + Math.cos(h), 0],
        t + (wash ? 5 + r() * 6 : settings.sits[0] + r() * (settings.sits[1] - settings.sits[0])), [wash ? 0.75 : 0, 0, 0, -1]);
    }
  }

  /** The cats of a chunk's streets. */
  function of(plan, terrain, chunk) {
    const out = [], seed = hash('cats' + chunk.key), r = rng(seed);
    const bu = Rome.carts && Rome.carts.builtUp ? Rome.carts.builtUp(plan) : null;
    for (const part of chunk.streetParts) {
      const e = part.edge, S = e.samples, kind = Rome.roadkinds.of(e.kind);
      if (!S || S.length < 6 || kind.rural || kind.draw.stairs) continue;
      const m = S[(part.i0 + part.i1) >> 1];
      if (bu && bu.dist(m.x, m.z) > 0) continue;
      const n = Math.floor((settings.cats * (part.i1 - part.i0) * Rome.roadnet.STEP) / 100 + r());
      for (let k = 0; k < n; k++) {
        const i = Math.max(1, Math.min(S.length - 2, part.i0 + Math.floor(r() * (part.i1 - part.i0))));
        const cat = new Cat(plan, terrain, seed + out.length * 613 + 7, e, i, r() < 0.5 ? 1 : -1);
        if (cat.foot(i)) out.push(cat);
      }
    }
    return out;
  }

  const near = new Map(); // key -> the cats that are out

  /** m within which a cat runs from somebody who comes along as `Rome.cats.manner` says. */
  const wary = (cat) => (Rome.cats.manner !== 'run' && Rome.clock.t < cat.trusts ? 0 : settings.shy[Rome.cats.manner][cat.bold ? 1 : 0]);

  /** Twice a second, from world/animalgen.js: who is near, and who takes fright. */
  function scan(plan, terrain, animals, ground, cam, now, reach) {
    footing = ground || null;
    const h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z)), D = settings.radius * (reach || 1);
    eye.x = cam.x; eye.z = cam.z;
    for (const chunk of plan.chunks.values()) {
      if (!chunk.streetParts.length) continue;
      const c = plan.chunkCentre(chunk.col, chunk.row), d = Math.hypot(c[0] - cam.x, c[1] - cam.z, h), key = 'cats@' + chunk.key;
      if (!animals.has(key)) {
        if (d < D) { const list = of(plan, terrain, chunk); near.set(key, list); animals.add(key, list, now); }
      } else if (d > D + settings.keep) { animals.drop(key); near.delete(key); }
    }
    if (h > 4) return;
    for (const [key, list] of near) {
      let fright = false;
      for (const cat of list) {
        if (cat.pace > WALK && cat.queue.length || Math.hypot(cat.pos[0] - cam.x, cat.pos[2] - cam.z) >= wary(cat)) continue;
        cat.scared = fright = true;
      }
      if (fright) animals.rouse(key, now);
    }
  }

  /** `manner`: how the player comes along, a key of `shy`, kept by ecs/systems/cats.js. */
  Rome.cats = { scan, settings, near, wary, manner: 'walk' };
})(window.Rome);
