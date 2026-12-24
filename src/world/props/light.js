/** Props: lamps, torches and fires (world/propkit.js). Those that hang are drawn down from their hook at height 0, those on a wall outwards (-Z) from it. */
(function (Rome) {
  'use strict';

  const TAU = Math.PI * 2;
  const ring = (n, fn, from) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (from || 0); fn(Math.cos(a), Math.sin(a), a, i); } };

  /** Three lion's feet bent outwards under a stand, `r` wide and `h` high. */
  const feet = (s, r, h, t, key) => ring(3, (c, n) => {
    s.bar([c * r, t * 0.5, n * r], [c * r * 0.62, h * 0.55, n * r * 0.62], t, key);
    s.bar([c * r * 0.62, h * 0.55, n * r * 0.62], [0, h, 0], t, key);
    s.box(c * r * 1.05, 0, n * r * 1.05, t * 1.8, t * 0.8, t * 1.8, key);
  }, 0.5);

  /** A lantern with its floor at `y`: bronze plates, four posts, panes of horn and a flame. */
  const lantern = (s, x, y, z, k) => {
    s.turn(x, y, z, [[0.085 * k, 0], [0.09 * k, 0.03 * k]], 8, 'bronze_dark');
    ring(4, (c, n) => s.box(x + c * 0.075 * k, y + 0.03 * k, z + n * 0.075 * k, 0.014 * k, 0.17 * k, 0.014 * k, 'bronze'), Math.PI / 4);
    s.turn(x, y + 0.2 * k, z, [[0.09 * k, 0], [0.085 * k, 0.02 * k], [0.03 * k, 0.07 * k], [0.02 * k, 0.09 * k]], 8, 'bronze_dark');
    s.flame(x, y + 0.045 * k, z, 0.028 * k, 0.13 * k);
  };

  /** Crossed logs with fire over them, `r` wide. */
  const logs = (s, y, r, h) => {
    for (let i = 0; i < 4; i++) { const a = i * 0.8 + 0.3, c = Math.cos(a) * r, n = Math.sin(a) * r, up = y + 0.05 * r + (i % 2) * r * 0.22; s.bar([c, up, n], [-c, up + r * 0.12, -n], r * 0.24, i % 2 ? 'timber' : 'bark'); }
    s.turn(0, y, 0, [[r * 0.75, 0], [r * 0.5, r * 0.14]], 8, 'cartIron');
    s.flame(0, y + r * 0.22, 0, r * 0.42, h);
    ring(3, (c, n) => s.flame(c * r * 0.42, y + r * 0.2, n * r * 0.42, r * 0.24, h * 0.55), 0.4);
  };

  Rome.propkit.shapes({
    // ---------------------------------------------------------------- for a table or a ledge
    oil_lamp(s) { s.lamp(0, 0, 0, 0.045, -Math.PI / 2, 'terracotta'); s.bar([0, 0.02, 0.035], [0, 0.045, 0.075], 0.014, 'terracotta'); },
    oil_lamp_bronze(s) {
      s.turn(0, 0, 0, [[0.045, 0], [0.02, 0.03]], 8, 'bronze');
      for (const a of [-0.75, Math.PI + 0.75]) s.lamp(0, 0.025, 0, 0.055, a, 'bronze');
      s.bar([0, 0.06, 0.03], [0, 0.13, 0.07], 0.014, 'bronze'); s.turn(0, 0.12, 0.07, [[0.03, 0], [0.018, 0.03], [0, 0.05]], 6, 'bronze_gilt');
    },
    oil_lamps(s) {
      s.box(0, 0, 0, 0.92, 0.035, 0.18, 'wood_weathered');
      for (let i = 0; i < 5; i++) s.lamp(-0.36 + i * 0.18, 0.035, 0.02, 0.042, -Math.PI / 2, i % 2 ? 'terracotta' : 'brick_old');
    },
    candle(s) {
      feet(s, 0.08, 0.07, 0.016, 'bronze');
      s.turn(0, 0.06, 0, [[0.012, 0], [0.012, 0.03], [0.055, 0.04], [0.06, 0.055], [0.02, 0.05]], 8, 'bronze');
      s.turn(0, 0.11, 0, [[0.019, 0], [0.017, 0.17]], 7, 'woolWhite');
      s.flame(0, 0.285, 0, 0.013, 0.06);
    },
    lantern(s) { lantern(s, 0, 0.01, 0, 1.15); for (const a of [-1, 1]) s.bar([a * 0.09, 0.22, 0], [a * 0.05, 0.41, 0], 0.01, 'bronze_dark'); s.bar([-0.052, 0.41, 0], [0.052, 0.41, 0], 0.014, 'bronze_dark'); },
    brazier_iron(s) {
      s.legs(0.62, 0.4, 0.3, 0.04, 'cartIron', 0.03);
      s.tub(0, 0.26, 0, 0.7, 0.15, 0.46, 0.025, 'cartIron', 'field_plough', 0.7);
      for (const x of [-0.35, 0.35]) for (const z of [-0.23, 0.23]) s.turn(x, 0.41, z, [[0.03, 0], [0.035, 0.03], [0, 0.07]], 5, 'bronze');
      for (const x of [-0.37, 0.37]) s.bar([x, 0.34, -0.08], [x, 0.34, 0.08], 0.022, 'bronze');
      ring(7, (c, n, a, i) => s.flame(c * 0.2, 0.35, n * 0.1, 0.055, 0.05 + (i % 3) * 0.035)); s.flame(0, 0.35, 0, 0.07, 0.12);
    },

    // ---------------------------------------------------------------- stands
    lampstand_tall(s) {
      feet(s, 0.26, 0.2, 0.038, 'bronze');
      s.turn(0, 0.18, 0, [[0.05, 0], [0.024, 0.06], [0.03, 0.75], [0.045, 0.79], [0.024, 0.83], [0.02, 1.52], [0.05, 1.58], [0.13, 1.63], [0.135, 1.655]], 8, 'bronze');
      ring(3, (c, n, a) => s.lamp(0, 1.835, 0, 0.07, a, 'bronze_gilt'), 0.5);
    },
    lampstand_branches(s) {
      s.box(0, 0, 0, 0.42, 0.05, 0.42, 'bronze_dark'); s.box(0, 0.05, 0, 0.34, 0.03, 0.34, 'bronze');
      s.box(0, 0.08, 0, 0.075, 1.24, 0.075, 'bronze'); s.box(0, 1.32, 0, 0.13, 0.05, 0.13, 'bronze_gilt'); s.turn(0, 1.37, 0, [[0.03, 0], [0.045, 0.05], [0, 0.11]], 6, 'bronze_gilt');
      ring(4, (c, n, a) => {
        s.bar([c * 0.04, 1.28, n * 0.04], [c * 0.2, 1.38, n * 0.2], 0.026, 'bronze'); s.bar([c * 0.2, 1.38, n * 0.2], [c * 0.34, 1.33, n * 0.34], 0.024, 'bronze');
        s.bar([c * 0.34, 1.33, n * 0.34], [c * 0.34, 1.1, n * 0.34], 0.01, 'bronze_dark'); s.lamp(c * 0.34, 1.04, n * 0.34, 0.055, a, 'bronze');
      }, Math.PI / 4);
    },
    lampstand_ring(s) {
      feet(s, 0.3, 0.22, 0.042, 'bronze');
      s.turn(0, 0.2, 0, [[0.05, 0], [0.026, 0.07], [0.022, 1.32], [0.05, 1.38], [0.03, 1.42]], 8, 'bronze');
      const R = 0.36, y = 1.58;
      ring(16, (c, n, a) => s.bar([c * R, y, n * R], [Math.cos(a + TAU / 16) * R, y, Math.sin(a + TAU / 16) * R], [0.03, 0.022], 'bronze_gilt'));
      ring(4, (c, n) => { s.bar([c * 0.025, 1.52, n * 0.025], [c * R, y, n * R], 0.02, 'bronze'); });
      ring(8, (c, n, a) => s.lamp(c * R, y + 0.012, n * R, 0.048, a, 'bronze'), 0.2);
      s.turn(0, 1.6, 0, [[0.028, 0], [0.05, 0.08], [0.02, 0.16], [0, 0.24]], 6, 'bronze_gilt');
    },
    lampstand_marble(s) {
      s.box(0, 0, 0, 0.6, 0.1, 0.6, 'marble');
      s.hexa([[-0.25, 0.1, -0.25], [0.25, 0.1, -0.25], [0.25, 0.1, 0.25], [-0.25, 0.1, 0.25], [-0.15, 0.62, -0.15], [0.15, 0.62, -0.15], [0.15, 0.62, 0.15], [-0.15, 0.62, 0.15]], 'marble');
      s.turn(0, 0.62, 0, [[0.2, 0], [0.22, 0.05], [0.09, 0.11], [0.12, 0.3], [0.17, 0.42], [0.08, 0.5], [0.1, 0.74], [0.15, 0.84], [0.07, 0.94], [0.08, 1.12], [0.16, 1.2], [0.3, 1.3], [0.31, 1.35], [0.26, 1.35], [0.2, 1.29]], 12, 'marble');
      s.turn(0, 1.9, 0, [[0.24, 0], [0.18, 0.04]], 10, 'cartIron');
      s.flame(0, 1.94, 0, 0.13, 0.36); ring(3, (c, n) => s.flame(c * 0.13, 1.93, n * 0.13, 0.07, 0.2));
    },

    // ---------------------------------------------------------------- from a ceiling
    hanging_lamp(s) {
      const y = s.chain();
      s.turn(0, y - 0.03, 0, [[0.012, 0], [0.03, 0.015], [0.012, 0.03]], 6, 'bronze');
      ring(3, (c, n) => s.bar([0, y - 0.02, 0], [c * 0.075, y - 0.27, n * 0.075], 0.008, 'bronze_dark'), 0.3);
      for (const a of [0, Math.PI]) s.lamp(0, y - 0.33, 0, 0.09, a, 'bronze');
      s.turn(0, y - 0.35, 0, [[0.01, 0], [0.04, 0.025]], 6, 'bronze');
    },
    hanging_spouts(s) {
      const y = s.chain(), b = y - 0.52;
      ring(4, (c, n) => s.bar([0, y - 0.01, 0], [c * 0.22, b + 0.13, n * 0.22], 0.01, 'bronze_dark'), 0.3);
      s.turn(0, b, 0, [[0.02, 0], [0.12, 0.02], [0.24, 0.08], [0.25, 0.12], [0.1, 0.13], [0.05, 0.17], [0, 0.2]], 14, ['bronze', 'bronze', 'bronze', 'bronze_gilt', 'bronze', 'bronze_gilt']);
      ring(10, (c, n) => { s.bar([c * 0.22, b + 0.09, n * 0.22], [c * 0.35, b + 0.115, n * 0.35], [0.05, 0.035], 'bronze'); s.flame(c * 0.335, b + 0.13, n * 0.335, 0.017, 0.075); });
    },
    hanging_tree(s) {
      const y = s.chain();
      s.turn(0, y - 1.05, 0, [[0, 0], [0.04, 0.07], [0.028, 0.14], [0.022, 0.95], [0.035, 1.02], [0.012, 1.06]], 7, 'bronze_dark');
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, r = 0.3 + (i % 3) * 0.09, h = y - 0.28 - i * 0.075, c = Math.cos(a), n = Math.sin(a), tip = h + 0.1;
        s.bar([0, h - 0.06, 0], [c * r * 0.6, h + 0.05, n * r * 0.6], 0.02, 'bronze_dark'); s.bar([c * r * 0.6, h + 0.05, n * r * 0.6], [c * r, tip, n * r], 0.015, 'bronze_dark');
        for (const [q, b] of [[0.45, 0.5], [0.75, -0.5]]) { const x = c * r * q, z = n * r * q, y1 = h + 0.03 + q * 0.05; s.face([[x, y1, z], [x + Math.cos(a + b) * 0.12, y1 + 0.05, z + Math.sin(a + b) * 0.12], [x + Math.cos(a + b * 0.4) * 0.13, y1 + 0.02, z + Math.sin(a + b * 0.4) * 0.13]], [x, y1 - 1, z], 'bronze_gilt'); }
        s.bar([c * r, tip, n * r], [c * r, tip - 0.1, n * r], 0.007, 'bronze_dark');
        s.turn(c * r, tip - 0.19, n * r, [[0.015, 0], [0.045, 0.03], [0.042, 0.06], [0.015, 0.085]], 7, 'bronze_gilt'); s.flame(c * (r + 0.05), tip - 0.135, n * (r + 0.05), 0.014, 0.065);
      }
    },
    hanging_lantern(s) { const y = s.chain(); ring(2, (c) => s.bar([0, y, 0], [c * 0.07, y - 0.13, 0], 0.01, 'bronze_dark')); lantern(s, 0, y - 0.41, 0, 1.3); },

    // ---------------------------------------------------------------- on a wall
    wall_lamp(s) {
      s.floor = -1e3;
      s.box(0, -0.12, -0.01, 0.09, 0.24, 0.03, 'bronze_dark'); s.bar([0, -0.08, -0.02], [0, 0.03, -0.24], 0.022, 'bronze'); s.bar([0, 0.03, -0.24], [0, 0, -0.42], 0.02, 'bronze');
      s.bar([0, 0.01, -0.42], [0, -0.12, -0.42], 0.008, 'bronze_dark'); ring(3, (c, n) => s.bar([0, -0.11, -0.42], [c * 0.06, -0.22, -0.42 + n * 0.06], 0.007, 'bronze_dark'), 0.4);
      s.lamp(0, -0.27, -0.42, 0.075, 0, 'bronze'); s.lamp(0, -0.27, -0.42, 0.075, Math.PI, 'bronze');
    },
    wall_torch(s) {
      s.floor = -1e3;
      s.box(0, -0.14, -0.012, 0.11, 0.34, 0.035, 'cartIron');
      for (const y of [-0.08, 0.12]) { const z = -0.12 - (y + 0.08) * 0.38; s.bar([0, y, -0.02], [0, y, z + 0.03], 0.025, 'cartIron'); s.turn(0, y - 0.015, z, [[0.045, 0], [0.045, 0.03]], 8, 'cartIron'); }
      s.bar([0, -0.22, -0.07], [0, 0.4, -0.31], 0.05, 'timber'); s.bar([0, 0.3, -0.27], [0, 0.46, -0.335], 0.085, 'bark');
      s.flame(0, 0.42, -0.34, 0.085, 0.36);
    },
    wall_lantern(s) {
      s.floor = -1e3;
      s.box(0, -0.2, -0.01, 0.07, 0.34, 0.03, 'cartIron'); s.bar([0, 0.08, -0.02], [0, 0.1, -0.5], 0.026, 'cartIron'); s.bar([0, -0.16, -0.02], [0, 0.08, -0.34], 0.02, 'cartIron');
      s.bar([0, 0.09, -0.45], [0, -0.01, -0.45], 0.01, 'cartIron'); lantern(s, 0, -0.39, -0.45, 1.3);
    },

    // ---------------------------------------------------------------- outdoors
    torch_ground(s) {
      s.bar([0, -0.3, 0.02], [0, 1.1, 0], 0.055, 'timber'); s.turn(0, 0.95, 0, [[0.035, 0], [0.065, 0.08], [0.075, 0.26]], 7, 'bark');
      for (const y of [1, 1.1]) s.turn(0, y, 0, [[0.072, 0], [0.074, 0.025]], 7, 'hemp');
      s.flame(0, 1.18, 0, 0.09, 0.4);
    },
    fire_basket(s) {
      s.box(0, -0.4, 0, 0.13, 2.6, 0.13, 'timber'); for (const a of [-1, 1]) { s.bar([a * 0.42, 0, 0], [0, 0.6, 0], 0.07, 'timber'); s.bar([0, 0, a * 0.42], [0, 0.6, 0], 0.07, 'timber'); }
      ring(8, (c, n) => { s.bar([c * 0.07, 2.18, n * 0.07], [c * 0.24, 2.34, n * 0.24], 0.022, 'cartIron'); s.bar([c * 0.24, 2.34, n * 0.24], [c * 0.29, 2.66, n * 0.29], 0.022, 'cartIron'); });
      for (const [r, y] of [[0.24, 2.34], [0.285, 2.62]]) ring(12, (c, n, a) => s.bar([c * r, y, n * r], [Math.cos(a + TAU / 12) * r, y, Math.sin(a + TAU / 12) * r], 0.026, 'cartIron'));
      logs(s, 2.32, 0.24, 0.62);
    },
    fire_bowl(s) {
      ring(3, (c, n) => { s.bar([c * 0.42, 0.03, n * 0.42], [c * 0.26, 0.45, n * 0.26], 0.06, 'bronze_dark'); s.bar([c * 0.26, 0.45, n * 0.26], [c * 0.4, 0.86, n * 0.4], 0.055, 'bronze_dark'); s.box(c * 0.44, 0, n * 0.44, 0.13, 0.07, 0.13, 'bronze_dark'); }, 0.5);
      ring(9, (c, n, a) => s.bar([c * 0.27, 0.45, n * 0.27], [Math.cos(a + TAU / 9) * 0.27, 0.45, Math.sin(a + TAU / 9) * 0.27], 0.03, 'bronze'));
      s.turn(0, 0.68, 0, [[0.12, 0], [0.34, 0.08], [0.5, 0.24], [0.53, 0.29], [0.48, 0.29], [0.4, 0.2]], 16, ['bronze', 'bronze', 'bronze', 'bronze_gilt', 'bronze_dark', 'cartIron']);
      logs(s, 0.86, 0.34, 0.72);
    },
    altar_fire(s) { logs(s, 0, 0.24, 0.46); },
    incense_stand(s) {
      feet(s, 0.17, 0.16, 0.03, 'bronze');
      s.turn(0, 0.14, 0, [[0.035, 0], [0.018, 0.05], [0.022, 0.5], [0.04, 0.54], [0.018, 0.58], [0.018, 0.92], [0.05, 0.98], [0.12, 1.02], [0.125, 1.07], [0.1, 1.07], [0.08, 1.04]], 9, 'bronze');
      ring(4, (c, n) => s.flame(c * 0.045, 1.18, n * 0.045, 0.03, 0.045)); s.flame(0, 1.18, 0, 0.03, 0.07);
    },
    wood_fire(s) { ring(9, (c, n, a, i) => s.box(c * 0.5, -0.03, n * 0.5, 0.2 + (i % 3) * 0.04, 0.16 + (i % 2) * 0.05, 0.18, i % 3 ? 'tufa' : 'travertine', a)); logs(s, 0.02, 0.36, 0.72); },
  });
})(window.Rome);
