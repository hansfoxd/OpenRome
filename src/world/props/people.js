/**
 * People set down as props: they stand, sit or lie where they are put and never walk.
 * They wear what the crowd wears: the shapes are those of render/garments.js, the choice of clothes
 * that of world/wardrobe.js. But their arms and legs bend at the elbow, the hip and the knee, which the crowd's shader does
 * not do, and stripes and hems are laid on as strips. The `person` of an entry in plan/propkinds.js says who somebody is, how
 * they hold themselves and what they carry:
 *   sort   one of Rome.wardrobe.SORTS; without one it follows from `wear`: 'tunic' (default) | 'toga' | 'long' | 'towel' | 'soldier' | 'officer'
 *   garment, head, trim, trimColour   in place of what the sort would choose, by the names in plan/schema.js CLOTHES
 *   body   one of BODY (default 'stand'); arms: [left, right], each one of ARMS (default 'down')
 *   has    names of THINGS
 *   tunic, cloak, veil, apron   a palette key: that garment, in that colour; cloak false: never one
 *   mouth  what it does, a key of WAYS in render/mouths.js; at rest without it
 *   woman, old, child, beard, bald, size, lean, nod and look (degrees forward, and aside)
 * With the skins on they are painted as the crowd is (render/skins.js): the corners say here where in the pictures they lie.
 * `Rome.propPeople.draw(mb, person, look)` draws one of LOOKS sets of clothes, hair and skin (1 to LOOKS).
 */
