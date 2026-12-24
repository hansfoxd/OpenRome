/**
 * The mode of the Ides of March: one walks about in the hall among people who stand still, as in a painting one can step into, or
 * stands where the painter stood and lays the painting over it.
 *
 * It keeps to the rules of the other modes: loaded on demand (src/ui/ides-gate.js), only `Rome.ides` is added to the page, its one
 * object goes in through `factories.crowdField`, and what it takes from the walk (keys, eye, a few systems) it gives back as it was.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.ides = Rome.ides || {});
  const RECORD = 'lm-0032';
  const QUIET = ['Crosshair', 'Markers', 'UserMarks', 'TravelMark', 'Speech']; // systems of the walk that rest meanwhile
  const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyP'];
  const PACE = 1.9, FAST = 3.8; // m/s
  const EYES = 1.62; // m over the floor while walking
  const RISE = 9; // 1/s: how quickly the eye follows the feet up a step
  const STIR = 3; // px the mouse moves in a frame before one leaves the painter's view

  class Mode {
    constructor(game) {
      const rec = game.plan.get('landmarks', RECORD);
      if (!rec) throw new Error('the Theatre of Pompey is not in this plan.');
      this.game = game;
      this.scene = new C.Scene(game, rec);
      this.ui = new C.Ui();
      const [, player, t, , body, eye] = this._eye();
      this.was = {
        at: { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch }, flying: player.flying, grounded: body.grounded, eyeHeight: eye.eyeHeight, zoom: eye.zoom, systems: [],
      };
      this.half = Math.tan((game.render.camera.fov * Math.PI) / 360) * eye.zoom; // of the plain view (ecs/systems/player.js)
      for (const s of game.world.systems) if (QUIET.includes(s.name)) { this.was.systems.push([s, s.enabled]); s.enabled = false; }
      game.input.release();
      this._key = (e) => this._onKey(e);
      window.addEventListener('keydown', this._key, true);
      this.system = game.world.addSystem({ name: 'Ides', order: Rome.SystemOrder.Travel + 6, update: (dt) => this.update(Math.min(dt, 0.1)) });
      this.at = { x: 0, y: 0, z: 0 };
      this.stand();
      this.scene.show(true);
    }

    _eye() { return this.game.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body', 'CameraTarget']); }

    /** To the painter's place, seeing what they painted. */
    stand() {
      const [, , t] = this._eye();
      Object.assign(this.at, { x: 0, y: 0, z: 0 });
      t.yaw = this.scene.turn;
      t.pitch = 0;
      this.there = true;
      this.eyes = this.scene.eye.height;
    }

    /** The largest box of the painting's shape in the window. */
    _box() {
      const { w, h } = this.game.render.frame, [pw, ph] = this.scene.eye.size, k = Math.min(w / pw, h / ph);
      return { x: (w - pw * k) / 2, y: (h - ph * k) / 2, w: pw * k, h: ph * k, k };
    }

    _walk(dt, t) {
      const input = this.game.input;
      const on = input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']), side = input.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
      if (!on && !side) return;
      const far = ((input.isDown('ShiftLeft') || input.isDown('ShiftRight') ? FAST : PACE) * dt) / Math.hypot(on, side);
      const a = t.yaw - this.scene.turn, s = Math.sin(a), c = Math.cos(a); // 0 looks along the y of the scene
      this.there = false;
      this.scene.walk(this.at, (s * on + c * side) * far, (c * on - s * side) * far);
    }

    update(dt) {
      const g = this.game, cam = g.render.camera, f = g.render.frame, [, player, t, v, body, eye] = this._eye(), at = this.at;
      if (this.there && Math.hypot(g.input.lookX, g.input.lookY) > STIR) this.there = false;
      this._walk(dt, t);
      const want = at.z + (this.there ? this.scene.eye.height : EYES);
      this.eyes += (want - this.eyes) * (1 - Math.exp(-dt * RISE));
      player.flying = true; // the walk's own body keeps still
      v.x = v.y = v.z = body.wishX = body.wishZ = 0;
      body.grounded = false;
      eye.roll = 0;
      eye.eyeHeight = body.height - body.eyeDrop;
      const p = this.scene.world(at.x, at.y, this.eyes);
      Object.assign(t, { x: p.x, y: p.y - eye.eyeHeight, z: p.z });
      const box = this._box();
      if (this.there) {
        const E = this.scene.eye, x = f.w / 2 - (box.x + E.centre[0] * box.k), y = f.h / 2 - (box.y + E.centre[1] * box.k), o = cam.view;
        t.yaw = this.scene.turn;
        t.pitch = 0;
        eye.zoom = (this.half * E.focal * box.k) / (f.h / 2);
        if (!o || !o.enabled || o.offsetX !== x || o.offsetY !== y || o.fullWidth !== f.w || o.fullHeight !== f.h) cam.setViewOffset(f.w, f.h, x, y, f.w, f.h);
      } else {
        this.painted = false;
        if (cam.view && cam.view.enabled) { cam.clearViewOffset(); eye.zoom = 1; }
      }
      this.ui.lay(this.there && { x: f.x + box.x, y: f.y + box.y, w: box.w, h: box.h }, this.there && !!this.painted);
      this.ui.help(this.there, g.input.locked, this.painted);
      this.ui.tick(dt);
    }

    /** The keys of the walk go through to the input; the others are the mode's while it is open. */
    _onKey(e) {
      if (MOVES.includes(e.code) || /^F\d/.test(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'KeyV') { this.painted = false; this.stand(); }
      else if (e.code === 'KeyC') { this.painted = !(this.there && this.painted); if (!this.there) this.stand(); }
      else if (e.code === 'KeyI') this.ui.toggle();
      else if (e.code === 'Escape') this.leave();
    }

    leave() {
      const g = this.game, w = this.was, [, player, t, , body, eye] = this._eye();
      window.removeEventListener('keydown', this._key, true);
      g.world.systems.splice(g.world.systems.indexOf(this.system), 1);
      for (const [s, on] of w.systems) { if (on === undefined) delete s.enabled; else s.enabled = on; }
      g.render.camera.clearViewOffset();
      Object.assign(t, w.at);
      player.flying = w.flying;
      Object.assign(body, { grounded: w.grounded, stepOffset: 0, eyeSpeed: 0 });
      Object.assign(eye, { eyeHeight: w.eyeHeight, zoom: w.zoom });
      this.scene.dispose();
      this.ui.destroy();
      g.input.release();
      C.active = null;
    }
  }

  C.active = null;
  C.enter = (game) => { if (!C.active) C.active = new Mode(game); };
})(window.Rome);
