/**
 * Waterworks: the above-ground water infrastructure that the aqueduct records imply but do not draw
 *. Nothing here is stored as a record. It is derived from
 * `data/city/aqueducts.js` and the ground, like the street-edge fill, and registered as a derived
 * source (plan/derived.js), so the chunk builder, the crosshair and the editor-driven re-derive need no
 * code of their own for it.
 *
 *   castellum   the distribution tank where a line ends or a branch leaves it (Frontinus 78 to 86:
 *               water was parted into three, for fountains, baths and houses)
 *   piscina     a settling and storage tank, for the aqueduct records whose `terminal` is 'piscina'
 *   (nothing where `terminal` is 'none': the tank of the Anio Vetus is a prop, drawn by `house` below)
 *   puteus      an inspection shaft with its boundary stone, every 240 Roman feet along a line that
 *               runs underground (Vitruvius 8.6.6, Frontinus 127)
 *
 * `terminals(records, bounds)` is pure 2D and is also what the arcade cutter in plan/cityplan.js asks,
 * so that an arcade that ends in a tank has no end wall and no spill of its own.
 * Everything is grade D except where the record that ends there is better evidenced; a derived piece
 * never moves a record.
 */
(function (Rome) {
  'use strict';

  const isPoint = (p) => Rome.schema.isPoint(p);
  const JOIN = 40; // endpoints this near one another are one junction
  const EDGE = 60; // an end this near the map's edge is where a line enters or leaves the plan
  const ON_LINE = 10; // a start this near the middle of another line is a branch
  const PUTEUS_EVERY = 71; // 240 Roman feet, in metres
  const PUTEUS_CLEAR = 30; // none this near a tank
  const UP = [0, 1, 0];

  // Dimensions in metres. Estimates (grade D) except where the spec says otherwise.
  const D = {
    castellum: { len: 6.0, wid: 5.0, eaves: 3.4, rise: 1.4, over: 0.4, plinth: 0.4, proud: 0.15 },
    piscina: { cell: 4.0, len: 12.0, wall: 0.8, part: 0.6, rim: 2.0, water: 0.9, coping: 0.15 },
    puteus: { side: 0.8, rise: 0.45, lid: 0.9, lidT: 0.15, cip: [0.45, 0.3, 1.1], cipAt: 3.5 },
  };

  // ------------------------------------------------------------------ finding the places (2D)
  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
  }

  function usable(records) {
    return records.filter((r) => Array.isArray(r.points) && r.points.length >= 2 && r.points.every(isPoint));
  }

  /**
   * Where a tank stands: [{ id, kind: 'castellum' | 'piscina', at: [x, z], dir: [ux, uz], rec, branch }].
   * `dir` is the way the water was flowing. A line's last point with no other line near it is a
   * terminal; the first point of a line that starts on the middle of another is a branch; three or more
   * ends meeting in one place are a branch at their centre. A line that starts alone is where water
   * enters the plan (or the source of a branch outside it) and gets nothing.
   */
  function terminals(records, bounds) {
    const recs = usable(records);
    const ends = [];
    for (const r of recs) {
      const n = r.points.length;
      ends.push({ r, first: true, p: r.points[0], q: r.points[1] });
      ends.push({ r, first: false, p: r.points[n - 1], q: r.points[n - 2] });
    }
    const atEdge = (p) => bounds && (p[0] < bounds.minX + EDGE || p[0] > bounds.maxX - EDGE || p[1] < bounds.minZ + EDGE || p[1] > bounds.maxZ - EDGE);
    // Single-linkage groups of ends.
    const group = ends.map((_, i) => i);
    const find = (i) => (group[i] === i ? i : (group[i] = find(group[i])));
    for (let i = 0; i < ends.length; i++) {
      for (let j = i + 1; j < ends.length; j++) {
        if (ends[i].r !== ends[j].r && Math.hypot(ends[i].p[0] - ends[j].p[0], ends[i].p[1] - ends[j].p[1]) <= JOIN) group[find(i)] = find(j);
      }
    }
    const groups = new Map();
    ends.forEach((e, i) => {
      const k = find(i);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(e);
    });
    const out = [];
    const dirOf = (e) => {
      // Flow runs first -> last: into the last point, out of the first.
      const dx = e.first ? e.q[0] - e.p[0] : e.p[0] - e.q[0], dz = e.first ? e.q[1] - e.p[1] : e.p[1] - e.q[1];
      const d = Math.hypot(dx, dz) || 1;
      return [dx / d, dz / d];
    };
    for (const g of groups.values()) {
      if (g.length >= 3) {
        const at = [g.reduce((s, e) => s + e.p[0], 0) / g.length, g.reduce((s, e) => s + e.p[1], 0) / g.length];
        const lead = g.find((e) => !e.first) || g[0];
        out.push({ id: lead.r.id + ':branch', kind: 'castellum', at, dir: dirOf(lead), rec: lead.r, branch: true });
        continue;
      }
      if (g.length === 2) continue; // one line carried on
      const e = g[0];
      if (atEdge(e.p)) continue;
      if (!e.first) {
        if (e.r.terminal === 'none') continue;
        out.push({ id: e.r.id + ':end', kind: e.r.terminal === 'piscina' ? 'piscina' : 'castellum', at: e.p, dir: dirOf(e), rec: e.r, branch: false });
      } else {
        if (e.r.intake === 'none') continue;
        const onLine = recs.some((o) => o !== e.r && o.points.some((a, i) => i && distSeg(e.p, o.points[i - 1], a) <= ON_LINE));
        if (onLine) out.push({ id: e.r.id + ':branch', kind: 'castellum', at: e.p, dir: dirOf(e), rec: e.r, branch: true });
      }
    }
    return out;
  }

  /** True when an arcade or substruction record ends in a tank at its last point (no end wall there). */
  function endsInTank(records, bounds) {
    const set = new Set();
    for (const t of terminals(records, bounds)) if (!t.branch && t.rec.structure !== 'underground') set.add(t.rec.id);
    return set;
  }

  // ------------------------------------------------------------------ solids in a frame
  /** Collects triangles { v, n, k, solid } in a frame: s along `dir`, t to its left, y up. */
  class Shape {
    constructor(at, dir, items, solid) {
      this.o = at; this.u = dir; this.items = items; this.solid = solid !== false;
    }

    p(s, y, t) {
      return [this.o[0] + this.u[0] * s - this.u[1] * t, y, this.o[1] + this.u[1] * s + this.u[0] * t];
    }

    tri(a, b, c, n, k) {
      this.items.push({ v: [a, b, c], n, k, solid: this.solid });
    }

    quad(a, b, c, d, n, k) {
      this.tri(a, b, c, n, k);
      this.tri(a, c, d, n, k);
    }

    side(t) { return [-this.u[1] * t, 0, this.u[0] * t]; }
    along(d) { return [this.u[0] * d, 0, this.u[1] * d]; }

    /** A block s0..s1, t0..t1, y0..y1 with no underside. `skip` names faces left out: 's0', 's1', 't0', 't1'. */
    box(s0, s1, t0, t1, y0, y1, k, skip) {
      const p = (s, y, t) => this.p(s, y, t);
      const no = skip || [];
      this.quad(p(s0, y1, t0), p(s1, y1, t0), p(s1, y1, t1), p(s0, y1, t1), UP, k);
      if (!no.includes('t1')) this.quad(p(s0, y0, t1), p(s1, y0, t1), p(s1, y1, t1), p(s0, y1, t1), this.side(1), k);
      if (!no.includes('t0')) this.quad(p(s0, y0, t0), p(s1, y0, t0), p(s1, y1, t0), p(s0, y1, t0), this.side(-1), k);
      if (!no.includes('s1')) this.quad(p(s1, y0, t0), p(s1, y0, t1), p(s1, y1, t1), p(s1, y1, t0), this.along(1), k);
      if (!no.includes('s0')) this.quad(p(s0, y0, t0), p(s0, y0, t1), p(s0, y1, t1), p(s0, y1, t0), this.along(-1), k);
    }

    /** A gabled roof over s0..s1, t0..t1 with its eaves at y0 and ridge at y0 + rise; closed underneath. */
    gable(s0, s1, t0, t1, y0, rise, k) {
      const p = (s, y, t) => this.p(s, y, t);
      const tm = (t0 + t1) / 2, half = (t1 - t0) / 2, l = Math.hypot(half, rise);
      for (const sg of [1, -1]) {
        const te = tm + sg * half;
        const n = [this.side(sg)[0] * rise / l, half / l, this.side(sg)[2] * rise / l];
        this.quad(p(s0, y0, te), p(s1, y0, te), p(s1, y0 + rise, tm), p(s0, y0 + rise, tm), n, k);
      }
      this.tri(p(s0, y0, t0), p(s0, y0, t1), p(s0, y0 + rise, tm), this.along(-1), k);
      this.tri(p(s1, y0, t0), p(s1, y0, t1), p(s1, y0 + rise, tm), this.along(1), k);
      this.quad(p(s0, y0, t0), p(s1, y0, t0), p(s1, y0, t1), p(s0, y0, t1), [0, -1, 0], k);
    }
  }

  // ------------------------------------------------------------------ the three things
  const facingOf = (rec) => (['tufa', 'travertine', 'brick'].includes(rec.facing) ? rec.facing : 'brick');

  /** Heights of the ground under the rectangle s0..s1, t0..t1: { lo, hi }. */
  function groundOver(sh, ground, s0, s1, t0, t1) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i <= 4; i++) {
      for (let j = 0; j <= 4; j++) {
        const q = sh.p(s0 + ((s1 - s0) * i) / 4, 0, t0 + ((t1 - t0) * j) / 4);
        const h = ground.heightAt(q[0], q[2]);
        lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
    }
    return { lo, hi };
  }

  /** The block a tank stands on: from below the lowest ground to `base`, outer faces only. */
  function plinth(sh, g, base, s0, s1, t0, t1, rec) {
    sh.box(s0, s1, t0, t1, g.lo - 1, base, rec, ['top']);
  }

  /** The tank house on the ground or on the structure its aqueduct ends on. */
  function castellum(t, ground, items) {
    const c = D.castellum, sh = new Shape(t.at, t.dir, items);
    const s0 = 0, s1 = c.len, t0 = -c.wid / 2, t1 = c.wid / 2;
    const g = groundOver(sh, ground, s0, s1, t0, t1);
    const onStructure = t.rec.structure !== 'underground' && Number.isFinite(t.rec.levelEnd);
    const base = onStructure && !t.branch ? Math.max(t.rec.levelEnd, g.hi) : g.hi + 0.05;
    const face = facingOf(t.rec);
    if (base - g.lo > 0.05) sh.box(s0, s1, t0, t1, g.lo - 1, base, face, ['top']);
    walls(sh, base, t.rec.width);
    return { base, top: base + c.eaves + c.rise, length: c.len, width: c.wid, g };
  }

  /** A walled room under a gable roof, a door on its side, three outlets on its front; `width` of the channel that comes in behind. */
  function walls(sh, base, width) {
    const c = D.castellum, s0 = 0, s1 = c.len, t0 = -c.wid / 2, t1 = c.wid / 2, y1 = base + c.eaves;
    // Walls with a plinth course, then the roof.
    sh.box(s0, s1, t0, t1, base, y1, 'brick');
    sh.box(s0 - c.proud, s1 + c.proud, t0 - c.proud, t1 + c.proud, base, base + c.plinth, 'travertine');
    sh.gable(s0 - c.over, s1 + c.over, t0 - c.over, t1 + c.over, y1, c.rise, 'tile');
    // Three outlets on the front, side by side, each a stone panel with a bronze gate plate.
    for (let i = -1; i <= 1; i++) {
      const m = i * 1.4;
      sh.box(s1, s1 + 0.1, m - 0.45, m + 0.45, base + 0.9, base + 2.3, 'travertine', ['s0']);
      sh.box(s1 + 0.1, s1 + 0.15, m - 0.2, m + 0.2, base + 1.3, base + 1.9, 'bronze', ['s0']);
    }
    // A timber door in the left side.
    sh.box(2.2, 3.2, t1, t1 + 0.06, base + 0.4, base + 2.4, 'timber', ['t0']);
    // The channel arrives at the back, a covered stone trough.
    const w = Math.min(Math.max((width || 2) / 2, 0.5), 1.4);
    sh.box(-1.5, s0, -w, w, base, base + 1.0, 'travertine', ['s1']);
  }

  /** The tank house as a prop (world/props/public.js): its middle at the origin, its front to -Z, on a footing 1 m deep for uneven ground. */
  function house(width) {
    const c = D.castellum, items = [], sh = new Shape([0, c.len / 2], [0, -1], items);
    sh.box(0, c.len, -c.wid / 2, c.wid / 2, -1, 0, 'brick');
    walls(sh, 0, width);
    return items;
  }

  /** The settling tank: cells side by side, each an open basin with water, under a coping. */
  function piscina(t, ground, items) {
    const c = D.piscina, sh = new Shape(t.at, t.dir, items);
    const cells = Math.max(2, String(t.rec.carries || '').split(',').length);
    const wid = cells * c.cell + (cells - 1) * c.part + 2 * c.wall;
    const len = c.len + 2 * c.wall;
    const s0 = 0, s1 = len, t0 = -wid / 2, t1 = wid / 2;
    const g = groundOver(sh, ground, s0, s1, t0, t1);
    const onStructure = t.rec.structure !== 'underground' && Number.isFinite(t.rec.levelEnd);
    const floor = onStructure ? Math.max(t.rec.levelEnd, g.hi) : g.hi + 0.05;
    const rim = floor + c.rim;
    const face = facingOf(t.rec);
    // Everything from below the lowest ground to the rim is one solid, outer faces and the basin floor.
    if (floor - g.lo > 0.05) sh.box(s0, s1, t0, t1, g.lo - 1, floor, face, ['top']);
    // The four outer walls and the partitions, each a box standing on the floor.
    sh.box(s0, s1, t0, t0 + c.wall, floor, rim, 'brick');
    sh.box(s0, s1, t1 - c.wall, t1, floor, rim, 'brick');
    sh.box(s0, s0 + c.wall, t0 + c.wall, t1 - c.wall, floor, rim, 'brick');
    sh.box(s1 - c.wall, s1, t0 + c.wall, t1 - c.wall, floor, rim, 'brick');
    for (let i = 1; i < cells; i++) {
      const a = t0 + c.wall + i * c.cell + (i - 1) * c.part;
      sh.box(s0 + c.wall, s1 - c.wall, a, a + c.part, floor, rim - 0.5, 'brick');
    }
    // Coping on the outer walls, proud and a little above them.
    const cp = c.coping;
    sh.box(s0 - cp, s1 + cp, t0 - cp, t0 + c.wall + cp, rim, rim + 0.2, 'travertine');
    sh.box(s0 - cp, s1 + cp, t1 - c.wall - cp, t1 + cp, rim, rim + 0.2, 'travertine');
    sh.box(s0 - cp, s0 + c.wall + cp, t0 + c.wall + cp, t1 - c.wall - cp, rim, rim + 0.2, 'travertine');
    sh.box(s1 - c.wall - cp, s1 + cp, t0 + c.wall + cp, t1 - c.wall - cp, rim, rim + 0.2, 'travertine');
    // Water in every cell, below the partitions.
    const y = floor + c.water;
    for (let i = 0; i < cells; i++) {
      const a = t0 + c.wall + i * (c.cell + c.part);
      const wv = [sh.p(s0 + c.wall, y, a), sh.p(s1 - c.wall, y, a), sh.p(s1 - c.wall, y, a + c.cell), sh.p(s0 + c.wall, y, a + c.cell)];
      items.push({ v: [wv[0], wv[1], wv[2]], n: UP, k: 'water', w: true, f: [t.dir[0], t.dir[1]] });
      items.push({ v: [wv[0], wv[2], wv[3]], n: UP, k: 'water', w: true, f: [t.dir[0], t.dir[1]] });
    }
    // Inlet trough into the middle of the back wall.
    const w = Math.min(Math.max((t.rec.width || 2) / 2, 0.5), 1.4);
    sh.box(-1.0, s0, -w, w, floor + 0.2, floor + 1.2, 'travertine', ['s1']);
    return { base: floor, top: rim + 0.2, length: len, width: wid, g, cells };
  }

  /** An inspection shaft: a stone curb with a lid, and a boundary stone beside it. */
  function puteus(at, dir, ground, items) {
    const c = D.puteus, sh = new Shape(at, dir, items);
    const h = ground.heightAt(at[0], at[1]);
    const lo = Math.min(h, ground.heightAt(sh.p(0, 0, c.cipAt)[0], sh.p(0, 0, c.cipAt)[2])) - 0.3;
    const hs = c.side / 2, hl = c.lid / 2;
    sh.box(-hs, hs, -hs, hs, h - 0.3, h + c.rise, 'travertine');
    sh.box(-hl, hl, -hl, hl, h + c.rise, h + c.rise + c.lidT, 'travertine');
    const [cl, cw, ch] = c.cip;
    const hc = ground.heightAt(sh.p(0, 0, c.cipAt)[0], sh.p(0, 0, c.cipAt)[2]);
    sh.box(-cl / 2, cl / 2, c.cipAt - cw / 2, c.cipAt + cw / 2, Math.min(hc, lo + 0.3) - 0.3, hc + ch, 'travertine');
  }

  // ------------------------------------------------------------------ blocked ground for shafts
  function inRing(ring, x, z) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  /** `blocked(x, z)`: true under a building, a landmark's foundation, a street or open water (world/occupancy.js). */
  function blocker(plan) {
    const B = 32, near = new Map(), key = (i, j) => (i + 32768) * 65536 + (j + 32768); // the shapes by the squares of B m they touch
    for (const sh of Rome.occupancy.shapes(plan)) {
      if (!['landmarks', 'footprints', 'roads', 'waters'].includes(sh.kind)) continue;
      const ring = sh.ring || [[sh.rect[0], sh.rect[1]], [sh.rect[2], sh.rect[1]], [sh.rect[2], sh.rect[3]], [sh.rect[0], sh.rect[3]]];
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) {
        const k = key(i, j), l = near.get(k);
        if (l) l.push(ring); else near.set(k, [ring]);
      }
    }
    return (x, z) => (near.get(key(Math.floor(x / B), Math.floor(z / B))) || []).some((ring) => [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([dx, dz]) => inRing(ring, x + dx, z + dz)));
  }

  // ------------------------------------------------------------------ the derived source
  const WORDS = {
    castellum: ['Castellum', 'water supply', 'A distribution tank where an aqueduct ends or branches; it parted the water three ways, to fountains, baths and houses.'],
    piscina: ['Settling reservoir', 'water supply', 'An open reservoir in cells at the end of an aqueduct, where the water settled before it was shared out.'],
    puteus: ['Inspection shaft', 'water supply', 'A stone curb and lid over an underground aqueduct channel, with a boundary stone beside it.'],
  };

  function centreOf(items) {
    const a = items[0].v[0];
    return [a[0], a[2]];
  }

  /** `index(plan, ground)` -> { pieces, cover, standins } in the shape plan/derived.js files by chunk. */
  function index(plan, ground) {
    const pieces = new Map();
    const standins = new Map();
    const put = (id, kind, at, items, rec, grade) => {
      const col = plan.chunkCol(at[0]), row = plan.chunkRow(at[1]);
      const pid = id + '@' + col + ',' + row;
      let sig = 0;
      for (const it of items) { const a = it.v[0]; sig = (sig * 31 + Math.round(a[0] * 100) * 7 + Math.round(a[1] * 100) * 13 + Math.round(a[2] * 100)) >>> 0; }
      const piece = { id: pid, col, row, record: { id }, items, sig };
      if (!pieces.has(pid)) pieces.set(pid, piece);
      else { const p = pieces.get(pid); p.items.push(...items); p.sig = (p.sig + sig) >>> 0; }
      if (!standins.has(id)) {
        const w = WORDS[kind];
        standins.set(id, { id, kind, title: rec.name ? w[0] + ', ' + rec.name : w[0], category: w[1], description: w[2], grade, tag: 'Inferred', sourceIds: [] });
      }
    };

    const recs = plan.records('aqueducts');
    for (const t of terminals(recs, plan.bounds)) {
      const items = [];
      const made = t.kind === 'piscina' ? piscina(t, ground, items) : castellum(t, ground, items);
      // The centre of the first piece sets the chunk; a tank is under one chunk's name for the crosshair.
      const mid = [t.at[0] + t.dir[0] * made.length / 2, t.at[1] + t.dir[1] * made.length / 2];
      put(t.id.replace(':', '-wk-' + t.kind + '-'), t.kind, mid, items, t.rec, 'D');
    }

    const blocked = blocker(plan);
    const tanks = terminals(recs, plan.bounds).map((t) => t.at);
    for (const r of usable(recs)) {
      if (r.structure !== 'underground') continue;
      const total = Rome.geom.pathLength(r.points);
      for (let s = PUTEUS_EVERY / 2; s < total; s += PUTEUS_EVERY) {
        const p = Rome.geom.pointAlong(r.points, s), q = Rome.geom.pointAlong(r.points, Math.min(total, s + 1));
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const dir = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
        if (tanks.some((a) => Math.hypot(a[0] - p[0], a[1] - p[1]) < PUTEUS_CLEAR)) continue;
        if (p[0] < plan.bounds.minX || p[0] > plan.bounds.maxX || p[1] < plan.bounds.minZ || p[1] > plan.bounds.maxZ) continue;
        // The boundary stone stands 3.5 m to the left; check it too.
        const stone = [p[0] - dir[1] * D.puteus.cipAt, p[1] + dir[0] * D.puteus.cipAt];
        if (blocked(p[0], p[1]) || blocked(stone[0], stone[1])) continue;
        const items = [];
        puteus(p, dir, ground, items);
        put(r.id + '-wk-puteus-' + Math.round(s), 'puteus', p, items, r, 'D');
      }
    }
    return { pieces: Array.from(pieces.values()), cover: [], standins };
  }

  /** Draws a piece into `mb`. Water goes to the builder's own flowing-water mesh. */
  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    mb.owner('waterworks', piece.record.id);
    for (const it of piece.items) {
      if (it.w) {
        const wb = mb.water;
        if (!wb) continue;
        wb.flow = it.f;
        wb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
        continue;
      }
      mb.solid = it.solid;
      mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    }
    mb.solid = solid;
  }

  Rome.waterworks = { terminals, endsInTank, index, draw, house, WORDS, D, centreOf };
  if (Rome.derived) Rome.derived.register('waterworks', Rome.waterworks);
})(window.Rome);
