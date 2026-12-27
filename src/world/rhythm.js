/**
 * The rhythm of the day: where the people of the streets are going, by the hour.
 *
 *   dawn        men in togas hurry to the doors of the great houses, wait there to greet their patron, and go their way
 *   morning     some women walk to the baths, whose hours for them these are (world/bathers.js); from the seventh hour on the men
 *   evening     somebody of rank walks home from dinner in a file of slaves, a torch in front
 *   by day      a few street sellers go about with a tray, stop and cry their wares
 *   night       a boy with a lantern walks before each of the heavy carts that are let in after dark (world/carts.js)
 *
 * The first two draw nobody new: a share of the ordinary walkers (world/crowdgen.js) is given a `purpose`, and at each junction
 * takes the street that leads there (`lead`). The way is read from a field over the street network, metres to the nearest goal from
 * every junction, worked out once. Clothes are changed only on those who are out of sight. The few who stand at a door already
 * when one comes near it, the sellers, the files and the boys are rows of the crowd like everybody. All grade D: the shares are estimates.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /**
     * What some of the walkers are about: the hours, who, the share of them, how many metres of street they come from at most, how much
     * faster than others they walk, and what they put on (a sort of world/wardrobe.js).
     */
    jobs: [
      { to: 'patrons', hours: [4.6, 7.4], who: 'men', share: 0.45, reach: 450, pace: 1.3, wear: 'citizen' },
      { to: 'baths', hours: [9, 12.4], who: 'women', share: 0.2, reach: 450, pace: 1 },
      { to: 'baths', hours: [12.8, 17.6], who: 'men', share: 0.4, reach: 550, pace: 1 },
    ],
    /** Share of the modest houses (`domus`) whose master has clients; all the great ones do. m from its door to the street at most. */
    patrons: 0.4, street: 12,
    /** Seconds a client waits at the door, and somebody stays in the baths. */
    greeting: [35, 130], bathing: [90, 240],
    /** Those who wait already when one comes near: doors at once, m from the camera, how many at a great house and at another. */
    waiting: { doors: 8, radius: 230, great: [3, 7], modest: [1, 3] },
    /** Files on their way home: the hours, how many at once near the camera, how near, how far from the house, s from one to the next. */
    homeward: { hours: [19.2, 23.8], files: 2, near: [45, 210], drop: 290, way: [90, 520], every: 7, gap: 1.3, speed: 1.1 },
    /** Street sellers: the hours, how many at once near the camera, how near they come into the city and how far off they are given up (m), s from one to the next, their pace, how often they stop to cry their wares and for how long. */
    sellers: { hours: [6.5, 19], most: 3, near: [30, 130], drop: 190, every: 9, speed: 0.95, stops: 0.4, stand: [6, 15] },
    /** m from the camera within which a cart of the night has its boy, and how far he walks before the animals. */
    boys: { radius: 260, ahead: 1.6 },
  };
  // walked to by those who are about it, never passed by chance, so they have no hours and no chance (world/errands.js)
  Object.assign(Rome.errands.settings, { greeting: { hold: settings.greeting }, bath: { hold: settings.bathing } });

  const STEP = 2; // m between street samples (plan/roadnet.js)

  const hash = (s) => Rome.crowdgen.hash(s), rng = (n) => Rome.crowdgen.rng(n), between = (r, [a, b]) => a + r * (b - a);
  const during = (h, [a, b]) => (a < b ? h >= a && h < b : h >= a || h < b);
  const hourNow = () => (Rome.sky && typeof Rome.sky.hour === 'number' ? Rome.sky.hour : 12);

  // ------------------------------------------------------------------ the goals, and the way to them

  let known = null; // { roads, patrons, baths }: a field each, for the network they were worked out on

  const usable = (e) => !!e.samples && e.samples.length > 3;

  /** The street sample nearest to (x, z) within `reach` m, as { edge, idx }, or null. */
  function sampleNear(edges, x, z, reach) {
    let best = null, bd = reach;
    for (const { edge, box } of edges) {
      if (x < box[0] - bd || x > box[2] + bd || z < box[1] - bd || z > box[3] + bd) continue;
      const S = edge.samples;
      for (let i = 1; i < S.length - 1; i++) { const d = Math.hypot(S[i].x - x, S[i].z - z); if (d < bd) { bd = d; best = { edge, idx: i }; } }
    }
    return best;
  }

  /** `goals` ({ edge, idx, ... }) as a field: { goals, byEdge: edge -> its goals, dist: junction -> metres to the nearest }. */
  function fieldOf(goals) {
    const byEdge = new Map(), dist = new Map(), open = [];
    const reach = (n, d) => { if (n && d < (dist.has(n) ? dist.get(n) : Infinity)) { dist.set(n, d); open.push([d, n]); } };
    for (const g of goals) {
      if (!byEdge.has(g.edge)) byEdge.set(g.edge, []);
      byEdge.get(g.edge).push(g);
      reach(g.edge.from, g.idx * STEP);
      reach(g.edge.to, (g.edge.samples.length - 1 - g.idx) * STEP);
    }
    while (open.length) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
      const [d, n] = open.splice(k, 1)[0];
      if (d > dist.get(n)) continue;
      for (const q of n.ends || []) if (usable(q.edge)) reach(q.end === 0 ? q.edge.to : q.edge.from, d + q.edge.len);
    }
    return { goals, byEdge, dist };
  }

  /** The front doors of the houses whose masters have clients. */
  function patronsOf(plan, edges) {
    const out = [], blocks = plan.derivedSources && plan.derivedSources.blocks;
    for (const b of (blocks && blocks.buildings) || []) {
      const great = b.type === 'domus_grand', id = b.lot.id;
      if (!great && (b.type !== 'domus' || rng(hash('patron' + id))() > settings.patrons)) continue;
      const w = b.wings[0], k = w.faces.findIndex((f) => f.front);
      if (k < 0 || w.faces[k].kind !== 'street') continue;
      const p = w.ring[k], q = w.ring[(k + 1) % w.ring.length], o = w.faces[k].o, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
      const at = sampleNear(edges, x + o[0], z + o[1], settings.street);
      if (at) out.push({ id, great, x, z, o, y: b.floorY, edge: at.edge, idx: at.idx, spots: null });
    }
    return out;
  }

  /** The public baths, each with the way in that its record gives (`approach`, from the street to the changing room). */
  function bathsOf(plan, edges) {
    const out = [];
    for (const r of plan.records('landmarks')) {
      if (r.use !== 'baths' || !Array.isArray(r.approach) || r.approach.length < 2 || !plan.builtRecord(r)) continue;
      const at = sampleNear(edges, r.approach[0][0], r.approach[0][1], settings.street);
      if (at) out.push({ id: r.id, way: r.approach, edge: at.edge, idx: at.idx });
    }
    return out;
  }

  function learn(plan) {
    if (known && known.roads === plan.roads) return known;
    if (!plan.roads || !plan.roads.nodes) return null;
    const edges = plan.roads.edges.filter((e) => usable(e) && !Rome.roadkinds.of(e.kind).draw.stairs).map((edge) => {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const s of edge.samples) { box[0] = Math.min(box[0], s.x); box[1] = Math.min(box[1], s.z); box[2] = Math.max(box[2], s.x); box[3] = Math.max(box[3], s.z); }
      return { edge, box };
    });
    return (known = { roads: plan.roads, patrons: fieldOf(patronsOf(plan, edges)), baths: fieldOf(bathsOf(plan, edges)) });
  }

  /** Metres to the nearest goal of `field` from sample `idx` of `edge`, and how: { d, dir, goal (if it lies on this street) }. */
  function fromHere(field, edge, idx) {
    let best = null;
    const offer = (d, dir, goal) => { if (d < (best ? best.d : Infinity)) best = { d, dir, goal }; };
    for (const g of field.byEdge.get(edge) || []) offer(Math.abs(g.idx - idx) * STEP, g.idx < idx ? -1 : 1, g);
    if (field.dist.has(edge.from)) offer(idx * STEP + field.dist.get(edge.from), -1, null);
    if (field.dist.has(edge.to)) offer((edge.samples.length - 1 - idx) * STEP + field.dist.get(edge.to), 1, null);
    return best;
  }

  /**
   * Which way the walker `w` goes on for its purpose: { dir, goal (if it lies ahead on this street), end (the street to take, at a
   * junction) }, or null if no street leads there.
   */
  function lead(w) {
    const field = known && known[w.purpose];
    if (!field) return null;
    if (!w.atEnd) return fromHere(field, w.edge, w.idx);
    const node = w.dir > 0 ? w.edge.to : w.edge.from;
    let best = null;
    for (const q of (node && node.ends) || []) {
      if (!usable(q.edge)) continue;
      const r = fromHere(field, q.edge, q.end === 0 ? 0 : q.edge.samples.length - 1), dir = q.end === 0 ? 1 : -1;
      if (r && r.dir === dir && (!best || r.d < best.d)) best = { d: r.d, dir, goal: r.goal, end: q };
    }
    if (best && best.end.edge === w.edge) best.end = null; // back the way they came
    return best;
  }

  // ------------------------------------------------------------------ at the goal

  /** Where clients stand before a door: metres along the wall from its middle and out from it. The doorway stays free. */
  const BEFORE = [[1.35, 0.9], [-1.35, 0.9], [2.2, 0.8], [-2.2, 0.8], [1.8, 1.8], [-1.8, 1.8], [2.9, 1.5], [-2.9, 1.5], [3.5, 0.8], [-3.5, 0.8]];

  /** The places before the door of `goal`. */
  function spotsOf(goal, terrain) {
    if (goal.spots) return goal.spots;
    const { x, z, o } = goal, y = Rome.roads.heights(goal.edge, terrain)[goal.idx];
    goal.spots = BEFORE.map(([u, v]) => ({ kind: 'greeting', x: x - o[1] * u + o[0] * v, z: z + o[0] * u + o[1] * v, y, at: [x, z], edge: goal.edge, idx: goal.idx, until: 0, who: null, pals: null }));
    for (const s of goal.spots) s.pals = goal.spots;
    return goal.spots;
  }

  /** The place at `goal` for the walker `w` at time `t` (as those of world/errands.js), or null if there is none left. */
  function placeAt(w, goal, t) {
    if (!goal.way) return spotsOf(goal, w.terrain).find((s) => s.until <= t) || null;
    let y = w.pos[1];
    const via = goal.way.map(([x, z]) => [x, z, (y = Rome.crowdgen.floorAt(x, z, y))]), [x, z] = via.pop();
    return { kind: 'bath', via, x, y, z, at: [x, z], edge: goal.edge, idx: goal.idx, until: 0, who: null, pals: [], hides: true };
  }

  // ------------------------------------------------------------------ who is about what

  /** The numbers of a person that never change, from their phase: whether a job is theirs. */
  const lot = (p) => (p.misc[0] * 377.7) % 1;

  function jobOf(p, hour) {
    if (p.look[3] < 0.8 || p.misc[1]) return null; // children, and those with a load
    const who = p.misc[3] === 1 ? 'women' : 'men', r = lot(p);
    return settings.jobs.find((j) => j.who === who && r < j.share && during(hour, j.hours)) || null;
  }

  /** Gives the walker `p` the purpose of `job`, if a goal is near enough. */
  function begin(p, job) {
    const field = known[job.to], at = p.mode === 'street' ? { edge: p.edge, idx: p.idx } : p.zone.portals[0];
    const r = at && fromHere(field, at.edge, at.idx);
    if (!r || r.d > job.reach) return;
    p.purpose = job.to;
    p.speed *= (p.hurry = job.pace);
  }

  function finish(p) {
    p.purpose = '';
    p.speed /= p.hurry || 1;
    p.hurry = 1;
  }

  /** Puts on, or takes off, the clothes of a job. */
  function dress(crowd, slot, p, sort) {
    if (sort) {
      const o = Rome.wardrobe.outfit(sort, rng(Math.floor(lot(p) * 1e6)));
      p.own = { look: p.look, misc: p.misc, dress: p.dress };
      p.look = [o.look[0], o.look[1], p.look[2], p.look[3]];
      p.misc = [p.misc[0], 0, o.toga ? 1 : 0, p.misc[3]];
      p.dress = o.dress;
    } else {
      Object.assign(p, p.own);
      p.own = null;
    }
    p.worn = sort;
    crowd.wear(slot);
  }

  let last = null; // the hour of the scan before

  function walkers(crowd, hour, ahead, cam, now) {
    const set = last !== null && Math.abs(hour - last) > 0.3 && Math.abs(hour - last) < 23.7; // the clock was moved by hand: at once
    last = hour;
    for (let slot = 0; slot < crowd.high; slot++) {
      const p = crowd.people[slot];
      if (!p || p.constructor !== Rome.crowdgen.Walker || p.rank === undefined) continue; // soldiers have no rank
      const job = jobOf(p, hour);
      if (!p.purpose && p.hurry > 1) finish(p); // been there
      if (p.job !== job) {
        finish(p);
        p.job = job;
        if (job && !p.within) begin(p, job);
        p.sort = (p.purpose && job.wear) || '';
        crowd.rank[slot] = p.sort ? p.rank * 0.25 : p.rank; // a client is up before the others
        if (set) crowd.jumped();
      }
      if ((p.worn || '') !== p.sort && !p.room && (set || crowd.unseen(slot, now, cam, ahead))) dress(crowd, slot, p, p.sort);
    }
  }

  // ------------------------------------------------------------------ those at the doors already

  /** Somebody who waits at a door when one comes near it; when they have been let go, a walker like the others. */
  class Caller extends Rome.crowdgen.Walker {
    constructor(ctx, seed, look, place, hold) {
      super(ctx, seed, look, { edge: place.edge, idx: place.idx, dir: seed % 2 ? 1 : -1 });
      this.place = place;
      this.hold = hold;
    }
    start(now) {
      const p = this.place;
      this.pos = [p.x, Rome.crowdgen.floorAt(p.x, p.z, p.y), p.z];
      this.errand = { place: p, hold: this.hold, until: now + this.hold, round: [] };
      p.until = now + this.hold;
      p.who = this;
      return this._busy(now);
    }
  }

  const doors = new Map(); // goal -> the key of those who wait there

  function waiting(plan, terrain, crowd, cam, now, hour) {
    const S = settings.waiting, open = during(hour, settings.jobs[0].hours);
    for (const [goal, key] of doors) {
      const d = Math.hypot(goal.x - cam.x, goal.z - cam.z);
      if (d < S.radius + 60 && open) continue;
      if (d < S.radius + 60) { for (const slot of crowd.byChunk.get(key) || []) crowd.rank[slot] = 2; continue; } // they go in when nobody looks
      crowd.dropChunk(key);
      doors.delete(goal);
    }
    if (!open || doors.size >= S.doors) return;
    const near = known.patrons.goals.filter((g) => !doors.has(g) && Math.hypot(g.x - cam.x, g.z - cam.z) < S.radius);
    near.sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z));
    for (const goal of near.slice(0, S.doors - doors.size)) {
      const key = 'calls:' + goal.id, r = rng(hash(key)), n = Math.round(between(r(), goal.great ? S.great : S.modest)), ctx = Rome.crowdgen.prepare(plan, terrain);
      doors.set(goal, key);
      crowd.reserve(key);
      const free = spotsOf(goal, terrain).filter((s) => s.until <= now && !(crowd.footing && crowd.footing.blocked(s.x, s.z, s.y)));
      for (const place of free.slice(0, n)) {
        const look = Rome.errands.person(r, r() < 0.85 ? 'citizen' : 'townsman');
        const c = new Caller(ctx, hash(goal.id) + Math.floor(r() * 1e6), look, place, between(r(), settings.greeting));
        if (!crowd.add(key, c, now)) break;
      }
    }
  }

  // ------------------------------------------------------------------ home behind a torch

  /** A place in the streets `near` ([least, most] m) the camera where somebody may come into the city unseen and that `fits`(edge, sample number, sample), as [edge, sample number], or null. */
  function startNear(plan, cam, ahead, near, r, fits) {
    const out = [];
    for (const e of plan.roads.edges) {
      if (!usable(e) || Rome.roadkinds.of(e.kind).draw.stairs) continue;
      for (let i = 4; i < e.samples.length - 4; i += 8) {
        const s = e.samples[i], dx = s.x - cam.x, dz = s.z - cam.z, d = Math.hypot(dx, dz);
        if (d < near[0] || d > near[1] || (d < 120 && dx * ahead.x + dz * ahead.z > 0)) continue; // nobody appears in sight
        if (fits(e, i, s)) out.push([e, i]);
      }
    }
    return out.length ? out[Math.floor(r() * out.length)] : null;
  }

  /** Leads a file to the door of a house and through it. */
  class Host extends Rome.crowdgen.Walker {
    chatty() { return false; }
    _enter() { return null; }
    _call(t, goal) {
      const { x, z, o } = goal, y = Rome.crowdgen.floorAt(x + o[0], z + o[1], this.pos[1]), out = [x + o[0] * 1.1, y, z + o[1] * 1.1];
      this.homing = true;
      Rome.doors.call(goal, t + 14);
      return this._walk(t, [out, [x - o[0] * 0.6, Math.max(y, goal.y), z - o[1] * 0.6]]);
    }
    _nextStreet(t) {
      if (!this.homing) return super._nextStreet(t);
      this.done = true; // through the door
      return this._stand(t, 1);
    }
  }

  const RANK = [['senator', 2], ['knight', 4], ['lady', 1]];
  /** The people of a file, in their order: a slave with a torch, whoever it is for, perhaps a guest, more slaves. */
  function household(r) {
    const slave = (holds, light) => Object.assign(Rome.errands.person(r, 'house slave', holds), { lantern: light });
    let x = r() * 7, sort = 'knight';
    for (const [s, w] of RANK) { x -= w; if (x <= 0) { sort = s; break; } }
    const out = [slave('', 'torch'), Rome.errands.person(r, sort)];
    if (r() < 0.5) out.push(Rome.errands.person(r, r() < 0.5 ? 'knight' : 'merchant'));
    out.push(slave('staff', false));
    if (r() < 0.5) out.push(slave('', 'torch'));
    for (const p of out) p.misc[2] = -2; // in the light of the torches (render/crowd.js)
    return out;
  }

  const files = new Map(); // key -> Rome.patrols.File
  let nextFile = 0, count = 0;

  function homeward(plan, terrain, crowd, cam, ahead, now, hour) {
    const S = settings.homeward;
    for (const [key, f] of files) {
      if (!f.gone && Math.hypot(f.at[0] - cam.x, f.at[2] - cam.z) < S.drop) continue;
      crowd.dropChunk(key);
      files.delete(key);
    }
    if (!during(hour, S.hours) || files.size >= S.files || now < nextFile) return;
    nextFile = now + S.every;
    const r = rng(hash('home' + ++count) + Math.floor(now)), field = known.patrons;
    const city = Rome.carts.cityOf(plan), town = (e, s) => city.isBuilt(s.x, s.z) && !Rome.roadkinds.of(e.kind).rural; // no such file on a road in the country
    const start = startNear(plan, cam, ahead, S.near, r, (e, i, s) => { const h = town(e, s) && fromHere(field, e, i); return h && h.d > S.way[0] && h.d < S.way[1]; });
    if (!start) return;
    const [edge, idx] = start, { dir } = fromHere(field, edge, idx), people = household(r);
    const host = new Host(Rome.crowdgen.prepare(plan, terrain), Math.floor(r() * 1e9), people[1], { edge, idx, dir });
    host.purpose = 'patrons';
    host.speed = S.speed;
    host.rested = Infinity;
    host._settle();
    const file = new Rome.patrols.File(host, people, S.gap, now), key = 'home:' + count;
    files.set(key, file);
    crowd.reserve(key);
    for (const m of file.men) if (!crowd.add(key, m, now)) break;
  }

  // ------------------------------------------------------------------ street sellers

  /** What they sell: who says the `speech` records (data/city/speech.js), a word for the card, how they are dressed, what they hold and the colour of what lies on it. */
  const WARES = [
    { who: 'sausage seller', title: 'Sausage seller', sort: 'craftsman', holds: 'pedlar tray', colour: 'rust', about: 'He carries hot sausages through the streets on a tray. Martial complains of how hoarse such men shouted.' },
    { who: 'chickpea seller', title: 'Chickpea seller', sort: 'labourer', holds: 'pedlar tray', colour: 'ochre', about: 'Hot chickpeas were the cheapest thing to eat in the street.' },
    { who: 'bread seller', title: 'Bread seller', sort: 'townsman', holds: 'tray on the head', about: 'He sells the loaves of a bakery from door to door.' },
    { who: 'match seller', title: 'Match seller', sort: 'labourer', holds: 'pedlar tray', colour: 'yellow', about: 'He gives sulphur matches for broken glass, which can be melted again. Martial knew his like from across the Tiber.' },
  ];

  class Seller extends Rome.crowdgen.Walker {
    constructor(ctx, seed, look, init, ware) {
      super(ctx, seed, look, init);
      this.speed = settings.sellers.speed;
      this.rested = Infinity; // at work: no fountain, no shop
      this.voice = { title: ware.title, category: 'person', tag: 'Invented', description: ware.about, kind: 'speech', recordId: '', height: 1.75, partner: '', now: () => ({ key: 'cry', urgent: false, lines: Rome.speech.linesFor(ware.who, 'cry') }) };
    }
    chatty() { return false; }
    _nextStreet(t) {
      const S = settings.sellers;
      return !this.stopped && !this.atEnd && this.rand() < S.stops ? this._stand(t, between(this.rand(), S.stand)) : super._nextStreet(t);
    }
  }

  const sellers = new Map(); // key -> Seller
  let nextSeller = 0;

  function selling(plan, terrain, crowd, cam, ahead, now, hour) {
    const S = settings.sellers, open = during(hour, S.hours) && !(Rome.sky && Rome.sky.weather === 'rain');
    for (const [key, p] of sellers) {
      const d = Math.hypot(p.pos[0] - cam.x, p.pos[2] - cam.z), slot = (crowd.byChunk.get(key) || [])[0];
      if (d < S.drop && slot !== undefined && (open || !crowd.unseen(slot, now, cam, ahead))) continue;
      crowd.dropChunk(key);
      sellers.delete(key);
    }
    if (!open || sellers.size >= S.most || now < nextSeller) return;
    nextSeller = now + S.every;
    const r = rng(hash('seller' + ++count) + Math.floor(now)), bu = Rome.carts.builtUp(plan), start = startNear(plan, cam, ahead, S.near, r, (e, i, s) => bu.dist(s.x, s.z) < 10);
    if (!start) return;
    const about = [...sellers.values()].map((p) => p.ware), free = WARES.filter((w) => !about.includes(w)), ware = free[Math.floor(r() * free.length)];
    const look = Rome.errands.person(r, ware.sort, ware.holds);
    if (ware.colour) look.dress[3] = Rome.wardrobe.row('tunic', '', '', 'none', ware.colour)[3] % 16 + 16 * Math.floor(look.dress[3] / 16);
    look.misc[1] = 1;
    const p = new Seller(Rome.crowdgen.prepare(plan, terrain), Math.floor(r() * 1e9), look, { edge: start[0], idx: start[1], dir: r() < 0.5 ? 1 : -1 }, ware), key = 'seller:' + count;
    p.ware = ware;
    p.rank = undefined;
    sellers.set(key, p);
    crowd.reserve(key);
    crowd.add(key, p, now);
  }

  // ------------------------------------------------------------------ a light before the carts

  /** A boy who walks before the animals of cart `v` (world/carts.js) with a lantern. */
  class Linkboy {
    constructor(v, front, r) {
      const a = Rome.errands.person(r, 'house slave');
      this.v = v;
      this.front = front + settings.boys.ahead;
      a.look[3] = 0.82 + r() * 0.1;
      this.look = a.look; this.misc = [a.misc[0], a.misc[1], -1, a.misc[3]]; this.dress = a.dress;
      this.lantern = true;
    }
    start(now) { return this.next(now); }
    next(t) {
      const v = this.v, r = v.next(t), st = v.state(t + v.offset), s = r.seg, go = (x) => v.place(Math.max(0, Math.min(v.L, x + st.dir * this.front)), st.dir);
      const a = go(st.s);
      if (!st.moving) return { seg: [a[0], a[1], a[2], t, a[0] + a[3] * st.dir, a[1], a[2] + a[4] * st.dir, 0], at: r.at };
      const b = go(st.s + st.dir * v.v * s[7]);
      if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.05) return { seg: [a[0], a[1], a[2], t, a[0] + a[3] * st.dir, a[1], a[2] + a[4] * st.dir, 0], at: r.at }; // at the end of the way
      return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], s[7]], at: r.at };
    }
  }

  const boys = new Map(); // the key of a cart -> that of its boy

  function linkboys(plan, crowd, vehicles, cam, now) {
    const S = settings.boys, list = (plan._carts && plan._carts.list) || [];
    for (const [id, key] of boys) {
      const v = list[id], p = v && vehicles.has(id) && v.at(now);
      if (p && Math.hypot(p[0] - cam.x, p[1] - cam.z) < S.radius + 40) continue;
      crowd.dropChunk(key);
      boys.delete(id);
    }
    for (const v of list) {
      if (!v.nightOnly || boys.has(v.id) || !vehicles.has(v.id)) continue;
      const p = v.at(now);
      if (Math.hypot(p[0] - cam.x, p[1] - cam.z) > S.radius) continue;
      const key = 'boy:' + v.id;
      boys.set(v.id, key);
      crowd.reserve(key);
      crowd.add(key, new Linkboy(v, vehicles.kinds[v.kind].box[2], rng(hash(key))), now);
    }
  }

  /** Called with the other scans of the crowd (ecs/systems/crowd.js). `ahead`: the way the camera looks. */
  function scan(plan, terrain, crowd, vehicles, cam, ahead, now) {
    if (!learn(plan)) return;
    const hour = hourNow();
    walkers(crowd, hour, ahead, cam, now);
    waiting(plan, terrain, crowd, cam, now, hour);
    homeward(plan, terrain, crowd, cam, ahead, now, hour);
    selling(plan, terrain, crowd, cam, ahead, now, hour);
    if (vehicles) linkboys(plan, crowd, vehicles, cam, now);
  }

  Rome.rhythm = { settings, scan, lead, placeAt, learn, fromHere, startNear, files, sellers, doors, boys, Caller, Host, Linkboy, Seller };
})(window.Rome);
