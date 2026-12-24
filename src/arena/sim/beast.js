/**
 * The animals of a venatio: one body each, a health pool and a behaviour by kind (boar and bull charge in straight lines,
 * the lion stalks and flanks, the leopard darts, the bear rears and swipes, ostriches and deer flee). All numbers are est
 * (rules.beasts). A charge that ends against a rock or the wall stuns the animal, which is what scenery is for. No three.js.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules, angDiff = C.angDiff, TAU = Math.PI * 2;

  class Beast extends C.Body {
    constructor(id, kind, hatch) {
      const def = R.beasts[kind];
      super(hatch.x, hatch.y, def.r);
      this.id = id; this.kind = kind; this.def = def; this.team = 9;
      this.hp = def.hp; this.maxHp = def.hp;
      this.state = 'cage'; this.t = 0; this.rise = -3; this.hatch = hatch;
      this.target = null; this.hitDone = false; this.cool = 0; this.dir = 1; this.phaseT = 0; this.stunned = 0; this.chargeHead = 0; this.speedNow = 0;
      this.lastHit = -9; this.moving = false;
    }
    get alive() { return this.hp > 0 && this.state !== 'dead'; }
    get active() { return this.alive && this.state !== 'cage' && this.state !== 'rising'; }
    release() { if (this.state === 'cage') { this.state = 'rising'; this.t = 0; } }
    _set(s) { this.state = s; this.t = 0; this.hitDone = false; }

    stagger(d) { if (!this.active) return; this.stunned = d; this._set('stagger'); }

    receive(att, ctx) {
      if (!this.active) return 'miss';
      this.hp -= att.dmg; this.lastHit = ctx.time || 0;
      ctx.events.push({ type: 'beastHit', beast: this, by: att.from, dmg: att.dmg, thrown: !!att.thrown, plant: att.kind === 'plant' });
      if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.t = 0; this.vx = this.vy = 0; ctx.events.push({ type: 'beastKill', beast: this, by: att.from, thrown: !!att.thrown, moving: this.moving, plant: att.kind === 'plant' }); return 'hit'; }
      if (att.dmg >= 14 && this.def.behaviour !== 'prey') this.stagger(att.kind === 'plant' ? 1.1 : 0.45);
      if (this.def.behaviour === 'prey') { this._set('flee'); }
      return 'hit';
    }

    _pickTarget(hunters) {
      let best = null, bd = 1e9;
      for (const h of hunters) { if (h.state === 'down' || h.vitality <= 0) continue; const d = Math.hypot(h.x - this.x, h.y - this.y); if (d < bd) { bd = d; best = h; } }
      this.target = best; return bd;
    }

    /** Goes round scenery that lies ahead: returns an adjusted heading. */
    _avoid(head, arena) {
      for (const o of arena.scenery) {
        if (o.low) continue;
        const dx = o.x - this.x, dy = o.y - this.y, d = Math.hypot(dx, dy), look = o.r + this.r + 2.4;
        if (d > look + 1) continue;
        const a = angDiff(Math.atan2(dy, dx), head);
        if (Math.abs(a) < 0.9) head += (a > 0 ? -1 : 1) * (0.9 - Math.abs(a)) * 0.9;
      }
      return head;
    }

    _go(head, speed, dt, arena, turn) {
      this.turnTo(head, turn || 6, dt);
      this.vx = Math.cos(this.psi) * speed; this.vy = Math.sin(this.psi) * speed; this.speedNow = speed;
      this.advance(dt);
      return arena.clamp(this, this.r);
    }

    _contact(h, ctx, dmg, knock) {
      // a hunter with the spear planted takes the charge on it
      if (h.typeKey === 'venator' && h.state === 'guard' && h.guardT >= R.hunt.plantTime && Math.abs(angDiff(Math.atan2(this.y - h.y, this.x - h.x), h.psi)) < 0.8) {
        this.receive({ dmg: R.hunt.spearDmg * R.hunt.plantMul, from: h, kind: 'plant' }, ctx);
        if (this.alive) { this.stagger(1.1); }
        ctx.events.push({ type: 'plant', beast: this, by: h });
        return true;
      }
      const att = { from: this, x: this.x, y: this.y, zone: 'body', dmg, heavy: dmg >= 20, thrust: false, kind: 'beast', knock };
      att.zone = this.def.h < 1.0 ? 'legs' : 'body';
      h.receive(att, ctx);
      return false;
    }

    step(dt, ctx) {
      const def = this.def, arena = ctx.arena;
      this.t += dt; if (this.cool > 0) this.cool -= dt;
      this.moving = Math.hypot(this.vx, this.vy) > 2;
      if (this.state === 'dead') return;
      if (this.state === 'cage') return;
      if (this.state === 'rising') { this.rise = Math.min(0, -3 + (this.t / 1.6) * 3); if (this.t >= 1.6) { this.rise = 0; this._set('idle'); } return; }
      if (this.state === 'stagger') { this.vx *= 0.8; this.vy *= 0.8; this.advance(dt); arena.clamp(this, this.r); if (this.t >= this.stunned) this._set('idle'); return; }
      const dist = this._pickTarget(ctx.hunters), tg = this.target;
      if (!tg) { this.vx = this.vy = 0; return; }
      const dx = tg.x - this.x, dy = tg.y - this.y, face = Math.atan2(dy, dx), edge = dist - this.r - tg.r;
      this.vx = this.vy = 0; this.speedNow = 0;
      switch (def.behaviour) {
        case 'charger': case 'bull': this._charger(dt, ctx, tg, face, dist, edge, def.behaviour === 'bull'); break;
        case 'stalker': this._stalker(dt, ctx, tg, face, dist, edge); break;
        case 'erratic': this._erratic(dt, ctx, tg, face, dist, edge); break;
        case 'swiper': this._swiper(dt, ctx, tg, face, dist, edge); break;
        case 'prey': this._prey(dt, ctx, tg, face, dist); break;
        default: break;
      }
    }

    _charger(dt, ctx, tg, face, dist, edge, bull) {
      const def = this.def, arena = ctx.arena;
      switch (this.state) {
        case 'idle': case 'approach':
          this.state = 'approach';
          this._go(this._avoid(face, arena), def.speed * 0.3, dt, arena, 3);
          if (dist < 12 || this.t > 5) { this._set('windup'); }
          break;
        case 'windup':      // pawing the sand: the tell
          this.turnTo(face, 3, dt);
          if (this.t >= (bull ? 0.9 : 0.7)) { this.chargeHead = this.psi; this._set('charge'); }
          break;
        case 'charge': {
          const max = bull ? 2.4 : 1.8;
          if (bull) { this.chargeHead += Math.max(-0.7 * dt, Math.min(0.7 * dt, angDiff(face, this.chargeHead))); }
          const hit = this._go(this.chargeHead, def.speed, dt, arena, 20);
          if (edge < 0.25 && !this.hitDone) { this.hitDone = true; const planted = this._contact(tg, ctx, def.dmg, true); if (!planted) this._set('recover'); }
          else if (hit) { this.stunned = 1.0; this._set('stagger'); ctx.events.push({ type: 'crash', beast: this }); }
          else if (this.t >= max) this._set('recover');
          break;
        }
        case 'recover': this.turnTo(face, bull ? 0.8 : 1.4, dt); if (this.t >= (bull ? 1.5 : 1.2)) this._set('idle'); break;
        default: this._set('idle');
      }
    }

    _stalker(dt, ctx, tg, face, dist, edge) {
      const def = this.def, arena = ctx.arena;
      switch (this.state) {
        case 'idle': this.dir = ctx.rng.chance(0.5) ? 1 : -1; this.phaseT = ctx.rng.range(2.4, 4.4); this._set('stalk'); break;
        case 'stalk': {
          // circle the target at about nine metres
          const want = face + this.dir * (Math.PI / 2) + (dist - 9) * 0.12 * (dist > 9 ? -1 : 1) * -1;
          const head = this._avoid(face + this.dir * (dist > 10 ? 0.7 : 1.35), arena);
          this._go(head, 4.2, dt, arena, 4);
          if (this.t >= this.phaseT) this._set('windup');
          break;
        }
        case 'windup': this.turnTo(face, 5, dt); if (this.t >= 0.45) this._set('charge'); break;
        case 'charge': {
          const hit = this._go(this._avoid(face, arena), def.speed, dt, arena, 2.6);
          if (edge < 0.3 && !this.hitDone) { this.hitDone = true; const planted = this._contact(tg, ctx, def.dmg, false); this._set(planted ? 'stalk' : 'retreat'); this.phaseT = 3; }
          else if (hit || this.t > 1.3) this._set('retreat');
          break;
        }
        case 'retreat': this._go(this._avoid(face + Math.PI, arena), 6, dt, arena, 5); if (this.t > 1.4) { this.phaseT = ctx.rng.range(2, 3.5); this._set('stalk'); } break;
        default: this._set('idle');
      }
    }

    _erratic(dt, ctx, tg, face, dist, edge) {
      const def = this.def, arena = ctx.arena;
      if (this.state === 'idle' || this.state === 'chase') {
        this.state = 'chase';
        const head = this._avoid(face + Math.sin(this.t * 6.5 + this.id) * 0.8 * Math.min(1, dist / 5), arena);
        this._go(head, def.speed, dt, arena, 9);
        if (edge < 0.4 && this.cool <= 0) { this._contact(tg, ctx, def.dmg, false); this.cool = 1.0; this._set('flit'); }
      } else if (this.state === 'flit') {
        this._go(this._avoid(face + Math.PI + 0.9 * this.dir, arena), def.speed * 0.9, dt, arena, 9);
        if (this.t > 0.7) { this.dir = -this.dir; this._set('chase'); }
      } else this._set('idle');
    }

    _swiper(dt, ctx, tg, face, dist, edge) {
      const def = this.def, arena = ctx.arena;
      switch (this.state) {
        case 'idle': case 'approach': this.state = 'approach'; this._go(this._avoid(face, arena), def.speed, dt, arena, 2.2); if (edge < 1.1) this._set('windup'); break;
        case 'windup': this.turnTo(face, 2, dt); if (this.t >= 0.5) { this._set('swipe'); } break;
        case 'swipe':
          if (!this.hitDone) { this.hitDone = true; if (edge < 1.5 && Math.abs(angDiff(face, this.psi)) < 0.8) this._contact(tg, ctx, def.dmg, true); }
          if (this.t >= 0.3) { this.cool = 1.2; this._set('recover'); }
          break;
        case 'recover': this.turnTo(face, 1.2, dt); if (this.t >= 1.2) this._set('idle'); break;
        default: this._set('idle');
      }
    }

    _prey(dt, ctx, tg, face, dist) {
      const def = this.def, arena = ctx.arena;
      let nearest = ctx.hunters.reduce((b, h) => (!b || Math.hypot(h.x - this.x, h.y - this.y) < Math.hypot(b.x - this.x, b.y - this.y)) ? h : b, null);
      const d = nearest ? Math.hypot(nearest.x - this.x, nearest.y - this.y) : 99;
      if (d < 14) {
        let away = Math.atan2(this.y - nearest.y, this.x - nearest.x);
        // wheel along the wall rather than into it
        if (arena.metric(this.x, this.y, this.r + 4) > 1) away = Math.atan2(-this.y / (arena.b * arena.b), -this.x / (arena.a * arena.a)) + 0.6 * (this.id % 2 ? 1 : -1);
        this.state = 'flee'; this._go(this._avoid(away + Math.sin(this.t * 2) * 0.35, arena), def.speed * Math.min(1, 0.55 + (14 - d) / 14), dt, arena, 7);
      } else { this.state = 'idle'; this.turnTo(this.psi + 0.4, 1, dt); }
    }
  }
  C.Beast = Beast;
})(window.Rome);
