/**
 * Vehicles: the carts, wagons and carriages of the roads. Few of them
 * (tens), so two tiers are enough:
 *
 *   near  to `near.radius` m   the 3D vehicle with its draught animals and driver, one instanced mesh per kind,
 *                              lit and shadowed like the city. Wheels turn and legs swing in the vertex shader.
 *   far   to `far.radius` m    a coloured speck (a point).
 *
 * A vehicle is rails like a person (render/crowd.js): a straight segment from A to B starting at time t0 and lasting
 * `dur` seconds, with the metres driven so far, so the wheels do not jump from one segment to the next. The generator
 * (world/carts.js) hands each vehicle its next segment when it arrives, here every frame for the few that are live.
 * Parts are boxes and ten-sided prisms in code, with no art files. Facing +z, ground at y 0, 1 unit = 1 m.
 *
 * Rows (4 floats each): seg1 ax ay az t0, seg2 bx by bz dur (0: standing, facing B), look tunic animal load scale,
 * misc driven-at-t0 speed phase gait (0 the walk of a draught animal, 1 a trot, 2 a gallop). Per vertex: aCls colour class, aAnim (type, pivot y, pivot z, radius), aLoadK
 * (the load it belongs to; -1 always drawn; -2, -3, -4 a driver's hat, one of them or none by tunic and animal; -5, -6 the
 * courier's hat and brown cloak, or his red one).
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;

  const settings = {
    near: { radius: 480, cap: 40 },
    far: { radius: 900, cap: 160 },
    hysteresis: 20,
    repack: 0.25,
    /** Radians of the legs' swing for each metre, at a walk or a trot and at a gallop. */
    stride: { walk: 2.6, gallop: 1.4 },
  };

  // Colour classes
  const CLS = { timber: 0, weathered: 1, iron: 2, canvas: 3, curtain: 4, animal: 5, dark: 6, skin: 7, tunic: 8, load: 9, white: 10 };
  // Animation types
  const ANIM = { none: 0, wheel: 1, legA: 2, legB: 3 };
  // Loads (the same numbers as world/carts.js): 1 sacks, 2 amphorae, 3 timber, 4 stone blocks, 5 rubble, 6 hay
  const LOADCOL = [P.crowdLoad, P.crowdLoad, P.terracotta, P.timber, P.travertine, P.tufa, P.hay];

  // ---- building the parts ---------------------------------------------------------------------------------------
  const FACES = [
    [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
    [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
    [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
    [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
    [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
    [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
  ];

  class Builder {
    constructor() { this.pos = []; this.nrm = []; this.cls = []; this.anim = []; this.loadK = []; }

    _push(p, n, cls, an, lk) {
      this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]);
      this.cls.push(cls); this.anim.push(an[0], an[1], an[2], an[3]); this.loadK.push(lk);
    }

    /** A box centred (cx, cy, cz), size (sx, sy, sz), turned `rx` radians about its own x axis. o: { anim, py, pz, R, load }. */
    box(cx, cy, cz, sx, sy, sz, cls, o) {
      o = o || {};
      const an = [o.anim || 0, o.py || 0, o.pz || 0, o.R || 0], lk = o.load === undefined ? -1 : o.load;
      const c = Math.cos(o.rx || 0), s = Math.sin(o.rx || 0);
      const rot = (v) => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
      for (const [n, quad] of FACES) {
        const nn = rot(n);
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const v = rot([quad[k][0] * sx / 2, quad[k][1] * sy / 2, quad[k][2] * sz / 2]);
          this._push([cx + v[0], cy + v[1], cz + v[2]], nn, cls, an, lk);
        }
      }
    }

    /** A prism of `n` sides with its axis along x (a wheel), radius r, thickness t, centre (cx, cy, cz). */
    disc(cx, cy, cz, r, t, cls, o, n) {
      n = n || 10;
      const an = [ANIM.wheel, cy, cz, r], lk = -1;
      const ring = (x) => { const out = []; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; out.push([x, cy + Math.cos(a) * r, cz + Math.sin(a) * r]); } return out; };
      const A = ring(cx - t / 2), B = ring(cx + t / 2), mid = [cx, cy, cz];
      const tri = (a, b, d) => {
        let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]);
        let ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
        let nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        if (nx * (a[0] - mid[0]) + ny * (a[1] - mid[1]) + nz * (a[2] - mid[2]) < 0) { [b, d] = [d, b]; nx = -nx; ny = -ny; nz = -nz; }
        for (const v of [a, b, d]) this._push(v, [nx, ny, nz], cls, an, lk);
      };
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        tri([cx - t / 2, cy, cz], A[k], A[j]);
        tri([cx + t / 2, cy, cz], B[k], B[j]);
        tri(A[k], A[j], B[j]); tri(A[k], B[j], B[k]);
      }
    }

    /** A spoked wheel: hub, three spokes through it, a rim of eight short boxes. Axle at height r. */
    spoked(cx, r, cz, t) {
      const o = { anim: ANIM.wheel, py: r, pz: cz, R: r };
      this.box(cx, r, cz, t + 0.04, 0.14, 0.14, CLS.weathered, o);
      for (let k = 0; k < 3; k++) this.box(cx, r, cz, t * 0.7, 2 * r * 0.92, 0.07, CLS.weathered, Object.assign({ rx: (k * Math.PI) / 3 }, o));
      const seg = 2 * r * Math.sin(Math.PI / 8) * 1.04;
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2, rr = r * Math.cos(Math.PI / 8) - 0.025;
        this.box(cx, r + Math.cos(a) * rr, cz + Math.sin(a) * rr, t, 0.06, seg, CLS.iron, Object.assign({ rx: a }, o));
      }
    }

    /** A solid wheel (tympanum): a ten-sided plank disc with an iron tyre ring. */
    solid(cx, r, cz, t) {
      this.disc(cx, r, cz, r, t, CLS.weathered);
      this.disc(cx, r, cz, r + 0.02, t + 0.04, CLS.iron, null, 10);
      this.disc(cx, r, cz, r * 0.96, t + 0.07, CLS.weathered);
    }

    /**
     * A person, `seated` on a seat or walking (legs swing). The tunic class colours the body. A man wears one of four things
     * on his head and shoulders, by the vehicle; `stola`: a lady in white with a red mantle over her head;
     * `bare`: no hat, for a man under a roof.
     */
    person(x, y, z, seated, o) {
      const stola = o && o.stola, wool = stola ? CLS.white : CLS.tunic, waist = seated ? y + 0.24 : y + 0.92, top = seated ? y + 0.78 : y + 1.4;
      this.box(x, waist + (top - waist) / 2, z, 0.36, top - waist, 0.21, wool);
      if (seated) {
        this.box(x, y + 0.2, z + 0.17, 0.36, 0.15, 0.42, wool); // the lap, then the shins
        for (const side of [-1, 1]) this.box(x + side * 0.1, y - 0.06, z + 0.33, 0.12, 0.4, 0.12, stola ? CLS.white : CLS.skin);
      } else {
        this.box(x, y + 0.77, z, 0.42, 0.36, 0.29, wool); // the skirt of the tunic
        for (const [side, a] of [[-1, ANIM.legA], [1, ANIM.legB]]) {
          this.box(x + side * 0.09, y + 0.42, z, 0.13, 0.68, 0.14, CLS.skin, { anim: a, py: y + 0.8, pz: z });
          this.box(x + side * 0.09, y + 0.05, z + 0.03, 0.14, 0.1, 0.24, CLS.dark, { anim: a, py: y + 0.8, pz: z });
        }
      }
      this.box(x, waist + 0.03, z, 0.385, 0.05, 0.235, stola ? CLS.curtain : CLS.dark); // belt
      this.box(x, top + 0.16, z, 0.19, 0.24, 0.21, CLS.skin);
      for (const side of [-1, 1]) {
        this.box(x + side * 0.235, top - 0.13, z, 0.13, 0.26, 0.17, wool); // sleeve, then the bare arm
        this.box(x + side * 0.235, top - 0.34, z + 0.09, 0.09, 0.09, 0.3, CLS.skin);
      }
      if (stola) {
        this.box(x, top + 0.29, z - 0.03, 0.27, 0.08, 0.28, CLS.curtain); this.box(x, top - 0.02, z - 0.13, 0.32, 0.6, 0.06, CLS.curtain);
        this.box(x - 0.1, top - 0.2, z + 0.12, 0.14, 0.45, 0.05, CLS.curtain);
        return;
      }
      this.box(x, top + 0.29, z - 0.02, 0.22, 0.08, 0.24, CLS.dark); this.box(x, top + 0.18, z - 0.11, 0.21, 0.2, 0.05, CLS.dark);
      if (o && o.bare) return;
      const hat = (n) => ({ load: -2 - n });
      this.box(x, top + 0.29, z, 0.5, 0.03, 0.5, CLS.canvas, hat(0)); this.box(x, top + 0.35, z, 0.24, 0.1, 0.24, CLS.canvas, hat(0)); // straw
      this.box(x, top + 0.33, z, 0.24, 0.1, 0.26, CLS.weathered, hat(1)); this.box(x, top + 0.41, z, 0.14, 0.08, 0.15, CLS.weathered, hat(1)); // felt
      this.box(x, top + 0.24, z - 0.04, 0.27, 0.24, 0.24, CLS.animal, hat(2)); this.box(x, top - 0.08, z, 0.47, 0.26, 0.29, CLS.animal, hat(2)); // hood and cape
    }

    /** A draught animal facing +z: body centred at (x, z). ox: horned, heavier. */
    animal(x, z, ox) {
      const h = ox ? 0.78 : 0.72, w = ox ? 0.62 : 0.5, len = ox ? 1.7 : 1.5, legH = ox ? 0.66 : 0.72;
      this.box(x, legH + h / 2 - 0.05, z, w, h, len, CLS.animal);
      this.box(x, legH + h * 0.7, z + len / 2 + 0.2, w * 0.55, h * 0.55, 0.5, CLS.animal); // neck
      this.box(x, legH + h * 0.55, z + len / 2 + 0.55, w * 0.5, h * 0.45, 0.4, CLS.animal); // head
      if (ox) {
        this.box(x - 0.2, legH + h * 0.95, z + len / 2 + 0.5, 0.35, 0.06, 0.06, CLS.white);
        this.box(x + 0.2, legH + h * 0.95, z + len / 2 + 0.5, 0.35, 0.06, 0.06, CLS.white);
      } else {
        this.box(x - 0.1, legH + h * 0.95, z + len / 2 + 0.4, 0.06, 0.26, 0.08, CLS.animal);
        this.box(x + 0.1, legH + h * 0.95, z + len / 2 + 0.4, 0.06, 0.26, 0.08, CLS.animal);
        this.box(x, legH + h * 0.85, z + len / 2 + 0.05, 0.06, 0.3, 0.3, CLS.dark); // mane
      }
      this.box(x, legH + h * 0.8, z - len / 2 - 0.12, 0.08, 0.5, 0.08, CLS.dark); // tail
      for (const [dx, dz, a] of [[-1, 1, ANIM.legA], [1, 1, ANIM.legB], [-1, -1, ANIM.legB], [1, -1, ANIM.legA]]) {
        this.box(x + dx * w * 0.32, legH / 2, z + dz * len * 0.36, 0.14, legH, 0.15, CLS.dark, { anim: a, py: legH, pz: z + dz * len * 0.36 });
      }
    }

    /** A riding horse facing +z with its rider, a courier in a cloak, the letters in a bag at his side (world/couriers.js). */
    courier() {
      const A = CLS.animal, D = CLS.dark, legs = [[-1, 0.56, ANIM.legA], [1, 0.56, ANIM.legB], [-1, -0.6, ANIM.legB], [1, -0.6, ANIM.legA]];
      this.box(0, 1.08, 0, 0.46, 0.54, 1.3, A); // barrel
      this.box(0, 1.12, 0.56, 0.42, 0.52, 0.36, A); this.box(0, 1.14, -0.58, 0.49, 0.5, 0.4, A); // chest and croup
      this.box(0, 1.5, 0.9, 0.22, 0.78, 0.34, A, { rx: 0.62 }); // neck
      this.box(0, 1.86, 1.27, 0.2, 0.24, 0.32, A); this.box(0, 1.74, 1.5, 0.15, 0.19, 0.34, A, { rx: 0.45 }); // head and muzzle
      for (const s of [-1, 1]) this.box(s * 0.07, 2.02, 1.18, 0.05, 0.14, 0.06, A);
      this.box(0, 1.62, 0.73, 0.06, 0.8, 0.12, D, { rx: 0.62 }); // mane
      this.box(0, 1.8, 1.4, 0.21, 0.03, 0.3, CLS.weathered, { rx: 0.45 }); // bridle
      for (const s of [-1, 1]) this.box(s * 0.12, 1.57, 0.95, 0.02, 0.025, 0.92, CLS.weathered, { rx: -0.42 }); // reins
      this.box(0, 1.0, -0.88, 0.1, 0.72, 0.12, D, { rx: 0.22 }); // tail
      for (const [s, z, a] of legs) {
        const o = { anim: a, py: 0.9, pz: z };
        this.box(s * 0.15, 0.68, z, 0.16, 0.5, 0.2, A, o); this.box(s * 0.15, 0.27, z, 0.1, 0.4, 0.11, A, o); this.box(s * 0.15, 0.05, z + 0.02, 0.13, 0.1, 0.16, D, o);
      }
      this.box(0, 1.355, -0.05, 0.52, 0.05, 0.72, CLS.curtain); // cloth, and the saddle with its horns
      for (const s of [-1, 1]) this.box(s * 0.245, 1.16, -0.05, 0.03, 0.4, 0.72, CLS.curtain);
      this.box(0, 1.41, -0.05, 0.34, 0.08, 0.48, CLS.weathered);
      for (const s of [-1, 1]) for (const z of [-0.27, 0.17]) this.box(s * 0.14, 1.48, z, 0.06, 0.12, 0.06, CLS.weathered);
      // the rider, leaning a little forward
      this.box(0, 1.76, 0.0, 0.36, 0.56, 0.22, CLS.tunic, { rx: 0.12 }); this.box(0, 1.52, 0.02, 0.38, 0.05, 0.26, D);
      for (const s of [-1, 1]) {
        this.box(s * 0.25, 1.36, 0.16, 0.16, 0.2, 0.46, CLS.tunic, { rx: 0.5 }); // thigh, shin, boot
        this.box(s * 0.31, 1.02, 0.26, 0.11, 0.46, 0.13, CLS.skin, { rx: 0.15 }); this.box(s * 0.31, 0.79, 0.3, 0.12, 0.13, 0.26, D);
        this.box(s * 0.24, 1.88, 0.05, 0.13, 0.28, 0.17, CLS.tunic, { rx: -0.35 }); this.box(s * 0.2, 1.7, 0.28, 0.09, 0.09, 0.36, CLS.skin, { rx: 0.1 });
      }
      this.box(0, 2.19, 0.06, 0.19, 0.24, 0.21, CLS.skin); this.box(0, 2.31, 0.04, 0.22, 0.07, 0.24, D); this.box(0, 2.21, -0.05, 0.21, 0.19, 0.05, D);
      this.box(0, 2.02, 0.02, 0.42, 0.12, 0.28, CLS.animal, { load: -5 }); // a cloak, blown back
      this.box(0, 1.76, -0.27, 0.46, 0.62, 0.05, CLS.animal, { rx: 0.42, load: -5 });
      this.box(0, 2.02, 0.02, 0.42, 0.12, 0.28, CLS.curtain, { load: -6 }); this.box(0, 1.76, -0.27, 0.46, 0.62, 0.05, CLS.curtain, { rx: 0.42, load: -6 });
      this.box(0, 2.34, 0.05, 0.46, 0.03, 0.46, CLS.canvas, { load: -5 }); this.box(0, 2.39, 0.05, 0.23, 0.1, 0.24, CLS.canvas, { load: -5 }); // a traveller's hat
      this.box(0.3, 1.42, -0.2, 0.1, 0.26, 0.3, CLS.weathered); // the bag, its strap across the chest
      this.box(0, 1.8, 0.125, 0.05, 0.6, 0.02, CLS.weathered, { rx: 0.12 });
    }

    /** The load options of a bed, each flagged with its load number. x0..x1 and z0..z1 are the free floor, y the floor top. */
    loads(y, hx, hz, opt) {
      opt = opt || {};
      if (opt.sacks !== false) for (let i = 0; i < 6; i++) this.box(((i % 2) - 0.5) * hx * 0.9, y + 0.17 + Math.floor(i / 4) * 0.3, (Math.floor(i / 2) % 2 ? -1 : 1) * hz * 0.4 * (i > 3 ? 0.5 : 1), hx * 0.8, 0.32, 0.55, CLS.load, { load: 1 });
      if (opt.amphorae) for (let i = 0; i < 8; i++) this.box(((i % 2) - 0.5) * hx * 0.9, y + 0.4, (Math.floor(i / 2) - 1.5) * hz * 0.5, 0.3, 0.8, 0.3, CLS.load, { load: 2 });
      if (opt.hay) { this.box(0, y + 0.45, 0, hx * 2.3, 0.7, hz * 2.1, CLS.load, { load: 6 }); this.box(0, y + 0.98, -0.05, hx * 1.7, 0.45, hz * 1.6, CLS.load, { load: 6 }); }
      if (opt.timber) for (let i = 0; i < 5; i++) this.box(((i % 3) - 1) * 0.3, y + 0.14 + Math.floor(i / 3) * 0.26, 0, 0.24, 0.24, hz * 2 * 0.95, CLS.load, { load: 3 });
      if (opt.stone) { this.box(0, y + 0.3, -hz * 0.45, hx * 1.5, 0.6, hz * 0.8, CLS.load, { load: 4 }); this.box(0, y + 0.3, hz * 0.5, hx * 1.4, 0.6, hz * 0.7, CLS.load, { load: 4 }); }
      if (opt.rubble) { this.box(0, y + 0.18, 0, hx * 1.5, 0.36, hz * 1.5, CLS.load, { load: 5 }); this.box(0.1, y + 0.45, 0.05, hx, 0.3, hz, CLS.load, { load: 5 }); this.box(-0.2, y + 0.62, -0.1, hx * 0.5, 0.2, hz * 0.6, CLS.load, { load: 5 }); }
    }

    finish() {
      return { pos: new Float32Array(this.pos), nrm: new Float32Array(this.nrm), cls: new Float32Array(this.cls), anim: new Float32Array(this.anim), loadK: new Float32Array(this.loadK), count: this.cls.length };
    }
  }

  // The kinds (the same numbers as world/carts.js). Each returns the parts of one vehicle with its wheels' axle at z 0.
  const KINDS = [
    { name: 'plaustrum', build(b) { // ox cart on two solid wheels
      b.solid(-0.78, 0.6, 0, 0.12); b.solid(0.78, 0.6, 0, 0.12);
      b.box(0, 0.72, 0, 1.7, 0.12, 2.6, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.82, 0.98, 0, 0.07, 0.4, 2.6, CLS.timber);
      b.box(0, 0.98, -1.28, 1.7, 0.4, 0.07, CLS.timber);
      b.box(0, 0.74, 2.3, 0.1, 0.1, 2.4, CLS.weathered); // pole
      b.box(0, 1.2, 3.35, 1.1, 0.1, 0.1, CLS.weathered); // yoke
      b.animal(-0.36, 3.95, true); b.animal(0.36, 3.95, true);
      b.person(-1.1, 0, 3.4, false);
      b.loads(0.78, 0.8, 1.2, { sacks: true, amphorae: true, timber: true, hay: true });
    } },
    { name: 'raeda', build(b) { // four-wheeled travelling carriage with a hood
      for (const z of [-0.9, 0.9]) { b.spoked(-0.78, 0.46, z, 0.1); b.spoked(0.78, 0.46, z, 0.1); }
      b.box(0, 0.75, 0, 1.5, 0.1, 2.6, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.72, 1.05, 0, 0.07, 0.5, 2.6, CLS.timber);
      b.box(0, 1.05, -1.28, 1.5, 0.5, 0.07, CLS.timber);
      b.box(0, 2.27, -0.2, 1.6, 0.1, 2.0, CLS.canvas); b.box(0, 2.37, -0.2, 1.1, 0.1, 1.8, CLS.canvas);
      for (const sx of [-1, 1]) b.box(sx * 0.8, 2.02, -0.2, 0.06, 0.45, 2.0, CLS.canvas);
      b.box(0, 1.2, -0.2, 1.3, 0.12, 0.5, CLS.weathered); // bench
      b.person(-0.3, 1.1, -0.1, true, { bare: true }); b.person(0.3, 1.1, -0.1, true, { stola: true });
      b.box(0, 1.1, 1.55, 1.2, 0.1, 0.5, CLS.timber); b.person(0, 1.0, 1.55, true);
      b.box(0, 0.8, 2.5, 0.1, 0.1, 2.2, CLS.weathered);
      b.animal(-0.38, 4.0, false); b.animal(0.38, 4.0, false);
    } },
    { name: 'cisium', build(b) { // light two-wheeled mule cart
      b.spoked(-0.64, 0.5, 0, 0.1); b.spoked(0.64, 0.5, 0, 0.1);
      b.box(0, 0.78, -0.1, 1.1, 0.08, 1.3, CLS.timber);
      b.box(0, 1.05, -0.7, 1.1, 0.5, 0.06, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.53, 0.98, -0.1, 0.06, 0.36, 1.3, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.4, 0.88, 1.5, 0.07, 0.07, 3.0, CLS.weathered); // shafts
      b.box(0, 1.1, 0.55, 0.9, 0.08, 0.35, CLS.weathered);
      b.person(0, 1.05, 0.5, true);
      b.animal(0, 3.35, false);
      b.loads(0.82, 0.5, 0.45, { sacks: true, amphorae: true });
    } },
    { name: 'carpentum', build(b) { // two-wheeled covered carriage of a matron
      b.spoked(-0.7, 0.55, 0, 0.1); b.spoked(0.7, 0.55, 0, 0.1);
      b.box(0, 0.85, 0, 1.3, 0.1, 1.7, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.62, 1.15, -0.05, 0.06, 0.5, 1.6, CLS.timber);
      b.box(0, 1.15, -0.8, 1.3, 0.5, 0.06, CLS.timber);
      for (const [w, y] of [[1.5, 2.02], [1.2, 2.15], [0.8, 2.25]]) b.box(0, y, -0.05, w, 0.12, 1.9, CLS.white);
      for (const sx of [-1, 1]) { b.box(sx * 0.62, 1.82, 0.05, 0.06, 0.4, 1.8, CLS.white); b.box(sx * 0.5, 1.6, 0.9, 0.3, 0.95, 0.06, CLS.curtain); }
      b.person(0, 1.0, -0.1, true, { stola: true });
      b.box(0, 0.9, 1.9, 0.1, 0.1, 2.4, CLS.weathered);
      b.animal(-0.36, 3.5, false); b.animal(0.36, 3.5, false);
      b.person(-1.0, 0, 3.2, false);
    } },
    { name: 'wagon', build(b) { // four-wheeled ox wagon for stone and timber
      for (const z of [-1.5, 1.5]) { b.solid(-0.9, 0.55, z, 0.14); b.solid(0.9, 0.55, z, 0.14); }
      b.box(0, 0.74, 0, 1.9, 0.14, 4.6, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.9, 0.95, 0, 0.07, 0.3, 4.6, CLS.timber);
      b.box(0, 0.85, 3.4, 0.12, 0.12, 2.6, CLS.weathered);
      b.box(0, 1.2, 4.7, 1.1, 0.1, 0.1, CLS.weathered);
      b.animal(-0.36, 5.3, true); b.animal(0.36, 5.3, true);
      b.box(0, 1.2, 6.6, 1.1, 0.1, 0.1, CLS.weathered);
      b.animal(-0.36, 7.2, true); b.animal(0.36, 7.2, true);
      b.person(-1.3, 0, 5.0, false);
      b.loads(0.82, 0.85, 2.0, { stone: true, timber: true, sacks: false });
    } },
    { name: 'rubble cart', build(b) { // two-wheeled tipping cart for rubble
      b.solid(-0.7, 0.5, 0, 0.1); b.solid(0.7, 0.5, 0, 0.1);
      b.box(0, 0.75, 0, 1.3, 0.1, 1.7, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.63, 1.0, 0, 0.07, 0.45, 1.7, CLS.timber);
      b.box(0, 1.0, -0.82, 1.3, 0.45, 0.07, CLS.timber); b.box(0, 0.98, 0.82, 1.3, 0.4, 0.07, CLS.timber);
      for (const sx of [-1, 1]) b.box(sx * 0.4, 0.82, 1.7, 0.07, 0.07, 2.0, CLS.weathered);
      b.animal(0, 3.3, true);
      b.person(-1.1, 0, 2.6, false);
      b.loads(0.82, 0.5, 0.5, { sacks: false, rubble: true });
    } },
    { name: 'courier', build(b) { b.courier(); } },
  ];

  // ---- shader code -------------------------------------------------------------------------------------------------
  const GLSL = `
    uniform float uTime;
    uniform vec3 uCol[11];
    uniform vec3 uAnimal[3];
    uniform vec3 uLoad[${LOADCOL.length}];
    uniform vec3 uTunic[16];
    attribute float aCls;
    attribute vec4 aAnim;
    attribute float aLoadK;
    attribute vec4 aSeg1; attribute vec4 aSeg2; attribute vec4 aLook; attribute vec4 aMisc;
    struct VState { vec3 pos; vec2 fwd; float moving; float dist; };
    VState vState() {
      VState s;
      float dur = aSeg2.w;
      float el = dur > 0.0 ? clamp(uTime - aSeg1.w, 0.0, dur) : 0.0;
      float u = dur > 0.0 ? el / dur : 0.0;
      s.pos = mix(aSeg1.xyz, aSeg2.xyz, u);
      vec2 d = aSeg2.xz - aSeg1.xz;
      float l = length(d);
      s.fwd = l > 1e-4 ? d / l : vec2(0.0, 1.0);
      s.moving = (dur > 0.0 && u < 1.0) ? 1.0 : 0.0;
      s.dist = aMisc.x + el * aMisc.y;
      return s;
    }
    vec3 vehicleColour() {
      int c = int(aCls + 0.5);
      if (c == 5) return uAnimal[int(aLook.y + 0.5)];
      if (c == 8) return uTunic[int(aLook.x + 0.5)];
      if (c == 9) return uLoad[int(aLoadK + 0.5)];
      return uCol[c];
    }
    vec3 vehiclePose(vec3 p, VState s) {
      if (aLoadK > -0.5 && abs(aLoadK - aLook.z) > 0.5) return vec3(0.0);
      if (aLoadK < -4.5) { if (abs(-5.0 - aLoadK - aLook.z) > 0.5) return vec3(0.0); }
      else if (aLoadK < -1.5 && abs(-2.0 - aLoadK - mod(aLook.x + aLook.y, 4.0)) > 0.5) return vec3(0.0);
      float ang = 0.0;
      float t = aAnim.x;
      if (t > 0.5 && t < 1.5) ang = s.dist / max(aAnim.w, 0.1);
      else if (aMisc.w > 1.5) { // a gallop: both forelegs reach out together, then both hind legs
        float g = s.dist * ${settings.stride.gallop.toFixed(2)} + aMisc.z;
        if (t > 1.5) ang = sin(g + (aAnim.z < 0.0 ? 2.5 : 0.0) + (t > 2.5 ? 0.6 : 0.0)) * 0.75 * s.moving;
        else p.y += (0.5 + 0.5 * sin(g)) * 0.1 * s.moving;
      } else {
        float g = s.dist * ${settings.stride.walk.toFixed(2)} + aMisc.z;
        if (t > 1.5) ang = (t < 2.5 ? 1.0 : -1.0) * sin(g) * 0.5 * s.moving;
        else if (t < 0.5 && aMisc.w > 0.5) p.y += abs(cos(g)) * 0.05 * s.moving; // the rise of a trot
      }
      if (ang != 0.0) {
        float c = cos(ang), sn = sin(ang);
        vec3 q = p - vec3(0.0, aAnim.y, aAnim.z);
        p = vec3(0.0, aAnim.y, aAnim.z) + vec3(q.x, q.y * c - q.z * sn, q.y * sn + q.z * c);
      }
      return p;
    }
    vec3 vehicleWorld(vec3 p, VState s) {
      p *= aLook.w;
      return s.pos + vec3(p.x * s.fwd.y + p.z * s.fwd.x, p.y, -p.x * s.fwd.x + p.z * s.fwd.y);
    }`;

  const SPECK_VERTEX = `
    uniform float uScale;
    varying vec3 vCol;
    ${GLSL}
    #include <fog_pars_vertex>
    void main() {
      VState s = vState();
      vec3 p = s.pos + vec3(0.0, 1.0, 0.0);
      vec3 transformed = p;
      vec4 mvPosition = viewMatrix * vec4(p, 1.0);
      #include <fog_vertex>
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = clamp(2.5 * uScale / max(-mvPosition.z, 0.3), 2.0, 7.0);
      vCol = uCol[0];
    }`;
  const SPECK_FRAGMENT = `
    varying vec3 vCol;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(vCol * 0.9 * uSkyLight, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  function colourUniforms() {
    const v = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
    const W = Rome.crowdPalette.WOOL;
    return {
      uTime: Rome.textures.time,
      uCol: { value: [P.timber, P.wood_weathered, P.cartIron, P.woolUndyed, P.woolRed, P.oxHide, P.hairDark, P.skinMid, P.woolBrown, P.crowdLoad, P.woolWhite].map(v) },
      uAnimal: { value: [P.oxHide, P.muleBay, P.muleGrey].map(v) },
      uLoad: { value: LOADCOL.map(v) },
      uTunic: { value: W.map(v) },
    };
  }

  // ---- the class ---------------------------------------------------------------------------------------------------
  class Vehicles {
    constructor() {
      this.items = new Map(); // key -> { v, kind, seg, dist, until }
      this.reach = 1;
      this.qualityReach = 1;
      this.popScale = 1;
      this._since = 1e9;
      this.stats = { near: 0, far: 0 };
      const u = colourUniforms();
      this.uniforms = u;
      this.group = new THREE.Group();
      this.group.userData.noFarShadow = true;
      this.kinds = KINDS.map((k, i) => this._buildKind(k, u));
      this._buildFar(u);
      for (const k of this.kinds) this.group.add(k.mesh);
      this.group.add(this.far.mesh);
      this.dust = new Rome.Dust(); // what they raise on a dry road
      this.group.add(this.dust.mesh);
    }

    _attrs(g, cap) {
      const out = {};
      // the specks are plain points: with instanced rows every one of them read row 0, and they fell on one spot
      const Attribute = g.isInstancedBufferGeometry ? THREE.InstancedBufferAttribute : THREE.BufferAttribute;
      for (const name of ['aSeg1', 'aSeg2', 'aLook', 'aMisc']) {
        const a = new Attribute(new Float32Array(cap * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        out[name] = a;
      }
      return out;
    }

    _buildKind(kind, u) {
      const b = new Builder();
      kind.build(b);
      const f = b.finish();
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(f.nrm, 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(f.count * 3), 3));
      g.setAttribute('aCls', new THREE.BufferAttribute(f.cls, 1));
      g.setAttribute('aAnim', new THREE.BufferAttribute(f.anim, 4));
      g.setAttribute('aLoadK', new THREE.BufferAttribute(f.loadK, 1));
      const attrs = this._attrs(g, settings.near.cap);
      g.instanceCount = 0;
      const common = `#include <common>\n${GLSL}`;
      const place = 'VState vs = vState();\n vec3 transformed = vehicleWorld(vehiclePose(position, vs), vs);';
      const material = new THREE.MeshLambertMaterial({ vertexColors: true });
      material.customProgramCacheKey = () => 'rome-vehicle';
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', common)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            VState vsn = vState();
            objectNormal = vec3(objectNormal.x * vsn.fwd.y + objectNormal.z * vsn.fwd.x, objectNormal.y, -objectNormal.x * vsn.fwd.x + objectNormal.z * vsn.fwd.y);`)
          .replace('#include <begin_vertex>', place)
          .replace('#include <color_vertex>', '#include <color_vertex>\n vColor = vec4(vehicleColour(), 1.0);');
      };
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.customProgramCacheKey = () => 'rome-vehicle-depth';
      depth.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', common).replace('#include <begin_vertex>', place);
      };
      const mesh = new THREE.Mesh(g, material);
      mesh.customDepthMaterial = depth;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = true;
      // the ground it takes up, animals included: half its width, and from its tail to the noses of the animals along z
      const box = [0, Infinity, -Infinity];
      for (let i = 0; i < f.count * 3; i += 3) { box[0] = Math.max(box[0], Math.abs(f.pos[i])); box[1] = Math.min(box[1], f.pos[i + 2]); box[2] = Math.max(box[2], f.pos[i + 2]); }
      return { name: kind.name, mesh, geometry: g, attrs, cap: settings.near.cap, n: 0, triangles: f.count / 3, box };
    }

    _buildFar(u) {
      const cap = settings.far.cap;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      const attrs = this._attrs(g, cap);
      g.setDrawRange(0, 0);
      const material = new THREE.ShaderMaterial({
        vertexShader: SPECK_VERTEX,
        fragmentShader: SPECK_FRAGMENT,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 800 } }]),
        fog: true,
      });
      Object.assign(material.uniforms, u);
      const mesh = new THREE.Points(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = false;
      this.far = { mesh, geometry: g, attrs, cap, n: 0, material };
    }

    has(key) { return this.items.has(key); }

    /** Adds vehicle `v` (world/carts.js) under `key`. */
    add(key, v, now) {
      if (this.items.has(key)) return;
      const r = v.next(now);
      this.items.set(key, { v, kind: v.kind, seg: r.seg, dist: r.dist, dust: r.dust || 0, pace: r.pace || v.v, gait: r.gait || 0, until: r.at, tier: 2 });
      this._since = 1e9;
    }

    drop(key) { if (this.items.delete(key)) this._since = 1e9; }

    /** Where the vehicles within `r` m of (x, z) are now: [{ x, z, fx, fz (the way they face), box, v (m/s), of }], for the people who step aside (render/crowd.js). */
    around(x, z, r, now) {
      const out = [];
      for (const it of this.items.values()) {
        const s = it.seg, u = s[7] > 0 ? Math.min(1, Math.max(0, (now - s[3]) / s[7])) : 0, dx = s[4] - s[0], dz = s[6] - s[2], px = s[0] + dx * u, pz = s[2] + dz * u;
        if (Math.hypot(px - x, pz - z) > r) continue;
        const l = Math.hypot(dx, dz) || 1;
        out.push({ x: px, z: pz, fx: dx / l, fz: dz / l, box: this.kinds[it.kind].box, v: s[7] > 0 ? it.pace : 0, of: it.v });
      }
      return out;
    }

    /**
     * Seconds until somebody who starts out at `t` along `way` ([x, y, z] points, the first where they stand) at `pace` m/s
     * gets across without a vehicle coming over them: 0 if none does, at most `most` (then they go all the same).
     */
    wait(way, pace, t, most) {
      let len = 0;
      for (let i = 1; i < way.length; i++) len += Math.hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2]);
      const a = way[0], near = [];
      for (const it of this.items.values()) {
        const v = it.v;
        if (v.parked || !v.state) continue;
        const s = it.seg;
        if (Math.hypot(s[0] - a[0], s[2] - a[2]) < len + v.v * (len / pace + most) + 12) near.push(it);
      }
      if (!near.length) return 0;
      for (let w = 0; w <= most; w += 2) if (!near.some((it) => this._meets(it, way, pace, t + w))) return w;
      return most;
    }

    /** True if `it` is over somebody who walks `way` from time `t` where they go across its road. Along it they step aside instead. */
    _meets(it, way, pace, t) {
      const v = it.v, box = this.kinds[it.kind].box;
      for (let i = 1; i < way.length; i++) {
        const a = way[i - 1], b = way[i], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), n = Math.ceil(l);
        for (let k = 1; k <= n; k++) {
          const u = k / n, st = v.state(t + (l * u) / pace + v.offset), p = v.place(st.s, st.dir), fx = p[3] * st.dir, fz = p[4] * st.dir;
          if (Math.abs(dx * fz - dz * fx) < 0.5 * l) continue;
          const x = a[0] + dx * u - p[0], z = a[2] + dz * u - p[2], along = x * fx + z * fz;
          if (Math.abs(x * fz - z * fx) < box[0] + 0.4 && along > box[1] - 0.4 && along < box[2] + 1.2) return true;
        }
        t += l / pace;
      }
      return false;
    }

    setQuality(pop, reach) { this.popScale = pop; this.qualityReach = reach; }

    frame(camera, renderer, now, dt) {
      for (const it of this.items.values()) {
        if (now >= it.until) { const r = it.v.next(Math.max(it.until, now - 0.1)); it.seg = r.seg; it.dist = r.dist; it.dust = r.dust || 0; it.pace = r.pace || it.v.v; it.gait = r.gait || 0; it.until = r.at; this._since = 1e9; }
      }
      this.far.material.uniforms.uScale.value = renderer.getDrawingBufferSize(this._sz || (this._sz = new THREE.Vector2())).y / (2 * Math.tan((camera.fov * Math.PI) / 360));
      this.dust.frame(this.items.values(), camera.position, now);
      this._since += dt;
      if (this._since >= settings.repack) { this._since = 0; this.repack(camera.position, now); }
    }

    repack(cam, now) {
      const k = (this.reach || 1) * (this.qualityReach || 1), H = settings.hysteresis;
      const R0 = settings.near.radius * k, R1 = settings.far.radius * k;
      const nearN = this.kinds.map(() => 0);
      let farN = 0;
      for (const it of this.items.values()) {
        const s = it.seg, dur = s[7], u = dur > 0 ? Math.min(1, Math.max(0, (now - s[3]) / dur)) : 0;
        const x = s[0] + (s[4] - s[0]) * u - cam.x, y = s[1] + (s[5] - s[1]) * u - cam.y, z = s[2] + (s[6] - s[2]) * u - cam.z;
        const d = Math.sqrt(x * x + y * y + z * z);
        let t = d < R0 + (it.tier === 0 ? H : -H) ? 0 : d < R1 + (it.tier === 1 ? H : -H) ? 1 : 2;
        if (t === 0 && nearN[it.kind] >= this.kinds[it.kind].cap) t = 1;
        if (t === 1 && farN >= this.far.cap * Math.max(0.25, this.popScale)) t = 2;
        it.tier = t;
        if (t === 2) continue;
        const T = t === 0 ? this.kinds[it.kind].attrs : this.far.attrs, o = (t === 0 ? nearN[it.kind]++ : farN++) * 4, v = it.v;
        T.aSeg1.array.set([s[0], s[1], s[2], s[3]], o);
        T.aSeg2.array.set([s[4], s[5], s[6], s[7]], o);
        T.aLook.array.set(v.look, o);
        T.aMisc.array.set([it.dist, it.pace, v.phase, it.gait], o);
      }
      this.kinds.forEach((kd, i) => {
        kd.n = nearN[i];
        for (const name in kd.attrs) kd.attrs[name].needsUpdate = true;
        kd.geometry.instanceCount = nearN[i];
      });
      this.far.n = farN;
      for (const name in this.far.attrs) this.far.attrs[name].needsUpdate = true;
      this.far.geometry.setDrawRange(0, farN);
      this.stats.near = nearN.reduce((a, b) => a + b, 0); this.stats.far = farN;
    }
  }

  Rome.Vehicles = Vehicles;
  Rome.vehicleSettings = settings;
  Rome.vehicleKinds = KINDS.map((k) => k.name);
  Rome.vehicleParts = { Builder, CLS, ANIM }; // the boats' crews and hauling teams are built of the same parts (render/boats.js)
  Rome.vehicleBuild = (i) => { const b = new Builder(); KINDS[i].build(b); return b.finish(); };
})(window.Rome);
