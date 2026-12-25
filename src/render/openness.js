/**
 * Openness: how much of the sky each point of the city sees, for the shader patch in render/textures.js.
 *
 * The light of the sky reaches a wide square freely and the foot of a wall, a lane or a court hardly at all. That
 * is worked out here on the graphics card, from what is really drawn, so it needs no data in the meshes and follows
 * every edit: the city round the camera is drawn once from straight above into a height map, and the heights are
 * blurred at two widths. Red holds the mean height of what stands within a few metres (`NEAR`), green within a lane
 * or a court (`WIDE`), both in metres above BASE; blue the height itself, by which the rain knows what lies dry under a
 * roof. A surface that lies far under the mean of its surroundings is shut
 * in; one level with it is open. On an even slope the mean is the slope's own height, so hills stay clear.
 *
 * It is drawn again only when the camera has moved STEP metres or a chunk has come or gone; a frame costs one
 * texture read. Beyond the map everything counts as open.
 */
(function (Rome) {
  'use strict';

  const REACH = 384; // m, half the side of the map
  const HEIGHT_SIZE = 1536; // texels of the height map (0.5 m)
  const SIZE = 768; // texels of the blurred map (1 m)
  const STEP = 64; // m the camera moves before the map follows
  const WAIT = 20; // frames between redraws while chunks stream in
  const TOP = 500, DEPTH = 600; // m: the eye above the city, and how far down it sees
  const BASE = 35; // m above the sea that the stored heights count from (half floats are finest near 0)
  const NEAR = 1.5, WIDE = 7; // m, standard deviations of the two blurs

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  /** Depth to height, four texels to one. Where nothing is drawn (past the map's edge) the ground counts as low. */
  const HEIGHT = `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    float h(vec2 o) { float d = texture2D(tSrc, vUv + o * uTexel).r; return d > 0.9999 ? -30.0 : ${(TOP - BASE).toFixed(1)} - d * ${DEPTH.toFixed(1)}; }
    void main() { float m = 0.25 * (h(vec2(-0.5)) + h(vec2(0.5, -0.5)) + h(vec2(-0.5, 0.5)) + h(vec2(0.5))); gl_FragColor = vec4(m, m, m, 1.0); }`;

  /** One direction of both blurs. */
  const BLUR = `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec2 sum = vec2(0.0), weight = vec2(0.0);
      for (int i = -18; i <= 18; i++) {
        float x = float(i);
        vec2 w = exp(-0.5 * x * x / vec2(${(NEAR * NEAR).toFixed(2)}, ${(WIDE * WIDE).toFixed(2)}));
        sum += texture2D(tSrc, vUv + x * uTexel).rg * w;
        weight += w;
      }
      gl_FragColor = vec4(sum / weight, texture2D(tSrc, vUv).b, 1.0);
    }`;

  class Openness {
    /** `layers`: the camera layers that hold what stands still (the far shadow's layer and the ground). */
    constructor(renderer, layers) {
      this.renderer = renderer;
      this.dirty = true;
      this._wait = 0;
      this._centre = new THREE.Vector2(Infinity, 0);

      const depth = new THREE.DepthTexture(HEIGHT_SIZE, HEIGHT_SIZE, THREE.UnsignedIntType);
      depth.minFilter = depth.magFilter = THREE.NearestFilter;
      this.heightTarget = new THREE.WebGLRenderTarget(HEIGHT_SIZE, HEIGHT_SIZE, { depthTexture: depth, format: THREE.RedFormat });
      const soft = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      this.a = new THREE.WebGLRenderTarget(SIZE, SIZE, soft);
      this.b = new THREE.WebGLRenderTarget(SIZE, SIZE, soft);

      this.camera = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 0, DEPTH);
      this.camera.up.set(0, 0, -1);
      this.camera.layers.disableAll();
      for (const l of layers) this.camera.layers.enable(l);
      this.material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false });

      const pass = (fragmentShader) => new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader, uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
        depthTest: false, depthWrite: false, toneMapped: false,
      });
      this.heightMat = pass(HEIGHT);
      this.blurMat = pass(BLUR);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
      this.quad = new THREE.Mesh(g, this.heightMat);
      this.quad.frustumCulled = false;
      this.quadScene = new THREE.Scene();
      this.quadScene.add(this.quad);
      this.quadCamera = new THREE.Camera();

      /** For the shader patch: the map; and x, y: the world position of its middle, z: 1 / its side, w: 1 once it is drawn. */
      this.map = { value: this.a.texture };
      this.box = { value: new THREE.Vector4(0, 0, 1 / (2 * REACH), 0) };
    }

    _pass(material, source, u, v, target) {
      material.uniforms.tSrc.value = source;
      material.uniforms.uTexel.value.set(u, v);
      this.quad.material = material;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.quadScene, this.quadCamera);
    }

    /** Draws the map again if the camera (at `eye`) has left its middle or the world has changed. True if it did. */
    update(scene, eye) {
      const x = Math.round(eye.x / STEP) * STEP, z = Math.round(eye.z / STEP) * STEP;
      const moved = x !== this._centre.x || z !== this._centre.y;
      if (this._wait > 0) this._wait--;
      if (!moved && (!this.dirty || this._wait > 0)) return false;
      this.dirty = false;
      this._wait = WAIT;
      this._centre.set(x, z);
      const cam = this.camera;
      cam.position.set(x, TOP, z);
      cam.lookAt(x, 0, z);
      cam.updateMatrixWorld();

      const r = this.renderer;
      const auto = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      scene.overrideMaterial = this.material;
      r.setRenderTarget(this.heightTarget);
      r.clear();
      r.render(scene, cam);
      scene.overrideMaterial = null;
      this._pass(this.heightMat, this.heightTarget.depthTexture, 1 / HEIGHT_SIZE, 1 / HEIGHT_SIZE, this.a);
      this._pass(this.blurMat, this.a.texture, 1 / SIZE, 0, this.b);
      this._pass(this.blurMat, this.b.texture, 0, 1 / SIZE, this.a);
      r.setRenderTarget(null);
      r.shadowMap.autoUpdate = auto;
      this.box.value.set(x, z, 1 / (2 * REACH), 1);
      return true;
    }
  }

  /**
   * GLSL: `romeOpenness(p, n)`. x: 1 where the whole sky is seen, down to about 0.4 in a corner. y: how far the point
   * lies between houses with nothing over it (a lane, a narrow court): 0 in the open and under a roof, about 0.5 in a
   * street of tall houses. Such a place gets light from its own walls, which catch the sun higher up. The point is
   * moved a little off a wall first, so a wall is judged by the street in front of it and not by its own building.
   */
  Openness.GLSL = `uniform sampler2D uOpenMap; uniform vec4 uOpenBox;
          vec2 romeOpenness(vec3 p, vec3 n) {
            vec2 q = (p.xz + n.xz * 2.0 - uOpenBox.xy) * uOpenBox.z;
            float w = uOpenBox.w * (1.0 - smoothstep(0.36, 0.48, max(abs(q.x), abs(q.y))));
            if (w <= 0.0) return vec2(1.0, 0.0);
            vec2 over = max(texture2D(uOpenMap, vec2(0.5 + q.x, 0.5 - q.y)).rg + ${BASE.toFixed(1)} - p.y, 0.0);
            float open = 1.0 / ((1.0 + over.y / ${WIDE.toFixed(1)}) * (1.0 + 0.55 * min(over.x, 2.0) / ${NEAR.toFixed(1)}));
            float lane = over.y / (over.y + ${WIDE.toFixed(1)}) * (1.0 - 0.85 * smoothstep(1.0, 6.0, over.x));
            open /= 1.0 - (0.45 + 0.4 * lane) * (1.0 - open); // what the walls and the paving pass on to each other
            return mix(vec2(1.0, 0.0), vec2(open, lane), w);
          }
          /** 1 where rain falls on a point, 0 under a roof (and on the paving close under a wall, as eaves reach out). */
          float romeRained(vec3 p, vec3 n) {
            vec2 q = (p.xz + n.xz * 1.5 - uOpenBox.xy) * uOpenBox.z;
            if (uOpenBox.w < 0.5 || max(abs(q.x), abs(q.y)) > 0.48) return 1.0;
            return 1.0 - smoothstep(0.5, 1.6, texture2D(uOpenMap, vec2(0.5 + q.x, 0.5 - q.y)).b + ${BASE.toFixed(1)} - p.y);
          }`;

  Openness.TOP = TOP;
  Openness.DEPTH = DEPTH;
  Openness.BASE = BASE;
  Rome.Openness = Openness;
})(window.Rome);
