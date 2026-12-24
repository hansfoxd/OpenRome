/**
 * Still: a picture of the city that is worked out over a few seconds, for max render (ecs/systems/maxrender.js).
 *
 * While the view stands still and nothing in it changes, the city is drawn SAMPLES times and the pictures are averaged. Each is
 * taken a part of a pixel to the side, with the sun moved to another point of its disc and the light of the sky coming from
 * one direction of the dome, for which a shadow map of its own is drawn. What comes out has
 *
 *   - smooth edges and fine texture far away, with no shimmer;
 *   - shadows of the sun over the whole view, sharp at the foot of a wall and softer further off;
 *   - the true share of the sky at every point: soft shade in lanes, courts and corners and under eaves, in place of the
 *     estimate of render/openness.js.
 *
 * Each picture draws two maps for the sky: a fine one of what is near and a coarse one of all that is in view. The world's clock is
 * held meanwhile (`Rome.clock.held`), so people and clouds stand still. The first pictures are not shown, as a few directions make a
 * restless light. As soon as the camera moves the game draws as always. The icons and markers of the game are left out.
 */
(function (Rome) {
  'use strict';

  const SAMPLES = 160;
  const FIRST = 32; // pictures before the average is shown
  const HOLD = 0.2; // s that the view has to rest before the clock is held
  const QUIET = 0.9; // and before the first picture: people have settled by then
  const SUN = 0.006; // radians, the radius of the sun's disc (the real one is 0.0047; the air widens it)
  const SKY = 0.65; // how much of the sky's light goes by the maps; the rest, by the estimate, stands for what walls and ground pass on
  const ROOFED = 0.15; // the same under a roof, where hardly any of it comes straight from the sky
  const FINE = 0.5; // the sharpness of textures: as if a pixel covered this part of what it does
  const REACH = 1700; // m, half the side of the coarse maps
  const SUN_SIZE = 6144, SKY_SIZE = 4096; // texels
  const BACK = 1800, DEPTH = 3600; // m from a map's middle to its eye, and how far down it sees
  const BRIGHT = 16; // the most a single picture may add, so that a glint leaves no speck
  const FADE = 2.6; // textures give way to plain colour this many times further off

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const MIX = `uniform sampler2D tOld; uniform sampler2D tNew; uniform float uShare; varying vec2 vUv;
    void main() {
      vec3 old = uShare < 1.0 ? texture2D(tOld, vUv).rgb : vec3(0.0), c = texture2D(tNew, vUv).rgb;
      if (!(abs(c.r) + abs(c.g) + abs(c.b) < 1.0e6)) c = old; // no number: a single one would spoil the pixel for good
      gl_FragColor = vec4(mix(old, clamp(c, 0.0, ${BRIGHT.toFixed(1)}), uShare), 1.0);
    }`;
  /** Clip space to texture space. */
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  /** The `i`th of an even spread of numbers from 0 to 1, by the ratio `r`. */
  const spread = (i, r) => (0.5 + i * r) % 1;

  class Still {
    /** `render` is the RenderContext. */
    constructor(render) {
      this.render = render;
      /** Set by MaxRenderSystem: true while the view is whole and may be worked out. */
      this.want = false;
      this.count = 0; // pictures so far
      this._was = ''; // the view they are of
      this._light = ''; // and its hour and weather
      this._since = 0;
      this._maps = null;
    }

    static get SAMPLES() { return SAMPLES; }

    /** 0 to 1, how far it is. */
    get done() { return this.count / SAMPLES; }

    _key() {
      const r = this.render, c = r.camera;
      return [...c.matrixWorld.elements, ...c.projectionMatrix.elements].map((v) => v.toFixed(5)).join() + '|' + r.canvasSize().join();
    }

    /** Draws the next picture into the average and shows it; false if the game is to draw this frame itself. */
    draw() {
      const now = performance.now() / 1000, r = this.render;
      if (!this.want || !r.post) { this.rest(); return false; }
      r.camera.updateMatrixWorld();
      const key = this._key();
      if (key !== this._was) {
        this._was = key;
        this._since = now;
        this.count = 0;
        Rome.clock.held = false;
        return false;
      }
      if (now - this._since < HOLD) return false;
      if (!Rome.clock.held) { Rome.clock.held = true; this._light = ''; }
      const sky = r.skyClock, light = sky.hour.toFixed(4) + sky.weather;
      if (light !== this._light) { // the hour or the weather was set meanwhile: with the clock held it is there at once
        if (this._light) this._since = Math.max(this._since, now - HOLD * 2);
        this._light = light;
        this.count = 0;
      }
      if (now - this._since < QUIET) return false;
      if (!this.count) this._begin();
      if (this.count < SAMPLES) r.unsigned(() => this._sample(this.count++));
      this.show();
      return true;
    }

    /** Puts the average on the screen; false if there is none fit to be seen. */
    show() {
      if (this.count < FIRST) return false;
      const post = this.render.post;
      post.finish(post.lit(this._sum, this.render.camera, true));
      return true;
    }

    /** The view is another, or not wanted any more: begin again next time. */
    rest() {
      if (this._was) Rome.clock.held = false;
      this._was = '';
      this.count = 0;
    }

    /** Gives the memory back. */
    dispose() {
      this.rest();
      const m = this._maps, sky = this.render.skyMaps;
      if (!m) return;
      sky.near.value = sky.far.value = this.render.farShadow.map.value;
      for (const t of [m.sun, m.near, m.far, m.a, m.b]) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }
      this._maps = null;
    }

    _make() {
      const most = this.render.renderer.capabilities.maxTextureSize;
      const map = (size) => {
        const n = Math.min(size, most), depth = new THREE.DepthTexture(n, n);
        depth.compareFunction = THREE.LessEqualCompare;
        depth.minFilter = depth.magFilter = THREE.LinearFilter;
        return new THREE.WebGLRenderTarget(n, n, { depthTexture: depth, format: THREE.RedFormat });
      };
      const sum = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
      this._maps = { sun: map(SUN_SIZE), near: map(SKY_SIZE), far: map(SKY_SIZE), a: sum(), b: sum() };
      this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, DEPTH);
      this._cam.layers.mask = this.render.farShadowCamera.layers.mask;
      this._mix = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: MIX, uniforms: { tOld: { value: null }, tNew: { value: null }, uShare: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false,
      });
    }

    /** What stays the same for all pictures of a view: where the maps lie, and how large the fine one is. */
    _begin() {
      if (!this._maps) this._make();
      const r = this.render, cam = r.camera, [w, h] = r.canvasSize(), m = this._maps;
      m.a.setSize(w, h);
      m.b.setSize(w, h);
      const ahead = cam.getWorldDirection(new THREE.Vector3()), flat = Math.hypot(ahead.x, ahead.z);
      const ground = this.heightAt ? this.heightAt(cam.position.x, cam.position.z) : 0, high = Math.max(0, cam.position.y - ground);
      // Low down only the street is near; from the air the fine map takes in what the picture's lower half shows.
      this._near = Math.min(700, Math.max(130, high * 4));
      const at = (reach) => new THREE.Vector3(cam.position.x + ahead.x * reach * 0.6, ground, cam.position.z + ahead.z * reach * 0.6);
      this._nearAt = at(this._near * Math.min(1, flat * 1.5));
      this._farAt = at(REACH);
      this._share = r.roofed() ? ROOFED : SKY;
      if (this.onBegin) this.onBegin();
    }

    /** Draws what casts a shadow into `target` as seen from direction `d`, `reach` m each way round `at`; `matrix` becomes the way into it. */
    _shadow(target, d, at, reach, matrix) {
      const r = this.render.renderer, cam = this._cam, scene = this.render.scene;
      cam.left = cam.bottom = -reach;
      cam.right = cam.top = reach;
      cam.updateProjectionMatrix();
      cam.up.set(0, 1, 0);
      if (d.y > 0.95) cam.up.set(0, 0, -1);
      cam.position.copy(at).addScaledVector(d, BACK);
      cam.lookAt(at);
      cam.updateMatrixWorld();
      matrix.copy(HALF).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const auto = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      scene.overrideMaterial = this.render.farShadowMaterial;
      r.setRenderTarget(target);
      r.clear();
      r.render(scene, cam);
      scene.overrideMaterial = null;
      r.shadowMap.autoUpdate = auto;
    }

    _sample(i) {
      const R = this.render, r = R.renderer, m = this._maps, cam = R.camera, sky = R.skyMaps, far = R.farShadow, U = Rome.textures.sharp;
      const sun = R.sunDirection, kept = { sun: sun.clone(), map: far.map.value, matrix: far.matrix.value.clone(), texel: far.fade.value.z, near: far.near.value, fade: U.fade.value.clone() };
      const e = cam.projectionMatrix.elements, shift = [e[8], e[9]];

      // the sun, at a point of its disc
      const a = 2 * Math.PI * spread(i, 0.7548776662), q = SUN * Math.sqrt(spread(i, 0.5698402910));
      const side = new THREE.Vector3(-sun.z, 0, sun.x).normalize(), up = new THREE.Vector3().crossVectors(side, sun);
      sun.addScaledVector(side, Math.cos(a) * q).addScaledVector(up, Math.sin(a) * q).normalize();
      const matrix = new THREE.Matrix4();
      this._shadow(m.sun, sun, this._farAt, REACH, matrix);
      far.map.value = m.sun.depthTexture;
      far.matrix.value.copy(matrix);
      far.fade.value.z = 1 / m.sun.width;
      far.near.value = 0.5;
      R.aimSun(new THREE.Vector3(spread(i, 0.8191725134), spread(i, 0.6710436067), spread(i, 0.5497004779)).multiplyScalar(0.25)); // off the raster of its map, another way each time

      // the sky, from a direction of the dome: all parts of it alike
      const y = 0.05 + 0.95 * spread(i, 0.6180339887), f = 2 * Math.PI * spread(i, 0.4142135624), s = Math.sqrt(1 - y * y);
      const d = new THREE.Vector3(Math.cos(f) * s, y, Math.sin(f) * s);
      this._shadow(m.near, d, this._nearAt, this._near, sky.nearMatrix.value);
      this._shadow(m.far, d, this._farAt, REACH, sky.farMatrix.value);
      sky.near.value = m.near.depthTexture;
      sky.far.value = m.far.depthTexture;
      sky.from.value.set(d.x, d.y, d.z, this._share);
      sky.texel.value.set((2 * this._near) / m.near.width, (2 * REACH) / m.far.width);

      // the picture
      const [w, h] = R.canvasSize();
      e[8] += (2 * spread(i, 0.7548776662) - 1) / w;
      e[9] += (2 * spread(i, 0.5698402910) - 1) / h;
      U.fine.value.set(FINE, Math.log2(FINE));
      U.fade.value.multiplyScalar(FADE);
      R.post.draw(R.scene, cam);

      e[8] = shift[0];
      e[9] = shift[1];
      sun.copy(kept.sun);
      far.map.value = kept.map;
      far.matrix.value.copy(kept.matrix);
      far.fade.value.z = kept.texel;
      far.near.value = kept.near;
      sky.from.value.w = 0;
      U.fine.value.set(1, 0);
      U.fade.value.copy(kept.fade);

      const u = this._mix.uniforms;
      u.tOld.value = m.a.texture;
      u.tNew.value = R.post.sceneTarget.texture;
      u.uShare.value = 1 / (i + 1);
      R.post.pass(this._mix, m.b);
      r.setRenderTarget(null);
      [m.a, m.b] = [m.b, m.a];
      this._sum = m.a;
    }
  }

  /**
   * GLSL: `romeSkySeen(open, p, n)`, the share of the sky's light that reaches the point p with normal n: `open`, the estimate, in
   * play; in a still for the one direction of this picture, which comes to 1 in the open over all of them.
   */
  Still.GLSL = `uniform highp sampler2DShadow uSkyNear; uniform highp sampler2DShadow uSkyFar; uniform mat4 uSkyNearM; uniform mat4 uSkyFarM; uniform vec4 uSkyFrom; uniform vec2 uSkyTexel;
          float romeSkySeen(float open, vec3 p, vec3 n) {
            if (uSkyFrom.w <= 0.0) return open;
            float c = max(dot(n, uSkyFrom.xyz), 0.0), lit = 1.0;
            if (c > 0.0) {
              vec3 off = n * 1.6 + uSkyFrom.xyz * 1.2;
              vec3 q = (uSkyNearM * vec4(p + off * uSkyTexel.x, 1.0)).xyz;
              if (min(q.x, q.y) > 0.002 && max(q.x, q.y) < 0.998) lit = texture(uSkyNear, q);
              else {
                q = (uSkyFarM * vec4(p + off * uSkyTexel.y, 1.0)).xyz;
                if (min(q.x, q.y) > 0.002 && max(q.x, q.y) < 0.998) lit = texture(uSkyFar, q);
              }
            }
            // a face that looks down gets its light from the ground, which no map tells
            return mix(open, 2.0 * c * lit / max(0.5 + 0.5 * n.y, 0.2), uSkyFrom.w * smoothstep(-0.55, -0.05, n.y));
          }`;

  Rome.Still = Still;
})(window.Rome);
