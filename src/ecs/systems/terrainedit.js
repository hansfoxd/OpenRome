/**
 * Terrain (a tab of the editor): raises and lowers the ground (plan/groundshape.js). A brush, held down, raises, lowers,
 * smooths, flattens to the height where it was put down, or puts back what was there; Ctrl held turns raising and
 * lowering round. "Slope" takes two clicks and makes an even ramp between them, as wide as the brush. [ and ] step
 * through the tools, - and = change the size, ; and ' the strength. One press of the button is one step of undo.
 *
 * While the button is held only the ground itself moves (Terrain.reshape); when it is let go the chunks there are drawn
 * again, with the streets on the new ground, and the props are set on it. Houses, yards and trees were laid out for the
 * ground as it was, so they are drawn as laid out and carried up or down with it (Terrain.laid, world/massing.js) until
 * the page is loaded again and they are laid out afresh.
 *
 * Like the ground brush (paintedit.js) it has nothing to pick, and takes from the shared mode the history, the saving,
 * the camera and the keys.
 */
(function (Rome) {
  'use strict';

  const TOOLS = [['raise', 'Raise'], ['lower', 'Lower'], ['smooth', 'Smooth'], ['flatten', 'Flatten'], ['slope', 'Slope'], ['restore', 'Put back']];
  const SIZES = [20, 30, 40, 60, 80, 120, 160, 240]; // m across; the heights are 10 m apart
  const FORCES = [['Gentle', 0.6, 0.8], ['Medium', 2, 2.5], ['Strong', 6, 8]]; // m a second when raising; how fast the others get there, per second
  const SOFT = 20; // m beside a slope in which the ground runs back to what it was
  const STEEP = 0.14; // a street that climbs more than this after a change is mentioned
  const SPAN = 5; // samples of a street (about 10 m) that its climb is measured over

  class TerrainEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'TerrainEdit', title: 'Terrain', noun: '', kinds: ['groundshape'] });
      this.picks = false; // no New, Delete or arrows in the bar
      this.tool = 'raise';
      this.size = 2; // index in SIZES
      this.force = 1; // index in FORCES
      this.stroke = null; // { before: Map, tool, level, box } while the button is held
    }

    geometry() { return { key: 'offsets', shape: 'none' }; }

    get shaped() { return this.plan.shaped; }
    get across() { return SIZES[this.size]; }
    get twoClicks() { return this.tool === 'slope'; } // begun and ended by a click each: no points to take back
    get least() { return 1; }
    get holding() { return !!(this.draft || this.stroke); }

    enter() {
      super.enter();
      if (this.shaped) this.shaped.forget(); // buildings and squares may have been moved
    }

    // ---------------------------------------------------------------- history: a state is { tile: offsets }

    stateOf(e) {
      const state = {};
      for (const key of Object.keys(JSON.parse(e.before))) state[key] = this.shaped.text(key);
      return JSON.stringify(state);
    }

    restore(e, state) {
      this._drop();
      this.stroke = this.draft = null;
      const tiles = JSON.parse(state);
      this._begun();
      this._settle(this.shaped.set(tiles), Object.keys(tiles));
    }

    redraw() {}

    /** The ground is about to change: what was laid out on it is kept as it is. */
    _begun() {
      this.plan.ground = this.terrain.keepLaid();
    }

    /** The change is final: it goes into the plan, and all that stands on the ground there is drawn again. */
    _settle(box, keys) {
      const plan = this.plan;
      this.shaped.store(keys);
      for (const key of keys) this.edited.add('groundshape:' + key);
      this.dirtyKinds.add('groundshape');
      this.terrain.reshape(box);
      this.terrain.settled(box);
      const steep = this._streets(box);
      const chunks = [];
      for (let i = plan.chunkCol(box[0]); i <= plan.chunkCol(box[2]); i++) for (let j = plan.chunkRow(box[1]); j <= plan.chunkRow(box[3]); j++) chunks.push(i + ',' + j);
      this.streaming.reload(chunks);
      this.props.refresh();
      this.fences.refresh();
      plan.derivedStale = true;
      this.message = steep;
      this._key = '';
      this.session.tell();
    }

    /** The streets in the box take their height from the ground again. Returns a line on the steepest one that got steeper, or ''. */
    _streets(box) {
      let worst = null, most = STEEP;
      for (const e of (this.plan.roads && this.plan.roads.edges) || []) {
        if (!e.samples.some((s) => s.x > box[0] && s.x < box[2] && s.z > box[1] && s.z < box[3])) continue;
        const old = Rome.roads.heights(e, this.terrain.laid);
        e.h = e.margins = null;
        const now = Rome.roads.heights(e, this.terrain), S = e.samples;
        for (let i = 0; i + SPAN < S.length; i++) {
          const l = Math.hypot(S[i + SPAN].x - S[i].x, S[i + SPAN].z - S[i].z) || 1, climb = (h) => Math.abs(h[i + SPAN] - h[i]) / l;
          if (climb(now) > most && climb(now) > climb(old) + 0.02) { most = climb(now); worst = e; }
        }
      }
      return worst ? (worst.record && worst.record.name ? worst.record.name : 'A street here') + ' now climbs ' + Math.round(most * 100) + ' in 100, which is steep for a street. Smooth evens it out.' : '';
    }

    // ---------------------------------------------------------------- the brush

    /** The tool as it is now: Ctrl held turns raising and lowering round. */
    _now() {
      const turned = this.input.isDown('ControlLeft') || this.input.isDown('ControlRight');
      return !turned ? this.tool : this.tool === 'raise' ? 'lower' : this.tool === 'lower' ? 'raise' : this.tool;
    }

    _begin(g) {
      this._begun();
      this.message = '';
      this.stroke = { before: new Map(), tool: this._now(), level: this.terrain.heightAt(g[0], g[1]), box: null };
    }

    _to(g, dt) {
      const s = this.stroke, [, rate, part] = FORCES[this.force], lift = s.tool === 'raise' || s.tool === 'lower';
      const box = this.shaped.dab(g[0], g[1], this.across / 2, s.tool, lift ? rate * dt : 1 - Math.exp(-part * dt), s.level, s.before);
      if (box) this._grown(box);
    }

    /** The ground in `box` has moved: it is seen at once. */
    _grown(box) {
      const s = this.stroke, b = s.box;
      s.box = b ? [Math.min(b[0], box[0]), Math.min(b[1], box[1]), Math.max(b[2], box[2]), Math.max(b[3], box[3])] : box;
      this.terrain.reshape(box);
      this._key = '';
    }

    _end() {
      const s = this.stroke, keys = Array.from(s.before.keys());
      this.stroke = null;
      if (!keys.length) {
        this.message = 'The ground did not move here: it is held in place under monuments, buildings, squares and water, and close to them.';
        return this.session.tell();
      }
      this.session.note(this, 'groundshape', 'stroke', JSON.stringify(Object.fromEntries(s.before)));
      this._settle(s.box, keys);
    }

    // ---------------------------------------------------------------- the slope: `draft` is its first point

    finishDraft() {
      const a = this.draft.points[0], b = this.draft.next;
      if (!b || Math.hypot(b[0] - a[0], b[1] - a[1]) < 5) return;
      const H = (p) => this.terrain.heightAt(p[0], p[1]), ya = H(a), yb = H(b);
      this.draft = null;
      this._begun();
      this.stroke = { before: new Map(), tool: 'slope', level: 0, box: null };
      const box = this.shaped.slope(a, b, this.across / 2, ya, yb, SOFT, this.stroke.before);
      if (box) this._grown(box);
      this._end();
    }

    draftBack() {
      this.draft = null;
      this.session.tell();
    }

    cancel() {
      const s = this.stroke;
      if (s) {
        this.stroke = null;
        if (s.box) { this.shaped.set(Object.fromEntries(s.before)); this.terrain.reshape(s.box); }
      } else this.draft = null;
      this._key = '';
      this.session.tell();
    }

    leave() {
      if (this.stroke) this._end();
      super.leave();
    }

    update(dt, world) {
      this._dt = dt;
      super.update(dt, world);
    }

    _mouse(ray, g) {
      const input = this.input, click = input.wasPressed('Mouse0');
      if (!this.shaped) return;
      if (this.tool === 'slope' && !this.stroke) {
        const d = this.draft;
        if (d) d.next = g ? this.joined(g) : null;
        if (!click || !g) return;
        if (d) return this.finishDraft();
        this.message = '';
        this.draft = { points: [this.joined(g)], next: null };
        return this.session.tell();
      }
      if (this.stroke) {
        if (!input.isDown('Mouse0')) this._end(); else if (g) this._to(g, this._dt);
      } else if (click && g) { this._begin(g); this._to(g, this._dt); }
    }

    /** The ring of the brush, with a second one where it works at full strength; or the slope that is being drawn. */
    _markers() {
      const d = this.draft, g = this.cursor;
      const key = (g ? g[0].toFixed(1) + ',' + g[1].toFixed(1) : '') + this.size + this.tool + (d ? JSON.stringify(d.points) : '');
      if (key === this._key) return;
      this._key = key;
      const world = this.factories.world;
      if (this._overlay) world.destroy(this._overlay);
      this._overlay = 0;
      if (!g) return;
      const circle = (r) => Array.from({ length: 48 }, (_, i) => [g[0] + Math.cos((i / 48) * 2 * Math.PI) * r, g[1] + Math.sin((i / 48) * 2 * Math.PI) * r]);
      const state = d
        ? { record: null, points: [], draft: { points: d.points, next: d.next, straight: true, width: this.across }, cursor: d.next }
        : { record: {}, points: circle(this.across / 2), closed: true, vertices: false, cursor: g };
      this._overlay = this.factories.editOverlay(Rome.roadHandles.build(this.terrain, state));
    }

    // ---------------------------------------------------------------- the panel

    _tool(v) { this.tool = v; this.draft = null; this.message = ''; this.session.tell(); }
    _size(i) { this.size = Math.max(0, Math.min(SIZES.length - 1, i)); this.session.tell(); }
    _force(i) { this.force = Math.max(0, Math.min(FORCES.length - 1, i)); this.session.tell(); }

    keys(input) {
      if (this.stroke) return;
      const by = (minus, plus) => (Rome.keys.pressed(input, plus) ? 1 : 0) - (Rome.keys.pressed(input, minus) ? 1 : 0);
      const tool = by('edit.before', 'edit.after'), size = by('edit.less', 'edit.more'), force = by('edit.group-', 'edit.group+');
      if (tool) this._tool(TOOLS[(TOOLS.findIndex((t) => t[0] === this.tool) + tool + TOOLS.length) % TOOLS.length][0]);
      if (size) this._size(this.size + size);
      if (force) this._force(this.force + force);
    }

    controls() {
      const list = [
        { label: 'Tool', keys: '{edit.before} {edit.after}', options: TOOLS, value: this.tool, set: (v) => this._tool(v) },
        { label: this.tool === 'slope' ? 'Width' : 'Brush size', keys: '{edit.less} {edit.more}', step: 1, value: this.size, text: this.across + ' m', set: (v) => this._size(v) },
      ];
      if (this.tool !== 'slope') list.push({ label: 'Strength', keys: '{edit.group-} {edit.group+}', options: FORCES.map((f, i) => [i, f[0]]), value: this.force, set: (v) => this._force(Number(v)) });
      list.push({ note: 'The ground under monuments, buildings, squares and water stays as it is, and moves only a little close to them.' });
      return list;
    }

    help() {
      if (this.draft) return [['Cancel', 'Right click']];
      return this.tool === 'raise' ? [['Lower instead', 'hold Ctrl']] : this.tool === 'lower' ? [['Raise instead', 'hold Ctrl']] : [];
    }

    hint() {
      const d = this.draft, g = this.cursor, T = this.terrain;
      if (d) {
        const a = d.points[0], b = d.next, l = b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
        const rise = b ? T.heightAt(b[0], b[1]) - T.heightAt(a[0], a[1]) : 0;
        return (l > 1 ? l.toFixed(0) + ' m, ' + (rise < 0 ? 'down ' : 'up ') + Math.abs(rise).toFixed(1) + ' m (' + Math.round((Math.abs(rise) / l) * 100) + ' in 100). ' : '') + 'Click where the slope ends.';
      }
      const does = this.stroke ? 'Release to finish, a right click takes it back.' : { raise: 'Hold the left button to raise the ground.', lower: 'Hold the left button to lower the ground.', smooth: 'Hold the left button to even out the ground.',
        flatten: 'Hold the left button to level the ground to the height where you start.', slope: 'Click where the slope starts, then where it ends.', restore: 'Hold the left button to bring back the ground as it was before any change.' }[this._now()];
      if (!g || !this.shaped) return does;
      const by = this.shaped.movedAt(g[0], g[1]);
      return does + ' Height here ' + T.heightAt(g[0], g[1]).toFixed(1) + ' m' + (Math.abs(by) > 0.05 ? ', ' + Math.abs(by).toFixed(1) + ' m ' + (by > 0 ? 'raised' : 'lowered') : '') + '.';
    }
  }

  Rome.systems.TerrainEditSystem = TerrainEditSystem;
})(window.Rome);
