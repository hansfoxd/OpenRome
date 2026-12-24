/**
 * GroundPaint: the ground painted by hand (the Ground tab of the editor, ecs/systems/paintedit.js), one type per
 * square metre. Its records (`groundpaint` in plan/schema.js) are tiles of 64 by 64 m, one for each tile with paint
 * on it, so two people who paint in different places do not touch the same record:
 *
 *   { id, col, row, cells }   `col` and `row` count tiles from world 0,0 (east, south; negative to the west and north)
 *
 * `cells` is the tile row by row from its north-west corner, as runs: a count and the letter of a type from
 * `Rome.schema.GROUND_TYPES`, '.' for no paint ("130.5g59." ); what is missing at the end has no paint. A capital after
 * the letter says that the paint covers only a part of the square: A lacks 1/16 of it, O 15/16. Straight lines and areas
 * leave those along their edges, and the shader draws the edge straight through them; the brush paints whole squares.
 * In memory a cell is two bytes: the type, plus 256 for each sixteenth that is missing.
 *
 * Paint is no geometry: it is drawn by the shader (render/textures.js `setPaint`) in place of the colour of what lies
 * there, natural ground or a floor the game made (street-edge fill, aprons, yards, quarters), so nothing lies on top of
 * anything and a chunk costs the same with or without it. Streets, squares and buildings keep their own surface.
 * Only the plants know of it: none grow on paving or soil that was painted (`bareAt`: world/vegetation.js when the city is
 * laid out, world/massing.js `unpaved` for what is painted after that).
 *
 * The same tiles hold what a person cleared away (`clearings`, types in `Rome.schema.CLEAR_TYPES`): `new GroundPaint(plan,
 * 'clearings', Rome.schema.CLEAR_TYPES)`, which has no picture.
 *
 * `atlas` is what the shader reads: a picture of two bytes per square metre (the type, and the sixteenths that are
 * missing), 1024 wide. Its first 64 rows are the index: for tile (i, j) of the map the first bytes of the texels (2i, j)
 * and (2i + 1, j) hold the low and high byte of the tile's slot, 0 for none; the high byte has 128 added if the tile or
 * one next to it has a slot. The slots follow, 16 to a row of 64.
 *
 * Under the paint lies the ground the game lays out by itself, in the same types (world/groundcover.js).
 */
