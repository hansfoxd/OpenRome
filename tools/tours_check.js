#!/usr/bin/env node
/**
 * Headless checks of the guided tours (src/tours/model.js, data/city/tours.js), no browser. From the repository root:
 *
 *     node tools/tours_check.js              the tours of the city
 *     node tools/tours_check.js x.json       only the tour in this file (tools/tour.js)
 *
 * Flies every tour of the city in steps of a twentieth of a second and checks that the view never leaps, turns or races, that every text stays
 * long enough to be read, that texts do not overlap, and that monuments, props and sounds exist. Walls are checked by the editor, which knows them. Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
globalThis.window = globalThis; globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js');
for (const f of ['landmarks', 'sounds', 'tours']) load('data/city/' + f + '.js');
load('src/plan/propkinds.js');
load('src/render/tasks.js');
load('src/render/mouths.js');
load('src/tours/model.js');
const M = Rome.tours.model, DEG = Math.PI / 180, STEP = 0.05;
const FASTEST = 25, TURN = 60; // m/s and degrees a second
let fail = 0;
const bad = (msg) => { fail++; console.log('FAIL ' + msg); };
const marks = new Map(Rome.data.get('landmarks').map((r) => [r.id, r])), sounds = Rome.data.get('sounds') || {};

{ // the format holds: what was cleaned once stays as it is, and rubbish is refused
  const raw = { id: 'x', name: 'x', items: [{ track: 'camera', t: 4, pos: [1, 2, 3], join: 'odd' }, { track: 'camera', t: 1, pos: [0, 2, 3] }, { track: 'camera', t: 2 }, { track: 'text', t: -3, d: 0 }, { track: 'odd', t: 1 }, null] };
  const a = M.clean(raw);
  if (a.items.length !== 3 || a.items.some((i) => i.t < 0) || new Set(a.items.map((i) => i.n)).size !== 3) bad('a tour with rubbish in it is not cleaned');
  if (JSON.stringify(M.clean(a)) !== JSON.stringify(a)) bad('cleaning a clean tour changes it');
  if (M.clean({}) || M.clean(null)) bad('something that is no tour is taken for one');
}
{ // mouths: the last that has begun counts, and before and after them the person's own
  const p = { n: 1, track: 'props', t: 0, d: 20, mouth: 'smile' }, q = [{ n: 2, who: 1, t: 2, d: 5, mouth: 'talk' }, { n: 3, who: 1, t: 4, d: 1, mouth: 'shout' }, { n: 4, who: 9, t: 0, d: 20, mouth: 'sing' }];
  if ([1, 3, 4.5, 6, 8].map((s) => M.mouthAt(q, p, s)).join() !== 'smile,talk,shout,talk,smile') bad('a mouth does not do what the timeline says');
}
{ // the flight: goes through its points, does not swing past a stop, stands still before a cut, and turns the short way round
  const cam = (t, pos, more) => Object.assign({ n: t, track: 'camera', t, d: 0, pos, yaw: 0, pitch: 0, zoom: 1, join: 'glide' }, more);
  const f = new Rome.tours.Flight([cam(0, [0, 0, 0], { yaw: 350 }), cam(5, [10, 0, 0], { yaw: 10, d: 2 }), cam(10, [20, 5, 0]), cam(12, [90, 0, 0], { join: 'cut' })]);
  for (const k of f.keys) { const q = f.at(k.t0); if (Math.hypot(q.x - k.p[0], q.y - k.p[1], q.z - k.p[2]) > 1e-6) bad('the flight misses its point at ' + k.t0); }
  if (Math.abs(f.at(6).x - 10) > 1e-9) bad('the camera does not stay where it should');
  if (Math.abs(f.at(11.9).x - 20) > 1e-9) bad('the camera flies towards a cut');
  if (Math.abs(f.at(2.5).yaw / DEG - 360) > 1) bad('the camera turns the long way round');
  if (f.cutBetween(11.9, 12) !== f.keys[3]) bad('a cut is not found');
}

for (const raw of process.argv[2] ? [JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))] : Rome.data.get('tours')) {
  const t = M.clean(raw), name = t.name, f = new Rome.tours.Flight(M.onTrack(t, 'camera'), (i) => { // about where the game puts it; the height of the ground is not known here
    const r = i.on && marks.get(i.on);
    return i.at || (r ? [r.position[0], i.pos[1], r.position[1]] : null);
  });
  if (JSON.stringify(t) !== JSON.stringify(raw)) bad(name + ': the record is not as the editor writes it');
  if (f.keys.length < 2) bad(name + ': no flight');
  let was = null, top = 0, turn = 0;
  for (let s = 0; s <= f.end; s += STEP) {
    const q = f.at(s);
    if (![q.x, q.y, q.z, q.yaw, q.pitch, q.zoom].every(Number.isFinite)) { bad(name + ': no view at ' + s.toFixed(2)); break; }
    if (was && !f.cutBetween(s - STEP, s)) {
      const v = Math.hypot(q.x - was.x, q.y - was.y, q.z - was.z) / STEP, w = Math.abs(q.yaw - was.yaw) / DEG / STEP;
      if (v > top) top = v;
      if (w > turn) turn = w;
    }
    was = q;
  }
  if (top > FASTEST) bad(name + ': flies at ' + top.toFixed(0) + ' m/s');
  if (turn > TURN) bad(name + ': turns at ' + turn.toFixed(0) + ' degrees a second');
  const texts = M.onTrack(t, 'text');
  texts.forEach((i, k) => {
    if (i.d < M.readingTime(i) - 0.5) bad(name + ': "' + i.title + '" is too short to read');
    if (texts[k + 1] && texts[k + 1].t < M.end(i)) bad(name + ': "' + texts[k + 1].title + '" begins too early');
  });
  for (const i of t.items) {
    if (i.on !== undefined && !marks.has(i.on)) bad(name + ': item ' + i.n + ' is on ' + (i.on || 'nothing'));
    if (i.track === 'props' && !Rome.propKinds.get(i.type)) bad(name + ': unknown prop ' + i.type);
    const p = i.track === 'mouths' && t.items.find((q) => q.n === i.who), k = p && Rome.propKinds.get(p.type);
    if (i.track === 'mouths' && !(k && k.person)) bad(name + ': item ' + i.n + ' is the mouth of nobody');
    if (i.mouth && !Rome.mouths.WAYS.some((w) => w.key === i.mouth)) bad(name + ': no way for a mouth: ' + i.mouth);
    if (i.track === 'sound' && !sounds[i.role]) bad(name + ': unknown sound ' + i.role);
  }
  console.log(name + ': ' + M.clock(M.lengthOf(t)) + ', ' + M.chapters(t).length + ' chapters, ' + f.keys.length + ' camera points, at most ' + top.toFixed(1) + ' m/s and ' + turn.toFixed(0) + ' degrees a second');
}
console.log(fail ? fail + ' failed' : 'all well');
process.exit(fail ? 1 : 0);
