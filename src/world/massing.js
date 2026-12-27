/**
 * Massing: turns the plan records of one chunk into a single merged mesh.
 * This is plain geometry from the data (a footprint extruded to its storey
 * height, a street as paved strips and junctions from world/roads.js, a landmark as its model from
 * data/models or else a marker post, an
 * aqueduct as piers, arches and channels at its recorded level, a city wall
 * and its gates as the K04 parts where they stand, else an outline on the
 * ground). It holds no
 * modelled assets besides those from data/models. Type-specific prefabs plug in here later, by
 * switching on `record.type` and still writing into the same MeshBuilder.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  const { GRADES, UNGRADED_COLOR, STOREY_HEIGHT } = Rome.schema;

  const color = new THREE.Color();
  function rgb(value) {
    color.set(value);
    return [color.r, color.g, color.b];
  }
  const gradeRgb = { '': rgb(UNGRADED_COLOR) };
  for (const k in GRADES) gradeRgb[k] = rgb(GRADES[k].color);
  /** The colour of palette key `key` with its texture layer attached (`.tex`), cached. */
  const surfaces = {};
  function surf(key) {
    if (!surfaces[key]) {
      surfaces[key] = rgb(P[key]);
      surfaces[key].tex = Rome.textures.of(key);
      surfaces[key].key = key;
    }
    return surfaces[key];
  }
  const TILE_LAYER = Rome.textures.layerOf('tile'), TERRACOTTA_LAYER = Rome.textures.layerOf('terracotta');
  const TILE_STEPS = 360 / Math.PI; // to a radian: roofs of tiles are laid in directions half a degree apart
  const CHECK = /[?&]meshcheck/.test(window.location.search);
  const baseRgb = {
    massing: surf('massing'), open: surf('openSpace'), marker: rgb(P.marker),
    wallLine: surf('wallLine'), roof: surf('tile'),
  };

  /**
   * The arrays a MeshBuilder writes into. They grow by doubling and go back to SPARE when the mesh is made, so that building a
   * chunk leaves nothing behind but the arrays of the mesh itself (before, a big chunk left hundreds of MB to be cleaned up,
   * and that clean-up was the longest stop in a flight).
   */
  const SPARE = [], SPARES = 3, FIRST = 3 * 4096;
  function store(cap) {
    return { cap, pos: new Float32Array(cap * 3), uv: new Float32Array(cap * 3), col: new Uint16Array(cap * 4), nor: new Int16Array(cap * 4) };
  }
  const NONE = store(0), NO_HARD = new Float32Array(0);

  /**
   * The evidence-grade colours of a mesh, made only when the overlay asks for them (ecs/systems/world.js): the runs of
   * triangles of one grade are all that is kept. `base` is the attribute with the colours the mesh is drawn in.
   */
  class ColourSets {
    constructor(base, runs, count) {
      this.base = base;
      this._runs = runs; // [first triangle, colour, first triangle, colour, ...]
      this._count = count;
      this._grade = null;
    }

    get grade() {
      if (this._grade) return this._grade;
      const out = new Uint8Array(this._count * 4), r = this._runs;
      for (let i = 0; i < r.length; i += 2) {
        const c = r[i + 1], end = i + 2 < r.length ? r[i + 2] * 3 : this._count;
        for (let v = r[i] * 3; v < end; v++) { out[v * 4] = c[0] * 255 + 0.5; out[v * 4 + 1] = c[1] * 255 + 0.5; out[v * 4 + 2] = c[2] * 255 + 0.5; }
      }
      return (this._grade = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(out, 4), 3, 0, true));
    }

    /** Lets go of the grade colours once the overlay is off. */
    drop() { this._grade = null; }
  }

  /**
   * Collects triangles with their colour and evidence grade. It
   * also notes which plan record each run of triangles belongs to, so that a
   * point on the merged mesh can be traced back to its record.
   *
   * The corners lie in typed arrays that are longer than what is in them: `count` says how many corners there are.
   */
  class MeshBuilder {
    constructor() {
      /** Corners added so far. */
      this.count = 0;
      this._store = NONE;
      /** Position of each corner: x, y, z. */
      this.pos = NONE.pos;
      this._uv = NONE.uv;
      this._col = NONE.col; // red, green, blue and ambient occlusion, 0 (shut in) to 65535 (open). A point may carry its own as a fourth number, 0 to 1.
      this._nor = NONE.nor; // the normal, written by `build`, and the sway
      this._grades = []; // [first triangle, colour, ...] for each run of one grade
      this._grade = null;
      /**
       * True once a corner here moves in the wind. A point may carry how far as a
       * fifth number: 0 to 1 for cloth, 1 more for light cloth and 2 more for what is heavy or wet, below 0 to -1 for plants (`swaying` in render/textures.js).
       */
      this.sways = false;
      this.owners = [];
      /** While true, triangles are also kept as collision geometry (see world/collision.js), but only in a near chunk: the other levels are never walked on (188 MB across the city before). */
      this.solid = false;
      this.hard = NO_HARD;
      this.hardCount = 0; // numbers in `hard`, nine a triangle
      /** The level faces of water, nine numbers each, for who wades there (world/wading.js); handed on in `mesh.userData.wet`. Near chunks only. */
      this.wet = [];
      this._loose = []; // [first triangle, the one after the last, ...] of what `loose` was on for
      this._from = -1;
      /** What the faces being added do as the day goes on (Rome.shoplife.MARK): 0, or a shop's room, lamp or shutter. */
      this.mark = 0;
      this._folds = []; // { from, mark }: the runs of faces that are only drawn at some hours, and what is between them (mark 0)
      /** While true, the floors added with `tri` are made ground that paint may replace (plan/groundpaint.js). */
      this.floors = false;
      /** For flowing water: [x, z] of the direction of flow; uv then run along and across it. */
      this.flow = null;
      /** Running water and smoke to draw as particles (world/emitters.js), handed on in `mesh.userData.emitters`. */
      this.emitters = [];
      /** Words on walls and tombs (world/writing.js), handed on in `mesh.userData.texts`; their letters are drawn apart. */
      this.texts = [];
      /** What people come for here (world/errands.js): shop fronts, fountains, shrines; handed on in `mesh.userData.spots`. Near chunks only. */
      this.spots = [];
      /** The doors of the houses that swing (world/doors.js), handed on in `mesh.userData.doors`; they are drawn apart. Near chunks only. */
      this.doors = [];
      /** The windows, rails and bare walls where people hang and set out things (world/livedin.js), handed on in `mesh.userData.nooks`. Near chunks only. */
      this.nooks = [];
      /** The crowns of the trees and shrubs whose leaves are drawn apart (render/leaves.js), handed on in `mesh.userData.crowns`. Near chunks only. */
      this.crowns = [];
      /** The flats one can climb to (flats/fit.js), handed on in `mesh.userData.flats`. Near chunks only. */
      this.flats = [];
    }

    /**
     * While true, what is added only lies about: dirt, litter, a muck cart. It comes last in the mesh, whose
     * `userData.firm` says how many corners stand before it, so that it can be left out while the city is edited (loose.js).
     */
    get loose() { return this._from >= 0; }
    set loose(on) {
      const at = this.count / 3;
      if (on === this.loose) return;
      if (on) this._from = at;
      else {
        const last = this._loose.length - 1;
        if (last > 0 && this._loose[last] === this._from) this._loose[last] = at;
        else if (at > this._from) this._loose.push(this._from, at);
        this._from = -1;
      }
    }

    spot(s) {
      if (this.detail === 'near') this.spots.push(s);
    }

    text(t) {
      if (this.detail === 'near') this.texts.push(t);
    }

    door(d) {
      if (this.detail === 'near') this.doors.push(d);
    }

    nook(n) {
      if (this.detail === 'near') this.nooks.push(n);
    }

    /** Takes the crown of a plant ({ p, x, y, z, r, s, sy }, as world/vegetation.js has them), to be drawn apart; false if it is to be drawn in the chunk. */
    crown(c) {
      if (this.detail !== 'near' || !Rome.leaves || !Rome.leaves.on) return false;
      this.crowns.push(c);
      return true;
    }

    emit(e) {
      this.emitters.push(e);
    }

    /** Takes flat `f` of a house whose triangles come next: what it hides of them (`f.hide`) is counted from the first of those. */
    flat(f) {
      if (this.detail !== 'near') return;
      for (const h of f.hide) { h[0] += this.count / 3; h[1] += this.count / 3; }
      this.flats.push(f);
    }

    /** Makes room for more corners. */
    _grow() {
      const old = this._store;
      let next = old === NONE ? SPARE.pop() : null;
      if (!next) {
        next = store(Math.max(FIRST, old.cap * 2));
        for (const k of ['pos', 'uv', 'col', 'nor']) next[k].set(old[k]);
      }
      this._store = next;
      this.pos = next.pos; this._uv = next.uv; this._col = next.col; this._nor = next.nor;
    }

    /**
     * Adds a triangle as given. Texture coordinates are metres over the
     * surface's size, taken from the world plane the face leans towards most
     * (the ground plane for floors and roofs, a vertical plane for walls).
     */
    _push(a, b, c, base, grade) {
      const n = this.count;
      if (n + 3 > this._store.cap) this._grow();
      this.count = n + 3;
      const pos = this.pos, o = n * 3;
      pos[o] = a[0]; pos[o + 1] = a[1]; pos[o + 2] = a[2];
      pos[o + 3] = b[0]; pos[o + 4] = b[1]; pos[o + 5] = b[2];
      pos[o + 6] = c[0]; pos[o + 7] = c[1]; pos[o + 8] = c[2];
      if (this.solid && (this.detail === undefined || this.detail === 'near')) {
        const h = this.hardCount;
        if (h + 9 > this.hard.length) { const more = new Float32Array(Math.max(9 * 2048, this.hard.length * 2)); more.set(this.hard); this.hard = more; }
        for (let i = 0; i < 9; i++) this.hard[h + i] = pos[o + i];
        this.hardCount = h + 9;
      }
      if (base.key === 'water' && (this.detail === undefined || this.detail === 'near') && Rome.wading.isPool(a, b, c)) this.wet.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      if (grade !== this._grade) { this._grade = grade; this._grades.push(n / 3, grade); }
      const tex = base.tex;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const Nx = uy * vz - uz * vy, Ny = uz * vx - ux * vz, Nz = ux * vy - uy * vx;
      const nx = Math.abs(Nx), ny = Math.abs(Ny), nz = Math.abs(Nz);
      const layer = tex ? tex.layer : -1, mark = this.mark;
      const fold = Rome.shoplife.folds(mark) ? mark : 0, folds = this._folds, was = folds.length ? folds[folds.length - 1].mark : 0;
      if (fold !== was) folds.push({ from: n / 3, mark: fold });
      const uv = this._uv, k = tex ? 1 / tex.size : 1, f = this.flow;
      // a window or a doorway carries where it is and what it is in place of texture coordinates (render/openings.js)
      const hole = base.key === 'shadow' && (!mark || mark >= Rome.openings.DOOR) ? Rome.openings.face(a, b, c, mark) : null;
      // the mark rides in the fraction of the layer (render/textures.js)
      const marked = hole ? hole.layer : mark && mark < Rome.openings.DOOR ? layer + mark / 16 : layer;
      uv[o + 2] = uv[o + 5] = uv[o + 8] = marked;
      // A roof of tiles takes its coordinates from the roof face itself: u along the eaves,
      // v down the slope, so the courses run parallel to the ridge on every plane, hips included.
      let pitched = false, hx = 0, hz = 0, sx = 0, sy = 0, sz = 0;
      if (!f && !hole && (layer === TILE_LAYER || layer === TERRACOTTA_LAYER) && layer >= 0) {
        const len = Math.hypot(Nx, Ny, Nz) || 1;
        const hl = Math.hypot(Nx, Nz) / len;
        if (Ny / len > 0.15 && (layer === TILE_LAYER || Ny / len < 0.985)) { // plain terracotta lying flat is a floor
          // The horizontal direction the face leans towards (downhill); of a flat one, across the longer of its sides that are
          // no diagonal. In steps, as is the pitch, so that the triangles of one plane agree on where every tile lies: they are
          // as far from the origin as the building is, and a thousandth of a turn is a metre there.
          let turn = hl > 0.02 ? Math.atan2(Nz, Nx) : 0;
          if (hl <= 0.02) {
            const wx = vx - ux, wz = vz - uz, L = [Math.hypot(ux, uz), Math.hypot(vx, vz), Math.hypot(wx, wz)], most = Math.max(L[0], L[1], L[2]);
            const side = [0, 1, 2].filter((i) => L[i] !== most).sort((i, j) => L[j] - L[i])[0] || 0;
            turn = side === 0 ? Math.atan2(ux, -uz) : side === 1 ? Math.atan2(vx, -vz) : Math.atan2(wx, -wz);
            if (turn <= -1e-3) turn += Math.PI;
          }
          turn = Math.round(turn * TILE_STEPS) / TILE_STEPS;
          const tilt = Math.round(Math.asin(Math.min(1, hl)) * TILE_STEPS) / TILE_STEPS;
          hx = Math.cos(turn); hz = Math.sin(turn);
          sx = hx * Math.cos(tilt); sy = -Math.sin(tilt); sz = hz * Math.cos(tilt); // unit vector down the slope
          pitched = true;
        }
      }
      for (let i = 0; i < 3; i++) {
        const p = i === 0 ? a : i === 1 ? b : c, q = o + i * 3;
        if (hole) { uv[q] = hole.at[i * 2]; uv[q + 1] = hole.at[i * 2 + 1]; }
        else if (p.length > 6) { uv[q] = p[5]; uv[q + 1] = p[6]; } // a floor that says something else with them (world/lanes.js)
        else if (pitched) {
          uv[q] = (p[0] * -hz + p[2] * hx) * k;
          uv[q + 1] = (p[0] * sx + p[1] * sy + p[2] * sz) * k;
        } else if (f) {
          // u runs against the flow, so a positive scroll carries the ripples downstream;
          // on a fall u is the height, so they drop.
          uv[q] = (ny >= nx && ny >= nz ? -(p[0] * f[0] + p[2] * f[1]) : p[1]) * k;
          uv[q + 1] = (p[2] * f[0] - p[0] * f[1]) * k;
        } else if (ny >= nx && ny >= nz) { uv[q] = p[0] * k; uv[q + 1] = p[2] * k; }
        else if (nx >= nz) { uv[q] = p[2] * k; uv[q + 1] = p[1] * k; }
        else { uv[q] = p[0] * k; uv[q + 1] = p[1] * k; }
      }
      const col = this._col, nor = this._nor, r = shade(base[0]), g = shade(base[1]), bl = shade(base[2]);
      for (let i = 0, q = n * 4; i < 3; i++, q += 4) {
        const p = i === 0 ? a : i === 1 ? b : c;
        col[q] = r; col[q + 1] = g; col[q + 2] = bl;
        col[q + 3] = p[3] === undefined ? 65535 : (p[3] * 255 & 255) * 257; // in 255 steps
        nor[q + 3] = p[4] ? (this.sways = true, Math.round(p[4] * (p[4] > 0 ? 32767 / 3 : 32767))) : 0;
      }
    }

    /** The triangles added from here on belong to record `id` of `kind`. */
    owner(kind, id) {
      const last = this.owners[this.owners.length - 1];
      if (last && last.kind === kind && last.id === id) return;
      this.owners.push({ from: this.count / 3, kind, id });
    }

    /** Adds triangle a, b, c, flipped if needed so it faces (nx, ny, nz). */
    tri(a, b, c, nx, ny, nz, base, grade) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const d = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
      if (d < 0) {
        const t = b;
        b = c;
        c = t;
      }
      const floor = this.floors && !this.mark && ny > 0.9;
      if (floor) this.mark = Rome.schema.PAINTABLE;
      this._push(a, b, c, base, grade);
      if (floor) this.mark = 0;
    }

    /** Adds triangle a, b, c as given: counter-clockwise seen from its front. */
    raw(a, b, c, base, grade) {
      this._push(a, b, c, base, grade);
    }

    get empty() {
      return this.count === 0;
    }

    /**
     * Debug aid, on when the page is opened with ?meshcheck. Counts directed edges
     * used by two triangles (two neighbours wound against each other, or coincident
     * faces facing the same way) and zero-area triangles, and logs where. Faces
     * from `tri()` face the way the caller said; `raw()` faces (models) were
     * checked and repaired by tools/models/convert.py, so a hit here points at a
     * generator passing a wrong normal hint to `tri()`.
     */
    check(label) {
      const p = this.pos, seen = new Map();
      const key = (i) => Math.round(p[i] * 1000) + ',' + Math.round(p[i + 1] * 1000) + ',' + Math.round(p[i + 2] * 1000);
      let clash = 0, flat = 0, first = null;
      for (let t = 0; t < this.count * 3; t += 9) {
        const k = [key(t), key(t + 3), key(t + 6)];
        if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) { flat++; continue; }
        for (let e = 0; e < 3; e++) {
          const d = k[e] + '>' + k[(e + 1) % 3];
          if (seen.has(d)) {
            clash++;
            if (!first) first = [p[t + e * 3].toFixed(1), p[t + e * 3 + 1].toFixed(1), p[t + e * 3 + 2].toFixed(1)];
          } else seen.set(d, t);
        }
      }
      if (clash || flat) console.warn('meshcheck ' + label + ': ' + clash + ' edges used twice in the same direction'
        + (first ? ' (first at ' + first.join(', ') + ')' : '') + ', ' + flat + ' zero-area triangles');
    }

    /** The normal of each face, and the sphere round them all: { x, y, z, r }. */
    _finish() {
      const p = this.pos, nor = this._nor, m = this.count * 3;
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = 0, q = 0; i < m; i += 9, q += 12) {
        const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
        const ux = cx - bx, uy = cy - by, uz = cz - bz, vx = ax - bx, vy = ay - by, vz = az - bz;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, k = 32767 / l;
        nx = Math.round(nx * k); ny = Math.round(ny * k); nz = Math.round(nz * k);
        nor[q] = nor[q + 4] = nor[q + 8] = nx;
        nor[q + 1] = nor[q + 5] = nor[q + 9] = ny;
        nor[q + 2] = nor[q + 6] = nor[q + 10] = nz;
        for (let j = i; j < i + 9; j += 3) {
          const x = p[j], y = p[j + 1], z = p[j + 2];
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
          if (z < z0) z0 = z; if (z > z1) z1 = z;
        }
      }
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2;
      let r = 0;
      for (let i = 0; i < m; i += 3) {
        const dx = p[i] - x, dy = p[i + 1] - y, dz = p[i + 2] - z, d = dx * dx + dy * dy + dz * dz;
        if (d > r) r = d;
      }
      return { x, y, z, r: Math.sqrt(r) };
    }

    /** The runs of triangles in the order they get in the mesh, [from, to, ...]: what lies about comes last. Null if nothing does. */
    _order() {
      this.loose = false;
      const L = this._loose, end = this.count / 3, out = [];
      if (!L.length) return null;
      let at = 0;
      for (let i = 0; i < L.length; i += 2) {
        if (L[i] > at) out.push(at, L[i]);
        at = L[i + 1];
      }
      if (end > at) out.push(at, end);
      this.firm = 0;
      for (let i = 0; i < out.length; i += 2) this.firm += (out[i + 1] - out[i]) * 3;
      return out.concat(L);
    }

    /**
     * The mesh of what was added; the builder is empty after it. Its colours can be swapped for those of the evidence grades
     * (`userData.colors`). 40 bytes a corner: position and texture coordinates in full, colour with occlusion and normal with
     * sway as 16-bit numbers, which is finer than a screen shows.
     *
     * Once on the graphics card the copies in the page are never read again, except the positions (picking), so they are let
     * go. `keep`: they are not, for a geometry that goes to the card more than once (world/propkit.js).
     */
    build(material, keep) {
      if (CHECK) this.check(this.owners.length ? this.owners[0].kind + ' ' + this.owners[0].id : 'mesh');
      const n = this.count, s = this._finish(), g = new THREE.BufferGeometry(), order = this._order();
      const own = (a, per) => (order ? inOrder(a, order, per * 3, n * per) : a.slice(0, n * per)); // `per` numbers a corner
      g.setAttribute('position', new THREE.BufferAttribute(own(this.pos, 3), 3));
      const tint = new THREE.InterleavedBuffer(own(this._col, 4), 4), lean = new THREE.InterleavedBuffer(own(this._nor, 4), 4);
      const base = new THREE.InterleavedBufferAttribute(tint, 3, 0, true);
      g.setAttribute('color', base);
      g.setAttribute('aTex', new THREE.BufferAttribute(own(this._uv, 3), 3));
      g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(tint, 1, 3, true));
      if (this.sways) g.setAttribute('aSway', new THREE.InterleavedBufferAttribute(lean, 1, 3, true));
      const normal = new THREE.InterleavedBufferAttribute(lean, 3, 0, true);
      g.setAttribute('normal', normal);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.x, s.y, s.z), s.r);
      if (!keep) {
        const free = function () { this.array = null; };
        g.getAttribute('aTex').onUpload(free);
        tint.onUpload(free);
        // three.js works out the normal of what a ray hits, which nobody here asks for: it finds zeros where the array was
        lean.onUpload(function () { this.array = null; normal.getX = normal.getY = normal.getZ = normal.getW = () => 0; });
      }
      const mesh = new THREE.Mesh(g, material);
      if (this.sways && Rome.textures.swayDepth) mesh.customDepthMaterial = Rome.textures.swayDepth(); // the shadow moves with it
      const G = this._grades, grades = [], owners = this.owners;
      if (order) for (let i = 0; i < G.length; i += 2) grades.push({ from: G[i], colour: G[i + 1] });
      mesh.userData.colors = new ColourSets(base, order ? runsInOrder(grades, order).flatMap((q) => [q.from, q.colour]) : G, n);
      mesh.userData.owners = order ? runsInOrder(owners, order) : owners;
      if (order) mesh.userData.firm = this.firm;
      if (order) for (const f of this.flats) for (const h of f.hide) { const by = shiftInOrder(h[0], order); h[0] += by; h[1] += by; }
      if (this._folds.length) mesh.userData.folds = order ? runsInOrder([{ from: 0, mark: 0 }].concat(this._folds), order) : this._folds; // for render/picking.js
      if (this.hardCount) mesh.userData.collision = this.hard.slice(0, this.hardCount);
      if (this.wet.length) mesh.userData.wet = this.wet;
      if (this._store !== NONE && SPARE.length < SPARES) SPARE.push(this._store);
      this._store = NONE;
      this.pos = NONE.pos;
      this.count = 0;
      return mesh;
    }
  }

  /** The first `size` numbers of `a`, `per` to a triangle, with the runs of triangles in `order` one after another. */
  function inOrder(a, order, per, size) {
    const out = new a.constructor(size);
    let at = 0;
    for (let i = 0; i < order.length; i += 2) {
      out.set(a.subarray(order[i] * per, order[i + 1] * per), at);
      at += (order[i + 1] - order[i]) * per;
    }
    return out;
  }

  /** The list `runs`, { from, ... } by their first triangle, for a mesh whose triangles were put in `order`. */
  function runsInOrder(runs, order) {
    const out = [];
    let at = 0;
    for (let i = 0; i < order.length; i += 2) {
      const from = order[i], to = order[i + 1];
      let lo = 0, hi = runs.length; // the last run that starts at or before `from`
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (runs[m].from <= from) lo = m; else hi = m; }
      for (let k = lo; k < runs.length && runs[k].from < to; k++) {
        const end = k + 1 < runs.length ? runs[k + 1].from : Infinity;
        if (end > from) out.push(Object.assign({}, runs[k], { from: at + Math.max(0, runs[k].from - from) }));
      }
      at += to - from;
    }
    return out;
  }

  /** How many places triangle `i` is moved when the triangles are put in `order`. */
  function shiftInOrder(i, order) {
    let at = 0;
    for (let k = 0; k < order.length; k += 2) {
      if (i >= order[k] && i < order[k + 1]) return at - order[k];
      at += order[k + 1] - order[k];
    }
    return 0;
  }

  /** A colour channel, 0 to 1, as a 16-bit number. */
  function shade(v) {
    return v <= 0 ? 0 : v >= 1 ? 65535 : (v * 65535 + 0.5) | 0;
  }

  const FOOT_AO = 0.55;

  /** A ring of [x, z] points extruded from y = lo up to y = top. */
  function addPrism(mb, ring, lo, top, base, grade, roof) {
    const outward = Rome.geom.signedArea(ring) > 0 ? 1 : -1;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const nx = (b[1] - a[1]) * outward;
      const nz = -(b[0] - a[0]) * outward;
      // No model, so no baked occlusion: a wall simply darkens towards the ground it stands on.
      const a0 = [a[0], lo, a[1], FOOT_AO], b0 = [b[0], lo, b[1], FOOT_AO];
      const a1 = [a[0], top, a[1]], b1 = [b[0], top, b[1]];
      mb.tri(a0, b0, b1, nx, 0, nz, base, grade);
      mb.tri(a0, b1, a1, nx, 0, nz, base, grade);
    }
    const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      mb.tri(
        [ring[i][0], top, ring[i][1]], [ring[j][0], top, ring[j][1]], [ring[k][0], top, ring[k][1]],
        0, 1, 0, roof || base, grade
      );
    }
  }

  /** Paving of a square, by the record's `paving`. */
  const squareMat = {
    travertine: surf('travertine_paving'), marble: surf('marble'), basalt: surf('basalt_street'), gravel: surf('gravel'), sand: surf('openSpace'),
    kerb: surf('travertine'),
  };

  function addFootprint(mb, rec, terrain) {
    if (rec.type === 'plaza') {
      Rome.squares.draw(mb, rec, terrain, squareMat, gradeRgb[rec.grade] || gradeRgb['']);
      return;
    }
    if (rec.type === 'open') return; // a garden lies on the terrain as it is; world/vegetation.js plants it
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of rec.polygon) {
      const h = terrain.heightAt(p[0], p[1]);
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
    const open = rec.storeys === 0;
    const top = hi + (open ? 0.06 : Math.max(1, rec.storeys || 1) * STOREY_HEIGHT);
    addPrism(mb, rec.polygon, lo, top, open ? baseRgb.open : baseRgb.massing, gradeRgb[rec.grade] || gradeRgb[''],
      open ? null : baseRgb.roof);
  }

  /** Surfaces of a street: great blocks of basalt, paler for tracks and footways, small stones in a lane, travertine kerbs and stepping stones. */
  const damp = (key, tone) => { const s = surf(key), t = s.map((v) => v * tone); t.tex = s.tex; return t; };
  const roadMat = {
    carriage: surf('basalt_street'), lane: surf('lane_basalt'), track: surf('basalt_wear'), kerb: surf('travertine'),
    footway: surf('basalt_wear'), skirt: surf('basalt_street'), wall: surf('tufa'), bank: surf('ground'), stone: surf('travertine'),
    slab: surf('travertine'), gravel: surf('gravel'), earth: surf('ground'), rut: surf('gridLine'), shoulder: surf('sand'), gutter: damp('lane_basalt', 0.62), wet: damp('lane_basalt', 0.36), path: surf('footpath'), pathEdge: surf('footpath_edge'),
    ways: Object.fromEntries(Rome.footways.KEYS.map((k) => [k, surf(k)])), // laid by the owners of the houses
  };

  function addStreetPart(mb, part, terrain) {
    Rome.roads.drawPiece(mb, part, terrain, roadMat, gradeRgb[part.record.grade] || gradeRgb['']);
  }

  function addJunction(mb, junction, terrain) {
    Rome.roads.drawJunction(mb, junction.node, terrain, roadMat, gradeRgb[junction.record.grade] || gradeRgb['']);
  }

  /** Gives point `p` the occlusion baked for corner `k` of a model part (tools/models/convert.py), if it has any. */
  function lit(p, ao, k) {
    if (ao) p[3] = ao[k] / 255;
    return p;
  }

  const DRAPE_LIFT = 0.7; // clear of the ground mesh, whose triangles differ from heightAt between grid points

  /** The level of a model: L1 (a tenth of the triangles) in a chunk drawn at mid or far detail (render/lod.js), else L0. */
  function modelLevel(mb, model) {
    return mb.detail && mb.detail !== 'near' && model.L1 ? 'L1' : 'L0';
  }

  /**
   * A model from data/models placed at (x, y, z) and turned by `headingDeg`
   * (degrees from north, positive towards east), coloured from the palette.
   * With `terrain`, each vertex stands on the ground below it instead of on
   * the ground at the origin (paving that runs over uneven ground).
   */
  function addModel(mb, parts, x, y, z, headingDeg, grade, terrain) {
    const h = (headingDeg * Math.PI) / 180;
    const c = Math.cos(h), s = Math.sin(h);
    const clay = Rome.blockfill.kit.tileOf('monument', Rome.blocks.h2(Math.round(x), Math.round(z), 5)); // every monument has a clay of its own on its roofs
    for (const part of parts) {
      const base = surf(part.key === 'tile' ? clay : part.key);
      const p = part.positions, orn = part.ornament; // painted marble (world/polychromy.js)
      const v = (i) => {
        const px = p[i * 3], pz = p[i * 3 + 2];
        const wx = x + px * c - pz * s, wz = z + px * s + pz * c;
        const q = [wx, (terrain ? terrain.heightAt(wx, wz) + DRAPE_LIFT : y) + p[i * 3 + 1], wz];
        if (orn) { q[5] = orn[i * 2]; q[6] = orn[i * 2 + 1]; }
        return q;
      };
      const ix = part.indices, ao = part.ao;
      mb.mark = (part.mark || (part.room ? Rome.shoplife.MARK.hall : 0)) // the rooms of a building one can walk about in
        + (orn ? Rome.ornament.MARK : 0);
      for (let k = 0; k < ix.length; k += 3) mb.raw(lit(v(ix[k]), ao, k), lit(v(ix[k + 1]), ao, k + 1), lit(v(ix[k + 2]), ao, k + 2), base, grade);
      mb.mark = 0;
    }
  }

  const INTERIOR_STEP = 1500; // corners (a third as many triangles) of an interior or a landmark's model added in one step

  /** A part of a model as pieces of INTERIOR_STEP corners, for building it in steps. */
  function* cut(part) {
    if (part.indices.length <= INTERIOR_STEP) { yield part; return; }
    for (let k = 0; k < part.indices.length; k += INTERIOR_STEP) {
      yield Object.assign({}, part, { indices: part.indices.subarray(k, k + INTERIOR_STEP), ao: part.ao && part.ao.subarray(k, k + INTERIOR_STEP) });
    }
  }

  /**
   * What stands in the rooms of landmark `rec` (world/interiors.js), as a mesh of its own: solid, and picked as the landmark.
   * A generator like chunkMeshSteps: it yields after every few hundred triangles and returns the mesh. `parts` is any iterable.
   */
  function* interiorMeshSteps(rec, parts, terrain, material, emitters) {
    const mb = new MeshBuilder(), [x, z] = rec.position, y = terrain.heightAt(x, z), grade = gradeRgb[rec.grade] || gradeRgb[''];
    mb.owner('landmarks', rec.id);
    mb.solid = true;
    for (const part of parts) {
      for (const piece of cut(part)) {
        addModel(mb, [piece], x, y, z, rec.headingDeg || 0, grade);
        yield;
      }
    }
    const mesh = mb.build(material);
    mesh.userData.emitters = emitters;
    return mesh;
  }

  /**
   * Landmark `rec` in steps, since one great monument takes longer than a frame: a generator that yields every
   * INTERIOR_STEP corners of its model and between the parts of its foundation.
   */
  function* landmarkSteps(mb, rec, terrain) {
    const [x, z] = rec.position;
    const y = terrain.heightAt(x, z);
    const model = Rome.models.get(rec.modelId);
    if (model && model.L0) {
      if (Rome.emitters && mb.detail !== 'far') Rome.emitters.landmark(mb, rec, model, x, y, z, rec.headingDeg || 0);
      for (const part of Rome.modelPlants.keep(rec, model[modelLevel(mb, model)], terrain.plan)) {
        for (const piece of cut(part)) {
          addModel(mb, [piece], x, y, z, rec.headingDeg || 0, gradeRgb[rec.grade] || gradeRgb[''], rec.drape ? terrain : null);
          yield;
        }
      }
      if (Rome.seating) Rome.seating.draw(mb, rec, x, y, z, rec.headingDeg || 0, gradeRgb[rec.grade] || gradeRgb[''], surf);
      yield;
      if (!rec.drape) yield* Rome.foundations.drawSteps(mb, rec, terrain, surf(Rome.foundations.debug ? 'gapDebug' : 'travertine'), gradeRgb[rec.grade] || gradeRgb[''], surf);
      return;
    }
    addMarker(mb, x, y, z, gradeRgb[rec.grade] || gradeRgb['']);
    if (Array.isArray(rec.planned)) addFrame(mb, rec, terrain, gradeRgb[rec.grade] || gradeRgb['']);
  }

  /**
   * The sign for a landmark that is confirmed but has no model yet: a slim
   * pillar with a diamond floating above it, tall enough to be seen over the
   * rooftops from far off. It is part of the chunk's merged mesh, and goes
   * away on its own when the record's model id names a loaded model.
   */
  const MARKER = { half: 0.8, pillar: 48, gap: 3, diamondHalf: 5, diamondWidth: 3.5 };
  function addMarker(mb, x, y, z, grade) {
    const r = MARKER.half;
    const ring = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
    addPrism(mb, ring, y - 1, y + MARKER.pillar, baseRgb.marker, grade);
    const cy = y + MARKER.pillar + MARKER.gap + MARKER.diamondHalf;
    const w = MARKER.diamondWidth, h = MARKER.diamondHalf;
    const eq = [[x + w, cy, z], [x, cy, z + w], [x - w, cy, z], [x, cy, z - w]];
    for (let i = 0; i < 4; i++) {
      const a = eq[i], b = eq[(i + 1) % 4];
      const nx = (a[0] + b[0]) / 2 - x, nz = (a[2] + b[2]) / 2 - z;
      mb.tri(a, b, [x, cy + h, z], nx, 1, nz, baseRgb.marker, grade);
      mb.tri(a, b, [x, cy - h, z], nx, -1, nz, baseRgb.marker, grade);
    }
  }

  /**
   * The size of a landmark without a model (`planned`): posts along the edge of the ground it would take, with a level
   * rail over them. The rail of a large one clears the houses that stand there now; that of a small one stays low.
   */
  const FRAME = { half: 0.4, rail: 0.8, apart: 60, small: 30, low: 9, high: 26 };
  function addFrame(mb, rec, terrain, grade) {
    const [across, deep] = rec.planned, ring = Rome.geom.turnedRect(rec.position, across, deep, rec.headingDeg), r = FRAME.half;
    const top = Math.max(...ring.map((p) => terrain.heightAt(p[0], p[1]))) + (Math.max(across, deep) < FRAME.small ? FRAME.low : FRAME.high);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / FRAME.apart));
      for (let k = 0; k < n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
        addPrism(mb, Rome.geom.turnedRect([x, z], 2 * r, 2 * r, rec.headingDeg), terrain.heightAt(x, z) - 1, top, baseRgb.marker, grade);
      }
      const side = i % 2 ? [2 * r, long] : [long, 2 * r];
      addPrism(mb, Rome.geom.turnedRect([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], side[0], side[1], rec.headingDeg), top - FRAME.rail, top, baseRgb.marker, grade);
    });
  }

  const WALL_LIFT = 0.3; // clear of the ground, whose triangles the strip does not follow
  /** Length of a dash and of the dash plus its gap, by the wall's state. */
  const WALL_DASH = { absorbed: [15, 20], gone: [5, 15] };
  const K04 = 'K04_wall_gate';
  const BAY = 4; // length of a K04 tiling bay, m
  const SINK = -0.99; // model heights at or below this are the plinth that goes down to the ground

  /**
   * A K04 part laid along a straight run of wall: model X is stretched over
   * `len` from `a` along `dir`, model Z (out of the wall is -Z) lies to the
   * right of the run, so the faces look out of the city. The top stays level
   * over the piece at `level` while the foot of every corner follows the ground;
   * heights above the ground are scaled by `hscale`.
   */
  function addWallModel(mb, parts, a, dir, len, level, hscale, grade, terrain) {
    const outx = dir[1], outz = -dir[0];
    for (const part of parts) {
      const base = surf(part.key);
      const p = part.positions;
      const v = (i) => {
        const along = (p[i * 3] / BAY) * len, out = -p[i * 3 + 2], h = p[i * 3 + 1];
        const wx = a[0] + dir[0] * along + outx * out, wz = a[1] + dir[1] * along + outz * out;
        return [wx, h <= SINK ? terrain.heightAt(wx, wz) - WALL_LIFT : level + h * hscale, wz];
      };
      const ix = part.indices, ao = part.ao;
      for (let k = 0; k < ix.length; k += 3) mb.raw(lit(v(ix[k]), ao, k), lit(v(ix[k + 1]), ao, k + 1), lit(v(ix[k + 2]), ao, k + 2), base, grade);
    }
  }

  /** Lamps on the four corners of a gate's passage, both sides of the wall: [m from its middle along the wall, m out], by K04 part. */
  const GATE_LAMPS = {
    gate_towers: [2.85, 3.3], gate_tower: [2.85, 2.9], gate_double: [2.85, 3.3], gate_aqueduct: [2.85, 2.55],
    gate_arch_single: [3.1, 2.7], gate_arch_triple: [3.1, 2.5], gate_agger: [2.85, 2.3],
  };

  /** True for the pieces of an absorbed wall that survive as a fragment: short runs, picked by position. */
  function isFragment(part) {
    const cell = Math.floor(part.from / 25);
    let h = 17;
    for (const c of part.record.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    h = Math.imul(h ^ (cell * 2654435761), 2246822519) >>> 0;
    return (h % 100) < 30 && part.from - cell * 25 < 10;
  }

  /**
   * One piece of a city wall. A standing wall is the K04 bay at the record's
   * height (the earth bank of an agger is left out: houses stand there); an absorbed one is dashes on
   * the ground with a few broken fragments; a vanished one only short dashes.
   * Without the model it is a flat strip on the ground.
   */
  function addWallPart(mb, part, terrain) {
    const { a, b, record } = part;
    const model = Rome.models.get(K04);
    const grade = gradeRgb[record.grade] || gradeRgb[''];
    const len = part.hi - part.lo;
    if (model && (record.state === 'standing' || (record.state === 'absorbed' && isFragment(part)))) {
      const start = [a[0] + part.dir[0] * part.lo, a[1] + part.dir[1] * part.lo];
      const mid = [start[0] + part.dir[0] * len / 2, start[1] + part.dir[1] * len / 2];
      const level = terrain.heightAt(mid[0], mid[1]);
      const standing = record.state === 'standing';
      const hscale = standing ? Math.max(0.3, (record.height || 10) / 10) : 1;
      mb.solid = true;
      addWallModel(mb, model[standing ? 'wall_bay_0400' : 'wall_stump_0400'], start, part.dir, len, level, hscale, grade, terrain);
      mb.solid = false;
      return;
    }
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (seg === 0) return;
    const dash = WALL_DASH[record.state];
    if (dash && (part.from + seg / 2) % dash[1] > dash[0]) return;
    const half = Math.max(record.width || 4, 4) / 2;
    const ox = (-(b[1] - a[1]) / seg) * half;
    const oz = ((b[0] - a[0]) / seg) * half;
    const v = (x, z) => [x, terrain.heightAt(x, z) + WALL_LIFT, z];
    const p0 = v(a[0] + ox, a[1] + oz), p1 = v(a[0] - ox, a[1] - oz);
    const p2 = v(b[0] + ox, b[1] + oz), p3 = v(b[0] - ox, b[1] - oz);
    mb.tri(p0, p1, p2, 0, 1, 0, baseRgb.wallLine, grade);
    mb.tri(p1, p3, p2, 0, 1, 0, baseRgb.wallLine, grade);
  }

  /**
   * A gate: the K04 part of its design, in the frame CityPlan gives it (in the line of its
   * wall, or square to the road through it), on the ground; or, if it is absorbed or gone (or the model is
   * missing), an outline 12 m square on the ground, cut in four to lie on it.
   */
  function addGate(mb, gate, terrain) {
    const rec = gate.record;
    const [x, z] = gate.at;
    const grade = gradeRgb[rec.grade] || gradeRgb[''];
    const model = Rome.models.get(K04);
    const parts = model && model[gate.design.model];
    if (parts && Rome.schema.gateShown(rec)) {
      mb.solid = true;
      addGateModel(mb, parts, [x, z], gate.dir, terrain.heightAt(x, z), grade, terrain);
      if (gate.design.on && model[gate.design.on]) addGateModel(mb, model[gate.design.on], [x, z], gate.dir, terrain.heightAt(x, z), grade, terrain);
      mb.solid = false;
      const lamps = GATE_LAMPS[gate.design.model];
      if (lamps && Rome.emitters.oilLamp) for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const lx = x + gate.dir[0] * s * lamps[0] + gate.dir[1] * t * lamps[1], lz = z + gate.dir[1] * s * lamps[0] - gate.dir[0] * t * lamps[1];
        Rome.emitters.oilLamp(mb, lx, Math.max(terrain.heightAt(x, z), terrain.heightAt(lx, lz)) + 2.7, lz, 1.4, surf, grade);
      }
      return;
    }
    const r = 6;
    const v = (px, pz) => [px, terrain.heightAt(px, pz) + WALL_LIFT + 0.04, pz];
    const c = v(x, z);
    const ring = [v(x - r, z - r), v(x + r, z - r), v(x + r, z + r), v(x - r, z + r)];
    for (let i = 0; i < 4; i++) mb.tri(c, ring[i], ring[(i + 1) % 4], 0, 1, 0, baseRgb.marker, grade);
  }

  /** A gate part at `at`, its X along `dir`, out of the city to the left of that direction. */
  function addGateModel(mb, parts, at, dir, level, grade, terrain) {
    const outx = dir[1], outz = -dir[0];
    for (const part of parts) {
      const base = surf(part.key);
      const p = part.positions;
      const v = (i) => {
        const along = p[i * 3], out = -p[i * 3 + 2], h = p[i * 3 + 1];
        const wx = at[0] + dir[0] * along + outx * out, wz = at[1] + dir[1] * along + outz * out;
        return [wx, h <= SINK ? terrain.heightAt(wx, wz) - WALL_LIFT : level + h, wz];
      };
      const ix = part.indices, ao = part.ao;
      for (let k = 0; k < ix.length; k += 3) mb.raw(lit(v(ix[k]), ao, k), lit(v(ix[k + 1]), ao, k + 1), lit(v(ix[k + 2]), ao, k + 2), base, grade);
    }
  }

  const ARCH_SIDES = 8; // per half circle, as in the Blender design rules
  const CHANNEL_HEIGHT = 1.9; // one covered channel, floor to top of its cover
  const STACKED_HEIGHT = 1.55; // each further channel stacked on the first, as in kit K03
  const WALL = 0.3; // thickness of the channel walls, which show in the inspection shafts
  const IMPOST = 0.3; // height of an impost or string course, as in kit K03
  const PROUD = 0.15; // how far it stands out from the masonry
  const SLAB = 0.12; // cover slabs rest on the walls
  const DEPTH = 0.7; // water in the specus
  const CROWN = 0.7; // masonry between the crown of an arch and the top of its tier
  const JOINT = 0.02; // half the joint between two cover slabs
  /** Inspection shafts in the cover: one every 240 Roman feet, as on the underground lines (world/waterworks.js). */
  const SHAFT = { every: 71, from: 35, length: 1.3, half: 0.45, curb: 0.22, rise: 0.3, lid: 0.12 };

  /** How far along `record`'s line the point `p` on it lies, or -1 if it is not on it (the arcades past the map edge). */
  function distanceAlong(record, p) {
    const pts = record.points;
    let done = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dz);
      if (!len) continue;
      const s = ((p[0] - pts[i][0]) * dx + (p[1] - pts[i][1]) * dz) / len;
      if (s > -0.01 && s < len + 0.01 && Math.abs((p[0] - pts[i][0]) * dz - (p[1] - pts[i][1]) * dx) / len < 0.01) return done + s;
      done += len;
    }
    return -1;
  }

  /** True for the bay that holds an inspection shaft. */
  function hasShaft(bay, half) {
    if (bay.first || bay.last || half < 0.7) return false;
    const a = distanceAlong(bay.record, bay.a), b = distanceAlong(bay.record, bay.b);
    if (a < 0 || b < 0) return false;
    const nth = (d) => Math.floor((d - SHAFT.from) / SHAFT.every);
    return nth(b) > nth(a) && nth(b) >= 0;
  }

  const deepestOf = new WeakMap();

  /** The greatest height of a stretch's channel floor above the ground under it. */
  function deepest(record, terrain) {
    if (deepestOf.has(record)) return deepestOf.get(record);
    const total = Rome.geom.pathLength(record.points);
    let most = 0;
    if (Number.isFinite(record.levelStart) && Number.isFinite(record.levelEnd)) {
      const steps = Math.max(1, Math.ceil(total / 10));
      for (let i = 0; i <= steps; i++) {
        const p = Rome.geom.pointAlong(record.points, (total * i) / steps);
        const level = record.levelStart + ((record.levelEnd - record.levelStart) * i) / steps;
        most = Math.max(most, level - terrain.heightAt(p[0], p[1]));
      }
    }
    deepestOf.set(record, most);
    return most;
  }

  /**
   * One bay of an aqueduct above ground, in plain geometry: half a pier at
   * each end, an arch between them and the covered channels on top. The half
   * piers of two bays meet in one whole pier, which stands on the corner
   * where the line turns. A bay too low for an arch, or a substruction, is a
   * solid wall. The modelled bays of kit K3 replace this once models can be
   * loaded.
   *
   * Heights are measured down from the channel, so the tops of the tiers and
   * the crowns of the arches run on from bay to bay whatever the ground does;
   * only the piers grow and shrink with it.
   *
   * Works in the bay's own frame: s along the run from a (0) to b (len),
   * t across it, y up.
   */
  function addAqueductBay(mb, bay, terrain) {
    const { a, b, record } = bay;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len === 0) return;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    const half = (record.width || 2) / 2;
    const base = surf(P[record.facing] !== undefined ? record.facing : 'tufa');
    const grade = gradeRgb[record.grade] || gradeRgb[''];
    const at = (s, y, t) => [a[0] + ux * s - uz * t, y, a[1] + uz * s + ux * t];
    // A flat four-sided face, given the way it looks.
    const quad = (p, q, r, w, n) => {
      mb.tri(p, q, r, n[0], n[1], n[2], base, grade);
      mb.tri(p, r, w, n[0], n[1], n[2], base, grade);
    };
    const side = (t) => [-uz * t, 0, ux * t];
    const along = (d) => [ux * d, 0, uz * d];

    const groundA = terrain.heightAt(a[0], a[1]);
    const groundB = terrain.heightAt(b[0], b[1]);
    const ground = Math.min(groundA, groundB, terrain.heightAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2));
    const foot = ground - 1; // below the lowest ground, so slopes show no gap
    // With no surveyed level the channel is put a nominal 6 m above the ground.
    const floorA = Number.isFinite(bay.levelA) ? bay.levelA : ground + 6;
    const floorB = Number.isFinite(bay.levelB) ? bay.levelB : ground + 6;
    const floor = Math.min(floorA, floorB);
    const waters = Math.max(1, String(record.carries || '').split(',').length);
    const channels = record.channelRise > 0 ? waters * record.channelRise : CHANNEL_HEIGHT + (waters - 1) * STACKED_HEIGHT;
    const topA = floorA + channels;
    const topB = floorB + channels;
    // Where the ground stands above the whole channel there is nothing to see.
    if (topA <= groundA && topB <= groundB) return;

    // The channels: two sides, a cover of slabs and, at an open end of a run, an
    // end wall. The water runs under the cover; it shows in the inspection
    // shafts, and the last bay of a run lets it out over a lip and down to the
    // ground.
    for (const t of [half, -half]) {
      quad(at(0, floor, t), at(len, floor, t), at(len, topB, t), at(0, topA, t), side(t));
    }
    const wb = mb.water;
    wb.flow = [ux, uz];
    const wbase = surf('water');
    const cap = surf('travertine');
    const yF = (s) => floorA + ((floorB - floorA) * s) / len;
    const yT = (s) => topA + ((topB - topA) * s) / len;
    const rise = (s) => yT(s) - topA;
    const q2 = (b2, m, p, q, r, w, n) => {
      b2.tri(p, q, r, n[0], n[1], n[2], m, grade);
      b2.tri(p, r, w, n[0], n[1], n[2], m, grade);
    };
    // A block from s0 to s1 and t0 to t1, y0 to y1, its heights lifted by dy(s). Ends are optional: true for both, or [at s0, at s1].
    const box = (s0, s1, t0, t1, y0, y1, m, dy, ends) => {
      const f = dy || (() => 0);
      const v = (s, y, t) => at(s, y + f(s), t);
      q2(mb, m, v(s0, y1, t0), v(s1, y1, t0), v(s1, y1, t1), v(s0, y1, t1), [0, 1, 0]);
      q2(mb, m, v(s0, y0, t1), v(s1, y0, t1), v(s1, y0, t0), v(s0, y0, t0), [0, -1, 0]);
      q2(mb, m, v(s0, y0, t1), v(s1, y0, t1), v(s1, y1, t1), v(s0, y1, t1), side(1));
      q2(mb, m, v(s0, y0, t0), v(s1, y0, t0), v(s1, y1, t0), v(s0, y1, t0), side(-1));
      if (ends === true || (ends && ends[1])) q2(mb, m, v(s1, y0, t0), v(s1, y0, t1), v(s1, y1, t1), v(s1, y1, t0), along(1));
      if (ends === true || (ends && ends[0])) q2(mb, m, v(s0, y0, t0), v(s0, y0, t1), v(s0, y1, t1), v(s0, y1, t0), along(-1));
    };
    // At a corner the bay before ends square to its own heading, which leaves a wedge open on the outside of the turn.
    // `wedge` closes it between two heights, `reach` out from the axis; the masonry, the cover and every band need one.
    let wedge = () => {};
    if (bay.turnFrom) {
      const px = bay.turnFrom[0], pz = bay.turnFrom[1];
      const cross = px * uz - pz * ux;
      if (Math.abs(cross) > 0.01) {
        wedge = (y0, y1, reach, m) => {
          const out = cross > 0 ? -reach : reach;
          const p = [a[0] - pz * out, a[1] + px * out];
          const q = [a[0] - uz * out, a[1] + ux * out];
          const n = [(p[0] + q[0]) / 2 - a[0], 0, (p[1] + q[1]) / 2 - a[1]];
          q2(mb, m, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], n);
          mb.tri([a[0], y1, a[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], 0, 1, 0, m, grade);
          mb.tri([a[0], y0, a[1]], [p[0], y0, p[1]], [q[0], y0, q[1]], 0, -1, 0, m, grade);
        };
      }
    }
    const outer = [!!bay.first, !!bay.last]; // the bands are closed where a run stops
    // The cover: slabs about 1.35 m long, each a shade of its own, with the bed showing dark in the joints. The slabs at the
    // ends of a bay keep the plain shade, because two of them overlap on the inside of a corner. Far off it is one slab.
    const cover = surf('aqueduct_cover');
    const far = mb.detail === 'far';
    const shaft = !far && hasShaft(bay, half);
    const g0 = len / 2 - SHAFT.length / 2, g1 = len / 2 + SHAFT.length / 2;
    const gt = Math.min(SHAFT.half, half - SHAFT.curb - 0.1);
    const lay = (s0, s1, t0, t1, ends) => {
      if (far) return box(s0, s1, t0, t1, topA, topA + SLAB, cover, rise, outer);
      const bed = cover.map((c) => c * 0.3);
      bed.tex = cover.tex;
      q2(mb, bed, at(s0, yT(s0), t0), at(s1, yT(s1), t0), at(s1, yT(s1), t1), at(s0, yT(s0), t1), [0, 1, 0]);
      const n = Math.max(1, Math.round((s1 - s0) / 1.35));
      for (let i = 0; i < n; i++) {
        const plain = (s0 === 0 && i === 0) || (s1 === len && i === n - 1);
        const mid = at(s0 + ((s1 - s0) * (i + 0.5)) / n, 0, (t0 + t1) / 2);
        const f = Math.sin(mid[0] * 12.9898 + mid[2] * 78.233) * 43758.5453;
        const shade = plain ? 1 : 0.86 + 0.18 * (f - Math.floor(f));
        const m = cover.map((c) => c * shade);
        m.tex = cover.tex;
        box(s0 + ((s1 - s0) * i) / n + (i || ends[0] ? JOINT : 0), s0 + ((s1 - s0) * (i + 1)) / n - (i < n - 1 || ends[1] ? JOINT : 0),
          t0, t1, topA, topA + SLAB, m, rise, true);
      }
    };
    if (!shaft) lay(0, len, -half, half, [false, false]);
    else {
      lay(0, g0, -half, half, [false, true]);
      lay(g1, len, -half, half, [true, false]);
      lay(g0, g1, gt, half, [true, true]);
      lay(g0, g1, -half, -gt, [true, true]);
      // The shaft: a stone curb round a small opening, a lid pushed half off it, and four walls down into the water.
      const c0 = topA + SLAB - 0.03, c1 = topA + SLAB + SHAFT.rise, k = SHAFT.curb;
      box(g0 - k, g0, -gt - k, gt + k, c0, c1, cap, rise, true);
      box(g1, g1 + k, -gt - k, gt + k, c0, c1, cap, rise, true);
      box(g0, g1, gt, gt + k, c0, c1, cap, rise, false);
      box(g0, g1, -gt - k, -gt, c0, c1, cap, rise, false);
      box(g0 + SHAFT.length * 0.62, g1 + k + 0.35, -gt - k * 0.6, gt + k * 0.6, c1, c1 + SHAFT.lid, cover, rise, true);
      const lip = (s, t) => at(s, topA + rise(s) + SLAB, t).concat(0.75);
      const deep = (s, t) => at(s, yF(s) + DEPTH - 0.1, t).concat(0.2);
      for (const t of [gt, -gt]) quad(deep(g0, t), deep(g1, t), lip(g1, t), lip(g0, t), side(-t));
      quad(deep(g0, -gt), deep(g0, gt), lip(g0, gt), lip(g0, -gt), along(1));
      quad(deep(g1, -gt), deep(g1, gt), lip(g1, gt), lip(g1, -gt), along(-1));
      q2(wb, wbase, at(g0, yF(g0) + DEPTH, -gt), at(g1, yF(g1) + DEPTH, -gt), at(g1, yF(g1) + DEPTH, gt), at(g0, yF(g0) + DEPTH, gt), [0, 1, 0]);
    }
    wedge(topA, topA + SLAB, half, cover);
    // The cornice under the slabs.
    box(0, len, half, half + PROUD, topA - 0.2, topA, cap, rise, outer);
    box(0, len, -half - PROUD, -half, topA - 0.2, topA, cap, rise, outer);
    wedge(topA - 0.2, topA, half + PROUD, cap);
    if (bay.first) quad(at(0, foot, -half), at(0, foot, half), at(0, topA, half), at(0, topA, -half), along(-1));
    if (bay.last) {
      // The end wall has a slot; the water leaves over a stone lip and falls to the ground.
      const sl = 0.3, y0 = floorB + 0.3, y1 = floorB + 0.9;
      quad(at(len, foot, -half), at(len, foot, half), at(len, y0, half), at(len, y0, -half), along(1));
      quad(at(len, y1, -half), at(len, y1, half), at(len, topB, half), at(len, topB, -half), along(1));
      quad(at(len, y0, sl), at(len, y0, half), at(len, y1, half), at(len, y1, sl), along(1));
      quad(at(len, y0, -half), at(len, y0, -sl), at(len, y1, -sl), at(len, y1, -half), along(1));
      quad(at(len, y0, -sl), at(len + 0.6, y0, -sl), at(len + 0.6, y0, sl), at(len, y0, sl), [0, 1, 0]);
      // Inside the slot, dark: its back, sides and top.
      const dark = (s, y, t) => at(s, y, t).concat(0.15);
      quad(dark(len - 0.3, y0, -sl), dark(len - 0.3, y0, sl), dark(len - 0.3, y1, sl), dark(len - 0.3, y1, -sl), along(1));
      for (const t of [sl, -sl]) quad(dark(len - 0.3, y0, t), dark(len, y0, t), dark(len, y1, t), dark(len - 0.3, y1, t), side(-t));
      quad(dark(len - 0.3, y1, -sl), dark(len, y1, -sl), dark(len, y1, sl), dark(len - 0.3, y1, sl), [0, -1, 0]);
      const wy = y0 + 0.08, ww = 0.26;
      q2(wb, wbase, at(len - 0.3, wy, -ww), at(len + 0.6, wy, -ww), at(len + 0.6, wy, ww), at(len - 0.3, wy, ww), [0, 1, 0]);
      const end = at(len + 0.6, 0, 0);
      const gy = terrain.heightAt(end[0], end[2]) + 0.05;
      if (gy < wy) {
        q2(wb, wbase, at(len + 0.6, gy, -ww), at(len + 0.6, gy, ww), at(len + 0.6, wy, ww), at(len + 0.6, wy, -ww), along(1));
        q2(wb, wbase, at(len + 0.6, gy, -ww), at(len + 0.6, gy, ww), at(len + 0.6, wy, ww), at(len + 0.6, wy, -ww), along(-1));
      }
    }

    wedge(foot, topA, half, base);

    const wall = () => {
      for (const t of [half, -half]) quad(at(0, foot, t), at(len, foot, t), at(len, floor, t), at(0, floor, t), side(t));
    };
    if (record.structure !== 'arcade') return wall();

    const hp = Math.min(record.pier || len * 0.3, len * 0.6) / 2; // half a pier
    const span = len - 2 * hp;
    const radius = span / 2;
    // The record gives the tiers at the deepest part of its line, and that
    // depth shared among them is the height of a tier. Where the ground rises
    // there is room for fewer, down to one. A tier is never lower than an
    // arch, the masonry over its crown and 3 m of pier.
    const tierHeight = Math.max(radius + CROWN + 3, deepest(record, terrain) / Math.max(1, record.tiers || 1));
    const clear = floor - ground;
    const tiers = Math.max(1, Math.min(record.tiers || 1, Math.floor(clear / tierHeight + 0.25)));
    const levelOf = (k) => (k === 0 ? ground : floor - (tiers - k) * tierHeight);
    // The lowest arch is a half circle on piers of whatever height is left.
    // With less than half a metre of pier it is flattened, and below half its
    // proper rise the bay is a wall.
    const room = (tiers === 1 ? floor : levelOf(1)) - ground - CROWN;
    const lowest = Math.min(radius, room - 0.5);
    if (lowest < radius / 2) return wall();

    const ledges = []; // [height, how far out], from the top down
    let crown = 0;
    for (let k = 0; k < tiers; k++) {
      const lo = k === 0 ? foot : levelOf(k);
      const hi = k === tiers - 1 ? floor : levelOf(k + 1);
      const up = k === 0 ? lowest : radius;
      const spring = hi - CROWN - up;
      // Curve of the arch from one pier (s = hp) to the next (s = len - hp).
      const curve = [];
      for (let i = 0; i <= ARCH_SIDES; i++) {
        const ang = (Math.PI * i) / ARCH_SIDES;
        curve.push([hp + radius * (1 - Math.cos(ang)), spring + up * Math.sin(ang)]);
      }
      // The impost on each pier at the springing and the string course at the top of the tier.
      box(0, hp + PROUD, -half - PROUD, half + PROUD, spring - IMPOST, spring, cap, null, [outer[0], true]);
      box(len - hp - PROUD, len, -half - PROUD, half + PROUD, spring - IMPOST, spring, cap, null, [true, outer[1]]);
      box(0, len, half, half + PROUD, hi - IMPOST, hi, cap, null, outer);
      box(0, len, -half - PROUD, -half, hi - IMPOST, hi, cap, null, outer);
      wedge(spring - IMPOST, spring, half + PROUD, cap);
      wedge(hi - IMPOST, hi, half + PROUD, cap);
      for (const t of [half, -half]) {
        // The two half piers, then the wall above the arch.
        quad(at(0, lo, t), at(hp, lo, t), at(hp, hi, t), at(0, hi, t), side(t));
        quad(at(len - hp, lo, t), at(len, lo, t), at(len, hi, t), at(len - hp, hi, t), side(t));
        for (let i = 0; i < ARCH_SIDES; i++) {
          const p = curve[i], q = curve[i + 1];
          quad(at(p[0], p[1], t), at(q[0], q[1], t), at(q[0], hi, t), at(p[0], hi, t), side(t));
        }
      }
      // Under the arch: the two jambs and the soffit, which looks inward.
      quad(at(hp, lo, -half), at(hp, lo, half), at(hp, spring, half), at(hp, spring, -half), along(1));
      quad(at(len - hp, lo, -half), at(len - hp, lo, half), at(len - hp, spring, half), at(len - hp, spring, -half),
        along(-1));
      for (let i = 0; i < ARCH_SIDES; i++) {
        const p = curve[i], q = curve[i + 1];
        const mid = (p[0] + q[0]) / 2 - len / 2;
        quad(at(p[0], p[1], -half), at(q[0], q[1], -half), at(q[0], q[1], half), at(p[0], p[1], half),
          [-ux * mid, spring - (p[1] + q[1]) / 2 - 0.01, -uz * mid]);
      }
      // The top of a lower tier shows through the arch above it.
      if (k < tiers - 1) {
        quad(at(hp, hi, -half), at(len - hp, hi, -half), at(len - hp, hi, half), at(hp, hi, half), [0, 1, 0]);
      }
      ledges.unshift([hi - IMPOST, PROUD], [spring - IMPOST, PROUD]);
      if (k === 0) crown = spring + up;
    }
    if (Rome.emitters) Rome.emitters.leak(mb, at, { len, half, pier: hp, base, floor, ledges, crown }, terrain, surf, grade); // some of them do
  }

  /** Derived sources whose floors lie on the ground; the quarters (world/blocks.js) mark theirs themselves. */
  const PAINTED_SOURCES = new Set(['surrounds', 'yards', 'farms', 'cartyards']);

  /** Made from records of their own, or part of a bridge, a canal or an aqueduct: nothing a person clears away with the brush. */
  const KEPT_SOURCES = new Set(['waterworks', 'canals', 'drains', 'decor', 'planting', 'props']);

  /** Surfaces of a farm that are no building, unless marked `small` (its doors and window frames), and those of the ground of farms and yards. */
  const LOOSE = /^(foliage_(shrub|vine|osier)|hay|tufa|timber)$/, FLOOR = /^(field_|crop_|pasture|vine_|trampled)/;

  /**
   * `piece` of the source `name` without what a person cleared away (`plan.cleared`, plan/groundpaint.js): trees and loose
   * things that stand in cleared ground, and where houses go too, those (world/blocks.js draws a bare plot for item
   * type `x`) and the sheds of farms and yards. Floors stay: the ground is cut under them. The hedges, fences, vines and hay of a
   * farm are loose things (`LOOSE`), its beds and furrows are floors. The plants of the monuments' models: world/modelplants.js.
   */
  function weeded(piece, plan, name) {
    const gone = plan && plan.cleared, s = plan && plan.chunkSize;
    if (!gone || KEPT_SOURCES.has(name)) return piece;
    const x0 = plan.bounds.minX + piece.col * s, z0 = plan.bounds.minZ + piece.row * s;
    if (!gone.touches(x0 - 20, z0 - 20, x0 + s + 20, z0 + s + 20)) return piece;
    const level = (x, z) => gone.at(x, z);
    const own = name === 'statues' ? new Set(plan.records('statues').map((r) => r.id)) : null;
    const sheds = name === 'farms' || name === 'cartyards';
    let changed = false;
    const items = [];
    for (const it of piece.items) {
      let keep = true;
      if (it.byHand) { items.push(it); continue; } // a tomb of its own (world/tombs.js)
      if (it.t === 'b' || it.t === 'v') {
        const c = Rome.geom.centroid(it.b.lot.ring);
        if (level(c[0], c[1]) === 2) { items.push({ t: 'x', b: it.b }); changed = true; continue; }
      } else if (it.t === 'a') keep = level((it.p[0] + it.q[0]) / 2, (it.p[1] + it.q[1]) / 2) !== 2;
      else if (it.t === 'l') keep = !level(it.p[0], it.p[1]);
      else if (it.v) {
        if (sheds && (it.solid || !FLOOR.test(it.k))) {
          const on = level((it.v[0][0] + it.v[1][0] + it.v[2][0]) / 3, (it.v[0][2] + it.v[1][2] + it.v[2][2]) / 3);
          keep = !(on === 2 || (on && name === 'farms' && !it.small && LOOSE.test(it.k)));
        }
      }
      else if (it.o) keep = !level(it.o[0], it.o[2]);
      else if (Number.isFinite(it.x) && Number.isFinite(it.z)) keep = (own && own.has(it.id)) || !level(it.x, it.z);
      if (keep) items.push(it); else changed = true;
    }
    if (!changed) return piece;
    const out = Object.create(piece);
    Object.defineProperty(out, 'items', { value: items, writable: true, enumerable: true, configurable: true });
    return out;
  }

  /**
   * `piece` of the plants without those that stand on paving or soil a person has painted since the city was laid out
   * (plan/groundpaint.js `bareAt`), so that they go when the paint comes and not only at the next start, when
   * world/vegetation.js leaves them out itself. The Ground tab draws the chunk again (ecs/systems/paintedit.js).
   */
  function unpaved(piece, plan) {
    const paint = plan && plan.paint, s = plan && plan.chunkSize;
    if (!paint) return piece;
    const x0 = plan.bounds.minX + piece.col * s, z0 = plan.bounds.minZ + piece.row * s;
    if (!paint.touches(x0, z0, x0 + s, z0 + s)) return piece;
    const all = piece.items, items = all.filter((it) => !paint.bareAt(it.x, it.z));
    if (items.length === all.length) return piece;
    const out = Object.create(piece);
    Object.defineProperty(out, 'items', { value: items, writable: true, enumerable: true, configurable: true });
    return out;
  }

  /**
   * Draws what was laid out for the ground before it was shaped in the editor (Terrain.laid): as it was laid out, and
   * then moved up or down with the ground under each point. Nothing else than `draw` where the ground was not shaped.
   * A generator; `draw` may return one too, whose steps it takes.
   */
  function* onLaid(mb, terrain, draw) {
    const c = mb.chunk, whole = function* (ground) { const steps = draw(ground); if (steps) yield* steps; };
    if (!terrain.laid || !c || !terrain.movedIn(c.col, c.row)) { yield* whole(terrain); return; }
    const wet = mb.water, from = mb.count * 3, hard = mb.hardCount, pools = mb.wet.length, run = wet ? wet.count * 3 : 0, e = mb.emitters.length, t = mb.texts.length, sp = mb.spots.length, dr = mb.doors.length, cr = mb.crowns.length, fl = mb.flats.length;
    yield* whole(terrain.laid);
    const shift = (l, i, end) => { for (; i < end; i += 3) l[i + 1] += terrain.shiftAt(l[i], l[i + 2]); };
    shift(mb.pos, from, mb.count * 3);
    shift(mb.hard, hard, mb.hardCount);
    shift(mb.wet, pools, mb.wet.length);
    if (wet) shift(wet.pos, run, wet.count * 3);
    const moved = (it) => Object.assign({}, it, { y: it.y + terrain.shiftAt(it.x, it.z) });
    for (let i = e; i < mb.emitters.length; i++) mb.emitters[i] = moved(mb.emitters[i]);
    for (let i = t; i < mb.texts.length; i++) mb.texts[i] = moved(mb.texts[i]);
    for (let i = sp; i < mb.spots.length; i++) mb.spots[i] = moved(mb.spots[i]);
    for (let i = dr; i < mb.doors.length; i++) mb.doors[i] = moved(mb.doors[i]);
    for (let i = cr; i < mb.crowns.length; i++) mb.crowns[i] = moved(mb.crowns[i]);
    for (let i = fl; i < mb.flats.length; i++) { const p = mb.flats[i].at(0.6, 0, 0); mb.flats[i].lift = terrain.shiftAt(p[0], p[2]); }
  }

  /** A piece of a derived source (plan/derived.js), in steps if the source has `drawSteps`. */
  function* addDerived(mb, piece, terrain) {
    const name = piece.source;
    piece.detail = mb.detail || 'near'; // sources that have cheaper parts for far chunks read it (Rome.lod.cheap); the farms make their items for it
    piece = Rome.monumentZones.weed(weeded(piece, terrain.plan, name), terrain.plan, name, terrain);
    if (name === 'vegetation') piece = unpaved(piece, terrain.plan);
    mb.floors = PAINTED_SOURCES.has(name);
    const source = Rome.derived.get(name);
    yield* onLaid(mb, terrain, (ground) => (source.drawSteps ? source.drawSteps(mb, piece, ground, surf, gradeRgb.D) : void source.draw(mb, piece, ground, surf, gradeRgb.D)));
    mb.floors = false;
  }

  /** A piece of street-edge fill (world/edgefill.js), grade D. Small props mark themselves not solid. */
  function* addFiller(mb, piece, terrain) {
    mb.floors = true;
    yield* onLaid(mb, terrain, (ground) => void Rome.edgefill.draw(mb, Rome.monumentZones.weed(weeded(piece, terrain.plan, 'fill'), terrain.plan, 'fill', terrain), ground, surf, gradeRgb.D));
    mb.floors = false;
  }

  /**
   * The merged mesh for one chunk, built in steps: a generator that yields after each record (a street part, a landmark,
   * a piece of a derived source) and returns the mesh, or null if the chunk draws nothing. The streaming system runs it
   * a few milliseconds a frame, so a heavy chunk (the Colosseum's, 90 ms whole) no longer stops the game for one frame.
   */
  function* chunkMeshSteps(chunk, terrain, material, flowMaterial, detail) {
    const mb = new MeshBuilder();
    mb.chunk = chunk;
    mb.detail = detail || 'near'; // 'near', 'mid' or 'far' (render/lod.js says which a chunk gets)
    mb.water = new MeshBuilder(); // running water in the channels, drawn with its own scrolling material
    // Buildings, streets, modelled landmarks and aqueducts are solid; outlines on the ground are not.
    const add = (kind, record, draw, item, solid) => {
      mb.owner(kind, record.id);
      mb.solid = !!solid;
      draw(mb, item, terrain);
      mb.solid = false;
    };
    const addSteps = function* (kind, record, draw, item) {
      mb.owner(kind, record.id);
      mb.solid = true;
      yield* draw(mb, item, terrain);
      mb.solid = false;
      yield;
    };
    for (const r of chunk.footprints) { add('footprints', r, addFootprint, r, r.type !== 'open' && r.storeys !== 0); yield; }
    for (const s of chunk.streetParts) { add('streets', s.record, addStreetPart, s, true); yield; }
    for (const j of chunk.junctions) { add('streets', j.record, addJunction, j, true); yield; }
    for (const l of chunk.landmarks) {
      mb.owner('landmarks', l.id);
      mb.solid = !!Rome.models.get(l.modelId);
      yield* landmarkSteps(mb, l, terrain);
      mb.solid = false;
      yield;
    }
    for (const q of chunk.aqueductBays) { add('aqueducts', q.record, addAqueductBay, q, true); yield; }
    // Of the city wall only the standing wall of the agger is drawn, each side of the Porta Viminalis; the lines on the ground
    // where a stretch is absorbed or gone are not (the plan records stay).
    for (const w of chunk.wallParts) if (Rome.schema.wallShown(w.record)) add('walls', w.record, addWallPart, w);
    for (const g of chunk.gates) add('gates', g.record, addGate, g);
    for (const f of chunk.fillers || []) yield* addSteps('fills', f.record, addFiller, f);
    const skipped = (Rome.lod && Rome.lod.skip[mb.detail]) || [];
    for (const d of chunk.derived || []) if (!skipped.includes(d.source)) yield* addSteps(d.source, d.record, addDerived, d);
    if (mb.empty) return null;
    const mesh = mb.build(material);
    mesh.userData.detail = mb.detail;
    if (mb.emitters.length) mesh.userData.emitters = mb.emitters;
    if (mb.texts.length) mesh.userData.texts = mb.texts;
    if (mb.spots.length) mesh.userData.spots = mb.spots;
    if (mb.doors.length) mesh.userData.doors = mb.doors;
    if (mb.nooks.length) mesh.userData.nooks = mb.nooks;
    if (mb.crowns.length) mesh.userData.crowns = mb.crowns;
    if (mb.flats.length) mesh.userData.flats = mb.flats;
    if (!mb.water.empty && flowMaterial) {
      const water = mb.water.build(flowMaterial);
      water.raycast = () => {}; // not solid, not pickable
      mesh.add(water);
    }
    return mesh;
  }

  /** The merged mesh for one chunk, or null if the chunk draws nothing (all steps at once). */
  function buildChunkMesh(chunk, terrain, material, flowMaterial, detail) {
    const steps = chunkMeshSteps(chunk, terrain, material, flowMaterial, detail);
    let r;
    do { r = steps.next(); } while (!r.done);
    return r.value;
  }

  Rome.massing = { MeshBuilder, buildChunkMesh, chunkMeshSteps, interiorMeshSteps };
})(window.Rome);
