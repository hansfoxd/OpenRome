/**
 * FarTiles: the far quarters of the city, drawn SIDE by SIDE chunks in one mesh.
 *
 * A chunk built `far` (render/lod.js) is small, a few thousand triangles, but there are 850 to 1,100 of them in sight, and what a
 * frame costs the processor is not their triangles: it is the bookkeeping for each separate mesh (the test against the view, the
 * sorting, the uniforms and the draw call of its own). Laid together by tile they are 80 to 90 meshes.
 *
 * The chunk's own mesh stays what it was for everything but the drawing: its entity, its colours and its records are untouched,
 * and a ray still finds it and its `userData.owners` (render/picking.js), through `hidden`, which RenderContext.pickables hands
 * on. It is taken out of the scene's own list, though: 1,000 meshes that are only passed over cost a frame 0.6 ms all the same.
 * Its arrays are never sent to the graphics card, so they stay in the page (28 bytes a corner more than a chunk that is drawn by
 * itself): they are what a tile is laid together from again when one of its chunks comes or goes. The tile's own arrays go once
 * they are on the card, and no ray is tried on it.
 *
 * A chunk that takes the place of another (the camera moved, or an edit) is in its tile in the same frame, and so is one that
 * goes: else a hole or two copies would show. Chunks that fill empty ground wait until their tile has been quiet for SETTLE ms.
 * `?notiles` turns all this off.
 */
