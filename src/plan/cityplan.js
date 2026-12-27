/**
 * CityPlan: the plan data, indexed by chunk. It holds no three.js objects and
 * no entities. Factories read from it, and nothing else knows where a building
 * stands.
 */
(function (Rome) {
  'use strict';

  const { KIND_NAMES } = Rome.schema;
  const GATEWAY = 9; // m before and behind a gate that its way through is kept clear for people

  class CityPlan {
    /**
     * @param data object keyed by data file name (see Rome.data.snapshot).
     * @param options which part of the city is built: `squares`, the keys of its squares (plan/mapgrid.js), or `limit`,
     *   how far from the origin (the Forum Romanum) it reaches, in metres each way; 0 or neither for all of it. The
     *   records are kept whole either way (`records` gives them all), so editing and saving never lose what lies
     *   outside; what is limited is the chunks and what is worked out for them (`built`, `builtBox`, `builtRecord`):
     *     limit     0 for the whole city, else the metres, or 'own' for chosen squares
     *     squares   the keys of the squares that are built
     *     area      the rectangle round them, which can hold squares that are not built; `bounds` stays the whole map
     *     walkable  where the player can go: a chunk inside what is built, so that its ragged edge is never at their feet
     */
    constructor(data, options) {
      this.config = data.config;
      this.terrain = data.terrain || null;
      this.chunkSize = this.config.chunkSize;
      this.bounds = this.config.bounds;
      this.cols = Math.ceil((this.bounds.maxX - this.bounds.minX) / this.chunkSize);
      this.rows = Math.ceil((this.bounds.maxZ - this.bounds.minZ) / this.chunkSize);
      this._limitTo(options || {});

      this._records = {};
      this._byId = {};
      for (const kind of KIND_NAMES) {
        const list = data[kind] || [];
        this._records[kind] = list;
        const map = (this._byId[kind] = new Map());
        for (const r of list) map.set(r.id, r);
      }

      /** key -> { col, row, footprints: [], streetParts: [], junctions: [], landmarks: [], aqueductBays: [], wallParts: [], gates: [] } */
      this.chunks = new Map();
      /** What is painted on the ground by hand (plan/groundpaint.js). */
      this.paint = Rome.GroundPaint ? new Rome.GroundPaint(this) : null;
      /** Where trees, props or houses the game made are cleared away by hand (the same file). */
      this.cleared = Rome.GroundPaint ? new Rome.GroundPaint(this, 'clearings', Rome.schema.CLEAR_TYPES) : null;
      /** Where the ground was raised or lowered by hand (plan/groundshape.js); `terrain` has the heights with it. */
      this.shaped = Rome.GroundShape && this.terrain ? new Rome.GroundShape(this) : null;
      /** Which props go with which objects (plan/ties.js). */
      this.ties = Rome.Ties ? new Rome.Ties(this) : null;
      this._index();
    }

    _limitTo(options) {
      const b = this.bounds, g = (this._grid = Rome.mapGrid.grid(this.config));
      const all = Rome.mapGrid.within(this.config, 0), own = Rome.mapGrid.valid(this.config, options.squares);
      this.area = b;
      const keys = own.length ? own : Rome.mapGrid.within(this.config, options.limit || 0);
      this.squares = keys;
      this.limit = keys.length === all.length ? 0 : own.length ? 'own' : options.limit;
      if (!this.limit) return;
      this._squares = new Uint8Array(g.cols * g.rows);
      let i0 = g.cols, i1 = 0, j0 = g.rows, j1 = 0;
      for (const key of keys) {
        const [i, j] = key.split(',').map(Number);
        this._squares[j * g.cols + i] = 1;
        i0 = Math.min(i0, i); i1 = Math.max(i1, i + 1); j0 = Math.min(j0, j); j1 = Math.max(j1, j + 1);
      }
      this.area = { minX: b.minX + i0 * g.size, maxX: Math.min(b.maxX, b.minX + i1 * g.size), minZ: b.minZ + j0 * g.size, maxZ: Math.min(b.maxZ, b.minZ + j1 * g.size) };
      // the chunks whose neighbours are all built, or off the map
      const N = Rome.mapGrid.SIDE, off = (c, r) => c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this._square(Math.floor(c / N), Math.floor(r / N));
      this._walk = new Uint8Array(this.cols * this.rows);
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          let free = 1;
          for (let k = 0; k < 9 && free; k++) if (off(c + (k % 3) - 1, r + Math.floor(k / 3) - 1)) free = 0;
          this._walk[r * this.cols + c] = free;
        }
      }
    }

    /** Is square (i, j) built? */
    _square(i, j) {
      const g = this._grid;
      return i >= 0 && j >= 0 && i < g.cols && j < g.rows && (!this.limit || this._squares[j * g.cols + i] === 1);
    }

    /** Is (x, z), or anything within `m` metres of it, in the part of the city that is built? Always true without a limit. */
    built(x, z, m) {
      if (!this.limit && !this._skip) return true;
      if (m) return this._builtIn(x - m, z - m, x + m, z + m);
      const g = this._grid;
      if (this._skip && this._skip[this.chunkRow(z) * this.cols + this.chunkCol(x)]) return false;
      return this._square(Math.floor((x - g.minX) / g.size), Math.floor((z - g.minZ) / g.size));
    }

    /** The same for a box [x0, z0, x1, z1]: does any of it lie there? */
    builtBox(box, m) {
      const k = m || 0;
      return (!this.limit && !this._skip) || this._builtIn(box[0] - k, box[1] - k, box[2] + k, box[3] + k);
    }

    _builtIn(x0, z0, x1, z1) {
      if (this._skip) {
        for (let r = this.chunkRow(z0); r <= this.chunkRow(z1); r++) for (let c = this.chunkCol(x0); c <= this.chunkCol(x1); c++) if (c >= 0 && r >= 0 && c < this.cols && r < this.rows && this._builtChunk(c, r)) return true;
        return false;
      }
      const g = this._grid, i1 = Math.min(g.cols - 1, Math.floor((x1 - g.minX) / g.size)), j1 = Math.min(g.rows - 1, Math.floor((z1 - g.minZ) / g.size));
      for (let j = Math.max(0, Math.floor((z0 - g.minZ) / g.size)); j <= j1; j++) {
        for (let i = Math.max(0, Math.floor((x0 - g.minX) / g.size)); i <= i1; i++) if (this._squares[j * g.cols + i]) return true;
      }
      return false;
    }

    /** Can the player be at (x, z), and `m` metres (less than a chunk) round it? */
    walkable(x, z, m) {
      const b = this.bounds, k = m || 0;
      if (!(x >= b.minX + k && x <= b.maxX - k && z >= b.minZ + k && z <= b.maxZ - k)) return false;
      if (!this.limit) return true;
      const at = (px, pz) => this._walk[Math.min(this.rows - 1, this.chunkRow(pz)) * this.cols + Math.min(this.cols - 1, this.chunkCol(px))] === 1;
      return k ? at(x - k, z - k) && at(x + k, z - k) && at(x - k, z + k) && at(x + k, z + k) : at(x, z);
    }

    /** Moves `p` ({ x, z }) to the nearest place where the player can be, `m` metres inside, if it is not one. */
    hold(p, m) {
      const b = this.bounds, k = m || 0, s = this.chunkSize;
      if (this.walkable(p.x, p.z, k)) return;
      const to = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      let best = Infinity, x = to(p.x, b.minX + k, b.maxX - k), z = to(p.z, b.minZ + k, b.maxZ - k);
      if (this.limit) {
        const px = p.x, pz = p.z, e = Math.max(k, 1e-3);
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (!this._walk[r * this.cols + c]) continue;
            const qx = to(px, b.minX + c * s + k, b.minX + (c + 1) * s - e), qz = to(pz, b.minZ + r * s + k, b.minZ + (r + 1) * s - e);
            const d = (qx - px) * (qx - px) + (qz - pz) * (qz - pz);
            if (d < best) { best = d; x = qx; z = qz; }
          }
        }
      }
      p.x = x;
      p.z = z;
    }

    /** The same for a landmark or footprint record. One that reaches into the area is drawn whole. */
    builtRecord(rec, m) {
      if (!this.limit && !this._skip) return true;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      const add = (a, b, c, d) => { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, c); z1 = Math.max(z1, d); };
      if (Array.isArray(rec.polygon)) for (const p of rec.polygon) add(p[0], p[1], p[0], p[1]);
      else {
        const [x, z] = rec.position, r = Rome.foundations ? Rome.foundations.reach(rec) : 0;
        if (this.builtBox([x, z, x, z], m)) return true;
        if (!this.builtBox([x - r, z - r, x + r, z + r], m)) return false;
        add(x, z, x, z);
        if (Rome.foundations) for (const r of Rome.foundations.cover(rec)) add(r[0], r[1], r[2], r[3]);
      }
      return this.builtBox([x0, z0, x1, z1], m);
    }

    records(kind) {
      return this._records[kind];
    }

    get(kind, id) {
      const map = this._byId[kind];
      const rec = map && map.get(id);
      if (!rec && this.derivedSources && this.derivedSources[kind]) return this.derivedSources[kind].standins.get(id);
      if (!rec && kind === 'fills' && this.fill) return this.fill.standins.get(id);
      return rec;
    }

    /**
     * Gives the plan the ground (world/terrain.js), which the street-edge fill needs for its levels,
     * and works the fill out. Call once, before the terrain builds its cover.
     */
    useGround(ground) {
      this._stand(ground);
      this._indexAll();
    }

    /** `useGround` in steps, for the loading screen: run the iterator to the end; it yields a label before each step. */
    *useGroundSteps(ground) {
      this._stand(ground);
      yield* this._indexAllSteps();
    }

    /** The ground is there: props that belong to an object go where that is now, before anything makes room for them. */
    _stand(ground) {
      this.ground = ground;
      if (!this.ties) return;
      this.ties.ground = ground;
      this.ties.settle();
    }

    /**
     * Derived sources of phase 'early' (the default: lookups such as the density regions, which the fill
     * reads), then the street-edge fill, then those of phase 'late' (which read `plan.fill`, for example to
     * keep off its floors), then the signatures that later edits are compared with.
     */
    _indexAll() {
      for (const _ of this._indexAllSteps()) { /* run to the end */ }
    }

    *_indexAllSteps() {
      yield* this._derivedSteps('early');
      yield 'fill';
      this._indexFill();
      yield* this._derivedSteps('late');
      this._storeDerivedSigs();
      this._storeFillSigs();
    }

    /** Derived sources (plan/derived.js): their pieces go to the chunk that holds them, in `chunk.derived`. */
    _indexDerived(phase) {
      for (const _ of this._derivedSteps(phase)) { /* run to the end */ }
    }

    /** Yields the source's name before indexing each derived source. */
    *_derivedSteps(phase) {
      if (phase === 'early') {
        for (const c of this.chunks.values()) c.derived = [];
        this.derivedSources = {};
      }
      if (!this.ground || !Rome.derived) return;
      for (const [name, mod] of Rome.derived.sources) {
        if ((mod.phase || 'early') !== phase) continue;
        if (this.monumentsOnly && Rome.derived.neighbourhood.has(name)) continue; // the generated quarters are off (settings)
        if (this.config.derived && !this.config.derived.includes(name)) continue; // a plan may ask for some of it only
        yield name;
        const found = this._indexed(name, () => mod.index(this, this.ground));
        this.derivedSources[name] = found;
        for (const p of found.pieces) {
          p.source = name;
          Rome.derived.pack(p);
          this._chunk(p.col, p.row, true).derived.push(p);
        }
      }
    }

    /**
     * What a source found, without the pieces in chunks that are not built. In the chunks of a saved district (plan/districts.js)
     * it finds nothing, as if those were not built either, and what was saved is put in.
     */
    _indexed(name, index) {
      const fixed = Rome.districts ? Rome.districts.between(this, name) : null;
      this._skip = fixed && fixed.skip;
      const found = index();
      this._skip = null;
      this._onlyBuilt(found);
      if (fixed) fixed.join(name, found);
      return found;
    }

    /** Lets go of the pieces in chunks that are not built. */
    _onlyBuilt(found) {
      if (this.limit) found.pieces = found.pieces.filter((p) => this._builtChunk(p.col, p.row));
    }

    _derivedSignature(c) {
      return (c.derived || []).map((p) => p.id + ' ' + (p.count || p.items.length) + ' ' + p.sig).join('|');
    }

    _storeDerivedSigs() {
      this._derivedSigs = new Map();
      for (const c of this.chunks.values()) this._derivedSigs.set(c.key, this._derivedSignature(c));
    }

    /**
     * Street-edge fill (world/edgefill.js): the strips between streets and what stands beside them,
     * worked out again from the streets and buildings. Each piece goes to the chunk that holds it.
     */
    _indexFill() {
      for (const c of this.chunks.values()) c.fillers = [];
      this.fill = null;
      if (!this.ground || !Rome.edgefill || !Rome.edgefill.index || this.monumentsOnly || (this.config.derived && !this.config.derived.includes('fill'))) return;
      this.fill = this._indexed('fill', () => Rome.edgefill.index(this, this.ground));
      for (const p of this.fill.pieces) this._chunk(p.col, p.row, true).fillers.push(p);
    }

    _fillSignature(c) {
      return (c.fillers || []).map((p) => p.id + ' ' + (p.count || p.items.length) + ' ' + p.sig).join('|');
    }

    _storeFillSigs() {
      this._fillSigs = new Map();
      for (const c of this.chunks.values()) this._fillSigs.set(c.key, this._fillSignature(c));
    }

    /** Works the fill out again after an edit; adds to `changed` the chunks whose fill is different. */
    /**
     * What a moved road or object returns: just the chunks it changed while `live`, or when the game holds the
     * derived features back (`deferDerived`, set by main.js: working them out again takes as long as loading the
     * game). Then they are out of date (`derivedStale`) until the page is reloaded from the saved files.
     */
    _settle(changed, live) {
      if (live) return changed;
      if (this.deferDerived) { this.derivedStale = true; return changed; }
      return this._refill(changed);
    }

    _refill(changed) {
      if (!this.ground) return changed;
      const was = this._derivedSigs || new Map();
      const before = this._fillSigs || new Map();
      this._indexDerived('early');
      this._indexFill();
      this._indexDerived('late');
      for (const c of this.chunks.values()) {
        if (((was.get(c.key) || '') !== this._derivedSignature(c) || (before.get(c.key) || '') !== this._fillSignature(c)) && !changed.includes(c.key)) changed.push(c.key);
      }
      this._storeDerivedSigs();
      this._storeFillSigs();
      return changed;
    }

    chunkCol(x) {
      return Math.floor((x - this.bounds.minX) / this.chunkSize);
    }

    chunkRow(z) {
      return Math.floor((z - this.bounds.minZ) / this.chunkSize);
    }

    chunkCentre(col, row) {
      return [
        this.bounds.minX + (col + 0.5) * this.chunkSize,
        this.bounds.minZ + (row + 0.5) * this.chunkSize,
      ];
    }

    chunkAt(x, z) {
      return this._chunk(this.chunkCol(x), this.chunkRow(z), false);
    }

    _builtChunk(col, row) {
      const c = this.chunkCentre(col, row);
      return this.built(c[0], c[1]);
    }

    /**
     * The chunk (col, row), made if `create`. Outside the area that is built it is a loose one that nobody keeps, so what
     * is filed there is dropped, unless `reaches`: what is filed reaches into the area.
     */
    _chunk(col, row, create, reaches) {
      const key = col + ',' + row;
      if (create && this.limit && !reaches && !this._builtChunk(col, row)) return this._blank(key, col, row);
      let c = this.chunks.get(key);
      if (!c && create) {
        c = this._blank(key, col, row);
        this.chunks.set(key, c);
      }
      return c;
    }

    _blank(key, col, row) {
      return { key, col, row, footprints: [], streetParts: [], junctions: [], landmarks: [], aqueductBays: [], wallParts: [], gates: [], fillers: [], derived: [] };
    }

    _index() {
      const isPoint = Rome.schema.isPoint;

      this._indexObjects();
      this._storeObjectSigs();

      this._indexStreets();
      this._indexAqueducts();
      this._indexWalls();
      this._roadsWere = this._roadSignatures(); // what `reindexStreets` compares with
    }

    /** Footprints and landmarks, each in the chunk that holds its centre. */
    _indexObjects() {
      const isPoint = Rome.schema.isPoint;
      // A footprint belongs to the chunk that holds its centroid.
      for (const r of this._records.footprints) {
        if (!Array.isArray(r.polygon) || r.polygon.length < 3 || !r.polygon.every(isPoint)) continue;
        const c = Rome.geom.centroid(r.polygon);
        this._chunk(this.chunkCol(c[0]), this.chunkRow(c[1]), true, this.builtRecord(r)).footprints.push(r);
      }

      for (const r of this._records.landmarks) {
        if (!isPoint(r.position)) continue;
        this._chunk(this.chunkCol(r.position[0]), this.chunkRow(r.position[1]), true, this.builtRecord(r)).landmarks.push(r);
      }
    }

    _objectSignature(c) {
      const r = (v) => Math.round(v * 100);
      return c.footprints.map((f) => f.id + ' ' + f.polygon.map((p) => r(p[0]) + ',' + r(p[1])).join(' '))
        .concat(c.landmarks.map((l) => l.id + ' ' + r(l.position[0]) + ',' + r(l.position[1]) + ' ' + (l.headingDeg || 0))).join('|');
    }

    /** Remembers what each chunk drew last, since the records are changed in place and cannot say. */
    _storeObjectSigs() {
      this._objectSigs = new Map();
      for (const c of this.chunks.values()) this._objectSigs.set(c.key, this._objectSignature(c));
    }

    /** Files footprints and landmarks into chunks again after one was moved. Returns the chunk keys that changed; `live` as for reindexStreets. */
    reindexObjects(live) {
      const before = this._objectSigs;
      for (const c of this.chunks.values()) {
        c.footprints = [];
        c.landmarks = [];
      }
      this._indexObjects();
      const changed = [];
      for (const c of this.chunks.values()) {
        if ((before.get(c.key) || '') !== this._objectSignature(c)) changed.push(c.key);
      }
      this._storeObjectSigs();
      return this._settle(changed, live);
    }

    /**
     * Streets become a network of edges and junctions (plan/roadnet.js). An edge is drawn in
     * pieces of about 32 m, each belonging to the chunk that holds its middle; a junction
     * belongs to the chunk that holds its centre. `memo`: see roadnet.build.
     */
    _indexStreets(memo) {
      const isPoint = Rome.schema.isPoint;
      this.roads = Rome.roadnet.build(this._records.streets, this._records.gates,
        Rome.geom.passages(this._records.landmarks),
        this._records.footprints.filter((f) => f.type === 'plaza' && Array.isArray(f.polygon) && f.polygon.length > 2).map((f) => ({ ring: f.polygon, reach: !f.paving || f.paving === 'travertine' ? 36 : 0, paved: Number.isFinite(f.level) ? f.level : undefined }))
          .concat(Rome.roadnet.floorZones(this._records.footprints, this._records.landmarks)), memo);
      for (const edge of this.roads.edges) {
        for (const piece of edge.pieces) {
          const a = edge.samples[piece.i0], b = edge.samples[piece.i1];
          const mid = edge.samples[(piece.i0 + piece.i1) >> 1];
          this._chunk(this.chunkCol(mid.x), this.chunkRow(mid.z), true, this.built(a.x, a.z) || this.built(b.x, b.z)).streetParts.push({
            record: edge.record, edge, i0: piece.i0, i1: piece.i1, a: [a.x, a.z], b: [b.x, b.z],
          });
        }
      }
      for (const node of this.roads.nodes) {
        if (!node.runs || !node.mouths) continue;
        this._chunk(this.chunkCol(node.x), this.chunkRow(node.z), true, this.built(node.x, node.z, 12)).junctions.push({ record: node.mouths[0].e.edge.record, node });
      }

    }

    /** A text that changes when the road drawn in chunk `c` changes, or a gate over it. */
    _roadSignature(c) {
      const r = (v) => Math.round(v * 100);
      const parts = c.streetParts.map((p) => {
        const m = p.edge.samples[(p.i0 + p.i1) >> 1];
        return [p.record.id, p.record.width, p.record.kind, p.record.paving, p.i0, p.i1,
          r(p.a[0]), r(p.a[1]), r(m.x), r(m.z), r(p.b[0]), r(p.b[1]), p.edge.sillStart ? 1 : 0, p.edge.sillEnd ? 1 : 0].join(' ');
      });
      const joins = c.junctions.map((j) => [j.record.id, r(j.node.x), r(j.node.z)].concat(j.node.mouths.map((m) => m.e.edge.kind + r(m.sample.half) + (m.e.edge.record.paving || ''))).join(' '));
      const gates = c.gates.map((g) => [g.record.id, r(g.at[0]), r(g.at[1]), r(g.dir[0]), r(g.dir[1])].join(' '));
      return parts.concat(joins, gates).join('|');
    }

    _roadSignatures() { return new Map(Array.from(this.chunks.values(), (c) => [c.key, this._roadSignature(c)])); }

    /** Adds a record to the plan, and indexes it by id. Fill lines are the only records the in-game edit adds. */
    addRecord(kind, rec) {
      this._records[kind].push(rec);
      this._byId[kind].set(rec.id, rec);
    }

    /** Some records of `kind` were given another id in place. */
    renamed(kind) {
      this._byId[kind] = new Map(this._records[kind].map((r) => [r.id, r]));
    }

    removeRecord(kind, id) {
      const list = this._records[kind];
      const i = list.findIndex((r) => r.id === id);
      if (i >= 0) list.splice(i, 1);
      this._byId[kind].delete(id);
    }

    /** The fill and what is derived from it after a fill line changed. `live`: not now (see reindexStreets). */
    reindexFill(live) {
      return live ? [] : this._refill([]);
    }

    /** Runs the `index` of one derived source, which then sees what it saw at load: the sources before it, and the fill if it comes after that. */
    _indexAlone(source) {
      const mod = Rome.derived.get(source);
      return this._asBefore(source, () => mod.index(this, this.ground));
    }

    /** Runs `fn` with only those derived sources in place that come before `source`, as when the plan is first indexed. */
    _asBefore(source, fn) {
      const all = this.derivedSources, fill = this.fill, phase = (m) => m.phase || 'early';
      const mod = Rome.derived.get(source);
      this.derivedSources = {};
      let past = false; // the source itself has been met
      for (const [name, m] of Rome.derived.sources) {
        past = past || name === source;
        const before = phase(m) === phase(mod) ? !past : phase(m) === 'early';
        if (before && all[name]) this.derivedSources[name] = all[name];
      }
      if (phase(mod) === 'early') this.fill = null;
      try {
        return fn();
      } finally {
        this.derivedSources = all;
        this.fill = fill;
      }
    }

    /** Works out derived sources again after a record they are made from changed (statues, inscriptions, plantings). Returns the chunks that changed. */
    reindexDerived(names) {
      return this._remake(names, (name) => this._indexAlone(name));
    }

    /**
     * Takes along what stands on or belongs to a landmark that was moved, turned, added or deleted: its lettering, its
     * planted grounds and its statues. Quick enough to be done while it is dragged: a source with `follow(plan, ground, old)`
     * moves what it has (null: it has to be worked out anew), the others are quick to index. Returns the chunks that changed.
     */
    followLandmarks() {
      return this._remake(['decor', 'planting', 'statues'], (name) => {
        const mod = Rome.derived.get(name);
        return (mod.follow && mod.follow(this, this.ground, this.derivedSources[name])) || this._indexAlone(name);
      });
    }

    /** Puts what `make(name)` returns in the place of each derived source. Returns the chunks that changed. */
    _remake(names, make) {
      const changed = new Set(), all = this.derivedSources;
      if (!this.ground || !all) return [];
      for (const name of names) {
        if (!Rome.derived.get(name) || !all[name]) continue;
        const sigs = () => new Map(Array.from(this.chunks.values(), (c) => [c.key, this._derivedSignature({ derived: (c.derived || []).filter((p) => p.source === name) })]));
        const before = sigs(), found = make(name);
        this._onlyBuilt(found);
        for (const c of this.chunks.values()) if (c.derived) c.derived = c.derived.filter((p) => p.source !== name);
        all[name] = found;
        for (const p of found.pieces) {
          p.source = name;
          Rome.derived.pack(p);
          const c = this._chunk(p.col, p.row, true);
          (c.derived = c.derived || []).push(p);
        }
        for (const [key, sig] of sigs()) if ((before.get(key) || '') !== sig) changed.add(key);
      }
      return Array.from(changed);
    }

    /** Files aqueducts, city walls and gates again after a record of theirs changed. Returns the chunks that hold any piece of `id`, or that changed. */
    reindexWorks(id) {
      const r = (v) => Math.round(v * 100), at = (p) => r(p[0]) + ',' + r(p[1]);
      const text = (c) => c.aqueductBays.map((b) => [b.record.id, at(b.a), at(b.b), r(b.levelA), r(b.levelB), b.first, b.last].join(' '))
        .concat(c.gates.map((g) => g.record.id + ' ' + at(g.at) + ' ' + at(g.dir))).join('|');
      const has = (c) => c.aqueductBays.concat(c.gates).some((b) => b.record.id === id);
      const before = new Map(), changed = new Set();
      for (const c of this.chunks.values()) {
        before.set(c.key, text(c));
        if (has(c)) changed.add(c.key);
        c.aqueductBays = [];
        c.wallParts = [];
        c.gates = [];
      }
      this._indexAqueducts();
      this._indexWalls();
      for (const c of this.chunks.values()) {
        const now = text(c);
        if (has(c) || (before.get(c.key) || '') !== now) changed.add(c.key);
      }
      return Array.from(changed);
    }

    /**
     * Lays out neighbourhoods again after their records changed (`ids`), and those the change touches; the others keep
     * their houses. Returns the keys of the chunks that changed. The fill, yards and plants round them wait for a reload.
     * In steps, the id of the neighbourhood it is at after each; the city is the old one until the last.
     */
    *reindexZones(ids) {
      this.derivedStale = true;
      const mod = Rome.derived && Rome.derived.get('blocks'), all = this.derivedSources, old = all && all.blocks;
      if (!this.ground || !mod || !old) return [];
      const steps = mod.indexSteps(this, this.ground, new Set(ids));
      let r;
      while (!(r = this._asBefore('blocks', () => steps.next())).done) yield r.value;
      const found = r.value;
      this._onlyBuilt(found);
      const gone = new Set((found.redone || []).concat(ids));
      const zoneOf = (id) => id.split('.')[0];
      const changed = new Set();
      for (const c of this.chunks.values()) {
        const left = (c.derived || []).filter((p) => p.source !== 'blocks' || !gone.has(zoneOf(p.record.id)));
        if (c.derived && left.length < c.derived.length) { c.derived = left; changed.add(c.key); }
      }
      for (const p of found.pieces) {
        p.source = 'blocks';
        Rome.derived.pack(p);
        const c = this._chunk(p.col, p.row, true);
        (c.derived = c.derived || []).push(p);
        changed.add(c.key);
      }
      for (const id of Array.from(old.standins.keys())) if (gone.has(zoneOf(id))) old.standins.delete(id);
      for (const [id, s] of found.standins) old.standins.set(id, s);
      const laid = (res) => res.zones && res.zones[0] && gone.has(res.zones[0].id);
      old.results = old.results.filter((res) => !laid(res)).concat(found.results);
      return Array.from(changed);
    }

    /**
     * Builds the road network again after a street record was changed in place. Returns the
     * keys of the chunks whose roads are different now, so that those can be redrawn. With `live`
     * (while something is being dragged) the derived features and the fill are left as they were; the
     * next call without it works them out and returns the chunks they changed.
     */
    reindexStreets(live) {
      const before = this._roadsWere; // kept from the last time: the records have been changed since, and these hold the same ones
      for (const c of this.chunks.values()) {
        c.streetParts = [];
        c.junctions = [];
        c.wallParts = [];
        c.gates = [];
      }
      this._roadMemo = live ? this._roadMemo || {} : null; // the streets that are not dragged stay as they are
      this._indexStreets(this._roadMemo);
      this._indexWalls(); // gates stand square to their road; the piers of the arcades step out of a changed street with the next load
      const changed = [];
      this._roadsWere = this._roadSignatures();
      for (const [key, now] of this._roadsWere) if ((before.get(key) || '') !== now) changed.push(key);
      return this._settle(changed, live);
    }

    /**
     * Cuts the city walls into short pieces for the wall models and the
     * outlines on the ground. A piece is about 5 m long so that it lies on the
     * slope under it, and it knows how far along its stretch it starts, so that
     * a wall which is absorbed or gone can be drawn as dashes or fragments.
     * A piece covers `lo` to `hi` metres from its start `a`: a piece at a
     * corner reaches a little past it so that the outside of the turn is
     * closed, and a piece next to a drawn gate stops where the gate part
     * begins. Pieces and gates outside the map extent are left out, since no
     * chunk is ever loaded there.
     */
    _indexWalls() {
      const isPoint = Rome.schema.isPoint;
      const inside = (x, z) => x >= this.bounds.minX && x < this.bounds.maxX && z >= this.bounds.minZ && z < this.bounds.maxZ;
      const step = 5;
      const corner = 1.2;
      const walls = this._records.walls.filter((r) => Array.isArray(r.points) && r.points.length >= 2 && r.points.every(isPoint));

      // Each gate's frame: the way the wall runs through it, and what kind of wall meets it.
      // A gate in a wall that is drawn stands in its line; any other is turned and centred on the road through it.
      const frames = [];
      for (const r of this._records.gates) {
        if (!isPoint(r.position)) continue;
        let dx = 0, dz = 0;
        const structures = [];
        let walled = false;
        for (const w of walls) {
          for (let i = 0; i < w.points.length - 1; i++) {
            const a = w.points[i], b = w.points[i + 1];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (len === 0) continue;
            const t = Math.min(1, Math.max(0, ((r.position[0] - a[0]) * (b[0] - a[0]) + (r.position[1] - a[1]) * (b[1] - a[1])) / (len * len)));
            if (Math.hypot(a[0] + (b[0] - a[0]) * t - r.position[0], a[1] + (b[1] - a[1]) * t - r.position[1]) > 2.5) continue;
            dx += (b[0] - a[0]) / len;
            dz += (b[1] - a[1]) / len;
            if (!structures.includes(w.structure)) structures.push(w.structure);
            walled = walled || Rome.schema.wallShown(w);
          }
        }
        const n = Math.hypot(dx, dz);
        let dir = n > 1e-6 ? [dx / n, dz / n] : [1, 0], at = r.position;
        const way = walled ? null : Rome.roadnet.gateWay(this.roads.edges, r.position);
        if (way) {
          const out = way.axis[0] * dir[1] - way.axis[1] * dir[0] < 0 ? -1 : 1; // the city stays on the side the wall has it
          dir = [-way.axis[1] * out, way.axis[0] * out];
          at = way.at;
        }
        const over = walled ? null : this._arcadeOver(r.position);
        if (over) { // one of the arches of an aqueduct: it stands in the line of the piers, and its road is drawn through it
          const s = over.dir[0] * dir[0] + over.dir[1] * dir[1] < 0 ? -1 : 1;
          dir = [over.dir[0] * s, over.dir[1] * s];
          at = over.at;
        }
        if (Number.isFinite(r.outwardDeg)) {
          const h = (r.outwardDeg * Math.PI) / 180;
          if (dir[1] * Math.sin(h) + dir[0] * Math.cos(h) < 0) dir = [-dir[0], -dir[1]];
        }
        frames.push({ record: r, at, dir, structures, design: Rome.schema.gateDesign(r, structures) });
      }
      const drawn = frames.filter((f) => Rome.schema.gateShown(f.record));
      this.gateways = drawn; // the gates that stand: `inGateway`

      for (const r of walls) {
        let from = 0;
        for (let i = 0; i < r.points.length - 1; i++) {
          const a = r.points[i];
          const b = r.points[i + 1];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const ux = (b[0] - a[0]) / (len || 1), uz = (b[1] - a[1]) / (len || 1);
          const n = Math.max(1, Math.round(len / step));
          for (let k = 0; k < n; k++) {
            const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
            const q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
            const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
            if (!inside(mx, mz)) continue;
            const plen = len / n;
            let lo = k === 0 && i > 0 ? -corner : 0;
            let hi = plen + (k === n - 1 && i < r.points.length - 2 ? corner : 0);
            for (const g of drawn) {
              const gx = g.record.position[0] - p[0], gz = g.record.position[1] - p[1];
              const along = gx * ux + gz * uz;
              if (Math.abs(gx * uz - gz * ux) > 3) continue;
              const z0 = along - g.design.half, z1 = along + g.design.half;
              if (z1 <= lo || z0 >= hi) continue;
              if (z0 <= lo && z1 >= hi) { hi = lo; break; }
              if (z0 <= lo) lo = z1;
              else if (z1 >= hi) hi = z0;
              else if (z0 - lo >= hi - z1) hi = z0;
              else lo = z1;
            }
            if (hi - lo < 0.5) continue;
            this._chunk(this.chunkCol(mx), this.chunkRow(mz), true).wallParts.push({
              record: r, a: p, b: q, from: from + (len * k) / n, lo, hi, dir: [ux, uz],
            });
          }
          from += len;
        }
      }
      for (const f of frames) {
        const pos = f.record.position;
        if (!inside(pos[0], pos[1])) continue;
        this._chunk(this.chunkCol(pos[0]), this.chunkRow(pos[1]), true).gates.push({ record: f.record, at: f.at, dir: f.dir, design: f.design });
      }
    }

    /** The arcade that runs over the point `p` (within half its width): { at: the point of its line, dir }, or null. */
    _arcadeOver(p) {
      for (const r of this._records.aqueducts) {
        if (r.structure !== 'arcade' || !Array.isArray(r.points) || !r.points.every(Rome.schema.isPoint)) continue;
        for (let i = 1; i < r.points.length; i++) {
          const a = r.points[i - 1], b = r.points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (!len) continue;
          const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
          const s = (p[0] - a[0]) * dir[0] + (p[1] - a[1]) * dir[1];
          if (s < 0 || s > len || Math.abs((p[0] - a[0]) * dir[1] - (p[1] - a[1]) * dir[0]) > (r.width || 2) / 2) continue;
          return { at: [a[0] + dir[0] * s, a[1] + dir[1] * s], dir };
        }
      }
      return null;
    }

    /** Whether (x, z) is in the opening of a gate that stands, or in line with it just before or behind. */
    inGateway(x, z) {
      return this.gateways.some(({ at, dir, design }) => {
        const dx = x - at[0], dz = z - at[1];
        return Math.abs(dx * dir[0] + dz * dir[1]) < design.open && Math.abs(dx * dir[1] - dz * dir[0]) < GATEWAY;
      });
    }

    /**
     * Where the piers of an arcade stand on its straight piece from `p` to `q` (`len` m long): m from `p`, both ends included.
     * They stand evenly, a bay apart. Where one of them would stand in a street, the two beside that street stand at its
     * edges instead, with a wider arch over it, and the others are spread evenly again between those. An arch of a city
     * gate that the arcade runs over gets a bay of its own length, so that the piers stand on its shoulders.
     */
    _joints(r, p, q, len) {
      const bay = r.bay || 8, evenly = (a, b) => {
        const n = Math.max(1, Math.round((b - a) / bay));
        return Array.from({ length: n }, (_, k) => a + ((b - a) * k) / n);
      };
      const even = evenly(0, len).concat(len);
      if (r.structure !== 'arcade' || !this.roads) return even;
      const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], hp = Math.min(r.pier || bay * 0.3, bay * 0.6) / 2, side = (r.width || 2) / 2;
      const along = (x, z) => (x - p[0]) * u[0] + (z - p[1]) * u[1], across = (x, z) => (z - p[1]) * u[0] - (x - p[0]) * u[1];

      const gates = [];
      for (const g of this._records.gates) {
        if (!Rome.schema.isPoint(g.position) || !Rome.schema.gateShown(g) || Math.abs(across(...g.position)) > side) continue;
        const s = along(...g.position), half = Rome.schema.gateDesign(g, []).half - 0.05; // the pier beside it reaches just into its end
        if (s - half > 0 && s + half < len) gates.push([s - half, s + half]);
      }

      // The stretches of the line where no pier may have its middle: a street's width, and half a pier each side.
      const streets = [];
      for (const e of this.roads.edges) {
        const b = e.box, m = e.half + side;
        if (e.unseen || !e.samples.length || Math.max(p[0], q[0]) < b[0] - m || Math.min(p[0], q[0]) > b[2] + m || Math.max(p[1], q[1]) < b[1] - m || Math.min(p[1], q[1]) > b[3] + m) continue;
        const last = e.samples[e.samples.length - 1], line = [Object.assign({}, e.samples[0], { x: e.from.x, z: e.from.z }), ...e.samples, Object.assign({}, last, { x: e.to.x, z: e.to.z })];
        const rim = line.map((s) => [s.half, -s.half].map((h) => [along(s.x + s.nx * h, s.z + s.nz * h), across(s.x + s.nx * h, s.z + s.nz * h)]));
        let lo = Infinity, hi = -Infinity;
        const end = () => { if (hi > lo && hi > 0 && lo < len) streets.push([lo - hp - 0.1, hi + hp + 0.1]); lo = Infinity; hi = -Infinity; };
        for (let i = 1; i < rim.length; i++) {
          let ring = [rim[i - 1][0], rim[i - 1][1], rim[i][1], rim[i][0]];
          for (const t of [1, -1]) ring = ring.flatMap((a, k) => { // the part of it under the arcade
            const c = ring[(k + 1) % ring.length], da = side - a[1] * t, dc = side - c[1] * t;
            return (da >= 0 ? [a] : []).concat(da * dc < 0 ? [[a[0] + ((c[0] - a[0]) * da) / (da - dc), a[1] + ((c[1] - a[1]) * da) / (da - dc)]] : []);
          });
          if (!ring.length) end();
          for (const a of ring) { lo = Math.min(lo, a[0]); hi = Math.max(hi, a[0]); }
        }
        end();
      }
      const widest = bay * 1.75, keep = [];
      for (const s of streets.sort((a, b) => a[0] - b[0])) {
        const was = keep[keep.length - 1];
        if (gates.some((g) => s[0] < g[1] && s[1] > g[0])) continue;
        if (was && s[0] < was[1] && Math.max(was[1], s[1]) - was[0] <= widest) was[1] = Math.max(was[1], s[1]);
        else keep.push(s);
      }
      const holes = keep.filter((s) => s[1] - s[0] <= widest);
      if (!gates.length && !holes.some((h) => even.some((s, k) => k && k < even.length - 1 && s > h[0] && s < h[1]))) return even;
      for (const h of holes) { // a narrow street gets an arch like the others
        const more = (bay - (h[1] - h[0])) / 2;
        if (more > 0) { h[0] -= more; h[1] += more; }
      }

      const spans = gates.map((g) => g.concat(true)).concat(holes).sort((a, b) => a[0] - b[0]), least = bay * 0.6;
      const fixed = [0];
      for (let i = 0; i < spans.length; i++) {
        const [a, b, gate] = spans[i], next = i + 1 < spans.length ? spans[i + 1][0] : len, was = fixed[fixed.length - 1];
        if (a - was >= least || (gate && a > was) || b - was > widest) { if (a > was + 0.5) fixed.push(a); }
        if (b < len && (gate || len - b >= least || len - fixed[fixed.length - 1] > widest) && b > fixed[fixed.length - 1] + 0.5) fixed.push(!gate && next < len && next - b < least && next > b ? (b + next) / 2 : b);
      }
      if (len - fixed[fixed.length - 1] > 0.5) fixed.push(len);
      else fixed[fixed.length - 1] = len;
      const out = [];
      for (let i = 1; i < fixed.length; i++) out.push(...(spans.some((h) => fixed[i - 1] < (h[0] + h[1]) / 2 && fixed[i] > (h[0] + h[1]) / 2) ? [fixed[i - 1]] : evenly(fixed[i - 1], fixed[i])));
      return out.concat(len);
    }

    /**
     * Cuts the aqueducts above ground into bays, pier to pier.
     *
     * Every corner of a line is a pier, and each straight piece between two
     * corners is cut into a whole number of bays as near the record's bay
     * length as fits, so no bay cuts a corner (`_joints`, which also keeps the
     * piers out of the streets). The channel level runs evenly
     * from the record's start level to its end level along the whole line.
     * Where one stretch ends on the point where another starts, the two are
     * one run: no end wall is drawn between them and the corner is closed.
     * Each bay belongs to the chunk that holds its midpoint. Underground
     * stretches draw nothing and are left out.
     */
    _indexAqueducts() {
      const isPoint = Rome.schema.isPoint;
      const runs = this._records.aqueducts.filter((r) => r.structure !== 'underground'
        && Array.isArray(r.points) && r.points.length >= 2 && r.points.every(isPoint)
        && Rome.geom.pathLength(r.points) > 0);
      const key = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
      // An arcade that ends in a tank (world/waterworks.js) has no end wall and no spill of its own.
      const tanks = Rome.waterworks ? Rome.waterworks.endsInTank(this._records.aqueducts, this.bounds) : new Set();
      const startsAt = new Map();
      const endsAt = new Map();
      for (const r of runs) {
        startsAt.set(key(r.points[0]), r);
        endsAt.set(key(r.points[r.points.length - 1]), r);
      }
      const dir = (a, b) => {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      };

      for (const r of runs) {
        // Drop repeated points, so every piece has a length.
        const pts = r.points.filter((p, i) => i === 0 || p[0] !== r.points[i - 1][0] || p[1] !== r.points[i - 1][1]);
        const total = Rome.geom.pathLength(pts);
        const hasLevels = Number.isFinite(r.levelStart) && Number.isFinite(r.levelEnd);
        const level = (d) => (hasLevels ? r.levelStart + ((r.levelEnd - r.levelStart) * d) / total : NaN);
        const before = endsAt.get(key(pts[0]));
        const after = startsAt.get(key(pts[pts.length - 1]));
        // A run that begins on the map edge carries on beyond it (world/beyond.js): no end wall there either.
        const onEdge = pts[0][0] >= this.bounds.maxX - 1 || pts[0][0] <= this.bounds.minX + 1 || pts[0][1] >= this.bounds.maxZ - 1 || pts[0][1] <= this.bounds.minZ + 1;
        const joinedStart = (before && before !== r) || (onEdge && Number.isFinite(r.beyondBearing));
        const joinedEnd = (after && after !== r) || tanks.has(r.id);
        // The way the run was heading as it reached this stretch.
        let heading = before && before !== r
          ? dir(before.points[before.points.length - 2], before.points[before.points.length - 1]) : null;

        let done = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const p = pts[i], q = pts[i + 1];
          const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const joints = this._joints(r, p, q, len), count = joints.length - 1;
          for (let k = 0; k < count; k++) {
            const a = [p[0] + ((q[0] - p[0]) * joints[k]) / len, p[1] + ((q[1] - p[1]) * joints[k]) / len];
            const b = [p[0] + ((q[0] - p[0]) * joints[k + 1]) / len, p[1] + ((q[1] - p[1]) * joints[k + 1]) / len];
            const firstOfRun = i === 0 && k === 0;
            const lastOfRun = i === pts.length - 2 && k === count - 1;
            const chunk = this._chunk(this.chunkCol((a[0] + b[0]) / 2), this.chunkRow((a[1] + b[1]) / 2), true);
            chunk.aqueductBays.push({
              record: r, a, b,
              levelA: level(done + joints[k]),
              levelB: level(done + joints[k + 1]),
              // An open end gets an end wall. A joined end does not.
              first: firstOfRun && !joinedStart,
              last: lastOfRun && !joinedEnd,
              // At a corner: the heading of the bay before, so the gap can be closed.
              turnFrom: k === 0 ? heading : null,
            });
          }
          heading = dir(p, q);
          done += len;
        }
      }
    }
  }

  Rome.CityPlan = CityPlan;
})(window.Rome);
