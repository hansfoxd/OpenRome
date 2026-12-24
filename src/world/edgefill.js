/**
 * Street-edge fill, the building half. `index(plan, ground)` gathers the
 * hosts and blockers, finds the strips (plan/edgefill.js), picks a kit for each by its slope and width
 * (the spec's two tables), and turns it into drawables filed by chunk; `draw` puts one piece into a
 * chunk's MeshBuilder. Nothing here is stored: fill is derived again after every street or building
 * edit, and a `fills` record (plan/schema.js) near a strip overrules the choice. Everything is grade D.
 *
 * A strip is worked in its own frame: u along the street's outer edge (metres from the run's start),
 * v outward from that edge towards the host's face at v = w(u). Its floor is the higher of the profile
 * the kit asks for and the ground (plus LIFT), so ground never shows through. Slope first (K24 turns a
 * rise into a raised walk, a terrace or a faced substruction, bay by bay; a fall gets a parapet), then
 * width on what is left: K19 margin, K20 lean-to shops, K21 portico, K22 pocket square, with the K13
 * lacus and K23 shrine under the spec's density caps. How busy the street is comes from the density region
 * (plan/regions.js) at the strip: `density()` reads its `edgefill` modifiers (clutter, stalls, awnings, counters,
 * shut, shops), and medium density, where those are all neutral, draws what the fill drew before regions.
 *
 * A drawable is a triangle { v: [a, b, c], n, k } (palette key k, normal hint n) or a model part
 * { m: file, p: part, o, ax, ay, s, solid } placed with model +X along `ax`, model +Y (Blender) along
 * `ay`, both unit [x, z], and scaled by s = [along, out, up].
 */
