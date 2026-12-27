/**
 * Marching troops: columns of soldiers that march along the streets between points of the
 * plan, halt there, and march on. Praetorians (red tunics) and urban cohorts (undyed tunics), led by an officer
 * with a crest, a standard bearer behind him, then ranks 2 to 4 abreast.
 *
 * A troop is a pure function of time. Its itinerary is a closed loop of street routes between anchor points
 * (the Castra Praetoria, the Forum, the Palatine, the Colosseum, a gate ... found by name in the plan, never by
 * coordinates); `S(u)` is how far the head has marched along the loop at time `u`, with a halt at each anchor.
 * Every soldier is at coordinate S(u) minus his place in the column, to one side by his place in the rank. So a
 * troop that is far from the camera needs nothing, and one that comes into range is put exactly where it would
 * be, in step. Soldiers join the crowd (render/crowd.js) like everyone else: `next(t)` gives their next
 * straight segment, cut at the bends of the street, and the shader does the rest.
 */
(function (Rome) {
  'use strict';

  const settings = {
    count: 6,
    /** Columns on the open roads beyond the built-up edge (world/carts.js routes): at most this many, on the longest routes, each marching out and back. */
    outskirts: 4,
    outskirtsWidth: [2, 3],
    outskirtsRanks: [4, 6],
    /** Marching speed, m/s (a Roman march was about 1.4). */
    speed: 1.35,
    /** Civilians wait when a column is within this many metres of their next step. */
    yield: 3.2,
    /** The column bends round built ground: clearance in metres, and how far aside it may go. */
    clearance: 1.8,
    maxAside: 6,
    /** Halt at each anchor, s. */
    halt: [30, 70],
    /** Seconds after moving off or halting in which the officer gives that order. */
    order: 4,
    /** Men abreast, ranks, and the gaps in metres. */
    width: [2, 4],
    ranks: [4, 8],
    rankGap: 1.7,
    sideGap: 0.95,
    /** A troop is put into the crowd when its head is within this many metres of the camera, and taken out beyond `radius + keep`. */
    radius: 520,
    keep: 160,
    /** Roads narrower than this are avoided when planning a route (cost x4). */
    narrow: 3.5,
    /** An arch whose passage is narrower than this from its middle to a pier is no way for a column: it goes round. */
    arch: 2.4,
  };

  /** Anchor points, found by name. Order matters only for the choice of itineraries. */
  const ANCHORS = [
    { re: /castra praetoria/i, kind: 'camp', from: 'landmarks' },
    { re: /^forum romanum/i, kind: 'forum', from: 'footprints' },
    { re: /domus augustana/i, kind: 'palatine', from: 'landmarks' },
    { re: /amphitheatrum flavium/i, kind: 'colosseum', from: 'landmarks' },
    { re: /templum pacis/i, kind: 'forum', from: 'landmarks' },
    { re: /circus maximus/i, kind: 'circus', from: 'landmarks' },
    { re: /^pantheon/i, kind: 'campus', from: 'landmarks' },
    { re: /saepta iulia/i, kind: 'campus', from: 'landmarks' },
    { re: /stadium domitiani/i, kind: 'campus', from: 'landmarks' },
  ];

  function rng(seed) { return Rome.crowdgen.rng(seed); }

  // ---- routes over the street network ------------------------------------------------------------------------

  function nearestNode(nodes, x, z) {
    let best = null, bd = Infinity;
    for (const n of nodes) {
      if (!n.ends || !n.ends.length) continue;
      const d = Math.hypot(n.x - x, n.z - z) + (n.ends.length < 2 ? 25 : 0); // a dead-end spur is a poor place to halt
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  /**
   * Shortest route between two nodes: a list of { edge, forward }, or null. Plain Dijkstra on a small graph.
   * `through` is how many times its length a way through a square (`iter`) counts: 1 on foot, more for carts.
   */
  function route(a, b, through) {
    if (a === b) return [];
    const dist = new Map([[a, 0]]), via = new Map(), done = new Set();
    const open = [[0, a]];
    while (open.length) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
      const [d, n] = open.splice(k, 1)[0];
      if (done.has(n)) continue;
      done.add(n);
      if (n === b) break;
      for (const end of n.ends) {
        const e = end.edge;
        if (!e.samples || e.samples.length < 3 || Math.min(e.passStart || 9, e.passEnd || 9) < settings.arch) continue;
        const m = end.end === 0 ? e.to : e.from;
        if (!m || done.has(m)) continue;
        const cost = d + e.len * (e.width < settings.narrow ? 4 : 1) * (e.kind === 'footpath' ? 4 : 1) * (e.unseen ? through || 1 : 1);
        if (cost < (dist.has(m) ? dist.get(m) : Infinity)) {
          dist.set(m, cost);
          via.set(m, { edge: e, forward: end.end === 0, from: n });
          open.push([cost, m]);
        }
      }
    }
    if (!via.has(b)) return null;
    const out = [];
    for (let n = b; n !== a;) { const v = via.get(n); out.push({ edge: v.edge, forward: v.forward }); n = v.from; }
    return out.reverse();
  }

  // ---- a troop -------------------------------------------------------------------------------------------------

  const ARCH = 12;     // m round the middle of an arch that a street runs through
  const all = [];      // every troop made, so a civilian can ask whether one is coming
  let clearFn = null;  // (x, z) => true if something is built there (set while the street troops are made)

  /** Bends the path X, Z round statue bases and monuments that stand in the street; `built(x, z)`: is something built there? */
  function goRound(X, Z, built) {
    const n0 = X.length, off = new Array(n0).fill(0), C = settings.clearance;
    const bad = (x, z) => { for (const [dx, dz] of [[0, 0], [C, 0], [-C, 0], [0, C], [0, -C]]) if (built(x + dx, z + dz)) return true; return false; };
    for (let i = 0; i < n0; i++) {
      if (!bad(X[i], Z[i])) continue;
      const a = Math.max(0, i - 1), b = Math.min(n0 - 1, i + 1);
      const l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1, nx = -(Z[b] - Z[a]) / l, nz = (X[b] - X[a]) / l;
      for (let d = 0.6; d <= settings.maxAside; d += 0.6) {
        let hit = 0;
        for (const sg of [1, -1]) if (!bad(X[i] + nx * d * sg, Z[i] + nz * d * sg)) { hit = d * sg; break; }
        if (hit) { off[i] = hit; break; }
      }
    }
    const R = 6, sm = off.slice();
    for (let i = 0; i < n0; i++) { // spread each push over its neighbours so the column bends instead of jumping
      let best = 0;
      for (let j = Math.max(0, i - R); j <= Math.min(n0 - 1, i + R); j++) {
        const v = off[j] * (1 - Math.abs(i - j) / (R + 1));
        if (Math.abs(v) > Math.abs(best)) best = v;
      }
      sm[i] = best;
    }
    for (let i = 0; i < n0; i++) {
      if (!sm[i]) continue;
      const a = Math.max(0, i - 1), b = Math.min(n0 - 1, i + 1);
      const l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1;
      X[i] += -(Z[b] - Z[a]) / l * sm[i]; Z[i] += (X[b] - X[a]) / l * sm[i];
    }
  }

  class Troop {
    /** `legs`: arrays of steps ({edge, forward}) between consecutive anchors, the last leg back to the first. */
    /** `custom` { pts: [[x, z, y]...], ends: [indices], halt, speed, width, ranks, room } gives a path of its own (the camp's parade ground) instead of street legs. */
    constructor(id, kind, legs, seed, terrain, custom, size) {
      this.id = id;
      this.kind = kind;
      this.v = (custom && custom.speed) || settings.speed;
      this.drill = !!custom; // on a path of its own, in a camp
      this.steps = [].concat(...legs); // the street edges marched, in order (for reading and debugging)
      const rand = rng(seed);
      // the path: points x, z, y, ch (carriage half width)
      const X = [], Z = [], Y = [], CH = [];
      const legEnd = []; // index of the last point of each leg
      if (custom) {
        for (const q of custom.pts) { X.push(q[0]); Z.push(q[1]); Y.push(q[2]); CH.push(custom.room || 2.5); }
        for (const e of custom.ends) legEnd.push(e);
      }
      for (const leg of legs) {
        for (const step of leg) {
          const S = step.edge.samples, H = Rome.roads.heights(step.edge, terrain); // the paving as it is drawn
          for (let i = 0; i < S.length; i++) {
            const s = S[step.forward ? i : S.length - 1 - i];
            if (X.length && Math.hypot(X[X.length - 1] - s.x, Z[Z.length - 1] - s.z) < 0.4) continue;
            X.push(s.x); Z.push(s.z); Y.push(H[step.forward ? i : S.length - 1 - i]); CH.push(Math.max(0.5, s.carriage > 0 ? s.carriage : s.half));
          }
        }
        legEnd.push(X.length - 1);
      }
      if (!custom && clearFn) goRound(X, Z, clearFn);
      this.x = X; this.z = Z; this.y = Y; this.ch = CH;
      all.push(this);
      const n = X.length;
      this.n = n;
      this.cum = [0];
      for (let i = 1; i <= n; i++) { // closed: the last point joins the first
        const a = i - 1, b = i % n;
        this.cum.push(this.cum[i - 1] + Math.hypot(X[b] - X[a], Z[b] - Z[a]));
      }
      this.P = this.cum[n];
      // timeline: march each leg, halt at its end
      const v = this.v;
      const haltRange = (custom && custom.halt) || settings.halt;
      this.legs = [];
      let tStart = 0, prev = 0;
      for (const li of legEnd) {
        const S1 = this.cum[li];
        const halt = haltRange[0] + rand() * (haltRange[1] - haltRange[0]);
        this.legs.push({ S0: prev, S1, tStart, tMove: (S1 - prev) / v, halt });
        tStart += (S1 - prev) / v + halt;
        prev = S1;
      }
      // the last leg ends where the first begins: close the loop at the path length
      this.legs[this.legs.length - 1].S1 = this.P;
      this.legs[this.legs.length - 1].tMove = (this.P - this.legs[this.legs.length - 1].S0) / v;
      tStart = 0;
      for (const l of this.legs) { l.tStart = tStart; tStart += l.tMove + l.halt; }
      this.T = tStart;
      this.offset = rand() * this.T;
      // the column: the officer, the standard bearer behind him, then ranks
      const wr = (custom && custom.width) || (size && size.width) || settings.width, rr = (custom && custom.ranks) || (size && size.ranks) || settings.ranks;
      const W = wr[0] + Math.floor(rand() * (wr[1] - wr[0] + 1));
      const R = rr[0] + Math.floor(rand() * (rr[1] - rr[0] + 1));
      this.maxLat = 0.5 * (W - 1) * settings.sideGap;
      this.members = [{ back: 0, lat: 0, role: 3 }, { back: 2.2, lat: 0.9, role: 4 }];
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < W; c++) this.members.push({ back: 4.2 + r * settings.rankGap, lat: (c - (W - 1) / 2) * settings.sideGap, role: 2 });
      }
      this.length = 4.2 + R * settings.rankGap;
    }

    // -- the head's progress along the loop (unrolled coordinates, u in seconds) --
    _leg(tau) {
      const L = this.legs;
      for (let i = L.length - 1; i >= 0; i--) if (tau >= L[i].tStart) return L[i];
      return L[0];
    }

    /** Distance the head has marched at troop time u. */
    S(u) {
      const c = Math.floor(u / this.T), tau = u - c * this.T, l = this._leg(tau);
      return c * this.P + (tau < l.tStart + l.tMove ? l.S0 + (tau - l.tStart) * this.v : l.S1);
    }

    /** null when marching; else the troop time at which the halt ends. */
    haltEnd(u) {
      const c = Math.floor(u / this.T), tau = u - c * this.T, l = this._leg(tau);
      return tau < l.tStart + l.tMove - 1e-6 ? null : c * this.T + l.tStart + l.tMove + l.halt;
    }

    /** What the column is doing at clock time `t`, for the officer's words (world/speech.js): start, march, stop, halt or drill. */
    doing(t) {
      const u = t + this.offset, tau = u - Math.floor(u / this.T) * this.T, l = this._leg(tau), since = tau - l.tStart;
      if (since >= l.tMove) return since - l.tMove < settings.order ? 'stop' : 'halt';
      return since < settings.order ? 'start' : this.drill ? 'drill' : 'march';
    }

    /** Head coordinate at which the leg now being marched ends. */
    legEnd(u) {
      const c = Math.floor(u / this.T), tau = u - c * this.T, l = this._leg(tau);
      return c * this.P + l.S1;
    }

    /** The troop time at which the head is at coordinate `S` (the end of a halt-free stretch). */
    timeAt(S) {
      const c = Math.floor((S - 1e-9) / this.P), sp = S - c * this.P;
      let l = this.legs[this.legs.length - 1];
      for (let i = 0; i < this.legs.length; i++) if (sp <= this.legs[i].S1 + 1e-9) { l = this.legs[i]; break; }
      return c * this.T + l.tStart + Math.max(0, sp - l.S0) / this.v;
    }

    // -- the path --
    _index(s) { // largest i with cum[i] <= s, for s in [0, P)
      let lo = 0, hi = this.n;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
      return lo;
    }

    _tangent(i) {
      const n = this.n, a = (i + n - 1) % n, b = (i + 1) % n;
      const dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    }

    /** [x, y, z, tx, tz] at coordinate s (any), `lat` metres to the side. */
    place(s, lat) {
      const P = this.P, sm = ((s % P) + P) % P, i = this._index(sm), n = this.n, j = (i + 1) % n;
      const seg = this.cum[i + 1] - this.cum[i] || 1, f = (sm - this.cum[i]) / seg;
      const t = this._tangent(f < 0.5 ? i : j);
      const room = Math.max(0.3, Math.min(this.ch[i], this.ch[j]) - 0.4);
      const k = this.maxLat > room ? room / this.maxLat : 1;
      const x = this.x[i] + (this.x[j] - this.x[i]) * f - t[1] * lat * k;
      const z = this.z[i] + (this.z[j] - this.z[i]) * f + t[0] * lat * k;
      return [x, this.y[i] + (this.y[j] - this.y[i]) * f, z, t[0], t[1]];
    }

    /** The coordinate at which a soldier at `s` should end his next straight segment: the next bend, or 6 m on. */
    nextBreak(s) {
      const P = this.P, c = Math.floor(s / P), sm = s - c * P, i = this._index(sm);
      let j = i + 1;
      const t0 = this._tangent(j % this.n);
      while (j < this.n && this.cum[j + 1] - sm < 6) {
        const t = this._tangent((j + 1) % this.n);
        if (t0[0] * t[0] + t0[1] * t[1] < 0.97) break;
        j++;
      }
      return c * P + this.cum[Math.min(j, this.n)];
    }

    head(u) { const p = this.place(this.S(u), 0); return [p[0], p[2]]; }
  }

  /** One soldier of a troop. */
  class Marcher {
    constructor(troop, member, seed) {
      this.troop = troop;
      this.m = member;
      const rand = rng(seed);
      const praetorian = troop.kind === 'praetorian', tunic = praetorian ? 4 : (rand() < 0.5 ? 1 : 3);
      this.look = [tunic, praetorian || member.role === 3 ? 4 : 9, rand() < 0.6 ? 1 : rand() < 0.5 ? 0 : 2, 0.97 + rand() * 0.08];
      this.misc = [rand() * 6.2832, 0, 0, member.role];
      this.dress = Rome.wardrobe.soldier(troop.kind, member.role, rand());
      if (member.role === 3 && Rome.speech) this.voice = Rome.speech.officer(troop);
    }

    start(now) { return this.next(now); }

    /** His place at coordinate `s` of the path, on the floor there: beside the middle of the street, or round a monument, it is not as high as the street. */
    _stand(s) {
      const p = this.troop.place(s, this.m.lat);
      p[1] = Rome.crowdgen.floorAt(p[0], p[2], p[1]);
      return p;
    }

    next(t) {
      const T = this.troop, m = this.m, off = T.offset;
      const u = t + off;
      const halt = T.haltEnd(u);
      if (halt !== null) {
        const p = this._stand(T.S(u) - m.back);
        return { seg: [p[0], p[1], p[2], t, p[0] + p[3], p[1], p[2] + p[4], 0], at: halt - off + 0.01 };
      }
      const S = T.S(u), s0 = S - m.back;
      const stop = T.legEnd(u);
      let target = Math.min(T.nextBreak(s0 + 0.01) + m.back, stop);
      if (target - S < 0.2) target = Math.min(S + 0.5, stop);
      const a = this._stand(s0), way = Rome.crowdgen.onFloor(a, [T.place(target - m.back, m.lat)]);
      if (way.length > 1) { // the floor rises or falls on the way: only as far as that
        const e = way[way.length - 1], q = way[0];
        target = S + (target - S) * Math.min(1, Math.hypot(q[0] - a[0], q[2] - a[2]) / (Math.hypot(e[0] - a[0], e[2] - a[2]) || 1));
      }
      const t1 = Math.max(t + 0.15, T.timeAt(target) - off), b = this._stand(target - m.back);
      return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], t1 - t], at: t1 };
    }
  }

  // ---- building and keeping the troops --------------------------------------------------------------------------

  function anchorsOf(plan, nodes) {
    const out = [];
    for (const a of ANCHORS) {
      const rec = plan.records(a.from).find((r) => a.re.test(r.name || ''));
      if (!rec) continue;
      const p = a.from === 'landmarks' ? rec.position : Rome.geom.centroid(rec.polygon);
      if (!Rome.schema.isPoint(p)) continue;
      const node = nearestNode(nodes, p[0], p[1]);
      if (node) out.push({ name: rec.name, kind: a.kind, node });
    }
    for (const g of plan.records('gates')) {
      if (!Rome.schema.isPoint(g.position)) continue;
      const node = nearestNode(nodes, g.position[0], g.position[1]);
      if (node) out.push({ name: g.name, kind: 'gate', node });
    }
    return out;
  }

  /** The troops of a plan, worked out once and kept on the plan. */
  function build(plan, terrain) {
    if (plan._troops && plan._troops.roads === plan.roads) return plan._troops.list;
    const list = [], old = new Set(plan._troops ? plan._troops.list : []);
    plan._troops = { roads: plan.roads, list };
    if (old.size) all.splice(0, all.length, ...all.filter((T) => !old.has(T))); // of the network before this one; those of the camps stay
    // Under an arch the street itself keeps clear of the piers (plan/roadnet.js `passages`): bending round it led into them.
    const blocked = Rome.crowdgen.prepare(plan, terrain).blocked, arches = Rome.geom.passages(plan.records('landmarks')).map((l) => l.position);
    clearFn = (x, z) => blocked(x, z) && !arches.some((p) => Math.hypot(p[0] - x, p[1] - z) < ARCH);
    if (!plan.roads || !plan.roads.nodes) return list;
    // Only the largest connected part of the street network: the plan's streets are not all joined up yet,
    // and a troop cannot march between two parts that have no street between them.
    const seen = new Set();
    let main = [];
    for (const n0 of plan.roads.nodes) {
      if (seen.has(n0) || !n0.ends || !n0.ends.length) continue;
      const part = [n0], stack = [n0];
      seen.add(n0);
      while (stack.length) {
        const n = stack.pop();
        for (const e of n.ends) {
          const m = e.end === 0 ? e.edge.to : e.edge.from;
          if (m && !seen.has(m)) { seen.add(m); part.push(m); stack.push(m); }
        }
      }
      if (part.length > main.length) main = part;
    }
    const anchors = anchorsOf(plan, main);
    const core = anchors.filter((a) => a.kind !== 'gate');
    const gates = anchors.filter((a) => a.kind === 'gate');
    if (core.length < 3) return list;
    const rand = rng(Rome.crowdgen.hash('troops'));
    const camp = core.find((a) => a.kind === 'camp');
    const cache = new Map();
    const path = (a, b) => {
      const key = a.node.x + ',' + a.node.z + ',' + b.node.x + ',' + b.node.z;
      if (!cache.has(key)) cache.set(key, a.node === b.node ? null : route(a.node, b.node));
      return cache.get(key);
    };
    for (let k = 0, tries = 0; list.length < settings.count && tries < settings.count * 12; tries++) {
      const praetorian = k % 2 === 0;
      const pool = core.concat(rand() < 0.5 ? gates : []);
      const stops = [];
      // two troops (the 2nd and 4th) always call at the Colosseum, so that the player meets soldiers there
      const arena = core.find((x) => x.kind === 'colosseum');
      if (arena && (list.length === 1 || list.length === 3)) stops.push(arena);
      else if (praetorian && camp && rand() < 0.7) stops.push(camp);
      while (stops.length < 3 + Math.floor(rand() * 2)) {
        const a = pool[Math.floor(rand() * pool.length)];
        if (!stops.includes(a)) stops.push(a);
      }
      const legs = [];
      let ok = true;
      for (let i = 0; i < stops.length && ok; i++) {
        const r = path(stops[i], stops[(i + 1) % stops.length]);
        if (!r || !r.length) ok = false; else legs.push(r);
      }
      if (!ok) continue;
      const troop = new Troop(list.length, praetorian ? 'praetorian' : 'cohort', legs, Rome.crowdgen.hash('troop' + list.length), terrain);
      troop.stops = stops.map((a) => a.name); // in marching order; the loop closes back to the first
      list.push(troop);
      k++;
    }
    // on the open roads: a column marches out along a road to its far end and back (the road's far end is its halt)
    if (Rome.carts && Rome.carts.builtUp && Rome.carts.outskirtsRoutes) {
      const routes = Rome.carts.outskirtsRoutes(plan, Rome.carts.builtUp(plan));
      for (let i = 0; i < routes.length && i < settings.outskirts; i++) {
        const fwd = routes[i].steps, back = fwd.slice().reverse().map((s) => ({ edge: s.edge, forward: !s.forward }));
        const troop = new Troop(list.length, i % 2 ? 'cohort' : 'praetorian', [fwd, back], Rome.crowdgen.hash('troop-out' + i), terrain,
          null, { width: settings.outskirtsWidth, ranks: settings.outskirtsRanks });
        troop.stops = [routes[i].name || 'city edge', 'road end'];
        list.push(troop);
      }
    }
    return list;
  }

  /** Puts troops near the camera into the crowd and takes the ones left behind out. Called by CrowdSystem. */
  function scan(plan, terrain, crowd, cam, now, reach) {
    const k = reach || 1;
    const h = Math.max(0, cam.y - terrain.heightAt(cam.x, cam.z));
    for (const T of build(plan, terrain)) {
      const key = 'troop:' + T.id, p = T.head(now + T.offset);
      const d = plan.built(p[0], p[1]) ? Math.hypot(p[0] - cam.x, p[1] - cam.z, h) : Infinity; // none march outside a map limit
      const has = crowd.has(key);
      if (!has && d <= settings.radius * k) {
        crowd.reserve(key);
        T.members.forEach((m, i) => crowd.add(key, new Marcher(T, m, Rome.crowdgen.hash(key + i)), now));
      } else if (has && d > (settings.radius + settings.keep) * k + T.length) {
        crowd.dropChunk(key);
      }
    }
  }

  /** True if a column is at, or about to be at, (x, z) at time `t`: used by civilians to wait for it to pass. */
  function blocked(x, z, t) {
    const Y2 = settings.yield * settings.yield;
    for (const T of all) {
      const u = t + T.offset;
      if (T.haltEnd(u) !== null) { // halted: the whole column stands where it is
        // fall through: still a column in the way
      }
      const S = T.S(u), h = T.place(S, 0);
      if (Math.hypot(h[0] - x, h[2] - z) > T.length + T.maxLat + settings.yield + 2) continue;
      for (let back = 0; back <= T.length + 1; back += 2.5) {
        const p = T.place(S - back, 0), tx = p[3], tz = p[4], dx = x - p[0], dz = z - p[2];
        if (dx * dx + dz * dz <= Y2 + T.maxLat * T.maxLat) {
          const lat = dx * -tz + dz * tx; // sideways from the column's axis
          if (Math.abs(lat) <= T.maxLat + settings.yield) return true;
        }
      }
    }
    return false;
  }

  /**
   * The columns with somebody within `reach` m of (x, z), for the sound of them: { of, kind, men: how many, moves: whether they march, v: m/s,
   * at: the place of the nearest part of the column }. Those of a procession and of a camp are among them.
   */
  function heard(x, z, reach, now) {
    const out = [];
    for (const T of all) {
      const u = now + T.offset, S = T.S(u), h = T.place(S, 0);
      if (Math.hypot(h[0] - x, h[2] - z) > T.length + reach) continue;
      let at = null, best = reach;
      for (let back = 0; back <= T.length; back += 1) {
        const p = T.place(S - back, 0), d = Math.hypot(p[0] - x, p[2] - z);
        if (d < best) { best = d; at = p; }
      }
      if (at) out.push({ of: T, kind: T.kind, men: T.members.length, moves: T.haltEnd(u) === null, v: T.v, at: at.slice(0, 3) });
    }
    return out;
  }

  /** Takes a column out of the way of the people: one that a procession made (world/processions.js), when it is over. */
  function forget(T) { const i = all.indexOf(T); if (i >= 0) all.splice(i, 1); }

  Rome.troops = { build, scan, heard, forget, settings, Troop, Marcher, blocked, route, nearestNode, goRound, built: () => clearFn };

})(window.Rome);
