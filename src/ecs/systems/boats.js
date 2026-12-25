/**
 * BoatSystem: runs the traffic on the river (world/boats.js) and the work at its berths (world/unloading.js) and the fishing
 * (world/fishing.js), and draws them (render/boats.js). It stands still with the world's clock, and is away while the city is
 * edited. They are laid out for each picture as it is taken, so that what it does not show is left out. Whoever stands on a boat goes with it (world/boathulls.js).
 */
(function (Rome) {
  'use strict';

  class BoatSystem {
    constructor(river, boats, render, edits, quayside, fishery, crowd, hulls) {
      this.name = 'Boats';
      this.order = Rome.SystemOrder.Boats;
      this.river = river;
      this.boats = boats;
      this.render = render;
      this.edits = edits;
      this.quayside = quayside; // the work at the berths (world/unloading.js)
      this.crowd = crowd; // knows where one can stand, or null
      this.fishery = fishery; // those who fish round the island (world/fishing.js)
      this.hulls = hulls; // the solid boats beside the player
      this._t = Rome.clock.t;
      render.viewers.push((camera) => { if (boats.group.visible) boats.frame(camera, render.sunDirection, render.shadowHalfSize); });
    }

    update(_, world) {
      const dt = Math.min(0.25, Rome.clock.t - this._t), sky = Rome.sky;
      this._t = Rome.clock.t;
      this.boats.group.visible = !this.edits.still;
      if (this.edits.still) { this.hulls.clear(); return; }
      const [id, player, body, t] = world.first(['PlayerControlled', 'Body', 'Transform']) || [];
      if (body) this.hulls.stand(t, body, player.flying);
      this.river.step(dt, sky && typeof sky.hour === 'number' ? sky.hour : 12);
      if (body) {
        const x = t.x, z = t.z, camera = this.render.camera;
        if (this.hulls.carry(t, body) && world.get(id, 'CameraTarget')) { // the picture was already aimed (CameraSystem)
          camera.position.x += t.x - x;
          camera.position.z += t.z - z;
          camera.rotation.y = -t.yaw;
        }
      }
      this.quayside.step(dt);
      this.fishery.step(dt, this.render.camera.position, this.crowd ? this.crowd.footing : null);
    }
  }

  Rome.systems.BoatSystem = BoatSystem;
})(window.Rome);
