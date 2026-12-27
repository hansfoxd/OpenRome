/**
 * Music. Behind the walk and the games two pieces take turns (WALK): each goes round twice without a break, then it is quiet for a while, and
 * the other one follows; whoever comes back begins with the one that did not come first the last time. Among the great monuments a piece of their own (GRAND) is
 * heard instead, with the same quiet between: `among` says when one is there, and the one goes over into the other. A piece for danger takes their place while
 * somebody asks for it: a fight in the arena (`ask`, PIECES). It comes in at once, goes
 * softly a little after the danger is over, and goes on where it was if that was only a pause.
 *
 * The pieces are loops of one loudness (data/sounds/music.js and those beside it, built by tools/sfx/build_music.py; where they are from:
 * data/sounds/CREDITS.md), each loaded when it is first heard. They are played like the backgrounds of the city (audio/samples.js), but go out
 * beside the effects and have a volume of their own (ui/soundpanel.js), kept in localStorage; the mute is the one of all sound.
 *
 * `hushed` is set by what plays music itself, the theatre, and the water organ of the arena: everything here fades away
 * until they are done.
 */
(function (Rome) {
  'use strict';

  const STORE = 'rome-music-volume', STORE_FIRST = 'rome-music-first';
  const LOUDEST = 0.83; // of the file, with the slider at the top; halfway it lies near the talk of a full street (est)
  const WALK = ['music', 'music.second']; // roles of data/city/sounds.js
  const GRAND = ['music.gates']; // the same among the great monuments of the city
  const PIECES = { ambush: 'music.ambush' }; // what can be asked for
  const ROUNDS = 2; // of a piece of the walk, one after the other
  const QUIET = [45, 100]; // s between two of them
  const AFTER = { danger: 12, other: 2 }; // s of quiet after a fight, and after other music
  const COME = 0.5, GO = 0.7, SLIDE = 0.05; // s, time constants: beginning, making way for other music, following the slider
  const CROSS = 1.4; // the same where one piece goes over into the other because of the place
  const SETTLE = [4, 10], STAY = 40; // s that one has to be there, or away, before the music follows, and s at least from one change to the next
  const SOON = 8; // s after which that piece begins, for whoever comes there while it is quiet
  const RUSH = 0.15, CALM = 1.3; // the same for the piece of danger: beginning, and when it is over
  const END = 4; // s before its end in which a piece of the walk goes
  const LAST = 3; // s that the danger has to be over
  const KEEP = 5, KEPT = 60; // s without a sound after which a loop is let go: of the walk, of danger

  const store = (key, value) => { try { if (value === undefined) return window.localStorage.getItem(key); window.localStorage.setItem(key, value); } catch (e) { /* storage blocked */ } return null; };

  /** One piece that is heard, or fades. */
  class Piece {
    constructor(ctx, role) {
      this.ctx = ctx;
      this.role = role;
      this.out = ctx.createGain();
      this.out.gain.value = 0;
      this.out.connect(ctx.destination);
      this.loop = Rome.sounds.loop(ctx, role, this.out);
      this.level = 0; // of `out`, as it was last set
      this.since = ctx.currentTime; // when that was, s
    }
    /** `ease`: s, the time constant with which it goes there. */
    set(level, ease) {
      if (level === this.level) return;
      this.out.gain.setTargetAtTime(level, this.ctx.currentTime, ease);
      this.level = level;
      this.since = this.ctx.currentTime;
    }
    /** s for which it has been silent. */
    get silent() { return this.level ? 0 : this.ctx.currentTime - this.since; }
    /** s of its rounds that are left, or Infinity while it is still being loaded. */
    get left() { const { began, long } = this.loop; return long ? began + ROUNDS * long - this.ctx.currentTime : Infinity; }
    stop() { this.loop.stop(); this.out.disconnect(); }
  }

  class Music {
    /** `audio` is the Rome.Audio of the game: its context, which the first click or key starts, and the mute. */
    constructor(audio) {
      this.audio = audio;
      this.hushed = false;
      this.volume = 0.5; // 0 to 1, as the slider stands
      const v = parseFloat(store(STORE));
      if (v >= 0 && v <= 1) this.volume = v;
      this._turn = null; // which of WALK is heard, or comes next
      this._walk = null; // the Piece of the walk
      this._left = null; // the one that goes, when the place asked for another
      this._last = null; // the role that was heard last
      this.grand = false; // whether it is the piece of the great monuments
      this._there = false; // whether one is among them, since `_since`
      this._since = 0;
      this._changed = -STAY;
      this._next = 0; // when the next one begins, s
      this._asked = new Map(); // who asks -> { name, level }
      this._danger = null; // the Piece that was asked for
      this._over = 0; // when nobody asked for it any more, s
      this._wants = null; // what is asked for now, or was until a moment ago
    }

    /** Whoever moves the slider wants to hear something: a pause between two pieces ends. */
    setVolume(volume) {
      this.volume = Math.min(1, Math.max(0, volume));
      this._next = 0;
      store(STORE, String(this.volume));
    }

    /** `who` wants the piece `name` (PIECES) from now on, `level` times as loud; null: no longer. May be called each frame. */
    ask(who, name, level) {
      if (!name || !PIECES[name]) { this._asked.delete(who); return; }
      const q = this._asked.get(who);
      if (q && q.name === name) q.level = level === undefined ? 1 : level; else this._asked.set(who, { name, level: level === undefined ? 1 : level });
    }

    /** Whether one is among the great monuments now. May be called again and again; the music follows after a while. */
    among(grand) {
      if (!this.audio.ready || grand === this._there) return;
      this._there = grand;
      this._since = this.audio.ctx.currentTime;
    }

    /** Each frame. A muted game stands still, and the music with it. */
    update() {
      if (!this.audio.live) return;
      const now = this.audio.ctx.currentTime, loud = LOUDEST * this.volume * this.volume; // squared, as the ear hears it
      const asked = this._asked.values().next().value || null;
      if (asked) { this._wants = asked; this._over = now; } else if (this._wants && now - this._over > LAST) this._wants = null;
      this._dangers(this._wants, loud);
      this._walks(now, this._wants ? 0 : loud);
    }

    _dangers(wants, loud) {
      const { ctx } = this.audio, level = wants && !this.hushed ? loud * wants.level : 0, role = wants && PIECES[wants.name];
      if (this._danger && (role ? this._danger.role !== role : false)) { this._danger.stop(); this._danger = null; }
      if (level && !this._danger) this._danger = new Piece(ctx, role);
      const d = this._danger;
      if (!d) return;
      d.set(level, !level ? (this.hushed ? GO : CALM) : d.level ? COME : RUSH);
      if (d.silent > KEPT) { d.stop(); this._danger = null; }
    }

    /** Changes over to the piece of the place, when one has been there for a while. */
    _follow(now) {
      if (this._there === this.grand || now - this._since < SETTLE[this._there ? 0 : 1] || now - this._changed < STAY) return;
      this.grand = this._there;
      this._changed = now;
      const w = this._walk;
      if (w && !w.ends) {
        if (this._left) this._left.stop();
        this._left = w;
        this._drop(w);
        this._next = now;
      } else if (this.grand && !w && this._last !== GRAND[0]) this._next = Math.min(this._next, now + SOON);
    }

    /** The piece `w` is over, or goes: the other one of the walk comes after it. */
    _drop(w) {
      this._walk = null;
      this._last = w.role;
      if (WALK.includes(w.role)) this._turn = (this._turn + 1) % WALK.length;
    }

    _walks(now, loud) {
      this._follow(now);
      if (this._left) {
        this._left.set(0, CROSS);
        if (this._left.silent > KEEP) { this._left.stop(); this._left = null; }
      }
      const level = this.hushed ? 0 : loud, w = this._walk;
      if (!w) {
        if (!level) { this._next = Math.max(this._next, now + (this._wants ? AFTER.danger : this.hushed && this._turn !== null ? AFTER.other : 0)); return; }
        if (now < this._next) return;
        if (this.grand) {
          this._walk = new Piece(this.audio.ctx, GRAND[0]);
          this._walk.set(level, this._left ? CROSS : COME);
          return;
        }
        if (WALK.length < 2) this._turn = 0;
        else if (this._turn === null) { this._turn = store(STORE_FIRST) === '0' ? 1 : 0; store(STORE_FIRST, String(this._turn)); }
        this._walk = new Piece(this.audio.ctx, WALK[this._turn]);
        this._walk.set(level, this._left ? CROSS : COME);
        return;
      }
      if (w.left < END) w.ends = true;
      w.set(w.ends ? 0 : level, w.ends || !level ? GO : w.level ? SLIDE : COME);
      if (w.silent < KEEP) return;
      w.stop();
      this._drop(w);
      if (w.ends) this._next = now + QUIET[0] + Math.random() * (QUIET[1] - QUIET[0]);
    }
  }

  Object.assign(Music, { PIECES, WALK });
  Rome.Music = Music;
})(window.Rome);
