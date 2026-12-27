/**
 * SoundSwitches: the music, and all the other sound, each switched off and on by itself, on the start screen (ui/start.js) and the phone page
 * (mobile/panels.js). They move the same volumes as the sliders in the game (ui/soundpanel.js): off is a volume of 0, and on again is the one it had, which is kept
 * in localStorage beside them. The volume of the effects is that of everything but the music, those who speak too (audio/audio.js).
 */
(function (Rome) {
  'use strict';

  const STORE = { music: 'rome-music-before', sound: 'rome-sound-before' };
  const USUAL = { music: 0.5, sound: 1 }; // for one that was turned down to nothing with its slider

  class SoundSwitches {
    /** Without the `audio` and `music` of a game, as before it is built, it works on what is kept, and the game begins with that. */
    constructor(audio = new Rome.Audio(), music = new Rome.Music(audio)) {
      this.audio = audio;
      this.of = { music, sound: audio };
    }

    /** `which`: 'music' or 'sound'. The mute of the game covers both. */
    on(which) { return !this.audio.muted && this.of[which].volume > 0; }

    set(which, on) {
      if (!on) { this._off(which); return; }
      if (this.audio.muted) { // only the one that was asked for comes back
        this._off(which === 'music' ? 'sound' : 'music');
        this.audio.setMuted(false);
      }
      if (!this.of[which].volume) this.of[which].setVolume(this._before(which));
    }

    _off(which) {
      const what = this.of[which];
      if (!what.volume) return;
      try { window.localStorage.setItem(STORE[which], String(what.volume)); } catch (e) { /* storage blocked */ }
      what.setVolume(0);
    }

    _before(which) {
      let v = 0;
      try { v = parseFloat(window.localStorage.getItem(STORE[which])); } catch (e) { /* storage blocked */ }
      return v > 0 && v <= 1 ? v : USUAL[which];
    }
  }

  Rome.SoundSwitches = SoundSwitches;
})(window.Rome);
