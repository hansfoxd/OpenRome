#!/usr/bin/env node
/**
 * Counts the ends of covered walks (the arcades of the design and K38) that are open where they should be closed, with
 * the game's own code (no browser). Run it after a change to the arcades of src/world/blocks.js or monumental.js. From
 * the repository root:
 *
 *     node tools/geography/arcadegaps.js [--list]
 *
 * Each arcaded building is drawn as the game draws it, and each end of its walk is looked at beside the side wall:
 *   floor  points 5 cm inside the side wall, from the front to the back of the walk, must have the walk's floor
 *   back   the back wall must reach the side wall: something upright stands in the last 5 cm, at 1 and at 2 m
 *   past   the back wall must not run on more than 5 cm beyond the side wall
 * Exit status 1 if an end fails.
 */
process.argv.splice(2, 0, '--around', '1e9,1e9,1'); // perf.js boots the plan and builds no chunk
const log = console.log;
console.log = () => {};
const { Rome, plan, terrain } = require('../perf.js');
console.log = log;

// the arcaded buildings, by the piece that draws them
const pieces = [];
for (const c of plan.chunks.values()) for (const p of c.derived || []) {
  if (p.source !== 'blocks') continue;
  const list = p.items.filter((it) => it.t === 'b' && it.b.arcade).map((it) => it.b);
  if (list.length) pieces.push([p, list]);
}
const surf = () => [1, 1, 1];
const IN = 0.05;
let ends = 0;
const bad = { floor: 0, back: 0, past: 0 }, failed = [];
for (const [piece, list] of pieces) {
  const mb = new Rome.massing.MeshBuilder();
  mb.detail = 'near';
  Rome.blockfill.draw(mb, piece, terrain, surf, [1, 1, 1]);
  const tris = new Map(), p = mb.pos.subarray(0, mb.count * 3);
  mb.owners.forEach((o, i) => {
    const to = i + 1 < mb.owners.length ? mb.owners[i + 1].from : p.length / 9;
    if (!tris.has(o.id)) tris.set(o.id, []);
    for (let t = o.from; t < to; t++) tris.get(o.id).push(t * 9);
  });
  for (const b of list) {
    const T = tris.get(b.lot.id) || [], front = b.mon ? b.shells[0] : b.wings[0], o = front.faces[0].o, e = [-o[1], o[0]];
    const walk = b.arcade, middle = [(front.ring[0][0] + front.ring[1][0]) / 2, (front.ring[0][1] + front.ring[1][1]) / 2];
    for (const i of [0, 1]) {
      const c = front.ring[i];
      let v;
      if (b.mon) v = b.lot.sides[i];
      else {
        const [q, r] = b.court ? b.wings[i ? 1 : 3].ring : [c, front.ring[i ? 2 : 3]];
        const far = Math.hypot(q[0] - c[0], q[1] - c[1]) < 0.01 ? r : q;
        v = [far[0] - c[0], far[1] - c[1]];
      }
      const deep = -(v[0] * o[0] + v[1] * o[1]), inward = Math.sign((middle[0] - c[0]) * e[0] + (middle[1] - c[1]) * e[1]);
      // the point `d` behind the front and `u` along it from the side wall, towards the middle
      const at = (d, u) => [c[0] + (v[0] * d) / deep + e[0] * u * inward, c[1] + (v[1] * d) / deep + e[1] * u * inward];
      const floor = (x, z) => T.some((k) => {
        const s = (a, q) => (p[q] - p[a]) * (z - p[a + 2]) - (p[q + 2] - p[a + 2]) * (x - p[a]);
        if (Math.max(p[k + 1], p[k + 4], p[k + 7]) - Math.min(p[k + 1], p[k + 4], p[k + 7]) > 0.05 || Math.abs(p[k + 1] - b.floorY) > 0.05) return false;
        const f = [s(k, k + 3), s(k + 3, k + 6), s(k + 6, k)];
        return f.every((q) => q >= -1e-6) || f.every((q) => q <= 1e-6);
      });
      // how far the back wall reaches at height y: along the front from the side wall, its nearest and farthest points there
      const wall = (y) => {
        let lo = Infinity;
        const q0 = at(walk, 0);
        for (const k of T) {
          const pts = [k, k + 3, k + 6].map((a) => [(p[a] - q0[0]) * e[0] * inward + (p[a + 2] - q0[1]) * e[1] * inward, (p[a] - q0[0]) * o[0] + (p[a + 2] - q0[1]) * o[1], p[a + 1]]);
          if (pts.some((q) => Math.abs(q[1]) > 0.02)) continue; // not in the plane of the back wall
          for (let a = 0; a < 3; a++) {
            const m = pts[a], n = pts[(a + 1) % 3];
            if (m[2] > y === n[2] > y) continue;
            lo = Math.min(lo, m[0] + ((n[0] - m[0]) * (y - m[2])) / (n[2] - m[2]));
          }
        }
        return lo;
      };
      ends++;
      const why = [];
      if ([0.1, 0.35, 0.65, 0.97].some((s) => !floor(...at(walk * s, IN)))) why.push('floor');
      const reach = [1, 2].map((y) => wall(b.floorY + y));
      if (reach.some((r) => r > IN)) why.push('back');
      if (reach.some((r) => r < -IN)) why.push('past');
      for (const w of why) bad[w]++;
      if (why.length) failed.push(b.lot.id + ' at ' + c.map((q) => q.toFixed(1)).join(', ') + ': ' + why.join(', ') + ' (back wall ' + reach.map((r) => r.toFixed(2)).join(' / ') + ')' + (b.mon ? ' K38' : ''));
    }
  }
}
console.log(failed.length + ' of ' + ends + ' arcade ends fail: ' + bad.floor + ' with a hole in the floor, ' + bad.back + ' with a gap beside the back wall, ' + bad.past + ' with a back wall that runs on past the side');
if (process.argv.includes('--list')) for (const f of failed) console.log(f);
process.exit(failed.length ? 1 : 0);
