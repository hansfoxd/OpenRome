/**
 * Who moves the others: a gladiator (or a hunter beside the player), who circles, closes in for a blow or two and falls back to breathe, and the beasts. A brain only writes its actor's `cmd`,
 * as the player's keys do, so it is bound by the same rules. No three.js, no page.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), K = (C.play = C.play || {}), R = K.rules, turn = C.angDiff;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Fighter {
    constructor(a, world, level) {
      this.a = a; this.w = world; this.rng = world.rng; this.L = Object.assign({}, R.levels[level] || level); a.dmgMul = this.L.dmg; if (world.quick) this.L.pause = this.L.pause.map((v) => v * world.quick.pause); a.tell = this.L.tell;
      this.seen = []; this.side = this.rng.chance(0.5) ? 1 : -1; this.sideT = 0; this.think = 0; this.wait = this.rng.range(0.5, 1.4); this.mode = 'round'; this.modeT = 0; this.left = 0; this.guardT = 0; this.seenAct = null; this.at = [0, 1.15]; this.off = [0, 0];
      this.still = false; this.calm = false; // calm: blows only now and then, for the warm-up
    }
    /** Where to strike: the part that is open now and matters most, as well as this one can judge. */
    _pick(foe) {
      const a = this.a, L = this.L, rng = this.rng, Z = R.zones.dmg;
      if (foe.beast) { this.at = [0, foe.h * 0.6]; this.off = [0, 0]; return; }
      let bv = -1;
      for (const [u, z] of [[-0.08, 1.2], [0.1, 1.2], [-0.08, 1.35], [0, 1.6], [-0.27, 1.12], [-0.13, 0.55], [0.13, 0.6]]) {
        const p = this.w.part(foe, u, z, a), v = (p === 'shield' ? 0.06 : Z[p] * (1 - foe.armour[p])) * (1 + rng.range(-1, 1) * (1.15 - L.eye)); if (v > bv) { bv = v; this.at = [u, z]; }
      }
      this.off = [rng.range(-1, 1) * L.miss * 1.4, rng.range(-1, 1) * L.miss];
    }
    step(dt) {
      const a = this.a, c = a.cmd, w = this.w, L = this.L, rng = this.rng;
      let foe = null, fd = 1e9; for (const b of w.foes(a)) { const d = a.dist(b); if (d < fd) { fd = d; foe = b; } }
      c.fwd = c.side = 0; c.block = false; c.run = false;
      if (!a.alive || !foe || !w.live) { this.seen.length = 0; if (foe) c.psi = Math.atan2(foe.y - a.y, foe.x - a.x); return; }
      // it acts on a picture that is a little old
      this.seen.push([foe.x, foe.y]); const back = Math.round((L.lag * 0.5) / dt); if (this.seen.length > back + 1) this.seen.shift();
      const s = this.seen[0], d = fd - foe.r, reach = a.reach, theirs = foe.beast ? 2.2 : foe.reach || 1.6;
      const tx = s[0] - Math.sin(foe.psi) * (this.at[0] + this.off[0]), ty = s[1] + Math.cos(foe.psi) * (this.at[0] + this.off[0]), to = Math.atan2(ty - a.y, tx - a.x);
      const mine = w.shots.find((x) => x.by === a && x.down && x.kind === 'net'), goal = mine && foe.heldT <= 0 && (fd > 3.4 || Math.hypot(mine.x - a.x, mine.y - a.y) < Math.hypot(mine.x - foe.x, mine.y - foe.y) - 0.5) ? mine : null;
      const da = turn(to, c.psi); c.psi += clamp(da, -L.turn * dt, L.turn * dt); c.pitch = Math.atan2(this.at[1] + this.off[1] + foe.z - a.z - R.eye, Math.max(0.5, fd - foe.r));
      if (a.heldT > 0) { if (rng.chance(dt * (2.5 + 5 * L.eye))) c.step = true; return; }
      if (this.still) return;

      // what the other does, once it has been seen: cover, or spring back
      const A = foe.act, threat = A && !A.done && A.kind !== 'net' && d < theirs + 0.55;
      if (threat && this.seenAct !== A && A.t > L.lag * 0.55) { this.seenAct = A; if (rng.chance(L.block) && !a.act && a.breath > 8) this.guardT = A.wind - A.t + rng.range(0.12, 0.4); else if (rng.chance(L.step) && !a.act) c.step = true; }
      if (foe.beast && foe.telling && d < 5) { if (rng.chance(dt * 6 * L.step)) { c.side = this.side; c.step = true; } else this.guardT = 0.25; }
      if (this.calm) this.guardT = 0; // the trainer only strikes, at the middle of the shield
      if (this.guardT > 0) { this.guardT -= dt; c.block = true; if (a.shield !== 'none' && threat) c.fwd = 0; }

      if ((this.sideT -= dt) <= 0) { this.sideT = rng.range(0.9, 2.4); if (rng.chance(0.45)) this.side = -this.side; }
      this.modeT -= dt; this.wait -= dt;
      const tired = a.breath < 26, open = foe.stunT > 0.1 || foe.downT > 0 || foe.heldT > 0 || (A && A.done && A.wind + A.rest - A.t > (w.quick ? w.quick.open : 0.35)) || foe.winded;
      if (this.mode === 'round' && !tired && !this.calm && (this.wait <= 0 || (open && rng.chance(dt * 7 * L.eye)))) { this.mode = 'in'; this.modeT = 2.2; this.left = 1 + (rng.chance(L.row) ? 1 : 0) + (rng.chance(L.row * 0.4) ? 1 : 0); this._pick(foe); }
      if (this.calm && this.wait <= 0 && this.mode === 'round') { this.mode = 'in'; this.modeT = 2.5; this.left = 1; this.at = [0.05, 1.15]; this.off = [0, 0]; }
      const S = a.skill, ready = S && a.skillT <= 0 && a.breath > 40 && !a.act && !this.calm;
      if (ready && (this.think -= dt) <= 0) {
        this.think = rng.range(0.2, 0.45);
        if (rng.chance(L.skill) && Math.abs(da) < 0.3 && ((S.id === 'shove' && fd < 1.55) || (S.id === 'hook' && d < reach - 0.1 && foe.blocking) || (S.id === 'net' && a.net === 'hand' && d > 1.2 && d < 4.2) || (S.id === 'press' && fd > 1.9 && fd < 4.5) || (S.id === 'lunge' && d > reach - 0.1 && d < reach + 0.55))) { c.skill = true; this._pick(foe); }
      }
      const away = () => { this.mode = 'round'; this.wait = this.calm ? 1.6 : rng.range(L.pause[0], L.pause[1]) * (tired ? 2 : 1); };
      if (goal) { const g = Math.atan2(goal.y - a.y, goal.x - a.x) - c.psi; c.fwd = Math.cos(g); c.side = -Math.sin(g); return; }
      if (this.mode === 'in') {
        c.fwd = d > reach * 0.8 ? 1 : d < reach * 0.45 ? -0.5 : 0; c.side = this.side * 0.25; c.run = d > (w.quick ? 2.6 : 4.5);
        if (d < reach - 0.12 && !a.act && this.guardT <= 0 && Math.abs(da) < 0.16) { if (!foe.beast && !this.calm) this._pick(foe); c.attack = true; if (--this.left <= 0) away(); }
        if (this.modeT <= 0 || tired) away();
      } else { // round the other, just out of reach, and breathing
        const keep = Math.max(theirs, reach) + (tired ? 0.9 : 0.35); c.fwd = clamp((d - keep) * 1.6, -1, 1); c.side = this.side * 0.6; c.run = d > (w.quick ? 3.5 : 6) && !tired;
        if (a.shield !== 'none' && a.breath > 30 && d < theirs + 0.3 && rng.chance(dt * 5 * L.block)) this.guardT = rng.range(0.4, 1);
      }
    }
  }

  /** A beast: `telling` while it gathers itself, `bite` while it can hurt. */
  class Beast {
    constructor(a, world) { this.a = a; this.w = world; this.D = a.beast; this.rng = world.rng; this.state = 'come'; this.t = 0; this.side = this.rng.chance(0.5) ? 1 : -1; this.lim = 1; a.telling = false; }
    set(s, lim) { this.state = s; this.t = 0; this.lim = lim || 1; this.bit = false; this.a.telling = s === 'tell'; }
    step(dt) {
      const a = this.a, c = a.cmd, w = this.w, D = this.D, rng = this.rng; this.t += dt;
      c.fwd = c.side = 0; a.speed = D.speed;
      if (!a.alive) return;
      let foe = null, fd = 1e9; for (const b of w.foes(a)) { const d = a.dist(b); if (d < fd) { fd = d; foe = b; } }
      if (!foe) return;
      const to = Math.atan2(foe.y - a.y, foe.x - a.x), d = fd - a.r - foe.r;
      const face = (g, k) => { c.psi += clamp(turn(g, c.psi), -k * dt, k * dt); };
      if (a.heldT > 0) { this.set('come'); return; }
      if (a.hurtT < 0.3 && this.state === 'tell' && a.hold >= 0.6) this.set('round', 0.5); // a blow puts it off
      if (D.way === 'flee') {
        const m = w.arena.metric(a.x, a.y, 3); let g = d < 9 ? to + Math.PI : c.psi + Math.sin(a.age * 0.7) * 0.4;
        if (m > 0.8) g = Math.atan2(-a.y, -a.x) + this.side * 0.9;
        face(this._clear(g), 6); c.fwd = d < 12 || m > 0.8 ? 1 : 0.35; a.speed = D.speed * Math.max(0.25, 1 - a.age / 60); return; // it tires, so that it can be caught in the end
      }
      switch (this.state) {
        case 'come': {
          const busy = w.actors.filter((b) => b !== a && b.alive && b.telling).length >= 2;
          face(this._clear(to), 5); c.fwd = 1;
          if (D.way === 'charge' ? (d < 13 && d > 4) || this.t > 5 : d < (D.way === 'maul' ? 1.2 : 4.2)) { if (busy) this.set('round', 0.8); else this.set('tell'); } else if (D.way === 'charge' && d <= 4) this.set('round', 1.1);
          break;
        }
        case 'tell': face(to, D.way === 'charge' ? 4 : 7); if (D.way === 'charge') c.fwd = -0.12; if (this.t > D.tell) { this.set('go', D.way === 'charge' ? 1.7 : D.way === 'maul' ? 0.4 : 0.6); if (D.way === 'pounce') { a.vz = 3.4; a.ground = false; a.vx = Math.cos(c.psi) * D.run; a.vy = Math.sin(c.psi) * D.run; } w.say('lunge', { who: a }); } break;
        case 'go':
          if (D.way === 'charge') face(to, 0.8); a.speed = D.run; c.fwd = 1;
          if (!this.bit && d < 0.5 && Math.abs(turn(to, c.psi)) < 0.9) {
            this.bit = true; w.hurt(foe, { by: a, dmg: D.dmg * a.dmgMul, push: D.way === 'charge' ? 4.5 : 2, beast: true });
            if (D.way !== 'charge') this.set('round', D.rest);
          }
          if (this.state === 'go' && D.way === 'charge' && a.wallT > w.t - 0.03 && this.t > 0.2) { this.set('dazed', 1.6); w.say('crash', { who: a }); } else if (this.state === 'go' && this.t > this.lim) this.set('round', D.rest || 1.4);
          break;
        case 'dazed': if (this.t > this.lim) this.set('round', 0.6); break;
        default: { // round: off to the side until it comes again
          const far = D.way === 'charge' ? 8 : 5; face(this._clear(to + this.side * (d < far ? 2.2 : 1.3)), 5); c.fwd = 0.8;
          if (this.t > this.lim) { if (rng.chance(0.4)) this.side = -this.side; this.set('come'); }
        }
      }
    }
    /** The heading, bent round the rocks and trees in the way. */
    _clear(g) {
      const a = this.a, ar = this.w.arena;
      for (const k of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const h = g + k * this.side; if (!ar.blocked(a.x, a.y, a.x + Math.cos(h) * 3.2, a.y + Math.sin(h) * 3.2)) return h; }
      return g;
    }
  }
  K.brains = { Fighter, Beast };
})(window.Rome);
