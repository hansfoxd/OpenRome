/**
 * Areas: the edit mode of the `neighbourhoods` records, the outlines that
 * ordinary housing is laid out in (ecs/systems/editsession.js has what all modes share). All outlines are shown; click
 * inside one to pick it, drag its corners, and choose what is built there and how well it is kept.
 *
 * Areas lie edge to edge, so a corner that several share moves in all of them, and goes from all of them (geo/outlines.js); with
 * `alone` only the picked one changes. An area can be cut in two (`startCut`: from one side of its outline to another, with
 * bends on the way) and made one with a neighbour (`startJoin`).
 *
 * `mapping` is the areas mode of the full editor (ui/workspace.js, ui/areaboard.js): clicks pick areas alone, and the city is
 * coloured by what is built in each (world/areatint.js). The simple builder has the colours whenever this tab is open.
 *
 * A change shows in the outline and the card at once; the houses wait for "Rebuild houses", so that many small changes
 * cost nothing. Areas that wait are tinted. An area waits for as long as its record differs from what its houses were laid
 * out from, so undoing a change takes it off the list. Rebuilding lays out those areas alone (CityPlan.reindexZones), a step
 * a frame, and their neighbours keep their houses. It can always be asked for: it also looks round all other areas and lays out
 * those in which a road, a square, a building or a monument has changed, and it touches no record, saved or not. Saving does not need it: tools/plots.js lays out what was saved.
 * Where two areas overlap the later one wins, so a small area drawn over a few houses changes just those.
 */
