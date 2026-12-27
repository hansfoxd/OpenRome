/**
 * The race mode's controller: enter from the walk, choose a team, run the race, show the result, go back.
 *
 * It runs inside the main game's page, on the main game's renderer and frame loop, and is kept apart in three ways:
 * (1) it is loaded on demand (src/ui/circus-gate.js) and only `Rome.circus` is added to the page; (2) while it runs it
 * swallows the keyboard in the capture phase, so the city's own keys (and Input) never see a press, and it switches off
 * the three city systems that would fight over the view (Camera, Crosshair, Markers), putting them back on leaving;
 * (3) its only door into the city is `factories.crowdField` (one Renderable) and a few read-only calls
 * (`Rome.seating.trackOf`, `Rome.seating.rows`, `plan.get`, `terrain.heightAt`).
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});
  const REST = ['Camera']; // of the walk, with those that rest in every mode (ui/screen.js)
  const AFTER = 4; // s that a race that is only shown goes on after the first is home
  const CAREER = 'rome-circus-career';
  let remembered = { faction: null, laps: 7, difficulty: 1, role: 'driver' };

  class Mode {
    /** `show`: a race is only shown, from the seats: no choice of a team and no list of the prizes. */
    constructor(game, show) {
      this.game = game; this.show = show || null; this.give = () => {};
      this.state = 'new';           // team, grid, race, results
      this.down = new Set(); this.pressed = new Set();
      this.acc = 0; this.t = 0; this.paused = false; this.steerIn = 0;
      this.opts = Object.assign({}, remembered);
    }

    enter() {
      const g = this.game, R = C.rules;
      const rec = g.plan.get('landmarks', R.recordId);
      const spec = Rome.seating && Rome.seating.trackOf(R.modelId);
      if (!rec || !spec) throw new Error('The Circus Maximus has no track data in this plan.');
      this.rec = rec;
      this.track = new C.Track(spec, R);
      this.ui = new C.Ui();
      this.stage = new C.Stage(g, rec, this.track);
      this.crowdCount = this.stage.buildCrowd(null, 11);
      this.stage.buildImperialBox();
      this.audio = new C.CircusAudio(g);

      // the keyboard is ours from here
      this._kd = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'F5' || e.code === 'F11' || e.code === 'F12') return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (!e.repeat) this.pressed.add(e.code);
        this.down.add(e.code);
      };
      this._ku = (e) => { this.down.delete(e.code); if (!(e.ctrlKey || e.metaKey || e.altKey)) e.stopImmediatePropagation(); };
      window.addEventListener('keydown', this._kd, true);
      window.addEventListener('keyup', this._ku, true);
      // the right mouse button zooms the spectator's view (with Z); it works with the mouse captured or not
      this.rmb = false;
      this._md = (e) => { if (e.button === 2) this.rmb = true; };
      this._mu = (e) => { if (e.button === 2) this.rmb = false; };
      this._cm = (e) => e.preventDefault();
      window.addEventListener('mousedown', this._md, true); window.addEventListener('mouseup', this._mu, true); window.addEventListener('contextmenu', this._cm, true);
      this._pl = () => { if (!document.pointerLockElement && this.inPlay && !this.show) this._pause(true); }; // Esc, which the browser keeps for itself while the mouse is captured
      document.addEventListener('pointerlockchange', this._pl);
      g.input.release();
      g.input.onRelease = () => { this.down.clear(); this.rmb = false; };
      if (document.pointerLockElement) document.exitPointerLock();
      document.body.classList.add('circus-mode');
      this.give = Rome.screen.take(g, 'circus', REST);
      this.system = { name: 'Circus', order: 690, update: (dt) => this.update(dt) };
      g.world.addSystem(this.system);
      this.audio.start(true);
      if (this.show) { Object.assign(this.opts, { role: 'spectator', faction: null, laps: 1, difficulty: 1 }); this._start(); } else this._team();
    }

    /** A race is running, and Esc and P pause it (ui/gamesgate.js). */
    get inPlay() { return !this.ui.screenUp; }

    /** Whoever shows it has the way out (ui/gamesgate.js). */
    get told() { return !!this.show; }
    standStill() { this._pause(true); }

    leave() {
      const g = this.game;
      window.removeEventListener('keydown', this._kd, true);
      window.removeEventListener('keyup', this._ku, true);
      window.removeEventListener('mousedown', this._md, true); window.removeEventListener('mouseup', this._mu, true); window.removeEventListener('contextmenu', this._cm, true);
      document.removeEventListener('pointerlockchange', this._pl);
      g.world.removeSystem(this.system);
      this.give();
      document.body.classList.remove('circus-mode');
      this.audio.stop();
      this.stage.restoreCamera();
      this.stage.dispose();
      this.ui.destroy();
      g.input.onRelease = null; g.input.release();
      if (!this.show) remembered = this.opts;
      C.active = null;
    }

    // ---- screens -------------------------------------------------------------------------------------------------
    _team() {
      this.state = 'team'; this.race = null; this.stage.clearCars(); this.stage.setLaps(0);
      this.ui.team(this.opts, (o) => { Object.assign(this.opts, o); this._start(); }, () => this.leave());
    }

    _start() {
      const o = this.opts, spec = o.role === 'spectator';
      this.race = new C.Race(this.track, { laps: o.laps, playerFaction: spec ? null : o.faction, seed: this.show ? this.show.seed : (Date.now() & 0x7fffffff) ^ 0x5bd1e995, difficulty: o.difficulty });
      this.stage.clearCars(); this.stage.setLaps(0);
      this.stage.addCars(this.race.cars);
      this.stage.mood = 0; this.stage.moodTarget = 0.25;
      this.state = 'grid'; this.acc = 0; this.steerIn = 0; this.lastLapShown = 0; this.msg = '';
      this.stage.camMode = 0; this.snapCam = true;      // first person by default
      this.view = null; this.loseT = null; this.stroke = null;
      if (spec) {
        // across the arena from the imperial box (the Palatine side, +y): the Aventine side, middle tier, level with the line
        const seat = this.stage.findSeat(-120);
        if (seat) {
          this.stage.buildCrowd(o.faction, 17, seat);
          const r = seat.row;
          this.view = { seat, yaw: Math.atan2(r.face[0], r.face[1]), pitch: -0.1, follow: true, zoom: false };
        }
      }
      if (!this.view) this.stage.buildCrowd(o.faction, 11, null);
      this.ui.hudShow();
      if (this.view) this.ui.banner('Your seat', 'Across the arena, in the imperial box: Caracalla, who favours the Blues, and Geta, who favours the Greens.', 5);
      else this.ui.banner('To the carceres', 'Twelve chariots. ' + ({ 3: 'Three', 5: 'Five', 7: 'Seven' }[o.laps] || o.laps) + ' laps. You are in gate ' + (this.race.player.gate + 1) + '.', 3.5);
    }

    _results() {
      const r = this.race, R = C.rules, me = r.player;
      this.state = 'results';
      if (this.show) { this.show.over = true; this.show.winner = r.results[0].car.faction.id; return; }
      const col = (c) => '#' + ('000000' + Rome.palette[c.faction.colour].toString(16)).slice(-6);
      const rows = r.results.map((x) => ({ place: x.place, name: x.name, faction: x.car.faction.name, colour: col(x.car), time: x.time, status: x.status, prize: x.prize, you: x.car === me }));
      let title, text;
      if (!me) {
        const w = r.results[0];
        title = 'The race is run';
        text = w.name + ' of the ' + w.car.faction.name + ' takes the palm and ' + R.prizes[0].toLocaleString('en-GB') + ' sesterces from the editor. ' + r.cars.filter((c) => c.status === 'overturned' || c.status === 'wreck' || c.status === 'cleared').length + ' chariots were wrecked.';
        if (this.opts.faction && w.car.faction.id === this.opts.faction) text += ' Your colour won: the stands roar.';
      } else {
        const mine = r.results.find((x) => x.car === me);
        const won = mine && mine.finished && mine.place === 1;
        if (!mine.finished) { title = me.out ? 'Naufragium' : 'Out of the race'; text = (me.out ? 'Your chariot is a wreck on the sand' : 'The race is over without you') + (me.injury > 0.4 ? ', and you were dragged a good way before the marshals reached you.' : '.') + ' A starter is paid his fee of ' + R.fee + ' sesterces.'; }
        else if (won) { title = 'Victory for the ' + me.faction.name; text = 'The crowd is on its feet. The editor pays ' + R.prizes[0].toLocaleString('en-GB') + ' sesterces and the palm is yours.'; }
        else { title = 'Place ' + mine.place + ' of ' + r.cars.length; text = mine.prize ? 'A place in the prize list: ' + mine.prize.toLocaleString('en-GB') + ' sesterces.' : 'Outside the prize list, but the fee of ' + R.fee + ' sesterces is yours.'; }
        const career = this._career(mine, won);
        text += '  Career: ' + career.races + ' races, ' + career.wins + ' won, ' + career.cash.toLocaleString('en-GB') + ' sesterces.';
      }
      this.ui.hide();
      this.ui.results({ title, text, rows }, () => this._start(), () => this._team(), () => this.leave());
    }

    _career(mine, won) {
      let c = { races: 0, wins: 0, cash: 0 };
      try { c = Object.assign(c, JSON.parse(localStorage.getItem(CAREER) || '{}')); } catch (e) { /* storage blocked */ }
      c.races++; if (won) c.wins++; c.cash += (mine.prize || 0) + C.rules.fee;
      try { localStorage.setItem(CAREER, JSON.stringify(c)); } catch (e) { /* storage blocked */ }
      return c;
    }

    // ---- the frame -----------------------------------------------------------------------------------------------
    _key(code) { return this.down.has(code); }
    _hit(code) { return this.pressed.has(code); }

    update(dt) {
      dt = Math.min(dt, 0.1);
      this.t += dt;
      const hit = (c) => this.pressed.has(c);
      // a screen with buttons needs the cursor: let go of the mouse if the walk had captured it (a click on the view re-captures it)
      if (this.ui.screenUp && document.pointerLockElement) document.exitPointerLock();
      if (this.ui.screenUp) for (const c of this.pressed) if (this.ui.key(c)) break;
      if (!this.ui || !C.active) return;
      if (this.show) this.pressed.delete('Escape');
      if (this.state === 'team') {
        if (hit('Escape')) { this.leave(); return; }
        this._overview();
      } else if (this.state === 'results') {
        if (hit('Escape')) { this.leave(); return; }
        this.stage.sync(dt, this.t);
        if (this.view) this._spectate(dt); else this.stage.camera(this.race.player, dt, false);
      } else {
        if (hit('Escape')) this._pause(!this.paused);
        if (!this.paused) this._run(dt);
      }
      this.pressed.clear();
    }

    _pause(on) {
      this.paused = on;
      this.ui.pause(on, () => this._pause(false), () => this.leave(), () => { this._pause(false); this._start(); });
    }

    /** The slow look down the arena behind the team screen. */
    _overview() {
      const cam = this.game.render.camera, f = this.stage.frame, t = this.t;
      const p = f.toWorld(-250 + 25 * Math.sin(t * 0.12), -26 + 6 * Math.sin(t * 0.07), 13, {});
      const q = f.toWorld(-60, 4, 3, {});
      cam.position.set(p.x, p.y, p.z); cam.lookAt(q.x, q.y, q.z);
      if (Math.abs(cam.fov - 60) > 0.1) { cam.fov = 60; cam.updateProjectionMatrix(); }
      this.stage.mood = 0.15;
    }

    _run(dt) {
      const race = this.race, me = race.player, K = Rome.keys;
      const step = C.rules.step;
      let cmd = null;
      if (me) {
        // keys are not a wheel: holding one winds the rein on at 1.8 per second and letting go slackens it at 4
        const want = (K.has(this.down, 'race.left') ? 1 : 0) - (K.has(this.down, 'race.right') ? 1 : 0);
        const rate = want === 0 || want * this.steerIn < 0 ? 4 : 1.8;
        this.steerIn += Math.max(-rate * dt, Math.min(rate * dt, want - this.steerIn));
        let steer = this.steerIn;
        if (this.opts.difficulty < 0.9 && me.status === 'racing' && me.v > 3) {      // novice: the reins will not take the wheel past the tip
          const T = C.tuning, kMax = 1 / (5.5 + T.kappaSpeed * me.v * me.v), lim = (0.9 * T.tipLimit * me.team.tipMul) / (me.v * me.v) / kMax;
          steer = Math.max(-lim, Math.min(lim, steer));
        }
        cmd = {
          steer,
          brake: K.has(this.down, 'race.check'),
          lean: (K.has(this.down, 'race.leanleft') ? 1 : 0) - (K.has(this.down, 'race.leanright') ? 1 : 0),
          whip: K.has(this.pressed, 'race.whip'),
          cut: K.has(this.pressed, 'race.cut'),
        };
        if (K.has(this.pressed, 'view')) { const n = this.stage.cycleCamera(); this.ui.banner('', n + ' camera', 0.8); }
      } else if (K.has(this.pressed, 'view') && this.view) {
        this.view.follow = !this.view.follow;
        this.ui.banner('', this.view.follow ? 'Following the leader' : 'Free look', 1);
      }
      if (!this.show || this.show.on) this.acc += dt; // the teams wait at the gates until it is wanted
      let n = 0;
      while (this.acc >= step && n++ < 5) { race.step(step, cmd); if (cmd) { cmd.whip = false; cmd.cut = cmd.cut && me.status === 'overturned' && !me.cut; } this.acc -= step; }
      if (this.acc > step * 5) this.acc = 0;
      if (this.show && race.winnerAt !== null && race.time > race.winnerAt + AFTER) race._end();
      this._events(race.takeEvents());
      if (this.loseT != null && this.state !== 'results') {
        this.loseT -= dt;
        if (this.loseT <= 0) { this.loseT = null; race._end(); this._events(race.takeEvents()); }
      }
      this.stage.sync(dt, this.t);
      let speed = 0, vmax = 16;
      if (me) {
        const inp = this.game.input;
        this.stage.turnHead(-(inp.lookX || 0) * 0.0022, -(inp.lookY || 0) * 0.0022, dt);        // mouse left and right turn the head, up and down tilt it
        this.stage.camera(me, dt, this.snapCam); this.snapCam = false;
        speed = me.status === 'racing' ? me.v : 0; vmax = me.team.vmax;
      } else if (this.view) {
        this._spectate(dt);
        const lead = race.standings()[0]; speed = lead.status === 'racing' ? lead.v : 0; vmax = lead.team.vmax;
      }
      this._hud(dt);
      this.audio.update(dt, this.stage.mood, speed, vmax);
      if (this.state === 'grid' && race.phase === 'go') this.state = 'race';
    }

    /** Does not wait for the end: the race as it will stand then. */
    toEnd() {
      const { race } = this;
      while (race.winnerAt === null && !race.over) race.step(C.rules.step, null);
      race._end();
      this._events(race.takeEvents().filter((e) => e.type === 'end'));
    }

    /** The spectator's keys and mouse, then the view from the seat. */
    _spectate(dt) {
      const v = this.view, g = this.game, st = this.stage, down = (...c) => c.some((k) => this.down.has(k));
      const lx = g.input.lookX, ly = g.input.lookY;
      if (lx || ly) { v.follow = false; v.yaw -= lx * 0.0022; v.pitch -= ly * 0.0022; }
      const kx = (down('ArrowLeft') ? 1 : 0) - (down('ArrowRight') ? 1 : 0), ky = (down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0);
      if (kx || ky) { v.follow = false; v.yaw += kx * 1.3 * dt; v.pitch += ky * 0.9 * dt; }
      const slide = (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0);          // A and D walk along the row: towards the west or the east end of the arena
      if (slide) { v.seat.t = Math.max(0.04, Math.min(0.96, v.seat.t + (slide * (v.seat.flip ? -1 : 1) * 5 * dt) / v.seat.len)); }
      v.zoom = Rome.keys.has(this.down, 'zoom') || this.rmb;
      let target = null;
      if (this.race && this.state !== 'results') {
        const lead = this.race.standings()[0], w = st.frame.toWorld(lead.x, lead.y, 1.4, {});
        target = w;
      }
      st.spectate(dt, v, target);
    }

    _events(evs) {
      const me = this.race.player, st = this.stage, au = this.audio, focus = me || this.race.standings()[0];
      for (const e of evs) {
        const near = !e.car || Math.hypot(e.car.x - focus.x, e.car.y - focus.y) < (me ? 90 : 160);
        switch (e.type) {
          case 'trumpet': au.event('trumpet'); this.ui.banner('The trumpets', 'The editor raises the white cloth', 4); break;
          case 'mappa': au.event('mappa'); this.ui.banner('Go!', 'The cloth falls: all twelve gates open', 2.2); st.moodTarget = 0.8; break;
          case 'lap': st.setLaps(e.lap); st.moodTarget = Math.max(st.moodTarget, 0.55); break;
          case 'crash': au.event('crash', near); st.moodTarget = 1; if (me && e.car === me) this.loseT = 3.5;   // an overturned driver is out: the race ends for him a moment later
           if (near) this.ui.banner('Naufragium!', me && e.car === me ? Rome.keys.fill('The race is lost. Press {race.cut} to cut the reins') : e.car.driver.name + ' of the ' + e.car.faction.name + ' is down', 2.6); break;
          case 'whip': if (near) au.event('whip', near);
            if (me && e.car === me) this.stroke = { quality: e.quality, turn: me.turnT > 0.3, t: 1.8 };
            break;
          case 'contact': if (near) au.event('contact', near); st.moodTarget = Math.max(st.moodTarget, 0.5); break;
          case 'wall': case 'spina': if (me && e.car === me) au.event('contact', true); break;
          case 'finish': au.event('finish', near); st.moodTarget = 1; if (me && e.car === me) this.ui.banner('Finished', 'Place ' + (this.race.standings().indexOf(me) + 1), 3); break;
          case 'end': this._results(); break;
          default: break;
        }
      }
    }

    _hud(dt) {
      const r = this.race, me = r.player, tr = this.track, st = r.standings();
      const col = (c) => '#' + ('000000' + Rome.palette[c.faction.colour].toString(16)).slice(-6);
      if (!me) {
        const lap = Math.max(0, Math.min(r.laps, Math.floor(st[0].D / tr.length) + 1));
        const board = st.slice(0, 8).map((c, i) => ({ rank: i + 1, name: c.driver.name, colour: col(c), you: false, tag: c.status === 'overturned' || c.status === 'wreck' ? 'wrecked' : c.finished ? 'in' : '' }));
        this.ui.update({
          dt, spectator: true, bigText: 'The ' + (st[0].faction.name) + ' lead', laps: r.laps, lapsDone: r.leaderLaps,
          lapText: st[0].D < 0 ? 'Cars in the carceres' : 'Lap ' + lap + ' of ' + r.laps, board, speed: 0, stamina: 1, tip: 0, cam: '',
          hint: Rome.keys.fill('Mouse or arrows: look · A D: along the row · {zoom} or right mouse button: zoom · {view}: ' + (this.view && this.view.follow ? 'free look' : 'follow the leader') + ' · {menu}: pause'), msg: this.view && this.game.input.locked ? '' : 'Click the view to look with the mouse.',
        });
        if (r.phase === 'grid') { const c = Math.ceil(-r.clock); if (c <= 3 && c > 0 && c !== this._lastC) { this._lastC = c; this.ui.banner(String(c), '', 0.9); } }
        return;
      }
      const place = st.indexOf(me) + 1;
      const lapNow = me.D < 0 ? 0 : Math.min(r.laps, Math.floor(me.D / tr.length) + 1);
      let msg = '';
      if (this.stroke && (this.stroke.t -= dt) <= 0) this.stroke = null;
      if (me.status === 'overturned') msg = me.cut ? 'You are free of the reins.' : Rome.keys.fill('Dragged by the reins! Press {race.cut} to cut them with the falx.');
      else if (me.status === 'wreck' || me.status === 'cleared') msg = 'Your chariot is a wreck.';
      else if (me.tip > 0.5) msg = 'The wheel lifts! Ease the turn, lean into it.';
      else if (this.stroke && !me.finished) msg = this.stroke.quality === 'good' ? 'Well struck! They fly out of the turn.' : this.stroke.quality === 'plain' ? 'They pull. A stroke out of the turn is worth twice this.' : this.stroke.turn ? 'Not in the turn! The team shies.' : 'Too soon: let them get their breath.';
      else if (me.stamina < C.tuning.tired) msg = 'The horses are spent. Tuck in behind another chariot to rest them.';
      else if (me.stamina < 0.3) msg = 'The horses are tiring.';
      else if (me.finished) msg = 'You have finished. Rest the team.';
      else if (this.stage.camMode === 0 && !this.game.input.locked) msg = 'Click the view to look around with the mouse.';
      const board = st.slice(0, 6).map((c, i) => ({ rank: i + 1, name: c.driver.name, colour: col(c), you: c === me, tag: c.status === 'overturned' || c.status === 'wreck' ? 'wrecked' : c.finished ? 'in' : '' }));
      if (place > 6) board.push({ rank: place, name: me.driver.name, colour: col(me), you: true, tag: '' });
      this.ui.update({
        dt, place, total: r.cars.length, laps: r.laps, lapsDone: r.leaderLaps, lapText: lapNow ? 'Lap ' + lapNow + ' of ' + r.laps : (r.phase === 'grid' ? 'In the carceres' : 'To the line'),
        board, speed: me.v, stamina: me.stamina, tip: me.status === 'racing' ? me.tip : 0, breath: me.breath, draft: me.draft,
        whip: me.status === 'racing' && !me.finished ? C.Chariot.whipQuality(me, C.tuning) : 'poor', cam: this.stage.camNames[this.stage.camMode], msg,
      });
      if (r.phase === 'grid') {
        const c = Math.ceil(-r.clock);
        if (c <= 3 && c > 0 && c !== this._lastC) { this._lastC = c; this.ui.banner(String(c), '', 0.9); }
      }
    }
  }

  /** Enters the mode (once). The gate calls this after loading the files. */
  C.enter = function (game, show) {
    if (C.active) return C.active;
    const m = new Mode(game, show);
    C.active = m;
    try { m.enter(); } catch (e) { C.active = null; try { m.leave(); } catch (e2) { /* partly built */ } throw e; }
    return m;
  };
  C.Mode = Mode;
})(window.Rome);
