#!/usr/bin/env node
/**
 * Works the ground out in one go, from the ground with nothing built on it and from what each thing in the plan needs.
 *
 *   node tools/ground.js              says how far data/city/terrain.js is from what the plan asks; writes nothing
 *   node tools/ground.js --write      writes it. Then node tools/districts.js, as the saved districts lie on this ground
 *   node tools/ground.js --check      exit status 1 if it is not what the plan asks (tools/check.js does this)
 *   node tools/ground.js --at=X,Z     what asks for what at a place (several with ;)
 *   node tools/ground.js --out=FILE   writes the heights to FILE as JSON
 *
 * It always starts again from tools/ground/base.js, the ground of AD 211 before anyone built on it (tools/geography/build.py and the steps after
 * it). No earlier result has a say, nor the order in which things came into the plan. Moving a building, a street or a square is a change of its
 * record and one run of this; tools/serve.js runs it after a save.
 *
 * What asks for what, and who wins where two of them want the same place (`RANK`):
 *   building   the points its middle is read from at `pad.level`, as it stands on them (4); the area of its pad (3)
 *   square     its `level`, inside its outline (3) and 10 m round it (2)
 *   stair      of a terrace, where its `walk` gives the `widths` of its stairs: the ground at its foot at the level of the last step (3), as the
 *              model ends there; along the flight the ground is only cut, until the steps lie free
 *   street     a smooth, gentle way along its middle, level across (1), eased out over `bank` m; see `profiles`. Where its record gives
 *              `levels` it has those, on a wall of its own
 *   bridge     streets come to its deck
 *   arcade     only that the ground stays under its arches
 * Between them the ground runs smoothly into the base (`mix`). What may only take away: the footprint of a model whose pad says `footprint` is
 * never under the ground, nor what it has below its own level (`pad.sunk`). What may only add: the higher ground behind a building on two
 * levels (`pad.terrace`).
 *
 * What was shaped by hand in the game (data/city/groundshape.js) lies on top of the result and is not touched.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

const ARG = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v === undefined ? true : v]));

globalThis.window = globalThis;
globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js') && f !== 'terrain.js') load(d + '/' + f);
for (const f of ['geo/frames', 'geo/geometry', 'plan/propkinds', 'plan/schema', 'plan/roadkinds', 'plan/roadnet', 'plan/mapgrid', 'plan/cityplan', 'world/models', 'world/foundations']) load('src/' + f + '.js');
const Rome = globalThis.Rome;

/** The heightfield in a file of the form Rome.data.define("terrain", {...}). */
function field(file) {
  let out = null;
  new Function('Rome', fs.readFileSync(file, 'utf8'))({ data: { define: (name, v) => { out = v; } } });
  return out;
}
const base = field(path.join(__dirname, 'ground', 'base.js'));
const { originX: ox, originZ: oz, cellSize: S, cols, rows } = base;
const plan = new Rome.CityPlan(Object.assign({}, Rome.data.snapshot(), { terrain: base }));

const smooth = (t) => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
const X = (k) => ox + (k % cols) * S, Z = (k) => oz + Math.floor(k / cols) * S;

/** Runs `fn(point, x, z)` over the points of the grid in a box. */
function over(x0, z0, x1, z1, fn) {
  const i0 = Math.max(0, Math.ceil((x0 - ox) / S)), i1 = Math.min(cols - 1, Math.floor((x1 - ox) / S));
  const j0 = Math.max(0, Math.ceil((z0 - oz) / S)), j1 = Math.min(rows - 1, Math.floor((z1 - oz) / S));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * cols + i, ox + i * S, oz + j * S);
}

/** The four points of the grid that the height at (x, z) is read from: [[point, weight]]. */
function corners(x, z) {
  const u = Math.min(Math.max((x - ox) / S, 0), cols - 1.001), v = Math.min(Math.max((z - oz) / S, 0), rows - 1.001);
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * cols + i;
  return [[k, (1 - a) * (1 - b)], [k + 1, a * (1 - b)], [k + cols, (1 - a) * b], [k + cols + 1, a * b]];
}
const heightIn = (H, x, z) => corners(x, z).reduce((h, [k, w]) => h + H[k] * w, 0);

