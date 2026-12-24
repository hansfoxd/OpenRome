/**
 * Derived sources: things the game draws that have no record of their own, worked out from the plan
 * records and the ground (water infrastructure, in world/waterworks.js). A source is registered by name
 * with `index(plan, ground)` -> { pieces, cover, standins } and `draw(mb, piece, terrain, surf, grade)`.
 *
 *   piece     { id, col, row, record: { id }, items, sig }: what one chunk draws of one object; `source`
 *             is added when the plan files it. `sig` changes whenever the piece's geometry does.
 *   cover     convex polygons [[x, z], ...] the ground is cut under (may be empty)
 *   standins  Map id -> { id, title, category, description, grade } so the crosshair can name a piece
 *
 * CityPlan files the pieces into `chunk.derived` after `useGround`, again after every street or building
 * edit, and reports the chunks that changed; massing draws them; the crosshair reads `plan.get(source, id)`.
 * A source whose pieces take more than a millisecond or two to draw can give `drawSteps` as well, a generator that does what
 * `draw` does and yields now and then: massing takes its steps over several frames while the city streams in.
 * `shapes` in what `index` returns: occupancy entries ({ kind: name, record: null, ring, cover: false }) that
 * `Rome.occupancy.shapes` lists for sources indexed after it (yards, K28), so those keep off them.
 * `phase` on the module: 'early' (default) sources are indexed before the street-edge fill, so the fill may
 * read them (the density regions); 'late' ones after it, so they may read `plan.fill` (its floors) and keep off it.
 * Within a phase they are indexed in the order they register, which is the order of the scripts, unless a source names one
 * that has to come after it: `register(name, mod, 'farms')` puts it in front of `farms`.
 * With a map limit (`plan.limit`) CityPlan drops the pieces outside it. A source whose work is heavy should also skip what
 * lies outside before working it out (`plan.built`, `plan.builtBox`, `plan.builtRecord`), but read all records round it, so
 * that what is inside comes out the same as in the whole city.
 * A new source is one file and one `<script>` line: no CityPlan, massing or schema change.
 * The street-edge fill (world/edgefill.js) predates this and has its own hooks; it can register here
 * instead, which removes `chunk.fillers`, `_indexFill` and `_refill`'s fill half.
 */
