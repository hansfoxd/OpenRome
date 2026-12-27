/**
 * Fences: the edit mode of the fences, railings, walls and hedges that are drawn as one line (ecs/systems/editsession.js has what
 * all modes share; the kinds are in plan/fencekinds.js, the shapes in world/fencing.js).
 *
 * A kind chosen in the card (or N, for the last one) is in the hand, and every click puts down a corner. The fence is seen as it
 * will be, up to the pointer, standing on whatever is there. A click on the first corner closes it into a ring; a right click,
 * Enter or a click on the last corner ends it there; N, another tool and closing the builder keep it too, only Escape throws it away.
 * Ctrl+Z and Delete take back a corner. One that starts at the end of a fence of its own kind makes that fence longer.
 *
 * A corner goes onto the end, a corner or the line of another fence, or against a wall, where it is near one, and with snapping on it turns by
 * steps of 45 degrees from the stretch before. Ctrl held keeps it off all of these.
 *
 * On the picked fence a corner is dragged, a small mark halfway adds one, and the fence itself is dragged as a whole. An end that is dragged onto
 * the other end closes it. An opening (`openings` of the record) is a gap in it, with or without a gate: it is put in by a click, slides along the fence
 * when it is dragged, and keeps its place when corners are moved. A right click adds a corner, or takes away the corner or the opening there.
 */
