/**
 * What the edit modes share, so that selecting, moving, turning, deleting, undoing, cancelling and saving work the
 * same way for everything on the map.
 *
 * `EditSession` is the one editor: which mode is open, the one history of changes (undo and redo cross from mode to
 * mode), snapping, and whether the mouse is a free cursor or the crosshair. `EditModeSystem` is a mode: it edits
 * plan records of some kinds, in place, so that what is saved (data/city/*.js) is exactly what is on the screen. How a
 * record can be handled follows from its geometry in plan/schema.js: a point, a line or an outline. The modes proper
 * (roadedit.js, buildedit.js, areaedit.js, filledit.js, fillovedit.js, paintedit.js, terrainedit.js) only say what is theirs: how to pick, what a new one is, what is
 * drawn again after a change, and the choices the panel shows (ui/editpanel.js).
 *
 * The mouse, in every mode: click picks; dragging a handle moves a point, an arrow moves the whole along its
 * direction, the ring turns it; the right button looks round and the wheel goes nearer (propedit.js: turns what is held). The keys (core/keys.js): F7 opens and closes the
 * editor (main.js), a number picks the tab, N draws a new one (click out its points, Enter ends it), B adds a point, Delete
 * removes what is picked, the arrows nudge, comma and full stop turn, R snapping, Ctrl+Z or U undo, Ctrl+Shift+Z or Ctrl+Y
 * redo, Escape steps back, Ctrl+S saves. A click with the right button, without looking round, puts away what is half
 * drawn or held (a road that is being drawn it ends and keeps, `ends`); with nothing in hand, on the line or outline that is picked it adds a point, and on a point it deletes that
 * (`pointUnder`). A letter that does something while walking (F V T O I Y P M K G C) keeps that
 * meaning or does nothing here: never give one of them, or a tab, a key of its own.
 */