(function (Rome) {
  'use strict';

  const TITLES = {
    density: { auto: 'As the region', dense: 'Dense', ordinary: 'Ordinary', sparse: 'Sparse', outskirts: 'Outskirts', patrician: 'Great houses', industrial: 'Industry', central: 'City centre', monumental: 'Monumental' },
    quality: { auto: 'As the region', shabby: 'Shabby', mixed: 'Mixed', 'well kept': 'Well kept' },
    mix: { auto: 'Any', tenements: 'More tenements', houses: 'More houses', trades: 'More workshops' },
    lanes: { auto: 'As the density', straight: 'Straight', slight: 'Slightly crooked', crooked: 'Crooked', none: 'None' },
    character: Object.keys(Rome.quarters.CHARACTERS).reduce((t, k) => { t[k] = Rome.quarters.CHARACTERS[k].title; return t; }, { auto: 'As what is built' }),
  };
  const LAID = ['polygon', 'seed', 'quality', 'mix', 'storeysMax', 'lanes', 'density', 'trade', 'character']; // the outline first
  const STEP_MS = 6;
  const START = 4; // px the pointer moves before a corner goes with it
  const REACH = 14; // px from a corner or an edge that a point is brought onto it
  const LIVE_MS = 120; // between two drawings of the colours and the outlines while a corner is dragged
  const LOW = 150; // m above the ground: from there on the place under the pointer counts as the one in view
  const HIGH = 420, STEEP = 1.2; // m above it from where the areas are looked at, and how far down, radians
  const TILE = 64; // m, as world/roadhandles.js draws them

  /** A layer of 1 m cells for `Rome.roadHandles.zones`, filled from outlines. */
  class Cells {
    constructor() { this.tiles = new Map(); this.rev = 0; }

    fill(rings) {
      const now = new Map();
      for (const ring of rings) {
        const zs = ring.map((p) => p[1]);
        for (let z = Math.floor(Math.min(...zs)); z < Math.max(...zs); z++) {
          const cuts = [];
          ring.forEach((p, i) => {
            const q = ring[(i + 1) % ring.length];
            if ((p[1] > z + 0.5) !== (q[1] > z + 0.5)) cuts.push(p[0] + ((q[0] - p[0]) * (z + 0.5 - p[1])) / (q[1] - p[1]));
          });
          cuts.sort((a, b) => a - b);
          for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.ceil(cuts[k] - 0.5); x + 0.5 < cuts[k + 1]; x++) {
            const col = Math.floor(x / TILE), row = Math.floor(z / TILE), key = col + ',' + row;
            let t = now.get(key);
            if (!t) now.set(key, (t = { col, row, cells: new Uint8Array(TILE * TILE), rev: 0 }));
            t.cells[(z - row * TILE) * TILE + x - col * TILE] = 1;
          }
        }
      }
      for (const [key, was] of this.tiles) if (!now.has(key)) now.set(key, { col: was.col, row: was.row, cells: new Uint8Array(TILE * TILE), rev: 0 }); // empty: its marks go
      this.rev++;
      for (const t of now.values()) t.rev = this.rev;
      this.tiles = now;
    }
  }

  const title = (v) => v.charAt(0).toUpperCase() + v.slice(1);

  class AreaEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'AreaEdit', title: 'Areas', noun: 'inside an area', newNoun: 'area', kinds: ['neighbourhoods'], shown: true });
      this.waiting = new Set(); // ids of the areas whose houses are not those of the record
      this.built = new Map(this.plan.records('neighbourhoods').map((r) => [r.id, this._laidFrom(r.id)])); // what they were last laid out from
      this._work = null; // the rebuilding that is going on
      this._base = false; // the houses were saved and are to be the base of the next layout
      this._late = new Cells(); // the ground of the areas that wait
      this._marked = true;
      this._tint = null;
      this.mapping = false; // the areas mode of the full editor
      this.alone = false; // neighbours stay where they are when an edge they share is changed
      this.cut = null; // the line that is to part the picked area: { points, next, edge }
      this.joining = false; // the next click picks the neighbour that the picked one is made one with
      this._over = null; // that neighbour, under the pointer
      this._sheet = null; // the colours
      this._shapes = 0; // goes up with every change of a record
      this._painted = '';
      this._paintedAt = this._markedAt = 0;
    }

    /** Goes up with every change of an area; and where the camera is: for the names (ui/areaboard.js). */
    get shapes() { return this._shapes; }
    get eye() { return this._eye; }

    /** The colours are shown. */
    get mapped() { return this.active && (this.mapping || !this.session.picker); }

    setMapping(on) {
      if (this.mapping === on) return;
      this.mapping = on;
      this._stop();
      this.session.tell();
    }

    /** Looks down from high up, the same way round, on the picked area, or on the place that is in view. Only when asked for: the mode itself leaves the view as it is. */
    above() {
      const view = this.factories.world.first(['PlayerControlled', 'Transform', 'CameraTarget', 'Body']), r = this.record;
      if (!view) return;
      const [, , t, eye, body] = view;
      let c = [t.x + Math.sin(t.yaw) * 60, t.z - Math.cos(t.yaw) * 60], high = HIGH;
      if (r) {
        c = Rome.outlines.middle(r.polygon);
        high = Math.max(260, Math.min(900, Math.max(...r.polygon.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) * 1.7));
      } else if (t.y - this.terrain.heightAt(t.x, t.z) >= LOW && this.cursor) c = this.cursor;
      const back = high / Math.tan(STEEP);
      t.x = c[0] - Math.sin(t.yaw) * back;
      t.z = c[1] + Math.cos(t.yaw) * back;
      t.y = this.terrain.heightAt(c[0], c[1]) + high - eye.eyeHeight;
      t.pitch = -STEEP;
      body.adrift = true; // it may have been inside a building
    }

    /** The kinds of area for the legend: [[density, title, how many]]. */
    get legend() {
      const n = {};
      for (const r of this.plan.records('neighbourhoods')) n[r.density || 'auto'] = (n[r.density || 'auto'] || 0) + 1;
      return Object.keys(TITLES.density).filter((k) => k !== 'auto' || n.auto).map((k) => [k, TITLES.density[k], n[k] || 0]);
    }

    pick(ray, g) {
      let best = null;
      for (const rec of g ? this.plan.records('neighbourhoods') : []) {
        if (Array.isArray(rec.polygon) && rec.polygon.length > 2 && Rome.geom.pointInRing(g[0], g[1], rec.polygon) && (!best || rec.id > best.id)) best = rec;
      }
      return best ? ['neighbourhoods', best] : null;
    }

    // ---------------------------------------------------------------- houses that wait

    /** What the houses of an area follow from; '' for an area that is not there. */
    _laidFrom(id) {
      const rec = this.plan.get('neighbourhoods', id);
      return rec ? JSON.stringify(LAID.map((k) => rec[k])) : '';
    }

    _look(id) {
      const now = this._laidFrom(id);
      if (now === (this.built.get(id) || '')) this.waiting.delete(id); else this.waiting.add(id);
      this._marked = false;
    }

    changed(kind, id) {
      super.changed(kind, id);
      this._look(id || this.record.id);
      this._shapes++;
    }

    // ---------------------------------------------------------------- outlines that share their edges

    get _all() { return this.plan.records('neighbourhoods').filter((r) => Array.isArray(r.polygon) && r.polygon.length > 2); }

    /** What a corner that is changed takes along: the records, the picked one among them, and their outlines. */
    _shared() {
      const all = this.alone ? [this.record] : this._all;
      return { all, rings: all.map((r) => r.polygon), own: all.indexOf(this.record) };
    }

    /** Gives the areas `held` (of Rome.outlines.meet) their new outlines, as one step of undo with the picked area first. */
    _put(all, held) {
      const mine = all.indexOf(this.record), list = held.slice().sort((a, b) => (b.k === mine) - (a.k === mine));
      this.session.together(() => {
        for (const h of list) {
          const r = all[h.k];
          this.session.note(this, 'neighbourhoods', r.id, JSON.stringify(r));
          r.polygon = h.ring;
          this.changed('neighbourhoods', r.id);
        }
      });
    }

    get _reach() {
      const c = this.cursor, e = this._eye;
      return c && e ? Math.max(1, this.render.metresPerPixel(Math.hypot(c[0] - e.x, this.terrain.heightAt(c[0], c[1]) - e.y, c[1] - e.z)) * REACH) : 1;
    }

    /** A point goes onto a corner or an edge of another area that is near, so that no gap is left between them. `but`: areas that do not count. */
    joined(g, but) {
      const p = super.joined(g), keep = this.input.isDown('ControlLeft') || this.input.isDown('ControlRight');
      if (this.session.snap === keep) return p;
      const reach = this._reach, rings = this._all.filter((r) => !but || !but.includes(r)).map((r) => r.polygon);
      let best = reach, at = null;
      for (const ring of rings) for (const q of ring) { const d = Math.hypot(q[0] - g[0], q[1] - g[1]); if (d < best) { best = d; at = q; } }
      if (at) return at.slice();
      for (const ring of rings) { const n = Rome.outlines.nearest(ring, g); if (n.d < best) { best = n.d; at = n.p; } }
      return at || p;
    }

    /** Nothing of an area is moved as a whole: it has neighbours. */
    gizmoAt() { return null; }
    get canTurn() { return false; }

    handleAt(ray) { return this.cutting ? null : super.handleAt(ray); }
    pointUnder(ray, g) { return this.cutting ? null : super.pointUnder(ray, g); }

    beginDrag(handle, ray) {
      const mid = handle.type === 'mid', p = mid ? this.mids()[handle.i].map((v) => this.round(v)) : this.record.polygon[handle.i].slice();
      this.sel = mid ? -1 : handle.i;
      this.drag = { type: 'point', i: this.sel, at: handle.i, mid, p, px: ray.px, held: null };
    }

    dragTo(ray, g) {
      const d = this.drag;
      if (!g || (!d.held && Math.hypot(ray.px[0] - d.px[0], ray.px[1] - d.px[1]) < START)) return;
      if (!d.held) {
        const s = this._shared();
        if (d.mid) s.rings[s.own] = s.rings[s.own].slice(0, d.at + 1).concat([d.p], s.rings[s.own].slice(d.at + 1));
        const held = Rome.outlines.meet(s.rings, d.p);
        d.starts = held.map((h) => [s.all[h.k], JSON.stringify(s.all[h.k])]);
        this._put(s.all, held);
        d.held = held.map((h) => ({ rec: s.all[h.k], i: h.i }));
        this.sel = d.i = d.held.find((h) => h.rec === this.record).i;
      }
      const to = this.joined(g, d.held.map((h) => h.rec)), was = this.record.polygon[d.i];
      if (to[0] === was[0] && to[1] === was[1]) return;
      for (const h of d.held) { h.rec.polygon[h.i] = to.slice(); this.changed('neighbourhoods', h.rec.id); }
    }

    endDrag(cancel) {
      const d = this.drag;
      this.drag = null;
      if (d.held) {
        const at = this.record.polygon[d.i], rings = d.held.map((h) => Rome.outlines.tidy(h.rec.polygon)), gone = rings.some((r) => r.length < 3 || Rome.outlines.area(r) < 1);
        const back = cancel || gone || rings.some((r) => Rome.geom.selfIntersects(r));
        d.held.forEach((h, k) => { h.rec.polygon = back ? JSON.parse(d.starts.find((s) => s[0] === h.rec)[1]).polygon : rings[k]; this.changed('neighbourhoods', h.rec.id); });
        this.message = back && !cancel ? 'There the outline would cross itself, so the corner went back.' : '';
        this.sel = back ? -1 : this.record.polygon.findIndex((p) => Rome.outlines.same(p, at));
      }
      this.redraw(true);
      this.session.tell();
    }

    nudge(dx, dz) {
      const p = this.sel >= 0 && this.record.polygon[this.sel];
      if (!p) return;
      const s = this._shared(), held = Rome.outlines.meet(s.rings, p), to = [this.round(p[0] + dx), this.round(p[1] + dz)];
      for (const h of held) h.ring[h.i] = to.slice();
      if (held.some((h) => Rome.geom.selfIntersects(h.ring))) return;
      this._put(s.all, held);
      this.sel = held.find((h) => h.k === s.own).i;
      this.redraw(true);
    }

    removePoint(i) {
      const s = this._shared(), held = this.record.polygon.length > 3 && Rome.outlines.drop(s.rings, s.own, i);
      this.sel = -1;
      this.hot = null;
      if (!held || held.some((h) => Rome.geom.selfIntersects(h.ring))) return this._say('Without that corner nothing sound would be left of an area. Move it instead.');
      this._put(s.all, held);
      this.redraw(true);
      return '';
    }

    _say(text) {
      this.message = text;
      this.session.tell();
      return text;
    }

    removeRecord() {
      super.removeRecord();
      this.message += ' No houses are built there now; Join gives the ground of an area to its neighbour instead.';
      this.session.tell();
    }

    // ---------------------------------------------------------------- cutting in two, and joining

    /** The next clicks are not for picking. */
    get cutting() { return !!this.cut || this.joining; }
    get holding() { return super.holding || this.cutting; }

    startCut() {
      if (!this.record) return this._say('Click the area that is to be split first.');
      this._stop();
      this.sel = -1;
      this.cut = { points: [], next: null, closed: false };
      this._say('');
    }

    startJoin() {
      if (!this.record) return this._say('Click one of the two areas first.');
      this._stop();
      this.sel = -1;
      this.joining = true;
      this._say('');
    }

    /** Puts away what is half done. */
    _stop() {
      this.cut = this._over = null;
      this.joining = false;
      this._key = '';
    }

    startDraft() {
      this._stop();
      super.startDraft();
    }

    select(kind, rec, g) {
      this._stop();
      super.select(kind, rec, g);
    }

    leave() {
      this._stop();
      this.mapping = false;
      super.leave();
    }

    cancel() {
      if (!this.cutting) return super.cancel();
      this._stop();
      this.session.tell();
    }

    get sketch() {
      if (this.joining) return this._over && { points: this._over.polygon, next: null, closed: true };
      return this.cut || super.sketch;
    }

    _mouse(ray, g) {
      if (!this.cutting) return super._mouse(ray, g);
      const click = this.input.wasPressed('Mouse0');
      this.hot = null;
      if (this.joining) {
        const found = this.pick(ray, g), was = this._over;
        this._over = found && found[1] !== this.record ? found[1] : null;
        if (was !== this._over) this._key = '';
        if (click && this._over) this._join(this._over);
        return;
      }
      const c = this.cut, ring = this.record.polygon;
      if (!g) { c.next = null; return; }
      const near = Rome.outlines.nearest(ring, g), reach = this._reach, inside = Rome.geom.pointInRing(g[0], g[1], ring);
      const corner = ring.find((p) => Math.hypot(p[0] - g[0], p[1] - g[1]) < reach);
      c.edge = !c.points.length || !inside || near.d < reach;
      c.next = !c.edge ? super.joined(g) : corner ? corner.slice() : near.p;
      if (!click) return;
      c.points.push(c.next);
      if (c.edge && c.points.length > 1) this._cut(c.points); else this.session.tell();
    }

    _cut(path) {
      const rec = this.record, parts = Rome.outlines.cut(rec.polygon, path);
      if (!parts) {
        this.cut.points.pop();
        return this._say('That line leaves the area, or cuts off too little. End it at another place of the outline; clicks inside make bends.');
      }
      const made = Object.assign(JSON.parse(JSON.stringify(rec)), { id: Rome.schema.nextId('neighbourhoods', this.plan.records('neighbourhoods')), title: this.nameOf('neighbourhoods', rec) + ', other part', polygon: parts[1] });
      this._stop();
      this.session.together(() => {
        this.note();
        rec.polygon = parts[0];
        this.changed('neighbourhoods', rec.id);
        this.session.note(this, 'neighbourhoods', made.id, null);
        this.plan.addRecord('neighbourhoods', made);
        this.changed('neighbourhoods', made.id);
      });
      this.select('neighbourhoods', made);
      this.message = 'Split in two. The new part has the same settings; give it a name and choose what is built there.';
      this.redraw(true);
    }

    _join(other) {
      const rec = this.record, ring = Rome.outlines.join(rec.polygon, other.polygon), name = this.nameOf('neighbourhoods', other);
      if (ring === 'apart') return this._say(name + ' does not touch it along an edge, so the two cannot be joined.');
      if (ring === 'round') return this._say('Joined with ' + name + ' it would close in other ground. Join it with the area in between first.');
      this._stop();
      this.session.together(() => {
        this.note();
        rec.polygon = ring;
        this.changed('neighbourhoods', rec.id);
        this.session.note(this, 'neighbourhoods', other.id, JSON.stringify(other));
        this.plan.removeRecord('neighbourhoods', other.id);
        this.changed('neighbourhoods', other.id);
      });
      this.message = 'Joined with ' + name + '. It is built like ' + this.nameOf('neighbourhoods', rec) + ' now.';
      this.redraw(true);
    }

    // ---------------------------------------------------------------- the colours

    _marksDue() {
      const now = performance.now();
      if (this.drag && now - this._markedAt < LIVE_MS) return false;
      this._markedAt = now;
      return true;
    }

    _colour() {
      const on = this.mapped, now = performance.now();
      if (!this._sheet) {
        if (!on) return;
        this._sheet = new Rome.AreaTint(this.terrain);
        this.factories.editOverlay(this._sheet.group);
      }
      this._sheet.group.visible = on;
      const key = this._shapes + ',' + (this.record ? this.record.id : '') + ',' + this.terrain.rev;
      if (!on || key === this._painted || (this.drag && now - this._paintedAt < LIVE_MS)) return;
      this._painted = key;
      this._paintedAt = now;
      this._sheet.paint(this._all.sort((a, b) => (a.id < b.id ? -1 : 1)), this.record);
    }

    // ---------------------------------------------------------------- laying out again

    /** Lays out the houses of the areas that wait, a step a frame, and then has the squares they stand in drawn again. */
    rebuild() {
      const open = this.session.active, why = this._cannot;
      if (this._work) return;
      if (why) return this._tellOpen(why);
      if (open && !open.drag) open.redraw(true); // a road that was changed just now counts too
      const ids = Array.from(this.waiting);
      this._work = { steps: this.plan.reindexZones(ids), from: ids.map((id) => [id, this._laidFrom(id)]), seen: 0, at: '', all: this.plan.records('neighbourhoods').length, drawn: 0 };
      this._tellOpen('');
    }

    /** Why there are no houses to build here, or ''. */
    get _cannot() {
      const blocks = (this.plan.derivedSources || {}).blocks;
      return blocks && blocks.results ? '' : 'There are no houses to rebuild: the city was opened without its housing. Settings can bring it back.';
    }

    /** Says `text` in whatever tool is open, as the button is there in all of them. */
    _tellOpen(text) {
      (this.session.active || this).message = text;
      this.session.tell();
    }

    /** How far the rebuilding is, 0 to 1: the layout is the first half, the drawing the second. */
    get _part() {
      const w = this._work;
      return w.steps ? (w.seen / Math.max(1, w.all)) * 0.5 : 1 - (this.streaming.stale.size / Math.max(1, w.drawn)) * 0.5;
    }

    _step() {
      const w = this._work;
      if (!w.steps) {
        if (this.streaming.stale.size) return;
        this._work = null;
        return this._tellOpen(this.waiting.size ? '' : w.drawn ? 'The houses are up to date.' : 'The houses already fit the roads, squares and buildings round them, so nothing was rebuilt.');
      }
      // Areas that stay as they are pass in a moment; one that is laid out takes the rest of the frame.
      const t = performance.now();
      let r;
      do {
        r = w.steps.next();
        if (r.value !== w.at) w.seen++;
        w.at = r.value;
      } while (!r.done && performance.now() - t < STEP_MS);
      if (!r.done) return;
      w.steps = null;
      for (const [id, from] of w.from) {
        if (from) this.built.set(id, from); else this.built.delete(id);
        this._look(id); // it may have been changed again meanwhile
      }
      this.streaming.refresh(r.value);
      w.drawn = this.streaming.stale.size;
      this._keepBase();
      this.session.tell();
    }

    saved(laid) {
      if (!laid || this.plan.limit) return; // a quarter at the edge of a part of the city lacks its neighbours
      this._base = true;
      this._keepBase();
    }

    /**
     * The server has laid the houses out from what was saved and goes on from those (tools/plots.js), so the game does too:
     * else the two would part after several saves. Waits until the houses here are those of the records.
     */
    _keepBase() {
      const plots = Rome.data.get('plots'), blocks = (this.plan.derivedSources || {}).blocks;
      if (!this._base || this.waiting.size || (this._work && this._work.steps) || !plots || !blocks) return;
      this._base = false;
      for (const res of blocks.results) if (res.zones && res.zones[0] && res.saved !== 'all' && res.saved !== 'fixed') plots[res.zones[0].id] = Rome.plots.pack(res.zones[0], res);
    }

    update(dt, world) {
      if (this._work) this._step(); // also with the editor closed
      super.update(dt, world);
      this._colour();
      this._marks();
    }

    /** The areas that wait are tinted: where they were laid out last and where they are now. */
    _marks() {
      const open = !!this.session.active;
      if (!this._tint) {
        if (!open || !this.waiting.size) return;
        this._tint = Rome.roadHandles.zones(this.terrain, this._late, Rome.palette.roadLine);
        this.factories.editOverlay(this._tint.group);
      }
      this._tint.group.visible = open;
      if (!open) return;
      if (!this._marked && !this.drag) {
        this._marked = true;
        const rings = [];
        for (const id of this.waiting) {
          for (const from of [this.built.get(id), this._laidFrom(id)]) { const ring = from && JSON.parse(from)[0]; if (ring && ring.length > 2) rings.push(ring); }
        }
        this._late.fill(rings);
      }
      this._tint.sync(this.active ? 1 : 0.5);
    }

    actions() {
      return [{ title: 'Split', set: () => this.startCut(), off: !this.record, tip: 'Cuts the picked area in two.' }, { title: 'Join', set: () => this.startJoin(), off: !this.record, tip: 'Makes the picked area one with a neighbour.' },
        this.rebuilding()];
    }

    /** The button that builds the houses anew; `part`: how far it is, 0 to 1, while it does. */
    rebuilding() {
      const n = this.waiting.size;
      const what = 'Fits the houses to the areas, roads, squares and buildings that were changed; the old ones stand until then. You can go on working meanwhile, and unsaved changes stay.';
      return { title: this._work ? 'Rebuilding…' : 'Rebuild houses' + (n > 1 ? ' (' + n + ' areas)' : ''), set: () => this.rebuild(), off: !!this._work || !!this._cannot, main: n > 0, part: this._work ? this._part : null,
        tip: this._work ? 'The houses are being rebuilt. You can go on working.' : this._cannot || what };
    }

    /** Fields left blank stand for `auto`. */
    _set(key, v) {
      this.change((rec) => { if (v === undefined) delete rec[key]; else rec[key] = v; });
    }

    controls() {
      const r = this.record, n = this.waiting.size;
      const note = n && !this._work ? [{ note: (n === 1 ? 'The houses of 1 area are' : 'The houses of ' + n + ' areas are') + ' out of date (yellow). Rebuild houses brings them up to date.' }] : [];
      if (!r) return note;
      const fields = Rome.schema.KINDS.neighbourhoods.fields;
      const choice = (label, key) => {
        const names = TITLES[key] || {};
        return { label, options: fields.find((f) => f.key === key).options.map((v) => [v, names[v] || title(v)]), value: r[key] || (key === 'trade' ? 'general' : 'auto'), set: (v) => this._set(key, v) };
      };
      const list = note.concat(Object.assign(choice('What is built here', 'density'), { colour: Rome.areaColour }));
      if (r.density === 'industrial') list.push(choice('Trade', 'trade'));
      list.push(choice('State of repair', 'quality'), choice('Kind of buildings', 'mix'), choice('Lanes between the houses', 'lanes'), choice('Trades and people', 'character'),
        { label: 'Most floors', step: 1, value: r.storeysMax || 5, set: (v) => this._set('storeysMax', v >= 5 ? undefined : Math.max(1, v)) },
        { label: 'Same settings, other houses', button: 'Lay out differently', set: () => this._set('seed', (r.seed || 0) + 1) },
        { label: 'Edges it shares', options: [[0, 'Neighbours follow'], [1, 'Only this area']], value: this.alone ? 1 : 0, set: (v) => { this.alone = !!v; this.session.tell(); } });
      return list;
    }

    hint() {
      const w = this._work;
      if (w) return (w.steps ? 'Laying out the houses: ' : 'Building the new houses: ') + Math.floor(this._part * 100) + '% done…';
      if (this.joining) return this._over ? 'Click to join it with ' + this.nameOf('neighbourhoods', this._over) + '.' : 'Click the neighbour that is to become part of ' + this.nameOf('neighbourhoods', this.record) + '. A right click cancels.';
      if (this.cut) return this.cut.points.length ? 'Click the other side of the outline to split it there, or inside for a bend. A right click cancels.' : 'Click on the outline where the split begins. A right click cancels.';
      if (this.draft) return super.hint() + (this.draft.points.length ? '' : ' Corners near another area are brought onto it.');
      if (!this.record && !this.drag) return 'Click an area to pick it, or draw a new one.';
      if (this.record && !this.drag && !this.spotText) return 'Drag a square to move a corner' + (this.alone ? '' : '; neighbours that share it follow') + '. A right click on the outline adds a corner, on a corner it deletes that. The settings are in the card on the left.';
      return super.hint();
    }
  }

  Rome.systems.AreaEditSystem = AreaEditSystem;
})(window.Rome);
