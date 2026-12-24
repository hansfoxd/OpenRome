#!/usr/bin/env node
/**
 * Lays rural roads (road kind `vicinalis`) from the farms (world/farms.js) to the great roads.
 * From the repository root:
 *     node tools/ruralroads.js              lists what it would add
 *     node tools/ruralroads.js --write      adds the records to data/city/streets.js
 *     node tools/ruralroads.js --fresh      leaves out the roads it laid before and lays them anew (with --write: replaces them)
 *
 * The network grows from the great roads outward: of the farms that no road reaches yet, the one that is cheapest to reach is
 * joined next, to a great road or to a rural road that is there already, so that lanes branch and are shared. The way is
 * found on a 4 m grid. It keeps off everything that stands on the ground, prefers the headlands between the fields to the
 * fields, and level ground to slopes. Where two of these branches come close to each other they are joined, so that some
 * lanes lead through from one great road to another. The fields are then laid out again with the new roads (they are cut back
 * by them, never lost), and a farm that moved away from its road is joined once more.
 * Last, its own roads are cut back where they lead nowhere (`trim`): an end stays if it brings one to a farm's gate, or to a
 * field, meadow or wood that no other road comes near.
 * Roads drawn by hand are used like its own, and are never changed.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2), WRITE = args.includes('--write'), FRESH = args.includes('--fresh');
const log = console.log;
console.log = () => {};
process.argv.length = 2;
process.argv.push('--around', '99999,99999,1'); // perf.js loads the game's scripts and indexes the plan; it draws nothing
const { Rome, plan, terrain } = require('./perf.js');
console.log = log;

const MARK = 'tools/ruralroads.js';
const C = 4; // m, cell of the grid
const WIDTH = 3;
const REACHED = 12; // m from its gate to a road: the farm is joined
const KEEP = 3.4; // m from the middle of the road to anything that stands
const STEEPEST = 0.24;
const ALONG = 0.3; // what a metre along a rural road counts for, against one of new road
const APART = 28; // m between two junctions on a great road
const START = { via_publica: 0, via_monumentalis: 0, clivus: 200, vicus: 200, glareata: 350 }; // what it costs to begin at a road of a kind, m
const LINK = 110; // m, the longest road that joins two branches
const RK = Rome.roadkinds, R = Rome.farms.raster, b = plan.bounds;
const NX = Math.ceil((b.maxX - b.minX) / C), NZ = Math.ceil((b.maxZ - b.minZ) / C);
const W = Math.ceil((b.maxX - b.minX) / R.G), H = Math.ceil((b.maxZ - b.minZ) / R.G);
const own = (r) => r.kind === 'vicinalis' && (r.notes || '').startsWith(MARK);

const old = plan.records('streets').filter(own).map((r) => r.id);
if (FRESH) for (const id of old) plan.removeRecord('streets', id);
if (FRESH && old.length) plan.reindexStreets(true);

// ---- the ground
const raster = (rings) => { const g = new Uint8Array(W * H), xs = []; for (const r of rings) R.mark(b, W, H, g, r, xs); return g; };
const hardRings = [], arches = [];
for (const s of Rome.occupancy.shapes(plan)) {
  if (s.kind === 'farms' || s.kind === 'roads') continue;
  (s.kind === 'aqueducts' && s.record.structure === 'arcade' ? arches : hardRings).push(R.ringOf(s));
}
for (const c of plan.fill.cover) hardRings.push(c);
const hard = R.distance(raster(hardRings), W, H), under = R.distance(raster(arches), W, H);
const cellOf = (x, z) => Math.min(NZ - 1, Math.max(0, Math.floor((z - b.minZ) / C))) * NX + Math.min(NX - 1, Math.max(0, Math.floor((x - b.minX) / C)));
const middle = (k) => [b.minX + ((k % NX) + 0.5) * C, b.minZ + (Math.floor(k / NX) + 0.5) * C];
const at = (field, x, z) => { const i = Math.floor((x - b.minX) / R.G), j = Math.floor((z - b.minZ) / R.G); return i < 0 || j < 0 || i >= W || j >= H ? 0 : (field[j * W + i] * R.G) / 3; };
const high = new Float32Array(NX * NZ);
for (let k = 0; k < high.length; k++) { const p = middle(k); high[k] = terrain.heightAt(p[0], p[1]); }

let cost; // of a metre in each cell; 0: no way
/** The cost of every cell with the fields and farmyards as they are now. */
function survey(parcels) {
  const W2 = (p, u, v) => [p.cx + Math.cos(p.ang) * u - Math.sin(p.ang) * v, p.cz + Math.sin(p.ang) * u + Math.cos(p.ang) * v];
  const box = (p, q, m) => [[q.u0 - m, q.v0 - m], [q.u1 + m, q.v0 - m], [q.u1 + m, q.v1 + m], [q.u0 - m, q.v1 + m]].map(([u, v]) => W2(p, u, v));
  const fields = raster(parcels.map((p) => box(p, p, 0))), yards = R.distance(raster(parcels.filter((p) => p.stead).map((p) => box(p, p.stead, 0))), W, H);
  for (let k = 0; k < fields.length; k++) fields[k] = fields[k] ? 0 : 1;
  const deep = R.distance(fields, W, H); // how far inside a field
  cost = new Float32Array(NX * NZ);
  for (let k = 0; k < cost.length; k++) {
    const [x, z] = middle(k);
    if (x < b.minX + 6 || x > b.maxX - 6 || z < b.minZ + 6 || z > b.maxZ - 6 || at(hard, x, z) < KEEP || at(yards, x, z) < 2) continue;
    cost[k] = (1 + 2.6 * Math.min(1, at(deep, x, z) / 7)) * (at(under, x, z) < 2.5 ? 25 : 1);
  }
}

