/**
 * Errands: why people stop in a street. The mesh of a near chunk tells what it holds that
 * people come for (`mb.spot`, handed on in `mesh.userData.spots` as emitters are): the front of an open shop, a street
 * fountain, a crossroads shrine, a public latrine, a watch-house. From a spot come
 *
 *   places     where one stands before it, each filed under the street sample it is reached from. A street walker
 *              (world/crowdgen.js) who passes may turn aside to a free one, stay a while and go on (`offer`, `facing`).
 *   residents  people who are there all day: the shopkeeper, somebody filling a jar, two who chat, the firemen on watch,
 *              the sitters of a latrine, others each time one comes back. They cost a row in the crowd and nothing a frame.
 *
 * Both go when the chunk does. Nothing is stored; grade D. How many come is multiplied by the character of the quarter
 * (plan/quarters.js) where there is one. Shares and times are estimates.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** For each kind of place: the chance that somebody who passes turns aside, how long they stay (s), the hours. */
    shop: { chance: 0.045, hold: [10, 32], hours: [7, 17.5] },
    lateShop: { chance: 0.045, hold: [12, 40], hours: [7, 22] },
    fountain: { chance: 0.28, hold: [18, 55], hours: [5.5, 20] },
    shrine: { chance: 0.1, hold: [8, 22], hours: [6, 20.5] },
    /** The chance is that of a whole latrine, for a man with empty hands and no toga (`fits`). */
    latrine: { chance: 0.3, hold: [40, 130], hours: [5, 21.5] },
    /** Seconds after an errand before the next. */
    rest: [20, 70],
    /** m from a street sample to a place that belongs to it. */
    reach: 7.5,
    /** Chance of a keeper in an open shop, and of each of the others at a spot. */
    keeper: 0.6, filling: 0.75, chatting: 0.55, praying: 0.35, waiting: 0.35,
    /** Most who sit in a latrine by day when one comes near, and m between them, so that nobody sits in another's lap. */
    sitters: 4, elbow: 0.7,
    /** On a stone bench: the hours, and that anybody sits there; at a rich door in the hours of the greeting; that a second one sits by; m from which one may see them change. */
    bench: { hours: [10, 20], chance: 0.45, greeting: [5, 10], clients: 0.85, second: 0.4, change: 14 },
    /** m from the camera within which residents are in the crowd; those who sit are drawn near only. */
    radius: 260, sitting: 50,
  };
  /** Kinds of shop with a craftsman in them. */
  const CRAFT = new Set(['craft', 'smith', 'potter', 'dyer', 'fullery', 'cobbler', 'leather', 'carpenter', 'mason']);

  const chunks = new Map(); // chunk key -> { spots, places, key }
  let byEdge = new Map(), roads = null, samples = null, plan = null, land = null;

  const B = 8;
  const cell = (x, z) => Math.floor(x / B) * 65536 + Math.floor(z / B);

  /** The street samples of the plan on a grid, made again when the streets change. */
  function learn() {
    if (!plan || !plan.roads || roads === plan.roads) return;
    roads = plan.roads;
    samples = new Map();
    for (const edge of roads.edges) {
      const S = edge.samples;
      if (!S || S.length < 4 || (Rome.roadkinds.of(edge.kind).draw.stairs)) continue;
      for (let i = 1; i < S.length - 1; i++) {
        const k = cell(S[i].x, S[i].z);
        if (!samples.has(k)) samples.set(k, []);
        samples.get(k).push([edge, i, S[i].x, S[i].z]);
      }
    }
    byEdge = new Map();
    for (const c of chunks.values()) {
      leave(c); // who sweeps a street knows it, and through it the whole of the old network
      c.groups = null;
      for (const p of c.places) { p.who = null; p.until = 0; file(p); }
    }
  }

  /** Files a place under the street sample nearest to it, or to the door it lies behind. */
  function file(p) {
    const [x, z] = p.via ? p.via[0] : [p.x, p.z];
    let best = null, bd = settings.reach;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of samples.get(cell(x + i * B, z + j * B)) || []) {
      const d = Math.hypot(s[2] - x, s[3] - z);
      if (d < bd) { bd = d; best = s; }
    }
    p.edge = best && best[0];
    if (!best) return;
    p.idx = best[1];
    if (!byEdge.has(p.edge)) byEdge.set(p.edge, []);
    byEdge.get(p.edge).push(p);
  }

  const much = (x, z, what) => { const q = Rome.quarters && plan ? Rome.quarters.at(plan, x, z) : null; return (q && q.crowd && q.crowd[what]) || 1; };

  /**
   * The places of a spot: { x, y, z, at: [x, z] what one looks at, kind, chance, until }. One behind a door has `via`, the
   * points outside and inside it ([x, z, y]), and a seat has `seat`: where one sits, at: [x, z], to: the way one faces.
   */
  function placesOf(s) {
    const out = [], put = (kind, x, z, y, at, k) => out.push({ kind, x, y, z, at, chance: settings[kind].chance * k, until: 0, who: null, pals: null });
    if (s.t === 'shop') {
      const ex = -s.dz, ez = s.dx, v = s.kind === 'thermopolium' ? 1.1 : 0.8, k = much(s.x, s.z, 'counter');
      for (const u of s.hw > 2.2 ? [-0.55, 0.55] : [0]) put(s.late ? 'lateShop' : 'shop', s.x + ex * u + s.dx * v, s.z + ez * u + s.dz * v, s.g, [s.x + ex * u - s.dx, s.z + ez * u - s.dz], k);
      for (const p of out) p.trade = s.kind;
    } else if (s.t === 'fountain') {
      const k = much(s.x, s.z, 'fountain'), n = s.wall ? 1 : -1; // where the water lies along `ay`
      for (const [u, v] of s.wall ? [[0.45, 1.25], [-0.45, 1.25], [1.25, 0.5], [-1.25, 0.5]] : [[0.5, 1.3], [-0.5, 1.3], [1.4, 0.3], [-1.4, 0.3], [1.5, -0.6], [-1.5, -0.6]]) {
        const x = s.x + s.ax[0] * u + s.ay[0] * v * n, z = s.z + s.ax[1] * u + s.ay[1] * v * n;
        put('fountain', x, z, s.y, [s.x, s.z], k);
      }
    } else if (s.t === 'shrine') {
      const k = much(s.x, s.z, 'shrine');
      for (const [u, v] of [[0, 1.35], [0.75, 1.6], [-0.75, 1.6]]) put('shrine', s.x - s.dz * u + s.dx * v, s.z + s.dx * u + s.dz * v, s.y, [s.x, s.z], k);
    }
    else if (s.t === 'latrine') {
      const k = much(s.x, s.z, 'latrine') / s.seats.length, via = [[...s.door[0], s.g], [...s.door[1], s.y]];
      for (const q of s.seats) { put('latrine', q.stand[0], q.stand[1], s.y, q.at, k); Object.assign(out[out.length - 1], { seat: q, via }); }
    }
    for (const p of out) p.pals = out;
    return out;
  }

  /** The spots of chunk `key` (null: none). Replaces what it had. */
  function set(key, spots) {
    remove(key);
    if (!spots || !spots.length) return;
    const c = { key, spots, places: [], stale: true };
    for (const s of spots) { s.places = placesOf(s); c.places.push(...s.places); }
    chunks.set(key, c);
    learn();
    if (samples) for (const p of c.places) if (!p.edge) file(p);
  }

  function remove(key) {
    const c = chunks.get(key);
    if (!c) return;
    chunks.delete(key);
    leave(c);
    const edges = new Set(c.places.map((p) => p.edge));
    for (const e of edges) {
      const l = (byEdge.get(e) || []).filter((p) => !c.places.includes(p));
      if (l.length) byEdge.set(e, l); else byEdge.delete(e);
    }
    for (const p of c.places) { p.shut = true; p.edge = null; }
  }
  const gone = []; // chunks whose residents are still to leave: { key, groups: [{ key }] }
  /** The residents of `c` are to leave. The names alone are kept: nobody may look here for a long time (the editor), and people and places hold their street. */
  function leave(c) { if (c.groups) gone.push({ key: c.key, groups: c.groups.map((g) => ({ key: g.key })) }); }

  const hour = () => (Rome.sky && typeof Rome.sky.hour === 'number' ? Rome.sky.hour : 12);

  /** Whether the walker `w` would go into a latrine: a grown man on foot with empty hands, in nothing that trails on the floor. */
  const fits = (w) => !!w.dress && !Rome.wardrobe.WOMENS.has(w.dress[0]) && !w.misc[1] && !w.misc[2] && !w.misc[3] && w.look[3] >= 0.8;
  /** Whether nobody sits on the seat `p`, or right beside it, at time `t`. */
  const roomAt = (p, t) => p.pals.every((q) => q.until <= t || Math.hypot(q.x - p.x, q.z - p.z) >= settings.elbow);

  /** The place that the walker `w` turns aside to between samples `from` and `to` of their street at time `t`, or null. */
  function offer(w, from, to, t) {
    const l = byEdge.get(w.edge);
    if (!l || w.rested > t) return null;
    const a = Math.min(from, to), b = Math.max(from, to), h = hour();
    for (const p of l) {
      if (p.idx < a || p.idx > b || p.until > t || w.rand() >= p.chance) continue;
      const S = settings[p.kind];
      if (h < S.hours[0] || h > S.hours[1] || (p.seat && !(fits(w) && roomAt(p, t)))) continue;
      return p;
    }
    return null;
  }

  /** How long somebody stays at `p`, s. */
  const holdOf = (p, r) => settings[p.kind].hold[0] + r * (settings[p.kind].hold[1] - settings[p.kind].hold[0]);

  /** Which way one looks from `p`: at what one came for, or now and then at whoever stands beside one. */
  function facing(p, r, t) {
    if (p.kind !== 'shrine') for (const q of p.pals) if (q !== p && q.who && q.until > t && Math.hypot(q.x - p.x, q.z - p.z) < 1.7 && r < 0.6) return [q.x - p.x, q.z - p.z];
    return [p.at[0] - p.x, p.at[1] - p.z];
  }

  /** The way somebody on a seat faces, from `at` ([x, z]) along `to`: a little towards `chat`, the place of whom they talk to. */
  function sitting(at, to, chat) {
    if (!chat) return to;
    const dx = chat[0] - at[0], dz = chat[2] - at[1], l = Math.hypot(dx, dz) || 1;
    return [to[0] + (dx / l) * 0.55, to[1] + (dz / l) * 0.55];
  }

  /** The nearest spot of the kind `t` within `reach` m of (x, z), as { s, d }, or null. */
  function nearest(t, x, z, reach) {
    let best = null;
    for (const c of chunks.values()) for (const s of c.spots) {
      if (s.t !== t) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < reach && (!best || d < best.d)) best = { s, d };
    }
    return best;
  }

  // ------------------------------------------------------------------ residents
  /** Somebody who stays where they are; `turns` are the points they look at in turn, one for good. */
  class Resident {
    constructor(look, pos, turns, seed) {
      this.look = look.look; this.misc = look.misc; this.dress = look.dress; this.rank = look.rank; this.lantern = !!look.lantern; this.tongue = look.tongue || '';
      this.pos = pos; this.turns = turns; this.k = 0; this.rand = Rome.crowdgen.rng(seed);
    }
    start(now) { return this.next(now); }
    chatty() { return true; }
    turn(t) { return this.next(t); }
    next(t) {
      if (this.seat) { const p = this.pos, f = sitting([p[0], p[2]], this.seat.to, this.chat); return { seg: [p[0], p[1], p[2], t, p[0] + f[0], p[1], p[2] + f[1], 0], at: t + 1e6 }; }
      if (this.chat) return { seg: [this.pos[0], this.pos[1], this.pos[2], t, this.chat[0], this.pos[1], this.chat[2], 0], at: t + 30 }; // world/streettalk.js
      const p = this.pos, q = this.turns[this.k++ % this.turns.length];
      return { seg: [p[0], p[1], p[2], t, q[0], p[1], q[1], 0], at: this.turns.length > 1 ? t + 6 + this.rand() * 14 : t + 1e6 };
    }
  }

  /** Carries things from where they stand to `to` ([x, z], on the same floor) and comes back for more, with a rest at both ends. */
  class Carrier extends Resident {
    constructor(look, pos, to, seed) {
      super(look, pos, [to], seed);
      this.to = to;
      this.there = false; // at `to`
      this.walks = this.rand() < 0.5;
    }
    chatty() { return false; }
    next(t) {
      const p = this.pos, q = this.to, [a, b] = this.there ? [q, [p[0], p[2]]] : [[p[0], p[2]], q];
      this.walks = !this.walks;
      if (!this.walks) return { seg: [a[0], p[1], a[1], t, 2 * a[0] - b[0], p[1], 2 * a[1] - b[1], 0], at: t + 8 + this.rand() * 16 }; // sets down, or takes up
      const d = Math.max(0.5, Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.95);
      this.there = !this.there;
      return { seg: [a[0], p[1], a[1], t, b[0], p[1], b[1], d], at: t + d };
    }
  }

  /**
   * Somebody who gathers dung for the muck cart: goes along the street within reach of it, stops at what lies there, and
   * now and then comes back to the cart. A street walker (world/crowdgen.js), so it finds its way like one.
   */
  let Sweeper = null;
  function sweeper(s, look, seed, terrain) {
    if (!Sweeper) Sweeper = class extends Rome.crowdgen.Walker {
      chatty() { return false; } // at work in the roadway
      _nextStreet(t) {
        const r = this.rand, last = this.edge.samples.length - 2;
        this.atEnd = false;
        if (!this.stopped) { // bends to look at the ground before them
          const a = r() * 6.3;
          return this._stand(t, 5 + r() * 7, Math.sin(a), Math.cos(a));
        }
        const to = Math.max(1, Math.min(last, r() < 0.25 ? this.home : this.home + Math.round((r() - 0.5) * 34))), from = this.idx;
        if (to === from) return this._stand(t, 3 + r() * 4);
        this.dir = to > from ? 1 : -1;
        this.idx = to;
        const way = this._along(from, to, false);
        if (!way.length) return this._stand(t, 4 + r() * 4);
        way[way.length - 1] = this._at(this.edge, this.idx, this.dir, 0.2 + r() * 0.8);
        return this._walk(t, way, 0.8);
      }
    };
    const w = new Sweeper(Rome.crowdgen.prepare(plan, terrain), seed, look, { edge: s.e, idx: s.i, dir: 1 });
    w.home = s.i;
    return w;
  }

  /** A grown person of `sort` with empty hands, or holding `holds`. */
  function person(rand, sort, holds, role) {
    let a;
    do a = Rome.crowdgen.appearance(rand, 'ordinary'); while (a.look[3] < 0.8);
    const o = Rome.wardrobe.outfit(sort, rand), woman = Rome.wardrobe.WOMENS.has(o.dress[0]);
    const hand = holds ? Rome.schema.CLOTHES.HANDS.indexOf(holds) : 0;
    a.look = [o.look[0], o.look[1], a.look[2], (woman ? 0.89 : 0.95) + rand() * 0.09];
    a.dress = [o.dress[0], o.dress[1], hand, (o.dress[3] % 256) + 256 * o.dress[0]];
    a.misc = [a.misc[0], hand ? 1 : 0, o.toga ? 1 : 0, role === undefined ? (woman ? 1 : 0) : role];
    a.lantern = false;
    return a;
  }

  const WATER = ['slave woman', 'workwoman', 'house slave', 'townswoman'], PASSING = ['townsman', 'townswoman', 'workwoman', 'craftsman', 'house slave', 'labourer'], SITS = ['townsman', 'craftsman', 'labourer', 'house slave', 'merchant'], IDLE = SITS.concat(['townswoman', 'workwoman', 'countryman']);

  /** Those who sit in the latrine `s` at time `now`, others each time it is asked, and now and then one outside who waits for a friend. */
  function sittersOf(s, now) {
    for (const p of s.places) if (p.until === 1e12) p.until = 0;
    s.round = (s.round || 0) + 1;
    const seed = Rome.crowdgen.hash('sits' + Math.round(s.x * 10) + ',' + Math.round(s.z * 10) + ',' + s.round), r = Rome.crowdgen.rng(seed), out = [], h = hour(), S = settings.latrine.hours;
    const day = h >= S[0] && h <= S[1], n = day ? 1 + Math.floor(r() * settings.sitters) : r() < 0.4 ? 1 : 0;
    for (let k = 0; k < 24 && out.length < Math.min(n, s.places.length - 2); k++) {
      const p = s.places[Math.floor(r() * s.places.length)];
      if (!roomAt(p, now)) continue;
      const look = person(r, SITS[Math.floor(r() * SITS.length)], '', 8), one = new Resident(look, [p.seat.at[0], p.y, p.seat.at[1]], [], seed + out.length);
      p.until = 1e12;
      look.misc[2] = one.misc[2] = -1;
      one.rank = 0.1;
      one.seat = p.seat;
      one.room = 'latrine';
      out.push(one);
    }
    if (day && r() < settings.waiting) out.push(new Resident(person(r, SITS[Math.floor(r() * SITS.length)]), [s.wait[0], s.g, s.wait[1]], [s.door[1], s.door[0], [2 * s.wait[0] - s.x, 2 * s.wait[1] - s.z]], seed + 9));
    return out;
  }

  /** The part of the day on a bench: 0 nobody, 1 the hours of the greeting, 2 the rest of the day. */
  const benchTime = () => { const h = hour(), S = settings.bench; return h >= S.greeting[0] && h < S.greeting[1] ? 1 : h >= S.hours[0] && h < S.hours[1] ? 2 : 0; };

  /** The residents of a spot: { stand: [], sit: [] } of [look, pos, turns]. */
  function residentsOf(s, now) {
    const seed = Rome.crowdgen.hash(s.t + Math.round(s.x * 10) + ',' + Math.round(s.z * 10)), r = Rome.crowdgen.rng(seed), stand = [], sit = [];
    const of = (list) => list[Math.floor(r() * list.length)];
    let place = null; // the sort of place this is (world/wardrobe.js placeOf), found when it is first asked for
    // a few have a language of their own; `friend`: that of the one they stand with, which they share
    const foreign = (look, friend) => Rome.crowdgen.perhapsForeign(Rome.crowdgen.prepare(plan, land).guards, look, place === null ? (place = Rome.wardrobe.placeOf(plan, s.x, s.z)) : place, s.x, s.z, friend || '', true);
    const add = (to, look, pos, turns) => to.push(new Resident(look, pos, turns, seed + to.length));
    if (s.t === 'latrine') sit.push(...sittersOf(s, now));
    else if (s.t === 'shop') {
      if (r() < settings.keeper) {
        for (const w of Rome.trades.peopleOf(s, r)) {
          const look = person(r, w.sort || (CRAFT.has(s.kind) ? 'craftsman' : r() < 0.3 ? 'workwoman' : r() < 0.4 ? 'merchant' : 'townsman'), w.holds, w.sits ? 8 : undefined);
          look.misc[2] = -1; // under a roof
          look.rank = s.late ? 0.2 : 0.75 + r() * 0.2;
          foreign(look);
          look.misc[0] += Rome.mouths.turns(w.does, w.mouth);
          const to = w.sits ? sit : stand;
          add(to, look, [w.x, w.y, w.z], [w.to]);
          if (w.sits) to[to.length - 1].seat = { at: [w.x, w.z], to: [w.to[0] - w.x, w.to[1] - w.z] };
        }
      }
    } else if (s.t === 'fountain') {
      const P = s.places, k = Math.min(1.3, much(s.x, s.z, 'fountain')), take = (p, look, turns) => { p.until = 1e12; p.who = look; add(stand, look, [p.x, p.y, p.z], turns); };
      if (r() < settings.filling * k) take(P[0], foreign(person(r, of(WATER), r() < 0.6 ? 'bucket' : 'jar on the head')), [[s.x, s.z]]);
      if (r() < settings.chatting * k) {
        const [p, q] = s.wall ? [P[2], P[1]] : [P[3], P[5]];
        const one = foreign(person(r, of(PASSING)));
        take(p, one, [[q.x, q.z], [q.x, q.z], [s.x, s.z]]);
        take(q, foreign(person(r, of(PASSING), r() < 0.4 ? 'basket' : ''), one.tongue), [[p.x, p.z], [p.x, p.z], [s.x, s.z]]);
      }
    } else if (s.t === 'shrine') {
      if (r() < settings.praying * much(s.x, s.z, 'shrine')) { const p = s.places[0], look = person(r, of(PASSING)); p.until = 1e12; add(stand, look, [p.x, p.y, p.z], [[s.x, s.z]]); }
    } else if (s.t === 'bench') {
      const t = benchTime(), S = settings.bench, waits = s.rich && t === 1, room = s.seats.length;
      if (r() < (waits ? S.clients : t ? S.chance * Math.min(1.5, much(s.x, s.z, 'counter')) : 0)) {
        const n = Math.min(room, waits ? 1 + Math.floor(r() * 4) : r() < S.second ? 2 : 1), first = Math.floor(r() * (room - n + 1));
        for (let i = 0; i < n; i++) {
          const q = s.seats[first + i], look = person(r, waits ? (r() < 0.6 ? 'citizen' : 'townsman') : of(IDLE), '', 8);
          look.rank = waits ? r() * 0.25 : 0.4 + r() * 0.4; // a client is up early
          add(sit, look, [q[0], s.y, q[1]], []);
          sit[i].seat = { at: q, to: [s.dx, s.dz] }; // whom they talk to they look at, but the knees stay before the bench
        }
      }
    } else if (s.t === 'cart') {
      if (roads && roads.edges.includes(s.e)) for (const holds of ['bucket', 'tool on the shoulder']) {
        const look = person(r, r() < 0.5 ? 'labourer' : 'house slave', holds);
        look.rank = 0.7;
        stand.push(sweeper(s, look, seed + stand.length, land));
      }
    } else for (const w of s.people || []) { // a room of world/publicrooms.js says itself who is there
      const look = person(r, w.sort || 'townsman', w.holds, w.sits ? 8 : undefined);
      if (w.dress) { look.dress = w.dress; look.misc = [look.misc[0], w.dress[2] && !w.sits ? 1 : 0, 0, w.sits ? 8 : 0]; look.look[0] = w.tunic; } // on duty
      if (w.role) { look.misc = [look.misc[0], 0, 0, w.role]; look.dress = Rome.wardrobe.atWork(look.dress, w.role); } // bent over their work (render/crowd.js)
      if (w.roof) look.misc[2] = -1;
      look.rank = w.rank === undefined ? -1 : w.rank;
      look.lantern = !!w.light;
      const at = [w.x, s.y + (w.dy || 0), w.z];
      if (w.carry) stand.push(new Carrier(look, at, w.carry, seed + stand.length));
      else add(w.sits ? sit : stand, look, at, [w.to]);
    }
    return { stand, sit };
  }

  /** Lets residents in and out of the crowd round the camera. Called with the other scans (ecs/systems/crowd.js). */
  function scan(thePlan, terrain, crowd, cam, now) {
    plan = thePlan; land = terrain;
    learn();
    for (const c of gone.splice(0)) for (const g of c.groups || []) if (g.key && !(chunks.get(c.key) && chunks.get(c.key).groups)) crowd.dropChunk(g.key);
    for (const c of chunks.values()) {
      if (!c.groups) {
        c.groups = [{ key: 'errand:' + c.key, x: 0, z: 0, reach: settings.radius, people: [] }];
        for (const s of c.spots) {
          const { stand, sit } = residentsOf(s, now);
          c.groups[0].people.push(...stand);
          const again = s.t === 'latrine' || s.t === 'bench' ? s : null;
          if (sit.length || again) c.groups.push({ key: 'sitting:' + c.key + ':' + c.groups.length, x: s.x, z: s.z, reach: settings.sitting, people: sit, again, time: benchTime() });
        }
        const n = c.places.length || 1;
        for (const s of c.spots) { c.groups[0].x += s.x / c.spots.length; c.groups[0].z += s.z / c.spots.length; }
        c.groups = c.groups.filter((g) => (g.people.length || g.again) && n);
        for (const g of c.groups) crowd.dropChunk(g.key); // those of the mesh before this one
      }
      for (const g of c.groups) {
        const d = Math.hypot(g.x - cam.x, g.z - cam.z);
        if (g.again && g.again.t === 'bench' && g.time !== benchTime() && d > settings.bench.change) { // others sit there now
          g.time = benchTime(); g.people = residentsOf(g.again, now).sit;
          crowd.dropChunk(g.key);
        }
        const has = crowd.has(g.key);
        if (!has && d < g.reach) {
          crowd.reserve(g.key);
          for (const p of g.people) {
            if (p instanceof Resident && crowd.footing && !p.misc[2] && p.misc[3] !== 8 && crowd.footing.known(p.pos[0], p.pos[2])) {
              if (crowd.footing.blocked(p.pos[0], p.pos[2], p.pos[1])) continue;
              p.pos[1] = crowd.footing.floor(p.pos[0], p.pos[2], p.pos[1]) + 0.01;
            }
            if (!crowd.add(g.key, p, now)) break;
          }
        } else if (has && d > g.reach + 15) {
          crowd.dropChunk(g.key);
          if (g.again && g.again.t === 'latrine') g.people = sittersOf(g.again, now); // others by the time one is back
        }
      }
    }
  }

  Rome.errands = { settings, set, remove, offer, holdOf, facing, sitting, nearest, scan, person, Resident, chunks, places: () => byEdge };
})(window.Rome);
