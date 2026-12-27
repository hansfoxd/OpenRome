/**
 * PostChain: what happens to the picture after the scene is drawn. The scene
 * goes into a floating point target at its true brightness (the sun on white
 * marble is several times brighter than paper white). Then:
 *
 *   1. bloom: the bright parts are blurred through a chain of ever smaller
 *      targets and laid back over the picture, faintly, as light does in dusty
 *      air and in an eye or a lens;
 *   2. tone mapping: a filmic curve brings the range down to the screen,
 *      rolling off highlights instead of clipping them;
 *   3. grading: cool shadows and warm lights, a little contrast, a vignette,
 *      and a trace of noise so that the smooth sky does not band.
 *
 * Before that, what the distance of each pixel tells is laid over it (render/depthlight.js): shade, thrown light and sunbeams.
 *
 * All of it is a handful of full-screen passes, most of them on small
 * targets. three.js ships its post-processing as ES modules, which a page
 * opened from file:// cannot load, so this is written against the core only.
 */
(function (Rome) {
  'use strict';

  const LEVELS = 5; // bloom targets: 1/2, 1/4, ... of the picture

  const VERT = `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  /** Halves the picture. The first step also keeps only what is brighter than the knee. */
  const DOWN = `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uKnee;
    varying vec2 vUv;
    void main() {
      vec4 o = uTexel.xyxy * vec4(-1.0, -1.0, 1.0, 1.0);
      vec3 c = texture2D(tSrc, vUv).rgb * 4.0
        + texture2D(tSrc, vUv + o.xy).rgb + texture2D(tSrc, vUv + o.zy).rgb
        + texture2D(tSrc, vUv + o.xw).rgb + texture2D(tSrc, vUv + o.zw).rgb;
      c *= 0.125;
      if (uKnee > 0.0) {
        c = min(c, vec3(24.0)); // one glinting pixel must not flare
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= smoothstep(uKnee * 0.6, uKnee * 1.6, l);
      }
      gl_FragColor = vec4(c, 1.0);
    }`;

  /** Doubles a small target with a tent filter and adds the next larger one. */
  const UP = `uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
      vec4 o = uTexel.xyxy * vec4(1.0, 1.0, -1.0, 0.0);
      vec3 c = texture2D(tSrc, vUv).rgb * 4.0
        + (texture2D(tSrc, vUv - o.xw).rgb + texture2D(tSrc, vUv + o.xw).rgb
         + texture2D(tSrc, vUv - o.wy).rgb + texture2D(tSrc, vUv + o.wy).rgb) * 2.0
        + texture2D(tSrc, vUv - o.xy).rgb + texture2D(tSrc, vUv + o.xy).rgb
        + texture2D(tSrc, vUv - o.zy).rgb + texture2D(tSrc, vUv + o.zy).rgb;
      gl_FragColor = vec4(c / 16.0 + texture2D(tAdd, vUv).rgb, 1.0);
    }`;

  const FINAL = `uniform sampler2D tScene; uniform sampler2D tBloom;
    uniform float uExposure; uniform float uBloom; uniform float uLevels;
    uniform vec3 uShadowTint; uniform vec3 uLightTint;
    uniform float uContrast; uniform float uSaturation; uniform float uVignette;
    uniform float uCurve; uniform float uMute; uniform vec3 uBlur; uniform vec2 uPixel; uniform vec2 uLens; uniform highp sampler2D tDepth;
    varying vec2 vUv;
    // ACES filmic curve (the fit by Stephen Hill).
    vec3 filmic(vec3 x) {
      const mat3 m1 = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 m2 = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      x = m1 * x;
      vec3 a = x * (x + 0.0245786) - 0.000090537;
      vec3 b = x * (0.983729 * x + 0.4329510) + 0.238081;
      return clamp(m2 * (a / b), 0.0, 1.0);
    }
    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    void main() {
      vec3 c = texture2D(tScene, vUv).rgb;
      if (uBlur.x + uBlur.y > 0.0) { // a little smoother, and more so far off, where fine lines shimmer (render/looks.js)
        float d = texture2D(tDepth, vUv).r, z = uLens.x * uLens.y / (uLens.y - d * (uLens.y - uLens.x));
        vec2 o = uPixel * mix(uBlur.x, uBlur.y, d >= 1.0 ? 0.0 : smoothstep(0.1, 1.0, z / uBlur.z));
        vec3 most = vec3(6.0); // a glint does not spread
        c = min(c, most) * 0.2 + 0.2 * (min(texture2D(tScene, vUv + vec2(o.x, o.y * 0.5)).rgb, most) + min(texture2D(tScene, vUv + vec2(-o.x * 0.5, o.y)).rgb, most)
          + min(texture2D(tScene, vUv - vec2(o.x, o.y * 0.5)).rgb, most) + min(texture2D(tScene, vUv - vec2(-o.x * 0.5, o.y)).rgb, most)) + max(c - most, vec3(0.0));
      }
      c += texture2D(tBloom, vUv).rgb * (uBloom / uLevels);
      c *= uExposure / 0.6;
      if (uCurve < 1.0) { // dark parts rise towards middle grey, and bright ones come down a third as much, so that sunlit stone stays bright
        float r = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.004) / 0.35;
        c *= pow(r, (uCurve - 1.0) * (r < 1.0 ? 1.0 : 0.3));
      }
      c = filmic(c);
      // Split toning: shade leans to blue, light to gold.
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c *= mix(uShadowTint, uLightTint, smoothstep(0.05, 0.75, l));
      float vivid = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
      float red = uMute * smoothstep(0.05, 0.6, vivid) * smoothstep(-0.1, 0.15, c.r - c.b); // reds and yellows go to sand, not to pink; the sky stays blue
      c = mix(l * mix(vec3(1.0), vec3(1.12, 1.0, 0.62), smoothstep(0.0, 0.1, red)), c, uSaturation * (1.0 - red));
      c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
      vec2 v = vUv - 0.5;
      c *= 1.0 - uVignette * dot(v, v) * 2.0;
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`;

  /**
   * A brush: of the four squares of pixels that meet here, the mean of the evenest counts most, so that flat parts run together and edges stay
   * (Kuwahara's filter). How even they are is judged by eye brightness, not by light.
   */
  const PAINT = `uniform sampler2D tScene; uniform vec2 uTexel; uniform float uBrush;
    varying vec2 vUv;
    void main() {
      vec4 sum[4]; vec2 two[4];
      for (int k = 0; k < 4; k++) { sum[k] = vec4(0.0); two[k] = vec2(0.0); }
      for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
        vec2 o = vec2(i, j);
        if (dot(o, o) > 13.5) continue;
        vec3 c = min(texture2D(tScene, vUv + o * uTexel * uBrush / 3.0).rgb, vec3(12.0));
        float e = sqrt(dot(c, vec3(0.2126, 0.7152, 0.0722)));
        for (int k = 0; k < 4; k++) {
          vec2 s = vec2(k & 1, k >> 1) * 2.0 - 1.0;
          if (o.x * s.x < 0.0 || o.y * s.y < 0.0) continue;
          sum[k] += vec4(c, 1.0);
          two[k] += vec2(e, e * e);
        }
      }
      vec4 c = vec4(0.0);
      for (int k = 0; k < 4; k++) {
        float n = sum[k].a, m = two[k].x / n, v = max(two[k].y / n - m * m, 0.0);
        float w = 1.0 / (0.00001 + v * v * 400.0 + v * 0.02);
        c += vec4(sum[k].rgb / n * w, w);
      }
      gl_FragColor = vec4(c.rgb / c.a, 1.0);
    }`;

  class PostChain {
    /** True if this browser can draw into a floating point target. */
    static supported(renderer) {
      return renderer.capabilities.isWebGL2 !== false
        && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
    }

    constructor(renderer) {
      this.renderer = renderer;
      const P = Rome.palette;
      /** Which of the costly effects are on (ui/quality.js). */
      this.effects = { mirrors: false, shading: false, beams: false };
      if (Rome.quality) for (const name in this.effects) this.effects[name] = Rome.quality.effect(name);
      this.settings = { exposure: 1.05, bloom: 0.3, knee: 1.1, contrast: 0.3, saturation: 1.2, vignette: 0.24 };
      const float = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type); // as fine as one without the stencil, which render/dryhull.js needs, and no larger
      depth.format = THREE.DepthStencilFormat;
      this.sceneTarget = new THREE.WebGLRenderTarget(4, 4, Object.assign({}, float, { depthBuffer: true, stencilBuffer: true, samples: 4, depthTexture: depth }));
      this.down = [];
      this.up = [];
      for (let i = 0; i < LEVELS; i++) {
        this.down.push(new THREE.WebGLRenderTarget(4, 4, float));
        if (i < LEVELS - 1) this.up.push(new THREE.WebGLRenderTarget(4, 4, float));
      }

      const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      });
      this.downMat = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uKnee: { value: 0 } });
      this.upMat = pass(UP, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
      const s = this.settings;
      this.finalMat = pass(FINAL, {
        tScene: { value: this.sceneTarget.texture }, tBloom: { value: this.up[0].texture },
        uExposure: { value: s.exposure }, uBloom: { value: s.bloom }, uLevels: { value: LEVELS },
        uShadowTint: { value: new THREE.Color(P.gradeShadow) }, uLightTint: { value: new THREE.Color(P.gradeLight) },
        uContrast: { value: s.contrast }, uSaturation: { value: s.saturation }, uVignette: { value: s.vignette },
        uCurve: { value: 1 }, uMute: { value: 0 }, uBlur: { value: new THREE.Vector3() }, uPixel: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector2(1, 2) }, tDepth: { value: this.sceneTarget.depthTexture },
      });
      this.paintMat = pass(PAINT, { tScene: { value: null }, uTexel: { value: new THREE.Vector2() }, uBrush: { value: 3 } });
      this.painted = null; // made when a look wants it
      // The grade tints are multipliers round white, not colours to be linearised.
      this.finalMat.uniforms.uShadowTint.value.setHex(P.gradeShadow, THREE.LinearSRGBColorSpace);
      this.finalMat.uniforms.uLightTint.value.setHex(P.gradeLight, THREE.LinearSRGBColorSpace);

      // One triangle that covers the screen.
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
      this.quad = new THREE.Mesh(g, this.downMat);
      this.quad.frustumCulled = false;
      this.quadScene = new THREE.Scene();
      this.quadScene.add(this.quad);
      this.quadCamera = new THREE.Camera();
      this._size = new THREE.Vector2();
      this._warm = new THREE.Color();
      this.light = Rome.DepthLight ? new Rome.DepthLight(this) : null;
    }

    /** Sizes the targets to the drawing buffer. */
    resize() {
      const size = this.renderer.getDrawingBufferSize(this._size);
      let w = Math.max(2, size.x), h = Math.max(2, size.y);
      this.sceneTarget.setSize(w, h);
      if (this.light) this.light.resize(w, h);
      for (let i = 0; i < LEVELS; i++) {
        w = Math.max(2, w >> 1);
        h = Math.max(2, h >> 1);
        this.down[i].setSize(w, h);
        if (i < LEVELS - 1) this.up[i].setSize(w, h);
      }
    }

    _pass(material, target) {
      this.quad.material = material;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.quadScene, this.quadCamera);
    }

    render(scene, camera) {
      this.draw(scene, camera);
      this.finalMat.uniforms.uLens.value.set(camera.near, camera.far);
      this.finish(this.lit(this.sceneTarget, camera));
    }

    /** `source` with the effects that are on laid over it (render/depthlight.js); `still` for the averaged picture of max render. */
    lit(source, camera, still) {
      return this.light ? this.light.run(source, camera, still) : source;
    }

    /** Draws the scene at its true brightness into `sceneTarget`. */
    draw(scene, camera) {
      this.renderer.setRenderTarget(this.sceneTarget);
      this.renderer.render(scene, camera);
    }

    /** One full-screen pass of a material of one's own into `target`. */
    pass(material, target) {
      const r = this.renderer, shadows = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      this._pass(material, target);
      r.shadowMap.autoUpdate = shadows;
    }

    /** Bloom, tone mapping and grading of the picture in `source`, onto the screen. */
    finish(source) {
      const r = this.renderer;
      const shadows = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      const look = Rome.looks.now, f = this.finalMat.uniforms;
      f.uCurve.value = look.curve;
      f.uMute.value = look.mute;
      f.uBlur.value.set(look.blur[0], look.blur[1], Rome.looks.FAR);
      f.uPixel.value.set(1 / source.width, 1 / source.height);
      f.uShadowTint.value.setHex(Rome.palette.gradeShadow, THREE.LinearSRGBColorSpace).lerp(this._warm.setHex(Rome.palette.gradeShadowWarm, THREE.LinearSRGBColorSpace), look.warm);
      f.uLightTint.value.setHex(Rome.palette.gradeLight, THREE.LinearSRGBColorSpace).lerp(this._warm.setHex(Rome.palette.gradeLightGold, THREE.LinearSRGBColorSpace), look.gold);
      if (look.paint) {
        if (!this.painted) this.painted = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
        if (this.painted.width !== source.width || this.painted.height !== source.height) this.painted.setSize(source.width, source.height);
        const p = this.paintMat.uniforms;
        p.tScene.value = source.texture;
        p.uTexel.value.copy(f.uPixel.value);
        p.uBrush.value = look.paint;
        this._pass(this.paintMat, this.painted);
        source = this.painted;
      }
      const d = this.downMat.uniforms;
      let src = source;
      for (let i = 0; i < LEVELS; i++) {
        d.tSrc.value = src.texture;
        d.uTexel.value.set(1 / src.width, 1 / src.height);
        d.uKnee.value = i === 0 ? this.settings.knee * look.knee : 0;
        this._pass(this.downMat, this.down[i]);
        src = this.down[i];
      }
      const u = this.upMat.uniforms;
      for (let i = LEVELS - 2; i >= 0; i--) {
        u.tSrc.value = src.texture;
        u.tAdd.value = this.down[i].texture;
        u.uTexel.value.set(1 / src.width, 1 / src.height);
        this._pass(this.upMat, this.up[i]);
        src = this.up[i];
      }
      this.finalMat.uniforms.tScene.value = source.texture;
      this._pass(this.finalMat, null);
      r.shadowMap.autoUpdate = shadows;
    }
  }

  Rome.PostChain = PostChain;
})(window.Rome);
