/**
 * What is seen in the fights the player takes part in. The men are the people of the city (render/person.js) with the arms and armour of
 * render/gear.js, with a joint in the middle of each arm and leg. Then the beasts, the weapons and shields (the same ones in the player's own
 * hands) and the things thrown. A man faces +z with +x on his left, his feet at the origin. Each part between two joints is one mesh.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), K = (C.play = C.play || {}), P = Rome.palette, N = Rome.person;
  const { shade, tube, ball, pole, WEAPON, SHIELD, foldedNet, roundOf, kit, ownArm } = C.gear;
  const DARK = 0x1c1511, BLOOD = 0x5e1610;

  /** Lit by the sun and sky, and a little by itself: the awning's shade would swallow the bronze. `u.fill` how much. */
  const material = (u) => N.material('rome-arena-play', (sh) => {
    sh.uniforms.uFill = u.fill;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uFill;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uFill;');
  });
  const uniforms = (fill) => ({ fill: { value: fill == null ? 0.2 : fill } });

  function mesh(build, mat, cast) {
    const g = new C.Geo(); build(g);
    const m = new THREE.Mesh(g.geometry(), mat); m.frustumCulled = false; m.raycast = () => {}; m.castShadow = !!cast; m.userData.noFarShadow = !cast; return m;
  }

  // ---- people --------------------------------------------------------------------------------------------------------
  /**
   * Somebody of render/person.js with a mesh for each part between two joints, dressed by `kit` (render/gear.js), which has `type`, `colour` and `o`; o.board: the colour of the
   * shield. { root, hips, body, skirt, head, armR, foreR, armL, foreL, legR, shinR, legL, shinL, hand, held, shield, shieldAt, net, u }.
   */
  function man(type, colour, o) {
    o = o || {};
    const u = uniforms(), mat = material(u), T = C.rules.types[type] || {}, plain = !type || type === 'referee', who = kit(type, colour, o), trim = N.dye('trim', who), f = { u, mat, type, held: null, shield: null, net: null, stride: 0, marks: 0 };
    const at = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    /** A part where it turns, below the part it goes with. */
    const joint = (name, parent, up) => { const a = N.origin(name), b = up ? N.origin(up) : [0, 0, 0]; return (f[name] = at(parent, a[0] - b[0], a[1] - b[1], a[2] - b[2])); };
    f.root = new THREE.Group(); f.hips = at(f.root, 0, N.JOINTS.hip, 0);
    joint('body', f.hips, 'body'); joint('skirt', f.hips, 'body'); joint('head', f.body, 'body');
    for (const s of ['R', 'L']) { joint('arm' + s, f.body, 'body'); joint('fore' + s, f['arm' + s], 'arm' + s); joint('leg' + s, f.hips, 'body'); joint('shin' + s, f['leg' + s], 'leg' + s); }
    for (const part of N.PARTS) {
      if (!f[part]) continue; // a cloak hangs from the body
      f[part].add(mesh((g) => N.draw(who, (t) => g.put(t, trim), null, { local: true, only: (p) => p === part || (part === 'body' && p === 'cloak') }), mat, true));
    }
    f.hand = at(f.foreR, 0, -0.27, 0);
    if (!plain) {
      f.shieldAt = at(f.hips, 0.2, 0, 0.4); if (SHIELD[T.shield]) { f.shield = shieldMesh(type, o.board || colour, mat, true); f.shieldAt.add(f.shield); }
      if (T.net) { f.net = mesh(foldedNet, mat, true); f.foreL.add(f.net); f.net.position.set(0.0, -0.24, 0.02); }
    } else { f.held = mesh((g) => pole(g, -0.5, 0.9, 0.0165, P.timber), mat, true); f.hand.add(f.held); }
    return f;
  }
  /** A wound that can be seen: a dark smear on the part that was struck. */
  function wound(f, m) {
    const parts = { head: [f.head, 0.05, 0.1, 0.14], arm: [f.armR, 0.0, -0.16, 0.075], legs: [m.u > 0 ? f.legL : f.legR, 0, -0.24, 0.085], body: [f.body, Math.max(-0.12, Math.min(0.12, m.u)), Math.max(0.1, Math.min(0.42, m.z - 0.92)), 0.118] }[m.part]; if (!parts) return;
    const [at, x, y, z] = parts, w = mesh((g) => { ball(g, x, y, z, 0.026, 0.014, 0.012, BLOOD, 8); ball(g, x + 0.008, y - 0.04, z - 0.001, 0.008, 0.04, 0.008, BLOOD, 6); ball(g, x - 0.012, y - 0.025, z, 0.006, 0.026, 0.007, BLOOD, 6); }, f.mat, false); at.add(w);
  }
  function shieldMesh(type, colour, mat, cast) { const T = C.rules.types[type]; return mesh((g) => SHIELD[T.board || T.shield](g, colour, roundOf(type)), mat, cast); }
  const weaponMesh = (kind, mat, cast) => mesh(WEAPON[kind], mat, cast);

  /** The beasts, of the same few flat sides: { root, body, head, legs [{ hip, knee }], tail, u }. */
  const BEAST = {
    // c coat, d belly and legs; w, t: half width and half height of the chest; l length; leg: height of the belly line; hs half a head
    boar: { c: 0x4d3d30, d: 0x382c23, w: 0.2, t: 0.26, l: 1.05, leg: 0.36, hs: 0.13, hip: 0.8 }, bull: { c: 0x3d2b20, d: 0x2d2019, w: 0.33, t: 0.4, l: 1.9, leg: 0.66, hs: 0.17, hip: 0.82 },
    lion: { c: 0xb68c55, d: 0xc7a473, w: 0.2, t: 0.25, l: 1.45, leg: 0.56, hs: 0.14, hip: 0.86 }, leopard: { c: 0xc09a5c, d: 0xd9c49a, w: 0.145, t: 0.18, l: 1.2, leg: 0.46, hs: 0.1, hip: 0.95 },
    bear: { c: 0x46342a, d: 0x33261f, w: 0.33, t: 0.36, l: 1.4, leg: 0.5, hs: 0.17, hip: 1.05 }, deer: { c: 0x946b45, d: 0xb08a62, w: 0.15, t: 0.19, l: 1.1, leg: 0.74, hs: 0.075, hip: 1 }, ostrich: { c: 0x26211f, d: 0xb08c78, w: 0.27, t: 0.27, l: 0.85, leg: 0.95, hs: 0.055, hip: 1 },
  };
  function beast(kind) {
    const u = uniforms(0.16), mat = material(u), root = new THREE.Group(), S = BEAST[kind], y = S.leg + S.t * 0.8, body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.add(head);
    const put = (parent, build) => { const m = mesh(build, mat, true); parent.add(m); return m; }, lo = shade(S.c, 0.75), H = S.l / 2, bird = kind === 'ostrich', cat = kind === 'lion' || kind === 'leopard';
    put(body, (g) => {
      const hump = kind === 'bull' ? 0.09 : kind === 'bear' ? 0.07 : kind === 'boar' ? 0.06 : 0;
      tube(g, [[-H, 0.02, 0.02, 0, y + S.t * 0.2], [-H * 0.94, S.w * 0.6 * S.hip, S.t * 0.62 * S.hip, 0, y + S.t * 0.1], [-H * 0.62, S.w * 0.95 * S.hip, S.t * 0.88 * S.hip, 0, y + S.t * 0.04], [-H * 0.1, S.w * (cat || kind === 'deer' ? 0.82 : 0.98), S.t * (cat || kind === 'deer' ? 0.76 : 0.92), 0, y + (cat ? 0.03 : 0)], [H * 0.42, S.w * 1.02, S.t + hump * 0.5, 0, y + hump * 0.6], [H * 0.78, S.w * 0.85, S.t * 0.86 + hump * 0.4, 0, y + S.t * 0.1 + hump * 0.7], [H * 1.02, S.w * 0.45, S.t * 0.5, 0, y + S.t * 0.3]], S.c, { axis: 'z' });
      if (cat || kind === 'deer') tube(g, [[-H * 0.6, S.w * 0.5, S.t * 0.2, 0, y - S.t * 0.62], [H * 0.6, S.w * 0.6, S.t * 0.25, 0, y - S.t * 0.7]], S.d, { axis: 'z' });
      if (kind === 'boar') for (let i = 0; i < 5; i++) g.box(0, y + S.t * 1.02 + (i > 1 ? 0.03 : 0), H * 0.8 - i * 0.18, 0.03, 0.09, 0.13, lo, -0.5);
      if (kind === 'leopard') for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, z = -H * 0.8 + ((i * 0.618) % 1) * H * 1.6, q = 0.2 + ((i * 0.377) % 1) * 1.5; g.box(s * Math.sin(q) * S.w * 0.88, y + 0.03 + Math.cos(q) * S.t * 0.82, z, 0.045, 0.045, 0.05, 0x3b2a1c); }
      if (bird) { for (const s of [-1, 1]) tube(g, [[-H * 1.1, 0.02, 0.08, s * 0.2, y], [-H * 0.4, 0.07, 0.2, s * 0.24, y + 0.03], [H * 0.6, 0.05, 0.14, s * 0.22, y + 0.03]], 0x1b1716, { axis: 'z' }); ball(g, 0, y + 0.08, -H * 1.05, 0.13, 0.15, 0.14, 0xded5c5); }
    });
    head.position.set(0, y + S.t * (kind === 'boar' ? 0.15 : 0.45), H * 0.92); const h = S.hs;
    put(head, (g) => {
      const eyes = (x, yy, z) => { for (const s of [-1, 1]) g.box(s * x, yy, z, h * 0.2, h * 0.2, h * 0.2, DARK); };
      if (bird) { tube(g, [[-0.15, 0.07, 0.08, 0, 0], [0.2, 0.038, 0.04, 0, 0.12], [0.6, 0.03, 0.032, 0, 0.1], [0.82, 0.032, 0.036, 0, 0.13]], S.d); ball(g, 0, 0.88, 0.16, 0.055, 0.05, 0.08, S.d); tube(g, [[0.2, 0.035, 0.018, 0, 0.87], [0.31, 0.012, 0.008, 0, 0.86]], 0x8d7152, { axis: 'z' }); eyes(0.05, 0.895, 0.17); return; }
      if (kind === 'deer') { tube(g, [[-0.12, 0.085, 0.12, 0, -0.08], [0.14, 0.055, 0.07, 0, 0.06], [0.36, 0.045, 0.055, 0, 0.13]], S.c); tube(g, [[0.04, 0.05, 0.06, 0, 0.42], [0.16, 0.06, 0.06, 0, 0.42], [0.28, 0.035, 0.036, 0, 0.39], [0.37, 0.022, 0.022, 0, 0.375]], S.c, { axis: 'z' }); ball(g, 0, 0.378, 0.375, 0.016, 0.012, 0.01, DARK, 6); eyes(0.053, 0.43, 0.19); for (const s of [-1, 1]) { ball(g, s * 0.085, 0.46, 0.06, 0.045, 0.02, 0.012, S.c, 6); tube(g, [[0.46, 0.011, 0.011, s * 0.035, 0.09], [0.66, 0.01, 0.01, s * 0.13, 0.02], [0.86, 0.006, 0.006, s * 0.11, 0.1]], 0x8a6d4a); tube(g, [[0.6, 0.008, 0.008, s * 0.1, 0.04], [0.7, 0.004, 0.004, s * 0.13, 0.15]], 0x8a6d4a); } return; }
      if (kind === 'lion') { tube(g, [[-0.3, h * 0.9, h * 1.2, 0, -0.02], [-0.12, h * 1.75, h * 1.9, 0, -0.02], [0.04, h * 1.6, h * 1.7, 0, 0.03], [0.12, h * 0.9, h, 0, 0.04]], 0x6e4526, { axis: 'z' }); ball(g, 0, -h * 1.3, -0.02, h * 0.9, h * 1.1, h, 0x5d3a20); }
      const snout = { boar: 0.34, bull: 0.36, lion: 0.2, leopard: 0.14, bear: 0.24 }[kind], big = kind === 'bull' ? 0.95 : 0.8;
      tube(g, [[-0.12, h * 0.8, h * 0.9, 0, 0], [0, h, h * 1.02, 0, 0.02], [h * 0.9, h * 0.86, h * 0.86, 0, 0.02], [h * 1.3, h * 0.58 * big / 0.8, h * 0.58, 0, -h * 0.1], [h * 1.1 + snout * 0.6, h * 0.5 * big / 0.8, h * 0.44, 0, -h * 0.22], [h * 1.1 + snout * 0.75, h * 0.3, h * 0.28, 0, -h * 0.22]], S.c, { axis: 'z' });
      ball(g, 0, -h * 0.14, h * 1.1 + snout * 0.74, h * 0.2, h * 0.14, h * 0.1, kind === 'boar' ? 0x7a5a4c : DARK, 8); eyes(h * 0.5, h * 0.38, h * 1.08);
      if (kind === 'bull') for (const s of [-1, 1]) { tube(g, [[h * 0.5, 0.045, 0.045, s * h * 0.7, 0], [h * 0.75, 0.04, 0.04, s * h * 1.6, 0.03], [h * 1.3, 0.028, 0.028, s * h * 2.1, 0.09], [h * 2.1, 0.004, 0.004, s * h * 2.0, 0.16]], 0xcfc3a6); ball(g, s * h * 1.1, h * 0.3, -0.03, 0.08, 0.035, 0.03, lo, 6); } else for (const s of [-1, 1]) ball(g, s * h * 0.66, h * (kind === 'boar' ? 1.05 : 0.9), h * 0.15, h * 0.26, h * (kind === 'boar' ? 0.42 : 0.3), h * 0.14, lo, 8);
      if (kind === 'boar') for (const s of [-1, 1]) tube(g, [[-h * 0.45, 0.013, 0.013, s * h * 0.42, h * 1.1 + snout * 0.45], [h * 0.15, 0.003, 0.003, s * h * 0.62, h * 1.1 + snout * 0.55]], 0xe6dcc2);
    });
    const tail = new THREE.Group(); tail.position.set(0, y + S.t * 0.4, -H * 0.96); body.add(tail);
    if (cat || kind === 'bull') put(tail, (g) => { const L = kind === 'bull' ? 0.7 : S.l * 0.55; tube(g, [[0.02, 0.026, 0.026], [-L * 0.5, 0.02, 0.02, 0, -0.1], [-L, 0.016, 0.016, 0, cat ? -0.3 : -0.08]], S.c); if (kind !== 'leopard') ball(g, 0, -L, cat ? -0.3 : -0.08, 0.035, 0.07, 0.035, lo, 7); });
    const legs = [], w = S.w * (kind === 'deer' ? 0.24 : cat ? 0.34 : 0.32) + 0.02, up = S.leg * 0.52, down = S.leg * 0.5;
    for (const [sx, sz, s] of bird ? [[-1, 0, 1], [1, 0, -1]] : [[-1, 1, 1], [1, 1, -1], [-1, -1, -1], [1, -1, 1]]) {
      const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(sx * (bird ? 0.13 : S.w * 0.62), S.leg + 0.02, sz > 0 ? H * 0.62 : sz < 0 ? -H * 0.68 : 0); knee.position.y = -up; hip.add(knee); root.add(hip); legs.push({ hip, knee, s, front: sz > 0 });
      put(hip, (g) => tube(g, [[S.t * 0.55, w * 1.05, w * 1.9], [0, w * 1.15, w * 1.7], [-up * 0.5, w * 0.9, w * 1.1], [-up, w * 0.62, w * 0.68]], bird ? S.d : S.c));
      put(knee, (g) => { tube(g, [[0.01, w * 0.62, w * 0.68], [-down * 0.5, w * 0.48, w * 0.52], [-down * 0.86, w * 0.5, w * 0.52], [-down, w * 0.62, w * 0.8, 0, w * 0.2]], bird || kind === 'deer' ? S.d : lo); if (cat || kind === 'bear') ball(g, 0, -down + 0.025, w * 0.5, w * 0.75, 0.035, w * 1.05, S.c, 8); });
    }
    return { root, body, head, legs, tail, u, mat, stride: 0, marks: 0, y, S };
  }
  function beastWound(f, m) { const s = m.u >= 0 ? 1 : -1, S = f.S, x = s * S.w * 0.96, w = mesh((g) => { ball(g, x, f.y + 0.04, 0.12 - f.marks * 0.13, 0.02, 0.045, 0.05, BLOOD, 8); ball(g, x * 0.99, f.y - 0.07, 0.12 - f.marks * 0.13, 0.012, 0.09, 0.014, BLOOD, 6); }, f.mat, false); f.body.add(w); }

  /** The net, spread out: cords on a round frame, sagging a little, with leads at the edge. */
  const netMesh = (mat) => mesh((g) => { const c = 0xa8966c, N = 12; for (let i = -5; i <= 5; i++) { const l = 2 * Math.sqrt(Math.max(0, 1 - (i * 0.18) ** 2)) * 0.95; g.box(i * 0.17, 0.02, 0, 0.011, 0.011, l, c, 0, null, 0); g.box(0, 0.025, i * 0.17, l, 0.011, 0.011, c); } for (let k = 0; k < N; k++) { const q = (k / N) * Math.PI * 2; ball(g, Math.cos(q) * 0.95, 0.02, Math.sin(q) * 0.95, 0.022, 0.022, 0.022, 0x5a5650, 6); g.box(Math.cos(q + 0.26) * 0.92, 0.02, Math.sin(q + 0.26) * 0.92, 0.012, 0.012, 0.5, c, 0, null, -q - 0.26); } }, mat, true);
  /** The net over whom it caught: it hangs down all round. */
  const netOver = (mat) => mesh((g) => { const c = 0xa8966c; for (let k = 0; k < 14; k++) { const q = (k / 14) * Math.PI * 2, s = Math.sin(q), d = Math.cos(q); tube(g, [[0.42, 0.006, 0.006, s * 0.05, d * 0.05], [0.26, 0.006, 0.006, s * 0.24, d * 0.2], [-0.2, 0.006, 0.006, s * 0.36, d * 0.34], [-0.75, 0.007, 0.007, s * 0.42, d * 0.42]], c); } for (const [y, r] of [[0.3, 0.2], [0.12, 0.29], [-0.08, 0.34], [-0.3, 0.375], [-0.52, 0.4], [-0.74, 0.42]]) for (let k = 0; k < 14; k++) { const q = ((k + 0.5) / 14) * Math.PI * 2; g.box(Math.sin(q) * r, y, Math.cos(q) * r, r * 0.46, 0.011, 0.011, c, 0, null, q); } }, mat, true);

  K.models = { man, beast, wound, beastWound, material, uniforms, mesh, weaponMesh, shieldMesh, netMesh, netOver, foldedNet, ownArm };
})(window.Rome);
