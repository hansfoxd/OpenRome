/**
 * UserMarkSystem: the pins of the person's own markers (ui/usermarks.js) over the view. They come and go with the icons
 * of the monuments (markers.js, Y); one that is being placed or edited is also seen without them, and for a moment after (`hold`).
 * They step aside for the builder and the game modes. Aim at a pin and the card of the crosshair shows its name and description.
 */
(function (Rome) {
  'use strict';

  const NEAR = 3.5; // m; closer than this the pin is gone (one stands at it)
  const PX_AT_100M = 30, MIN_PX = 22, MAX_PX = 44;
  const HELD = 8; // s that a marker just placed or edited stays in sight without the icons
  const PAD = 5; // px round a pin that still count as aiming at it

  class UserMarkSystem {
    constructor(marks, icons, render, input, edits) {
      this.name = 'UserMarks';
      this.order = Rome.SystemOrder.UserMarks;
      this.marks = marks;
      this.icons = icons; // the MarkerSystem
      this.render = render;
      this.input = input;
      this.edits = edits;
      this._held = null; // the id of the marker in hand, and how long it is still shown
      this._left = 0;
      this.root = document.createElement('div');
      this.root.id = 'pins';
      document.getElementById('markers').after(this.root);
      this.pins = []; // <img>, one for each marker
      this._v = new THREE.Vector3();
    }

    /** Keeps the marker with this id in sight while the menu is open and a moment after, whether or not the icons are on. */
    hold(id) {
      this._held = id;
      this._left = HELD;
    }

    /** The markers that are to be seen now. */
    _shown(dt) {
      if (this._held && !this.input.covered() && (this._left -= dt) <= 0) this._held = null;
      if (!this.icons.wants('marker') || this.edits.active || (Rome.gamesDoors || []).some((d) => d.active())) return [];
      return this.icons.enabled ? this.marks.all : this._held ? this.marks.all.filter((m) => m.id === this._held) : [];
    }

    update(dt, world) {
      const all = this._shown(dt);
      while (this.pins.length < all.length) {
        const pin = new Image();
        pin.src = Rome.icons.sprite('marker').toDataURL();
        pin.alt = '';
        this.root.append(pin);
        this.pins.push(pin);
      }
      for (let i = all.length; i < this.pins.length; i++) this.pins[i].hidden = true;
      if (!all.length) return;
      const cam = this.render.camera, v = this._v, w = window.innerWidth, h = window.innerHeight;
      cam.updateMatrixWorld();
      let aimed = null;
      all.forEach((m, i) => {
        const pin = this.pins[i];
        v.set(m.at[0], m.at[1], m.at[2]);
        const d = v.distanceTo(cam.position);
        v.project(cam);
        pin.hidden = d < NEAR || v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.2;
        if (pin.hidden) return;
        const pw = Math.max(MIN_PX, Math.min(MAX_PX, (PX_AT_100M * 100) / d)), ph = (pw * Rome.icons.H) / Rome.icons.W;
        const x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h;
        pin.style.width = pw.toFixed(1) + 'px';
        pin.style.transform = 'translate(' + (x - pw / 2).toFixed(1) + 'px,' + (y - ph).toFixed(1) + 'px)';
        pin.style.zIndex = String(Math.max(0, 9999 - Math.round(d))); // nearer ones in front
        if (Math.abs(w / 2 - x) < pw / 2 + PAD && h / 2 > y - ph - PAD && h / 2 < y + PAD && (!aimed || d < aimed.d)) aimed = { m, d };
      });
      const view = aimed && this.input.locked && world.first(['CameraTarget', 'Crosshair']);
      if (!view || !view[2].active) return;
      const m = aimed.m;
      Object.assign(view[2], { hit: true, near: null, kind: 'marks', recordId: '', title: m.name, category: 'marker', tag: '', description: m.description,
        x: m.at[0], y: m.at[1], z: m.at[2], distance: aimed.d });
    }
  }

  Object.assign(Rome.systems, { UserMarkSystem });
})(window.Rome);
