/**
 * The mode's controller: the choice of role, the spectator's day, input and the frame. The two roles
 * that stand on the sand, the gladiator and the beast hunter, are played in play/play.js.
 *
 * It runs inside the main game's page, on its renderer and frame loop, and is kept apart in three ways: (1) it is loaded on
 * demand (src/ui/arena-gate.js) and only `Rome.arena` is added to the page; (2) while it runs it swallows the keyboard (and,
 * in play, the mouse) in the capture phase, so the city's own keys never see a press, and it switches off the three city
 * systems that would fight over the view (Camera, Crosshair, Markers), putting them back on leaving; (3) its only door into
 * the city is `factories.crowdField` (one Renderable) and a few read-only calls (`Rome.seating`, `plan.get`, `terrain.heightAt`).
 *
 * Input is applied at once: mouse look is written to the view in the frame it arrives, never smoothed or delayed to a tick;
 * the simulation then runs in fixed steps and the render interpolates between the last two states.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules;
  const REST = ['Camera']; // of the walk, with those that rest in every mode (ui/screen.js)
  let remembered = { role: 'gladiator', type: 'murmillo', difficulty: 'fighter', rules: 'mercy', rank: 'citizen', sens: 1, invert: false, calm: false, velarium: true };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rid = () => (Date.now() & 0x7fffffff) ^ 0x2545f491;

  class Mode {
    /** `show`: a fight is only shown, from the seats: no menu, and it stands still when one of the two gives up. */
    constructor(game, show) {
      this.game = game; this.show = show || null; this.give = () => {}; this.state = 'new'; this.prev = null;
      this.down = new Set(); this.pressed = new Set(); this.btn = [false, false, false];
      this.acc = 0; this.t = 0; this.lx = 0; this.ly = 0;
      this.opts = Object.assign({}, remembered); this.drag = false; this.lockTries = 0;
      this.play = null;
    }

    enter() {
      const g = this.game, rec = g.plan.get('landmarks', R.recordId), spec = Rome.seating && Rome.seating.arenaOf(R.modelId);
      if (!rec || !spec) throw new Error('The Colosseum has no arena data in this plan.');
      this.rec = rec; this.spec = spec; this.arena = new C.ArenaGeom(spec, R);
      this.ui = new C.Ui(); this.stage = new C.Stage(g, rec, spec, this.arena);
      this.crowd = new C.CrowdMood(); this.audio = new C.ArenaAudio(g);
      this.stage.buildCrowd(11, null);
      this._kd = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'F5' || e.code === 'F11' || e.code === 'F12') return;
        if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (!e.repeat) this.pressed.add(e.code);
        this.down.add(e.code);
      };
      this._ku = (e) => { this.down.delete(e.code); if (!(e.ctrlKey || e.metaKey || e.altKey)) e.stopImmediatePropagation(); };
      this._md = (e) => {
        if (this.show && this.show.busy) return;
        if (!this._playing()) { if (this.state === 'paused' && !(e.target.closest && e.target.closest('#arena-ui .card, #soundpanel'))) this._pause(false); return; }
        e.stopImmediatePropagation(); e.preventDefault();
        if (!this._locked() && !this.drag) { this._lock(); return; }
        this.btn[e.button] = true; 
        if (this.state === 'play') this.play.button(e.button, true);
      };
      this._mu = (e) => { if (!this._playing() || (this.show && this.show.busy)) { this.btn[e.button] = false; return; } e.stopImmediatePropagation(); if (this.btn[e.button]) { this.btn[e.button] = false; if (this.state === 'play') this.play.button(e.button, false); } };
      this._mm = (e) => {
        if (!this._playing() || (this.show && this.show.busy)) return;
        e.stopImmediatePropagation();
        const [x, y] = g.input.moved(e);
        if (this._locked() || (this.drag && this.btn[0])) { this.lx += x; this.ly += y; }
      };
      this._wh = (e) => { if (this.state === 'play') { e.preventDefault(); e.stopImmediatePropagation(); this.play.wheel(Math.sign(e.deltaY)); } };
      this._cm = (e) => e.preventDefault();
      this._pl = () => {
        if (this._locked()) { this.drag = false; if (this.state === 'paused' && this.prev) this._pause(false); }
        else if (this._playing() && !this.drag && !this._resultsPending) this._pause(true);
      };
      this._pe = () => { this.drag = true; this.ui.note('The browser kept the mouse: hold the left button and drag to look.', 5); };
      for (const [n, f] of [['keydown', this._kd], ['keyup', this._ku], ['mousedown', this._md], ['mouseup', this._mu], ['mousemove', this._mm], ['contextmenu', this._cm], ['wheel', this._wh]]) window.addEventListener(n, f, { capture: true, passive: false });
      document.addEventListener('pointerlockchange', this._pl); document.addEventListener('pointerlockerror', this._pe);
      g.input.release();
      g.input.onRelease = () => { this.down.clear(); this.btn = [false, false, false]; this.lx = this.ly = 0; };
      if (document.pointerLockElement) document.exitPointerLock();
      document.body.classList.add('arena-mode');
      this.give = Rome.screen.take(g, 'arena', REST);
      this.system = { name: 'Arena', order: 690, update: (dt) => this.update(dt) };
      g.world.addSystem(this.system);
      this.audio.start(true);
      if (this.show) { Object.assign(this.opts, { role: 'spectator', rank: this.show.seat, velarium: true }); this._start(); } else this._menu();
    }

    leave() {
      const g = this.game;
      for (const [n, f] of [['keydown', this._kd], ['keyup', this._ku], ['mousedown', this._md], ['mouseup', this._mu], ['mousemove', this._mm], ['contextmenu', this._cm], ['wheel', this._wh]]) window.removeEventListener(n, f, true);
      document.removeEventListener('pointerlockchange', this._pl); document.removeEventListener('pointerlockerror', this._pe);
      if (document.pointerLockElement) document.exitPointerLock();
      g.world.removeSystem(this.system);
      this.give();
      document.body.classList.remove('arena-mode');
      this.audio.stop(); if (this.play) this.play.dispose(); this.stage.restoreCamera(); this.stage.dispose(); this.ui.destroy();
      g.input.onRelease = null; g.input.release();
      if (!this.show) remembered = this.opts;
      C.active = null;
    }

    /** A fight, a hunt or a day at the games is running, and Esc and P pause it (ui/gamesgate.js). */
    get inPlay() { return this._playing(); }
    /** Whoever shows it has the way out (ui/gamesgate.js). */
    get told() { return !!this.show; }
    standStill() { this._pause(true); }
    _playing() { return this.state === 'play' || this.state === 'spectate'; }
    _locked() { return document.pointerLockElement === this.game.input.target; }
    _lock() { try { this.game.input.lock(); } catch (e) { this.drag = true; } if (this.lockTries++ > 1) this.drag = true; }

    // ---- screens ---------------------------------------------------------------------------------------------------------
    _career() { let c = { bouts: 0, wins: 0, cash: 0, free: false }; try { c = Object.assign(c, JSON.parse(localStorage.getItem(R.career) || '{}')); } catch (e) { /* storage blocked */ } return c; }
    _saveCareer(c) { try { localStorage.setItem(R.career, JSON.stringify(c)); } catch (e) { /* storage blocked */ } }

    _reset() {
      this.prog = null; this.view = null; if (this.play) this.play.close();
      this.stage.setScenery([]); this.stage.setMasks([]); this.stage.syncProjectiles([]); this.stage.syncNets([]);
      this.stage.removeUnused(new Set(), new Set()); this.ui.hudHide(); this.ui.hideCard(); this.ui.fadeTo(0, 0);
      this.stage.buildCrowd(11, null); this.stage.setVelarium(this.opts.velarium);
      this.crowd = new C.CrowdMood(); this.audio.setOrgan(false);
      if (document.pointerLockElement) document.exitPointerLock();
      this._resultsPending = false;
    }

    _menu() {
      this._reset(); this.state = 'menu';
      this.ui.menu(this.opts, (o) => { this.opts = o; this._start(); }, () => this.leave(), this._career());
    }

    _pause(on) {
      if (this.show || (on && this.state !== 'play' && this.state !== 'spectate')) return;
      if (on) { this.prev = this.state; this.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock(); this.ui.pause(true, { resume: () => { this._lock(); this._pause(false); }, restart: () => { this._start(); }, menu: () => this._menu(), leave: () => this.leave(), role: this.opts.role }); }
      else if (this.state === 'paused') { this.state = this.prev; this.prev = null; this.ui.pause(false); this.btn = [false, false, false]; if (this.opts.role !== 'spectator' && !this._locked() && !this.drag) this._lock(); }
    }

    _start() {
      const o = this.opts; this._reset(); this.t = 0; this.acc = 0; this.drag = false; this.lockTries = 0;
      this.stage.setVelarium(o.velarium);
      this.audio.event('trumpet', true);
      if (o.role === 'gladiator') this._startPlay('gladiator');
      else if (o.role === 'hunter') this._startPlay('hunter');
      else this._startSpectator();
      if (o.role !== 'spectator') this._lock();
    }

    // ---- on the sand -------------------------------------------------------------------------------------------------
    _startPlay(role) {
      this.play = this.play || new C.play.Play(this); this.stage.removeUnused(new Set(), new Set()); this.ui.hudHide(); this.ui.hideCard(); this.ui.fadeTo(0, 300);
      this.btn = [false, false, false]; this.lx = this.ly = 0; this.state = 'play'; this.play[role]();
    }

    /** The fight or the hunt is over: the prize, the career and the card with the result. Called by play/play.js. */
    _playOver(p) {
      const c = this._career(), o = this.opts, me = p.me, won = p.won, fav = Math.round(me.favour), pay = R.prizes.palm + Math.round(R.prizes.purse[0] + (R.prizes.purse[1] - R.prizes.purse[0]) * (fav / 100)), liked = fav > 75 ? 'on its feet for you' : fav > 45 ? 'with you' : fav > 20 ? 'hard to please' : 'bored';
      let title, html = '', next = 'Next fight', cash = 0;
      const row = (a, b) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>', money = (n) => n.toLocaleString('en-GB') + ' sesterces';
      if (p.role === 'hunter') {
        next = 'Hunt again'; title = won ? 'The hunt is won' : 'You are carried from the sand'; cash = won ? pay : 0;
        html = '<table>' + row('Animals taken', p.killed + ' of ' + p.total) + row('Waves', (won ? p.wave : p.wave + 1) + ' of ' + C.play.rules.waves.length) + row('The crowd', liked) + '</table>';
      } else if (p.first) { title = won ? 'You beat the trainer' : 'The trainer beats you'; html = '<p>The warm-up is over. The next fight counts.</p>'; next = 'To the first fight'; c.pvp = true; p.skip = true; }
      else {
        c.bouts++; const spared = p.spared;
        if (p.even) { cash = R.prizes.palm / 2; title = 'Stantes missi'; html = '<p>Time is called, and both leave the sand standing.</p>'; } else if (won) { c.wins++; cash = pay; title = 'Victory'; } else { title = spared ? 'Defeat, with missio' : 'Defeat'; html = '<p>' + (spared ? 'The crowd waves its cloaks: you live to fight again.' : '<b>Missio is refused.</b> Your gladiator is dead. The Ludus Magnus sends a new one.') + '</p>'; }
        html += '<table>' + row('Blows landed', me.stats.hits) + row('Blows taken', me.stats.taken) + row('Stopped with the shield', me.stats.blocks) + row('The crowd', liked) + '</table>';
        if (!won && !p.even && !spared) { c.bouts = 0; c.wins = 0; c.cash = Math.round(c.cash * 0.5); c.free = false; }
        if (c.wins >= R.prizes.rudisWins && !c.free) { c.free = true; title = 'The rudis'; html += '<p><b>The editor hands you the rudis, the wooden sword of freedom.</b> After ' + c.wins + ' victories you are a free man, and may fight on for pay.</p>'; }
      }
      c.cash += cash; if (cash) html += '<p>The editor pays you ' + money(cash) + '.</p>';
      if (p.role === 'gladiator' && !p.first) html += '<p class="dim">Career: ' + c.bouts + (c.bouts === 1 ? ' fight, ' : ' fights, ') + c.wins + ' won, ' + money(c.cash) + '.</p>';
      this._saveCareer(c); this.state = 'results'; this._resultsPending = true; if (document.pointerLockElement) document.exitPointerLock();
      this.ui.results({ title, html, nextLabel: next }, { next: () => { this._resultsPending = false; this._start(); }, menu: () => this._menu(), leave: () => this.leave() });
    }

    // ---- spectator -------------------------------------------------------------------------------------------------------
    _startSpectator() {
      const o = this.opts, rank = R.ranks[o.rank] || R.ranks.citizen, seed = this.show ? this.show.seed : rid(), rng = new C.Rng(seed);
      this.prog = new C.Programme(this.arena, { seed, noHunt: !!this.show });
      const seat = this.stage.findSeat(rank.tier, rng.range(-18, 18), -45);
      if (!seat) throw new Error('No seats found for ' + rank.name);
      seat.t = rng.range(0.35, 0.65);
      this.stage.buildCrowd(rid(), seat);
      this.view = { seat, yaw: 0, pitch: -0.1, follow: true, zoom: false };
      const p = this.stage.seatPoint(seat), c = this.stage.worldPoint(0, 0, 1);
      this.view.yaw = Math.atan2(c.x - p.x, c.z - p.z);
      this.state = 'spectate'; this.ui.hudShow('spectator');
      this.ui.fadeTo(1, 0); setTimeout(() => this.ui.fadeTo(0, 2200), 60);
      this.ui.banner('Intrate', 'Through the vomitorium into the light. ' + rank.gloss, 5);
      this.pomp = this._makePompa(); this.calls = 0; this.mercyGiven = 0; this.score = 0; this.tokenT = 0; this.voiceUsed = false; this.stageName = 'pompa';
    }

    _makePompa() {
      const rng = new C.Rng(77), list = [];
      for (let i = 0; i < 20; i++) {
        let f;
        if (i < 12) { f = { referee: true, x: 0, y: 0, psi: 0, px: 0, py: 0, ppsi: 0, vx: 0, vy: 0, state: 'idle', staff: 0, vitality: 1, age: 0, lastHit: null }; }
        else { f = C.makeFighter('pm' + i, rng.pick(['murmillo', 'thraex', 'retiarius', 'secutor', 'hoplomachus']), rng, { team: i % 2 ? 1 : 2 }); f.tunic = i % 2 ? 'tunicRed' : 'woolBlue'; }
        f.slot = i; list.push(f);
      }
      return list;
    }
    _pompaPose(t) {
      const a = this.arena.a - 6, b = this.arena.b - 5, len = 80;
      for (const f of this.pomp) {
        f.px = f.x; f.py = f.y; f.ppsi = f.psi;
        const s = t * 2.4 - f.slot * 3.2;
        if (s < 0) { f.x = this.arena.a + 4 - s * 0.0; f.y = 0; f.hidden = true; f.vx = f.vy = 0; continue; }
        f.hidden = false;
        const per = Math.PI * 2 * 0.6 * (a + b) / 2, u = Math.min(1, s / per), ang = u * Math.PI * 2;
        const nx = Math.cos(ang) * a, ny = Math.sin(ang) * b;
        f.x = nx; f.y = ny; f.psi = Math.atan2(Math.cos(ang) * b, -Math.sin(ang) * a);
        f.vx = Math.cos(f.psi) * 2.4; f.vy = Math.sin(f.psi) * 2.4;
        if (u >= 1) { f.hidden = true; }
      }
    }

    // ---- input ------------------------------------------------------------------------------------------------------------
    _hit(code) { return this.pressed.has(code); }
    _any(codes) { return codes.some((c) => this.down.has(c)); }

    // ---- the frame ------------------------------------------------------------------------------------------------------------
    update(dt) {
      dt = Math.min(dt, 0.2); this.t += dt;
      const g = this.game; g.input.down.clear(); g.input.pressed.clear();
      this.ui.tick(dt);
      if (this._hit('Escape')) { if (this.state === 'paused') this._pause(false); else if (this._playing()) this._pause(true); else if ((this.state === 'menu' || this.state === 'results') && !this.show) this.leave(); }
      if (this.system && !C.active) { this.pressed.clear(); return; }
      switch (this.state) {
        case 'menu': this.stage.overview(this.t); this.stage.setMood(0.12, null, this.t); this.audio.update(dt, 0.15, false); break;
        case 'play': case 'spectate': case 'paused': case 'results': this._frame(dt); break;
        default: break;
      }
      this.pressed.clear();
    }

    _frame(dt) {
      if (this.opts.role !== 'spectator') { this.play.frame(dt, this.state === 'play'); this.stage.setMood(this.crowd.level, this.crowd.sec, this.t); this.audio.update(dt, this.crowd.level, false); return; }
      if (this.state === 'spectate') {
        this._spectateInput(dt); this._stepProg(dt);
      }
      this._render(dt);
    }

    _stepProg(dt) {
      const p = this.prog, step = R.step;
      if (this.show && !this._shown(dt)) return;
      this.acc += dt; let n = 0;
      while (this.acc >= step && n++ < 8) { p.step(step); this.acc -= step; }
      if (this.acc > step * 8) this.acc = 0;
      const evs = p.takeEvents();
      this._events(evs);
      this.crowd = p.crowd;
      if (this.stageName === 'pompa' || p.stage === 'pompa') this._pompaPose(p.t);
      if (p.done && !this.boutOver) {
        this.boutOver = true; this.state = 'results'; this._resultsPending = true; this.ui.hudHide();
        this.ui.results({ title: 'The games are over', html: '<p>The palm and the rudis are given, and the crowd files out through the vomitoria.</p><table><tr><td>Calls of "Mitte!" from your seat</td><td>' + this.calls + '</td></tr><tr><td>Mercy granted</td><td>' + this.mercyGiven + '</td></tr><tr><td>Tokens caught</td><td>' + this.score + ' sesterces</td></tr></table>', nextLabel: 'Watch another day' }, { next: () => { this._resultsPending = false; this._start(); }, menu: () => this._menu(), leave: () => this.leave() });
      }
    }

    /** Whether the day goes on where it is only shown: the parade until the fight is wanted, and the fight until one of the two gives up. */
    _shown(dt) {
      const p = this.prog, { show } = this;
      if (show.on) while (p.stage !== 'munera') p._next();
      const on = !show.over && (show.on || p.t < p.pompaLen - 1);
      if (on && show.on && p.bout.phase === 'stopped') show.over = true;
      if (on && !show.over) return true;
      p.crowd.update(dt);
      this._events(p.takeEvents());
      return false;
    }

    /** Does not wait for the end: the fight as it will stand then. */
    toEnd() {
      const p = this.prog;
      while (p.stage !== 'munera') p._next();
      for (let n = 0; p.bout.phase !== 'stopped' && n < 120 * 900; n++) p.step(R.step);
      this.crowd = p.crowd;
      p.takeEvents();
      this.show.over = true;
    }

    _spectateInput(dt) {
      const v = this.view, o = this.opts, sens = R.sens * o.sens * (v.zoom ? 0.5 : 1), inv = o.invert ? -1 : 1, st = this.stage;
      if (this.lx || this.ly) { v.follow = false; v.yaw -= this.lx * sens; v.pitch -= this.ly * sens * inv; this.lx = this.ly = 0; }
      const slide = (this._any(['KeyD']) ? 1 : 0) - (this._any(['KeyA']) ? 1 : 0);
      if (slide) v.seat.t = clamp(v.seat.t + (slide * (v.seat.flip ? -1 : 1) * 5 * dt) / v.seat.len, 0.04, 0.96);
      if (this._hit('KeyW') || this._hit('KeyS')) this._changeRow(this._hit('KeyW') ? 1 : -1);
      v.zoom = Rome.keys.has(this.down, 'zoom') || this.btn[2];
      if (Rome.keys.has(this.pressed, 'view')) { v.follow = !v.follow; this.ui.note(v.follow ? 'Following the action' : 'Free look', 1.2); }
      if (Rome.keys.has(this.pressed, 'skip') && !this.show) { this.prog.skip(); this.ui.note('On to the next event', 1.5); }
      if (Rome.keys.has(this.down, 'cheer')) this.crowd.cheer(dt * 0.6);
      const b = this.prog.stage === 'munera' && this.prog.bout;
      if (b && (b.phase === 'stopped') && !this.voiceUsed) {
        if (this._hit('Digit1')) { b.voice = 18; this.voiceUsed = true; this.calls++; this.ui.note('"Mitte!" Your section calls for mercy.', 3); this.audio.event('cheer', true); }
        else if (this._hit('Digit2')) { b.voice = -18; this.voiceUsed = true; this.ui.note('"Iugula!" Your section calls for the finish.', 3); this.audio.event('boo', true); }
      }
      if (b && b.phase === 'fight') this.voiceUsed = false;
      if (Rome.keys.has(this.pressed, 'catch') && this.tokenT > 0) { this.tokenT = 0; const s = 5 + Math.floor(Math.random() * 20); this.score += s; this.ui.note('You catch a token: ' + s + ' sesterces', 3); this.audio.event('coin', true); }
      if (this.tokenT > 0) this.tokenT -= dt;
    }
    _changeRow(dir) {
      const rows = Rome.seating.rows(this.rec, this.game.terrain), seat = this.view.seat, cur = seat.row, p = this.stage.seatPoint(seat);
      let best = null, bd = 1e9;
      for (const r of rows) {
        if (r.tier !== cur.tier || r.row !== cur.row + dir) continue;
        const mx = (r.a[0] + r.b[0]) / 2, mz = (r.a[2] + r.b[2]) / 2, d = Math.hypot(mx - p.x, mz - p.z);
        if (d < bd) { bd = d; best = r; }
      }
      if (best && bd < 14) { const la = this.stage.frame.toLocal(best.a[0], best.a[2]), lb = this.stage.frame.toLocal(best.b[0], best.b[2]); seat.row = best; seat.flip = lb.x < la.x; seat.len = Math.hypot(best.b[0] - best.a[0], best.b[2] - best.a[2]); seat.t = 0.5; }
    }

    // ---- events ---------------------------------------------------------------------------------------------------------------
    _events(evs) {
      const au = this.audio, ui = this.ui, near = true;
      for (const e of evs) {
        this.crowd.react(e);
        switch (e.type) {
          case 'trumpet': au.event(e.which === 'stop' ? 'stop' : e.which === 'start' ? 'start' : 'trumpet', true); break;
          case 'swing': au.event('swing', near, e.heavy); break;
          case 'hit': case 'clang': case 'parry': case 'block': case 'net': au.event(e.type, near); break;
          case 'stopped': ui.banner(e.winner ? 'Victor' : 'Stantes missi', e.how === 'yield' ? 'A finger is raised (ad digitum)' : e.how === 'time' ? 'Time is called' : 'The referee stops the bout', 3); break;
          case 'missio': ui.banner(e.result.missio ? 'Missio' : 'Iugula!', e.result.text, 4); if (e.result.missio && this.voiceUsed && this.prog.bout && this.prog.bout.voice > 0) this.mercyGiven++; break;
          case 'placard': ui.placard(e.placard); break;
          case 'wave': ui.banner(e.name, e.beasts.length + ' animals: ' + [...new Set(e.beasts.map((k) => R.beasts[k].name))].join(', '), 4); this.stage.setScenery(this.arena.scenery); break;
          case 'hatch': au.event('beast', true, e.beast.def.name); break;
          case 'beastHit': au.event('hit', true); break; case 'beastKill': au.event('kill', true); break;
          case 'plant': ui.note('Planted! The charge breaks on the spear', 2); break; case 'crash': ui.note('The beast crashes into the cover', 1.5); break;
          case 'cleared': ui.banner('Missus finished', 'The sand is raked', 2.5); break; case 'withdrawn': ui.banner('The animals are withdrawn', '', 2.5); break;
          case 'throw': au.event('swing', true, true); break;
          case 'stage': this.stageName = e.stage; this._stageIntro(e.stage); break;
          case 'interval': this._intervalPart(e.part); break;
          case 'palm': ui.banner('Palma et rudis', 'The editor rewards the victors. The games are done.', 5); break;
          default: break;
        }
      }
    }
    _stageIntro(s) {
      const ui = this.ui, au = this.audio;
      const T = { pompa: ['Pompa', 'Lictors, trumpeters, the images of the gods, a scribe, and the gladiators last. ' + R.occasion + '.'], venatio: ['Venatio', 'The morning hunt: hunters of the Ludus Matutinus against the beasts of the empire.'], interval: ['Meridiani', 'The midday interval.'], munera: ['Munera', 'The afternoon: pairs of gladiators from the schools.'], close: ['Finis', ''] }[s];
      if (T) ui.banner(T[0], T[1], 5);
      if (s === 'pompa') au.event('trumpet', true);
      au.setOrgan(s === 'interval');
      if (s === 'munera') { this.stage.setScenery([]); this.arena.clearScenery(); }
    }
    _intervalPart(part) {
      const ui = this.ui;
      const M = { comic: ['Comic fights', 'Men with wooden swords and blown-up bladders fight for a laugh.'], card: ['Executions (not shown)', 'At midday condemned criminals were put to death. The games of this mode do not show it. (Skip with N.)'], sparsio: ['Sparsio', 'Scented water is sprayed over the benches to cool the crowd.'], missilia: ['Missilia', 'Tokens are thrown to the stands! Press F to catch one.'] }[part];
      if (M) ui.banner(M[0], M[1], part === 'card' ? 7 : 5);
      if (part === 'missilia') { this.tokenT = 6; this.audio.event('cheer', true); }
      if (part === 'sparsio') this.audio.event('cheer', true);
    }

    // ---- drawing ------------------------------------------------------------------------------------------------------------------
    _render(dt) {
      const st = this.stage, alpha = clamp(this.acc / R.step, 0, 1), p = this.prog;
      const live = new Set(), liveB = new Set();
      const masks = [];
      if (p) {
        let tgt = st.worldPoint(0, 0, 1.2);
        if (p.stage === 'pompa') {
          for (const f of this.pomp) { live.add(f); if (!f.hidden) { st.syncFighter(f, dt, 1, this.t); } else { const v = st.views.get(f); if (v) v.mesh.visible = false; } }
          const lead = this.pomp.find((f) => !f.hidden); if (lead) tgt = st.worldPoint(lead.x, lead.y, 1.4);
        } else if (p.stage === 'venatio' && p.hunt) {
          const h = p.hunt;
          for (const f of h.hunters) { live.add(f); st.syncFighter(f, dt, alpha, this.t); }
          for (const be of h.beasts) { liveB.add(be); st.syncBeast(be, dt, alpha); if (be.state === 'cage' || be.state === 'rising') masks.push({ x: be.hatch.x, y: be.hatch.y, r: be.def.r + 0.5 }); }
          for (const o of this.arena.scenery) if (o.rise < 1) masks.push({ x: o.x, y: o.y, r: o.r + 0.3 });
          st._syncScenery(); st.syncProjectiles(h.projectiles); st.setMasks(masks);
          const act = h.beasts.filter((x) => x.active), pt = act.length ? act[0] : h.hunters[0];
          tgt = st.worldPoint(pt.x, pt.y, 1.0);
        } else if (p.stage === 'munera' && p.bout) {
          const b = p.bout;
          for (const f of [b.a, b.b]) { live.add(f); st.syncFighter(f, dt, alpha, this.t); }
          const rf = this.refObj = this.refObj || { referee: true, x: 0, y: 0, psi: 0, px: 0, py: 0, ppsi: 0, vx: 0, vy: 0, state: 'idle', staff: 0, vitality: 1, age: 0, lastHit: null };
          rf.px = rf.x; rf.py = rf.y; rf.ppsi = rf.psi; rf.x = b.referee.x; rf.y = b.referee.y; rf.psi = b.referee.psi; rf.staff = b.referee.staff; live.add(rf); st.syncFighter(rf, dt, 1, this.t);
          tgt = st.worldPoint((b.a.x + b.b.x) / 2, (b.a.y + b.b.y) / 2, 1.2);
        }
        st.syncNets(p.stage === 'munera' && p.bout ? [p.bout.a, p.bout.b].map((f) => f.netAt).filter(Boolean) : []);
        st.syncProjectiles(p.hunt && p.stage === 'venatio' ? p.hunt.projectiles : []); st.setMasks(masks);
        st.removeUnused(live, liveB);
        st.spectate(dt, this.view, tgt);
        this._hudSpectator(dt);
      }
      st.setMood(this.crowd.level, this.crowd.sec, this.t);
      this.audio.update(dt, this.crowd.level, false);
    }

    _hudSpectator(dt) {
      const p = this.prog, ui = this.ui, rank = R.ranks[this.opts.rank] || R.ranks.citizen;
      const S = { pompa: 'Pompa', venatio: 'Venatio (morning)', interval: 'Interval', munera: 'Munera (afternoon)', close: 'Close', done: 'Done' }[p.stage] || '';
      let msg = '', top = S;
      if (p.stage === 'munera' && p.placard) { top += ' · pair ' + p.placard.index + ' of ' + p.placard.of + ': ' + p.placard.a.name + ' (' + R.types[p.placard.a.type].name + ') v ' + p.placard.b.name + ' (' + R.types[p.placard.b.type].name + ')'; if (p.bout && p.bout.phase === 'stopped' && !this.voiceUsed) msg = '1: "Mitte!"   2: "Iugula!"'; }
      if (this.tokenT > 0) msg = Rome.keys.fill('A token! Press {catch}');
      ui.update({ top, bars: [{ label: 'Mood of the crowd', v: this.crowd.level, cls: 'mood' }], msg, hint: Rome.keys.fill('Mouse: look · A D: along the row · W S: up or down the stairs · {zoom} or right button: zoom · {view}: ' + (this.view.follow ? 'free look' : 'follow') + ' · {cheer}: cheer · {skip}: skip · {menu}: pause · ') + rank.name + ' seats' });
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
