/**
 * The lanes and alleys between the houses of a quarter: what their ground is
 * like from wall to wall, and what stands and leans along the walls. Used by world/blocks.js.
 *
 * The ground is one floor of earth, drawn by the shader (`romeLane` in render/textures.js) as earth, stones, a gutter that
 * wanders down the middle, and dirt against the walls. It needs no triangles of its own: each corner of the floor carries how
 * far it is from the middle of the lane and from the nearest wall, and how well the lane is paved there (`field`). So no edge
 * of the paving is a line that somebody drew, and the grid the floor is cut in never shows.
 *
 * Along the walls (`beside`) stand small things that the kits have already, in bays without a door or a shop, each only where a
 * person still gets past. An arch (`arches`) props two tall houses apart across an alley here and there, as over the
 * Clivus Scauri. Shares and sizes are estimates (grade D).
 */
(function (Rome) {
  'use strict';

  const REACH = 3.2; // m past the lane's own edge that its ground runs on, over yard ground and the feet of walls
  const WALL = 2; // m: a wall farther off than this makes no difference to the ground
  const CELL = 8; // m, the buckets of a field
  /** How well a lane is paved, 0 bare earth to 1 whole paving: by its kind, then more or less by the state and the density of the quarter. */
  const PAVED = { vicus: 0.66, alley: 0.45 };
  const BY_QUALITY = { shabby: -0.1, 'well kept': 0.14 };
  const BY_DENSITY = { patrician: 0.16, industrial: 0.12, sparse: -0.08, outskirts: -0.2 };
  const CENTRAL = { vicus: 1, alley: 0.9 }; // the paved lanes of K34 and K38
  const OWN = 0.12; // and by the lane itself, either way
  const MOUTH = [5, 0.35]; // m from its ends over which a lane is paved better, and by how much
  const FADE = 0.12; // less paved for each metre past the lane's own edge
  const PASS = 1.4; // m that stay free beside whatever stands in a lane
  const TURNS = 5; // m of a lane in which big things stand on one of its sides only

  const hash = (s) => Rome.blocks.hashStr(s);

  /** How well lane `ln` of the quarter `zone` is paved. */
  function pavedOf(ln, zone) {
    if (zone && (zone.density === 'central' || zone.density === 'monumental')) return CENTRAL[ln.kind] || CENTRAL.alley;
    const own = ((hash(ln.id) % 1000) / 500 - 1) * OWN;
    return Math.max(0.05, Math.min(0.9, (PAVED[ln.kind] || PAVED.alley) + own + ((zone && BY_QUALITY[zone.quality]) || 0) + ((zone && BY_DENSITY[zone.density]) || 0)));
  }

  /** The outlines on the ground of what stands on a lot. */
  function outlines(b) {
    if (b.vacant) return b.vacant === 'burnt' || b.vacant === 'site' ? [] : [b.lot.ring];
    return b.wings.map((w) => w.ring).concat(b.yard ? [b.yard] : [], b.platform ? [b.platform] : []);
  }

  /**
   * The lanes and walls of the layout `res` in `box` ([x0, z0, x1, z1]), for the ground of one chunk:
   *   lane(x, z)       the lane whose ground (x, z) is, or null
   *   corner(ln, x, z) what the shader reads at a corner of its floor: [paved 0..1, m from the middle (negative on one side), m from the nearest wall]
   */
  function field(res, box) {
    const m = REACH + 3, x0 = box[0] - m, z0 = box[1] - m, W = Math.ceil((box[2] - box[0] + 2 * m) / CELL), N = Math.ceil((box[3] - box[1] + 2 * m) / CELL);
    const lanes = new Array(W * N), walls = new Array(W * N);
    const add = (grid, a, b, reach, e) => {
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach - x0) / CELL)), i1 = Math.min(W - 1, Math.floor((Math.max(a[0], b[0]) + reach - x0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach - z0) / CELL)), j1 = Math.min(N - 1, Math.floor((Math.max(a[1], b[1]) + reach - z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) (grid[i + j * W] = grid[i + j * W] || []).push(e);
    };
    const zone = res.zones && res.zones[0];
    for (const ln of res.lanes) {
      if (!ln.points.some((p, k) => k && Math.max(p[0], ln.points[k - 1][0]) > x0 && Math.min(p[0], ln.points[k - 1][0]) < x0 + W * CELL && Math.max(p[1], ln.points[k - 1][1]) > z0 && Math.min(p[1], ln.points[k - 1][1]) < z0 + N * CELL)) continue;
      const half = (ln.width || 2.7) / 2, last = ln.points.length - 1, paved = pavedOf(ln, zone);
      for (let k = 0; k < last; k++) {
        const a = ln.points[k], b = ln.points[k + 1];
        add(lanes, a, b, half + REACH, { ln, a, b, half, paved, ends: [ln.points[0], ln.points[last]] });
      }
    }
    const FAR = 60; // m: no lot is as large
    for (const b of res.lotB.values()) {
      const c = b.lot.centre;
      if (c[0] < box[0] - FAR || c[0] > box[2] + FAR || c[1] < box[1] - FAR || c[1] > box[3] + FAR) continue;
      for (const ring of outlines(b)) for (let k = 0; k < ring.length; k++) { const c = ring[(k + 1) % ring.length]; add(walls, ring[k], c, WALL, [ring[k], c]); }
    }
    const at = (grid, x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return (i >= 0 && j >= 0 && i < W && j < N && grid[i + j * W]) || []; };
    /** Distance from (x, z) to the line through a piece's two ends, negative on one side, and to the piece itself. */
    const off = (s, x, z) => {
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l = Math.hypot(dx, dz) || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (l * l)));
      const d = Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t);
      return [((x - s.a[0]) * dz - (z - s.a[1]) * dx) / l < 0 ? -d : d, d];
    };
    /** Distance to the nearest wall, up to WALL. */
    const wallAt = (x, z) => {
      let least = WALL * WALL;
      for (const [a, b] of at(walls, x, z)) {
        const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), u = x - a[0] - dx * t, v = z - a[1] - dz * t;
        if (u * u + v * v < least) least = u * u + v * v;
      }
      return Math.sqrt(least);
    };
    const known = new Map(); // the corners of whole cells, which up to four cells share
    const field = {
      lane(x, z) {
        let best = null, least = REACH;
        for (const s of at(lanes, x, z)) { const d = off(s, x, z)[1] - s.half; if (d < least) { least = d; best = s.ln; } }
        return best;
      },
      corner(ln, x, z) {
        if (x !== Math.round(x) || z !== Math.round(z)) return field.work(ln, x, z);
        const key = ln.index * 4194304 + (x - Math.floor(x0)) * 1024 + (z - Math.floor(z0));
        let c = known.get(key);
        if (!c) known.set(key, (c = field.work(ln, x, z)));
        return c;
      },
      work(ln, x, z) {
        let d = Infinity, side = 0;
        for (const s of at(lanes, x, z)) if (s.ln === ln) { const o = off(s, x, z); if (o[1] < d) { d = o[1]; side = o[0]; } }
        if (d === Infinity) return [0, REACH + 2, WALL]; // past the lane's reach: earth
        let paved = 0, all = 0;
        // where lanes meet, their paving passes over into each other
        for (const s of at(lanes, x, z)) {
          const past = Math.max(0, off(s, x, z)[1] - s.half);
          if (past >= REACH) continue;
          const w = (1 - past / REACH) ** 3, e = s.ends, mouth = Math.min(Math.hypot(e[0][0] - x, e[0][1] - z), Math.hypot(e[1][0] - x, e[1][1] - z));
          paved += w * (s.paved + Math.max(0, 1 - mouth / MOUTH[0]) * MOUTH[1] - past * FADE);
          all += w;
        }
        return [all ? Math.max(0, Math.min(1, paved / all)) : 0, side, wallAt(x, z)];
      },
    };
    return field;
  }

  // ------------------------------------------------------------------ across a lane
  /** The nearest wall of building `b` from `p` along the unit vector `n`: { d, wing, face, along } or null. */
  function hit(b, p, n) {
    let best = null;
    for (const w of b.wings) {
      for (let k = 0; k < w.ring.length; k++) {
        const a = w.ring[k], c = w.ring[(k + 1) % w.ring.length], ex = c[0] - a[0], ez = c[1] - a[1], den = n[0] * ez - n[1] * ex;
        if (Math.abs(den) < 1e-6) continue;
        const d = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / den;
        if (d > 0 && u >= 0 && u <= 1 && (!best || d < best.d)) best = { d, wing: w, face: k, along: u * Math.hypot(ex, ez), slant: Math.abs(den) / Math.hypot(ex, ez) };
      }
    }
    return best;
  }

  /** The building on the lot at (x, z), or null. */
  function buildingAt(res, x, z) {
    const g = res.grid, i = res.lotIndexCell(Math.floor(x) - g.i0, Math.floor(z) - g.j0), lot = i >= 0 ? res.lots[i] : null, b = lot && res.lotB.get(lot.id);
    return b && !b.vacant && !b.mon ? b : null;
  }

  /** The two buildings that face each other across lane `ln` at `p`, with the distance to the wall of each: [{ b, d, ... }, { b, d, ... }], or null. */
  function across(res, ln, p, n) {
    const out = [];
    for (const s of [1, -1]) {
      const dir = [n[0] * s, n[1] * s];
      let h = null;
      for (let v = (ln.width || 2.7) / 2 + 0.3; v < 4.5 && !h; v += 0.8) { const b = buildingAt(res, p[0] + dir[0] * v, p[1] + dir[1] * v); h = b && hit(b, p, dir); if (h) h.b = b; }
      if (!h) return null;
      out.push(h);
    }
    return out;
  }

  /** Whether something standing `deep` m out from the wall at `p`, whose outward side is `o`, leaves room to get past. */
  function leavesRoom(res, p, o, deep) {
    for (let v = deep + 0.3; v < deep + PASS; v += 0.3) {
      const x = p[0] + o[0] * v, z = p[1] + o[1] * v, b = buildingAt(res, x, z);
      if (b && b.wings.some((w) => Rome.geom.pointInRing(x, z, w.ring))) return false;
    }
    return true;
  }

  const ARCH = { every: [34, 60], share: 0.55, thick: 0.45, spring: 4.1, rise: 0.42, crown: 0.45, parts: 6, span: [2, 5.2] }; // m; `rise` of the span

  /** The arches over alley `ln`: [{ t: 'a', p, q: feet on the two walls, n, owner, key }], where houses of three floors or more stand on both sides. */
  function arches(res, ln) {
    const out = [], r = Rome.blocks.rng(Rome.blocks.h2(hash(ln.id), 5, 41));
    let s = 10 + r() * ARCH.every[0];
    for (let k = 0; k + 1 < ln.points.length; k++) {
      const a = ln.points[k], b = ln.points[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
      for (; s < L; s += ARCH.every[0] + r() * (ARCH.every[1] - ARCH.every[0])) {
        if (r() > ARCH.share) continue;
        const p = [a[0] + d[0] * s, a[1] + d[1] * s], two = across(res, ln, p, n);
        if (!two || two.some((h) => h.wing.storeys < 3 || h.b.arcade || h.slant < 0.85)) continue;
        const span = two[0].d + two[1].d;
        if (span < ARCH.span[0] || span > ARCH.span[1]) continue;
        out.push({ t: 'a', p: [p[0] + n[0] * two[0].d, p[1] + n[1] * two[0].d], q: [p[0] - n[0] * two[1].d, p[1] - n[1] * two[1].d], owner: ln.id, key: two[0].b.brick });
      }
      s -= L;
    }
    return out;
  }

  /** Draws an arch of `arches` into an Emit: two faces, the round under it and its top. The feet run a little into the walls. */
  function drawArch(E, it, terrain) {
    const H = (x, z) => (terrain.meshHeightAt ? terrain.meshHeightAt(x, z) : terrain.heightAt(x, z));
    const { p, q } = it, L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], o = [-d[1], d[0]], half = ARCH.thick / 2, IN = 0.12;
    const spring = Math.max(H(p[0], p[1]), H(q[0], q[1])) + ARCH.spring, rise = L * ARCH.rise, top = spring + rise + ARCH.crown;
    const at = (u, y, v) => [p[0] + d[0] * u + o[0] * v, y, p[1] + d[1] * u + o[1] * v];
    E.owner = it.owner;
    E.solid = false; // over everyone's head
    const curve = [];
    for (let i = 0; i <= ARCH.parts; i++) { const a = Math.PI * (i / ARCH.parts); curve.push([(L / 2) * (1 - Math.cos(a)), spring + rise * Math.sin(a)]); }
    curve[0][0] = -IN; curve[ARCH.parts][0] = L + IN;
    for (let i = 0; i < ARCH.parts; i++) {
      const [u0, y0] = curve[i], [u1, y1] = curve[i + 1];
      for (const s of [1, -1]) E.quad(at(u0, y0, half * s), at(u1, y1, half * s), at(u1, top, half * s), at(u0, top, half * s), [o[0] * s, 0, o[1] * s], it.key);
      const mid = (u0 + u1) / 2 - L / 2;
      E.quad(at(u0, y0, -half), at(u1, y1, -half), at(u1, y1, half), at(u0, y0, half), [-d[0] * mid, spring - (y0 + y1) / 2 - 0.01, -d[1] * mid], it.key);
    }
    E.quad(at(-IN, top, -half), at(L + IN, top, -half), at(L + IN, top, half), at(-IN, top, half), [0, 1, 0], it.key);
    E.solid = true;
  }

  // ------------------------------------------------------------------ along the walls
  const K09B = 'K09b_insula_life', K09C = 'K09c_yard_life', K19 = 'K19_street_clutter', K28 = 'K28_yard';
  /**
   * What stands against a wall: [model, part, scale along, out and up, half its length, how far out it reaches, how far out its origin
   * is, solid, weight in an alley, weight in a lane]. `js` parts are drawn here, and squeeze into a narrower place, down to `LEAST`. Heavy parts (over 100 triangles) are left out:
   * there are thousands of these walls.
   */
  const BESIDE = {
    planks: ['js', 'planks', 1, 1, 1, 0.8, 0.5, 0, false, 5, 3],
    weeds: ['js', 'weeds', 1, 1, 1, 0.9, 0.35, 0, false, 9, 5],
    sherds: ['js', 'sherds', 1, 1, 1, 0.6, 0.55, 0, false, 5, 2],
    buttress: [K09B, 'buttress', 1, 0.45, 0.9, 0.45, 0.54, 0, true, 3, 1],
    crates: [K19, 'crate_stack', 0.9, 0.9, 1, 0.55, 0.52, 0.02, true, 3, 4],
    barrels: [K28, 'barrel_pile', 0.8, 0.7, 0.9, 0.7, 0.95, 0.42, true, 1, 2],
    sacks: [K28, 'sack_heap', 0.6, 0.5, 0.7, 0.6, 0.62, 0.32, true, 2, 3],
    wood: [K28, 'wood_pile', 0.7, 0.45, 0.8, 0.9, 0.56, 0.28, true, 4, 3],
    trough: [K28, 'trough', 0.8, 0.8, 1, 0.9, 0.6, 0.3, true, 2, 3],
    dolium: [K19, 'dolium', 0.8, 0.8, 0.8, 0.4, 0.82, 0.42, true, 2, 2],
    jars: [K09C, 'water_jars', 0.8, 0.8, 0.8, 0.45, 0.9, 0.42, true, 2, 2],
    rubble: [K19, 'rubble_heap', 0.8, 0.8, 0.7, 0.65, 0.75, 0.38, false, 3, 1],
    dung: [K09C, 'dung_heap', 0.8, 0.8, 0.6, 0.55, 0.7, 0.38, false, 2, 1],
    bench: [K19, 'bench_0200', 0.7, 0.8, 1, 0.7, 0.34, 0.02, true, 2, 4],
    refuse: ['js', 'refuse', 1, 1, 1, 0.6, 0.6, 0, false, 3, 1.5],
    straw: ['js', 'straw', 1, 1, 1, 0.9, 0.7, 0, false, 2, 2],
    chips: ['js', 'chips', 1, 1, 1, 0.8, 0.6, 0, false, 2, 2],
    scraps: ['js', 'scraps', 1, 1, 1, 0.7, 0.5, 0, false, 2, 2],
    hides: ['js', 'hides', 1, 1, 1, 0.75, 0.4, 0, false, 0.15, 0.15],
  };
  /** How common a thing is in the quarter `q` (plan/quarters.js): what lies about by its litter, the rest by its lanes. */
  const LITTER = { dung: 'dung', sherds: 'sherds', refuse: 'refuse', straw: 'straw', chips: 'chips', scraps: 'scraps', rubble: 'refuse' };
  const common = (q, k) => (q ? (LITTER[k] ? q.litter[LITTER[k]] : 1) * (q.lane[k] === undefined ? 1 : q.lane[k]) : k === 'chips' || k === 'scraps' ? 0 : 1);
  const LOW = { sherds: 1, refuse: 1, straw: 1, chips: 1, scraps: 1 }; // lies flat: only in a lane, for the raised footway of a street would cover it
  const STILL = { water: 'basalt_dark' }; // the water of a trough in the shade
  const LEAST = 0.4; // m, half its length
  const SHARE = { alley: 0.95, side: 0.7 }; // of the wall bays without an opening
  const UNTIDY = { weeds: 1, sherds: 1, rubble: 1, dung: 1, planks: 1, buttress: 1, refuse: 1 };

  /** Whether (x, z) is in, or just beside, a lane of the layout `res`. */
  function inLane(res, x, z) {
    for (const ln of res.lanes) for (let k = 0; k + 1 < ln.points.length; k++) {
      const a = ln.points[k], b = ln.points[k + 1], m = (ln.width || 2.7) / 2 + 1.2;
      if (x < Math.min(a[0], b[0]) - m || x > Math.max(a[0], b[0]) + m || z < Math.min(a[1], b[1]) - m || z > Math.max(a[1], b[1]) + m) continue;
      if (Rome.geom.distToSegment(x, z, a, b).d < m) return true;
    }
    return false;
  }

  /**
   * Something against the wall face `F` of a house of layout `res`, in x0..x1, a blank bay or the wall beside a door. `b` the building, `cls` 'alley' or
   * 'side' (blocks.js), `r` its own random numbers. Nothing where it would close the lane.
   */
  function beside(E, F, x0, x1, b, res, cls, terrain, r) {
    if (x1 - x0 < 2 * LEAST + 0.3) return;
    const which = cls === 'alley' ? 9 : 10, tidy = b.tier === 'well kept' ? 0.35 : b.tier === 'shabby' ? 1.5 : 1;
    if (r() > SHARE[cls] * Math.min(1.5, Math.max(0.6, b.lot.life || 1))) return;
    const front = F.P((x0 + x1) / 2, 0, 0.6), lane = inLane(res, front[0], front[2]);
    let total = 0;
    const list = Object.keys(BESIDE).filter((k) => (lane || !LOW[k]) && 2 * (BESIDE[k][0] === 'js' ? LEAST : BESIDE[k][5]) + 0.3 < x1 - x0).map((k) => { const w = BESIDE[k][which] * (UNTIDY[k] ? tidy : 1) * common(b.lot.character, k); total += w; return [k, w]; });
    let roll = r() * total, key = null;
    for (const [k, w] of list) { key = k; roll -= w; if (roll < 0) break; }
    if (!key) return;
    const [model, part, sx, sy, sz, long, deep, back, solid] = BESIDE[key], half = Math.min(long, (x1 - x0 - 0.3) / 2);
    const x = x0 + half + 0.15 + r() * (x1 - x0 - 2 * half - 0.3);
    if (solid) {
      const p = F.P(x, 0, 1.3);
      if ((Rome.blocks.h2(Math.floor(p[0] / TURNS), Math.floor(p[2] / TURNS), 53) & 1) !== (F.o[0] + F.o[1] * 0.37 > 0 ? 1 : 0)) return;
    }
    if (![-half, 0, half].every((u) => { const p = F.P(x + u, 0, 0); return leavesRoom(res, [p[0], p[2]], F.o, solid ? deep : deep - 0.4); })) return;
    const H = (u, v) => { const p = F.P(u, 0, v), h = terrain.meshHeightAt || terrain.heightAt; return h.call(terrain, p[0], p[2]) + 0.1; };
    const hs = [-half, half].map((u) => H(x + u, deep / 2));
    if (Math.abs(hs[0] - hs[1]) > 0.55) return; // too steep to stand on
    const was = E.solid;
    E.solid = solid;
    E.loose = key !== 'buttress'; // that holds the wall up
    if (model === 'js') DRAWN[part](E, F, x, H, r, half);
    else E.model(model, part, F.P(x, key === 'buttress' ? H(x, 0.2) - 0.1 : Math.min(...hs) + (part === 'dung_heap' || part === 'water_jars' ? -0.02 : 0.03), back), F.e, F.o, [sx, sy, sz], solid, STILL);
    E.loose = false;
    E.solid = was;
  }

  const DRAWN = {
    /** Two or three planks leaning on the wall. */
    planks(E, F, x, H, r, half) {
      const n = half < 0.7 ? 2 : 2 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const u = x - 0.2 * n + 0.15 + i * 0.32 + r() * 0.1, w = 0.11 + r() * 0.05, out = 0.3 + r() * 0.15, h = 1.7 + r() * 0.8, lean = (r() - 0.5) * 0.35, y = H(u, out) - 0.04, key = r() < 0.5 ? 'timber' : 'wood_weathered';
        const A = F.P(u - w, y, out), B = F.P(u + w, y, out), C = F.P(u + w + lean, y + h, 0.03), D = F.P(u - w + lean, y + h, 0.03), up = [F.o[0], 0.2, F.o[1]];
        E.quad(A, B, C, D, up, key);
        const T = 0.05, a = F.P(u - w, y, out - T), b = F.P(u + w, y, out - T);
        E.tri(A, a, D, [-F.e[0], 0, -F.e[1]], key); E.tri(B, b, C, [F.e[0], 0, F.e[1]], key);
      }
    },
    /** Tufts of weeds in the angle of the wall. */
    weeds(E, F, x, H, r, half) {
      const n = 2 + Math.floor((2 + r() * 4) * half);
      for (let i = 0; i < n; i++) {
        const u = x + (r() - 0.5) * 2 * half, v = 0.05 + r() * 0.16, s = 0.09 + r() * 0.13, h = 0.14 + r() * 0.3, y = H(u, v) - 0.03, t = r() * Math.PI, key = r() < 0.6 ? 'foliage_shrub' : 'foliage_olive';
        for (let k = 0; k < 2; k++) {
          const c = Math.cos(t + k * 1.6) * s, z = Math.sin(t + k * 1.6) * s, tip = F.P(u + (r() - 0.5) * 0.16, y + h, v + 0.06), A = F.P(u - c, y, v - Math.abs(z) * 0.4), B = F.P(u + c, y, v + Math.abs(z));
          tip[3] = 1; tip[4] = -0.02;
          E.tri(A, B, tip, [F.o[0], 0, F.o[1]], key); E.tri(A, B, tip, [-F.o[0], 0, -F.o[1]], key);
        }
      }
    },
    /** A broken jar and its pieces. */
    sherds(E, F, x, H, r, half) {
      const n = 4 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const u = x + (r() - 0.5) * 2 * half, v = 0.12 + r() * 0.4, s = 0.07 + r() * 0.12, y = H(u, v), t = r() * 6.3, h = 0.05 + r() * 0.1;
        const at = (a, up) => F.P(u + Math.cos(t + a) * s, y + up, v + Math.sin(t + a) * s * 0.8), A = at(0, 0), B = at(2.1, 0), C = at(4.2, h);
        E.tri(A, B, C, [0, 1, 0], 'terracotta'); E.tri(A, B, C, [0, -1, 0], 'terracotta');
      }
    },
    /** Kitchen waste thrown out: a low trodden heap with a few bright bits on it. */
    refuse(E, F, x, H, r, half) {
      const n = 6, w = Math.min(half, 0.55), top = 0.12 + r() * 0.12, mid = F.P(x, H(x, 0.25) + top, 0.22), ring = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 0.75 + r() * 0.35, u = x + Math.cos(a) * w * k, v = 0.27 + Math.sin(a) * 0.25 * k; ring.push(F.P(u, H(u, v) - 0.02, v)); }
      for (let i = 0; i < n; i++) E.tri(ring[i], ring[(i + 1) % n], mid, [0, 1, 0], i % 3 ? 'trampled' : 'plaster_soot');
      flakes(E, F, x, H, r, w * 0.7, 5, 0.05, ['foliage_shrub', 'stucco_white', 'painted_red_faded', 'sand'], top * 0.6);
    },
    /** Straw and chaff, trodden flat. */
    straw(E, F, x, H, r, half) { flakes(E, F, x, H, r, half, 9, 0.17, ['hay', 'hay', 'sand'], 0.012, 0.25); },
    /** Chips of marble under a stonecutter's wall. */
    chips(E, F, x, H, r, half) { flakes(E, F, x, H, r, half, 10, 0.06, ['marble', 'marble', 'travertine'], 0.03); },
    /** Parings of leather. */
    scraps(E, F, x, H, r, half) { flakes(E, F, x, H, r, half, 8, 0.07, ['bark', 'wood_weathered', 'painted_red_faded'], 0.015); },
    /** A hide stretched on a frame that leans on the wall. */
    hides(E, F, x, H, r, half) {
      const w = Math.min(half, 0.62), out = 0.34, h = 1.55 + r() * 0.3, y = H(x, out) - 0.03, up = [F.o[0], 0.2, F.o[1]];
      const at = (u, t, d) => F.P(x + u, y + h * t, out * (1 - t) + 0.03 + (d || 0));
      for (const u of [-w, w]) E.quad(at(u - 0.04, 0), at(u + 0.04, 0), at(u + 0.04, 1), at(u - 0.04, 1), up, 'timber');
      for (const t of [0.12, 0.92]) E.quad(at(-w, t - 0.025), at(w, t - 0.025), at(w, t + 0.025), at(-w, t + 0.025), up, 'timber');
      const key = r() < 0.6 ? 'wood_weathered' : 'bark', a = w * 0.8, mid = at(0, 0.52, 0.02), rim = [[-a, 0.2], [-a * 0.35, 0.27], [a * 0.35, 0.27], [a, 0.2], [a * 0.7, 0.52], [a, 0.85], [0, 0.8], [-a, 0.85], [-a * 0.7, 0.52]].map(([u, t]) => at(u, t, 0.02));
      for (let i = 0; i < rim.length; i++) E.tri(rim[i], rim[(i + 1) % rim.length], mid, up, key);
    },
  };
  /** `n` small flat pieces strewn round x along a wall, `s` large, `up` above the ground at one corner; `thin`: how narrow. */
  function flakes(E, F, x, H, r, half, n, s, keys, up, thin) {
    for (let i = 0; i < n; i++) {
      const u = x + (r() - 0.5) * 2 * half, v = 0.1 + r() * 0.5, k = s * (0.6 + r() * 0.8), t = r() * 6.3, y = H(u, v) + 0.006, m = thin || 0.8;
      const at = (a, b, h) => F.P(u + Math.cos(t) * a * k - Math.sin(t) * b * k * m, y + h, v + Math.sin(t) * a * k * 0.7 + Math.cos(t) * b * k * m);
      E.tri(at(-1, -0.6, 0), at(1, -0.4, 0), at(0.1, 0.9, up), [0, 1, 0], keys[Math.floor(r() * keys.length)]);
    }
  }

  Rome.lanes = { field, arches, drawArch, beside, pavedOf, REACH };
})(window.Rome);
