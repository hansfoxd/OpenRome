/**
 * VelariumSystem: the awning over the Colosseum of the city (world/velarium.js), one mesh apart from the chunk: as a part of
 * it the shader would take the cloth for a roof and darken the seats as if they were indoors (render/openness.js). It follows
 * the level its chunk is drawn at, near or far, and is away while the chunk is not loaded or the games run, which hang
 * their own (src/arena/). It is not solid, and an edit mode aims through it.
 */
(function (Rome) {
  'use strict';

  const LOOK = 0.5; // s between looks at the plan, so that a moved or removed Colosseum takes its awning along

  class VelariumSystem {
    constructor(plan, terrain, render, factories, streaming) {
      this.name = 'Velarium';
      this.order = Rome.SystemOrder.Velarium;
      this.plan = plan;
      this.terrain = terrain;
      this.render = render;
      this.factories = factories;
      this.streaming = streaming;
      this.items = new Map(); // landmark id -> { rec, sign, detail, mesh, entity }
      this._since = Infinity;
    }

    _look(world) {
      const seen = new Set();
      for (const rec of this.plan.records('landmarks')) {
        if (!rec.modelId || !Rome.schema.isPoint(rec.position) || !Rome.velarium.specOf(rec) || !this.plan.builtRecord(rec)) continue;
        seen.add(rec.id);
        const [x, z] = rec.position, sign = [x, z, rec.headingDeg || 0, this.terrain.heightAt(x, z)].join();
        const old = this.items.get(rec.id);
        if (old && old.sign === sign) { old.rec = rec; continue; }
        if (old) this._drop(world, rec.id);
        this.items.set(rec.id, { rec, sign, detail: '', mesh: null, entity: 0, key: this.plan.chunkCol(x) + ',' + this.plan.chunkRow(z) });
      }
      for (const id of [...this.items.keys()]) if (!seen.has(id)) this._drop(world, id);
    }

    _drop(world, id) {
      const it = this.items.get(id);
      if (it.mesh) { this.render.canopyShadow(it.mesh, false); world.destroy(it.entity); }
      this.items.delete(id);
    }

    update(dt, world) {
      this._since += dt;
      if (this._since > LOOK) { this._since = 0; this._look(world); }
      for (const [id, it] of this.items) {
        const level = this.streaming.levels.get(it.key);
        const games = (Rome.gamesDoors || []).some((d) => d.record === id && d.active());
        const on = !!level && !games, detail = level === 'near' ? 'near' : 'far';
        if (on && it.detail !== detail) {
          const g = Rome.velarium.geometry(it.rec, this.terrain, detail);
          it.detail = detail;
          if (it.mesh) { it.mesh.geometry.dispose(); it.mesh.geometry = g; } else {
            it.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
            it.mesh.raycast = () => {};
            it.mesh.userData.noFarShadow = true; // it has a layer of its own there (canopyShadow)
            it.entity = this.factories.velarium(it.mesh);
          }
        }
        if (!it.mesh) continue;
        it.mesh.visible = on;
        this.render.canopyShadow(it.mesh, on);
      }
    }
  }

  Object.assign(Rome.systems, { VelariumSystem });
})(window.Rome);
