/**
 * The two games of luck: tali (knucklebones, one pot and the Venus) and tesserae (three dice, highest throw, doubling). Pure logic: no
 * DOM, no three.js. A game is asked whose turn it is (`who`) and what they may do (`options()`), is told what they do (`act(what)`),
 * and answers with a list of events for the table to show: { type, who, ... }. Payments go through `pay` events and `pot`; `net` is what
 * each has won or lost in this game, and always sums to minus the pot.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});

  /** How a knucklebone falls: the two broad sides (3 and 4) far more often than the narrow ones (est, after throws of modern sheep bones). */
  const TALUS = [[1, 0.11], [3, 0.38], [4, 0.4], [6, 0.11]];
  function talus(rng) { let r = rng.next(); for (const [v, p] of TALUS) if ((r -= p) < 0) return v; return 6; }
  const die = (rng) => 1 + Math.floor(rng.next() * 6);

  class Pot {
    constructor(n, stake, rng, first) { this.n = n; this.stake = stake; this.rng = rng; this.who = first || 0; this.pot = 0; this.net = new Array(n).fill(0); this.over = false; this.winner = -1; this.throws = 0; }
    _pay(i, m, out, why) { this.net[i] -= m; this.pot += m; out.push({ type: 'pay', who: i, sum: m, why }); }
    _win(i, out, how) { const sum = this.pot; this.net[i] += sum; this.pot = 0; this.over = true; this.winner = i; out.push({ type: 'win', who: i, sum, how }); }
  }

  class Tali extends Pot {
    constructor(o) { super(o.n || 4, o.stake, o.rng, o.first); }
    open() { const out = []; for (let i = 0; i < this.n; i++) this._pay(i, this.stake, out, 'ante'); return out; }
    options() { return this.over ? [] : ['throw']; }
    act() {
      const i = this.who, faces = [0, 0, 0, 0].map(() => talus(this.rng)), out = [], bad = faces.filter((f) => f === 1 || f === 6).length; this.throws++;
      const venus = new Set(faces).size === 4, dogs = faces.every((f) => f === 1);
      out.push({ type: 'throw', who: i, faces, bones: true, venus, dogs, bad });
      if (venus) this._win(i, out, 'venus');
      else { if (bad) this._pay(i, bad * this.stake, out, 'fine'); this.who = (i + 1) % this.n; }
      return out;
    }
  }

  /** How many of the 216 throws of three dice give each sum. */
  const WAYS = new Array(19).fill(0);
  for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) for (let c = 1; c < 7; c++) WAYS[a + b + c]++;
  /** The chance that one throw stays under s, a tie counted as half. */
  const UNDER = WAYS.map((w, s) => (WAYS.slice(0, s).reduce((x, y) => x + y, 0) + w / 2) / 216);

  class Tesserae extends Pot {
    constructor(o) {
      super(o.n || 4, o.stake, o.rng, o.first); this.first = this.who;
      this.level = 1; this.inn = new Array(this.n).fill(true); this.sums = new Array(this.n).fill(0); this.doubled = new Array(this.n).fill(false);
      this.phase = 'throw'; this.ask = []; this.by = -1; this.playoff = false;
    }
    open() { const out = []; for (let i = 0; i < this.n; i++) this._pay(i, this.stake, out, 'ante'); return out; }
    options() {
      if (this.over) return []; if (this.phase === 'answer') return ['match', 'yield'];
      return this.playoff || this.doubled[this.who] || this.level >= 8 ? ['throw'] : ['throw', 'double'];
    }
    /** The chance of player i to have the best throw, by what lies on the table. */
    chance(i) {
      const rivals = []; for (let k = 0; k < this.n; k++) if (k !== i && this.inn[k]) rivals.push(this.sums[k]);
      const beat = (s) => rivals.reduce((p, r) => p * (r ? (s > r ? 1 : s === r ? 0.5 : 0) : UNDER[s]), 1);
      if (this.sums[i]) return beat(this.sums[i]);
      let p = 0; for (let s = 3; s < 19; s++) p += (WAYS[s] / 216) * beat(s); return p;
    }
    /** What someone of this boldness (0 to 1) does now. */
    decide(bold) {
      const i = this.who, p = this.chance(i), left = this.inn.filter(Boolean).length;
      if (this.phase === 'answer') { const cost = this.stake * this.level / 2, more = this.ask.length * cost; return p * (this.pot + cost + more * 0.6) > cost * (1.15 - 0.5 * bold) ? 'match' : 'yield'; }
      if (this.options().includes('double') && (p * left > 1.75 - 0.6 * bold || this.rng.chance(0.09 * bold))) return 'double';
      return 'throw';
    }
    _next(out) {
      const n = this.n; for (let k = 1; k <= n; k++) { const j = (this.who + k) % n; if (this.inn[j] && !this.sums[j]) { this.who = j; return; } }
      const alive = []; for (let j = 0; j < n; j++) if (this.inn[j]) alive.push(j);
      const top = Math.max(...alive.map((j) => this.sums[j])), best = alive.filter((j) => this.sums[j] === top);
      if (best.length === 1) { this._win(best[0], out, 'highest'); return; }
      for (let j = 0; j < n; j++) { this.inn[j] = best.includes(j); this.sums[j] = 0; } // a tie: these throw again
      this.playoff = true; this.who = best[0]; for (let k = 0; k < n; k++) { const j = (this.first + k) % n; if (this.inn[j]) { this.who = j; break; } }
      out.push({ type: 'tie', who: this.who, among: best, sum: top });
    }
    _alone(out) { const a = this.inn.map((v, j) => (v ? j : -1)).filter((j) => j >= 0); if (a.length !== 1) return false; this._win(a[0], out, 'alone'); return true; }
    act(what) {
      const i = this.who, out = [];
      if (!this.options().includes(what)) return out;
      if (what === 'double') {
        this.doubled[i] = true; out.push({ type: 'double', who: i, level: this.level * 2 }); this._pay(i, this.stake * this.level, out, 'double'); this.level *= 2;
        this.phase = 'answer'; this.by = i; this.ask = []; for (let k = 1; k < this.n; k++) { const j = (i + k) % this.n; if (this.inn[j]) this.ask.push(j); }
        this.who = this.ask.shift(); return out;
      }
      if (what === 'match' || what === 'yield') {
        out.push({ type: what, who: i }); if (what === 'match') this._pay(i, (this.stake * this.level) / 2, out, 'match'); else this.inn[i] = false;
        if (this.ask.length) this.who = this.ask.shift(); else { this.who = this.by; this.phase = 'throw'; this._alone(out); }
        return out;
      }
      const faces = [die(this.rng), die(this.rng), die(this.rng)], sum = faces[0] + faces[1] + faces[2], more = this.stake * this.level; this.throws++;
      out.push({ type: 'throw', who: i, faces, sum, six: sum === 18, dogs: sum === 3 }); this.sums[i] = sum;
      if (sum === 18) { for (let j = 0; j < this.n; j++) if (j !== i && this.inn[j]) this._pay(j, more, out, 'six'); this._win(i, out, 'six'); return out; }
      if (sum === 3) { this._pay(i, more, out, 'dogs'); this.inn[i] = false; if (this._alone(out)) return out; }
      this._next(out); return out;
    }
  }

  Object.assign(C, { Tali, Tesserae, throwDie: die });
})(window.Rome);
