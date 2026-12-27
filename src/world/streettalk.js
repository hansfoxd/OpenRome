/**
 * Talk in the streets: two passers-by who meet stop and say a few
 * lines to each other, or one says something to themselves, a few such talks at a time. The words are the plan's `talks` records of the places `street`
 * (two people) and `alone`, or `latrine` for two who sit in one; the people are the ordinary crowd (world/crowdgen.js, world/errands.js), who stand still for as
 * long as it lasts and then go on. ecs/systems/speech.js shows the lines. The like for indoors is world/bathtalk.js.
 * Two who share a language of their own talk in it. One who has such a language and one who has not may talk across the two, in a
 * record that is `mixed`: the first speaker's lines are in that language and the second's in Latin.
 *
 * A few of the records were also recorded (`voice`, spoken by a man and a woman): where such two meet, one of those may be chosen, and
 * ecs/systems/speech.js has each line heard as it is shown.
 *
 * Some of it answers the player, each with remarks of a place of its own: two who talk break off when the player stands in their faces
 * (`noticed`), somebody who comes towards the player may say a word (`greeting`), and somebody the player keeps walking behind turns
 * round (`followed`). A record with a `procession` is said when such a one is due or goes by, and when it was heard it comes
 * (world/processions.js).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** People within this many metres of the camera begin to talk; beyond `ear + 8` they stop. */
    ear: 18,
    /** Farthest apart two people talk to each other, m, and how near to somebody else who speaks nobody begins. */
    reach: 3.4,
    /** The same for two on the seats of one room. */
    across: 3.8,
    apart: 6,
    /** Talks at once near the camera; no more than one of them is one person's remark. */
    most: 3,
    /** Nobody begins while the camera goes faster than this, m/s, as in fast flight: the words would be left behind at once. */
    rush: 15,
    /**
     * Seconds from the beginning of one talk to the next, and the share of them that is one person's remark. Rarer since 24 Dec 2026:
     * about four lines in ten fewer are shown on a walk than before, and most of what is left is conversation.
     */
    gap: [12, 22],
    alone: 0.12,
    /** How often those whose language has few speakers (world/speech.js LANGUAGES) are asked before the others, so that they are heard. */
    foreign: 0.5,
    /** The chance that one with a language of their own and one without talk across the two, when they meet. */
    mixed: 0.15,
    /** Seconds a remark stays theirs, until a talk that nobody hears is given up, and the longest one may take. */
    remark: 8,
    unheard: 10,
    longest: 130,
    /** Seconds before the same words, and the same person, may be heard again; `retry` for words that were broken off. */
    again: 600,
    retry: 60,
    rest: 90,
    /** Seconds after a talk was heard before one that follows it (`after`) is said. */
    sequel: 150,
    /** A record with `at` is only said within this many metres of one of those landmarks. */
    near: 170,
    /**
     * How people answer the player. `close`: two who talk break off when the player stands within so many metres of one of them for so
     * many seconds. `greet`: somebody who comes towards the player within so many metres says a word, with this chance, and then nobody
     * for so many seconds. `follow`: somebody the player walks behind within so many metres for so many seconds turns round, and then
     * nobody for so many seconds.
     */
    close: [1.3, 2], greet: [5, 0.3, 40], follow: [3, 12, 90],
    /** Records with a voice: how often a man and a woman who meet within so many metres of the camera say one of them, and seconds before the same one may be heard again. */
    aloud: { chance: 0.6, within: 10, again: 1200 },
    /** The chance that somebody near stops to listen to two who talk. */
    listens: 0.4,
  };

  const SIT = 1.35, TALL = 1.8, CHILD = 0.8; // height of a head, m; a smaller `scale` than CHILD is a child
  const used = new Map(); // talks record -> when it was last begun
  const talks = []; // those going on near the camera
  let quiet = 0, count = 0, greetAt = 0, followAt = 0, trail = null, was = [0, 0, 0]; // `trail`: whom the player walks behind, and since when; `was`: where the camera was at the last scan, and when

  const between = (r) => r[0] + (r[1] - r[0]) * Math.random();
  const woman = (p) => Rome.wardrobe.WOMENS.has(p.dress && p.dress[0]) || p.misc[3] === 1;

  const roomOf = (p) => p.room || ''; // the kind of room somebody sits in: 'latrine', or '' in the street

  const areas = new Map(); // a square of 12 m -> the name of the neighbourhood there, '' for none
  /** The neighbourhood that `at` lies in, by the name the screen gives it (plan/whereabouts.js), in small letters, or ''. */
  function districtAt(plan, at) {
    const key = Math.round(at[0] / 12) + ' ' + Math.round(at[2] / 12);
    if (!areas.has(key)) {
      if (areas.size > 500) areas.clear();
      const r = plan.records('neighbourhoods').find((n) => Array.isArray(n.polygon) && n.polygon.length > 2 && Rome.geom.pointInRing(at[0], at[2], n.polygon));
      areas.set(key, String((r && (r.place || r.name || r.title)) || '').toLowerCase());
    }
    return areas.get(key);
  }
  const lists = new Map(); // the text of a `district` field -> its names
  function districts(text) {
    let l = lists.get(text);
    if (!l) lists.set(text, (l = String(text).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)));
    return l;
  }

  /**
   * The record said longest ago of those that suit the place and the people, or null: in the language they share, else in Latin.
   * `as`: the place of the records for one who answers the player, in place of `alone`. `chosen` does it for one language; `mixed`:
   * of the records in which only the first speaker has it.
   */
  function choose(plan, people, at, as) {
    const tongue = Rome.speech.tongueOf(people);
    return (tongue && chosen(plan, people, at, tongue, as)) || chosen(plan, people, at, '', as);
  }

  function chosen(plan, people, at, tongue, as, mixed) {
    let best = null, when = Infinity;
    const room = roomOf(people[0]), place = people.length > 1 ? room || 'street' : room ? '' : as || 'alone', area = districtAt(plan, at), now = Rome.clock.t, P = Rome.processions;
    for (const r of plan.records('talks')) {
      if (r.place !== place || (r.language || '') !== tongue || !r.mixed !== !mixed) continue;
      if (Rome.speech.parse(r.lines).length < people.length) continue; // its lines are commented out
      if (r.who === 'women' && !people.every(woman) || r.who === 'men' && people.some(woman) || !Rome.speech.timely(r) || !Rome.speech.due(r, now, settings.sequel)) continue; // or it follows one still to be heard
      if (r.procession && !(P && P.spoken(r.procession, at[0], at[2]))) continue; // none of that kind goes by or is due
      const here = Array.isArray(r.at) && r.at.length, local = !!r.district && !!area && districts(r.district).includes(area), next = Array.isArray(r.after) && r.after.length;
      if (r.district && !local) continue;
      if (here && !r.at.some((id) => { const m = plan.get('landmarks', id); return m && m.position && Math.hypot(m.position[0] - at[0], m.position[1] - at[2]) < settings.near; })) continue;
      // what was never heard comes before what an earlier visit heard; word of a procession comes before all, heard or not
      const last = r.procession && !used.has(r.id) ? -2e6 : Rome.speech.lastSaid(used, r.id);
      // words about this very place come first, then those about this district, this hour or this weather, and how a story goes on
      const t = last + Math.random() * 300 - (here ? 1e5 : 0) - (local ? 7e4 : 0) - (Rome.speech.timed(r) ? 5e4 : 0) - (next ? 3e4 : 0);
      if (now - last >= settings.again && t < when) { best = r; when = t; }
    }
    return best;
  }

  /** One of the records with a voice for the man and the woman `a` and `b` ({ person, at }), not heard for a while, or null. Which of them begins: `first` of the record. */
  function recorded(plan, a, b) {
    const now = Rome.clock.t;
    if (a.person.tongue || b.person.tongue || roomOf(a.person) || woman(a.person) === woman(b.person)) return null;
    const free = plan.records('talks').filter((r) => r.voice && r.place === 'street' && now - (used.has(r.id) ? used.get(r.id) : -1e6) >= settings.aloud.again && Rome.speech.timely(r) && Rome.speech.due(r, now, settings.sequel));
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  /**
   * `sides`: one or two of { person, slot, at }; the first begins, and in a `mixed` record the language is theirs alone. `also`: more of
   * them, who stand by and look on. `to`: the place they all turn to in place of each other, which is the player's.
   */
  function begin(crowd, rec, sides, now, also, to) {
    const lines = Rome.speech.parse(rec.lines), two = sides.length > 1;
    count++;
    const talk = { rec, sides, also: also || [], key: 'street ' + count, turns: two ? lines.length : 0, step: 0, next: now + 0.8, from: now, before: used.get(rec.id) };
    if (rec.voice && two && (talk.before === undefined || now - talk.before >= settings.aloud.again) && woman(sides[0].person) === (rec.first === 'woman') && woman(sides[0].person) !== woman(sides[1].person)) talk.aloud = rec.voice;
    used.set(rec.id, now);
    talks.push(talk);
    quiet = now + between(settings.gap);
    sides.forEach((s, i) => {
      const p = s.person, said = { key: 'street ' + count, urgent: !two && rec.place !== 'alone', lines: two ? lines.filter((l, k) => k % 2 === i) : lines }; // an answer to the player comes at once
      p.say = null;
      p.voice = Rome.speech.inTongue({
        title: (woman(p) ? 'Woman' : 'Man') + ' in the ' + (roomOf(p) || 'street'), category: 'person', tag: 'Invented', kind: 'speech', recordId: '',
        description: rec.description || 'One of the people of Rome, in the summer of AD 210.',
        height: p.misc[3] === 8 ? SIT : TALL * p.look[3], now: () => said,
      }, rec.mixed && i ? '' : rec.language);
      if (two) Object.assign(p.voice, { id: 'street ' + count + ' ' + i, partner: 'street ' + count + ' ' + (1 - i), talk, side: i });
      if (!two && !to) return; // they say it as they go
      p.chat = to || sides[1 - i].at;
      crowd.turn(s.slot, now);
    });
    for (const s of talk.also) {
      s.person.chat = to || sides[0].at;
      crowd.turn(s.slot, now);
    }
  }

  /**
   * Ends `talk`. What was said to the end with its lines on the screen (`read`, ecs/systems/speech.js) counts as heard. What was said
   * behind the player's back may soon come again; what was broken off after a line of it was on the screen does not (`shown`).
   */
  function end(crowd, talk, now) {
    const shown = talk.read > 0 || talk.sides.some((s) => s.person.say && s.person.say.key === talk.key && s.person.say.read);
    const done = talk.turns ? talk.step >= talk.turns && (talk.read || 0) >= talk.turns - 1 : shown;
    if (done) Rome.speech.hear(talk.rec.id, now);
    else Rome.speech.unsaid(used, talk.rec.id, talk.before, now, settings.retry, shown);
    if (done && talk.rec.procession && Rome.processions) Rome.processions.bring(talk.rec.procession); // what they spoke of comes
    for (const s of talk.sides.concat(talk.also)) {
      const p = s.person;
      p.voice = null;
      p.quiet = now + settings.rest;
      if (!p.chat) continue;
      p.chat = null;
      if (crowd.people[s.slot] === p) crowd.turn(s.slot, now);
    }
  }

  /** The way the person in `slot` walks, as [x, z] of length 1, or null while they stand. */
  function heading(crowd, slot, now) {
    const a = crowd.seg1, b = crowd.seg2, i = slot * 4, x = b[i] - a[i], z = b[i + 2] - a[i + 2], l = Math.hypot(x, z);
    return l > 0.05 && b[i + 3] > 0 && now < a[i + 3] + b[i + 3] ? [x / l, z / l] : null;
  }

  /** Somebody answers the player: `sides[0]` turns to the camera and says a remark of the place `as`, and the others of `sides` turn with them. */
  function answer(plan, crowd, cam, sides, as, now) {
    const s = sides[0], rec = choose(plan, [s.person], s.at, as);
    if (rec) begin(crowd, rec, [s], now, sides.slice(1), [cam.x, s.at[1], cam.z]);
    return !!rec;
  }

  /** Ends and begins the talk near the camera. Called twice a second by CrowdSystem. */
  function scan(plan, crowd, camera, now) {
    if (Rome.clock.paused) return; // the talk stands still with the people, however far the camera goes (ui/photo.js)
    const cam = camera.position, far = (p) => Math.hypot(p[0] - cam.x, p[1] + 1.6 - cam.y, p[2] - cam.z);
    let caught = null;
    for (let i = talks.length - 1; i >= 0; i--) {
      const talk = talks[i], age = now - talk.from, over = talk.turns ? talk.step >= talk.turns || age > (talk.step ? settings.longest : settings.unheard) : age > settings.remark;
      const gone = talk.sides.some((s) => crowd.people[s.slot] !== s.person), ds = gone ? [] : talk.sides.map((s) => far(crowd.placeOf(s.slot, now)));
      // two in the street with the player in their faces break off
      talk.pressed = talk.turns && !gone && !roomOf(talk.sides[0].person) && Math.min(ds[0], ds[1]) < settings.close[0] ? talk.pressed || now : 0;
      const pressed = !over && !!talk.pressed && now - talk.pressed >= settings.close[1];
      if (!over && !gone && !pressed && !ds.some((d) => d > settings.ear + 8)) continue;
      talks.splice(i, 1);
      end(crowd, talk, now);
      if (pressed) caught = talk;
    }
    if (caught && answer(plan, crowd, cam, caught.sides.slice().sort((a, b) => far(crowd.placeOf(a.slot, now)) - far(crowd.placeOf(b.slot, now))), 'noticed', now)) return;
    const pace = Math.hypot(cam.x - was[0], cam.z - was[1]) / Math.max(now - was[2], 0.01), moved = pace > 0.4;
    was = [cam.x, cam.z, now];
    if (now < quiet || talks.length >= settings.most || pace > settings.rush) return;
    const e = camera.matrixWorld.elements, free = [], speaking = [], remark = talks.some((t) => !t.turns);
    let meets = null, leads = null;
    for (let slot = 0; slot < crowd.high; slot++) {
      const p = crowd.people[slot];
      if (!p || !(p.voice || p.chatty) || crowd.indoors[slot]) continue;
      const at = crowd.placeOf(slot, now), d = far(at);
      if (d > settings.ear + settings.apart) continue;
      if (p.voice || p.chat) { speaking.push(at); continue; } // or they stand by and listen
      if (d > settings.ear || d < 1.5 || p.quiet > now || p.look[3] < CHILD || (p.misc[3] > 1 && p.misc[3] !== 8)) continue;
      const ahead = -(at[0] - cam.x) * e[8] - (at[1] + 1.6 - cam.y) * e[9] - (at[2] - cam.z) * e[10]; // along the view, also when it looks down from the air
      if (ahead < d * 0.5) continue; // out of the picture
      const s = { person: p, slot, at, d };
      if (!remark && d < Math.max(settings.greet[0], settings.follow[0]) && ahead > d * 0.9 && !roomOf(p)) { // near, and where the player looks
        const h = heading(crowd, slot, now), to = h ? (h[0] * (cam.x - at[0]) + h[1] * (cam.z - at[2])) / d : 0;
        if (to > 0.8 && d < settings.greet[0] && !p.greeted && (!meets || d < meets.d)) meets = s; // they come towards the player
        if (to < -0.75 && d < settings.follow[0] && !p.followed && (!leads || d < leads.d)) leads = s; // they walk ahead of the player
      }
      if (p.chatty(at)) free.push(s);
    }
    const C = Rome.game && Rome.game.collision, seen = (s) => !C || C.clear(cam.x, cam.y, cam.z, s.at[0], s.at[1] + 1.5, s.at[2]);
    // somebody the player keeps walking behind turns round, and somebody who comes towards the player may say a word
    trail = leads && moved ? (trail && trail.person === leads.person ? trail : { person: leads.person, since: now }) : null;
    if (trail && now - trail.since >= settings.follow[1] && now >= followAt && leads.person.chatty(leads.at) && seen(leads)) {
      trail = null;
      leads.person.followed = true; // once is enough for each
      followAt = now + settings.follow[2];
      if (answer(plan, crowd, cam, [leads], 'followed', now)) return;
    }
    if (meets && now >= greetAt && seen(meets)) {
      meets.person.greeted = true; // asked once
      const rec = Math.random() < settings.greet[1] && choose(plan, [meets.person], meets.at, 'greeting');
      if (rec) {
        greetAt = now + settings.greet[2];
        begin(crowd, rec, [meets], now);
        return;
      }
    }
    const lone = free.filter((s) => !speaking.some((q) => Math.hypot(q[0] - s.at[0], q[2] - s.at[2]) < settings.apart)).sort((a, b) => a.d - b.d);
    if (!lone.length) return;
    const few = (s) => { const l = Rome.speech.LANGUAGES[s.person.tongue]; return !!l && !!l.few; };
    if (Math.random() < settings.foreign) lone.sort((a, b) => few(b) - few(a));
    if (!talks.some((t) => !t.turns) && Math.random() < settings.alone * 0.2) { // asked twice a second, so mostly it waits for two to meet
      const s = lone.find(seen), rec = s && choose(plan, [s.person], s.at);
      if (rec) begin(crowd, rec, [s], now);
      return;
    }
    // two who share a language of their own are looked for first: such two seldom meet by chance
    for (const same of [true, false]) for (const a of lone) for (const b of lone) {
      if (a === b || (same && !(a.person.tongue && a.person.tongue === b.person.tongue)) || Math.abs(a.at[1] - b.at[1]) > 0.8 || roomOf(a.person) !== roomOf(b.person)) continue;
      const d = Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]);
      if (d > (roomOf(a.person) ? settings.across : settings.reach) || d < 0.7 || !seen(a) || !seen(b)) continue;
      // one of the two has a language of their own: at times they talk across the two, and the one who has it begins
      const odd = !a.person.tongue !== !b.person.tongue && !roomOf(a.person) && Math.random() < settings.mixed, pair = odd && b.person.tongue ? [b, a] : [a, b];
      const aloud = !odd && Math.max(a.d, b.d) < settings.aloud.within && Math.random() < settings.aloud.chance && recorded(plan, a, b);
      const rec = aloud || (odd && chosen(plan, [pair[0].person, pair[1].person], a.at, pair[0].person.tongue, '', true)) || choose(plan, [a.person, b.person], a.at);
      // somebody else near them may stop and listen
      const by = rec && !roomOf(a.person) && Math.random() < settings.listens && lone.find((c) => c !== a && c !== b && !roomOf(c.person) && Math.abs(c.at[1] - a.at[1]) < 0.8 && Math.hypot(c.at[0] - a.at[0], c.at[2] - a.at[2]) < settings.reach + 1.5);
      if (rec) begin(crowd, rec, rec.mixed ? pair : aloud && woman(a.person) !== (rec.first === 'woman') ? [b, a] : [a, b], now, by ? [by] : null);
      return;
    }
  }

  /** True while people near the player speak of a procession: the next waits for them (world/processions.js). */
  const speaksOf = () => talks.some((t) => !!t.rec.procession);

  Rome.streettalk = { scan, settings, choose, speaksOf };
})(window.Rome);
