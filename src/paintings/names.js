/**
 * The names of the monuments over the view of the city: those a painting shows or its words name (`marks` in
 * data/city/paintings.js). Once the view stands and is built, a grid of points over each monument is looked at with
 * `render.pickAt`, a few milliseconds a frame, to find the highest part of it that can be seen; its name hangs over that part on
 * a thin line. One that stands behind something else is drawn faint and says so, one outside the view is left out, and the one the
 * painter stands in is named at the top. Where the names go is `tidy` in frame.js.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const ui = Rome.ui;
  const ACROSS = 11, DOWN = 8; // points looked at over a monument
  const BUDGET = 7; // ms a frame
  const HEIGHT = 12; // m, for a monument without a model
  const NEAR = 2; // m that a thing may lie before a marked place and still be it
  const KEPT = 'rome.paintings.names';
  const SVG = 'http://www.w3.org/2000/svg';

  class Names {
    /** `game`, and the element of the view that they are put in. */
    constructor(game, parent) {
      this.game = game;
      this.on = true;
      try { this.on = window.localStorage.getItem(KEPT) !== 'off'; } catch (e) { /* the browser keeps nothing */ }
      this.el = ui.el('div', 'pt-names');
      this.spots = [];
      this.rect = null;
      this.covered = 0;
      this._v = new THREE.Vector3();
      parent.append(this.el);
    }

    toggle() {
      this.on = !this.on;
      try { window.localStorage.setItem(KEPT, this.on ? 'on' : 'off'); } catch (e) { /* not kept */ }
      this.draw();
      return this.on;
    }

    /** Looks for the monuments `marks` in the view as it is now, over the next frames. */
    find(marks) {
      this.clear();
      this.job = this._look(marks || []);
    }

    clear() { this.job = null; this.spots = []; this.draw(); }

    frame() {
      if (!this.job || !this.on) return;
      const start = performance.now();
      let r;
      do r = this.job.next(); while (!r.done && performance.now() - start < BUDGET);
      if (r.done) { this.job = null; this.spots = r.value; this.draw(); }
    }

    /** A point as parts of the view, [right, down], and the metres ahead of the eye. */
    _seen(x, y, z) {
      const cam = this.game.render.camera, v = this._v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse), ahead = -v.z;
      v.applyMatrix4(cam.projectionMatrix);
      return { u: 0.5 + v.x / 2, v: 0.5 - v.y / 2, ahead };
    }

    /** What stands at the point (u, v) of the view. */
    _at(u, v) { return this.game.render.pickAt({ x: u * 2 - 1, y: 1 - v * 2 }, this.game.render.viewDistance); }

    * _look(marks) {
      const g = this.game, out = [], cam = g.render.camera;
      for (const m of marks) {
        const mark = typeof m === 'string' ? { id: m } : m, rec = mark.id && g.plan.get('landmarks', mark.id);
        if (mark.id && (!rec || !g.plan.builtRecord(rec))) continue; // outside the part of the city that is loaded
        const name = mark.name || (rec.english || rec.name).split(',')[0].trim();
        cam.updateMatrixWorld();
        const spot = mark.at ? this._place(mark.at) : yield* this._monument(rec, cam.position);
        if (spot) out.push(Object.assign(spot, { name, note: mark.note || '' }));
        yield;
      }
      return out;
    }

    _place(at) {
      const p = this._seen(at[0], at[1], at[2]);
      if (p.ahead < 0.5 || p.u < 0 || p.u > 1 || p.v < 0 || p.v > 1) return null;
      const eye = this.game.render.camera.position, hit = this._at(p.u, p.v);
      return { u: p.u, v: p.v, hidden: !!hit && hit.distance < Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z) - NEAR };
    }

    * _monument(rec, eye) {
      const [x0, z0] = rec.position, base = this.game.terrain.heightAt(x0, z0), a = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      const b = Rome.modelBox(rec.modelId) || { x0: -5, x1: 5, z0: -5, z1: 5, top: HEIGHT };
      const dx = eye.x - x0, dz = eye.z - z0, px = dx * c + dz * s, pz = -dx * s + dz * c;
      if (px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1 && eye.y < base + b.top) return { inside: true };
      let l = 1, r = 0, t = 1, d = 0, behind = 0;
      for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) for (const y of [0, b.top]) {
        const p = this._seen(x0 + x * c - z * s, base + y, z0 + x * s + z * c);
        if (p.ahead < 0.5) { behind++; continue; }
        l = Math.min(l, p.u); r = Math.max(r, p.u); t = Math.min(t, p.v); d = Math.max(d, p.v);
      }
      if (behind === 8) return null;
      if (behind) { l = t = 0; r = d = 1; } // it goes past the eye: look everywhere
      l = Math.max(0, l); r = Math.min(1, r); t = Math.max(0, t); d = Math.min(1, d);
      if (l >= r || t >= d) return null;
      const is = (u, v) => { const hit = this._at(u, v); return !!hit && hit.id === rec.id; };
      const wide = (r - l) / ACROSS, high = (d - t) / DOWN;
      let best = null, sum = 0, n = 0;
      const columns = [];
      for (let i = 0; i < ACROSS; i++) {
        const u = l + (i + 0.5) * wide;
        let top = null, many = 0;
        for (let k = 0; k < DOWN; k++) {
          const v = t + (k + 0.5) * high;
          if (is(u, v)) { many++; if (top === null) top = v; }
          yield;
        }
        if (many) { columns.push({ u, top, many }); sum += u * many; n += many; }
      }
      if (!n) {
        const p = this._seen(x0, base + b.top, z0);
        return p.ahead > 0.5 && p.u > 0 && p.u < 1 && p.v > 0 && p.v < 1 ? { u: p.u, v: p.v, hidden: true } : null;
      }
      for (const q of columns) {
        q.worth = q.many - 6 * Math.abs(q.u - sum / n) / (r - l);
        if (!best || q.worth > best.worth) best = q;
      }
      let up = high / 2, v = best.top;
      for (let i = 0; i < 4; i++, up /= 2) { if (v - up > 0 && is(best.u, v - up)) v -= up; yield; } // the edge itself, between two points
      return { u: best.u, v };
    }

    /** The painting lies over the left `part` of the view (0 to 1): what stands there is not named. */
    cover(part) { this.covered = part; this.draw(); }

    /** Puts the names where they belong in the view, which is `rect` { w, h } px. */
    draw() {
      this.el.replaceChildren();
      this.el.hidden = !this.on;
      const R = this.rect;
      if (!this.on || !R || !this.spots.length) return;
      const svg = document.createElementNS(SVG, 'svg');
      this.el.append(svg);
      const tags = this.spots.filter((s) => s.inside || s.u >= this.covered).map((s) => {
        const e = ui.el('span', 'pt-name' + (s.hidden ? ' hidden-there' : '') + (s.inside ? ' inside' : ''), s.name), small = s.note || (s.hidden ? 'behind' : '');
        if (small) e.append(ui.el('small', null, small));
        this.el.append(e);
        return { e, s };
      });
      const boxes = tags.map(({ e, s }) => ({ x: s.inside ? R.w / 2 : s.u * R.w, y: s.inside ? 0 : s.v * R.h, w: e.offsetWidth, h: e.offsetHeight, fixed: !!s.inside }));
      const places = C.tidy(boxes, R.w, R.h);
      tags.forEach(({ e, s }, i) => {
        const b = boxes[i], p = places[i];
        Object.assign(e.style, { left: p.x + 'px', top: p.y + 'px' });
        if (s.inside) return;
        const line = document.createElementNS(SVG, 'path'), dot = document.createElementNS(SVG, 'circle');
        const x = Math.max(p.x + 6, Math.min(p.x + b.w - 6, b.x)), y = p.y + b.h <= b.y ? p.y + b.h : p.y > b.y ? p.y : null;
        if (s.hidden) line.setAttribute('class', 'hidden-there');
        if (y !== null) { line.setAttribute('d', 'M' + x + ' ' + y + 'L' + b.x + ' ' + b.y); svg.append(line); }
        for (const [k, v] of [['cx', b.x], ['cy', b.y], ['r', 2.5]]) dot.setAttribute(k, v);
        if (!s.hidden) svg.append(dot);
      });
    }
  }

  C.Names = Names;
})(window.Rome);
