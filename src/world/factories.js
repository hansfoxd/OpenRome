/**
 * Factories: the only place entities are created. One plan record becomes one
 * data-only entity, and one chunk becomes one entity that carries the chunk's
 * merged mesh. No position is ever written here by hand; it all comes from the
 * CityPlan.
 */
(function (Rome) {
  'use strict';

  const C = Rome.C;

  function hashSeed(id) {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function provenance(rec) {
    return C.Provenance({
      grade: rec.grade || '',
      sourceIds: rec.sourceIds || [],
      fragmentId: rec.fragmentId || '',
      label: rec.label || '',
    });
  }

  class Factories {
    constructor(world, plan, terrain, render, collision, particles) {
      this.world = world;
      this.particles = particles;
      this.plan = plan;
      this.terrain = terrain;
      this.render = render;
      this.collision = collision;
      this.wading = null; // the water one can walk into (world/wading.js); set by the game
    }

    player() {
      const spawn = this.plan.config.spawn || { x: 0, z: 0, headingDeg: 0 };
      // A spawn may start in flight at `height` metres above the ground, tilted by `pitchDeg`.
      const fly = !!spawn.fly;
      return this.world.create({
        Transform: C.Transform({
          x: spawn.x, y: this.terrain.heightAt(spawn.x, spawn.z) + (fly ? spawn.height || 0 : 0), z: spawn.z,
          yaw: ((spawn.headingDeg || 0) * Math.PI) / 180, pitch: ((spawn.pitchDeg || 0) * Math.PI) / 180,
        }),
        Velocity: C.Velocity(),
        PlayerControlled: C.PlayerControlled({ flying: fly }),
        Body: C.Body({ grounded: !fly }),
        CameraTarget: C.CameraTarget(),
        Crosshair: C.Crosshair({ range: this.render.viewDistance }),
        GroundSnap: C.GroundSnap(),
      });
    }

    /** The moving water and smoke of the city (render/particles.js): one object, kept up to date as chunks load. */
    particleField() {
      return this.world.create({ Renderable: C.Renderable({ object: this.particles.object }) });
    }

    /** Something that hangs in the air round the camera or over the city (rain, birds): one drawn object, moved by SkySystem. */
    skyField(object) {
      return this.world.create({ Renderable: C.Renderable({ object }) });
    }

    /** The people of the city (render/crowd.js): one group of three drawn objects, kept up to date by CrowdSystem. So too the rings on the water (render/ripples.js). */
    crowdField(crowd) {
      return this.world.create({ Renderable: C.Renderable({ object: crowd.group }) });
    }

    /** The copies of one kind of prop (render/props.js): one instanced mesh. */
    propField(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** The fences of one chunk, or the one that is being drawn (render/fences.js): one mesh. */
    fenceField(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** The leaves of one make and size of door (render/doors.js): one instanced mesh. */
    doorField(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** What hangs and stands at the windows (render/livedin.js), the copies of one thing: one instanced mesh. */
    livedInField(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** The rounds of light under the lamps (render/lamplight.js): one mesh. */
    lampPools(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** The letters on walls and tombs near the camera (render/writing.js): one mesh. */
    writingField(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** The awning over the Colosseum (ecs/systems/velarium.js): one mesh. */
    velarium(mesh) {
      return this.world.create({ Renderable: C.Renderable({ object: mesh }) });
    }

    /** The icon of a way in: the stand of a game (ecs/systems/entrances.js), or the stand and the pin of a painting (ecs/systems/paintings.js). */
    gamesIcon(sprite) {
      sprite.userData.sign = true; // of the game, not of the city: left out of pictures (render/context.js)
      return this.world.create({ Renderable: C.Renderable({ object: sprite }) });
    }

    /** The travel marker in the world (ecs/systems/travelmark.js): one group. */
    travelMark(group) {
      group.userData.sign = true;
      return this.world.create({ Renderable: C.Renderable({ object: group }) });
    }

    /** The markers of an edit mode (world/roadhandles.js, world/gizmo.js). Destroy the entity to remove them. */
    editOverlay(object) {
      object.userData.sign = true;
      return this.world.create({ Renderable: C.Renderable({ object }) });
    }

    footprint(rec, chunk) {
      const centre = Rome.geom.centroid(rec.polygon);
      const e = {
        Transform: C.Transform({ x: centre[0], z: centre[1], y: this.terrain.heightAt(centre[0], centre[1]) }),
        Footprint: C.Footprint({
          recordId: rec.id,
          area: Math.abs(Rome.geom.signedArea(rec.polygon)),
          radius: Rome.geom.boundingRadius(rec.polygon, centre),
        }),
        BuildingKind: C.BuildingKind({ type: rec.type || '', storeys: rec.storeys || 1, seed: hashSeed(rec.id) }),
        Provenance: provenance(rec),
        ChunkMember: C.ChunkMember({ col: chunk.col, row: chunk.row }),
      };
      if (rec.region) e.RegionMember = C.RegionMember({ region: rec.region });
      return this.world.create(e);
    }

    streetPart(part, chunk) {
      const r = part.record;
      return this.world.create({
        Transform: C.Transform({ x: (part.a[0] + part.b[0]) / 2, z: (part.a[1] + part.b[1]) / 2 }),
        StreetSegment: C.StreetSegment({ recordId: r.id, width: r.width || 0, name: r.name || '' }),
        Provenance: provenance(r),
        ChunkMember: C.ChunkMember({ col: chunk.col, row: chunk.row }),
      });
    }

    landmark(rec, chunk) {
      const [x, z] = rec.position;
      return this.world.create({
        Transform: C.Transform({ x, z, y: this.terrain.heightAt(x, z), yaw: ((rec.headingDeg || 0) * Math.PI) / 180 }),
        Landmark: C.Landmark({ recordId: rec.id, name: rec.name || '', dateBuilt: rec.dateBuilt ?? null }),
        Provenance: provenance(rec),
        ChunkMember: C.ChunkMember({ col: chunk.col, row: chunk.row }),
      });
    }

    /**
     * Loads one plan chunk in steps: a generator that yields while the mesh is built (world/massing.js chunkMeshSteps) and
     * returns a function that creates the chunk's entities and returns the chunk entity. Nothing is in the world until it is called.
     */
    *chunkSteps(planChunk, detail) {
      detail = detail || 'near'; // 'near', 'mid' or 'far' (render/lod.js)
      const steps = Rome.massing.chunkMeshSteps(planChunk, this.terrain, this.render.planMaterial, this.render.channelMaterial, detail);
      let r;
      for (;;) {
        r = steps.next();
        if (r.done) break;
        yield;
      }
      const mesh = r.value;
      return () => {
        const members = [];
        for (const f of planChunk.footprints) members.push(this.footprint(f, planChunk));
        for (const s of planChunk.streetParts) members.push(this.streetPart(s, planChunk));
        for (const l of planChunk.landmarks) members.push(this.landmark(l, planChunk));
        const e = { Chunk: C.Chunk({ key: planChunk.key, col: planChunk.col, row: planChunk.row, members, detail }) };
        if (mesh) e.Renderable = C.Renderable({ object: mesh });
        if (mesh && this.bare) tidy(mesh, true);
        if (mesh && mesh.userData.collision && this.collision && detail === 'near') this.collision.add(planChunk.key, mesh.userData.collision);
        if (this.wading) this.wading.set(planChunk.key, mesh && mesh.userData.wet);
        if (this.particles) this.particles.set(planChunk.key, mesh && mesh.userData.emitters);
        if (Rome.writing) Rome.writing.store.set(planChunk.key, mesh && mesh.userData.texts);
        if (Rome.errands) Rome.errands.set(planChunk.key, mesh && mesh.userData.spots);
        if (Rome.doors) Rome.doors.store.set(planChunk.key, mesh && mesh.userData.doors);
        if (Rome.livedin) Rome.livedin.store.set(planChunk.key, mesh && mesh.userData.nooks);
        if (Rome.leaves) Rome.leaves.store.set(planChunk.key, mesh && mesh.userData.crowns);
        if (Rome.flats) Rome.flats.set(planChunk.key, mesh);
        return this.world.create(e);
      };
    }

    /** Draws what only lies about in the streets, or leaves it out, in the chunks that are loaded and those still to come. */
    showLoose(on) {
      this.bare = !on;
      if (this.render.farTiles) this.render.farTiles.setOn(on); // a bare chunk is drawn in part, which a tile cannot be
      this.world.each(['Chunk', 'Renderable'], (id, chunk, r) => tidy(r.object, this.bare));
    }

    /** Loads one plan chunk: its record entities and its merged mesh (all at once). */
    chunk(planChunk, detail) {
      const steps = this.chunkSteps(planChunk, detail);
      let r;
      do { r = steps.next(); } while (!r.done);
      return r.value();
    }

    /**
     * What stands in the rooms of landmark `rec` (world/interiors.js, its data loaded), drawn and solid apart from its chunk:
     * a generator that yields while the mesh is built and returns the entity. Nothing is in the world until it is done.
     */
    *interiorSteps(rec) {
      const mesh = yield* Rome.interiors.meshSteps(rec, this.terrain, this.render.planMaterial);
      yield;
      const key = 'interior:' + rec.id;
      this.collision.add(key, mesh.userData.collision);
      if (this.wading) this.wading.set(key, mesh.userData.wet);
      this.particles.set(key, mesh.userData.emitters, true);
      if (Rome.writing) Rome.writing.store.set(key, mesh.userData.texts);
      return this.world.create({ Renderable: C.Renderable({ object: mesh }), Interior: C.Interior({ key }) });
    }

    unloadInterior(id) {
      const { key } = this.world.get(id, 'Interior');
      this.collision.remove(key);
      if (this.wading) this.wading.set(key, null);
      this.particles.remove(key);
      if (Rome.writing) Rome.writing.store.remove(key);
      this.world.destroy(id);
    }

    unloadChunk(id) {
      const chunk = this.world.get(id, 'Chunk');
      if (this.collision) this.collision.remove(chunk.key);
      if (this.wading) this.wading.set(chunk.key, null);
      if (this.particles) this.particles.remove(chunk.key);
      if (Rome.writing) Rome.writing.store.remove(chunk.key);
      if (Rome.errands) Rome.errands.remove(chunk.key);
      if (Rome.doors) Rome.doors.store.remove(chunk.key);
      if (Rome.livedin) Rome.livedin.store.remove(chunk.key);
      if (Rome.leaves) Rome.leaves.store.remove(chunk.key);
      if (Rome.flats) Rome.flats.set(chunk.key, null);
      for (const m of chunk.members) this.world.destroy(m);
      this.world.destroy(id);
    }
  }

  /** Draws a chunk's mesh without what lies about at its end (`firm`, world/massing.js), or whole. */
  function tidy(mesh, bare) {
    if (mesh.userData.firm !== undefined) mesh.geometry.setDrawRange(0, bare ? mesh.userData.firm : Infinity);
  }

  Rome.Factories = Factories;
})(window.Rome);
