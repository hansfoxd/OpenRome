#!/usr/bin/env node
/**
 * Lays footpaths (road kind `footpath`) from the modelled landmarks to the nearest
 * roads, and between landmarks that stand close together, as ordinary records in data/city/streets.js. They are
 * records, not fill: the person edits them in the game (the Roads tab of the builder) or in editor.html, and this tool
 * never touches one it made before. Run from the repository root, after the other geography steps:
 *
 *     node tools/footpaths.js           lists what it would add
 *     node tools/footpaths.js --write   adds the records to data/city/streets.js
 *
 * Then level the ground under the new ones: `node tools/ground.js --write`
 * (streets already in the terrain log are left alone).
 *
 * A path is the cheapest way over a 4 m grid: slope costs, steep ground (over 22 percent), water, walls, aqueducts,
 * other landmarks, footprints and roads are not crossed. Every cell gets a little noise in its cost so that the
 * paths wander. The cells are thinned to a few control points (the game draws a smooth curve through them) and
 * checked again along the curve. A landmark that a street already serves (a road within 12 m of its walls), an arch,
 * the test platform, the Colosseum (which stands in its own paved ring) and its ring of stones, and the Colossus and Meta Sudans (which stand in streets) are left out.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
// Run in this process's own context: a vm.createContext global makes every global lookup slow (the plan index took over 2 minutes).
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
for (const f of ['geo/frames', 'geo/geometry', 'plan/schema', 'plan/roadkinds', 'plan/roadnet', 'plan/groundshape', 'plan/mapgrid', 'plan/cityplan', 'world/terrain', 'world/models', 'world/roads', 'world/foundations', 'world/squares', 'world/occupancy', 'world/surfaces']) load('src/' + f + '.js');
const Rome = ctx.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);

const CELL = 4, SERVED = 12, MAX_GRADE = 0.22, LINK = 45, REACH = 280;
const SKIP = new Set(['lm-0001', 'lm-0002', 'lm-0038', 'lm-0039', 'lm-0046']);
const MARK = 'tools/footpaths.js';

// ---- what is in the way
const B = 16, grid = new Map();
const pip = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
for (const s of Rome.occupancy.shapes(plan)) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  if (s.rect) [x0, z0, x1, z1] = s.rect;
  else for (const p of s.ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  s.box = [x0, z0, x1, z1];
  for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
}
/** The shape at (x, z), or null. */
function shapeAt(x, z, margin = 0) {
  const l = grid.get(Math.floor(x / B) + ',' + Math.floor(z / B));
  if (!l) return null;
  for (const s of l) {
    const [x0, z0, x1, z1] = s.box;
    if (x < x0 - margin || x > x1 + margin || z < z0 - margin || z > z1 + margin) continue;
    if (s.rect) return s;
    if (pip(s.ring, x, z)) return s;
  }
  return null;
}
// A square (plaza) or open ground is walked across; a road may be entered where a path ends.
const WALK = new Set(['lm-0002', 'lm-0046']); // the paving test platform and the Colosseum's ring of stones
const walkable = (s) => (s.kind === 'footprints' && (s.record.type === 'plaza' || s.record.type === 'open')) || (s.kind === 'landmarks' && WALK.has(s.record.id));
const blockedPoint = (x, z, own) => { const s = shapeAt(x, z); return !!s && !walkable(s) && !(own && own(s)); };
const rawBlocked = (x, z, own) => blockedPoint(x, z, own) || [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some((d) => blockedPoint(x + d[0], z + d[1], own));

// ---- the road network: centreline samples
const samples = [];
for (const e of plan.roads.edges) for (const s of e.samples) samples.push({ x: s.x, z: s.z, half: s.half || 2, kind: e.record.kind || 'vicus', id: e.record.id });
const roadNear = (x, z, r) => samples.some((s) => Math.hypot(s.x - x, s.z - z) <= r + s.half);
const nearestRoad = (x, z) => { let b = null, d = 1e9; for (const s of samples) { const k = Math.hypot(s.x - x, s.z - z); if (k < d) { d = k; b = s; } } return b; };

// ---- targets
const rectDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
const targets = [];
for (const rec of plan.records('landmarks')) {
  if (SKIP.has(rec.id) || rec.passageHalf > 0 || !Rome.schema.isPoint(rec.position)) continue;
  const rects = Rome.foundations.cover(rec);
  if (!rects.length) continue;
  const box = rects.reduce((a, r) => [Math.min(a[0], r[0]), Math.min(a[1], r[1]), Math.max(a[2], r[2]), Math.max(a[3], r[3])], [1e9, 1e9, -1e9, -1e9]);
  targets.push({ rec, rects, box, dist: (x, z) => Math.min(...rects.map((r) => rectDist(r, x, z))) });
}
// Served: a road within SERVED m, or a square beside it that has a road beside it.
const squares = plan.records('footprints').filter((r) => r.type === 'plaza' && Array.isArray(r.polygon));
const served = (t) => samples.some((s) => t.dist(s.x, s.z) <= SERVED + s.half)
  || squares.some((q) => q.polygon.some((p) => t.dist(p[0], p[1]) <= 8) && q.polygon.some((p) => roadNear(p[0], p[1], 8)));

// ---- footpaths already laid (by this tool or by hand): goals to join, and links not to repeat
const existing = plan.records('streets').filter((r) => r.kind === 'footpath');
const made = []; // new records
const pathPoints = () => existing.concat(made).flatMap((r) => Rome.roadnet.curve(r.points, 4).map((p) => ({ x: p[0], z: p[1], half: (r.width || 2) / 2, id: r.id })));
const done = (key) => existing.concat(made).some((r) => (r.notes || '').includes(MARK + ' ' + key));

// ---- search: Dijkstra over the grid from the cells round the landmark to the first goal cell
function hash(i, j) { let h = Math.imul(i * 73856093 ^ j * 19349663, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
class Heap {
  constructor() { this.a = []; }
  push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
  get size() { return this.a.length; }
}
function route(from, isGoal, extraGoals) {
  const [bx0, bz0, bx1, bz1] = from.box;
  const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, R = Math.max(bx1 - bx0, bz1 - bz0) / 2 + REACH;
  const I0 = Math.floor((cx - R) / CELL), J0 = Math.floor((cz - R) / CELL), N = Math.ceil((2 * R) / CELL);
  const idx = (i, j) => (j - J0) * N + (i - I0);
  const ok = (i, j) => i >= I0 && j >= J0 && i < I0 + N && j < J0 + N;
  const cache = new Map();
  const free = (i, j) => { const k = idx(i, j); if (cache.has(k)) return cache.get(k); const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; const v = !rawBlocked(x, z) && terrain.heightAt(x, z) > 0.5; cache.set(k, v); return v; };
  const dist = new Map(), prev = new Map(), heap = new Heap();
  // sources: free cells round the landmark within 6 m of its walls
  for (let i = Math.floor((bx0 - 8) / CELL); i <= Math.floor((bx1 + 8) / CELL); i++) for (let j = Math.floor((bz0 - 8) / CELL); j <= Math.floor((bz1 + 8) / CELL); j++) {
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, d = from.dist(x, z);
    if (d > 0 && d <= 7 && ok(i, j) && free(i, j)) { dist.set(idx(i, j), 0); heap.push(0, [i, j]); }
  }
  while (heap.size) {
    const [d, [i, j]] = heap.pop();
    if (d > dist.get(idx(i, j))) continue;
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
    if (isGoal(x, z)) { const out = []; let c = [i, j]; while (c) { out.push([(c[0] + 0.5) * CELL, (c[1] + 0.5) * CELL]); c = prev.get(idx(c[0], c[1])); } return out.reverse(); }
    const h0 = terrain.heightAt(x, z);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (!ok(ni, nj) || !free(ni, nj)) continue;
      if (di && dj && !(free(i + di, j) && free(i, j + dj))) continue;
      const nx = (ni + 0.5) * CELL, nz = (nj + 0.5) * CELL, len = Math.hypot(di, dj) * CELL;
      const grade = Math.abs(terrain.heightAt(nx, nz) - h0) / len;
      if (grade > MAX_GRADE) continue;
      const nd = d + len * (1 + 10 * grade * grade / 0.05 * 0.05 * 20) * (0.85 + 0.3 * hash(ni, nj));
      const k = idx(ni, nj);
      if (nd < (dist.has(k) ? dist.get(k) : Infinity)) { dist.set(k, nd); prev.set(k, [i, j]); heap.push(nd, [ni, nj]); }
    }
  }
  return null;
}

// ---- cells to control points
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  let dm = 0, im = 0;
  const [a, b] = [pts[0], pts[pts.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / l; if (d > dm) { dm = d; im = i; } }
  if (dm <= tol) return [a, b];
  return simplify(pts.slice(0, im + 1), tol).slice(0, -1).concat(simplify(pts.slice(im), tol));
}
/** Rubs the staircase of grid cells smooth: three passes of a moving average, the two ends held. */
function smoothen(cells) {
  let c = cells.map((p) => p.slice());
  for (let pass = 0; pass < 3; pass++) c = c.map((p, i) => (i === 0 || i === c.length - 1 ? p : [(c[i - 1][0] + 2 * p[0] + c[i + 1][0]) / 4, (c[i - 1][1] + 2 * p[1] + c[i + 1][1]) / 4]));
  return c;
}
function control(cells, own) {
  const smooth = smoothen(cells);
  for (const [src, tol] of [[smooth, 3], [smooth, 1.8], [smooth, 1], [smooth, 0.6], [cells, 1], [cells, 0]]) {
    const pts = (tol ? simplify(src, tol) : src).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
    if (pts.length < 2) continue;
    const curve = Rome.roadnet.curve(pts, 2);
    if (curve.every((p) => !blockedPoint(p[0], p[1], own))) return pts;
  }
  return null;
}
const pathLen = (pts) => Rome.roadnet.curve(pts, 2).reduce((s, p, i, c) => s + (i ? Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]) : 0), 0);

