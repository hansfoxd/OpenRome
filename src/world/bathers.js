/**
 * Bathers: the people in the public baths. They join the crowd (render/crowd.js)
 * while the camera is near a building whose interior is loaded (world/interiors.js), and cost what a passer-by costs.
 *
 * The interior's `people` gives way points, the ways between them, and places to be: a bench, a pool, a massage table, the
 * sand of the palaestra. One person has a place at a time. They stay a while, then walk to another. Bathers come in dressed,
 * undress in the changing room, bathe with a cloth round the hips (women with a breast band as well) and dress again to
 * leave; others come to talk, read or eat in their clothes, and keep out of the bathing rooms.
 *
 *   people: { nodes: { name: [x, y, z?] }, links: [[a, b]], spots: [{ k kind, n node, p [x, y, z], h heading, w 1 for bathers,
 *             c 1 a place to undress, via }], doors: [node], bare: [nodes of the bathing rooms], track: [[x, y]] the run round
 *             the sand (east side, mirrored for the west unless `one` is 1), bathers, clothed, radius: this building's own numbers }
 *
 * Women bathe from the opening to the 7th hour and men from the 8th to dusk and a little after, as the rules of the mine
 * at Vipasca have it (ILS 6891); that Titus' baths did the same is an assumption (grade D). At night the baths are shut.
 *
 * A bath with rooms apart for women has both at all hours: `ladies` [the nodes of those rooms, their
 * door among them], where only women go, and `women`, how many bathe there. Men bathe in the rest; who is dressed goes where they like.
 *
 * The guests of a popina are the same people with nothing to undress for: `tavern` 1, `hours` [from, to]
 * (over midnight if need be), `guests` [[from this hour, so many]], `women` the share of them, and `t` on a spot: what is talked about there.
 *
 * So are the sick in the halls of Aesculapius, who lie asleep in their clothes: `quiet` 1, nobody
 * talks and there is no noise of a tavern; `o` on a spot: [from, to], the hours in which it is used.
 *
 * And so are the people of the Curia, the Basilicas and before the Rostra, with a few words more: `folk` the row of
 * Rome.wardrobe.MIX they are dressed from, `called` [title, description] of one of them and `words` { t of a spot: the same }, `stay`
 * { kind of place: [least, most seconds] }, `hush` 1 for no noise of a tavern though they talk, and `keep` 1 on a spot: whoever has it
 * stays there, and it is filled first (a judge, a keeper behind his counter).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** People are drawn while the camera is this near the middle of the building, m (inside the near tier of the crowd). */
    radius: 100,
    keep: 20,
    /** The data of a building with people but no rooms is asked for within this many metres. */
    ask: 260,
    /** How many bathe, and how many are there in their clothes, where the building does not say. */
    bathers: 46,
    clothed: 12,
    /** How much longer a way through the bathing rooms seems to someone in their clothes. */
    detour: 6,
    /** Hours: women from, men from, shut from. */
    hours: [6, 13, 21],
    /** Walking and running, m/s. */
    walk: 1.0,
    run: 2.7,
    /** Seconds in a place, least and most; and in the changing room. */
    stay: { stand: [14, 40], sit: [25, 80], pool: [30, 80], lie: [40, 90], sleep: [240, 900], run: [40, 70] },
    change: [7, 14],
    /** Seconds in a place that is kept (`keep`). */
    keepers: [900, 3000],
    /** Share of the places they choose among that lie nearest, so that nobody crosses the building each time. */
    near: 0.45,
    /** How often one who could go to somebody of the staff does. */
    toStaff: 0.35,
    /** And how often they go where somebody is already, within `beside` metres, so that there is someone to talk to. */
    company: 0.6,
    beside: 5,
    /** The share of the guests of a popina who eat at their table or at the bar. */
    eats: 0.6,
  };

  // roles of a crowd row (render/crowd.js): what the figure wears and how it holds itself
  const TOWEL = 5, POSE = { sit: 6, lie: 7, sleep: 11 }, SEATED = 8, ASLEEP = 11;
  const PREFIX = 'bather:';
  /** Where the guests of a popina eat (`talk` of a place), and out of what. */
  const MEALS = new Set(['table', 'bar']), BOWL = Rome.schema.CLOTHES.HANDS.indexOf('bowl');

  /** The ways and places of one building, in the world. */
  class House {
    constructor(rec, raw, base) {
      const P = raw.people, place = Rome.interiors.frame(rec, base), head = rec.headingDeg || 0;
      this.key = PREFIX + rec.id;
      this.rec = rec;
      this.centre = rec.position;
      const names = Object.keys(P.nodes), index = new Map(names.map((k, i) => [k, i]));
      this.names = names;
      this.nodes = names.map((k) => { const n = P.nodes[k]; return place(n[0], n[1], n[2] === undefined ? 0.09 : n[2]); });
      const bare = new Set((P.bare || []).map((k) => index.get(k)));
      this.links = names.map(() => []);
      for (const [a, b] of P.links) {
        const i = index.get(a), j = index.get(b), A = this.nodes[i], B = this.nodes[j], d = Math.hypot(A[0] - B[0], A[2] - B[2]);
        const far = bare.has(i) || bare.has(j) ? d * settings.detour : d;
        this.links[i].push([j, d, far]);
        this.links[j].push([i, d, far]);
      }
      this.spots = P.spots.map((s) => {
        const a = ((s.h + head) * Math.PI) / 180;
        return { kind: s.k, node: index.get(s.n), name: s.n, p: place(...s.p), dir: [Math.sin(a), -Math.cos(a)], wet: !!s.w, via: s.via ? place(...s.via) : null, change: !!s.c, track: s.p[0] < 0 ? 1 : 0, by: null, talk: s.t || '', keep: !!s.keep, open: s.o || null };
      });
      this.sand = new Set(P.spots.filter((s) => s.k === 'run').map((s) => s.n)); // the nodes of the palaestra
      this.tracks = [1, P.one ? 1 : -1].map((e) => (P.track || []).map((q) => place(e * q[0], q[1], 0.06))); // round the sand of the palaestra on the east, and on the west
      this.doors = P.doors.map((k) => index.get(k));
      this.tavern = P.tavern ? P : null;
      this.quiet = !!P.quiet;
      this.ladies = P.ladies ? new Set(P.ladies.map((k) => index.get(k))) : null;
      // [bathers or dressed, how many, women or men where that does not go by the hour]
      this.want = this.tavern ? [[false, 0]] : [[true, P.bathers || settings.bathers, this.ladies ? false : undefined], [false, P.clothed || settings.clothed]];
      if (this.ladies) this.want.push([true, P.women, true]);
      this.hush = !!P.hush;
      this.folk = P.folk || 'rich'; // the row of Rome.wardrobe they are dressed from
      this.words = P.words || {};
      this.called = P.called || null;
      this.stay = Object.assign({}, settings.stay, P.stay);
      this.ways = [new Map(), new Map()]; // for bathers and for the dressed: node -> the way back to it from every node
      this.people = [];
      this.count = 0;
      this.phase = -1;
    }

    /** Whether a place, or a door, is for a woman (or a man) in a bath with rooms apart. */
    open(node, woman, wet) { return !this.ladies || (this.ladies.has(node) ? woman : !(woman && wet)); }

    /** From node `a` to node `b`: the nodes on the way, both included, and its length. `dressed`: round the bathing rooms if that can be. */
    way(a, b, dressed) {
      const ways = this.ways[dressed ? 1 : 0], c = dressed ? 2 : 1;
      let w = ways.get(b);
      if (!w) {
        const n = this.nodes.length, dist = new Array(n).fill(Infinity), next = new Array(n).fill(-1), done = new Array(n).fill(false);
        dist[b] = 0;
        for (;;) {
          let u = -1;
          for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
          if (u < 0) break;
          done[u] = true;
          for (const l of this.links[u]) if (dist[u] + l[c] < dist[l[0]]) { dist[l[0]] = dist[u] + l[c]; next[l[0]] = u; }
        }
        ways.set(b, (w = { dist, next }));
      }
      const path = [a];
      for (let i = a; i !== b && i >= 0; ) { i = w.next[i]; path.push(i); }
      return { path, length: w.dist[a] };
    }
  }

  class Visitor {
    /** `wet`: a bather, else one who stays dressed. `inside`: is there already, else comes in at a door. */
    constructor(house, rand, wet, woman, inside) {
      this.house = house;
      this.rand = rand;
      this.wet = wet;
      this.woman = woman;
      const cg = Rome.crowdgen;
      let a;
      do a = cg.appearance(rand, house.folk); while (a.misc[1] || (a.look[3] < 0.75) || !!a.misc[3] !== woman);
      if (house.guards) cg.perhapsForeign(house.guards, a, house.folk, house.centre[0], house.centre[1], house.friend);
      house.friend = a.tongue || ''; // the next who comes may be with them, and speak as they do
      this.tongue = a.tongue || '';
      this.dressed = { look: a.look, role: a.misc[3] };
      this.dress = a.dress; // in a towel it does not count (Rome.wardrobe.dressOf)
      // a cloth round the hips, the rest bare; `cloak` set gives a woman her breast band
      this.towel = { look: [rand() < 0.7 ? 0 : 1, woman ? 0 : -1, a.look[2], a.look[3]], role: TOWEL };
      this.phase = a.misc[0];
      this.bare = wet && inside;
      this.gone = false;
      this.leaving = false;
      this.settled = false; // in a place, and not walking or running
      this.talk = null; // a conversation (world/bathtalk.js) holds them in their place; `towards`: whom they face
      this.towards = null;
      this.quiet = 0;
      this.queue = []; // what is still to walk: { p, v } and at last { stay }
      this.spot = null;
      if (inside) {
        this.spot = this._choose(null, (s) => s.wet === wet);
        this.at = this.spot ? this.spot.p : house.nodes[0];
        if (this.spot) this.queue.push({ stay: this.spot, first: true });
      } else {
        const doors = house.doors.filter((d) => house.open(d, woman, wet));
        this.node = doors[Math.floor(rand() * doors.length)];
        this.at = house.nodes[this.node];
        this._plan();
      }
      this.look = this._wears().look.slice();
      this.misc = [this.phase, 0, 0, 0];
    }

    _wears() { return this.bare ? this.towel : this.dressed; }

    /** A free place that passes `ok`, more likely a near one; it is theirs from now on. */
    _choose(from, ok) {
      const hour = this.house.hour;
      const free = this.house.spots.filter((s) => !s.by && ok(s) && this.house.open(s.node, this.woman, s.wet) && (!s.open || (hour >= s.open[0] && hour < s.open[1])) && (!s.staff || Rome.characters.awake(s.staff, this.house.hour)));
      if (!free.length) return null;
      const post = free.find((s) => s.keep);
      if (post) { post.by = this; return post; }
      if (from !== null) {
        const d = new Map(free.map((s) => [s, this.house.way(from, s.node, !this.bare).length]));
        free.sort((a, b) => d.get(a) - d.get(b));
        free.length = Math.max(1, Math.ceil(free.length * settings.near));
      }
      const served = free.filter((q) => q.staff); // now and then to the staff
      const beside = free.filter((q) => this.house.spots.some((o) => o.by && o.by !== this && o.by.settled && Math.hypot(o.p[0] - q.p[0], o.p[2] - q.p[2]) < settings.beside));
      const among = served.length && this.rand() < settings.toStaff ? served : beside.length && this.rand() < settings.company ? beside : free;
      const s = among[Math.floor(this.rand() * among.length)];
      s.by = this;
      return s;
    }

    /** Where to go next, and the way there. */
    _plan() {
      const H = this.house, R = this.rand;
      let node = this.node, next = null;
      if (this.spot) {
        node = this.spot.node;
        if (this.spot.via) this.queue.push({ p: this.spot.via });
        this.spot.by = null;
      }
      if (this.leaving && !this.bare) {
        this.spot = null;
        const doors = H.doors.filter((d) => H.open(d, this.woman, this.wet)).map((d) => ({ d, l: H.way(node, d, true).length })).sort((a, b) => a.l - b.l);
        for (const i of H.way(node, doors[0].d, true).path) this.queue.push({ p: H.nodes[i] });
        this.queue.push({ gone: true });
        return;
      }
      const old = this.spot;
      if (this.wet && this.bare === this.leaving) next = this._choose(node, (s) => s.change && s !== old); // to undress, or to dress again
      if (!next) next = this._choose(node, (s) => s.wet === this.bare && s !== old) || this._choose(node, (s) => (this.bare || !s.wet) && s !== old);
      this.spot = next;
      if (!next) { this.leaving = true; this.bare = false; this.node = node; this.queue.push({ stay: null }); return; }
      this.changing = this.wet && next.change && this.bare === this.leaving;
      const off = () => (R() - 0.5) * 0.7; // not all in one line
      const path = H.way(node, next.node, !this.bare).path;
      for (const i of path) { const p = H.nodes[i]; this.queue.push({ p: [p[0] + off(), p[1], p[2] + off()] }); }
      if (next.via) this.queue.push({ p: next.via });
      this.queue.push({ p: next.p }, { stay: next });
    }

    leave() { this.leaving = true; }

    start(now) { return this.next(now); }

    next(t) {
      if (this.gone) return this._still(t, 1e6, this.dir || [0, 1], 0);
      if (this.talk && this.settled) return this._still(t, 1, this._facing(this.spot.dir, this.spot.kind), this.spot.kind);
      this.settled = false;
      if (!this.queue.length) this._plan();
      const q = this.queue.shift();
      if (q.gone) { this.gone = true; return this._still(t, 1e6, [0, 1], 0); }
      if (q.p) return this._go(t, q.p, q.run ? settings.run : settings.walk);
      const s = q.stay;
      if (!s) return this._still(t, 5, [0, 1], 0);
      this.settled = s.kind !== 'run';
      if (this.changing) {
        const [a, b] = settings.change, half = (a + (b - a) * this.rand()) / 2;
        this.changing = false;
        this.queue.unshift({ dress: true, stay: s });
        return this._still(t, half, s.dir, s.kind);
      }
      if (q.dress) this.bare = !this.bare;
      const [a, b] = s.keep ? settings.keepers : this.house.stay[s.kind], time = q.dress ? 4 : (a + (b - a) * this.rand()) * (q.first ? this.rand() : 1);
      if (s.kind === 'run') {
        const T = this.house.tracks[s.track];
        for (let left = time, i = this._corner(T); left > 0; i = (i + 1) % T.length) {
          const p = T[i], from = this.queue.length ? this.queue[this.queue.length - 1].p : this.at;
          left -= Math.hypot(p[0] - from[0], p[2] - from[2]) / settings.run + 0.01;
          this.queue.push({ p, run: true });
        }
        const f = this.queue.shift();
        return this._go(t, f.p, settings.run);
      }
      return this._still(t, time, s.dir, s.kind);
    }

    /** The way they look in a place: at the one they talk to, if they stand; who sits or lies keeps to the bench. */
    _facing(dir, kind) {
      const o = this.towards;
      if (!o || POSE[kind]) return dir;
      const dx = o[0] - this.at[0], dz = o[2] - this.at[2], l = Math.hypot(dx, dz);
      return l > 0.2 ? [dx / l, dz / l] : dir;
    }

    /** Asked by the crowd to look again (Crowd.recheck): one who has begun to talk turns round. */
    recheck(now) {
      if (!this.talk || !this.settled || this.turned) return null;
      this.turned = true;
      return this._still(now, 1, this._facing(this.spot.dir, this.spot.kind), this.spot.kind);
    }

    /** The corner of the running track `T` after the nearest one. */
    _corner(T) {
      let best = 0;
      T.forEach((p, i) => { if (Math.hypot(p[0] - this.at[0], p[2] - this.at[2]) < Math.hypot(T[best][0] - this.at[0], T[best][2] - this.at[2])) best = i; });
      return (best + 1) % T.length;
    }

    _go(t, p, v) {
      const a = this.at, d = Math.hypot(p[0] - a[0], p[2] - a[2]);
      this.at = p;
      const dur = Math.max(0.15, d / v);
      return this._row([a[0], a[1], a[2], t, p[0], p[1], p[2], dur], t + dur, 0);
    }

    _still(t, time, dir, kind) {
      const p = this.at;
      return this._row([p[0], p[1], p[2], t, p[0] + dir[0], p[1], p[2] + dir[1], 0], t + time, kind);
    }

    _row(seg, at, kind) {
      const w = this._wears(), towel = w.role === TOWEL;
      const eats = this.settled && !!this.house.tavern && !!this.spot && MEALS.has(this.spot.talk) && !this.spot.keep && !this.dress[2] && (this.phase * 313.7) % 1 < settings.eats;
      const misc = [this.phase + (eats ? Rome.mouths.turns('eat', 'chew') : 0), 0, shade(seg), POSE[kind] ? (towel || POSE[kind] === ASLEEP ? POSE[kind] : SEATED) : w.role];
      const r = { seg, at };
      if (!this.began || w.look !== this.look || misc.some((v, i) => v !== this.misc[i])) { // only then: it stills the hands and the mouth of one who speaks (Crowd.gesture)
        this.began = true;
        this.look = r.look = w.look;
        this.misc = r.misc = misc;
        if (eats) r.dress = [this.dress[0], this.dress[1], BOWL, this.dress[3]];
      }
      return r;
    }
  }

  /** The `toga` number of a crowd row for one who stands under a roof (render/crowd.js: below 0 takes less light of the sky), else 0. */
  function shade(seg) {
    const c = Rome.game && Rome.game.collision;
    return c && c.ceilingAt((seg[0] + seg[4]) / 2, (seg[2] + seg[6]) / 2, seg[1] + 1.9) < Infinity ? -1 : 0;
  }

  const houses = new Map(); // landmark id -> House

  function drop(crowd, h) {
    Rome.bathtalk.stop(h, Rome.clock.t);
    for (const p of h.people) crowd.dropChunk(p.key);
    houses.delete(h.rec.id);
  }

  /** 0 women's hours, 1 men's or everybody's, 2 shut. */
  function phaseAt(hour, tavern, ladies) {
    if (tavern) { const [a, b] = tavern.hours; return (a < b ? hour >= a && hour < b : hour >= a || hour < b) ? 1 : 2; }
    const [w, m, s] = settings.hours;
    return hour >= s || hour < w ? 2 : hour < m && !ladies ? 0 : 1;
  }

  /** How many guests a popina has at `hour`: the last entry of its list that has begun, counted from its opening. */
  function guestsAt(tavern, hour) {
    const open = tavern.hours[0], h = hour < open ? hour + 24 : hour;
    let n = 0;
    for (const [from, many] of tavern.guests) if (h >= from) n = many;
    return n;
  }

  /** Fills the baths near the camera and empties the others. Called by CrowdSystem twice a second. */
  function scan(plan, terrain, crowd, cam) {
    const hour = Rome.sky ? Rome.sky.hour : 12, now = Rome.clock.t;
    for (const rec of plan.records('landmarks')) {
      const alone = Rome.interiors.peopled(rec.modelId); // no rooms, so nobody else asks for its data
      if (!alone && !Rome.interiors.has(rec.modelId)) continue;
      let h = houses.get(rec.id);
      const d = Array.isArray(rec.position) ? Math.hypot(rec.position[0] - cam.x, rec.position[1] - cam.z, cam.y - terrain.heightAt(rec.position[0], rec.position[1])) : Infinity;
      const raw = alone && d < settings.ask ? Rome.interiors.data(rec.modelId) : Rome.data.get('interior/' + rec.modelId);
      if (h && (d > ((raw && raw.people && raw.people.radius) || settings.radius) + settings.keep || h.centre !== rec.position || Math.abs(hour - h.hour) > 0.6)) { drop(crowd, h); h = null; } // far off, moved, or the clock was set by hand
      if (!raw || !raw.people || d > (raw.people.radius || settings.radius)) continue;
      const fresh = !h;
      if (!h) {
        h = new House(rec, raw, terrain.heightAt(rec.position[0], rec.position[1]));
        houses.set(rec.id, h);
        if (h.tavern && !raw.people.folk) h.folk = Rome.wardrobe.placeOf(plan, rec.position[0], rec.position[1]);
        h.guards = Rome.crowdgen.prepare(plan, terrain).guards;
      }
      h.hour = hour;
      const phase = phaseAt(hour, h.tavern, h.ladies);
      if (h.tavern) h.want[0][1] = guestsAt(h.tavern, hour);
      if (phase !== h.phase) {
        h.phase = phase;
        for (const p of h.people) p.leave();
      }
      h.people = h.people.filter((p) => { if (p.gone) crowd.dropChunk(p.key); return !p.gone; });
      if (!h.quiet) Rome.bathtalk.scan(plan, h, crowd, cam, now, hour);
      if (phase === 2) continue;
      // the first time they are all there; later one at a time comes in by a door
      for (const [wet, n, sex] of h.want) {
        let have = 0;
        for (const p of h.people) if (p.wet === wet && (sex === undefined || p.woman === sex) && !p.leaving) have++;
        if (h.tavern && have > n) { const p = h.people.find((q) => !q.leaving && !q.talk && !(q.spot && q.spot.keep)) || h.people.find((q) => !q.leaving && !q.talk); if (p) p.leave(); } // it empties one by one
        for (let k = have; k < n; k++) {
          const rand = Rome.crowdgen.rng(Rome.crowdgen.hash(rec.id) + h.count * 7919), woman = sex !== undefined ? sex : h.tavern ? rand() < h.tavern.women : h.ladies ? rand() < 0.35 : phase === 0;
          const p = new Visitor(h, rand, wet, woman, fresh);
          p.key = h.key + ':' + h.count++;
          if (!crowd.add(p.key, p, now)) { if (p.spot) p.spot.by = null; break; }
          h.people.push(p);
          if (!fresh) break;
        }
      }
    }
  }

  Rome.bathers = { scan, settings, House, Visitor, shade, houses };
})(window.Rome);
