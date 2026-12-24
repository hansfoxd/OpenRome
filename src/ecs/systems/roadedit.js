/**
 * Roads: the edit mode of the streets, paths and tracks (ecs/systems/editsession.js has what all modes share).
 *
 * A type chosen in the card (or N, for the type that was drawn last) is in the hand: a ring as wide as the road follows
 * the pointer, and every click puts down a point of the road, which is shown as wide and as curved as it will be up to the pointer.
 * A right click, Enter or a click on the last point ends it there; N, another tool and closing the builder keep it too, only Escape throws
 * it away. Ctrl+Z and Delete take back the last point. It is then picked, and pressing on any spot of it and
 * dragging bends it there; the point this takes is put in by itself, and goes again when the road is pulled straight. An
 * end is dragged the same way. Where roads meet, the picked one is taken before the others (`_ownAt`). A road that starts or ends near another is brought onto it, so that they join; one that
 * starts at the end of a road of its own type makes that road longer. The bends in between join a road only on its paving or right beside
 * it (`BEND`). On the
 * road that is picked it adds a point or deletes the one there, and beside it lets go of the road. [ and ] change the type, - and = the width; paving, name and the rest are under
 * All details. There are no arrows, no ring and no keys to nudge or turn (`plain`).
 *
 * A route through a square (`iter`, K01h) is a road of which nothing is seen in the game; here it is dashed, in every tab.
 * A road that is only partly on a square can be cut: at the square's edge, the part inside then being the route, or
 * anywhere by a click (`_split`). The parts keep its name and all its fields; the longest seen one keeps its id.
 *
 * With `session.roads` on (*View all roads*) every road lies over the city as a coloured band, seen through all that stands before it, in
 * every tab; the picked one is left out, as it has marks of its own.
 *
 * The paving rides on whatever the ground is; where the ground lies askew under a road `levelling()` says so, and the
 * Terrain tab evens it out. The streets of the plan had their ground levelled by tools/ground.js.
 */
