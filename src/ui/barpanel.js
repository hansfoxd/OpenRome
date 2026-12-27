/**
 * BarPanel: a small panel over its place in the key bar (ui/keybar.js): time and weather (T, ui/skypanel.js), sound (ui/soundpanel.js), the ways to see the city (R, ui/explorepanel.js), the lost coins (N, ui/coins.js).
 * It frees the mouse and gives it back, and the city goes on behind it, so that a change is seen or heard at once. A key it
 * has no use for, and a click beside it, closes it and then does its own work.
 *
 * What a panel adds: `_build()` fills `root`, `sync()` shows how things stand, and `_key(e)` returns true for a key it used.
 */
(function (Rome) {
  'use strict';

  const HELD = ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight']; // these leave it open, and so does the pause
  const OTHERS = ['map', 'settings', 'travel', 'tours', 'paintings', 'history', 'time', 'coins', 'explore', 'builder']; // these open something else that needs the mouse free

  class BarPanel {
    /** `root` is an empty element of the class bar-panel, `slot()` the element it stands over, or null. */
    constructor(root, game, slot) {
      this.root = root;
      this.game = game;
      this.slot = slot;
      this.open = false;
      this.onToggle = null; // fn(open)
      this._build();
      window.addEventListener('keydown', (e) => this._press(e), true);
      document.addEventListener('pointerdown', (e) => {
        const at = this.slot();
        if (this.open && !root.contains(e.target) && !(at && at.contains(e.target))) this.close(false);
      }, true);
      window.addEventListener('resize', () => { if (this.open) this._place(); });
    }

    _press(e) {
      if (!this.open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this._key(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (this.open) this.sync();
      } else if (Rome.keys.is(e, 'builder') || !(HELD.includes(e.code) || Rome.keys.is(e, 'pause') || /^F\d/.test(e.code))) this.close(!Rome.keys.is(e, ...OTHERS));
    }

    /** Over its button in the bar, or at the middle of the view while the bar is hidden. */
    _place() {
      const at = this.slot(), r = at && at.getBoundingClientRect(), half = this.root.offsetWidth / 2 + 8;
      const x = r && r.width ? r.left + r.width / 2 : window.innerWidth / 2;
      this.root.style.left = Math.max(half, Math.min(window.innerWidth - half, x)) + 'px';
    }

    show() {
      if (this.open) return;
      this.open = true;
      this.root.hidden = false;
      if (document.pointerLockElement) document.exitPointerLock();
      this.sync();
      this._place();
      if (this.onToggle) this.onToggle(true);
    }

    /** `back`: take the mouse back for looking round (not when something else is about to open). */
    close(back) {
      if (!this.open) return;
      this.open = false;
      this.root.hidden = true;
      if (back !== false) this._back();
      if (this.onToggle) this.onToggle(false);
    }

    _back() { this.game.input.lock(); }
  }

  Rome.BarPanel = BarPanel;
})(window.Rome);
