/**
 * What the areas mode of the full editor (ui/workspace.js) puts over the view: a bar with the tools for areas, what the
 * colours stand for, and the name of each area on the ground it covers. The colours are world/areatint.js; all that the tools
 * do is in ecs/systems/areaedit.js.
 *
 * The names are placed in every frame, large areas first; one that is small on the screen or would lie on another is left out,
 * but the picked area always has its name.
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;
  const SMALL = 60; // px across: an area that looks smaller goes without its name
  const FAR = 6000; // m

  class AreaBoard {
    /** `view` is the part of the workspace the city is seen in, `mode` the AreaEditSystem, `done` leaves the mode. */
    constructor(view, game, mode, done) {
      Object.assign(this, { game, mode, view });
      this.tags = new Map(); // id -> { el, text, at, size, w, h, x, y }
      this._shapes = -1;
      this._on = false;
      this.bar = ui.el('div', 'ws-areas');
      this.bar.append(ui.el('b', null, 'City areas'));
      this.buttons = [];
      const add = (title, tip, run, state) => {
        const b = ui.button(title, run);
        b.title = tip;
        this.buttons.push(Object.assign({ b }, state));
        this.bar.append(b);
      };
      const off = () => !mode.record;
      add('New area', 'Draw an area: click its corners (N)', () => (mode.draft ? mode.cancel() : mode.startDraft()), { on: () => !!mode.draft });
      add('Split', 'Cut the picked area in two', () => (mode.cut ? mode.cancel() : mode.startCut()), { on: () => !!mode.cut, off });
      add('Join', 'Make the picked area one with a neighbour', () => (mode.joining ? mode.cancel() : mode.startJoin()), { on: () => mode.joining, off });
      add('Delete', 'Delete the picked area', () => mode.removeRecord(), { off });
      add('View from above', 'Look down on the picked area, or on the place in view', () => mode.above());
      this.bar.append(ui.el('span', 'ws-gap'));
      add('Done', 'Leave the areas and go back to picking anything', done);
      this.legend = ui.el('div', 'ws-legend');
      this.names = ui.el('div', 'ws-names');
      view.prepend(this.names, this.legend, this.bar); // under the messages
      this.bar.hidden = this.legend.hidden = this.names.hidden = true;
      this._frame = () => { if (!this._on) return; this._place(); requestAnimationFrame(this._frame); };
    }

    /** Called with every drawing of the workspace. */
    render() {
      const m = this.mode, on = m.active && m.mapping;
      this.bar.hidden = this.legend.hidden = this.names.hidden = !on;
      if (on) {
        for (const t of this.buttons) {
          if (t.on) t.b.classList.toggle('on', t.on());
          if (t.off) t.b.disabled = t.off();
        }
        const list = m.legend, now = JSON.stringify(list);
        if (now !== this._listed) {
          this._listed = now;
          this.legend.replaceChildren(ui.el('b', null, 'What is built'), ...list.map(([key, title, n]) => {
            const row = ui.el('p'), dot = ui.el('i');
            dot.style.background = Rome.areaColour(key);
            row.append(dot, ui.el('span', null, title), ui.el('small', null, n));
            return row;
          }));
        }
      }
      if (on === this._on) return;
      this._on = on;
      if (on) this._frame();
    }

    /** The names again, after a record has changed. */
    _tag() {
      const m = this.mode, seen = new Set();
      this._shapes = m.shapes;
      for (const rec of m.plan.records('neighbourhoods')) {
        if (!Array.isArray(rec.polygon) || rec.polygon.length < 3) continue;
        const text = m.nameOf('neighbourhoods', rec), shape = JSON.stringify(rec.polygon);
        let t = this.tags.get(rec.id);
        seen.add(rec.id);
        if (!t) this.tags.set(rec.id, (t = { el: ui.el('span') }));
        if (t.shape !== shape) Object.assign(t, { shape, at: Rome.outlines.middle(rec.polygon), size: Math.sqrt(Rome.outlines.area(rec.polygon)) });
        if (t.text !== text) { t.text = t.el.textContent = text; t.w = 0; }
        if (!t.el.isConnected) this.names.append(t.el);
      }
      for (const [id, t] of this.tags) if (!seen.has(id)) { t.el.remove(); this.tags.delete(id); }
      for (const t of this.tags.values()) if (!t.w) { t.el.style.display = ''; t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
      this.order = Array.from(this.tags).sort((a, b) => b[1].size - a[1].size);
    }

    _place() {
      const m = this.mode, render = this.game.render, f = render.frame, eye = m.eye, picked = m.record && m.record.id;
      if (this._shapes !== m.shapes && !m.drag) this._tag();
      if (!eye || !this.order) return;
      const under = (el) => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2, el.offsetWidth / 2, el.offsetHeight / 2];
      const boxes = [under(this.bar), under(this.legend)], order = picked ? this.order.filter((o) => o[0] === picked).concat(this.order.filter((o) => o[0] !== picked)) : this.order;
      for (const [id, t] of order) {
        const y = this.game.terrain.heightAt(t.at[0], t.at[1]), far = Math.hypot(t.at[0] - eye.x, y - eye.y, t.at[1] - eye.z), p = far < FAR && render.toScreen(t.at[0], y, t.at[1]);
        const x = p && p[0] - f.x, z = p && p[1] - f.y, w = t.w / 2 + 3, h = t.h / 2 + 2;
        const show = p && x > -w && z > -h && x < f.w + w && z < f.h + h && (id === picked || (t.size / render.metresPerPixel(far) > SMALL && !boxes.some((b) => Math.abs(b[0] - x) < b[2] + w && Math.abs(b[1] - z) < b[3] + h)));
        t.el.style.display = show ? '' : 'none';
        if (!show) continue;
        boxes.push([x, z, w, h]);
        t.el.classList.toggle('on', id === picked);
        t.el.style.transform = 'translate(' + (x - t.w / 2).toFixed(1) + 'px, ' + (z - t.h / 2).toFixed(1) + 'px)';
      }
    }
  }

  Rome.AreaBoard = AreaBoard;
})(window.Rome);
