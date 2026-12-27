/**
 * AudioSystem: hears the city. Each frame it puts the listener at the camera; four times a second it works out
 * what is near and tells the voices of audio/audio.js. It reads, and owns nothing:
 *   - the people round one (render/crowd.js `heard`): the talk of the street, from the side where most of them are; a market
 *     instead where shops of food stand close, a popina where its guests sit (world/bathers.js);
 *   - fountains and basins: the emitters the particle field holds (render/particles.js `sources`), so a spout that is dry
 *     (no aqueduct reaches it) is silent, as it looks;
 *   - the open shops, each with its trade, building sites, latrines and hen coops (world/errands.js `chunks`), and the doors
 *     of the houses (world/doors.js `store`): what is heard of the city's work comes out of one of them;
 *   - the baths and basilicas with people in them (world/bathers.js): their talk under a high roof, in place of that of the street;
 *   - people who stand together, four or more (render/crowd.js `gathered`): the murmur of a crowd, from where they are;
 *   - the feet of the few people nearest to one who walk or run (render/crowd.js `walkers`, `gait`), in step with their legs;
 *   - soldiers marching and processions (world/troops.js `heard`), the drill grounds (world/drill.js), children at play (world/play.js);
 *   - carts on their way and their mules (render/vehicles.js), the beasts of the yards (`chunks` again), dogs and pigeons
 *     and flocks at grass (render/animals.js), couriers on horseback (world/couriers.js);
 *   - walls and roofs (world/collision.js): a wall between makes a sound dull and faint, a closed room shuts the street out;
 *   - the Tiber: the nearest edge of a water record of type river;
 *   - the region's density (RegionTrackSystem) and the neighbourhood one is in (plan/quarters.js): how lively it is, and
 *     what is done behind its doors;
 *   - the sky (render/sky.js): the hour, the rain, and the thunder after its lightning;
 *   - the player's body: feet, landing, and in flight how fast one goes for the rush of the air.
 * Sound follows the camera target, so flying hears the city from where they are, without feet.
 */
