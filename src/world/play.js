/**
 * Children at play: by day, in dry weather, a few small groups near the camera, in streets that no
 * cart route uses.
 *
 *   nuts   three or four sit on the ground round a little pile of nuts, three with one on top, and one stands by
 *   ball   three throw a ball to each other
 *   hoop   a boy drives a hoop along the street, another runs after him
 *
 * All are rows of the crowd (render/crowd.js), the ball too, so they add no draw call; the nuts and the hoop are things in the hand
 * (render/garments.js). Nothing is stored. A group comes where nobody looks and goes the same way. Not on the Forum Romanum. Grade D.
 */
(function (Rome) {
  'use strict';

  const settings = {
    hours: [8, 18.5],
    /** Groups at once, each at another game, how near the camera they come (m), how far off they are given up, how far apart they are, and s from one try to the next. */
    most: 3, near: [18, 95], drop: 170, apart: 35, every: 4,
    /** The least half width (m) of a street for each game, and how often each is played against the others. */
    games: { nuts: { half: 1.7, weight: 4 }, ball: { half: 2, weight: 2 }, hoop: { half: 1.5, weight: 3 } },
    /** m from the middle of the group to those who sit round the nuts, and to those who throw the ball. */
    ring: 0.62, throwing: 1.45,
    /** Seconds a ball flies, how high over the straight line (m), and how long it is held. */
    flight: 0.95, high: 0.75, held: [0.5, 1.8],
    /** Pace of a hoop (m/s), and samples (2 m) of the street on each side of where they began. */
    run: 2.5, way: 9,
  };
  const DOWN = 0.45; // of a figure 1 high: how far one who sits (role 8 of a crowd row) is let down, so that the lap is on the ground
  const KEEPER = 0.74; // the size of the child before whom the nuts lie: they are drawn `ring` m in front of one of that size

  const between = (r, [a, b]) => a + r * (b - a);

  /** A child of `scale` with dark or brown hair: { look, misc, dress }. `sort`: 'boy' or 'girl'; `own`: [garment, thing in the hand] in place of theirs. */
  function child(r, scale, sort, own) {
    const o = Rome.wardrobe.outfit(sort, r), look = [o.look[0], -1, [0, 1, 1, 2][Math.floor(r() * 4)] + (r() < 0.3 ? 12 : 0), scale], misc = [r() * 6.28, own ? 1 : 0, 0, 0];
    if (!own) return { look, misc, dress: o.dress };
    const d = Rome.wardrobe.row(own[0], '', own[1]);
    return { look, misc, dress: [d[0], o.dress[1], d[2], (o.dress[3] % 256) + 256 * Math.floor(d[3] / 256)] };
  }

  const TITLES = { 'nut players': ['Children playing with nuts', 'They knock over a little pile of nuts with another nut. Who hits it keeps them. To leave one\u2019s nuts behind was a saying for growing up.'],
    'ball players': ['Children playing ball', 'Balls were of leather, stuffed with hair or feathers.'], 'hoop runner': ['Boy with a hoop', 'A bronze hoop driven with a stick. Martial says that its rings warned people in the street.'] };
  /** The voice of one of `who` whose head is `height` m over the row. */
  const voiceOf = (who, height) => ({ title: TITLES[who][0], category: 'person', tag: 'Invented', description: TITLES[who][1], kind: 'speech', recordId: '', height, partner: '', now: () => ({ key: 'cry', urgent: false, lines: Rome.speech.linesFor(who, 'cry') }) });

  /** `n` places round (x, y, z) at `reach` m, on the floor there, or null if one of them is not free or not level with it. */
  function circle(footing, [x, y, z], reach, n, turn) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.2832, px = x + Math.sin(a) * reach, pz = z + Math.cos(a) * reach, py = Rome.crowdgen.floorAt(px, pz, y);
      if (Math.abs(py - y) > 0.12 || footing.blocked(px, pz, py)) return null;
      out.push([px, py, pz]);
    }
    return out;
  }

  /** Somebody of a group who stays there: nobody pushes them out of their place, and nobody else talks to them. */
  function stays(look, pos, turns, seed) {
    const p = new Rome.errands.Resident(look, pos, turns, seed);
    p.keeps = true;
    p.chatty = () => false;
    return p;
  }

  function nuts(r, footing, at) {
    const n = r() < 0.5 ? 3 : 4, ring = circle(footing, at, settings.ring, n, r() * 6.28), out = [];
    if (!ring) return null;
    ring.forEach((q, i) => {
      const look = i ? child(r, 0.6 + r() * 0.12, r() < 0.4 ? 'girl' : 'boy') : child(r, KEEPER, 'boy', ['tunic', 'nuts']);
      look.misc[3] = 8;
      const p = stays(look, [q[0], q[1] - DOWN * look.look[3], q[2]], [[at[0], at[2]]], i);
      p.close = true;
      if (!i) p.voice = voiceOf('nut players', 1.4 * look.look[3]);
      out.push(p);
    });
    const by = circle(footing, at, settings.ring + 0.7, 1, r() * 6.28);
    if (by) out.push(stays(child(r, 0.7 + r() * 0.06, 'boy'), by[0], [[at[0], at[2]]], 9));
    return out;
  }

  /** The ball: from hand to hand of those at `ring`, in four straight pieces a throw. */
  class Ball {
    constructor(ring, tall, r, colour) {
      this.hands = ring.map((q, i) => [q[0], q[1] + tall[i], q[2]]);
      this.r = r; this.i = 0; this.to = 0; this.step = 4; // at the hands of `to`
      this.look = [0, -1, 0, 1]; this.misc = [0, 0, 0, 0];
      this.dress = Rome.wardrobe.row('ball', 'no head', 'nothing', 'none', colour);
      this.close = this.keeps = true;
    }
    start(now) { return this.next(now); }
    _at(k) {
      const a = this.hands[this.i], b = this.hands[this.to], u = 0.12 + 0.76 * (k / 4); // from before one to before the other
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + settings.high * 4 * (k / 4) * (1 - k / 4), a[2] + (b[2] - a[2]) * u];
    }
    next(t) {
      if (this.step < 4) {
        const a = this._at(this.step), b = this._at(++this.step), dur = settings.flight / 4;
        return { seg: [...a, t, ...b, dur], at: t + dur };
      }
      const a = this._at(4);
      this.i = this.to;
      this.to = (this.i + 1 + Math.floor(this.r() * (this.hands.length - 1))) % this.hands.length;
      this.step = 0;
      const p = this._at(0);
      return { seg: [...a, t, ...p, 0.3], at: t + 0.3 + between(this.r(), settings.held) };
    }
  }

  function ball(r, footing, at) {
    const ring = circle(footing, at, settings.throwing, 3, r() * 6.28);
    if (!ring) return null;
    const out = ring.map((q, i) => {
      const look = child(r, 0.66 + r() * 0.12, r() < 0.35 ? 'girl' : 'boy'), p = stays(look, q, [[at[0], at[2]]], i);
      look.misc[0] += Rome.mouths.turns(2, 'laugh'); // both arms up and down, and they laugh (`Crowd.gesture` of render/crowd.js)
      if (!i) p.voice = voiceOf('ball players', 1.8 * look.look[3]);
      return p;
    });
    out.push(new Ball(ring, out.map((p) => p.look[3]), r, ['red', 'ochre', 'green'][Math.floor(r() * 3)]));
    return out;
  }

  /** Runs up and down a stretch of the street; a walker (world/crowdgen.js), so round what stands there. */
  let Runner = null;
  function hoop(r, ctx, edge, idx) {
    if (!Runner) Runner = class extends Rome.crowdgen.Walker {
      chatty() { return false; }
      _nextStreet(t) {
        this.atEnd = false;
        if (!this.stopped) return this._stand(t, between(this.rand(), [1.5, 5]));
        const last = this.edge.samples.length - 2, W = settings.way, to = Math.max(1, Math.min(last, this.home + (this.idx > this.home ? -W : W))), from = this.idx;
        this.stopped = false;
        if (to === from) return this._stand(t, 4);
        this.dir = to > from ? 1 : -1;
        this.idx = to;
        const way = this._along(from, to, false);
        return way.length ? this._walk(t, way) : this._stand(t, 4);
      }
    };
    return [0, 1].map((i) => {
      const w = new Runner(ctx, Math.floor(r() * 1e9), i ? child(r, 0.6 + r() * 0.1, 'boy') : child(r, 0.72, 'boy', ['tunic and hoop', 'hoop']), { edge, idx: Math.max(1, idx - i), dir: 1 });
      w.home = idx;
      w.speed = settings.run * (i ? 0.97 : 1);
      w.rested = Infinity;
      if (!i) w.voice = voiceOf('hoop runner', 1.3);
      return w;
    });
  }

  const groups = new Map(); // key -> { x, z, people }
  let nextAt = 0, count = 0;

  /** Called with the other scans of the crowd (ecs/systems/crowd.js). `ahead`: the way the camera looks. */
  function scan(plan, terrain, crowd, cam, ahead, now) {
    const S = settings, footing = crowd.footing, hour = Rome.sky ? Rome.sky.hour : 12, open = hour >= S.hours[0] && hour < S.hours[1] && !(Rome.sky && Rome.sky.weather === 'rain');
    for (const [key, g] of groups) {
      const slots = crowd.byChunk.get(key) || [];
      if (Math.hypot(g.x - cam.x, g.z - cam.z) < S.drop && slots.length && (open || !slots.every((s) => crowd.unseen(s, now, cam, ahead)))) continue;
      crowd.dropChunk(key);
      groups.delete(key);
    }
    if (!open || groups.size >= S.most || now < nextAt || !footing || !footing.known(cam.x, cam.z)) return;
    nextAt = now + S.every;
    const r = Rome.crowdgen.rng(Rome.crowdgen.hash('play' + ++count) + Math.floor(now)), ctx = Rome.crowdgen.prepare(plan, terrain);
    const games = Object.keys(S.games).filter((k) => ![...groups.values()].some((g) => g.game === k)); // each once
    let x = r() * games.reduce((n, k) => n + S.games[k].weight, 0), game = '';
    for (const k of games) { game = k; x -= S.games[k].weight; if (x <= 0) break; }
    const bu = Rome.carts.builtUp(plan), carts = Rome.streetlife.driven(plan), forum = Rome.streetlife.forumTest(plan);
    const start = Rome.rhythm.startNear(plan, cam, ahead, S.near, r, (e, i, s) => s.half >= S.games[game].half && footing.known(s.x, s.z) && bu.dist(s.x, s.z) < 5
      && ![...groups.values()].some((g) => Math.hypot(g.x - s.x, g.z - s.z) < S.apart) && !carts.near(s.x, s.z, 6) && !forum(s.x, s.z));
    if (!start) return;
    const [edge, idx] = start, s = edge.samples[idx], side = r() < 0.5 ? 1 : -1;
    const spot = (lane) => { const x = s.x + s.nx * lane, z = s.z + s.nz * lane; return [x, Rome.crowdgen.floorAt(x, z, Rome.roads.heights(edge, terrain)[idx]), z]; };
    let at = spot(0), people = null; // a ball in the middle of the street, nuts as near to the wall as there is room
    if (game === 'nuts') for (const k of [0.95, 0.7, 0.4]) { at = spot((s.half - S.ring) * k * side); if ((people = nuts(r, footing, at))) break; }
    else people = game === 'ball' ? ball(r, footing, at) : hoop(r, ctx, edge, idx);
    if (!people) return;
    const key = 'play:' + count;
    groups.set(key, { x: at[0], z: at[2], game, people });
    crowd.reserve(key);
    for (const p of people) if (!crowd.add(key, p, now)) break;
  }

  Rome.play = { settings, scan, groups };
})(window.Rome);
