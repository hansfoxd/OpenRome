/**
 * Ground (a tab of the editor): a brush that paints the kind of ground, square metre by square metre
 * (plan/groundpaint.js). Hold the left button and move; Ctrl held rubs out, and so does the type "Rub out".
 * [ and ] step through the types, - and = change the size of the brush. One press of the button is one step of undo.
 * What is painted is final at once: the shader draws it as it will be after the next start. Trees and bushes of the
 * game's own that stand where paving or soil was painted go with it (`_plants`).
 *
 * Two more shapes do the same with straight edges. "Straight line": a click begins a strip as wide as the brush, a second
 * one (or letting go after a drag) paints it up to there. A line that begins or ends where an earlier one does joins it
 * with a full corner. "Filled area": click out the corners, and Enter or a click on the first one fills it. A right click
 * puts away what is half drawn. With snapping on both keep to streets, buildings, earlier lines and fixed angles (plan/guides.js). ; and ' step through the shapes.
 *
 * The second tool, "Clear away", takes off what the game put there on its own: trees and loose things, or houses too. It
 * paints the layer `clearings` in the same way; the chunks are drawn again when the button is released. What was cleared
 * is marked on the ground for as long as the editor is open, in every tab (world/roadhandles.js `zones`), and so are the
 * zones that the game keeps clear round the monuments (world/monumentzones.js), in green. The session can hide both
 * (`setZones`), but not from the tool that paints them.
 *
 * It has no things to pick, so it takes from the shared mode (ecs/systems/editsession.js) only the history, the saving,
 * the camera and the keys.
 */
