#!/usr/bin/env node
/**
 * Scans the whole map for gaps where models and paved squares meet the ground,
 * with the game's own code (no browser). From the repository root:
 *
 *     node tools/geography/gapscan.js [--list]
 *
 * Counts, over every landmark model and every paved square:
 *   floating  the floor stands higher than the ground at its edge by more than 0.25 m,
 *             so sky shows under the edge unless a wall reaches down;
 *   exposed   the ground at the edge stands higher than the floor by more than 0.25 m,
 *             so the cut edge of the ground is open unless a wall closes it.
 * `closed` is how many of them the foundation walls (src/world/foundations.js)
 * close. Without foundations every gap stays; with them `closed` equals `gaps`.
 * Squares are checked at their edge against the skirt and kerb of
 * src/world/squares.js. The `?gaps` option of the game shows the same walls in
 * magenta. Exit status 1 if any gap is left open.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
// Run in this process's own context: a vm.createContext global makes every global lookup slow (the plan index took over 2 minutes).
const ctx = globalThis;
ctx.window = ctx;
ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js');
load('src/rome.js');
for (const d of ['data/city', 'data/models']) {
  for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
}
for (const f of ['geo/frames', 'geo/geometry', 'plan/schema', 'plan/roadkinds', 'plan/roadnet', 'plan/groundshape', 'plan/mapgrid', 'plan/cityplan', 'world/terrain', 'world/models', 'world/roads', 'world/foundations', 'world/squares']) {
  load('src/' + f + '.js');
}
const Rome = ctx.Rome;
const plan = new Rome.CityPlan(Rome.data.snapshot());
const terrain = new Rome.Terrain(plan);

// Models.
const m = Rome.foundations.scan(plan, terrain);

// Squares: the ground at each edge against the kerb (level + KERB_H) and the foot of the skirt.
const TOL = 0.25;
const sq = { squares: 0, edges: 0, gaps: 0, floating: 0, exposed: 0, closed: 0, list: [] };
for (const rec of plan.records('footprints')) {
  if (rec.type !== 'plaza' || !Number.isFinite(rec.level)) continue;
  let ring = rec.polygon;
  if (Rome.geom.signedArea(ring) < 0) ring = ring.slice().reverse();
  sq.squares++;
  const hi = rec.level + Rome.squares.KERB_H;
  let gaps = 0, floating = 0, exposed = 0, closed = 0, edges = 0, worst = 0, at = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const out = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    for (let t = 2.5; t < len; t += 5) {
      const x = a[0] + ((b[0] - a[0]) * t) / len, z = a[1] + ((b[1] - a[1]) * t) / len;
      const px = x + out[0] * 1.5, pz = z + out[1] * 1.5;
      if (!terrain.uncovered([[px + 0.1, pz], [px - 0.1, pz], [px, pz + 0.1]]).length) continue; // a street or platform runs on: no edge
      edges++;
      const g = terrain.heightAt(x, z);                                  // the cut edge of the ground
      const g2 = terrain.heightAt(x + out[0] * 2, z + out[1] * 2);       // where the skirt's foot is taken
      const foot = Math.min(rec.level, g, g2) - Rome.squares.DEPTH;
      // gaps without the extra wall: ground below the skirt's old foot (taken from g2 alone) or above the kerb
      const floats = Math.min(g, g2) < Math.min(rec.level, g2) - Rome.squares.DEPTH;
      const over = g > hi + TOL;
      if (!floats && !over) continue;
      gaps++;
      if (floats) floating++; else exposed++;
      const w = Math.max(foot - Math.min(g, g2) + Rome.squares.DEPTH, g - hi);
      if (w > worst) { worst = w; at = [Math.round(x), Math.round(z)]; }
      if (Rome.squares.wallTop(hi, g) >= g && foot <= Math.min(g, g2)) closed++;
    }
  }
  sq.edges += edges; sq.gaps += gaps; sq.floating += floating; sq.exposed += exposed; sq.closed += closed;
  if (gaps) sq.list.push({ id: rec.id, name: rec.name, edges, gaps, floating, exposed, closed, worst: +worst.toFixed(1), at });
}

const show = process.argv.includes('--list');
console.log('MODELS  %d models, %d footprint edges on bare ground: %d gaps (%d floating, %d exposed); walls close %d',
  m.models, m.edges, m.gaps, m.floating, m.exposed, m.closed);
if (show) for (const r of m.list) console.log('  ', JSON.stringify(r));
console.log('SQUARES %d squares, %d edges on bare ground: %d gaps (%d floating, %d exposed); walls close %d', sq.squares, sq.edges, sq.gaps, sq.floating, sq.exposed, sq.closed);
if (show) for (const r of sq.list) console.log('  ', JSON.stringify(r));
console.log('TOTAL gaps without foundations: %d; still open with them: %d', m.gaps + sq.gaps, m.gaps - m.closed + sq.gaps - sq.closed);
process.exit(m.gaps - m.closed + sq.gaps - sq.closed ? 1 : 0);
