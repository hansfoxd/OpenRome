/**
 * The monumental frontage: what stands along the processional street and beside the
 * Forum in a `neighbourhoods` zone of density `monumental`. Three types, all inferred (grade D, no ancient names):
 *   market        shops behind a tall stone arcade, one or two storeys above it
 *   horrea_court  a warehouse round a court behind the same arcade, entered by a portal with a pediment
 *   hall          a public hall of one tall storey behind a columned porch
 * The arcade, its covered walk and the stepped platform they stand on run from building to building, so the street
 * reads as one long front; where the ground climbs, steps inside the walk join one floor to the next.
 *
 * Part of the neighbourhood blocks (world/blocks.js, S14): plan/blocks.js lays out the lots, `plan` here sets the
 * platforms of a street together, `shape` turns one lot into walls, faces and roof wings, `draw` emits them with the
 * helpers of blocks.js (`Rome.blockfill.kit`). Lengths in metres, estimates unless the spec says otherwise.
 */
(function (Rome) {
  'use strict';

  const K = Rome.blockfill.kit;
  const SL = Rome.shoplife;
  const { faceOf, rect, panel, reveal, room, box, rng, h2, pick, dist, lerp2 } = K;

  // ------------------------------------------------------------------ dimensions (K38)
  const BAY = 5.35, PIER = 1.35, THICK = 1.05; // pier centres and pier width of the Neronian arcade (Van Deman)
  const CROWN = 5.45, ARCHITRAVE = 5.7;
  /** Depth of the covered walk by the depth of the building behind the platform. */
  const WALKS = [[12.5, 5.6], [10.5, 4.6], [9, 3.6]];
  const MIN_STREET = 5; // m: a narrower street gets a plain front
  const STEP = { rise: 0.2, tread: 0.3, landing: 0.9, apron: 0.3, max: 12 };
  const STOREYS = { walk: [6.4, 5.0, 3.6], plain: [5.2, 4.4, 3.4], hall: 9.6 };
  const RANGE = 16.5, REAR_COURT = 5, REAR = [7, 10]; // a deep lot: front range, paved court, a range at the back
  const WING = 6.5, SHOP_DEPTH = 5.6, COURT_MIN = 7;
  const COLUMN = { r: 0.48, top: 8.2, inset: 0.75 };
  const GABLE = [0.12, 0.3, 0.1, 0.12]; // a hall's raking cornice: above the tiles, below them, proud of the roof's edge; the top of the tympanum proud of the wall
  const SHOP = { h: 3.3, ceiling: 3.9, half: 1.65, room: 4.6, reveal: 0.25 };
  const WALK_CEILING = 0.55; // under the first floor
  const END = { crown: 4.9, wall: 0.5, parapet: 0.95 };

  // ------------------------------------------------------------------ shares (estimates)
  const TRADES = { shop: 30, cloth: 18, wine: 10, greengrocer: 10, potter: 5, thermopolium: 4, tavern: 3, craft: 6, shut: 3, jeweller: 1.2, perfumer: 1.2, bookseller: 0.6, florist: 0.8 };
  const UPPER = { loggia: 45, tall: 35, pair: 20 };
  const WORDS = { market: 'Arcaded shops', horrea_court: 'Warehouse round a court', hall: 'Public hall' };
  const STORIES = {
    market: 'Shops behind a stone arcade, with rooms above, on the processional street.',
    horrea_court: 'A warehouse round a court, with shops along its street front.',
    hall: 'A public hall behind a columned porch, open to the covered walk.',
  };
  /** Materials of a front: arcade, wall above, trim, wall behind the walk and its dado. */
  const LOOKS = {
    travertine: { arcade: 'travertine', wall: 'travertine', trim: 'marble', back: 'stucco_white', dado: 'painted_red' },
    brick: { arcade: 'travertine', wall: 'brick', trim: 'travertine', back: 'stucco_white', dado: 'painted_red' },
    stucco: { arcade: 'travertine', wall: 'stucco_white', trim: 'travertine', back: 'stucco_ochre', dado: 'painted_red' },
    store: { arcade: 'brick', wall: 'brick', trim: 'travertine', back: 'stucco_white', dado: 'painted_red' },
    hall: { arcade: 'marble', wall: 'stucco_white', trim: 'marble', back: 'marble_giallo', dado: 'marble_pavonazzetto' },
  };
  const LOOK_WEIGHTS = { travertine: 34, brick: 38, stucco: 28 };

  // ------------------------------------------------------------------ layout: platforms and walks
  /**
   * Sets the floor and the platform of every lot of a zone before the buildings are shaped. A front with a walk stands
   * on steps that take up the fall of the street; all platforms of one side of a street are equally deep, so the arcade
   * keeps one line. `top(lot, p)`: level of the street at p, or null; `H(x, z)`: the ground.
   */
  function plan(lots, top, H) {
    const lines = new Map();
    for (const lot of lots) {
      if (lot.type === 'vacant') continue;
      const [A, B] = lot.ring, n = Math.max(1, Math.ceil(lot.frontage / 2.5)), tops = [];
      const street = lot.front.line === 'street' && lot.front.width >= MIN_STREET;
      for (let i = 0; i <= n; i++) {
        const p = lerp2(A, B, i / n), t = street ? top(lot, p) : null;
        tops.push([i / n, t === null ? H(p[0], p[1]) + 0.05 : t]);
      }
      const hi = Math.max(...tops.map((t) => t[1])), lo = Math.min(...tops.map((t) => t[1]));
      const m = { tops, walk: 0, depth: 0, steps: 0, floorY: hi + (street ? STEP.rise : 0.12) };
      lot.mon = m;
      if (!street) continue;
      m.steps = Math.min(STEP.max, Math.max(1, Math.ceil((m.floorY - lo) / STEP.rise - 0.01)));
      m.need = STEP.landing + STEP.tread * (m.steps - 1) + STEP.apron;
      const k = lot.front.id;
      if (!lines.has(k)) lines.set(k, []);
      lines.get(k).push(lot);
    }
    for (const list of lines.values()) {
      const all = Math.max(...list.map((l) => l.mon.need));
      list.sort((a, b) => a.span[0] - b.span[0]);
      for (const lot of list) {
        const m = lot.mon, least = WALKS[WALKS.length - 1][0];
        const depth = lot.depth - all >= least ? all : lot.depth - m.need >= least ? m.need : 0;
        if (!depth) continue;
        m.depth = depth;
        m.walk = WALKS.find((w) => lot.depth - depth >= w[0])[1];
      }
      // who stands beside whom: the covered walks run on from one to the next
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        if (a.mon.walk && b.mon.walk && Math.abs(b.span[0] - a.span[1]) < 0.6) { a.mon.next = b; b.mon.prev = a; }
      }
    }
  }

  /** Fills building `b` for its lot: rings, faces, storeys, materials and the roof wings world/blocks.js reads. */
  function shape(b, lot, res) {
    const m = lot.mon, r = rng(h2(lot.seed, 7, 37));
    const [A, B] = lot.ring, [sA, sB] = lot.sides, [dA, dB] = lot.dirs;
    const across = (d) => [[A[0] + sA[0] * d / dA, A[1] + sA[1] * d / dA], [B[0] + sB[0] * d / dB, B[1] + sB[1] * d / dB]];
    const p = m.depth, avail = lot.depth - p;
    const [A1, B1] = across(p), [D0, C0] = across(lot.depth);
    b.mon = m;
    b.floorY = m.floorY;
    b.arcade = m.walk;
    b.platform = p ? [A, B, B1, A1] : null;
    // the sliver between the platform and the street's edge, paved by the platform's apron (`platform`)
    b.seam = p ? [...across(-lot.push - lot.gap), B, A] : null;
    const cls = lot.front.cls;
    const shell = (ring, role, court) => {
      const sg = Math.sign(Rome.geom.signedArea(ring)) || 1;
      const faces = ring.map((a, k) => {
        const c = ring[(k + 1) % 4], o = K.outward(a, c, sg);
        return Object.assign(role === 'front' && k === 0 ? { kind: 'street', cls, front: true } : K.classify(res, a, c, o, lot), { a, c, o });
      });
      return { ring, sg, faces, role, court };
    };
    b.shells = [];
    if (b.type === 'horrea_court') {
      const wf = m.walk ? m.walk + SHOP_DEPTH : WING;
      const court = K.offsetRing([A1, B1, C0, D0], [-wf, -WING, -WING, -WING]);
      if (court && K.quadWidth(court) >= COURT_MIN) { b.court = court; b.shells.push(shell([A1, B1, C0, D0], 'front', court)); }
      else b.type = 'market'; // no room for a court after all
    }
    if (b.type === 'hall' && !m.walk) b.type = 'market';
    if (b.type !== 'horrea_court') {
      const full = b.type === 'hall' ? 28 : RANGE + 3;
      let d = lot.depth;
      if (avail > full) {
        const left = avail - RANGE;
        d = p + (b.type === 'hall' ? 28 : RANGE);
        if (b.type === 'market' && left >= REAR_COURT + REAR[0]) {
          const back = Math.min(REAR[1], left - REAR_COURT), [D3, C3] = across(lot.depth - back), [D2, C2] = across(d);
          b.shells.push(shell([D3, C3, C0, D0], 'back', null));
          b.yard = [D2, C2, C3, D3];
        }
      }
      const [D1, C1] = across(d);
      b.shells.unshift(shell([A1, B1, C1, D1], 'front', null));
      if (d < lot.depth - 0.5 && !b.yard) b.yard = [D1, C1, C0, D0];
    }
    if (b.type === 'market') b.storeys = Math.max(2, Math.min(3, b.storeys));
    // storeys of each shell
    for (const s of b.shells) {
      const hs = b.type === 'hall' ? [STOREYS.hall] : s.role === 'back' ? STOREYS.plain.slice(0, 2) : (m.walk ? STOREYS.walk : STOREYS.plain).slice(0, b.type === 'market' ? b.storeys : 2);
      s.levels = [b.floorY];
      for (const h of hs) s.levels.push(s.levels[s.levels.length - 1] + h);
      s.eaves = s.levels[s.levels.length - 1];
    }
    if (b.type !== 'hall') b.storeys = b.shells[0].levels.length - 1;
    // the look: never the same as the neighbour before
    let look = b.type === 'hall' ? 'hall' : b.type === 'horrea_court' ? 'store' : pick(LOOK_WEIGHTS, r());
    if (m.prev && m.prev.mon.look === look && look !== 'hall' && look !== 'store') look = look === 'brick' ? 'travertine' : look === 'travertine' ? 'stucco' : 'brick';
    if (!m.walk && look === 'travertine') look = 'brick';
    m.look = look;
    m.upper = pick(UPPER, r());
    m.order = r() < 0.5 ? 'column' : 'pilaster';
    b.look = LOOKS[look];
    const bare = b.look.wall === 'brick', shade = K.brickOf(lot.seed);
    if (bare) b.look = Object.assign({}, b.look, { wall: shade, arcade: b.look.arcade === 'brick' ? shade : b.look.arcade });
    b.fin = { name: bare ? 'brick_bare' : 'ashlar', body: b.look.wall };
    b.groundKey = b.look.wall;
    b.brick = shade;
    // the roof wings (world/blocks.js `roof`)
    b.roof = b.type === 'hall' ? 'gable_end' : b.type === 'horrea_court' ? 'ring' : lot.corner ? 'hip' : r() < 0.25 ? 'terrace' : 'gable';
    r(); // once the roof's colour: kept, so that what is drawn by lot after it stays as it is
    b.roofKey = K.tileOf('well kept', lot.seed);
    b.inward = false; b.sag = 0; b.frame = false; b.patches = null;
    b.wings = [];
    for (const s of b.shells) {
      if (s.court) {
        const o = s.ring, i = s.court;
        for (let k = 0; k < 4; k++) {
          const f = s.faces[k];
          b.wings.push({ ring: [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], role: k === 0 ? 'front' : 'ring', sg: s.sg, eaves: s.eaves, courtEdge: 2,
            faces: [f, { kind: 'inner', o: [0, 0] }, { kind: 'court', o: [-f.o[0], -f.o[1]] }, { kind: 'inner', o: [0, 0] }] });
        }
      } else b.wings.push({ ring: s.ring, role: s.role, sg: s.sg, eaves: s.eaves, faces: s.faces });
    }
  }

  // ------------------------------------------------------------------ mouldings and openings
  const up = [0, 1, 0], down = [0, -1, 0];
  /** A straight moulding along face F: x0..x1, y0..y1, `out` proud of the wall, with its top and soffit. 6 to 10 triangles. */
  function band(E, F, x0, x1, y0, y1, out, key, ends) {
    const P = F.P;
    E.quad(P(x0, y0, out), P(x1, y0, out), P(x1, y1, out), P(x0, y1, out), F.n, key);
    E.quad(P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, out), P(x0, y1, out), up, key);
    if (out > 0.1) { const s = (q) => { q[3] = 0.55; return q; }; E.quad(s(P(x0, y0, 0)), s(P(x1, y0, 0)), P(x1, y0, out), P(x0, y0, out), down, key); }
    if (ends) box(E, F, x0, x1, 0, out, y0, y1, key, 'lr');
  }
  /** Architrave, plain frieze and cornice on the top `h` of a storey ending at yT. */
  function entablature(E, F, x0, x1, yT, h, proj, key, D) {
    if (!D.trim) { band(E, F, x0, x1, yT - h * 0.3, yT, proj, key, true); return; }
    // the architrave steps out going up and the frieze is flush with it: on a ledge this narrow the sun behind the building shines through
    const P = F.P, ya = yT - h, ym = yT - h * 0.72, yf = yT - h * 0.36;
    for (const [a, c, y0, y1] of [[0, 0.08, ya, ym], [0.08, 0.14, ym, yf]]) {
      E.quad(P(x0, y0, c), P(x1, y0, c), P(x1, y1, c), P(x0, y1, c), F.n, key);
      E.quad(P(x0, y0, a), P(x1, y0, a), P(x1, y0, c), P(x0, y0, c), down, key);
    }
    band(E, F, x0, x1, yT - h * 0.36, yT - h * 0.2, proj * 0.55, key, true);
    band(E, F, x0, x1, yT - h * 0.2, yT, proj, key, true);
  }
  /**
   * A wall panel x0..x1, y0..y1 with one round-headed opening: `xm` its middle, `hw` half its width, `spring` where the
   * arch begins, `sill` its foot (y0 if none), `thick` the depth of the opening. `inner` draws the wall's inside face
   * too, `glass` closes the opening with a dark window back.
   */
  function archPanel(E, F, x0, x1, y0, y1, a, key) {
    const { xm, hw, spring, thick } = a, sill = a.sill || y0, seg = a.seg || 8, P = F.P;
    const xl = xm - hw, xr = xm + hw, pts = [];
    for (let i = 0; i <= seg; i++) { const t = Math.PI * (1 - i / seg); pts.push([xm + hw * Math.cos(t), spring + hw * Math.sin(t)]); }
    const wall = (out, n) => {
      const q = (u0, u1, v0, v1) => { if (u1 - u0 > 1e-3 && v1 - v0 > 1e-3) E.quad(P(u0, v0, out), P(u1, v0, out), P(u1, v1, out), P(u0, v1, out), n, key); };
      q(x0, xl, y0, y1); q(xr, x1, y0, y1); q(xl, xr, y0, sill);
      for (let i = 0; i < seg; i++) E.quad(P(pts[i][0], pts[i][1], out), P(pts[i + 1][0], pts[i + 1][1], out), P(pts[i + 1][0], y1, out), P(pts[i][0], y1, out), n, key);
    };
    wall(0, F.n);
    if (a.inner) wall(-thick, [-F.o[0], 0, -F.o[1]]);
    const jamb = a.jamb || key, ex = [F.e[0], 0, F.e[1]], nex = [-F.e[0], 0, -F.e[1]];
    E.quad(P(xl, sill, 0), P(xl, spring, 0), P(xl, spring, -thick), P(xl, sill, -thick), ex, jamb);
    E.quad(P(xr, sill, 0), P(xr, spring, 0), P(xr, spring, -thick), P(xr, sill, -thick), nex, jamb);
    if (sill > y0 + 1e-3) E.quad(P(xl, sill, 0), P(xr, sill, 0), P(xr, sill, -thick), P(xl, sill, -thick), up, jamb);
    for (let i = 0; i < seg; i++) {
      const p = pts[i], q = pts[i + 1], mx = (p[0] + q[0]) / 2 - xm, my = (p[1] + q[1]) / 2 - spring;
      const s = (v) => { v[3] = 0.7; return v; };
      E.quad(P(p[0], p[1], 0), P(q[0], q[1], 0), s(P(q[0], q[1], -thick)), s(P(p[0], p[1], -thick)), [-F.e[0] * mx, -my, -F.e[1] * mx], jamb);
    }
    if (!a.glass) return;
    // one rectangle up to the crown: its corners are behind the wall, and the shader draws the room (render/openings.js)
    const m = E.mark, top = spring + hw;
    E.mark = Rome.openings.ARCH;
    E.quad(P(xl, sill, -thick), P(xr, sill, -thick), P(xr, top, -thick), P(xl, top, -thick), F.n, 'shadow');
    E.mark = m;
  }
  /** The moulded band round an arch and its keystone. */
  function archivolt(E, F, xm, hw, spring, w, out, key, seg) {
    const P = F.P, at = (i, r) => { const t = Math.PI * (1 - i / seg); return [xm + r * Math.cos(t), spring + r * Math.sin(t)]; };
    for (let i = 0; i < seg; i++) {
      const a = at(i, hw), b = at(i + 1, hw), c = at(i + 1, hw + w), d = at(i, hw + w);
      E.quad(P(a[0], a[1], out), P(b[0], b[1], out), P(c[0], c[1], out), P(d[0], d[1], out), F.n, key);
      const m = [(c[0] + d[0]) / 2 - xm, (c[1] + d[1]) / 2 - spring];
      E.quad(P(d[0], d[1], out), P(c[0], c[1], out), P(c[0], c[1], 0), P(d[0], d[1], 0), [F.e[0] * m[0], m[1], F.e[1] * m[0]], key);
    }
    box(E, F, xm - 0.22, xm + 0.22, 0, out + 0.09, spring + hw - 0.03, spring + hw + w + 0.1, key, 'flr');
  }
  /** A pilaster or a half column on face F centred at x, clipped to the face: base, shaft, capital. 26 to 34 triangles. */
  function order(E, F, x, w, y0, y1, proj, key, kind, D) {
    const x0 = Math.max(0, x - w / 2), x1 = Math.min(F.L, x + w / 2);
    if (x1 - x0 < 0.12) return;
    const s = (x0 > 0 ? 'l' : '') + (x1 < F.L ? 'r' : ''), base = Math.min(0.32, (y1 - y0) * 0.1), cap = Math.min(0.5, (y1 - y0) * 0.13);
    if (!D.trim) { box(E, F, x0, x1, 0, proj, y0, y1, key, 'f' + s); return; }
    box(E, F, Math.max(0, x0 - 0.07), Math.min(F.L, x1 + 0.07), 0, proj + 0.07, y0, y0 + base, key, 'ft' + s);
    if (kind === 'column' && x0 > 0 && x1 < F.L) {
      const r = w / 2, n = 6, pt = (i) => { const t = Math.PI * (1 - i / n); return [x + r * Math.cos(t), proj * 0.4 + r * Math.sin(t)]; };
      for (let i = 0; i < n; i++) {
        const a = pt(i), b = pt(i + 1), mx = (a[0] + b[0]) / 2 - x, mo = (a[1] + b[1]) / 2 - proj * 0.4;
        E.quad(F.P(a[0], y0 + base, a[1]), F.P(b[0], y0 + base, b[1]), F.P(b[0], y1 - cap, b[1]), F.P(a[0], y1 - cap, a[1]), [F.e[0] * mx + F.o[0] * mo, 0, F.e[1] * mx + F.o[1] * mo], key);
      }
      box(E, F, x0 - 0.1, x1 + 0.1, 0, r + proj * 0.4 + 0.12, y1 - cap, y1, key, 'flr');
      return;
    }
    box(E, F, x0, x1, 0, proj, y0 + base, y1 - cap, key, 'f' + s);
    box(E, F, Math.max(0, x0 - 0.04), Math.min(F.L, x1 + 0.04), 0, proj + 0.05, y1 - cap, y1 - cap * 0.35, key, 'f' + s);
    box(E, F, Math.max(0, x0 - 0.1), Math.min(F.L, x1 + 0.1), 0, proj + 0.12, y1 - cap * 0.35, y1, key, 'f' + s);
  }
  /** A flat frame of width w round a rectangular opening h, on the wall. */
  function frame(E, F, h, w, out, key, sill) {
    box(E, F, h.x0 - w, h.x0, 0, out, sill ? h.y0 - w : h.y0, h.y1 + w, key, 'fl');
    box(E, F, h.x1, h.x1 + w, 0, out, sill ? h.y0 - w : h.y0, h.y1 + w, key, 'fr');
    band(E, F, h.x0, h.x1, h.y1, h.y1 + w, out, key, false);
    if (sill) band(E, F, h.x0 - w, h.x1 + w, h.y0 - w, h.y0, out + 0.08, key, true);
  }
  /** A small pediment over an opening or a portal: width x0..x1 at height y, rising `rise`, `out` proud. */
  function pediment(E, F, x0, x1, y, rise, out, key, field) {
    const P = F.P, xm = (x0 + x1) / 2, t = Math.max(0.16, rise * 0.22);
    band(E, F, x0, x1, y, y + t, out, key, true);
    E.tri(P(x0, y + t, out * 0.6), P(x1, y + t, out * 0.6), P(xm, y + t + rise, out * 0.6), F.n, field || key);
    for (const [xa, xb] of [[x0, xm], [xm, x1]]) {
      const ya = xa === xm ? y + t + rise : y + t, yb = xb === xm ? y + t + rise : y + t, l = Math.hypot(xb - xa, yb - ya), nx = -(yb - ya) / l, ny = (xb - xa) / l;
      E.quad(P(xa, ya, out), P(xb, yb, out), P(xb, yb + t, out), P(xa, ya + t, out), F.n, key);
      E.quad(P(xa, ya + t, 0), P(xb, yb + t, 0), P(xb, yb + t, out), P(xa, ya + t, out), [F.e[0] * nx, ny, F.e[1] * nx], key);
      E.quad(P(xa, ya, out * 0.6), P(xb, yb, out * 0.6), P(xb, yb, out), P(xa, ya, out), [-F.e[0] * nx, -ny, -F.e[1] * nx], key); // its underside
    }
  }
  /**
   * The gable of a hall: a raking cornice round the front edge of its roof, `g` the edge's two eaves corners, its top
   * and that height (world/blocks.js `roof`), on the cornice at the eaves Y. The tympanum leans
   * back from that cornice's front edge to `IN` before the wall at its top, so there is no ledge (see `entablature`).
   */
  function gableFront(E, F, g, Y) {
    const P = F.P, along = (p) => (p[0] - F.S[0]) * F.e[0] + (p[1] - F.S[1]) * F.e[1], [LIFT, DROP, LIP, IN] = GABLE;
    const xm = along(g[1]), top = g[3], ends = [along(g[0]), along(g[2])].sort((a, c) => a - c), out = K.OVERHANG.street + LIP;
    for (const xa of ends) {
      const s = xa < xm ? 1 : -1, k = (top - Y) / Math.abs(xm - xa), xe = xa - 0.06 * s, xs = xa + (DROP / k) * s, n = [F.e[0] * k * s, -1, F.e[1] * k * s];
      const dim = P(xm, top - DROP, IN);
      dim[3] = 0.6;
      // front, underside, top (it sinks into the tiles behind) and the short end over the eaves
      E.quad(P(xe, Y, out), P(xs, Y, out), P(xm, top - DROP, out), P(xm, top + LIFT, out), F.n, 'marble');
      E.tri(P(xe, Y, out), P(xm, top + LIFT, out), P(xe, Y + LIFT, out), F.n, 'marble');
      E.tri(P(xs, Y, out), P(xm, top - DROP, out), dim, n, 'marble');
      E.quad(P(xe, Y + LIFT, out), P(xm, top + LIFT, out), P(xm, top - 0.05, 0), P(xe, Y - 0.05, 0), [-n[0], 1, -n[2]], 'marble');
      E.tri(P(xe, Y, 0), P(xe, Y, out), P(xe, Y + LIFT, out), [-F.e[0] * s, 0, -F.e[1] * s], 'marble');
    }
    const [l0, l1] = ends.map((xa) => xa + (DROP * (xm - xa)) / (top - Y));
    E.tri(P(l0, Y, out), P(l1, Y, out), P(xm, top - DROP, IN), F.n, 'stucco_white');
    // the cornice at the eaves runs on under the roof's overhang at an open side
    const h = (Y - F.floorY - COLUMN.top) * 0.2;
    for (const [x0, x1] of [[ends[0] - 0.1, 0], [F.L, ends[1] + 0.1]]) if (x1 - x0 > 0.15) { band(E, F, x0, x1, Y - h, Y, out, 'marble', true); K.box(E, F, x0, x1, 0, out, Y - h, Y, 'marble', 'b'); }
  }

  /** One bay of an upper storey: the wall and its opening in style `kind`. */
  function upperBay(E, F, D, x0, x1, y0, y1, kind, b, dressed, i) {
    const key = b.look.wall, trim = b.look.trim, xm = (x0 + x1) / 2, bw = x1 - x0, h = y1 - y0;
    if (kind === 'blank' || bw < 1.8 || h < 2.2) { rect(E, F, x0, x1, y0, y1, key); return; }
    if ((kind === 'loggia' || kind === 'pair') && h > 4) {
      const pair = kind === 'pair' && bw > 3.6, hw = pair ? Math.min(0.62, bw * 0.13) : Math.min(1.45, bw * 0.29), spring = y0 + 3.55 - hw * 0.65;
      const mids = pair ? [[x0, xm, xm - bw * 0.19], [xm, x1, xm + bw * 0.19]] : [[x0, x1, xm]];
      for (const [a, c, m] of mids) {
        if (D.flat) panel(E, F, a, c, y0, y1, key, null, null, { x0: m - hw, x1: m + hw, y0: y0 + 1, y1: spring + hw * 0.8, key: 'shadow' });
        else archPanel(E, F, a, c, y0, y1, { xm: m, hw, spring, sill: y0 + 1, thick: 0.4, glass: true, seg: pair ? 6 : 8 }, key);
        if (dressed && D.trim) { archivolt(E, F, m, hw, spring, 0.2, 0.06, trim, pair ? 6 : 8); band(E, F, m - hw - 0.2, m + hw + 0.2, y0 + 0.86, y0 + 1, 0.14, trim, true); }
      }
      return;
    }
    // a tall framed window, a square one in a low storey, two small ones on a plain wall
    const low = h < 4, w = !dressed ? 0.95 : low ? 1.15 : 1.35, sill = y0 + (low ? 0.95 : 1.0), wh = !dressed ? 1.4 : low ? 1.15 : 2.35;
    const hole = { x0: xm - w / 2, x1: xm + w / 2, y0: sill, y1: Math.min(y1 - 0.4, sill + wh) };
    if (D.flat) { panel(E, F, x0, x1, y0, y1, key, null, null, Object.assign({ key: 'shadow' }, hole)); return; }
    panel(E, F, x0, x1, y0, y1, key, [hole]);
    reveal(E, F, hole, dressed ? trim : key, false, 0.3);
    if (dressed && D.trim) {
      frame(E, F, hole, 0.16, 0.07, trim, true);
      if (!low) { if (i % 2) band(E, F, hole.x0 - 0.3, hole.x1 + 0.3, hole.y1 + 0.3, hole.y1 + 0.46, 0.26, trim, true); else pediment(E, F, hole.x0 - 0.32, hole.x1 + 0.32, hole.y1 + 0.24, 0.42, 0.24, trim); }
    }
  }

  // ------------------------------------------------------------------ shops
  /** One shop on face F: the opening, the room behind, wares, lamps and shutters (K31), a small window over it. */
  function shop(E, b, F, D, x0, x1, fy, top, kind, o) {
    const look = b.look, key = o.key || look.back, xm = (x0 + x1) / 2, bw = x1 - x0;
    const hw = Math.max(0.8, Math.min(SHOP.half, (bw - 1.1) / 2)), h = { x0: xm - hw, x1: xm + hw, y0: fy, y1: fy + SHOP.h, noSill: true };
    let deep = Math.min(SHOP.room, o.deep);
    if (D.rooms && deep > 1.5 && kind !== 'shut') { // a room stays inside the house and out of the others; where there is no place for one the shop is shut
      const { free, quad, taken } = b.rooms, fits = () => free(F, x0 + 0.2, x1 - 0.2, deep);
      while (deep > K.ROOM_LEAST && !fits()) deep -= 0.25;
      if (fits()) taken.push(quad(F, x0 + 0.2, x1 - 0.2, SHOP.reveal, SHOP.reveal + deep)); else kind = 'shut';
    }
    const roomOk = D.rooms && deep > 1.5 && kind !== 'shut';
    const bands = o.dado ? [[fy - 0.01, fy + 1.3, o.dado]] : null, mid = Math.min(top, fy + SHOP.ceiling);
    panel(E, F, x0, x1, fy, mid, key, [h], bands);
    const r = rng(h2(b.seed, o.id, 419)), dark = kind === 'shut' ? { room: 0, shutter: SL.MARK.none } : SL.afterDark(kind, r(), r());
    const mark = roomOk ? dark.room : 0, tr = SL.TRADES[kind];
    const art = roomOk && D.fittings ? Rome.wallart.room(kind, 'well kept', rng(h2(b.seed, o.id, 781))) : null; // what is painted in the room (K52); the fronts here are too fine for painted signs
    E.mark = mark;
    reveal(E, F, h, look.trim, roomOk);
    if (roomOk) room(E, F, h, x0 + 0.2, x1 - 0.2, fy, fy + SHOP.ceiling, deep, 'travertine_paving', (art && art.wall) || (tr && tr.soot ? 'plaster_soot' : 'plaster_cream'), undefined, art && art.band);
    if (art) Rome.wallart.hang(E, F, art, { rx0: x0 + 0.2, rx1: x1 - 0.2, fy, deep, R: SHOP.reveal });
    E.mark = 0;
    if (dark.shutter) SL.shutters(E, SL.faceCtx(F), h.x0, h.x1, fy, h.y1, dark.shutter, !D.fittings, r);
    else if (kind === 'shut' && D.fittings) SL.shutters(E, SL.faceCtx(F), h.x0, h.x1, fy, h.y1, 0, false, r);
    // the window that lights the loft over the shop
    if (top > mid + 0.02) {
      const w = { x0: xm - 0.5, x1: xm + 0.5, y0: mid + 0.35, y1: mid + 1.05 };
      if (w.y1 > top - 0.3) rect(E, F, x0, x1, mid, top, key);
      else if (D.flat) panel(E, F, x0, x1, mid, top, key, null, null, Object.assign({ key: 'shadow' }, w));
      else { panel(E, F, x0, x1, mid, top, key, [w]); reveal(E, F, w, key, false, 0.25); }
    }
    if (!D.fittings) return;
    if (D.trim) frame(E, F, h, 0.2, 0.05, look.trim, false);
    E.mark = mark;
    if (roomOk && !dark.shutter) SL.lamps(E, SL.faceCtx(F), h.x0, h.x1, -0.6, fy + 2.3, fy + SHOP.ceiling);
    if (roomOk && tr && tr.base === 'bar') E.model('K20_leanto', 'counter', F.P(Math.min(h.x0 + 0.1, x1 - 0.25 - SL.COUNTER), fy, -0.4), F.e, F.o, [1, 1, 1], true);
    if (roomOk && (kind === 'shop' || kind === 'craft')) E.model('K19_street_clutter', r() < 0.5 ? 'crate_stack' : 'amphora_group', F.P(xm, fy, -SHOP.reveal - deep + 0.6), F.e, F.o, [1, 1, 1], false);
    E.mark = 0;
    // no awnings on the avenue: the walk gives the shade (a life of next to nothing keeps them off)
    if (tr || kind === 'shop') SL.fit(E, F, kind, { h, xm, hw: hw * 2, x0, x1, fy, deep, roomOk, mark, R: SHOP.reveal, street: true, cls: o.cls || 'main', drop: 0, sunk: 0, yG: o.yG === undefined ? fy + 0.02 : o.yG, D, r: rng(h2(b.seed, o.id, 311)), lifeK: 1e-6, b, top });
    if (roomOk) { const at = F.P(xm, fy, 0); E.spot({ t: 'shop', kind, x: at[0], y: fy, z: at[2], dx: F.o[0], dz: F.o[1], hw: hw * 2, deep: SHOP.reveal + deep, g: o.yG === undefined ? fy + 0.02 : o.yG, late: !dark.shutter, bar: tr && tr.base === 'bar' ? Math.min(h.x0 + 0.1, x1 - 0.25 - SL.COUNTER) - h.x0 : undefined }); }
    // the written sign beside the loft window, clear of the pilasters where the front has them
    const sr = rng(h2(b.seed, o.id, 778)), side = sr() < 0.5 ? -1 : 1, from = 0.62, to = bw / 2 - (F.arc ? 0.15 : 0.45);
    if (sr() < K.WRITTEN.avenue) SL.sign(E, F, kind, xm + (side * (from + to)) / 2, fy + 4, Math.min(top - 0.55, fy + 5), to - from);
    E.solid = true;
  }
  /** What the bays of a row of shops are: never two of a trade side by side, a stair door now and then. */
  function trades(n, r, stairs, quarter) {
    const out = [], of = quarter ? Rome.quarters.weigh(TRADES, quarter.shops) : TRADES;
    for (let i = 0; i < n; i++) {
      let k = pick(of, r());
      if (i && out[i - 1] === k && k !== 'shop') k = 'shop';
      out.push(k);
    }
    if (stairs && n > 2) for (let i = 1 + Math.floor(r() * 2); i < n - 1; i += 5) out[i] = 'stair';
    return out;
  }
  /** A doorway in bay x0..x1: `leaf` its closing (a key), or a dark back. */
  function doorBay(E, F, D, x0, x1, fy, top, w, hh, key, trim, leaf, dado) {
    const xm = (x0 + x1) / 2, h = { x0: xm - w / 2, x1: xm + w / 2, y0: fy, y1: fy + hh, noSill: true };
    panel(E, F, x0, x1, fy, top, key, [h], dado ? [[fy - 0.01, fy + 1.3, dado]] : null);
    reveal(E, F, h, trim, !!leaf, 0.35);
    if (leaf) {
      E.quad(F.P(h.x0, fy, -0.3), F.P(h.x1, fy, -0.3), F.P(h.x1, h.y1, -0.3), F.P(h.x0, h.y1, -0.3), F.n, leaf);
      if (D.trim && w > 1.6) { // two leaves with raised rails
        const rail = leaf === 'bronze' ? 'bronze_gilt' : 'bronze';
        box(E, F, xm - 0.05, xm + 0.05, -0.3, -0.24, fy, h.y1, rail, 'f');
        for (const [a, c] of [[h.x0 + 0.12, xm - 0.15], [xm + 0.15, h.x1 - 0.12]]) for (const y of [0.25, 0.5, 0.75]) box(E, F, a, c, -0.3, -0.25, fy + hh * y - 0.07, fy + hh * y + 0.07, rail, 'f');
      }
    }
    if (D.trim) frame(E, F, h, w > 1.6 ? 0.32 : 0.18, 0.09, trim, false);
  }

  /** How many arches a front of length L has: bays of about BAY, never wider than 6.4. */
  function baysOf(L) {
    const n = Math.max(1, Math.round(L / BAY));
    return L / n > 6.4 ? n + 1 : n;
  }

  // ------------------------------------------------------------------ the front: platform, arcade, walk
  /**
   * The front of a building with a walk in one frame: F the face of the arcade line, `u(k, d)` where the side line k
   * (0 at the foot of F, 1 at its end) stands at depth d behind that line (negative: before it), `nb[k]` the neighbour
   * whose walk joins there, `side[k]` the face of that side.
   */
  function frontOf(b) {
    const s = b.shells[0], lot = b.lot, f = s.faces[0], F = faceOf(s.ring[0], s.ring[1], f.o, b.floorY);
    const e = F.e, m = b.mon;
    const ends = [0, 1].map((i) => {
      const p = s.ring[i], v = lot.sides[i], u0 = (p[0] - F.S[0]) * e[0] + (p[1] - F.S[1]) * e[1];
      return { u0, t: (v[0] * e[0] + v[1] * e[1]) / lot.dirs[i], nb: i === 0 ? m.prev : m.next, side: s.faces[i === 0 ? 3 : 1], street: lot.ring[i] };
    });
    if (ends[0].u0 > ends[1].u0) ends.reverse();
    F.L = ends[1].u0;
    return { F, ends, u: (k, d) => ends[k].u0 + ends[k].t * d, walk: m.walk };
  }

  /** The stepped platform before the arcade, and the paving that meets the street below it. */
  function platform(E, b, Q, D) {
    const { F, u } = Q, m = b.mon, y0 = b.floorY, n = m.steps, P = F.P;
    const land = m.depth - STEP.apron - STEP.tread * (n - 1), last = y0 - n * STEP.rise, base = Math.min(last - 0.5, b.bottom); // down into the ground, wherever it lies lower than the street
    const flip = Math.hypot(Q.ends[0].street[0] - b.lot.ring[0][0], Q.ends[0].street[1] - b.lot.ring[0][1]) > 0.01;
    const out = (k) => (k < 0 ? 0 : land + STEP.tread * k); // the edge of tread k
    if (D.far) {
      E.quad(P(u(0, 0), y0, 0), P(u(1, 0), y0, 0), P(u(1, -land), y0, land), P(u(0, -land), y0, land), up, 'travertine');
      E.quad(P(u(0, -land), last, m.depth), P(u(1, -land), last, m.depth), P(u(1, -land), y0, land), P(u(0, -land), y0, land), [F.o[0], 0.7, F.o[1]], 'travertine');
      return;
    }
    for (let k = 0; k < n; k++) {
      const a = out(k - 1), c = out(k), y = y0 - k * STEP.rise;
      E.quad(P(u(0, -a), y, a), P(u(1, -a), y, a), P(u(1, -c), y, c), P(u(0, -c), y, c), up, k ? 'travertine' : 'travertine_paving');
      const foot = (q) => { q[3] = 0.72; return q; };
      E.quad(foot(P(u(0, -c), k === n - 1 ? base : y - STEP.rise, c)), foot(P(u(1, -c), k === n - 1 ? base : y - STEP.rise, c)), P(u(1, -c), y, c), P(u(0, -c), y, c), F.n, 'travertine');
      // the ends, seen where the next platform is lower or a side street begins
      for (const i of [0, 1]) {
        const s = i ? 1 : -1;
        E.quad(P(u(i, -a), base, a), P(u(i, -c), base, c), P(u(i, -c), y, c), P(u(i, -a), y, a), [F.e[0] * s, 0, F.e[1] * s], 'travertine');
      }
    }
    // the apron: paving at the street's own level, which the steps rise from; it runs in under the edge of a curving street
    const d = m.depth, T = m.tops, edge = b.lot.push + b.lot.gap + 0.12;
    for (let i = 0; i + 1 < T.length; i++) {
      const at = (j) => { const t = flip ? 1 - T[j][0] : T[j][0], y = T[j][1] - 0.02; return [P(u(0, -d) + (u(1, -d) - u(0, -d)) * t, y, d + edge), P(u(0, 0) + (u(1, 0) - u(0, 0)) * t, y, 0)]; };
      const a = at(i), c = at(i + 1);
      for (const q of [a[0], a[1], c[0], c[1]]) q.length = 3;
      E.quad(a[0], c[0], c[1], a[1], up, 'travertine_paving');
      E.quad([a[0][0], a[0][1] - 0.4, a[0][2]], [c[0][0], c[0][1] - 0.4, c[0][2]], c[0], a[0], F.n, 'travertine'); // its edge, seen where the street lies lower
    }
  }

  /** Steps inside the walk of the lower building up to a neighbour's floor `rise` higher at end k. Returns their run. */
  function stepsUp(E, Q, k, y0, rise) {
    return K.walkSteps(E, Q.F, [Q.u(k, THICK - 0.15), THICK - 0.15], [Q.u(k, Q.walk), Q.walk], k ? -1 : 1, y0, rise);
  }

  /** The wall that ends the walk at side k: an arch on into the next walk or over a side street, or a plain end. */
  function walkEnd(E, b, Q, k, D, G) {
    const { F, u, walk, ends } = Q, s = ends[k], y0 = b.floorY, nb = s.nb;
    const at = (d) => { const p = F.P(u(k, d), 0, -d); return [p[0], p[2]]; };
    const Fe = faceOf(at(0), at(walk), s.side.o, y0), slant = Fe.L / walk;
    const front = dist(Fe.S, at(0)) < 0.01, X = (d) => (front ? d * slant : Fe.L - d * slant);
    const open = nb ? Math.min(walk, nb.mon.walk) : s.side.kind === 'party' ? 0 : walk;
    const key = b.look.arcade;
    if (!open) {
      rect(E, Fe, 0, Fe.L, y0, y0 + G, key);
      E.quad(Fe.P(0, y0, -0.3), Fe.P(Fe.L, y0, -0.3), Fe.P(Fe.L, y0 + G, -0.3), Fe.P(0, y0 + G, -0.3), [-Fe.o[0], 0, -Fe.o[1]], b.look.back);
      return;
    }
    const a = X(THICK), c = X(open - 0.35), xm = (a + c) / 2, hw = Math.min(Math.abs(c - a) / 2, 2.1);
    const rise = nb ? nb.mon.floorY - y0 : 0, drop = nb ? 0 : y0 - Math.min(...b.mon.tops.map((t) => t[1]));
    const sill = nb ? y0 + Math.max(0, rise) : y0 + (drop > 0.3 ? END.parapet : 0);
    archPanel(E, Fe, 0, Fe.L, y0, y0 + G, { xm, hw, spring: y0 + END.crown + Math.max(0, rise) * 0.5 - hw, sill: sill > y0 + 0.01 ? sill : 0, thick: END.wall, inner: true, seg: D.flat ? 4 : 8 }, key);
  }

  /** The arcade on the front line, the covered walk behind it and the shops along the walk. */
  function arcade(E, b, Q, D, G) {
    const { F, u, walk } = Q, look = b.look, y0 = b.floorY, yT = y0 + G, P = F.P, seg = D.flat ? 4 : 8;
    const n = baysOf(F.L), bw = F.L / n, pier = Math.min(PIER, bw * 0.27), hw = (bw - pier) / 2;
    const crown = Math.min(CROWN, 3.5 + hw), spring = y0 + crown - hw, portal = b.type === 'horrea_court' && b.court ? Math.floor(n / 2) : -1;
    const ao = (q, v) => { q[3] = v; return q; };
    // floor, ceiling and the beams that carry it
    E.quad(P(u(0, 0), y0, 0), P(u(1, 0), y0, 0), ao(P(u(1, walk), y0, -walk), 0.62), ao(P(u(0, walk), y0, -walk), 0.62), up, 'travertine_paving');
    const yc = yT - WALK_CEILING;
    E.quad(ao(P(u(0, 0), yc, 0), 0.75), ao(P(u(1, 0), yc, 0), 0.75), ao(P(u(1, walk), yc, -walk), 0.55), ao(P(u(0, walk), yc, -walk), 0.55), down, 'stucco_white');
    if (D.trim) for (let i = 1; i < n; i++) box(E, { P: (x, y, o) => ao(P(x, y, o), 0.7), e: F.e, o: F.o, n: F.n }, i * bw - 0.3, i * bw + 0.3, -walk, -THICK, yc - 0.4, yc, look.arcade, 'lr'), E.quad(ao(P(i * bw - 0.3, yc - 0.4, -walk), 0.6), ao(P(i * bw + 0.3, yc - 0.4, -walk), 0.6), ao(P(i * bw + 0.3, yc - 0.4, -THICK), 0.6), ao(P(i * bw - 0.3, yc - 0.4, -THICK), 0.6), down, look.arcade);
    // the arches
    for (let i = 0; i < n; i++) {
      const x0 = i * bw, x1 = x0 + bw, xm = (x0 + x1) / 2;
      archPanel(E, F, x0, x1, y0, yT, { xm, hw, spring, thick: THICK, inner: true, seg }, look.arcade);
      if (D.trim) archivolt(E, F, xm, hw, spring, 0.34, 0.07, look.trim, seg);
    }
    // piers: plinth, impost and the order on their fronts
    for (let i = 0; i <= n; i++) {
      const x = i * bw, a = Math.max(0, x - pier / 2), c = Math.min(F.L, x + pier / 2);
      if (D.trim) {
        const s = (i ? 'l' : '') + (i < n ? 'r' : '');
        box(E, F, i ? a - 0.07 : a, i < n ? c + 0.07 : c, -THICK - 0.07, 0.1, y0, y0 + 0.42, 'travertine', 'fbt' + s);
        box(E, F, i ? a - 0.09 : a, i < n ? c + 0.09 : c, -THICK - 0.09, 0.12, spring - 0.28, spring, look.trim, 'fbt' + s);
      }
      if (b.type !== 'horrea_court' || Math.abs(i - portal - 0.5) < 1) order(E, F, x, Math.min(0.72, pier * 0.55), y0 + (D.trim ? 0.42 : 0), y0 + ARCHITRAVE, 0.2, look.trim, b.type === 'horrea_court' ? 'column' : b.mon.order, D);
    }
    entablature(E, F, 0, F.L, yT + 0.1, G - ARCHITRAVE + 0.1, 0.5, look.trim, D);
    // steps to a higher neighbour, then the walls that end the walk
    const taken = [0, 0];
    for (const k of [0, 1]) {
      const nb = Q.ends[k].nb, rise = nb ? nb.mon.floorY - y0 : 0;
      if (rise > 0.05) taken[k] = stepsUp(E, Q, k, y0, rise);
      walkEnd(E, b, Q, k, D, G);
    }
    // the back of the walk: one shop behind each arch
    const w0 = u(0, walk), w1 = u(1, walk), W = b.shells[0], f = W.faces[0];
    const Fb = faceOf([P(w0, 0, -walk)[0], P(w0, 0, -walk)[2]], [P(w1, 0, -walk)[0], P(w1, 0, -walk)[2]], f.o, y0);
    Fb.arc = walk;
    const kinds = trades(n, rng(h2(b.seed, 3, 88)), b.storeys > 1, b.lot.character), wing = b.wings[0], deep = K.wingDepth(wing, 0) - walk - 0.8;
    for (let i = 0; i < n; i++) {
      const x0 = i ? i * bw - w0 : 0, x1 = i < n - 1 ? (i + 1) * bw - w0 : Fb.L;
      const blocked = (i === 0 && taken[0] > 1) || (i === n - 1 && taken[1] > 1);
      if (i === portal) {
        const xm = (x0 + x1) / 2, h = { x0: xm - 1.4, x1: xm + 1.4, y0, y1: y0 + 3.9, noSill: true };
        panel(E, Fb, x0, x1, y0, yc, look.back, [h], [[y0 - 0.01, y0 + 1.3, look.dado]]);
        K.passage(E, Fb, h, wing, 0, 'brick', 'basalt_wear');
        if (D.trim) frame(E, Fb, h, 0.32, 0.1, look.trim, false);
      } else if (blocked) {
        panel(E, Fb, x0, x1, y0, yc, look.back, null, [[y0 - 0.01, y0 + 2.2, look.dado]]);
      } else if (kinds[i] === 'stair') doorBay(E, Fb, D, x0, x1, y0, yc, 1.3, 2.7, look.back, look.trim, null, look.dado);
      else shop(E, b, Fb, D, x0, x1, y0, yc, kinds[i], { id: i, deep, dado: look.dado });
    }
    return { n, bw, portal };
  }

  /** The columned porch of a hall, open to the walks on both sides, and the wall behind it. */
  function porch(E, b, Q, D, G) {
    const { F, u, walk } = Q, look = b.look, y0 = b.floorY, yC = y0 + COLUMN.top, yT = y0 + G, P = F.P;
    const n = F.L < 13.5 ? 4 : 6, f = K.frameOf(F.S, F.e, F.o), ao = (q, v) => { q[3] = v; return q; };
    E.quad(P(u(0, 0), y0, 0), P(u(1, 0), y0, 0), ao(P(u(1, walk), y0, -walk), 0.62), ao(P(u(0, walk), y0, -walk), 0.62), up, 'travertine_paving');
    E.quad(ao(P(u(0, 0), yC, 0), 0.75), ao(P(u(1, 0), yC, 0), 0.75), ao(P(u(1, walk), yC, -walk), 0.55), ao(P(u(0, walk), yC, -walk), 0.55), down, 'stucco_white');
    for (let i = 0; i < n; i++) {
      const x = COLUMN.inset + ((F.L - 2 * COLUMN.inset) * i) / (n - 1);
      if (D.flat) { K.fbox(E, f, x - 0.42, x + 0.42, -COLUMN.inset - 0.42, -COLUMN.inset + 0.42, y0, yC, 'marble', 'fblr'); continue; }
      K.column(E, f, x, -COLUMN.inset, y0, yC, 'marble', COLUMN.r);
      K.fbox(E, f, x - COLUMN.r - 0.07, x + COLUMN.r + 0.07, -COLUMN.inset - COLUMN.r - 0.07, -COLUMN.inset + COLUMN.r + 0.07, yC - 0.95, yC - 0.22, 'marble', 'fblr');
    }
    // the entablature over the columns and along the open sides
    rect(E, F, 0, F.L, yC, yT, 'marble');
    entablature(E, F, 0, F.L, yT, G - COLUMN.top, K.OVERHANG.street + GABLE[2], 'marble', D);
    for (const k of [0, 1]) {
      const s = Q.ends[k], at = (d) => { const p = P(u(k, d), 0, -d); return [p[0], p[2]]; };
      const Fe = faceOf(at(0), at(walk), s.side.o, y0), blind = !s.nb && s.side.kind === 'party';
      rect(E, Fe, 0, Fe.L, blind ? y0 : yC, yT, 'marble');
      if (blind) E.quad(Fe.P(0, y0, -0.2), Fe.P(Fe.L, y0, -0.2), Fe.P(Fe.L, yC, -0.2), Fe.P(0, yC, -0.2), [-Fe.o[0], 0, -Fe.o[1]], look.back);
      const rise = s.nb ? s.nb.mon.floorY - y0 : 0;
      if (rise > 0.05) stepsUp(E, Q, k, y0, rise);
    }
    // the hall's own front: a tall bronze door between framed panels
    const w0 = u(0, walk), w1 = u(1, walk);
    const Fb = faceOf([P(w0, 0, -walk)[0], P(w0, 0, -walk)[2]], [P(w1, 0, -walk)[0], P(w1, 0, -walk)[2]], b.shells[0].faces[0].o, y0), m = Fb.L / 2, dw = Math.min(3.6, Fb.L * 0.3);
    doorBay(E, Fb, D, m - dw / 2 - 0.6, m + dw / 2 + 0.6, y0, yC, 2.6, 5.2, look.back, 'marble', 'bronze', look.dado);
    for (const [a, c] of [[0, m - dw / 2 - 0.6], [m + dw / 2 + 0.6, Fb.L]]) {
      const xm = (a + c) / 2, hw = Math.min(0.7, (c - a) * 0.22);
      if (D.flat || c - a < 1.8) { panel(E, Fb, a, c, y0, yC, look.back, null, [[y0 - 0.01, y0 + 1.3, look.dado]]); continue; }
      // a round-headed niche with a statue on a base
      rect(E, Fb, a, c, y0, y0 + 1.3, look.dado);
      archPanel(E, Fb, a, c, y0 + 1.3, yC, { xm, hw, spring: y0 + 4.1, thick: 0.6, seg: 6 }, look.back);
      E.quad(ao(Fb.P(xm - hw, y0 + 1.3, -0.6), 0.6), ao(Fb.P(xm + hw, y0 + 1.3, -0.6), 0.6), ao(Fb.P(xm + hw, y0 + 4.1 + hw, -0.6), 0.6), ao(Fb.P(xm - hw, y0 + 4.1 + hw, -0.6), 0.6), Fb.n, look.back);
      E.quad(Fb.P(xm - hw, y0 + 1.3, 0), Fb.P(xm + hw, y0 + 1.3, 0), Fb.P(xm + hw, y0 + 1.3, -0.6), Fb.P(xm - hw, y0 + 1.3, -0.6), up, 'marble');
      if (D.fittings) E.model('K09c_yard_life', 'statue', Fb.P(xm, y0 + 1.3, -0.3), Fb.e, Fb.o, [1.15, 1.15, 1.25], false);
    }
  }

  // ------------------------------------------------------------------ the other walls
  /** A wall of shell `s` that is not the arcaded front: ground storey from x0 to x1, upper storeys over the whole length. */
  function wall(E, b, s, k, D, H) {
    const fc = s.faces[k], F = faceOf(fc.a, fc.c, fc.o, b.floorY);
    if (F.L < 0.3) return;
    const front = s.role === 'front', walk = front && b.mon.walk ? b.mon.walk : 0, key = b.look.wall;
    rect(E, F, 0, F.L, b.bottom, b.floorY, front && fc.kind === 'street' ? 'travertine' : key);
    // the strip beside the walk or the porch is drawn with it
    let g0 = 0, g1 = F.L;
    if (walk && (k === 1 || k === 3)) {
      const w = walk / b.lot.dirs[k === 1 ? 1 : 0], p = s.ring[k === 1 ? 1 : 0];
      if (dist(F.S, p) < 0.01) g0 = Math.min(F.L, w); else g1 = Math.max(0, F.L - w);
    }
    const L = s.levels;
    if (D.far || fc.kind === 'party') {
      rect(E, F, g0, g1, L[0], L[1], key);
      if (L.length > 2) rect(E, F, 0, F.L, L[1], s.eaves, key);
      return;
    }
    // a wall on a street or on open ground is dressed, and so are the flanks of the front building; a back wall is plain
    const street = fc.kind === 'street', dressed = street || fc.kind === 'open' || (front && k !== 2), r = rng(h2(b.seed, 40 + k, s.role === 'back' ? 6 : 5));
    const row = (x0, x1) => { const n = Math.max(1, Math.round((x1 - x0) / BAY)); return { n, bw: (x1 - x0) / n, x0 }; };
    for (let i = 0; i + 1 < L.length; i++) {
      const y0 = L[i], y1 = L[i + 1], R = i ? row(0, F.L) : row(g0, g1);
      const kinds = i === 0 && street && b.type === 'market' ? trades(R.n, r, fc.front, b.lot.character) : null;
      for (let q = 0; q < R.n; q++) {
        const x0 = R.x0 + q * R.bw, x1 = x0 + R.bw, xm = (x0 + x1) / 2;
        if (i) { upperBay(E, F, D, x0, x1, y0, y1, b.type === 'horrea_court' ? 'square' : b.mon.upper, b, dressed, q); continue; }
        if (b.type === 'hall') { hallBay(E, F, D, x0, x1, y0, y1, b); continue; }
        const g = F.P(xm, 0, 0.8), drop = y0 - H(g[0], g[2]);
        const kind = kinds ? kinds[q] : fc.front && q === Math.floor(R.n / 2) ? 'gate' : r() < (street ? 0.2 : 0.4) ? 'stair' : 'slit';
        const usable = drop < 1.3 && drop > -0.6;
        if (kinds && kind !== 'stair' && usable) {
          shop(E, b, F, D, x0, x1, y0, y1, kind, { id: 64 + k * 16 + q, key, deep: K.wingDepth(b.wings[s.court ? k : 0], s.court ? 0 : k) - walk * (k ? 0 : 1) - 0.8, cls: fc.cls, yG: H(g[0], g[2]) + 0.05 });
          if (drop > 0.25) K.steps(E, F, xm - 1.7, xm + 1.7, y0, drop);
        } else if (kind === 'gate') {
          doorBay(E, F, D, x0, x1, y0, y1, 2.6, 3.4, key, b.look.trim, 'timber', null);
          if (drop > 0.25) K.steps(E, F, xm - 1.5, xm + 1.5, y0, drop);
        } else if (kind === 'stair' && usable) {
          doorBay(E, F, D, x0, x1, y0, y1, 1.3, 2.6, key, b.look.trim, null, null);
          if (drop > 0.25) K.steps(E, F, xm - 0.8, xm + 0.8, y0, drop);
        } else { // a high slit, as warehouses have
          const h = { x0: xm - 0.45, x1: xm + 0.45, y0: y0 + 3, y1: y0 + 3.6 };
          if (D.flat) panel(E, F, x0, x1, y0, y1, key, null, null, Object.assign({ key: 'shadow' }, h));
          else { panel(E, F, x0, x1, y0, y1, key, [h]); reveal(E, F, h, key, false, 0.3); }
        }
      }
      if (dressed && !D.flat) {
        for (let q = i || !walk ? 0 : 1; q <= R.n; q++) order(E, F, R.x0 + q * R.bw, 0.6, y0, y1 - 0.5, 0.13, b.look.trim, 'pilaster', D);
        entablature(E, F, 0, F.L, y1 + (i ? 0 : 0.05), 0.6, i + 2 === L.length ? 0.42 : 0.3, b.look.trim, D);
      }
    }
  }
  /** A bay of a hall's long side: pilasters and one high round-headed window. */
  function hallBay(E, F, D, x0, x1, y0, y1, b) {
    const xm = (x0 + x1) / 2, hw = Math.min(1.1, (x1 - x0) * 0.25), spring = y0 + 6.9, key = b.look.wall;
    if (D.flat || x1 - x0 < 2) { panel(E, F, x0, x1, y0, y1, key, null, null, { x0: xm - hw, x1: xm + hw, y0: y0 + 5, y1: spring + hw * 0.7, key: 'shadow' }); return; }
    archPanel(E, F, x0, x1, y0, y1, { xm, hw, spring, sill: y0 + 5, thick: 0.4, glass: true }, key);
    if (D.trim) archivolt(E, F, xm, hw, spring, 0.22, 0.06, b.look.trim, 8);
  }

  /** The walls round the court of a warehouse: wide doors to the store rooms below, windows above, one bay the way in. */
  function court(E, b, s, D) {
    const c = s.court, key = b.look.wall;
    for (let k = 0; k < 4; k++) {
      const f = s.faces[k], o = [-f.o[0], -f.o[1]], F = faceOf(c[k], c[(k + 1) % 4], o, b.floorY), L = s.levels;
      rect(E, F, 0, F.L, b.bottom, b.floorY, 'travertine');
      if (D.far) { rect(E, F, 0, F.L, b.floorY, s.eaves, key); continue; }
      const n = Math.max(1, Math.round(F.L / 4.2)), bw = F.L / n, w = b.wings[k];
      const pb = w.passageBack ? (w.passageBack[0] - F.S[0]) * F.e[0] + (w.passageBack[1] - F.S[1]) * F.e[1] : null;
      for (let i = 0; i < n; i++) {
        const x0 = i * bw, x1 = x0 + bw, xm = (x0 + x1) / 2;
        if (pb !== null && pb >= x0 && pb < x1) {
          const q = Math.max(x0 + 1.5, Math.min(x1 - 1.5, pb));
          panel(E, F, x0, x1, L[0], L[1], key, [{ x0: q - 1.4, x1: q + 1.4, y0: L[0], y1: L[0] + 3.9 }]);
        } else {
          const h = { x0: xm - 0.8, x1: xm + 0.8, y0: L[0], y1: L[0] + 2.8, noSill: true };
          if (D.flat) panel(E, F, x0, x1, L[0], L[1], key, null, null, { x0: h.x0, x1: h.x1, y0: L[0] + 0.02, y1: h.y1, key: 'shadow' });
          else { panel(E, F, x0, x1, L[0], L[1], key, [h]); reveal(E, F, h, 'travertine', false, 0.3); }
        }
        upperBay(E, F, D, x0, x1, L[1], L[2], 'square', b, false, i);
      }
      if (!D.flat) { band(E, F, 0, F.L, L[1] - 0.12, L[1] + 0.12, 0.12, 'travertine', false); }
    }
    // the court's floor at the walk's level: the ground under it is cut
    E.quad([c[0][0], b.floorY - 0.02, c[0][1]], [c[1][0], b.floorY - 0.02, c[1][1]], [c[2][0], b.floorY - 0.02, c[2][1]], [c[3][0], b.floorY - 0.02, c[3][1]], up, 'basalt_wear');
    if (!D.fittings || !D.courtFit) return;
    const r = rng(h2(b.seed, 12, 9)), m = Rome.geom.centroid(c), ax = [(c[1][0] - c[0][0]) / dist(c[0], c[1]), (c[1][1] - c[0][1]) / dist(c[0], c[1])];
    const props = ['crate_pile', 'barrel_pile', 'sack_heap', 'cart'];
    E.solid = false;
    for (let i = 0; i < 4; i++) { const p = lerp2(m, c[i], 0.42 + r() * 0.12); E.model('K28_yard', props[Math.floor(r() * props.length)], [p[0], b.floorY - 0.02, p[1]], ax, [ax[1], -ax[0]], [1, 1, 1], false); }
    E.solid = true;
  }

  // ------------------------------------------------------------------ one building
  function draw(E, b, terrain, D) {
    const H = (x, z) => terrain.heightAt(x, z), look = b.look, front = b.shells[0];
    E.owner = b.lot.id;
    E.solid = true;
    b.rooms = K.roomsOf(b);
    const tr = rng(h2(b.seed, 77, 5));
    E.bv = (tr() - 0.5) * 4 + 1; E.bw = Math.round((tr() - 0.5) * 2); E.stain = null;
    E.btint = E.tint = 0;
    b.bottom = Infinity;
    for (const s of b.shells) for (const p of s.ring) b.bottom = Math.min(b.bottom, H(p[0], p[1]));
    for (const p of b.platform || []) b.bottom = Math.min(b.bottom, H(p[0], p[1]));
    b.bottom -= 1;
    for (const s of b.shells) for (let k = 0; k < 4; k++) if (!(b.mon.walk && s === front && k === 0)) wall(E, b, s, k, D, H);
    if (b.mon.walk) {
      const Q = frontOf(b), F = Q.F, L = front.levels, G = L[1] - L[0];
      platform(E, b, Q, D);
      if (D.far) {
        // the arcade as dark bays on a flat front
        const n = baysOf(F.L), bw = F.L / n, y1 = L[0] + (b.type === 'hall' ? COLUMN.top : CROWN - 0.4);
        for (let i = 0; i < n; i++) panel(E, F, i * bw, (i + 1) * bw, L[0], front.eaves, i % 2 || b.type === 'hall' ? look.wall : look.wall, null, [[L[0] - 0.01, L[1], look.arcade]], { x0: (i + 0.5) * bw - bw * 0.36, x1: (i + 0.5) * bw + bw * 0.36, y0: L[0] + 0.01, y1, key: 'shadow' });
        for (const k of [0, 1]) { const s = Q.ends[k], at = (d) => { const p = F.P(Q.u(k, d), 0, -d); return [p[0], p[2]]; }, Fe = faceOf(at(0), at(Q.walk), s.side.o, b.floorY); rect(E, Fe, 0, Fe.L, L[0], L[1], look.wall); }
      } else if (b.type === 'hall') porch(E, b, Q, D, G);
      else {
        const A = arcade(E, b, Q, D, G);
        for (let i = 1; i + 1 < L.length; i++) {
          const y0 = L[i], y1 = L[i + 1], last = i + 2 === L.length;
          for (let q = 0; q < A.n; q++) upperBay(E, F, D, q * A.bw, (q + 1) * A.bw, y0, y1, q === A.portal ? 'blank' : b.type === 'horrea_court' ? 'loggia' : b.mon.upper, b, true, q);
          for (let q = 0; q <= A.n; q++) order(E, F, q * A.bw, y1 - y0 > 4 ? 0.62 : 0.5, y0 + 0.1, y1 - 0.62, 0.16, look.trim, 'pilaster', D);
          entablature(E, F, 0, F.L, y1, 0.66, last ? 0.55 : 0.36, look.trim, D);
        }
        if (A.portal >= 0 && !D.flat) { // the portal's pediment and a blank tablet over it
          const x0 = A.portal * A.bw - 0.5, x1 = (A.portal + 1) * A.bw + 0.5;
          pediment(E, F, x0, x1, L[1] + 0.1, 1.5, 0.5, look.trim, 'stucco_white');
          if (D.trim) band(E, F, (x0 + x1) / 2 - 1.5, (x0 + x1) / 2 + 1.5, L[1] + 2.7, L[1] + 3.6, 0.08, 'marble', true);
        }
      }
    }
    if (front.court) court(E, b, front, D);
    for (const w of b.wings) K.roof(E, b, w, w.eaves, D);
    if (b.type === 'hall' && b.mon.walk && !D.flat && b.wings[0].gable) gableFront(E, frontOf(b).F, b.wings[0].gable, front.eaves);
    if (b.yard && D.rooms) K.yard(E, b, terrain, D, b.yard);
    E.solid = true;
  }

  Rome.monumental = { plan, shape, draw, WORDS, STORIES };
})(window.Rome);
