/** FenceSystem: keeps the fences drawn in the builder (render/fences.js) in step with the camera. */
(function (Rome) {
  'use strict';

  class FenceSystem {
    constructor(field, render) {
      this.name = 'Fences';
      this.order = Rome.SystemOrder.Fences;
      this.field = field;
      this.render = render;
    }

    update() {
      this.field.update(this.render.camera.position);
    }
  }

  Rome.systems.FenceSystem = FenceSystem;
})(window.Rome);
