#!/usr/bin/env node
/**
 * Makes a guided tour from a short script: places in metres over the ground, words that get the time they need, a flight along a street.
 * No browser. From the repository root:
 *
 *     node tools/tour.js find isis arch            places, streets, props, sounds and tours that have all these words
 *     node tools/tour.js make tmp/tours/x.js       lays the tour out and checks it: pace, texts, walls. Writes tmp/tours/x.json
 *     node tools/tour.js make tmp/tours/x.js --write      and puts it into data/city/tours.js under the next free number
 *     node tools/tour.js make tmp/tours/x.js --replace    the same over the tour with the `id` in the script
 *     node tools/tour.js dump tour-0006            the tour as it is now, into tmp/tours/tour-0006.json; `make` takes such a file too
 *
 * `--no-walls` leaves out the slow part (about a minute). Exit status 1 if something is wrong; then nothing is written.
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'tmp/tours'), DATA = path.join(ROOT, 'data/city/tours.js');
globalThis.window = globalThis; globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--'))), [what, ...rest] = args.filter((a) => !a.startsWith('--'));
const DEG = 180 / Math.PI, BEND = 35; // BEND: degrees a second that a ride along a street turns at most, about
const stop = (msg) => { console.error(msg); process.exit(1); };

load('vendor/three.min.js'); load('src/rome.js');
for (const f of fs.readdirSync(path.join(ROOT, 'data/city')).sort()) if (f.endsWith('.js')) load('data/city/' + f);

if (what === 'find') find(rest.map((w) => w.toLowerCase()));
else if (what === 'dump') dump(rest[0]);
else if (what === 'make' && rest[0]) make(path.resolve(rest[0]));
else stop('usage: node tools/tour.js find <words> | make <script> [--write | --replace] [--no-walls] | dump <tour id>');

/** The game's code without the parts that need a screen, and the ground (as in tools/walk_check.js). `quick`: without what is built on it. */
function city(quick) {
  for (const d of quick ? [] : ['data/models', 'data/interiors']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
  load('data/textures.js');
  const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player)|world\/(roadhandles|gizmo)/;
  for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) {
    try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; }
  }
  load('src/tours/model.js');
  const plan = new Rome.CityPlan(Rome.data.snapshot()), terrain = new Rome.Terrain(plan);
  if (!quick) plan.useGround(terrain); // 16 s
  return { plan, terrain };
}

/** The box round a model over its own origin: { r, top }. */
function box(id) {
  const m = Rome.models.get(id), b = { r: 0, top: 0, x: [0, 0], z: [0, 0] };
  for (const p of (m && m.L0) || []) for (let i = 0; i < p.positions.length; i += 3) {
    const x = p.positions[i], z = p.positions[i + 2];
    b.r = Math.max(b.r, Math.hypot(x, z)); b.top = Math.max(b.top, p.positions[i + 1]);
    b.x = [Math.min(b.x[0], x), Math.max(b.x[1], x)]; b.z = [Math.min(b.z[0], z), Math.max(b.z[1], z)];
  }
  return b;
}

// ------------------------------------------------------------------ find

function find(words) {
  if (!words.length) stop('find what?');
  const { terrain } = city(true), n = (v) => Math.round(v * 10) / 10, hit = (...t) => { const s = t.join(' ').toLowerCase(); return words.every((w) => s.includes(w)); };
  for (const r of Rome.data.get('landmarks')) if (hit(r.id, r.name, r.english)) {
    for (const d of ['data/models/', 'data/interiors/']) if (r.modelId && fs.existsSync(path.join(ROOT, d + r.modelId + '.js'))) load(d + r.modelId + '.js');
    const b = box(r.modelId), [x, z] = r.position;
    console.log(`${r.id}  ${r.name} (${r.english || ''})  at [${x}, ${z}], heading ${r.headingDeg || 0}, ground ${n(terrain.heightAt(x, z))}, ${n(b.top)} high, own x ${b.x.map(n).join(' to ')}, own y ${n(-b.z[1])} to ${n(-b.z[0])}${Rome.interiors.has(r.modelId) ? ', has rooms' : ''}`);
  }
  for (const r of Rome.data.get('gates')) if (hit(r.id, r.name, r.english)) console.log(`${r.id}  ${r.name}  gate at [${r.position}]`);
  for (const r of Rome.data.get('streets')) if (hit(r.id, r.name, r.english)) console.log(`${r.id}  ${r.name} (${r.english || ''})  ${r.width} m wide: ${JSON.stringify(r.points)}`);
  for (const [k, p] of Object.entries(Rome.propKinds.TABLE)) if (hit('prop', k, p.title, p.about)) console.log(`prop ${k}: ${p.title}. ${p.about}`);
  for (const k of Object.keys(Rome.data.get('sounds'))) if (hit('sound', k)) console.log('sound ' + k);
  for (const t of Rome.data.get('tours')) if (hit('tour', t.id, t.name)) console.log(`${t.id}  tour "${t.name}"`);
}

