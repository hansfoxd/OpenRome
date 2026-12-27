/**
 * Arena sounds: recordings (roles arena.* of data/city/sounds.js): the house that talks between the fights and roars with
 * the mood, steel, shield and flesh, the net, beasts, horns, coins; and made with the game's own audio context the gasp at a
 * wound, the water organ of the interval and the breath of a winded fighter. If the player has
 * muted the game (P) the context is suspended and all of it is silent. (est: the sounds are impressions, not reconstructions)
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const ROARS = { Lion: 1, Leopard: 1.18, Bear: 0.84 }; // beasts with a voice, and its pitch; the others only rattle their hatch

  class ArenaAudio {
    constructor(game) { this.game = game; this.ctx = null; this.on = false; this.last = {}; }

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
      // The stone bowl: a short synthetic echo (decaying noise, 1.3 s), a quiet send from what happens on the sand.
      const n = Math.floor(sr * 1.3), ir = ctx.createBuffer(2, n, sr);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const verb = ctx.createConvolver(), send = ctx.createGain(); verb.buffer = ir; send.gain.value = 0.28;
      this.sand = ctx.createGain(); this.sand.connect(this.master); this.sand.connect(send); send.connect(verb); verb.connect(this.master);
      const loop = (role) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.master); return { g, loop: Rome.sounds.loop(ctx, 'arena.' + role, g, ['beds', 'games']) }; };
      this.murmur = loop('murmur'); this.crowd = loop('crowd');
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start();
      this.breath = { s, g };
      this.on = true;
      Rome.sounds.need(ctx, 'arena');
    }
    stop() {
      if (!this.on) return;
      this.setOrgan(false); this.on = false;
      this.murmur.loop.stop(); this.crowd.loop.stop(); this.breath.s.stop(); this.master.disconnect();
      this.game.audio.elsewhere = false;
    }

    /** Where a sound goes: onto the sand, or for a far one (`this._far`, set by event) through a dulling filter and a side of its own. */
    _out() {
      if (!this._far) return this.sand;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.4); lp.connect(pan); pan.connect(this.sand); } else lp.connect(this.sand);
      return lp;
    }

    /** Plays the recording of a role (audio/samples.js), `level` and `rate` times its own. */
    _rec(role, level, rate) { Rome.sounds.play(this.ctx, 'arena.' + role, this._out(), { level, rate }); }
    /** The crowd's gasp when blood is drawn: noise through a band that climbs, short. */
    _gasp(level) {
      const ctx = this.ctx, t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(800, t + 0.4);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 0.95);
    }
    /** The weight of a blow: a low tone that drops, very short. */
    _thump(level) {
      const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.18);
    }
    /** The hydraulis: a few soft square voices, held while the interval lasts. Whatever comes next, a fight is over. */
    setOrgan(on) {
      if (!this.on) return;
      this._fights(false);
      if (this.game.music) this.game.music.hushed = on; // audio/music.js
      if (on && !this._org) {
        const ctx = this.ctx, g = ctx.createGain(); g.gain.value = 0.0; g.connect(this.sand); g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 1);
        const os = [196, 247, 294, 392].map((f) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; o.connect(lp); lp.connect(g); o.start(); return o; });
        this._org = { g, os };
      } else if (!on && this._org) { const o = this._org; this._org = null; o.g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6); setTimeout(() => o.os.forEach((x) => { try { x.stop(); } catch (e) { /* stopped */ } }), 800); }
    }

    /** While they fight, from the signal to the signal, or from the first beast to the end of the hunt, the music is that of danger (audio/music.js). */
    _fights(on) { if (this.game.music) this.game.music.ask('arena', on ? 'ambush' : null); }

    /** `near` is false for things far from the player (quieter); `arg`: for a swing whether it is a heavy one, for a beast its name. */
    event(type, near, arg) {
      if (!this.on) return;
      const now = this.ctx.currentTime, v = near === false ? 0.3 : 1;
      if (this.last[type] && now - this.last[type] < 0.04) return; this.last[type] = now;
      this._far = near === false;
      switch (type) {
        case 'clang': case 'parry': case 'block': case 'net': this._rec(type, v); break;
        case 'hit': this._rec('hit', v); if (near !== false && (!this.last.gasp || now - this.last.gasp > 2)) { this.last.gasp = now; this._gasp(0.04); } break;
        case 'strike': this._rec('hit', 1.35, 0.92); this._thump(0.7); break; // the player's own blow, or one on the player: it is felt
        case 'thud': this._rec('block', 1.3); this._thump(0.35); break; // the same on a shield
        case 'swing': this._rec('swing', v, arg ? 0.7 : 1); break;
        case 'beast': this._fights(true); this._rec('hatch', v); if (ROARS[arg]) this._rec('beast', v, ROARS[arg]); break;
        case 'kill': this._rec('kill', v); this._gasp(0.08); break;
        case 'coin': this._rec('coin', 1); break;
        case 'trumpet': this._rec('horn', 1); break;
        case 'start': this._rec('signal', 1); this._fights(true); break;
        case 'stop': this._rec('signal', 1, 0.84); this._fights(false); break;
        case 'cheer': case 'boo': this._rec(type, 1); break;
        default: break;
      }
      this._far = false;
    }
    /** Each frame: the crowd follows the mood, 0 to 1; the player's own breath when winded. */
    update(dt, mood, winded) {
      if (!this.on) return;
      const t = this.ctx.currentTime, m = Math.min(1, Math.max(0, mood));
      this.murmur.g.gain.setTargetAtTime(0.35 + 0.3 * m, t, 0.4); this.crowd.g.gain.setTargetAtTime(Math.pow(m, 1.5), t, 0.3);
      this.breath.g.gain.setTargetAtTime(winded ? 0.09 : 0, t, 0.25);
    }
  }
  C.ArenaAudio = ArenaAudio;
})(window.Rome);
