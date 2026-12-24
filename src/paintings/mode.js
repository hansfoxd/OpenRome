/**
 * The mode of the paintings: takes the screen, the keys and the eye of the player from the walk, and gives them back as they were. Two
 * screens stand on it, the list (gallery.js) and one painting (viewer.js), each with `key(e)`, which answers whether it used the
 * key, and `close()`; the painting also has `frame(dt)`.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const DEG = Math.PI / 180;
  const DROP = 9; // m
  const QUIET = ['Crosshair', 'Markers', 'Entrances', 'Paintings', 'UserMarks', 'Travel', 'TravelMark', 'Speech']; // systems of the walk that rest meanwhile

  class Mode {
    constructor(game, id) {
      this.game = game;
      this.store = new C.Store();
      this.root = document.createElement('div');
      this.root.id = 'paintings';
      document.body.append(this.root);
      document.body.classList.add('at-painting');
      if (document.pointerLockElement) document.exitPointerLock();
      const [, player, t, , body, eye] = this._eye(), sky = game.sky;
      this.half = Math.tan((game.render.camera.fov * DEG) / 2) * eye.zoom; // of the plain view (ecs/systems/player.js)
      this.was = {
        at: { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch }, flying: player.flying, zoom: eye.zoom, grounded: body.grounded,
        hour: sky.hour, day: sky.day, clock: sky.clock, hold: sky._hold, weather: sky.weather, say: sky.onChange, systems: [],
      };
      if (game.paintings) game.paintings.hide();
      for (const s of game.world.systems) if (QUIET.includes(s.name)) { this.was.systems.push([s, s.enabled]); s.enabled = false; }
      sky.onChange = null;
      game.input.release();
      this.system = game.world.addSystem({ name: 'PaintingDrive', order: Rome.SystemOrder.Travel + 6, update: (dt) => { if (this.screen.frame) this.screen.frame(dt); else this._still(); } });
      this._key = (e) => this._onKey(e);
      this._up = (e) => e.stopImmediatePropagation();
      window.addEventListener('keydown', this._key, true);
      const rec = id && this.store.get(id);
      if (rec) this.view(rec); else this.gallery();
      window.addEventListener('keyup', this._up, true); // after the screen has its own
    }

    _eye() { return this.game.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body', 'CameraTarget']); }

    _still() {
      const [, , , v, body] = this._eye();
      v.x = v.y = v.z = body.wishX = body.wishZ = 0;
      body.wishJump = false;
    }

    /** The eye of the player at `pose`, seeing what a canvas of the sides `size` shows. */
    look(pose, size) {
      const [, player, t, , body, eye] = this._eye(), cam = this.game.render.camera, f = this.game.render.frame;
      this._still();
      player.flying = true;
      body.grounded = false;
      eye.eyeHeight = body.height - body.eyeDrop;
      eye.roll = 0;
      eye.zoom = this.half / Math.tan((C.upright(pose.fov, size) * DEG) / 2);
      Object.assign(t, { x: pose.pos[0], y: pose.pos[1] - eye.eyeHeight, z: pose.pos[2], yaw: pose.yaw * DEG, pitch: pose.pitch * DEG });
      const x = -pose.shift[0] * f.w, y = -pose.shift[1] * f.h, v = cam.view;
      if (!v || !v.enabled || v.offsetX !== x || v.offsetY !== y || v.width !== f.w || v.height !== f.h) cam.setViewOffset(f.w, f.h, x, y, f.w, f.h);
    }

    /** The hour of a painting, if it has one; else that of the walk. */
    light(hour) {
      const sky = this.game.sky, w = this.was;
      Object.assign(sky, { hour: Number.isFinite(hour) ? hour : w.hour, day: w.day, clock: w.clock, _hold: w.hold });
      const weather = Number.isFinite(hour) ? 'clear' : w.weather;
      if (sky.weather !== weather) sky.setWeather(weather, true);
    }

    reachable(rec) { const p = this.store.pose(rec); return !!p && this.game.plan.walkable(p.pos[0], p.pos[2], 0); }

    _open(make) {
      if (this.screen) this.screen.close();
      this.screen = null;
      this.screen = make();
    }

    gallery() { this._open(() => { this._back(); this.light(); return new C.Gallery(this); }); }
    view(rec) { this._open(() => new C.Viewer(this, rec)); }

    /** The player and the camera as they were when they came in. */
    _back() {
      const [, player, t, , body, eye] = this._eye(), cam = this.game.render.camera;
      this._still();
      Object.assign(t, this.was.at);
      player.flying = this.was.flying;
      body.grounded = this.was.grounded;
      body.stepOffset = body.eyeSpeed = 0;
      eye.zoom = this.was.zoom;
      cam.clearViewOffset();
    }

    /** Sets the player down on foot at the painter's place, or in the air there where the ground is far below or far away. */
    _land(pose) {
      const [, player, t, , body] = this._eye(), landing = this.game.travel.landing;
      let spot = null;
      for (let r = 0; r <= 40 && !spot; r += 4) {
        for (let k = 0; k < (r ? 12 : 1) && !spot; k++) {
          const x = pose.pos[0] + r * Math.sin((k * Math.PI) / 6), z = pose.pos[2] - r * Math.cos((k * Math.PI) / 6), y = landing.stand([x, z]);
          if (y !== null && pose.pos[1] - y < DROP) spot = { x, y, z };
        }
      }
      Object.assign(t, spot || { x: pose.pos[0], y: pose.pos[1] - body.height + body.eyeDrop, z: pose.pos[2] }, { yaw: pose.yaw * DEG, pitch: 0 });
      player.flying = !spot;
      body.grounded = !!spot;
    }

    /** `here`: stay where the painter stood. */
    leave(here) {
      const g = this.game, w = this.was, pose = this.screen.pose;
      this.screen.close();
      this._back();
      if (here && pose) this._land(pose);
      this.light();
      for (const [s, on] of w.systems) { if (on === undefined) delete s.enabled; else s.enabled = on; }
      g.world.systems.splice(g.world.systems.indexOf(this.system), 1);
      g.sky.onChange = w.say;
      g.input.release();
      window.removeEventListener('keydown', this._key, true);
      window.removeEventListener('keyup', this._up, true);
      this.root.remove();
      document.body.classList.remove('at-painting');
      C.active = null;
    }

    /** All keys are the mode's while it is open, but P for the sound and those of the browser. */
    _onKey(e) {
      if (e.code === 'KeyP' || /^F\d/.test(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
      const button = e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement, field = Rome.Input.typing(e);
      if (button && (e.code === 'Space' || e.code === 'Enter')) { e.stopImmediatePropagation(); return; }
      if (e.code !== 'Tab' && !(field && e.code.startsWith('Arrow')) && this.screen.key(e)) e.preventDefault();
      e.stopImmediatePropagation();
    }
  }

  C.active = null;
  C.enter = (game, id) => { if (!C.active) C.active = new Mode(game, id); };
})(window.Rome);
