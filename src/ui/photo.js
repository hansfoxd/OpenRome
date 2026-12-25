/**
 * PhotoMode: X, or its button in the key bar. The view leaves the walker and flies freely, through walls too, with nothing of the game over it but a
 * small panel: the hour, the weather, the zoom, whether people and clouds stand still, whether what people say is in the picture
 * (off at first; ecs/systems/speech.js, ui/speechprint.js), max render (ecs/systems/maxrender.js)
 * and the button for the picture, which Enter takes too (ui/shot.js). H hides the panel. The mouse is free, and
 * dragging turns the view; a click on it does nothing. X or Esc leaves, and the walk goes on where it was, at its own hour and in its own weather.
 *
 * The view is the player themselves, moved about, as in the guided tours: what must not follow them asks `Rome.screen.holder` (ui/screen.js).
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const KEY = 'KeyX'; // opens and closes
  const TAKE = ['Enter', 'NumpadEnter'];
  const REST = ['Entrances', 'UserMarks', 'Travel', 'TravelMark', 'Speech', 'Doors']; // systems of the walk that rest meanwhile, with those of ui/screen.js
  const FLY = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ', 'Space', 'ShiftLeft', 'ShiftRight'];
  const SPEED = 8; // m/s; Shift is four times that, Z a tenth
  const WIDE = 0.6, LONG = 8; // the zoom at its ends; 1 is the plain view
  const NOTCH = 1.1; // times the zoom for a notch of the wheel
  const MINUTES = 10; // that an arrow moves the hour

  class PhotoMode {
    /** `root` is the empty #photopanel, `shot` what saves the picture, `say(text, ms)` puts a line on the screen. */
    constructor(root, game, shot, say) {
      this.root = root;
      this.game = game;
      this.shot = shot;
      this.say = say;
      this.was = null; // how the walk was left; null while the mode is off
      this._build();
      game.world.addSystem({ name: 'PhotoMode', order: Rome.SystemOrder.PlayerInput - 5, update: () => { if (this.was) this._frame(); } });
      window.addEventListener('keydown', (e) => {
        if (this.was || e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e)) return;
        if (Rome.ui.gamesOpen(game)) this.enter();
      });
      this._key = (e) => this._press(e);
      this._drag = (e) => { // the right button turns the view by itself (core/input.js)
        const input = this.game.input;
        if (!input.isDown('Mouse0') || input.isDown('Mouse2')) return;
        const by = input.moved(e);
        input.lookX += by[0];
        input.lookY += by[1];
      };
    }

    /** The mode while it is on, else null. */
    get active() { return this.was ? this : null; }

    _build() {
      const ui = Rome.ui, g = this.game, sync = () => this.sync();
      const head = el('header'), close = ui.button('\u00d7', () => this.leave(), 'ui-close');
      this.now = el('span');
      close.title = 'Back to the walk (X)';
      head.append(el('b', null, 'Photo'), this.now, close);
      this.sky = Rome.skyControls(g.sky, sync, { step: 0.05, now: true }); // at once: the time may stand still
      this.zoom = ui.slider(Math.log(WIDE), Math.log(LONG), 0.01, (v) => Math.exp(v).toFixed(1) + '\u00d7', (v) => { this._eye()[5].lens = Math.exp(v); });
      this.still = ui.toggle((on) => this._freeze(on));
      this.talk = ui.toggle((on) => {
        Rome.quality.save({ photoSpeech: on });
        this._speech(on);
        this.sync();
        if (!on) return;
        g.speech.update(0, g.world);
        if (!g.speech.pool.some((b) => b.person)) this.say('Nobody near is talking in this view', 3000);
      });
      this.max = ui.toggle((on) => { g.maxRender.set(on); this.sync(); });
      this.note = el('p', 'ui-note');
      const take = ui.button('Take picture ', () => this.shot.take(), 'photo-take');
      take.append(el('kbd', null, 'Enter'));
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['Drag', 'look'], ['WASD', 'fly'], ['E Q', 'up, down'], ['Shift', 'faster'], ['Z', 'slow'], ['Wheel', 'zoom'], ['H', 'hide this'], ['X', 'leave']]) {
        const pair = el('span');
        pair.append(el('kbd', null, key), ' ' + what);
        foot.append(pair, ' ');
      }
      this.root.append(head, this.sky.hour, this.sky.times, this.sky.weather, ui.row('Zoom', this.zoom.el), ui.row('Freeze people and clouds', this.still.el));
      if (g.speech) this.root.append(ui.row('Speech bubbles', this.talk.el));
      this.root.append(ui.row('Max render', this.max.el), this.note, take, foot);
    }

    _eye() { return this.game.world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body', 'CameraTarget']); }

    enter() {
      const g = this.game, input = g.input, sky = g.sky, [, player, t, v, body, eye] = this._eye();
      this.was = {
        at: { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch }, flying: player.flying, speed: player.flySpeed, through: player.flyThrough, slow: player.slowFlight, grounded: body.grounded,
        hour: sky.hour, day: sky.day, clock: sky.clock, hold: sky._hold, weather: sky.weather, say: sky.onChange, paused: Rome.clock.paused, max: g.maxRender.on,
        editing: input.editing, free: input.freeMouse,
      };
      this.give = Rome.screen.take(g, 'photo', REST);
      Object.assign(player, { flying: true, flyThrough: true, slowFlight: false, flySpeed: SPEED, streetLight: !this.was.flying });
      v.x = v.y = v.z = 0;
      body.grounded = false;
      eye.lens = 1;
      sky.onChange = null; // the panel shows it
      sky.clock = 0;
      this._freeze(true);
      g.render.clean = true;
      input.release();
      input.editing = input.freeMouse = true;
      if (document.pointerLockElement) document.exitPointerLock();
      window.addEventListener('keydown', this._key, true);
      document.addEventListener('mousemove', this._drag);
      document.body.classList.add('photo');
      this._speech(!!Rome.quality.saved.photoSpeech);
      this.root.hidden = false;
      this.sync();
    }

    leave() {
      const g = this.game, w = this.was, input = g.input, sky = g.sky, [, player, t, v, body, eye] = this._eye();
      window.removeEventListener('keydown', this._key, true);
      document.removeEventListener('mousemove', this._drag);
      document.body.classList.remove('photo');
      this.root.hidden = true;
      this.shot.waiting = false;
      if (!w.max) g.maxRender.set(false);
      g.render.clean = false;
      this._speech(false);
      this.give();
      Object.assign(t, w.at);
      v.x = v.y = v.z = 0;
      Object.assign(player, { flying: w.flying, flySpeed: w.speed, flyThrough: w.through, slowFlight: w.slow, streetLight: false });
      Object.assign(body, { grounded: w.grounded, stepOffset: 0, eyeSpeed: 0 });
      eye.lens = eye.zoom = 1;
      Object.assign(sky, { hour: w.hour, day: w.day, clock: w.clock, _hold: w.hold });
      sky.setWeather(w.weather, true);
      sky.onChange = w.say;
      this._freeze(w.paused);
      input.release();
      Object.assign(input, { editing: w.editing, freeMouse: w.free });
      this.was = null;
      input.lock();
    }

    _freeze(on) {
      if (Rome.clock.paused !== on) Rome.clock.toggle();
      this.sync();
    }

    /** What people say, over the view and in the picture. */
    _speech(on) {
      const { speech } = this.game;
      if (!speech) return;
      speech.lend(on ? 'photo' : null);
      this.shot.over = on ? Rome.speechPrint : null;
      document.body.classList.toggle('photo-speech', on);
    }

    _frame() {
      const eye = this._eye()[5], turns = this.game.input.notches;
      if (turns) eye.lens = Math.max(WIDE, Math.min(LONG, eye.lens * NOTCH ** turns));
      this.sync();
    }

    /** All keys are the mode's but those that fly. */
    _press(e) {
      const code = e.code, sky = this.game.sky;
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(code)) return;
      if (FLY.includes(code)) {
        if (document.activeElement) document.activeElement.blur(); // a slider that was moved, or a button that Space would press
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (code === 'ArrowLeft' || code === 'ArrowRight') sky.addHours((code === 'ArrowLeft' ? -MINUTES : MINUTES) / 60);
      else if (e.repeat) return;
      else if (code === KEY || code === 'Escape') this.leave();
      else if (TAKE.includes(code)) this.shot.take();
      else if (code === 'Backspace' || code === 'Pause') this._freeze(!Rome.clock.paused);
      else if (code === 'KeyH') {
        this.root.hidden = !this.root.hidden;
        if (this.root.hidden) this.say('Enter takes the picture, H shows the panel again', 3000);
      }
    }

    /** Follows the game. */
    sync() {
      if (!this.was || this.root.hidden) return;
      const g = this.game, max = g.maxRender;
      const now = g.sky.timeString() + ' \u00b7 ' + g.sky.phaseName(), note = max.words || max.why || (max.on ? 'The picture is ready.' : 'Finer light and detail, for a view held still.');
      if (this.now.textContent !== now) this.now.textContent = now;
      if (this.note.textContent !== note) this.note.textContent = note;
      this.sky.sync();
      this.zoom.set(Math.log(this._eye()[5].lens));
      this.still.set(Rome.clock.paused);
      this.talk.set(!!this.shot.over);
      this.max.set(max.on);
    }
  }

  Rome.PhotoMode = PhotoMode;
})(window.Rome);
