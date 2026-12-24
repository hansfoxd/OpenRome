/**
 * The opponent AI: it runs the same body, timings and stamina as the player and sees the player only after a reaction
 * delay (so a feint can work). It decides ten times a second, in one of four styles (wall, rusher, counter, fencer).
 * Between blows it stands covered on one line, which can be read and struck round; it answers a blow it has stopped, covers up
 * after one it has taken, and learns which line the other favours. Its own blows take longer to wind up than the player's
 * (`tell`), and a skilled one changes line halfway through.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules;
  const DEFAULT_STYLE = { murmillo: ['wall', 'counter'], thraex: ['rusher', 'counter'], retiarius: ['fencer'], secutor: ['wall', 'rusher'], hoplomachus: ['fencer', 'counter'], venator: ['fencer'] };

  const other = (l) => (l === 'high' ? 'low' : 'high');

  class FighterAI {
    constructor(f, o) {
      this.f = f; o = o || {};
      const d = R.difficulty[o.difficulty || 'fighter'];
      for (const k of ['skill', 'aggr', 'react', 'noise', 'tell', 'guard', 'feint', 'learn']) this[k] = o[k] != null ? o[k] : d[k];
      f.tell = this.tell;
      this.rng = o.rng;
      this.style = o.style || this.rng.pick(DEFAULT_STYLE[f.typeKey] || ['counter']);
      this.hist = []; this.acc = 0; this.heldFor = 0; this.strafe = this.rng.chance(0.5) ? 1 : -1; this.strafeT = 0; this.cover = false; this.guardUntil = 0;
      this.nerve = 0.25 + 0.5 * this.skill;
      this.habit = { high: 0, low: 0 }; this.blows = [];      // what the other has been doing: the lines of the last blows, and when
      this.posture = false; this.postureT = 0; this.parryAt = 0; this.switchAt = 0; this.riseAt = 0;
      this.drill = null;      // set by the training bout: { line, every } strikes that line only; 'still' only guards
    }

    /** Keeps the last half second of the opponent's state to look back on, and counts their habits. */
    observe(foe) {
      const h = this.hist, last = h[h.length - 1];
      h.push({ x: foe.x, y: foe.y, psi: foe.psi, state: foe.state, line: foe.line, kind: foe.act ? foe.act.kind : '', remain: foe.act ? Math.max(0, (foe.state === 'windup' ? foe.act.wind : foe.state === 'active' ? foe.act.act : foe.act.rec || 0) - foe.t) : 0, heavy: !!(foe.act && foe.act.heavy) });
      if (h.length > 80) h.shift();
      if (foe.state === 'active' && last && last.state !== 'active' && foe.act && foe.act.kind !== 'bash' && foe.act.kind !== 'net') {
        this.habit.high *= 0.8; this.habit.low *= 0.8; this.habit[foe.line || 'high']++;
        this.blows.push(this.f.age); if (this.blows.length > 6) this.blows.shift();
      }
    }
    past(foe, secs) { const i = this.hist.length - 1 - Math.round(secs / R.step); return this.hist[Math.max(0, i)] || null; }
    /** The line the next blow is likeliest to take, as far as this fighter trusts the habit. */
    predict() {
      const n = this.habit.high + this.habit.low, bias = n > 0 ? this.habit.high / n - 0.5 : 0;
      return this.rng.chance(0.5 + bias * Math.min(1, n / 2) * this.learn) ? 'high' : 'low';
    }
    /** How hard the other is pressing: 0 to 1 from the blows of the last four seconds. */
    pressed() { const t = this.f.age - 4; let n = 0; for (const b of this.blows) if (b > t) n++; return Math.min(1, n / 4); }

    update(dt, foe, ctx) {
      const f = this.f, cmd = f.cmd;
      this.observe(foe);
      if (f.state === 'down') {      // gather, then roll away from the other and stand
        cmd.guard = false; cmd.mx = this.strafe; cmd.my = -0.6;
        if (f.t < dt * 1.5) this.riseAt = R.knockdown.riseAfter + (1 - this.skill) * 0.9 + this.rng.range(0, 0.9);
        if (f.t >= this.riseAt) f.press('dodge');
        return;
      }
      if (this.heldFor > 0) { this.heldFor -= dt; if (this.heldFor <= 0) cmd.attackHeld = false; }
      cmd.faceTo = Math.atan2(foe.y - f.y, foe.x - f.x);      // keep the face on the opponent (a little slower than the player's mouse)
      if (this.switchAt && f.state === 'windup' && f.t >= this.switchAt) { cmd.line = other(cmd.line); this.switchAt = 0; }      // the false line gives way to the true one
      if (this.parryAt && f.age >= this.parryAt) { this.parryAt = 0; if (f.state === 'idle') { cmd.steady = false; cmd.guard = true; this.guardUntil = f.age + 0.3; } }
      this.acc += dt;
      if (this.acc < 1 / R.aiRate) return;
      this.acc -= 1 / R.aiRate;
      this.decide(foe, ctx);
    }

    decide(foe, ctx) {
      const f = this.f, cmd = f.cmd, rng = this.rng, w = f.weapon, fw = foe.weapon;
      const s = this.past(foe, this.react) || { x: foe.x, y: foe.y, state: foe.state, kind: '', remain: 0, heavy: false, line: foe.line };
      const d = Math.hypot(s.x - f.x, s.y - f.y) - f.r - foe.r;
      const myReach = w.reach, foeReach = fw.reach, hasShield = f.type.shield !== 'none';
      if (f.state === 'windup' || f.state === 'active') { cmd.mx = 0; cmd.my = 0; return; }       // committed: no feints by accident
      const guarding = f.age < this.guardUntil;
      cmd.run = false; cmd.mx = 0; cmd.my = 0; cmd.steady = true;
      if (this.drill) { this._drill(foe, d); return; }
      if (foe.state === 'down') {      // press the fallen man before he stands
        cmd.guard = false;
        if (foe.vitality > 0 && !foe.pinned) { cmd.my = d > myReach * 0.7 ? 1 : 0; cmd.run = d > myReach + 1; cmd.line = 'low'; if (d < myReach - 0.1 && rng.chance(0.2 + 0.6 * this.skill)) f.press('attack'); }
        return;
      }
      if (f.state === 'stagger' || f.state === 'rise') { cmd.guard = rng.chance(this.guard); cmd.line = this.predict(); this.guardUntil = f.age + 0.35; return; }      // cover up after a blow
      if (f.tangled > 0) { cmd.guard = d < foeReach + 0.8; cmd.my = -1; if (rng.chance(0.3 + 0.5 * this.skill)) f.press('dodge'); return; }
      if (!guarding) cmd.guard = false;
      if (rng.chance(this.noise * 0.3)) { cmd.mx = this.strafe; return; }      // a lapse of attention
      if (s.state === 'windup' || s.state === 'active' || f.state === 'windup') this.bored = 0; else this.bored = (this.bored || 0) + 0.1;
      const foeAttack = (s.state === 'windup' || s.state === 'active') && s.kind !== 'dodge' && s.kind !== 'swap';
      const threat = foeAttack && d <= foeReach + 1.0 && s.kind !== 'net';
      const foeOpen = (s.state === 'recover' && s.remain - this.react > 0.08) || (s.state === 'stagger' && foe.state === 'stagger') || foe.tangled > 0;      // open for long enough to use it
      if (f.vitality < 14 && rng.chance(0.06 * (1 - this.nerve))) cmd.yield = true;
      // a blow stopped or turned: answer at once
      if ((f.counterT > 0 || f.riposteT > 0) && d < myReach + 0.1 && f.stamina > 12 && rng.chance(0.35 + 0.6 * this.skill)) { this.attack(foe, false); return; }
      // the net flying: step aside
      if (foeAttack && s.kind === 'net' && s.state === 'windup' && d < R.net.reach && rng.chance(0.25 + 0.5 * this.skill)) { cmd.mx = this.strafe; f.press('dodge'); return; }
      // tired fighters cover up and breathe
      const spent = foe.stamina < 9;      // too winded to strike: breathe, or go in
      if (f.stamina < 14) this.cover = true; else if (f.stamina > (spent ? 18 : 32)) this.cover = false;
      if (this.cover) {
        const safe = spent || (s.state === 'recover' && s.remain - this.react > 0);
        if (!guarding && !safe && d < foeReach + 0.6 && f.stamina > 3) { cmd.line = threat ? this._read(s) : this.predict(); cmd.guard = rng.chance(0.4 + 0.6 * this.guard); }
        if (!spent && d < foeReach + 0.2 && f.stamina > 8) cmd.my = -0.6;
        if (threat && f.stamina > 14 && rng.chance(0.4 * this.skill)) { cmd.guard = false; f.press('dodge'); }
        return;
      }
      // answering a blow
      if (threat) {
        const left = s.remain - this.react;      // what is left of the windup by now
        if (s.kind === 'bash') { if (rng.chance(0.3 + 0.4 * this.skill)) { cmd.guard = false; cmd.my = -1; f.press('dodge'); } return; }
        if (s.heavy) {      // a heavy blow breaks a guard: strike first, or be elsewhere
          if (left > w.time * R.act.quick.wind * this.tell && d < myReach && rng.chance(0.5)) this.attack(foe, false);
          else if (f.stamina > 20 && rng.chance(0.35 + 0.6 * this.skill)) { cmd.guard = false; cmd.mx = this.strafe; cmd.my = -0.5; f.press('dodge'); }
          else { cmd.guard = true; cmd.line = this._read(s); }
          return;
        }
        const r = rng.next();
        if (r < 0.45 + 0.5 * this.guard) {
          cmd.line = this._read(s);
          if (!cmd.guard && f.state === 'idle' && s.state === 'windup' && left > 0.02 && rng.chance(this.skill * 0.5)) { this.parryAt = f.age + Math.max(0, left - 0.06); return; }
          cmd.guard = true; this.guardUntil = f.age + 0.4;
        } else if (f.stamina > 24 && rng.chance(0.3 + 0.4 * this.skill)) { cmd.guard = false; cmd.mx = this.strafe; cmd.my = -0.3; f.press('dodge'); }
        return;
      }
      // range per style
      let want;
      switch (this.style) {
        case 'wall': want = myReach * 0.75; break;
        case 'rusher': want = myReach * 0.7; break;
        case 'counter': want = Math.max(myReach * 0.9, foeReach + 0.3); break;
        default: want = Math.max(myReach - 0.2, 0.9); break;      // fencer: keep the reach
      }
      if (this.style !== 'fencer' && foeReach > myReach + 0.4) want = myReach * 0.7;       // against a longer weapon, close in under the shield
      // the stance between blows: covered or open, on the line the other favours; it holds for a moment, so it can be read
      this.postureT -= 0.1;
      if (this.postureT <= 0) {
        this.postureT = rng.range(0.5, 1.1);
        const eager = this.style === 'rusher' ? 0.8 : this.style === 'fencer' ? 0.75 : 1;
        this.posture = rng.chance(Math.min(0.95, this.guard * eager * (hasShield ? 1 : 0.8) + 0.3 * this.pressed() * this.learn));
        this.postureLine = this.predict();
      }
      if (!guarding && this.posture && d < foeReach + 0.9 && f.stamina > 20 && !foeOpen) { cmd.guard = true; cmd.line = this.postureLine; }
      if (f.type.net && this._net(foe, d, foeOpen)) return;
      if (this.style === 'fencer' && d < foeReach + 0.15 && !foeOpen && foeReach >= myReach * 0.9 && rng.chance(0.5) && this.bored < 4) { cmd.my = -1; cmd.mx = this.strafe * 0.5; return; }      // back out of the other's reach
      const bold = this.aggr * (foe.vitality < 35 ? 1.4 : 1) * (foe.gasping ? 1 + this.skill : 1) * (f.vitality < 25 ? 0.7 : 1) * (1 + Math.min(2, (this.bored || 0) / 5));
      this.strafeT -= 0.1;
      if (d > want + 0.35) {
        cmd.my = 1; if (d > 7) { cmd.run = true; cmd.guard = false; }
        if (this.strafeT <= 0 && d < 4) cmd.mx = this.strafe * 0.5;
        return;
      }
      // in range
      if (this.strafeT <= 0) { this.strafeT = rng.range(0.5, 1.4); if (rng.chance(0.55)) this.strafe = -this.strafe; }
      let p = bold * (foeOpen ? 1.0 : 0.38) * (f.stamina > 40 ? 1 : 0.5);
      if (this.style === 'rusher') p *= 1.25; if (this.style === 'counter' && !foeOpen) p *= 0.5;
      p *= 1 - 0.4 * this.pressed() * (foeOpen ? 0 : 1);      // let a wild opponent run onto the shield
      if (rng.chance(p)) {
        const heavy = (foeOpen && f.stamina > 45 && rng.chance(0.45 * this.skill + 0.1)) || (s.state === 'guard' && f.stamina > 40 && rng.chance(0.22)) || (foe.vitality < 40 && rng.chance(0.2));
        if (hasShield && s.state === 'guard' && !heavy && d < 1.0 && rng.chance(0.3)) { cmd.guard = false; f.press('bash'); }
        else this.attack(foe, heavy, s);
        return;
      }
      cmd.mx = this.strafe * 0.6;
      if (this.style === 'fencer' && d < want - 0.2) cmd.my = -0.6;
    }

    /** The line of a blow seen coming: read from the arm, or guessed when it was not seen well. */
    _read(s) { return s.line && !this.rng.chance(this.noise * 0.7) ? s.line : this.predict(); }

    /** Throws the net from outside the other's reach, and goes back for it when there is room. */
    _net(foe, d, open) {
      const f = this.f, cmd = f.cmd, rng = this.rng, n = f.netAt;
      if (f.hasNet) { if (d > 1.6 && d < 3.8 && !(foe.tangled > 0) && f.stamina > 30 && rng.chance((foe.state === 'guard' ? 0.06 : 0.16) * (0.4 + this.skill))) { cmd.guard = false; f.press('net'); return true; } return false; }
      if (!n || n.on || foe.tangled > 0) return false;
      const dx = n.x - f.x, dy = n.y - f.y, dn = Math.hypot(dx, dy), foeTo = Math.hypot(n.x - foe.x, n.y - foe.y);
      if (dn > 7 || (foeTo < 2 && !open) || d < 1.2) return false;
      if (dn < R.net.near) { cmd.guard = false; f.press('net'); return true; }
      const a = Math.atan2(dy, dx) - f.psi; cmd.my = Math.cos(a); cmd.mx = -Math.sin(a); return true;      // walk to it, still facing the other
    }

    /** The trainer of the prolusio: stands and guards the wrong line, or strikes slowly on a named one. */
    _drill(foe, d) {
      const f = this.f, cmd = f.cmd, D = this.drill;
      cmd.guard = false; cmd.my = d > f.weapon.reach * 0.75 ? 1 : d < 0.3 ? -0.5 : 0;
      if (D.still) { cmd.guard = d < 2.5; cmd.line = other(D.line); return; }
      this.drillT = (this.drillT || 0) + 0.1;
      if (d < f.weapon.reach && this.drillT > D.every) { this.drillT = 0; cmd.line = D.line; cmd.attackHeld = false; f.press('attack'); }
    }

    attack(foe, heavy, s) {
      const f = this.f, cmd = f.cmd, rng = this.rng;
      // strike the line the other leaves open; failing that, the less armoured one
      const soft = (l) => (l === 'high' ? 0.3 * foe.type.armour.head + 0.7 * foe.type.armour.body : 0.7 * foe.type.armour.legs + 0.3 * foe.type.armour.body);
      let line = soft('high') + rng.range(-0.35, 0.35) < soft('low') ? 'high' : 'low';
      const seen = s || foe;
      if (seen.state === 'guard' && rng.chance(0.4 + 0.6 * this.skill)) line = other(seen.line || 'high');
      cmd.guard = false; this.guardUntil = 0; this.parryAt = 0; this.switchAt = 0;
      if (!heavy && rng.chance(this.feint)) { this.switchAt = 0.5 * R.act.quick.wind * f.weapon.time * this.tell; line = other(line); }
      cmd.line = line;
      cmd.attackHeld = !!heavy; this.heldFor = heavy ? 1.6 * this.tell : 0;
      f.press('attack');
    }
  }
  C.FighterAI = FighterAI;
})(window.Rome);
