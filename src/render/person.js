/**
 * Person: the one body that everybody has who is not a row of the crowd: drivers, crews, fighters, dancers, those who sit in the stands.
 * It is the crowd's own: the blocks, garments, heads and things carried of render/garments.js, with a joint in the middle of each arm and leg.
 * So a new garment, head or colour there is had by everybody, and what is drawn on the cloth (stripes, hems, folds, plates) is the same.
 *
 *   Rome.person.draw(who, emit, pose, o)      hands every triangle to `emit(t)`, and the caller puts it into the mesh that they need
 *   Rome.person.geometry(who, pose, o)        or as one geometry with all that `paint` wants
 *   Rome.person.material(o)                   the material of such a mesh: marks, folds and, while they are on, the skins (render/skins.js)
 *
 * `who`: { garment, head, holds } names of render/garments.js; { skin, hair, tunic, cloak, trim } palette keys or colours; `deco` one of
 * CLOTHES.TRIMS; `age` 0 young, 1 grown (none given), 2 old, 3 a child; `mouth` what it does, as in Rome.skins.faceOf; `more` further blocks, [{ ...block, part, broad }], such as the arms and armour of a gladiator; `size` against a man.
 * `t`: { part, p: three corners, n: the normal, colour: the class (COLOURS), hex, q of each corner and k for the marks, skin of each corner }.
 * Feet at y 0, the face to +z, the left at +x.
 */
