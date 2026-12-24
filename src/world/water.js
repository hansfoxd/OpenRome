/**
 * Water: the open waters of the plan as flat surfaces. Like the ground, they
 * are few and static, so they are built once for the whole map instead of
 * per chunk. This is plain geometry from the data and holds no modelled
 * assets. Waters whose state is `covered` or `gone` are not drawn, and an open canal is
 * built as a stone channel by world/canals.js instead. The mesh
 * notes which record each run of triangles belongs to (`userData.owners`, as
 * in world/massing.js).
 */
(function (Rome) {
  'use strict';

  const LIFT = 0.05;

  /** Returns an array of THREE.Mesh (empty if the plan has no open water). */
  function buildMeshes(plan, terrain, material) {
    const isPoint = Rome.schema.isPoint;
    const pos = [];
    const owners = [];
    const uv = [], col = [];
    const river = new THREE.Color(Rome.palette.river), clear = new THREE.Color(Rome.palette.water);
    let tint = clear;
    const surface = Rome.textures.of('water');
    const tri = (a, b, c) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (const p of [a, b, c]) { uv.push(p[0] / surface.size, p[2] / surface.size, surface.layer); col.push(tint.r, tint.g, tint.b); }
    };

    for (const rec of plan.records('waters')) {
      const ring = rec.polygon;
      if (rec.state !== 'open' || !Array.isArray(ring) || ring.length < 3 || !ring.every(isPoint)) continue;
      owners.push({ from: pos.length / 9, kind: 'waters', id: rec.id });
      tint = rec.type === 'river' ? river : clear;
      let y = rec.surface;
      if (!Number.isFinite(y)) {
        // No surveyed level: lie just above the lowest ground on the outline.
        y = Infinity;
        for (const p of ring) y = Math.min(y, terrain.heightAt(p[0], p[1]));
        y += LIFT;
      }
      const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
        const a = [ring[i][0], y, ring[i][1]];
        const b = [ring[j][0], y, ring[j][1]];
        const c = [ring[k][0], y, ring[k][1]];
        // Facing up, whichever way round the outline and its triangles run.
        if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0) tri(a, b, c);
        else tri(a, c, b);
      }
    }

    for (const rec of plan.records('watercourses')) {
      const pts = rec.points;
      if (rec.state !== 'open' || (rec.type === 'canal' && Rome.canals) || !Array.isArray(pts) || pts.length < 2 || !pts.every(isPoint)) continue;
      owners.push({ from: pos.length / 9, kind: 'watercourses', id: rec.id });
      tint = clear;
      const half = (rec.width || 1) / 2;
      const v = (x, z) => [x, terrain.heightAt(x, z) + LIFT, z];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len === 0) continue;
        const ox = (-(b[1] - a[1]) / len) * half;
        const oz = ((b[0] - a[0]) / len) * half;
        const p0 = v(a[0] + ox, a[1] + oz), p1 = v(a[0] - ox, a[1] - oz);
        const p2 = v(b[0] + ox, b[1] + oz), p3 = v(b[0] - ox, b[1] - oz);
        tri(p0, p2, p1);
        tri(p1, p2, p3);
      }
    }

    if (!pos.length) return [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aTex', new THREE.Float32BufferAttribute(uv, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.userData.owners = owners;
    return [mesh];
  }

  Rome.water = { buildMeshes };
})(window.Rome);
