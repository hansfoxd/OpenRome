/** Shapes of props (world/propkit.js): statues, fountains, tombs and the things of the gods. */
(function (Rome) {
  'use strict';

  const { ring, beast, helmet } = Rome.propkit.parts;

  /** A stone base `w` by `d`, `h` high, with a foot and a moulding. Returns the height of its top. */
  const base = (s, w, d, h, key) => {
    s.box(0, 0, 0, w + 0.16, 0.14, d + 0.16, key);
    s.box(0, 0.14, 0, w, h - 0.24, d, key);
    s.box(0, h - 0.1, 0, w + 0.12, 0.1, d + 0.12, key);
    return h;
  };
  /** A sheet of water that falls from p to q, `w` wide. */
  const spout = (s, p, q, w) => { const m = [(p[0] + q[0]) / 2, p[1] - (p[1] - q[1]) * 0.25, p[2] + (q[2] - p[2]) * 0.7]; s.bar(p, m, w, 'spray'); s.bar(m, q, w * 0.8, 'spray'); };
  /** A round basin of water, `r` wide outside, its rim at `h`. */
  const pool = (s, r, h, key) => s.turn(0, 0, 0, [[r, 0], [r, h - 0.08], [r + 0.05, h - 0.08], [r + 0.05, h], [r - 0.14, h], [r - 0.14, h - 0.12]], 14, [key, key, key, key, key, 'water']);
  /** A statue type of the city's own statues (world/statues.js), turned to look to -Z. */
  const ofCity = (type, mat) => (s) => { for (const { k, flat, v, n } of Rome.statues.template(type, mat).full) { const p = v.map(([x, y, z]) => [-x, y, -z]); s.face(p, [p[0][0] + n[0], p[0][1] - n[1], p[0][2] + n[2]], flat || k); } };
  /** A tomb as they stand along the roads out of the city (world/tombs.js). */
  const tomb = (type, w, d, seed) => (s) => Rome.tombs.model(s.mb, type, w, d, seed);
  const flute = (s, x, y, z, r, h, key) => { s.box(x, y, z, r * 2.7, 0.08, r * 2.7, key); s.turn(x, y + 0.08, z, [[r * 1.2, 0], [r, 0.07], [r * 0.86, h - 0.2], [r * 1.2, h - 0.12]], 9, key); s.box(x, y + h - 0.08, z, r * 2.6, 0.08, r * 2.6, key); };

  Rome.propkit.shapes({
    // ---------------------------------------------------------------- statues
    toga_statue: ofCity('togate', 'marble'),
    seated_god: ofCity('seated', 'marble'),
    bronze_quadriga: ofCity('chariot', 'gilt'),
    fortuna(s) {
      const y = base(s, 0.8, 0.7, 1.1, 'marble');
      s.figure(0, y, 0, 1.85, 'marble');
      s.bar([-0.3, y, -0.34], [-0.26, y + 1, -0.34], 0.05, 'marble'); s.box(-0.32, y, -0.36, 0.06, 0.36, 0.24, 'marble'); // the rudder
      s.bar([0.27, y + 0.85, -0.12], [0.36, y + 1.5, -0.08], [0.09, 0.09], 'marble'); s.turn(0.38, y + 1.46, -0.08, [[0.07, 0], [0.13, 0.14]], 7, 'marble'); s.heap(0.38, y + 1.58, -0.08, 0.09, 6, 0.045, ['marble']);
      s.turn(0, y + 1.83, 0, [[0.1, 0], [0.11, 0.08]], 8, 'marble');
    },
    hercules(s) {
      const y = base(s, 1.1, 0.8, 0.9, 'marble');
      s.turn(0, y, 0, [[0.19, 0], [0.17, 0.5], [0.24, 1], [0.34, 1.6], [0.12, 1.74], [0.09, 1.8]], 8, 'marble');
      s.turn(0, y + 1.76, -0.05, [[0.1, 0], [0.16, 0.12], [0.13, 0.27], [0.03, 0.33]], 8, 'marble');
      for (const a of [-0.13, 0.13]) s.bar([a, y, a > 0 ? 0.1 : -0.12], [a, y + 0.9, 0], 0.2, 'marble');
      s.bar([-0.32, y + 1.55, 0], [-0.42, y + 1.05, 0.05], 0.15, 'marble'); s.bar([0.32, y + 1.55, 0], [0.46, y + 1.2, -0.08], 0.15, 'marble');
      s.bar([0.42, y, -0.1], [0.46, y + 1.2, -0.08], 0.13, 'marble'); s.bar([0.45, y + 0.75, -0.09], [0.46, y + 1.25, -0.08], 0.22, 'marble'); s.box(0.46, y + 0.55, -0.14, 0.26, 0.55, 0.06, 'marble');
    },
    general_statue(s) {
      const y = base(s, 0.8, 0.7, 1.2, 'marble');
      s.figure(0, y, 0, 1.9, 'marble');
      s.turn(0, y + 0.72, 0, [[0.29, 0], [0.24, 0.22], [0.2, 0.32], [0.3, 0.72]], 9, 'marble');
      s.bar([-0.25, y + 1.45, 0], [-0.52, y + 1.95, -0.22], 0.1, 'marble'); // he speaks to the army
      s.box(0.22, y + 0.4, 0.2, 0.36, 1.1, 0.06, 'marble');
    },
    painted_statue(s) {
      const y = base(s, 0.7, 0.6, 1, 'marble');
      s.turn(0, y, 0, [[0.27, 0], [0.22, 0.6], [0.2, 1.05]], 9, 'factionWhite'); s.turn(0, y + 1.05, 0, [[0.2, 0], [0.26, 0.42], [0.08, 0.54]], 9, 'tunicBlue');
      s.turn(0, y + 1.56, 0, [[0.075, 0], [0.12, 0.12], [0.1, 0.22]], 8, 'skinLight'); s.turn(0, y + 1.7, 0.015, [[0.125, 0], [0.12, 0.1], [0.03, 0.15]], 8, 'hairBrown');
      s.bar([-0.2, y + 1.42, -0.16], [0.24, y + 0.75, -0.2], [0.16, 0.06], 'bronze_gilt'); s.bar([0.25, y + 1.4, 0], [0.3, y + 0.85, -0.08], 0.09, 'skinLight'); s.bar([-0.25, y + 1.4, 0], [-0.33, y + 1.05, -0.26], 0.09, 'skinLight');
      s.turn(-0.33, y + 1.07, -0.3, [[0.03, 0], [0.1, 0.04]], 8, 'bronze_gilt'); s.box(0, y, 0, 0.56, 0.05, 0.54, 'painted_red');
    },
    marsyas(s) {
      const y = base(s, 0.8, 0.6, 0.9, 'travertine');
      s.figure(0, y, 0, 1.5, 'bronze'); s.bar([0.2, y + 1.15, 0], [0.3, y + 1.72, -0.12], 0.085, 'bronze');
      s.loft([[-0.02, y + 1.2, 0.05, 0.06], [0.16, y + 1.1, 0.16, 0.2], [0.42, y + 0.95, 0.05, 0.05]], 7, 'bronze_dark', -0.28);
    },
    bust(s) {
      s.box(0, 0, 0, 0.42, 0.1, 0.38, 'marble'); s.box(0, 0.1, 0, 0.32, 1.05, 0.28, 'marble_cipollino'); s.box(0, 1.15, 0, 0.4, 0.07, 0.36, 'marble');
      s.turn(0, 1.22, 0, [[0.1, 0], [0.06, 0.06], [0.2, 0.18], [0.23, 0.3], [0.08, 0.38], [0.07, 0.43]], 9, 'marble'); s.turn(0, 1.63, -0.01, [[0.07, 0], [0.11, 0.09], [0.1, 0.2], [0.03, 0.26]], 9, 'marble'); s.box(0, 1.72, -0.12, 0.03, 0.05, 0.04, 'marble');
    },
    lion_statue(s) {
      s.box(0, 0, 0, 0.75, 0.2, 2, 'basalt_green');
      s.loft([[0.85, 0.45, 0.2, 0.22], [0.4, 0.5, 0.27, 0.3], [-0.4, 0.55, 0.25, 0.32], [-0.6, 0.72, 0.18, 0.26]], 8, 'basalt_green'); s.loft([[-0.5, 0.86, 0.26, 0.28], [-0.68, 0.88, 0.2, 0.2], [-0.92, 0.82, 0.11, 0.11]], 8, 'basalt_green');
      for (const a of [-1, 1]) { s.bar([a * 0.19, 0.27, -0.95], [a * 0.19, 0.27, -0.2], 0.14, 'basalt_green'); s.bar([a * 0.27, 0.27, 0.85], [a * 0.27, 0.4, 0.3], [0.13, 0.24], 'basalt_green'); s.box(a * 0.13, 1.06, -0.6, 0.07, 0.09, 0.05, 'basalt_green'); }
      s.bar([0.25, 0.26, 0.9], [0.32, 0.26, 0.2], 0.06, 'basalt_green');
    },
    sphinx(s) {
      s.box(0, 0, 0, 0.7, 0.2, 2, 'granite_red');
      s.loft([[0.85, 0.42, 0.2, 0.2], [0.3, 0.48, 0.24, 0.27], [-0.45, 0.55, 0.22, 0.32]], 8, 'granite_red'); for (const a of [-1, 1]) { s.bar([a * 0.18, 0.27, -0.98], [a * 0.18, 0.27, -0.2], 0.14, 'granite_red'); s.bar([a * 0.25, 0.27, 0.85], [a * 0.25, 0.38, 0.3], [0.12, 0.22], 'granite_red'); }
      s.box(0, 0.7, -0.48, 0.24, 0.34, 0.22, 'granite_red'); s.hexa([[-0.3, 0.66, -0.52], [0.3, 0.66, -0.52], [0.3, 0.66, -0.3], [-0.3, 0.66, -0.3], [-0.15, 1.26, -0.56], [0.15, 1.26, -0.56], [0.15, 1.26, -0.3], [-0.15, 1.26, -0.3]], 'granite_red'); s.turn(0, 0.92, -0.56, [[0.06, 0], [0.11, 0.1], [0.09, 0.26]], 7, 'granite_red');
    },
    obelisk_small(s) {
      s.box(0, 0, 0, 2, 0.35, 2, 'travertine'); s.box(0, 0.35, 0, 1.5, 0.35, 1.5, 'travertine'); s.box(0, 0.7, 0, 1.05, 1.1, 1.05, 'granite_red');
      const q = (w, y) => [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]]; s.hexa(q(0.4, 1.8).concat(q(0.27, 6.9)), 'granite_red'); s.hexa(q(0.27, 6.9).concat(q(0.01, 7.4)), 'bronze_gilt');
      for (let i = 0; i < 7; i++) { const w = 0.4 - 0.13 * ((i * 0.66 + 0.4) / 5.1); for (const a of [-1, 1]) { s.box(0, 2.2 + i * 0.66, a * w, 0.17, 0.3, 0.02, 'brick_brown'); s.box(a * w, 2.2 + i * 0.66, 0, 0.02, 0.3, 0.17, 'brick_brown'); } }
    },
    she_wolf(s) {
      const y = base(s, 0.7, 1.5, 0.8, 'travertine'), up = s.mb.count * 3;
      beast(s, { long: 0.95, tall: 0.78, deep: 0.3, wide: 0.27, leg: 0.06, neck: [0.18, 0.12], head: 0.3, key: 'bronze_dark', tail: 0.5, tailThick: 0.05, ear: 0.09 });
      for (let i = up + 1; i < s.mb.count * 3; i += 3) s.mb.pos[i] += y;
      for (const z of [-0.08, 0.17]) { s.turn(0.02, y, z, [[0.09, 0], [0.06, 0.12], [0.07, 0.2]], 6, 'bronze'); s.turn(0.02, y + 0.2, z, [[0.04, 0], [0.055, 0.05], [0.02, 0.11]], 6, 'bronze'); }
    },
    trophy(s) {
      const y = base(s, 1, 1, 0.9, 'marble');
      s.bar([0, y, 0], [0, y + 2.1, 0], 0.14, 'bark'); s.bar([-0.6, y + 1.5, 0], [0.6, y + 1.5, 0], 0.09, 'bark');
      s.turn(0, y + 0.85, 0, [[0.29, 0], [0.22, 0.3], [0.31, 0.72], [0.12, 0.82]], 9, 'armourBronze'); helmet(s, 0, y + 1.8, 0, 'armourBronze', 'legionRed');
      for (const a of [-1, 1]) { s.loft([[-0.06, y + 1.2, 0.26, 0.3], [-0.12, y + 1.2, 0.2, 0.24], [-0.17, y + 1.2, 0.05, 0.06]], 8, a < 0 ? 'painted_red' : 'painted_blue', a * 0.6); s.bar([a * 0.62, y, -0.3], [a * 0.2, y + 2, 0.12], 0.035, 'timber'); s.bar([a * 0.42, y + 0.02, -0.38], [a * 0.1, y + 0.02, -0.5], [0.34, 0.04], 'armourIron'); }
    },
    marble_foot(s) {
      s.box(0, 0, 0, 1, 0.3, 1.9, 'travertine'); s.box(0, 0.3, 0, 0.62, 0.14, 1.45, 'marble');
      s.loft([[0.6, 0.72, 0.2, 0.28], [0.35, 0.86, 0.23, 0.42], [0, 0.68, 0.25, 0.24], [-0.4, 0.56, 0.28, 0.14]], 9, 'marble'); s.turn(0, 1, 0.42, [[0.24, 0], [0.22, 0.4]], 9, 'marble');
      for (let i = 0; i < 5; i++) s.bar([-0.22 + i * 0.11, 0.52, -0.36], [-0.23 + i * 0.115, 0.5, -0.68 + i * 0.035], i ? 0.1 : 0.14, 'marble'); for (const a of [-1, 1]) s.bar([a * 0.26, 0.5, 0.1], [0, 0.72, -0.38], [0.05, 0.05], 'marble');
    },
    priapus(s) {
      s.box(0, -0.3, 0, 0.18, 1.1, 0.16, 'bark'); s.turn(0, 0.75, 0, [[0.15, 0], [0.2, 0.3], [0.08, 0.4]], 7, 'timber'); s.turn(0, 1.13, -0.01, [[0.07, 0], [0.11, 0.1], [0.09, 0.2], [0.02, 0.26]], 7, 'timber'); s.box(0, 1.14, -0.09, 0.13, 0.1, 0.05, 'painted_red');
      s.bar([-0.18, 1.05, 0], [-0.4, 1.35, -0.1], 0.07, 'timber'); s.bar([-0.4, 1.33, -0.1], [-0.42, 1.62, -0.12], 0.03, 'timber'); s.bar([-0.42, 1.62, -0.12], [-0.25, 1.75, -0.14], [0.05, 0.015], 'armourIron'); s.bar([0.18, 1.05, 0], [0.24, 0.75, -0.16], 0.07, 'timber'); s.box(0.06, 0.62, -0.17, 0.4, 0.16, 0.12, 'woolOchre'); s.heap(0.06, 0.78, -0.17, 0.12, 6, 0.045, ['painted_red_faded', 'crop_green', 'tunicPurple']);
    },
    river_god(s) {
      s.box(0, 0, 0, 2.5, 0.35, 1, 'marble');
      s.turn(-0.95, 0.35, 0.08, [[0.1, 0], [0.15, 0.4], [0.21, 1], [0.26, 1.25]], 8, 'marble', 'x', 0.2); s.turn(0.42, 0.45, 0.1, [[0.26, 0], [0.3, 0.45], [0.1, 0.66]], 8, 'marble'); s.turn(0.44, 1.08, 0.08, [[0.09, 0], [0.15, 0.12], [0.13, 0.26], [0.03, 0.33]], 8, 'marble'); s.box(0.42, 1.03, -0.06, 0.18, 0.2, 0.12, 'marble');
      s.bar([0.65, 0.95, 0.1], [0.9, 0.55, 0.1], 0.12, 'marble'); s.turn(0.82, 0.35, 0.1, [[0.1, 0], [0.2, 0.15], [0.1, 0.32]], 8, 'marble'); s.bar([0.2, 0.95, 0], [-0.1, 0.68, -0.28], 0.11, 'marble'); s.bar([-0.08, 0.6, -0.3], [-0.2, 1.15, -0.34], 0.05, 'marble'); s.turn(0.98, 0.45, -0.25, [[0.06, 0], [0.13, 0.3]], 7, 'marble', 'x', 0.05);
    },

    // ---------------------------------------------------------------- fountains and garden art
    dolphin_fountain(s) {
      pool(s, 1, 0.5, 'marble'); s.turn(0, 0.35, 0, [[0.2, 0], [0.16, 0.3], [0.26, 0.4]], 9, 'marble');
      s.loft([[-0.36, 0.95, 0.02, 0.03], [-0.24, 0.9, 0.09, 0.1], [-0.05, 0.92, 0.13, 0.14], [0.13, 1.12, 0.09, 0.1], [0.18, 1.38, 0.04, 0.06]], 8, 'bronze'); s.box(0, 1.4, 0.2, 0.34, 0.05, 0.1, 'bronze'); s.box(0, 1.04, 0, 0.03, 0.13, 0.12, 'bronze'); spout(s, [0, 0.93, -0.36], [0, 0.4, -0.7], 0.035);
    },
    boy_goose(s) {
      pool(s, 0.9, 0.42, 'marble'); s.turn(0, 0.3, 0.05, [[0.36, 0], [0.32, 0.25]], 9, 'travertine');
      s.turn(0.1, 0.55, 0.08, [[0.11, 0], [0.13, 0.25], [0.11, 0.42], [0.05, 0.47]], 7, 'marble'); s.turn(0.1, 1, 0.07, [[0.06, 0], [0.1, 0.08], [0.03, 0.19]], 7, 'marble');
      s.loft([[0.26, 0.86, 0.04, 0.05], [0.08, 0.8, 0.12, 0.14], [-0.12, 0.82, 0.09, 0.12]], 7, 'marble', -0.13); s.bar([-0.13, 0.85, -0.1], [-0.12, 1.14, -0.15], 0.06, 'marble'); s.box(-0.12, 1.13, -0.2, 0.05, 0.05, 0.14, 'marble'); for (const a of [-0.02, 0.2]) s.bar([a, 0.92, 0.04], [-0.12, 0.96, -0.1], 0.06, 'marble'); spout(s, [-0.12, 1.15, -0.26], [-0.12, 0.33, -0.62], 0.03);
    },
    jet_basin(s) { pool(s, 1.5, 0.5, 'marble'); s.turn(0, 0.35, 0, [[0.14, 0], [0.09, 0.45], [0.42, 0.62], [0.45, 0.68], [0.36, 0.66]], 11, ['marble', 'marble', 'marble', 'marble', 'water']); s.turn(0, 1, 0, [[0.035, 0], [0.025, 0.6], [0.05, 0.75], [0, 0.82]], 6, 'spray'); ring(6, (c, n) => spout(s, [c * 0.44, 1.02, n * 0.44], [c * 0.75, 0.4, n * 0.75], 0.022)); },
    lion_spout(s) {
      s.floor = -1e3; s.box(0, -0.3, -0.03, 0.6, 0.6, 0.06, 'marble'); s.loft([[-0.05, 0, 0.23, 0.24], [-0.13, 0.01, 0.2, 0.2], [-0.24, -0.03, 0.1, 0.1]], 10, 'bronze'); for (const a of [-1, 1]) { s.box(a * 0.15, 0.13, -0.12, 0.07, 0.07, 0.05, 'bronze'); s.box(a * 0.06, 0.03, -0.21, 0.035, 0.025, 0.02, 'shadow'); }
      s.box(0, -0.09, -0.235, 0.08, 0.05, 0.03, 'shadow'); spout(s, [0, -0.07, -0.25], [0, -1, -0.42], 0.03);
    },
    mosaic_fountain(s) {
      s.box(0, 0, 0.35, 2.4, 0.45, 0.9, 'marble'); s.box(0, 0.45, 0.62, 2.4, 2.1, 0.36, 'mosaic_dark'); for (const a of [-1, 1]) { s.box(a * 0.95, 0.45, 0.2, 0.5, 2.1, 0.5, 'painted_blue'); s.box(a * 0.95, 0.5, -0.06, 0.34, 1.9, 0.02, 'mosaic'); s.box(a * 0.95, 0.9, -0.075, 0.18, 0.3, 0.02, 'marble_giallo'); s.box(a * 0.95, 1.6, -0.075, 0.18, 0.3, 0.02, 'painted_red'); }
      for (let i = 0; i < 6; i++) { const a = Math.PI * (i / 6), b = Math.PI * ((i + 1) / 6), p = (t, r) => [Math.cos(t) * r, 1.75 + Math.sin(t) * r]; const [x0, y0] = p(a, 0.7), [x1, y1] = p(b, 0.7); s.hexa([[x0, y0, -0.05], [x1, y1, -0.05], [x1, 2.55, -0.05], [x0, 2.55, -0.05], [x0, y0, 0.45], [x1, y1, 0.45], [x1, 2.55, 0.45], [x0, 2.55, 0.45]], 'painted_blue'); s.bar([x0, y0, -0.07], [x1, y1, -0.07], 0.06, 'mosaic'); }
      s.hexa([[-1.25, 2.55, -0.1], [1.25, 2.55, -0.1], [1.25, 2.55, 0.8], [-1.25, 2.55, 0.8], [-0.05, 3.1, -0.1], [0.05, 3.1, -0.1], [0.05, 3.1, 0.8], [-0.05, 3.1, 0.8]], 'mosaic'); s.box(0, 2.68, -0.115, 0.9, 0.12, 0.02, 'painted_red');
      for (let i = 0; i < 4; i++) s.box(0, 0.45, 0.33 - i * 0.12, 0.6, 0.62 - i * 0.16, 0.14, 'marble'); s.box(0, 0.5, 0, 0.4, 0.62, 0.02, 'spray'); s.tub(0, 0, -0.55, 1.6, 0.4, 0.9, 0.12, 'marble', 'water', 0.8);
    },
    water_stair(s) { s.tub(0, 0, 0, 2.4, 0.35, 2.4, 0.16, 'marble', 'water', 0.7); for (let i = 0; i < 4; i++) s.box(0, 0.2, 0, 1.5 - i * 0.36, 0.25 + i * 0.22, 1.5 - i * 0.36, 'marble'); s.turn(0, 1.1, 0, [[0.05, 0], [0.03, 0.3], [0, 0.36]], 6, 'spray'); ring(4, (c, n) => { for (let i = 0; i < 3; i++) { const r = 0.75 - i * 0.18, y = 0.45 + i * 0.22; s.bar([c * (r + 0.01), y - 0.18, n * (r + 0.01)], [c * (r + 0.01), y + 0.01, n * (r + 0.01)], [0.22, 0.02], 'spray'); s.bar([c * r, y + 0.005, n * r], [c * (r - 0.18), y + 0.005, n * (r - 0.18)], [0.22, 0.012], 'spray'); } }); },
    garden_channel(s) { for (const a of [-1, 1]) s.box(a * 0.62, 0, 0, 0.24, 0.3, 4, 'marble'); s.box(0, 0, 0, 1, 0.2, 4, 'water'); for (const z of [-1.9, 1.9]) s.box(0, 0.001, z, 1.02, 0.26, 0.18, 'marble'); },
    oscillum(s) { const y = s.chain(); s.turn(-0.02, y - 0.17, 0, [[0.16, 0], [0.17, 0.02], [0.16, 0.04]], 14, 'marble', 'x', 0); s.box(-0.025, y - 0.24, 0, 0.012, 0.14, 0.06, 'marble'); s.box(-0.025, y - 0.1, 0, 0.012, 0.05, 0.05, 'marble'); for (const a of [-1, 1]) s.box(0.025, y - 0.21, a * 0.05, 0.012, 0.08, 0.035, 'marble'); },
    pinax(s) { s.box(0, 0, 0, 0.36, 0.1, 0.3, 'marble'); s.box(0, 0.1, 0, 0.17, 0.95, 0.15, 'marble_pavonazzetto'); s.box(0, 1.05, 0, 0.26, 0.06, 0.2, 'marble'); s.box(0, 1.11, 0, 0.56, 0.42, 0.06, 'marble'); s.box(0, 1.15, -0.032, 0.48, 0.34, 0.01, 'painted_blue'); s.loft([[-0.03, 1.33, 0.07, 0.09], [-0.09, 1.33, 0.04, 0.05]], 7, 'marble', -0.12); s.loft([[-0.03, 1.31, 0.07, 0.09], [-0.09, 1.31, 0.04, 0.05]], 7, 'marble', 0.13); },
    carved_wellhead(s) { s.turn(0, 0, 0, [[0.52, 0], [0.52, 0.1], [0.45, 0.14], [0.43, 0.7], [0.52, 0.76], [0.52, 0.86], [0.38, 0.86], [0.38, 0.3]], 14, ['marble', 'marble', 'marble', 'marble', 'marble', 'marble', 'marble', 'shadow']); ring(4, (c, n) => { const a = Math.atan2(n, c) + Math.PI / 2, d = [Math.cos(a), Math.sin(a)]; s.garland([c * 0.46 - d[0] * 0.26, 0.6, n * 0.46 - d[1] * 0.26], [c * 0.46 + d[0] * 0.26, 0.6, n * 0.46 + d[1] * 0.26], 0.16, 'marble'); }); },

    // ---------------------------------------------------------------- the gods
    lares_pillar: ofCity('lararium', 'marble'),
    wayside_altar: ofCity('wayside', 'marble'),
    mithras(s) {
      s.box(0, 0, 0, 1.9, 0.75, 0.6, 'tufa'); s.box(0, 0.75, 0.1, 1.8, 1.35, 0.14, 'marble'); for (const x of [-0.9, 0.9]) s.box(x, 0.75, 0.08, 0.1, 1.4, 0.2, 'painted_red'); s.box(0, 2.1, 0.08, 1.9, 0.1, 0.2, 'painted_red');
      s.turn(-0.5, 0.98, 0, [[0.1, 0], [0.17, 0.25], [0.18, 0.7], [0.1, 0.92]], 8, 'marble', 'x', 0.12); s.bar([0.38, 1.12, 0], [0.55, 1.42, -0.02], 0.13, 'marble'); s.box(0.62, 1.38, -0.02, 0.22, 0.14, 0.13, 'marble'); // the bull, and the god on its back
      s.turn(0.02, 1.25, -0.02, [[0.12, 0], [0.13, 0.32], [0.05, 0.4]], 7, 'tunicMadder'); s.turn(0.02, 1.65, -0.02, [[0.05, 0], [0.075, 0.07], [0.05, 0.14]], 7, 'skinLight'); s.turn(0.02, 1.76, -0.02, [[0.08, 0], [0.03, 0.13]], 6, 'painted_red'); s.bar([-0.05, 1.6, 0], [-0.5, 1.72, 0.03], [0.05, 0.3], 'painted_blue'); s.bar([0.1, 1.52, -0.06], [0.35, 1.3, -0.1], 0.05, 'skinLight');
      for (const [x, k] of [[-0.72, 'bronze_gilt'], [0.72, 'plaster_cream']]) s.loft([[0.03, 1.9, 0.09, 0.09], [-0.02, 1.9, 0.07, 0.07]], 9, k, x); for (const a of [-1, 1]) { s.figure(a * 0.74, 0.8, -0.02, 0.62, 'tunicOchre'); s.bar([a * 0.84, 1.05, -0.08], [a * 0.84, a > 0 ? 1.3 : 0.85, -0.12], 0.025, 'timber'); }
    },
    gods_couch(s) {
      s.legs(1.7, 0.7, 0.5, 0.07, 'bronze', 0.03); s.box(0, 0.5, 0, 1.95, 0.1, 0.85, 'timber'); s.box(0, 0.6, 0, 1.9, 0.14, 0.82, 'tunicPurple'); s.bar([-0.98, 0.6, 0], [-1.06, 1.05, 0], [0.8, 0.06], 'bronze_gilt');
      for (const [x, k] of [[-0.4, 'bronze_gilt'], [0.25, 'plaster_cream']]) { s.turn(x, 0.74, 0.1, [[0.2, 0], [0.2, 0.25], [0.12, 0.42], [0.06, 0.47]], 8, k === 'bronze_gilt' ? 'woolRed' : 'woolBlue'); s.turn(x, 1.2, 0.08, [[0.06, 0], [0.1, 0.09], [0.09, 0.2], [0.02, 0.26]], 8, k); s.turn(x, 1.38, 0.08, [[0.11, 0], [0.11, 0.03]], 8, 'foliage_laurel'); }
      s.box(0, 0.32, -0.85, 1.1, 0.05, 0.45, 'marble'); s.legs(0.9, 0.3, 0.32, 0.05, 'marble', 0); s.loaf(-0.3, 0.37, -0.85, 0.12); s.heap(0.1, 0.37, -0.85, 0.12, 6, 0.05, ['painted_red_faded', 'foliage_olive']); s.turn(0.4, 0.37, -0.85, [[0.05, 0], [0.08, 0.1], [0.04, 0.2]], 7, 'bronze');
    },
    horned_altar(s) { s.box(0, 0, 0, 1.1, 0.18, 0.95, 'travertine'); s.box(0, 0.18, 0, 0.85, 0.75, 0.7, 'plaster_cream'); s.box(0, 0.93, 0, 0.95, 0.1, 0.8, 'plaster_cream'); for (const x of [-0.4, 0.4]) for (const z of [-0.33, 0.33]) s.hexa([[x - 0.07, 1.03, z - 0.07], [x + 0.07, 1.03, z - 0.07], [x + 0.07, 1.03, z + 0.07], [x - 0.07, 1.03, z + 0.07], [x * 1.12 - 0.01, 1.27, z * 1.12 - 0.01], [x * 1.12 + 0.01, 1.27, z * 1.12 - 0.01], [x * 1.12 + 0.01, 1.27, z * 1.12 + 0.01], [x * 1.12 - 0.01, 1.27, z * 1.12 + 0.01]], 'plaster_cream'); s.box(0, 0.45, -0.36, 0.3, 0.3, 0.02, 'painted_blue'); s.turn(0, 1.03, 0, [[0.2, 0], [0.16, 0.04]], 8, 'cartIron'); s.flame(0, 1.06, 0, 0.12, 0.26); },
    great_mother_things(s) { s.box(0, 0, 0, 0.8, 0.6, 0.45, 'marble'); s.loft([[-0.02, 0.86, 0.24, 0.24], [0.05, 0.86, 0.24, 0.24]], 12, 'leatherDark', -0.12); s.loft([[-0.035, 0.86, 0.2, 0.2], [-0.02, 0.86, 0.2, 0.2]], 12, 'cloth', -0.12); for (const [x, z] of [[0.2, -0.08], [0.3, 0.05]]) s.turn(x, 0.6, z, [[0.1, 0], [0.09, 0.02], [0.035, 0.05], [0.01, 0.08]], 9, 'bronze'); s.turn(-0.32, 0.6, -0.12, [[0.03, 0], [0.06, 0.05], [0.05, 0.12], [0, 0.18]], 7, 'bark'); s.bar([0.38, 0, -0.32], [0.62, 1.3, 0.1], 0.03, 'timber'); s.turn(0.62, 1.28, 0.1, [[0.03, 0], [0.07, 0.07], [0, 0.2]], 7, 'bark'); },
    offering_box(s) { s.box(0, 0, 0, 0.75, 0.15, 0.75, 'travertine'); s.turn(0, 0.15, 0, [[0.28, 0], [0.26, 0.85], [0.31, 0.88], [0.31, 0.98], [0.1, 1.06]], 10, 'travertine'); s.box(0, 1.055, 0, 0.12, 0.015, 0.02, 'shadow'); s.box(0, 0.6, -0.275, 0.14, 0.18, 0.03, 'cartIron'); for (const y of [0.35, 0.95]) s.turn(0, y, 0, [[0.285 + (y > 0.9 ? 0.035 : 0), 0], [0.285 + (y > 0.9 ? 0.035 : 0), 0.05]], 10, 'cartIron'); },
    sacred_tree(s) { s.turn(0, -0.2, 0, [[0.3, 0], [0.2, 0.5], [0.16, 1.7], [0.2, 2.1]], 7, 'bark'); for (const [x, z, y] of [[0.8, 0.2, 3.1], [-0.7, 0.4, 3], [0.1, -0.7, 3.2]]) s.bar([0, 1.8, 0], [x, y, z], 0.13, 'bark'); for (const [x, y, z, r] of [[0.8, 2.8, 0.3, 1], [-0.75, 2.7, 0.4, 0.95], [0.05, 2.9, -0.7, 0.95], [0, 3.5, 0.1, 1.05]]) s.turn(x, y, z, [[r * 0.5, 0], [r, r * 0.4], [r * 0.85, r * 0.95], [0, r * 1.35]], 7, 'foliage_oak'); ring(5, (c, n, i) => s.bar([c * 0.2, 1.5 + (i % 2) * 0.12, n * 0.2], [c * 0.24, 0.95 + (i % 3) * 0.1, n * 0.24], [0.07, 0.015], ['woolRed', 'woolWhite', 'woolOchre'][i % 3])); s.turn(0, 1.5, 0, [[0.19, 0], [0.19, 0.08]], 7, 'woolRed'); s.box(0, 0, -0.75, 0.4, 0.45, 0.35, 'tufa'); s.turn(0, 0.45, -0.75, [[0.05, 0], [0.12, 0.04]], 7, 'terracotta'); },
    menorah_slab(s) { s.box(0, -0.1, 0.04, 0.9, 0.25, 0.32, 'travertine'); s.box(0, 0.15, 0.04, 0.75, 0.95, 0.09, 'marble'); const z = -0.012; s.box(0, 0.42, z, 0.03, 0.42, 0.012, 'painted_red'); s.box(0, 0.38, z, 0.18, 0.03, 0.012, 'painted_red'); for (const r of [0.08, 0.16, 0.24]) for (const a of [-1, 1]) for (let i = 0; i < 3; i++) { const p = (t) => [a * r * Math.sin(t), 0.82 - r * Math.cos(t), z]; s.bar(p((i * Math.PI) / 6), p(((i + 1) * Math.PI) / 6), [0.02, 0.012], 'painted_red'); } for (let i = -3; i <= 3; i++) s.box(i * 0.08, 0.83, z, 0.03, 0.05, 0.012, 'bronze_gilt'); for (const y of [0.92, 1]) s.box(0, y, z, 0.6, 0.035, 0.008, 'ink_carved'); s.box(0, 0.24, z, 0.55, 0.035, 0.008, 'ink_carved'); },

    // ---------------------------------------------------------------- tombs
    tomb_house: tomb('cella', 3.8, 4, 5),
    tomb_altar: tomb('altar', 2.6, 2.4, 3),
    tomb_slabs: tomb('stelae', 4, 1.4, 4),
    tomb_plot: tomb('enclosure', 6, 6, 8),
    tomb_temple: tomb('temple', 5.6, 6.8, 2),
    tomb_tower: tomb('tower', 4.2, 4.2, 6),
    tomb_round: tomb('round', 8.5, 8.5, 7),
    tomb_pyramid: tomb('pyramid', 3.8, 3.8, 9),
    urn_wall(s) { s.box(0, 0, 0.22, 3, 2.6, 0.35, 'brick'); s.box(0, 0, 0, 3.1, 0.3, 0.8, 'tufa'); s.box(0, 2.6, 0.2, 3.2, 0.12, 0.6, 'travertine'); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = -1.2 + i * 0.6, y = 0.5 + r * 0.7; s.box(x, y, 0.045, 0.38, 0.3, 0.012, 'shadow'); s.turn(x, y + 0.29, 0.045, [[0.19, 0], [0.12, 0.13], [0, 0.18]], 8, 'shadow'); s.box(x, y - 0.17, 0.035, 0.34, 0.11, 0.02, 'marble'); if ((r * 5 + i) % 4) s.turn(x, y, 0, [[0.05, 0], [0.11, 0.1], [0.07, 0.2], [0.09, 0.22], [0, 0.29]], 7, (r + i) % 3 ? 'terracotta' : 'marble'); } },
    tile_grave(s) { for (const a of [-1, 1]) for (let i = 0; i < 4; i++) s.bar([a * 0.32, 0, -0.66 + i * 0.44], [0, 0.5, -0.66 + i * 0.44], [0.42, 0.035], i % 2 ? 'tile' : 'tile_weathered'); for (let i = 0; i < 4; i++) s.loft([[-0.87 + i * 0.44, 0.49, 0.08, 0.06], [-0.45 + i * 0.44, 0.49, 0.08, 0.06]], 6, 'tile_dark'); s.box(0, -0.02, 0, 1, 0.06, 2, 'field_plough'); s.turn(0, 0, -1.1, [[0.03, 0], [0.12, 0.12], [0.12, 0.32], [0.05, 0.42], [0.07, 0.46]], 7, 'terracotta'); },
    ancestor_masks(s) { s.box(0, 0, 0, 1.6, 0.95, 0.42, 'timber'); s.box(0, 0.95, 0.12, 1.55, 0.95, 0.16, 'timber'); s.box(0, 1.9, 0.05, 1.7, 0.08, 0.36, 'timber'); for (let i = 0; i < 4; i++) { const x = -0.57 + i * 0.38; s.box(x, 1.02, 0.035, 0.3, 0.76, 0.012, 'painted_black'); s.loft([[0.02, 1.45, 0.1, 0.14], [-0.05, 1.45, 0.075, 0.11]], 8, 'plaster_ochre_faded', x); s.box(x, 1.56, -0.02, 0.17, 0.05, 0.07, 'hairDark'); s.box(x, 1.12, 0.025, 0.24, 0.09, 0.012, 'plaster_cream'); if (i) s.garland([x - 0.38, 0.88, -0.23], [x, 0.88, -0.23], 0.1); s.box(x - 0.17, 1.02, -0.05, 0.02, 0.76, 0.2, 'wood_weathered'); } },
  });
})(window.Rome);
