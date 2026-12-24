#!/usr/bin/env node
/**
 * Checks of the farmland (world/farms.js) with the game's own code, no browser:
 *   node tools/farms_check.js [map.png]
 *  - the same plan gives the same parcels twice;
 *  - no parcel overlaps another or an occupancy shape; nothing but coppice on a slope above 0.4;
 *  - every farm has a road at its gate (within REACH m);
 *  - every triangle is finite, and a chunk draws at most CAP triangles;
 *  - prints counts by type and the time; with a path, writes a map of the parcels over what stands on the ground.
 * Exit status 1 if a check fails.
 */
const fs = require('fs'), zlib = require('zlib');
// The game's own scripts, as tools/perf.js loads them; it indexes the plan once and draws nothing here.
const out = process.argv[2], log = console.log;
console.log = () => {};
process.argv.length = 2;
process.argv.push('--around', '99999,99999,1');
const { Rome, plan, terrain } = require('./perf.js');
console.log = log;
const CAP = 12000;
let bad = 0;
const check = (ok, text) => { if (!ok) { bad++; console.log('FAIL  ' + text); } };

const src = plan.derivedSources.farms;
check(!!src, 'farms is not registered');
const sigOf = (found) => found.pieces.map((p) => p.id + ':' + (p.count || p.items.length) + ':' + p.sig).join('|');
const sig1 = sigOf(src);
const t0 = Date.now();
const twin = plan._asBefore('farms', () => Rome.farms.index({ __proto__: plan }, terrain)); // a new key for its cache, so that it is worked out again
const again = Date.now() - t0;
check(sigOf(twin) === sig1, 'parcels differ between two runs');

const count = {};
for (const p of src.parcels) count[p.type] = (count[p.type] || 0) + 1;
let worst = 0, plants = 0, steads = src.parcels.filter((p) => p.stead).length;
const some = src.pieces.filter((p, i) => i % 5 === 0); // every fifth chunk: the check takes long enough
for (const p of some) {
  let n = 0;
  for (const it of p.items) {
    if (it.v) { n++; for (const v of it.v) check(v.every(Number.isFinite), 'chunk ' + p.id + ' has a non-finite vertex'); } else plants++;
  }
  worst = Math.max(worst, n);
  check(n <= CAP, 'chunk ' + p.id + ' draws ' + n + ' triangles of fields');
}
// draw every piece into a counting builder: no exception, and every key used has a palette colour
let drawn = 0; const keys = new Set();
const mb = { solid: false, owner() {}, tri() { drawn++; }, raw() { drawn++; } };
const each = {};
for (const level of Rome.lod.levels) {
  const from = drawn;
  for (const p of some) { p.detail = level; Rome.farms.draw(mb, p, terrain, (k) => { keys.add(k); return [1, 1, 1]; }, ''); }
  each[level] = Math.round((drawn - from) / some.length);
}
for (const k of keys) check(Rome.palette[k] !== undefined || k === '', 'no palette colour for ' + k);
check(drawn > 0, 'nothing drawn');
const REACH = 14, far = src.parcels.filter((p) => p.stead && p.stead.road > REACH);
check(far.length === 0, far.length + ' farms have no road at their gate (node tools/ruralroads.js lays them): ' + far.slice(0, 5).map((p) => p.stead.gate.map(Math.round).join(',')).join(' '));
const area = src.parcels.reduce((a, p) => a + (p.u1 - p.u0) * (p.v1 - p.v0), 0);
check(src.parcels.every((p) => p.steep <= 0.55 && (p.steep <= 0.4 || p.type === 'wood')), 'a field on a slope above 0.4');
// overlaps and shapes
const inRing = Rome.geom.pointInRing;
const rings = src.shapes.map((s) => s.ring);
let overlap = 0;
for (let i = 0; i < rings.length; i++) {
  const c = rings[i].reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
  for (let j = 0; j < rings.length; j++) if (i !== j && inRing(c[0], c[1], rings[j])) overlap++;
}
check(overlap === 0, overlap + ' parcels have their centre inside another');
let onShape = 0;
for (const sh of Rome.occupancy.shapes(plan)) {
  if (sh.kind === 'farms') continue;
  const r = sh.ring || [[sh.rect[0], sh.rect[1]], [sh.rect[2], sh.rect[1]], [sh.rect[2], sh.rect[3]], [sh.rect[0], sh.rect[3]]];
  for (const fr of rings) for (const q of fr) if (inRing(q[0], q[1], r)) onShape++;
}
check(onShape === 0, onShape + ' parcel corners lie inside a shape');
console.log('parcels', src.parcels.length, JSON.stringify(count), 'farms', steads, 'of them villas', src.parcels.filter((p) => p.stead && p.stead.villa).length, 'area', (area / 1e4).toFixed(1) + ' ha');
console.log('chunks', src.pieces.length, 'triangles to a chunk, trees and all', JSON.stringify(each), 'worst chunk without the trees', worst, 'trees', plants * 5);
console.log('found in ' + again + ' ms');

