#!/usr/bin/env node
/**
 * Per-chunk cost report, with the game's own code (no browser). From the repository root:
 *
 *     node tools/perf.js            totals, the share of each kind of record, the heaviest chunks
 *     node tools/perf.js --around forum|colosseum|city|x,z,r   only the chunks within r m of the viewpoint
 *     node tools/perf.js --detail near,mid,far   only these levels
 *     node tools/perf.js --budget   exit status 1 if a chunk is over its budget (tools/check.js --budget runs it)
 *
 * A chunk is built as the game builds it (world/massing.js) at each level of detail (render/lod.js) and
 * its triangles are counted by kind of record. Budgets are `Rome.lod.budget`, so a new kind of detail that
 * goes over shows up here, not as a slow game a month later. Takes about a minute to index the plan, then
 * 0.1 s a chunk at near and 0.02 s at mid and far.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);

function boot() {
  // Run in this process's own context: a vm.createContext global makes every global lookup slow (the plan index took over 2 minutes).
  const ctx = globalThis;
  ctx.window = ctx; ctx.location = { search: '' };
  const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
  load('vendor/three.min.js'); load('src/rome.js');
  for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
  load('data/textures.js');
  // The scripts of index.html that need no browser, in its order.
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const skip = /rome\.js|core\/input|core\/game|render\/(context|post|atmosphere|particles)|ecs\/systems|editor\/|overlaymap|src\/main|loading|world\/roadhandles/;
  for (const m of html.matchAll(/<script src="(src\/[^"]+)"/g)) if (!skip.test(m[1])) {
    try { load(m[1]); } catch (e) { console.error('skipped ' + m[1] + ': ' + e.message); }
  }
  return ctx;
}

const ctx = boot();
const Rome = ctx.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);

const material = {};
const VIEWS = { forum: [0, 0, 700], colosseum: null, city: [0, 0, 1400] };
const lm = plan.get('landmarks', 'lm-0001');
if (lm) VIEWS.colosseum = [lm.position[0], lm.position[1], 700];
// --around x,z,r (or forum, colosseum, city) builds only the chunks within r metres of (x, z); z grows south.
const ai = args.indexOf('--around');
const sel = ai >= 0 ? VIEWS[args[ai + 1]] || args[ai + 1].split(',').map(Number) : null;
const di = args.indexOf('--detail');
const LEVELS = di >= 0 ? args[di + 1].split(',') : ['near', 'mid', 'far'];
const si0 = args.indexOf('--sample');
const K = si0 >= 0 ? +args[si0 + 1] : 1;
const chunks = [...plan.chunks.values()].filter((c) => {
  if (K > 1 && (c.col % K || c.row % K)) return false;
  if (!sel) return true;
  const m = plan.chunkCentre(c.col, c.row);
  return Math.hypot(m[0] - sel[0], m[1] - sel[1]) <= sel[2];
});
const result = {};
for (const level of LEVELS) {
  const stats = [], byKind = {};
  const t0 = Date.now();
  for (const chunk of chunks) {
    const t = Date.now();
    const mesh = Rome.massing.buildChunkMesh(chunk, terrain, material, material, level);
    if (!mesh) continue;
    const tris = mesh.geometry.getAttribute('position').count / 3;
    stats.push({ key: chunk.key, tris, ms: Date.now() - t });
    const own = mesh.userData.owners;
    for (let i = 0; i < own.length; i++) {
      const end = i + 1 < own.length ? own[i + 1].from : tris;
      byKind[own[i].kind] = (byKind[own[i].kind] || 0) + (end - own[i].from);
    }
  }
  const total = stats.reduce((n, s) => n + s.tris, 0);
  stats.sort((a, b) => b.tris - a.tris);
  result[level] = { stats, total, byKind };
  console.log('[' + level + '] chunks ' + stats.length + '  triangles ' + total + '  mean/chunk ' + Math.round(total / Math.max(1, stats.length)) + '  build ms ' + (Date.now() - t0));
  console.log('   by kind:', Object.entries(byKind).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v + ' (' + ((100 * v) / total).toFixed(0) + '%)').join(', '));
  console.log('   heaviest:', stats.slice(0, 5).map((s) => s.key + ' ' + s.tris).join(', '));
}

// --views: what the camera would draw from the three viewpoints of src/bench.js, with the levels of detail and
// with everything near (the old game). Every `--sample`th chunk in each direction is built and the sums are scaled up.
if (args.includes('--views')) {
  const si = args.indexOf('--sample');
  const k = si >= 0 ? +args[si + 1] : 1;
  const at = new Map();
  for (const level of LEVELS) for (const s of result[level].stats) { if (!at.has(s.key)) at.set(s.key, {}); at.get(s.key)[level] = s.tris; }
  const b = plan.config.bounds, col = plan.get('landmarks', 'lm-0001');
  const views = [
    ['Forum', 0, 0, 300, 260], ['Colosseum valley', col ? col.position[0] : 0, col ? col.position[1] : 0, 350, 300],
    ['Whole city', (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, 900, 1100],
  ];
  for (const [name, x, z, back, up] of views) {
    const ex = x, ez = z + back, h = up; // the eye, as the bench puts it
    let all = 0, lod = 0, n = 0;
    const count = { near: 0, mid: 0, far: 0 };
    for (const chunk of chunks) {
      const m = plan.chunkCentre(chunk.col, chunk.row);
      const d = Math.hypot(m[0] - ex, m[1] - ez);
      if (d > 1400) continue; // the view distance
      const t = at.get(chunk.key);
      if (!t) continue;
      const level = Rome.lod.levelFor(Math.hypot(d, h), null);
      all += t.near || 0; lod += t[level] || 0; n++; count[level]++;
    }
    console.log(name + ': ' + n * k * k + ' chunks drawn, triangles ' + (all * k * k / 1e6).toFixed(2) + ' M with everything near, ' + (lod * k * k / 1e6).toFixed(2) + ' M with levels (' + (100 - 100 * lod / all).toFixed(0) + '% fewer); near ' + count.near * k * k + ', mid ' + count.mid * k * k + ', far ' + count.far * k * k);
  }
}

// Budget: no chunk over Rome.lod.budget at its level. A chunk that is over is listed with what fills it.
if (args.includes('--budget')) {
  let over = 0;
  for (const level of LEVELS) {
    const cap = Rome.lod.budget[level];
    for (const s of result[level].stats) {
      if (s.tris <= cap) continue;
      over++;
      console.log('OVER  chunk ' + s.key + ' at ' + level + ': ' + s.tris + ' triangles, budget ' + cap + ' (render/lod.js)');
    }
  }
  console.log(over ? over + ' chunk(s) over budget' : 'every chunk is within its budget');
  process.exit(over ? 1 : 0);
}

module.exports = { Rome, plan, terrain, result };