function addPath(t, cells, to, key, why) {
  const own = (s) => s.record === t.rec || s.kind === 'roads';
  const ends = to.snap ? cells.concat([[to.snap.x, to.snap.z]]) : cells;
  const pts = control(ends, own);
  if (!pts) return false;
  const len = pathLen(pts);
  made.push({
    id: Rome.schema.nextId('streets', plan.records('streets').concat(made)),
    points: pts, name: 'Footpath ' + why, width: 2, kind: 'footpath', category: 'street',
    description: 'A footpath on foot between ' + t.rec.name + ' and ' + to.label + '.',
    grade: 'D', sourceIds: [],
    notes: MARK + ' ' + key + ': laid over a 4 m grid by cost (slope, buildings, water, walls); ' + Math.round(len) + ' m. Change it by hand: nothing regenerates it.',
  });
  return true;
}

// ---- 1: every landmark that no street serves gets a way to the nearest road (or to a footpath that reaches one)
const report = [];
for (const t of targets) {
  const key = t.rec.id + '>road';
  if (served(t)) { report.push('serves  ' + t.rec.id + ' ' + t.rec.name + ': a street is within ' + SERVED + ' m'); continue; }
  if (done(key)) { report.push('exists  ' + t.rec.id + ' ' + t.rec.name); continue; }
  const joins = pathPoints().filter((p) => t.dist(p.x, p.z) > 20);
  const goal = (x, z) => samples.some((s) => Math.hypot(s.x - x, s.z - z) <= s.half + 3.5) || joins.some((p) => Math.hypot(p.x - x, p.z - z) <= 2.5);
  const cells = route(t, goal);
  if (!cells) { report.push('NONE    ' + t.rec.id + ' ' + t.rec.name + ': no way within ' + REACH + ' m'); continue; }
  const last = cells[cells.length - 1], r = nearestRoad(last[0], last[1]);
  const joinsFootpath = !samples.some((s) => Math.hypot(s.x - last[0], s.z - last[1]) <= s.half + 3.5);
  const to = joinsFootpath ? { label: 'another footpath' } : { label: 'the ' + (r.kind === 'vicus' ? 'street' : r.kind.replace('_', ' ')) + ' ' + r.id, snap: { x: r.x, z: r.z } };
  const ok = addPath(t, cells, to, key, 'to ' + t.rec.name);
  report.push((ok ? 'path    ' : 'NONE    ') + t.rec.id + ' ' + t.rec.name + (ok ? ': ' + Math.round(pathLen(made[made.length - 1].points)) + ' m, ' + made[made.length - 1].points.length + ' points' : ': the curve would cross something'));
}

