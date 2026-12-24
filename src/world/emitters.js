/**
 * Emitters: where running water and smoke come from, as plain data for render/particles.js. Nothing here
 * is a plan record and no position is written by hand: a fountain's spout is found from the placed lacus
 * (world/edgefill.js), a plume from a building the block generator drew or from a landmark's model.
 * The chunk builder collects what is emitted in `mb.emitters` and hands it on in `mesh.userData.emitters`.
 *
 * Emitters:  { t: 'jet', x, y, z, dx, dz, v, drop, n, size }   a stream from a spout, sideways at v m/s, falling `drop` m
 *            { t: 'spray', x, y, z, h, r, drop, n, size }       a jet thrown up h m, falling back within r m
 *            { t: 'sheet', x, y, z, r, drop, n, size }          water brimming over a bowl's rim of radius r
 *            { t: 'drip', x, y, z, drop, n, size }                   drops that fall `drop` m, n in the air at once: a leaking aqueduct. Without a sound
 *            { t: 'smoke', x, y, z, s, rise, life, n, soot, thick, heat }   a plume starting s m wide, rising at `rise` m/s for `life` s, in n puffs;
 *                                                               0 to 1: how sooty, how thick, and how much the fire lights its foot at night
 *                                                               `hours`: 'bake', 'work', 'bath' or 'meal', when it is lit (none: always); `even`: nobody feeds it, and all are alike
 *            { t: 'lamp', x, y, z, s }                          the glow of a flame, s m across, drawn at night (render/sky.js sets the hour); `prop`, `day`: see render/particles.js
 *. All grade D.
 */