// ------------------------------------------------------------------ what is asked of the ground
const RANK = { street: 1, round: 2, area: 3, seat: 4 };
const FOOT = 10;          // m round the footprint of a model that belong to it
const EDGE = 4;           // m beyond that over which a street or another building's area gives way
const PAD_LOW = 2;        // m under a model's own level: what lies lower (a stair down a slope) is not on its pad
const SQUARE = { round: 10, blend: 20 };
const FLIGHT = { landing: 8, round: 8, clear: 0.6, blend: 16 }; // m: level ground before the last step, and round it and the flight (nearly a cell of the grid); how far it stays under the steps; the slope beside them
const ARCADE = { crown: 0.7, pier: 1.5, half: 8, blend: 40, most: 12, near: 45 }; // masonry over an arch, least pier, corridor, fade, deepest cut; near one a street never raises the ground
const BANK = 12;          // m the ground beside a street eases out over, unless its record says otherwise (`bank`)
const BESIDE = 13;        // m to either side of a street within which two buildings hold it between them
const STREET = { side: 8, sigma: 21, off: 4, grade: 0.12, clivus: 0.16, stairs: 0.5, stairsSide: 5, stairsSigma: 7 };

/** What a street's record says of its height at (x, z) (`levels`: [[m from its start, m above the sea], ...]), or null where it says nothing. */
function levelAt(rec, x, z) {
  if (!Array.isArray(rec.levels) || !rec.levels.length) return null;
  let best = Infinity, at = 0, from = 0;
  for (let i = 1; i < rec.points.length; i++) {
    const a = rec.points[i - 1], b = rec.points[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]), { d, t } = Rome.geom.distToSegment(x, z, a, b);
    if (d < best) { best = d; at = from + long * t; }
    from += long;
  }
  const L = rec.levels, i = L.findIndex((q) => q[0] >= at - 1);
  if (at < L[0][0] - 1 || i < 0) return null; // only from the first to the last place it names
  if (!i) return L[0][1];
  return L[i - 1][1] + ((L[i][1] - L[i - 1][1]) * (at - L[i - 1][0])) / (L[i][0] - L[i - 1][0]);
}

/** Points under a street whose record gives its height: it stands on a wall of its own there, and the buildings below it do not take its ground away. */
const walled = new Set();
for (const e of plan.roads.edges) if (e.record.levels) for (const q of e.samples) {
  if (levelAt(e.record, q.x, q.z) === null) continue;
  const half = (e.record.width || 4) / 2 + STREET.side + 1.5;
  over(q.x - half, q.z - half, q.x + half, q.z + half, (k, x, z) => { if (Math.hypot(x - q.x, z - q.z) <= half) walled.add(k); });
}

/** A need: `rank`, and `cells`: point -> [weight 0 to 1, height]. Weight 1 is where it must be so. */
const needs = [], caps = [];
/** Point -> the streets that ask for it outright. */
const asked = new Map();

const local = (rec) => {
  const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), [px, pz] = rec.position;
  return { to: (x, z) => [(x - px) * c + (z - pz) * s, -(x - px) * s + (z - pz) * c], from: (x, y) => [px + x * c - y * s, pz + x * s + y * c] };
};

/** Distance from every point of the grid near a set of places to the nearest of them, up to `far` m: Map point -> m. */
function around(places, far) {
  const out = new Map();
  const B = 10, bins = new Map();
  for (const p of places) { const k = Math.floor(p[0] / B) + ',' + Math.floor(p[1] / B); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(p); }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of places) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const R = Math.ceil(far / B);
  over(x0 - far, z0 - far, x1 + far, z1 + far, (k, x, z) => {
    const a = Math.floor(x / B), b = Math.floor(z / B);
    let d = Infinity;
    for (let r = 0; r <= R && d > (r - 1) * B; r++) for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) {
      if (Math.max(Math.abs(i - a), Math.abs(j - b)) !== r) continue;
      for (const p of bins.get(i + ',' + j) || []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z));
    }
    if (d < far) out.set(k, d);
  });
  return out;
}

/** Places under the upward faces of a model at about its own level, about one every 2 m. */
function footOf(rec) {
  const r = rec.modelId && Rome.foundations.rasterOf(rec), out = new Map();
  if (r) for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++) {
    const y = r.top[j * r.nx + i];
    if (!(y >= -PAD_LOW)) continue;
    const x = r.x0 + (i + 0.5) * 0.5, z = r.z0 + (j + 0.5) * 0.5, k = Math.floor(x / 2) + ',' + Math.floor(z / 2);
    if (!out.has(k)) out.set(k, [x, z]);
  }
  return [...out.values()];
}

const pads = plan.records('landmarks').filter((r) => r.pad && Number.isFinite(r.pad.level) && Rome.schema.isPoint(r.position));
const foot = new Map(); // point -> [m to the nearest model, its id], of the models with a pad
for (const rec of pads) {
  rec._foot = around(footOf(rec), FOOT + rec.pad.blend);
  for (const [k, d] of rec._foot) { const f = foot.get(k); if (!f || d < f[0]) foot.set(k, [d, rec.id]); }
}
/** Whether a point belongs to another building than `rec`: it lies at the foot of that one, and nearer to it. */
const others = (rec, k) => { const f = foot.get(k); return !!f && f[1] !== rec.id && f[0] <= FOOT; };

