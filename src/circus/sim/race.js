/**
 * One race: twelve chariots, three per faction, in the twelve carceres, drawn by lot. The simulation steps at a fixed
 * 1/60 s and has no three.js, so `tools/circus_check.js` runs it in node. The mode (mode.js) feeds it the player's
 * commands and reads cars, standings and events back.
 *
 * Events (race.takeEvents()): { type, t, car?, ... }: trumpet, mappa (the white cloth drops: all gates open at once),
 * lap (the leader's lap, which lowers an egg and turns a dolphin), crash (naufragium), wobble, contact, wall, spina,
 * whip, cut, finish, end.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});

  const STYLE_BY_SLOT = ['leader', 'blocker', 'closer'];

  class Race {
    /**
     * opts: { laps, playerFaction (id or null for a machine race), seed, autoPlayer, difficulty (0.8 to 1.15) }
     */
    constructor(track, opts) {
      const R = C.rules;
      this.track = track; this.T = C.tuning; this.rules = R;
      this.laps = opts.laps || R.laps;
      this.seed = opts.seed >>> 0;
      this.rng = new C.Rng(this.seed);
      this.difficulty = opts.difficulty || 1;
      this.autoPlayer = !!opts.autoPlayer;
      this.cars = []; this.brains = new Map(); this.events = [];
      this.phase = 'grid'; this.clock = -R.countdown; this.time = 0;
      this.winnerAt = null; this.over = false; this.results = null;
      this.leaderLaps = 0; this._trumpet = false;
      this.player = null;

      const gates = this.rng.shuffle(Array.from({ length: R.gates }, (_, i) => i));
      const names = this.rng.shuffle(C.names.driver.slice());
      let n = 0;
      for (const f of C.factions) {
        for (let slot = 0; slot < R.perFaction; slot++) {
          const team = C.Chariot.makeTeam(f, this.rng, this.T, C.names);
          const isPlayer = opts.playerFaction === f.id && slot === 0;
          const skill = Math.min(0.98, Math.max(0.5, (0.72 + 0.1 * this.rng.next() + 0.0 * slot) * this.difficulty));
          const driver = { name: names[n % names.length], style: STYLE_BY_SLOT[slot], skill, aggr: this.rng.range(0.3, 0.9) };
          const car = C.Chariot.create({ id: n, faction: f, driver, team, gate: gates[n], isPlayer }, track, this.T);
          this.cars.push(car);
          this.brains.set(car, new C.Brain(car, driver.style, skill, driver.aggr, new C.Rng(this.seed + 977 * (n + 1))));
          if (isPlayer) this.player = car;
          n++;
        }
      }
      if (this.player) { this.player.driver.name = 'You'; this.player.driver.style = 'player'; }
      this._ev = (type, car, data) => this.events.push(Object.assign({ type, t: this.time, car }, data));
      for (const c of this.cars) { c.tireMul = R.laps / this.laps; this._progress(c, true); }
    }

    takeEvents() { const e = this.events; this.events = []; return e; }

    /** Progress along the track: unwrapped distance D from the finish line (negative before the first crossing). */
    _progress(car, init) {
      const tr = this.track, L = tr.length;
      const s = tr.ref.project(car.x, car.y);
      if (init || !car.sInit) {
        let u = s; if (u - tr.sLine > L / 2) u -= L;
        car.sU = u; car.sInit = true;
      } else {
        let d = s - (((car.sU % L) + L) % L);
        if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
        car.sU += d;
      }
      car.D = car.sU - tr.sLine;
      car.d = tr.spinaDist(car.x, car.y);
    }

    step(dt, playerCmd) {
      const R = this.rules, T = this.T, tr = this.track;
      this.clock += dt;
      if (this.phase === 'grid') {
        if (!this._trumpet && this.clock > -4) { this._trumpet = true; this.events.push({ type: 'trumpet', t: this.clock }); }
        if (this.clock >= 0) {
          this.phase = 'go'; this.time = 0;
          for (const c of this.cars) { c.status = 'racing'; }
          this.events.push({ type: 'mappa', t: 0 });
        }
        return;
      }
      if (this.over) return;
      this.time += dt;
      this._drafts(dt);

      for (const c of this.cars) {
        if (c.status === 'gate') continue;
        let cmd;
        const brain = this.brains.get(c);
        if (c.isPlayer && !this.autoPlayer && !c.finished && playerCmd) cmd = playerCmd;
        else cmd = brain.command(this, dt);
        C.Chariot.step(c, cmd, dt, T, this._ev);
      }
      this._contacts();
      this._bounds();

      for (const c of this.cars) {
        if (c.status === 'gate' || c.status === 'cleared') continue;
        const before = c.D;
        this._progress(c, false);
        const lapNow = Math.floor(c.D / tr.length);
        if (lapNow > c.lap && c.status === 'racing') {
          c.lap = lapNow;
          if (lapNow > this.leaderLaps && lapNow <= this.laps) { this.leaderLaps = lapNow; this.events.push({ type: 'lap', t: this.time, car: c, lap: lapNow }); }
        }
        if (!c.finished && c.status === 'racing' && c.D >= this.laps * tr.length) {
          c.finished = true; c.out = false;
          c.finishTime = this.time - (c.D - this.laps * tr.length) / Math.max(1, c.v);
          this.events.push({ type: 'finish', t: this.time, car: c });
          if (this.winnerAt === null) this.winnerAt = this.time;
          this.brains.get(c).mode = 'cool';
        }
      }
      // end: the winner is in and the player is in or out, or the others have had their time
      if (this.winnerAt !== null) {
        const pl = this.player;
        const playerDone = !!pl && (pl.finished || pl.out || pl.status === 'wreck' || pl.status === 'cleared' || pl.status === 'overturned');
        const rest = this.cars.every((c) => c.finished || c.out || c.status === 'wreck' || c.status === 'cleared' || c.status === 'overturned');
        if (rest || (playerDone && this.time > this.winnerAt + 6) || this.time > this.winnerAt + (pl ? R.afterWinner : 30)) this._end();
      }
      if (this.time > 60 * 25) this._end();
    }

    standings() {
      const key = (c) => (c.finished ? 1e9 - c.finishTime : c.D);
      return this.cars.slice().sort((a, b) => key(b) - key(a));
    }

    _end() {
      if (this.over) return;
      this.over = true;
      const order = this.standings();
      order.forEach((c, i) => { c.place = i + 1; });
      const R = this.rules;
      this.results = order.map((c) => ({
        place: c.place, car: c, name: c.driver.name, faction: c.faction.id,
        finished: c.finished, time: c.finished ? c.finishTime : null, status: c.finished ? 'finished' : (c.out ? 'wrecked' : 'did not finish'),
        prize: c.finished && c.place <= R.prizes.length ? R.prizes[c.place - 1] : 0, fee: R.fee, injury: c.injury,
      }));
      this.events.push({ type: 'end', t: this.time });
    }

    /** Who rides in the shelter of a chariot ahead: his horses are spared (chariot.js). It builds and fades over about a second. */
    _drafts(dt) {
      const T = this.T;
      for (const c of this.cars) {
        let want = 0;
        if (c.status === 'racing' && c.v > 5) {
          for (const o of this.cars) {
            if (o === c || o.status !== 'racing') continue;
            const ds = o.D - c.D;
            if (ds > T.draftNear && ds < T.draftFar && Math.abs(o.d - c.d) < T.draftSide) { want = 1; break; }
          }
        }
        c.draft += Math.max(-dt, Math.min(dt, want - c.draft));
      }
    }

    // ---- contacts ---------------------------------------------------------------------------------------------
    _contacts() {
      const T = this.T, cars = this.cars, off = T.carHalfLength, r = T.carRadius * 0.92;
      const live = (c) => c.status === 'racing' || c.status === 'overturned' || c.status === 'wreck';
      for (let i = 0; i < cars.length; i++) {
        const a = cars[i]; if (!live(a)) continue;
        for (let j = i + 1; j < cars.length; j++) {
          const b = cars[j]; if (!live(b)) continue;
          if (Math.abs(a.x - b.x) > 9 || Math.abs(a.y - b.y) > 9) continue;
          let best = 0, nx = 0, ny = 0;
          for (const sa of [-off, off]) for (const sb of [-off, off]) {
            const ax = a.x + Math.cos(a.psi) * sa, ay = a.y + Math.sin(a.psi) * sa;
            const bx = b.x + Math.cos(b.psi) * sb, by = b.y + Math.sin(b.psi) * sb;
            const dx = ax - bx, dy = ay - by, dist = Math.hypot(dx, dy) || 1e-6, pen = 2 * r - dist;
            if (pen > best) { best = pen; nx = dx / dist; ny = dy / dist; }
          }
          if (best <= 0) continue;
          const aFix = a.status !== 'racing', bFix = b.status !== 'racing';
          const wa = aFix ? 0 : bFix ? 1 : 0.5, wb = bFix ? 0 : aFix ? 1 : 0.5;
          a.x += nx * best * wa; a.y += ny * best * wa; b.x -= nx * best * wb; b.y -= ny * best * wb;
          const va = a.status === 'racing' ? a.v : 0, vb = b.status === 'racing' ? b.v : 0;
          const rvx = Math.cos(a.psi) * va - Math.cos(b.psi) * vb, rvy = Math.sin(a.psi) * va - Math.sin(b.psi) * vb;
          const closing = -(rvx * nx + rvy * ny);
          if (closing > 0.3) {
            if (!aFix) this._impulse(a, nx, ny, closing * (bFix ? 1 : 0.5));
            if (!bFix) this._impulse(b, -nx, -ny, closing * (aFix ? 1 : 0.5));
            if (closing > 2.5 && (a.x > this.track.releaseX || b.x > this.track.releaseX)) {   // lanes are kept to the white line: no hooking before it
              const hook = closing - 2.5;
              if (!aFix) a.tip += 0.1 * hook; if (!bFix) b.tip += 0.1 * hook;
              this.events.push({ type: 'contact', t: this.time, car: a, other: b, closing });
              if (!aFix && a.tip >= 1) C.Chariot.overturn(a, 'hooked', this._ev);
              if (!bFix && b.tip >= 1) C.Chariot.overturn(b, 'hooked', this._ev);
            }
          }
        }
      }
    }

    /** Pushes the car's velocity by `amount` along (nx, ny), keeping it moving. */
    _impulse(car, nx, ny, amount) {
      let vx = Math.cos(car.psi) * car.v + nx * amount * 0.9, vy = Math.sin(car.psi) * car.v + ny * amount * 0.9;
      const nv = Math.hypot(vx, vy);
      const turn = Math.atan2(vy, vx) - car.psi;
      const wrapped = Math.atan2(Math.sin(turn), Math.cos(turn));
      car.psi += Math.max(-0.3, Math.min(0.3, wrapped));
      car.v = Math.min(car.v, nv) * 0.97;
    }

    _bounds() {
      const tr = this.track, T = this.T, out = { nx: 0, ny: 0 };
      for (const c of this.cars) {
        if (c.status !== 'racing' && c.status !== 'overturned') continue;
        const half = 1.4;
        const sd = tr.edge(c.x, c.y, out);
        if (sd > -half) {
          const pen = sd + half;
          c.x -= out.nx * pen; c.y -= out.ny * pen;
          this._bounce(c, out.nx, out.ny, 0.3, 'wall');
        }
        const dx = Math.max(tr.x0 - c.x, 0, c.x - tr.x1), cx = Math.min(tr.x1, Math.max(tr.x0, c.x));
        const sdp = Math.hypot(dx, c.y) - tr.halfW - half;
        if (sdp < 0) {
          const dist = Math.hypot(c.x - cx, c.y) || 1e-6, nx = (c.x - cx) / dist, ny = c.y / dist;
          c.x += nx * -sdp; c.y += ny * -sdp;
          this._bounce(c, -nx, -ny, 0.5, 'spina');
        }
      }
    }

    /** Hit something whose outward normal (from the car) is (nx, ny). */
    _bounce(car, nx, ny, tipK, type) {
      if (car.status !== 'racing') return;
      const vx = Math.cos(car.psi) * car.v, vy = Math.sin(car.psi) * car.v;
      const into = vx * nx + vy * ny;
      if (into <= 0) return;
      const nvx = vx - nx * into * 1.15, nvy = vy - ny * into * 1.15;
      const turn = Math.atan2(nvy, nvx) - car.psi;
      car.psi += Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(turn), Math.cos(turn))));
      car.v = Math.max(0, Math.hypot(nvx, nvy) * 0.85);
      if (into > 2) {
        car.tip += tipK * into / 8;
        this.events.push({ type, t: this.time, car, into });
        if (car.tip >= 1) C.Chariot.overturn(car, type, this._ev);
      }
    }
  }

  C.Race = Race;
})(window.Rome);
