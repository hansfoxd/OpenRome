/**
 * Shop life: the trades of an ordinary street and the small signs of people living on it.
 * Used by world/blocks.js (K09). Everything here is generated into the chunk's Emit (small boxes, drums and cloths),
 * so no Blender part is needed and each prop is a handful of triangles. Forms follow what Pompeii and Herculaneum
 * show: the street counter with sunk jars (thermopolium), the bakery with hourglass mills and a domed oven, the
 * fullery with treading tubs and cloth drying overhead, the dye shop with its row of vats, the tavern, the cloth
 * seller, the potter, the smith, the greengrocer and the wine seller; striped awnings on poles, blade signs, washing
 * lines, painted notices (dipinti), written signs and wares spilling onto the footway. Sizes are estimates (grade D).
 *
 * Every function takes a frame `c` (see `faceCtx`, `frameCtx`): c.P(u, v, y) is a world point, u along, v out, y up.
 * Detail follows blocks.js: interiors with D.fittings, everything outside and the lines with D.life (first to go over
 * the cap).
 */
(function (Rome) {
  'use strict';

  // ------------------------------------------------------------------ the trades (K31)
  /**
   * `base`: the shop's body in blocks.js ('shop' open front, 'bar' with the L counter and soot wall); `w` weight among
   * street shop bays; `soot` blackened room walls; `flue` a chimney on the roof (chance; only over an oven, a forge or a furnace); `sign` colour of the blade sign.
   */
  const TRADES = {
    thermopolium: { base: 'shop', w: 8, soot: true, flue: 0, sign: 'painted_red', word: 'cook-shop' },
    bakery: { base: 'shop', w: 5, soot: true, flue: 1, sign: 'terracotta', word: 'bakery' },
    tavern: { base: 'bar', w: 5, soot: true, flue: 0, sign: 'foliage_laurel', word: 'tavern' },
    cloth: { base: 'shop', w: 5, flue: 0, sign: 'painted_blue', word: 'cloth seller' },
    fullery: { base: 'shop', w: 2, flue: 0, sign: 'stucco_white', word: 'fullery' },
    dyer: { base: 'shop', w: 2, soot: true, flue: 0.5, sign: 'marble_pavonazzetto', word: 'dye works' },
    potter: { base: 'shop', w: 3, flue: 0, sign: 'terracotta', word: 'potter' },
    smith: { base: 'shop', w: 2, soot: true, flue: 1, sign: 'basalt_dark', word: 'smithy' },
    greengrocer: { base: 'shop', w: 5, flue: 0, sign: 'foliage_olive', word: 'greengrocer' },
    wine: { base: 'shop', w: 3, flue: 0, sign: 'painted_red_faded', word: 'wine seller' },
    // rarer ones: a few everywhere, many where the quarter is known for them (plan/quarters.js)
    cobbler: { base: 'shop', w: 3, flue: 0, sign: 'wood_weathered', word: 'shoemaker' },
    butcher: { base: 'shop', w: 3, flue: 0, sign: 'painted_red', word: 'butcher' },
    barber: { base: 'shop', w: 3, flue: 0, sign: 'marble_cipollino', word: 'barber' },
    oil: { base: 'shop', w: 1.5, flue: 0, sign: 'foliage_olive', word: 'oil seller' },
    grain: { base: 'shop', w: 1.5, flue: 0, sign: 'sand', word: 'grain seller' },
    carpenter: { base: 'shop', w: 1.5, flue: 0, sign: 'timber', word: 'carpenter' },
    leather: { base: 'shop', w: 1, flue: 0, sign: 'bark', word: 'leather seller' },
    mason: { base: 'shop', w: 0.8, flue: 0, sign: 'marble', word: 'stonecutter' },
    jeweller: { base: 'shop', w: 0.6, flue: 0, sign: 'bronze', word: 'jeweller' },
    perfumer: { base: 'shop', w: 0.6, flue: 0, sign: 'painted_blue', word: 'perfume and incense seller' },
    bookseller: { base: 'shop', w: 0.4, flue: 0, sign: 'painted_red', word: 'bookseller' },
    florist: { base: 'shop', w: 0.4, flue: 0, sign: 'foliage_laurel', word: 'garland seller' },
  };
  /** The weights `w` of the bays of building `b` as its quarter has them; `what`: 'shops' or 'benches' of plan/quarters.js. */
  function ofQuarter(w, b, what) {
    const q = b && b.lot && b.lot.character;
    return q ? Rome.quarters.weigh(w, q[what]) : w;
  }
  /** Weights of the street shop bays: the old kinds first (blocks.js SHOP_KINDS), then the trades. */
  function shopWeights(old, b) {
    const w = Object.assign({}, old);
    for (const k in TRADES) w[k] = TRADES[k].w;
    if (b && b.tier === 'shabby') { w.thermopolium *= 1.5; w.tavern *= 1.5; w.cloth *= 0.5; w.wine *= 0.6; }
    else if (b && b.tier === 'well kept') { w.cloth *= 1.5; w.wine *= 1.5; w.thermopolium *= 0.7; }
    return ofQuarter(w, b, 'shops');
  }
  /** What a workshop bay is: a general craft bench or one of the working trades. */
  function workshopWeights(b) {
    return ofQuarter({ craft: 3, bakery: 3, fullery: 2, dyer: 2, smith: 2, potter: 2, carpenter: 1.5, cobbler: 0.8, leather: 0.6, mason: 0.6 }, b, 'benches');
  }
  /**
   * What the faces of a shop do as the day goes on. Written with each triangle by MeshBuilder (`mb.mark`) and read by the
   * shader (render/textures.js), so no light source and no rebuilt mesh is needed. `room`: brightened by the street;
   * `lit`: the same, with lamplight after dark; `flame`: a lamp's flame, there only while lamps burn; `shutEarly`,
   * `shut`, `shutLate`: shutters, there only while the shop is closed; `ember`: an oven's or a forge's mouth;
   * `hall`: the inside of a great building one walks about in (data/interiors), by day and by night. `fire`: the flame of a prop.
   */
  const MARK = { none: 0, room: 1, lit: 2, flame: 3, shutLate: 6, shut: 5, shutEarly: 4, ember: 7, hall: 8, fire: 9 };
  /** Are faces with this mark drawn at some hours only? */
  const folds = (mark) => mark >= MARK.flame && mark <= MARK.shutLate;
  /** Are they folded away now? The shader (render/textures.js) says the same: shutters by day, and flames while no lamps burn. */
  function away(mark) {
    const U = Rome.atmosphere.uniforms;
    return mark === MARK.flame ? U.uShopLamp.value < 0.05 : folds(mark) && U.uShopShut.value < (mark - MARK.flame) * 0.25;
  }
  /** Food and drink, the trades that stay open after dark: chance that this one does. */
  const LATE = { bar: 0.75, tavern: 0.85, thermopolium: 0.75, bakery: 0.85 };
  /** After dark: { room: the mark of the room's faces, shutter: the mark of its shutters or 0 }, from two rolls 0..1. */
  function afterDark(kind, r1, r2) {
    if (r1 < (LATE[kind] || 0)) return { room: MARK.lit, shutter: 0 };
    return { room: MARK.room, shutter: r2 < 0.3 ? MARK.shutEarly : r2 < 0.7 ? MARK.shut : MARK.shutLate };
  }
  const isShop = (k) => k === 'shop' || k === 'bar' || k === 'craft' || k === 'shut' || !!TRADES[k];

  // ------------------------------------------------------------------ colours
  const CLOTH = ['cloth', 'plaster_patch', 'plaster_cream', 'painted_red_faded', 'stucco_ochre', 'painted_blue', 'cloth'];
  const STRIPE = [['painted_red', 'stucco_white'], ['painted_blue', 'cloth'], ['stucco_ochre', 'stucco_white'], ['painted_red_faded', 'cloth'], ['marble_cipollino', 'stucco_white']];
  const DYE = ['painted_red', 'painted_blue', 'stucco_ochre', 'marble_pavonazzetto', 'marble_cipollino'];

  // ------------------------------------------------------------------ frames and primitives
  /** A wall face F of blocks.js `faceOf` as a frame: u along, v out of the wall, y up. */
  function faceCtx(F) {
    const X = [F.e[0], 0, F.e[1]], Y = [F.o[0], 0, F.o[1]];
    return { P: (u, v, y) => F.P(u, y, v), X, Y, nX: [-X[0], 0, -X[2]], nY: [-Y[0], 0, -Y[2]] };
  }
  /** A frame on the ground at world point o (2D) with unit axes ex (u) and ey (v). */
  function frameCtx(o, ex, ey) {
    const X = [ex[0], 0, ex[1]], Y = [ey[0], 0, ey[1]];
    return { P: (u, v, y) => [o[0] + ex[0] * u + ey[0] * v, y, o[1] + ex[1] * u + ey[1] * v], X, Y, nX: [-X[0], 0, -X[2]], nY: [-Y[0], 0, -Y[2]] };
  }
  /** A box u0..u1, v0..v1, y0..y1; sides f (v1), b (v0), l (u0), r (u1), t (top). */
  function box(E, c, u0, u1, v0, v1, y0, y1, key, sides) {
    const s = sides || 'fblrt', P = c.P;
    if (s.includes('f')) E.quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), c.Y, key);
    if (s.includes('b')) E.quad(P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1), c.nY, key);
    if (s.includes('l')) E.quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), c.nX, key);
    if (s.includes('r')) E.quad(P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1), c.X, key);
    if (s.includes('t')) E.quad(P(u0, v0, y1), P(u1, v0, y1), P(u1, v1, y1), P(u0, v1, y1), [0, 1, 0], key);
  }
  /** A drum (r0 at the foot, r1 at the top; equal for a cylinder), n sides, optional lid of another key. 2n + n triangles. */
  function drum(E, c, u, v, r0, r1, y0, y1, key, n, lid, lidKey) {
    n = n || 8;
    const P = c.P, rise = (r0 - r1) / Math.max(1e-3, y1 - y0);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, m = (a0 + a1) / 2, cm = Math.cos(m), sm = Math.sin(m);
      const nrm = [c.X[0] * cm + c.Y[0] * sm, rise, c.X[2] * cm + c.Y[2] * sm];
      E.quad(P(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), y0), P(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), y0),
        P(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), y1), P(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), y1), nrm, key);
      if (lid !== false && r1 > 0.01) E.tri(P(u, v, y1), P(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), y1), P(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), y1), [0, 1, 0], lidKey || key);
    }
  }
  /** Point `p` moving `w` in the wind, 1 for the foot of a cloth a metre long (`swaying` in render/textures.js). */
  function loose(p, w) { p[4] = w; return p; }
  /** A cloth hanging at depth v, top y1, length down to y0, a little narrower at the foot. Seen from both sides, 4 triangles. */
  function cloth(E, c, u0, u1, v, y0, y1, key) {
    const P = c.P, k = (u1 - u0) * 0.06, w = Math.min(1, y1 - y0);
    const f0 = loose(P(u0 + k, v, y0), w), f1 = loose(P(u1 - k, v, y0), w);
    E.quad(f0, f1, P(u1, v, y1), P(u0, v, y1), c.Y, key);
    E.quad(f1, f0, P(u0, v, y1), P(u1, v, y1), c.nY, key);
  }
  /** A rope from u0 to u1 at depth v and height y, with washing (world/washing.js, which knows `how`), chosen by the first number of `r`. */
  function washline(E, c, u0, u1, v, y, r, how) {
    let seed = 0;
    for (let i = 0; i < 3 * Math.max(2, Math.round((u1 - u0) / 0.8)); i++) seed = i ? (r(), seed) : r(); // as many numbers as ever, so that what comes after stays as it was
    Rome.washing.line(E, c, u0, u1, v, y, Rome.blocks.rng(Math.floor(seed * 4294967296)), how);
  }
  /** A striped awning from the wall (height yw) out to `out` (height yf) over u0..u1, with a valance and two poles to the ground gy. */
  function awning(E, c, u0, u1, yw, yf, out, gy, pair) {
    const P = c.P, n = Math.max(2, Math.round((u1 - u0) / 0.6)), du = (u1 - u0) / n;
    const len = Math.hypot(out, yw - yf), up = out / len, fwd = (yw - yf) / len;
    const top = [c.Y[0] * fwd, up, c.Y[2] * fwd], under = [-top[0], -top[1], -top[2]];
    for (let i = 0; i < n; i++) {
      const a = u0 + i * du, b = a + du, key = pair[i % 2];
      E.quad(P(a, out, yf), P(b, out, yf), P(b, 0.05, yw), P(a, 0.05, yw), top, key);
      // the valance hangs loose
      const la = loose(P(a, out, yf - 0.28), 0.45), lb = loose(P(b, out, yf - 0.28), 0.45);
      E.quad(la, lb, P(b, out, yf), P(a, out, yf), c.Y, key);
      E.quad(lb, la, P(a, out, yf), P(b, out, yf), c.nY, key);
    }
    E.quad(P(u0, 0.05, yw), P(u1, 0.05, yw), P(u1, out, yf), P(u0, out, yf), under, pair[1]);
    for (const u of [u0 + 0.06, u1 - 0.06]) box(E, c, u - 0.03, u + 0.03, out - 0.09, out - 0.03, gy, yf - 0.28, 'timber', 'fblr');
  }
  /** A blade sign on an iron arm: the board hangs parallel to the wall, with the trade's picture on it (world/wallart.js), or a tavern's bush. 22 triangles. */
  function blade(E, c, u, y, key, kind, r) {
    box(E, c, u - 0.025, u + 0.025, 0, 0.62, y + 0.42, y + 0.47, 'bronze_dark');
    box(E, c, u - 0.3, u + 0.3, 0.58, 0.63, y, y + 0.42, key, 'fblrt');
    if (kind === 'tavern') box(E, c, u - 0.12, u + 0.12, 0.63, 0.635, y + 0.09, y + 0.33, 'foliage_laurel', 'f');
    else Rome.wallart.board(E, c, u, 0.635, y + 0.21, kind, r);
  }
  /**
   * A text of world/writing.js on a wall, its middle at (u, y), at most w by h: painted ones on a pale panel set 2 cm proud,
   * scratched ones on the bare wall. The letters are no part of the mesh (render/writing.js), so a text is 2 triangles or none.
   */
  function text(E, c, u, y, w, h, entry) {
    const W = Rome.writing, P = c.P, bare = entry.k === 'g', pad = bare ? 0 : 0.1, m = P(u, bare ? 0.01 : 0.03, y);
    const t = W.onWall(entry, m, [c.Y[0], c.Y[2]], w - 2 * pad, h - 2 * pad);
    if (!bare) box(E, c, u - t.w / 2 - pad, u + t.w / 2 + pad, 0, 0.02, y - t.h / 2 - pad, y + t.h / 2 + pad, 'stucco_white', 'f');
    E.text(t);
  }
  /** A garland hung between two points: a sagging band of leaves with a bunch of flowers in the middle. 10 triangles. */
  function garland(E, c, u0, u1, v, y, key) {
    const m = (u0 + u1) / 2, d = 0.28, w = 0.09, P = c.P;
    E.quad(P(u0, v, y - w), P(m, v, y - d - w), P(m, v, y - d), P(u0, v, y), c.Y, 'foliage_laurel');
    E.quad(P(m, v, y - d - w), P(u1, v, y - w), P(u1, v, y), P(m, v, y - d), c.Y, 'foliage_laurel');
    box(E, c, m - 0.08, m + 0.08, v - 0.02, v + 0.05, y - d - 0.13, y - d + 0.02, key, 'flr');
  }
  function basket(E, c, u, v, y, key) {
    drum(E, c, u, v, 0.24, 0.3, y, y + 0.3, 'timber', 6, false);
    drum(E, c, u, v, 0.27, 0.01, y + 0.27, y + 0.36, key, 6, false);
  }
  function crate(E, c, u, v, y, key) {
    box(E, c, u - 0.28, u + 0.28, v - 0.2, v + 0.2, y, y + 0.3, 'timber', 'fblr');
    box(E, c, u - 0.26, u + 0.26, v - 0.18, v + 0.18, y + 0.3, y + 0.34, key, 't');
  }
  const HIDE = ['bark', 'wood_weathered', 'painted_red_faded'], PHIAL = ['marble_cipollino', 'stucco_ochre', 'painted_blue', 'terracotta', 'marble_pavonazzetto'], BLOOM = ['painted_red', 'marble_pavonazzetto', 'stucco_white', 'stucco_ochre'];
  /** A shoe or a last, toe to the street. 10 triangles. */
  function shoe(E, c, u, v, y, key) { box(E, c, u - 0.05, u + 0.05, v - 0.13, v + 0.13, y, y + 0.09, key, 'flrt'); }
  /** A round box of book rolls, their ends showing. */
  function capsa(E, c, u, v, y) { drum(E, c, u, v, 0.15, 0.15, y, y + 0.32, 'painted_red_faded', 6, true, 'stucco_white'); }
  /** A joint of meat, or now and then a goose, `l` long under a hook at height y. */
  function joint(E, c, u, v, y, l, i) { drum(E, c, u, v, 0.05, 0.12, y - l, y - l * 0.35, i % 3 === 2 ? 'stucco_white' : 'painted_red_faded', 5, false); drum(E, c, u, v, 0.12, 0.02, y - l * 0.35, y, i % 3 === 2 ? 'stucco_white' : 'painted_red', 5, false); }
  /** `n` shelves from height y up, `gap` apart, with `each` thing per shelf put down by put(u, height, index). */
  function shelves(E, c, u0, u1, v, y, n, gap, put, each) {
    for (let k = 0; k < n; k++) {
      box(E, c, u0, u1, v, v + 0.4, y + k * gap, y + 0.05 + k * gap, 'timber', 'ft');
      for (let i = 0; i < each; i++) put(u0 + ((u1 - u0) * (i + 0.5)) / each, y + 0.05 + k * gap, k * each + i);
    }
  }
  /** Folded cloth lying in a pile, its middle at (u, v): one fold on the other, each of another colour. 10 triangles a fold. */
  function folded(E, c, u, v, y, w, d, n, keys, r) {
    for (let i = 0; i < n; i++) {
      const s = (r() - 0.5) * 0.05, t = 0.055 + r() * 0.03, k = 1 - r() * 0.12;
      box(E, c, u + s - (w / 2) * k, u + s + (w / 2) * k, v - d / 2, v + d / 2 - r() * 0.03, y, y + t, keys[i % keys.length], i === n - 1 ? 'flrt' : 'flr');
      y += t + 0.006;
    }
  }
  /** A bolt of cloth lying with its end to the street, wound on a stick. 28 triangles. */
  function bolt(E, c, u, v0, v1, y, rad, key) {
    const P = c.P, n = 7, at = (i, k, v) => { const a = (i / n) * Math.PI * 2; return P(u + rad * k * Math.cos(a), v, y + rad + rad * k * Math.sin(a)); };
    for (let i = 0; i < n; i++) {
      const m = ((i + 0.5) / n) * Math.PI * 2, x = Math.cos(m), up = Math.sin(m);
      E.quad(at(i, 1, v0), at(i + 1, 1, v0), at(i + 1, 1, v1), at(i, 1, v1), [c.X[0] * x, up, c.X[2] * x], key);
      E.tri(P(u, v1, y + rad), at(i, 1, v1), at(i + 1, 1, v1), c.Y, key);
      E.tri(P(u, v1 + 0.012, y + rad), at(i, 0.3, v1 + 0.012), at(i + 1, 0.3, v1 + 0.012), c.Y, 'timber');
    }
  }
  /** Iron arms that hold a rail at height y off a wall, from depth v0 (the wall) to v1, at each of `us`. 8 triangles each. */
  function arms(E, c, us, v0, v1, y) { for (const u of us) box(E, c, u - 0.02, u + 0.02, v0, v1, y - 0.05, y, 'bronze_dark', 'flrt'); }
  /**
   * The way up to the room over the shop, along a side wall: brick steps with travertine treads, then a ladder through a
   * hatch in the ceiling. `u0`..`u1` its width, `wall` the side the wall is on (-1 at u0, 1 at u1), v0 the foot of the
   * steps, y0 the floor, y1 the ceiling. LADDER.run deep, about 90 triangles.
   */
  const LADDER = { w: 0.6, steps: 4, rise: 0.22, going: 0.25, landing: 0.12, lean: 0.75, rungs: 8 };
  LADDER.run = LADDER.steps * LADDER.going + LADDER.landing + LADDER.lean;
  function ladder(E, c, u0, u1, wall, v0, y0, y1) {
    const { steps, rise, going, landing, lean, rungs } = LADDER, P = c.P, solid = E.solid;
    const end = v0 - steps * going - landing, side = wall < 0 ? u1 : u0, out = wall < 0 ? c.X : c.nX;
    E.solid = true;
    for (let i = 0; i < steps; i++) {
      const a = v0 - i * going, b = i === steps - 1 ? end : a - going, y = y0 + (i + 1) * rise;
      box(E, c, u0, u1, b, a, y - rise, y, 'brick', 'f');
      box(E, c, u0, u1, b, a, y0, y, 'travertine', 't');
      E.quad(P(side, b, y0), P(side, a, y0), P(side, a, y), P(side, b, y), out, 'brick');
    }
    const back = y0 + steps * rise;
    box(E, c, u0, u1, end, end + 0.01, y0, back, 'brick', 'b');
    E.solid = false;
    // two rails of 5 by 9 cm from the top step to the edge of the hatch, and the rungs between them
    const f0 = end + 0.1, f1 = end - lean, len = Math.hypot(f0 - f1, y1 - back), n = [c.Y[0] * (y1 - back) / len, (f0 - f1) / len, c.Y[2] * (y1 - back) / len];
    for (const u of [u0 + 0.08, u1 - 0.13]) {
      E.quad(P(u, f0, back), P(u + 0.05, f0, back), P(u + 0.05, f1, y1), P(u, f1, y1), n, 'timber');
      E.quad(P(u, f0 - 0.1, back), P(u, f0, back), P(u, f1, y1), P(u, f1 - 0.1, y1), c.nX, 'timber');
      E.quad(P(u + 0.05, f0 - 0.1, back), P(u + 0.05, f0, back), P(u + 0.05, f1, y1), P(u + 0.05, f1 - 0.1, y1), c.X, 'timber');
    }
    for (let i = 1; i <= rungs; i++) {
      const t = i / (rungs + 1), v = f0 + (f1 - f0) * t - 0.03, y = back + (y1 - back) * t;
      box(E, c, u0 + 0.13, u1 - 0.13, v - 0.02, v + 0.02, y - 0.02, y + 0.02, 'wood_weathered', 'ft');
    }
    // the hatch, dark from below
    const hatch = (u, v) => { const q = P(u, v, y1 - 0.01); q[3] = 0.2; return q; };
    E.quad(hatch(u0, f1 - 0.25), hatch(u1, f1 - 0.25), hatch(u1, f1 + 0.55), hatch(u0, f1 + 0.55), [0, -1, 0], 'basalt_dark');
    E.solid = solid;
  }
  function pot(E, c, u, v, y, h) { drum(E, c, u, v, 0.13, 0.17, y, y + h, 'terracotta', 6, false); }

  /**
   * The shutters of an opening u0..u1, y0..y1: upright boards slid one behind the other into the groove of the
   * threshold, and beside them the narrow door that was used while the shop was shut. Faces to the street only, so they
   * throw no shadow into the room by day. `plain`: one flat face, for chunks further off. 2, or about 20 triangles.
   */
  function shutters(E, c, u0, u1, y0, y1, mark, plain, r) {
    const was = E.mark, solid = E.solid, P = c.P;
    E.mark = mark; E.solid = false;
    const face = (a, b, v, lo, hi, key) => E.quad(P(a, v, lo), P(b, v, lo), P(b, v, hi), P(a, v, hi), c.Y, key);
    if (plain) face(u0, u1, -0.05, y0, y1, 'wood_weathered');
    else {
      const door = Math.min(0.9, (u1 - u0) * 0.4), left = r() < 0.5;
      const d0 = left ? u0 : u1 - door, b0 = left ? u0 + door : u0, b1 = left ? u1 : u1 - door;
      const n = Math.max(2, Math.round((b1 - b0) / 0.45)), w = (b1 - b0) / n;
      for (let i = 0; i < n; i++) face(b0 + i * w - (i ? 0.03 : 0), b0 + (i + 1) * w, i % 2 ? -0.05 : -0.08, y0, y1, i % 2 ? 'wood_weathered' : 'timber');
      face(d0, d0 + door, -0.1, y0, y1, 'wood_weathered');
      for (const y of [y0 + 0.35, (y0 + y1) / 2, y1 - 0.45]) face(d0 + 0.05, d0 + door - 0.05, -0.07, y, y + 0.12, 'timber');
    }
    E.mark = was; E.solid = solid;
  }
  /** Bronze lamps hung in the opening of a shop that stays open after dark: chain, bowl and flame. About 35 triangles each. */
  function lamps(E, c, u0, u1, v, y, top) {
    const was = E.mark, solid = E.solid, n = u1 - u0 > 2.6 ? 2 : 1;
    E.solid = false;
    for (let i = 0; i < n; i++) {
      const u = u0 + ((u1 - u0) * (i + 0.5)) / n;
      E.mark = MARK.lit;
      box(E, c, u - 0.008, u + 0.008, v - 0.008, v + 0.008, y + 0.16, top, 'bronze_dark', 'flr');
      drum(E, c, u, v, 0.05, 0.11, y, y + 0.06, 'bronze_dark', 6, false);
      E.mark = MARK.flame;
      for (const s of [-1, 1]) box(E, c, u + s * 0.09 - 0.018, u + s * 0.09 + 0.018, v - 0.018, v + 0.018, y + 0.06, y + 0.14, 'lampGlow', 'fblrt');
    }
    E.mark = was; E.solid = solid;
  }

  // ------------------------------------------------------------------ plank doors
  /**
   * A plank door leaf u0..u1, v0..v1 thick, y0..y1: boards of two shades on both faces, and two battens with a brace
   * between them on side `on` ('f' the face at v1, 'b' the face at v0). About 30 triangles.
   */
  function leaf(E, c, u0, u1, v0, v1, y0, y1, keys, on) {
    const P = c.P, n = Math.max(2, Math.round((u1 - u0) / 0.3)), w = (u1 - u0) / n;
    for (let i = 0; i < n; i++) box(E, c, u0 + i * w, u0 + (i + 1) * w, v0, v1, y0, y1, keys[i % 2], 'fb');
    box(E, c, u0, u1, v0, v1, y0, y1, keys[0], 'lrt');
    const f = on !== 'b', a = f ? v1 : v0 - 0.035, b = f ? v1 + 0.035 : v0, face = f ? b : a, out = f ? c.Y : c.nY;
    const lo = y0 + (y1 - y0) * 0.14, hi = y1 - (y1 - y0) * 0.14 - 0.12, key = keys[1];
    for (const y of [lo, hi]) box(E, c, u0 + 0.04, u1 - 0.04, a, b, y, y + 0.12, key, on === 'b' ? 'bt' : 'ft');
    if (hi - lo > 0.7) E.quad(P(u0 + 0.06, face, lo + 0.12), P(u0 + 0.2, face, lo + 0.12), P(u1 - 0.06, face, hi), P(u1 - 0.2, face, hi), out, key);
  }
  /**
   * The same leaf hung at u = `hinge` on the wall's face and swung out by `angle` degrees (0 shut, 180 flat on the wall);
   * `dir` is +1 if it runs towards +u when shut. The battens are on its inner face, which shows once it is open.
   */
  function swungLeaf(E, c, hinge, dir, width, y0, y1, angle, keys) {
    const t = (angle * Math.PI) / 180, s = Math.sin(t), k = Math.cos(t), o = c.P(hinge, 0.03, 0);
    const ex = [dir * c.X[0] * k + c.Y[0] * s, dir * c.X[2] * k + c.Y[2] * s], ey = [c.Y[0] * k - dir * c.X[0] * s, c.Y[2] * k - dir * c.X[2] * s];
    leaf(E, frameCtx([o[0], o[2]], ex, ey), 0.02, width, -0.03, 0.03, y0, y1, keys, 'b');
  }
  /** Timber posts and a lintel round an opening u0..u1, y0..y1, `v` proud of the wall. 18 triangles. */
  function surround(E, c, u0, u1, y0, y1, key, v) {
    for (const [a, b] of [[u0 - 0.15, u0], [u1, u1 + 0.15]]) box(E, c, a, b, 0, v, y0, y1, key, 'flr');
    box(E, c, u0 - 0.32, u1 + 0.32, 0, v + 0.03, y1, y1 + 0.2, key, 'flrt');
  }

  // ------------------------------------------------------------------ shop interiors
  /**
   * What a trade puts in its room and in its front. o: { h (opening), xm, hw, x0, x1, fy (floor), deep, roomOk, R (reveal
   * depth), r (rng) }. Interiors need D.fittings; the room's back is at v = -R - deep.
   */
  function interior(E, c, kind, o) {
    const { h, fy, deep, roomOk, R, r } = o;
    const back = -R - deep, L = h.x1 - h.x0;
    E.solid = false;
    switch (kind) {
      case 'thermopolium': {
        // a street counter set into the opening with sunk jars, a shelf of cups and jars behind
        const cl = Math.max(1.0, L - 1.0), u0 = h.x0 + 0.05, key = r() < 0.5 ? 'painted_red' : 'stucco_white';
        E.solid = L - cl >= 0.9;
        box(E, c, u0, u0 + cl, -0.1, 0.55, fy, fy + 0.95, key, 'fblr');
        box(E, c, u0 - 0.03, u0 + cl + 0.03, -0.13, 0.58, fy + 0.95, fy + 1.0, 'travertine', 't');
        E.solid = false;
        const nj = cl > 2.2 ? 3 : 2;
        for (let i = 0; i < nj; i++) drum(E, c, u0 + (cl * (i + 0.5)) / nj, 0.22, 0.2, 0.2, fy + 0.98, fy + 1.03, 'basalt_dark', 6);
        if (roomOk) box(E, c, h.x0, h.x1, back + 0.05, back + 0.35, fy + 1.3, fy + 1.36, 'timber', 'ft');
        break;
      }
      case 'bakery': {
        if (roomOk) {
          const ox = h.x1 - 0.75;
          // domed oven in the back corner: a drum under a cone, mouth shadow
          drum(E, c, ox, back + 0.85, 0.8, 0.8, fy, fy + 0.7, 'brick', 8, false);
          drum(E, c, ox, back + 0.85, 0.8, 0.12, fy + 0.7, fy + 1.4, 'brick', 8, false);
          const was = E.mark;
          E.mark = MARK.ember;
          box(E, c, ox - 0.25, ox + 0.25, back + 1.6, back + 1.66, fy + 0.35, fy + 0.7, 'shadow', 'f');
          E.mark = was;
          // hourglass mills (catilli on their meta): a base cone, a waist and an upper cone
          for (let i = 0; i < (L > 3.4 ? 2 : 1); i++) { // one in a narrow shop, so the oven mouth shows
            const mx = h.x0 + 0.6 + i * 1.0, mv = back + 0.8 + (i ? 0.5 : 0);
            drum(E, c, mx, mv, 0.45, 0.45, fy, fy + 0.5, 'tufa', 8);
            drum(E, c, mx, mv, 0.5, 0.18, fy + 0.5, fy + 1.05, 'basalt_dark', 8, false);
            drum(E, c, mx, mv, 0.18, 0.5, fy + 1.05, fy + 1.6, 'basalt_dark', 8);
          }
        }
        // the sales counter with loaves
        const cl = Math.min(1.6, L - 0.9), u0 = h.x0 + 0.05;
        if (cl > 0.8) {
          box(E, c, u0, u0 + cl, -0.1, 0.45, fy, fy + 0.9, 'brick', 'fblr');
          box(E, c, u0 - 0.03, u0 + cl + 0.03, -0.13, 0.48, fy + 0.9, fy + 0.95, 'stucco_white', 't');
          for (let i = 0; i < 4; i++) drum(E, c, u0 + 0.25 + i * ((cl - 0.5) / 3), 0.17 + (i % 2) * 0.1, 0.1, 0.09, fy + 0.95, fy + 1.04, 'sand', 5);
        }
        break;
      }
      case 'fullery': {
        const n = roomOk ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const ux = h.x0 + 0.55 + i * 1.0, vz = roomOk ? back + 0.7 : -0.7;
          drum(E, c, ux, vz, 0.5, 0.55, fy, fy + 0.75, 'timber', 8, false);
          drum(E, c, ux, vz, 0.48, 0.48, fy + 0.7, fy + 0.72, 'plaster_soot', 8);
        }
        break;
      }
      case 'dyer': {
        const n = roomOk ? 4 : 2;
        for (let i = 0; i < n; i++) {
          const ux = h.x0 + 0.45 + i * 0.75, vz = roomOk ? back + 0.6 : -0.6;
          drum(E, c, ux, vz, 0.32, 0.36, fy, fy + 0.65, 'terracotta', 6, false);
          drum(E, c, ux, vz, 0.32, 0.32, fy + 0.6, fy + 0.62, DYE[(Math.floor(r() * 5) + i) % 5], 6);
        }
        break;
      }
      case 'tavern': {
        // the K20 counter is placed by blocks.js; stools and a rack of jars in the room, a bench by the door
        if (roomOk) {
          for (let i = 0; i < 2; i++) box(E, c, h.x0 + 0.9 + i * 0.7 - 0.17, h.x0 + 0.9 + i * 0.7 + 0.17, -0.9 - 0.17, -0.9 + 0.17, fy, fy + 0.4, 'timber', 'fblrt');
          box(E, c, h.x0, h.x1, back + 0.05, back + 0.4, fy + 1.0, fy + 1.05, 'timber', 'ft');
          box(E, c, h.x0, h.x1, back + 0.05, back + 0.4, fy + 1.7, fy + 1.75, 'timber', 'ft');
        }
        break;
      }
      case 'cloth': {
        // folded cloth and bolts on a table in the opening, one length hanging over its edge to be felt; more cloth on shelves behind
        const n0 = Math.floor(r() * CLOTH.length), of = (i) => CLOTH[(n0 + i) % CLOTH.length], w = Math.min(1.5, L - 0.75), u0 = h.x0 + 0.1, top = fy + 0.8, v1 = -0.12;
        box(E, c, u0, u0 + w, -0.72, v1, top - 0.06, top, 'timber', 'fblrt');
        for (const u of [u0 + 0.04, u0 + w - 0.12]) box(E, c, u, u + 0.08, -0.7, v1 - 0.02, fy, top - 0.06, 'timber', 'fblr');
        const piles = w > 1.2 ? 2 : 1, pw = Math.min(0.42, w * 0.38);
        for (let i = 0; i < piles; i++) folded(E, c, u0 + 0.08 + pw / 2 + i * (pw + 0.05), -0.42, top, pw, 0.46, 3 + Math.floor(r() * 3), [of(i), of(i + 3), of(i + 5)], r);
        const bu = u0 + w - 0.24;
        for (const [d, e, k] of [[-0.09, 0, 1], [0.09, 0, 4], [0, 0.155, 2]]) bolt(E, c, bu + d, -0.68, -0.2 - e * 0.3, top + e, 0.088, of(k));
        box(E, c, u0 + 0.12, u0 + 0.12 + pw * 0.8, v1, v1 + 0.012, top - 0.42, top + 0.012, of(3), 'flrt');
        if (roomOk) {
          for (const u of [h.x0 + 0.1, h.x1 - 0.14]) box(E, c, u, u + 0.04, back + 0.05, back + 0.47, fy, fy + 2.0, 'timber', 'flr');
          shelves(E, c, h.x0 + 0.1, h.x1 - 0.1, back + 0.05, fy + 0.45, 3, 0.5, (u, y, i) => folded(E, c, u, back + 0.24, y, Math.min(0.5, L / 4), 0.34, 2 + (i % 2), [of(i), of(i * 2 + 1)], r), 3);
        }
        break;
      }
      case 'potter': {
        if (roomOk) {
          for (let k = 0; k < 2; k++) box(E, c, h.x0 + 0.1, h.x1 - 0.1, back + 0.05, back + 0.45, fy + 0.5 + k * 0.9, fy + 0.55 + k * 0.9, 'timber', 'ft');
          for (let i = 0; i < 4; i++) pot(E, c, h.x0 + 0.4 + i * ((L - 0.8) / 3), back + 0.28, fy + 0.55, 0.3 + (i % 2) * 0.1);
        }
        break;
      }
      case 'smith': {
        if (roomOk) {
          box(E, c, h.x1 - 1.2, h.x1 - 0.2, back + 0.05, back + 0.75, fy, fy + 0.9, 'brick', 'fblrt');
          const was = E.mark;
          E.mark = MARK.ember;
          box(E, c, h.x1 - 0.95, h.x1 - 0.45, back + 0.2, back + 0.6, fy + 0.9, fy + 0.93, 'shadow', 't');
          E.mark = was;
        }
        drum(E, c, h.x0 + 0.5, roomOk ? back + 1.4 : -0.7, 0.2, 0.2, fy, fy + 0.5, 'timber', 6, false);
        box(E, c, h.x0 + 0.5 - 0.22, h.x0 + 0.5 + 0.22, (roomOk ? back + 1.4 : -0.7) - 0.1, (roomOk ? back + 1.4 : -0.7) + 0.1, fy + 0.5, fy + 0.62, 'basalt_dark', 'fblrt');
        break;
      }
      case 'greengrocer': {
        if (roomOk) box(E, c, h.x0 + 0.2, h.x1 - 0.2, back + 0.05, back + 0.55, fy, fy + 0.6, 'timber', 'fblrt');
        break;
      }
      case 'cobbler': {
        // the bench with a last on it, a cupboard of shoes on the back wall
        box(E, c, h.x0 + 0.2, h.x0 + 1.4, -0.9, -0.45, fy, fy + 0.55, 'timber', 'fblrt');
        shoe(E, c, h.x0 + 0.6, -0.68, fy + 0.55, 'wood_weathered'); shoe(E, c, h.x0 + 1.05, -0.68, fy + 0.55, 'bark');
        box(E, c, h.x0 + 0.42, h.x0 + 0.78, -1.42, -1.06, fy, fy + 0.45, 'timber', 'fblrt'); // his stool (world/trades.js)
        if (roomOk) shelves(E, c, h.x0 + 0.15, h.x1 - 0.15, back + 0.05, fy + 0.9, 2, 0.5, (u, y, i) => shoe(E, c, u, back + 0.24, y, HIDE[(i + Math.floor(r() * 3)) % HIDE.length]), 4);
        break;
      }
      case 'bookseller': {
        // pigeonholes of rolls along the back, a round box of rolls on the table
        if (roomOk) {
          shelves(E, c, h.x0 + 0.1, h.x1 - 0.1, back + 0.05, fy + 0.7, 3, 0.45, (u, y) => box(E, c, u - 0.2, u + 0.2, back + 0.08, back + 0.4, y, y + 0.14 + r() * 0.16, r() < 0.7 ? 'stucco_white' : 'sand', 'ft'), 4);
          box(E, c, h.x0 + 0.1, h.x0 + 0.14, back + 0.05, back + 0.45, fy, fy + 2.1, 'timber', 'fr'); box(E, c, h.x1 - 0.14, h.x1 - 0.1, back + 0.05, back + 0.45, fy, fy + 2.1, 'timber', 'fl');
        }
        box(E, c, h.x0 + 0.1, h.x0 + 1.5, -0.7, -0.15, fy, fy + 0.85, 'timber', 'fblrt');
        capsa(E, c, h.x0 + 0.4, -0.42, fy + 0.85);
        for (let i = 0; i < 3; i++) box(E, c, h.x0 + 0.75 + i * 0.2, h.x0 + 0.82 + i * 0.2, -0.6, -0.25, fy + 0.85, fy + 0.92, 'stucco_white', 'fblrt');
        break;
      }
      case 'jeweller': {
        // a low table with a cloth, a balance, and the strongbox behind
        box(E, c, h.x0 + 0.15, h.x0 + 1.45, -0.7, -0.15, fy, fy + 0.85, 'timber', 'fblr');
        box(E, c, h.x0 + 0.12, h.x0 + 1.48, -0.73, -0.12, fy + 0.7, fy + 0.88, 'painted_red', 'fblrt');
        const u = h.x0 + 0.8;
        box(E, c, u - 0.015, u + 0.015, -0.43, -0.4, fy + 0.88, fy + 1.3, 'bronze', 'fblr'); box(E, c, u - 0.24, u + 0.24, -0.43, -0.4, fy + 1.3, fy + 1.33, 'bronze', 'fbt');
        for (const k of [-0.22, 0.22]) { drum(E, c, u + k, -0.415, 0.03, 0.08, fy + 1.0, fy + 1.04, 'bronze_gilt', 5); box(E, c, u + k - 0.006, u + k + 0.006, -0.421, -0.409, fy + 1.04, fy + 1.3, 'bronze_dark', 'flr'); }
        if (roomOk) { box(E, c, h.x1 - 1.3, h.x1 - 0.3, back + 0.05, back + 0.65, fy, fy + 0.75, 'bronze_dark', 'fblrt'); box(E, c, h.x1 - 1.33, h.x1 - 0.27, back + 0.65, back + 0.68, fy + 0.45, fy + 0.52, 'bronze', 'f'); }
        break;
      }
      case 'perfumer': {
        // small jars on shelves, a bowl of incense on the counter
        if (roomOk) shelves(E, c, h.x0 + 0.15, h.x1 - 0.15, back + 0.05, fy + 0.9, 2, 0.5, (u, y, i) => drum(E, c, u, back + 0.24, 0.07, 0.04, y, y + 0.22, PHIAL[(i + Math.floor(r() * 5)) % PHIAL.length], 5), 5);
        box(E, c, h.x0 + 0.1, h.x0 + 1.4, -0.65, -0.12, fy, fy + 0.9, 'marble_cipollino', 'fblrt');
        drum(E, c, h.x0 + 0.4, -0.38, 0.08, 0.17, fy + 0.9, fy + 1.02, 'bronze', 6, true, 'sand');
        for (let i = 0; i < 2; i++) drum(E, c, h.x0 + 0.85 + i * 0.28, -0.38, 0.08, 0.05, fy + 0.9, fy + 1.12, PHIAL[(i * 2 + Math.floor(r() * 5)) % PHIAL.length], 5);
        break;
      }
      case 'butcher': {
        // the three-legged block, joints on hooks across the back
        drum(E, c, h.x0 + 0.65, -0.8, 0.34, 0.36, fy, fy + 0.75, 'timber', 6, true, 'painted_red_faded');
        if (roomOk) { box(E, c, h.x0 + 0.1, h.x1 - 0.1, back + 0.3, back + 0.34, fy + 2.0, fy + 2.05, 'bronze_dark', 'ft'); arms(E, c, [h.x0 + 0.12, h.x1 - 0.12], back, back + 0.34, fy + 2.05); for (let i = 0; i < 4; i++) joint(E, c, h.x0 + 0.5 + (i * (L - 1)) / 3, back + 0.32, fy + 2.0, 0.4 + r() * 0.35, i); }
        break;
      }
      case 'barber': {
        box(E, c, h.x0 + 1.0, h.x0 + 1.4, -1.2, -0.8, fy, fy + 0.45, 'timber', 'fblrt');
        if (roomOk) {
          box(E, c, h.x0 + 0.2, h.x1 - 0.2, back + 0.05, back + 0.45, fy, fy + 0.45, 'timber', 'ft'); // those who wait
          box(E, c, h.x1 - 0.95, h.x1 - 0.55, back + 0.02, back + 0.05, fy + 1.3, fy + 1.75, 'bronze', 'f'); // the mirror
        }
        drum(E, c, h.x0 + 0.45, -0.95, 0.12, 0.12, fy, fy + 0.7, 'timber', 5, false); drum(E, c, h.x0 + 0.45, -0.95, 0.12, 0.24, fy + 0.7, fy + 0.8, 'bronze', 6, true, 'basalt_dark');
        break;
      }
      case 'oil': {
        if (roomOk) for (let i = 0; i < (L > 3.2 ? 3 : 2); i++) { const u = h.x0 + 0.6 + i * 1.05; drum(E, c, u, back + 0.65, 0.3, 0.48, fy, fy + 0.6, 'terracotta', 8, false); drum(E, c, u, back + 0.65, 0.48, 0.3, fy + 0.6, fy + 1.05, 'terracotta', 8, true, 'timber'); }
        box(E, c, h.x0 + 0.1, h.x0 + 1.3, -0.6, -0.12, fy, fy + 0.85, 'brick', 'fblrt');
        for (let i = 0; i < 3; i++) drum(E, c, h.x0 + 0.35 + i * 0.32, -0.36, 0.06, 0.09, fy + 0.85, fy + 1.05 + i * 0.05, 'bronze_dark', 5);
        break;
      }
      case 'grain': {
        if (roomOk) for (let i = 0; i < 3; i++) { // bins, each of another kind
          const w = (L - 0.5) / 3, u = h.x0 + 0.2 + i * w;
          box(E, c, u, u + w - 0.08, back + 0.05, back + 0.95, fy, fy + 0.7, 'timber', 'flr'); box(E, c, u, u + w - 0.08, back + 0.05, back + 0.95, fy + 0.6, fy + 0.64, ['sand', 'hay', 'tufa'][i], 't');
        }
        drum(E, c, h.x0 + 0.5, -0.7, 0.24, 0.21, fy, fy + 0.35, 'wood_weathered', 7, true, 'sand'); // the measure
        break;
      }
      case 'carpenter': {
        box(E, c, h.x0 + 0.2, h.x0 + 2.0, -1.2, -0.7, fy + 0.68, fy + 0.76, 'timber', 'fblrt');
        for (const u of [h.x0 + 0.4, h.x0 + 1.8]) box(E, c, u - 0.05, u + 0.05, -1.15, -0.75, fy, fy + 0.68, 'timber', 'fblr');
        box(E, c, h.x0 + 0.5, h.x0 + 1.7, -1.05, -0.9, fy + 0.76, fy + 0.84, 'sand', 'fblrt');
        if (roomOk) for (let i = 0; i < 4; i++) box(E, c, h.x1 - 0.4 - i * 0.24, h.x1 - 0.2 - i * 0.24, back + 0.05, back + 0.12, fy, fy + 1.6 + r() * 0.8, i % 2 ? 'timber' : 'wood_weathered', 'flrt');
        break;
      }
      case 'leather': {
        if (roomOk) { for (let i = 0; i < 3; i++) box(E, c, h.x0 + 0.2, h.x0 + 1.5 - i * 0.1, back + 0.1, back + 0.9, fy + i * 0.12, fy + 0.11 + i * 0.12, HIDE[i % HIDE.length], 'flrt'); }
        box(E, c, h.x1 - 1.4, h.x1 - 0.3, -1.0, -0.5, fy, fy + 0.8, 'timber', 'fblrt'); box(E, c, h.x1 - 1.2, h.x1 - 0.5, -0.95, -0.55, fy + 0.8, fy + 0.83, HIDE[Math.floor(r() * HIDE.length)], 't');
        break;
      }
      case 'mason': {
        if (roomOk) { box(E, c, h.x0 + 0.3, h.x0 + 1.2, back + 0.2, back + 0.8, fy, fy + 0.55, 'marble', 'fblrt'); drum(E, c, h.x1 - 0.8, back + 0.7, 0.24, 0.21, fy, fy + 1.5, 'marble', 8); }
        box(E, c, h.x0 + 0.5, h.x0 + 1.2, -0.85, -0.6, fy, fy + 1.0, 'marble', 'fblrt'); // a gravestone under way
        for (let i = 0; i < 4; i++) box(E, c, h.x0 + 0.4 + i * 0.27, h.x0 + 0.5 + i * 0.27, -0.5 + (i % 2) * 0.14, -0.41 + (i % 2) * 0.14, fy, fy + 0.06, 'marble', 'frt');
        break;
      }
      case 'florist': {
        box(E, c, h.x0 + 0.1, h.x0 + 1.6, -0.75, -0.15, fy, fy + 0.75, 'timber', 'fblrt');
        for (let i = 0; i < 3; i++) drum(E, c, h.x0 + 0.38 + i * 0.46, -0.45, 0.19, 0.02, fy + 0.75, fy + 0.93, BLOOM[(i + Math.floor(r() * 4)) % BLOOM.length], 6, false);
        if (roomOk) for (let i = 0; i < 3; i++) drum(E, c, h.x0 + 0.5 + (i * (L - 1)) / 2, back + 0.5, 0.17, 0.26, fy, fy + 0.5, 'terracotta', 6, true, i % 2 ? 'foliage_laurel' : 'foliage_shrub');
        break;
      }
      default: break;
    }
    E.solid = true;
  }

  /** Trades that hang a striped awning out as often as a cook-shop does. */
  const AWNED = new Set(['oil', 'grain', 'cobbler', 'barber', 'bookseller', 'jeweller', 'perfumer']);
  /** Trades with something in the opening itself, which shows also where there is no room behind it. */
  const AT_FRONT = new Set(['thermopolium', 'cloth', 'fullery', 'dyer', 'cobbler', 'bookseller', 'jeweller', 'perfumer', 'oil', 'florist']);

  /** Wares and signs on the front of a shop, on the footway (v up to 0.6): life props, dropped first over the cap. */
  function front(E, c, kind, o) {
    const { h, hw, yG, r } = o;
    const side = r() < 0.5 ? 0 : 1; // wares stand beside the opening, never across it
    const ux = side ? h.x1 - 0.3 : h.x0 + 0.3, dir = side ? -1 : 1;
    E.solid = false;
    switch (kind) {
      case 'greengrocer':
        basket(E, c, ux, 0.45, yG, 'foliage_shrub'); basket(E, c, ux + dir * 0.55, 0.45, yG, 'terracotta'); crate(E, c, ux, 0.5, yG + 0.3, 'sand');
        basket(E, c, ux + dir * 0.55, 0.5, yG + 0.36, 'sand');
        break;
      case 'bakery': basket(E, c, ux, 0.45, yG, 'sand'); box(E, c, ux + dir * 0.6 - 0.2, ux + dir * 0.6 + 0.2, 0.3, 0.6, yG, yG + 0.5, 'tufa', 'fblrt'); break;
      case 'potter':
        for (let i = 0; i < 4; i++) pot(E, c, ux + dir * i * 0.34, 0.45, yG, 0.34);
        for (let i = 0; i < 3; i++) pot(E, c, ux + dir * (0.17 + i * 0.34), 0.45, yG + 0.34, 0.3);
        pot(E, c, ux + dir * 0.34, 0.45, yG + 0.64, 0.28);
        break;
      case 'tavern': box(E, c, ux - 0.7, ux + 0.7, 0.2, 0.6, yG, yG + 0.42, 'travertine', 'fblrt'); break;
      case 'fullery': drum(E, c, ux, 0.5, 0.42, 0.46, yG, yG + 0.6, 'timber', 8, false); break;
      case 'smith': box(E, c, ux - 0.25, ux + 0.25, 0.25, 0.55, yG, yG + 0.35, 'basalt_dark', 'fblrt'); break;
      case 'wine': for (let i = 0; i < 3; i++) drum(E, c, ux + dir * i * 0.36, 0.4, 0.15, 0.2, yG, yG + 0.85, 'terracotta', 6); break;
      case 'oil': for (let i = 0; i < 2; i++) { drum(E, c, ux + dir * i * 0.5, 0.4, 0.12, 0.24, yG, yG + 0.35, 'terracotta', 6, false); drum(E, c, ux + dir * i * 0.5, 0.4, 0.24, 0.07, yG + 0.35, yG + 0.72, 'terracotta', 6); } break; // the round oil jars of Baetica
      case 'grain': for (let i = 0; i < 2; i++) { drum(E, c, ux + dir * i * 0.52, 0.38, 0.22, 0.24, yG, yG + 0.5, 'hemp', 6, true, i ? 'hay' : 'sand'); } break;
      case 'cobbler': box(E, c, ux - 0.35, ux + 0.35, 0.2, 0.55, yG, yG + 0.45, 'timber', 'fblrt'); for (let i = 0; i < 2; i++) shoe(E, c, ux - 0.16 + i * 0.32, 0.38, yG + 0.45, HIDE[(i + 1) % HIDE.length]); break;
      case 'barber': box(E, c, ux - 0.6, ux + 0.6, 0.2, 0.55, yG, yG + 0.42, 'timber', 'fblrt'); break;
      case 'bookseller': capsa(E, c, ux, 0.4, yG); capsa(E, c, ux + dir * 0.42, 0.42, yG); break;
      case 'mason': box(E, c, ux - 0.35, ux + 0.35, 0.18, 0.6, yG, yG + 0.45, 'marble', 'fblrt'); box(E, c, ux + dir * 0.55 - 0.12, ux + dir * 0.55 + 0.12, 0.2, 0.5, yG, yG + 0.85, 'marble', 'fblrt'); break;
      case 'florist': for (let i = 0; i < 2; i++) { drum(E, c, ux + dir * i * 0.55, 0.42, 0.2, 0.26, yG, yG + 0.34, 'hemp', 6, false); drum(E, c, ux + dir * i * 0.55, 0.42, 0.25, 0.05, yG + 0.32, yG + 0.5, BLOOM[Math.floor(r() * BLOOM.length)], 6, false); } break;
      case 'perfumer': box(E, c, ux - 0.18, ux + 0.18, 0.25, 0.55, yG, yG + 0.7, 'marble_cipollino', 'fblrt'); drum(E, c, ux, 0.4, 0.06, 0.14, yG + 0.7, yG + 0.8, 'bronze', 6); break;
      case 'carpenter': for (let i = 0; i < 3; i++) box(E, c, ux + dir * i * 0.24 - 0.1, ux + dir * i * 0.24 + 0.1, 0.02, 0.08, yG, yG + 1.7 + r() * 0.5, i % 2 ? 'timber' : 'sand', 'flrt'); break;
      default: break;
    }
    E.solid = true;
  }

  /**
   * One shop bay's trade fittings and street life. `o`: { h, xm, hw, x0, x1, fy, deep, roomOk, R, street, cls, drop, sunk,
   * yG (ground outside), yTop (opening top), D, r, lifeK, b }. Returns true when it drew its own awning (the K20 awning is
   * then skipped).
   */
  function fit(E, F, kind, o) {
    const tr = TRADES[kind], D = o.D, c = faceCtx(F), r = o.r, h = o.h;
    let awn = false;
    if (tr && tr.flue && r() < tr.flue && o.b) o.b.flueWant = true;
    if (tr && D.fittings && (o.roomOk || AT_FRONT.has(kind))) {
      E.mark = o.mark || 0;
      interior(E, c, kind, o);
      E.mark = 0;
    }
    if (!o.street || !D.life || o.sunk || o.drop > 0.45) return awn;
    const wide = o.cls !== 'alley';
    const lim = Number.isFinite(o.top) ? o.top - 0.25 : Infinity; // nothing goes above the wall it hangs on
    const lifeK = Math.min(2, o.lifeK || 1);
    // cloth on a line above the opening: the dye shop's colours, the fullery's whites, the cloth seller's wares
    if (kind === 'fullery' || kind === 'dyer' || kind === 'cloth') {
      const y = Math.min(h.y1 + 0.55, lim - 0.1), n = Math.max(3, Math.round((h.x1 - h.x0) / 0.7));
      box(E, c, h.x0 - 0.1, h.x1 + 0.1, 0.38, 0.42, y - 0.03, y + 0.01, 'timber', 'ft');
      arms(E, c, [h.x0 - 0.08, h.x1 + 0.08], 0, 0.42, y - 0.01);
      const du = (h.x1 - h.x0) / n;
      for (let i = 0; i < n; i++) {
        const key = kind === 'fullery' ? (r() < 0.8 ? 'stucco_white' : 'cloth') : kind === 'dyer' ? DYE[Math.floor(r() * DYE.length)] : CLOTH[Math.floor(r() * CLOTH.length)];
        cloth(E, c, h.x0 + i * du + 0.06, h.x0 + (i + 1) * du - 0.06, 0.4, y - 0.9 - r() * 0.5, y, key);
      }
    } else if (kind === 'leather' || kind === 'butcher' || kind === 'florist') {
      // hides, joints or garlands on a rail over the opening
      const y = Math.min(h.y1 - 0.1, lim - 0.1), n = kind === 'leather' ? 3 : 4, du = (h.x1 - h.x0) / n;
      box(E, c, h.x0 - 0.05, h.x1 + 0.05, 0.2, 0.24, y - 0.03, y + 0.01, kind === 'butcher' ? 'bronze_dark' : 'timber', 'ft');
      arms(E, c, [h.x0 - 0.03, h.x1 + 0.03], 0, 0.24, y - 0.01);
      for (let i = 0; i < n; i++) {
        const u = h.x0 + (i + 0.5) * du;
        if (kind === 'leather') cloth(E, c, u - du * 0.4, u + du * 0.4, 0.22, y - 0.75 - r() * 0.3, y, HIDE[(i + Math.floor(r() * 3)) % HIDE.length]);
        else if (kind === 'butcher') joint(E, c, u, 0.22, y, 0.45 + r() * 0.3, i);
        else if (i < n - 1) garland(E, c, u, u + du, 0.25, y, BLOOM[(i + Math.floor(r() * 4)) % BLOOM.length]);
      }
    } else if (wide && (AWNED.has(kind) || kind === 'greengrocer' || kind === 'thermopolium' || kind === 'tavern' || kind === 'shop') && r() < (kind === 'shop' ? 0.3 : 0.55) * lifeK && o.yG < h.y1 - 0.9 && lim > h.y1 + 0.35) {
      awning(E, c, h.x0 - 0.2, h.x1 + 0.2, Math.min(h.y1 + 0.5, lim - 0.1), h.y1 - 0.35, 1.25, o.yG, STRIPE[Math.floor(r() * STRIPE.length)]);
      awn = true;
    }
    if (tr && wide) front(E, c, kind, o);
    if (tr && r() < 0.6) blade(E, c, r() < 0.5 ? h.x0 - 0.3 : h.x1 + 0.3, Math.min(h.y1 + 0.15, lim - 0.5), tr.sign, kind, r);
    E.solid = true;
    return awn;
  }

  // ------------------------------------------------------------------ the rest of the street
  /** A line strung between two bays of an upper floor, on short arms from the wall, with the washing of a house of `tier`. */
  function windowLine(E, F, x0, x1, y, r, tier) {
    const c = faceCtx(F);
    E.solid = false;
    box(E, c, x0 - 0.02, x0 + 0.02, 0, 0.45, y - 0.03, y + 0.03, 'timber', 'ft');
    box(E, c, x1 - 0.02, x1 + 0.02, 0, 0.45, y - 0.03, y + 0.03, 'timber', 'ft');
    washline(E, c, x0, x1, 0.45, y, r, { tier, room: y - F.floorY - 2.2 });
    E.solid = true;
  }
  /** A painted notice, a motto or scratched lines on a blank bay round u, in a field w wide from y0 to y1. `bare`: only scratched ones. */
  function notice(E, F, u, y0, y1, w, bare) {
    if (!Rome.writing) return;
    const c = faceCtx(F), p = c.P(u, 0, 0), entry = Rome.writing.wallText(p[0], p[2], bare);
    const solid = E.solid;
    E.solid = false;
    text(E, c, u, entry.k === 'g' ? y0 + 0.35 : (y0 + y1) / 2, w, entry.k === 'g' ? 0.6 : y1 - y0, entry);
    E.solid = solid;
  }
  /** The written sign of a shop of `kind`, round u in a field w wide from y0 to y1. Nothing if the trade has none, or none that is not in `used` (the house's signs so far). */
  function sign(E, F, kind, u, y0, y1, w, used) {
    const c = faceCtx(F), p = c.P(u, 0, 0), entry = Rome.writing && y1 - y0 > 0.35 && w > 0.8 ? Rome.writing.signText(kind, p[0], p[2], used) : null;
    if (!entry) return;
    if (used) used.add(entry);
    const solid = E.solid;
    E.solid = false;
    text(E, c, u, (y0 + y1) / 2, w, y1 - y0, entry);
    E.solid = solid;
  }

  /** Props of a yard or terrace that are generated here (blocks.js YARD_PART with model 'js'): [half length, half depth]. */
  const YARD_PROPS = { washline: [1.5, 0.15], drying_rack: [1.3, 0.3], dye_vats: [1.2, 0.5] };
  function yardProp(E, key, p, along, ay, y, r, Hf, tier) {
    const c = frameCtx(p, along, ay);
    const hl = YARD_PROPS[key][0];
    // a post stands on the ground under it, whatever the slope; the rail or line is level at the higher foot
    const foot = (u) => { if (!Hf) return y; const q = c.P(u, 0, 0); return Math.min(y, Hf(q[0], q[2]) + 0.08); };
    const y0 = Hf ? Math.max(y, ...[-hl, hl].map((u) => { const q = c.P(u, 0, 0); return Hf(q[0], q[2]) + 0.08; })) : y;
    y = y0;
    E.solid = false;
    if (key === 'washline') {
      for (const u of [-hl, hl]) box(E, c, u - 0.04, u + 0.04, -0.04, 0.04, foot(u), y + 2.0, 'timber', 'fblrt');
      washline(E, c, -hl, hl, 0, y + 1.9, r, { tier, room: 1.7 });
    } else if (key === 'drying_rack') {
      for (const u of [-hl, hl]) box(E, c, u - 0.05, u + 0.05, -0.05, 0.05, foot(u), y + 1.9, 'timber', 'fblrt');
      box(E, c, -hl, hl, -0.04, 0.04, y + 1.75, y + 1.83, 'timber', 'fbt');
      box(E, c, -hl, hl, -0.04, 0.04, y + 1.0, y + 1.06, 'timber', 'fbt');
      for (let i = 0; i < 4; i++) cloth(E, c, -hl + 0.2 + i * 0.62, -hl + 0.7 + i * 0.62, 0.0, y + 0.75 + r() * 0.2, y + 1.75, r() < 0.7 ? 'stucco_white' : CLOTH[Math.floor(r() * CLOTH.length)]);
    } else if (key === 'dye_vats') {
      for (let i = 0; i < 3; i++) {
        drum(E, c, -0.8 + i * 0.8, 0, 0.34, 0.38, y, y + 0.7, 'terracotta', 6, false);
        drum(E, c, -0.8 + i * 0.8, 0, 0.33, 0.33, y + 0.65, y + 0.67, DYE[Math.floor(r() * DYE.length)], 6);
      }
    }
    E.solid = true;
  }

  const COUNTER = 3.3; // m from its origin to the far end of the K20 counter, which stands along the right wall of a bar

  Rome.shoplife = { TRADES, COUNTER, MARK, isShop, afterDark, folds, away, shutters, lamps, shopWeights, workshopWeights, fit, ladder, LADDER, windowLine, notice, sign, yardProp, YARD_PROPS, faceCtx, frameCtx, washline, box, leaf, swungLeaf, surround };
})(window.Rome);
