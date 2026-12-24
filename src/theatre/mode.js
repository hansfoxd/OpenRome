/**
 * The controller of the theatre mode: the choice of part, input, the clock and the frame.
 *
 * It runs inside the main game's page, on its renderer and frame loop, and is kept apart in the same three ways as the arena's mode:
 * (1) it is loaded on demand (src/ui/theatre-gate.js) and only `Rome.theatre` is added to the page; (2) while it runs it takes the
 * keyboard (and, during a show, the mouse) in the capture phase, so the city's own keys never see a press, and it switches off the
 * city systems that would fight over the view (Camera, Crosshair, Markers), putting them back on leaving; (3) its only door into the
 * city is `factories.crowdField` (one Renderable) and a few calls (`Rome.seating.rows`, `plan.get`, `terrain.heightAt`, the hour of
 * `Rome.sky`, which it gives back). The building is the city's own model.
 *
 * The show runs on the clock of the sound while there is one, so steps and music cannot drift apart; without sound it runs on frames.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const R = C.rules;
  const SWITCH_OFF = ['Camera', 'Crosshair', 'Markers'];
  const LISTEN = [['keydown', '_kd'], ['keyup', '_ku'], ['mousedown', '_md'], ['mouseup', '_mu'], ['mousemove', '_mm'], ['contextmenu', '_cm']];
  let remembered = { role: 'spectator', story: 'mars', level: 'tiro', rank: 'citizen', sens: 1, awning: true };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const seedNow = () => (Date.now() & 0x7fffffff) ^ 0x2545f491;
  const KEYS = {}; for (const [k, codes] of Object.entries(R.keys)) for (const c of codes) KEYS[c] = k;

  class Mode {
    constructor(game) {
      this.game = game; this.state = 'new'; this.down = new Set(); this.pressed = new Set(); this.t = 0; this.lx = 0; this.ly = 0; this.zoom = false; this.drag = false; this.held = false;
      this.saved = []; this.opts = Object.assign({}, remembered); this.clock = null; this.lockTries = 0;
    }

    enter() {
      const g = this.game, rec = g.plan.get('landmarks', R.recordId);
      if (!rec || !Rome.seating || !Rome.seating.rows(rec, g.terrain).length) throw new Error('Pompey\u2019s Theatre has no seats in this plan.');
      this.rec = rec; this.ui = new C.Ui(); this.stage = new C.Stage(g, rec); this.mood = new C.HouseMood(); this.audio = new C.TheatreAudio(g);
      this.stage.setStory(R.stories[this.opts.story]); this.stage.buildHouse(11, null); this.stage.setAwning(this.opts.awning);
      this._listen();
      g.input.release(); g.input.onRelease = () => { this.down.clear(); this.zoom = false; this.held = false; };
      if (document.pointerLockElement) document.exitPointerLock();
      document.body.classList.add('theatre-mode');
      for (const s of g.world.systems) if (SWITCH_OFF.includes(s.name)) { this.saved.push([s, s.enabled]); s.enabled = false; }
      const sky = g.sky || Rome.sky; this.sky = sky && sky.setHour ? sky : null;
      if (this.sky) { this.wasSky = { hour: sky.hour, day: sky.day, clock: sky.clock, hold: sky._hold }; sky.hour = R.hour; sky.clock = 0; }
      this.system = { name: 'Theatre', order: 690, update: (dt) => this.update(dt) };
      g.world.addSystem(this.system);
      this.audio.start(true); this._menu();
    }

    _listen() {
      this._kd = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'F5' || e.code === 'F11' || e.code === 'F12') return;
        if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return;
        if (this.state !== 'show' && (e.code === 'Tab' || e.code === 'Enter' || e.code === 'Space')) { e.stopImmediatePropagation(); return; } // the buttons of a card by keyboard
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.repeat) return;
        this.pressed.add(e.code); this.down.add(e.code);
        if (this.state === 'show' && this.dancing && KEYS[e.code]) this._press(KEYS[e.code]); // at once, not at the next frame
      };
      this._ku = (e) => {
        this.down.delete(e.code); if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (this.state === 'show' || !(e.code === 'Tab' || e.code === 'Enter' || e.code === 'Space')) e.stopImmediatePropagation();
        if (this.state === 'show' && this.dancing && KEYS[e.code]) { this._sync(); this.show.release(KEYS[e.code]); }
      };
      this._md = (e) => {
        if (this.state !== 'show' || this.dancing) return;
        e.stopImmediatePropagation(); e.preventDefault();
        if (e.button === 2) { this.zoom = true; return; }
        this.held = true; if (!this._locked() && !this.drag) this._lock();
      };
      this._mu = (e) => { if (e.button === 2) this.zoom = false; else this.held = false; if (this.state === 'show' && !this.dancing) e.stopImmediatePropagation(); };
      this._mm = (e) => {
        if (this.state !== 'show' || this.dancing) return;
        e.stopImmediatePropagation();
        if (Math.abs(e.movementX) > 450 || Math.abs(e.movementY) > 450) return; // a lone huge jump is a browser glitch, not a hand
        if (this._locked() || (this.drag && this.held)) { this.lx += e.movementX; this.ly += e.movementY; }
      };
      this._cm = (e) => e.preventDefault();
      this._pl = () => { if (this._locked()) this.drag = false; else if (this.state === 'show' && !this.dancing && !this.drag && !this._closing) this._pause(); };
      this._pe = () => { this.drag = true; this.ui.note('The browser kept the mouse: hold the left button and drag to look.', 5); };
      for (const [n, f] of LISTEN) window.addEventListener(n, this[f], true);
      document.addEventListener('pointerlockchange', this._pl); document.addEventListener('pointerlockerror', this._pe);
    }

    leave() {
      const g = this.game; this.state = 'left';
      for (const [n, f] of LISTEN) window.removeEventListener(n, this[f], true);
      document.removeEventListener('pointerlockchange', this._pl); document.removeEventListener('pointerlockerror', this._pe);
      if (document.pointerLockElement) document.exitPointerLock();
      g.world.systems.splice(g.world.systems.indexOf(this.system), 1);
      for (const [s, was] of this.saved) { if (was === undefined) delete s.enabled; else s.enabled = was; }
      if (this.sky) { this.sky.hour = this.wasSky.hour; this.sky.day = this.wasSky.day; this.sky.clock = this.wasSky.clock; this.sky._hold = this.wasSky.hold; }
      document.body.classList.remove('theatre-mode');
      this.audio.stop(); this.stage.restoreCamera(); this.stage.dispose(); this.ui.destroy();
      g.input.onRelease = null; g.input.release();
      remembered = this.opts; C.active = null;
    }

    /** A show is on: leaving takes a second press (ui/gamesgate.js). */
    get inPlay() { return this.state === 'show'; }
    /** Stands still for the panel of P (ui/soundpanel.js); gives back what goes on again. */
    standStill() { this._pause(); return () => { if (this.state === 'paused') this.resume(); }; }
    get dancing() { return this.opts.role === 'dancer'; }
    _locked() { return document.pointerLockElement === this.game.input.target; }
    _lock() { try { this.game.input.lock(); } catch (e) { this.drag = true; } if (this.lockTries++ > 1) this.drag = true; }
    _unlock() { this._closing = true; if (document.pointerLockElement) document.exitPointerLock(); setTimeout(() => { this._closing = false; }, 60); }

    _career() { let c = { shows: 0, crowns: 0, cash: 0 }; try { c = Object.assign(c, JSON.parse(localStorage.getItem(R.career) || '{}')); } catch (e) { /* storage blocked */ } return c; }
    _saveCareer(c) { try { localStorage.setItem(R.career, JSON.stringify(c)); } catch (e) { /* storage blocked */ } }

    // ---- screens -------------------------------------------------------------------------------------------------------
    _menu() {
      this.state = 'menu'; this.show = null; this.audio.quiet(); this._unlock(); this.ui.hudHide();
      this.ui.menu(this.opts, this._career(), { start: () => this._start(), leave: () => this.leave(), awning: (on) => this.stage.setAwning(on) });
    }
    _pause() {
      if (this.state !== 'show') return;
      this.state = 'paused'; this.audio.quiet(); this._unlock(); this.down.clear();
      const resume = () => {
        this.ui.hideCard(); this.state = 'show'; this.clock = this.audio.now();
        if (this.show.part.kind === 'dance') this._music(); if (!this.dancing) this._lock();
      };
      this.resume = resume;
      this.ui.pause(this.opts.role, { resume, restart: () => this._start(), menu: () => this._menu(), leave: () => this.leave() });
    }
    _start() {
      const o = this.opts, seed = seedNow(); this.audio.quiet(); this.ui.hideCard(); this.lockTries = 0; this.drag = false; this.pressed.clear();
      this.show = new C.Show({ story: o.story, level: this.dancing ? o.level : 'histrio', seed, player: this.dancing });
      this.mood = new C.HouseMood(seed); this.stage.setStory(this.show.story); this.stage.setAwning(o.awning); this.stage.favour = 100; this.stage._part = null;
      let seat = null;
      if (!this.dancing) {
        const rank = R.ranks[o.rank] || R.ranks.citizen; seat = this.stage.findSeat(rank.tier, (seed % 2 ? 1 : -1) * (0.2 + (seed % 7) * 0.02));
        if (!seat) throw new Error('No seats for ' + rank.name);
        this.look = { seat, yaw: 0, pitch: -0.2, follow: true, zoom: false };
        const p = this.stage.seatPoint(seat), t = this.stage.frame.toWorld(0, 6, 4, {}); this.look.yaw = Math.atan2(t.x - p.x, t.z - p.z);
      }
      this.stage.view = 'house'; this.stage.buildHouse(seed, seat);
      this.state = 'show'; this.clock = this.audio.now(); this.ui.hudShow(this.dancing); this.ui.fadeTo(1, 0); setTimeout(() => this.ui.fadeTo(0, 1600), 60);
      if (!this.dancing) this._lock();
      this.audio.event('staff');
    }
    _finish() {
      const s = this.show, v = s.verdict(), c = this._career(); this.state = 'results'; this.audio.quiet(); this._unlock(); this.ui.hudHide();
      const again = { again: () => this._start(), menu: () => this._menu(), leave: () => this.leave() };
      if (!this.dancing) { this.ui.results('The show is over', '<p>The crowd files out through the vaults, humming the tunes. ' + esc(s.story.title) + ' was danced in ' + s.story.scenes.length + ' scenes by one man in ' + Object.keys(s.story.roles).length + ' masks.</p><p class="dim">' + esc(s.story.source) + '.</p>', again); return; }
      c.shows++; c.cash += v.purse; if (v.grade === 'crowned') c.crowns++; this._saveCareer(c);
      const title = { hissed: 'Whistled off the stage', cold: 'A cool house', heard: 'They heard you out', praised: '\u201cEuge! Sophos!\u201d', crowned: 'Crowned on the stage' }[v.grade];
      const text = { hissed: 'The whistling began in the upper rows and reached the Senate. You leave by the side door.', cold: 'Polite hands in the front rows, talk in the back.', heard: 'Good moments, and some that missed the beat. You will be hired again.', praised: 'The house called for you three times.', crowned: 'Flowers, a crown, and your name on the walls by tomorrow.' }[v.grade];
      const st = s.stats, row = (a, b) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>';
      this.ui.results(title, '<p>' + text + '</p><table>' + row('Steps on the beat', st.perfect) + row('Steps close to it', st.good) + row('Missed', st.miss) + row('Longest run', st.best) + row('Favour of the house', v.favour + ' of 100') + row('Purse', v.purse.toLocaleString('en-GB') + ' sesterces') + '</table>', again);
    }

    // ---- the show ------------------------------------------------------------------------------------------------------
    /** Brings the show up to the clock of the sound; between frames too, so that a key is judged by when it was pressed. */
    _sync(dt) {
      const now = this.audio.now();
      let d = dt || 0;
      if (now != null) { d = this.clock == null ? d : clamp(now - this.clock, 0, 0.25); this.clock = now; } else this.clock = null;
      if (d > 0) this.show.step(d);
    }
    _press(key) { this._sync(); this.show.press(key); this._events(); }
    _music() { this.audio.play(this.show.part.score); }
    _events() {
      const s = this.show;
      for (const e of s.takeEvents()) {
        this.mood.react(e, this.dancing ? s.favour : 80);
        if (e.type === 'part') {
          const p = e.part; this.audio.quiet(); if (p.line) this.ui.say(p.line, p.secs - 1);
          if (p.kind === 'dance') { this._music(); this.ui.say(null); } else if (p.kind === 'curtain') this.audio.event('curtain');
          else if (p.kind === 'bow') { const f = this.dancing ? s.favour : 90; this.mood.cheer(0.2 + f * 0.009); this.stage.favour = f; }
          else if (p.kind === 'hissed') { this.audio.event('boo'); for (let i = 0; i < 4; i++) setTimeout(() => this.state === 'show' && this.audio.event('whistle'), 400 + i * 700); }
          const role = p.scene && s.story.roles[p.scene.role]; this.ui.title(p.scene ? '<b>' + esc(s.story.title) + '</b><br>Scene ' + (p.i + 1) + ' of ' + s.story.scenes.length + ': ' + esc(p.scene.title) + '<br><span class="dim">The mask of ' + esc(role.name) + '</span>' : '<b>' + esc(s.story.title) + '</b>');
        } else if (this.dancing) {
          if (e.type === 'hit') { this.ui.mark(e.q); if (e.q === 'perfect') this.audio.event('perfect'); } else if (e.type === 'miss' || e.type === 'wrong') { this.ui.mark('miss'); this.audio.event('miss'); }
          else if (e.type === 'burst') this.ui.note(e.combo + ' in a row. The house claps the beat.', 1.6); else if (e.type === 'broke') this.ui.note('You moved too soon', 1);
        }
      }
    }

    _watch(dt) {
      const v = this.look, sens = 0.0022 * this.opts.sens * (v.zoom ? 0.3 : 1), any = (c) => this.down.has(c), hit = (c) => this.pressed.has(c);
      if (this.lx || this.ly) { v.follow = false; v.yaw -= this.lx * sens; v.pitch -= this.ly * sens; this.lx = this.ly = 0; }
      v.zoom = this.zoom || any('KeyZ');
      const slide = (any('KeyD') ? 1 : 0) - (any('KeyA') ? 1 : 0); if (slide) v.seat.t = clamp(v.seat.t + (slide * (v.seat.flip ? -1 : 1) * 3 * dt) / v.seat.len, 0.04, 0.96);
      if (hit('KeyW') || hit('KeyS')) this._row(hit('KeyW') ? 1 : -1);
      if (hit('KeyC')) { v.follow = !v.follow; this.ui.note(v.follow ? 'Following the dancer' : 'Look where you like', 1.2); }
      if (hit('KeyN')) this.show.skip();
      const s = this.mood, mine = C.HouseMood.sectionOf(...this._mine());
      if (any('KeyE')) s.sec[mine] = Math.min(1, s.sec[mine] + dt * 1.1); else if (any('KeyF')) s.sec[mine] = Math.min(Math.max(0.45, s.sec[mine]), s.sec[mine] + dt * 0.9);
      if (hit('Digit1')) { s.cheer(0.5, mine); this.ui.note('\u201cEuge!\u201d', 1.4); }
      if (hit('Digit2')) { this.audio.event('whistle'); this.ui.note('You whistle. Heads turn.', 1.4); }
    }
    _mine() { const p = this.stage.seatPoint(this.look.seat), l = this.stage.frame.toLocal(p.x, p.z); return [l.x, l.y]; }
    _row(dir) {
      const seat = this.look.seat, p = this.stage.seatPoint(seat); let best = null, bd = 6;
      for (const r of Rome.seating.rows(this.rec, this.game.terrain)) {
        if (r.tier !== seat.row.tier || r.row !== seat.row.row + dir) continue;
        const q = this.stage.seatPoint({ row: r, t: 0.5 }), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = r; }
      }
      if (best) this.look.seat = this.stage.seatAt(best, seat.t);
    }

    update(dt) {
      dt = Math.min(dt, 0.1); this.t += dt;
      const g = this.game, st = this.stage; g.input.down.clear(); g.input.pressed.clear();
      if (this.pressed.has('Escape')) { if (this.state === 'show') this._pause(); else if (this.state === 'paused') this.resume(); else if (this.state === 'menu') { this.leave(); return; } }
      this.ui.tick(dt);
      if (this.sky) this.sky.hour = R.hour;
      if (this.state === 'menu') { st.overview(this.t); this.mood.update(dt); st.setMood(this.mood.sec, this.t); this.audio.update(dt, 0.12); this.pressed.clear(); return; }
      const s = this.show;
      if (this.state === 'show') {
        if (this.dancing) { if (this.pressed.has('KeyC')) { st.view = st.view === 'house' ? 'stage' : 'house'; this.ui.note(st.view === 'house' ? 'From the house' : 'From the stage', 1.2); } } else this._watch(dt);
        this._sync(dt); this._events();
        if (s.part.kind === 'dance') this.audio.pump(s.t);
        this.mood.update(dt); st.act(s, dt, this.t);
        if (this.dancing) { this.ui.house(s.favour); this.ui.drawLane(s); }
      } else if (this.state === 'results') this.mood.update(dt);
      st.setMood(this.mood.sec, this.t); this.audio.update(dt, this.state === 'paused' ? 0.1 : this.mood.level);
      if (this.dancing) st.follow(dt, this.t); else st.spectate(dt, this.look);
      this.pressed.clear();
      if (this.state === 'show' && s.done) this._finish();
    }
  }
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  C.active = null;
  C.enter = function (game) { if (C.active) return C.active; const m = new Mode(game); C.active = m; try { m.enter(); } catch (e) { C.active = null; throw e; } return m; };
})(window.Rome);
