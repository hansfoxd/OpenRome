/** LamplightSystem: gives the real lights to the nearest lamps (render/lamplight.js), once the camera and the hour are known. */
(function (Rome) {
  'use strict';

  class LamplightSystem {
    constructor(lamplight, render) {
      this.name = 'Lamplight';
      this.order = Rome.SystemOrder.Lamplight;
      this.lamplight = lamplight;
      this.render = render;
    }

    update() {
      this.lamplight.update(this.render.camera);
    }
  }

  Rome.systems.LamplightSystem = LamplightSystem;
})(window.Rome);
