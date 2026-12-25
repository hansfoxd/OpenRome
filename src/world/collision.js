/**
 * CollisionWorld: solid triangles for walking, one set per loaded chunk.
 * A chunk's mesh builder records the triangles of everything solid in it
 * (extruded buildings, aqueduct bays, landmark models) next to the visible
 * ones, and the factories register them here when the chunk loads and drop
 * them when it unloads. Anything that later draws through the MeshBuilder
 * with `mb.solid = true` is collidable with no further work: interiors and
 * modelled buildings included.
 *
 * The terrain is not here; the walker asks the terrain for it. Queries are
 * about a body standing on its feet at (x, z):
 *   groundAt   highest upward-facing surface under a point, up to a height
 *   ceilingAt  lowest downward-facing surface over a point, from a height
 *   pushOut    moves a vertical capsule (as stacked spheres) out of walls
 *   fly        moves a flying body through the air, sliding along what it meets
 * The boats beside the player (`boats`, world/boathulls.js) are answered for only while `afloat` is set: they move, and only the player meets them.
 * Triangles are one-sided for floors and ceilings (by winding, as drawn) and
 * two-sided for walls, so a body is held off a thin wall from either side.
 */
(function (Rome) {
  'use strict';

  const CELL = 4; // metres per grid cell
  const FLOOR = 0.5; // normal.y above this is a floor, below minus this a ceiling
  const SHEET = 0.005; // m: a top and an underside this close together are the two faces of one sheet

  /** The share of the way (dx, dy, dz) from a point at which it goes through the triangle at v[o], or NaN if it passes beside it. */
  function crossing(v, o, x0, y0, z0, dx, dy, dz) {
    const e1x = v[o + 3] - v[o], e1y = v[o + 4] - v[o + 1], e1z = v[o + 5] - v[o + 2];
    const e2x = v[o + 6] - v[o], e2y = v[o + 7] - v[o + 1], e2z = v[o + 8] - v[o + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-9) return NaN;
    const tx = x0 - v[o], ty = y0 - v[o + 1], tz = z0 - v[o + 2];
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) return NaN;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const w = (dx * qx + dy * qy + dz * qz) / det;
    if (w < 0 || u + w > 1) return NaN;
    return (e2x * qx + e2y * qy + e2z * qz) / det;
  }

  class Collider {
    /** `pos`: Float32Array of triangles, nine numbers each, counter-clockwise from the front. It is kept, not copied. */
    constructor(pos) {
      const all = Math.floor(pos.length / 9), n = new Float32Array(all * 3);
      let v = pos, count = 0, x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < all; i++) {
        const o = i * 9;
        const ax = pos[o], ay = pos[o + 1], az = pos[o + 2], bx = pos[o + 3], bz = pos[o + 5], cx = pos[o + 6], cz = pos[o + 8];
        const ux = bx - ax, uy = pos[o + 4] - ay, uz = bz - az;
        const vx = cx - ax, vy = pos[o + 7] - ay, vz = cz - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len < 1e-9) { if (v === pos) v = pos.slice(); continue; } // a sliver cannot be stood on or hit
        if (v !== pos) v.copyWithin(count * 9, o, o + 9);
        n[count * 3] = nx / len; n[count * 3 + 1] = ny / len; n[count * 3 + 2] = nz / len;
        count++;
        x0 = Math.min(x0, ax, bx, cx); x1 = Math.max(x1, ax, bx, cx);
        z0 = Math.min(z0, az, bz, cz); z1 = Math.max(z1, az, bz, cz);
      }
      this.v = v;
      this.n = n;
      this.count = count;
      this.minX = x0;
      this.minZ = z0;
      this.maxX = x1;
      this.maxZ = z1;
      this.cols = Math.max(1, Math.ceil((x1 - x0) / CELL) + 1);
      this.rows = Math.max(1, Math.ceil((z1 - z0) / CELL) + 1);
      this.start = this.list = this.stamp = null; // the grid, made when a body first comes here (`grid`): most chunks are only flown past
      this.mark = 0;
    }

    /** The triangles by grid cell: those of cell k are list[start[k]] to list[start[k + 1] - 1]. */
    grid() {
      const { v, count, cols, rows } = this, start = new Int32Array(cols * rows + 1), span = new Int32Array(count * 4);
      for (let i = 0, o = 0, q = 0; i < count; i++, o += 9, q += 4) {
        const c0 = this._col(Math.min(v[o], v[o + 3], v[o + 6])), c1 = this._col(Math.max(v[o], v[o + 3], v[o + 6]));
        const r0 = this._row(Math.min(v[o + 2], v[o + 5], v[o + 8])), r1 = this._row(Math.max(v[o + 2], v[o + 5], v[o + 8]));
        span[q] = c0; span[q + 1] = c1; span[q + 2] = r0; span[q + 3] = r1;
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) start[r * cols + c + 1]++;
      }
      for (let k = 0; k < cols * rows; k++) start[k + 1] += start[k];
      const list = new Int32Array(start[cols * rows]), next = start.slice();
      for (let i = 0, q = 0; i < count; i++, q += 4) {
        for (let r = span[q + 2]; r <= span[q + 3]; r++) for (let c = span[q]; c <= span[q + 1]; c++) list[next[r * cols + c]++] = i;
      }
      this.start = start;
      this.list = list;
      this.stamp = new Int32Array(count);
    }

    _col(x) {
      return Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / CELL)));
    }

    _row(z) {
      return Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / CELL)));
    }
  }

  // Scratch for the closest-point test.
  const cp = [0, 0, 0];

  /** Closest point to p on triangle (a, b, c) at v[o..o+8], written to `cp` (Ericson, Real-Time Collision Detection). */
  function closestOnTriangle(px, py, pz, v, o) {
    const ax = v[o], ay = v[o + 1], az = v[o + 2];
    const bx = v[o + 3], by = v[o + 4], bz = v[o + 5];
    const cx = v[o + 6], cy = v[o + 7], cz = v[o + 8];
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const apx = px - ax, apy = py - ay, apz = pz - az;
    const d1 = abx * apx + aby * apy + abz * apz;
    const d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) return set(ax, ay, az);
    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) return set(bx, by, bz);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      const t = d1 / (d1 - d3);
      return set(ax + abx * t, ay + aby * t, az + abz * t);
    }
    const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
    const d5 = abx * cpx + aby * cpy + abz * cpz;
    const d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) return set(cx, cy, cz);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      const t = d2 / (d2 - d6);
      return set(ax + acx * t, ay + acy * t, az + acz * t);
    }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      const t = (d4 - d3) / (d4 - d3 + (d5 - d6));
      return set(bx + (cx - bx) * t, by + (cy - by) * t, bz + (cz - bz) * t);
    }
    const den = 1 / (va + vb + vc);
    const s = vb * den, t = vc * den;
    return set(ax + abx * s + acx * t, ay + aby * s + acy * t, az + abz * s + acz * t);
  }

  function set(x, y, z) {
    cp[0] = x;
    cp[1] = y;
    cp[2] = z;
  }

  /**
   * Squared distance between the upright line from (x, y0, z) to (x, y1, z) and triangle `i` of collider `c`. `off` gets
   * the vector from the nearest point of the triangle to the nearest point of the line (0, 0, 0 where they cross).
   */
  function lineToTriangle(x, y0, y1, z, c, i, off) {
    const v = c.v, o = i * 9;
    if (Math.abs(c.n[i * 3 + 1]) > 1e-4) {
      const y = CollisionWorld._heightOver(c, i, x, z);
      if (y >= y0 && y <= y1) { off[0] = off[1] = off[2] = 0; return 0; }
    }
    let best = Infinity;
    const keep = (dx, dy, dz) => {
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; off[0] = dx; off[1] = dy; off[2] = dz; }
    };
    closestOnTriangle(x, y0, z, v, o);
    keep(x - cp[0], y0 - cp[1], z - cp[2]);
    closestOnTriangle(x, y1, z, v, o);
    keep(x - cp[0], y1 - cp[1], z - cp[2]);
    // Between its ends the line can only be nearest to an edge.
    for (let e = 0; e < 9; e += 3) {
      const a = o + e, b = o + ((e + 3) % 9);
      const ex = v[b] - v[a], ez = v[b + 2] - v[a + 2], len = ex * ex + ez * ez;
      let s = 0, y;
      if (len > 1e-10) {
        s = Math.max(0, Math.min(1, ((x - v[a]) * ex + (z - v[a + 2]) * ez) / len));
        y = v[a + 1] + (v[b + 1] - v[a + 1]) * s;
      } else {
        y = Math.max(y0, Math.min(v[a + 1], v[b + 1])); // an upright edge: any height the two share
        if (y > Math.max(v[a + 1], v[b + 1])) continue;
      }
      if (y >= y0 && y <= y1) keep(x - v[a] - ex * s, 0, z - v[a + 2] - ez * s);
    }
    return best;
  }

  class CollisionWorld {
    constructor() {
      this.colliders = new Map();
      this.boats = []; // Colliders of the boats beside the player
      this.afloat = false; // while it is the player who asks
      this.onChange = null; // (collider, true if it came, false if it went): who keeps answers about the solids (world/footing.js)
      this._hitC = [];
      this._hitI = [];
      this._hitN = 0; // how many of them the last `_gather` found
      // Scratch of fly(): the triangles in reach of this frame's flight, their boxes, the body and the last contact.
      this._airC = [];
      this._airI = [];
      this._airBox = [];
      this._at = { x: 0, y: 0, z: 0 }; // where the last flight ended (one body flies: the player)
      this._open = false; // true while the body is known to be outside every solid there
      this._under = null; // key of a chunk just taken away that was over the body
      this._loose = false; // true while it passes through things until it is under the open sky
      this._off = [0, 0, 0];
      this._push = [0, 0, 0];
      this._met = [0, 0, 0]; // the way out of the surface touched last in this flight
      this._touched = false;
    }

    /** Registers the triangles of `key` (a chunk key), replacing any it had. */
    add(key, positions) {
      this.remove(key);
      const c = new Collider(positions);
      if (!c.count) return;
      const p = this._at, round = p.x >= c.minX && p.x <= c.maxX && p.z >= c.minZ && p.z <= c.maxZ;
      const sky = round && this._under !== key && !this._over(p); // a chunk drawn again is not a new roof
      this._under = null;
      this.colliders.set(key, c);
      if (this.onChange) this.onChange(c, true);
      if (!round) return;
      this._open = false; // it may stand round the flying body
      if (sky && this._over(p)) this._loose = true;
    }

    remove(key) {
      const c = this.colliders.get(key), p = this._at;
      if (!c) return;
      if (p.x >= c.minX && p.x <= c.maxX && p.z >= c.minZ && p.z <= c.maxZ && this._over(p)) this._under = key;
      this.colliders.delete(key);
      this._hitC.length = this._hitI.length = this._hitN = 0; // so that the lists do not hold on to what has gone
      if (this.onChange) this.onChange(c, false);
    }

    /** Collects the triangles whose grid cells touch the box into _hitC / _hitI. */
    _gather(x0, z0, x1, z1) {
      this._hitN = 0; // the lists keep their room: emptied, they were made anew on every call
      for (const c of this.colliders.values()) this._pick(c, x0, z0, x1, z1);
      if (this.afloat) for (const c of this.boats) this._pick(c, x0, z0, x1, z1);
    }

    _pick(c, x0, z0, x1, z1) {
      if (x1 < c.minX || x0 > c.maxX || z1 < c.minZ || z0 > c.maxZ) return;
      if (!c.start) c.grid();
      c.mark++;
      const hc = this._hitC, hi = this._hitI, c0 = c._col(x0), c1 = c._col(x1), r0 = c._row(z0), r1 = c._row(z1);
      let n = this._hitN;
      for (let r = r0; r <= r1; r++) {
        for (let k = c0; k <= c1; k++) {
          const at = r * c.cols + k;
          for (let j = c.start[at], end = c.start[at + 1]; j < end; j++) {
            const i = c.list[j];
            if (c.stamp[i] === c.mark) continue;
            c.stamp[i] = c.mark;
            hc[n] = c;
            hi[n++] = i;
          }
        }
      }
      this._hitN = n;
    }

    /** y of triangle i of collider c over (x, z), or NaN if (x, z) is outside it. */
    static _heightOver(c, i, x, z) {
      const v = c.v, o = i * 9;
      const ax = v[o], az = v[o + 2], bx = v[o + 3], bz = v[o + 5], cx = v[o + 6], cz = v[o + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) return NaN;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      const l3 = 1 - l1 - l2;
      const e = -1e-4;
      if (l1 < e || l2 < e || l3 < e) return NaN;
      return l1 * v[o + 1] + l2 * v[o + 4] + l3 * v[o + 7];
    }

    /** True if no surface lies on the straight line between two points. Meant for short lines (a voice in the street). */
    clear(x0, y0, z0, x1, y1, z1) {
      if (!this.colliders.size) return true;
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 2));
      for (let s = 0; s < n; s++) {
        const ax = x0 + (dx * s) / n, bx = x0 + (dx * (s + 1)) / n, az = z0 + (dz * s) / n, bz = z0 + (dz * (s + 1)) / n;
        this._gather(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
        for (let k = 0; k < this._hitN; k++) {
          const t = crossing(this._hitC[k].v, this._hitI[k] * 9, x0, y0, z0, dx, dy, dz);
          if (t > 0 && t < 1) return false;
        }
      }
      return true;
    }

    /**
     * The first surface that one sees the front of on the straight line between two points: { at: the share of the way to it, n: [x, y, z]
     * the way it faces, key: whose it is }, or null. Meant for a few metres.
     */
    meet(x0, y0, z0, x1, y1, z1) {
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      this._gather(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
      let at = 1, c = null, i = 0;
      for (let k = 0; k < this._hitN; k++) {
        const C = this._hitC[k], j = this._hitI[k], n = C.n;
        if (n[j * 3] * dx + n[j * 3 + 1] * dy + n[j * 3 + 2] * dz >= 0) continue;
        const t = crossing(C.v, j * 9, x0, y0, z0, dx, dy, dz);
        if (t > 0 && t < at) { at = t; c = C; i = j; }
      }
      if (!c) return null;
      let key = '';
      for (const [k, own] of this.colliders) if (own === c) key = k;
      return { at, n: [c.n[i * 3], c.n[i * 3 + 1], c.n[i * 3 + 2]], key };
    }

    /** Highest upward-facing surface at (x, z) no higher than maxY, or -Infinity. */
    groundAt(x, z, maxY) {
      this._gather(x, z, x, z);
      return this._highest(x, z, maxY);
    }

    _highest(x, z, maxY) {
      let best = -Infinity;
      for (let k = 0; k < this._hitN; k++) {
        const c = this._hitC[k], i = this._hitI[k];
        if (c.n[i * 3 + 1] < FLOOR) continue;
        const y = CollisionWorld._heightOver(c, i, x, z);
        if (y <= maxY && y > best) best = y;
      }
      return best;
    }

    /** The same of one Collider alone. */
    groundOf(c, x, z, maxY) {
      this._hitN = 0;
      this._pick(c, x, z, x, z);
      return this._highest(x, z, maxY);
    }

    /** The same of the boats beside the player. */
    deckAt(x, z, maxY) {
      let best = -Infinity;
      for (const c of this.boats) best = Math.max(best, this.groundOf(c, x, z, maxY));
      return best;
    }

    /** Lowest downward-facing surface at (x, z) no lower than minY, or Infinity. */
    ceilingAt(x, z, minY) {
      this._gather(x, z, x, z);
      let best = Infinity;
      for (let k = 0; k < this._hitN; k++) {
        const c = this._hitC[k], i = this._hitI[k];
        if (c.n[i * 3 + 1] > -FLOOR) continue;
        const y = CollisionWorld._heightOver(c, i, x, z);
        if (y >= minY && y < best) best = y;
      }
      return best;
    }

    /**
     * If the point (x, y, z) is inside a solid, the height of the surface it
     * would leave by going up, else NaN. The first surface above a point in a
     * closed solid faces up; above a point in the open it faces down. Cloth (an
     * awning) has both faces at one height: that is no solid, and what counts
     * is the first surface over it.
     */
    insideAt(x, z, y) {
      this._gather(x, z, x, z);
      for (;;) {
        let up = Infinity, down = Infinity;
        for (let k = 0; k < this._hitN; k++) {
          const c = this._hitC[k], i = this._hitI[k];
          const ny = c.n[i * 3 + 1];
          if (Math.abs(ny) < FLOOR) continue;
          const h = CollisionWorld._heightOver(c, i, x, z);
          if (!(h >= y)) continue;
          if (ny > 0) { if (h < up) up = h; } else if (h < down) down = h;
        }
        if (up === Infinity || down < up - SHEET) return NaN;
        if (down > up + SHEET) return up;
        y = Math.max(up, down) + SHEET;
      }
    }

    /**
     * Pushes a vertical capsule out of the walls it overlaps, sideways only.
     * The capsule has radius `r` and covers y from `y0` to `y1`; `pos` is the
     * point {x, z} to move. Returns true if it was moved.
     */
    pushOut(pos, r, y0, y1) {
      if (!this.colliders.size) return false;
      let moved = false;
      const gap = r * 1.2;
      for (let pass = 0; pass < 3; pass++) {
        this._gather(pos.x - r, pos.z - r, pos.x + r, pos.z + r);
        let hit = false;
        for (let k = 0; k < this._hitN; k++) {
          const c = this._hitC[k], i = this._hitI[k];
          const o = i * 9;
          const ny = c.n[i * 3 + 1];
          if (Math.abs(ny) > 0.85) continue; // flat floors and ceilings are not walls
          // The capsule's core line, tried at spacing no wider than a radius.
          const top = y1 - r;
          let y = y0 + r;
          for (;;) {
            closestOnTriangle(pos.x, Math.min(y, top), pos.z, c.v, o);
            const dx = pos.x - cp[0], dz = pos.z - cp[2], dy = Math.min(y, top) - cp[1];
            const d2h = dx * dx + dz * dz;
            if (d2h < r * r && dx * dx + dy * dy + dz * dz < r * r) {
              let nx, nz;
              if (d2h > 1e-8) {
                const d = Math.sqrt(d2h);
                nx = dx / d;
                nz = dz / d;
                pos.x += nx * (r - d);
                pos.z += nz * (r - d);
              } else {
                // Right on the surface: leave by the side the wall faces.
                const hx = c.n[i * 3], hz = c.n[i * 3 + 2];
                const hl = Math.hypot(hx, hz) || 1;
                pos.x += (hx / hl) * r;
                pos.z += (hz / hl) * r;
              }
              hit = moved = true;
            }
            if (y >= top) break;
            y = Math.min(top, y + gap);
          }
        }
        if (!hit) break;
      }
      return moved;
    }

    /**
     * Moves the flying body `t` (its feet; an upright capsule of radius `r` and height `h`) by velocity `v` for `dt`
     * seconds, stopped by solids from every side and sliding along them; the speed into a surface is taken out of `v`.
     * `floorAt(x, z)` is the ground it stays above, `hold(p)` keeps { x, z } where it may be (CityPlan `hold`).
     * A body that is already inside something solid (a building that loaded round it, collision switched on inside one)
     * passes through things until it is out under the open sky, so it is never trapped, not in a closed roof space either.
     * That is looked at only when the body turns up somewhere new or a chunk loads round it. In open air the only cost is
     * one look at the grid.
     */
    fly(t, v, dt, r, h, floorAt, hold) {
      const p = this._at;
      if (p.x !== t.x || p.y !== t.y || p.z !== t.z) this._open = this._loose = false; // it walked or was set down here
      p.x = t.x; p.y = t.y; p.z = t.z;
      const near = this._reach(p, v, dt, (Math.hypot(v.x, v.y, v.z) * dt) / 2 + r + 0.1, h, floorAt);
      if (!this._open && (near || this._loose)) {
        if (!this._loose || !this._over(p)) this._loose = this._within(p, r, h) || (near && this._settle(p, null, r, h, floorAt) < 0);
        this._open = !this._loose;
      }
      if (!near || !this._open) {
        t.x += v.x * dt;
        t.z += v.z * dt;
        hold(t);
        p.x = t.x;
        p.z = t.z;
        t.y = p.y = Math.max(t.y + v.y * dt, floorAt(t.x, t.z));
        return;
      }
      const g = this._range, x0 = p.x, y0 = p.y, z0 = p.z, vx = v.x, vy = v.y, vz = v.z;
      this._touched = false;
      let gap = this._nearest(p, r, h);
      for (let left = dt, n = 0; left > 1e-6 && n < 200; n++) {
        const speed = Math.hypot(v.x, v.y, v.z);
        if (speed < 1e-3) break;
        // As far as the nearest surface allows, and at least half a radius: too short to get past a thin wall.
        const s = Math.min(left, Math.max(r * 0.5, (gap - r * 0.5) * 0.6) / speed);
        left -= s;
        const x = p.x, y = p.y, z = p.z, dx = v.x * s, dy = v.y * s, dz = v.z * s;
        // All of the step; where that does not fit (a narrowing gap), only up or down, or only along.
        for (let way = 0; way < 4; way++) {
          p.x = x; p.y = y; p.z = z;
          if (way === 3) { v.x = v.y = v.z = 0; gap = r; break; }
          if (way !== 1) { p.x = x + dx; p.z = z + dz; hold(p); }
          if (way !== 2) p.y = y + dy;
          gap = this._settle(p, v, r, h, floorAt);
          if (gap >= 0) break;
        }
        if (p.x < g[0] || p.x > g[1] || p.z < g[2] || p.z > g[3]) break; // beyond what was looked up
      }
      // Being pushed out of a corner must not send it back the way it came, or it shakes there: it stays where it was.
      if (this._touched && (p.x - x0) * vx + (p.y - y0) * vy + (p.z - z0) * vz < 0) {
        p.x = x0; p.y = y0; p.z = z0;
        v.x = v.y = v.z = 0;
      }
      t.x = p.x; t.y = p.y; t.z = p.z;
    }

    /** Lets the flying body at `t` pass until it is under the open sky: for when it came there without collision. */
    letLoose(t) {
      this._at.x = t.x; this._at.y = t.y; this._at.z = t.z;
      this._loose = true;
      this._open = false;
    }

    /** True if any surface is over the feet of the body at `p`. */
    _over(p) {
      return this.ceilingAt(p.x, p.z, p.y + 0.05) < Infinity || this.insideAt(p.x, p.z, p.y + 0.05) > p.y;
    }

    /** Collects the triangles a flight from `p` can touch, `pad` metres to every side. False if there are none. */
    _reach(p, v, dt, pad, h, floorAt) {
      const bc = this._airC, bi = this._airI, box = this._airBox;
      bc.length = bi.length = box.length = 0;
      if (!this.colliders.size) return false;
      const ex = p.x + v.x * dt, ey = p.y + v.y * dt, ez = p.z + v.z * dt;
      const g = this._range || (this._range = [0, 0, 0, 0]);
      g[0] = Math.min(p.x, ex) - pad; g[1] = Math.max(p.x, ex) + pad;
      g[2] = Math.min(p.z, ez) - pad; g[3] = Math.max(p.z, ez) + pad;
      this._gather(g[0], g[2], g[1], g[3]);
      if (!this._hitN) return false;
      const y0 = Math.min(p.y, ey) - pad, y1 = Math.max(p.y, ey, floorAt(ex, ez) + 2) + h + pad; // rising ground lifts the body
      for (let k = 0; k < this._hitN; k++) {
        const c = this._hitC[k], q = c.v, o = this._hitI[k] * 9;
        const lo = Math.min(q[o + 1], q[o + 4], q[o + 7]), hi = Math.max(q[o + 1], q[o + 4], q[o + 7]);
        if (lo > y1 || hi < y0) continue;
        const xa = Math.min(q[o], q[o + 3], q[o + 6]), xb = Math.max(q[o], q[o + 3], q[o + 6]);
        const za = Math.min(q[o + 2], q[o + 5], q[o + 8]), zb = Math.max(q[o + 2], q[o + 5], q[o + 8]);
        if (xa > g[1] || xb < g[0] || za > g[3] || zb < g[2]) continue;
        bc.push(c);
        bi.push(this._hitI[k]);
        box.push(xa, xb, lo, hi, za, zb);
      }
      return bc.length > 0;
    }

    /** Distance from the core line of the body at `p` to the nearest triangle in reach, at most 1000; `_push` gets the way out. */
    _nearest(p, r, h) {
      const bc = this._airC, bi = this._airI, box = this._airBox, off = this._off, push = this._push;
      const y0 = p.y + r, y1 = p.y + h - r;
      let best = 1e6;
      for (let k = 0, o = 0; k < bc.length; k++, o += 6) {
        const dx = Math.max(box[o] - p.x, p.x - box[o + 1], 0), dy = Math.max(box[o + 2] - y1, y0 - box[o + 3], 0);
        const dz = Math.max(box[o + 4] - p.z, p.z - box[o + 5], 0);
        if (dx * dx + dy * dy + dz * dz >= best) continue;
        const d = lineToTriangle(p.x, y0, y1, p.z, bc[k], bi[k], off);
        if (d < best) { best = d; push[0] = off[0]; push[1] = off[1]; push[2] = off[2]; }
      }
      return Math.sqrt(best);
    }

    /**
     * Pushes the body at `p` out of what it overlaps, the deepest first, and takes the speed into each surface out of `v`
     * (if given). Returns the distance to the nearest surface then, or -1 if it does not fit there.
     */
    _settle(p, v, r, h, floorAt) {
      const push = this._push;
      for (let pass = 0; ; pass++) {
        p.y = Math.max(p.y, floorAt(p.x, p.z));
        const d = this._nearest(p, r, h);
        if (d >= r - 1e-3) return d;
        if (d < 1e-3) return -1; // the core is on the surface or through it
        if (pass === 8) return d > r * 0.9 ? d : -1;
        const nx = push[0] / d, ny = push[1] / d, nz = push[2] / d;
        p.x += nx * (r - d); p.y += ny * (r - d); p.z += nz * (r - d);
        if (!v) continue;
        const into = v.x * nx + v.y * ny + v.z * nz;
        if (into < 0) { v.x -= nx * into; v.y -= ny * into; v.z -= nz * into; }
        // Between two surfaces that lean towards each other the speed out of one leads into the other, and the body would
        // shake to and fro in the corner: there it can only go along the line in which they meet.
        const m = this._met;
        if (this._touched && v.x * m[0] + v.y * m[1] + v.z * m[2] < -1e-6) {
          let cx = ny * m[2] - nz * m[1], cy = nz * m[0] - nx * m[2], cz = nx * m[1] - ny * m[0];
          const c2 = cx * cx + cy * cy + cz * cz, along = c2 > 1e-4 ? (v.x * cx + v.y * cy + v.z * cz) / c2 : 0;
          v.x = cx * along; v.y = cy * along; v.z = cz * along;
        }
        m[0] = nx; m[1] = ny; m[2] = nz;
        this._touched = true;
      }
    }

    /**
     * True if the core of the body at `p` is inside a solid: seen from there, most of up, east, west, south and north lead
     * out through more surfaces than in. One direction alone is not enough, as models leave out faces nobody sees.
     */
    _within(p, r, h) {
      for (let k = 0; k < 3; k++) {
        const y = p.y + r + ((h - 2 * r) * k) / 2;
        let out = this._up(p.x, y, p.z) > 0 ? 1 : 0;
        for (let axis = 0; axis < 3; axis += 2) {
          const n = this._sides(p.x, y, p.z, axis);
          out += (n[0] > 0 ? 1 : 0) + (n[1] > 0 ? 1 : 0);
        }
        if (out >= 3) return true;
      }
      return false;
    }

    /** Surfaces over the point that face up, less those that face down. */
    _up(x, y, z) {
      this._gather(x, z, x, z);
      let n = 0;
      for (let k = 0; k < this._hitN; k++) {
        const c = this._hitC[k], i = this._hitI[k], ny = c.n[i * 3 + 1];
        if (Math.abs(ny) > 1e-4 && CollisionWorld._heightOver(c, i, x, z) > y) n += ny > 0 ? 1 : -1;
      }
      return n;
    }

    /** The same along `axis` (0 east-west, 2 north-south): [towards plus, towards minus], surfaces that face away less those that face the point. */
    _sides(x, y, z, axis) {
      const res = [0, 0], w = axis ? 0 : 2; // w: the level axis across the line
      if (axis) this._gather(x, -Infinity, x, Infinity); else this._gather(-Infinity, z, Infinity, z);
      const from = axis ? z : x, across = axis ? x : z;
      for (let k = 0; k < this._hitN; k++) {
        const c = this._hitC[k], i = this._hitI[k], v = c.v, o = i * 9, n = c.n[i * 3 + axis];
        if (Math.abs(n) < 1e-4) continue;
        const ay = v[o + 1], by = v[o + 4], cy = v[o + 7];
        if ((ay > y && by > y && cy > y) || (ay < y && by < y && cy < y)) continue;
        const aw = v[o + w], bw = v[o + 3 + w], cw = v[o + 6 + w];
        const d = (by - cy) * (aw - cw) + (cw - bw) * (ay - cy);
        if (Math.abs(d) < 1e-9) continue;
        const l1 = ((by - cy) * (across - cw) + (cw - bw) * (y - cy)) / d;
        const l2 = ((cy - ay) * (across - cw) + (aw - cw) * (y - cy)) / d;
        if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
        const at = l1 * v[o + axis] + l2 * v[o + 3 + axis] + (1 - l1 - l2) * v[o + 6 + axis];
        if (at > from) res[0] += n > 0 ? 1 : -1; else res[1] += n < 0 ? 1 : -1;
      }
      return res;
    }
  }

  CollisionWorld.Collider = Collider;
  Rome.CollisionWorld = CollisionWorld;
})(window.Rome);
