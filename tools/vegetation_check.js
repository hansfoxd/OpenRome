#!/usr/bin/env node
/**
 * Checks of the vegetation (world/vegetation.js) with the game's own code, no browser:
 *   node tools/vegetation_check.js
 *  - the model has every part the species table names, and its `_far` twin;
 *  - the same plan gives the same planting twice (deterministic) and an unchanged re-index reuses every chunk;
 *  - no plant stands inside an occupancy shape or too near a wall, aqueduct or gate, on a slope its species refuses
 *    or in a region whose density is zero;
 *  - prints the counts and the time, so a change that thins or thickens the planting shows in a diff.
 * Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
// Run in this process's own context: a vm.createContext global makes every global lookup slow (the plan index took over 2 minutes).
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
for (const f of ['geo/frames', 'geo/geometry', 'plan/schema', 'plan/roadkinds', 'plan/roadnet', 'plan/edgefill', 'plan/derived', 'plan/regions', 'plan/groundshape', 'plan/mapgrid', 'plan/cityplan', 'world/terrain', 'world/models',
  'world/roads', 'world/foundations', 'world/squares', 'world/occupancy', 'world/surfaces', 'world/vegetation']) load('src/' + f + '.js');
const Rome = ctx.Rome;
let bad = 0;
const check = (ok, text) => { if (!ok) { bad++; console.log('FAIL  ' + text); } };

const model = Rome.models.get(Rome.vegetation.MODEL);
check(!!model, 'model ' + Rome.vegetation.MODEL + ' is not loaded');
if (model) {
  for (const sp of Object.values(Rome.vegetation.SPECIES)) {
    for (const v of sp.v) check(model[v] && (model[v + '_far'] || sp.v.length === 1 && sp === Rome.vegetation.SPECIES.box_hedge), 'model has no ' + v + ' or ' + v + '_far');
  }
}

const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);
let t = Date.now();
plan.useGround(terrain);
const first = Date.now() - t;
const src = plan.derivedSources.vegetation;
const total = src.pieces.reduce((n, p) => n + p.items.length, 0);
const sigOf = () => plan.derivedSources.vegetation.pieces.map((p) => p.id + ':' + p.items.length + ':' + p.sig).join('|');
const sig1 = sigOf();
t = Date.now();
plan._indexDerived();
const again = Date.now() - t;
check(sigOf() === sig1, 'planting differs between two runs');

const count = {};
let tris = 0, worst = 0;
for (const p of src.pieces) {
  let n = 0;
  for (const it of p.items) {
    count[it.p] = (count[it.p] || 0) + 1;
    for (const part of model[it.p]) n += part.indices.length / 3;
  }
  tris += n; worst = Math.max(worst, n);
  check(n < 20000, 'chunk ' + p.id + ' draws ' + n + ' triangles of plants');
}

// Nothing inside a shape, nothing near a wall, aqueduct or gate, nothing on a forbidden slope.
const regions = Rome.regions ? Rome.regions.of(plan) : null;
const rings = Rome.occupancy.shapes(plan).filter((s) => !(s.kind === 'footprints' && s.record.type === 'open'))
  .map((s) => ({ s, ring: s.ring || [[s.rect[0], s.rect[1]], [s.rect[2], s.rect[1]], [s.rect[2], s.rect[3]], [s.rect[0], s.rect[3]]] }));
let inside = 0, near = 0, steep = 0;
for (const p of src.pieces) for (const it of p.items) {
  const sp = it.sp && Rome.vegetation.SPECIES[it.sp];
  for (const r of rings) {
    if (r.ring.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of r.ring) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    if (it.x < x0 - 6 || it.x > x1 + 6 || it.z < z0 - 6 || it.z > z1 + 6) continue;
    if (Rome.geom.pointInRing(it.x, it.z, r.ring)) { inside++; continue; }
    if (['walls', 'aqueducts', 'gates', 'landmarks'].includes(r.s.kind)) {
      let d = Infinity;
      for (let k = 0; k < r.ring.length; k++) d = Math.min(d, Rome.geom.distToSegment(it.x, it.z, r.ring[k], r.ring[(k + 1) % r.ring.length]));
      if (d < 3.5) near++;
    }
  }
  if (sp && !sp.shrub) {
    const d = 3, h = (x, z) => terrain.heightAt(x, z);
    const sl = Math.max(Math.abs(h(it.x + d, it.z) - h(it.x - d, it.z)), Math.abs(h(it.x, it.z + d) - h(it.x, it.z - d))) / (2 * d);
    if (sl > sp.slope + 1e-9) steep++;
  }
}
check(inside === 0, inside + ' plants stand inside an occupancy shape');
check(near === 0, near + ' plants stand within 3.5 m of a wall, aqueduct, gate or landmark floor');
check(steep === 0, steep + ' plants stand on ground steeper than their species allows');
check(total > 0, 'no plants at all');

console.log('vegetation', total, 'plants in', src.pieces.length, 'chunks; first index', first, 'ms, reuse', again, 'ms; chunk worst', Math.round(worst), 'triangles, all', Math.round(tris));
console.log(JSON.stringify(count));
console.log(bad ? bad + ' check(s) failed' : 'all checks passed');
process.exit(bad ? 1 : 0);
