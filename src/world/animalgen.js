/**
 * Who the animals are and what they do; render/animals.js draws them. Nothing is placed
 * by hand and nothing is stored: all of it is grade D and follows the plan.
 *
 *   dogs      strays on the streets of the built-up city, walking the same rails as people (world/crowdgen.js Walker)
 *   flocks    sheep and goats on the meadows of the farmland (world/farms.js), each flock drifting over its field with a
 *             shepherd, who is one of the crowd
 *   hens      with a cock in the yard of a farm or a villa (world/farms.js), by day
 *   ducks     on the Tiber, close to a bank without a quay (world/river.js); they make way for boats
 *   cats      a few along the walls of the streets, in a file of their own (world/cats.js)
 *   pigeons   on the paved squares: they peck about, move now and then, and take off when someone comes near. They go to
 *             roost at night and in the rain
 *
 * An animal has `kind`, `look` and `next(t)` -> { seg, at, pose }, the rows of render/animals.js. `scan` runs twice a
 * second with the crowd's (ecs/systems/crowd.js) and gives animals to the places near the camera.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Dogs per 100 m of street in the built-up city; metres from the camera to which streets have them. */
    dogs: 0.5, dogRadius: 200,
    /** Share of the meadows with a flock, animals in one, how far they spread (m), share of flocks that are goats, and the radius. */
    grazed: 0.65, flock: [9, 20], spread: 11, goats: 0.35, flockRadius: 680,
    /** Pigeons per 1000 m2 of square, at most in one flock; flocks per square; how near someone may come (m); the radius. */
    pigeons: 1.6, birds: [8, 26], flocks: 2, shy: 7, pigeonRadius: 190,
    /** Hens of a farmyard, ducks of a flight, metres of river bank to one flight, and the radius of each. */
    hens: [5, 9], henRadius: 110, ducks: [3, 7], duckEvery: 230, duckRadius: 150,
    /** Kept this much (m) beyond the radius. */
    keep: 60,
  };

  const { rng, hash } = Rome.crowdgen;
  const C = Rome.animalCoats;
  const range = (r, [a, b]) => a + r() * (b - a);
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  // ------------------------------------------------------------------ dogs
  class Dog {
    constructor(ctx, seed, init) {
      const r = rng(seed), coat = pick(r, [[C.tan, C.dark], [C.brown, C.dark], [C.dark, C.dark], [C.cream, C.brown], [C.grey, C.dark]]);
      this.kind = 'dog';
      this.look = [coat[0], coat[1], 0.8 + r() * 0.4, r() * 6.28];
      this.walk = new Rome.crowdgen.Walker(ctx, seed + 1, { look: [0, -1, 0, 1], misc: [0, 0, 0, 0] }, init);
      this.walk.speed = 1.3 + r() * 1.2;
      this.nose = r;
    }
    next(t) {
      const s = this.walk.next(t);
      return { seg: s.seg, at: s.at, pose: [this.nose() < 0.6 ? 0.9 : 0, 5 + this.walk.speed * 3, 0, 0] }; // nose to the ground at most halts
    }
  }

  function dogsOf(plan, terrain, chunk) {
    const out = [], ctx = Rome.crowdgen.prepare(plan, terrain), seed = hash('dogs' + chunk.key), r = rng(seed);
    const bu = Rome.carts && Rome.carts.builtUp ? Rome.carts.builtUp(plan) : null;
    for (const part of chunk.streetParts) {
      const e = part.edge;
      if (!e.samples || e.samples.length < 4) continue;
      const m = e.samples[(part.i0 + part.i1) >> 1];
      if (bu && bu.dist(m.x, m.z) > 0) continue;
      const n = Math.floor((settings.dogs * (part.i1 - part.i0) * Rome.roadnet.STEP) / 100 + r());
      for (let k = 0; k < n; k++) {
        const idx = Math.max(1, Math.min(e.samples.length - 2, part.i0 + Math.floor(r() * (part.i1 - part.i0))));
        out.push(new Dog(ctx, seed + out.length * 977 + 5, { edge: e, idx, dir: r() < 0.5 ? 1 : -1 }));
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ flocks
  /** One flock on a meadow parcel (world/farms.js): where its middle is now, and free ground round it. */
  class Flock {
    constructor(parcel, n, terrain) {
      this.p = parcel; this.terrain = terrain;
      this.key = 'flock-' + n;
      this.r = rng(hash(this.key));
      this.goat = this.r() < settings.goats;
      this.size = Math.round(range(this.r, settings.flock));
      this.ca = Math.cos(parcel.ang); this.sa = Math.sin(parcel.ang);
      this.x = parcel.cx; this.z = parcel.cz;
      this.at = this.spot(null, 0) || [0, 0];
      this.until = 0;
    }
    /** A point of the field (local [u, v]) within `d` m of `c` (anywhere if null), clear of the farmstead and the edge; or null. */
    spot(c, d) {
      const p = this.p, m = 3, s = p.stead;
      for (let k = 0; k < 8; k++) {
        const a = this.r() * 6.283, q = Math.sqrt(this.r()) * d;
        const u = c ? c[0] + Math.cos(a) * q : p.u0 + m + this.r() * (p.u1 - p.u0 - 2 * m);
        const v = c ? c[1] + Math.sin(a) * q : p.v0 + m + this.r() * (p.v1 - p.v0 - 2 * m);
        if (u < p.u0 + m || u > p.u1 - m || v < p.v0 + m || v > p.v1 - m) continue;
        if (s && u > s.u0 - 2 && u < s.u1 + 2 && v > s.v0 - 2 && v < s.v1 + 2) continue;
        return [u, v];
      }
      return null;
    }
    world(q) {
      const x = this.p.cx + this.ca * q[0] - this.sa * q[1], z = this.p.cz + this.sa * q[0] + this.ca * q[1];
      return [x, this.terrain.meshHeightAt(x, z), z];
    }
    /** The middle at time t: it moves on every minute or two. */
    middle(t) {
      if (t > this.until) { this.at = this.spot(this.at, 26) || this.at; this.until = t + 60 + this.r() * 80; }
      return this.at;
    }
    animals() {
      const out = [];
      for (let i = 0; i < this.size; i++) out.push(new Grazer(this));
      return out;
    }
    shepherd() { return new Shepherd(this); }
  }

  /** Stands at A for `hold` s, or walks from A to B at `v` m/s. */
  function segment(t, a, b, v, hold) {
    if (!v) return { seg: [a[0], a[1], a[2], t, b[0], a[1], b[2], 0], at: t + hold };
    const dur = Math.max(0.3, Math.hypot(b[0] - a[0], b[2] - a[2]) / v);
    return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], dur], at: t + dur };
  }

  class Grazer {
    constructor(flock) {
      const r = flock.r;
      this.flock = flock;
      this.kind = flock.goat ? 'goat' : 'sheep';
      const lamb = r() < 0.15;
      this.look = (flock.goat ? pick(r, [[C.brown, C.dark], [C.dark, C.dark], [C.white, C.grey], [C.grey, C.dark]])
        : pick(r, [[C.white, C.brown], [C.cream, C.brown], [C.cream, C.dark], [C.brown, C.dark]])).concat([(lamb ? 0.6 : 0.92) + r() * 0.16, r() * 6.28]);
      this.pos = flock.world(flock.spot(flock.at, settings.spread) || flock.at);
      this.still = false;
    }
    next(t) {
      const f = this.flock, r = f.r, a = this.pos;
      this.still = !this.still;
      const night = Rome.sky && Rome.sky.daylight < 0.15;
      if (this.still || night) {
        const h = r() * 6.283;
        return Object.assign(segment(t, a, [a[0] + Math.sin(h), 0, a[2] + Math.cos(h)], 0, (night ? 40 : 6) + r() * 22), { pose: [night ? 0.3 : r() < 0.85 ? 1.35 : 0, 0, 0, 0] });
      }
      const q = f.spot(f.middle(t), settings.spread);
      if (!q) return Object.assign(segment(t, a, [a[0] + 1, 0, a[2]], 0, 5), { pose: [1.35, 0, 0, 0] });
      const b = f.world(q), d = Math.hypot(b[0] - a[0], b[2] - a[2]), step = Math.min(1, 7 / d); // a few steps at a time
      const x = a[0] + (b[0] - a[0]) * step, z = a[2] + (b[2] - a[2]) * step;
      this.pos = [x, f.terrain.meshHeightAt(x, z), z];
      return Object.assign(segment(t, a, this.pos, 0.55 + r() * 0.3), { pose: [0, 6, 0, 0] });
    }
  }

  /** One of the crowd (render/crowd.js): stands at the edge of the flock and follows it, with a lantern after dark. */
  class Shepherd {
    constructor(flock) {
      const r = flock.r;
      this.flock = flock;
      this.look = [2, r() < 0.5 ? 2 : 6, r() < 0.6 ? 1 : 2, 0.96 + r() * 0.08];
      this.misc = [r() * 6.28, 0, 0, 0];
      this.dress = Rome.wardrobe.row('tunic and cloak', r() < 0.7 ? 'straw hat' : 'felt cap', 'staff');
      this.lantern = true;
      this.pos = flock.world(flock.spot(flock.at, settings.spread + 3) || flock.at);
    }
    start(t) { return this.next(t); }
    next(t) {
      const f = this.flock, r = f.r, a = this.pos, m = f.middle(t), M = f.world(m);
      if (Math.hypot(M[0] - a[0], M[2] - a[2]) > settings.spread + 5) {
        const q = f.spot(m, settings.spread + 3);
        if (q) { this.pos = f.world(q); return segment(t, a, this.pos, 1); }
      }
      const l = Math.hypot(M[0] - a[0], M[2] - a[2]) || 1;
      return segment(t, a, [a[0] + (M[0] - a[0]) / l, 0, a[2] + (M[2] - a[2]) / l], 0, 8 + r() * 20);
    }
  }

  // ------------------------------------------------------------------ pigeons
  /** A flock on a paved square (a zone of world/crowdgen.js). `at` is the middle of where they feed. */
  class Covey {
    constructor(zone, n, terrain) {
      this.zone = zone; this.terrain = terrain;
      this.key = 'pigeons-' + zone.rec.id + '-' + n;
      this.r = rng(hash(this.key));
      const b = zone.box, area = (b[2] - b[0]) * (b[3] - b[1]);
      this.size = Math.round(Math.min(settings.birds[1], Math.max(settings.birds[0], (area / 1000) * settings.pigeons)));
      this.at = this.place(null);
      this.until = Rome.clock.t + 20 + this.r() * 120; // when they next move of their own accord
      this.busy = 0;
      this.away = false;
    }
    /** Free ground for the flock, at least 18 m from `from`, or null. */
    place(from) {
      const b = this.zone.box, r = this.r;
      for (let k = 0; k < 40; k++) {
        const x = b[0] + r() * (b[2] - b[0]), z = b[1] + r() * (b[3] - b[1]);
        if (from && Math.hypot(x - from[0], z - from[1]) < 18) continue;
        if (this.zone.inside(x, z) && this.zone.free(x, z)) return [x, z];
      }
      return null;
    }
    /** Where one bird comes down: free ground within `d` m of the middle. */
    perch(d) {
      const r = this.r;
      for (let k = 0; k < 6; k++) {
        const a = r() * 6.283, q = Math.sqrt(r()) * d, x = this.at[0] + Math.cos(a) * q, z = this.at[1] + Math.sin(a) * q;
        if (this.zone.inside(x, z) && this.zone.free(x, z)) return [x, this.terrain.heightAt(x, z) + 0.03, z];
      }
      return [this.at[0], this.terrain.heightAt(this.at[0], this.at[1]) + 0.03, this.at[1]];
    }
    birds() { return Array.from({ length: this.size }, () => new Pigeon(this)); }

    /** Twice a second: off to roost, back from it, away from someone at (x, z) on foot, or just moved on. */
    think(animals, now, cam, onFoot) {
      const sky = Rome.sky, roost = !!sky && (sky.daylight < 0.25 || sky.raining);
      if (roost !== this.away) { this.away = roost; this.flying = now; animals.rouse(this.key, now); return; }
      if (roost) return;
      const near = onFoot && Math.hypot(cam.x - this.at[0], cam.z - this.at[1]) < settings.shy;
      if ((near && now > this.busy) || now > this.until) {
        const to = this.place([cam.x, cam.z]);
        this.until = now + 60 + this.r() * 120;
        this.busy = now + 4;
        if (!to) return;
        this.at = to;
        this.flying = now;
        animals.rouse(this.key, now);
      }
    }
  }

  class Pigeon {
    constructor(covey) {
      const r = covey.r;
      this.c = covey;
      this.kind = 'pigeon';
      this.look = pick(r, [[C.pigeon, C.pigeonDark], [C.pigeon, C.pigeonDark], [C.pigeonDark, C.pigeonDark], [C.white, C.pigeon]]).concat([1 + r() * 0.15, r() * 6.28]);
      this.pos = covey.perch(4.5);
      this.flown = covey.flying;
      this.gone = false;
    }
    next(t) {
      const c = this.c, r = c.r, a = this.pos;
      if (this.flown !== c.flying) { // the flock is up
        this.flown = c.flying;
        if (c.away) { // over the roofs and out of sight
          const h = r() * 6.283;
          this.gone = true;
          this.pos = [a[0] + Math.sin(h) * 60, a[1] + 26, a[2] + Math.cos(h) * 60];
          return { seg: [a[0], a[1], a[2], t, this.pos[0], this.pos[1], this.pos[2], 7], at: t + 7, pose: [0, 0, 4, 0] };
        }
        this.gone = false;
        this.pos = c.perch(4.5);
        const d = Math.hypot(this.pos[0] - a[0], this.pos[2] - a[2]), dur = 1.2 + d / (8 + r() * 2);
        return { seg: [a[0], a[1], a[2], t, this.pos[0], this.pos[1], this.pos[2], dur], at: t + dur, pose: [0, 0, 2 + Math.min(5, d * 0.12) + r(), 0] };
      }
      if (this.gone) return { seg: [a[0], a[1], a[2], t, a[0], a[1], a[2] + 1, 0], at: t + 60, pose: [0, 0, 0, 1] };
      if (r() < 0.45) { // a few steps
        const b = c.perch(4.5), d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, k = Math.min(1, 1.2 / d);
        const x = a[0] + (b[0] - a[0]) * k, z = a[2] + (b[2] - a[2]) * k;
        this.pos = [x, c.terrain.heightAt(x, z) + 0.03, z];
        return Object.assign(segment(t, a, this.pos, 0.5), { pose: [0, 0, 0, 0] });
      }
      const h = r() * 6.283;
      return Object.assign(segment(t, a, [a[0] + Math.sin(h), 0, a[2] + Math.cos(h)], 0, 1 + r() * 4), { pose: [r() < 0.7 ? 1.3 : 0, 0, 0, 0] });
    }
  }

  // ------------------------------------------------------------------ hens and ducks
  /** The hens of a farmyard: they keep to the free part of it, between the gate, the well and the houses (`farmstead` of world/farms.js). */
  class Hens {
    constructor(parcel, n, terrain) {
      const s = parcel.stead, wide = s.u1 - s.u0;
      this.key = 'hens-' + n;
      this.r = rng(hash(this.key));
      this.kind = 'hen';
      this.size = Math.round(range(this.r, settings.hens));
      this.step = [0.9, 0.7]; // metres at a time, and a second
      this.busy = 0.8;
      const yard = s.villa ? [8.5, 3, wide - 8.5, 19] : [1.5, 1.5, 14, 8], well = s.villa ? [wide / 2 + 6, 13] : [5.5, 6];
      const ca = Math.cos(parcel.ang), sa = Math.sin(parcel.ang);
      this.free = (a, b) => a > yard[0] && a < yard[2] && b > yard[1] && b < yard[3] && Math.hypot(a - well[0], b - well[1]) > 1.2;
      this.any = () => [yard[0] + this.r() * (yard[2] - yard[0]), yard[1] + this.r() * (yard[3] - yard[1])];
      this.world = ([a, b]) => {
        const u = s.su > 0 ? s.u0 + a : s.u1 - a, v = s.sv > 0 ? s.v0 + b : s.v1 - b, x = parcel.cx + ca * u - sa * v, z = parcel.cz + sa * u + ca * v;
        return [x, terrain.meshHeightAt(x, z) + 0.1, z]; // on the trodden floor of the yard
      };
      const m = this.world([(yard[0] + yard[2]) / 2, (yard[1] + yard[3]) / 2]);
      this.x = m[0]; this.z = m[2];
    }
    look(i) {
      const r = this.r;
      return (i ? pick(r, [[C.brown, C.dark], [C.white, C.white], [C.tan, C.brown], [C.dark, C.dark]]) : [C.brown, C.dark]).concat([i ? 0.95 + r() * 0.15 : 1.3, r() * 6.28]); // the first is the cock
    }
    away() { return !!Rome.sky && Rome.sky.daylight < 0.2; } // in the hen house
  }

  /** A flight of ducks at (s, o) of an axis of the river, a few metres off the bank. */
  class Ducks {
    constructor(river, k, s, side) {
      const A = river.axes[k];
      this.key = 'ducks-' + k + '-' + side + '-' + Math.round(s);
      this.r = rng(hash(this.key));
      this.kind = 'duck';
      this.size = Math.round(range(this.r, settings.ducks));
      this.step = [2.5, 0.35];
      this.busy = 0.45;
      this.free = (a, b) => Math.abs(a - s) < 14 && b > 1.8 && b < 5.5 && this.clear([a, b]) > 0;
      this.any = () => [s + (this.r() - 0.5) * 9, 1.8 + this.r() * 3.7];
      this.world = ([a, b]) => { const p = A.at(a, side * (A.bank(a, side) - b)); return [p[0], river.surface, p[1]]; };
      const m = this.world([s, 3]);
      this.x = m[0]; this.z = m[2];
    }
    look(i) { const r = this.r; return (i % 2 ? [C.brown, C.brown] : [C.grey, C.dark]).concat([0.95 + r() * 0.2, r() * 6.28]); }
    away() { return false; }
    /** Metres of open water between place `q` and the nearest boat (world/boats.js). */
    clear(q) {
      const p = this.world(q), river = Rome.game && Rome.game.river;
      let d = Infinity;
      for (const b of (river && river.boats) || []) if (b.on) d = Math.min(d, Math.hypot(b.x - p[0], b.z - p[2]) - b.L / 2 - 1.5);
      return d;
    }
    /** Where to from `q` if a boat is upon it, up or down the bank; else null. */
    flee(q) {
      if (this.clear(q) > 0) return null;
      const up = [q[0] - 4, q[1]], down = [q[0] + 4, q[1]];
      return this.clear(up) > this.clear(down) ? up : down;
    }
  }

  /** One of them: a few steps or strokes, then it pecks or dabbles, or looks about. */
  class Fowl {
    constructor(brood, i) {
      this.b = brood;
      this.kind = brood.kind;
      this.look = brood.look(i);
      this.at = brood.any();
      for (let k = 0; k < 8 && !brood.free(this.at[0], this.at[1]); k++) this.at = brood.any();
      this.pos = brood.world(this.at);
    }
    next(t) {
      const b = this.b, r = b.r, a = this.pos, h = r() * 6.283;
      if (b.away()) return Object.assign(segment(t, a, [a[0], 0, a[2] + 1], 0, 20 + r() * 20), { pose: [0, 0, 0, 1] });
      const out = b.flee && b.flee(this.at);
      if (out) {
        this.at = out; this.pos = b.world(out);
        return Object.assign(segment(t, a, this.pos, 1.4), { pose: [0, 16, 0, 0] });
      }
      if (r() < 0.5) {
        const d = b.step[0] * (0.5 + r()), to = [this.at[0] + Math.cos(h) * d, this.at[1] + Math.sin(h) * d];
        if (b.free(to[0], to[1])) {
          this.at = to; this.pos = b.world(to);
          return Object.assign(segment(t, a, this.pos, b.step[1]), { pose: [0, 16, 0, 0] });
        }
      }
      return Object.assign(segment(t, a, [a[0] + Math.sin(h), 0, a[2] + Math.cos(h)], 0, 1.5 + r() * 5), { pose: [r() < b.busy ? 1.5 : 0, 0, 0, 0] });
    }
  }

  /** The flights of the river: along both banks, where there is neither quay nor bridge. */
  function ducksOf(plan, terrain) {
    const river = Rome.river && Rome.river.build(plan, terrain), out = [], r = rng(hash('ducks'));
    if (!river) return out;
    const A = river.axes[0];
    if (!A) return out;
    for (const side of [1, -1]) for (let s = 60; s < A.L - 60; s += settings.duckEvery * (0.5 + r())) {
      if (river.bridges[0].some((q) => Math.abs(q.s - s) < q.width / 2 + 14) || Rome.river.quayAt(river, 0, s, side, 16)) continue;
      out.push(new Ducks(river, 0, s, side));
    }
    return out;
  }

  // ------------------------------------------------------------------ who is near
  let made = null;
  /** The flocks and coveys of the plan, worked out once per state of the squares and the farmland. */
  function build(plan, terrain) {
    const ctx = Rome.crowdgen.prepare(plan, terrain), parcels = Rome.farms && Rome.farms.parcelsOf ? Rome.farms.parcelsOf(plan) : [];
    if (made && made.ctx === ctx && made.parcels === parcels) return made;
    const flocks = [], coveys = [], broods = ducksOf(plan, terrain);
    parcels.forEach((p, n) => { if (p.stead) broods.push(new Hens(p, n, terrain)); });
    parcels.forEach((p, n) => { if (p.type === 'meadow' && rng(hash('graze' + n))() < settings.grazed) flocks.push(new Flock(p, n, terrain)); });
    for (const zone of ctx.zones) {
      if (zone.deck) continue;
      for (let n = 0; n < settings.flocks; n++) { const c = new Covey(zone, n, terrain); if (c.at) coveys.push(c); }
    }
    const old = made;
    made = { ctx, parcels, flocks, coveys, broods, old: old ? old.flocks.concat(old.coveys, old.broods).map((f) => f.key) : [] };
    return made;
  }

  function scan(plan, terrain, animals, crowd, cam, now, reach) {
    const M = build(plan, terrain), k = reach || 1, h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z));
    if (M.old.length) { for (const key of M.old) { animals.drop(key); crowd.dropChunk(key); } M.old = []; }
    const D = settings.dogRadius * k;
    for (const chunk of plan.chunks.values()) {
      if (!chunk.streetParts.length) continue;
      const c = plan.chunkCentre(chunk.col, chunk.row), d = Math.hypot(c[0] - cam.x, c[1] - cam.z, h), key = 'dogs@' + chunk.key;
      if (!animals.has(key)) { if (d < D) animals.add(key, dogsOf(plan, terrain, chunk), now); } else if (d > D + settings.keep) animals.drop(key);
    }
    for (const f of M.flocks) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z, h);
      if (!animals.has(f.key)) {
        if (d < settings.flockRadius * k) { animals.add(f.key, f.animals(), now); crowd.add(f.key, f.shepherd(), now); }
      } else if (d > settings.flockRadius * k + settings.keep) { animals.drop(f.key); crowd.dropChunk(f.key); }
    }
    for (const c of M.coveys) {
      const d = Math.hypot(c.at[0] - cam.x, c.at[1] - cam.z, h);
      if (!animals.has(c.key)) { if (d < settings.pigeonRadius * k) animals.add(c.key, c.birds(), now); } else if (d > settings.pigeonRadius * k + settings.keep) animals.drop(c.key);
      else c.think(animals, now, cam, h < 6);
    }
    for (const b of M.broods) {
      const d = Math.hypot(b.x - cam.x, b.z - cam.z, h), R = (b.kind === 'hen' ? settings.henRadius : settings.duckRadius) * k;
      if (!animals.has(b.key)) { if (d < R) animals.add(b.key, Array.from({ length: b.size }, (_, i) => new Fowl(b, i)), now); } else if (d > R + settings.keep) animals.drop(b.key);
    }
    if (Rome.cats) Rome.cats.scan(plan, terrain, animals, crowd.footing, cam, now, k);
  }

  Rome.animalgen = { scan, build, settings };
})(window.Rome);
