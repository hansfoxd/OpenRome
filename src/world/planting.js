/**
 * Precinct planting: trees, hedges and vines laid out inside the courts and gardens
 * of named landmarks, which the ground scatter of world/vegetation.js cannot reach because a landmark's floor counts
 * as built. Derived from plan records of kind `plantings` (plan/schema.js), like decor and statues
 * (plan/derived.js, 'late' phase); nothing generated is stored. Always grade D.
 *
 * A record names its landmark and a rectangle in the model's own frame (+X right, the front is -Z, so Blender's Y is
 * -Z); the landmark's position and heading carry it into the world and the ground at the landmark gives the level.
 * Layouts: `border` (trees along the rectangle's edge), `rows` (a staggered grid), `hedge` (box hedge modules along
 * the edge), `vine` (stems on both sides of a walk, with canes along the rails), `bed` (grass over the rectangle, a
 * little over the paving; people keep off it), `fountain` (a round basin of world/emitters.js that fills it, with
 * running water). `avoid` rectangles stay bare.
 * Plants are the parts of V01 (`Rome.vegetation`), so planes are bare and trunks solid; vine stems are not solid.
 */
(function (Rome) {
  'use strict';

  const CHUNK_TRIS = 9000;
  const BED_TOP = 0.1; // m, the grass of a bed above the court's level (the paving of a square is at 0.03)
  const BED_CELL = 12; // m, a bed is drawn in pieces of at most this, each in its own chunk
  const VINE_H = 3.3; // m, stem height (the pergola rail of the Porticus Liviae is 3.3 to 3.8)

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const inRect = (x, z, r, m) => x >= r[0] - m && x <= r[2] + m && z >= r[1] - m && z <= r[3] + m;

  /** Local points of one record: [{ x, z, dx, dz }] (dx, dz the direction of the edge, for hedges). */
  function layout(rec, r) {
    const x0 = Math.min(rec.x0, rec.x1), x1 = Math.max(rec.x0, rec.x1), z0 = Math.min(rec.z0, rec.z1), z1 = Math.max(rec.z0, rec.z1);
    const sp = Math.max(1, rec.spacing || 8), out = [];
    const edge = (ax, az, bx, bz, step, skipEnd) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step)), dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let i = 0; i < (skipEnd ? n : n + 1); i++) out.push({ x: ax + (bx - ax) * i / n, z: az + (bz - az) * i / n, dx, dz });
    };
    if (rec.plantType === 'border' || rec.plantType === 'hedge') {
      const step = rec.plantType === 'hedge' ? 2 : sp;
      edge(x0, z0, x1, z0, step, true); edge(x1, z0, x1, z1, step, true); edge(x1, z1, x0, z1, step, true); edge(x0, z1, x0, z0, step, true);
    } else if (rec.plantType === 'rows') {
      let row = 0;
      for (let z = z0; z <= z1 + 1e-6; z += sp * 0.87, row++) {
        for (let x = x0 + (row % 2 ? sp / 2 : 0); x <= x1 + 1e-6; x += sp) out.push({ x: x + (r() - 0.5) * 0.6, z: z + (r() - 0.5) * 0.6, dx: 1, dz: 0 });
      }
    } else if (rec.plantType === 'bed') {
      const nx = Math.max(1, Math.ceil((x1 - x0) / BED_CELL)), nz = Math.max(1, Math.ceil((z1 - z0) / BED_CELL));
      const w = (x1 - x0) / nx, d = (z1 - z0) / nz;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) out.push({ x: x0 + (i + 0.5) * w, z: z0 + (j + 0.5) * d, w, d, open: [j === 0, i === nx - 1, j === nz - 1, i === 0] });
    } else if (rec.plantType === 'fountain') {
      out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.min(x1 - x0, z1 - z0) / 2 });
    } else if (rec.plantType === 'vine') {
      for (const x of [x0, x1]) edge(x, z0, x, z1, sp, false);
    }
    return out;
  }

  function index(plan, ground) {
    const V = Rome.vegetation;
    const byChunk = new Map(), standins = new Map(), pieces = [], shapes = [];
    if (!V || !plan.records('plantings')) return { pieces, cover: [], standins, shapes };
    const budget = new Map();
    for (const rec of plan.records('plantings')) {
      const lm = plan.get('landmarks', rec.landmarkId);
      if (!lm || !Array.isArray(lm.position)) continue;
      const h = ((lm.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      const [px, pz] = lm.position, y0 = ground.heightAt(px, pz) + (rec.lift || 0);
      const world = (lx, lz) => [px + lx * c - lz * s, pz + lx * s + lz * c];
      const r = rng(hash(rec.id));
      const names = (rec.species || '').split(',').map((t) => t.trim()).filter((t) => V.SPECIES[t]);
      const avoid = rec.avoid || [];
      const margin = rec.plantType === 'rows' || rec.plantType === 'border' ? 0.8 : 0.1;
      const pts = layout(rec, r).filter((p) => !avoid.some((a) => inRect(p.x, p.z, a, margin)));
      for (const p of pts) {
        const [x, z] = world(p.x, p.z);
        let item;
        if (rec.plantType === 'vine') {
          item = { vine: true, x, y: y0, z, tris: 20 };
          // a cane along the rail to the next stem on the same side (the walk's long axis is the model's Z)
          const run = Math.max(1, rec.spacing || 6);
          if (p.z + run <= Math.max(rec.z0, rec.z1) + 1e-6) item.cane = [-s * run, c * run];
        } else if (rec.plantType === 'bed') {
          const u = p.w / 2, v = p.d / 2;
          item = { bed: true, x, y: y0, z, tris: 10, open: p.open, ring: [[-u, -v], [u, -v], [u, v], [-u, v]].map((q) => world(p.x + q[0], p.z + q[1])) };
          shapes.push({ kind: 'planting', record: rec, ring: item.ring, cover: false });
        } else if (rec.plantType === 'fountain') {
          item = { fountain: true, x, y: y0, z, r: Math.max(1.4, p.r), tris: 260 };
          const q = item.r;
          shapes.push({ kind: 'planting', record: rec, rect: [x - q, z - q, x + q, z + q], cover: false });
        } else if (rec.plantType === 'hedge') {
          const sp = V.SPECIES.box_hedge;
          const wd = [p.dx * c - p.dz * s, p.dx * s + p.dz * c];
          item = { p: sp.v[0], x, y: y0, z, r: -Math.atan2(wd[1], wd[0]), s: 1, sy: 1, tris: 20 };
        } else {
          const name = names[Math.floor(r() * names.length)] || 'holm_oak', sp = V.SPECIES[name], sc = 0.9 + 0.25 * r();
          item = { p: sp.v[Math.floor(r() * sp.v.length) % sp.v.length], sp: name, x, y: y0, z, r: r() * Math.PI * 2, s: sc, sy: sc * (0.95 + 0.1 * r()), tris: sp.shrub ? 70 : 160 };
        }
        const col = plan.chunkCol(x), row = plan.chunkRow(z), key = col + ',' + row;
        if ((budget.get(key) || 0) + item.tris > CHUNK_TRIS) continue;
        budget.set(key, (budget.get(key) || 0) + item.tris);
        const id = 'planting@' + key;
        if (!byChunk.has(id)) byChunk.set(id, { id, col, row, record: { id }, items: [], sig: 0 });
        const pc = byChunk.get(id);
        pc.items.push(item);
        pc.sig = (Math.imul(pc.sig, 31) + Math.round(x * 10) * 7 + Math.round(z * 10) * 13) >>> 0;
        if (!standins.has(id)) standins.set(id, { id, kind: 'planting', title: 'Court planting', category: 'monument', grade: 'D', sourceIds: ['src-0056'],
          description: 'Trees, hedges and vines set out in a monument\'s court.' });
      }
    }
    for (const p of byChunk.values()) pieces.push(p);
    return { pieces, cover: [], standins, shapes };
  }

  /** A piece of a bed: its grass, and a skirt down to the paving along the bed's own edges. */
  function drawBed(mb, it, surf, grade) {
    const top = it.y + BED_TOP, low = it.y - 0.1, g = surf('pasture'), side = surf('vine_soil'), r = it.ring;
    const at = (q, y) => [q[0], y, q[1]];
    mb.tri(at(r[0], top), at(r[1], top), at(r[2], top), 0, 1, 0, g, grade);
    mb.tri(at(r[0], top), at(r[2], top), at(r[3], top), 0, 1, 0, g, grade);
    for (let k = 0; k < 4; k++) {
      if (!it.open[k]) continue;
      const a = r[k], b = r[(k + 1) % 4], nx = (a[0] + b[0]) / 2 - it.x, nz = (a[1] + b[1]) / 2 - it.z, l = Math.hypot(nx, nz) || 1;
      mb.tri(at(a, low), at(b, low), at(b, top), nx / l, 0, nz / l, side, grade);
      mb.tri(at(a, low), at(b, top), at(a, top), nx / l, 0, nz / l, side, grade);
    }
  }

  /** A stem of the vine: a tapering four-sided prism, 8 triangles, with a cane along the rail to the next stem. */
  function drawVine(mb, it, surf, grade) {
    const base = surf('bark');
    const a = 0.07, b = 0.04, y0 = it.y - 0.1, y1 = it.y + VINE_H;
    const P = (dx, dz, y, rr) => [it.x + dx * rr, y, it.z + dz * rr];
    const sx = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = sx[i], [bx, bz] = sx[(i + 1) % 4];
      const n = [(ax + bx) / 2, 0.1, (az + bz) / 2];
      const p0 = P(ax, az, y0, a), p1 = P(bx, bz, y0, a), p2 = P(bx, bz, y1, b), p3 = P(ax, az, y1, b);
      mb.tri(p0, p1, p2, n[0], n[1], n[2], base, grade);
      mb.tri(p0, p2, p3, n[0], n[1], n[2], base, grade);
    }
    if (it.cane) {
      const cx = it.cane[0], cz = it.cane[1], w = 0.035, yc = y1 + 0.02;
      const L = Math.hypot(cx, cz) || 1, nx = -cz / L * w, nz = cx / L * w;
      const q = [[it.x - nx, yc, it.z - nz], [it.x + nx, yc, it.z + nz], [it.x + cx + nx, yc + 0.12, it.z + cz + nz], [it.x + cx - nx, yc + 0.12, it.z + cz - nz]];
      mb.tri(q[0], q[1], q[2], 0, 1, 0, base, grade);
      mb.tri(q[0], q[2], q[3], 0, 1, 0, base, grade);
      mb.tri(q[2], q[1], q[0], 0, -1, 0, base, grade);
      mb.tri(q[3], q[2], q[0], 0, -1, 0, base, grade);
    }
  }

  function draw(mb, piece, terrain, surf, grade) {
    const V = Rome.vegetation;
    if (!V) return;
    const plants = piece.items.filter((it) => !it.vine && !it.bed && !it.fountain);
    if (plants.length) V.draw(mb, Object.assign({}, piece, { items: plants }), terrain, surf, grade); // a copy keeps `detail` for the far parts
    const solid = mb.solid;
    mb.owner('planting', piece.record.id);
    for (const it of piece.items) {
      if (it.bed) drawBed(mb, it, surf, grade);
      else if (it.fountain && Rome.emitters) Rome.emitters.fountain(mb, { o: [it.x, it.y, it.z], r: it.r }, surf, grade);
    }
    mb.solid = false;
    for (const it of piece.items) if (it.vine) drawVine(mb, it, surf, grade);
    mb.solid = solid;
  }

  Rome.planting = { phase: 'late', index, draw, far: (piece) => (Rome.vegetation ? Rome.vegetation.far(piece) : false) };
  if (Rome.derived) Rome.derived.register('planting', Rome.planting);
})(window.Rome);
