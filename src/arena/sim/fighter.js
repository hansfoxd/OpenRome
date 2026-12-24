/**
 * The melee model of one fighter (gladiator, hunter): a stance state machine with stamina, wounds on four parts, a
 * vitality pool, guard and parry. Strikes are swept arcs on the floor plane tested against a height band (head, body,
 * legs); no mesh collision. The same `receive()` takes a blow from a gladiator or from a beast. No three.js, no DOM.
 *
 * Commands (set by the player's input or by the AI, every step): cmd = { mx, my, run, attackHeld, guard, line, steady, yield,
 * faceTo }. One-off presses go through press('attack' | 'dodge' | 'bash' | 'net' | 'swap'), which implements the input
 * buffer of design section 4.1: a press in the last 150 ms of recovery is queued and fires when recovery ends.
 *
 * Gladiators strike and guard on one of two lines, cmd.line = 'high' | 'low' (a hunter's is null: beasts have no line). A guard
 * stops its own line; a blow that is stopped or misses costs the striker time, and gives the other a quicker answer.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules, angDiff = C.angDiff;
  const ZONES = ['head', 'body', 'legs'];

  class Fighter extends C.Body {
    constructor(id, typeKey, o) {
      super(0, 0, R.body.radius);
      o = o || {};
      this.id = id; this.typeKey = typeKey; this.type = R.types[typeKey];
      this.name = o.name || typeKey; this.ludus = o.ludus || ''; this.team = o.team || 0; this.player = !!o.player; this.record = o.record || '';
      this.weaponKey = this.type.weapon; this.weapon = R.weapons[this.weaponKey];
      this.stamina = R.stamina.max; this.vitality = R.vitality.max;
      this.wounds = { head: 0, body: 0, arm: 0, legs: 0 }; this.partDmg = { head: 0, body: 0, arm: 0, legs: 0 };
      this.state = 'idle'; this.t = 0; this.age = 0; this.act = null; this.zone = 'body'; this.hitDone = false;
      this.guardT = 0; this.tangled = 0; this.stunDur = 0; this.queue = null; this.yieldT = 0; this.yielded = false;
      this.dodgeDir = [0, 0]; this.down = false; this.gasping = false; this.heldT = 0; this.braceT = 0;
      this.cmd = { mx: 0, my: 0, run: false, attackHeld: false, guard: false, steady: false, yield: false, faceTo: null };
      this.cmd.line = typeKey === 'venator' ? null : 'high'; this.line = this.cmd.line;
      this.tell = 1; this.counterT = 0; this.riposteT = 0; this.riseReq = false; this.falls = 0; this.pinned = false;
      this.hasNet = !!this.type.net; this.netAt = null;      // where a thrown net lies
      this.turnRate = o.turnRate || 6;
      this.stats = { clean: 0, parries: 0, bold: 0, atk: 0, def: 0, hurt: 0 };
      this.lastHit = { t: -9, zone: '', res: '' };     // for the view: flash, hit-stop, red edge
      this.hitStop = 0; this.swingKind = ''; this.swingT = 0;
    }

    get alive() { return this.vitality > 0 && this.state !== 'dead'; }
    get woundTotal() { const w = this.wounds; return w.head + w.body + w.arm + w.legs; }
    get speedMul() { return Math.max(0.45, 1 - 0.15 * this.wounds.legs - 0.04 * this.wounds.body) * (this.stamina <= 0 ? 0.75 : 1); }
    /** A normalised 0..1 of how far into the current action the fighter is (for the view model). */
    get phase() { return this.act ? Math.min(1, this.t / (this.state === 'windup' ? this.act.wind : this.state === 'active' ? this.act.act : this.act.rec || 0.3)) : 0; }

    press(name) {
      if (this.state === 'down') { if (name === 'dodge') this.riseReq = true; return; }
      if (name === 'dodge' && this.tangled > 0) { this.tangled = Math.max(0, this.tangled - R.net.struggle); return; }
      if (this.state === 'dead' || this.state === 'stagger' || this.state === 'rise') return;
      const s = this.state;
      if (name === 'dodge') { if (s === 'idle' || s === 'guard' || s === 'recover' || s === 'windup' || s === 'active') this.queue = { name, at: this.age }; return; }
      if (s === 'idle' || s === 'guard') this.queue = { name, at: this.age };
      else if (s === 'recover' && this.act && this.act.rec - this.t <= R.buffer) this.queue = { name, at: this.age };
    }

    _cost(n) { this.stamina = Math.max(0, this.stamina - n); }
    _can(n) { return this.stamina >= (this.line ? n : Math.min(n, 4)) && this.stamina > 0; }      // no breath, no blow

    _begin(name, ctx) {
      const A = R.act, w = this.weapon, tm = w.time;
      if (name === 'attack') {
        if (this.tangled > 0) return false;
        const T = w.thrust ? A.thrust : A.quick;
        if (!this._can(T.sta)) return false;
        this.act = { kind: w.thrust ? 'thrust' : 'quick', wind: T.wind * tm * this.tell, act: T.act, rec: T.rec * tm, sta: T.sta, dmg: T.dmg, heavy: false, t0: T };
        if (this.riposteT > 0) { this.act.wind *= R.punish.riposteWind; this.act.dmg *= R.punish.riposteDmg; this.act.riposte = true; }
        else if (this.counterT > 0) this.act.wind *= R.punish.counterWind;
        this.riposteT = this.counterT = 0; this.line = this.cmd.line;
        this.state = 'windup'; this.t = 0; this.hitDone = false; this.heldT = 0;
        this._cost(T.sta); this.stats.atk += T.sta; this.swingKind = this.act.kind; this.swingT = 0;
        ctx.events.push({ type: 'swing', who: this, heavy: false });
        return true;
      }
      if (name === 'dodge') {
        if (this.stamina < 4) return false;
        let mx = this.cmd.mx, my = this.cmd.my;
        if (Math.abs(mx) + Math.abs(my) < 0.1) { mx = 0; my = -1; }
        const l = Math.hypot(mx, my); mx /= l; my /= l;
        this.dodgeDir[0] = Math.cos(this.psi) * my + Math.sin(this.psi) * mx; this.dodgeDir[1] = Math.sin(this.psi) * my - Math.cos(this.psi) * mx;
        this.act = { kind: 'dodge', wind: A.dodge.wind, act: A.dodge.act, rec: A.dodge.rec }; this.state = 'dodge'; this.t = 0;
        this._cost(A.dodge.sta); this.stats.def += A.dodge.sta; ctx.events.push({ type: 'dodgeStep', who: this });
        return true;
      }
      if (name === 'bash') {
        if (this.type.net) return this._begin('net', ctx);
        const sh = R.shields[this.type.shield];
        if (!sh.bash || !this._can(A.bash.sta) || this.tangled > 0) return false;
        this.act = { kind: 'bash', wind: A.bash.wind * this.tell, act: A.bash.act, rec: A.bash.rec, dmg: A.bash.dmg, heavy: false };
        this.state = 'windup'; this.t = 0; this.hitDone = false; this._cost(A.bash.sta); this.stats.atk += A.bash.sta; this.swingKind = 'bash'; this.swingT = 0;
        return true;
      }
      if (name === 'net') {
        if (!this.type.net || this.tangled > 0) return false;
        if (!this.hasNet) {      // it lies on the sand: stoop for it
          const n = this.netAt;
          if (!n || n.on || Math.hypot(n.x - this.x, n.y - this.y) > R.net.near) return false;
          this.act = { kind: 'pick', rec: R.net.pick }; this.state = 'recover'; this.t = 0; return true;
        }
        if (!this._can(A.net.sta)) return false;
        this.act = { kind: 'net', wind: A.net.wind * this.tell, act: A.net.act, rec: A.net.rec, dmg: 0, heavy: false };
        this.state = 'windup'; this.t = 0; this.hitDone = false; this.netAt = null; this._cost(A.net.sta); this.stats.atk += A.net.sta; this.swingKind = 'net'; this.swingT = 0;
        return true;
      }
      if (name === 'swap') {
        if (!this.type.alt) return false;
        this.weaponKey = this.weaponKey === this.type.weapon ? this.type.alt : this.type.weapon; this.weapon = R.weapons[this.weaponKey];
        this.act = { kind: 'swap', rec: 0.4 }; this.state = 'recover'; this.t = 0;
        return true;
      }
      return false;
    }

    stagger(d, ctx) {
      if (this.state === 'down' || this.state === 'dead') return;
      if (this.state === 'dodge' && this.t >= R.act.dodge.wind) return;
      this.state = 'stagger'; this.t = 0; this.stunDur = d; this.act = null; this.queue = null;
    }

    _fall(ctx) {
      if (this.down) return;
      this.down = true; this.state = 'down'; this.t = 0; this.act = null; this.queue = null; this.riseReq = false; this.falls++;
      ctx.events.push({ type: 'down', who: this });
    }

    /**
     * A blow arrives: att = { from, x, y, reach, arc, zone, dmg, heavy, thrust, kind: 'melee' | 'beast' | 'ranged', net, bash }.
     * Returns 'miss', 'dodge', 'parry', 'block', 'clang', 'hit' or 'net'.
     */
    receive(att, ctx) {
      if (this.state === 'dead') return 'miss';
      if (this.state === 'down') {      // a blow at a fallen man settles it; the referee steps in
        if (att.line && this.vitality > 0 && this.t >= R.knockdown.pinAfter && !this.pinned) { this.pinned = true; ctx.events.push({ type: 'pinned', who: this, by: att.from }); return 'hit'; }
        return 'miss';
      }
      if (this.state === 'rise' && this.t < R.knockdown.roll) return 'dodge';
      if (this.state === 'dodge' && this.t >= R.act.dodge.wind && this.t < R.act.dodge.wind + R.act.dodge.act) { ctx.events.push({ type: 'dodge', who: this, by: att.from }); return 'dodge'; }
      const ax = att.from ? att.from.x : att.x, ay = att.from ? att.from.y : att.y;
      const toAtt = Math.atan2(ay - this.y, ax - this.x), rel = Math.abs(angDiff(toAtt, this.psi));
      const sh = R.shields[this.type.shield];
      if (att.net) { this.tangled = this.state === 'guard' && rel <= sh.arc ? R.net.guarded : R.net.hold; ctx.events.push({ type: 'net', who: this, by: att.from }); this.lastHit = { t: this.age, zone: 'body', res: 'net' }; return 'net'; }
      let dmg = att.dmg, absorb = 0;
      const line = att.line || null, onLine = !line || !this.line || line === this.line;
      if (line) att.zone = line === 'high' ? (ctx.rng.next() < R.lines.head ? 'head' : 'body') : (ctx.rng.next() < R.lines.legs ? 'legs' : 'body');
      if (this.state === 'guard' && rel <= sh.arc && att.kind !== 'ranged-behind') {
        if (this.guardT < R.act.parryWindow && onLine && !att.bash && att.from && att.from.stagger) {
          att.from.stagger(0.7, ctx); this.stats.parries++; if (line) this.riposteT = R.punish.riposte; this.hitStop = 0.06; this.lastHit = { t: this.age, zone: att.zone, res: 'parry' };
          ctx.events.push({ type: 'parry', who: this, by: att.from }); return 'parry';
        }
        if (line) { const c = R.lines.cover[this.type.shield]; absorb = onLine ? c.on : c.off; } else absorb = sh.cover[att.zone] || 0;
        if (att.thrust && this.type.shield === 'small') absorb -= 0.15;
        if (att.heavy) { absorb *= 0.4; this.state = 'stagger'; this.t = 0; this.stunDur = 0.45; this.queue = null; }
        absorb = Math.max(0, absorb);
        this._cost(att.dmg * (line && onLine ? 0.2 : 0.45) * (absorb + 0.2)); this.stats.def += att.dmg * 0.3;
        dmg *= 1 - absorb;
        if (absorb > 0.3) { this.hitStop = 0.04; ctx.events.push({ type: 'block', who: this, by: att.from, heavy: att.heavy }); }
        if (dmg < 3.5 * (line && ctx.dmgMul || 1)) { this.lastHit = { t: this.age, zone: att.zone, res: 'block' }; if (line && this.state === 'guard') this.counterT = R.punish.counter; return 'block'; }
      }
      if (att.bash) { this.stagger(0.6, ctx); this.lastHit = { t: this.age, zone: 'body', res: 'bash' }; ctx.events.push({ type: 'bashed', who: this, by: att.from }); return 'hit'; }
      let part = att.zone;
      if (part === 'body' && line !== 'low' && ctx.rng.next() < 0.3) part = 'arm';
      const cov = this.type.armour[part] || 0;
      let eff = dmg * (1 - cov * 0.85);
      if (cov >= 0.7 && !att.heavy) {
        eff *= 0.15; this.lastHit = { t: this.age, zone: att.zone, res: 'clang' };
        this.vitality -= eff;
        ctx.events.push({ type: 'clang', who: this, by: att.from, zone: att.zone }); this.hitStop = 0.04;
        return 'clang';
      }
      this.vitality -= eff * 0.9; this.stats.hurt++;
      const pd = (this.partDmg[part] += eff), th = R.vitality.thresholds;
      this.wounds[part] = (pd >= th[0] ? 1 : 0) + (pd >= th[1] ? 1 : 0) + (pd >= th[2] ? 1 : 0);
      if (att.from && att.from.stats && eff >= 6) att.from.stats.clean++;
      this.lastHit = { t: this.age, zone: att.zone, res: 'hit', part }; this.hitStop = 0.06;
      ctx.events.push({ type: 'hit', who: this, by: att.from, zone: att.zone, part, dmg: eff, level: this.wounds[part], heavy: att.heavy, kind: att.kind });
      if (att.kind === 'beast' && att.knock) { const d = Math.hypot(this.x - ax, this.y - ay) || 1; this.x += ((this.x - ax) / d) * 0.6; this.y += ((this.y - ay) / d) * 0.6; }
      if (this.vitality <= 0) { this.vitality = 0; this._fall(ctx); return 'hit'; }
      if (att.heavy && eff > 10 && (this.stamina < R.knockdown.staminaBelow || this.vitality < 25)) { this._fall(ctx); return 'hit'; }
      if (eff >= 3) this.stagger(Math.min(0.5, 0.18 + eff * 0.012), ctx);
      return 'hit';
    }

    _attackPoint(ctx) {
      const w = this.weapon, a = this.act, k = a.kind;
      let reach = w.reach * (a.heavy ? 1.05 : 1), arc = w.arc, dmg = a.dmg * w.dmg;
      if (this.line === 'low') { arc *= 0.85; reach -= 0.1; }
      dmg *= (1 - 0.1 * this.wounds.arm) * (ctx.dmgMul || 1);
      return { from: this, x: this.x, y: this.y, reach, arc, zone: 'body', line: this.line, dmg, heavy: a.heavy, thrust: w.thrust, kind: 'melee', bash: false, net: false };
    }

    _strike(ctx) {
      const a = this.act;
      let att, reach;
      if (a.kind === 'bash') { att = { from: this, reach: 1.1, arc: 0.6, zone: 'body', dmg: a.dmg, heavy: false, thrust: false, kind: 'melee', bash: true }; }
      else if (a.kind === 'net') { att = { from: this, reach: R.net.reach, arc: 0.3, zone: 'body', dmg: 0, heavy: false, net: true, kind: 'melee' }; }
      else att = this._attackPoint(ctx);
      reach = att.reach;
      for (const f of ctx.foes) {
        if (f === this || f.state === 'dead' || (f.state === 'down' && f.vitality <= 0) || f.team === this.team) continue;
        const dx = f.x - this.x, dy = f.y - this.y, d = Math.hypot(dx, dy) - f.r - this.r;
        if (d > reach) continue;
        if (Math.abs(angDiff(Math.atan2(dy, dx), this.psi)) > att.arc + (d < 0.6 ? 0.5 : 0)) continue;
        if (ctx.arena && ctx.arena.blocked(this.x, this.y, f.x, f.y)) continue;
        const keep = att.dmg;
        if (att.thrust && d < 0.7) att.dmg *= 0.6;       // a long weapon is weak in close
        const res = f.receive(att, ctx);
        att.dmg = keep;
        if (this.line && (res === 'block' || res === 'clang')) { a.rec += R.punish.blockedRec; this._cost(R.punish.blockedSta); }
        if (a.kind === 'net' && res === 'net') this.netAt = { x: f.x, y: f.y, on: f };
        if (res !== 'miss' && res !== 'dodge') { this.hitDone = true; if (res === 'hit') this.hitStop = 0.06; break; }
        if (res === 'dodge') { this.hitDone = true; break; }
      }
    }

    /** One simulation step. ctx = { foes: [bodies with receive()], events: [], rng, arena }. */
    step(dt, ctx) {
      const cmd = this.cmd, A = R.act, type = this.type;
      this.t += dt; this.age += dt; this.swingT += dt;
      if (this.hitStop > 0) this.hitStop -= dt;
      if (this.state === 'dead') return;
      // blood loss and breath
      const wl = this.woundTotal;
      if (wl > 0 && this.vitality > 0) { this.vitality -= wl * R.vitality.bleed * dt; if (this.vitality <= 0) { this.vitality = 0; this._fall(ctx); } }
      this.gasping = this.stamina < 20;
      if (this.tangled > 0) this.tangled -= dt;
      if (this.counterT > 0) this.counterT -= dt; if (this.riposteT > 0) this.riposteT -= dt;
      const net = this.netAt;
      if (net && net.on) { net.x = net.on.x; net.y = net.on.y; if (net.on.tangled <= 0) net.on = null; }
      if (cmd.yield && this.state !== 'down') { this.yieldT += dt; if (this.yieldT >= R.yieldHold && !this.yielded) { this.yielded = true; ctx.events.push({ type: 'yield', who: this }); } } else this.yieldT = 0;
      let moveMul = 1, regen = 0, canTurn = 1, canMove = true;

      switch (this.state) {
        case 'down':
          canMove = false; canTurn = 0; this.vx = this.vy = 0;
          if (this.riseReq && this.line && this.vitality > 0 && !this.pinned && this.t >= R.knockdown.riseAfter) {      // roll away, then up
            let mx = cmd.mx, my = cmd.my; if (Math.abs(mx) + Math.abs(my) < 0.1) my = -1;
            const l = Math.hypot(mx, my); mx /= l; my /= l;
            this.dodgeDir[0] = Math.cos(this.psi) * my + Math.sin(this.psi) * mx; this.dodgeDir[1] = Math.sin(this.psi) * my - Math.cos(this.psi) * mx;
            this.down = false; this.riseReq = false; this.state = 'rise'; this.t = 0; this.stamina = Math.max(this.stamina, 22);
            ctx.events.push({ type: 'rise', who: this });
          }
          break;
        case 'rise': {
          const K = R.knockdown; canMove = false; canTurn = 0.5;
          const sp = this.t < K.roll ? K.dist / K.roll : 0; this.vx = this.dodgeDir[0] * sp; this.vy = this.dodgeDir[1] * sp;
          if (this.t >= K.roll + K.up) { this.state = 'idle'; this.t = 0; }
          break;
        }
        case 'stagger':
          moveMul = 0.1; canTurn = 0.3; regen = 0.3;
          if (this.t >= this.stunDur) { this.state = 'idle'; this.t = 0; }
          break;
        case 'dodge': {
          const d = type.dodge * (1 - 0.2 * this.wounds.legs), sp = d / A.dodge.act;      // sp: the mean speed
          canMove = false; canTurn = 0.2;
          if (this.t >= A.dodge.wind && this.t < A.dodge.wind + A.dodge.act) {      // 1.5 x (1 - u^2) has the mean 1: a quick burst that eases to rest
            const u = (this.t - A.dodge.wind) / A.dodge.act, k = 1.5 * (1 - u * u);
            this.vx = this.dodgeDir[0] * sp * k; this.vy = this.dodgeDir[1] * sp * k;
          } else { this.vx = 0; this.vy = 0; }
          if (this.t >= A.dodge.wind + A.dodge.act + A.dodge.rec) { this.state = 'idle'; this.t = 0; this.vx = this.vy = 0; }
          break;
        }
        case 'windup': {
          const a = this.act; moveMul = 0.5; canTurn = 0.6;
          this.line = cmd.line;
          if (cmd.guard && this.t < a.wind * R.feintFrac && (a.kind === 'quick' || a.kind === 'thrust') && !a.heavy && this.stamina >= 0) {      // a feint: the guard cancels the windup
            this._cost(-a.sta * 0.5); this.state = 'guard'; this.t = 0; this.guardT = 0; this.act = null; ctx.events.push({ type: 'feint', who: this }); break;
          }
          if ((a.kind === 'quick' || a.kind === 'thrust') && !a.heavy) {
            if (this.t >= a.wind) {
              if (cmd.attackHeld && this.stamina > R.act.heavy.sta - a.sta) {      // still held at the end of a tap's windup: it becomes a heavy blow
                const H = this.weapon.thrust ? A.heavyThrust : A.heavy, tm = this.weapon.time;
                this._cost(H.sta - a.sta); this.stats.atk += H.sta - a.sta;
                this.act = { kind: this.weapon.thrust ? 'heavyThrust' : 'heavy', wind: H.wind * tm * this.tell, act: H.act, rec: H.rec * tm, sta: H.sta, dmg: H.dmg, heavy: true };
                ctx.events.push({ type: 'swing', who: this, heavy: true });
              } else this._toActive(ctx);
            }
          } else if (a.heavy) {
            if ((!cmd.attackHeld && this.t >= a.wind * 0.7) || this.t >= a.wind) this._toActive(ctx);
          } else if (this.t >= a.wind) this._toActive(ctx);
          break;
        }
        case 'active': {
          moveMul = 0.35; canTurn = 0.2;
          if (!this.hitDone) this._strike(ctx);
          if (this.state === 'active' && this.act && this.t >= this.act.act) {
            if (this.act.kind === 'net') { this.hasNet = false; if (!this.hitDone || !this.netAt) { this.netAt = { x: this.x + Math.cos(this.psi) * 3.5, y: this.y + Math.sin(this.psi) * 3.5, r: 0.4, on: null }; if (ctx.arena) ctx.arena.clamp(this.netAt, 1); } }
            else if (this.line && !this.hitDone) { this.act.rec += R.punish.missRec; this._cost(R.punish.missSta); }
            this.state = 'recover'; this.t = 0;
          }
          break;
        }
        case 'recover': {
          moveMul = 0.65; canTurn = 0.7; regen = 0.4;
          if (this.t >= (this.act ? this.act.rec : 0.3)) { if (this.act && this.act.kind === 'pick') { this.hasNet = true; this.netAt = null; ctx.events.push({ type: 'netPicked', who: this }); } this.state = 'idle'; this.t = 0; this.act = null; }
          break;
        }
        case 'guard': {
          moveMul = 0.65; regen = 0.6; this.guardT += dt; if (cmd.line !== this.line) { this.line = cmd.line; this.guardT = Math.max(this.guardT, R.act.parryWindow); } this._cost(A.guardCost * dt); this.stats.def += A.guardCost * dt;
          if (!cmd.guard || this.stamina <= 0 || this.tangled > 0 && false) { this.state = 'idle'; this.t = 0; }
          break;
        }
        default: regen = 1; break;      // idle
      }

      // buffered action fires the instant the fighter can act
      if ((this.state === 'idle' || this.state === 'guard') && this.queue) {
        const q = this.queue; this.queue = null;
        if (this.age - q.at <= 0.4) this._begin(q.name, ctx);
      }
      if (this.state === 'idle' && cmd.guard && this.stamina > 4) { this.state = 'guard'; this.t = 0; this.guardT = cmd.steady ? R.act.parryWindow : 0; this.line = cmd.line; ctx.events.push({ type: 'guardUp', who: this }); }
      if (this.state === 'recover' && this.queue && this.queue.name === 'dodge') { const q = this.queue; this.queue = null; if (this.stamina > 4 && this.age - q.at <= 0.5) this._begin(q.name, ctx); }

      // turning
      if (canTurn > 0 && cmd.faceTo != null) this.turnTo(cmd.faceTo, this.turnRate * canTurn, dt);

      // movement
      if (canMove) {
        let sp = type.speed * this.speedMul * moveMul * (this.tangled > 0 ? 0.3 : 1), mx = cmd.mx, my = cmd.my;
        const l = Math.hypot(mx, my);
        if (l > 1) { mx /= l; my /= l; }
        if (l > 0.05) {
          if (my < 0) sp *= R.move.back; else if (my === 0 && mx !== 0) sp *= R.move.strafe;
          if (cmd.run && my > 0 && this.stamina > 0 && this.state === 'idle') { sp *= R.move.run; this._cost(R.move.runCost * dt); this.stats.atk += R.move.runCost * dt * 0.4; regen = 0; }
          const fx = Math.cos(this.psi), fy = Math.sin(this.psi), rx = Math.sin(this.psi), ry = -Math.cos(this.psi);
          this.drive((fx * my + rx * mx) * sp, (fy * my + ry * mx) * sp, sp, dt, R.move.accel, R.move.decel);
        } else this.drive(0, 0, type.speed, dt, R.move.accel, R.move.decel);
        if (l > 0.05 && regen > 0) regen *= 0.5;
      }
      this.advance(dt);
      // breath comes back standing still and, more slowly, walking
      if (regen > 0 && this.stamina < R.stamina.max) {
        const walking = Math.hypot(this.vx, this.vy) > 0.5;
        this.stamina = Math.min(R.stamina.max, this.stamina + (walking ? R.stamina.regenWalk : R.stamina.regenStand) * type.regen * regen * (1 - 0.12 * this.wounds.body) * dt);
      }
    }

    _toActive(ctx) {
      this.state = 'active'; this.t = 0; this.hitDone = false;
      const a = this.act;
      if (a.kind === 'quick' || a.kind === 'thrust' || a.heavy) {
        this.zone = 'body'; this.line = this.cmd.line;
      } else this.zone = 'body';
      if (this.swingKind !== a.kind) this.swingKind = a.kind;
      this.swingT = 0;
    }
  }
  C.Fighter = Fighter; C.ZONES = ZONES;
})(window.Rome);
