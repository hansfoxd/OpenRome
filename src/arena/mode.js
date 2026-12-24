/**
 * The mode's controller: the choice of role, the three roles (gladiator, beast hunter, spectator), input and the frame.
 *
 * It runs inside the main game's page, on its renderer and frame loop, and is kept apart in three ways: (1) it is loaded on
 * demand (src/ui/arena-gate.js) and only `Rome.arena` is added to the page; (2) while it runs it swallows the keyboard (and,
 * in play, the mouse) in the capture phase, so the city's own keys never see a press, and it switches off the three city
 * systems that would fight over the view (Camera, Crosshair, Markers), putting them back on leaving; (3) its only door into
 * the city is `factories.crowdField` (one Renderable) and a few read-only calls (`Rome.seating`, `plan.get`, `terrain.heightAt`).
 *
 * Input is applied at once: mouse look is written to the view in the frame it arrives, never smoothed or delayed to a tick;
 * the simulation then runs in fixed 120 Hz steps and the render interpolates between the last two states.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules;
  const SWITCH_OFF = ['Camera', 'Crosshair', 'Markers'];
  let remembered = { role: 'gladiator', type: 'murmillo', difficulty: 'fighter', rules: 'mercy', rank: 'citizen', sens: 1, invert: false, calm: false, velarium: true };

  // the prolusio: what the trainer asks for, one thing at a time. ev: the event that counts, by the player ('by') or to them ('who')
  const LESSONS = [
    { say: 'Look level at the trainer and strike high: left button', ev: 'hit', by: true, line: 'high', still: true, n: 2 },
    { say: 'The shield is up high now. Look down at the legs and strike low', ev: 'hit', by: true, line: 'low', still: true, n: 2 },
    { say: 'A high blow is coming: hold the right button and look level to stop it', ev: 'stop', line: 'high', every: 1.6, n: 2 },
    { say: 'Now a low blow: hold the right button and look down', ev: 'stop', line: 'low', every: 1.6, n: 2 },
    { say: 'Raise the guard at the last moment: a parry. Then strike at once', ev: 'parry', line: 'high', every: 1.4, n: 1 },
    { say: 'Step out of a blow: Space, with A or D', ev: 'dodge', line: 'high', every: 1.4, n: 1 },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rid = () => (Date.now() & 0x7fffffff) ^ 0x2545f491;

  class Mode {
    constructor(game) {
      this.game = game; this.state = 'new'; this.prev = null;
      this.down = new Set(); this.pressed = new Set(); this.btn = [false, false, false];
      this.acc = 0; this.t = 0; this.yaw = 0; this.pitch = 0; this.lx = 0; this.ly = 0; this.line = 'high';
      this.saved = []; this.opts = Object.assign({}, remembered); this.drag = false; this.lockTries = 0; this.shake = 0; this.lockOn = false;
      this.events = []; this.extras = []; this.weapon = 'spear'; this.drawT = 0; this.javCool = 0; this.roll = 0; this.dotFlash = 0;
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
        if (!this._playing()) { if (this.state === 'paused' && !(e.target.closest && e.target.closest('#arena-ui .card, #soundpanel'))) this._pause(false); return; }
        e.stopImmediatePropagation(); e.preventDefault();
        if (!this._locked() && !this.drag) { this._lock(); return; }
        this.btn[e.button] = true; this.dragMoved = 0; this.dragT = this.t;
        this._button(e.button, true);
      };
      this._mu = (e) => { if (!this._playing()) { this.btn[e.button] = false; return; } e.stopImmediatePropagation(); if (this.btn[e.button]) { this.btn[e.button] = false; this._button(e.button, false); } };
      this._mm = (e) => {
        if (!this._playing()) return;
        e.stopImmediatePropagation();
        if (Math.abs(e.movementX) > 450 || Math.abs(e.movementY) > 450) return;      // a lone huge jump is a browser glitch, not a hand
        if (this._locked() || (this.drag && this.btn[0])) { this.lx += e.movementX; this.ly += e.movementY; this.dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY); }
      };
      this._cm = (e) => e.preventDefault();
      this._pl = () => {
        if (this._locked()) { this.drag = false; if (this.state === 'paused' && this.prev) this._pause(false); }
        else if (this._playing() && !this.drag && !this._resultsPending) this._pause(true);
      };
      this._pe = () => { this.drag = true; this.ui.note('The browser kept the mouse: hold the left button and drag to look.', 5); };
      for (const [n, f] of [['keydown', this._kd], ['keyup', this._ku], ['mousedown', this._md], ['mouseup', this._mu], ['mousemove', this._mm], ['contextmenu', this._cm]]) window.addEventListener(n, f, true);
      document.addEventListener('pointerlockchange', this._pl); document.addEventListener('pointerlockerror', this._pe);
      g.input.release();
      g.input.onRelease = () => { this.down.clear(); this.btn = [false, false, false]; };
      if (document.pointerLockElement) document.exitPointerLock();
      document.body.classList.add('arena-mode');
      for (const s of g.world.systems) if (SWITCH_OFF.includes(s.name)) { this.saved.push([s, s.enabled]); s.enabled = false; }
      this.system = { name: 'Arena', order: 690, update: (dt) => this.update(dt) };
      g.world.addSystem(this.system);
      this.audio.start(true);
      this._menu();
    }

    leave() {
      const g = this.game;
      for (const [n, f] of [['keydown', this._kd], ['keyup', this._ku], ['mousedown', this._md], ['mouseup', this._mu], ['mousemove', this._mm], ['contextmenu', this._cm]]) window.removeEventListener(n, f, true);
      document.removeEventListener('pointerlockchange', this._pl); document.removeEventListener('pointerlockerror', this._pe);
      if (document.pointerLockElement) document.exitPointerLock();
      g.world.systems.splice(g.world.systems.indexOf(this.system), 1);
      for (const [s, was] of this.saved) { if (was === undefined) delete s.enabled; else s.enabled = was; }
      document.body.classList.remove('arena-mode');
      this.audio.stop(); this.stage.restoreCamera(); this.stage.dispose(); this.ui.destroy();
      g.input.onRelease = null; g.input.release();
      remembered = this.opts; C.active = null;
    }

    /** A fight, a hunt or a day at the games is running: leaving takes a second press (ui/gamesgate.js). */
    get inPlay() { return this._playing(); }
    /** Stands still for the panel of P (ui/soundpanel.js); gives back what goes on again. */
    standStill() { this._pause(true); return () => this._pause(false); }
    _playing() { return this.state === 'play' || this.state === 'spectate'; }
    _locked() { return document.pointerLockElement === this.game.input.target; }
    _lock() { try { this.game.input.lock(); } catch (e) { this.drag = true; } if (this.lockTries++ > 1) this.drag = true; }

    // ---- screens ---------------------------------------------------------------------------------------------------------
    _career() { let c = { bouts: 0, wins: 0, cash: 0, free: false }; try { c = Object.assign(c, JSON.parse(localStorage.getItem(R.career) || '{}')); } catch (e) { /* storage blocked */ } return c; }
    _saveCareer(c) { try { localStorage.setItem(R.career, JSON.stringify(c)); } catch (e) { /* storage blocked */ } }

    _reset() {
      this.bout = null; this.hunt = null; this.prog = null; this.player = null; this.view = null; this.extras = [];
      this.stage.setViewModel(null); this.stage.setScenery([]); this.stage.setMasks([]); this.stage.syncProjectiles([]); this.stage.syncNets([]); this.lesson = null;
      this.stage.removeUnused(new Set(), new Set()); this.ui.hudHide(); this.ui.hideCard(); this.ui.vision(0, false, false); this.ui.fadeTo(0, 0);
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
      if (on && this.state !== 'play' && this.state !== 'spectate') return;
      if (on) { this.prev = this.state; this.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock(); this.ui.pause(true, { resume: () => { this._lock(); this._pause(false); }, restart: () => { this._start(); }, menu: () => this._menu(), leave: () => this.leave(), role: this.opts.role }); }
      else if (this.state === 'paused') { this.state = this.prev; this.prev = null; this.ui.pause(false); this.btn = [false, false, false]; if (this.opts.role !== 'spectator' && !this._locked() && !this.drag) this._lock(); }
    }

    _start() {
      const o = this.opts; this._reset(); this.t = 0; this.acc = 0; this.drag = false; this.lockTries = 0; this.lockOn = false;
      this.stage.setVelarium(o.velarium);
      this.audio.event('trumpet', true);
      if (o.role === 'gladiator') this._startGladiator();
      else if (o.role === 'hunter') this._startHunter();
      else this._startSpectator();
      if (o.role !== 'spectator') this._lock();
    }

    // ---- gladiator ---------------------------------------------------------------------------------------------------
    _startGladiator() {
      this.career = this._career();
      if (this.career.free && this.career.wins >= R.prizes.rudisWins) { /* a free man may fight again, for pay */ }
      this.rng = new C.Rng(rid());
      this.ui.hudShow('gladiator');
      this._nextBout();
    }
    _nextBout() {
      const o = this.opts, rng = this.rng, c = this.career, tutorial = !c.drilled && !this.skipTutorial;      // also once for a career older than the high and low lines
      const me = C.makeFighter('you', o.type, rng, { player: true, name: c.name || 'You', ludus: 'Ludus Magnus', team: 1 }); me.tunic = 'tunicRed'; me.record = c.wins + ' wins';
      const ot = tutorial ? o.type : rng.pick(R.matchups[o.type]), foe = C.makeFighter('foe', ot, rng, { team: 2 });
      foe.tunic = 'woolBlue';
      if (tutorial) { foe.name = 'Doctor (the trainer)'; foe.ludus = 'Ludus Magnus'; }
      const diff = tutorial ? 'novice' : o.difficulty, skillBump = Math.min(0.25, c.wins * 0.02);
      const d = R.difficulty[diff];
      this.player = me; this.foe = foe; this.tutorial = tutorial; this.boutNo = c.bouts + 1;
      this.bout = new C.Bout(me, foe, this.arena, { seed: rid(), difficulty: diff, rules: o.rules, blunt: tutorial, diffB: diff });
      const ai = this.bout.ai_for(foe); if (ai && !tutorial) { ai.skill = clamp(d.skill + skillBump, 0, 0.95); ai.react = Math.max(0.15, d.react - skillBump * 0.3); }
      this.lesson = null; if (tutorial) this._lesson(0);
      me.cmd.faceTo = null;
      this.yaw = 0; this.pitch = 0; this.stage.setViewModel(me, null); this.weaponShown = me.weaponKey;
      this.state = 'play'; this.boutOver = false; this.finishShown = false;
      this.stage.removeUnused(new Set([me, foe, this.refObj || 0]), new Set());
      this.ui.banner(tutorial ? 'Prolusio' : 'Pair ' + this.boutNo, tutorial ? 'A warm-up with blunted weapons. The trainer shows you high and low, one thing at a time. N skips the lesson.' : me.name + ' the ' + R.types[o.type].name + ' against ' + foe.name + ' the ' + R.types[ot].name + ', of the ' + foe.ludus, 5);
      this.ui.hideCard(); this.ui.fadeTo(0, 300);
    }

    /** Starts lesson i of the prolusio; past the last one the trainer fights freely. */
    _lesson(i) {
      const L = LESSONS[i], ai = this.bout.ai_for(this.foe);
      this.lesson = L ? i : null; this.lessonN = 0; ai.drill = L || null;
      if (!L) this.ui.banner('Now fight', 'The trainer fights back, gently. Read the shield, strike the open line.', 4);
    }
    _lessonEvent(e) {
      const L = LESSONS[this.lesson], me = this.player;
      const ok = L.ev === 'hit' ? (e.type === 'hit' || e.type === 'clang') && e.by === me && me.line === L.line : L.ev === 'stop' ? (e.type === 'block' || e.type === 'parry') && e.who === me && me.line === L.line : e.type === L.ev && e.who === me;
      if (ok && ++this.lessonN >= L.n) { this.ui.note('Good!', 1); this._lesson(this.lesson + 1); }
    }

    _boutResult() {
      const b = this.bout, r = b.result, me = this.player, c = this.career, o = this.opts, won = r.winner === me, lost = r.loser === me;
      c.bouts++; let cash = 0, html = '', title;
      const fav = Math.round(me === b.a ? b.favour.a : b.favour.b);
      if (this.tutorial) { title = 'Prolusio done'; html = '<p>The warm-up is over. The editor has the pairs ready: your next bout is a real one.</p>'; c.bouts--; c.drilled = true; this.skipTutorial = true; }
      else {
        if (won) { c.wins++; cash = R.prizes.palm + Math.round(R.prizes.purse[0] + (R.prizes.purse[1] - R.prizes.purse[0]) * (fav / 100)); }
        else if (!r.winner) cash = Math.round(R.prizes.palm / 2);
        c.cash += cash;
        title = won ? (r.how === 'yield' ? 'Victory: your opponent raised a finger' : 'Victory') : lost ? (r.missio ? 'Defeat, with missio' : 'Defeat') : 'Stantes missi';
        html = '<p>' + r.text + '.</p><table><tr><td>Clean hits</td><td>' + me.stats.clean + '</td></tr><tr><td>Parries</td><td>' + me.stats.parries + '</td></tr><tr><td>Favour of the crowd</td><td>' + fav + ' of 100</td></tr><tr><td>Length</td><td>' + Math.round(b.fightT) + ' seconds</td></tr></table>';
        if (won) html += '<p>The palm and a purse of ' + cash.toLocaleString('en-GB') + ' sesterces from the editor' + (fav > 70 ? '; the crowd throws coins and a laurel crown.' : '.') + '</p>';
        if (lost && !r.missio) { html += '<p><b>Missio is refused.</b> Your gladiator is dead. The Ludus Magnus sends a new tiro.</p>'; c.bouts = 0; c.wins = 0; c.cash = Math.round(c.cash * 0.5); c.free = false; }
        if (c.wins >= R.prizes.rudisWins && !c.free) { c.free = true; title = 'The rudis'; html += '<p><b>The editor offers you the rudis, the wooden sword of freedom.</b> After ' + c.wins + ' victories you are a free man. (A gladiator remains infamis in law; you may fight on for pay.)</p>'; }
        html += '<p class="dim">Career: ' + c.bouts + ' bouts, ' + c.wins + ' won, ' + c.cash.toLocaleString('en-GB') + ' sesterces.</p>';
      }
      this._saveCareer(c);
      this.state = 'results'; this._resultsPending = true; if (document.pointerLockElement) document.exitPointerLock();
      this.ui.hudHide();
      this.ui.results({ title, html, nextLabel: this.tutorial ? 'To the first bout' : 'Next bout' }, { next: () => { this._resultsPending = false; this._nextBout(); this.ui.hudShow('gladiator'); this._lock(); }, menu: () => this._menu(), leave: () => this.leave() });
    }

    // ---- hunter ----------------------------------------------------------------------------------------------------------
    _startHunter() {
      const rng = new C.Rng(rid()), me = C.makeFighter('you', 'venator', rng, { player: true, name: 'You', ludus: 'Ludus Matutinus', team: 1 });
      me.tunic = 'tunicRed'; me.player = true; this.player = me;
      const n = this.opts.difficulty === 'novice' ? 3 : this.opts.difficulty === 'champion' ? 1 : 2;
      this.hunt = new C.Hunt(this.arena, { seed: rid(), player: me, hunters: n });
      this.weapon = 'spear'; this.drawT = 0; this.javCool = 0; this.waveShown = -1;
      this.yaw = Math.atan2(-me.y, -me.x); this.pitch = 0; me.psi = this.yaw;
      this.stage.setViewModel(me, 'venabulum');
      this.state = 'play'; this.ui.hudShow('hunter'); this.boutOver = false;
      this.ui.banner('Venatio', 'The morning hunt. Animals will rise through the hatches. Press Q when you are ready.', 5);
    }

    _setWeapon(w) {
      if (this.weapon === w) return; this.weapon = w; this.drawT = 0;
      this.stage.setViewModel(this.player, w === 'spear' ? 'venabulum' : w === 'jav' ? 'javelin' : 'bow');
    }

    _huntResult() {
      const h = this.hunt, me = this.player, lost = h.lost || me.state === 'down' || me.vitality <= 0, fav = Math.round(h.favour);
      const cash = lost ? 0 : R.prizes.palm + Math.round(fav * 12);
      this.state = 'results'; this._resultsPending = true; if (document.pointerLockElement) document.exitPointerLock(); this.ui.hudHide();
      const html = '<p>' + (lost ? 'You are down; the harenarii carry you from the sand. The hunt goes on without you.' : 'The last animal is down. The sand is raked.') + '</p><table><tr><td>Animals taken</td><td>' + h.kills + ' of ' + h.beastsTotal + '</td></tr><tr><td>Favour of the crowd</td><td>' + fav + ' of 100</td></tr><tr><td>Hunters on their feet</td><td>' + h.hunters.filter((x) => x.state !== 'down' && x.vitality > 0).length + ' of ' + h.hunters.length + '</td></tr></table>' + (cash ? '<p>The editor pays ' + cash.toLocaleString('en-GB') + ' sesterces.</p>' : '');
      this.ui.results({ title: lost ? 'The hunt is lost for you' : 'Venatio complete', html, nextLabel: 'Hunt again' }, { next: () => { this._resultsPending = false; this._start(); }, menu: () => this._menu(), leave: () => this.leave() });
    }

    // ---- spectator -------------------------------------------------------------------------------------------------------
    _startSpectator() {
      const o = this.opts, rank = R.ranks[o.rank] || R.ranks.citizen, rng = new C.Rng(rid());
      this.prog = new C.Programme(this.arena, { seed: rid() });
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
    _button(b, down) {
      const me = this.player; if (!me || this.state !== 'play') return;
      const role = this.opts.role;
      if (role === 'gladiator') {
        if (b === 0) { if (down) { me.cmd.attackHeld = true; me.press('attack'); this.dragT = this.t; } else { me.cmd.attackHeld = false; if (this.drag && this.dragMoved < 6) { /* a click, not a drag: the strike was already made */ } } }
        if (b === 2) me.cmd.guard = down;
      } else if (role === 'hunter') {
        const h = this.hunt;
        if (b === 0 && down) {
          if (this.dragMoved > 6 && this.drag) return;
          if (this.weapon === 'spear') { me.cmd.attackHeld = true; me.press('attack'); }
          else if (this.weapon === 'jav' && this.javCool <= 0 && me.state === 'idle') { if (h.throwJavelin(me, me.psi, this.pitch, null)) { this.javCool = 0.6; me.swingKind = 'throw'; me.swingT = 0; this.audio.event('swing', true); } }
          else if (this.weapon === 'bow' && this.drawT > 0.1) this._shoot();
        }
        if (b === 0 && !down) me.cmd.attackHeld = false;
        if (b === 2) {
          if (this.weapon === 'spear') me.cmd.guard = down;
          else if (this.weapon === 'bow') { if (down) this.drawT = 0.001; else if (this.drawT > 0.2) this._shoot(); else this.drawT = 0; }
        }
      }
    }
    _shoot() { const me = this.player, ch = clamp(this.drawT / R.hunt.draw, 0.2, 1); this.hunt.shootArrow(me, me.psi, this.pitch, null, ch); this.drawT = 0; this.audio.event('swing', true, true); }

    _hit(code) { return this.pressed.has(code); }
    _any(codes) { return codes.some((c) => this.down.has(c)); }

    /** Applies the mouse at once and builds the fighter's command for this frame. */
    _look(dt) {
      const o = this.opts, sens = R.sens * o.sens, inv = o.invert ? -1 : 1;
      const dx = this.lx, dy = this.ly; this.lx = 0; this.ly = 0;
      if (this.lockOn && this.foe && this.state === 'play' && this.opts.role === 'gladiator' && this.bout && this.bout.phase === 'fight') {
        const want = Math.atan2(this.foe.y - this.player.y, this.foe.x - this.player.x); let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
        if (Math.abs(dx) < 1) this.yaw += d * (1 - Math.exp(-dt * 6));
      }
      this.yaw -= dx * sens; this.pitch = clamp(this.pitch - dy * sens * inv, -1.25, 1.25);
      if (this.yaw > Math.PI) this.yaw -= Math.PI * 2; else if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
      if (this.pitch < R.lines.lowPitch) this.line = 'low'; else if (this.pitch > R.lines.highPitch) this.line = 'high';      // the line follows the look
    }

    _command(dt) {
      const me = this.player, c = me.cmd, K = R.keys;
      c.mx = (this._any(K.right) ? 1 : 0) - (this._any(K.left) ? 1 : 0); c.my = (this._any(K.fwd) ? 1 : 0) - (this._any(K.back) ? 1 : 0); c.run = this._any(K.run);
      c.yield = this._any(K.yield) && this.opts.role === 'gladiator';
      c.faceTo = null;
      if (this.opts.role === 'gladiator') {
        c.line = this.line;
        if (this.lesson != null && this._hit('KeyN')) this._lesson(LESSONS.length);
        if (this._hit('Space')) me.press('dodge'); if (this._hit('KeyF')) me.press('bash'); if (this._hit('KeyE')) { me.press('swap'); }
        if (this._hit('Tab')) { this.lockOn = !this.lockOn; this.ui.note(this.lockOn ? 'Locked on' : 'Free', 1); }
        c.guard = this.btn[2];
      } else {
        if (this._hit('Space')) me.press('dodge');
        if (this._hit('Digit1')) this._setWeapon('spear'); if (this._hit('Digit2')) this._setWeapon('jav'); if (this._hit('Digit3')) this._setWeapon('bow');
        if (this._hit('KeyQ') && this.hunt.phase === 'ready') { this.hunt.signal(); this.ui.banner('Aperite!', 'The staff open the hatches', 2); }
        c.guard = this.weapon === 'spear' && this.btn[2];
        if (this.weapon === 'bow' && this.btn[2]) this.drawT += dt; else if (this.weapon !== 'bow') this.drawT = 0;
        this.javCool -= dt;
      }
    }

    // ---- the frame ------------------------------------------------------------------------------------------------------------
    update(dt) {
      dt = Math.min(dt, 0.1); this.t += dt;
      const g = this.game; g.input.down.clear(); g.input.pressed.clear();
      this.ui.tick(dt);
      if (this._hit('Escape')) { if (this.state === 'paused') this._pause(false); else if (this._playing()) this._pause(true); else if (this.state === 'menu') this.leave(); }
      if (this.system && !C.active) { this.pressed.clear(); return; }
      switch (this.state) {
        case 'menu': this.stage.overview(this.t); this.stage.setMood(0.12, null, this.t); this.audio.update(dt, 0.15, false); break;
        case 'play': case 'spectate': case 'paused': case 'results': this._frame(dt); break;
        default: break;
      }
      this.pressed.clear();
    }

    _frame(dt) {
      const role = this.opts.role, run = this.state === 'play' || this.state === 'spectate';
      if (run) {
        if (role === 'spectator') this._spectateInput(dt); else { this._look(dt); this._command(dt); }
        if (role === 'gladiator') this._stepBout(dt); else if (role === 'hunter') this._stepHunt(dt); else this._stepProg(dt);
      }
      this._render(dt);
    }

    _stepBout(dt) {
      const b = this.bout, me = this.player, step = R.step;
      if (b.phase === 'fight') { me.psi = this.yaw; }
      this.acc += dt; let n = 0;
      while (this.acc >= step && n++ < 8) {
        b.step(step);
        if (b.phase === 'ringin') { this.yaw = me.psi; }
        this.acc -= step;
      }
      if (this.acc > step * 8) this.acc = 0;
      if (n > 0 && b.phase === 'ringin') this.pitch *= 0.95;
      this._events(b.takeEvents());
      if (this.lesson != null) { me.vitality = this.foe.vitality = R.vitality.max; me.stamina = Math.max(me.stamina, 40); this.foe.stamina = Math.max(this.foe.stamina, 40); }      // nobody is beaten during the lessons
      this.crowd.update(dt);
      if (b.done && !this.boutOver) { this.boutOver = true; this._boutResult(); }
    }

    _stepHunt(dt) {
      const h = this.hunt, me = this.player, step = R.step;
      me.psi = this.yaw;
      this.acc += dt; let n = 0;
      while (this.acc >= step && n++ < 8) { h.step(step); this.acc -= step; }
      if (this.acc > step * 8) this.acc = 0;
      this._events(h.takeEvents());
      this.crowd.update(dt);
      if (h.done && !this.boutOver) { this.boutOver = true; this._huntResult(); }
    }

    _stepProg(dt) {
      const p = this.prog, step = R.step;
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

    _spectateInput(dt) {
      const v = this.view, o = this.opts, sens = R.sens * o.sens * (v.zoom ? 0.5 : 1), inv = o.invert ? -1 : 1, st = this.stage;
      if (this.lx || this.ly) { v.follow = false; v.yaw -= this.lx * sens; v.pitch -= this.ly * sens * inv; this.lx = this.ly = 0; }
      const slide = (this._any(['KeyD']) ? 1 : 0) - (this._any(['KeyA']) ? 1 : 0);
      if (slide) v.seat.t = clamp(v.seat.t + (slide * (v.seat.flip ? -1 : 1) * 5 * dt) / v.seat.len, 0.04, 0.96);
      if (this._hit('KeyW') || this._hit('KeyS')) this._changeRow(this._hit('KeyW') ? 1 : -1);
      v.zoom = this._any(['KeyZ']) || this.btn[2];
      if (this._hit('KeyC')) { v.follow = !v.follow; this.ui.note(v.follow ? 'Following the action' : 'Free look', 1.2); }
      if (this._hit('KeyN')) { this.prog.skip(); this.ui.note('On to the next event', 1.5); }
      if (this._any(['KeyE'])) this.crowd.cheer(dt * 0.6);
      const b = this.prog.stage === 'munera' && this.prog.bout;
      if (b && (b.phase === 'stopped') && !this.voiceUsed) {
        if (this._hit('Digit1')) { b.voice = 18; this.voiceUsed = true; this.calls++; this.ui.note('"Mitte!" Your section calls for mercy.', 3); this.audio.event('cheer', true); }
        else if (this._hit('Digit2')) { b.voice = -18; this.voiceUsed = true; this.ui.note('"Iugula!" Your section calls for the finish.', 3); this.audio.event('boo', true); }
      }
      if (b && b.phase === 'fight') this.voiceUsed = false;
      if (this._hit('KeyF') && this.tokenT > 0) { this.tokenT = 0; const s = 5 + Math.floor(Math.random() * 20); this.score += s; this.ui.note('You catch a token: ' + s + ' sesterces', 3); this.audio.event('coin', true); }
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
      const me = this.player, au = this.audio, ui = this.ui, role = this.opts.role;
      for (const e of evs) {
        this.crowd.react(e);
        if (this.lesson != null && role === 'gladiator') this._lessonEvent(e);
        const mine = me && (e.who === me), byMe = me && e.by === me, near = true;
        switch (e.type) {
          case 'trumpet': au.event(e.which === 'stop' ? 'stop' : e.which === 'start' ? 'start' : 'trumpet', true); if (e.which === 'start' && role === 'gladiator') { ui.banner('Pugna!', this.tutorial ? 'Do as the trainer says.' : '', 2); this.yaw = me.psi; } break;
          case 'swing': au.event('swing', near, e.heavy); break;
          case 'hit': au.event('hit', near); if (byMe) this.dotFlash = 0.16; if (mine) { this.shake = Math.min(1.5, 0.6 + e.dmg * 0.05); ui.edgeFlash(clamp(0.35 + e.dmg * 0.04, 0.35, 0.9), this.opts.calm); } else if (byMe) this.shake = 0.3; if (role === 'hunter' && e.kind === 'beast') au.event('beast', true); break;
          case 'clang': au.event('clang', near); if (byMe) this.dotFlash = 0.1; break; case 'parry': au.event('parry', near); if (mine || byMe) { ui.note(mine ? 'Parry! Strike now' : 'Parried!', 0.8); this.shake = 0.5; ui.pulse(0.16); } break; case 'block': au.event('block', near); if (mine) this.shake = Math.max(this.shake, 0.3); break;
          case 'net': au.event('net', near); if (mine) ui.note('Tangled in the net! Press Space to struggle free', 1.4); break;
          case 'netPicked': if (mine) ui.note('You have the net again', 1.2); break;
          case 'down': if (role === 'gladiator') { ui.banner(mine ? 'You are down!' : 'Your opponent is down!', mine ? (e.who.vitality > 0 ? 'Press Space, with A or D, to roll away and stand' : '') : (e.who.vitality > 0 ? 'Strike before they stand' : ''), 2); this.shake = 1; } break;
          case 'rise': if (mine) ui.note('On your feet', 0.8); break;
          case 'pinned': if (role === 'gladiator') this.shake = 0.6; break;
          case 'stopped': ui.banner(e.winner ? (e.winner === me ? 'You stand' : (me ? 'You are beaten' : 'Victor')) : 'Stantes missi', e.how === 'yield' ? 'A finger is raised (ad digitum)' : e.how === 'time' ? 'Time is called' : 'The referee stops the bout', 3); break;
          case 'missio': ui.banner(e.result.missio ? 'Missio' : 'Iugula!', e.result.text, 4); if (this.opts.role === 'spectator' && e.result.missio && this.voiceUsed && this.prog.bout && this.prog.bout.voice > 0) this.mercyGiven++; break;
          case 'placard': ui.placard(e.placard); break;
          case 'wave': ui.banner(e.name, e.beasts.length + ' animals: ' + [...new Set(e.beasts.map((k) => R.beasts[k].name))].join(', '), 4); this.stage.setScenery(this.arena.scenery); this.waveIdx = this.hunt ? this.hunt.waveIndex : (this.prog && this.prog.hunt ? this.prog.hunt.waveIndex : 0); break;
          case 'hatch': au.event('beast', true, e.beast.def.name); break;
          case 'beastHit': au.event('hit', true); break; case 'beastKill': au.event('kill', true); if (byMe) ui.note('Taken: ' + e.beast.def.name, 1.5); break;
          case 'plant': ui.note('Planted! The charge breaks on the spear', 2); break; case 'crash': ui.note('The beast crashes into the cover', 1.5); break;
          case 'hunterDown': if (me && e.who === me) ui.banner('Down!', 'The harenarii carry you off', 3); break;
          case 'cleared': ui.banner('Missus finished', 'The sand is raked', 2.5); break; case 'withdrawn': ui.banner('The animals are withdrawn', '', 2.5); break;
          case 'throw': au.event('swing', true, true); break;
          case 'ready': if (role === 'hunter') ui.note('Press Q to have the hatches opened', 4); break;
          case 'stage': this.stageName = e.stage; this._stageIntro(e.stage); break;
          case 'interval': this._intervalPart(e.part); break;
          case 'palm': ui.banner('Palma et rudis', 'The editor rewards the victors. The games are done.', 5); break;
          default: break;
        }
      }
    }
    _stageIntro(s) {
      const ui = this.ui, au = this.audio;
      if (this.opts.role !== 'spectator') return;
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
      const st = this.stage, role = this.opts.role, alpha = clamp(this.acc / R.step, 0, 1), me = this.player;
      const live = new Set(), liveB = new Set();
      let winded = false, foeText = '';
      const masks = [];
      if (role === 'gladiator' && this.bout) {
        const b = this.bout;
        for (const f of [b.a, b.b]) { live.add(f); st.syncFighter(f, dt, alpha, this.t); }
        st.hideOwn(me);       // the camera sits in the player's head: never draw the player's own body
        const rf = this.refObj = this.refObj || { referee: true, x: 0, y: 0, psi: 0, px: 0, py: 0, ppsi: 0, vx: 0, vy: 0, state: 'idle', staff: 0, vitality: 1, age: 0, lastHit: null };
        rf.px = rf.x; rf.py = rf.y; rf.ppsi = rf.psi; rf.x = b.referee.x; rf.y = b.referee.y; rf.psi = b.referee.psi; rf.staff = b.referee.staff; live.add(rf); st.syncFighter(rf, dt, 1, this.t);
        st.removeUnused(live, liveB);
        const eyes = me.type.eyeholes;
        st.firstPerson(me, this.pitch, dt, this._camExtra(dt, me, 75));
        st.shake = this.shake; this.shake = Math.max(0, this.shake - dt * 6);
        if (me.weaponKey !== this.weaponShown) { this.weaponShown = me.weaponKey; st.setViewModel(me, me.weaponKey === me.type.weapon ? null : me.weaponKey); }
        st.syncViewModel(me, dt, false); st.syncNets([b.a, b.b].map((f) => f.netAt).filter(Boolean));
        this.ui.vision(me.wounds.head, eyes, this.opts.calm);
        winded = me.gasping;
        foeText = this._foeHud(b);
        this._hud(dt, b);
      } else if (role === 'hunter' && this.hunt) {
        const h = this.hunt;
        for (const f of h.hunters) { live.add(f); st.syncFighter(f, dt, alpha, this.t); }
        st.hideOwn(me);
        for (const be of h.beasts) { liveB.add(be); st.syncBeast(be, dt, alpha); if (be.state === 'cage' || be.state === 'rising') masks.push({ x: be.hatch.x, y: be.hatch.y, r: be.def.r + 0.5 }); }
        for (const o of this.arena.scenery) if (o.rise < 1) masks.push({ x: o.x, y: o.y, r: o.r + 0.3 });
        st._syncScenery(); st.syncProjectiles(h.projectiles); st.setMasks(masks); st.removeUnused(live, liveB);
        st.firstPerson(me, this.pitch, dt, this._camExtra(dt, me, this.weapon === 'bow' && this.btn[2] ? 52 : 75));
        st.shake = this.shake; this.shake = Math.max(0, this.shake - dt * 6);
        st.syncViewModel(me, dt, false);
        if (this.weapon === 'bow') { const v = st.vm; if (v) { v.u.uArmR.value = -1.1; v.u.uArmL.value = lerpN(-0.35, -1.4, clamp(this.drawT / R.hunt.draw, 0, 1)); } }
        if (this.weapon === 'jav' && st.vm) { const t = me.swingKind === 'throw' ? me.swingT : 9; if (t < 0.4) st.vm.u.uArmR.value = t < 0.12 ? lerpN(-1.1, 2.0, t / 0.12) : lerpN(2.0, -1.2, (t - 0.12) / 0.2); }
        winded = me.gasping;
        this.ui.vision(me.wounds.head, false, this.opts.calm);
        this._hud(dt, h);
      } else if (role === 'spectator' && this.prog) {
        const p = this.prog;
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
        st.syncViewModel({ vx: 0, vy: 0, state: 'down', age: 0 }, dt, true);
        this._hudSpectator(dt);
      }
      st.setMood(this.crowd.level, this.crowd.sec, this.t);
      this.audio.update(dt, this.crowd.level, winded);
    }

    /** The camera's lean into a sideways step (under 1 degree) and the short field-of-view push of a dodge: the feel of agility. */
    _camExtra(dt, me, fov) {
      const sv = me.vx * Math.sin(this.yaw) - me.vy * Math.cos(this.yaw), top = Math.max(2, me.type.speed);
      const want = me.state === 'down' ? 0 : -clamp(sv / top, -1, 1) * 0.012;
      this.roll += (want - this.roll) * Math.min(1, dt * 12);
      return { yaw: this.yaw, alpha: clamp(this.acc / R.step, 0, 1), fov: (fov || 75) + (me.state === 'dodge' ? 4 : 0), run: me.cmd.run && Math.hypot(me.vx, me.vy) > 3.5, roll: this.roll };
    }

    _foeHud(b) {
      const f = this.foe; if (!f) return '';
      const wl = f.woundTotal, pct = f.vitality / R.vitality.max;
      return '<b>' + f.name + '</b><br><span class="dim">' + R.types[f.typeKey].name + ' · ' + f.ludus + '</span><br>' + (pct > 0.7 ? 'unhurt' : pct > 0.4 ? 'wounded' : pct > 0.2 ? 'badly wounded' : 'failing') + (f.gasping ? ', winded' : '') + (f.tangled > 0 ? ', tangled' : '');
    }

    _hud(dt, sim) {
      const me = this.player, role = this.opts.role, ui = this.ui;
      const bars = [{ label: 'Stamina', v: me.stamina / R.stamina.max, cls: 'st' }, { label: 'Vitality', v: me.vitality / R.vitality.max }];
      let top = '', foe = '', ammo = '', msg = '', hint = '';
      if (role === 'gladiator') {
        const b = sim; bars.push({ label: 'Favour of the crowd', v: (me === b.a ? b._favour(b.a, b.b) : b._favour(b.b, b.a)) / 100, cls: 'fav' });
        top = (this.tutorial ? 'Prolusio' : 'Pair ' + this.boutNo) + ' · ' + R.types[me.typeKey].name + ' against ' + R.types[this.foe.typeKey].name;
        foe = this._foeHud(b);
        if (b.phase === 'ringin') msg = 'Probatio armorum: the weapons are inspected';
        else if (b.phase === 'stopped') msg = 'The crowd calls; the editor decides';
        else if (me.state === 'down' && b.phase === 'fight' && me.vitality > 0) msg = 'Down: press Space to roll away and stand';
        else if (me.yieldT > 0.05) msg = 'Raising a finger… ' + Math.round((me.yieldT / R.yieldHold) * 100) + '%';
        else if (me.gasping && b.phase === 'fight') msg = 'You are winded: guard and breathe';
        else if (me.tangled > 0) msg = 'Tangled in the net! Press Space to struggle free';
        else if (this.lesson != null && b.phase === 'fight') msg = LESSONS[this.lesson].say + (LESSONS[this.lesson].n > 1 ? ' (' + this.lessonN + ' of ' + LESSONS[this.lesson].n + ')' : '');
        else if (me.type.net && !me.hasNet && me.netAt && !me.netAt.on && Math.hypot(me.netAt.x - me.x, me.netAt.y - me.y) < R.net.near) msg = 'F: pick up the net';
        hint = 'Look level: high · look down: low · click: strike · hold: heavy · right button: guard · Space: dodge · F: ' + (me.type.net ? 'net' : 'bash') + (this.lesson != null ? ' · N: skip the lesson' : ' · Tab: lock on · Q: yield');
        if (this.lockOn) hint += '  [locked on]';
      } else {
        const h = sim;
        bars.push({ label: 'Favour of the crowd', v: h.favour / 100, cls: 'fav' });
        const w = h.waves[Math.max(0, Math.min(h.waveIndex, h.waves.length - 1))];
        top = (w ? w.name : 'Venatio') + ' · ' + h.aliveBeasts() + ' animals left';
        const names = { spear: 'Venabulum', jav: 'Javelins', bow: 'Bow' };
        ammo = names[this.weapon] + '<br><span class="dim">1 spear · 2 javelins (' + me.ammo.jav + ') · 3 bow (' + me.ammo.arrow + ')</span>' + (this.weapon === 'bow' && this.drawT > 0 ? '<br>draw ' + Math.round(clamp(this.drawT / R.hunt.draw, 0, 1) * 100) + '%' : '');
        if (h.phase === 'ready') msg = 'Press Q: open the hatches'; else if (h.phase === 'intro') msg = 'The scenery rises through the hatches'; else if (me.gasping) msg = 'You are winded';
        hint = 'Right button: plant the spear against a charge · Space: dodge roll · use the rocks for cover';
        foe = h.hunters.filter((x) => x !== me).map((x) => '<span class="dim">' + x.name + ' ' + (x.state === 'down' || x.vitality <= 0 ? 'down' : x.vitality < 40 ? 'hurt' : 'ready') + '</span>').join('<br>');
      }
      let dot = '';
      if (role === 'gladiator' && this.foe) {
        const f = this.foe, w = me.weapon, d = Math.hypot(f.x - me.x, f.y - me.y) - f.r - me.r, off = Math.abs(C.angDiff(Math.atan2(f.y - me.y, f.x - me.x), me.psi));
        this.dotFlash = Math.max(0, this.dotFlash - dt);
        if (this.dotFlash > 0) dot = 'hit'; else if (me.state === 'guard') dot = 'guard'; else if (me.state === 'windup' || me.state === 'active') dot = 'swing';
        else if (sim.phase === 'fight' && d <= w.reach && off <= w.arc) dot = 'reach';
        if (me.stamina < 20 && !dot) dot = 'tired';
        // the blow that is coming: marked for a novice or fighter; a champion's arm has to be read
        const near = d < f.weapon.reach + 1.2 && f.act && (f.state === 'windup' || f.state === 'active'), strike = near && f.act.kind !== 'bash' && f.act.kind !== 'net';
        const live = sim.phase === 'fight';
        ui.lines(live ? me.line && me.state !== 'idle' && me.state !== 'recover' ? me.line : this.line : '', me.riposteT > 0 || me.counterT > 0, live && strike && (this.tutorial || R.difficulty[this.opts.difficulty].cue) ? f.line : '', strike && f.act.heavy);
      } else if (role === 'hunter') { this.dotFlash = Math.max(0, this.dotFlash - dt); dot = this.dotFlash > 0 ? 'hit' : me.state === 'guard' ? 'guard' : ''; }
      ui.dot(dot);
      ui.update({ top, foe, bars, wounds: me.wounds, ammo, msg, hint });
    }

    _hudSpectator(dt) {
      const p = this.prog, ui = this.ui, rank = R.ranks[this.opts.rank] || R.ranks.citizen;
      const S = { pompa: 'Pompa', venatio: 'Venatio (morning)', interval: 'Interval', munera: 'Munera (afternoon)', close: 'Close', done: 'Done' }[p.stage] || '';
      let msg = '', top = S;
      if (p.stage === 'munera' && p.placard) { top += ' · pair ' + p.placard.index + ' of ' + p.placard.of + ': ' + p.placard.a.name + ' (' + R.types[p.placard.a.type].name + ') v ' + p.placard.b.name + ' (' + R.types[p.placard.b.type].name + ')'; if (p.bout && p.bout.phase === 'stopped' && !this.voiceUsed) msg = '1: "Mitte!"   2: "Iugula!"'; }
      if (this.tokenT > 0) msg = 'A token! Press F';
      ui.update({ top, bars: [{ label: 'Mood of the crowd', v: this.crowd.level, cls: 'mood' }], msg, hint: 'Mouse: look · A D: along the row · W S: up or down the stairs · Z or right button: zoom · C: ' + (this.view.follow ? 'free look' : 'follow') + ' · E: cheer · N: skip · Esc: pause · ' + rank.name + ' seats' });
    }
  }
  const lerpN = (a, b, t) => a + (b - a) * t;

  /** Enters the mode (once). The gate calls this after loading the files. */
  C.enter = function (game) {
    if (C.active) return C.active;
    const m = new Mode(game);
    C.active = m;
    try { m.enter(); } catch (e) { C.active = null; try { m.leave(); } catch (e2) { /* partly built */ } throw e; }
    return m;
  };
  C.Mode = Mode;
})(window.Rome);
