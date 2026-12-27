/**
 * CrowdSystem: keeps the crowd (render/crowd.js) in step with the view. Twice a second it gives a crowd to the
 * chunks near the camera (world/crowdgen.js) and takes it from the ones left behind, a few chunks a time, and
 * every frame it lets the crowd hand out waypoints and sort people into tiers. Independent of the chunk
 * streaming and its levels of detail, so a chunk changing level does not touch its people. While the city is edited (`still` in
 * editsession.js) it is empty, and costs nothing; only those who talk are there while they are what is edited.
 *
 * Whoever walks, sweeps or drives holds the street they are in, and through it every street of the network it belongs to (some
 * 20 MB). A road that is dragged makes a new network several times a second, so everybody goes when the network changes.
 */
(function (Rome) {
  'use strict';

  const AWAY = { x: 1e6, y: 0, z: 1e6 }; // a camera out of reach of everybody
  const QUIET = 0.5; // s
  const LOOK_MS = 2; // a frame, for people to look at their way again where solids came; more where the frames are long

  class CrowdSystem {
    constructor(plan, terrain, crowd, render, vehicles, animals, collision, edits) {
      this.name = 'Crowd';
      this.order = Rome.SystemOrder.Crowd;
      this.plan = plan;
      this.terrain = terrain;
      this.crowd = crowd;
      this.vehicles = vehicles || null; // carts and carriages (render/vehicles.js), or null
      this.animals = animals || null; // dogs, flocks and pigeons (render/animals.js), or null
      this.render = render;
      this.edits = edits;
      this._empty = false;
      this._roads = plan.roads; // the network that the people in the crowd walk
      this._parted = false; // sent away because it changed, and not back yet
      this._looking = null; // where solids came and people still look at their way again: { box, from }
      this.radius = 520; // chunks within this many metres of the camera (and its height) have people
      this._since = 1e9;
      this.perScan = 8;
      this.reach = 1;
      this.footing = new Rome.Footing(plan, terrain, collision); // the floor and what stands on it, for the ways people take
      Rome.crowdgen.useFooting(crowd.footing = this.footing);
      Rome.crowdgen.useVehicles(crowd.vehicles = this.vehicles); // people wait for them, or step aside
      Rome.crowdgen.prepare(plan, terrain); // the squares and their entrances, once
      Rome.troops.build(plan, terrain); // and the marching troops' routes
      Rome.garrison.build(plan, terrain); // and the camps' garrisons
      Rome.rhythm.learn(plan); // and the ways to the great houses and the baths
      this._ahead = new THREE.Vector3();
      if (vehicles) Rome.carts.build(plan, terrain); // and the carts and carriages of the roads
    }

    update(dt) {
      const cam = this.render.camera.position;
      const now = Rome.clock.t;
      if (this._standStill(cam, now, dt)) return;
      if (this._roads !== this.plan.roads) {
        this._roads = this.plan.roads;
        this._since = -QUIET; // back once the road has been left alone for a moment
        if (!this._parted) this._scan(AWAY, now);
        this._parted = true;
      }
      this._since += dt;
      // lower to the ground, further out (render/crowd.js settings.low): buildings hide most of what is far
      const h = Math.max(0, cam.y - this.terrain.heightAt(cam.x, cam.z));
      this.reach = this.crowd.reachAt ? this.crowd.reachAt(h) : 1;
      this.crowd.reach = this.reach;
      const scans = this._since >= 0.5;
      if (scans) {
        this._since = 0;
        this._parted = false;
        this._scan(cam, now);
      }
      // Built, loaded or placed there: people look at their way again. All who stand in a chunk at once took up to 25 ms
      // of the frame in which it came, so they look a few at a time, and the next place waits until they have. Not in
      // the frame of a scan, which is long already.
      if (!this._looking) {
        const box = this.footing.takeChanged();
        if (box) this._looking = { box, from: 0 };
      }
      if (this._looking && !scans) {
        const L = this._looking;
        L.from = this.crowd.recheck(L.box, now, L.from, Math.max(LOOK_MS, dt * 150));
        if (L.from < 0) this._looking = null;
      }
      this.crowd.frame(this.render.camera, this.render.renderer, now, dt);
      if (this.vehicles) {
        this.vehicles.reach = this.reach;
        this.vehicles.frame(this.render.camera, this.render.renderer, now, dt);
      }
      if (this.animals) {
        this.animals.reach = this.reach;
        this.animals.frame(this.render.camera, this.render.renderer, now, dt);
      }
    }

    /** While the city is edited: everybody goes, once, and only the talking people come back when they are edited. True if so. */
    _standStill(cam, now, dt) {
      const still = this.edits.still, open = this.edits.active, talkers = still && open.kinds.includes('characters') && open.kind === 'characters';
      if (still && !this._empty) this._scan(AWAY, now);
      if (!still && this._empty) this._since = 1e9; // the nearest are back at once
      this._empty = still;
      if (this.vehicles) this.vehicles.group.visible = !still;
      if (this.animals) this.animals.group.visible = !still;
      this.crowd.group.visible = !still || talkers;
      if (!still) return false;
      this._roads = this.plan.roads; // those who come back walk the new one
      this.footing.takeChanged(); // nobody is there to look at their way again
      this._looking = null;
      this._since += dt;
      if (this._since >= 0.5) {
        this._since = 0;
        Rome.characters.scan(this.plan, this.terrain, this.crowd, talkers ? cam : AWAY);
      }
      if (talkers) this.crowd.frame(this.render.camera, this.render.renderer, now, dt);
      return true;
    }

    _scan(cam, now) {
      const plan = this.plan, crowd = this.crowd;
      const h = Math.max(0, cam.y - this.terrain.heightAt(cam.x, cam.z));
      const want = [];
      const drop = [];
      for (const chunk of plan.chunks.values()) {
        if (!chunk.streetParts.length && !Rome.crowdgen.hasZones(plan, this.terrain, chunk)) continue;
        const c = plan.chunkCentre(chunk.col, chunk.row);
        const d = Math.hypot(c[0] - cam.x, c[1] - cam.z, h);
        const has = crowd.has(chunk.key);
        if (!has && d <= this.radius * (this.reach || 1)) want.push({ chunk, d });
        else if (has && d > this.radius * (this.reach || 1) + plan.chunkSize * 2) drop.push(chunk.key);
      }
      for (const key of drop) crowd.dropChunk(key);
      Rome.characters.scan(plan, this.terrain, crowd, cam); // first, so that a full crowd still has room for them
      if (plan.config.people === 0) return; // an empty plan: no funerals, soldiers, carts or stray dogs either
      Rome.bathers.scan(plan, this.terrain, crowd, cam); // and the people in the public baths
      Rome.errands.scan(plan, this.terrain, crowd, cam, now); // shopkeepers, the people at the fountains and shrines
      Rome.patrols.scan(plan, this.terrain, crowd, cam, now); // the watch, after dark
      Rome.rhythm.scan(plan, this.terrain, crowd, this.vehicles, cam, this.render.camera.getWorldDirection(this._ahead), now); // who is going where at this hour
      Rome.processions.scan(plan, this.terrain, crowd, this.animals, cam, this.render.camera, now); // a funeral, a wedding or a sacrifice, and litters
      Rome.play.scan(plan, this.terrain, crowd, cam, this._ahead, now); // children at play
      Rome.streetscenes.scan(plan, this.terrain, crowd, this.animals, cam, this._ahead, now); // a school, a beggar, people at a notice
      Rome.troops.scan(plan, this.terrain, crowd, cam, now, this.reach);
      Rome.garrison.scan(plan, this.terrain, crowd, cam, now, this.reach);
      Rome.drill.scan(plan, this.terrain, crowd, cam, now, this.reach); // and those who train on a drill ground
      Rome.farmwork.scan(plan, this.terrain, crowd, cam, now, this.reach); // the people in the fields
      if (this.quayside) this.quayside.scan(crowd, cam, now, this.reach); // the porters at the boats
      if (Rome.warships) Rome.warships.scan(this.plan, crowd, cam, now, this.reach); // the crews of the warships
      if (Rome.game && Rome.game.world.systems.some((s) => s.name === 'Speech')) Rome.streettalk.scan(plan, crowd, this.render.camera, now); // and who stops to talk
      if (this.vehicles) Rome.farmwork.carts(plan, this.terrain); // the farms' carts join the others
      if (this.vehicles) Rome.carts.scan(plan, this.terrain, this.vehicles, cam, now, this.reach, this._ahead);
      if (this.vehicles) Rome.couriers.scan(plan, this.terrain, this.vehicles, crowd, cam, now, this.reach);
      if (this.animals) Rome.animalgen.scan(plan, this.terrain, this.animals, crowd, cam, now, this.reach);
      want.sort((a, b) => a.d - b.d);
      for (let i = 0; i < Math.min(this.perScan, want.length); i++) {
        const chunk = want[i].chunk;
        crowd.reserve(chunk.key);
        for (const person of Rome.crowdgen.forChunk(plan, this.terrain, chunk).concat(Rome.couriers.runners(plan, this.terrain, chunk))) {
          if (!crowd.add(chunk.key, person, now)) break;
        }
      }
    }
  }

  Rome.systems.CrowdSystem = CrowdSystem;
})(window.Rome);
