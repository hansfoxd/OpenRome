/**
 * Roads: draws the edges and junctions of the road network (plan/roadnet.js)
 * into a chunk's MeshBuilder. The road kinds are
 * K01b to K01g (via publica, monumental via, clivus, gate throat, glareata and
 * terrena, footpath) and K01j (rural road); `KINDS` says what each kind draws.
 *
 * Every sample of an edge is a cross-section, level across the street. Its
 * height is that of the highest of the ground under the centreline and under
 * each edge, so the paving is never buried. Most of the ground has been levelled
 * to the street (tools/ground.js); where it still falls away,
 * the outer edge always reaches down to it, and `margins` says what stands
 * against that edge: an earth bank, or a retaining wall with a parapet and
 * steps. The drawn ground is not exactly the height
 * field, so beside a street it can also stand above the edge: there a kerb
 * goes up to it, as beside a square (`up` in `margins`), or its cut edge would
 * hang open over the paving. From the middle out the section is:
 *
 *   carriageway   great blocks of basalt, with two wheel tracks where they are worn paler (tracks 0.6 m
 *                 wide, 1.4 m apart); a single colour where it is narrow; small stones on a lane
 *                 (`small` in plan/roadkinds.js); down the middle of an alley a shallow gutter of darker stone (`drain`)
 *   kerb          travertine, 0.2 m wide and 0.2 m high, the inner edge of the footway
 *   footway       raised 0.2 m, to the street's outer edge; none on a lane under 3.4 m wide
 *
 * A junction is one polygon filling the space between the mouths of the edges
 * that meet there, with the kerbs carried round its corners on a small radius
 * and a footway outside them. Stepping stones (0.4 by 0.6 by 0.2 m) lie across
 * the legs of one junction in five and here and there along a lane under 6.5 m wide (`STONES`): they belong to towns
 * without sewers. What the footway before a house is paved with was its owner's choice (world/footways.js).
 * Nothing is drawn of a route through a square (`iter`, K01h); a street that ends at one ends on a sill of travertine.
 * Callers mark the builder solid, so the paving is walkable and the kerbs are
 * climbed as steps (a step up of 0.25 m or less is walkable).
 */