for (const rec of pads) {
  const { a, b, level, blend, shape } = rec.pad, at = local(rec), cells = new Map(), fade = new Map();
  const reach = Math.hypot(a, b) + blend + S, [px, pz] = rec.position, scale = Math.sqrt(a * b);
  over(px - reach, pz - reach, px + reach, pz + reach, (k, x, z) => {
    const [u, v] = at.to(x, z);
    if (shape === 'rect') {
      const out = Math.hypot(Math.max(Math.abs(u) - a, 0), Math.max(Math.abs(v) - b, 0));
      if (out < 1e-6) { if (!others(rec, k)) cells.set(k, [1, level]); } else if (out < blend) fade.set(k, [1 - smooth(out / blend), level]);
    } else {
      const e = Math.hypot(u / a, v / b), w = e <= 1 ? 1 : 1 - smooth(((e - 1) * scale) / blend);
      if (w > 0 && !(w === 1 && others(rec, k))) cells.set(k, [w, level]);
    }
  });
  needs.push({ id: rec.id, rank: RANK.area, cells, pad: true });
  if (fade.size) caps.push({ id: rec.id, cells: fade }); // round a terrace the ground is only ever cut back: where it lies lower its walls stand clear
  const seat = new Map();
  for (const [k, w] of corners(px, pz)) if (w > 0.01) seat.set(k, [1, level]);
  needs.push({ id: rec.id, rank: RANK.seat, cells: seat });
  if (rec.pad.footprint) {
    const under = new Map();
    for (const [k, d] of rec._foot) under.set(k, [d <= FOOT ? 1 : 1 - smooth((d - FOOT) / blend), level, d]);
    caps.push({ id: rec.id, cells: under, foot: true });
  }
}

for (const rec of plan.records('footprints')) {
  if (rec.type !== 'plaza' || !Number.isFinite(rec.level) || !Array.isArray(rec.polygon) || rec.polygon.length < 3) continue;
  const cells = new Map(), round = new Map(), P = rec.polygon, far = SQUARE.round + SQUARE.blend;
  over(Math.min(...P.map((p) => p[0])) - far, Math.min(...P.map((p) => p[1])) - far, Math.max(...P.map((p) => p[0])) + far, Math.max(...P.map((p) => p[1])) + far, (k, x, z) => {
    let d = 0;
    if (!Rome.geom.pointInRing(x, z, P)) { d = Infinity; for (let i = 0; i < P.length; i++) d = Math.min(d, Rome.geom.distToSegment(x, z, P[i], P[(i + 1) % P.length]).d); }
    if (d < far) (d ? round : cells).set(k, [d <= SQUARE.round ? 1 : 1 - smooth((d - SQUARE.round) / SQUARE.blend), rec.level]);
  });
  needs.push({ id: rec.id, rank: RANK.area, cells }, { id: rec.id, rank: RANK.round, cells: round });
}

// The stairs of a terrace are part of its model and end at a height of their own: the ground comes to them.
for (const rec of plan.records('landmarks')) for (const deck of (rec.walk && rec.walk.decks) || []) (deck.widths || []).forEach((width, n) => {
  const path = deck.stairs[n], end = path[path.length - 1], top = path[0], long = Math.hypot(end[0] - top[0], end[1] - top[1]);
  const dir = [(end[0] - top[0]) / long, (end[1] - top[1]) / long], cells = new Map(), under = new Map();
  const stepAt = (u) => { // the height of the flight u m from its top
    for (let i = 1; i < path.length; i++) {
      const a = Math.hypot(path[i - 1][0] - top[0], path[i - 1][1] - top[1]), b = Math.hypot(path[i][0] - top[0], path[i][1] - top[1]);
      if (u <= b) return path[i - 1][2] + ((path[i][2] - path[i - 1][2]) * (u - a)) / Math.max(b - a, 0.01);
    }
    return end[2];
  };
  const far = long + FLIGHT.landing + FLIGHT.round + FLIGHT.blend + width;
  over(top[0] - far, top[1] - far, top[0] + far, top[1] + far, (k, x, z) => {
    const u = (x - top[0]) * dir[0] + (z - top[1]) * dir[1], side = Math.max(Math.abs((z - top[1]) * dir[0] - (x - top[0]) * dir[1]) - width / 2, 0);
    const past = Math.hypot(side, Math.max(long - u, u - long - FLIGHT.landing, 0));
    if (past < FLIGHT.round + FLIGHT.blend) cells.set(k, [past <= FLIGHT.round ? 1 : 1 - smooth((past - FLIGHT.round) / FLIGHT.blend), end[2]]);
    if (u >= 0 && u < long && side < FLIGHT.round + FLIGHT.blend) under.set(k, [side <= FLIGHT.round ? 1 : 1 - smooth((side - FLIGHT.round) / FLIGHT.blend), stepAt(u) - FLIGHT.clear]);
  });
  needs.push({ id: rec.id + ' stair ' + (n + 1), rank: RANK.area, cells });
  caps.push({ id: rec.id + ' stair ' + (n + 1), cells: under });
});

