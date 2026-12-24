/**
 * Terrain: `heightAt(x, z)` over the plan's heightfield, and the ground mesh.
 * With no heightfield in the data the ground is flat at 0.
 *
 * Heightfield format (data/city/terrain.js):
 *   { originX, originZ, cellSize, cols, rows, heights }
 * `heights` is a flat array of cols * rows metres, row by row from north to
 * south (increasing z), each row from west to east. The first value sits at
 * (originX, originZ).
 */
(function (Rome) {
  'use strict';

  const BUCKET = 8;
  // Bucket (i, j) as one number: a string key per lookup made `uncovered` the slowest part of building the ground.
  const bkey = (i, j) => (i + 32768) * 65536 + (j + 32768);

  const EPS_AREA = 1e-3; // m2: leftover slivers smaller than this are dropped
  const MIN_CELL = 0.5; // m: a line of the height field this near a tile's edge is left out of the drawn ground's grid, so no cell is a sliver
  const TWIST = 0.3; // m: a cell of the drawn ground whose corners lie further than this out of one plane is drawn as four triangles about its middle, not two
  /** Whether a cell of the drawn ground with these heights at its corners is twisted enough to be drawn as four triangles. */
  const twisted = (h00, h10, h01, h11) => Math.abs(h00 + h11 - h10 - h01) > TWIST;

  /** The cell of grid lines `L` (`Terrain._lines`, `step` apart between the first and the last) that holds `v`: its number. */
  function cellIn(L, step, v) {
    const last = L.length - 2;
    if (last <= 0 || v < L[1]) return 0;
    const i = 1 + Math.floor((v - L[1]) / step);
    return i > last ? last : i;
  }

  /** Splits convex polygon `q` by the line through a and b: [side where f >= 0, side where f < 0]. */
  function splitBy(q, ax, az, bx, bz, sign) {
    const inside = [], outside = [];
    const f = (p) => sign * ((bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax));
    let lo = false, hi = false;
    for (const p of q) { if (f(p) >= 0) hi = true; else lo = true; }
    if (!lo) return [q, []];
    if (!hi) return [[], q];
    let prev = q[q.length - 1], fp = f(prev);
    for (const cur of q) {
      const fc = f(cur);
      if ((fp >= 0) !== (fc >= 0)) {
        const t = fp / (fp - fc);
        const m = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
        inside.push(m);
        outside.push(m);
      }
      (fc >= 0 ? inside : outside).push(cur);
      prev = cur; fp = fc;
    }
    return [inside, outside];
  }

  function polyArea(q) {
    let a = 0;
    for (let i = 0; i < q.length; i++) a += q[i][0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * q[i][1];
    return Math.abs(a) / 2;
  }

  /**
   * How convex polygon `q` lies to convex cover polygon `c` ({ line }: for each edge its start and its direction): wholly
   * beyond one of its edges (BEYOND), wholly inside (INSIDE), or neither (CUT, as far as the edges tell).
   */
  const BEYOND = 0, INSIDE = 1, CUT = 2;
  function lies(q, c) {
    const l = c.line;
    let allIn = true;
    for (let i = 0; i < l.length; i += 4) {
      const ax = l[i], az = l[i + 1], ex = l[i + 2], ez = l[i + 3];
      let lo = false, hi = false;
      for (let k = 0; k < q.length; k++) {
        if (ex * (q[k][1] - az) - ez * (q[k][0] - ax) >= 0) hi = true; else lo = true;
      }
      if (!hi) return BEYOND;
      if (lo) allIn = false;
    }
    return allIn ? INSIDE : CUT;
  }

  /** Appends to `out` the parts of convex polygon `q` that lie outside convex cover polygon `c`, which cuts it. */
  function subtractConvex(q, c, out) {
    const l = c.line;
    let inside = q;
    for (let i = 0; i < l.length; i += 4) {
      const ax = l[i], az = l[i + 1], ex = l[i + 2], ez = l[i + 3];
      let lo = false, hi = false;
      for (let k = 0; k < inside.length; k++) {
        const f = (side[k] = ex * (inside[k][1] - az) - ez * (inside[k][0] - ax));
        if (f >= 0) hi = true; else lo = true;
      }
      if (!lo) continue;
      if (!hi) { if (inside.length >= 3 && polyArea(inside) > EPS_AREA) out.push(inside); return; }
      const inn = [], outp = [], n = inside.length;
      let prev = inside[n - 1], fp = side[n - 1];
      for (let k = 0; k < n; k++) {
        const cur = inside[k], fc = side[k];
        if ((fp >= 0) !== (fc >= 0)) {
          const t = fp / (fp - fc), m = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
          inn.push(m);
          outp.push(m);
        }
        (fc >= 0 ? inn : outp).push(cur);
        prev = cur; fp = fc;
      }
      if (outp.length >= 3 && polyArea(outp) > EPS_AREA) out.push(outp);
      if (inn.length < 3) return;
      inside = inn;
    }
    // what remains is inside the cover
  }
  const side = []; // on which side of an edge each point of the polygon in hand lies

  /** The normal of the ground at (x, z), written to `n` from place `v`: from the slope over a cell to either side, so the grid does not show. */
  function normalAt(heightAt, x, z, d, n, v) {
    const gx = heightAt(x - d, z) - heightAt(x + d, z), gz = heightAt(x, z - d) - heightAt(x, z + d), l = Math.hypot(gx, 2 * d, gz);
    n[v] = gx / l; n[v + 1] = (2 * d) / l; n[v + 2] = gz / l;
  }

  /**
   * Lets go of an attribute's array once it is on the graphics card. It stands out here because a function made in
   * `buildMeshes` keeps every array of its loop alive with it (61 MB over the whole ground).
   */
  function free() { this.array = null; }

  class Terrain {
    constructor(plan) {
      this.plan = plan;
      this.field = plan.terrain;
      this._cover = null;
      this.laid = null; // the ground as it was before it was shaped in the editor (`keepLaid`)
      this.asLaid = false; // this is that ground
      this.rev = 0; // goes up when the ground has been shaped
      this._moved = new Set(); // keys of the chunks where it was
    }

    /**
     * The ground as it is now, kept for what was laid out on it: a Terrain with the heights of this moment, made before
     * the ground is first shaped (ecs/systems/terrainedit.js). The street-edge fill, the houses, yards and trees go on
     * using it until the page is loaded again; world/massing.js moves what they draw by the difference (`shiftAt`).
     */
    keepLaid() {
      if (!this.laid) {
        this.laid = Object.create(this);
        Object.assign(this.laid, { field: Object.assign({}, this.field, { heights: this.field.heights.slice() }), laid: null, asLaid: true, _meshCell: null });
      }
      return this.laid;
    }

    /** How much higher the drawn ground is at (x, z) than when things were laid out on it, m. */
    shiftAt(x, z) { return this.laid ? this.meshHeightAt(x, z) - this.laid.meshHeightAt(x, z) : 0; }

    /** Whether the ground was shaped in chunk (col, row) or right beside it. */
    movedIn(col, row) { return this._moved.has(col + ',' + row); }

    /**
     * The heights inside the box have changed: the drawn ground takes them. Its points stay where they are on the map,
     * so a cell that has only now become twisted enough for four triangles is drawn as two until the ground is built again.
     */
    reshape(box) {
      this._meshCell = null;
      this.shapes = (this.shapes || 0) + 1;
      const d = this.field.cellSize, heightAt = this._fastHeight(), [x0, z0, x1, z1] = [box[0] - d, box[1] - d, box[2] + d, box[3] + d];
      for (const mesh of this.meshes || []) {
        const b = mesh.userData.box;
        if (b[0] > x1 || b[2] < x0 || b[1] > z1 || b[3] < z0) continue;
        const at = mesh.geometry.getAttribute('position'), up = mesh.geometry.getAttribute('normal'), p = at.array, n = up.array;
        for (let v = 0; v < p.length; v += 3) {
          const x = p[v], z = p[v + 2];
          if (x < x0 || x > x1 || z < z0 || z > z1) continue;
          p[v + 1] = this.meshHeightAt(x, z);
          normalAt(heightAt, x, z, d, n, v);
        }
        at.needsUpdate = up.needsUpdate = true;
        mesh.geometry.computeBoundingSphere();
      }
      if (this.onShaped) this.onShaped(box); // the ruts of the rural roads lie in it (world/tracks.js)
    }

    /** A change inside the box is done: what stands in the chunks there has to be shifted. */
    settled(box) {
      const plan = this.plan, m = this.field.cellSize * 2;
      this.rev++;
      for (let i = plan.chunkCol(box[0] - m); i <= plan.chunkCol(box[2] + m); i++) for (let j = plan.chunkRow(box[1] - m); j <= plan.chunkRow(box[3] + m); j++) this._moved.add(i + ',' + j);
    }

    /**
     * Ground hidden under paving and buildings. The ground mesh is cut along
     * the outline of everything that covers it, and the pieces inside are
     * dropped (see `buildMeshes`). The cover is a set of convex polygons of
     * [x, z] points, from:
     *  - the footprint of every landmark's model: the cells under its upward
     *    faces at ground level (world/foundations.js), which closes them from
     *    below with a cap and walls; the ground under it is levelled to match in
     *    the heightfield (tools/ground.js),
     *    so `heightAt` stays the height to stand on;
     *  - streets and junctions (`Rome.roads.coverPolygons`), the whole width
     *    out to the outer edge of the footway, but not rural roads, which are
     *    worn into the ground (world/tracks.js);
     *  - building footprints;
     *  - the floors of the street-edge fill (`plan.fill`, once `plan.useGround` has run).
     * Built on first use and bucketed on a grid for lookup.
     */
    cover() {
      if (this._cover) return this._cover;
      const polys = [];
      const plan = this.plan;
      const keep = new Set(), seen = new Map(); // with a map limit: the floors of buildings that are drawn whole
      const drawn = (rec) => { if (!seen.has(rec)) seen.set(rec, plan.builtRecord(rec)); return seen.get(rec); };
      // What covers the ground is listed in world/occupancy.js (landmark floors, streets, footprints).
      if (plan.records && Rome.occupancy) {
        for (const s of Rome.occupancy.shapes(plan)) {
          if (!s.cover) continue;
          const whole = plan.limit && s.record && Array.isArray(plan.records(s.kind)) && plan.get(s.kind, s.record.id) === s.record;
          if (whole && !drawn(s.record)) continue; // a building outside the part of the city that is built
          const from = polys.length;
          if (s.rect) {
            const [x0, z0, x1, z1] = s.rect;
            polys.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
          } else if (s.concave) {
            const contour = s.ring.map((q) => new THREE.Vector2(q[0], q[1]));
            for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) polys.push([s.ring[i], s.ring[j], s.ring[k]]);
          } else polys.push(s.ring);
          if (whole) for (let i = from; i < polys.length; i++) keep.add(polys[i]);
        }
      }
      for (const s of Object.values(plan.derivedSources || {})) polys.push(...s.cover);
      if (plan.fill) polys.push(...plan.fill.cover); // floors of the street-edge fill (world/edgefill.js)
      if (plan.limit) { // nothing cuts the ground where nothing is drawn
        const all = polys.splice(0);
        for (const p of all) {
          let x = 0, z = 0;
          for (const q of p) { x += q[0] / p.length; z += q[1] / p.length; }
          if (keep.has(p) || plan.built(x, z)) polys.push(p);
        }
      }
      const out = [];
      const buckets = new Map();
      for (const poly of polys) {
        let area = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          area += a[0] * b[1] - b[0] * a[1];
          x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]);
        }
        if (Math.abs(area) < 1e-4) continue; // edge-on or degenerate
        const id = out.length;
        const sign = area > 0 ? 1 : -1, line = new Float64Array(poly.length * 4);
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          line[i * 4] = a[0]; line[i * 4 + 1] = a[1]; line[i * 4 + 2] = sign * (b[0] - a[0]); line[i * 4 + 3] = sign * (b[1] - a[1]); // what is covered lies on the same side of every edge
        }
        out.push({ line, x0, x1, z0, z1, stamp: -1 });
        for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++) {
          for (let j = Math.floor(z0 / BUCKET); j <= Math.floor(z1 / BUCKET); j++) {
            const key = bkey(i, j);
            const list = buckets.get(key);
            if (list) list.push(id); else buckets.set(key, [id]);
          }
        }
      }
      return (this._cover = { polys: out, buckets, count: out.length, query: 0 });
    }

    /**
     * Cuts a convex polygon `pts` (points [x, z]) against the cover and returns
     * what is left uncovered, as convex polygons in the same winding. Returns
     * `[pts]` itself when nothing touches it and `[]` when all of it is covered.
     */
    uncovered(pts) {
      const cover = this.cover();
      if (!cover.count) return [pts];
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < pts.length; k++) {
        const x = pts[k][0], z = pts[k][1];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const stamp = ++cover.query;
      let pieces = [pts];
      for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET) && pieces.length; i++) {
        for (let j = Math.floor(z0 / BUCKET); j <= Math.floor(z1 / BUCKET) && pieces.length; j++) {
          const list = cover.buckets.get(bkey(i, j));
          if (!list) continue;
          for (const id of list) {
            const c = cover.polys[id];
            if (c.stamp === stamp) continue;
            c.stamp = stamp;
            if (c.x1 < x0 || c.x0 > x1 || c.z1 < z0 || c.z0 > z1) continue;
            let next = null; // the pieces once one of them has changed
            for (let k = 0; k < pieces.length; k++) {
              const q = pieces[k], how = lies(q, c);
              if (how === BEYOND && (q !== pts || polyArea(q) > EPS_AREA)) { if (next) next.push(q); continue; }
              if (!next) next = pieces.slice(0, k);
              if (how === CUT) subtractConvex(q, c, next);
            }
            if (next) pieces = next;
            if (!pieces.length) break;
          }
        }
      }
      return pieces;
    }

    /** True where the ground at (x, z) is cut away under something that covers it. */
    covered(x, z) {
      const cover = this.cover();
      const list = cover.buckets.get(bkey(Math.floor(x / BUCKET), Math.floor(z / BUCKET)));
      if (!list) return false;
      for (let k = 0; k < list.length; k++) {
        const c = cover.polys[list[k]], l = c.line;
        if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
        let i = 0;
        while (i < l.length && l[i + 2] * (z - l[i + 1]) - l[i + 3] * (x - l[i]) >= 0) i += 4;
        if (i >= l.length) return true;
      }
      return false;
    }

    /** A `heightAt` with the field's numbers held in the closure, for the loops that call it millions of times (same arithmetic, same results). */
    _fastHeight() {
      const f = this.field;
      if (!f) return () => 0;
      const ox = f.originX, oz = f.originZ, cs = f.cellSize, cols = f.cols, rows = f.rows, h = f.heights;
      const mx = cols - 1, mz = rows - 1, cx = cols - 2 < 0 ? 0 : cols - 2, cz = rows - 2 < 0 ? 0 : rows - 2;
      return (x, z) => {
        let fx = (x - ox) / cs; fx = fx < 0 ? 0 : fx > mx ? mx : fx;
        let fz = (z - oz) / cs; fz = fz < 0 ? 0 : fz > mz ? mz : fz;
        const xf = Math.floor(fx), zf = Math.floor(fz);
        const x0 = xf < cx ? xf : cx, z0 = zf < cz ? zf : cz;
        const x1 = x0 + 1 < mx ? x0 + 1 : mx, z1 = z0 + 1 < mz ? z0 + 1 : mz;
        const tx = fx - x0, tz = fz - z0;
        const r0 = z0 * cols, r1 = z1 * cols;
        const a = h[r0 + x0] * (1 - tx) + h[r0 + x1] * tx;
        const b = h[r1 + x0] * (1 - tx) + h[r1 + x1] * tx;
        return a * (1 - tz) + b * tz;
      };
    }

    heightAt(x, z) {
      const f = this.field;
      if (!f) return 0;
      const fx = Math.min(Math.max((x - f.originX) / f.cellSize, 0), f.cols - 1);
      const fz = Math.min(Math.max((z - f.originZ) / f.cellSize, 0), f.rows - 1);
      const x0 = Math.min(Math.floor(fx), f.cols - 2 < 0 ? 0 : f.cols - 2);
      const z0 = Math.min(Math.floor(fz), f.rows - 2 < 0 ? 0 : f.rows - 2);
      const x1 = Math.min(x0 + 1, f.cols - 1);
      const z1 = Math.min(z0 + 1, f.rows - 1);
      const tx = fx - x0;
      const tz = fz - z0;
      const h = f.heights;
      const a = h[z0 * f.cols + x0] * (1 - tx) + h[z0 * f.cols + x1] * tx;
      const b = h[z1 * f.cols + x0] * (1 - tx) + h[z1 * f.cols + x1] * tx;
      return a * (1 - tz) + b * tz;
    }

    /** The layout of the drawn ground, worked out once: the tiles of `buildMeshes` over the whole map, and the grid lines of each as they are asked for. */
    _grid() {
      if (this._meshGrid) return this._meshGrid;
      const b = this.plan.bounds, tile = this.plan.chunkSize * 4, cs = this.field ? this.field.cellSize : tile;
      return (this._meshGrid = { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, tile, step: cs * Math.max(1, Math.ceil(tile / 64 / cs - 1e-9)),
        tx: Math.max(Math.ceil((b.maxX - b.minX) / tile) - 1, 0), tz: Math.max(Math.ceil((b.maxZ - b.minZ) / tile) - 1, 0), lines: [[], []] });
    }

    /**
     * The lines of the drawn ground's grid across tile `k` along x (`axis` 0) or z (1): the tile's two edges and, between
     * them, the height field's own lines. So the ground is drawn through the very heights that are walked on and that
     * streets, squares and buildings are laid on (`heightAt`), and is off them only inside a cell that is twisted. (Until
     * 23 Dec 2026 a tile was cut into equal cells of its own, 10.14 m against the field's 10 m: beside every cutting and
     * terrace the drawn ground then stood up to a metre above or below the field, and hung open over the streets.) A field
     * line within MIN_CELL of an edge is left out; a field finer than 1/64 of a tile is drawn through every few of its lines.
     */
    _lines(axis, k) {
      const g = this._grid(), all = g.lines[axis];
      if (all[k]) return all[k];
      const min = axis ? g.minZ : g.minX, t0 = min + k * g.tile, t1 = Math.min(t0 + g.tile, axis ? g.maxZ : g.maxX), out = [t0];
      if (this.field) {
        const o = axis ? this.field.originZ : this.field.originX, d = g.step;
        for (let i = Math.ceil((t0 + MIN_CELL - o) / d); o + i * d <= t1 - MIN_CELL; i++) out.push(o + i * d);
      }
      out.push(t1);
      return (all[k] = out);
    }

    /**
     * The height of the drawn ground at (x, z): the flat triangle of the mesh `buildMeshes` makes there, which
     * differs from `heightAt` only inside a twisted cell: by a quarter of the twist at most in a cell of two triangles,
     * so under 8 cm, and by a sixteenth in a cell twisted by more than TWIST, which is drawn as four triangles about its
     * middle. For anything laid just above the ground (the yard floors, world/yards.js). The cells are those of
     * `_lines`, as in `buildMeshes`.
     */
    meshHeightAt(x, z) {
      if (!this.field) return 0;
      const g = this._meshGrid || this._grid(), tile = g.tile;
      // along x, then along z: the tile, and the cell's near edge and size
      let k = Math.floor((x - g.minX) / tile);
      k = k < 0 ? 0 : k > g.tx ? g.tx : k;
      const X = g.lines[0][k] || this._lines(0, k), i = cellIn(X, g.step, x), xa = X[i], dx = X[i + 1] - xa;
      k = Math.floor((z - g.minZ) / tile);
      k = k < 0 ? 0 : k > g.tz ? g.tz : k;
      const Z = g.lines[1][k] || this._lines(1, k), j = cellIn(Z, g.step, z), za = Z[j], dz = Z[j + 1] - za;
      let m = this._meshCell; // the last cell asked for: neighbouring points share it
      if (!m || m.xa !== xa || m.za !== za) {
        const xb = X[i + 1], zb = Z[j + 1];
        m = this._meshCell = { xa, za, dx, dz, h00: this.heightAt(xa, za), h10: this.heightAt(xb, za), h01: this.heightAt(xa, zb), h11: this.heightAt(xb, zb), mid: null };
        if (twisted(m.h00, m.h10, m.h01, m.h11)) m.mid = this.heightAt((xa + xb) / 2, (za + zb) / 2);
      }
      const u = Math.min(Math.max((x - xa) / dx, 0), 1), w = Math.min(Math.max((z - za) / dz, 0), 1);
      if (m.mid !== null) { // four triangles about the middle: the point lies between two corners and the middle
        const a = u + w - 1, b = u - w;
        return (a < 0 ? -a * m.h00 : a * m.h11) + (b > 0 ? b * m.h10 : -b * m.h01) + (1 - Math.abs(a) - Math.abs(b)) * m.mid;
      }
      // the two triangles of a cell meet on the diagonal from (1, 0) to (0, 1)
      if (u + w <= 1) return m.h00 + (m.h10 - m.h00) * u + (m.h01 - m.h00) * w;
      return m.h11 + (m.h01 - m.h11) * (1 - u) + (m.h10 - m.h11) * (1 - w);
    }

    /** The normal of the drawn ground at (x, z), [x, y, z], as the renderer has it: between those at the corners of the triangle there. */
    meshNormalAt(x, z) {
      if (!this.field) return [0, 1, 0];
      const c = this._meshCellOf(x, z), d = this.field.cellSize, h = (a, b) => this.heightAt(a, b);
      let m = this._normalCell;
      if (!m || m.xa !== c.xa || m.za !== c.za || m.rev !== this.shapes) {
        m = this._normalCell = { xa: c.xa, za: c.za, rev: this.shapes, n: new Float32Array(15) };
        for (let k = 0; k < 4; k++) normalAt(h, c.xa + (k & 1) * c.dx, c.za + (k >> 1) * c.dz, d, m.n, k * 3);
        normalAt(h, c.xa + c.dx / 2, c.za + c.dz / 2, d, m.n, 12); // at the middle, where a cell of four triangles has a point
      }
      const u = Math.min(Math.max((x - c.xa) / c.dx, 0), 1), w = Math.min(Math.max((z - c.za) / c.dz, 0), 1), n = m.n;
      if (c.mid !== null) { // four triangles: between two corners and the middle, as in `meshHeightAt`
        const a = u + w - 1, b = u - w, ka = a < 0 ? 0 : 9, kb = b > 0 ? 3 : 6, fa = Math.abs(a), fb = Math.abs(b);
        return [0, 1, 2].map((i) => fa * n[ka + i] + fb * n[kb + i] + (1 - fa - fb) * n[12 + i]);
      }
      const one = u + w <= 1, k = one ? 0 : 9, a = one ? u : 1 - w, b = one ? w : 1 - u; // from corner k, how far to (1, 0) and to (0, 1)
      return [0, 1, 2].map((i) => n[k + i] + (n[3 + i] - n[k + i]) * a + (n[6 + i] - n[k + i]) * b);
    }

    /**
     * The cell of the drawn ground's mesh that holds (x, z), as `meshHeightAt` keeps it until the next cell is asked
     * for: { xa, za, dx, dz, mid }. `mid` is the height of its middle where it is drawn as four triangles, else null.
     */
    _meshCellOf(x, z) { this.meshHeightAt(x, z); return this._meshCell; }

    /**
     * Cuts a convex polygon `pts` (points [x, z]) along the edges of the drawn ground's triangles and returns the
     * pieces, each inside one triangle. A floor laid a few centimetres above the ground (the paving of
     * world/surrounds.js) is drawn piece by piece at `meshHeightAt` plus its lift: it then lies parallel to the
     * ground everywhere, so the ground never shows through it, however the ground slopes or twists.
     */
    drape(pts) {
      if (!this.field) return [pts];
      const E = 1e-6, out = [];
      const todo = [pts];
      while (todo.length) {
        const q = todo.pop();
        if (q.length < 3 || polyArea(q) < EPS_AREA) continue;
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
        const c = this._meshCellOf(x0 + E, z0 + E);
        const xb = c.xa + c.dx, zb = c.za + c.dz;
        if (x1 > xb + E && x0 < xb - E) { todo.push(...splitBy(q, xb, 0, xb, 1, 1)); continue; } // a cell edge across x
        if (z1 > zb + E && z0 < zb - E) { todo.push(...splitBy(q, 0, zb, 1, zb, 1)); continue; } // and across z
        // inside one cell: its two triangles meet on the diagonal from (1, 0) to (0, 1), and its four on the other one too
        let cut = splitBy(q, xb, c.za, c.xa, zb, 1);
        if (c.mid !== null) cut = [...splitBy(cut[0], c.xa, c.za, xb, zb, 1), ...splitBy(cut[1], c.xa, c.za, xb, zb, 1)];
        for (const h of cut) if (h.length >= 3 && polyArea(h) >= EPS_AREA) out.push(h);
      }
      return out;
    }

    /**
     * Ground meshes for the squares of the map that are built (plan/mapgrid.js), in tiles so the renderer can cull them.
     * Returns an array of THREE.Mesh, each marked as the terrain's own
     * (`userData.owners`, as in world/massing.js).
     */
    buildMeshes(material) {
      const b = this.plan.area;
      const grid = this._grid(), tile = grid.tile;
      const ground = Rome.textures.of('ground');
      const meshes = [];
      const heightAt = this._fastHeight();
      for (let z0 = b.minZ; z0 < b.maxZ; z0 += tile) {
        for (let x0 = b.minX; x0 < b.maxX; x0 += tile) {
          if (!this.plan.built(x0 + tile / 8, z0 + tile / 8)) continue;
          // the tile's grid: its edges and the height field's lines between them (`_lines`), so that `meshHeightAt` has the same
          const xs = this._lines(0, Math.round((x0 - grid.minX) / tile)), zs = this._lines(1, Math.round((z0 - grid.minZ) / tile));
          const nx = xs.length - 1, nz = zs.length - 1;
          const x1 = xs[nx], z1 = zs[nz];
          // the cells twisted enough for four triangles (`meshHeightAt`): each has a point at its middle, after those of the grid
          const four = [], mids = [];
          if (this.field) {
            for (let j = 0; j < nz; j++) {
              for (let i = 0; i < nx; i++) {
                const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
                this.meshHeightAt(x, z);
                if (this._meshCell.mid !== null) { four.push(j * nx + i); mids.push(x, this._meshCell.mid, z); }
              }
            }
          }
          const corners = (nx + 1) * (nz + 1);
          const pos = new Float32Array((corners + four.length) * 3);
          const uv = new Float32Array((corners + four.length) * 3);
          pos.set(mids, corners * 3);
          for (let k = corners * 3; k < pos.length; k += 3) { uv[k] = pos[k] / ground.size; uv[k + 1] = pos[k + 2] / ground.size; uv[k + 2] = ground.layer; }
          let p = 0;
          for (let j = 0; j <= nz; j++) {
            for (let i = 0; i <= nx; i++) {
              const x = xs[i];
              const z = zs[j];
              uv[p] = x / ground.size;
              uv[p + 1] = z / ground.size;
              uv[p + 2] = ground.layer;
              pos[p++] = x;
              pos[p++] = heightAt(x, z);
              pos[p++] = z;
            }
          }
          const index = [];
          const extra = []; // x, z, y of vertices added where the cover cuts a cell
          const hasCover = this.cover().count > 0;
          // A ground triangle (grid vertex indices), cut against the cover.
          const emit = (ia, ib, ic) => {
            const pa = ia * 3, pb = ib * 3, pc = ic * 3;
            const tri = [[pos[pa], pos[pa + 2]], [pos[pb], pos[pb + 2]], [pos[pc], pos[pc + 2]]];
            const pieces = hasCover ? this.uncovered(tri) : [tri];
            if (pieces.length === 1 && pieces[0] === tri) { index.push(ia, ib, ic); return; }
            // height on the triangle's plane: y = ya + gx * (x - xa) + gz * (z - za)
            const ux = tri[1][0] - tri[0][0], uz = tri[1][1] - tri[0][1], uy = pos[pb + 1] - pos[pa + 1];
            const vx = tri[2][0] - tri[0][0], vz = tri[2][1] - tri[0][1], vy = pos[pc + 1] - pos[pa + 1];
            const det = ux * vz - uz * vx;
            const gx = (uy * vz - vy * uz) / det, gz = (vy * ux - uy * vx) / det;
            for (const piece of pieces) {
              const base = (pos.length + extra.length) / 3;
              for (const q of piece) extra.push(q[0], pos[pa + 1] + gx * (q[0] - tri[0][0]) + gz * (q[1] - tri[0][1]), q[1]);
              for (let k = 1; k < piece.length - 1; k++) index.push(base, base + k, base + k + 1);
            }
          };
          let next = 0; // the next cell of four triangles
          for (let j = 0; j < nz; j++) {
            for (let i = 0; i < nx; i++) {
              const a = j * (nx + 1) + i;
              const c = a + nx + 1;
              if (four[next] === j * nx + i) {
                const m = corners + next++;
                emit(a, c, m); emit(c, c + 1, m); emit(c + 1, a + 1, m); emit(a + 1, a, m);
                continue;
              }
              emit(a, c, a + 1);
              emit(a + 1, c, c + 1);
            }
          }
          const total = pos.length / 3 + extra.length / 3;
          const all = new Float32Array(total * 3);
          all.set(pos);
          all.set(extra, pos.length);
          const uvAll = new Float32Array(total * 3);
          uvAll.set(uv);
          const normal = new Float32Array(total * 3);
          const d = this.field ? this.field.cellSize : 10;
          for (let v = 0; v < total; v++) {
            const x = all[v * 3], z = all[v * 3 + 2];
            if (v >= pos.length / 3) {
              uvAll[v * 3] = x / ground.size;
              uvAll[v * 3 + 1] = z / ground.size;
              uvAll[v * 3 + 2] = ground.layer;
            }
            normalAt(heightAt, x, z, d, normal, v * 3);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(all, 3));
          g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
          g.setAttribute('aTex', new THREE.BufferAttribute(uvAll, 3));
          g.setIndex(index);
          // the CPU copy of the texture coordinates is not read again once uploaded (see MeshBuilder.build in massing.js)
          g.getAttribute('aTex').onUpload(free);
          const mesh = new THREE.Mesh(g, material);
          mesh.userData.owners = [{ from: 0, kind: 'terrain', id: '' }];
          mesh.userData.box = [x0, z0, x1, z1];
          meshes.push(mesh);
        }
      }
      return (this.meshes = meshes);
    }
  }

  Rome.Terrain = Terrain;
})(window.Rome);
