/** The mood of the crowd: a number per section of the stands (eight round the ring) and a general level. No three.js, no DOM. */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const TAU = Math.PI * 2, N = 8;

  class CrowdMood {
    constructor() { this.sec = new Array(N).fill(0.15); this.level = 0.15; this.base = 0.15; this.calls = { mitte: 0, iugula: 0 }; }
    sectionOf(x, y) { return Math.floor((((Math.atan2(y * 0.62, x) + TAU) % TAU) / TAU) * N) % N; }
    /** An event of strength `amount` (0..1) at the floor point (x, y) lifts the sections near it most. */
    bump(x, y, amount) {
      const s0 = this.sectionOf(x, y);
      for (let i = 0; i < N; i++) { const d = Math.min((i - s0 + N) % N, (s0 - i + N) % N); this.sec[i] = Math.min(1, this.sec[i] + amount * (d === 0 ? 1 : d === 1 ? 0.6 : d === 2 ? 0.35 : 0.2)); }
      this.level = Math.min(1, this.level + amount * 0.5);
    }
    cheer(amount) { for (let i = 0; i < N; i++) this.sec[i] = Math.min(1, this.sec[i] + amount); this.level = Math.min(1, this.level + amount); }
    update(dt) {
      for (let i = 0; i < N; i++) this.sec[i] = Math.max(this.base, this.sec[i] - dt * 0.12);
      this.level = Math.max(this.base, this.level - dt * 0.1);
    }
    /** A sim event lifts the mood where it happens. */
    react(e) {
      switch (e.type) {
        case 'hit': if (e.who) this.bump(e.who.x, e.who.y, e.dmg > 8 ? 0.25 : 0.12); break;
        case 'parry': if (e.who) this.bump(e.who.x, e.who.y, 0.15); break;
        case 'down': case 'rise': case 'pinned': if (e.who) this.bump(e.who.x, e.who.y, 0.3); break;
        case 'clang': case 'block': if (e.who) this.bump(e.who.x, e.who.y, 0.05); break;
        case 'beastKill': this.bump(e.beast.x, e.beast.y, 0.4); break;
        case 'beastHit': this.bump(e.beast.x, e.beast.y, 0.08); break;
        case 'hunterDown': this.bump(e.who.x, e.who.y, 0.3); break;
        case 'plant': this.bump(e.beast.x, e.beast.y, 0.3); break;
        case 'stopped': this.cheer(0.4); break;
        case 'missio': if (e.result.loser) this.decide(e.result.favour.a); this.cheer(0.3); break;
        default: break;
      }
    }
    /** Reads a bout's result into the calls of the crowd. */
    decide(favour) { this.calls.mitte = favour / 100; this.calls.iugula = 1 - favour / 100; return this.calls; }
  }
  C.CrowdMood = CrowdMood; C.CROWD_SECTIONS = N;
})(window.Rome);