(function (Rome) {
  'use strict';

  const SCAN = 0.25; // s between looks round
  const DRIP_REACH = 7; // m
  const FOUNTAINS = { most: 2, reach: 15 }; // how many are heard at once, and how far
  const CARTS = { most: 2, reach: 40 };
  const RIVER_REACH = 70;
  /**
   * The talk of the street: people are heard within `reach` m, the near ones most (`Crowd.heard`); up to `few` of them make no crowd; `full` of
   * them make a full street. A great many are hardly louder than that, never more than `most` times the recording, but duller, down to `edge` Hz:
   * a low murmur and not a din, and all of it well under one's own steps: it is there while one walks about, and no more. (est)
   */
  const TALK = { reach: 38, few: 0.6, full: 8, most: 0.33, bend: 1.15, edge: 1200 };
  const FEW = [3, 8]; // so many people, counted like that, still make a little group by day, whose talk is another than that of a street; from there on a street
  const LIE = [75, 90]; // m: how far it is to where the streets sound of other people (`_street`)
  const GUESTS = { full: 8, most: 1 }; // the same for those in a popina, each counting as one
  const TAVERN_REACH = 18; // m from the middle of a popina
  const HALLS = { court: 'bed.hall', market: 'bed.hall' }; // the guests of world/bathers.js who are no guests of a popina, by their `folk`, and what is heard of them
  /** Whether somebody is heard in the murmur of people who stand together: not who has a sound already, as soldiers, processions and the guests of a bath, a hall or a popina have, nor who is silent in the senate. */
  const murmurs = (p) => !p.troop && !p.century && (!p.house || !!(p.house.tavern && p.house.tavern.folk && !HALLS[p.house.tavern.folk] && !p.house.hush && !p.house.quiet));
  const ROOMS = { reach: 40, full: 6 }; // m; so many people close by, each by how near, make a hall sound full
  /** Columns: how far processions and soldiers are heard (m; soldiers further off are not, or others who stand near one would seem to march), how many men are as loud as recorded, the pace of the recording (m/s). (est) */
  const COLUMNS = { reach: 50, tramp: 32, men: 18, pace: 1.35 };
  const PARADES = { funeral: 'bed.funeral', sacrifice: 'bed.sacrifice', wedding: '', litter: '' }; // a procession has its own sound; none yet for a wedding and a litter
  /** People who stand together: m to which they are heard, and how many of them make it as loud as it gets. (est) */
  const MURMUR = { reach: 30, full: 24, own: 3, apart: 10 };
  const TREADS = 4; // people whose footsteps are heard at once, the nearest, however full the street is
  const CENTURY = 8; // m from the middle of a century to its edge
  /** People and beasts at something, in one place: m to which they are heard. */
  const DOING = { drill: 60, children: 32, quay: 50, flock: 38 };
  const STREETS = 45; // m above the ground at which the streets are no longer heard one by one
  const TURN = 2.5, PUSH = 400; // rad/s and m/s2 in flight at which the air swooshes most
  const HUM = { level: 0.3, from: 20, gone: 450, edge: 550 }; // the city as a whole, heard from the air: how loud, m above the ground, Hz
  const LOOKS = 8; // directions in which the surroundings are felt out, two at each scan
  const OUT = 0.3; // the share of them that has to lead to the open sky for one to hear the street in full
  /** What one hears of a popina besides the talk, by how often: cups, dice, pots, stools, money. */
  const TAVERN = { table: { crock: 4, pots: 1, crate: 1, scales: 1 }, dice: { dice: 6, scales: 2, crock: 1 }, bar: { crock: 3, scales: 2, pots: 2 } };
  /** What is heard of a shop, by its trade (world/shoplife.js TRADES and the plain kinds of blocks.js) and by how often. */
  const AT_WORK = {
    smith: { hammer: 1 }, carpenter: { mallet: 3, saw: 3, creak: 1 }, mason: { chisel: 1 }, craft: { mallet: 2, tap: 1, saw: 1, crate: 1 }, cobbler: { tap: 3, leather: 2 },
    leather: { leather: 3, knife: 1 }, butcher: { knife: 1 }, potter: { crock: 1 }, bakery: { stone: 2, crate: 2, pots: 1 }, thermopolium: { pots: 3, crock: 2 },
    tavern: { crock: 3, pots: 1, scales: 1 }, bar: { crock: 3, pots: 1, scales: 1 }, wine: { crock: 3, scales: 1 }, oil: { crock: 2, scales: 1 }, grain: { crate: 2, scales: 1 },
    greengrocer: { crate: 2, scales: 1 }, cloth: { cloth: 3, scales: 1 }, fullery: { cloth: 3, crate: 1 }, dyer: { cloth: 2, pots: 1 }, jeweller: { scales: 2, chime: 2 },
    perfumer: { scales: 2, chime: 1 }, bookseller: { pages: 1 }, florist: { cloth: 1 }, barber: { scales: 1 }, shop: { crate: 1, scales: 1, door: 1 },
  };
  const BUILDING = { mallet: 3, chisel: 3, saw: 2, crate: 2, creak: 1 }; // a building site
  /** m within which a trade is listened for; the quiet ones: 16. Behind the door of a house: 12, and that much less often. */
  const LISTEN = { smith: 38, carpenter: 30, mason: 28, craft: 24, bakery: 20 };
  const HOUSE = { reach: 12, share: 0.25 };
  const LATE = new Set(['thermopolium', 'tavern', 'bar', 'bakery']); // may be open after dark: `late` of the spot
  const REST = 10; // s before the same shop or house is heard again
  const COIN_REACH = 7;
  const HOOF_REACH = 45;
  const BRAY_REACH = 55;
  const MULES = new Set(['raeda', 'cisium', 'carpentum']); // the carts of render/vehicles.js that no ox draws
  const GALLOP = 0.468; // s of one stride in the recording
  /**
   * The great monuments, among which the music has a piece of its own (audio/music.js): landmarks for these uses that take so much ground, m2, and are so high, m.
   * One is among them within `near` m of the walls of one, and until one is `off` m from all.
   */
  const GRAND = { uses: new Set(['civic', 'religious', 'palace', 'commemorative', 'baths', 'entertainment', 'funerary']), ground: 3000, height: 12, near: 25, off: 60, reach: 420, up: 80 };
  const MARKETS = { velabrum: 1, produce: 1, subura: 0.5 }; // quarters (plan/quarters.js) whose streets sound like a market
  const MACELLUM = 45; // m from the middle of a market hall
  const WATER_LOUD = { jet: 0.8, spray: 1, sheet: 0.7 };
  const DENSITY_LEVEL = { high: 1, medium: 0.6, low: 0.25 };

  const clamp = (v) => Math.min(1, Math.max(0, v));
  /** 0 at `a`, 1 at `b`, smoothly. */
  const ramp = (v, a, b) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const dulled = (k, to) => 16000 * Math.pow(to / 16000, clamp(k)); // Hz above which a sound is dulled, from not at all (k 0) to `to` (1)

  /** The point of the closed polygon ring nearest to (x, z): { x, z, d }. */
  function nearestOnRing(ring, x, z) {
    let best = null;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { x: px, z: pz, d };
    }
    return best;
  }

  /** One of the keys of `weights`, by weight. */
  function draw(weights) {
    let roll = Math.random() * Object.values(weights).reduce((sum, w) => sum + w, 0), kind = '';
    for (const k in weights) { kind = k; roll -= weights[k]; if (roll < 0) break; }
    return kind;
  }

  class AudioSystem {
    /** `game`: its audio, plan, terrain, particles, crowd, vehicles, animals, regionTrack, player and collision; some may be missing. */
    constructor(game) {
      this.name = 'Audio';
      this.order = Rome.SystemOrder.Audio;
      this.audio = game.audio;
      this.music = game.music;
      this.plan = game.plan;
      this.terrain = game.terrain;
      this.particles = game.particles;
      this.crowd = game.crowd || null;
      this.vehicles = game.vehicles || null;
      this.animals = game.animals || null;
      this.quayside = game.quayside || null;
      this.regionTrack = game.regionTrack;
      this.player = game.player;
      this.collision = game.collision;
      this._ear = { x: 0, y: 0, z: 0 };
      this._rested = new Map(); // shop spot or door -> when it was heard last (s)
      this.audio.walled = (x, y, z) => this._walled(x, y, z);
      this._since = 1e9;
      this._phase = null; // the stride half-cycle last heard
      this._stride = null; // the stride of a horse last heard
      this._feetOf = new Array(TREADS).fill(null); // the people whose steps are heard: { slot, who, step, at: when the last one was heard, soft, wall }
      this._crowd = null; // the people who stand together and are heard: { x, z }, also the key of their sound
      this._flight = { speed: 0, yaw: 0, turn: 0, push: 0 }; // m/s, rad, and how hard one turns and speeds up
      this._rider = null; // a courier at a gallop
      this._air = 0; // s since the feet left the ground
      this._lastGust = 0;
      this._gust = 0.3;
      this._take = 1; // which recording of a street is heard here
      this._look = 0;
      this._free = new Array(LOOKS).fill(1); // for each direction: 1 if it leads to the open sky in a few steps
      this._green = new Array(LOOKS).fill(0); // and 1 if there is earth or grass farther on
      this._flown = new WeakMap(); // a flock of pigeons -> when it was last seen to fly up
      this.rivers = (this.plan.records('waters') || []).filter((r) => r.type === 'river' && Array.isArray(r.polygon) && r.polygon.length > 2).map((r) => r.polygon);
      this._grand = (this.plan.records('landmarks') || []).filter((r) => GRAND.uses.has(r.use) && r.modelId && Array.isArray(r.position)).map((rec) => ({ rec, box: undefined })); // their boxes are looked up when one is near
      this._great = false;
      this.halls = (this.plan.records('landmarks') || []).filter((r) => /^Macellum/.test(r.name) && Array.isArray(r.position)).map((r) => r.position);
    }

    update(dt, world) {
      const audio = this.audio;
      this.music.update();
      if (!audio.ready) return;
      const view = world.first(['CameraTarget', 'Transform']);
      if (!view) return;
      const t = view[2];
      const eye = t.y + (view[1].eyeHeight || 0);
      const cp = Math.cos(t.pitch), sp = Math.sin(t.pitch);
      // yaw 0 faces north (-Z); positive yaw turns towards east (+X).
      audio.listener(t.x, eye, t.z, Math.sin(t.yaw) * cp, sp, -Math.cos(t.yaw) * cp);
      this._ear.x = t.x; this._ear.y = eye; this._ear.z = t.z;
      if (!audio.live) { this._phase = null; return; }
      this._since += dt;
      if (audio.elsewhere) {
        if (this._since > SCAN) { this._since = 0; audio.running(new Map()); audio.rush(0, 0, 0); }
        return;
      }

      this._feet(dt, world, view);
      this._aloft(dt, world, view);
      this._hooves(eye);
      this._treads();
      if (this._since < SCAN) return;
      this._since = 0;
      this._scan(t, eye);
      this._walkers();
    }

    /** Whose footsteps are heard: chosen anew at each scan. Whoever is heard already keeps their place. */
    _walkers() {
      const e = this._ear, now = Rome.clock.t, C = this.crowd, R = this.audio.earshot, F = this._feetOf;
      const near = C && C.walkers ? C.walkers(e.x, e.y, e.z, R.walk, R.run, TREADS, now) : [], fresh = [];
      for (let k = 0; k < TREADS; k++) if (F[k] && !near.some((w) => w.slot === F[k].slot && C.people[w.slot] === F[k].who)) F[k] = null;
      for (const w of near) if (!F.some((f) => f && f.slot === w.slot)) fresh.push(w.slot);
      for (const slot of fresh) F[F.indexOf(null)] = { slot, who: C.people[slot], step: null, at: -1, soft: false, wall: false };
      for (const f of F) if (f) {
        const p = C.placeOf(f.slot, now);
        f.soft = this._ground({ x: p[0], z: p[2] }) !== 'stone';
        f.wall = this._walled(p[0], p[1] + 0.5, p[2]);
      }
    }

    /** The steps themselves, each frame, as the feet that are drawn come down. Nothing while they stand, or time does. */
    _treads() {
      const now = Rome.clock.t, F = this._feetOf;
      for (let k = 0; k < TREADS; k++) {
        const f = F[k];
        if (!f || this.crowd.people[f.slot] !== f.who) continue;
        const g = this.crowd.gait(f.slot, now), first = f.step === null;
        if (!g.v || g.step === f.step) continue;
        f.step = g.step;
        if (first || now - f.at < 0.6 / g.pace) continue; // a new stretch of the way begins in the middle of a stride
        f.at = now;
        const p = this.crowd.placeOf(f.slot, now);
        this.audio.tread(k, p[0], p[1] + 0.05, p[2], g.runs, f.soft, Math.min(1, this.crowd.look[f.slot * 4 + 3]), f.wall);
      }
    }

    /**
     * The nearest courier on horseback (world/couriers.js): at a trot stride by stride, in step with the legs that render/vehicles.js
     * draws; at a gallop `this._rider`, for a sound that runs on (`_scan`) and is moved along here.
     */
    _hooves(eye) {
      const now = Rome.clock.t, e = this._ear;
      let best = null, d = HOOF_REACH;
      for (const r of Rome.couriers ? Rome.couriers.near : []) {
        const p = r.spot(now), l = Math.hypot(p[0] - e.x, p[1] - eye, p[2] - e.z);
        if (l < d) { d = l; best = { r, p }; }
      }
      const ride = best && best.r.ride(now);
      this._rider = null;
      if (!ride || !(ride.pace > 0.5) || Rome.clock.paused || Rome.clock.held) { this._stride = null; return; }
      const gallop = ride.pace > Rome.couriers.settings.canter, long = (2 * Math.PI) / Rome.vehicleSettings.stride[gallop ? 'gallop' : 'walk'], n = Math.floor(ride.dist / long);
      const at = [best.p[0], best.p[1] + 0.2, best.p[2]];
      if (gallop) {
        this._rider = { key: best.r, at, d, stride: long / ride.pace, bare: ride.bare };
        this.audio.move(best.r, at);
      } else if (this._stride !== n) this.audio.hoof(...at, long / ride.pace, ride.bare);
      this._stride = n;
    }

    /** Footsteps: one per half stride of the body's bob while it walks on the ground; a thud on landing. */
    _feet(dt, world, view) {
      const body = this.player !== undefined ? world.get(this.player, 'Body') : null;
      const p = this.player !== undefined ? world.get(this.player, 'PlayerControlled') : null;
      const mine = view[0] === this.player;
      if (!body || !p || p.flying || !mine) { this._phase = null; this._air = 0; return; }
      if (body.depth > 0.02 || body.climbs) { this._phase = null; this._air = 0; return; } // in water: ecs/systems/wading.js
      const v = world.get(this.player, 'Velocity');
      const speed = v ? Math.hypot(v.x, v.z) : 0;
      if (!body.grounded) { this._air += dt; this._phase = null; return; }
      if (this._air > 0.3) this.audio.step(speed, false, true, this._ground(view[2]));
      this._air = 0;
      const half = Math.floor(body.bobPhase / Math.PI);
      if (this._phase === null) { this._phase = half; return; }
      if (half !== this._phase) {
        this._phase = half;
        if (speed > 0.4) this.audio.step(speed, body.wishCrouch, false, this._ground(view[2]));
      }
    }

    /** The air past one's ears in flight, by how fast one goes, turns and speeds up. */
    _aloft(dt, world, view) {
      const p = this.player !== undefined ? world.get(this.player, 'PlayerControlled') : null, v = p && p.flying && view[0] === this.player ? world.get(this.player, 'Velocity') : null;
      const f = this._flight, speed = v ? Math.hypot(v.x, v.y, v.z) : 0, yaw = view[2].yaw, step = Math.max(dt, 0.004), ease = Math.min(1, dt * 7);
      const round = yaw - f.yaw - 2 * Math.PI * Math.round((yaw - f.yaw) / (2 * Math.PI));
      f.turn += (Math.max(-1, Math.min(1, round / step / TURN)) - f.turn) * ease;
      f.push += (Math.min(1, Math.abs(speed - f.speed) / step / PUSH) - f.push) * ease;
      f.speed = speed; f.yaw = yaw;
      this.audio.rush(speed, f.turn, f.push, this._gust);
    }

    /**
     * Which of the recordings of a street is heard at `t`: a great crowd (`many`) has the first; the two others change over every few streets, not at a line but a little beyond it, so
     * that one who walks up and down there does not hear them alternate. High up it stays as it is.
     */
    _street(t, agl, many) {
      const lie = Math.sin(t.x / LIE[0]) + Math.sin(t.z / LIE[1]);
      if (many > 3) this._take = 0;
      else if (many < 2 && agl < 12 && (Math.abs(lie) > 0.15 || !this._take)) this._take = lie > 0 ? 2 : 1;
      return this._take;
    }

    /** What the feet are on, from the resolved ground (world/surfaces.js): paving 'stone', 'grass' or bare 'earth'. */
    _ground(t) {
      if (!Rome.surfaces || !this.plan.squareRings) return 'stone';
      const layer = Rome.surfaces.claimsOf(this.plan).layerAt(t.x, t.z); // cached by the plan until an edit
      if (layer === 'terrain' || layer === 'yard') return 'earth';
      if (layer === 'vegetation') return 'grass';
      return 'stone'; // street, square, building, apron, fill, block, structure
    }

    /** Is there a wall between the ear and a sound? The last stretch is left out, as a spout or a counter is itself solid. */
    _walled(x, y, z) {
      const e = this._ear, dx = x - e.x, dy = y - e.y, dz = z - e.z, d = Math.hypot(dx, dy, dz);
      if (!this.collision || d < 1 || d > 60) return false;
      const k = 1 - 0.6 / d;
      return !this.collision.clear(e.x, e.y, e.z, e.x + dx * k, e.y + dy * k, e.z + dz * k);
    }

    /** Feels out two of the directions round the ear in turn: is one under the sky after 2 to 7 m, and is the ground planted beyond? */
    _feel(roof) {
      const e = this._ear;
      for (let n = 0; n < 2; n++) {
        const i = (this._look = (this._look + 3) % LOOKS), a = ((i + Math.random()) / LOOKS) * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a), far = i % 2 ? 24 : 12, r = 2 + Math.random() * 5;
        const free = !roof || (this.collision.clear(e.x, e.y, e.z, e.x + x * r, e.y, e.z + z * r) && this.collision.ceilingAt(e.x + x * r, e.z + z * r, e.y) > e.y + 30);
        this._free[i] += ((free ? 1 : 0) - this._free[i]) * (roof ? 0.4 : 1);
        this._green[i] = this._ground({ x: e.x + x * far, z: e.z + z * far }) === 'stone' ? 0 : 1;
      }
    }

    /** Whether one is among the great monuments (GRAND). A model is measured when one first comes near it, one at a time, as that takes some milliseconds. */
    _among(t) {
      const reach = this._great ? GRAND.off : GRAND.near;
      let asked = false;
      for (const g of this._grand) {
        const { position: p, headingDeg, modelId } = g.rec, dx = t.x - p[0], dz = t.z - p[1];
        if (g.box === null || Math.hypot(dx, dz) > GRAND.reach) continue;
        if (g.box === undefined) {
          if (asked) continue;
          asked = true;
          const b = Rome.modelBox(modelId);
          g.box = b && (b.x1 - b.x0) * (b.z1 - b.z0) >= GRAND.ground && b.top >= GRAND.height ? b : null;
          if (!g.box) continue;
        }
        const b = g.box, h = ((headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), x = dx * c + dz * s, z = dz * c - dx * s; // in the model's frame
        if (Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < reach) return true;
      }
      return false;
    }

    /**
     * Where work is heard from: the open shops, building sites and the doors of houses near the ear, as { of, x, y, z, w (how
     * much of it is heard here, 0 to 1), sounds, inside }. `work` is how much is done at this hour.
     */
    _workplaces(eye, work, quarter) {
      const out = [], e = this._ear, now = performance.now() / 1000;
      const add = (of, x, y, z, reach, share, sounds, inside) => {
        const w = 1 - Math.hypot(x - e.x, y - eye, z - e.z) / reach;
        if (w > 0 && share > 0) out.push({ of, x, y, z, w: w * share, sounds, inside, rests: now - (this._rested.get(of) || -REST) < REST });
      };
      for (const c of Rome.errands ? Rome.errands.chunks.values() : []) for (const s of c.spots) {
        const sounds = s.t === 'shop' && AT_WORK[s.kind];
        if (sounds) add(s, s.x + s.dx * 0.3, s.y + 1.2, s.z + s.dz * 0.3, LISTEN[s.kind] || 16, s.late && LATE.has(s.kind) ? Math.max(work, 0.5) : work, sounds, false);
        else if (s.t === 'site') add(s, s.x, s.y + 1.2, s.z, LISTEN.carpenter, work, BUILDING, false);
      }
      for (const list of Rome.doors ? Rome.doors.store.chunks.values() : []) for (const d of list) add(d, d.x, d.y + 1.2, d.z, HOUSE.reach, HOUSE.share * work, quarter.sounds, true);
      for (const s of this.quayside ? this.quayside.heard() : []) add(s.of, s.x, s.y, s.z, LISTEN.carpenter, work, s.sounds, false);
      if (this._rested.size > 60) for (const [k, at] of this._rested) if (now - at > REST) this._rested.delete(k);
      return out;
    }

    /** The fountains the particle field holds, nearest first, as { key, x, y, z, d, k (how loud) }. Emitters within 3 m of one another are one. */
    _fountains(eye) {
      const e = this._ear, found = [];
      for (const list of this.particles && this.particles.sources ? this.particles.sources.values() : []) for (const s of list) {
        if (s.t === 'smoke' || s.t === 'lamp' || s.t === 'drip' || Math.abs(s.x - e.x) > FOUNTAINS.reach || Math.abs(s.z - e.z) > FOUNTAINS.reach) continue;
        const d = Math.hypot(s.x - e.x, s.y - eye, s.z - e.z), k = WATER_LOUD[s.t] || 0.7, one = found.find((o) => Math.hypot(o.x - s.x, o.z - s.z) < 3);
        if (one) one.k = Math.max(one.k, k); // the first stays the place and the key, so that the voice does not jump about
        else if (d < FOUNTAINS.reach) found.push({ key: s, x: s.x, y: s.y, z: s.z, d, k });
      }
      return found.sort((a, b) => a.d - b.d).slice(0, FOUNTAINS.most);
    }

    /**
     * Dogs bark now and then, day and night; pigeons coo where they walk, and clap up when they fly; hens cluck in the yards, seen or in
     * their coop; and now and then a mule before a cart or a beast of a yard brays, seldom, as it is loud and long.
     */
    _animals(eye, day, dry) {
      const audio = this.audio, now = Rome.clock.t, e = this._ear, far = (x, y, z) => Math.hypot(x - e.x, y - eye, z - e.z), dogs = [], hens = [], flocks = new Set();
      for (const list of this.animals ? this.animals.items.values() : []) for (const it of list) {
        if (it.a.kind === 'pigeon') { flocks.add(it.a.c); break; } // the rest of the list is the same flock
        if (it.a.kind !== 'dog' && it.a.kind !== 'hen') break; // the rest of the list is of the same kind
        if (it.pose[3] > 0 && it.a.kind === 'hen') break; // in the hen house
        const s = it.seg, u = s[7] > 0 ? clamp((now - s[3]) / s[7]) : 0, x = s[0] + (s[4] - s[0]) * u, y = s[1] + (s[5] - s[1]) * u, z = s[2] + (s[6] - s[2]) * u, d = far(x, y, z);
        if (it.a.kind === 'dog') { if (d > 6 && d < 60) dogs.push([x, y + 0.5, z]); } else if (d < 22) hens.push([x, y + 0.2, z]);
      }
      if (dogs.length && audio.due('dog', 16, 50, 0.5 + 0.17 * Math.min(3, dogs.length), true)) audio.call('dog', ...dogs[Math.floor(Math.random() * dogs.length)]);
      for (const c of flocks) {
        const y = this.terrain.heightAt(c.at[0], c.at[1]), d = far(c.at[0], y, c.at[1]), before = this._flown.get(c);
        this._flown.set(c, c.flying);
        if (before !== undefined && before !== c.flying && d < 40) audio.call('wings', c.at[0], y + 2, c.at[1]);
        else if (!c.away && d < 20 && audio.due('coo', 5, 14, day * dry, true)) audio.call('coo', c.at[0], y + 0.3, c.at[1]);
      }
      const coop = day > 0.3 && Rome.errands ? Rome.errands.nearest('coop', e.x, e.z, 22) : null;
      if (coop) hens.push([coop.s.x, coop.s.y + 0.4, coop.s.z]);
      if (hens.length && audio.due('hens', 7, 20, dry, true)) audio.call('hens', ...hens[Math.floor(Math.random() * hens.length)]);
      const yard = Rome.errands ? Rome.errands.nearest('beast', e.x, e.z, BRAY_REACH) : null, mules = yard ? [[yard.s.x, yard.s.y + 1.5, yard.s.z]] : [];
      for (const v of this.vehicles ? this.vehicles.around(e.x, e.z, BRAY_REACH, now) : []) {
        if (MULES.has(Rome.vehicleKinds[v.of.kind])) mules.push([v.x + v.fx * 3.5, this.terrain.heightAt(v.x, v.z) + 1.5, v.z + v.fz * 3.5]);
      }
      if (mules.length && audio.due('donkey', 60, 180, (0.3 + 0.7 * day) * dry, true)) audio.call('donkey', ...mules[Math.floor(Math.random() * mules.length)]);
    }

    /** The bath or basilica one is in or beside, by the people of it near the ear: { key, role, level, at: outside, the middle of them, from where it is heard }, or null. `roof`: one is under one. */
    _room(eye, roof) {
      const e = this._ear;
      let best = null;
      for (const h of Rome.bathers ? Rome.bathers.houses.values() : []) {
        const role = h.quiet || h.hush ? '' : h.tavern ? HALLS[h.tavern.folk] : 'bed.bath';
        if (!role) continue;
        let n = 0;
        const at = [0, 0, 0];
        for (const p of h.people) if (p.at) {
          const k = Math.max(0, 1 - Math.hypot(p.at[0] - e.x, p.at[1] - eye, p.at[2] - e.z) / ROOMS.reach);
          n += k;
          for (let i = 0; i < 3; i++) at[i] += p.at[i] * k;
        }
        const level = Math.min(1, n / ROOMS.full);
        if (level > (best ? best.level : 0)) best = { key: roof ? h : h.people, role, level, at: roof ? null : at.map((v, i) => v / n + (i === 1 ? 1.5 : 0)) };
      }
      return best;
    }

    /**
     * What people and beasts do together in one place: columns that march or walk by, the drill, children at play, the work at a quay, a flock.
     * Puts each into `wanted`, from its nearest side. `day`: 0 at night.
     */
    _doings(wanted, eye, day, dry) {
      if (Rome.clock.paused || Rome.clock.held) return; // they all stand still
      const e = this._ear, audio = this.audio, now = Rome.clock.t;
      const put = (key, role, x, y, z, reach, level, own, more) => {
        const dx = x - e.x, dy = y - eye, dz = z - e.z, far = Math.hypot(dx, dy, dz), d = Math.max(Math.min(far, 3), far - (own || 0)), k = far ? d / far : 1;
        if (d >= reach || !(level > 0)) return;
        const at = [e.x + dx * k, eye + dy * k, e.z + dz * k], wall = d > 6 && this._walled(...at);
        wanted.set(key, Object.assign({ role, level: level * audio.fade(d, reach) * (wall ? 0.35 : 1), edge: audio.edge(d, wall), at }, more));
      };
      for (const c of Rome.troops ? Rome.troops.heard(e.x, e.z, COLUMNS.reach, now) : []) {
        if (this.plan.built && !this.plan.built(c.at[0], c.at[2])) continue; // none march there
        const role = c.kind in PARADES ? PARADES[c.kind] : c.moves ? 'bed.march' : '';
        if (!role) continue;
        const march = role === 'bed.march', soft = march && this._ground({ x: c.at[0], z: c.at[2] }) !== 'stone';
        put(c.of, role, c.at[0], c.at[1] + 0.8, c.at[2], march ? COLUMNS.tramp : COLUMNS.reach, march ? Math.min(1.2, Math.sqrt(c.men / COLUMNS.men)) * (soft ? 0.7 : 1) : 1, 0, march ? { rate: Math.min(1.12, Math.max(0.9, c.v / COLUMNS.pace)) } : null);
        const w = wanted.get(c.of);
        if (w && soft) w.edge = Math.min(w.edge, 1800); // nails on bare ground do not ring
      }
      const C = this.crowd && this.crowd.gathered ? this.crowd.gathered(e.x, eye, e.z, MURMUR.reach, now, murmurs) : null;
      if (C) {
        const k = this._crowd;
        if (!k || Math.hypot(k.x - C.x, k.z - C.z) > MURMUR.apart) this._crowd = {}; // others: a sound of their own, so that it does not fly from one place to the next
        this._crowd.x = C.x; this._crowd.z = C.z;
        put(this._crowd, 'bed.murmur', C.x, C.y + 1.5, C.z, MURMUR.reach, Math.min(1, Math.sqrt((C.n - 3) / (MURMUR.full - 3))), MURMUR.own);
      }
      if (day > 0.3) for (const F of Rome.drill && this.plan._drillShown ? Rome.drill.heard(this.plan, now) : []) put(F.of, 'bed.drill', F.x, F.y + 1, F.z, DOING.drill, 1, CENTURY);
      for (const g of Rome.play ? Rome.play.groups.values() : []) put(g, 'bed.children', g.x, this.terrain.heightAt(g.x, g.z) + 1, g.z, DOING.children, 1);
      if (this.quayside && day > 0.1) {
        const s = this.quayside.heard().map((q) => [Math.hypot(q.x - e.x, q.z - e.z), q]).sort((a, b) => a[0] - b[0])[0];
        if (s) put('quay', 'bed.quay', s[1].x, s[1].y, s[1].z, DOING.quay, 1);
      }
      let n = 0, x = 0, y = 0, z = 0;
      for (const list of this.animals ? this.animals.items.values() : []) for (const it of list) {
        if (it.a.kind !== 'sheep' && it.a.kind !== 'goat') break; // the rest of the list is of the same kind
        const s = it.seg, d = Math.hypot(s[0] - e.x, s[2] - e.z);
        if (d < DOING.flock) { const k = 1 - d / DOING.flock; n += k; x += s[0] * k; y += s[1] * k; z += s[2] * k; }
      }
      if (n) put('flock', 'bed.flock', x / n, y / n + 0.6, z / n, DOING.flock, Math.min(1, n / 5) * (0.25 + 0.75 * day) * (0.4 + 0.6 * dry));
    }

    _scan(t, eye) {
      const audio = this.audio, wanted = new Map();
      const agl = Math.max(0, eye - this.terrain.heightAt(t.x, t.z)), low = Math.pow(clamp(1 - agl / STREETS), 2);

      // The hour and the weather (render/sky.js): the city sleeps at night and keeps indoors in rain.
      const sky = Rome.sky;
      const day = sky ? sky.daylight : 1;
      const hour = sky ? sky.hour : 12;
      const rain = sky && sky.w ? sky.w.rain : 0;
      const work = Math.min(1, day * 2) * (1 - 0.5 * rain); // 0 at night
      const roof = !!this.collision && this.collision.ceilingAt(t.x, t.z, eye) < eye + 30;
      // How shut in one is: 0 under the sky, in a porch or a room that is open to the street, 1 in one without a way out.
      this._feel(roof);
      const shut = roof ? 1 - Math.min(1, this._free.reduce((sum, f) => sum + f, 0) / LOOKS / OUT) : 0, out = 1 - 0.7 * shut;
      audio.weather(sky ? sky.wet : 0, roof);

      if (agl < GRAND.up) this.music.among((this._great = this._among(t)));

      // The people: their talk together, from the side where most of them are. In a market street it is the noise of a market.
      const quarter = Rome.quarters.at(this.plan, t.x, t.z);
      const region = this.regionTrack ? this.regionTrack.current : null;
      const dens = this.plan.config.people === 0 ? 0 : (region && DENSITY_LEVEL[region.density]) || 0.6; // outside Rome no city hums
      const right = [Math.cos(t.yaw), Math.sin(t.yaw)], lean = (x, z, wide) => { const l = Math.hypot(x, z); return l < 0.1 ? 0 : ((x * right[0] + z * right[1]) / l) * Math.min(1, l / wide) * 0.7; };
      const folk = this.crowd && low > 0 ? this.crowd.heard(t.x, eye, t.z, TALK.reach, Rome.clock.t) : { n: 0, x: t.x, z: t.z };
      const talk = 1 - Math.exp(-Math.max(0, folk.n - TALK.few) / 5.5); // how lively it is, 0 to 1
      const many = Math.max(0, folk.n - TALK.few) / (TALK.full - TALK.few), voices = TALK.most * (1 - Math.exp(-Math.pow(many, TALK.bend))); // and how loud they are together
      const hall = this.halls.some((p) => Math.hypot(p[0] - t.x, p[1] - t.z) < MACELLUM);
      const market = work * (hall ? 1 : MARKETS[quarter.id] || 0);
      const room = this._room(eye, roof), street = voices * low * out * (room ? 1 - (room.at ? 0.2 : 0.85) * room.level : 1), hum = HUM.level * dens * day * ramp(agl, HUM.from, 60) * clamp(1 - agl / HUM.gone);
      const heard = { edge: Math.min(dulled(1 - Math.exp(-many), TALK.edge), dulled(shut, 900), dulled(agl / 60, HUM.edge)), lean: lean(folk.x - t.x, folk.z - t.z, 15) * low };
      const few = day * (1 - ramp(folk.n, FEW[0], FEW[1])), take = this._street(t, agl, many);
      wanted.set('street' + take, Object.assign({ role: 'bed.street', take, level: Math.max(street * Math.sqrt((1 - market) * (1 - few)), hum) }, heard));
      wanted.set('group', Object.assign({ role: 'bed.group', level: street * Math.sqrt((1 - market) * few) }, heard));
      wanted.set('market', Object.assign({ role: 'bed.market', level: street * Math.sqrt(market) }, heard));

      if (room) wanted.set(room.key, Object.assign({ role: room.role, level: room.level * clamp(1 - agl / 60), edge: room.at ? 1800 : 16000 }, room.at ? { at: room.at } : null));
      if (low > 0) this._doings(wanted, eye, day, 1 - rain);

      // A quiet street or garden: birds in the morning and evening, insects at midday, more where something grows; at night the dogs
      // of the city, far off. In rain none.
      const green = this._green.reduce((sum, g) => sum + g, 0) / LOOKS, still = Math.pow(1 - talk, 2) * (1 - rain) * out, night = clamp(1 - day * 2.5);
      const quiet = still * (0.35 + 0.65 * green) * clamp(day * 2 - 0.6) * clamp(1 - agl / 70);
      const noon = ramp(hour, 9.5, 11.5) * (1 - ramp(hour, 15.5, 17.5));
      wanted.set('dawn', { role: 'bed.dawn', level: quiet * Math.sqrt(1 - noon), edge: dulled(shut, 700) });
      wanted.set('noon', { role: 'bed.noon', level: quiet * Math.sqrt(noon), edge: dulled(shut, 700) });
      wanted.set('night', { role: 'bed.night', level: still * night * clamp(1 - agl / 200), edge: dulled(shut, 700) });

      // Wind: a slow gust that wanders, as faint and dull up high as in the street. What one hears of the air in flight is `Audio.rush`, by the speed.
      const now = performance.now() / 1000;
      if (now - this._lastGust > 3) {
        this._lastGust = now;
        this._gust = 0.6 + Math.random() * 0.7;
      }
      wanted.set('wind', { role: 'bed.wind', level: this._gust * (roof ? 0.1 : 0.25), edge: 1200 * this._gust });

      // Rain: all round in the open, on the tiles over one's head under a roof.
      wanted.set('rain', { role: 'bed.rain', level: rain * (roof ? 0.3 * (1 - shut) : 1), edge: roof ? 3000 : 16000 });
      wanted.set('roof', { role: 'bed.roof', level: roof ? rain : 0 });
      const struck = sky && sky.thunder(); // the way to the lightning
      if (struck) audio.thunder(t.x + struck.x * 400, eye + 60, t.z + struck.z * 400);

      // Water: the nearest fountains, each from its place, and the Tiber from its nearest bank.
      for (const f of this._fountains(eye)) {
        const wall = this._walled(f.x, f.y, f.z);
        wanted.set(f.key, { role: 'bed.fountain', level: f.k * audio.fade(f.d, FOUNTAINS.reach) * (wall ? 0.35 : 1), edge: audio.edge(f.d, wall), at: [f.x, f.y, f.z] });
      }
      let river = null;
      for (const ring of this.rivers) {
        const n = nearestOnRing(ring, t.x, t.z);
        if (Rome.geom.pointInRing(t.x, t.z, ring)) n.d = 0; // on a bridge or a boat
        if (!river || n.d < river.d) river = n;
      }
      const wide = river ? Math.hypot(river.d, agl) : Infinity;
      if (wide < RIVER_REACH) wanted.set('river', { role: 'bed.river', level: Math.pow(1 - wide / RIVER_REACH, 2) * out, edge: dulled(Math.max(shut, wide / RIVER_REACH), 900), lean: river.d ? lean(river.x - t.x, river.z - t.z, 12) : 0 });

      // Carts under way, the nearest two: oxen and heavy wheels, or a mule and a light one.
      const carts = [];
      for (const v of this.vehicles && low > 0 && !Rome.clock.paused && !Rome.clock.held ? this.vehicles.around(t.x, t.z, CARTS.reach, Rome.clock.t) : []) {
        const kind = Rome.vehicleKinds[v.of.kind];
        if (v.v > 0.2 && kind !== 'courier') carts.push({ v, kind, y: this.terrain.heightAt(v.x, v.z) + 0.6 });
      }
      for (const c of carts) c.d = Math.hypot(c.v.x - t.x, c.y - eye, c.v.z - t.z);
      for (const { v, kind, y, d } of carts.sort((a, b) => a.d - b.d).slice(0, CARTS.most)) {
        const wall = this._walled(v.x, y + 0.6, v.z);
        wanted.set(v.of, { role: kind === 'plaustrum' || kind === 'wagon' ? 'bed.oxcart' : 'bed.cart', level: audio.fade(d, CARTS.reach) * (wall ? 0.35 : 1), edge: audio.edge(d, wall), at: [v.x, y, v.z] });
      }

      if (this._rider) {
        const { key, at, d, stride, bare } = this._rider, wall = this._walled(...at);
        wanted.set(key, { role: 'bed.gallop', level: audio.fade(d, HOOF_REACH) * (wall ? 0.35 : 1), edge: Math.min(audio.edge(d, wall), bare ? 2200 : 16000), rate: Math.min(1.25, Math.max(0.8, GALLOP / stride)), at });
      }

      // A popina: the talk of its guests all round when one is in it, from its door when one is not, and cups, dice and stools from where they sit.
      for (const h of Rome.bathers ? Rome.bathers.houses.values() : []) {
        if (!h.tavern || h.tavern.folk || h.quiet || h.hush) continue;
        const dx = h.centre[0] - t.x, dz = h.centre[1] - t.z, d = Math.hypot(dx, dz, agl > 6 ? agl : 0), guests = d < TAVERN_REACH ? h.people.filter((p) => p.settled) : [];
        if (!guests.length) continue;
        const near = roof ? clamp((TAVERN_REACH - d) / 10) : 0.4 * Math.pow(1 - d / TAVERN_REACH, 2), full = Math.min(GUESTS.most, guests.length / GUESTS.full);
        wanted.set(h, { role: 'bed.tavern', take: Math.abs(Math.round(h.centre[0] + h.centre[1])) % 2, level: full * near, edge: roof ? 16000 : 1800, lean: lean(dx, dz, 8) });
        if (!audio.due('tavern', 3, 8, (guests.length / 8) * (1 - d / TAVERN_REACH), true)) continue;
        const g = guests[Math.floor(Math.random() * guests.length)], sounds = TAVERN[g.spot && g.spot.talk] || TAVERN.table;
        audio.work(draw(sounds), g.at[0], g.at[1] + 0.8, g.at[2]);
      }
      audio.running(wanted);

      // In a public latrine (world/publicrooms.js): the water in its gutter, and by day flies.
      const latrine = Rome.errands ? Rome.errands.nearest('latrine', t.x, t.z, DRIP_REACH) : null;
      if (latrine && Math.abs(eye - latrine.s.y) < 4) {
        const { s, d } = latrine, a = Math.random() * 6.3;
        if (audio.due('drip', 1.5, 4.5, 1)) audio.drip(s.x + Math.cos(a), s.y + 0.1, s.z + Math.sin(a));
        if (day > 0.3 && d < 5 && audio.due('fly', 5, 14, 1)) audio.call('fly', s.x + Math.cos(a) * 1.2, s.y + 0.7 + Math.random(), s.z + Math.sin(a) * 1.2);
      }

      // Work: out of an open shop or from behind the door of a house, the near ones most. How often goes by how much of it is
      // within earshot, so a street of shops is lively and a lane between blank walls is still.
      const places = agl < 60 ? this._workplaces(eye, work, quarter) : [], open = places.filter((p) => !p.rests);
      if (open.length && audio.due('work', 2.5, 7.5, quarter.noise * Math.min(1, places.reduce((sum, p) => sum + p.w, 0)) * (0.5 + 0.5 * talk), true)) {
        const p = open[draw(open.map((q) => q.w * q.w))], kind = draw(p.sounds);
        this._rested.set(p.of, performance.now() / 1000);
        audio.work(kind, p.x, p.y, p.z, p.inside && kind !== 'door' ? true : undefined);
      }

      // Coins chink where people buy, at the counter of a shop close by; flies where meat hangs.
      const counters = places.filter((p) => !p.inside && p.of.t === 'shop' && Math.hypot(p.x - t.x, p.z - t.z) < COIN_REACH);
      if (counters.length && audio.due('coin', 7, 20, talk * work, true)) {
        const p = counters[Math.floor(Math.random() * counters.length)];
        audio.coin(p.x, p.y - 0.2, p.z);
      }
      const meat = counters.find((p) => p.of.kind === 'butcher' && Math.hypot(p.x - t.x, p.z - t.z) < 4);
      if (meat && audio.due('fly', 5, 14, 1)) audio.call('fly', meat.x, meat.y + 0.4, meat.z);

      if (low > 0) this._animals(eye, day, 1 - rain);

      // Sparrows: a call from the top of what stands at some place round, a roof or a tree over planted ground. By day, not in a shower.
      if (audio.due('bird', 6, 18, (1 - talk * 0.75) * (agl < 60 ? 1 : 0.3) * clamp(day * 2 - 0.6) * (1 - rain), true)) {
        const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 24;
        const bx = t.x + Math.cos(a) * r, bz = t.z + Math.sin(a) * r;
        const land = this.terrain.heightAt(bx, bz), top = this.collision ? this.collision.groundAt(bx, bz, Infinity) : land;
        audio.call('bird', bx, top > land + 2 ? top + 0.5 : land + 5 + Math.random() * 4, bz);
      }

      // Night: crickets trill from the verges and gardens round, more where it is quiet, none in rain or in a crowd.
      if (audio.due('cricket', 1.5, 5.5, night * (1 - rain) * (1 - talk) * (agl < 40 ? 1 : 0.2), true)) {
        const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 16;
        const cx = t.x + Math.cos(a) * r, cz = t.z + Math.sin(a) * r;
        if (this._ground({ x: cx, z: cz }) !== 'stone') audio.call('cricket', cx, this.terrain.heightAt(cx, cz) + 0.2, cz);
      }
    }
  }

  Rome.systems.AudioSystem = AudioSystem;
})(window.Rome);
