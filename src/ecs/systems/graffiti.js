/**
 * GraffitiSystem: writing on the walls (world/graffiti.js). J does it, always, and nothing on the screen tells of it: no button, no ring on the
 * crosshair. The menu of R names the key and says what there is to know (ui/explorepanel.js).
 */
(function (Rome) {
  'use strict';

  const LEAVE = 0.12; // m by which what the crosshair sees may differ from the wall one would write on: else something stands before it

  class GraffitiSystem {
    constructor(graffiti, render, game) {
      this.name = 'Graffiti';
      this.order = Rome.SystemOrder.Graffiti;
      Object.assign(this, { graffiti, render, game });
      this.form = null; // ui/graffiti.js, set by main.js
      this._ahead = new THREE.Vector3();
    }

    /** J: opens the form for the wall ahead. If that cannot be, returns why not. */
    write() {
      const eye = this.render.camera.position, p = this.graffiti.wall(eye, this.render.camera.getWorldDirection(this._ahead));
      if (!p) return 'Go up to a wall and press J to write on it';
      const aimed = this.game.world.first(['CameraTarget', 'Crosshair']), c = aimed && aimed[2];
      if (c && c.active && c.hit && c.distance < p.far - LEAVE) return 'Something stands before the wall';
      this.form.show(p, this.graffiti.at(p.x, p.y, p.z));
      return '';
    }

    update(dt) { this.graffiti.update(dt, this.render.camera.position); }
  }

  Object.assign(Rome.systems, { GraffitiSystem });
})(window.Rome);
