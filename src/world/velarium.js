/**
 * The velarium: the awning of the Colosseum, for the city (ecs/systems/velarium.js) and for the games (src/arena/).
 * Only the 240 masts, the sailors who worked it and "two thirds covered" are known; the shape is
 * an estimate: 80 cables, one from the middle mast of each bay, run down to an oval ring of rope hung high over the lower
 * seats, and a strip of cloth sags between each pair. The arena and the first rows are left open to the sky. All of it stays
 * above 49 m, over the roof of the top gallery, so no seat looks through it at another seat or at the sand.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  const lerp = (a, b, t) => a + (b - a) * t;

  // In metres: how far inside the outer wall the masts and the ring of rope are, the height of each, the sag of a cable; then
  // the part of the cable under cloth, and the depth of a strip's fold and the light on its under side as shares.
  const SHAPE = { mast: 0.1, ring: 36, top: 57.6, low: 52.5, sag: 2.2, from: 0.05, to: 0.985, fold: 0.13, under: 0.72, mastFoot: 48.3, mastTop: 58 };
  // `gap`: the slit at each side of a strip, a share of its width. The far awning has no ropes but has masts of its own,
  // since the model of the masts leaves them out from afar.
  const DETAIL = { near: { along: 6, across: 4, gap: 0.03, ropes: true }, far: { along: 2, across: 1, gap: 0, masts: true } };

  /** The awning's spec for a landmark: { outer: [a, b], bays }, or null where none is known. */
  const specOf = (rec) => Rome.seating.arenaOf(rec.modelId);

  /** The awning of landmark `rec` in world coordinates at 'near' (11,000 triangles) or 'far' (1,100). */
  function geometry(rec, terrain, detail) {
    const spec = specOf(rec), D = DETAIL[detail], V = SHAPE, [A, B] = spec.outer, n = spec.bays, M = 7200, cum = [0], ribs = [];
    for (let k = 1; k <= M; k++) { const q = ((k - 0.5) / M) * Math.PI * 2; cum.push(cum[k - 1] + Math.hypot(A * Math.sin(q), B * Math.cos(q))); }
    for (let i = 0, k = 0; i < n; i++) { // equal arcs, as the bays of the model
      while (cum[k + 1] < (i / n) * cum[M]) k++;
      const q = ((k + ((i / n) * cum[M] - cum[k]) / (cum[k + 1] - cum[k])) / M) * Math.PI * 2;
      const x = A * Math.cos(q), y = B * Math.sin(q), nx = Math.cos(q) / A, ny = Math.sin(q) / B, l = Math.hypot(nx, ny);
      ribs.push([x, y, nx / l, ny / l]);
    }
    /** The cable of rib i at t, 0 at the mast and 1 at the ring. */
    const cable = (i, t) => {
      const [x, y, nx, ny] = ribs[(i + n) % n], o = lerp(V.mast, V.ring, t);
      return new THREE.Vector3(x - nx * o, y - ny * o, lerp(V.top, V.low, t) - V.sag * 4 * t * (1 - t));
    };
    const pos = [], nrm = [], col = [], up = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const vert = (p, m, c, k) => { pos.push(p.x, p.y, p.z); nrm.push(m.x, m.y, m.z); col.push(c.r * k, c.g * k, c.b * k); };
    // Both faces carry the normal of the upper one: sunlight comes through the cloth, and the under side glows, dimmer.
    const tri = (a, b, c, colour) => {
      up.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
      if (up.z < 0) { up.negate(); const t = b; b = c; c = t; }
      for (const p of [a, b, c]) vert(p, up, colour, 1);
      for (const p of [a, c, b]) vert(p, up, colour, V.under);
    };
    const cloths = [P.woolUndyed, P.woolUndyed, P.woolWhite, P.woolUndyed, P.woolOchre].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const strip = (u, v) => {               // u along the cable, v across the strip; it hangs in a fold between the cables
        const t = lerp(V.from, V.to, u), a = cable(i, t), b = cable(i + 1, t), w = a.distanceTo(b);
        const p = a.lerp(b, lerp(D.gap, 1 - D.gap, v));
        p.z -= 0.15 + w * V.fold * 4 * v * (1 - v) * (1 + 0.25 * Math.sin(i * 2.4 + u * 5));
        return p;
      };
      for (let a = 0; a < D.along; a++) for (let b = 0; b < D.across; b++) {
        const p = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(([k, m]) => strip(k / D.along, m / D.across));
        tri(p[0], p[1], p[2], cloths[i % cloths.length]); tri(p[0], p[2], p[3], cloths[i % cloths.length]);
      }
    }
    // the cables and the ring: three-sided ropes
    const hemp = new THREE.Color(P.woolBrown), side = new THREE.Vector3(), top = new THREE.Vector3(), m = new THREE.Vector3();
    const rope = (p, q, r) => {
      e1.subVectors(q, p).normalize(); side.set(-e1.y, e1.x, 0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); top.crossVectors(e1, side);
      const at = (o, k) => { const h = (k / 3) * Math.PI * 2; return o.clone().addScaledVector(side, Math.cos(h) * r).addScaledVector(top, Math.sin(h) * r); };
      for (let k = 0; k < 3; k++) {
        const h = ((k + 0.5) / 3) * Math.PI * 2; m.set(0, 0, 0).addScaledVector(side, Math.cos(h)).addScaledVector(top, Math.sin(h));
        const a = at(p, k), b = at(q, k), c = at(q, k + 1), d = at(p, k + 1);
        for (const v of [a, b, c, a, c, d]) vert(v, m, hemp, 1);
      }
    };
    for (let i = 0; D.masts && i < n; i++) {
      const p = cable(i, 0), q = p.clone(); p.z = V.mastFoot; q.z = V.mastTop;
      rope(p, q, 0.2);
    }
    for (let i = 0; D.ropes && i < n; i++) {
      for (let k = 0; k < D.along; k++) rope(cable(i, k / D.along), cable(i, (k + 1) / D.along), 0.07);
      rope(cable(i, 1), cable(i + 1, 1), 0.12);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [['position', pos], ['normal', nrm], ['color', col]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 3));
    // model frame (x, y, z up) to the world, as in world/seating.js
    const [X, Z] = rec.position, h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    return g.applyMatrix4(new THREE.Matrix4().set(c, s, 0, X, 0, 0, 1, terrain.heightAt(X, Z), s, -c, 0, Z, 0, 0, 0, 1));
  }

  Rome.velarium = { specOf, geometry };
})(window.Rome);
