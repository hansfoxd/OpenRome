#!/usr/bin/env node
/**
 * Headless checks of the paintings (src/paintings/frame.js, data/city/paintings.js), no browser. From the repository root:
 *
 *     node tools/paintings_check.js
 *
 * Checks that every painting has its picture, its size, a credit with a source and a free licence, and a place in the city,
 * and that the layouts keep the sides of the painting. Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
globalThis.window = globalThis; globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js');
load('data/city/paintings.js');
load('data/city/landmarks.js');
load('src/paintings/frame.js');
const C = Rome.paintings, HEAVIEST = 1e6; // bytes, as the design has it for files in the repository
const LICENCES = ['Public domain', 'CC0'], FITS = ['spot', 'match', 'imagined'];
const TEXTS = ['title', 'artist', 'year', 'collection', 'place', 'shows', 'differs', 'source'];
let fail = 0;
const bad = (msg) => { fail++; console.log('FAIL ' + msg); };

/** [width, height] of a JPEG, from its frame header. */
function sides(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt16BE(0) !== 0xffd8) return null;
  for (let i = 2; i < b.length - 9;) {
    const kind = b[i + 1];
    if (b[i] !== 0xff) return null;
    if (kind >= 0xc0 && kind <= 0xcf && kind !== 0xc4 && kind !== 0xc8 && kind !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

const all = Rome.data.get('paintings'), ids = new Set(), landmarks = new Set(Rome.data.get('landmarks').map((r) => r.id));
for (const r of all) {
  const name = r.id + ' ' + r.title, file = path.join(ROOT, r.image || '');
  if (!/^pt-\d{4}$/.test(r.id) || ids.has(r.id)) bad(name + ': the id is not a new pt-0000');
  ids.add(r.id);
  for (const k of TEXTS) if (typeof r[k] !== 'string' || r[k].length < 3) bad(name + ': no ' + k);
  if (!LICENCES.includes(r.licence)) bad(name + ': the licence is not one of ' + LICENCES.join(', '));
  if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:./.test(r.source)) bad(name + ': the source is not the page of the picture on Wikimedia Commons');
  if (![undefined, 'events', 'games'].includes(r.group)) bad(name + ': no such group');
  if (r.group === 'events' && !(typeof r.when === 'string' && r.when.length > 3)) bad(name + ': does not say when it happened');
  if (!FITS.includes(r.fit)) bad(name + ': fit is not one of ' + FITS.join(', '));
  if (!/^data\/paintings\/[a-z0-9-]+\.jpg$/.test(r.image) || !fs.existsSync(file)) bad(name + ': no picture ' + r.image);
  else {
    const s = sides(file);
    if (!s || s[0] !== r.size[0] || s[1] !== r.size[1]) bad(name + ': the picture is ' + s + ', the record says ' + r.size);
    if (fs.statSync(file).size > HEAVIEST) bad(name + ': the picture is over 1 MB');
  }
  for (const m of r.marks || []) {
    const id = typeof m === 'string' ? m : m.id;
    if (id ? !landmarks.has(id) : !(Array.isArray(m.at) && m.at.length === 3 && m.at.every(Number.isFinite) && m.name)) bad(name + ': names ' + JSON.stringify(m) + ', which is no monument and no place');
  }
  const p = C.pose(r);
  if (!p) { bad(name + ': no place'); continue; }
  if (Math.max(Math.abs(p.pos[0]), Math.abs(p.pos[2])) > 4000 || p.pos[1] < 5 || p.pos[1] > 400) bad(name + ': stands outside the city, at ' + p.pos);
  if (!(p.fov >= 15 && p.fov <= 120) || Math.abs(p.pitch) > 60 || p.shift.some((v) => !(Math.abs(v) <= 0.6))) bad(name + ': a view nobody has');
  if (r.hour !== undefined && !(r.hour >= 0 && r.hour < 24)) bad(name + ': no such hour');
  if (JSON.stringify(C.written(p)) !== JSON.stringify(C.written(C.written(p)))) bad(name + ': its place changes when it is written twice');
}
for (const f of fs.readdirSync(path.join(ROOT, 'data/paintings'))) if (!all.some((r) => r.image === 'data/paintings/' + f)) bad('data/paintings/' + f + ' belongs to no painting');

for (const size of [[1800, 995], [900, 1400], [1000, 1000]]) {
  for (const room of [{ x: 18, y: 18, w: 1884, h: 860 }, { x: 18, y: 18, w: 340, h: 500 }]) {
    for (const [kind] of C.LAYOUTS) {
      const at = C.layout(kind, size, room, 14);
      for (const k of ['painting', 'city']) {
        const q = at[k];
        if (Math.abs(q.w / q.h - size[0] / size[1]) > 0.02) bad(kind + ': the ' + k + ' loses its sides');
        if (q.x < room.x - 1 || q.y < room.y - 1 || q.x + q.w > room.x + room.w + 1 || q.y + q.h > room.y + room.h + 1) bad(kind + ': the ' + k + ' is out of the window');
      }
    }
  }
}
const east = { pos: [0, 0, 0], yaw: 90, pitch: 0, fov: 90, shift: [0, 0] };
if (!C.framed(east, 100, 0, 1) || !C.framed(east, 100, 104, 10) || C.framed(east, 100, 130, 10) || C.framed(east, -50, 0, 10)) bad('what is in the view is wrong');
const tags = [[100, 80], [110, 82], [105, 300], [395, 5], [60, 81]].map(([x, y]) => ({ x, y, w: 90, h: 20 })), laid = C.tidy(tags.concat({ x: 200, y: 0, w: 80, h: 20, fixed: true }), 400, 310);
laid.forEach((p, i) => {
  const w = tags[i] ? 90 : 80;
  if (p.x < 0 || p.y < 0 || p.x + w > 400 || p.y + 20 > 310) bad('a name is out of the view');
  if (laid.some((q, k) => k > i && p.x < q.x + 80 && q.x < p.x + w && p.y < q.y + 20 && q.y < p.y + 20)) bad('two names cover each other');
});
if (Math.abs(C.upright(90, [2, 1]) - 53.13) > 0.01) bad('the height of the view is wrong');

console.log(fail ? fail + ' failed' : all.length + ' paintings hold');
process.exit(fail ? 1 : 0);
