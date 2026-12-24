#!/usr/bin/env node
/**
 * Measures the strips of bare ground between street edges and whatever stands
 * beside them (landmark models, building footprints, squares), with the game's
 * own code (no browser). It backs the numbers in the design
 * and is the check to run when streets or buildings move. From the repository root:
 *
 *     node tools/geography/edgescan.js [--list]
 *
 * From every road sample (2 m apart) a ray leaves the street's outer edge on
 * each side and stops at the first thing within 20 m. It prints metres of
 * street edge by host kind and gap width, and with --list the runs (same
 * street, side and host, widths within 1.5 m of each other): length, width
 * range, rise of the ground from the street edge to the host (dh), and where.
 * Read-only: it writes nothing.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
// Run in this process's own context: a vm.createContext global makes every global lookup slow (the plan index took over 2 minutes).
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
for (const f of ['geo/frames', 'geo/geometry', 'plan/schema', 'plan/roadkinds', 'plan/roadnet', 'plan/groundshape', 'plan/mapgrid', 'plan/cityplan', 'world/terrain', 'world/models', 'world/roads', 'world/foundations', 'world/squares']) load('src/' + f + '.js');
const Rome = ctx.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);
const net = plan.roads;
// obstacles
const obs = [];
for (const rec of plan.records('landmarks')) for (const [x0, z0, x1, z1] of Rome.foundations.cover(rec)) obs.push({ kind: 'lm', id: rec.id, name: rec.name, x0, z0, x1, z1 });
const pip = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const fps = plan.records('footprints').map((r) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of r.polygon) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } return { r, x0, x1, z0, z1 }; });
const roadPolys = Rome.roads.coverPolygons(net);
const B = 16, grid = new Map();
const put = (o, x0, z0, x1, z1) => { for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); } };
for (const o of obs) put(o, o.x0, o.z0, o.x1, o.z1);
for (const f of fps) put({ kind: f.r.type === 'plaza' ? 'plaza' : 'fp', id: f.r.id, name: f.r.name, ring: f.r.polygon, x0: f.x0, z0: f.z0, x1: f.x1, z1: f.z1 }, f.x0, f.z0, f.x1, f.z1);
for (const q of roadPolys) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } put({ kind: 'road', ring: q, x0, z0, x1, z1 }, x0, z0, x1, z1); }
const hit = (x, z) => { const l = grid.get(Math.floor(x / B) + ',' + Math.floor(z / B)); if (!l) return null; let road = null; for (const o of l) { if (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1) continue; if (o.ring ? pip(o.ring, x, z) : true) { if (o.kind === 'road') road = o; else return o; } } return road; };
const MAX = 20, runs = []; let total = 0, open = 0, road = 0;
const hist = {}; const bucket = (w) => w < 0.3 ? '0 flush' : w < 1.2 ? '1 <1.2' : w < 3 ? '2 1.2-3' : w < 5 ? '3 3-5' : w < 8 ? '4 5-8' : w < 14 ? '5 8-14' : '6 14-20';
for (const edge of net.edges) {
  for (const side of [1, -1]) {
    let run = null;
    for (const s of edge.samples) {
      total++;
      let w = null, o = null;
      for (let d = 0.3; d <= MAX; d += 0.25) { const x = s.x + s.nx * side * (s.half + d), z = s.z + s.nz * side * (s.half + d); o = hit(x, z); if (o) { w = d; break; } }
      let key;
      if (!o) { open++; key = null; } else if (o.kind === 'road') { road++; key = null; } else {
        const ex = s.x + s.nx * side * s.half, ez = s.z + s.nz * side * s.half;
        const fx = s.x + s.nx * side * (s.half + w), fz = s.z + s.nz * side * (s.half + w);
        const dh = terrain.heightAt(fx, fz) - terrain.heightAt(ex, ez);
        key = o.kind + ' ' + o.id; const b = bucket(w);
        hist[o.kind + ' ' + b] = (hist[o.kind + ' ' + b] || 0) + 1;
        if (run && run.key === key && Math.abs(run.last - w) < 1.5) { run.n++; run.ws.push(w); run.dh.push(dh); run.last = w; }
        else { if (run) runs.push(run); run = { key, name: o.name, st: edge.record.id, n: 1, ws: [w], dh: [dh], last: w, at: [Math.round(ex), Math.round(ez)] }; }
        continue;
      }
      if (run) { runs.push(run); run = null; }
    }
    if (run) runs.push(run);
  }
}
console.log('samples*sides', total, 'open(>20m)', open, 'faces another road', road);
console.log(Object.keys(hist).sort().map((k) => k + ': ' + hist[k] * 2 + ' m').join('\n'));
console.log('runs', runs.length);
if (process.argv.includes('--list')) for (const r of runs.sort((a, b) => b.n - a.n)) { const mn = Math.min(...r.ws), mx = Math.max(...r.ws), dh = r.dh; console.log(r.st, r.key, (r.name || '').slice(0, 26), 'len', r.n * 2, 'w', mn.toFixed(1) + '-' + mx.toFixed(1), 'dh', Math.min(...dh).toFixed(1) + '..' + Math.max(...dh).toFixed(1), 'at', r.at.join(',')); }
