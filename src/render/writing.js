/**
 * WritingField: draws the letters on walls, shops and tombs (world/writing.js) near the camera. They are no part of the
 * chunks: one mesh holds a quad for each letter within `reach`, filled again when the camera has moved a few metres or a
 * chunk has come or gone. One small texture serves the whole city: for each letter, how far a point is from the stroke's
 * middle, so an edge stays sharp from a hand's breadth away and the same letter can be brushed, cut or scratched.
 *
 * Ink only darkens and tints what is behind it (it is multiplied in), so sun, shade, lamplight, rain and haze on the wall
 * hold for the letters too. WritingSystem (ecs/systems/writing.js) calls `update` each frame.
 */
(function (Rome) {
  'use strict';

  const settings = {
    reach: 60, // m from the camera within which letters are drawn
    fade: 42, // m where they begin to go
    step: 4, // m the camera moves before they are picked again
  };
  // The texture: a cell for each letter, in units of the stroke capitals (6 wide, 10 tall) with a margin round it.
  const COLS = 7, MARGIN = 1.6, PX = 5, CELL = [Math.ceil((6 + 2 * MARGIN) * PX), Math.ceil((10 + 2 * MARGIN) * PX)];
  const SPREAD = 1.5; // units from the stroke's middle at which the texture reads 0

  const VERT = `attribute vec2 aUv; attribute vec4 aInk;
    varying vec2 vUv; varying vec4 vInk; varying float vFade;
    uniform vec2 uReach;
    void main() {
      vUv = aUv; vInk = aInk;
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vFade = 1.0 - smoothstep(uReach.x, uReach.y, length(p.xyz));
      gl_Position = projectionMatrix * p;
    }`;
  const FRAG = `uniform sampler2D uGlyphs;
    varying vec2 vUv; varying vec4 vInk; varying float vFade;
    float ink(vec2 uv, float w) { float edge = 1.0 - vInk.a; return smoothstep(edge - w, edge + w, texture2D(uGlyphs, uv).r); }
    void main() {
      // four looks inside the pixel, instead of mipmaps: averaged distances would lose the thin strokes a few metres away
      vec2 a = dFdx(vUv), b = dFdy(vUv);
      float w = clamp(fwidth(texture2D(uGlyphs, vUv).r) * 0.5, 0.02, 0.2);
      float k = vFade * 0.25 * (ink(vUv + 0.125 * a + 0.375 * b, w) + ink(vUv - 0.125 * a - 0.375 * b, w) + ink(vUv + 0.375 * a - 0.125 * b, w) + ink(vUv - 0.375 * a + 0.125 * b, w));
      if (k < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(1.0), vInk.rgb, k), 1.0);
    }`;

  function segment(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
  }

  /** The letters' texture and where each one is in it: { texture, cells: letter -> [u0, v0, u1, v1] }. `other`: strokes for some of them instead of their own. */
  function glyphs(other) {
    const strokes = Object.assign({ [Rome.writing.POINT]: [[[3, 5], [3, 5]]] }, Rome.decor.STROKES, other), names = Object.keys(strokes);
    const W = COLS * CELL[0], H = Math.ceil(names.length / COLS) * CELL[1], data = new Uint8Array(W * H), cells = {};
    names.forEach((ch, n) => {
      const ox = (n % COLS) * CELL[0], oy = Math.floor(n / COLS) * CELL[1];
      for (let j = 0; j < CELL[1]; j++) for (let i = 0; i < CELL[0]; i++) {
        const x = (i + 0.5) / PX - MARGIN, y = (j + 0.5) / PX - MARGIN;
        let d = SPREAD;
        for (const line of strokes[ch]) for (let k = 0; k + 1 < line.length; k++) d = Math.min(d, segment(x, y, line[k], line[k + 1]));
        data[(oy + j) * W + ox + i] = Math.round(255 * (1 - d / SPREAD));
      }
      const w = 6 + 2 * MARGIN, h = 10 + 2 * MARGIN;
      cells[ch] = [ox / W, oy / H, (ox + w * PX) / W, (oy + h * PX) / H];
    });
    const texture = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
    texture.unpackAlignment = 1;
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return { texture, cells };
  }

  class WritingField {
    constructor() {
      const g = glyphs();
      this.cells = g.cells;
      this.count = 0; // letters drawn now
      this._cap = 0;
      this._at = null;
      this._version = -1;
      this._other = null; // `shows`
      this.inks = {};
      for (const k in Rome.writing.HANDS) {
        const h = Rome.writing.HANDS[k], c = new THREE.Color(Rome.palette['ink_' + h.ink]);
        this.inks[k] = [c.r, c.g, c.b, h.pen / SPREAD].map((v) => Math.round(v * 255));
      }
      const material = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { uGlyphs: { value: g.texture }, uReach: { value: new THREE.Vector2(settings.fade, settings.reach) } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      });
      this.letters = new THREE.Mesh(new THREE.BufferGeometry(), material);
      this.letters.frustumCulled = false;
      this.letters.visible = false;
      this.letters.raycast = () => {}; // the wall behind it is what the crosshair finds
      this.letters.userData.castShadow = false;
      this.art = new Rome.WallArtField(); // the pictures, which come and go with the same store
      this.mesh = new THREE.Group(); // the letters and the pictures
      this.mesh.add(this.letters, this.art.mesh);
      Object.assign(this.mesh.userData, { noFarShadow: true, overlay: true });
      this._grow(2000);
    }

    /** Shows all writing with `other` strokes for the letters instead of their own. Null: as it is. */
    shows(other) {
      if (this._other === (other || null)) return;
      this._version = -1; // drawn again
      const g = glyphs((this._other = other || null)), { uGlyphs } = this.letters.material.uniforms;
      uGlyphs.value.dispose();
      uGlyphs.value = g.texture;
      this.cells = g.cells;
    }

    _grow(n) {
      this._cap = Math.min(16383 * 4, Math.ceil(n * 1.3));
      const g = this.letters.geometry, cap = this._cap;
      g.dispose(); // the old buffers; three.js makes new ones
      const attr = (name, array, size, norm) => { const a = new THREE.BufferAttribute(array, size, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return array; };
      this._pos = attr('position', new Float32Array(cap * 12), 3);
      this._uv = attr('aUv', new Float32Array(cap * 8), 2);
      this._ink = attr('aInk', new Uint8Array(cap * 16), 4, true);
      const ix = new Uint32Array(cap * 6);
      for (let i = 0; i < cap; i++) ix.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
      g.setIndex(new THREE.BufferAttribute(ix, 1));
    }

    update(cam) {
      this.art.update(cam);
      const store = Rome.writing.store, p = this._at;
      if (p && this._version === store.version && Math.hypot(cam.x - p[0], cam.y - p[1], cam.z - p[2]) < settings.step) return;
      this._version = store.version;
      this._at = [cam.x, cam.y, cam.z];
      const near = [], r = settings.reach + settings.step;
      let n = 0;
      for (const list of store.chunks.values()) {
        const t0 = list[0];
        if (Math.hypot(t0.x - cam.x, t0.z - cam.z) > r + 160) continue; // no two texts of a chunk are farther apart
        for (const t of list) {
          if (t.entry.k === 'p') continue; // a picture (render/wallart.js)
          const dx = cam.x - t.x, dy = cam.y - t.y, dz = cam.z - t.z;
          if (dx * dx + dy * dy + dz * dz > r * r || dx * t.ox + dz * t.oz < -settings.step) continue; // out of reach, or seen from behind the wall
          near.push(t);
          n += Rome.writing.rows(t.entry).list.length;
        }
      }
      if (n > this._cap) this._grow(n);
      this.count = 0;
      for (const t of near) this._write(t);
      const g = this.letters.geometry;
      g.setDrawRange(0, this.count * 6);
      for (const name of ['position', 'aUv', 'aInk']) {
        const a = g.getAttribute(name);
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.count * 4 * a.itemSize);
        a.needsUpdate = this.count > 0;
      }
      this.letters.visible = this.count > 0;
    }

    /** Adds the letters of one text. */
    _write(t) {
      const W = Rome.writing, q = W.rows(t.entry), hand = W.HANDS[t.entry.k], ink = this.inks[t.entry.k], u = t.u;
      const rx = t.oz, rz = -t.ox; // to the right, for someone in front of the wall
      for (const [ch, x, li] of q.list) {
        if (this.count >= this._cap) return;
        const cell = this.cells[ch], i = this.count++;
        // painted and cut lines are centred; scratched ones start together, and no two letters stand quite alike
        const from = hand.loose ? -q.wide / 2 : -q.widths[li] / 2, k = hand.loose ? Math.sin(i * 12.99 + x) : 0;
        const x0 = from + x - MARGIN, y0 = q.tall / 2 - li * W.LINE - 10 - MARGIN + k * 0.9, lean = k * 0.09;
        const w = 6 + 2 * MARGIN, h = 10 + 2 * MARGIN;
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach((c, j) => {
          const a = (x0 + c[0] * w + lean * (c[1] - 0.5) * h) * hand.narrow * u, y = (y0 + c[1] * h - lean * (c[0] - 0.5) * w) * u, v = i * 4 + j;
          this._pos[v * 3] = t.x + rx * a; this._pos[v * 3 + 1] = t.y + y; this._pos[v * 3 + 2] = t.z + rz * a;
          this._uv[v * 2] = cell[c[0] ? 2 : 0]; this._uv[v * 2 + 1] = cell[c[1] ? 3 : 1];
          this._ink.set(ink, v * 4);
        });
      }
    }
  }

  WritingField.settings = settings;
  Rome.WritingField = WritingField;
})(window.Rome);