// ------------------------------------------------------------------ how they are brought together
/**
 * The ground `from` with the needs in it. Where one must be so it is so, the highest rank first. Of two areas of different height the lower has
 * its way: the higher one then stands on a wall, where the lower would be buried. Where two streets run into each other the nearer counts more.
 * Elsewhere each pulls with w / (1 - w), so that one alone gives the plain fade, two that meet share, and the ground nowhere jumps.
 */
function mix(from, list, walls) {
  const H = Float64Array.from(from), rank = new Uint8Array(H.length), sum = new Float64Array(H.length), n = new Float64Array(H.length);
  for (const q of list) for (const [k, [w, y, near]] of q.cells) if (w >= 1 && q.rank >= rank[k]) {
    const level = q.rank === RANK.area || q.rank === RANK.round;
    if (q.rank > rank[k] || (level && y < sum[k] / n[k])) { rank[k] = q.rank; sum[k] = n[k] = 0; } else if (level) continue;
    const c = near === undefined ? 1 : near + 0.02;
    sum[k] += c * y; n[k] += c;
  }
  const low = new Map(), near = new Uint8Array(H.length);
  // the corner of a pad that lies away from its building gives way to a street lower down that runs over it
  for (const q of list) if (q.pad) for (const [k, [w, y]] of q.cells) if (w >= 1 && rank[k] === RANK.area && y === sum[k] / n[k] && !(foot.has(k) && foot.get(k)[0] <= FOOT)) {
    let h = 0, c = 0;
    for (const o of asked.get(k) || []) if (list.includes(o) && o.cells.get(k)[2] > 0.35) { const [, level, by] = o.cells.get(k); h += level * (by + 0.02); c += by + 0.02; }
    if (c && h / c < y) { rank[k] = RANK.street; sum[k] = h; n[k] = c; }
  }
  const pull = new Float64Array(H.length), to = new Float64Array(H.length);
  for (const q of list) for (const [k, [w, y]] of q.cells) if (w < 1 && !rank[k]) { const a = w / (1 - w); pull[k] += a; to[k] += a * y; }
  for (let k = 0; k < H.length; k++) H[k] = rank[k] ? sum[k] / n[k] : (H[k] + to[k]) / (1 + pull[k]);
  for (const q of caps) for (const [k, [w, y, d]] of q.cells) {
    if (H[k] <= y || rank[k] === RANK.seat || (walls && walled.has(k))) continue;
    // what is asked for outright no fading cap takes away, only the foot of a building and a few metres round it
    const c = !rank[k] ? w : d === undefined ? 0 : 1 - smooth((d - FOOT) / EDGE);
    if (c > 0) out(k, H[k] + (y - H[k]) * c);
    if (c > 0.5 && d !== undefined) near[k] = 1;
  }
  function out(k, y) { low.set(k, Math.min(low.has(k) ? low.get(k) : Infinity, y)); }
  for (const [k, y] of low) H[k] = y;
  return { H, rank, near };
}
// ------------------------------------------------------------------ buildings on two levels
const CLEAR = 0.15, FOOTING = -0.5, ROUNDS = 400; // m the ground stays under a model's faces; faces lower than this are footings; most rounds of evening out

/** The lowest upward face of a model at places on a grid of `step` m in its own frame (x to the right of its front, y towards it), at least `from` high: [[x, y, m above its origin]]. */
function faces(rec, step, from, x0, y0, wanted) {
  const low = new Map(), model = Rome.models.get(rec.modelId);
  for (const part of model.L0) {
    const p = part.positions, ix = part.indices;
    for (let t = 0; t < ix.length; t += 3) {
      const [A, B, D] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3].map((i) => [p[i], -p[i + 2], p[i + 1]]);
      const den = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); // twice its area seen from above: positive if it faces up
      if (den < 1e-6 || Math.max(A[2], B[2], D[2]) < from) continue;
      const lo = (v, o) => Math.ceil((Math.min(A[v], B[v], D[v]) - o) / step), hi = (v, o) => Math.floor((Math.max(A[v], B[v], D[v]) - o) / step);
      for (let i = lo(0, x0); i <= hi(0, x0); i++) for (let j = lo(1, y0); j <= hi(1, y0); j++) {
        const x = x0 + i * step, y = y0 + j * step;
        const u = ((x - A[0]) * (D[1] - A[1]) - (y - A[1]) * (D[0] - A[0])) / den, v = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / den;
        if (u < 0 || v < 0 || u + v > 1 || (wanted && !wanted(x, y))) continue;
        const h = A[2] + u * (B[2] - A[2]) + v * (D[2] - A[2]), key = i + ',' + j;
        if (h > from && !(low.has(key) && low.get(key)[2] <= h)) low.set(key, [x, y, h]);
      }
    }
  }
  return [...low.values()];
}

