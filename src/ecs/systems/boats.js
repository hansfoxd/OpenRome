/** BoatSystem: runs the traffic on the river (world/boats.js) and draws it (render/boats.js). It stands still with the world's clock, and is away while the city is edited. */
(function (Rome) {
  'use strict';

  class BoatSystem {
    constructor(river, boats, render, edits) {
      this.name = 'Boats';
      this.order = Rome.SystemOrder.Boats;
      this.river = river;
      this.boats = boats;
      this.render = render;
      this.edits = edits;
      this._t = Rome.clock.t;
    }

    update() {
      const dt = Math.min(0.25, Rome.clock.t - this._t), sky = Rome.sky;
      this._t = Rome.clock.t;
      this.boats.group.visible = !this.edits.still;
      if (this.edits.still) return;
      this.river.step(dt, sky && typeof sky.hour === 'number' ? sky.hour : 12);
      this.boats.frame(this.render.camera);
    }
  }

  Rome.systems.BoatSystem = BoatSystem;
})(window.Rome);
