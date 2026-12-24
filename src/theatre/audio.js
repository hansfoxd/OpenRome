/**
 * The sound of the theatre mode. Recordings (roles theatre.* of data/city/sounds.js): the house that talks, roars and boos, a flute
 * before the show, and the lyre, played from six recorded strings. The rest is made with the game's own audio context: pipes with a drone, drum, cymbals,
 * the wooden foot clapper (scabellum) that beats time, and a chorus on open vowels. The tune comes from sim/score.js and is
 * put on the clock of the sound a little ahead, so the beat never waits for a frame; `now()` is that clock, and the mode runs the
 * show by it. If the player has muted the game (P) the context is suspended and the show runs on the clock of the frames.
 * (est: impressions of the instruments; no music of a pantomime survives)
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const AHEAD = 0.22; // s of music put on the clock in advance
  const STRINGS = { lyre1: 203.5, lyre2: 242, lyre3: 318, lyre4: 407.5, lyre5: 543, lyre6: 814.5 }; // Hz of each recorded string

  class TheatreAudio {
    constructor(game) { this.game = game; this.ctx = null; this.on = false; this.next = 0; this.live = new Set(); }

    /** `alone`: the city round about is silent meanwhile. */
    start(alone) {
      const a = this.game.audio; if (a) { a.unlock(); this.ctx = a.ctx; }
      if (!this.ctx) return;
      if (alone) a.elsewhere = true;
      if (this.game.music) this.game.music.hushed = true; // the plays have music of their own
      const ctx = this.ctx, sr = ctx.sampleRate, out = (a && a.master) || ctx.destination;
      const mk = (secs, fn) => { const b = ctx.createBuffer(1, Math.floor(sr * secs), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i / sr, i); return b; };
      this.noise = mk(2, () => Math.random() * 2 - 1);
      this.clack = mk(0.09, (t) => (Math.sin(t * 2 * Math.PI * 920) * 0.6 + Math.sin(t * 2 * Math.PI * 1510) * 0.35 + (Math.random() * 2 - 1) * 0.5) * Math.exp(-t * 75));
      this.skin = mk(0.35, (t) => (Math.sin(2 * Math.PI * (118 * t - 60 * t * t)) + (Math.random() * 2 - 1) * 0.22 * Math.exp(-t * 60)) * Math.exp(-t * 13));
      this.brass = mk(0.9, (t) => (Math.sin(t * 2 * Math.PI * 3310) + Math.sin(t * 2 * Math.PI * 4470) + Math.sin(t * 2 * Math.PI * 5230) + (Math.random() * 2 - 1)) * 0.25 * Math.exp(-t * 5.5));
      this.hands = mk(0.05, (t) => (Math.random() * 2 - 1) * Math.exp(-t * 130));
      this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(out);
      const n = Math.floor(sr * 1.5), ir = ctx.createBuffer(2, n, sr);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      this.verb = ctx.createConvolver(); this.verb.buffer = ir; this.send = ctx.createGain(); this.send.gain.value = 0.3; this.master.connect(this.send); this.send.connect(this.verb); this.verb.connect(out);
      this.house = ctx.createGain(); this.house.gain.value = 0.5; this.house.connect(out); // the seats: without the echo of the stage
      const loop = (role) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.house); return { g, loop: Rome.sounds.loop(ctx, 'theatre.' + role, g, ['beds', 'games']) }; };
      this.murmur = loop('murmur'); this.roar = loop('crowd'); this.clapT = 0; this.on = true;
      Rome.sounds.need(ctx, 'theatre');
    }
    stop() { if (!this.on) return; this.silence(); this.murmur.loop.stop(); this.roar.loop.stop(); for (const n of [this.house, this.master, this.send, this.verb]) n.disconnect(); this.on = false; this.game.audio.elsewhere = false; if (this.game.music) this.game.music.hushed = false; }

    /** Seconds on the clock of the sound, or null while it stands still. */
    now() { return this.on && this.ctx.state === 'running' ? this.ctx.currentTime : null; }

    _shot(buf, at, vol, rate) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); g.connect(this.master); s.start(at); this._keep(s, at); }
    _keep(s, at) { this.live.add(s); s.onended = () => this.live.delete(s); }
    /** Stops what has been put on the clock and not yet ended. */
    silence() { for (const s of this.live) try { s.stop(); } catch (e) { /* ended */ } this.live.clear(); }

    /** A reed pipe: a buzzing double reed through the resonances of a narrow tube, with a little shake on long notes. */
    _pipe(at, f, len, v) {
      const ctx = this.ctx, g = ctx.createGain(), b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter(), mix = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.13 * v, at + 0.035); g.gain.setValueAtTime(0.11 * v, at + Math.max(0.05, len - 0.05)); g.gain.linearRampToValueAtTime(0, at + len);
      b1.type = 'bandpass'; b1.frequency.value = 1150; b1.Q.value = 1.6; b2.type = 'lowpass'; b2.frequency.value = 2600; mix.connect(b1); mix.connect(b2); b1.connect(g); const soft = ctx.createGain(); soft.gain.value = 0.35; b2.connect(soft); soft.connect(g); g.connect(this.master);
      const shake = ctx.createOscillator(), depth = ctx.createGain(); shake.frequency.value = 5.3; depth.gain.setValueAtTime(0, at); depth.gain.linearRampToValueAtTime(f * 0.007, at + Math.min(0.4, len)); shake.connect(depth);
      for (const [k, d] of [[1, 0], [1.003, 0], [0.5, 1]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = d ? 'square' : 'sawtooth'; o.frequency.setValueAtTime(f * k * 0.985, at); o.frequency.linearRampToValueAtTime(f * k, at + 0.04); q.gain.value = d ? 0.25 : 0.5; depth.connect(o.frequency); o.connect(q); q.connect(mix); o.start(at); o.stop(at + len + 0.02); this._keep(o); }
      shake.start(at); shake.stop(at + len + 0.02); this._keep(shake);
    }
    _drone(at, f, len) { const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.045, at + 0.25); g.gain.setValueAtTime(0.045, at + Math.max(0.3, len - 0.2)); g.gain.linearRampToValueAtTime(0, at + len + 0.05); lp.connect(g); g.connect(this.master); for (const k of [0.5, 0.502, 0.75]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(lp); o.start(at); o.stop(at + len + 0.1); this._keep(o); } }
    /** A string plucked: the recorded one nearest in pitch, brought to it. */
    _pluck(at, f, v) {
      let best = null;
      for (const name in STRINGS) if (!best || Math.abs(Math.log(STRINGS[name] / f)) < Math.abs(Math.log(STRINGS[best] / f))) best = name;
      const m = Rome.sounds.roleOf('theatre.lyre'), b = Rome.sounds.buffer(best);
      if (m && b) this._shot(b, at, m.level * v, f / STRINGS[best]);
    }
    /** Men's voices on "ah" and "oh", in unison and at the octave. */
    _chorus(at, f, len, v) {
      const ctx = this.ctx, g = ctx.createGain(), src = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.09 * v, at + 0.12); g.gain.setValueAtTime(0.09 * v, at + Math.max(0.15, len - 0.15)); g.gain.linearRampToValueAtTime(0, at + len + 0.06); g.connect(this.master);
      for (const [q, w, a] of [[640, 6, 1], [1080, 9, 0.6], [2450, 12, 0.22]]) { const b = ctx.createBiquadFilter(), k = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = q; b.Q.value = w; k.gain.value = a; src.connect(b); b.connect(k); k.connect(g); }
      for (const [k, d] of [[0.5, -7], [0.5, 6], [0.5, 1], [1, -4]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.detune.value = d + Math.random() * 8 - 4; const q = ctx.createGain(); q.gain.value = k === 1 ? 0.35 : 0.8; o.connect(q); q.connect(src); o.start(at); o.stop(at + len + 0.1); this._keep(o); }
    }

    /** Starts the tune of a scene at its beat `from`. */
    play(score) { this.score = score; this.next = 0; }
    /** Puts the music of the next moment on the clock; `t` is where the scene stands, in seconds. */
    pump(t) {
      if (!this.on || !this.score || this.now() == null) return;
      const s = this.score, ctx = this.ctx, zero = ctx.currentTime - t;
      while (this.next < s.events.length && s.events[this.next].b * s.spb < t + AHEAD) {
        const e = s.events[this.next++], at = Math.max(ctx.currentTime, zero + e.b * s.spb), len = e.len * s.spb;
        if (e.b * s.spb < t - 0.1) continue;
        if (e.k === 'pipe') this._pipe(at, e.f, len, e.v); else if (e.k === 'drone') this._drone(at, e.f, len); else if (e.k === 'lyre') this._pluck(at, e.f, e.v); else if (e.k === 'chorus') this._chorus(at, e.f, len, e.v);
        else if (e.k === 'drum') this._shot(this.skin, at, 0.6 * e.v, 1); else if (e.k === 'scabellum') this._shot(this.clack, at, 0.34 * e.v, e.v > 0.9 ? 0.9 : 1.05); else if (e.k === 'cymbal') this._shot(this.brass, at, 0.14 * e.v, 1);
      }
    }
    quiet() { this.score = null; this.silence(); }

    event(type) {
      if (this.now() == null) return; const t = this.ctx.currentTime;
      if (type === 'perfect') this._shot(this.brass, t, 0.05, 1.7); else if (type === 'miss') this._shot(this.skin, t, 0.4, 0.55); else if (type === 'curtain') this._shot(this.noise, t, 0.02, 0.4);
      else if (type === 'whistle') { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(1900, t); o.frequency.linearRampToValueAtTime(2700, t + 0.12); o.frequency.linearRampToValueAtTime(1700, t + 0.45); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.04); g.gain.linearRampToValueAtTime(0, t + 0.5); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.52); }
      else if (type === 'boo') Rome.sounds.play(this.ctx, 'theatre.boo', this.house);
      else if (type === 'staff') { for (let i = 0; i < 3; i++) this._shot(this.clack, t + i * 0.45, 0.45, 0.45); Rome.sounds.play(this.ctx, 'theatre.flute', this.master, { delay: 1.7, steady: true }); }
    }

    /** Each frame: the murmur, the cheers and the clapping hands follow the house. */
    update(dt, level) {
      if (this.now() == null) return; const t = this.ctx.currentTime, loud = Math.max(0, level - 0.3);
      this.murmur.g.gain.setTargetAtTime(0.12 + level * 0.4, t, 0.4); this.roar.g.gain.setTargetAtTime(Math.pow(loud / 0.7, 1.3), t, 0.25);
      this.clapT -= dt * (level > 0.14 ? 8 + level * 70 : 0); let n = 0;
      while (this.clapT < 0 && n++ < 6) { this.clapT += 1; this._shot(this.hands, t + Math.random() * 0.05, 0.03 + Math.random() * 0.05 * level, 0.5 + Math.random() * 0.6); }
      if (this.clapT < 0) this.clapT = 0;
    }
  }
  C.TheatreAudio = TheatreAudio;
})(window.Rome);
