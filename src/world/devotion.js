/**
 * Devotion: what people leave for the gods in the streets. Small offerings and a burner of
 * incense at the crossroads shrines, garlands, laurel and a dish by the doors of houses, and painted portraits of the
 * emperor and his family on the walls of the main streets, with a garland and a burner before them. Severus was in Britain
 * in 210, so these are for his safe return.
 *
 *   shrine(mb, P, surf, grade, seed, o)     at a shrine drawn by world/statues.js or world/edgefill.js
 *   door(E, F, h, kind, tier, y, r)         at a door of world/blocks.js
 *   likeness(E, F, x, y, r)                 on a blank bay of a main street
 *
 * All of it is near detail, never solid, and stands within a hand's breadth of the wall, so nobody has to walk round it.
 * What there was is known, how much of it and at which door is not (grade D). Colours come from render/palette.js.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Of the doors on a street: that have anything, by the kind of door, and what the tier of the house makes of it. */
    doors: { entrance: 0.4, passage: 0.4, door: 0.2, stair: 0.08 },
    tier: { 'well kept': 1.3, ordinary: 1, shabby: 0.55 },
    /** Of those: a garland over the door, laurel on both sides of it, a dish with a burner on the ground. */
    garland: 0.5, laurel: 0.25,
    /** Of the garlanded doors, that have a dish as well. */
    both: 0.35,
    /** Of the shrines, that have a burner alight. */
    incense: 0.8,
    /** Of the blank bays of a main street, that have a portrait. */
    likeness: 0.12,
  };

  /** The street fronts of world/blocks.js collect triangles by palette key; the shrines write to the mesh. This makes the first look like the second. */
  const meshOf = (E) => ({
    get solid() { return E.solid; }, set solid(v) { E.solid = v; },
    tri(a, b, c, x, y, z, key) { E.tri(a, b, c, [x, y, z], key); },
    smoke(p) { E.smoke(p[0], p[1], p[2], 'incense'); },
  });
  const smoke = (mb, p) => (mb.smoke ? mb.smoke(p) : Rome.emitters.smoke(mb, p[0], p[1], p[2], 'incense'));
  const same = (key) => key;
  /** Numbers from 0 to 1 that follow from `seed`. */
  const rolls = (seed) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /** Draws in the frame `P(x, y, v)`: x along the face, y up, v out from it. */
  class Pen {
    constructor(mb, P, surf, grade) {
      Object.assign(this, { mb, P, surf, grade });
      const o = P(0, 0, 0), d = (q) => [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
      this.X = d(P(1, 0, 0)); this.V = d(P(0, 0, 1));
    }

    tri(a, b, c, n, key) {
      const { P, X, V } = this;
      this.mb.tri(P(...a), P(...b), P(...c), X[0] * n[0] + V[0] * n[2], n[1], X[2] * n[0] + V[2] * n[2], this.surf(key), this.grade);
    }

    /** A turned thing of `n` sides on the axis (x, v): `rings` are [radius, height] from the foot up; its top is closed. 2 n triangles a ring, n for the top. */
    turned(x, y, v, rings, n, key, top) {
      const at = (k, i) => { const a = (i / n) * Math.PI * 2, [r, h] = rings[k]; return [x + Math.cos(a) * r, y + h, v + Math.sin(a) * r]; };
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2, m = [Math.cos(a), 0, Math.sin(a)];
        for (let k = 0; k + 1 < rings.length; k++) {
          const lean = (rings[k][0] - rings[k + 1][0]) / Math.max(0.01, rings[k + 1][1] - rings[k][1]), l = Math.hypot(1, lean), q = [m[0] / l, lean / l, m[2] / l];
          this.tri(at(k, i), at(k, i + 1), at(k + 1, i + 1), q, key);
          this.tri(at(k, i), at(k + 1, i + 1), at(k + 1, i), q, key);
        }
        const e = rings.length - 1;
        if (rings[e][0] > 0) this.tri([x, y + rings[e][1], v], at(e, i), at(e, i + 1), [0, 1, 0], top || key);
      }
    }

    /** A leaf from (x, y, v), `l` long, turned `a` from upright in the plane of the wall and leaning out by `out`. 1 triangle, seen from the front. */
    leaf(x, y, v, a, l, out, key) {
      const s = Math.sin(a), c = Math.cos(a), w = l * 0.24;
      this.tri([x - c * w, y + s * w, v], [x + c * w, y - s * w, v], [x + s * l, y + c * l, v + out], [0, 0.3, 0.95], key);
    }

    /** A flower: a small square on its corner. */
    flower(x, y, v, r, key) {
      this.tri([x - r, y, v], [x, y - r, v], [x + r, y, v], [0, 0, 1], key);
      this.tri([x - r, y, v], [x + r, y, v], [x, y + r, v], [0, 0, 1], key);
    }
  }

  const FLOWERS = ['painted_red', 'stucco_white', 'stucco_ochre', 'woolRose'];

  /** A burner of clay with its smoke. 25 triangles. */
  function burner(pen, x, y, v, s, lit) {
    pen.turned(x, y, v, [[0.045 * s, 0], [0.018 * s, 0.05 * s], [0.055 * s, 0.11 * s]], 5, 'terracotta', 'shadow');
    if (lit) smoke(pen.mb, pen.P(x, y + 0.12 * s, v));
  }

  /** A round honey cake on its edge of crust. 15 triangles. */
  const cake = (pen, x, y, v, s) => pen.turned(x, y, v, [[0.05 * s, 0], [0.045 * s, 0.035 * s]], 5, 'stucco_ochre', 'hay');
  /** An apple, a fig or an egg. 12 triangles. */
  const fruit = (pen, x, y, v, r, key) => pen.turned(x, y, v, [[r * 0.6, 0], [r, r * 0.8], [r * 0.5, r * 1.6]], 4, key);

  /**
   * Offerings at a shrine: on its ledge (x from -o.half to o.half at height o.y, o.v out), leaving o.lamp free, and at its foot
   * (o.foot out, or none). `seed` makes each shrine a different one. About 90 triangles.
   */
  function shrine(mb, P, surf, grade, seed, o) {
    const r = rolls(seed), solid = mb.solid, pen = new Pen(mb, P, surf, grade), s = o.scale || 1;
    mb.solid = false;
    const places = [-1, -0.5, 0, 0.5, 1].map((k) => k * o.half).filter((x) => o.lamp === undefined || Math.abs(x - o.lamp) > 0.09 * s);
    const take = () => places.splice(Math.floor(r() * places.length), 1)[0];
    burner(pen, take(), o.y, o.v, s, r() < settings.incense);
    for (const what of [cake, fruit]) {
      if (!places.length) break;
      const x = take(), v = o.v + (r() - 0.5) * 0.03;
      if (what === cake) cake(pen, x, o.y, v, s); else fruit(pen, x, o.y, v, 0.032 * s, r() < 0.5 ? 'painted_red' : 'woolPurple');
    }
    if (o.foot) { // cut flowers laid down, and a cup of wine poured out
      const x = (r() - 0.5) * 0.5;
      for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.35 + r() * 0.3, x1 = x + Math.sin(a) * 0.24, v1 = o.foot + 0.06 + Math.cos(a) * 0.2;
        pen.tri([x - 0.012, 0.03, o.foot], [x + 0.012, 0.03, o.foot], [x1, 0.045, v1], [0, 1, 0], 'foliage_laurel');
        pen.tri([x1 - 0.035, 0.05, v1], [x1 + 0.035, 0.05, v1], [x1, 0.055, v1 + 0.05], [0, 1, 0], FLOWERS[Math.floor(r() * 4)]);
      }
      pen.turned(x + (x > 0 ? -0.3 : 0.3), 0.02, o.foot + 0.03, [[0.025, 0], [0.05, 0.07]], 5, 'terracotta', 'shadow');
    }
    mb.solid = solid;
  }

  /** What hangs at the door in opening `h` of face F and stands beside it on the ground at height `y`. `r` is a generator of its own. */
  function door(E, F, h, kind, tier, y, r) {
    const roll = r(), what = r(), more = r(), side = r() < 0.5 ? -1 : 1, lit = r() < 0.6;
    if (roll >= (settings.doors[kind] || 0) * (settings.tier[tier] || 1)) return;
    const mb = meshOf(E), pen = new Pen(mb, F.P, same), solid = E.solid;
    const xm = (h.x0 + h.x1) / 2, half = (h.x1 - h.x0) / 2, garland = what < settings.garland, laurel = !garland && what < settings.garland + settings.laurel;
    E.solid = false;
    if (garland) Rome.compita.garland(mb, F.P, [h.x0 - 0.06, h.y1 + 0.2, 0.17], [h.x1 + 0.06, h.y1 + 0.2, 0.17], 0.2 + 0.05 * half, same);
    if (laurel) for (const e of [-1, 1]) { // a branch tied to each post
      const x = xm + e * (half + 0.16), foot = h.y0 + 1.25;
      pen.tri([x - 0.012, foot, 0.06], [x + 0.012, foot, 0.06], [x, foot + 0.95, 0.09], [0, 0, 1], 'timber');
      for (let i = 0; i < 13; i++) pen.leaf(x, foot + 0.14 + i * 0.06, 0.07, (i % 2 ? 1 : -1) * (0.75 - i * 0.03), 0.19, 0.07, i % 3 ? 'foliage_laurel' : 'foliage_olive');
      pen.leaf(x, foot + 0.88, 0.08, 0, 0.18, 0.03, 'foliage_laurel');
    }
    if ((!garland && !laurel) || (garland && more < settings.both)) {
      const x = xm + side * (half + 0.3);
      pen.turned(x, y, 0.17, [[0.07, 0], [0.13, 0.04]], 6, 'terracotta', 'stucco_ochre');
      cake(pen, x - 0.04, y + 0.04, 0.17, 0.8);
      fruit(pen, x + 0.06, y + 0.04, 0.2, 0.028, 'painted_red');
      burner(pen, x + side * 0.22, y, 0.15, 1.2, lit);
    }
    E.solid = solid;
  }

  /** A painted portrait of the emperor's house on a wall, crowned with a garland, over a small shelf with a burner. `x` its middle, `y` the floor. */
  function likeness(E, F, x, y, r) {
    const mb = meshOf(E), pen = new Pen(mb, F.P, same), solid = E.solid, w = 0.62, lit = r() < settings.incense;
    const pic = Rome.wallart.portrait(E, F, x, y + 1.85, w, r), top = y + 1.85 + pic.h / 2, foot = y + 1.85 - pic.h / 2 - 0.16;
    E.solid = false;
    Rome.compita.garland(mb, F.P, [x - w / 2 - 0.05, top + 0.06, 0.07], [x + w / 2 + 0.05, top + 0.06, 0.07], 0.1, same);
    // the shelf: its top, front and two ends; it is longer on one side, so that the smoke rises beside the picture
    const [a, b, d] = [x - 0.3, x + 0.52, 0.2], box = (p, q, s, t, n) => { pen.tri(p, q, s, n, 'timber'); pen.tri(p, s, t, n, 'timber'); };
    box([a, foot, 0], [a, foot, d], [b, foot, d], [b, foot, 0], [0, 1, 0]);
    box([a, foot - 0.05, d], [b, foot - 0.05, d], [b, foot, d], [a, foot, d], [0, 0, 1]);
    box([a, foot - 0.05, 0], [a, foot - 0.05, d], [a, foot, d], [a, foot, 0], [-1, 0, 0]);
    box([b, foot - 0.05, d], [b, foot - 0.05, 0], [b, foot, 0], [b, foot, d], [1, 0, 0]);
    burner(pen, x + 0.43, foot, 0.11, 1, lit);
    cake(pen, x - 0.12, foot, 0.11, 0.9);
    fruit(pen, x + 0.08, foot, 0.1, 0.03, 'painted_red');
    E.solid = solid;
  }

  Rome.devotion = { settings, shrine, door, likeness };
})(window.Rome);
