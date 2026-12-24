/**
 * Setting the painter's place by hand, with the painting half seen over the city: move with W A S D, Q and E, drag to turn, roll the
 * wheel for the width of view, and move the point straight ahead over the canvas with the arrows. Everything is kept in this browser at once, and *Save
 * into the game* writes it to data/city/paintings.js.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const ui = Rome.ui;
  const MOVES = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 0, 1], KeyQ: [0, 0, -1] }; // right, ahead, up
  const SHIFTS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const SPEED = 6, FAST = 5; // m/s, and how many times that with Shift
  const NUDGE = 0.004; // of the canvas, a press of an arrow

  class Adjust {
    constructor(viewer) {
      this.v = viewer;
      this.held = new Set();
      this.el = ui.el('div', 'pt-adjust');
      this.read = ui.el('p', 'pt-read');
      this.said = ui.el('p', 'ui-note', 'W A S D, Q and E move, Shift faster. Drag to turn, roll the wheel for the width of view. The arrows move the picture without tilting it.');
      const row = ui.el('div', 'ui-buttons');
      row.append(ui.button('Save into the game', () => this._save()), ui.button('Put back', () => this._undo()), ui.button('Done', () => viewer.adjust(false), 'main'));
      this.el.append(this.read, row, this.said);
      viewer.acts.append(this.el);
      this._up = (e) => { this.held.delete(e.code); if (e.key === 'Shift') this.fast = false; };
      this._none = () => this.held.clear();
      window.addEventListener('keyup', this._up, true);
      window.addEventListener('blur', this._none);
      this._tell();
    }

    _tell() {
      const p = C.written(this.v.pose);
      this.read.textContent = 'x ' + p.pos[0] + '  z ' + p.pos[2] + '  y ' + p.pos[1] + '   facing ' + p.yaw + '°  tilt ' + p.pitch + '°  width ' + p.fov + '°  shift ' + p.shift.join(', ');
    }

    _changed() {
      const v = this.v;
      clearTimeout(this._later);
      this._later = setTimeout(() => v.mode.store.keep(v.rec, v.pose), 300);
      this._tell();
    }

    down(e) { this.at = [e.clientX, e.clientY]; }

    /** The point under the cursor stays under it, near the middle at least. */
    drag(e) {
      const p = this.v.pose, k = p.fov / this.v.at.city.w;
      p.yaw -= (e.clientX - this.at[0]) * k;
      p.pitch = Math.max(-89, Math.min(89, p.pitch + (e.clientY - this.at[1]) * k));
      this.at = [e.clientX, e.clientY];
      this._changed();
    }

    wheel(e) {
      const p = this.v.pose;
      p.fov = Math.max(8, Math.min(140, p.fov * Math.exp(Math.sign(e.deltaY) * (e.shiftKey ? 0.005 : 0.03))));
      this._changed();
    }

    key(e) {
      if (e.key === 'Shift') { this.fast = true; return true; }
      if (e.code === 'Escape') { this.v.adjust(false); return true; }
      if (MOVES[e.code]) { this.fast = e.shiftKey; this.held.add(e.code); return true; }
      const s = SHIFTS[e.code];
      if (!s) return false;
      const p = this.v.pose, k = NUDGE * (e.shiftKey ? 5 : 1);
      p.shift = [p.shift[0] + s[0] * k, p.shift[1] + s[1] * k];
      this._changed();
      return true;
    }

    fly(dt) {
      if (!this.held.size) return;
      const p = this.v.pose, y = (p.yaw * Math.PI) / 180, d = SPEED * (this.fast ? FAST : 1) * dt;
      let r = 0, f = 0, u = 0;
      for (const code of this.held) { const m = MOVES[code]; r += m[0]; f += m[1]; u += m[2]; }
      p.pos = [p.pos[0] + (Math.sin(y) * f + Math.cos(y) * r) * d, p.pos[1] + u * d, p.pos[2] + (-Math.cos(y) * f + Math.sin(y) * r) * d];
      this._changed();
    }

    async _save() {
      const { mode, rec, pose } = this.v;
      mode.store.keep(rec, pose);
      try { this.said.textContent = await mode.store.publish(rec); mode.game.paintings.reload(); } catch (err) { this.said.textContent = 'Not saved: ' + err.message; }
    }

    _undo() {
      const v = this.v;
      clearTimeout(this._later);
      v.mode.store.keep(v.rec, null);
      v.pose = v.mode.store.pose(v.rec);
      this._tell();
      this.said.textContent = 'This is the place the game has.';
    }

    close() {
      window.removeEventListener('keyup', this._up, true);
      window.removeEventListener('blur', this._none);
      this.el.remove();
    }
  }

  C.Adjust = Adjust;
})(window.Rome);
