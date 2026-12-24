/**
 * Building sites and burnt-out houses, on the lots of a quarter that stand empty as `site` or `burnt`
 * (plan/blocks.js). Drawn by world/blocks.js with the rest of its block; everything stays inside the lot, so streets, doors
 * and the neighbours keep their room.
 *
 *   site    walls going up in brick, stepped as masons leave them, with scaffolding, a treadwheel crane where the lot has room for
 *           one, heaps of brick, tile, sand, beams and marble in the yard before them, and by day the people who build
 *   burnt   what a fire left: the shell of a house open to the sky, soot over its windows, fallen beams and rubble, and
 *           raking props that hold up its front
 *
 * Sizes are of the lot, choices of its seed. At mid distance only the walls and the bare bones of the crane are drawn.
 */
(function (Rome) {
  'use strict';

  const settings = {
    step: 1.5, thick: 0.45, storey: 3.5, // m: length of wall that is one height, its thickness, a floor
    yard: [5, 10.5], deepest: 14, // m of a deep lot left open before the walls; depth of what is built at most
    scaffold: 1.5, shore: 3.35, // m kept before a wall for its scaffolding, for its props
    cross: 7, // m between cross walls
    porters: 2,
  };
  const K09B = 'K09b_insula_life', LIFT = 0.12;
  const SWING = 9, BENT = 10; // roles of a crowd row

  /** The lot as its builder sees it: u along the front, d into it, and what stands there already. */
  function plotOf(E, b, terrain, K) {
    const ring = b.lot.ring;
    let area = 0;
    for (let i = 0; i < 4; i++) { const p = ring[i], q = ring[(i + 1) % 4]; area += p[0] * q[1] - q[0] * p[1]; }
    const F = K.faceOf(ring[0], ring[1], K.outward(ring[0], ring[1], Math.sign(area) || 1), b.floorY);
    const local = ring.map(([x, z]) => { const dx = x - F.S[0], dz = z - F.S[1]; return [dx * F.e[0] + dz * F.e[1], -(dx * F.o[0] + dz * F.o[1])]; });
    const at = (u, d) => [F.S[0] + F.e[0] * u - F.o[0] * d, F.S[1] + F.e[1] * u - F.o[1] * d];
    /** From where to where the lot reaches at depth d. */
    const span = (d) => {
      let a = 1e9, c = -1e9;
      for (let i = 0; i < 4; i++) {
        const p = local[i], q = local[(i + 1) % 4];
        if ((p[1] - d) * (q[1] - d) > 0 || Math.abs(p[1] - q[1]) < 1e-6) continue;
        const u = p[0] + ((q[0] - p[0]) * (d - p[1])) / (q[1] - p[1]);
        a = Math.min(a, u); c = Math.max(c, u);
      }
      return [a, c];
    };
    const wide = (d0, d1) => { const p = span(d0), q = span(d1); return [Math.max(p[0], q[0]), Math.min(p[1], q[1])]; };
    const depth = Math.min(local[2][1], local[3][1]);
    const taken = [];
    /** Is u0..u1 by d0..d1 inside the lot, `m` from its edge, and free? */
    const fits = (u0, u1, d0, d1, m) => {
      if (d0 < m || d1 > depth - m) return false;
      const [a, c] = wide(d0, d1);
      return u0 > a + m && u1 < c - m && !taken.some((t) => u0 < t[1] && u1 > t[0] && d0 < t[3] && d1 > t[2]);
    };
    const H = (u, d) => { const p = at(u, d); return terrain.heightAt(p[0], p[1]); };
    return { E, F, K, b, at, wide, depth, taken, fits, H, floor: b.floorY };
  }

  /** Writes a prop of the kit at (u, d) of the lot, turned by `q` quarter turns: its front is to the street at 0. */
  function prop(P, key, u, d, q, y, how) {
    const { E, F } = P, c = [1, 0, -1, 0][q & 3], s = [0, 1, 0, -1][q & 3], o = P.at(u, d);
    const to = (p) => { const x = p[0] * c - p[2] * s, z = p[0] * s + p[2] * c, w = [o[0] + F.e[0] * x - F.o[0] * z, y + p[1], o[1] + F.e[1] * x - F.o[1] * z]; if (p.length > 3) w[3] = p[3]; return w; };
    const turn = (nx, ny, nz) => { const x = nx * c - nz * s, z = nx * s + nz * c; return [F.e[0] * x - F.o[0] * z, ny, F.e[1] * x - F.o[1] * z]; };
    const pen = {
      mark: 0,
      tri: (a, b, e, nx, ny, nz, base) => E.tri(to(a), to(b), to(e), turn(nx, ny, nz), base.key),
      raw(a, b, e, base) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
        this.tri(a, b, e, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, base);
      },
    };
    if (how) how(new Rome.propkit.Shaper(pen)); else Rome.propkit.draw(pen, key);
  }

  /** Tries to find room for `w` by `l` m (across and along its front to back; `back`: how much of `l` lies behind its middle). */
  function room(P, r, w, l, back, turns, zone, tries) {
    for (let i = 0; i < (tries || 24); i++) {
      const q = turns[Math.floor(r() * turns.length)], f = l - back;
      const box = q === 0 ? [-w / 2, w / 2, -f, back] : q === 2 ? [-w / 2, w / 2, -back, f] : q === 1 ? [-back, f, -w / 2, w / 2] : [-f, back, -w / 2, w / 2];
      const u = zone[0] - box[0] + r() * (zone[1] - zone[0] - box[1] + box[0]), d = zone[2] - box[2] + r() * (zone[3] - zone[2] - box[3] + box[2]);
      if (!P.fits(u + box[0], u + box[1], d + box[2], d + box[3], 0.25)) continue;
      P.taken.push([u + box[0] - 0.35, u + box[1] + 0.35, d + box[2] - 0.35, d + box[3] + 0.35]);
      return { u, d, q };
    }
    return null;
  }

  /**
   * A wall of masonry from p0 to p1 along u (`dir` 'u', at depth `line` and what lies behind it) or along d. `top(p)`: its height over the
   * floor, stepped; or with `ruin`, the heights at the ends of its lengths: broken off aslant and black towards the top. `open(i, n)`: what length of wall i has: 0 nothing, 1 a doorway, 2 a window in every floor. `skin`: the
   * keys of its two faces, the outer first.
   */
  function wall(P, dir, p0, p1, line, top, open, skin, ruin) {
    const { E, F, K } = P, n = Math.max(1, Math.round((p1 - p0) / settings.step)), w = (p1 - p0) / n, T = settings.thick, S = settings.storey;
    const tops = ruin || Array.from({ length: n }, (_, i) => top(p0 + (i + 0.5) * w));
    /** Does the length beside i, `by` away, hide the end of its masonry? */
    const hides = (i, by) => i + by >= 0 && i + by < n && !open(i + by, n) && (!!ruin || tops[i + by] >= tops[i]);
    let ends = [true, true];
    const piece = (a, c, y0, y1, y2) => { // `y2`: its height at c, if that is another
      if (ruin) return slanted(P, dir, a, c, line, y0, y1, y2 === undefined ? y1 : y2, skin, ends);
      if (y1 - y0 < 0.05) return;
      const [x0, x1, o0, o1] = dir === 'u' ? [a, c, -line - T, -line] : [line, line + T, -c, -a];
      const [front, back] = dir === 'u' ? ['f', 'b'] : ['l', 'r'];
      K.box(E, F, x0, x1, o0, o1, y0, y1, skin[0], front);
      K.box(E, F, x0, x1, o0, o1, y0, y1, skin[1], back);
      K.box(E, F, x0, x1, o0, o1, y0, y1, 'brick_old', 't' + (ends[0] ? (dir === 'u' ? 'l' : 'f') : '') + (ends[1] ? (dir === 'u' ? 'r' : 'b') : ''));
    };
    for (let i = 0; i < n; i++) {
      const a = p0 + i * w, c = a + w, ha = tops[i], hc = ruin ? ruin[i + 1] : ha, h = Math.min(ha, hc), y = P.floor, how = open(i, n);
      ends = [!hides(i, -1), !hides(i, 1)];
      const base = y - 0.8; // the ground may fall away
      if (h <= 0.1) { piece(a, c, base, y + 0.06); continue; }
      if (!how) { piece(a, c, base, y + ha, y + hc); continue; }
      let from = base;
      for (let s = 0; s * S < h; s++) {
        const lo = s === 0 && how === 1 ? 0.04 : s * S + 1, hi = s * S + (s === 0 && how === 1 ? 2.6 : 2.5);
        if (h <= (ruin ? hi + 0.2 : lo + 0.2)) break; // broken off below its lintel, the gap has fallen in
        piece(a, c, from, y + lo);
        from = y + hi;
        if (h > hi + 0.05) under(P, dir, a, c, line, y + hi, skin[1]);
        if (ruin && dir === 'u' && h > hi + 0.3) stain(P, a, c, line, y + hi, Math.min(h - hi, 1.7), 'smokeSoot');
      }
      if (y + h > from) piece(a, c, from, y + ha, y + hc);
    }
  }
  /** A length of a ruined wall from y0 up to `ya` at a and `yc` at c. */
  function slanted(P, dir, a, c, line, y0, ya, yc, skin, ends) {
    const { E, F } = P, T = settings.thick, top = P.floor + 7.5;
    const at = (p, w, y) => { const q = dir === 'u' ? F.P(p, y, -line - w) : F.P(line + w, y, -p); q[3] = Math.max(0.34, Math.min(q[3] === undefined ? 1 : q[3], 1 - 0.62 * Math.max(0, (y - P.floor) / (top - P.floor)))); return q; };
    const e = [F.e[0], 0, F.e[1]], o = F.n, flip = (v) => [-v[0], 0, -v[2]], [out, back] = dir === 'u' ? [o, flip(o)] : [flip(e), e], [low, high] = dir === 'u' ? [flip(e), e] : [o, flip(o)];
    E.quad(at(a, 0, y0), at(c, 0, y0), at(c, 0, yc), at(a, 0, ya), out, skin[0]);
    E.quad(at(a, T, y0), at(c, T, y0), at(c, T, yc), at(a, T, ya), back, skin[1]);
    E.quad(at(a, 0, ya), at(c, 0, yc), at(c, T, yc), at(a, T, ya), [0, 1, 0], 'brick_old');
    if (ends[0]) E.quad(at(a, 0, y0), at(a, T, y0), at(a, T, ya), at(a, 0, ya), low, 'brick_old');
    if (ends[1]) E.quad(at(c, 0, y0), at(c, T, y0), at(c, T, yc), at(c, 0, yc), high, 'brick_old');
  }
  /** The underside of a lintel. */
  function under(P, dir, a, c, line, y, key) {
    const { E, F } = P, T = settings.thick, q = dir === 'u' ? [[a, -line], [c, -line], [c, -line - T], [a, -line - T]] : [[line, -a], [line, -c], [line + T, -c], [line + T, -a]];
    const p = q.map(([x, o]) => F.P(x, y, o));
    E.quad(p[0], p[1], p[2], p[3], [0, -1, 0], key);
  }
  /** Where the smoke came out: a tongue of soot over an opening. */
  function stain(P, a, c, line, y, h, key) {
    const { E, F } = P, m = (a + c) / 2, w = (c - a) / 2, o = -line + 0.015;
    const pts = [[a + 0.05, y], [c - 0.05, y], [m + w * 0.8, y + h * 0.55], [m + w * 0.2, y + h], [m - w * 0.6, y + h * 0.7]].map(([x, h1]) => { const q = F.P(x, h1, o); q[3] = 0.5; return q; });
    for (let i = 1; i < pts.length - 1; i++) E.tri(pts[0], pts[i], pts[i + 1], F.n, key);
  }

  // ------------------------------------------------------------------ a building site
  function site(P, r, D) {
    const { E, b } = P, S = settings, near = D.fittings, deep = P.depth >= 10.5;
    const d0 = deep ? Math.min(S.yard[1], Math.max(S.yard[0], P.depth * 0.46)) + S.scaffold : Math.min(S.scaffold, Math.max(0.1, P.depth - 5)), d1 = Math.min(P.depth - 0.3, d0 + S.deepest);
    const [ua, uc] = P.wide(d0, d1), u0 = ua + 0.3, u1 = uc - 0.3;
    if (u1 - u0 < 2.5 || d1 - d0 < 2.5) return;
    const skin = [r() < 0.5 ? 'brick' : 'brick_pale', 'brick'], side = r() < 0.5 ? 0 : 1, most = 4.8 + r() * 2.4, len = u1 - u0 + d1 - d0;
    // highest at one back corner, and lower with the way from it, in courses left ragged for the next
    const high = (u, d) => { const k = ((side ? u1 - u : u - u0) + (d1 - d)) / len; return Math.max(0.6, Math.round((most * (1.08 - k * 0.95)) / 0.6 + (r() - 0.5) * 0.8) * 0.6); };
    const T = S.thick, door = Math.floor(r() * 3);
    wall(P, 'u', u0, u1, d0, (u) => high(u, d0), (i, n) => (i % 3 === door || (n < 3 && i === 0) ? 1 : i % 3 === (door + 1) % 3 && n > 3 ? 0 : i % 2 ? 2 : 0), skin);
    wall(P, 'u', u0, u1, d1 - T, (u) => high(u, d1), () => 0, skin);
    wall(P, 'd', d0 + T, d1 - T, u0, (d) => high(u0, d), () => 0, skin);
    wall(P, 'd', d0 + T, d1 - T, u1 - T, (d) => high(u1, d), () => 0, skin);
    const rooms = Math.max(1, Math.round((u1 - u0) / S.cross));
    for (let i = 1; i < rooms; i++) { const u = u0 + ((u1 - u0) * i) / rooms; wall(P, 'd', d0 + T, d1 - T, u, (d) => Math.min(3.6, high(u, d)), (k, n) => (k === (n >> 1) ? 1 : 0), skin); }
    const solid = E.solid, y = (u, d) => P.H(u, d) + LIFT;
    // the first beams of a floor
    if (near && most > 5) for (let i = 0; i < 6; i++) {
      const u = side ? u1 - 0.9 - i * 0.75 : u0 + 0.9 + i * 0.75;
      if (u < u0 + 0.5 || u > u1 - 0.5) break;
      E.solid = false;
      prop(P, null, u, 0, 0, P.floor, (s) => s.bar([0, 3.35, Math.max(d0 + 0.1, d1 - 6)], [0, 3.35, d1 - 0.1], 0.2, 'timber'));
    }
    if (d0 >= S.scaffold && near) {
      E.solid = false;
      const n = Math.min(5, Math.floor((u1 - u0) / 3)), from = side ? u1 - n * 3 : u0;
      for (let i = 0; i < n; i++) E.model(K09B, 'scaffold_bay_0300', P.F.P(from + i * 3, P.floor - 0.1, -d0 + 0.05), P.F.e, P.F.o, [1, 1, 1], false);
      if (n) prop(P, 'ladder', from + (side ? 0.6 : n * 3 - 0.6), d0 - 1.35, 0, y(from + 1.5, d0 - 1.4));
    }
    P.taken.push([u0 - 1, u1 + 1, d0 - (d0 >= S.scaffold ? S.scaffold : 0), 1e3]);
    // the yard before the walls; a shallow lot has its heaps inside them
    const zone = deep ? [ua, uc, 0.3, d0 - S.scaffold] : [u0 + T, u1 - T, d0 + T, d1 - T];
    if (!deep) P.taken.length = 0;
    E.solid = true;
    const crane = deep && room(P, r, 6.6, 8.9, 6.3, [1, 3, 2, 1, 3], zone, 60);
    if (crane) {
      if (near) prop(P, 'crane', crane.u, crane.d, crane.q, y(crane.u, crane.d));
      else prop(P, null, crane.u, crane.d, crane.q, y(crane.u, crane.d), (s) => { for (const x of [-1.15, 1.15]) s.bar([x, 0, 0], [x * 0.2, 7.5, -2.2], 0.26, 'timber'); s.turn(-0.5, 0, 0.75, [[1.45, 0], [1.45, 1]], 8, 'wood_weathered', 'x', 1.7); });
      E.solid = false;
      if (near) prop(P, null, crane.u, crane.d, crane.q, y(crane.u, crane.d), (s) => { // what it lifts
        s.box(0, 1.1, -2.35, 1.1, 0.55, 0.6, 'marble');
        for (const x of [-0.45, 0.45]) s.bar([x, 1.66, -2.35], [0, 1.98, -2.35], 0.035, 'hemp');
      });
    }
    if (!near) { E.solid = solid; return; }
    const heap = (key, w, l, turns) => { const p = room(P, r, w, l, l / 2, turns || [0, 1, 2, 3], zone); E.solid = true; if (p) prop(P, key, p.u, p.d, p.q, y(p.u, p.d)); return p; };
    const mortar = heap('mortar', 1.7, 1.9), bricks = heap('brick_stack', 2.9, 1.1);
    const big = (zone[1] - zone[0]) * (zone[3] - zone[2]);
    heap('sand_heap', 2.9, 2.9);
    if (big > 45) heap('brick_stack', 2.9, 1.1);
    if (b.tier !== 'shabby' && big > 40) { heap('block', 1.6, 1.1); if (big > 70) { heap('block', 1.6, 1.1); heap('column_drum', 1.5, 1.5); } }
    if (big > 30) heap('tile_stack', 2.6, 1.6);
    if (big > 60) heap('beam_stack', 3.2, 1.8);
    if (big > 80) heap('lime_pit', 4.2, 2.2);
    E.solid = solid;
    if (!E.spot) return;
    // who builds: by day only (their rank), none where nothing lies ready
    const people = [], put = (u, d, u2, d2, w) => { const p = P.at(u, d); people.push(Object.assign({ sort: r() < 0.65 ? 'labourer' : 'craftsman', x: p[0], z: p[1], to: P.at(u2, d2), dy: P.H(u, d) + LIFT - P.floor, rank: 0.72 + r() * 0.2 }, w)); };
    const beside = (p, out) => { const s = [0, 1, 0, -1][p.q & 3], c = [1, 0, -1, 0][p.q & 3]; return [p.u + s * out, p.d - c * out]; }; // before its front
    if (mortar) { const [u, d] = beside(mortar, 0.85); put(u, d, mortar.u, mortar.d, { role: SWING }); }
    if (deep) {
      const u = side ? u0 + 1.2 : u1 - 1.2, d = d0 - 0.55; // at the low end of the wall
      put(u, d, u, d0 + 1, { role: BENT, sort: 'craftsman' });
      if (bricks) for (let i = 0; i < S.porters; i++) {
        const [bu, bd] = beside(bricks, 0.85 + i * 0.5), tu = u + (side ? 1 : -1) * (1.1 + i * 0.9), line = [[bu, bd], [tu, d - 0.2]];
        if (clear(P, line)) put(bu, bd, tu, d - 0.2, { carry: P.at(tu, d - 0.2), holds: i ? 'basket' : 'load on the back', sort: 'labourer' });
      }
      if (big > 40) { const p = room(P, r, 0.8, 0.8, 0.4, [0], zone); if (p) put(p.u, p.d, (u0 + u1) / 2, d0, { sort: 'merchant', holds: 'writing tablet' }); }
    }
    const c = P.at((zone[0] + zone[1]) / 2, (zone[2] + zone[3]) / 2);
    if (people.length) E.spot({ t: 'site', x: c[0], y: P.floor, z: c[1], people });
  }
  /** Is the straight way along `line` free of what stands about, but for its ends? */
  function clear(P, [a, c]) {
    for (let k = 0.12; k < 0.9; k += 0.04) { const u = a[0] + (c[0] - a[0]) * k, d = a[1] + (c[1] - a[1]) * k; if (P.taken.slice(1).some((t) => u > t[0] + 0.1 && u < t[1] - 0.1 && d > t[2] + 0.1 && d < t[3] - 0.1)) return false; }
    return true;
  }

  // ------------------------------------------------------------------ a burnt-out house
  function burnt(P, r, D) {
    const { E } = P, S = settings, near = D.fittings, before = P.depth >= 9.5, T = S.thick;
    const d0 = before ? S.shore : 0.1, d1 = Math.min(P.depth - 0.3, d0 + S.deepest), [ua, uc] = P.wide(d0, d1), u0 = ua + 0.3, u1 = uc - 0.3;
    if (u1 - u0 < 2.5 || d1 - d0 < 2.5) return;
    const face = ['plaster_cream', 'plaster_ochre_faded', 'plaster_grey'][Math.floor(r() * 3)], skin = [face, 'plaster_soot'], full = u1 - u0 > 5 || r() < 0.5 ? 6.9 : 5.6;
    // the heights along a wall of `l` m: from one end to the other, with a gap somewhere
    const broken = (l, from, to) => {
      const n = Math.max(1, Math.round(l / S.step)), gap = 1 + Math.floor(r() * n), out = [];
      for (let i = 0; i <= n; i++) out.push(Math.max(0.4, (from + ((to - from) * i) / n) * (i === gap ? 0.62 : 0.88 + r() * 0.2)));
      return out;
    };
    const [hl, hr] = r() < 0.5 ? [full, full * 0.72] : [full * 0.72, full], hb = full * (0.3 + r() * 0.3);
    wall(P, 'u', u0, u1, d0, null, (i, n) => (i === n >> 1 ? 1 : (i + (n >> 1)) % 2 ? 0 : 2), skin, broken(u1 - u0, hl, hr));
    wall(P, 'u', u0, u1, d1 - T, null, () => 0, ['plaster_soot', 'brick_old'], broken(u1 - u0, hb, hb));
    wall(P, 'd', d0 + T, d1 - T, u0, null, () => 0, ['brick_old', 'plaster_soot'], broken(d1 - d0 - 2 * T, hl, hb));
    wall(P, 'd', d0 + T, d1 - T, u1 - T, null, () => 0, ['plaster_soot', 'brick_old'], broken(d1 - d0 - 2 * T, hr, hb));
    if (!near) return;
    const solid = E.solid, y = (u, d) => P.H(u, d) + LIFT;
    // raking props before the front, or behind it where the lot is shallow
    const n = Math.max(2, Math.min(6, Math.round((u1 - u0) / 3)));
    for (let i = 0; i < n; i++) {
      const u = u0 + 0.5 + ((u1 - u0 - 1) * i) / (n - 1), out = before ? -1 : 1, foot = Math.min(S.shore - 0.35, d1 - d0 - 1.2);
      if (Math.abs(u - (u0 + u1) / 2) < 0.9) continue; // the doorway
      E.solid = true;
      const line = before ? d0 : d0 + T;
      prop(P, null, u, line, 0, y(u, line + out * foot), (s) => {
        s.bar([0, 0.05, out * foot], [0, 4.4, out * 0.1], 0.24, 'timber');
        s.bar([0, 0.05, out * (foot - 0.35)], [0, 2.4, out * 0.1], 0.18, 'timber');
        s.box(0, -0.15, out * (foot - 0.1), 0.45, 0.28, 0.7, 'wood_weathered');
        s.box(0, 1.9, out * 0.06, 0.32, 2.8, 0.1, 'wood_weathered');
      });
    }
    // what came down: heaps, and charred beams across them
    const zone = [u0 + T, u1 - T, (before ? d0 : d0 + S.shore) + T, d1 - T], black = (p) => { p[3] = 0.28; return p; };
    if (zone[3] - zone[2] < 1.5) zone[2] = d0 + T;
    for (let i = 0; i < Math.min(7, Math.round(((zone[1] - zone[0]) * (zone[3] - zone[2])) / 14) + 1); i++) {
      const u = zone[0] + 1.2 + r() * Math.max(0, zone[1] - zone[0] - 2.4), d = zone[2] + 1 + r() * Math.max(0, zone[3] - zone[2] - 2), g = y(u, d), p = P.at(u, d), l = 2 + r() * 2.2, a = r() * 6.3, lift = 0.7 + r() * 1.6;
      E.solid = false;
      E.model(K09B, 'rubble_heap', [p[0], g, p[1]], P.F.e, P.F.o, [Math.min(1, (zone[1] - zone[0]) / 3.2), 0.9, 0.8 + r() * 0.6], false);
      const reach = Math.min(l, zone[1] - zone[0] - 0.4, zone[3] - zone[2] - 0.4) / 2;
      const c = [Math.max(zone[0] + reach, Math.min(zone[1] - reach, u)), Math.max(zone[2] + reach, Math.min(zone[3] - reach, d))];
      for (const t of [a, a + 1.1]) prop(P, null, c[0], c[1], 0, g, (s) => {
        const mb = s.mb, tri = mb.tri;
        mb.tri = (q0, q1, q2, ...n) => tri(black([...q0]), black([...q1]), black([...q2]), ...n);
        s.bar([-Math.cos(t) * reach, 0.25, -Math.sin(t) * reach], [Math.cos(t) * reach, 0.25 + lift, Math.sin(t) * reach], 0.2, 'smokeSoot');
        mb.tri = tri;
      });
    }
    E.solid = solid;
  }

  /** Draws the lot `b` ('site' or 'burnt') at detail `D` of world/blocks.js. `kit`: its helpers. */
  function draw(E, b, terrain, D, kit) {
    if (D.far) return;
    const P = plotOf(E, b, terrain, kit);
    E.solid = true;
    (b.vacant === 'site' ? site : burnt)(P, kit.rng(kit.h2(b.seed, 13, 2)), D);
    E.solid = true;
  }

  Rome.worksites = { settings, draw };
})(window.Rome);