(function (Rome) {
  'use strict';

  const LIFT = 0.06; // paving above the highest ground it covers
  const KERB = 0.2; // kerb width and height, and the footway's rise
  const SKIRT = 0.35; // how far the outer edge reaches down, at least
  const BURY = 0.25; // and how far below the ground at its foot
  const BANK = { from: 0.35, slope: 0.5, reach: 3.5, step: 0.25 }; // an earth bank: from this drop of the ground below the paving, 1 in 2 (walkable), as far out as this
  const WALL = { from: 1.2, min: 3, thick: 0.3, high: 0.9, faced: 0.8 }; // a parapet: from this drop, on this many samples in a row; an edge higher than `faced` is faced with stone
  const STEPS = { every: 12, min: 6, rise: 0.2, tread: 0.3, max: 24 }; // flights down a wall: samples between two, shortest wall with one, and their steps
  const UPSTAND = { from: 0.02, wide: 0.2, out: 0.05 }; // a kerb against higher ground: from this much of the drawn ground over the edge, this wide; the ground is read this far outside the edge
  const FLUSH_LIFT = 0.045; // paving inside a square: 1.5 cm above the square's own paving (ground + 0.03), so no edge shows
  const WAY_OUT = 0.1; // how steeply a street climbs from a square's paving to the ground outside it
  const FLUSH_MARGIN = 0.4; // m, travertine edge stones along the flush carriageway
  const SILL = 0.4; // m, the edge stone across the end of a street that goes on as a route through a square
  const TRACK = [0.4, 1.0]; // a wheel track runs from 0.4 to 1.0 m either side of the axis
  const STONE = [0.2, 0.3]; // half length along and half width across a stepping stone
  const GUTTER = { half: 0.24, floor: 0.09, deep: 0.04 }; // down the middle of an alley: half its width, half that of its floor, and how far that lies under the paving
  const STONE_EVERY = 10; // samples (about 20 m) between the places along a lane where stepping stones may lie
  const STONES = { along: 1 / 6, junction: 1 / 5 }; // the share of those places, and of the junctions, that have them

  /**
   * Height of paving at each sample of an edge, from the ground; cached on the edge, and apart from it (`h0`) for the
   * ground as it was before it was shaped in the editor (`Terrain.laid`), which the houses along it were laid out for.
   */
  function heights(edge, terrain) {
    const key = terrain.asLaid ? 'h0' : 'h';
    if (edge[key]) return edge[key];
    const h = new Float32Array(edge.samples.length);
    for (let i = 0; i < h.length; i++) {
      const s = edge.samples[i];
      let m = terrain.heightAt(s.x, s.z);
      for (const t of [s.half, -s.half]) m = Math.max(m, terrain.heightAt(s.x + s.nx * t, s.z + s.nz * t));
      if (s.flush && Number.isFinite(s.paved)) m = Math.max(m, s.paved); // in a paved square: never under the paving
      h[i] = m + (s.flush ? FLUSH_LIFT : LIFT);
      if (isTrack(edge)) h[i] = terrain.meshHeightAt ? terrain.meshHeightAt(s.x, s.z) : terrain.heightAt(s.x, s.z); // it is the ground
    }
    if (!(KINDS[edge.kind] || {}).stairs && !isTrack(edge)) onSquares(edge.samples, h);
    if ((KINDS[edge.kind] || {}).stairs) {
      // the ends lie on the ground in the middle, not on its highest side, so the first step is no higher than the others
      for (const i of [0, h.length - 1]) h[i] = Math.min(h[i], terrain.heightAt(edge.samples[i].x, edge.samples[i].z) + FLUSH_LIFT);
      landings(h);
    }
    return (edge[key] = h);
  }

  /**
   * A square is paved flat, whatever the ground under it does (world/squares.js), so a street in it lies on that paving and
   * not on the rise of the ground towards a building beside it. It climbs only on its last metres before it leaves the square.
   */
  function onSquares(S, h) {
    const n = h.length, level = (i) => (S[i].flush && Number.isFinite(S[i].paved) ? S[i].paved + FLUSH_LIFT : null);
    const climb = new Float64Array(n); // how far above the paving the way out has it
    for (const [from, to, by] of [[0, n, 1], [n - 1, -1, -1]]) {
      let top = -Infinity; // the way out, going down to the square
      for (let i = from; i !== to; i += by) {
        const v = level(i);
        if (v === null) { top = h[i]; continue; }
        if (i !== from) top -= Math.hypot(S[i].x - S[i - by].x, S[i].z - S[i - by].z) * WAY_OUT;
        climb[i] = Math.max(climb[i], top - v);
      }
    }
    for (let i = 0; i < n; i++) if (level(i) !== null) h[i] = Math.min(h[i], level(i) + climb[i]);
  }

  /**
   * Gives a stairway its landings: each flight reaches the height of its last sample one sample early, so that the last 2 m
   * are level. Heights only go up, so the steps never dip under the ground, and both ends keep theirs.
   */
  function landings(h) {
    const last = h.length - 1, count = Math.max(1, Math.round(last / STAIR.flight));
    for (let f = 0; f < count; f++) {
      const i0 = Math.round((last * f) / count), i1 = Math.round((last * (f + 1)) / count);
      const up = h[i1] >= h[i0], lo = up ? i0 : i1, hi = up ? i1 : i0, dir = up ? 1 : -1, n = i1 - i0 - 1;
      if (n < 2) continue;
      for (let k = 1; k <= n; k++) h[lo + dir * k] = Math.max(h[lo + dir * k], h[lo] + ((h[hi] - h[lo]) * k) / n);
    }
  }

  /** Height of the ground at the foot of something: the lower of the drawn ground and the height field, which differ on twisted ground. */
  function footAt(terrain, x, z) {
    const h = terrain.heightAt(x, z);
    return terrain.meshHeightAt ? Math.min(h, terrain.meshHeightAt(x, z)) : h;
  }

  /** Bare ground: nothing the terrain is cut under (buildings, squares, other streets, the fill's floors) and no open water. */
  function bare(terrain, x, z) {
    if (terrain.covered && terrain.covered(x, z)) return false;
    const waters = terrain.plan && terrain.plan.records ? terrain.plan.records('waters') : [];
    return !waters.some((w) => w.state === 'open' && Array.isArray(w.polygon) && w.polygon.length >= 3 && Rome.geom.pointInRing(x, z, w.polygon));
  }

  /**
   * What stands against the outer edge on each side of an edge, cached on it: { 1: M, -1: M } by side, M with, per sample,
   *   lip    height of the outer edge
   *   foot   height of the ground below it
   *   low    the same, or lower: as far below the edge as the ground lies half way to the samples on either side, if that is more
   *   bank   how far out the earth bank against it reaches, m; 0 for none
   *   wall   1 where a parapet stands on it
   *   steps  for the segment to the next sample: the number of steps of a flight down through the parapet; 0 for none
   *   up     how far above the edge the kerb against higher ground reaches, m; 0 where the drawn ground is not above it
   * A bank is laid where it comes down on bare ground within BANK.reach, else the drop is a wall. Both stop one sample
   * short of the ends, so a junction's corner stays open.
   */
  function margins(edge, terrain) {
    if (edge.margins) return edge.margins;
    const S = edge.samples, h = heights(edge, terrain), n = S.length;
    const out = {};
    for (const side of [1, -1]) {
      const M = (out[side] = { lip: new Float32Array(n), foot: new Float32Array(n), bank: new Float32Array(n), wall: new Uint8Array(n), steps: new Uint8Array(n), up: new Float32Array(n), low: new Float32Array(n) });
      const at = (i, v) => [S[i].x + S[i].nx * side * (S[i].half + v), S[i].z + S[i].nz * side * (S[i].half + v)];
      const over = (i, j) => proud(terrain, at(i, UPSTAND.out), at(j, UPSTAND.out), (M.lip[i] + M.lip[j]) / 2); // the ground over the edge at i, or half way to j
      const under = (i, j) => { const a = at(i, UPSTAND.out), b = at(j, UPSTAND.out); return (M.lip[i] + M.lip[j]) / 2 - footAt(terrain, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }; // and under it
      for (let i = 0; i < n; i++) {
        M.lip[i] = h[i] + (S[i].foot > 0 ? KERB : 0);
        M.foot[i] = footAt(terrain, ...at(i, 0.05));
        const drop = h[i] - M.foot[i];
        if (i === 0 || i === n - 1 || drop < BANK.from) continue;
        let clear = 0; // bare ground this far out
        for (let v = BANK.step; v <= BANK.reach; v += BANK.step) {
          const p = at(i, v);
          if (!bare(terrain, p[0], p[1])) break;
          clear = v;
          if (M.lip[i] - v * BANK.slope <= footAt(terrain, p[0], p[1])) { M.bank[i] = v; break; }
        }
        if (!M.bank[i] && drop >= WALL.from && clear >= WALL.thick + BANK.step) M.wall[i] = 1;
      }
      for (let i = 0; i < n; i++) {
        M.up[i] = upstand(Math.max(over(i, i), over(i, Math.max(i - 1, 0)), over(i, Math.min(i + 1, n - 1))));
        M.low[i] = M.lip[i] - Math.max(M.lip[i] - M.foot[i], under(i, Math.max(i - 1, 0)), under(i, Math.min(i + 1, n - 1)));
      }
      for (let i = 0; i < n; i++) {
        if (!M.wall[i]) continue;
        let j = i;
        while (j < n && M.wall[j]) j++;
        const len = j - i;
        if (len < WALL.min) M.wall.fill(0, i, j);
        else if (len >= STEPS.min) {
          const count = Math.max(1, Math.round(len / STEPS.every));
          for (let k = 0; k < count; k++) {
            const q = Math.floor(i + (len * (k + 0.5)) / count) - (len % 2 ? 0 : 1);
            if (q > i && q + 1 < j - 1) M.steps[q] = flightAt(M, q, at, terrain);
          }
        }
        for (let q = i; q + 1 < j; q++) if (!M.steps[q] && onWayIn(terrain, at(q, 0), at(q + 1, 0))) M.steps[q] = flightAt(M, q, at, terrain);
        i = j;
      }
    }
    return (edge.margins = out);
  }

  /** How far the drawn ground half way between a and b ([x, z], just outside an edge) stands above `lip`; 0 where the ground is cut away there. */
  function proud(terrain, a, b, lip) {
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    if (terrain.covered && terrain.covered(x, z)) return 0;
    return (terrain.meshHeightAt ? terrain.meshHeightAt(x, z) : terrain.heightAt(x, z)) - lip;
  }

  /** How far above an edge the kerb against ground that stands `over` m above it reaches: 0 for none, else as the wall beside a square. */
  function upstand(over) {
    return over > UPSTAND.from ? Rome.squares.wallTop(0, over) : 0;
  }

  /**
   * The kerb against higher ground from P to Q, points [x, y, z] on an outer edge with `oa` and `ob` [x, z] pointing out of
   * the street there: it stands `ua` and `ub` above them. Its face to the street, its top and its back, which goes into the
   * ground; an end where `capA` or `capB` says so. It is not solid: the ground is walked on where the height field has it.
   */
  function drawUpstand(mb, P, Q, ua, ub, oa, ob, terrain, stone, grade, capA, capB) {
    const W = UPSTAND.wide, solid = mb.solid;
    const up = (p, y) => [p[0], p[1] + y, p[2]], back = (p, o, y) => [p[0] + o[0] * W, y, p[2] + o[1] * W];
    const foot = (p, o, top) => Math.min(top, footAt(terrain, p[0] + o[0] * W, p[2] + o[1] * W)) - BURY;
    const ta = P[1] + ua, tb = Q[1] + ub, n = [(oa[0] + ob[0]) / 2, 0, (oa[1] + ob[1]) / 2];
    mb.solid = false;
    quad(mb, up(P, ua), up(Q, ub), up(Q, -0.02), up(P, -0.02), [-n[0], 0, -n[2]], stone, grade);
    if (mb.detail !== 'far') {
      const fa = foot(P, oa, ta), fb = foot(Q, ob, tb);
      quad(mb, up(P, ua), up(Q, ub), back(Q, ob, tb), back(P, oa, ta), UP, stone, grade);
      quad(mb, back(P, oa, ta), back(Q, ob, tb), back(Q, ob, fb), back(P, oa, fa), n, stone, grade);
      const along = [Q[0] - P[0], 0, Q[2] - P[2]];
      if (capA && ua > 0) quad(mb, up(P, ua), back(P, oa, ta), back(P, oa, fa), up(P, -0.02), [-along[0], 0, -along[2]], stone, grade);
      if (capB && ub > 0) quad(mb, up(Q, ub), back(Q, ob, tb), back(Q, ob, fb), up(Q, -0.02), along, stone, grade);
    }
    mb.solid = solid;
  }

  /** True where the way in to a landmark (its `approach`) crosses the edge from a to b: a flight goes down there. */
  function onWayIn(terrain, a, b) {
    const recs = terrain.plan && terrain.plan.records ? terrain.plan.records('landmarks') : [], isPoint = Rome.schema.isPoint;
    const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return recs.some((r) => Array.isArray(r.approach) && r.approach.every(isPoint)
      && r.approach.some((p, i, way) => i > 0 && side(a, b, way[i - 1]) * side(a, b, p) < 0 && side(way[i - 1], p, a) * side(way[i - 1], p, b) <= 0));
  }

  /** How many steps a flight from segment i down to bare ground takes, straight out from the wall; 0 if it has no room. */
  function flightAt(M, i, at, terrain) {
    const top = Math.min(M.lip[i], M.lip[i + 1]);
    for (let k = 1; k <= STEPS.max; k++) {
      let ground = 0; // in the middle of the flight
      for (const q of [at(i, k * STEPS.tread), at(i + 1, k * STEPS.tread)]) {
        if (!bare(terrain, q[0], q[1])) return 0;
        ground += footAt(terrain, q[0], q[1]) / 2;
      }
      if (top - (k + 1) * STEPS.rise <= ground) return k;
    }
    return 0;
  }

  /**
   * The outer edge of segment i on one side, down to the ground, and what stands against it (`margins`). `shut`: how high a
   * wall of the street's own already stands on that edge (the cheek of a stairway), m; a kerb against higher ground is only
   * drawn where it has to be higher than that.
   */
  function drawMargin(mb, edge, terrain, i, side, mat, grade, shut) {
    const M = margins(edge, terrain)[side];
    const S = edge.samples, a = S[i], b = S[i + 1], j = i + 1;
    const A = (v, y) => [a.x + a.nx * side * (a.half + v), y, a.z + a.nz * side * (a.half + v)];
    const B = (v, y) => [b.x + b.nx * side * (b.half + v), y, b.z + b.nz * side * (b.half + v)];
    const lateral = [a.nx * side, 0, a.nz * side], back = [-lateral[0], 0, -lateral[2]];
    const la = M.lip[i], lb = M.lip[j];
    const ga = Math.min(la - SKIRT, M.low[i] - BURY), gb = Math.min(lb - SKIRT, M.low[j] - BURY);
    const far = mb.detail === 'far'; // only the edge itself is seen from there
    const parapet = (k) => k >= 0 && k < S.length - 1 && M.wall[k] && M.wall[k + 1] && !M.steps[k];
    if (far || !parapet(i)) {
      const high = Math.max(la - M.foot[i], lb - M.foot[j]) > WALL.faced && !M.bank[i] && !M.bank[j];
      quad(mb, A(0, la), B(0, lb), B(0, gb), A(0, ga), lateral, high ? mat.wall : Rome.roadkinds.of(edge.kind).unpaved ? mat.earth : mat.skirt, grade);
    }
    const ua = M.up[i], ub = M.up[j];
    if (Math.max(ua, ub) > Math.max(shut || 0, !far && parapet(i) ? WALL.high : 0)) {
      const stone = Rome.roadkinds.of(edge.kind).unpaved ? mat.earth : Math.max(ua, ub) > WALL.faced ? mat.wall : mat.kerb;
      drawUpstand(mb, A(0, la), B(0, lb), ua, ub, [lateral[0], lateral[2]], [b.nx * side, b.nz * side], terrain, stone, grade, i === 0, j === S.length - 1);
    }
    if (far) return;
    if (M.bank[i] || M.bank[j]) {
      const floors = mb.floors;
      mb.floors = true; // made ground, which paint may cover
      const toe = (P, v) => { const p = P(v, 0); p[1] = footAt(terrain, p[0], p[2]) - 0.04; return p; };
      const top = 0.03; // the edge stands this far proud of the earth
      // Where the bank ends, it runs out against the foot of the edge.
      if (!M.bank[j]) mb.tri(A(0, la - top), toe(A, M.bank[i]), B(0, M.foot[j]), 0, 1, 0, mat.bank, grade);
      else if (!M.bank[i]) mb.tri(B(0, lb - top), toe(B, M.bank[j]), A(0, M.foot[i]), 0, 1, 0, mat.bank, grade);
      else quad(mb, A(0, la - top), B(0, lb - top), toe(B, M.bank[j]), toe(A, M.bank[i]), UP, mat.bank, grade);
      mb.floors = floors;
    }
    const T = WALL.thick, H = WALL.high;
    if (parapet(i)) {
      const fa = Math.min(ga, footAt(terrain, A(T, 0)[0], A(T, 0)[2]) - BURY), fb = Math.min(gb, footAt(terrain, B(T, 0)[0], B(T, 0)[2]) - BURY);
      quad(mb, A(T, la + H), B(T, lb + H), B(T, fb), A(T, fa), lateral, mat.wall, grade);
      quad(mb, A(0, la + H), B(0, lb + H), B(0, lb - 0.02), A(0, la - 0.02), back, mat.wall, grade);
      quad(mb, A(0, la + H), B(0, lb + H), B(T, lb + H), A(T, la + H), UP, mat.kerb, grade);
      if (!parapet(i - 1)) quad(mb, A(0, la + H), A(T, la + H), A(T, fa), A(0, fa), [-a.tx, 0, -a.tz], mat.wall, grade);
      if (!parapet(i + 1)) quad(mb, B(0, lb + H), B(T, lb + H), B(T, fb), B(0, fb), [b.tx, 0, b.tz], mat.wall, grade);
    }
    const n = M.steps[i], y0 = Math.min(la, lb);
    for (let k = 1; k <= n; k++) {
      const v0 = (k - 1) * STEPS.tread, v1 = k * STEPS.tread, y = y0 - k * STEPS.rise;
      const low = (P, v) => { const p = P(v, 0); return Math.min(y, footAt(terrain, p[0], p[2])) - BURY; };
      quad(mb, A(v0, y), B(v0, y), B(v1, y), A(v1, y), UP, mat.track, grade);
      const under = k === n ? Math.min(low(A, v1), low(B, v1)) : y - STEPS.rise;
      quad(mb, A(v1, y), B(v1, y), B(v1, under), A(v1, under), lateral, mat.kerb, grade);
      quad(mb, A(v0, y), A(v1, y), A(v1, low(A, v1)), A(v0, low(A, v0)), [-a.tx, 0, -a.tz], mat.wall, grade);
      quad(mb, B(v0, y), B(v1, y), B(v1, low(B, v1)), B(v0, low(B, v0)), [b.tx, 0, b.tz], mat.wall, grade);
    }
  }

  function quad(mb, a, b, c, d, n, base, grade) {
    mb.tri(a, b, c, n[0], n[1], n[2], base, grade);
    mb.tri(a, c, d, n[0], n[1], n[2], base, grade);
  }

  const UP = [0, 1, 0];

  /**
   * What each road kind draws. `tracks`: worn wheel tracks;
   * `stones`: stepping stones; `steps`: treads and risers where it is steep
   * (a clivus); `ditch`: loose shoulders and a ditch edge; `ruts`: earth ruts;
   * `worn`: nothing here, for the ruts are in the ground itself (`isTrack`).
   */
  const KINDS = {};
  for (const k of Rome.roadkinds.names) KINDS[k] = Rome.roadkinds.TABLE[k].draw; // plan/roadkinds.js
  const STEP_RISE = 0.2; // riser of a clivus step, m; steps from this grade up
  const STEP_GRADE = 0.07;
  const STEP_IN = 0.004; // the end of a tread that is seen from the street stands this far inside the carriageway's edge
  const STAIR = { rise: 0.25, flight: 8 }; // a public stairway: its highest riser, m, and the samples from one landing to the next (a landing is the last of them)
  const CHEEK = { thick: 0.35, high: 0.6 }; // the low walls along both sides of a stairway, inside its width

  /** Whether an edge is a rural road worn into the ground (plan/roadkinds.js, `worn`). */
  const isTrack = (edge) => edge.worn;

  /** The carriageway material: from the record's paving (basalt by default). */
  function surface(edge, mat) {
    const paving = edge.record.paving;
    if (paving === 'munita_slab') return mat.slab;
    if (paving === 'glareata' || edge.kind === 'glareata') return mat.gravel;
    if (paving === 'terrena' || edge.kind === 'terrena') return mat.earth;
    if (!paving) { // no paving named: the kind's own (a footpath is gravel)
      const own = Rome.roadkinds.of(edge.kind).surface;
      if (edge.kind === 'footpath') return mat.path; // light beaten gravel, not the dark road gravel
      if (own === 'gravel') return mat.gravel;
      if (own === 'earth') return mat.earth;
    }
    return edge.width <= Rome.roadkinds.of(edge.kind).small ? mat.lane : mat.carriage;
  }

  /**
   * How much of the gravel is worn off across a road of half width c: [place, 0 to 1] from the middle outwards, 1 being the
   * natural ground at the edge. Carts wear two tracks, feet the middle of a path. The shader draws it (`romeGravel` in
   * render/textures.js), which reads it from the fourth number of a point.
   */
  function wornAcross(edge, c) {
    const rim = Math.min(0.8, c * 0.4);
    if (edge.kind === 'footpath' || c < 1.5) return [[0, 0.5], [c - rim, 0.12], [c, 1]];
    return [[0, 0.1], [0.4, 0.15], [0.7, 0.48], [1, 0.15], [c - rim * 0.8, 0.15], [c, 1]].filter((p, i, all) => i === all.length - 1 || p[0] < c - 0.2);
  }

  /** The lanes across a carriageway of half width c: [from, to, material, bare at `from`, bare at `to`, sunk at `from`, sunk at `to`]; bare for gravel only, sunk (m) for a gutter. */
  function lanesOf(edge, c, mat, flush) {
    const k = KINDS[edge.kind] || KINDS.vicus;
    let base = surface(edge, mat);
    if (flush && base === mat.lane) base = mat.carriage; // over a square even a lane has the blocks of the streets
    // Through a paved square the street is flush with it: plain basalt between travertine edge stones, no tracks or kerb
    if (flush && c >= 1.5 && !k.ruts && !k.ditch && !k.drain && !k.edges) return [[-c, -c + FLUSH_MARGIN, mat.kerb], [-c + FLUSH_MARGIN, c - FLUSH_MARGIN, base], [c - FLUSH_MARGIN, c, mat.kerb]];
    if (base === mat.gravel || base === mat.path) {
      const half = wornAcross(edge, c), all = half.slice(1).reverse().map(([t, w]) => [-t, w]).concat(half);
      return all.slice(1).map((p, i) => [all[i][0], p[0], base, all[i][1], p[1]]);
    }
    if (k.ruts) return [[-c, -0.9, base], [-0.9, -0.3, mat.rut], [-0.3, 0.3, base], [0.3, 0.9, mat.rut], [0.9, c, base]];
    if (k.edges && c >= 0.9) return [[-c, -c + 0.3, mat.pathEdge], [-c + 0.3, c - 0.3, base], [c - 0.3, c, mat.pathEdge]]; // worn margins
    if (k.ditch) return [[-c, -c + 0.8, mat.shoulder], [-c + 0.8, c - 0.8, base], [c - 0.8, c, mat.shoulder]];
    if (k.drain) {
      const { half: w, floor: f, deep: d } = GUTTER, no = undefined;
      return [[-c, -w, base], [-w, -f, mat.gutter, no, no, 0, d], [-f, f, mat.wet, no, no, d, d], [f, w, mat.gutter, no, no, d, 0], [w, c, base]];
    }
    if (k.tracks && c >= 1.3) {
      return [[-c, -TRACK[1], base], [-TRACK[1], -TRACK[0], mat.track], [-TRACK[0], TRACK[0], base],
        [TRACK[0], TRACK[1], mat.track], [TRACK[1], c, base]];
    }
    return [[-c, c, base]];
  }

  /** A stepping stone standing on a surface at height y, centred (x, z), long axis (ux, uz). */
  function stone(mb, x, z, y, ux, uz, mat, grade, lo = -0.02) {
    const vx = -uz, vz = ux;
    const at = (a, b, h) => [x + ux * a + vx * b, y + h, z + uz * a + vz * b];
    const [la, lb] = STONE;
    const hi = KERB;
    quad(mb, at(-la, -lb, hi), at(la, -lb, hi), at(la, lb, hi), at(-la, lb, hi), UP, mat.stone, grade);
    quad(mb, at(-la, -lb, lo), at(la, -lb, lo), at(la, -lb, hi), at(-la, -lb, hi), [-vx, 0, -vz], mat.stone, grade);
    quad(mb, at(la, lb, lo), at(-la, lb, lo), at(-la, lb, hi), at(la, lb, hi), [vx, 0, vz], mat.stone, grade);
    quad(mb, at(la, -lb, lo), at(la, lb, lo), at(la, lb, hi), at(la, -lb, hi), [ux, 0, uz], mat.stone, grade);
    quad(mb, at(-la, lb, lo), at(-la, -lb, lo), at(-la, -lb, hi), at(-la, lb, hi), [-ux, 0, -uz], mat.stone, grade);
  }

  /** Stepping stones across a carriageway: one in the middle and one near each kerb. */
  function stones(mb, c, x, z, nx, nz, y, mat, grade, foot) {
    if (c < 1.5) return;
    const ux = -nz, uz = nx; // along the street
    for (const t of [-(c - 0.35), 0, c - 0.35]) stone(mb, x + nx * t, z + nz * t, y, ux, uz, mat, grade, foot);
  }

  /** Whether stepping stones lie at (x, z), one of the places they may: Rome had sewers under its streets, so few did (`share`). The Forum Romanum keeps its own. */
  const stepped = (terrain, x, z, share) => Rome.footways.roll((Math.imul(Math.round(x * 2), 374761393) ^ Math.imul(Math.round(z * 2), 668265263)) | 0, 5) < share || Rome.footways.kept(terrain, x, z);

  /** First and last sample of the climb of a stairway: its low walls stand from the one to the other. */
  function climb(edge, h) {
    const S = edge.samples, steep = (i) => Math.abs(h[i + 1] - h[i]) > STEP_GRADE * Math.hypot(S[i + 1].x - S[i].x, S[i + 1].z - S[i].z);
    let from = 0, to = S.length - 1;
    // the ground may roll a little at the foot: the climb proper begins where a metre is gained over two segments
    while (from < to - 2 && !(steep(from) && Math.abs(h[from + 2] - h[from]) > 1)) from++;
    while (to > from + 2 && !(steep(to - 1) && Math.abs(h[to] - h[to - 2]) > 0.8)) to--;
    return [from, to];
  }

  /** The low wall on one side of segment i of a stairway, from below the ground to CHEEK.high over the line of the steps. */
  function drawCheek(mb, a, b, ha, hb, side, ends, terrain, mat, grade) {
    const T = CHEEK.thick, H = CHEEK.high;
    const at = (s, h, v, y) => [s.x + s.nx * side * (s.half - v), h + y, s.z + s.nz * side * (s.half - v)];
    const foot = (s, h) => { const p = at(s, h, -0.05, 0); return Math.min(-SKIRT, footAt(terrain, p[0], p[2]) - BURY - h); };
    const out = [a.nx * side, 0, a.nz * side], back = [-out[0], 0, -out[2]], fa = foot(a, ha), fb = foot(b, hb);
    quad(mb, at(a, ha, T, H), at(b, hb, T, H), at(b, hb, T, -0.05 - STAIR.rise), at(a, ha, T, -0.05 - STAIR.rise), back, mat.wall, grade); // down to the lowest tread: going down they lie a riser under this line
    quad(mb, at(a, ha, -0.01, H), at(b, hb, -0.01, H), at(b, hb, -0.01, fb), at(a, ha, -0.01, fa), out, mat.wall, grade);
    quad(mb, at(a, ha, T, H), at(b, hb, T, H), at(b, hb, -0.01, H), at(a, ha, -0.01, H), UP, mat.kerb, grade);
    if (ends[0]) quad(mb, at(a, ha, T, H), at(a, ha, -0.01, H), at(a, ha, -0.01, fa), at(a, ha, T, fa), [-a.tx, 0, -a.tz], mat.wall, grade);
    if (ends[1]) quad(mb, at(b, hb, T, H), at(b, hb, -0.01, H), at(b, hb, -0.01, fb), at(b, hb, T, fb), [b.tx, 0, b.tz], mat.wall, grade);
  }

  /** One piece of an edge: samples i0 to i1. */
  function drawPiece(mb, piece, terrain, mat, grade) {
    const { edge, i0, i1 } = piece;
    if (edge.unseen || isTrack(edge)) return;
    const S = edge.samples, h = heights(edge, terrain), far = mb.detail === 'far';
    const kind = KINDS[edge.kind] || KINDS.vicus;
    const last = S.length - 2;
    const stair = kind.stairs ? climb(edge, h) : null;
    const ways = mat.ways ? Rome.footways.of(edge, terrain) : null;
    for (let i = i0; i < i1; i++) {
      const a = S[i], b = S[i + 1], ha = h[i], hb = h[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const P = (s, hh, t, y) => [s.x + s.nx * t, hh + y, s.z + s.nz * t];
      // Each lane runs from its place at a to its place at b, so a throat narrows it smoothly. Far off the lanes are one: a wheel track is half a pixel there.
      const lanes = (s) => (far ? [[-s.carriage, s.carriage, surface(edge, mat)]] : lanesOf(edge, s.carriage, mat, s.flush));
      const la = lanes(a), lb0 = lanes(b);
      const k0 = b.carriage / (a.carriage || 1);
      const lb = lb0.length === la.length ? lb0 : la.map((l) => [l[0] * k0, l[1] * k0, ...l.slice(2)]);
      // A gutter runs out level with the paving where the street ends, and over a square or a slab.
      const sunk = (j) => kind.drain && !S[j].flush && j > (edge.gateStart || edge.sillStart ? 1 : 0) && j < S.length - (edge.gateEnd || edge.sillEnd ? 2 : 1), da = sunk(i) ? 1 : 0, db = sunk(i + 1) ? 1 : 0;
      // A gate threshold: the first or last 2 m is a slab.
      const threshold = (edge.gateStart && i === 0) || (edge.gateEnd && i === last);
      const steps = !far && kind.steps && Math.abs(hb - ha) / len > STEP_GRADE ? Math.ceil(Math.abs(hb - ha) / (kind.stairs ? STAIR.rise : STEP_RISE)) : 0;
      la.forEach(([t0, t1, base, w0, w1, d0 = 0, d1 = 0], k) => {
        const m = threshold ? mat.slab : base;
        const loose = w0 !== undefined && !threshold;
        const G = (s, hh, t, w, d = 0) => { const p = P(s, hh, t, d ? -d : 0); if (loose) p.push(1 - w); return p; }; // of gravel, with how bare it is
        const [u0, u1] = [lb[k][0], lb[k][1]];
        if (!steps && ((edge.sillStart && i === 0) || (edge.sillEnd && i === last))) {
          const first = edge.sillStart && i === 0, f = first ? Math.min(0.5, SILL / len) : 1 - Math.min(0.5, SILL / len);
          const mix = (p, q) => p.map((v, c) => v + (q[c] - v) * f);
          const A0 = G(a, ha, t0, w0), B0 = G(b, hb, u0, w0), B1 = G(b, hb, u1, w1), A1 = G(a, ha, t1, w1), M0 = mix(A0, B0), M1 = mix(A1, B1);
          const sill = (...ps) => quad(mb, ...ps.map((p) => p.slice(0, 3)), UP, mat.kerb, grade), way = (...ps) => quad(mb, ...ps, UP, m, grade);
          (first ? sill : way)(A0, M0, M1, A1);
          (first ? way : sill)(M0, B0, B1, M1);
          return;
        }
        if (!steps) {
          quad(mb, G(a, ha, t0, w0, d0 * da), G(b, hb, u0, w0, d0 * db), G(b, hb, u1, w1, d1 * db), G(a, ha, t1, w1, d1 * da), UP, m, grade);
          return;
        }
        // Treads, each level, with a riser at its upper end: the edge of a step is flush with the ramp's low side.
        const dir = hb > ha ? -1 : 1; // riser faces down the slope
        for (let j = 0; j < steps; j++) {
          const f0 = j / steps, f1 = (j + 1) / steps;
          const lv = ha + (hb - ha) * f1; // the tread's own level: the last one meets the next sample
          const at = (f, t, tb) => {
            const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
            const nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f;
            const tt = t + (tb - t) * f;
            return [x + nx * tt, 0, z + nz * tt];
          };
          const q = (f, t, tb, y) => { const v = at(f, t, tb); v[1] = y; return v; };
          quad(mb, q(f0, t0, u0, lv), q(f1, t0, u0, lv), q(f1, t1, u1, lv), q(f0, t1, u1, lv), UP, m, grade);
          // The riser below this tread: from the level of the tread before it (the sample's own height at the first).
          const prev = j > 0 ? ha + (hb - ha) * (j / steps) : ha;
          quad(mb, q(f0, t0, u0, prev), q(f0, t1, u1, prev), q(f0, t1, u1, lv), q(f0, t0, u0, lv), [a.tx * dir, 0, a.tz * dir], kind.stairs ? mat.kerb : mat.track, grade);
          // The end of the tread at each edge of the carriageway: the kerb, the outer edge and the walls along a street follow the
          // ramp from sample to sample, and the tread lies up to a riser off it. Going down it lies below the ramp, and the gap
          // shows from the street, under the kerb; going up it lies above, and shows from outside where there is no footway.
          for (const [end, tt, tb, out] of [[k === 0, t0, u0, -1], [k === la.length - 1, t1, u1, 1]]) {
            if (!end || (dir < 0 && (a.foot > 0 || b.foot > 0))) continue;
            const in0 = dir > 0 ? -out * STEP_IN : 0; // seen from the street: a hair inside the edge, clear of what stands on it
            mb.tri(q(f0, tt + in0, tb + in0, prev), q(f0, tt + in0, tb + in0, lv), q(f1, tt + in0, tb + in0, lv), a.nx * out * -dir, 0, a.nz * out * -dir, kind.stairs ? mat.kerb : mat.track, grade);
          }
        }
      });
      for (const side of [1, -1]) {
        const lateral = [a.nx * side, 0, a.nz * side];
        const ca = a.carriage, cb = b.carriage, fa = a.foot, fb = b.foot;
        if (fa > 0 || fb > 0) {
          // Where a footway starts or stops (a square, a throat, an arch) it tapers to nothing over the segment,
          // kerb included, so the ground between the carriageway edge and the outer edge is never left open.
          const wa = Math.min(KERB, fa), wb = Math.min(KERB, fb);
          const ya = fa > 0 ? KERB : 0, yb = fb > 0 ? KERB : 0;
          const ka = ca + wa, kb = cb + wb;
          if (!far) {
            quad(mb, P(a, ha, side * ca, 0), P(b, hb, side * cb, 0), P(b, hb, side * cb, yb), P(a, ha, side * ca, ya),
              [-lateral[0], 0, -lateral[2]], mat.kerb, grade);
            quad(mb, P(a, ha, side * ca, ya), P(b, hb, side * cb, yb), P(b, hb, side * kb, yb), P(a, ha, side * ka, ya), UP, mat.kerb, grade);
          }
          const own = ways && (side > 0 ? ways.right : ways.left)[i], way = own ? mat.ways[own] : mat.footway; // what the owner of the house there laid
          const q = [P(a, ha, side * ka, ya), P(b, hb, side * kb, yb), P(b, hb, side * b.half, yb), P(a, ha, side * a.half, ya)];
          if (own && way.tex && Rome.footways.PATTERNED.includes(own)) { // its pattern lies along the street
            const k = 1 / way.tex.size, u0 = ways.along[i] * k, u1 = u0 + len * k;
            [[u0, wa], [u1, wb], [u1, fb], [u0, fa]].forEach(([u, v], j) => q[j].push(1, 0, u, v * k));
          }
          quad(mb, ...q, UP, way, grade);
        }
        const cheek = !far && stair && i >= stair[0] && i < stair[1];
        drawMargin(mb, edge, terrain, i, side, mat, grade, cheek ? CHEEK.high : 0);
        if (cheek) drawCheek(mb, a, b, ha, hb, side, [i === stair[0], i + 1 === stair[1]], terrain, mat, grade);
      }
      for (const [on, s, h0, out] of [[edge.sillStart && i === 0, a, ha, -1], [edge.sillEnd && i === last, b, hb, 1]]) {
        if (!on) continue;
        const foot = (t) => { const p = P(s, h0, t, 0); return [p[0], Math.min(h0 - SKIRT, footAt(terrain, p[0], p[2]) - BURY), p[2]]; };
        quad(mb, P(s, h0, -s.half, 0), P(s, h0, s.half, 0), foot(s.half), foot(-s.half), [s.tx * out, 0, s.tz * out], mat.kerb, grade); // the end itself
      }
      if (!far && kind.stones && edge.width <= 6.5 && i % STONE_EVERY === STONE_EVERY / 2 && i > 1 && i < S.length - 2 && stepped(terrain, a.x, a.z, STONES.along)) {
        stones(mb, a.carriage, a.x, a.z, a.nx, a.nz, ha, mat, grade, kind.drain ? -GUTTER.deep - 0.02 : undefined);
      }
    }
  }

  /** Outward direction at each point of a kerb run: the mouth's own at either end, else across the run, away from the junction. */
  function outward(verts, node, p, q) {
    const n = verts.length;
    return verts.map((v, j) => {
      if (n > 2 && j === 0) return p.n;
      if (n > 2 && j === n - 1) return [-q.n[0], -q.n[1]];
      const a = verts[Math.max(0, j - 1)], b = verts[Math.min(n - 1, j + 1)];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      let o = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
      if (o[0] * (v[0] - node.x) + o[1] * (v[2] - node.z) < 0) o = [-o[0], -o[1]];
      return o;
    });
  }

  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const convex = (pts) => {
    let sign = 0;
    for (let i = 0; i < pts.length; i++) {
      const c = cross(pts[i], pts[(i + 1) % pts.length], pts[(i + 2) % pts.length]);
      if (Math.abs(c) < 1e-9) continue;
      if (sign === 0) sign = c > 0 ? 1 : -1;
      else if (c * sign < 0) return false;
    }
    return true;
  };

  /**
   * The ground a street network covers, as convex polygons of [x, z] points
   * (all paving, kerbs and footways), for the terrain to cut out of the ground.
   * An edge becomes strips from its left to its right outer edge, a run of
   * samples to a strip while the strip stays convex; a junction becomes its
   * fan of triangles and the footway quads outside its kerb runs.
   * `track`: only of the rural roads worn into the ground (true), which cut nothing out of it, or only of all others (false).
   */
  function coverPolygons(net, track) {
    if (track === undefined) return edgePolygons(net, false).concat(junctionPolygons(net));
    const of = { edges: net.edges.filter((e) => isTrack(e) === track), nodes: net.nodes.filter((n) => (n.ends.length > 0 && n.ends.every((e) => isTrack(e.edge))) === track) };
    return edgePolygons(of, false).concat(junctionPolygons(of));
  }

  /** The ways of the routes through squares, which cover nothing: for what must not be stood in people's way. */
  function routePolygons(net) {
    return edgePolygons(net, true);
  }

  function edgePolygons(net, unseen) {
    const polys = [];
    for (const edge of net.edges) {
      const S = edge.samples;
      if (S.length < 2 || edge.unseen !== unseen) continue;
      const L = S.map((s) => [s.x + s.nx * s.half, s.z + s.nz * s.half]);
      const R = S.map((s) => [s.x - s.nx * s.half, s.z - s.nz * s.half]);
      let i0 = 0;
      while (i0 < S.length - 1) {
        let i1 = i0 + 1;
        const make = (k) => L.slice(i0, k + 1).concat(R.slice(i0, k + 1).reverse());
        while (i1 < S.length - 1 && convex(make(i1 + 1))) i1++;
        polys.push(make(i1));
        i0 = i1;
      }
    }
    return polys;
  }

  function junctionPolygons(net) {
    const polys = [];
    for (const node of net.nodes) {
      const mouths = node.mouths;
      if (!node.runs || !mouths) continue;
      const k = mouths.length;
      const ring = [];
      node.runs.forEach((run, i) => {
        const m = mouths[i];
        ring.push(m.R, m.L);
        for (let j = 1; j < run.pts.length - 1; j++) ring.push(run.pts[j]);
        const verts = run.pts.map((pt) => [pt[0], 0, pt[1]]);
        const out = outward(verts, node, m, mouths[(i + 1) % k]);
        for (let j = 0; j < verts.length - 1; j++) {
          const a = verts[j], b = verts[j + 1], f = run.foot;
          if (!(f > 0)) continue;
          const q = [[a[0], a[2]], [b[0], b[2]], [b[0] + out[j + 1][0] * f, b[2] + out[j + 1][1] * f], [a[0] + out[j][0] * f, a[2] + out[j][1] * f]];
          // round a corner tighter than the footway is wide the outer side folds over: then the two triangles it is drawn with
          if (convex(q)) polys.push(q);
          else polys.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
        }
      });
      for (let i = 0; i < ring.length; i++) polys.push([[node.x, node.z], ring[i], ring[(i + 1) % ring.length]]);
    }
    return polys;
  }

  /** The floor of a junction: triangles from its `centre` to the corners of `ring`; hm: the height at each mouth, runs: the kerbs round its corners. */
  function fan(node, terrain) {
    const mouths = node.mouths, k = mouths.length;
    const hm = mouths.map((m) => {
      if (isTrack(m.e.edge)) return Math.max(...[m.L, m.R, [m.sample.x, m.sample.z]].map((p) => terrain.heightAt(p[0], p[1]))) + LIFT;
      const h = heights(m.e.edge, terrain);
      return m.e.end === 0 ? h[0] : h[h.length - 1];
    });
    const hc = hm.reduce((s, v) => s + v, 0) / k;
    const ring = [];
    const runs = [];
    for (let i = 0; i < k; i++) {
      const m = mouths[i], run = node.runs[i];
      const ha = hm[i], hb = hm[(i + 1) % k];
      ring.push([m.R[0], ha, m.R[1]], [m.L[0], ha, m.L[1]]);
      const n = run.pts.length;
      const verts = run.pts.map((p, j) => [p[0], ha + ((hb - ha) * j) / (n - 1), p[1]]);
      for (let j = 1; j < n - 1; j++) ring.push(verts[j]);
      runs.push({ verts, run, p: m, q: mouths[(i + 1) % k] });
    }
    return { centre: [node.x, hc, node.z], ring, runs, hm };
  }

  /** Whether nothing but gravel and earth meets at a junction. */
  const unpaved = (own, mat) => own.every((s) => s === mat.gravel || s === mat.path || s === mat.earth);
  /** What the floor of a junction is laid with, of `mat`. */
  function junctionSurface(node, mat) {
    // Where only gravel and earth meet, the junction is of the same: the first gravel among them, else earth.
    const own = node.mouths.map((m) => surface(m.e.edge, mat));
    if (unpaved(own, mat)) return own.find((s) => s !== mat.earth) || mat.earth;
    return own.includes(mat.lane) && !own.includes(mat.carriage) && !own.includes(mat.slab) ? mat.lane : mat.carriage; // and of lanes it is laid as they are
  }

  /** A junction: the polygon between the mouths, the kerb runs round its corners, and stones across its legs. */
  function drawJunction(mb, node, terrain, mat, grade) {
    const mouths = node.mouths;
    if (!node.runs || !mouths || mouths.every((m) => isTrack(m.e.edge))) return;
    const k = mouths.length, { centre, ring, runs, hm } = fan(node, terrain);
    const loose = unpaved(mouths.map((m) => surface(m.e.edge, mat)), mat), paving = junctionSurface(node, mat);
    for (let i = 0; i < ring.length; i++) mb.tri(centre, ring[i], ring[(i + 1) % ring.length], 0, 1, 0, paving, grade);

    for (const { verts, run, p, q } of runs) {
      const f = run.foot;
      const n = verts.length;
      const out = outward(verts, node, p, q);
      // the ground over the corner's outer edge, as along a street (`margins`)
      const lipY = f > 0 ? KERB : 0, off = (j) => [verts[j][0] + out[j][0] * (f + UPSTAND.out), verts[j][2] + out[j][1] * (f + UPSTAND.out)];
      const over = (i, j) => proud(terrain, off(i), off(j), (verts[i][1] + verts[j][1]) / 2 + lipY);
      const up = verts.map((v, j) => upstand(Math.max(over(j, j), over(j, Math.max(j - 1, 0)), over(j, Math.min(j + 1, n - 1)))));
      const low = verts.map((v, j) => { // the lowest ground at the foot of the edge there
        const l = Math.hypot(v[0] - node.x, v[2] - node.z) || 1, r = [v[0] + ((v[0] - node.x) / l) * (f + UPSTAND.out), v[2] + ((v[2] - node.z) / l) * (f + UPSTAND.out)];
        return Math.min(footAt(terrain, r[0], r[1]), ...[j, Math.max(j - 1, 0), Math.min(j + 1, n - 1)].map((k) => footAt(terrain, (off(j)[0] + off(k)[0]) / 2, (off(j)[1] + off(k)[1]) / 2)));
      });
      for (let j = 0; j < n - 1; j++) {
        const a = verts[j], b = verts[j + 1], oa = out[j], ob = out[j + 1];
        const at = (v, o, d, y) => [v[0] + o[0] * d, v[1] + y, v[2] + o[1] * d];
        if (up[j] > 0 || up[j + 1] > 0) drawUpstand(mb, at(a, oa, f, lipY), at(b, ob, f, lipY), up[j], up[j + 1], oa, ob, terrain, loose ? mat.earth : Math.max(up[j], up[j + 1]) > WALL.faced ? mat.wall : mat.kerb, grade, j === 0, j === n - 2);
        const nrm = [(oa[0] + ob[0]) / 2, 0, (oa[1] + ob[1]) / 2];
        // the outer edge, down to the ground
        const edgeAt = (v, o, d, y, low) => { const p = at(v, o, d, y); p[1] = Math.min(p[1] - y - SKIRT, low - BURY); return p; };
        const lo = [edgeAt(b, ob, f, lipY, low[j + 1]), edgeAt(a, oa, f, lipY, low[j])];
        const skirt = Math.max(a[1] - lo[1][1], b[1] - lo[0][1]) > WALL.faced + BURY ? mat.wall : loose ? mat.earth : mat.skirt;
        if (f > 0) {
          quad(mb, at(a, oa, 0, 0), at(b, ob, 0, 0), at(b, ob, 0, KERB), at(a, oa, 0, KERB), [-nrm[0], 0, -nrm[2]], mat.kerb, grade);
          quad(mb, at(a, oa, 0, KERB), at(b, ob, 0, KERB), at(b, ob, KERB, KERB), at(a, oa, KERB, KERB), UP, mat.kerb, grade);
          quad(mb, at(a, oa, KERB, KERB), at(b, ob, KERB, KERB), at(b, ob, f, KERB), at(a, oa, f, KERB), UP, mat.footway, grade);
          quad(mb, at(a, oa, f, KERB), at(b, ob, f, KERB), lo[0], lo[1], nrm, skirt, grade);
        } else {
          quad(mb, at(a, oa, 0, 0), at(b, ob, 0, 0), lo[0], lo[1], nrm, skirt, grade);
        }
      }
      // The corner's footway ends at each mouth, outside the street's own edge: where bare ground lies beside the street there,
      // one saw in under it, so its end goes down to the ground (not from far off: it is a hand high).
      if (f > 0 && mb.detail !== 'far') for (const [j, away] of [[0, p.away], [n - 1, q.away]]) {
        const v = verts[j], o = out[j], end = [v[0] + o[0] * f, v[2] + o[1] * f];
        const y = Math.min(v[1] - SKIRT, low[j] - BURY, footAt(terrain, (v[0] + end[0]) / 2 + away[0] * UPSTAND.out, (v[2] + end[1]) / 2 + away[1] * UPSTAND.out) - BURY);
        quad(mb, [v[0], v[1] + KERB, v[2]], [end[0], v[1] + KERB, end[1]], [end[0], y, end[1]], [v[0], y, v[2]], [away[0], 0, away[1]], mat.kerb, grade);
        // and where the ground there stands above it, the kerb against higher ground goes across the end as well
        const beside = (t) => [v[0] + o[0] * f * t + away[0] * UPSTAND.out, v[2] + o[1] * f * t + away[1] * UPSTAND.out];
        const high = upstand(Math.max(...[0.1, 0.5, 0.9].map((t) => proud(terrain, beside(t), beside(t), v[1] + KERB))));
        if (high > 0) drawUpstand(mb, [v[0], v[1] + KERB, v[2]], [end[0], v[1] + KERB, end[1]], high, high, away, away, terrain, high > WALL.faced ? mat.wall : mat.kerb, grade, true, true);
      }
    }

    // towards a rural road the paving ends, a hand above the earth
    mouths.forEach((m, i) => {
      if (!isTrack(m.e.edge)) return;
      const lo = (p) => [p[0], footAt(terrain, p[0], p[1]) - BURY, p[1]];
      quad(mb, [m.L[0], hm[i], m.L[1]], [m.R[0], hm[i], m.R[1]], lo(m.R), lo(m.L), [m.away[0], 0, m.away[1]], mat.skirt, grade);
    });

    if (k >= 3 && !mouths.some((m) => Rome.roadkinds.of(m.e.edge.kind).rural) && stepped(terrain, node.x, node.z, STONES.junction)) {
      mouths.forEach((m, i) => {
        stones(mb, m.sample.carriage, m.sample.x + m.away[0] * 0.9, m.sample.z + m.away[1] * 0.9, m.n[0], m.n[1], hm[i], mat, grade);
      });
    }
  }

  Rome.roads = { KINDS, isTrack, drawPiece, drawJunction, surface, fan, junctionSurface, heights, margins, coverPolygons, routePolygons };
})(window.Rome);
