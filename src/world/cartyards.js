/**
 * Staging yards of the cart roads (world/carts.js): the ground and buildings that make a parking area read as a
 * designated place. Each yard, on the side of its road with free ground, has
 *
 *   surface     a packed-earth floor laid on the ground, 42 m along the road and 15.5 m deep
 *   fence       posts and two rails along the road side (a 6 m gate gap) and across both ends
 *   stabulum    a long stable behind the rows with a door every 5 m, a hay stack beside it, and three water troughs
 *   caupona     a two-storey inn at the end of the stable, for carters and drivers: a wine counter under a pent roof,
 *               a door, a hanging sign, lamps after dark, shuttered and latticed windows upstairs
 *   office      a small hut at the gate for the carter's clerk, who booked the carts in and out
 *
 * Sizes are estimates (grade D). A derived source (plan/derived.js), so the buildings are drawn in
 * their chunk, block the way, can be aimed at, and publish their ground as occupancy shapes: the farms, trees and
 * shrubs, indexed after it, keep off. The frames come from carts.js (`yardDefs`), so a yard moves with its road. A
 * The doors of a stable are dealt out by a seed: open on a stall, half-doors with a mule looking out, ajar or shut. The
 * openings are holes with depth near the camera (the wall and room helpers of blocks.js, the plank doors and lamps of
 * shoplife.js, the shutters and lattices of kit K09); beyond, `plain` pieces draw the same walls with flat ones. A
 * building whose ground is partly taken (a street, a house, an aqueduct) is left out, and so is that part of the floor.
 */