(function (Rome) {
  'use strict';

  const SIZES = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48]; // m across
  const SHAPES = [['brush', 'Brush'], ['line', 'Straight line'], ['area', 'Filled area']];
  const DRAG = 8; // px: a press that has moved this far before it is let go draws the line by itself
  const AROUND = 250; // m: landmarks this near give their outlines as guides
  const FAINTER = 0.7; // how strongly the cleared zones are marked while something else than clearing is done
  const LOOK = 10; // m the pointer goes before the edges near it are looked up again

  class PaintEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'PaintEdit', title: 'Ground', noun: '', kinds: ['groundpaint', 'clearings'] });
      this.tool = 'groundpaint'; // or 'clearings': the layer that is painted
      this.clear = 1; // type of CLEAR_TYPES, 0 to bring things back
      this.picks = false; // no New, Delete or arrows in the bar
      this.type = 2;
      this.form = 'brush'; // of SHAPES
      this.laid = []; // { entry, edges, line }: what was drawn straight, for the next line to keep to; `entry` is its step of undo, `line` { a, b, key }
      this.size = 4; // index in SIZES
      this.stroke = null; // { before: Map, last: [x, z], type } while the button is held
      this._round = null; // and of the zones of the monuments
      this._zones = null; // the marks of the cleared zones, made when the editor is first opened
      this._hidden = new Map(); // chunk -> which of its plants the paint hides, as it was last drawn (`_plants`)
    }

    geometry() { return { key: 'cells', shape: 'none' }; }

    /** The layer of a plan kind (plan/groundpaint.js). */
    layer(kind) { return kind === 'clearings' ? this.plan.cleared : this.plan.paint; }

    get across() { return SIZES[this.size]; }

    // ---------------------------------------------------------------- history: a state is { tile: runs }

    stateOf(e) {
      const state = {};
      for (const key of Object.keys(JSON.parse(e.before))) state[key] = this.layer(e.kind).text(key);
      return JSON.stringify(state);
    }

    restore(e, state) {
      this._drop();
      this.stroke = null;
      const tiles = JSON.parse(state);
      this.layer(e.kind).set(tiles);
      this._store(e.kind, Object.keys(tiles));
    }

    _store(kind, keys) {
      this.layer(kind).store(keys);
      for (const key of keys) this.edited.add(kind + ':' + key);
      this.dirtyKinds.add(kind);
      const plan = this.plan, n = Rome.GroundPaint.TILE, chunks = new Set();
      for (const key of keys) {
        const [x, z] = key.split(',').map((v) => Number(v) * n);
        for (let i = plan.chunkCol(x); i <= plan.chunkCol(x + n - 0.01); i++) for (let j = plan.chunkRow(z); j <= plan.chunkRow(z + n - 0.01); j++) chunks.add(i + ',' + j);
        if (kind === 'clearings') for (const c of Rome.modelPlants.chunksNear(plan, x, z, x + n, z + n)) chunks.add(c);
      }
      if (kind === 'clearings') this.streaming.reload(Array.from(chunks));
      else this._plants(chunks);
    }

    /**
     * The shader draws the paint, so nothing is built again for it. Only the trees and bushes on it are things: where
     * paving or soil was painted under them they go, and they come back when it is rubbed out or undone. A chunk is
     * drawn again, over the next frames, only if the paint now hides other plants of it than when it was last drawn
     * (world/massing.js `unpaved`); most strokes touch none. Plants left out when the city was laid out, on paint that
     * was there already, come back with the next start.
     */
    _plants(chunks) {
      const plan = this.plan, paint = plan.paint, again = [];
      for (const key of chunks) {
        const c = plan.chunks.get(key);
        let hidden = '';
        for (const p of (c && c.derived) || []) {
          if (p.source === 'vegetation') p.items.forEach((it, i) => { if (paint.bareAt(it.x, it.z)) hidden += i + ' '; });
        }
        if (hidden === (this._hidden.get(key) || '')) continue;
        this._hidden.set(key, hidden);
        again.push(key);
      }
      if (again.length) this.streaming.refresh(again);
    }

    redraw() {}

    enter() {
      super.enter();
      this._guides = this._near = null; // streets and buildings may have changed
    }

    /** The type that is painted now: Ctrl held rubs out. */
    _now() {
      if (this.input.isDown('ControlLeft') || this.input.isDown('ControlRight')) return 0;
      return this.tool === 'clearings' ? this.clear : this.type;
    }

    /** Snapping is of use, so the bar has its button. */
    get snaps() { return this.form !== 'brush'; }

    /** A line is begun and ended by two clicks: there are no points to take back. */
    get twoClicks() { return this.form === 'line'; }

    get least() { return this.form === 'line' ? 1 : 3; }

    get holding() { return !!(this.draft || this.stroke); }

    update(dt, world) {
      super.update(dt, world);
      const clearing = this.active && this.tool === 'clearings', open = !!this.session.active && (this.session.zones || clearing);
      if (!open && !this._zones) return;
      if (!this._zones) {
        this._zones = Rome.roadHandles.zones(this.terrain, this.plan.cleared);
        this._round = Rome.roadHandles.zones(this.terrain, Rome.monumentZones.of(this.plan), Rome.palette.gizmoRing);
        this.factories.editOverlay(this._zones.group);
        this.factories.editOverlay(this._round.group);
      }
      this._zones.group.visible = this._round.group.visible = open;
      if (!open) return;
      this._zones.sync(clearing ? 1 : FAINTER);
      Rome.monumentZones.of(this.plan).show();
      this._round.sync(clearing ? 1 : FAINTER);
    }

    // ---------------------------------------------------------------- the brush

    _begin(g) {
      this.message = this.tool === 'clearings' ? '' : this._kept(g);
      this.stroke = { before: new Map(), last: g, type: this._now() };
      this._to(g);
      if (this.message) this.session.tell();
    }

    _to(g) {
      const s = this.stroke, a = s.last, far = Math.hypot(g[0] - a[0], g[1] - a[1]);
      const n = Math.max(1, Math.ceil(far / Math.max(0.5, this.across / 4)));
      for (let i = 1; i <= n; i++) this.layer(this.tool).dab(a[0] + ((g[0] - a[0]) * i) / n, a[1] + ((g[1] - a[1]) * i) / n, this.across / 2, s.type, s.before);
      s.last = g;
    }

    _end() {
      const s = this.stroke;
      this.stroke = null;
      this._keep(s.before);
      this.session.tell();
    }

    /** Makes what was painted a step of undo, and part of the plan. Returns the step, or null if nothing changed. */
    _keep(before) {
      const keys = Array.from(before.keys());
      if (!keys.length) return null;
      this.session.note(this, this.tool, 'stroke', JSON.stringify(Object.fromEntries(before)));
      this._store(this.tool, keys);
      return this.session.done[this.session.done.length - 1];
    }

    // ---------------------------------------------------------------- straight lines and areas: `draft` is what is being drawn

    /** The edges that a line from `from` (or null) to near `g` keeps to; looked up again when the pointer has gone on a bit. */
    _edges(g, from) {
      const was = this._near, plan = this.plan, own = this._own();
      if (was && was.from === from && was.own === own.length && Math.hypot(was.g[0] - g[0], was.g[1] - g[1]) < LOOK) return was.list;
      const all = this._guides || (this._guides = Rome.guides.edges(plan)), list = own.flatMap((l) => l.edges);
      for (const r of plan.records('landmarks')) {
        if (!r.modelId || !Rome.schema.isPoint(r.position) || Math.hypot(r.position[0] - g[0], r.position[1] - g[1]) > AROUND) continue;
        const box = Rome.roadHandles.modelOutline(r);
        if (box) list.push(...box.map((p, i) => [p, box[(i + 1) % 4]]));
      }
      const near = Rome.guides.near(all.concat(list), from ? [g, from] : [g], LOOK * 3);
      this._near = { g, from, own: own.length, list: near };
      return near;
    }

    /** What was drawn straight and is still there. */
    _own() { return this.laid.filter((l) => this.session.done.includes(l.entry)); }

    /** Where a click puts the next point. */
    joined(g) {
      if (!this.session.snap) return super.joined(g);
      const pts = this.draft ? this.draft.points : [], n = pts.length, line = this.form === 'line';
      const eye = this._eye, y = this.terrain.heightAt(g[0], g[1]);
      const mpp = eye ? this.render.metresPerPixel(Math.hypot(eye.x - g[0], eye.y - y, eye.z - g[1])) : 0.1;
      if (line) { // the end of an earlier line comes first, so that corners join up
        let best = null, d = Math.max(1, Math.min(4, mpp * 16));
        for (const l of this._own()) for (const q of l.line ? [l.line.a, l.line.b] : []) {
          const far = Math.hypot(q[0] - g[0], q[1] - g[1]);
          if (far < d && !(n && Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) < 0.3)) { d = far; best = q; }
        }
        if (best) return best.slice();
      }
      return Rome.guides.place(g, {
        edges: this._edges(g, n ? pts[n - 1] : null), reach: Math.max(0.6, Math.min(3, mpp * 12)), half: line ? this.across / 2 : 0, odd: line && this.across % 2 === 1,
        from: n ? pts[n - 1] : null, before: n > 1 ? Math.atan2(pts[n - 1][1] - pts[n - 2][1], pts[n - 1][0] - pts[n - 2][0]) : undefined, first: n > 1 ? pts[0] : null,
      });
    }

    draftClick(ray) {
      const d = this.draft, p = d.next, pts = d.points, last = pts[pts.length - 1];
      if (!p) return;
      const same = last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.3;
      if (this.form === 'line') return same ? undefined : this.finishDraft();
      if (same || (pts.length > 2 && this.nearRay(ray, [pts[0]]) === 0)) return this.finishDraft();
      pts.push(p);
      this.session.tell();
    }

    /** Paints a line from `a` to `b`, with the corners where it meets the ends of earlier ones of the same kind. */
    _strip(a, b) {
      const h = this.across / 2, v = this._now(), key = [this.tool, v, h].join(), before = new Map(), ring = sides(a, b, h), rings = [ring];
      const meet = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;
      for (const { line: l } of this._own()) {
        if (!l || l.key !== key) continue;
        for (const [end, other] of [[l.a, l.b], [l.b, l.a]]) {
          const c = meet(end, a) ? corner(other, a, b, h) : meet(end, b) ? corner(a, b, other, h) : null;
          if (c) rings.push(c, sides(other, end, h)); // the earlier strip too, so that the squares they share are whole
        }
      }
      this.layer(this.tool).fill(rings, v, before);
      const entry = this._keep(before);
      if (entry) this.laid.push({ entry, edges: ring.map((q, i) => [q, ring[(i + 1) % 4]]), line: { a, b, key } });
    }

    /** The line is painted up to the pointer, or the area is filled. */
    finishDraft() {
      const pts = this.draft.points;
      if (this.form === 'line') {
        const a = pts[0], b = this.draft.next;
        if (!b || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) return;
        this._strip(a, b);
      }
      if (this.form === 'area') {
        if (pts.length < 3) { this.message = 'Click at least 3 corners on the ground first.'; return this.session.tell(); }
        const before = new Map();
        this.layer(this.tool).fill([pts], this._now(), before);
        const entry = this._keep(before);
        if (entry) this.laid.push({ entry, edges: pts.map((p, i) => [p, pts[(i + 1) % pts.length]]) });
      }
      this.draft = null;
      this.session.tell();
    }

    /** Delete or Ctrl+Z while drawing: the last point. */
    draftBack() {
      this.draft.points.pop();
      if (!this.draft.points.length) this.draft = null;
      this.session.tell();
    }

    /** Why paint does not show where the pointer is, or ''. */
    _kept(g) {
      if (!Rome.surfaces || !Rome.surfaces.claimsOf) return '';
      const on = { street: 'a street, which keeps its own paving: change it under Roads', square: 'a square, which keeps its own paving: change it under Buildings', building: 'a building' }[Rome.surfaces.claimsOf(this.plan).layerAt(g[0], g[1])];
      return on ? 'That is ' + on + '. Paint shows on the open ground round it.' : '';
    }

    cancel() {
      if (!this.stroke) {
        if (this.draft) { this.draft = null; this.session.tell(); }
        return;
      }
      this.layer(this.tool).set(Object.fromEntries(this.stroke.before));
      this.stroke = null;
      this.session.tell();
    }

    leave() {
      if (this.stroke) this._end();
      this.draft = null;
      super.leave();
    }

    _mouse(ray, g) {
      const input = this.input;
      if (this.form !== 'brush') return this._draw(ray, g);
      if (this.stroke) {
        if (!input.isDown('Mouse0')) this._end(); else if (g) this._to(g);
      } else if (g && input.wasPressed('Mouse0')) this._begin(g);
    }

    _draw(ray, g) {
      const input = this.input, d = this.draft, next = (this._next = g ? this.joined(g) : null);
      if (d) d.next = next;
      if (input.wasPressed('Mouse0') && next) {
        this._down = ray.px;
        if (d) return this.draftClick(ray);
        this.message = this.tool === 'clearings' ? '' : this._kept(g);
        this.draft = { points: [next], next };
        return this.session.tell();
      }
      if (!this._down || input.isDown('Mouse0')) return;
      const moved = Math.hypot(ray.px[0] - this._down[0], ray.px[1] - this._down[1]) > DRAG;
      this._down = null;
      if (moved && d) this.draftClick(ray); // let go after a drag: that is the other end
    }

    /** What is shown on the ground: the ring of the brush, or the line or area being drawn. */
    _markers() {
      const d = this.draft, straight = this.form !== 'brush';
      const g = straight ? this.cursor && this._next : this.cursor;
      const key = (g ? g[0].toFixed(2) + ',' + g[1].toFixed(2) + ',' + this.size : '') + this.form + (d ? JSON.stringify(d.points) : '');
      if (key === this._key) return;
      this._key = key;
      const world = this.factories.world;
      if (this._overlay) world.destroy(this._overlay);
      this._overlay = 0;
      if (d) {
        const last = d.points[d.points.length - 1], line = this.form === 'line';
        const strip = line && g && Math.hypot(g[0] - last[0], g[1] - last[1]) > 0.3 ? sides(last, g, this.across / 2) : [];
        this._overlay = this.factories.editOverlay(Rome.roadHandles.build(this.terrain, {
          record: {}, points: strip, closed: true, vertices: false, cursor: g, draft: { points: line ? [last] : d.points, next: g, closed: !line, straight: true },
        }));
        return;
      }
      if (!g) return;
      if (this.form === 'area') { this._overlay = this.factories.editOverlay(Rome.roadHandles.build(this.terrain, { record: null, draft: { points: [] }, cursor: g })); return; }
      const r = Math.max(0.5, this.across / 2), n = 40, ring = [];
      for (let i = 0; i < n; i++) ring.push([g[0] + Math.cos((i / n) * 2 * Math.PI) * r, g[1] + Math.sin((i / n) * 2 * Math.PI) * r]);
      this._overlay = this.factories.editOverlay(Rome.roadHandles.build(this.terrain, { record: {}, points: ring, closed: true, vertices: false, cursor: g }));
    }

    // ---------------------------------------------------------------- the panel

    setTool(v) {
      this.tool = v;
      this.draft = null;
      this.message = '';
      this.session.tell();
    }

    setForm(v) {
      this.form = v;
      this.draft = this._next = this._down = null;
      this.message = '';
      this.session.tell();
    }

    _type(v) { if (this.tool === 'clearings') this.clear = v; else this.type = v; this.session.tell(); }
    _size(i) { this.size = Math.max(0, Math.min(SIZES.length - 1, i)); this.session.tell(); }

    keys(input) {
      if (this.stroke) return;
      const n = this.layer(this.tool).types.length + 1, now = this.tool === 'clearings' ? this.clear : this.type;
      const form = SHAPES.findIndex((s) => s[0] === this.form), by = (Rome.keys.pressed(input, 'edit.group+') ? 1 : 0) - (Rome.keys.pressed(input, 'edit.group-') ? 1 : 0);
      if (by) this.setForm(SHAPES[(form + by + SHAPES.length) % SHAPES.length][0]);
      if (Rome.keys.pressed(input, 'edit.before')) this._type((now + n - 1) % n);
      if (Rome.keys.pressed(input, 'edit.after')) this._type((now + 1) % n);
      if (Rome.keys.pressed(input, 'edit.less')) this._size(this.size - 1);
      if (Rome.keys.pressed(input, 'edit.more')) this._size(this.size + 1);
    }

    controls() {
      const clear = this.tool === 'clearings', types = this.layer(this.tool).types.map((t, i) => [i + 1, t.title]);
      return [
        { label: 'Tool', options: [['groundpaint', 'Paint the ground'], ['clearings', 'Clear away']], value: this.tool, set: (v) => this.setTool(v) },
        { label: 'Shape', keys: '{edit.group-} {edit.group+}', options: SHAPES, value: this.form, set: (v) => this.setForm(v) },
        ...(this.form === 'area' ? [] : [{ label: this.form === 'line' ? 'Width' : 'Brush size', keys: '{edit.less} {edit.more}', step: 1, value: this.size, text: this.across + ' m', set: (v) => this._size(v) }]),
        { label: clear ? 'Take off' : 'Paint with', keys: '{edit.before} {edit.after}', options: [[0, clear ? 'Bring back' : 'Rub out']].concat(types), picture: clear ? undefined : (v) => (v ? { surface: this.layer(this.tool).types[v - 1].key || 'ground' } : null), value: clear ? this.clear : this.type, set: (v) => this._type(Number(v)) },
      ];
    }

    help() {
      if (this.form === 'brush') return [];
      const d = this.draft;
      return (d ? (this.form === 'line' ? [] : [['Take a corner back', 'Del'], ['Fill it', 'Enter']]).concat([['Cancel', 'Right click']]) : [])
        .concat([[this.tool === 'clearings' ? 'Bring back instead' : 'Rub out instead', 'hold Ctrl'], ['Snapping ' + (this.session.snap ? 'on' : 'off'), 'R']]);
    }

    hint() {
      const d = this.draft, rub = this._now() === 0, back = this.tool === 'clearings' ? 'brought back' : 'rubbed out';
      const does = rub ? back : this.tool === 'clearings' ? 'cleared' : 'painted';
      if (this.form === 'line') {
        if (!d) return 'Click where the line starts. It is ' + does + ' ' + this.across + ' m wide.';
        const a = d.points[d.points.length - 1], l = d.next ? Math.hypot(d.next[0] - a[0], d.next[1] - a[1]) : 0;
        return (l > 0.3 ? l.toFixed(l % 1 > 0.05 && l % 1 < 0.95 ? 1 : 0) + ' m. ' : '') + 'Click where it ends. A right click cancels.';
      }
      if (this.form === 'area') {
        return !d ? 'Click the first corner of the area. All of it is ' + does + ' when you finish.'
          : d.points.length < 3 ? 'Click the next corner.' : 'Click the next corner, or the first one again to finish. A right click cancels.';
      }
      if (this.tool === 'clearings' && !this.stroke) return 'Hold the left button and move over what should go. Hold Ctrl to bring things back. What you placed yourself stays. Blue stripes: trees and loose things are cleared. Red hatching: houses too.';
      return this.stroke ? 'Release to finish this stroke, a right click takes it back.' : 'Hold the left button and move to paint. Hold Ctrl to rub out: that brings back the ground that was there.';
    }
  }

  /** The four corners of a strip from `a` to `b`, `h` to either side. */
  function sides(a, b, h) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / l) * h, z = ((b[0] - a[0]) / l) * h;
    return [[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]];
  }

  /** What two strips that meet at `p` leave open on the outside of the corner, a hair larger; a very sharp corner is cut off. Null if they run on. */
  function corner(a, p, b, h) {
    const u = unit(a, p), w = unit(p, b), turn = u[0] * w[1] - u[1] * w[0], dot = u[0] * w[0] + u[1] * w[1];
    if (Math.abs(turn) < 1e-3) return null;
    const s = turn > 0 ? -h : h, m = [-u[1] * s, u[0] * s], n = [-w[1] * s, w[0] * s], ring = [[0, 0], m];
    if (dot > -0.5) ring.push([(m[0] + n[0]) / (1 + dot), (m[1] + n[1]) / (1 + dot)]);
    ring.push(n);
    const c = ring.reduce((q, r) => [q[0] + r[0] / ring.length, q[1] + r[1] / ring.length], [0, 0]);
    return ring.map((q) => [p[0] + c[0] + (q[0] - c[0]) * 1.001, p[1] + c[1] + (q[1] - c[1]) * 1.001]);
  }

  function unit(a, b) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  }

  Rome.systems.PaintEditSystem = PaintEditSystem;
})(window.Rome);
