/**
 * The regulars at the table: seated people whose arms reach for a point (two bones and an elbow, solved each frame), so the same
 * figure shakes a cup, pushes coins and moves a piece. They are the people of the city (render/person.js) with a face and with hands that hold things.
 * Lengths in metres, feet at 0, facing +z, their left at +x. A figure is a group of seven meshes in one material: seat and legs, trunk, head, two
 * upper arms, two forearms.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const P = Rome.palette, N = Rome.person, J = N.JOINTS;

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
    return N.material('rome-dice', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= 0.8;'); }, o);
  }

  const dark = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  const HIP = 0.56, NECK = J.neck - J.hip, ARM = J.arm[1] - J.elbow, FORE = 0.27, SHOULDER = [J.arm[0], J.arm[1] - J.hip, 0]; // the trunk counts from the hip, the head from the neck
  const SEATED = Object.assign({}, N.POSES.sit, { up: HIP - J.hip });

  /** What a regular wears. */
  function dress(folk) {
    const K = folk.look, who = { garment: folk.woman ? 'long dress' : 'tunic', head: folk.woman ? 'hair in a bun' : K.beard ? 'beard' : 'short hair', woman: folk.woman, tunic: K.tunic, trim: 'woolWhite', skin: K.skin, hair: K.hair };
    if (K.hair === 'hairGrey') who.age = 2;
    who.more = N.face(who); return who;
  }
  /** The lap and the legs, on the bench. */
  const seat = (who) => new N.Pen().person(who, SEATED, { only: (p) => /^(skirt|leg|shin)/.test(p) }).geometry();
  /** One part between two joints, from the upper one; an arm hangs down from there. */
  const part = (who, name) => new N.Pen().person(who, SEATED, { local: true, only: (p) => p === name }).geometry();
  /** A forearm as far as the wrist, and a hand with fingers. */
  function fore(who, side) {
    const pen = new N.Pen(), name = side < 0 ? 'foreR' : 'foreL', w = -FORE + 0.055, sk = N.hexOf(who.skin), [x0, y0] = N.origin(name), at = new THREE.Matrix4().makeTranslation(-x0, -y0, 0);
    Rome.garments.GARMENTS[who.garment].blocks.forEach((b, slot) => { if (b && b.move === (side < 0 ? 'armR' : 'armL')) N.piece(b, { part: name, slot, who, at, from: y0 + w, to: y0 }, (t) => pen.put(t, N.dye('trim', who))); });
    const g = new Geo(); g.box([0, w - 0.04, 0], [0.03, 0.08, 0.062], sk); for (let k = 0; k < 4; k++) g.box([0.006 * side, w - 0.1 + (k === 0 || k === 3 ? 0.007 : 0), -0.0235 + k * 0.0157], [0.018, 0.052, 0.0135], dark(sk, k % 2 ? 0.95 : 1), 0, side * 0.35);
    g.box([-0.018 * side, w - 0.045, 0.036], [0.016, 0.048, 0.017], sk, -0.5);
    return pen.add(g.geometry()).geometry();
  }

  const DOWN = new THREE.Vector3(0, -1, 0), T = { s: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), e: new THREE.Vector3(), q: new THREE.Quaternion() };
  class Sitter {
    constructor(folk, mat) {
      const who = dress(folk), mesh = (g) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; m.userData.noFarShadow = true; return m; };
      this.folk = folk; this.group = new THREE.Group(); this.trunk = new THREE.Group(); this.trunk.position.y = HIP; this.head = mesh(part(who, 'head')); this.head.position.set(0, NECK, 0); this.head.rotation.order = 'YXZ';
      this.trunk.add(mesh(part(who, 'body')), this.head); this.group.add(mesh(seat(who)), this.trunk);
      this.arms = [-1, 1].map((side) => { const a = { side, up: mesh(part(who, side < 0 ? 'armR' : 'armL')), fore: mesh(fore(who, side)), at: new THREE.Vector3(side * 0.16, 0.84, 0.42), to: new THREE.Vector3(side * 0.16, 0.84, 0.42) }; this.group.add(a.up, a.fore); return a; });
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
