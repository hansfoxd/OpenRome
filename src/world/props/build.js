/** Shapes of props (world/propkit.js): porches, walls, stairs and bridges, and the large works of farms, kilns and the quay. */
(function (Rome) {
  'use strict';

  const { ring } = Rome.propkit.parts;

  /** A column with base and capital, `r` thick at the foot, `h` high. */
  const column = (s, x, y, z, r, h, key, cap) => {
    s.box(x, y, z, r * 2.8, 0.09, r * 2.8, cap || key);
    s.turn(x, y + 0.09, z, [[r * 1.25, 0], [r * 1.25, 0.07], [r, 0.14], [r * 0.86, h - 0.32], [r * 1.25, h - 0.19]], 10, key);
    s.box(x, y + h - 0.12, z, r * 2.7, 0.12, r * 2.7, cap || key);
  };
  /** A sloping slab from the edge at z0, y0 to the edge at z1, y1, `t` thick, between x0 and x1. */
  const slope = (s, x0, x1, z0, y0, z1, y1, t, key) => s.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], [x0, y0 + t, z0], [x1, y0 + t, z0], [x1, y1 + t, z1], [x0, y1 + t, z1]], key);
  /** A roof with two slopes, its ridge along x at `h` over the eaves. */
  const gable = (s, w, d, y, h, key, wall) => {
    for (const a of [-1, 1]) slope(s, -w / 2, w / 2, (a * d) / 2, y, 0, y + h, 0.09, key);
    if (wall) for (const a of [-1, 1]) s.face([[a * (w / 2 - 0.25), y, -d / 2 + 0.25], [a * (w / 2 - 0.25), y, d / 2 - 0.25], [a * (w / 2 - 0.25), y + h * 0.93, 0]], [0, y, 0], wall);
  };
  /** An arch of `n` stones over the opening from -r to r, its foot at `y`, `t` high and `d` deep, its middle at z. */
  const arch = (s, x, y, z, r, t, d, n, key) => {
    for (let i = 0; i < n; i++) {
      const p = (k, q) => { const a = (k / n) * Math.PI; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; };
      const c = [p(i, r), p(i, r + t), p(i + 1, r + t), p(i + 1, r)];
      s.hexa(c.map(([u, v]) => [u, v, z - d / 2]).concat(c.map(([u, v]) => [u, v, z + d / 2])), Array.isArray(key) ? key[i % key.length] : key);
    }
  };
  /** The wall over an arch, up to `top`, between -w and w. */
  const spandrel = (s, y, r, w, top, d, key) => {
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) {
      const at = (k) => { const a = (k / 10) * Math.PI; return [e * Math.cos(a) * r, y + Math.sin(a) * r]; }, a = at(i), b = at(i + 1), mid = [e * w * 0.7, top - 0.1, 0];
      for (const z of [-d / 2, d / 2]) s.face([[a[0], a[1], z], [b[0], b[1], z], [b[0], top, z], [a[0], top, z]], [a[0], a[1], 0], key);
      if (i === 0) for (const z of [-d / 2, d / 2]) s.face([[a[0], y, z], [e * w, y, z], [e * w, top, z], [a[0], top, z]], [a[0], y, 0], key);
      s.face([[a[0], a[1], -d / 2], [b[0], b[1], -d / 2], [b[0], b[1], d / 2], [a[0], a[1], d / 2]], mid, key);
    }
    s.face([[-w, top, -d / 2], [w, top, -d / 2], [w, top, d / 2], [-w, top, d / 2]], [0, top - 1, 0], key);
    for (const e of [-1, 1]) s.face([[e * w, y, -d / 2], [e * w, y, d / 2], [e * w, top, d / 2], [e * w, top, -d / 2]], [0, y, 0], key);
  };
  /** A rail with crossed bars between x0 and x1 at depth z, on the height y. */
  const lattice = (s, x0, x1, y, z, h, key, turned) => {
    const at = (u, v) => (turned ? [z, v, u] : [u, v, z]), b = (p, q, t) => s.bar(at(...p), at(...q), t, key), n = Math.max(1, Math.round((x1 - x0) / 0.9)), w = (x1 - x0) / n;
    b([x0, y + h], [x1, y + h], 0.08); b([x0, y + 0.12], [x1, y + 0.12], 0.06);
    for (let i = 0; i <= n; i++) b([x0 + i * w, y], [x0 + i * w, y + h], 0.08);
    for (let i = 0; i < n; i++) { b([x0 + i * w, y + 0.12], [x0 + (i + 1) * w, y + h], 0.035); b([x0 + i * w, y + h], [x0 + (i + 1) * w, y + 0.12], 0.035); }
  };

  Rome.propkit.shapes({
    // ---------------------------------------------------------------- porches and columns
    portico_piece(s) {
      s.box(0, -0.4, 0, 6.4, 0.55, 3, 'travertine');
      for (const x of [-2.7, -0.9, 0.9, 2.7]) column(s, x, 0.15, -1.1, 0.2, 3, 'stucco_white', 'travertine');
      s.box(0, 0.15, 1.35, 6.2, 3.9, 0.3, 'plaster_ochre_faded'); s.box(0, 0.15, 1.19, 6.2, 1.1, 0.03, 'painted_red'); s.box(0, 1.25, 1.19, 6.2, 0.07, 0.04, 'plaster_cream');
      s.box(0, 3.15, -1.1, 6.2, 0.3, 0.42, 'timber'); for (let i = 0; i < 7; i++) s.bar([-2.9 + i * 0.967, 3.4, -1.45], [-2.9 + i * 0.967, 4, 1.4], 0.1, 'timber');
      slope(s, -3.25, 3.25, -1.65, 3.43, 1.5, 4.08, 0.1, 'tile');
    },
    colonnade_piece(s) {
      s.box(0, -0.4, 0, 5.4, 0.6, 1.1, 'travertine'); for (const x of [-2.1, 0, 2.1]) column(s, x, 0.2, 0, 0.27, 3.9, 'marble');
      s.box(0, 4.1, 0, 5.2, 0.32, 0.62, 'marble'); s.box(0, 4.42, 0, 5.1, 0.3, 0.54, 'marble'); s.box(0, 4.72, 0, 5.4, 0.16, 0.85, 'marble');
      for (let i = 0; i < 12; i++) s.box(-2.4 + i * 0.436, 4.64, 0, 0.16, 0.08, 0.74, 'marble');
    },
    round_pavilion(s) {
      s.turn(0, 0, 0, [[2, 0], [2, 0.18], [1.75, 0.18], [1.75, 0.36]], 16, 'travertine');
      ring(8, (c, n) => column(s, c * 1.42, 0.36, n * 1.42, 0.14, 2.6, 'marble'), 0.39);
      s.turn(0, 2.96, 0, [[1.65, 0], [1.65, 0.36], [1.8, 0.36], [1.8, 0.46]], 16, 'marble'); s.turn(0, 2.95, 0, [[1.25, 0], [1.2, 0.02]], 16, 'plaster_cream');
      s.turn(0, 3.42, 0, [[1.8, 0], [1.25, 0.5], [0.6, 0.8], [0.12, 0.92], [0.18, 1.05], [0, 1.25]], 16, ['tile', 'tile', 'tile', 'marble']);
    },
    house_porch(s) {
      s.box(0, -0.3, 0, 2.7, 0.45, 1.5, 'travertine'); s.box(0, -0.3, -0.9, 2, 0.3, 0.35, 'travertine');
      for (const x of [-1.05, 1.05]) column(s, x, 0.15, -0.5, 0.15, 2.7, 'stucco_white', 'travertine');
      s.box(0, 2.85, 0, 2.6, 0.24, 1.35, 'travertine'); const y = 3.09;
      s.face([[-1.3, y, -0.66], [1.3, y, -0.66], [0, y + 0.72, -0.66]], [0, y, 0], 'plaster_cream'); for (const a of [-1, 1]) s.hexa([[0, y + 0.72, -0.8], [a * 1.5, y, -0.8], [a * 1.5, y, 0.7], [0, y + 0.72, 0.7], [0, y + 0.82, -0.8], [a * 1.5, y + 0.09, -0.8], [a * 1.5, y + 0.09, 0.7], [0, y + 0.82, 0.7]], 'tile');
    },
    balcony(s) {
      for (const x of [-1.6, 1.6]) { s.box(x, -0.3, -0.75, 0.16, 3.1, 0.16, 'timber'); s.bar([x, 2.1, -0.75], [x * 0.7, 2.8, -0.75], 0.1, 'timber'); }
      for (let i = 0; i < 6; i++) s.box(-1.7 + i * 0.68, 2.75, 0, 0.1, 0.13, 1.7, 'timber'); s.box(0, 2.88, 0, 3.7, 0.06, 1.75, 'wood_weathered');
      lattice(s, -1.8, 1.8, 2.94, -0.82, 0.95, 'timber'); for (const x of [-1.8, 1.8]) lattice(s, -0.82, 0.86, 2.94, x, 0.95, 'timber', true);
      for (const x of [-1.8, 1.8]) s.box(x, 2.94, -0.82, 0.1, 2.05, 0.1, 'timber'); slope(s, -2, 2, -1.05, 4.95, 0.88, 5.55, 0.09, 'tile'); s.box(0.9, 3.89, -0.82, 0.8, 0.02, 0.09, 'woolRed'); s.box(0.9, 3.3, -0.88, 0.8, 0.6, 0.02, 'woolRed');
    },
    sun_sail(s) {
      for (const x of [-2.6, 2.6]) for (const z of [-2, 2]) { const h = z < 0 ? 2.7 : 3.4; s.bar([x * 1.06, -0.3, z * 1.08], [x, h, z], 0.12, 'timber'); s.bar([x, h, z], [x * 1.35, 0, z * 1.35], 0.02, 'hemp'); s.box(x * 1.35, -0.1, z * 1.35, 0.06, 0.25, 0.06, 'timber'); }
      const n = 5, at = (i, j) => { const u = i / n, v = j / n; return [-2.6 + 5.2 * u, 2.7 + 0.7 * v - 0.55 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), -2 + 4 * v]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const d of [-9, 9]) s.face(q.map(([x, y, z]) => [x, y + (d < 0 ? 0.01 : -0.01), z]), [q[0][0], q[0][1] + d, q[0][2]], i % 2 ? 'cloth' : 'woolOchre'); }
    },
    // ---------------------------------------------------------------- walls and gates
    wall_plaster(s) { s.box(0, -0.5, 0, 4, 2.5, 0.36, 'plaster_cream'); s.box(0, -0.5, 0, 4.01, 1.2, 0.4, 'painted_red_faded'); for (const a of [-1, 1]) slope(s, -2.05, 2.05, a * 0.34, 2, 0, 2.2, 0.06, 'tile'); },
    wall_brick(s) { s.box(0, -0.5, 0, 4, 2.7, 0.44, 'brick'); s.box(0, 0.9, 0, 4.01, 0.08, 0.46, 'brick_pale'); for (const x of [-1.9, 1.9]) s.box(x, -0.5, 0, 0.5, 2.9, 0.6, 'brick_rose'); s.box(0, 2.2, 0, 3.4, 0.1, 0.56, 'travertine'); for (const x of [-1.9, 1.9]) s.box(x, 2.4, 0, 0.62, 0.1, 0.72, 'travertine'); },
    wall_corner(s) { for (const [x, z, w, d] of [[0, 1.32, 3, 0.36], [1.32, 0, 0.36, 3]]) { s.box(x, -0.5, z, w, 2.5, d, 'plaster_cream'); s.box(x, -0.5, z, w + 0.02, 1.2, d + 0.04, 'painted_red_faded'); s.box(x, 2, z, w + 0.16, 0.1, d + 0.24, 'tile'); } },
    wall_election(s) {
      s.box(0, -0.4, 0.1, 3.4, 2.9, 0.3, 'plaster_cream'); s.box(0, -0.4, 0.085, 3.41, 1.1, 0.3, 'painted_red_faded'); s.box(0, 2.5, 0.1, 3.6, 0.1, 0.5, 'tile');
      for (const [x, y, w, h, k] of [[-0.9, 1.9, 1.2, 0.22, 'painted_red'], [-0.95, 1.6, 0.95, 0.12, 'painted_black'], [-0.9, 1.35, 1.1, 0.12, 'painted_black'], [0.75, 1.75, 1.3, 0.26, 'painted_red'], [0.7, 1.45, 1.05, 0.12, 'painted_red'], [0.8, 1.05, 0.9, 0.16, 'painted_black'], [-0.7, 0.95, 0.8, 0.14, 'painted_red']])
        for (let i = 0, n = Math.round(w / (h * 0.55)); i < n; i++) if ((i * 7 + Math.round(y * 10)) % 6) s.box(x - w / 2 + (i + 0.5) * (w / n), y, -0.056, h * 0.12, h, 0.006, k), s.box(x - w / 2 + (i + 0.5) * (w / n), y + (i % 3) * h * 0.4, -0.056, h * 0.36, h * 0.12, 0.006, k);
    },
    garden_gate(s) {
      for (const x of [-1.15, 1.15]) { s.box(x, -0.4, 0, 0.55, 2.9, 0.55, 'brick'); s.box(x, 2.5, 0, 0.72, 0.14, 0.72, 'travertine'); s.turn(x, 2.64, 0, [[0.12, 0], [0.22, 0.16], [0.12, 0.34], [0, 0.46]], 8, 'marble'); }
      for (const a of [-1, 1]) { const at = (u, y) => [a * (0.87 - u * 0.86), y, a > 0 ? -u * 0.35 : 0]; for (const y of [0.15, 1, 1.9]) s.bar(at(0, y), at(1, y), [0.05, 0.1], 'timber'); for (let i = 0; i < 6; i++) s.bar(at(0.04 + i * 0.184, 0.08), at(0.04 + i * 0.184, 1.98 + Math.sin(i * 0.5) * 0.12), 0.055, 'wood_weathered'); }
    },
    brick_arch(s) {
      for (const x of [-1.45, 1.45]) { s.box(x, -0.4, 0, 0.7, 2.6, 0.8, 'brick'); s.box(x, 2.2, 0, 0.82, 0.12, 0.92, 'travertine'); }
      spandrel(s, 2.32, 1.1, 1.8, 3.9, 0.76, 'brick'); arch(s, 0, 2.32, 0, 1.1, 0.34, 0.82, 11, ['brick_rose', 'brick_pale']); s.box(0, 3.9, 0, 3.9, 0.16, 1.05, 'travertine');
    },
    balustrade(s) { for (const x of [-1.2, 0, 1.2]) { s.box(x, 0, 0, 0.18, 1.05, 0.18, 'marble'); s.turn(x, 1.05, 0, [[0.05, 0], [0.12, 0.12], [0, 0.24]], 8, 'marble'); } for (const x of [-0.6, 0.6]) { s.box(x, 0, 0, 1.03, 0.14, 0.1, 'marble'); s.box(x, 0.86, 0, 1.03, 0.1, 0.1, 'marble'); for (const a of [-1, 1]) { s.bar([x - 0.5, 0.5 - a * 0.36, 0], [x + 0.5, 0.5 + a * 0.36, 0], [0.05, 0.06], 'marble'); s.bar([x + a * 0.25 - 0.25, 0.5, 0], [x + a * 0.25 + 0.25, 0.5, 0], [0.045, 0.05], 'marble'); } } },
    shop_shutters(s) { s.box(0, 0, 0, 3, 0.14, 0.4, 'travertine'); s.box(0, 0.14, 0.02, 3, 0.02, 0.08, 'shadow'); for (let i = 0; i < 8; i++) s.box(-1.3 + i * 0.28, 0.14, i % 2 ? 0.03 : 0, 0.27, 2.25, 0.05, i % 3 ? 'wood_weathered' : 'timber'); s.box(1.12, 0.14, 0.02, 0.62, 2.25, 0.06, 'timber'); for (const y of [0.4, 1.9]) s.box(1.12, y, -0.02, 0.6, 0.08, 0.04, 'cartIron'); s.box(-0.3, 1.2, -0.06, 2.4, 0.06, 0.05, 'cartIron'); s.box(0.72, 1.1, -0.1, 0.12, 0.2, 0.08, 'cartIron'); s.box(0, 2.39, 0.02, 3, 0.25, 0.3, 'timber'); },
    street_posts(s) { for (const x of [-1.8, -0.6, 0.6, 1.8]) s.turn(x, -0.2, 0, [[0.17, 0], [0.16, 0.8], [0.12, 0.95], [0, 1]], 8, 'travertine'); },
    // ---------------------------------------------------------------- stairs and bridges
    stone_steps(s) { for (let i = 0; i < 5; i++) s.box(0, i ? 0 : -0.3, -0.8 + i * 0.4, 3, 0.2 * (i + 1) + (i ? 0 : 0.3), 0.4, 'travertine'); s.box(0, 0, 1.3, 3, 1, 0.6, 'travertine'); for (const x of [-1.68, 1.68]) s.box(x, -0.2, 0.3, 0.36, 1.35, 2.6, 'travertine'); },
    timber_stair(s) {
      const n = 13; for (const x of [-0.5, 0.5]) s.bar([x, 0, -2.2], [x, 3.1, 1.2], [0.07, 0.26], 'timber');
      for (let i = 1; i <= n; i++) s.box(0, (i / n) * 3.1 - 0.04, -2.2 + (i / n) * 3.4, 1, 0.05, 0.28, 'wood_weathered');
      s.box(0, 3.06, 1.75, 1.15, 0.08, 1.1, 'wood_weathered'); for (const x of [-0.5, 0.5]) for (const z of [1.3, 2.2]) s.box(x, -0.3, z, 0.12, 3.4, 0.12, 'timber');
      s.bar([-0.52, 0.95, -2.1], [-0.52, 4, 1.25], 0.06, 'timber'); s.bar([-0.52, 4, 1.25], [-0.52, 4, 2.25], 0.06, 'timber'); for (const t of [0, 0.33, 0.66, 1]) s.bar([-0.52, t * 3.1, -2.1 + t * 3.35], [-0.52, 0.95 + t * 3.05, -2.1 + t * 3.35], 0.055, 'timber'); s.bar([0.5, 0, 1.25], [-0.5, 3, 1.25], 0.07, 'timber');
    },
    footbridge(s) {
      for (const x of [-0.75, 0.75]) { for (let i = 0; i < 6; i++) { const at = (k) => [x, 0.12 + Math.sin((k / 6) * Math.PI) * 0.55, -3 + k]; s.bar(at(i), at(i + 1), [0.16, 0.2], 'timber'); s.bar(at(i).map((v, k) => v + (k === 1 ? 0.95 : 0)), at(i + 1).map((v, k) => v + (k === 1 ? 0.95 : 0)), 0.07, 'timber'); s.bar(at(i + 0.5), at(i + 0.5).map((v, k) => v + (k === 1 ? 1 : 0)), 0.08, 'timber'); } }
      for (let i = 0; i < 20; i++) { const t = (i + 0.5) / 20; s.box(0, 0.23 + Math.sin(t * Math.PI) * 0.55, -3 + t * 6, 1.7, 0.05, 0.27, i % 3 ? 'wood_weathered' : 'timber'); }
      for (const z of [-1.5, 1.5]) for (const x of [-0.75, 0.75]) s.bar([x, 0.4, z], [x * 1.2, -1.6, z], 0.16, 'timber');
    },
    stone_bridge(s) {
      const top = (z) => 0.25 + 1.15 * Math.cos((z / 3.6) * (Math.PI / 2)), under = (z) => (Math.abs(z) < 1.7 ? Math.sqrt(1.7 * 1.7 - z * z) * 0.6 - 0.35 : -1.2);
      const Z = [-3.6, -2.7, -1.71, -1.69, -1.45, -1, -0.5, 0, 0.5, 1, 1.45, 1.69, 1.71, 2.7, 3.6];
      for (let i = 0; i + 1 < Z.length; i++) { const a = Z[i], b = Z[i + 1], m = (a + b) / 2; if (b - a < 0.05) { s.face([[-1.1, under(a), a], [1.1, under(a), a], [1.1, under(b), a], [-1.1, under(b), a]], [0, -0.7, a * 2], 'travertine'); }
        for (const e of [-1, 1]) { s.face([[e * 1.1, under(a), a], [e * 1.1, under(b), b], [e * 1.1, top(b), b], [e * 1.1, top(a), a]], [0, 0, m], 'tufa'); s.hexa([[e * 1.12, top(a), a], [e * 0.88, top(a), a], [e * 0.88, top(b), b], [e * 1.12, top(b), b], [e * 1.12, top(a) + 0.7, a], [e * 0.88, top(a) + 0.7, a], [e * 0.88, top(b) + 0.7, b], [e * 1.12, top(b) + 0.7, b]], 'travertine'); }
        if (Math.abs(m) < 1.69) s.face([[-1.1, under(a), a], [1.1, under(a), a], [1.1, under(b), b], [-1.1, under(b), b]], [0, 5, m], 'travertine');
        s.face([[-0.9, top(a), a], [0.9, top(a), a], [0.9, top(b), b], [-0.9, top(b), b]], [0, -5, m], 'basalt_dark'); }
    },
    jetty(s) {
      for (const z of [-3.4, -1.7, 0, 1.7, 3.4]) { for (const x of [-0.85, 0.85]) s.turn(x, -2.2, z, [[0.13, 0], [0.12, 3.1], [0.1, 3.15]], 7, 'timber'); s.box(0, 0.35, z, 2, 0.16, 0.18, 'timber'); }
      for (let i = 0; i < 26; i++) s.box(i % 5 === 2 ? 0.05 : 0, 0.51, -3.6 + i * 0.288, 1.9, 0.06, 0.26, i % 4 ? 'wood_weathered' : 'timber');
      s.turn(0.85, 0.9, -3.4, [[0.17, 0], [0.18, 0.1], [0.17, 0.2]], 8, 'hemp'); for (const z of [-3, -2.6, -2.2]) s.bar([-1, 0.45, z + 0.4], [-1, -1.2, z + 0.4], 0.05, 'timber');
    },
    quay_steps(s) { for (let i = 0; i < 8; i++) s.box(0, -2.2, -1.4 + i * 0.36, 2.2, 0.6 + i * 0.25, 0.37, 'travertine'); s.box(0, -2.2, 1.75, 4, 2.55, 0.8, 'travertine'); for (const x of [-1.55, 1.55]) { s.box(x, -2.2, 0, 0.9, 2.55, 3.2, 'travertine'); s.box(x, 0.35, -1.2, 0.5, 0.4, 0.5, 'travertine'); s.turn(x, 0.42, -1.5, [[0.1, 0], [0.14, 0.02], [0.14, 0.05], [0.1, 0.07]], 8, 'cartIron'); } },
    // ---------------------------------------------------------------- farm
    granary(s) {
      for (const x of [-1.6, 0, 1.6]) for (const z of [-1.2, 1.2]) { s.turn(x, -0.3, z, [[0.26, 0], [0.16, 0.95]], 8, 'tufa'); s.turn(x, 0.65, z, [[0.34, 0], [0.34, 0.1]], 9, 'tufa'); }
      s.box(0, 0.75, 0, 3.9, 0.18, 3.1, 'timber'); s.box(0, 0.93, 0, 3.6, 1.7, 2.8, 'wood_weathered'); for (const x of [-1.8, -0.6, 0.6, 1.8]) for (const z of [-1.4, 1.4]) s.box(x, 0.93, z, 0.12, 1.7, 0.1, 'timber');
      s.box(0, 0.98, -1.43, 0.85, 1.4, 0.06, 'timber'); for (const x of [-1.2, 1.2]) for (let i = 0; i < 4; i++) s.box(x, 1.9 + i * 0.12, -1.42, 0.6, 0.05, 0.05, 'shadow'); gable(s, 4.3, 3.6, 2.6, 1, 'tile', 'wood_weathered');
      s.bar([-0.3, 0, -2.4], [-0.3, 0.95, -1.5], 0.07, 'timber'); s.bar([0.3, 0, -2.4], [0.3, 0.95, -1.5], 0.07, 'timber'); for (let i = 1; i < 4; i++) s.box(0, i * 0.24, -2.4 + i * 0.225, 0.66, 0.05, 0.12, 'timber');
    },
    aviary(s) {
      s.box(0, 0, 0, 3, 0.3, 2.4, 'tufa'); const P = [[-1.4, -1.1], [0, -1.1], [1.4, -1.1], [-1.4, 1.1], [0, 1.1], [1.4, 1.1], [-1.4, 0], [1.4, 0]]; for (const [x, z] of P) s.box(x, 0.3, z, 0.09, 2, 0.09, 'timber');
      for (const y of [0.32, 1.3, 2.25]) { for (const z of [-1.1, 1.1]) s.box(0, y, z, 2.9, 0.06, 0.06, 'timber'); for (const x of [-1.4, 1.4]) s.box(x, y, 0, 0.06, 0.06, 2.2, 'timber'); }
      for (let i = 1; i < 14; i++) if (i !== 7) for (const z of [-1.1, 1.1]) s.box(-1.4 + i * 0.2, 0.32, z, 0.014, 1.95, 0.014, 'netHemp'); for (let i = 1; i < 11; i++) for (const x of [-1.4, 1.4]) s.box(x, 0.32, -1.1 + i * 0.2, 0.014, 1.95, 0.014, 'netHemp');
      gable(s, 3.3, 2.8, 2.3, 0.7, 'reed', 'hemp'); s.bar([-1.3, 1.4, 0.3], [1.3, 1.5, 0.2], 0.05, 'bark'); s.turn(0.5, 0.3, 0, [[0.4, 0], [0.42, 0.14], [0.34, 0.14], [0.33, 0.09]], 10, ['marble', 'marble', 'marble', 'water']);
      for (const [x, y, z, k] of [[-0.8, 1.45, 0.3, 'woolBrown'], [-0.3, 1.47, 0.28, 'muleBay'], [0.7, 1.5, 0.23, 'woolBrown']]) { s.loft([[z - 0.12, y + 0.14, 0.02, 0.03], [z, y + 0.09, 0.055, 0.06], [z + 0.2, y + 0.02, 0.015, 0.02]], 6, k, x); }
    },
    cucumber_beds(s) {
      for (const x of [-0.95, 0.95]) { for (const e of [-0.72, 0.72]) for (const z of [-0.75, 0.75]) { s.turn(x + e - 0.03, 0.2, z, [[0.2, 0], [0.2, 0.06]], 9, 'timber', 'x', 0); } s.tub(x, 0.3, 0, 1.35, 0.42, 2.2, 0.05, 'wood_weathered', 'garden_soil', 0.85);
        s.heap(x, 0.64, -0.4, 0.55, 9, 0.12, ['crop_green', 'foliage_vine']); s.heap(x, 0.64, 0.5, 0.5, 8, 0.12, ['foliage_vine', 'crop_green']); for (const [u, z] of [[-0.3, -0.3], [0.2, 0.1], [0.35, -0.7], [-0.2, 0.7]]) s.bar([x + u, 0.74, z], [x + u + 0.2, 0.74, z + 0.12], 0.055, 'painted_green'); }
      for (const [z, k] of [[-0.55, 0], [0.55, 1]]) { slope(s, 0.3, 1.6, z - 0.52, 0.95 + k * 0.02, z + 0.52, 1.25 + k * 0.02, 0.03, 'woolSky'); for (const x of [0.3, 0.95, 1.6]) s.bar([x, 0.99 + k * 0.02, z - 0.52], [x, 1.29 + k * 0.02, z + 0.52], 0.04, 'timber'); } for (const x of [0.33, 1.57]) { s.box(x, 0.7, -1.02, 0.05, 0.3, 0.05, 'timber'); s.box(x, 0.7, 1.02, 0.05, 0.58, 0.05, 'timber'); s.box(x, 0.7, 0, 0.05, 0.5, 0.05, 'timber'); }
    },
    wine_cellar(s) { s.box(0, 0, 0, 4.4, 0.06, 2.6, 'sand'); for (let i = 0; i < 6; i++) { const x = -1.45 + (i % 3) * 1.45, z = i < 3 ? -0.62 : 0.62; s.turn(x, 0.05, z, [[0.56, 0], [0.5, 0.2], [0.36, 0.28], [0.42, 0.38], [0.32, 0.38], [0.3, 0.26]], 12, ['terracotta', 'terracotta', 'terracotta', 'terracotta', i % 3 === 1 ? 'woolPurple' : 'shadow']); if (i % 3 !== 1) s.turn(x, 0.43, z, [[0.44, 0], [0.42, 0.05], [0.07, 0.07], [0.09, 0.14]], 12, 'terracotta'); } s.bar([-0.3, 0.4, -0.55], [0.55, 1.3, -0.1], 0.03, 'timber'); s.turn(0.75, 0.06, 0, [[0.05, 0], [0.13, 0.12], [0.06, 0.3], [0.09, 0.36]], 8, 'bronze'); },
    round_stack(s) { s.turn(0, 0, 0, [[1.5, 0], [1.75, 1.4], [1.2, 2.5], [0.25, 3.5], [0.12, 3.6]], 12, ['hay', 'hay', 'straw', 'straw']); s.bar([0, 3.4, 0], [0, 4.3, 0], 0.1, 'timber'); s.bar([1.7, 0, -0.9], [1.1, 2.2, -0.6], 0.05, 'timber'); for (const a of [0.4, 2.4, 4.5]) s.bar([Math.cos(a) * 1.25, 2.45, Math.sin(a) * 1.25], [Math.cos(a) * 0.3, 3.5, Math.sin(a) * 0.3], 0.05, 'hemp'); },
    duck_pond(s) { s.turn(0, -0.2, 0, [[2.2, 0], [2.2, 0.35], [1.8, 0.42], [1.75, 0.3]], 13, ['tufa', 'tufa', 'tufa', 'water']); for (const [a, r, h] of [[0.5, 1.7, 1.1], [0.75, 1.55, 1.3], [1, 1.7, 0.95], [3.6, 1.6, 1.2], [3.9, 1.7, 0.9]]) for (let i = 0; i < 3; i++) s.bar([Math.cos(a) * r + i * 0.08, 0.05, Math.sin(a) * r + i * 0.05], [Math.cos(a) * r + i * 0.14 - 0.1, h - i * 0.15, Math.sin(a) * r], 0.025, 'reed'); s.box(0.5, 0.05, -0.2, 0.6, 0.35, 0.6, 'tufa'); s.box(0.5, 0.4, -0.2, 0.5, 0.36, 0.5, 'wood_weathered'); for (const e of [-1, 1]) s.hexa([[0.5, 1, -0.55], [0.5 + e * 0.38, 0.74, -0.55], [0.5 + e * 0.38, 0.74, 0.15], [0.5, 1, 0.15], [0.5, 1.05, -0.55], [0.5 + e * 0.38, 0.79, -0.55], [0.5 + e * 0.38, 0.79, 0.15], [0.5, 1.05, 0.15]], 'reed'); s.box(0.5, 0.42, -0.455, 0.2, 0.22, 0.02, 'shadow'); },
    grotto(s) {
      for (const [x, z, r, h] of [[-1.3, 0.5, 0.9, 2.1], [1.35, 0.45, 0.95, 2.3], [-0.6, 1.1, 0.9, 2.8], [0.6, 1.1, 1, 3], [0, 1.5, 0.9, 2.6]]) s.turn(x, -0.2, z, [[r, 0], [r * 0.92, h * 0.45], [r * 0.95, h * 0.7], [r * 0.5, h]], 7, 'tufa_rock');
      s.box(0, 1.7, 0.1, 2.2, 0.55, 1.2, 'tufa_rock', 0.05); s.box(0, 0, 0.35, 1.7, 1.75, 0.2, 'shadow'); s.turn(0, 0, -0.5, [[1.05, 0], [1.05, 0.35], [0.88, 0.35], [0.86, 0.24]], 12, ['tufa', 'tufa', 'tufa', 'water']); s.bar([0, 1.35, 0.2], [0, 0.95, -0.12], [0.16, 0.05], 'spray'); s.bar([0, 0.95, -0.12], [0, 0.25, -0.25], [0.13, 0.05], 'spray');
      for (let i = 0; i < 9; i++) s.turn(-0.95 + i * 0.24, 1.72 + (i % 2) * 0.12, -0.52, [[0.05, 0], [0.07, 0.05], [0, 0.08]], 5, i % 2 ? 'marble' : 'crop_rose'); for (const [x, z] of [[-1.5, -0.2], [1.5, -0.3], [0.8, 0.6]]) s.heap(x, z > 0 ? 2.6 : 1.5, z, 0.3, 5, 0.16, ['foliage_laurel', 'foliage_vine']);
    },
    // ---------------------------------------------------------------- kilns, yards and the quay
    lime_kiln(s) { s.turn(0, 0, 0, [[2, 0], [1.75, 1.5], [1.45, 2.7], [1.1, 2.7], [1.05, 2.3]], 14, ['tufa', 'tufa', 'tufa', 'stucco_white']); s.heap(0, 2.35, 0, 0.9, 14, 0.22, ['stucco_white', 'marble', 'marble_chips']); s.box(0, 0, -1.75, 1, 1.15, 0.7, 'brick_old'); s.box(0, 0.05, -2.08, 0.6, 0.75, 0.08, 'shadow'); s.flame(0, 0.1, -2.1, 0.2, 0.42); s.turn(1.9, 0, -1.7, [[0.7, 0], [0.35, 0.4], [0, 0.55]], 8, 'stucco_white'); for (let i = 0; i < 6; i++) s.turn(-2.4, 0.09 + (i > 3 ? 0.16 : 0), -2 + (i % 4) * 0.2 + (i > 3 ? 0.1 : 0), [[0.09, 0], [0.09, 1]], 6, 'bark', 'x', 0); },
    charcoal_clamp(s) { s.turn(0, 0, 0, [[2.1, 0], [1.8, 0.7], [1.2, 1.4], [0.3, 1.85], [0.2, 1.75]], 14, ['trampled', 'garden_soil', 'garden_soil', 'shadow']); for (let i = 0; i < 9; i++) { const a = i * 0.7; s.bar([Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15], [Math.cos(a) * 1.75, 0.75, Math.sin(a) * 1.75], 0.1, 'bark'); } for (let i = 0; i < 9; i++) s.turn(2.4, 0.09 + Math.floor(i / 4) * 0.16, -0.5 + (i % 4) * 0.2 + Math.floor(i / 4) * 0.08, [[0.09, 0], [0.09, 1.2]], 6, 'bark', 'x', 0); s.bar([-2.2, 0, -1.3], [-1.6, 1.6, -0.6], 0.045, 'timber'); },
    brick_kiln(s) { s.box(0, 0, 0, 3.6, 2.3, 3, 'brick_old'); s.box(0, 2.3, 0, 3.7, 0.12, 3.1, 'brick'); for (const x of [-0.85, 0.85]) { s.box(x, 0, -1.5, 0.7, 0.85, 0.1, 'shadow'); arch(s, x, 0.55, -1.52, 0.36, 0.18, 0.16, 7, 'brick_rose'); s.flame(x, 0.05, -1.6, 0.15, 0.32); } for (let i = 0; i < 24; i++) s.box(-1.4 + (i % 6) * 0.56, 2.42 + (i > 17 ? 0.14 : 0), -1.05 + Math.floor((i % 18) / 6) * 0.95, 0.46, 0.13, 0.32, i % 2 ? 'brick' : 'brick_rose', i % 2 ? 0.1 : 0); for (const x of [-1.95, 1.95]) for (const z of [-1.7, 1.7]) s.box(x, -0.3, z, 0.18, 4.1, 0.18, 'timber'); gable(s, 4.9, 4.3, 3.75, 0.95, 'tile_weathered'); },
    tile_yard(s) { s.box(0, 0, 0, 3.6, 0.03, 2.4, 'sand'); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = -1.4 + i * 0.56, z = -0.75 + r * 0.75; if (r === 2) s.turn(x - 0.2, 0.03, z, [[0.09, 0], [0.11, 0.42]], 6, 'terracotta', 'x', 0.02); else { s.box(x, 0.03, z, 0.42, 0.04, 0.55, i % 4 === 1 ? 'terracotta' : 'cocciopesto'); for (const e of [-0.19, 0.19]) s.box(x + e, 0.07, z, 0.03, 0.035, 0.55, i % 4 === 1 ? 'terracotta' : 'cocciopesto'); } } s.box(2.3, 0, -0.3, 0.7, 0.75, 1.1, 'timber'); s.box(2.3, 0.75, -0.35, 0.5, 0.05, 0.65, 'wood_weathered'); s.turn(2.3, 0, 0.9, [[0.5, 0], [0.25, 0.3], [0, 0.42]], 8, 'mud'); },
    bronze_foundry(s) { s.box(0, 0, 0, 2.6, 0.35, 2.2, 'trampled'); s.box(0, 0.2, 0, 1.5, 0.16, 1.5, 'shadow'); s.turn(0, 0.1, 0, [[0.38, 0], [0.34, 0.9], [0.44, 1.5], [0.2, 1.85], [0.24, 2.1], [0.1, 2.2]], 9, 'daub'); for (const [x, z] of [[-0.3, -0.2], [0.3, 0.1]]) s.bar([x, 1.7, z], [x * 1.6, 2.2, z * 1.4], 0.06, 'daub'); for (const y of [0.6, 1.2]) s.turn(0, y, 0, [[0.45, 0], [0.45, 0.05]], 9, 'cartIron'); for (const x of [-1.05, 1.05]) s.box(x, 0.35, 0, 0.14, 2.8, 0.14, 'timber'); s.box(0, 3.1, 0, 2.4, 0.16, 0.18, 'timber'); s.bar([0, 3.1, 0], [0, 2.25, 0], 0.03, 'hemp'); s.turn(1.9, 0, -0.8, [[0.4, 0], [0.42, 0.6], [0.3, 0.8], [0.2, 0.75]], 10, ['daub', 'daub', 'daub', 'lampGlow']); s.turn(-1.7, 0, -0.9, [[0.12, 0], [0.18, 0.25], [0.14, 0.25], [0.12, 0.18]], 8, ['basalt_dark', 'basalt_dark', 'basalt_dark', 'bronze_gilt']); s.bar([-2.4, 0.2, -0.9], [-1, 0.2, -0.9], 0.035, 'cartIron'); },
    ship_on_stocks(s) {
      const S = [[-4.6, 0.12, 0.05, 2.5, 3.1], [-3.4, 1, 0.12, 1.2, 2.6], [-1.6, 1.55, 0.35, 0.8, 2.25], [0.4, 1.65, 0.4, 0.75, 2.2], [2.4, 1.4, 0.3, 0.95, 2.4], [4, 0.7, 0.12, 1.5, 2.9]];
      const at = (q, t, e) => [e * (q[2] + (q[1] - q[2]) * Math.sqrt(t)), q[3] + (q[4] - q[3]) * t, q[0]];
      for (let i = 0; i + 1 < S.length; i++) for (const e of [-1, 1]) for (let r = 0; r < 3; r++) { if (r === 2 && i > 1) continue; const q = [at(S[i], r / 4, e), at(S[i + 1], r / 4, e), at(S[i + 1], (r + 1) / 4, e), at(S[i], (r + 1) / 4, e)], m = [0, 2, (S[i][0] + S[i + 1][0]) / 2]; s.face(q, m, r % 2 ? 'timber' : 'wood_weathered'); s.face(q.map(([x, y, z]) => [x * 0.96, y + 0.02, z]), [e * 9, -2, m[2]], 'timber'); }
      const across = (z) => { const k = S.findIndex((q, j) => j + 1 < S.length && S[j + 1][0] >= z), f = (z - S[k][0]) / (S[k + 1][0] - S[k][0]); return S[k].map((v, j) => v + (S[k + 1][j] - v) * f); };
      for (let i = 0; i < 9; i++) { const q = across(-3.6 + i * 0.9); for (const e of [-1, 1]) for (let r = 0; r < 4; r++) s.bar(at(q, r / 4, e).map((v, j) => (j ? v : v * 0.94)), at(q, (r + 1) / 4 + (r === 3 ? 0.12 : 0), e).map((v, j) => (j ? v : v * 0.94)), 0.1, 'timber'); }
      for (let i = 0; i + 1 < S.length; i++) s.bar([0, S[i][3] - 0.08, S[i][0]], [0, S[i + 1][3] - 0.08, S[i + 1][0]], [0.18, 0.24], 'timber'); s.bar([0, 1.4, 4], [0, 3.6, 4.8], [0.16, 0.2], 'timber'); s.bar([0, 2.4, -4.55], [0, 3.8, -5.2], [0.16, 0.2], 'timber');
      for (const z of [-3, -1, 1, 3]) { s.box(0, 0, z, 0.6, z === -3 ? 0.95 : z === 3 ? 0.98 : 0.62, 0.35, 'timber'); for (const e of [-1, 1]) { const top = at(across(z), 0.42, e); s.bar([top[0] + e * 1.05, 0, z], top, 0.13, 'timber'); } }
    },
    sea_ship(s) {
      const S = [[-8.4, 0.5, 0.1, 0.2, 2.9], [-6.6, 1.8, 0.5, -0.75, 2.2], [-3.4, 2.7, 1.2, -1.1, 1.75], [0.5, 2.9, 1.4, -1.15, 1.7], [4.2, 2.6, 1.1, -1, 2.1], [6.8, 1.7, 0.5, -0.4, 3], [8, 0.9, 0.2, 0.6, 3.8]];
      Rome.propkit.parts.hull(s, S, 0.3, 1.05);
      s.box(0, 1.05, 0.2, 0.34, 9.4, 0.34, 'timber'); s.bar([-5.2, 9.3, -0.1], [5.2, 9.3, -0.1], 0.22, 'timber'); for (let i = 0; i < 9; i++) s.turn(-4.6 + i * 1.02, 8.95, -0.12, [[0.2, 0], [0.24, 0.5], [0.2, 0.95]], 7, 'cloth', 'x', 0.1);
      for (const e of [-1, 1]) { s.bar([e * 0.1, 10.2, 0.2], [e * 2.7, 1.9, 1.4], 0.045, 'hemp'); s.bar([e * 0.1, 10.2, 0.2], [e * 2.7, 1.9, 2.6], 0.045, 'hemp'); s.bar([e * 1.7, 2.6, 6.2], [e * 2.2, -0.9, 7.6], 0.14, 'timber'); s.box(e * 2.2, -1.1, 7.7, 0.08, 1.3, 0.6, 'timber'); } s.bar([0, 10.3, 0.2], [0, 3, -8.3], 0.05, 'hemp'); s.bar([0, 10.3, 0.2], [0, 3.9, 7.8], 0.05, 'hemp');
      s.bar([0, 2.2, -7], [0, 4.6, -10.2], 0.2, 'timber'); s.box(0, 1.05, 5.4, 2.6, 1.7, 1.9, 'wood_weathered'); s.box(0, 2.75, 5.4, 2.9, 0.12, 2.2, 'timber'); s.box(0.5, 1.1, 4.43, 0.6, 1.3, 0.05, 'shadow'); const N = [[0, 3.4, 7.9], [0, 4.6, 8.7], [0, 5.3, 8.5], [0, 5.5, 7.9]]; for (let i = 0; i < 3; i++) s.bar(N[i], N[i + 1], 0.24 - i * 0.05, 'bronze_gilt'); s.bar([0, 5.5, 7.9], [0, 5.3, 7.4], 0.14, 'bronze_gilt');
      s.box(0, 1.06, -2.4, 1.8, 0.2, 2.2, 'timber'); s.box(0, 1.27, -2.4, 1.5, 0.02, 1.9, 'shadow'); for (let i = 0; i < 6; i++) s.turn(-1.6 + (i % 3) * 0.36, 1.05, -4.6 + Math.floor(i / 3) * 0.4, [[0.05, 0], [0.16, 0.25], [0.13, 0.55], [0.06, 0.65], [0.07, 0.75]], 7, 'terracotta'); s.turn(1, 1.05, -4.9, [[0.4, 0], [0.42, 0.1], [0.38, 0.22], [0.16, 0.22]], 9, 'hemp');
    },
    marble_yard(s) { for (const [x, y, z, w, h, d, k] of [[-1.5, 0.15, 0.6, 2, 0.8, 1, 'marble'], [0.8, 0.15, 0.7, 1.5, 0.9, 1.1, 'marble_giallo'], [-1.4, 0.95, 0.6, 1.5, 0.6, 0.8, 'marble'], [-0.9, 0.12, -0.8, 1.4, 0.5, 0.7, 'marble_pavonazzetto'], [2.3, 0.15, 0.3, 0.9, 1.2, 0.9, 'porphyry']]) { s.box(x, y, z, w, h, d, k); s.box(x - w * 0.3, y - 0.15, z, 0.14, 0.15, d + 0.1, 'timber'); s.box(x + w * 0.3, y - 0.15, z, 0.14, 0.15, d + 0.1, 'timber'); for (let i = 0; i < 4; i++) s.box(x - 0.2 + i * 0.12, y + h * 0.45, z - d / 2 - 0.003, i % 2 ? 0.02 : 0.08, 0.12, 0.006, 'ink_carved'); } s.turn(0.9, 0, -0.9, [[0.42, 0], [0.4, 2.2]], 12, 'marble_cipollino', 'x', 0.42); for (const x of [1.3, 2.7]) s.box(x, 0, -0.9, 0.2, 0.1, 1, 'timber'); },
    mooring_wall(s) { s.box(0, -2.2, 0.25, 3, 3, 0.9, 'travertine'); s.box(0, 0.8, 0.2, 3.1, 0.16, 1.1, 'travertine'); for (const x of [-0.9, 0.9]) { s.box(x, 0, -0.4, 0.55, 0.5, 0.45, 'travertine'); s.turn(x, 0.06, -0.62, [[0.09, 0], [0.18, 0.09], [0.18, 0.26], [0.1, 0.34]], 8, 'travertine'); s.box(x, 0.12, -0.72, 0.11, 0.14, 0.2, 'shadow'); } s.bar([-0.9, 0.18, -0.8], [0.2, -0.3, -1.6], 0.045, 'hemp'); s.turn(0, 0.96, 0.2, [[0.32, 0], [0.33, 0.08], [0.3, 0.16], [0.15, 0.16]], 9, 'hemp'); },
    warehouse_shed(s) { s.box(0, -0.2, 0, 5.6, 0.32, 3.4, 'cocciopesto'); s.box(0, 0.12, 1.55, 5.4, 3.2, 0.25, 'reticulatum'); for (const x of [-2.58, 2.58]) s.box(x, 0.12, 0.6, 0.25, 2.7, 1.9, 'reticulatum'); for (const x of [-2.6, 0, 2.6]) s.box(x, 0.12, -1.5, 0.3, 2.25, 0.3, 'brick'); s.box(0, 2.37, -1.5, 5.6, 0.22, 0.24, 'timber'); for (let i = 0; i < 6; i++) s.bar([-2.5 + i, 2.6, -1.9], [-2.5 + i, 3.45, 1.7], 0.11, 'timber'); slope(s, -3, 3, -2.1, 2.62, 1.85, 3.55, 0.1, 'tile'); for (let i = 0; i < 8; i++) s.turn(-2 + (i % 4) * 0.4, 0.12, 0.7 + Math.floor(i / 4) * 0.38, [[0.05, 0], [0.16, 0.3], [0.14, 0.7], [0.05, 0.85], [0.07, 0.95]], 7, 'terracotta'); for (const [x, y] of [[0.6, 0.12], [1.3, 0.12], [0.95, 0.52]]) s.box(x, y, 0.8, 0.66, 0.4, 0.6, 'cloth'); s.box(1.9, 0.12, 1, 0.45, 0.8, 0.6, 'timber'); },
  });
})(window.Rome);
