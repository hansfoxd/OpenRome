/**
 * RenderContext: the three.js renderer, scene, camera, lights and shadows. Gameplay
 * code never touches three.js directly. It goes through Renderable components
 * and RenderSyncSystem.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  /** Layer of everything that casts a shadow; the far shadow camera sees only this. */
  const SHADOW_LAYER = 1;
  /** Layer of cloth high overhead (the awning of the games): it casts a far shadow, but openness.js does not take it for a roof. */
  const CANOPY_LAYER = 3;
  /** Layer of the ground, which the height map of render/openness.js sees too. */
  const GROUND_LAYER = 2;
  /** The far shadow map is drawn in FAR_PARTS frames, begun again at most every FAR_WAIT ms while chunks stream in, and at once after a jump of FAR_JUMP m. */
  const FAR_PARTS = 12, FAR_WAIT = 200, FAR_JUMP = 400;
  /** Metres from the camera to the edge of the sun's sharp shadows, unless `setShadows` says otherwise; and how deep their box is, and how far towards the sun it begins. */
  const SHADOW_REACH = 110, SHADOW_DEPTH = 900, SHADOW_BACK = 300;
  const SHADOW_BIAS = -0.0012; // for a box of that depth
  /** Metres from the camera to the end of what is drawn from the air: past the far corner of the open country (render/country.js). */
  const COUNTRY = 24000;
  /** Metres: how far `pickCentre` looks first, before widening to its whole range. */
  const PICK_NEAR = 120;

  /** Whether this computer can draw into floating point targets, which render/post.js needs. Asked of a context of its own, before the canvas gets the one it keeps. */
  function floatTargets() {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) return false;
    const can = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return can;
  }

  /** Whether a mesh lies wholly more than `far` metres from `c` over the ground. */
  function beyondReach(mesh, c, far) {
    const b = mesh.geometry.boundingSphere, e = mesh.matrixWorld.elements;
    return !!b && !mesh.isInstancedMesh && Math.hypot(b.center.x + e[12] - c.x, b.center.z + e[14] - c.z) > far + 2 * b.radius;
  }

  class RenderContext {
    constructor(canvas, viewDistance) {
      this.viewDistance = viewDistance;
      // render/post.js smooths the picture in a buffer of its own and only lays it onto the canvas. A canvas that smooths as
      // well would keep four samples of every pixel for nothing and bring them together once more each frame, so it
      // smooths only where the picture is drawn straight onto it.
      const straight = /[?&]nopost/.test(window.location.search) || !floatTargets();
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: straight, stencil: straight, powerPreference: 'high-performance' });
      this._cap = 2; // device pixels per CSS pixel at most

      // Soft shadows from the sun, in a box that follows the camera.
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      // The picture is drawn at its true brightness and brought to the screen
      // by render/post.js. Without floating point targets (or with ?nopost)
      // it is drawn straight to the screen with the renderer's own filmic curve.
      const A = Rome.atmosphere;
      this.post = !/[?&]nopost/.test(window.location.search) && Rome.PostChain.supported(this.renderer)
        ? new Rome.PostChain(this.renderer) : null;
      this.renderer.toneMapping = this.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.92;

      this.scene = new THREE.Scene();
      this.renderer.setClearColor(P.sky);
      // The air is render/atmosphere.js. This fog object only switches fog on in the materials.
      A.install(viewDistance);
      Rome.lamplight.install();
      Rome.steam.install();
      this.scene.fog = new THREE.FogExp2(P.sky, 0.001);

      this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, viewDistance * 1.05);
      this.camera.rotation.order = 'YXZ';

      // Three lights. The sun: warm, low, the only one that casts shadows.
      // The sky: blue from above and earth-coloured from below, so shade is
      // cool and never black. The bounce (in render/textures.js): sunlight
      // thrown back up by the ground onto faces turned away from the sun.
      // render/sky.js moves them with the hour of the day and the weather.
      this.hemisphere = new THREE.HemisphereLight(P.skyLight, P.groundLight, A.settings.hemisphere);
      this.scene.add(this.hemisphere);
      // The light that casts shadows (sun by day, moon by night): this vector is the one in the shared uniforms.
      this.sunDirection = A.uniforms.uLightDir.value;
      this._shadowFrom = this.sunDirection.clone();
      const sun = new THREE.DirectionalLight(P.sun, A.settings.sun);
      sun.position.copy(this.sunDirection).multiplyScalar(300);
      sun.castShadow = true;
      sun.shadow.mapSize.set(4096, 4096);
      const half = (this.shadowHalfSize = SHADOW_REACH);
      const sc = sun.shadow.camera;
      sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
      sc.near = 10; sc.far = SHADOW_DEPTH;
      this._sunBack = SHADOW_BACK;
      sc.updateProjectionMatrix();
      sun.shadow.bias = SHADOW_BIAS;
      sun.shadow.normalBias = 0.5;
      sun.shadow.radius = 2.5;
      this.scene.add(sun);
      this.scene.add(sun.target);
      this.sun = sun;
      this._texel = (2 * half) / 4096;
      this._right = new THREE.Vector3();
      this._up = new THREE.Vector3();

      // Beyond the sun's shadow box, a second, coarse shadow map covers all
      // that is in view. The world stands still, so it is drawn again only
      // when the camera has moved far or a chunk has come or gone.
      // There are two of them: one is read while the next is drawn, a part of the city each frame.
      const FAR_SIZE = 4096;
      const reach = (this._farReach = viewDistance + 160);
      this._farMaps = [0, 1].map(() => {
        const depth = new THREE.DepthTexture(FAR_SIZE, FAR_SIZE);
        depth.compareFunction = THREE.LessEqualCompare;
        depth.minFilter = depth.magFilter = THREE.LinearFilter;
        return new THREE.WebGLRenderTarget(FAR_SIZE, FAR_SIZE, { depthTexture: depth, format: THREE.RedFormat }); // only the depth is used
      });
      this.farShadowCamera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 100, 6000);
      this.farShadowCamera.layers.set(SHADOW_LAYER);
      this.farShadowMaterial = new THREE.MeshBasicMaterial({
        colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4, fog: false,
      });
      this._farScene = new THREE.Scene(); // holds the part that is being drawn
      this._farScene.matrixWorldAutoUpdate = false;
      this._farScene.overrideMaterial = this.farShadowMaterial;
      this._farJob = null; // the map being drawn: { list, cost, at, share, matrix }
      this._farCentre = new THREE.Vector3(Infinity, 0, 0);
      this._farDirty = true;
      this._farNext = 0; // ms: not begun again before this time while chunks stream in
      this.farShadow = {
        map: { value: this._farMaps[0].depthTexture },
        matrix: { value: new THREE.Matrix4() },
        // x, y: where it fades in, metres from the eye (the edge of the sun's own box); z: one texel.
        fade: { value: new THREE.Vector3(half * 0.72, half * 0.97, 1 / FAR_SIZE) },
      };

      this.farShadow.near = { value: 1 }; // how far off a surface it is looked up, against what its grain in play needs

      // Two maps of what stands between each point and one direction of the sky, for a still (render/still.js); `from.w` is 0 in play.
      const none = this._farMaps[0].depthTexture;
      this.skyMaps = {
        near: { value: none }, far: { value: none }, nearMatrix: { value: new THREE.Matrix4() }, farMatrix: { value: new THREE.Matrix4() },
        from: { value: new THREE.Vector4(0, 1, 0, 0) }, texel: { value: new THREE.Vector2(1, 1) },
      };

      // How much of the sky each place sees: lanes, courts and the feet of walls are darker than open squares.
      this.openness = new Rome.Openness(this.renderer, [SHADOW_LAYER, GROUND_LAYER]);
      /** The far chunks laid together by tile (render/fartiles.js). */
      this.farTiles = Rome.FarTiles ? new Rome.FarTiles(this) : null;
      /** The crowns of the trees near the camera (render/leaves.js). */
      this.leaves = Rome.LeafField ? new Rome.LeafField(this) : null;

      this.sky = A.buildSky(viewDistance);
      this.scene.add(this.sky);
      this.mountains = Rome.mountains.build(viewDistance); // on the horizon, behind the city
      if (this.mountains) this.scene.add(this.mountains);
      /** The open country beyond the map (render/country.js), seen from the air; set by the game. */
      this.country = null;
      this.aloft = 0;
      /** The clock and the weather (render/sky.js); moved a step each frame by SkySystem. */
      this.skyClock = new Rome.Sky(this);

      /** One shared material for all plan geometry: flat shaded, coloured per vertex. */
      this.planMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      /** The same for the instanced props (render/props.js); a material of its own, so that three.js does not switch one between two programs. */
      this.propMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      // The ground is smooth: its mesh carries normals from the height field, so the grid of the field does not show as facets.
      this.groundMaterial = new THREE.MeshLambertMaterial({ color: P.ground });
      // The ruts of the rural roads lie in the ground's own triangles (world/tracks.js) and are blended over them.
      this.trackMaterial = new THREE.MeshLambertMaterial({ color: P.ground, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      this.waterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // its colour is that of the river or the pond (world/water.js)
      this.riverMaterial = new THREE.MeshLambertMaterial(); // the open Tiber (world/shore.js, render/riverwater.js)
      this.channelMaterial = new THREE.MeshLambertMaterial({ color: P.water, flatShading: true });
      for (const m of [this.waterMaterial, this.riverMaterial]) Rome.dryhull.keepOut(m);
      const tex = Rome.textures;
      const far = this.farShadow, open = this.openness, sky = this.skyMaps;
      tex.install(this.planMaterial, this.renderer, { far, open, sky, occlusion: true, windows: true, sway: true });
      tex.install(this.propMaterial, this.renderer, { far, open, sky, occlusion: true, windows: true, sway: true, plain: true });
      tex.install(this.groundMaterial, this.renderer, { far, open, sky, steep: true });
      tex.install(this.trackMaterial, this.renderer, { far, open, sky, steep: true, track: true });
      if (this.post && this.post.light) this.post.light.render = this;
      tex.install(this.waterMaterial, this.renderer, { far, scroll: [0.004, 0.0025], water: true });
      tex.install(this.riverMaterial, this.renderer, { far, open, sky, water: true, river: true });
      tex.install(this.channelMaterial, this.renderer, { far, scroll: [0.15, 0], occlusion: true }); // water in aqueduct channels, fast

      this._raycaster = new THREE.Raycaster();
      /** Called with the camera before each picture is drawn from it, by whoever leaves out what it does not show (render/props.js, ecs/systems/boats.js). */
      this.viewers = [];
      this.still = new Rome.Still(this);
      this._centre = new THREE.Vector2(0, 0);

      window.addEventListener('resize', () => this.resize());
      canvas.addEventListener('webglcontextlost', () => {
        window.RomeReport.add('picture', 'the graphics card dropped the picture (WebGL context lost)');
        window.RomeReport.tell('The graphics card has dropped the picture, most often because its memory is full. Save your changes, then reload the page.');
      });
      this.resize();
    }

    /** Most device pixels drawn per CSS pixel (1 to 2); the lever with the biggest effect on frame rate. */
    setPixelRatioCap(cap) {
      this._cap = cap;
      this.resize();
    }

    /** How far one sees, in metres, before everything has become haze, and how thick the air is against the weather's own. */
    setSight(far, clear) {
      const U = Rome.atmosphere.uniforms;
      U.uFar.value = far || this.viewDistance;
      U.uClear.value = clear || 1;
      this._reach();
    }

    /**
     * How far the view is that of the air, 0 (the streets) to 1, for an eye `high` metres above the ground: the haze that ends the
     * view makes way for the open country. Nothing is near up there, so the camera begins farther off: depth has as many steps as ever, and they are
     * needed far away.
     */
    setAloft(k, high) {
      const near = high > 130 ? Math.min(2, 0.1 + (high - 130) / 40) : 0.1, was = this.aloft;
      if (k === was && near === this.camera.near) return;
      this.aloft = Rome.atmosphere.uniforms.uAloft.value = k;
      this.camera.near = near;
      if (k > 0 !== was > 0) {
        if (this.country) this.country.visible = k > 0;
        if (this.mountains) this.mountains.whole(k > 0);
      }
      this._reach();
    }

    _reach() {
      this.camera.far = this.aloft > 0 ? COUNTRY : Rome.atmosphere.uniforms.uFar.value * 1.05;
      this.camera.updateProjectionMatrix();
    }

    /** The size of the picture in device pixels, [w, h]. */
    canvasSize() {
      const v = this.renderer.getDrawingBufferSize(this._size || (this._size = new THREE.Vector2()));
      return [v.x, v.y];
    }

    /** Whether the camera is under a roof. */
    roofed() {
      const ray = this._raycaster;
      ray.set(this.camera.position, new THREE.Vector3(0, 1, 0));
      ray.far = 80;
      return Rome.picking.hits(ray, this.pickables()).some((h) => h.distance > 0.2 && h.object.userData.owners);
    }

    /** Puts the sun's sharp shadows round the camera, `off` metres (a vector) aside. */
    aimSun(off) {
      const sun = this.sun;
      sun.target.position.copy(this.camera.position).add(off);
      sun.target.updateMatrixWorld();
      sun.position.copy(sun.target.position).addScaledVector(this.sunDirection, this._sunBack);
    }

    /** Whether the graphics card has reported, since this was last asked, that something did not fit into its memory. */
    outOfMemory() {
      const gl = this.renderer.getContext();
      let full = false;
      for (let i = 0, e; i < 8 && (e = gl.getError()) !== gl.NO_ERROR; i++) if (e === gl.OUT_OF_MEMORY) full = true;
      return full;
    }

    /** A function (x, y, z, r) that says whether a ball of radius `r` m there is in the view as it is now. */
    viewTest() {
      const cam = this.camera, ball = new THREE.Sphere();
      cam.updateMatrixWorld();
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      return (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return f.intersectsSphere(ball); };
    }

    /** The sun's own shadow box: `size` is its map in texels (2048, 4096), or 0 for no shadows from the sun at all; `reach` how many metres from the camera it ends. */
    setShadows(size, reach) {
      const sun = this.sun, half = reach || SHADOW_REACH;
      size = Math.min(size, this.renderer.capabilities.maxTextureSize);
      sun.castShadow = size > 0;
      if (sun.shadow.map && sun.shadow.mapSize.x !== size) { sun.shadow.map.dispose(); sun.shadow.map = null; } // without shadows its memory is free too
      if (size > 0) sun.shadow.mapSize.set(size, size);
      if (half !== this.shadowHalfSize) {
        const sc = sun.shadow.camera, more = half - SHADOW_REACH;
        this.shadowHalfSize = half;
        this._sunBack = SHADOW_BACK + more; // as far beyond the edge towards the sun as before
        sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
        sc.far = SHADOW_DEPTH + 2 * more;
        sc.updateProjectionMatrix();
        sun.shadow.bias = (SHADOW_BIAS * (SHADOW_DEPTH - sc.near)) / (sc.far - sc.near); // it is a share of the depth
        this.farShadow.fade.value.x = half * 0.72;
        this.farShadow.fade.value.y = half * 0.97;
      }
      this._texel = (2 * half) / sun.shadow.mapSize.x;
    }

    /** The part of the window the view fills, in CSS pixels: all of it, unless `setFrame` says otherwise. */
    get frame() { return this._frame || { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }; }

    /** Puts the view into `rect` { x, y, w, h } of the window (the editor layout, ui/workspace.js), or over all of it (null), from the next picture on. */
    setFrame(rect) {
      const was = this._frame;
      if (rect ? was && ['x', 'y', 'w', 'h'].every((k) => was[k] === rect[k]) : !was) return;
      this._frame = rect;
      this._framed = true;
    }

    resize() {
      const { w, h } = this.frame, ratio = Math.min(window.devicePixelRatio || 1, this._cap);
      if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
      if (this.post) this.post.resize();
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    /** Puts a mesh that is already drawn into the far shadow map as cloth overhead, or takes it out again. */
    canopyShadow(mesh, on) {
      if (on === mesh.layers.isEnabled(CANOPY_LAYER)) return;
      if (on) mesh.layers.enable(CANOPY_LAYER); else mesh.layers.disable(CANOPY_LAYER);
      this.farShadowCamera.layers.enable(CANOPY_LAYER);
      this._farDirty = true;
    }

    /** Adds a static object. Its matrix is baked now and not recomputed. */
    addStatic(object) {
      object.matrixAutoUpdate = false;
      object.updateMatrix();
      const water = object.material === this.waterMaterial || object.material === this.riverMaterial;
      if (water) object.renderOrder = Rome.dryhull.ORDER.water;
      // The ground is left out of the far shadow map: at its coarse grain a slope turned from the sun would stripe itself.
      const far = !water && object.material !== this.groundMaterial && !object.userData.noFarShadow;
      object.traverse((o) => {
        if (!o.isMesh) return;
        o.receiveShadow = true;
        o.castShadow = !water && o.userData.castShadow !== false;
        if (far) o.layers.enable(SHADOW_LAYER);
        if (object.material === this.groundMaterial) o.layers.enable(GROUND_LAYER);
      });
      this.scene.add(object);
      object.updateMatrixWorld(true);
      if (far && this._farJob) this._addToFarJob(object); // it may stand in for one that was just taken away
      if (!object.userData.overlay) this._farDirty = this.openness.dirty = true; // an edit mode's markers cast nothing
    }

    /** The meshes a ray is tried on: the scene's, and the far chunks whose tile is drawn in their place (render/fartiles.js). */
    *pickables() {
      yield* this.scene.children;
      if (this.farTiles) yield* this.farTiles.hidden;
    }

    /** What casts a far shadow or closes the sky has changed without `addStatic` or `remove`. */
    touched() { this._farDirty = this.openness.dirty = true; }

    remove(object) {
      if (!object.userData.overlay) this._farDirty = this.openness.dirty = true;
      this.scene.remove(object);
      object.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }

    /**
     * What lies under the middle of the view: `{ kind, id, x, y, z, distance }`
     * for the nearest surface within `range` metres, or null. `kind` and `id`
     * name the plan record the surface was built from, read from the
     * `userData.owners` list of its mesh; a mesh without one is passed over.
     * Streets, water and wall lines lie on the ground and can dip a little
     * under it, so one of them within a metre behind the ground wins over it.
     */
    pickCentre(range) {
      return this.pickAt(this._centre, range);
    }

    /** The same through any point of the view; `ndc` is a Vector2, -1 to 1 across and up. */
    pickAt(ndc, range) {
      // The cost grows with the length of the ray (render/picking.js), and almost every aim ends on something near: look
      // along the first PICK_NEAR metres and widen to the whole range only if that gave no answer. A hit well
      // inside the near range is the same one the long ray would have returned (hits come nearest first).
      if (range > PICK_NEAR + 2) {
        const near = this._pick(ndc, PICK_NEAR);
        if (near && near.distance < PICK_NEAR - 2) return near;
      }
      return this._pick(ndc, range);
    }

    _pick(ndc, range) {
      const ray = this._raycaster;
      this.camera.updateMatrixWorld();
      ray.setFromCamera(ndc, this.camera);
      ray.far = range;
      let ground = null;
      for (const hit of Rome.picking.hits(ray, this.pickables())) {
        const { owners, recordAt } = hit.object.userData;
        if (recordAt) { // instanced props: a record for each copy
          const rec = recordAt(hit.instanceId);
          if (!rec) continue;
          return ground && hit.distance > ground.distance + 1 ? ground : Object.assign(rec, { x: hit.point.x, y: hit.point.y, z: hit.point.z, distance: hit.distance });
        }
        if (!hit.object.isMesh || !owners || !owners.length) continue;
        if (ground && hit.distance > ground.distance + 1) break;
        // The last owner that starts at or before the triangle that was hit.
        let lo = 0;
        let hi = owners.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (owners[mid].from <= hit.faceIndex) lo = mid;
          else hi = mid - 1;
        }
        const o = owners[lo];
        const found = { kind: o.kind, id: o.id, x: hit.point.x, y: hit.point.y, z: hit.point.z, distance: hit.distance };
        if (o.kind !== 'terrain') return found;
        if (!ground) ground = found;
      }
      return ground;
    }

    /** What an edit mode aims with: the point `px` of the view (CSS pixels) as `ndc`, and the ray through it, { o, d }. */
    aim(px) {
      this.camera.updateMatrixWorld();
      const f = this.frame, ndc = new THREE.Vector2(((px[0] - f.x) / f.w) * 2 - 1, 1 - ((px[1] - f.y) / f.h) * 2);
      this._raycaster.setFromCamera(ndc, this.camera);
      const { origin, direction } = this._raycaster.ray;
      return { ndc, px, o: origin.toArray(), d: direction.toArray() };
    }

    /** Where the world point (x, y, z) is on the view, in CSS pixels, or null behind the camera. */
    toScreen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
      if (v.z > -this.camera.near) return null;
      v.applyMatrix4(this.camera.projectionMatrix);
      const f = this.frame;
      return [f.x + ((v.x + 1) / 2) * f.w, f.y + ((1 - v.y) / 2) * f.h];
    }

    /** Metres that one CSS pixel covers at distance `dist`. */
    metresPerPixel(dist) {
      return (2 * dist * Math.tan((this.camera.fov * Math.PI) / 360)) / this.frame.h;
    }

    /** Runs `draw` with the signs of the game out of the scene: icons, the travel marker, the handles of the builder (`userData.sign`, world/factories.js). */
    unsigned(draw) {
      const signs = this.scene.children.filter((o) => o.userData.sign && o.visible);
      for (const o of signs) o.visible = false;
      try { draw(); } finally { for (const o of signs) o.visible = true; }
    }

    /**
     * The view as a PNG file (a promise of a Blob), without the signs. It is drawn again here, as a canvas can only be read right after that.
     * `over(ctx)`, if given, draws on it, in pixels of the page but as fine as the picture is.
     */
    picture(over) {
      this.unsigned(() => {
        if (this.still.show()) return;
        if (this.post) this.post.render(this.scene, this.camera);
        else this.renderer.render(this.scene, this.camera);
      });
      let canvas = this.renderer.domElement;
      if (over) {
        const view = canvas, ctx = (canvas = Object.assign(document.createElement('canvas'), { width: view.width, height: view.height })).getContext('2d');
        ctx.drawImage(view, 0, 0);
        ctx.scale(view.width / window.innerWidth, view.height / window.innerHeight);
        over(ctx);
      }
      return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('the browser could not make the picture'))), 'image/png'));
    }

    /**
     * Has the browser make the shader programs of all that is in the scene, one at a time, before the first picture needs
     * them all at once. `onStep(done, total)` is awaited before each. On Windows the browser hands them to Microsoft's
     * compiler, which takes many seconds over the long ones (GLSL in atmosphere.js); elsewhere this is soon over.
     */
    async prepare(onStep) {
      const r = this.renderer, kinds = new Map();
      if (this.leaves) this.leaves.update(this.camera.position); // makes its meshes when it is first asked
      this.scene.traverse((o) => {
        for (const m of o.material ? [].concat(o.material) : []) {
          const key = [m.uuid, !!o.isInstancedMesh, !!o.instanceColor, !!o.receiveShadow].join(); // each has a program of its own
          if (!kinds.has(key)) kinds.set(key, { object: o, material: m });
        }
      });
      let n = 0;
      for (const { object, material } of kinds.values()) {
        await onStep(n++, kinds.size);
        r.setRenderTarget(this.post ? this.post.sceneTarget : null); // the program also depends on what is drawn on
        r.compile(object, this.camera, this.scene);
        r.setRenderTarget(null);
        const program = r.properties.get(material).currentProgram;
        if (program) program.getUniforms(); // waits until it is made
      }
    }

    /** Draws the next frame; without the signs while `clean` is set (the photo mode, ui/photo.js). */
    render() {
      if (this.clean) this.unsigned(() => this._render());
      else this._render();
    }

    _render() {
      if (this._framed) { // here, so that the emptied canvas is never seen
        const f = this._frame, style = this.renderer.domElement.style;
        this._framed = false;
        style.cssText = f ? 'position: fixed; left: ' + f.x + 'px; top: ' + f.y + 'px; width: ' + f.w + 'px; height: ' + f.h + 'px' : '';
        this.resize();
      }
      for (const see of this.viewers) see(this.camera); // the camera is where this picture is taken from
      // Centre the shadow box on the camera, snapped to shadow texels so edges do not crawl.
      const cam = this.camera.position;
      this.sky.position.copy(cam);
      const sun = this.sun;
      const e = sun.shadow.camera.matrixWorld.elements; // set by the last frame's shadow pass
      this._right.set(e[0], e[1], e[2]);
      this._up.set(e[4], e[5], e[6]);
      const t = this._texel;
      const sx = Math.round(cam.dot(this._right) / t) * t;
      const sy = Math.round(cam.dot(this._up) / t) * t;
      const lookDir = this.sunDirection;
      const along = cam.dot(lookDir);
      sun.target.position.copy(this._right).multiplyScalar(sx).addScaledVector(this._up, sy).addScaledVector(lookDir, along);
      sun.target.updateMatrixWorld();
      sun.position.copy(sun.target.position).addScaledVector(lookDir, this._sunBack);
      Rome.textures.time.value = Rome.clock.t;
      if (Rome.particleSettings && Rome.particleSettings.windNow) Rome.textures.wind.value.fromArray(Rome.particleSettings.windNow);
      if (this.farTiles) this.farTiles.update();
      if (this.leaves) this.leaves.update(cam);
      if (this.still.draw()) return;
      // Never both in one frame: the openness draws the whole neighbourhood once, the far shadow a part of the city.
      if (!Number.isFinite(this._farCentre.x) || !this.openness.update(this.scene, cam)) this._updateFarShadow();
      if (this.post) this.post.render(this.scene, this.camera);
      else this.renderer.render(this.scene, this.camera);
    }

    /**
     * Draws the far shadow map again if the camera has left its middle or the world has changed: FAR_PARTS frames long a part
     * of the city, into a map of its own that takes the place of the old one when it is whole. Drawn in one frame it is twice
     * as many triangles as the picture itself, and in fast flight that was a hitch several times a second. After a jump the
     * old map is of no use, and the new one is drawn at once. True if this frame drew any of it.
     */
    _updateFarShadow() {
      const cam = this.camera.position, c = this._farCentre;
      const STEP = 128;
      const x = Math.round(cam.x / STEP) * STEP, z = Math.round(cam.z / STEP) * STEP;
      const jumped = !(Math.hypot(x - c.x, z - c.z) < FAR_JUMP);
      if (this._farJob && !jumped) { this._drawFarPart(); return true; }
      let moved = x !== c.x || z !== c.z;
      // The light has swung more than a degree and a half: the coarse shadows are drawn again.
      if (this.sunDirection.dot(this._shadowFrom) < 0.99966) { moved = true; this._shadowFrom.copy(this.sunDirection); }
      const now = performance.now();
      if (!moved && (!this._farDirty || now < this._farNext)) return false;
      this._farDirty = false;
      this._farNext = now + FAR_WAIT;
      c.set(x, 0, z);
      const sc = this.farShadowCamera;
      sc.position.copy(c).addScaledVector(this.sunDirection, 3000);
      sc.lookAt(c);
      sc.updateMatrixWorld();
      const matrix = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);

      const job = (this._farJob = { list: [], cost: [], at: 0, share: 0, matrix });
      for (const o of this.scene.children) this._addToFarJob(o);
      job.share = job.cost.reduce((a, b) => a + b, 0) / FAR_PARTS;
      const r = this.renderer;
      r.setRenderTarget(this._farMaps[1]);
      r.clear();
      r.setRenderTarget(null);
      do this._drawFarPart(); while (jumped && this._farJob);
      return true;
    }

    /** Puts an object on the list of the map being drawn, if any of it casts a far shadow. */
    _addToFarJob(object) {
      let n = 0;
      const c = this._farCentre, far = this._farReach * Math.SQRT2; // most of the city can be out of its reach, seen from the air
      object.traverse((o) => { if (o.isMesh && o.layers.test(this.farShadowCamera.layers) && !beyondReach(o, c, far)) n += o.geometry.getAttribute('position').count; });
      if (n) { this._farJob.list.push(object); this._farJob.cost.push(n); }
    }

    /** Draws the next part of the far shadow map, and shows the map if that was the last. */
    _drawFarPart() {
      const job = this._farJob, r = this.renderer, part = this._farScene.children;
      for (let n = 0; job.at < job.list.length && n < job.share; job.at++) {
        if (job.list[job.at].parent !== this.scene) continue; // taken away since
        part.push(job.list[job.at]);
        n += job.cost[job.at];
      }
      const auto = r.shadowMap.autoUpdate, clear = r.autoClear;
      r.shadowMap.autoUpdate = r.autoClear = false;
      r.setRenderTarget(this._farMaps[1]);
      r.render(this._farScene, this.farShadowCamera);
      r.setRenderTarget(null);
      r.shadowMap.autoUpdate = auto;
      r.autoClear = clear;
      part.length = 0;
      if (job.at < job.list.length) return;
      this._farMaps.reverse();
      this.farShadow.map.value = this.skyMaps.near.value = this.skyMaps.far.value = this._farMaps[0].depthTexture; // in play the sky's maps only have to be some map
      this.farShadow.matrix.value.copy(job.matrix);
      this._farJob = null;
    }
  }

  Rome.RenderContext = RenderContext;
})(window.Rome);
