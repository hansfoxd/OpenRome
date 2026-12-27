#!/usr/bin/env node
/**
 * Headless checks of the arena games simulations (src/arena/sim and src/arena/play), no browser. From the repository root:
 *
 *     node tools/arena_check.js [bouts per pairing] [hunts] [days]     default 40 bouts, 20 hunts, 3 days
 *
 * Runs seeded AI v AI bouts for every pairing of the five types and prints win rates, bout length, wounds per bout, bodies
 * stuck or NaN; then hunts (survival of an AI hunter) and full programme days, and last
 * the fights by the player's own rules (src/arena/play), with both sides led by the computer.
 * Exit status 1 if a hard check fails (NaN, a stuck bout, a hunt or a day that never ends).
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js'); load('src/render/palette.js'); load('src/world/seating.js');
const SIM = ['rules', 'sim/rng', 'sim/arena', 'sim/body', 'sim/fighter', 'sim/fighterai', 'sim/bout', 'sim/beast', 'sim/hunt', 'sim/crowd', 'sim/programme'];
const have = (f) => fs.existsSync(path.join(ROOT, 'src/arena', f + '.js'));
for (const f of SIM) if (have(f)) load('src/arena/' + f + '.js');
const C = window.Rome.arena;
const spec = window.Rome.seating.arenaOf(C.rules.modelId);
if (!spec) { console.error('no arena numbers for ' + C.rules.modelId); process.exit(1); }

const N = +process.argv[2] || 40, NH = +process.argv[3] || 20, ND = +process.argv[4] || 3;
const TYPES = ['murmillo', 'thraex', 'retiarius', 'secutor', 'hoplomachus'];
let fail = 0;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// ---- bouts -------------------------------------------------------------------------------------------------------
const table = {}, lens = [], woundsPer = [], stuck = { n: 0 };
let bouts = 0;
for (let i = 0; i < TYPES.length; i++) for (let j = i; j < TYPES.length; j++) {
  const A = TYPES[i], B = TYPES[j], key = A + ' v ' + B;
  const row = table[key] = { a: 0, b: 0, draw: 0, len: [], wounds: [] };
  for (let s = 1; s <= N; s++) {
    const rng = new C.Rng(s * 7919 + i * 31 + j);
    const arena = new C.ArenaGeom(spec, C.rules);
    // the first fighter is the "A" side in even seeds and the "B" side in odd ones, so a start bias cancels out
    const swap = s % 2 === 1 && A !== B;
    const fa = C.makeFighter('a', swap ? B : A, rng), fb = C.makeFighter('b', swap ? A : B, rng);
    const bout = new C.Bout(fa, fb, arena, { seed: s, difficulty: 'fighter' });
    let guard = 0, lastPos = [fa.x, fa.y, fb.x, fb.y, 0];
    while (!bout.done && guard++ < 120 * 500) {
      bout.step(C.rules.step);
      if (!isFinite(fa.x) || !isFinite(fb.x) || !isFinite(fa.vitality) || !isFinite(fb.stamina)) { console.log('NaN in ' + key + ' seed ' + s); fail++; break; }
      if (!arena.inside(fa.x, fa.y, 0) || !arena.inside(fb.x, fb.y, 0)) { console.log('left the arena in ' + key + ' seed ' + s); fail++; break; }
    }
    if (!bout.done) { console.log('bout did not end: ' + key + ' seed ' + s + ' phase ' + bout.phase + ' fightT ' + bout.fightT.toFixed(0)); fail++; stuck.n++; continue; }
    bouts++;
    const r = bout.result;
    const wa = swap ? fb : fa, wb = swap ? fa : fb;       // wa is type A
    if (!r.winner) row.draw++; else if (r.winner === wa) row.a++; else row.b++;
    row.len.push(bout.fightT); row.wounds.push(fa.woundTotal + fb.woundTotal); lens.push(bout.fightT);
  }
}
console.log('bouts (' + N + ' per pairing, difficulty fighter, AI v AI; seeds swap the sides):');
for (const k of Object.keys(table)) {
  const r = table[k], n = r.a + r.b, rate = n ? (100 * r.a) / n : 50;
  const same = k.split(' v ')[0] === k.split(' v ')[1];
  console.log('  ' + k.padEnd(26) + (same ? ' mirror ' : ' A wins ' + rate.toFixed(0).padStart(3) + '%') + ' draws ' + String(r.draw).padStart(2) + '  length ' + avg(r.len).toFixed(0).padStart(3) + ' s  wounds ' + avg(r.wounds).toFixed(1));
}
console.log('overall: ' + bouts + ' bouts, mean length ' + avg(lens).toFixed(0) + ' s (target 90 to 240), draws by time ' + Object.values(table).reduce((a, r) => a + r.draw, 0));

// ---- hunts and days (phases 4 and 5) -----------------------------------------------------------------------------
if (C.Hunt) {
  let surv = 0, tot = 0, ended = 0, kills = 0, beasts = 0; const times = [];
  for (let s = 1; s <= NH; s++) {
    const rng = new C.Rng(s * 104729), arena = new C.ArenaGeom(spec, C.rules);
    const h = new C.Hunt(arena, { seed: s, hunters: 3, waves: C.rules.waves });
    let guard = 0;
    while (!h.done && guard++ < 120 * 600) { h.step(C.rules.step); h.takeEvents(); if (h.hunters.some((x) => !isFinite(x.x))) { console.log('NaN in hunt ' + s); fail++; break; } }
    if (!h.done) { console.log('hunt ' + s + ' did not end (wave ' + h.waveIndex + ')'); fail++; continue; }
    ended++; times.push(h.total);
    for (const x of h.hunters) { tot++; if (x.vitality > 0 && !x.down) surv++; }
    kills += h.kills; beasts += h.beastsTotal;
  }
  console.log('hunts: ' + ended + '/' + NH + ' finished, hunter survival ' + (100 * surv / Math.max(1, tot)).toFixed(0) + '% (target 70 to 90), beasts killed ' + kills + '/' + beasts + ', mean time ' + avg(times).toFixed(0) + ' s');
}
if (C.Programme) {
  let ok = 0; const evs = {};
  for (let s = 1; s <= ND; s++) {
    const arena = new C.ArenaGeom(spec, C.rules), p = new C.Programme(arena, { seed: s });
    let guard = 0;
    while (!p.done && guard++ < 120 * 3600) { p.step(C.rules.step); for (const e of p.takeEvents()) evs[e.type] = (evs[e.type] || 0) + 1; }
    if (p.done) ok++; else { console.log('day ' + s + ' did not end (stage ' + p.stage + ')'); fail++; }
  }
  console.log('days: ' + ok + '/' + ND + ' ran through; events ' + JSON.stringify(evs));
}
// ---- the fights the player takes part in (src/arena/play): both sides led by the opponents' own brain ----------------
for (const f of ['rules', 'world', 'brains']) load('src/arena/play/' + f + '.js');
{
  const P = C.play, wins = {}, secs = []; let hits = 0;
  for (const A of TYPES) for (const B of TYPES) for (let s = 1; s <= Math.ceil(N / 4); s++) {
    const w = new P.World(new C.ArenaGeom(spec, C.rules), s * 7919), a = w.add(new P.Actor({ type: A, team: 1 })), b = w.add(new P.Actor({ type: B, team: 2 }));
    a.x = -4.5; b.x = 4.5; b.psi = b.cmd.psi = Math.PI; w.live = true;
    const brains = [new P.brains.Fighter(a, w, 'fighter'), new P.brains.Fighter(b, w, 'fighter')];
    while (a.alive && b.alive && w.t < P.rules.timeUp) {
      for (const q of brains) q.step(P.rules.step);
      w.step(P.rules.step);
      for (const e of w.take()) if (e.type === 'hit') hits++;
      if (!isFinite(a.x + b.x + a.hp + b.hp)) { console.log('NaN in play: ' + A + ' v ' + B + ' seed ' + s); fail++; break; }
    }
    secs.push(w.t);
    if (A !== B) { wins[A] = wins[A] || [0, 0]; wins[A][1]++; if (a.alive && a.hp > b.hp) wins[A][0]++; }
  }
  console.log('play: ' + Object.keys(wins).map((k) => k + ' wins ' + (100 * wins[k][0] / wins[k][1]).toFixed(0) + '%').join(', ') + '; mean ' + avg(secs).toFixed(0) + ' s, ' + (hits / secs.length).toFixed(1) + ' wounds a fight');
}
if (fail) { console.error('FAILED (' + fail + ')'); process.exit(1); }
