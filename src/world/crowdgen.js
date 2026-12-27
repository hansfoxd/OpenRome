/**
 * Crowd generation: who walks where. Pure data, no three.js. For a chunk of the plan it
 * makes people ("persons": a look and a planner) from the street network (plan/roadnet.js) and the density of
 * the region they stand in (plan/regions.js). Nothing is stored and nothing is placed by hand: the seed is the
 * chunk key, so a chunk always has the same crowd. Every person is grade D and has no name.
 *
 * A person has `start(now)` -> { seg, at } and `next(t)` -> { seg, at }, where `seg` is [ax ay az t0 bx by bz dur]
 * (see render/crowd.js) and `at` the time to ask again. The behaviour is one rule set, kept small:
 * walk a few samples along the street on the footway (the lane follows the direction of travel, so opposite flows
 * pass each other), at the end of a street take another one out of the junction, now and then stop for a while.
 * By the hour some of them have somewhere to go (`purpose`, world/rhythm.js) and take the streets that lead there.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** People per 100 m of street, by the density of the region. A multiplier of 1 is the baseline. */
    perHundredMetres: { high: 16, medium: 7, low: 2 },
    /** Multiplier by road kind (default 1). */
    kind: { footpath: 0.35, angiportus: 0.7, via_publica: 1.4, via_monumentalis: 1.6, glareata: 0.5, terrena: 0.4, vicinalis: 0.3 },
    multiplier: 1,
    /** Share of the street walkers kept on a street in open country (beyond the built-up edge, world/carts.js): the road is for carts and columns there. */
    openCountry: 0.1,
    walkSpeed: [1.0, 1.55],
    /** Chance at each waypoint of stopping, and for how long (s). */
    stopChance: 0.14,
    stopTime: [4, 15],
    /** Share of people who are children, and women. What they wear is in world/wardrobe.js. */
    child: 0.06,
    woman: 0.22,
    /**
     * Germanic people: the share of the men anywhere (`share`), within `radius` m of a camp of the emperor's horse guard (`near`), and
     * falling off to the first at `fade` m. Of the women as many times fewer. One who comes along with another is Germanic too
     * by the chance `comrade`. `trooper`: the chance that one far from the camps is a trooper off duty and not in the clothes of the place.
     */
    germans: { share: 0.04, near: 0.5, radius: 500, fade: 1300, women: 0.5, comrade: 0.4, trooper: 0.3 },
    /**
     * Speakers of Greek, who look like everybody else: the share of the grown people anywhere (`share`), at the docks, the river port and
     * across the Tiber (`near`), and of some sorts of people (`sorts`, world/wardrobe.js). One who comes along with another speaks it too
     * by the chance `comrade`. Nobody counted them in Rome: all of these are estimates.
     */
    greeks: { share: 0.07, near: 0.18, sorts: { scholar: 0.8, easterner: 0.5, 'priest of Isis': 0.5, merchant: 0.2, 'house slave': 0.2 }, comrade: 0.7 },
    /** Share of the grown people without a load who carry a lantern when they are out after dark. */
    lantern: 0.55,
    /** People per 1000 m2 of free ground in a paved square, by density; chance a street walker turns into a square at a portal. */
    perThousandSquareMetres: { high: 8, medium: 3.5, low: 1 },
    enterChance: 0.3,
    /** Chance a street walker at the end of a street that ends at a stair climbs it. */
    stairChance: 0.6,
    plazaStopChance: 0.18,
    plazaStand: [8, 30],
  };

  const HORSE_GUARD = /equitum singularium/i; // the name of their camp
  const SKIN = [0.35, 0.45, 0.2]; // light, mid, dark
  const HAIR = [[0, 0.62], [4, 0.27], [1, 0.07], [2, 0.04]]; // dark, brown, fair, red (render/crowd.js HAIR)
  const GREY = 3;

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(table, r) {
    let total = 0;
    for (const [, w] of table) total += w;
    let x = r * total;
    for (const [v, w] of table) { x -= w; if (x <= 0) return v; }
    return table[table.length - 1][0];
  }

  /**
   * The look of one person met at `place` (world/wardrobe.js MIX): { look: [tunic, cloak, skin, scale], misc: [phase, load, toga, long], dress, sort,
   * rank, lantern }. `rank` (0 to 1) says how early they go home at night (render/crowd.js settings.out); children go first.
   */
  function appearance(rand, place) {
    const r = rand(), child = r < settings.child, woman = !child && r < settings.child + settings.woman;
    const o = Rome.wardrobe.somebody(place, child ? 'children' : woman ? 'women' : 'men', rand);
    const skin = pick((o.skin || SKIN).map((w, i) => [i, w]), rand()), hair = o.old ? GREY : skin === 2 ? 0 : pick(HAIR, rand());
    const size = child ? [0.58, 0.74] : o.size || (woman ? [0.89, 0.98] : [0.94, 1.06]);
    const phase = rand() * 6.2832;
    // drawn from the phase, so nobody else's looks change
    const rank = (phase * 1571.3) % 1;
    return {
      look: [o.look[0], o.look[1], skin + 3 * hair, size[0] + rand() * (size[1] - size[0])], misc: [phase, o.load ? 1 : 0, o.toga ? 1 : 0, woman ? 1 : 0], dress: o.dress, sort: o.sort,
      rank: child ? 0.4 + 0.6 * rank : rank, lantern: !child && !o.load && (phase * 733.7) % 1 < settings.lantern,
    };
  }

  const COVERED = /cap|hat|hood|turban|helmet|shaved|bald/;

  /**
   * Turns somebody into one from the Germanic north: light skin, mostly fair or red hair, a little taller, and a language of
   * their own (`tongue`, world/speech.js LANGUAGES). `r` from 0 to 1 picks which. A man is by the chance `trooper` one of the
   * emperor's horse guard off duty: some wear the trousers of home, the others the tunic and broad belt of the army. Else
   * they keep the clothes they have, as slaves, porters, traders and freedmen of the city; so does one who is `armed`.
   */
  function northerner(a, r, armed, trooper) {
    const hair = Math.floor(a.look[2] / 3) === GREY ? GREY : r < 0.5 ? 1 : r < 0.75 ? 2 : 0;
    a.tongue = 'Germanic';
    a.look[2] = 3 * hair;
    if (a.misc[3] === 1) { a.look[3] *= 1.04; return a; }
    a.look[3] = 1.02 + 0.08 * ((r * 7.3) % 1);
    if (armed) return a;
    if (a.misc[1] || (r * 31.7) % 1 >= trooper) {
      const heads = Rome.schema.CLOTHES.HEADS;
      if (a.dress && (r * 5.1) % 1 < 0.5 && !COVERED.test(heads[a.dress[1]])) a.dress = [a.dress[0], heads.indexOf('long hair and moustache'), a.dress[2], a.dress[3]];
      return a;
    }
    const o = Rome.wardrobe.outfit((r * 13.7) % 1 < 0.45 ? 'northerner' : 'soldier off duty', rng(Math.floor(r * 1e6)));
    a.look[0] = o.look[0]; a.look[1] = o.look[1];
    a.dress = o.dress; a.sort = o.sort;
    return a;
  }

  /**
   * Makes the grown person `a` at (x, z) Germanic, or leaves them as they are: everywhere a few, more the nearer the camps of the
   * horse guard, `guards` ([x, z] each). `comrade`: the chance if they come along with one who is.
   */
  function perhapsGermanic(guards, a, x, z, comrade) {
    const G = settings.germans, home = a.sort === 'northerner', r = (a.misc[0] * 911.7) % 1; // from the phase, so nobody else's looks change
    if (a.look[3] < 0.75 || a.misc[2] > 0 || a.sort === 'easterner' || a.sort === 'priest of Isis') return a;
    let near = 0;
    for (const g of guards) near = Math.max(near, Math.min(1, (G.fade - Math.hypot(g[0] - x, g[1] - z)) / (G.fade - G.radius)));
    near *= near;
    const share = Math.max((G.share + (G.near - G.share) * near) * (a.misc[3] === 1 ? G.women : 1), comrade || 0);
    if (!home && r >= share) return a;
    return northerner(a, home ? r : r / share, false, home ? 0 : G.trooper + (1 - G.trooper) * near);
  }

  const MORE_GREEK = /^docks\/|\/(port|across)$/; // the places (world/wardrobe.js placeOf) where more people speak Greek

  /**
   * Makes the grown person `a`, met at `place`, a speaker of Greek, or leaves them as they are. Nothing else about them changes: it was
   * the language of the eastern half of the empire, and of many of the city's slaves, freedmen, traders, doctors and teachers.
   * `comrade`: the chance if they come along with one who speaks it.
   */
  function perhapsGreek(a, place, comrade) {
    const G = settings.greeks, r = (a.misc[0] * 577.3) % 1; // from the phase, as above
    if (a.tongue || a.look[3] < 0.75 || a.misc[2] > 0 || a.sort === 'soldier off duty') return a;
    if (r < Math.max(G.sorts[a.sort] || (MORE_GREEK.test(place) ? G.near : G.share), comrade || 0)) a.tongue = 'Greek';
    return a;
  }

  /**
   * Gives the grown person `a`, met at `place` (x, z), a language of their own, or leaves them with Latin. `friend`: the language of
   * the one they come along with ('' for Latin, or for nobody), which they share by the chance `comrade` of its settings, or
   * surely (`sure`).
   */
  function perhapsForeign(guards, a, place, x, z, friend, sure) {
    perhapsGermanic(guards, a, x, z, friend === 'Germanic' ? (sure ? 1 : settings.germans.comrade) : 0);
    return perhapsGreek(a, place, friend === 'Greek' ? (sure ? 1 : settings.greeks.comrade) : 0);
  }

  /** The look of a passer-by at (x, z); `friend`: whom they come along with, if that one has a language of their own. */
  function passerBy(ctx, rand, place, x, z, friend) {
    return perhapsForeign(ctx.guards, appearance(rand, place), place, x, z, friend ? friend.tongue : '');
  }

  /** Height a person stands at `lane` metres off the axis of `edge` at sample `i`: the paving as it is drawn, with the raised footway. */
  function levelAt(terrain, edge, i, lane) {
    const s = edge.samples[i];
    return Rome.roads.heights(edge, terrain)[i] + (s.foot > 0 && Math.abs(lane) > s.carriage ? 0.2 : 0);
  }

  // ---- ways ------------------------------------------------------------------------------------------------
  // Near the camera, where the solids are loaded, `footing` (world/footing.js, set by CrowdSystem) says how high the
  // floor is and what stands in the way. Elsewhere the drawn height of the street and the claims have to do.

  let footing = null, vehicles = null; // and the carts near the camera (render/vehicles.js)
  const CART_WAIT = 10; // s somebody waits at most to cross in front of a cart
  const PIECE = 0.5;   // m between the points at which the floor under a way is measured
  const RISE = 0.05;   // m a straight stretch may leave the floor
  const ASIDE = 0.25;  // m it may cut a bend
  const KERB = [0.1, 0.45], STEP_LOW = 0.24, STEP_HIGH = 0.16; // m: how high a single step is, and how far before it on its low side and past it on its high side a foot is lifted
  const LANES = [0.5, 0, -0.5, -1, 1.6]; // other places across the street, in lanes, for getting round something

  /** The floor at (x, z) near height `ref`, or `ref` where the solids are not loaded. */
  function floorAt(x, z, ref) {
    return footing && footing.known(x, z) ? footing.floor(x, z, ref) + 0.01 : ref;
  }

  /**
   * The step (a kerb) in the floor between u0 and u1 of the straight way a -> b of `len` m, where the floor is y0 and y1 high: the two
   * points between which a body is lifted over it, [[u, point], [u, point]]. So nobody wades into the edge. Null if it is not a single step.
   */
  function stepOver(a, b, len, u0, y0, u1, y1) {
    const rise = Math.abs(y1 - y0), up = y1 > y0;
    if (rise < KERB[0] || rise > KERB[1]) return null;
    const at = (u) => { const x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u; return [x, floorAt(x, z, a[1] + (b[1] - a[1]) * u), z]; };
    let lo = u0, hi = u1;
    while ((hi - lo) * len > 0.04) { const m = (lo + hi) / 2; if (Math.abs(at(m)[1] - y0) < rise / 2) lo = m; else hi = m; }
    const edge = (lo + hi) / 2, s = Math.max(0, edge - (up ? STEP_LOW : STEP_HIGH) / len), e = Math.min(1, edge + (up ? STEP_HIGH : STEP_LOW) / len), p = at(s), q = at(e);
    return Math.abs(p[1] - y0) < RISE && Math.abs(q[1] - y1) < RISE ? [[s, p], [e, q]] : null; // else it is a slope, or one step of a stair
  }

  /** The way `from` -> pts (points [x, y, z]) as straight stretches that keep to the floor: the points after `from`. */
  function onFloor(from, pts) {
    const all = [from];
    let a = from;
    for (const b of pts) {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(len / PIECE)), steps = [];
      let leg = [], u0 = 0, y0 = a[1]; // [part of the leg, point]; the floor at the point before
      for (let i = 1; i <= n; i++) {
        const u = i / n, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u, y = floorAt(x, z, a[1] + (b[1] - a[1]) * u);
        leg.push([u, [x, y, z]]);
        const step = footing && stepOver(a, b, len, u0, y0, u, y), last = steps[steps.length - 1];
        if (step && (!last || step[0][0] >= last[1][0])) steps.push(step);
        u0 = u; y0 = y;
      }
      if (steps.length) leg = leg.filter(([u]) => u === 1 || !steps.some(([p, q]) => u >= p[0] && u <= q[0])).concat(...steps.map((st) => st.filter(([u]) => u > 0 && u < 1))).sort((p, q) => p[0] - q[0]);
      for (const [, p] of leg) all.push(p);
      a = b;
    }
    const out = [], split = (i, j) => { // Douglas and Peucker
      const p = all[i], q = all[j], dx = q[0] - p[0], dz = q[2] - p[2], l2 = dx * dx + dz * dz || 1;
      let worst = 1, at = -1;
      for (let k = i + 1; k < j; k++) {
        const m = all[k], u = Math.max(0, Math.min(1, ((m[0] - p[0]) * dx + (m[2] - p[2]) * dz) / l2));
        const off = Math.max(Math.hypot(m[0] - p[0] - dx * u, m[2] - p[2] - dz * u) / ASIDE, Math.abs(m[1] - p[1] - (q[1] - p[1]) * u) / RISE);
        if (off > worst) { worst = off; at = k; }
      }
      if (at < 0) out.push(q); else { split(i, at); split(at, j); }
    };
    split(0, all.length - 1);
    return out;
  }

  // ---- squares ---------------------------------------------------------------------------------------------
  // A paved square (footprint of type `plaza`, world/squares.js) is a zone people wander over. Where they may
  // stand is read from the resolved ground (world/surfaces.js `claimsOf`): the square or a street on top, and
  // nothing built above it, so monuments, temple platforms, buildings and walls keep people off by themselves.
  // Statues are kept 1.3 m clear. A street sample within 7 m of a square, with free ground between, is a "portal":
  // street walkers may turn into the square there and square walkers may leave by it.

  const CLEAR = [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]];
  const DECK_CLEAR = 0.5; // m kept clear round the blocked rectangles of a deck
  const STAIR_PACE = 0.75; // walking speed on steps, as a share of the flat pace
  const STAIR_REACH = 9;  // m from a stair's foot to the nearest street sample for a street to count as its road

  function contextOf(plan, terrain) {
    const cached = plan._crowdCtx;
    if (cached && cached.key === plan.squareRings && cached.roads === plan.roads && cached.terrain === terrain) return cached;
    const isPoint = Rome.schema.isPoint;
    const claims = Rome.surfaces.claimsOf(plan);
    const ok = (x, z) => { const l = claims.layerAt(x, z); return l === 'square' || l === 'street'; };
    const ctx = { key: plan.squareRings, roads: plan.roads, plan, terrain, zones: [], byEdge: new Map() };
    // something built stands here (a monument, a statue base, a wall; not the way through a gate): the ground is claimed above the street
    ctx.blocked = (x, z) => { const l = claims.layerAt(x, z); return (l === 'building' || l === 'structure') && !plan.inGateway(x, z); };
    const statues = plan.records('statues').filter((s) => isPoint(s.position)).map((s) => s.position);
    const monuments = plan.records('landmarks').filter((l) => isPoint(l.position)).map((l) => l.position);
    for (const rec of plan.records('footprints')) {
      if (!Rome.surfaces.isSquare(rec) || rec.drill || !Array.isArray(rec.polygon) || rec.polygon.length < 3 || !plan.builtRecord(rec)) continue; // soldiers have a drill ground to themselves (world/drill.js)
      const ring = Rome.surfaces.squareRing(plan, rec);
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (const p of ring) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
      let level = rec.level;
      if (!Number.isFinite(level)) { level = -Infinity; for (const p of ring) level = Math.max(level, terrain.heightAt(p[0], p[1])); }
      const near = (list, m) => list.filter((p) => p[0] >= x0 - m && p[0] <= x1 + m && p[1] >= z0 - m && p[1] <= z1 + m);
      const solid = near(statues, 2);
      const zone = {
        rec, ring, box: [x0, z0, x1, z1], y: level + 0.03, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2,
        attractors: near(statues, 0).concat(near(monuments, 12)).map((p) => ({ x: p[0], z: p[1] })),
        portals: [],
        inside: (x, z) => Rome.geom.pointInRing(x, z, ring),
        free: (x, z) => {
          if (!ok(x, z)) return false;
          for (const o of CLEAR) if (!ok(x + o[0], z + o[1])) return false;
          for (const s of solid) if (Math.abs(s[0] - x) < 1.3 && Math.abs(s[1] - z) < 1.3) return false;
          return true;
        },
      };
      ctx.zones.push(zone);
    }
    // decks: raised terraces with their own walkable ring (landmark `walk`, e.g. the Claudium platform)
    for (const lm of plan.records('landmarks')) {
      if (!lm.walk || !Array.isArray(lm.walk.decks) || !plan.builtRecord(lm)) continue;
      lm.walk.decks.forEach((d, n) => {
        if (!Array.isArray(d.ring) || d.ring.length < 3 || !Number.isFinite(d.level)) return;
        const ring = d.ring;
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        for (const p of ring) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
        const askew = (d.blocked || []).filter((r) => Array.isArray(r[0])); // outlines: the deck was turned in the builder
        const blocked = (d.blocked || []).filter((r) => !Array.isArray(r[0])).map((r) => [r[0] - DECK_CLEAR, r[1] - DECK_CLEAR, r[2] + DECK_CLEAR, r[3] + DECK_CLEAR]);
        const inside = (x, z) => Rome.geom.pointInRing(x, z, ring);
        ctx.zones.push({
          rec: { id: lm.id + '-deck' + n }, ring, box: [x0, z0, x1, z1], y: d.level, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2,
          attractors: (d.looks || []).map((p) => ({ x: p[0], z: p[1] })),
          portals: [], deck: d,
          inside,
          free: (x, z) => {
            if (!inside(x, z)) return false;
            for (const r of blocked) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return false;
            for (const r of askew) if (Rome.geom.pointInRing(x, z, r) || Rome.outlines.nearest(r, [x, z]).d < DECK_CLEAR) return false;
            return true;
          },
        });
      });
    }
    // portals
    const roads = plan.roads;
    if (roads) for (const edge of roads.edges) {
      const S = edge.samples;
      if (!S || S.length < 4) continue;
      for (const zone of ctx.zones) {
        if (zone.deck) continue; // decks are reached by their stairs only (below)
        const b = zone.box, m = 10;
        for (let i = 1; i < S.length - 1; i += 2) {
          const s = S[i];
          if (s.x < b[0] - m || s.x > b[2] + m || s.z < b[1] - m || s.z > b[3] + m) continue;
          let found = null;
          for (const d of [3.5, 7]) {
            for (let k = 0; k < 8 && !found; k++) {
              const a = (k / 8) * Math.PI * 2, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
              if (zone.inside(x, z) && zone.free(x, z)) found = [x, z];
            }
            if (found) break;
          }
          if (!found) continue;
          const portal = { zone, edge, idx: i, tx: found[0], tz: found[1] };
          zone.portals.push(portal);
          let list = ctx.byEdge.get(edge);
          if (!list) ctx.byEdge.set(edge, (list = []));
          list.push(portal);
        }
      }
    }
    // stairs: a street that ends within 9 m of the foot of a deck's stair gets a portal there (the sample nearest the foot)
    if (roads) for (const zone of ctx.zones) {
      if (!zone.deck) continue;
      for (const path of zone.deck.stairs || []) {
        if (!Array.isArray(path) || path.length < 2) continue;
        const foot = path[path.length - 1];
        for (const edge of roads.edges) {
          const S = edge.samples;
          if (!S || S.length < 4) continue;
          let best = -1, bd = STAIR_REACH;
          for (let i = 0; i < S.length; i++) {
            const d = Math.hypot(S[i].x - foot[0], S[i].z - foot[1]);
            if (d < bd) { bd = d; best = i; }
          }
          if (best < 0) continue;
          const portal = { zone, edge, idx: best, stair: path };
          zone.portals.push(portal);
          let list = ctx.byEdge.get(edge);
          if (!list) ctx.byEdge.set(edge, (list = []));
          list.push(portal);
        }
      }
    }
    ctx.guards = plan.records('landmarks').filter((r) => HORSE_GUARD.test(r.name || '') && r.position).map((r) => r.position);
    plan._crowdCtx = ctx;
    return ctx;
  }

  /** True if every 1.2 m of the straight line a to b ([x, z]) is free ground of `zone`. */
  function clear(zone, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.ceil(Math.hypot(dx, dz) / 1.2);
    for (let i = 1; i <= n; i++) if (!zone.free(a[0] + (dx * i) / n, a[1] + (dz * i) / n)) return false;
    return true;
  }

  // ---- people ----------------------------------------------------------------------------------------------

  class Walker {
    /** `init` is { edge, idx, dir } (a street) or { zone, x, z } (a square). */
    constructor(ctx, seed, look, init) {
      this.ctx = ctx;
      this.terrain = ctx.terrain;
      this.rand = rng(seed);
      this.look = look.look;
      this.misc = look.misc;
      this.dress = look.dress;
      this.tongue = look.tongue || ''; // the language of their own, if it is not Latin
      this.speed = settings.walkSpeed[0] + this.rand() * (settings.walkSpeed[1] - settings.walkSpeed[0]);
      if (look.look[3] < 0.7) this.speed *= 0.8;
      this.rank = look.rank; // when they are out, and whether they carry a light (render/crowd.js); a soldier has neither
      this.lantern = !!look.lantern;
      this.atEnd = false;
      this.stopped = true;
      this.arrivedAt = null;
      this.pendingStreet = null;
      this.errand = null; // { place, hold, until }: what they turned aside for (world/errands.js)
      this.within = false; // on their way into a room, in it or on their way out: they keep to the way they were given
      this.room = ''; // the kind of room they sit in: 'latrine'
      this.inside = false; // in a building where they are not seen
      this.purpose = ''; // where they are going at this hour (world/rhythm.js): 'patrons', 'baths', or '' for nowhere
      this.baulked = 0; // how often something stood across their way there
      this.rested = 0;
      this.chat = null; // the place of whom they talk to (world/streettalk.js)
      this.queue = []; // [x, y, z, share of the pace] points still to walk before the next decision
      if (init.zone) {
        this.mode = 'zone';
        this.zone = init.zone;
        this.heading = this.rand() * Math.PI * 2;
        this.speed *= 0.85;
        this.pos = [init.x, this.terrainY(init.x, init.z), init.z];
      } else {
        this.mode = 'street';
        this.edge = init.edge;
        this.idx = init.idx;
        this.dir = init.dir;
        this.pos = this._at(this.edge, this.idx, this.dir);
      }
    }

    /** [x, y, z] of sample `i` of `edge`, in the lane for travelling in direction `dir`, or `share` of a lane out from the axis. */
    _at(edge, i, dir, share) {
      const s = edge.samples[i];
      let lane = s.foot > 0 ? s.half - s.foot * 0.5 : Math.min(0.9, s.half * 0.4);
      lane = Math.max(0.3, Math.min(lane, s.half - 0.3)) * dir;
      if (share !== undefined) lane = Math.max(0.35 - s.half, Math.min(s.half - 0.35, lane * share));
      const x = s.x + s.nx * lane, z = s.z + s.nz * lane;
      return [x, floorAt(x, z, levelAt(this.terrain, edge, i, lane)), z];
    }

    start(now) {
      this._settle();
      return this._stand(now, this.rand() * 6);
    }

    /** True if something stands where they are. On a stairway the steps themselves come up to the knee all round, so there it is not asked. */
    _held() {
      return !!footing && !this._climbs() && !(this.zone && this.zone.deck) && footing.blocked(this.pos[0], this.pos[2], this.pos[1]);
    }

    _climbs() {
      return this.mode === 'street' && !!(Rome.roads.KINDS[this.edge.kind] || {}).stairs;
    }

    /** Out of whatever they stand in, to the nearest free spot: for when it was built, or loaded, over them. */
    _settle() {
      const p = this.pos;
      if (!footing || !footing.known(p[0], p[2])) return;
      p[1] = this.mode === 'zone' ? this.terrainY(p[0], p[2]) : floorAt(p[0], p[2], p[1]);
      if (!this._held()) return;
      if (this.mode === 'street') {
        for (let k = 0; k < 24; k++) {
          const i = this.idx + (k & 1 ? -1 : 1) * ((k + 1) >> 1);
          if (i < 0 || i >= this.edge.samples.length) continue;
          for (const share of [1, ...LANES]) {
            const q = this._at(this.edge, i, this.dir, share);
            if (footing.blocked(q[0], q[2], q[1])) continue;
            this.pos = q;
            this.idx = i;
            return;
          }
        }
        return;
      }
      for (let d = 0.6; d < 9; d += 0.6) for (let k = 0; k < 8; k++) {
        const x = p[0] + Math.cos(k * 0.785) * d, z = p[2] + Math.sin(k * 0.785) * d;
        if (!this.zone.free(x, z)) continue;
        const y = this.terrainY(x, z);
        if (footing.blocked(x, z, y)) continue;
        this.pos = [x, y, z];
        return;
      }
    }

    /**
     * The solids round them changed at time `t` while they walk `seg`: if their way still holds, null; else, from where
     * they are, the next stretch, as `next`.
     */
    recheck(t, seg) {
      if ((this.zone && this.zone.deck) || this._climbs() || this.within) return null;
      const u = seg[7] > 0 ? Math.min(1, Math.max(0, (t - seg[3]) / seg[7])) : 0, at = [0, 1, 2].map((i) => seg[i] + (seg[i + 4] - seg[i]) * u);
      const way = [at].concat(seg[7] > 0 ? [seg.slice(4, 7)] : [], this.queue);
      if (!footing.blocked(at[0], at[2], at[1]) && way.every((p, i) => Math.abs(floorAt(p[0], p[2], p[1]) - p[1]) < 0.08 && (!i || footing.clear(way[i - 1], p)))) return null;
      this._halt(t, at);
      this._settle();
      return this.next(t);
    }

    /** Stops them at `at`, on their way to somewhere: they think again from there. */
    _halt(t, at) {
      this.pos = at;
      this.queue = [];
      this.pendingStreet = this.arrivedAt = null;
      this._leave(t);
      this.atEnd = false;
      if (this.mode === 'street') this._nearest(this.edge);
      this.stopped = true;
    }

    /** True if they can stop at `at` for a talk (world/streettalk.js): not on steps, and out of the way of the carts. */
    chatty(at) {
      if (this.within) return !!this.room;
      if (this._climbs() || this.pendingStreet || (this.zone && (this.zone.deck || !this.zone.free(at[0], at[2])))) return false;
      if (this.mode === 'zone') return true;
      let near = null, best = Infinity;
      for (const q of this.edge.samples) { const d = Math.hypot(q.x - at[0], q.z - at[2]); if (d < best) { best = d; near = q; } }
      return best > (near.foot > 0 ? near.half - near.foot : Math.min(0.9, near.half * 0.4) * 0.7);
    }

    /** `chat` (the place of whom they talk to) was set or cleared at time `t` while they are at `at`: their next stretch. */
    turn(t, at, moving) {
      if (moving && this.chat) this._halt(t, at);
      return this.next(t);
    }

    /** Sets `idx` to the sample of `edge` nearest to where they are; returns how far that is. */
    _nearest(edge) {
      const S = edge.samples, p = this.pos;
      let best = Infinity;
      for (let i = 0; i < S.length; i++) {
        const d = Math.hypot(S[i].x - p[0], S[i].z - p[2]);
        if (d < best) { best = d; this.idx = i; }
      }
      return best;
    }

    /** The streets or squares were edited: goes on in what lies there now. */
    _renew() {
      const ctx = contextOf(this.ctx.plan, this.terrain);
      if (ctx === this.ctx) return;
      this.ctx = ctx;
      if (this.pendingStreet && !ctx.roads.edges.includes(this.pendingStreet.edge)) { this.pendingStreet = null; this.queue = []; }
      if (this.mode === 'zone') { this.zone = ctx.zones.find((z) => z.rec.id === this.zone.rec.id) || this.zone; return; }
      if (ctx.roads.edges.includes(this.edge)) return;
      this.queue = [];
      this._leave(0);
      this.atEnd = false;
      let best = null, bd = Infinity;
      for (const e of ctx.roads.edges) {
        if (!e.samples || e.samples.length < 4) continue;
        const m = e.samples[e.samples.length >> 1];
        if (Math.hypot(m.x - this.pos[0], m.z - this.pos[2]) > e.len) continue;
        const d = this._nearest(e);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) return;
      this.edge = best;
      this._nearest(best);
    }

    /** Stands for `hold` s facing (fx, fz); with none given, along or across the street, or any way in a square. */
    _stand(t, hold, fx, fz) {
      const rand = this.rand, p = this.pos;
      if (fx === undefined) {
        if (this.mode === 'zone') {
          const a = rand() * Math.PI * 2;
          fx = Math.sin(a); fz = Math.cos(a);
        } else {
          const s = this.edge.samples[this.idx], r = rand();
          fx = r < 0.5 ? s.tx * this.dir : s.nx * (r < 0.75 ? 1 : -1);
          fz = r < 0.5 ? s.tz * this.dir : s.nz * (r < 0.75 ? 1 : -1);
        }
      }
      this.stopped = true;
      return { seg: [p[0], p[1], p[2], t, p[0] + fx, p[1], p[2] + fz, 0], at: t + hold };
    }

    /** Ground height at (x, z): a deck keeps its level; a square follows the ground (squares slope, one flat level floated people). */
    terrainY(x, z) {
      const z0 = this.zone;
      if (z0 && z0.deck) return z0.y;
      const h = this.terrain.heightAt(x, z) + (z0 ? 0.03 : 0);
      return footing && footing.known(x, z) ? floorAt(x, z, z0 && z0.ring && z0.inside(x, z) ? Math.max(z0.y, h) : h) : h; // a street in a square may lie higher
    }

    /** True if the straight line to (x, z) is free ground of `zone` with nothing standing on it. */
    _open(zone, x, z, y) {
      const a = this.pos;
      return clear(zone, [a[0], a[2]], [x, z]) && (!footing || zone.deck || footing.clear(a, [x, y === undefined ? this.terrainY(x, z) : y, z]));
    }

    /** Walks from where they are to (x, z) at height y, and then on along what is in the queue. */
    _go(t, x, z, y, slow) {
      return this._walk(t, [[x, y === undefined ? this.terrainY(x, z) : y, z]], slow);
    }

    /** Walks from where they are by the points `pts` ([x, y, z]), on the floor. */
    _walk(t, pts, slow) {
      const a = this.pos, b = pts[pts.length - 1], way = this.zone && this.zone.deck ? pts : onFloor(a, pts);
      // a troop column is coming through: wait where we are, then go
      const wait = !this.queue.length && Rome.troops && Rome.troops.blocked && (Rome.troops.blocked(b[0], b[2], t + 2) || Rome.troops.blocked(a[0], a[2], t + 1));
      const cart = !wait && !this.queue.length && vehicles ? vehicles.wait([a, ...way], this.speed * (slow || 1), t, CART_WAIT) : 0;
      this.queue.unshift(...way.map((p) => [p[0], p[1], p[2], slow || 1]));
      return wait ? this._stand(t, 3 + this.rand() * 4) : cart ? this._stand(t, cart) : this._stretch(t);
    }

    /** The next straight stretch of the queue. */
    _stretch(t) {
      const a = this.pos, b = this.queue.shift(), dur = Math.max(0.1, Math.hypot(b[0] - a[0], b[2] - a[2]) / (this.speed * b[3]));
      this.pos = [b[0], b[1], b[2]];
      this.stopped = false;
      return { seg: [a[0], a[1], a[2], t, b[0], b[1], b[2], dur], at: t + dur };
    }

    /** Their next stretch from time `t`: { seg, at }, `misc` when they sat down or got up, and `hide` when they went into a building or came out. */
    next(t) {
      const was = this.misc, inside = this.inside, r = this._next(t);
      if (this.inside !== inside) r.hide = this.inside;
      if (this.misc !== was || (this.shops && !this.errand)) { r.misc = this.misc; this.shops = false; } // sat down or got up, or done at a counter
      return r;
    }

    _next(t) {
      this._renew();
      if (this.within && !this.errand && !this.queue.length) this.within = false; // out in the street again
      if (this.room && (this.chat || (t < this.errand.until - 0.5 && !this.errand.place.shut))) return this._sit(t);
      if (this.chat) return this._stand(t, 30, this.chat[0] - this.pos[0], this.chat[2] - this.pos[2]);
      if (this.queue.length) return this._stretch(t);
      if (!this.within && this._held()) this._settle();
      if (this.errand) return this._busy(t);
      if (this.pendingStreet) { // left a square by a portal: now a street walker
        const p = this.pendingStreet;
        this.pendingStreet = null;
        this.mode = 'street';
        this.zone = null;
        this.edge = p.edge; this.idx = p.idx; this.dir = p.dir;
        this.atEnd = false;
        this.stopped = false;
        return this._nextStreet(t);
      }
      return this.mode === 'zone' ? this._nextZone(t) : this._nextStreet(t);
    }

    _nextZone(t) {
      const rand = this.rand, z = this.zone, a = this.pos;
      if (this.arrivedAt) { // reached a spot by a monument or statue: stand and look at it
        const at = this.arrivedAt;
        this.arrivedAt = null;
        return this._stand(t, settings.plazaStand[0] + rand() * (settings.plazaStand[1] - settings.plazaStand[0]), at.x - a[0], at.z - a[2]);
      }
      if (!this.stopped && rand() < settings.plazaStopChance) {
        return this._stand(t, 4 + rand() * 16);
      }
      this.stopped = false;
      const r = rand();
      if (r < 0.3 && z.attractors.length) {
        for (let k = 0; k < 4; k++) {
          const at = z.attractors[Math.floor(rand() * z.attractors.length)];
          if (Math.hypot(at.x - a[0], at.z - a[2]) > 80) continue;
          const ang = rand() * Math.PI * 2, d = 3 + rand() * 5, x = at.x + Math.cos(ang) * d, zz = at.z + Math.sin(ang) * d;
          if (!z.free(x, zz) || !this._open(z, x, zz)) continue;
          this.arrivedAt = at;
          return this._go(t, x, zz);
        }
      }
      if ((this.purpose || r > (z.deck ? 0.8 : 0.88)) && z.portals.length) {
        for (let k = 0; k < 5; k++) {
          const p = z.portals[Math.floor(rand() * z.portals.length)];
          const dir = rand() < 0.5 ? 1 : -1, b = this._at(p.edge, p.idx, dir);
          if (p.stair) { // down a stair to its street: walk to the top, then the queue takes them down
            const top = p.stair[0];
            if (Math.hypot(top[0] - a[0], top[1] - a[2]) > 140 || !this._open(z, top[0], top[1])) continue;
            this.queue = p.stair.slice(1).map((q) => [q[0], q[2], q[1], STAIR_PACE]);
            this.queue.push([b[0], b[1], b[2], STAIR_PACE]);
            this.pendingStreet = { edge: p.edge, idx: p.idx, dir };
            return this._go(t, top[0], top[1], top[2]);
          }
          if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 70 || !this._open(z, b[0], b[2], b[1])) continue;
          this.pendingStreet = { edge: p.edge, idx: p.idx, dir };
          return this._go(t, b[0], b[2], b[1]);
        }
      }
      for (let k = 0; k < 7; k++) { // wander: keep the heading, bend it more with each failure
        const h = this.heading + (rand() - 0.5) * (1.2 + k * 0.5), d = 4 + rand() * 8;
        const x = a[0] + Math.sin(h) * d, zz = a[2] + Math.cos(h) * d;
        if (!z.free(x, zz) || !this._open(z, x, zz)) continue;
        this.heading = h;
        return this._go(t, x, zz);
      }
      this.heading = rand() * Math.PI * 2;
      return this._stand(t, 2 + rand() * 3);
    }

    /** Turns into the square at portal `p`, if there is free ground to walk to. */
    _enter(t, p) {
      if (p.stair) { // up a stair onto a deck: to the foot, then up the flight; the queue takes them to the top
        const path = p.stair, top = path[0], foot = path[path.length - 1];
        this.queue = path.slice(0, -1).reverse().map((q) => [q[0], q[2], q[1], STAIR_PACE]);
        this.mode = 'zone';
        this.zone = p.zone;
        this.heading = Math.atan2(top[0] - foot[0], top[1] - foot[1]);
        this.arrivedAt = null;
        return this._go(t, foot[0], foot[1], foot[2]);
      }
      const rand = this.rand, z = p.zone, s = p.edge.samples[p.idx], a = this.pos;
      const base = Math.atan2(p.tz - s.z, p.tx - s.x);
      for (let k = 0; k < 8; k++) {
        const ang = base + (rand() - 0.5) * 1.8, d = 3 + rand() * 9, x = s.x + Math.cos(ang) * d, zz = s.z + Math.sin(ang) * d;
        if (!z.inside(x, zz) || !z.free(x, zz) || !this._open(z, x, zz, floorAt(x, zz, z.y))) continue;
        this.mode = 'zone';
        this.zone = z;
        this.heading = Math.atan2(x - a[0], zz - a[2]);
        this.arrivedAt = null;
        return this._go(t, x, zz);
      }
      return null;
    }

    _nextStreet(t) {
      const rand = this.rand;
      let lead = this.purpose ? Rome.rhythm.lead(this) : null; // which way what they are about leads them
      if (this.purpose && !lead) this.purpose = '';
      if (lead && lead.goal && !this.atEnd && Math.abs(lead.goal.idx - this.idx) <= 1) {
        const r = this._call(t, lead.goal);
        if (r) return r;
        lead = null;
      }
      if (!this.stopped && rand() < settings.stopChance * (lead ? 0.1 : 1)) {
        return this._stand(t, settings.stopTime[0] + rand() * (settings.stopTime[1] - settings.stopTime[0]));
      }
      this.stopped = false;
      const was = { edge: this.edge, idx: this.idx, dir: this.dir };
      let e = this.edge, last = e.samples.length - 1;
      let target, from = this.idx, turned = false;
      if (lead && !lead.end) { this.atEnd = false; this.dir = lead.dir; }
      if (this.atEnd) {
        this.atEnd = false;
        const node = this.dir > 0 ? e.to : e.from;
        const ends = (node && node.ends || []).filter((x) => x.edge !== e && x.edge.samples && x.edge.samples.length > 3);
        if (ends.length) {
          const pick = (lead && lead.end) || ends[Math.floor(rand() * ends.length)];
          this.edge = e = pick.edge;
          last = e.samples.length - 1;
          this.dir = pick.end === 0 ? 1 : -1;
          target = pick.end === 0 ? Math.min(2, last) : Math.max(last - 2, 0);
          from = pick.end === 0 ? 0 : last;
          turned = true;
        } else { // a dead end: turn round
          this.dir = -this.dir;
          target = this.idx + this.dir * (2 + Math.floor(rand() * 4));
        }
      } else {
        target = this.idx + this.dir * (3 + Math.floor(rand() * 6));
      }
      if (lead && lead.goal && (target - lead.goal.idx) * this.dir > 0) target = lead.goal.idx;
      if (target <= 0) { target = 0; this.atEnd = this.dir < 0; }
      else if (target >= last) { target = last; this.atEnd = this.dir > 0; }
      this.idx = target;
      // passing a fountain, a shop or a shrine (world/errands.js): sometimes turn aside to it
      const place = Rome.errands && footing && !lead && !this._climbs() ? Rome.errands.offer(this, from, target, t) : null;
      if (place) {
        const end = this.atEnd, way = this._turnAside(t, from, place, turned);
        if (way) return this._walk(t, way);
        this.idx = target;
        this.atEnd = end;
      }
      // passing a portal: sometimes turn into the square
      const portals = this.ctx.byEdge.get(this.edge);
      if (portals && settings.enterChance > 0 && !lead) {
        for (const p of portals) {
          if (Math.abs(p.idx - target) <= 1 && rand() < (p.stair ? settings.stairChance : settings.enterChance)) {
            const r = this._enter(t, p);
            if (r) return r;
            break;
          }
        }
      }
      const way = this._along(from, target, turned);
      if (!way.length) { // something stands across the way: turn round and wait a moment
        this.edge = was.edge; this.idx = was.idx; this.dir = -was.dir; this.atEnd = false;
        if (lead && ++this.baulked > 2) this.purpose = ''; // there is no getting there
        return this._stand(t, 1.5 + rand() * 2);
      }
      return this._walk(t, way);
    }

    /** They are where their purpose led them: the way to a place at `goal` (world/rhythm.js), or null if there is none for them. They are about nothing else after it. */
    _call(t, goal) {
      const place = Rome.rhythm.placeAt(this, goal, t);
      this.purpose = '';
      const way = place && this._turnAside(t, this.idx, place, false);
      return way ? this._walk(t, way) : null;
    }

    /** The way to `place` (world/errands.js), which is then theirs for as long as they stay; null if something stands in it. */
    _turnAside(t, from, place, turned) {
      // a place in a room is reached by its door; the ways are asked about up to there, for a doorway is too narrow for the grid
      const via = place.via, [x, z, y] = via ? via[0] : [place.x, place.z, place.y], at = [x, floorAt(x, z, y), z];
      if (Math.abs(at[1] - y) > 0.4 || footing.blocked(at[0], at[2], at[1])) return null;
      this.atEnd = false;
      this.idx = place.idx;
      const way = place.idx === from ? [] : this._along(from, place.idx, turned), last = way.length ? way[way.length - 1] : this.pos;
      if (this.idx !== place.idx) return null;
      const round = via ? this._round(last, at) : footing.clear(last, at) ? [] : null; // a door is worth a few steps round what stands before it
      if (!round) return null;
      const hold = Rome.errands.holdOf(place, this.rand());
      this.errand = { place, hold, until: 0, round };
      place.until = t + hold + 20; // the walk there; set again on arrival
      place.who = this;
      if (!via) return way.concat([at]);
      this.within = true;
      return way.concat(round, [at], via.slice(1).map((q) => [q[0], q[2], q[1]]), [[place.x, place.y, place.z]]);
    }

    /** The points between a and b that lead round what stands in the straight line, along the street first: none, one, or null. */
    _round(a, b) {
      if (footing.clear(a, b)) return [];
      const s = this.edge.samples[this.idx];
      for (const d of [1.5, -1.5, 3, -3, 4.5, -4.5]) {
        const x = b[0] + s.tx * d, z = b[2] + s.tz * d, q = [x, floorAt(x, z, b[1]), z];
        if (!footing.blocked(x, z, q[1]) && footing.clear(a, q) && footing.clear(q, b)) return [q];
      }
      return null;
    }

    /** At the place they turned aside to: looks at what is there, or at whoever stands beside them; then back to their way. */
    _busy(t) {
      const e = this.errand, rand = this.rand;
      if (!e.until) e.until = e.place.until = t + e.hold;
      if (e.place.seat && !this.room && !e.place.shut) return this._sit(t);
      this.inside = !!e.place.hides && t < e.until - 0.5;
      if (this.inside) return this._stand(t, e.until - t, 0, 1);
      if (t < e.until - 0.5 && !e.place.shut) {
        const f = Rome.errands.facing(e.place, rand(), t);
        const r = this._stand(t, Math.min(e.until - t, 5 + rand() * 9), f[0], f[1]);
        return e.place.trade && !this.chat ? this._shop(r, f, e) : r;
      }
      this._leave(t);
      const back = this._at(this.edge, this.idx, this.dir), via = e.place.via;
      if (via) {
        const out = [via[0][0], floorAt(via[0][0], via[0][1], via[0][2]), via[0][1]];
        return this._walk(t, [...via.slice(1).reverse().map((q) => [q[0], q[2], q[1]]), out, ...e.round, back]);
      }
      return !footing || footing.clear(this.pos, back) ? this._walk(t, [back]) : this._nextStreet(t);
    }

    /** What they do with their hands in the stretch `r` before a shop, where they look along `f`: they talk to whoever stands beside them, or are at the goods. */
    _shop(r, f, e) {
      const p = e.place, d = this.dress, grown = this.look[3] >= 0.8, ahead = f[0] * (p.at[0] - p.x) + f[1] * (p.at[1] - p.z) > 0.7 * Math.hypot(f[0], f[1]);
      const what = !grown || !d || this.misc[1] > 1.5 || this.misc[3] > 1.5 ? null : ahead ? Rome.trades.customer(p.trade, d[2], (e.hold * 7.3) % 1) : [1, '', 'talk'];
      if (!what) return r;
      const [does, holds, mouth] = what;
      r.misc = [this.misc[0] + Rome.mouths.turns(does, mouth), this.misc[1], this.misc[2], this.misc[3]];
      if (holds) r.dress = [d[0], d[1], Rome.schema.CLOTHES.HANDS.indexOf(holds), d[3]];
      this.shops = true;
      return r;
    }

    /** Sits down on the seat of the place they turned aside to, or sits on; for as long as somebody talks to them. */
    _sit(t) {
      const e = this.errand, s = e.place.seat, y = e.place.y;
      if (!this.room) {
        this.room = e.place.kind;
        this.upright = this.misc;
        this.misc = [this.misc[0], 0, -1, 8]; // under a roof, on a seat (render/crowd.js)
      }
      if (this.chat) e.until = e.place.until = Math.max(e.until, t + 8);
      const f = Rome.errands.sitting(s.at, s.to, this.chat);
      return { seg: [s.at[0], y, s.at[1], t, s.at[0] + f[0], y, s.at[1] + f[1], 0], at: this.chat ? t + 30 : e.until };
    }

    /** Gives up the place they had, if any, and gets up. */
    _leave(t) {
      if (!this.errand) return;
      if (this.room) { this.room = ''; this.misc = this.upright; }
      const p = this.errand.place, rest = Rome.errands.settings.rest;
      if (p.who === this) { p.who = null; p.until = t; }
      this.errand = null;
      this.rested = t + rest[0] + this.rand() * (rest[1] - rest[0]);
    }

    /**
     * The points to walk by from where they are to sample `to` of their street, starting at sample `from`: in their lane,
     * round what stands in it, or as far as they can get (`idx` is then the sample they do reach). `turned`: they come out of
     * a junction, and cut its corner if that is free.
     */
    _along(from, to, turned) {
      const e = this.edge, d = to >= from ? 1 : -1, way = [];
      const free = (a, b) => {
        if (this._climbs()) return true;
        if (footing && footing.known(b[0], b[2])) return footing.clear(a, b);
        return !this.ctx.blocked(b[0], b[2]) && !this.ctx.blocked((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
      };
      let at = this.pos;
      if (turned) {
        const q = this._at(e, to, this.dir);
        if (free(at, q)) return [q];
        from -= d; // by way of the first sample
      }
      for (let i = from; i !== to;) {
        let q = null, step = 1;
        for (; step <= 3 && !q && (to - i) * d >= step; step++) {
          for (const share of [1, ...LANES]) {
            const p = this._at(e, i + d * step, this.dir, share);
            if (free(at, p)) { q = p; break; }
          }
          if (q) break;
        }
        if (!q) { this.idx = i; this.atEnd = false; return way; }
        way.push((at = q));
        i += d * step;
      }
      return way;
    }
  }

  /** The people of one chunk: an array of persons (may be empty). */
  function forChunk(plan, terrain, chunk) {
    const out = [];
    const ctx = contextOf(plan, terrain);
    const regions = Rome.regions.of(plan);
    const seed = hash(chunk.key);
    const bu = Rome.carts && Rome.carts.builtUp ? Rome.carts.builtUp(plan) : null;
    let n = 0;
    for (const part of chunk.streetParts) {
      const e = part.edge;
      if (!e.samples || e.samples.length < 4) continue;
      const mid = e.samples[(part.i0 + part.i1) >> 1];
      const density = regions.at(mid.x, mid.z).density || 'medium';
      let rate = (settings.perHundredMetres[density] || 7) * (settings.kind[e.kind] || 1) * settings.multiplier * (plan.config.people === undefined ? 1 : plan.config.people); // `people`: a plan may say how many
      if (bu && bu.dist(mid.x, mid.z) > Rome.carts.settings.buffer) rate *= settings.openCountry;
      const rand = rng(seed + n * 7919);
      n++;
      const expected = (rate * (part.i1 - part.i0) * Rome.roadnet.STEP) / 100;
      const count = Math.floor(expected + rand());
      const place = count ? Rome.wardrobe.placeOf(plan, mid.x, mid.z) : '';
      let friend = null;
      for (let k = 0; k < count; k++) {
        let idx = part.i0 + Math.floor(rand() * (part.i1 - part.i0));
        let dir = rand() < 0.5 ? 1 : -1;
        const look = passerBy(ctx, rand, place, mid.x, mid.z, friend), along = !!friend && look.tongue === friend.tongue;
        if (along) { dir = friend.dir; idx = friend.idx - dir; } // the two set out together
        const w = new Walker(ctx, seed + n * 104729 + k * 31, look, { edge: e, idx: Math.max(1, Math.min(idx, e.samples.length - 2)), dir });
        if (along) w.speed = friend.speed;
        friend = look.tongue && !along ? w : null; // two together, not a row of them
        out.push(w);
      }
    }
    // squares: people over the free ground of each paved square that reaches into this chunk
    const c = plan.chunkCentre(chunk.col, chunk.row), h = plan.chunkSize / 2;
    for (const zone of ctx.zones) {
      const b = zone.box;
      const x0 = Math.max(c[0] - h, b[0]), x1 = Math.min(c[0] + h, b[2]), z0 = Math.max(c[1] - h, b[1]), z1 = Math.min(c[1] + h, b[3]);
      if (x1 <= x0 || z1 <= z0) continue;
      const rand = rng(seed + hash(zone.rec.id));
      const hits = [];
      const N = 60;
      for (let i = 0; i < N; i++) {
        const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0);
        if (zone.inside(x, z) && zone.free(x, z)) hits.push([x, z]);
      }
      if (!hits.length) continue;
      const density = regions.at(hits[0][0], hits[0][1]).density || 'medium';
      const freeArea = ((x1 - x0) * (z1 - z0) * hits.length) / N;
      const expected = (freeArea / 1000) * (settings.perThousandSquareMetres[density] || 2.5) * settings.multiplier;
      const count = Math.floor(expected + rand());
      const place = count ? Rome.wardrobe.placeOf(plan, hits[0][0], hits[0][1], zone.rec) : '';
      for (let k = 0; k < count; k++) {
        const hit = hits[Math.floor(rand() * hits.length)];
        out.push(new Walker(ctx, seed + hash(zone.rec.id) + k * 7, passerBy(ctx, rand, place, hit[0], hit[1]), { zone, x: hit[0], z: hit[1] }));
      }
    }
    return out;
  }

  /** True if a square or deck reaches into the chunk (it may have no street at all, like the Claudium terrace). */
  function hasZones(plan, terrain, chunk) {
    const ctx = contextOf(plan, terrain);
    const c = plan.chunkCentre(chunk.col, chunk.row), h = plan.chunkSize / 2;
    for (const zone of ctx.zones) {
      const b = zone.box;
      if (b[0] < c[0] + h && b[2] > c[0] - h && b[1] < c[1] + h && b[3] > c[1] - h) return true;
    }
    return false;
  }

  /** Works out the squares and their portals now (once per plan), so the first chunk does not pay for it. */
  function prepare(plan, terrain) {
    return contextOf(plan, terrain);
  }

  /** The floor and what stands on it, for planning ways: a Rome.Footing. */
  function useFooting(f) {
    footing = f;
  }

  /** The carts people let pass before they cross: a Rome.Vehicles. */
  function useVehicles(v) {
    vehicles = v;
  }

  Rome.crowdgen = { floorAt, onFloor, useFooting, useVehicles, forChunk, hasZones, prepare, settings, appearance, northerner, perhapsForeign, HORSE_GUARD, rng, hash, Walker };
})(window.Rome);
