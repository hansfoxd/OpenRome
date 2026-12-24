/**
 * Beyond the map edge: what lies outside the plan, drawn far-only
 * and faded so it reads as not part of the playable map.
 *
 *  ground     a ring of coarse ground round the plan, at the height of the nearest edge ground, desaturated and
 *             fading into the haze with distance
 *  arcades    each aqueduct record with a `beyondBearing` (grade D) whose first point is on the map edge carries on past
 *             it on that bearing for FAR metres, in the same arcade geometry as the plan's (world/massing.js, 'far'),
 *             the channel rising upstream at the record's own gradient, then given the same grey and haze
 *
 * With a map limit (`plan.limit`) the same ground lies wherever a square is not built. It is then finer, keeps the ground's
 * colour at the edge and loses it over FADE metres, is cut under buildings that reach over the edge, and has a skirt and a
 * low rim under the edge, so that no gap shows where houses stop half way.
 *
 * Nothing here is solid, pickable or part of a chunk. `build(plan, terrain)` returns THREE meshes for `render.addStatic`.
 */
(function (Rome) {
  'use strict';

  const FAR = 1600; // m beyond the edge: past the view distance, so the haze hides the end
  const CELL = 100; // m, ground cell
  const FADE = 700; // m, with a map limit
  const RIM = 40, DROP = 1.5, SKIRT = 4; // m: how far the ring reaches in under the edge, how much lower, and how deep its skirt goes
  const GREY = 0.62; // share of the colour taken out
  const HAZE = 0.55; // share of the haze colour reached at FAR

  function rgb(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  }

  /** The colour `c` with its saturation taken out and the haze mixed in by `t` (0 at the edge, 1 at FAR). */
  function fade(c, haze, t, grey) {
    const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    const k = HAZE * Math.min(1, Math.max(0, t));
    return [0, 1, 2].map((i) => (c[i] + (l - c[i]) * (grey === undefined ? GREY : grey)) * (1 - k) + haze[i] * k);
  }

  /** How far (x, z) lies outside the plan rectangle, in metres. */
  function outside(b, x, z) {
    return Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
  }

  /** How far a point lies from the nearest square that is built, as a function of (x, z). */
  function toBuilt(plan, g) {
    const has = new Set(plan.squares), S = g.size, boxes = [];
    for (const key of plan.squares) {
      const [i, j] = key.split(',').map(Number), x = g.minX + i * S, z = g.minZ + j * S;
      if (has.has((i - 1) + ',' + j) && has.has((i + 1) + ',' + j) && has.has(i + ',' + (j - 1)) && has.has(i + ',' + (j + 1))) continue; // never the nearest
      boxes.push([x, z, Math.min(plan.bounds.maxX, x + S), Math.min(plan.bounds.maxZ, z + S)]);
    }
    return (x, z) => {
      let best = Infinity;
      for (const b of boxes) {
        const dx = Math.max(b[0] - x, 0, x - b[2]), dz = Math.max(b[1] - z, 0, z - b[3]);
        best = Math.min(best, dx * dx + dz * dz);
      }
      return Math.sqrt(best);
    };
  }

  function groundRing(plan, terrain) {
    const b = plan.bounds, limited = !!plan.limit, g = Rome.mapGrid.grid(plan.config);
    const away = limited ? toBuilt(plan, g) : (x, z) => outside(b, x, z);
    const pos = [], col = [];
    // with a limit the ring meets the ground in plain sight, so its colours are linear, as the ground's own are
    const colour = (hex) => (limited ? new THREE.Color(hex).toArray() : rgb(hex));
    const ground = colour(Rome.palette.ground), haze = colour(Rome.palette.hazeShade);
    const vert = (x, z) => {
      pos.push(x, terrain.heightAt(x, z), z);
      const d = away(x, z);
      col.push(...(limited ? fade(ground, haze, d / FADE, GREY * Math.min(1, d / FADE)) : fade(ground, haze, d / FAR)));
    };
    const put = (x, y, z) => { vert(x, z); pos[pos.length - 2] = y; };
    /** A triangle of the limited ring, less what buildings that reach over the edge cover. */
    const cut = (p, q, r) => {
      const t = [p, q, r], left = terrain.uncovered(t);
      if (left.length === 1 && left[0] === t) { for (const v of t) vert(v[0], v[1]); return; }
      const h = t.map((v) => terrain.heightAt(v[0], v[1]));
      const ux = q[0] - p[0], uz = q[1] - p[1], vx = r[0] - p[0], vz = r[1] - p[1], det = ux * vz - uz * vx;
      const gx = ((h[1] - h[0]) * vz - (h[2] - h[0]) * uz) / det, gz = ((h[2] - h[0]) * ux - (h[1] - h[0]) * vx) / det;
      const at = (v) => put(v[0], h[0] + gx * (v[0] - p[0]) + gz * (v[1] - p[1]), v[1]);
      for (const o of left) for (let k = 1; k < o.length - 1; k++) { at(o[0]); at(o[k]); at(o[k + 1]); }
    };
    const rect = (x0, x1, z0, z1) => {
      const cell = limited ? plan.chunkSize / 2 : CELL;
      const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell));
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const xa = x0 + ((x1 - x0) * i) / nx, xb = x0 + ((x1 - x0) * (i + 1)) / nx;
          const za = z0 + ((z1 - z0) * j) / nz, zb = z0 + ((z1 - z0) * (j + 1)) / nz;
          if (limited) { cut([xa, za], [xa, zb], [xb, za]); cut([xb, za], [xa, zb], [xb, zb]); continue; }
          vert(xa, za); vert(xa, zb); vert(xb, za);
          vert(xb, za); vert(xa, zb); vert(xb, zb);
        }
      }
    };
    if (!limited) {
      rect(b.minX - FAR, b.minX, b.minZ - FAR, b.maxZ + FAR);
      rect(b.maxX, b.maxX + FAR, b.minZ - FAR, b.maxZ + FAR);
      rect(b.minX, b.maxX, b.minZ - FAR, b.minZ);
      rect(b.minX, b.maxX, b.maxZ, b.maxZ + FAR);
    } else {
      const n = Math.ceil(FAR / g.size), has = new Set(plan.squares), S = g.size;
      for (let j = -n; j < g.rows + n; j++) {
        for (let i = -n; i < g.cols + n; i++) {
          const x = g.minX + i * S, z = g.minZ + j * S;
          if (has.has(i + ',' + j)) { // the last row and column of the map can be part of a square
            if (x + S > b.maxX + 1) rect(b.maxX, x + S, z, z + S);
            if (z + S > b.maxZ + 1) rect(x, Math.min(b.maxX, x + S), b.maxZ, z + S);
          } else if (away(x + S / 2, z + S / 2) < FAR + S / 2) rect(x, x + S, z, z + S);
        }
      }
      // along each side, inwards normal (nx, nz): the skirt down from the edge, seen from both sides, and the rim
      const side = (xa, za, xb, zb, nx, nz) => {
        const n = Math.max(1, Math.round((Math.abs(xb - xa) + Math.abs(zb - za)) / 8)), H = (x, z) => terrain.heightAt(x, z);
        for (let i = 0; i < n; i++) {
          const p = [xa + ((xb - xa) * i) / n, za + ((zb - za) * i) / n], q = [xa + ((xb - xa) * (i + 1)) / n, za + ((zb - za) * (i + 1)) / n];
          const quad = (A, B, C, D) => { for (const v of [A, B, C, A, C, D, A, C, B, A, D, C]) put(v[0], v[1], v[2]); };
          quad([p[0], H(p[0], p[1]), p[1]], [q[0], H(q[0], q[1]), q[1]], [q[0], H(q[0], q[1]) - SKIRT, q[1]], [p[0], H(p[0], p[1]) - SKIRT, p[1]]);
          for (let k = 0; k < RIM; k += RIM / 5) {
            const at = (o, d) => { const x = o[0] + nx * d, z = o[1] + nz * d; return [x, H(x, z) - DROP, z]; };
            quad(at(p, k), at(q, k), at(q, k + RIM / 5), at(p, k + RIM / 5));
          }
        }
      };
      for (const key of plan.squares) {
        const [i, j] = key.split(',').map(Number), x0 = g.minX + i * S, z0 = g.minZ + j * S, x1 = Math.min(b.maxX, x0 + S), z1 = Math.min(b.maxZ, z0 + S);
        const open = (p, q) => p >= 0 && q >= 0 && p < g.cols && q < g.rows && !has.has(p + ',' + q); // on the map and not built
        if (open(i - 1, j)) side(x0, z0, x0, z1, 1, 0);
        if (open(i + 1, j)) side(x1, z0, x1, z1, -1, 0);
        if (open(i, j - 1)) side(x0, z0, x1, z0, 0, 1);
        if (open(i, j + 1)) side(x0, z1, x1, z1, 0, -1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.userData.noFarShadow = true;
    mesh.raycast = () => {};
    return mesh;
  }

  /** The bays of record `r` past the edge, in the shape the plan's own bays have. */
  function baysOf(r) {
    const p0 = r.points[0];
    const b = (r.beyondBearing * Math.PI) / 180;
    const ux = Math.sin(b), uz = -Math.cos(b);
    const bay = r.bay || 8;
    const count = Math.max(1, Math.round(FAR / bay));
    const step = FAR / count;
    let len = 0;
    for (let i = 1; i < r.points.length; i++) len += Math.hypot(r.points[i][0] - r.points[i - 1][0], r.points[i][1] - r.points[i - 1][1]);
    // The channel rises upstream at the gradient of the record's own run; none when it has no levels.
    const grade = Number.isFinite(r.levelStart) && Number.isFinite(r.levelEnd) && len > 0 ? (r.levelStart - r.levelEnd) / len : NaN;
    const at = (d) => [p0[0] + ux * d, p0[1] + uz * d];
    const level = (d) => (Number.isFinite(grade) ? r.levelStart + grade * d : NaN);
    const out = [];
    for (let k = 0; k < count; k++) {
      out.push({ record: r, a: at(k * step), b: at((k + 1) * step), levelA: level(k * step), levelB: level((k + 1) * step),
        first: false, last: k === count - 1, turnFrom: null });
    }
    return out;
  }

  function arcades(plan, terrain, material) {
    const b = plan.bounds;
    if (plan.limit) return []; // they start at the map's edge, out of sight
    const haze = rgb(Rome.palette.hazeShade);
    const meshes = [];
    for (const r of plan.records('aqueducts')) {
      if (r.structure === 'underground' || !Number.isFinite(r.beyondBearing) || !Array.isArray(r.points) || r.points.length < 2) continue;
      const p = r.points[0];
      if (outside(b, p[0], p[1]) > 0 || (p[0] < b.maxX - 1 && p[0] > b.minX + 1 && p[1] < b.maxZ - 1 && p[1] > b.minZ + 1)) continue; // not on the edge
      const chunk = { footprints: [], streetParts: [], junctions: [], landmarks: [], aqueductBays: baysOf(r), wallParts: [], gates: [], fillers: [], derived: [] };
      const mesh = Rome.massing.buildChunkMesh(chunk, terrain, material, null, 'far');
      if (!mesh) continue;
      const pos = mesh.geometry.getAttribute('position'), col = mesh.geometry.getAttribute('color');
      for (let i = 0; i < col.count; i++) {
        const c = fade([col.getX(i), col.getY(i), col.getZ(i)], haze, outside(b, pos.getX(i), pos.getZ(i)) / FAR);
        col.setXYZ(i, c[0], c[1], c[2]);
      }
      col.needsUpdate = true;
      mesh.userData.noFarShadow = true;
      mesh.raycast = () => {};
      meshes.push(mesh);
    }
    return meshes;
  }

  function build(plan, terrain) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    return [groundRing(plan, terrain)].concat(arcades(plan, terrain, material));
  }

  Rome.beyond = { build, FAR };
})(window.Rome);
