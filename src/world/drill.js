/**
 * Drill: soldiers at their training on a drill ground (a square with `drill`, plan/schema.js). Two centuries go through the
 * formations of the army, recruits fence against posts, a tribune watches from a platform, and a few people of the city look on from
 * the edge. Passers-by keep off such a square (world/crowdgen.js).
 *
 * No place is written here. The largest level rectangle clear of streets and buildings is found in the outline, along its longest side,
 * and everything is laid out in it, so that another outline gives another field: `layoutOf`. The posts and the platform are parts of
 * the camp kit, drawn by world/camps.js.
 *
 * A century is a pure function of time, like a marching column (world/troops.js): a round of STEPS, each an order, a formation and a
 * place on its lane. On the order every man walks straight from his place in the last formation to his place in this one; who takes
 * which place is worked out once, so that the ways are short and hardly cross. One that is far from the camera needs nothing, and
 * one that comes into range is put where it would be. They drill by day and are gone at night (`rank`, render/crowd.js).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Metres beyond the field's own reach at which its people come, and further off at which they go. */
    near: 260,
    keep: 120,
    /** Cells in which the clear ground is looked for, and what stays clear along the edge, a street and a building, m. */
    cell: 4,
    margin: 9,
    street: 4,
    building: 6,
    /** The lanes of the two centuries: the most length used, the space at either end, and how far each lies from the middle. */
    lane: 140,
    end: 16,
    apart: 34,
    /** The rows of posts beyond the lanes: from the middle of the field, from each other along it, and between two posts of a row. */
    posts: 72,
    rows: 32,
    post: 5,
    /** Seconds from an order to the first step, and the most that a man is slower than the quickest. */
    order: 1.6,
    late: 0.7,
    /** People who look on, and within how many metres of a street. */
    onlookers: 11,
    look: 16,
    /** Everybody's place in the share of people who are out: they come at seven and go at half past five. */
    rank: 0.99,
  };

  const PACE = { walk: 1.35, close: 0.7, run: 2.7 };
  const TURN = Math.PI * 2, HEATED = Rome.mouths.turns(2, 'strain'); // added to the phase the right arm of one who stands goes up and down, with his teeth set (Crowd.gesture)

  // ---- the formations: 64 men, [metres to the front, metres to the left, what the shield does, the way he faces] --------------

  const MEN = 64;
  const SIDE = 'shield and spear', FRONT = 'shield before', OVER = 'shield overhead', RIGHT = 'shield to the right', LEFT = 'shield to the left';

  function block(ranks, rankGap, fileGap, shield) {
    const files = MEN / ranks, out = [];
    for (let r = 0; r < ranks; r++) for (let f = 0; f < files; f++) out.push([((ranks - 1) / 2 - r) * rankGap, ((files - 1) / 2 - f) * fileGap, shield(r, f, ranks, files)]);
    return out;
  }

  const FORMATIONS = {
    column: block(16, 1.6, 0.95, () => SIDE),
    line: block(2, 1.8, 0.95, () => SIDE),
    battle: block(4, 1.4, 0.95, (r) => (r ? SIDE : FRONT)),
    // the long curved shields make the walls, those of the men within the roof (Cassius Dio 49.30)
    testudo: block(8, 0.92, 0.75, (r, f, ranks, files) => (r === 0 ? FRONT : f === 0 ? LEFT : f === files - 1 ? RIGHT : OVER)),
    wedge: [].concat(...[0, 1, 2, 3, 4, 5, 6, 7].map((r) => Array.from({ length: 2 * r + 1 }, (_, i) => [(3.5 - r) * 1.3, (r - i) * 0.95, i === 0 || i === 2 * r ? FRONT : SIDE]))),
    orb: [[36, 5.7], [28, 4.5]].reduce((out, [n, r]) => out.concat(Array.from({ length: n }, (_, i) => { const a = (TURN * i) / n; return [Math.cos(a) * r, Math.sin(a) * r, FRONT, a]; })), []),
  };

  /** The round of a century: the order given (`when` of the speech records), the formation, where on the lane (0 to 1), the way it faces along it, the pace and how long it then stands, s. */
  const STEPS = [
    ['column', 'column', 0, 1, 'walk', 5],
    ['line', 'line', 0, 1, 'walk', 9],
    ['battle', 'battle', 0, 1, 'walk', 5],
    ['advance', 'battle', 0.3, 1, 'walk', 4],
    ['testudo', 'testudo', 0.3, 1, 'walk', 9],
    ['advance', 'testudo', 0.45, 1, 'close', 8],
    ['battle', 'battle', 0.45, 1, 'walk', 4],
    ['wedge', 'wedge', 0.45, 1, 'walk', 6],
    ['charge', 'wedge', 0.85, 1, 'run', 5],
    ['orb', 'orb', 0.85, 1, 'walk', 13],
    ['column', 'column', 0.85, -1, 'walk', 4],
    ['advance', 'column', 0, -1, 'walk', 3],
  ];

  // ---- the field --------------------------------------------------------------------------------------------------------------

  /** The outline on the ground of a landmark's model, a little wider: [[x, z] four times], or null. */
  function boxOf(rec, m) {
    const model = rec.modelId && Rome.models && Rome.models.get(rec.modelId), parts = model && (model.L1 || model.L0);
    if (!parts || !Rome.schema.isPoint(rec.position)) return null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const part of parts) {
      const p = part.positions;
      for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
    }
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), [px, pz] = rec.position;
    return [[x0 - m, z0 - m], [x1 + m, z0 - m], [x1 + m, z1 + m], [x0 - m, z1 + m]].map(([x, z]) => [px + x * c - z * s, pz + x * s + z * c]);
  }

  /** The largest rectangle of cells that are all free: [i0, j0, i1, j1], both ends counted in, or null. */
  function largest(free, W, H) {
    const high = new Int32Array(W);
    let best = null, area = 0;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) high[i] = free[j * W + i] ? high[i] + 1 : 0;
      for (let i = 0; i < W; i++) {
        let h = Infinity;
        for (let k = i; k < W && high[k]; k++) {
          h = Math.min(h, high[k]);
          if (h * (k - i + 1) > area) { area = h * (k - i + 1); best = [i, j - h + 1, k, j]; }
        }
      }
    }
    return best;
  }

  /**
   * Where everything of the drill ground `rec` stands, or null if it has no room for a century:
   * { at(u, v): the point u metres along the field and v to the left of that way, along: [x, z], heading, length: of a lane,
   *   lanes: [v...], posts: [[u, v]...] rows of posts, stand: u of the platform, reach, pieces: [[model, part, x, z, heading, name]...] }
   */
  function layoutOf(plan, rec) {
    const ring = rec.polygon, S = settings, geom = Rome.geom;
    let long = 0, along = null;
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > long) { long = l; along = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } });
    if (!along) return null;
    const left = [along[1], -along[0]], U = ring.map((p) => p[0] * along[0] + p[1] * along[1]), V = ring.map((p) => p[0] * left[0] + p[1] * left[1]);
    const u0 = Math.min(...U), v0 = Math.min(...V), W = Math.ceil((Math.max(...U) - u0) / S.cell), H = Math.ceil((Math.max(...V) - v0) / S.cell);
    const boxes = plan.records('landmarks').map((l) => boxOf(l, S.building)).filter((b) => b && (b.some((p) => geom.pointInRing(p[0], p[1], ring)) || ring.some((p) => geom.pointInRing(p[0], p[1], b))));
    const mid = geom.centroid(ring), ways = plan.records('streets').filter((s) => Array.isArray(s.points) && s.points.some((p, i) => i && geom.distToSegment(mid[0], mid[1], s.points[i - 1], p).d < 2 * long));
    const free = new Uint8Array(W * H), world = (u, v) => [u * along[0] + v * left[0], u * along[1] + v * left[1]];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const [x, z] = world(u0 + (i + 0.5) * S.cell, v0 + (j + 0.5) * S.cell);
      free[j * W + i] = geom.pointInRing(x, z, ring) && ring.every((a, k) => geom.distToSegment(x, z, a, ring[(k + 1) % ring.length]).d >= S.margin)
        && !boxes.some((b) => geom.pointInRing(x, z, b)) && !ways.some((s) => s.points.some((p, k) => k && geom.distToSegment(x, z, s.points[k - 1], p).d < s.width / 2 + S.street)) ? 1 : 0;
    }
    const R = largest(free, W, H);
    if (!R) return null;
    const wide = (R[2] - R[0] + 1) * S.cell, deep = (R[3] - R[1] + 1) * S.cell, length = Math.min(S.lane, wide - 2 * S.end);
    if (length < 60 || deep < 36) return null;
    const mu = u0 + ((R[0] + R[2] + 1) / 2) * S.cell, mv = v0 + ((R[1] + R[3] + 1) / 2) * S.cell, at = (u, v) => world(mu + u, mv + v);
    const heading = (Math.atan2(along[0], -along[1]) * 180) / Math.PI;
    const lanes = deep >= 2 * S.apart + 36 ? [S.apart, -S.apart] : [0], posts = [], pieces = [];
    const row = lanes.length > 1 ? S.posts : 38;
    if (deep / 2 >= row + 4) for (const u of [-S.rows / 2, S.rows / 2]) posts.push([u, row]);
    const stand = wide / 2 - 5;
    for (const [u, v] of posts) pieces.push(['K44_castra', 'stakes', ...at(u, v), heading - 90, 'practice']);
    pieces.push(['K44_castra', 'tribunal', ...at(stand, 0), heading + 180, 'tribunal']);
    return { rec, at, along, left, heading, length, lanes, posts, stand, pieces, reach: Math.hypot(wide, deep) / 2 };
  }

  /** The drill grounds of the plan: their layouts, worked out again when one of them, a street or a monument changes. */
  function fieldsOf(plan) {
    const recs = plan.records('footprints').filter((r) => r.drill && Array.isArray(r.polygon) && r.polygon.length > 2);
    const key = JSON.stringify([recs, plan.records('streets').map((s) => s.points), plan.records('landmarks').map((l) => [l.position, l.headingDeg, l.modelId])]);
    if (!plan._drill || plan._drill.key !== key || plan._drill.models !== Rome.models) {
      const round = plan._drill ? plan._drill.round + 1 : 0;
      plan._drill = { key, round, models: Rome.models, list: recs.map((r) => layoutOf(plan, r)).filter(Boolean) };
      for (const F of plan._drill.list) F.key = 'drill:' + F.rec.id + ':' + round;
    }
    plan._drill.roads = plan.roads; // while these are the same nothing has moved
    plan._drill.rings = plan.squareRings;
    return plan._drill.list;
  }

  // ---- a century --------------------------------------------------------------------------------------------------------------

  /** Which place of `to` each man of `from` takes, so that the squares of the ways are least: two men change places as long as that helps. */
  function match(from, to) {
    const place = from.map((_, i) => i), cost = (i, j) => (from[i][0] - to[j][0]) ** 2 + (from[i][1] - to[j][1]) ** 2;
    for (let again = true, n = 0; again && n < 40; n++) {
      again = false;
      for (let a = 0; a < place.length; a++) for (let b = a + 1; b < place.length; b++) {
        if (cost(a, place[b]) + cost(b, place[a]) < cost(a, place[a]) + cost(b, place[b]) - 1e-6) { [place[a], place[b]] = [place[b], place[a]]; again = true; }
      }
    }
    return place;
  }

  class Century {
    /** The century on lane `v` of field `F`; `turned`: it begins at the other end, and half a round later. */
    constructor(F, v, turned) {
      this.F = F;
      // the places of every step in the field: [u, v, shield, way it faces u, v]
      const steps = STEPS.map(([order, form, part, way, pace, stand]) => {
        const d = turned ? -way : way, mid = (part - 0.5) * F.length * (turned ? -1 : 1);
        const put = ([a, b, shield, face]) => [mid + d * a, v + d * b, shield, d * Math.cos(face || 0), d * Math.sin(face || 0)];
        const F1 = FORMATIONS[form], front = Math.max(...F1.map((q) => q[0])), side = Math.max(...F1.map((q) => q[1]));
        const leads = form === 'column' || form === 'line';
        return { order, form, pace: PACE[pace], stand, places: F1.map(put),
          centurion: put(leads ? [front + 2.2, 0] : [front + 0.5, -side - 2]), bearer: put(form === 'orb' ? [0, 0] : leads ? [front + 1.2, 1.4] : [-front, -side - 1.6]) };
      });
      // who stands where: a track is the way of one man through a round. The last step hands every track on to another one.
      this.tracks = [steps[0].places.map((_, i) => i)];
      for (let k = 1; k < steps.length; k++) {
        const last = this.tracks[k - 1], place = match(steps[k - 1].places, steps[k].places);
        this.tracks.push(last.map((i) => place[i]));
      }
      const end = match(steps[steps.length - 1].places, steps[0].places);
      this.follow = this.tracks[steps.length - 1].map((i) => end[i]);
      this.rounds = [this.tracks[0]];
      let t = 0;
      steps.forEach((s, k) => {
        const was = steps[(k + steps.length - 1) % steps.length];
        s.march = was.form === s.form && was.places[0][3] === s.places[0][3]; // the whole body moves as one
        let far = Math.max(Math.hypot(s.centurion[0] - was.centurion[0], s.centurion[1] - was.centurion[1]), Math.hypot(s.bearer[0] - was.bearer[0], s.bearer[1] - was.bearer[1]));
        const ways = [];
        for (let i = 0; i < MEN; i++) {
          const a = k ? was.places[this.tracks[k - 1][i]] : was.places[this.tracks[steps.length - 1][i]], b = k ? s.places[this.tracks[k][i]] : s.places[this.follow[i]];
          ways.push(Math.hypot(b[0] - a[0], b[1] - a[1]));
        }
        far = Math.max(far, ...ways);
        s.most = ways.sort((a, b) => a - b)[Math.floor(MEN * 0.7)] / s.pace; // s that most of them walk
        s.t = t;
        s.last = settings.order + (s.march ? 0 : settings.late) + far / s.pace;
        t += s.last + s.stand;
      });
      this.steps = steps;
      this.T = t;
      this.offset = turned ? t / 2 : 0;
    }

    /** The step at time `t`: { n: which round, k: which step, since: when it began }. */
    when(t) {
      const x = t + this.offset, n = Math.floor(x / this.T), tau = x - n * this.T;
      let k = this.steps.length - 1;
      while (k && tau < this.steps[k].t) k--;
      return { n, k, since: n * this.T + this.steps[k].t - this.offset };
    }

    /** Where the body of men is at time `t`, while most of them walk: [u, v]; null while they stand, as they do between two orders. */
    moves(t) {
      const w = this.when(t), s = this.steps[w.k], go = w.since + settings.order, end = go + s.most;
      if (t < go || t >= end) return null;
      const a = this.place('centurion', w.n, w.k - 1), b = this.place('centurion', w.n, w.k), k = (t - go) / (end - go);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }

    /** The place of man `i` (or of `centurion`, `bearer`) in step `k` of round `n`; k -1 is the last step of the round before. */
    place(i, n, k) {
      if (k < 0) { k += this.steps.length; n--; }
      const s = this.steps[k];
      if (typeof i === 'string') return s[i];
      const N = Math.max(0, n);
      while (this.rounds.length <= N) { const last = this.rounds[this.rounds.length - 1]; this.rounds.push(last.map((j) => this.follow[j])); }
      return s.places[this.tracks[k][this.rounds[N][i]]];
    }

    /** What the centurion says at time `t`: the order for a while, then what he always says at the drill. */
    says(t) {
      const w = this.when(t);
      return t - w.since < 5 ? this.steps[w.k].order : 'drill';
    }
  }

  // ---- the people -------------------------------------------------------------------------------------------------------------

  /** [x, y, z] of a point of the field, on its floor; `up`: metres above it. */
  function stand(F, u, v, up) {
    const p = F.at(u, v), y = F.ground(p[0], p[1]) + (up || 0);
    return [p[0], Rome.crowdgen.floorAt(p[0], p[1], y), p[1]];
  }

  /** The direction [du, dv] of the field in the plan. */
  const wayOf = (F, du, dv) => [F.along[0] * du + F.left[0] * dv, F.along[1] * du + F.left[1] * dv];

  const still = (p, f, t) => [p[0], p[1], p[2], t, p[0] + f[0], p[1], p[2] + f[1], 0];

  /** What everybody on the field has: they keep their place among the others, and go home at night. */
  class Soldier {
    constructor(F, rand, role) {
      this.F = F;
      this.look = [4, 4, (rand() < 0.65 ? 0 : 1) + 3 * (rand() < 0.4 ? 4 : 0), 0.98 + rand() * 0.07];
      this.misc = [TURN * Math.floor(rand() * 15), 0, 0, role]; // whole turns: all in step, and no two tunics of one red
      this.rank = settings.rank;
      this.keeps = true;
    }
    start(now) { return this.next(now); }
  }

  /** One man of a century, or its centurion or standard bearer. */
  class Man extends Soldier {
    constructor(F, century, who, rand) {
      super(F, rand, who === 'centurion' ? 3 : who === 'bearer' ? 4 : 2);
      this.century = century;
      this.who = who;
      this.late = rand() * settings.late;
      const r = rand();
      this.arms = {};
      for (const shield of [SIDE, FRONT, OVER, RIGHT, LEFT]) this.arms[shield] = Rome.wardrobe.soldier('from the legions', this.misc[3], r, shield);
      this.dress = this.arms[SIDE];
      if (who === 'centurion') this.voice = voiceOf(TITLES.centurion, (t) => century.says(t));
    }

    /** `seg` until `at`, with the shield held as `shield` says. */
    _hold(shield, seg, at) {
      const dress = this.arms[shield] || this.dress, out = { seg, at };
      if (dress !== this.dress) { this.dress = dress; out.misc = this.misc; }
      return out;
    }

    next(t) {
      const C = this.century, F = this.F, w = C.when(t + 0.001), s = C.steps[w.k], a = C.place(this.who, w.n, w.k - 1), b = C.place(this.who, w.n, w.k);
      const go = w.since + settings.order + (s.march ? 0 : this.late), far = Math.hypot(b[0] - a[0], b[1] - a[1]), there = go + far / s.pace;
      const end = w.since + s.last + s.stand;
      if (t < go - 0.01) return this._hold(a[2], still(stand(F, a[0], a[1]), wayOf(F, a[3], a[4]), t), go);
      if (far > 0.05 && t < there - 0.01) {
        const p = stand(F, a[0], a[1]), q = stand(F, b[0], b[1]);
        return this._hold(s.march ? b[2] : SIDE, [p[0], p[1], p[2], go, q[0], q[1], q[2], there - go], there);
      }
      return this._hold(b[2], still(stand(F, b[0], b[1]), wayOf(F, b[3], b[4]), t), Math.max(end, t + 0.05));
    }
  }

  /** A recruit at a post: he strikes for a while with the wooden sword, rests, and goes on from another side. */
  class Recruit extends Soldier {
    constructor(F, u, v, rand) {
      super(F, rand, 0);
      this.look[0] = rand() < 0.5 ? 4 : 1;
      this.dress = Rome.wardrobe.row('work tunic', rand() < 0.3 ? 'helmet' : rand() < 0.5 ? 'short hair' : 'full hair', 'wooden sword');
      this.post = [u, v];
      this.rand = rand;
      this.side = rand() * TURN;
      this.calm = this.misc[0] + rand() * TURN;
      this.strikes = rand() < 0.5;
    }
    _at(side) { return stand(this.F, this.post[0] + Math.cos(side) * 0.95, this.post[1] + Math.sin(side) * 0.95); }
    next(t) {
      const rand = this.rand;
      if (this.strikes && rand() < 0.6) { // a step or two round the post
        const a = this._at(this.side), b = this._at((this.side += (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.5))), dur = Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.9;
        this.strikes = false;
        this.misc = [this.calm, 0, 0, 0];
        return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], dur], at: t + dur, misc: this.misc };
      }
      this.strikes = !this.strikes;
      this.misc = [this.calm + (this.strikes ? HEATED : 0), 0, 0, 0];
      return { seg: still(this._at(this.side), wayOf(this.F, -Math.cos(this.side), -Math.sin(this.side)), t), at: t + (this.strikes ? 7 + rand() * 9 : 2 + rand() * 3), misc: this.misc };
    }
  }

  /** The drill instructor, who walks up and down behind the recruits and stops to look at one. */
  class Instructor extends Soldier {
    constructor(F, us, v, rand) {
      super(F, rand, 3);
      this.dress = Rome.wardrobe.soldier('from the legions', 3, 0);
      this.us = us;
      this.v = v;
      this.rand = rand;
      this.i = 0;
      this.walks = false;
      this.voice = voiceOf(TITLES.instructor, () => 'post');
    }
    next(t) {
      const a = stand(this.F, this.us[this.i], this.v);
      this.walks = !this.walks;
      if (!this.walks) return { seg: still(a, wayOf(this.F, 0, 1), t), at: t + 5 + this.rand() * 8 };
      this.i = Math.max(0, Math.min(this.us.length - 1, this.i + (this.i === 0 ? 1 : this.i === this.us.length - 1 ? -1 : this.rand() < 0.5 ? -1 : 1)));
      const b = stand(this.F, this.us[this.i], this.v), dur = Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.1;
      return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], dur], at: t + dur };
    }
  }

  /** Somebody who stands where they are: on the platform, or at the edge to look on. */
  class Stander {
    constructor(look, pos, face, rank) { Object.assign(this, { look: look.look, misc: look.misc, dress: look.dress, pos, face, rank, keeps: true }); }
    start(now) { return this.next(now); }
    next(t) { return { seg: still(this.pos, this.face, t), at: t + 1e7 }; }
  }

  const TITLES = {
    centurion: ['Centurion of the Praetorian Guard', 'Drills his century on the field before the camp. Severus sent the old Guard home in 193 and filled it with men from his legions on the Danube.'],
    instructor: ['Drill instructor', 'A campidoctor, who trains the recruits of the Guard at the post.'],
  };

  /** A voice (world/speech.js) that says the lines for `when(t)`; an order is given at once. */
  function voiceOf([title, description], when) {
    return { title, category: 'person', tag: 'Invented', description, kind: 'speech', recordId: '', height: 1.95, partner: '',
      now(t) { const key = when(t); return { key, urgent: key !== 'drill', lines: Rome.speech.linesFor('praetorian', key) }; } };
  }

  /** People of the city at the edge of the field, by the streets, in small groups: [person...]. */
  function onlookers(plan, F, rand) {
    const S = settings, ring = F.rec.polygon, geom = Rome.geom, spots = [], out = [];
    const ways = plan.records('streets').filter((s) => Array.isArray(s.points)), sign = geom.signedArea(ring) > 0 ? 1 : -1;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let d = 6; d < l - 6; d += 4) {
        const x = a[0] + t[0] * d, z = a[1] + t[1] * d;
        if (ways.some((s) => s.points.some((p, k) => k && geom.distToSegment(x, z, s.points[k - 1], p).d < S.look))) spots.push({ x, z, t, n: [-t[1] * sign, t[0] * sign] });
      }
    });
    if (!spots.length) return out;
    const mid = F.at(0, 0), ends = F.lanes.map((v) => F.at(F.stand, v)).concat([F.at(F.stand, F.posts.length ? settings.posts : 0)]);
    ends.forEach((e, g) => {
      const s = spots.slice().sort((p, q) => Math.hypot(p.x - e[0], p.z - e[1]) - Math.hypot(q.x - e[0], q.z - e[1]))[0];
      const n = Math.floor((S.onlookers + g) / ends.length);
      for (let k = 0; k < n; k++) {
        const along = (k - (n - 1) / 2) * (0.85 + rand() * 0.3), deep = 4 + rand() * 0.9;
        const x = s.x + s.t[0] * along + s.n[0] * deep, z = s.z + s.t[1] * along + s.n[1] * deep, who = Rome.crowdgen.appearance(rand, Rome.wardrobe.placeOf(plan, x, z));
        const f = [mid[0] - x + (rand() - 0.5) * 60, mid[1] - z + (rand() - 0.5) * 60], l = Math.hypot(f[0], f[1]) || 1;
        out.push(new Stander(who, [x, Rome.crowdgen.floorAt(x, z, F.ground(x, z)), z], [f[0] / l, f[1] / l], Math.min(who.rank, settings.rank)));
      }
    });
    return out;
  }

  /** Everybody on the field `F`. */
  function people(plan, terrain, F) {
    const rand = Rome.crowdgen.rng(Rome.crowdgen.hash(F.rec.id)), out = [];
    F.ground = (x, z) => terrain.heightAt(x, z) + 0.03;
    if (!F.centuries) F.centuries = F.lanes.map((v, i) => new Century(F, v, i === 1));
    for (const C of F.centuries) {
      out.push(new Man(F, C, 'centurion', rand), new Man(F, C, 'bearer', rand));
      for (let i = 0; i < MEN; i++) out.push(new Man(F, C, i, rand));
    }
    const at = [].concat(...F.posts.map(([u, v]) => [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => [u + k * settings.post, v])));
    for (const [u, v] of at) out.push(new Recruit(F, u, v, rand));
    if (at.length) out.push(new Instructor(F, at.map((p) => p[0]), at[0][1] - 3.2, rand));
    // the tribune on the platform, between a standard bearer and a man of his guard
    [[0, 3], [2, 4], [-2, 2]].forEach(([v, role]) => {
      const man = new Soldier(F, rand, role);
      man.dress = Rome.wardrobe.soldier('from the legions', role, 0.5);
      out.push(new Stander(man, stand(F, F.stand - 1.6, v, 1.62), wayOf(F, -1, 0), settings.rank));
    });
    return out.concat(onlookers(plan, F, rand));
  }

  /** Puts the people of the drill grounds near the camera into the crowd and takes the others out. Called by CrowdSystem. */
  function scan(plan, terrain, crowd, cam, now, reach) {
    const made = plan._drill, same = made && made.models === Rome.models && made.roads === plan.roads && made.rings === plan.squareRings;
    const list = same ? made.list : fieldsOf(plan), old = plan._drillShown || (plan._drillShown = new Set());
    for (const key of old) if (!list.some((F) => F.key === key)) { crowd.dropChunk(key); old.delete(key); }
    for (const F of list) {
      const c = F.at(0, 0), h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z)), d = Math.hypot(c[0] - cam.x, c[1] - cam.z, h) - F.reach;
      const has = crowd.has(F.key);
      if (!has && d <= settings.near * (reach || 1) && plan.built(c[0], c[1])) {
        crowd.reserve(F.key);
        old.add(F.key);
        for (const person of people(plan, terrain, F)) if (!crowd.add(F.key, person, now)) break;
      } else if (has && d > (settings.near + settings.keep) * (reach || 1)) {
        crowd.dropChunk(F.key);
        old.delete(F.key);
      }
    }
  }

  /** The centuries on the drill grounds that are walking at time `now`, for the sound of them: { of, x, y, z }. Those that stand are not among them. */
  function heard(plan, now) {
    const shown = plan._drillShown, out = [];
    for (const F of shown && shown.size ? plan._drill.list : []) for (const C of shown.has(F.key) ? F.centuries || [] : []) {
      const m = C.moves(now), c = m && F.at(m[0], m[1]);
      if (c) out.push({ of: C, x: c[0], y: F.ground(c[0], c[1]), z: c[1] });
    }
    return out;
  }

  Rome.drill = { fieldsOf, layoutOf, people, scan, heard, settings, FORMATIONS, STEPS, Century };
})(window.Rome);
