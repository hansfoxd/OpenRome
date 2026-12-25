#!/usr/bin/env node
/**
 * Follows the people of the city (world/crowdgen.js, characters.js, troops.js, garrison.js) for some minutes, no browser,
 * and lists where they are inside something solid or off the floor the player would stand on. From the repository root:
 *
 *     node tools/crowd_check.js                          round the Forum Romanum (20 s)
 *     node tools/crowd_check.js --box=260,-300,760,230   another part of the city: x0,z0,x1,z1
 *
 *     --time=400   seconds each person is followed      --show=25   lines to print      --stuck   who never gets away
 *     --merged     one collider a chunk, as in the game: for timing (says only who is off the floor)
 *
 * A line: how often (every 0.4 m of the way), INSIDE, FLOATS or SUNK, who (on a street, in a zone: a square), what, the worst and where.
 * Exit status 1 if more than LIMIT of the ways are wrong. Run it after a change to how people find their way.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const [X0, Z0, X1, Z1] = arg('box', '-90,-60,260,230').split(',').map(Number), TIME = +arg('time', 400), SHOW = +arg('show', 25);
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models', 'data/interiors']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
load('data/textures.js');
const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player)|world\/(roadhandles|gizmo)/;
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) {
  try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; }
}
const Rome = ctx.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);
// who drew each solid triangle
let mbNow = null;
const MB = Rome.massing.MeshBuilder, owner = MB.prototype.owner;
MB.prototype.owner = function (kind, id) { (this._who = this._who || []).push([this.hardCount, kind + ' ' + id]); mbNow = this; return owner.call(this, kind, id); };
const solids = new Rome.CollisionWorld(), names = new Map(), chunks = [];
let t0 = Date.now();
for (const c of plan.chunks.values()) {
  const p = plan.chunkCentre(c.col, c.row), h = plan.chunkSize / 2;
  if (p[0] + h < X0 - 80 || p[0] - h > X1 + 80 || p[1] + h < Z0 - 80 || p[1] - h > Z1 + 80) continue;
  mbNow = null;
  Rome.massing.buildChunkMesh(c, terrain, {}, {}, 'near');
  if (mbNow && process.argv.includes('--merged')) solids.add(c.key, mbNow.hard.slice(0, mbNow.hardCount));
  else if (mbNow) {
    const by = new Map(), w = mbNow._who;
    w.forEach((e, i) => { const end = i + 1 < w.length ? w[i + 1][0] : mbNow.hardCount; if (end > e[0]) { if (!by.has(e[1])) by.set(e[1], []); by.get(e[1]).push([e[0], end]); } });
    for (const [n, runs] of by) {
      const a = new Float32Array(runs.reduce((s, r) => s + r[1] - r[0], 0)); let o = 0;
      for (const r of runs) { a.set(mbNow.hard.subarray(r[0], r[1]), o); o += r[1] - r[0]; }
      const key = c.key + '|' + n; solids.add(key, a); const col = solids.colliders.get(key); if (col) names.set(col, n);
    }
  }
  if (p[0] + h > X0 && p[0] - h < X1 && p[1] + h > Z0 && p[1] - h < Z1) chunks.push(c);
}
console.log('built in', Date.now() - t0, 'ms;', chunks.length, 'chunks');
Rome.game = { collision: solids };
const footing = new Rome.Footing(plan, terrain, solids);
{ footing.known = (x, z) => x > X0 - 70 && x < X1 + 70 && z > Z0 - 70 && z < Z1 + 70; Rome.crowdgen.useFooting(footing); }
let moves = 0, stands = 0, spent = 0;
const label = (n) => { const [k, id] = n.split(' '); for (const c of ['landmarks', 'streets', 'footprints', 'props', 'decor', 'statues']) { const r = plan.records(c).find((q) => q.id === id); if (r && r.name) return n + ' (' + r.name + ')'; } return n; };
const LIMIT = 0.02, R = 0.22, pos = { x: 0, z: 0 };
function wall(x, y, z) {
  if (process.argv.includes('--merged')) return null;
  pos.x = x; pos.z = z;
  if (!solids.pushOut(pos, R, y + 0.45, y + 1.6)) return null;
  // which: nearest gatherer
  solids._gather(x - R, z - R, x + R, z + R);
  const cs = [...new Set(solids._hitC)], is = solids._hitC.map((c, k) => [c, solids._hitI[k]]);
  for (const c of cs) { // test alone
    const w = new Rome.CollisionWorld(); w.colliders.set('a', c); pos.x = x; pos.z = z;
    if (w.pushOut(pos, R, y + 0.45, y + 1.6)) return names.get(c);
  }
  return '?';
}
const body = new Rome.systems.PlayerBodySystem(plan, terrain, solids);
/** The floor the player would stand on there, coming from height y. */
function floorAt(x, y, z) { return Math.max(body._bare(x, z, y + 0.6), solids.groundAt(x, z, y + 0.6)); }
const tally = new Map(); let samples = 0, badS = 0;
function note(kind, who, x, y, z, extra, mode) {
  const k = kind + ' | ' + mode + ' | ' + who; let e = tally.get(k);
  if (!e) tally.set(k, (e = { n: 0, max: 0, at: null })); e.n++; if (Math.abs(extra) >= Math.abs(e.max)) { e.max = extra; e.at = [x.toFixed(1), y.toFixed(2), z.toFixed(1)]; }
}
let stuck = 0, idle = 0, total = 0;
function follow(p, mode) {
  let r = p.start(0), n = 0, bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
  while (n++ < 5000) {
    const s = r.seg, len = Math.hypot(s[4] - s[0], s[6] - s[2]), k = s[7] ? Math.max(1, Math.ceil(len / 0.4)) : 0, m = typeof mode === 'function' ? mode(p) : mode;
    for (let i = 0; i <= k; i++) {
      const u = k ? i / k : 0, x = s[0] + (s[4] - s[0]) * u, y = s[1] + (s[5] - s[1]) * u, z = s[2] + (s[6] - s[2]) * u;
      if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
      samples++;
      let b = false;
      const f = floorAt(x, y, z), w = wall(x, Math.max(y, f), z);
      if (w) { note('INSIDE', w, x, y, z, 1, m); b = true; }
      if (y - f > 0.12) { note('FLOATS', '-', x, y, z, y - f, m); b = true; }
      else if (f - y > 0.08) { solids._gather(x, z, x, z); let g = '-', best = -1e9; solids._hitC.forEach((c, q) => { const h = Rome.CollisionWorld._heightOver(c, solids._hitI[q], x, z); if (h <= y + 0.6 && h > best) { best = h; g = names.get(c); } }); note('SUNK', best < f - 0.01 ? 'terrain' : g, x, y, z, y - f, m); b = true; }
      if (b) badS++;
    }
    bx0 = Math.min(bx0, s[0]); bx1 = Math.max(bx1, s[0]); bz0 = Math.min(bz0, s[2]); bz1 = Math.max(bz1, s[2]);
    total += r.at - s[3]; if (!s[7]) idle += r.at - s[3];
    if (r.at > TIME) { if (Math.hypot(bx1 - bx0, bz1 - bz0) < 6 && !String(mode).startsWith('char')) { stuck++; if (process.argv.includes('--stuck')) console.log('stuck', p.mode, s.slice(0, 3).map((v) => v.toFixed(1)).join(','), p.edge && p.edge.record.id); } break; }
    moves++; if (!s[7]) stands++;
    const q0 = performance.now(); r = p.next(r.at); spent += performance.now() - q0;
  }
}
let people = 0; const tw = Date.now();
for (const c of chunks) for (const p of Rome.crowdgen.forChunk(plan, terrain, c)) { people++; follow(p, (q) => q.mode); }
console.log('followed', people, 'people,', Date.now() - tw, 'ms');
for (const rec of plan.records('characters')) { const q = rec.position; if (q && q[0] > X0 && q[0] < X1 && q[1] > Z0 && q[1] < Z1) follow(new Rome.characters.Character(rec, terrain), 'character ' + rec.id); }
{ const crowd = { list: [], has: () => false, dropChunk() {}, reserve() {}, add(k, p) { this.list.push([k, p]); return true; } }, cam = { x: (X0 + X1) / 2, y: 20, z: (Z0 + Z1) / 2 };
  Rome.troops.build(plan, terrain); Rome.troops.scan(plan, terrain, crowd, cam, 0, 1); Rome.garrison.build(plan, terrain); Rome.garrison.scan(plan, terrain, crowd, cam, 0, 1); Rome.drill.scan(plan, terrain, crowd, cam, 0, 1);
  for (const [k, p] of crowd.list) follow(p, k.startsWith('camp') || k.startsWith('drill') ? k.split(':')[0] + ' ' + p.constructor.name : 'troop'); }
console.log('standing', (100 * idle / total).toFixed(1) + '% of the time; within 6 m all the time:', stuck);
console.log('decisions', moves, 'stands', stands, 'spent', spent.toFixed(0) + ' ms', 'tiles', footing.tiles.size);
console.log('places looked at', samples, 'wrong', badS, (100 * badS / samples).toFixed(2) + '%');
for (const [k, e] of [...tally].sort((a, b) => b[1].n - a[1].n).slice(0, SHOW)) console.log(String(e.n).padStart(6), k.split(' | ').map((s, i) => i === 2 ? label(s) : s).join(' | '), 'max', e.max.toFixed(2), 'at', e.at.join(','));
process.exit(badS > LIMIT * samples ? 1 : 0);
