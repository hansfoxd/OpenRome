/**
 * Conversations in the public baths and the popinae: two bathers side by side, or one
 * of the staff and a bather, say a few lines to each other in turn. The words are the plan's `talks` records; who talks
 * to whom is found as people come and go (world/bathers.js). Only people near enough to be heard begin, and they stay in
 * their place until they are done. ecs/systems/speech.js shows the lines, one after another (`talk` of a voice).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** People within this many metres of the camera begin to talk; beyond `ear + 8` they stop. */
    ear: 22,
    /** Farthest apart two bathers, and one of the staff and a bather, talk to each other, m. */
    reach: 5.4,
    staffReach: 7.5,
    /** Conversations at once, and how far the second is from the first, m, so that they do not run together. */
    most: 2,
    apart: 7,
    /** Seconds until one that nobody hears is given up, and the longest one may take. */
    unheard: 15,
    longest: 90,
    /** Seconds a bather, and one of the staff, is quiet after a conversation. */
    rest: [6, 18],
    staffRest: [18, 40],
    /** Seconds before the same words may be heard again; `retry` for words that were broken off. */
    again: 240,
    retry: 45,
    /** A place to stand before one of the staff: this far off, m, where no other place lies within `served`. */
    before: 1.5,
    served: 3,
  };

  const POOL = { cold: 'cold pool', hot: 'hot pool' };
  /** Staff who are spoken to by people in a towel; the others stand where one is dressed. */
  const UNDRESSED = new Set(['Clothes guard', 'Masseur', 'Hair plucker', 'Trainer', 'Furnace man', 'Slave with towels', 'Swimming teacher', 'Singing bather', 'Lady at her bath']);
  const HEIGHT = { sit: 1.45, lie: 0.8 };

  const between = (r) => r[0] + (r[1] - r[0]) * Math.random();
  const used = new Map(); // talks record -> when it was last begun, so that the same one does not come round soon
  let count = 0;

  /** Which `place` of the records a settled visitor is in. The nodes of cold rooms are named F or N (natatio) in the interiors. */
  function placeOf(p) {
    const s = p.spot;
    if (s.talk) return s.talk; // in a popina: at a table, over the dice, at the bar
    if (s.kind === 'pool') return /^[FN]/.test(s.name) ? POOL.cold : POOL.hot;
    if (s.kind === 'lie') return 'massage';
    if (s.change) return 'changing';
    if (!p.bare) return 'dressed';
    return p.house.sand.has(s.name) ? 'sand' : 'bench';
  }

  /** The record for these two that was said longest ago, or null. `tongue`: in that language (world/speech.js LANGUAGES), '' in Latin. */
  function choose(plan, house, places, staff, women, tongue) {
    let best = null, when = Infinity;
    for (const r of plan.records('talks')) {
      if ((r.staff || '') !== staff || (r.language || '') !== (tongue || '') || r.mixed || (!staff && !places.includes(r.place))) continue;
      if (r.who === (women ? 'men' : 'women') || (Array.isArray(r.at) && r.at.length && !r.at.includes(house.rec.id)) || !Rome.speech.timely(r)) continue;
      if (!Rome.speech.due(r, Rome.clock.t, settings.again)) continue; // broken off just now, or it follows one that is still to be heard
      const last = Rome.speech.lastSaid(used, r.id), t = last + Math.random() * 20 - (Rome.speech.timed(r) ? 5e4 : 0); // what is new comes first, and words about this hour or this weather
      if (Rome.clock.t - last < settings.again) continue;
      if (t < when && Rome.speech.parse(r.lines).length > 1) { best = r; when = t; }
    }
    return best;
  }

  /** Begins `rec` between `a`, who speaks first, and `b`: { person, key, at, own? (the voice of one of the staff) }. */
  function begin(house, rec, a, b, now) {
    const lines = Rome.speech.parse(rec.lines), talk = { rec, sides: [a, b], turns: lines.length, step: 0, next: now + 0.6, from: now, over: false, before: used.get(rec.id) };
    used.set(rec.id, now);
    count++;
    talk.sides.forEach((s, i) => {
      const said = { key: 'talk ' + count, urgent: false, lines: lines.filter((l, k) => k % 2 === i) }, other = talk.sides[1 - i];
      const dressed = !s.person.bare, name = house.rec.name || 'baths';
      const own = house.words[s.person.spot && s.person.spot.talk] || house.called;
      const words = s.own || (own && { title: own[0], category: 'person', tag: 'Invented', kind: 'speech', recordId: '', description: own[1], height: HEIGHT[s.person.spot.kind] || 1.8 }) || { title: house.tavern ? 'Guest' : dressed ? 'Visitor' : 'Bather', category: 'person', tag: 'Invented', kind: 'speech', recordId: '',
        description: (house.tavern ? 'Someone eating and drinking in the ' : dressed ? 'Someone come to the ' : 'Someone bathing in the ') + name + '.', height: HEIGHT[s.person.spot.kind] || 1.8 };
      s.person.voice = Object.assign(s.own ? Object.assign({}, words) : Rome.speech.inTongue(words, rec.language), { id: s.key, partner: other.key, talk, side: i, now: () => said });
      if (!s.own) s.person.talk = talk;
      s.person.towards = other.at;
      s.person.turned = false;
    });
    house.talks.push(talk);
  }

  function end(talk, now) {
    talk.over = true;
    if (talk.step >= talk.turns && (talk.read || 0) >= talk.turns - 1) Rome.speech.hear(talk.rec.id, now); // said to the end, with its lines on the screen
    else Rome.speech.unsaid(used, talk.rec.id, talk.before, now, settings.retry, talk.read > 0);
    for (const s of talk.sides) {
      s.person.voice = s.own || null;
      s.person.towards = null;
      s.person.talk = null;
      s.person.quiet = now + between(s.own ? settings.staffRest : settings.rest);
    }
  }

  /** The staff of a house: the named characters that a `talks` record gives lines to, near the building. */
  function staffOf(plan, house) {
    const titles = new Set(plan.records('talks').map((r) => r.staff).filter(Boolean)), c = house.centre;
    return plan.records('characters').filter((r) => titles.has(r.title) && Rome.schema.isPoint(r.position) && Math.hypot(r.position[0] - c[0], r.position[1] - c[1]) < 110);
  }

  /** Adds a place to stand before those of the staff who have none near, once the walls round them are there. */
  function places(house, cam) {
    const C = Rome.game && Rome.game.collision;
    for (const rec of house.staff) {
      const [x, z] = rec.position;
      if (house.placed.has(rec.id) || Math.hypot(x - cam.x, z - cam.z) > 45 || !C || !C.colliders.size) continue;
      house.placed.add(rec.id);
      if (house.spots.some((s) => Math.hypot(s.p[0] - x, s.p[2] - z) < settings.served)) continue;
      const near = house.nodes.map((n, i) => ({ n, i, d: Math.hypot(n[0] - x, n[2] - z) })).filter((k) => k.d < 14).sort((a, b) => a.d - b.d);
      for (const k of near.slice(0, 4)) {
        const u = Math.min(1, settings.before / Math.max(0.1, k.d)), p = [x + (k.n[0] - x) * u, k.n[1], z + (k.n[2] - z) * u];
        const free = [0.35, 1.1, 1.6].every((h) => C.clear(k.n[0], k.n[1] + h, k.n[2], p[0], p[1] + h, p[2])), floor = C.groundAt(p[0], p[2], p[1] + 0.5);
        if (!free || Math.abs(floor - p[1]) > 0.3) continue;
        const l = Math.max(0.1, Math.hypot(x - p[0], z - p[2]));
        house.spots.push({ kind: 'stand', node: k.i, name: house.names[k.i], p, dir: [(x - p[0]) / l, (z - p[2]) / l], wet: UNDRESSED.has(rec.title), via: null, change: false, track: 0, by: null, staff: rec });
        break;
      }
    }
  }

  /** Ends and begins the conversations of one house. Called with its people twice a second. */
  function scan(plan, house, crowd, cam, now, hour) {
    if (!house.talks) {
      house.talks = [];
      house.placed = new Set();
      house.staff = staffOf(plan, house);
    }
    places(house, cam);
    const far = (p) => Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z);
    for (const t of house.talks) {
      const [a, b] = t.sides, gone = t.sides.some((s) => (s.own ? !crowd.has(s.key) : s.person.gone));
      if (gone || t.step >= t.turns || now - t.from > (t.step ? settings.longest : settings.unheard) || Math.min(far(a.at), far(b.at)) > settings.ear + 8) end(t, now);
    }
    house.talks = house.talks.filter((t) => !t.over);
    if (house.talks.length >= settings.most) return;
    const free = [];
    for (const p of house.people) {
      if (!p.settled || p.talk || p.gone || p.quiet > now || !p.spot) continue;
      const d = far(p.at);
      if (d < settings.ear) free.push({ person: p, key: p.key, at: p.at, d });
    }
    free.sort((a, b) => a.d - b.d);
    const C = Rome.game && Rome.game.collision, taken = new Set();
    const hears = (a, b, reach) => a !== b && !taken.has(a) && !taken.has(b) && Math.abs(a.at[1] - b.at[1]) < 1.6 && Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < reach
      && (!C || C.clear(a.at[0], a.at[1] + 1.5, a.at[2], b.at[0], b.at[1] + 1.5, b.at[2]));
    const nearest = (a, reach) => free.filter((b) => hears(a, b, reach)).sort((p, q) => Math.hypot(p.at[0] - a.at[0], p.at[2] - a.at[2]) - Math.hypot(q.at[0] - a.at[0], q.at[2] - a.at[2]))[0];
    const pairs = [];
    for (const rec of house.staff) {
      if (!Rome.characters.awake(rec, hour)) continue;
      const key = Rome.characters.PREFIX + rec.id, slots = crowd.byChunk.get(key), person = slots && crowd.people[slots[0]];
      if (!person || !person.voice || person.voice.talk || person.quiet > now) continue;
      const i = slots[0] * 4, at = [crowd.seg1[i], crowd.seg1[i + 1], crowd.seg1[i + 2]], d = far(at);
      if (d < settings.ear) pairs.push({ a: { person, key, at, own: person.voice, d }, reach: settings.staffReach, staff: rec.title });
    }
    for (const a of free) pairs.push({ a, reach: settings.reach, staff: '' });
    pairs.sort((p, q) => p.a.d - q.a.d);
    for (const p of pairs) {
      if (house.talks.length >= settings.most) return;
      if (house.talks.some((t) => t.sides.some((o) => Math.hypot(o.at[0] - p.a.at[0], o.at[2] - p.a.at[2]) < settings.apart))) continue;
      const b = nearest(p.a, p.reach);
      if (!b) continue;
      const women = house.ladies ? b.person.woman : house.phase === 0; // of two bathers in rooms apart both are
      const where = p.staff ? [] : [placeOf(p.a.person), placeOf(b.person)], tongue = p.staff ? '' : Rome.speech.tongueOf([p.a.person, b.person]);
      const rec = (tongue && choose(plan, house, where, '', women, tongue)) || choose(plan, house, where, p.staff, women);
      if (!rec) continue;
      taken.add(p.a).add(b);
      begin(house, rec, p.a, b, now);
      for (const s of [p.a, b]) if (!s.own) crowd.recheck([s.at[0] - 0.1, s.at[2] - 0.1, s.at[0] + 0.1, s.at[2] + 0.1], now); // they turn to each other
    }
  }

  /** Everybody falls silent: the house is emptied. */
  function stop(house, now) {
    for (const t of house.talks || []) end(t, now);
    house.talks = [];
  }

  Rome.bathtalk = { scan, stop, settings, placeOf, choose };
})(window.Rome);
