/**
 * Shore: where the water of the open river really ends, and how it runs. Nothing here is stored as a record: it is worked
 * out from the river outlines (`data/city/waters.js`), the ground, the quays and the bridges, so it moves with them. The surface that is
 * drawn with it is render/riverwater.js.
 *
 *   map    a picture of the river from above, one byte pair for each CELL. The first is how far a point is from the edge of
 *          the water (`encode`; above 0 in the water, below on the mud), the second how broken the water is: white round the piers
 *          of the bridges and in the wake below them.
 *   mesh   a coarse flat grid over the water and a little way in under the banks, so that the ground cuts it off and not the
 *          outline. `aTex.x` holds the metres downstream, along which the current is drawn; `aTex.z` is -1, no texture.
 *
 * The outline of the river is a chain of straight lines, and so are the slopes of the ground. The edge is therefore made to
 * wander: mud banks a few metres wide lie along the open shore. By a quay, a berth, a ferry or a bridge the water comes right up.
 */
(function (Rome) {
  'use strict';

  const CELL = 2; // m, of the map
  const GRID = 12; // m, of the mesh
  const OUT = 8; // m outside the outline that low ground is still under water
  const LEAST = -6, MOST = 45; // m, what a byte of the map can hold
  const MESHES = 6; // the river in so many pieces, so that what lies behind the camera is not drawn
  const WANDER = { bay: 40, bank: 6.5, dent: 13, deep: 2.4, fade: 16 }; // m: length and width of the mud banks, of the smaller bays in between; none of it further out than `fade`
  const FREE = 9; // m round a berth where the edge does not wander
  const WAKE = { length: 34, spread: 0.13, bow: 3 }; // m below a pier, how fast its two arms part, and how far its cutwaters stand out before and behind

  function hash(i, j, k) {
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  /** Smooth noise, 0 to 1, one swell to a unit of x and z. */
  function noise(x, z, k) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const p = hash(i, j, k), q = hash(i + 1, j, k), r = hash(i, j + 1, k), s = hash(i + 1, j + 1, k);
    return p + (q - p) * a + (r + (s - r) * a - p - (q - p) * a) * b;
  }
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const encode = (d) => Math.max(0, Math.min(255, Math.round(((d - LEAST) / (MOST - LEAST)) * 255)));

  /** The cells of the map with their middle in one of the outlines: 1, and 2 for those within OUT metres round them. */
  function cellsOf(rings, x0, z0, W, N) {
    const at = new Uint8Array(W * N), cuts = [];
    let front = [];
    for (const r of rings) for (let j = Math.max(0, Math.floor((r.z0 - z0) / CELL)); j <= Math.min(N - 1, Math.floor((r.z1 - z0) / CELL)); j++) {
      const z = z0 + (j + 0.5) * CELL;
      cuts.length = 0;
      for (let i = 0, k = r.p.length - 1; i < r.p.length; k = i++) { const a = r.p[i], b = r.p[k]; if ((a[1] > z) !== (b[1] > z)) cuts.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2) for (let i = Math.max(0, Math.ceil((cuts[c] - x0) / CELL - 0.5)); i <= Math.min(W - 1, Math.floor((cuts[c + 1] - x0) / CELL - 0.5)); i++) { const v = j * W + i; if (!at[v]) { at[v] = 1; front.push(v); } }
    }
    for (let d = 0; d < OUT / CELL; d++) {
      const next = [];
      for (const v of front) { const i = v % W; for (const q of [i ? v - 1 : -1, i < W - 1 ? v + 1 : -1, v - W, v + W]) if (q >= 0 && q < at.length && !at[q]) { at[q] = 2; next.push(q); } }
      front = next;
    }
    return at;
  }

  /** Every value of `d` is brought down to that of a neighbour and the way there: two sweeps over the map. */
  function spread(d, W, N) {
    const S = CELL, L = CELL * Math.SQRT2;
    for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
      const v = j * W + i;
      let m = d[v];
      if (i && d[v - 1] + S < m) m = d[v - 1] + S;
      if (j) { if (d[v - W] + S < m) m = d[v - W] + S; if (i && d[v - W - 1] + L < m) m = d[v - W - 1] + L; if (i < W - 1 && d[v - W + 1] + L < m) m = d[v - W + 1] + L; }
      d[v] = m;
    }
    for (let j = N - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const v = j * W + i;
      let m = d[v];
      if (i < W - 1 && d[v + 1] + S < m) m = d[v + 1] + S;
      if (j < N - 1) { if (d[v + W] + S < m) m = d[v + W] + S; if (i < W - 1 && d[v + W + 1] + L < m) m = d[v + W + 1] + L; if (i && d[v + W - 1] + L < m) m = d[v + W - 1] + L; }
      d[v] = m;
    }
  }

  /** Places where the water comes up to the bank: [[x, z, r]]. `boats` is the traffic (world/boats.js), or null. */
  function kept(plan, river, boats) {
    const out = [];
    const put = (b) => { const q = river.axes[b.k].at(b.s, b.o); out.push([q[0], q[1], (b.half || 4) + FREE]); };
    if (boats && boats.allBerths) {
      boats.allBerths.forEach(put);
      for (const f of boats.ferries) { put(f.left); put(f.right); }
      for (const s of boats.stops) s.at.forEach(put);
    }
    for (const q of plan._quayBarges || []) out.push([q[0], q[1], 6 + FREE]);
    if (Rome.quays) for (const b of Rome.quays.banks(plan)) out.push([(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2, 8 + FREE]);
    return out;
  }

  /** The piers that stand in the water: { x, z, tx, tz, half, long }, with the current's direction, half their width across it and half their length along it. */
  function piers(river) {
    const out = [];
    river.axes.forEach((A, k) => {
      for (const br of river.bridges[k]) {
        const g = br.openings.slice().sort((a, b) => a.o - b.o);
        for (let i = 1; i < g.length; i++) {
          const from = g[i - 1].o + g[i - 1].half, to = g[i].o - g[i].half, half = (to - from) / 2;
          if (half < 0.4 || half > 9) continue;
          const [x, z, tx, tz] = A.at((g[i - 1].s + g[i].s) / 2, (from + to) / 2);
          if (!out.some((p) => Math.hypot(p.x - x, p.z - z) < 3)) out.push({ x, z, tx, tz, half, long: br.width / 2 + WAKE.bow });
        }
      }
    });
    return out;
  }

  /** The map of the river: { data, cols, rows, x0, z0, cell, at(x, z) } with `at` the metres from the edge, or null without a river. */
  function chart(plan, terrain, boats) {
    const river = Rome.river.build(plan, terrain), W0 = river.W;
    if (!river.axes.length) return null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const r of W0.rings) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
    x0 = Math.floor(x0 / CELL) * CELL - OUT - 4; z0 = Math.floor(z0 / CELL) * CELL - OUT - 4;
    const W = Math.ceil((x1 + OUT + 4 - x0) / CELL), N = Math.ceil((z1 + OUT + 4 - z0) / CELL);
    const cell = cellsOf(W0.rings, x0, z0, W, N), X = (i) => x0 + (i + 0.5) * CELL, Z = (j) => z0 + (j + 0.5) * CELL;
    const level = river.surface, quays = Rome.quays ? Rome.quays.banks(plan).map((b) => [b.a, b.b]) : [];

    // Which cells are wet, and close to the edge how far off it is, from the slope of the ground.
    const deep = new Float32Array(W * N).fill(-9);
    for (let v = 0; v < cell.length; v++) if (cell[v]) deep[v] = level - terrain.meshHeightAt(X(v % W), Z(Math.floor(v / W)));
    for (const [a, b] of quays) { // the wall of a quay is the edge: behind it is no water, whatever the ground does
      const m = OUT + 3;
      for (let j = Math.max(0, Math.floor((Math.min(a[1], b[1]) - m - z0) / CELL)); j <= Math.min(N - 1, Math.floor((Math.max(a[1], b[1]) + m - z0) / CELL)); j++) {
        for (let i = Math.max(0, Math.floor((Math.min(a[0], b[0]) - m - x0) / CELL)); i <= Math.min(W - 1, Math.floor((Math.max(a[0], b[0]) + m - x0) / CELL)); i++) {
          const q = Rome.geom.distToSegment(X(i), Z(j), a, b).d;
          if (q < m) deep[j * W + i] = cell[j * W + i] === 1 ? Math.max(deep[j * W + i], q * 0.5) : Math.min(deep[j * W + i], -q * 0.5);
        }
      }
    }
    const wet = new Float32Array(W * N).fill(1e6), dry = new Float32Array(W * N).fill(1e6);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < W - 1; i++) {
      const v = j * W + i, h = deep[v], here = h > 0;
      if (deep[v - 1] > 0 === here && deep[v + 1] > 0 === here && deep[v - W] > 0 === here && deep[v + W] > 0 === here) continue;
      // no edge where the river leaves the map
      if (j < OUT / CELL + 6 || j > N - OUT / CELL - 7) continue;
      const slope = Math.hypot(Math.max(-3, deep[v + 1]) - Math.max(-3, deep[v - 1]), Math.max(-3, deep[v + W]) - Math.max(-3, deep[v - W])) / (2 * CELL);
      (here ? wet : dry)[v] = Math.min(CELL * 1.5, Math.abs(h) / Math.max(slope, 0.12));
    }
    for (let v = 0; v < deep.length; v++) if (deep[v] > 0) dry[v] = 0; else wet[v] = 0;
    // The two distances run each over its own side: the other side is 0 only to be left out of the sweep.
    const side = (d, on) => { for (let v = 0; v < d.length; v++) if (deep[v] > 0 !== on) d[v] = 1e6; spread(d, W, N); };
    side(wet, true); side(dry, false);

    const still = new Float32Array(W * N).fill(1); // 0 where the edge may not wander
    for (const [x, z, r] of kept(plan, river, boats).concat(piers(river).map((p) => [p.x, p.z, 14]))) {
      for (let j = Math.max(0, Math.floor((z - r * 1.6 - z0) / CELL)); j <= Math.min(N - 1, Math.floor((z + r * 1.6 - z0) / CELL)); j++) for (let i = Math.max(0, Math.floor((x - r * 1.6 - x0) / CELL)); i <= Math.min(W - 1, Math.floor((x + r * 1.6 - x0) / CELL)); i++) {
        const v = j * W + i;
        still[v] = Math.min(still[v], smooth(r, r * 1.6, Math.hypot(X(i) - x, Z(j) - z)));
      }
    }
    const data = new Uint8Array(W * N * 2);
    for (let v = 0; v < deep.length; v++) {
      let d = deep[v] > 0 ? Math.min(wet[v], MOST) : -Math.min(dry[v], -LEAST);
      if (d > -3 && d < WANDER.fade && cell[v]) {
        const x = X(v % W), z = Z(Math.floor(v / W));
        const bank = smooth(0.5, 0.82, noise(x / WANDER.bay, z / WANDER.bay, 5)) * WANDER.bank, dent = noise(x / WANDER.dent, z / WANDER.dent, 6) * WANDER.deep;
        d -= (bank + dent) * still[v] * (1 - smooth(WANDER.fade * 0.4, WANDER.fade, d));
      }
      data[v * 2] = encode(d);
    }
    for (const p of piers(river)) {
      const far = p.long + WAKE.length, r = far + p.half + 4;
      for (let j = Math.max(0, Math.floor((p.z - r - z0) / CELL)); j <= Math.min(N - 1, Math.floor((p.z + r - z0) / CELL)); j++) for (let i = Math.max(0, Math.floor((p.x - r - x0) / CELL)); i <= Math.min(W - 1, Math.floor((p.x + r - x0) / CELL)); i++) {
        const dx = X(i) - p.x, dz = Z(j) - p.z, along = dx * p.tx + dz * p.tz, across = Math.abs(dx * p.tz - dz * p.tx);
        const ring = 1 - smooth(0.6, 3, Math.max(across - p.half, Math.abs(along) - p.long)), back = (along - p.long) / WAKE.length;
        const arm = back > 0 && back < 1 ? (1 - back) * (1 - smooth(0.8, 2.6, Math.abs(across - p.half * 0.7 - back * WAKE.length * WAKE.spread))) : 0;
        const v = (j * W + i) * 2 + 1;
        data[v] = Math.max(data[v], Math.round(Math.max(ring, arm) * 255));
      }
    }
    const at = (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= W || j >= N ? LEAST : LEAST + (data[(j * W + i) * 2] / 255) * (MOST - LEAST); };
    return { data, cols: W, rows: N, x0, z0, cell: CELL, least: LEAST, most: MOST, at };
  }

  /** The surface of the open river as an array of THREE.Mesh, with `userData.owners` as in world/water.js. */
  function buildMeshes(plan, terrain, map, material) {
    const river = Rome.river.build(plan, terrain), recs = plan.records('waters').filter((r) => r.state === 'open' && r.type === 'river' && Array.isArray(r.polygon) && r.polygon.length > 2 && r.polygon.every(Rome.schema.isPoint));
    const [A, B] = river.axes, cols = Math.ceil((map.cols * CELL) / GRID), rows = Math.ceil((map.rows * CELL) / GRID), known = new Map();
    // Metres downstream. Past an island the two arms are of different length: the second is measured by the first, so that they meet again at the same number.
    const along = (i, j) => {
      const key = j * (cols + 1) + i;
      if (known.has(key)) return known.get(key);
      const x = map.x0 + i * GRID, z = map.z0 + j * GRID, a = A.locate(x, z);
      let s = a.s;
      if (B) {
        const b = B.locate(x, z);
        if (b.d < a.d && b.s > river.split[1] && b.s < river.merge[1]) s = river.split[0] + ((b.s - river.split[1]) * (river.merge[0] - river.split[0])) / (river.merge[1] - river.split[1]);
      }
      known.set(key, s);
      return s;
    };
    const quads = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let any = false;
      const n = GRID / CELL;
      for (let b = 0; b < n && !any; b++) for (let a = 0; a < n && !any; a++) { const u = i * n + a, v = j * n + b; any = u < map.cols && v < map.rows && map.data[(v * map.cols + u) * 2] > encode(-2.5); }
      if (!any) continue;
      const x = map.x0 + (i + 0.5) * GRID, z = map.z0 + (j + 0.5) * GRID;
      let own = 0, best = Infinity;
      recs.forEach((r, k) => {
        if (!best) return;
        const d = Rome.geom.pointInRing(x, z, r.polygon) ? 0 : r.polygon.reduce((m, p, e) => Math.min(m, Rome.geom.distToSegment(x, z, p, r.polygon[(e + 1) % r.polygon.length]).d), Infinity);
        if (d < best) { best = d; own = k; }
      });
      quads.push([own, i, j]);
    }
    quads.sort((a, b) => a[0] - b[0]);
    const out = [], share = Math.ceil(recs.length / MESHES);
    for (let from = 0; from < recs.length; from += share) {
      const pos = [], tex = [], owners = [];
      let last = -1;
      for (const [own, i, j] of quads) {
        if (own < from || own >= from + share) continue;
        if (own !== last) { owners.push({ from: pos.length / 9, kind: 'waters', id: recs[own].id }); last = own; }
        const put = (a, b) => { pos.push(map.x0 + a * GRID, river.surface, map.z0 + b * GRID); tex.push(along(a, b), 0, -1); };
        put(i, j); put(i, j + 1); put(i + 1, j);
        put(i + 1, j); put(i, j + 1); put(i + 1, j + 1);
      }
      if (!pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aTex', new THREE.Float32BufferAttribute(tex, 3));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material);
      mesh.userData.owners = owners;
      out.push(mesh);
    }
    return out;
  }

  Rome.shore = { chart, buildMeshes, encode, LEAST, MOST, CELL };
})(window.Rome);
