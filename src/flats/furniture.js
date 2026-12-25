/**
 * What stands in a flat (flats/flats.js): the things that Martial and Juvenal give to the poor of Rome. A short bed on three feet, a table on two
 * that leans on the wall, a lamp and a cup of horn, a cracked pot, a brazier on the neck of an amphora, a jar that smelled of fish, six small jugs
 * on a shelf, an old chest with books the mice have been at, and the water that every tenant had to keep against fire.
 * Better houses have better things, and
 * whoever has a trade has the things of it (data/city/flats.js, `tenants`), from the props of world/propkit.js. Everything stands with its back to a wall, where there is place for it,
 * clear of the way from the door to the window.
 */
(function (Rome) {
  'use strict';

  /** Writes the shapes of a Shaper into Sink `E` (flats/flats.js), at (u, y, d) of the flat, dimmer towards the back of the room. */
  class Pen {
    constructor(E, flat, u, y, d, turn) {
      Object.assign(this, { E, flat, u, y, d, c: Math.cos(turn || 0), n: Math.sin(turn || 0), mark: 0 });
      const { d0, deep } = flat.room;
      this.light = 0.95 - 0.35 * Math.max(0, Math.min(1, (d - d0) / deep));
    }

    /** The world point at `q` of the thing. */
    at(q) { return this.flat.at(this.u + q[0] * this.c - q[2] * this.n, this.y + q[1], this.d + q[0] * this.n + q[2] * this.c); }

    tri(a, b, e, nx, ny, nz, base) {
      const { c, n, flat } = this, { e: along, o } = flat.F, s = flat.s;
      const p = (q) => { const w = this.at(q); w[3] = this.light * (q[3] === undefined ? 1 : 0.75); return w; };
      const nu = nx * c - nz * n, nd = nx * n + nz * c, hall = this.E.mark;
      if (this.mark) this.E.mark = this.mark;
      this.E.tri(p(a), p(b), p(e), [along[0] * s * nu - o[0] * nd, ny, along[1] * s * nu - o[1] * nd], base.key);
      this.E.mark = hall;
    }

    /** A triangle that faces the way it is wound. */
    raw(a, b, e, base) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
      this.tri(a, b, e, u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0], base);
    }

    emit() {}
  }

  const SHAPES = {
    /** 1.55 m long, for people who sleep curled up; the fourth foot is a heap of bricks. */
    bed(s) {
      const w = 1.55, d = 0.74;
      for (const [x, z] of [[-1, -1], [1, 1], [-1, 1]]) s.turn(x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06), [[0.03, 0], [0.045, 0.1], [0.025, 0.17], [0.045, 0.3]], 6, 'timber');
      for (let i = 0; i < 4; i++) s.box(w / 2 - 0.12 + (i % 2) * 0.02, i * 0.075, -d / 2 + 0.1, 0.24, 0.07, 0.16, i % 2 ? 'brick' : 'brick_old', i % 2 ? 0.2 : -0.1);
      s.box(0, 0.3, 0, w, 0.07, d, 'timber');
      s.box(0, 0.37, 0, w - 0.06, 0.09, d - 0.06, 'hay');
      s.box(0.12, 0.455, 0, w - 0.4, 0.035, d + 0.02, 'woolBrown'); s.box(0.12, 0.3, -d / 2 - 0.005, w - 0.4, 0.17, 0.02, 'woolBrown');
      s.box(0.36, 0.488, 0.05, 0.34, 0.012, 0.3, 'woolRust', 0.12); // a patch
      s.box(-w / 2 + 0.2, 0.46, 0, 0.28, 0.09, 0.5, 'cloth', 0.08);
    },
    /** Its two feet stand towards the room (-z); the back edge lies on a batten on the wall. */
    table(s) {
      s.box(0, 0.7, 0, 0.9, 0.045, 0.5, 'wood_weathered');
      for (const x of [-0.36, 0.36]) s.bar([x * 1.08, 0, -0.22], [x, 0.7, -0.16], 0.055, 'timber');
      s.bar([-0.37, 0.24, -0.2], [0.37, 0.24, -0.2], 0.035, 'timber');
      s.box(0, 0.63, 0.235, 0.96, 0.07, 0.03, 'timber');
      s.lamp(-0.24, 0.745, 0.06, 0.055, -2.2, 'terracotta');
      s.turn(0.2, 0.745, 0.08, [[0.025, 0], [0.035, 0.07], [0.028, 0.07], [0.02, 0.015]], 7, 'sand'); // the cup, of horn
      s.turn(0.12, 0.745, -0.12, [[0.05, 0], [0.095, 0.03], [0.08, 0.03], [0.045, 0.012]], 9, 'painted_red_faded'); // a dish with two small fish
      for (const [x, a] of [[0.105, 0.3], [0.14, 0.05]]) s.bar([x - 0.06, 0.772, -0.12 - a * 0.1], [x + 0.055, 0.772, -0.12 + a * 0.1], [0.022, 0.012], 'marble_cipollino');
    },
    /** A pot with a piece gone from its side and a crack below; the piece lies beside it. */
    cracked(s) {
      const n = 12, line = [[0.07, 0], [0.13, 0.1], [0.125, 0.17], [0.1, 0.215], [0.125, 0.24]], at = (k, i, r) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * (line[k][0] - r), line[k][1], Math.sin(a) * (line[k][0] - r)]; };
      for (let i = 0; i < n; i++) for (let k = 0; k < line.length - 1; k++) {
        if ((i === 7 && k > 0) || (i === 8 && k > 1)) continue;
        const out = [at(k, i, 0), at(k, i + 1, 0), at(k + 1, i + 1, 0), at(k + 1, i, 0)], inn = [at(k, i, 0.01), at(k, i + 1, 0.01), at(k + 1, i + 1, 0.01), at(k + 1, i, 0.01)];
        const m = line[k][1] + (k === 2 ? 0.5 : k === 3 ? -0.5 : 0);
        s.face(out, [0, m, 0], 'terracotta'); s.face(inn, inn[0].map((v, q) => v + (inn[2][q] - v) / 2 + (q === 1 ? 0 : v * 2)), 'brick_old');
      }
      s.turn(0, 0.004, 0, [[0.07, 0], [0.07, 0.008]], n, 'brick_old');
      const crack = [at(1, 7, -0.003), [at(0, 7, 0)[0] * 1.35, 0.055, at(0, 7.4, 0)[2] * 1.3], at(0, 7, -0.004)];
      for (let i = 0; i < 2; i++) s.bar(crack[i], crack[i + 1], 0.006, 'cartIron');
      s.face([[-0.2, 0.012, -0.16], [-0.1, 0.03, -0.2], [-0.14, 0.014, -0.27]], [-0.15, -1, -0.2], 'terracotta');
    },
    /** A small bronze brazier, green with age, on the broken neck of an amphora; its coals are out. */
    brazier(s) {
      s.turn(0, 0, 0, [[0.15, 0], [0.12, 0.09], [0.07, 0.15], [0.065, 0.27], [0.085, 0.3]], 9, 'terracotta');
      for (const a of [-1, 1]) s.bar([a * 0.11, 0.1, 0], [a * 0.075, 0.26, 0], 0.035, 'terracotta');
      s.turn(0, 0.3, 0, [[0.08, 0], [0.18, 0.05], [0.19, 0.11], [0.17, 0.11], [0.16, 0.07]], 10, ['marble_cipollino', 'marble_cipollino', 'bronze_dark', 'bronze_dark', 'cartIron']);
    },
    /** The jar that held fish pickle. */
    urceus(s) {
      s.turn(0, 0, 0, [[0.05, 0], [0.11, 0.09], [0.12, 0.2], [0.05, 0.31], [0.045, 0.36], [0.065, 0.385], [0.05, 0.385], [0.035, 0.34]], 9, ['terracotta', 'terracotta', 'terracotta', 'terracotta', 'terracotta', 'terracotta', 'cartIron']);
      s.bar([0.1, 0.24, 0], [0.12, 0.33, 0], 0.022, 'terracotta'); s.bar([0.12, 0.33, 0], [0.05, 0.35, 0], 0.022, 'terracotta');
      s.box(0, 0.12, -0.112, 0.1, 0.05, 0.012, 'plaster_cream'); // what is painted on it
    },
    /** Water against fire: a big jar with a lid, and a bucket. */
    water(s) {
      s.turn(0, 0, 0, [[0.13, 0], [0.24, 0.2], [0.25, 0.38], [0.17, 0.56], [0.19, 0.6]], 11, 'brick_old');
      s.turn(0, 0.6, 0, [[0.2, 0], [0.2, 0.025]], 11, 'wood_weathered'); s.box(0, 0.625, 0, 0.16, 0.03, 0.04, 'timber');
    },
    bucket(s) {
      s.turn(0, 0, 0, [[0.11, 0], [0.145, 0.25], [0.125, 0.25], [0.115, 0.17]], 10, ['timber', 'timber', 'marble_cipollino']);
      for (const y of [0.05, 0.19]) s.turn(0, y, 0, [[0.121 + y * 0.12, 0], [0.124 + y * 0.12, 0.02]], 10, 'cartIron');
      s.bar([-0.14, 0.25, 0], [-0.1, 0.27, -0.13], 0.014, 'hemp'); s.bar([-0.1, 0.27, -0.13], [0.1, 0.27, -0.13], 0.014, 'hemp'); s.bar([0.1, 0.27, -0.13], [0.14, 0.25, 0], 0.014, 'hemp');
    },
    /** Six small jugs. The wall is at +z. */
    shelf(s) {
      s.box(0, 0, 0, 0.95, 0.03, 0.18, 'wood_weathered');
      for (const x of [-0.36, 0.36]) s.bar([x, -0.16, 0.08], [x, 0, -0.06], 0.03, 'timber');
      [['terracotta', 1], ['brick_old', 0.85], ['terracotta', 0.9], ['plaster_grey', 1.05], ['terracotta', 0.8], ['brick_old', 1]].forEach(([key, k], i) => {
        const x = -0.38 + i * 0.152;
        s.turn(x, 0.03, 0, [[0.028 * k, 0], [0.05 * k, 0.055 * k], [0.02 * k, 0.11 * k], [0.032 * k, 0.14 * k]], 7, key);
        s.bar([x + 0.045 * k, 0.09 * k, 0], [x + 0.026 * k, 0.16 * k, 0], 0.011, key);
      });
    },
    /** An old chest, its lid askew, with rolls in it. */
    chest(s) {
      s.tub(0, 0, 0, 0.62, 0.3, 0.34, 0.025, 'timber', 'cartIron', 0.4);
      s.bar([-0.26, 0.31, 0.12], [0.3, 0.33, 0.17], [0.05, 0.28], 'wood_weathered');
      for (const [x, z, h] of [[-0.18, -0.08, 0.27], [-0.03, -0.1, 0.29], [0.13, -0.07, 0.26], [0.05, -0.02, 0.3]]) s.bar([x - 0.13, h - 0.03, z], [x + 0.14, h, z + 0.015], 0.042, 'plaster_cream');
    },
    /** A cloak on a peg. The wall is at +z. */
    cloak(s) {
      s.bar([0, 1.72, 0.02], [0, 1.75, -0.09], 0.03, 'timber');
      s.bar([0, 1.72, -0.05], [0.015, 1.4, -0.05], [0.16, 0.08], 'woolGrey'); s.bar([0.015, 1.42, -0.05], [-0.01, 0.75, -0.045], [0.3, 0.09], 'woolGrey');
    },
    /** A sack of straw and a blanket on the floor. */
    pallet(s) {
      s.box(0, 0, 0, 1.7, 0.13, 0.72, 'hay'); s.box(0.14, 0.12, 0, 1.36, 0.035, 0.76, 'woolGrey'); s.box(-0.66, 0.13, 0, 0.3, 0.09, 0.5, 'cloth', 0.1);
    },
    /** A table on four legs, with a lamp, a jug and bread. */
    board(s) {
      s.box(0, 0.7, 0, 1, 0.045, 0.56, 'timber'); s.legs(0.88, 0.44, 0.7, 0.05, 'timber', 0.08);
      s.lamp(-0.26, 0.745, 0.08, 0.055, -2.2, 'terracotta');
      s.turn(0.26, 0.745, 0.1, [[0.05, 0], [0.085, 0.09], [0.035, 0.17], [0.05, 0.21]], 9, 'brick_old'); s.bar([0.31, 0.93, 0.1], [0.345, 0.83, 0.1], 0.016, 'brick_old');
      s.turn(0.02, 0.745, -0.1, [[0.1, 0], [0.105, 0.04], [0.06, 0.07], [0, 0.075]], 9, 'hay');
    },
    /** A line across a corner with washing on it. The wall is at +z. */
    washing(s) {
      s.bar([-0.7, 1.95, 0], [0.7, 1.95, 0], 0.012, 'hemp');
      for (const [x, w, h, key] of [[-0.42, 0.42, 0.8, 'woolUndyed'], [0.08, 0.34, 0.55, 'woolBlue'], [0.48, 0.3, 0.7, 'woolOchre']]) s.box(x, 1.95 - h, 0, w, h, 0.02, key);
      for (const x of [-0.7, 0.7]) s.bar([x, 1.95, 0], [x, 1.95, 0.14], 0.03, 'timber');
    },
    /** Pegs with a hat and a bag. The wall is at +z. */
    pegs(s) {
      s.box(0, 1.6, 0.05, 0.8, 0.07, 0.03, 'timber'); for (const x of [-0.3, 0, 0.3]) s.bar([x, 1.63, 0.03], [x, 1.66, -0.07], 0.022, 'timber');
      s.turn(-0.3, 1.45, -0.05, [[0.2, 0], [0.1, 0.03], [0.08, 0.13], [0, 0.15]], 10, 'hay'); s.bar([0.3, 1.63, -0.05], [0.3, 1.25, -0.05], 0.014, 'hemp'); s.box(0.3, 0.98, -0.05, 0.24, 0.28, 0.09, 'leather');
    },
    /** Onions and herbs hung up to dry. The wall is at +z. */
    strings(s) {
      for (const [x, n, key] of [[-0.25, 5, 'terracotta'], [0, 6, 'hay'], [0.22, 4, 'terracotta']]) {
        s.bar([x, 1.95, 0], [x, 1.95 - n * 0.11, 0], 0.012, 'hemp');
        for (let i = 0; i < n; i++) s.turn(x + (i % 2 ? 0.03 : -0.03), 1.86 - i * 0.11, 0, [[0.01, 0], [0.045, 0.03], [0.012, 0.08]], 6, key === 'hay' ? 'woolGreen' : key);
      }
    },
  };

  /**
   * Of each thing: `y`, how high it hangs; `soft`: one can walk through it; `flame`: where the lamp on it burns; `walls`: where it goes, in this
   * order: far (across from the door), back, near (the wall with the door), front (under the window). Its size is measured. Not listed, it stands on the floor against any wall.
   */
  const HOW = {
    bed: { walls: ['back', 'far'], turned: true }, pallet: { walls: ['back', 'near', 'far'], soft: true }, table: { walls: ['far', 'near'], flame: [-0.24, 0.83, 0.06] }, board: { walls: ['far', 'near'], flame: [-0.26, 0.83, 0.08] },
    shelf: { y: 1.55, soft: true, walls: ['far', 'near', 'back'] }, cloak: { soft: true, walls: ['back', 'near', 'far'] }, washing: { soft: true, walls: ['back', 'near'] }, pegs: { soft: true, walls: ['near', 'back', 'far'] }, strings: { soft: true, walls: ['near', 'far', 'back'] },
    water: { walls: ['near', 'front', 'back'] }, bucket: { soft: true, walls: ['front', 'near', 'back'] }, chest_old: { walls: ['near', 'back', 'far'] }, brazier_old: { walls: ['back', 'near'] }, cracked: { soft: true }, urceus: { soft: true, walls: ['far', 'near', 'back'] },
    lampstand: { flame: [0, 1.42, 0] }, wall_tapestry: { y: 1.05, soft: true, walls: ['far', 'back', 'near'] }, wall_mirror: { y: 1.3, soft: true }, wall_panel: { y: 1.35, soft: true, walls: ['far', 'near', 'back'] }, wall_shrine: { y: 1.05, soft: true, walls: ['near', 'back', 'far'] },
    knucklebones: { soft: true }, baby_things: { soft: true }, dolls: { soft: true }, cushions: { soft: true }, basket: { soft: true }, folding_stool: { soft: true }, stool: { soft: true },
  };
  const SHAPE = { chest_old: 'chest', brazier_old: 'brazier' }; // those of this file that have the name of a prop

  /** What a room has besides the things of its tenant: `first` always, then of `more` as much as there is place for. */
  const SETS = {
    shabby: { first: [['bed', 'pallet'], ['table'], ['stool'], ['water']], more: ['cloak', 'cracked', 'brazier_old', 'urceus', 'shelf', 'chest_old', 'bucket', 'pallet', 'washing', 'strings', 'pegs', 'basket', 'sack', 'chamber_pot'], most: 6 },
    ordinary: { first: [['bed'], ['board', 'table'], ['stool', 'folding_stool'], ['water']], more: ['shelf', 'chest_old', 'cloak', 'pegs', 'bucket', 'strings', 'washing', 'cupboard', 'brazier_old', 'bench_wood', 'basket', 'chair', 'amphora_oil', 'urceus', 'wall_shrine', 'pallet', 'broom_buckets', 'hand_mill'], most: 7 },
    'well kept': { first: [['big_bed', 'bed'], ['board'], ['chair', 'folding_stool'], ['water']], more: ['chest', 'cupboard', 'lampstand', 'wall_tapestry', 'wall_panel', 'wall_mirror', 'basin_stand', 'brazier', 'wall_shrine', 'cushions', 'shelf', 'pegs', 'flower_pots', 'round_table', 'dressing_table', 'scroll_box'], most: 7 },
  };
  const PROP = { big_bed: 'bed' }; // props that have the name of a shape of this file
  /** The room of the record that says so (data/city/flats.js): what Martial and Juvenal name, all of it. */
  const POOR = ['bed', 'table', 'stool', 'water', 'shelf', 'chest_old', 'cloak', 'bucket', 'brazier_old', 'cracked', 'urceus'];
  const MOST = 2400; // triangles of the things in one room

  const drawn = (pen, name) => {
    if (SHAPES[SHAPE[name] || name] && !PROP[name]) SHAPES[SHAPE[name] || name](new Rome.propkit.Shaper(pen, { dusk: true }));
    else Rome.propkit.draw(pen, PROP[name] || name, '', { dusk: true });
  };

  const sizes = new Map();
  /** The box of a thing and its triangles, measured once; null if there is no such thing. */
  function size(name) {
    if (sizes.has(name)) return sizes.get(name);
    const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, tris: 0 }, mb = { mark: 0, emit() {}, tri(...p) { b.tris++; for (const q of p.slice(0, 3)) for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) { b[k + '0'] = Math.min(b[k + '0'], q[i]); b[k + '1'] = Math.max(b[k + '1'], q[i]); } }, raw(...p) { this.tri(...p); } };
    drawn(mb, name);
    const out = b.tris ? b : null;
    if (out) sizes.set(name, out); // a kit that is still to come is asked again
    return out;
  }

  /** What stands in the room of `flat`, and where: [{ name, u, y, d, turn, soft }], u and d of the flat. Found once. */
  function plan(flat) {
    if (flat.things) return flat.things;
    const { u0, u1, d0, d1, y, top, wide, deep } = flat.room, door = flat.door, r = Rome.blockfill.kit.rng(flat.seed), out = flat.things = [], taken = [];
    const S = SETS[flat.tier] || SETS.ordinary, own = tenantOf(flat);
    /** A box of the room that is taken: across, behind the front, and up. */
    const take = (a0, a1, b0, b1, y0 = 0, y1 = 9) => taken.push([a0, a1, b0, b1, y0, y1]);
    // the way in, the door that stands open, and a way to the window
    const seen = flat.windows.filter((w) => w.u0 > u0 && w.u1 < u1), open = seen.find((w) => !w.shut) || seen[0], um = open ? (open.u0 + open.u1) / 2 - u0 : wide / 2, dm = (door.d0 + door.d1) / 2 - d0, half = 0.4;
    take(0, 0.95, door.d0 - d0 - 0.08, door.d1 - d0 + 0.08);
    const leaf = flat.high ? door.d1 - d0 : door.d0 - d0 - 0.8;
    take(0, 0.1, leaf, leaf + 0.82);
    const col = flat.high ? um : Math.max(0.55, Math.min(um, wide - 1.35)), across = flat.high ? dm : 0.62;
    take(Math.min(0.5, um) - half, um + half, across - half, across + half);
    if (flat.high) take(um - half, um + half, 0.25, dm + half);
    else { take(col - half, col + half, across, dm + half); take(0, col + half, dm - half, dm + half); take(Math.min(col, um) - half, Math.max(col, um) + half, across - half, across + half); }
    for (const w of seen) take(w.u0 - u0 - 0.05, w.u1 - u0 + 0.05, 0, 0.3, w.y0 - y - 0.05, w.y1 - y);
    let tris = 0;

    const put = (name) => {
      const b = size(name), how = HOW[name] || {};
      if (!b || tris + b.tris > MOST) return false;
      const lift = how.y || 0, w = b.x1 - b.x0, y0 = lift + b.y0, y1 = lift + b.y1, thick = b.z1 - b.z0;
      if (y1 > top - y - 0.1) return false;
      for (const wall of how.walls || ['far', 'back', 'near', 'front']) {
        const along = wall === 'far' || wall === 'near' ? deep : wide, from = 0.06 + r() * 0.1, last = along - w - 0.06, back = r() < 0.5;
        for (let a = from; a <= last; a += 0.12) {
          const p = back ? last - a + from : a;
          const box = wall === 'far' ? [wide - thick - 0.03, wide - 0.03, p, p + w] : wall === 'near' ? [0.03, thick + 0.03, p, p + w] : wall === 'back' ? [p, p + w, deep - thick - 0.03, deep - 0.03] : [p, p + w, 0.03, thick + 0.03];
          if (taken.some((q) => box[0] < q[1] && box[1] > q[0] && box[2] < q[3] && box[3] > q[2] && y0 < q[5] && y1 > q[4])) continue;
          take(...box, y0, y1);
          // where the origin of the thing comes to lie: its back (+z) is to the wall, or its front if it is `turned`
          const flip = how.turned ? Math.PI : 0, turn = { far: -Math.PI / 2, near: Math.PI / 2, back: 0, front: Math.PI }[wall] + flip, c = Math.cos(turn), n = Math.sin(turn), xm = (b.x0 + b.x1) / 2, zm = (b.z0 + b.z1) / 2;
          out.push({ name, u: u0 + (box[0] + box[1]) / 2 - (xm * c - zm * n), d: d0 + (box[2] + box[3]) / 2 - (xm * n + zm * c), y: y + lift, turn, soft: !!how.soft, flame: how.flame });
          tris += b.tris;
          return true;
        }
      }
      return false;
    };

    if (flat.rec) { POOR.forEach(put); return out; }
    const pick = (l) => l[Math.floor(r() * l.length)];
    S.first.slice(0, 2).forEach((l) => put(pick(l)) || l.some(put));
    for (const name of (own && own.things) || []) put(name);
    S.first.slice(2).forEach((l) => put(pick(l)));
    const more = S.more.slice(), many = Math.min(S.most, 2 + Math.round((wide * deep) / 4));
    for (let n = 0; n < many && more.length;) if (put(more.splice(Math.floor(r() * more.length), 1)[0])) n++;
    return out;
  }

  /** Who lives there: a record of `tenants` (data/city/flats.js), or null if nobody is in. */
  function tenantOf(flat) {
    if (flat.rec) return flat.rec.tenant;
    const l = (Rome.data.get('tenants') || []).filter((t) => t.tiers.includes(flat.tier));
    return l.length ? l[(flat.seed >>> 8) % l.length] : null;
  }

  /** Draws the things into the Sink, one a step. */
  function* furnish(E, flat) {
    for (const t of plan(flat)) {
      E.solid = !t.soft;
      drawn(new Pen(E, flat, t.u, t.y, t.d, t.turn), t.name);
      yield;
    }
    E.solid = true;
  }

  /** Where the tenant stands, [u, d], and the flame of the lamp, a world point, or null. */
  function spots(flat) {
    const { u0, d0, wide, deep } = flat.room, lamp = plan(flat).find((t) => t.flame), solid = plan(flat).filter((t) => !t.soft).map((t) => { const b = size(t.name), c = Math.abs(Math.cos(t.turn)), n = Math.abs(Math.sin(t.turn)), pen = new Pen(null, flat, t.u, 0, t.d, t.turn), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; return [pen.u + x * pen.c - z * pen.n, pen.d + x * pen.n + z * pen.c, ((b.x1 - b.x0) * c + (b.z1 - b.z0) * n) / 2 + 0.25, ((b.x1 - b.x0) * n + (b.z1 - b.z0) * c) / 2 + 0.25]; });
    const dm = (flat.door.d0 + flat.door.d1) / 2;
    let best = null; // the free place nearest to a point well inside, away from the door
    for (let u = u0 + 0.35; u <= u0 + wide - 0.3; u += 0.15) for (let d = d0 + 0.5; d <= d0 + deep - 0.3; d += 0.15) {
      if (solid.some((q) => Math.abs(u - q[0]) < q[2] && Math.abs(d - q[1]) < q[3]) || Math.hypot(u - flat.end, d - dm) < 1.5) continue;
      const far = Math.hypot(u - u0 - wide * 0.62, d - d0 - deep * 0.55);
      if (!best || far < best[2]) best = [u, d, far];
    }
    return { tenant: best || [u0 + wide / 2, d0 + deep / 2], flame: lamp ? new Pen(null, flat, lamp.u, lamp.y, lamp.d, lamp.turn).at(lamp.flame) : null };
  }

  Object.assign(Rome.flatkit, { plan, furnish, spots, tenantOf });
})(window.Rome);
