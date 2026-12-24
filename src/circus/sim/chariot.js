/**
 * One quadriga in the plane (no three.js). A kinematic model with the two limits that matter on the sand:
 * the grip (the car slides wide and loses speed) and the tip (a wheel lifts, then the car overturns: a naufragium).
 * The driver steers by body weight, so the commands are a rein tension, a lean, the whip and the brake.
 * Numbers are in `Rome.circus.tuning` (est: the sources give no speeds or masses).
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});

  /** Horses and team of a car, from the faction's stats and the driver's luck. `rng` is a Rome.circus.Rng. */
  function makeTeam(faction, rng, T, names) {
    const horses = [];
    const coats = ['horseBay', 'horseGrey', 'horseBlack', 'horseChestnut'];
    for (let i = 0; i < 4; i++) {
      horses.push({
        name: names.horse[Math.floor(rng.next() * names.horse.length)],
        coat: coats[Math.floor(rng.next() * 4)],
        mare: rng.next() < 0.35,                 // mares were thought the steadiest (Wikipedia)
        speed: Math.max(0, Math.min(1, faction.speed + rng.range(-0.12, 0.12))),
        stamina: Math.max(0, Math.min(1, faction.stamina + rng.range(-0.12, 0.12))),
        courage: Math.max(0, Math.min(1, faction.nerve + rng.range(-0.15, 0.15))),
        role: i < 2 ? 'iugalis' : 'funalis',     // yoke pair in the middle, trace horses outside
      });
    }
    const mean = (f) => horses.reduce((a, h) => a + f(h), 0) / 4;
    const speed = mean((h) => h.speed), stamina = mean((h) => h.stamina), courage = mean((h) => h.courage);
    const mares = horses.filter((h) => h.mare).length;
    return {
      horses,
      vmax: T.vBase + T.vSpan * speed,
      drainMul: 1.5 - 0.9 * stamina,
      tipMul: 0.90 + 0.18 * courage + 0.01 * mares,
      tipFall: T.tipFall * (0.8 + 0.5 * courage),
    };
  }

  /** A car standing in gate `gate` of the track. */
  function create(o, track, T) {
    const g = track.gates[o.gate];
    return {
      id: o.id, faction: o.faction, driver: o.driver, team: o.team, gate: o.gate, isPlayer: !!o.isPlayer,
      x: g.x, y: g.y, psi: 0, v: 0, steer: 0, lean: 0, curv: 0,
      tip: 0, wobble: false, stamina: 1, tireMul: 1,
      whipT: 0, whipCd: 0, whipK: null, breath: 1,      // the running stroke, and how far the team has its breath back (1 = ready)
      bend: 0, turnT: 0, turned: 0, exitT: 0, draft: 0,                     // the curvature smoothed (reins come in pulls), s and radians in the present turn, s left of the window after it, shelter behind another car (0 to 1)
      status: 'gate',            // gate, racing, overturned (sliding), wreck (lying on the track), cleared
      cause: '', wreckT: 0, spin: 0, cut: false, injury: 0,
      sU: 0, sInit: false, D: 0, lap: 0, d: 0,
      finished: false, finishTime: 0, place: 0, out: false, roll: 0,
    };
  }

  function overturn(car, cause, ev) {
    if (car.status !== 'racing') return;
    car.status = 'overturned'; car.cause = cause; car.wreckT = 0; car.wobble = false;
    car.spin = (car.curv >= 0 ? 1 : -1) * (2 + Math.abs(car.v) * 0.15);
    car.out = !car.finished;
    ev('crash', car, { cause });
  }

  /** What a stroke of the whip would be worth now: 'good', 'plain' or 'poor'. */
  function whipQuality(car, T) {
    if (car.breath < 1 || car.turnT > 0.3) return 'poor';
    return car.exitT > 0 ? 'good' : 'plain';
  }

  function step(car, cmd, dt, T, ev) {
    if (car.status === 'gate' || car.status === 'cleared') return;
    if (car.status === 'overturned' || car.status === 'wreck') {
      car.wreckT += dt;
      if (car.status === 'overturned') {
        car.v = Math.max(0, car.v - 9 * dt);
        car.psi += car.spin * dt; car.spin *= Math.max(0, 1 - 1.6 * dt);
        car.roll = Math.min(Math.PI / 2, car.roll + dt * 2.2);
        if (cmd && cmd.cut && !car.cut) { car.cut = true; ev('cut', car, {}); }
        if (!car.cut && car.v > 1) car.injury += dt * 0.25;     // dragged by the reins until the falx frees him
        car.x += Math.cos(car.psi) * car.v * dt; car.y += Math.sin(car.psi) * car.v * dt;
        if (car.v < 0.3) { car.status = 'wreck'; car.v = 0; }
      }
      if (car.wreckT > C.rules.wreckClearTime) { car.status = 'cleared'; ev('cleared', car, {}); }
      return;
    }

    // racing
    const sf = car.stamina > T.tired ? 1 : 0.86 + 0.14 * Math.max(0, car.stamina) / T.tired;
    if (cmd.whip && car.whipCd <= 0 && car.stamina > 0.05) {
      const quality = whipQuality(car, T), w = T.whip[quality];
      car.whipK = w; car.whipT = w.time; car.whipCd = T.whipGap; car.breath = 0; car.exitT = 0;
      car.stamina -= w.cost * car.tireMul;
      if (car.turnT > 0.3) car.tip += w.tip;
      ev('whip', car, { quality });
    }
    car.breath = Math.min(1, car.breath + dt / T.whipReady);
    car.whipT = Math.max(0, car.whipT - dt); car.whipCd = Math.max(0, car.whipCd - dt);
    const vmax = car.team.vmax * sf * (car.whipT > 0 ? 1 + car.whipK.boost : 1) * (1 - 0.25 * Math.min(1, car.injury));
    let dv;
    if (cmd.brake) dv = -T.brake * dt;
    else dv = Math.max(-T.brake * 0.4, Math.min(T.accel * (car.whipT > 0 ? car.whipK.push : 1), (vmax - car.v) * 0.9)) * dt;
    car.v = Math.max(0, car.v + dv);

    car.steer += (cmd.steer - car.steer) * Math.min(1, dt * 7);
    car.lean += (cmd.lean - car.lean) * Math.min(1, dt * 5);
    const kMax = 1 / (5.5 + T.kappaSpeed * car.v * car.v);
    let k = car.steer * kMax;
    let a = car.v * car.v * Math.abs(k);
    if (a > T.gripLimit) {                     // the sand lets go: the car runs wide and scrubs speed
      const kk = T.gripLimit / (car.v * car.v);
      car.v = Math.max(0, car.v - (a - T.gripLimit) * 0.25 * dt);
      k = Math.sign(k) * kk; a = T.gripLimit;
    }
    const towards = car.lean * Math.sign(k);   // leaning into the turn lifts the tip limit, out of it lowers it
    const aT = T.tipLimit * car.team.tipMul * (1 + T.leanGain * towards * Math.min(1, Math.abs(car.lean)));
    if (a > aT) car.tip += ((a - aT) / aT) * T.tipRise * dt;
    else car.tip = Math.max(0, car.tip - car.team.tipFall * dt);
    if (Math.abs(car.lean) > 0.5) car.v = Math.max(0, car.v - 0.35 * dt);   // body weight over to one side costs speed
    car.v = Math.max(0, car.v - 0.02 * a * dt);
    car.curv = k;
    car.bend += (Math.abs(k) - car.bend) * Math.min(1, dt * 5);
    if (car.bend > T.exitCurv) { car.turnT += dt; car.turned += car.v * k * dt; car.exitT = 0; }
    else { if (car.turned > T.exitTurn) car.exitT = T.exitWindow; else car.exitT = Math.max(0, car.exitT - dt); car.turnT = 0; car.turned = 0; }
    const w = car.tip > 0.5;
    if (w && !car.wobble) ev('wobble', car, {});
    car.wobble = w;
    car.roll = car.wobble ? Math.sign(k) * Math.min(0.25, (car.tip - 0.4) * 0.5) : car.roll * Math.max(0, 1 - 6 * dt);

    car.psi += car.v * k * dt;
    car.x += Math.cos(car.psi) * car.v * dt; car.y += Math.sin(car.psi) * car.v * dt;

    const rel = car.v / car.team.vmax;
    const tire = T.staminaDrain * car.team.drainMul * rel * rel * rel * (car.whipT > 0 ? 1.6 : 1) * (1 - 0.8 * car.draft);
    const rest = (rel < 0.72 ? 0.0008 : 0) + T.draftRest * car.draft;
    car.stamina += (rest - tire) * car.tireMul * dt;
    car.stamina = Math.max(0, Math.min(1, car.stamina));
    if (car.tip >= 1) overturn(car, 'tip', ev);
  }

  C.Chariot = { makeTeam, create, step, overturn, whipQuality };
})(window.Rome);
