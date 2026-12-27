/**
 * FlatSystem: puts the flats near the camera (flats/fit.js `store`) into the world, a few at a time and a few milliseconds a frame: the mesh of the stair and
 * the room, its solids, the tenant and the light of their lamp. What stands in its place in the chunk is folded away meanwhile, and unfolded when it goes.
 * The system is there only while the flats are switched on (ui/flats-gate.js).
 */
(function (Rome) {
  'use strict';

  const NEAR = 16, KEEP = 6; // m from the camera to the walls of a flat: it comes this near, and goes that much further off
  const MOST = 6; // at once, the nearest
  const AT_ONCE = 3; // m: one so near is finished in the same frame, since its floors have to be there
  const FAST = 25; // m/s: nothing new is built for a camera that flies by
  const BUDGET = 3; // ms a frame
  const LAMP = 0.6, LIT = 7; // m across: the glow of a lamp; it is lit for who is this near, as lamplight goes through walls
  const AWAY = 7; // one tenant in so many is out

  class FlatSystem {
    constructor(game) {
      this.name = 'Flats';
      this.order = Rome.SystemOrder.Crowd - 1;
      this.game = game;
      this.open = new Map(); // Flat -> { entity, mesh of the chunk, kept, tenant, lit }
      this._job = null; // the one being built: { flat, mesh, steps }
      this._since = 1e9;
      this._was = null;
    }

    update(dt, world) {
      const target = world.first(['CameraTarget', 'Transform']);
      if (!target) return;
      const t = target[2];
      this._since += dt;
      if (this._since >= 0.2) { this._look(t, this._since); this._since = 0; }
      if (this._job) this._work(this._job.flat.distance(t.x, t.y, t.z) < AT_ONCE ? Infinity : BUDGET);
    }

    /** Lets go of what is far or whose chunk has gone, and begins with the nearest that is missing. */
    _look(t, dt) {
      const near = [], here = new Set(), was = this._was, speed = was ? Math.hypot(t.x - was.x, t.y - was.y, t.z - was.z) / dt : 0;
      this._was = { x: t.x, y: t.y, z: t.z };
      for (const { mesh, list } of Rome.flatkit.store.values()) for (const flat of list) {
        const d = flat.distance(t.x, t.y, t.z), has = this.open.has(flat);
        if (has) here.add(flat);
        if (d < NEAR + (has ? KEEP : 0)) near.push({ flat, mesh, d: d - (has ? 1 : 0) });
      }
      near.sort((a, b) => a.d - b.d);
      near.length = Math.min(near.length, MOST);
      for (const flat of [...this.open.keys()]) if (!here.has(flat) || !near.some((n) => n.flat === flat)) this._close(flat);
      if (this._job && !near.some((n) => n.flat === this._job.flat && n.mesh === this._job.mesh)) this._job = null;
      for (const { flat, d } of near) if (this.open.has(flat)) this._people(flat, d + 1);
      const next = near.find((n) => !this.open.has(n.flat));
      if (next && (!this._job || next.flat !== this._job.flat) && (speed < FAST || next.d < AT_ONCE)) this._job = { flat: next.flat, mesh: next.mesh, steps: next.flat.steps(this.game.render.planMaterial) };
    }

    _work(budget) {
      const { flat, mesh, steps } = this._job, start = performance.now();
      let r;
      do { r = steps.next(); } while (!r.done && performance.now() - start < budget);
      if (!r.done) return;
      this._job = null;
      const g = this.game, room = r.value;
      g.collision.add('flat:' + flat.id, room.userData.collision);
      this.open.set(flat, { entity: g.world.create({ Renderable: Rome.C.Renderable({ object: room }) }), mesh, kept: fold(mesh, flat.hide), tenant: false, lit: false });
      this._since = 1e9; // the next one
    }

    /** The tenant, once there is place in the crowd, and the light of the lamp while somebody is there to see it. */
    _people(flat, d) {
      const o = this.open.get(flat), g = this.game, key = 'flat:' + flat.id, who = Rome.flatkit.tenantOf(flat), lit = d < LIT;
      if (!o.tenant && who && (flat.rec || flat.seed % AWAY)) {
        const { tenant } = Rome.flatkit.spots(flat), p = flat.at(tenant[0], flat.room.y, tenant[1]), door = flat.at(0, 0, 0), into = flat.at(1, 0, 0);
        const rec = Object.assign({ looks: 'visitors' }, who, { id: 'flat-' + flat.id, position: [p[0], p[2]], above: p[1] - g.terrain.heightAt(p[0], p[2]), headingDeg: (Math.atan2(door[0] - into[0], into[2] - door[2]) * 180) / Math.PI });
        o.tenant = !!g.crowd.add(key, new Rome.characters.Character(rec, g.terrain), Rome.clock.t);
      }
      if (lit === o.lit) return;
      o.lit = lit;
      const { flame } = Rome.flatkit.spots(flat);
      if (lit && flame) g.particles.set(key, [{ t: 'lamp', x: flame[0], y: flame[1], z: flame[2], s: LAMP }], true);
      else g.particles.remove(key);
    }

    _close(flat) {
      const o = this.open.get(flat), g = this.game, key = 'flat:' + flat.id;
      this.open.delete(flat);
      g.world.destroy(o.entity);
      g.collision.remove(key);
      if (o.tenant) g.crowd.dropChunk(key);
      if (o.lit) g.particles.remove(key);
      unfold(o.mesh, flat.hide, o.kept);
    }

    /** Everybody out. A player who is up there is set down on the street before the door, as the floor goes from under them. */
    close() {
      const g = this.game, t = g.world.get(g.player, 'Transform'), v = g.world.get(g.player, 'Velocity');
      this._job = null;
      for (const flat of [...this.open.keys()]) {
        if (flat.holds(t.x, t.y, t.z)) {
          const p = flat.at(0.6, 0, -1.2), h = g.terrain.heightAt(p[0], p[2]);
          t.x = p[0]; t.z = p[2];
          t.y = Math.max(h, g.collision.groundAt(p[0], p[2], h + 1));
          if (v) v.x = v.y = v.z = 0;
        }
        this._close(flat);
      }
    }
  }

  /** Folds the triangles `runs`, [from, to] each, of a mesh up into points, so that they are not drawn. Returns where their corners were. */
  function fold(mesh, runs) {
    const at = mesh.geometry.getAttribute('position'), kept = runs.map(([a, b]) => at.array.slice(a * 9, b * 9));
    for (const [a, b] of runs) for (let i = a * 9; i < b * 9; i += 3) at.array.copyWithin(i, a * 9, a * 9 + 3);
    sent(at, runs);
    return kept;
  }

  function unfold(mesh, runs, kept) {
    const at = mesh.geometry.getAttribute('position');
    if (!at || !at.array) return; // the chunk has gone
    runs.forEach(([a], i) => at.array.set(kept[i], a * 9));
    sent(at, runs);
  }

  function sent(at, runs) {
    for (const [a, b] of runs) at.addUpdateRange(a * 9, (b - a) * 9);
    at.needsUpdate = true;
  }

  Object.assign(Rome.flatkit, { System: FlatSystem, fold, unfold });
})(window.Rome);
