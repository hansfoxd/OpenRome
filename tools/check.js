#!/usr/bin/env node
/**
 * Quick consistency checks with the game's own code (no browser). From the repository root:
 *
 *     node tools/check.js            the checks below
 *     node tools/check.js --scans    also gapscan.js, edgescan.js, vegetation_check.js and groundcover_check.js
 *     node tools/check.js --budget   also tools/perf.js --budget: no chunk over its triangle budget at its level of detail (slow: builds every chunk)
 *
 *  - no two records of a kind have the same id;
 *  - props set down by hand (data/city/props.js) are of known types and within the limits of plan/propkinds.js, and what they are tied to is there;
 *  - fences (data/city/fences.js) are of known kinds, every kind has a look (world/fencing.js), and their openings and heights fit their course;
 *  - the road kinds table (plan/roadkinds.js) names the same kinds as ROAD_KINDS in plan/schema.js;
 *  - every street's kind is in the table;
 *  - world/occupancy.js: every plan kind that stands on the ground is listed, and the terrain's cover
 *    is exactly the shapes marked `cover`, plus the fill's floors;
 *  - painted and cleared ground (plan/groundpaint.js): every tile is runs of known types;
 *  - shaped ground (plan/groundshape.js): every tile is runs of whole centimetres, and nothing that holds the ground stands on it;
 *  - neighbourhoods: inside each zone no natural ground except cliffs, under aqueducts and the strips the
 *    street-edge fill takes, no two lots overlapping, a door for every building on a street, lane or court, every chunk's
 *    share of the quarter under the triangle cap;
 *  - bare ground: in the centre, no patch between the houses of an area that is wide enough to build on
 *    and stands empty; the gardens of great houses and the ground beside the Forum Romanum aside;
 *  - coverage (tools/coverage.js): no place in central Rome over 20 m2 without a neighbourhood, garden, square, street or building;
 *  - every large building stands at its own level and the ground does not bury it (tools/ground_check.js, in a process of its own);
 *  - streets and the drawn ground meet: no street's edge hangs over the ground, and no ground hangs open over a street's edge
 *    (tools/geography/streetgaps.js, in a process of its own);
 *  - the way from the street into every building with an `approach` can be walked (tools/walk_check.js, in a process of its own; `--no-walk` leaves it out);
 *  - prints the counts, so a change that adds or loses shapes shows up in a diff of the output.
 * Exit status 1 if a check fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
// Run in this process's own context: a vm.createContext global makes every global lookup slow (the plan index took over 2 minutes).
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
for (const f of ['geo/frames', 'geo/geometry', 'plan/propkinds', 'plan/fencekinds', 'plan/schema', 'plan/roadkinds', 'plan/roadnet', 'plan/edgefill', 'plan/derived', 'plan/regions', 'plan/parcels', 'plan/blocks', 'plan/plots', 'plan/districts', 'plan/groundpaint', 'plan/groundshape', 'plan/mapgrid', 'plan/ties', 'plan/cityplan', 'world/terrain', 'world/models',
  'world/footways', 'world/benches', 'world/roads', 'world/foundations', 'world/squares', 'world/occupancy', 'world/surfaces', 'world/emitters', 'world/shoplife', 'world/wallart', 'world/compita', 'world/devotion', 'render/openings', 'render/textures', 'render/tasks', 'render/mouths', 'render/palette', 'world/propkit', 'world/props/home', 'world/fencing', 'world/quays', 'world/river', 'world/canals', 'world/lanes', 'world/blocks', 'world/camps', 'world/drill', 'world/monumental', 'world/washing', 'world/worksites', 'world/surrounds', 'world/yards', 'world/vegetation']) load('src/' + f + '.js');
const Rome = ctx.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
const raw = new Map(plan.records('props').map((r) => [r.id, Array.isArray(r.onAt)])); // before the plan fills in what is missing
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);

let bad = 0;
const check = (ok, text) => { if (!ok) { bad++; console.log('FAIL  ' + text); } };

const a = Rome.schema.ROAD_KINDS.slice().sort().join(), b = Rome.roadkinds.names.slice().sort().join();
check(a === b, 'road kinds differ: schema [' + a + '] table [' + b + ']');
for (const s of plan.records('streets')) check(!s.kind || Rome.roadkinds.TABLE[s.kind], 'street ' + s.id + ' has unknown kind ' + s.kind);

// Saves are merged by id (plan/merge.js), so no id may stand on two records of a kind.
for (const kind of Object.keys(Rome.schema.KINDS)) {
  const seen = new Set();
  for (const r of plan.records(kind) || []) { check(!seen.has(r.id), kind + ' ' + r.id + ' is on more than one record'); seen.add(r.id); }
}

for (const [kind, layer] of [['groundpaint', plan.paint], ['clearings', plan.cleared]]) for (const r of plan.records(kind)) {
  const cells = [...String(r.cells).matchAll(/(\d+)([a-z.])([A-O]?)/g)];
  check(cells.map((m) => m[0]).join('') === r.cells && cells.every((m) => m[2] === '.' || layer.byCode.has(m[2])) && cells.reduce((n, m) => n + Number(m[1]), 0) <= 4096,
    kind + ' ' + r.id + ' is not runs of known types over 64 by 64 m');
}

{ // ground raised or lowered by hand
  const S = plan.shaped, w = S.weights();
  for (const r of plan.records('groundshape')) {
    check(/^(\d+x)?-?\d+(,(\d+x)?-?\d+)*$/.test(r.offsets) && Rome.GroundShape.parse(r.offsets).length <= 256, 'groundshape ' + r.id + ' is not runs of centimetres over 16 by 16 points');
  }
  let on = 0;
  if (S.off) for (let i = 0; i < w.length; i++) if (!w[i] && S.off[i]) on++;
  if (on) console.log('note  ' + on + ' points of shaped ground lie under or beside monuments, buildings, squares or water: something was put there afterwards, and the shaping still lies on the ground made for it');
}

{ // props set down by hand: known types, and no more than the limits of plan/propkinds.js
  const K = Rome.propKinds, props = plan.records('props'), cells = {};
  for (const r of props) {
    check(K.get(r.type), 'prop ' + r.id + ' has unknown type ' + r.type);
    if (Rome.schema.isPoint(r.position)) { const k = plan.chunkCol(r.position[0]) + ',' + plan.chunkRow(r.position[1]); cells[k] = (cells[k] || 0) + 1; }
    if (!r.on) { check(!r.onAt, 'prop ' + r.id + ' has `onAt` and is tied to nothing'); continue; }
    check(plan.ties.find(r.on) && plan.ties.can(r, r.on), 'prop ' + r.id + ' is tied to ' + r.on + ', which is not there or is tied to the prop');
    check(raw.get(r.id), 'prop ' + r.id + ' is tied to ' + r.on + ' without `onAt`: call plan.ties.stamp');
  }
  check(props.length <= K.LIMIT.city, props.length + ' props in the city, more than ' + K.LIMIT.city);
  for (const k of Object.keys(cells)) check(cells[k] <= K.LIMIT.chunk, cells[k] + ' props in chunk ' + k + ', more than ' + K.LIMIT.chunk);
}

{ // fences: every kind can be drawn, and what is written down of each fence fits its course
  const K = Rome.fenceKinds, F = Rome.fencing;
  check(K.names.every((k) => F.looks.includes(k)) && F.looks.every((k) => K.get(k)), 'plan/fencekinds.js and world/fencing.js do not have the same kinds');
  for (const r of plan.records('fences')) {
    check(K.get(r.kind), 'fence ' + r.id + ' has unknown type ' + r.kind);
    if (!Array.isArray(r.points) || r.points.length < 2) { check(false, 'fence ' + r.id + ' has fewer than two corners'); continue; }
    const S = F.layout(r), ways = r.openings || [];
    check(!r.lifts || r.lifts.length === S.stations.length, 'fence ' + r.id + ' has ' + (r.lifts || []).length + ' heights for ' + S.stations.length + ' posts');
    check(ways.every((o) => Rome.schema.isPoint(o.at) && o.width > 0), 'fence ' + r.id + ' has an opening without a place or a width');
  }
}

const shapes = Rome.occupancy.shapes(plan);
const count = {};
for (const s of shapes) { const k = s.kind + (s.cover ? ' (cover)' : ''); count[k] = (count[k] || 0) + 1; }
for (const k of ['landmarks', 'footprints', 'roads', 'waters', 'aqueducts', 'walls', 'gates']) {
  check(shapes.some((s) => s.kind === k), 'occupancy lists no ' + k);
}
const expected = shapes.filter((s) => s.cover).reduce((n, s) => n + (s.concave ? 0 : 1), 0); // convex ones count one each
const cover = terrain.cover();
check(cover.count >= expected, 'terrain cover (' + cover.count + ') has fewer polygons than the convex covering shapes (' + expected + ')');
console.log('occupancy', JSON.stringify(count), 'terrain cover', cover.count);

// Whether the paving round a building (world/surrounds.js) lies at a point.
const paving = plan.derivedSources.surrounds ? plan.derivedSources.surrounds.paving : new Map();
const apronAt = (x, z) => {
  const i = Math.floor(x / 2), j = Math.floor(z / 2), c = paving.get(Rome.surrounds.cellKey(i, j));
  if (!c) return false;
  if (c.sub === true) return true;
  const n = Math.round(Math.sqrt(c.sub.length)), q = 2 / n; // pieces per side
  return !!c.sub[Math.floor((z - j * 2) / q) * n + Math.floor((x - i * 2) / q)];
};

// Ground surfaces (world/surfaces.js) round every square: what the player sees on the ground there, on a 0.5 m
// raster, layer by layer. Fails on
//  - slivers: natural ground in a strip under SNAP wide (a row or column run) between a square and another surface;
//  - overlaps: an apron or yard floor triangle reaching onto a building, street, square or fill floor;
//  - props of the surrounds or the yards standing on a street or a square.
// Also prints, per square, how many points of its outline were snapped, for diffs.
{
  const S = Rome.surfaces, R = 0.5, MARGIN = 20;
  const detail = process.argv.includes('--surfaces'); // print where each finding is (the first 15 of each kind per square)
  const say = (n, text) => { if (detail && n <= 15) console.log('    ' + text); };
  const claims = S.claims(plan);
  const yards = plan.derivedSources.yards;
  const yardRects = yards ? yards.shapes.map((s) => s.rect) : [];
  const yardAt = (x, z) => yardRects.some((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
  // drawn floors and props of the surrounds and yards, by chunk
  const tris = [], props = [];
  for (const c of plan.chunks.values()) {
    for (const p of c.derived || []) {
      if (p.source !== 'surrounds' && p.source !== 'yards') continue;
      for (const it of p.items) {
        if (it.m) props.push({ x: it.o[0], z: it.o[2], src: p.source, part: it.p, market: /-market$/.test(it.owner) && p.record && /^surround-fp-/.test(it.owner) });
        else if (it.n[1] > 0.9) { // floors, not skirts; slivers of clipping under 1 dm2 do not show
          const [a, b, c] = it.v;
          if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2 > 0.01) tris.push({ v: it.v, src: p.source });
        }
      }
    }
  }
  const squares = plan.records('footprints').filter(S.isSquare);
  let slivers = 0, worst = 0, overlaps = 0, onSquare = 0;
  const lines = [];
  for (const rec of squares) {
    const ring = S.squareRing(plan, rec);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    x0 = Math.floor((x0 - MARGIN) / R) * R; z0 = Math.floor((z0 - MARGIN) / R) * R; x1 += MARGIN; z1 += MARGIN;
    const W = Math.ceil((x1 - x0) / R), N = Math.ceil((z1 - z0) / R);
    // 0 terrain, 1 a surface, 2 this square or another
    const g = new Uint8Array(W * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < W; i++) {
        const x = x0 + (i + 0.5) * R, z = z0 + (j + 0.5) * R, l = claims.layerAt(x, z);
        // a wall, an aqueduct or water leaves the ground under it: a strip between it and a square is not counted
        g[i + j * W] = l === 'square' ? 2 : l === 'structure' ? 3 : l !== 'terrain' || apronAt(x, z) || yardAt(x, z) ? 1 : 0;
      }
    }
    // A sample of natural ground is in a sliver when the strip through it is under SNAP wide: its distance to this
    // square plus its distance to another surface (not a structure). Chamfer distances on the raster.
    let bySquare = 0, nSliver = 0;
    const field = (src) => {
      const d = new Float32Array(W * N);
      for (let c = 0; c < W * N; c++) d[c] = src(g[c]) ? 0 : 1e9;
      const relax = (c, o, w) => { if (d[o] + w < d[c]) d[c] = d[o] + w; };
      for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
        const c = i + j * W;
        if (i) relax(c, c - 1, 1);
        if (j) { relax(c, c - W, 1); if (i) relax(c, c - W - 1, Math.SQRT2); if (i < W - 1) relax(c, c - W + 1, Math.SQRT2); }
      }
      for (let j = N - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
        const c = i + j * W;
        if (i < W - 1) relax(c, c + 1, 1);
        if (j < N - 1) { relax(c, c + W, 1); if (i < W - 1) relax(c, c + W + 1, Math.SQRT2); if (i) relax(c, c + W - 1, Math.SQRT2); }
      }
      return d;
    };
    const toSquare = field((v) => v === 2), toOther = field((v) => v === 1), toAny = field((v) => v > 0);
    for (let c = 0; c < W * N; c++) {
      if (g[c]) continue;
      const gap = (toSquare[c] + toOther[c]) * R;
      if (gap < S.SNAP) {
        bySquare += R * R;
        const x = x0 + ((c % W) + 0.5) * R, z = z0 + (Math.floor(c / W) + 0.5) * R;
        say(++nSliver, 'sliver ' + gap.toFixed(1) + ' m wide at ' + x.toFixed(1) + ', ' + z.toFixed(1));
      }
    }
    let over = 0, prop = 0;
    for (const t of tris) {
      const cx = (t.v[0][0] + t.v[1][0] + t.v[2][0]) / 3, cz = (t.v[0][2] + t.v[1][2] + t.v[2][2]) / 3;
      if (cx < x0 || cx > x1 || cz < z0 || cz > z1) continue;
      const own = t.src === 'yards' ? 'yard' : 'apron';
      // the middle and three points 40% of the way from it to each corner: a floor that only meets an outline does not count
      const hit = [null].concat(t.v).map((v) => (v ? [cx + (v[0] - cx) * 0.4, 0, cz + (v[2] - cz) * 0.4] : [cx, 0, cz])).find((q) => claims.taken(q[0], q[2], own));
      if (hit) { over++; say(over, own + ' floor at ' + hit[0].toFixed(1) + ', ' + hit[2].toFixed(1) + ' over ' + claims.layerAt(hit[0], hit[2])); }
    }
    for (const p of props) {
      if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
      const l = claims.layerAt(p.x, p.z);
      if (p.market && l === 'square' && plan.records('footprints').some((f) => Rome.occupancy.isMarket(f) && Rome.geom.pointInRing(p.x, p.z, plan.squareRings.get(f.id).ring))) continue; // stalls on a market square stand on it by design (K26), also when the square beside it is looked at
      if (l === 'street' || l === 'square') { prop++; say(prop, p.src + ' ' + p.part + ' at ' + p.x.toFixed(1) + ', ' + p.z.toFixed(1) + ' on a ' + l); }
    }
    slivers += bySquare; worst = Math.max(worst, bySquare); overlaps += over; onSquare += prop;
    lines.push(rec.id + ' ' + (rec.name || '') + ': snapped ' + (plan.squareRings.get(rec.id).moved || 0) + ' points' + (plan.squareRings.get(rec.id).crossed ? ' (crossed, kept as drawn)' : '') +
      ', sliver ' + bySquare.toFixed(1) + ' m2 at the square, ' + over + ' floor triangles over a higher surface, ' + prop + ' props on a street or square');
  }
  console.log('surfaces round squares:\n  ' + lines.join('\n  '));
  check(worst <= 45, 'natural ground left in slivers next to one square: ' + worst.toFixed(1) + ' m2 (see the lines above; --surfaces for where)');
  check(overlaps <= 5, overlaps + ' apron or yard floor triangles reach onto a building, street, square or fill floor');
  check(onSquare === 0, onSquare + ' props of the surrounds or yards stand on a street or a square');
}

// Neighbourhoods: the scan of S14, Parts.
{
  const nb = plan.derivedSources.blocks;
  const zones = plan.records('neighbourhoods') || [];
  if (nb && nb.results && zones.length) {
    const t0 = Date.now();
    const claims = Rome.surfaces.claims(plan);
    const H = (x, z) => terrain.heightAt(x, z);
    // aqueduct arcades keep 4.5 m clear each side (Frontinus): that ground stays natural on purpose
    const clear = [];
    for (const a of plan.records('aqueducts')) if (a.structure !== 'underground' && Array.isArray(a.points)) clear.push(...Rome.occupancy.strip(a.points, (a.width || 2) / 2 + 4.6));
    let natural = 0, area = 0;
    for (const z of zones) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of z.polygon) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let x = Math.floor(x0) + 0.5; x < x1; x += 1) for (let zz = Math.floor(z0) + 0.5; zz < z1; zz += 1) {
        if (!Rome.geom.pointInRing(x, zz, z.polygon)) continue;
        area++;
        if (claims.layerAt(x, zz) !== 'terrain') continue;
        if (nb.ground(x, zz) === 6) continue; // the strip in front of a lot: the street-edge fill floors it (not loaded here)
        const hs = [H(x - 1, zz - 1), H(x + 1, zz - 1), H(x - 1, zz + 1), H(x + 1, zz + 1)];
        if (Math.max(...hs) - Math.min(...hs) > 3) continue; // a cliff stays natural
        if (clear.some((r) => Rome.geom.pointInRing(x, zz, r))) continue;
        if (apronAt(x, zz) || plan.paint.at(x, zz)) continue; // the paving round a monument, or painted ground
        natural++;
      }
    }
    // overlapping lots, on a 0.5 m raster of every lot's outline
    const tiles = new Map(); // a set of taken points per tile of 64 m: one map of the whole city is more than a Map can hold
    let overlap = 0;
    for (const lot of nb.lots) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of lot.ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let x = Math.floor(x0 * 2) / 2 + 0.25; x < x1; x += 0.5) for (let zz = Math.floor(z0 * 2) / 2 + 0.25; zz < z1; zz += 0.5) {
        if (!Rome.geom.pointInRing(x, zz, lot.ring)) continue;
        // only points clear of the outline: neighbours share their sides exactly
        let edge = false;
        for (let e = 0; e < 4 && !edge; e++) edge = Rome.geom.distToSegment(x, zz, lot.ring[e], lot.ring[(e + 1) % 4]).d < 0.2;
        if (edge) continue;
        const tile = Math.floor(x / 64) + ',' + Math.floor(zz / 64), k = x * 4 * 100000 + zz * 4;
        let seen = tiles.get(tile);
        if (!seen) tiles.set(tile, seen = new Set());
        if (seen.has(k)) overlap += 0.25; else seen.add(k);
      }
    }
    // a door on a street, lane or court: the front of every building is a street or lane face (K09 puts a door,
    // a stair or an open shop in it); a court lot opens by its passage
    let doorless = 0;
    for (const b of nb.buildings) if (!b.vacant && !b.wings.some((w) => w.faces.some((f) => f.kind === 'street'))) doorless++;
    // triangles per chunk, drawn as the game draws them
    const mb = { solid: true, tri() {}, raw() {}, owner() {}, spot() {} };
    let worst = 0, total = 0;
    for (const p of nb.pieces) { Rome.blockfill.draw(mb, p, terrain, () => [1, 1, 1], [1, 1, 1]); worst = Math.max(worst, p.triangles); total += p.triangles; }
    console.log('neighbourhoods: ' + zones.length + ' zones, ' + JSON.stringify(nb.stats) + ', natural ground ' + natural + ' of ' + area + ' m2, lots overlapping ' +
      overlap.toFixed(1) + ' m2, buildings with no street face ' + doorless + ', triangles ' + total + ' (most in a chunk ' + worst + ' of ' + Rome.blockfill.CAP + '), scan ' + (Date.now() - t0) + ' ms');
    if (nb.stats.saved < zones.length) console.log('note  ' + (zones.length - nb.stats.saved) + ' neighbourhoods are not as data/city/plots.js has them: run node tools/plots.js');
    const kept = Rome.data.names().filter((n) => n.startsWith(Rome.districts.PREFIX)).length, read = plan._fixed ? plan._fixed.list.length : 0;
    if (read < kept) console.log('note  ' + (kept - read) + ' saved districts are out of date, so the game works them out: run node tools/districts.js');
    check(natural <= area * 0.02, 'natural ground inside neighbourhoods: ' + natural + ' m2 (over 2 percent of ' + area + ')');
    check(overlap <= nb.lots.length * 0.05, 'lots overlap by ' + overlap.toFixed(1) + ' m2');
    check(doorless === 0, doorless + ' neighbourhood buildings have no door on a street, lane or court');
    check(worst <= Rome.blockfill.CAP, 'a chunk of a neighbourhood has ' + worst + ' triangles, over the cap of ' + Rome.blockfill.CAP);
  }
}

{ // ground that an area holds and nothing stands on: each patch by the widest circle in it
  const BL = Rome.blocks, { inCentre, nearForum } = require('./coverage.js'), nb = plan.derivedSources.blocks, bare = [];
  for (const res of (nb && nb.results) || []) {
    const zone = res.zones && res.zones[0];
    if (!zone || (BL.VARIANTS[zone.density] || {}).green) continue;
    const { i0, j0, W, N } = res.grid, room = new Float32Array(W * N);
    for (let c = 0; c < W * N; c++) { const code = res.groundCell(c % W, Math.floor(c / W)); room[c] = code >= 3 && code <= 5 ? 1e9 : 0; }
    BL.chamfer(room, W, N);
    const order = [];
    for (let c = 0; c < W * N; c++) if (room[c] * BL.G > BL.BARE + 1) order.push(c);
    order.sort((a, b) => room[b] - room[a]);
    const at = (c) => [(i0 + (c % W) + 0.5) * BL.G, (j0 + Math.floor(c / W) + 0.5) * BL.G], mine = [];
    for (const c of order) {
      const p = at(c);
      if (mine.some((m) => Math.hypot(m.p[0] - p[0], m.p[1] - p[1]) < m.half * 2) || !inCentre(Rome, p[0], p[1]) || nearForum(Rome, p[0], p[1], 60)) continue;
      mine.push({ zone: zone.id, p, half: room[c] * BL.G });
    }
    bare.push(...mine);
  }
  bare.sort((a, b) => b.half - a.half);
  console.log('bare ground: ' + bare.length + ' places in the areas of the centre wide enough to build on stand empty' + (bare.length ? ', the widest ' + Math.round(bare[0].half * 2) + ' m' : ''));
  for (const b of bare.slice(0, 20)) console.log('      ' + b.zone + ' at ' + b.p.join(', ') + ', ' + Math.round(b.half * 2) + ' m wide');
  check(!bare.length, bare.length + ' places in the areas of the centre stand empty: run node tools/plots.js --fill <id>');
}

{ // no ground of central Rome without a use (tools/coverage.js)
  const t0 = Date.now(), { land, bare, forum, patches } = require('./coverage.js')(Rome, plan);
  console.log('coverage: ' + bare + ' of ' + land + ' m2 of central Rome is in no area, garden, square, street or building, in ' + patches.length + ' places' +
    (patches.length ? ', the largest ' + patches[0].m2 + ' m2' : '') + '; in the Forum Romanum, left as it is, ' + forum + ' m2, scan ' + (Date.now() - t0) + ' ms');
  const large = patches.filter((p) => p.m2 > 20);
  for (const p of large.slice(0, 20)) console.log('      ' + p.m2 + ' m2 at ' + p.x + ', ' + p.z);
  check(!large.length, large.length + ' places in central Rome over 20 m2 have no use: draw a neighbourhood or a footprint over them');
}

// Every node tool that loads plan/roadnet must load plan/roadkinds before it (a missing one throws a TypeError).
const toolFiles = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.js')) toolFiles.push(f); } };
walk(path.join(ROOT, 'tools'));
for (const f of toolFiles) {
  const t = fs.readFileSync(f, 'utf8');
  if (f !== __filename && t.includes("'plan/roadnet'") && !/'plan\/roadkinds',\s*'plan\/roadnet'/.test(t)) {
    bad++;
    console.log('FAIL  ' + path.relative(ROOT, f) + ' loads plan/roadnet without plan/roadkinds before it');
  }
}

{ // work on the ground beside a building can sink or bury it
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/ground_check.js')], { encoding: 'utf8', maxBuffer: 1 << 28 });
  console.log(r.stdout.trim());
  if (r.status) { bad++; if (!/^FAULT/m.test(r.stdout)) console.log('FAIL  ground_check.js exited ' + r.status + '\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')); }
}

{ // the ground is worked out from the plan: after a change to a building, a street or a square it has to be worked out again
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/ground.js'), '--check'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  console.log(r.stdout.trim());
  check(!r.status, 'data/city/terrain.js is not the ground the plan asks for: run node tools/ground.js --write, then node tools/districts.js' + (r.stderr ? '\n' + r.stderr.split('\n').slice(0, 6).join('\n') : ''));
}

{ // the streets are laid on the height field and the ground is drawn as triangles: where the two part, one hangs open over the other
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/geography/streetgaps.js')], { encoding: 'utf8', maxBuffer: 1 << 28 });
  console.log(r.stdout.trim().split('\n').slice(0, 2).join('\n'));
  check(r.status === 0, 'streets and the ground beside them do not meet: node tools/geography/streetgaps.js --list says where' + (r.status === 1 ? '' : '\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')));
}

if (!process.argv.includes('--no-walk')) { // the streets, the ground and the models change apart from each other: walk from one to the other
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/walk_check.js'), '--monuments'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  console.log(r.stdout.trim());
  if (r.status) { bad++; if (!/^FAIL/m.test(r.stdout)) console.log('FAIL  walk_check.js exited ' + r.status + '\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')); }
}

if (process.argv.includes('--scans')) {
  for (const [s, dir] of [['gapscan.js', 'tools/geography'], ['edgescan.js', 'tools/geography'], ['vegetation_check.js', 'tools'], ['groundcover_check.js', 'tools']]) {
    const r = cp.spawnSync('node', [path.join(ROOT, dir, s)], { encoding: 'utf8', maxBuffer: 1 << 28 });
    console.log('--- ' + s + '\n' + r.stdout.split('\n').slice(-4).join('\n'));
    if (r.status) { bad++; console.log('FAIL  ' + s + ' exited ' + r.status + '\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')); }
  }
}
if (process.argv.includes('--budget')) {
  const r = cp.spawnSync('node', [path.join(ROOT, 'tools/perf.js'), '--budget'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  console.log('--- perf.js --budget\n' + r.stdout.split('\n').filter((l) => /OVER|budget|within/.test(l)).slice(0, 40).join('\n'));
  if (r.status) bad++;
}
process.exit(bad ? 1 : 0);
