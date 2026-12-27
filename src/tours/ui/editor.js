/**
 * The timeline editor of a tour: the picture above, the timeline under it (ui/timeline.js), what is picked beside it (ui/inspector.js) and the
 * flight drawn into the picture (ui/overlay.js). This file holds what they share: the tour, what is picked, the clock, undo, and the camera,
 * which is the tour's until one flies away with it.
 *
 * Every change goes through `change(fn, key)`. Changes with the same key one after another (typing in one field) are one step of undo, and so is
 * a whole drag, whose key begins with '#'.
 * What is done is kept in the browser at once (store.js); a tour of the city goes into the game with `publish`.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const ui = Rome.ui, M = C.model;
  const DEG = Math.PI / 180;
  const TOP = 46, SIDE = 330; // px of the bar and of the panel beside the picture
  const PACE = 8; // m/s: how fast a new point is flown to
  const STEPS = 200; // of undo
  const SAME = 1200; // ms within which changes with one key are one step
  const KEEP = 500; // ms after a change until it is kept
  const DOLLY = 0.12; // of the distance to what is in the middle, for a notch of the wheel
  const round = (v, k) => Math.round(v * k) / k;
  const copy = (v) => JSON.parse(JSON.stringify(v));
  let clip = []; // what was copied, for another tour too

  class Editor {
    constructor(mode, tour, at) {
      this.mode = mode;
      this.game = mode.game;
      this.store = mode.store;
      this.tour = copy(tour);
      this.sel = new Set();
      this.undone = [];
      this.done = [];
      this.ripple = false;
      this.tool = null; // what the next click in the picture does: { name, say, click(aim, e), move(aim), wheel(n), end() }
      this.dock = Math.max(262, Math.min(400, window.innerHeight * 0.36)); // px of the timeline
      const el = (this.el = ui.el('div', 'tour-edit'));
      mode.root.append(el);
      this.view = ui.el('div', 'tour-view'); // over the picture, lets the mouse through
      el.append(this.view);
      this.show = new C.Show(this.game, this.view);
      this.show.edited = true; // every stretch can be worked on, whether there are flats now or not
      this._bar();
      this.overlay = new C.Overlay(this);
      this.inspector = new C.Inspector(this);
      this.timeline = new C.Timeline(this);
      this._free = ui.el('div', 'tour-free');
      this._free.hidden = true;
      this._toast = ui.el('p', 'tour-toast');
      this._toast.hidden = true;
      this.view.append(this._free, this._toast);
      mode.fly(true);
      this.show.use(this.tour);
      this.show.tune();
      this.show.t = Math.min(at || 0, this.show.length);
      this._size = () => this.layout();
      window.addEventListener('resize', this._size);
      this.layout();
      if (this.cameras.length) this.show.hold();
      else {
        this._start(); // a new tour begins where the player stands
        this.say('Fly with W A S D, Q and E, and look with the right mouse button. Then set the first camera point.', 9000);
      }
      this.refresh();
    }

    get cameras() { return this.show.flight.keys; }
    get t() { return this.show.t; }
    get free() { return this.show.free; }
    /** The one item that is picked, or null. */
    get item() { return this.sel.size === 1 ? this.get(this.sel.values().next().value) : null; }
    get(n) { return this.tour.items.find((i) => i.n === n) || null; }
    get picked() { return this.tour.items.filter((i) => this.sel.has(i.n)); }

    // ---------------------------------------------------------------- the frame of the screen

    _bar() {
      const bar = ui.el('div', 'tour-top'), name = (this.name = ui.el('input'));
      name.value = this.tour.name;
      name.title = 'Name of the tour';
      name.maxLength = 80;
      name.addEventListener('input', () => this.change((t) => { t.name = name.value; }, 'name'));
      this.undoButton = ui.button('Undo', () => this.undo());
      this.redoButton = ui.button('Redo', () => this.redo());
      this.undoButton.title = 'Ctrl+Z';
      this.redoButton.title = 'Ctrl+Y';
      this.state = ui.el('span', 'tour-state');
      this.publishButton = ui.button(this.store.isMine(this.tour) ? 'Put into the game' : 'Save into the game', () => this.publish());
      this.publishButton.title = this.store.isMine(this.tour) ? 'Adds this tour to those of the city, in the project folder' : 'Writes the tour into the project folder (Ctrl+S)';
      this.revertButton = ui.button('Throw away changes', () => this._revert());
      const above = ui.button('From above', () => this.above());
      above.title = 'Look down on the whole flight (O)';
      const watch = ui.button('Watch', () => { this._keep(); this.mode.play(this.tour, 0, () => this.mode.edit(this.tour, this.t)); }, 'main');
      watch.title = 'The whole screen, as others see it';
      bar.append(ui.button('Back', () => this.mode.menu()), name, this.undoButton, this.redoButton, above, ui.el('span', 'tour-gap'), this.state, this.revertButton, this.publishButton, watch);
      this.el.append(bar);
    }

    layout() {
      const w = window.innerWidth, h = window.innerHeight;
      this.dock = Math.max(120, Math.min(h - TOP - 160, this.dock));
      const f = { x: 0, y: TOP, w: Math.max(200, w - SIDE), h: Math.max(120, h - TOP - this.dock) };
      this.game.render.setFrame(f);
      this.el.style.setProperty('--dock', this.dock + 'px');
      this.el.style.setProperty('--side', SIDE + 'px');
      this.el.style.setProperty('--top', TOP + 'px');
      this.timeline.layout();
    }

    say(text, ms) {
      this._toast.textContent = text;
      this._toast.hidden = false;
      clearTimeout(this._said);
      this._said = setTimeout(() => { this._toast.hidden = true; }, ms || 3500);
    }

    // ---------------------------------------------------------------- changes

    _shot() { return JSON.stringify({ tour: this.tour, sel: Array.from(this.sel) }); }

    change(fn, key) {
      const now = performance.now();
      if (!key || key !== this._key || (now - this._when > SAME && !String(key).startsWith('#'))) {
        this.done.push(this._shot());
        if (this.done.length > STEPS) this.done.shift();
      }
      this._key = key || null;
      this._when = now;
      this.undone.length = 0;
      fn(this.tour);
      this._changed();
    }

    /** One change of the picked item. */
    set(field, value, key) {
      const i = this.item;
      if (!i) return;
      this.change(() => { if (value === undefined) delete i[field]; else i[field] = value; }, key === undefined ? i.n + field : key);
    }

    _changed() {
      M.inOrder(this.tour.items);
      this.show.use(this.tour);
      this.show.tune();
      clearTimeout(this._keeping);
      this._unkept = true;
      this._keeping = setTimeout(() => this._keep(), KEEP);
      this.overlay.stale();
      this.refresh();
    }

    _keep() {
      clearTimeout(this._keeping);
      if (!this._unkept) return;
      this._unkept = false;
      this.store.keep(this.tour);
      this._tell();
    }

    _tell() {
      const mine = this.store.isMine(this.tour), changed = this.store.changed(this.tour);
      this.state.textContent = !this.store.kept ? 'This browser keeps nothing: save to a file' : mine ? 'Kept in this browser' : changed ? 'Changed, not saved into the game yet' : 'As it is in the game';
      this.revertButton.hidden = mine || !changed;
      if (!mine) this.publishButton.disabled = !changed;
    }

    _restore(from, to) {
      if (!from.length) return;
      to.push(this._shot());
      const was = JSON.parse(from.pop());
      this.tour = was.tour;
      this.sel = new Set(was.sel);
      this._key = null;
      this.name.value = this.tour.name;
      this._changed();
    }
    undo() { this._restore(this.done, this.undone); }
    redo() { this._restore(this.undone, this.done); }

    _revert() {
      const was = this.store.get(this.tour.id);
      if (!was) return;
      this.change((t) => { delete t.speech; Object.assign(t, copy(was)); });
      this.sel.clear();
      this._unkept = false;
      clearTimeout(this._keeping);
      this.store.dropDraft(this.tour.id);
      this.name.value = this.tour.name;
      this.refresh();
      this.say('The tour is as it is in the game again. Undo brings your changes back.');
    }

    async publish() {
      this._keep();
      const mine = this.store.isMine(this.tour);
      this.publishButton.disabled = true;
      try { this.say(await this.store.publish(this.tour), 6000); if (!mine && this.store.last) this.tour.id = this.store.last.id; } catch (err) { this.say(err.name === 'AbortError' ? 'Not saved: no folder chosen.' : 'Not saved: ' + err.message, 8000); }
      this.publishButton.disabled = false;
      this._tell();
    }

    refresh() {
      for (const n of Array.from(this.sel)) if (!this.get(n)) this.sel.delete(n);
      this.undoButton.disabled = !this.done.length;
      this.redoButton.disabled = !this.undone.length;
      this.show.pinned = this.sel;
      this.timeline.draw();
      this.inspector.draw();
      this._tell();
    }

    // ---------------------------------------------------------------- picking and the clock

    /** Picks items by number. `more`: along with what is picked, or no longer. */
    select(ns, more) {
      if (!more) this.sel = new Set(ns);
      else for (const n of ns) if (this.sel.has(n)) this.sel.delete(n); else this.sel.add(n);
      this.endTool();
      this.refresh();
    }

    /** Moves the clock; the camera is the tour's again. */
    seek(t) {
      this.show.free = false;
      this.show.seek(t, true);
      this.timeline.head();
    }

    /** Picks item `n` and goes to its time, if it is not there already. */
    goTo(n) {
      const i = this.get(n);
      this.select([n]);
      if (i.track === 'camera' ? Math.abs(this.t - i.t) > 0.005 || this.free : this.t < i.t || this.t > M.end(i)) this.seek(i.track === 'camera' || !i.d ? i.t : i.t + Math.min(0.5, i.d / 2));
    }

    toggle() {
      this.endTool();
      const s = this.show;
      s.free = false;
      if (!s.playing && s.t >= s.length - 0.01) s.seek(0, true);
      s.play(!s.playing);
    }

    // ---------------------------------------------------------------- the camera

    _start() { this.show.free = true; }

    /** The view as it is, as the fields of a camera point. */
    eye() {
      const [, , t, , , eye] = this.mode._eye();
      return { pos: [round(t.x, 100), round(t.y + eye.eyeHeight, 100), round(t.z, 100)], yaw: round((t.yaw / DEG) % 360, 10), pitch: round(t.pitch / DEG, 10) };
    }

    /** What is in the middle of the picture: { kind, id, x, y, z, distance }, or null. */
    middle() { return this.game.render.pickAt(new THREE.Vector2(0, 0), 600); }

    /** The camera point that `Set to this view` means: the picked one, or the one the clock stands on. */
    get point() {
      const i = this.item;
      if (i && i.track === 'camera') return i;
      const k = this.cameras.find((c) => this.t >= c.t0 - 0.05 && this.t <= c.t1 + 0.05);
      return k ? k.item : null;
    }

    setPoint(i) {
      const v = this.eye();
      this.change(() => {
        Object.assign(i, v);
        const to = this.show.stage.aimOf(i);
        // looking somewhere else ends following the monument
        if (to) { const [yaw, pitch] = M.towards(v.pos, to), off = Math.abs(Math.atan2(Math.sin(yaw - v.yaw * DEG), Math.cos(yaw - v.yaw * DEG))); if (off > 4 * DEG || Math.abs(pitch - v.pitch * DEG) > 4 * DEG) { delete i.on; delete i.at; delete i.up; } }
      });
      this.sel = new Set([i.n]);
      this.show.free = false;
      this.show.seek(i.t);
      this.refresh();
      this.say('Point ' + (this.cameras.findIndex((k) => k.item === i) + 1) + ' has this view now.');
    }

    /** A new camera point with the view as it is: at the clock, or after the last point when the clock stands on or behind it. */
    addPoint() {
      const v = this.eye(), K = this.cameras, last = K[K.length - 1];
      let t = this.t, zoom = 1;
      if (last) {
        const k = K.findIndex((c) => t >= c.t0 - 0.3 && t <= c.t1 + 0.3), after = t > last.t1 || k === K.length - 1;
        const far = (a) => Math.hypot(...a.map((p, j) => p - v.pos[j]));
        if (after) t = round(Math.max(this.t > last.t1 + 0.3 ? this.t : 0, last.t1 + Math.max(3, Math.min(30, far(last.p) / PACE))), 10);
        else if (k >= 0) t = round((K[k].t1 + K[k + 1].t0) / 2, 10);
        zoom = this.free ? 1 : round(this.show.pose.zoom, 100);
      } else t = 0;
      this.add('camera', Object.assign({ t, zoom }, v));
      this.show.free = false;
      this.seek(t);
      this.say('Camera point set. Fly on and set the next one.');
    }

    /** Looks down on the whole flight, or back. */
    above() {
      const f = this.show, K = this.cameras;
      if (this.free && this._over) { this.seek(this.t); return; }
      if (!K.length) return;
      f.play(false);
      const [, , t, v, , eye] = this.mode._eye(), xs = K.map((k) => k.p[0]), zs = K.map((k) => k.p[2]), ys = K.map((k) => k.p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), r = Math.max(40, (x1 - x0) / 2, z1 - z0);
      f.free = true;
      this._over = true;
      v.x = v.y = v.z = 0;
      Object.assign(t, { x: (x0 + x1) / 2, y: Math.max(...ys) + r * 1.1, z: (z0 + z1) / 2 + r * 0.55, yaw: 0, pitch: -1.1 });
      eye.zoom = 1;
    }

    _flown() {
      const input = this.game.input, s = this.show, keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].some((c) => input.isDown(c)), look = input.isDown('Mouse2') && (input.lookX || input.lookY);
      if (!s.free && !this.overlay.drag && (keys || look || input.notches) && !(this.tool && this.tool.wheel && !keys && !look)) {
        s.play(false);
        s.free = true;
        this._over = false;
      }
      if (this.tool && this.tool.wheel && input.notches) this.tool.wheel(input.notches);
      else if (s.free && input.notches) {
        const [, , t] = this.mode._eye(), hit = this.middle(), far = Math.max(4, Math.min(300, hit ? hit.distance : 60)) * DOLLY * input.notches, c = Math.cos(t.pitch);
        t.x += Math.sin(t.yaw) * c * far;
        t.y += Math.sin(t.pitch) * far;
        t.z -= Math.cos(t.yaw) * c * far;
      }
    }

    /** The line that comes when the camera is no longer the tour's. */
    _offer() {
      const on = this.free && !this.tool, p = this.point, key = on ? (p ? p.n : 0) + ' ' + this.cameras.length : '';
      if (key === this._offered) return;
      this._offered = key;
      this._free.hidden = !on;
      if (!on) return;
      const n = p && this.cameras.findIndex((k) => k.item === p) + 1, first = !this.cameras.length;
      const keys = (b, k) => { b.append(ui.el('kbd', null, k)); return b; };
      this._free.replaceChildren(ui.el('span', null, first ? 'Fly to where the tour begins' : 'You have moved the camera'));
      if (p) this._free.append(keys(ui.button('Set point ' + n + ' to this view', () => this.setPoint(p), 'main'), 'Enter'));
      this._free.append(keys(ui.button(first ? 'Set the first point here' : 'Add a point here', () => this.addPoint(), p ? '' : 'main'), 'N'));
      if (!first) this._free.append(keys(ui.button('Back to the tour', () => this.seek(this.t)), 'Esc'));
    }

    // ---------------------------------------------------------------- items

    /** Adds an item to a track with `fields` over what new ones have, and picks it. */
    add(track, fields) {
      const k = M.trackOf(track), i = M.cleanItem(Object.assign({ n: M.nextNumber(this.tour), track, t: this.t }, k.make, fields));
      if (!i) return null;
      this.sel = new Set([i.n]);
      this.change((tour) => { tour.items.push(i); });
      return i;
    }

    /** The + of a track: something that makes sense at this moment, with this view. */
    addTo(track, t) {
      const at = t === undefined ? this.t : t;
      if (track === 'camera') { if (t !== undefined) { this.seek(t); this.show.drive(0); } this.addPoint(); return; }
      if (track === 'props') { this.sel.clear(); this.refresh(); this.inspector.catalogue(at); return; }
      if (track === 'mouths') { this.addMouth(at); return; }
      const hit = track === 'names' || track === 'glow' ? this.middle() : null, on = hit && hit.kind === 'landmarks' ? hit.id : this._nearest();
      if (track === 'names') this.add(track, on ? { t: at, on } : hit ? { t: at, at: [hit.x, hit.y + 2, hit.z], text: 'Name' } : null);
      else if (track === 'glow') this.add(track, { t: at, on: on || '' });
      else if (track === 'light') { const l = M.lightAt(this.show.light, at) || { hour: round(this.game.sky.hour, 100), weather: this.game.sky.weather }; this.add(track, Object.assign({ t: at }, l)); }
      else this.add(track, { t: at });
      if (track === 'text') this.inspector.write();
    }

    /** The people among the props, those that are there at `t` first: [item, title]. */
    people(t) {
      const there = (i) => (t >= i.t - 0.01 && t < M.end(i) ? 0 : 1);
      return M.onTrack(this.tour, 'props').map((i) => [i, Rome.propKinds.get(i.type)]).filter(([, k]) => k && k.person).map(([i, k]) => [i, k.title]).sort((a, b) => there(a[0]) - there(b[0]));
    }

    /** Somebody opens the mouth at `at`: whoever is picked, or the first who is there and has nothing to do with it yet. */
    addMouth(at) {
      const all = this.people(at), i = this.item, busy = (p) => this.tour.items.some((q) => q.track === 'mouths' && q.who === p.n && at >= q.t && at < M.end(q));
      const who = (all.find(([p]) => i && p.n === i.n) || all.find(([p]) => at >= p.t - 0.01 && at < M.end(p) && !busy(p)) || all[0] || [])[0];
      if (!who) { this.say('Set down a person first: + beside Props.'); return; }
      const t = round(Math.max(who.t, Math.min(at, M.end(who) - 0.5)), 100);
      this.add('mouths', { t, who: who.n, d: Math.min(4, M.end(who) - t) });
    }

    /** The monument that is most in the middle of the picture and not far, if the picture's middle itself is on none. */
    _nearest() {
      let best = '', least = 260;
      const f = this.game.render.frame;
      for (const m of this.monuments()) {
        if (m.far > 250) break;
        const s = this.game.render.toScreen(...m.mid), d = s ? Math.hypot(s[0] - f.x - f.w / 2, s[1] - f.y - f.h / 2) : 1e9;
        if (d < least) { least = d; best = m.id; }
      }
      return best;
    }

    /** All monuments, from the nearest: { id, name, mid, far }. */
    monuments() {
      const p = this.eye().pos, out = [];
      for (const r of this.game.plan.records('landmarks')) {
        const m = this.show.stage.monument(r.id);
        if (m) out.push({ id: r.id, name: m.name, mid: m.mid, far: Math.hypot(m.mid[0] - p[0], m.mid[2] - p[2]) });
      }
      return out.sort((a, b) => a.far - b.far);
    }

    remove() {
      if (!this.sel.size) return;
      const n = this.sel.size;
      this.change((tour) => { tour.items = tour.items.filter((i) => !this.sel.has(i.n) && !(i.track === 'mouths' && this.sel.has(i.who))); }); // and the mouths of whoever goes
      this.say(n === 1 ? 'Deleted. Ctrl+Z brings it back.' : 'Deleted ' + n + ' things. Ctrl+Z brings them back.');
    }

    copy() { if (this.sel.size) { clip = copy(this.picked); this.say(clip.length === 1 ? 'Copied.' : 'Copied ' + clip.length + ' things.'); } }

    /** Puts in what was copied, the first of it at the clock. */
    paste(items, at) {
      const list = copy(items || clip);
      if (!list.length) return;
      const first = Math.min(...list.map((i) => i.t)), t = at === undefined ? this.t : at;
      this.change((tour) => {
        let n = M.nextNumber(tour);
        const now = new Map(list.map((i) => [i.n, n++]));
        for (const i of list) { i.n = now.get(i.n); i.t = round(i.t - first + t, 100); if (now.has(i.who)) i.who = now.get(i.who); }
        this.sel = new Set(list.map((i) => i.n));
        tour.items.push(...list);
      });
    }

    double() {
      const list = this.picked;
      if (list.length) this.paste(list, Math.max(...list.map(M.end)) + (list.every((i) => i.track === 'camera') ? 3 : 0));
    }

    /** Makes the whole tour last `length` seconds. */
    stretch(length) {
      const was = M.lengthOf(this.tour);
      if (!(length > 1) || !was) return;
      const k = length / was;
      this.change((tour) => { for (const i of tour.items) { i.t = round(i.t * k, 100); i.d = round(i.d * k, 100); } });
      this.seek(this.t * k);
    }

    // ---------------------------------------------------------------- tools: what a click in the picture does

    use(tool) {
      this.endTool();
      this.show.play(false);
      this.tool = tool;
      this.say(tool.say, 6000);
      this.inspector.draw();
    }

    endTool() {
      const tool = this.tool;
      if (!tool) return;
      this.tool = null;
      if (tool.end) tool.end();
      this.inspector.draw();
    }

    /** Asks for a click: `done(hit)` gets what is under it, as `middle()` gives it. */
    pick(name, say, done) {
      this.use({ name, say, click: (aim) => { const hit = this.game.render.pickAt(aim.ndc, 1500); if (!hit) return; this.endTool(); done(hit); } });
    }

    // ---------------------------------------------------------------- each frame

    frame(dt) {
      this._flown();
      const was = this.show.t;
      this.show.drive(dt);
      if (this.show.t !== was || this._playing !== this.show.playing) { this._playing = this.show.playing; this.timeline.head(this.show.playing); }
      this._offer();
      const i = this.item;
      this.el.classList.toggle('placing', !this.show.playing && (!!this.tool || (!!i && i.track === 'props'))); // the words let one see what stands behind them
      this.inspector.frame();
    }

    late() {
      this.show.draw();
      this.overlay.draw();
    }

    // ---------------------------------------------------------------- keys

    /** In a field: only what the page itself needs. */
    typed(e) {
      if (e.type !== 'keydown') return;
      if (e.code === 'Escape' || (e.code === 'Enter' && !(e.target instanceof HTMLTextAreaElement))) e.target.blur();
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); this._save(); }
    }

    _save() { if (this.store.isMine(this.tour)) { this._keep(); this.say('Kept in this browser.'); } else this.publish(); }

    key(e) {
      const k = e.code, s = this.show;
      if (e.ctrlKey || e.metaKey) {
        const act = { KeyZ: () => (e.shiftKey ? this.redo() : this.undo()), KeyY: () => this.redo(), KeyS: () => this._save(), KeyC: () => this.copy(), KeyX: () => { this.copy(); this.remove(); }, KeyV: () => this.paste(), KeyD: () => this.double(), KeyA: () => this.select(this.tour.items.map((i) => i.n)) }[k];
        if (act) act();
        return !!act;
      }
      const step = e.shiftKey ? 1 : 0.1;
      if (k === 'Space' || Rome.keys.is(e, 'pause')) { if (!e.repeat) this.toggle(); }
      else if (k === 'ArrowLeft') this.seek(round(s.t - step, 10));
      else if (k === 'ArrowRight') this.seek(round(s.t + step, 10));
      else if (k === 'ArrowUp' || k === 'ArrowDown') { const K = this.cameras.map((c) => c.t0), to = k === 'ArrowUp' ? K.filter((v) => v < s.t - 0.01).pop() : K.find((v) => v > s.t + 0.01); if (to !== undefined) this.goTo(this.cameras.find((c) => c.t0 === to).item.n); }
      else if (k === 'Home') this.seek(0);
      else if (k === 'End') this.seek(s.length);
      else if (k === 'Delete' || k === 'Backspace') this.remove();
      else if (k === 'KeyN') { if (!e.repeat) this.addPoint(); }
      else if (k === 'KeyO') { if (!e.repeat) this.above(); }
      else if (k === 'Enter') { if (this.free && this.point) this.setPoint(this.point); else return false; }
      else if (k === 'Escape') { if (e.repeat) return true; if (this.tool) this.endTool(); else if (this.free && this.cameras.length) this.seek(s.t); else this.select([]); }
      else return false;
      return true;
    }

    close() {
      this._keep();
      this.endTool();
      clearTimeout(this._said);
      window.removeEventListener('resize', this._size);
      this.overlay.close();
      this.timeline.close();
      this.inspector.close();
      this.show.dispose();
      this.game.render.setFrame(null);
      this.mode.fly(false);
      this.el.remove();
    }
  }

  C.Editor = Editor;
})(window.Rome);