// ---- 2: neighbours that stand close together, and are not yet joined, get a path between them (nearest neighbour only)
for (const t of targets) {
  let best = null;
  for (const o of targets) {
    if (o === t) continue;
    const d = Math.min(...o.rects.map((r) => Math.min(...t.rects.map((q) => Math.hypot(Math.max(r[0] - q[2], q[0] - r[2], 0), Math.max(r[1] - q[3], q[1] - r[3], 0))))));
    if (d >= 10 && d <= LINK && (!best || d < best.d)) best = { o, d };
  }
  if (!best) continue;
  const key = t.rec.id + '>' + best.o.rec.id, rev = best.o.rec.id + '>' + t.rec.id;
  if (done(key) || done(rev)) continue;
  // already joined: a footpath that ends within 12 m of both
  const fp = existing.concat(made);
  if (fp.some((r) => [r.points[0], r.points[r.points.length - 1]].some((p) => t.dist(p[0], p[1]) <= 12) && r.points.some((p) => best.o.dist(p[0], p[1]) <= 12))) continue;
  const cells = route(t, (x, z) => best.o.dist(x, z) > 0 && best.o.dist(x, z) <= 5);
  if (!cells) { report.push('NONE    ' + key + ': no way between them'); continue; }
  if (cells.length < 4) continue; // they touch: no path needed
  const ok = addPath(t, cells, { label: best.o.rec.name }, key, 'from ' + t.rec.name + ' to ' + best.o.rec.name);
  report.push((ok ? 'link    ' : 'NONE    ') + key + (ok ? ': ' + Math.round(pathLen(made[made.length - 1].points)) + ' m' : ': the curve would cross something'));
}

console.log(report.join('\n'));
console.log('\n' + made.length + ' footpaths, ' + Math.round(made.reduce((s, r) => s + pathLen(r.points), 0)) + ' m');
if (process.argv.includes('--write') && made.length) {
  // Append in the file's own style (one record a line, as json.dumps writes it), so the diff is only the new lines.
  const py = (v) => Array.isArray(v) ? '[' + v.map(py).join(', ') + ']' : v && typeof v === 'object'
    ? '{' + Object.keys(v).map((k) => JSON.stringify(k) + ': ' + py(v[k])).join(', ') + '}' : JSON.stringify(v);
  const file = path.join(ROOT, 'data/city/streets.js');
  const text = fs.readFileSync(file, 'utf8');
  const end = text.lastIndexOf(']);');
  const body = text.slice(0, end).replace(/\n*$/, '');
  fs.writeFileSync(file, body + ',\n' + made.map((r) => py(r)).join(',\n') + '\n]);\n');
  console.log('wrote ' + path.relative(ROOT, file));
}
