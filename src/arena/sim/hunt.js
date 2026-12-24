/**
 * A venatio: waves of animals come up through the hatches while hunters (the player and AI venatores of the Ludus
 * Matutinus) fight them with the venabulum, javelins and bow, using the scenery for cover. The same Fighter body as the
 * bouts, so wounds, stamina and guard work the same; a raised guard with the spear is the plant against a charge.
 * No three.js, no DOM.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules, angDiff = C.angDiff;
  const G = 9.8, EYE = 1.5;

  class HunterAI {
    constructor(f, rng, skill) { this.f = f; this.rng = rng; this.skill = skill; this.acc = 0; this.strafe = rng.chance(0.5) ? 1 : -1; this.mode = 'seek'; this.coolThrow = 0; this.pressLast = 0; }
    update(dt, hunt) {
      const f = this.f, cmd = f.cmd;
      if (f.state === 'down' || f.vitality <= 0) { cmd.mx = cmd.my = 0; cmd.guard = false; return; }
      this.coolThrow -= dt;
      // face the nearest live beast
      let tg = null, td = 1e9;
      for (const b of hunt.beasts) { if (!b.active) continue; const d = Math.hypot(b.x - f.x, b.y - f.y); if (d < td) { td = d; tg = b; } }
      if (!tg) { cmd.mx = cmd.my = 0; cmd.guard = false; cmd.faceTo = null; this._toward(hunt, 0.35, dt); return; }
      const lead = tg.moving ? Math.min(0.5, td / 25) : 0;
      cmd.faceTo = Math.atan2(tg.y + tg.vy * lead - f.y, tg.x + tg.vx * lead - f.x);
      this.acc += dt; if (this.acc < 0.1) return; this.acc -= 0.1;
      const rng = this.rng, charging = tg.state === 'charge' || tg.state === 'windup' && (tg.kind === 'boar' || tg.kind === 'bull' || tg.kind === 'lion');
      const edge = td - tg.r - f.r, beastToMe = Math.abs(angDiff(Math.atan2(f.y - tg.y, f.x - tg.x), tg.psi)) < 0.7;
      cmd.guard = false; cmd.mx = 0; cmd.my = 0; cmd.run = false;
      const hurt = f.vitality < 38;
      const prey = tg.def.behaviour === 'prey';
      // a javelin or an arrow from range
      if (this.coolThrow <= 0 && td > 5 && td < 24 && !hunt.arena.blocked(f.x, f.y, tg.x, tg.y) && f.state === 'idle') {
        if (f.ammo.jav > 0 && (prey ? td < 18 : true)) { hunt.throwJavelin(f, cmd.faceTo, hunt._aimPitch(f, tg, R.hunt.javelinSpeed), this.skill); this.coolThrow = rng.range(1.6, 2.6) / (0.6 + this.skill); }
        else if (f.ammo.arrow > 0 && td < R.hunt.arrowRange) { hunt.shootArrow(f, cmd.faceTo, hunt._aimPitch(f, tg, R.hunt.arrowSpeed), this.skill); this.coolThrow = rng.range(1.3, 2.2) / (0.6 + this.skill); }
      }
      if (prey) { if (td > 3 && f.ammo.jav + f.ammo.arrow === 0) cmd.my = 1; else if (td > 24) cmd.my = 1; return; }
      if (charging && td < 11 && beastToMe && (tg.kind === 'boar' || tg.kind === 'bull') && rng.chance(0.5 + 0.3 * this.skill)) { cmd.guard = true; return; }       // plant the spear
      if (charging && edge < 2.6 && beastToMe && f.stamina > 16 && rng.chance(0.55 + 0.3 * this.skill)) { cmd.mx = this.strafe; cmd.my = 0; f.press('dodge'); this.strafe = -this.strafe; return; }
      if (edge < 1.7 && tg.state !== 'stagger' && f.stamina > 12) { if (!hurt || rng.chance(0.5)) f.press('attack'); else cmd.my = -1; return; }
      if (edge < 1.7 && tg.state === 'stagger') { f.press('attack'); return; }
      if (hurt && td < 9) { cmd.my = -1; cmd.run = f.stamina > 20; return; }
      if (td < 6) { cmd.my = -0.7; cmd.mx = this.strafe * 0.5; return; }            // keep the beast at range while there are javelins
      if (f.ammo.jav + f.ammo.arrow === 0 && td > 2) { cmd.my = 1; cmd.run = td > 8; return; }
      if (td > 16) { cmd.my = 0.7; return; }
      cmd.mx = this.strafe * 0.4;
      if (rng.chance(0.15)) this.strafe = -this.strafe;
    }
    _toward(hunt, f, dt) {
      const cmd = this.f.cmd; // wander back to the middle between waves
      const dx = -this.f.x, dy = -this.f.y, d = Math.hypot(dx, dy);
      if (d > 10) { cmd.faceTo = Math.atan2(dy, dx); cmd.my = 0.6; } else cmd.my = 0;
    }
  }

  class Hunt {
    /** opts: { seed, hunters (AI count), player (a venator Fighter or null), waves (default rules.waves) } */
    constructor(arena, opts) {
      opts = opts || {};
      this.arena = arena; this.rng = new C.Rng(opts.seed || 1); this.events = []; this.time = 0; this.total = 0;
      this.waves = opts.waves || R.waves; this.waveIndex = -1; this.beasts = []; this.projectiles = []; this.kills = 0; this.beastsTotal = 0;
      this.hunters = []; this.ais = [];
      this.favour = 40; this.recentKills = [];
      this.autoRelease = opts.player ? R.hunt.release : 3.5;
      const n = opts.hunters != null ? opts.hunters : 3;
      if (opts.player) { opts.player.team = 1; this.hunters.push(opts.player); this.player = opts.player; this._ammo(opts.player); }
      for (let i = 0; i < n; i++) {
        const f = C.makeFighter('h' + i, 'venator', this.rng, { team: 1, ludus: 'Ludus Matutinus' });
        this.hunters.push(f); this._ammo(f);
        this.ais.push(new HunterAI(f, this.rng, this.rng.range(0.45, 0.85)));
      }
      this.hunters.forEach((h, i) => { const k = this.hunters.length, ang = Math.PI + ((i + 0.5) / k - 0.5) * 1.6; h.x = Math.cos(ang) * (arena.a - 3); h.y = Math.sin(ang) * (arena.b - 3) * 0.6; h.psi = Math.atan2(-h.y, -h.x); h.vitality = R.vitality.max; });
      this.phase = 'intro'; this.t = 0; this.ctx = { hunters: this.hunters, foes: [], events: this.events, rng: this.rng, arena, time: 0 };
      this.released = 0; this.relT = 0;
      this._nextWave();
    }
    _ammo(h) { h.ammo = { jav: R.hunt.javelins, arrow: R.hunt.arrows }; h.weaponKey = 'venabulum'; }

    get done() { return this.phase === 'done'; }
    takeEvents() { const e = this.events.slice(); this.events.length = 0; return e; }

    _nextWave() {
      this.waveIndex++;
      if (this.waveIndex > 0) for (const h of this.hunters) if (h.state !== 'down' && h.vitality > 0) {       // the harenarii bind wounds between waves
        h.vitality = Math.min(R.vitality.max, h.vitality + 20); h.stamina = R.stamina.max;
        for (const k of Object.keys(h.wounds)) if (h.wounds[k] > 0) { h.wounds[k]--; h.partDmg[k] = [0, R.vitality.thresholds[0], R.vitality.thresholds[1]][h.wounds[k]] - 0.01 + (h.wounds[k] ? 0.01 : 0); }
      }
      const arena = this.arena;
      arena.clearScenery(); this.beasts.length = 0; this.projectiles.length = 0;
      if (this.waveIndex >= this.waves.length) { this.phase = 'closing'; this.t = 0; return; }
      const w = this.waves[this.waveIndex], a = arena.a, b = arena.b, rng = this.rng;
      // scenery rises through the hatches, placed from the hatch table, never in the gates' lines
      const H = arena.hatches;
      if (w.scenery === 'rocks') for (const i of [2, 5, 8, 3, 4]) arena.addScenery({ x: H[i].x, y: H[i].y, r: 1.1 + rng.range(0, 0.5), kind: 'rock', rise: 0 });
      else if (w.scenery === 'silva') { const cx = 0, cy = b * 0.38; for (let i = 0; i < 7; i++) { const ang = (i / 7) * Math.PI * 2 + rng.range(-0.3, 0.3), rr = 2.4 + rng.range(0, 2.2); arena.addScenery({ x: cx + Math.cos(ang) * rr * 1.5, y: cy + Math.sin(ang) * rr, r: 0.55, kind: 'tree', rise: 0 }); } arena.addScenery({ x: a * 0.5, y: -b * 0.35, r: 1.3, kind: 'rock', rise: 0 }); }
      else if (w.scenery === 'monster') { arena.addScenery({ x: 0, y: 0, r: 2.6, kind: 'monster', rise: 0 }); arena.addScenery({ x: a * 0.45, y: b * 0.4, r: 1.2, kind: 'rock', rise: 0 }); arena.addScenery({ x: -a * 0.45, y: -b * 0.4, r: 1.2, kind: 'rock', rise: 0 }); }
      const hs = rng.shuffle(H.map((h, i) => i).filter((i) => !arena.scenery.some((o) => Math.hypot(H[i].x - o.x, H[i].y - o.y) < o.r + 1.5)));
      w.beasts.forEach((kind, i) => { const hatch = H[hs[i % hs.length]]; const be = new C.Beast(1000 * (this.waveIndex + 1) + i, kind, hatch); this.beasts.push(be); });
      // a bear wave of the monster prop: it opens and lets three out from the middle
      if (w.scenery === 'monster') this.beasts.forEach((be, i) => { if (be.kind === 'bear') { be.x = Math.cos(i * 2.1) * 2.9; be.y = Math.sin(i * 2.1) * 2.9; } });
      this.beastsTotal += this.beasts.length;
      this.phase = 'intro'; this.t = 0; this.released = 0; this.relT = 0; this.waveT = 0; this.signalled = false;
      this.events.push({ type: 'wave', index: this.waveIndex, name: w.name, beasts: w.beasts.slice(), scenery: w.scenery });
    }

    /** The player asks the staff to open the hatches now. */
    signal() { if (this.phase === 'intro' || this.phase === 'ready') { this.signalled = true; } }
    aliveBeasts() { return this.beasts.filter((b) => b.alive).length; }

    _aimPitch(f, tg, speed) {
      const d = Math.hypot(tg.x - f.x, tg.y - f.y), T = Math.max(0.05, d / (speed * 0.97)), dz = tg.def.h * 0.55 - EYE;
      return Math.atan2(dz / T + 0.5 * G * T, speed);
    }

    throwJavelin(h, yaw, pitch, skill) {
      if (!h.ammo || h.ammo.jav <= 0) return false;
      h.ammo.jav--; this._fire(h, yaw, pitch, R.hunt.javelinSpeed, 'jav', R.hunt.javelinDmg, skill);
      h.state === 'idle' && (h.swingKind = 'throw', h.swingT = 0);
      this.events.push({ type: 'throw', by: h, kind: 'jav' }); return true;
    }
    shootArrow(h, yaw, pitch, skill, charge) {
      if (!h.ammo || h.ammo.arrow <= 0) return false;
      h.ammo.arrow--; this._fire(h, yaw, pitch, R.hunt.arrowSpeed * (charge == null ? 1 : 0.6 + 0.4 * charge), 'arrow', R.hunt.arrowDmg * (charge == null ? 1 : 0.6 + 0.4 * charge), skill);
      this.events.push({ type: 'throw', by: h, kind: 'arrow' }); return true;
    }
    _fire(h, yaw, pitch, speed, kind, dmg, skill) {
      const err = skill == null ? 0 : (1 - skill) * 0.05 * (this.rng.next() - 0.5) * 2, y = yaw + err, p = pitch + err * 0.6;
      const c = Math.cos(p);
      this.projectiles.push({ kind, x: h.x, y: h.y, z: EYE, vx: Math.cos(y) * c * speed, vy: Math.sin(y) * c * speed, vz: Math.sin(p) * speed, owner: h, dmg, alive: true, landed: false, t: 0, px: h.x, py: h.y, pz: EYE });
    }

    _stepProjectiles(dt) {
      for (const p of this.projectiles) {
        if (!p.alive) continue;
        if (p.landed) {
          for (const h of this.hunters) if (h.vitality > 0 && Math.hypot(h.x - p.x, h.y - p.y) < 1.0) { if (p.kind === 'jav' ? h.ammo.jav < R.hunt.javelins : h.ammo.arrow < R.hunt.arrows) { if (p.kind === 'jav') h.ammo.jav++; else h.ammo.arrow++; p.alive = false; this.events.push({ type: 'pickup', by: h }); break; } }
          continue;
        }
        p.px = p.x; p.py = p.y; p.pz = p.z;
        p.t += dt; p.vz -= G * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        // beasts: the segment against a cylinder
        for (const b of this.beasts) {
          if (!b.active) continue;
          const dx = p.x - p.px, dy = p.y - p.py, l2 = dx * dx + dy * dy || 1e-9;
          let t = ((b.x - p.px) * dx + (b.y - p.py) * dy) / l2; t = Math.max(0, Math.min(1, t));
          const hx = p.px + dx * t, hy = p.py + dy * t, hz = p.pz + (p.z - p.pz) * t;
          if (Math.hypot(hx - b.x, hy - b.y) < b.r + 0.15 && hz > 0 && hz < b.def.h + 0.2) {
            b.receive({ dmg: p.dmg, from: p.owner, kind: 'ranged', thrown: true }, this.ctx); p.alive = false; break;
          }
        }
        if (!p.alive) continue;
        if (this.arena.blocked(p.px, p.py, p.x, p.y) && p.z < 2.4) { p.landed = true; p.vx = p.vy = p.vz = 0; continue; }
        if (p.z <= 0 || !this.arena.inside(p.x, p.y, 0)) { p.z = 0; p.landed = true; p.vx = p.vy = p.vz = 0; }
        if (p.t > 12) p.alive = false;
      }
      this.projectiles = this.projectiles.filter((p) => p.alive);
    }

    step(dt) {
      this.total += dt; this.t += dt; this.time += dt; this.ctx.time = this.time;
      const arena = this.arena;
      for (const h of this.hunters) h.mark();
      for (const b of this.beasts) b.mark();
      // beasts in the plan: the ones that count as foes of the hunters
      this.ctx.foes = this.beasts.filter((b) => b.active);
      if (this.phase === 'intro') {
        for (const o of arena.scenery) o.rise = Math.min(1, this.t / 2.5);
        for (const a of this.ais) a.f.cmd.my = 0;
        if (this.t >= (this.waveIndex === 0 ? 5 : 3)) { this.phase = 'ready'; this.t = 0; this.events.push({ type: 'ready', wave: this.waveIndex }); }
      } else if (this.phase === 'ready') {
        if (this.signalled || this.t >= this.autoRelease) { this.phase = 'active'; this.t = 0; this.released = 0; this.relT = 0; this.events.push({ type: 'release', wave: this.waveIndex }); }
      } else if (this.phase === 'active') {
        this.relT += dt;
        while (this.released < this.beasts.length && this.relT >= this.released * 1.1) { this.beasts[this.released].release(); this.events.push({ type: 'hatch', beast: this.beasts[this.released] }); this.released++; }
        if (this.released >= this.beasts.length && (this.aliveBeasts() === 0)) { this.phase = 'cleared'; this.t = 0; this.events.push({ type: 'cleared', wave: this.waveIndex }); }
        else if (this.t > R.hunt.timeout) { this.phase = 'cleared'; this.t = 0; this.events.push({ type: 'withdrawn', wave: this.waveIndex }); }
      } else if (this.phase === 'cleared') {
        if (this.t >= 4.5) this._nextWave();
      } else if (this.phase === 'closing') {
        if (this.t >= 3) { this.phase = 'done'; }
      }
      // the hunters
      if (this.phase !== 'closing' && this.phase !== 'done') {
        for (const a of this.ais) a.update(dt, this);
        for (const h of this.hunters) {
          h.step(dt, this.ctx);
          if (h.state === 'down') { if (!h._ev) { h._ev = true; this.events.push({ type: 'hunterDown', who: h }); } }
          arena.clamp(h, h.r);
        }
        for (let i = 0; i < this.hunters.length; i++) for (let j = i + 1; j < this.hunters.length; j++) C.separate(this.hunters[i], this.hunters[j]);
        for (const b of this.beasts) { b.step(dt, this.ctx); }
        for (let i = 0; i < this.beasts.length; i++) for (let j = i + 1; j < this.beasts.length; j++) { if (this.beasts[i].active && this.beasts[j].active) C.separate(this.beasts[i], this.beasts[j]); }
        this._stepProjectiles(dt);
      }
      // events that score
      for (const e of this.events) {
        if (e._seen) continue; e._seen = true;
        if (e.type === 'beastKill') {
          this.kills++; let gain = 4;
          if (e.thrown && e.moving) gain += 3;
          if (e.plant) gain += 4;
          const kind = e.beast.kind; if (!this.recentKills.includes(kind)) gain += 2; this.recentKills.push(kind); if (this.recentKills.length > 3) this.recentKills.shift();
          if (e.by && e.by === this.player) this.favour = Math.min(100, this.favour + gain); else this.favour = Math.min(100, this.favour + gain * 0.4);
          for (const h of this.hunters) if (h !== e.by && h.vitality < 50 && Math.hypot(h.x - e.beast.x, h.y - e.beast.y) < 5) { this.favour = Math.min(100, this.favour + 5); this.events.push({ type: 'save', by: e.by, saved: h }); }
        }
      }
      if (this.player && this.phase === 'active' && Math.hypot(this.player.vx, this.player.vy) < 0.4) this.favour = Math.max(0, this.favour - dt * 0.35);
      // all hunters down: the wave is lost, the staff carry them off, the hunt ends
      if (this.phase === 'active' && this.hunters.every((h) => h.state === 'down' || h.vitality <= 0)) { this.phase = 'closing'; this.t = 0; this.lost = true; this.events.push({ type: 'huntLost' }); }
    }
  }
  C.Hunt = Hunt; C.HunterAI = HunterAI;
})(window.Rome);
