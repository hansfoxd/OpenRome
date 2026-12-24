/**
 * Footing: where people can stand and walk, and how high the floor is there. The crowd (world/crowdgen.js) plans its
 * ways with it, on the same solids the player walks on (world/collision.js), so what stops the player stops them too:
 * props, columns, statues, walls and stairs, wherever they were put.
 *
 * It costs next to nothing: the ground is asked about once, cell by cell, the first time somebody means to walk there.
 * The answers are kept in small tiles, which are thrown away when the solids over them change (a part of the city
 * loads or goes, a prop is placed); `takeChanged` then names the places where people should look at their way again.
 * Solids are there only round the camera (render/lod.js `near`); elsewhere `known` is false and nothing is said.
 *
 * `ref` in the queries is about how high the floor is expected to be there (the street, the square), which picks the
 * floor meant where one lies over another.
 */
(function (Rome) {
  'use strict';

  const CELL = 0.5, SIDE = 16, SIZE = CELL * SIDE; // m; cells along a tile; m
  const ROOM = 0.5;  // m from the middle of a cell to the nearest wall
  const OVER = 0.45; // m: what is lower than this over the floor does not stop a body
  const TALL = 1.65; // m: what is higher than this does not either
  const REACH = 0.6; // m over `ref` a floor may lie
  const STEP = 0.4;  // m: the highest step taken, up or down, over one cell
  const FREE = 1, SHUT = 2;

  class Footing {
    constructor(plan, terrain, collision) {
      this.plan = plan;
      this.terrain = terrain;
      this.collision = collision;
      this.tiles = new Map();
      this.changed = [];
      this._pos = { x: 0, z: 0 };
      collision.onChange = (c, loaded) => this._drop(c, loaded);
    }

    _drop(c, loaded) {
      for (const [key, t] of this.tiles) if (t.x <= c.maxX + ROOM && t.x + SIZE >= c.minX - ROOM && t.z <= c.maxZ + ROOM && t.z + SIZE >= c.minZ - ROOM) this.tiles.delete(key);
      if (loaded) this.changed.push([c.minX, c.minZ, c.maxX, c.maxZ]);
    }

    /** The next box [x0, z0, x1, z1] in which solids came, or null. One at a time, so that no frame has to deal with many. */
    takeChanged() {
      return this.changed.shift() || null;
    }

    /** True where the solids are loaded, so that the other answers mean something. */
    known(x, z) {
      return this.collision.colliders.has(this.plan.chunkCol(x) + ',' + this.plan.chunkRow(z));
    }

    /** Height of the floor at (x, z): the highest up to REACH over `ref`, as the player would stand on it. */
    floor(x, z, ref) {
      const c = this.collision.groundAt(x, z, ref + REACH), h = this.terrain.heightAt(x, z);
      if (c > h) return c;
      return c > ref - 1.5 && this.terrain.covered(x, z) ? c : h; // the ground is cut away under a floor
    }

    /** The cell at (x, z): its tile, with `this._k` its place in it. */
    _cell(x, z, ref) {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL), a = Math.floor(i / SIDE), b = Math.floor(j / SIDE), key = a * 65536 + b;
      let t = this.tiles.get(key);
      if (!t) this.tiles.set(key, (t = { x: a * SIZE, z: b * SIZE, is: new Uint8Array(SIDE * SIDE), y: new Float32Array(SIDE * SIDE), ref: new Float32Array(SIDE * SIDE) }));
      const k = (this._k = (j - b * SIDE) * SIDE + i - a * SIDE);
      if (t.is[k] && Math.abs(t.ref[k] - ref) < 0.3) return t;
      const p = this._pos, cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, y = this.floor(cx, cz, ref);
      p.x = cx; p.z = cz;
      t.y[k] = y;
      t.ref[k] = ref;
      t.is[k] = this.collision.insideAt(cx, cz, y + OVER) > y || this.collision.pushOut(p, ROOM, y + OVER, y + TALL) ? SHUT : FREE;
      return t;
    }

    /** True if a body cannot stand at (x, z); false where nothing is known. */
    blocked(x, z, ref) {
      return this.known(x, z) && this._cell(x, z, ref).is[this._k] === SHUT;
    }

    /** True if somebody can walk straight from a to b, points [x, y, z]. They may start in a tight spot, to get out of it. */
    clear(a, b) {
      const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL * 0.8)));
      let last = NaN, out = false;
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = a[0] + dx * u, z = a[2] + dz * u;
        if (!this.known(x, z)) { last = NaN; continue; }
        const t = this._cell(x, z, a[1] + (b[1] - a[1]) * u), y = t.y[this._k];
        if (t.is[this._k] === SHUT) { if (out || i === n || u * n * CELL > 1.2) return false; continue; }
        if (Math.abs(y - last) > STEP) return false;
        out = true;
        last = y;
      }
      return true;
    }
  }

  Rome.Footing = Footing;
})(window.Rome);
