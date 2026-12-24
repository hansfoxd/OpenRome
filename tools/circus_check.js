#!/usr/bin/env node
/**
 * Headless checks of the chariot race simulation (src/circus/sim), no browser. From the repository root:
 *
 *     node tools/circus_check.js [races] [laps]     default 40 races of 3 laps
 *
 * Runs seeded races with machine drivers and prints: how many finish, race time, wrecks per race (target 0.8 to 1.5
 * with a field of twelve, mostly at the metae), cars stuck, contacts, and who wins by colour and by style. Then it puts one
 * machine driver through the same races with three ways of using the whip: timed as the car leaves a turn must beat never
 * using it, and that must beat a stroke whenever the arm is free. Exit status 1 if a hard check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js'); load('src/render/palette.js'); load('src/world/seating.js');
for (const f of ['rules', 'sim/rng', 'sim/track', 'sim/chariot', 'sim/ai', 'sim/race']) load('src/circus/' + f + '.js');
const C = window.Rome.circus;
const spec = window.Rome.seating.trackOf(C.rules.modelId);
if (!spec) { console.error('no track numbers for ' + C.rules.modelId); process.exit(1); }
const track = new C.Track(spec, C.rules);

const N = +process.argv[2] || 40, LAPS = +process.argv[3] || 3;
let fail = 0;
const stat = { finished: 0, started: 0, wrecks: 0, times: [], contacts: 0, causes: {}, byWhere: { meta: 0, straight: 0, start: 0 }, stuck: 0, ended: 0, lapTimes: [], dnfRaces: 0, colour: {}, style: {} };
for (let seed = 1; seed <= N; seed++) {
  const race = new C.Race(track, { laps: LAPS, seed, playerFaction: null, autoPlayer: true });
  const dt = C.rules.step;
  let guard = 0, lastMove = new Map(race.cars.map((c) => [c, { x: c.x, y: c.y, t: 0 }]));
  while (!race.over && guard++ < 60 * 60 * 20) {
    race.step(dt, null);
    for (const e of race.takeEvents()) {
      if (e.type === 'crash') {
        stat.wrecks++; stat.causes[e.cause] = (stat.causes[e.cause] || 0) + 1;
        const c = e.car;
        if (c.x < track.x0 - 5 || c.x > track.x1 + 5) stat.byWhere.meta++; else if (c.D < 0) stat.byWhere.start++; else stat.byWhere.straight++;
      }
      if (e.type === 'contact') stat.contacts++;
      if (e.type === 'lap' && e.lap === 1) stat.lapTimes.push(e.t);
    }
    if (race.phase === 'go' && Math.floor(race.time * 4) % 40 === 0) {
      for (const c of race.cars) {
        if (c.status !== 'racing' || c.finished) continue;
        const m = lastMove.get(c);
        if (Math.hypot(c.x - m.x, c.y - m.y) > 3) { m.x = c.x; m.y = c.y; m.t = race.time; }
        else if (race.time - m.t > 6) { stat.stuck++; m.t = race.time; }
      }
    }
  }
  if (!race.over) { console.log('race ' + seed + ' did not end'); fail++; continue; }
  stat.ended++;
  const fin = race.cars.filter((c) => c.finished);
  stat.started += race.cars.length; stat.finished += fin.length;
  if (fin.length) stat.times.push(Math.min(...fin.map((c) => c.finishTime)));
  if (fin.length < 4) stat.dnfRaces++;
  const w = race.results[0].car;
  stat.colour[w.faction.id] = (stat.colour[w.faction.id] || 0) + 1; stat.style[w.driver.style] = (stat.style[w.driver.style] || 0) + 1;
  for (const c of race.cars) if (!isFinite(c.x) || !isFinite(c.v)) { console.log('NaN in race ' + seed); fail++; }
}
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
console.log('track: length of a lap along the reference lane ' + track.length.toFixed(0) + ' m, finish line at x = ' + track.lineX.toFixed(0));
console.log(N + ' races of ' + LAPS + ' laps: ended ' + stat.ended + ', cars finished ' + stat.finished + '/' + stat.started);
console.log('winning time ' + avg(stat.times).toFixed(0) + ' s (a seven-lap race would take about ' + (avg(stat.times) * 7 / LAPS).toFixed(0) + ' s); first lap done at ' + avg(stat.lapTimes).toFixed(0) + ' s');
console.log('wrecks per race ' + (stat.wrecks / N).toFixed(2) + ' (target 0.8 to 1.5), where: metae ' + stat.byWhere.meta + ', straights ' + stat.byWhere.straight + ', start ' + stat.byWhere.start + ', causes ' + JSON.stringify(stat.causes));
console.log('contacts per race ' + (stat.contacts / N).toFixed(1) + ', stuck reports ' + stat.stuck + ', races with fewer than 4 finishers ' + stat.dnfRaces);
console.log('wins by colour ' + JSON.stringify(stat.colour) + ', by style ' + JSON.stringify(stat.style));

/** The mean place of one car over the same races when it uses the whip as `wants(car)` says (null: as its brain would). */
function meanPlace(wants) {
  let sum = 0;
  for (let seed = 1; seed <= N; seed++) {
    const race = new C.Race(track, { laps: LAPS, seed, playerFaction: 'green', autoPlayer: true });
    const me = race.player, brain = race.brains.get(me);
    brain.skill = 0.9; brain.sty = C.STYLES.leader; brain.lane = brain.sty.lane;
    if (wants) brain.wantsWhip = () => wants(me);
    for (let guard = 0; !race.over && guard < 60 * 60 * 20; guard++) { race.step(C.rules.step, null); race.takeEvents(); }
    sum += race.results.find((r) => r.car === me).place;
  }
  return sum / N;
}
const timed = meanPlace(null), never = meanPlace(() => false), wild = meanPlace((c) => c.whipCd <= 0);
console.log('mean place of twelve by use of the whip: timed ' + timed.toFixed(1) + ', never ' + never.toFixed(1) + ', at every chance ' + wild.toFixed(1));
if (!(timed < never && never < wild)) { console.log('the whip does not reward timing'); fail++; }
if (stat.ended < N) fail++;
if (fail) { console.error('FAILED'); process.exit(1); }
