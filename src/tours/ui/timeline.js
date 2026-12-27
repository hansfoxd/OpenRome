/**
 * The timeline of the editor: a ruler with the clock, and a row for each track with its items at their time. Items are dragged along it and at
 * their ends, several at once; they catch on the clock and on each other. The wheel makes it wider and narrower, Shift and the wheel move it.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const ui = Rome.ui, M = C.model;
  const LABEL = 118; // px of the names of the tracks
  const LANE = 24; // px of one row of items
  const CATCH = 7; // px within which a dragged end catches
  const LEAST = 2, MOST = 160; // px a second
  const FAST = 25; // m/s of flight that are marked as fast
  const SHORT = 26; // px of what happens at one moment
  const round = (v, k) => Math.round(v * k) / k;

  class Timeline {
    constructor(editor) {
      this.ed = editor;
      this.scale = 0; // px a second; 0: as the whole tour fits
      const el = (this.el = ui.el('div', 'tour-dock'));
      this.grip = ui.el('div', 'tour-grip');
      this.grip.title = 'Drag for a higher timeline';
      const bar = ui.el('div', 'tour-tools');
      this.playButton = ui.button('Play', () => editor.toggle(), 'main');
      this.playButton.title = 'Space';
      this.time = ui.el('span', 'tour-time');
      this.rippleButton = ui.button('Move what follows', () => { editor.ripple = !editor.ripple; this.draw(); });
      this.rippleButton.title = 'When something is moved or made longer, everything after it moves along';
      const fit = ui.button('Whole tour', () => { this.scale = 0; this.draw(); });
      const zoom = (k, sign, title) => { const b = ui.button(sign, () => this.zoom(k)); b.title = title; return b; };
      this.hint = ui.el('span', 'tour-hint', 'Space play · N camera point · Ctrl+D double · Del delete · Shift+click more · Alt: do not catch');
      bar.append(this.playButton, this.time, this.rippleButton, this.hint, ui.el('span', 'tour-gap'), zoom(1 / 1.5, '−', 'Narrower'), zoom(1.5, '+', 'Wider'), fit);
      this.box = ui.el('div', 'tour-scroll');
      this.sheet = ui.el('div', 'tour-sheet');
      this.box.append(this.sheet);
      el.append(this.grip, bar, this.box);
      editor.el.append(el);
      this._mouse();
    }

    get px() { return this.scale || this._fit(); }
    _fit() { return Math.max(LEAST, Math.min(MOST, (this.box.clientWidth - LABEL - 60) / Math.max(20, this.ed.show.length))); }
    layout() { this.draw(); }

    zoom(k, x) {
      const at = x === undefined ? this.ed.t * this.px - this.box.scrollLeft : x, t = (at + this.box.scrollLeft) / this.px;
      this.scale = Math.max(LEAST, Math.min(MOST, this.px * k));
      this.draw();
      this.box.scrollLeft = t * this.scale - at;
    }

    // ---------------------------------------------------------------- drawing

    draw() {
      const ed = this.ed, px = this.px, length = ed.show.length, width = Math.max(this.box.clientWidth - LABEL, (length + 30) * px);
      const sheet = document.createDocumentFragment(), ruler = ui.el('div', 'tour-ruler');
      const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * px >= 58) || 300;
      this.sheet.style.width = LABEL + width + 'px';
      const corner = ui.el('div', 'tour-label');
      ruler.append(corner);
      for (let t = 0; t * px < width; t += step) { const s = ui.el('span', null, M.clock(t, step < 1)); s.style.left = LABEL + t * px + 'px'; ruler.append(s); }
      const end = ui.el('i');
      end.style.left = LABEL + length * px + 'px';
      end.title = 'End of the tour';
      ruler.append(end);
      sheet.append(ruler);
      this.blocks = new Map();
      for (const k of M.TRACKS) sheet.append(this._track(k, px));
      this.cursor = ui.el('div', 'tour-cursor');
      sheet.append(this.cursor);
      this.sheet.replaceChildren(sheet);
      this.rippleButton.classList.toggle('on', ed.ripple);
      this.head();
    }

    _track(k, px) {
      const ed = this.ed, row = ui.el('div', 'tour-row ' + k.id), label = ui.el('div', 'tour-label'), plus = ui.button('+', () => ed.addTo(k.id));
      plus.title = k.id === 'camera' ? 'Add a camera point with this view (N)' : k.id === 'props' ? 'Choose a prop and set it down' : 'Add at the clock: ' + k.one.toLowerCase();
      label.append(ui.el('span', null, k.title), plus);
      row.append(label);
      row.dataset.track = k.id;
      const items = M.onTrack(ed.tour, k.id), lanes = [];
      if (k.id === 'camera') this._flight(row, px);
      for (const i of items) {
        const b = ui.el('div', 'tour-item'), wide = i.d * px, w = k.point ? 14 + wide : k.span === false ? SHORT : Math.max(6, wide), left = i.t * px;
        const reach = left + (k.span === false ? this._label(i).length * 6.5 + 14 : w);
        let lane = 0;
        if (!k.point) { while (lanes[lane] > left + 0.5) lane++; lanes[lane] = reach; }
        b.style.cssText = 'left:' + (LABEL + left - (k.point ? 7 : 0)) + 'px;top:' + (lane * LANE + 2) + 'px;width:' + (k.span === false ? reach - left - 2 : w) + 'px';
        b.dataset.n = i.n;
        b.classList.toggle('on', ed.sel.has(i.n));
        b.classList.toggle('short', i.track === 'text' && i.d < M.readingTime(i) - 0.5);
        if (k.point) { b.append(ui.el('b')); b.classList.toggle('cut', i.join !== 'glide'); }
        else b.append(ui.el('span', null, this._label(i)));
        if (k.span !== false && !k.point) b.append(ui.el('i', 'l'), ui.el('i', 'r'));
        else if (k.point) b.append(ui.el('i', 'r'));
        b.title = this._title(i, k);
        row.append(b);
        this.blocks.set(i.n, b);
      }
      row.style.height = Math.max(1, lanes.length) * LANE + 4 + 'px';
      return row;
    }

    /** Between two camera points: how fast one flies, and where through a wall. */
    _flight(row, px) {
      const f = this.ed.show.flight;
      f.keys.forEach((k, i) => {
        const next = f.keys[i + 1];
        if (!next) return;
        const s = ui.el('div', 'tour-leg'), h = next.t0 - k.t1, w = h * px;
        s.style.cssText = 'left:' + (LABEL + k.t1 * px) + 'px;width:' + w + 'px';
        if (next.first) { s.classList.add('cut'); s.title = 'Stands still until the cut'; } else {
          const v = f.metres(i) / Math.max(0.01, h);
          s.classList.toggle('fast', v > FAST);
          s.title = 'Flies ' + Math.round(f.metres(i)) + ' m at ' + v.toFixed(1) + ' m/s' + (v > FAST ? ', which is fast' : '');
          if (w > 64) s.append(ui.el('span', null, v.toFixed(v < 10 ? 1 : 0) + ' m/s'));
        }
        row.append(s);
      });
      for (const [a, b] of this.ed.overlay.walls || []) {
        const s = ui.el('div', 'tour-wall');
        s.style.cssText = 'left:' + (LABEL + a * px) + 'px;width:' + Math.max(4, (b - a) * px) + 'px';
        s.title = 'The camera flies through something solid here';
        row.append(s);
      }
    }

    _label(i) {
      const ed = this.ed, name = (id) => { const r = ed.game.plan.get('landmarks', id); return (r && r.name) || 'nothing chosen'; };
      if (i.track === 'text') return i.title || i.text || 'Empty text';
      if (i.track === 'names') return i.text || (i.on ? name(i.on) : 'Name');
      if (i.track === 'glow') return name(i.on);
      if (i.track === 'props') { const k = Rome.propKinds.get(i.type); return (i.way ? '→ ' : '') + (k ? k.title : i.type); }
      if (i.track === 'mouths') { const p = ed.get(i.who), k = p && Rome.propKinds.get(p.type), w = Rome.mouths.WAYS.find((q) => q.key === i.mouth); return (k ? k.title : 'Nobody') + ': ' + (w ? w.title : i.mouth).toLowerCase(); }
      if (i.track === 'games') return C.games.KINDS[i.show].title;
      if (i.track === 'sound') return C.soundName(i.role);
      if (i.track === 'light') return M.clock(i.hour * 60) + ' ' + i.weather;
      return '';
    }

    _title(i, k) {
      if (k.point) return 'Camera point ' + (this.ed.cameras.findIndex((c) => c.item === i) + 1) + ' at ' + M.clock(i.t, true) + (i.d ? ', stays ' + i.d + ' s' : '') + '. Drag its right end to stay longer.';
      return this._label(i) + ', ' + M.clock(i.t, true) + (i.d ? ' to ' + M.clock(M.end(i), true) : '') + (i.track === 'text' && i.d < M.readingTime(i) - 0.5 ? '. Too short to read' : '');
    }

    /** The clock. `follow`: scroll along with it. */
    head(follow) {
      const ed = this.ed, x = ed.t * this.px, box = this.box;
      if (!this.cursor) return;
      this.cursor.style.transform = 'translateX(' + (LABEL + x).toFixed(1) + 'px)';
      this.time.textContent = M.clock(ed.t, true) + ' / ' + M.clock(ed.show.length, true);
      this.playButton.textContent = ed.show.playing ? 'Pause' : 'Play';
      if (follow && (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - LABEL - 30)) box.scrollLeft = x - 40;
    }

    // ---------------------------------------------------------------- the mouse

    /** Follows a drag that began with `e`: `move(e)`, `up(e)`. */
    _drag(e, move, up) {
      const m = (ev) => move(ev), u = (ev) => { window.removeEventListener('pointermove', m); window.removeEventListener('pointerup', u); window.removeEventListener('pointercancel', u); if (up) up(ev); };
      window.addEventListener('pointermove', m);
      window.addEventListener('pointerup', u);
      window.addEventListener('pointercancel', u);
      e.preventDefault();
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    }

    _timeAt(x) { return Math.max(0, (x - this.box.getBoundingClientRect().left - LABEL + this.box.scrollLeft) / this.px); }

    _mouse() {
      const ed = this.ed;
      this.grip.addEventListener('pointerdown', (e) => { const y = e.clientY, was = ed.dock; this._drag(e, (m) => { ed.dock = was + y - m.clientY; ed.layout(); }); });
      this.box.addEventListener('wheel', (e) => {
        const r = this.box.getBoundingClientRect(), x = e.clientX - r.left - LABEL;
        if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.box.scrollLeft += e.deltaX || e.deltaY;
        else if (x < 0) return; // over the names of the tracks it scrolls up and down
        else this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, x);
        e.preventDefault();
      }, { passive: false });
      this.box.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.tour-label') || e.target === this.box) return;
        if (e.button === 1) { const x = e.clientX, was = this.box.scrollLeft; this._drag(e, (m) => { this.box.scrollLeft = was + x - m.clientX; }); return; }
        if (e.button) return;
        const block = e.target.closest('.tour-item');
        if (block) this._grab(e, +block.dataset.n, e.target.className === 'l' ? 'l' : e.target.className === 'r' ? 'r' : '');
        else if (e.target.closest('.tour-ruler')) this._scrub(e);
        else this._field(e);
      });
      this.box.addEventListener('dblclick', (e) => {
        const at = document.elementFromPoint(e.clientX, e.clientY), row = at.closest('.tour-row'), block = at.closest('.tour-item'); // the first click has drawn all of it anew
        if (at.closest('.tour-label')) return;
        if (block) { ed.goTo(+block.dataset.n); ed.inspector.write(); } else if (row) ed.addTo(row.dataset.track, round(this._timeAt(e.clientX), 10));
      });
    }

    _scrub(e) {
      const ed = this.ed, go = (m) => ed.seek(this._catch(this._timeAt(m.clientX), [], m.altKey));
      ed.show.play(false);
      go(e);
      this._drag(e, go);
    }

    /** On free ground: a click sets the clock and picks nothing, a drag picks all it goes over. */
    _field(e) {
      const ed = this.ed, r = this.box.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      let frame = null;
      const box = (m) => ({ l: Math.min(x0, m.clientX), r: Math.max(x0, m.clientX), t: Math.min(y0, m.clientY), b: Math.max(y0, m.clientY) });
      this._drag(e, (m) => {
        if (!frame && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
        if (!frame) { frame = ui.el('div', 'tour-lasso'); this.el.append(frame); }
        const b = box(m), o = this.el.getBoundingClientRect();
        frame.style.cssText = 'left:' + (Math.max(r.left, b.l) - o.left) + 'px;top:' + (Math.max(r.top, b.t) - o.top) + 'px;width:' + (b.r - b.l) + 'px;height:' + (b.b - b.t) + 'px';
      }, (m) => {
        if (!frame) { ed.select([]); ed.show.play(false); ed.seek(round(this._timeAt(x0), 100)); return; }
        frame.remove();
        const b = box(m), hit = [];
        for (const [n, el] of this.blocks) { const q = el.getBoundingClientRect(); if (q.left < b.r && q.right > b.l && q.top < b.b && q.bottom > b.t) hit.push(n); }
        ed.select(m.shiftKey ? Array.from(new Set([...ed.sel, ...hit])) : hit);
      });
    }

    /** `t`, or what is near it to catch on: the clock and the ends of items, but not of those in `not`. */
    _catch(t, not, off) {
      if (off) return round(Math.max(0, t), 100);
      const reach = CATCH / this.px;
      let best = round(t, 10), least = reach;
      const near = (v) => { const d = Math.abs(v - t); if (d < least) { least = d; best = v; } };
      near(0);
      if (not.length) near(this.ed.t);
      for (const i of this.ed.tour.items) if (!not.includes(i)) { near(i.t); if (i.d) near(M.end(i)); }
      return Math.max(0, round(best, 100));
    }

    _grab(e, n, side) {
      const ed = this.ed, more = e.shiftKey || e.ctrlKey || e.metaKey;
      if (more) { ed.select([n], true); return; }
      const alone = !ed.sel.has(n) || ed.sel.size === 1, x0 = e.clientX, key = '#' + performance.now();
      if (!ed.sel.has(n)) ed.select([n]);
      const i = ed.get(n), t0 = i.t, d0 = i.d, from = new Map(ed.tour.items.map((k) => [k.n, k.t]));
      const moving = side ? [i] : ed.picked, first = Math.min(...moving.map((k) => k.t));
      const after = ed.tour.items.filter((k) => !moving.includes(k) && k.t >= (side === 'r' ? t0 + d0 - 0.001 : first)), startsAfter = after.map((k) => k.n);
      let moved = false;
      // One camera point stays between its neighbours; with `ripple` those after it come along.
      let lo = 0, hi = Infinity;
      if (i.track === 'camera' && moving.length === 1) {
        const K = ed.cameras, at = K.findIndex((k) => k.item === i);
        if (at > 0) lo = K[at - 1].t1 + M.LEAST;
        if (K[at + 1] && !ed.ripple) hi = K[at + 1].t0 - M.LEAST;
      }
      this._drag(e, (m) => {
        const dt = (m.clientX - x0) / this.px, off = m.altKey;
        if (!moved && Math.abs(m.clientX - x0) < 4) return;
        moved = true;
        ed.show.play(false);
        ed.change((tour) => {
          const by = new Map(tour.items.map((k) => [k.n, k])), it = by.get(n), not = moving.map((k) => by.get(k.n)).concat(ed.ripple ? startsAfter.map((v) => by.get(v)) : []);
          let shift = 0;
          if (side === 'r') {
            const least = it.track === 'camera' ? 0 : M.LEAST, end = Math.min(hi, Math.max(t0 + least, this._catch(t0 + d0 + dt, not, off)));
            it.d = round(end - t0, 100);
            shift = it.d - d0;
          } else if (side === 'l') {
            const start = Math.min(t0 + d0 - M.LEAST, this._catch(t0 + dt, not, off));
            it.t = round(start, 100);
            it.d = round(t0 + d0 - start, 100);
          } else {
            const a = this._catch(t0 + dt, not, off), b = i.d ? this._catch(t0 + d0 + dt, not, off) - d0 : a;
            let t = Math.abs(b - t0 - dt) < Math.abs(a - t0 - dt) && round(b, 10) !== b ? b : a;
            t = Math.min(hi - d0, Math.max(lo, t));
            shift = Math.max(-first, t - t0);
            for (const k of moving) by.get(k.n).t = round(from.get(k.n) + shift, 100);
          }
          if (ed.ripple) for (const v of startsAfter) by.get(v).t = round(Math.max(0, from.get(v) + shift), 100);
        }, key);
      }, () => { if (!moved) { if (alone) ed.goTo(n); else ed.select([n]); } else if (i.track === 'camera') ed.seek(ed.get(n).t); });
    }

    close() { this.el.remove(); }
  }

  C.Timeline = Timeline;
})(window.Rome);
