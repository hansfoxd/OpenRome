/**
 * Wading: the water one can walk into, and what is under it. The walker (ecs/systems/player.js) asks here for the ground, so that water
 * is not a floor to run over but something to wade and to swim in.
 *
 *   river    the open Tiber: its level, its bed and its mud banks from the map of world/shore.js, its current from world/river.js
 *   pools    every level face of water that the city draws: the basins of the fountains, the pools of the baths, gardens and
 *            houses, the canals (`userData.wet` of the meshes, world/massing.js), and the open basins and streams of world/water.js.
 *            A pool is as deep as the floor that lies under its face, or `settings.deep` where none is drawn.
 *
 * Only the walker asks. Those who fly, the people of the city and all that is set down on the ground still find the face of a pool
 * where it is drawn. Nothing here is stored as a record.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** m of water where no floor is drawn: in a pool or canal, in an open basin of the plan, in a stream; and the least there is in a pool. */
    deep: 1.7, basin: 2, stream: 0.3, least: 0.3,
    /** How steeply the bed falls away from the drawn edge of the river (m a metre), and m from a quay within which it is as deep as it is. */
    shelf: 0.35, quay: 7,
    /** The current: m/s that it carries a swimmer, and m from the edge at which it is as strong as that. */
    current: 0.55, stream0: 1, stream1: 12,
    beached: 4, // m that the bank may rise over the deck of a boat drawn in to it
  };
  const SMALL = 0.04; // m2: a smaller face is the water in a bucket or a cup
  const NEAR = 5, MOVED = 2; // m round the walker within which the faces are kept at hand, and after how far they are looked up again
  const OVER = 1.35; // m over the highest step that the water may stand and still be the water one is in
  const SAME = 0.02; // m: a floor this close to a face of water is that face

  /** Whether a triangle of water is part of a pool: level, and not too small. */
  function isPool(a, b, c) {
    if (Math.abs(a[1] - b[1]) > 0.03 || Math.abs(a[1] - c[1]) > 0.03) return false;
    return Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2 > SMALL;
  }

  function within(f, x, z) {
    const s = (a, b) => (f[b] - f[a]) * (z - f[a + 1]) - (f[b + 1] - f[a + 1]) * (x - f[a]);
    const p = s(0, 2), q = s(2, 4), r = s(4, 0);
    return (p >= -1e-6 && q >= -1e-6 && r >= -1e-6) || (p <= 1e-6 && q <= 1e-6 && r <= 1e-6);
  }

  class Wading {
    constructor(plan, terrain, collision) {
      this.plan = plan;
      this.terrain = terrain;
      this.collision = collision;
      this.pools = new Map(); // key of a chunk or an interior -> { f: numbers, nine a triangle, deep, x0, x1, z0, z1 }
      this.shore = null;
      this.net = null;
      this._near = [];
      this._at = null;
      this._way = { x: NaN, z: NaN, s: 0, tx: 0, tz: 0 };
      /** What the last `ground` found: `level` of the water there (-Infinity: none), `river`, and in the river `off` m from the edge. */
      this.hit = { level: -Infinity, river: false, off: 0 };
    }

    /** The open waters of the whole map, drawn again after an edit: `map` of world/shore.js or null, and the mesh of world/water.js. */
    open(map, meshes) {
      this.shore = map;
      this.net = map ? Rome.river.build(this.plan, this.terrain) : null;
      this.quays = map && Rome.quays ? Rome.quays.banks(this.plan) : [];
      for (const key of ['basins', 'streams']) this.set(key, null);
      const parts = { waters: [], watercourses: [] };
      for (const mesh of meshes) {
        const p = mesh.geometry.getAttribute('position').array, own = mesh.userData.owners;
        own.forEach((o, i) => { for (let v = o.from * 9, end = i + 1 < own.length ? own[i + 1].from * 9 : p.length; v < end; v++) parts[o.kind].push(p[v]); });
      }
      this.set('basins', parts.waters, settings.basin);
      this.set('streams', parts.watercourses, settings.stream);
    }

    /** The faces of water of a chunk or an interior; null or none when it goes. */
    set(key, faces, deep) {
      this._at = null;
      if (!faces || !faces.length) { this.pools.delete(key); return; }
      const e = { f: faces, deep: deep || settings.deep, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
      for (let i = 0; i < faces.length; i += 3) {
        e.x0 = Math.min(e.x0, faces[i]); e.x1 = Math.max(e.x1, faces[i]);
        e.z0 = Math.min(e.z0, faces[i + 2]); e.z1 = Math.max(e.z1, faces[i + 2]);
      }
      this.pools.set(key, e);
    }

    /** The faces round (x, z): [[x, z, x, z, x, z, y, deep]]. */
    _round(x, z) {
      if (this._at && Math.hypot(this._at[0] - x, this._at[1] - z) < MOVED) return this._near;
      const out = (this._near = []);
      this._at = [x, z];
      for (const e of this.pools.values()) {
        if (x < e.x0 - NEAR || x > e.x1 + NEAR || z < e.z0 - NEAR || z > e.z1 + NEAR) continue;
        for (let i = 0, f = e.f; i < f.length; i += 9) {
          if (Math.min(f[i], f[i + 3], f[i + 6]) > x + NEAR || Math.max(f[i], f[i + 3], f[i + 6]) < x - NEAR) continue;
          if (Math.min(f[i + 2], f[i + 5], f[i + 8]) > z + NEAR || Math.max(f[i + 2], f[i + 5], f[i + 8]) < z - NEAR) continue;
          out.push([f[i], f[i + 2], f[i + 3], f[i + 5], f[i + 6], f[i + 8], f[i + 1], e.deep]);
        }
      }
      return out;
    }

    /** The highest face of a pool at (x, z) that is no higher than `reach`, or null. */
    _pool(x, z, reach) {
      let best = null;
      for (const f of this._round(x, z)) if (f[6] <= reach && (!best || f[6] > best[6]) && within(f, x, z)) best = f;
      return best;
    }

    /** Metres from the edge of the river, above 0 in the water and below 0 on the mud, evened out between the cells of the map; null far from it. */
    _off(x, z) {
      const m = this.shore;
      if (!m) return null;
      const h = m.cell / 2, u = (x - m.x0 - h) / m.cell, v = (z - m.z0 - h) / m.cell, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      if (i < 0 || j < 0 || i >= m.cols - 1 || j >= m.rows - 1) return null;
      const q = (p, r) => m.data[((j + r) * m.cols + i + p) * 2];
      if (!q(0, 0) && !q(1, 0) && !q(0, 1) && !q(1, 1)) return null;
      const n = (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b;
      return m.least + (n / 255) * (m.most - m.least);
    }

    /** True if the surface at height y over (x, z) is the face of a pool: something to stand in, not on. */
    isFace(x, z, y) { const f = this._pool(x, z, y + SAME); return !!f && Math.abs(f[6] - y) <= SAME; }

    /**
     * The height one stands at in (x, z), no higher than `reach`: on the ground, on a floor, or under water on what lies there. `bare`: the ground
     * without the solids (PlayerBodySystem `_bare`), or -Infinity to leave it out, for a point beside the feet. For the middle of the feet `hit` is set.
     */
    ground(x, z, reach, bare) {
      const c = this.collision, middle = bare > -Infinity, solid = c.groundAt(x, z, reach), hit = this.hit;
      if (middle) { hit.level = -Infinity; hit.river = false; }
      if (bare > solid && c.afloat && c.boats.length) { // on a boat that lies with its side in the bank one stands on its deck
        const deck = c.deckAt(x, z, reach);
        if (deck > bare - settings.beached) return deck;
      }
      const f = this._pool(x, z, reach + OVER);
      if (f && solid <= f[6] + SAME) {
        const h = this.terrain.heightAt(x, z);
        if (h <= f[6] + 0.05 || this.terrain.covered(x, z)) { // else it lies buried
          const floor = Math.max(c.groundAt(x, z, Math.min(reach, f[6] - SAME)), h < f[6] ? h : -Infinity, f[6] - f[7]);
          if (middle) hit.level = f[6];
          return Math.min(floor, f[6] - settings.least);
        }
      }
      const river = middle && this.net ? this.net.surface : -Infinity;
      if (solid > bare && solid < river && c.afloat && c.boats.length && c.deckAt(x, z, reach) >= solid) return solid; // the floor of a boat may lie under the river: it is dry
      if (reach > river - 5 && bare < river && solid < river) {
        const off = this._off(x, z);
        if (off !== null) {
          const quay = off > 0 && this.quays.some((b) => Rome.geom.distToSegment(x, z, b.a, b.b).d < settings.quay);
          const bed = quay ? bare : Math.max(bare, river - Math.max(0, off) * settings.shelf); // on the mud one stands at the level of the water
          hit.level = river; hit.river = true; hit.off = off;
          return Math.max(bed, solid);
        }
      }
      return Math.max(bare, solid);
    }

    /** True on the bank at the foot of a quay: the way up is over its wall. `y`: where the feet are. */
    underQuay(x, z, y) {
      if (!this.net || y > this.net.surface + 3 || this._off(x, z) === null) return false;
      return this.quays.some((b) => Rome.geom.distToSegment(x, z, b.a, b.b).d < settings.quay);
    }

    /** The current at (x, z) of the river, `off` m from its edge, into `out` [x, z] m/s. */
    flow(x, z, off, out) {
      const w = this._way, S = settings;
      if (!(Math.hypot(w.x - x, w.z - z) < 4)) { // the way it runs changes slowly
        let best = null;
        for (const A of this.net.axes) { const q = A.locate(x, z); if (!best || q.d < best.d) { best = q; [, , w.tx, w.tz] = A.at(q.s, 0); } }
        w.x = x; w.z = z;
      }
      const k = S.current * Rome.river.smoothstep((off - S.stream0) / (S.stream1 - S.stream0));
      out[0] = w.tx * k; out[1] = w.tz * k;
      return out;
    }
  }

  Rome.wading = { settings, isPool, Wading };
})(window.Rome);
