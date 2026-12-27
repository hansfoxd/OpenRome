/**
 * Flats one can climb to: behind the open street doors of the houses the stair goes on, up to a room with a window on the street. A part of the
 * game that can be switched off (ui/flats-gate.js): these files and data/city/flats.js are loaded on demand, never listed in index.html, and without
 * `Rome.flats` the houses are drawn as if it did not exist. flats/fit.js finds the place for each, here one is drawn, flats/furniture.js furnishes
 * it, and flats/system.js puts those near the camera into the world, each as a mesh of its own.
 *
 * Flat coordinates: u across from the outer wall of the first flight towards the room, d behind the wall with the street door, y above the ground floor.
 * First flight u 0 to 1.2, straight in to a landing at the back, on the first floor. There the room is beside it, or a second flight goes back towards the
 * street, and the room is beside that, on the second floor. Under an arcade the upper floors reach further out than the door: `d0`, the inside of their front, is below 0 there.
 */
(function (Rome) {
  'use strict';

  const SIZE = { WIDE: 1.2, WALL: 0.14, FRONT: 0.25, FOOT: 0.25, RISE: 0.2 }; // m: a flight, a wall inside the house, the wall on the street, the sill of the street door, a step
  const { WIDE, WALL, FOOT, RISE } = SIZE;
  const HEAD = 2.7; // m over the foot of the stair
  const DOOR = { w: 0.8, h: 2 };
  const SHADE = 2; // m: how far over the ceiling of the stair the sun is stopped
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));

  /** The walls of the rooms [as high as one leans, above], their floor and that of the landings, by the tier of the house. */
  const LOOK = {
    shabby: { walls: [['plaster_grey', 'plaster_cream'], ['plaster_soot', 'plaster_grey'], ['plaster_grey', 'plaster_grey'], ['painted_red_faded', 'plaster_grey']], floors: ['cocciopesto', 'timber', 'cocciopesto'] },
    ordinary: { walls: [['plaster_grey', 'plaster_cream'], ['painted_red_faded', 'plaster_cream'], ['plaster_ochre_faded', 'plaster_cream'], ['plaster_grey', 'plaster_ochre_faded']], floors: ['cocciopesto', 'opus_spicatum', 'timber'] },
    'well kept': { walls: [['painted_red', 'plaster_cream'], ['painted_black', 'plaster_ochre_faded'], ['painted_green', 'plaster_cream'], ['painted_red_faded', 'plaster_patch'], ['painted_red', 'plaster_ochre_faded']], floors: ['opus_spicatum', 'cocciopesto'] },
  };

  const surfaces = {};
  /** The colour of a palette key with its texture. */
  function surf(key) {
    if (!surfaces[key]) {
      const c = new THREE.Color(Rome.palette[key]);
      surfaces[key] = Object.assign([c.r, c.g, c.b], { tex: Rome.textures.of(key), key });
    }
    return surfaces[key];
  }

  /** What a flat is drawn into: faces by the key of their colour, on to a MeshBuilder. */
  class Sink {
    constructor(mb) { this.mb = mb; const c = new THREE.Color(Rome.schema.GRADES.D.color); this.grade = [c.r, c.g, c.b]; }
    get solid() { return this.mb.solid; }
    set solid(on) { this.mb.solid = on; }
    get mark() { return this.mb.mark; }
    set mark(m) { this.mb.mark = m; }
    tri(a, b, c, n, key) { this.mb.tri(a, b, c, n[0], n[1], n[2], surf(key), this.grade); }
    quad(a, b, c, d, n, key) { this.tri(a, b, c, n, key); this.tri(a, c, d, n, key); }
  }

  class Flat {
    /**
     * `of`: { id, owner, rec (of data/city/flats.js, or null), tier, seed, F (the face with the street door), xs and s (where u is 0 on it, and which way it goes),
     * floorY, high (on the second floor), go (the depth of a step), back, front, wide, deep, n (steps of the first flight), H (heights, flats/fit.js), eaves }.
     */
    constructor(of) {
      const { high, go, back, front, wide, deep, n, H, seed, tier } = of;
      Object.assign(this, { id: of.id, owner: of.owner, rec: of.rec, tier, seed: seed >>> 0, F: of.F, xs: of.xs, s: of.s, floorY: of.floorY, high, go, back, d0: front, eaves: of.eaves });
      this.lift = 0; // m the ground under it was raised since the city was laid out (world/massing.js onLaid)
      this.first = { n, rise: H.low / n, head: FOOT + n * go };
      this.low = H.low;
      this.lowTop = H.low + H.lowTop;
      this.u2 = WIDE + WALL; // the second flight, or the room
      this.end = high ? this.u2 + WIDE : WIDE; // of the stair
      const u0 = this.end + WALL, y = high ? H.high : H.low;
      this.room = { u0, u1: u0 + wide, d0: front, d1: front + deep, y, top: y + (high ? H.highTop : H.lowTop), wide, deep };
      if (high) {
        const m = Math.round((H.high - H.low) / RISE);
        this.second = { n: m, rise: (H.high - H.low) / m, head: this.first.head - m * go };
      }
      const a = high ? Math.min(front + 0.75, this.second.head - 0.95) : back - 0.9;
      this.door = { d0: a, d1: a + DOOR.w, top: y + DOOR.h };
      this.windows = [];
      this.hide = []; // [first triangle, the one after the last]: what stands in its place in the mesh of the chunk
      const L = LOOK[tier] || LOOK.ordinary;
      this.walls = L.walls[this.seed % L.walls.length];
      this.floor = L.floors[(this.seed >>> 4) % L.floors.length];
      if (of.rec) { this.walls = LOOK.shabby.walls[0]; this.floor = 'cocciopesto'; }
    }

    /** The world point at (u, y, d). */
    at(u, y, d) { return this.F.P(this.xs + this.s * u, this.floorY + this.lift + y, -d); }

    /** (u, d) of a world point. */
    of(x, z) {
      const { S, e, o } = this.F, dx = x - S[0], dz = z - S[1];
      return [(dx * e[0] + dz * e[1] - this.xs) * this.s, -(dx * o[0] + dz * o[1])];
    }

    /** Metres from a point to the box round the flat, 0 inside. */
    distance(x, y, z) {
      const [u, d] = this.of(x, z), h = y - this.floorY - this.lift, off = (v, a, b) => Math.max(a - v, 0, v - b);
      return Math.hypot(off(u, 0, this.room.u1), off(d, Math.min(0, this.d0), Math.max(this.back, this.room.d1)), off(h, 0, this.room.top));
    }

    /** Whether somebody with their feet at (x, y, z) is on the stair or in the room, above the street. */
    holds(x, y, z) { return y - this.floorY - this.lift > 0.1 && this.distance(x, y, z) < 0.01; }

    /** Takes window `q` (flats/fit.js) for one of the room or of the landing; `shut`: its shutters are closed. */
    look(q, shut) {
      const [a, b] = [q.h.x0, q.h.x1].map((x) => { const p = q.F.P(x, 0, 0); return this.of(p[0], p[2])[0]; });
      this.windows.push({ u0: Math.min(a, b), u1: Math.max(a, b), y0: q.h.y0 - this.floorY, y1: q.h.y1 - this.floorY, shut });
    }

    /** The mesh of the stair and the room, drawn in steps: a generator that returns it. */
    *steps(material) {
      const mb = new Rome.massing.MeshBuilder(), E = new Sink(mb);
      mb.owner('blocks', this.owner);
      E.mark = Rome.shoplife.MARK.hall; E.solid = true;
      this._first(E);
      if (this.high) this._second(E);
      this._shade(E);
      this._room(E);
      yield;
      yield* Rome.flatkit.furnish(E, this);
      yield;
      return mb.build(material);
    }

    // ---------------------------------------------------------------- walls and floors
    /** A flat face through four points [u, y, d, light], seen from the side `n`: 'u' or 'd' with a sign, 'up' or 'down'. */
    face(E, a, b, c, d, n, key) {
      const { e, o } = this.F, s = this.s, k = n[0] === '-' ? -1 : 1;
      const N = n === 'up' ? [0, 1, 0] : n === 'down' ? [0, -1, 0] : n[1] === 'u' ? [e[0] * s * k, 0, e[1] * s * k] : [-o[0] * k, 0, -o[1] * k];
      const P = (p) => { const q = this.at(p[0], p[1], p[2]); q[3] = p[3]; return q; };
      E.quad(P(a), P(b), P(c), P(d), N, key);
    }

    /** A wall along the depth at `u`, d0 to d1 and y0 to y1, lit `l0` at d0 and `l1` at d1; `gap`: { d0, d1, h }, a doorway in it. */
    side(E, u, n, d0, d1, y0, y1, l0, l1, key, gap) {
      const L = (d) => lerp(l0, l1, (d - d0) / (d1 - d0));
      const one = (a, b, ya, yb) => { if (b - a > 1e-3 && yb - ya > 1e-3) this.face(E, [u, ya, a, L(a)], [u, yb, a, L(a)], [u, yb, b, L(b)], [u, ya, b, L(b)], n, key); };
      if (!gap) { one(d0, d1, y0, y1); return; }
      const top = Math.max(y0, Math.min(y1, gap.top));
      one(d0, gap.d0, y0, top); one(gap.d1, d1, y0, top); one(d0, d1, top, y1);
    }

    /** The inside of the street wall over u0 to u1, round its windows, each in a column of its own. */
    front(E, u0, u1, y0, y1, light, key) {
      const d = this.d0, one = (a, b, ya, yb, of) => { if (b - a > 1e-3 && yb - ya > 1e-3) this.face(E, [a, ya, d, light], [b, ya, d, light], [b, yb, d, light], [a, yb, d, light], '+d', of || key); };
      let u = u0;
      for (const w of this.windows.filter((q) => q.u0 > u0 && q.u1 < u1).sort((a, b) => a.u0 - b.u0)) {
        one(u, w.u0, y0, y1); one(w.u0, w.u1, y0, Math.min(y1, w.y0)); one(w.u0, w.u1, Math.max(y0, w.y1), y1);
        if (w.shut) one(w.u0, w.u1, Math.max(y0, w.y0), Math.min(y1, w.y1), 'wood_weathered');
        u = w.u1;
      }
      one(u, u1, y0, y1);
    }

    /** A box standing in the flat. */
    box(E, u0, u1, y0, y1, d0, d1, light, key) {
      const p = (u, y, d) => [u, y, d, light];
      this.face(E, p(u0, y0, d0), p(u0, y1, d0), p(u0, y1, d1), p(u0, y0, d1), '-u', key);
      this.face(E, p(u1, y0, d0), p(u1, y1, d0), p(u1, y1, d1), p(u1, y0, d1), '+u', key);
      this.face(E, p(u0, y0, d0), p(u1, y0, d0), p(u1, y1, d0), p(u0, y1, d0), '-d', key);
      this.face(E, p(u0, y0, d1), p(u1, y0, d1), p(u1, y1, d1), p(u0, y1, d1), '+d', key);
      this.face(E, p(u0, y1, d0), p(u1, y1, d0), p(u1, y1, d1), p(u0, y1, d1), 'up', key);
      this.face(E, p(u0, y0, d0), p(u1, y0, d0), p(u1, y0, d1), p(u0, y0, d1), 'down', key);
    }

    /** `n` steps up from height y0, their foot at depth d and going on by `go` (its sign is the way they climb), lit l0 to l1. */
    flight(E, u0, u1, y0, d, { n, rise }, go, l0, l1, key) {
      for (let i = 0; i < n; i++) {
        const a = d + i * go, b = a + go, y = y0 + (i + 1) * rise, l = lerp(l0, l1, i / n);
        this.face(E, [u0, y - rise, a, l * 0.85], [u1, y - rise, a, l * 0.85], [u1, y, a, l], [u0, y, a, l], go > 0 ? '-d' : '+d', key);
        this.face(E, [u0, y, a, l], [u1, y, a, l], [u1, y, b, l * 0.9], [u0, y, b, l * 0.9], 'up', key);
      }
    }

    /** A plank door, a thin box that stands at height y, with two battens on the side towards the street or towards the room. */
    leaf(E, u0, u1, d0, d1, y, light) {
      const along = u1 - u0 > d1 - d0, h = DOOR.h - 0.05;
      this.box(E, u0, u1, y, y + h, d0, d1, light, 'wood_weathered');
      for (const k of [0.3, h - 0.35]) if (along) this.box(E, u0 + 0.03, u1 - 0.03, y + k, y + k + 0.12, d0 - 0.025, d0, light, 'timber'); else this.box(E, u1, u1 + 0.025, y + k, y + k + 0.12, d0 + 0.03, d1 - 0.03, light, 'timber');
    }

    // ---------------------------------------------------------------- the stair
    /** The first flight and the landing on the first floor, with a neighbour's door. */
    _first(E) {
      const { first, low, back, end, high, door } = this, top = this.lowTop, wall = 'plaster_cream';
      const slope = first.rise / this.go, flat = Math.max(0.3, (top - HEAD) / slope); // depth at which the sloping ceiling reaches that of the landing
      const D = 0.34, S = 0.72; // light at the back landing, and at the street door and the window

      // the walls lean back with the ceiling, and go down behind the steps
      for (const [u, n] of [[0, '+u'], [WIDE, '-u']]) {
        this.face(E, [u, -0.3, 0, S], [u, HEAD, 0, S], [u, top, flat, D], [u, slope * flat - 0.6, flat, D], n, wall);
        if (u && high) this.side(E, u, n, flat, first.head, low - 0.6, top, D, D, wall);
        else this.side(E, u, n, flat, back, low - 0.6, top, D, D, wall, u ? door : null);
      }
      this.face(E, [0, HEAD, 0, 0.45], [WIDE, HEAD, 0, 0.45], [WIDE, top, flat, 0.25], [0, top, flat, 0.25], 'down', 'timber'); // of boards, as that of the short stair (world/blocks.js)
      this.face(E, [0, 0, 0, 0.85], [WIDE, 0, 0, 0.85], [WIDE, 0, FOOT, 0.85], [0, 0, FOOT, 0.85], 'up', 'travertine');
      this.flight(E, 0, WIDE, 0, FOOT, first, this.go, 0.85, 0.42, 'travertine');

      this.face(E, [0, low, first.head, 0.42], [end, low, first.head, 0.42], [end, low, back, D], [0, low, back, D], 'up', 'cocciopesto');
      this.face(E, [0, top, flat, 0.25], [WIDE, top, flat, 0.25], [WIDE, top, back, 0.25], [0, top, back, 0.25], 'down', 'timber');
      this.face(E, [0, low, back, D], [end, low, back, D], [end, top, back, D], [0, top, back, D], '-d', wall);
      this.leaf(E, 0.2, 0.98, back - 0.05, back, low, 0.4);
      if (!high) this._doorway(E, 0.45);
    }

    /** The second flight, back towards the street, and the landing at its head: a window, a neighbour's door and that of the room. */
    _second(E) {
      const { first, second, low, back, u2, end, d0, door } = this, y = this.room.y, top = this.lowTop, top2 = this.room.top, D = 0.34, S = 0.72, wall = 'plaster_cream';
      this.face(E, [WIDE, top, first.head, 0.25], [end, top, first.head, 0.25], [end, top, back, 0.25], [WIDE, top, back, 0.25], 'down', 'timber');
      this.face(E, [WIDE, low, first.head, D], [u2, low, first.head, D], [u2, top, first.head, D], [WIDE, top, first.head, D], '+d', 'plaster_grey');
      this.side(E, end, '-u', first.head, back, low, top, D, D, wall);
      for (const [u, n] of [[u2, '+u'], [end, '-u']]) {
        this.face(E, [u, low, first.head, D], [u, top, first.head, D], [u, top2, second.head, 0.5], [u, low, second.head, 0.5], n, wall);
        this.side(E, u, n, d0, second.head, y, top2, S, 0.5, wall, u === end ? door : null);
      }
      this.face(E, [u2, top, first.head, D], [end, top, first.head, D], [end, top2, second.head, 0.5], [u2, top2, second.head, 0.5], 'down', wall);
      this.flight(E, u2, end, low, first.head, second, -this.go, 0.42, 0.6, 'timber');

      this.face(E, [u2, y, d0, S], [end, y, d0, S], [end, y, second.head, 0.55], [u2, y, second.head, 0.55], 'up', 'cocciopesto');
      this.face(E, [u2, top2, d0, 0.5], [end, top2, d0, 0.5], [end, top2, second.head, 0.45], [u2, top2, second.head, 0.45], 'down', 'timber');
      this.front(E, u2, end, y, top2, 0.5, wall);
      this.leaf(E, u2, u2 + 0.05, door.d0, door.d1, y, 0.55);
      this._doorway(E, 0.55);
    }

    /** Through the wall into the room. */
    _doorway(E, light) {
      const { door, end, room } = this, a = [door.d0, door.d1], y = room.y, y1 = door.top, u = room.u0;
      this.face(E, [end, y, a[0], light], [u, y, a[0], light], [u, y, a[1], light], [end, y, a[1], light], 'up', 'timber');
      this.face(E, [end, y1, a[0], 0.45], [u, y1, a[0], 0.45], [u, y1, a[1], 0.45], [end, y1, a[1], 0.45], 'down', 'timber');
      a.forEach((d, i) => this.face(E, [end, y, d, 0.5], [u, y, d, 0.5], [u, y1, d, 0.5], [end, y1, d, 0.5], i ? '-d' : '+d', 'timber'));
    }

    /**
     * Faces turned from the sun in the dark over the ceilings, which nobody sees: the light is stopped only by what lies a good way off
     * (render/context.js SHADOW_BIAS), so that it would come through a ceiling on to the top of the walls.
     */
    _shade(E) {
      const { first, back, end, d0, room } = this, slope = first.rise / this.go, top = this.lowTop, flat = Math.max(0.3, (top - HEAD) / slope), key = 'timber', p = (u, y, d) => [u, y, d, 1];
      const lid = (u0, u1, a, b, y0) => { // a box without a floor, seen from inside
        const y1 = Math.max(y0 + 0.02, Math.min(y0 + SHADE, this.eaves - 0.05));
        this.face(E, p(u0, y1, a), p(u1, y1, a), p(u1, y1, b), p(u0, y1, b), 'down', key);
        this.face(E, p(u0, y0, b), p(u1, y0, b), p(u1, y1, b), p(u0, y1, b), '-d', key);
        this.face(E, p(u0, y0, a), p(u1, y0, a), p(u1, y1, a), p(u0, y1, a), '+d', key);
        this.side(E, u0, '+u', a, b, y0, y1, 1, 1, key);
        this.side(E, u1, '-u', a, b, y0, y1, 1, 1, key);
      };
      E.solid = false;
      lid(0, end, 0.3, back, room.top);
      lid(room.u0, room.u1, d0 + 0.05, room.d1, room.top);
      if (flat > 0.31) for (const [u, n] of [[0, '+u'], [WIDE, '-u']]) this.face(E, p(u, HEAD + 0.3 * slope, 0.3), p(u, room.top, 0.3), p(u, room.top, flat), p(u, top, flat), n, key); // over the ceiling of the first flight
      if (room.top > top + 0.1) this.side(E, 0, '+u', flat, back, top, room.top, 1, 1, key);
      E.solid = true;
    }

    // ---------------------------------------------------------------- the room
    _room(E) {
      const { door, high } = this, { u0, u1, d0, d1, y, top } = this.room, near = 0.95, far = Math.max(0.42, 0.95 - 0.09 * (d1 - d0)), foot = y + 0.9;
      this.face(E, [u0, y, d0, near], [u1, y, d0, near], [u1, y, d1, far], [u0, y, d1, far], 'up', this.floor);
      this.face(E, [u0, top, d0, 0.55], [u1, top, d0, 0.55], [u1, top, d1, 0.45], [u0, top, d1, 0.45], 'down', 'wood_weathered');
      // the walls, of another colour as high as one leans
      for (const [ya, yb, key] of [[y, foot, this.walls[0]], [foot, top, this.walls[1]]]) {
        this.side(E, u0, '+u', d0, d1, ya, yb, 0.75, far, key, door);
        this.side(E, u1, '-u', d0, d1, ya, yb, 0.88, far, key);
        this.face(E, [u0, ya, d1, far], [u1, ya, d1, far], [u1, yb, d1, far], [u0, yb, d1, far], '-d', key);
        this.front(E, u0, u1, ya, yb, 0.5, key);
      }
      for (let d = d0 + 0.35; d < d1 - 0.1; d += 0.62) this.box(E, u0, u1, top - 0.15, top, d, d + 0.11, lerp(0.7, 0.45, (d - d0) / (d1 - d0)), 'timber');
      // the door stands open against the wall
      const a = high ? door.d1 + 0.02 : door.d0 - 0.8;
      this.leaf(E, u0 + 0.01, u0 + 0.05, a, a + 0.78, y, 0.55);
    }
  }

  Rome.flatkit = { Flat, SIZE, DOOR };
})(window.Rome);