// ---- the network: for a cell on a road, what it costs from a great road, the point on the road, and the branch it is of
const net = new Map(), joins = [], reach = [];
let branches = 0;
function put(x, z, c, branch, rec) {
  reach.push([x, z]);
  const k = cellOf(x, z), was = net.get(k);
  if (!was || c < was.c) net.set(k, { c, x, z, branch, rec });
}
for (const e of plan.roads.edges) {
  const rural = RK.of(e.kind).rural;
  if (e.unseen || RK.of(e.kind).draw.stairs) continue;
  for (const s of e.samples) reach.push([s.x, s.z]);
  if (!rural && (START[e.kind] === undefined || /Castra/.test(e.record.name || ''))) continue; // not through the soldiers' camp
  const S = e.samples;
  for (let i = 0; i < S.length; i++) {
    if (rural) put(S[i].x, S[i].z, 100, -1, e.record); // drawn by hand, or laid before
    else if (Math.min(i, S.length - 1 - i) * 2 >= APART || S.length * 2 > 3 * APART && (i === 0 ? e.from : i === S.length - 1 ? e.to : { ends: [] }).ends.length === 1) put(S[i].x, S[i].z, START[e.kind], 0, e.record);
  }
}

/** Binary heap of [cost, cell]. */
class Heap {
  constructor() { this.a = []; }
  push(c, k) { const a = this.a; let i = a.length; a.push([c, k]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= c) break; a[i] = a[p]; i = p; } a[i] = [c, k]; }
  pop() { const a = this.a, top = a[0], x = a.pop(); if (a.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= a.length) break; if (j + 1 < a.length && a[j + 1][0] < a[j][0]) j++; if (a[j][0] >= x[0]) break; a[i] = a[j]; i = j; } a[i] = x; } return top; }
  get size() { return this.a.length; }
}
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].map(([i, j]) => [i, j, Math.hypot(i, j) * C]);