/** Brings the ground up behind a building set into a hill (`pad.terrace`): inside the ring to its level, round it over `blend` m, never over a face of the model. */
function raise(H, rank, rec, ter) {
  const at = local(rec), ring = ter.ring, level = ter.level, blend = ter.blend || 12, [px, pz] = rec.position;
  const reach = Math.max(...ring.map((p) => Math.hypot(p[0], p[1]))) + blend + 2 * S, up = new Map(), eased = [];
  over(px - reach, pz - reach, px + reach, pz + reach, (k, x, z) => {
    if (rank[k] === RANK.seat) return;
    const [u, w] = at.to(x, z), q = [u, -w];
    if (Rome.geom.pointInRing(q[0], q[1], ring)) up.set(k, Math.max(H[k], level));
    else if (ring.some((a, i) => Rome.geom.distToSegment(q[0], q[1], a, ring[(i + 1) % ring.length]).d < blend)) { up.set(k, H[k]); eased.push(k); }
  });
  const is = (k) => (up.has(k) ? up.get(k) : H[k]);
  for (let n = 0; n < ROUNDS; n++) for (const k of eased) up.set(k, Math.max(H[k], (is(k - 1) + is(k + 1) + is(k - cols) + is(k + cols)) / 4));
  const tops = [];
  for (const [x, y, h] of faces(rec, 1, FOOTING, 0, 0)) {
    const four = corners(...at.from(x, -y));
    if (four.some(([k]) => up.has(k))) tops.push([four, rec.pad.level + h - CLEAR]);
  }
  for (let n = 0; n < ROUNDS; n++) {
    let worst = 0;
    for (const [four, top] of tops) {
      let above = -top;
      for (const [k, w] of four) above += is(k) * w;
      const free = above > 1e-3 ? four.filter(([k, w]) => w > 1e-6 && is(k) > H[k]) : [];
      if (!free.length) continue;
      worst = Math.max(worst, above);
      const part = above / free.reduce((a, [, w]) => a + w * w, 0);
      for (const [k, w] of free) up.set(k, Math.max(H[k], up.get(k) - part * w));
    }
    if (worst < 0.01) break;
  }
  for (const [k, y] of up) H[k] = y;
}

/** Takes the ground down until what a building has below its own level inside the ring `pad.sunk` (a stair down the hill, a court) stands clear of it. */
function lower(H, rank, rec) {
  const at = local(rec), ring = rec.pad.sunk, down = new Map(), is = (k) => (down.has(k) ? down.get(k) : H[k]);
  const tops = faces(rec, 2, -Infinity, Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), (x, y) => Rome.geom.pointInRing(x, y, ring))
    .map(([x, y, h]) => [corners(...at.from(x, -y)).filter(([k, w]) => w > 1e-6), rec.pad.level + h - CLEAR]);
  const over = ([four, top]) => four.reduce((a, [k, w]) => a + is(k) * w, -top);
  for (let n = 0; n < ROUNDS; n++) {
    let worst = 0;
    for (const t of tops) {
      const above = over(t), free = above > 1e-3 ? t[0].filter(([k]) => rank[k] < RANK.seat) : [];
      if (!free.length) continue;
      worst = Math.max(worst, above);
      const part = above / free.reduce((a, [, w]) => a + w * w, 0);
      for (const [k, w] of free) down.set(k, is(k) - part * w);
    }
    if (worst < 0.02) break;
  }
  const under = new Map(); // the rounds take some points too far down: give back what the faces allow, a little at a time
  for (const t of tops) for (const [k, w] of t[0]) if (down.has(k) && w > 0.01) { if (!under.has(k)) under.set(k, []); under.get(k).push([t, w]); }
  for (let n = 0; n < ROUNDS; n++) {
    let most = 0;
    for (const [k, y] of down) {
      const up = Math.min(H[k] - y, 0.1, ...(under.get(k) || []).map(([t, w]) => -over(t) / w));
      if (up > 1e-3) { down.set(k, y + up); most = Math.max(most, up); }
    }
    if (most < 0.01) break;
  }
  for (const [k, y] of down) H[k] = Math.floor(y * 10) / 10;
}

