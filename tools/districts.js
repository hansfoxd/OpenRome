#!/usr/bin/env node
/**
 * Saves districts: writes what the game works out for a quarter (its houses, and the ground between them) to
 * data/city/district-<id>.js, so the game reads it (plan/districts.js).
 * From the repository root:
 *
 *     node tools/districts.js                    brings the saved districts that are out of date up to date; the houses keep their look
 *     node tools/districts.js --save nb-0001 …   saves these as well (a new file needs its line in index.html)
 *     node tools/districts.js --anew nb-0001 …   chooses the houses there again, on the lots they have
 *     node tools/districts.js --check            changes nothing; exit status 1 if one is out of date or its file does not match
 *
 * For other lots, first lay the quarter out again (`node tools/plots.js --anew nb-0001`), then run this.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const wanted = /^src\/(places\/place\.js|geo\/|plan\/|world\/(?!roadhandles)|render\/(?!context|post|atmosphere|particles|sky))/; // as tools/plots.js
for (const m of page.matchAll(/<script src="(src\/[^"]+)"/g)) if (wanted.test(m[1])) load(m[1]);
const Rome = ctx.Rome, DI = Rome.districts;

const named = (flag) => { // the ids after a flag, up to the next one
  const at = process.argv.indexOf(flag), rest = at < 0 ? [] : process.argv.slice(at + 1), end = rest.findIndex((a) => a.startsWith('--'));
  return end < 0 ? rest : rest.slice(0, end);
};
const checking = process.argv.includes('--check'), anew = named('--anew');
const was = new Map(Rome.data.names().filter((n) => n.startsWith(DI.PREFIX)).map((n) => [n.slice(DI.PREFIX.length), Rome.data.get(n)]));
const ids = Array.from(new Set([...was.keys(), ...named('--save'), ...anew]));
const zones = new Map(Rome.data.get('neighbourhoods').map((z) => [z.id, z]));
for (const id of ids) {
  if (!zones.has(id)) { console.error('There is no quarter ' + id + '.'); process.exit(1); }
  if (zones.get(id).density === 'monumental') { console.error(id + ' is a monumental quarter: those share platforms along a street, and are not saved yet.'); process.exit(1); }
}

/** The plan worked out with what `keep` leaves of each saved district; only as far as the ground between needs. */
function work(keep) {
  for (const id of ids) Rome.data.define(DI.PREFIX + id, keep(id));
  DI.saving = new Set(ids);
  const plan = new Rome.CityPlan(Rome.data.snapshot());
  for (const _ of plan.useGroundSteps(new Rome.Terrain(plan))) if (plan.derivedSources.surrounds) break;
  return plan;
}
// Worked out in full: of a district only the look of its houses is taken over.
const plan = work((id) => (was.has(id) && !anew.includes(id) ? Object.assign({}, was.get(id), { sig: null }) : undefined));
let wrong = 0;
for (const id of ids) {
  const text = DI.file(id, DI.pack(plan, id)), file = path.join(ROOT, 'data', 'city', 'district-' + id + '.js');
  const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
  if (checking) { if (!same) { wrong++; console.log('FAIL  district ' + id + ' is out of date: run node tools/districts.js'); } continue; }
  if (same) { console.log('districts: ' + id + ', nothing changed'); continue; }
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
  const tmp = path.join(ROOT, 'tmp', '.district-' + process.pid + '.js');
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
  console.log('districts: ' + id + ' written, ' + Math.round(text.length / 1024) + ' kB');
}
if (checking && !wrong) console.log('ok    ' + ids.length + ' saved district' + (ids.length === 1 ? ' is' : 's are') + ' up to date');
process.exitCode = wrong ? 1 : 0;
