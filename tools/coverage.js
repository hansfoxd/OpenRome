/**
 * Ground of central Rome that no record names: not a neighbourhood, a garden, a square, a building, a street, a wall
 * or water. Used by tools/check.js:
 *
 *     const { land, bare, forum, patches } = require('./coverage.js')(Rome, plan);
 *
 * `land` is the ground inside CENTRE without water, `bare` what nothing covers, both in m2, on a raster of CELL.
 * `patches` are the bare places, largest first: { m2, x, z } with a point inside. Bare ground within FORUM is counted
 * in `forum` and nowhere else: the Forum Romanum is left as it is.
 */
'use strict';
const CELL = 1; // m
// The built-up city: the Servian wall on the Quirinal, Viminal and Esquiline, the Caelian and Aventine, the river with
// the near part of Trastevere, and the whole Campus Martius.
const CENTRE = [[-850, -1560], [-540, -1560], [-240, -1335], [90, -1330], [210, -1290], [470, -1262], [520, -1218], [640, -1328], [740, -1408], [800, -1493], [900, -1578], [1020, -1658], [1110, -1688], [1192, -1645], [1222, -1500], [1257, -1350], [1298, -1207], [1370, -1121], [1409, -1048], [1451, -964], [1472, -850], [1485, -720], [1485, -590], [1457, -460], [1400, -338], [1399, -140], [1400, 100], [1420, 150], [1420, 495], [1400, 560], [1400, 930], [1180, 935], [1010, 1130], [880, 1130], [780, 1085], [650, 1055], [535, 1017], [458, 980], [486, 1100], [526, 1250], [526, 1402], [434, 1506], [303, 1646], [150, 1726], [-3, 1706], [-86, 1564], [-97, 1424], [-94, 1393], [-171, 1381], [-240, 1378], [-333, 1336], [-432, 1326], [-490, 1296], [-555, 1363], [-600, 1450], [-600, 1640], [-1110, 1640], [-1180, 1560], [-1010, 1270], [-900, 1160], [-1050, 1062], [-1300, 800], [-1300, 350], [-1390, 80], [-1372, -25], [-1290, -100], [-1490, -330], [-1640, -560], [-1750, -770], [-1720, -920], [-1560, -1010], [-1300, -1060], [-1100, -1110], [-960, -1210], [-870, -1380]];
// The Forum Romanum up to the walls round it, with the narrow yards behind the Basilica Aemilia.
const FORUM = [[-60, -50], [75, -60], [150, -14], [176, -14], [228, 45], [228, 78], [215, 140], [205, 198], [170, 198], [120, 183], [60, 160], [-60, 140], [-75, 45]];
const NONE = 0, CENTRAL = 1, IN_FORUM = 2, WATER = 3, COVERED = 4;

module.exports = function coverage(Rome, plan) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of CENTRE) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL), grid = new Uint8Array(W * H);
  // Every cell with its middle inside the ring; outside the centre stays NONE.
  const fill = (ring, value, start) => {
    let a = Infinity, b = -Infinity;
    for (const p of ring) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
    for (let j = Math.max(0, Math.ceil((a - z0) / CELL - 0.5)); j < H && z0 + (j + 0.5) * CELL <= b; j++) {
      const z = z0 + (j + 0.5) * CELL, xs = [];
      for (let k = 0; k < ring.length; k++) {
        const p = ring[k], q = ring[(k + 1) % ring.length];
        if ((p[1] > z) !== (q[1] > z)) xs.push(p[0] + (z - p[1]) / (q[1] - p[1]) * (q[0] - p[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let i = Math.max(0, Math.ceil((xs[k] - x0) / CELL - 0.5)); i < W && x0 + (i + 0.5) * CELL <= xs[k + 1]; i++) if (start || grid[i + j * W] !== NONE) grid[i + j * W] = value;
      }
    }
  };
  const box = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  fill(CENTRE, CENTRAL, true);
  fill(FORUM, IN_FORUM);
  for (const s of Rome.occupancy.shapes(plan)) if (s.kind === 'waters') fill(s.ring || box(s.rect), WATER);
  let land = 0;
  for (const v of grid) if (v === CENTRAL || v === IN_FORUM) land++;
  for (const s of Rome.occupancy.shapes(plan)) if (s.kind !== 'waters') fill(s.ring || box(s.rect), COVERED);
  for (const z of plan.records('neighbourhoods')) fill(z.polygon, COVERED);
  for (const f of plan.records('footprints')) fill(f.polygon, COVERED);
  for (const m of plan.records('landmarks')) {
    if (!m.position) continue;
    for (const r of Rome.foundations.shadow(m).concat(Rome.occupancy.courts(m), Rome.foundations.cover(m))) fill(box(r), COVERED);
    if (!m.pad || m.pad.shape !== 'rect') continue;
    const h = (m.headingDeg || 0) * Math.PI / 180, c = Math.cos(h), s = Math.sin(h);
    fill([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [m.position[0] + u * m.pad.a * c - v * m.pad.b * s, m.position[1] + u * m.pad.a * s + v * m.pad.b * c]), COVERED);
  }
  let bare = 0, forum = 0;
  const patches = [], stack = [];
  for (let c = 0; c < grid.length; c++) {
    if (grid[c] === IN_FORUM) { forum++; continue; }
    if (grid[c] !== CENTRAL) continue;
    let n = 0;
    grid[c] = COVERED; stack.push(c);
    while (stack.length) {
      const k = stack.pop(), i = k % W;
      n++;
      for (const m of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (m >= 0 && m < grid.length && grid[m] === CENTRAL) { grid[m] = COVERED; stack.push(m); }
    }
    bare += n;
    patches.push({ m2: n * CELL * CELL, x: x0 + (c % W + 0.5) * CELL, z: z0 + (Math.floor(c / W) + 0.5) * CELL });
  }
  patches.sort((a, b) => b.m2 - a.m2);
  return { land: land * CELL * CELL, bare: bare * CELL * CELL, forum: forum * CELL * CELL, patches };
};

/** Whether a point lies in the Forum Romanum or within `by` metres of it. */
module.exports.nearForum = (Rome, x, z, by) => Rome.geom.pointInRing(x, z, FORUM) || FORUM.some((p, i) => Rome.geom.distToSegment(x, z, p, FORUM[(i + 1) % FORUM.length]).d < by);
/** Whether a point lies in the centre. */
module.exports.inCentre = (Rome, x, z) => Rome.geom.pointInRing(x, z, CENTRE);
