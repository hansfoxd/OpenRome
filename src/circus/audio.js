/**
 * Race sounds: recordings (roles circus.* of data/city/sounds.js): the crowd that talks and then roars as the race warms up,
 * the team at a gallop, the whip, horns, a wreck; and made with the game's own audio context the wheels on
 * sand and the crowd's gasp. If the player has muted the game (P) the context is suspended and all of it is silent.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});
  const STRIDES = 2.14; // strides a second in the recording of the gallop

  class CircusAudio {
    constructor(game) { this.game = game; this.ctx = null; this.on = false; }

    /** `alone`: the city round about is silent meanwhile. */
    start(alone) {
      const a = this.game.audio;
      if (a) { a.unlock(); this.ctx = a.ctx; }
      if (!this.ctx) return;
      if (alone) a.elsewhere = true;
      const ctx = this.ctx, sr = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, sr * 2, sr); { const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      this.master = ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect((a && a.master) || ctx.destination); // through the city's compressor, so stacked sounds do not clip
      const loop = (role) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.master); return { g, loop: Rome.sounds.loop(ctx, 'circus.' + role, g, ['beds', 'games']) }; };
      this.murmur = loop('murmur'); this.crowd = loop('crowd');
      this.team = [loop('hoof'), loop('hoof')]; // two horses' worth, a little out of step
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 240; f.Q.value = 0.8; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start();
      this.wheels = { s, g };
      this.on = true;
      this.update(0, 0.05, 0, 16); // the seats are heard before the race, too
      Rome.sounds.need(ctx, 'circus');
    }

    /** Where a sound goes: the master, or for a far one (`this._far`, set by event) a dulling filter and a side of its own on the way there. */
    _out() {
      if (!this._far) return this.master;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300;
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.4); lp.connect(pan); pan.connect(this.master); } else lp.connect(this.master);
      return lp;
    }

    /** Plays the recording of a role (audio/samples.js), `level` times its own, `delay` s from now. */
    _rec(role, level, delay) { Rome.sounds.play(this.ctx, 'circus.' + role, this._out(), { level, delay }); }

    /** The crowd's gasp at a wreck: noise through a band that climbs, short. */
    _gasp(level) {
      const ctx = this.ctx, t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1300, t + 0.36);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.27); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 0.95);
    }

    event(type, near) {
      if (!this.on) return;
      this._far = near === false;
      const v = near === false ? 0.35 : 1;
      if (type === 'trumpet') this._rec('horn', 1);
      else if (type === 'mappa') this._rec('signal', 1);
      else if (type === 'whip' || type === 'contact') this._rec(type, v);
      else if (type === 'crash') { this._rec('crash', v); for (const at of [0.1, 0.27, 0.5, 0.8]) this._rec('debris', v * (1 - at * 0.8), at + Math.random() * 0.08); this._gasp(0.22 * (near === false ? 0.6 : 1)); }
      else if (type === 'finish') { this._rec('signal', 1); this._rec('cheer', 1); }
      this._far = false;
    }

    /** Every frame: mood 0 to 1 (the crowd), `speed` of the player's car in m/s, `vmax`. */
    update(dt, mood, speed, vmax) {
      if (!this.on) return;
      const t = this.ctx.currentTime, m = Math.min(1, Math.max(0, mood)), rel = Math.min(1, speed / (vmax || 16));
      this.murmur.g.gain.setTargetAtTime(0.35 + 0.3 * m, t, 0.4); this.crowd.g.gain.setTargetAtTime(Math.pow(m, 1.5), t, 0.3);
      this.wheels.g.gain.setTargetAtTime(0.16 * rel * rel, t, 0.1);
      this.wheels.s.playbackRate.value = 0.6 + rel * 0.8;
      const pace = Math.min(1.3, Math.max(0.75, (speed * 0.62 * 2) / (Math.PI * 2) / STRIDES)); // strides a second, as in the stage
      this.team.forEach((h, i) => { h.g.gain.setTargetAtTime(rel > 0.05 ? 0.35 + 0.65 * rel : 0, t, 0.12); h.loop.rate(pace * (i ? 0.96 : 1)); });
    }

    stop() {
      if (!this.on) return;
      this.on = false;
      for (const l of [this.murmur, this.crowd, ...this.team]) l.loop.stop();
      this.wheels.s.stop(); this.master.disconnect();
      this.game.audio.elsewhere = false;
    }
  }

  C.CircusAudio = CircusAudio;
})(window.Rome);
