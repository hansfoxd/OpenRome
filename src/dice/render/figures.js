/**
 * The regulars at the table: seated people whose arms reach for a point (two bones and an elbow, solved each frame), so the same
 * figure shakes a cup, pushes coins and moves a piece. Lengths in metres, feet at 0, facing +z, their left at +x. A figure is a group of
 * seven meshes in one material: seat and legs, trunk, head, two upper arms, two forearms.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const P = Rome.palette;

  class Geo {
    constructor() { this.pos = []; this.nrm = []; this.col = []; this._c = new THREE.Color(); }
    tri(a, b, c, colour) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      this._c.set(colour); for (const p of [a, b, c]) { this.pos.push(...p); this.nrm.push(n[0] / l, n[1] / l, n[2] / l); this.col.push(this._c.r, this._c.g, this._c.b); }
    }
    quad(a, b, c, d, colour) { this.tri(a, b, c, colour); this.tri(a, c, d, colour); }
    /** A tapering limb from p to q; [r0, r1] at its ends, `flat` squeezes it across z (or y, for a level one). */
    limb(p, q, r0, r1, colour, n = 8, flat = 1) {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, w = d.map((k) => k / l), up = Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      let u = [up[1] * w[2] - up[2] * w[1], up[2] * w[0] - up[0] * w[2], up[0] * w[1] - up[1] * w[0]]; const ul = Math.hypot(...u); u = u.map((k) => k / ul);
      const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      const at = (c, r, k) => { const a = ((k + 0.5) / n) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * flat; return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y]; };
      for (let k = 0; k < n; k++) { this.quad(at(p, r0, k), at(p, r0, k + 1), at(q, r1, k + 1), at(q, r1, k), colour); if (r1 > 0.001) this.tri(q, at(q, r1, k), at(q, r1, k + 1), colour); if (r0 > 0.001) this.tri(p, at(p, r0, k + 1), at(p, r0, k), colour); }
    }
    ball(c, r, colour, s = [1, 1, 1], n = 10, rows = 6) {
      const at = (i, k) => { const t = (i / rows) * Math.PI, a = (k / n) * Math.PI * 2; return [c[0] + Math.sin(t) * Math.cos(a) * r * s[0], c[1] + Math.cos(t) * r * s[1], c[2] + Math.sin(t) * Math.sin(a) * r * s[2]]; };
      for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) { if (i) this.tri(at(i, k), at(i, k + 1), at(i + 1, k), colour); if (i < rows - 1) this.tri(at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), colour); }
    }
    box(c, s, colour, rx = 0, rz = 0) {
      const cr = Math.cos(rx), sr = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), V = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const X = (x * s[0]) / 2, Y = (y * s[1]) / 2, Z = (z * s[2]) / 2, x1 = X * cz - Y * sz, y1 = X * sz + Y * cz; V.push([c[0] + x1, c[1] + y1 * cr - Z * sr, c[2] + y1 * sr + Z * cr]); }
      for (const [a, b, d, e] of [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]]) this.quad(V[a], V[b], V[d], V[e], colour);
    }
    geometry() { const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', this.pos], ['normal', this.nrm], ['color', this.col]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(l), 3)); return g; }
  }

  /** The material of everything the mode brings: palette colours, lit like people under a roof (as render/crowd.js has it). */
  function material(o) {
    const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true, flatShading: true }, o));
    m.customProgramCacheKey = () => 'rome-dice'; m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= 0.8;'); };
    return m;
  }

  const dark = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  const HIP = 0.5, NECK = 0.53, ARM = 0.285, FORE = 0.27, SHOULDER = [0.185, 0.475, 0.005]; // trunk parts count from the hip, the head from the neck

  function seat(L, woman) {
    const g = new Geo(), t = L.tunic, f = dark(t, 0.82), knee = 0.42;
    for (const s of [-1, 1]) {
      g.limb([s * 0.09, 0.53, 0], [s * 0.115, 0.52, knee], 0.095, 0.085, t, 9);
      if (woman) g.limb([s * 0.115, 0.55, knee - 0.02], [s * 0.1, 0.1, knee - 0.02], 0.088, 0.105, f, 9);
      else { g.limb([s * 0.115, 0.52, knee - 0.01], [s * 0.11, 0.38, knee], 0.088, 0.082, f, 9); g.limb([s * 0.112, 0.47, knee], [s * 0.11, 0.07, knee - 0.02], 0.055, 0.038, L.skin, 8); }
      g.box([s * 0.11, 0.04, knee + 0.045], [0.085, 0.075, 0.24], P.leatherDark);
    }
    g.box([0, 0.52, 0.2], [0.2, 0.12, 0.38], f); g.limb([0, 0.47, -0.01], [0, 0.6, 0], 0.19, 0.165, t, 10, 0.8);
    return g.geometry();
  }
  function trunk(L, woman) {
    const g = new Geo(), t = L.tunic, f = dark(t, 0.8);
    g.limb([0, 0.02, 0], [0, 0.13, 0.005], 0.175, 0.158, t, 10, 0.76); g.limb([0, 0.1, 0.005], [0, 0.15, 0.005], 0.166, 0.164, woman ? P.woolWhite : P.leatherDark, 10, 0.78);
    g.limb([0, 0.14, 0.005], [0, 0.42, 0.005], 0.16, 0.198, t, 10, 0.68); g.limb([0, 0.42, 0.005], [0, 0.505, 0], 0.198, 0.075, t, 10, 0.68);
    if (!woman) for (const x of [-0.09, -0.03, 0.04, 0.1]) g.box([x, 0.29, 0.128 - Math.abs(x) * 0.25], [0.014, 0.25, 0.012], f, -0.09);
    g.quad([-0.06, 0.487, 0.055], [0, 0.415, 0.142], [0.06, 0.487, 0.055], [0, 0.505, 0.05], L.skin);
    g.limb([0, 0.45, 0], [0, 0.57, 0.012], 0.055, 0.05, L.skin, 9);
    for (const s of [-1, 1]) g.ball([s * SHOULDER[0], SHOULDER[1] - 0.012, 0], 0.074, t, [1, 1, 0.95], 9, 5);
    if (woman) { g.limb([-0.2, 0.47, -0.03], [0.13, 0.12, 0.13], 0.05, 0.045, P.woolUndyed, 6, 0.5); }
    return g.geometry();
  }
  function head(L, woman) {
    const g = new Geo(), sk = L.skin, h = L.hair, y = 0.135; // the middle of the skull over the neck
    g.ball([0, y, 0.01], 0.107, sk, [0.87, 1.14, 1], 12, 8); g.ball([0, y - 0.062, 0.035], 0.07, sk, [0.93, 0.95, 0.95], 10, 6);
    g.tri([-0.016, y - 0.035, 0.112], [0.016, y - 0.035, 0.112], [0, y - 0.03, 0.142], sk); g.quad([-0.009, y + 0.018, 0.112], [-0.016, y - 0.035, 0.112], [0, y - 0.03, 0.142], [0, y + 0.02, 0.118], sk); g.quad([0, y + 0.02, 0.118], [0, y - 0.03, 0.142], [0.016, y - 0.035, 0.112], [0.009, y + 0.018, 0.112], sk);
    for (const s of [-1, 1]) {
      g.box([s * 0.036, y + 0.008, 0.105], [0.03, 0.013, 0.012], P.woolWhite); g.box([s * 0.035, y + 0.008, 0.109], [0.012, 0.013, 0.008], P.hairDark);
      g.box([s * 0.037, y + 0.02, 0.106], [0.036, 0.008, 0.016], dark(sk, 0.8)); g.box([s * 0.038, y + 0.034, 0.105], [0.042, 0.009, 0.014], h === P.hairGrey ? h : dark(h, 0.8), 0, s * -0.12);
      g.ball([s * 0.095, y - 0.002, 0.005], 0.025, dark(sk, 0.93), [0.45, 1.15, 0.8], 6, 4);
    }
    g.box([0, y - 0.064, 0.103], [0.044, 0.007, 0.012], dark(sk, 0.55)); g.box([0, y - 0.073, 0.1], [0.036, 0.011, 0.014], dark(woman ? P.woolRose : sk, 0.88));
    g.ball([0, y + 0.036, -0.018], 0.114, h, [0.93, 0.98, 1.0], 12, 7);
    if (woman) { g.ball([0, y + 0.05, -0.12], 0.052, h, [1, 1, 0.9], 9, 5); for (const s of [-1, 1]) g.ball([s * 0.072, y + 0.045, 0.045], 0.045, h, [0.85, 1.1, 1.05], 8, 5); g.limb([0, y + 0.075, -0.02], [0, y + 0.09, -0.025], 0.108, 0.1, P.woolWhite, 12); }
    else for (let k = 0; k < 7; k++) { const a = Math.PI * (0.16 + (0.68 * k) / 6); g.ball([Math.cos(a) * 0.082, y + 0.083, Math.sin(a) * 0.082 + 0.002], 0.026, h, [1, 0.85, 1], 6, 4); }
    if (L.beard) { g.ball([0, y - 0.092, 0.045], 0.062, h, [1.02, 0.85, 0.95], 9, 6); for (const s of [-1, 1]) g.box([s * 0.071, y - 0.052, 0.05], [0.028, 0.08, 0.06], h); g.box([0, y - 0.052, 0.112], [0.058, 0.011, 0.014], h); }
    return g.geometry();
  }
  /** Both parts of an arm hang along -y from their joint. */
  function upper(L) { const g = new Geo(); g.limb([0, 0.01, 0], [0, -ARM, 0], 0.054, 0.042, L.skin, 8); g.limb([0, 0.03, 0], [0, -0.2, 0], 0.066, 0.07, L.tunic, 9); return g.geometry(); }
  function fore(L, side) {
    const g = new Geo(), w = -FORE + 0.055, sk = L.skin; g.ball([0, 0, 0], 0.042, sk, [1, 1, 1], 8, 5); g.limb([0, 0, 0], [0, w, 0], 0.042, 0.029, sk, 8);
    g.box([0, w - 0.04, 0], [0.03, 0.08, 0.062], sk); for (let k = 0; k < 4; k++) g.box([0.006 * side, w - 0.1 + (k === 0 || k === 3 ? 0.007 : 0), -0.0235 + k * 0.0157], [0.018, 0.052, 0.0135], dark(sk, k % 2 ? 0.95 : 1), 0, side * 0.35);
    g.box([-0.018 * side, w - 0.045, 0.036], [0.016, 0.048, 0.017], sk, -0.5); return g.geometry();
  }

  const DOWN = new THREE.Vector3(0, -1, 0), T = { s: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), e: new THREE.Vector3(), q: new THREE.Quaternion() };
  class Sitter {
    constructor(folk, mat) {
      const K = folk.look, L = { tunic: P[K.tunic], skin: P[K.skin], hair: P[K.hair], beard: K.beard }, mesh = (g) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; m.userData.noFarShadow = true; return m; };
      this.folk = folk; this.group = new THREE.Group(); this.trunk = new THREE.Group(); this.trunk.position.y = HIP; this.head = mesh(head(L, folk.woman)); this.head.position.set(0, NECK, 0.01); this.head.rotation.order = 'YXZ';
      this.trunk.add(mesh(trunk(L, folk.woman)), this.head); this.group.add(mesh(seat(L, folk.woman)), this.trunk);
      this.arms = [-1, 1].map((side) => { const a = { side, up: mesh(upper(L)), fore: mesh(fore(L, side)), at: new THREE.Vector3(side * 0.16, 0.84, 0.42), to: new THREE.Vector3(side * 0.16, 0.84, 0.42) }; this.group.add(a.up, a.fore); return a; });
      this.lean = 0.2; this.leanTo = 0.2; this.gaze = new THREE.Vector3(0, 0.8, 0.8); this.gazeTo = this.gaze.clone(); this.nod = 0; this.phase = (folk.id.charCodeAt(0) * 7) % 10;
      if (folk.woman) this.group.scale.setScalar(0.96);
    }
    /** Where the hands go: right (-1) or left (1), in the figure's own frame; `null` puts it back on the table's edge. */
    hand(side, x, y, z) { const a = this.arms[side < 0 ? 0 : 1]; if (x == null) a.to.set(side * 0.16, 0.835, 0.4); else a.to.set(x, y, z); }
    /** Looks at a point in its own frame. */
    look(x, y, z) { this.gazeTo.set(x, y, z); }
    /** Moves everything towards where it should be. */
    update(dt, t) {
      const k = 1 - Math.exp(-dt * 9), slow = 1 - Math.exp(-dt * 5), b = Math.sin(t * 1.5 + this.phase);
      this.lean += (this.leanTo - this.lean) * slow; this.trunk.rotation.x = this.lean + 0.008 * b; this.trunk.position.y = HIP + 0.002 * b; this.gaze.lerp(this.gazeTo, slow);
      const cs = Math.cos(this.trunk.rotation.x), sn = Math.sin(this.trunk.rotation.x), hy = HIP + NECK * cs, hz = NECK * sn, g = this.gaze;
      this.nod *= Math.exp(-dt * 3);
      this.head.rotation.y = Math.max(-1.1, Math.min(1.1, Math.atan2(g.x, g.z - hz))); this.head.rotation.x = Math.max(-0.5, Math.min(0.6, Math.atan2(hy + 0.13 - g.y, Math.hypot(g.x, g.z - hz)))) - this.trunk.rotation.x + this.nod * Math.sin(t * 11) * 0.2;
      for (const a of this.arms) {
        a.at.lerp(a.to, k); T.s.set(a.side * SHOULDER[0], HIP + SHOULDER[1] * cs - SHOULDER[2] * sn, SHOULDER[1] * sn + SHOULDER[2] * cs);
        T.d.subVectors(a.at, T.s); const d = Math.max(0.09, Math.min(ARM + FORE - 0.004, T.d.length())); T.d.normalize();
        const x = (ARM * ARM - FORE * FORE + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ARM * ARM - x * x));
        T.p.set(a.side * 0.75, -0.8, -0.25); T.p.addScaledVector(T.d, -T.p.dot(T.d)).normalize(); T.e.copy(T.s).addScaledVector(T.d, x).addScaledVector(T.p, h);
        a.up.position.copy(T.s); a.up.quaternion.setFromUnitVectors(DOWN, T.p.subVectors(T.e, T.s).normalize());
        a.fore.position.copy(T.e); T.p.copy(T.s).addScaledVector(T.d, d).sub(T.e).normalize(); a.fore.quaternion.setFromUnitVectors(DOWN, T.p);
      }
    }
    dispose() { this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  }

  Object.assign(C, { fig: { Geo, material, Sitter, dark } });
})(window.Rome);
