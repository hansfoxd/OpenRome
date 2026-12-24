/**
 * The housing as it is saved: data/city/plots.js holds every lane and
 * every lot of every quarter, so the houses stand where they stood last time and nothing is generated when the game starts.
 * tools/plots.js writes that file; plan/blocks.js lays a quarter out from it and only works out the ground that has changed.
 *
 * What a house is (kind, floors, repair) still follows from the record and the lot's seed, so those settings work at once.
 * A quarter is laid out anew when its `seed`, `density` or `lanes` change (the key). Pure data in and out.
 *
 * One entry: { key, at: [i, j, w, h] (cells), free (runs of cells, taken first, base 36), lines, lanes, lots }. Numbers are
 * centimetres from the corner `at`, angles are 1/10,000 radian.
 */
(function (Rome) {
  'use strict';

  const VERSION = 1; // raise it to have every quarter laid out anew
  const BL = Rome.blocks;
  const CODE = BL.CLASS_CODE, SIZES = Object.keys(BL.CLASSES);
  const STREET = 1, ARC = 2, AVENUE = 4, ARCADE = 8;
  const cm = (v) => Math.round(v * 100);

  function key(zone) {
    return BL.hashStr(JSON.stringify([VERSION, Number.isFinite(zone.seed) ? zone.seed : null, zone.density || 'auto', zone.lanes || 'auto'])).toString(36);
  }
  const seedOf = (zone) => (Number.isFinite(zone.seed) ? zone.seed | 0 : BL.hashStr(zone.id));

  /** A layout of one zone (BL.layout) as the entry to save. */
  function pack(zone, res) {
    const { i0, j0, W, N } = res.grid, pre = zone.id.length + 1;
    const X = (p) => [cm(p[0] - i0), cm(p[1] - j0)];
    const runs = [];
    let v = 0, k = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) { const f = res.openCell(i, j); if (f === v) k++; else { runs.push(k.toString(36)); v = f; k = 1; } }
    runs.push(k.toString(36));
    const lanes = res.lanes.map((l) => [l.id.slice(pre), l.block, l.code, cm(l.width), l.bent ? 1 : 0, l.points.flatMap(X), l.court ? l.court.flatMap(X) : 0]);
    const lines = [], lineAt = new Map();
    const lots = res.lots.map((l) => {
      const f = l.front;
      if (!lineAt.has(f.id)) {
        lineAt.set(f.id, lines.length);
        lines.push([f.lane ? f.id.slice(pre) : f.id, CODE[f.cls], cm(f.width), (f.line === 'street' ? STREET : 0) | (f.arc ? ARC : 0) | (f.avenue ? AVENUE : 0) | (f.arcade ? ARCADE : 0)]);
      }
      const ang = (s) => Math.round(Math.atan2(s[1], s[0]) * 1e4);
      const out = [lineAt.get(f.id), ...X(l.ring[0]), ...X(l.ring[1]), ang(l.sides[0]), ang(l.sides[1]), cm(l.built), Math.round(l.depth - l.built), cm(l.span[0]), cm(l.span[1]),
        cm(l.gap), cm(l.push), SIZES.indexOf(l.sizeClass), l.block, l.runIndex, l.corner ? 1 : 0];
      if (l.plot) out.push(l.seed, cm(l.depth / l.dirs[0]), cm(l.depth / l.dirs[1])); // the length of its sides
      else if (l.seed !== lotSeed(zone, f.id, cm(l.span[0]) / 100)) out.push(l.seed);
      return out;
    });
    return { key: key(zone), at: [i0, j0, W, N], free: runs.join(' '), lines, lanes, lots };
  }
  const lotSeed = (zone, line, x0) => BL.h2(seedOf(zone), BL.hashStr(line), Math.round(x0 * 10));

  /** The saved layout of a zone for BL.layout (`opts.saved`), or null when there is none or the zone is to be laid out anew. */
  function unpack(zone, rec) {
    if (!rec || rec.key !== key(zone)) return null;
    const [i0, j0, W, N] = rec.at, pre = zone.id + '.';
    const pts = (a) => { const out = []; for (let k = 0; k < a.length; k += 2) out.push([i0 + a[k] / 100, j0 + a[k + 1] / 100]); return out; };
    const cells = new Uint8Array(W * N);
    let c = 0, v = 0;
    for (const r of rec.free.split(' ')) { const k = parseInt(r, 36); if (v) cells.fill(1, c, c + k); c += k; v = 1 - v; }
    const lanes = rec.lanes.map(([id, block, code, width, bent, p, court]) => ({
      index: 0, id: pre + id, zone: zone.id, block, points: pts(p), width: width / 100, kind: code === CODE.side ? 'vicus' : 'alley', code, court: court ? pts(court) : null, bent: !!bent,
    }));
    const lines = rec.lines.map(([id, code, width, f]) => ({
      id: f & STREET ? id : pre + id, cls: BL.CLASS_NAME[code], width: width / 100, line: f & STREET ? 'street' : 'lane', arc: !!(f & ARC), avenue: !!(f & AVENUE), arcade: !!(f & ARCADE),
      lane: f & STREET ? null : pre + id.slice(0, id.lastIndexOf('.')),
    }));
    const lots = rec.lots.map((q) => {
      const front = lines[q[0]], [A, B] = pts(q.slice(1, 5)), sA = [Math.cos(q[5] / 1e4), Math.sin(q[5] / 1e4)], sB = [Math.cos(q[6] / 1e4), Math.sin(q[6] / 1e4)];
      const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
      let m = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l];
      if (m[0] * (sA[0] + sB[0]) + m[1] * (sA[1] + sB[1]) < 0) m = [-m[0], -m[1]];
      const built = q[7] / 100, depth = built + q[8], x0 = q[9] / 100, plot = q.length > 18;
      const dA = plot ? depth / (q[18] / 100) : Math.max(0.3, sA[0] * m[0] + sA[1] * m[1]), dB = plot ? depth / (q[19] / 100) : Math.max(0.3, sB[0] * m[0] + sB[1] * m[1]);
      return {
        index: 0, id: pre + front.id + '.' + Math.round(x0), zone: zone.id, zoneIndex: 0, block: q[14],
        ring: [A, B, [B[0] + sB[0] * depth / dB, B[1] + sB[1] * depth / dB], [A[0] + sA[0] * depth / dA, A[1] + sA[1] * depth / dA]],
        front: Object.assign({}, front), span: [x0, q[10] / 100], frontage: l, depth, built, gap: q[11] / 100, push: q[12] / 100, sizeClass: SIZES[q[13]],
        sides: [sA, sB], dirs: [dA, dB], seed: q.length > 17 ? q[17] : lotSeed(zone, front.id, x0), runIndex: q[15], corner: !!q[16], prevStoreys: -1, plot,
      };
    });
    /** 1 for every cell of raster `grid` (plan/blocks.js) that was free before the lanes and lots were laid. */
    const cellsOn = (grid) => {
      if (grid.i0 === i0 && grid.j0 === j0 && grid.W === W && grid.N === N) return cells;
      const out = new Uint8Array(grid.W * grid.N), a = Math.max(0, grid.i0 - i0), b = Math.min(W, grid.i0 + grid.W - i0);
      if (a < b) for (let j = Math.max(0, grid.j0 - j0); j < Math.min(N, grid.j0 + grid.N - j0); j++) out.set(cells.subarray(a + j * W, b + j * W), a + i0 - grid.i0 + (j + j0 - grid.j0) * grid.W);
      return out;
    };
    return { lanes, lots, cells: cellsOn };
  }

  /** The whole file: one quarter a line, so a change to one quarter is a change to one line. */
  function serialize(all) {
    return 'Rome.data.define("plots", {\n' + Object.keys(all).sort().map((id) => JSON.stringify(id) + ':' + JSON.stringify(all[id])).join(',\n') + '\n});\n';
  }

  Rome.plots = { key, pack, unpack, serialize };
})(window.Rome);
