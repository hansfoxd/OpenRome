/**
 * Audio: the city's sound. Recordings that a person picked (audio/samples.js; which one for what is data/city/sounds.js,
 * changed in sounds.html), and a few sounds made in the browser with Web Audio where there is none.
 * This is the engine only: it owns the AudioContext and the voices and takes plain numbers from ecs/systems/audio.js,
 * which decides what is near.
 *
 * Voices, with the role of their recordings:
 *   running   what goes on without a break: the talk of a street, a market or a popina, a quiet lane, the night, the wind, the river,
 *             rain, and from their own places fountains, carts and a horse at a gallop   city.bed.*
 *   step      the walker's feet, one per half stride, both on landing       city.step.*, city.land
 *   wade      the same in water, stroke a swimmer's arms, splash a fall into it   city.wade, city.stroke, city.splash
 *   work      the trades of the shops and houses round one                  city.hammer, city.mallet, city.work.*; chime made in code
 *   call      animals: sparrows, pigeons, dogs, hens, donkeys, flies, cats  city.bird, city.coo, city.wings, city.dog, city.hens, city.donkey, city.fly, city.meow
 *   tread     the feet of the people near one, one step at a time            city.walk.*, city.run.*
 *   speak     one line of two people who talk in Latin, close by             city.speak
 *   remark    a short remark at the start of what somebody says, in a talk or in the street   voice.*   (audio/voices.js, fetched at the first one)
 *   hoof      the horse of a courier at a trot, one stride at a time        city.hoof
 *   coin, drip, thunder                                                     city.coin, city.drip, city.thunder
 *   rush      the air past one's ears in flight, by the speed               city.bed.rush
 *   cricket, purr   made in code; no recording yet
 *
 * Browsers start audio only after a click or key press: `unlock()` is called from the first one. The mute state is
 * kept in localStorage; a muted game suspends the context, so it costs nothing.
 */
