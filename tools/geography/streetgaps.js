#!/usr/bin/env node
/**
 * Counts the places where a street's outer edge hangs over the ground, and those
 * where the ground hangs over the street's edge, with the game's own code (no
 * browser). Run it after a change to streets, the ground, src/world/terrain.js or
 * src/world/roads.js. From the repository root:
 *
 *     node tools/geography/streetgaps.js [--list]
 *
 * Every street and junction is drawn as the game draws it. At each sample of an
 * edge, half way to the next, and along the corners of junctions, the lowest
 * point of the faces that stand on the outer edge is compared with the drawn
 * ground just outside it, wherever that ground is not under something else. A
 * gap is a foot more than 2 cm above the ground. The other way round, the
 * highest point of those faces is compared with the same ground: the drawn
 * ground is not exactly the height field the streets are laid on, and where it
 * stands more than 2 cm above everything on the edge, its cut edge hangs open
 * over the paving (the street's kerb against higher ground, `up` in
 * `Rome.roads.margins`, is there to close it). It prints how many there are of
 * each, the triangles the streets take, and with --list the streets that have
 * them. Exit status 1 if there are any.
 */
process.argv.splice(2, 0, '--around', '1e9,1e9,1'); // perf.js boots the plan and builds no chunk
const log = console.log;
console.log = () => {};
const { Rome, plan, terrain } = require('../perf.js');
console.log = log;

const material = new Proxy({}, { get: (t, k) => (k === 'ways' ? null : [1, 1, 1]) }); // no paving of the owners' own: it changes no edge
const mb = new Rome.massing.MeshBuilder();
mb.detail = 'near';
const t0 = Date.now();
for (const chunk of plan.chunks.values()) {
  for (const part of chunk.streetParts) Rome.roads.drawPiece(mb, part, terrain, material, [1, 1, 1]);
  for (const j of chunk.junctions) Rome.roads.drawJunction(mb, j.node, terrain, material, [1, 1, 1]);
}
const ms = Date.now() - t0;

// The upright faces, by 4 m cell: each as the line it stands on, from [x, z, y of its foot] to the same.
const B = 4, REACH = 0.35, grid = new Map(), p = mb.pos.subarray(0, mb.count * 3);
const key = (x, z) => Math.floor(x / B) + ',' + Math.floor(z / B);
for (let t = 0; t < p.length; t += 9) {
  const v = [0, 3, 6].map((k) => [p[t + k], p[t + k + 2], p[t + k + 1]]);
  const flat = Math.abs((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]));
  if (flat > 1e-3) continue;
  for (let k = 0; k < 3; k++) {
    const a = v[k], b = v[(k + 1) % 3];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    const cells = new Set([key(a[0], a[1]), key(b[0], b[1]), key((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)]);
    for (const c of cells) { if (!grid.has(c)) grid.set(c, []); grid.get(c).push([a, b]); }
  }
}
/** The lowest and the highest point of the upright faces that stand within REACH of (x, z). */
const edgeNear = (x, z) => {
  let low = Infinity, high = -Infinity;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of grid.get(key(x + i * B, z + j * B)) || []) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz);
    if (t < -0.01 || t > 1.01 || Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) > REACH) continue;
    const y = a[2] + (b[2] - a[2]) * t;
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return [low, high];
};

const covered = (x, z) => !terrain.uncovered([[x - 0.02, z - 0.02], [x - 0.02, z + 0.02], [x + 0.02, z + 0.02], [x + 0.02, z - 0.02]]).length;
let tested = 0, gaps = 0, hangs = 0;
const streets = new Map(), under = new Map(); // by street: where its edge hangs over the ground, and where the ground hangs over its edge
const note = (map, id, by, x, z) => {
  const r = map.get(id) || { n: 0, worst: 0 };
  r.n++;
  if (by > r.worst) { r.worst = by; r.at = [x, z]; }
  map.set(id, r);
};
const test = (id, x, z) => {
  const ground = terrain.meshHeightAt(x, z);
  if (terrain.covered ? terrain.covered(x, z) : covered(x, z)) return;
  const [foot, head] = edgeNear(x, z);
  if (foot === Infinity) return;
  tested++;
  if (foot - ground >= 0.02) { gaps++; note(streets, id, foot - ground, x, z); }
  if (ground - head >= 0.02) { hangs++; note(under, id, ground - head, x, z); }
};
const OUT = 0.05;
for (const e of plan.roads.edges) if (!e.unseen) for (const side of [1, -1]) e.samples.forEach((s, i) => {
  const at = (q) => [q.x + q.nx * side * (q.half + OUT), q.z + q.nz * side * (q.half + OUT)];
  const a = at(s);
  test(e.record.id, a[0], a[1]);
  if (i + 1 < e.samples.length) { const b = at(e.samples[i + 1]); test(e.record.id, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
});
for (const n of plan.roads.nodes) for (const run of n.runs || []) for (const q of run.pts) {
  const l = Math.hypot(q[0] - n.x, q[1] - n.z) || 1, d = run.foot + OUT;
  test(n.ends[0].edge.record.id, q[0] + ((q[0] - n.x) / l) * d, q[1] + ((q[1] - n.z) / l) * d);
}
console.log(gaps + ' gaps at ' + tested + ' points along open street edges, on ' + streets.size + ' of ' + plan.records('streets').length + ' streets');
console.log(hangs + ' points where the ground stands open above the street\'s edge, on ' + under.size + ' streets');
console.log('streets: ' + p.length / 9 + ' triangles, drawn in ' + ms + ' ms');
if (process.argv.includes('--list')) {
  const list = (map, what) => { for (const [id, r] of [...map].sort((a, b) => b[1].worst - a[1].worst)) console.log(id + '  ' + r.n + ' points, ' + what + ' by up to ' + r.worst.toFixed(2) + ' m at ' + r.at.map((v) => v.toFixed(1)).join(', ')); };
  list(streets, 'edge above the ground');
  list(under, 'ground above the edge');
}
process.exit(gaps || hangs ? 1 : 0);