(function (Rome) {
  'use strict';

  const sources = new Map();

  // ---------------------------------------------------------------- packing
  // A source's pieces hold thousands of loose triangles ({ v: [a, b, c], n, k }), each several small arrays: the 2 million of
  // `surrounds` and `farms` would take some 1.5 GB. `Items` keeps them in typed arrays, 53 bytes each, and `pack` makes
  // `piece.items` a getter that builds the objects again when a chunk is drawn, so only the chunks being drawn ever hold
  // them. Other items (models, ...) stay as they are, in their order. A source with many triangles writes them into an
  // `Items` from the start (`tri`); the pieces of the others are packed when CityPlan files them.
  const TRI_KEYS = { v: 1, n: 1, k: 1, owner: 1, solid: 1, small: 1 };
  const HAS_K = 1, HAS_OWNER = 2, HAS_SOLID = 4, SOLID = 8, SMALL = 16;
  const isVec = (a) => Array.isArray(a) && a.length === 3 && typeof a[0] === 'number' && typeof a[1] === 'number' && typeof a[2] === 'number';
  const isTri = (it) => {
    if (!it || !Array.isArray(it.v) || it.v.length !== 3 || !isVec(it.v[0]) || !isVec(it.v[1]) || !isVec(it.v[2]) || !isVec(it.n)) return false;
    if (it.k !== undefined && typeof it.k !== 'string') return false;
    if (it.owner !== undefined && typeof it.owner !== 'string') return false;
    if (it.solid !== undefined && typeof it.solid !== 'boolean') return false;
    if (it.small !== undefined && it.small !== true) return false;
    for (const key in it) if (!TRI_KEYS[key]) return false;
    return true;
  };

  /** The items of a piece, its triangles in typed arrays. It is written to, then sealed, then read with `list`. */
  class Items {
    constructor() {
      this.length = 0;
      this.tris = 0;
      this._f = new Float32Array(12 * 32); // three corners and the normal
      this._flags = new Uint8Array(32);
      this._str = new Uint16Array(2 * 32); // the surface and the owner, as places in `_words`
      this._words = [];
      this._others = []; // what is no triangle
      this._where = []; // and the place of each in the list
    }

    _word(w) {
      const l = this._words;
      for (let i = l.length - 1; i >= 0; i--) if (l[i] === w) return i; // a handful in a piece
      return l.push(w) - 1;
    }

    /** Adds the triangle a, b, c with normal n; `k` its surface key, `owner`, `solid` and `small` (true or not given) as an item has them. */
    tri(a, b, c, n, k, owner, solid, small) {
      const t = this.tris++, o = t * 12;
      this.length++;
      if (o === this._f.length) {
        const grow = (l) => { const m = new l.constructor(l.length * 2); m.set(l); return m; };
        this._f = grow(this._f); this._flags = grow(this._flags); this._str = grow(this._str);
      }
      const f = this._f;
      f[o] = a[0]; f[o + 1] = a[1]; f[o + 2] = a[2];
      f[o + 3] = b[0]; f[o + 4] = b[1]; f[o + 5] = b[2];
      f[o + 6] = c[0]; f[o + 7] = c[1]; f[o + 8] = c[2];
      f[o + 9] = n[0]; f[o + 10] = n[1]; f[o + 11] = n[2];
      this._flags[t] = (k !== undefined ? HAS_K : 0) | (owner !== undefined ? HAS_OWNER : 0) | (solid !== undefined ? HAS_SOLID : 0) | (solid ? SOLID : 0) | (small ? SMALL : 0);
      if (k !== undefined) this._str[t * 2] = this._word(k);
      if (owner !== undefined) this._str[t * 2 + 1] = this._word(owner);
    }

    push(it) {
      if (isTri(it)) { this.tri(it.v[0], it.v[1], it.v[2], it.n, it.k, it.owner, it.solid, it.small); return; }
      this._where.push(this.length++);
      this._others.push(it);
    }

    /** Lets go of the room that was left for more. */
    seal() {
      const n = this.tris;
      this._f = this._f.slice(0, n * 12); this._flags = this._flags.slice(0, n); this._str = this._str.slice(0, n * 2);
    }

    /** The items as objects, made anew each time. */
    list() {
      const out = new Array(this.length), f = this._f, words = this._words;
      for (let i = 0, t = 0, o = 0, w = 0; i < out.length; i++) {
        if (this._where[w] === i) { out[i] = this._others[w++]; continue; }
        const fl = this._flags[t];
        const it = { v: [[f[o], f[o + 1], f[o + 2]], [f[o + 3], f[o + 4], f[o + 5]], [f[o + 6], f[o + 7], f[o + 8]]], n: [f[o + 9], f[o + 10], f[o + 11]] };
        if (fl & HAS_K) it.k = words[this._str[t * 2]];
        if (fl & HAS_OWNER) it.owner = words[this._str[t * 2 + 1]];
        if (fl & HAS_SOLID) it.solid = !!(fl & SOLID);
        if (fl & SMALL) it.small = true;
        out[i] = it;
        t++; o += 12;
      }
      return out;
    }
  }

  function pack(piece) {
    const own = Object.getOwnPropertyDescriptor(piece, 'items');
    if (!own || own.get) return; // made when a chunk is drawn: reading it here would draw it all at the start (the farms)
    let items = own.value;
    if (!items) return;
    if (!(items instanceof Items)) {
      let tris = 0;
      if (items.length >= 16) for (const it of items) if (isTri(it)) tris++;
      if (tris < 16) return;
      const all = new Items();
      for (const it of items) all.push(it);
      items = all;
    }
    items.seal();
    Object.defineProperty(piece, 'items', {
      configurable: true,
      enumerable: true,
      get() { return items.list(); },
      set(v) { Object.defineProperty(piece, 'items', { value: v, writable: true, configurable: true, enumerable: true }); },
    });
    piece.count = items.length;
    piece.loose = items._others; // what is no triangle, for those that look for a thing without having all the triangles made
  }

  // The sources that make the generated neighbourhoods (blocks, yards, farms, the cart yards). With `plan.monumentsOnly` set (game.js, from the
  // settings or ?monuments) CityPlan does not index them, nor the street-edge fill, so the city keeps its monuments, streets,
  // water and walls and saves their load time and memory.
  const neighbourhood = new Set(['blocks', 'yards', 'farms', 'cartyards']);

  Rome.derived = {
    neighbourhood,
    Items,
    pack,
    sources,
    /** Adds a source; with `before`, in front of that one if it is already there. */
    register(name, mod, before) {
      const later = [];
      if (before && sources.has(before)) {
        let past = false;
        for (const e of sources) { past = past || e[0] === before; if (past && e[0] !== name) later.push(e); }
        for (const [k] of later) sources.delete(k);
      }
      sources.set(name, mod);
      for (const [k, m] of later) sources.set(k, m);
    },
    has(name) { return sources.has(name); },
    get(name) { return sources.get(name); },
  };
})(window.Rome);
