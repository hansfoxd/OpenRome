/**
 * PaintingSystem: a floating pin where a painter of Rome stood, or put themself (data/city/paintings.js), and the test of
 * which one is meant: the one aimed at with the crosshair, the one stood at, or the one under a free cursor. The way
 * in is ui/paintings-gate.js, and what opens is src/paintings/. The pins come and go with the icons
 * of Y (markers.js) and like those are seen from afar and through the buildings. J at the painter's place works without them.
 */
(function (Rome) {
  'use strict';

  const RANGE = 1300; // m from the eye
  const FADE = 0.75; // of the range, where it begins to fade
  const LIFT = 0.5, BOB = 0.12; // m from the painter's eye up to the tip of the pin
  const GAIN = 1.3; // as in entrances.js
  const REACH = 5, ABOVE = 7, BELOW = 60; // m to the painter's place on the plan, and how far above and below it one may be: some painters stood on what is a roof
  const SLACK = 8; // px round the pin that still count as on it

  class PaintingSystem {
    constructor(plan, render, game) {
      this.name = 'Paintings';
      this.order = Rome.SystemOrder.Paintings;
      this.plan = plan;
      this.render = render;
      this.game = game;
      this.time = 0;
      this.offered = null; // the painting that a click or J opens now
      this.pins = null;
      this._v = new THREE.Vector3();
    }

    /** The paintings that have a place, in the part of the city that is loaded. */
    records() {
      return (Rome.data.get('paintings') || []).filter((r) => Array.isArray(r.pos) && this.plan.walkable(r.pos[0], r.pos[2], 0));
    }

    /** One sprite for each, made when the first are drawn, and again after `reload`. */
    _make() {
      this.pins = this.records().map((rec) => {
        const map = new THREE.CanvasTexture(Rome.icons.sprite('painting'));
        map.colorSpace = THREE.SRGBColorSpace;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
        sprite.center.set(0.5, 0);
        sprite.renderOrder = 10;
        sprite.frustumCulled = false;
        sprite.raycast = () => {};
        Object.assign(sprite.userData, { overlay: true, noFarShadow: true });
        const pin = { rec, sprite, box: null, id: this.game.factories.gamesIcon(sprite) };
        return pin;
      });
    }

    /** Hides every pin, while something else has the screen. */
    hide() {
      this.offered = null;
      for (const p of this.pins || []) { p.sprite.visible = false; p.box = null; }
    }

    /** Takes the places as they are now, after one was moved. */
    reload() {
      for (const p of this.pins || []) p.rec = (Rome.data.get('paintings') || []).find((r) => r.id === p.rec.id) || p.rec;
    }

    /** The painting whose pin is at (x, y) of the window. */
    under(x, y) {
      let best = null;
      for (const p of this.pins || []) {
        const b = p.box;
        if (b && x > b.x0 - SLACK && x < b.x1 + SLACK && y > b.y0 - SLACK && y < b.y1 + SLACK && (!best || b.d < best.box.d)) best = p;
      }
      return best && best.rec;
    }

    /** The one the player stands at. */
    _reached() {
      const t = this.game.world.get(this.game.player, 'Transform');
      let best = null, least = REACH;
      for (const { rec } of this.pins) {
        const d = Math.hypot(t.x - rec.pos[0], t.z - rec.pos[2]);
        const up = t.y + 1.6 - rec.pos[1];
        if (d < least && up < ABOVE && up > -BELOW) { best = rec; least = d; }
      }
      return best;
    }

    update(dt) {
      this.time += dt;
      if (!Rome.ui.gamesOpen(this.game)) { this.hide(); return; }
      if (!this.pins) this._make();
      const icons = this.game.markers, on = icons.showing && icons.wants('painting');
      for (const p of this.pins) this._draw(p, on);
      const f = this.render.frame;
      this.offered = (this.game.input.locked && this.under(f.x + f.w / 2, f.y + f.h / 2)) || this._reached();
    }

    _draw(pin, on) {
      const { rec, sprite } = pin, cam = this.render.camera, v = this._v;
      v.set(rec.pos[0], rec.pos[1] + LIFT + BOB * Math.sin(this.time * 2), rec.pos[2]);
      const d = v.distanceTo(cam.position);
      sprite.visible = on && d < RANGE && d > 0.8;
      pin.box = null;
      if (!sprite.visible) return;
      const e = cam.matrixWorldInverse.elements, ahead = -(e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14]); // depth, not distance: else a pin at the side of the view comes out larger
      sprite.visible = ahead > 0.5;
      if (!sprite.visible) return;
      const px = Rome.icons.width(d), w = px * this.render.metresPerPixel(ahead);
      sprite.position.copy(v);
      sprite.scale.set(w, (w * Rome.icons.H) / Rome.icons.W, 1);
      sprite.updateMatrix();
      sprite.updateMatrixWorld(true);
      const m = sprite.material, post = this.render.post;
      m.color.setScalar(post ? (GAIN * 0.6) / post.finalMat.uniforms.uExposure.value : 1);
      m.opacity = d > RANGE * FADE ? (RANGE - d) / (RANGE * (1 - FADE)) : 1;
      const at = this.render.toScreen(v.x, v.y, v.z);
      if (at) pin.box = { x0: at[0] - px / 2, x1: at[0] + px / 2, y0: at[1] - (px * Rome.icons.H) / Rome.icons.W, y1: at[1], d };
    }
  }

  Object.assign(Rome.systems, { PaintingSystem });
})(window.Rome);
