#!/usr/bin/env node
/**
 * Checks the doors and gates (world/doors.js) with the game's own walking body and collision,
 * no browser. From the repository root:
 *
 *     node tools/doors_check.js                       every door of a landmark, and those of the houses round the Forum
 *     node tools/doors_check.js lm-0023               just this landmark
 *     node tools/doors_check.js --landmarks           every landmark
 *     node tools/doors_check.js --box=x0,z0,x1,z1     the houses there
 *     node tools/doors_check.js --list                also the doors that are right
 *
 * For each door: the leaves its model was built with are gone; a body that walks at it is stopped while it is shut and gets
 * through while it is open, from the outside in; the opening has a floor where the table says and is as high. For all of them:
 * no road runs through a door, since the people and the carts keep to the roads, nor the round of a character. Exit status 1 if one fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
if (process.argv.length === 2) { // the landmarks and the houses in a process each: both do not fit in the memory of a small machine
  const runs = ['--landmarks', '--box=-250,-150,350,350'].map((a) => cp.spawnSync(process.execPath, [__filename, a], { stdio: 'inherit' }).status);
  process.exit(runs.some((s) => s !== 0) ? 1 : 0);
}
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models', 'data/interiors']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
load('data/textures.js');
const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player)|world\/(roadhandles|gizmo)/;
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) {
  try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; }
}
const Rome = ctx.Rome, D = Rome.doors;
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), list = process.argv.includes('--list');
const boxArg = process.argv.find((a) => a.startsWith('--box='));
const box = boxArg && boxArg.slice(6).split(',').map(Number);
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);
let bad = 0, good = 0;
const all = [];

const say = (d, faults, note) => {
  if (faults.length) { bad++; console.log('FAIL  ' + d.id + ' (' + d.of + '): ' + faults.join('; ') + '   ' + note); } else { good++; if (list) console.log('ok    ' + d.id + ' (' + d.of + ')   ' + note); }
};

/** Walks a body from (x, z) straight on along (dx, dz) for `far` metres; how far it got. */
function walk(solids, x, y, z, dx, dz, far) {
  const C = Rome.C, player = C.PlayerControlled(), body = C.Body(), t = C.Transform(), v = C.Velocity(), eye = C.CameraTarget();
  const world = { each: (keys, fn) => fn(1, player, body, t, v), get: () => eye };
  const system = new Rome.systems.PlayerBodySystem(plan, terrain, solids);
  t.x = x; t.y = y; t.z = z;
  for (let i = 0; i < (far / player.walkSpeed) * 60 * 1.6; i++) {
    const left = far - ((t.x - x) * dx + (t.z - z) * dz);
    if (left < 0.05) break;
    body.wishX = dx * player.walkSpeed; body.wishZ = dz * player.walkSpeed;
    system.update(1 / 60, world);
  }
  return [(t.x - x) * dx + (t.z - z) * dz, t.y];
}

/** `solids`: the city round door `d`, without the door. `off`: m beside the middle to walk, for a door of two leaves. */
function check(d, solids) {
  const faults = [], out = 0.9, len = D.reach(d) + D.thick(d), far = out + len + 0.7, at = (n) => [d.x + d.ox * n, d.z + d.oz * n];
  const floor = (n) => { const p = at(n); return Math.max(solids.groundAt(p[0], p[1], d.y + 1.2), terrain.covered(p[0], p[1]) ? -1e9 : terrain.heightAt(p[0], p[1])); };
  const f = [out, 0, -len * 0.6].map((n) => floor(n) - d.y), roof = solids.ceilingAt ? solids.ceilingAt(...at(0), d.y + 1) - d.y : NaN;
  const note = 'floor ' + f.map((v) => v.toFixed(2)).join(' ') + ', lintel ' + roof.toFixed(2) + ' of ' + d.h;
  if (f[1] < -0.2 || f[1] > (d.kind === 'landmarks' ? 0.2 : 0.5)) faults.push('its floor is ' + f[1].toFixed(2) + ' m off');
  if (roof < d.h - 0.12 || (roof > d.h + 0.35 && roof < 1e3 && !d.arch && d.kind === 'landmarks')) faults.push('the opening is ' + roof.toFixed(2) + ' m high, the door ' + d.h);
  const p = at(out), y = d.y + Math.max(f[0], -2);
  // straight on, and beside a column before the middle: the best of them
  const go = () => Math.max(...[0, 0.25, -0.25].map((u) => walk(solids, p[0] + d.ax * d.w * u, y + 0.05, p[1] + d.az * d.w * u, -d.ox, -d.oz, far)[0]));
  const bare = go(); // as it was without a door
  for (const [state, open] of [['shut', 0], ['open', 1]]) {
    solids.add('door', D.solid(d, open));
    const got = go();
    if (state === 'shut' && got > out) faults.push('one walks through it when it is shut');
    if (state !== 'open' || got >= out + 0.6) continue;
    if (bare >= out + 0.6) faults.push('one gets only ' + (got - out).toFixed(2) + ' m past it when it is open');
    else console.log('note  ' + d.id + ' (' + d.of + '): one cannot walk in there, with or without a door: something stands before it');
  }
  solids.remove('door');
  say(d, faults, note);
}