/** The ground with all needs in it, buildings on two levels included. */
function built(from, list, walls) {
  const g = mix(from, list, walls);
  for (const rec of pads) if (rec.pad.terrace) for (const t of [].concat(rec.pad.terrace)) raise(g.H, g.rank, rec, t);
  for (const rec of pads) if (rec.pad.sunk && rec.modelId) lower(g.H, g.rank, rec);
  return g;
}

// ------------------------------------------------------------------ arcades
const G1 = Float64Array.from(base.heights), nearArcade = new Uint8Array(G1.length);
for (const rec of plan.records('aqueducts')) {
  if (rec.structure !== 'arcade') continue;
  const P = rec.points, L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const far = ARCADE.half + ARCADE.blend, need = rec.bay ? (rec.bay - Math.min(rec.pier || 0, rec.bay * 0.6)) / 2 + ARCADE.crown + ARCADE.pier : NaN, best = new Map();
  for (let i = 1; i < P.length; i++) over(Math.min(P[i][0], P[i - 1][0]) - far, Math.min(P[i][1], P[i - 1][1]) - far, Math.max(P[i][0], P[i - 1][0]) + far, Math.max(P[i][1], P[i - 1][1]) + far, (k, x, z) => {
    const { d, t } = Rome.geom.distToSegment(x, z, P[i - 1], P[i]);
    if (d <= ARCADE.near) nearArcade[k] = 1;
    if (d < far && (!best.has(k) || d < best.get(k)[0])) best.set(k, [d, (L[i - 1] + (L[i] - L[i - 1]) * t) / L[L.length - 1]]);
  });
  if (!Number.isFinite(rec.levelStart)) continue;
  for (const [k, [d, f]] of best) {
    const h = base.heights[k], top = Math.max(rec.levelStart + (rec.levelEnd - rec.levelStart) * f - need, h - ARCADE.most), w = d <= ARCADE.half ? 1 : 1 - smooth((d - ARCADE.half) / ARCADE.blend);
    if (h > top) G1[k] = Math.min(G1[k], h + (top - h) * w);
  }
}

// ------------------------------------------------------------------ bridges
/** The ends of the bridges, which the streets there come to: [{ x, z, r, y }], the height that of the deck. */
const ends = [];
/** The highest upward face of a model at (u, v) of its own frame, m above its origin; -Infinity where it has none. */
function deckAt(model, u, v) {
  let top = -Infinity;
  for (const part of model.L0) for (let t = 0, p = part.positions, ix = part.indices; t < ix.length; t += 3) {
    const [A, B, D] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3].map((i) => [p[i], p[i + 2], p[i + 1]]), den = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
    if (den > -1e-6) continue; // seen from above it faces down, or stands upright
    const b = ((u - A[0]) * (D[1] - A[1]) - (v - A[1]) * (D[0] - A[0])) / den, d = ((B[0] - A[0]) * (v - A[1]) - (B[1] - A[1]) * (u - A[0])) / den;
    if (b >= 0 && d >= 0 && b + d <= 1) top = Math.max(top, A[2] + b * (B[2] - A[2]) + d * (D[2] - A[2]));
  }
  return top;
}
for (const rec of plan.records('landmarks')) {
  const model = rec.bridge && Rome.models.get(rec.modelId);
  if (!model) continue;
  const at = local(rec), foot = heightIn(G1, rec.position[0], rec.position[1]);
  for (const side of [-1, 1]) {
    const [x, z] = at.from(0, side * (rec.bridge.length / 2 - 1));
    let top = -Infinity;
    for (let back = 1; back < 12 && top === -Infinity; back += 2) top = deckAt(model, 0.3, side * (rec.bridge.length / 2 - back));
    if (top > -Infinity) ends.push({ id: rec.id, x, z, r: rec.bridge.width / 2 + 6, y: foot + top });
  }
}

// ------------------------------------------------------------------ streets
/**
 * The height of every street along its middle, all of them together: as one net, so where two meet they meet at one height, whichever was
 * drawn first. It follows the ground that buildings, squares and arcades leave, evened out over about 40 m (`sigma`), at most `off` m
 * from it, never above the floor of a building right beside it nor, between two, above both of them, and not steeper than its kind allows: for that alone it may go deeper, or higher. In a square and beside a building's own ground it has their height.
 */
