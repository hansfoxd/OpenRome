/**
 * Prop kit: the shapes of the props that are set down by hand in the builder. Most come
 * from the kits in data/models; the small ones that no kit has are built from boxes, bars and turned profiles, here and by subject in world/props/.
 * `Rome.propkit.template(key)` returns, once per prop, { geometry, box, tris, hard } with the prop at the origin on the
 * ground, its front to -Z like the models. render/props.js draws every copy of a prop from that one geometry.
 */
(function (Rome) {
  'use strict';

  const GRADE = [0.27, 0.27, 0.27]; // the evidence overlay is not drawn on props
  const FOOT = 0.62; // occlusion of a corner on the ground
  const CHAIN = 0.6; // m of chain a hanging lamp has if its record does not say
  const surfaces = {};
  /** The colour of a palette key with its texture, or with layer `skin` of the pictures that people are painted with (render/skins.js). */
  function surf(key, skin) {
    const name = skin === undefined ? key : key + ' ' + skin;
    if (surfaces[name]) return surfaces[name];
    const c = new THREE.Color(Rome.palette[key]);
    const s = surfaces[name] = [c.r, c.g, c.b];
    s.tex = skin === undefined ? Rome.textures.of(key) : { layer: Rome.skins.PROPS + skin, size: Rome.skins.sizeOf(skin) };
    s.key = key; // for a pen that writes into something else than a MeshBuilder (world/worksites.js)
    return s;
  }

  /** Shapes written into a MeshBuilder. Every face is turned away from the middle of its own solid. */
  class Shaper {
    /** `how`: { dusk: its flames are out by day, drop: m of chain it hangs on }. */
    constructor(mb, how) {
      this.mb = mb;
      this.floor = 0.04; // corners below it are darkened as on the ground
      this.dusk = !!(how && how.dusk);
      this.drop = (how && how.drop) || CHAIN;
    }

    /** A flat face through `pts` (three or four, in order), seen from the side away from `from`. `skin`: see `surf`. */
    face(pts, from, key, skin) {
      const [a, b, c] = pts;
      const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (n[0] * (a[0] - from[0]) + n[1] * (a[1] - from[1]) + n[2] * (a[2] - from[2]) < 0) for (let i = 0; i < 3; i++) n[i] = -n[i];
      const lit = (p) => (p[1] < this.floor ? [p[0], p[1], p[2], FOOT] : p);
      for (let i = 1; i < pts.length - 1; i++) this.mb.tri(lit(a), lit(pts[i]), lit(pts[i + 1]), n[0], n[1], n[2], surf(key, skin), GRADE);
    }

    /** The eight corners `c` of a box: 0 to 3 round one end, 4 to 7 round the other. */
    hexa(c, key) {
      const mid = [0, 1, 2].map((k) => c.reduce((s, p) => s + p[k], 0) / 8);
      for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) this.face(f.map((i) => c[i]), mid, key);
    }

    /** A box standing on `y`, its middle at (x, z), turned by `ry` radians. */
    box(x, y, z, sx, sy, sz, key, ry) {
      const c = Math.cos(ry || 0), s = Math.sin(ry || 0), out = [];
      for (const h of [y, y + sy]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const px = (a * sx) / 2, pz = (b * sz) / 2;
        out.push([x + px * c - pz * s, h, z + px * s + pz * c]);
      }
      this.hexa(out, key);
    }

    /** A bar from point p to point q, `t` thick (or [across, along the other way]). */
    bar(p, q, t, key) {
      const [ta, tb] = Array.isArray(t) ? t : [t, t];
      const d = q.map((v, i) => v - p[i]), l = Math.hypot(d[0], d[1], d[2]) || 1, u = d.map((v) => v / l);
      const up = Math.abs(u[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      let a = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]];
      const al = Math.hypot(a[0], a[1], a[2]);
      a = a.map((v) => v / al);
      const b = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
      const at = (o, i, j) => o.map((v, k) => v + (a[k] * i * ta) / 2 + (b[k] * j * tb) / 2);
      const out = [];
      for (const o of [p, q]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(at(o, i, j));
      this.hexa(out, key);
    }

    /**
     * A turned solid: `profile` is [radius, height] from the foot up, closed at both ends; `keys` one palette key, or one
     * per band. `axis` 'x' lays it down along x, its middle line at height `lie`.
     */
    turn(x, y, z, profile, sides, keys, axis, lie) {
      const at = (r, h, i) => {
        const a = ((i + 0.5) / sides) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
        return axis === 'x' ? [x + h, y + (lie || 0) + c, z + s] : [x + c, y + h, z + s];
      };
      const key = (i) => (Array.isArray(keys) ? keys[Math.min(i, keys.length - 1)] : keys);
      for (let k = 0; k < profile.length - 1; k++) {
        const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
        if (r0 === r1 && h0 === h1) continue;
        // away from the axis for a wall; for a flat ring, up if it steps in going up, or down
        const flat = Math.abs(h1 - h0) < 1e-6;
        for (let i = 0; i < sides; i++) {
          const pts = r0 < 1e-6 ? [at(0, h0, i), at(r1, h1, i), at(r1, h1, i + 1)] : r1 < 1e-6 ? [at(r0, h0, i), at(r0, h0, i + 1), at(0, h1, i)]
            : [at(r0, h0, i), at(r0, h0, i + 1), at(r1, h1, i + 1), at(r1, h1, i)];
          const m = (h0 + h1) / 2, slope = (r1 - r0) / Math.max(1e-6, Math.abs(h1 - h0)), rm = (r0 + r1) / 2;
          const from = flat ? at(0, r1 < r0 ? h0 - 1 : h0 + 1, i) : at(0, m + (h1 > h0 ? 1 : -1) * slope * rm, i);
          this.face(pts, h1 < h0 && !flat ? at(rm + 5, m, i + 0.5) : from, key(k)); // a profile that turns down goes inside a vessel
        }
      }
      const first = profile[0], last = profile[profile.length - 1];
      const cap = (r, h, dir, k) => { for (let i = 0; i < sides; i++) this.face([at(0, h, 0), at(r, h, i), at(r, h, i + 1)], at(0, h - dir, 0), k); };
      if (last[0] > 1e-6) cap(last[0], last[1], 1, key(profile.length - 1));
      if (first[0] > 1e-6 && (axis === 'x' || first[1] > 0.04)) cap(first[0], first[1], -1, key(0));
    }

    /** A flame or a burning heap: bright day and night, or folded away while the lamps of the shops are out (render/textures.js). */
    flame(x, y, z, r, h) {
      const M = Rome.shoplife && Rome.shoplife.MARK;
      this.mb.mark = M ? (this.dusk ? M.flame : M.fire) : 0;
      this.turn(x, y, z, [[r * 0.6, 0], [r, h * 0.22], [r * 0.6, h * 0.6], [0, h]], 5, 'lampGlow');
      this.mb.mark = 0;
    }

    /** The hook in the ceiling at height 0 and the chain down from it. Returns the height of its lower end; what hangs there is drawn below. */
    chain() {
      this.floor = -1e3;
      const n = Math.max(1, Math.round(this.drop / 0.12)), h = this.drop / n;
      this.turn(0, -0.02, 0, [[0.045, 0], [0.05, 0.03]], 6, 'bronze_dark');
      // links by turns along and across, each a flat bar: twelve triangles
      for (let i = 0; i < n; i++) this.box(0, -(i + 1) * h - 0.008, 0, i % 2 ? 0.008 : 0.026, h + 0.016, i % 2 ? 0.026 : 0.008, 'bronze_dark');
      return -this.drop;
    }

    /** An oil lamp, `r` across half its bowl, its spout to angle `a`; it burns. */
    lamp(x, y, z, r, a, key) {
      const c = Math.cos(a), n = Math.sin(a);
      this.turn(x, y, z, [[r * 0.6, 0], [r, r * 0.45], [r * 0.75, r * 0.8], [r * 0.25, r * 0.7]], 8, key);
      this.bar([x + c * r * 0.6, y + r * 0.45, z + n * r * 0.6], [x + c * r * 1.7, y + r * 0.62, z + n * r * 1.7], [r * 0.6, r * 0.45], key);
      this.flame(x + c * r * 1.6, y + r * 0.8, z + n * r * 1.6, Math.max(0.012, r * 0.28), Math.max(0.05, r * 1.15));
    }

    /** Four legs under a top: `w` by `d`, the top's underside at `h`, `t` thick, spread by `out` at the foot. */
    legs(w, d, h, t, key, out) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) this.bar([a * (w / 2 + (out || 0)), 0, b * (d / 2 + (out || 0))], [(a * w) / 2, h, (b * d) / 2], t, key);
    }

    /** A trestle table, 1.8 by 0.75 m, 0.8 m high. Returns the height of its top. */
    trestle() {
      this.box(0, 0.74, 0, 1.8, 0.06, 0.75, 'wood_weathered');
      for (const x of [-0.65, 0.65]) {
        for (const z of [-1, 1]) this.bar([x, 0, z * 0.32], [x, 0.74, z * 0.12], 0.06, 'timber');
        this.box(x, 0.3, 0, 0.05, 0.06, 0.5, 'timber');
      }
      return 0.8;
    }

    basket(x, y, z, r, h) {
      this.turn(x, y, z, [[r * 0.75, 0], [r, h], [r * 0.88, h], [r * 0.7, h * 0.7]], 8, 'hemp');
    }

    /** `n` round things in a heap within `r`, by a fixed spiral. */
    heap(x, y, z, r, n, size, keys) {
      for (let i = 0; i < n; i++) {
        const a = i * 2.4, q = r * Math.sqrt((i + 0.3) / n);
        this.turn(x + Math.cos(a) * q, y + (1 - q / r) * size * 0.8, z + Math.sin(a) * q, [[size * 0.55, 0], [size, size * 0.7], [size * 0.5, size * 1.5]], 5, keys[i % keys.length]);
      }
    }

    /** An open box: a tub, a crate, a tray. `fill`: a palette key at `up` (0 to 1) of its height, or null. */
    tub(x, y, z, w, h, d, t, key, fill, up) {
      this.box(x, y, z, w - 0.004, t, d - 0.004, key);
      for (const a of [-1, 1]) { this.box(x + (a * (w - t)) / 2, y, z, t, h, d, key); this.box(x, y, z + (a * (d - t)) / 2, w - 2 * t, h - 0.004, t, key); }
      if (fill) this.box(x, y + t, z, w - 2 * t, h * (up || 0.8) - t, d - 2 * t, fill);
    }

    /** A solid drawn along z through `rings`: [z, middle height, half width, half height], closed at both ends. */
    loft(rings, sides, key, x) {
      const at = ([z, y, rx, ry], i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return [(x || 0) + Math.cos(a) * rx, y + Math.sin(a) * ry, z]; };
      for (let k = 0; k < rings.length - 1; k++) {
        const p = rings[k], q = rings[k + 1], mid = [x || 0, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2];
        for (let i = 0; i < sides; i++) this.face([at(p, i), at(p, i + 1), at(q, i + 1), at(q, i)], mid, key);
      }
      for (const [r, dir] of [[rings[0], 1], [rings[rings.length - 1], -1]]) for (let i = 0; i < sides; i++) this.face([[x || 0, r[1], r[0]], at(r, i), at(r, i + 1)], [x || 0, r[1], r[0] + dir * Math.sign(rings[1][0] - rings[0][0])], key);
    }

    /** A wheel with spokes on an axle along x, its middle at (x, y, z). */
    wheel(x, y, z, r, key, rim) {
      const n = 10, at = (i, q) => { const a = (i / n) * Math.PI * 2; return [x, y + Math.cos(a) * q, z + Math.sin(a) * q]; };
      for (let i = 0; i < n; i++) this.bar(at(i, r - 0.03), at(i + 1, r - 0.03), [0.06, 0.07], rim || key);
      for (let i = 0; i < 4; i++) this.bar(at(i * 1.25, r - 0.06), at(i * 1.25 + 5, r - 0.06), 0.045 + i * 0.002, key);
      this.turn(x - 0.1, y, z, [[0.07, 0], [0.09, 0.1], [0.07, 0.2]], 6, key, 'x', 0);
    }

    /** A standing figure `h` high in one stuff, for statues, facing -Z. */
    figure(x, y, z, h, key) {
      const k = h / 1.75;
      this.turn(x, y, z, [[0.24 * k, 0], [0.2 * k, 0.5 * k], [0.17 * k, 0.95 * k], [0.23 * k, 1.36 * k], [0.08 * k, 1.47 * k], [0.07 * k, 1.52 * k]], 8, key);
      this.turn(x, y + 1.5 * k, z, [[0.07 * k, 0], [0.11 * k, 0.09 * k], [0.09 * k, 0.21 * k], [0.03 * k, 0.26 * k]], 7, key);
      this.bar([x - 0.22 * k, y + 1.32 * k, z], [x - 0.3 * k, y + 0.95 * k, z - 0.05 * k], 0.09 * k, key);
      this.bar([x - 0.3 * k, y + 0.97 * k, z - 0.05 * k], [x - 0.24 * k, y + 0.95 * k, z - 0.32 * k], 0.075 * k, key);
      this.bar([x + 0.22 * k, y + 1.32 * k, z], [x + 0.27 * k, y + 0.8 * k, z - 0.03 * k], 0.09 * k, key);
    }

    /** A garland of leaves hung from point p to point q. */
    garland(p, q, drop, key) {
      const n = 6, at = (i) => { const t = i / n; return p.map((v, k) => v + (q[k] - v) * t - (k === 1 ? drop * 4 * t * (1 - t) : 0)); };
      for (let i = 0; i < n; i++) this.bar(at(i), at(i + 1), 0.07 + 0.05 * Math.sin(((i + 0.5) / n) * Math.PI), i % 3 === 1 ? 'painted_red_faded' : key || 'foliage_laurel');
    }

    loaf(x, y, z, r) { this.turn(x, y, z, [[r, 0], [r * 1.02, r * 0.3], [r * 0.55, r * 0.6]], 8, 'field_ridge'); }
  }

  const MAKE = {
    crate(s) {
      s.box(0, 0, 0, 0.8, 0.55, 0.55, 'timber');
      for (const x of [-0.41, 0.41]) for (const z of [-0.285, 0.285]) s.box(x, 0, z, 0.1, 0.58, 0.07, 'wood_weathered');
      s.box(0, 0.55, 0, 0.86, 0.04, 0.6, 'wood_weathered');
    },
    crate_open(s) {
      s.box(0, 0, 0, 0.8, 0.18, 0.5, 'timber');
      for (const z of [-0.25, 0.25]) s.box(0, 0.1, z, 0.84, 0.18, 0.04, 'wood_weathered');
      for (const x of [-0.41, 0.41]) s.box(x, 0.1, 0, 0.04, 0.18, 0.5, 'wood_weathered');
      for (const x of [-0.2, 0.2]) s.heap(x, 0.17, 0, 0.17, 7, 0.065, x < 0 ? ['painted_red_faded', 'terracotta'] : ['foliage_olive', 'crop_green']);
    },
    barrel(s) {
      s.turn(0, 0, 0, [[0.31, 0], [0.37, 0.28], [0.385, 0.5], [0.37, 0.72], [0.31, 1]], 10, 'timber');
      for (const [y, r] of [[0.14, 0.355], [0.3, 0.385], [0.66, 0.39], [0.82, 0.36]]) s.turn(0, y, 0, [[r, 0], [r, 0.05]], 10, 'wood_weathered');
    },
    amphora_oil(s) {
      s.turn(0, 0, 0, [[0.22, 0], [0.2, 0.12]], 8, 'hemp');
      s.turn(0, 0.03, 0, [[0.05, 0], [0.2, 0.1], [0.28, 0.27], [0.27, 0.42], [0.15, 0.56], [0.075, 0.6], [0.075, 0.68], [0.1, 0.7], [0.1, 0.74]], 10, 'terracotta');
      for (const a of [-1, 1]) { s.bar([a * 0.2, 0.55, 0], [a * 0.17, 0.72, 0], 0.045, 'terracotta'); s.bar([a * 0.18, 0.7, 0], [a * 0.06, 0.72, 0], 0.045, 'terracotta'); }
    },
    amphora_tall(s) {
      s.legs(0.34, 0.34, 0.5, 0.05, 'timber', 0.05);
      for (const z of [-0.17, 0.17]) s.box(0, 0.45, z, 0.42, 0.06, 0.05, 'timber');
      for (const x of [-0.17, 0.17]) s.box(x, 0.4, 0, 0.05, 0.06, 0.42, 'timber');
      s.turn(0, 0.02, 0, [[0.03, 0], [0.05, 0.14], [0.145, 0.26], [0.15, 0.82], [0.065, 0.95], [0.06, 1.03], [0.085, 1.06], [0.085, 1.1]], 8, 'terracotta');
      for (const a of [-1, 1]) s.bar([a * 0.12, 0.88, 0], [a * 0.09, 1.04, 0], 0.035, 'terracotta');
    },
    sack(s) {
      s.turn(0, 0, 0, [[0.24, 0], [0.29, 0.18], [0.25, 0.46], [0.1, 0.62], [0.06, 0.66], [0.13, 0.76]], 8, 'cloth');
    },
    basket(s) { s.basket(0, 0, 0, 0.27, 0.32); s.turn(0, 0, 0, [[0.2, 0.05], [0.2, 0.08]], 8, 'field_plough'); },
    basket_fruit(s) { s.basket(0, 0, 0, 0.27, 0.32); s.heap(0, 0.26, 0, 0.18, 10, 0.055, ['painted_red_faded', 'foliage_olive', 'hay']); },
    basket_bread(s) {
      s.basket(0, 0, 0, 0.32, 0.26);
      for (const [x, y, z] of [[-0.12, 0.2, -0.08], [0.13, 0.2, -0.06], [0, 0.2, 0.14], [0.01, 0.27, 0]]) s.loaf(x, y, z, 0.12);
    },
    litter(s) {
      for (const x of [-0.42, 0.42]) s.bar([x, 0.5, -2.1], [x, 0.5, 2.1], 0.08, 'timber');
      s.box(0, 0.36, 0, 0.84, 0.12, 1.9, 'timber');
      for (const x of [-0.38, 0.38]) for (const z of [-0.9, 0.9]) { s.box(x, 0, z, 0.08, 0.4, 0.08, 'timber'); s.box(x, 0.48, z, 0.06, 1.12, 0.06, 'bronze'); }
      s.box(0, 0.48, 0, 0.74, 0.14, 1.75, 'woolRed');
      s.box(0, 0.62, 0.7, 0.66, 0.14, 0.3, 'woolWhite');
      s.box(0, 1.6, 0, 0.94, 0.08, 2, 'woolRed');
      s.box(0, 1.68, 0, 0.6, 0.07, 1.6, 'woolRed');
      for (const x of [-0.42, 0.42]) for (const z of [-0.68, 0.68]) s.box(x, 0.55, z, 0.05, 1.05, 0.42, 'tunicPurple');
    },
    hand_barrow(s) {
      for (const x of [-0.3, 0.3]) { s.bar([x, 0.28, -1.15], [x, 0.28, 1.15], 0.07, 'timber'); for (const z of [-0.5, 0.5]) s.box(x, 0, z, 0.07, 0.26, 0.07, 'timber'); }
      for (let i = 0; i < 5; i++) s.box(0, 0.31, -0.52 + i * 0.26, 0.72, 0.04, 0.2, 'wood_weathered');
    },
    table(s) { s.trestle(); },
    table_bread(s) {
      const y = s.trestle();
      for (let i = 0; i < 5; i++) for (const z of [-0.17, 0.16]) s.loaf(-0.68 + i * 0.34, y, z, 0.135);
      for (let i = 0; i < 3; i++) s.loaf(-0.5 + i * 0.34, y + 0.08, 0, 0.13);
    },
    table_cloth(s) {
      const y = s.trestle(), dye = ['woolRed', 'woolOchre', 'woolBlue', 'woolWhite', 'woolGreen'];
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - (i % 2); k++) s.box(-0.62 + i * 0.42, y + k * 0.08, 0.05, 0.36, 0.075, 0.46, dye[(i * 2 + k) % 5]);
      for (const [z, k] of [[-0.18, 0], [0, 2], [0.18, 1]]) s.turn(0.35, y, z, [[0.075, 0], [0.075, 0.5]], 6, dye[k + 1], 'x', 0.07);
    },
    table_pots(s) {
      const y = s.trestle();
      for (const [x, z, r, h, k] of [[-0.68, 0.1, 0.13, 0.26, 'terracotta'], [-0.35, -0.12, 0.1, 0.2, 'brick_old'], [-0.1, 0.14, 0.12, 0.3, 'terracotta'], [0.18, -0.1, 0.15, 0.16, 'bronze']]) {
        s.turn(x, y, z, [[r * 0.5, 0], [r, h * 0.45], [r * 0.6, h * 0.85], [r * 0.75, h]], 7, k);
      }
      for (const [x, z] of [[0.48, 0.12], [0.7, -0.12]]) { s.turn(x, y, z, [[0.1, 0], [0.16, 0.06]], 8, 'bronze_dark'); s.bar([x, y + 0.05, z - 0.14], [x, y + 0.07, z - 0.4], 0.035, 'bronze_dark'); }
    },
    scales(s) {
      for (const x of [-0.55, 0.55]) { s.box(x, 0, 0, 0.07, 1.75, 0.07, 'timber'); s.box(x, 0, 0, 0.09, 0.08, 0.6, 'timber'); }
      s.box(0, 1.75, 0, 1.25, 0.08, 0.09, 'timber');
      s.bar([-0.12, 1.75, 0], [-0.12, 1.42, 0], 0.025, 'cartIron');
      s.bar([-0.3, 1.38, 0], [0.42, 1.44, 0], 0.035, 'bronze');
      s.turn(0.22, 1.24, 0, [[0.03, 0], [0.06, 0.07], [0.02, 0.14]], 6, 'bronze_dark');
      for (const [dx, dz] of [[-0.14, 0], [0.07, 0.12], [0.07, -0.12]]) s.bar([-0.28, 1.36, 0], [-0.28 + dx, 0.93, dz], 0.015, 'cartIron');
      s.turn(-0.28, 0.88, 0, [[0.09, 0], [0.18, 0.05]], 8, 'bronze');
    },
    modius(s) { s.turn(0, 0, 0, [[0.16, 0], [0.14, 0.24], [0.125, 0.24], [0.125, 0.19]], 10, ['wood_weathered', 'cartIron', 'timber', 'hay']); },
    bench_wood(s) {
      s.box(0, 0.4, 0, 1.6, 0.06, 0.32, 'wood_weathered');
      for (const x of [-0.62, 0.62]) for (const z of [-1, 1]) s.bar([x * 1.06, 0, z * 0.15], [x, 0.4, z * 0.1], 0.06, 'timber');
    },
    stool(s) { s.box(0, 0.42, 0, 0.4, 0.05, 0.34, 'wood_weathered'); s.legs(0.28, 0.22, 0.42, 0.045, 'timber', 0.04); },
    notice(s) {
      for (const x of [-0.72, 0.72]) s.box(x, -0.4, 0, 0.09, 2.5, 0.09, 'timber');
      s.box(0, 0.95, 0, 1.4, 0.95, 0.05, 'plaster_cream');
      for (const y of [0.9, 1.88]) s.box(0, y, 0, 1.5, 0.07, 0.08, 'timber');
      for (let i = 0; i < 4; i++) s.box(i === 3 ? -0.18 : 0, 1.68 - i * 0.19, -0.03, i === 3 ? 0.7 : 1.08, 0.07, 0.02, 'painted_red');
    },
    brazier(s) {
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, c = Math.cos(a), n = Math.sin(a); s.bar([c * 0.27, 0, n * 0.27], [c * 0.19, 0.62, n * 0.19], 0.045, 'bronze_dark'); }
      s.turn(0, 0.6, 0, [[0.16, 0], [0.24, 0.05], [0.26, 0.2], [0.22, 0.2], [0.21, 0.15]], 10, ['bronze', 'bronze', 'bronze', 'bronze_dark', 'cartIron']);
      s.flame(0, 0.74, 0, 0.14, 0.24);
    },
    cauldron(s) {
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, c = Math.cos(a), n = Math.sin(a); s.bar([c * 0.5, 0, n * 0.5], [c * 0.3, 0.72, n * 0.3], 0.04, 'cartIron'); }
      s.turn(0, 0.34, 0, [[0.14, 0], [0.33, 0.14], [0.36, 0.32], [0.3, 0.42], [0.35, 0.46], [0.31, 0.46], [0.28, 0.4]], 10, ['bronze_dark', 'bronze', 'bronze', 'bronze', 'bronze', 'bronze_dark', 'field_plough']);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; s.bar([Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], [-Math.cos(a) * 0.3, 0.07, -Math.sin(a) * 0.3], 0.07, 'bark'); }
      s.flame(0, 0.08, 0, 0.13, 0.22);
    },
    lampstand(s) {
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); s.bar([c * 0.2, 0, n * 0.2], [0, 0.16, 0], 0.035, 'bronze'); }
      s.turn(0, 0.12, 0, [[0.028, 0], [0.018, 1.1], [0.07, 1.15], [0.075, 1.18]], 6, 'bronze');
      s.turn(0, 1.3, 0, [[0.045, 0], [0.06, 0.025], [0.03, 0.045]], 6, 'terracotta');
      s.flame(0.06, 1.33, 0, 0.018, 0.075);
    },
    torch(s) {
      s.box(0, -0.4, 0, 0.09, 2.3, 0.09, 'timber');
      s.turn(0, 1.86, 0, [[0.06, 0], [0.13, 0.22], [0.1, 0.22]], 6, 'cartIron');
      s.flame(0, 2.02, 0, 0.1, 0.38);
    },
    block(s) { s.box(0, 0.08, 0, 1.5, 0.75, 0.8, 'marble'); for (const x of [-0.5, 0.5]) s.box(x, 0, 0, 0.14, 0.1, 1, 'timber'); s.box(0, 0.36, -0.42, 0.16, 0.16, 0.1, 'marble'); },
    column_drum(s) { s.turn(0, 0, 0, [[0.7, 0], [0.7, 1.1], [0.12, 1.1], [0.12, 1.06]], 16, 'marble'); },
    column_shaft(s) {
      s.turn(-2.6, 0.14, 0, [[0.46, 0], [0.46, 0.12], [0.41, 0.2], [0.36, 5], [0.4, 5.08], [0.4, 5.2]], 10, 'granite', 'x', 0.4);
      for (const x of [-1.9, -0.5, 0.9, 2.1]) s.bar([x, 0.07, -0.8], [x, 0.07, 0.8], 0.15, 'timber');
    },
    crane(s) {
      // two legs to a head 7.5 m up that leans to the front, stays to the back, a treadwheel between the legs' feet
      const top = [0, 7.5, -2.2];
      for (const x of [-1.15, 1.15]) { s.bar([x, 0, 0], [x * 0.2, top[1], top[2]], 0.26, 'timber'); s.box(x, 0, 0.6, 0.3, 0.2, 3.4, 'timber'); s.bar([x, 0.2, 1.9], [x * 0.93, 2.3, -0.65], 0.16, 'timber'); }
      for (const z of [-0.95, 2.1]) s.box(0, 0.05, z, 2.6, 0.2, 0.24, 'timber');
      for (const k of [0.45, 0.72, 0.95]) s.bar([-1.15 + 0.92 * k - 0.1, 7.5 * k, -2.2 * k], [1.15 - 0.92 * k + 0.1, 7.5 * k, -2.2 * k], 0.18, 'timber');
      const R = 1.45, cy = 1.7, cz = 0.75, n = 12;
      s.bar([-1.05, cy, cz], [1.05, cy, cz], 0.2, 'timber');
      for (const x of [-1.05, 1.05]) s.bar([x, 0.15, cz], [x, cy, cz], 0.16, 'timber');
      const at = (i, r) => { const a = (i / n) * Math.PI * 2; return [cy + Math.cos(a) * r, cz + Math.sin(a) * r]; };
      for (let i = 0; i < n; i++) {
        const [y0, z0] = at(i, R), [y1, z1] = at(i + 1, R);
        for (const x of [-0.5, 0.5]) s.bar([x, y0, z0], [x, y1, z1], [0.07, 0.14], 'wood_weathered');
        s.bar([-0.5, (y0 + y1) / 2, (z0 + z1) / 2], [0.5, (y0 + y1) / 2, (z0 + z1) / 2], [0.5, 0.04], 'wood_weathered');
        if (i < n / 2 && i % 2 === 0) for (const x of [-0.5, 0.5]) { const [y2, z2] = at(i + n / 2, R); s.bar([x, y0, z0], [x, y2, z2], 0.08, 'timber'); }
      }
      s.turn(-0.12, top[1] - 0.7, top[2], [[0.2, 0], [0.2, 0.24]], 8, 'cartIron', 'x', 0);
      for (const x of [-0.08, 0.08]) s.bar([x, top[1] - 0.7, top[2] - 0.15], [x, 2.2, top[2] - 0.15], 0.04, 'hemp');
      s.bar([0, top[1] - 0.6, top[2] + 0.2], [0, cy + 0.1, cz - 0.1], 0.04, 'hemp');
      s.box(0, 1.95, top[2] - 0.15, 0.24, 0.3, 0.24, 'cartIron');
      for (const x of [-1, 1]) s.bar([0, top[1], top[2]], [x * 3, 0, 6], 0.045, 'hemp');
      for (const x of [-3, 3]) s.box(x, -0.3, 6, 0.14, 0.7, 0.14, 'timber');
    },
    ladder(s) {
      const foot = -0.85, h = 3.6; // leans on whatever stands at z = 0, its back
      for (const x of [-0.22, 0.22]) s.bar([x, 0, foot], [x, h, 0], 0.07, 'timber');
      for (let i = 1; i < 11; i++) { const k = i / 11; s.bar([-0.22, h * k, foot * (1 - k)], [0.22, h * k, foot * (1 - k)], 0.045, 'wood_weathered'); }
    },
    mortar(s) {
      s.box(0, 0.02, 0, 1.5, 0.16, 0.8, 'stucco_white');
      for (const z of [-0.42, 0.42]) s.box(0, 0, z, 1.6, 0.28, 0.05, 'wood_weathered');
      for (const x of [-0.78, 0.78]) s.box(x, 0, 0, 0.05, 0.28, 0.8, 'wood_weathered');
      s.bar([0.2, 0.18, 0.1], [0.75, 1.1, 0.5], 0.04, 'timber');
    },
    rope(s) { for (let i = 0; i < 4; i++) s.turn(0, i * 0.055, 0, [[0.3 - i * 0.015, 0], [0.32 - i * 0.015, 0.028], [0.3 - i * 0.015, 0.055], [0.17, 0.055], [0.17, 0.01]], 10, 'hemp'); },
    mill(s) {
      s.turn(0, 0, 0, [[0.62, 0], [0.62, 0.42], [0.44, 0.46], [0.4, 0.5]], 10, 'travertine');
      s.turn(0, 0.48, 0, [[0.4, 0], [0.2, 0.42], [0.21, 0.5], [0.42, 0.92], [0.34, 0.92], [0.18, 0.66]], 10, 'basalt_dark');
      s.bar([-1.15, 0.94, 0], [1.15, 0.94, 0], 0.1, 'timber');
      for (const x of [-0.24, 0.24]) s.box(x, 0.78, 0, 0.1, 0.32, 0.16, 'timber');
    },
    laundry(s) {
      for (const x of [-1.6, 1.6]) s.box(x, -0.4, 0, 0.09, 2.55, 0.09, 'timber');
      const E = {
        tri(a, b, c, n, key) { s.mb.tri(a.slice(0, 3), b.slice(0, 3), c.slice(0, 3), n[0], n[1], n[2], surf(key), GRADE); }, // a prop stands still
        quad(a, b, c, d, n, key) { E.tri(a, b, c, n, key); E.tri(a, c, d, n, key); },
      };
      Rome.washing.line(E, Rome.shoplife.frameCtx([0, 0], [1, 0], [0, 1]), -1.6, 1.6, 0, 2.12, Rome.blocks.rng(5));
    },
  };

  /** A part of a model from data/models. `centred`: moved so that its middle stands on the origin (kits put some against a wall). */
  function addPart(mb, parts, centred) {
    let ox = 0, oz = 0;
    if (centred) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const { positions: p } of parts) for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
      ox = (x0 + x1) / 2; oz = (z0 + z1) / 2;
    }
    for (const part of parts) {
      const base = surf(part.key), p = part.positions, ix = part.indices, ao = part.ao;
      const v = (k) => { const i = ix[k] * 3; return ao ? [p[i] - ox, p[i + 1], p[i + 2] - oz, ao[k] / 255] : [p[i] - ox, p[i + 1], p[i + 2] - oz]; };
      for (let k = 0; k < ix.length; k += 3) mb.raw(v(k), v(k + 1), v(k + 2), base, GRADE);
    }
  }

  function boxTriangles(b) {
    const s = new Rome.massing.MeshBuilder(), sh = new Shaper(s);
    sh.box((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, 'timber');
    return s.pos.slice(0, s.count * 3);
  }

  /** Prop `key` at the origin into a MeshBuilder; nothing if it is unknown or its kit is not loaded. `look`: the clothes of a person; `how`: see Shaper. */
  function draw(mb, key, look, how) {
    const kind = Rome.propKinds.get(key);
    if (kind && kind.person) Rome.propPeople.draw(mb, kind.person, look);
    else if (kind && kind.make && MAKE[key]) MAKE[key](new Shaper(mb, how), how);
    else if (kind && kind.from) {
      const parts = Rome.models.part(kind.from[0], kind.from[1]);
      if (parts) addPart(mb, parts, kind.group !== 'plants');
      if (parts && kind.fire) { // the kits have none
        const [h, , z, x] = kind.fire, s = new Shaper(mb, how);
        for (const [a, r, t] of [[0, 0.09, 0.26], [-0.11, 0.06, 0.16], [0.11, 0.06, 0.18]]) s.flame((x || 0) + a, h - 0.06, z || 0, r, t);
      }
    }
  }

  /** What stops the player at a person: narrower than the arms, so that one can pass between two who stand together. */
  function bodyBox(b) {
    const at = (v, most) => Math.max(-most, Math.min(most, v));
    return { x0: at(b.x0, 0.24), x1: at(b.x1, 0.24), y0: b.y0, y1: Math.min(b.y1, 1.8), z0: at(b.z0, 0.3), z1: at(b.z1, 0.3) };
  }

  const cache = new Map();

  /**
   * The shape of prop `key`, a person in the clothes of `look`, a lamp made as `how` says (see Shaper), made once: { geometry, tris, box: { x0, x1, y0, y1, z0, z1 }, hard (the triangles that stop
   * the player, or null) }. null if the key is unknown or its kit is not loaded.
   */
  function template(key, look, how) {
    const name = [key, look || '', how && how.dusk ? 'dusk' : '', (how && how.drop) || ''].join(' ');
    if (cache.has(name)) return cache.get(name);
    const kind = Rome.propKinds.get(key), mb = new Rome.massing.MeshBuilder();
    let out = null;
    draw(mb, key, look, how);
    if (!mb.empty) {
      const p = mb.pos.slice(0, mb.count * 3), b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
      for (let i = 0; i < p.length; i += 3) {
        b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]); b.y0 = Math.min(b.y0, p[i + 1]); b.y1 = Math.max(b.y1, p[i + 1]); b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]);
      }
      const solid = kind.solid || 'mesh';
      const geometry = mb.build(null, true).geometry; // it goes to the graphics card again when there are more copies
      out = { key, geometry, tris: p.length / 9, box: b, hard: solid === 'none' ? null : kind.person ? boxTriangles(bodyBox(b)) : solid === 'box' ? boxTriangles(b) : p };
    }
    cache.set(name, out);
    return out;
  }

  /** More shapes, from the files in world/props: { key: (shaper) => {} }. */
  function shapes(list) { Object.assign(MAKE, list); }

  Rome.propkit = { draw, template, shapes, Shaper, CHAIN };
})(window.Rome);