/** The cheapest ways from a set of cells, found outward from it. The set may grow in between: what was found is then bettered from there. */
class Search {
  constructor(from) {
    this.best = new Float32Array(NX * NZ).fill(Infinity);
    this.back = new Int32Array(NX * NZ).fill(-1);
    this.heap = new Heap();
    for (const [c, k] of from) this.add(c, k);
  }
  add(c, k) { c = Math.fround(c); if (c < this.best[k]) { this.best[k] = c; this.back[k] = -1; this.heap.push(c, k); } }
  /** Goes on to the next cell for which `goal(cell)` holds: its cells from the set, or null if there is none within `most`. */
  next(goal, most) {
    const { best, back, heap } = this;
    while (heap.size) {
      const [c, k] = heap.pop();
      if (c > best[k]) continue;
      if (c > most) return null;
      const i = k % NX, j = (k - i) / NX;
      for (const [di, dj, len] of NEXT) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
        const n = nj * NX + ni, into = cost[n] || (goal(n) ? 1 : 0);
        if (!into || c + len >= best[n]) continue;
        const grade = Math.abs(high[n] - high[k]) / len;
        if (grade > STEEPEST) continue;
        if (Math.abs(di) + Math.abs(dj) === 3 && !(cost[(j + (dj >> 1)) * NX + i + (di >> 1)] && cost[(j + ((dj + 1) >> 1)) * NX + i + ((di + 1) >> 1)])) continue;
        const d = Math.fround(c + len * into * (1 + (grade / 0.09) ** 2));
        if (d < best[n]) { best[n] = d; back[n] = k; heap.push(d, n); }
      }
      if (goal(k)) { const cells = [k]; while (back[cells[0]] >= 0) cells.unshift(back[cells[0]]); return cells; }
    }
    return null;
  }
}

/** Douglas-Peucker. */
function simplify(p, tol) {
  if (p.length < 3) return p;
  let w = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = Rome.geom.distToSegment(p[i][0], p[i][1], p[0], p[p.length - 1]).d; if (d > w) { w = d; at = i; } }
  return w <= tol ? [p[0], p[p.length - 1]] : simplify(p.slice(0, at + 1), tol).slice(0, -1).concat(simplify(p.slice(at), tol));
}
const clear = (pts) => Rome.roadnet.curve(pts, 1).every((p) => at(hard, p[0], p[1]) >= 2.2);
/** The points of a road through `cells` from `a` to `z`. */
function course(cells, a, z) {
  const mid = cells.slice(1, -1).map(middle), raw = [a].concat(mid, [z]);
  for (const tol of [3.2, 2.2, 1.4, 0.7]) {
    const pts = simplify(raw, tol).map((p) => p.map((v) => Math.round(v * 10) / 10));
    if (pts.length > 1 && clear(pts)) return pts;
  }
  return raw.map((p) => p.map((v) => Math.round(v * 10) / 10));
}

const made = [], length = (pts) => Rome.geom.pathLength(Rome.roadnet.curve(pts, 2));
const titleOf = (rec) => rec.name || (RK.of(rec.kind).arcaded ? 'a great road' : 'a street');
/** Adds the road through `cells`, which begin on the network at `s`, and end at `z`. */
function lay(cells, s, z, note) {
  const pts = course(cells, [s.x, s.z], z);
  let branch = s.branch;
  if (!RK.of(s.rec.kind).rural) { // a junction on a great road: none other close to it
    branch = ++branches;
    joins.push(titleOf(s.rec));
    for (const [k, n] of net) if (n.rec === s.rec && Math.hypot(n.x - s.x, n.z - s.z) < APART) net.delete(k);
  }
  const end = s.rec.points && made.includes(s.rec) && s.rec.points[s.rec.points.length - 1];
  let rec, from;
  if (end && Math.hypot(end[0] - s.x, end[1] - s.z) < 3 && clear(s.rec.points.concat(pts.slice(1)))) { // where a lane ends the new one goes on from it
    rec = s.rec;
    from = rec.points.length - 1;
    rec.points.push(...pts.slice(1));
  } else {
    rec = {
      id: Rome.schema.nextId('streets', plan.records('streets')), points: pts, width: WIDTH, kind: 'vicinalis', category: 'street',
      description: 'A country lane of beaten earth between the farms and ' + (branch > 0 ? joins[branch - 1].replace(/^Via/, 'the Via') : 'the great roads') + '.', grade: 'D', sourceIds: [], notes: MARK + ': ' + note,
    };
    plan.addRecord('streets', rec);
    made.push(rec);
  }
  let c = s.c, last = null;
  fresh = new Set();
  for (const p of Rome.roadnet.curve(pts, 1.5)) {
    if (last) c += Math.hypot(p[0] - last[0], p[1] - last[1]) * ALONG;
    last = p;
    put(p[0], p[1], c, branch, rec);
    fresh.add(cellOf(p[0], p[1]));
  }
  return length(pts);
}

