/**
 * Animals: the dogs and cats of the streets, sheep and goats at grass, hens in the farmyards, ducks on the river and pigeons on the
 * squares. One instanced mesh per kind, near the camera only, and one Points object for flocks seen
 * from far off; a kind that is not near costs no draw call. Like people (render/crowd.js) an animal is a row on rails: a straight segment from A to B starting at
 * time t0 and lasting `dur` seconds, and the vertex shader does the rest: legs swing, a grazing head goes down, a tail
 * wags, wings beat and the way of a bird in the air is an arc. The generator (world/animalgen.js) hands each animal its
 * next segment when it arrives. Parts are boxes in code, with no art files. Facing +z, feet at y 0, 1 unit = 1 m.
 *
 * Rows (4 floats each): seg1 ax ay az t0, seg2 bx by bz dur (0: standing, facing B), look coat dark scale phase,
 * pose head-down gait arc state (above 0: away and not drawn, below 0: sits, which only a cat can). `coat` and `dark` index COATS; arc is the height of a flight in metres (0: on foot).
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;

  const settings = {
    /** By kind: metres to which the mesh is drawn, how many at once, and metres to which a speck stands for it (0: none). */
    dog: { radius: 130, cap: 80, speck: 0 },
    sheep: { radius: 230, cap: 260, speck: 620 },
    goat: { radius: 230, cap: 140, speck: 620 },
    pigeon: { radius: 120, cap: 360, speck: 0 },
    cat: { radius: 90, cap: 40, speck: 0 },
    ox: { radius: 190, cap: 6, speck: 0 },
    hen: { radius: 90, cap: 40, speck: 0 },
    duck: { radius: 120, cap: 60, speck: 0 },
    specks: 900,
    repack: 0.25,
  };
  const KINDS = ['dog', 'sheep', 'goat', 'pigeon', 'cat', 'ox', 'hen', 'duck'];
  /** Coats (`look` x and y, set by world/animalgen.js). */
  const COATS = { white: 0, cream: 1, brown: 2, dark: 3, grey: 4, tan: 5, pigeon: 6, pigeonDark: 7 };
  const COLOURS = [P.woolWhite, P.woolUndyed, P.woolBrown, P.hairDark, P.muleGrey, P.dogTan, P.pigeon, P.pigeonDark];
  /** What an animal wears for a feast, the same on every one: a part whose tone is FINERY + an index of this. */
  const FINERY = 10, WORN = [P.bronze_gilt, P.foliage_laurel, P.painted_red, P.woolRose];

  // What a part does: 0 stands still, 1 and 2 legs, 3 the head and neck (goes down to graze or peck), 4 a tail, 5 a wing
  const MOVE = { none: 0, legA: 1, legB: 2, head: 3, tail: 4, wing: 5 };
  const FACES = [
    [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
    [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
    [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
    [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
    [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
    [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
  ];

  class Builder {
    constructor() { this.pos = []; this.nrm = []; this.part = []; }

    _push(p, n, tone, move, py, pz) { this.pos.push(...p); this.nrm.push(...n); this.part.push(tone, move, py, pz); }

    /** A box centred (cx, cy, cz), size (sx, sy, sz). `tone` 0 coat, 1 dark; `move` of MOVE, about (py, pz). */
    box(cx, cy, cz, sx, sy, sz, tone, move, py, pz) {
      for (const [n, quad] of FACES) {
        if (n[1] < 0 && cy < 0.5 * sy + 0.02) continue; // the sole of a foot is never seen
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const v = quad[k];
          this._push([cx + v[0] * sx / 2, cy + v[1] * sy / 2, cz + v[2] * sz / 2], n, tone, move || 0, py || 0, pz || 0);
        }
      }
    }

    /** Four legs under a body: hip height `h`, half spacing `x` across and `z` along, `w` thick. */
    legs(h, x, z, w) {
      for (const [sx, sz, m] of [[-1, 1, MOVE.legA], [1, 1, MOVE.legB], [-1, -1, MOVE.legB], [1, -1, MOVE.legA]]) {
        this.box(sx * x, h / 2, sz * z, w, h, w, 1, m, h, sz * z);
      }
    }

    /** A flat triangle, seen from above. */
    leaf(a, b, c, tone, move) { for (const p of [a, b, c]) this._push(p, [0, 1, 0], tone, move, 0, 0); }

    finish() { return { pos: new Float32Array(this.pos), nrm: new Float32Array(this.nrm), part: new Float32Array(this.part), count: this.pos.length / 3 }; }
  }

  const SHAPES = {
    dog(b) { // 0.55 m at the shoulder; 90 triangles
      b.legs(0.32, 0.08, 0.24, 0.07);
      b.box(0, 0.42, 0, 0.2, 0.24, 0.66, 0);
      b.box(0, 0.6, 0.38, 0.15, 0.2, 0.2, 0, MOVE.head, 0.5, 0.28);
      b.box(0, 0.58, 0.53, 0.08, 0.09, 0.16, 1, MOVE.head, 0.5, 0.28);
      b.box(0, 0.55, -0.42, 0.05, 0.05, 0.28, 0, MOVE.tail, 0.5, -0.3);
    },
    sheep(b) { // a fleece on thin legs
      b.legs(0.34, 0.12, 0.27, 0.07);
      b.box(0, 0.54, 0, 0.38, 0.42, 0.82, 0);
      b.box(0, 0.76, 0.46, 0.2, 0.26, 0.2, 0, MOVE.head, 0.66, 0.34);
      b.box(0, 0.8, 0.62, 0.14, 0.16, 0.24, 1, MOVE.head, 0.66, 0.34);
    },
    goat(b) { // leaner, horned, its tail up
      b.legs(0.42, 0.1, 0.25, 0.07);
      b.box(0, 0.58, 0, 0.27, 0.34, 0.74, 0);
      b.box(0, 0.82, 0.42, 0.14, 0.3, 0.17, 0, MOVE.head, 0.68, 0.32);
      b.box(0, 0.94, 0.55, 0.12, 0.14, 0.26, 0, MOVE.head, 0.68, 0.32);
      b.box(0, 1.08, 0.42, 0.13, 0.2, 0.05, 1, MOVE.head, 0.68, 0.32);
      b.box(0, 0.78, -0.4, 0.05, 0.14, 0.06, 1, MOVE.tail, 0.72, -0.37);
    },
    pigeon(b) { // a third of a metre long, a little over life size
      b.box(0, 0.115, 0.03, 0.11, 0.1, 0.14, 0);
      b.box(0, 0.115, -0.08, 0.07, 0.07, 0.1, 0);
      b.box(0, 0.2, 0.1, 0.055, 0.1, 0.06, 1, MOVE.head, 0.15, 0.08);
      b.leaf([-0.05, 0.13, -0.1], [0.05, 0.13, -0.1], [0, 0.12, -0.27], 1, 0);
      for (const s of [-1, 1]) {
        b.leaf([s * 0.05, 0.16, 0.1], [s * 0.05, 0.16, -0.1], [s * 0.36, 0.16, -0.02], 0, MOVE.wing);
        b.leaf([s * 0.05, 0.16, -0.1], [s * 0.3, 0.16, -0.12], [s * 0.36, 0.16, -0.02], 1, MOVE.wing);
      }
    },
    cat(b) { // two bodies in one mesh, on its feet and seated (tones + 2), of which one is drawn; a little over life size
      for (const [x, z, m] of [[-1, 1, MOVE.legA], [1, 1, MOVE.legB], [-1, -1, MOVE.legB], [1, -1, MOVE.legA]]) b.box(x * 0.045, 0.085, z * 0.125, 0.04, 0.17, 0.045, 0, m, 0.17, z * 0.125);
      b.box(0, 0.205, 0, 0.13, 0.12, 0.34, 0);
      b.box(0, 0.29, 0.2, 0.11, 0.1, 0.11, 0, MOVE.head, 0.23, 0.15);
      b.box(0, 0.27, 0.265, 0.055, 0.045, 0.03, 1, MOVE.head, 0.23, 0.15);
      for (const x of [-0.037, 0.037]) b.box(x, 0.355, 0.19, 0.032, 0.045, 0.025, 1, MOVE.head, 0.23, 0.15);
      b.box(0, 0.33, -0.18, 0.03, 0.24, 0.03, 0, MOVE.tail, 0.2, -0.17);
      b.box(0, 0.48, -0.18, 0.031, 0.07, 0.031, 1, MOVE.tail, 0.2, -0.17);
      b.box(0, 0.09, -0.06, 0.17, 0.18, 0.2, 2);
      b.box(0, 0.2, 0.005, 0.13, 0.19, 0.13, 2);
      for (const x of [-0.037, 0.037]) b.box(x, 0.08, 0.075, 0.04, 0.16, 0.045, 2);
      b.box(0, 0.345, 0.045, 0.11, 0.1, 0.11, 2, MOVE.head, 0.29, 0.01);
      b.box(0, 0.325, 0.11, 0.055, 0.045, 0.03, 3, MOVE.head, 0.29, 0.01);
      for (const x of [-0.037, 0.037]) b.box(x, 0.41, 0.035, 0.032, 0.045, 0.025, 3, MOVE.head, 0.29, 0.01);
      b.box(0.1, 0.018, 0.0, 0.035, 0.035, 0.24, 3);
    },
  };

  /** The ox of a sacrifice (world/processions.js): 1.4 m at the shoulder, gilded horns, a garland on its neck, a red band over its back, ribbons at its brow. */
  SHAPES.ox = (b) => {
    const [gold, leaf, red, rose] = [0, 1, 2, 3].map((i) => FINERY + i), H = [MOVE.head, 1.2, 0.72];
    b.legs(0.72, 0.21, 0.56, 0.17);
    b.box(0, 1.0, 0, 0.62, 0.66, 1.5, 0);
    b.box(0, 1.32, 0.42, 0.42, 0.16, 0.5, 0); // the hump of the shoulder
    b.box(0, 0.68, 0.72, 0.16, 0.34, 0.3, 0); // the dewlap
    b.box(0, 1.24, 0.92, 0.34, 0.44, 0.46, 0, ...H);
    b.box(0, 1.27, 1.26, 0.32, 0.34, 0.34, 0, ...H);
    b.box(0, 1.16, 1.5, 0.24, 0.24, 0.24, 1, ...H);
    for (const s of [-1, 1]) {
      b.box(s * 0.22, 1.33, 1.16, 0.18, 0.08, 0.06, 0, ...H); // ear
      b.box(s * 0.24, 1.47, 1.2, 0.22, 0.07, 0.07, gold, ...H);
      b.box(s * 0.34, 1.6, 1.22, 0.06, 0.24, 0.06, gold, ...H);
      b.box(s * 0.175, 1.1, 1.24, 0.02, 0.36, 0.07, red, ...H); // the ends of the ribbon
    }
    b.box(0, 1.45, 1.3, 0.3, 0.06, 0.12, red, ...H);
    b.box(0, 1.2, 0.76, 0.5, 0.62, 0.1, leaf, ...H);
    for (const [x, y] of [[-0.17, 1.42], [0.17, 1.42], [0, 1.52], [-0.22, 1.18], [0.22, 1.18], [-0.12, 0.95], [0.12, 0.95]]) b.box(x, y, 0.8, 0.1, 0.1, 0.1, rose, ...H);
    b.box(0, 1.02, -0.05, 0.66, 0.66, 0.34, red); // the band over the back, with its gilded hem
    for (const z of [-0.23, 0.13]) b.box(0, 1.02, z, 0.67, 0.67, 0.035, gold);
    b.box(0, 0.95, -0.79, 0.07, 0.72, 0.06, 0, MOVE.tail, 1.25, -0.75);
    b.box(0, 0.54, -0.79, 0.1, 0.18, 0.09, 1, MOVE.tail, 1.25, -0.75);
  };

  SHAPES.hen = (b) => {
    const [bill, comb] = [FINERY, FINERY + 2], H = [MOVE.head, 0.23, 0.07];
    for (const s of [-1, 1]) b.box(s * 0.045, 0.06, 0, 0.022, 0.12, 0.03, bill, s < 0 ? MOVE.legA : MOVE.legB, 0.14, 0);
    b.box(0, 0.2, 0, 0.16, 0.15, 0.26, 0);
    b.box(0, 0.31, -0.15, 0.05, 0.17, 0.11, 1);
    b.box(0, 0.31, 0.12, 0.08, 0.16, 0.08, 0, ...H);
    b.box(0, 0.4, 0.14, 0.065, 0.07, 0.085, 0, ...H);
    b.box(0, 0.395, 0.2, 0.028, 0.025, 0.05, bill, ...H);
    b.box(0, 0.45, 0.145, 0.02, 0.05, 0.075, comb, ...H);
  };
  SHAPES.duck = (b) => { // afloat: y 0 is the water
    const H = [MOVE.head, 0.12, 0.13];
    b.box(0, 0.05, 0, 0.2, 0.15, 0.32, 0);
    b.box(0, 0.09, -0.2, 0.13, 0.07, 0.12, 1);
    b.box(0, 0.18, 0.14, 0.065, 0.14, 0.07, 1, ...H);
    b.box(0, 0.26, 0.17, 0.08, 0.08, 0.11, 1, ...H);
    b.box(0, 0.245, 0.25, 0.05, 0.025, 0.08, FINERY, ...H);
  };

  const ROWS = ['aSeg1', 'aSeg2', 'aLook', 'aPose'];
  const GLSL = `
    uniform float uTime;
    uniform vec3 uCoats[${COLOURS.length + WORN.length}];
    attribute vec4 aSeg1; attribute vec4 aSeg2; attribute vec4 aLook; attribute vec4 aPose;
    struct Beast { vec3 pos; vec2 fwd; float moving; float air; };
    Beast beast() {
      Beast s;
      float dur = aSeg2.w;
      float u = dur > 0.0 ? clamp((uTime - aSeg1.w) / dur, 0.0, 1.0) : 0.0;
      s.moving = (dur > 0.0 && u < 1.0) ? 1.0 : 0.0;
      s.air = aPose.z > 0.0 ? s.moving : 0.0;
      s.pos = mix(aSeg1.xyz, aSeg2.xyz, u);
      s.pos.y += aPose.z * 4.0 * u * (1.0 - u);
      vec2 d = aSeg2.xz - aSeg1.xz;
      float l = length(d);
      s.fwd = l > 1e-4 ? d / l : vec2(0.0, 1.0);
      return s;
    }`;
  const GLSL_NEAR = `
    attribute vec4 aPart; // tone, move, pivot y, pivot z
    vec3 beastPose(vec3 p, Beast s) {
      float m = aPart.y, ph = aLook.w, ang = 0.0;
      if (aPart.x > 1.5 && aPart.x < ${FINERY - 0.5} ? aPose.w > -0.5 : aPose.w < -0.5) return vec3(0.0); // the body it is not in
      if (m > 4.5) { // wings: folded along the back on the ground, beating in the air
        if (s.air < 0.5) return vec3(p.x * 0.22, p.y + 0.015, p.z * 1.2 - 0.02);
        p.y += abs(p.x) * sin(uTime * 26.0 + ph) * 0.9;
        return p;
      }
      if (m > 3.5) { p.x += (aPart.w - p.z) * sin(uTime * 7.0 + ph) * 0.35 * step(0.5, sin(uTime * 0.35 + ph)); return p; }
      if (m > 2.5) ang = aPose.x * (1.0 - s.moving) * (0.82 + 0.18 * sin(uTime * 2.1 + ph)); // down to the grass
      else if (m > 0.5) ang = (m < 1.5 ? 1.0 : -1.0) * sin((uTime - aSeg1.w) * aPose.y + ph) * 0.5 * s.moving * (1.0 - s.air);
      if (ang != 0.0) {
        float c = cos(ang), sn = sin(ang);
        vec3 q = p - vec3(0.0, aPart.zw);
        p = vec3(0.0, aPart.zw) + vec3(q.x, q.y * c - q.z * sn, q.y * sn + q.z * c);
      }
      return p;
    }
    vec3 beastWorld(vec3 p, Beast s) {
      p *= aLook.z;
      return s.pos + vec3(p.x * s.fwd.y + p.z * s.fwd.x, p.y, -p.x * s.fwd.x + p.z * s.fwd.y);
    }`;
  const SPECK_VERTEX = `
    uniform float uScale;
    varying vec3 vCol;
    ${GLSL}
    #include <fog_pars_vertex>
    void main() {
      vec3 transformed = beast().pos + vec3(0.0, 0.5, 0.0);
      vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
      #include <fog_vertex>
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = clamp(0.7 * uScale / max(-mvPosition.z, 0.3), 1.5, 4.0);
      vCol = uCoats[int(aLook.x + 0.5)];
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

  class Animals {
    constructor() {
      this.items = new Map(); // key -> the animals of one street chunk, flock or square
      this.reach = 1;
      this.qualityReach = 1;
      this.popScale = 1;
      this._since = 1e9;
      this.stats = { near: 0, far: 0 };
      const v = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
      const u = { uTime: Rome.textures.time, uCoats: { value: COLOURS.concat(WORN).map(v) } };
      this.group = new THREE.Group();
      this.group.userData.noFarShadow = true;
      this.kinds = KINDS.map((name) => this._buildKind(name, u));
      this.far = this._buildFar(u);
      for (const k of this.kinds) this.group.add(k.mesh);
      this.group.add(this.far.mesh);
    }

    _rows(g, cap, Attribute) {
      return ROWS.map((name) => {
        const a = new Attribute(new Float32Array(cap * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      });
    }

    _buildKind(name, u) {
      const b = new Builder(), S = settings[name];
      SHAPES[name](b);
      const f = b.finish();
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(f.nrm, 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(f.count * 3), 3));
      g.setAttribute('aPart', new THREE.BufferAttribute(f.part, 4));
      const rows = this._rows(g, S.cap, THREE.InstancedBufferAttribute);
      g.instanceCount = 0;
      const common = `#include <common>\n${GLSL}\n${GLSL_NEAR}`;
      const place = 'Beast bs = beast();\n vec3 transformed = beastWorld(beastPose(position, bs), bs);';
      const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: name === 'pigeon' ? THREE.DoubleSide : THREE.FrontSide });
      material.customProgramCacheKey = () => 'rome-animal';
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', common)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            Beast bn = beast();
            objectNormal = vec3(objectNormal.x * bn.fwd.y + objectNormal.z * bn.fwd.x, objectNormal.y, -objectNormal.x * bn.fwd.x + objectNormal.z * bn.fwd.y);`)
          .replace('#include <begin_vertex>', place)
          .replace('#include <color_vertex>', '#include <color_vertex>\n vColor = vec4(uCoats[int((aPart.x > ' + (FINERY - 0.5) + ' ? aPart.x - ' + (FINERY - COLOURS.length) + '.0 : mod(aPart.x, 2.0) > 0.5 ? aLook.y : aLook.x) + 0.5)], 1.0);');
      };
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.customProgramCacheKey = () => 'rome-animal-depth';
      depth.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', common).replace('#include <begin_vertex>', place);
      };
      const mesh = new THREE.Mesh(g, material);
      mesh.customDepthMaterial = depth;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.visible = false;
      mesh.userData.castShadow = name !== 'pigeon' && name !== 'duck';
      return { name, mesh, geometry: g, rows, set: S, n: 0, triangles: f.count / 3 };
    }

    _buildFar(u) {
      const cap = settings.specks, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      const rows = this._rows(g, cap, THREE.BufferAttribute);
      g.setDrawRange(0, 0);
      const material = new THREE.ShaderMaterial({
        vertexShader: SPECK_VERTEX, fragmentShader: SPECK_FRAGMENT, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 800 } }]),
      });
      Object.assign(material.uniforms, u);
      const mesh = new THREE.Points(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.visible = false;
      mesh.userData.castShadow = false;
      return { mesh, geometry: g, rows, cap, n: 0, material };
    }

    has(key) { return this.items.has(key); }

    /** Adds the animals `list` (world/animalgen.js) under `key`; an empty list only marks the key as done. */
    add(key, list, now) {
      if (this.items.has(key)) return;
      this.items.set(key, list.map((a) => {
        const r = a.next(now);
        return { a, kind: KINDS.indexOf(a.kind), seg: r.seg, pose: r.pose, until: r.at };
      }));
      this._since = 1e9;
    }

    drop(key) { if (this.items.delete(key)) this._since = 1e9; }

    /** Gives every animal of `key` its next segment now, whatever it was doing (a flock taking off). */
    rouse(key, now) { for (const it of this.items.get(key) || []) it.until = now; }

    setQuality(pop, reach) { this.popScale = pop; this.qualityReach = reach; }

    frame(camera, renderer, now, dt) {
      for (const list of this.items.values()) {
        for (const it of list) {
          if (now < it.until) continue;
          const r = it.a.next(Math.max(it.until, now - 0.1));
          it.seg = r.seg; it.pose = r.pose; it.until = r.at;
          if (r.pose[2] > 0) this._since = 1e9; // a bird taking off is not kept waiting for the next sorting
        }
      }
      this.far.material.uniforms.uScale.value = renderer.getDrawingBufferSize(this._sz || (this._sz = new THREE.Vector2())).y / (2 * Math.tan((camera.fov * Math.PI) / 360));
      this._since += dt;
      if (this._since >= settings.repack) { this._since = 0; this.repack(camera.position, now); }
    }

    _put(rows, o, it) {
      rows[0].array.set(it.seg.slice(0, 4), o);
      rows[1].array.set(it.seg.slice(4, 8), o);
      rows[2].array.set(it.a.look, o);
      rows[3].array.set(it.pose, o);
    }

    repack(cam, now) {
      const k = (this.reach || 1) * this.qualityReach, near = this.kinds.map(() => 0);
      let far = 0;
      for (const list of this.items.values()) {
        for (const it of list) {
          if (it.pose[3] > 0) continue; // away: at roost
          const s = it.seg, u = s[7] > 0 ? Math.min(1, Math.max(0, (now - s[3]) / s[7])) : 0;
          const d = Math.hypot(s[0] + (s[4] - s[0]) * u - cam.x, s[1] + (s[5] - s[1]) * u - cam.y, s[2] + (s[6] - s[2]) * u - cam.z);
          const K = this.kinds[it.kind], S = K.set;
          if (d < S.radius * k && near[it.kind] < S.cap * this.popScale) this._put(K.rows, near[it.kind]++ * 4, it);
          else if (d < S.speck * k && far < this.far.cap * this.popScale) this._put(this.far.rows, far++ * 4, it);
        }
      }
      const show = (T, n) => {
        if (n || T.n) for (const a of T.rows) a.needsUpdate = true;
        T.n = n;
        T.mesh.visible = n > 0;
      };
      this.kinds.forEach((K, i) => { show(K, near[i]); K.geometry.instanceCount = near[i]; });
      show(this.far, far);
      this.far.geometry.setDrawRange(0, far);
      this.stats.near = near.reduce((a, b) => a + b, 0);
      this.stats.far = far;
    }
  }

  Rome.Animals = Animals;
  Rome.animalSettings = settings;
  Rome.animalCoats = COATS;
})(window.Rome);
