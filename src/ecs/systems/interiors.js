/**
 * InteriorSystem: loads what stands in the rooms of a building (world/interiors.js) as the camera comes near it, and drops
 * it when the camera has gone. It looks twice a second, does one building a time, and builds it a few milliseconds a frame.
 */
(function (Rome) {
  'use strict';

  class InteriorSystem {
    constructor(plan, terrain, factories) {
      this.name = 'Interiors';
      this.order = Rome.SystemOrder.Interiors;
      this.plan = plan;
      this.terrain = terrain;
      this.factories = factories;
      this.loaded = new Map(); // landmark id -> { entity, at }
      this._since = 1e9;
      this._job = null; // the one being built: { id, at, steps }
    }

    /** Metres from the point to the building's footprint box, its height above the ground counted in. */
    distance(rec, x, z, h) {
      const b = Rome.modelBox(rec.modelId);
      if (!b) return Infinity;
      const a = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), dx = x - rec.position[0], dz = z - rec.position[1];
      const px = dx * c + dz * s, pz = -dx * s + dz * c;
      return Math.hypot(Math.max(b.x0 - px, 0, px - b.x1), Math.max(b.z0 - pz, 0, pz - b.z1), h);
    }

    /** Goes on with the building in hand until the frame's share of time is spent. */
    work() {
      const job = this._job, start = performance.now();
      let r;
      do { r = job.steps.next(); } while (!r.done && performance.now() - start < Rome.interiors.settings.budget);
      if (!r.done) return;
      const old = this.loaded.get(job.id);
      if (old) this.factories.unloadInterior(old.entity); // it was moved
      this.loaded.set(job.id, { entity: r.value, at: job.at });
      this._job = null;
    }

    update(dt, world) {
      this._since += dt;
      if (this._job) this.work();
      if (this._since < 0.5) return;
      this._since = 0;
      const target = world.first(['CameraTarget', 'Transform']);
      if (!target) return;
      const t = target[2], S = Rome.interiors.settings, h = Math.max(0, t.y - this.terrain.heightAt(t.x, t.z));
      const here = new Set();
      for (const rec of this.plan.records('landmarks')) {
        if (!Rome.interiors.has(rec.modelId) || !Array.isArray(rec.position) || !this.plan.builtRecord(rec)) continue;
        const has = this.loaded.get(rec.id), d = this.distance(rec, t.x, t.z, h);
        if (d > (has ? S.drop : S.load)) continue;
        const at = [rec.modelId, rec.position, rec.headingDeg].join(); // changes when the record is moved in the builder
        here.add(rec.id);
        if (this._job && this._job.id === rec.id && this._job.at !== at) this._job = null;
        if ((has && has.at === at) || this._job || !Rome.interiors.data(rec.modelId)) continue;
        this._job = { id: rec.id, at, steps: this.factories.interiorSteps(rec) };
      }
      if (this._job && !here.has(this._job.id)) this._job = null;
      for (const [id, l] of this.loaded) {
        if (here.has(id)) continue;
        this.factories.unloadInterior(l.entity);
        this.loaded.delete(id);
      }
    }
  }

  Rome.systems.InteriorSystem = InteriorSystem;
})(window.Rome);
