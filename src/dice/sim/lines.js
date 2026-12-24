/**
 * Duodecim scripta, the game of twelve lines, for two. Pure logic: no DOM, no three.js. The way has 36 letters, 1 to 36: the middle row
 * from left to right (1 to 12), the top row from right to left (13 to 24), the bottom row from left to right (25 to 36). A piece is a
 * number: 0 waits to come in, 37 is off. The way follows R. G. Austin's reading of the lettered board of Ostia (A A, B, C, D, E); hitting,
 * blocking and taking off are filled in from alea and backgammon.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const OFF = 37, LAST = 31, FIRST_ROW = 12;

  /** Where letter p of the way lies: row 0 top, 1 middle, 2 bottom, and column 0 to 11 from the left. */
  function square(p) { return p <= 12 ? [1, p - 1] : p <= 24 ? [0, 24 - p] : [2, p - 25]; }

  /** Moves of `me` with one die: [{ i piece, from, to, die, hit }], one for each place it can start from. */
  function moves(pos, me, d) {
    const mine = pos[me], his = pos[1 - me], out = [], seen = new Set(); let back = 99, waiting = false;
    for (const p of mine) { if (p === 0) waiting = true; if (p < back) back = p; }
    for (let i = 0; i < mine.length; i++) {
      const from = mine[i]; if (from === OFF || seen.has(from)) continue; seen.add(from);
      let to = from + d;
      if (waiting && to > FIRST_ROW) continue; // nobody goes on before all are in
      if (to >= OFF) { if (back < LAST || (to > OFF && from !== back)) continue; to = OFF; }
      let n = 0; if (to !== OFF) for (const q of his) if (q === to) n++;
      if (to <= FIRST_ROW) n = 0; // the middle row is common ground: nobody is hit or stopped there
      if (n > 1) continue;
      out.push({ i, from, to, die: d, hit: n === 1 });
    }
    return out;
  }
  function apply(pos, me, m) {
    const a = pos[me].slice(), b = pos[1 - me].slice(); a[a.indexOf(m.from)] = m.to;
    if (m.hit) b[b.indexOf(m.to)] = 0;
    return me ? [b, a] : [a, b];
  }

  class Lines {
    constructor(o) { this.n = 2; this.size = o.size || 5; this.stake = o.stake; this.rng = o.rng; this.who = o.first || 0; this.pos = [0, 1].map(() => new Array(this.size).fill(0)); this.dice = []; this.phase = 'throw'; this.over = false; this.winner = -1; this.turns = 0; this.net = [0, 0]; this.pot = 0; }
    open() { this.net = [-this.stake, -this.stake]; this.pot = 2 * this.stake; return [{ type: 'pay', who: 0, sum: this.stake, why: 'ante' }, { type: 'pay', who: 1, sum: this.stake, why: 'ante' }]; }
    options() { return this.over ? [] : this.phase === 'throw' ? ['throw'] : ['move']; }
    /** All moves with the dice that are left. */
    legal() { const out = [], seen = new Set(); if (this.phase !== 'move') return out; for (const d of this.dice) if (!seen.has(d)) { seen.add(d); out.push(...moves(this.pos, this.who, d)); } return out; }
    off(i) { return this.pos[i].filter((p) => p === OFF).length; }

    act(what, m) {
      const out = [], i = this.who; if (this.over) return out;
      if (what === 'throw' && this.phase === 'throw') {
        this.dice = [0, 0, 0].map(() => C.throwDie(this.rng)); this.turns++; this.phase = 'move'; this.start = { pos: this.pos, dice: this.dice.slice() };
        out.push({ type: 'throw', who: i, faces: this.dice.slice() }); this._stuck(out);
      } else if (what === 'move' && this.phase === 'move') {
        const k = this.legal().find((q) => q.from === m.from && q.die === m.die); if (!k) return out;
        const hit = k.hit ? this.pos[1 - i].indexOf(k.to) : -1; // which piece goes back, for the table
        this.pos = apply(this.pos, i, k); this.dice.splice(this.dice.indexOf(k.die), 1); out.push(Object.assign({ type: 'move', who: i, hits: hit }, k));
        if (this.pos[i].every((p) => p === OFF)) { this.over = true; this.winner = i; const sum = this.pot; this.net[i] += sum; this.pot = 0; out.push({ type: 'win', who: i, sum, how: 'out' }); } else this._stuck(out);
      }
      return out;
    }
    /** Takes the turn back to just after the throw. */
    undo() { if (this.phase !== 'move' || !this.start || this.over) return false; this.pos = this.start.pos; this.dice = this.start.dice.slice(); return true; }
    _stuck(out) {
      if (this.dice.length && this.legal().length) return;
      if (this.dice.length) out.push({ type: 'stuck', who: this.who, dice: this.dice.slice() });
      this.dice = []; this.start = null; this.phase = 'throw'; this.who = 1 - this.who; out.push({ type: 'turn', who: this.who });
    }

    /** The moves of the whole turn for a player of this skill (0 to 1): the best end it can see, blurred for a careless one. */
    plan(skill) {
      const me = this.who, ends = new Map(), rng = this.rng;
      const walk = (pos, dice, path) => {
        let any = false; const tried = new Set();
        for (let k = 0; k < dice.length; k++) {
          if (tried.has(dice[k])) continue; tried.add(dice[k]);
          const rest = dice.slice(0, k).concat(dice.slice(k + 1));
          for (const m of moves(pos, me, dice[k])) { any = true; const q = apply(pos, me, m), key = rest.join() + '|' + sorted(q); if (!ends.has(key)) { ends.set(key, null); walk(q, rest, path.concat(m)); } }
        }
        if (!any) ends.set('end' + sorted(pos), { pos, path, left: dice.length });
      };
      walk(this.pos, this.dice.slice(), []);
      let best = null, bs = -Infinity;
      for (const e of ends.values()) { if (!e) continue; const s = value(e.pos, me, skill) - e.left * 2 + (1 - skill) * 9 * (rng.next() - 0.5); if (s > bs) { bs = s; best = e; } }
      return best ? best.path : [];
    }
  }
  const sorted = (pos) => pos.map((a) => a.slice().sort((x, y) => x - y).join()).join('/');

  /** The chance that three dice bring a piece over a distance, roughly. */
  const REACH = (() => { const r = new Array(40).fill(0); for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) for (let c = 1; c < 7; c++) for (const s of new Set([a, b, c, a + b, a + c, b + c, a + b + c])) r[s] += 1 / 216; return r; })();
  /** How good a position is for `me`: the race, pieces alone within reach of the other, and letters held. */
  function value(pos, me, skill) {
    const mine = pos[me], his = pos[1 - me], count = new Array(38).fill(0); let v = 0;
    for (const p of mine) { v += p + (p === OFF ? 2 : 0) + (p === 0 ? -2 : 0); count[p]++; }
    for (const p of his) v -= p;
    for (let p = FIRST_ROW + 1; p < OFF; p++) {
      if (count[p] > 1) v += 0.7 * skill;
      if (count[p] !== 1) continue;
      let safe = 1; for (const q of his) if (q < p) safe *= 1 - REACH[p - q];
      v -= (1 - safe) * (p + 3) * skill;
    }
    return v;
  }

  Object.assign(C, { Lines, lines: { OFF, square, moves, apply, value } });
})(window.Rome);
