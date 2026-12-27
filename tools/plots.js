#!/usr/bin/env node
/**
 * Saves the housing: writes every lane and lot of every quarter to data/city/plots.js (plan/plots.js says how), so the game
 * reads them instead of working them out. From the repository root:
 *
 *     node tools/plots.js                    after a change to a quarter, a street or a monument: what still fits stays as it is
 *     node tools/plots.js --anew nb-0001 …   lays these quarters out from nothing (`--anew all`: every one);
 *                                            within FORUM_CLEAR of the Forum Romanum what stands there stays
 *     node tools/plots.js --fill nb-0001 …   keeps every lane and lot there and builds on the ground that is bare (`--fill all`);
 *                                            not in a quarter of great houses, nor within FORUM_CLEAR of the Forum Romanum
 *
 * tools/serve.js runs it after a save from the game. Until it has run, the game works out the changed parts itself, the same way.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, 'data', 'city', 'plots.js');
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
// Everything in src/geo, src/plan and src/world in the order of index.html, and what they look at: the houses keep off what the
// sources before them put on the ground (towpaths, canals, camps), so all of those have to be there, as they are in the game.
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const wanted = /^src\/(places\/place\.js|geo\/|plan\/|world\/(?!roadhandles)|render\/(?!context|post|atmosphere|particles|sky))/;
for (const m of page.matchAll(/<script src="(src\/[^"]+)"/g)) if (wanted.test(m[1])) load(m[1]);
const Rome = ctx.Rome;

const FORUM_CLEAR = 60; // m
const LANE_LEAST = 290; // cm
const named = (flag) => { // the ids after a flag, up to the next one
  const at = process.argv.indexOf(flag), rest = at < 0 ? [] : process.argv.slice(at + 1), end = rest.findIndex((a) => a.startsWith('--'));
  return end < 0 ? rest : rest.slice(0, end);
};
const anew = named('--anew'), fill = named('--fill');
const was = Rome.data.get('plots') || {};
const base = {};
const { nearForum } = require('./coverage.js');
for (const id of Object.keys(was)) {
  if (!anew.includes(id) && !anew.includes('all')) { base[id] = was[id]; continue; }
  const zone = Rome.data.get('neighbourhoods').find((z) => z.id === id), old = zone && Rome.plots.unpack(zone, was[id]);
  const stay = old ? was[id].lots.filter((q, k) => old.lots[k].ring.some((p) => nearForum(Rome, p[0], p[1], FORUM_CLEAR))) : [];
  if (!stay.length) continue;
  // its lanes stay too, those out of the Forum's reach as wide as a new one is at the least, and the rest is built on again
  const lanes = was[id].lanes.map((l, k) => (l[3] >= LANE_LEAST || old.lanes[k].points.some((p) => nearForum(Rome, p[0], p[1], FORUM_CLEAR)) ? l : Object.assign([...l], { 3: LANE_LEAST + Math.round(l[3] / 10) })));
  base[id] = Object.assign({}, was[id], { lots: stay, lanes });
  fill.push(id);
}
Rome.data.define('plots', base);
if (fill.length) {
  const green = new Set(Rome.data.get('neighbourhoods').filter((z) => (Rome.blocks.VARIANTS[z.density] || {}).green).map((z) => z.id)); // what is bare there is garden
  Rome.blocks.fill = (id) => ((fill.includes(id) || fill.includes('all')) && !green.has(id) ? (x, z) => !nearForum(Rome, x, z, FORUM_CLEAR) : null); // read by world/blocks.js
}

const plan = new Rome.CityPlan(Rome.data.snapshot());
for (const _ of plan.useGroundSteps(new Rome.Terrain(plan))) if (plan.derivedSources.blocks) break; // what comes after the houses is not needed
const nb = plan.derivedSources.blocks, out = {}, changed = [];
for (const res of nb.results) {
  const zone = res.zones && res.zones[0];
  if (!zone) continue;
  out[zone.id] = res.saved === 'all' || res.saved === 'fixed' ? was[zone.id] : Rome.plots.pack(zone, res);
  if (JSON.stringify(out[zone.id]) !== JSON.stringify(was[zone.id])) changed.push(zone.id + (res.saved === 'part' ? ' (in part)' : ''));
}
for (const id of Object.keys(was)) if (!out[id]) changed.push(id + ' (gone)');
if (changed.length) {
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
  const tmp = path.join(ROOT, 'tmp', '.plots-' + process.pid + '.js');
  fs.writeFileSync(tmp, Rome.plots.serialize(out));
  fs.renameSync(tmp, FILE);
}
console.log('plots: ' + nb.stats.lots + ' lots and ' + nb.stats.lanes + ' lanes in ' + Object.keys(out).length + ' quarters, ' + (changed.length ? 'written again: ' + changed.join(', ') : 'nothing changed'));
