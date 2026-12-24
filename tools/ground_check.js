#!/usr/bin/env node
/**
 * Whether the ground fits every large building. Run from anywhere:
 *
 *   node --max-old-space-size=2300 tools/ground_check.js [--list] [lm-0018 …]
 *
 * A building stands at the height of the terrain at its middle, so work on the ground beside it can sink it or bury it
 * without anyone noticing. For every landmark with a model this looks for
 *  - a building that does not stand at the level of its own `pad` (SEAT): the ground at its middle was changed later;
 *  - floors one can stand on, inside or round it, that the terrain lies more than BURIED above. The game cuts the
 *    ground away under a floor, so nothing pokes through, but the walls outside are buried there.
 * A floor that lies below the building's own level (a sunken court, an arena) is measured from that level.
 * `KNOWN` holds the places that are right as they are, with the height measured there; more than that is a fault.
 * Prints one line per fault and ends with code 1 if there is any. `--list` prints every building with its figures.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const SEAT = 0.2, BURIED = 0.6, DEEP = 15, HEAD = 2; // m
const FORUM = 'in the Forum Romanum, which is left as it is';
const KNOWN = { // {seat, buried}: metres allowed there, and why
  'lm-0024': { buried: 1.6, why: 'the hill between the temple precinct and the Basilica Argentaria, which stands 7.5 m higher' },
  'lm-0025': { buried: 0.9, why: 'one corner, beside the street behind it' },
  'lm-0040': { buried: 0.9, why: 'one corner, beside the street' },
  'lm-0051': { seat: 1.1, why: FORUM },
  'lm-0081': { buried: 15, why: 'its body lies in the Capitoline: the footing found there is inside the solid' },
  'lm-0082': { buried: 1.3, why: FORUM },
  'lm-0084': { seat: 0.4, why: FORUM },
  'lm-0090': { buried: 6.9, why: 'the terrace of the Nova Via (st-0181), which its back wall holds up' },
  'lm-0093': { buried: 1.5, why: FORUM },
};

globalThis.window = globalThis;
globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js');
load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
load('data/textures.js');
const SKIP = /src\/(rome|main|loading|overlaymap|bench)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems|world\/(roadhandles|gizmo)/;
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) {
  if (!SKIP.test(m[1])) try { load(m[1]); } catch (e) { /* needs the browser; not used here */ }
}
const Rome = globalThis.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
plan.monumentsOnly = true;
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);

/** What the ground does at one landmark: {base, seat, floors, buried, most, at}. */
function measure(rec, model) {
  const [px, pz] = rec.position, base = terrain.heightAt(px, pz);
  const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
  const tris = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of model.L0) {
    const q = p.positions;
    for (const i of p.indices) {
      const X = q[i * 3], Z = q[i * 3 + 2];
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z);
      tris.push(px + X * c - Z * s, base + q[i * 3 + 1], pz + X * s + Z * c);
    }
  }
  const solid = new Rome.CollisionWorld();
  solid.add('model', new Float32Array(tris));
  const step = Math.max(2, Math.sqrt(((x1 - x0) * (z1 - z0)) / 9000));
  const out = { base, seat: rec.pad && rec.pad.level != null ? base - rec.pad.level : 0, floors: 0, buried: 0, most: 0, at: null };
  for (let X = x0 + 0.7; X < x1; X += step) for (let Z = z0 + 0.7; Z < z1; Z += step) {
    const x = px + X * c - Z * s, z = pz + X * s + Z * c;
    if (!terrain.covered(x, z)) continue;
    const g = terrain.heightAt(x, z), floor = solid.groundAt(x, z, g + 0.1);
    if (!(floor > g - DEEP) || solid.ceilingAt(x, z, floor + 0.15) < floor + HEAD) continue;
    out.floors++;
    const over = g - Math.max(floor, base);
    if (over <= BURIED) continue;
    out.buried++;
    if (over > out.most) { out.most = over; out.at = [Math.round(X), Math.round(-Z)]; }
  }
  return out;
}

const args = process.argv.slice(2), list = args.includes('--list'), only = args.filter((a) => !a.startsWith('--'));
let n = 0, bad = 0;
for (const rec of plan.records('landmarks')) {
  const model = Rome.models.get(rec.modelId);
  if (!plan.builtRecord(rec) || !model || !model.L0 || rec.drape || (only.length && !only.includes(rec.id))) continue;
  n++;
  const m = measure(rec, model), known = KNOWN[rec.id] || {}, faults = [];
  if (Math.abs(m.seat) > Math.max(SEAT, known.seat || 0)) faults.push(`stands ${Math.abs(m.seat).toFixed(1)} m ${m.seat < 0 ? 'below' : 'above'} its pad's level ${rec.pad.level}`);
  if (m.buried > 1 && m.most > Math.max(BURIED, known.buried || 0)) faults.push(`ground up to ${m.most.toFixed(1)} m above its floor at ${m.at} (${m.buried} of ${m.floors} places)`);
  if (faults.length) bad++;
  if (faults.length || list) console.log(`${faults.length ? 'FAULT' : 'ok   '} ${rec.id} ${rec.name}: ${faults.join('; ') || `seat ${m.seat.toFixed(2)}, ground ${m.most.toFixed(1)} m over a floor`}`);
}
console.log(`${n} buildings, ${bad} with a fault`);
process.exitCode = bad ? 1 : 0;
