/**
 * One bout: ring-in, the referee, the fight, the stop, missio and the result. Owns the two fighters' AI (unless one is
 * the player's), resolves collisions and keeps the favour of the crowd. No three.js, no DOM.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules;

  /** The invented names, ludi and records of the fighters (grade D). */
  C.makeFighter = function (id, typeKey, rng, o) {
    o = o || {};
    const name = o.name || rng.pick(R.names);
    const f = new C.Fighter(id, typeKey, { name, ludus: o.ludus || rng.pick(R.ludi), team: o.team || 0, player: !!o.player });
    f.record = o.record || (Math.floor(rng.range(0, 14)) + ' wins');
    return f;
  };

  class Bout {
    /**
     * a, b: fighters; arena: ArenaGeom; opts { seed, rules: 'mercy' | 'authentic', difficulty, blunt (a tutorial bout), aiA, aiB (booleans, default: not player) }
     */
    constructor(a, b, arena, opts) {
      opts = opts || {};
      this.a = a; this.b = b; this.arena = arena; this.opts = opts;
      this.rng = new C.Rng(opts.seed || 1);
      this.events = []; this.log = [];
      this.ctx = { foes: [a, b], events: this.events, rng: this.rng, arena, dmgMul: opts.blunt ? 0.25 : 1 };      // a prolusio is fought with blunted weapons
      a.team = 1; b.team = 2;
      const d = opts.difficulty || 'fighter';
      this.ai = [];
      if (!a.player) this.ai.push(new C.FighterAI(a, { difficulty: opts.diffA || d, rng: this.rng }));
      if (!b.player) this.ai.push(new C.FighterAI(b, { difficulty: opts.diffB || d, rng: this.rng }));
      this.phase = 'ringin'; this.t = 0; this.total = 0; this.fightT = 0;
      this.result = null; this.favour = { a: 50, b: 50 };
      const g = arena.gates[0], m = 4.5;
      // they come in from the two gates and go to their marks
      a.x = arena.gates[1].x + 1.3; a.y = 0; a.psi = 0; b.x = g.x - 1.3; b.y = 0; b.psi = Math.PI;
      this.marks = [{ x: -m, y: 0 }, { x: m, y: 0 }];
      this.referee = { x: 0, y: 6, psi: 0, state: 'stand', staff: 0 };
      this.voice = 0;      // the spectator's own call: +15 for Mitte, -15 for Iugula
    }

    ai_for(f) { return this.ai.find((x) => x.f === f); }

    step(dt) {
      this.total += dt; this.t += dt;
      const a = this.a, b = this.b, ctx = this.ctx;
      a.mark(); b.mark();
      if (this.phase === 'ringin') {
        // walk to the marks, probatio armorum, trumpet
        for (const [f, m] of [[a, this.marks[0]], [b, this.marks[1]]]) {
          const dx = m.x - f.x, dy = m.y - f.y, d = Math.hypot(dx, dy), sp = Math.min(6, d / 0.1);
          if (d > 0.1) { f.vx = (dx / d) * sp; f.vy = (dy / d) * sp; f.psi = Math.atan2(dy, dx); } else { f.vx = f.vy = 0; f.psi = Math.atan2(-f.y + (f === a ? b.y : a.y), (f === a ? b.x : a.x) - f.x + (f === a ? 0 : 0)); }
          f.x += f.vx * dt; f.y += f.vy * dt;
          if (d <= 0.1) f.psi = Math.atan2(0, f === a ? 1 : -1);
        }
        this._referee(dt);
        if (this.t >= 3 && this.marks.every((m, i) => Math.hypot(m.x - (i ? b : a).x, m.y - (i ? b : a).y) < 0.3) && !this.arrivedAt) this.arrivedAt = this.t;
        if (this.arrivedAt && this.t >= this.arrivedAt + 3) { this.phase = 'fight'; this.t = 0; this.events.push({ type: 'trumpet', which: 'start' }); }
        return;
      }
      if (this.phase === 'fight') {
        this.fightT += dt;
        for (const ai of this.ai) if (!ai.off) ai.update(dt, ai.f === a ? b : a, ctx);
        a.step(dt, ctx); b.step(dt, ctx);
        C.separate(a, b);
        this.arena.clamp(a, a.r); this.arena.clamp(b, b.r);
        // a clinch pushes both apart
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 0.9) { const nx = (b.x - a.x) / (d || 1), ny = (b.y - a.y) / (d || 1), push = (0.9 - d) * 2 * dt * 3; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; this.arena.clamp(a, a.r); this.arena.clamp(b, b.r); }
        // favour: boldness is time within 2 m of the other while not on guard
        if (d < 2) { if (a.state !== 'guard') a.stats.bold += dt; if (b.state !== 'guard') b.stats.bold += dt; }
        this._referee(dt);
        this._checkEnd();
        return;
      }
      if (this.phase === 'stopped') {
        // the referee steps in; the pair stand off; the crowd calls, then the editor rules
        for (const f of [a, b]) { f.vx *= 0.8; f.vy *= 0.8; f.x += f.vx * dt; f.y += f.vy * dt; f.cmd.mx = f.cmd.my = 0; f.step(dt, { foes: [], events: this.events, rng: this.rng, arena: this.arena }); this.arena.clamp(f, f.r); }
        this._referee(dt);
        if (this.t >= 3.5) this._rule();
        return;
      }
      if (this.phase === 'ruled') {
        for (const f of [a, b]) { f.step(dt, { foes: [], events: this.events, rng: this.rng, arena: this.arena }); }
        if (this.t >= 3) { this.phase = 'done'; this.t = 0; }
      }
    }

    _referee(dt) {
      // the summa rudis keeps six metres back, moving round the pair; steps in to stop it
      const rf = this.referee, a = this.a, b = this.b;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      let tx = cx - Math.sin(0) * 0, ty = cy + 6.5;
      if (this.phase === 'stopped' || this.phase === 'ruled') { tx = cx; ty = cy + 1.8; }
      const k = Math.min(1, dt * 1.8);
      rf.x += (tx - rf.x) * k; rf.y += (ty - rf.y) * k;
      if (rf.y > this.arena.b - 2) rf.y = this.arena.b - 2;
      rf.psi = Math.atan2(cy - rf.y, cx - rf.x);
      rf.staff = this.phase === 'stopped' ? Math.min(1, rf.staff + dt * 3) : Math.max(0, rf.staff - dt * 2);
    }

    _checkEnd() {
      const a = this.a, b = this.b;
      let loser = null, how = '';
      for (const f of [a, b]) {
        if (f.yielded) { loser = f; how = 'yield'; }
        else if (f.vitality <= 0) { loser = f; how = 'wounds'; }
        else if (f.pinned || (f.state === 'down' && f.t >= R.knockdown.time)) { loser = f; how = 'down'; }
      }
      if (!loser && this.fightT >= R.boutMax) { this._stop(null, 'time'); return; }
      if (loser) this._stop(loser, how);
    }

    _stop(loser, how) {
      this.phase = 'stopped'; this.t = 0; this.loser = loser; this.how = how;
      this.winner = loser ? (loser === this.a ? this.b : this.a) : null;
      this.favour.a = this._favour(this.a, this.b); this.favour.b = this._favour(this.b, this.a);
      this.events.push({ type: 'stopped', loser, winner: this.winner, how });
      this.events.push({ type: 'trumpet', which: 'stop' });
      for (const f of [this.a, this.b]) { f.cmd.guard = false; f.cmd.attackHeld = false; }
    }

    /** Favour 0..100 from five counted things: clean hits, parries, boldness, attack against hiding, wounds taken fighting on. */
    _favour(f, other) {
      const s = f.stats, atk = s.atk, def = s.def;
      const v = 38 + 5 * s.clean + 7 * s.parries + 0.55 * s.bold + 14 * (atk / (atk + def + 1) - 0.5) + Math.min(10, 2 * s.hurt);
      return Math.max(0, Math.min(100, v));
    }

    _rule() {
      const L = this.loser, W = this.winner;
      let missio = true, text;
      if (!L) { this.draw = true; text = 'Stantes missi: both are sent off standing'; }
      else {
        const fav = Math.max(0, Math.min(100, this._favour(L, W) + (this.voice || 0))), crowd = fav; this.callMitte = crowd; this.callIugula = 100 - crowd;
        // the crowd advised, the editor decided
        const pExec = Math.max(0, (45 - fav) / 90);
        if (this.opts.rules === 'authentic') missio = this.rng.next() >= pExec * 1.4 || this.how === 'yield' && fav > 30;
        else missio = true;
        text = missio ? (fav > 55 ? 'Mitte! The crowd calls for mercy; the editor lets him go' : 'The editor grants missio') : 'Iugula! The editor refuses missio';
        if (this.opts.rules !== 'authentic' && fav < 25) text = 'The crowd howls for blood, but the editor grants missio and a draw';
      }
      this.result = { winner: W, loser: L, how: this.how, missio, text, favour: { a: this.favour.a, b: this.favour.b }, time: this.fightT };
      this.phase = 'ruled'; this.t = 0;
      this.events.push({ type: 'missio', result: this.result });
    }

    get done() { return this.phase === 'done'; }
    takeEvents() { const e = this.events.slice(); this.events.length = 0; return e; }
  }
  C.Bout = Bout;
})(window.Rome);
