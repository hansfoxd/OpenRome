#!/usr/bin/env node
/**
 * Headless checks of the dice games (src/dice/sim), no browser. From the repository root:
 *
 *     node tools/dice_check.js [games of each kind]      default 1500
 *
 * Plays whole games of tali, tesserae and duodecim scripta between the computer's own players and checks that every game ends, that no
 * coin appears or is lost, that no seat of the games of luck has an advantage worth mentioning, and that the better player wins the
 * board game more often. Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
globalThis.window = globalThis; globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('src/rome.js');
for (const f of ['rules', 'sim/rng', 'sim/throws', 'sim/lines']) load('src/dice/' + f + '.js');
const C = window.Rome.dice, R = C.rules, N = +process.argv[2] || 1500;
let fail = 0;
const bad = (msg) => { if (fail++ < 12) console.log('FAIL ' + msg); };
const sum = (a) => a.reduce((x, y) => x + y, 0), pct = (x) => (100 * x).toFixed(1) + '%';

for (const [id, h] of Object.entries(R.houses)) {
  if (h.board.length !== 6 || h.board.some((w) => w.length !== 6)) bad('the board of ' + id + ' is not six words of six letters');
  if (h.folk.length !== 3) bad(id + ' needs three regulars');
}

/** Plays a game out; `turn(g)` does what the one whose turn it is does. */
function play(g, turn, what) {
  let steps = 0; g.open();
  while (!g.over && steps++ < 20000) { turn(g); if (Math.abs(sum(g.net) + g.pot) > 1e-9) { bad('money made or lost in ' + what); break; } }
  if (!g.over) bad(what + ' never ends'); else if (Math.abs(sum(g.net)) > 1e-9) bad('the accounts of ' + what + ' do not close');
  return g;
}

{ // tali: seats equal over many games, since the first throw goes round
  const wins = [0, 0, 0, 0], net = [0, 0, 0, 0]; let throws = 0, pots = 0;
  for (let k = 0; k < N; k++) { let top = 0; const g = play(new C.Tali({ n: 4, stake: 1, rng: new C.Rng(k + 1), first: k % 4 }), (q) => { q.act('throw'); top = Math.max(top, q.pot); }, 'tali'); wins[g.winner]++; g.net.forEach((v, i) => { net[i] += v; }); throws += g.throws; pots += top; }
  console.log('tali: ' + (throws / N).toFixed(1) + ' throws to a Venus, pot about ' + (pots / N).toFixed(1) + ' stakes; won by seat ' + wins.map((w) => pct(w / N)).join(' '));
  if (throws / N < 10 || throws / N > 40) bad('a pot of tali takes ' + throws / N + ' throws');
  if (wins.some((w) => Math.abs(w / N - 0.25) > 0.05)) bad('tali favours a seat');
}
{ // tesserae: the house's people at the table, and one who never doubles nor yields
  const wins = [0, 0, 0, 0], net = [0, 0, 0, 0], how = {}, M = N * 4, bold = [null, 0.2, 0.5, 0.8]; let doubles = 0, yields = 0;
  for (let k = 0; k < M; k++) {
    const g = play(new C.Tesserae({ n: 4, stake: 2, rng: new C.Rng(k + 7), first: k % 4 }), (q) => {
      const b = bold[q.who], w = b === null ? (q.phase === 'answer' ? 'match' : 'throw') : q.decide(b); if (w === 'double') doubles++; if (w === 'yield') yields++;
      for (const e of q.act(w)) if (e.type === 'win') how[e.how] = (how[e.how] || 0) + 1;
    }, 'tesserae');
    wins[g.winner]++; g.net.forEach((v, i) => { net[i] += v / 2; });
  }
  console.log('tesserae: won by ' + ['plain', 'careful', 'middling', 'bold'].map((n, i) => n + ' ' + pct(wins[i] / M) + ' (' + (net[i] / M).toFixed(2) + ' stakes a round)').join(', ') + '; ' + (doubles / M).toFixed(2) + ' doubles and ' + (yields / M).toFixed(2) + ' yields a round; ' + Object.entries(how).map(([a, n]) => a + ' ' + pct(n / M)).join(', '));
  if (net.some((v) => Math.abs(v / M) > 1.2)) bad('someone at the tesserae loses or wins too much a round');
  if (doubles / M < 0.15 || doubles / M > 1.6) bad('doubles a round: ' + doubles / M);
}
for (const [key, size] of Object.entries(R.sizes)) { // the board game
  const M = Math.max(20, Math.round(N / (key === 'full' ? 40 : 5))), w = { better: 0, first: 0 }; let turns = 0, hits = 0;
  for (let k = 0; k < M; k++) {
    const g = play(new C.Lines({ size: size.n, stake: 1, rng: new C.Rng(k * 13 + 5), first: k % 2 }), (q) => {
      if (q.phase === 'throw') { q.act('throw'); return; }
      const me = q.who, plan = q.plan(me ? 0.2 : 1); if (!plan.length) { bad('no plan though a move is there'); q.over = true; return; }
      for (const m of plan) for (const e of q.act('move', m)) if (e.type === 'move' && e.hit) hits++;
      if (!q.over && q.who === me) bad('a planned turn stops short');
      for (const a of q.pos) if (a.length !== size.n || a.some((p) => !(p >= 0 && p <= 37))) bad('a piece is off the way');
      for (let p = 13; p < 37; p++) if (q.pos[0].includes(p) && q.pos[1].includes(p)) bad('both on letter ' + p);
    }, 'duodecim scripta');
    if (g.winner === 0) w.better++; if (g.winner === k % 2) w.first++; turns += g.turns;
  }
  console.log('duodecim scripta, ' + size.n + ' pieces: ' + (turns / M).toFixed(0) + ' turns, ' + (hits / M).toFixed(1) + ' hits; the better player wins ' + pct(w.better / M) + ', who starts ' + pct(w.first / M));
  if (w.better / M < 0.52) bad('skill does not count with ' + size.n + ' pieces');
}
console.log(fail ? fail + ' failed' : 'ok');
process.exit(fail ? 1 : 0);