const SERVES = 8, OTHERS = 12; // m: an end serves a parcel this near it, if no other road comes this near the parcel
/** Cuts back the loose ends of its own roads that serve nothing. Returns how many were cut. */
function trim() {
  plan.reindexStreets(true);
  plan.derivedSources.farms = plan._indexAlone('farms');
  const edges = plan.roads.edges.filter((e) => !e.unseen), gates = new Rome.Tracks(plan, terrain, {}).gates(plan.roads);
  const off = (p, s) => { // m from place s to parcel p
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang), x = s.x - p.cx, z = s.z - p.cz, u = ca * x + sa * z, v = ca * z - sa * x;
    return Math.hypot(Math.max(p.u0 - u, 0, u - p.u1), Math.max(p.v0 - v, 0, v - p.v1));
  };
  let count = 0;
  for (const e of edges) {
    if (!own(e.record) || made.includes(e.record)) continue; // one laid now is for a farm, even if the fields then shift
    const loose = [e.from, e.to].map((n) => n.ends.length < 2);
    if (loose[0] === loose[1] || gates.some((g) => g.path.length && g.id === e.record.id && e.samples.some((s) => Math.hypot(s.x - g.path[g.path.length - 1].x, s.z - g.path[g.path.length - 1].z) < WIDTH))) continue;
    const tip = e.samples[loose[0] ? 0 : e.samples.length - 1], node = loose[0] ? e.to : e.from;
    if (tip && plan.derivedSources.farms.parcels.some((p) => off(p, tip) < SERVES && !edges.some((o) => o !== e && o.samples.some((s) => off(p, s) < OTHERS)))) continue;
    // what is left of the road ends at its last junction
    const pts = loose[0] ? e.record.points.slice().reverse() : e.record.points.slice(), line = Rome.roadnet.curve(pts, 1), from = (p) => line.reduce((best, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(line[best][0] - p[0], line[best][1] - p[1]) ? i : best), 0);
    const at = from([node.x, node.z]), rest = pts.filter((p) => from(p) < at - 2);
    count++;
    if (!rest.length) { gone.add(e.record.id); cutBack.delete(e.record); plan.removeRecord('streets', e.record.id); continue; }
    rest.push([node.x, node.z].map((v) => Math.round(v * 10) / 10));
    e.record.points = loose[0] ? rest.reverse() : rest;
    cutBack.add(e.record);
  }
  plan.reindexStreets(true);
  if (count) { // what was cut away is no road any more
    const left = [], there = (x, z) => left.some((p) => Math.abs(p[0] - x) < C && Math.abs(p[1] - z) < C);
    for (const e of plan.roads.edges) if (!e.unseen && !RK.of(e.kind).draw.stairs) for (const p of e.pts) left.push(p);
    for (const [k, n] of net) if (!there(n.x, n.z)) net.delete(k);
    reach.length = 0;
    for (const p of left) reach.push(p); // one by one: all the points of all the roads are too many to hand to `splice` at once
  }
  if (count) log('  ' + count + ' ends that led nowhere cut back');
  return count;
}

