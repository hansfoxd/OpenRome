/** Shapes of props (world/propkit.js): furniture, garden and farm, building work, carts. */
(function (Rome) {
  'use strict';

  /** Four turned legs of a couch or a bed. */
  const turned = (s, w, d, h, key) => { for (const x of [-1, 1]) for (const z of [-1, 1]) s.turn((x * w) / 2, 0, (z * d) / 2, [[0.035, 0], [0.06, h * 0.25], [0.03, h * 0.45], [0.065, h * 0.7], [0.045, h]], 6, key); };
  /** A lion-footed leg bent outwards, from the ground at `foot` to `top`. */
  const bent = (s, foot, top, t, key) => { const m = foot.map((v, i) => v + (top[i] - v) * 0.55); m[0] *= 0.8; m[2] *= 0.8; s.bar(foot, m, t, key); s.bar(m, top, t * 0.85, key); };
  const ring = (n, fn, off) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (off || 0); fn(Math.cos(a), Math.sin(a), i); } };

  Rome.propkit.shapes({
    // ---------------------------------------------------------------- furniture
    couch(s) {
      turned(s, 1.9, 0.75, 0.36, 'bronze'); s.box(0, 0.36, 0, 2.1, 0.1, 0.9, 'timber');
      s.box(0, 0.46, 0, 2, 0.14, 0.82, 'woolRed'); s.loft([[-0.38, 0.68, 0.12, 0.1], [0.38, 0.68, 0.12, 0.1]], 7, 'woolOchre', -0.82);
      s.bar([-1.02, 0.46, 0], [-1.12, 0.92, 0], [0.86, 0.06], 'timber');
    },
    dining_couch(s) {
      s.box(0, 0, 0, 2.4, 0.4, 1.3, 'stucco_white'); s.box(0, 0.4, 0.02, 2.3, 0.13, 1.24, 'woolBlue');
      for (const x of [-0.75, 0, 0.75]) s.loft([[-0.55, 0.61, 0.24, 0.09], [-0.25, 0.61, 0.24, 0.09]], 7, 'woolOchre', x);
      s.box(0, 0.4, -0.7, 2.4, 0.06, 0.16, 'travertine');
    },
    bed(s) {
      turned(s, 1.95, 0.95, 0.4, 'timber'); s.box(0, 0.4, 0, 2.1, 0.1, 1.1, 'timber'); s.box(0, 0.5, 0, 2, 0.16, 1.02, 'woolUndyed');
      s.box(0.28, 0.655, 0, 1.42, 0.03, 1.06, 'woolGreen'); s.box(-0.78, 0.66, 0, 0.36, 0.12, 0.8, 'woolWhite'); s.box(-1.04, 0.4, 0, 0.06, 0.6, 1.1, 'timber');
    },
    cradle(s) {
      s.tub(0, 0.14, 0, 0.85, 0.3, 0.45, 0.03, 'wood_weathered', 'woolWhite', 0.6);
      for (const x of [-0.33, 0.33]) { s.bar([x, 0.05, -0.02], [x, 0.12, -0.3], 0.05, 'timber'); s.bar([x, 0.05, 0.02], [x, 0.12, 0.3], 0.05, 'timber'); s.box(x, 0.04, 0, 0.05, 0.11, 0.3, 'timber'); }
    },
    chair(s) {
      s.box(0, 0.44, 0, 0.5, 0.05, 0.48, 'wood_weathered');
      for (const x of [-0.21, 0.21]) { bent(s, [x * 1.15, 0, -0.3], [x, 0.44, -0.2], 0.055, 'timber'); bent(s, [x * 1.15, 0, 0.34], [x, 0.44, 0.2], 0.055, 'timber'); s.bar([x, 0.46, 0.22], [x, 1, 0.38], 0.05, 'timber'); }
      s.box(0, 0.78, 0.35, 0.5, 0.24, 0.035, 'wood_weathered'); s.box(0, 0.49, -0.01, 0.42, 0.05, 0.4, 'woolRed');
    },
    high_chair(s) {
      s.box(0, 0, 0, 0.72, 0.46, 0.62, 'timber'); for (const x of [-0.33, 0.33]) s.box(x, 0.46, 0, 0.07, 0.26, 0.62, 'timber');
      s.box(0, 0.46, 0.28, 0.6, 0.85, 0.07, 'timber'); s.turn(0, 1.29, 0.28, [[0.09, 0], [0.12, 0.05], [0, 0.18]], 6, 'bronze'); s.box(0, 0.46, -0.03, 0.58, 0.07, 0.54, 'tunicPurple'); s.box(0, 0, -0.45, 0.55, 0.14, 0.26, 'timber');
    },
    curule_seat(s) {
      for (const z of [-0.2, 0.2]) for (const a of [-1, 1]) { s.bar([a * 0.28, 0, z], [a * 0.03, 0.24, z + a * 0.012], 0.055, 'plaster_cream'); s.bar([a * 0.03, 0.24, z + a * 0.012], [-a * 0.26, 0.5, z], 0.05, 'plaster_cream'); }
      s.box(0, 0.5, 0, 0.62, 0.04, 0.5, 'bronze'); s.box(0, 0.54, 0, 0.54, 0.08, 0.44, 'tunicPurple');
    },
    round_table(s) {
      ring(3, (c, n) => bent(s, [c * 0.36, 0, n * 0.36], [c * 0.25, 0.68, n * 0.25], 0.055, 'bronze_dark'), 0.5);
      s.turn(0, 0.68, 0, [[0.42, 0], [0.44, 0.03], [0.4, 0.05]], 14, 'timber'); s.turn(-0.1, 0.73, 0.05, [[0.06, 0], [0.13, 0.05], [0.1, 0.05], [0.05, 0.02]], 8, 'painted_red_faded'); s.turn(0.17, 0.73, -0.1, [[0.03, 0], [0.05, 0.09], [0.04, 0.09]], 6, 'bronze');
    },
    marble_table(s) {
      for (const x of [-0.5, 0.5]) { s.box(x, 0, 0, 0.16, 0.12, 0.6, 'marble'); s.box(x, 0.12, 0, 0.1, 0.6, 0.46, 'marble'); for (const z of [-0.26, 0.26]) s.turn(x, 0.1, z, [[0.09, 0], [0.05, 0.16], [0.09, 0.48], [0.05, 0.62]], 6, 'marble'); }
      s.box(0, 0.72, 0, 1.5, 0.08, 0.72, 'marble'); s.turn(0.2, 0.8, 0, [[0.09, 0], [0.18, 0.12], [0.1, 0.3], [0.14, 0.36], [0.11, 0.36], [0.08, 0.28]], 9, 'bronze');
    },
    chest(s) {
      s.box(0, 0.08, 0, 1.1, 0.55, 0.6, 'timber'); s.box(0, 0.63, 0, 1.16, 0.12, 0.66, 'timber');
      for (const x of [-0.42, 0, 0.42]) { s.box(x, 0.07, 0, 0.07, 0.57, 0.625, 'cartIron'); s.box(x, 0.625, 0, 0.07, 0.137, 0.685, 'cartIron'); }
      for (const x of [-0.48, 0.48]) for (const z of [-0.24, 0.24]) s.box(x, 0, z, 0.12, 0.08, 0.12, 'bronze_dark'); s.box(0, 0.44, -0.33, 0.18, 0.2, 0.04, 'bronze');
    },
    cupboard(s) {
      s.box(0, 0.08, 0.02, 1.15, 1.75, 0.46, 'timber'); s.box(0, 0, 0.02, 1.2, 0.08, 0.5, 'wood_weathered'); s.box(0, 1.83, 0, 1.3, 0.1, 0.58, 'wood_weathered');
      for (const x of [-0.27, 0.27]) for (const y of [0.18, 1.02]) s.box(x, y, -0.22, 0.48, 0.74, 0.03, 'wood_weathered'); for (const y of [0.52, 1.38]) for (const x of [-0.06, 0.06]) s.turn(x, y, -0.255, [[0.02, 0], [0.025, 0.04]], 5, 'bronze');
    },
    scroll_box(s) {
      s.turn(0, 0, 0, [[0.19, 0], [0.19, 0.3], [0.17, 0.3], [0.17, 0.24]], 9, ['timber', 'timber', 'timber', 'shadow']); ring(5, (c, n) => s.turn(c * 0.09, 0.2, n * 0.09, [[0.036, 0], [0.036, 0.2]], 5, 'plaster_cream')); s.turn(0, 0.2, 0, [[0.036, 0], [0.036, 0.23]], 5, 'plaster_cream');
      s.turn(0.4, 0, 0.05, [[0.2, 0], [0.2, 0.05]], 9, 'timber');
    },
    scroll_shelf(s) {
      for (const x of [-0.8, 0.8]) s.box(x, 0, 0, 0.06, 2, 0.4, 'timber'); s.box(0, 0, 0.19, 1.54, 2, 0.03, 'timber');
      for (let i = 0; i < 5; i++) s.box(0, 0.12 + i * 0.46, 0, 1.54, 0.04, 0.36, 'wood_weathered'); for (const x of [-0.26, 0.26]) s.box(x, 0.16, 0, 0.03, 1.8, 0.34, 'wood_weathered');
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - ((i + k) % 3 === 2 ? 1 : 0); j++) { const x = -0.65 + k * 0.52 + j * 0.13; s.loft([[-0.17, 0.215 + i * 0.46, 0.05, 0.05], [0.15, 0.215 + i * 0.46, 0.05, 0.05]], 5, j % 2 ? 'cloth' : 'plaster_cream', x); }
    },
    basin_stand(s) { ring(3, (c, n) => bent(s, [c * 0.27, 0, n * 0.27], [c * 0.17, 0.75, n * 0.17], 0.045, 'bronze_dark'), 0.5); s.turn(0, 0.72, 0, [[0.08, 0], [0.24, 0.1], [0.28, 0.17], [0.25, 0.17], [0.2, 0.11]], 10, ['bronze', 'bronze', 'bronze', 'bronze_dark', 'water']); },
    marble_vase(s) {
      s.box(0, 0, 0, 0.62, 0.3, 0.62, 'marble'); s.turn(0, 0.3, 0, [[0.24, 0], [0.1, 0.12], [0.12, 0.2], [0.42, 0.5], [0.38, 0.85], [0.52, 1.08], [0.46, 1.08], [0.34, 0.9]], 12, 'marble');
      for (const a of [-1, 1]) { s.bar([a * 0.4, 0.85, 0], [a * 0.56, 1.02, 0], 0.07, 'marble'); s.bar([a * 0.56, 1, 0], [a * 0.45, 1.22, 0], 0.07, 'marble'); }
    },
    curtain(s) {
      for (const x of [-0.95, 0.95]) { s.box(x, 0, 0, 0.08, 2.3, 0.08, 'timber'); s.box(x, 0, 0, 0.1, 0.07, 0.6, 'timber'); } s.turn(-1.05, 2.26, 0, [[0.035, 0], [0.035, 2.1]], 6, 'bronze', 'x', 0);
      for (let i = 0; i < 8; i++) s.box(-0.77 + i * 0.22, 0.12, (i % 2) * 0.06 - 0.03, 0.225, 2.1, 0.05, i % 2 ? 'woolRed' : 'painted_red_faded');
    },
    bird_cage(s) {
      s.box(0, 0.7, 0, 0.42, 0.04, 0.42, 'timber'); s.legs(0.32, 0.32, 0.7, 0.04, 'timber', 0.08);
      ring(10, (c, n) => { s.bar([c * 0.18, 0.74, n * 0.18], [c * 0.18, 1.02, n * 0.18], 0.014, 'hay'); s.bar([c * 0.18, 1.02, n * 0.18], [0, 1.2, 0], 0.014, 'hay'); });
      s.loft([[-0.07, 0.9, 0.025, 0.03], [0, 0.87, 0.04, 0.045], [0.13, 0.84, 0.012, 0.012]], 5, 'woolGreen'); s.bar([-0.17, 0.82, 0], [0.17, 0.82, 0], 0.014, 'timber');
    },
    school_bench(s) { for (const z of [-0.5, 0.35]) { s.box(0, 0.38, z, 1.9, 0.05, 0.28, 'wood_weathered'); for (const x of [-0.75, 0.75]) s.box(x, 0, z, 0.06, 0.38, 0.22, 'timber'); } for (const [x, z] of [[-0.5, -0.5], [0.4, -0.5], [0, 0.35]]) { s.box(x, 0.43, z, 0.24, 0.018, 0.17, 'timber'); s.box(x, 0.448, z, 0.19, 0.005, 0.12, 'leatherDark'); } },

    // ---------------------------------------------------------------- garden and farm
    marble_basin(s) { s.turn(0, 0, 0, [[0.3, 0], [0.28, 0.1], [0.13, 0.2], [0.11, 0.6], [0.2, 0.7], [0.62, 0.86], [0.66, 0.94], [0.58, 0.94], [0.45, 0.86]], 14, ['marble', 'marble', 'marble', 'marble', 'marble', 'marble', 'marble', 'marble', 'water']); },
    herm(s) { s.box(0, 0, 0, 0.4, 0.12, 0.34, 'marble'); s.box(0, 0.12, 0, 0.27, 1.2, 0.22, 'marble'); for (const x of [-0.18, 0.18]) s.box(x, 1.12, 0, 0.1, 0.1, 0.12, 'marble'); s.turn(0, 1.3, 0, [[0.1, 0], [0.12, 0.1], [0.135, 0.22], [0.09, 0.32], [0.02, 0.36]], 8, 'marble'); s.box(0, 1.34, -0.1, 0.13, 0.14, 0.09, 'marble'); },
    sundial(s) {
      s.box(0, 0, 0, 0.55, 0.12, 0.55, 'travertine'); s.box(0, 0.12, 0, 0.36, 0.85, 0.36, 'travertine');
      const c = [0, 1.3, -0.24], at = (i, k) => { const a = Math.PI + (i / 6) * Math.PI, b = (k / 3) * (Math.PI / 2); return [Math.cos(a) * 0.23 * Math.cos(b), 1.3 + Math.sin(a) * 0.23 * Math.cos(b), -0.24 + 0.23 * Math.sin(b)]; };
      s.box(0, 0.97, 0.03, 0.56, 0.08, 0.5, 'marble'); for (const x of [-0.25, 0.25]) s.box(x, 1.05, 0.03, 0.06, 0.28, 0.5, 'marble'); s.box(0, 1.05, 0.15, 0.44, 0.28, 0.26, 'marble');
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) s.face([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], [0, 0, 5], 'marble'); s.bar([0, 1.325, 0.06], [0, 1.325, -0.22], 0.02, 'bronze'); void c;
    },
    potted_laurel(s) { s.turn(0, 0, 0, [[0.2, 0], [0.29, 0.38], [0.32, 0.4], [0.32, 0.46], [0.26, 0.46], [0.26, 0.42]], 9, ['terracotta', 'terracotta', 'terracotta', 'terracotta', 'field_plough']); s.bar([0, 0.4, 0], [0, 1, 0], 0.05, 'bark'); s.turn(0, 0.9, 0, [[0.18, 0], [0.4, 0.28], [0.36, 0.6], [0.12, 0.85], [0, 0.9]], 8, 'foliage_laurel'); },
    citron_pot(s) { s.turn(0, 0, 0, [[0.22, 0], [0.31, 0.36], [0.34, 0.38], [0.34, 0.45], [0.28, 0.45], [0.28, 0.41]], 9, ['terracotta', 'terracotta', 'terracotta', 'terracotta', 'field_plough']); s.bar([0, 0.4, 0], [0.03, 1.15, 0], 0.055, 'bark'); s.turn(0.02, 1.05, 0, [[0.2, 0], [0.48, 0.24], [0.44, 0.55], [0.14, 0.78], [0, 0.8]], 8, 'foliage_shrub'); ring(6, (c, n, i) => s.turn(0.02 + c * 0.46, 1.2 + (i % 3) * 0.13, n * 0.46, [[0.03, 0], [0.055, 0.06], [0.01, 0.13]], 5, 'tunicOchre')); },
    flower_pots(s) { [[-0.42, 0, 'tunicPurple'], [0, 0.12, 'woolWhite'], [0.4, -0.04, 'painted_red']].forEach(([x, z, k]) => { s.turn(x, 0, z, [[0.1, 0], [0.16, 0.22], [0.13, 0.22], [0.13, 0.19]], 8, ['terracotta', 'terracotta', 'field_plough']); s.turn(x, 0.19, z, [[0.07, 0], [0.18, 0.15], [0.08, 0.28], [0, 0.3]], 6, 'foliage_shrub'); ring(6, (c, n, i) => s.box(x + c * 0.14, 0.32 + (i % 3) * 0.07, z + n * 0.14, 0.055, 0.055, 0.055, k)); }); },
    rose_bed(s) { s.tub(0, 0, 0, 2.2, 0.2, 0.9, 0.08, 'tufa', 'field_plough', 0.8); for (let i = 0; i < 6; i++) { const x = -0.8 + (i % 3) * 0.8, z = i < 3 ? -0.2 : 0.2; s.turn(x, 0.14, z, [[0.1, 0], [0.27, 0.25], [0.2, 0.5], [0, 0.6]], 6, 'foliage_shrub'); ring(5, (c, n, k) => s.box(x + c * 0.22, 0.4 + (k % 3) * 0.12, z + n * 0.2, 0.08, 0.07, 0.08, (i + k) % 4 ? 'painted_red' : 'woolWhite'), i); } },
    trellis(s) { for (let i = 0; i < 5; i++) s.box(-1 + i * 0.5, -0.3, 0, 0.05, 1.9, 0.05, 'timber'); for (const y of [0.35, 0.9, 1.45]) s.box(0, y, 0, 2.1, 0.04, 0.04, 'hay'); for (let i = 0; i < 9; i++) s.turn(-0.95 + ((i * 0.37) % 1.9), 0.15 + ((i * 0.53) % 1.1), (i % 2) * 0.1 - 0.05, [[0.05, 0], [0.2, 0.14], [0.14, 0.32], [0, 0.4]], 5, i % 3 ? 'foliage' : 'foliage_shrub'); },
    vines(s) { for (const x of [-1.5, -0.5, 0.5, 1.5]) { s.box(x, -0.3, 0, 0.05, 1.8, 0.05, 'timber'); s.bar([x + 0.06, 0, 0.04], [x, 0.7, 0.02], 0.05, 'bark'); s.turn(x, 0.6, 0, [[0.1, 0], [0.32, 0.25], [0.26, 0.65], [0, 0.85]], 6, 'foliage'); s.turn(x + 0.15, 0.62, -0.25, [[0, 0], [0.06, 0.1], [0.05, 0.18]], 5, 'tunicPurple'); } s.box(0, 1.2, 0.03, 3.2, 0.035, 0.035, 'hay'); },
    beehives(s) { s.box(0, 0.42, 0, 1.9, 0.06, 0.8, 'wood_weathered'); for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) s.box(x, 0, z, 0.09, 0.42, 0.09, 'timber'); for (const x of [-0.6, 0, 0.6]) { s.loft([[-0.42, 0.65, 0.17, 0.17], [-0.3, 0.68, 0.2, 0.2], [0.42, 0.68, 0.2, 0.2]], 8, 'hay', x); s.box(x, 0.58, -0.425, 0.08, 0.03, 0.02, 'shadow'); for (const z of [-0.15, 0.2]) s.loft([[z, 0.68, 0.212, 0.212], [z + 0.05, 0.68, 0.212, 0.212]], 8, 'hemp', x); } },
    plough(s) { s.bar([0, 0.1, -0.5], [0, 0.1, 0.55], [0.14, 0.12], 'timber'); s.bar([0, 0.09, -0.48], [0, 0.03, -0.82], [0.13, 0.08], 'cartIron'); s.bar([0, 0.12, 0.45], [0, 0.95, 0.95], 0.07, 'timber'); s.bar([0, 0.93, 0.93], [0.16, 0.95, 0.95], 0.05, 'timber'); s.bar([0, 0.14, 0.15], [0, 0.6, -0.55], 0.1, 'timber'); s.bar([0, 0.58, -0.5], [0, 0.72, -2.7], 0.09, 'timber'); s.box(0, 0.74, -2.62, 1.4, 0.1, 0.12, 'wood_weathered'); for (const x of [-0.45, 0.45]) for (const a of [-0.13, 0.13]) s.box(x + a, 0.42, -2.62, 0.04, 0.34, 0.05, 'timber'); },
    farm_tools(s) { s.box(0, 0.9, 0.12, 1.4, 0.06, 0.06, 'timber'); for (const x of [-0.65, 0.65]) s.box(x, 0, 0.12, 0.07, 0.95, 0.07, 'timber'); const t = (x, h, fn) => { s.bar([x, 0.05, -0.3], [x * 1.05, h, 0.17], 0.04, 'wood_weathered'); fn(x * 1.05, h); }; t(-0.45, 1.6, (x, y) => { s.box(x, y, 0.17, 0.42, 0.045, 0.05, 'timber'); for (let i = 0; i < 6; i++) s.box(x - 0.18 + i * 0.072, y - 0.09, 0.12, 0.02, 0.1, 0.02, 'timber'); }); t(-0.12, 1.45, (x, y) => s.box(x, y - 0.03, 0.05, 0.2, 0.03, 0.28, 'armourIron')); t(0.18, 1.7, (x, y) => { for (const a of [-0.1, 0, 0.1]) s.box(x + a, y + 0.02, 0.18, 0.02, 0.3, 0.02, 'armourIron'); s.box(x, y, 0.18, 0.24, 0.03, 0.03, 'armourIron'); }); t(0.45, 1.35, (x, y) => { s.box(x, y, 0.18, 0.2, 0.28, 0.03, 'armourIron'); }); },
    hurdle(s) { for (let i = 0; i < 7; i++) s.box(-1.05 + i * 0.35, -0.25, 0, 0.05, 1.4, 0.05, 'timber'); for (let k = 0; k < 8; k++) s.box(0, 0.12 + k * 0.125, k % 2 ? 0.035 : -0.035, 2.2, 0.08, 0.03, k % 3 ? 'hay' : 'wood_weathered'); },
    dry_wall(s) { s.box(0, -0.2, 0, 3, 0.75, 0.55, 'tufa'); s.box(0, 0.55, 0, 3, 0.35, 0.44, 'tufa'); for (let i = 0; i < 6; i++) s.box(-1.25 + i * 0.5, 0.9, 0, 0.47, 0.12 + (i % 3) * 0.03, 0.46, i % 2 ? 'tufa' : 'travertine'); },
    sheaves(s) { for (const [x, z] of [[-0.25, -0.15], [0.25, -0.12], [0, 0.22], [-0.05, 0.02]]) s.turn(x, 0, z, [[0.2, 0], [0.1, 0.5], [0.12, 0.6], [0.24, 1.05], [0.1, 1.15]], 7, ['hay', 'hemp', 'hay', 'hay']); },
    manger(s) { s.legs(1.5, 0.3, 0.45, 0.08, 'timber', 0.08); s.tub(0, 0.45, 0, 1.8, 0.3, 0.55, 0.04, 'wood_weathered', 'hay', 0.9); s.turn(-0.3, 0.7, 0, [[0.25, 0], [0.12, 0.13], [0, 0.17]], 6, 'hay'); s.turn(0.4, 0.7, 0.02, [[0.25, 0], [0, 0.14]], 6, 'hay'); },
    grape_vat(s) { s.tub(0, 0, 0, 2.6, 0.75, 2, 0.24, 'tufa', 'tunicPurple', 0.6); s.box(0, 0.3, -1.12, 0.2, 0.1, 0.4, 'travertine'); s.turn(0, 0, -1.55, [[0.3, 0], [0.36, 0.26], [0.32, 0.26], [0.28, 0.2]], 10, ['terracotta', 'terracotta', 'terracotta', 'tunicPurple']); for (const x of [-1.1, 1.1]) s.box(x, 0.75, 0.86, 0.1, 1.2, 0.1, 'timber'); s.box(0, 1.8, 0.86, 2.4, 0.08, 0.08, 'timber'); s.basket(1.7, 0, -0.5, 0.3, 0.42); s.heap(1.7, 0.34, -0.5, 0.2, 6, 0.08, ['tunicPurple', 'foliage']); },
    lever_press(s) {
      for (const x of [-0.4, 0.4]) s.box(x, 0, 2.2, 0.26, 2.6, 0.3, 'timber'); s.box(0, 2.5, 2.2, 1.3, 0.25, 0.4, 'timber');
      s.turn(0, 0, 0.9, [[1.1, 0], [1.1, 0.35], [0.98, 0.35], [0.98, 0.28]], 14, 'travertine'); s.turn(0, 0.28, 0.9, [[0.55, 0], [0.55, 0.8]], 10, 'hemp'); s.box(0, 1.08, 0.9, 1.1, 0.16, 1.1, 'timber');
      s.bar([0, 1.5, 2.35], [0, 1.25, -3.4], [0.32, 0.36], 'timber'); s.box(0, 1.22, 0.9, 0.4, 0.06, 0.4, 'timber');
      for (const x of [-0.5, 0.5]) s.box(x, 0, -2.9, 0.18, 1, 0.24, 'timber'); s.turn(-0.7, 0, -2.9, [[0.13, 0], [0.13, 1.4]], 8, 'wood_weathered', 'x', 0.72); s.bar([0.62, 0.35, -3.2], [0.62, 1.1, -2.6], 0.05, 'timber'); s.bar([0, 1.1, -2.9], [0, 0.82, -2.9], 0.05, 'hemp');
    },
    shadoof(s) { for (const x of [-0.3, 0.3]) s.box(x, -0.4, 0, 0.13, 2.7, 0.13, 'timber'); s.turn(-0.4, 2.2, 0, [[0.05, 0], [0.05, 0.8]], 6, 'timber', 'x', 0); s.bar([0, 1.75, 1.7], [0, 3.1, -2.6], 0.12, 'timber'); s.box(0, 1.5, 1.6, 0.4, 0.4, 0.4, 'tufa'); s.bar([0, 3.08, -2.55], [0, 0.7, -2.55], 0.025, 'hemp'); s.turn(0, 0.36, -2.55, [[0.13, 0], [0.18, 0.32], [0.15, 0.32], [0.13, 0.24]], 8, ['wood_weathered', 'wood_weathered', 'wood_weathered', 'water']); },
    dovecote(s) { s.box(0, -0.3, 0, 0.2, 2.5, 0.2, 'timber'); s.box(0, 2.2, 0, 1.2, 0.08, 1.2, 'wood_weathered'); s.turn(0, 2.28, 0, [[0.5, 0], [0.5, 0.75]], 8, 'daub'); s.turn(0, 3, 0, [[0.68, 0], [0, 0.55]], 8, 'tile_weathered'); ring(8, (c, n) => s.box(c * 0.462, 2.5, n * 0.462, 0.13, 0.16, 0.13, 'shadow'), Math.PI / 8 + Math.PI / 8); for (const a of [-1, 1]) s.bar([a * 0.05, 1.5, 0], [a * 0.5, 2.2, 0], 0.09, 'timber'); },
    garden_seat(s) { const n = 7, at = (i, r) => { const a = Math.PI * (i / n); return [Math.cos(a) * r, Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { const quad = (r0, r1, y0, y1) => { const [a, b, c, d] = [at(i, r0), at(i + 1, r0), at(i + 1, r1), at(i, r1)]; s.hexa([[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0, c[1]], [d[0], y0, d[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], 'tufa'); }; quad(1.25, 1.75, 0, 0.45); quad(1.75, 1.95, 0, 0.95); } for (const x of [-1, 1]) s.box(x * 1.6, 0, -0.1, 0.72, 0.6, 0.2, 'travertine'); },

    // ---------------------------------------------------------------- building work
    brick_stack(s) { for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) s.box(r % 2 ? 0 : -0.62 + i * 0.62, r * 0.18, r % 2 ? -0.31 + i * 0.31 : 0, r % 2 ? 1.86 : 0.61, 0.178, r % 2 ? 0.3 : 0.92, (r + i) % 3 ? 'brick' : 'brick_pale'); for (const [x, z, a] of [[1.15, -0.2, 0.4], [1.2, 0.25, 1.1]]) s.box(x, 0, z, 0.44, 0.05, 0.44, 'brick', a); },
    tile_stack(s) { for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) s.box(-0.72 + i * 0.48, 0, -0.32 + k * 0.62, 0.44, 0.42 + ((i + k) % 3) * 0.12, 0.58, (i + k) % 2 ? 'terracotta' : 'tile_weathered'); for (let i = 0; i < 5; i++) s.turn(1.1, i * 0.1, -0.55, [[0.13, 0], [0.13, 0.09]], 6, 'terracotta'); },
    lime_pit(s) { s.tub(0, -0.05, 0, 2.4, 0.35, 1.7, 0.14, 'wood_weathered', 'stucco_white', 0.7); s.bar([0.3, 0.2, 0.2], [1.3, 1.4, 0.9], 0.045, 'timber'); s.box(0.27, 0.16, 0.17, 0.3, 0.14, 0.04, 'timber'); s.turn(-1.6, 0, 0.2, [[0.45, 0], [0.25, 0.25], [0, 0.35]], 8, 'stucco_white'); },
    sand_heap(s) { s.turn(0, 0, 0, [[1.4, 0], [0.9, 0.42], [0.25, 0.85], [0, 0.9]], 11, 'sand'); s.bar([0.5, 0.35, -0.5], [0.95, 1.4, -0.9], 0.045, 'timber'); s.bar([0.52, 0.42, -0.52], [0.38, 0.1, -0.4], [0.25, 0.03], 'armourIron'); },
    hods(s) { for (const [x, z] of [[-0.3, 0], [0.32, 0.1]]) { s.basket(x, 0, z, 0.24, 0.26); s.turn(x, 0.2, z, [[0.18, 0], [0, 0.1]], 7, x < 0 ? 'stucco_white' : 'sand'); } s.bar([0.75, 0, 0.1], [0.6, 1.5, 0.3], 0.045, 'timber'); s.box(0.6, 1.42, 0.3, 0.3, 0.3, 0.28, 'wood_weathered'); },
    work_platform(s) { for (const x of [-1.4, 1.4]) for (const z of [-0.5, 0.5]) { s.bar([x * 1.08, 0, z * 1.25], [x, 1.9, z], 0.1, 'timber'); } for (const x of [-1.4, 1.4]) { s.box(x, 1.84, 0, 0.12, 0.1, 1.2, 'timber'); s.bar([x * 1.04, 0.8, -0.58], [x * 1.04, 0.85, 0.58], 0.07, 'timber'); } for (const z of [-0.36, 0, 0.36]) s.box(0, 1.94, z, 3.2, 0.05, 0.33, 'wood_weathered'); for (const z of [-1, 1]) s.bar([-1.42, 0.5, z * 0.58], [1.42, 1.7, z * 0.53], 0.06, 'timber'); },
    arch_centring(s) { const n = 8, R = 1.5, at = (i, r) => { const a = Math.PI * (i / n); return [Math.cos(a) * r, 1.4 + Math.sin(a) * r]; }; for (const z of [-0.5, 0.5]) { for (let i = 0; i < n; i++) { const p = at(i, R - 0.1), q = at(i + 1, R - 0.1); s.bar([p[0], p[1], z], [q[0], q[1], z], [0.12, 0.2], 'timber'); } s.bar([-R, 1.4, z], [R, 1.4, z], 0.16, 'timber'); s.bar([0, 1.4, z], [0, 2.8, z], 0.12, 'timber'); for (const a of [-1, 1]) { s.bar([0, 1.5, z], [a * 0.98, 2.38, z], 0.1, 'timber'); s.box(a * 1.36, 0, z, 0.16, 1.4, 0.16, 'timber'); } } for (let i = 0; i < 14; i++) { const a = Math.PI * ((i + 0.5) / 14), p = [Math.cos(a) * (R + 0.03), 1.4 + Math.sin(a) * (R + 0.03)]; s.bar([p[0], p[1], -0.65], [p[0], p[1], 0.65], 0.1, 'wood_weathered'); } },
    capital(s) { s.box(0, 0, 0, 1, 0.08, 1, 'timber'); s.turn(0, 0.08, 0, [[0.36, 0], [0.36, 0.1], [0.48, 0.34], [0.36, 0.36], [0.55, 0.66], [0.4, 0.68]], 12, 'marble'); s.box(0, 0.74, 0, 1.05, 0.12, 1.05, 'marble'); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * 0.42, 0.58, z * 0.42, 0.17, 0.2, 0.17, 'marble', 0.785); },
    column_base(s) { s.box(0, 0, 0, 1.3, 0.2, 1.3, 'marble'); s.turn(0, 0.2, 0, [[0.6, 0], [0.64, 0.1], [0.58, 0.2], [0.5, 0.26], [0.55, 0.34], [0.55, 0.42], [0.48, 0.45]], 14, 'marble'); },
    stone_sledge(s) { for (const x of [-0.6, 0.6]) { s.bar([x, 0.1, -1.6], [x, 0.1, 1.5], [0.18, 0.2], 'timber'); s.bar([x, 0.12, -1.55], [x, 0.4, -2.05], [0.17, 0.17], 'timber'); } for (const z of [-1, 0, 1]) s.box(0, 0.2, z, 1.5, 0.12, 0.2, 'timber'); s.box(0, 0.32, 0, 1.2, 0.85, 2.1, 'travertine'); for (const z of [-0.6, 0.6]) s.box(0, 0.3, z, 1.24, 0.885, 0.05, 'hemp'); for (const x of [-0.5, 0.5]) s.bar([x, 0.32, -2], [x * 0.3, 0.04, -3.6], 0.045, 'hemp'); },
    windlass(s) { for (const x of [-0.8, 0.8]) { for (const z of [-1, 1]) s.bar([x, 0, z * 0.55], [x, 1.25, -z * 0.04], 0.12, 'timber'); s.box(x, 0, 0, 0.14, 0.12, 1.5, 'timber'); } s.turn(-1.05, 1.02, 0, [[0.13, 0], [0.13, 2.1]], 8, 'wood_weathered', 'x', 0); for (const x of [-1.08, 1.08]) { s.bar([x, 0.4, 0], [x, 1.65, 0], 0.055, 'timber'); s.bar([x, 1.02, -0.62], [x, 1.02, 0.62], 0.055, 'timber'); } s.turn(-0.3, 1.02, 0, [[0.18, 0], [0.18, 0.6]], 9, 'hemp', 'x', 0); s.bar([0.1, 0.86, 0], [0.1, 0, -1.6], 0.04, 'hemp'); },
    groma(s) { s.bar([0, 0, 0], [0, 1.7, 0], 0.045, 'timber'); s.turn(0, 0, 0, [[0.05, 0], [0.02, 0.2]], 5, 'cartIron'); s.bar([0, 1.7, 0], [0.24, 1.74, 0], 0.03, 'bronze'); for (const [a, b] of [[0.45, 0], [0, 0.45]]) s.bar([0.24 - a, 1.77 + a * 0.01, -b], [0.24 + a, 1.77 + a * 0.01, b], 0.04, 'bronze'); for (const [a, b] of [[0.43, 0], [-0.43, 0], [0, 0.43], [0, -0.43]]) { s.bar([0.24 + a, 1.76, b], [0.24 + a, 1.05, b], 0.008, 'hemp'); s.turn(0.24 + a, 0.95, b, [[0, 0], [0.03, 0.07], [0.01, 0.11]], 5, 'bronze'); } },
    stone_saw(s) { s.box(0, 0, 0, 1.6, 0.7, 0.9, 'marble_cipollino'); for (const x of [-1.15, 1.15]) for (const z of [-0.5, 0.5]) s.box(x, 0, z, 0.1, 1.9, 0.1, 'timber'); for (const x of [-1.15, 1.15]) s.box(x, 1.85, 0, 0.12, 0.1, 1.2, 'timber'); for (const x of [-0.95, 0.95]) s.box(x, 0.55, 0.12, 0.08, 1.1, 0.06, 'wood_weathered'); s.box(0, 1.05, 0.12, 1.9, 0.07, 0.05, 'wood_weathered'); s.box(0, 0.6, 0.12, 1.86, 0.12, 0.014, 'armourIron'); s.box(0, 1.6, 0.12, 1.94, 0.03, 0.03, 'hemp'); s.turn(0.5, 0.7, -0.2, [[0.2, 0], [0, 0.09]], 7, 'sand'); },
    wrapped_statue(s) { s.box(0, 0, 0, 1, 0.14, 1, 'timber'); s.turn(0, 0.14, 0, [[0.42, 0], [0.38, 0.6], [0.3, 1.2], [0.33, 1.55], [0.17, 1.72], [0.16, 1.95], [0.05, 2.05]], 8, 'cloth'); for (const y of [0.5, 1.1, 1.6]) s.turn(0, y, 0, [[y > 1.5 ? 0.35 : 0.41, 0], [y > 1.5 ? 0.34 : 0.4, 0.05]], 8, 'hemp'); for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) s.bar([x, 0.14, z], [x * 0.55, 1.35, z * 0.55], 0.07, 'timber'); },

    // ---------------------------------------------------------------- carts
    carriage(s) {
      for (const z of [-0.95, 0.95]) { for (const x of [-0.78, 0.78]) s.wheel(x, 0.5, z, 0.5, 'timber', 'cartIron'); s.bar([-0.8, 0.5, z], [0.8, 0.5, z], 0.09, 'timber'); }
      s.box(0, 0.68, 0, 1.25, 0.1, 2.5, 'timber'); s.box(0, 0.78, 0.15, 1.2, 0.55, 2.1, 'woolGreen'); s.box(0, 0.78, -1.05, 1.15, 0.35, 0.3, 'timber');
      for (const x of [-0.56, 0.56]) for (const z of [-0.85, 0.15, 1.15]) s.box(x, 1.33, z, 0.07, 0.75, 0.07, 'bronze'); s.box(0, 2.08, 0.15, 1.34, 0.07, 2.24, 'timber'); s.box(0, 2.15, 0.15, 1, 0.12, 1.9, 'leatherDark');
      for (const x of [-0.545, 0.545]) for (const z of [-0.68, 0.32, 0.98]) s.box(x, 1.33, z, 0.03, 0.74, 0.26, 'woolRed'); s.bar([0, 0.55, -1.2], [0, 0.75, -3.4], 0.09, 'timber'); s.box(0, 0.8, -3.3, 1.5, 0.08, 0.1, 'timber');
    },
    racing_chariot(s) {
      for (const x of [-0.62, 0.62]) s.wheel(x, 0.34, 0.1, 0.34, 'timber', 'cartIron'); s.bar([-0.64, 0.34, 0.1], [0.64, 0.34, 0.1], 0.06, 'timber'); s.box(0, 0.38, 0, 0.78, 0.05, 0.75, 'wood_weathered');
      const n = 5, at = (i) => { const a = Math.PI + Math.PI * (i / n); return [Math.cos(a) * 0.4, Math.sin(a) * 0.45 + 0.05]; }; for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); s.hexa([[p[0], 0.42, p[1]], [q[0], 0.42, q[1]], [q[0] * 0.93, 0.42, q[1] * 0.93], [p[0] * 0.93, 0.42, p[1] * 0.93], [p[0], 0.98, p[1]], [q[0], 0.98, q[1]], [q[0] * 0.93, 0.98, q[1] * 0.93], [p[0] * 0.93, 0.98, p[1] * 0.93]], 'factionGreen'); s.bar([p[0], 1, p[1]], [q[0], 1, q[1]], 0.05, 'bronze'); }
      s.bar([0, 0.4, -0.35], [0, 0.85, -2.4], 0.07, 'timber'); s.box(0, 0.87, -2.35, 1.3, 0.07, 0.09, 'timber');
    },
    dung_cart(s) { for (const x of [-0.68, 0.68]) s.turn(x - 0.04, 0, 0.1, [[0.48, 0], [0.48, 0.08]], 10, 'timber', 'x', 0.48); s.bar([-0.75, 0.48, 0.1], [0.75, 0.48, 0.1], 0.09, 'timber'); s.tub(0, 0.56, 0.1, 1.15, 0.5, 1.6, 0.05, 'wood_weathered', 'trampled', 0.95); s.turn(0, 1, 0.1, [[0.45, 0], [0, 0.2]], 7, 'trampled'); for (const x of [-0.4, 0.4]) s.bar([x, 0.58, -0.6], [x, 0.4, -2.2], 0.07, 'timber'); },
  });
})(window.Rome);
