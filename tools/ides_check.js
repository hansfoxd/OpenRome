#!/usr/bin/env node
/**
 * Headless checks of the Ides of March (data/scenes/ides-*.js, src/ides/), no browser. From the repository root:
 *
 *     node tools/ides_check.js
 *
 * Checks that every mesh of the scene is whole, that the files stay light, that nothing of it is listed in index.html, that the
 * painting it is laid beside is there, and that one can walk from the painter's place up to the platform and through no one.
 * Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
globalThis.window = globalThis; globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(read(f), { filename: f });
load('src/rome.js');
let fail = 0;
const bad = (msg) => { fail++; console.log('FAIL ' + msg); };
const HEAVIEST = 1.1e6; // bytes a file

const files = [];
for (let i = 1; fs.existsSync(path.join(ROOT, `data/scenes/ides-${i}.js`)); i++) {
  const f = `data/scenes/ides-${i}.js`;
  if (fs.statSync(path.join(ROOT, f)).size > HEAVIEST) bad(f + ' is too heavy');
  if (!read('src/ui/ides-gate.js').includes(f)) bad(f + ' is not loaded by the gate');
  load(f);
  files.push(Rome.data.get('ides/' + i));
}
const shorts = (t) => { const b = Buffer.from(t, 'base64'); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
let triangles = 0;
const names = new Set();
for (const p of files.flatMap((f) => f.parts).concat(files[0].sheets)) {
  const n = shorts(p.positions).length / 3, idx = shorts(p.indices), name = p.name || 'the walls';
  if (names.has(name)) bad(name + ' is there twice');
  names.add(name);
  triangles += idx.length / 3;
  if (n % 1 || idx.length % 3 || idx.some((i) => i >= n)) bad(name + ' has a broken mesh');
  if (p.folds && shorts(p.folds).length !== n * 2) bad(name + ' has not a place in the folds for every corner');
  if (p.colors ? Buffer.from(p.colors, 'base64').length !== n * 3 : shorts(p.uvs).length !== n * 2) bad(name + ' has not a colour for every corner');
}
for (const who of ['caesar', 'brutus', 'cassius', 'casca', 'pompey', 'arms']) if (!names.has(who)) bad(who + ' is missing');
if (/src\/ides\/|data\/scenes\//.test(read('index.html'))) bad('index.html lists what is to be loaded on demand');
if (!fs.existsSync(path.join(ROOT, 'data/paintings/camuccini-death-of-caesar.jpg'))) bad('the painting is missing');

load('src/ides/scene.js');
const S = Object.assign(Object.create(Rome.ides.Scene.prototype), { solids: files[0].solids });
const walk = (p, dx, dy, steps) => {
  for (let i = 0; i < steps; i++) {
    S.walk(p, dx, dy);
    for (const [x, y, r] of S.solids.rounds) if (Math.hypot(p.x - x, p.y - y) < r - 0.02) { bad(`one walks through somebody at ${x}, ${y}`); return p; }
  }
  return p;
};
for (let k = 0; k < 24; k++) walk({ x: 0, y: 0, z: 0 }, 0.05 * Math.sin(k * 0.262), 0.05 * Math.cos(k * 0.262), 400);
const up = walk({ x: 9, y: 4, z: 0 }, 0, 0.05, 160);
if (up.z !== 1) bad('the steps do not lead up to the platform');
console.log(`${names.size} pieces, ${triangles} triangles, ${files.length} files`);
console.log(fail ? fail + ' failed' : 'all well');
process.exit(fail ? 1 : 0);
