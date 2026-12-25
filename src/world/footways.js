/**
 * Footways of the houses: the owner of a house paved and kept the footway before it,
 * at Pompeii as in the law of Rome, so it changes from door to door. This says, for every segment of a street and each side
 * of it, what the owner there chose; world/roads.js draws it. Nothing is stored: the choice follows from the lot that stands there.
 *
 *   of(edge, terrain)          { along, right, left }: metres along the street at each sample, and the paving of each segment
 *                              (a palette key, or null for the blocks of the street itself) on the side of +n and of -n
 *   welcome(E, F, xm, floor, terrain)   HAVE, "welcome", in coloured stones before a door, as at the House of the Faun
 *   kept(terrain, x, z)        true on the Forum Romanum and close to it, which keeps the paving and the stepping stones it had
 *
 * An edge is worked out the first time it is drawn, and again after the houses are laid out anew.
 */
(function (Rome) {
  'use strict';

  /** Pavings with a pattern that runs along the street, and how many metres one repeat covers (render/textures.js). */
  const PATTERNED = ['footway_grid', 'footway_lattice', 'footway_chips'];
  /** What the owner of a house of each tier laid, each with a weight; '' is the blocks of the street. Shares are estimates. */
  const CHOICE = {
    'well kept': { footway_grid: 2, footway_lattice: 3, footway_chips: 3, travertine_paving: 1, cocciopesto: 1, '': 3 },
    ordinary: { footway_lattice: 1, cocciopesto: 2.5, lane_basalt: 1.5, basalt_floor: 1, '': 5 },
    shabby: { cocciopesto: 1, lane_basalt: 2, trampled: 3, '': 4 },
  };
  /** Of the houses with a door of their own (domus), that greet whoever comes, by tier. */
  const WELCOME = { 'well kept': 0.3, ordinary: 0.08, shabby: 0 };
  const PROBE = [0.7, 1.5, 2.6]; // m outside the street's edge at which the house is looked for
  const KERB = 0.2;

  const roll = (seed, k) => { let t = Math.imul((seed ^ Math.imul(k, 0x9e3779b1)) >>> 0, 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

  function choose(lot) {
    const row = CHOICE[lot.tier] || CHOICE.ordinary;
    let total = 0;
    for (const k in row) total += row[k];
    let x = roll(lot.seed, 71) * total;
    for (const k in row) if ((x -= row[k]) <= 0) return k || null;
    return null;
  }

  let forum = { roads: null, test: () => false };
  function kept(terrain, x, z) {
    const plan = terrain.plan;
    if (!plan || !Rome.streetlife) return false;
    if (forum.roads !== plan.roads) forum = { roads: plan.roads, test: Rome.streetlife.forumTest(plan) };
    return forum.test(x, z);
  }

  const made = new WeakMap(); // edge -> { blocks, along, right, left }
  function of(edge, terrain) {
    const plan = terrain.plan, blocks = plan && plan.derivedSources && plan.derivedSources.blocks, was = made.get(edge);
    if (was && was.blocks === blocks) return was;
    const S = edge.samples, n = S.length, out = { blocks, along: new Float32Array(n), right: new Array(n).fill(null), left: new Array(n).fill(null) };
    for (let i = 1; i < n; i++) out.along[i] = out.along[i - 1] + Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z);
    if (blocks && blocks.at && edge.kind !== 'via_monumentalis') for (let i = 0; i < n - 1; i++) {
      const a = S[i], b = S[i + 1];
      if (!(a.foot > 0 && b.foot > 0)) continue;
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, half = (a.half + b.half) / 2;
      for (const side of [1, -1]) for (const d of PROBE) {
        const t = side * (half + d), at = blocks.at(x + a.nx * t, z + a.nz * t);
        if (!at) continue;
        if (at.kind === 'lot' && !at.yard && !kept(terrain, x, z)) (side > 0 ? out.right : out.left)[i] = choose(at.item);
        break;
      }
    }
    made.set(edge, out);
    return out;
  }

  // ------------------------------------------------------------------ the welcome
  let grid = { roads: null, map: null };
  const CELL = 12;
  /** The footway at (x, z), or up to `past` m outside it: { y, in: m from the kerb's inner edge, out: m to the street's outer edge }, or null. */
  function under(terrain, x, z, past = 0) {
    const plan = terrain.plan;
    if (!plan || !plan.roads) return null;
    if (grid.roads !== plan.roads) {
      grid = { roads: plan.roads, map: new Map() };
      for (const e of plan.roads.edges) for (let i = 0; i + 1 < e.samples.length; i++) {
        const s = e.samples[i];
        if (!(s.foot > 0)) continue;
        const k = Math.floor(s.x / CELL) * 65536 + Math.floor(s.z / CELL), l = grid.map.get(k);
        if (l) l.push([e, i]); else grid.map.set(k, [[e, i]]);
      }
    }
    let best = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [e, i] of grid.map.get((Math.floor(x / CELL) + a) * 65536 + Math.floor(z / CELL) + b) || []) {
      const s = e.samples[i], q = e.samples[i + 1], dx = q.x - s.x, dz = q.z - s.z, t = ((x - s.x) * dx + (z - s.z) * dz) / (dx * dx + dz * dz || 1);
      if (t < -0.02 || t > 1.02 || !(q.foot > 0)) continue;
      const off = Math.hypot(x - s.x - dx * t, z - s.z - dz * t), half = s.half + (q.half - s.half) * t, c = s.carriage + (q.carriage - s.carriage) * t;
      if (off > half + past || off < c + KERB || (best && best.off < off)) continue;
      const h = Rome.roads.heights(e, terrain);
      best = { off, y: h[i] + (h[i + 1] - h[i]) * t + KERB, in: off - c - KERB, out: half - off };
    }
    return best;
  }

  // Letters 1 high in strokes [x0, y0, x1, y1]; each is as wide as `W`.
  const W = { H: 0.72, A: 0.8, V: 0.8, E: 0.62 };
  const STROKES = {
    H: [[0.07, 0, 0.07, 1], [0.65, 0, 0.65, 1], [0.07, 0.5, 0.65, 0.5]],
    A: [[0.05, 0, 0.4, 1], [0.75, 0, 0.4, 1], [0.2, 0.36, 0.6, 0.36]],
    V: [[0.05, 1, 0.4, 0], [0.75, 1, 0.4, 0]],
    E: [[0.07, 0, 0.07, 1], [0.07, 0.94, 0.58, 0.94], [0.07, 0.5, 0.52, 0.5], [0.07, 0.06, 0.58, 0.06]],
  };
  const TALL = 0.23, GAP = 0.075, PEN = 0.036, INKS = ['stucco_ochre', 'stucco_white', 'stucco_ochre', 'stucco_white'];

  /** Lays HAVE on the footway before a door whose middle is at xm on face F of a house, its floor at `floor`. 24 triangles, or none where there is no room. */
  function welcome(E, F, xm, floor, terrain) {
    const wide = [...'HAVE'].reduce((s, c) => s + W[c] * TALL + GAP, -GAP), hw = wide / 2 + 0.09, v0 = 0.12, v1 = v0 + TALL + 0.14;
    const right = F.e[0] * F.o[1] - F.e[1] * F.o[0] > 0 ? 1 : -1; // which way along the face is to the right of who comes to the door
    const ends = [-1, 1].map((s) => [v0, v1].map((v) => { const p = F.P(xm + s * hw * right, 0, v); return under(terrain, p[0], p[2]); }));
    if (ends.some((e) => e.some((q) => !q || Math.abs(q.y - floor) > 0.3)) || kept(terrain, F.P(xm, 0, 0)[0], F.P(xm, 0, 0)[2])) return false;
    const y = (u) => ends[0][0].y + (ends[1][0].y - ends[0][0].y) * ((u / hw + 1) / 2);
    const at = (u, v, lift) => F.P(xm + u * right, y(u) + lift, v), solid = E.solid;
    E.solid = false;
    E.quad(at(-hw, v0, 0.012), at(hw, v0, 0.012), at(hw, v1, 0.012), at(-hw, v1, 0.012), [0, 1, 0], 'basalt_dark');
    let x = -wide / 2;
    [...'HAVE'].forEach((c, i) => {
      for (const [a, b, p, q] of STROKES[c]) {
        const ax = x + a * TALL, bx = x + p * TALL, ay = v1 - 0.07 - b * TALL, by = v1 - 0.07 - q * TALL, l = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / l) * PEN / 2, ny = ((bx - ax) / l) * PEN / 2;
        E.quad(at(ax + nx, ay + ny, 0.02), at(bx + nx, by + ny, 0.02), at(bx - nx, by - ny, 0.02), at(ax - nx, ay - ny, 0.02), [0, 1, 0], INKS[i]);
      }
      x += W[c] * TALL + GAP;
    });
    E.solid = solid;
    return true;
  }

  Rome.footways = { of, welcome, kept, under, roll, PATTERNED, CHOICE, WELCOME, KEYS: Array.from(new Set(Object.values(CHOICE).flatMap((r) => Object.keys(r)).filter(Boolean))) };
})(window.Rome);