(function (Rome) {
  'use strict';

  const EF = Rome.edgefill;
  const CLEAR = 1.2; // clear lane beside the street, never furnished
  const END_CLEAR = 1.5, MOUTH_CLEAR = 3, PASSAGE_CLEAR = 6, DOOR_HALF = 1.2, AQ_CLEAR = 4.5;
  const BAY = 4; // K24 bay: one level each
  const STEP_MAX = 0.2; // most a walk or terrace steps between bays
  const LIFT = 0.06; // floor above the ground it covers
  const SKIRT = 0.35; // free edges reach down this far
  const KERB = 0.2; // footway rise, and K19's own kerb
  const RISE = { walk: 0.3, terrace: 1.2, subs: 4.0 };
  const LACUS_GAP = 120, SHRINE_GAP = 200, TREE_GAP = 300;
  /** A shrine against a house, m: half the wall it takes (the painted panel and a margin), how far from the crossing it may stand, how much of the wall may bend away
   *  behind it, how far the floor may fall across it, and half the wall the large one takes. */
  const SHRINE = { half: 0.95, from: 1.2, reach: 14, flat: 0.1, fall: 0.25, large: 1.6 };
  const OVERRIDE_REACH = 10;
  const SHRINE_LAMP = { altar: [0.3, 1.2, 0.5], aedicula: [0, 1.45, 2.3] }; // where a K23 part has its lamp: along, up, out (m)
  const AWNING = 1.2; // how far K20's awning reaches in front of a shop
  const UP = [0, 1, 0];

  /** Words for the crosshair, one per kit (title, general category, short description). */
  const WORDS = {
    margin: ['Widened footway', 'street', 'A widened footway against a wall, with benches and street clutter.'],
    apron: ['Square apron', 'open space', 'Paving carried from the street to the edge of the square.'],
    tabernae: ['Lean-to shops', 'building', 'Lean-to shops against a wall, under one pent roof.'],
    portico: ['Street portico', 'building', 'A pier portico along the front of a tenement.'],
    square: ['Pocket square', 'open space', 'A small paved corner with a fountain, a shrine or a tree.'],
    wall: ['Retaining wall', 'street', 'A raised walk or terrace wall where the ground rises from the street.'],
    parapet: ['Street parapet', 'street', 'A parapet where the ground falls away below the street.'],
    lacus: ['Street fountain', 'water supply', 'A neighbourhood water basin of stone slabs, fed by a spout.'],
    shrine: ['Crossroads shrine', 'monument', 'A shrine of the Lares where streets meet.'],
  };

  // ------------------------------------------------------------------ small helpers
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RK = Rome.roadkinds; // the road kinds table, plan/roadkinds.js
  const near = (list, p, d) => list.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < d);

  /** Distance from p to the polyline pts. */
  function distLine(pts, p) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz || 1;
      const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2, 0, 1);
      best = Math.min(best, Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]));
    }
    return best;
  }

  /**
   * The edgefill modifiers of the density region under a strip's middle (plan/regions.js).
   * Without the region module every key is neutral, which is what medium density gives.
   */
  function density(ctx, F) {
    const mid = F.L / 2, p = F.at(mid, F.w(mid) / 2);
    const region = Rome.regions ? Rome.regions.of(ctx.plan).at(p[0], p[1]) : null;
    const get = (k, d) => (region ? region.mod('edgefill', k, d) : d);
    return {
      region, clutter: get('clutter', 1), stalls: get('stalls', 1), awnings: get('awnings', 1),
      counters: get('counters', 1), shut: get('shut', 1), shops: get('shops', 0),
    };
  }

  // ------------------------------------------------------------------ hosts and blockers
  const MONUMENT_TYPES = ['temple', 'theatre', 'circus', 'amphitheatre', 'porticus'];

  function shapesOf(plan) {
    const shapes = [];
    const hosts = new Map(); // one host object per record, shared by all its shapes
    for (const s of Rome.occupancy.shapes(plan)) {
      const rec = s.record;
      let host = null;
      if (s.kind === 'landmarks') {
        if (!Rome.models.get(rec.modelId)) continue;
        host = hosts.get(rec) || { id: rec.id, kind: 'landmarks', cls: 'monument', record: rec };
      } else if (s.kind === 'footprints') {
        if (hosts.has(rec)) host = hosts.get(rec);
        else {
          if (rec.type === 'plaza') host = { cls: 'plaza' };
          else if (MONUMENT_TYPES.includes(rec.type)) host = { cls: 'monument' };
          else if (rec.type !== 'open' && rec.storeys !== 0) host = { cls: 'building' };
          if (host) Object.assign(host, { id: rec.id, kind: 'footprints', record: rec });
        }
      }
      if (rec) hosts.set(rec, host);
      shapes.push(s.rect ? { host, rect: s.rect } : { host, ring: s.ring });
    }
    for (const ring of Rome.roads.routePolygons(plan.roads)) shapes.push({ host: null, ring }); // kept open
    return shapes;
  }

  // ------------------------------------------------------------------ the strip frame
  /**
   * The frame of a run: interpolation along u of the samples' edge point, outward vector, gap, street
   * top and host ground, and `at(u, v)` -> [x, z].
   */
  function frame(run, ground) {
    const S = run.samples;
    const h = Rome.roads.heights(run.edge, ground);
    for (const s of S) {
      const es = run.edge.samples[s.i];
      s.top = h[s.i] + (es.foot > 0 ? KERB : 0);
      s.foot = es.foot;
      const back = Math.min(0.3, s.w / 2);
      // a generated block on an avenue (world/blocks.js) gives its floor level: the strip runs level from the
      // street to it, or steps up to it, whatever the ground between them does
      const sf = run.host && run.host.record && run.host.record.streetFloor;
      s.hostG = Number.isFinite(sf) ? Math.max(s.top, sf) : ground.heightAt(s.x + s.ox * (s.w - back), s.z + s.oz * (s.w - back));
    }
    const L = S[S.length - 1].u;
    const find = (u) => {
      let k = 0;
      while (k < S.length - 2 && S[k + 1].u < u) k++;
      const a = S[k], b = S[Math.min(k + 1, S.length - 1)];
      const t = b.u > a.u ? clamp((u - a.u) / (b.u - a.u), 0, 1) : 0;
      return [a, b, t];
    };
    const lerp = (key, u) => {
      const [a, b, t] = find(u);
      return a[key] + (b[key] - a[key]) * t;
    };
    const F = {
      run, S, L, ground,
      w: (u) => lerp('w', u),
      top: (u) => lerp('top', u),
      hostG: (u) => lerp('hostG', u),
      out: (u) => {
        const [a, b, t] = find(u);
        const x = a.ox + (b.ox - a.ox) * t, z = a.oz + (b.oz - a.oz) * t, l = Math.hypot(x, z) || 1;
        return [x / l, z / l];
      },
      along: (u) => {
        const [a, b, t] = find(u);
        const x = a.tx + (b.tx - a.tx) * t, z = a.tz + (b.tz - a.tz) * t, l = Math.hypot(x, z) || 1;
        return [x / l, z / l];
      },
      at: (u, v) => {
        const [a, b, t] = find(u);
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        const o = F.out(u);
        return [x + o[0] * v, z + o[1] * v];
      },
      /** u values from u0 to u1, at every sample between and at most `step` apart. */
      cuts: (u0, u1, step) => {
        const out = [u0];
        for (const s of S) if (s.u > u0 + 0.05 && s.u < u1 - 0.05) out.push(s.u);
        out.push(u1);
        if (!step) return out;
        const fine = [out[0]];
        for (let i = 1; i < out.length; i++) {
          const n = Math.max(1, Math.ceil((out[i] - out[i - 1]) / step));
          for (let k = 1; k <= n; k++) fine.push(out[i - 1] + ((out[i] - out[i - 1]) * k) / n);
        }
        return fine;
      },
    };
    return F;
  }

  // ------------------------------------------------------------------ emitting
  /** Collects drawables for one run; `owner` sets the record they are named after. */
  class Out {
    constructor(F, owner) {
      this.F = F;
      this.items = [];
      this.cover = [];
      this.owner = owner;
    }

    tri(a, b, c, n, k, floor) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-5) return; // no area
      this.items.push({ v: [a, b, c], n, k, owner: this.owner });
      if (floor) this.cover.push([[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]]);
    }

    quad(a, b, c, d, n, k, floor) {
      this.tri(a, b, c, n, k, floor);
      this.tri(a, c, d, n, k, floor);
    }

    model(m, p, o, ax, s, solid) {
      this.items.push({ m, p, o, ax, ay: [ax[1], -ax[0]], s: s || [1, 1, 1], solid: solid !== false, owner: this.owner });
    }

    /** A round fountain of radius r at o ([x, y, z]), drawn and fed with running water by world/emitters.js. */
    fountain(o, r) {
      this.items.push({ fountain: true, o, r, solid: true, owner: this.owner });
    }

    /** A point of the frame at height y. */
    P(u, v, y) {
      const q = this.F.at(u, v);
      return [q[0], y, q[1]];
    }

    /**
     * A block along the strip from u0 to u1, v0 to v1 (v1 may be a function of u), from yLo(u) up to
     * yHi(u). `faces`: f front (towards the street), b back, t top, s the two ends.
     */
    block(u0, u1, v0, v1, yLo, yHi, k, faces) {
      const F = this.F, cuts = F.cuts(u0, u1);
      const V1 = typeof v1 === 'function' ? v1 : () => v1;
      for (let i = 0; i < cuts.length - 1; i++) {
        const ua = cuts[i], ub = cuts[i + 1];
        const oa = F.out(ua), ob = F.out(ub);
        const fa = this.P(ua, v0, yLo(ua)), fb = this.P(ub, v0, yLo(ub));
        const ta = this.P(ua, v0, yHi(ua)), tb = this.P(ub, v0, yHi(ub));
        const ba = this.P(ua, V1(ua), yLo(ua)), bb = this.P(ub, V1(ub), yLo(ub));
        const ka = this.P(ua, V1(ua), yHi(ua)), kb = this.P(ub, V1(ub), yHi(ub));
        const o = [(oa[0] + ob[0]) / 2, 0, (oa[1] + ob[1]) / 2];
        if (faces.includes('f')) this.quad(fa, fb, tb, ta, [-o[0], 0, -o[2]], k);
        if (faces.includes('b')) this.quad(ba, bb, kb, ka, o, k);
        if (faces.includes('t')) this.quad(ta, tb, kb, ka, UP, k, true);
      }
      if (faces.includes('s')) {
        for (const [u, sign] of [[u0, -1], [u1, 1]]) {
          const t = F.along(u);
          this.quad(this.P(u, v0, yLo(u)), this.P(u, V1(u), yLo(u)), this.P(u, V1(u), yHi(u)), this.P(u, v0, yHi(u)),
            [t[0] * sign, 0, t[1] * sign], k);
        }
      }
    }
  }

  // ------------------------------------------------------------------ the levels (K24)
  /**
   * Bays of BAY metres, each with its treatment: flush (the floor follows the profile), walk (kerb wall,
   * level walk), terrace (wall, coping, parapet) or subs (the faced K24 bay, parapet). `v0` is where the
   * level part starts, `front` the wall's street face.
   */
  function levels(F, allowed, w3) {
    // Bays of BAY metres at most, shorter where the street climbs, so neighbours step by STEP_MAX at most
    // with the street (a stepped walk along a steep street); none shorter than a metre.
    const fine = 0.5;
    const bays = [];
    let u0 = 0;
    while (u0 < F.L - 1e-6) {
      const t0 = F.top(u0);
      let u1 = Math.min(F.L, u0 + fine);
      while (u1 < F.L - 1e-6 && u1 - u0 < BAY && Math.abs(F.top(Math.min(F.L, u1 + fine)) - t0) <= STEP_MAX) u1 = Math.min(F.L, u1 + fine);
      if (u1 - u0 < 1) u1 = Math.min(F.L, u0 + 1);
      if (F.L - u1 < 1) u1 = F.L;
      let target = -Infinity, top = Infinity, hostMax = -Infinity, topMin = Infinity;
      for (const u of F.cuts(u0, u1)) {
        target = Math.max(target, F.top(u), F.hostG(u) + LIFT);
        top = Math.min(top, F.top(u));
        hostMax = Math.max(hostMax, F.hostG(u) - F.top(u));
      }
      bays.push({ u0, u1, level: target, top, fall: hostMax < -RISE.terrace });
      u0 = u1;
    }
    for (const b of bays) {
      const h = b.level - b.top;
      let wMin = Infinity;
      for (const u of F.cuts(b.u0, b.u1)) wMin = Math.min(wMin, F.w(u));
      b.type = b.fall ? 'fall' : 'flush';
      if (!b.fall && allowed && h >= RISE.walk) {
        if (h <= RISE.terrace && wMin >= 0.9) b.type = 'walk';
        else if (h > RISE.terrace && (wMin >= 3 || w3)) b.type = h > RISE.subs ? 'subs' : 'terrace';
      }
      b.front = b.type === 'walk' ? 0 : b.type === 'terrace' ? 0.3 : b.type === 'subs' ? 0.5 : 0;
      b.v0 = b.type === 'walk' ? 0.4 : b.type === 'terrace' ? 0.9 : b.type === 'subs' ? 1.1 : 0;
    }
    return bays;
  }

  // ------------------------------------------------------------------ one run
  function floorKey(run, kind) {
    const host = run.host;
    if (host.cls === 'plaza') return { travertine: 'travertine_paving', marble: 'marble', basalt: 'basalt_street', gravel: 'gravel', sand: 'openSpace' }[host.record.paving] || 'travertine';
    const p = run.edge.record.paving;
    if (RK.of(kind).unpaved || p === 'glareata' || p === 'terrena') return 'ground';
    if (RK.of(kind).grand || p === 'munita_slab') return 'travertine';
    return 'basalt_wear';
  }

  /** Doors of a footprint host as u values along the run. */
  function doorsOf(F) {
    const rec = F.run.host.record;
    const out = [];
    if (F.run.host.kind !== 'footprints' || !Array.isArray(rec.doorEdges)) return out;
    for (const e of rec.doorEdges) {
      const a = rec.polygon[e], b = rec.polygon[(e + 1) % rec.polygon.length];
      if (!a || !b) continue;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let best = null;
      for (const s of F.S) {
        const p = F.at(s.u, s.w);
        const d = Math.hypot(p[0] - m[0], p[1] - m[1]);
        if (d < 3 && (!best || d < best.d)) best = { d, u: s.u };
      }
      if (best) out.push(best.u);
    }
    return out;
  }

  /** The nearest `fills` record within OVERRIDE_REACH of any of the points. */
  function overrideFor(plan, pts) {
    const list = plan.records('fills') || [];
    let best = null;
    for (const r of list) {
      if (!Rome.schema.isPoint(r.position)) continue;
      for (const p of pts) {
        const d = Math.hypot(r.position[0] - p[0], r.position[1] - p[1]);
        if (d < OVERRIDE_REACH && (!best || d < best.d)) best = { d, r };
      }
    }
    return best ? best.r : null;
  }

  /**
   * Works out one run: its treatment, levels, floor and kit, and emits it into an Out.
   * `ctx` holds the caps (lacus, shrines, trees placed so far) and the plan's passages and aqueducts.
   */
  function buildRun(run, ctx) {
    const F = frame(run, ctx.ground);
    const kind = run.edge.kind;
    const host = run.host;
    const pts = F.S.map((s) => F.at(s.u, s.w / 2));
    const over = overrideFor(ctx.plan, pts);
    const want = over && over.kit && over.kit !== 'auto' ? over.kit : null;
    const furniture = over && over.furniture && over.furniture !== 'auto' ? over.furniture : null;
    if (want === 'none') return null;
    const seed = hash(run.id);
    const rand = rng(seed);
    const D = density(ctx, F);

    // Slope class by the largest rise along the run.
    let up = -Infinity, down = Infinity;
    for (const s of F.S) {
      up = Math.max(up, s.hostG - s.top);
      down = Math.min(down, s.hostG - s.top);
    }
    // A building has doors and shop fronts on this strip: a drop under a terrace's height is a ramp down to it
    // (the flush floor), not a parapet in front of its openings. Only a real fall is fenced.
    const fenceFrom = host.cls === 'building' ? RISE.terrace : RISE.walk;
    const falls = down < -fenceFrom && up < RISE.walk;
    const seam = run.wMed < 0.6;
    if (host.cls === 'plaza' && seam) return null; // K17 already meets the street
    if (host.record.meetsStreet && seam) return null; // so does the platform of a monumental front (K38)
    const out = new Out(F, 'fill-auto-' + run.id);
    out.kit = 'margin';

    if (falls && want !== 'wall') {
      parapet(out, F, host.cls === 'building' ? doorsOf(F) : null);
      out.kit = 'parapet';
      if (!out.items.length) return null;
      return out;
    }

    const doors = doorsOf(F);
    const bays = levels(F, true, doors.length > 0);
    const raised = bays.some((b) => b.type !== 'flush' && b.type !== 'fall');
    const fallen = bays.some((b) => b.type === 'fall');
    const fk = floorKey(run, kind);
    const ownKerb = fk !== 'ground' && host.cls !== 'plaza';
    const fl = raised ? flightsOf(F, bays, doors) : [];
    floor(out, F, bays, fk, ownKerb, fl);
    if (raised) walls(out, F, bays, fl, kind);
    if (fallen) for (const b of bays) if (b.type === 'fall') out.block(b.u0, b.u1, 0, 0.3, (uu) => F.ground.heightAt(...F.at(uu, 0.3)) - 0.5, (uu) => F.top(uu) + 0.9, 'travertine', 'fbts');

    // Width on what is left above the walls.
    let vMin = Infinity;
    for (const b of bays) vMin = Math.min(vMin, b.v0);
    const wFlat = run.wMed - vMin;
    const blockedAt = clearances(F, ctx, doors);
    const slopeAlong = (() => {
      let m = 0;
      for (let k = 1; k < F.S.length; k++) m = Math.max(m, Math.abs(F.S[k].top - F.S[k - 1].top) / Math.max(0.5, F.S[k].u - F.S[k - 1].u));
      return m;
    })();

    let kit;
    if (want && want !== 'wall') kit = want === 'margin' ? 'margin' : want;
    else if (want === 'wall') kit = 'wallonly';
    else if (host.cls === 'plaza') kit = 'apron';
    else if (wFlat >= 8 || run.taper > 0.25) kit = 'square';
    else if (host.cls === 'monument') kit = 'margin';
    else if (wFlat < 3) kit = 'margin';
    else if (wFlat < 5.5) {
      const storeys = host.record.storeys || 0;
      // Dense streets put shops under taller walls and beside doors too (rowSpans leaves the doors clear).
      if (D.shops >= 1 ? storeys < 4 : !doors.length && storeys < 3) kit = 'tabernae';
      else if (storeys >= 4) kit = 'portico';
      else kit = 'margin';
    } else {
      const storeys = host.record.storeys || 0;
      kit = storeys >= 2 && run.edge.width >= 5 ? 'portico' : 'tabernae';
    }
    if (kit === 'portico' && slopeAlong > 0.1) kit = 'margin';
    if (kit === 'tabernae' && slopeAlong > 0.12) kit = 'margin';
    if (RK.of(kind).alley && (kit === 'tabernae' || kit === 'portico')) kit = 'margin';

    let built = false;
    if (kit === 'tabernae') built = tabernae(out, F, bays, blockedAt, rand, RK.of(kind).unpaved, D);
    else if (kit === 'portico') built = portico(out, F, bays, blockedAt, rand, kind);
    if (kit === 'tabernae' || kit === 'portico') kit = built ? kit : 'margin';
    out.kit = kit === 'wallonly' ? 'wall' : raised && kit === 'margin' ? 'wall' : kit;

    // Props and furniture.
    const variant = kit === 'apron' ? 'apron' : fk === 'ground' ? 'earth'
      : host.cls === 'monument' || seam ? 'plain'
      : host.cls === 'building' && host.record.type === 'domus' ? 'domestic'
      : RK.of(kind).grand ? 'plain' : 'trade';
    const market = variant === 'trade' && D.stalls > 1; // a busy quarter: stalls, carts and stacked goods
    if (kit === 'square') square(out, F, bays, blockedAt, rand, ctx, furniture, D);
    else if (kit === 'margin' || kit === 'tabernae' || kit === 'portico') {
      const front = out.rowDepth || 0;
      const altar = variant === 'apron' ? null : shrine(out, F, bays, ctx, host, wFlat - front, furniture, run); // before the props, which keep clear of it
      const kept = altar === null ? blockedAt : (u, v) => Math.abs(u - altar) < SHRINE.half + 1.1 || blockedAt(u, v);
      if (kit === 'margin') props(out, F, bays, kept, rand, market ? 'market' : variant, doors, D);
      else guards(out, F, bays);
      if (variant !== 'apron') fountain(out, F, bays, kept, ctx, host, wFlat - front, furniture, run);
    }
    return out;
  }

  /** u -> true where nothing taller than paving may stand. */
  function clearances(F, ctx, doors) {
    const run = F.run;
    const startMouth = run.startNode && run.startNode.ends.length >= 2 ? MOUTH_CLEAR : END_CLEAR;
    const endMouth = run.endNode && run.endNode.ends.length >= 2 ? MOUTH_CLEAR : END_CLEAR;
    return (u, v) => {
      if (u < startMouth || u > F.L - endMouth) return true;
      for (const d of doors) if (Math.abs(u - d) < DOOR_HALF) return true;
      const p = F.at(u, v === undefined ? F.w(u) / 2 : v);
      return barred(ctx, p);
    };
  }

  /** Whether p is in the way through a gate or passage, or under an aqueduct. */
  function barred(ctx, p) {
    return ctx.passages.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < PASSAGE_CLEAR + q[2]) || ctx.aqueducts.some((a) => distLine(a.points, p) < AQ_CLEAR + a.half);
  }

  /** Floor height at (u, v): the level of a raised bay behind its wall, else the profile; never under the ground. */
  function floorAt(F, bays, u, v, ownKerb) {
    const b = bayAt(bays, u);
    const q = F.at(u, v);
    const g = F.ground.heightAt(q[0], q[1]) + LIFT;
    if (b.type !== 'flush' && v >= b.v0 - 1e-6) return Math.max(b.level, g);
    const t = F.top(u) + (ownKerb && F.run.samples[0].foot === 0 ? KERB : 0);
    const w = F.w(u);
    const hostY = clamp(F.hostG(u) + LIFT, t - RISE.terrace, t + RISE.walk);
    const y = b.type === 'flush' ? t + (hostY - t) * clamp(v / Math.max(w, 0.1), 0, 1) : t;
    return Math.max(y, g);
  }

  function bayAt(bays, u) {
    for (const b of bays) if (u <= b.u1 + 1e-6) return b;
    return bays[bays.length - 1];
  }

  /** The strip's paving: a grid over u (samples) and v (2.5 m at most), risers where bays meet, skirts at the ends. Flights are left open. */
  function floor(out, F, bays, key, ownKerb, flights) {
    const vEnd = (u) => Math.max(0.05, F.w(u) - 0.02);
    const across = (u, b) => {
      const v0 = b.type === 'flush' ? 0 : b.v0;
      const w = vEnd(u);
      const n = Math.max(1, Math.ceil((w - v0) / 2.5));
      const vs = [];
      for (let k = 0; k <= n; k++) vs.push(v0 + ((w - v0) * k) / n);
      return vs;
    };
    const p = (u, v) => out.P(u, v, floorAt(F, bays, u, v, ownKerb));
    for (const b of bays) {
      if (b.type === 'fall') continue;
      const cuts = F.cuts(b.u0, b.u1);
      for (const [fu, half] of flights) {
        for (const e of [fu - half, fu + half]) if (e > b.u0 + 0.01 && e < b.u1 - 0.01) cuts.push(e);
      }
      cuts.sort((x, y) => x - y);
      let wMax = 0;
      for (const u of cuts) wMax = Math.max(wMax, vEnd(u) - (b.type === 'flush' ? 0 : b.v0));
      const n = Math.max(1, Math.ceil(wMax / 2.5));
      for (let i = 0; i < cuts.length - 1; i++) {
        const ua = cuts[i], ub = cuts[i + 1];
        if (ub - ua < 0.005) continue;
        const um = (ua + ub) / 2;
        const f = flights.find(([fu, half]) => um > fu - half && um < fu + half);
        const v0 = b.type === 'flush' ? 0 : b.v0;
        const grid = (u) => {
          if (f) {
            const top = f[2] * 0.3;
            const w = Math.max(top + 0.05, vEnd(u));
            return [top, w];
          }
          const vs = [];
          for (let k = 0; k <= n; k++) vs.push(v0 + ((vEnd(u) - v0) * k) / n);
          return vs;
        };
        const va = grid(ua), vb = grid(ub);
        for (let k = 0; k < va.length - 1; k++) out.quad(p(ua, va[k]), p(ub, vb[k]), p(ub, vb[k + 1]), p(ua, va[k + 1]), UP, key, true);
        // Where the floor stands above the ground at the host's foot, close the edge down to it.
        const wa = va[va.length - 1], wb = vb[vb.length - 1];
        const ga = F.ground.heightAt(...F.at(ua, wa + 0.1)), gb = F.ground.heightAt(...F.at(ub, wb + 0.1));
        const ya = floorAt(F, bays, ua, wa, ownKerb), yb = floorAt(F, bays, ub, wb, ownKerb);
        if (ya > ga + 0.1 || yb > gb + 0.1) {
          const o = F.out(um);
          out.quad(out.P(ua, wa, Math.min(ga, ya) - SKIRT), out.P(ub, wb, Math.min(gb, yb) - SKIRT), out.P(ub, wb, yb), out.P(ua, wa, ya), [o[0], 0, o[1]], key);
        }
        // The front band of a terrace or substruction bay, at street level, in front of its wall.
        if ((b.type === 'terrace' || b.type === 'subs') && !f) {
          const q = (u, v) => out.P(u, v, Math.max(F.top(u), F.ground.heightAt(...F.at(u, v)) + LIFT));
          out.quad(q(ua, 0), q(ub, 0), q(ub, b.front), q(ua, b.front), UP, key, true);
        }
        // Own kerb where the street has no footway.
        if (ownKerb && F.run.samples[0].foot === 0 && b.type === 'flush') {
          out.quad(out.P(ua, 0, F.top(ua) - 0.02), out.P(ub, 0, F.top(ub) - 0.02), out.P(ub, 0, F.top(ub) + KERB), out.P(ua, 0, F.top(ua) + KERB),
            negOut(F, ua, ub), 'travertine');
        }
      }
    }
    // Risers between bays whose floors differ, facing the lower side.
    for (let k = 1; k < bays.length; k++) {
      const u = bays[k].u0;
      const A = bays[k - 1], B = bays[k];
      if (A.type === 'fall' && B.type === 'fall') continue;
      if (A.type === 'fall' || B.type === 'fall') {
        const live = A.type === 'fall' ? B : A, sign = A.type === 'fall' ? -1 : 1;
        const t = F.along(u);
        const vs = across(u, live);
        for (let j = 0; j < vs.length - 1; j++) {
          const y = (v) => floorAt(F, [live], u, v, ownKerb), g = (v) => F.ground.heightAt(...F.at(u, v)) - SKIRT;
          out.quad(out.P(u, vs[j], g(vs[j])), out.P(u, vs[j + 1], g(vs[j + 1])), out.P(u, vs[j + 1], y(vs[j + 1])), out.P(u, vs[j], y(vs[j])), [t[0] * sign, 0, t[1] * sign], key);
        }
        continue;
      }
      const v0 = Math.max(A.type === 'flush' ? 0 : A.v0, B.type === 'flush' ? 0 : B.v0);
      const w = vEnd(u);
      const t = F.along(u);
      const n = Math.max(1, Math.ceil((w - v0) / 2.5));
      for (let j = 0; j < n; j++) {
        const v1 = v0 + ((w - v0) * j) / n, v2 = v0 + ((w - v0) * (j + 1)) / n;
        const ya1 = floorAt(F, [A], u, v1, ownKerb), ya2 = floorAt(F, [A], u, v2, ownKerb);
        const yb1 = floorAt(F, [B], u, v1, ownKerb), yb2 = floorAt(F, [B], u, v2, ownKerb);
        if (Math.abs(ya1 - yb1) < 0.01 && Math.abs(ya2 - yb2) < 0.01) continue;
        const sign = ya1 + ya2 > yb1 + yb2 ? 1 : -1; // faces the lower bay
        out.quad(out.P(u, v1, Math.min(ya1, yb1) - 0.02), out.P(u, v2, Math.min(ya2, yb2) - 0.02),
          out.P(u, v2, Math.max(ya2, yb2)), out.P(u, v1, Math.max(ya1, yb1)), [t[0] * sign, 0, t[1] * sign], key);
      }
    }
    // Skirts at the run's two ends, down below the ground.
    for (const [u, sign, b] of [[0, -1, bays[0]], [F.L, 1, bays[bays.length - 1]]]) {
      if (b.type === 'fall') continue;
      const t = F.along(u);
      const vs = across(u, b);
      const all = (b.type === 'terrace' || b.type === 'subs') ? [0].concat(vs) : vs;
      for (let j = 0; j < all.length - 1; j++) {
        const v1 = all[j], v2 = all[j + 1];
        const y = (v) => floorAt(F, bays, u, v, ownKerb);
        const g = (v) => F.ground.heightAt(...F.at(u, v)) - SKIRT;
        out.quad(out.P(u, v1, g(v1)), out.P(u, v2, g(v2)), out.P(u, v2, y(v2)), out.P(u, v1, y(v1)), [t[0] * sign, 0, t[1] * sign], key);
      }
    }
  }

  function negOut(F, ua, ub) {
    const a = F.out(ua), b = F.out(ub);
    return [-(a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2];
  }

  /** Flights of steps on the raised stretches: at their ends, every 20 m (walk) or 30 m (terrace) and at doors. [u, half, risers, bay] */
  function flightsOf(F, bays, doors) {
    const flights = [];
    let k = 0;
    while (k < bays.length) {
      if (bays[k].type === 'flush') { k++; continue; }
      let j = k;
      while (j + 1 < bays.length && bays[j + 1].type !== 'flush') j++;
      const u0 = bays[k].u0, u1 = bays[j].u1;
      const terrace = bays.slice(k, j + 1).some((b) => b.type !== 'walk');
      const half = terrace ? 0.75 : 0.6;
      const every = terrace ? 30 : 20;
      const want = [u0 + END_CLEAR + half, u1 - END_CLEAR - half];
      for (let u = u0 + every; u < u1 - every / 2; u += every) want.push(u);
      for (const d of doors) if (d > u0 && d < u1) want.push(d);
      for (const u of want) {
        if (u - half < u0 || u + half > u1) continue;
        if (flights.some((f) => Math.abs(f[0] - u) < 2 * half + 1)) continue;
        const b = bayAt(bays, u);
        const n = Math.ceil((b.level - F.top(u)) / STEP_MAX - 1e-6);
        if (n < 1 || n * 0.3 + 0.3 > F.w(u) - 0.1) continue; // no room: the walk is reached from its ends
        flights.push([u, half, n, b]);
      }
      k = j + 1;
    }
    return flights;
  }

  /** K24 walls of the raised bays, split round the flights. */
  function walls(out, F, bays, flights, kind) {
    const facing = RK.of(kind).ashlar ? 'travertine' : 'tufa';
    // Walls bay by bay, split round the flights.
    for (const b of bays) {
      if (b.type === 'flush') continue;
      let parts = [[b.u0, b.u1]];
      for (const [u, half] of flights) {
        const next = [];
        for (const [a, c] of parts) {
          if (u + half <= a || u - half >= c) { next.push([a, c]); continue; }
          if (u - half > a) next.push([a, u - half]);
          if (u + half < c) next.push([u + half, c]);
        }
        parts = next;
      }
      const foot = (v) => (u) => F.ground.heightAt(...F.at(u, v)) - 1.2;
      const lvl = () => b.level;
      for (const [a, c] of parts) {
        if (c - a < 0.05) continue;
        if (b.type === 'walk') {
          out.block(a, c, 0, b.v0, foot(0), lvl, facing, 'fts');
        } else if (b.type === 'terrace') {
          out.block(a, c, b.front, b.front + 0.6, foot(b.front), () => b.level - 0.2, 'tufa', 'fs');
          out.block(a, c, b.front - 0.1, b.v0, () => b.level - 0.2, lvl, 'travertine', 'fts');
          out.block(a, c, b.front, b.front + 0.3, lvl, () => b.level + 0.9, 'tufa', 'fbts');
        } else {
          substruction(out, F, b, a, c);
          out.block(a, c, b.front, b.front + 0.3, lvl, () => b.level + 0.9, 'brick', 'fbts');
        }
      }
    }
    for (const [u, half, n, b] of flights) flight(out, F, bays, u, half, n, b);
  }

  /** The faced K24 bays over [a, c] of a substruction bay, scaled to its height. */
  function substruction(out, F, b, a, c) {
    const len = c - a;
    const n = Math.max(1, Math.round(len / 4));
    const H = b.level - b.top;
    for (let i = 0; i < n; i++) {
      const u0 = a + (len * i) / n, u1 = a + (len * (i + 1)) / n;
      const p0 = F.at(u0, b.front), p1 = F.at(u1, b.front);
      const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
      const ax = [(p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l];
      const forward = ax[1] * F.out((u0 + u1) / 2)[0] - ax[0] * F.out((u0 + u1) / 2)[1] < 0; // model +Y must face the street
      const o = forward ? p0 : p1;
      const dir = forward ? ax : [-ax[0], -ax[1]];
      out.model('K24_retaining', 'substruction_bay_0400', [o[0], b.top, o[1]], dir, [l / 4, 1, H / 6], true);
    }
    const p = F.at(c, b.front), q = F.at(Math.max(a, c - 0.9), b.front);
    const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    const ax = [(p[0] - q[0]) / l, (p[1] - q[1]) / l];
    const forward = ax[1] * F.out(c)[0] - ax[0] * F.out(c)[1] < 0;
    out.model('K24_retaining', 'substruction_end_0090', [(forward ? q : p)[0], b.top, (forward ? q : p)[1]], forward ? ax : [-ax[0], -ax[1]], [1, 1, H / 6], true);
  }

  /** A straight flight from the street edge up into the walk: n risers of at most 0.2, treads 0.3. */
  function flight(out, F, bays, u, half, n, b) {
    const ys = F.top(u);
    const rise = (b.level - ys) / n;
    const u0 = u - half, u1 = u + half;
    const t = F.along(u);
    const key = 'travertine';
    for (let k = 1; k <= n; k++) {
      const v0 = (k - 1) * 0.3, v1 = k * 0.3;
      const y = ys + rise * k, yPrev = ys + rise * (k - 1);
      const lo = () => Math.min(ys, F.ground.heightAt(...F.at(u, v0))) - 0.3;
      out.block(u0, u1, v0, v1, lo, () => y, 'basalt_wear', 't');
      out.quad(out.P(u0, v0, yPrev - 0.02), out.P(u1, v0, yPrev - 0.02), out.P(u1, v0, y), out.P(u0, v0, y), negOut(F, u0, u1), key);
      // The cheeks: the walk on each side stands higher than this step.
      for (const [uc, sign] of [[u0, 1], [u1, -1]]) {
        const top = Math.max(b.level, b.level + (b.type !== 'walk' && v0 < b.front + 0.3 ? 0.9 : 0));
        out.quad(out.P(uc, v0, y), out.P(uc, v1, y), out.P(uc, v1, top), out.P(uc, v0, top), [t[0] * sign, 0, t[1] * sign], key);
      }
    }
  }

  /**
   * A fall from the street: the street's edge carried down to the ground and a parapet on it. Where a building
   * stands close behind the strip (under PARAPET_MIN) its wall and shop fronts close the edge and awnings stand
   * there, so no parapet; and it leaves a gap at each door (`doors`, u values), so openings stay reachable.
   */
  /** A flight down from the street edge at u towards the host, risers of 0.2 at most while the strip is wide enough. */
  function stepsDown(out, F, u) {
    const drop = F.top(u) - F.hostG(u);
    const w = F.w(u);
    if (drop < RISE.walk || w < PARAPET_MIN) return;
    const n = Math.max(1, Math.min(Math.ceil(drop / 0.2), Math.floor((w - 0.2) / 0.3)));
    const rise = drop / n, half = DOOR_HALF, ys = F.top(u);
    const t = F.along(u);
    for (let k = 1; k <= n; k++) {
      const v0 = (k - 1) * 0.3, v1 = k * 0.3 + (k === n ? 0.3 : 0), y = ys - rise * k;
      out.block(u - half, u + half, v0, v1, (uu) => F.ground.heightAt(...F.at(uu, v0)) - 0.3, () => y, 'basalt_wear', 't');
    }
  }

  const PARAPET_MIN = 1.5, DOOR_GAP = DOOR_HALF + 0.8;
  function parapet(out, F, doors) {
    const S = F.S;
    const segs = [];
    let cur = null;
    for (const s of S) {
      const fall = s.hostG - s.top < -RISE.walk && (!doors || s.w >= PARAPET_MIN);
      if (fall && !cur) cur = [s.u, s.u];
      else if (fall) cur[1] = s.u;
      else if (cur) { segs.push(cur); cur = null; }
    }
    if (cur) segs.push(cur);
    for (const [a, c] of segs) {
      let a0 = Math.max(0, a - 1), c0 = Math.min(F.L, c + 1);
      // split at the doors
      const spans = [[a0, c0]];
      for (const d of doors || []) {
        for (let i = spans.length - 1; i >= 0; i--) {
          const [x, y] = spans[i];
          if (d + DOOR_GAP <= x || d - DOOR_GAP >= y) continue;
          spans.splice(i, 1, ...[[x, d - DOOR_GAP], [d + DOOR_GAP, y]].filter(([p, q]) => q - p >= 1));
        }
      }
      for (const [x, y] of spans) {
        out.block(x, y, 0, 0.3, (uu) => F.ground.heightAt(...F.at(uu, 0.3)) - 0.5, (uu) => F.top(uu) + 0.9, 'travertine', 'fbts');
      }
      // steps down from the street edge to the door, in each gap
      for (const d of doors || []) if (d > a0 && d < c0) stepsDown(out, F, d);
    }
  }

  // ------------------------------------------------------------------ rows (K20, K21)
  /**
   * Spans along the host's face from u0 to u1 that are free of clearances, cut into groups of 5 to 10
   * bays with a 2.4 passage between when longer than 40 m. Returns [[ua, ub], ...] in u.
   */
  function rowSpans(F, blockedAt, rand) {
    const free = [];
    let cur = null;
    const step = 0.5;
    for (let u = 0; u <= F.L + 1e-6; u += step) {
      const ok = !blockedAt(u, F.w(u));
      if (ok && !cur) cur = [u, u];
      else if (ok) cur[1] = u;
      else if (cur) { free.push(cur); cur = null; }
    }
    if (cur) free.push(cur);
    return free;
  }

  /** Lays bays of `module`, stretched 15% either way to fit, over [a, c]: [[ua, ub], ...], or [] if fewer than `min` fit. */
  function bayCuts(a, c, module, min) {
    const len = c - a;
    let n = Math.max(1, Math.round(len / module));
    if (len / n > module * 1.15) n++;
    if (len / n < module * 0.85) n--;
    if (n < min) return [];
    const size = Math.min(module * 1.15, len / n);
    const out = [];
    for (let i = 0; i < n; i++) out.push([a + size * i, a + size * (i + 1)]);
    return out;
  }

  /** A bay's frame on the host face: origin, along (model +X), length, and whether it runs with u. */
  function faceFrame(F, ua, ub, inset) {
    const p0 = F.at(ua, F.w(ua) - (inset || 0)), p1 = F.at(ub, F.w(ub) - (inset || 0));
    const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const ax = [(p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l];
    const o = F.out((ua + ub) / 2);
    // model +Y (Blender) is ay = (ax.z, -ax.x) and must point back to the street, against `o`.
    const forward = ax[1] * o[0] - ax[0] * o[1] < 0;
    return forward ? { o: p0, ax, l, forward } : { o: p1, ax: [-ax[0], -ax[1]], l, forward };
  }

  /** The height a row bay stands on: the highest floor under its footprint. */
  function rowBase(F, bays, ua, ub, depth) {
    let y = -Infinity;
    for (const u of [ua, (ua + ub) / 2, ub]) {
      const w = F.w(u);
      for (const v of [w, Math.max(0, w - depth)]) y = Math.max(y, floorAt(F, bays, u, v, false));
    }
    return y;
  }

  function tabernae(out, F, bays, blockedAt, rand, timber, D) {
    let wMin = Infinity;
    for (const s of F.S) wMin = Math.min(wMin, s.w);
    // Where awnings are common the row is cut back by their reach so they fit in front of it (medium: as before).
    const depth = clamp(wMin - CLEAR - (D.awnings > 1 ? AWNING : 0), 1.8, 4.0);
    if (wMin - depth < CLEAR - 0.01) return false;
    const front = wMin - depth - CLEAR; // free ground between the row and the clear lane
    const m = 'K20_leanto';
    let any = false;
    for (const [a, c] of rowSpans(F, blockedAt, rand)) {
      for (const group of groups(a, c, 3.6, rand)) {
        const cuts = bayCuts(group[0], group[1] - 0.3, 3.6, 2);
        if (cuts.length < 2) continue;
        any = true;
        (out.rows = out.rows || []).push([cuts[0][0], cuts[cuts.length - 1][1] + 0.3]);
        const frames = cuts.map(([ua, ub]) => Object.assign(faceFrame(F, ua, ub), { ua, ub, y: rowBase(F, bays, ua, ub, depth) }));
        for (const f of frames) {
          out.model(m, timber ? 'timber_bay_0360' : 'bay_0360', [f.o[0], f.y, f.o[1]], f.ax, [f.l / 3.6, depth / 3.0, 1]);
          const sx = f.l / 3.6, open = f.l - (timber ? 0.2 : 0.3) * sx;
          const fo = [f.o[0] + f.ax[0] * (timber ? 0.2 : 0.3) * sx + f.ax[1] * depth, f.o[1] + f.ax[1] * (timber ? 0.2 : 0.3) * sx - f.ax[0] * depth];
          const r = rand();
          const shut = r < 0.25 * D.shut, counter = !shut && rand() < Math.min(0.8, D.counters / 3);
          const awning = rand() < Math.min(0.9, 0.2 * D.awnings) && front >= AWNING - 0.01;
          if (shut) out.model(m, 'shutter_0330', [fo[0], f.y + 0.15, fo[1]], f.ax, [open / 3.3, 1, 1]);
          if (counter && open > 2) {
            const sh = open - 3.3;
            out.model(m, 'counter', [fo[0] + f.ax[0] * sh, f.y + 0.15, fo[1] + f.ax[1] * sh], f.ax);
          }
          if (awning) out.model(m, 'awning_0300', [fo[0], f.y, fo[1]], f.ax, [open / 3.3, 1, 1], false);
          // Goods in front of an open shop on a busy street, under the awning (never drawn at medium density).
          if (D.stalls > 1 && !shut && front >= 0.6 && rand() < Math.min(0.6, 0.2 * (D.stalls - 1))) {
            const part = rand() < 0.5 ? 'amphora_stack' : rand() < 0.5 ? 'crate_stack' : 'barrels';
            wallProp(out, F, bays, 'K19_street_clutter', part, (f.ua + f.ub) / 2, [1, 1, 1], part !== 'amphora_stack', depth);
          }
        }
        // the closing party wall at the far end of the row (in model +X)
        const last = frames.reduce((p, q) => (q.forward ? (q.ub > p.ub ? q : p) : (q.ua < p.ua ? q : p)));
        const e = [last.o[0] + last.ax[0] * last.l, last.o[1] + last.ax[1] * last.l];
        out.model(m, timber ? 'timber_end_0020' : 'end_0030', [e[0], last.y, e[1]], last.ax, [1, depth / 3.0, 1]);
      }
    }
    if (any) {
      out.rowDepth = depth;
      out.owner = 'fill-auto-' + F.run.id;
    }
    return any;
  }

  /** Groups of 5 to 10 bays with a 2.4 passage between, for spans over 40 m. */
  function groups(a, c, module, rand) {
    if (c - a <= 40) return [[a, c]];
    const out = [];
    let u = a;
    while (c - u > 2 * module) {
      const n = 5 + Math.floor(rand() * 6);
      const end = Math.min(c, u + n * module);
      out.push([u, c - end < 2 * module ? c : end]);
      if (c - end < 2 * module) break;
      u = end + 2.4;
    }
    return out;
  }

  function portico(out, F, bays, blockedAt, rand, kind) {
    let wMin = Infinity;
    for (const s of F.S) wMin = Math.min(wMin, s.w);
    const depth = clamp(wMin - 0.3, 3.0, 5.0);
    if (wMin < 3.3) return false;
    const m = 'K21_portico';
    const arcade = RK.of(kind).arcaded;
    const terrace = !arcade && (F.run.host.record.storeys || 0) >= 3 && rand() < 1 / 3;
    const span = arcade ? 'arcade_span_0400' : terrace ? 'terrace_span_0400' : 'span_0400';
    const pier = arcade ? 'arcade_pier' : 'pier';
    let any = false;
    // A portico runs the whole face or not at all: only clearances at the ends cut it.
    const spans = rowSpans(F, blockedAt, rand);
    if (!spans.length) return false;
    const a = spans[0][0], c = spans[spans.length - 1][1];
    for (const [s0, s1] of [[a, c]]) {
      const cuts = bayCuts(s0, s1, 4.0, 3);
      if (cuts.length < 3) continue;
      any = true;
      const frames = cuts.map(([ua, ub]) => Object.assign(faceFrame(F, ua, ub), { ua, ub, y: rowBase(F, bays, ua, ub, depth) }));
      frames.forEach((f, i) => {
        out.model(m, span, [f.o[0], f.y, f.o[1]], f.ax, [f.l / 4.0, depth / 4.0, 1]);
        if (i) {
          // a pier at the joint with the bay before, at the higher of the two floors
          const prev = frames[i - 1];
          const at = f.forward ? f.o : [f.o[0] + f.ax[0] * f.l, f.o[1] + f.ax[1] * f.l];
          out.model(m, pier, [at[0], Math.max(f.y, prev.y), at[1]], f.ax, [1, depth / 4.0, 1]);
        }
      });
      // End piers at both ends, 0.9 along from the end inwards.
      for (const f of [frames[0], frames[frames.length - 1]]) {
        const startOfRow = f === frames[0] ? f.forward : !f.forward;
        const o = startOfRow ? f.o : [f.o[0] + f.ax[0] * (f.l - 0.9), f.o[1] + f.ax[1] * (f.l - 0.9)];
        out.model(m, 'end_0090', [o[0], f.y, o[1]], f.ax, [1, depth / 4.0, 1]);
        if (terrace) {
          const t = startOfRow ? f.o : [f.o[0] + f.ax[0] * (f.l - 0.3), f.o[1] + f.ax[1] * (f.l - 0.3)];
          out.model(m, 'terrace_end_0030', [t[0], f.y, t[1]], f.ax, [1, depth / 4.0, 1]);
        }
        if (frames.length === 1) break;
      }
    }
    if (any) out.rowDepth = depth;
    return any;
  }

  // ------------------------------------------------------------------ props and furniture
  /** A wall-backed prop at u: origin on the host face, +Y out to the street. */
  function wallProp(out, F, bays, file, part, u, s, solid, inset) {
    const w = F.w(u);
    const p = F.at(u, w - 0.02 - (inset || 0)); // `inset`: stands against a row's front, that far off the host wall
    const o = F.out(u);
    const ax = [o[1], -o[0]]; // then ay = (ax.z, -ax.x) = -o, back to the street
    out.model(file, part, [p[0], floorAt(F, bays, u, w - 0.3, false) - 0.02, p[1]], ax, s, solid);
  }

  /** A free-standing prop at (u, v), turned with the street. */
  function freeProp(out, F, bays, file, part, u, v, solid) {
    const p = F.at(u, v);
    const o = F.out(u);
    out.model(file, part, [p[0], floorAt(F, bays, u, v, false) - 0.02, p[1]], [o[1], -o[0]], [1, 1, 1], solid);
  }

  /** Guard stones at the two ends of a run, 0.15 in from the kerb line. */
  function guards(out, F, bays) {
    for (const u of [0.6, F.L - 0.6]) {
      const b = bayAt(bays, u);
      if (b.type !== 'flush') continue;
      freeProp(out, F, bays, 'K19_street_clutter', 'guard_stone', u, 0.3, true);
    }
  }

  /** K19's props by variant, one every 4 to 8 m by seed, in the wall-side part beyond the clear lane. */
  function props(out, F, bays, blockedAt, rand, variant, doors, D) {
    if (variant === 'apron') return;
    const C = 'K19_street_clutter';
    guards(out, F, bays);
    const room = (u) => F.w(u) - Math.max(0, bayAt(bays, u).v0); // the flat width
    const steep = (u) => Math.abs(F.top(Math.min(F.L, u + 1)) - F.top(Math.max(0, u - 1))) / 2 > 0.08;
    // Door steps and benches beside doors (domestic).
    if (variant === 'domestic') {
      for (const d of doors) {
        if (room(d) < 1.0) continue;
        wallProp(out, F, bays, C, 'door_step', d, [1, 1, 1], true);
        for (const side of [-1, 1]) {
          const u = d + side * (DOOR_HALF + 1.1);
          if (u > 1.5 && u < F.L - 1.5 && room(u) >= 1.0 && !blockedAt(u, F.w(u))) wallProp(out, F, bays, C, 'bench_0200', u, [1, 1, 1], true);
        }
      }
    }
    const every = variant === 'plain' ? 12 : 4;
    let u = 3 + rand() * 4;
    let clearTo = -Infinity; // the market variant keeps its props from overlapping: the far end of the last one
    while (u < F.L - 2) {
      const r = room(u);
      if (r >= 1.0 && !blockedAt(u, F.w(u)) && u > clearTo) {
        const wallOnly = r < 1.5 || steep(u);
        const pick = rand();
        if (variant === 'market') {
          const placed = marketProp(out, F, bays, u, r, wallOnly, pick, rand, D);
          if (placed) clearTo = u + placed;
        } else if (variant === 'plain' || variant === 'domestic') {
          if (variant === 'plain') {
            wallProp(out, F, bays, C, 'bench_0200', u, [1, 1, 1], true);
            // a vendor's stall between the benches where the quarter is busy (grand streets keep their trade out)
            if (D.stalls > 1 && !wallOnly && r >= CLEAR + 1.3 && rand() < 0.15 * (D.stalls - 1)) freeProp(out, F, bays, C, 'stall', Math.min(F.L - 2.5, u + 6), F.w(u) - 0.75, false);
          }
        } else if (variant === 'earth') {
          if (pick < 0.5) wallProp(out, F, bays, C, 'amphora_group', u, [1, 1, 1], false);
          else freeProp(out, F, bays, C, 'rubble_heap', u, F.w(u) - 0.6, false);
        } else if (pick < 0.3) wallProp(out, F, bays, C, 'amphora_group', u, [1, 1, 1], false);
        else if (pick < 0.5) wallProp(out, F, bays, C, 'bench_0200', u, [1, 1, 1], true);
        else if (pick < 0.65 && !wallOnly && r >= CLEAR + 1.1) freeProp(out, F, bays, C, 'dolium', u, F.w(u) - 0.65, true);
        else if (pick < 0.8 && !wallOnly && r >= CLEAR + 1.3) freeProp(out, F, bays, C, 'stall', u, F.w(u) - 0.75, false);
        else if (!wallOnly && r >= CLEAR + 1.1) freeProp(out, F, bays, C, 'rubble_heap', u, F.w(u) - 0.6, false);
      }
      u += (every === 12 ? 12 : every + rand() * 4) / (variant === 'plain' && D.clutter > 1 ? Math.sqrt(D.clutter) : D.clutter);
    }
  }

  /**
   * One prop of the busy-street mix at u, by `pick` (0 to 1): stalls, carts, stacked amphorae, crates, barrels,
   * with the old trade props at their old rate. Returns how far it reaches along the street (m), or 0 if the room
   * is too narrow for the one picked. Free-standing props need `r` clear of the lane; the rest stand at the wall.
   */
  function marketProp(out, F, bays, u, r, wallOnly, pick, rand, D) {
    const C = 'K19_street_clutter';
    const w = F.w(u);
    const wall = (part, reach, solid) => { wallProp(out, F, bays, C, part, u, [1, 1, 1], solid); return reach; };
    const free = (part, depth, reach, solid) => {
      if (wallOnly || r < CLEAR + depth + 0.1) return 0;
      freeProp(out, F, bays, C, part, u, w - depth / 2 - 0.2, solid);
      return reach;
    };
    // weights shift towards the new goods as `stalls` rises; the sum stays 1
    const g = Math.min(0.6, 0.2 * (D.stalls - 1)); // share of the mix that is the busy-street goods
    if (pick < 1 - g) {
      const q = pick / (1 - g); // the old mix, rescaled
      if (q < 0.3) return wall('amphora_group', 1.1, false);
      if (q < 0.5) return wall('bench_0200', 2.2, true);
      if (q < 0.65) return free('dolium', 1.1, 1.2, true);
      if (q < 0.8) return free('stall', 1.3, 2.0, false);
      return free('rubble_heap', 1.0, 1.7, false);
    }
    const q = (pick - (1 - g)) / g;
    if (q < 0.30) return free('stall', 1.3, 2.0, false);
    if (q < 0.45) return free('cart', 1.1, 2.8, true);
    if (q < 0.65) return wall('amphora_stack', 1.3, false);
    if (q < 0.82) return wall('crate_stack', 1.2, true);
    return wall('barrels', 1.3, true);
  }

  /** Fountain of a margin: a wall lacus beside a monument in 3 to 5.5 m, a free one in 5.5 to 8. */
  function fountain(out, F, bays, blockedAt, ctx, host, room, furniture, run) {
    const mid = F.L / 2;
    const p = F.at(mid, F.w(mid) / 2);
    const want = furniture === 'lacus' || (!furniture && host.cls === 'monument' && room >= 3);
    if (!want || near(ctx.lacus, p, LACUS_GAP) || blockedAt(mid, F.w(mid))) return;
    const owner = out.owner;
    out.owner = 'fill-auto-' + run.id + '-lacus';
    if (room < 5.5) wallProp(out, F, bays, 'K13_lacus', 'wall', mid, [1, 1, 1], true);
    else freeProp(out, F, bays, 'K13_lacus', 'lacus', mid, Math.max(bayAt(bays, mid).v0, 0) + CLEAR + 0.8, true);
    out.owner = owner;
    ctx.lacus.push(p);
  }

  /** The walls that something can be set against on `host`: [{ a, c, o, gaps }], as `streetWalls` of world/blocks.js gives them for a house of a quarter. */
  function wallsOf(ctx, host) {
    if (!ctx.houses) {
      const blocks = ctx.plan.derivedSources && ctx.plan.derivedSources.blocks;
      ctx.houses = new Map(((blocks && blocks.buildings) || []).filter((b) => !b.vacant).map((b) => [b.lot.id, b]));
    }
    const house = ctx.houses.get(host.record.id), ring = host.record.polygon;
    if (house) return house.mon ? [] : Rome.blockfill.streetWalls(house); // the avenue fronts have no wall to spare
    if (!Array.isArray(ring)) return [];
    const sg = Rome.geom.signedArea(ring) > 0 ? 1 : -1;
    return ring.map((a, i) => {
      const c = ring[(i + 1) % ring.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const door = (host.record.doorEdges || []).includes(i);
      return { a, c, o: [((c[1] - a[1]) / l) * sg, (-(c[0] - a[0]) / l) * sg], gaps: door ? [[l / 2 - DOOR_HALF, l / 2 + DOOR_HALF]] : [] };
    });
  }

  /**
   * The place on one of `walls` behind the strip at u where `half` m to both sides is plain wall: { p, o }, on the wall with its outward normal, or null.
   * With `spare`, the middle of a shop that the house can do without.
   */
  function plainWall(F, walls, u, half, spare) {
    const q = F.at(u, F.w(u)), back = F.out(u);
    for (const w of walls) {
      const l = Math.hypot(w.c[0] - w.a[0], w.c[1] - w.a[1]) || 1, e = [(w.c[0] - w.a[0]) / l, (w.c[1] - w.a[1]) / l];
      if (w.o[0] * back[0] + w.o[1] * back[1] > -0.8) continue; // of another street
      const v = [q[0] - w.a[0], q[1] - w.a[1]], x = v[0] * e[0] + v[1] * e[1];
      if (Math.abs(v[0] * w.o[0] + v[1] * w.o[1]) > 0.6 || x < half + SHRINE.flat || x > l - half - SHRINE.flat) continue;
      const given = spare && w.gaps.find((g) => g[2] !== null && g[2] !== undefined && Math.abs(g[2] - x) < 0.11), at = given ? given[2] : x;
      if ((spare && !given) || w.gaps.some((g) => g !== given && g[1] > at - half && g[0] < at + half)) return null;
      return { p: [w.a[0] + e[0] * at, w.a[1] + e[1] * at], o: w.o };
    }
    return null;
  }

  /**
   * A K23 altar where a narrow run ends at a junction of three or more legs: at the first stretch of plain wall from the crossing, clear of doors, shops, windows
   * and the rows of lean-to shops; else in the place of a shop there, which world/blocks.js then leaves out. Returns where it stands along the run, or null.
   */
  function shrine(out, F, bays, ctx, host, room, furniture, run) {
    if (furniture === 'none') return null;
    if (!(furniture === 'shrine' || (!furniture && host.cls === 'building' && room < 3))) return null;
    let walls = null;
    for (const spare of [false, true]) for (const [node, start, dir] of [[run.startNode, 0, 1], [run.endNode, F.L, -1]]) {
      if (!node || node.streets < 3) continue;
      const corner = F.at(start, F.w(start));
      if (near(ctx.shrines, corner, SHRINE_GAP)) continue;
      walls = walls || wallsOf(ctx, host);
      for (let d = SHRINE.from; d <= Math.min(SHRINE.reach, F.L - SHRINE.from); d += 0.2) {
        const u = start + d * dir, w = F.w(u);
        if (w - bayAt(bays, u).v0 < 0.9 || (out.rows || []).some(([a, c]) => u > a - SHRINE.half && u < c + SHRINE.half)) continue;
        const at = plainWall(F, walls, u, SHRINE.half, spare);
        if (!at || barred(ctx, at.p)) continue;
        const ys = [-0.5, 0, 0.5].map((s) => floorAt(F, bays, clamp(u + s, 0, F.L), Math.max(0, w - 0.3), false));
        if (Math.max(...ys) - Math.min(...ys) > SHRINE.fall) continue;
        const owner = out.owner;
        out.owner = 'fill-auto-' + run.id + '-shrine';
        out.model('K23_compitum', 'altar', [at.p[0] + at.o[0] * 0.02, ys[1] - 0.02, at.p[1] + at.o[1] * 0.02], [-at.o[1], at.o[0]], [1, 1, 1], true);
        out.owner = owner;
        ctx.shrines.push(at.p);
        return u;
      }
    }
    return null;
  }

  /** K22 on a wide or wedge-shaped run: the floor is already laid; one focal fitting, benches, guard stones. */
  function square(out, F, bays, blockedAt, rand, ctx, furniture, D) {
    const run = F.run;
    guards(out, F, bays);
    const mid = F.L / 2;
    const w = F.w(mid), v0 = bayAt(bays, mid).v0;
    let area = 0;
    for (let k = 1; k < F.S.length; k++) area += (F.S[k].u - F.S[k - 1].u) * (F.S[k].w + F.S[k - 1].w) / 2;
    const centre = F.at(mid, (v0 + w) / 2);
    const legs = Math.max(run.startNode ? run.startNode.streets : 0, run.endNode ? run.endNode.streets : 0);
    const monument = run.host.cls === 'monument';
    const owner = out.owner;
    const focal = furniture || (
      // a crossroads takes its shrine first (a compitum), then a fountain; elsewhere the fountain
      !monument && legs >= 3 && !near(ctx.shrines, centre, SHRINE_GAP) ? 'shrine'
        : !near(ctx.lacus, centre, LACUS_GAP) ? 'lacus'
          : !monument && area >= 40 && w - v0 - CLEAR >= 5 && !near(ctx.trees, centre, TREE_GAP) && !ctx.aqueducts.some((a) => distLine(a.points, centre) < AQ_CLEAR + a.half) ? 'tree'
            : monument ? 'base' : 'none');
    if (focal === 'lacus') {
      out.owner = 'fill-auto-' + run.id + '-lacus';
      freeProp(out, F, bays, 'K13_lacus', RK.of(run.edge.kind).unpaved || RK.of(run.edge.kind).alley ? 'tufa' : 'lacus', mid, v0 + CLEAR + 0.8, true);
      ctx.lacus.push(centre);
    } else if (focal === 'shrine') {
      out.owner = 'fill-auto-' + run.id + '-shrine';
      const u = run.startNode && run.startNode.streets >= 3 ? Math.min(F.L / 2, 4) : Math.max(F.L / 2, F.L - 4);
      const big = area >= 30 && F.w(u) - v0 - CLEAR >= 4 && !!plainWall(F, wallsOf(ctx, run.host), u, SHRINE.large); // never before a door or a shop
      if (big) {
        // origin at the podium's back edge, 0.2 off the wall, steps to the street
        const p = F.at(u, F.w(u) - 0.2);
        const o = F.out(u);
        out.model('K23_compitum', 'aedicula', [p[0], floorAt(F, bays, u, F.w(u) - 2, false), p[1]], [o[1], -o[0]], [1, 1, 1], true);
      } else freeProp(out, F, bays, 'K23_compitum', 'cippus', u, (v0 + F.w(u)) / 2 + 0.3, true);
      ctx.shrines.push(centre);
    } else if (focal === 'tree') {
      freeProp(out, F, bays, 'K22_pocket_square', 'tree_pit', mid, (v0 + w) / 2 + 0.3, true);
      freeProp(out, F, bays, 'K22_pocket_square', 'tree_fig', mid, (v0 + w) / 2 + 0.3, true);
      ctx.trees.push(centre);
    } else if (focal === 'base') {
      freeProp(out, F, bays, 'K22_pocket_square', 'base', mid, (v0 + w) / 2 + 0.6, true);
    }
    out.owner = owner;
    // benches along the host wall, one per 6 m, away from the focal fitting
    for (let u = 3; u < F.L - 3; u += 6) {
      if (Math.abs(u - mid) < 3 || blockedAt(u, F.w(u))) continue;
      wallProp(out, F, bays, 'K19_street_clutter', 'bench_0200', u, [1, 1, 1], true);
      // a pocket square in a busy quarter is also a market: a stall between the benches
      const um = u + 3;
      if (D.stalls > 1 && um < F.L - 3 && Math.abs(um - mid) > 2.5 && !blockedAt(um, F.w(um)) && w - v0 >= CLEAR + 2.2 && rand() < 0.5) {
        freeProp(out, F, bays, 'K19_street_clutter', rand() < 0.35 ? 'cart' : 'stall', um, F.w(um) - 0.8, false);
      }
    }
    out.kit = 'square';
  }

  /** A junction pocket: paved cells at one level, skirt on free edges, one focal fitting. */
  function pocket(pk, ctx) {
    const g = ctx.ground;
    const cs = pk.cell;
    let level = -Infinity;
    for (const [x, z] of pk.cells) level = Math.max(level, g.heightAt(x + cs / 2, z + cs / 2) + LIFT);
    // the street's own height at the corner: never step down from the footway
    const out = new Out({ at: () => [0, 0] }, 'fill-auto-' + pk.id);
    out.kit = 'square';
    const key = 'basalt_wear';
    const set = new Set(pk.cells.map(([x, z]) => Math.round(x / cs) + ',' + Math.round(z / cs)));
    // rows of cells merged into strips
    const rows = new Map();
    for (const [x, z] of pk.cells) {
      const j = Math.round(z / cs);
      if (!rows.has(j)) rows.set(j, []);
      rows.get(j).push(Math.round(x / cs));
    }
    for (const [j, list] of rows) {
      list.sort((a, b) => a - b);
      let s = list[0], p = s;
      const flush = (a, b) => {
        const x0 = a * cs, x1 = (b + 1) * cs, z0 = j * cs, z1 = (j + 1) * cs;
        out.quad([x0, level, z0], [x1, level, z0], [x1, level, z1], [x0, level, z1], UP, key, true);
      };
      for (let k = 1; k < list.length; k++) {
        if (list[k] === p + 1) { p = list[k]; continue; }
        flush(s, p);
        s = p = list[k];
      }
      flush(s, p);
    }
    // skirts on every cell edge facing a cell that is not in the pocket
    for (const [x, z] of pk.cells) {
      const i = Math.round(x / cs), j = Math.round(z / cs);
      for (const [di, dj, n] of [[1, 0, [1, 0, 0]], [-1, 0, [-1, 0, 0]], [0, 1, [0, 0, 1]], [0, -1, [0, 0, -1]]]) {
        if (set.has((i + di) + ',' + (j + dj))) continue;
        const ax = di === 1 ? (i + 1) * cs : di === -1 ? i * cs : null;
        const az = dj === 1 ? (j + 1) * cs : dj === -1 ? j * cs : null;
        const a = ax !== null ? [ax, j * cs] : [i * cs, az];
        const b = ax !== null ? [ax, (j + 1) * cs] : [(i + 1) * cs, az];
        out.quad([a[0], g.heightAt(a[0], a[1]) - SKIRT, a[1]], [b[0], g.heightAt(b[0], b[1]) - SKIRT, b[1]], [b[0], level, b[1]], [a[0], level, a[1]], n, key);
      }
    }
    // focal fitting at the cell farthest from the pocket's edge
    let best = null;
    for (const [x, z] of pk.cells) {
      let d = Infinity;
      for (const [x2, z2] of pk.cells) {
        // distance to the nearest edge cell
        const i2 = Math.round(x2 / cs), j2 = Math.round(z2 / cs);
        if (set.has((i2 + 1) + ',' + j2) && set.has((i2 - 1) + ',' + j2) && set.has(i2 + ',' + (j2 + 1)) && set.has(i2 + ',' + (j2 - 1))) continue;
        d = Math.min(d, Math.hypot(x - x2, z - z2));
      }
      if (!best || d > best.d) best = { d, x: x + cs / 2, z: z + cs / 2 };
    }
    const c = [best.x, best.z];
    const ax = [-pk.out[1], pk.out[0]];
    const monument = pk.hosts.every((h) => h.cls === 'monument');
    const shrineHere = !monument && pk.legs >= 3 && !near(ctx.shrines, c, SHRINE_GAP) && best.d >= 1.2;
    if (!shrineHere && !near(ctx.lacus, c, LACUS_GAP) && best.d >= 1.2) {
      out.owner = 'fill-auto-' + pk.id + '-lacus';
      // a roomy pocket gets the larger round fountain, a small one the slab basin
      if (best.d >= 3.6 && pk.area >= 55) out.fountain([c[0], level - 0.02, c[1]], Math.min(2.3, best.d - 0.9));
      else out.model('K13_lacus', 'lacus', [c[0], level - 0.02, c[1]], ax);
      ctx.lacus.push(c);
    } else if (shrineHere) {
      out.owner = 'fill-auto-' + pk.id + '-shrine';
      out.model('K23_compitum', pk.area >= 30 && best.d >= 3 ? 'aedicula' : 'cippus', [c[0], level - 0.02, c[1]], ax);
      ctx.shrines.push(c);
    } else if (!monument && pk.area >= 40 && best.d >= 2.5 && !near(ctx.trees, c, TREE_GAP)) {
      out.model('K22_pocket_square', 'tree_pit', [c[0], level - 0.02, c[1]], ax);
      out.model('K22_pocket_square', 'tree_fig', [c[0], level - 0.02, c[1]], ax);
      ctx.trees.push(c);
    }
    return out;
  }

  // ------------------------------------------------------------------ index and draw
  function centreOf(it) {
    if (it.m || it.fountain) return [it.o[0], it.o[2]];
    const v = it.v;
    return [(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][2] + v[1][2] + v[2][2]) / 3];
  }

  /**
   * Everything the fill draws, for a plan with its road network built: { runs, pockets, pieces,
   * cover, standins }. A piece is the drawables of one run in one chunk: { id, chunk: [col, row],
   * record: { id }, items, sig }.
   */
  function index(plan, ground) {
    const shapes = shapesOf(plan);
    const found = EF.build(plan.roads, shapes);
    // Fill lines act as lanes with no footway: runs only, no junction pockets.
    const lines = plan.records('filllines').filter((r) => Array.isArray(r.points) && r.points.length >= 2 && r.points.every(Rome.schema.isPoint))
      .map((r) => ({ id: r.id, points: r.points, width: r.width || 1, kind: r.surface === 'ground' ? 'terrena' : 'vicus', paving: r.surface === 'ground' ? 'terrena' : undefined, grade: 'D' }));
    if (lines.length) found.runs.push(...EF.build(Rome.roadnet.build(lines, [], []), shapes).runs);
    const isPoint = Rome.schema.isPoint;
    const ctx = {
      plan, ground, lacus: [], shrines: [], trees: [],
      passages: Rome.geom.passages(plan.records('landmarks')).map((l) => [l.position[0], l.position[1], l.half])
        .concat(plan.records('gates').filter((g) => isPoint(g.position)).map((g) => [g.position[0], g.position[1], 0])),
      aqueducts: plan.records('aqueducts').filter((a) => a.structure !== 'underground' && Array.isArray(a.points) && a.points.every(isPoint))
        .map((a) => ({ points: a.points, half: (a.width || 2) / 2 })),
    };
    const outs = [];
    for (const pk of found.pockets) if (plan.built(pk.corner[0], pk.corner[1], 40)) outs.push(pocket(pk, ctx)); // pockets first: they are at junctions, where the shrines belong
    for (const run of found.runs) {
      if (!run.samples.some((s) => plan.built(s.x, s.z, 40))) continue;
      const o = buildRun(run, ctx);
      if (o) outs.push(o);
    }
    const pieces = new Map();
    const cover = [];
    const standins = new Map();
    const compita = Rome.compita;
    if (compita) compita.clear('fills');
    for (const o of outs) {
      cover.push(...o.cover);
      for (const it of o.items) {
        if (!standins.has(it.owner)) {
          const what = /-lacus$/.test(it.owner) ? 'lacus' : /-shrine$/.test(it.owner) ? 'shrine' : o.kit;
          const words = WORDS[what] || WORDS.margin;
          standins.set(it.owner, { id: it.owner, kit: what, title: words[0], category: words[1], description: words[2], grade: 'D' });
        }
        const [x, z] = centreOf(it);
        if (compita && it.p === 'altar' && it.m === 'K23_compitum') it.shrine = compita.add('fills', plan, x, z, it.owner);
        const col = plan.chunkCol(x), row = plan.chunkRow(z);
        const id = it.owner + '@' + col + ',' + row;
        if (!pieces.has(id)) pieces.set(id, { id, col, row, record: { id: it.owner }, items: [], sig: 0 });
        const p = pieces.get(id);
        p.items.push(it);
        const a = it.m || it.fountain ? it.o : it.v[0];
        p.sig = (p.sig * 31 + Math.round(a[0] * 100) * 7 + Math.round(a[1] * 100) * 13 + Math.round(a[2] * 100)) >>> 0;
      }
    }
    if (Rome.derived) for (const p of pieces.values()) Rome.derived.pack(p);
    return { runs: found.runs, pockets: found.pockets, pieces: Array.from(pieces.values()), cover, standins };
  }

  const NO_AO = undefined;
  const ALTAR_PANEL = { x0: -0.6, x1: 0.6, y0: 1.58, y1: 2.42, v: 0.058 }; // the white field of K23_altar's painted panel, and the letters' plane
  /** Draws piece `piece` into `mb`. `surf(key)` gives a palette colour with its texture; `grade` the grade colour. */
  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    for (const it of piece.items) {
      mb.owner('fills', it.owner);
      if (it.fountain) {
        mb.solid = solid && it.solid;
        Rome.emitters.fountain(mb, it, surf, grade);
        continue;
      }
      if (!it.m) {
        mb.solid = solid;
        mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
        continue;
      }
      const model = Rome.models.get(it.m);
      const parts = model && model[it.p];
      if (!parts) continue;
      mb.solid = solid && it.solid;
      if (it.m === 'K13_lacus') Rome.emitters.lacus(mb, it, surf, grade);
      mb.solid = solid && it.solid;
      const [ox, oy, oz] = it.o, [ax, az] = it.ax, [bx, bz] = it.ay, [sx, sy, sz] = it.s;
      const clay = Rome.blockfill.kit.tileOf('ordinary', hash(it.owner || '')); // a row of shops or a portico is roofed as one
      for (const part of parts) {
        const base = surf(part.key === 'tile' ? clay : part.key);
        const p = part.positions, ix = part.indices, ao = part.ao;
        const v = (i, k) => {
          const along = p[i * 3] * sx, out = -p[i * 3 + 2] * sy;
          const q = [ox + ax * along + bx * out, oy + p[i * 3 + 1] * sz, oz + az * along + bz * out];
          if (ao) q[3] = ao[k] / 255;
          return q;
        };
        for (let k = 0; k < ix.length; k += 3) mb.raw(v(ix[k], k), v(ix[k + 1], k + 1), v(ix[k + 2], k + 2), base, grade);
      }
      if (it.m === 'K23_compitum' && SHRINE_LAMP[it.p]) { // a lamp before the Lares, seen after dark
        const [a, y, out] = SHRINE_LAMP[it.p];
        Rome.emitters.oilLamp(mb, ox + ax * a * sx + bx * out * sy, oy + y * sz, oz + az * a * sx + bz * out * sy, 1.3, surf, grade);
      }
      if (it.m === 'K23_compitum' && it.p === 'altar' && mb.detail === 'near') {
        const P = (x, y, w) => [ox + ax * x + bx * w, oy + y, oz + az * x + bz * w];
        Rome.compita.garland(mb, P, [-0.72, 2.66, 0.1], [0.72, 2.66, 0.1], 0.17, surf, grade);
        Rome.compita.garland(mb, P, [-0.46, 0.97, 0.73], [0.46, 0.97, 0.73], 0.2, surf, grade);
        Rome.devotion.shrine(mb, P, surf, grade, hash(it.owner || '') + Math.round(ox * 10), { y: 1.2, v: 0.5, half: 0.4, lamp: 0.3, foot: 0.95, scale: 1.3 });
        mb.spot({ t: 'shrine', x: ox + bx * 0.5, y: oy, z: oz + bz * 0.5, dx: bx, dz: bz });
      }
      if (it.shrine && !(Rome.lod && Rome.lod.cheap(piece))) {
        Rome.compita.letters(mb, it.shrine, ALTAR_PANEL, ALTAR_PANEL.v, (x, y, w) => [ox + ax * x + bx * w, oy + y, oz + az * x + bz * w], it.ay, surf, grade);
      }
    }
    mb.solid = solid;
    return NO_AO;
  }

  /** The stand-in record of an automatic piece, for the crosshair: { id, title, category, description, grade }. */
  function standin(plan, id) {
    return plan.fill && plan.fill.standins.get(id);
  }

  Object.assign(EF, { index, draw, standin, WORDS });
})(window.Rome);
