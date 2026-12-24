/**
 * Night patrols of the vigiles: after dark six men of the fire brigade walk the streets round
 * each watch-house (world/publicrooms.js), looking for fires, with lanterns at both ends of the file and buckets, axes and a hook
 * between them. That they patrolled by night and what they carried is known, how many went together is not (est).
 *
 * One hidden street walker (world/crowdgen.js) leads. The men are rows of the crowd that walk the leader's own stretches, each some
 * seconds later than the one before, so a file follows every bend and doorstep with no work of its own.
 */
(function (Rome) {
  'use strict';

  const settings = {
    hours: [20, 5], men: 6, gap: 1.35, speed: 1.15,
    /** m from the camera to the watch-house at which its patrol is out, and at which it is given up. */
    reach: 380, drop: 460,
    /** Street samples (2 m) from the watch-house at which it may be met first. */
    from: 40,
    /** Somebody this many m before the first man, and this near to his line, is told to make room. */
    call: 7, callAside: 1.6,
  };
  const KIT = [['nothing', true], ['bucket'], ['tool on the shoulder'], ['staff'], ['bucket'], ['nothing', true]];

  /** What man `i` of a file wears and holds: { dress, tunic }. */
  function uniform(i) {
    const W = Rome.wardrobe, wools = Rome.schema.CLOTHES.WOOLS, at = (n) => Math.max(0, wools.indexOf(n));
    return { dress: W.row('work tunic', i % 3 === 1 ? 'leather cap' : 'felt cap', KIT[i % KIT.length][0], 'none', 'brown'), tunic: at(i % 2 ? 'brown' : 'rust') };
  }

  /** People one behind the other, each on the leader's own stretches, `gap` m after the one before. `people`: { look, misc, dress, lantern } each. */
  class File {
    /** `leader`: a street walker who is not drawn; when `done` turns true the file has come where it was going, and `gone` once they all have. */
    constructor(leader, people, gap, now) {
      this.leader = leader;
      this.first = 0; // number of the oldest stretch kept
      this.way = [];
      this.t = now;
      this.men = people.map((p, i) => new Man(this, p, (i * gap) / leader.speed));
    }

    /** Stretch number k of the way: [ax, ay, az, t0, bx, by, bz, dur, s until the next], or null after the last. Nobody stands still, or the file would run into itself. */
    stretch(k) {
      while (this.first + this.way.length <= k) {
        let r = null;
        for (let n = 0; n < 6; n++) {
          this.leader.stopped = true;
          r = this.leader.next(this.t);
          if (r.seg[7] > 0 || this.leader.done) break;
        }
        if (this.leader.done) return null;
        if (!(r.seg[7] > 0)) { r.at = this.t + 2; r.seg[7] = 0; }
        this.way.push(r.seg.concat([r.at - this.t]));
        this.t = r.at;
      }
      const least = Math.min(...this.men.map((m) => m.k));
      while (this.first < least - 1 && this.way.length > 1) { this.way.shift(); this.first++; }
      return this.way[Math.max(0, k - this.first)];
    }

    get at() { return this.leader.pos; }
    get gone() { return this.men.every((m) => m.gone); }
  }

  class Patrol extends File {
    constructor(plan, terrain, post, edge, idx, seed, now) {
      const ctx = Rome.crowdgen.prepare(plan, terrain), rand = Rome.crowdgen.rng(seed);
      const look = Rome.crowdgen.appearance(rand, 'ordinary');
      look.look[3] = 1; // the pace of a grown man
      const leader = new Rome.crowdgen.Walker(ctx, seed, look, { edge, idx, dir: rand() < 0.5 ? 1 : -1 }), men = [];
      leader.speed = settings.speed;
      leader.rested = Infinity; // on duty: no fountain, no shop
      leader._settle();
      for (let i = 0; i < settings.men; i++) {
        const a = Rome.errands.person(rand, 'labourer'), u = uniform(i);
        a.look[0] = u.tunic; a.look[3] = 0.97 + rand() * 0.08;
        men.push({ look: a.look, dress: u.dress, misc: [a.misc[0], u.dress[2] ? 1 : 0, -1, 0], lantern: !!KIT[i % KIT.length][1] });
      }
      super(leader, men, settings.gap, now);
      this.post = post;
      this.men[0].voice = voice(this.men[0], () => this.way[Math.max(0, this.men[0].k - 1 - this.first)]);
    }
  }

  class Man {
    /** One of `file`, `after` s behind its leader. */
    constructor(file, person, after) {
      this.file = file;
      this.after = after;
      this.k = 0;
      this.gone = false; // through the door
      this.look = person.look; this.misc = person.misc; this.dress = person.dress; this.lantern = person.lantern;
    }
    start(now) {
      const s = this.file.stretch(0) || [...this.file.at, now, this.file.at[0], this.file.at[1], this.file.at[2] + 1, 0, 0];
      return { seg: [s[0], s[1], s[2], now, s[4], s[1], s[6], 0], at: s[3] + this.after };
    }
    next() {
      const s = this.file.stretch(this.k), t0 = s ? s[3] + this.after : 0;
      if (!s) { this.gone = true; const p = this.file.at; return { seg: [p[0], p[1], p[2], 0, p[0], p[1], p[2] + 1, 0], at: Infinity, hide: true }; }
      this.k++;
      return { seg: [s[0], s[1], s[2], t0, s[4], s[5], s[6], s[7]], at: t0 + s[8] };
    }
  }

  /** What the first man calls out on his way (the `speech` records of `vigiles`); `now`: the stretch he walks. */
  function voice(man, on) {
    return {
      title: 'Watchman', category: 'person', tag: 'Invented', kind: 'speech', recordId: '', height: 1.85, partner: '',
      description: 'One of the vigiles, the fire brigade and night watch, on his round with buckets, axes and a hook.',
      now: (t, listener) => {
        const s = on();
        if (!s) return { key: '', urgent: false, lines: [] };
        const l = Math.hypot(s[4] - s[0], s[6] - s[2]) || 1, dx = listener ? listener.x - s[0] : -1, dz = listener ? listener.z - s[2] : 0;
        const fx = (s[4] - s[0]) / l, fz = (s[6] - s[2]) / l, u = s[7] > 0 ? Math.min(1, Math.max(0, (t - s[3] - man.after) / s[7])) * l : 0, ahead = dx * fx + dz * fz - u;
        const when = ahead > 0 && ahead < settings.call && Math.abs(dz * fx - dx * fz) < settings.callAside ? 'way' : 'march';
        return { key: when, urgent: when === 'way', lines: Rome.speech.linesFor('vigiles', when, true) };
      },
    };
  }

  const live = new Map(); // post id -> Patrol
  const night = (h) => h >= settings.hours[0] || h < settings.hours[1];

  /** Called with the other scans of the crowd (ecs/systems/crowd.js). */
  function scan(plan, terrain, crowd, cam, now) {
    const src = plan.derivedSources && plan.derivedSources.publicrooms, out = night(Rome.sky && typeof Rome.sky.hour === 'number' ? Rome.sky.hour : 12);
    for (const [id, p] of live) {
      if (out && src && src.posts.includes(p.post) && Math.hypot(p.at[0] - cam.x, p.at[2] - cam.z) < settings.drop) continue;
      crowd.dropChunk('patrol:' + id);
      live.delete(id);
    }
    if (!out || !src || !plan.roads) return;
    for (const post of src.posts) {
      if (live.has(post.id) || Math.hypot(post.x - cam.x, post.z - cam.z) > settings.reach) continue;
      let best = null, bd = 25;
      for (const e of plan.roads.edges) {
        const S = e.samples;
        if (!S || S.length < 8 || Math.hypot(S[S.length >> 1].x - post.x, S[S.length >> 1].z - post.z) > e.len) continue;
        for (let i = 2; i < S.length - 2; i++) { const d = Math.hypot(S[i].x - post.x, S[i].z - post.z); if (d < bd) { bd = d; best = [e, i]; } }
      }
      if (!best) continue;
      const seed = Rome.crowdgen.hash(post.id) + Math.floor(now / 60), r = Rome.crowdgen.rng(seed)();
      const idx = Math.max(2, Math.min(best[0].samples.length - 3, best[1] + Math.round((r - 0.5) * 2 * settings.from)));
      const p = new Patrol(plan, terrain, post, best[0], idx, seed, now), key = 'patrol:' + post.id;
      live.set(post.id, p);
      crowd.reserve(key);
      for (const m of p.men) if (!crowd.add(key, m, now)) break;
    }
  }

  Rome.patrols = { settings, scan, uniform, live, Patrol, File };
})(window.Rome);