(function (Rome) {
  'use strict';

  const K = Rome.fenceKinds;
  const LOOK_MS = 60; // the surface under an idle pointer is looked for this often
  const LEAST = 0.4; // m: no stretch is shorter
  const LINE = 0.6; // m from the line of a fence that is still on it
  const WALL = 0.45; // m from a wall that a corner is put against it
  const TURN = 45, NEAR = 3.5; // degrees that a stretch turns by from the one before, and how near to that it is brought onto it
  const WIDE = 1.6; // m: a new opening
  const PAST = { through: true }; // for render/props.js: other fences and props are looked through

  const copy = (v) => JSON.parse(JSON.stringify(v));
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const tenth = (v) => Math.round(v * 10) / 10;

  class FenceEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'FenceEdit', title: 'Fences', noun: 'a fence', newNoun: 'fence', kinds: ['fences'], bodyDrag: true, step: 0.25 });
      this.ends = true;
      this.fresh = { kind: 'marble', height: 0 }; // what is drawn next; no height: that of its kind
      this.cutting = false; // the next click on the picked fence makes an opening
      this.way = -1; // the opening that is picked, its place in `openings`
      this.joins = null; // what the corner at the pointer goes onto: { say, y (its height), shut, rec, end }
      this._hit = null; // what is under the pointer (`surfaceAlong` of render/props.js)
      this._seen = '';
      this._looked = 0;
      this._crossed = { key: '', say: '' };
      // The marks stand at the foot of the fence, which may be on steps, not on the bare ground.
      const T = this.terrain, mode = this;
      this.terrain = Object.create(T, { heightAt: { value(x, z) { return mode._footAt(x, z, T); } } });
    }

    // ---------------------------------------------------------------- its shape

    get _closed() { return !!this.record && !this.draft && !!this.record.closed && this.record.points.length > 2; }
    get shape() { return this._closed ? 'polygon' : 'line'; }
    get least() { return 2; }
    gizmoAt() { return null; }

    get _openings() { return (this.record && this.record.openings) || []; }

    _footAt(x, z, T) {
      const rec = this.draft ? this.draft.rec : this.record, y = rec ? this.fences.footAt(rec, x, z, 0.75) : null;
      if (y !== null) return y;
      const j = this.joins, h = this._hit;
      if (j && j.p && far(j.p, [x, z]) < 0.05) return j.y;
      return h && !h.wall && far([h.x, h.z], [x, z]) < 0.3 ? h.y : T.heightAt(x, z);
    }

    transform(start, dx, dz, deg, centre) {
      super.transform(start, dx, dz, deg, centre);
      if (!start.openings) return;
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      this.record.openings = start.openings.map((o) => {
        const x = o.at[0] - centre[0], z = o.at[1] - centre[1];
        return Object.assign({}, o, { at: [this.round(centre[0] + x * c - z * s + dx), this.round(centre[1] + x * s + z * c + dz)] });
      });
    }

    /** One change to the picked fence. What it stands on is found again where it changed. */
    change(fn, soon) {
      super.change((rec) => {
        const was = copy(rec);
        fn(rec);
        if (rec.points.length < 3) delete rec.closed;
        this.fences.measure(rec, was);
      }, soon);
    }

    removePoint(i, soon) {
      if (this._closed && this.record.points.length === 3) { // two corners make no ring
        this.change((rec) => { rec.points.splice(i, 1); delete rec.closed; }, soon);
        this.sel = -1;
        this.hot = null;
        return 'With two corners left it is no ring any more.';
      }
      return super.removePoint(i, soon);
    }

    // ---------------------------------------------------------------- the pointer

    /** The surface under the pointer. Fences and props are looked through. */
    ground(ray) {
      const now = performance.now(), busy = this.draft || this.drag || this._press || this.input.wasPressed('Mouse0');
      const seen = ray.o.concat(ray.d).map((v) => v.toFixed(4)).join();
      this._ray = ray;
      if (seen !== this._seen && (busy || now - this._looked > LOOK_MS)) {
        this._seen = seen;
        this._looked = now;
        this._hit = this.props.surfaceAlong(ray, PAST);
      }
      return this._hit ? [this._hit.x, this._hit.z] : null;
    }

    get _free() { return this.input.isDown('ControlLeft') || this.input.isDown('ControlRight'); }

    /** The place of `list` ([x, z, y]) that the pointer is on, or -1. */
    _on(list) {
      const { o, d } = this._ray;
      let best = -1, least = 1;
      list.forEach(([x, z, y], i) => {
        const v = [x - o[0], y + 0.4 - o[1], z - o[2]], along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        if (along <= 0) return;
        const off = Math.hypot(v[0] - d[0] * along, v[1] - d[1] * along, v[2] - d[2] * along) / (0.014 * along + 0.35);
        if (off < least) { least = off; best = i; }
      });
      return best;
    }

    /** The corners of all fences but `but`: [x, z, y, record, place]. */
    _corners(but) {
      const out = [];
      for (const rec of this.plan.records('fences')) {
        if (rec === but || !Array.isArray(rec.points)) continue;
        rec.points.forEach((p, i) => out.push([p[0], p[1], this._standing(rec, p), rec, i]));
      }
      return out;
    }

    _standing(rec, p) {
      const y = this.fences.footAt(rec, p[0], p[1], 0.75);
      return y === null ? this.fences.terrain.heightAt(p[0], p[1]) : y;
    }

    /** The wall that ground point `g` is beside: { p on it, y in front of it }, or null. */
    _wall(g) {
      const h = this._hit, T = this.fences.terrain;
      if (h.wall) return { p: [h.wall.x, h.wall.z], y: T.heightAt(h.x, h.z) + this.props.liftAt(h.x, h.z, h.wall.y, PAST) };
      const at = { x: g[0], z: g[1] };
      if (!this.fences.collision.pushOut(at, WALL, h.y + 0.5, h.y + 1.4)) return null;
      const by = far([at.x, at.z], g);
      if (by < 0.02 || by > WALL + 0.05) return null;
      return { p: [at.x - ((at.x - g[0]) / by) * WALL, at.z - ((at.z - g[1]) / by) * WALL], y: h.y };
    }

    /**
     * Where a corner goes for the pointer at `g`, and in `joins` what it goes onto. `but`: the fence it is of; `ring`: the corner
     * that closes it; `from`: the corner before it, and `before` the one before that.
     */
    _place(g, but, ring, from, before) {
      this.joins = null;
      const onto = (p, y, more) => { p = [this.round(p[0]), this.round(p[1])]; this.joins = Object.assign({ p, y }, more); return p; };
      if (ring && this._on([ring]) === 0) return onto(ring, ring[2], { shut: true, say: 'closes the ring' });
      if (!this._free) {
        const all = this._corners(but), i = this._on(all);
        if (i >= 0) {
          const [x, z, y, rec, at] = all[i], end = !rec.closed && (at === 0 || at === rec.points.length - 1);
          return onto([x, z], y, { rec, end: end ? (at ? 1 : 0) : -1, say: 'meets the ' + (end ? 'end' : 'corner') + ' of another fence' });
        }
        const line = this.fences.along(this._ray, g, LINE, but);
        if (line) return onto([line.x, line.z], line.y, { rec: line.rec, end: -1, say: 'meets another fence' });
        const wall = this._wall(g);
        if (wall) return onto(wall.p, wall.y, { say: 'stands against the wall' });
      }
      let p = g;
      if (from && before && this.session.snap && !this._free) {
        const a = Math.atan2(from[1] - before[1], from[0] - before[0]), b = Math.atan2(g[1] - from[1], g[0] - from[0]), l = far(g, from);
        const step = (TURN * Math.PI) / 180, to = a + Math.round((b - a) / step) * step, off = Math.abs(Math.atan2(Math.sin(b - to), Math.cos(b - to)));
        if (off < (NEAR * Math.PI) / 180) p = [from[0] + Math.cos(to) * l * Math.cos(off), from[1] + Math.sin(to) * l * Math.cos(off)];
      }
      const T = this.fences.terrain, y = p === g && !this._hit.under ? this._hit.y : T.heightAt(p[0], p[1]) + this.props.liftAt(p[0], p[1], this._hit.y + 0.3, PAST);
      p = [this.round(p[0]), this.round(p[1])];
      this.joins = { p, y };
      return p;
    }

    pick(ray, g) {
      const on = this.fences.along(ray, g, LINE), hit = on && this.render.pickAt(ray.ndc, this.render.viewDistance);
      return on && (!hit || on.d < hit.distance + 0.5) ? ['fences', on.rec] : null;
    }

    holds(ray, g) { const on = this.pick(ray, g); return !!on && on[1] === this.record; }

    /** The places of the openings of the picked fence, in the order of its record. */
    _ways() {
      const S = this.record && this.fences.shapeOf(this.record), out = [];
      for (const q of S ? S.spans : []) if (q.way) { const a = S.stations[q.a], b = S.stations[q.b]; out[q.no] = [(a.x + b.x) / 2, (a.z + b.z) / 2]; }
      return this._openings.map((o, i) => out[i] || o.at);
    }

    marked() { return this.draft ? [] : this._ways().map((p, i) => ({ p, on: i === this.way || !!(this.hot && this.hot.type === 'way' && this.hot.i === i) })); }

    handleAt(ray) {
      if (!this.record || this.cutting) return null;
      const i = this.nearRay(ray, this.record.points);
      if (i >= 0) return { type: 'point', i };
      const w = this.nearRay(ray, this._ways());
      if (w >= 0) return { type: 'way', i: w };
      const m = this.nearRay(ray, this.mids());
      return m >= 0 ? { type: 'mid', i: m } : null;
    }

    pointUnder(ray, g) {
      if (this.cutting || !this.record || this.draft || this.drag || this._press) return null;
      const way = this.nearRay(ray, this.record.points) < 0 ? this.nearRay(ray, this._ways()) : -1;
      return way >= 0 ? { way } : super.pointUnder(ray, g);
    }

    clickPoint(spot) {
      if (spot.way === undefined) return super.clickPoint(spot);
      this.spot = null;
      this._fill(spot.way);
    }

    get spotText() {
      const d = this.draft;
      if (d) return d.points.length > 1 ? 'Right click ends the fence' : '';
      return this.spot && this.spot.way !== undefined ? 'Right click closes this opening' : super.spotText;
    }

    // ---------------------------------------------------------------- drawing, corner by corner

    startDraft() {
      super.startDraft();
      this.draft.hints = [];
      this.message = '';
      this._seen = '';
    }

    /** Draws on from an end of the picked fence. */
    goOn() {
      const rec = this.record, p = rec.points[rec.points.length - 1];
      this.startDraft();
      this.draft.grows = { rec, end: 1 };
      this.draft.points.push(p.slice());
      this.draft.hints.push([p[0], p[1], this._standing(rec, p)]);
      this.session.tell();
    }

    /** The corner that closes what is being drawn, [x, z, y], or null while it is too short. */
    get _ring() {
      const d = this.draft, g = d.grows;
      if (!g) return d.points.length > 2 ? d.hints[0] : null;
      const p = g.rec.points[g.end ? 0 : g.rec.points.length - 1];
      return g.rec.points.length + d.points.length - 1 > 2 ? [p[0], p[1], this._standing(g.rec, p)] : null;
    }

    /** Where the next corner goes, or null if the pointer is on the last one: a click there ends the fence. */
    _aim(ray, g) {
      const d = this.draft, n = d.points.length, last = d.points[n - 1], own = d.grows && d.grows.rec.points;
      if (!g) { this.joins = null; return null; }
      if (n && this._on([d.hints[n - 1]]) === 0) { this.joins = null; return null; }
      const before = n > 1 ? d.points[n - 2] : own ? own[d.grows.end ? own.length - 2 : 1] : null;
      const p = this._place(g, d.grows && d.grows.rec, this._ring, last, before);
      if (!n || far(p, last) >= LEAST) return p;
      this.joins = null;
      return null;
    }

    /** The record of what is being drawn, with `next` or without: a new one, or the longer one. */
    _drawnAs(next) {
      const d = this.draft, g = d.grows, j = this.joins, shut = d.shut || !!(next && j && j.shut);
      let points = d.points.concat(next && !shut ? [next] : []);
      const rec = g ? copy(g.rec) : { id: '', kind: this.fresh.kind };
      if (g) {
        const more = points.slice(1); // the first is the end that it goes on from
        points = g.end ? g.rec.points.concat(more) : more.reverse().concat(g.rec.points);
      } else if (this.fresh.height) rec.height = this.fresh.height;
      rec.points = points.map((p) => p.slice());
      if (shut) rec.closed = 1;
      this.fences.measure(rec, d.rec || (g && g.rec), d.hints.concat(next && j ? [[next[0], next[1], j.y]] : []));
      return rec;
    }

    _mouse(ray, g) {
      const click = this.input.wasPressed('Mouse0'), d = this.draft;
      if (d) {
        d.next = this._aim(ray, g);
        if (click) this._put();
        return;
      }
      if (this.cutting && click) return this._cut(ray, g);
      super._mouse(ray, g);
    }

    /** A click while drawing. */
    _put() {
      const d = this.draft, p = d.next, j = this.joins;
      this.message = '';
      if (!p) { if (this.cursor) this._keepDrawn(); return; }
      if (j.shut) { d.shut = true; d.next = null; return this.finishDraft(); }
      if (!d.points.length && j.rec && j.end >= 0 && j.rec.kind === this.fresh.kind) d.grows = { rec: j.rec, end: j.end };
      d.points.push(p);
      d.hints.push([p[0], p[1], j.y]);
      this.session.tell();
    }

    finishDraft() {
      const d = this.draft;
      if (d.points.length < 2 && !d.shut) {
        this.message = 'Click where it starts and where it ends first.';
        return this.session.tell();
      }
      const made = this._drawnAs(null);
      this.joins = null;
      if (d.grows) {
        const rec = d.grows.rec;
        this.draft = null;
        this.select('fences', rec);
        this.note();
        Object.assign(rec, made);
        if (!made.lifts) delete rec.lifts;
        this.changed();
        this.redraw(true);
      } else {
        this._made = made;
        super.finishDraft();
      }
      this.message = d.shut ? 'Closed. Make an opening if people are to get in.' : '';
      this.session.tell();
    }

    make(kind) { return Object.assign(this._made, { id: Rome.schema.nextId(kind, this.plan.records(kind)) }); }

    draftBack() {
      super.draftBack();
      if (!this.draft) return;
      this.draft.hints.length = this.draft.points.length;
      if (!this.draft.points.length) this.draft.grows = this.draft.rec = null;
      this.message = '';
    }

    // ---------------------------------------------------------------- dragging

    beginDrag(handle, ray, g) {
      if (handle.type === 'free') {
        this.note();
        this.drag = { type: 'free', start: copy(this.record), centre: g, now: g, grab: [0, 0] };
      } else if (handle.type === 'way') {
        this.way = handle.i;
        this.note();
        this.drag = { type: 'way', i: handle.i, start: copy(this.record) };
      } else {
        this.way = -1;
        super.beginDrag(handle, ray, g);
      }
      this.drag.was = this.drag.start;
      this.session.tell();
    }

    dragTo(ray, g) {
      const d = this.drag, rec = this.record, before = JSON.stringify([rec.points, rec.openings]);
      if (!g) return;
      if (d.type === 'way') {
        const on = Rome.editPath.nearestOnPath(this._onOwn(ray, g), this._path());
        rec.openings[d.i].at = on.p.map((v) => this.round(v));
      } else if (d.type === 'point') {
        const pts = rec.points, n = pts.length, i = d.i, end = !rec.closed && (i === 0 || i === n - 1), other = pts[i ? 0 : n - 1];
        const from = pts[i ? i - 1 : 1] || null, back = i > 1 ? pts[i - 2] : i ? null : pts[2] || null;
        const p = this._place(g, rec, end && n > 3 ? [other[0], other[1], this._standing(rec, other)] : null, from, back);
        d.shut = !!this.joins.shut;
        if (pts.some((q, k) => k !== i && (Math.abs(k - i) === 1 || (rec.closed && Math.abs(k - i) === n - 1)) && far(p, q) < LEAST)) return;
        pts[i] = p;
      } else super.dragTo(ray, g);
      if (JSON.stringify([rec.points, rec.openings]) === before) return;
      const j = d.type === 'point' && this.joins, first = rec.points[0], h = this._hit;
      const hints = j ? [[j.p[0], j.p[1], j.y]] : [];
      if (d.type === 'free' && h) hints.push([first[0], first[1], this.fences.terrain.heightAt(first[0], first[1]) + this.props.liftAt(first[0], first[1], h.y + 0.8, PAST)]);
      this.fences.measure(rec, d.was, hints);
      d.was = copy(rec);
      this.changed();
    }

    endDrag(cancel) {
      const d = this.drag, rec = this.record;
      if (!cancel && d.shut) { // the two ends are one corner now
        rec.points.splice(d.i ? rec.points.length - 1 : 0, 1);
        rec.closed = 1;
        this.sel = -1;
        this.fences.measure(rec, d.was);
        this.message = 'Closed into a ring.';
        this.changed();
      }
      if (!cancel && rec.openings && d.type !== 'way') this._ways().forEach((p, i) => { rec.openings[i].at = p.map((v) => this.round(v)); }); // they go along with the line
      this.joins = null;
      super.endDrag(cancel);
    }

    // ---------------------------------------------------------------- openings

    _path() { const pts = this.record.points; return this._closed ? pts.concat([pts[0]]) : pts; }

    /** The place on the picked fence that the pointer is on, or `g`. */
    _onOwn(ray, g) {
      const on = this.fences.along(ray, g, LINE, null, this.record);
      return on ? [on.x, on.z] : g;
    }

    _cut(ray, g) {
      const on = g && this.fences.along(ray, g, LINE, null, this.record);
      this.cutting = false;
      if (!on) { this.message = 'That was beside the fence, so no opening was made.'; return this.session.tell(); }
      const at = [this.round(on.x), this.round(on.z)], width = WIDE;
      this.change((rec) => { (rec.openings || (rec.openings = [])).push({ at, width }); });
      this.way = this.record.openings.length - 1;
      this.sel = -1;
      this.message = '';
      this.session.tell();
    }

    /** Opening `i` is filled in again. */
    _fill(i) {
      this.way = -1;
      this.hot = null;
      this.change((rec) => { rec.openings.splice(i, 1); if (!rec.openings.length) delete rec.openings; });
    }

    _opening(fn) { const i = this.way; this.change((rec) => fn(rec.openings[i])); }

    // ---------------------------------------------------------------- what is picked

    select(kind, rec, g) {
      this.cutting = false;
      this.way = -1;
      super.select(kind, rec, g);
      if (rec) this.fresh = { kind: rec.kind, height: rec.height || 0 }; // the next one is like it
    }

    remove() {
      if (!this.draft && this.record && this.way >= 0 && this.sel < 0 && !(this.hot && this.hot.type === 'point')) return this._fill(this.way);
      super.remove();
    }

    get holding() { return !!(this.draft || this.drag || this.cutting); }

    cancel() {
      if (this.cutting) this.cutting = false;
      else if (!this.drag && !this.draft && this.way >= 0) this.way = -1;
      else return super.cancel();
      this._key = '';
      this.session.tell();
    }

    restore(e, state, more) {
      super.restore(e, state, more);
      if (this.way >= this._openings.length) this.way = -1;
    }

    // ---------------------------------------------------------------- drawing again: only the fences

    redraw(force) {
      if (!this._pending && !(force && this._stale)) return;
      this._pending = false;
      this._stale = !force && !!this.drag;
      this._key = '';
      if (this._stale) return this.fences.hold(this.record, this.record);
      this.fences.hold(null);
      this.fences.refresh();
      this.session.tell();
    }

    leave() {
      super.leave();
      this.cutting = false;
      this.fences.hold(null);
    }

    /** The marks stand on the fence as it is now, so what is drawn is brought up to date first. */
    _markers(ray) {
      this._show();
      super._markers(ray);
    }

    /** What is being drawn, up to the pointer. */
    _show() {
      const d = this.draft;
      if (!d) { if (!this.drag) this.fences.hold(null); return; }
      if (!d.points.length && !d.next) { d.rec = null; this.fences.hold(null); return; }
      const key = JSON.stringify([this.fresh, d.points, d.next, !!(this.joins && this.joins.shut)]);
      if (key === d.key) return;
      d.key = key;
      d.rec = this._drawnAs(d.next);
      this.fences.hold(d.rec, d.grows && d.grows.rec);
    }

    // ---------------------------------------------------------------- the choices

    setKind(kind) {
      if (this.record) return this.change((rec) => { rec.kind = kind; delete rec.height; });
      this.fresh = { kind, height: 0 };
      const d = this.draft;
      if (!d) return this.startDraft();
      if (d.grows && d.grows.rec.kind !== kind) d.grows = d.rec = null; // a fence of its own then
      this.session.tell();
    }

    get _height() { const r = this.record || this.fresh; return r.height || K.get(r.kind).height; }

    setHeight(v) {
      v = Math.max(K.HEIGHT[0], Math.min(K.HEIGHT[1], Math.round(v * 20) / 20));
      const own = v === K.get((this.record || this.fresh).kind).height ? 0 : v;
      if (this.record) return this.change((rec) => { if (own) rec.height = own; else delete rec.height; });
      this.fresh.height = own;
      this.session.tell();
    }

    keys(input) {
      if (this.draft && this.draft.grows) return; // it goes on as the fence it makes longer
      const by = (minus, plus) => (Rome.keys.pressed(input, plus) ? 1 : 0) - (Rome.keys.pressed(input, minus) ? 1 : 0), kind = by('edit.before', 'edit.after'), high = by('edit.less', 'edit.more');
      const now = (this.record || this.fresh).kind, n = K.names.length;
      if (kind) this.setKind(K.names[(K.names.indexOf(now) + kind + n) % n]);
      if (high && (this.record || this.draft)) this.setHeight(this._height + high * 0.1);
    }

    controls() {
      const r = this.record, d = this.draft;
      if (d && d.grows) return [];
      const kind = K.get(r ? r.kind : this.fresh.kind), list = [{ label: r || d ? 'Type' : 'Choose a type to draw a fence', keys: '{edit.before} {edit.after}', options: K.names.map((k) => [k, K.get(k).title]),
        picture: (v) => ({ fence: v }), value: r ? r.kind : d ? this.fresh.kind : '', set: (v) => this.setKind(v) }];
      if (!r && !d) return list;
      list.push({ note: kind.about }, { note: kind.known ? 'Known: ' + kind.known : 'Assumed. ' + kind.assumed },
        { label: 'Height', keys: '{edit.less} {edit.more}', step: 0.1, value: this._height, text: this._height.toFixed(2).replace(/0$/, '') + ' m', set: (v) => this.setHeight(v) });
      if (!r || d) return list;
      if (r.points.length > 2) list.push({ label: 'Ends', options: [[0, 'Open'], [1, 'Joined into a ring']], value: r.closed ? 1 : 0, set: (v) => this.change((rec) => { if (v) rec.closed = 1; else delete rec.closed; }) });
      list.push({ label: '', button: this.cutting ? 'Make no opening' : 'Make an opening', set: () => { this.cutting = !this.cutting; this.session.tell(); } });
      const o = this._openings[this.way];
      if (o) {
        list.push({ label: 'Width of the opening', step: 0.2, value: o.width, text: tenth(o.width) + ' m', set: (v) => this._opening((w) => { w.width = Math.max(K.WIDTH[0], Math.min(K.WIDTH[1], tenth(v))); }) });
        if (kind.gate) list.push({ label: 'In the opening', options: K.CLOSERS, value: o.gate || 'none', set: (v) => this._opening((w) => { if (v === 'none') delete w.gate; else w.gate = v; }) });
        list.push({ label: '', button: 'Close this opening up', set: () => this._fill(this.way) });
      }
      if (!r.closed) list.push({ label: '', button: 'Draw on from its end', set: () => this.goOn() });
      return list;
    }

    hint() {
      const d = this.draft, j = this.joins, meets = j && j.say ? ' It ' + j.say + ' here' + (j.shut ? '.' : ' (not with Ctrl held).') : '';
      if (this.cutting) return 'Click the fence where the opening is to be. A right click cancels.';
      if (!d && this.spotText) return this.spotText + (this.spot.p ? '.' : ', dragging moves it.');
      if (this.drag) return 'Let go to keep it so, a right click puts it back.' + (this.drag.type === 'point' ? meets : '');
      if (!d) return this.record ? 'Drag a corner to move it, a small mark to add one, or the fence itself to move it all. Delete takes it away.' : 'Choose a type to draw a fence, or click a fence to change it.';
      if (!d.points.length) return 'Click where the fence starts.' + (j && j.rec && j.end >= 0 && j.rec.kind === this.fresh.kind ? ' It makes that fence longer.' : meets) + ' A right click cancels.';
      const all = d.next ? d.points.concat([d.next]) : d.points, l = all.reduce((sum, p, i) => (i ? sum + far(p, all[i - 1]) : 0), 0);
      return (l > 0.5 ? l.toFixed(1) + ' m. ' : '') + (j && j.shut ? 'Click to close the ring.' : !d.next && this.cursor && d.points.length > 1 ? 'Click to end the fence here.'
        : 'Click for each corner' + (this._ring ? ', or the first one to close the ring' : '') + '.' + meets);
    }

    help() {
      const d = this.draft;
      if (!d || !d.points.length) return [];
      return (d.points.length > 1 ? [['End the fence', 'right click']] : []).concat([['Take a corner back', 'Ctrl+Z'], ['Throw it away', 'Esc']]);
    }

    /** Whether a road runs through the picked fence where it has no opening. */
    levelling() {
      const r = this.record;
      if (!r || this.drag) return '';
      const key = JSON.stringify(r);
      if (this._crossed.key === key) return this._crossed.say;
      const S = this.fences.shapeOf(r), xs = S.stations.map((s) => s.x), zs = S.stations.map((s) => s.z), names = new Set();
      const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      for (const road of this.plan.records('streets')) {
        if (!Array.isArray(road.points) || road.points.length < 2 || road.kind === 'footpath' || Rome.roadkinds.of(road.kind).unseen) continue;
        const path = Rome.roadnet.curve(road.points, 2);
        for (let i = 0; i < path.length - 1; i++) {
          const a = path[i], b = path[i + 1];
          if (Math.max(a[0], b[0]) < box[0] || Math.min(a[0], b[0]) > box[2] || Math.max(a[1], b[1]) < box[1] || Math.min(a[1], b[1]) > box[3]) continue;
          if (S.spans.some((q) => {
            const c = [S.stations[q.a].x, S.stations[q.a].z], e = [S.stations[q.b].x, S.stations[q.b].z];
            return !q.way && side(a, b, c) * side(a, b, e) < 0 && side(c, e, a) * side(c, e, b) < 0;
          })) { names.add(this.nameOf('streets', road)); break; }
        }
      }
      this._crossed = { key, say: names.size ? 'It stands across ' + Array.from(names).slice(0, 2).join(' and ') + '. People walk round it, but carts drive through: make an opening there.' : '' };
      return this._crossed.say;
    }
  }

  Object.assign(Rome.systems, { FenceEditSystem });
})(window.Rome);
