/**
 * The mode of the guided tours: takes the screen, the keys and the eye of the player from the city walk and gives them back as they were.
 * Three screens stand on it, one at a time: the menu (ui/menu.js), the player (ui/player.js) and the editor (ui/editor.js). A screen has
 * `key(e)`, which answers whether it used the key, and `close()`; the player and the editor also `frame(dt)` before the city follows the
 * camera and `late()` after it.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const REST = ['Entrances', 'UserMarks', 'Travel', 'Speech']; // systems of the walk that rest meanwhile, with those of ui/screen.js
  const FLY = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  const EDIT_SPEED = 14; // m/s of flight in the editor; Shift is four times that

  class Mode {
    /** `scene`: { tour, onTime(t), onEnd } plays that one tour without its bar, as a cut scene, and leaves when it is over. */
    constructor(game, scene) {
      this.game = game;
      this.root = document.createElement('div');
      this.root.id = 'tours';
      document.body.append(this.root);
      document.body.classList.add('touring');
      if (document.pointerLockElement) document.exitPointerLock();
      this._keepCity();
      this.store = new C.Store();
      const { SystemOrder: O } = Rome;
      this.systems = [
        { name: 'TourDrive', order: O.Travel + 5, update: (dt) => { if (this.screen.frame) this.screen.frame(dt); else this._still(); } },
        { name: 'TourDraw', order: O.Speech + 5, update: () => { if (this.screen.late) this.screen.late(); } },
      ];
      for (const s of this.systems) game.world.addSystem(s);
      this._key = (e) => this._onKey(e);
      this._up = (e) => { if (!this.flies) e.stopImmediatePropagation(); };
      window.addEventListener('keydown', this._key, true);
      window.addEventListener('keyup', this._up, true);
      if (scene) this.play(scene.tour, 0, () => { this.leave(); scene.onEnd(); }, scene); else this.menu();
    }

    /** What the walk had, for the way out. */
    _keepCity() {
      const g = this.game, [, player, t, , body, eye] = g.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body', 'CameraTarget']), sky = g.sky;
      this.was = {
        at: { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch }, flying: player.flying, speed: player.flySpeed, through: player.flyThrough, slow: player.slowFlight, zoom: eye.zoom, grounded: body.grounded,
        hour: sky.hour, day: sky.day, clock: sky.clock, hold: sky._hold, weather: sky.weather, say: sky.onChange,
        covered: g.input.covered, editing: g.input.editing, free: g.input.freeMouse,
      };
      this.give = Rome.screen.take(g, 'tours', REST);
      sky.onChange = null; // the tour's own weather is not announced
      g.input.release();
    }

    /** While no tour runs the player stays where they are. */
    _still() {
      const [, , , v, body] = this._eye();
      v.x = v.y = v.z = body.wishX = body.wishZ = 0;
      body.wishJump = false;
    }

    _eye() { return this.game.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body', 'CameraTarget']); }

    /** The sky as it was in the walk, for the menu and for a tour that says nothing of it. */
    sky() {
      const sky = this.game.sky, w = this.was;
      Object.assign(sky, { hour: w.hour, day: w.day, clock: w.clock, _hold: w.hold });
      if (sky.weather !== w.weather) sky.setWeather(w.weather, true);
    }

    /** `on`: the editor, which flies about with a cursor on the screen like the builder. */
    fly(on) {
      const input = this.game.input, [, player] = this._eye();
      this.flies = on;
      input.release();
      input.editing = input.freeMouse = on;
      player.flying = on || player.flying;
      player.flySpeed = on ? EDIT_SPEED : this.was.speed;
      player.flyThrough = on || this.was.through;
      player.slowFlight = false;
    }

    /** Whether the bubbles over the people of the city (ecs/systems/speech.js) show. `leave` puts the system back as it was. */
    speech(on) {
      const s = this.game.world.systems.find((q) => q.name === 'Speech');
      if (s) s.lend(on ? 'tours' : null);
      document.body.classList.toggle('tour-speech', on);
    }

    // ---------------------------------------------------------------- the screens

    _open(make) {
      if (this.screen) this.screen.close();
      this.screen = make();
    }

    menu(tab) { this._open(() => { this.sky(); return new C.Menu(this, tab); }); }
    /** `back`: where the way out of the tour leads, if not to the menu. */
    play(tour, from, back, scene) { this._open(() => new C.Player(this, tour, from, back, scene)); }
    edit(tour, at) { this._open(() => new C.Editor(this, tour, at)); }

    /** Whether all of a tour is in the part of the city that is loaded. */
    reachable(tour) {
      const plan = this.game.plan;
      return !plan.limit || tour.items.every((i) => i.track !== 'camera' || plan.walkable(i.pos[0], i.pos[2], 0));
    }

    /** Puts the player back where they were when they came in. */
    back() {
      const [, player, t, v, body] = this._eye();
      Object.assign(t, this.was.at);
      v.x = v.y = v.z = 0;
      player.flying = this.was.flying;
      body.grounded = this.was.grounded;
    }

    /** Sets the player down on foot where the view is now, on the ground under it. */
    land() {
      const [, player, t, v, body] = this._eye(), landing = this.game.travel.landing;
      v.x = v.y = v.z = 0;
      let spot = null;
      for (let r = 0; r <= 40 && !spot; r += 4) {
        for (let k = 0; k < (r ? 12 : 1) && !spot; k++) {
          const x = t.x + r * Math.sin((k * Math.PI) / 6), z = t.z - r * Math.cos((k * Math.PI) / 6), y = landing.stand([x, z]);
          if (y !== null) spot = { x, y, z };
        }
      }
      Object.assign(t, spot || { y: this.game.terrain.heightAt(t.x, t.z) });
      t.pitch = 0;
      player.flying = false;
      body.grounded = !!spot;
      body.fastFall = !spot;
    }

    /** `here`: stay where the tour is, on foot. */
    leave(here) {
      const g = this.game, w = this.was, input = g.input;
      this.screen.close();
      this.sky();
      this.fly(false);
      const [, player, , , body, eye] = this._eye();
      eye.zoom = w.zoom;
      Object.assign(player, { flySpeed: w.speed, flyThrough: w.through, slowFlight: w.slow });
      body.stepOffset = body.eyeSpeed = 0;
      if (here) this.land(); else this.back();
      this.give();
      for (const s of this.systems) g.world.removeSystem(s);
      g.sky.onChange = w.say;
      Object.assign(input, { editing: w.editing, freeMouse: w.free, covered: w.covered });
      input.release();
      window.removeEventListener('keydown', this._key, true);
      window.removeEventListener('keyup', this._up, true);
      this.store.close();
      this.root.remove();
      document.body.classList.remove('touring');
      C.active = null;
    }

    // ---------------------------------------------------------------- keys

    /** All keys are the tour's: the screen has them first, flying the rest, and what is left does nothing. */
    _onKey(e) {
      if (Rome.Input.typing(e)) {
        e.stopImmediatePropagation(); // the walk has shortcuts for letters
        if (this.screen.typed) this.screen.typed(e);
        return;
      }
      if (this.screen.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (/^F\d/.test(e.code)) return;
      if (this.flies && FLY.includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) return;
      if (['Tab', 'Space', 'Backspace', 'Quote', 'Slash'].includes(e.code) && !(e.target instanceof HTMLButtonElement && e.code !== 'Tab')) e.preventDefault();
      e.stopImmediatePropagation();
    }
  }

  C.active = null;
  C.enter = (game, scene) => { if (!C.active) C.active = new Mode(game, scene); };
})(window.Rome);