(function (Rome) {
  'use strict';

  const SIDE = 4; // chunks along a tile's side
  const SETTLE = 300, LATEST = 1200; // ms a tile waits for more chunks before it is laid together, and at most
  const noRay = function () {};
  const free = function () { this.array = null; };

  class FarTiles {
    constructor(render) {
      this.render = render;
      this.on = !/[?&]notiles/.test(window.location.search);
      this.tiles = new Map(); // 'i,j' -> { key, members: Set of chunk meshes, mesh, first, last, urgent }
      this._waiting = new Set();
      /** The chunks' own meshes that a tile is drawn for: not in the scene, but there for a ray. */
      this.hidden = new Set();
      /** For the frame-rate overlay and the checks: tiles laid together since the start, and the ms it took. */
      this.built = 0;
      this.ms = 0;
    }

    /** Whether a chunk's mesh still has all its arrays (it was never drawn by itself) and is drawn whole. */
    static intact(mesh) {
      const g = mesh.geometry, p = g.getAttribute('position'), t = g.getAttribute('aTex'), c = g.getAttribute('color'), n = g.getAttribute('normal'), e = mesh.matrixWorld.elements;
      return !!(p && p.array && t && t.array && c && c.data && c.data.array && n && n.data && n.data.array && c.data.stride === 4 && n.data.stride === 4 && !g.index &&
        g.drawRange.start === 0 && g.drawRange.count === Infinity && !Array.isArray(mesh.material) &&
        e[0] === 1 && e[5] === 1 && e[10] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0 && e[1] === 0 && e[2] === 0 && e[4] === 0 && e[6] === 0 && e[8] === 0 && e[9] === 0);
    }

    /** Takes the far mesh of `chunk` ({ col, row }) into its tile. False if it cannot be: then it is drawn by itself, as ever. */
    add(chunk, mesh, urgent) {
      if (!this.on || mesh.material !== this.render.planMaterial || !FarTiles.intact(mesh)) return false;
      const key = Math.floor(chunk.col / SIDE) + ',' + Math.floor(chunk.row / SIDE);
      let t = this.tiles.get(key);
      if (!t) this.tiles.set(key, (t = { key, members: new Set(), mesh: null, first: 0, last: 0, urgent: false }));
      t.members.add(mesh);
      mesh.userData.farTile = t;
      this.render.scene.remove(mesh);
      this.hidden.add(mesh);
      this._touch(t, urgent);
      return true;
    }

    /** A chunk's mesh is taken out of the world. */
    remove(mesh) {
      const t = mesh.userData.farTile;
      if (!t) return;
      mesh.userData.farTile = null;
      this.hidden.delete(mesh);
      t.members.delete(mesh);
      this._touch(t, true);
    }

    _touch(t, urgent) {
      const now = performance.now();
      if (!this._waiting.has(t)) { this._waiting.add(t); t.first = now; }
      t.last = now;
      if (urgent) t.urgent = true;
    }

    /** Before each picture: lays together the tiles that must not wait, and one of those that have waited long enough. */
    update() {
      if (!this._waiting.size) return;
      const now = performance.now();
      let slow = null;
      for (const t of this._waiting) {
        if (t.urgent) this._build(t);
        else if (!slow && (now - t.last > SETTLE || now - t.first > LATEST)) slow = t;
      }
      if (slow) this._build(slow);
    }

    _build(t) {
      const start = performance.now(), old = t.mesh;
      this._waiting.delete(t);
      t.urgent = false;
      t.mesh = null;
      let n = 0, sway = false, one = null;
      for (const m of t.members) { n += m.geometry.getAttribute('position').count; sway = sway || !!m.geometry.getAttribute('aSway'); one = one || m; }
      if (n) {
        const G = one.geometry;
        const pos = new Float32Array(n * 3), tex = new Float32Array(n * 3);
        const col = new (G.getAttribute('color').data.array.constructor)(n * 4), nor = new (G.getAttribute('normal').data.array.constructor)(n * 4);
        const ball = new THREE.Sphere();
        let at = 0;
        for (const m of t.members) {
          const g = m.geometry, k = g.getAttribute('position').count;
          pos.set(g.getAttribute('position').array.subarray(0, k * 3), at * 3);
          tex.set(g.getAttribute('aTex').array.subarray(0, k * 3), at * 3);
          col.set(g.getAttribute('color').data.array.subarray(0, k * 4), at * 4);
          nor.set(g.getAttribute('normal').data.array.subarray(0, k * 4), at * 4);
          if (!g.boundingSphere) g.computeBoundingSphere();
          if (at) ball.union(g.boundingSphere); else ball.copy(g.boundingSphere);
          at += k;
        }
        const g = new THREE.BufferGeometry();
        const tint = new THREE.InterleavedBuffer(col, 4), lean = new THREE.InterleavedBuffer(nor, 4);
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.InterleavedBufferAttribute(tint, 3, 0, true));
        g.setAttribute('aTex', new THREE.BufferAttribute(tex, 3));
        g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(tint, 1, 3, true));
        if (sway) g.setAttribute('aSway', new THREE.InterleavedBufferAttribute(lean, 1, 3, true));
        g.setAttribute('normal', new THREE.InterleavedBufferAttribute(lean, 3, 0, true));
        g.boundingSphere = ball;
        g.getAttribute('position').onUpload(free);
        g.getAttribute('aTex').onUpload(free);
        tint.onUpload(free);
        lean.onUpload(free);
        const mesh = new THREE.Mesh(g, this.render.planMaterial);
        mesh.raycast = noRay; // the chunks' own meshes answer for it
        mesh.userData.detail = 'far';
        mesh.userData.tileOf = t.key;
        this.render.addStatic(mesh);
        t.mesh = mesh;
      } else {
        this.tiles.delete(t.key);
      }
      if (old) this.render.remove(old);
      this.built++;
      this.ms += performance.now() - start;
    }

    /** Off: every chunk is drawn by itself again (for a view that changes the chunks' own meshes); on: those built from now on are tiled. */
    setOn(on) {
      if (this.on === on) return;
      this.on = on;
      if (on) return;
      for (const t of this.tiles.values()) {
        for (const m of t.members) { m.userData.farTile = null; this.render.scene.add(m); }
        if (t.mesh) this.render.remove(t.mesh);
      }
      this.tiles.clear();
      this._waiting.clear();
      this.hidden.clear();
      this.render.touched(); // the far shadows and the open sky are drawn from the scene's list
    }
  }

  Rome.FarTiles = FarTiles;
})(window.Rome);
