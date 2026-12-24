/**
 * The drivers. Each AI car has a style from the sources (Wikipedia, Diocles): the `leader` takes the lead from the gate
 * (815 of his wins), the `closer` waits and strikes late, the `blocker` holds a lane for his faction, the `bruiser` rides
 * the inside and crowds rivals toward the spina. Same physics as the player; no rubber band.
 *
 * What separates them is when they spend their horses. Each style has a `budget`: the stamina it means to have left with a
 * given share of the race to run. A leader spends early and must hold on; a closer rides in the shelter of the car ahead
 * (`follow`), which rests his team, and spends all of it in the last part of the race (`strike`).
 *
 * Steering is pure pursuit on a lane (a rounded rectangle round the spina). Speed is planned from the lane's curvature
 * ahead, so a driver brakes for the meta and a careless one (low skill) sometimes does not brake enough.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});

  const STYLES = {
    leader:  { lane: 6.5, whipEarly: true,  follow: false, strike: 0,    budget: 0.60 },
    closer:  { lane: 6.8, whipEarly: false, follow: true,  strike: 0.45, budget: 0.75 },
    blocker: { lane: 7.6, whipEarly: false, follow: false, strike: 0.15, budget: 0.85 },
    bruiser: { lane: 4.6, whipEarly: true,  follow: false, strike: 0.15, budget: 0.75 },
  };

  class Brain {
    constructor(car, style, skill, aggression, rng) {
      this.car = car; this.style = style; this.sty = STYLES[style]; this.skill = skill; this.aggr = aggression; this.rng = rng;
      this.lane = this.sty.lane + rng.range(-1.5, 1.5);
      this.laneNow = null;
      this.timer = rng.range(0, 0.3);
      this.cool = 0;
      this.over = 0;            // this lap's overshoot of the safe corner speed (careless drivers)
      this.lastLap = -2;
      this.mode = 'race';       // 'cool' after the finish
    }

    /** Lateral acceleration this driver dares in a turn. Below the tip limit by a margin that skill closes. */
    corner(T) { return T.tipLimit * this.car.team.tipMul * (0.76 + 0.17 * this.skill + this.over); }

    /** Share of the race still to run, 1 at the line and 0 at the finish. */
    left(race) { return Math.max(0, Math.min(1, 1 - this.car.D / (race.laps * race.track.length))); }

    /** True once he stops saving his horses. */
    striking(race) { return this.left(race) < this.sty.strike; }

    /** Whether to strike now: at the way out of a turn when the budget allows, and anywhere on the last straight. */
    wantsWhip(race, T) {
      const car = this.car, left = this.left(race);
      if (car.whipCd > 0) return false;
      if (this.sty.whipEarly && car.D < 120 && car.D > -80) return car.breath >= 1 && car.stamina > 0.9;
      const q = C.Chariot.whipQuality(car, T);
      if (q === 'poor') { this.missed = false; return false; }
      if (left * race.laps < 0.45) return car.stamina > 0.06;
      if (q !== 'good') return this.striking(race) && this.sty.follow && car.stamina - T.whip.plain.cost * car.tireMul > T.tired + 0.9 * left;
      if (car.exitT > T.exitWindow - 0.05) this.missed = this.rng.next() > 0.1 + 0.8 * this.skill;   // he lets this one go by
      if (this.missed) return false;
      const floor = this.striking(race) ? T.tired + 0.3 * left : this.sty.budget * left + 0.1;
      return car.stamina - T.whip.good.cost * car.tireMul > floor;
    }

    command(race, dt) {
      const car = this.car, tr = race.track, T = race.T, cmd = { steer: 0, whip: false, brake: false, lean: 0, cut: false };
      if (car.status === 'overturned') { cmd.cut = true; return cmd; }
      if (car.status !== 'racing') return cmd;
      const lap = Math.floor(car.D / tr.length);
      if (lap !== this.lastLap) { this.lastLap = lap; this.over = this.rng.range(-0.02, 0.12) * (1 - this.skill) * 3; }
      this.timer -= dt; this.cool -= dt;
      const free = car.x > tr.releaseX || car.D > 0;         // lanes are held until the white line
      if (this.timer <= 0) { this.timer = 0.2; this._chooseLane(race, free); }
      if (this.laneNow === null) { this._chooseLane(race, free); this.laneNow = this.lane; }
      this.laneNow += Math.max(-2.2 * dt, Math.min(2.2 * dt, this.lane - this.laneNow));

      const guide = car.x < tr.x0 - 30 && car.D < 0;
      let px, py, vt = car.team.vmax * (0.94 + 0.05 * this.skill) * (car.whipT > 0 ? 1 + car.whipK.boost : 1);
      const look = 6 + 0.85 * car.v;
      const lane = tr.lane(this.laneNow);
      let u = 0;
      if (guide) {
        px = car.x + look; py = tr.guideY(car, px);
      } else {
        u = lane.project(car.x, car.y);
        const p = lane.at(u + look); px = p.x; py = p.y;
        const aSafe = this.corner(T);
        for (let ds = 0; ds <= 150; ds += 6) {
          const k = lane.at(u + ds).k;
          if (k > 0) {
            const vs = Math.sqrt(aSafe / k);
            vt = Math.min(vt, Math.sqrt(vs * vs + 2 * T.brake * 0.8 * ds));
          }
        }
      }
      // steering: curvature to the target point, as a share of what the car can turn at this speed
      const dx = px - car.x, dy = py - car.y, c = Math.cos(car.psi), s = Math.sin(car.psi);
      const f = dx * c + dy * s, l = -dx * s + dy * c;
      const kReq = (2 * l) / Math.max(1, f * f + l * l);
      const kMax = 1 / (5.5 + T.kappaSpeed * car.v * car.v);
      cmd.steer = Math.max(-1, Math.min(1, kReq / kMax));
      // traffic: match the speed of a car ahead in the same lane
      for (const o of race.cars) {
        if (o === car || o.status === 'gate' || o.status === 'cleared') continue;
        const ds = o.D - car.D;
        if (ds > 1 && ds < 24 && Math.abs(o.d - car.d) < 2.7) {
          const gap = ds - 4.2, ov = o.status === 'racing' ? o.v : 0;
          vt = Math.min(vt, Math.max(o.status === 'racing' ? 3 : 0, ov + Math.max(0, gap) * 0.7));
        }
      }
      if (this.mode === 'cool') vt = Math.min(vt, 9);
      if (car.v > vt + 0.7) cmd.brake = true;
      // lean into the turn
      cmd.lean = Math.abs(cmd.steer) > 0.35 ? Math.sign(cmd.steer) * 0.7 : 0;
      if (this.mode === 'race' && !cmd.brake) cmd.whip = this.wantsWhip(race, T);
      return cmd;
    }

    _chooseLane(race, free) {
      const car = this.car, tr = race.track;
      if (!free) { this.lane = tr.startLaneD(car.gate); return; }
      if (this.cool > 0) return;
      let blocker = null;
      for (const o of race.cars) {
        if (o === car || o.status === 'gate' || o.status === 'cleared') continue;
        const ds = o.D - car.D;
        if (ds > 0 && ds < 20 && Math.abs(o.d - this.lane) < 2.9 && (o.status !== 'racing' || o.v < car.v - 0.6)) { if (!blocker || ds < blocker.D - car.D) blocker = o; }
      }
      const clear = (d) => {
        for (const o of race.cars) {
          if (o === car || o.status === 'gate' || o.status === 'cleared') continue;
          if (Math.abs(o.D - car.D) < 10 && Math.abs(o.d - d) < 3.0) return false;
        }
        return d >= tr.laneMin && d <= tr.laneMax;
      };
      // a closer tucks in behind the car ahead and stays there until he strikes
      if (!blocker && this.sty.follow && !this.striking(race)) {
        let ahead = null;
        for (const o of race.cars) {
          if (o === car || o.status !== 'racing' || o.finished) continue;
          const ds = o.D - car.D;
          if (ds > 3 && ds < 45 && o.d < 11 && o.v > car.v - 1.5 && (!ahead || ds < ahead.D - car.D)) ahead = o;
        }
        if (ahead) { if (clear(ahead.d)) this.lane = ahead.d; return; }
      }
      if (blocker) {
        const out = this.lane + 4, inn = this.lane - 4;
        const preferIn = this.aggr > 0.6 && this.rng.next() < 0.5;
        const order = preferIn ? [inn, out] : [out, inn];
        for (const d of order) if (clear(d)) { this.lane = d; this.cool = 1.4; return; }
        return;
      }
      // drift back to the style's lane
      const want = this.sty.lane;
      if (Math.abs(this.lane - want) > 1.2 && clear(want)) this.lane += Math.sign(want - this.lane) * 1.2;
    }
  }

  C.Brain = Brain;
  C.STYLES = STYLES;
})(window.Rome);