const MESH = (c) => Rome.massing.buildChunkMesh(c, terrain, {}, {}, 'near');
for (const rec of plan.records('landmarks')) {
  if (!D.MODELS[rec.modelId]) continue;
  const doors = D.ofLandmark(rec, terrain);
  all.push(...doors);
  if (only.length ? !only.includes(rec.id) : boxArg) continue;
  // the leaves the model came with
  const raw = Rome.data.get('model/' + rec.modelId).parts.L0, left = Rome.models.get(rec.modelId).L0, tris = (parts) => parts.reduce((s, p) => s + p.indices.length / 3, 0);
  const were = raw.reduce((s, p) => s + Buffer.from(p.indices, 'base64').length / 6, 0), gone = were - tris(left), boxes = D.MODELS[rec.modelId].flatMap(D.folded).length;
  if (gone < boxes * 8 || gone > boxes * 14) { bad++; console.log('FAIL  ' + rec.id + ': ' + gone + ' triangles of folded leaves taken out of the model, for ' + boxes + ' leaves'); }
  const solids = new Rome.CollisionWorld();
  for (const c of plan.chunks.values()) {
    const p = plan.chunkCentre(c.col, c.row), half = plan.chunkSize / 2 + 12;
    if (!c.landmarks.includes(rec) && !doors.some((d) => Math.abs(d.x - p[0]) < half && Math.abs(d.z - p[1]) < half)) continue;
    const mesh = MESH(c);
    if (mesh && mesh.userData.collision) solids.add(c.key, mesh.userData.collision);
  }
  if (Rome.interiors.has(rec.modelId)) solids.add('inside', Rome.interiors.mesh(rec, terrain, {}).userData.collision);
  for (const d of doors) check(d, solids);
}

if (box) {
  const kinds = {};
  for (const c of plan.chunks.values()) {
    const p = plan.chunkCentre(c.col, c.row);
    if (p[0] < box[0] || p[0] > box[2] || p[1] < box[1] || p[1] > box[3]) continue;
    const mesh = MESH(c), doors = (mesh && mesh.userData.doors) || [];
    if (!doors.length) continue;
    const solids = new Rome.CollisionWorld();
    solids.add(c.key, mesh.userData.collision);
    for (const d of doors) { kinds[d.of] = (kinds[d.of] || 0) + 1; all.push(d); check(d, solids); }
  }
  console.log('doors of houses there:', kinds);
}

const ids = new Set();
for (const d of all) { if (ids.has(d.id)) { bad++; console.log('FAIL  two doors with the id ' + d.id); } ids.add(d.id); }
// the roads, and the rounds of the people with a name
const ways = ((plan.roads && plan.roads.edges) || []).map((e) => ['the road ' + (e.record ? e.record.id : e.id || '?'), e.samples || []]);
for (const r of plan.records('characters') || []) if (Array.isArray(r.route)) ways.push([r.id, [r.position, ...r.route, r.position].filter(Rome.schema.isPoint).map(([x, z]) => ({ x, z }))]);
for (const [who, S] of ways) {
  for (let i = 0; i + 1 < S.length; i++) for (const d of all) {
    const a = S[i], b = S[i + 1];
    if (Math.abs(a.x - d.x) > 12 || Math.abs(a.z - d.z) > 12) continue;
    const n0 = (a.x - d.x) * d.ox + (a.z - d.z) * d.oz, n1 = (b.x - d.x) * d.ox + (b.z - d.z) * d.oz;
    if (n0 * n1 > 0 || n0 === n1) continue;
    const t = n0 / (n0 - n1), u = (a.x + (b.x - a.x) * t - d.x) * d.ax + (a.z + (b.z - a.z) * t - d.z) * d.az;
    if (Math.abs(u) < d.w / 2 + 0.3 && Math.abs(terrain.heightAt(d.x, d.z) - d.y) < 1.5) { bad++; console.log('FAIL  ' + who + ' goes through ' + d.id + ' (' + d.of + ')'); }
  }
}
console.log(good + ' doors right, ' + bad + ' faults');
process.exit(bad ? 1 : 0);
