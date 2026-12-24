/**
 * The people on the stage: the dancer in the mask and dress of each part, the chorus, the musicians, the announcer and the helpers.
 * A figure is one merged mesh with a bone index per vertex; a dozen matrices (`Rig`) bend it in the vertex shader, so it costs one
 * draw call whatever it does. Figures face +z, their left at +x, feet at 0, about 1.75 m tall.
 * The masks of pantomime had closed mouths, since the dancer is silent; the dresses are long and light.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const P = Rome.palette;

  // bones: name, parent, pivot [x, y, z]
  const BONES = [
    ['root', -1, [0, 0.95, 0]], ['chest', 0, [0, 1.05, 0]], ['head', 1, [0, 1.47, 0]],
    ['armR', 1, [-0.19, 1.38, 0]], ['foreR', 3, [-0.2, 1.1, 0]], ['armL', 1, [0.19, 1.38, 0]], ['foreL', 5, [0.2, 1.1, 0]],
    ['thighR', 0, [-0.1, 0.92, 0]], ['shinR', 7, [-0.1, 0.49, 0]], ['thighL', 0, [0.1, 0.92, 0]], ['shinL', 9, [0.1, 0.49, 0]], ['skirt', 0, [0, 0.98, 0]], ['cloak', 1, [0, 1.42, -0.08]],
  ];
  const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

  class Geo {
    constructor() { this.pos = []; this.nrm = []; this.col = []; this.bone = []; this._c = new THREE.Color(); }
    tri(a, b, c, colour, bone, n) {
      if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((k) => k / l); }
      this._c.set(colour);
      for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.col.push(this._c.r, this._c.g, this._c.b); this.bone.push(bone); }
    }
    quad(a, b, c, d, colour, bone) { this.tri(a, b, c, colour, bone); this.tri(a, c, d, colour, bone); }
    /** A tapering limb from p to q with n sides; `flat` squeezes it along z, `cap` closes both ends. */
    limb(p, q, r0, r1, colour, bone, n = 7, flat = 1, cap = true) {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, w = d.map((k) => k / l);
      const up = Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      let u = [up[1] * w[2] - up[2] * w[1], up[2] * w[0] - up[0] * w[2], up[0] * w[1] - up[1] * w[0]]; const ul = Math.hypot(...u); u = u.map((k) => k / ul);
      const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      const at = (c, r, k) => { const a = (k / n) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * flat; return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y]; };
      for (let k = 0; k < n; k++) {
        this.quad(at(p, r0, k), at(p, r0, k + 1), at(q, r1, k + 1), at(q, r1, k), colour, bone);
        if (cap && r1 > 0.001) this.tri(q, at(q, r1, k), at(q, r1, k + 1), colour, bone);
        if (cap && r0 > 0.001) this.tri(p, at(p, r0, k + 1), at(p, r0, k), colour, bone);
      }
    }
    /** A ball, squeezed by [sx, sy, sz]. */
    ball(c, r, colour, bone, s = [1, 1, 1], n = 8, rows = 5) {
      const at = (i, k) => { const t = (i / rows) * Math.PI, a = (k / n) * Math.PI * 2; return [c[0] + Math.sin(t) * Math.cos(a) * r * s[0], c[1] + Math.cos(t) * r * s[1], c[2] + Math.sin(t) * Math.sin(a) * r * s[2]]; };
      for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) {
        if (i) this.tri(at(i, k), at(i, k + 1), at(i + 1, k), colour, bone);
        if (i < rows - 1) this.tri(at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), colour, bone);
      }
    }
    box(c, s, colour, bone, rx = 0) {
      const cr = Math.cos(rx), sr = Math.sin(rx), P8 = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const Y = (y * s[1]) / 2, Z = (z * s[2]) / 2; P8.push([c[0] + (x * s[0]) / 2, c[1] + Y * cr - Z * sr, c[2] + Y * sr + Z * cr]); }
      for (const [a, b, d, e] of [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]]) this.quad(P8[a], P8[b], P8[d], P8[e], colour, bone);
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      for (const [name, list, k] of [['position', this.pos, 3], ['normal', this.nrm, 3], ['color', this.col, 3], ['aBone', this.bone, 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), k));
      return g;
    }
  }

  // ------------------------------------------------------------------ dress and masks
  /** Body in a long dress to the ankles (or to the knee), belt and sleeves. */
  function body(g, o) {
    const skin = o.skin || P.skinMid, dress = o.dress, trim = o.trim || dress, long = o.long !== false, hem = long ? 0.1 : 0.5;
    for (const [s, th, sh] of [[-1, B.thighR, B.shinR], [1, B.thighL, B.shinL]]) {
      g.limb([s * 0.1, 0.94, 0], [s * 0.1, 0.48, 0.01], 0.085, 0.06, o.hose || skin, th);
      g.limb([s * 0.1, 0.5, 0.01], [s * 0.1, 0.08, 0], 0.058, 0.04, o.hose || skin, sh);
      g.box([s * 0.1, 0.045, 0.05], [0.085, 0.08, 0.24], o.shoe || P.woolBrown, sh);
    }
    // the skirt in folds, which swings from the hips
    const n = 14, R0 = 0.17, R1 = long ? 0.36 : 0.29;
    const at = (k, y, r) => { const a = (k / n) * Math.PI * 2, f = 1 + (k % 2 ? 0.1 : -0.06) * (y < 0.6 ? 1 : 0.3); return [Math.cos(a) * r * f, y, Math.sin(a) * r * f * 0.86]; };
    for (let k = 0; k < n; k++) {
      const m = (0.98 + hem) / 2, rm = (R0 + R1) / 2 + 0.01;
      g.quad(at(k, m, rm), at(k, 0.99, R0), at(k + 1, 0.99, R0), at(k + 1, m, rm), dress, B.skirt);
      g.quad(at(k, hem + 0.07, R1), at(k, m, rm), at(k + 1, m, rm), at(k + 1, hem + 0.07, R1), k % 2 ? dress : o.fold || dress, B.skirt);
      g.quad(at(k, hem, R1 * 1.02), at(k, hem + 0.07, R1), at(k + 1, hem + 0.07, R1), at(k + 1, hem, R1 * 1.02), trim, B.skirt);
      g.tri(at(k + 1, hem, R1 * 1.02), at(k, hem, R1 * 1.02), [0, hem + 0.12, 0], P.shadow, B.skirt);
    }
    g.limb([0, 0.93, 0], [0, 1.12, 0], 0.175, 0.15, dress, B.root, 9, 0.78);
    g.limb([0, 1.03, 0], [0, 1.09, 0], 0.17, 0.165, o.belt || trim, B.root, 9, 0.8);
    g.limb([0, 1.08, 0], [0, 1.38, 0], 0.15, 0.2, dress, B.chest, 9, 0.68);
    g.limb([0, 1.37, 0], [0, 1.46, 0.005], 0.2, 0.07, dress, B.chest, 9, 0.68);
    g.limb([0, 1.42, 0.005], [0, 1.53, 0.01], 0.052, 0.048, skin, B.chest, 7);
    if (trim !== dress) for (const s of [-1, 1]) g.box([s * 0.07, 1.24, 0.128], [0.035, 0.28, 0.02], trim, B.chest, -0.1);
    for (const [s, a, f] of [[-1, B.armR, B.foreR], [1, B.armL, B.foreL]]) {
      const sleeve = o.sleeve === 'long';
      g.ball([s * 0.195, 1.38, 0], 0.075, dress, a, [1, 1, 0.95], 7, 4);
      g.limb([s * 0.195, 1.4, 0], [s * 0.2, 1.09, 0], 0.07, 0.048, sleeve ? dress : skin, a);
      g.limb([s * 0.195, 1.41, 0], [s * 0.2, 1.22, 0], 0.085, 0.095, dress, a, 7, 1, false);
      g.limb([s * 0.2, 1.11, 0], [s * 0.2, 0.85, 0.01], 0.047, 0.034, sleeve ? dress : skin, f);
      g.box([s * 0.2, 0.79, 0.015], [0.04, 0.13, 0.075], skin, f);
      if (sleeve) g.limb([s * 0.2, 0.9, 0.01], [s * 0.2, 0.85, 0.01], 0.05, 0.05, trim, f);
      if (o.scarf) { g.quad([s * 0.2, 0.8, 0], [s * 0.2, 0.8, 0.16], [s * 0.2, 0.25, 0.2], [s * 0.2, 0.25, -0.02], o.scarf, f); g.quad([s * 0.2, 0.25, -0.02], [s * 0.2, 0.25, 0.2], [s * 0.2, 0.8, 0.16], [s * 0.2, 0.8, 0], o.scarf, f); }
    }
    if (o.cloak) {
      const m = 6, w = (k) => (k / m - 0.5) * 2, pt = (k, y, spread, z) => [w(k) * spread, y, z - (k % 2 ? 0.03 : 0) - 0.05 * (1 - w(k) * w(k))];
      for (let k = 0; k < m; k++) for (const q of [[pt(k, 1.44, 0.19, -0.09), pt(k + 1, 1.44, 0.19, -0.09), pt(k + 1, 0.3, 0.34, -0.3), pt(k, 0.3, 0.34, -0.3)]]) { g.quad(q[0], q[1], q[2], q[3], o.cloak, B.cloak); g.quad(q[3], q[2], q[1], q[0], o.cloakIn || o.cloak, B.cloak); }
    }
  }

  /** The head of a singer or a player. */
  function plainHead(g, o) {
    const skin = o.skin || P.skinMid;
    g.ball([0, 1.62, 0.01], 0.105, skin, B.head, [0.88, 1.18, 1], 8, 6);
    g.box([0, 1.61, 0.12], [0.03, 0.045, 0.035], skin, B.head);
    g.ball([0, 1.665, -0.02], 0.112, o.hair || P.hairDark, B.head, [0.92, 0.95, 1.02], 8, 5);
    for (const s of [-1, 1]) g.box([s * 0.037, 1.645, 0.108], [0.026, 0.014, 0.012], P.hairDark, B.head);
    if (o.wreath) for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; g.box([Math.cos(a) * 0.108, 1.7, Math.sin(a) * 0.115 - 0.01], [0.05, 0.035, 0.05], o.wreath, B.head); }
    if (o.beard) g.ball([0, 1.545, 0.06], 0.07, o.beard, B.head, [0.9, 1.1, 0.8], 7, 4);
  }

  /** A mask of the dance: a whole head a little over life size, large dark eyes, the mouth closed. */
  function mask(g, o) {
    const face = o.face || P.skinLight, hair = o.hair, m = B.head;
    g.ball([0, 1.625, 0.02], 0.125, face, m, [0.88, 1.2, 1], 10, 7);
    g.box([0, 1.615, 0.15], [0.03, 0.07, 0.045], face, m);
    for (const s of [-1, 1]) {
      g.box([s * 0.046, 1.65, 0.131], [0.046, 0.026, 0.022], P.marble, m); g.box([s * 0.046, 1.65, 0.143], [0.022, 0.024, 0.008], P.painted_black, m);
      g.box([s * 0.047, 1.683 + (o.brow || 0) * 0.006, 0.132], [0.058, 0.012, 0.024], hair, m);
      if (o.cheek) g.box([s * 0.062, 1.6, 0.122], [0.03, 0.022, 0.012], o.cheek, m);
    }
    g.box([0, 1.553, 0.134], [0.05, 0.014, 0.02], o.lips || P.woolRed, m);
    g.ball([0, 1.67, -0.022], 0.138, hair, m, [0.95, 1.0, 0.98], 10, 6);
    g.limb([0, 1.5, -0.02], [0, 1.43, -0.01], 0.09, 0.075, hair, m, 8);
    if (o.locks) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.limb([s * (0.112 - i * 0.012), 1.66 - i * 0.02, 0.055 - i * 0.055], [s * (0.13 + i * 0.01), 1.36 - i * 0.03, 0.05 - i * 0.07], 0.03, 0.015, hair, m, 5);
    if (o.beard) { g.ball([0, 1.52, 0.085], 0.078, o.beard, m, [1.0, 1.35, 0.8], 8, 5); g.box([0, 1.572, 0.142], [0.09, 0.02, 0.02], o.beard, m); }
    if (o.crown === 'diadem') { for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; g.box([Math.cos(a) * 0.13, 1.755 + 0.02 * Math.sin(a), Math.sin(a) * 0.13 - 0.01], [0.055, 0.06 + 0.04 * Math.sin(a), 0.03], P.bronze_gilt, m); } }
    if (o.crown === 'rays') { for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); g.limb([c * 0.12, 1.75, s * 0.12 - 0.01], [c * 0.27, 1.9, s * 0.2 - 0.01], 0.022, 0.002, P.bronze_gilt, m, 4); } g.limb([0, 1.735, -0.01], [0, 1.775, -0.01], 0.142, 0.138, P.bronze_gilt, m, 12); }
    if (o.crown === 'helmet') {
      g.ball([0, 1.71, -0.012], 0.152, P.armourBronze || P.bronze, m, [0.98, 0.95, 1.05], 10, 6);
      for (const s of [-1, 1]) g.box([s * 0.113, 1.6, 0.06], [0.02, 0.13, 0.08], P.armourBronze || P.bronze, m);
      for (let k = 0; k < 9; k++) { const a = 0.35 + (k / 8) * 2.5; g.box([0, 1.72 + Math.sin(a) * 0.19, 0.01 + Math.cos(a) * 0.2], [0.03, 0.1, 0.085], P.woolRed, m, -(a - Math.PI / 2)); }
    }
    if (o.crown === 'pilos') { g.limb([0, 1.72, -0.012], [0, 1.9, -0.03], 0.148, 0.02, P.woolBlue, m, 10); g.limb([0, 1.7, -0.012], [0, 1.735, -0.012], 0.155, 0.152, P.woolBlue, m, 10); }
    if (o.crown === 'ivy' || o.crown === 'laurel') for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; g.box([Math.cos(a) * 0.138, 1.735 + (k % 2) * 0.02, Math.sin(a) * 0.145 - 0.012], [0.055, 0.045, 0.055], k % 5 === 2 && o.crown === 'ivy' ? P.woolPurple : P.foliage_laurel, m); }
    if (o.crown === 'petasos') { g.limb([0, 1.755, 0], [0, 1.77, 0], 0.25, 0.25, P.woolTan, m, 14); g.limb([0, 1.77, 0], [0, 1.86, 0], 0.12, 0.09, P.woolTan, m, 10); }
    if (o.crown === 'fillet') g.limb([0, 1.735, -0.012], [0, 1.77, -0.012], 0.145, 0.143, P.bronze_gilt, m, 12);
    if (o.wild) for (let k = 0; k < 11; k++) { const a = -0.3 + (k / 10) * (Math.PI + 0.6) + Math.PI; g.limb([Math.cos(a) * 0.1, 1.7, Math.sin(a) * 0.1], [Math.cos(a) * 0.24, 1.5 + (k % 3) * 0.13, Math.sin(a) * 0.24], 0.035, 0.008, hair, m, 5); }
  }

  /** What a part carries, in the right hand. Grips at (-0.2, 0.79). */
  function held(g, what) {
    const f = B.foreR, x = -0.2, y = 0.79, z = 0.03;
    if (what === 'spear') { g.limb([x, y, z - 0.75], [x, y, z + 0.95], 0.016, 0.016, P.timber, f, 5); g.limb([x, y, z + 0.94], [x, y, z + 1.2], 0.04, 0.001, P.bronze_gilt, f, 4, 0.4); }
    if (what === 'hammer') { g.limb([x, y, z - 0.08], [x, y, z + 0.36], 0.016, 0.014, P.timber, f, 5); g.box([x, y, z + 0.36], [0.09, 0.2, 0.09], P.armourIron || P.basalt_dark, f); }
    if (what === 'thyrsus') { g.limb([x, y, z - 0.7], [x, y, z + 0.85], 0.015, 0.015, P.foliage_shrub, f, 5); g.ball([x, y, z + 0.95], 0.075, P.woolRust, f, [1, 1, 1.5], 7, 5); }
    if (what === 'staff') { g.limb([x, y, z - 0.45], [x, y, z + 0.8], 0.018, 0.014, P.timber, f, 5); }
    if (what === 'sceptre') { g.limb([x, y, z - 0.6], [x, y, z + 0.75], 0.016, 0.016, P.marble, f, 6); g.ball([x, y, z + 0.8], 0.05, P.bronze_gilt, f, [1, 1, 1], 6, 4); }
    if (what === 'head') { g.ball([x, y - 0.16, z], 0.115, P.skinLight, f, [0.88, 1.15, 1], 8, 5); g.ball([x, y - 0.1, z - 0.03], 0.125, P.woolOchre, f, [0.95, 0.95, 1], 8, 5); g.box([x, y - 0.21, z + 0.11], [0.05, 0.016, 0.02], P.woolRed, f); }
    if (what === 'orb') g.ball([x, y - 0.09, z], 0.075, P.bronze_gilt, f, [1, 1, 1], 8, 6);
  }

  const gold = P.bronze_gilt;
  /** The dancer's parts. */
  const LOOKS = {
    venus: { dress: { dress: P.woolRose, fold: P.woolWhite, trim: gold, scarf: P.woolWhite, cloak: P.woolSky, sleeve: 'long' }, mask: { face: P.skinLight, hair: P.hairFair, crown: 'diadem', locks: true, cheek: P.woolRose, brow: 1 } },
    mars: { dress: { dress: P.legionRed || P.woolRed, fold: P.woolRust, trim: gold, belt: P.bronze, cloak: P.legionRed || P.woolRed, long: false, sleeve: 'long' }, mask: { face: P.skinMid, hair: P.hairDark, crown: 'helmet', brow: -1 }, held: 'spear' },
    sol: { dress: { dress: P.woolYellow, fold: P.woolOchre, trim: gold, cloak: P.woolWhite, sleeve: 'long' }, mask: { face: P.marble_giallo, hair: P.hairFair, crown: 'rays', locks: true }, held: 'orb' },
    vulcan: { dress: { dress: P.woolBrown, fold: P.woolDark, trim: P.woolRust, long: false }, mask: { face: P.skinMid, hair: P.hairDark, crown: 'pilos', beard: P.hairDark, brow: -1 }, held: 'hammer' },
    bacchus: { dress: { dress: P.woolPurple, fold: P.woolYellow, trim: gold, cloak: P.woolOchre, sleeve: 'long' }, mask: { face: P.skinLight, hair: P.hairFair, crown: 'ivy', locks: true, cheek: P.woolRose }, held: 'thyrsus' },
    cadmus: { dress: { dress: P.woolWhite, fold: P.woolUndyed, trim: P.woolPurple, cloak: P.woolGrey, sleeve: 'long' }, mask: { face: P.skinMid, hair: P.hairGrey, crown: 'ivy', beard: P.woolWhite, brow: 1 }, held: 'staff' },
    pentheus: { dress: { dress: P.woolBlue, fold: P.tunicBlue, trim: gold, cloak: P.woolPurple, sleeve: 'long' }, mask: { face: P.skinLight, hair: P.woolOchre, crown: 'fillet', brow: -1 }, held: 'sceptre' },
    nuntius: { dress: { dress: P.woolGreen, fold: P.woolTan, trim: P.woolBrown, long: false, cloak: P.woolTan }, mask: { face: P.skinMid, hair: P.hairBrown, crown: 'petasos', brow: 1 }, held: 'staff' },
    agave: { dress: { dress: P.woolRust, fold: P.woolDark, trim: gold, scarf: P.woolOchre, sleeve: 'long' }, mask: { face: P.skinLight, hair: P.hairDark, wild: true, brow: 1, cheek: P.woolRed }, held: 'head' },
  };
  function dancer(look) { const L = LOOKS[look], g = new Geo(); body(g, L.dress); mask(g, L.mask); if (L.held) held(g, L.held); return g.geometry(); }

  /** The others on the stage: singer, piper, lyre, drum, cymbals, clapper, herald, helper. */
  function player(kind, i) {
    const g = new Geo(), hairs = [P.hairDark, P.hairBrown, P.hairDark, P.hairFair, P.hairGrey, P.hairRed], skins = [P.skinMid, P.skinLight, P.skinDark, P.skinMid];
    const o = { singer: { dress: P.woolWhite, fold: P.woolUndyed, trim: P.woolPurple }, piper: { dress: P.woolYellow, fold: P.woolOchre, trim: P.woolPurple, sleeve: 'long' }, lyre: { dress: P.woolTeal, fold: P.woolBlue, trim: gold, sleeve: 'long', cloak: P.woolPurple }, drum: { dress: P.woolRed, fold: P.woolRust, trim: gold }, cymbals: { dress: P.woolGreen, trim: gold },
      clapper: { dress: P.woolSky, fold: P.woolBlue, trim: gold, sleeve: 'long' }, herald: { dress: P.woolWhite, trim: P.woolRed, cloak: P.woolRed }, helper: { dress: P.woolTan, trim: P.woolBrown, long: false } }[kind];
    body(g, Object.assign({ skin: skins[i % 4] }, o));
    plainHead(g, { skin: skins[i % 4], hair: hairs[(i * 5) % 6], wreath: kind === 'singer' || kind === 'piper' || kind === 'lyre' ? P.foliage_laurel : 0, beard: i % 3 === 2 ? hairs[(i * 5) % 6] : 0 });
    const R = B.foreR, L = B.foreL;
    if (kind === 'piper') { for (const s of [-1, 1]) g.limb([s * 0.015, 1.555, 0.13], [s * 0.1, 1.36, 0.6], 0.012, 0.02, s < 0 ? P.woolOchre : P.timber, B.head, 6); g.limb([0, 1.57, 0.1], [0, 1.57, 0.13], 0.09, 0.09, P.leatherDark || P.woolBrown, B.head, 8, 0.25); }
    if (kind === 'lyre') { const m = B.chest; g.box([0.26, 1.06, 0.16], [0.3, 0.22, 0.07], P.timber, m); for (const s of [0.13, 0.4]) g.limb([s, 1.14, 0.16], [s + (s < 0.2 ? -0.04 : 0.04), 1.56, 0.16], 0.022, 0.016, gold, m, 5); g.box([0.265, 1.55, 0.16], [0.4, 0.03, 0.03], gold, m); for (let k = 0; k < 7; k++) g.box([0.17 + k * 0.032, 1.33, 0.2], [0.005, 0.44, 0.005], P.marble, m); }
    if (kind === 'drum') { g.limb([0.2, 0.79, 0.0], [0.2, 0.79, 0.07], 0.24, 0.24, P.woolOchre, L, 14); g.limb([0.2, 0.79, 0.07], [0.2, 0.79, 0.078], 0.225, 0.225, P.woolWhite, L, 14); }
    if (kind === 'cymbals') for (const [s, f] of [[-1, R], [1, L]]) g.limb([s * 0.2, 0.76, 0.02], [s * 0.17, 0.76, 0.02], 0.1, 0.03, gold, f, 10);
    if (kind === 'clapper') { g.box([-0.1, 0.02, 0.09], [0.12, 0.035, 0.36], P.timber, B.shinR); g.box([-0.1, -0.02, 0.09], [0.13, 0.03, 0.38], P.wood_weathered, B.shinR); }
    if (kind === 'herald') g.limb([-0.2, 0.79, -0.5], [-0.2, 0.79, 0.9], 0.018, 0.018, gold, R, 6);
    return g.geometry();
  }

  /** Things on the stage. Origin on the boards. */
  function prop(kind) {
    const g = new Geo();
    if (kind === 'couch') { g.box([0, 0.34, 0], [2.1, 0.12, 0.85], P.timber, 0); g.box([0, 0.48, 0], [2.0, 0.17, 0.8], P.woolPurple, 0); g.limb([-0.8, 0.66, -0.36], [-0.8, 0.66, 0.36], 0.13, 0.13, gold, 0, 9); for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) g.limb([x, 0, z], [x, 0.34, z], 0.04, 0.06, gold, 0, 6); g.quad([-0.5, 0.575, 0.41], [0.9, 0.575, 0.41], [0.9, 0.08, 0.45], [-0.5, 0.08, 0.45], P.woolRose, 0); }
    if (kind === 'anvil') { g.limb([0, 0, 0], [0, 0.5, 0], 0.3, 0.26, P.timber, 0, 9); g.box([0, 0.6, 0], [0.5, 0.2, 0.24], P.armourIron || P.basalt_dark, 0); g.limb([0.25, 0.64, 0], [0.5, 0.66, 0], 0.08, 0.01, P.armourIron || P.basalt_dark, 0, 6); g.box([-0.02, 0.715, 0], [0.24, 0.03, 0.08], P.lampGlow, 0); }
    if (kind === 'altar') { g.box([0, 0.1, 0], [0.9, 0.2, 0.9], P.marble, 0); g.limb([0, 0.18, 0], [0, 0.95, 0], 0.34, 0.31, P.marble, 0, 12); g.limb([0, 0.93, 0], [0, 1.06, 0], 0.42, 0.42, P.marble, 0, 12); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.box([Math.cos(a) * 0.36, 0.74, Math.sin(a) * 0.36], [0.13, 0.09, 0.13], P.foliage_laurel, 0); } for (const [x, z, h] of [[0, 0, 0.3], [0.08, 0.05, 0.2], [-0.09, 0.02, 0.22], [0, -0.09, 0.18]]) g.limb([x, 1.05, z], [x * 1.3, 1.05 + h, z], 0.07, 0.004, P.lampGlow, 0, 5); }
    if (kind === 'spear') { g.limb([0, 0.03, -0.9], [0, 0.03, 0.8], 0.018, 0.018, P.timber, 0, 5); g.limb([0.45, 0.06, 0.2], [0.45, 0.12, 0.2], 0.42, 0.34, gold, 0, 14); g.ball([0.45, 0.12, 0.2], 0.12, P.bronze, 0, [1, 0.6, 1], 8, 4); }
    if (kind === 'net') { const n = 9, w = 3.4, at = (i, k) => { const x = (i / n - 0.5) * w, z = (k / n - 0.5) * w * 0.8, r = Math.hypot(x, z / 0.8); return [x, 1.5 - 0.5 * r * r + 0.06 * Math.sin(i * 3 + k * 5), z]; }; for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) { if (i < n) g.limb(at(i, k), at(i + 1, k), 0.012, 0.012, gold, 0, 3, 1, false); if (k < n) g.limb(at(i, k), at(i, k + 1), 0.012, 0.012, gold, 0, 3, 1, false); } }
    if (kind === 'masks') { g.box([0, 0.42, 0], [1.9, 0.06, 0.5], P.timber, 0); for (const x of [-0.85, 0.85]) g.box([x, 0.2, 0], [0.07, 0.4, 0.42], P.timber, 0); g.quad([-0.95, 0.46, 0.26], [0.95, 0.46, 0.26], [0.95, 0.12, 0.27], [-0.95, 0.12, 0.27], P.woolPurple, 0); }
    if (kind === 'mask') { /* placed by the stage from maskOf */ }
    return g.geometry();
  }
  /** A mask by itself, for the table: its middle at the origin, facing +z. */
  function maskOf(look) { const g = new Geo(); mask(g, LOOKS[look].mask); const o = g.geometry(); o.translate(0, -1.62, 0); return o; }

  // ------------------------------------------------------------------ the rig
  /** The bones of one figure: `set` takes a pose, `u` is the uniform the shader reads. */
  class Rig {
    constructor() {
      this.mats = BONES.map(() => new THREE.Matrix4()); this.u = { uBones: { value: this.mats } };
      this._e = new THREE.Euler(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._one = new THREE.Vector3(1, 1, 1); this._v = new THREE.Vector3();
    }
    /** pose: { y (hips lower), x, root: [rx, ry, rz], chest, head, armR, foreR, ... }; missing ones are straight. */
    set(pose) {
      BONES.forEach(([name, parent, piv], i) => {
        const r = pose[name], m = this.mats[i];
        this._e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, name.startsWith('arm') ? 'ZXY' : 'YXZ');
        m.makeRotationFromEuler(this._e);
        const e = m.elements, [x, y, z] = piv; // T(p) R T(-p)
        e[12] = x - (e[0] * x + e[4] * y + e[8] * z) + (i ? 0 : pose.x || 0); e[13] = y - (e[1] * x + e[5] * y + e[9] * z) - (i ? 0 : pose.y || 0); e[14] = z - (e[2] * x + e[6] * y + e[10] * z);
        if (parent >= 0) m.premultiply(this.mats[parent]);
      });
    }
  }
  const BONE_HEAD = `#include <common>\nattribute float aBone; uniform mat4 uBones[${BONES.length}];`;
  function bend(sh, u) {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', BONE_HEAD)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(uBones[int(aBone + 0.5)]) * vec3(normal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = (uBones[int(aBone + 0.5)] * vec4(position, 1.0)).xyz;');
  }
  function material(rig) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => 'rome-theatre-figure'; m.onBeforeCompile = (sh) => bend(sh, rig.u); return m;
  }
  /** So that the shadow dances with the figure. */
  function shadowMaterial(rig) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.customProgramCacheKey = () => 'rome-theatre-shadow'; m.onBeforeCompile = (sh) => bend(sh, rig.u); return m;
  }

  // ------------------------------------------------------------------ poses
  // Arms: [forward (-) , turn, out sideways (+ for the left arm, - for the right)]. `k` is how far the pose is struck, 0 to 1.
  const POSES = {
    rest: { armR: [-0.35, 0, -0.35], foreR: [-0.55, 0, 0], armL: [-0.35, 0, 0.35], foreL: [-0.55, 0, 0] },
    up: { armR: [0, 0, -2.75], foreR: [0, 0, -0.25], armL: [0, 0, 2.75], foreL: [0, 0, 0.25], chest: [-0.16, 0, 0], head: [-0.4, 0, 0], thighL: [0.32, 0, 0], shinL: [0.35, 0, 0], thighR: [-0.12, 0, 0], y: -0.04 },
    // to the figure's own left, and mirrored
    left: { armL: [0, 0, 1.75], foreL: [0, 0, 0.3], armR: [-1.15, 0, 0.45], foreR: [-0.9, 0, 0], chest: [0.05, 0.35, -0.22], head: [0, 0.75, 0], thighL: [-0.25, 0, 0.55], shinL: [0.35, 0, -0.35], thighR: [0.1, 0, -0.32], shinR: [0.05, 0, 0.1], x: 0.12, y: 0.11 },
    down: { armR: [-1.0, 0, -0.75], foreR: [-0.35, 0, 0], armL: [-1.0, 0, 0.75], foreL: [-0.35, 0, 0], chest: [0.62, 0, 0], head: [0.35, 0, 0], thighL: [-1.25, 0, 0.12], shinL: [1.45, 0, 0], thighR: [0.12, 0, -0.1], shinR: [1.35, 0, 0], y: 0.36 },
    turn: { armR: [0, 0, -1.5], foreR: [0, 0, -0.2], armL: [0, 0, 1.95], foreL: [0, 0, 0.35], chest: [-0.05, 0, 0.1], head: [-0.12, 0, 0], thighL: [-0.4, 0, 0.1], shinL: [0.9, 0, 0], y: -0.03 },
    back: { armR: [0.25, 0, -0.3], armL: [0.25, 0, 0.3], head: [0.25, 0, 0] },
    mask: { armR: [-2.25, 0, 0.1], foreR: [-1.35, 0, 0], armL: [-2.25, 0, -0.1], foreL: [-1.35, 0, 0], head: [0.15, 0, 0] },
    bow: { armR: [0.25, 0, -0.5], armL: [0.25, 0, 0.5], chest: [0.95, 0, 0], head: [0.3, 0, 0], y: 0.02 },
    kiss: { armR: [-1.5, 0, -0.5], foreR: [-0.6, 0, 0], armL: [0, 0, 1.4], foreL: [0, 0, 0.3], head: [-0.2, 0.2, 0], chest: [-0.05, 0, 0] },
  };
  const mirror = (p) => {
    const o = {}, swap = { armL: 'armR', armR: 'armL', foreL: 'foreR', foreR: 'foreL', thighL: 'thighR', thighR: 'thighL', shinL: 'shinR', shinR: 'shinL' };
    for (const [k, v] of Object.entries(p)) o[swap[k] || k] = Array.isArray(v) ? [v[0], -v[1], -v[2]] : k === 'x' ? -v : v;
    return o;
  };
  POSES.right = mirror(POSES.left);
  const PARTS = BONES.map((b) => b[0]);
  /** a moved towards b by k, into `out`. */
  function mix(a, b, k, out) {
    for (const n of PARTS) {
      const p = a[n], q = b[n], o = out[n] || (out[n] = [0, 0, 0]);
      for (let i = 0; i < 3; i++) { const u = p ? p[i] : 0; o[i] = u + ((q ? q[i] : 0) - u) * k; }
    }
    out.x = (a.x || 0) + ((b.x || 0) - (a.x || 0)) * k; out.y = (a.y || 0) + ((b.y || 0) - (a.y || 0)) * k;
    return out;
  }

  C.fig = { BONES, B, Geo, Rig, POSES, mix, dancer, player, prop, maskOf, material, shadowMaterial, LOOKS };
})(window.Rome);
