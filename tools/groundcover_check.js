#!/usr/bin/env node
/**
 * Checks of the ground cover (world/groundcover.js) with the game's own code, no browser:
 *
 *   node --max-old-space-size=2300 tools/groundcover_check.js [--pgm file]
 *
 *  - the same plan gives the same picture twice;
 *  - no cell in open water (but for the bed of a river by its banks, where it is less than 1.6 m deep), in a farm's fields or in the Forum (which is left as it is) has a type;
 *  - every type of plan/schema.js with a look is one the shader draws, and has a colour;
 *  - no type takes more of the map than MOST of what is laid: a rule that ran away shows here;
 *  - prints the hectares of every type and the time, so that a change that spreads or thins one shows in a diff.
 * `--pgm file` writes the picture, one grey per type (type times 8), to look at.
 * Exit status 1 if a check fails.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const MOST = { path_worn: 0.03, mud: 0.03, river_silt: 0.03, tufa_rock: 0.03, marble_chips: 0.03, ash: 0.03, straw: 0.05, sherds: 0.05, opus_spicatum: 0.06, garden_soil: 0.08 };
const FORUM = [40, 215]; // a point on the Forum's travertine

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
let bad = 0;
const check = (ok, text) => { if (!ok) { bad++; console.log('FAIL  ' + text); } };

let t = Date.now();
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);
const whole = Date.now() - t;
const src = plan.derivedSources.groundcover;
check(src && src.map, 'the plan has no ground cover');
if (!src || !src.map) process.exit(1);
const map = src.map, TYPES = Rome.schema.GROUND_TYPES, OWN = Rome.groundcover.OWN, CELL = Rome.groundcover.CELL;
const typeOf = (c) => map.data[c] & 127;

// the same twice
const again = Rome.groundcover.index(plan, terrain);
let differ = 0;
for (let c = 0; c < map.data.length; c++) if (again.map.data[c] !== map.data[c]) differ++;
check(!differ, differ + ' cells differ when the same plan is laid out again');

// nothing in the water but the bed by the banks of a river, nothing on farmland or in the Forum
const cellOf = (x, z) => Math.floor((x - map.x0) / CELL) + Math.floor((z - map.z0) / CELL) * map.cols;
let wet = 0;
for (const rec of plan.records('waters') || []) {
  if (!Array.isArray(rec.polygon) || rec.polygon.length < 3 || rec.state === 'covered') continue;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of rec.polygon) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
  for (let z = Math.ceil(z0 / CELL) * CELL + 1; z < z1; z += CELL * 3) for (let x = Math.ceil(x0 / CELL) * CELL + 1; x < x1; x += CELL * 3) {
    if (x < map.x0 || z < map.z0 || x >= map.x0 + map.cols * CELL || z >= map.z0 + map.rows * CELL) continue;
    if (Rome.geom.pointInRing(x, z, rec.polygon) && !(rec.type === 'river' && terrain.heightAt(x, z) > rec.surface - 1.7) && typeOf(cellOf(x, z)) && typeOf(cellOf(x, z)) !== OWN) wet++;
  }
}
check(!wet, wet + ' cells in open water have a type');
check(src.at(FORUM[0], FORUM[1]) === 0, 'the Forum has ground laid on it: ' + src.at(FORUM[0], FORUM[1]));

// every type can be drawn
for (const type of TYPES) {
  if (type.key) check(Rome.palette[type.key] !== undefined, type.title + ': no colour ' + type.key + ' in render/palette.js');
  if (type.look && Rome.textures && Rome.textures.PAINT_LOOKS) check(Rome.textures.PAINT_LOOKS[type.look] > 0, type.title + ': the shader has no look ' + type.look);
}

// counts
const count = new Array(TYPES.length + 2).fill(0);
let laid = 0;
for (let c = 0; c < map.data.length; c++) { const v = typeOf(c); if (v && v !== OWN) { count[v]++; if (v > 1) laid++; } }
const ha = (n) => ((n * CELL * CELL) / 10000).toFixed(1);
console.log('ground cover: ' + map.cols + ' x ' + map.rows + ' cells of ' + CELL + ' m, ' + ha(laid) + ' ha laid, in ' + src.stats.ms + ' ms (the whole plan ' + whole + ' ms)');
console.log('  ' + Object.entries(src.stats.took).map(([k, v]) => k + ' ' + v).join(', ') + ' ms');
TYPES.forEach((type, i) => {
  if (!count[i + 1]) return;
  console.log('  ' + (type.title + '                      ').slice(0, 22) + (ha(count[i + 1]) + ' ha').padStart(10));
  const most = MOST[type.key];
  if (most) check(count[i + 1] <= most * laid, type.title + ' takes ' + ((100 * count[i + 1]) / laid).toFixed(1) + '% of the ground laid, more than ' + most * 100 + '%');
});
console.log('  paths ' + src.stats.paths + ', slivers filled ' + src.stats.slivers + ', clumps of reeds ' + src.pieces.reduce((n, p) => n + p.items.length, 0));

const at = process.argv.indexOf('--pgm');
if (at > 0 && process.argv[at + 1]) {
  const out = Buffer.alloc(map.data.length);
  for (let c = 0; c < out.length; c++) out[c] = typeOf(c) * 8;
  fs.writeFileSync(process.argv[at + 1], Buffer.concat([Buffer.from('P5\n' + map.cols + ' ' + map.rows + '\n255\n'), out]));
}
console.log(bad ? bad + ' checks failed' : 'ground cover: all checks passed');
process.exit(bad ? 1 : 0);
