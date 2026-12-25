/**
 * DoorSystem: the doors and gates near the camera (world/doors.js). It looks twice a second which
 * there are, swings those that are opened or shut, keeps their leaves solid, and says which one the player stands at (`near`).
 * V opens or shuts that one, and so does the button for what one can do here (actions.js). A door stands as its house leaves it, by the hour; what the player did
 * holds until they are settings.forget away.
 */
(function (Rome) {
  'use strict';

  const KEY = 'KeyV';
  const HANDLE = 1.3; // m over the floor where the button hangs
  const settings = {
    shown: 300, houses: 150, // m from the camera within which the doors of landmarks and of houses are drawn
    solid: 60, // m within which they stop a body
    forget: 90, // m
    lean: 2.4, // m one can stand from the wall beyond the sweep of the leaves
    side: 0.6, // m beside the opening
    up: 2.5, // m over or under its floor
    frame: 0.3, // m round the opening that still count as aiming at the door
    clear: 0.5, // m from the plane of the door in which a body keeps it from shutting
  };
  const PLAYER = ['PlayerControlled', 'Transform'];

  class DoorSystem {
    constructor(plan, terrain, collision, input, field, game) {
      this.name = 'Doors';
      this.order = Rome.SystemOrder.Doors;
      Object.assign(this, { plan, terrain, collision, input, field, game });
      this.all = new Map(); // door id -> { d, open, goal, asked (the player's wish: true, false, or null), solid (how open the collider has it, or null) }
      this.landmarks = new Map(); // record -> { at, doors }
      this.near = null; // the one V works on: { d, open, blocked }
      this._since = 1e9;
      this._ahead = new THREE.Vector3();
    }

    /** True if door `d` stands open at this hour with nobody touching it, or because somebody comes home. */
    openNow(d) {
      const hour = Rome.sky ? Rome.sky.hour : 12, S = Rome.doors.settings;
      return (d.day && hour >= S.opens && hour < S.shuts) || d.called > Rome.clock.t;
    }

    _doorsOf(rec) {
      const at = [rec.modelId, rec.position, rec.headingDeg].join(); // changes when the record is moved in the builder
      let l = this.landmarks.get(rec);
      if (!l || l.at !== at) this.landmarks.set(rec, (l = { at, doors: Rome.doors.ofLandmark(rec, this.terrain) }));
      return l.doors;
    }

    /** Which doors are near the camera at `t`, and which of them are solid. */
    _look(t) {
      const here = new Map(), S = settings;
      const add = (d, far) => { const q = Math.hypot(d.x - t.x, d.y - t.y, d.z - t.z); if (q < far) here.set(d.id, [d, q]); };
      for (const rec of this.plan.records('landmarks')) {
        if (!Rome.doors.MODELS[rec.modelId] || !Rome.schema.isPoint(rec.position) || !this.plan.builtRecord(rec)) continue;
        if (Math.hypot(rec.position[0] - t.x, rec.position[1] - t.z) < S.shown + 150) for (const d of this._doorsOf(rec)) add(d, S.shown);
      }
      for (const list of Rome.doors.store.chunks.values()) if (Math.hypot(list[0].x - t.x, list[0].z - t.z) < S.houses + this.plan.chunkSize * 1.5) for (const d of list) add(d, S.houses);
      for (const [id, s] of this.all) if (!here.has(id)) { this._firm(s, null); this.all.delete(id); this._moved = true; }
      for (const [id, [d, q]] of here) {
        let s = this.all.get(id);
        if (!s || s.d !== d) {
          const goal = s ? s.goal : +this.openNow(d);
          if (s) this._firm(s, null);
          this.all.set(id, (s = { d, open: goal, goal, asked: s ? s.asked : null, solid: null }));
          this._moved = true;
        }
        if (q > S.forget) s.asked = null;
        const goal = +(s.asked === null ? this.openNow(d) : s.asked);
        if (goal !== s.goal && (goal || !this._inTheWay(d, this._body))) this._send(s, goal);
        if (q > S.solid) this._firm(s, null);
        else if (s.open === s.goal && s.solid !== s.open) this._firm(s, s.open);
      }
    }

    /** The leaves of `s` as something solid, as far open as `open`; null: not at all. */
    _firm(s, open) {
      if (s.solid === open) return;
      s.solid = open;
      if (open === null) this.collision.remove('door:' + s.d.id);
      else this.collision.add('door:' + s.d.id, Rome.doors.solid(s.d, open));
    }

    _send(s, goal) {
      s.goal = goal;
      this._firm(s, null); // nothing is caught between moving leaves
      const a = this.game.audio, d = s.d;
      if (a) a.work(goal || d.h > 4 ? 'creak' : 'door', d.x, d.y + 1.4, d.z);
    }

    /** Where `p` is from door `d`: along the opening from its middle, and out of the house from its plane. */
    _from(d, p) {
      const x = p.x - d.x, z = p.z - d.z;
      return [x * d.ax + z * d.az, x * d.ox + z * d.oz];
    }

    _inTheWay(d, p) {
      if (!p || Math.abs(p.y - d.y) > settings.up) return false;
      const [a, n] = this._from(d, p);
      return Math.abs(a) < d.w / 2 + 0.3 && Math.abs(n) < settings.clear;
    }

    /** The door that the player at `p` stands before, or in, and looks towards. */
    _reach(p) {
      const S = settings, lx = Math.sin(p.yaw), lz = -Math.cos(p.yaw);
      let best = null, least = Infinity;
      for (const s of this.all.values()) {
        const d = s.d, [a, n] = this._from(d, p), far = Math.abs(n);
        if (Math.abs(p.y - d.y) > S.up || Math.abs(a) > d.w / 2 + S.side || far > S.lean + Rome.doors.reach(d)) continue;
        const x = d.x - p.x, z = d.z - p.z, q = Math.hypot(x, z);
        if (far > 0.9 && (x * lx + z * lz) / q < 0.25) continue;
        if (q < least) { least = q; best = s; }
      }
      return best;
    }

    /** True while the middle of the view is on the opening of door `d`, or its frame. */
    _aimed(d) {
      const cam = this.game.render.camera, look = cam.getWorldDirection(this._ahead), [a, n] = this._from(d, cam.position), F = settings.frame;
      const t = -n / (look.x * d.ox + look.z * d.oz); // m along the view to the plane of the door
      if (!(t > 0 && t < Infinity)) return false;
      const y = cam.position.y + look.y * t - d.y;
      return Math.abs(a + (look.x * d.ax + look.z * d.az) * t) < d.w / 2 + F && y > -F && y < d.h + F;
    }

    /** Opens the door the player stands at, or shuts it. */
    use() {
      const s = this.near && !this.near.blocked && this.all.get(this.near.d.id);
      if (!s) return;
      s.asked = !s.goal;
      this._send(s, +s.asked);
    }

    /** The door one stands at, as something to do. */
    actions() {
      if (!this.near) return [];
      const { d, open, blocked } = this.near, what = d.noun === 'door' && d.leaves > 1 && d.kind === 'landmarks' ? 'doors' : d.noun, it = what === 'doors' ? 'them' : 'it';
      const line = blocked ? 'Step out of the doorway to shut ' + it : (open ? 'Shut' : 'Open') + ' the ' + what + ' of ' + d.of;
      return [{ id: 'door:' + d.id, rank: 2, verb: '', line, small: true, idle: blocked, aimed: this._aimed(d), at: [d.x, d.y + HANDLE, d.z], open: () => this.use() }];
    }

    update(dt, world) {
      const eye = world.first(['CameraTarget', 'Transform']), player = world.first(PLAYER);
      if (!eye) return;
      this._body = player && player[2];
      this._since += dt;
      if (this._since >= 0.5) { this._since = 0; this._look(eye[2]); }
      const s = this._body && Rome.ui.gamesOpen(this.game) ? this._reach(this._body) : null;
      this.near = s && { d: s.d, open: !!s.goal, blocked: !!s.goal && this._inTheWay(s.d, this._body) };
      if (this.input.wasPressed(KEY)) this.use();
      for (const m of this.all.values()) {
        if (m.open === m.goal) continue;
        const step = dt / (0.9 + m.d.h * 0.13); // heavier ones are slower
        m.open = m.goal ? Math.min(1, m.open + step) : Math.max(0, m.open - step);
        this._moved = true;
        if (m.open !== m.goal) continue;
        this._firm(m, m.open);
        if (this.game.audio) this.game.audio.work(m.d.h > 4 ? 'crate' : 'door', m.d.x, m.d.y + 1.4, m.d.z);
      }
      if (!this._moved) return;
      this._moved = false;
      this.field.show([...this.all.values()].map((m) => ({ d: m.d, open: m.open * m.open * (3 - 2 * m.open) })));
    }
  }

  Rome.systems.DoorSystem = DoorSystem;
})(window.Rome);