function profiles(ground) {
  const { H, rank, near } = built(ground, needs);
  const P = [], links = []; // places { x, z, h, g, held, off }, and pairs of them [a, b, m, grade, sigma]
  const nodeAt = new Map(), ways = [];
  /** Between two buildings: the higher of the grounds on both sides (n: across the street), Infinity where one side is free. */
  const between = (x, z, n) => {
    const side = [-Infinity, -Infinity];
    over(x - BESIDE, z - BESIDE, x + BESIDE, z + BESIDE, (k, a, b) => {
      const across = (a - x) * n[0] + (b - z) * n[1], along = Math.abs((b - z) * n[0] - (a - x) * n[1]);
      if ((near[k] || rank[k] >= RANK.area) && along < S * 0.7 && Math.abs(across) > 2 && Math.abs(across) < BESIDE) side[across > 0 ? 1 : 0] = Math.max(side[across > 0 ? 1 : 0], H[k]);
    });
    return side[0] > -Infinity && side[1] > -Infinity ? Math.max(...side) : Infinity;
  };
  const put = (x, z, recs, n) => {
    const said = recs.map((r) => levelAt(r, x, z)).filter((y) => y !== null);
    if (said.length) return P.push({ x, z, g: 0, h: said.reduce((a, y) => a + y, 0) / said.length, held: true }) - 1;
    const deck = ends.find((b) => Math.hypot(b.x - x, b.z - z) < b.r);
    if (deck) return P.push({ x, z, g: deck.y, h: deck.y, held: true }) - 1;
    let held = 0, by = 0; // how much of the height here is somebody's own, or was cut down for a building beside it
    for (const [k, w] of corners(x, z)) { if (rank[k] >= RANK.round) held += w; if (near[k]) by += w; }
    const g = heightIn(H, x, z);
    P.push({ x, z, g, h: g, held: held > 0.6, top: Math.min(by > 0.25 ? g : Infinity, n ? between(x, z, n) : Infinity) });
    return P.length - 1;
  };
  for (const e of plan.roads.edges) {
    const kind = Rome.roadkinds.of(e.kind);
    if (e.unseen || kind.draw.worn || !e.samples.length) continue;
    const stairs = !!kind.draw.stairs, grade = stairs ? STREET.stairs : /^Clivus|^Scalae/.test(e.record.name || '') || e.kind === 'clivus' ? STREET.clivus : STREET.grade;
    const at = e.samples.map((s) => put(s.x, s.z, [e.record], [s.nx, s.nz]));
    const ends = [e.from, e.to].map((n) => { if (!n) return -1; if (!nodeAt.has(n)) nodeAt.set(n, put(n.x, n.z, plan.roads.edges.filter((o) => o.from === n || o.to === n).map((o) => o.record))); return nodeAt.get(n); });
    const line = [ends[0], ...at, ends[1]].filter((i) => i >= 0);
    for (let i = 1; i < line.length; i++) {
      const a = P[line[i - 1]], b = P[line[i]], d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > 0.01) links.push([line[i - 1], line[i], d, grade, stairs ? STREET.stairsSigma : STREET.sigma]);
    }
    ways.push({ e, line, stairs });
  }
  // even it out: heat that flows along the streets, for as long as gives the wanted reach
  const T = 0.5, steps = 120;
  const flow = new Float64Array(P.length), deg = new Float64Array(P.length);
  for (const [a, b] of links) { deg[a]++; deg[b]++; }
  for (let n = 0; n < steps; n++) {
    flow.fill(0);
    for (const [a, b, d, , sigma] of links) { const c = (sigma * sigma) / (2 * steps * Math.max(d, 1) * Math.max(d, 1.5)), q = Math.min(c, T / 1.05) * (P[b].h - P[a].h); flow[a] += q; flow[b] -= q; }
    for (let i = 0; i < P.length; i++) if (!P[i].held) P[i].h += flow[i] / Math.max(1, deg[i] / 2);
  }
  // not too steep: half way between the lowest way that lies nowhere under this one and the highest that lies nowhere over it, and through what is held
  const reach = (h, sign) => { // the lowest (sign 1) or highest (-1) heights that `h` allows, everywhere along the streets
    for (let n = 0, more = true; more && n < 200; n++) {
      more = false;
      for (let m = 0; m < links.length; m++) {
        const [a, b, d, grade] = links[n % 2 ? links.length - 1 - m : m], rise = sign * grade * d;
        if (sign * (h[b] - h[a] - rise) > 1e-6) { h[b] = h[a] + rise; more = true; }
        if (sign * (h[a] - h[b] - rise) > 1e-6) { h[a] = h[b] + rise; more = true; }
      }
    }
    return h;
  };
  for (const p of P) if (!p.held) p.h = Math.min(Math.max(p.h, p.g - STREET.off), p.g + STREET.off);
  const above = reach(P.map((p) => (p.held ? Infinity : p.h)), 1), below = reach(P.map((p) => (p.held ? -Infinity : p.h)), -1);
  const most = reach(P.map((p) => (p.held ? p.h : p.top)), 1), least = reach(P.map((p) => (p.held ? p.h : -Infinity)), -1);
  P.forEach((p, i) => { // where a square lies on top of a cliff the last of the way is steep, rather than the whole street a dam
    if (p.held) return;
    const own = (above[i] + below[i]) / 2, to = Math.min(Math.max(own, Math.min(least[i], most[i])), Math.max(least[i], most[i]));
    p.h = Math.min(Math.max(to, own - STREET.off), own + STREET.off);
  });
  return { P, ways };
}

