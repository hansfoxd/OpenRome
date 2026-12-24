/**
 * GroundShape: how far the ground was raised or lowered by hand (the Terrain tab of the editor, ecs/systems/terrainedit.js),
 * as a layer on top of the generated heights (data/city/terrain.js). When a CityPlan is made, `plan.terrain` becomes the
 * sum of the two, so whatever reads the ground gets the shaped one, and the tools that write terrain.js can run again
 * without touching what was done by hand.
 *
 * Its records (`groundshape` in plan/schema.js) are tiles of 16 by 16 points of the height grid, one for each tile that
 * was changed, so two people who work in different places do not touch the same record:
 *
 *   { id, col, row, offsets }   `col` and `row` count tiles from the first point of the grid (east, south)
 *
 * `offsets` is the tile row by row from its north-west corner, in centimetres up (or down, negative), with commas; the
 * same value many times over is written once, "40x0,12,35,3x-20". What is missing at the end is 0.
 *
 * What stands on the ground at a fixed height holds it (`weights`): under landmarks, buildings placed by hand, squares,
 * bridges, gates and open water, one cell round them and along the edge of the map nothing moves, and the next cell only
 * half as much. Streets are not held: they lie on the ground and go with it.
 */
(function (Rome) {
  'use strict';

  const N = 16; // points along a side of a tile
  const MOST = 60; // m: the furthest the ground can be moved from where it was
  const HELD = new Set(['landmarks', 'bridges', 'footprints', 'waters', 'gates']); // kinds of world/occupancy.js
  const WALK = 3; // m between the places looked at along the edge of something that holds the ground
  const APART = 1.5; // cells: points further than this from a held one move freely; the ones between by halves

  class GroundShape {
    constructor(plan) {
      this.plan = plan;
      this.kind = 'groundshape';
      this.field = plan.terrain = Object.assign({}, plan.terrain);
      this.base = this.field.heights; // as generated
      this.off = null; // m, by point; made with the first change
      this._weights = null;
      for (const r of plan.records(this.kind)) this._read(r);
    }

    /** The layer is about to hold something: from here on the heights are a copy of its own. */
    _open() {
      if (this.off) return;
      this.off = new Float32Array(this.base.length);
      this.field.heights = Float64Array.from(this.base);
    }

    key(i) { return Math.floor((i % this.field.cols) / N) + ',' + Math.floor(Math.floor(i / this.field.cols) / N); }

    /** Runs `fn(index, place)` over the points of tile `key`; `place` counts from 0 in the order of the record. */
    _each(key, fn) {
      const [col, row] = key.split(',').map(Number), { cols, rows } = this.field;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const c = col * N + i, r = row * N + j;
        if (c >= 0 && r >= 0 && c < cols && r < rows) fn(r * cols + c, j * N + i);
      }
    }

    _put(i, v) {
      this.off[i] = v;
      this.field.heights[i] = this.base[i] + v;
    }

    _read(rec) {
      const values = GroundShape.parse(rec.offsets);
      this._open();
      this._each(rec.col + ',' + rec.row, (i, n) => { if (values[n]) this._put(i, values[n] / 100); }); // two records of one tile, after a merge: the later one lies over the first
    }

    /** The offsets of a record as numbers, cm. */
    static parse(text) {
      const out = [];
      for (const part of String(text || '').split(',')) {
        const m = /^(?:(\d+)x)?(-?\d+)$/.exec(part);
        if (m) for (let n = Math.min(N * N, Number(m[1] || 1)); n > 0; n--) out.push(Number(m[2]));
      }
      return out;
    }

    /** The offsets of a tile as a record has them, '' if nothing was moved in it. */
    text(key) {
      const values = new Array(N * N).fill(0);
      if (this.off) this._each(key, (i, n) => { values[n] = Math.round(this.off[i] * 100); });
      while (values.length && !values[values.length - 1]) values.pop();
      const out = [];
      for (let i = 0; i < values.length;) {
        let n = i + 1;
        while (n < values.length && values[n] === values[i]) n++;
        out.push((n - i > 1 ? n - i + 'x' : '') + values[i]);
        i = n;
      }
      return out.join(',');
    }

    /** Puts tiles as `state` has them: { key: offsets }. Returns the box they cover. */
    set(state) {
      this._open();
      for (const key of Object.keys(state)) {
        const values = GroundShape.parse(state[key]);
        this._each(key, (i, n) => this._put(i, (values[n] || 0) / 100));
      }
      return this.boxOf(Object.keys(state));
    }

    /** What the tiles cover, with the slopes to the points next to them: [x0, z0, x1, z1]. */
    boxOf(keys) {
      const f = this.field, box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const key of keys) {
        const [col, row] = key.split(',').map(Number);
        box[0] = Math.min(box[0], f.originX + (col * N - 1) * f.cellSize);
        box[1] = Math.min(box[1], f.originZ + (row * N - 1) * f.cellSize);
        box[2] = Math.max(box[2], f.originX + (col * N + N) * f.cellSize);
        box[3] = Math.max(box[3], f.originZ + (row * N + N) * f.cellSize);
      }
      return box;
    }

    /** Rounds the tiles to whole centimetres, as they are kept, and writes them into the plan's records. */
    store(keys) {
      const plan = this.plan;
      for (const key of keys) {
        const [col, row] = key.split(',').map(Number), offsets = this.text(key);
        this._each(key, (i) => this._put(i, Math.round(this.off[i] * 100) / 100));
        const [first, ...more] = plan.records(this.kind).filter((r) => r.col === col && r.row === row);
        for (const r of more) plan.removeRecord(this.kind, r.id);
        if (first && offsets) first.offsets = offsets;
        else if (first) plan.removeRecord(this.kind, first.id);
        else if (offsets) plan.addRecord(this.kind, { id: Rome.schema.nextId(this.kind, plan.records(this.kind)), col, row, offsets });
      }
    }

    // ---------------------------------------------------------------- what holds the ground

    /** Buildings, squares or water may have changed: what holds the ground is looked up again when it is next needed. */
    forget() { this._weights = null; }

    /** By point: how much of a change it takes, 0 to 1. */
    weights() {
      if (this._weights) return this._weights;
      const { originX: ox, originZ: oz, cellSize: s, cols, rows } = this.field;
      const held = new Uint8Array(cols * rows), w = new Float32Array(cols * rows).fill(1);
      const cell = (x, z) => { // the four points round a place
        const i = Math.floor((x - ox) / s), j = Math.floor((z - oz) / s);
        for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) if (a >= 0 && b >= 0 && a < cols && b < rows) held[b * cols + a] = 1;
      };
      for (const shape of Rome.occupancy.shapes(this.plan)) {
        if (!HELD.has(shape.kind)) continue;
        // Of the footprints only those of the plan that are built over: open ground, and what the game laid out itself, goes with the ground.
        if (shape.kind === 'footprints' && !(shape.cover && shape.record && this.plan.get('footprints', shape.record.id) === shape.record)) continue;
        const r = shape.rect, ring = shape.ring || [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        ring.forEach((p, k) => {
          const q = ring[(k + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / WALK));
          for (let t = 0; t < n; t++) cell(p[0] + ((q[0] - p[0]) * t) / n, p[1] + ((q[1] - p[1]) * t) / n);
          x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]);
        });
        for (let j = Math.max(0, Math.ceil((z0 - oz) / s)); j <= Math.min(rows - 1, (z1 - oz) / s); j++) {
          for (let i = Math.max(0, Math.ceil((x0 - ox) / s)); i <= Math.min(cols - 1, (x1 - ox) / s); i++) {
            if (!held[j * cols + i] && Rome.geom.pointInRing(ox + i * s, oz + j * s, ring)) held[j * cols + i] = 1;
          }
        }
      }
      const b = this.plan.bounds; // the far ground past the edge of the map is made to fit it (world/beyond.js)
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = ox + i * s, z = oz + j * s;
        if (Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z) < s) held[j * cols + i] = 1;
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (!held[j * cols + i]) continue;
        for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
          if (i + u < 0 || j + v < 0 || i + u >= cols || j + v >= rows) continue;
          const at = (j + v) * cols + i + u;
          w[at] = Math.min(w[at], Math.max(Math.abs(u), Math.abs(v)) > APART ? 0.5 : 0);
        }
      }
      return (this._weights = w);
    }

    /** How freely the ground at a place moves, 0 to 1. */
    freeAt(x, z) {
      const f = this.field, i = Math.round((x - f.originX) / f.cellSize), j = Math.round((z - f.originZ) / f.cellSize);
      return i < 0 || j < 0 || i >= f.cols || j >= f.rows ? 0 : this.weights()[j * f.cols + i];
    }

    /** How far the ground at a place was moved, m. */
    movedAt(x, z) {
      const f = this.field;
      if (!this.off) return 0;
      const u = Math.min(Math.max((x - f.originX) / f.cellSize, 0), f.cols - 1.001), v = Math.min(Math.max((z - f.originZ) / f.cellSize, 0), f.rows - 1.001);
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = this.off, at = j * f.cols + i;
      return (o[at] * (1 - a) + o[at + 1] * a) * (1 - b) + (o[at + f.cols] * (1 - a) + o[at + f.cols + 1] * a) * b;
    }

    // ---------------------------------------------------------------- changing it

    /**
     * Moves every point of the box to what `to(x, z, height, index)` says, or leaves it (undefined). `before` is a Map
     * that keeps the offsets of each tile as they were before it was first touched. Returns the box that changed, or null.
     */
    change(box, to, before) {
      this._open();
      const { originX: ox, originZ: oz, cellSize: s, cols, rows } = this.field, h = this.field.heights, w = this.weights();
      const i0 = Math.max(0, Math.ceil((box[0] - ox) / s)), i1 = Math.min(cols - 1, Math.floor((box[2] - ox) / s));
      const j0 = Math.max(0, Math.ceil((box[1] - oz) / s)), j1 = Math.min(rows - 1, Math.floor((box[3] - oz) / s));
      const todo = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const at = j * cols + i, now = w[at] ? to(ox + i * s, oz + j * s, h[at], at) : undefined;
        if (now === undefined) continue;
        const off = Math.max(-MOST, Math.min(MOST, this.off[at] + (now - h[at]) * w[at]));
        if (Math.abs(off - this.off[at]) > 1e-5) todo.push([at, off]);
      }
      if (!todo.length) return null;
      for (const [at] of todo) { const key = this.key(at); if (!before.has(key)) before.set(key, this.text(key)); }
      for (const [at, off] of todo) this._put(at, off);
      return [ox + (i0 - 1) * s, oz + (j0 - 1) * s, ox + (i1 + 1) * s, oz + (j1 + 1) * s];
    }

    /**
     * One touch of a round brush: `tool` 'raise' or 'lower' by `by` metres in the middle, or a part `by` (0 to 1) of the
     * way to flat ('flatten', at height `level`), even ('smooth') or as it was generated ('restore').
     */
    dab(x, z, radius, tool, by, level, before) {
      const { cols, rows } = this.field, h = this.field.heights;
      return this.change([x - radius, z - radius, x + radius, z + radius], (px, pz, y, at) => {
        const d = Math.hypot(px - x, pz - z) / radius;
        if (d >= 1) return undefined;
        const k = (1 - d * d) * (1 - d * d); // soft towards the rim
        if (tool === 'raise') return y + by * k;
        if (tool === 'lower') return y - by * k;
        const part = Math.min(1, by * Math.min(1, k * 2)); // these work evenly over most of the brush
        if (tool === 'flatten') return y + (level - y) * part;
        if (tool === 'restore') return y - this.off[at] * part;
        const i = at % cols, j = Math.floor(at / cols);
        let sum = 0, n = 0;
        for (let v = Math.max(0, j - 1); v <= Math.min(rows - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(cols - 1, i + 1); u++) { sum += h[v * cols + u]; n++; }
        return y + (sum / n - y) * part;
      }, before);
    }

    /**
     * An even slope from `a` to `b` ([x, z]), as wide as `half` to either side, from the height at the one to that at the
     * other; beside it and past its ends the ground runs back to what it was within `soft` metres.
     */
    slope(a, b, half, ya, yb, soft, before) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], reach = half + soft;
      const box = [Math.min(a[0], b[0]) - reach, Math.min(a[1], b[1]) - reach, Math.max(a[0], b[0]) + reach, Math.max(a[1], b[1]) + reach];
      return this.change(box, (x, z, y) => {
        const t = (x - a[0]) * u[0] + (z - a[1]) * u[1], side = Math.abs((z - a[1]) * u[0] - (x - a[0]) * u[1]);
        const out = Math.max(0, side - half, -t, t - l) / soft;
        if (out >= 1) return undefined;
        return y + (ya + (yb - ya) * Math.max(0, Math.min(1, t / l)) - y) * (1 - out * out * (3 - 2 * out));
      }, before);
    }
  }

  GroundShape.TILE = N;
  Rome.GroundShape = GroundShape;
})(window.Rome);