(function (Rome) {
  'use strict';

  const LIMIT = 200; // changes that can be undone
  const REDRAW_MS = 120; // shortest wait between two redraws while something is dragged
  const QUIET_MS = 600; // a line whose points are changed is drawn again once this long has passed without a change (`patient`)
  const NEAR = 12; // px from a line that is still on it, for a right click
  const FINE = 2; // m between the places of a curved line that are looked at
  const RANGE = 3000; // m: how far the ray looks for the ground
  const START = 5; // px the free cursor moves before a press on the picked thing becomes a drag
  const ZONES = 'rome-edit-zones'; // localStorage: 'off' if the cleared ground is not to be marked
  const ROADS = 'rome-edit-roads'; // localStorage: 'on' if all roads are to stand out
  const LIFE = 'rome-edit-life'; // localStorage: 'on' if people and clutter are to stay while the city is edited
  const MOUSE = 'rome-edit-mouse'; // localStorage: 'crosshair' if the person prefers that

  const NOWHERE = { key: '', shape: 'none' }; // the geometry of a kind that is not on the map by itself (inscriptions, sources)

  const copy = (v) => JSON.parse(JSON.stringify(v));

  class EditSession {
    constructor(plan, input) {
      this.plan = plan;
      this.input = input;
      this.modes = [];
      this.last = null; // the tab that is opened again
      this.stood = null; // where the player stood when the editor was opened on foot: they are back there when it closes
      this.done = []; // changes that can be undone: { mode, kind, id, before, after }, records as JSON, null for none
      this.undone = [];
      this.step = 0; // the step of undo that several changes belong to (`together`), 0 for none
      this._steps = 0;
      this.snap = true;
      this.turned = true; // the arrows follow the thing's own directions, not north and east
      let mouse = null;
      this.zones = true; // the ground kept clear is marked (paintedit.js); hidden or not, it stays clear
      this.roads = false; // every road stands out, through whatever is before it (roadedit.js)
      this.life = false; // people, animals, carts, boats, smoke and what lies about stay while the city is edited
      try { mouse = window.localStorage.getItem(MOUSE); this.zones = window.localStorage.getItem(ZONES) !== 'off'; this.life = window.localStorage.getItem(LIFE) === 'on'; this.roads = window.localStorage.getItem(ROADS) === 'on'; } catch (e) { /* storage blocked */ }
      input.freeMouse = mouse !== 'crosshair';
      this.onChange = null; // the panel draws itself again
      this.onSave = null;
      this.picker = null; // the editor layout (ui/workspace.js): takes a click that is for a thing of another tab
    }

    get active() {
      return this.modes.find((m) => m.active) || null;
    }

    /** The city is without its people, everything else that moves, and what lies about in the streets (crowd.js, loose.js). */
    get still() {
      return !this.life && !!this.active;
    }

    tell() {
      if (this.onChange) this.onChange(this);
    }

    /** Opens `mode` (null closes the editor); only one is open at a time. */
    open(mode) {
      const was = this.active;
      if (was === mode) return;
      if (was) was.leave();
      this.input.release(); // nothing held goes along to the other tool
      if (!was) this.stood = mode.takeOff();
      if (mode) { mode.enter(); this.last = mode; }
      else {
        was.land(this.stood);
        this.stood = null;
      }
      const input = this.input;
      input.editing = !!mode;
      if (input.freeMouse) {
        if (mode && input.locked) document.exitPointerLock();
        else if (!mode && !input.locked && !input.covered()) input.lock();
      }
      if (input.onLockChange) input.onLockChange(input.locked);
      this.tell();
    }

    close() {
      this.open(null);
    }

    /** Opens the editor where it was left, or closes it. */
    toggle() {
      this.open(this.active ? null : this.last || this.modes[0]);
    }

    /** The mouse as a cursor on the screen, or captured with the crosshair as the cursor. */
    setFreeMouse(on) {
      this.input.freeMouse = on;
      try { window.localStorage.setItem(MOUSE, on ? 'cursor' : 'crosshair'); } catch (e) { /* storage blocked */ }
      if (this.active) {
        if (on && this.input.locked) document.exitPointerLock();
        else if (!on && !this.input.locked) this.input.lock();
      }
      this.tell();
    }

    /** Marks the ground that is kept clear, or not. */
    setZones(on) {
      this.zones = on;
      try { window.localStorage.setItem(ZONES, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
      this.tell();
    }

    /** Makes every road stand out, or not. */
    setRoads(on) {
      this.roads = on;
      try { window.localStorage.setItem(ROADS, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
      this.tell();
    }

    /** People and clutter stay while the city is edited, or not. */
    setLife(on) {
      this.life = on;
      try { window.localStorage.setItem(LIFE, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
      this.tell();
    }

    // ---------------------------------------------------------------- history

    /** Notes how a record is before it is changed; `before` is null for a record about to be added. */
    note(mode, kind, id, before) {
      this.done.push({ mode, kind, id, before, after: null, step: this.step });
      if (this.done.length > LIMIT) this.done.shift();
      this.undone.length = 0;
    }

    /** New records that had to take another id when they were saved: `ids` is { old: new }; the records carry the new one already. */
    renamed(kind, ids) {
      this.plan.renamed(kind);
      if (this.plan.ties && this.plan.ties.renamed(ids)) for (const m of this.modes) if (m.kinds.includes('props')) m.dirtyKinds.add('props'); // they name it
      for (const m of this.modes) for (const id of Object.keys(ids)) if (m.edited.delete(kind + ':' + id)) m.edited.add(kind + ':' + ids[id]);
      for (const e of this.done.concat(this.undone)) {
        if (e.kind !== kind || !ids[e.id]) continue;
        for (const k of ['before', 'after']) if (e[k]) e[k] = JSON.stringify(Object.assign(JSON.parse(e[k]), { id: ids[e.id] }));
        e.id = ids[e.id];
      }
    }

    /** What `fn` changes, one record or several, is one step of undo. */
    together(fn) {
      this.step = ++this._steps;
      try { fn(); } finally { this.step = 0; }
    }

    /** Points of something half drawn come first: undo takes them back one by one. */
    get _drawn() {
      const m = this.active, d = m && m.draft;
      return d && d.points && d.points.length ? m : null;
    }

    get canUndo() { return this.done.length > 0 || !!this._drawn; }
    get canRedo() { return this.undone.length > 0; }

    undo() {
      if (this._drawn) return this._drawn.draftBack();
      for (let e = this.done.pop(); e; e = this.done.pop()) {
        e.after = e.mode.stateOf(e);
        if (e.after === e.before) continue; // a press that changed nothing
        this.undone.push(e);
        const next = this.done[this.done.length - 1], more = !!e.step && !!next && next.step === e.step;
        this._put(e, e.before, 'Undone.', more);
        if (!more) return;
      }
      this.tell();
    }

    redo() {
      for (let e = this.undone.pop(); e; e = this.undone.pop()) {
        const next = this.undone[this.undone.length - 1], more = !!e.step && !!next && next.step === e.step;
        this.done.push(e);
        this._put(e, e.after, 'Done again.', more);
        if (!more) return;
      }
    }

    /** `more`: further records follow in the same step, so nothing is drawn yet. */
    _put(e, state, message, more) {
      this.open(e.mode);
      e.mode.restore(e, state, more);
      e.mode.message = message;
      this.tell();
    }
  }

  class EditModeSystem {
    /** `services`: { plan, terrain, input, factories, streaming, flight, render, session }. */
    constructor(services, options) {
      Object.assign(this, services);
      this.name = options.name;
      this.order = Rome.SystemOrder[options.name];
      this.title = options.title; // the tab: 'Buildings'
      this.noun = options.noun; // 'building'
      this.newNoun = options.newNoun || ''; // what N draws, 'path'; blank if this mode draws nothing
      this.kinds = options.kinds; // plan kinds, the first is the one N draws
      this.picks = true; // it has things to pick; the brush has none
      this.patient = options.patient === true; // drawing again takes long: points changed one after another are drawn together
      this._quiet = 0; // when that is due
      this.ends = false; // a right click, another tool and the like end what is being drawn and keep it, instead of putting it away
      this.plain = false; // no arrows, snapping, nudging or turning: things are only dragged
      this.vertices = options.vertices !== false; // the points of lines and outlines are handles
      this.newKind = options.newKind || this.kinds[0]; // the kind N draws
      this.bodyDrag = options.bodyDrag === true; // outlines too are moved by dragging the thing itself, not only by the arrows
      this.step = options.step || 1; // m that snapping moves by
      this.active = false;
      this.kind = this.kinds[0]; // of the record that is picked
      this.record = null;
      this.hot = null; // the handle under the pointer: { type: 'point' | 'mid' | 'x' | 'z' | 'free' | 'ring', i }
      this.sel = -1; // the point that was clicked last
      this.spot = null; // what a right click would do here, see `pointUnder`
      this.drag = null; // what is being dragged: the handle, with where it started
      this.draft = null; // the points of what is being drawn
      this.cursor = null; // [x, z] of the ground under the pointer
      this.edited = new Set(); // 'kind:id' changed since the page was opened
      this.dirtyKinds = new Set(); // plan files changed since the last save
      this.message = '';
      this.pivot = null; // where on a line its handles stand: where it was clicked
      this._press = null;
      this._right = null; // the right button is down: where the pointer and the camera were
      this._overlay = 0;
      this.shown = options.shown === true; // all its records are marked on the map while it is open: they cannot be seen otherwise
      this._back = 0;
      this._backStale = true;
      this._gizmo = null;
      this._gizmoId = 0;
      this._key = '';
      this._lastDraw = 0;
      this._pending = this._stale = false;
      this.session.modes.push(this);
    }

    get saveNames() { return this.kinds.filter((k) => this.dirtyKinds.has(k)); }
    get dirty() { return this.dirtyKinds.size > 0; }

    /** The data a PlanFiles can save. */
    document() {
      const data = {};
      for (const k of this.kinds) data[k] = this.plan.records(k);
      return { data };
    }

    // ---------------------------------------------------------------- the record's shape

    geometry(kind) { return Rome.schema.KINDS[kind || this.kind].geometry || NOWHERE; }

    /** The control points of a record; a point record gives its one place. */
    pointsOf(kind, rec) {
      const g = this.geometry(kind), v = rec && rec[g.key];
      if (g.shape === 'point') return Rome.schema.isPoint(v) ? [v] : [];
      return Array.isArray(v) ? v : [];
    }

    get shape() { return this.geometry().shape; }

    /** Points can be dragged, added and removed. */
    get hasVertices() { return this.vertices && (this.shape === 'line' || this.shape === 'polygon'); }

    /** The picked thing can be turned. */
    get canTurn() { return this.hasLine || Rome.schema.KINDS[this.kind].fields.some((f) => f.key === 'headingDeg'); }

    get hasLine() { return this.shape === 'line' || this.shape === 'polygon'; }

    /** Lines that are drawn as they are, not smoothed like the streets. */
    straight(kind) { return kind !== 'streets'; }

    /** Decimals kept: the streets are entered to 0.1 m. */
    round(v) { return Math.round(v * 100) / 100; }

    /** Where the arrows and the ring stand: the middle of an outline or a place, and on a line where it was clicked. */
    centreOf() {
      const pts = this.pointsOf(this.kind, this.record);
      if (this.shape !== 'line') return pts.length ? Rome.geom.centroid(pts) : null;
      if (pts.length < 2) return null;
      if (!this.pivot) return pts[Math.floor(pts.length / 2) - 1].map((v, i) => v + (pts[Math.floor(pts.length / 2)][i] - v) * 0.35); // clear of the halfway handle
      return nearestOnPath(this.pivot, pts).p;
    }

    /** The turn of the red arrow, radians from east towards south. */
    angleOf() {
      if (!this.session.turned) return 0;
      const rec = this.record;
      if (this.shape === 'point') return ((rec.headingDeg || 0) * Math.PI) / 180;
      const pts = this.pointsOf(this.kind, rec);
      let best = 0, angle = 0; // along the longest side
      const n = this.shape === 'polygon' ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l > best + 0.01) { best = l; angle = Math.atan2(q[1] - p[1], q[0] - p[0]); }
      }
      return angle;
    }

    /** Puts the record where `start` (a copy of it) was, moved by (dx, dz) and turned by `deg` about `centre`. */
    transform(start, dx, dz, deg, centre) {
      const rec = this.record, g = this.geometry(), r = (v) => this.round(v);
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      const at = (p) => {
        const x = p[0] - centre[0], z = p[1] - centre[1];
        return [r(centre[0] + x * c - z * s + dx), r(centre[1] + x * s + z * c + dz)];
      };
      if (g.shape === 'point') {
        rec[g.key] = at(start[g.key]);
        if (deg) rec.headingDeg = r((((start.headingDeg || 0) + deg) % 360 + 360) % 360);
        else if (start.headingDeg === undefined) delete rec.headingDeg;
        else rec.headingDeg = start.headingDeg;
      } else rec[g.key] = start[g.key].map(at);
    }

    // ---------------------------------------------------------------- the pointer

    /** Where the ray meets the ground: [x, z], or null. */
    ground(ray) {
      const { o, d } = ray;
      const h = (s) => o[1] + d[1] * s - this.terrain.heightAt(o[0] + d[0] * s, o[2] + d[2] * s);
      let s0 = 0;
      if (h(0) <= 0) return [o[0], o[2]];
      for (let s = 1; s < RANGE; s += Math.max(1, s * 0.01)) {
        if (h(s) <= 0) {
          let a = s0, b = s;
          for (let i = 0; i < 20; i++) {
            const m = (a + b) / 2;
            if (h(m) > 0) a = m; else b = m;
          }
          return [o[0] + d[0] * b, o[2] + d[2] * b];
        }
        s0 = s;
      }
      return null;
    }

    /** The point of `list` nearest the ray, or -1: within about 1.2 degrees of the view, and at least half a metre. */
    nearRay(ray, list) {
      let best = -1, bestD = Infinity;
      list.forEach((p, i) => {
        const y = this.terrain.heightAt(p[0], p[1]) + 0.4;
        const v = [p[0] - ray.o[0], y - ray.o[1], p[1] - ray.o[2]];
        const along = v[0] * ray.d[0] + v[1] * ray.d[1] + v[2] * ray.d[2];
        if (along <= 0) return;
        const perp = Math.hypot(v[0] - ray.d[0] * along, v[1] - ray.d[1] * along, v[2] - ray.d[2] * along);
        const d = perp / (0.02 * along + 0.5);
        if (d < bestD) { bestD = d; best = i; }
      });
      return bestD <= 1 ? best : -1;
    }

    /** The places halfway between two points, which add a point when dragged. */
    mids() {
      if (!this.hasVertices || !this.record) return [];
      const pts = this.pointsOf(this.kind, this.record);
      const n = this.shape === 'polygon' ? pts.length : pts.length - 1;
      const out = [];
      for (let i = 0; i < n; i++) {
        const q = pts[(i + 1) % pts.length];
        out.push([(pts[i][0] + q[0]) / 2, (pts[i][1] + q[1]) / 2]);
      }
      return out;
    }

    /** The arrows and ring as world/gizmo.js wants them, or null. */
    gizmoAt(ray) {
      if (!this.record || this.draft) return null;
      const c = this.drag && this.drag.centre ? this.drag.now : this.centreOf();
      if (!c) return null;
      const y = this.terrain.heightAt(c[0], c[1]) + 0.5;
      const dist = Math.hypot(c[0] - ray.o[0], y - ray.o[1], c[1] - ray.o[2]);
      return { x: c[0], y, z: c[1], angle: this.drag && this.drag.centre ? this.drag.shown : this.angleOf(), scale: this.render.metresPerPixel(dist) * Rome.gizmo.PIXELS, ring: this.canTurn };
    }

    /** The handle under the pointer. Points come first, so that they stay easy to take where the arrows cross them. */
    handleAt(ray) {
      if (!this.record) return null;
      if (this.hasVertices) {
        const i = this.nearRay(ray, this.pointsOf(this.kind, this.record));
        if (i >= 0) return { type: 'point', i };
      }
      const at = this.gizmoAt(ray);
      const part = at && Rome.gizmo.hit(at, ray.px, (x, y, z) => this.render.toScreen(x, y, z));
      if (part) return { type: part };
      const m = this.nearRay(ray, this.mids());
      return m >= 0 ? { type: 'mid', i: m } : null;
    }

    /**
     * What a right click does to the picked line or outline where the pointer is: { i } deletes that point, { at, p } puts a
     * new one at `p`, as number `at`. Null: nothing.
     */
    pointUnder(ray, g) {
      if (!this.record || !this.hasVertices || this.draft || this.drag || this._press) return null;
      const pts = this.pointsOf(this.kind, this.record), i = this.nearRay(ray, pts);
      if (i >= 0) return { i };
      if (!g || pts.length < 2) return null;
      const curved = this.shape === 'line' && !this.straight(this.kind);
      const path = curved ? Rome.roadnet.curve(pts, FINE) : this.shape === 'polygon' ? pts.concat([pts[0]]) : pts, on = nearestOnPath(g, path);
      const far = Math.hypot(on.p[0] - ray.o[0], this.terrain.heightAt(on.p[0], on.p[1]) - ray.o[1], on.p[1] - ray.o[2]);
      if (on.d > Math.max(this.shape === 'line' ? (this.record.width || 0) / 2 : 0, this.render.metresPerPixel(far) * NEAR)) return null;
      return { at: (curved ? stretchOf(pts, on.at, FINE) : on.at) + 1, p: on.p.map((v) => this.round(v)) };
    }

    /** What the picked line is joined to, by name, so that it can be said when a point that is deleted takes a joint with it. */
    joints() { return []; }

    /** A right click at `spot` (of `pointUnder`). */
    clickPoint(spot) {
      const pts = this.pointsOf(this.kind, this.record);
      if (spot.p) {
        this.change((rec) => { pts.splice(spot.at, 0, spot.p); this.spliced(rec, spot.at, 1); }, true);
        this.sel = this.plain ? -1 : spot.at;
        this.message = '';
      } else if (pts.length <= this.least) this.message = 'It needs at least ' + this.least + ' points. Delete takes the whole ' + (this.shape === 'line' ? 'line' : 'outline') + ' away.';
      else {
        const was = this.joints();
        const said = this.removePoint(spot.i, true), now = this.joints(), lost = was.filter((n) => !now.includes(n));
        this.message = said || (lost.length ? 'Without that point it no longer meets ' + lost.join(', ') + '. Ctrl+Z brings the point back.' : '');
      }
      this.spot = null;
      this.session.tell();
    }

    /** What a right click would do here, in words, or ''. */
    get spotText() {
      const s = this.spot;
      if (!s) return '';
      return s.p ? 'Right click adds a point here' : this.pointsOf(this.kind, this.record).length > this.least ? 'Right click deletes this point' : '';
    }

    /** Whether the pointer is on the picked thing, which then comes before others of its kind that lie there too. Given by the mode. */
    holds() { return false; }

    /** What a click picks: [kind, record] or null. Given by the mode. */
    pick() { return null; }

    // ---------------------------------------------------------------- changing records

    /** A point was put in at `i` of the picked line or outline (`by` 1), or taken out there (-1): for fields that count its edges. */
    spliced() {}

    // ---------------------------------------------------------------- finding by name

    /** Everything this mode edits, for the list in the panel: [['kind:id', name]], by name. */
    findable() {
      const list = [];
      for (const kind of this.findKinds()) for (const r of this.plan.records(kind)) list.push([kind + ':' + r.id, this.nameOf(kind, r)]);
      return list.sort((a, b) => a[1].localeCompare(b[1]));
    }

    findKinds() { return this.kinds; }

    /** Where a record is, or null: [x, z]. */
    placeOf(kind, rec) {
      const pts = this.pointsOf(kind, rec);
      return pts.length ? (this.geometry(kind).shape === 'line' ? pts[Math.floor(pts.length / 2)] : Rome.geom.centroid(pts)) : null;
    }

    /** Picks a record and brings the camera to it. */
    find(key) {
      const at = key.indexOf(':'), kind = key.slice(0, at), rec = this.plan.records(kind).find((r) => r.id === key.slice(at + 1));
      if (!rec) return;
      this.select(kind, rec);
      const c = this.placeOf(kind, rec), view = this.factories.world.first(['PlayerControlled', 'Transform', 'CameraTarget', 'Body']);
      if (!c || !view) return;
      const [, , t, eye, body] = view;
      let size = 0;
      for (const p of this.pointsOf(kind, rec)) size = Math.max(size, Math.hypot(p[0] - c[0], p[1] - c[1]));
      const box = kind === 'landmarks' && rec.modelId && Rome.modelBox(rec.modelId);
      if (box) size = Math.max(box.x1 - box.x0, box.z1 - box.z0) / 2;
      const far = Math.max(18, Math.min(260, size * 1.8 + 12));
      t.x = c[0] - Math.sin(t.yaw) * far;
      t.z = c[1] + Math.cos(t.yaw) * far;
      t.y = Math.max(this.terrain.heightAt(c[0], c[1]), this.terrain.heightAt(t.x, t.z)) + far * 0.75 - eye.eyeHeight;
      t.pitch = -0.62;
      body.adrift = true; // it may be inside a building
    }

    /** Remembers the picked record as it is, before a change. */
    note() {
      this.session.note(this, this.kind, this.record.id, JSON.stringify(this.record));
    }

    /** A record as the history keeps it. */
    stateOf(e) {
      const rec = this.plan.get(e.kind, e.id);
      return rec ? JSON.stringify(rec) : null;
    }

    /** Puts a record back as the history has it; null takes it away. */
    restore(e, state, more) {
      this.drag = this.draft = null;
      const now = this.plan.get(e.kind, e.id);
      let rec = now || null;
      if (state === null) {
        if (now) this.plan.removeRecord(e.kind, e.id);
        rec = null;
      } else if (now) {
        for (const k of Object.keys(now)) delete now[k];
        Object.assign(now, JSON.parse(state));
      } else {
        rec = JSON.parse(state);
        this.plan.addRecord(e.kind, rec);
      }
      this.kind = e.kind;
      if (rec !== this.record) this.select(e.kind, rec);
      this.sel = -1;
      this.changed(e.kind, e.id);
      if (!more) this.redraw(true);
    }

    changed(kind, id) {
      kind = kind || this.kind;
      this.edited.add(kind + ':' + (id || this.record.id));
      this.dirtyKinds.add(kind);
      this._pending = true;
      this._backStale = true;
    }

    /** One change to the picked record: remembered, made, drawn. `soon`: a point was changed, and more may follow (`patient`). */
    change(fn, soon) {
      if (!this.record) return;
      this.note();
      fn(this.record);
      this.changed();
      if (soon) this.redrawSoon(); else this.redraw(true);
    }

    /** Steps `rec[key]` through `options`; `from` is the value a blank field stands for. */
    cycle(key, options, dir, from) {
      this.change((rec) => {
        const i = options.indexOf(rec[key] === undefined ? from : rec[key]);
        rec[key] = options[i < 0 ? (dir > 0 ? 0 : options.length - 1) : (i + dir + options.length) % options.length];
      });
    }

    /** Files the changed records again; returns the keys of the chunks to draw. `live`: while dragging. Given by the mode. */
    reindex() { return []; }

    /** Draws again now, or in a `patient` mode once nothing has been changed for a moment. The marks show the change at once. */
    redrawSoon() {
      if (!this.patient) return this.redraw(true);
      this._quiet = performance.now() + QUIET_MS;
      this._key = '';
      this.session.tell();
    }

    /**
     * Draws again if a change is waiting and `force` or the wait is over. While something is dragged only the thing
     * itself is drawn; the fill and what else is derived from it wait for the release, when `force` is set.
     */
    redraw(force) {
      const now = performance.now();
      if (this._quiet && !force && !this.drag) {
        if (now < this._quiet || this.input.isDown('Mouse0') || this.input.isDown('Mouse2')) return;
        force = true;
      }
      if ((!this._pending && !(force && this._stale)) || (!force && now - this._lastDraw < (this._wait || REDRAW_MS))) return;
      this._pending = false;
      const live = !force && !!this.drag, keys = Array.from(new Set(this.reindex(live)));
      this._stale = live;
      if (this.props) this.props.follow(live);
      if (!live) this._quiet = 0;
      if (this.patient && !live) this.streaming.refresh(keys); else this.streaming.reload(keys); // over the next frames, or in this one
      this._lastDraw = performance.now();
      this._wait = Math.max(REDRAW_MS, (this._lastDraw - now) * 3); // a heavy model is drawn less often
      this._key = '';
      this.session.tell();
    }

    select(kind, rec, g) {
      if (rec) this.kind = kind;
      this.record = rec;
      this.hot = this.drag = this._press = this.spot = null;
      this.sel = -1;
      this.pivot = g || null;
      this.message = '';
      this._key = '';
      this.session.tell();
    }

    turn(deg) {
      const c = this.record && this.centreOf();
      if (!c || !this.canTurn) return;
      this.change((rec) => {
        // A heading snaps to whole steps from north; an outline has no heading of its own and turns by the step.
        if (this.session.snap && this.shape === 'point') deg = Math.round(((rec.headingDeg || 0) + deg) / Math.abs(deg)) * Math.abs(deg) - (rec.headingDeg || 0);
        this.transform(copy(rec), 0, 0, deg, c);
      });
    }

    nudge(dx, dz) {
      const c = this.record && this.centreOf();
      if (!c) return;
      this.change((rec) => {
        const pts = this.pointsOf(this.kind, rec);
        if (this.hasVertices && this.sel >= 0 && pts[this.sel]) pts[this.sel] = [this.round(pts[this.sel][0] + dx), this.round(pts[this.sel][1] + dz)];
        else {
          this.transform(copy(rec), dx, dz, 0, c);
          this.pivot = [c[0] + dx, c[1] + dz];
        }
      });
    }

    /** Adds a control point at `g`, on the nearest stretch or, for a line, beyond the end it is past. */
    addPoint(g) {
      if (!this.record || !g || !this.hasVertices) return;
      const pts = this.pointsOf(this.kind, this.record);
      let at = -1, bestD = Infinity;
      const n = this.shape === 'polygon' ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        const s = along(g, pts[i], pts[(i + 1) % pts.length]);
        if (s.d < bestD) { bestD = s.d; at = i + 1; }
      }
      if (this.shape === 'line') {
        if (at === 1 && along(g, pts[0], pts[1]).t <= 0) at = 0;
        else if (at === pts.length - 1 && along(g, pts[pts.length - 2], pts[pts.length - 1]).t >= 1) at = pts.length;
      }
      this.change((rec) => { pts.splice(at, 0, [this.round(g[0]), this.round(g[1])]); this.spliced(rec, at, 1); });
      this.sel = at;
    }

    /** Fewest points a line or an outline can have. */
    get least() { return this.shape === 'polygon' ? 3 : 2; }

    /** Removes point `i`; the last ones take the whole with them. May return what there is to say about it. */
    removePoint(i, soon) {
      if (this.pointsOf(this.kind, this.record).length <= this.least) return this.removeRecord();
      this.change((rec) => { this.pointsOf(this.kind, rec).splice(i, 1); this.spliced(rec, i, -1); }, soon);
      this.sel = -1;
      this.hot = null;
    }

    nameOf(kind, rec) {
      const def = Rome.schema.KINDS[kind], given = rec.name || rec.title || rec.label;
      const own = given || (def.title && def.title(rec));
      return given || (own && own !== def.label ? own.charAt(0).toUpperCase() + own.slice(1) : def.label + ' ' + rec.id);
    }

    /** Takes the whole record off the map. */
    removeRecord() {
      const rec = this.record, kind = this.kind;
      if (!rec) return;
      this.note();
      this.plan.removeRecord(kind, rec.id);
      this.select(kind, null);
      this.kind = kind;
      this.changed(kind, rec.id);
      this.message = 'Deleted ' + this.nameOf(kind, rec) + '. Ctrl+Z brings it back.';
      this.redraw(true);
    }

    /** Delete: the point under the pointer or the one clicked last, or else the whole thing. */
    remove() {
      if (this.draft) return this.draftBack();
      if (!this.record) return;
      const i = this.hot && this.hot.type === 'point' ? this.hot.i : this.sel;
      if (this.hasVertices && i >= 0) this.removePoint(i); else this.removeRecord();
    }

    // ---------------------------------------------------------------- drawing a new one

    get drawing() { return !!this.draft; }

    startDraft() {
      if (!this.newNoun) return;
      this._keepDrawn();
      this.select(this.newKind, null);
      this.kind = this.newKind;
      this.draft = { points: [] };
      this.session.tell();
    }

    /** Ends what is being drawn, if the mode keeps it (`ends`) and it has points enough. */
    _keepDrawn() {
      if (!this.ends || !this.draft || this.draft.points.length < this.least) return false;
      this.finishDraft();
      return true;
    }

    /** Lets go of what is half drawn or held: it is kept if it can be, else put away. */
    letGo() { if (!this._keepDrawn()) this.cancel(); }

    /** What is drawn as a line that is not there yet: { points, next, closed }. */
    get sketch() { return this.draft; }

    /** Where a click adds a point: `g`, moved onto what it should join. */
    joined(g) { return [this.round(g[0]), this.round(g[1])]; }

    /** The width drawn along the line being drawn, m; 0 for none. */
    draftWidth() { return 0; }

    /** The same along the picked one. */
    recordWidth() { return 0; }

    draftClick(ray) {
      const pts = this.draft.points, p = this.draft.next;
      if (!p) return;
      const last = pts[pts.length - 1];
      // A second click on the last point (a double click), or on the first of an outline, ends it.
      if (last && (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.3 || this.nearRay(ray, [last]) === 0)) return this.finishDraft();
      if (this.shape === 'polygon' && pts.length >= 3 && this.nearRay(ray, [pts[0]]) === 0) return this.finishDraft();
      pts.push(p);
      if (this.shape === 'point') return this.finishDraft();
      this.session.tell();
    }

    draftBack() {
      if (this.draft.points.length) this.draft.points.pop(); else this.draft = null;
      this.session.tell();
    }

    /** The record of a new one through `points`. */
    make(kind, points) {
      const g = this.geometry(kind), def = Rome.schema.KINDS[kind], given = {};
      // What a record of the kind must have, so that it is shown at once: grade D, else the first choice of each list.
      for (const f of def.fields) if (f.required && f.type === 'select') given[f.key] = f.key === 'grade' ? 'D' : f.options[0];
      return Object.assign({ id: Rome.schema.nextId(kind, this.plan.records(kind)) }, given, copy(def.defaults || {}),
        g.shape === 'none' ? {} : { [g.key]: g.shape === 'point' ? points[0] : points });
    }

    finishDraft() {
      const pts = this.draft.points, need = this.shape === 'none' ? 0 : this.shape === 'point' ? 1 : this.least;
      if (pts.length < need) {
        this.message = 'Click at least ' + need + ' points on the ground first.';
        return this.session.tell();
      }
      this.draft = null;
      const kind = this.kind, rec = this.make(kind, pts);
      this.session.note(this, kind, rec.id, null);
      this.plan.addRecord(kind, rec);
      this.select(kind, rec);
      this.changed();
      this.redraw(true);
    }

    // ---------------------------------------------------------------- dragging

    beginDrag(handle, ray, g) {
      const rec = this.record;
      if (handle.type === 'mid') {
        const m = this.mids()[handle.i];
        this.note();
        this.pointsOf(this.kind, rec).splice(handle.i + 1, 0, m.map((v) => this.round(v)));
        this.spliced(rec, handle.i + 1, 1);
        this.drag = { type: 'point', i: handle.i + 1, before: rec };
        this.sel = handle.i + 1;
        this.drag.start = JSON.parse(this.session.done[this.session.done.length - 1].before);
        return this.changed();
      }
      this.note();
      const start = copy(rec);
      if (handle.type === 'point') {
        this.sel = handle.i;
        this.drag = { type: 'point', i: handle.i, start };
        return;
      }
      const at = this.gizmoAt(ray), c = [at.x, at.z];
      this.drag = { type: handle.type, start, centre: c, now: c, y: at.y, angle: at.angle, shown: at.angle, grab: g ? [g[0] - c[0], g[1] - c[1]] : [0, 0] };
      this.drag.from = this._along(ray);
    }

    /** How far along the dragged arrow the ray passes, or the direction from the middle to it on the ring, radians. */
    _along(ray) {
      const d = this.drag, { o, d: r } = ray;
      if (d.type === 'x' || d.type === 'z') {
        const turn = d.angle + (d.type === 'z' ? Math.PI / 2 : 0), a = [Math.cos(turn), Math.sin(turn)];
        const w = [o[0] - d.centre[0], o[1] - d.y, o[2] - d.centre[1]];
        const ad = a[0] * r[0] + a[1] * r[2], k = 1 - ad * ad;
        if (k < 1e-4) return null;
        return (a[0] * w[0] + a[1] * w[2] - ad * (r[0] * w[0] + r[1] * w[1] + r[2] * w[2])) / k;
      }
      if (d.type === 'ring') {
        if (Math.abs(r[1]) < 0.01) return null;
        const s = (d.y - o[1]) / r[1];
        return s > 0 ? Math.atan2(o[2] + r[2] * s - d.centre[1], o[0] + r[0] * s - d.centre[0]) : null;
      }
      return null;
    }

    dragTo(ray, g) {
      const d = this.drag, snap = this.session.snap !== (this.input.isDown('ControlLeft') || this.input.isDown('ControlRight'));
      const was = JSON.stringify(this.record);
      if (d.type === 'point') {
        if (g) this.pointsOf(this.kind, this.record)[d.i] = [this.round(g[0]), this.round(g[1])];
      } else if (d.type === 'free') {
        if (!g) return;
        const dx = g[0] - d.grab[0] - d.centre[0], dz = g[1] - d.grab[1] - d.centre[1];
        this._move(snap ? this._snapped(dx) : dx, snap ? this._snapped(dz) : dz, snap);
      } else {
        const v = this._along(ray);
        if (v === null) return;
        if (d.from === null) d.from = v;
        let by = v - d.from;
        if (d.type === 'ring') {
          by = (Math.atan2(Math.sin(by), Math.cos(by)) * 180) / Math.PI;
          const head = this.shape === 'point' ? d.start.headingDeg || 0 : 0;
          by = snap ? Math.round((head + by) / 5) * 5 - head : Math.round(by * 10) / 10;
          this.transform(d.start, 0, 0, by, d.centre);
          d.by = by;
          d.shown = d.angle + (by * Math.PI) / 180;
        } else {
          if (Math.abs(by) > RANGE) return;
          if (snap) by = this._snapped(by);
          const turn = d.angle + (d.type === 'z' ? Math.PI / 2 : 0);
          this._move(Math.cos(turn) * by, Math.sin(turn) * by, false);
          d.by = by;
        }
      }
      if (JSON.stringify(this.record) !== was) this.changed();
    }

    _snapped(v) { return Math.round(v / this.step) * this.step; }

    _move(dx, dz, snap) {
      const d = this.drag;
      this.transform(d.start, dx, dz, 0, d.centre);
      const more = snap ? this.meet() : null;
      if (more) this.transform(d.start, (dx += more[0]), (dz += more[1]), 0, d.centre);
      d.now = [d.centre[0] + dx, d.centre[1] + dz];
      this.pivot = d.now;
    }

    /** How much further to move so that the thing meets its neighbour: [dx, dz], or null. Given by the mode. */
    meet() { return null; }

    endDrag(cancel) {
      const d = this.drag;
      if (cancel) {
        for (const k of Object.keys(this.record)) delete this.record[k];
        Object.assign(this.record, d.start);
        if (d.centre) this.pivot = d.centre;
        this.sel = -1;
        this.changed();
      }
      this.drag = null;
      if (d.type === 'point') this.redrawSoon(); else this.redraw(true);
      this.session.tell();
    }

    // ---------------------------------------------------------------- what the panel shows

    /** One line on what to do now. */
    hint() {
      if (this.draft) {
        const n = this.draft.points.length;
        if (this.shape === 'point') return 'Click on the ground to place it. A right click cancels.';
        return n ? 'Click for the next point. Enter or a click on the last point finishes, Delete takes a point back, a right click cancels.'
          : 'Click on the ground where the new ' + this.newNoun + ' starts. A right click cancels.';
      }
      if (this.drag) {
        const by = this.drag.by;
        return (this.drag.type === 'ring' ? 'Turned ' + (by || 0).toFixed(by % 1 ? 1 : 0) + '°. ' : by !== undefined ? 'Moved ' + by.toFixed(by % 1 ? 1 : 0) + ' m. ' : '')
          + 'Release to put it down, a right click puts it back, Ctrl switches snapping for now.';
      }
      if (this.spotText) return this.spotText + (this.spot.p ? '.' : ', dragging moves it.');
      if (!this.record) return 'Click ' + this.noun + ' to pick it' + (this.newNoun ? ', or press N to draw a new ' + this.newNoun : '') + '.';
      return (this.hasVertices ? 'Drag a square to move that point. A right click on the line adds a point, on a square it deletes that point. ' : '') + 'The arrows move the whole' + (this.canTurn ? ', the ring turns it' : '') + '.';
    }

    summary() {
      const r = this.record;
      return r ? this.nameOf(this.kind, r) : '';
    }

    /** The kinds that are marked on the map while the mode is open, if `shown`. */
    shownKinds() { return this.kinds; }

    /** What the ground still needs after an edit, or ''. */
    levelling() { return ''; }

    /** The choices the panel offers for the picked thing, or for the one being drawn: see ui/editpanel.js. */
    controls() { return []; }

    /** Further buttons of the mode in the bar: [{ title, set, off, main, tip }]. */
    actions() { return []; }

    /** Told after a save: `laid` if the server lays out the houses again from what was saved (tools/plots.js). */
    saved() {}

    /** The keys for what is going on now, [[what, key]], shown under the hint; [] for none. */
    help() { return []; }

    /** Further keys of the mode. */
    keys() {}

    // ---------------------------------------------------------------- opening and closing

    enter() {
      this.active = true;
      this.message = '';
      this._key = '';
    }

    /** The editor opens: whoever walks takes off. Returns where they stood, or null if they were flying. */
    takeOff() {
      const [, player, t, v, body] = this.factories.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body']);
      if (player.flying) return null;
      player.flying = true;
      body.grounded = false;
      v.x = v.y = v.z = 0;
      return Object.assign({}, t);
    }

    /** The editor closes: back on foot at `stood`, or on in flight if it is null. */
    land(stood) {
      if (!stood) return;
      const [, player, t, v, body] = this.factories.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body']);
      Object.assign(t, stood, { y: Math.max(stood.y, this.terrain.heightAt(stood.x, stood.z)) }); // the ground may have been raised
      player.flying = false;
      body.grounded = true;
      body.fastFall = false;
      body.wishX = body.wishZ = body.stepOffset = 0;
      v.x = v.y = v.z = 0;
    }

    leave() {
      if (this.drag) this.endDrag(true);
      this._keepDrawn();
      this.draft = null;
      this.redraw(true);
      this.active = false;
      this._drop();
    }

    _drop() {
      const world = this.factories.world;
      if (this._overlay) world.destroy(this._overlay);
      if (this._back) world.destroy(this._back);
      this._back = 0;
      this._backStale = true;
      if (this._gizmoId) world.destroy(this._gizmoId);
      this._overlay = this._gizmoId = 0;
      this._gizmo = null;
    }

    /** Escape: one step back, but never out of the editor. */
    cancel() {
      if (this.drag) this.endDrag(true);
      else if (this.draft) { this.draft = null; this.session.tell(); }
      else if (this.sel >= 0) { this.sel = -1; this._key = ''; }
      else if (this.record) this.select(this.kind, null);
    }

    // ---------------------------------------------------------------- frame

    update(dt, world) {
      const input = this.input, s = this.session;
      if (!this.active) return;
      const ray = this.render.aim(input.pointerPx());
      const view = world.first(['PlayerControlled', 'Transform', 'CameraTarget', 'Body']), at = view && view[2];
      this._eye = at && { x: at.x, y: at.y + view[3].eyeHeight, z: at.z };
      if (input.pointing) {
        const looking = !input.locked && input.isDown('Mouse2');
        const g = looking ? this.cursor : this.ground(ray);
        this.cursor = g;
        if (input.wheel && view) this._dolly(view, ray, g);
        this._commands(ray, g, view && view[2].yaw);
        if (!this.active) return;
        if (view) this._rightClick(ray, view[2]);
        this.spot = looking ? null : this.pointUnder(ray, g);
        if (!looking) {
          if (s.picker && s.picker(this, ray, g)) return;
          this._mouse(ray, g);
        }
        this.redraw(false);
      }
      this._markers(ray);
    }

    /** Something is half drawn or held, which a right click puts away. */
    get holding() { return !!(this.draft || this.drag); }

    /** The right button looks round; pressed and let go on the spot it adds or deletes a point of the picked line, or cancels. */
    _rightClick(ray, t) {
      const input = this.input, r = this._right;
      if (input.wasPressed('Mouse2')) this._right = { releases: input.releases, px: ray.px, spot: this.pointUnder(ray, this.ground(ray)), of: this.record, at: [t.x, t.y, t.z], yaw: t.yaw, pitch: t.pitch };
      else if (r && !input.isDown('Mouse2')) {
        this._right = null;
        const still = Math.hypot(ray.px[0] - r.px[0], ray.px[1] - r.px[1]) <= START && Math.hypot(t.yaw - r.yaw, t.pitch - r.pitch) < 0.02
          && Math.hypot(t.x - r.at[0], t.y - r.at[1], t.z - r.at[2]) < 0.5;
        if (!still || r.releases !== input.releases) return;
        if (r.spot && r.of === this.record && !this.draft && !this.drag) this.clickPoint(r.spot);
        else if (this.holding) this.letGo();
      }
    }

    /** The wheel: nearer to what the pointer is on, or away from it. */
    _dolly([, player, t, , body], ray, g) {
      const d = g ? Math.hypot(g[0] - ray.o[0], this.terrain.heightAt(g[0], g[1]) - ray.o[1], g[1] - ray.o[2]) : 100;
      const by = Math.max(-80, Math.min(80, this.input.wheel * Math.max(1.5, d * 0.12)));
      this.flight.fly(1, player, body, t, { x: ray.d[0] * by, y: ray.d[1] * by, z: ray.d[2] * by }); // stopped by buildings as all flight is
    }

    _commands(ray, g, yaw) {
      const input = this.input, s = this.session, K = Rome.keys, hit = (...codes) => codes.some((c) => input.wasPressed(c)), key = (name) => K.pressed(input, name);
      if (hit('Escape')) this.cancel();
      if (hit('Ctrl+KeyS') && s.onSave) s.onSave();
      if (this.drag) return;
      const tab = s.modes.findIndex((m, i) => hit('Digit' + (i + 1)));
      if (tab >= 0 && s.modes[tab] !== this) return s.open(s.modes[tab]);
      if (hit('Ctrl+KeyZ', ...K.codes('edit.undo'))) { if (this.draft) this.draftBack(); else s.undo(); return; }
      if (hit('Ctrl+Shift+KeyZ', 'Ctrl+KeyY')) return this.draft ? undefined : s.redo();
      if (key('edit.snap') && !this.plain) { s.snap = !s.snap; s.tell(); }
      if (key('edit.new')) this.startDraft();
      if (hit('Delete')) this.remove();
      this.keys(input);
      if (this.draft) {
        if (hit('Enter', 'NumpadEnter')) this.finishDraft();
        return;
      }
      if (!this.record || this.plain) return;
      if (key('edit.point')) this.addPoint(g);
      if (key('edit.left')) this.turn(s.snap ? -5 : -1);
      if (key('edit.right')) this.turn(s.snap ? 5 : 1);
      const step = s.snap ? this.step : this.step / 4;
      // The arrows nudge by the view: up is away from the person.
      const [ax, az] = [Math.round(Math.sin(yaw || 0)), -Math.round(Math.cos(yaw || 0))];
      const [ux, uz] = ax && az ? [0, az] : [ax, az];
      for (const [code, dx, dz] of [['ArrowUp', ux, uz], ['ArrowDown', -ux, -uz], ['ArrowRight', -uz, ux], ['ArrowLeft', uz, -ux]]) {
        if (hit(code)) this.nudge(dx * step, dz * step);
      }
    }

    _mouse(ray, g) {
      const input = this.input, click = input.wasPressed('Mouse0');
      if (this.drag) {
        if (input.isDown('Mouse0')) this.dragTo(ray, g); else this.endDrag(false);
        return;
      }
      if (this.draft) {
        this.draft.next = g ? this.joined(g) : null;
        if (click) this.draftClick(ray);
        return;
      }
      if (this._press) {
        // Pressed on the picked thing itself: it follows once the pointer has really moved.
        const p = this._press;
        if (!input.isDown('Mouse0')) this._press = null;
        else if (g && (input.locked ? Math.hypot(g[0] - p.g[0], g[1] - p.g[1]) > 1 : Math.hypot(ray.px[0] - p.px[0], ray.px[1] - p.px[1]) > START)) {
          this._press = null;
          this.beginDrag({ type: 'free' }, ray, p.g);
        }
        return;
      }
      this.hot = this.handleAt(ray);
      if (!click) return;
      if (this.hot) return this.beginDrag(this.hot, ray, g);
      const found = this.pick(ray, g);
      if (!found) { if (this.record) this.select(this.kind, null); return; }
      if (found[1] === this.record) {
        // A line is only moved by its handles: a near miss of one must not shift the whole street.
        if ((this.shape === 'point' || this.bodyDrag) && g) this._press = { g, px: ray.px };
        this.sel = -1;
      } else this.select(found[0], found[1], g);
    }

    /** Further places on the picked thing that can be taken hold of: [{ p: [x, z], on: it is picked or pointed at, plus: something is added there }]. */
    marked() { return []; }

    /** Whether the marks of all records may be drawn again now: they are many, so not while something is dragged. */
    _marksDue() { return !this.drag; }

    /** The markers: built again only when something they show has changed. The arrows follow the camera. */
    _markers(ray) {
      const rec = this.record, d = this.sketch, h = this.hot, g = this.cursor;
      const pts = rec ? this.pointsOf(this.kind, rec) : [];
      const at = d && d.next ? d.next : g, adds = this.spot && this.spot.p, fine = d ? 10 : 2, marked = rec ? this.marked() : [], width = rec ? this.recordWidth() : 0; // what is drawn keeps up with the pointer
      const key = [rec ? this.kind + rec.id : '', h ? h.type + h.i : '', this.sel, at ? Math.round(at[0] * fine) + ',' + Math.round(at[1] * fine) : '',
        JSON.stringify(pts), rec ? rec.headingDeg : '', d ? d.points.length + ',' + this.draftWidth() + ',' + !!d.next : '', adds ? adds.join() : '', marked.length ? JSON.stringify(marked) : '', width].join('|');
      const factories = this.factories;
      if (key !== this._key) {
        this._key = key;
        if (this._overlay) factories.world.destroy(this._overlay);
        this._overlay = factories.editOverlay(Rome.roadHandles.build(this.terrain, {
          record: rec, kind: this.kind, points: pts, closed: this.shape === 'polygon', straight: this.straight(this.kind), vertices: this.hasVertices, mids: this.mids(),
          hot: this.drag && this.drag.type === 'point' ? this.drag.i : h && h.type === 'point' ? h.i : -1, hotMid: h && h.type === 'mid' ? h.i : -1, sel: this.sel, marked, width,
          draft: d && { points: d.points, next: d.next, closed: d.closed === undefined ? this.shape === 'polygon' : d.closed, straight: this.straight(this.kind), width: this.draftWidth() },
          cursor: adds ? null : at, adds,
        }));
      }
      if (this.shown && this._backStale && this._marksDue()) {
        this._backStale = false;
        if (this._back) factories.world.destroy(this._back);
        const all = this.shownKinds().flatMap((kind) => this.plan.records(kind).map((r) => ({ points: this.pointsOf(kind, r), closed: this.geometry(kind).shape === 'polygon', straight: this.straight(kind) })));
        this._back = factories.editOverlay(Rome.roadHandles.marks(this.terrain, all));
      }
      if (!this._gizmo) {
        this._gizmo = Rome.gizmo.create();
        this._gizmoId = factories.editOverlay(this._gizmo.group);
      }
      this._gizmo.place(this.gizmoAt(ray), this.drag ? this.drag.type : h && h.type);
    }
  }

  /** Distance from point `g` to segment a-b, and where along it (t, not limited to the segment). */
  function along(g, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = ((g[0] - a[0]) * dx + (g[1] - a[1]) * dz) / (dx * dx + dz * dz || 1);
    const c = Math.max(0, Math.min(1, t));
    return { d: Math.hypot(a[0] + dx * c - g[0], a[1] + dz * c - g[1]), t };
  }

  /** On which stretch of `pts` place `at` of their curve lies, one every `step` m (Rome.roadnet.curve). */
  function stretchOf(pts, at, step) {
    let i = 0, n = 0;
    for (; i < pts.length - 2; i++) {
      n += Math.max(1, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / step));
      if (at < n) break;
    }
    return i;
  }

  /** The point of polyline `path` nearest `g`: { p, d, at }, `at` the stretch it lies on. */
  function nearestOnPath(g, path) {
    let best = { p: path[0], d: Infinity, at: 0 };
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1], s = along(g, a, b), t = Math.max(0, Math.min(1, s.t));
      if (s.d < best.d) best = { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d: s.d, at: i };
    }
    return best;
  }

  Rome.EditSession = EditSession;
  Rome.systems.EditModeSystem = EditModeSystem;
  Rome.editPath = { along, nearestOnPath, stretchOf };
})(window.Rome);