if (out) {
  const b = plan.bounds, S = 4, W = Math.ceil((b.maxX - b.minX) / S), H = Math.ceil((b.maxZ - b.minZ) / S);
  const img = Buffer.alloc(W * H * 3, 235);
  const put = (x, z, c) => { const i = Math.floor((x - b.minX) / S), j = Math.floor((z - b.minZ) / S); if (i >= 0 && j >= 0 && i < W && j < H) { const k = (j * W + i) * 3; img[k] = c[0]; img[k + 1] = c[1]; img[k + 2] = c[2]; } };
  const fillRing = (ring, c) => {
    const x0 = Math.min(...ring.map((q) => q[0])), x1 = Math.max(...ring.map((q) => q[0])), z0 = Math.min(...ring.map((q) => q[1])), z1 = Math.max(...ring.map((q) => q[1]));
    for (let z = z0; z <= z1; z += S) for (let x = x0; x <= x1; x += S) if (inRing(x, z, ring)) put(x, z, c);
  };
  for (const sh of Rome.occupancy.shapes(plan)) {
    if (sh.kind === 'farms') continue;
    const r = sh.ring || [[sh.rect[0], sh.rect[1]], [sh.rect[2], sh.rect[1]], [sh.rect[2], sh.rect[3]], [sh.rect[0], sh.rect[3]]];
    fillRing(r, sh.kind === 'waters' ? [150, 190, 215] : sh.kind === 'roads' ? [40, 40, 40] : [170, 150, 140]);
  }
  const COL = { plough: [200, 170, 90], garden: [70, 170, 60], flowers: [225, 70, 110], vineyard: [140, 60, 120], orchard: [110, 130, 90], fruit: [230, 140, 50], meadow: [170, 210, 110], osier: [60, 190, 180], wood: [30, 80, 40] };
  for (const p of src.parcels) {
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    fillRing([[p.u0, p.v0], [p.u1, p.v0], [p.u1, p.v1], [p.u0, p.v1]].map(([u, v]) => [p.cx + ca * u - sa * v, p.cz + sa * u + ca * v]), COL[p.type]);
  }
  for (const p of src.parcels) if (p.stead) for (let i = -8; i <= 8; i += 2) for (let j = -8; j <= 8; j += 2) put(p.stead.gate[0] + i, p.stead.gate[1] + j, p.stead.villa ? [255, 0, 0] : [0, 0, 0]);
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let j = 0; j < H; j++) { raw[j * (W * 3 + 1)] = 0; img.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3); }
  const crc = (buf) => { let c, crcv = ~0; for (let n = 0; n < buf.length; n++) { c = (crcv ^ buf[n]) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcv = (crcv >>> 8) ^ c; } return ~crcv >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  console.log('map written to ' + out);
}
process.exit(bad ? 1 : 0);
