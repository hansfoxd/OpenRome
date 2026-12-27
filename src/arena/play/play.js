/**
 * The two roles in which the player stands on the sand: the gladiator's fights, one after another, and the beast hunt. It turns
 * keys and mouse into the player's `cmd`, runs the world in even steps and hands what happens to the picture, the sound and the crowd.
 * mode.js owns the menu, the pause, the results and the spectator, and lends its stage, ui, audio and input.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), K = (C.play = C.play || {}), R = K.rules, A = C.rules;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), key = (k) => '<kbd>' + k + '</kbd>';
  const P = Rome.palette, COLOURS = { me: P.woolRed, foe: [P.woolBlue, P.woolOchre, P.woolGreen, P.woolRust], help: P.woolTan }, SKINS = [P.skinLight, P.skinMid, P.skinMid, P.skinDark];

  // the warm-up: the trainer stands (or strikes softly) until each thing has been done. on: the event that counts
  const LESSONS = [
    { say: 'Step up with ' + key('W A S D') + ' and strike with the left button', open: true, on: (e, m) => e.type === 'hit' && e.by === m, n: 2 },
    { say: 'Now he covers himself. Aim past the shield: at the head, the weapon arm, or wherever you see him bare', on: (e, m) => e.type === 'hit' && e.by === m && (e.part === 'legs' || e.part === 'head' || e.part === 'arm'), n: 1 },
    { say: 'Hold the right button to raise your own shield, and stop two blows', on: (e, m) => (e.type === 'block' || e.type === 'turned') && e.who === m, n: 2, hits: true },
    { say: 'Spring aside with ' + key('Space') + ' while you move', on: (e, m) => e.type === 'step' && e.who === m, n: 1 },
    { say: (m) => key('F') + ' is your own move: ' + m.skill.name.toLowerCase() + '. It ' + m.skill.tip, on: (e, m) => e.type === 'skill' && e.who === m, n: 1 },
    { say: 'All of it takes breath: the line at the bottom. Step back and let it come again', full: true, n: 1, on: () => false },
  ];

  class Play {
    constructor(mode) {
      this.m = mode; this.stage = mode.stage; this.arena = mode.arena; this.view = new K.View(mode.stage); this.hud = null;
      this.world = null; this.me = null; this.phase = ''; this.t = 0; this.acc = 0; this.yaw = 0; this.pitch = 0; this.brains = []; this.lesson = null; this.beasts = [];
      this.slot = 'spear'; this.draw = 0; this.javT = 0; this.held = 0; this.fingerT = 0;
    }
    close() { this.view.clear(); if (this.hud) this.hud.remove(); this.hud = null; this.world = null; this.brains = []; this.stage.setMasks([]); }
    dispose() { this.close(); this.view.dispose(); }

    _open() { this.close(); this.hud = new K.Hud(this.m.ui, this.m.opts.calm); this.world = new K.World(this.arena, (Date.now() & 0x7fffffff) ^ 0x2545f491); this.phase = 'count'; this.t = 0; this.acc = 0; this.pitch = -0.03; this.draw = 0; this.fingerT = 0; this.even = false; this.referee = null; this.beasts = []; this.lesson = null; }
    _man(o) { const rng = this.world.rng; return this.world.add(new K.Actor(Object.assign({ name: rng.pick(A.names), ludus: rng.pick(A.ludi), skin: rng.pick(SKINS) }, o))); }

    // ---- the gladiator -------------------------------------------------------------------------------------------------
    gladiator() {
      this._open(); const o = this.m.opts, c = this.m._career(), w = this.world, rng = w.rng, first = !c.pvp && !this.skip;
      this.role = 'gladiator'; this.arena.clearScenery(); this.stage.setScenery([]);
      const me = (this.me = this._man({ type: o.type, team: 1, player: true, name: 'You', colour: COLOURS.me }));
      const type = first ? (o.type === 'murmillo' ? 'thraex' : 'murmillo') : rng.pick(A.matchups[o.type]), foe = (this.foe = this._man({ type, team: 2, colour: rng.pick(COLOURS.foe) }));
      if (first) foe.name = 'The trainer';
      me.x = me.px = -3.6; foe.x = foe.px = 3.6; me.cmd.psi = me.psi = this.yaw = 0; foe.cmd.psi = foe.psi = Math.PI;
      const L = Object.assign({}, R.levels[first ? 'novice' : o.difficulty]), up = Math.min(1, (c.wins || 0) / 20); // the ladder: each win brings a slightly better opponent
      if (!first) { L.lag *= 1 - 0.25 * up; L.miss *= 1 - 0.3 * up; L.pause = L.pause.map((v) => v * (1 - 0.3 * up)); L.block = Math.min(0.94, L.block + 0.12 * up); }
      this.brain = new K.brains.Fighter(foe, w, L); this.brains = [this.brain];
      this.referee = w.add(new K.Actor({ kind: 'referee', type: 'referee', team: 0, name: '' })); this.referee.y = this.referee.py = 1.5; this.referee.cmd.psi = -Math.PI / 2; this.referee.hp = 1e9; this.referee.r = 0.01;
      this.spared = true;
      this.title = foe.name + ', ' + A.types[type].name.toLowerCase(); this.first = first;
      if (first) this._lesson(0);
      this.m.ui.banner(first ? 'The warm-up' : 'Pair ' + (c.bouts + 1), first ? 'The trainer shows you the moves. ' + 'N skips it.' : A.types[o.type].name + ' against ' + A.types[type].name, 3.2);
    }
    _lesson(i) {
      const L = LESSONS[i]; this.lesson = L ? i : null; this.lessonN = 0; this.brain.still = !!L && !L.hits; this.brain.calm = !!L; this.world.gentle = true;
      if (!L) { for (const a of [this.foe, this.me]) { a.hp = a.max; a.wounds = { head: 0, body: 0, arm: 0, legs: 0 }; } this.m.ui.banner('Now fight', 'The trainer fights back, with a blunted sword', 2.5); }
    }
    _taught(e) { const L = LESSONS[this.lesson]; if (L.on(e, this.me) && ++this.lessonN >= L.n) { this.hud.word('Good', 1); this._lesson(this.lesson + 1); } }

    // ---- the hunter ----------------------------------------------------------------------------------------------------
    hunter() {
      this._open(); const o = this.m.opts, w = this.world; this.role = 'hunter'; this.foe = null; this.slot = 'spear';
      const me = (this.me = this._man({ type: 'venator', team: 1, player: true, name: 'You', colour: COLOURS.me })); for (const a of [me]) a.kneels = false; me.x = me.px = -9; me.cmd.psi = me.psi = this.yaw = 0;
      for (let i = 0; i < R.helpers[o.difficulty]; i++) { const h = this._man({ type: 'venator', team: 1, helper: true, colour: COLOURS.help }); h.x = h.px = -11; h.y = h.py = i ? -4 : 4; h.kneels = false; this.brains.push(new K.brains.Fighter(h, w, 'fighter')); }
      this.wave = -1; this.total = 0; this.killed = 0; this.hard = { novice: 0.8, fighter: 1.4, champion: 2.2 }[o.difficulty]; this._wave();
    }
    _wave() {
      const W = R.waves[++this.wave]; if (!W) { this._over(); return; }
      const rng = this.world.rng, kinds = rng.pick(W.of), ar = this.arena; this.phase = 'count'; this.t = 0; this.waveName = W.name; this.me.ammo.jav = R.javelin.n; this.me.ammo.arrow = R.bow.n; this.world.shots.length = 0;
      ar.clearScenery();
      const spots = [[0.3, 0.5], [-0.32, 0.46], [0.3, -0.5], [-0.3, -0.5], [0.55, 0.12]], n = W.scenery === 'monster' ? 1 : W.scenery === 'silva' ? 5 : 4;
      for (let i = 0; i < n; i++) { const s = W.scenery === 'monster' ? [0, 0] : spots[i]; ar.addScenery({ x: s[0] * ar.a, y: s[1] * ar.b, r: W.scenery === 'monster' ? 3 : W.scenery === 'silva' ? 0.6 : 1.2, kind: { rocks: 'rock', silva: 'tree', monster: 'monster' }[W.scenery], rise: 0 }); }
      this.stage.setScenery(ar.scenery);
      const doors = ar.hatches.filter((h) => Math.hypot(h.x - this.me.x, h.y - this.me.y) > 9 && !ar.scenery.some((s) => Math.hypot(s.x - h.x, s.y - h.y) < s.r + 1.5)).sort(() => rng.next() - 0.5);
      this.beasts = kinds.map((k, i) => { const D = R.beasts[k], h = doors[i % doors.length], b = this.world.add(new K.Actor({ kind: 'beast', type: k, team: 2, name: D.name, r: D.r, h: D.h, hp: D.hp, hold: D.hold, dmgMul: this.hard })); b.x = b.px = h.x; b.y = b.py = h.y; b.away = true; b.cmd.psi = b.psi = Math.atan2(this.me.y - h.y, this.me.x - h.x); b.outAt = i * 0.9; const q = new K.brains.Beast(b, this.world); q.of = b; this.brains.push(q); return b; });
      this.total += kinds.length;
      this.m.ui.banner(W.name, [...new Set(kinds)].map((k) => { const n = kinds.filter((x) => x === k).length; return n + ' ' + R.beasts[k].name.toLowerCase() + (n > 1 ? 's' : ''); }).join(', ').replace('ostrichs', 'ostriches').replace('deers', 'deer'), 3);
    }

    // ---- input ---------------------------------------------------------------------------------------------------------
    button(b, down) {
      const me = this.me; if (!me || this.phase === 'over') return;
      if (b === 0) {
        this.held = down ? 1 : 0;
        if (this.lesson == null && !this.world.live && b === 0) return;
        if (this.role === 'hunter' && this.slot === 'bow') { if (!down && this.draw > 0) { this.world.shootArrow(me, this.draw); this.draw = 0; } return; }
        if (down && this.role === 'hunter' && this.slot === 'javelin') { if (this.javT <= 0 && this.world.throwJavelin(me)) this.javT = R.javelin.cool; return; }
        if (down) me.cmd.attack = true;
      }
    }
    wheel(d) { if (this.role !== 'hunter') return; const S = ['spear', 'javelin', 'bow']; this._slot(S[(S.indexOf(this.slot) + (d > 0 ? 1 : 2)) % 3]); }
    _slot(s) { if (this.slot !== s) { this.slot = s; this.draw = 0; } }
    look(dt) {
      const m = this.m, o = m.opts, k = A.sens * o.sens * (1 - 0.45 * clamp(this.draw / R.bow.draw, 0, 1)); this.yaw -= m.lx * k; this.pitch = clamp(this.pitch - m.ly * k * (o.invert ? -1 : 1), -1.45, 1.45); m.lx = m.ly = 0;
      if (this.yaw > Math.PI) this.yaw -= Math.PI * 2; else if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
    }
    _keys(dt) {
      const m = this.m, c = this.me.cmd, on = (k) => m._any(A.keys[k]);
      this.look(dt); c.psi = this.yaw; c.pitch = this.pitch;
      const free = this.world.live; c.fwd = free ? (on('fwd') ? 1 : 0) - (on('back') ? 1 : 0) : 0; c.side = free ? (on('right') ? 1 : 0) - (on('left') ? 1 : 0) : 0; c.run = on('run');
      c.block = m.btn[2] && this.slot !== 'bow'; if (free && Rome.keys.has(m.pressed, 'fight.step')) c.step = true;
      this.fingerT = free && this.role === 'gladiator' && this.lesson == null && Rome.keys.has(m.down, 'fight.yield') ? this.fingerT + dt : 0; if (this.fingerT > R.yieldHold) this.world.giveUp(this.me);
      if (Rome.keys.has(m.pressed, 'fight.move')) c.skill = true;
      if (this.role === 'hunter') { if (m._hit('Digit1')) this._slot('spear'); if (m._hit('Digit2')) this._slot('javelin'); if (m._hit('Digit3')) this._slot('bow'); this.javT -= dt; if (this.slot === 'bow' && this.held && this.me.ammo.arrow > 0) this.draw = Math.min(R.bow.draw, this.draw + dt); }
      if (this.lesson != null && Rome.keys.has(m.pressed, 'skip')) this._lesson(LESSONS.length);
    }

    // ---- a frame -------------------------------------------------------------------------------------------------------
    frame(dt, run) {
      if (!this.world) return;
      if (run) this._run(dt);
      const me = this.me, hunting = this.role === 'hunter', w = this.world;
      this.view.calm = this.m.opts.calm; this.view.draw(w, me, run ? dt : 0, { look: { yaw: this.yaw, pitch: this.pitch }, alpha: clamp(this.acc / R.step, 0, 1), show: hunting && this.slot !== 'spear' ? this.slot : null, draw: this.draw / R.bow.draw });
      const slots = hunting ? [['spear', '1', 'Spear', ''], ['javelin', '2', 'Javelins', me.ammo.jav], ['bow', '3', 'Bow', me.ammo.arrow]].map(([s, k, n, q]) => (s === this.slot ? '<b>' : '<span>') + k + '  ' + n + (q === '' ? '' : ' × ' + q) + (s === this.slot ? '</b>' : '</span>')).join('<br>') : '';
      const left = this.beasts.filter((b) => b.alive).length, title = hunting ? this.waveName + ' · ' + left + (left === 1 ? ' beast' : ' beasts') + ' on the sand' : this.title;
      this.hud.draw({ me, foe: this.foe, title, slots, hidden: this.phase === 'over', tires: this.world.tires }, dt);
      if (hunting) {
        const masks = this.beasts.filter((b) => b.rising).map((b) => ({ x: b.x, y: b.y, r: b.r + 0.6 })); for (const o of this.arena.scenery) if (o.rise < 1) masks.push({ x: o.x, y: o.y, r: o.r + 0.3 });
        this.stage.setMasks(masks); this.stage._syncScenery();
      }
    }
    _run(dt) {
      const w = this.world, me = this.me; this.t += dt; this._keys(dt);
      if (this.phase === 'count') {
        const len = this.role === 'hunter' ? 3.5 : 2.6;
        if (this.t >= len) { this.phase = 'fight'; this.t = 0; this.hud.word(this.role === 'hunter' ? 'The hatches open' : 'Pugnate!', 1.4); this.m.audio.event('start', true); }
        for (const o of this.arena.scenery) o.rise = this.phase === 'count' ? Math.min(1, this.t / 2) : 1;
      }
      w.live = this.phase === 'fight' || (this.role === 'hunter' && this.phase === 'count');
      if (this.role === 'hunter' && this.phase === 'fight') for (const b of this.beasts) { if (b.away && this.t > b.outAt * 1.6) { b.away = false; b.rising = true; b.riseT = 0; this.m.audio.event('beast', true, b.type); } if (b.rising) { b.riseT += dt; b.sunk = Math.max(0, (1 - b.riseT / 1.1) * (b.h + 0.4)); if (b.riseT >= 1.1) { b.rising = false; b.sunk = 0; } } }
      this.acc = Math.min(this.acc + dt, R.step * 13); // a slow picture skips, it does not slow the fight down
      while (this.acc >= R.step) {
        this.acc -= R.step;
        for (const b of this.brains) if (!(b.of && (b.of.away || b.of.rising)) && this.phase !== 'over') b.step(R.step); else if (b.a) { const c = b.a.cmd; c.fwd = c.side = 0; c.block = c.attack = c.run = false; }
        if (this.referee) this._referee(R.step);
        w.step(R.step);
      }
      for (const e of w.take()) this._event(e);
      if (this.lesson != null) { // nobody is beaten in the warm-up, and the trainer's arm does not tire
        const L = LESSONS[this.lesson], f = this.foe; me.hp = Math.max(me.hp, 80); f.hp = Math.max(f.hp, 80); f.breath = Math.max(f.breath, 60); if (L.open) f.downT = 0.3;
        this.hud.say((typeof L.say === 'function' ? L.say(me) : L.say) + (L.n > 1 ? ' <span style="opacity:.7">' + this.lessonN + ' of ' + L.n + '</span>' : '')); this.lessonT = (this.lessonT || 0) + dt;
        if (L.full && this.lessonT > 3 && me.breath > me.full - 6) { this.lessonT = 0; this._lesson(this.lesson + 1); } else if (!L.full) this.lessonT = 0;
      } else this.hud.say(this._hint());
      if (this.phase === 'fight') {
        if (!me.alive || (this.foe && !this.foe.alive) || (this.foe && this.lesson == null && this.t > R.timeUp)) this._over();
        else if (this.role === 'hunter' && this.beasts.every((b) => !b.alive)) { this.brains = this.brains.filter((b) => !b.of); this.old = this.beasts; if (this.wave + 1 < R.waves.length) { for (const a of w.actors) if (a.team === 1 && a.alive) { a.hp = Math.min(a.max, a.hp + R.bound); a.breath = a.full; } this.hud.word('Your wounds are bound up', 2); } w.actors = w.actors.filter((a) => a.kind !== 'beast'); this._wave(); }
      } else if (this.phase === 'over') this._verdict();
      this.m.crowd.update(dt);
    }
    _hint() {
      const me = this.me; if (this.phase !== 'fight') return '';
      if (me.heldT > 0) return 'In the net! Press ' + key('Space') + ' again and again';
      if (this.fingerT > 0.1) return 'You raise a finger';
      if (me.net === 'gone' && this.world.shots.some((s) => s.kind === 'net' && s.by === me && s.down)) return 'Walk over your net to pick it up';
      return '';
    }
    _referee(dt) { // he keeps to the side of the pair, stands between them at the start, and steps in at the end
      const r = this.referee, a = this.me, b = this.foe, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, near = this.phase !== 'fight', s = y > 8 ? -1 : r.y < y - 1 && y > -8 ? -1 : 1, dx = x - r.x, dy = y + (near ? 1.5 : 4.5) * s - r.y, d = Math.hypot(dx, dy);
      r.staff = near ? 1 : 0; r.cmd.psi = Math.atan2(y - r.y, x - r.x); const k = d > 0.5 ? Math.min(1, d / 1.5) : 0, g = Math.atan2(dy, dx) - r.cmd.psi; r.cmd.fwd = Math.cos(g) * k; r.cmd.side = -Math.sin(g) * k; r.cmd.run = d > 4;
    }
    /** The end: the referee stops it. After a fight the crowd calls, and the editor decides about the one who lost. */
    _over() {
      const me = this.me, foe = this.foe, duel = this.role === 'gladiator'; this.phase = 'over'; this.t = 0; this.told = false; this.ruled = false; this.world.live = false; this.hud.say('');
      this.even = duel && me.alive && foe.alive; this.won = duel ? me.alive && !foe.alive : me.alive; this.m.audio.event('stop', true); this.m.crowd.cheer(0.5);
      if (duel) { const l = me.alive ? foe : me, w = this.world; this.spared = this.even || this.first || this.m.opts.rules !== 'authentic' || w.rng.next() < 0.2 + l.favour / 100; this.m.ui.banner(this.even ? 'Stantes missi' : this.won ? 'Your opponent raises a finger' : me.gaveUp ? 'You raise a finger' : 'You can fight no more', this.even ? 'Time is called, and both leave the sand standing' : 'The referee steps in', 2.6); }
      else this.m.ui.banner(this.won ? 'The last animal is down' : 'You are down', this.won ? '' : 'The harenarii carry you off', 2.8);
      this.m.audio.event(duel && !this.won && !this.even ? 'boo' : 'cheer', true);
    }
    _verdict() {
      const duel = this.role === 'gladiator' && !this.even;
      if (duel && !this.first && !this.ruled && this.t > 2.9) { this.ruled = true; this.m.audio.event(this.spared ? 'cheer' : 'boo', true); this.m.crowd.cheer(0.6); this.m.ui.banner(this.spared ? 'Missio' : 'Missio is refused', this.spared ? (this.won ? 'The crowd waves its cloaks, and the editor lets the loser go' : 'The crowd waves its cloaks, and the editor lets you go') : 'The crowd is silent, and the editor turns away', 3); }
      if (this.t > (duel && !this.first ? 6 : 3) && !this.told) { this.told = true; this.m.ui.banner('', '', 0.01); this.m._playOver(this); }
    }

    _event(e) {
      const me = this.me, au = this.m.audio, hud = this.hud, crowd = this.m.crowd, mine = e.who === me, byMe = e.by === me, close = !e.who || mine || byMe || me.dist(e.who) < 14;
      this.view.event(e, me, this.m.opts.calm); if (this.lesson != null) this._taught(e);
      hud.react(e, me);
      switch (e.type) {
        case 'swing': au.event('swing', close, !byMeWho(e, me)); break;
        case 'throw': au.event('swing', close, true); break;
        case 'hit':
          au.event(byMe || mine ? 'strike' : 'hit', close); crowd.bump(e.who.x, e.who.y, 0.1 + e.dmg / 160); if (e.beast) au.event('beast', close, e.by.type); else if (e.who.kind === 'beast') au.event('beast', close, e.who.type);
          break;
        case 'block': au.event(byMe || mine ? 'thud' : 'block', close); break;
        case 'turned': au.event('parry', close); crowd.bump(e.who.x, e.who.y, 0.2); break;
        case 'beaten': au.event('clang', close); break;
        case 'shoved': au.event('block', close); crowd.bump(e.who.x, e.who.y, 0.2); break;
        case 'glance': au.event('clang', close); break;
        case 'net': au.event('net', close); crowd.bump(e.who.x, e.who.y, 0.4); break;
        case 'picked': if (mine) au.event('swing', true, true); break;
        case 'crash': au.event('block', close); break;
        case 'fall': au.event('kill', close); crowd.bump(e.who.x, e.who.y, 0.5); if (e.who.kind === 'beast') { this.killed++; if (byMe) hud.word(e.who.name + ' down', 1.2); } break;
        default: break;
      }
    }
  }
  const byMeWho = (e, me) => e.who === me;
  K.Play = Play;
})(window.Rome);
