/**
 * Gear: what makes somebody of the city (render/person.js) one of the arena's people: helmets, padded sleeves and greaves as further blocks on the shared
 * body, and the weapons, shields and the net. Those who are watched (figures.js) and those who are fought (play/models.js) wear the same.
 * The builders here draw into a Geo of figures.js.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), P = Rome.palette, N = Rome.person;
  const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
  const BRONZE = P.bronze, IRON = P.armourIron, STEEL = 0xa9aeb3, WOOD = P.timber, BOARD = 0x8a6a48, PAINT = P.woolWhite, LEATHER = P.leatherDark;

  /**
   * A flat-sided piece through `rings`, each [y, rx, rz, x, z]: about these half widths round (x, z). o = { axis: 'z' lays it along z
   * (y is then the way forward), n sides (4: a tapered block, 6 for what is broad), from and to (part of the way round, 0 at the
   * front) }. The ends are closed. Rings that hardly change the outline are left out: the edges are to be seen.
   */
  const COARSE = 0.16; // how far a ring may lie off the straight line between its neighbours before it counts, as a share of the width
  function outline(rings) {
    const keep = [0, rings.length - 1], look = (a, b) => {
      let worst = 0, at = -1; const A = rings[a], B = rings[b], wide = Math.max(...rings.map((r) => Math.max(r[1], r[2])));
      for (let i = a + 1; i < b; i++) { const q = rings[i], t = (q[0] - A[0]) / (B[0] - A[0] || 1e-6); let d = 0; for (const c of [1, 2, 3, 4]) d = Math.max(d, Math.abs((q[c] || 0) - (A[c] || 0) - ((B[c] || 0) - (A[c] || 0)) * t)); if (d > worst) { worst = d; at = i; } }
      if (worst > COARSE * wide) { keep.push(at); look(a, at); look(at, b); }
    };
    look(0, rings.length - 1); return keep.sort((a, b) => a - b).map((i) => rings[i]);
  }
  function tube(g, list, colour, o) {
    o = o || {}; const rings = outline(list), whole = o.to == null, wide = Math.max(...rings.map((r) => Math.max(r[1], r[2]))), n = o.n || (wide > 0.13 ? 6 : 4), an = [0, 0, 0, 0], col = new THREE.Color(colour);
    const from = whole ? -Math.PI / n : o.from || 0, to = whole ? from + Math.PI * 2 : o.to, out = whole ? 0.5 + 0.5 / Math.cos(Math.PI / n) : 1; // half way between the corners and the sides on the oval
    const turned = (p) => (o.axis === 'z' ? [p[0], p[2], p[1]] : p), up = rings[rings.length - 1][0] > rings[0][0], flip = o.axis === 'z' ? up : !up, zero = [0, 1, 0];
    const pts = rings.map((r) => { const l = []; for (let k = 0; k <= n; k++) { const q = from + ((to - from) * k) / n; l.push(turned([(r[3] || 0) + Math.sin(q) * r[1] * out, r[0], (r[4] || 0) + Math.cos(q) * r[2] * out])); } return l; });
    const tri = (a, b, c) => { const p = flip ? [a, c, b] : [a, b, c], [u, v, w] = p, e = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], f = [w[0] - u[0], w[1] - u[1], w[2] - u[2]], m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m); if (l < 1e-9) return; const nn = m.map((q) => q / l); for (const q of p) g._v(q, nn || zero, col, an); };
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { tri(pts[i][k], pts[i][k + 1], pts[i + 1][k + 1]); tri(pts[i][k], pts[i + 1][k + 1], pts[i + 1][k]); }
    if (whole) { const a = pts[0], b = pts[rings.length - 1]; for (let k = 1; k + 1 < n; k++) { if (rings[0][1] > 0.004) tri(a[0], a[k + 1], a[k]); if (rings[rings.length - 1][1] > 0.004) tri(b[0], b[k], b[k + 1]); } }
  }
  /** A lump: a block with its corners taken off. What is smaller than a finger's breadth is left out. */
  const ball = (g, x, y, z, rx, ry, rz, colour) => { if (Math.max(rx, ry, rz) < 0.02) return; tube(g, [[y - ry, rx * 0.5, rz * 0.5, x, z], [y - ry * 0.4, rx, rz, x, z], [y + ry * 0.4, rx, rz, x, z], [y + ry, rx * 0.5, rz * 0.5, x, z]], colour); };
  const pole = (g, y0, y1, r, colour) => tube(g, [[y0, r, r], [y1, r * 0.92, r * 0.92]], colour);

  /** A blade along +y with a ridge down the middle: pts = [y, half width, z of its middle]; the edges lie along z. */
  function blade(g, pts, thick, colour) {
    const c = new THREE.Color(colour), d = c.clone().multiplyScalar(0.72), an = [0, 0, 0, 0];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [y0, w0, z0] = pts[i], [y1, w1, z1] = pts[i + 1], A = [thick, y0, z0], B = [thick, y1, z1];
      for (const s of [1, -1]) for (const e of [1, -1]) {
        const p = [[s * A[0], y0, z0], [s * B[0], y1, z1], [0, y1, z1 + e * w1], [0, y0, z0 + e * w0]], n = [s * 0.93, 0, e * 0.36], cc = e > 0 ? c : d;
        for (const k of s * e > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) g._v(p[k], n, cc, an);
      }
    }
  }
  const grip = (g) => { pole(g, -0.055, 0.055, 0.016, 0xcdbf9d); };

  /** Weapons stand on their grip and point up (+y); the edge looks to +z. */
  const WEAPON = {
    gladius(g) { grip(g); ball(g, 0, -0.08, 0, 0.03, 0.028, 0.032, WOOD); tube(g, [[0.055, 0.026, 0.048], [0.085, 0.022, 0.05]], WOOD); blade(g, [[0.085, 0.026, 0], [0.3, 0.023, 0], [0.5, 0.026, 0], [0.56, 0.018, 0], [0.62, 0.001, 0]], 0.005, STEEL); },
    sica(g) { grip(g); ball(g, 0, -0.08, 0, 0.026, 0.026, 0.03, LEATHER); tube(g, [[0.055, 0.022, 0.045], [0.08, 0.02, 0.045]], BRONZE); blade(g, [[0.08, 0.022, 0], [0.26, 0.022, 0], [0.32, 0.023, 0.012], [0.4, 0.021, 0.05], [0.47, 0.014, 0.095], [0.53, 0.001, 0.14]], 0.005, STEEL); },
    trident(g) { pole(g, -0.75, 1.1, 0.017, WOOD); tube(g, [[1.06, 0.022, 0.022], [1.16, 0.024, 0.024]], IRON); g.box(0, 1.17, 0, 0.21, 0.022, 0.022, IRON); for (const x of [-0.1, 0, 0.1]) { tube(g, [[1.16, 0.009, 0.009, x], [1.36, 0.008, 0.008, x]], IRON); tube(g, [[1.35, 0.016, 0.008, x], [1.42, 0.001, 0.001, x]], STEEL); } },
    spear(g) { pole(g, -0.8, 1.2, 0.016, WOOD); tube(g, [[1.16, 0.02, 0.02], [1.26, 0.013, 0.013]], IRON); blade(g, [[1.24, 0.008, 0], [1.31, 0.024, 0], [1.46, 0.001, 0]], 0.007, STEEL); tube(g, [[-0.86, 0.002, 0.002], [-0.78, 0.018, 0.018]], IRON); },
    venabulum(g) { pole(g, -0.75, 1.1, 0.02, WOOD); tube(g, [[1.05, 0.026, 0.026], [1.16, 0.018, 0.018]], IRON); g.box(0, 1.12, 0, 0.2, 0.02, 0.022, IRON); blade(g, [[1.15, 0.014, 0], [1.24, 0.04, 0], [1.46, 0.001, 0]], 0.009, STEEL); },
    javelin(g) { pole(g, -0.55, 0.72, 0.011, 0x94714a); blade(g, [[0.7, 0.007, 0], [0.75, 0.018, 0], [0.86, 0.001, 0]], 0.006, STEEL); },
    // of those who are no gladiators
    club(g) { tube(g, [[-0.09, 0.021, 0.021], [0.2, 0.024, 0.024], [0.46, 0.043, 0.043], [0.6, 0.046, 0.046], [0.66, 0.028, 0.028]], WOOD); ball(g, 0.035, 0.47, 0.01, 0.024, 0.026, 0.024, shade(WOOD, 0.8)); ball(g, -0.02, 0.56, 0.035, 0.022, 0.024, 0.022, shade(WOOD, 0.8)); },
    knife(g) { grip(g); tube(g, [[0.05, 0.02, 0.03], [0.07, 0.016, 0.028]], IRON); blade(g, [[0.07, 0.019, 0], [0.24, 0.019, 0], [0.31, 0.012, -0.004], [0.36, 0.001, -0.012]], 0.004, STEEL); },
    spatha(g) { grip(g); ball(g, 0, -0.08, 0, 0.028, 0.026, 0.03, WOOD); tube(g, [[0.055, 0.022, 0.05], [0.08, 0.02, 0.052]], WOOD); blade(g, [[0.08, 0.024, 0], [0.7, 0.02, 0], [0.77, 0.014, 0], [0.82, 0.001, 0]], 0.005, STEEL); }, // the long sword
    bow(g) { tube(g, [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => [-i * 0.115, 0.013 - Math.abs(i) * 0.0013, 0.017 - Math.abs(i) * 0.0018, 0, 0.13 - i * i * 0.0085]), 0x6d4a2c); tube(g, [[0.06, 0.017, 0.021, 0, 0.13], [-0.06, 0.017, 0.021, 0, 0.13]], LEATHER); g.box(0, 0, -0.082, 0.005, 1.14, 0.005, 0xd9ceb0); },
  };
  /** Shields: the face to +z, the hand behind the middle. */
  const SHIELD = {
    large(g, colour) { g.box(0, 0, 0, 0.62, 0.98, 0.05, colour); g.box(0, 0, -0.03, 0.6, 0.96, 0.012, BOARD); g.box(0, 0, 0.03, 0.17, 0.17, 0.05, BRONZE); g.box(0, 0, -0.06, 0.24, 0.035, 0.03, LEATHER); },
    small(g, colour, round) {
      if (round) { tube(g, [[-0.05, 0.23, 0.23], [0.0, 0.2, 0.2], [0.05, 0.03, 0.03]], BRONZE, { axis: 'z', n: 8 }); tube(g, [[-0.062, 0.215, 0.215], [-0.05, 0.215, 0.215]], BOARD, { axis: 'z', n: 8 }); } else { g.box(0, 0, 0, 0.42, 0.5, 0.045, colour); g.box(0, 0, -0.027, 0.4, 0.48, 0.012, BOARD); g.box(0, 0, 0.028, 0.14, 0.14, 0.05, BRONZE); }
      g.box(0, 0, -0.075, 0.035, 0.2, 0.03, LEATHER);
    },
    // of those who fight in the open and are no gladiators (`board` of a kit): planks with an iron boss
    long(g, colour) { g.box(0, 0, 0, 0.54, 0.76, 0.03, colour); for (const s of [-1, 1]) g.box(0, s * 0.44, 0, 0.34, 0.13, 0.03, shade(colour, 0.88)); g.box(0, 0, -0.021, 0.52, 0.74, 0.012, BOARD); ball(g, 0, 0, 0.02, 0.09, 0.09, 0.06, IRON); g.box(0, 0, -0.05, 0.2, 0.03, 0.03, LEATHER); },
    /** The same, painted to be seen from afar: pale ends and a pale round about the boss. */
    painted(g, colour) { SHIELD.long(g, colour); for (const s of [-1, 1]) g.box(0, s * 0.43, 0.004, 0.36, 0.16, 0.032, PAINT); tube(g, [[0.014, 0.17, 0.17], [0.022, 0.17, 0.17]], PAINT, { axis: 'z', n: 8 }); },
    disc(g, colour) { tube(g, [[-0.015, 0.27, 0.27], [0.015, 0.265, 0.265]], colour, { axis: 'z', n: 8 }); tube(g, [[-0.028, 0.25, 0.25], [-0.015, 0.25, 0.25]], BOARD, { axis: 'z', n: 8 }); ball(g, 0, 0, 0.02, 0.07, 0.07, 0.05, IRON); g.box(0, 0, -0.055, 0.2, 0.03, 0.03, LEATHER); },
  };
  /** A cloak rolled round the left arm, with its end hanging down. */
  SHIELD.roll = (g, colour) => {
    g.box(0, 0.1, 0, 0.42, 0.17, 0.14, colour);
    for (const x of [-0.13, 0, 0.13]) g.box(x, 0.1, 0.005, 0.03, 0.18, 0.145, shade(colour, 0.8));
    g.box(-0.02, -0.12, 0.01, 0.34, 0.3, 0.035, shade(colour, 0.9));
    g.box(0.06, -0.17, 0.035, 0.18, 0.34, 0.025, shade(colour, 0.78));
  };
  const roundOf = (type) => type === 'hoplomachus' || type === 'venator';
  /** The net, folded over the hand that is to throw it. */
  const foldedNet = (g) => { for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.012; tube(g, [[0.03, 0.007, 0.007, x, (i % 3) * 0.014], [-0.22 - (i % 4) * 0.03, 0.008, 0.008, x * 2.2, (i % 3) * 0.03 - 0.02]], i % 2 ? 0xb3a27a : 0x9a8862); } };

  // ---- people --------------------------------------------------------------------------------------------------------
  const block = (colour, y0, y1, low, high, o) => Object.assign({ colour, y0, y1, low, high: high || low }, o);
  /** What the arena adds to the clothes of the city, in the same blocks. */
  const sleeve = (y, o) => block('undyed', y, 1.415, [0.115, 0.135], [0.135, 0.165], Object.assign({ x: 0.27, dx: -0.03, mark: 'plates' }, o)); // the padded manica
  const FACED = { retiarius: 0, venator: 0 }; // of which age the painted face is: these are young, the others grown men
  const FACE = { murmillo: 'bronze', hoplomachus: 'bronze', thraex: 'iron', secutor: 'iron' };
  /** Helmets: the bowl and neck guard of the city's soldiers, with a visor, and the brim and crest of the type. */
  function helmet(type) {
    const m = FACE[type], on = (o) => Object.assign({ part: 'head' }, o), wide = (o) => on(Object.assign({ broad: true }, o)), all = [
      block(m, 1.61, 1.78, [0.28, 0.305], [0.19, 0.21], wide({ z: -0.005 })), block(m, 1.44, 1.63, [0.3, 0.1], [0.27, 0.06], on({ z: -0.13, dz: 0.02 })), block(m, 1.41, 1.65, [0.21, 0.235], [0.24, 0.26], on({ z: 0.01 }))];
    for (const x of [0.052, -0.052]) all.push(block('shoe', 1.56, type === 'secutor' ? 1.595 : 1.605, [0.045, 0.03], null, on({ x, z: 0.125 }))); // the slits to see through
    if (type === 'secutor') all.push(block(m, 1.7, 1.83, [0.035, 0.28], [0.025, 0.2], on())); // smooth, for the net to slide off
    else all.push(block(m, 1.635, 1.67, [0.42, 0.47], [0.31, 0.34], wide()), type === 'murmillo' ? block(m, 1.72, 1.87, [0.045, 0.26], [0.035, 0.36], on({ z: -0.01 })) : block('tunic', 1.72, 1.88, [0.06, 0.26], [0.05, 0.34], on({ z: -0.01 })));
    return all;
  }

  /** One of the padded sleeves, bent where the arm is. `s`: 1 the left, -1 the right. */
  const padded = (s) => { const b = sleeve(0.86, { x: s * 0.27, dx: s * -0.03 }), side = s > 0 ? 'L' : 'R', E = N.JOINTS.elbow; return [Object.assign({}, b, { part: 'arm' + side, from: E }), Object.assign({}, b, { part: 'fore' + side, to: E })]; };
  /** A leg's greave, and what is wound round the thigh over a high one. */
  const greave = (s, metal, high) => {
    const x = s * 0.09, side = s > 0 ? 'L' : 'R', all = [block(metal, 0.09, high ? 0.54 : 0.48, [0.125, 0.135], [0.155, 0.165], { x, z: 0.008, part: 'shin' + side })];
    if (high) all.push(block('undyed', 0.5, 0.74, [0.155, 0.165], [0.17, 0.18], { x, mark: 'plates', part: 'leg' + side }));
    return all;
  };

  /**
   * Whoever fights as `type`, or stands by as 'referee' or without one, as render/person.js wants them. `colour`: a palette key or colour, of the tunic, the loincloth
   * and the crest. `o`: { skin, hair, cloak, trim, head, wears } where they are not as usual, and `more` blocks of the head or body; a kit that `wears` a garment of render/garments.js is dressed in it.
   */
  function kit(type, colour, o) {
    o = o || {};
    const T = C.rules.types[type] || {}, plain = !type || type === 'referee', dressed = plain || type === 'venator' || !!T.wears, metal = FACE[type], more = [];
    if (metal) more.push(...helmet(type));
    if (type === 'retiarius') more.push(block('undyed', 1.635, 1.68, [0.255, 0.29], [0.25, 0.28], { part: 'head', broad: true }), block('bronze', 1.26, 1.62, [0.05, 0.24], [0.04, 0.28], { x: 0.34, part: 'armL' })); // a band, and his shoulder guard, the galerus
    if (!dressed) more.push(block('leather', 0.928, 1.005, [0.385, 0.26]), ...padded(type === 'retiarius' ? 1 : -1));
    if (o.more) more.push(...o.more);
    const high = type === 'thraex' || type === 'hoplomachus';
    if (metal) more.push(...greave(1, metal, high), ...(high ? greave(-1, metal, high) : []));
    return {
      garment: o.wears || T.wears || (dressed ? 'tunic' : 'loincloth'), head: metal ? 'no head' : o.head || 'short hair', more, deco: plain ? 'narrow stripes' : undefined, age: type in FACED ? FACED[type] : 1,
      skin: o.skin, hair: o.hair, tunic: plain ? 'woolWhite' : colour, cloak: o.cloak, trim: o.trim || (plain ? undefined : 'woolUndyed'),
    };
  }
  /** The player's own arm, hanging down from the elbow and running on past it: the arm of the people of the city, close by. */
  function ownArm(g, skin, pad) {
    const put = (b) => N.piece(b, { slot: 2, who: { skin } }, (t) => g.put(t));
    put(block('skin', -0.31, 0.45, [0.08, 0.09], [0.115, 0.14])); if (pad) put(block('undyed', -0.21, 0.45, [0.112, 0.13], [0.15, 0.18], { mark: 'plates' }));
  }

  C.gear = { shade, tube, ball, pole, WEAPON, SHIELD, foldedNet, roundOf, kit, ownArm };
})(window.Rome);
