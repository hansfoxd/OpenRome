/**
 * The mood of the house: a level for each of six wedges of the seats, from what happens on the stage. It never quite rests: the
 * claque, the paid clappers, starts somewhere and the rest follow. No three.js, no DOM.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const N = 6;

  class HouseMood {
    constructor(seed) { this.rng = new C.Rng(seed || 5); this.sec = new Array(N).fill(0.08); this.base = 0.08; this.wave = []; this.t = 0; }
    /** The wedge of a point (x, y) of the model's frame, counted from -X round the back of the house to +X. */
    static sectionOf(x, y) { const a = Math.atan2(-y, -x); return Math.max(0, Math.min(N - 1, Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / Math.PI * N))); }
    get level() { return this.sec.reduce((a, b) => a + b, 0) / N; }
    /** A cheer that starts in one wedge and runs round. */
    cheer(amount, from) {
      const s = from == null ? Math.floor(this.rng.next() * N) : from;
      for (let i = 0; i < N; i++) this.wave.push({ at: this.t + Math.abs(i - s) * 0.18, i, amount: amount * (1 - 0.07 * Math.abs(i - s)) });
    }
    update(dt) {
      this.t += dt;
      this.wave = this.wave.filter((w) => { if (w.at > this.t) return true; this.sec[w.i] = Math.min(1, this.sec[w.i] + w.amount); return false; });
      for (let i = 0; i < N; i++) this.sec[i] = Math.max(this.base, this.sec[i] - dt * (0.05 + 0.13 * this.sec[i]));
    }
    react(e, favour) {
      switch (e.type) {
        case 'part':
          if (e.part.kind === 'herald') this.cheer(0.45); else if (e.part.kind === 'curtain') this.cheer(0.4); else if (e.part.kind === 'change') this.cheer(0.15 + (favour == null ? 50 : favour) * 0.006);
          else if (e.part.kind === 'caption') this.hush(0.25); else if (e.part.kind === 'dance') this.hush(0.12);
          break;
        case 'hit': if (e.step.key === 'turn') this.cheer(e.q === 'perfect' ? 0.2 : 0.1); break;
        case 'held': this.cheer(0.24); break;
        case 'burst': this.cheer(0.42); break;
        default: break;
      }
    }
    hush(to) { this.wave.length = 0; for (let i = 0; i < N; i++) this.sec[i] = Math.min(this.sec[i], to); }
  }
  C.HouseMood = HouseMood; C.HOUSE_SECTIONS = N;
})(window.Rome);
