/** WritingSystem: keeps the letters on walls, shops and tombs (render/writing.js) and the pictures of the shops (render/wallart.js) in step with the camera. */
(function (Rome) {
  'use strict';

  class WritingSystem {
    constructor(field, render) {
      this.name = 'Writing';
      this.order = Rome.SystemOrder.Writing;
      this.field = field;
      this.render = render;
    }

    update() {
      this.field.update(this.render.camera.position);
    }
  }

  Rome.systems.WritingSystem = WritingSystem;
})(window.Rome);
