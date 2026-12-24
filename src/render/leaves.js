/**
 * Leaves: the crowns of the trees and shrubs near the camera, drawn apart from their chunks.
 *
 * A crown of the model is a closed, faceted lump. Near the camera it is made of cards with leaves on them, laid round that lump,
 * so that light falls through it and its shadow is dappled. Further off the cards shrink away while the lump grows from a dark
 * core to its full size; from `settings.end` on a crown is the lump alone, as it always was. Nothing pops.
 *
 * While this is on, a near chunk draws only the trunks (world/vegetation.js) and hands its crowns on in `mesh.userData.crowns`;
 * `store` keeps them with the chunk (world/factories.js). Every kind of plant has two instanced meshes: `lump`, a copy for
 * every crown of the near chunks, which also throws the far shadow, and `cards`, a copy for those in reach of the leaves.
 * The leaves are cut out by the coverage of the pixel (alpha to coverage), so their edges are smooth and need no sorting.
 *
 * On and off: the settings (ui/quality.js, `effects`). The pictures of the leaves are drawn here, on a canvas, in four fields.
 */
(function (Rome) {
  'use strict';

  const settings = {
    start: 55, end: 125, // m from the eye over which the leaves give way to the lump
    step: 6, // m the camera moves before the crowns in reach are looked for again
    cap: 32, // copies a mesh has room for at first
  };

  /**
   * By palette key. `tile`: the field of the picture. `w`, `h`: a card in metres. `per`: cards on a square metre of the lump.
   * `core`: how much of the lump is left inside the leaves. `up`: how far the cards stand upright, 0 to 1. `out`: how far from the lump's skin they reach.
   * `tint`: what the colour is multiplied by, for leaves that are not as green as they come out in the sun.
   */
  const KINDS = {
    foliage_pine: { tile: 2, w: 1.25, h: 1.05, per: 1.7, core: 0.42, up: 0.45, out: 0.16 },
    foliage_cypress: { tile: 3, w: 0.62, h: 1.15, per: 3.6, core: 0.72, up: 0.95, out: 0.1 },
    foliage_oak: { tile: 0, w: 1.15, h: 1.15, per: 1.7, core: 0.45, up: 0.15, out: 0.16 },
    foliage_olive: { tile: 1, w: 1.0, h: 1.0, per: 2.0, core: 0.3, up: 0.3, out: 0.2, tint: [0.72, 0.82, 0.95] },
    foliage_laurel: { tile: 0, w: 0.8, h: 0.8, per: 3.0, core: 0.5, up: 0.45, out: 0.14 },
    foliage_shrub: { tile: 1, w: 0.62, h: 0.62, per: 5.0, core: 0.45, up: 0.4, out: 0.14 },
    foliage_box: { tile: 0, w: 0.26, h: 0.26, per: 16, core: 0.95, up: 0.2, out: 0.03 },
  };

  /** By chunk key, as a near chunk comes and goes (world/factories.js). */
  const store = {
    chunks: new Map(), // key -> [{ p, x, y, z, r, s, sy }]
    turn: 0, // goes up with every change
    set(key, crowns) {
      if (crowns && crowns.length) this.chunks.set(key, crowns);
      else if (!this.chunks.delete(key)) return;
      this.turn++;
    },
    remove(key) { if (this.chunks.delete(key)) this.turn++; },
  };

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ------------------------------------------------------------------ the picture of the leaves
  const TILE = 512;

  /** Draws the four fields: broad leaves, narrow leaves, needles, the scaly sprays of a cypress. Grey is what the plant's own colour is multiplied by, 128 for 1. */
  function paint(g) {
    const r = rng(77);
    const grey = (l) => 'rgb(' + [1.03, 1, 0.88].map((k) => Math.round(Math.min(255, 128 * l * k))).join() + ')';
    const leaf = (x, y, a, len, wide, l) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = grey(l);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.4, -wide, len, 0);
      g.quadraticCurveTo(len * 0.4, wide, 0, 0);
      g.fill();
      if (wide > 7) { // one half in the shade, and the rib
        g.fillStyle = grey(l * 0.82);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.4, wide, len, 0); g.fill();
      }
      g.restore();
    };
    const field = (i, draw) => {
      g.save();
      g.beginPath(); g.rect((i % 2) * TILE, (i >> 1) * TILE, TILE, TILE); g.clip();
      g.translate((i % 2) * TILE + TILE / 2, (i >> 1) * TILE + TILE / 2);
      draw();
      g.restore();
    };
    const R = TILE / 2 - 8;
    /** Twigs that spread from the middle, `each` called along them: (x, y, the twig's direction, 0 to 1 along it, 0 to 1 how late it is drawn). */
    const twigs = (n, steps, each) => {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + r() * 0.5, bend = (r() - 0.5) * 0.9, reach = R * (0.6 + 0.14 * r());
        for (let i = 1; i <= steps; i++) { const t = i / steps, b = a + bend * t; each(Math.cos(b) * reach * t, Math.sin(b) * reach * t, b + bend * 0.5, t, k / n); }
      }
    };
    field(0, () => {
      for (let layer = 0; layer < 2; layer++) twigs(9, 7, (x, y, a, t, k) => { for (const s of [-1, 1]) leaf(x, y, a + s * (0.6 + 0.5 * r()), 46 + 22 * r(), 15 + 5 * r(), 0.62 + 0.28 * layer + 0.4 * r()); });
    });
    field(1, () => twigs(13, 11, (x, y, a) => { for (const s of [-1, 1]) leaf(x, y, a + s * (0.35 + 0.5 * r()), 48 + 24 * r(), 7.5 + 2.5 * r(), 0.7 + 0.65 * r()); }));
    field(2, () => {
      g.lineCap = 'round';
      for (let k = 0; k < 34; k++) {
        const d = Math.sqrt(r()) * R * 0.72, b = r() * Math.PI * 2, x = Math.cos(b) * d, y = Math.sin(b) * d, l = 0.6 + 0.6 * (k / 34);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + r() * 0.2, n = 50 + 18 * r();
          g.strokeStyle = grey(l * (0.8 + 0.4 * r()));
          g.lineWidth = 4;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * n, y + Math.sin(a) * n); g.stroke();
        }
      }
    });
    field(3, () => {
      for (let k = 0; k < 15; k++) {
        const x0 = (r() - 0.5) * R * 1.1, y0 = R * (0.95 - 0.9 * (k / 15)), lean = -Math.PI / 2 + (x0 / R) * 0.5 + (r() - 0.5) * 0.3, long = 190 + 60 * r();
        for (let t = 0; t < 1; t += 0.045) {
          const x = x0 + Math.cos(lean) * long * t, y = y0 + Math.sin(lean) * long * t, w = (1 - t) * 50 + 14;
          for (const s of [-1, 1]) leaf(x, y, lean + s * 0.55, w * (0.8 + 0.4 * r()), 7, 0.62 + 0.5 * r() + 0.2 * t);
        }
      }
    });
  }

  let picture = null;
  function leafPicture(renderer) {
    if (picture) return picture;
    const size = TILE * 2, c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true });
    paint(g);
    const px = g.getImageData(0, 0, size, size).data, data = new Uint8Array(size * size * 4);
    for (let i = 0; i < data.length; i += 4) { // where nothing is drawn the colour is that of an even leaf, or the edges would go dark in the small copies
      const a = px[i + 3], k = a / 255;
      data[i] = px[i] * k + 118 * (1 - k); data[i + 1] = px[i + 1] * k + 114 * (1 - k); data[i + 2] = px[i + 2] * k + 96 * (1 - k); data[i + 3] = a;
    }
    picture = new THREE.DataTexture(data, size, size);
    picture.generateMipmaps = true;
    picture.minFilter = THREE.LinearMipmapLinearFilter;
    picture.magFilter = THREE.LinearFilter;
    picture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    picture.needsUpdate = true;
    return picture;
  }

  // ------------------------------------------------------------------ the shader
  const uniforms = { uEye: { value: new THREE.Vector3() }, uLeafReach: { value: new THREE.Vector2(settings.start, settings.end) }, uLeaves: { value: null } };
  /** `aLeaf`: the middle of the card or of the lump, and what is left of it where the other rules: 0 for a card, the core for a lump. */
  const VERTEX = `attribute vec4 aLeaf; uniform vec3 uEye; uniform vec2 uLeafReach; varying float vCard; varying vec3 vPlant;
    vec3 leafed(vec3 p) {
      vec3 at = instanceMatrix[3].xyz;
      float near = 1.0 - smoothstep(uLeafReach.x, uLeafReach.y, distance(at, uEye));
      vCard = aLeaf.w <= 0.0 ? 1.0 : 0.0;
      vPlant = vec3(fract(sin(dot(floor(at.xz * 8.0), vec2(12.9898, 78.233))) * 43758.5453), near, 0.0);
      return aLeaf.xyz + (p - aLeaf.xyz) * (vCard > 0.5 ? near : mix(1.0, aLeaf.w, near));
    }`;
  /** The share of the pixel that a leaf covers. The small copies of the picture thin out, so they are helped. */
  const CUT = `float leafCut(vec4 t, vec2 uv) {
      vec2 px = fwidth(uv) * ${(TILE * 2).toFixed(1)};
      float a = t.a * (1.0 + 0.22 * max(0.0, log2(max(max(px.x, px.y), 1.0))));
      return clamp((a - 0.5) / max(fwidth(a), 0.02) + 0.5, 0.0, 1.0);
    }`;

  function makeMaterial(render) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true });
    Rome.textures.install(m, render.renderer, { far: render.farShadow, open: render.openness, sky: render.skyMaps, occlusion: true, sway: true });
    const base = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      base(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', VERTEX + '\nvoid main() {')
        .replace('transformed = swaying(', 'transformed = leafed(transformed);\ntransformed = swaying(');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform sampler2D uLeaves; varying float vCard; varying vec3 vPlant;\n${CUT}\nvoid main() {`)
        .replace('#include <map_fragment>', `
          if (vCard > 0.5) {
            vec4 leaf = texture2D(uLeaves, vTexUv);
            diffuseColor.a = leafCut(leaf, vTexUv);
            if (diffuseColor.a < 0.02) discard;
            diffuseColor.rgb *= leaf.rgb * 2.0;
          } else {
            diffuseColor.rgb *= mix(1.0, 0.75, vPlant.y); // the inside of a crown
          }
          diffuseColor.rgb *= mix(vec3(0.84, 0.9, 0.84), vec3(1.16, 1.08, 0.98), vPlant.x); // no two trees are of one green
          #include <map_fragment>`)
        // A card takes the light of the crown it lies on, from whichever side one sees it.
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <lights_fragment_begin>', `vec3 leafNormal = normal;
          if (vCard > 0.5) normal = normalize(normal + 0.4 * (viewMatrix * vec4(R_SUN_DIR, 0.0)).xyz); // leaves lie every way, so some of them always face the sun
          #include <lights_fragment_begin>
          normal = leafNormal;
          if (vCard > 0.5) { // and they let it through: green and gold against the light
            float against = max(dot(normalize(vWorld - cameraPosition), R_SUN_DIR), 0.0);
            reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.5, 1.6, 0.8), against * against);
            reflectedLight.indirectDiffuse *= vec3(1.45, 1.6, 1.2); // the light of the leaves round it
          }`);
    };
    m.customProgramCacheKey = () => key + '-leaves';
    return m;
  }

  /** The shadow of the leaves: the same movement, and the same holes. */
  function makeDepth() {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    const T = Rome.textures;
    m.customProgramCacheKey = () => 'rome-leaf-depth';
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: T.time, uWind: T.wind }, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime; attribute vec3 aTex; varying vec2 vLeafUv;\n${T.SWAY}\n${VERTEX}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = swaying(leafed(transformed), uTime); vLeafUv = aTex.xy;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform sampler2D uLeaves; varying float vCard; varying vec2 vLeafUv;\nvoid main() {\nif (vCard > 0.5 && texture2D(uLeaves, vLeafUv).a < 0.45) discard;');
    };
    return m;
  }

  // ------------------------------------------------------------------ the shapes
  /** The lumps of one part of a model: lists of triangle corners (indices into `pos`) that hang together. */
  function lumpsOf(pos, ix) {
    const root = new Map(), find = (k) => { while (root.get(k) !== k) k = root.get(k); return k; };
    const name = (i) => [0, 1, 2].map((d) => Math.round(pos[i * 3 + d] * 500)).join();
    for (let t = 0; t < ix.length; t += 3) {
      const k = [0, 1, 2].map((d) => name(ix[t + d]));
      for (const q of k) if (!root.has(q)) root.set(q, q);
      root.set(find(k[1]), find(k[0]));
      root.set(find(k[2]), find(k[0]));
    }
    const out = new Map();
    for (let t = 0; t < ix.length; t += 3) { const k = find(name(ix[t])); if (!out.has(k)) out.set(k, []); out.get(k).push(t); }
    return Array.from(out.values());
  }

  /** The two geometries of plant `name` of the model: { lump, cards }. */
  function shapes(name) {
    const parts = Rome.models.get(Rome.vegetation.MODEL)[name].filter((p) => KINDS[p.key]);
    const r = rng(Array.from(name).reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 5));
    const L = { pos: [], nor: [], col: [], tex: [], ao: [], sway: [], leaf: [] }, C = { pos: [], nor: [], col: [], tex: [], ao: [], sway: [], leaf: [] };
    const put = (to, p, n, c, u, v, layer, ao, leaf) => {
      to.pos.push(...p); to.nor.push(...n); to.col.push(...c); to.tex.push(u, v, layer); to.ao.push(ao); to.sway.push(Rome.textures.plantSway(Math.max(0, p[1]))); to.leaf.push(...leaf);
    };
    const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    for (const part of parts) {
      const K = KINDS[part.key], pos = part.positions, ix = part.indices, tex = Rome.textures.of(part.key), colour = new THREE.Color(Rome.palette[part.key]), rgb = [colour.r, colour.g, colour.b], own = K.tint ? rgb.map((v, i) => v * K.tint[i]) : rgb;
      const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      for (const lump of lumpsOf(pos, ix)) {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (const t of lump) for (let d = 0; d < 3; d++) { const p = at(ix[t + d]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } }
        const mid = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), half = [0, 1, 2].map((i) => Math.max(0.1, (hi[i] - lo[i]) / 2));
        let owed = 0;
        for (const t of lump) {
          const a = at(ix[t]), b = at(ix[t + 1]), c = at(ix[t + 2]);
          const N = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), area = Math.hypot(N[0], N[1], N[2]) / 2, n = unit(N);
          const flat = Math.abs(n[1]) > 0.6 ? [0, 2] : Math.abs(n[0]) > Math.abs(n[2]) ? [2, 1] : [0, 1];
          [a, b, c].forEach((p, k) => put(L, p, n, rgb, p[flat[0]] / tex.size, p[flat[1]] / tex.size, tex.layer, part.ao ? part.ao[t + k] / 255 : 1, [...mid, K.core]));
          for (owed += area * K.per; owed > 0; owed--) {
            let u = r(), v = r();
            if (u + v > 1) { u = 1 - u; v = 1 - v; }
            const q = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v);
            if (q[1] < 0) continue; // under the ground
            // deep inside, at the skin, or a little over it
            const deep = r() < 0.3 ? 0.62 + 0.25 * r() : 0.88 + 0.14 * r(), p = q.map((x, i) => mid[i] + (x - mid[i]) * deep);
            const out = unit([0, 1, 2].map((i) => (p[i] - mid[i]) / half[i])), shade = unit([out[0] * 0.9, out[1] * 0.9 + 0.35, out[2] * 0.9]);
            // the card's own plane: turned any way, but its face more often outward than not
            const face = unit([out[0] + (r() - 0.5) * 1.5, out[1] * (1 - K.up) + (r() - 0.5) * 1.2 * (1 - K.up * 0.6), out[2] + (r() - 0.5) * 1.5]);
            const spin = (r() - 0.5) * 2 * Math.PI * (1 - K.up * K.up), side0 = unit(cross(Math.abs(face[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], face)), up0 = cross(face, side0);
            const cs = Math.cos(spin), sn = Math.sin(spin), side = side0.map((x, i) => x * cs + up0[i] * sn), up = up0.map((x, i) => x * cs - side0[i] * sn);
            const s = 0.75 + 0.5 * r(), w = (K.w / 2) * s, h = (K.h / 2) * s, o = p.map((x, i) => x + out[i] * K.out * (r() - 0.2));
            const l = (0.8 + 0.4 * r()) * (0.72 + 0.28 * Math.min(1, deep)), warm = r() * 0.12, tint = [own[0] * l * (1 + warm), own[1] * l, own[2] * l * (1 - warm)];
            const ao = Math.min(1, (deep < 0.88 ? 0.62 : 0.86) + 0.18 * out[1]);
            const du = (K.tile % 2) / 2, dv = (K.tile >> 1) / 2, mirror = r() < 0.5;
            const corner = (x, y) => {
              const p1 = o.map((c0, i) => c0 + side[i] * x * w + up[i] * y * h), e = 0.008;
              put(C, p1, shade, tint, du + ((mirror ? -x : x) > 0 ? 0.5 - e : e), dv + (y > 0 ? e : 0.5 - e), -1, ao, [...o, 0]);
            };
            corner(-1, -1); corner(1, -1); corner(1, 1); corner(-1, -1); corner(1, 1); corner(-1, 1);
          }
        }
      }
    }
    const build = (g) => {
      const out = new THREE.BufferGeometry(), set = (key, list, n) => out.setAttribute(key, new THREE.Float32BufferAttribute(list, n));
      set('position', g.pos, 3); set('normal', g.nor, 3); set('color', g.col, 3); set('aTex', g.tex, 3); set('aAo', g.ao, 1); set('aSway', g.sway, 1); set('aLeaf', g.leaf, 4);
      return out;
    };
    return { lump: build(L), cards: build(C) };
  }

  // ------------------------------------------------------------------ the field
  class LeafField {
    /** `render` is the RenderContext. */
    constructor(render) {
      this.render = render;
      this.reach = 1; // how much further than in play (max render)
      this.kinds = new Map(); // plant -> { lump, cards }, each { geometry, mesh, cap, n }
      this._at = null;
      this._turn = -1;
      this._reach = 0;
      if (Rome.quality) Rome.leaves.on = Rome.quality.effect('leaves'); // before the first chunk is built
    }

    /** Whether near chunks hand their crowns on. The chunks that are drawn already have to be drawn again after a change (ui/quality.js). */
    get on() { return Rome.leaves.on; }

    _kind(name) {
      let k = this.kinds.get(name);
      if (k) return k;
      if (!this.material) {
        uniforms.uLeaves.value = leafPicture(this.render.renderer);
        this.material = makeMaterial(this.render);
        this.depth = makeDepth();
      }
      const g = shapes(name);
      k = { lump: { geometry: g.lump, mesh: null, cap: 0, n: 0, far: true }, cards: { geometry: g.cards, mesh: null, cap: 0, n: 0, far: false } };
      this.kinds.set(name, k);
      return k;
    }

    _grow(part, need) {
      let cap = Math.max(settings.cap, part.cap);
      while (cap < need) cap *= 2;
      if (part.mesh) { this.render.scene.remove(part.mesh); part.mesh.dispose(); } // the geometry stays
      const mesh = (part.mesh = new THREE.InstancedMesh(part.geometry, this.material, cap));
      part.cap = cap;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // the copies stand all round
      mesh.customDepthMaterial = this.depth;
      mesh.userData.noFarShadow = !part.far;
      mesh.raycast = () => {}; // the crosshair looks through the leaves
      this.render.addStatic(mesh);
    }

    _fill(part, list) {
      if (list.length > part.cap || (!part.mesh && list.length)) this._grow(part, list.length);
      if (!part.mesh) return;
      const a = part.mesh.instanceMatrix.array;
      list.forEach((it, i) => {
        const o = i * 16, c = Math.cos(it.r) * it.s, s = Math.sin(it.r) * it.s;
        a[o] = c; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0;
        a[o + 4] = 0; a[o + 5] = it.sy; a[o + 6] = 0; a[o + 7] = 0;
        a[o + 8] = s; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0;
        a[o + 12] = it.x; a[o + 13] = it.y; a[o + 14] = it.z; a[o + 15] = 1;
      });
      part.mesh.count = list.length;
      part.mesh.visible = list.length > 0;
      part.mesh.instanceMatrix.needsUpdate = true;
    }

    /** Before each picture (render/context.js): the crowns of the chunks that came or went, and the leaves of those now in reach. */
    update(cam) {
      uniforms.uEye.value.copy(cam);
      uniforms.uLeafReach.value.set(settings.start, settings.end).multiplyScalar(this.reach);
      const was = this._at, fresh = this._turn !== store.turn;
      if (!fresh && this._reach === this.reach && was && Math.hypot(cam.x - was.x, cam.y - was.y, cam.z - was.z) < settings.step) return;
      this._at = cam.clone();
      this._turn = store.turn;
      this._reach = this.reach;
      const R = settings.end * this.reach + settings.step, all = new Map(), near = new Map();
      for (const list of store.chunks.values()) for (const it of list) {
        if (!all.has(it.p)) { all.set(it.p, []); near.set(it.p, []); }
        if (fresh) all.get(it.p).push(it);
        if (Math.abs(it.x - cam.x) < R && Math.abs(it.z - cam.z) < R && Math.hypot(it.x - cam.x, it.y - cam.y, it.z - cam.z) < R) near.get(it.p).push(it);
      }
      for (const name of new Set([...all.keys(), ...this.kinds.keys()])) {
        const k = this._kind(name);
        if (fresh) this._fill(k.lump, all.get(name) || []);
        this._fill(k.cards, near.get(name) || []);
      }
      if (fresh) this.render.touched();
    }
  }

  Rome.leaves = { settings, KINDS, store, on: false };
  Rome.LeafField = LeafField;
})(window.Rome);
