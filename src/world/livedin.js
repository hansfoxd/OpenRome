/**
 * Lived-in houses: the small things that say somebody lives behind a window. Bedding put out to air,
 * flowerpots, a jar, a caged bird, strings of onions, a cloth let down against the sun, and plaster that was mended or has
 * fallen off.
 *
 * None of it is in the mesh of a chunk. While a near chunk is drawn, world/blocks.js says where its windows, balcony rails and bare
 * walls are (`Emit.nook`, handed on in `mesh.userData.nooks`); `store` keeps them with the chunk, and `things` chooses, by place, what is
 * there. render/livedin.js draws the things near the camera, so 21,000 houses cost no more than the few in sight. Nothing is
 * stored and no house moves: a saved district (plan/districts.js) needs no new save. Grade D; shares and hours are estimates.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Chance of each thing at a window, by the repair of the house. At most one stands on a sill; a blind comes on top of that. */
    window: {
      shabby: { bedding: 0.12, pots: 0.12, onions: 0.09, jar: 0.05, cage: 0.03 },
      ordinary: { bedding: 0.13, pots: 0.18, onions: 0.05, jar: 0.04, cage: 0.04 },
      'well kept': { bedding: 0.06, pots: 0.24, onions: 0, jar: 0.02, cage: 0.04 },
    },
    blind: { shabby: 0.08, ordinary: 0.14, 'well kept': 0.2 },
    /** Of the bays of a balcony, with bedding over the rail. */
    rail: 0.3,
    /** Of the bare stretches of a plastered wall, with a mended or a fallen patch; and of those of brick. */
    patch: { shabby: 0.5, ordinary: 0.17, 'well kept': 0.03 }, brickPatch: 0.12,
    /** Of the patches of a shabby house, those where the plaster is off; of the others. */
    fallen: 0.6, fallenElse: 0.25,
    /** Hours: bedding goes out in the first hours and comes in one house after the other; a cage hangs out by day. */
    air: [[6, 7.5], [10, 13]], cageOut: [6.5, 19],
  };

  const BEDS = [['woolRed', 'woolOchre'], ['woolUndyed', 'woolBrown'], ['woolBlue', 'woolWhite'], ['woolOchre', 'woolGreen']];
  const BLINDS = [['cloth', 'cloth'], ['painted_red', 'stucco_white'], ['stucco_ochre', 'cloth']];
  /** Outlines of a patch about 1 m across: how far its edge is from the middle, in steps round it. */
  const EDGES = [[0.39, 0.34, 0.46, 0.36, 0.33, 0.46, 0.67, 0.62, 0.61, 0.39, 0.51, 0.41, 0.37], [0.34, 0.39, 0.67, 0.63, 0.62, 0.62, 0.38, 0.42, 0.55, 0.59, 0.64, 0.65, 0.33], [0.54, 0.57, 0.5, 0.37, 0.49, 0.34, 0.67, 0.65, 0.52, 0.42, 0.66, 0.53, 0.65]];

  // ------------------------------------------------------------------ shapes
  /** A point `u` along the wall, `v` out of it, at height `y`; `sway`: how far it moves in the wind (render/textures.js). */
  const at = (u, v, y, sway) => { const p = [u, y, -v]; if (sway) p[4] = sway; return p; };

  /** A mattress or a blanket folded over a sill or a rail, its fold 0.1 m out: it hangs down in front. */
  function bed(s, main, band) {
    const w = 0.36, back = -0.16, f = 0.1, t = 0.075, low = -0.52, k = 0.12;
    const box = (u0, u1, v0, v1, y0, y1, key, sway) => s.hexa([at(u0, v0, y0, sway), at(u1, v0, y0, sway), at(u1, v1, y0, sway), at(u0, v1, y0, sway), at(u0, v0, y1), at(u1, v0, y1), at(u1, v1, y1), at(u0, v1, y1)], key);
    box(-w, w, back, f + t, 0.012, t + 0.012, main);
    box(-w, w, f + 0.01, f + t, low + 2 * k, 0.02, main);
    box(-w - 0.004, w + 0.004, f + 0.006, f + t + 0.006, low + k, low + 2 * k, band);
    box(-w, w, f + 0.01, f + t, low, low + k, main, k);
  }

  function pot(s, u, v, r, h, key) { s.turn(u, 0.01, -v, [[r * 0.65, 0], [r, h * 0.85], [r * 1.12, h * 0.85], [r * 1.12, h]], 6, key || 'terracotta'); }
  /** Leaves in a clump round (u, v), from height y up. */
  function bush(s, u, v, y, r, h, key) { s.turn(u, y, -v, [[r * 0.5, 0], [r, h * 0.4], [r * 0.75, h * 0.8], [0, h]], 5, key); }

  const SHAPES = {
    herbs(s) {
      pot(s, -0.2, -0.05, 0.095, 0.17); bush(s, -0.2, -0.05, 0.16, 0.14, 0.22, 'foliage_shrub');
      pot(s, 0.12, -0.04, 0.08, 0.14); bush(s, 0.12, -0.04, 0.13, 0.1, 0.32, 'foliage_olive');
    },
    roses(s) {
      pot(s, 0.02, -0.05, 0.11, 0.2); bush(s, 0.02, -0.05, 0.18, 0.18, 0.34, 'foliage_laurel');
      for (const [u, v, y, k] of [[-0.11, 0.06, 0.32, 'crop_rose'], [0.09, 0.08, 0.36, 'crop_rose'], [0.02, 0.03, 0.47, 'crop_rose'], [0.17, 0, 0.29, 'crop_rose']]) s.box(u, y, -v, 0.07, 0.06, 0.07, k, u * 9);
    },
    trough(s) {
      s.box(0, 0.01, 0.04, 0.62, 0.15, 0.17, 'terracotta');
      for (const [u, h] of [[-0.21, 0.15], [0, 0.2], [0.2, 0.13]]) bush(s, u, -0.03, 0.14, 0.13, h, u ? 'crop_green' : 'foliage_shrub');
      for (const [u, y, k] of [[-0.24, 0.27, 'woolPurple'], [-0.12, 0.24, 'woolPurple'], [0.05, 0.31, 'stucco_white'], [0.17, 0.25, 'woolPurple'], [0.26, 0.23, 'stucco_white']]) s.box(u, y, -0.03, 0.05, 0.05, 0.05, k, u * 7);
      for (const u of [-0.17, 0.13]) s.bar(at(u, 0.05, 0.15), at(u + 0.05, 0.13, -0.2), [0.09, 0.03], 'foliage_vine'); // some trails over the edge
    },
    jar(s) {
      s.turn(-0.12, 0.01, 0.06, [[0.06, 0], [0.12, 0.12], [0.11, 0.2], [0.05, 0.27], [0.07, 0.31]], 7, 'terracotta');
      s.turn(0.12, 0.01, 0.04, [[0.035, 0], [0.055, 0.08]], 6, 'terracotta');
    },
    /** A wicker cage on a bracket beside the head of the window, with a bird in it. */
    cage(s) {
      const v = 0.3, y = 0.62, r = 0.14, n = 7, h = 0.24;
      s.bar(at(0, 0, 1.16), at(0, v + 0.02, 1.16), 0.03, 'cartIron'); s.bar(at(0, 0, 1.0), at(0, v * 0.6, 1.15), 0.02, 'cartIron');
      s.bar(at(0, v, 1.16), at(0, v, y + h + 0.1), 0.012, 'hemp');
      for (const q of [0, h]) s.turn(0, y + q, -v, [[r, 0], [r, 0.022]], n, 'hemp');
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, p = (k, e) => at(Math.cos(a) * r * k, v + Math.sin(a) * r * k, y + e);
        s.bar(p(0.96, 0), p(0.96, h), 0.009, 'hemp'); s.bar(p(0.96, h), p(0, h + 0.11), 0.009, 'hemp');
      }
      s.bar(at(-r, v, y + 0.09), at(r, v, y + 0.09), 0.012, 'timber');
      s.loft([[-v - 0.05, y + 0.17, 0.018, 0.018], [-v - 0.01, y + 0.14, 0.03, 0.035], [-v + 0.09, y + 0.09, 0.01, 0.012]], 5, 'woolYellow');
    },
    /** Onions and garlic, plaited and hung beside the window to dry. */
    onions(s) {
      for (const [u, n, key] of [[0, 6, 'woolRust'], [0.17, 5, 'stucco_white']]) {
        s.bar(at(u, 0.05, 0.02), at(u, 0.05, -n * 0.085 - 0.03), 0.02, 'hay');
        for (let i = 0; i < n; i++) s.turn(u + (i % 2 ? 0.028 : -0.028), -0.09 - i * 0.085, -0.065, [[0.012, 0], [0.045, 0.035], [0, 0.085]], 5, key);
      }
    },
  };
  /** A cloth from over the window head, held out by two rods: `w` by `h` is the window that the shape is made for, stretched to fit. */
  const WIN = [0.9, 1.3];
  function blind(s, [a, b]) {
    const w = WIN[0] / 2 + 0.14, top = WIN[1] + 0.12, out = 0.72, fall = 0.6, n = 5;
    for (let i = 0; i < n; i++) {
      const u0 = -w + (2 * w * i) / n, u1 = -w + (2 * w * (i + 1)) / n, key = i % 2 ? b : a, q = [at(u0, 0.03, top), at(u1, 0.03, top), at(u1, out, top - fall), at(u0, out, top - fall)];
      s.face(q, at(0, 0, 0), key);
      s.face(q.map(([x, y, z]) => [x, y - 0.012, z]), at(0, out, top + 3), key);
      const hem = [q[3], q[2], at(u1, out, top - fall - 0.16, 0.3), at(u0, out, top - fall - 0.16, 0.3)];
      s.face(hem, at(0, 0, top - fall), key); s.face(hem, at(0, 9, top - fall), key);
    }
    for (const u of [-w, w]) s.bar(at(u, 0.02, top - fall - 0.12), at(u, out, top - fall), 0.025, 'timber');
    s.bar(at(-w - 0.03, out, top - fall), at(w + 0.03, out, top - fall), 0.03, 'timber');
  }
  /** Mended plaster (`rim` null), or bare masonry in a ragged rim of the older coat. */
  function patch(s, edge, key, rim) {
    const n = edge.length, ring = (k, v) => edge.map((r, i) => { const a = ((i + 0.3) / n) * Math.PI * 2; return at(Math.cos(a) * r * k, v, Math.sin(a) * r * k); });
    const fan = (k, v, c) => { const q = ring(k, v), m = at(0, v, 0); for (let i = 0; i < n; i++) s.face([m, q[i], q[(i + 1) % n]], at(0, -1, 0), c); };
    if (rim) fan(1.14, 0.012, rim);
    fan(1, rim ? 0.02 : 0.013, key);
  }

  /** The things: name -> { draw(shaper), sway (cloth: moves in the wind, casts a shadow), flat (keeps its thickness as it fades), when }. `when`: 'air', 'sun', 'day', or always there. */
  const KINDS = {};
  BEDS.forEach(([a, b], i) => { KINDS['bed' + i] = { draw: (s) => bed(s, a, b), sway: true, when: 'air' }; });
  BLINDS.forEach((pair, i) => { KINDS['blind' + i] = { draw: (s) => blind(s, pair), sway: true, when: 'sun' }; });
  for (const k in SHAPES) KINDS[k] = { draw: SHAPES[k], when: k === 'cage' ? 'day' : null };
  EDGES.forEach((e, i) => {
    KINDS['mended' + i] = { draw: (s) => patch(s, e, 'plaster_patch', null), flat: true };
    KINDS['fallen' + i] = { draw: (s) => patch(s, e, 'brick_old', 'plaster_grey'), flat: true };
  });
  KINDS.rebuilt = { draw: (s) => patch(s, EDGES[1], 'brick_pale', null), flat: true };
  const POTS = ['herbs', 'roses', 'trough'];

  // ------------------------------------------------------------------ what is where
  /** Numbers from 0 to 1 that belong to a place. */
  function rngAt(n) {
    return Rome.blocks.rng(Rome.blocks.h2(Math.round(n.x * 20) + 65536, Math.round(n.z * 20) + 65536, Math.round(n.y * 10)));
  }
  const PLASTER = /^(plaster|stucco|daub)/, BRICK = /^brick/;

  /** The things at one nook: [{ kind, x, y, z, ox, oz, sx, sy (size), roll, rec }]. */
  function at1(n, out) {
    const r = rngAt(n), of = (list) => list[Math.floor(r() * list.length)];
    const put = (kind, u, v, y, sx, sy) => out.push({ kind, rec: n.rec, x: n.x - n.oz * u + n.ox * v, y: n.y + y, z: n.z + n.ox * u + n.oz * v, ox: n.ox, oz: n.oz, sx: sx || 1, sy: sy || sx || 1, roll: [r(), r()], size: 1, goal: -1, s: 0 });
    if (n.t === 'rail') {
      if (r() < settings.rail) put('bed' + Math.floor(r() * BEDS.length), (r() - 0.5) * (n.w - 0.8), n.out - 0.1, 0, 1.15);
    } else if (n.t === 'window') {
      if (n.busy) return;
      const W = settings.window[n.tier] || settings.window.ordinary, k = Math.min(1, (n.w - 0.06) / 0.78);
      if (n.shut) { if (r() < W.onions * 2) put('onions', n.w / 2 + 0.62, 0, n.h * 0.8); return; }
      let roll = r(), what = null;
      for (const key in W) { if (roll < W[key]) { what = key; break; } roll -= W[key]; }
      if (what === 'bedding') put('bed' + Math.floor(r() * BEDS.length), 0, 0, 0, k, 1);
      else if (what === 'pots') put(of(POTS), 0, 0, 0, k);
      else if (what === 'jar') put('jar', (r() - 0.5) * 0.3, 0, 0, k);
      else if (what === 'onions') put('onions', (r() < 0.5 ? -1 : 1) * (n.w / 2 + 0.56), 0, n.h * 0.85);
      else if (what === 'cage') put('cage', (r() < 0.5 ? -1 : 1) * (n.w / 2 + 0.3), 0, n.h - 1.1);
      if (what !== 'cage' && n.h > 1 && r() < (settings.blind[n.tier] || 0)) put('blind' + Math.floor(rngAt({ x: n.ox * 7, z: n.oz * 7, y: n.rec.length })() * BLINDS.length), 0, 0, 0, n.w / WIN[0], n.h / WIN[1]);
    } else if (n.t === 'wall' && n.w > 0.75 && n.h > 0.9) {
      const plaster = PLASTER.test(n.key);
      if (!plaster && !BRICK.test(n.key)) return;
      if (r() >= (plaster ? settings.patch[n.tier] || 0 : n.tier === 'shabby' ? settings.brickPatch : 0)) return;
      const most = Math.min(n.w, n.h) / 1.5, k = Math.min(most, 0.55 + r() * 0.95), off = r() < (n.tier === 'shabby' ? settings.fallen : settings.fallenElse);
      const wide = Math.min(n.w / (1.5 * k), 0.8 + r() * 0.9); // as broad as the wall allows
      put(plaster ? (off ? 'fallen' : 'mended') + Math.floor(r() * EDGES.length) : 'rebuilt', (r() - 0.5) * (n.w - 1.5 * k * wide), 0, 0.75 * k + r() * (n.h - 1.5 * k), k * wide, k);
    }
  }

  function things(nooks) {
    const out = [];
    for (const n of nooks) at1(n, out);
    return out;
  }

  /** Is `it` out at this hour and in this weather? `sky`: render/sky.js; `sun`: the way to the sun. */
  function isOut(it, sky, sun) {
    const when = KINDS[it.kind].when;
    if (!when) return true;
    const h = sky.hour, [a, b] = it.roll;
    if (sky.w.rain > 0.3) return false;
    if (when === 'day') return h > settings.cageOut[0] + a && h < settings.cageOut[1] - b;
    if (when === 'air') { const [on, off] = settings.air; return h > on[0] + a * (on[1] - on[0]) && h < off[0] + b * (off[1] - off[0]); }
    // against the sun: while it shines on this wall
    return sky.sunElevation > 12 && sky.w.direct > 0.5 && sun.x * it.ox + sun.z * it.oz > 0.12 + a * 0.12;
  }

  /** By chunk key, as a near chunk comes and goes (world/factories.js). */
  const store = {
    chunks: new Map(), // key -> { nooks, things (once somebody is near), x, z }
    turn: 0, // goes up with every change
    set(key, nooks) {
      if (nooks && nooks.length) this.chunks.set(key, { nooks, things: null, x: nooks[0].x, z: nooks[0].z });
      else if (!this.chunks.delete(key)) return;
      this.turn++;
    },
    remove(key) { if (this.chunks.delete(key)) this.turn++; },
  };

  Rome.livedin = { settings, KINDS, things, isOut, store };
})(window.Rome);
