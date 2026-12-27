/**
 * StepSound: the game's sound, worked out instead of played. The game gets an OfflineAudioContext in place of the one that plays: the same nodes, the
 * same mix, but it stands still at every frame until the frame has said what is to be heard.
 */
(function (global) {
  'use strict';

  const RATE = 48000;

  class StepSound {
    /** `seconds`: how long the recording gets. */
    constructor(w, seconds) {
      this.w = w;
      this.pending = 0; // recordings that are being decoded
      const ctx = (this.ctx = new w.OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)), own = w.OfflineAudioContext.prototype;
      this._hold = (t) => own.suspend.call(ctx, t);
      this._go = () => own.resume.call(ctx);
      Object.defineProperty(ctx, 'state', { get: () => 'running' }); // the game is silent while it reads anything else
      ctx.suspend = ctx.resume = () => Promise.resolve(); // when it stands and goes is said here
      const decode = w.BaseAudioContext.prototype.decodeAudioData, self = this;
      w.BaseAudioContext.prototype.decodeAudioData = function (...args) {
        const p = decode.apply(this, args), done = () => { self.pending--; };
        self.pending++;
        p.then(done, done);
        return p;
      };
      w.AudioContext = w.webkitAudioContext = function () { return ctx; };
    }

    /** Waits until all that was asked for is decoded, so that nothing comes late. */
    async settle() { while (this.pending) await new Promise((res) => setTimeout(res, 0)); }

    /** Begins, and stands at 0. */
    async begin() {
      const at = this._hold(0);
      this.done = this.ctx.startRendering();
      await at;
    }

    /** Goes on to second `t` and stands there. */
    async to(t) {
      const at = this._hold(t);
      this._go();
      await at;
    }

    /** Goes on to the end. The two channels as 32 bit floats, one after the other for each moment. */
    async finish() {
      this._go();
      const buf = await this.done, [l, r] = [buf.getChannelData(0), buf.getChannelData(1)], out = new Float32Array(l.length * 2);
      for (let i = 0; i < l.length; i++) { out[2 * i] = l[i]; out[2 * i + 1] = r[i]; }
      return out;
    }
  }

  StepSound.RATE = RATE;
  global.StepSound = StepSound;
})(window);
