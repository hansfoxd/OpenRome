/**
 * SettingsPanel: the controls for how the city is seen and heard, opened with O or the gear. It releases the mouse
 * while open so the person can click, and takes it again on closing. Everything here reads and writes the game's own
 * state (sky clock, markers, audio, player, quality presets), so the keys that do the same stay in step: the panel
 * follows them through `update()`.
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;

  const KEYS = [
    ['Mouse', 'look'], ['Right button', 'zoom in (hold)'], ['W A S D', 'move'], ['Shift', 'sprint / faster'], ['Z', 'slow walking / slow flying on, off'], ['Space', 'jump / up (flying)'], ['E', 'up (flying)'], ['Q', 'down (flying)'],
    ['C', 'crouch (walking, hold)'], ['F', 'fly / walk'], ['V', 'open / shut the door or gate you stand at'], ['T', 'time, weather and pause, in a small panel (in the builder: an hour forward)'], ['Shift+T', 'an hour back'],
    ['Backspace', 'pause time, people and weather; in a game: leave it'], ['0', 'clock: stopped, running, fast'], ['1 to 9', 'in the builder: its tabs'], ['I', 'history and photos of the monument aimed at'], ['Y', 'icons over monuments and your markers, and what each icon means'], ['Ctrl+Y', 'free the mouse to choose which icons to show'],
    ['P', 'sound: how loud the effects and the music are, or mute; pauses a game'], ['M', 'map; right-click it to set a travel marker'], ['R', 'explore: a menu of travel, tours, paintings, graffiti, coins, icons and evidence colours'], ['J', 'write on the wall before you, or rub out a text of yours; only you see it'], ['L', 'travel: search every place and go there'], ['U', 'guided tours: fly along one, or make your own'], ['B', 'paintings of Rome, each seen from where its painter stood'], ['X', 'open / close the photo mode: a free camera, with the hour and the weather to choose; Enter there takes the picture'], ['N', 'the lost coins, once you switch them on in the explore menu: which you have found, and riddles for the others'], ['O', 'these settings'], ['H', 'hide / show the bar at the bottom'], ['K', 'copy the name aimed at'], ['G', 'evidence colours: how sure each thing is'], ['Left button', 'do what the button before you says: play a game, see a painting, open a door; Enter does the same'], ['Tab', 'open / close the builder'], ['F5', 'reload the game and stay where you are'], ['Esc', 'release the mouse and leave full screen; in the builder, or with Esc stays in full screen above, one after the other'],
  ];

  const MOUSE = [20, 300]; // percent of the game's own mouse sensitivity, the least and the most

  class SettingsPanel {
    /** `root` is the empty #settings element. `explore` is the ExploreHud (for the frame rate), `keybar` the KeyBar, `log` the SpeechLog. */
    constructor(root, game, explore, keybar, log, options) {
      this.root = root;
      this.game = game;
      this.explore = explore;
      this.keybar = keybar;
      this.log = log;
      this.options = options || {};
      this.open = false;
      this._build();
      const saved = Rome.quality.saved;
      if (saved.quality && Rome.quality.presets[saved.quality]) Rome.quality.apply(game, saved.quality);
      if (saved.freezeDay && !/[?&]clock=/.test(window.location.search)) game.sky.clock = 0;
      if (saved.mouse >= MOUSE[0] && saved.mouse <= MOUSE[1]) game.input.sensitivity = saved.mouse / 100;
      game.input.keepEsc = saved.keepEsc === true;
      this._setSolid(saved.flySolid !== false);
      this._setHead(saved.headMove === true);
      if (saved.cap60) game.maxFps = 60;
      this.explore.setPlace(saved.place !== false);
      this.explore.setCoords(saved.showCoords === true);
      for (const kind of saved.iconsOff || (saved.pins === false ? ['marker'] : [])) game.markers.off.add(kind); // `pins` is how it was kept before
      if (saved.paintingPosts === true) game.markers.off.delete('painting'); else game.markers.off.add('painting'); // hidden until asked for, whatever else was left out
      game.markers.onChoose = () => { Rome.quality.save({ iconsOff: [...game.markers.off], paintingPosts: game.markers.wants('painting') }); this.sync(); };
      this.explore.setFps(saved.showFps === true);
      this.keybar.setWanted(saved.shortcuts !== false);
      this.log.setOn(saved.speechLog === true);
      this.sync();
    }

    _build() {
      const g = this.game, root = this.root;
      const head = ui.el('header');
      head.append(ui.el('h2', null, 'Settings'));
      head.append(ui.button('Close', () => this.close(), 'ui-close'));
      root.append(head);
      const body = ui.el('div', 'ui-body');
      root.append(body);

      // Sound
      if (g.audio) {
        const snd = ui.section('Sound');
        this.sound = ui.toggle((on) => { g.audio.unlock(); g.audio.setMuted(!on); this.sync(); });
        snd.append(ui.row('Sound', this.sound.el, 'P opens these three anywhere, in the games too'));
        const loud = (what) => ui.slider(0, 100, 5, (v) => Math.round(v) + '%', (v) => {
          g.audio.unlock();
          what.setVolume(v / 100);
          if (v > 0 && g.audio.muted) g.audio.setMuted(false); // turning it up also turns it on
        });
        this.volume = loud(g.audio);
        this.music = loud(g.music);
        snd.append(ui.row('Effects', this.volume.el, 'the city and all the games'), ui.row('Music', this.music.el));
        snd.append(ui.button('Hear and change the sounds', () => window.open('sounds.html', 'rome-sounds')));
        body.append(snd);
      }

      // View
      const view = ui.section('View');
      this.mode = ui.choice([['walk', 'Walk'], ['fly', 'Fly']], (v) => this._setFlying(v === 'fly'));
      view.append(ui.row('Movement', this.mode.el, 'F'));
      this.mouse = ui.slider(MOUSE[0], MOUSE[1], 5, (v) => Math.round(v) + '%', (v) => { g.input.sensitivity = v / 100; Rome.quality.save({ mouse: v }); });
      view.append(ui.row('Mouse sensitivity', this.mouse.el, 'how fast the view turns, in the games and tours too'));
      this.esc = ui.toggle((on) => { g.input.keepEsc = on; g.input.holdKeys(); Rome.quality.save({ keepEsc: on }); this.sync(); });
      if (g.input.canLockKeys) view.append(ui.row('Esc stays in full screen', this.esc.el, 'Esc frees the mouse first, and leaves full screen when pressed again; the browser then shows its full screen message whenever a panel opens or closes'));
      this.solid = ui.toggle((on) => { this._setSolid(on); Rome.quality.save({ flySolid: on }); this.sync(); });
      view.append(ui.row('Collision when flying', this.solid.el, 'off: fly through walls'));
      this.head = ui.toggle((on) => { this._setHead(on); Rome.quality.save({ headMove: on }); this.sync(); });
      view.append(ui.row('Head movement', this.head.el, 'the view moves with your steps on foot'));
      this.fps = ui.toggle((on) => { this.explore.setFps(on); Rome.quality.save({ showFps: on }); this.sync(); });
      view.append(ui.row('Show frame rate', this.fps.el, 'at the top left'));
      this.shortcuts = ui.toggle((on) => this.showBar(on));
      view.append(ui.row('Show the bar', this.shortcuts.el, 'at the bottom, with the buttons, the clock and the compass; H. How to move is under Keyboard controls, below'));
      this.place = ui.toggle((on) => { this.explore.setPlace(on); Rome.quality.save({ place: on }); this.sync(); });
      view.append(ui.row('Show area name', this.place.el, 'where you are, at the left of the bar'));
      this.said = ui.toggle((on) => { this.log.setOn(on); Rome.quality.save({ speechLog: on }); this.sync(); });
      view.append(ui.row('Log of what people say', this.said.el, 'the last lines said near you, at the left'));
      this.coords = ui.toggle((on) => { this.explore.setCoords(on); Rome.quality.save({ showCoords: on }); this.sync(); });
      view.append(ui.row('Show coordinates', this.coords.el, 'position and aim, for screenshots; at the top left'));
      this.cap = ui.toggle((on) => { g.maxFps = on ? 60 : 0; Rome.quality.save({ cap60: on }); this.sync(); });
      view.append(ui.row('Limit to 60 fps', this.cap.el, 'saves power on fast screens'));
      this.icons = ui.toggle((on) => { if (g.markers.enabled !== on) g.markers.toggle(); this.sync(); });
      view.append(ui.row('Icons over monuments', this.icons.el, 'Y; click a kind in their legend to leave it out'));
      this.pins = ui.toggle((on) => g.markers.choose(['marker'], on));
      view.append(ui.row('My markers', this.pins.el, 'with the icons, Y; placed in the travel menu, L'));
      this.posts = ui.toggle((on) => g.markers.choose(['painting'], on));
      view.append(ui.row('Paintings in the city', this.posts.el, 'a post where each painter stood; the list of them all is B'));
      body.append(view);

      // Graphics
      const gfx = ui.section('Graphics');
      this.quality = ui.choice(Rome.quality.order.map((k) => [k, Rome.quality.presets[k].title]), (k) => { Rome.quality.apply(g, k); this.sync(); });
      gfx.append(ui.row('Quality', this.quality.el));
      this.qualityNote = ui.el('p', 'ui-note');
      gfx.append(this.qualityNote);
      const looks = Rome.looks.LOOKS;
      this.look = ui.choice(Object.keys(looks).map((k) => [k, looks[k].title]), (k) => { Rome.looks.set(k); Rome.quality.save({ look: k }); this.sync(); });
      gfx.append(ui.row('Look', this.look.el));
      this.lookNote = ui.el('p', 'ui-note');
      gfx.append(this.lookNote);
      this.effects = {}; // the costly effects of the picture, each with a switch
      for (const [name, e] of Object.entries(Rome.quality.EFFECTS)) {
        this.effects[name] = ui.toggle((on) => { Rome.quality.setEffect(g, name, on); this.sync(); });
        gfx.append(ui.row(e.title, this.effects[name].el, e.note));
      }
      this.max = ui.toggle((on) => { g.maxRender.set(on); this.sync(); });
      gfx.append(ui.row('Max render', this.max.el, 'for pictures only: slow; the photo mode, X, has it too'));
      this.maxNote = ui.el('p', 'ui-note');
      gfx.append(this.maxNote);
      body.append(gfx);

      // What is built: the same choices as on the start screen (ui/start.js). They take effect at the next load.
      const city = ui.section('City');
      this.city = { limit: g.plan.limit, squares: g.plan.limit === 'own' ? g.plan.squares : [], monumentsOnly: !!g.plan.monumentsOnly };
      this.built = Rome.start.controls((patch) => { Object.assign(this.city, patch); Rome.start.keep(this.city); this.sync(); });
      this.rebuild = ui.button('', () => Rome.reloadWithEdits());
      city.append(this.built.rows[0], this.built.map, this.built.rows[1], this.built.note, this.rebuild, this.built.clear);
      this.flats = ui.toggle((on) => ui.flats.set(on).then(() => this.sync()));
      city.append(ui.row('Flats to climb to', this.flats.el, 'behind the open street stairs; at once, without a reload'));
      body.append(city);

      // Time and weather
      const sky = ui.section('Time and weather');
      this.hour = ui.slider(0, 24, 0.25, (h) => this._clock(h), (h) => g.sky.setHour(Math.min(h, 23.99)));
      sky.append(ui.row('Hour of day', this.hour.el, 'T has it too'));
      this.pause = ui.toggle((on) => { if (Rome.clock.paused !== on) Rome.clock.toggle(); this.sync(); });
      sky.append(ui.row('Pause time', this.pause.el, 'Backspace · stops people, clouds, rain, water'));
      this.freeze = ui.toggle((on) => this._freezeDay(on));
      sky.append(ui.row('Freeze time of day', this.freeze.el, 'sun and light stay; people and clouds move'));
      this.clock = ui.choice([[0, 'Stopped'], [1, 'Running'], [2, 'Fast']], (c) => { this.setClock(c); this.sync(); });
      sky.append(ui.row('Clock', this.clock.el, '0'));
      this.weather = ui.choice(Rome.weatherNames.map((n) => [n, n[0].toUpperCase() + n.slice(1)]), (n) => { g.sky.setWeather(n); this.sync(); });
      sky.append(ui.row('Weather', this.weather.el, 'T has it too'));
      body.append(sky);

      // Tools and keys
      const more = ui.section('More');
      const buttons = ui.el('div', 'ui-buttons');
      buttons.append(
        ui.button('Builder tools (Tab)', () => { this.close(false); if (this.options.openBuilder) this.options.openBuilder(); }),
        ui.button('Map (M)', () => { this.close(false); if (this.options.openMap) this.options.openMap(); }),
        ui.button('Travel (L)', () => { this.close(false); if (this.options.openTravel) this.options.openTravel(); }),
      );
      more.append(buttons);
      const details = ui.el('details');
      details.append(ui.el('summary', null, 'Keyboard controls'), ui.keys(KEYS));
      more.append(details);
      body.append(more);
    }

    /** Sets the day clock (0 stopped, 1 running, 2 fast); a running speed is remembered for when the freeze is lifted. */
    /** How fast the day passes: 0 stopped, 1 running, 2 fast. The panel of T sets it too (ui/skypanel.js). */
    setClock(c) {
      const sky = this.game.sky;
      if (c) this._running = c;
      sky.clock = c;
      Rome.quality.save({ freezeDay: c === 0 });
      sky._said();
    }

    _freezeDay(on) {
      this.setClock(on ? 0 : this._running || 1);
      this.sync();
    }

    _clock(h) {
      const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
      return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    }

    _setFlying(fly) {
      const g = this.game;
      const p = g.world.get(g.player, 'PlayerControlled');
      if (!p || p.flying === fly || g.edits.active) { this.sync(); return; }
      p.flying = fly;
      const v = g.world.get(g.player, 'Velocity');
      if (v) v.x = v.y = v.z = 0;
      const body = g.world.get(g.player, 'Body');
      if (body) body.grounded = false;
      this.sync();
    }

    /** Shows or hides the strip at the foot of the view, for good. */
    showBar(on) {
      this.keybar.setWanted(on);
      Rome.quality.save({ shortcuts: on });
      this.sync();
    }

    /** Whether solid things stop the flying player. */
    _setSolid(on) {
      const g = this.game, p = g.world.get(g.player, 'PlayerControlled');
      if (p) p.flyThrough = !on;
    }

    /** Whether the view rises and falls with the steps. */
    _setHead(on) {
      const g = this.game, p = g.world.get(g.player, 'PlayerControlled');
      if (p) p.headMove = on;
    }

    /** Brings every control in line with the game. Called when something changes and while the panel is open. */
    sync() {
      const g = this.game, q = Rome.quality;
      const p = g.world.get(g.player, 'PlayerControlled');
      this.mode.set(p && p.flying ? 'fly' : 'walk');
      this.mouse.set(g.input.sensitivity * 100);
      this.esc.set(g.input.keepEsc);
      this.solid.set(!!p && !p.flyThrough);
      this.head.set(!!p && p.headMove);
      this.fps.set(this.explore.showFps);
      this.shortcuts.set(this.keybar.wanted);
      this.said.set(this.log.on);
      this.cap.set(!!g.maxFps);
      this.place.set(this.explore.placeOn);
      this.coords.set(this.explore.coordsOn);
      this.icons.set(g.markers.enabled);
      this.posts.set(g.markers.wants('painting'));
      this.pins.set(g.markers.wants('marker'));
      this.quality.set(q.current);
      this.flats.set(ui.flats.on);
      this.look.set(Rome.looks.name);
      this.lookNote.textContent = Rome.looks.now.note[0].toUpperCase() + Rome.looks.now.note.slice(1);
      this.built.set(this.city);
      this.rebuild.hidden = !Rome.start.some(this.city);
      this.rebuild.textContent = (g.edits.modes.some((m) => m.dirty) ? 'Save edits and reload' : 'Reload') + (Rome.start.isBuilt(this.city, g.plan) ? ', staying here (F5)' : ' to apply');
      const preset = q.presets[q.current];
      this.qualityNote.textContent = (preset.shadows ? 'Shadows ' + preset.shadows + ' px' : 'No sun shadows') + ' · detail to ' + preset.lod.near + ' / ' + preset.lod.mid
        + ' m · up to ' + Math.round(7000 * preset.crowd.pop) + ' people · ' + (preset.pixels > 1 ? 'full' : 'standard') + ' resolution';
      for (const name in this.effects) this.effects[name].set(q.effect(name));
      this.max.set(g.maxRender.on);
      this.maxNote.textContent = g.maxRender.words || g.maxRender.why
        || (g.maxRender.on ? 'Hold the view still: the picture gets better for a few seconds each time.' : 'Clear air, the city in full detail and true light. Hold the view still and it is worked out over a few seconds.');
      this.hour.set(g.sky.hour);
      this.pause.set(Rome.clock.paused);
      this.freeze.set(g.sky.clock === 0);
      this.clock.set(g.sky.clock);
      this.weather.set(g.sky.weather);
      if (this.sound) { this.sound.set(!g.audio.muted); this.volume.set(g.audio.volume * 100); this.music.set(g.music.volume * 100); }
    }

    toggle() { if (this.open) this.close(); else this.show(); }

    show() {
      if (this.open) return;
      this.open = true;
      this.root.hidden = false;
      if (document.pointerLockElement) document.exitPointerLock();
      this.sync();
      if (this.onToggle) this.onToggle(true);
    }

    /** `relock`: take the mouse back for looking round (not when another panel is about to open). */
    close(relock) {
      if (!this.open) return;
      this.open = false;
      this.root.hidden = true;
      if (relock !== false) this.game.input.lock();
      if (this.onToggle) this.onToggle(false);
    }
  }

  Rome.SettingsPanel = SettingsPanel;
})(window.Rome);