(function (Rome) {
  'use strict';

  const SNAP = 6; // m: how near a click must be to a street to pick it, beyond its half width
  const JOIN = 5; // m: an end this near another road is joined to it (SNAP in plan/roadnet.js)
  const BEND = 1.5; // m: the same for a point that is put down after the first, so that a road can pass close by another
  const SLIP = 24; // px: the first point is only drawn out to a second one by a drag longer than this
  const FINE = 2; // m between the places of a road's curve that are looked at
  const SHORTEST = 3; // m: a road is at least this long
  const STRAIGHT = 0.6; // m: a point this near the line between its neighbours bends nothing
  const DRAG = 6; // px the pointer moves before a press becomes a drag
  const PART = 4; // m: no part of a cut road is shorter
  const NEARBY = 30; // m round a road in which others may meet it: a curve swings out beyond its points
  const HOLD = 4; // m from a cut a point is put in, so that the road keeps its course there
  const ASKEW = 0.12; // fall across a road, of its width, that is mentioned

  /** What the kinds of road are called on the screen. */
  const KIND_TITLES = {
    footpath: 'Footpath', terrena: 'Earth track', vicinalis: 'Rural road', glareata: 'Gravel road', angiportus: 'Alley', vicus: 'Street',
    clivus: 'Stepped street', scalae: 'Stairs', via_publica: 'Main road', via_monumentalis: 'Grand avenue', iter: 'Route through a square',
  };

  /** Whether `g` is so far from the points of a road that no part of its curve can be within `reach` m of its paving. */
  function farFrom(g, rec, reach) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of rec.points) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const r = NEARBY + Math.max(x1 - x0, z1 - z0) / 4 + (rec.width || 4) / 2 + reach;
    return g[0] < x0 - r || g[0] > x1 + r || g[1] < z0 - r || g[1] > z1 + r;
  }

  class RoadEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'RoadEdit', title: 'Roads', noun: 'a road', newNoun: 'road', kinds: ['streets'], patient: true });
      this.plain = this.ends = true;
      this.fresh = { kind: 'footpath', width: Rome.roadkinds.of('footpath').width }; // what is drawn next
      this.cutting = false; // the next click on the picked road cuts it
      this._routes = 0; // the marks of the routes through squares
      this._routesOf = null; // the road network and the ground they were made for
      this._all = 0; // the bands on all roads
      this._allOf = null;
      this.joins = null; // where the pointer meets a road: { rec, end } with the index of its point if that is an end, else -1
    }

    /** The types that can be drawn, [[kind, title]]. */
    get kindTitles() { return Object.entries(KIND_TITLES); }

    straight() { return false; }
    round(v) { return Math.round(v * 10) / 10; }
    get holding() { return !!(this.draft || this.drag || this.record); }

    cancel() {
      if (!this.cutting) return super.cancel();
      this.cutting = false;
      this.session.tell();
    }

    select(kind, rec, g) {
      this.cutting = false;
      super.select(kind, rec, g);
    }
    gizmoAt() { return null; }
    mids() { return []; }

    // ---------------------------------------------------------------- finding

    /** The street nearest to ground point `g` within `reach` m beyond its half width, other than `but`, or `only` that one: { rec, p, at } or null; `at` counts the places of its curve. */
    _streetAt(g, reach, but, only) {
      let best = null, bestD = Infinity;
      for (const rec of only ? [only] : this.plan.records('streets')) {
        if (rec === but || !Array.isArray(rec.points) || rec.points.length < 2 || farFrom(g, rec, reach)) continue;
        const path = Rome.roadnet.curve(rec.points, FINE);
        for (let i = 0; i < path.length - 1; i++) {
          const s = Rome.editPath.along(g, path[i], path[i + 1]);
          if (s.d >= bestD) continue;
          const t = Math.max(0, Math.min(1, s.t));
          bestD = s.d;
          best = { rec, at: i, d: s.d, p: [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t] };
        }
      }
      return best && bestD <= (best.rec.width || 4) / 2 + reach ? best : null;
    }

    /**
     * The picked road, if the pointer is at one of its points or on its paving, as `_streetAt` gives it; `i` is the point. It comes
     * before every other road there, so that at a crossing it can be taken hold of; another is picked where it lies alone.
     */
    _ownAt(ray, g) {
      const rec = this.record;
      if (!rec || !g) return null;
      const i = this.nearRay(ray, rec.points);
      return i >= 0 ? { rec, i, p: rec.points[i] } : this._streetAt(g, 0, null, rec);
    }

    holds(ray, g) { return !!this._ownAt(ray, g); }

    pick(ray, g) {
      const found = g && this._streetAt(g, SNAP);
      return found ? ['streets', found.rec] : null;
    }

    /** Where a point of a road goes: onto the end of a road within `reach` m, onto its middle line, or as it is. Ctrl held keeps it off. */
    joined(g, but, reach = JOIN) {
      this.joins = null;
      if (!this.input.isDown('ControlLeft') && !this.input.isDown('ControlRight')) {
        let best = null, d = reach;
        for (const rec of this.plan.records('streets')) {
          if (rec === but || !Array.isArray(rec.points) || rec.points.length < 2) continue;
          for (const end of [0, rec.points.length - 1]) {
            const p = rec.points[end], far = Math.hypot(p[0] - g[0], p[1] - g[1]) - (rec.width || 4) / 2;
            if (far < d) { d = far; best = { rec, end }; }
          }
        }
        if (best) { this.joins = best; return best.rec.points[best.end].slice(); }
        const on = this._streetAt(g, 0, but) || this._streetAt(g, reach, but);
        if (on) { this.joins = { rec: on.rec, end: -1 }; return on.p.map((v) => this.round(v)); }
      }
      return super.joined(g);
    }

    // ---------------------------------------------------------------- drawing, point by point

    make(kind, points) {
      const f = this.fresh;
      return { id: Rome.schema.nextId('streets', this.plan.records('streets')), points, name: KIND_TITLES[f.kind], width: f.width, kind: f.kind, category: 'street', grade: 'D' };
    }

    draftWidth() { return this.draft && this.draft.grows ? this.draft.grows.rec.width || 4 : this.fresh.width; }

    /** What is shown of it. A road that is made longer comes with its last stretches, which bend along. */
    get sketch() {
      const d = this.draft;
      if (!d || !d.grows) return d;
      const { rec, end } = d.grows, own = end ? rec.points.slice(-3, -1) : rec.points.slice(1, 3).reverse();
      return { points: own.concat(d.points), next: d.next };
    }

    /** Where the next point goes, or null if the pointer is on the last one: a click there ends the road. */
    _aim(ray, g) {
      const d = this.draft, n = d.points.length, last = d.points[n - 1];
      if (!g || !n) return g && this.joined(g);
      const p = this.joined(g, d.grows && d.grows.rec, BEND);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= (n > 1 ? 1 : SHORTEST) && this.nearRay(ray, [last]) < 0) return p;
      this.joins = null;
      return null;
    }

    draftClick() {
      const d = this.draft, p = d.next, j = this.joins;
      this.message = '';
      if (!p) { if (this.cursor) this._keepDrawn(); return; }
      if (!d.points.length && j && j.end >= 0 && (j.rec.kind || 'vicus') === this.fresh.kind) d.grows = j;
      d.points.push(p);
      this.session.tell();
    }

    finishDraft() {
      const { grows, points } = this.draft;
      if (!grows || points.length < 2) return super.finishDraft();
      this.draft = null;
      this.select('streets', grows.rec);
      const more = points.slice(1); // the first is the end that it goes on from
      this.change((r) => { if (grows.end) r.points.push(...more); else r.points.unshift(...more.reverse()); });
    }

    draftBack() {
      super.draftBack();
      if (this.draft && !this.draft.points.length) this.draft.grows = null;
      this.message = '';
    }

    remove() { if (this.draft) this.draftBack(); else if (this.record && !this.drag) this.removeRecord(); }

    // ---------------------------------------------------------------- the pointer

    _mouse(ray, g) {
      const input = this.input, click = input.wasPressed('Mouse0'), far = (px, by = DRAG) => Math.hypot(ray.px[0] - px[0], ray.px[1] - px[1]) > by;
      if (this.drag) return super._mouse(ray, g);
      const d = this.draft, p = this._press;
      if (d) {
        d.next = this._aim(ray, g);
        if (click) {
          this._press = d.points.length ? null : { px: ray.px };
          this.draftClick();
        } else if (p && !input.isDown('Mouse0')) {
          this._press = null;
          if (d.points.length === 1 && d.next && far(p.px, SLIP)) this.draftClick(); // let go after a drag: that is the second point
        }
        return;
      }
      if (p) {
        if (!input.isDown('Mouse0')) this._press = null;
        else if (g && p.on && far(p.px)) { this._press = null; this._bend(p.on, ray); }
        return;
      }
      this.hot = this.handleAt(ray);
      if (!click) return;
      const on = g && (this._ownAt(ray, g) || this._streetAt(g, 0) || this._streetAt(g, SNAP));
      if (!on) { if (this.record) this.select(this.kind, null); return; }
      if (this.cutting && on.rec === this.record) return this.cutAt(on.p);
      if (on.rec !== this.record) this.select('streets', on.rec, g);
      this._press = { px: ray.px, on };
    }

    /** The picked road is taken hold of where it was pressed: at a point it has there, or at a new one. */
    _bend(on, ray) {
      if (on.i >= 0) return this.beginDrag({ type: 'point', i: on.i }, ray);
      const pts = this.record.points, eye = this._eye, p = on.p;
      const reach = Math.max(2.5, eye ? this.render.metresPerPixel(Math.hypot(eye.x - p[0], eye.y - this.terrain.heightAt(p[0], p[1]), eye.z - p[1])) * 14 : 0);
      let i = -1, best = reach;
      pts.forEach((q, k) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best) { best = d; i = k; } });
      if (i >= 0) return this.beginDrag({ type: 'point', i }, ray);
      const start = JSON.parse(JSON.stringify(this.record));
      i = Rome.editPath.stretchOf(pts, on.at, FINE); // of the curve, where it was pressed
      this.note();
      pts.splice(i + 1, 0, p.map((v) => this.round(v)));
      this.sel = i + 1;
      this.drag = { type: 'point', i: i + 1, start };
      this.changed();
    }

    pointUnder(ray, g) { return this.cutting ? null : super.pointUnder(ray, g); }

    /** The roads that the picked one meets, as the road network joins them. */
    joints() {
      const r = this.record, box = (rec) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of rec.points) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } return b; };
      const a = box(r), near = this.plan.records('streets').filter((o) => {
        if (o === r || !Array.isArray(o.points) || o.points.length < 2) return false;
        const b = box(o);
        return b[0] < a[2] + NEARBY && b[2] > a[0] - NEARBY && b[1] < a[3] + NEARBY && b[3] > a[1] - NEARBY;
      });
      const met = new Set();
      for (const n of Rome.roadnet.build([r].concat(near), [], [], []).nodes) {
        const own = n.ends.map((e) => e.edge.record);
        if (own.includes(r)) for (const o of own) if (o !== r) met.add(o);
      }
      return Array.from(met, (o) => { const name = this.nameOf('streets', o); return name.includes(o.id) ? name : name + ' (' + o.id + ')'; });
    }

    // ---------------------------------------------------------------- cutting a road

    /** The course of the picked road: { path, a place every metre or so; at, the place of each of its points }. */
    _course() {
      const pts = this.record.points, path = Rome.roadnet.curve(pts, 1), at = [0];
      for (let i = 0; i < pts.length - 1; i++) at.push(at[i] + Math.max(1, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]))));
      return { path, at };
    }

    /** The squares the picked road is partly on: [{ name, cuts, inside }], `cuts` as places of its course and `inside(place)`. */
    _squares() {
      const r = this.record, out = [];
      if (!r || this.drag || Rome.roadkinds.of(r.kind).unseen) return out;
      const { path } = this._course(), all = Rome.roadnet.pavedSquares(this.plan.records('footprints'), this.plan.records('landmarks'));
      for (const q of all) {
        const on = path.map((p) => Rome.roadnet.onPaving(q, p[0], p[1]));
        if (!on.includes(true)) continue;
        // A stretch too short to be a part of its own goes with the one before it, the first with the next.
        const runs = [];
        for (let i = 0; i < on.length; i++) if (!runs.length || runs[runs.length - 1].on !== on[i]) runs.push({ from: i, on: on[i] });
        for (let i = 0; i < runs.length && runs.length > 1;) {
          const to = i + 1 < runs.length ? runs[i + 1].from : path.length - 1;
          if (to - runs[i].from >= PART) { i++; continue; }
          if (i) runs.splice(i, 1); else { runs[1].from = 0; runs.shift(); }
          for (let k = runs.length - 1; k > 0; k--) if (runs[k].on === runs[k - 1].on) runs.splice(k, 1);
          i = 0;
        }
        if (!runs.some((s) => s.on)) continue;
        out.push({ name: q.name, cuts: runs.slice(1).map((s) => s.from), inside: (place) => runs.filter((s) => s.from <= place).pop().on });
      }
      return out;
    }

    /** Cuts the picked road at `cuts` (places of its course). `route(place)`: that part becomes a route through a square. The part at `keep` stays picked. */
    _split(cuts, route, keep) {
      const rec = this.record, { path, at } = this._course(), ends = [0].concat(cuts, path.length - 1), parts = [];
      const place = (i) => path[i].map((v) => this.round(v));
      for (let k = 0; k < ends.length - 1; k++) {
        const a = ends[k], b = ends[k + 1], own = at.filter((v) => v > a + 2 && v < b - 2), pts = [];
        const held = [a && !own.some((v) => v < a + HOLD * 2) ? a + HOLD : 0, b < path.length - 1 && !own.some((v) => v > b - HOLD * 2) ? b - HOLD : 0].filter((v) => v > a + 2 && v < b - 2);
        for (const v of own.concat(held).sort((p, q) => p - q)) if (!pts.length || v > pts[pts.length - 1] + 1) pts.push(v);
        parts.push({ a, b, route: route((a + b) / 2), points: [a].concat(pts, b).map((v) => { const i = at.indexOf(v); return i >= 0 ? rec.points[i].slice() : place(v); }) });
      }
      const main = parts.slice().sort((p, q) => (p.route ? 1 : 0) - (q.route ? 1 : 0) || (q.b - q.a) - (p.b - p.a))[0];
      const all = JSON.stringify(rec);
      let picked = rec;
      this.session.together(() => {
        this.note();
        for (const p of parts) {
          let r = rec;
          if (p !== main) {
            r = Object.assign(JSON.parse(all), { id: Rome.schema.nextId('streets', this.plan.records('streets')) });
            this.session.note(this, 'streets', r.id, null);
            this.plan.addRecord('streets', r);
          }
          r.points = p.points;
          if (p.route) r.kind = 'iter';
          this.changed('streets', r.id);
          if (keep >= p.a && keep <= p.b) picked = r;
        }
      });
      this.select('streets', picked);
      this.redraw(true);
    }

    /** The part of the picked road on square `q` (of `_squares`) becomes a route through it. */
    routeThrough(q) {
      const name = this.nameOf('streets', this.record), n = this._course().path.length;
      let keep = 0;
      while (keep < n - 1 && !q.inside(keep)) keep++;
      this._split(q.cuts, q.inside, keep + 1);
      this.message = 'The part of ' + name + ' on ' + q.name + ' is now a route through the square: people walk there, no paving is drawn.';
      this.session.tell();
    }

    /** Cuts the picked road in two at `p`. */
    cutAt(p) {
      const { path } = this._course();
      let i = 0, best = Infinity;
      path.forEach((q, k) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best) { best = d; i = k; } });
      if (i < PART || path.length - 1 - i < PART) { this.message = 'That is too near its end. Click further along the road.'; return this.session.tell(); }
      this._split([i], () => false, i + 1);
      this.message = 'Cut in two. Click a part to change its type or remove it.';
      this.session.tell();
    }

    dragTo(ray, g) {
      const pts = this.record.points, i = this.drag.i;
      if (!g) return;
      const p = i === 0 || i === pts.length - 1 ? this.joined(g, this.record) : g.map((v) => this.round(v)), next = pts[i ? i - 1 : 1];
      if ((p[0] === pts[i][0] && p[1] === pts[i][1]) || Math.hypot(p[0] - next[0], p[1] - next[1]) < 1) return;
      pts[i] = p;
      this.changed();
    }

    endDrag(cancel) {
      const pts = this.record.points, i = this.drag.i, a = pts[i - 1], b = pts[i + 1];
      if (!cancel && a && b && Rome.editPath.along(pts[i], a, b).d < STRAIGHT) { pts.splice(i, 1); this.changed(); } // pulled straight: the point is not needed
      this.sel = -1;
      this.joins = null;
      super.endDrag(cancel);
      this._key = '';
    }

    /** Before the first click: a ring as wide as the road. */
    _markers(ray) {
      const d = this.draft, c = d && !d.points.length && d.next;
      if (!c) return super._markers(ray);
      const r = this.fresh.width / 2, key = 'hand' + c.join() + ',' + r;
      if (key === this._key) return;
      this._key = key;
      if (this._overlay) this.factories.world.destroy(this._overlay);
      const ring = Array.from({ length: 24 }, (_, i) => [c[0] + Math.cos((i / 12) * Math.PI) * r, c[1] + Math.sin((i / 12) * Math.PI) * r]);
      this._overlay = this.factories.editOverlay(Rome.roadHandles.build(this.terrain, { record: {}, points: ring, closed: true, vertices: false, cursor: c }));
    }

    reindex(live) {
      const keys = this.plan.reindexStreets(live);
      this.tracks.redo(keys);
      return keys;
    }

    // ---------------------------------------------------------------- the choices

    /** The type of the picked road, or of the one to draw, which is then in the hand. A road as wide as its type gets the width of the new one. */
    setKind(kind) {
      const width = Rome.roadkinds.of(kind).width, r = this.record, unseen = Rome.roadkinds.of(kind).unseen;
      if (r) return this.change((rec) => { if (!unseen && rec.width === Rome.roadkinds.of(rec.kind || 'vicus').width) rec.width = width; rec.kind = kind; });
      this.fresh = { kind, width };
      if (this.draft && this.draft.grows && (this.draft.grows.rec.kind || 'vicus') !== kind) this.draft.grows = null; // a road of its own then
      if (!this.draft) this.startDraft(); else { this._key = ''; this.session.tell(); }
    }

    setWidth(width) {
      width = Math.max(1, Math.round(width * 2) / 2);
      if (this.record) this.change((rec) => { rec.width = width; });
      else { this.fresh.width = width; this.session.tell(); }
    }

    keys(input) {
      const kinds = Object.keys(KIND_TITLES), r = this.record, now = r ? r.kind || 'vicus' : this.fresh.kind, width = r ? r.width || 4 : this.fresh.width;
      const by = (minus, plus) => (input.wasPressed(plus) ? 1 : 0) - (input.wasPressed(minus) ? 1 : 0), kind = by('BracketLeft', 'BracketRight'), wide = by('Minus', 'Equal');
      if (this.draft && this.draft.grows) return; // it goes on as the road it makes longer
      if (kind) this.setKind(kinds[(kinds.indexOf(now) + kind + kinds.length) % kinds.length]);
      if (wide && (r || this.draft)) this.setWidth(width + wide / 2);
    }

    controls() {
      const r = this.record, d = this.draft;
      if (d && d.grows) return [];
      const list = [{ label: r || d ? 'Type' : 'Choose a type to draw a road', keys: '[ ]', options: Object.keys(KIND_TITLES).map((k) => [k, KIND_TITLES[k]]), picture: (v) => ({ road: v }),
        value: r ? r.kind || 'vicus' : d ? this.fresh.kind : '', set: (v) => this.setKind(v) }];
      if (r || d) list.push({ label: 'Width', keys: '- =', step: 0.5, unit: ' m', value: r ? r.width || 4 : this.fresh.width, set: (v) => this.setWidth(v) });
      if (r && !d) {
        for (const q of this._squares().filter((s) => s.cuts.length)) list.push({ label: 'It is partly on ' + q.name, button: 'Make that part a route', set: () => this.routeThrough(q) });
        list.push({ label: '', button: this.cutting ? 'Do not cut it' : 'Cut it in two', set: () => { this.cutting = !this.cutting; this.session.tell(); } });
      }
      return list;
    }

    hint() {
      if (this.cutting) return 'Click the road where it is to be cut. A right click cancels.';
      const d = this.draft, j = this.joins, meets = j && (d || this.drag) ? ' It joins ' + this.nameOf('streets', j.rec) + ' here (not with Ctrl held).' : '';
      if (!d && this.spotText) return this.spotText + (this.spot.p ? ', dragging bends the road.' : ', dragging moves it.');
      if (this.drag) return 'Let go to keep it so, a right click puts it back.' + meets;
      if (!d) return this.record ? 'Drag any spot of the road to bend it. A right click on it adds a point, on a point it deletes that, and beside the road it lets go of it.' : 'Choose a type at the left to draw a road, or click a road to change it.';
      if (!d.points.length) return 'Click where the road starts.' + (j && j.end >= 0 && (j.rec.kind || 'vicus') === this.fresh.kind ? ' It makes ' + this.nameOf('streets', j.rec) + ' longer.' : meets) + ' A right click cancels.';
      const all = d.next ? d.points.concat([d.next]) : d.points;
      const l = all.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) : 0), 0);
      return (l > 1 ? l.toFixed(0) + ' m. ' : '') + (d.points.length < 2 ? 'Click where it goes next.' + meets + ' A right click cancels.'
        : !d.next && this.cursor ? 'Click to end the road here.' : 'Click for each bend.' + meets);
    }

    /** Beside the pointer: a road that is long enough is ended by a right click, wherever that is. */
    get spotText() {
      const d = this.draft;
      return d ? (d.points.length > 1 ? 'Right click ends the road' : '') : super.spotText;
    }

    help() {
      const d = this.draft;
      if (!d || !d.points.length) return [];
      return (d.points.length > 1 ? [['End the road', 'right click']] : []).concat([['Take a point back', 'Ctrl+Z'], ['Throw it away', 'Esc']]);
    }

    /** The bands on all roads. They wait while a road is dragged, which is the picked one and not among them. */
    _bands(world) {
      const on = this.session.active && this.session.roads;
      if (on && this.drag) return;
      const now = on ? [this.plan.roads, this.terrain.rev, this.active && this.record] : null, was = this._allOf;
      if (now === was || (now && was && now.every((v, i) => v === was[i]))) return;
      this._allOf = now;
      if (this._all) world.destroy(this._all);
      this._all = now ? this.factories.editOverlay(Rome.roadHandles.all(this.terrain, this.plan.records('streets').filter((r) => r !== now[2] && Array.isArray(r.points) && r.points.length > 1))) : 0;
    }

    /** The dashes on the routes through squares, for as long as the builder is open. */
    update(dt, world) {
      super.update(dt, world);
      this._bands(world);
      const now = this.session.active ? [this.plan.roads, this.terrain.rev] : null, was = this._routesOf;
      if (now === was || (now && was && now[0] === was[0] && now[1] === was[1])) return;
      this._routesOf = now;
      if (this._routes) world.destroy(this._routes);
      const list = now ? this.plan.records('streets').filter((r) => Rome.roadkinds.of(r.kind).unseen && Array.isArray(r.points) && r.points.length > 1) : [];
      this._routes = list.length ? this.factories.editOverlay(Rome.roadHandles.routes(this.terrain, list)) : 0;
    }

    /** Whether the ground lies askew under the picked road. */
    levelling() {
      const r = this.record, H = (x, z) => this.terrain.heightAt(x, z);
      if (!r || this.drag || !this.edited.has('streets:' + r.id) || Rome.roadkinds.of(r.kind).unseen) return '';
      let askew = 0, n = 0;
      for (const e of (this.plan.roads && this.plan.roads.edges) || []) {
        if (e.record !== r) continue;
        for (const s of e.samples) { n++; if (Math.abs(H(s.x + s.nx * s.half, s.z + s.nz * s.half) - H(s.x - s.nx * s.half, s.z - s.nz * s.half)) > s.half * 2 * ASKEW) askew++; }
      }
      return askew > n / 5 ? 'The ground slopes across this road. Flatten or Smooth in the Terrain tab evens it out.' : '';
    }
  }

  Object.assign(Rome.systems, { RoadEditSystem });
})(window.Rome);