const net = profiles(G1);
for (const { e, line, stairs } of net.ways) {
  const cells = new Map(), half = (e.record.width || 4) / 2 + (stairs ? STREET.stairsSide : STREET.side), bank = e.record.bank || BANK, far = half + bank, best = new Map();
  for (let i = 1; i < line.length; i++) {
    const a = net.P[line[i - 1]], b = net.P[line[i]], A = [a.x, a.z], B = [b.x, b.z];
    over(Math.min(a.x, b.x) - far, Math.min(a.z, b.z) - far, Math.max(a.x, b.x) + far, Math.max(a.z, b.z) + far, (k, x, z) => {
      const { d, t } = Rome.geom.distToSegment(x, z, A, B);
      if (d < far && (!best.has(k) || d < best.get(k)[0])) best.set(k, [d, a.h + (b.h - a.h) * t]);
    });
  }
  for (const [k, [d, y]] of best) {
    if (nearArcade[k] && y > G1[k]) continue;
    cells.set(k, [d <= half ? 1 : 1 - smooth((d - half) / bank), y, Math.max(0, 1 - d / half)]);
  }
  const q = { id: e.record.id, rank: RANK.street, cells };
  needs.push(q);
  for (const [k, [w]] of cells) if (w >= 1) { if (!asked.has(k)) asked.set(k, []); asked.get(k).push(q); }
}

const done = built(G1, needs, true);
const H = done.H;

if (ARG.at) for (const [x, z] of ARG.at.split(';').map((p) => p.split(',').map(Number))) {
  const k = Math.round((z - oz) / S) * cols + Math.round((x - ox) / S), tell = (q) => { const c = q.cells.get(k); return c && `${q.id} ${q.foot ? 'under ' : ''}${c[1].toFixed(1)} (${c[0].toFixed(2)})`; };
  console.log(`${x},${z}: base ${base.heights[k].toFixed(1)}, ground ${H[k].toFixed(1)} | wants ${needs.map(tell).filter(Boolean).join(', ') || '-'} | cuts ${caps.map(tell).filter(Boolean).join(', ') || '-'}`);
}
const heights = Array.from(H, (v) => Math.round(v * 10) / 10);
if (ARG.out) fs.writeFileSync(ARG.out, JSON.stringify({ heights, rank: Array.from(done.rank) }));

const FILE = path.join(ROOT, 'data', 'city', 'terrain.js'), now = field(FILE);
const same = now.cols === cols && now.rows === rows && now.originX === ox && now.originZ === oz && now.controls.length === base.controls.length + 1;
let changed = 0, most = 0, where = 0;
for (let k = 0; same && k < heights.length; k++) {
  const d = Math.abs(heights[k] - now.heights[k]);
  if (d > 0.15) changed++; // 0.1 can be the rounding of another machine
  if (d > most) { most = d; where = k; }
}
const said = !same ? 'the ground there is was not made by this' : changed ? `${changed} of ${heights.length} points differ from the ground there is, at most ${most.toFixed(1)} m at ${X(where)}, ${Z(where)}` : 'the ground is as the plan asks';
if (ARG.write && !(same && most < 0.05)) {
  const moved = heights.map((h, k) => h - base.heights[k]).filter((d) => Math.abs(d) > 0.05), squares = plan.records('footprints').filter((r) => r.type === 'plaza' && Number.isFinite(r.level));
  const entry = {
    name: 'Ground under streets, squares and buildings', kind: 'level', change: Math.round((moved.reduce((a, d) => a + d, 0) / moved.length) * 10) / 10, sourceIds: ['src-0038'],
    notes: `Worked out by tools/ground.js from what the plan asks for: ${pads.length} buildings on ground of their own, ${squares.length} paved squares, ${new Set(net.ways.map((w) => w.e.record.id)).size} streets, and the arcades of the aqueducts. ${moved.length} of ${heights.length} points lie higher or lower than the ground with nothing built on it.`,
  };
  fs.writeFileSync(FILE, 'Rome.data.define("terrain", ' + JSON.stringify(Object.assign({}, base, { controls: base.controls.concat(entry), heights })) + ');\n');
  console.log('ground: ' + said + ': written');
} else console.log('ground: ' + said);
if (ARG.check && (changed || !same)) process.exitCode = 1;