(function (Rome) {
  'use strict';

  const N = Rome.person, J = N.JOINTS;
  const HIP = 0.84, THIGH = 0.4, SHIN = 0.44, SHOULDER = J.arm[1], UPPER = J.arm[1] - J.elbow, FORE = J.elbow - J.hand; // the legs bend a little lower than those of render/person.js
  const rad = (deg) => (deg * Math.PI) / 180;

  const S = Rome.skins, G = Rome.garments, W = Rome.wardrobe, HEADWEAR = /cap|hat|hood|veil|scarf|turban|helmet|wolf/;
  const SKINS = [1, 0, 1, 2, 0, 1, 1, 0, 2, 1]; // of each look: render/garments.js SKIN and HAIR
  const HAIRS = [0, 4, 0, 0, 1, 0, 4, 2, 0, 4];
  const SIZES = [1, 1.03, 0.97, 1.01, 0.98, 1.04, 0.99, 1.02, 1, 0.96];
  const LOOKS = Rome.propKinds.LOOKS;

  /** How an arm is held, degrees: the upper arm forward and outward, the bend of the elbow, and the forearm turned inward.
   *  Of an arm that is held up, `outward` below 0 is away from the head. */
  const ARMS = {
    down: [3, 4, 10, 0], talk: [32, 12, 72, -12], open: [22, 12, 70, -18], folded: [24, 0, 88, 72], hip: [-22, 42, 78, 88],
    raised: [122, -20, 18, 0], point: [84, 4, 4, 0], wave: [152, -24, 22, 0], pray: [16, 24, 118, -10], hold: [14, 2, 78, 18], low: [18, 4, 34, 8],
    shoulder: [62, 34, 128, 10], head: [158, 24, 26, 0], mouth: [44, 2, 112, 26], pipe: [42, 10, 104, 26], lap: [26, 4, 52, 28], staff: [40, 12, 62, -6],
    prop: [-34, 14, 8, 0], work: [52, 6, 40, 10], strike: [96, 18, 78, 0], tight: [6, 2, 104, 34],
  };

  /** Each body: the height of the hip and how far it is moved forward, and for each leg
   *  [thigh forward, outward, bend of the knee, shin turned inward], in degrees. */
  const BODY = {
    stand: { hip: HIP, legs: [[3, 3, 0], [-3, 3, 0]] },
    step: { hip: HIP - 0.02, legs: [[16, 3, 8], [-12, 3, 4]] },
    lean: { hip: HIP - 0.03, z: -0.13, tilt: -9, legs: [[-2, 4, 0], [34, 2, 62]] }, // back against a wall behind
    stool: { hip: 0.5, legs: [[88, 6, 90], [86, 8, 78]], seat: true },
    edge: { hip: 0.07, z: -0.2, legs: [[86, 6, 88], [84, 9, 72]] }, // on what the prop is set on; the shins hang over the front
    ground: { hip: 0.1, z: -0.12, legs: [[90, 48, 0, 128], [82, 48, 0, 128]], cross: true },
    kneel: { hip: 0.46, legs: [[10, 5, 98], [10, 5, 98]] },
    squat: { hip: 0.5, legs: [[84, 8, 86], [6, 5, 94]] }, // one knee on the ground
    lie: { hip: HIP, flat: true, legs: [[4, 6, 6], [10, 8, 22]] },
  };

  const m = () => new THREE.Matrix4();
  const move = (x, y, z) => m().makeTranslation(x, y, z);
  const pitch = (deg) => m().makeRotationX(rad(-deg)); // above 0: what hangs down swings forward
  const roll = (deg) => m().makeRotationZ(rad(deg));
  const yaw = (deg) => m().makeRotationY(rad(deg));
  const v = new THREE.Vector3();

  /** A Shaper whose shapes are placed by a matrix. Inside it a figure looks to +Z, as the crowd's does, with its left at +X. */
  class Figure extends Rome.propkit.Shaper {
    constructor(mb, root) {
      super(mb);
      this.root = this.at = root;
      this.floor = -1e3; // no darkening of the lowest corners: some hang below what they sit on
      this.woman = false;
      this.looks = S.faceOf(false, 0); // the number of the face
      this.beard = S.beardOf(); // and of a beard, with the mouth in it
      this.own = 0; // keeps their mouths apart (render/mouths.js)
    }

    /** The picture that what is drawn in `key` is painted with; none for what has a texture of the city's. */
    layer(key, drape) {
      if (Rome.textures.of(key).layer >= 0) return undefined;
      const l = S.ofKey(key), L = S.LAYERS;
      return l < 0 ? undefined : l === L.curls && this.woman ? L.waves : l === L.wool && drape ? L.mantle : l;
    }

    face(pts, from, key, skin = this.layer(key)) {
      const put = (p) => { const q = v.fromArray(p).applyMatrix4(this.at).toArray(); for (let k = 3; k < p.length; k++) q[k] = p[k]; return q; }; // the fourth number: how light the corner is; the sixth and seventh: where in its picture
      super.face(pts.map(put), put(from), key, skin);
    }

    /** Draws with `matrix` after the present one. */
    within(matrix, fn) {
      const was = this.at;
      this.at = was.clone().multiply(matrix);
      fn();
      this.at = was;
    }

    /**
     * Block `b` of render/garments.js, in slot `slot`, in the colour `key`, with its decoration `mark` in the colour `trim`.
     * `foot`: the lowest it may hang; `deep`: so much deeper at the foot.
     */
    cloth(b, slot, key, mark, trim, foot, deep) {
      const ring = G.ringOf(slot), n = ring.length, y0 = Math.max(b.y0, foot === undefined ? -9 : foot), high = b.y1 - b.y0;
      if (b.y1 - y0 < 0.03) return;
      const at = (i, y, out) => { // corner i of the outline at height y, `out` m proud of it
        const u = (y - b.y0) / high, [x, z] = ring[(i + n) % n], mixed = (k) => b.low[k] + (b.high[k] - b.low[k]) * u;
        return [(b.x || 0) + (b.dx || 0) * u + x * (mixed(0) + 2 * out), y, (b.z || 0) + (b.dz || 0) * u + z * (mixed(1) + (deep || 0) * (1 - u) + 2 * out)];
      };
      const mid = at(0, (y0 + b.y1) / 2, 0).map((_, k) => (k === 1 ? (y0 + b.y1) / 2 : ring.reduce((s, r, i) => s + at(i, (y0 + b.y1) / 2, 0)[k], 0) / n));
      const shade = (i, p, low) => { if (b.fold) p.push(1 - (i % 2 ? 0.34 : 0.05) * b.fold * (low ? 1 : 0.6)); return p; }; // folds
      const layer = this.layer(key, slot > 7 && slot < 11), head = slot >= G.SLOTS.garment && slot < G.SLOTS.garment + G.SLOTS.head && /^skin/.test(key), beard = slot === G.SLOTS.garment + 3 && /^hair/.test(key);
      for (let i = 0; i < n; i++) {
        const front = (head || beard) && ring[i][1] + ring[(i + 1) % n][1] > 0.1 && (head || mid[2] > 0.05); // the face lies on the front of the head
        const on = (p, k) => { if (layer !== undefined) { const [s, t] = front ? S.front(p[0], p[1]) : S.side(b, layer, k / n, p[1]); p[4] = 0; p[5] = front ? s + Rome.mouths.OWN * this.own : s; p[6] = t; } return p; };
        this.face([on(shade(i, at(i, y0, 0), true), i), on(shade(i + 1, at(i + 1, y0, 0), true), i + 1), on(shade(i + 1, at(i + 1, b.y1, 0)), i + 1), on(shade(i, at(i, b.y1, 0)), i)], mid, key, front ? (beard ? this.beard : this.looks) : layer);
      }
      this.face(ring.map((_, i) => at(i, b.y1, 0)), mid, key);
      this.face(ring.map((_, i) => at(i, y0, 0)), mid, key);
      const M = G.MARKS, band = (a, c, k) => { if (a >= y0) for (let i = 0; i < n; i++) this.face([at(i, a, 0.005), at(i + 1, a, 0.005), at(i + 1, c, 0.005), at(i, c, 0.005)], mid, k); };
      const upright = (x, w) => { // a stripe down the front, and one down the back
        for (const side of n === 8 ? [2, 6] : [1, 3]) {
          const row = (y) => { const p = at(side, y, 0.006); return [[x - w / 2, y, p[2]], [x + w / 2, y, p[2]]]; }, [p, q] = row(y0), [r, t] = row(b.y1);
          this.face([p, q, t, r], [x, mid[1], mid[2]], trim);
        }
      };
      if (mark === M.stripes || mark === M.both) for (const x of [-0.075, 0.075]) upright(x, 0.026);
      if (mark === M.broad) for (const x of [-0.055, 0.055]) upright(x, 0.055);
      if (mark === M.hem || mark === M.both || mark === M.checked) band(b.y0 + 0.03, b.y0 + 0.06, trim);
      if (mark === M.banded) for (const y of [0.07, 0.14]) band(b.y0 + y, b.y0 + y + 0.028, trim);
      if (mark === M.border) band(b.y0 + 0.001, b.y0 + 0.045, trim);
      if (mark === M.band) { upright(0, 0.07); band(b.y0 + 0.001, b.y0 + 0.05, trim); }
      if (mark === M.plates) for (let y = b.y0 + 0.06; y < b.y1 - 0.03; y += 0.075) band(y, y + 0.012, 'leatherDark');
      if (mark === M.straps) for (const x of [-0.07, 0, 0.07]) if (n === 8) upright(x, 0.012);
      if (mark === M.patched) for (const [x, y] of [[-0.05, 0.3], [0.06, 0.6]]) this.box(x, y0 + (b.y1 - y0) * y, at(n === 8 ? 2 : 1, y0 + (b.y1 - y0) * y, 0)[2] - 0.004, 0.08, 0.09, 0.012, trim);
    }

    /** A box by its middle, as the crowd's parts are written. */
    block(x, y, z, sx, sy, sz, key) { this.box(x, y - sy / 2, z, sx, sy, sz, key); }
  }

  // ---------------------------------------------------------------- what they carry
  // Each is called with the figure `s` and `p`: { l, r } the hands and `ground`, all in the frame of the upper body.

  const pole = (s, h, ground, top, t, key) => s.bar([h[0], ground, h[2]], [h[0], top, h[2]], t, key);
  const mid = (p) => p.l.map((a, i) => (a + p.r[i]) / 2);
  const jar = (s, x, y, z, k, key) => s.turn(x, y, z, [[0.03 * k, 0], [0.13 * k, 0.16 * k], [0.13 * k, 0.28 * k], [0.05 * k, 0.4 * k], [0.07 * k, 0.46 * k]], 7, key);

  const THINGS = {
    staff: (s, p) => pole(s, p.r, p.ground, 1.45, 0.035, 'timber'),
    stick: (s, p) => pole(s, p.r, p.ground, p.r[1] + 0.06, 0.035, 'timber'),
    crook(s, p) { pole(s, p.r, p.ground, 1.75, 0.035, 'timber'); s.bar([p.r[0], 1.74, p.r[2]], [p.r[0], 1.86, p.r[2] + 0.12], 0.035, 'timber'); s.bar([p.r[0], 1.86, p.r[2] + 0.12], [p.r[0], 1.74, p.r[2] + 0.2], 0.035, 'timber'); },
    hoe(s, p) { pole(s, p.r, p.ground, 1.5, 0.035, 'timber'); s.block(p.r[0], p.ground + 0.03, p.r[2] + 0.09, 0.16, 0.03, 0.2, 'armourIron'); },
    broom(s, p) { const [x, , z] = mid(p); s.bar([x, p.ground + 0.2, z + 0.28], [x, 1.35, z - 0.06], 0.035, 'timber'); s.bar([x, p.ground + 0.01, z + 0.36], [x, p.ground + 0.28, z + 0.26], [0.26, 0.07], 'hay'); },
    spear(s, p) { pole(s, p.r, p.ground, 1.95, 0.035, 'timber'); s.turn(p.r[0], 1.95, p.r[2], [[0.035, 0], [0.03, 0.06], [0, 0.22]], 4, 'armourIron'); },
    spear_up(s, p) { s.bar([p.r[0], p.r[1] - 0.95, p.r[2] - 0.12], [p.r[0], p.r[1] + 0.85, p.r[2] + 0.1], 0.035, 'timber'); s.turn(p.r[0], p.r[1] + 0.84, p.r[2] + 0.1, [[0.035, 0], [0.03, 0.06], [0, 0.22]], 4, 'armourIron'); },
    cornu(s, p) { // round the right shoulder: from the mouth down, behind the back and over the head, the bell to the front
      const c = [-0.27, 1.42, 0.02], R = 0.5, at = (a) => [c[0], c[1] + Math.sin(a) * R, c[2] + Math.cos(a) * R], N = 11, from = -0.35, step = 0.44;
      s.bar([0, 1.5, 0.13], [-0.2, 1.36, 0.42], 0.022, 'bronze'); s.bar([-0.2, 1.36, 0.42], at(from), 0.024, 'bronze');
      for (let i = 0; i < N; i++) s.bar(at(from - i * step), at(from - (i + 1) * step), 0.026 + i * 0.003, 'bronze');
      const e = at(from - N * step); s.within(move(e[0], e[1], e[2]).multiply(pitch(-78)), () => s.turn(0, -0.03, 0, [[0.03, 0], [0.05, 0.12], [0.12, 0.22]], 8, 'bronze'));
      s.bar([c[0], c[1] - R, c[2]], [c[0], c[1] + R, c[2]], 0.03, 'timber'); void p;
    },
    wicker_shield: (s, p) => s.within(move(p.l[0] - 0.02, p.l[1], p.l[2] + 0.06), () => { s.loft([[0, 0, 0.36, 0.36], [0.05, 0, 0.33, 0.33], [0.1, 0, 0.09, 0.09]], 10, 'hay'); s.loft([[-0.02, 0, 0.375, 0.375], [0.02, 0, 0.375, 0.375]], 10, 'wood_weathered'); }),
    wooden_sword: (s, p) => { s.bar([p.r[0], p.r[1] - 0.06, p.r[2] - 0.05], [p.r[0], p.r[1] + 0.06, p.r[2] + 0.05], 0.04, 'timber'); s.bar([p.r[0], p.r[1] + 0.07, p.r[2] + 0.06], [p.r[0], p.r[1] + 0.42, p.r[2] + 0.36], [0.075, 0.03], 'wood_weathered'); s.bar([p.r[0] - 0.08, p.r[1] + 0.07, p.r[2] + 0.06], [p.r[0] + 0.08, p.r[1] + 0.07, p.r[2] + 0.06], 0.04, 'timber'); },
    sword_side(s) { s.bar([-0.27, 1.0, 0.02], [-0.31, 0.5, -0.12], [0.03, 0.06], 'leatherDark'); s.block(-0.265, 1.07, 0.04, 0.05, 0.14, 0.05, 'bronze'); s.bar([-0.24, 1.0, 0.1], [0.12, 1.42, 0.16], [0.035, 0.012], 'leatherDark'); },
    shield(s, p) { for (const [a, w] of [[-0.17, -26], [0, 0], [0.17, 26]]) s.within(move(p.l[0] + 0.04, p.ground + 0.62, p.l[2] + 0.14 - Math.abs(a) * 0.23).multiply(move(a, 0, 0)).multiply(yaw(w)), () => s.block(0, 0, 0, 0.19, 1.02, 0.035, 'legionRed')); s.block(p.l[0] + 0.04, p.ground + 0.64, p.l[2] + 0.17, 0.13, 0.16, 0.06, 'bronze'); },
    sword: (s) => { s.bar([-0.24, 0.92, -0.02], [-0.25, 0.48, -0.06], [0.03, 0.06], 'leatherDark'); s.block(-0.24, 0.98, -0.01, 0.05, 0.14, 0.05, 'bronze'); },
    standard(s, p) { pole(s, p.r, p.ground, 2.6, 0.045, 'timber'); s.block(p.r[0], 2.12, p.r[2] + 0.04, 0.5, 0.5, 0.02, 'legionRed'); s.bar([p.r[0] - 0.28, 2.4, p.r[2] + 0.02], [p.r[0] + 0.28, 2.4, p.r[2] + 0.02], 0.035, 'bronze'); s.block(p.r[0], 2.68, p.r[2], 0.14, 0.16, 0.14, 'bronze_gilt'); },
    bucket(s, p) { s.turn(p.r[0], p.r[1] - 0.42, p.r[2], [[0.1, 0], [0.14, 0.27], [0.12, 0.27], [0.11, 0.2]], 8, 'hemp'); for (const a of [-1, 1]) s.bar([p.r[0] + a * 0.13, p.r[1] - 0.16, p.r[2]], [p.r[0], p.r[1], p.r[2]], 0.018, 'leatherDark'); },
    axe(s, p) { s.bar([p.l[0], p.l[1] - 0.1, p.l[2]], [p.l[0] - 0.02, 1.62, p.l[2] - 0.2], 0.035, 'timber'); s.block(p.l[0] - 0.02, 1.56, p.l[2] - 0.12, 0.03, 0.12, 0.2, 'armourIron'); },
    fasces(s, p) { const a = [p.l[0], p.l[1] - 0.12, p.l[2] + 0.02], b = [p.l[0] - 0.02, 1.86, p.l[2] - 0.2]; s.bar(a, b, 0.11, 'timber'); for (const k of [0.2, 0.5, 0.8]) { const at = (u) => a.map((c, i) => c + (b[i] - c) * u); s.bar(at(k), at(k + 0.05), 0.125, 'legionRed'); } },
    basket: (s, p) => { const c = mid(p); s.basket(c[0], c[1] - 0.06, c[2] + 0.1, 0.2, 0.18); s.heap(c[0], c[1] + 0.05, c[2] + 0.1, 0.13, 6, 0.05, ['woolOchre', 'woolRed', 'crop_green']); },
    basket_hip(s) { s.basket(0.36, 0.9, 0.04, 0.17, 0.2); s.heap(0.36, 1.05, 0.04, 0.1, 5, 0.05, ['crop_green', 'woolOchre']); },
    jar_head(s) { s.turn(0, 1.72, 0, [[0.09, 0], [0.09, 0.04]], 7, 'woolUndyed'); jar(s, 0, 1.75, 0, 1, 'terracotta'); },
    amphora(s) { s.within(move(-0.2, 1.52, -0.04).multiply(pitch(82)), () => s.turn(0, -0.42, 0, [[0.02, 0], [0.12, 0.25], [0.13, 0.55], [0.05, 0.68], [0.06, 0.82]], 7, 'terracotta')); },
    sack: (s) => s.within(move(-0.02, 1.36, -0.24), () => { s.block(0, 0, 0, 0.6, 0.3, 0.3, 'hemp'); s.block(0.34, 0.02, 0, 0.1, 0.16, 0.14, 'hemp'); }),
    load(s) { s.block(0, 1.12, -0.23, 0.36, 0.44, 0.22, 'crowdLoad'); s.block(0, 1.4, -0.23, 0.3, 0.12, 0.2, 'hemp'); },
    crate: (s, p) => { const c = mid(p); s.tub(c[0], c[1] - 0.06, c[2] + 0.14, 0.5, 0.26, 0.32, 0.03, 'wood_weathered', 'crowdLoad', 0.75); },
    tray: (s, p) => { const c = mid(p); s.tub(c[0], c[1] - 0.01, c[2] + 0.12, 0.56, 0.05, 0.34, 0.02, 'wood_weathered', null); s.heap(c[0], c[1] + 0.01, c[2] + 0.12, 0.14, 7, 0.045, ['woolOchre', 'woolBrown', 'woolRed']); },
    dish: (s, p) => { const c = mid(p); s.turn(c[0], c[1], c[2] + 0.06, [[0.12, 0], [0.22, 0.03], [0.2, 0.035], [0.1, 0.015]], 9, 'bronze'); for (const x of [-0.07, 0.07]) s.turn(c[0] + x, c[1] + 0.02, c[2] + 0.06, [[0.025, 0], [0.045, 0.09], [0.035, 0.09]], 6, 'terracotta'); },
    loaves: (s, p) => { const c = mid(p); s.box(c[0], c[1], c[2] + 0.14, 0.62, 0.02, 0.36, 'wood_weathered'); for (const [x, z] of [[-0.19, 0.06], [0.01, 0.2], [0.2, 0.08]]) s.turn(c[0] + x, c[1] + 0.02, c[2] + 0.02 + z, [[0.09, 0], [0.09, 0.03], [0.05, 0.065], [0, 0.07]], 7, 'crowdLoad'); },
    cup: (s, p) => s.turn(p.r[0], p.r[1] - 0.01, p.r[2] + 0.02, [[0.025, 0], [0.045, 0.09], [0.035, 0.09]], 6, 'terracotta'),
    patera(s, p) { s.turn(p.r[0], p.r[1], p.r[2] + 0.06, [[0.05, 0], [0.12, 0.03], [0.1, 0.03]], 8, 'bronze_gilt'); },
    jug: (s, p) => jar(s, p.r[0], p.r[1] - 0.2, p.r[2] + 0.03, 0.6, 'bronze'),
    scroll(s, p) { const c = mid(p); s.within(move(c[0], c[1] + 0.05, c[2] + 0.03).multiply(pitch(-35)), () => { s.block(0, 0, 0, 0.36, 0.24, 0.01, 'woolWhite'); for (const a of [-1, 1]) s.block(a * 0.19, 0, 0, 0.045, 0.27, 0.045, 'woolUndyed'); }); },
    tablet: (s, p) => s.within(move(p.l[0] - 0.08, p.l[1] + 0.05, p.l[2] + 0.04).multiply(pitch(-60)), () => { s.block(0, 0, 0, 0.2, 0.28, 0.02, 'timber'); s.block(0, 0, 0.012, 0.16, 0.24, 0.008, 'leatherDark'); }),
    spindle(s, p) { s.bar([p.l[0], p.l[1] - 0.12, p.l[2]], [p.l[0], p.l[1] + 0.22, p.l[2]], 0.025, 'timber'); s.turn(p.l[0], p.l[1] + 0.08, p.l[2], [[0.03, 0], [0.065, 0.07], [0.02, 0.17]], 6, 'woolWhite'); s.bar(p.r, [p.r[0], p.r[1] - 0.3, p.r[2]], 0.01, 'woolWhite'); s.turn(p.r[0], p.r[1] - 0.46, p.r[2], [[0.01, 0], [0.04, 0.03], [0.012, 0.05], [0.012, 0.17]], 6, 'timber'); },
    baby(s) { s.within(move(0.03, 1.13, 0.2).multiply(roll(78)), () => { s.block(0, 0.02, 0, 0.16, 0.4, 0.15, 'woolWhite'); s.block(0, 0.29, 0, 0.12, 0.13, 0.13, 'skinLight'); }); },
    knife: (s, p) => { s.bar(p.r, [p.r[0], p.r[1] + 0.02, p.r[2] + 0.1], 0.035, 'timber'); s.block(p.r[0], p.r[1] + 0.03, p.r[2] + 0.2, 0.015, 0.13, 0.22, 'armourIron'); },
    hammer: (s, p) => { s.bar([p.r[0], p.r[1] - 0.04, p.r[2] - 0.04], [p.r[0], p.r[1] + 0.24, p.r[2] + 0.1], 0.035, 'timber'); s.block(p.r[0], p.r[1] + 0.25, p.r[2] + 0.11, 0.09, 0.09, 0.2, 'armourIron'); },
    chisel: (s, p) => s.bar([p.l[0], p.l[1] + 0.1, p.l[2]], [p.l[0] - 0.02, p.l[1] - 0.14, p.l[2] + 0.06], 0.025, 'armourIron'),
    ladle(s, p) { s.bar([p.r[0], p.r[1] + 0.05, p.r[2]], [p.r[0], p.r[1] - 0.26, p.r[2] + 0.12], 0.022, 'bronze'); s.turn(p.r[0], p.r[1] - 0.32, p.r[2] + 0.12, [[0.02, 0], [0.05, 0.05], [0.04, 0.05]], 6, 'bronze'); },
    rod(s, p) { s.bar([p.r[0], p.r[1] - 0.05, p.r[2] - 0.12], [p.r[0], p.r[1] + 0.75, p.r[2] + 1.5], 0.022, 'timber'); s.bar([p.r[0], p.r[1] + 0.75, p.r[2] + 1.5], [p.r[0], p.r[1] - 0.6, p.r[2] + 1.55], 0.006, 'woolWhite'); },
    cloth: (s, p) => s.block(p.l[0] - 0.02, p.l[1] - 0.14, p.l[2] - 0.05, 0.05, 0.34, 0.2, 'woolWhite'),
    lantern(s, p) { s.bar(p.r, [p.r[0], p.r[1] - 0.12, p.r[2]], 0.012, 'bronze'); s.turn(p.r[0], p.r[1] - 0.34, p.r[2], [[0.06, 0], [0.06, 0.02], [0.05, 0.02], [0.05, 0.18], [0.065, 0.18], [0.02, 0.23]], 7, ['bronze', 'bronze', 'lampGlow', 'bronze', 'bronze']); },
    bowl: (s, p) => s.turn(p.r[0], p.r[1], p.r[2] + 0.05, [[0.03, 0], [0.085, 0.06], [0.07, 0.06]], 7, 'timber'),
    pipes: (s, p) => { for (const h of [p.l, p.r]) s.bar([0, 1.49, 0.13], [h[0] * 1.1, h[1] - 0.06, h[2] + 0.1], 0.024, 'timber'); },
    lyre(s) { s.block(0.13, 1.06, 0.24, 0.24, 0.16, 0.06, 'crowdLoad'); for (const x of [0.03, 0.23]) s.bar([x, 1.12, 0.24], [x + (x > 0.1 ? 0.03 : -0.03), 1.46, 0.27], 0.03, 'timber'); s.bar([-0.03, 1.44, 0.27], [0.3, 1.44, 0.27], 0.025, 'timber'); for (const x of [0.09, 0.13, 0.17]) s.bar([x, 1.12, 0.26], [x, 1.44, 0.27], 0.006, 'woolWhite'); },
    mask(s) { s.block(0, 1.58, 0.14, 0.25, 0.3, 0.05, 'woolWhite'); s.block(0, 1.75, 0.08, 0.29, 0.1, 0.17, 'woolRed'); for (const x of [-0.06, 0.06]) s.block(x, 1.62, 0.168, 0.05, 0.035, 0.01, 'hairDark'); s.block(0, 1.5, 0.168, 0.1, 0.07, 0.01, 'hairDark'); },
    wreath: (s) => s.turn(0, 1.66, 0, [[0.15, 0], [0.16, 0.035], [0.13, 0.04]], 8, 'foliage_laurel'),
    felt_cap: (s) => s.turn(0, 1.69, 0, [[0.14, 0], [0.13, 0.06], [0.05, 0.15], [0, 0.17]], 7, 'woolUndyed'),
    straw_hat: (s) => s.turn(0, 1.68, 0, [[0.27, 0], [0.13, 0.05], [0.11, 0.12], [0, 0.14]], 8, 'hay'),
    helmet_closed(s) { s.block(0, 1.6, 0.01, 0.27, 0.32, 0.29, 'bronze'); s.turn(0, 1.72, 0, [[0.23, 0], [0.13, 0.04]], 8, 'bronze'); s.block(0, 1.82, 0, 0.04, 0.16, 0.34, 'bronze_dark'); for (const x of [-0.06, 0.06]) s.block(x, 1.6, 0.156, 0.06, 0.05, 0.01, 'hairDark'); },
    leather_cap: (s) => { s.block(0, 1.7, -0.005, 0.24, 0.1, 0.27, 'leatherDark'); s.bar([0, 1.64, -0.13], [0, 1.44, -0.13], [0.2, 0.03], 'leatherDark'); },
    straps(s) { for (const y of [0.92, 1, 1.08, 1.16]) s.block(0, y, 0, 0.39, 0.045, 0.23, 'leatherDark'); },
    whip: (s, p) => { s.bar(p.r, [p.r[0], p.r[1] + 0.3, p.r[2] + 0.2], 0.02, 'leatherDark'); s.bar([p.r[0], p.r[1] + 0.3, p.r[2] + 0.2], [p.r[0], p.r[1] + 0.1, p.r[2] + 0.5], 0.01, 'leatherDark'); },
    gladius: (s, p) => { s.block(p.r[0], p.r[1], p.r[2] + 0.02, 0.05, 0.05, 0.12, 'timber'); s.block(p.r[0], p.r[1] + 0.02, p.r[2] + 0.34, 0.05, 0.015, 0.5, 'armourIron'); },
    greaves: () => {}, // drawn with the legs
  };

  // ---------------------------------------------------------------- the figure

  /** What `o` has on in look 1 to LOOKS: the rows of render/garments.js and `key`, the palette key of each of its colours. */
  function dressOf(o, look) {
    const i = (((look || 1) - 1) % LOOKS + LOOKS) % LOOKS, soldier = o.wear === 'soldier' || o.wear === 'officer', has = o.has || [];
    const sort = o.sort || (o.child ? (o.woman ? 'girl' : 'boy') : o.woman ? 'townswoman' : o.wear === 'toga' ? 'citizen' : 'townsman');
    const names = Rome.schema.CLOTHES, rand = Rome.crowdgen.rng(Rome.crowdgen.hash(sort + (o.wear || '') + (o.has || '')) + i * 7919);
    const c = W.outfit(sort, rand), old = o.old || c.old;
    let garment = names.GARMENTS[c.dress[0]], head = names.HEADS[c.dress[1]];
    if (o.wear === 'towel') garment = o.woman ? "woman's towel" : 'towel';
    else if (soldier) { garment = o.wear === 'officer' ? "officer's armour" : i % 2 ? 'mail armour' : 'plate armour'; head = o.wear === 'officer' ? 'crested helmet' : 'helmet'; } else if (o.wear === 'long' && !o.woman) garment = 'long dress';
    else if (o.wear === 'toga' && !/toga/.test(garment)) garment = 'toga';
    else if (o.apron) garment = o.woman ? 'dress and apron' : 'tunic and apron';
    else if (o.cloak) garment = o.woman ? (o.veil ? 'stola and mantle' : 'dress and shawl') : 'tunic and cloak';
    else if (o.cloak === false && /cloak|mantle|shawl/.test(garment)) garment = o.woman ? 'long dress' : 'tunic';
    if (o.garment) garment = o.garment;
    if (soldier) c.look[1] = names.WOOLS.indexOf('red');
    if (o.veil) head = 'veil';
    else if (has.some((t) => COVERS.has(t)) || o.wear === 'towel') { if (HEADWEAR.test(head)) head = o.woman ? 'hair in a bun' : 'short hair'; }
    if (o.beard) head = o.bald ? 'bald with a beard' : 'beard';
    else if (o.bald) head = 'bald';
    if (o.head) head = o.head;
    const trim = soldier ? 'woolBrown' : o.apron || (o.trimColour ? G.WOOL[names.WOOLS.indexOf(o.trimColour)] : G.WOOL[c.dress[3] % 16]);
    const own = [G.SKIN[SKINS[i]], G.HAIR[old ? 3 : HAIRS[i]], o.tunic || (soldier ? (o.wear === 'officer' ? 'woolWhite' : 'tunicRed') : G.WOOL[c.look[0]]), o.cloak || o.veil || G.WOOL[c.look[1]], trim];
    return {
      garment: G.GARMENTS[garment], head: G.HEADS[head], deco: o.trim ? names.TRIMS.indexOf(o.trim) : Math.floor(c.dress[3] / 16) % 16, trim, bare: o.wear === 'towel', woman: !!o.woman || G.WOMEN.has(garment), age: o.child ? 3 : old ? 2 : i % 2,
      key: (colour) => { const k = G.COLOURS.indexOf(colour); return k < 5 ? own[k] : G.FIXED[k - 5]; },
      veil: o.veil, size: (o.size || (o.child ? 0.64 : o.woman ? 0.94 : 1)) * SIZES[i],
    };
  }
  const COVERS = new Set(['felt_cap', 'straw_hat', 'leather_cap', 'helmet_closed', 'wreath', 'jar_head', 'mask']);

  const markOf = (b, dress) => N.markOf(b, dress.deco);

  /** Arm `side` (1 left, -1 right) held as `how`; returns where the hand is, in the frame of the upper body. */
  function arm(s, side, how, dress) {
    const [fwd, out, bend, inward] = ARMS[how || 'down'], B = dress.garment.blocks, skin = dress.key(B[6].colour), sleeve = B[side > 0 ? 13 : 14];
    const key = sleeve && dress.key(sleeve.colour), long = sleeve && sleeve.y0 < 0.99;
    const shoulder = move(side * 0.24, SHOULDER, 0).multiply(roll(side * out)).multiply(pitch(fwd));
    s.within(shoulder, () => {
      s.block(0, -UPPER / 2 + 0.02, 0, 0.1, UPPER + 0.04, 0.12, skin);
      if (sleeve) s.cloth({ y0: long ? -UPPER - 0.02 : Math.max(sleeve.y0 - SHOULDER, -UPPER), y1: 0.035, low: long ? [0.125, 0.145] : sleeve.low, high: sleeve.high, fold: 0.4 }, 6, key, long ? 0 : markOf(sleeve, dress), dress.trim);
    });
    const elbow = shoulder.multiply(move(0, -UPPER, 0)).multiply(yaw(-side * inward)).multiply(pitch(bend));
    s.within(elbow, () => {
      s.block(0, -FORE / 2 + 0.01, 0, 0.085, FORE + 0.06, 0.1, skin);
      if (long) s.cloth({ y0: -FORE + 0.06, y1: 0.05, low: sleeve.low, high: [0.125, 0.145], fold: 0.4 }, 6, key, markOf(sleeve, dress), dress.trim);
    });
    return new THREE.Vector3(0, -FORE - 0.01, 0).applyMatrix4(elbow).toArray();
  }

  /** The two legs from the hips at the present place, with the skirt, or the lap of someone who sits. */
  function legs(s, o, body, dress) {
    const B = dress.garment.blocks, skirt = B[1], long = skirt.y0 < 0.3, greaves = (o.has || []).includes('greaves');
    const cloth = dress.key(skirt.colour), leg = dress.key(B[2].colour), shoe = dress.key(B[4].colour);
    body.legs.forEach(([fwd, out, bend, inward], i) => {
      const side = i ? -1 : 1, bent = fwd > 40, back = bend - fwd > 60; // back: the shin lies on the ground behind
      const hip = move(side * 0.09, 0, 0).multiply(bent ? yaw(side * out) : roll(side * out)).multiply(pitch(fwd));
      s.within(hip, () => { s.block(0, -THIGH / 2, 0, 0.145, THIGH + 0.03, 0.155, long && bent ? cloth : leg); if (bent && !long) s.block(0, -0.15, 0, 0.19, 0.34, 0.185, cloth); });
      const knee = hip.multiply(move(0, -THIGH, 0)).multiply(roll(-side * (inward || 0))).multiply(pitch(-bend));
      s.within(knee, () => {
        const key = long && bent ? cloth : greaves ? 'bronze' : leg;
        s.cloth({ y0: -SHIN + 0.02, y1: 0.03, low: [0.11, 0.12], high: [0.135, 0.145] }, 2, key);
        if (back) s.block(0, -SHIN - 0.03, 0, 0.12, 0.16, 0.07, shoe); else s.block(0, -SHIN + 0.035, 0.045, 0.125, 0.07, 0.25, shoe);
      });
    });
    const upright = body.legs.every((l) => l[0] < 40), kneels = body.hip < 0.48 && upright;
    if (upright && !kneels) {
      const stride = Math.max(...body.legs.map((l) => Math.abs(l[0]))), deep = stride > 5 ? stride * 0.012 * (HIP - skirt.y0) : 0;
      s.within(move(0, -HIP, 0), () => {
        s.cloth(skirt, 1, cloth, markOf(skirt, dress), dress.trim, undefined, deep);
        B.forEach((b, i) => { if (b && i > 7 && i < 11 && b.move === 'skirt') s.cloth(b, i, dress.key(b.colour), markOf(b, dress), dress.trim, undefined, i === 8 && b.low[1] < 0.1 ? 0 : deep); });
      });
    } else if (kneels) s.block(0, -0.17, 0.02, 0.4, long ? 0.5 : 0.36, 0.3, cloth);
    else if (body.cross) s.block(0, 0.01, 0.12, long ? 0.62 : 0.42, 0.16, 0.36, cloth);
    else if (long && body.legs.every((l) => l[0] > 40)) { s.block(0, -0.02, 0.2, 0.4, 0.17, 0.46, cloth); s.block(0, -0.22, 0.4, 0.38, 0.4, 0.14, cloth); }
    if (o.apron && !upright) s.block(0, 0.085, 0.2, 0.3, 0.02, 0.4, o.apron);
  }

  function draw(mb, o, look) {
    const dress = dressOf(o, look), body = BODY[o.body || 'stand'], k = dress.size, has = o.has || [], B = dress.garment.blocks;
    // the props look to -Z
    const root = m().makeRotationY(Math.PI).multiply(m().makeScale(k, k, k));
    if (body.flat) root.multiply(move(0, 0.13 / k, 0.85)).multiply(m().makeRotationX(-Math.PI / 2));
    const s = new Figure(mb, root);
    s.woman = dress.woman;
    s.looks = S.faceOf(dress.woman, dress.age, o.mouth);
    s.beard = S.beardOf(o.mouth);
    s.own = look || 0;
    const hip = body.hip, z = body.z || 0, lean = (o.lean || 0) + (body.tilt || 0);
    if (body.seat) { const w = 0.38, h = hip - 0.09; s.box(0, h - 0.05, 0.02, w, 0.05, 0.34, 'wood_weathered'); s.within(move(0, 0, 0.02), () => s.legs(w - 0.08, 0.24, h - 0.05, 0.045, 'timber', 0.03)); }
    s.within(move(0, hip, z), () => legs(s, o, body, dress));

    // the upper body, written at its height when standing, bent forward or back at the hips
    s.within(move(0, hip, z).multiply(pitch(-lean)).multiply(move(0, -HIP, 0)), () => {
      const low = hip > 0.7 && !body.flat ? undefined : body.flat || hip < 0.2 ? HIP + 0.02 : HIP - 0.06; // sitting, nothing hangs below the seat
      B.forEach((b, i) => { if (b && (i === 0 || (i > 7 && i < 13 && b.move !== 'skirt'))) s.cloth(b, i, dress.key(b.colour), markOf(b, dress), dress.trim, low); });
      if (B[1].y1 > 1 && low !== undefined) s.cloth(Object.assign({}, B[1], { low: [0.4, 0.3], y0: low, fold: 0.6 }), 1, dress.key(B[1].colour)); // a dress belted high goes on down to the lap

      // the head
      const big = o.child ? 1.18 : 1;
      s.within(move(0, 1.42, 0).multiply(yaw(o.look || 0)).multiply(pitch(-(o.nod || 0))).multiply(m().makeScale(big, big, big)).multiply(move(0, -1.42, 0)), () => {
        dress.head.blocks.forEach((b, i) => { if (b) s.cloth(b, G.SLOTS.garment + i, dress.veil && b.colour === 'cloak' ? dress.veil : dress.key(b.colour), 0, dress.trim); });
        s.block(0, 1.55, 0.125, 0.035, 0.05, 0.03, dress.key('skin')); // a nose, so that one sees where they look
      });

      const arms = o.arms || [], p = { l: arm(s, 1, arms[0], dress), r: arm(s, -1, arms[1], dress) };
      p.ground = HIP - (hip - p.r[2] * Math.sin(rad(lean))) / Math.cos(rad(lean)); // under the right hand
      for (const t of has) THINGS[t](s, p);
    });
  }

  Rome.propPeople = { draw, LOOKS, ARMS, BODY, THINGS };
})(window.Rome);
