/**
 * Garrisons: the soldiers who live in a camp (a landmark of use `military` named Castra ...,
 * with a model). Nothing about a camp's layout is written here. The model's own triangles are rasterised into a
 * plan of the camp (1 m cells, in the model's frame), and everything is found from that:
 *
 *   free ground     cells inside the walls with no roof or wall over them (barracks, headquarters, gatehouses block)
 *   gates           the four axis points of the wall; two sentries inside and two outside each
 *   strollers       soldiers wandering over the free ground between the barracks (the square wanderers of
 *                   world/crowdgen.js, on the camp's own ground), who stop to look at the tallest building inside
 *                   (the headquarters hall)
 *   drill squads    columns marching a closed rectangle on the largest open ground, halting at the corners
 *   patrols         columns marching out and back along the longest free street between the barracks, on each axis
 *
 * A camp whose model has a `layout` (world/camps.js) gives its buildings, gates, sentries' posts (wall-walk, towers, gates,
 * headquarters) and the drill ground itself; the rest is still found from the plan.
 *
 * Squads and patrols are Troops (world/troops.js) on a path of their own; strollers and sentries are single people.
 * Everyone joins the crowd when the camera comes within reach of the camp and leaves when it goes away.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Camera distance beyond the camp's own radius at which its people appear, and at which they go. */
    near: 320,
    keep: 150,
    /** One stroller per this many square metres of free ground, at most `maxWalkers`. */
    perWalker: 1400,
    maxWalkers: 60,
    drill: { count: 2, half: [24, 9], ranks: [3, 5], width: [3, 4], halt: [6, 14], speed: 1.1 },
    patrol: { ranks: [3, 4], width: [2, 3], halt: [8, 20], speed: 1.3 },
    sentriesPerGate: 2,
    /** Share of the emperor's horse guard who look like northerners. */
    northern: 0.6,
  };

  const CELL = 1;

  function rng(seed) { return Rome.crowdgen.rng(seed); }

  /** The buildings of a layout as parts in the camp's own frame (the cheap ones: only their outline counts). */
  function* placed(layout) {
    for (const [model, part, x, y, turn] of layout.pieces) {
      const found = Rome.camps.partsOf(model, part), h = (turn * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      for (const e of (found && found.far) || []) {
        const p = e.positions, positions = new Float32Array(p.length);
        for (let i = 0; i < p.length; i += 3) {
          positions[i] = x + p[i] * c - p[i + 2] * s; positions[i + 1] = p[i + 1]; positions[i + 2] = -y + p[i] * s + p[i + 2] * c;
        }
        yield { positions, indices: e.indices };
      }
    }
  }

  /** The plan of a camp in its model's frame: blocked cells, heights, extents (of the model alone; `layout`: what stands inside). */
  function rasterise(model, layout) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const part of model.L0) {
      const p = part.positions;
      for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
    }
    x0 = Math.floor(x0); z0 = Math.floor(z0);
    const nx = Math.ceil(x1 - x0) + 1, nz = Math.ceil(z1 - z0) + 1;
    const blocked = new Uint8Array(nx * nz), top = new Float32Array(nx * nz);
    for (const part of layout ? [...model.L0, ...placed(layout)] : model.L0) {
      const p = part.positions, ix = part.indices;
      for (let k = 0; k < ix.length; k += 3) {
        const a = ix[k] * 3, b = ix[k + 1] * 3, d = ix[k + 2] * 3;
        const ymin = Math.min(p[a + 1], p[b + 1], p[d + 1]);
        if (ymin < 1.0) continue; // floors, steps and the lower part of walls are ground
        const A = [p[a], p[a + 2]], B = [p[b], p[b + 2]], C = [p[d], p[d + 2]];
        const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
        if (Math.abs(den) < 1e-9) continue;
        const i0 = Math.max(0, Math.floor((Math.min(A[0], B[0], C[0]) - x0) / CELL - 0.5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(A[0], B[0], C[0]) - x0) / CELL - 0.5));
        const j0 = Math.max(0, Math.floor((Math.min(A[1], B[1], C[1]) - z0) / CELL - 0.5)), j1 = Math.min(nz - 1, Math.ceil((Math.max(A[1], B[1], C[1]) - z0) / CELL - 0.5));
        const h = Math.max(p[a + 1], p[b + 1], p[d + 1]);
        for (let j = j0; j <= j1; j++) {
          const pz = z0 + (j + 0.5) * CELL;
          for (let i = i0; i <= i1; i++) {
            const px = x0 + (i + 0.5) * CELL;
            const l1 = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (pz - C[1])) / den;
            const l2 = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (pz - C[1])) / den;
            if (l1 < -1e-6 || l2 < -1e-6 || 1 - l1 - l2 < -1e-6) continue;
            blocked[j * nx + i] = 1;
            if (h > top[j * nx + i]) top[j * nx + i] = h;
          }
        }
      }
    }
    // the walls: the model's outermost extent, taken as the camp's
    return { x0, z0, nx, nz, blocked, top, hx: (x1 - Math.floor(x1 - (x1 - x0))) / 1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ex: (x1 - x0) / 2, ez: (z1 - z0) / 2 };
  }

  class Sentry {
    constructor(pos, face, look) { this.pos = pos; this.face = face; this.look = look.look; this.misc = look.misc; this.dress = look.dress; }
    start(now) { return this.next(now); }
    next(t) {
      const p = this.pos, f = this.face;
      return { seg: [p[0], p[1], p[2], t, p[0] + f[0], p[1], p[2] + f[1], 0], at: t + 1e7 };
    }
  }

  function soldier(rand, kind, role) {
    const tunic = kind === 'praetorian' ? 4 : (rand() < 0.5 ? 1 : 3);
    const man = { look: [tunic, kind === 'praetorian' ? 4 : 9, rand() < 0.6 ? 1 : rand() < 0.5 ? 0 : 2, 0.97 + rand() * 0.08], misc: [rand() * 6.2832, 0, 0, role || 2] };
    man.dress = Rome.wardrobe.soldier(kind, man.misc[3], (man.misc[0] * 97.3) % 1);
    return kind === 'guard' && rand() < settings.northern ? Rome.crowdgen.northerner(man, rand(), true) : man;
  }

  const KERB = 0.2; // the footway's rise (world/roads.js)

  /** Height of what one stands on in and round a camp: the ground, or the footway of a street. Its own list, since world/footing.js only knows what is near the camera. */
  function standing(plan, terrain, x0, z0, reach) {
    const S = [];
    for (const e of (plan.roads && plan.roads.edges) || []) for (const q of e.samples) if (q.foot && Math.hypot(q.x - x0, q.z - z0) < reach) S.push(q);
    return (x, z) => {
      let up = 0;
      for (const q of S) {
        const dx = x - q.x, dz = z - q.z;
        if (Math.abs(dx * q.tx + dz * q.tz) > 1.1) continue;
        const off = Math.abs(dx * q.nx + dz * q.nz);
        if (off < q.carriage) return terrain.heightAt(x, z) + 0.03; // on the carriageway, also where it crosses another street's footway
        if (off < q.half) up = KERB;
      }
      return terrain.heightAt(x, z) + up + 0.03;
    };
  }

  function campOf(plan, terrain, rec) {
    const model = Rome.models && Rome.models.get(rec.modelId);
    if (!model || !model.L0) return null;
    const layout = Rome.camps && Rome.camps.layoutOf(rec), R = rasterise(model, layout);
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    const [ox, oz] = rec.position;
    const toWorld = (px, pz) => [ox + px * c - pz * s, oz + px * s + pz * c];
    const camp = { rec, plan, layout, key: 'camp:' + rec.id, R, kind: /praetoria/i.test(rec.name || '') ? 'praetorian' : 'cohort', guard: Rome.crowdgen.HORSE_GUARD.test(rec.name || ''), toWorld, troops: [] };
    const cell = (px, pz) => {
      const i = Math.floor((px - R.x0) / CELL), j = Math.floor((pz - R.z0) / CELL);
      return i < 0 || j < 0 || i >= R.nx || j >= R.nz ? -1 : j * R.nx + i;
    };
    const inner = 4; // metres inside the wall
    const inside = (px, pz) => Math.abs(px - R.cx) < R.ex - inner && Math.abs(pz - R.cz) < R.ez - inner;
    const freeLocal = (px, pz) => {
      if (!inside(px, pz)) return false;
      for (const [dx, dz] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) {
        const k = cell(px + dx, pz + dz);
        if (k < 0 || R.blocked[k]) return false;
      }
      return true;
    };
    camp.freeLocal = freeLocal;
    const local = (wx, wz) => [(wx - ox) * c + (wz - oz) * s, -(wx - ox) * s + (wz - oz) * c];
    const y0 = terrain.heightAt(ox, oz) + 0.03;
    // the tallest building well inside: the headquarters hall
    let best = 0;
    for (let j = 0; j < R.nz; j++) for (let i = 0; i < R.nx; i++) {
      const px = R.x0 + (i + 0.5) * CELL, pz = R.z0 + (j + 0.5) * CELL;
      if (Math.abs(px - R.cx) < R.ex - 20 && Math.abs(pz - R.cz) < R.ez - 20 && R.top[j * R.nx + i] > best) best = R.top[j * R.nx + i];
    }
    const attractors = [];
    if (best >= 6) {
      let sx = 0, sz = 0, n = 0;
      for (let j = 0; j < R.nz; j++) for (let i = 0; i < R.nx; i++) {
        const px = R.x0 + (i + 0.5) * CELL, pz = R.z0 + (j + 0.5) * CELL;
        if (Math.abs(px - R.cx) < R.ex - 20 && Math.abs(pz - R.cz) < R.ez - 20 && R.top[j * R.nx + i] >= best - 1.5) { sx += px; sz += pz; n++; }
      }
      if (n) { const w = toWorld(sx / n, sz / n); attractors.push({ x: w[0], z: w[1] }); }
    }
    camp.zone = {
      rec, y: y0, attractors, portals: [],
      inside: (wx, wz) => { const l = local(wx, wz); return inside(l[0], l[1]); },
      free: (wx, wz) => { const l = local(wx, wz); return freeLocal(l[0], l[1]); },
    };
    // free ground, for the strollers
    camp.freeCells = [];
    for (let j = 0; j < R.nz; j += 2) for (let i = 0; i < R.nx; i += 2) {
      const px = R.x0 + (i + 0.5) * CELL, pz = R.z0 + (j + 0.5) * CELL;
      if (freeLocal(px, pz)) camp.freeCells.push([px, pz]);
    }
    // gates: the axis points of the wall
    camp.gates = [[R.cx + R.ex, R.cz, 1, 0], [R.cx - R.ex, R.cz, -1, 0], [R.cx, R.cz + R.ez, 0, 1], [R.cx, R.cz - R.ez, 0, -1]];
    if (layout) camp.gates = layout.gates.map(([x, y, turn]) => [x, -y, Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)]);
    // squads and patrols: paths of their own
    const rand = rng(Rome.crowdgen.hash(rec.id));
    camp.floor = standing(plan, terrain, ox, oz, Math.hypot(R.ex, R.ez) + 80);
    const point = (px, pz) => { const w = toWorld(px, pz); return [w[0], w[1], camp.floor(w[0], w[1])]; };
    const openRect = (hx, hz) => { // every 2 m of the rectangle grown by 4 m is free
      for (let px = -hx - 4; px <= hx + 4; px += 2) for (let pz = -hz - 4; pz <= hz + 4; pz += 2) if (!freeLocal(px + this_c[0], pz + this_c[1])) return false;
      return true;
    };
    let this_c = [0, 0];
    const D = settings.drill, centres = layout && layout.drill ? layout.drill.map(([x, y, hx, hy]) => [x, -y, hx, hy]) : [];
    for (const half of centres.length ? [] : [D.half, [D.half[0] * 0.7, D.half[1] * 0.8]]) {
      const cand = [];
      for (let px = R.cx - R.ex + 30; px <= R.cx + R.ex - 30; px += 6) for (let pz = R.cz - R.ez + 20; pz <= R.cz + R.ez - 20; pz += 6) cand.push([px, pz]);
      cand.sort((a, b) => Math.hypot(a[0] - R.cx, a[1] - R.cz) - Math.hypot(b[0] - R.cx, b[1] - R.cz));
      for (const cnd of cand) {
        if (centres.length >= D.count) break;
        if (centres.some((q) => Math.hypot(q[0] - cnd[0], q[1] - cnd[1]) < 50)) continue;
        this_c = cnd;
        if (openRect(half[0], half[1])) centres.push(cnd.concat(half));
      }
      if (centres.length >= D.count) break;
    }
    let id = 1000 + Rome.crowdgen.hash(rec.id) % 1000;
    for (const [cx, cz, hx, hz] of centres) {
      const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], pts = [], ends = [];
      for (let k = 0; k < 4; k++) {
        const a = corners[k], b = corners[(k + 1) % 4], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
        for (let i = 0; i < n; i++) pts.push(point(cx + a[0] + ((b[0] - a[0]) * i) / n, cz + a[1] + ((b[1] - a[1]) * i) / n));
        ends.push(pts.length - 1);
      }
      camp.troops.push(new Rome.troops.Troop(id++, camp.kind, [], rand() * 1e9, terrain, { pts, ends, halt: D.halt, speed: D.speed, width: D.width, ranks: D.ranks, room: 3 }));
    }
    // patrols: the longest free corridor along each axis, out on one side and back on the other
    for (const axis of ['x', 'z']) {
      let bestRun = null;
      const lo = axis === 'x' ? R.cz - R.ez : R.cx - R.ex, hi = axis === 'x' ? R.cz + R.ez : R.cx + R.ex;
      const a0 = axis === 'x' ? R.cx - R.ex : R.cz - R.ez, a1 = axis === 'x' ? R.cx + R.ex : R.cz + R.ez;
      for (let t = lo + 8; t < hi - 12; t += 2) {
        let runStart = null;
        for (let a = a0; a <= a1 + 2; a += 2) {
          const ok = a <= a1 && [-1.5, 0, 2, 4, 5.5].every((o) => (axis === 'x' ? freeLocal(a, t + o) : freeLocal(t + o, a)));
          if (ok && runStart === null) runStart = a;
          if (!ok && runStart !== null) {
            const len = a - 2 - runStart;
            if (!bestRun || len > bestRun.len) bestRun = { len, t, from: runStart + 4, to: a - 2 - 4 };
            runStart = null;
          }
        }
      }
      if (!bestRun || bestRun.len < 60) continue;
      const pts = [], ends = [];
      const along = (a, t) => (axis === 'x' ? point(a, t) : point(t, a));
      for (let a = bestRun.from; a < bestRun.to; a += 2) pts.push(along(a, bestRun.t));
      ends.push(pts.length - 1);
      for (let a = bestRun.to; a > bestRun.from; a -= 2) pts.push(along(a, bestRun.t + 4));
      ends.push(pts.length - 1);
      camp.troops.push(new Rome.troops.Troop(id++, camp.kind, [], rand() * 1e9, terrain, { pts, ends, halt: settings.patrol.halt, speed: settings.patrol.speed, width: settings.patrol.width, ranks: settings.patrol.ranks, room: 2.5 }));
    }
    camp.reach = Math.hypot(R.ex, R.ez);
    camp.centre = toWorld(R.cx, R.cz);
    return camp;
  }

  function build(plan, terrain) {
    if (plan._camps && plan._camps.models === Rome.models) return plan._camps.list;
    const list = [];
    plan._camps = { models: Rome.models, list };
    for (const rec of plan.records('landmarks')) {
      if (rec.use !== 'military' || !/castra/i.test(rec.name || '') || !rec.modelId || !Rome.schema.isPoint(rec.position)) continue;
      const camp = campOf(plan, terrain, rec);
      if (camp && camp.freeCells.length) list.push(camp);
    }
    return list;
  }

  /** All the people of a camp, for the crowd: [{ person }...]. */
  function people(camp, terrain, now) {
    const out = [];
    const rand = rng(Rome.crowdgen.hash(camp.key));
    // sentries at their posts, or else at the gates
    if (camp.layout) {
      const base = terrain.heightAt(camp.rec.position[0], camp.rec.position[1]);
      for (const [x, y, z, turn] of camp.layout.posts) {
        const w = camp.toWorld(x, -y), h = (((camp.rec.headingDeg || 0) + turn) * Math.PI) / 180;
        out.push(new Sentry([w[0], z ? base + z + 0.03 : camp.floor(w[0], w[1]), w[1]], [Math.sin(h), -Math.cos(h)], soldier(rand, camp.kind, 2)));
      }
    }
    for (const [px, pz, ax, az] of camp.layout ? [] : camp.gates) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < settings.sentriesPerGate; k++) {
          const outside = k % 2 === 1;
          let d = outside ? 6.5 : 6.5, lat = side * (2.2 + rand());
          let wx, wz, found = false;
          for (let t = 0; t < 8 && !found; t++) {
            const dist = (outside ? d + t : -(d + t)); // along the outward axis from the wall line
            const lx = px + ax * dist + (az ? lat : 0), lz = pz + az * dist + (ax ? lat : 0);
            const w = camp.toWorld(lx, lz);
            if (outside || camp.freeLocal(lx, lz)) { wx = w[0]; wz = w[1]; found = true; }
          }
          if (!found) continue;
          const face = camp.toWorld(ax * (outside ? 1 : 1) * 1, az * 1);
          const o = camp.toWorld(0, 0);
          const fx = face[0] - o[0], fz = face[1] - o[1];
          out.push(new Sentry([wx, terrain.heightAt(wx, wz) + 0.03, wz], [fx, fz], soldier(rand, camp.guard ? 'guard' : camp.kind, 2)));
        }
      }
    }
    // strollers over the free ground
    const n = Math.min(settings.maxWalkers, Math.floor((camp.freeCells.length * 4) / settings.perWalker));
    const ctx = { plan: camp.plan, terrain, byEdge: new Map() };
    for (let i = 0; i < n; i++) {
      const [px, pz] = camp.freeCells[Math.floor(rand() * camp.freeCells.length)];
      const w = camp.toWorld(px, pz), seed = Math.floor(rand() * 1e9), man = soldier(rand, camp.guard ? 'guard' : camp.kind, 2);
      if (i % 2) { man.misc[3] = 0; man.dress = Rome.wardrobe.soldier(camp.kind, 0, rand()); } // off duty: bareheaded, in tunic and cloak, without shield and spear
      out.push(new Rome.crowdgen.Walker(ctx, seed, man, { zone: camp.zone, x: w[0], z: w[1] }));
    }
    // squads and patrols
    for (const T of camp.troops) T.members.forEach((m, i) => out.push(new Rome.troops.Marcher(T, m, Rome.crowdgen.hash(camp.key + T.id + ':' + i))));
    return out;
  }

  /** Puts the people of camps near the camera into the crowd and takes the others out. Called by CrowdSystem. */
  function scan(plan, terrain, crowd, cam, now, reach) {
    const k = reach || 1;
    for (const camp of build(plan, terrain)) {
      const d = Math.hypot(camp.centre[0] - cam.x, camp.centre[1] - cam.z);
      if (!plan.built(camp.centre[0], camp.centre[1])) continue;
      const has = crowd.has(camp.key);
      if (!has && d <= camp.reach + settings.near * k) {
        crowd.reserve(camp.key);
        for (const person of people(camp, terrain, now)) crowd.add(camp.key, person, now);
      } else if (has && d > camp.reach + (settings.near + settings.keep) * k) {
        crowd.dropChunk(camp.key);
      }
    }
  }

  Rome.garrison = { build, scan, people, settings, rasterise };
})(window.Rome);