(function (Rome) {
  'use strict';

  const G = Rome.garments, P = Rome.palette, M = G.MARKS, S = Rome.skins;
  const rad = (deg) => (deg * Math.PI) / 180;

  /** Where the figure bends, m above the feet; `arm` and `leg` with how far they are from the middle. */
  const JOINTS = { hip: 0.92, neck: 1.42, arm: [0.25, 1.38], elbow: 1.09, hand: 0.8, leg: [0.09, 0.87], knee: 0.46 };
  const PARTS = ['body', 'cloak', 'skirt', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR'];
  const HEAD = G.SLOTS.garment, HAND = HEAD + G.SLOTS.head, BROAD = HEAD + 1, NARROW = 2; // a slot that is an eight-sided drum, and one that is a box
  const PLAIN = { skin: 'skinMid', hair: 'hairDark', tunic: 'woolUndyed', cloak: 'woolBrown', trim: 'woolPurple' };

  const hexOf = (c) => (typeof c === 'string' ? P[c] : c);
  /** The colour that class `name` has on `who`. */
  const dye = (name, who) => (name in PLAIN ? hexOf(who[name] == null ? PLAIN[name] : who[name]) : P[G.FIXED[G.COLOURS.indexOf(name) - 5]]);

  /** The number of the mark on block `b` of somebody with the decoration `d` (CLOTHES.TRIMS): their own, or that of the garment. As in render/crowd.js. */
  function markOf(b, d) {
    switch (b.mark) {
      case 'rank': return d === M.broad ? M.border : 0;
      case 'cuff': return d === M.hem || d === M.both ? M.hem : 0;
      case 'top': return d === M.both ? M.stripes : d === M.hem || d === M.banded ? 0 : d;
      case 'own': return d;
      default: return M[b.mark] || 0;
    }
  }

  const NONE = [0, 0, -1], GONE = [0, 0, -2]; // nothing is painted on it; and it goes while the skins are on
  const womanly = (who) => !!who.woman || G.WOMEN.has(who.garment) || G.WOMEN.has(who.head);
  /** The picture that class `name` is painted with on `who`, or -1. */
  function layerOf(name, who) { const l = S.ofColour(name); return l === S.LAYERS.curls && name === 'hair' && womanly(who) ? S.LAYERS.waves : l; }

  /**
   * One block, between the heights `from` and `to`. o: { part, slot, at: a matrix, who, deco, coarse: four sides at most, open: without the lower end }.
   */
  function piece(b, o, emit) {
    const y0 = Math.max(b.y0, o.from === undefined ? -9 : o.from), y1 = Math.min(b.y1, o.to === undefined ? 9 : o.to), high = b.y1 - b.y0;
    if (y1 - y0 < 0.004) return;
    const ring = G.ringOf(o.coarse ? NARROW : o.slot), n = ring.length, hex = b.hex !== undefined ? b.hex : dye(b.colour, o.who), mark = markOf(b, o.deco || 0), fold = b.fold || 0;
    const layer = b.unpainted ? -2 : b.hex === undefined && S ? layerOf(b.colour, o.who) : -1, faced = b.colour === 'skin' && o.slot === HEAD, bearded = b.colour === 'hair' && o.slot === HEAD + 3; // the place of every beard
    const at = (i, y) => {
      const u = (y - b.y0) / high, c = ring[i % n], x = c[0] * (b.low[0] + (b.high[0] - b.low[0]) * u), z = c[1] * (b.low[1] + (b.high[1] - b.low[1]) * u);
      return { p: [(b.x || 0) + (b.dx || 0) * u + x, y, (b.z || 0) + (b.dz || 0) * u + z], q: [x, y - b.y0, z, b.y1 - y], i };
    };
    const skin = (e, out) => { // where the corner lies in the pictures: cloth goes round the block, a face is on the front of the head
      if (layer < 0) return layer < -1 ? GONE : NONE;
      if (bearded && out[2] > 0.1 && e.p[2] > 0.05) return [...S.front(e.p[0], e.p[1]), S.beardOf(o.who.mouth)];
      if (faced && out[2] > 0.1) return [...S.front(e.p[0], e.p[1]), S.faceOf(womanly(o.who), o.who.age === undefined ? 1 : o.who.age, o.who.mouth)];
      return out[1] ? [e.p[0] / S.sizeOf(layer), e.p[2] / S.sizeOf(layer), layer] : [...S.side(b, layer, e.i / n, e.p[1]), layer];
    };
    const place = (v) => (o.at ? v.applyMatrix4(o.at) : v), tri = (c, out, front) => {
      const v = c.map((e) => new THREE.Vector3(...e.p)), m = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
      if (m.lengthSq() < 1e-14) return;
      if (m.x * out[0] + m.y * out[1] + m.z * out[2] < 0) { m.negate(); v.reverse(); c = c.slice().reverse(); }
      if (o.at) m.transformDirection(o.at); else m.normalize();
      emit({ part: o.part, colour: b.colour, hex, block: b, p: v.map((e) => place(e).toArray()), n: m.toArray(), q: c.map((e) => e.q), k: [mark, fold, front ? 1 : 0], skin: c.map((e) => skin(e, out)) });
    };
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n], out = [a[0] + c[0], 0, a[1] + c[1]], front = Math.abs(a[0] - c[0]) > Math.abs(a[1] - c[1]), A = at(i, y0), B = at(i + 1, y0), C = at(i + 1, y1), D = at(i, y1);
      tri([A, B, C], out, front); tri([A, C, D], out, front);
    }
    for (const [y, s] of o.open ? [[y1, 1]] : [[y0, -1], [y1, 1]]) for (let i = 1; i + 1 < n; i++) tri([at(0, y), at(i, y), at(i + 1, y)], [0, s, 0], false);
  }

  /**
   * The matrix of each part in a pose. All angles in degrees, forward above 0:
   *   { up: m by which the whole is raised, lean: of the body, nod and look: of the head,
   *     armL, armR: [forward, outward], foreL, foreR: the bend of the elbow, legL, legR: [forward, outward], shinL, shinR: the bend of the knee,
   *     seat: 'chair' (the skirt is a lap) or 'horse' (it lies on either thigh) }
   */
  function matrices(pose) {
    const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), about = (m, [x, y, z], fwd, out, turn) => {
      const r = m.clone().multiply(T(x, y, z));
      if (turn) r.multiply(new THREE.Matrix4().makeRotationY(rad(turn)));
      if (out) r.multiply(new THREE.Matrix4().makeRotationZ(rad(out)));
      if (fwd) r.multiply(new THREE.Matrix4().makeRotationX(rad(-fwd)));
      return r.multiply(T(-x, -y, -z));
    };
    const J = JOINTS, root = T(0, pose.up || 0, 0), body = about(root, [0, J.hip, 0], -(pose.lean || 0)), out = { root, body, cloak: body, skirt: root, head: about(body, [0, J.neck, 0], -(pose.nod || 0), 0, pose.look) };
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const arm = pose['arm' + side] || [0, 0], leg = pose['leg' + side] || [0, 0];
      out['arm' + side] = about(body, [s * J.arm[0], J.arm[1], 0], arm[0], s * arm[1]);
      out['fore' + side] = about(out['arm' + side], [s * J.arm[0], J.elbow, 0], pose['fore' + side] || 0);
      out['leg' + side] = about(root, [s * J.leg[0], J.leg[1], 0], leg[0], s * leg[1]);
      out['shin' + side] = about(out['leg' + side], [s * J.leg[0], J.knee, 0], -(pose['shin' + side] || 0));
    }
    return out;
  }

  /** Common poses, to be changed with Object.assign. */
  const POSES = {
    stand: {},
    /** On a seat whose top is `up` + 0.76 m high. */
    sit: { seat: 'chair', legL: [90, 3], legR: [90, 3], shinL: 90, shinR: 90, armL: [22, 3], armR: [22, 3], foreL: 58, foreR: 58 },
    ride: { seat: 'horse', legL: [58, 20], legR: [58, 20], shinL: 50, shinR: 50, armL: [22, 4], armR: [22, 4], foreL: 62, foreR: 62, lean: 7 },
  };

  const MOVED = { legL: ['legL', 'shinL'], legR: ['legR', 'shinR'], armL: ['armL', 'foreL'], armR: ['armR', 'foreR'], handL: ['foreL'], handR: ['foreR'], skirt: ['skirt'], cloak: ['cloak'] };

  /**
   * Hands every triangle of `who` to `emit`. o: { coarse: for the many and far: boxes, and only what counts from there, with `arms` if they do; open: no lower ends;
   * whole: arms and legs in one piece, `armL` and so on, for a figure that only walks; bare: without the head; only: (part) => is it wanted;
   * local: each part from its own joint, for a mesh of its own (`origin`) }.
   */
  function draw(who, emit, pose, o) {
    o = o || {}; pose = pose || POSES.stand;
    const at = matrices(pose), J = JOINTS, wear = G.GARMENTS[who.garment || 'tunic'].blocks, sits = pose.seat, deco = who.deco ? Rome.schema.CLOTHES.TRIMS.indexOf(who.deco) : 0;
    const size = who.size && who.size !== 1 ? new THREE.Matrix4().makeScale(who.size, who.size, who.size) : null;
    const put = (b, slot, part, from, to, matrix) => {
      if (o.only && !o.only(part)) return;
      let m = matrix || at[part];
      if (o.local) { const [x, y, z] = origin(part); m = new THREE.Matrix4().makeTranslation(-x, -y, -z); } else if (size) m = size.clone().multiply(m);
      piece(b, { part, slot, from, to, at: m, who, deco, coarse: o.coarse, open: o.open }, emit);
    };
    /** A block that goes with an arm or a leg, cut at the elbow or the knee. */
    const limb = (b, slot, move) => {
      const parts = MOVED[move], leg = move === 'legL' || move === 'legR', cut = leg ? J.knee : J.elbow;
      if (leg && b.y1 > 0.5 && !o.whole) b = Object.assign({}, b, { y1: J.leg[1], high: [b.high[0] + 0.02, b.high[1] + 0.02] }); // up to the hip, which the skirt hides on one who stands
      if (parts.length === 1) put(b, slot, parts[0]);
      else if (o.whole) put(b, slot, parts[0]);
      else {
        if (!(leg && sits === 'chair') && !(o.coarse && !leg)) put(b, slot, parts[0], cut, leg && !sits ? 0.74 : undefined); // the lap hides the thighs, and the sleeve the upper arm
        put(b, slot, parts[1], undefined, cut);
      }
    };
    const skirt = (b, slot) => {
      if (!sits) return put(b, slot, 'skirt');
      if (slot !== 1) return undefined; // an apron or the like lies in the lap
      if (b.y1 > 1) put(b, slot, 'body', 0.86); // a dress that is belted high
      const w = b.high[0] < 0.36 ? 0.36 : b.high[0], fold = 0.4;
      if (sits === 'horse') { for (const s of ['L', 'R']) put({ colour: b.colour, y0: 0.56, y1: 0.93, low: [0.19, 0.2], high: [0.19, 0.21], x: s === 'L' ? 0.09 : -0.09, fold }, NARROW, 'leg' + s); return undefined; }
      put({ colour: b.colour, y0: 0.76, y1: 0.96, low: [w, 0.56], high: [w * 0.97, 0.52], z: 0.14, fold }, NARROW, 'skirt');
      if (b.y0 < 0.3) put({ colour: b.colour, y0: J.leg[1] - J.knee + 0.05, y1: 0.93, low: [w * 1.05, 0.2], high: [w * 0.97, 0.15], z: 0.4, fold: 0.8, mark: b.mark }, NARROW, 'skirt'); // and falls over the shins
      return undefined;
    };
    wear.forEach((b, i) => {
      if (!b || (o.coarse && i > 3 && !(o.arms && /^arm/.test(b.move)))) return; // the trunk, the skirt and the legs
      const move = b.move || 'body';
      if (move === 'skirt') skirt(b, i);
      else if (o.coarse && i > 12) put(b, i, move);
      else if (move === 'body' || move === 'cloak') put(b, i, move, sits ? 0.8 : undefined); else limb(b, i, move);
    });
    if (!o.bare) G.HEADS[who.head || 'short hair'].blocks.forEach((b, i) => { if (b && !(o.coarse && i > 1)) put(b, HEAD + i, 'head'); });
    if (who.holds) G.HANDS[who.holds].blocks.forEach((b, i) => { if (b) { if (MOVED[b.move]) limb(b, HAND + i, b.move); else put(b, HAND + i, 'body'); } });
    for (const b of who.more || []) put(b, b.broad ? BROAD : NARROW, b.part || 'body', b.from, b.to);
  }

  /** The joint about which a part turns, where `draw` with `local` has its origin. */
  function origin(part) {
    const J = JOINTS, s = /R$/.test(part) ? -1 : 1;
    switch (part.replace(/[LR]$/, '')) {
      case 'head': return [0, J.neck, 0];
      case 'arm': return [s * J.arm[0], J.arm[1], 0];
      case 'fore': return [s * J.arm[0], J.elbow, 0];
      case 'leg': return [s * J.leg[0], J.leg[1], 0];
      case 'shin': return [s * J.leg[0], J.knee, 0];
      default: return [0, J.hip, 0];
    }
  }

  // ---- a face, for whoever is seen from across a table ---------------------------------------------------------------
  /** Eyes, brows, nose and mouth as blocks for `more`, in the colours of `who`; the painted faces take their place (`unpainted`). */
  function face(who) {
    const darker = (c, k) => new THREE.Color(hexOf(c)).multiplyScalar(k).getHex(), skin = who.skin || PLAIN.skin, hair = who.hair || PLAIN.hair, z = 0.112;
    const b = (x, y0, y1, w, d, at, hex) => ({ colour: 'skin', part: 'head', x, y0, y1, low: [w, d], high: [w, d], z: at, hex, unpainted: true }), out = [];
    for (const s of [-1, 1]) out.push(b(s * 0.045, 1.572, 1.59, 0.036, 0.012, z, P.woolWhite), b(s * 0.043, 1.571, 1.59, 0.015, 0.014, z + 0.001, P.hairDark), b(s * 0.046, 1.6, 1.611, 0.048, 0.016, z + 0.001, darker(hair, 0.85)));
    out.push({ colour: 'skin', part: 'head', y0: 1.52, y1: 1.585, low: [0.034, 0.05], high: [0.02, 0.014], z: 0.108, hex: darker(skin, 0.97), unpainted: true }, b(0, 1.483, 1.494, 0.055, 0.012, 0.1, darker(skin, 0.55)));
    return out;
  }

  // ---- what is drawn on the cloth --------------------------------------------------------------------------------------
  /**
   * What is drawn on the cloth. `q`: metres from the middle of the block across, up from its foot, and front to back, and down from
   * its top; `k`: colour class, mark, depth of the folds, and 1 on the front or the back of the figure. x: how much of the trim's
   * colour is seen here, y: light.
   */
  const GLSL_MARK = `
    float npcLine(float d, float w, float s) { return 1.0 - smoothstep(w - s, w + s, abs(d)); }
    vec2 npcMark(vec4 q, vec4 k, float phase) {
      float m = k.y, trim = 0.0, light = 1.0, across = k.w > 0.5 ? q.x : q.z;
      float s = max(fwidth(q.x) + fwidth(q.z), 0.002), t = max(fwidth(q.y), 0.002);
      if (k.z > 0.0) { // folds: they fall straight, a little aslant, and are lost in the distance
        float f = across * 62.0 + q.y * 5.0 + phase * 3.0;
        float deep = 0.5 + 0.35 * sin(f) + 0.15 * sin(f * 1.73 + 1.0);
        light = 1.0 - 0.42 * k.z * (1.0 - deep) * (1.0 - smoothstep(0.6, 2.4, fwidth(f)));
      }
      if (m < 0.5) return vec2(0.0, light);
      if ((m < 1.5 || abs(m - ${M.both}.0) < 0.5) && k.w > 0.5) trim = npcLine(abs(q.x) - 0.095, 0.013, s);
      if (abs(m - ${M.broad}.0) < 0.5 && k.w > 0.5) trim = npcLine(abs(q.x) - 0.07, 0.032, s);
      if (abs(m - ${M.hem}.0) < 0.5 || abs(m - ${M.both}.0) < 0.5) trim = max(trim, npcLine(q.y - 0.045, 0.016, t));
      if (abs(m - ${M.border}.0) < 0.5) trim = 1.0 - smoothstep(0.045 - t, 0.045 + t, q.y);
      if (abs(m - ${M.patched}.0) < 0.5) {
        vec2 c = floor(vec2(across, q.y) / vec2(0.13, 0.15) + phase * 3.1);
        trim = step(0.86, fract(sin(dot(c, vec2(12.99, 78.23)) + phase) * 437.5)) * 0.8;
      }
      if (abs(m - ${M.checked}.0) < 0.5) {
        vec2 c = abs(fract(vec2(across, q.y) / 0.13) - 0.5) * 0.13;
        trim = 0.75 * max(npcLine(c.x, 0.014, s), npcLine(c.y, 0.014, t)) * (1.0 - smoothstep(0.02, 0.05, max(s, t)));
      }
      if (abs(m - ${M.banded}.0) < 0.5) trim = npcLine(abs(q.y - 0.12) - 0.035, 0.014, t);
      if (abs(m - ${M.band}.0) < 0.5) trim = max(k.w > 0.5 ? npcLine(q.x, 0.035, s) : 0.0, npcLine(q.y - 0.03, 0.03, t) * step(0.4, q.y + q.w));
      if (abs(m - ${M.plates}.0) < 0.5) light *= 1.0 - 0.5 * npcLine(fract(q.y / 0.062) * 0.062 - 0.031, 0.007, t);
      if (abs(m - ${M.scales}.0) < 0.5) light *= 0.82 + 0.18 * sin(across * 260.0) * sin(q.y * 260.0) * (1.0 - smoothstep(0.003, 0.012, max(s, t)));
      if (abs(m - ${M.straps}.0) < 0.5) light *= 1.0 - 0.6 * npcLine(fract(across / 0.055) * 0.055 - 0.0275, 0.007, s);
      return vec2(trim, light);
    }`;

  const SHOWS = 'varying vec4 vQ; flat varying vec4 vK; flat varying vec3 vTrim;', SKINNED = 'varying vec2 vSkinAt; flat varying float vSkinLayer;';
  const skins = () => (S && S.on ? S : null);

  /**
   * Lets a shader of three.js draw marks, folds and skins on what a Pen has made. It has to be called when the material's program is made, and the
   * material needs `userData.skins` and `skins()` in its cache key: `material` sees to all that.
   */
  function paint(shader) {
    const skin = skins();
    if (skin) Object.assign(shader.uniforms, skin.uniforms || { uSkins: skin.texture });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aQ; attribute vec4 aK; ${SHOWS} ${skin ? `attribute vec3 aSkin; ${SKINNED}` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vQ = aQ; vK = vec4(0.0, aK.yzw);
      vTrim = pow(floor(mod(vec3(aK.x) / vec3(65536.0, 256.0, 1.0), 256.0)) / 255.0, vec3(2.2)); // the colour of the trim, in one number
      ${skin ? 'vSkinAt = aSkin.xy; vSkinLayer = aSkin.z - 1.0; if (aSkin.z < -0.5) transformed = vec3(0.0);' : ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${SHOWS}\n${GLSL_MARK}\n${skin ? SKINNED + skin.GLSL.paint : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 onCloth = npcMark(vQ, ${skin ? 'vec4(vK.xy, vSkinLayer < -0.5 ? vK.z : 0.0, vK.w)' : 'vK'}, 0.0); // the folds are in the picture, where there is one
      diffuseColor.rgb = mix(diffuseColor.rgb, vTrim, onCloth.x) * onCloth.y;
      ${skin ? 'diffuseColor.rgb = npcPainted(diffuseColor.rgb, vec3(vSkinAt, vSkinLayer), vK.z > 0.0 ? 0.45 + 0.55 * vK.z : vSkinLayer < 1.5 ? 0.6 : 1.0);' : ''}`);
  }

  /** Has `material` painted, besides what `more(shader)` does; `key` tells its program from others. */
  function painted(material, key, more) {
    material.userData.skins = true; // made again when they are switched on or off (render/skins.js)
    material.customProgramCacheKey = () => key + (skins() ? '-skins' : '');
    material.onBeforeCompile = (shader) => { paint(shader); if (more) more(shader); };
    return material;
  }
  /** The material of whoever is made with a Pen. */
  const material = (key, more, o) => painted(new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true, flatShading: true }, o)), key || 'rome-person', more);

  /** Collects figures, and flat faces besides, for one mesh. `also`: further attributes, { name: [size, (t, corner) => its numbers] }. */
  class Pen {
    constructor(also) { this.also = also || {}; this.size = { aQ: 4, aK: 4 }; this.data = { position: [], normal: [], color: [], aQ: [], aK: [], aSkin: [] }; for (const name in this.also) { this.data[name] = []; this.size[name] = this.also[name][0]; } this._c = new THREE.Color(); }
    /** One triangle as `draw` gives it; what is no part of a figure has no q, k and skin. */
    put(t, trim) {
      const D = this.data, c = this._c.set(t.hex).toArray();
      t.p.forEach((p, i) => {
        D.position.push(...p); D.normal.push(...t.n); D.color.push(...c);
        Pen.marks(t, i, trim, D);
        for (const name in this.also) D[name].push(...this.also[name][1](t, i));
      });
    }
    /** The numbers for `paint` of corner `i` of `t`, into the lists aQ, aK and aSkin of `D`; the layer of a skin plus one, so that nothing is 0. */
    static marks(t, i, trim, D) {
      if (!t.k) { D.aQ.push(0, 0, 0, 0); D.aK.push(0, 0, 0, 0); D.aSkin.push(0, 0, 0); return; }
      D.aQ.push(...t.q[i]); D.aK.push(trim || 0, ...t.k); const s = t.skin[i]; D.aSkin.push(s[0], s[1], s[2] + 1);
    }
    /** Something else in the same mesh: a geometry with colours. */
    add(g) {
      const D = this.data, n = g.attributes.position.count;
      for (const name of ['position', 'normal', 'color']) for (const v of g.attributes[name].array) D[name].push(v);
      for (let i = 0; i < n; i++) Pen.marks({}, i, 0, D);
      return this;
    }
    person(who, pose, o) { const trim = dye('trim', who); draw(who, (t) => this.put(t, trim), pose, o); return this; }
    geometry() {
      const g = new THREE.BufferGeometry();
      for (const name in this.data) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this.data[name]), this.size[name] || 3));
      return g;
    }
  }
  const geometry = (who, pose, o) => new Pen().person(who, pose, o).geometry();

  /**
   * One of those who sit in the stands, facing +z, the step they sit on at y 0: what the three games fill their rows with, thousands at once.
   * `emit` gets the triangles with `light`, the shade of a small figure from its side; the arms are parts of their own and turn about SHOULDER. `arms`: also on those
   * who are drawn with little.
   */
  const STANDS = { up: -0.76, seat: 'chair', legL: [90, 0], legR: [90, 0], shinL: 90, shinR: 90 }, SHOULDER = JOINTS.arm[1] + STANDS.up;
  function spectator(who, detailed, emit, arms) {
    draw(who, (t) => {
      if (t.n[1] < -0.9) return; // nobody sees them from below
      const [, y, z] = t.n;
      emit(Object.assign(t, { light: y > 0.7 ? 1 : z > 0.7 ? 0.86 : z < -0.7 ? 0.66 : 0.76 }));
    }, STANDS, detailed ? {} : { coarse: true, open: true, arms });
  }

  /** Who sits in the emperor's box at the games, and who stands round it: Severus is away in Britain. */
  const togate = (tunic, head, hair) => ({ garment: 'toga', head, hair, tunic, cloak: 'woolWhite', skin: 'skinLight' });
  const COURT = {
    caracalla: togate('factionBlue', 'beard', 'hairDark'), geta: togate('factionGreen', 'short hair', 'hairBrown'), // each for his own colour in the Circus
    domna: { garment: 'stola and mantle', head: 'waved hair', tunic: 'woolOchre', cloak: 'woolWhite', skin: 'skinLight' },
    page: { garment: 'long-sleeved tunic', tunic: 'woolUndyed', trim: 'woolBrown', skin: 'skinLight' }, server: { garment: 'tunic', tunic: 'woolWhite' },
    guard: { garment: 'plate armour', head: 'helmet', holds: 'shield and spear', tunic: 'tunicRed' },
  };

  Rome.person = { COURT, JOINTS, PARTS, POSES, SHOULDER, GLSL_MARK, hexOf, dye, markOf, piece, matrices, origin, draw, layerOf, face, paint, painted, material, Pen, geometry, spectator };
})(window.Rome);
