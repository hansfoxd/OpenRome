/**
 * The sounds of the dice table, recordings (roles dice.* of data/city/sounds.js): bones in the cup and on wood, coins, pieces, a lyre when a
 * game is won or lost. The noise of the house itself (cups, stools, talk) goes on from the city's own audio system. Nothing is heard while the player has muted it (P).
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const TUNE = { win: [['lyre4', 1], ['lyre4', 1.25], ['lyre5', 1.125], ['lyre6', 1]], lose: [['lyre3', 0.96], ['lyre3', 0.81], ['lyre2', 0.85]] }; // [string, pitch]: a chord up, three steps down
  class DiceAudio {
    constructor(game) { this.game = game; this.on = false; this.rattle = 0; }
    start() {
      const a = this.game.audio; if (!a) return; a.unlock(); this.ctx = a.ctx; if (!this.ctx) return;
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(a.master || this.ctx.destination); this.on = true;
      Rome.sounds.need(this.ctx, 'dice');
    }
    stop() { if (this.on) this.master.disconnect(); this.on = false; }
    _rec(role, level, opt) { if (this.on && this.ctx.state === 'running') Rome.sounds.play(this.ctx, 'dice.' + role, this.master, Object.assign({ level }, opt)); }
    play(kind, v = 1) {
      if (kind === 'land') this._rec('die', v); else if (kind === 'coin' || kind === 'piece') this._rec(kind, v);
      else if (TUNE[kind]) TUNE[kind].forEach(([name, rate], i) => this._rec('lyre', 1, { name, rate, steady: true, delay: i * (kind === 'win' ? 0.12 : 0.18) }));
    }
    /** Each frame; `shaking`: the cup is being shaken. */
    update(dt, shaking) { if (!shaking) { this.rattle = 0; return; } this.rattle -= dt; if (this.rattle < 0) { this.rattle = 0.045 + Math.random() * 0.055; this._rec('die', 0.3 + Math.random() * 0.25, { rate: 1.1 + Math.random() * 0.35 }); } }
  }
  C.DiceAudio = DiceAudio;
})(window.Rome);