(function (Rome) {
  'use strict';

  const LIFT = 0.09; // m, the floor above the drawn ground
  const UP = [0, 1, 0];
  const WORDS = {
    ground: ['Cart yard', 'open space', 'Packed earth beside the road where carts and wagons wait for the hour they may enter the city.'],
    stabulum: ['Stabulum', 'building', 'A stable for the oxen, mules and horses of the carts waiting outside the city.'],
    caupona: ['Caupona', 'building', 'An inn for carters and drivers at the edge of the city.'],
    office: ["Carter's office", 'building', 'The hut of the clerk who booked the carts in and out of the yard.'],
  };

  /** Collects the triangles of one yard's parts, by part and chunk. Points are (u, w, y) of the yard's frame. */
  class Sink {
    constructor(plan, id, map) { this.plan = plan; this.id = id; this.map = map; this.pieces = new Map(); }

    /**
     * Starts a part; its triangles go to the chunk of (u, w), so one building is drawn whole. `at`: 'small' for near detail
     * only, 'plain' for what stands in for it beyond.
     */
    part(name, u, w, at) {
      const [x, z] = this.map(u, w), col = this.plan.chunkCol(x), row = this.plan.chunkRow(z);
      const id = this.id + '-' + name + (at ? '-' + at : '') + '@' + col + ',' + row;
      if (!this.pieces.has(id)) this.pieces.set(id, { id, name, small: at === 'small', plain: at === 'plain', col, row, record: { id }, items: [], sig: 7 });
      this.to = this.pieces.get(id);
      this.solid = true;
      this.mark = 0;
    }

    /** Triangles in plan coordinates, as the helpers of blocks.js and shoplife.js draw them. */
    tri(a, b, c, n, k) {
      const it = { v: [a, b, c], n, k };
      if (this.solid) it.solid = true;
      if (this.mark) it.mark = this.mark;
      this.to.items.push(it);
      this.to.sig = (Math.imul(this.to.sig, 31) + Math.round((a[0] + b[1] * 3 + c[2] * 7) * 10)) | 0;
    }
    quad(a, b, c, d, n, k) { this.tri(a, b, c, n, k); this.tri(a, c, d, n, k); }
    /** A kit part at point `o` of the wall face F, scaled by `s` [along, out, up]; `swap` changes its colours. */
    model(model, part, F, o, s, swap) { this.to.items.push({ model, part, o, ax: F.e, ay: F.o, s, swap }); }

    /** The wall from (a) to (b), looking towards `out`, as a face of blocks.js; `F.at(u, w)` is a frame point's x along it. */
    wall(a, b, out, floor) {
      const z = this.map(0, 0), m = this.map(out[0], out[1]);
      const F = Rome.blockfill.kit.faceOf(this.map(a[0], a[1]), this.map(b[0], b[1]), [m[0] - z[0], m[1] - z[1]], floor);
      F.at = (u, w) => { const p = this.map(u, w); return (p[0] - F.S[0]) * F.e[0] + (p[1] - F.S[1]) * F.e[1]; };
      return F;
    }

    p(q) { const m = this.map(q[0], q[1]); return [m[0], q[2], m[1]]; }

    /** A face through the points, looking towards `out` ([u, w, y] of the frame), whichever way they run. */
    face(points, k, out, solid) {
      const v = points.map((q) => this.p(q)), o = this.map(0, 0), m = this.map(out[0], out[1]);
      const n = [m[0] - o[0], out[2], m[1] - o[1]], t = this.to;
      for (let i = 1; i + 1 < v.length; i++) {
        const it = { v: [v[0], v[i], v[i + 1]], n, k };
        if (solid) it.solid = true;
        t.items.push(it);
      }
      for (const c of v) t.sig = (Math.imul(t.sig, 31) + Math.round(c[0] * 10) * 7 + Math.round(c[1] * 10) * 3 + Math.round(c[2] * 10) * 13) | 0;
    }

    /** A lamp burning after dark at `p` (plan coordinates), near detail only. */
    lamp(p) { this.to.lamps = (this.to.lamps || []).concat([p]); }

    /** The four sides of a box, and its top unless `open`. */
    box(u0, u1, w0, w1, y0, y1, k, solid, open) {
      this.face([[u0, w0, y0], [u1, w0, y0], [u1, w0, y1], [u0, w0, y1]], k, [0, -1, 0], solid);
      this.face([[u0, w1, y0], [u1, w1, y0], [u1, w1, y1], [u0, w1, y1]], k, [0, 1, 0], solid);
      this.face([[u0, w0, y0], [u0, w1, y0], [u0, w1, y1], [u0, w0, y1]], k, [-1, 0, 0], solid);
      this.face([[u1, w0, y0], [u1, w1, y0], [u1, w1, y1], [u1, w0, y1]], k, [1, 0, 0], solid);
      if (!open) this.face([[u0, w0, y1], [u1, w0, y1], [u1, w1, y1], [u0, w1, y1]], k, [0, 0, 1], solid);
    }

    /** Gables above the eaves at `ye` and a roof with its ridge along u, `rise` high and overhanging by `o`; with `y0`, walls from there too. */
    house([u0, u1, w0, w1], y0, ye, rise, o, wall, roof) {
      const wm = (w0 + w1) / 2, yr = ye + rise, slope = rise / (wm - w0), T = 0.12;
      if (y0 !== null) this.box(u0, u1, w0, w1, y0, ye, wall, true, true);
      for (const [u, s] of [[u0, -1], [u1, 1]]) this.face([[u, w0, ye], [u, w1, ye], [u, wm, yr]], wall, [s, 0, 0], true);
      for (const [w, s] of [[w0, -1], [w1, 1]]) {
        const a = [u0 - o, w + s * o, ye - o * slope], b = [u1 + o, w + s * o, ye - o * slope], c = [u1 + o, wm, yr], d = [u0 - o, wm, yr];
        const up = (q) => [q[0], q[1], q[2] + T];
        this.face([up(a), up(b), up(c), up(d)], roof, [0, s * slope, 1], true);
        this.face([a, b, c, d], roof, [0, -s * slope, -1], false); // the underside of the eaves
        this.face([a, b, up(b), up(a)], roof, [0, s, 0], false);
        this.face([a, d, up(d), up(a)], roof, [-1, 0, 0], false);
        this.face([b, c, up(c), up(b)], roof, [1, 0, 0], false);
      }
    }
  }

  // ------------------------------------------------------------------ doors and windows
  const REVEAL = 0.25; // as in blocks.js
  const WOOD = [['timber', 'wood_weathered'], ['wood_weathered', 'timber']];
  const SHUTTERS = [null, { timber: 'wood_weathered' }, { timber: 'painted_red_faded' }, { timber: 'painted_blue' }];
  const K09 = 'K09_insula';

  /** A mule or ox in a stall, looking out: its breast at depth `v`, standing on `y`. `head`: only what shows over a half-door. */
  function animal(S, c, u, v, y, key, head) {
    const box = (a, b, d, e, f, g, k, s) => Rome.shoplife.box(S, c, u + a, u + b, v + d, v + e, y + f, y + g, k, s);
    S.solid = false;
    box(-0.27, 0.27, head ? -0.9 : -1.6, 0, 0.75, 1.4, key, 'flrt');
    box(-0.12, 0.12, -0.15, 0.2, 1.25, 1.85, key, 'fblrt');
    box(-0.11, 0.11, 0.1, 0.62, 1.55, 1.85, key, 'fblrt');
    box(-0.12, 0.12, 0.55, 0.68, 1.53, 1.75, 'cartIron', 'flrt');
    for (const s of [-0.09, 0.09]) box(s - 0.025, s + 0.025, 0.08, 0.14, 1.85, 2.08, key, 'fblr');
    if (!head) for (const s of [-0.2, 0.2]) for (const d of [-0.12, -1.5]) box(s - 0.06, s + 0.06, d - 0.06, d + 0.06, 0, 0.75, 'cartIron', 'fblr');
    S.solid = true;
  }

  /**
   * Draws the walls of the yard's buildings: each stretch of wall twice, near with its opening as a hole and what
   * hangs in it, and `plain` with a flat patch in its place.
   */
  function masonry(S, name, u, w, h) {
    const K = Rome.blockfill.kit, SL = Rome.shoplife;
    const near = () => S.part(name, u, w, 'small'), plain = () => S.part(name, u, w, 'plain');
    const solidWall = (F, x0, x1, y0, y1, key, bands) => {
      const m = Math.min(y1, Math.max(y0, F.floorY + 2.5));
      for (const part of [near, plain]) { part(); K.panel(S, F, x0, x1, y0, m, key, null, bands); K.panel(S, F, x0, x1, m, y1, key, null, bands); }
    };
    /** The stretch x0..x1, y0..y1 of F with the hole `o` { x0, x1, y0, y1 }; far off it is a flat patch of `patch`. */
    const pierced = (F, x0, x1, y0, y1, key, o, patch, bands) => {
      plain();
      K.panel(S, F, x0, x1, y0, y1, key, null, bands, { x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1, key: patch });
      near();
      K.panel(S, F, x0, x1, y0, y1, key, [o], bands);
    };
    /** Ground heights along a doorway and the room behind it: { lo, sill, room }: is the ground level enough for a room? */
    const levels = (F, x0, x1, deep) => {
      let lo = Infinity, hi = -Infinity, back = -Infinity;
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
        const p = F.P(x0 + ((x1 - x0) * i) / 4, 0, (-deep * j) / 4), y = h(p[0], p[2]);
        if (!j) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
        back = Math.max(back, y);
      }
      const room = back - lo < 0.5;
      return { lo, sill: (room ? back : hi) + 0.06, room };
    };
    /** A hole's jambs, its threshold down to the ground, and the room (or the dark) behind it. */
    const doorway = (F, o, g, rx0, rx1, deep, mark, wall, floor) => {
      const c = SL.faceCtx(F);
      o.noSill = true;
      K.reveal(S, F, o, wall, g.room, REVEAL);
      SL.box(S, c, o.x0 - 0.12, o.x1 + 0.12, -REVEAL, 0.22, g.lo - 0.3, o.y0, 'travertine', 'flrt');
      if (g.room) { S.mark = mark; K.room(S, F, o, rx0, rx1, o.y0, o.y1 + 0.25, deep, floor, wall === 'plaster_cream' ? 'plaster_soot' : wall); S.mark = 0; }
      return c;
    };
    /** A window with its sill and one of: open, shut, hanging, lattice. */
    const windowIn = (F, x0, x1, y0, y1, key, o, kind, swap) => {
      pierced(F, x0, x1, y0, y1, key, o, 'shadow');
      K.reveal(S, F, o, key, false);
      const L = o.x1 - o.x0, H = o.y1 - o.y0;
      S.model(K09, 'win_sill', F, F.P(o.x0 - 0.1, o.y0 - 0.05, 0), [(L + 0.2) / 1.1, 1, 1], null);
      if (kind === 'lattice') S.model(K09, 'win_lattice', F, F.P(o.x0, o.y0, -0.05), [L / 0.6, 1, H / 0.8], swap);
      else if (kind === 'shut') S.model(K09, 'win_shutters_shut', F, F.P(o.x0, o.y0, -0.04), [L / 0.9, 1, H / 1.3], swap);
      else if (kind === 'hanging') S.model(K09, 'win_shutter_hanging', F, F.P(o.x0, o.y0, 0), [L / 0.9, 1, H / 1.3], swap);
      else if (kind === 'open') S.model(K09, 'win_shutters_open', F, F.P(o.x0, o.y0, 0), [L / 0.9, 1, H / 1.3], swap);
    };
    return { near, plain, solidWall, pierced, levels, doorway, windowIn, SL, K };
  }

  /** The stable's walls: five doors to the yard, each its own, and vents high in the back. */
  function stableWalls(S, r, y0, ye, h, rnd, key) {
    const [u0, u1, w0, w1] = r, B = masonry(S, 'stabulum', 28, 22, h), { SL } = B;
    const mid = (a, b) => (h.at(a[0], a[1]) + h.at(b[0], b[1])) / 2;
    const F = S.wall([u0, w0], [u1, w0], [0, -1], mid([u0, w0], [u1, w0])), n = 5, bw = F.L / n;
    // one of each at least, in an order of the yard's own
    const deal = ['open', 'half', 'ajar', 'shut', rnd() < 0.5 ? 'half' : 'open'].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    let mules = 0;
    for (let i = 0; i < n; i++) {
      const kind = deal[i], xm = (i + 0.5) * bw, hw = kind === 'half' ? 0.75 : 1.1, keys = WOOD[rnd() < 0.5 ? 0 : 1];
      const g = B.levels(F, xm - bw / 2 + 0.2, xm + bw / 2 - 0.2, 4.2);
      const o = { x0: xm - hw, x1: xm + hw, y0: g.sill, y1: g.sill + (kind === 'half' ? 2.2 : 2.4) };
      B.pierced(F, i * bw, (i + 1) * bw, y0, ye, key, o, kind === 'shut' ? 'timber' : 'shadow');
      const shut = kind === 'shut', c = B.doorway(F, o, shut ? { lo: g.lo, room: false } : g, xm - bw / 2 + 0.15, xm + bw / 2 - 0.15, 4, SL.MARK.room, key, 'trampled');
      SL.surround(S, c, o.x0, o.x1, o.y0, o.y1, 'timber', 0.06);
      const half = (a, b, lo, hi) => SL.leaf(S, c, a, b, -0.14, -0.08, lo, hi, keys, 'f');
      if (shut) { half(o.x0, xm - 0.01, o.y0, o.y1); half(xm + 0.01, o.x1, o.y0, o.y1); SL.box(S, c, xm - 0.5, xm + 0.5, -0.045, 0.03, o.y0 + 1.1, o.y0 + 1.24, 'timber', 'flrt'); } // barred
      else if (kind === 'half') {
        half(o.x0, o.x1, o.y0, o.y0 + 1.2);
        const left = rnd() < 0.5;
        SL.swungLeaf(S, c, left ? o.x0 : o.x1, left ? 1 : -1, 2 * hw, o.y0 + 1.22, o.y1 - 0.02, 155 + rnd() * 18, keys);
      } else {
        const side = rnd() < 0.5;
        if (kind === 'ajar') { if (side) half(o.x0, xm, o.y0, o.y1); else half(xm, o.x1, o.y0, o.y1); }
        if (kind === 'open' || !side) SL.swungLeaf(S, c, o.x0, 1, hw, o.y0 + 0.02, o.y1 - 0.02, kind === 'ajar' ? 65 : 150 + rnd() * 22, keys);
        if (kind === 'open' || side) SL.swungLeaf(S, c, o.x1, -1, hw, o.y0 + 0.02, o.y1 - 0.02, kind === 'ajar' ? 65 : 150 + rnd() * 22, keys);
      }
      if (!g.room || shut) continue;
      // the stall: a manger of hay along the back, straw on the floor, and in some an animal
      SL.box(S, c, xm - 1.5, xm + 1.5, -4.2, -3.7, o.y0, o.y0 + 0.75, 'timber', 'flr');
      SL.box(S, c, xm - 1.45, xm + 1.45, -4.2, -3.75, o.y0 + 0.75, o.y0 + 0.95, 'hay', 'flrt');
      SL.box(S, c, xm - 1.6, xm + 0.9, -3.4, -1.4, o.y0, o.y0 + 0.05, 'hay', 'flrt');
      const coat = ['muleBay', 'oxHide', 'muleGrey'][Math.floor(rnd() * 3)];
      if (kind === 'half') animal(S, c, xm + (rnd() - 0.5) * 0.5, -0.35, o.y0, coat, true);
      else if (kind === 'open' && !mules++) animal(S, c, xm + 0.5, -1.3, o.y0, coat, false);
    }
    const E1 = S.wall([u0, w0], [u0, w1], [-1, 0], mid([u0, w0], [u0, w1])), E2 = S.wall([u1, w0], [u1, w1], [1, 0], mid([u1, w0], [u1, w1]));
    B.solidWall(E1, 0, E1.L, y0, ye, key);
    B.solidWall(E2, 0, E2.L, y0, ye, key);
    const R = S.wall([u0, w1], [u1, w1], [0, 1], mid([u0, w1], [u1, w1])), m = 4, rw = R.L / m;
    for (let i = 0; i < m; i++) {
      const xm = (i + 0.5) * rw, o = { x0: xm - 0.35, x1: xm + 0.35, y0: ye - 1.1, y1: ye - 0.55 };
      B.windowIn(R, i * rw, (i + 1) * rw, y0, ye, key, o, 'lattice', null);
    }
  }

  /** The inn's walls: a wine counter under a pent roof, the door and a latticed window below; bedrooms above. */
  function innWalls(S, r, y0, floor, ye, h, rnd, key) {
    const [u0, u1, w0, w1] = r, B = masonry(S, 'caupona', 46, 23, h), { SL } = B, first = floor + 3.2;
    const swap = SHUTTERS[Math.floor(rnd() * SHUTTERS.length)], dado = rnd() < 0.6 ? 'painted_red_faded' : 'stucco_ochre', keys = WOOD[rnd() < 0.5 ? 0 : 1];
    const F = S.wall([u0, w0], [u1, w0], [0, -1], (h.at(u0, w0) + h.at(u1, w0)) / 2);
    const bands = [[F.floorY - 2, F.floorY + 1.05, dado]];
    const span = (a, b) => { const p = F.at(a, w0), q = F.at(b, w0); return [Math.min(p, q), Math.max(p, q)]; };
    // the counter
    {
      const [x0, x1] = span(u0, u0 + 4.2), xm = (x0 + x1) / 2, g = B.levels(F, x0 + 0.2, x1 - 0.2, 4), o = { x0: xm - 1.3, x1: xm + 1.3, y0: g.sill, y1: g.sill + 2.35 };
      B.pierced(F, x0, x1, y0, first, key, o, 'shadow', bands);
      const c = B.doorway(F, o, g, x0 + 0.3, x1 - 0.15, 4, SL.MARK.lit, key, 'cocciopesto'), y = o.y0;
      SL.surround(S, c, o.x0, o.x1, o.y0, o.y1, 'timber', 0.05);
      SL.box(S, c, o.x0, o.x1 - 0.85, -0.2, 0.4, g.lo - 0.2, y + 0.95, dado, 'fblr');
      SL.box(S, c, o.x0 - 0.05, o.x1 - 0.8, -0.25, 0.46, y + 0.95, y + 1.02, 'travertine', 'fblrt');
      S.solid = false;
      for (let i = 0; i < 3; i++) SL.box(S, c, o.x0 + 0.2 + i * 0.5, o.x0 + 0.5 + i * 0.5, -0.05, 0.25, y + 1.02, y + 1.03, 'basalt_dark', 't'); // the mouths of the jars sunk in it
      SL.box(S, c, o.x1 - 0.98, o.x1 - 0.86, 0.1, 0.22, y + 1.02, y + 1.28, 'terracotta', 'fblrt');
      if (g.room) for (const s of [1.25, 1.75]) { // shelves of cups and jugs
        S.mark = SL.MARK.lit;
        SL.box(S, c, x0 + 0.6, x1 - 0.5, -4.22, -3.95, y + s, y + s + 0.05, 'timber', 'ft');
        for (let i = 0; i < 5; i++) SL.box(S, c, x0 + 0.75 + i * 0.55, x0 + 0.92 + i * 0.55, -4.15, -4.0, y + s + 0.05, y + s + 0.2 + (i % 2) * 0.09, 'terracotta', 'flrt');
        S.mark = 0;
      }
      SL.lamps(S, c, o.x0, o.x1, -0.5, y + 1.8, o.y1 + 0.1);
      // the pent roof on two posts
      const a = x0 + 0.35, b = x1 - 0.1, top = o.y1 + 0.62, low = o.y1 + 0.12, out = 1.6;
      S.quad(c.P(a, 0, top), c.P(b, 0, top), c.P(b, out, low), c.P(a, out, low), [c.Y[0] * 0.3, 1, c.Y[2] * 0.3], 'tile_weathered');
      S.quad(c.P(a, 0, top - 0.1), c.P(b, 0, top - 0.1), c.P(b, out, low - 0.1), c.P(a, out, low - 0.1), [-c.Y[0] * 0.3, -1, -c.Y[2] * 0.3], 'timber');
      S.quad(c.P(a, out, low - 0.1), c.P(b, out, low - 0.1), c.P(b, out, low), c.P(a, out, low), c.Y, 'tile_weathered');
      for (const [x, d] of [[a, c.nX], [b, c.X]]) S.quad(c.P(x, 0, top - 0.1), c.P(x, 0, top), c.P(x, out, low), c.P(x, out, low - 0.1), d, 'tile_weathered');
      S.solid = true;
      for (const x of [a + 0.12, b - 0.12]) { const p = c.P(x, out - 0.15, 0); SL.box(S, c, x - 0.06, x + 0.06, out - 0.21, out - 0.09, h(p[0], p[2]) - 0.2, low - 0.06, 'timber', 'fblr'); }
    }
    // the door, one leaf back against the wall, and the sign beside it
    {
      const [x0, x1] = span(u0 + 4.2, u0 + 8.4), xm = (x0 + x1) / 2, g = B.levels(F, x0 + 0.2, x1 - 0.2, 4), o = { x0: xm - 0.8, x1: xm + 0.8, y0: g.sill, y1: g.sill + 2.35 };
      B.pierced(F, x0, x1, y0, first, key, o, 'shadow', bands);
      const c = B.doorway(F, o, g, x0 + 0.15, x1 - 0.15, 4, SL.MARK.lit, key, 'cocciopesto'), left = rnd() < 0.5;
      SL.surround(S, c, o.x0, o.x1, o.y0, o.y1, 'timber', 0.07);
      SL.swungLeaf(S, c, o.x0, 1, 0.8, o.y0 + 0.02, o.y1 - 0.02, left ? 160 : 95, keys);
      SL.swungLeaf(S, c, o.x1, -1, 0.8, o.y0 + 0.02, o.y1 - 0.02, left ? 95 : 160, keys);
      if (g.room) { // a table and two stools
        S.mark = SL.MARK.lit;
        SL.box(S, c, xm - 0.6, xm + 0.6, -3.1, -2.4, o.y0 + 0.7, o.y0 + 0.77, 'timber', 'fblrt');
        SL.box(S, c, xm - 0.08, xm + 0.08, -2.83, -2.67, o.y0, o.y0 + 0.7, 'timber', 'fblr');
        for (const s of [-1, 1]) SL.box(S, c, xm + s * 0.95 - 0.17, xm + s * 0.95 + 0.17, -2.92, -2.58, o.y0, o.y0 + 0.45, 'wood_weathered', 'fblrt');
        S.mark = 0;
      }
      SL.lamps(S, c, o.x0, o.x1, -0.6, o.y0 + 1.95, o.y1 + 0.2);
      const x = F.at(u0 + 8.2, w0), y = o.y0 + 2.2;
      S.solid = false;
      SL.box(S, c, xm - 0.02, xm + 0.02, 0, 0.36, o.y1 + 0.3, o.y1 + 0.34, 'cartIron', 'flrt'); // a bracket over the door, its lamp for carters who come in by night
      S.lamp(c.P(xm, 0.3, o.y1 + 0.38).slice(0, 3));
      SL.box(S, c, x - 0.03, x + 0.03, 0, 1.15, y + 0.72, y + 0.78, 'cartIron', 'fblrt');
      SL.box(S, c, x - 0.03, x + 0.03, 0.25, 1.05, y, y + 0.66, dado === 'stucco_ochre' ? 'painted_red' : 'stucco_ochre', 'fblrt');
      for (const [d, dir] of [[-0.04, c.nX], [0.04, c.X]]) { // a wine jar on both faces: foot, belly, neck and lip
        const ring = [[0.03, 0.06], [0.16, 0.32], [0.14, 0.42], [0.05, 0.48], [0.05, 0.55], [0.09, 0.6]], q = (v, e) => c.P(x + d, 0.65 + v, y + e);
        for (let i = 0; i + 1 < ring.length; i++) S.quad(q(-ring[i][0], ring[i][1]), q(ring[i][0], ring[i][1]), q(ring[i + 1][0], ring[i + 1][1]), q(-ring[i + 1][0], ring[i + 1][1]), dir, dado === 'stucco_ochre' ? 'stucco_white' : 'painted_red');
      }
      S.solid = true;
    }
    // a small latticed window with a bench under it
    {
      const [x0, x1] = span(u0 + 8.4, u1), xm = (x0 + x1) / 2, y = Math.max(h.at(u0 + 8.4, w0), h.at(u1, w0)), o = { x0: xm - 0.4, x1: xm + 0.4, y0: y + 1.45, y1: y + 2.35 };
      B.pierced(F, x0, x1, y0, first, key, o, 'shadow', bands);
      B.K.reveal(S, F, o, key, false);
      S.model(K09, 'win_sill', F, F.P(o.x0 - 0.1, o.y0 - 0.05, 0), [1 / 1.1, 1, 1], null);
      S.model(K09, 'win_lattice', F, F.P(o.x0, o.y0, -0.05), [0.8 / 0.6, 1, 0.9 / 0.8], swap);
      S.model('K19_street_clutter', 'bench_0200', F, F.P(xm, y, 0), [1, 1, 1], null);
    }
    // the bedrooms: shutters open, shut, off a hinge, or a lattice
    const kinds = ['open', 'shut', rnd() < 0.5 ? 'hanging' : 'open', 'lattice'].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map((e) => e[1]), n = 4, bw = F.L / n;
    let planted = false;
    for (let i = 0; i < n; i++) {
      const xm = (i + 0.5) * bw, o = { x0: xm - 0.45, x1: xm + 0.45, y0: first + 0.85, y1: first + 2.15 };
      B.windowIn(F, i * bw, (i + 1) * bw, first, ye, key, o, kinds[i], swap);
      if (kinds[i] === 'open' && !planted) { planted = true; S.model('K09b_insula_life', 'planter', F, F.P(xm - 0.45, o.y0, 0.05), [1, 1, 1], null); }
    }
    // the ends and the back
    const plainWall = (a, b, out, count) => {
      const G = S.wall(a, b, out, (h.at(a[0], a[1]) + h.at(b[0], b[1])) / 2), gw = G.L / Math.max(1, count);
      B.solidWall(G, 0, G.L, y0, count ? first : ye, key, [[G.floorY - 2, G.floorY + 1.05, dado]]);
      for (let i = 0; i < count; i++) { const xm = (i + 0.5) * gw; B.windowIn(G, i * gw, (i + 1) * gw, first, ye, key, { x0: xm - 0.45, x1: xm + 0.45, y0: first + 0.85, y1: first + 2.15 }, ['shut', 'open', 'lattice'][Math.floor(rnd() * 3)], swap); }
    };
    plainWall([u0, w0], [u0, w1], [-1, 0], 0);
    plainWall([u1, w0], [u1, w1], [1, 0], 2);
    plainWall([u0, w1], [u1, w1], [0, 1], 3);
  }

  /** The office's walls: a door ajar to the yard, a window with a lattice to the road. */
  function officeWalls(S, r, y0, ye, h, rnd, key) {
    const [u0, u1, w0, w1] = r, B = masonry(S, 'office', 6.5, 5.5, h), { SL } = B, keys = WOOD[rnd() < 0.5 ? 0 : 1];
    const mid = (a, b) => (h.at(a[0], a[1]) + h.at(b[0], b[1])) / 2;
    const D = S.wall([u1, w0], [u1, w1], [1, 0], mid([u1, w0], [u1, w1])), xm = D.L / 2, g = B.levels(D, 0.3, D.L - 0.3, 3), o = { x0: xm - 0.5, x1: xm + 0.5, y0: g.sill, y1: g.sill + 2.05 };
    B.pierced(D, 0, D.L, y0, ye, key, o, 'shadow');
    const c = B.doorway(D, o, g, 0.35, D.L - 0.35, 3, SL.MARK.room, key, 'cocciopesto');
    SL.surround(S, c, o.x0, o.x1, o.y0, o.y1, 'timber', 0.05);
    SL.swungLeaf(S, c, o.x0, 1, 1, o.y0 + 0.02, o.y1 - 0.02, 110, keys);
    if (g.room) { // the clerk's desk
      SL.box(S, c, xm - 0.7, xm + 0.7, -2.7, -2.1, o.y0 + 0.68, o.y0 + 0.75, 'timber', 'fblrt');
      SL.box(S, c, xm - 0.65, xm + 0.65, -2.65, -2.15, o.y0, o.y0 + 0.68, 'wood_weathered', 'flr');
      SL.box(S, c, xm - 0.3, xm + 0.1, -2.5, -2.25, o.y0 + 0.75, o.y0 + 0.78, 'stucco_white', 'flrt');
    }
    const W = S.wall([u0, w0], [u1, w0], [0, -1], mid([u0, w0], [u1, w0])), x = W.L / 2, y = Math.max(h.at(u0, w0), h.at(u1, w0)) + 1.15;
    B.windowIn(W, 0, W.L, y0, ye, key, { x0: x - 0.45, x1: x + 0.45, y0: y, y1: y + 1 }, 'open', SHUTTERS[Math.floor(rnd() * SHUTTERS.length)]);
    for (const [a, b, out] of [[[u0, w0], [u0, w1], [-1, 0]], [[u0, w1], [u1, w1], [0, 1]]]) { const G = S.wall(a, b, out, mid(a, b)); B.solidWall(G, 0, G.L, y0, ye, key); }
  }

  function drawYard(S, terrain, taken, shapes, rnd) {
    const PARTS = Rome.carts.YARD_PARTS, map = S.map;
    const h = (u, w) => { const m = map(u, w); return terrain.meshHeightAt(m[0], m[1]); };
    const plan = (x, z) => terrain.meshHeightAt(x, z); // the same from plan coordinates
    plan.at = h;
    const free = (u, w) => { const m = map(u, w); return !taken(m[0], m[1]); };
    const ring = ([u0, u1, w0, w1]) => [map(u0, w0), map(u1, w0), map(u1, w1), map(u0, w1)];
    /** The part's rectangle if its ground is free (tried every metre or less, `m` metres beyond the walls too), else null. */
    const clear = (r, m) => {
      const nu = Math.ceil(r[1] - r[0] + 2 * m), nw = Math.ceil(r[3] - r[2] + 2 * m);
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) if (!free(r[0] - m + ((r[1] - r[0] + 2 * m) * i) / nu, r[2] - m + ((r[3] - r[2] + 2 * m) * j) / nw)) return null;
      return r;
    };
    /** Lowest and highest ground under a rectangle. */
    const span = ([u0, u1, w0, w1]) => {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 3; j++) { const y = h(u0 + ((u1 - u0) * i) / 6, w0 + ((w1 - w0) * j) / 3); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      return [lo, hi];
    };
    const claim = (r, layer) => shapes.push({ kind: 'cartyards', record: null, ring: ring(r), cover: false, layer });

    // surface: cut along the ground's triangles, so no slope shows through it
    const [U0, U1, W0, W1] = PARTS.surface, nu = 14, nw = 5, du = (U1 - U0) / nu, dw = (W1 - W0) / nw;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) {
      const r = [U0 + i * du, U0 + (i + 1) * du, W0 + j * dw, W0 + (j + 1) * dw];
      if (!clear(r, 0)) continue;
      S.part('ground', (r[0] + r[1]) / 2, (r[2] + r[3]) / 2);
      for (const bit of terrain.drape(ring(r))) {
        const v = bit.map((q) => [q[0], terrain.meshHeightAt(q[0], q[1]) + LIFT, q[1]]);
        for (let k = 1; k + 1 < v.length; k++) S.to.items.push({ v: [v[0], v[k], v[k + 1]], n: UP, k: 'trampled' });
        S.to.sig = (Math.imul(S.to.sig, 31) + Math.round((v[0][0] + v[0][2] * 3 + v[0][1] * 7) * 10)) | 0;
      }
      claim(r, 'yard');
    }

    // fence: posts every 3 m, two rails; the road side with a gate gap, and both ends
    const post = (u, w) => { if (!free(u, w)) return; const g = h(u, w); S.part('ground', u, w, 'small'); S.box(u - 0.07, u + 0.07, w - 0.07, w + 0.07, g - 0.2, g + 1.15, 'timber', true); };
    const rail = (a, b) => {
      if (!free(a[0], a[1]) || !free(b[0], b[1])) return;
      const ga = h(a[0], a[1]), gb = h(b[0], b[1]), along = a[1] === b[1], t = 0.03;
      const q = (e, s, y) => (along ? [e[0], e[1] + s * t, y] : [e[0] + s * t, e[1], y]);
      S.part('ground', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'small');
      for (const y of [0.45, 0.9]) {
        for (const s of [-1, 1]) S.face([q(a, s, ga + y), q(b, s, gb + y), q(b, s, gb + y + 0.09), q(a, s, ga + y + 0.09)], 'timber', along ? [0, s, 0] : [s, 0, 0], true);
        S.face([q(a, -1, ga + y + 0.09), q(b, -1, gb + y + 0.09), q(b, 1, gb + y + 0.09), q(a, 1, ga + y + 0.09)], 'timber', [0, 0, 1]);
        S.face([q(a, -1, ga + y), q(b, -1, gb + y), q(b, 1, gb + y), q(a, 1, ga + y)], 'timber', [0, 0, -1]);
      }
    };
    const run = (list) => list.forEach((e, i) => { post(e[0], e[1]); if (i) rail(list[i - 1], e); });
    const line = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); };
    run(line([U0, W0], [14, W0]));
    run(line([20, W0], [U1, W0]));
    for (const u of [U0, U1]) run(line([u, W0], [u, W1]));

    // stabulum, with a hay stack beside it and troughs in front
    const st = clear(PARTS.stabulum, 0.6);
    if (st) {
      const [lo, hi] = span(st);
      S.part('stabulum', 28, 22);
      S.house(st, null, hi + 3.2, 1.6, 0.5, 'plaster_ochre_faded', 'tile_weathered');
      stableWalls(S, st, lo - 0.5, hi + 3.2, plan, rnd, 'plaster_ochre_faded');
      claim(st, 'building');
      const hay = clear([12, 15, 20, 22.5], 0.3);
      if (hay) {
        const [a, b] = span(hay);
        S.part('stabulum', 28, 22, 'small');
        S.house(hay, a - 0.2, b + 1.5, 0.9, 0.1, 'hay', 'hay');
        claim(hay, 'building');
      }
      S.part('ground', 28, 17.2, 'small');
      for (const u of [20, 28, 36]) {
        const r = clear([u - 1.5, u + 1.5, 16.9, 17.5], 0);
        if (!r) continue;
        const [a, b] = span(r), y = b + 0.6;
        S.box(r[0], r[1], r[2], r[3], a - 0.2, y, 'travertine', true);
        S.face([[r[0] + 0.12, r[2] + 0.12, y + 0.02], [r[1] - 0.12, r[2] + 0.12, y + 0.02], [r[1] - 0.12, r[3] - 0.12, y + 0.02], [r[0] + 0.12, r[3] - 0.12, y + 0.02]], 'water', [0, 0, 1]);
        claim(r, 'building');
      }
    }

    // caupona: two storeys, at the end of the stable
    const inn = clear(PARTS.caupona, 0.7);
    if (inn) {
      const [lo, hi] = span(inn);
      S.part('caupona', 46, 23);
      S.house(inn, null, hi + 6, 2.2, 0.6, 'plaster_cream', 'tile_dark');
      innWalls(S, inn, lo - 0.5, hi, hi + 6, plan, rnd, 'plaster_cream');
      claim(inn, 'building');
    }

    // the carter's office at the gate, its door towards the yard
    const of = clear(PARTS.office, 0.4);
    if (of) {
      const [lo, hi] = span(of);
      S.part('office', 6.5, 5.5);
      S.house(of, null, hi + 2.8, 1.1, 0.4, 'plaster_cream', 'tile_dark');
      officeWalls(S, of, lo - 0.5, hi + 2.8, plan, rnd, 'plaster_cream');
      claim(of, 'building');
    }
  }

  function index(plan, terrain) {
    const pieces = [], standins = new Map(), shapes = [];
    if (!Rome.carts || !Rome.occupancy) return { pieces, cover: [], standins, shapes };
    const defs = Rome.carts.yardDefs(plan, terrain), taken = plan._carts.taken || Rome.carts.groundTaken(plan);
    defs.forEach((def, n) => {
      const S = new Sink(plan, 'cartyard-' + n, Rome.carts.yardMap(def));
      const K = Rome.blockfill.kit;
      drawYard(S, terrain, taken, shapes, K.rng(K.h2(Math.round(def.base[0]), Math.round(def.base[1]), 39)));
      for (const p of S.pieces.values()) {
        const [title, category, words] = WORDS[p.name];
        pieces.push(p);
        standins.set(p.id, { id: p.id, kind: 'cartyards', title, category, grade: 'D', sourceIds: [], description: words + (def.label ? ' It serves the ' + def.label + '.' : '') });
      }
    });
    return { pieces, cover: [], standins, shapes };
  }

  function draw(mb, piece, terrain, surf, grade) {
    // the openings, the fence, troughs and hay are too small to see from afar: `plain` walls take over
    const cheap = !!Rome.lod && Rome.lod.cheap(piece);
    if (cheap ? piece.small : piece.plain) return;
    const solid = mb.solid;
    for (const it of piece.items) {
      if (it.model) { drawPart(mb, it, surf, grade); continue; }
      mb.solid = solid && !!it.solid;
      mb.mark = it.mark || 0;
      mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    }
    mb.solid = solid;
    mb.mark = 0;
    for (const l of piece.lamps || []) Rome.emitters.oilLamp(mb, l[0], l[1], l[2], 1.4, surf, grade);
  }

  /** A kit part (Rome.models) on a wall: x along `ax`, out along `ay`. Never solid. */
  function drawPart(mb, it, surf, grade) {
    const m = Rome.models.get(it.model), parts = m && (m[it.part] || m[it.model.slice(0, it.model.indexOf('_')) + '_' + it.part]);
    if (!parts) return;
    mb.solid = false;
    mb.mark = 0;
    const [ox, oy, oz] = it.o, [ax, az] = it.ax, [bx, bz] = it.ay, [sx, sy, sz] = it.s;
    for (const { key, positions: p, indices: ix, ao } of parts) {
      const base = surf((it.swap && it.swap[key]) || key);
      const v = (k) => {
        const i = ix[k] * 3, along = p[i] * sx, out = -p[i + 2] * sy, q = [ox + ax * along + bx * out, oy + p[i + 1] * sz, oz + az * along + bz * out];
        if (ao) q[3] = ao[k] / 255;
        return q;
      };
      for (let k = 0; k < ix.length; k += 3) mb.raw(v(k), v(k + 1), v(k + 2), base, grade);
    }
  }

  Rome.cartYards = { phase: 'late', index, draw };
  if (Rome.derived) Rome.derived.register('cartyards', Rome.cartYards, 'farms'); // before the farms and the trees, so both keep off
})(window.Rome);