(function (Rome) {
  'use strict';

  const N = 64; // m: side of a tile
  const WIDTH = 1024, ACROSS = WIDTH / N;
  const FULL = 16; // sixteenths of a square
  const SUB = [0.125, 0.375, 0.625, 0.875]; // where a square on an edge is looked at, each way
  const missing = (letter) => (letter ? letter.charCodeAt(0) - 64 : 0);
  const STEP = 4; // rows of slots the picture grows by

  class GroundPaint {
    /** `kind` and `types`: another layer than the painted ground, with no picture. */
    constructor(plan, kind, types) {
      this.plan = plan;
      this.kind = kind || 'groundpaint';
      const b = plan.bounds;
      this.col0 = Math.floor(b.minX / N);
      this.row0 = Math.floor(b.minZ / N);
      this.cols = Math.ceil(b.maxX / N) - this.col0;
      this.rows = Math.ceil(b.maxZ / N) - this.row0;
      if (this.cols * 2 > WIDTH || this.rows > N) throw new Error('The map is too large for the painted ground');
      this.tiles = new Map(); // 'col,row' -> { col, row, slot, cells, rev }
      this.rev = 0; // counts the changes, and so does that of each tile
      this.atlas = kind ? null : { data: new Uint8Array(2 * WIDTH * N), width: WIDTH, height: N, x0: this.col0 * N, z0: this.row0 * N, cols: this.cols, rows: this.rows };
      this.onChange = null; // (grown): the picture changed, or was replaced by a larger one
      this.types = types || Rome.schema.GROUND_TYPES;
      this.byCode = new Map(this.types.map((t, i) => [t.code, i + 1]));
      for (const r of plan.records(this.kind)) this._read(r);
    }

    key(x, z) { return Math.floor(x / N) + ',' + Math.floor(z / N); }

    /** The type at a point: its number in GROUND_TYPES from 1, or 0, also where it covers less than half of the square. */
    at(x, z) {
      const t = this.tiles.get(this.key(x, z)), c = t ? t.cells[(Math.floor(z) - t.row * N) * N + Math.floor(x) - t.col * N] : 0;
      return c >> 8 > FULL / 2 ? 0 : c & 255;
    }

    /** Whether any tile with something on it meets the box. */
    touches(x0, z0, x1, z1) {
      if (!this.tiles.size) return false;
      for (let i = Math.floor(x0 / N); i <= Math.floor(x1 / N); i++) {
        for (let j = Math.floor(z0 / N); j <= Math.floor(z1 / N); j++) if (this.tiles.has(i + ',' + j)) return true;
      }
      return false;
    }

    /** Paving, or ploughed soil, painted there: nothing grows on it (world/vegetation.js). */
    bareAt(x, z) {
      const v = this.at(x, z);
      return v > 0 && !!this.types[v - 1].bare;
    }

    /** The tile that holds a key, made if `make` and it lies on the map. */
    _tile(key, make) {
      let t = this.tiles.get(key);
      if (t || !make) return t;
      const [col, row] = key.split(',').map(Number), i = col - this.col0, j = row - this.row0;
      if (!(i >= 0 && j >= 0 && i < this.cols && j < this.rows)) return undefined;
      t = { col, row, slot: this.tiles.size + 1, cells: new Uint16Array(N * N), rev: 0 };
      this.tiles.set(key, t);
      const a = this.atlas;
      if (!a) return t;
      const need = N * (2 + Math.floor(t.slot / ACROSS));
      if (need > a.height) {
        const data = new Uint8Array(2 * WIDTH * (a.height + STEP * N));
        data.set(a.data);
        a.data = data;
        a.height += STEP * N;
        this._grown = true;
      }
      a.data[2 * (j * WIDTH + 2 * i)] = t.slot & 255;
      a.data[2 * (j * WIDTH + 2 * i + 1)] |= t.slot >> 8;
      for (let v = Math.max(0, j - 1); v <= Math.min(this.rows - 1, j + 1); v++) {
        for (let u = Math.max(0, i - 1); u <= Math.min(this.cols - 1, i + 1); u++) a.data[2 * (v * WIDTH + 2 * u + 1)] |= 128;
      }
      return t;
    }

    _show(t) {
      t.rev++;
      this.rev++;
      if (!this.atlas) return;
      const x = (t.slot % ACROSS) * N, y = N + Math.floor(t.slot / ACROSS) * N;
      const d = this.atlas.data, c = t.cells;
      for (let r = 0; r < N; r++) {
        for (let i = 0, at = 2 * ((y + r) * WIDTH + x), from = r * N; i < N; i++, at += 2) { d[at] = c[from + i] & 255; d[at + 1] = c[from + i] >> 8; }
      }
    }

    _tell() {
      const grown = !!this._grown;
      this._grown = false;
      if (this.onChange) this.onChange(grown);
    }

    /** Puts the runs of `text` into tile `t`; `over`: cells without paint leave what is there. */
    _put(t, text, over) {
      if (!over) t.cells.fill(0);
      let at = 0;
      for (const [, n, code, part] of text.matchAll(/(\d+)([a-z.])([A-O]?)/g)) {
        const end = Math.min(N * N, at + parseInt(n, 10)), v = this.byCode.get(code) || 0;
        if (v) t.cells.fill(v + 256 * missing(part), at, end);
        at = end;
      }
      this._show(t);
    }

    _read(rec) {
      const t = this._tile(rec.col + ',' + rec.row, true);
      if (t) this._put(t, String(rec.cells || ''), true); // two records of one tile, after a merge: the later one lies over the first
    }

    /** The runs of a tile, '' if there is no paint on it. */
    text(key) {
      const t = this.tiles.get(key);
      let out = '';
      for (let i = 0; t && i < N * N;) {
        const v = t.cells[i];
        let n = i + 1;
        while (n < N * N && t.cells[n] === v) n++;
        if (v || n < N * N) out += (n - i) + (v ? this.types[(v & 255) - 1].code + (v >> 8 ? String.fromCharCode(64 + (v >> 8)) : '') : '.');
        i = n;
      }
      return out;
    }

    /**
     * Paints type `v` (0 rubs out) within `radius` of (x, z). `before` is a Map that keeps the runs of each tile as they
     * were before it was first touched. Returns whether anything changed.
     */
    dab(x, z, radius, v, before) {
      const r = Math.max(radius, 0.5);
      return this._cover(x - r, z - r, x + r, z + r, (i, j) => Math.hypot(i - x, j - z) <= r || (Math.floor(i) === Math.floor(x) && Math.floor(j) === Math.floor(z)), v, before);
    }

    /**
     * Paints what lies inside any of the outlines `rings`, with straight edges: a square that is only partly inside gets
     * that part. A layer without a picture takes a square if most of it is inside.
     */
    fill(rings, v, before) {
      const xs = rings.flatMap((r) => r.map((p) => p[0])), zs = rings.flatMap((r) => r.map((p) => p[1]));
      const inside = (x, z) => rings.some((r) => Rome.geom.pointInRing(x, z, r));
      return this._cover(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (x, z) => {
        let n = 0;
        for (const [i, j] of [[-0.49, -0.49], [0.49, -0.49], [-0.49, 0.49], [0.49, 0.49], [0, 0]]) if (inside(x + i, z + j)) n++;
        if (n === 0 || n === 5) return n > 0;
        n = 0;
        for (const j of SUB) for (const i of SUB) if (inside(x - 0.5 + i, z - 0.5 + j)) n++;
        return this.atlas ? n / FULL : n >= FULL / 2;
      }, v, before);
    }

    /** Type `v` on every square metre of the box, as far as `inside` says for its middle (x, z): true, false or a part of 1. */
    _cover(minX, minZ, maxX, maxZ, inside, v, before) {
      const b = this.plan.bounds;
      const x0 = Math.max(b.minX, Math.floor(minX)), x1 = Math.min(b.maxX - 1, Math.floor(maxX));
      const z0 = Math.max(b.minZ, Math.floor(minZ)), z1 = Math.min(b.maxZ - 1, Math.floor(maxZ));
      const touched = new Set();
      for (let j = z0; j <= z1; j++) {
        const row = Math.floor(j / N);
        let col = null, key = '', t;
        for (let i = x0; i <= x1; i++) {
          const part = Math.round(Number(inside(i + 0.5, j + 0.5)) * FULL); // sixteenths
          if (!part) continue;
          if (Math.floor(i / N) !== col) { col = Math.floor(i / N); key = col + ',' + row; t = this.tiles.get(key); }
          const at = (j - row * N) * N + i - col * N, old = t ? t.cells[at] : 0, had = old ? FULL - (old >> 8) : 0;
          // Paint of the same type is never made less by more of it; rubbing out leaves at most the part that is outside.
          const left = v ? ((old & 255) === v ? Math.max(had, part) : part) : Math.min(had, FULL - part);
          const now = left ? (v || old & 255) + 256 * (FULL - left) : 0;
          if (now === old) continue;
          if (!before.has(key)) before.set(key, this.text(key));
          t = t || this._tile(key, true);
          if (!t) continue;
          t.cells[at] = now;
          touched.add(t);
        }
      }
      for (const t of touched) this._show(t);
      if (touched.size) this._tell();
      return touched.size > 0;
    }

    /** Puts tiles as `state` has them: { key: runs }. */
    set(state) {
      for (const key of Object.keys(state)) {
        const t = this._tile(key, !!state[key]);
        if (t) this._put(t, state[key], false);
      }
      this._tell();
    }

    /** Writes tiles back into the plan's records. */
    store(keys) {
      const plan = this.plan;
      for (const key of keys) {
        const [col, row] = key.split(',').map(Number), cells = this.text(key);
        const [first, ...more] = plan.records(this.kind).filter((r) => r.col === col && r.row === row);
        for (const r of more) plan.removeRecord(this.kind, r.id);
        if (first && cells) first.cells = cells;
        else if (first) plan.removeRecord(this.kind, first.id);
        else if (cells) plan.addRecord(this.kind, { id: Rome.schema.nextId(this.kind, plan.records(this.kind)), col, row, cells });
      }
    }
  }

  GroundPaint.TILE = N;
  Rome.GroundPaint = GroundPaint;
})(window.Rome);
