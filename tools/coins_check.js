#!/usr/bin/env node
/**
 * Checks the lost coins (data/city/coins.js) without a browser. From the repository root:
 *
 *     node tools/coins_check.js              all of them (about a minute)
 *     node tools/coins_check.js coin-03      just this one
 *
 * Every coin has its texts, and one can walk to it: from its place the floor is followed in steps of half a metre, past the walls of the
 * houses, the monuments and their rooms, until a street is reached. It fails when the floor is not at the height of the record any
 * more, when a body does not fit there, when no street is reached, or when another coin lies within 300 m: each has a part of the city
 * of its own. Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const STEP = 0.5, FAR = 220; // m: the grid that is walked, and how far from the coin a street may be
const APART = 300; // m: the least between two coins
const RISE = 0.45, OFF = 0.6, BODY = 0.35, OVER = 0.45, TALL = 1.75; // m: the highest step, the floor from the record, the body
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models', 'data/interiors']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
load('data/textures.js');
// what the game loads, in its order, less the parts that need a screen (as in walk_check.js)
const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player|world)|world\/(roadhandles|gizmo)/;
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) {
  try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; }
}
const Rome = ctx.Rome, only = process.argv.slice(2);
const plan = new Rome.CityPlan(Rome.data.snapshot()), terrain = new Rome.Terrain(plan);
plan.useGround(terrain);
const solids = new Rome.CollisionWorld(), built = new Set();

/** Makes what stands round (x, z) solid. */
function build(x, z) {
  for (const c of plan.chunks.values()) {
    const p = plan.chunkCentre(c.col, c.row), half = plan.chunkSize / 2 + 3;
    if (built.has(c.key) || Math.abs(x - p[0]) > half || Math.abs(z - p[1]) > half) continue;
    built.add(c.key);
    const mesh = Rome.massing.buildChunkMesh(c, terrain, {}, {}, 'near');
    if (mesh && mesh.userData.collision) solids.add(c.key, mesh.userData.collision);
  }
}
// A model is solid as a whole with the chunk of its landmark, which may be far from the coin; its rooms are a mesh of their own.
const boxes = plan.records('landmarks').map((rec) => ({ rec, r: (Rome.modelBox(rec.modelId) || { r: 0 }).r }));
function around(x, z) {
  for (const { rec, r } of boxes) if (Math.hypot(rec.position[0] - x, rec.position[1] - z) < r + 5) {
    build(...rec.position);
    if (Rome.interiors.has(rec.modelId) && !built.has(rec.id)) { built.add(rec.id); solids.add('inside ' + rec.id, Rome.interiors.mesh(rec, terrain, {}).userData.collision || []); }
  }
}

const streets = [];
for (const r of plan.records('streets')) for (let i = 1; i < (r.points || []).length; i++) streets.push([r.points[i - 1], r.points[i], (r.width || 4) / 2]);

/** The floor a body steps on at (x, z) coming from height `y`, or null. */
function floor(x, z, y, most) {
  const h = terrain.heightAt(x, z), c = solids.groundAt(x, z, y + most), f = c > h || (c > y - most && terrain.covered(x, z)) ? c : h;
  if (Math.abs(f - y) > most || solids.insideAt(x, z, f + OVER) > f || solids.pushOut({ x, z }, BODY, f + OVER, f + TALL)) return null;
  return f;
}

/** Walks from the coin to the nearest street, cell by cell. Returns the metres walked, or what went wrong as text. */
function walk([x0, y0, z0]) {
  around(x0, z0); build(x0, z0);
  const start = floor(x0, z0, y0, OFF);
  if (start === null) return 'nobody can stand at it: the floor has moved from ' + y0 + ' m, or something is in the way';
  const near = streets.filter(([a, b]) => Rome.geom.distToSegment(x0, z0, a, b).d < FAR), seen = new Set(['0,0']), next = [[0, 0, start, 0]];
  for (let k = 0; k < next.length; k++) {
    const [i, j, y, n] = next[k], x = x0 + i * STEP, z = z0 + j * STEP;
    if (near.some(([a, b, w]) => Rome.geom.distToSegment(x, z, a, b).d < w) && Math.abs(y - terrain.heightAt(x, z)) < RISE) return n * STEP;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = i + a + ',' + (j + b), u = x + a * STEP, v = z + b * STEP;
      if (seen.has(key) || Math.hypot(u - x0, v - z0) > FAR) continue;
      seen.add(key);
      build(u, v);
      const f = floor(u, v, y, RISE);
      if (f !== null) next.push([i + a, j + b, f, n + 1]);
    }
  }
  return 'no street is reached from it; ' + next.length * STEP * STEP + ' square metres round it are closed in';
}

let bad = 0;
const ids = new Set();
for (const r of Rome.data.get('coins')) {
  if (only.length && !only.includes(r.id)) continue;
  const faults = ['name', 'legend', 'place', 'clue', 'story'].filter((k) => typeof r[k] !== 'string' || !r[k]).map((k) => 'no ' + k);
  if (!/^coin-\d\d$/.test(r.id) || ids.has(r.id)) faults.push('the id is not a new coin-00');
  ids.add(r.id);
  for (const o of Rome.data.get('coins')) if (o !== r && Math.hypot(o.pos[0] - r.pos[0], o.pos[2] - r.pos[2]) < APART) faults.push(o.id + ' lies within ' + APART + ' m');
  const went = Array.isArray(r.pos) && r.pos.length === 3 && r.pos.every(Number.isFinite) && plan.walkable(r.pos[0], r.pos[2], 0) ? walk(r.pos) : 'no place in the city';
  if (typeof went === 'string') faults.push(went);
  console.log((faults.length ? 'FAIL  ' : 'ok    ') + r.id + ' ' + r.name + ', ' + r.place + ': ' + (faults.join('; ') || went.toFixed(0) + ' m on foot to a street'));
  if (faults.length) bad++;
}
process.exit(bad ? 1 : 0);
