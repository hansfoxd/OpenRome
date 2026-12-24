/**
 * The day's order (ordo) of a munus, run by AI actors: pompa, the morning venatio, the midday interval (comic fights, a
 * text card in place of the executions, sparsiones, missilia), the afternoon pairs, and the close. Used by the spectator
 * and by the checks. A day is compressed to 12 to 20 minutes of game time (est). No three.js, no DOM.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules;
  const TYPES = ['murmillo', 'thraex', 'retiarius', 'secutor', 'hoplomachus'];

  class Programme {
    /** opts: { seed, pairs (default 5), waves (default the first two), noHunt } */
    constructor(arena, opts) {
      opts = opts || {};
      this.arena = arena; this.opts = opts; this.rng = new C.Rng(opts.seed || 3); this.events = [];
      this.crowd = new C.CrowdMood();
      this.pairs = opts.pairs || 5; this.pairIndex = -1;
      this.stages = ['pompa'].concat(opts.noHunt ? [] : ['venatio'], ['interval', 'munera', 'close']);
      this.i = -1; this.stage = ''; this.t = 0; this.total = 0; this.hunt = null; this.bout = null; this.done = false; this.placard = null;
      this.interval = [['comic', 9], ['card', 9], ['sparsio', 6], ['missilia', 8]]; this.intervalI = 0; this.intervalT = 0;
      this._next();
    }
    takeEvents() { const e = this.events.slice(); this.events.length = 0; return e; }
    get pompaT() { return this.stage === 'pompa' ? this.t : 0; }
    get pompaLen() { return 42; }

    _next() {
      this.i++;
      if (this.i >= this.stages.length) { this.done = true; this.stage = 'done'; return; }
      this.stage = this.stages[this.i]; this.t = 0;
      this.events.push({ type: 'stage', stage: this.stage });
      if (this.stage === 'venatio') this.hunt = new C.Hunt(this.arena, { seed: this.rng.range(1, 99999) | 0, hunters: 3, waves: this.opts.waves || R.waves.slice(0, 2) });
      if (this.stage === 'interval') { this.intervalI = 0; this.intervalT = 0; this.events.push({ type: 'interval', part: this.interval[0][0] }); }
      if (this.stage === 'munera') this._nextBout();
      if (this.stage === 'close') this.events.push({ type: 'palm' });
    }

    _nextBout() {
      this.pairIndex++;
      if (this.pairIndex >= this.pairs) { this._next(); return; }
      const rng = this.rng, ta = rng.pick(TYPES), tb = rng.pick(R.matchups[ta]);
      this.arena.clearScenery();
      const a = C.makeFighter('p' + this.pairIndex + 'a', ta, rng), b = C.makeFighter('p' + this.pairIndex + 'b', tb, rng);
      const diff = this.pairIndex >= this.pairs - 1 ? 'champion' : this.pairIndex < 1 ? 'novice' : 'fighter';
      this.bout = new C.Bout(a, b, this.arena, { seed: rng.range(1, 99999) | 0, difficulty: diff, rules: 'mercy' });
      this.placard = { index: this.pairIndex + 1, of: this.pairs, a: { name: a.name, type: ta, ludus: a.ludus, record: a.record }, b: { name: b.name, type: tb, ludus: b.ludus, record: b.record } };
      this.events.push({ type: 'placard', placard: this.placard });
    }

    step(dt) {
      if (this.done) return;
      this.total += dt; this.t += dt; this.crowd.update(dt);
      const ev = this.events;
      switch (this.stage) {
        case 'pompa': if (this.t >= this.pompaLen) this._next(); break;
        case 'venatio': {
          const h = this.hunt; h.step(dt);
          for (const e of h.takeEvents()) { e.src = 'hunt'; ev.push(e); this._react(e); }
          if (h.done) this._next();
          break;
        }
        case 'interval': {
          this.intervalT += dt;
          const [name, len] = this.interval[this.intervalI];
          if (this.intervalT >= len) { this.intervalI++; this.intervalT = 0; if (this.intervalI >= this.interval.length) { this._next(); break; } ev.push({ type: 'interval', part: this.interval[this.intervalI][0] }); }
          if (name === 'sparsio' || name === 'missilia') this.crowd.cheer(dt * 0.1);
          break;
        }
        case 'munera': {
          const b = this.bout; b.step(dt);
          for (const e of b.takeEvents()) { e.src = 'bout'; ev.push(e); this._react(e); }
          if (b.done) this._nextBout();
          break;
        }
        case 'close': if (this.t >= 8) this._next(); break;
        default: break;
      }
    }

    _react(e) { this.crowd.react(e); }

    /** Ends the current stage at once (the "skip to the next event" key); the AI plays it out in a blink. */
    skip() {
      const start = this.i; let n = 0;
      if (this.stage === 'venatio' || this.stage === 'munera') {
        const idx = this.pairIndex;
        while (!this.done && this.i === start && (this.stage !== 'munera' || this.pairIndex === idx) && n++ < 120 * 900) this.step(R.step);
      } else this._next();
    }
  }
  C.Programme = Programme;
})(window.Rome);
