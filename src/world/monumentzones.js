/**
 * Clear zones of the monuments: round every landmark with a model the game keeps its own additions away.
 * A zone is worked out from the model as it stands, so it follows when the monument is moved or turned, a new one has
 * its zone at once, and nothing is stored but the margin (`clearMargin` of the landmark, m; blank MARGIN, OFF for none).
 *
 * A zone is the ground under the model (`Rome.foundations.shadow`) with the courts it encloses (`Rome.occupancy.courts`),
 * and the margin round that. What the generators laid out is dropped when a chunk is drawn (`weed`, called by
 * world/massing.js after what a person cleared by hand), so no layout changes and nothing else moves:
 *
 *   trees, tombs, yards and sheds       in the outline and the margin (trees stay in the horti: they belong there)
 *   houses, the heaps, benches and      more than SLACK m into the zone, so with the usual margin only inside the
 *   shop fronts of the street-edge fill outline: what lines a street along the monument stays
 *
 * Floors stay, since the ground is cut under them. What was placed or drawn by hand stays, and so do the monument's own
 * statues, planting, paving and benches (KEPT).
 */
(function (Rome) {
  'use strict';

  const MARGIN = 2, OFF = -1, MOST = 30; // m
  const SLACK = 3; // cells deep in a zone from which a house or a piece of the fill goes
  const CORE = 100; // the value of a cell well inside the outline; else how deep in the zone it is, m
  const HIGH = 0.9; // m above the ground: a face of the fill that reaches higher is part of something built, not a floor
  const TILE = 64; // m, as in plan/groundpaint.js
  const KEPT = new Set(['camps', 'waterworks', 'quays', 'canals', 'drains', 'decor', 'planting', 'props', 'statues', 'surrounds']);

  const marginOf = (rec) => (Number.isFinite(rec.clearMargin) ? Math.min(MOST, rec.clearMargin) : MARGIN);
  const keyOf = (rec) => [rec.modelId, rec.position, rec.headingDeg || 0, marginOf(rec), rec.use].join('|');
  /** Whether zone `z` was made for `rec` as it is now: what `keyOf` says, without writing it out for every question. */
  const fresh = (z, rec) => {
    const p = rec.position, f = z.from;
    return !!f && f[0] === rec.modelId && f[1] === p && f[2] === (p ? p[0] : 0) && f[3] === (p ? p[1] : 0) && f[4] === (p ? p.length : 0) && f[5] === (rec.headingDeg || 0) && f[6] === marginOf(rec) && f[7] === rec.use;
  };
  const stamp = (z, rec) => { const p = rec.position; z.from = [rec.modelId, p, p ? p[0] : 0, p ? p[1] : 0, p ? p.length : 0, rec.headingDeg || 0, marginOf(rec), rec.use]; return z; };

  /** The zone of `rec`: { rec, key, box, x0, z0, nx, nz, cells }, or null for none. A cell is 1 m square. */
  function raster(rec) {
    const margin = marginOf(rec);
    if (margin < 0 || !Rome.schema.isPoint(rec.position)) return null;
    const rects = Rome.foundations.shadow(rec).concat(Rome.occupancy.courts(rec));
    if (!rects.length) return null;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const r of rects) { x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[2]); z1 = Math.max(z1, r[3]); }
    const pad = Math.ceil(margin) + 2;
    x0 = Math.floor(x0) - pad; z0 = Math.floor(z0) - pad;
    const nx = Math.ceil(x1) + pad - x0, nz = Math.ceil(z1) + pad - z0, far = new Uint16Array(nx * nz).fill(60000);
    for (const r of rects) for (let j = Math.round(r[1]) - z0; j < Math.round(r[3]) - z0; j++) far.fill(0, j * nx + Math.round(r[0]) - x0, j * nx + Math.round(r[2]) - x0);
    // distance from the outline in thirds of a metre: 3 a step, 4 a step aslant
    const step = (k, o, by) => { if (far[o] + by < far[k]) far[k] = far[o] + by; };
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; step(k, k - 1, 3); step(k, k - nx, 3); step(k, k - nx - 1, 4); step(k, k - nx + 1, 4); }
    for (let j = nz - 2; j > 0; j--) for (let i = nx - 2; i > 0; i--) { const k = j * nx + i; step(k, k + 1, 3); step(k, k + nx, 3); step(k, k + nx + 1, 4); step(k, k + nx - 1, 4); }
    const cells = new Uint8Array(nx * nz);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      if (far[k]) cells[k] = Math.max(0, Math.ceil(margin + 1 - far[k] / 3 - 1e-6));
      else cells[k] = far[k - 1] || far[k + 1] || far[k - nx] || far[k + nx] ? margin + 1 : CORE;
    }
    return { rec, key: keyOf(rec), box: [x0, z0, x0 + nx, z0 + nz], x0, z0, nx, nz, cells };
  }

  class MonumentZones {
    constructor(plan) {
      this.plan = plan;
      this.zones = new Map(); // landmark id -> its zone, or { key } for one that has none; made when it is first asked for
      this.tiles = new Map(); // the same as tiles for the marks in the builder (world/roadhandles.js `zones`), filled by `show`
      this.rev = 0;
      this._shown = -1;
    }

    _zone(rec) {
      let z = this.zones.get(rec.id);
      if (z && fresh(z, rec)) return z;
      if (!z || z.key !== keyOf(rec)) this.zones.set(rec.id, (z = raster(rec) || { key: keyOf(rec) }));
      return stamp(z, rec);
    }

    /** The zones that reach into a box, for `depth`. */
    near(x0, z0, x1, z1) {
      const out = [];
      for (const rec of this.plan.records('landmarks')) {
        const q = this._zone(rec);
        if (q.cells && q.box[0] < x1 && q.box[2] > x0 && q.box[1] < z1 && q.box[3] > z0) out.push(q);
      }
      return out;
    }

    /** How deep (x, z) lies in one of `zones`, m; CORE well inside an outline, 0 outside. `plants`: for a tree. */
    depth(zones, x, z, plants) {
      let d = 0;
      for (const q of zones) {
        const i = Math.floor(x) - q.x0, j = Math.floor(z) - q.z0;
        if (i < 0 || j < 0 || i >= q.nx || j >= q.nz || (plants && q.rec.use === 'gardens')) continue;
        d = Math.max(d, q.cells[j * q.nx + i]);
      }
      return d;
    }

    /** Monuments were changed: works their zones out again. Returns the keys of the chunks in the old and the new ones. */
    refresh() {
      const keys = new Set(), plan = this.plan, seen = new Set();
      const add = (z) => {
        if (!z || !z.box) return;
        for (let i = plan.chunkCol(z.box[0] - 20); i <= plan.chunkCol(z.box[2] + 20); i++) for (let j = plan.chunkRow(z.box[1] - 20); j <= plan.chunkRow(z.box[3] + 20); j++) if (plan.chunks.has(i + ',' + j)) keys.add(i + ',' + j);
      };
      for (const rec of plan.records('landmarks')) {
        const was = this.zones.get(rec.id);
        seen.add(rec.id);
        if (was && was.key === keyOf(rec)) continue;
        add(was);
        add(this._zone(rec));
        this.rev++;
      }
      for (const [id, z] of this.zones) if (!seen.has(id)) { add(z); this.zones.delete(id); this.rev++; }
      return Array.from(keys);
    }

    /** Brings `tiles` up to date for the marks. */
    show() {
      if (this._shown === this.rev) return;
      for (const rec of this.plan.records('landmarks')) this._zone(rec);
      this._shown = this.rev;
      const now = new Map();
      for (const q of this.zones.values()) {
        if (!q.cells) continue;
        for (let k = 0; k < q.cells.length; k++) {
          if (!q.cells[k]) continue;
          const x = q.x0 + (k % q.nx), z = q.z0 + Math.floor(k / q.nx), col = Math.floor(x / TILE), row = Math.floor(z / TILE), key = col + ',' + row;
          let t = now.get(key);
          if (!t) now.set(key, (t = { col, row, cells: new Uint8Array(TILE * TILE), rev: 0 }));
          t.cells[(z - row * TILE) * TILE + x - col * TILE] = 1;
        }
      }
      for (const [key, was] of this.tiles) if (!now.has(key)) now.set(key, Object.assign(was, { cells: new Uint8Array(TILE * TILE), rev: was.rev + 1 })); // empty: its marks go
      for (const [key, t] of now) {
        const was = this.tiles.get(key);
        if (was && was !== t) t.rev = was.cells.every((v, i) => v === t.cells[i]) ? was.rev : was.rev + 1;
      }
      this.tiles = now;
    }
  }

  function of(plan) {
    return plan.monumentZones || (plan.monumentZones = new MonumentZones(plan));
  }

  /** `piece` of the source `name` (or 'fill') without what stands in the zone of a monument. */
  function weed(piece, plan, name, terrain) {
    if (!plan || !plan.records || KEPT.has(name) || (name === 'fill' && byHand(piece))) return piece;
    const s = plan.chunkSize, x0 = plan.bounds.minX + piece.col * s, z0 = plan.bounds.minZ + piece.row * s, Z = of(plan);
    const zones = Z.near(x0 - 20, z0 - 20, x0 + s + 20, z0 + s + 20);
    if (!zones.length) return piece;
    const items = [];
    let changed = false;
    for (const it of piece.items) {
      const as = verdict(it, name, Z, zones, terrain);
      if (as !== it) changed = true;
      if (as) items.push(as);
    }
    if (!changed) return piece;
    const out = Object.create(piece);
    Object.defineProperty(out, 'items', { value: items, writable: true, enumerable: true, configurable: true });
    return out;
  }

  /** What becomes of an item: itself, null if it goes, or the bare plot of a house (world/blocks.js draws type `x`). */
  function verdict(it, name, Z, zones, terrain) {
    if (it.byHand) return it; // a tomb of its own (world/tombs.js)
    const deep = (x, z) => Z.depth(zones, x, z) > SLACK;
    if (it.t === 'b' || it.t === 'v') return onLot(it.b.lot.ring, deep) ? { t: 'x', b: it.b } : it;
    if (it.t === 'a') return deep((it.p[0] + it.q[0]) / 2, (it.p[1] + it.q[1]) / 2) ? null : it;
    if (it.t === 'l') return deep(it.p[0], it.p[1]) ? null : it;
    if (it.v) {
      if (name === 'fill') { // whole faces only, so that nothing gapes outside
        if (!it.v.every((p) => deep(p[0], p[2]))) return it;
        const x = (it.v[0][0] + it.v[1][0] + it.v[2][0]) / 3, z = (it.v[0][2] + it.v[1][2] + it.v[2][2]) / 3;
        return Math.max(it.v[0][1], it.v[1][1], it.v[2][1]) > terrain.heightAt(x, z) + HIGH ? null : it;
      }
      // fences, vine props and sheds of the farms and yards; their floors stay
      return (name === 'farms' || name === 'cartyards') && it.v.every((p) => Z.depth(zones, p[0], p[2]) > 0) && (it.solid || it.v.some((p) => p[1] > terrain.heightAt(p[0], p[2]) + 0.4)) ? null : it;
    }
    if (it.o) return (name === 'fill' ? deep(it.o[0], it.o[2]) : Z.depth(zones, it.o[0], it.o[2]) > 0) ? null : it;
    if (Number.isFinite(it.x) && Number.isFinite(it.z)) return Z.depth(zones, it.x, it.z, !!it.sp) > 0 ? null : it;
    return it;
  }

  /** Whether some of the ground of a house, looked at along its sides and in its middle, is `deep` in a zone. */
  function onLot(ring, deep) {
    const c = Rome.geom.centroid(ring);
    if (deep(c[0], c[1])) return true;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
      for (let k = 0; k < n; k++) if (deep(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return true;
    }
    return false;
  }

  /** Fill along a line that a person drew. */
  function byHand(piece) {
    return piece.id.startsWith('fill-auto-' + Rome.schema.KINDS.filllines.prefix + '-');
  }

  Rome.monumentZones = { of, weed, marginOf, MARGIN, OFF, MOST };
})(window.Rome);
