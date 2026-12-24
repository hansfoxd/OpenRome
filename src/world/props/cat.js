/**
 * A white Persian cat, a prop that is in no list (`hidden` in plan/propkinds.js): she lies on her chest with her head
 * turned to her left and her tail laid round to the front. Long fur is drawn as locks: flat pointed pyramids over soft
 * round bodies, each lying the way the fur falls. In metres, on the ground at the origin, looking to -Z.
 */
(function (Rome) {
  'use strict';

  const FUR = 'catFur', SHADE = 'catFurShade';
  const add = (a, b, k) => a.map((v, i) => v + b[i] * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** The same number from 0 to 1 for the same `i` each time. */
  const chance = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

  /** A round body: middle `c`, half sizes `r`, `n` sides, a little uneven by `lump`. */
  function puff(s, c, r, key, n, lump) {
    const rows = Math.max(3, Math.round(n * 0.6));
    const at = (i, j) => {
      const a = ((i % n) / n) * Math.PI * 2, b = (j / rows) * Math.PI, k = 1 + (lump || 0) * (chance((i % n) * 31 + j * 7 + 1) - 0.5);
      return [c[0] + Math.cos(a) * Math.sin(b) * r[0] * k, c[1] + Math.cos(b) * r[1] * k, c[2] + Math.sin(a) * Math.sin(b) * r[2] * k];
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      s.face(j === 0 ? [at(0, 0), q[2], q[3]] : j === rows - 1 ? [q[0], q[1], at(0, rows)] : q, c, key);
    }
  }

  /** A lock of fur on the skin at `p` along `dir`: broad and nearly flat, with a soft ridge, its end hanging a little. `out` is the way the skin faces. */
  function lock(s, p, dir, out, length, width, key) {
    const across = unit(cross(dir, out)), from = add(p, out, -width * 2);
    const at = (along, side, up) => { const q = add(add(add(p, dir, along * length), across, side * width), out, up * width); q[1] = Math.max(0.003, q[1] - along * along * length * 0.12); return q; };
    const a0 = at(0, -0.42, -0.1), b0 = at(0, 0.42, -0.1), c0 = at(0, 0, 0.06), a1 = at(0.55, -0.5, -0.04), b1 = at(0.55, 0.5, -0.04), c1 = at(0.55, 0, 0.1), tip = at(1, 0, 0);
    for (const f of [[a0, c0, c1, a1], [b0, c0, c1, b1], [a1, c1, tip], [b1, c1, tip]]) s.face(f, from, key);
  }

  /** `n` locks over the round body (`c`, `r`), lying along `flow` and standing off by `lift`. `where(p, u)` false: none there. `seed`: another pattern. */
  function fur(s, c, r, n, flow, length, width, lift, where, seed) {
    for (let k = 0; k < n; k++) {
      const i = k + (seed || 0) * 61, y = 1 - (2 * (k + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + chance(i) * 0.4;
      const u = [Math.cos(a) * q, y, Math.sin(a) * q], p = [c[0] + u[0] * r[0], c[1] + u[1] * r[1], c[2] + u[2] * r[2]];
      if (p[1] < 0.012 || (where && !where(p, u))) continue;
      const out = unit([u[0] / r[0], u[1] / r[1], u[2] / r[2]]), f = typeof flow === 'function' ? flow(p, u) : flow;
      const dir = unit(add(add(unit(add(f, out, -dot(f, out))), out, lift), [chance(i + 50) - 0.5, 0, chance(i + 90) - 0.5], 0.22));
      const l = length * (0.75 + 0.5 * chance(i + 7));
      if (p[1] + dir[1] * l < 0.004) dir[1] = (0.004 - p[1]) / l; // it spreads on the ground
      lock(s, p, dir, out, l, width, chance(i + 3) < 0.25 ? SHADE : FUR);
    }
  }

  /** Draws with everything turned by `yaw` and nodded by `nod` (radians) about the origin, and moved to `at`. */
  function turned(s, at, yaw, nod, fn) {
    const m = new THREE.Matrix4().makeTranslation(...at).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(nod));
    const v = new THREE.Vector3(), put = (p) => v.fromArray(p).applyMatrix4(m).toArray(), plain = s.face;
    s.face = (pts, from, key) => plain.call(s, pts.map(put), put(from), key);
    fn();
    delete s.face;
  }

  /** The head: broad and round, the eyes wide apart with the nose between them, small ears set far apart. */
  function head(s) {
    puff(s, [0, 0, 0], [0.078, 0.066, 0.064], FUR, 18, 0);
    for (const x of [-1, 1]) {
      puff(s, [x * 0.041, -0.022, -0.024], [0.045, 0.032, 0.041], FUR, 14, 0);
      puff(s, [x * 0.0145, -0.0195, -0.06], [0.0195, 0.0135, 0.0145], FUR, 10, 0);
      // the eye: round and copper, half closed, as a cat's are who is at ease
      const eye = (r, z, lid, key) => s.face(Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2, px = x * 0.034 + Math.cos(a) * r, py = 0.009 + Math.sin(a) * r * (Math.sin(a) > 0 ? lid : 0.95);
        return [px, py, z + (Math.abs(px) - 0.034) * 0.55];
      }), [x * 0.034, 0.009, 0], key);
      eye(0.0156, -0.0648, 0.68, 'catLine');
      eye(0.0142, -0.0656, 0.64, 'catEye');
      eye(0.0082, -0.0664, 0.95, 'hairDark');
      s.box(x * 0.034 - 0.003, 0.0115, -0.0668, 0.003, 0.003, 0.001, FUR); // a light in it
      // the ear, small and round, pink inside
      const ear = (k, z) => [[0.034, 0.05], [0.041, 0.071], [0.052, 0.077], [0.063, 0.07], [0.07, 0.04]].map(([a, b]) => [x * (0.053 + (a - 0.053) * k), 0.056 + (b - 0.056) * k, z + (b - 0.05) * 0.35]);
      const front = ear(1, -0.012), back = [x * 0.052, 0.045, 0.02];
      s.face(front, back, FUR);
      for (let i = 0; i < 4; i++) s.face([front[i], front[i + 1], back], [x * 0.052, 0.05, -0.01], FUR);
      s.face(ear(0.6, -0.014), back, 'catPink');
      lock(s, [x * 0.043, 0.05, -0.02], unit([x * 0.25, 1, -0.2]), [0, 0, -1], 0.017, 0.012, FUR);
      // the mouth turns up at its ends
      const lip = [[0, -0.0125, -0.0752], [0, -0.0175, -0.0752], [x * 0.0085, -0.0222, -0.0748], [x * 0.0165, -0.0205, -0.0736], [x * 0.0215, -0.0165, -0.0706]];
      for (let i = 0; i < 4; i++) s.bar(lip[i], lip[i + 1], 0.0014, 'catLine');
    }
    puff(s, [0, -0.037, -0.05], [0.021, 0.0125, 0.014], FUR, 10, 0);
    s.face([[-0.0072, 0.0015, -0.0725], [0.0072, 0.0015, -0.0725], [0, -0.0085, -0.0775]], [0, 0, 0], 'catPink');
    s.face([[-0.0072, 0.0015, -0.0725], [0.0072, 0.0015, -0.0725], [0, 0.007, -0.064]], [0, -0.01, -0.05], FUR);
    // cheeks, crown and the back of the head; the face stays clear
    fur(s, [0, -0.008, 0.004], [0.083, 0.068, 0.064], 150, (p) => [p[0] * 9, -0.6, 0.6], 0.042, 0.034, 0.14, (p) => p[2] > -0.02 || Math.abs(p[0]) > 0.07 || p[1] < -0.045);
    fur(s, [0, -0.002, 0.002], [0.078, 0.067, 0.064], 130, (p) => [p[0] * 4, 0.2, 1], 0.03, 0.03, 0.06, (p) => p[1] > 0.032 && p[2] < 0.01);
  }

  Rome.propkit.shapes({
    persian_cat(s) {
      s.floor = 0.006;
      puff(s, [0, 0.1, 0.03], [0.118, 0.1, 0.19], FUR, 14, 0.06);
      for (const x of [-1, 1]) {
        puff(s, [x * 0.078, 0.068, 0.13], [0.07, 0.068, 0.095], FUR, 10, 0.05); // haunches
        puff(s, [x * 0.043, 0.02, -0.215], [0.028, 0.02, 0.05], FUR, 9, 0); // paws, side by side in front
        for (const t of [-0.009, 0.009]) s.bar([x * 0.043 + t, 0.026, -0.26], [x * 0.043 + t, 0.011, -0.2562], 0.0016, 'catFurLine');
      }
      puff(s, [0, 0.1, -0.12], [0.088, 0.095, 0.085], FUR, 12, 0.05);
      fur(s, [0, 0.1, 0.03], [0.122, 0.104, 0.195], 300, (p) => [p[0] * 4, -0.75, 0.8], 0.085, 0.055, 0.12);
      for (const x of [-1, 1]) fur(s, [x * 0.08, 0.068, 0.13], [0.074, 0.07, 0.1], 90, [x * 0.5, -0.9, 0.5], 0.075, 0.05, 0.12, (p) => p[0] * x > 0.05);
      // the ruff: the longest fur, from under the chin over the chest and the shoulders
      fur(s, [-0.012, 0.152, -0.145], [0.108, 0.094, 0.094], 240, (p) => [p[0] * 6, -1, (p[2] + 0.13) * 5], 0.095, 0.05, 0.13, (p) => p[1] < 0.222);
      // the tail, round her left side to the front
      const path = [[-0.03, 0.05, 0.215], [-0.105, 0.048, 0.235], [-0.17, 0.046, 0.185], [-0.196, 0.046, 0.1], [-0.198, 0.044, 0.01], [-0.186, 0.04, -0.075], [-0.16, 0.034, -0.145], [-0.128, 0.024, -0.19]];
      const thick = [0.04, 0.046, 0.05, 0.052, 0.052, 0.048, 0.04, 0.026];
      const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), n = 15;
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * (thick.length - 1), a = Math.min(thick.length - 2, Math.floor(u)), r = thick[a] + (thick[a + 1] - thick[a]) * (u - a);
        const p = curve.getPoint(i / (n - 1)).toArray(), on = curve.getTangent(i / (n - 1)).toArray();
        puff(s, p, [r, Math.min(r, p[1] - 0.002), r * 1.15], FUR, 9, 0.05);
        fur(s, p, [r, Math.min(r, p[1]), r], 30, [on[0], 0, on[2]], 0.08, 0.044, 0.12, (q, w) => w[1] > -0.15, i + 1);
      }
      turned(s, [0, 0.236, -0.18], 0.75, -0.04, () => head(s));
    },
  });
})(window.Rome);
