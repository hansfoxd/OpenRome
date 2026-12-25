#!/usr/bin/env node
/**
 * Headless checks of the history of the buildings (src/ui/history.js, data/history.js, data/photos/), no browser.
 * From the repository root:
 *
 *     node tools/history_check.js
 *
 * Checks that every text belongs to a record of the plan, that every photograph is there, small, credited and under a licence that lets
 * it be passed on, and that no picture lies unused. Lists the landmarks nobody has written about. Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..'), PHOTOS = path.join(ROOT, 'data/photos');
globalThis.window = globalThis;
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js');
for (const f of ['landmarks', 'gates', 'aqueducts', 'walls', 'statues']) load('data/city/' + f + '.js');
load('src/ui/history.js');
load('data/history.js');
const HEAVIEST = 4e5; // bytes
const LICENCE = /^(public domain|CC0|CC (BY|BY-SA|SA) [1-4]\.[05]( [a-z]{2})?)$/;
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

const ids = new Set(['landmarks', 'gates', 'aqueducts', 'walls', 'statues'].flatMap((k) => Rome.data.get(k).map((r) => r.id)));
const text = (s) => typeof s === 'string' && s.trim().length > 3;
const used = new Set();
let weight = 0;
for (const [id, e] of Object.entries(Rome.history)) {
  if (!ids.has(id)) bad(id + ': no such record');
  if (typeof e === 'string') {
    if (typeof Rome.history[e] !== 'object') bad(id + ': points to ' + e + ', which has no text');
    continue;
  }
  if (!(Array.isArray(e.facts) && e.facts.length && e.facts.every(text))) bad(id + ': no facts');
  if (!text(e.today)) bad(id + ': does not say what is left');
  if (e.stands && /^(nothing|not found|never|gone)\b/i.test(e.today)) bad(id + ': stands, but the text says that nothing is left');
  for (const p of e.photos || []) {
    const name = id + ' ' + p.file, file = path.join(PHOTOS, p.file || '');
    if (!text(p.shows)) bad(name + ': does not say what it shows');
    if (typeof p.by !== 'string' || p.by.length < 2 || p.by.length > 90) bad(name + ': no author');
    if (!LICENCE.test(p.licence)) bad(name + ': the licence is ' + p.licence);
    else if (p.licence !== 'public domain' && !Rome.placeHistory.terms(p.licence)) bad(name + ': no page for the licence ' + p.licence);
    if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:./.test(p.source)) bad(name + ': the source is not its page on Wikimedia Commons');
    if (!/^[a-z0-9-]+\.jpg$/.test(p.file) || !fs.existsSync(file)) { bad(name + ': no such picture'); continue; }
    if (used.has(p.file)) bad(name + ': is used twice');
    used.add(p.file);
    const s = sides(file), bytes = fs.statSync(file).size;
    if (!s || s[0] !== p.size[0] || s[1] !== p.size[1]) bad(name + ': the picture is ' + s + ', the record says ' + p.size);
    if (bytes > HEAVIEST) bad(name + ': weighs ' + Math.round(bytes / 1000) + ' KB');
    weight += bytes;
  }
}
for (const f of fs.readdirSync(PHOTOS)) if (!used.has(f)) bad('data/photos/' + f + ': no text shows it');
const silent = Rome.data.get('landmarks').filter((r) => !Rome.history[r.id]).map((r) => r.id);
console.log(`${Object.keys(Rome.history).length} records, ${used.size} photographs, ${(weight / 1e6).toFixed(1)} MB` + (silent.length ? '; nothing about ' + silent.join(' ') : ''));
console.log(fail ? fail + ' failed' : 'all well');
process.exit(fail ? 1 : 0);
