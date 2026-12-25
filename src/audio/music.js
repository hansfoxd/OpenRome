/**
 * Music: one piece behind the walk and the games, from a file (who made it: data/sounds/CREDITS.md). It is heard once, rests a little and
 * begins again. An <audio> element streams it, which also works when the game is opened as a file from disk, where
 * Web Audio may not read one, and keeps the whole piece out of memory. So it does not pass through audio/audio.js and
 * has a volume of its own (P, ui/soundpanel.js), kept in localStorage; the mute is the one of all sound.
 *
 * `hushed` is set by what plays music itself, the theatre and the water organ of the arena: it fades away until they are done.
 */
(function (Rome) {
  'use strict';

  const FILE = 'data/sounds/sunlight-on-the-forum.mp3';
  const STORE = 'rome-music-volume';
  const LOUDEST = 0.25; // of the file, with the slider at the top: it is mastered far louder than the streets are (est)
  const REST = 12; // s of quiet before it begins again
  const RISE = 1.5, FALL = 2, CUT = 0.2; // s: how long it takes to come, to go for other music, and to go when it is switched off

  class Music {
    /** `audio` is the Rome.Audio of the game, for the mute. */
    constructor(audio) {
      this.audio = audio;
      this.hushed = false;
      this.volume = 0.5; // 0 to 1, as the slider stands
      try {
        const v = parseFloat(window.localStorage.getItem(STORE));
        if (v >= 0 && v <= 1) this.volume = v;
      } catch (e) { /* storage blocked */ }
      this.piece = null; // the <audio> element, once it is first heard
      this._may = false; // the browser lets it play: only after a click or a key
      this._fade = 0; // 0 silent to 1 as loud as the slider says
      this._again = 0; // when it begins again, s; 0 while it is not resting
      this._begun = false; // it has been heard since it was last loaded
      this._last = 0;
      document.addEventListener('visibilitychange', () => { if (document.hidden && this.piece) this.piece.pause(); }); // no frames come while the tab is hidden
    }

    /** From the first click or key on. Safe to call again and again. */
    unlock() {
      if (this._may) return;
      this._may = true;
      this.update();
    }

    setVolume(volume) {
      this.volume = Math.min(1, Math.max(0, volume));
      try { window.localStorage.setItem(STORE, String(this.volume)); } catch (e) { /* storage blocked */ }
    }

    /** Each frame. */
    update() {
      const now = performance.now() / 1000, dt = Math.min(0.1, now - this._last);
      this._last = now;
      if (!this._may) return;
      const on = !this.audio.muted && this.volume > 0, heard = on && !this.hushed;
      this._fade = heard ? Math.min(1, this._fade + dt / RISE) : Math.max(0, this._fade - dt / (on ? FALL : CUT));
      if (!this.piece) {
        if (!heard) return;
        this.piece = new window.Audio(FILE);
        this.piece.addEventListener('playing', () => { this._begun = true; });
        this.piece.addEventListener('error', () => this._broke());
      }
      const piece = this.piece;
      if (this._fade > 0) piece.volume = LOUDEST * this._fade * this.volume * this.volume; // squared, as the ear hears it
      else if (!piece.paused) piece.pause();
      if (!heard || !piece.paused) return;
      if (piece.ended && !this._again) this._again = now + REST;
      if (now < this._again) return;
      this._again = 0;
      if (piece.ended || piece.error) { this._begun = false; piece.load(); } // from anew: where a server gives no parts of a file there is no way back to its start
      piece.play().catch((e) => { if (e.name !== 'AbortError') this._may = false; }); // the next click or key tries again
    }

    /** The file did not come, or no further: what was heard already begins again after the rest, what was not waits for a click or a key. */
    _broke() {
      console.warn('The music ' + (this._begun ? 'broke off: ' : 'did not load: ') + FILE);
      this.piece.pause();
      if (this._begun) this._again = performance.now() / 1000 + REST;
      else this._may = false;
      this._begun = false;
    }
  }

  Rome.Music = Music;
})(window.Rome);
