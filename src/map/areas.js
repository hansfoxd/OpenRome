/**
 * The areas of the city as the map shows them. The neighbourhoods of the plan come in pieces, many with a working title; those
 * that go by the same name on the screen (plan/whereabouts.js) are one area here, with one colour. Squares and open ground
 * are areas too, without a colour of their own. Pure data, made again each time the map opens.
 *
 * An area: a place as in plan/places.js with `area` true, `sort` ('quarter' | 'square' | 'open'), `rings`, `size` (m2),
 * `colour` (index in COLOURS, quarters only) and `cells`, points inside it with how far each is from its edge.
 */
(function (Rome) {
  'use strict';

  const atlas = Rome.atlas;
  const CELL = 16; // m
  const GAP = 4; // cells: areas this near each other are neighbours and get different colours
  const COLOURS = ['#c96f5a', '#d9a53f', '#7f9e62', '#4f979b', '#7c8fc0', '#a978ad', '#b98a5c', '#a9a540'];

  const nameOf = (r) => r.place || r.name || r.title;
  const whole = (ring) => Array.isArray(ring) && ring.length > 2 && ring.every(Rome.schema.isPoint);

  function add(map, key, make, rec) {
    if (!map.has(key)) map.set(key, Object.assign(make(), { area: true, rings: [], recs: [], size: 0, cells: [], near: '', special: '', english: '' }));
    const a = map.get(key);
    a.rings.push(rec.polygon);
    a.recs.push(rec);
    a.size += Math.abs(Rome.geom.signedArea(rec.polygon));
    return a;
  }

  /** Which area each cell of the map lies in, and how far, in cells, it is from the edge of it. */
  function survey(plan, byRec) {
    const b = plan.config.bounds, cols = Math.ceil((b.maxX - b.minX) / CELL), rows = Math.ceil((b.maxZ - b.minZ) / CELL);
    const at = new Int16Array(cols * rows).fill(-1), deep = new Float32Array(cols * rows);
    const x = (i) => b.minX + (i + 0.5) * CELL, z = (j) => b.minZ + (j + 0.5) * CELL;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const r = Rome.quarters.recordAt(plan, x(i), z(j)), a = r && byRec.get(r); if (a) at[j * cols + i] = a.index; }
    const step = (k, i, j, di, dj, d) => { const n = i + di >= 0 && j + dj >= 0 && i + di < cols && j + dj < rows ? k + di + dj * cols : -1; return n >= 0 && at[n] === at[k] ? deep[n] + d : d / 2; };
    for (const way of [1, -1]) {
      for (let n = 0; n < at.length; n++) {
        const k = way > 0 ? n : at.length - 1 - n, i = k % cols, j = (k - i) / cols;
        if (at[k] < 0) continue;
        const d = Math.min(step(k, i, j, -way, 0, 1), step(k, i, j, 0, -way, 1), step(k, i, j, -way, -way, 1.4), step(k, i, j, way, -way, 1.4));
        deep[k] = way > 0 ? d : Math.min(deep[k], d);
      }
    }
    return { at, deep, cols, rows, x, z };
  }

  /** Gives each quarter a colour that no quarter near it has, the large ones first. */
  function paint(quarters, s) {
    const near = quarters.map(() => new Map());
    for (let j = 0; j < s.rows; j++) {
      for (let i = 0; i < s.cols; i++) {
        const a = s.at[j * s.cols + i];
        if (a < 0) continue;
        for (let g = 1; g <= GAP; g++) {
          for (const k of [i + g < s.cols ? j * s.cols + i + g : -1, j + g < s.rows ? (j + g) * s.cols + i : -1]) {
            const o = k < 0 ? -1 : s.at[k];
            if (o < 0 || o === a) continue;
            near[a].set(o, (near[a].get(o) || 0) + 1);
            near[o].set(a, (near[o].get(a) || 0) + 1);
          }
        }
      }
    }
    const used = COLOURS.map(() => 0);
    for (const a of quarters.slice().sort((p, q) => q.size - p.size)) {
      const cost = COLOURS.map((_, c) => used[c] * 0.01);
      for (const [o, n] of near[a.index]) if (quarters[o].colour >= 0) cost[quarters[o].colour] += 1 + n;
      a.colour = cost.indexOf(Math.min(...cost));
      used[a.colour]++;
    }
  }

  /** Points inside a square or a garden, for the place of its name. */
  function sample(a) {
    for (const ring of a.rings) {
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const d = Math.max(3, Math.sqrt((x1 - x0) * (z1 - z0)) / 14);
      for (let z = z0 + d / 2; z < z1; z += d) {
        for (let x = x0 + d / 2; x < x1; x += d) {
          if (!Rome.geom.pointInRing(x, z, ring)) continue;
          let deep = Infinity;
          ring.forEach((p, i) => { deep = Math.min(deep, Rome.geom.distToSegment(x, z, p, ring[(i + 1) % ring.length]).d); });
          a.cells.push([x, z, deep]);
        }
      }
    }
  }

  /** The areas of the plan: { all, at(x, z) }. `at` gives the one at a point, the smallest first, or null. */
  atlas.areas = function (plan) {
    const quarters = new Map(), grounds = new Map(), byRec = new Map();
    for (const r of plan.records('neighbourhoods')) {
      if (!whole(r.polygon) || !nameOf(r)) continue;
      const name = nameOf(r);
      byRec.set(r, add(quarters, Rome.places.fold(name), () => ({ key: 'area:' + r.id, sort: 'quarter', kind: 'neighbourhoods', group: 'districts', icon: 'quarter', name, index: quarters.size, colour: -1, spot: 'ground' }), r));
    }
    for (const r of plan.records('footprints')) {
      const square = r.type === 'plaza';
      if ((!square && r.type !== 'open') || !whole(r.polygon) || !nameOf(r)) continue;
      const name = nameOf(r), key = Rome.places.fold(name);
      if (quarters.has(key)) { add(quarters, key, null, r); continue; } // the square of the Colosseum valley is a part of it
      const a = add(grounds, key, () => ({ key: 'area:' + r.id, sort: square ? 'square' : 'open', kind: 'footprints', group: 'squares', icon: square ? 'square' : 'gardens', name, about: r.description || '', spot: square ? 'square' : 'ground' }), r);
      a.english = a.english || r.english || '';
    }
    const list = Array.from(quarters.values()), s = survey(plan, byRec);
    for (let k = 0; k < s.at.length; k++) if (s.at[k] >= 0) { const i = k % s.cols; list[s.at[k]].cells.push([s.x(i), s.z((k - i) / s.cols), s.deep[k] * CELL]); }
    paint(list, s);
    const all = list.concat(Array.from(grounds.values()));
    for (const a of all) {
      if (a.cells.length < 6) sample(a);
      // what it is known for, by its largest piece
      a.rec = a.recs.slice().sort((p, q) => Math.abs(Rome.geom.signedArea(q.polygon)) - Math.abs(Rome.geom.signedArea(p.polygon)))[0];
      if (a.sort === 'quarter') a.about = Array.from(new Set(a.recs.filter((r) => r.density).map((r) => Rome.quarters.of(r).title))).join(' · ');
      a.pts = a.rec.polygon;
      const m = a.cells.reduce((best, c) => (c[2] > best[2] ? c : best), a.cells[0] || Rome.geom.centroid(a.pts).concat(0));
      a.pos = [m[0], m[1]];
      if (!plan.walkable(a.pos[0], a.pos[1], 4)) { const c = a.cells.find((q) => plan.walkable(q[0], q[1], 4)); if (c) a.pos = [c[0], c[1]]; }
      a.open = plan.walkable(a.pos[0], a.pos[1], 4);
      const xs = a.rings.flatMap((r) => r.map((p) => p[0])), zs = a.rings.flatMap((r) => r.map((p) => p[1]));
      a.box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    }
    const small = Array.from(grounds.values()).sort((p, q) => p.size - q.size);
    return {
      all,
      at(x, z) {
        const g = small.find((a) => x >= a.box[0] && x <= a.box[2] && z >= a.box[1] && z <= a.box[3] && a.rings.some((r) => Rome.geom.pointInRing(x, z, r)));
        return g || byRec.get(Rome.quarters.recordAt(plan, x, z)) || null;
      },
    };
  };

  const HOME = 160; // m: a landmark this near a quarter belongs to it, though the quarter's outline runs round it

  /** Gives every landmark the quarter it stands in or beside as `home`, and each area the `sights` in it. */
  atlas.settle = function (sights, areas) {
    for (const a of areas.all) a.sights = [];
    for (const p of sights) {
      let best = HOME * HOME;
      p.home = null;
      for (const a of areas.all) {
        if (a.sort !== 'quarter') { if (a.rings.some((r) => Rome.geom.pointInRing(p.pos[0], p.pos[1], r))) a.sights.push(p); continue; }
        if (p.pos[0] < a.box[0] - HOME || p.pos[0] > a.box[2] + HOME || p.pos[1] < a.box[1] - HOME || p.pos[1] > a.box[3] + HOME) continue;
        for (const c of a.cells) { const d = (c[0] - p.pos[0]) ** 2 + (c[1] - p.pos[1]) ** 2; if (d < best) { best = d; p.home = a; } }
      }
      if (p.home) p.home.sights.push(p);
      // the names of the areas keep off the monuments where they can
      const r = Math.hypot(p.half[0], p.half[1]) + CELL;
      for (const a of areas.all) {
        if (p.pos[0] < a.box[0] - r || p.pos[0] > a.box[2] + r || p.pos[1] < a.box[1] - r || p.pos[1] > a.box[3] + r) continue;
        for (const c of a.cells) if (Math.abs(c[0] - p.pos[0]) < r && Math.abs(c[1] - p.pos[1]) < r && atlas.covers(p, c[0], c[1])) c[2] *= 0.3;
      }
    }
  };

  atlas.COLOURS = COLOURS;
})(window.Rome);