function dump(id) {
  const t = Rome.data.get('tours').find((r) => r.id === id);
  if (!t) stop('no tour ' + id);
  fs.mkdirSync(OUT, { recursive: true });
  const f = path.join(OUT, id + '.json');
  fs.writeFileSync(f, JSON.stringify(t, null, 1));
  console.log(path.relative(ROOT, f));
}

// ------------------------------------------------------------------ make

/** What a script gets. A place is [x, z, metres over the ground], or [x, z, h, level] for h over a level above the sea (inside a building). */
function kit({ plan, terrain }) {
  const M = Rome.tours.model, items = [], warn = [], about = {}, starts = [];
  let T = 0;
  const ground = (x, z) => terrain.heightAt(x, z);
  const P = (p) => [p[0], (p[3] === undefined ? ground(p[0], p[1]) : p[3]) + p[2], p[1]];
  const mark = (id) => plan.get('landmarks', id) || stop('no landmark ' + id);
  const aim = (a) => (typeof a === 'string' ? { on: mark(a).id } : { at: P(a) });
  const face = (x, z, lx, lz) => Math.atan2(lx - x, -(lz - z)) * DEG;

  return {
    items, warn, about, starts, ground,
    get length() { return T; },
    /** { id (only to replace a tour), name, about, by, speech } */
    tour(f) { Object.assign(about, f); },
    /** Places in a building's own frame, x to its right and y to its front (Blender's X and Y): F(x, y, h) is a place, F.deg(d) a heading, F.level its ground. */
    frame(id) {
      const r = mark(id), h = (r.headingDeg || 0) / DEG, c = Math.cos(h), s = Math.sin(h), level = ground(...r.position);
      return Object.assign((x, y, up) => [r.position[0] + x * c + y * s, r.position[1] + x * s - y * c, up || 0, level], { level, deg: (d) => (d + (r.headingDeg || 0)) % 360 });
    },
    /** The points of a street record, `back` for the other way round. */
    street(id, back) { const p = (plan.get('streets', id) || stop('no street ' + id)).points.map((q) => q.slice(0, 2)); return back ? p.reverse() : p; },
    /**
     * Camera points along `way` ([x, z] or [x, z, h]) with rounded corners, for the `cams` of a part: `speed` m/s, `h` m over the ground,
     * looking `look` m ahead at height `eye`, a point each `step` m, from second `t` of the part.
     * It starts and ends at rest (`flow`: it comes in flying) and is slower in bends. The last point has the second it ends in.
     */
    along(way, o) {
      const { speed = 10, h = 3, look = 25, eye = h, step = 16, t = 0, zoom = 1, flow = false } = o || {};
      let pts = way.map((p) => [p[0], p[1], p[2] === undefined ? h : p[2]]);
      for (let k = 0; k < 2; k++) pts = [pts[0]].concat(...pts.slice(1).map((b, i) => { // cut the corners, 8 m from each at most
        const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = Math.min(0.25, 8 / l), mix = (v) => a.map((q, j) => q + (b[j] - q) * v);
        return [i ? mix(u) : null, i < pts.length - 2 ? mix(1 - u) : null].filter(Boolean);
      }), [pts[pts.length - 1]]);
      const sums = [0];
      for (let i = 1; i < pts.length; i++) sums.push(sums[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const all = sums[sums.length - 1], at = (s) => {
        let i = 1;
        while (i < pts.length - 1 && sums[i] < s) i++;
        const u = (s - sums[i - 1]) / (sums[i] - sums[i - 1] || 1); // past the end it runs straight on
        return pts[i].map((v, j) => pts[i - 1][j] + (v - pts[i - 1][j]) * (j === 2 ? Math.min(1, u) : u));
      };
      const n = Math.max(1, Math.round(all / step)), out = [];
      let now = t, was = 0;
      for (let k = 0; k <= n; k++) {
        const s = (all * k) / n, p = at(s), a = at(s + look), yaw = face(p[0], p[1], a[0], a[1]);
        // twice the time where it starts and where it comes to rest, and as much as a bend needs
        if (k) now += Math.max((all / n / speed) * ((k === 1 && !flow) || k === n ? 2 : 1), Math.abs(((yaw - was + 540) % 360) - 180) / BEND);
        was = yaw;
        out.push([now, p, [a[0], a[1], eye], { zoom }]);
      }
      return out;
    },
    /**
     * One stop: `len` seconds, `hours` [from, to, weather], `cams` a list of [second, place, what it looks at (a place or a landmark id), { zoom, join, stop, stay }],
     * `more(o)` for the rest, in seconds of the stop. A stop begins through black; `{ join: 'glide' }` on its first point flies on from the last one.
     */
    part(len, hours, cams, more) {
      const t0 = T, first = !starts.length, put = (track, t, d, f) => { if (t + d > len + 0.01) warn.push(`${track} at ${(t0 + t).toFixed(1)} ends ${(t + d - len).toFixed(1)} s after its stop`); items.push(Object.assign({ track, t: t0 + t, d }, f)); };
      let free = 0;
      starts.push(t0);
      if (hours) { put('light', 0, 0, { hour: hours[0], weather: hours[2] || 'clear' }); put('light', len - 0.05, 0, { hour: hours[1], weather: hours[2] || 'clear' }); }
      cams.forEach(([t, p, a, c], k) => { const { zoom = 1, join, stop: rest, stay = 0 } = c || {}; put('camera', t, stay, Object.assign({ pos: P(p), zoom, join: join || (k || first ? 'glide' : 'fade') }, rest ? { stop: true } : {}, aim(a))); });
      const o = {
        /** Words from second `t`, as long as they need. Returns the second they are gone. */
        text(t, title, text, place) {
          const d = Math.ceil(M.readingTime({ title, text }) * 2) / 2 + 0.5;
          if (t < free) warn.push(`"${title || text.slice(0, 24)}" at ${(t0 + t).toFixed(1)} begins ${(free - t).toFixed(1)} s before the last words are gone`);
          put('text', t, d, { title, text, place: place || 'low' });
          return (free = t + d);
        },
        name: (t, d, text, a) => put('names', t, d, Object.assign({ text }, aim(a))),
        glow: (t, d, id) => put('glow', t, d, { on: mark(id).id }),
        sound: (t, role, level) => put('sound', t, 0, { role, level: level || 1 }),
        games: (t, d, show, from, seed) => put('games', t, d, { show, from: from || 0, seed: seed || 1 }),
        /** A prop at a place, turned to `deg` (0 north, 90 east). `f`: look, scale, enter, burns, drop, way. */
        prop(t, d, type, p, deg, f) { const q = P(p); put('props', t, d, Object.assign({ type, position: [p[0], p[1]], headingDeg: Math.round(((deg || 0) % 360) * 10) / 10, lift: q[1] - ground(p[0], p[1]) + (p[2] ? 0 : 0.03), scale: 1, enter: 'now' }, f)); },
        /** People round something, all looking at `at`: each [type, place, look]. */
        group(t, d, at, them) { for (const [type, p, look] of them) o.prop(t, d, type, p, face(p[0], p[1], at[0], at[1]), look === undefined ? {} : { look }); },
        /** Things that go along `way` together: each [type, metres to the right, metres ahead, look, lift]. */
        train(t, d, way, them) {
          const dir = way.slice(1).map((p, k) => { const a = way[k], l = Math.hypot(p[0] - a[0], p[1] - a[1]); return [(p[0] - a[0]) / l, (p[1] - a[1]) / l]; });
          for (const [type, right, ahead, look, lift] of them) {
            const pts = way.map((p, k) => { const u = dir[Math.min(k, dir.length - 1)], w = dir[Math.max(0, k - 1)], q = [(u[0] + w[0]) / 2, (u[1] + w[1]) / 2]; return [p[0] + q[0] * ahead - q[1] * right, p[1] + q[1] * ahead + q[0] * right]; });
            o.prop(t, d, type, [pts[0][0], pts[0][1], lift || 0], 0, Object.assign({ way: pts.slice(1) }, look === undefined ? {} : { look }));
          }
        },
      };
      if (more) more(o);
      T += len;
    },
  };
}

function make(file) {
  const c = city(), M = Rome.tours.model;
  let raw, warn = [];
  if (file.endsWith('.json')) raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  else {
    const k = kit(c);
    require(file)(k);
    raw = Object.assign({ by: 'OpenRome' }, k.about, { items: k.items });
    warn = k.warn;
    console.log('stops at ' + k.starts.map((s) => M.clock(s)).join(', ') + ', end ' + M.clock(k.length));
  }
  const known = Rome.data.get('tours'), there = known.find((t) => t.id === raw.id);
  if (!raw.id) raw.id = 'tour-' + String(Math.max(0, ...known.map((t) => parseInt(t.id.slice(5), 10) || 0)) + 1).padStart(4, '0');
  const tour = M.clean(raw), lost = raw.items.length - (tour ? tour.items.length : 0);
  if (lost) warn.push(lost + ' items were thrown away: a number or a place in them is missing');
  fs.mkdirSync(OUT, { recursive: true });
  const json = path.join(OUT, path.basename(file).replace(/\.\w+$/, '') + '.json');
  if (json !== file) fs.writeFileSync(json, JSON.stringify(tour, null, 1));
  if (!flags.has('--no-walls')) warn.push(...walls(c, tour));
  for (const w of warn) console.log('WRONG ' + w);
  const check = cp.spawnSync(process.execPath, [path.join(__dirname, 'tours_check.js'), json], { encoding: 'utf8' });
  process.stdout.write(check.stdout + check.stderr);
  if (warn.length || check.status) process.exit(1);
  if (flags.has('--replace')) { if (!there) stop('there is no ' + raw.id + ' to replace'); } else if (!flags.has('--write')) return;
  else if (there) stop(raw.id + ' is there already: --replace writes over it, and over what was changed in it in the game');
  const line = JSON.stringify(tour), was = fs.readFileSync(DATA, 'utf8'), old = was.split('\n').findIndex((l) => l.startsWith('{"id":"' + tour.id + '"'));
  if (old >= 0 && !there) stop(tour.id + ' was taken meanwhile: run it again');
  const rows = was.split('\n');
  if (old >= 0) rows[old] = line + ',';
  else rows.splice(rows.lastIndexOf(']);'), 0, line + ',');
  fs.writeFileSync(DATA, rows.join('\n'));
  console.log((old >= 0 ? 'replaced ' : 'added ') + tour.id + ' in data/city/tours.js');
}

/** Where the flight goes through something solid, or nearer than CLOSE to it. The things of the tour and small things in the street are not solid here. */
function walls({ plan, terrain }, tour) {
  const STEP = 0.1, CLOSE = 0.35, HIGH = 75, SIDE = 60, out = [];
  const flight = new Rome.tours.Flight(M().onTrack(tour, 'camera'), (i) => i.at || (i.on && [plan.get('landmarks', i.on).position[0], i.pos[1], plan.get('landmarks', i.on).position[1]]) || null);
  const views = [];
  for (let t = 0; t <= flight.end; t += STEP) { const q = flight.at(t); views.push([t, q.x, q.y, q.z, !!flight.cutBetween(t - STEP, t)]); }
  const low = views.filter((v) => v[2] - terrain.heightAt(v[1], v[3]) < HIGH), solids = new Rome.CollisionWorld(), half = plan.chunkSize / 2;
  const by = (x, z, r) => low.some((v) => Math.abs(v[1] - x) < r && Math.abs(v[3] - z) < r);
  for (const c of plan.chunks.values()) {
    const [x, z] = plan.chunkCentre(c.col, c.row), inside = c.landmarks.filter((l) => by(l.position[0], l.position[1], box(l.modelId).r + 5));
    if (!inside.length && !by(x, z, half + SIDE)) continue;
    const mesh = Rome.massing.buildChunkMesh(c, terrain, {}, {}, 'near');
    if (mesh && mesh.userData.collision) solids.add(c.key, mesh.userData.collision);
    for (const l of inside) if (Rome.interiors.has(l.modelId)) solids.add('inside ' + l.id, Rome.interiors.mesh(l, terrain, {}).userData.collision);
  }
  let last = null;
  const say = (t, why, v) => { if (last && last.why === why && t - last.to < 0.6) last.to = t; else out.push((last = { why, from: t, to: t, at: v.slice(1, 4).map((n) => Math.round(n * 10) / 10) })); };
  views.forEach((v, i) => {
    const [t, x, y, z] = v, a = views[i - 1], g = terrain.heightAt(x, z);
    if (y < g + 0.6 && !terrain.covered(x, z)) say(t, 'is under the ground', v);
    else if (a && !v[4] && !solids.clear(a[1], a[2], a[3], x, y, z)) say(t, 'goes through something', v);
    else if ([[CLOSE, 0, 0], [-CLOSE, 0, 0], [0, 0, CLOSE], [0, 0, -CLOSE], [0, CLOSE, 0], [0, -CLOSE, 0]].some((d) => !solids.clear(x, y, z, x + d[0], y + d[1], z + d[2]))) say(t, 'brushes something', v);
  });
  return out.map((w) => `the flight ${w.why} from ${w.from.toFixed(1)} to ${w.to.toFixed(1)} s, at [${w.at[0]}, ${w.at[2]}], ${w.at[1]} above the sea`);
}
function M() { return Rome.tours.model; }
