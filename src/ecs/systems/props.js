/** PropSystem: keeps the props set down by hand (render/props.js) in step with the camera. */
(function (Rome) {
  'use strict';

  class PropSystem {
    constructor(field, render) {
      this.name = 'Props';
      this.order = Rome.SystemOrder.Props;
      this.field = field;
      this.render = render;
    }

    update() {
      this.field.update(this.render.camera.position);
    }
  }

  Rome.systems.PropSystem = PropSystem;
})(window.Rome);
