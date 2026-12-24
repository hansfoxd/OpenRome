/**
 * The controller of the dice mode: the choice of game, whose turn it is, input, purse and frame.
 *
 * It runs inside the main game's page, on its renderer and frame loop, and is kept apart in the same three ways as the other modes:
 * (1) it is loaded on demand (src/ui/dice-gate.js) and only `Rome.dice` is added to the page; (2) while it runs it takes the keyboard and
 * the clicks in the capture phase, so the city's own keys never see a press, and it switches off the city systems that would fight over
 * the view (Camera, Crosshair, Markers), putting them back on leaving; (3) its only door into the city is `factories.crowdField` (one
 * Renderable) and a few calls (`plan.get`, `terrain.heightAt`, the popina's interior data, and the places at the table in
 * `Rome.bathers.houses`, which it keeps free and gives back). One mode serves every popina: `enter(game, id)` says which.
 *
 * The rules (sim/) decide; the mode shows their events one after another and asks for the next move when the table is still.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const R = C.rules;
  const SWITCH_OFF = ['Camera', 'Crosshair', 'Markers'];
  const LISTEN = [['keydown', '_kd'], ['keyup', '_ku'], ['mousedown', '_md'], ['mouseup', '_mu'], ['mousemove', '_mm'], ['click', '_cl'], ['contextmenu', '_cm']];
  const HOLD = { settled: false }; // who has the places at the table while one plays (world/bathers.js)
  const remembered = { game: 'tali', stake: 'as', size: 'short', rival: null };
  const pick = (a) => a[Math.floor(Math.random() * a.length)], esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  class Mode {
    constructor(game, id) { this.game = game; this.recordId = id; this.state = 'new'; this.saved = []; this.timers = []; this.opts = remembered; this.rounds = 0; this.shaking = false; this.hold = 0; this.since = 1; this.wait = null; }

    enter() {
      const g = this.game, rec = g.plan.get('landmarks', this.recordId), raw = rec && Rome.data.get('interior/' + rec.modelId);
      if (!rec || !raw || !raw.people) throw new Error('the room of this popina is not there yet. Step inside and try again.');
      this.rec = rec; this.house = R.houses[rec.modelId] || R.houses.K49_popina_a; if (!this.house.folk.some((f) => f.id === this.opts.rival)) this.opts.rival = this.house.folk[0].id;
      this.career = this._load(); this.ui = new C.Ui(); this.table = new C.Table(g, rec, this.house); this.audio = new C.DiceAudio(g); this.table.onSound = (k, v) => this.audio.play(k, v);
      this._listen(); g.input.release(); if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.add('dice-mode');
      for (const s of g.world.systems) if (SWITCH_OFF.includes(s.name)) { this.saved.push([s, s.enabled]); s.enabled = false; }
      this.system = { name: 'Dice', order: 690, update: (dt) => this.update(dt) }; g.world.addSystem(this.system);
      this._seats(true); this.audio.start(); this._menu();
    }
    leave() {
      const g = this.game; this.state = 'left'; for (const [n, f] of LISTEN) window.removeEventListener(n, this[f], true);
      g.world.systems.splice(g.world.systems.indexOf(this.system), 1); for (const [s, was] of this.saved) { if (was === undefined) delete s.enabled; else s.enabled = was; }
      document.body.classList.remove('dice-mode'); this._seats(false); this.audio.stop(); this.table.dispose(); this.ui.destroy(); g.input.release(); C.active = null;
    }
    /** A game is on: leaving takes a second press (ui/gamesgate.js). */
    get inPlay() { return this.state === 'play' && !!this.g && !this.g.over; }
    /** Stands still for the panel of P (ui/soundpanel.js); gives back what goes on again. */
    standStill() { this._pause(); return () => { if (this.state === 'paused') this._resume(); }; }

    /** Keeps the places at this table free of the city's guests, or gives them back. */
    _seats(keep) {
      const h = Rome.bathers && Rome.bathers.houses.get(this.rec.id), c = this.table.centre; if (!h) return;
      for (const s of h.spots) {
        if (s.talk !== 'dice' || Math.hypot(s.p[0] - c[0], s.p[2] - c[2]) > 1.7) continue;
        if (!keep) { if (s.by === HOLD) s.by = null; continue; }
        if (s.by === HOLD) continue; const v = s.by; s.by = HOLD; if (!v) continue;
        if (v.talk) Rome.bathtalk.stop(h, Rome.clock.t); this.game.crowd.dropChunk(v.key); h.people = h.people.filter((p) => p !== v);
      }
    }

    // ---- input -----------------------------------------------------------------------------------------------------------
    _listen() {
      const card = () => this.state !== 'play', inUi = (e) => this.ui.root.contains(e.target) || !!(e.target.closest && e.target.closest('#soundpanel'));
      this._kd = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'F5' || e.code === 'F11' || e.code === 'F12') return;
        if (card() && (e.code === 'Tab' || e.code === 'Enter' || e.code === 'Space')) { e.stopImmediatePropagation(); return; } // the buttons of a card by keyboard
        e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this._key(e.code);
      };
      this._ku = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; e.stopImmediatePropagation(); if (e.code === 'Space') this._release(); };
      this._md = (e) => { if (inUi(e)) { e.stopImmediatePropagation(); return; } e.preventDefault(); e.stopImmediatePropagation(); if (e.button === 0 && this.state === 'play') { if (this.wait === 'move') this._click(e.clientX, e.clientY); else this._press(); } };
      this._mu = (e) => { if (e.button === 0) this._release(); if (!inUi(e)) e.stopImmediatePropagation(); };
      this._mm = (e) => { if (inUi(e)) return; e.stopImmediatePropagation(); if (this.wait === 'move') document.body.style.cursor = this._target(this.table.pick(e.clientX, e.clientY)) ? 'pointer' : ''; };
      this._cl = (e) => { if (!inUi(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }; // or the city would catch the mouse
      this._cm = (e) => e.preventDefault();
      for (const [n, f] of LISTEN) window.addEventListener(n, this[f], true);
    }
    _key(code) {
      if (code === 'Escape') { if (this.state === 'play') this._pause(); else if (this.state === 'paused') this._resume(); else if (this.state === 'menu') this.leave(); return; }
      if (this.state !== 'play') return;
      if (code === 'KeyV') { this.look = !this.look; this._view(); return; }
      if (this.wait === 'throw') { if (code === 'Space') this._press(); else if (code === 'KeyD' && this.g.options().includes('double')) this._act('double'); }
      else if (this.wait === 'answer') { if (code === 'KeyM' || code === 'Enter') this._act('match'); else if (code === 'KeyY') this._act('yield'); }
      else if (this.wait === 'move') {
        if (code === 'KeyU') this._undo();
        else if (code === 'ArrowRight' || code === 'ArrowLeft' || code === 'KeyD' || code === 'KeyA') { const l = this.g.legal().sort((a, b) => a.from - b.from || a.to - b.to), d = code === 'ArrowRight' || code === 'KeyD' ? 1 : -1; this.sel = this.sel == null || !l[this.sel] ? (d > 0 ? 0 : l.length - 1) : (this.sel + d + l.length) % l.length; const m = l[this.sel]; this.from = m.from; this.aim = m; this._marks(); }
        else if ((code === 'Enter' || code === 'Space') && this.aim) this._act('move', this.aim);
      }
    }
    _press() { if (this.wait !== 'throw' || this.shaking) return; this.shaking = true; this.hold = 0; this.let = false; this.table.shake(0); if (!this._lines) { this.table.view = 'dice'; } this.ui.faces(null); }
    _release() { if (this.shaking) this.let = true; }

    // ---- screens -----------------------------------------------------------------------------------------------------------
    _load() { let c = { purse: R.purse, debt: 0, played: 0, won: 0 }; try { c = Object.assign(c, JSON.parse(localStorage.getItem(R.career) || '{}')); } catch (e) { /* storage blocked */ } return c; }
    _save() { try { localStorage.setItem(R.career, JSON.stringify(this.career)); } catch (e) { /* storage blocked */ } }
    get _lines() { return this.opts.game === 'lines'; }
    _folk() { const F = this.house.folk; if (!this._lines) return [null, F[0], F[1], F[2]]; const r = F.find((f) => f.id === this.opts.rival), o = F.filter((f) => f !== r); return [null, o[0], r, o[1]]; } // the other two look on
    _still() { this.timers.length = 0; this.wait = null; this.shaking = false; document.body.style.cursor = ''; }
    _menu() {
      this._still(); this.g = null; this.state = 'menu'; this.table.view = 'menu'; this.table.lay(this.opts.game, this._folk());
      this.ui.menu(this.opts, this.rec.name, this.house, this.career, { start: () => this._start(), leave: () => this.leave(), look: () => this.table.lay(this.opts.game, this._folk()) });
    }
    _pause() { this.state = 'paused'; this._release(); this.ui.pause(this.opts.game, this.house, { resume: () => this._resume(), menu: () => this._menu(), leave: () => this.leave() }); }
    _resume() { this.ui.hideCard(); this.state = 'play'; }
    _start() {
      const o = this.opts, def = R.games[o.game], unit = R.stakes[o.stake].unit, rng = new C.Rng((Date.now() ^ 0x5bd1e995) >>> 0), first = this.rounds++ % def.seats;
      this._still(); this.ui.hideCard(); this.unit = unit; this.look = false; this.folk = this._folk(); this.table.lay(o.game, this.folk);
      this.g = o.game === 'tali' ? new C.Tali({ n: 4, stake: unit * def.ante, rng, first }) : o.game === 'tesserae' ? new C.Tesserae({ n: 4, stake: unit * def.ante, rng, first }) : new C.Lines({ size: R.sizes[o.size].n, stake: unit * def.ante, rng, first });
      this.state = 'play'; this.sums = [0, 0, 0, 0]; this.seen = { pot: 0, level: 1, who: -1, out: [] }; // what the table has shown so far: the rules are ahead of the dice
      this.thrown = null; this.ui.begin([null, ...this.folk.slice(1).map((f) => f.name)]); if (this._lines) this.table.setPieces(this.g.pos, true);
      this._view(); this._play(this.g.open(), () => this._next());
    }
    /** Player i of the rules sits here. */
    _seat(i) { return this._lines ? (i ? 2 : 0) : i; }
    _view() { this.table.view = this._lines ? (this.look ? 'sit' : 'lines') : this.look ? 'dice' : 'sit'; }
    after(secs, f) { this.timers.push({ t: secs, f }); }

    // ---- the purse ------------------------------------------------------------------------------------------------------------
    _pays(sum) {
      const c = this.career; while (c.purse < sum) { c.purse += R.loan; c.debt += R.loan; this.ui.note('The keeper lends you ' + C.money(R.loan) + '. It goes on the wall.', 3); }
      c.purse -= sum; this._save();
    }
    _gets(sum) { const c = this.career; c.purse += sum; if (c.debt && c.purse >= c.debt + R.purse) { c.purse -= c.debt; this.ui.note('You pay the keeper back his ' + C.money(c.debt) + '.', 3); c.debt = 0; } this._save(); }

    // ---- play --------------------------------------------------------------------------------------------------------------------
    /** Shows a list of events, one after another, then calls `then`. */
    _play(events, then) {
      const list = events.slice(), step = () => { const e = list.shift(); if (!e) { then(); return; } this._show(e, step); };
      step();
    }
    _say(i, key, chance) { const n = this._seat(i); if (n && Math.random() < (chance == null ? 1 : chance)) this.ui.say(n, pick(R.says[key])); }
    _show(e, next) {
      const n = this._seat(e.who), me = e.who === 0, T = this.table, U = this.ui, name = me ? 'You' : this.folk[n].name;
      if (e.type === 'throw') {
        T.watch(null); U.faces(null);
        T.cast(n, e.faces, () => {
          this.thrown = e.faces; if (e.dogs && !e.bones) this.seen.out[e.who] = true; if (e.sum) this.sums[e.who] = e.sum;
          const text = e.venus ? 'Venus!' : e.bones && e.dogs ? 'Four Dogs' : e.bones ? (e.bad ? name + (me ? ' pay ' : ' pays ') + e.bad * this.g.stake : 'nothing to pay') : e.six ? 'Ter sex!' : e.dogs ? 'Three Dogs' : e.sum ? name + ': ' + e.sum : '';
          U.faces(e.faces.map((v) => ({ v, bad: e.bones && (v === 1 || v === 6) && !e.venus })), esc(text), e.bones);
          if (e.venus) { U.note(me ? 'Venus! The pot is yours.' : name + ' throws the Venus', 2.6); this._say(e.who, 'venus'); } else if (e.six) { U.note('Three sixes!', 2.4); this._say(e.who, 'six'); } else if (e.dogs) { U.note(e.bones ? 'Four Dogs' : 'Three Dogs', 2); this._say(e.who, e.bones ? 'pay' : 'dogs'); } else if (e.bones) this._say(e.who, e.bad > 1 ? 'pay' : 'free', e.bad > 1 ? 0.45 : e.bad ? 0 : 0.12);
          this.after(me ? 0.7 : 0.45, () => { if (!this._lines) this._view(); next(); });
        });
        return;
      }
      if (e.type === 'pay') { this.seen.pot += e.sum; if (me) this._pays(e.sum); T.pay(n, Math.max(1, Math.min(12, Math.round(e.sum / this.unit)))); this.after(e.why === 'ante' ? 0.12 : 0.55, next); return; }
      if (e.type === 'win') {
        this.seen.pot = 0; if (me) this._gets(e.sum); T.take(n); this.audio.play(me ? 'win' : 'lose'); T.watch(n);
        if (e.how === 'alone') U.note(me ? 'All the others give up' : 'Everyone else gives up', 2); else if (e.how === 'highest') U.note(me ? 'Yours is the highest throw' : name + ' has the highest throw', 2.2); else if (e.how === 'out') { U.note(me ? 'Exsi! You are out' : name + ' is out', 2.6); this._say(e.who, 'win'); }
        if (e.how === 'highest' || e.how === 'alone') this._say(e.who, 'win', 0.6); this.after(2.1, next); return;
      }
      if (e.type === 'double') { this.seen.level = e.level; U.note((me ? 'You double' : name + ' doubles') + ': the stake is ' + C.money(this.g.stake * e.level), 2); this._say(e.who, 'double'); T.watch(me ? 0 : n); this.after(0.9, next); return; }
      if (e.type === 'match' || e.type === 'yield') { if (e.type === 'yield') this.seen.out[e.who] = true; this._say(e.who, e.type, 0.8); this.after(0.5, next); return; }
      if (e.type === 'tie') { this.sums = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) this.seen.out[i] = !e.among.includes(i); U.note('A tie at ' + e.sum + ': ' + e.among.map((i) => (i ? this.folk[i].name : 'you')).join(' and ') + ' throw again', 2.6); this.after(1.6, next); return; }
      if (e.type === 'move') { T.setPieces(this.g.pos); if (e.hit) { U.note(me ? 'You send a piece back' : name + ' sends your piece back', 1.6); if (me) this._say(1, 'hurt', 0.7); else this._say(1, 'hit', 0.7); } this._left(); this.after(me ? 0.3 : 0.75, next); return; }
      if (e.type === 'stuck') { U.note((me ? 'You have' : name + ' has') + ' no move for ' + e.dice.join(' and '), 1.8); this.after(1.3, next); return; }
      next();
    }
    _left() { if (!this.thrown) return; const rest = this.g.dice.slice(); this.table.showLeft(this.thrown, rest); this.ui.faces(this.thrown.map((v) => { const k = rest.indexOf(v); if (k >= 0) rest.splice(k, 1); return { v, used: k < 0 }; })); }

    /** Asks whoever's turn it is. */
    _next() {
      const g = this.g, U = this.ui; this.wait = null; this.from = this.aim = this.sel = null; this.table.mark([]); U.actions([]);
      if (g.over) { this._finish(); return; }
      const opts = g.options(), i = (this.seen.who = g.who), n = this._seat(i);
      if (i !== 0) { this._other(i, n, opts); return; }
      this.table.watch(Math.random() < 0.5 ? 0 : null);
      if (opts.includes('match')) {
        const cost = (g.stake * g.level) / 2; this.wait = 'answer';
        U.actions([['match', 'Match: ' + C.money(cost) + ' <small>(M)</small>', () => this._act('match'), true], ['yield', 'Give up <small>(Y)</small>', () => this._act('yield')]], 'Your chance to win: about ' + Math.round(g.chance(0) * 100) + ' in 100');
      } else if (opts.includes('throw')) {
        this.wait = 'throw'; const acts = [['throw', 'Hold to shake, let go to throw <small>(Space)</small>', () => this._press(), true]];
        if (opts.includes('double')) acts.push(['double', 'Double the stake <small>(D)</small>', () => this._act('double')]);
        U.actions(acts, opts.includes('double') ? 'Your chance to win: about ' + Math.round(g.chance(0) * 100) + ' in 100' : ''); if (Math.random() < 0.15) this._say(this._lines ? 1 : 1 + Math.floor(Math.random() * 3), 'taunt');
      } else { this.wait = 'move'; const froms = new Set(g.legal().map((m) => m.from)); if (froms.size === 1) this.from = [...froms][0]; this._marks(); this._moveBar(); }
    }
    _moveBar() { const g = this.g, moved = g.start && g.start.dice.length !== g.dice.length; this.ui.actions(moved ? [['undo', 'Take the turn back <small>(U)</small>', () => this._undo()]] : [], this.from == null ? 'Click a piece with a ring' : 'Click where it goes'); }
    _other(i, n, opts) {
      const g = this.g, f = this.folk[n], T = this.table; T.watch(null);
      if (opts.includes('move')) {
        const plan = g.plan(f.skill), step = () => { const m = plan.shift(), s = T.sitters[n]; if (!m || g.over || g.who !== i) { this._next(); return; } const v = T.spot(1, m.to, 0).clone(); T.group.localToWorld(v); s.group.worldToLocal(v); s.hand(-1, v.x, v.y + 0.07, v.z - 0.04); s.leanTo = 0.42; this._play(g.act('move', m), () => { if (!plan.length) { s.hand(-1); s.leanTo = 0.2; } step(); }); };
        this.after(0.6 + Math.random() * 0.5, step); return;
      }
      const what = g.decide ? g.decide(f.bold) : 'throw';
      if (what !== 'throw') { this.after(0.6 + Math.random() * 0.7, () => this._act(what)); return; }
      this.after(0.25, () => { T.shake(n); this.ui.faces(null); this.after(0.55 + Math.random() * 0.45, () => this._act('throw')); });
    }
    _act(what, m) { this.wait = null; this.ui.actions([]); this.table.mark([]); document.body.style.cursor = ''; const events = this.g.act(what, m); this.from = this.aim = this.sel = null; this._play(events, () => this._next()); }

    // ---- the board game: choosing a piece and a letter -----------------------------------------------------------------------------
    /** What a click on letter p would do: 'to', 'from' or null. */
    _target(p) { if (p < 0 || this.wait !== 'move') return null; const l = this.g.legal(); return this.from != null && l.some((m) => m.from === this.from && m.to === p) ? 'to' : l.some((m) => m.from === p) ? 'from' : null; }
    _click(x, y) {
      const p = this.table.pick(x, y), t = this._target(p); if (!t) { this.from = this.aim = null; this._marks(); this._moveBar(); return; }
      if (t === 'to') { const m = this.g.legal().filter((q) => q.from === this.from && q.to === p).sort((a, b) => a.die - b.die)[0]; this._act('move', m); return; }
      this.from = p; this.aim = null; this.sel = null; this._marks(); this._moveBar();
    }
    _marks() {
      const l = this.g.legal(), top = (p) => Math.max(0, this.g.pos[0].filter((q) => q === p).length - 1), list = [], seen = new Set();
      if (this.from == null) { for (const m of l) if (!seen.has(m.from)) { seen.add(m.from); list.push({ w: 0, p: m.from, k: top(m.from) }); } }
      else { list.push({ w: 0, p: this.from, k: top(this.from), strong: true }); for (const m of l) if (m.from === this.from && !seen.has(m.to)) { seen.add(m.to); list.push({ w: 0, p: m.to, k: m.to === C.lines.OFF ? this.g.off(0) : this.g.pos[0].filter((q) => q === m.to).length || null, strong: !!this.aim && this.aim.to === m.to }); } }
      this.table.mark(list);
    }
    _undo() { if (!this.g.undo()) return; this.from = this.aim = this.sel = null; this.table.setPieces(this.g.pos); this._left(); this._marks(); this._moveBar(); }

    _finish() {
      const g = this.g, c = this.career, won = g.winner === 0; c.played++; if (won) c.won++; this._save(); this._still(); this.state = 'results'; this.table.watch(0); this.table.view = 'sit';
      const name = won ? '' : this.folk[this._seat(g.winner)].name, title = won ? 'You win' : name + ' wins', rows = g.net.map((v, i) => '<tr><td>' + (i ? esc(this.folk[this._seat(i)].name) : 'You') + '</td><td>' + (v > 0 ? '+' : '') + C.money(v) + '</td></tr>').join('');
      if (!won) this._say(g.winner, 'win', 0.5); else if (Math.random() < 0.7) this._say(this._lines ? 1 : 1 + Math.floor(Math.random() * 3), 'lose');
      this.ui.results(title, '<table>' + rows + '</table><p>Your purse: ' + C.money(c.purse) + (c.debt ? '. You owe the keeper ' + C.money(c.debt) : '') + '.</p>', { again: () => this._start(), menu: () => this._menu(), leave: () => this.leave() });
    }

    _hud() {
      const g = this.g, def = R.games[this.opts.game], U = this.ui, c = this.career, S = this.seen; if (!g) return;
      U.title('<b>' + def.name + '</b>' + (this.state === 'results' ? '' : '<br>In the pot: ' + C.money(S.pot) + (S.level > 1 ? '<br>Stake doubled to ' + C.money(g.stake * S.level) : '')) + (this._lines && this.state !== 'results' ? '<br>Pieces off: you ' + g.off(0) + ', ' + esc(this.folk[2].name) + ' ' + g.off(1) + ' of ' + g.size + '<br>' + (S.who === 0 ? 'Your turn' : esc(this.folk[2].name) + '\u2019s turn') : ''));
      U.purse('Your purse<br><b>' + C.money(c.purse) + '</b>' + (c.debt ? '<br>owed: ' + C.money(c.debt) : '') + (this.sums[0] ? '<br>Your throw: ' + this.sums[0] : ''));
      for (let n = 1; n < 4; n++) {
        const i = this._lines ? (n === 2 ? 1 : -1) : n, f = this.folk[n]; if (!f) continue;
        U.state(n, i < 0 ? 'looks on' : this._lines ? 'plays the dark pieces' : S.out[i] ? 'out' : this.sums[i] ? 'threw ' + this.sums[i] : f.trade, S.who === i && this.state !== 'results', !!S.out[i]); U.place(n, this.table.headOf(n));
      }
    }
    update(dt) {
      dt = Math.min(dt, 0.1); const g = this.game; g.input.down.clear(); g.input.pressed.clear(); g.input.lookX = g.input.lookY = 0; const run = this.state !== 'paused';
      if ((this.since += dt) > 0.5) { this.since = 0; this._seats(true); }
      this.ui.tick(run ? dt : 0);
      if (run) for (const t of this.timers.slice()) if ((t.t -= dt) <= 0) { const k = this.timers.indexOf(t); if (k < 0) continue; this.timers.splice(k, 1); t.f(); if (this.state === 'left') return; }
      if (run && this.shaking) { this.hold += dt; if (this.let && this.hold > 0.3) { this.shaking = this.let = false; this._act('throw'); } }
      this.table.update(run ? dt : 0); this.audio.update(dt, run && !!this.table.hand && !this.table.hand.throwing); this._hud();
    }
  }

  C.active = null;
  const enter = function (game, id) { if (C.active) return C.active; const m = new Mode(game, id); C.active = m; try { m.enter(); } catch (e) { try { m.leave(); } catch (x) { C.active = null; } throw e; } return m; };
  /** The mode as the door of one popina sees it (ui/gamesgate.js): running only while it runs in that house. */
  C.at = (id) => ({ enter: (game) => enter(game, id), get active() { return C.active && C.active.recordId === id ? C.active : null; } });
})(window.Rome);
