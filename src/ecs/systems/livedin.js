/** LivedInSystem: keeps the things at the windows (render/livedin.js) in step with the camera, the hour and the weather. */
(function (Rome) {
  'use strict';

  class LivedInSystem {
    constructor(field, sky) {
      this.name = 'LivedIn';
      this.order = Rome.SystemOrder.LivedIn;
      this.field = field;
      this.sky = sky;
    }

    update(dt) {
      this.field.update(dt, this.sky);
    }
  }

  Rome.systems.LivedInSystem = LivedInSystem;
})(window.Rome);