let fresh = new Set(); // the cells of the road laid last
const nearRoad = (g) => reach.some((p) => Math.abs(p[0] - g[0]) < REACHED && Math.hypot(p[0] - g[0], p[1] - g[1]) < REACHED);
let total = 0, none = [];
const cutBack = new Set(), gone = new Set(FRESH ? old : []);
for (let round = 1; round <= 8; round++) {
  const parcels = round === 1 && !FRESH ? plan.derivedSources.farms.parcels : plan._indexAlone('farms').parcels;
  survey(parcels);
  const wait = new Map(); // cell of the gate -> gate
  let farms = 0;
  for (const p of parcels) if (p.stead) { farms++; if (!nearRoad(p.stead.gate)) wait.set(cellOf(...p.stead.gate), p.stead.gate); }
  log('round ' + round + ': ' + farms + ' farms, ' + wait.size + ' without a road');
  if (!wait.size && !trim()) break;
  const before = made.length;
  let ways = null;
  while (wait.size) {
    ways = ways || new Search(Array.from(net, ([k, n]) => [n.c, k]));
    const cells = ways.next((k) => wait.has(k), 6000);
    if (!cells) break;
    const k = cells[cells.length - 1], gate = wait.get(k), s = net.get(cells[0]);
    wait.delete(k);
    if (cells.length > 1) total += lay(cells, s, gate, 'laid from the great roads to the farms over a 4 m grid, by the headlands where it can. Its course is inferred.');
    if (!RK.of(s.rec.kind).rural) ways = null; // a new junction, and none may be close to it: start again
    else for (const q of fresh) ways.add(net.get(q).c, q);
    for (const [q, g] of wait) if (nearRoad(g)) wait.delete(q);
  }
  none = Array.from(wait.values());
  if (round === 1) { // branches that come close to each other
    const seen = new Set(), ends = made.map((r) => r.points[r.points.length - 1]);
    for (const e of ends) {
      const n = net.get(cellOf(e[0], e[1]));
      if (!n || !(n.branch > 0)) continue;
      const other = (k) => { const m = net.get(k); return m && m.branch > 0 && m.branch !== n.branch && RK.of(m.rec.kind).rural && !seen.has([m.branch, n.branch].sort().join()); };
      const cells = new Search([[0, cellOf(e[0], e[1])]]).next(other, LINK * 1.6);
      if (!cells || cells.length < 4) continue;
      const m = net.get(cells[cells.length - 1]);
      seen.add([m.branch, n.branch].sort().join());
      total += lay(cells, n, [m.x, m.z], 'joins two lanes, so that one can pass from one great road to another. Its course is inferred.');
    }
    log('  ' + seen.size + ' links between branches');
  }
  plan.reindexStreets(true);
  if (made.length === before && none.length && !trim()) break;
}
for (const g of none) log('NO WAY to the farm at ' + g.map(Math.round).join(', '));
log(made.length + ' rural roads, ' + (total / 1000).toFixed(1) + ' km, from ' + joins.length + ' junctions: ' + Object.entries(joins.reduce((o, n) => { o[n] = (o[n] || 0) + 1; return o; }, {})).map(([n, k]) => n + ' ' + k).join(', '));

if (WRITE && (made.length || gone.size || cutBack.size)) {
  // One record a line, in the file's own style (as json.dumps writes it), so the diff is only these lines. Read again now: another hand may have changed it since.
  const py = (v) => Array.isArray(v) ? '[' + v.map(py).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).map((k) => JSON.stringify(k) + ': ' + py(v[k])).join(', ') + '}' : JSON.stringify(v);
  const file = path.join(ROOT, 'data/city/streets.js'), changed = new Map(Array.from(cutBack, (rec) => [rec.id, rec])), laid = made.filter((rec) => !gone.has(rec.id) && plan.get('streets', rec.id) === rec);
  let text = fs.readFileSync(file, 'utf8');
  const body = text.slice(0, text.lastIndexOf(']);')).split('\n').filter((l) => { const m = /^\{"id": "([^"]+)"/.exec(l); return l.trim() && !(m && gone.has(m[1])); }).map((l) => { const m = /^\{"id": "([^"]+)"/.exec(l), rec = m && changed.get(m[1]); return rec && !made.includes(rec) ? py(rec) + ',' : l; });
  const last = body.length - 1;
  body[last] = body[last].replace(/,\s*$/, '');
  text = body.join('\n') + (laid.length ? ',\n' + laid.map(py).join(',\n') : '') + '\n]);\n';
  fs.writeFileSync(file, text);
  log('wrote ' + path.relative(ROOT, file));
}
