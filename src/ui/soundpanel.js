/**
 * SoundPanel: how loud the effects, the music and the voices are, and the switch for all, in a small panel. Up and
 * down choose a slider, left and right move it, Space switches the sound off and on, and Esc closes the panel. The
 * settings have the same controls (ui/settings.js).
 *
 * It is opened from the menu of Esc (ui/pausemenu.js), the pause cards of the games and the bar of the tours, by `Rome.ui.openSound()`.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const STEP = 5; // % a press of an arrow
  const NAMES = ['Effects', 'Music', 'Voices'];

  class SoundPanel extends Rome.BarPanel {
    /** `sky` is the SkyPanel, which makes room for this one. */
    constructor(root, game, slot, sky) {
      super(root, game, slot);
      this.sky = sky;
      this.captured = false; // the mouse was, when it opened
      Rome.ui.openSound = () => this.show();
    }

    _build() {
      const ui = Rome.ui, { audio, music } = this.game, head = el('header');
      const close = ui.button('\u00d7', () => this.close(), 'ui-close');
      close.title = 'Close (Esc)';
      this.state = el('span');
      head.append(el('b', null, 'Sound'), this.state, close);
      this.root.append(head);
      this.chosen = 0;
      this.rows = [audio, music, audio.voices].map((what, i) => {
        const slider = ui.slider(0, 100, STEP, (v) => Math.round(v) + '%', (v) => { this.chosen = i; this._set(what, v); });
        const row = ui.row(NAMES[i], slider.el);
        row.addEventListener('pointerdown', () => { this.chosen = i; this.sync(); });
        this.root.append(row);
        return { what, slider, row };
      });
      this.mute = ui.button('', () => { audio.toggle(); this.sync(); }, 'sound-mute');
      this.muteWord = el('span');
      this.mute.append(this.muteWord, el('kbd', null, 'Space'));
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['\u2191 \u2193', 'choose'], ['\u2190 \u2192', 'change'], ['Esc', 'close']]) foot.append(el('kbd', null, key), ' ' + what + ' ');
      this.root.append(this.mute, foot);
    }

    /** `v` in %. Turning one up also switches the sound on. */
    _set(what, v) {
      what.setVolume(Math.min(100, Math.max(0, v)) / 100);
      if (v > 0 && this.game.audio.muted) this.game.audio.setMuted(false);
      this.sync();
    }

    _key(e) {
      const { what } = this.rows[this.chosen], side = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
      if (side) this._set(what, Math.round(what.volume * 100) + side * STEP);
      else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') this.chosen = (this.chosen + (e.code === 'ArrowUp' ? this.rows.length - 1 : 1)) % this.rows.length;
      else if (e.code === 'Space') { if (!e.repeat) this.game.audio.toggle(); }
      else if (e.code === 'Escape') { if (!e.repeat) this.close(); }
      else return false;
      return true;
    }

    /** Follows the sound; called a few times a second while it is open. */
    sync() {
      const off = this.game.audio.muted;
      this.state.textContent = off ? 'off' : 'on';
      this.muteWord.textContent = off ? 'Switch the sound on' : 'Mute everything';
      this.root.classList.toggle('muted', off);
      this.rows.forEach(({ what, slider, row }, i) => { slider.set(what.volume * 100); row.classList.toggle('chosen', i === this.chosen); });
    }

    show() {
      this.game.audio.unlock();
      this.captured = !!document.pointerLockElement || this.sky.open;
      this.sky.close(false);
      super.show();
    }

    _back() { if (this.captured) this.game.input.lock(); }
  }

  Rome.SoundPanel = SoundPanel;
})(window.Rome);
