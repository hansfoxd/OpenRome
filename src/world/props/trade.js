/** Shapes of props (world/propkit.js): market and food, workshops, cargo and boats. */
(function (Rome) {
  'use strict';

  const DYES = ['woolRed', 'woolOchre', 'woolBlue', 'woolWhite', 'woolGreen'];

  /** A round pot with a lip. */
  const pot = (s, x, y, z, r, h, key) => s.turn(x, y, z, [[r * 0.5, 0], [r, h * 0.45], [r * 0.55, h * 0.85], [r * 0.7, h]], 7, key);
  /** A fish along x. */
  const fish = (s, x, y, z, l, key) => { s.turn(x - l / 2, y, z, [[0.004, 0], [l * 0.14, l * 0.3], [l * 0.11, l * 0.6], [l * 0.03, l * 0.85], [l * 0.11, l]], 4, key, 'x', l * 0.1); };
  /** A jar lying along x with its foot at x. */
  const lyingJar = (s, x, y, z) => s.turn(x, y, z, [[0.03, 0], [0.13, 0.16], [0.14, 0.62], [0.055, 0.78], [0.075, 0.95]], 7, 'terracotta', 'x', 0.14);
  /** A wooden block on the ground. */
  const stump = (s, r, h) => s.turn(0, 0, 0, [[r * 1.05, 0], [r, h]], 9, ['bark', 'timber']);

  Rome.propkit.shapes({
    // ---------------------------------------------------------------- market and food
    table_fish(s) {
      const y = s.trestle();
      s.box(0, y, 0, 1.6, 0.03, 0.62, 'foliage_laurel');
      for (let i = 0; i < 9; i++) fish(s, -0.58 + (i % 3) * 0.58, y + 0.03, -0.2 + Math.floor(i / 3) * 0.19, 0.38 + (i % 2) * 0.1, i % 3 ? 'armourIron' : 'painted_red_faded');
    },
    table_fruit(s) {
      const y = s.trestle(), kinds = [['painted_red_faded'], ['foliage_olive', 'crop_green'], ['tunicPurple'], ['tunicOchre', 'hay']];
      kinds.forEach((k, i) => { s.tub(-0.66 + i * 0.44, y, 0, 0.41, 0.09, 0.62, 0.025, 'wood_weathered'); s.heap(-0.66 + i * 0.44, y + 0.03, 0, 0.17, 8, 0.055, k); });
    },
    table_meat(s) {
      const y = s.trestle();
      for (const [x, z, l] of [[-0.6, 0.05, 0.42], [-0.05, -0.1, 0.36]]) s.turn(x - l / 2, y, z, [[0.06, 0], [0.12, l * 0.35], [0.05, l * 0.8], [0.03, l * 1.2]], 6, ['painted_red', 'painted_red', 'woolWhite'], 'x', 0.1);
      s.box(0.5, y, 0, 0.45, 0.05, 0.45, 'timber');
      s.box(0.45, y + 0.05, 0.02, 0.2, 0.1, 0.16, 'painted_red');
      s.box(0.62, y + 0.05, -0.08, 0.05, 0.02, 0.2, 'armourIron');
      s.bar([0.62, y + 0.06, -0.18], [0.62, y + 0.06, -0.32], 0.03, 'timber');
    },
    meat_rack(s) {
      for (const x of [-0.9, 0.9]) { s.box(x, 0, 0, 0.09, 2, 0.09, 'timber'); s.box(x, 0, 0, 0.11, 0.09, 0.8, 'timber'); }
      s.box(0, 1.9, 0, 2, 0.08, 0.07, 'timber');
      for (const [x, k] of [[-0.62, 1], [-0.22, 0.85]]) { s.turn(x, 1.83 - 0.62 * k, 0, [[0.09 * k, 0], [0.15 * k, 0.16 * k], [0.12 * k, 0.36 * k], [0.03, 0.6 * k]], 6, ['painted_red', 'painted_red_faded', 'painted_red_faded']); }
      for (let i = 0; i < 5; i++) s.bar([0.14 + i * 0.13, 1.87, 0], [0.14 + i * 0.13, 1.45 - (i % 2) * 0.1, 0.02], 0.045, 'painted_red_faded');
    },
    chopping_block(s) {
      stump(s, 0.3, 0.7);
      s.box(0.02, 0.7, 0, 0.03, 0.14, 0.2, 'armourIron');
      s.bar([0.02, 0.8, 0.08], [0.02, 0.92, 0.32], 0.035, 'wood_weathered');
    },
    hen_cage(s) {
      s.box(0, 0, 0, 0.9, 0.05, 0.6, 'wood_weathered');
      for (let i = 0; i < 7; i++) for (const z of [-0.28, 0.28]) s.box(-0.42 + i * 0.14, 0.05, z, 0.025, 0.42, 0.025, 'timber');
      for (let i = 1; i < 4; i++) for (const x of [-0.42, 0.42]) s.box(x, 0.05, -0.28 + i * 0.14, 0.025, 0.42, 0.025, 'timber');
      s.box(0, 0.47, 0, 0.92, 0.04, 0.62, 'wood_weathered');
      for (const [x, z, k] of [[-0.2, 0.06, 'woolWhite'], [0.18, -0.04, 'muleBay']]) { s.loft([[z - 0.13, 0.2, 0.05, 0.05], [z, 0.17, 0.09, 0.09], [z + 0.14, 0.24, 0.03, 0.06]], 5, k, x); s.box(x, 0.24, z - 0.13, 0.05, 0.1, 0.05, k); }
    },
    basket_greens(s) { s.basket(0, 0, 0, 0.32, 0.3); s.heap(0, 0.22, 0, 0.17, 5, 0.12, ['crop_green', 'foliage_shrub']); },
    basket_eggs(s) { s.basket(0, 0, 0, 0.24, 0.2); s.turn(0, 0, 0, [[0.19, 0.12], [0.17, 0.15]], 8, 'hay'); s.heap(0, 0.14, 0, 0.14, 9, 0.032, ['woolWhite', 'cloth']); },
    basket_fish(s) { s.basket(0, 0, 0, 0.34, 0.24); for (let i = 0; i < 5; i++) fish(s, (i % 2) * 0.05 - 0.02, 0.17 + (i % 2) * 0.05, -0.18 + i * 0.09, 0.4, i % 2 ? 'armourIron' : 'mosaic_dark'); },
    sausage_tray(s) {
      s.legs(0.6, 0.34, 0.72, 0.045, 'timber', 0.05);
      s.tub(0, 0.72, 0, 0.8, 0.09, 0.5, 0.03, 'bronze_dark', 'cartIron', 0.6);
      for (let i = 0; i < 7; i++) s.bar([-0.3 + i * 0.1, 0.81, -0.16], [-0.27 + i * 0.1, 0.81, 0.15], 0.04, i % 2 ? 'painted_red_faded' : 'brick_old');
      s.basket(0.62, 0, 0.1, 0.22, 0.24);
      for (const [x, z] of [[0.57, 0.04], [0.68, 0.15]]) s.loaf(x, 0.2, z, 0.1);
    },
    pot_fire(s) {
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); s.bar([c * 0.24, 0, n * 0.24], [c * 0.17, 0.24, n * 0.17], 0.03, 'cartIron'); }
      s.turn(0, 0.24, 0, [[0.2, 0], [0.2, 0.025]], 8, 'cartIron');
      s.turn(0, 0.26, 0, [[0.09, 0], [0.19, 0.12], [0.18, 0.22], [0.14, 0.26], [0.17, 0.3], [0.15, 0.3], [0.13, 0.24]], 9, ['plaster_soot', 'terracotta', 'terracotta', 'terracotta', 'terracotta', 'field_plough']);
      s.flame(0, 0.02, 0, 0.1, 0.18);
    },
    gridiron(s) {
      s.tub(0, 0, 0, 0.8, 0.22, 0.5, 0.05, 'brick_old', 'cartIron', 0.4);
      for (let i = 0; i < 8; i++) s.box(-0.3 + i * 0.086, 0.225, 0, 0.02, 0.02, 0.56, 'cartIron');
      for (const z of [-0.13, 0.03, 0.17]) fish(s, 0, 0.245, z, 0.42, 'armourIron');
      s.flame(-0.12, 0.09, 0, 0.07, 0.09); s.flame(0.14, 0.09, 0.05, 0.07, 0.09);
    },
    mortarium(s) {
      s.turn(0, 0, 0, [[0.11, 0], [0.24, 0.11], [0.27, 0.13], [0.26, 0.15], [0.21, 0.13], [0.1, 0.05]], 10, ['terracotta', 'terracotta', 'terracotta', 'plaster_cream', 'plaster_cream', 'crop_green']);
      s.bar([0.02, 0.07, 0], [0.17, 0.33, 0.08], 0.05, 'timber');
    },
    wine_table(s) {
      const y = s.trestle();
      for (const [x, z, k] of [[-0.6, 0.08, 'terracotta'], [-0.3, 0.1, 'bronze']]) { pot(s, x, y, z, 0.12, 0.3, k); s.bar([x + 0.1, y + 0.13, z], [x + 0.13, y + 0.27, z], 0.025, k); }
      for (let i = 0; i < 6; i++) s.turn(0 + (i % 3) * 0.17, y, -0.16 + Math.floor(i / 3) * 0.2, [[0.03, 0], [0.05, 0.08], [0.04, 0.08], [0.02, 0.03]], 6, i % 2 ? 'painted_red_faded' : 'terracotta');
      s.box(0.7, y, 0, 0.24, 0.02, 0.34, 'wood_weathered'); s.loaf(0.7, y + 0.02, 0, 0.1);
    },
    water_heater(s) {
      s.legs(0.3, 0.3, 0.16, 0.05, 'bronze_dark', 0.03);
      s.turn(0, 0.16, 0, [[0.22, 0], [0.26, 0.1], [0.24, 0.42], [0.12, 0.56], [0.05, 0.6], [0.03, 0.68]], 10, ['bronze_dark', 'bronze', 'bronze', 'bronze', 'bronze_dark']);
      s.bar([0, 0.36, -0.22], [0, 0.32, -0.36], 0.05, 'bronze_dark');
      for (const x of [-1, 1]) { s.bar([x * 0.24, 0.42, 0], [x * 0.33, 0.52, 0], 0.03, 'bronze_dark'); s.bar([x * 0.33, 0.5, 0], [x * 0.22, 0.6, 0], 0.03, 'bronze_dark'); }
      s.flame(0, 0.03, 0, 0.09, 0.12);
    },
    dough_trough(s) {
      s.legs(1.1, 0.36, 0.5, 0.06, 'timber', 0.06);
      s.tub(0, 0.5, 0, 1.4, 0.28, 0.6, 0.05, 'wood_weathered', 'woolWhite', 0.45);
      for (const x of [-0.36, 0.05, 0.4]) s.turn(x, 0.6, 0.02, [[0.16, 0], [0.17, 0.05], [0.09, 0.13]], 7, 'plaster_cream');
    },
    bread_rack(s) {
      for (const x of [-0.7, 0.7]) for (const z of [-0.2, 0.2]) s.box(x, 0, z, 0.06, 1.7, 0.06, 'timber');
      for (let i = 0; i < 4; i++) { const y = 0.25 + i * 0.42; s.box(0, y, 0, 1.36, 0.035, 0.44, 'wood_weathered'); for (let k = 0; k < 4; k++) if ((i + k) % 4 !== 3) s.loaf(-0.48 + k * 0.32, y + 0.035, 0, 0.13); }
    },
    cheeses(s) {
      s.legs(0.8, 0.3, 0.6, 0.05, 'timber', 0.04);
      s.box(0, 0.6, 0, 1.1, 0.045, 0.46, 'wood_weathered');
      for (const [x, z, y, r] of [[-0.35, 0, 0, 0.15], [-0.35, 0, 0.09, 0.14], [0, 0.05, 0, 0.13], [0.33, -0.02, 0, 0.15], [0.33, -0.02, 0.09, 0.12]]) s.turn(x, 0.645 + y, z, [[r, 0], [r, 0.085]], 9, y ? 'plaster_cream' : 'hay');
    },
    money_table(s) {
      s.legs(0.7, 0.4, 0.72, 0.05, 'timber', 0.03);
      s.tub(0, 0.72, 0, 0.95, 0.07, 0.6, 0.03, 'timber', 'woolGreen', 0.6);
      for (let i = 0; i < 8; i++) s.turn(-0.36 + (i % 4) * 0.1, 0.76, -0.14 + Math.floor(i / 4) * 0.12, [[0.025, 0], [0.025, 0.02 + (i % 3) * 0.025]], 6, i % 3 ? 'armourIron' : 'bronze_gilt');
      s.box(0.22, 0.76, 0.08, 0.26, 0.17, 0.2, 'wood_weathered'); s.box(0.22, 0.93, 0.08, 0.28, 0.03, 0.22, 'bronze_dark');
      s.box(0.2, 0.76, -0.17, 0.24, 0.012, 0.15, 'plaster_cream');
    },
    auction_block(s) {
      s.box(0, 0.62, 0, 2.4, 0.07, 1.8, 'wood_weathered');
      for (const x of [-1.05, 1.05]) for (const z of [-0.78, 0.78]) s.box(x, 0, z, 0.12, 0.62, 0.12, 'timber');
      for (const z of [-0.84, 0.84]) s.box(0, 0.3, z, 2.2, 0.12, 0.04, 'timber');
      for (let i = 0; i < 3; i++) s.box(-1.35 - i * 0.26, 0, 0.3, 0.26, 0.48 - i * 0.16, 0.8, 'timber');
      s.bar([1.05, 0.69, 0.7], [1.05, 2.9, 0.7], 0.06, 'timber'); // the spear that marked a public sale
      s.turn(1.05, 2.88, 0.7, [[0.05, 0], [0.06, 0.08], [0, 0.32]], 4, 'armourIron');
    },

    // ---------------------------------------------------------------- workshops
    anvil(s) {
      stump(s, 0.26, 0.55);
      s.box(0, 0.55, 0, 0.42, 0.2, 0.18, 'cartIron'); s.turn(0.2, 0.55, 0, [[0.08, 0], [0.02, 0.22]], 6, 'cartIron', 'x', 0.12);
      s.bar([-0.02, 0.8, -0.1], [-0.05, 0.8, 0.3], 0.035, 'timber'); s.box(-0.02, 0.755, -0.12, 0.16, 0.08, 0.07, 'armourIron');
    },
    forge(s) {
      s.box(0, 0, 0, 1.3, 0.72, 0.9, 'brick_old');
      s.tub(0, 0.72, 0, 1.36, 0.14, 0.96, 0.14, 'tufa', 'cartIron', 0.6);
      s.box(0, 0.8, 0.4, 1.3, 0.75, 0.14, 'brick_old');
      s.flame(0, 0.8, 0, 0.17, 0.2);
      s.loft([[0.5, 0.86, 0.05, 0.05], [0.72, 0.86, 0.2, 0.09], [1.2, 0.9, 0.28, 0.2]], 6, 'leatherDark', 0.3); // the bellows
      s.bar([0.3, 0.95, 1.2], [0.3, 1.2, 1.55], 0.05, 'timber'); s.box(0.3, 0, 1, 0.4, 0.68, 0.2, 'timber');
    },
    potter_wheel(s) {
      s.turn(0, 0.06, 0, [[0.42, 0], [0.42, 0.09]], 12, 'granite');
      s.turn(0, 0.15, 0, [[0.05, 0], [0.05, 0.4], [0.2, 0.42], [0.2, 0.46]], 8, 'timber');
      pot(s, 0, 0.61, 0, 0.13, 0.24, 'daub');
      s.box(0, 0, 0.72, 0.6, 0.5, 0.28, 'wood_weathered');
      s.heap(0.62, 0, 0.2, 0.15, 4, 0.13, ['daub']);
    },
    pot_rack(s) {
      for (const x of [-1, 1]) for (const z of [-0.22, 0.22]) s.box(x, 0, z, 0.07, 1.75, 0.07, 'timber');
      for (let i = 0; i < 3; i++) { const y = 0.35 + i * 0.55; s.box(0, y, 0, 1.92, 0.04, 0.5, 'wood_weathered'); for (let k = 0; k < 6; k++) pot(s, -0.75 + k * 0.3, y + 0.04, 0, 0.1 + (i === 1 ? 0.02 : 0), i === 2 ? 0.2 : 0.3, (i + k) % 3 ? 'daub' : 'terracotta'); }
    },
    kiln(s) {
      s.turn(0, 0, 0, [[1.15, 0], [1.15, 0.8], [1.02, 1.25], [0.7, 1.65], [0.32, 1.85], [0.32, 2.05], [0.22, 2.05], [0.22, 1.8]], 12, ['brick_old', 'brick_old', 'brick_old', 'daub', 'daub', 'tile_dark', 'cartIron']);
      for (const x of [-0.42, 0.42]) s.box(x, 0, -1.3, 0.22, 0.75, 0.7, 'brick_old');
      s.box(0, 0.75, -1.3, 1.06, 0.18, 0.7, 'brick_old');
      s.box(0, 0, -1.08, 0.62, 0.74, 0.2, 'shadow');
      s.flame(0, 0.05, -1.32, 0.17, 0.32);
    },
    dye_vat(s) {
      const vat = (x, z, dye) => { s.turn(x, 0, z, [[0.5, 0], [0.5, 0.72], [0.4, 0.72], [0.4, 0.55]], 10, ['brick_old', 'cocciopesto', 'cocciopesto', dye]); };
      vat(-0.56, 0, 'woolBlue'); vat(0.56, 0, 'woolRed');
      s.bar([0.4, 0.55, 0.1], [0.75, 1.35, 0.35], 0.045, 'timber');
      s.box(-0.56, 0.6, -0.44, 0.34, 0.16, 0.22, 'woolBlue');
    },
    dye_rack(s) {
      for (const x of [-1.5, 1.5]) { s.box(x, 0, 0, 0.09, 2, 0.09, 'timber'); s.box(x, 0, 0, 0.11, 0.08, 0.9, 'timber'); }
      s.box(0, 1.92, 0, 3.1, 0.07, 0.07, 'timber');
      for (let i = 0; i < 5; i++) for (const z of [-0.03, 0.03]) s.box(-1.16 + i * 0.58, 0.95 + (i % 2) * 0.16, z * 1.7, 0.42, 1.06 - (i % 2) * 0.16, 0.025, DYES[i]);
    },
    fuller_tub(s) {
      s.turn(0, 0, 0, [[0.42, 0], [0.5, 0.42], [0.45, 0.42], [0.4, 0.3]], 10, ['terracotta', 'terracotta', 'terracotta', 'plaster_grey']);
      s.box(0.1, 0.28, 0, 0.4, 0.09, 0.3, 'woolWhite'); s.box(-0.36, 0.3, 0.08, 0.28, 0.16, 0.34, 'woolUndyed');
      for (const x of [-0.72, 0.72]) s.box(x, 0, 0, 0.16, 0.9, 1, 'brick_old');
    },
    cloth_press(s) {
      for (const x of [-0.75, 0.75]) s.box(x, 0, 0, 0.2, 2.2, 0.24, 'timber');
      s.box(0, 0, 0, 2, 0.3, 0.9, 'timber'); s.box(0, 2.2, 0, 1.9, 0.22, 0.3, 'timber');
      DYES.forEach((k, i) => s.box(0, 0.3 + i * 0.11, 0, 1.1, 0.108, 0.66, k));
      s.box(0, 0.85, 0, 1.24, 0.1, 0.76, 'wood_weathered');
      for (const x of [-0.32, 0.32]) { s.turn(x, 0.95, 0, [[0.08, 0], [0.08, 1.7]], 8, 'wood_weathered'); s.bar([x, 1.15, -0.42], [x, 1.15, 0.42], 0.05, 'timber'); }
    },
    bleach_frame(s) {
      const n = 8, at = (i, k) => { const a = (i / n) * Math.PI * 2, r = 0.75 * Math.cos(k * 1.35), y = 1.25 * Math.sin(k * 1.35); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { s.bar(at(i, k / 3), at(i, (k + 1) / 3), 0.035, 'hemp'); if (k) s.bar(at(i, k / 3), at(i + 1, k / 3), 0.03, 'hemp'); }
      const over = (i, k) => at(i, k).map((v) => v * 1.05);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) for (const q of [1, 0.94]) { const f = [over(i, k / 3), over(i + 1, k / 3), over(i + 1, (k + 1) / 3), over(i, (k + 1) / 3)].map((p) => p.map((v) => v * q)); s.face(f, q === 1 ? [0, 0.4, 0] : [9 * Math.cos(1.2), 4, 9 * Math.sin(1.2)], 'woolWhite'); }
    },
    hide_frame(s) {
      for (const x of [-0.85, 0.85]) s.bar([x, 0, -0.25], [x, 2, 0.15], 0.08, 'timber');
      for (const k of [0.12, 0.95]) s.bar([-0.95, 2 * k, -0.25 + 0.4 * k], [0.95, 2 * k, -0.25 + 0.4 * k], 0.07, 'timber');
      const p = (x, y, o) => [x, y, -0.25 + 0.2 * y + o];
      for (const o of [-0.012, 0.012]) for (const [a, b, c, d] of [[[-0.55, 0.45], [0.55, 0.45], [0.42, 1.1], [-0.42, 1.1]], [[-0.42, 1.1], [0.42, 1.1], [0.62, 1.65], [-0.62, 1.65]]]) s.face([a, b, c, d].map(([x, y]) => p(x, y, o)), p(0, 1, -o * 9), 'horseChestnut');
      for (const x of [-1, 1]) for (const [y, e] of [[0.47, 0.55], [1.1, 0.42], [1.62, 0.6]]) s.bar(p(x * e, y, 0), p(x * 0.85, y + 0.04, 0), 0.02, 'hemp');
    },
    cobbler_bench(s) {
      s.box(0, 0.5, 0, 1.3, 0.06, 0.42, 'wood_weathered'); s.legs(1.1, 0.3, 0.5, 0.06, 'timber', 0.05);
      for (let i = 0; i < 4; i++) { const x = -0.45 + i * 0.2; s.box(x, 0.56, 0, 0.08, 0.05, 0.24, 'leatherDark'); s.box(x, 0.61, 0.07, 0.08, 0.09, 0.1, i % 2 ? 'leatherDark' : 'horseChestnut'); }
      s.box(0.42, 0.56, 0, 0.34, 0.02, 0.3, 'horseChestnut'); s.bar([0.34, 0.59, 0.05], [0.52, 0.59, -0.05], 0.025, 'armourIron');
      s.turn(0, 0, 0.62, [[0.18, 0], [0.16, 0.42]], 7, 'timber');
    },
    carpenter_bench(s) {
      s.box(0, 0.74, 0, 2.2, 0.1, 0.55, 'wood_weathered'); s.legs(1.8, 0.4, 0.74, 0.1, 'timber', 0.06);
      s.box(-0.3, 0.84, -0.08, 1.4, 0.05, 0.2, 'timber');
      s.box(0.2, 0.89, -0.08, 0.34, 0.09, 0.09, 'timber'); s.box(0.2, 0.98, -0.08, 0.05, 0.05, 0.06, 'armourIron');
      s.bar([0.7, 0.86, 0.15], [1, 0.86, 0.05], 0.04, 'timber'); s.box(0.68, 0.84, 0.16, 0.07, 0.07, 0.16, 'armourIron');
      s.heap(-0.6, 0, 0.35, 0.3, 7, 0.06, ['hay', 'wood_weathered']);
    },
    saw_trestle(s) {
      for (const x of [-1, 1]) { for (const z of [-1, 1]) s.bar([x * 0.95, 0, z * 0.42], [x * 0.95, 1.05, -z * 0.1], 0.1, 'timber'); }
      s.bar([-1.7, 1.06, 0], [1.7, 1.06, 0], 0.24, 'timber');
      s.box(0.35, 0.55, 0, 0.012, 1.2, 0.14, 'armourIron');
      for (const y of [0.5, 1.75]) s.box(0.35, y, 0, 0.05, 0.05, 0.5, 'wood_weathered');
      s.heap(0.35, 0, 0, 0.25, 4, 0.05, ['hay']);
    },
    tool_rack(s) {
      for (const x of [-0.7, 0.7]) s.bar([x, 0, -0.2], [x, 1.6, 0.05], 0.07, 'timber');
      for (const y of [0.7, 1.35]) s.box(0, y, -0.1 + (y - 0.7) * 0.16, 1.5, 0.06, 0.05, 'timber');
      const hang = (x, l, w, h, k) => { s.bar([x, 1.42, -0.08], [x, 1.42 - l, -0.14], 0.035, 'wood_weathered'); s.box(x, 1.42 - l - h / 2, -0.15, w, h, 0.04, k || 'armourIron'); };
      hang(-0.5, 0.5, 0.2, 0.09); hang(-0.22, 0.42, 0.08, 0.26); hang(0.05, 0.6, 0.26, 0.05); hang(0.3, 0.45, 0.14, 0.16); hang(0.54, 0.35, 0.05, 0.32);
    },
    wool_basket(s) {
      s.basket(0, 0, 0, 0.26, 0.42); s.heap(0, 0.32, 0, 0.14, 6, 0.09, ['woolWhite', 'woolUndyed', 'woolRed']);
      s.bar([0.1, 0.4, 0], [0.26, 0.72, 0.05], 0.02, 'timber'); s.turn(0.19, 0.55, 0.03, [[0.02, 0], [0.045, 0.06], [0.015, 0.14]], 6, 'woolWhite');
    },
    sculptor_block(s) {
      s.box(0, 0, 0, 0.95, 0.12, 0.95, 'timber');
      s.box(0, 0.12, 0, 0.8, 0.85, 0.7, 'marble');
      s.box(0, 0.97, 0.13, 0.7, 0.4, 0.42, 'marble');
      s.turn(0, 1, -0.02, [[0.2, 0], [0.24, 0.4], [0.09, 0.5], [0.08, 0.56], [0.12, 0.66], [0.09, 0.79], [0.02, 0.84]], 8, 'marble');
      s.heap(0.1, 0, -0.65, 0.4, 8, 0.05, ['marble']);
      s.bar([0.55, 0.13, -0.3], [0.45, 0.72, -0.36], 0.03, 'armourIron'); s.box(-0.62, 0, -0.35, 0.12, 0.2, 0.12, 'timber');
    },
    marble_slabs(s) {
      ['marble_giallo', 'marble_cipollino', 'marble_pavonazzetto', 'marble', 'painted_red_faded'].forEach((k, i) => s.bar([0, 0.02, -0.32 + i * 0.09], [0, 1.15 - (i % 2) * 0.15, -0.02 + i * 0.09], [1.5 - (i % 3) * 0.2, 0.05], k));
      s.bar([-0.85, 0, 0.3], [-0.85, 1.2, 0.42], 0.09, 'timber'); s.bar([0.85, 0, 0.3], [0.85, 1.2, 0.42], 0.09, 'timber'); s.box(0, 0.9, 0.46, 1.8, 0.09, 0.07, 'timber');
    },
    scribe_table(s) {
      s.legs(0.9, 0.42, 0.7, 0.05, 'timber', 0.02); s.box(0, 0.7, 0, 1.1, 0.05, 0.6, 'wood_weathered');
      for (const [x, z] of [[-0.35, 0.14], [-0.35, 0.03], [-0.33, 0.085]]) s.turn(x - 0.15, 0.75 + (z === 0.085 ? 0.075 : 0), z, [[0.04, 0], [0.04, 0.3]], 6, 'plaster_cream', 'x', 0.04);
      s.box(0.1, 0.75, -0.08, 0.3, 0.02, 0.22, 'timber'); s.box(0.1, 0.77, -0.08, 0.25, 0.006, 0.17, 'leatherDark');
      s.box(0.4, 0.75, 0.1, 0.22, 0.012, 0.3, 'plaster_cream'); s.turn(0.42, 0.76, -0.17, [[0.035, 0], [0.04, 0.06]], 6, 'bronze'); s.bar([0.42, 0.8, -0.17], [0.48, 0.96, -0.14], 0.012, 'hemp');
      s.box(0, 0.42, 0.65, 0.42, 0.05, 0.34, 'wood_weathered'); s.bar([-0.15, 0, 0.65], [-0.15, 0.42, 0.65], 0.05, 'timber'); s.bar([0.15, 0, 0.65], [0.15, 0.42, 0.65], 0.05, 'timber');
    },
    cart_wheel(s) { s.wheel(0, 0.55, 0, 0.55, 'timber', 'cartIron'); s.wheel(0.28, 0.5, 0.1, 0.5, 'wood_weathered'); s.box(0.14, 0, 0.62, 0.7, 1.05, 0.08, 'timber'); },
    withies(s) {
      for (let i = 0; i < 7; i++) { const z = -0.2 + (i % 4) * 0.13 + (i > 3 ? 0.06 : 0), y = i > 3 ? 0.17 : 0.06; s.bar([-1.05 + (i % 3) * 0.06, y, z], [1.05 - (i % 2) * 0.1, y + 0.02, z], 0.12, i % 2 ? 'hay' : 'bark'); }
      for (const x of [-0.45, 0.45]) s.box(x, 0, -0.02, 0.05, 0.26, 0.6, 'hemp');
      s.basket(0.55, 0, 0.62, 0.24, 0.16); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.bar([0.55 + Math.cos(a) * 0.23, 0.15, 0.62 + Math.sin(a) * 0.23], [0.55 + Math.cos(a) * 0.3, 0.45, 0.62 + Math.sin(a) * 0.3], 0.018, 'hay'); }
    },
    charcoal(s) { s.turn(0, 0, 0, [[0.85, 0], [0.55, 0.34], [0, 0.55]], 9, 'cartIron'); s.heap(0.1, 0.05, -0.55, 0.5, 8, 0.08, ['cartIron', 'marble_black']); s.basket(0.95, 0, 0.1, 0.24, 0.3); s.turn(0.95, 0.24, 0.1, [[0.2, 0], [0, 0.12]], 7, 'cartIron'); },
    glass_table(s) {
      const y = s.trestle(), c = ['marble_cipollino', 'water', 'painted_blue', 'woolGreen'];
      for (let i = 0; i < 8; i++) { const x = -0.7 + (i % 4) * 0.44, z = -0.15 + Math.floor(i / 4) * 0.28; if (i % 2) s.turn(x, y, z, [[0.06, 0], [0.09, 0.09], [0.03, 0.17], [0.03, 0.27], [0.05, 0.29]], 7, c[i % 4]); else s.turn(x, y, z, [[0.05, 0], [0.12, 0.09], [0.1, 0.09], [0.04, 0.03]], 8, c[i % 4]); }
    },

    // ---------------------------------------------------------------- cargo, the river and the port
    amphora_row(s) {
      for (let i = 0; i < 5; i++) lyingJar(s, -0.5, 0, -0.62 + i * 0.31);
      for (let i = 0; i < 4; i++) lyingJar(s, -0.44, 0.24, -0.465 + i * 0.31);
      for (let i = 0; i < 3; i++) lyingJar(s, -0.5, 0.48, -0.31 + i * 0.31);
      for (const z of [-0.85, 0.85]) s.box(-0.05, 0, z, 0.9, 0.12, 0.1, 'timber');
    },
    amphora_wall(s) {
      for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) s.turn(-1 + i * 0.36 + r * 0.18, 0, r * 0.32, [[0.03, 0], [0.14, 0.2], [0.15, 0.68], [0.055, 0.84], [0.075, 1]], 6, (i + r) % 4 ? 'terracotta' : 'brick_pale');
      for (const z of [-0.24, 0.56]) s.box(0, 0.4, z, 2.6, 0.08, 0.06, 'timber');
      for (const x of [-1.26, 1.26]) { s.box(x, 0.4, 0.16, 0.06, 0.08, 0.74, 'timber'); for (const z of [-0.24, 0.56]) s.box(x, 0, z, 0.08, 0.55, 0.08, 'timber'); }
    },
    sherds(s) { s.turn(0, 0, 0, [[0.95, 0], [0.6, 0.22], [0, 0.36]], 9, 'brick_old'); s.heap(0, 0.06, 0, 0.8, 14, 0.12, ['terracotta', 'brick_pale', 'terracotta']); s.turn(0.2, 0.2, -0.35, [[0.05, 0], [0.16, 0.18], [0.12, 0.2]], 7, 'terracotta', 'x', 0.1); },
    bales(s) {
      for (const [x, y, z, k] of [[-0.5, 0, 0, 'cloth'], [0.5, 0, 0.05, 'woolUndyed'], [0.02, 0.56, 0, 'cloth']]) { s.box(x, y, z, 0.92, 0.55, 0.65, k); for (const d of [-0.22, 0.22]) s.box(x + d, y - 0.004, z, 0.04, 0.568, 0.67, 'hemp'); }
    },
    ingots(s) { for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const p = -0.27 + i * 0.18, y = r * 0.105, c = r % 2 ? [[-0.3, p], [0.3, p]] : [[p, -0.3], [p, 0.3]]; s.bar([c[0][0], y + 0.05, c[0][1]], [c[1][0], y + 0.05, c[1][1]], [0.14, 0.1], 'armourIron'); } },
    ivory(s) {
      for (let i = 0; i < 5; i++) { const z = -0.3 + i * 0.15, up = (i % 2) * 0.12; for (let k = 0; k < 4; k++) { const at = (t) => [-0.8 + t * 1.6, 0.06 + up + 0.32 * t * t, z + 0.12 * t]; s.bar(at(k / 4), at((k + 1) / 4), 0.13 - k * 0.028, 'plaster_cream'); } }
      s.box(-0.35, 0, 0.02, 0.08, 0.34, 0.95, 'hemp');
    },
    spice_chest(s) {
      s.tub(0, 0, 0, 0.8, 0.45, 0.5, 0.04, 'timber');
      [['woolOchre', -0.24], ['brick_old', 0], ['woolGreen', 0.24]].forEach(([k, x]) => s.turn(x, 0.04, 0, [[0.1, 0], [0.12, 0.3], [0.04, 0.4]], 7, ['cloth', k]));
      s.bar([0, 0.47, 0.27], [0, 0.92, 0.42], [0.8, 0.04], 'timber');
      for (const x of [-0.3, 0.3]) s.box(x, 0, -0.253, 0.05, 0.45, 0.012, 'bronze_dark');
    },
    fish_nets(s) {
      for (const x of [-1.3, 0, 1.3]) { s.bar([x, 0, -0.3], [x, 1.8, 0], 0.07, 'timber'); s.bar([x, 0, 0.3], [x, 1.8, 0], 0.07, 'timber'); }
      s.box(0, 1.76, 0, 2.9, 0.06, 0.06, 'timber');
      for (let i = 0; i < 13; i++) { const x = -1.2 + i * 0.2; s.bar([x, 1.8, -0.05], [x + 0.03, 0.55 + 0.12 * Math.sin(i), -0.24], 0.016, 'netHemp'); }
      for (let k = 0; k < 6; k++) { const y = 0.7 + k * 0.19; s.box(0, y, -0.23 + k * 0.033, 2.4, 0.014, 0.014, 'netHemp'); }
      s.heap(0.4, 0, -0.55, 0.3, 6, 0.09, ['netHemp', 'bark']);
    },
    anchor(s) {
      s.bar([0, 0.18, -1.3], [0, 0.18, 0.75], [0.14, 0.12], 'timber'); // lying: a lead stock across, two wooden arms
      s.box(0, 0.1, 0.55, 1.28, 0.2, 0.15, 'armourIron');
      for (const x of [-1, 1]) { s.bar([0, 0.18, -1.25], [x * 0.62, 0.16, -0.75], 0.13, 'timber'); s.bar([x * 0.5, 0.165, -0.86], [x * 0.7, 0.155, -0.62], [0.09, 0.14], 'cartIron'); }
      for (let i = 0; i < 2; i++) s.turn(0.45, i * 0.055, 1, [[0.28, 0], [0.3, 0.028], [0.28, 0.055], [0.16, 0.055], [0.16, 0.01]], 9, 'hemp');
    },
    mooring_post(s) { s.turn(0, -0.3, 0, [[0.2, 0], [0.17, 1], [0.2, 1.06], [0.2, 1.16], [0.12, 1.22]], 8, 'travertine'); for (let i = 0; i < 3; i++) s.turn(0, 0.25 + i * 0.06, 0, [[0.2, 0], [0.23, 0.03], [0.2, 0.058]], 9, 'hemp'); s.bar([0.2, 0.28, 0], [0.9, 0.03, -0.2], 0.05, 'hemp'); },
    gangplank(s) { s.bar([0, 0.12, -1.8], [0, 0.62, 1.8], [0.75, 0.06], 'wood_weathered'); for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; s.box(0, 0.15 + t * 0.5, -1.8 + t * 3.6, 0.7, 0.035, 0.05, 'timber'); } s.box(0, 0, 1.6, 0.7, 0.54, 0.14, 'timber'); },
    boat(s) {
      // clinker sides from bow (-Z) to stern: at each station the keel, the bilge and the gunwale
      const st = [[-2.6, 0.62, 0.02, 0.75, 0.04], [-1.8, 0.16, 0.34, 0.6, 0.5], [-0.6, 0.08, 0.52, 0.52, 0.7], [0.8, 0.08, 0.52, 0.52, 0.7], [1.9, 0.16, 0.38, 0.58, 0.55], [2.5, 0.5, 0.12, 0.68, 0.24]];
      const p = (k, i) => { const [z, y0, b, y1, g] = st[k]; return [[0, y0, z], [b, y0 + 0.05, z], [g, y1, z]][i]; };
      const m = (v, a, q) => [v[0] * a * q, v[1] + (q < 1 ? 0.035 : 0), v[2]];
      for (let k = 0; k < st.length - 1; k++) for (const a of [-1, 1]) for (let i = 0; i < 2; i++) for (const q of [1, 0.93]) {
        const f = [p(k, i), p(k + 1, i), p(k + 1, i + 1), p(k, i + 1)].map((v) => m(v, a, q));
        s.face(f, q === 1 ? [0, 1.4, (st[k][0] + st[k + 1][0]) / 2] : [a * 3, -2, (st[k][0] + st[k + 1][0]) / 2], i ? 'wood_weathered' : 'timber');
      }
      for (let k = 0; k < st.length - 1; k++) for (const a of [-1, 1]) s.bar(m(p(k, 2), a, 0.97), m(p(k + 1, 2), a, 0.97), [0.08, 0.06], 'timber');
      for (const z of [-1.1, 0.4, 1.6]) s.box(0, 0.4, z, z > 1 ? 0.95 : 1.2, 0.05, 0.26, 'wood_weathered');
      for (const a of [-1, 1]) { s.bar([a * 0.25, 0.47, -1.7], [a * 0.35, 0.5, 1.4], 0.045, 'timber'); s.box(a * 0.36, 0.48, 1.55, 0.13, 0.03, 0.4, 'timber'); }
    },
    oars(s) { for (const [x, l] of [[-0.35, 0.05], [-0.1, 0], [0.18, -0.04], [0.4, 0.03]]) { s.bar([x, 0.05, -0.5], [x * 0.5 + l, 2.7, 0], 0.05, 'timber'); s.bar([x * 0.5 + l, 2.6, -0.02], [x * 0.4 + l, 3.3, 0.1], [0.17, 0.03], 'wood_weathered'); } },
    sail(s) { s.turn(-1.9, 0, 0, [[0.03, 0], [0.09, 0.05], [0.07, 3.75], [0.03, 3.8]], 7, 'timber', 'x', 0.28); s.turn(-1.6, 0, 0.02, [[0.14, 0], [0.22, 0.3], [0.24, 1.6], [0.21, 2.9], [0.14, 3.2]], 7, 'cloth', 'x', 0.24); for (let i = 0; i < 6; i++) s.turn(-1.35 + i * 0.52, 0, 0.02, [[0.25, 0], [0.25, 0.05]], 7, 'hemp', 'x', 0.24); },
    quay_crane(s) {
      s.box(0, 0, 0, 1.8, 0.24, 1.8, 'timber');
      s.box(0, 0.24, 0, 0.32, 3.4, 0.32, 'timber');
      s.bar([0, 3.2, 0.9], [0, 4.4, -2.6], 0.24, 'timber'); s.bar([0, 1.8, 0], [0, 3.85, -1.2], 0.16, 'timber');
      for (const x of [-1, 1]) s.bar([x * 0.8, 0.2, 0], [x * 0.1, 1.7, 0], 0.14, 'timber');
      s.turn(-0.5, 0, 0.5, [[0.14, 0], [0.14, 1]], 8, 'wood_weathered', 'x', 1); for (const x of [-0.62, 0.62]) s.box(x, 0.24, 0.5, 0.1, 0.95, 0.24, 'timber');
      for (const a of [[0.35, 0.35], [-0.35, 0.35]]) s.bar([0.7, 1 - a[0], 0.5 - a[1]], [0.7, 1 + a[0], 0.5 + a[1]], 0.05, 'timber');
      s.bar([0, 1.1, 0.42], [0, 4.25, -2.3], 0.035, 'hemp'); s.bar([0, 4.35, -2.5], [0, 1.75, -2.5], 0.035, 'hemp');
      for (const x of [-0.25, 0.25]) s.bar([0, 1.76, -2.5], [x, 1.4, -2.5], 0.025, 'hemp');
      s.box(0, 0.95, -2.5, 0.75, 0.46, 0.55, 'wood_weathered');
    },
    weigh_beam(s) {
      for (const x of [-1, 1]) for (const z of [-1, 1]) s.bar([x * 0.35, 0, z * 0.7], [0, 2.5, 0], 0.08, 'timber');
      s.bar([0, 2.42, 0], [0, 1.95, 0], 0.03, 'cartIron'); s.bar([-0.9, 1.93, 0], [0.9, 1.97, 0], 0.07, 'timber');
      for (const x of [-0.85, 0.85]) { for (const [a, b] of [[-0.28, -0.28], [0.28, -0.28], [0.28, 0.28], [-0.28, 0.28]]) s.bar([x, 1.93, 0], [x + a, 0.62, b], 0.015, 'hemp'); s.box(x, 0.58, 0, 0.62, 0.04, 0.62, 'wood_weathered'); }
      s.turn(-0.85, 0.62, 0, [[0.2, 0], [0.24, 0.16], [0.18, 0.36], [0.05, 0.42]], 7, 'cloth'); for (const [x, z] of [[0.74, 0], [0.95, 0.08]]) s.turn(x, 0.62, z, [[0.09, 0], [0.11, 0.1], [0.07, 0.17]], 7, 'basalt_dark');
    },
    grain_heap(s) { s.turn(0, 0, 0, [[1.1, 0], [0.75, 0.32], [0.25, 0.62], [0, 0.68]], 11, 'hay'); s.turn(0.95, 0, -0.6, [[0.16, 0], [0.14, 0.24], [0.125, 0.24], [0.125, 0.19]], 9, ['wood_weathered', 'cartIron', 'timber', 'hay']); s.bar([-0.35, 0.4, -0.4], [-0.9, 1.3, -0.7], 0.04, 'timber'); s.bar([-0.32, 0.46, -0.38], [-0.12, 0.16, -0.28], [0.26, 0.03], 'wood_weathered'); },
    beast_cage(s) {
      s.box(0, 0.12, 0, 2.3, 0.1, 1.3, 'timber'); for (const x of [-0.8, 0.8]) s.box(x, 0, 0, 0.14, 0.12, 1.4, 'timber'); s.box(0, 1.5, 0, 2.3, 0.1, 1.3, 'timber');
      for (let i = 0; i < 10; i++) for (const z of [-0.6, 0.6]) s.box(-1.08 + i * 0.24, 0.22, z, i % 9 ? 0.04 : 0.1, 1.28, i % 9 ? 0.04 : 0.1, i % 9 ? 'cartIron' : 'timber');
      for (const x of [-1.08, 1.08]) for (let i = 1; i < 5; i++) s.box(x, 0.22, -0.6 + i * 0.24, 0.04, 1.28, 0.04, 'cartIron');
      s.box(0, 0.22, 0, 2, 0.05, 1, 'hay');
    },
  });
})(window.Rome);
