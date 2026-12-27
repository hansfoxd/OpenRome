/**
 * The games and scenes of a tour: a chariot race in the Circus Maximus or gladiators in the Colosseum, before full stands. Both are the game modes
 * themselves without a player (src/circus/, src/arena/): their simulation, their figures, their crowd and their sound, loaded when a tour
 * first has them. The seed fixes how they go, so a flight can be laid out along them. The killing of
 * Caesar is the scene of src/ides/: nobody moves in it, and while the camera is in the hall it sees that scene and nothing of the city.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const EAR = 260; // m from which nothing of them is heard any more
  const files = (dir, list) => list.split(' ').map((f) => 'src/' + dir + '/' + f + '.js');

  /** What both have: a clock that can be put to any moment, and a sound that follows how near one is. */
  class Games {
    constructor(game, id) {
      this.game = game;
      this.rec = game.plan.get('landmarks', id);
      this.t = 0; // s, for the movement of the crowd
      this.done = 0; // steps gone since `reset`
      this.warm = 3; // pictures it is drawn in before its time, so that the graphics card has made its programs ready
    }

    /** Puts the games to `clock` seconds after their beginning; `dt` since the last picture, 0 while the tour is paused. `heard`: with its sounds. */
    show(clock, dt, heard) {
      const n = Math.max(0, Math.floor(clock / this.step + 1e-6));
      if (n < this.done) this.reset();
      const leap = n - this.done > 0.5 / this.step;
      while (this.done < n) { this.one(); this.done++; }
      this.t += dt;
      this.rest = Math.max(0, clock - n * this.step);
      this._sound(heard && dt > 0);
      this.draw(dt, heard && !leap);
      this.group.visible = true;
    }

    hide() {
      if (this.warm > 0) this.warm--; else this.group.visible = false;
      this._sound(false);
    }

    _sound(on) {
      const a = this.audio, own = this.game.audio;
      if (on && !a.on && own && own.live) a.start();
      if (!a.on) return;
      const cam = this.game.render.camera.position, d = Math.hypot(cam.x - this.rec.position[0], cam.z - this.rec.position[1]);
      a.master.gain.setTargetAtTime(on ? 0.5 * Math.max(0, 1 - Math.max(0, d - this.wide) / EAR) : 0, a.ctx.currentTime, 0.15);
    }

    dispose() {
      this.audio.stop();
      this.stage.dispose();
    }
  }

  /** Twelve chariots. The clock begins when the gates open. `laps`: instead of those of the game; `seat`: somebody has a seat there (`forCrowd`, `clear`). */
  class Race extends Games {
    constructor(game, seed, { laps, seat } = {}) {
      const K = Rome.circus, R = K.rules;
      super(game, R.recordId);
      this.step = R.step;
      this.wide = 220;
      this.seed = seed;
      this.laps = laps;
      this.track = new K.Track(Rome.seating.trackOf(R.modelId), R);
      this.stage = new K.Stage(game, this.rec, this.track);
      this.stage.buildCrowd(null, 11, seat && seat.forCrowd, seat && ((x, y, z) => seat.clear(x, y, z)));
      this.stage.buildImperialBox();
      this.group = this.stage.group;
      this.audio = new K.CircusAudio(game);
      this.reset();
    }

    reset() {
      const K = Rome.circus, race = (this.race = new K.Race(this.track, { playerFaction: null, seed: this.seed, laps: this.laps }));
      while (race.phase === 'grid') race.step(this.step);
      race.takeEvents();
      this.stage.clearCars();
      this.stage.addCars(race.cars);
      this.done = 0;
    }

    one() { this.race.step(this.step); }

    draw(dt, heard) {
      const race = this.race, st = this.stage, lead = race.standings()[0], cam = this.game.render.camera.position, at = st.frame.toLocal(cam.x, cam.z);
      const near = race.cars.reduce((m, c) => Math.min(m, Math.hypot(c.x - at.x, c.y - at.y)), Infinity);
      st.setLaps(race.leaderLaps);
      st.moodTarget = Math.max(st.moodTarget, 0.6);
      for (const e of race.takeEvents()) {
        if (e.type === 'crash') st.moodTarget = 1;
        if (heard && ['crash', 'whip', 'contact', 'finish'].includes(e.type)) this.audio.event(e.type, !e.car || Math.hypot(e.car.x - at.x, e.car.y - at.y) < 60);
      }
      // between two steps they go on straight, or they would jerk on a fast screen
      const was = race.cars.map((c) => [c.x, c.y]);
      for (const c of race.cars) if (c.status === 'racing') { c.x += Math.cos(c.psi) * c.v * this.rest; c.y += Math.sin(c.psi) * c.v * this.rest; }
      st.sync(dt, this.t);
      race.cars.forEach((c, i) => { [c.x, c.y] = was[i]; });
      this.audio.update(dt, st.mood, dt ? lead.v * Math.max(0, 1 - near / 90) : 0, lead.team.vmax);
    }
  }

  /** Three pairs of gladiators with their referees, or those of `pairs`. The clock begins with the fight. `seat`: as for a race. */
  const PAIRS = [['murmillo', 'thraex', 0, 0], ['retiarius', 'secutor', -20, 6], ['hoplomachus', 'murmillo', 20, -6]]; // m from the middle, along and across the arena
  class Fights extends Games {
    constructor(game, seed, { pairs = PAIRS, seat } = {}) {
      const K = Rome.arena, R = K.rules;
      super(game, R.recordId);
      this.step = R.step;
      this.wide = 60;
      this.seed = seed;
      const spec = Rome.seating.arenaOf(R.modelId);
      this.arena = new K.ArenaGeom(spec, R);
      this.stage = new K.Stage(game, this.rec, spec, this.arena);
      this.stage.setVelarium(false); // that of the city hangs there
      this.stage.buildCrowd(11, seat ? seat.forCrowd : null, seat && ((x, y, z) => seat.clear(x, y, z)));
      this.group = this.stage.group;
      this.audio = new K.ArenaAudio(game);
      this.pairs = pairs;
      this.frames = pairs.map(([, , x, y]) => { const f = this.stage.frame, p = f.toWorld(x, y, 0, {}); return Object.assign(Object.create(f), { X: p.x, Z: p.z }); });
      this.reset();
    }

    reset() {
      const K = Rome.arena, rng = new K.Rng(this.seed);
      this.stage.removeUnused(new Set(), new Set());
      this.crowd = new K.CrowdMood();
      this.crowd.base = 0.3;
      this.bouts = this.pairs.map(([a, b], i) => {
        const bout = new K.Bout(K.makeFighter(i + 'a', a, rng), K.makeFighter(i + 'b', b, rng), this.arena, { seed: this.seed + i, difficulty: 'champion' });
        while (bout.phase === 'ringin') bout.step(this.step);
        bout.takeEvents();
        return bout;
      });
      this.refs = this.pairs.map(() => ({ referee: true, x: 0, y: 0, psi: 0, px: 0, py: 0, ppsi: 0, vx: 0, vy: 0, state: 'idle', staff: 0, vitality: 1, age: 0, lastHit: null }));
      this.done = 0;
    }

    one() { for (const b of this.bouts) b.step(this.step); }

    draw(dt, heard) {
      const st = this.stage, own = st.frame;
      this.bouts.forEach((b, i) => {
        for (const e of b.takeEvents()) {
          this.crowd.react(e);
          if (heard && ['swing', 'hit', 'clang', 'parry', 'block', 'net'].includes(e.type)) this.audio.event(e.type, i === 0, e.heavy);
        }
        st.frame = this.frames[i];
        for (const f of [b.a, b.b]) st.syncFighter(f, dt, Math.min(1, this.rest / this.step), this.t);
        const r = this.refs[i], q = b.referee;
        Object.assign(r, { px: r.x, py: r.y, ppsi: r.psi, x: q.x, y: q.y, psi: q.psi, staff: q.staff });
        st.syncFighter(r, dt, 1, this.t);
      });
      st.frame = own;
      this.crowd.update(dt);
      st.setMood(this.crowd.level, this.crowd.sec, this.t);
      this.audio.update(dt, this.crowd.level, false);
    }
  }

  /** The hall on the Ides of March (src/ides/scene.js), for as long as the view is inside it. */
  class Killing {
    constructor(game) {
      this.game = game;
      this.scene = new Rome.ides.Scene(game, game.plan.get('landmarks', C.KILLING));
      this.ready = this.scene.ready;
      this.shown = false;
    }

    show() {
      const t = this.game.world.first(['PlayerControlled', 'Transform'])[2], p = this.scene.group.worldToLocal(new THREE.Vector3(t.x, 0, t.z)), [x0, x1, y0, y1] = this.scene.solids.room;
      this._see(p.x > x0 && p.x < x1 && -p.z > y0 && -p.z < y1);
    }

    hide() { this._see(false); }

    _see(on) {
      if (on !== this.shown) this.scene.show(on);
      this.shown = on;
    }

    dispose() { this.scene.dispose(); }
  }
  C.KILLING = 'lm-0032'; // the Theatre of Pompey, whose hall it is

  const KINDS = {
    race: { title: 'Chariot race', make: Race, record: () => Rome.circus.rules.recordId, there: () => Rome.circus && Rome.circus.CircusAudio, files: files('circus', 'rules sim/rng sim/track sim/chariot sim/ai sim/race render/stage audio') },
    fights: { title: 'Gladiators', make: Fights, record: () => Rome.arena.rules.recordId, there: () => Rome.arena && Rome.arena.ArenaAudio, files: files('arena', 'rules sim/rng sim/arena sim/body sim/fighter sim/fighterai sim/bout sim/crowd render/figures render/gear render/stage audio') },
    killing: { title: 'The killing of Caesar', make: Killing, record: () => C.KILLING, there: () => Rome.ides && Rome.ides.Scene, files: [1, 2, 3, 4, 5].map((n) => 'data/scenes/ides-' + n + '.js').concat('src/ides/scene.js') },
  };

  /** Loads what games `kind` need. */
  async function load(kind) {
    const k = KINDS[kind];
    if (k.there()) return;
    k.loading = k.loading || k.files.reduce((p, src) => p.then(() => new Promise((res, rej) => {
      const s = Object.assign(document.createElement('script'), { src, onload: res, onerror: () => rej(new Error('could not load ' + src)) });
      document.head.append(s);
    })), Promise.resolve());
    try { await k.loading; } finally { k.loading = null; }
  }

  C.games = { KINDS, load };
})(window.Rome);
