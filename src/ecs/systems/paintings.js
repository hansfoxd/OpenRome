/**
 * PaintingSystem: the paintings of Rome in the city (data/city/paintings.js). Each has a stand with a framed picture on it, like the
 * games (render/gamestand.js), where its painter stood or, if that is in the air, in the water or on a roof, at the nearest place where
 * one can stand. At it one can see the painting (actions.js, ui/paintings-gate.js); what opens is src/paintings/. While the icons of Y
 * are on (markers.js), a pin over each stand shows the way from afar and through the buildings, and opens it too when aimed at.
 * All of it is away until the player switches it on, in the settings or in the legend of Y; the list of the paintings (B) is always there.
 */
(function (Rome) {
  'use strict';

  const RANGE = 150; // m from the eye; no stand beyond this
  const REACH = 5, REACH_UP = 4; // m from the stand on the plan, and above its foot, as in entrances.js
  const FLOOR = 1.5; // m over the ground that a floor under the painter may lie for the stand to be on it
  const AWAY = 60, STEP = 3; // m round the painter in which another place is looked for, and between two tries
  const LOOK = 2; // s between two looks at the ground there, as the houses round it come later
  const PIN_RANGE = 1300, PIN_NEAR = 40; // m from the eye between which the pin is there
  const FADE = 0.75; // of its range, where it begins to fade
  const LIFT = 0.5, BOB = 0.12; // m from the top of the stand up to the tip of the pin
  const GAIN = 1.3; // brightness of the pin before the film curve, as that of the stand
  const SLACK = 8; // px round the pin that still count as on it

  class PaintingSystem {
    constructor(plan, render, landing, game) {
      this.name = 'Paintings';
      this.order = Rome.SystemOrder.Paintings;
      Object.assign(this, { plan, render, landing, game });
      this.time = 0;
      this.places = null; // { rec, foot, until, stand, pin, box }
      this._v = new THREE.Vector3();
    }

    /** The paintings that have a place, in the part of the city that is loaded. */
    records() {
      return (Rome.data.get('paintings') || []).filter((r) => Array.isArray(r.pos) && this.plan.walkable(r.pos[0], r.pos[2], 0));
    }

    /** Hides every stand and pin, while something else has the screen. */
    hide() {
      for (const p of this.places || []) { if (p.stand) p.stand.group.visible = false; if (p.pin) p.pin.visible = false; p.box = null; }
    }

    /** Takes the places as they are now, after one was moved. */
    reload() {
      for (const p of this.places || []) { p.rec = (Rome.data.get('paintings') || []).find((r) => r.id === p.rec.id) || p.rec; p.foot = null; }
    }

    /** Where the stand of a painting is. */
    _foot(rec) {
      const [x, eye, z] = rec.pos, L = this.landing, ground = L.terrain.heightAt(x, z), floor = Math.max(ground, L.collision.groundAt(x, z, eye));
      if (floor - ground < FLOOR && L.stand([x, z], floor) !== null) return { x, y: floor, z };
      return L.nearest([x, z], AWAY, STEP) || { x, y: ground, z };
    }

    /** What can be seen from here: the paintings whose stand one is at, and the one whose pin is aimed at. */
    actions() {
      if (!this.game.markers.wants('painting')) return [];
      const out = [], t = this.game.world.get(this.game.player, 'Transform'), f = this.render.frame, x = f.x + f.w / 2, y = f.y + f.h / 2;
      let aimed = null;
      for (const p of this.places || []) {
        if (p.stand && p.stand.group.visible && Math.hypot(t.x - p.foot.x, t.z - p.foot.z) < REACH && Math.abs(t.y - p.foot.y) < REACH_UP) out.push(this._action(p, 0, Rome.gameStand.sign(p.stand)));
        const b = p.box;
        if (b && this.game.input.locked && x > b.x0 - SLACK && x < b.x1 + SLACK && y > b.y0 - SLACK && y < b.y1 + SLACK && (!aimed || b.d < aimed.box.d)) aimed = p;
      }
      if (aimed) out.push(this._action(aimed, 1, { at: aimed.pin.position.toArray(), tall: aimed.pin.scale.y, aimed: true }));
      return out;
    }

    _action({ rec }, rank, sign) {
      return Object.assign({ id: rec.id, rank, verb: 'See the painting', line: rec.title + ' \u00b7 ' + rec.artist + ', ' + rec.year, open: () => Rome.ui.openPainting(rec) }, sign);
    }

    update(dt) {
      this.time += dt;
      if (!Rome.ui.gamesOpen(this.game) || !this.game.markers.wants('painting')) { this.hide(); return; }
      if (!this.places) this.places = this.records().map((rec) => ({ rec, foot: null, until: 0, stand: null, pin: null, box: null }));
      const eye = this.render.camera.position, pins = this.game.markers.showing;
      for (const p of this.places) {
        const d = Math.hypot(p.rec.pos[0] - eye.x, p.rec.pos[2] - eye.z), near = d < RANGE + AWAY;
        if ((near && this.time > p.until) || (pins && !p.foot)) { p.foot = this._foot(p.rec); p.until = this.time + LOOK; } // far off its houses are not solid
        this._stand(p, near);
        this._pin(p, pins);
      }
    }

    _stand(p, near) {
      const f = p.foot, on = near && !!f && this._v.set(f.x, f.y, f.z).distanceTo(this.render.camera.position) < RANGE;
      if (on && !p.stand) this.game.factories.gamesIcon((p.stand = Rome.gameStand.make('painting')).group);
      if (p.stand) p.stand.group.visible = on;
      if (on) Rome.gameStand.place(p.stand, f, 1, this.render);
    }

    _pin(p, pins) {
      const f = p.foot, cam = this.render.camera, v = this._v;
      p.box = null;
      if (p.pin) p.pin.visible = false;
      if (!pins || !f) return;
      v.set(f.x, f.y + Rome.gameStand.TALL * (p.stand && p.stand.group.visible ? p.stand.group.scale.y : 1) + LIFT + BOB * Math.sin(this.time * 2), f.z);
      const d = v.distanceTo(cam.position);
      if (d > PIN_RANGE || d < PIN_NEAR) return;
      const e = cam.matrixWorldInverse.elements, ahead = -(e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14]); // depth, not distance: else a pin at the side of the view comes out larger
      if (ahead < 0.5) return;
      if (!p.pin) p.pin = this._makePin();
      const px = Rome.icons.width(d), w = px * this.render.metresPerPixel(ahead), m = p.pin.material, post = this.render.post;
      p.pin.visible = true;
      p.pin.position.copy(v);
      p.pin.scale.set(w, (w * Rome.icons.H) / Rome.icons.W, 1);
      p.pin.updateMatrix();
      p.pin.updateMatrixWorld(true);
      m.color.setScalar(post ? (GAIN * 0.6) / post.finalMat.uniforms.uExposure.value : 1);
      m.opacity = d > PIN_RANGE * FADE ? (PIN_RANGE - d) / (PIN_RANGE * (1 - FADE)) : 1;
      const at = this.render.toScreen(v.x, v.y, v.z);
      if (at) p.box = { x0: at[0] - px / 2, x1: at[0] + px / 2, y0: at[1] - (px * Rome.icons.H) / Rome.icons.W, y1: at[1], d };
    }

    _makePin() {
      const map = new THREE.CanvasTexture(Rome.icons.sprite('painting'));
      map.colorSpace = THREE.SRGBColorSpace;
      const pin = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      pin.center.set(0.5, 0);
      pin.renderOrder = 10;
      pin.frustumCulled = false;
      pin.raycast = () => {};
      Object.assign(pin.userData, { overlay: true, noFarShadow: true });
      this.game.factories.gamesIcon(pin);
      return pin;
    }
  }

  Object.assign(Rome.systems, { PaintingSystem });
})(window.Rome);