(function (Rome) {
  'use strict';

  function hash(a, b, c) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ------------------------------------------------------------------ water supply
  /**
   * `supplyOf(plan)` -> (x, y, z) => true where an aqueduct of the plan can feed a basin whose water stands at y.
   * The channel's level falls evenly from `levelStart` to `levelEnd` along a line (data/city/aqueducts.js). Water
   * reaches a point if the channel at the nearest point of a line is above it by the distribution tank's head
   * (2 m) plus a metre of friction for every 250 m of pipe. Lines with no levels (the Anio Vetus) feed nothing,
   * and ground above every channel stays dry, as the high hills did until the high lines came.
   */
  const HEAD = 2, FRICTION = 1 / 250, REACH = 2500;

  function supplyOf(plan) {
    const lines = [];
    for (const r of plan.records('aqueducts') || []) {
      const pts = r.points;
      if (!Array.isArray(pts) || pts.length < 2 || !Number.isFinite(r.levelStart) || !Number.isFinite(r.levelEnd)) continue;
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const total = cum[cum.length - 1];
      if (total < 1) continue;
      lines.push({ pts, cum, total, l0: r.levelStart, l1: r.levelEnd });
    }
    return (x, y, z) => {
      for (const L of lines) {
        const p = L.pts;
        for (let i = 0; i < p.length - 1; i++) {
          const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1];
          const l2 = dx * dx + dz * dz;
          const t = l2 ? Math.max(0, Math.min(1, ((x - p[i][0]) * dx + (z - p[i][1]) * dz) / l2)) : 0;
          const d = Math.hypot(x - (p[i][0] + dx * t), z - (p[i][1] + dz * t));
          if (d > REACH) continue;
          const level = L.l0 + (L.l1 - L.l0) * ((L.cum[i] + Math.sqrt(l2) * t) / L.total);
          if (level - y - HEAD - d * FRICTION > 0) return true;
        }
      }
      return false;
    };
  }

  // ------------------------------------------------------------------ lacus (K13) running water
  /** Estimates from the design, in metres: heights above the basin's foot, `out` along the basin's +Y. */
  const L = {
    mouth: 1.12, // the spout's mouth
    water: 0.75, // the water face (rim 0.85, 0.10 below)
    face: 0.425, // inner face of the spout block (plain basin); the wall variant's spout panel is at 0
    head: { w: 0.34, h: 0.30, depth: 0.14, y0: 0.95, mouthW: 0.09, mouthH: 0.07, mouthLen: 0.06, eye: 0.06 },
  };

  /** A box in the frame of a lacus: a0..a1 along, o0..o1 out, y0..y1 up. `skip` leaves out the face at 'o0' or 'o1'. */
  function box(mb, F, a0, a1, o0, o1, y0, y1, base, grade, skip) {
    const P = (a, o, y) => [F.o[0] + F.ax[0] * a + F.ay[0] * o, F.o[1] + y, F.o[2] + F.ax[1] * a + F.ay[1] * o];
    const nA = [F.ax[0], 0, F.ax[1]], nO = [F.ay[0], 0, F.ay[1]];
    const q = (p0, p1, p2, p3, n) => {
      mb.tri(p0, p1, p2, n[0], n[1], n[2], base, grade);
      mb.tri(p0, p2, p3, n[0], n[1], n[2], base, grade);
    };
    if (skip !== 'o0') q(P(a0, o0, y0), P(a0, o0, y1), P(a1, o0, y1), P(a1, o0, y0), [-nO[0], 0, -nO[2]]);
    if (skip !== 'o1') q(P(a0, o1, y0), P(a1, o1, y0), P(a1, o1, y1), P(a0, o1, y1), nO);
    q(P(a0, o0, y0), P(a0, o1, y0), P(a0, o1, y1), P(a0, o0, y1), [-nA[0], 0, -nA[2]]);
    q(P(a1, o0, y0), P(a1, o0, y1), P(a1, o1, y1), P(a1, o1, y0), nA);
    q(P(a0, o0, y1), P(a0, o1, y1), P(a1, o1, y1), P(a1, o0, y1), [0, 1, 0]);
  }

  /**
   * A placed lacus (an item of world/edgefill.js: { m: 'K13_lacus', p, o, ax, ay }): its jet, and for some a
   * carved head (a stone mask with a bronze mouth) standing proud of the spout block. The model's own mask
   * panel is a colour change; this is the relief version of it. Three looks come out of one placement: the
   * plain slab (about 6 in 10), the head, and for the wall basin either.
   */
  function lacus(mb, it, surf, grade) {
    const wall = it.p === 'wall';
    if (mb.spot) mb.spot({ t: 'fountain', x: it.o[0], y: it.o[1], z: it.o[2], ax: it.ax, ay: it.ay, wall });
    const F = { o: it.o, ax: it.ax, ay: it.ay };
    const head = hash(Math.round(it.o[0] * 10), Math.round(it.o[2] * 10), 7) < (wall ? 0.5 : 0.4);
    const H = L.head;
    const s = wall ? 1 : -1; // the water lies towards -out in a free basin, towards +out in a wall basin
    const base = wall ? 0 : L.face; // out coordinate of the face the spout stands on
    const lip = base + s * (head ? H.depth + H.mouthLen : 0);
    if (head) {
      const key = it.p === 'tufa' ? 'tufa' : 'travertine';
      const o0 = s > 0 ? base : base - H.depth, o1 = s > 0 ? base + H.depth : base;
      const solid = mb.solid;
      mb.solid = false;
      box(mb, F, -H.w / 2, H.w / 2, o0, o1, H.y0, H.y0 + H.h, surf(key), grade, s > 0 ? 'o0' : 'o1');
      const m0 = s > 0 ? base + H.depth : base - H.depth - H.mouthLen, m1 = s > 0 ? base + H.depth + H.mouthLen : base - H.depth;
      const my = L.mouth - H.mouthH / 2;
      box(mb, F, -H.mouthW / 2, H.mouthW / 2, m0, m1, my, my + H.mouthH, surf('bronze'), grade, s > 0 ? 'o0' : 'o1');
      // two eyes, a colour change on the face of the head
      const eo = s > 0 ? base + H.depth + 0.01 : base - H.depth - 0.01;
      for (const a of [-0.075, 0.075]) {
        const y = H.y0 + H.h - 0.1;
        const P = (aa, yy) => [F.o[0] + F.ax[0] * aa + F.ay[0] * eo, F.o[1] + yy, F.o[2] + F.ax[1] * aa + F.ay[1] * eo];
        const n = [F.ay[0] * s, 0, F.ay[1] * s];
        const e = H.eye / 2;
        mb.tri(P(a - e, y - e), P(a + e, y - e), P(a + e, y + e), n[0], 0, n[2], surf('shadow'), grade);
        mb.tri(P(a - e, y - e), P(a + e, y + e), P(a - e, y + e), n[0], 0, n[2], surf('shadow'), grade);
      }
      mb.solid = solid;
    }
    const x = it.o[0] + it.ay[0] * lip, z = it.o[2] + it.ay[1] * lip;
    mb.emit({
      t: 'jet', x, y: it.o[1] + L.mouth, z, dx: it.ay[0] * s, dz: it.ay[1] * s,
      v: head ? 1.3 : 0.8, drop: L.mouth - L.water, n: head ? 12 : 9, size: head ? 0.075 : 0.06,
    });
  }

  // ------------------------------------------------------------------ a leaking aqueduct
  /** The share of the bays with an arch that leak, and the size of the drops, m. Estimates. */
  const LEAK = { share: 0.13, size: 0.05 };

  /**
   * One bay of an arcade that leaks, or nothing. The water comes through the wall of the channel over a pier: the wall is dark in a streak down to the
   * ground, moss grows along it, drops fall from the ledges and from the arch beside it, and the ground is wet. at(s, y, t): a point s m along the
   * bay, t m across; `bay`: { len, half (its width), pier (half of one), base (its stone), floor (of the channel), ledges ([y, how far out] from the
   * top down), crown (of the arch) }.
   */
  function leak(mb, at, bay, terrain, surf, grade) {
    if (mb.detail === 'far') return;
    const o = at(0, 0, 0), h = (k) => hash(Math.round(o[0] * 10), Math.round(o[2] * 10), 90 + k);
    if (h(0) >= LEAK.share) return;
    const { len, half, pier, base, floor, ledges, crown } = bay, side = h(1) < 0.5 ? 1 : -1, near = h(2) < 0.5, s0 = near ? pier * 0.45 : len - pier * 0.45;
    const n = at(0, 0, side), nx = n[0] - o[0], nz = n[2] - o[2], solid = mb.solid, foot = at(s0, 0, side * half), g = terrain.heightAt(foot[0], foot[2]) - 0.1;
    const darker = (k) => { const c = base.map((v) => v * k); c.tex = base.tex; return c; }, moss = surf('pasture');
    mb.solid = false;
    /** Down the wall from y1 to y0, w1 and w0 m to each side of s0, with an edge that wanders; `up` m before the wall. */
    const streak = (y1, y0, w1, w0, paint, up, k) => {
      const rows = Math.max(2, Math.ceil((y1 - y0) / 1.1)), most = pier * 0.42, edge = [];
      for (let i = 0; i <= rows; i++) {
        const u = i / rows, w = w1 + (w0 - w1) * u, y = y1 + (y0 - y1) * u, t = side * (half + up);
        edge.push([at(s0 - Math.min(most, w * (0.65 + 0.7 * h(k + i * 2))), y, t), at(s0 + Math.min(most, w * (0.65 + 0.7 * h(k + 1 + i * 2))), y, t)]);
      }
      for (let i = 0; i < rows; i++) {
        const [a, b] = edge[i], [d, c] = edge[i + 1];
        mb.tri(a, b, c, nx, 0, nz, paint, grade);
        mb.tri(a, c, d, nx, 0, nz, paint, grade);
      }
    };
    const top = floor + 0.35, high = top - g;
    streak(top, g, 0.2, 0.75, darker(0.84), 0.01, 10);
    streak(top - 0.3, g, 0.1, 0.5, darker(0.68), 0.017, 40);
    streak(top - high * (0.6 + 0.2 * h(3)), g, 0.05, 0.4, moss, 0.024, 70);
    // the drops: off the ledges the water runs over, and from the arch
    const drops = (s, y, t, count) => { const p = at(s, y, t); mb.emit({ t: 'drip', x: p[0], y, z: p[2], drop: Math.max(0.5, y - terrain.heightAt(p[0], p[2])), n: count, size: LEAK.size }); };
    for (const [y, out] of ledges) drops(s0, y - 0.02, side * (half + out + 0.03), 4);
    drops(len / 2 + (near ? -0.4 : 0.4), crown - 0.08, side * half * 0.6, 3);
    // the wet ground
    const c = at(s0, 0, side * (half + 0.35)), N = 14;
    for (const [r, paint, up] of [[1.1 + h(5) * 0.5, moss, 0.025], [0.7 + h(5) * 0.3, surf('mud'), 0.04]]) {
      const q = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.2832, d = r * (0.88 + 0.24 * h(100 + i)), x = c[0] + Math.cos(a) * d, z = c[2] + Math.sin(a) * d; return [x, terrain.heightAt(x, z) + up, z]; });
      const mid = [c[0], terrain.heightAt(c[0], c[2]) + up, c[2]];
      for (let i = 0; i < N; i++) mb.tri(mid, q[i], q[(i + 1) % N], 0, 1, 0, paint, grade);
    }
    mb.solid = solid;
  }

  // ------------------------------------------------------------------ the square fountain
  /** A larger fountain for a pocket square: round basin, a column with a bowl, a jet, and the bowl brimming. Estimates. */
  const FOUNTAIN = { sides: 16, rim: 0.4, high: 0.75, water: 0.58, column: 0.3, colTop: 1.3, bowl: 0.8, bowlTop: 1.6, jet: 1.9 };

  /** item { fountain: true, o: [x, y, z], r } of world/edgefill.js. */
  function fountain(mb, it, surf, grade) {
    const [ox, oy, oz] = it.o, R = it.r, N = FOUNTAIN.sides, F = FOUNTAIN;
    const stone = surf('travertine'), water = surf('water');
    const at = (r, a, y) => [ox + Math.cos(a) * r, oy + y, oz + Math.sin(a) * r];
    const ring = (i) => (i / N) * Math.PI * 2;
    for (let i = 0; i < N; i++) {
      const a0 = ring(i), a1 = ring(i + 1), am = (a0 + a1) / 2, c = Math.cos(am), s = Math.sin(am);
      const q = (p0, p1, p2, p3, n) => { mb.tri(p0, p1, p2, n[0], n[1], n[2], stone, grade); mb.tri(p0, p2, p3, n[0], n[1], n[2], stone, grade); };
      q(at(R, a0, -0.3), at(R, a1, -0.3), at(R, a1, F.high), at(R, a0, F.high), [c, 0, s]); // outer wall
      q(at(R, a0, F.high), at(R, a1, F.high), at(R - F.rim, a1, F.high), at(R - F.rim, a0, F.high), [0, 1, 0]); // coping
      q(at(R - F.rim, a0, F.high), at(R - F.rim, a1, F.high), at(R - F.rim, a1, F.water - 0.02), at(R - F.rim, a0, F.water - 0.02), [-c, 0, -s]); // inner wall
      mb.tri(at(0, 0, F.water), at(R - F.rim, a0, F.water), at(R - F.rim, a1, F.water), 0, 1, 0, water, grade); // water face
      // column and bowl, ten-sided
    }
    const M = 10;
    const cr = (i) => (i / M) * Math.PI * 2;
    for (let i = 0; i < M; i++) {
      const a0 = cr(i), a1 = cr(i + 1), am = (a0 + a1) / 2;
      const c = Math.cos(am), s = Math.sin(am);
      const q = (p0, p1, p2, p3, n) => { mb.tri(p0, p1, p2, n[0], n[1], n[2], stone, grade); mb.tri(p0, p2, p3, n[0], n[1], n[2], stone, grade); };
      q(at(F.column, a0, F.water), at(F.column, a1, F.water), at(F.column, a1, F.colTop), at(F.column, a0, F.colTop), [c, 0, s]);
      // the bowl widens from the column to its rim, and holds water just below the rim
      q(at(F.column, a0, F.colTop), at(F.column, a1, F.colTop), at(F.bowl, a1, F.bowlTop), at(F.bowl, a0, F.bowlTop), [c, 0.5, s]);
      mb.tri(at(0, 0, F.bowlTop - 0.08), at(F.bowl - 0.08, a0, F.bowlTop - 0.08), at(F.bowl - 0.08, a1, F.bowlTop - 0.08), 0, 1, 0, water, grade);
    }
    const x = ox, z = oz;
    mb.emit({ t: 'spray', x, y: oy + F.bowlTop - 0.05, z, h: F.jet, r: Math.min(1.4, R - 0.7), drop: F.bowlTop - F.water, n: 28, size: 0.11 });
    mb.emit({ t: 'sheet', x, y: oy + F.bowlTop - 0.08, z, r: F.bowl, drop: F.bowlTop - 0.08 - F.water, n: 14, size: 0.08 });
  }

  // ------------------------------------------------------------------ smoke
  /**
   *  A plume. `kind` gives its size, speed and colour: 'furnace' (a bath's praefurnium), 'oven', 'kiln' (and a smithy), 'altar', 'incense', 'hearth', 'cooking', 'vat', 'steam'.
   *  render/smoke.js varies every one of them round these numbers. */
  const PLUME = {
    furnace: { s: 1.6, rise: 2.4, life: 20, n: 20, soot: 0.6, thick: 0.85, heat: 0.5, hours: 'bath' },
    kiln: { s: 0.9, rise: 1.9, life: 14, n: 18, soot: 0.85, thick: 0.85, heat: 0.5, hours: 'work' },
    oven: { s: 0.7, rise: 1.4, life: 12, n: 14, soot: 0.35, thick: 0.75, heat: 0.15, hours: 'bake' },
    altar: { s: 0.3, rise: 1.1, life: 8, n: 12, soot: 0.1, thick: 0.6, heat: 0.3 },
    incense: { s: 0.09, rise: 0.45, life: 4, n: 14, soot: 0, thick: 0.4, heat: 0, even: true },
    hearth: { s: 0.45, rise: 1.1, life: 10, n: 12, soot: 0.15, thick: 0.5, heat: 0.2 },
    cooking: { s: 0.4, rise: 0.9, life: 9, n: 11, soot: 0.12, thick: 0.4, heat: 0, hours: 'meal' }, // through the tiles of a house without a flue
    vat: { s: 1.0, rise: 1.3, life: 11, n: 13, soot: 0.03, thick: 0.6, heat: 0.1, hours: 'work' }, // a dyer's or fuller's cauldrons: mostly steam
    steam: { s: 0.6, rise: 0.45, life: 3.8, n: 6, soot: 0, thick: 0.2, heat: 0, even: true },
  };

  function smoke(mb, x, y, z, kind) {
    if (mb.emit) mb.emit(Object.assign({ t: 'smoke', x, y, z }, PLUME[kind] || PLUME.oven));
  }

  /** The glow of a lamp, brazier or furnace mouth, seen only after dusk. */
  function lamp(mb, x, y, z, s) {
    if (mb.emit) mb.emit({ t: 'lamp', x, y, z, s: s || 2.5 });
  }

  /**
   * An oil lamp left burning after dark at (x, y, z): a small flame (the `flame` mark of world/shoplife.js folds it away
   * while the shops' lamps are out) in its glow. 8 triangles. For shrines, gates and inns.
   */
  function oilLamp(mb, x, y, z, s, surf, grade) {
    if (!mb.emit || (mb.detail && mb.detail !== 'near')) return;
    const solid = mb.solid, base = surf('lampGlow'), r = 0.035, h = 0.13;
    mb.solid = false;
    mb.mark = Rome.shoplife.MARK.flame;
    const ring = [[x - r, y, z], [x, y, z - r], [x + r, y, z], [x, y, z + r]];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4], nx = (a[0] + b[0]) / 2 - x, nz = (a[2] + b[2]) / 2 - z;
      mb.tri(a, b, [x, y + h, z], nx, 0.01, nz, base, grade);
      mb.tri(a, b, [x, y - r, z], nx, -0.05, nz, base, grade);
    }
    mb.mark = 0;
    mb.solid = solid;
    lamp(mb, x, y + 0.05, z, s || 1.4);
  }

  const bounds = new Map();
  /** The box of a model's L0 and, for its tallest part, where that stands: { x0, x1, y0, y1, z0, z1, tall: { x0, x1, z0, z1 } }. */
  function boundsOf(id, model) {
    if (bounds.has(id)) return bounds.get(id);
    const parts = model && model.L0;
    let b = null;
    if (parts && parts.length) {
      b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
      for (const part of parts) {
        const p = part.positions;
        for (let i = 0; i < p.length; i += 3) {
          b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]);
          b.y0 = Math.min(b.y0, p[i + 1]); b.y1 = Math.max(b.y1, p[i + 1]);
          b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]);
        }
      }
      const cut = b.y0 + (b.y1 - b.y0) * 0.55;
      const t = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
      for (const part of parts) {
        const p = part.positions;
        for (let i = 0; i < p.length; i += 3) {
          if (p[i + 1] < cut) continue;
          t.x0 = Math.min(t.x0, p[i]); t.x1 = Math.max(t.x1, p[i]);
          t.z0 = Math.min(t.z0, p[i + 2]); t.z1 = Math.max(t.z1, p[i + 2]);
        }
      }
      b.tall = t;
    }
    bounds.set(id, b);
    return b;
  }

  const BATHS = /^MT_thermae/;
  /** Where a model's flues stand, [x, y up, z] in its frame, when its shape does not tell: over the stoke holes of the Baths of Titus. */
  const FLUES = {
    MT_thermae_titi: [[-14, 8.2, -7.6], [14, 8.2, -7.6]],
    K42_balneum_a: [[7.5, 8.6, 22.5]], K42_balneum_b: [[-7.5, 8.6, 22.5]], K42_balneum_c: [[7.5, 8.6, 22.5]],
    K49_popina_a: [[4.2, 15.4, 10.3]], K49_popina_b: [[-4.2, 12.4, 10.3]], K49_popina_c: [[4.2, 9.4, 10.3]],
    'lm-0073_thermae_agrippae': [[-40.9, 12.5, 31], [-40.9, 12.5, 42]],
    'lm-0075_thermae_neronis': [[-23.2, 13.5, 37], [-28.4, 13.5, 37], [23.2, 13.5, 37], [28.4, 13.5, 37]],
    M31_baths_of_trajan: [[-29, 16.6, -18.7], [-35.5, 16.6, -18.7], [29, 16.6, -18.7], [35.5, 16.6, -18.7]],
  };
  /**
   * The altars that burn before the temples, [x, y up, z] of the middle of their top in the model's frame. A temple whose model has no
   * altar has no line here and no fire: smoke would rise from bare paving. Give a new temple model with an altar its line.
   */
  const ALTARS = {
    'lm-0010_templum_divi_iulii': [[0, 1.35, -11.95]],
    'lm-0017_templum_apollinis_palatini': [[10, 1.92, -24]],
    'lm-0144_aedes_dianae': [[0, 2.2, -29.2]],
    'lm-0145_aedes_minervae': [[0, 1.65, -21.5]],
    'lm-0152_aedes_fortunae': [[-11.6, 1.75, -14.5], [11.6, 1.75, -14.5]],
    'lm-0188_aedes_quirini': [[0, 1.25, -17.6]],
    'lm-0189_templum_gentis_flaviae': [[0, 1.3, -17]],
    'lm-0191_aedes_iunonis_reginae': [[0, 1.3, -16.2]],
    'lm-0201_aedes_telluris': [[0, 1.3, -17]],
    'lm-0202_aedes_iunonis_lucinae': [[0, 1.2, -11]],
    'lm-0203_aedes_bonae_deae': [[0, 1.15, -6]],
    'lm-0204_aedes_salutis': [[0, 1.15, -12.6]],
    'lm-0205_aedes_florae': [[0, 1.1, -11.4]],
    'lm-0206_aedes_semonis_sanci': [[0, 2.9, 4.6]],
  };
  const VESTA = /aedes_vestae$/;
  const TEMPLE = /^(Templum|Aedes)\b/;
  const TEMPLE_MAX_DEPTH = 80; // m: bigger precincts are not one temple with its altar in front

  const hasAltar = (rec, b) => TEMPLE.test(rec.name || '') && !VESTA.test(rec.modelId || '') && b.z1 - b.z0 < TEMPLE_MAX_DEPTH;
  /** Where people gather to sacrifice at temple `rec`, 3.5 m before its steps, whether its model has an altar or not: [x, z], and [dx, dz] from there to the temple; null for any other building. */
  function altarOf(rec, model) {
    const b = model && boundsOf(rec.modelId || '', model);
    if (!b || !hasAltar(rec, b)) return null;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), px = (b.x0 + b.x1) / 2, pz = b.z0 - 3.5, [x, z] = rec.position;
    return [x + px * c - pz * s, z + px * s + pz * c, -s, c];
  }

  /**
   * Smoke of a landmark, from its model's shape (grade D):
   *  - baths: three furnace flues at the back of the tall block, where the praefurnia fed the hot rooms from outside
   *  - the Aedes Vestae: the hearth's smoke through the roof opening at the centre
   *  - other temples: a thin plume from each altar that their model has (`ALTARS`)
   * The back of a model is +z and the front -z (Blender +Y is front, exported as -Z).
   */
  function landmark(mb, rec, model, x, y, z, headingDeg) {
    if (!mb.emit || !model) return;
    const id = rec.modelId || '';
    const b = boundsOf(id, model);
    if (!b) return;
    const h = ((headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    const world = (px, pz) => [x + px * c - pz * s, z + px * s + pz * c];
    if (FLUES[id]) {
      for (const [px, py, pz] of FLUES[id]) {
        const [wx, wz] = world(px, pz);
        smoke(mb, wx, y + py, wz, 'furnace');
      }
    } else if (BATHS.test(id)) {
      const t = b.tall, span = t.x1 - t.x0;
      for (const f of [0.2, 0.5, 0.8]) {
        const [wx, wz] = world(t.x0 + span * f, t.z1 - 3);
        smoke(mb, wx, y + b.y0 + (b.y1 - b.y0) * 0.6, wz, 'furnace');
        lamp(mb, wx, y + b.y0 + 2, wz, 4);
      }
    } else if (VESTA.test(id)) {
      smoke(mb, x, y + b.y0 + (b.y1 - b.y0) * 0.9, z, 'hearth');
      lamp(mb, x, y + b.y0 + (b.y1 - b.y0) * 0.55, z, 5); // the sacred fire seen through the doorway
    } else for (const [px, py, pz] of ALTARS[id] || []) {
      const [wx, wz] = world(px, pz);
      smoke(mb, wx, y + py + 0.05, wz, 'altar');
      lamp(mb, wx, y + py + 0.1, wz, 3); // the altar fire
    }
  }

  Rome.emitters = { hash, supplyOf, lacus, fountain, leak, LEAK, smoke, lamp, oilLamp, landmark, altarOf, FOUNTAIN, PLUME };
})(window.Rome);
