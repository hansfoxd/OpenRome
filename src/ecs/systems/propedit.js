/**
 * Props (a tab of the editor): carts, crates, stalls, braziers and the like, set down one by one
 *. A prop that is chosen in the card at the left is in the hand at once: a see-through copy
 * hangs at the pointer and stands on whatever is there, the ground, a pavement, the steps of a temple, another prop. A
 * click sets it down and the next one is in the hand, with the same turn, until a right click or Escape. Pressing and dragging sets it
 * down with its front to where the pointer is dragged.
 * A prop that is there is taken by pressing on it and follows the pointer until the button is let go. There are no
 * arrows and no ring here: they are larger than most props and lie in the way.
 * The wheel turns what is held: the prop in the hand, the one being dragged, or the picked one with the pointer on it;
 * so do comma and full stop. One step for each notch: 30 degrees, or 5 with Ctrl. With the right button held the wheel
 * moves the camera, as in the other modes.
 * What is made for a wall (`mount`) goes on the wall at the pointer and looks away from it; what is made for a ceiling hangs
 * from the one at the pointer or over it, on a chain that brings it to a height over the floor.
 * [ and ] step through the props of the group, ; and ' through the groups, - and = scale.
 */
(function (Rome) {
  'use strict';

  const K = Rome.propKinds;
  const STEP_UP = 0.8; // m a prop that is moved climbs by itself: a kerb, a step, a crate
  const TURN = 30, FINE = 5; // degrees that a notch of the wheel or a key turns by, and with Ctrl
  const AIM = 15; // degrees that aiming snaps to
  const SPIN_ONE = 1200; // ms within which turns of the same prop are undone as one
  const AIM_PX = 14; // how far the pointer is dragged before it says where the front is
  const GRIP_PX = 48, KNOB_PX = 10; // the same for the green ring that turns the picked one, and the radius of its knob
  const STEEP = 0.25; // how far the eye must be above the ring, for each metre away, to turn it by going round; below that the pointer goes sideways
  const SIDEWAYS = 0.6; // degrees for each pixel then
  const RING_PX = 14; // smallest radius of the ring round a prop on the screen
  const LOOK_MS = 100; // the surface under an idle pointer is looked for this often; at once when something hangs on it
  const NEAR = 1.2; // m from a prop that still picks it
  const OVER = 2.3; // m over the floor that a hanging lamp is hung at
  const LEAST_CHAIN = 0.1; // m
  const OFFERED = 12; // objects that a prop can be tied to, in the list

  const wrap = (deg) => ((deg % 360) + 360) % 360;

  class PropEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'PropEdit', title: 'Props', noun: 'a prop', newNoun: 'prop', kinds: ['props'], step: 0.25 });
      this.wheelTurns = true; // what is held; the camera needs the right button too
      this.field = services.props;
      this.group = 'goods';
      this.type = 'crate';
      this.heading = 0; // and scale, of the next one
      this.query = ''; // what is typed in the search box
      this.vary = 0; // degrees that each next one is turned by chance, either way
      this._extra = 0; // and what came out for the one in the hand
      this.look = 0; // the clothes of the next person; 0: each one other clothes
      this._chanced = 1; // and what came out for the one in the hand
      this._last = ''; // the one that was set down last, picked when the one in the hand is put away
      this.aim = null; // the prop in the hand stands and is being aimed: { p, y, px }
      this.scale = 1;
      this.burns = ''; // when the next lamp burns: 'dark', or day and night
      this.over = OVER; // m over the floor of the next one that hangs
      this.tie = false; // the next one is tied to the building it is set down in
      this._hit = null; // what is under the pointer (`surfaceAlong` of render/props.js)
      this._spin = null; // the turn in the history that further turns are added to, and when it was last
      this._spinAt = 0;
      this._marks = null; // the rings round the foot of what is held and of what is under the pointer
      this._looked = 0;
      this._seen = '';
    }

    nameOf(kind, rec) {
      const k = K.get(rec.type);
      return rec.name || (k ? k.title : 'Prop ' + rec.id);
    }

    /** The list to find one by: each type that is in the city, which leads to the nearest of it. */
    findable() {
      const eye = this._eye, by = new Map();
      for (const rec of this.plan.records('props')) {
        if ((K.get(rec.type) || {}).hidden) continue;
        const d = eye ? Math.hypot(rec.position[0] - eye.x, rec.position[1] - eye.z) : 0, was = by.get(rec.type);
        if (!was) by.set(rec.type, { rec, d, n: 1 });
        else { was.n++; if (d < was.d) { was.d = d; was.rec = rec; } }
      }
      return Array.from(by.values(), (t) => ['props:' + t.rec.id, this.nameOf('props', t.rec) + (t.n > 1 ? ' (' + t.n + ')' : '')]).sort((a, b) => a[1].localeCompare(b[1]));
    }

    // ---------------------------------------------------------------- where things stand

    /** The surface under the pointer, not only the terrain. */
    ground(ray) {
      const off = this.drag && this.drag.off, by = this.drag && this.drag.slide;
      if (by && !this.input.locked) { // what hangs goes with the pointer over the screen: to the side, and away or nearer
        const a = (ray.px[0] - by.px[0]) * by.m, b = (by.px[1] - ray.px[1]) * by.m * 1.5, c = this.drag.centre;
        this._hit = null;
        this._seen = '';
        return [c[0] + by.x * b - by.z * a, c[1] + by.z * b + by.x * a];
      }
      if (off) ray = this.render.aim([ray.px[0] - off[0], ray.px[1] - off[1]]);
      const now = performance.now(), busy = this.draft || this.drag || this._press || this.input.wheel || this.input.wasPressed('Mouse0');
      const seen = ray.o.concat(ray.d).map((v) => v.toFixed(4)).join();
      if (seen !== this._seen && (busy || now - this._looked > LOOK_MS)) {
        this._seen = seen;
        this._looked = now;
        this._hit = this.field.surfaceAlong(ray, this.drag || this._press ? this.record : null);
      }
      const h = this._hit && this._mount === 'wall' ? this._hit.wall : this._hit;
      return h ? [h.x, h.z] : null;
    }

    /** What the prop that is held is fixed to: 'wall', 'ceiling' or '' (it stands). */
    get _mount() { return (K.get(this.record && !this.draft ? this.record.type : this.type) || {}).mount || ''; }

    /** Keeps `lift` right for where the record is now; `y` is how high to look from. */
    _settle(rec, y, except) {
      const lift = Math.round(this.field.liftAt(rec.position[0], rec.position[1], y, except) * 100) / 100;
      if (Math.abs(lift) < 0.03) delete rec.lift; else rec.lift = lift;
    }

    /** Hangs `rec` from the ceiling over it, looked for from height `y` up, `over` m above the floor. False if there is none. */
    _hang(rec, y, over, except) {
      const [x, z] = rec.position, hook = this.field.ceilingOver(x, z, y, except);
      if (hook === null) return false;
      const ground = this.terrain.heightAt(x, z), k = rec.scale || 1;
      const drop = (hook - ground - this.field.liftAt(x, z, hook - 0.3, except) - over) / k - K.get(rec.type).body;
      rec.lift = Math.round((hook - ground) * 100) / 100;
      rec.drop = Math.max(LEAST_CHAIN, Math.round(drop * 10) / 10);
      return true;
    }

    /** m from the floor to the lowest point of `rec`, which hangs. */
    _overFloor(rec) {
      const y = this._heightOf(rec), [x, z] = rec.position, floor = this.terrain.heightAt(x, z) + this.field.liftAt(x, z, y - 0.3, rec);
      return Math.round((y - ((rec.drop || Rome.propkit.CHAIN) + K.get(rec.type).body) * (rec.scale || 1) - floor) * 10) / 10;
    }

    /** Puts `rec` on the wall at `w` ({ x, y, z, heading }). */
    _fix(rec, w) {
      rec.position = [this.round(w.x), this.round(w.z)];
      rec.headingDeg = wrap(Math.round(w.heading * 10) / 10);
      rec.lift = Math.round((w.y - this.terrain.heightAt(w.x, w.z)) * 100) / 100;
    }

    _heightOf(rec) { return this.terrain.heightAt(rec.position[0], rec.position[1]) + (rec.lift || 0); }

    transform(start, dx, dz, deg, centre) {
      super.transform(start, dx, dz, deg, centre);
      if (this.drag && this.drag.heading !== undefined) this.record.headingDeg = this.drag.heading;
      if (!dx && !dz) { if (start.lift === undefined) delete this.record.lift; else this.record.lift = start.lift; return; }
      const free = this.drag && this.drag.type === 'free' && this._hit, mount = this._mount;
      if (mount === 'wall') {
        if (free && free.wall) this._fix(this.record, free.wall); else if (free) this._back(start);
        return;
      }
      if (mount === 'ceiling') {
        const over = this.drag ? this.drag.over : this._overFloor(start);
        // looked for from the lamp up, so that it stays under the same roof
        if (!this._hang(this.record, this._heightOf(start) - ((start.drop || Rome.propkit.CHAIN) + 0.05) * (start.scale || 1), over, this.record)) this._back(start);
        return;
      }
      this._settle(this.record, (free ? this._hit.y : this._heightOf(start)) + (free ? 0.3 : STEP_UP), this.record);
    }

    /** From what height the ceiling over `hit` is looked for: from the floor, or from just under it if that is what is pointed at. */
    _from(hit) { return hit.under ? hit.y - 0.3 : hit.y + 0.3; }

    /** Nothing here to fix it to: it stays where it was. */
    _back(start) { for (const key of ['position', 'headingDeg', 'lift', 'drop']) if (start[key] === undefined) delete this.record[key]; else this.record[key] = start[key]; }

    gizmoAt() { return null; }

    /** The green ring that turns the picked prop. What is on a wall looks where the wall does. */
    _turner() {
      const at = this.record && !this.draft && this._mount !== 'wall' && this._eye ? this._ring(this.record, GRIP_PX) : null;
      if (at) at.knob = this.render.metresPerPixel(Math.hypot(at.x - this._eye.x, at.y - this._eye.y, at.z - this._eye.z)) * KNOB_PX;
      return at;
    }

    /** The ring or its knob. On the prop itself only the knob counts: a press there moves it. */
    handleAt(ray) {
      const at = this._turner(), on = at && Rome.gizmo.grip(at, ray.px, (x, y, z) => this.render.toScreen(x, y, z));
      if (!on || !on.part || (on.part === 'ring' && this._hit && this._hit.on === this.record.id)) return null;
      return { type: 'turn', bearing: on.bearing };
    }

    pick(ray, g) {
      const hit = this.render.pickAt(ray.ndc, this.render.viewDistance);
      if (hit && hit.kind === 'props') return ['props', this.plan.get('props', hit.id)];
      let best = null, bestD = NEAR;
      for (const rec of g ? this.plan.records('props') : []) {
        if (!Rome.schema.isPoint(rec.position)) continue;
        const d = Math.hypot(rec.position[0] - g[0], rec.position[1] - g[1]);
        if (d < bestD) { bestD = d; best = rec; }
      }
      return best ? ['props', best] : null;
    }

    select(kind, rec, g) {
      super.select(kind, rec, g);
      const k = rec && K.get(rec.type);
      if (!k || k.hidden) return;
      // the next one is like the one that was picked
      this.type = rec.type;
      this._page(rec.type);
      this.heading = rec.headingDeg || 0;
      this.scale = rec.scale || 1;
      this.burns = rec.burns || '';
      this.tie = !!rec.on;
      if (k.mount === 'ceiling') this.over = this._overFloor(rec);
      this.session.tell();
    }

    // ---------------------------------------------------------------- drawing again: nothing is built, copies are moved

    redraw(force) {
      if (!this._pending && !(force && this._stale)) return;
      this._pending = false;
      this._stale = !force && !!this.drag;
      this._key = '';
      if (this._stale) { this.field.moved(this.record); this.field.follow(true); return; }
      this.field.refresh();
      this.session.tell();
    }

    /** After any change of a prop it is written down how the object it is tied to stands. */
    changed(kind, id) {
      const rec = id ? this.plan.get('props', id) : this.record;
      if (rec) this.plan.ties.stamp(rec);
      super.changed(kind, id);
    }

    /** What `rec` can be tied to, the nearest first, as choices; worked out when it is asked for somewhere else. */
    _objects(rec) {
      const key = rec.id + rec.position + rec.on;
      if (this._near && this._near.key === key) return this._near.list;
      const list = this.plan.ties.near(rec.position[0], rec.position[1], rec).slice(0, OFFERED).map((o) => [o.id, this.nameOfAny(o) + (o.d ? ', ' + Math.max(1, Math.round(o.d)) + ' m away' : '')]);
      const now = rec.on && !list.some((o) => o[0] === rec.on) ? this.plan.ties.find(rec.on) : null;
      if (now) list.unshift([rec.on, this.nameOfAny(now)]);
      else if (rec.on && !list.some((o) => o[0] === rec.on)) list.unshift([rec.on, rec.on + ', which is gone']);
      this._near = { key, list };
      return list;
    }

    nameOfAny({ kind, rec }) { return kind === 'props' ? this.nameOf(kind, rec) : super.nameOf(kind, rec); }

    // ---------------------------------------------------------------- setting down

    startDraft() {
      super.startDraft();
      this.aim = this._last = null;
      this._extra = this._chance();
      this._dress();
      this._seen = '';
    }

    /** Other clothes for the next person than for the last. */
    _dress() { this._chanced = 1 + ((this._chanced + Math.floor(Math.random() * (K.LOOKS - 1))) % K.LOOKS); }

    _chance() { return Math.round((Math.random() * 2 - 1) * this.vary); }

    /** Snapping as it is now: Ctrl switches it for as long as it is held. */
    get _snaps() { return this.session.snap !== this._ctrl; }
    get _ctrl() { return this.input.isDown('ControlLeft') || this.input.isDown('ControlRight'); }

    /** The record of the prop in the hand at [x, z]. */
    make(kind, points) {
      const rec = { id: Rome.schema.nextId(kind, this.plan.records(kind)), type: this.type, position: points[0] };
      const heading = wrap(this.heading + this._extra), at = this.aim || this._hit;
      if (heading) rec.headingDeg = heading;
      if (this.scale !== 1) rec.scale = this.scale;
      const k = K.get(this.type);
      if (k.person) rec.look = this.look || this._chanced;
      if (k.fire && this.burns) rec.burns = this.burns;
      this._bare = false;
      if (k.mount === 'wall') this._fix(rec, at.wall);
      else if (k.mount === 'ceiling') this._bare = !this._hang(rec, this._from(at), this.over, null);
      else this._settle(rec, at ? at.y + 0.05 : -1e3, null);
      return rec;
    }

    joined(g) {
      if (this._mount === 'wall') return g.slice();
      if (!this._snaps || this._onProp()) return super.joined(g);
      return g.map((v) => this.round(Math.round(v / this.step) * this.step));
    }

    /** Something is set on another prop: not moved to the grid, or it would miss a small one. */
    _onProp() {
      const h = this._hit;
      return !!h && h.y - this.terrain.heightAt(h.x, h.z) > 0.35;
    }

    /** Why nothing can be set down at `p`, or ''. */
    _refusal(p) {
      if (!this.plan.built(p[0], p[1])) return 'This part of the city is not built, so nothing can stand here.';
      if (this.field.count >= K.LIMIT.city) return 'The city holds ' + K.LIMIT.city + ' props, which is the most the game loads well.';
      if (this.field.countAt(p[0], p[1]) >= K.LIMIT.chunk) return 'There are ' + K.LIMIT.chunk + ' props in this part of the city already. More would slow the game down here.';
      return '';
    }

    /** One is set down, and the next is in the hand. */
    finishDraft() {
      const p = this.aim ? this.aim.p : this.draft.next;
      if (!p || this._refusal(p)) return;
      const rec = this.make('props', [p]);
      if (this._bare) return;
      this.aim = null;
      this._extra = this._chance();
      this._dress();
      this.message = '';
      this.session.note(this, 'props', rec.id, null);
      this._last = rec.id;
      const house = this.tie && this.plan.ties.house(p[0], p[1]);
      if (house) rec.on = house.id;
      this.plan.addRecord('props', rec);
      this.changed('props', rec.id);
      this.redraw(true);
    }

    /** Undo with a prop in the hand: the last one that was set down goes, and the one in the hand stays. */
    draftBack() {
      const s = this.session, last = s.done[s.done.length - 1];
      if (this.aim) { this.aim = null; return; }
      if (!last || last.mode !== this || last.before !== null) return;
      s.undo();
      this.draft = { points: [] };
      s.tell();
    }

    remove() {
      if (this.draft) this.cancel(); else super.remove();
    }

    cancel() {
      if (this.aim) { this.aim = null; return; }
      const last = this.draft && this._last && this.plan.get('props', this._last);
      super.cancel();
      if (this.draft) return;
      this.field.setGhost(null);
      if (last) this.select('props', last); // so that it can be turned or moved at once
    }

    leave() {
      this.aim = null;
      super.leave();
      this.field.setGhost(null);
    }

    // ---------------------------------------------------------------- the pointer

    _mouse(ray, g) {
      const click = this.input.wasPressed('Mouse0');
      if (this.draft) return this._hand(ray, g, click);
      if (!click || this.drag || this._press || this.handleAt(ray)) return super._mouse(ray, g);
      const found = this.pick(ray, g);
      if (!found) { if (this.record) this.select(this.kind, null); return; }
      if (found[1] !== this.record) this.select('props', found[1]);
      this._press = { g: g || found[1].position, px: ray.px }; // and it is held at once
    }

    /** The prop in the hand: it follows the pointer, stands when the button goes down, and is aimed until it is let go. */
    _hand(ray, g, click) {
      if (this.aim) {
        if (this.input.isDown('Mouse0')) this._aimAt(ray); else this.finishDraft();
      } else {
        const p = (this.draft.next = g ? this.joined(g) : null);
        if (click && p && !this._refusal(p)) this.aim = Object.assign({}, this._hit, { p, px: ray.px });
      }
      const p = this.aim ? this.aim.p : this.draft.next, bare = this._bare;
      const rec = p && this.make('props', [p]);
      if (rec && this._bare) this.aim = null; // no ceiling to hang it from
      this.field.setGhost(rec, !!p && !this._bare && !this._refusal(p));
      if (bare !== this._bare) this.session.tell();
    }

    /** Turns the front of the prop that is being set down to where the pointer is, on the level it stands on. */
    _aimAt(ray) {
      if (this._mount) return;
      const { p, y, px } = this.aim, { o, d } = ray, s = (y - o[1]) / d[1];
      const x = o[0] + d[0] * s - p[0], z = o[2] + d[2] * s - p[1];
      const far = this.input.locked ? Math.hypot(x, z) > 0.6 : Math.hypot(ray.px[0] - px[0], ray.px[1] - px[1]) > AIM_PX;
      if (!far || !(s > 0) || Math.hypot(x, z) < 0.1) return;
      const deg = (Math.atan2(x, -z) * 180) / Math.PI, by = this._snaps ? AIM : 1, heading = wrap(Math.round(deg / by) * by);
      this._extra = 0;
      if (heading === this.heading) return;
      this.heading = heading;
      this.session.tell();
    }

    /** The picked prop is held: dragged or pressed on, or the pointer is on it or within the ring round it. */
    _held(ray) {
      if (!this.record) return false;
      if (this.drag || this._press || (this._hit && this._hit.on === this.record.id)) return true;
      const at = this._turner() || this._ring(this.record), on = at && Rome.gizmo.grip(at, ray.px, (x, y, z) => this.render.toScreen(x, y, z));
      return !!on && (on.inside || !!on.part);
    }

    _dolly(t, ray, g) {
      const looking = !this.input.locked && this.input.isDown('Mouse2');
      if (looking || !(this.draft || this._held(ray))) return super._dolly(t, ray, g);
      if (this.input.notches) this._turn(this.input.notches);
    }

    /** One step round, clockwise if `dir` is above 0. */
    turn(dir) { this._turn(Math.sign(dir)); }

    /** Turns the prop in the hand, or the picked one, by `n` steps, onto a whole step. */
    _turn(n) {
      if (this.drag && this.drag.type === 'turn') return;
      const by = this._ctrl ? FINE : TURN, next = (h) => wrap((Math.round(h / by) + n) * by);
      const rec = this.record;
      if (!rec) {
        this.heading = next(this.heading);
        return this.session.tell();
      }
      const heading = this.heading = next(rec.headingDeg || 0);
      const put = () => { if (heading) rec.headingDeg = heading; else delete rec.headingDeg; };
      if (this.drag) {
        this.drag.heading = heading;
        put();
        return this.changed();
      }
      const s = this.session, now = performance.now();
      if (!this._spin || s.done[s.done.length - 1] !== this._spin || now - this._spinAt > SPIN_ONE) {
        this.note();
        this._spin = s.done[s.done.length - 1];
      }
      this._spinAt = now;
      put();
      this.changed();
      this.redraw(true);
    }

    /**
     * The prop is moved by its foot, wherever on it it was taken: the pointer looks past it by as much as it was off the
     * foot. If the foot cannot be seen, the prop moves as far as the pointer does over what is behind it.
     */
    beginDrag(handle, ray) {
      if (handle.type === 'turn') {
        const at = this._turner(), eye = this._eye, a = (handle.bearing * Math.PI) / 180, away = Math.sin(a) * (at.x - eye.x) - Math.cos(a) * (at.z - eye.z);
        this.note();
        this.drag = { type: 'turn', start: JSON.parse(JSON.stringify(this.record)), at, px: ray.px, from: handle.bearing, far: away > 0, round: Math.abs(eye.y - at.y) > STEEP * Math.hypot(at.x - eye.x, at.z - eye.z) };
        return;
      }
      const rec = this.record, c = rec.position.slice(), foot = this.field.footOf(rec);
      this.note();
      const hangs = this._mount === 'ceiling', over = hangs ? this._overFloor(rec) : 0;
      const drag = this.drag = { type: 'free', over, start: JSON.parse(JSON.stringify(rec)), centre: c, now: c, grab: [0, 0], off: null };
      if (hangs) {
        const eye = this._eye, d = this.render.camera.getWorldDirection(new THREE.Vector3()), n = Math.hypot(d.x, d.z) || 1;
        drag.slide = { px: ray.px, x: d.x / n, z: d.z / n, m: this.render.metresPerPixel(Math.hypot(foot.x - eye.x, foot.y - eye.y, foot.z - eye.z)) };
        if (!this.input.locked) return;
      }
      const px = foot && this.render.toScreen(foot.x, foot.y, foot.z), at = px && this.field.surfaceAlong(this.render.aim(px), rec);
      if (at && Math.hypot(at.x - c[0], at.z - c[1]) < 0.5) drag.off = [ray.px[0] - px[0], ray.px[1] - px[1]];
      else {
        const behind = this.field.surfaceAlong(ray, rec);
        if (behind) drag.grab = [behind.x - c[0], behind.z - c[1]];
      }
      this._seen = '';
    }

    /** Turns the picked prop by its ring: its place on the ring stays under the pointer. */
    dragTo(ray, g) {
      const d = this.drag;
      if (d.type !== 'turn') return super.dragTo(ray, g);
      let by;
      if (d.round || this.input.locked) {
        const { o, d: r } = ray, s = (d.at.y - o[1]) / r[1], x = o[0] + r[0] * s - d.at.x, z = o[2] + r[2] * s - d.at.z;
        if (!(s > 0) || Math.hypot(x, z) < d.at.r * 0.15) return; // over the middle it would jump
        by = (Math.atan2(x, -z) * 180) / Math.PI - d.from;
      } else by = (ray.px[0] - d.px[0]) * (d.far ? SIDEWAYS : -SIDEWAYS);
      const step = this._snaps ? AIM : 1, rec = this.record, heading = wrap(Math.round(((d.start.headingDeg || 0) + by) / step) * step);
      if (heading === (rec.headingDeg || 0) || (Math.abs(wrap(by + 180) - 180) < step / 2 && !d.turned)) return; // only taken hold of
      d.turned = true;
      this.heading = heading;
      if (heading) rec.headingDeg = heading; else delete rec.headingDeg;
      this.changed();
      this.session.tell();
    }

    /** A ring with a pointer to the front round what is held, and a pale one round what a press would take. */
    _markers() {
      const P = Rome.palette, f = this.field, world = this.factories;
      if (!this._marks) this._marks = [Rome.gizmo.footprint(), Rome.gizmo.footprint()].map((m) => ({ m, id: world.editOverlay(m.group) }));
      const [held, near] = this._marks.map((k) => k.m), hand = this.draft && f.ghost;
      const over = !this.draft && !this.drag && this._hit && this._hit.on, rec = over && this.plan.get('props', over);
      const turner = hand ? null : this._turner(), taken = this.drag ? this.drag.type === 'turn' : !!this.hot;
      held.place(turner || this._ring(hand ? hand.rec : this.record), !hand ? (turner && !taken ? P.gizmoRing : P.roadHandleHot) : f.ghostOk ? P.gizmoRing : P.gizmoX);
      near.place(this._ring(rec !== this.record && rec), P.roadHandle);
    }

    /** The ring of `rec` for world/gizmo.js: a little outside it, and never too small to see. */
    _ring(rec, least) {
      const at = rec && this.field.footOf(rec), eye = this._eye;
      if (!at) return null;
      const dist = eye ? Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) : 0;
      at.r = Math.max(at.r * 1.1 + 0.1, this.render.metresPerPixel(dist) * (least || RING_PX));
      return at;
    }

    _drop() {
      super._drop();
      for (const k of this._marks || []) this.factories.world.destroy(k.id);
      this._marks = null;
    }

    // ---------------------------------------------------------------- the choices

    /** Chosen in the list: it is in the hand. */
    _take(type) {
      if (type !== this.type) this.burns = '';
      this.type = type;
      this._page(type);
      if (this.draft) this.session.tell(); else this.startDraft();
    }

    _type(type) {
      if (!this.record) return this._take(type);
      this.type = type;
      this._page(type);
      this.burns = '';
      this.change((rec) => {
        const mount = this._mount, now = K.get(type).mount || '';
        if (type !== rec.type) for (const key of ['name', 'category', 'tag', 'burns']) delete rec[key]; // they were those of the other thing
        const y = this._heightOf(rec);
        rec.type = type;
        if (!K.get(type).person) delete rec.look;
        if (now === mount) return;
        delete rec.drop;
        if (now === 'ceiling') this._hang(rec, y + 0.3, OVER, rec); else if (!now) this._settle(rec, y, rec);
      });
    }

    /** When the picked lamp burns, or the next ones; day and night is not written down. */
    _burns(v) {
      this.burns = v === 'always' ? '' : v;
      if (this.record) this.change((rec) => { if (this.burns) rec.burns = this.burns; else delete rec.burns; }); else this.session.tell();
    }

    /** How high over the floor the picked lamp hangs, or the next ones: the hook stays, the chain is longer or shorter. */
    _over(v) {
      this.over = Math.max(0, Math.round(v * 10) / 10);
      if (!this.record) return this.session.tell();
      this.change((rec) => { rec.drop = Math.max(LEAST_CHAIN, Math.round(((rec.drop || Rome.propkit.CHAIN) - (this.over - this._overFloor(rec)) / (rec.scale || 1)) * 10) / 10); });
    }

    /** The props in the list: those of the group, or those that match what is searched for, by title first. */
    _listed() {
      const words = this.query.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) return K.inGroup(this.group);
      const has = (text) => words.every((w) => text.toLowerCase().includes(w));
      const groups = new Map(K.GROUPS), all = K.names.map((n) => K.get(n));
      const named = all.filter((k) => has(k.title));
      return named.concat(all.filter((k) => !named.includes(k) && has([k.title, k.about, groups.get(k.group)].join(' '))));
    }

    /** The list goes to the group of `type`, unless it shows them all. */
    _page(type) { if (this.group !== K.ALL) this.group = K.get(type).group; }

    _group(group) {
      this.query = '';
      this.group = group;
      // a picked prop keeps its type until another is chosen
      if (!this.record && group !== K.ALL) this.type = K.inGroup(group)[0].key;
      this.session.tell();
    }

    _scale(v) {
      v = Math.max(0.5, Math.min(2, Math.round(v * 10) / 10));
      this.scale = v;
      if (this.record) this.change((rec) => { if (v === 1) delete rec.scale; else rec.scale = v; }); else this.session.tell();
    }

    /** The clothes of the picked person, or of the next ones (0: each other ones). */
    _look(v) {
      if (this.record) return this.change((rec) => { rec.look = v; });
      this.look = v;
      this.session.tell();
    }

    _heading(v) {
      v = wrap(this.round(v));
      this.heading = v;
      this._extra = 0;
      if (this.record) this.change((rec) => { if (v) rec.headingDeg = v; else delete rec.headingDeg; }); else this.session.tell();
    }

    keys(input) {
      const hit = (c) => input.wasPressed(c);
      const next = (list, now, by) => list[(Math.max(0, list.indexOf(now)) + by + list.length) % list.length];
      const types = this._listed().map((k) => k.key), groups = K.PAGES.map((g) => g[0]);
      if (types.length && Rome.keys.pressed(input, 'edit.before')) this._type(next(types, this.type, -1));
      if (types.length && Rome.keys.pressed(input, 'edit.after')) this._type(next(types, this.type, 1));
      if (Rome.keys.pressed(input, 'edit.group-')) this._group(next(groups, this.group, -1));
      if (Rome.keys.pressed(input, 'edit.group+')) this._group(next(groups, this.group, 1));
      if (Rome.keys.pressed(input, 'edit.less')) this._scale(this.scale - 0.1);
      if (Rome.keys.pressed(input, 'edit.more')) this._scale(this.scale + 0.1);
      if (this.draft) { // with one picked the shared mode turns it
        if (Rome.keys.pressed(input, 'edit.left')) this.turn(-1);
        if (Rome.keys.pressed(input, 'edit.right')) this.turn(1);
      }
    }

    controls() {
      const r = this.record, k = K.get(r ? r.type : this.type) || K.get(this.type), found = this._listed();
      const list = [
        { label: 'Search all props', search: this.query, set: (v) => { this.query = v; this.session.tell(); }, enter: () => { const [first] = this._listed(); if (this.query && first) this._take(first.key); } },
        { label: 'Group', keys: '{edit.group-} {edit.group+}', options: this.query ? [['', 'Found in all groups']].concat(K.PAGES) : K.PAGES, menu: true, value: this.query ? '' : this.group, set: (v) => { if (v) this._group(v); } },
        { label: found.length ? 'Prop' : 'No prop is called that', keys: '{edit.before} {edit.after}', options: found.map((t) => [t.key, t.title]), picture: (v) => ({ prop: v }), value: r ? r.type : this.type, set: (v) => this._take(v) },
        { note: k.about },
      ];
      if (k.known || k.assumed) list.push({ note: k.known ? 'Known: ' + k.known : 'Assumed. ' + k.assumed });
      if (k.person) {
        const looks = Array.from({ length: K.LOOKS }, (_, i) => [i + 1, 'Clothes ' + (i + 1)]);
        list.push({ label: 'Clothes', options: r ? looks : [[0, 'Each one other clothes']].concat(looks), picture: (v) => (v ? { prop: k.key, look: v } : null), value: r ? r.look || 1 : this.look, set: (v) => this._look(v) });
      }
      if (k.fire && !k.person) list.push({ label: 'Burns', options: [['always', 'Day and night'], ['dark', 'After dark']], value: (r ? r.burns : this.burns) || 'always', set: (v) => this._burns(v) });
      if (k.mount === 'ceiling') list.push({ label: 'Height over the floor', number: r ? this._overFloor(r) : this.over, unit: 'm', set: (v) => this._over(v) });
      if (k.mount !== 'wall' || r) list.push(
        { label: 'Heading', keys: '{edit.left} {edit.right}', number: r ? r.headingDeg || 0 : this.heading, unit: '°', set: (v) => this._heading(v) });
      if (r && k.mount !== 'wall') list.push({ label: 'Turn it', options: [[-90, '−90°'], [-15, '−15°'], [15, '+15°'], [90, '+90°']], value: null, set: (v) => this._heading((r.headingDeg || 0) + v) });
      list.push(
        { label: 'Size', keys: '{edit.less} {edit.more}', step: 0.1, value: r ? r.scale || 1 : this.scale, text: Math.round((r ? r.scale || 1 : this.scale) * 100) + ' %', set: (v) => this._scale(v) });
      if (!r) list.push({ label: 'Tie each next one', options: [[0, 'To nothing'], [1, 'To the building it is in']], value: this.tie ? 1 : 0, set: (v) => { this.tie = !!v; this.session.tell(); } });
      if (!r && !k.mount) list.push({ label: 'Turn each next one', options: [[0, 'The same'], [10, 'A little'], [180, 'Any way']], value: this.vary, set: (v) => { this.vary = v; this._extra = this._chance(); this.session.tell(); } });
      if (r) {
        list.push({ label: 'Tied to', options: [['', 'Nothing']].concat(this._objects(r)), menu: true, value: r.on || '', set: (v) => this.change((rec) => { if (v) rec.on = v; else delete rec.on; }) });
        if (r.on) list.push({ note: 'It moves, turns and rises with it.' });
        if (k.mount !== 'ceiling') list.push({ label: 'Height above the ground', number: r.lift || 0, unit: 'm', set: (v) => this.change((rec) => { if (v) rec.lift = this.round(v); else delete rec.lift; }) });
        list.push(
          { label: 'Another like it', button: 'Take a copy', set: () => this.startDraft() });
      }
      return list;
    }

    hint() {
      const p = this.draft && (this.aim ? this.aim.p : this.draft.next), mount = this._mount;
      if (this.draft && mount === 'wall' && !this.aim) return (p && this._refusal(p)) || K.get(this.type).title + ' in the hand. ' + (p ? 'Click to fix it to this wall.' : 'Point at a wall to fix it to.');
      if (this.draft && mount === 'ceiling' && !this.aim) return (p && this._refusal(p)) || K.get(this.type).title + ' in the hand. ' + (p && !this._bare ? 'Click to hang it here.' : 'There is nothing over this place to hang it from. Point at a ceiling, an arch or a roof, or at the floor under one.');
      if (this.aim) return 'Drag to where its front should look, then let go.';
      if (this.draft) return (p && this._refusal(p)) || K.get(this.type).title + ' in the hand. Click where ' + (K.get(this.type).person ? 'to put them.' : 'it should stand.');
      if (this.drag && this.drag.type === 'turn') return 'Heading ' + Math.round(this.record.headingDeg || 0) + '°. Let go when it stands right.';
      if (this.drag) return 'It follows the pointer. Let go to put it down.';
      return this.record ? (this._mount === 'wall' ? 'Drag it to move it.' : 'Drag it to move it. Drag the green ring to turn it, or roll the wheel with the pointer inside the ring.') : 'Choose a prop at the left, then click where it should stand. Drag one that is there to move it.';
    }

    help() {
      const wheel = [['Turn ' + TURN + '°', 'Wheel'], ['Turn ' + FINE + '°', 'Ctrl + wheel']];
      if (this.draft && this._mount) return [['Place', 'Click'], ...(this._mount === 'wall' ? [] : wheel), ['Next in the list', '{edit.before} {edit.after}'], ['Take back the last', 'Ctrl+Z'], ['Put away', 'Right click']];
      if (this.aim) return [['Place', 'Let go'], ['Aim finely', 'Ctrl'], ['Not here', 'Right click']];
      if (this.draft) return [['Place', 'Click'], ['Place and aim', 'Press and drag'], ...wheel, ['Next in the list', '{edit.before} {edit.after}'], ['Take back the last', 'Ctrl+Z'], ['Put away', 'Right click']];
      if (this.drag && this.drag.type === 'turn') return [['Keep it so', 'Let go'], [this.session.snap ? 'Turn finely' : 'Turn by ' + AIM + '°', 'Ctrl'], ['Back to how it was', 'Right click']];
      if (this.drag) return [['Put down', 'Let go'], ...wheel, ['Back to where it was', 'Right click']];
      return this.record ? [['Move', 'Drag'], ...(this._mount === 'wall' ? [] : [['Turn', 'Drag the ring']]), ...wheel, ['Another like it', 'N'], ['Delete', 'Del'], ['Let go of it', 'Esc']] : [];
    }

    levelling() {
      const n = this.field.count;
      return n ? n + (n === 1 ? ' prop' : ' props') + ' in the city.' : '';
    }
  }

  Rome.systems.PropEditSystem = PropEditSystem;
})(window.Rome);
