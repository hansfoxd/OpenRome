/**
 * Picking: what a ray through the city meets, for the crosshair and the edit modes (render/context.js `pickAt`,
 * render/props.js). three.js tries every triangle of each mesh whose sphere the ray crosses. A chunk has tens of
 * thousands of them and the crosshair looks ten times a second: 8 ms a look in a street by the Forum, up to 20.
 *
 * Here the triangles of a mesh are taken BLOCK at a time in the order they were drawn, which is building by building,
 * so a block keeps together in space, and only the blocks whose box the ray crosses are tried. The boxes of a mesh are
 * worked out when a ray first comes near it. The hits are the ones three.js finds, but for faces that are not drawn at this
 * hour: by day a shop's shutters are still in the mesh, and a ray goes through them into the shop.
 */
(function (Rome) {
  'use strict';

  const BLOCK = 64; // triangles
  const SMALL = 4 * BLOCK; // a mesh of fewer is not worth the boxes
  const PAD = 1e-3; // m, round a box: a flat floor has none of its own

  const kept = new WeakMap(); // geometry -> { array, version, box }

  /** The boxes of the blocks of geometry `g`, six numbers each: the lowest x, y, z and the highest. */
  function boxesOf(g) {
    const at = g.attributes.position, p = at.array, ix = g.index && g.index.array;
    const had = kept.get(g);
    if (had && had.array === p && had.version === at.version) return had.box;
    const n = ix ? ix.length : at.count, step = BLOCK * 3, box = new Float32Array(Math.ceil(n / step) * 6);
    for (let from = 0, o = 0; from < n; from += step, o += 6) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = from, end = Math.min(n, from + step); i < end; i++) {
        const k = (ix ? ix[i] : i) * 3, x = p[k], y = p[k + 1], z = p[k + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      box[o] = x0; box[o + 1] = y0; box[o + 2] = z0; box[o + 3] = x1; box[o + 4] = y1; box[o + 5] = z1;
    }
    kept.set(g, { array: p, version: at.version, box });
    return box;
  }

  const sphere = new THREE.Sphere(), inverse = new THREE.Matrix4(), O = new THREE.Vector3(), D = new THREE.Vector3();

  /** Does the ray from O along D meet the box at box[o] between `near` and `far`? */
  function meets(box, o, near, far) {
    let from = near, to = far;
    for (let a = 0; a < 3; a++) {
      const s = a === 0 ? O.x : a === 1 ? O.y : O.z, d = a === 0 ? D.x : a === 1 ? D.y : D.z;
      const lo = box[o + a] - PAD, hi = box[o + 3 + a] + PAD;
      if (d === 0) { if (s < lo || s > hi) return false; continue; }
      const t = (lo - s) / d, u = (hi - s) / d;
      from = Math.max(from, Math.min(t, u));
      to = Math.min(to, Math.max(t, u));
      if (from > to) return false;
    }
    return true;
  }

  /** Adds the hits of `raycaster` on `mesh` to `out`, unsorted. */
  function cast(mesh, raycaster, out) {
    const g = mesh.geometry, at = g.attributes && g.attributes.position, range = g.drawRange;
    const n = !at ? 0 : g.index ? g.index.count : at.count, drawn = range.count; // less than all of it while what lies about is left out (loose.js)
    const plain = mesh.raycast === THREE.Mesh.prototype.raycast && n > SMALL * 3 && at.array && at.itemSize === 3 && !at.isInterleavedBufferAttribute &&
      !Array.isArray(mesh.material) && range.start === 0;
    if (!plain) { mesh.raycast(raycaster, out); return; }
    const ray = raycaster.ray;
    if (g.boundingSphere === null) g.computeBoundingSphere();
    sphere.copy(g.boundingSphere).applyMatrix4(mesh.matrixWorld);
    if (!ray.intersectsSphere(sphere) || ray.origin.distanceTo(sphere.center) - sphere.radius > raycaster.far) return;
    // the ray as the mesh has it; not made unit length again, so that distances along it stay the world's
    inverse.copy(mesh.matrixWorld).invert();
    O.copy(ray.origin).applyMatrix4(inverse);
    D.copy(ray.origin).add(ray.direction).applyMatrix4(inverse).sub(O);
    const box = boxesOf(g), blocks = box.length / 6, step = BLOCK * 3;
    try {
      for (let b = 0; b < blocks; b++) {
        if (!meets(box, b * 6, raycaster.near, raycaster.far)) continue;
        const from = b;
        while (b + 1 < blocks && meets(box, (b + 1) * 6, raycaster.near, raycaster.far)) b++;
        range.start = from * step;
        range.count = Math.min((b + 1 - from) * step, drawn - range.start);
        if (range.count > 0) mesh.raycast(raycaster, out);
      }
    } finally {
      range.start = 0;
      range.count = drawn;
    }
  }

  /** Is what was hit folded away at this hour (`userData.folds`, world/massing.js)? */
  function unseen(hit) {
    const runs = hit.object.userData.folds;
    if (!runs) return false;
    let lo = 0, hi = runs.length; // the last run that starts at or before the triangle
    while (lo < hi) { const m = (lo + hi) >> 1; if (runs[m].from <= hit.faceIndex) lo = m + 1; else hi = m; }
    return lo > 0 && Rome.shoplife.away(runs[lo - 1].mark);
  }

  /** What `raycaster` meets among the meshes of `objects` (not their children), nearest first, as three.js gives it. */
  function hits(raycaster, objects) {
    const out = [];
    for (const o of objects) if (o.isMesh && o.layers.test(raycaster.layers)) cast(o, raycaster, out);
    return out.filter((hit) => !unseen(hit)).sort((a, b) => a.distance - b.distance);
  }

  Rome.picking = { hits };
})(window.Rome);
