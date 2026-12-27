#!/usr/bin/env node
/**
 * Walks up to the buildings that have an `approach` in the plan (landmarks), with the game's own walking body and
 * collision, no browser. From the repository root:
 *
 *     node tools/walk_check.js              every approach, with the neighbourhoods and without them
 *     node tools/walk_check.js lm-0021      just this landmark
 *     node tools/walk_check.js --monuments  only without the neighbourhoods (15 s instead of 45; --houses: only with them)
 *
 * `approach` is a list of [x, z]: it starts on the street, not on the building's own floor, and ends inside the door.
 * The player starts on the ground at the first point and walks (no jump, no sprint) to each of the others in turn. It fails
 *  - when the body stops getting nearer: a wall, a step too high, a prop or a statue in the way;
 *  - when it drops more than DROP at once: a floor that ends in the air;
 *  - when the ground hidden under a floor stands more than LEFT above it (it was levelled for something else), except in a
 *    model with cellars (`ownFloor`), whose lower floors lie under the ground;
 *  - when the first point is not at street level: more than STREET from the ground of the plan.
 * The stairs of a terrace whose `walk` gives their `widths` are walked too, from the ground before the last step to the top.
 * It guards against the ground, a street or a model being changed without the others: the stair of the Baths of Titus was
 * left 3 m over the street that way, twice. Run by tools/check.js. Exit status 1 if a walk fails.
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const MODES = { '--houses': false, '--monuments': true }; // the city with its neighbourhoods, and without
const mode = Object.keys(MODES).find((m) => process.argv.includes(m));
if (!mode) { // each city in a process of its own: two at once do not fit in the memory of a small machine
  const runs = Object.keys(MODES).map((m) => cp.spawnSync(process.execPath, [__filename, m, ...process.argv.slice(2)], { stdio: 'inherit' }).status);
  process.exit(runs.some((s) => s !== 0) ? 1 : 0);
}
const ROOT = path.resolve(__dirname, '..');
const DT = 1 / 60, NEAR = 0.5, STUCK = 2.5, DROP = 0.45, STREET = 0.4, REACH = 40;
const BEFORE = 5; // m before the foot of a stair that its walk starts
const LEFT = 0.6; // m: the ground of data/city/terrain.js may stand this far above a floor laid over it
const ctx = globalThis;
ctx.window = ctx; ctx.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
load('vendor/three.min.js'); load('src/rome.js');
for (const d of ['data/city', 'data/models', 'data/interiors']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
load('data/textures.js');
// what the game loads, in its order, less the parts that need a screen
const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player)|world\/(roadhandles|gizmo)/;
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) {
  try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; } // a render part that wants the screen: not needed to walk
}
const Rome = ctx.Rome;
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
let bad = 0;

const monumentsOnly = MODES[mode];
const plan = new Rome.CityPlan(Rome.data.snapshot());
plan.monumentsOnly = monumentsOnly;
const terrain = new Rome.Terrain(plan);
plan.useGround(terrain);
/** The ways up to a building: [[points, where from and to]]. */
function waysOf(rec) {
  const out = Array.isArray(rec.approach) && rec.approach.length > 1 ? [[rec.approach, 'from the street to the door']] : [];
  for (const deck of (rec.walk && rec.walk.decks) || []) (deck.widths || []).forEach((w, n) => {
    const up = deck.stairs[n].map(([x, z]) => [x, z]).reverse(), top = up[up.length - 1], far = Math.hypot(up[0][0] - top[0], up[0][1] - top[1]);
    out.push([[up[0].map((v, i) => v + ((v - top[i]) * BEFORE) / far), ...up], 'up stair ' + (n + 1)]);
  });
  return out;
}

for (const rec of plan.records('landmarks')) for (const [way, what] of only.length && !only.includes(rec.id) ? [] : waysOf(rec)) {
  const solids = new Rome.CollisionWorld();
  for (const c of plan.chunks.values()) {
    const p = plan.chunkCentre(c.col, c.row), half = plan.chunkSize / 2 + REACH;
    if (!way.some((q) => Math.abs(q[0] - p[0]) < half && Math.abs(q[1] - p[1]) < half) && !c.landmarks.includes(rec)) continue;
    const mesh = Rome.massing.buildChunkMesh(c, terrain, {}, {}, 'near');
    if (mesh && mesh.userData.collision) solids.add(c.key, mesh.userData.collision);
  }
  if (Rome.interiors.has(rec.modelId)) solids.add('inside', Rome.interiors.mesh(rec, terrain, {}).userData.collision);
  const fault = walk(plan, terrain, solids, rec, way);
  console.log((fault ? 'FAIL  ' : 'ok    ') + rec.name + (monumentsOnly ? ', without the neighbourhoods: ' : ', with the neighbourhoods: ') + (fault ? what + ': ' + fault : 'walked ' + what));
  if (fault) bad++;
}
process.exit(bad ? 1 : 0);

/** Walks the way with the player's own body (ecs/systems/player.js). Returns what went wrong, or null. */
function walk(plan, terrain, solids, rec, way) {
  const C = Rome.C, player = C.PlayerControlled(), body = C.Body(), t = C.Transform(), v = C.Velocity(), eye = C.CameraTarget();
  const world = { each: (keys, fn) => fn(1, player, body, t, v), get: () => eye };
  const system = new Rome.systems.PlayerBodySystem(plan, terrain, solids);
  const ground = terrain.heightAt(way[0][0], way[0][1]);
  t.x = way[0][0]; t.z = way[0][1];
  t.y = Math.max(ground, solids.groundAt(t.x, t.z, ground + 3));
  if (Math.abs(t.y - ground) > STREET) return 'the first point is ' + (t.y - ground).toFixed(1) + ' m off the ground, not on the street';
  for (let i = 1; i < way.length; i++) {
    const [x, z] = way[i];
    let best = Infinity, still = 0, stood = t.y;
    for (;;) {
      const d = Math.hypot(x - t.x, z - t.z);
      if (d < NEAR) break;
      if (d < best - 0.02) { best = d; still = 0; } else still += DT;
      if (still > STUCK) return 'stopped at ' + t.x.toFixed(1) + ', ' + t.z.toFixed(1) + ', height ' + t.y.toFixed(1) + ' m, ' + d.toFixed(1) + ' m short of point ' + i;
      body.wishX = ((x - t.x) / d) * player.walkSpeed; body.wishZ = ((z - t.z) / d) * player.walkSpeed;
      system.update(DT, world);
if (body.grounded) {
        stood = t.y;
        const over = !rec.ownFloor && terrain.covered(t.x, t.z) ? terrain.heightAt(t.x, t.z) - t.y : 0; // ground a floor hides: too high here, it is seen outside, against the walls
        if (over > LEFT) return 'the ground was left ' + over.toFixed(1) + ' m above the floor at ' + t.x.toFixed(1) + ', ' + t.z.toFixed(1);
      } else if (stood - t.y > DROP) return 'fell at ' + t.x.toFixed(1) + ', ' + t.z.toFixed(1) + ', from ' + stood.toFixed(1) + ' m';
    }
  }
  return null;
}
