#!/usr/bin/env node
/**
 * Checks the flats one can climb to (src/flats/, data/city/flats.js), no browser. From the repository root:
 *
 *     node tools/flats_check.js [--all]
 *
 * In every few dozenth chunk of the city, and round the flats that have a record, it draws the houses with the flats switched off and on: both have to be the same to the last
 * corner. Of the flats it finds it takes some of every layout and steepness of stair and walks with the game's own walking body and collision from the street door up into the
 * room, to its window and down again. It fails when the body is stopped or falls, when a record has no flat, and when a tenant has nowhere to stand.
 * `--all` counts the open street stairs of the whole city, with and without a flat (a minute or two). Exit status 1 if something fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const DT = 1 / 60, NEAR = 0.25, STUCK = 2.5, DROP = 0.45, REACH = 40;
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
load('data/textures.js');
// what the game loads, in its order, less the parts that need a screen (as tools/walk_check.js)
const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player)|world\/(roadhandles|gizmo)/;
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const m of page.matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) {
  try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; }
}
const Rome = ctx.Rome;
let bad = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; };

const gate = fs.readFileSync(path.join(ROOT, 'src/ui/flats-gate.js'), 'utf8');
for (const f of ['data/city/flats.js'].concat(fs.readdirSync(path.join(ROOT, 'src/flats')).map((n) => 'src/flats/' + n))) say(gate.includes("'" + f + "'") && !page.includes(f), f + ' is loaded by the gate alone');

const plan = new Rome.CityPlan(Rome.data.snapshot()), terrain = new Rome.Terrain(plan);
plan.useGround(terrain);
const records = Rome.data.get('flats'), EVERY = process.argv.includes('--all') ? 1 : 45, EACH = 5; // of every layout and step so many are walked
const chunks = [...plan.chunks.values()].filter((c, i) => { const p = plan.chunkCentre(c.col, c.row), half = plan.chunkSize / 2 + REACH; return i % EVERY === 0 || records.some(({ door }) => Math.abs(door[0] - p[0]) < half && Math.abs(door[1] - p[1]) < half); });
const build = (c) => Rome.massing.buildChunkMesh(c, terrain, {}, {}, 'near');
const same = (m, o) => { const p = m && m.geometry.attributes, q = o && o.geometry.attributes; return !p ? !q : Object.keys(p).every((k) => { const u = (p[k].array || p[k].data.array), v = (q[k].array || q[k].data.array); return u.length === v.length && u.every((n, j) => n === v[j]); }); };

for (const f of ['flats', 'fit', 'furniture']) load('src/flats/' + f + '.js');
const kit = Rome.flatkit, kinds = new Map(), found = [];
const stairs = new Set();
let blocked = 0, differ = 0, tris = 0, most = 0, sum = 0, worst = 0;
const house = kit.house;
kit.house = (E, b, g, st, ...a) => { house(E, b, g, st, ...a); for (const t of st) stairs.add([b.lot.id, t.wi, t.k, t.i].join('.')); };
for (const c of chunks) {
  if (EVERY > 1) { Rome.flats = undefined; const off = build(c); Rome.flats = kit; const on = build(c); if (!same(off, on)) { Rome.flats = undefined; if (!same(build(c), on)) differ++; } } // (a few chunks come out otherwise when drawn a second time)
  Rome.flats = kit;
  const mesh = build(c), list = (mesh && mesh.userData.flats) || [];
  for (const flat of list) {
    found.push(flat);
    const kind = (flat.high ? 'second floor' : 'first floor') + ', steps ' + flat.go + ' m deep';
    if (!kinds.has(kind)) kinds.set(kind, []);
    const l = kinds.get(kind);
    if (flat.rec || l.length < EACH) l.push({ flat, mesh });
  }
}
if (EVERY > 1) say(!differ, 'the houses of ' + chunks.length + ' chunks are drawn the same with the flats on and off');
console.log('      ' + stairs.size + ' open street stairs in ' + chunks.length + ' chunks, ' + found.length + ' with a flat, ' + found.filter((f) => f.high).length + ' of them on the second floor, ' + found.filter((f) => f.windows.some((w) => !w.shut && w.u0 > f.room.u0)).length + ' with an open window');
for (const rec of records) say(found.some((f) => f.rec === rec || (f.rec && f.rec.id === rec.id)), rec.name + ': a house with room for it stands at the street door');

for (const [kind, l] of kinds) for (const { flat, mesh } of l) {
  const solids = new Rome.CollisionWorld(), start = performance.now(), steps = flat.steps({});
  let r;
  do r = steps.next(); while (!r.done);
  worst = Math.max(worst, performance.now() - start);
  const n = r.value.geometry.attributes.position.count / 3;
  sum += n; tris++; most = Math.max(most, n);
  solids.add('chunk', mesh.userData.collision); solids.add('flat', r.value.userData.collision);
  const { room, door } = flat, name = kind + ', ' + flat.id, p = (u, d) => { const q = flat.at(u, 0, d); return [q[0], q[2]]; }, landing = (flat.first.head + flat.back) / 2, dm = (door.d0 + door.d1) / 2;
  const w = flat.windows.filter((q) => q.u0 > room.u0).sort((a, b) => (a.shut ? 1 : 0) - (b.shut ? 1 : 0))[0] || { u0: room.u0 + room.wide / 2, u1: room.u0 + room.wide / 2 }, um = (w.u0 + w.u1) / 2;
  const street = p(0.6, -1.7), up = (flat.rec ? [flat.rec.arrive, p(0.6, -0.5)] : []).concat([p(0.6, 0.12), p(0.6, landing)]).concat(flat.high ? [p(flat.u2 + 0.6, landing), p(flat.u2 + 0.6, dm), p(um, dm), p(um, room.d0 + 0.75)] : [p(0.6, dm), p(room.u0 + Math.max(0.55, Math.min(um - room.u0, room.wide - 1.35)), dm), p(room.u0 + Math.max(0.55, Math.min(um - room.u0, room.wide - 1.35)), room.d0 + 0.65), p(um, room.d0 + 0.65)]);
  say(...walk(up.concat(up.slice(0, -1).reverse()), up.length - 1, flat, name, solids));
  if (!walk([street, p(0.6, 0.12)], -1, flat, name, solids)[0]) blocked++;
  const s = kit.spots(flat);
  if (s.tenant.length < 3 || !kit.plan(flat).length || !s.flame) say(false, name + ': no place for a tenant, or no lamp; ' + kit.plan(flat).map((t) => t.name).join(' '));
}
console.log('      ' + blocked + ' of ' + tris + ' street doors have something in the way before them, as without the flats');
console.log('      a flat is ' + Math.round(sum / tris) + ' triangles, at most ' + most + '; made in at most ' + worst.toFixed(0) + ' ms');
process.exit(bad ? 1 : 0);

/** Walks the way there and back with the player's own body (ecs/systems/player.js); `top` is the point at the window. Returns [ok, words]. */
function walk(way, top, flat, name, solids) {
  const C = Rome.C, player = C.PlayerControlled(), body = C.Body(), t = C.Transform(), v = C.Velocity(), eye = C.CameraTarget();
  const world = { each: (keys, fn) => fn(1, player, body, t, v), get: () => eye }, system = new Rome.systems.PlayerBodySystem(plan, terrain, solids);
  [t.x, t.z] = way[0];
  const h = terrain.heightAt(t.x, t.z), inside = flat.of(t.x, t.z)[1] > 0;
  t.y = inside ? flat.floorY + flat.lift + 0.01 : Math.max(h, solids.groundAt(t.x, t.z, h + 1));
  const at = () => { const [u, d] = flat.of(t.x, t.z); return 'u ' + u.toFixed(2) + ', d ' + d.toFixed(2) + ', ' + (t.y - flat.floorY).toFixed(2) + ' m up'; };
  for (let i = 1; i < way.length; i++) {
    const [x, z] = way[i];
    let best = Infinity, still = 0, stood = t.y;
    for (;;) {
      const d = Math.hypot(x - t.x, z - t.z);
      if (d < NEAR) break;
      if (d < best - 0.02) { best = d; still = 0; } else still += DT;
      if (still > STUCK) return [false, name + ': stopped at ' + at() + ', ' + d.toFixed(1) + ' m short of point ' + i];
      body.wishX = ((x - t.x) / d) * player.walkSpeed; body.wishZ = ((z - t.z) / d) * player.walkSpeed;
      system.update(DT, world);
      if (body.grounded) stood = t.y; else if (stood - t.y > DROP) return [false, name + ': fell at ' + at()];
    }
    if (i === top && Math.abs(t.y - flat.floorY - flat.room.y) > 0.1) return [false, name + ': not on the floor of the room, but at ' + at()];
  }
  return [top < 0 || Math.abs(t.y - flat.floorY) < 0.9, name + ': walked up to the window and down again'];
}