(function (Rome) {
  'use strict';

  const STORE = 'rome-sound-muted';
  const STORE_VOLUME = 'rome-sound-volume';
  const STORE_VOICES = 'rome-voices-volume';
  const USUAL = 0.7; // where the slider of the voices stands at first: they are as loud as measured there, and twice that at the top
  /** How far each sound of work carries, in m: nothing is left of it there. The others: 15. */
  const CARRIES = { hammer: 40, mallet: 32, chisel: 30, saw: 28, stone: 20, crate: 22, tap: 18, knife: 18, creak: 18, dice: 12, scales: 10, chime: 10, cloth: 10, pages: 8 };
  /** The same for the animals: [m within which it is as recorded, m at which nothing is left]. */
  const CALLS = { bird: [5, 45], dog: [4, 75], coo: [3, 24], wings: [4, 50], hens: [2.5, 26], donkey: [3.5, 70], fly: [1.2, 6], meow: [1.5, 15], cricket: [2, 24] };
  const TREAD = [1.5, 7, 12]; // the same for the feet of others: as recorded, nothing left of a walker, nothing left of a runner
  const SPEAK = [1.5, 12]; // the same for people who talk
  const WALL = { level: 0.35, edge: 650 }; // what a wall between leaves of a sound: its loudness, and Hz above which it is dulled
  const APART = 0.8; // s at least from one sound of the surroundings to the next, so that they do not pile up
  /**
   * The air in flight: m/s below which it is still and at which it is at its loudest, and [at the first, at the second] what it is cut off
   * below and above (Hz) and how fast it runs. It is to stay a soft breath, never a roar or a hiss: `swoosh` is how much a turn or a start adds. (est)
   */
  const RUSH = { from: 10, full: 160, under: [60, 90], over: [350, 650], rate: [0.9, 1.1], swoosh: 0.25, ease: 0.35 };
  const OPEN = 16000; // Hz: nothing is dulled
  const SILENT = 0.004; // a voice below this is let go after a while
  const LINGER = 4; // s

  function whiteBuffer(ctx, seconds) {
    const n = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  class Audio {
    constructor() {
      this.ctx = null;
      this.ready = false;
      this.muted = false;
      try { this.muted = window.localStorage.getItem(STORE) === '1'; } catch (e) { /* storage blocked */ }
      this.elsewhere = false; // true while a game that brings its own surroundings is played: the city is not heard
      this.volume = 1; // 0 to 1, as the slider stands
      try {
        const v = parseFloat(window.localStorage.getItem(STORE_VOLUME));
        if (v >= 0 && v <= 1) this.volume = v;
      } catch (e) { /* storage blocked */ }
      /** How loud those who speak are, 0 to 1, beside `volume`: with a `volume` and a `setVolume` as the music has them, for the sliders. */
      this.voices = { volume: USUAL, setVolume: (v) => this._setVoices(v) };
      try {
        const v = parseFloat(window.localStorage.getItem(STORE_VOICES));
        if (v >= 0 && v <= 1) this.voices.volume = v;
      } catch (e) { /* storage blocked */ }
      this.onMute = null; // fn(muted), for the HUD
      this._lastStep = 0;
      this._on = new Map(); // key -> a voice that runs on
      this._rush = null; // the air in flight
      this._treads = []; // the places of the feet of others, one for each person who is heard, kept and used again
      this._next = {}; // name -> when the next one is due, s
      this._wet = 0;
      this._roof = false;
    }

    /** Starts the audio on a user gesture. Safe to call again and again. */
    unlock() {
      if (this.ctx) {
        if (!this.muted && this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC({ latencyHint: 'playback' });
        this._build();
        this.ready = true;
        if (this.muted) this.ctx.suspend();
        else Rome.sounds.need(this.ctx, 'city');
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) this.ctx.suspend();
          else if (!this.muted) this.ctx.resume();
        });
      } catch (e) {
        this.ctx = null;
        this.ready = false;
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      try { window.localStorage.setItem(STORE, this.muted ? '1' : '0'); } catch (e) { /* storage blocked */ }
      if (this.ctx) {
        if (this.muted) this.ctx.suspend();
        else { this.ctx.resume(); Rome.sounds.need(this.ctx, 'city'); }
      }
      if (this.onMute) this.onMute(this.muted);
    }

    toggle() { this.setMuted(!this.muted); }

    /** The volume of everything, the games too, 0 to 1; kept like the mute. */
    setVolume(volume) {
      this.volume = Math.min(1, Math.max(0, volume));
      try { window.localStorage.setItem(STORE_VOLUME, String(this.volume)); } catch (e) { /* storage blocked */ }
      if (this.out) this._set(this.out.gain, this.volume * this.volume, 0.03);
    }

    _setVoices(volume) {
      this.voices.volume = Math.min(1, Math.max(0, volume));
      try { window.localStorage.setItem(STORE_VOICES, String(this.voices.volume)); } catch (e) { /* storage blocked */ }
      if (this.said) this._set(this.said.gain, (this.voices.volume / USUAL) ** 2, 0.03);
    }

    // ------------------------------------------------------------------ graph
    _build() {
      const ctx = this.ctx;
      this.white = whiteBuffer(ctx, 1);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.02; comp.release.value = 0.3;
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      // The volume comes last, after the compressor, so that a lower one keeps the balance. Squared, as the ear hears it.
      this.out = ctx.createGain();
      this.out.gain.value = this.volume * this.volume;
      this.master.connect(comp).connect(this.out).connect(ctx.destination);
      this.said = ctx.createGain(); // all who speak go through this one
      this.said.gain.value = (this.voices.volume / USUAL) ** 2;
      this.said.connect(this.master);
    }

    /** Plays the recording of a role into `dest`; false if there is none (yet). See audio/samples.js. */
    _play(role, dest, opt) { return Rome.sounds.play(this.ctx, 'city.' + role, dest, opt); }

    _panner(ref) {
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF'; // tells front from behind on headphones, and never leaves one ear with nothing
      p.distanceModel = 'inverse';
      p.refDistance = ref; p.rolloffFactor = 1; p.maxDistance = 10000;
      return p;
    }

    _set(param, value, tc) {
      param.setTargetAtTime(value, this.ctx.currentTime, tc || 0.25);
    }

    get live() { return this.ready && !this.muted && this.ctx.state === 'running'; }

    // ------------------------------------------------------------------ per-frame control
    /** The listener: position, and the way it faces (f) and its up (a unit vector). */
    listener(x, y, z, fx, fy, fz) {
      if (!this.ready) return;
      const l = this.ctx.listener;
      if (l.positionX) {
        const t = this.ctx.currentTime;
        l.positionX.setValueAtTime(x, t); l.positionY.setValueAtTime(y, t); l.positionZ.setValueAtTime(z, t);
        l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
        l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
      } else {
        l.setPosition(x, y, z);
        l.setOrientation(fx, fy, fz, 0, 1, 0);
      }
    }

    /** What the ground and the roof do to the feet and to sounds from the sky: `wet` 0 to 1, `roof` whether one is under one. */
    weather(wet, roof) { this._wet = wet; this._roof = !!roof; }

    /**
     * The sounds that run on, all of them, once per scan: a Map of key -> { role ('bed.street'), level 0 to 1, edge (Hz above
     * which it is dulled), rate (speed, 1 if left out), `take` (which of its recordings, by number; any if left out), and either `lean` (-1 left to 1 right, for what is all round) or `at` [x, y, z] (for what has
     * a place; it stays one or the other) }.
     * One that is new fades in; one that is silent, or no longer in the list, fades out and is let go.
     */
    running(wanted) {
      if (!this.live) return;
      const now = this.ctx.currentTime;
      for (const [key, w] of wanted) if (w.level > SILENT && !this._on.has(key)) this._on.set(key, this._voice(w));
      for (const [key, v] of this._on) {
        const w = wanted.get(key), level = w ? w.level : 0;
        this._set(v.gain.gain, level, 0.5);
        if (w) {
          this._set(v.air.frequency, w.edge || OPEN, 0.25);
          if (w.rate) v.loop.rate(w.rate);
          if (w.at) this._place(v.place, w.at, now); else if (v.place) this._set(v.place.pan, w.lean || 0, 0.25);
        }
        if (level > SILENT) v.heard = now;
        else if (now - v.heard > LINGER) {
          v.loop.stop();
          for (const n of [v.air, v.gain, v.place]) if (n) n.disconnect();
          this._on.delete(key);
        }
      }
    }

    /** Moves one of them between two scans, for what is fast. */
    move(key, at) { const v = this._on.get(key); if (v) this._place(v.place, at, this.ctx.currentTime); }

    _voice(w) {
      const ctx = this.ctx, air = ctx.createBiquadFilter(), gain = ctx.createGain();
      const place = w.at ? this._panner(2.5) : ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      air.type = 'lowpass'; air.Q.value = 0.5; air.frequency.value = w.edge || OPEN;
      gain.gain.value = 0;
      if (w.at) this._place(place, w.at);
      else if (place) place.pan.value = w.lean || 0;
      air.connect(gain);
      if (place) gain.connect(place).connect(this.master); else gain.connect(this.master);
      return { air, gain, place, heard: ctx.currentTime, loop: Rome.sounds.loop(ctx, 'city.' + w.role, air, undefined, w.take) };
    }

    /** Puts a panner at `at`; from `now` on gliding there, for what moves. */
    _place(p, at, now) {
      if (!p.positionX) { p.setPosition(at[0], at[1], at[2]); return; }
      ['positionX', 'positionY', 'positionZ'].forEach((k, i) => { if (now === undefined) p[k].value = at[i]; else p[k].setTargetAtTime(at[i], now, 0.12); });
    }

    /**
     * The air past one's ears in flight, each frame: `speed` in m/s, `turn` how fast one turns, -1 (left) to 1, and `push` how hard one
     * speeds up or brakes, 0 to 1; `gust`, about 1, lets it swell and drop. Nothing while one drifts; then a little louder and brighter with the speed, and in a turn or a start.
     */
    rush(speed, turn, push, gust = 1) {
      const k = Math.min(1, Math.max(0, (speed - RUSH.from) / (RUSH.full - RUSH.from)));
      if (!this._rush && (!k || !this.live)) return;
      const ctx = this.ctx, r = this._rush || (this._rush = this._air()), swoosh = Math.min(1, Math.abs(turn) * 0.7 + push);
      const between = ([a, b]) => a * Math.pow(b / a, Math.sqrt(k)) * (1 + RUSH.swoosh * swoosh);
      for (const f of ['under', 'over']) this._set(r[f].frequency, between(RUSH[f]), RUSH.ease);
      for (const l of r.loops) l.rate(RUSH.rate[0] + (RUSH.rate[1] - RUSH.rate[0]) * k);
      this._set(r.gain.gain, Math.pow(k, 0.75) * (0.55 + 0.5 * gust) * (1 + RUSH.swoosh * swoosh), RUSH.ease);
      if (r.pan) this._set(r.pan.pan, 0.4 * Math.max(-1, Math.min(1, turn)), 0.2);
      if (k) r.heard = ctx.currentTime;
      else if (ctx.currentTime - r.heard > LINGER) {
        for (const l of r.loops) l.stop();
        r.gain.disconnect();
        if (r.pan) r.pan.disconnect();
        this._rush = null;
      }
    }

    /** The voice of `rush`: one recording from two places at once, one for each ear, so that the air is all round. */
    _air() {
      const ctx = this.ctx, two = ctx.createChannelMerger(2), gain = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const [under, over] = ['highpass', 'lowpass'].map((type) => { const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = 0.6; return f; });
      gain.gain.value = 0;
      two.connect(under).connect(over).connect(gain);
      if (pan) gain.connect(pan).connect(this.master); else gain.connect(this.master);
      const loops = [0, 1].map((ear) => { const into = ctx.createGain(); into.connect(two, 0, ear); return Rome.sounds.loop(ctx, 'city.bed.rush', into); });
      return { under, over, gain, pan, loops, heard: ctx.currentTime };
    }

    // ------------------------------------------------------------------ when the next one is due
    /** True if the surroundings have been still for a moment: asked before a sound that would crowd the one before it. */
    get still() { return this.live && this.ctx.currentTime - (this._last || 0) > APART; }

    /**
     * True when the next `name` is due: one every `least` to `most` s, longer the lower `rate` (0 to 1) is. It never comes at
     * once, but some time after the first call. `alone`: it keeps its distance from the other sounds of the surroundings.
     */
    due(name, least, most, rate, alone) {
      if (!(rate > 0.03) || !(alone ? this.still : this.live)) return false;
      const now = this.ctx.currentTime, at = this._next[name], wait = (least + Math.random() * (most - least)) / Math.min(1, rate);
      if (at !== undefined && now < at && at - now < most / Math.min(1, rate)) return false; // a long wait is cut short where there is more to hear
      this._next[name] = now + (at === undefined || now < at ? wait * Math.random() : wait);
      if (at === undefined || now < at) return false;
      if (alone) this._last = now;
      return true;
    }

    // ------------------------------------------------------------------ made in code
    _burst(dest, type, freq, q, dur, level, delay) {
      const ctx = this.ctx;
      const t = ctx.currentTime + (delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = this.white;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      src.connect(f).connect(g).connect(dest);
      src.start(t, Math.random() * 0.8, dur + 0.05);
    }

    _tone(dest, freq, dur, level, delay) {
      const ctx = this.ctx;
      const t = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + Math.min(0.01, dur / 4));
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    // ------------------------------------------------------------------ one-shots
    /**
     * A temporary place for a sound, that takes itself down after `life` s; the returned node is what to connect to. The
     * sound is as recorded within `ref` m, falls with the distance and is gone at `reach` m (none: it carries on). Far
     * sounds are duller, as air takes the high end first, and one behind a wall is dull and faint: `inside` says whether
     * it is; left out, `this.walled(x, y, z)` is asked, which the AudioSystem sets. `into`: where it goes, if not to the rest.
     */
    _spot(x, y, z, ref, life, reach, inside, into) {
      const ctx = this.ctx, p = this._panner(ref), l = ctx.listener;
      this._place(p, [x, y, z]);
      const d = l.positionX ? Math.hypot(x - l.positionX.value, y - l.positionY.value, z - l.positionZ.value) : 0;
      const wall = inside === undefined && this.walled ? this.walled(x, y, z) : !!inside;
      const air = ctx.createBiquadFilter(), fade = ctx.createGain(), k = this.fade(d, reach);
      air.type = 'lowpass';
      air.frequency.value = this.edge(d, wall);
      fade.gain.value = k * (wall ? WALL.level : 1);
      air.connect(fade).connect(p).connect(into || this.master);
      setTimeout(() => { try { p.disconnect(); fade.disconnect(); air.disconnect(); } catch (e) { /* gone */ } }, life * 1000);
      return air;
    }

    /** What is left of a sound at `d` m that carries `reach` m, on top of the fall with the distance: 1 to 0. */
    fade(d, reach) { const k = reach ? Math.max(0, 1 - (d * d) / (reach * reach)) : 1; return k * k; }

    /** Hz above which a sound from `d` m is dulled, by the air or by a wall between. */
    edge(d, wall) { return wall ? WALL.edge : Math.max(1500, OPEN / (1 + d / 35)); }

    /** One footstep. `speed` m/s; `hard` for a landing on both feet; `crouch` is softer; `ground` is 'stone' (default), 'earth' or 'grass'. */
    step(speed, crouch, hard, ground) {
      if (!this.live) return;
      const now = this.ctx.currentTime;
      if (now - this._lastStep < 0.12 && !hard) return;
      this._lastStep = now;
      const run = Math.min(1, speed / 6);
      const v = (0.55 + 0.45 * run) * (crouch ? 0.45 : 1) * (0.85 + Math.random() * 0.3), wet = this._wet;
      const soft = ground === 'earth' || ground === 'grass', role = 'step.' + (soft ? ground : 'stone');
      if (hard) {
        this._play('land', this.master);
        this._play(role, this.master, { level: 0.8, rate: 0.9, delay: 0.03 }); // the second foot
      }
      this._play(role, this.master, { level: hard ? 1 : v * (1 - 0.3 * wet), rate: hard ? 0.92 : 0.97 + 0.08 * run });
      if (ground === 'grass') this._play('step.rustle', this.master, { level: v * (1 - 0.4 * wet) });
      // On wet ground the foot slaps through a film of water: a short, soft, bright splash.
      if (wet > 0.3) this._burst(this.master, 'bandpass', 2600 * (0.85 + Math.random() * 0.3), 0.6, 0.09, 0.06 * v * wet);
    }

    /** How far others are heard: { walk, run } in m. */
    get earshot() { return { walk: TREAD[1], run: TREAD[2] }; }

    /**
     * One step of somebody else at (x, y, z), in place `n` (0, 1, ...; each person who is heard has their own): `runs` or walks, `soft` ground or
     * paving, `size` 1 for a grown man, less for a child, and whether a `wall` is between.
     */
    tread(n, x, y, z, runs, soft, size, wall) {
      if (!this.live) return;
      let t = this._treads[n];
      if (!t) {
        const ctx = this.ctx, place = this._panner(TREAD[0]), air = ctx.createBiquadFilter();
        air.type = 'lowpass'; air.Q.value = 0.5;
        air.connect(place).connect(this.master);
        t = this._treads[n] = { place, air };
      }
      const l = this.ctx.listener, d = l.positionX ? Math.hypot(x - l.positionX.value, y - l.positionY.value, z - l.positionZ.value) : 0;
      this._place(t.place, [x, y, z]);
      t.air.frequency.value = this.edge(d, wall);
      const level = this.fade(d, TREAD[runs ? 2 : 1]) * size * size * (wall ? WALL.level : 1) * (0.75 + Math.random() * 0.4);
      if (level > 0.01) this._play((runs ? 'run.' : 'walk.') + (soft ? 'earth' : 'stone'), t.air, { level, rate: 1.25 - 0.25 * size });
    }

    /** The recording `name` of a line that somebody says at (x, y, z), the place of their mouth. */
    speak(name, x, y, z) {
      if (this.live) this._play('speak', this._spot(x, y, z, SPEAK[0], 6, SPEAK[1], undefined, this.said), { name, steady: true });
    }

    /**
     * `person` begins to say `line` with the mouth at `at`, [x, y, z]: a remark in the voice of their own, if one is to be heard now. `opt` and what it
     * returns are those of `remark` in audio/voices.js, which is fetched at the first one.
     */
    remark(person, line, at, opt) {
      if (!this.live || !this.voices.volume) return null;
      if (Rome.voices) return Rome.voices.remark(this, person, line, at, opt);
      const said = { gone: false, own: null, stop() { this.gone = true; if (this.own) this.own.stop(); } };
      Rome.sounds.script('src/audio/voices.js').then(() => { if (!said.gone && this.live) said.own = Rome.voices.remark(this, person, line, at, opt); }).catch((err) => { console.error(err.message); });
      return said;
    }

    /** One recording of `role` from a mouth at `at`. `opt`: `name`, `rate`, `level` and `began` as `Rome.sounds.play` has them, `ref` and `reach` in m, `dull`, m from which on it loses its high end quickly, and `inside` as for `_spot`. */
    voice(role, at, opt) {
      if (!this.live) return;
      const l = this.ctx.listener, d = l.positionX ? Math.hypot(at[0] - l.positionX.value, at[1] - l.positionY.value, at[2] - l.positionZ.value) : 0;
      const p = this._spot(at[0], at[1], at[2], opt.ref || SPEAK[0], 6, opt.reach || SPEAK[1], opt.inside, this.said);
      if (opt.dull) p.frequency.value = Math.min(p.frequency.value, Math.max(1600, OPEN / (1 + (d / opt.dull) ** 2)));
      Rome.sounds.play(this.ctx, role, p, Object.assign({ steady: true }, opt));
    }

    /** One step through water, `depth` m deep: duller the deeper it is. */
    wade(speed, depth) {
      if (this.live) this._play('wade', this.master, { level: 0.5 + 0.5 * Math.min(1, speed / 4), rate: 1.08 - 0.16 * Math.min(1, depth / 1.3) + 0.06 * Math.min(1, speed / 5) });
    }

    /** One stroke of a swimmer. */
    stroke(speed) {
      if (this.live) this._play('stroke', this.master, { level: 0.6 + 0.4 * Math.min(1, speed / 3) });
    }

    /** A fall into water: `strong` 0 (a step down) to 1 (off a bridge). */
    splash(strong) {
      if (this.live) this._play('splash', this.master, { level: 0.3 + 0.7 * strong, rate: 1.25 - 0.3 * strong });
    }

    /**
     * One stride of a horse at a trot at (x, y, z), `stride` s long: two clops of two hooves each. On bare ground (`bare`) it is
     * lower and dull. One place for the whole stride, as each asks for the walls.
     */
    hoof(x, y, z, stride, bare) {
      if (!this.live) return;
      let p = this._spot(x, y, z, 2.5, 2, 45);
      if (bare) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 1100;
        f.connect(p); p = f;
      }
      for (const at of [0, 0.5]) this._play('hoof', p, { delay: at * stride, rate: bare ? 0.88 : 1, level: at ? 0.85 : 1 });
    }

    /** The voice of an animal at (x, y, z), a key of CALLS. What comes from the sky or a roof is dulled when one is under one. */
    call(kind, x, y, z) {
      if (!this.live) return;
      const [ref, reach] = CALLS[kind], p = this._spot(x, y, z, ref, 6, reach, kind === 'bird' || kind === 'wings' || kind === 'cricket' ? this._roof : undefined);
      if (this._play(kind, p) || kind !== 'cricket') return;
      const base = 4100 + Math.random() * 500; // made in code: a run of quick high pulses
      for (let i = 5 + Math.floor(Math.random() * 6); i > 0; i--) this._tone(p, base, 0.035, 0.016, i * 0.058);
    }

    /** A cat at (x, y, z) that purrs for `time` s, after `wait` s, made in code: a soft rattle of 25 beats a second, stronger as it breathes out than in. Returns what ends it sooner. */
    purr(x, y, z, time, wait = 0) {
      if (!this.live) return null;
      const ctx = this.ctx, t = ctx.currentTime + wait, end = t + time, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), beat = ctx.createGain(), breath = ctx.createGain();
      const osc = ctx.createOscillator(), deep = ctx.createGain();
      src.buffer = this.white; src.loop = true;
      band.type = 'bandpass'; band.frequency.value = 260; band.Q.value = 0.7;
      beat.gain.value = 0.5; deep.gain.value = 0.5;
      osc.connect(deep).connect(beat.gain);
      breath.gain.setValueAtTime(0, t);
      for (let at = t, out = true; at < end; out = !out) {
        const long = out ? 1.3 : 1, stop = Math.min(end, at + long), level = out ? 0.9 : 0.55;
        osc.frequency.setValueAtTime(out ? 24 : 27, at);
        breath.gain.linearRampToValueAtTime(level, at + (stop - at) * 0.3);
        breath.gain.linearRampToValueAtTime(level * 0.8, at + (stop - at) * 0.8);
        breath.gain.linearRampToValueAtTime(0.03, stop);
        at += long;
      }
      src.connect(band).connect(beat).connect(breath).connect(this._spot(x, y, z, 1.5, wait + time + 1, 9));
      src.start(t); osc.start(t);
      src.stop(end); osc.stop(end);
      return () => { const now = ctx.currentTime; if (now < end) { beat.gain.setTargetAtTime(0, now, 0.05); deep.gain.setTargetAtTime(0, now, 0.05); } };
    }

    /** A far roll of thunder. */
    thunder(x, y, z) {
      if (this.live) this._play('thunder', this._spot(x, y, z, 60, 18, 0, this._roof));
    }

    /** A drip into water at (x, y, z). */
    drip(x, y, z) {
      if (this.live) this._play('drip', this._spot(x, y, z, 2, 2, 8), { rate: 0.85 + Math.random() * 0.3 });
    }

    /** A coin on the counter at (x, y, z). */
    coin(x, y, z) {
      if (this.live) this._play('coin', this._spot(x, y, z, 2.5, 2, 12));
    }

    /**
     * One sound of work from (x, y, z), the place where it is done: a run of blows, or a single noise. `hammer` and `mallet`
     * are those of the workshops. `inside`: behind a wall or a shut door.
     */
    work(kind, x, y, z, inside) {
      if (!this.live) return;
      const p = this._spot(x, y, z, 2.5, 9, CARRIES[kind] || 15, inside);
      if (Rome.sounds.work(this.ctx, 'city.' + (kind === 'hammer' || kind === 'mallet' ? kind : 'work.' + kind), p)) return;
      if (kind === 'chime') for (let i = Math.random() < 0.5 ? 1 : 0; i < 2; i++) this._tone(p, 2300 + i * 420, 0.5, 0.03, i * 0.3); // small metal, made in code
    }
  }

  Rome.Audio = Audio;
})(window.Rome);
