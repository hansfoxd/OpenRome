#!/usr/bin/env node
/**
 * Headless checks of the theatre mode's simulation (src/theatre/sim), no browser. From the repository root:
 *
 *     node tools/theatre_check.js [shows per story and level]      default 20
 *
 * Runs whole shows for a spectator, then for players of three kinds (sharp, middling, one who presses at random) at each level, and
 * checks that every show ends, that steps never crowd or overlap, that nothing is NaN, and that the house judges the three in that
 * order. Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js');
for (const f of ['rules', 'sim/rng', 'sim/score', 'sim/show', 'sim/crowd']) load('src/theatre/' + f + '.js');
const C = window.Rome.theatre, R = C.rules, N = +process.argv[2] || 20;
let fail = 0;
const bad = (msg) => { if (fail++ < 12) console.log('FAIL ' + msg); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** Plays a show through; `player(show, rng)` presses keys, or null for a spectator. */
function run(story, level, seed, player) {
  const show = new C.Show({ story, level, seed, player: !!player }), mood = new C.HouseMood(seed), rng = new C.Rng(seed + 99);
  let t = 0, top = 0;
  while (!show.done && t < 900) {
    show.step(1 / 60); t += 1 / 60;
    if (player) player(show, rng);
    for (const e of show.takeEvents()) mood.react(e, show.favour);
    mood.update(1 / 60); top = Math.max(top, mood.level);
    if (!isFinite(show.favour) || !isFinite(mood.level)) { bad('NaN in ' + story + ' ' + level + ' ' + seed); break; }
  }
  if (!show.done) bad('the show never ends: ' + story + ' ' + level + ' seed ' + seed);
  return { show, t, top };
}
/** A dancer whose presses lie `spread` seconds round the beat and who takes the wrong key now and then. */
const dancer = (spread, wrong) => (show, rng) => {
  if (show.part.kind !== 'dance') return;
  const spb = show.part.score.spb;
  for (const s of show.steps) {
    if (s.state !== 'coming') continue;
    if (s.aim == null) { s.aim = s.b + ((rng.next() + rng.next() + rng.next()) / 1.5 - 1) * spread / spb; s.wrong = rng.chance(wrong); }
    if (show.beat >= s.aim) { show.press(s.wrong ? rng.pick(['up', 'down', 'left', 'right']) : s.key); if (s.state === 'coming') s.aim = 1e9; }
    break;
  }
};
const random = (show, rng) => { if (show.part.kind === 'dance' && rng.chance(1 / 45)) show.press(rng.pick(['up', 'down', 'left', 'right', 'turn'])); };

for (const story of Object.keys(R.stories)) {
  for (const s of R.stories[story].scenes) {
    if (!R.stories[story].roles[s.role]) bad(story + ': no role ' + s.role);
    if (!C.MODES[s.mode]) bad(story + ': no mode ' + s.mode);
  }
  for (const level of Object.keys(R.levels)) {
    const L = R.levels[level], gaps = [], rate = [];
    for (let seed = 1; seed <= N; seed++) for (const scene of R.stories[story].scenes) {
      const sc = C.compose(scene, level, seed), ev = new Set(sc.steps.map((s) => s.key));
      for (let i = 1; i < sc.steps.length; i++) {
        const a = sc.steps[i - 1], b = sc.steps[i], gap = (b.b - a.b - a.len) * sc.spb;
        gaps.push(gap); if (gap < 2 * L.perfect || b.b < a.b + 0.49) bad('steps ' + gap.toFixed(2) + ' s apart in ' + story + ' ' + level + ' seed ' + seed);
      }
      if (ev.size < 4) bad('only ' + ev.size + ' kinds of step in ' + scene.title + ' ' + level + ' seed ' + seed);
      if (sc.steps.some((s) => s.b + s.len > sc.beats + 0.01)) bad('a step after the music in ' + scene.title);
      if (sc.events.some((e) => e.f && !(e.f > 60 && e.f < 1800))) bad('a note out of range in ' + scene.title);
      rate.push(sc.steps.length / (sc.beats * sc.spb));
    }
    const res = { watch: [], sharp: [], middling: [], random: [] }, t = [];
    for (let seed = 1; seed <= N; seed++) {
      const w = run(story, level, seed, null); t.push(w.t); res.watch.push(w.show.favour);
      if (w.top < 0.3) bad('the house never wakes: ' + story + ' seed ' + seed);
      for (const [k, p] of [['sharp', dancer(0.07, 0.01)], ['middling', dancer(L.good * 1.3, 0.08)], ['random', random]]) res[k].push(run(story, level, seed, p).show.verdict());
    }
    const f = (k) => mean(res[k].map((v) => v.favour)), g = (k) => { const o = {}; for (const v of res[k]) o[v.grade] = (o[v.grade] || 0) + 1; return Object.entries(o).map(([a, n]) => a + ' ' + n).join(', '); };
    console.log(`${story} ${level}: ${(mean(t) / 60).toFixed(1)} min, ${mean(rate).toFixed(2)} steps/s, closest ${Math.min(...gaps).toFixed(2)} s; sharp ${f('sharp').toFixed(0)} (${g('sharp')}); middling ${f('middling').toFixed(0)} (${g('middling')}); random ${f('random').toFixed(0)} (${g('random')})`);
    if (!(f('sharp') > f('middling') && f('middling') > f('random'))) bad('the house does not tell good from bad: ' + story + ' ' + level);
    if (mean(res.watch) < 60) bad('the hired dancer does not please: ' + mean(res.watch));
  }
}
console.log(fail ? fail + ' failed' : 'ok');
process.exit(fail ? 1 : 0);
