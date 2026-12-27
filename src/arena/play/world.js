/**
 * The fight itself: bodies with weight, blows that are drawn back and land where they are aimed, shields that stop what lands on them,
 * breath, wounds, the gladiators' own moves and things thrown. The player, the opponents and the beasts are all an Actor and obey
 * the same rules. Plain numbers in the model's frame (x, y on the sand, z up); no three.js, no page.
 *
 * Each step an actor does what its `cmd` says: { fwd, side (-1..1), run, step, block, attack, skill, psi, pitch }. `attack`,
 * `step` and `skill` are presses and are used up. What a man is doing with his weapon is `act`: { kind, t, wind, rest, done }.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), K = (C.play = C.play || {}), R = K.rules, turn = C.angDiff;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Actor {
    constructor(o) {
      Object.assign(this, { name: '', kind: 'man', type: 'murmillo', team: 1, player: false, r: R.r, h: R.h, hp: 100, hold: 1, dmgMul: 1, tell: 0 }, o);
      this.max = this.hp; this.beast = this.kind === 'beast' ? R.beasts[this.type] : null;
      const T = C.rules.types[this.type];
      this.armour = T ? T.armour : null; this.weapon = T ? T.weapon : null; this.shield = T ? T.shield : 'none'; this.skill = R.skills[this.type] || null; this.pace = R.pace[this.type] || 1;
      this.x = this.y = this.z = this.px = this.py = this.pz = 0; this.vx = this.vy = this.vz = 0; this.kx = this.ky = 0; this.psi = this.ppsi = 0; this.pitch = 0; this.ground = true;
      this.breath = 100; this.restT = 0; this.act = null; this.blocking = false; this.blockT = 0; this.downT = 0; this.safeT = 0; this.stunT = 0; this.heldT = 0; this.stepT = 0; this.stepRest = 0; this.skillT = 0; this.pressT = 0; this.running = false;
      this.wounds = { head: 0, body: 0, arm: 0, legs: 0 }; this.marks = []; this.favour = R.favour.start; this.idleT = 0; this.last = ''; this.sameN = 0; this.gaveUp = false;
      this.net = this.skill && this.skill.id === 'net' ? 'hand' : null; this.ammo = { jav: R.javelin.n, arrow: R.bow.n };
      this.age = 0; this.hurtT = 9; this.hurtDmg = 0; this.holdT = 0; this.steadyT = 0; this.quick = null; this.deadT = 0; this.throwT = 9;
      this.stats = { hits: 0, blocks: 0, turned: 0, taken: 0, kills: 0 };
      this.cmd = { fwd: 0, side: 0, run: false, step: false, block: false, attack: false, skill: false, psi: 0, pitch: 0 };
    }
    get alive() { return this.hp > 0; }
    get arm() { return R.weapons[this.weapon]; }
    get reach() { return this.arm ? this.arm.reach : 0; }
    get speed2() { return Math.hypot(this.vx, this.vy); }
    get winded() { return this.breath < R.breath.low; }
    /** A man who has lost blood has less breath to call on. */
    get full() { return R.breath.least + (100 - R.breath.least) * clamp(this.hp / this.max, 0, 1); }
    /** The part of the shield's face a blow can land on, as it is held now, or null. */
    get cover() { const S = R.shields[this.shield]; return !S || !this.alive || this.kind !== 'man' ? null : this.blocking ? S.up : this.downT > 0 ? null : this.hang; }
    /** Where the shield hangs while it is not raised, or null. */
    get hang() { return this.quick && this.shield in this.quick.low ? this.quick.low[this.shield] : (R.shields[this.shield] || {}).low || null; }
    dist(o) { return Math.hypot(o.x - this.x, o.y - this.y); }
  }

  class World {
    constructor(arena, seed) { this.arena = arena; this.rng = new C.Rng(seed || 1); this.actors = []; this.shots = []; this.events = []; this.t = 0; this.live = false; this.gentle = false; this.quick = null; this.tires = R.tires; } // quick: R.quick for a fast fight; tires: whether it costs breath
    add(a) { a.quick = this.quick; this.actors.push(a); return a; }
    say(type, o) { this.events.push(Object.assign({ type }, o)); }
    take() { return this.events.splice(0); }
    foes(a) { return this.actors.filter((b) => b.team && a.team && b.team !== a.team && b.alive && !b.away); }

    step(dt) {
      this.t += dt;
      for (const a of this.actors) { a.px = a.x; a.py = a.y; a.pz = a.z; a.ppsi = a.psi; }
      for (const a of this.actors) if (!a.away) this._actor(a, dt);
      for (let i = 0; i < this.actors.length; i++) for (let j = i + 1; j < this.actors.length; j++) { const a = this.actors[i], b = this.actors[j]; if (a.alive && b.alive && !a.away && !b.away && Math.abs(a.z - b.z) < 1.2) C.separate(a, b); }
      for (const a of this.actors) if (!a.away && this.arena.clamp(a, a.r)) a.wallT = this.t;
      this._shots(dt);
    }

    _tire(a, n) { if (!this.tires) return; if (this.easy && a.player) n *= 0.5; if (a.quick) n *= a.quick.breath; a.breath = Math.max(0, a.breath - n); a.restT = R.breath.rest; }
    _actor(a, dt) {
      const c = a.cmd, M = R.move, B = R.breath;
      a.age += dt; a.hurtT += dt; a.throwT += dt;
      if (a.holdT > 0) { a.holdT -= dt; return; }
      for (const k of ['steadyT', 'safeT', 'stunT', 'heldT', 'skillT', 'downT', 'stepRest', 'pressT']) if (a[k] > 0) a[k] = Math.max(0, a[k] - dt);
      if (!a.alive || (!this.live && a.team)) { if (!a.alive) a.deadT += dt; c.fwd = c.side = 0; c.attack = c.step = c.skill = c.block = false; if (!a.alive) a.act = null; }
      if ((a.idleT += dt) > R.favour.idle && this.live) a.favour = Math.max(0, a.favour - R.favour.fade * dt);
      if (a.alive) { a.psi = c.psi; a.pitch = c.pitch; }

      // the shield. Raising it in the middle of drawing back gives the blow up
      const up = a.kind === 'man' && a.stunT <= 0 && a.downT <= 0 && a.heldT <= 0 && (c.block || a.pressT > 0) && (!a.act || !a.act.done || a.act.t > a.act.wind + a.act.rest * 0.55);
      if (up && a.act) a.act = null;
      if (up && !a.blocking) a.blockT = 0;
      a.blocking = up; a.blockT += dt;

      // the legs. A body has weight: it takes a moment to start and to stop
      const stuck = a.heldT > 0 || a.stunT > 0.12;
      let f = stuck ? 0 : c.fwd, s = stuck ? 0 : c.side; const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
      a.running = !!c.run && f > 0.3 && !a.blocking && !a.act && !stuck && !a.winded;
      let v = a.beast ? (a.speed || a.beast.speed) * (0.62 + 0.38 * (a.hp / a.max)) : (a.running ? M.run : M.walk) * a.pace * (1 - 0.1 * Math.min(2, a.wounds.legs));
      if (!a.beast) { if (f < 0) v *= M.back; else if (f === 0) v *= M.side; if (a.quick) v *= a.quick.move; if (a.blocking) v *= a.pressT > 0 ? a.skill.speed : R.guard.slow; if (a.act) v *= (a.quick && a.quick.striking) || 0.55; if (a.winded) v *= 0.8; }
      const cp = Math.cos(a.psi), sp = Math.sin(a.psi);
      if (a.pressT > 0) { f = 1; s *= 0.4; }
      let wx = (cp * f + sp * s) * v, wy = (sp * f - cp * s) * v;
      if (a.stepT > 0) { a.stepT -= dt; wx = a.stepX * M.step; wy = a.stepY * M.step; a.vx = wx; a.vy = wy; if (a.stepT <= 0) { a.vx *= 0.35; a.vy *= 0.35; } }
      const Q = a.quick || {}, grip = (a.ground ? M.grip * (Q.grip || 1) : 0) * dt, dx = wx - a.vx, dy = wy - a.vy, dl = Math.hypot(dx, dy);
      if (dl <= grip) { a.vx = wx; a.vy = wy; } else if (a.stepT <= 0) { a.vx += (dx / dl) * grip; a.vy += (dy / dl) * grip; }

      if (c.step) {
        c.step = false;
        if (a.heldT > 0) { a.heldT = Math.max(0, a.heldT - R.skills.retiarius.struggle); this.say('struggle', { who: a }); }
        else if (a.stunT <= 0 && a.stepRest <= 0 && a.breath > B.low && !(a.act && a.act.done === false && a.act.t > a.act.wind * 0.6)) {
          let x = cp * f + sp * s, y = sp * f - cp * s; const q = Math.hypot(x, y); if (q < 0.2) { x = -cp; y = -sp; } else { x /= q; y /= q; }
          a.stepX = x; a.stepY = y; a.stepT = M.stepFor; a.stepRest = M.stepFor + M.stepRest * (Q.stepRest || 1); a.act = null; this._tire(a, B.step); this.say('step', { who: a });
        }
      }
      const drag = Math.exp(-M.drag * dt); a.kx *= drag; a.ky *= drag; a.x += (a.vx + a.kx) * dt; a.y += (a.vy + a.ky) * dt;
      if (!a.ground) { a.vz -= M.gravity * dt; a.z += a.vz * dt; if (a.z <= 0) { a.z = 0; a.ground = true; a.vz = 0; this.say('land', { who: a }); } }

      if (a.kind === 'man') {
        if (!this.tires) a.breath = 100;
        else if (a.running && a.speed2 > 1) this._tire(a, B.run * dt); if (this.tires && a.blocking && a.pressT <= 0) a.breath = Math.max(0, a.breath - B.hold * dt);
        if (!this.tires) a.restT = 0; else if ((a.restT -= dt) <= 0) a.breath = Math.min(a.full, a.breath + (a.blocking ? B.guardBack : B.back) * (a.speed2 > 2 ? 0.6 : 1) * dt); else if (a.breath > a.full) a.breath = a.full;
        this._act(a, dt);
      }
      if (a.pressT > 0) for (const b of this.foes(a)) if (a.dist(b) < 1.25 && Math.abs(turn(Math.atan2(b.y - a.y, b.x - a.x), a.psi)) < 0.9) { a.pressT = 0; this._shoved(a, b, 4); break; }
    }

    // ---- blows ---------------------------------------------------------------------------------------------------------
    /** Goes on with what the weapon is doing, or begins what is asked for. A press during the last moment of a blow is kept for the next. */
    _act(a, dt) {
      const c = a.cmd, A = a.act;
      if (A) {
        A.t += dt;
        if (!A.done && A.t >= A.wind) { A.done = true; this._land(a, A); }
        if (A.t >= A.wind + A.rest) a.act = null; else { if (A.wind + A.rest - A.t > ((a.quick && a.quick.keeps) || 0.2)) c.attack = c.skill = false; return; }
      }
      if (!this.live || !a.alive) return;
      const free = a.arm && a.stunT <= 0 && a.heldT <= 0 && !a.blocking && a.stepT <= 0;
      if (c.skill) { c.skill = false; if (a.skill && a.skillT <= 0 && a.stunT <= 0 && a.heldT <= 0 && a.breath > R.breath.low) this._move(a); if (a.act) return; }
      if (c.attack && (free || a.blocking)) { c.attack = false; if (free) this._begin(a, 'strike', a.arm.wind, a.arm.rest, R.breath.strike); }
    }
    _begin(a, kind, wind, rest, breath) {
      const slow = (1 + R.blow.slow * clamp(1 - a.breath / 45, 0, 1)) * (1 + 0.1 * Math.min(2, a.wounds.arm));
      if (a.quick) { wind *= a.quick.wind; rest *= a.quick.rest; }
      a.act = { kind, t: 0, wind: wind * slow + a.tell, rest: rest * slow, done: false, weak: a.winded, back: !!(a.quick && a.quick.turns && a.act0 && !a.act0.back && this.t - a.act0.at < 1.1) }; a.act0 = { back: a.act.back, at: this.t }; this._tire(a, breath); this.say('swing', { who: a, kind });
    }
    _move(a) {
      const S = a.skill;
      if (S.id === 'net') { if (a.net !== 'hand') return; } else if (S.id === 'press') { a.pressT = S.time; a.act = null; this._tire(a, R.breath.move); }
      a.skillT = S.cool; if (S.id !== 'press') this._begin(a, S.id, S.wind, S.rest, R.breath.move); this.say('skill', { who: a, id: S.id });
    }

    /** What an actor looks at within `reach`: { who, d, u (to its left), z, side } of the point where the line of sight passes nearest the middle of its body, or null. */
    aimed(a, reach, wide) {
      const cp = Math.cos(a.pitch), dx = Math.cos(a.psi) * cp, dy = Math.sin(a.psi) * cp, dz = Math.sin(a.pitch), ez = a.z + R.eye, A = dx * dx + dy * dy || 1e-9;
      let best = null, bt = 1e9;
      for (const b of this.foes(a)) {
        const r = b.r + (wide == null ? R.blow.aim : wide), ox = a.x - b.x, oy = a.y - b.y, B = ox * dx + oy * dy, D = B * B - A * (ox * ox + oy * oy - r * r);
        if (D < 0) continue;
        const t0 = Math.max(0, (-B - Math.sqrt(D)) / A), tm = Math.max(t0, -B / A);
        if (tm <= 0 || t0 * Math.sqrt(A) > reach || t0 > bt || this.arena.blocked(a.x, a.y, b.x, b.y)) continue;
        const z = ez + dz * t0 - b.z; if (z < -0.12 || z > b.h + 0.12) continue;
        bt = t0; const mx = a.x + dx * tm - b.x, my = a.y + dy * tm - b.y;
        best = { who: b, d: t0, u: -mx * Math.sin(b.psi) + my * Math.cos(b.psi), z: clamp(z, 0.05, b.h) };
      }
      return best;
    }
    /** The part of a man a blow at (u, z) comes to: his shield if it is there and he faces it, or a part of the body. */
    part(b, u, z, from) {
      const V = b.cover, facing = Math.abs(turn(Math.atan2(from.y - b.y, from.x - b.x), b.psi)) < R.guard.arc;
      if (V && facing && Math.abs(u - V[0]) < V[1] && z > V[2] && z < V[3]) return 'shield';
      return z > R.zones.head ? 'head' : z < R.zones.legs ? 'legs' : u < R.zones.arm ? 'arm' : 'body';
    }

    _land(a, A) {
      const cp = Math.cos(a.psi), sp = Math.sin(a.psi), S = a.skill;
      if (A.kind === 'net') { a.net = 'gone'; this._shot(a, 'net', S.speed, S.up, 0); return; }
      if (!this.foes(a).some((b) => a.dist(b) < a.r + b.r + 0.8)) { a.kx += cp * R.blow.forward; a.ky += sp * R.blow.forward; } // a step into the blow, if there is room for it
      if (A.kind === 'shove') { const b = this.foes(a).find((o) => a.dist(o) < S.reach + 0.2 && Math.abs(turn(Math.atan2(o.y - a.y, o.x - a.x), a.psi)) < 0.8); if (b) this._shoved(a, b, S.dmg); else { this._tire(a, R.breath.miss); this.say('miss', { who: a }); } return; }
      const W = a.arm, lunge = A.kind === 'lunge', T = this.aimed(a, W.reach + (lunge ? S.reach : 0));
      if (!T) { this._tire(a, R.breath.miss); A.rest *= 1.15; this.say('miss', { who: a }); return; }
      const dmg = W.dmg * (A.kind === 'hook' || lunge ? S.dmg : 1) * (A.weak ? R.blow.soft : 1) * a.dmgMul;
      this.hurt(T.who, { by: a, dmg, u: T.u, z: T.z, round: A.kind === 'hook', act: A, trick: A.kind });
    }
    _shoved(a, b, dmg) {
      this._push(b, a, 5.2); b.act = null; b.stunT = Math.max(b.stunT, 0.38);
      if (b.blocking || b.shield !== 'none') { b.blocking = false; b.downT = R.breath.beaten; } this._tire(b, 16);
      b.hp -= Math.min(dmg * a.dmgMul, Math.max(0, b.hp - 1)); this._favour(a, 'move', R.favour.move); this.say('shoved', { who: b, by: a });
    }

    /** A blow, a shot or a beast reaches `b` at (u, z). h = { by, dmg, u, z, round, act, shot, beast, push, trick }. Returns what came of it. */
    hurt(b, h) {
      if (!b.alive || b.safeT > 0) return 'safe';
      const a = h.by, from = h.from || a; let dmg = h.dmg * (this.gentle && b.player ? 0.3 : 1), part = null;
      if (b.kind === 'man') {
        part = h.beast ? (b.blocking && Math.abs(turn(Math.atan2(from.y - b.y, from.x - b.x), b.psi)) < R.guard.arc ? 'shield' : 'body') : this.part(b, h.u, h.z, from);
        if (part === 'shield' && h.round) part = 'body';
        if (part === 'shield') {
          const fresh = b.blocking && b.blockT < R.blow.fresh && (b.player || !b.quick) && !h.shot && !h.beast; b.stats.blocks++; a.favour += 0.5;
          if (h.beast) { this._tire(b, R.beastGuard.breath); dmg *= 1 - R.beastGuard.stop[b.shield]; this._push(b, from, h.push * 0.7); this.say('block', { who: b, by: a, z: 1.1 }); if (dmg > 1) this._wound(b, a, 'arm', dmg, h); return 'block'; }
          if (fresh) { // the blade slides off and the other stands open
            b.stats.turned++; if (h.act) h.act.rest += R.blow.turned * (a.quick ? a.quick.turned : 1); a.stunT = Math.max(a.stunT, 0.3); this._favour(b, 'turned', R.favour.turned); this._jolt(a, b, 'block'); this.say('turned', { who: b, by: a, z: h.z }); return 'turned';
          }
          if (h.act) h.act.rest += R.blow.stopped; this._favour(b, 'stopped', R.favour.stopped); this._jolt(a, b, 'block'); this.say('block', { who: b, by: a, z: h.z });
          if (b.blocking) { this._tire(b, (b.shield === 'none' ? R.breath.shaft : R.breath.block) * clamp(h.dmg / 21, 0.5, 1.6) * (b.quick && !b.player ? b.quick.blocked : 1)); if (b.breath <= 0) { b.blocking = false; b.downT = R.breath.beaten; this.say('beaten', { who: b, by: a }); } }
          this._push(b, from, 0.5); return 'block';
        }
        dmg *= R.zones.dmg[part] * (1 - b.armour[part]);
        if (b.armour[part] > 0.55) this.say('glance', { who: b, by: a, z: h.z });
      }
      this._wound(b, a, part || 'body', dmg, h); return 'hit';
    }
    _wound(b, a, part, dmg, h) {
      const q = b.player ? null : b.quick; b.hp -= dmg; b.safeT = 0.22; b.hurtT = 0; b.hurtDmg = dmg; b.hurtFrom = Math.atan2((h.from || a).y - b.y, (h.from || a).x - b.x); b.idleT = 0; b.stats.taken++; a.stats.hits++; b.lastPart = part;
      if (dmg > 9) { b.wounds[part]++; b.marks.push({ part, u: h.u || 0, z: h.z || 1.1 }); }
      if (dmg > 6 && b.steadyT <= 0) { if (q) b.steadyT = q.steady; // he cannot be thrown out again at once, and strikes back
        if (b.act && !b.act.done && b.kind === 'man') b.act = null; b.stunT = Math.max(b.stunT, R.blow.stagger * (q ? q.stagger : 1) * Math.min(1, dmg / 20) * b.hold); }
      this._push(b, h.from || a, (h.push || R.blow.push * (q ? q.push : 1)) * Math.min(1.2, 0.4 + dmg / 30));
      this.say('hit', { who: b, by: a, dmg, part, z: h.z || 1.1, shot: !!h.shot, beast: !!h.beast }); this._favour(a, h.trick || 'hit', h.trick && h.trick !== 'strike' ? R.favour.move : R.favour.hit);
      if (!h.shot) this._jolt(a, b, b.hp <= 0.01 ? 'fall' : 'hit');
      if (b.hp <= 0.01) { b.hp = 0; b.blocking = false; b.heldT = 0; b.act = null; a.stats.kills++; this.say('fall', { who: b, by: a }); }
    }
    /** Steel meets something: for a moment neither goes on. Only where the player is in it, who feels it. */
    _jolt(a, b, kind) { if (a.player || b.player) a.holdT = b.holdT = R.jolt[kind]; }
    _push(b, from, k) { const dx = b.x - from.x, dy = b.y - from.y, d = Math.hypot(dx, dy) || 1; b.vx *= 0.5; b.vy *= 0.5; b.kx += (dx / d) * k * b.hold; b.ky += (dy / d) * k * b.hold; }
    /** A man who raises a finger has lost, but keeps his feet. */
    giveUp(a) { if (!a.alive) return; a.gaveUp = true; a.hp = 0; a.act = null; a.blocking = false; this.say('fall', { who: a, by: a, gaveUp: true }); }

    // ---- things thrown -----------------------------------------------------------------------------------------------
    _shot(a, kind, speed, up, dmg) {
      const cp = Math.cos(a.pitch), fx = Math.cos(a.psi), fy = Math.sin(a.psi), s = { kind, by: a, dmg: dmg * a.dmgMul, x: a.x + fx * 0.5, y: a.y + fy * 0.5, z: a.z + R.eye - 0.12, vx: fx * cp * speed, vy: fy * cp * speed, vz: Math.sin(a.pitch) * speed + up, t: 0, down: false, on: null };
      this.shots.push(s); return s;
    }
    throwJavelin(a) { if (a.ammo.jav <= 0 || !this.live || a.stunT > 0) return false; a.ammo.jav--; a.throwT = 0; this._tire(a, R.breath.strike); this._shot(a, 'javelin', R.javelin.speed, R.javelin.up, R.javelin.dmg); this.say('throw', { who: a }); return true; }
    shootArrow(a, draw) { const B = R.bow; if (a.ammo.arrow <= 0 || draw < B.least || !this.live) return false; const k = clamp(draw / B.draw, 0, 1); a.ammo.arrow--; this._shot(a, 'arrow', B.speed * (0.4 + 0.6 * k), 0.5, B.dmg * (0.3 + 0.7 * k)); this.say('throw', { who: a }); return true; }
    _shots(dt) {
      for (const s of this.shots) {
        s.t += dt;
        if (s.on) { s.x = s.on.x; s.y = s.on.y; if (s.on.heldT <= 0) { s.on = null; s.down = true; s.z = 0; s.t = 0; } continue; }
        if (s.down) { this._pick(s); continue; }
        s.vz -= R.shotGravity * dt; const n = 3, h = dt / n;
        for (let i = 0; i < n && !s.down && !s.on && !s.gone; i++) {
          s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
          const wide = s.kind === 'net' ? R.skills.retiarius.r : 0.1;
          for (const b of this.foes(s.by)) {
            if (Math.hypot(b.x - s.x, b.y - s.y) > b.r + wide || s.z < b.z - 0.1 || s.z > b.z + b.h + 0.15) continue;
            if (s.kind === 'net') { if (b.pressT > 0) { s.down = true; s.z = 0; s.t = 0; this.say('block', { who: b, by: s.by, z: 1.1 }); break; } b.heldT = R.skills.retiarius.hold; b.act = null; b.blocking = false; b.vx = b.vy = 0; s.on = b; this._favour(s.by, 'move', R.favour.move); this.say('net', { who: b, by: s.by }); break; }
            const mx = s.x - b.x, my = s.y - b.y; b.safeT = 0; this.hurt(b, { by: s.by, dmg: s.dmg, u: -mx * Math.sin(b.psi) + my * Math.cos(b.psi), z: s.z - b.z, shot: true, from: { x: s.x - s.vx, y: s.y - s.vy }, trick: 'shot' });
            if (s.kind === 'arrow') s.gone = true; else { s.down = true; s.z = 0; s.t = 0; } break;
          }
          if (s.z <= 0.03) { s.z = 0; s.down = true; s.t = 0; } else if (!this.arena.inside(s.x, s.y, 0)) { this.arena.clamp(s, 0.5); s.z = 0; s.down = true; s.t = 0; }
          else if (this.arena.blocked(s.x, s.y, s.x, s.y) && s.z < 2.4) { this.arena.clamp(s, 0.4); s.z = 0; s.down = true; s.t = 0; }
        }
      }
      this.shots = this.shots.filter((s) => !s.gone);
    }
    _pick(s) {
      const a = s.by;
      if (s.t < 0.35 || !a.alive || Math.hypot(a.x - s.x, a.y - s.y) > 1.1) return;
      if (s.kind === 'net') a.net = 'hand'; else if (s.kind === 'javelin') a.ammo.jav++; else a.ammo.arrow++;
      s.gone = true; this.say('picked', { who: a, kind: s.kind });
    }

    /** The crowd likes courage and variety: the same thing over and over is worth less. */
    _favour(a, trick, n) { if (a.kind !== 'man') return; a.sameN = a.last === trick ? a.sameN + 1 : 0; a.last = trick; a.idleT = 0; a.favour = Math.min(100, a.favour + n * (a.sameN > 2 ? R.favour.same : 1)); }
  }

  K.Actor = Actor; K.World = World;
})(window.Rome);
