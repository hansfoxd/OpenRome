/**
 * Two light warships of the imperial fleet (liburnians), moored as guests at the end of the longest quay that is nearer to the
 * bridges (world/quays.js keeps that stretch free: `plan._quayGuests`). A derived source (plan/derived.js), so one can go aboard: the
 * hull is solid and a gangplank leads up to it.
 *
 * The ship: 24 m, long and low, two rows of nine oars a side worked from an oar box, a bronze ram, eyes at the bow, a fan-shaped stern
 * post, a furled square sail, a shelter for the captain. Size and rows after the modern reconstructions, which run from 18 m
 * (Coates) to 33 m (Gabriel). No source puts warships at Rome in 210; that they are here is a guess, grade D.
 */
(function (Rome) {
  'use strict';

  const settings = {
    ships: 2, long: 24, beam: 4.5, gap: 0.8, between: 5, // m: hull with its oar boxes, gap to the quay, water between the two
    reach: 150, // m from the camera to which their men are out
    deck: 1.5, half: 1.62, // m: height of the deck over the water, half its width
  };

  const WORDS = ['Liburnian warship', 'ship', 'A light warship of the imperial fleet, with two rows of oars a side and a bronze ram. Sailors of the fleets of Misenum and Ravenna had barracks in Rome. No source says that their ships lay here in 210, so this is a guess.'];

  /** Sections of the hull from the stern to the bow: [z, half beam at the rim, half beam at the bottom, height of the bottom, height of the rim]. */
  const HULL = [[-11.6, 0.25, 0.04, 1.3, 2.75], [-10.2, 1.05, 0.4, 0.15, 2.15], [-7.6, 1.6, 0.95, -0.5, 1.75], [-3, 1.75, 1.2, -0.7, 1.6], [3, 1.75, 1.2, -0.7, 1.6], [7, 1.5, 0.85, -0.55, 1.65], [9.6, 0.85, 0.28, -0.3, 1.85], [11.2, 0.16, 0.05, 0, 2.15]];
  const OARS = 9, FIRST = -5.4, STEP = 1.2; // z of the last bench, and from one to the next

  /** Where they lie: [{ s, side, o, x, z, yaw, flip }] on axis 0 of the river; `flip` 1 if the open water is on the ship's left hand. */
  function berths(plan, ground) {
    const guests = plan._quayGuests || [], river = guests.length && Rome.river && Rome.river.build(plan, ground), out = [], S = settings;
    if (!river || !river.axes.length) return out;
    const A = river.axes[0], at = guests.flatMap((q) => [A.locate(q.a[0], q.a[1]), A.locate(q.b[0], q.b[1])]), side = at[0].o > 0 ? 1 : -1;
    const from = Math.min(...at.map((q) => q.s)), to = Math.max(...at.map((q) => q.s));
    for (let i = 0; i < S.ships; i++) {
      const s = from + 3 + S.long / 2 + i * (S.long + S.between), h = S.long / 2;
      if (s + h > to + 2) break;
      const bank = [-1, -0.5, 0, 0.5, 1].map((u) => A.bank(s + u * h, side)), o = Math.min(...bank) - S.gap - S.beam / 2, p = A.at(s, side * o);
      const skew = Math.atan2((bank[4] - bank[0]) * side, S.long) * 0.7, up = Math.atan2(-p[2], -p[3]); // the bow against the stream
      out.push({ k: 0, s, side, o: side * o, half: h, x: p[0], z: p[1], y: river.surface, yaw: up + skew, flip: side });
    }
    return out;
  }

  /** The faces of one ship: `add(corners, normal, key, solid)` in its own frame, x to the open water, z to the bow, y 0 the water. */
  function build(add) {
    const quad = (a, b, c, d, n, k, solid = false) => { add(a, b, c, n, k, solid); add(a, c, d, n, k, solid); };
    const beam = (a, b, w, k, w2 = w, solid = false) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map((q) => q / l), flat = Math.hypot(u[2], u[0]);
      const s = flat < 0.1 ? [1, 0, 0] : [u[2] / flat, 0, -u[0] / flat], t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
      const c = (p, q, i, j) => [0, 1, 2].map((m) => p[m] + (s[m] * i + t[m] * j) * q * 0.5), R = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let i = 0; i < 4; i++) { const p = R[i], q = R[(i + 1) % 4]; quad(c(a, w, ...p), c(b, w2, ...p), c(b, w2, ...q), c(a, w, ...q), [0, 1, 2].map((m) => s[m] * (p[0] + q[0]) + t[m] * (p[1] + q[1])), k, solid); }
      quad(c(b, w2, 1, 1), c(b, w2, -1, 1), c(b, w2, -1, -1), c(b, w2, 1, -1), u, k, solid);
      quad(c(a, w, 1, 1), c(a, w, -1, 1), c(a, w, -1, -1), c(a, w, 1, -1), u.map((q) => -q), k, solid);
    };
    const box = (x, y, z, w, h, l, k, solid = false) => {
      const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - l / 2, z + l / 2];
      for (const i of [0, 1]) {
        const g = i ? 1 : -1;
        quad([X[i], Y[0], Z[0]], [X[i], Y[1], Z[0]], [X[i], Y[1], Z[1]], [X[i], Y[0], Z[1]], [g, 0, 0], k, solid);
        quad([X[0], Y[i], Z[0]], [X[1], Y[i], Z[0]], [X[1], Y[i], Z[1]], [X[0], Y[i], Z[1]], [0, g, 0], k, solid);
        quad([X[0], Y[0], Z[i]], [X[1], Y[0], Z[i]], [X[1], Y[1], Z[i]], [X[0], Y[1], Z[i]], [0, 0, g], k, solid);
      }
    };
    const S = settings, deck = S.deck;

    // the hull: tarred below, a red strake, a pale one at the rim
    for (let i = 0; i + 1 < HULL.length; i++) {
      const a = HULL[i], b = HULL[i + 1], x = (q, u) => q[2] + (q[1] - q[2]) * Math.sqrt(u), y = (q, u) => q[3] + (q[4] - q[3]) * u;
      for (const g of [1, -1]) {
        const lines = [[0, 0.3, 'painted_black'], [0.3, 0.55, 'painted_black'], [0.55, 0.78, 'paint_red'], [0.78, 1, 'timber']];
        for (const [u, v, k] of lines) quad([g * x(a, u), y(a, u), a[0]], [g * x(b, u), y(b, u), b[0]], [g * x(b, v), y(b, v), b[0]], [g * x(a, v), y(a, v), a[0]], [g, -0.3, 0], k, true);
        quad([g * (a[1] - 0.12), y(a, 1), a[0]], [g * (b[1] - 0.12), y(b, 1), b[0]], [g * b[1], y(b, 1), b[0]], [g * a[1], y(a, 1), a[0]], [0, 1, 0], 'wood_weathered');
        const low = Math.min(deck, a[4] - 0.1), lob = Math.min(deck, b[4] - 0.1); // inside, down to the deck
        quad([g * Math.max(0, a[1] - 0.12), low, a[0]], [g * Math.max(0, b[1] - 0.12), lob, b[0]], [g * Math.max(0, b[1] - 0.12), y(b, 1), b[0]], [g * Math.max(0, a[1] - 0.12), y(a, 1), a[0]], [-g, 0, 0], 'timber');
      }
      quad([-a[1], Math.min(deck, a[4] - 0.1), a[0]], [a[1], Math.min(deck, a[4] - 0.1), a[0]], [b[1], Math.min(deck, b[4] - 0.1), b[0]], [-b[1], Math.min(deck, b[4] - 0.1), b[0]], [0, 1, 0], 'wood_weathered', true);
    }
    // deck planks
    for (const x of [-1.05, -0.35, 0.35, 1.05]) box(x, deck + 0.012, -0.4, 0.05, 0.012, 14.4, 'timber');

    // the ram, the stem that curls back over it, the eyes
    beam([0, 0.35, 10.2], [0, 0.12, 12.3], 0.5, 'bronze', 0.34, true);
    for (const y of [0.32, 0.12, -0.08]) box(0, y, 12.35, 0.62, 0.075, 0.7, 'bronze', true);
    beam([0, 1.2, 10.7], [0, 1.25, 11.9], 0.26, 'bronze', 0.16);
    const stem = [[0, 0.4, 10.9], [0, 2.1, 11.25], [0, 3.0, 11.7], [0, 3.5, 11.55], [0, 3.55, 11.1], [0, 3.25, 10.95]];
    for (let i = 0; i + 1 < stem.length; i++) beam(stem[i], stem[i + 1], 0.32 - i * 0.03, i < 2 ? 'timber' : 'paint_gold', 0.3 - i * 0.03);
    for (const g of [1, -1]) {
      const X = g * 0.95, n = [g * 0.9, 0, 0.45], at = (u, v, o) => [X + n[0] * o - g * 0.47 * u, 1.38 + v, 9.35 + n[2] * o + 0.88 * u]; // on the cheek of the bow
      for (const [r, h, k, o] of [[0.36, 0.17, 'paint_white', 0.03], [0.14, 0.13, 'painted_black', 0.05]]) for (let i = 0; i < 8; i++) {
        const p = (j) => at(Math.cos((j / 8) * 6.2832) * r, Math.sin((j / 8) * 6.2832) * h, o);
        add(at(0, 0, o), p(i), p(i + 1), n, k, false);
      }
    }
    // the stern: a fan of planks that curls forward, a banner, a lantern
    for (let i = -2; i <= 2; i++) {
      const g = i * 0.16, line = [[0, 2.5, -11.4], [g * 0.5, 3.7, -12.1], [g, 4.7, -11.9 + Math.abs(i) * 0.1], [g * 1.6, 5.3, -11.1 + Math.abs(i) * 0.12]];
      for (let j = 0; j + 1 < line.length; j++) beam(line[j], line[j + 1], 0.2 - j * 0.03, i % 2 ? 'paint_gold' : 'paint_red', 0.17 - j * 0.04);
    }
    beam([0.75, 1.6, -10], [0.75, 4.6, -10.3], 0.07, 'wood_weathered'); beam([0.35, 4.5, -10.3], [1.15, 4.5, -10.3], 0.05, 'bronze_gilt');
    for (const g of [1, -1]) quad([0.38, 3.75, -10.27], [1.12, 3.75, -10.27], [1.12, 4.48, -10.29], [0.38, 4.48, -10.29], [0, 0, g], 'paint_red');
    for (const g of [1, -1]) quad([0.38, 3.75, -10.27 + g * 0.012], [1.12, 3.75, -10.27 + g * 0.012], [1.12, 3.84, -10.27 + g * 0.012], [0.38, 3.84, -10.27 + g * 0.012], [0, 0, g], 'paint_gold');

    // the captain's shelter: hoops under a cloth
    const arch = [[-0.95, deck], [-0.95, deck + 1.15], [-0.6, deck + 1.65], [0, deck + 1.85], [0.6, deck + 1.65], [0.95, deck + 1.15], [0.95, deck]];
    for (let i = 0; i + 1 < arch.length; i++) {
      const [x0, y0] = arch[i], [x1, y1] = arch[i + 1], m = Math.hypot(y0 - y1, x1 - x0), N = [(y0 - y1) / m, (x1 - x0) / m], k = i % 5 === 0 || i % 2 ? 'cloth' : 'paint_red';
      quad([x0, y0, -9.3], [x1, y1, -9.3], [x1, y1, -6.9], [x0, y0, -6.9], [-N[0], N[1], 0], k, true);
      quad([x0, y0, -9.3], [x1, y1, -9.3], [x1, y1, -6.9], [x0, y0, -6.9], [N[0], -N[1], 0], 'cloth');
    }
    // steering oars at both quarters
    for (const g of [1, -1]) { beam([g * 1.0, 2.9, -9.2], [g * 1.95, -0.7, -10.9], 0.12, 'wood_weathered'); beam([g * 1.72, 0.2, -10.45], [g * 2.0, -0.95, -11.0], 0.12, 'timber', 0.4); box(g * 1.25, 1.95, -9.6, 0.9, 0.12, 0.2, 'timber'); }

    // the oar boxes with their lattice rail, and the shields hung on it
    const z0 = FIRST - 0.9, z1 = FIRST + STEP * (OARS - 1) + 0.9, mid = (z0 + z1) / 2, long = z1 - z0;
    for (const g of [1, -1]) {
      box(g * 1.95, 1.32, mid, 0.5, 0.42, long, 'paint_red', true);
      box(g * 2.21, 1.32, mid, 0.03, 0.1, long, 'paint_gold');
      box(g * 1.95, 1.55, mid, 0.56, 0.05, long + 0.1, 'wood_weathered', true);
      beam([g * 2.05, 2.2, z0], [g * 2.05, 2.2, z1], 0.08, 'timber');
      for (let i = 0; i <= OARS; i++) {
        const z = z0 + (long * i) / OARS;
        beam([g * 2.05, 1.55, z], [g * 2.05, 2.2, z], 0.07, 'timber');
        if (i < OARS) for (const f of [0, 1]) beam([g * 2.05, f ? 2.16 : 1.6, z], [g * 2.05, f ? 1.6 : 2.16, z + long / OARS], 0.035, 'timber');
      }
      for (let i = 0; i < OARS; i += 2) { // oval shields along the rail
        const z = FIRST + i * STEP, X = g * 2.14, k = i % 4 ? 'paint_blue' : 'paint_red';
        for (const [r, h, key, o] of [[0.3, 0.42, 'paint_gold', 0], [0.26, 0.37, k, 0.012], [0.08, 0.1, 'bronze', 0.03]]) for (let j = 0; j < 8; j++) {
          const p = (q) => [X + g * o, 1.92 + Math.sin((q / 8) * 6.2832) * h, z + Math.cos((q / 8) * 6.2832) * r];
          add([X + g * o, 1.92, z], p(j), p(j + 1), [g, 0, 0], key, false);
        }
      }
    }
    // oars: on the side of the open water peaked, clear of the stream; those by the quay are drawn in and lie on the deck
    for (let i = 0; i < OARS; i++) for (const row of [0, 1]) {
      const z = FIRST + i * STEP + (row ? 0.35 : -0.15), y = row ? 1.2 : 0.75, a = [row ? 2.15 : 1.68, y, z], b = [a[0] + 2.35, y + 1.15 + row * 0.1, z - 0.25];
      beam(a, b, 0.06, 'wood_weathered');
      const t = [b[0] + 0.62, b[1] + 0.3, z - 0.3];
      for (const g of [1, -1]) quad([b[0], b[1] - 0.09, b[2]], [t[0], t[1] - 0.09, t[2]], [t[0], t[1] + 0.09, t[2]], [b[0], b[1] + 0.09, b[2]], [0, 0, g], 'timber');
      box(-1.72, row ? 1.2 : 0.75, z, 0.1, 0.12, 0.14, 'shadow');
    }
    for (let i = 0; i < 7; i++) beam([-1.35 + (i % 4) * 0.09, deck + 0.05 + (i > 3 ? 0.07 : 0), -4.6 + i * 0.05], [-1.35 + (i % 4) * 0.09, deck + 0.05 + (i > 3 ? 0.07 : 0), 0.2 + i * 0.05], 0.065, 'wood_weathered');

    // the mast with its stays, the yard lowered half way with the sail furled on it
    const m = 2.2, top = 8.6, yard = 5.0;
    beam([0, 0.2, m], [0, top, m], 0.26, 'timber', 0.16, true); box(0, deck + 0.12, m, 0.6, 0.24, 0.6, 'timber', true); box(0, top - 0.1, m, 0.28, 0.24, 0.28, 'bronze');
    beam([0, yard, m + 0.2], [3.6, yard + 0.1, m + 0.2], 0.16, 'timber', 0.09); beam([0, yard, m + 0.2], [-3.6, yard + 0.1, m + 0.2], 0.16, 'timber', 0.09);
    for (let i = -3; i < 3; i++) beam([i * 1.1, yard - 0.22, m + 0.22], [(i + 1) * 1.1, yard - 0.22, m + 0.22], i % 2 ? 0.36 : 0.44, 'cloth', i % 2 ? 0.44 : 0.36);
    for (let i = -3; i <= 3; i++) box(i * 1.1, yard - 0.16, m + 0.22, 0.05, 0.5, 0.5, 'hemp');
    beam([0, top - 0.2, m], [0, 2.4, 10.9], 0.035, 'hemp'); beam([0, top - 0.2, m], [0, 2.7, -10.6], 0.035, 'hemp');
    for (const g of [1, -1]) { beam([0, top - 0.3, m], [g * 2.05, 1.6, m - 1.6], 0.03, 'hemp'); beam([g * 3.5, yard + 0.1, m + 0.2], [0, top - 0.4, m], 0.025, 'hemp'); }
    // on deck: a coil of rope, water jars, a hatch
    box(0, deck + 0.08, -2.6, 1.3, 0.16, 1.5, 'timber', true); box(0, deck + 0.17, -2.6, 1.1, 0.02, 1.3, 'shadow');
    for (let i = 0; i < 3; i++) { box(0.7 + (i % 2) * 0.32, deck + 0.26, 5.6 + i * 0.3, 0.26, 0.5, 0.26, 'terracotta'); box(0.7 + (i % 2) * 0.32, deck + 0.57, 5.6 + i * 0.3, 0.13, 0.13, 0.13, 'terracotta'); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, b = ((i + 1) / 6) * 6.2832; beam([-0.8 + Math.cos(a) * 0.32, deck + 0.07, 7 + Math.sin(a) * 0.32], [-0.8 + Math.cos(b) * 0.32, deck + 0.07, 7 + Math.sin(b) * 0.32], 0.14, 'hemp'); }
    // mooring ropes to the quay
    beam([-0.5, 1.9, 10.0], [-3.1, 2.4, 11.4], 0.05, 'hemp'); beam([-0.8, 2.2, -9.9], [-3.1, 2.4, -11.4], 0.05, 'hemp');
  }

  let faces = null; // the ship's faces, built once: [a, b, c, normal, key, solid]
  function ship() {
    if (faces) return faces;
    faces = [];
    build((a, b, c, n, k, solid) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m);
      if (l < 1e-7) return;
      const turn = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? -1 : 1;
      faces.push([a, turn < 0 ? c : b, turn < 0 ? b : c, m.map((q) => (q / l) * turn), k, solid]);
    });
    return faces;
  }

  /** From the ship's frame to the world. */
  function frame(q) {
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), l = q.flip; // x, to the open water, is on the ship's left or right hand
    return (x, y, z) => [q.x + l * x * c + z * s, q.y + y, q.z - l * x * s + z * c];
  }

  function index(plan, ground) {
    const pieces = [], standins = new Map(), list = berths(plan, ground);
    plan._warships = list;
    list.forEach((q, i) => {
      const id = 'warship-' + (i + 1), P = frame(q), col = plan.chunkCol(q.x), row = plan.chunkRow(q.z), top = Math.min(...plan._quayGuests.map((g) => g.top)) - 0.05;
      // the gangplank: from the deck over the rail to the paving, slanting back along the quay
      const from = P(-1.5, settings.deck + 0.12, 7.6), over = P(-settings.beam / 2 - settings.gap - 1.3, 0, 5.2);
      const by = plan._quayGuests.map((g) => ({ d: Rome.geom.distToSegment(over[0], over[2], g.a, g.b).d, top: g.top - 0.05 })), near = Math.min(...by.map((g) => g.d));
      const y = Math.max(top, ...by.filter((g) => g.d < near + 0.5).map((g) => g.top)); // the paving it comes down on
      q.plank = [from, [over[0], y + 0.04, over[2]]];
      q.top = y;
      if (plan.built && !plan.built(q.x, q.z)) return;
      pieces.push({ id, col, row, record: { id }, items: [q], sig: Math.round(q.x * 100) * 31 + Math.round(q.z * 100) * 7 + Math.round(y * 100) });
      standins.set(id, { id, kind: 'warship', title: WORDS[0], category: WORDS[1], description: WORDS[2], grade: 'D', sourceIds: [] });
    });
    return { pieces, cover: [], standins };
  }

  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    mb.owner('warships', piece.record.id);
    for (const q of piece.items) {
      const P = frame(q), O = P(0, 0, 0), g = q.flip;
      for (const [a, b, c, n, k, hard] of ship()) {
        const N = P(...n).map((v, i) => v - O[i]), A = P(...a), B = P(...b), C = P(...c);
        mb.solid = hard;
        mb.tri(A, g < 0 ? C : B, g < 0 ? B : C, N[0], N[1], N[2], surf(k), grade); // mirrored, so it runs the other way round
      }
      const [a, b] = q.plank, d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(d[0], d[1]), r = [(-d[1] / l) * 0.42, (d[0] / l) * 0.42], up = 0.07;
      const at = (p, s, y) => [p[0] + r[0] * s, p[1] + y, p[2] + r[1] * s], face = (p, w, e, f, n, k) => { flat(p, w, e, n, k); flat(p, e, f, n, k); };
      const flat = (p, w, e, n, k) => { const u = [w[0] - p[0], w[1] - p[1], w[2] - p[2]], v = [e[0] - p[0], e[1] - p[1], e[2] - p[2]], t = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0; mb.tri(p, t ? e : w, t ? w : e, n[0], n[1], n[2], surf(k), grade); };
      mb.solid = true;
      face(at(a, -1, 0), at(a, 1, 0), at(b, 1, 0), at(b, -1, 0), [0, 1, 0], 'wood_weathered');
      face(at(a, -1, -up), at(a, 1, -up), at(b, 1, -up), at(b, -1, -up), [0, -1, 0], 'timber');
      for (const s of [1, -1]) face(at(a, s, -up), at(b, s, -up), at(b, s, 0), at(a, s, 0), [r[0] * s, 0, r[1] * s], 'timber');
      mb.solid = false;
      for (let i = 1; i < 12; i++) { const u = i / 12, m = [a[0] + d[0] * u, a[1] + (b[1] - a[1]) * u + 0.025, a[2] + d[1] * u], e = [(d[0] / l) * 0.04, 0, (d[1] / l) * 0.04]; const c = (s, k) => [m[0] + r[0] * s + e[0] * k, m[1], m[2] + r[1] * s + e[2] * k]; face(c(-0.9, -1), c(0.9, -1), c(0.9, 1), c(-0.9, 1), [0, 1, 0], 'timber'); }
    }
    mb.solid = solid;
  }

  // ------------------------------------------------------------------ the crew
  /** Who is about: [what he wears, what he holds, x, z in the ship's frame, where he looks]. The guards stand on the quay at the plank. */
  const CREW = [
    ['soldier off duty', '', 0.6, 8.2, [[2, 10], [-3, 6]]], ['labourer', '', -0.9, 3.6, [[-2, 0], [0, 6]]], ['soldier off duty', '', 0.9, -0.6, [[4, 0], [0, 4]]],
    ['labourer', 'crate', -0.2, -4.6, [[0, -8], [2, -4]]], ['soldier off duty', '', 0.5, -6.2, [[0, 0], [4, -6]]],
  ];

  /** Lets the men of the ships in and out of the crowd round the camera (ecs/systems/crowd.js). By night only the guards are there. */
  function scan(plan, crowd, cam, now, reach) {
    const R = settings.reach * (reach || 1), hour = Rome.sky ? Rome.sky.hour : 12, day = hour > 5.5 && hour < 19.5;
    (plan._warships || []).forEach((q, i) => {
      if (!q.plank || !crowd.footing || !crowd.footing.known(q.x, q.z)) return;
      const d = Math.hypot(q.x - cam.x, q.z - cam.z);
      for (const [key, on] of [['warship-guard-' + i, true], ['warship-crew-' + i, day]]) {
        const has = crowd.has(key), P = frame(q);
        if (has && (d > R + 40 || !on)) crowd.dropChunk(key);
        if (has || d > R || !on) continue;
        crowd.reserve(key);
        const r = Rome.crowdgen.rng(Rome.crowdgen.hash(key));
        if (key.includes('guard')) for (const s of [-1, 1]) {
          const p = P(-settings.beam / 2 - settings.gap - 1.5, 0, 5.2 + s * 1.1 - 0.6), look = P(-12, 0, 5 + s * 4);
          crowd.add(key, new Rome.errands.Resident(Rome.errands.person(r, 'soldier off duty', 'shield and spear'), [p[0], crowd.footing.floor(p[0], p[2], q.top) + 0.01, p[2]], [[look[0], look[2]]], i * 7 + s + 3), now);
        } else CREW.forEach(([sort, holds, x, z, looks], k) => {
          const p = P(x, settings.deck + 0.03, z);
          crowd.add(key, new Rome.errands.Resident(Rome.errands.person(r, sort, holds), p, looks.map(([u, v]) => { const w = P(u, 0, v); return [w[0], w[2]]; }), i * 11 + k), now);
        });
      }
    });
  }

  Rome.warships = { index, draw, scan, settings, ship };
  if (Rome.derived) Rome.derived.register('warships', Rome.warships);
})(window.Rome);
