/**
 * Parts builders for the arena's people and animals: gladiators, hunters, the referee, beasts, and the first-person view
 * model. Each figure is ONE merged mesh of boxes (design 3.2). Figures face +z with +x on their left, origin on the ground.
 * Animation is in the vertex shader from a few uniforms: aAnim = (kind, pivotY, pivotZ, sign) with kind 1 a leg (swings
 * with the stride), 2 the weapon arm and what it holds, 3 the shield arm, 5 the shield plate (moves with
 * the guard, up or down to its line), 6 the folded net on the shield arm (gone once it is thrown).
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const P = Rome.palette;

  class Geo {
    constructor() { this.pos = []; this.nrm = []; this.col = []; this.anim = []; this.noBottom = false; this.shade = false; }
    _v(p, n, c, a) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.col.push(c.r, c.g, c.b); this.anim.push(a[0], a[1], a[2], a[3]); }
    /** A box centred (cx, cy, cz), size (sx, sy, sz), turned `rx` about its x axis then `ry` about y; a = [kind, pivotY, pivotZ, sign]. */
    box(cx, cy, cz, sx, sy, sz, colour, rx, a, ry) {
      const c = new THREE.Color(colour), an = a || [0, 0, 0, 0];
      const cx1 = Math.cos(rx || 0), sx1 = Math.sin(rx || 0), cy1 = Math.cos(ry || 0), sy1 = Math.sin(ry || 0);
      const rot = (v) => { const y = v[1] * cx1 - v[2] * sx1, z = v[1] * sx1 + v[2] * cx1; return [v[0] * cy1 + z * sy1, y, -v[0] * sy1 + z * cy1]; };
      const F = [
        [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
        [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
        [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
      ];
      for (const [n, q] of F) {
        if (this.noBottom && n[1] === -1) continue;
        const nn = rot(n);
        // a baked light for small crowd figures: top, front, sides, back
        const cc = this.shade ? c.clone().multiplyScalar(n[1] > 0 ? 1 : n[2] > 0 ? 0.86 : n[2] < 0 ? 0.66 : n[1] < 0 ? 0.55 : 0.76) : c;
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const v = rot([q[k][0] * sx / 2, q[k][1] * sy / 2, q[k][2] * sz / 2]);
          this._v([cx + v[0], cy + v[1], cz + v[2]], nn, cc, an);
        }
      }
    }
    /** A prism along z (a round shield seen from the front, a drum): radius r, depth d, n sides, centre (cx, cy, cz). */
    disc(cx, cy, cz, r, d, colour, n, a) {
      const c = new THREE.Color(colour), an = a || [0, 0, 0, 0];
      const ring = (z) => { const o = []; for (let k = 0; k < n; k++) { const q = (k / n) * Math.PI * 2; o.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r, z]); } return o; };
      const A = ring(cz - d / 2), B = ring(cz + d / 2);
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, q = ((k + 0.5) / n) * Math.PI * 2, nr = [Math.cos(q), Math.sin(q), 0];
        this._v(A[k], nr, c, an); this._v(A[j], nr, c, an); this._v(B[j], nr, c, an);
        this._v(A[k], nr, c, an); this._v(B[j], nr, c, an); this._v(B[k], nr, c, an);
        this._v([cx, cy, cz - d / 2], [0, 0, -1], c, an); this._v(A[j], [0, 0, -1], c, an); this._v(A[k], [0, 0, -1], c, an);
        this._v([cx, cy, cz + d / 2], [0, 0, 1], c, an); this._v(B[k], [0, 0, 1], c, an); this._v(B[j], [0, 0, 1], c, an);
      }
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
      g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(this.anim), 4));
      return g;
    }
  }
  const R_ARM = [2, 1.4, 0, 1], L_ARM = [3, 1.4, 0, 1], PLATE = [5, 0, 0, 1], NET = (y) => [6, y, 0, 1];
  const legA = (y, z, s) => [1, y, z, s];

  /** The man: arms and weapon on the right (x -0.3), shield on the left (x +0.3). `o` = { type, tunic, skin } */
  function buildFighter(typeKey, o) {
    const g = new Geo(), T = C.rules.types[typeKey], skin = o.skin || P.skinMid, tunic = P[o.tunic] || P.woolRed;
    const arm = P[T.skin] || P.armourIron, metal = P.armourIron, bronze = P.armourBronze, leather = P.leatherDark;
    const net = typeKey === 'retiarius', bare = typeKey === 'retiarius' || typeKey === 'venator';
    // legs, with greaves where the type has them
    const greaveL = { murmillo: [0], thraex: [0, 1], secutor: [0], hoplomachus: [0, 1], retiarius: [], venator: [] }[typeKey] || [];
    for (const [i, sx] of [[0, 0.13], [1, -0.13]]) {
      g.box(sx, 0.45, 0, 0.17, 0.9, 0.2, skin, 0, legA(0.92, 0, i ? 1 : -1));
      if (greaveL.includes(i)) g.box(sx, 0.34, 0.02, 0.2, 0.5, 0.23, bronze, 0, legA(0.92, 0, i ? 1 : -1));
      g.box(sx, 0.04, 0.06, 0.18, 0.08, 0.3, leather, 0, legA(0.92, 0, i ? 1 : -1));
    }
    g.box(0, 1.0, 0, 0.42, 0.18, 0.26, tunic);                                    // subligaculum / belt
    g.box(0, 1.0, 0, 0.44, 0.1, 0.28, leather);
    g.box(0, 1.28, 0, 0.44, 0.48, 0.26, bare ? skin : (typeKey === 'venator' ? tunic : skin));      // chest
    if (typeKey === 'venator') g.box(0, 1.2, 0.0, 0.46, 0.5, 0.28, tunic);
    // head
    g.box(0, 1.6, 0, 0.2, 0.22, 0.22, skin);
    if (!bare || typeKey === 'retiarius') { if (typeKey === 'retiarius') g.box(0, 1.72, -0.02, 0.22, 0.07, 0.24, P.hairDark || 0x2b2118); }
    if (typeKey === 'murmillo') { g.box(0, 1.66, 0, 0.27, 0.3, 0.28, bronze); g.box(0, 1.86, 0, 0.05, 0.2, 0.34, o.crest ? P[o.crest] : bronze); g.box(0, 1.58, 0.15, 0.3, 0.05, 0.1, bronze); }
    if (typeKey === 'thraex') { g.box(0, 1.66, 0, 0.27, 0.3, 0.28, metal); g.box(0, 1.6, 0.15, 0.24, 0.2, 0.04, metal); g.box(0, 1.88, -0.02, 0.05, 0.24, 0.3, P.tunicRed); }
    if (typeKey === 'secutor') { g.box(0, 1.66, 0, 0.27, 0.3, 0.29, metal); g.box(0, 1.8, 0, 0.1, 0.1, 0.3, metal); g.box(0.07, 1.64, 0.15, 0.04, 0.04, 0.04, 0x111111); g.box(-0.07, 1.64, 0.15, 0.04, 0.04, 0.04, 0x111111); }
    if (typeKey === 'hoplomachus') { g.box(0, 1.66, 0, 0.27, 0.3, 0.28, bronze); g.box(0, 1.9, 0, 0.04, 0.24, 0.36, P.woolBlue); }
    if (typeKey === 'venator') { g.box(0, 1.76, -0.02, 0.22, 0.07, 0.24, P.hairDark || 0x2b2118); }
    // armour on the sword arm (manica) and the shoulder guard of the retiarius
    const armS = -0.3;
    g.box(armS, 1.0, 0, 0.12, 0.5, 0.14, typeKey === 'retiarius' ? skin : skin, 0, R_ARM);
    if (typeKey !== 'venator') g.box(armS, 1.22, 0, 0.15, 0.36, 0.17, arm, 0, R_ARM);
    // the weapon, in line with the arm so that raising the arm raises the blade
    const wp = o.weapon || T.weapon;
    if (wp === 'gladius') { g.box(armS, 0.5, 0, 0.05, 0.64, 0.025, metal, 0, R_ARM); g.box(armS, 0.78, 0, 0.1, 0.05, 0.05, leather, 0, R_ARM); }
    else if (wp === 'sica') { g.box(armS, 0.52, 0, 0.05, 0.56, 0.025, metal, 0, R_ARM); g.box(armS, 0.22, 0.07, 0.05, 0.16, 0.025, metal, 0.5, R_ARM); }
    else if (wp === 'trident') { g.box(armS, 0.1, 0, 0.04, 1.7, 0.04, P.timber, 0, R_ARM); for (const dx of [-0.1, 0, 0.1]) g.box(armS + dx, -0.82, 0, 0.025, 0.28, 0.025, metal, 0, R_ARM); g.box(armS, -0.72, 0, 0.24, 0.03, 0.03, metal, 0, R_ARM); }
    else if (wp === 'spear' || wp === 'venabulum') { g.box(armS, 0.1, 0, 0.045, 1.9, 0.045, P.timber, 0, R_ARM); g.box(armS, -0.92, 0, 0.07, 0.3, 0.025, metal, 0, R_ARM); if (wp === 'venabulum') g.box(armS, -0.78, 0, 0.18, 0.04, 0.04, metal, 0, R_ARM); }
    // the left arm and what it carries
    g.box(0.3, 1.0, 0, 0.12, 0.5, 0.14, skin, 0, L_ARM);
    if (net) { g.box(0.3, 1.24, 0, 0.16, 0.36, 0.18, metal, 0, L_ARM); g.box(0.32, 0.9, 0, 0.5, 0.04, 0.3, P.netHemp, 0, NET(1.4)); g.box(0.32, 0.7, 0.0, 0.4, 0.04, 0.4, P.netHemp, 0, NET(1.4)); }
    else if (T.shield === 'large') { g.box(0.3, 1.2, 0, 0.14, 0.34, 0.16, arm, 0, L_ARM); g.box(0.2, 1.02, 0.28, 0.62, 1.0, 0.07, P.legionRed, 0, PLATE); g.box(0.2, 1.02, 0.325, 0.2, 0.2, 0.03, bronze, 0, PLATE); }
    else if (T.shield === 'small') { if (typeKey === 'hoplomachus' || typeKey === 'venator') g.disc(0.22, 1.12, 0.3, 0.3, 0.06, typeKey === 'venator' ? leather : bronze, 10, PLATE); else g.box(0.24, 1.1, 0.28, 0.34, 0.4, 0.06, metal, 0, PLATE); }
    return g.geometry();
  }

  /** The summa rudis: white tunic, a wand (the rudis), a toga edge. */
  function buildReferee() {
    const g = new Geo(), skin = P.skinMid;
    for (const [i, sx] of [[0, 0.12], [1, -0.12]]) g.box(sx, 0.45, 0, 0.16, 0.9, 0.2, skin, 0, legA(0.92, 0, i ? 1 : -1));
    g.box(0, 1.2, 0, 0.44, 0.74, 0.26, P.woolWhite); g.box(0, 1.0, 0, 0.46, 0.08, 0.28, P.woolRed);
    g.box(0, 1.6, 0, 0.2, 0.22, 0.22, skin); g.box(0, 1.74, 0, 0.22, 0.07, 0.24, P.hairDark || 0x2b2118);
    g.box(0.3, 1.0, 0, 0.12, 0.5, 0.14, P.woolWhite, 0, L_ARM);
    g.box(-0.3, 1.0, 0, 0.12, 0.5, 0.14, P.woolWhite, 0, R_ARM); g.box(-0.3, 0.3, 0, 0.04, 1.2, 0.04, P.timber, 0, R_ARM);      // the rudis
    return g.geometry();
  }

  /** A four-legged animal facing +z; legs swing in diagonal pairs. */
  function buildBeast(kind) {
    const D = C.rules.beasts[kind], g = new Geo(), col = P[D.colour], dark = new THREE.Color(col).multiplyScalar(0.6).getHex();
    const L = { boar: [0.5, 0.55, 1.2], lion: [0.5, 0.65, 1.5], leopard: [0.34, 0.5, 1.25], bear: [0.7, 0.85, 1.5], bull: [0.7, 0.95, 1.8] }[kind];
    const leg = (x, z, s, h, w) => g.box(x, h / 2, z, w, h, w, col, 0, [1, h, z, s]);
    if (kind === 'ostrich') {
      g.box(0, 1.0, 0, 0.7, 0.6, 1.0, P.woolBrown); g.box(0, 1.9, 0.38, 0.12, 1.1, 0.12, P.skinMid, -0.2); g.box(0, 2.45, 0.5, 0.16, 0.14, 0.3, P.skinMid);
      g.box(0, 1.02, -0.6, 0.4, 0.4, 0.4, P.woolWhite);
      for (const [x, s] of [[-0.17, 1], [0.17, -1]]) g.box(x, 0.45, 0, 0.09, 0.9, 0.09, P.skinMid, 0, [1, 0.9, 0, s]);
      return g.geometry();
    }
    if (kind === 'deer') {
      g.box(0, 0.95, 0, 0.4, 0.5, 1.1, col); g.box(0, 1.4, 0.55, 0.18, 0.55, 0.2, col, -0.4); g.box(0, 1.65, 0.75, 0.16, 0.18, 0.34, col);
      g.box(0.07, 1.95, 0.7, 0.03, 0.4, 0.03, P.timber); g.box(-0.07, 1.95, 0.7, 0.03, 0.4, 0.03, P.timber);
      for (const [x, z, s] of [[-0.12, 0.4, 1], [0.12, 0.4, -1], [-0.12, -0.4, -1], [0.12, -0.4, 1]]) leg(x, z, s, 0.8, 0.09);
      return g.geometry();
    }
    const [w, h, l] = L;
    g.box(0, h + 0.05, 0, w, w * 0.9 + 0.1, l, col);                                  // body
    g.box(0, h + 0.18, l * 0.28, w * 0.9, w * 0.9, l * 0.35, col);                      // shoulders
    g.box(0, h + 0.1, l * 0.62, w * 0.7, w * 0.7, w * 0.8, kind === 'lion' ? 0xd1a15a : col);   // head
    g.box(0, h - 0.02, l * 0.62 + w * 0.5, w * 0.4, w * 0.35, w * 0.4, dark);          // muzzle
    if (kind === 'lion') g.box(0, h + 0.2, l * 0.52, w * 1.1, w * 1.1, w * 0.5, 0x6b4a26);     // mane
    if (kind === 'boar') { g.box(0.1, h - 0.05, l * 0.62 + w * 0.65, 0.04, 0.04, 0.2, P.marble); g.box(-0.1, h - 0.05, l * 0.62 + w * 0.65, 0.04, 0.04, 0.2, P.marble); }
    if (kind === 'bull') { g.box(0.28, h + 0.45, l * 0.62, 0.34, 0.05, 0.05, P.marble, 0, null, 0); g.box(-0.28, h + 0.45, l * 0.62, 0.34, 0.05, 0.05, P.marble); g.box(0.42, h + 0.55, l * 0.62, 0.05, 0.25, 0.05, P.marble); g.box(-0.42, h + 0.55, l * 0.62, 0.05, 0.25, 0.05, P.marble); }
    g.box(0, h + 0.1, -l * 0.55, 0.08, 0.08, l * 0.5, dark, 0.3);                       // tail
    const lw = Math.max(0.12, w * 0.24);
    for (const [x, z, s] of [[-w * 0.35, l * 0.35, 1], [w * 0.35, l * 0.35, -1], [-w * 0.35, -l * 0.35, -1], [w * 0.35, -l * 0.35, 1]]) leg(x, z, s, h, lw);
    return g.geometry();
  }

  /** Small things of the stage. */
  function buildRock(seed) { const g = new Geo(), r = new C.Rng(seed); for (let i = 0; i < 4; i++) g.box(r.range(-0.4, 0.4), 0.5 + i * 0.1, r.range(-0.4, 0.4), r.range(1, 1.8), r.range(0.7, 1.4), r.range(1, 1.8), i % 2 ? P.woolGrey : P.travertine || P.woolGrey, r.range(-0.3, 0.3), null, r.range(0, 3)); return g.geometry(); }
  function buildTree() { const g = new Geo(); g.box(0, 1.2, 0, 0.3, 2.4, 0.3, P.timber); g.box(0, 3.0, 0, 1.6, 1.0, 1.6, P.woolGreen, 0, null, 0.4); g.box(0, 3.8, 0, 1.0, 0.8, 1.0, P.woolGreen, 0, null, 0.9); return g.geometry(); }
  function buildMonster() {
    const g = new Geo(); g.box(0, 1.2, 0, 3.6, 2.4, 5.0, P.woolOchre); g.box(0, 2.9, 1.4, 2.0, 1.6, 2.2, P.woolOchre); g.box(0, 2.2, 3.2, 1.7, 0.4, 1.8, P.woolRed);
    for (const sx of [-0.6, 0.6]) g.box(sx, 3.2, 3.0, 0.2, 0.5, 0.2, P.marble); g.box(0, 2.0, -2.8, 0.6, 1.4, 1.6, P.woolOchre, -0.3); g.box(0, 2.6, 0, 3.4, 0.2, 1, P.woolGreen);
    return g.geometry();
  }

  /** A thrown net on the sand: a coarse mesh of cords, 1.8 m across. */
  function buildNet() {
    const g = new Geo();
    for (let i = -3; i <= 3; i++) { const l = 1.8 - Math.abs(i) * 0.14; g.box(i * 0.28, 0.03, 0, 0.035, 0.03, l, P.netHemp); g.box(0, 0.04, i * 0.28, l, 0.03, 0.035, P.netHemp); }
    return g.geometry();
  }

  /**
   * The player's own hands and weapon, in a figure-like local space (+z forward, +x left) that the stage places in front of the
   * camera. The same shader kinds as above, so the arm swings with the same uniforms.
   */
  function buildViewModel(typeKey, variant) {
    const g = new Geo(), T = C.rules.types[typeKey], skin = P.skinMid, metal = P.armourIron, bronze = P.armourBronze, leather = P.leatherDark;
    const R2 = [2, 0, 0, 1], L2 = [3, 0, 0, 1];
    const wp = variant || T.weapon;
    g.box(-0.1, -0.28, 0, 0.1, 0.56, 0.11, typeKey === 'venator' ? skin : skin, 0, R2);
    if (typeKey !== 'venator') g.box(-0.1, -0.12, 0, 0.13, 0.3, 0.14, P[T.skin] || metal, 0, R2);
    if (wp === 'gladius') { g.box(-0.1, -0.88, 0, 0.05, 0.62, 0.02, metal, 0, R2); g.box(-0.1, -0.56, 0, 0.12, 0.04, 0.05, leather, 0, R2); }
    else if (wp === 'sica') { g.box(-0.1, -0.84, 0, 0.05, 0.54, 0.02, metal, 0, R2); g.box(-0.1, -1.14, 0.05, 0.05, 0.14, 0.02, metal, 0.5, R2); }
    else if (wp === 'dagger') { g.box(-0.1, -0.74, 0, 0.04, 0.3, 0.02, metal, 0, R2); }
    else if (wp === 'trident') { g.box(-0.1, -0.7, 0, 0.035, 1.5, 0.035, P.timber, 0, R2); for (const dx of [-0.09, 0, 0.09]) g.box(-0.1 + dx, -1.48, 0, 0.022, 0.26, 0.022, metal, 0, R2); g.box(-0.1, -1.4, 0, 0.22, 0.025, 0.025, metal, 0, R2); }
    else if (wp === 'spear' || wp === 'venabulum') { g.box(-0.1, -0.7, 0, 0.04, 1.7, 0.04, P.timber, 0, R2); g.box(-0.1, -1.6, 0, 0.06, 0.28, 0.02, metal, 0, R2); }
    else if (wp === 'javelin') { g.box(-0.1, -0.8, 0, 0.03, 1.3, 0.03, P.timber, 0, R2); g.box(-0.1, -1.5, 0, 0.05, 0.22, 0.02, metal, 0, R2); }
    // left hand
    g.box(0.12, -0.28, 0, 0.1, 0.56, 0.11, skin, 0, L2);
    if (variant === 'bow') { for (let i = 0; i < 5; i++) { const t = (i - 2) / 2; g.box(0.12, -0.55 + 0.0, 0.02 + (1 - t * t) * 0.14, 0.03, 0.26, 0.03, P.timber, t * 0.5, L2); } g.box(0.12, -0.55, 0.0, 0.01, 1.2, 0.01, P.netHemp, 0, L2); }
    else if (T.net) { g.box(0.14, -0.48, 0.0, 0.32, 0.04, 0.4, P.netHemp, 0, NET(0)); }
    else if (T.shield === 'large') g.box(0.3, -0.3, 0.1, 0.62, 0.92, 0.06, P.legionRed, 0, [5, 0, 0, 1]);
    else if (T.shield === 'small') { if (typeKey === 'hoplomachus' || typeKey === 'venator') g.disc(0.26, -0.28, 0.1, 0.28, 0.05, typeKey === 'venator' ? leather : bronze, 10, [5, 0, 0, 1]); else g.box(0.26, -0.28, 0.1, 0.34, 0.44, 0.05, metal, 0, [5, 0, 0, 1]); }
    return g.geometry();
  }

  const VERT_COMMON = `#include <common>
    attribute vec4 aAnim;
    uniform float uStride; uniform float uSwing; uniform float uArmR; uniform float uArmL; uniform float uGuard; uniform float uGuardY; uniform float uNet;`;
  const VERT_BEGIN = `vec3 transformed = vec3(position);
    if (aAnim.x > 0.5) {
      float ra = 0.0;
      if (aAnim.x < 1.5) ra = aAnim.w * sin(uStride) * uSwing;
      else if (aAnim.x < 2.5) ra = uArmR;
      else if (aAnim.x < 3.5 || aAnim.x > 5.5) ra = uArmL;
      if (aAnim.x > 5.5) transformed = mix(vec3(0.3, aAnim.y - 0.3, 0.0), transformed, uNet);
      if (aAnim.x < 4.5 || aAnim.x > 5.5) {
        float rc = cos(ra), rs = sin(ra), dy = transformed.y - aAnim.y, dz = transformed.z - aAnim.z;
        transformed.y = aAnim.y + dy * rc - dz * rs;
        transformed.z = aAnim.z + dy * rs + dz * rc;
      } else { transformed.y += uGuard * uGuardY; transformed.z += uGuard * 0.3; transformed.x -= uGuard * 0.08; }
    }`;

  /** Material for a figure; `u` holds the uniforms; `clip` is the plane under which nothing is drawn (the floor). */
  function figureMaterial(u, clip, flat) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    if (clip) m.clippingPlanes = [clip];
    m.customProgramCacheKey = () => 'rome-arena-fig2';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_COMMON).replace('#include <begin_vertex>', VERT_BEGIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform vec3 uTint;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, uTint, uTint.r * 0.0 + step(0.001, uTint.r + uTint.g + uTint.b) * 0.35);');
    };
    return m;
  }
  function newUniforms() { return { uStride: { value: 0 }, uSwing: { value: 0 }, uArmR: { value: -0.8 }, uArmL: { value: -0.2 }, uGuard: { value: 0 }, uGuardY: { value: 0.12 }, uNet: { value: 1 }, uTint: { value: new THREE.Color(0, 0, 0) } }; }

  C.Geo = Geo;
  C.fig = { buildFighter, buildReferee, buildBeast, buildRock, buildTree, buildMonster, buildNet, buildViewModel, figureMaterial, newUniforms };
})(window.Rome);
