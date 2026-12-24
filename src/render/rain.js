/**
 * Rain: falling drops round the camera and the small splashes where they land, drawn as one instanced mesh in one draw
 * call. Nothing is updated on the CPU but a few uniforms: the vertex shader works out where each drop is.
 *
 *   Drops    fill three boxes round the eye, one in the other (LEVELS): fine ones close by, longer and paler ones further
 *            off that stand for many. A drop that leaves its box comes in again on the other side. How far the rain has
 *            fallen is added up frame by frame (`uDrift`), so a change of the wind bends the rain and does not throw it
 *            about; a drop falls at one of a few speeds (eighths), so that the sum can start again at 0 without a jump.
 *   Streaks  a drop is drawn as the way it goes past the eye while a shutter is open: upright for someone who stands,
 *            slanting towards one who runs, lying flat in fast flight. None is thinner than a pixel; it gets paler instead.
 *   Roofs    no rain falls under one: a drop lower than what the city shows from above (the height map that
 *            render/openness.js draws round the camera) is folded away. The splashes stand on that same surface.
 *
 * How much falls follows `uRain` (render/sky.js). The ground gets dark, wet and full of puddles in render/textures.js.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** The smallest box, metres; the others are 3 and 6 times as large (`uBox * SCALE`). */
    box: [16, 12, 16],
    /** Drops in each box, and splashes. */
    drops: [2800, 6500, 8000],
    splashes: 1500,
    /** Share of them drawn at each quality (ui/quality.js). */
    share: { low: 0.45, medium: 0.7 },
    /** Metres a second straight down, and sideways for each unit of wind (1.1 on a clear day, twice that in rain). */
    speed: 9,
    lean: 1.1,
    /** Seconds the shutter is open, and the longest streak in metres. */
    shutter: 0.06,
    longest: 1.5,
    /** How opaque a drop is. */
    alpha: 0.6,
  };
  const SCALE = [1, 3, 6];
  const SPEEDS = 8; // a drop falls at a whole number of eighths of the speed
  const SPLASH = 3; // the kind after the three boxes

  const VERTEX = () => Rome.atmosphere.glsl() + `
    attribute vec4 aSeed; // place in the box (0..1), and a number of its own (0..1)
    attribute float aKind; // 0, 1, 2: the box it is in; 3: a splash
    uniform vec3 uBox;
    uniform vec3 uDrift;     // how far the rain has come
    uniform vec3 uPast;      // how the rain goes past the eye, m/s
    uniform float uShutter;
    uniform float uLongest;
    uniform float uPixel;    // size of a pixel at 1 m, metres
    uniform float uBeat;     // seconds, for the splashes
    uniform highp sampler2D uRoofs; // depth of the city seen from straight above
    uniform vec4 uRoofBox;          // its middle (x, z), 1 / its side, and 1 once it is drawn
    varying vec2 vAt;        // across (-1..1) and along (0..1)
    varying float vAlpha;
    varying vec3 vTint;
    varying float vSplash;   // 0: a drop; else 1 + how far on the splash is
    varying float vSeed;
    /** Height of what the sky sees at a place; very low where that is not known. */
    float roofAt(vec2 at) {
      vec2 q = (at - uRoofBox.xy) * uRoofBox.z;
      if (uRoofBox.w < 0.5 || max(abs(q.x), abs(q.y)) > 0.495) return -1000.0;
      float d = texture2D(uRoofs, vec2(0.5 + q.x, 0.5 - q.y)).r;
      return d > 0.9999 ? -1000.0 : ROOF_TOP - d * ROOF_DEPTH;
    }
    void main() {
      vAt = position.xy;
      vSplash = 0.0;
      vSeed = aSeed.w;
      vAlpha = smoothstep(aSeed.w - 0.06, aSeed.w, uRain * 1.06 - 0.06);
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // outside the picture, unless it is seen
      if (vAlpha <= 0.0) return;
      vec3 p;
      if (aKind > 2.5) {
        float beat = uBeat * (3.2 + 1.2 * aSeed.y) + aSeed.w * 7.0, n = floor(beat), side = uBox.x * 1.5;
        vec2 at = fract(aSeed.xz + vec2(romeHash(vec2(n, aSeed.w * 91.0)), romeHash(vec2(aSeed.w * 57.0, n)))) * side;
        at = mod(at - cameraPosition.xz + side * 0.5, side) - side * 0.5;
        p = vec3(cameraPosition.x + at.x, 0.0, cameraPosition.z + at.y);
        p.y = roofAt(p.xz) + 0.01;
        float d = distance(p, cameraPosition);
        vAlpha *= 0.55 * (1.0 - smoothstep(side * 0.2, side * 0.5, d));
        if (vAlpha <= 0.0) return;
        vSplash = 1.0 + fract(beat);
        vec3 across = normalize(vec3(cameraPosition.z - p.z, 0.0, p.x - cameraPosition.x) + 1e-5);
        float size = 0.03 + 0.035 * aSeed.y;
        p += across * position.x * size + vec3(0.0, position.y * size * 1.5, 0.0);
      } else {
        float scale = aKind < 0.5 ? 1.0 : aKind < 1.5 ? 3.0 : 6.0;
        vec3 box = uBox * scale;
        float speed = (7.0 + floor(aSeed.w * 97.0 - 3.0 * floor(aSeed.w * 97.0 / 3.0))) / ${SPEEDS.toFixed(1)}; // 7, 8 or 9 eighths
        vec3 rel = mod(aSeed.xyz * box + uDrift * speed - cameraPosition + box * 0.5, box) - box * 0.5;
        float d = length(rel);
        // into the next box and out of the last, and none right in front of the eye
        vAlpha *= (1.0 - smoothstep(0.34 * box.x, 0.5 * box.x, d)) * smoothstep(0.045 * box.x, 0.16 * box.x, d);
        if (vAlpha <= 0.0) return;
        p = cameraPosition + rel;
        if (p.y < roofAt(p.xz) - 0.05) return;
        // the rain comes in sheets that travel with the wind
        vec2 sheet = p.xz - uDrift.xz;
        vAlpha *= 0.68 + 0.32 * sin(sheet.x * 0.131 + sheet.y * 0.0654 + uBeat * 0.6) * sin(sheet.y * 0.1636 - sheet.x * 0.0327 - uBeat * 0.4);
        vec3 streak = uPast * uShutter * (0.75 + 0.25 * scale);
        streak *= min(1.0, uLongest / length(streak));
        vec3 across = cross(streak, rel);
        float l = length(across);
        across = l > 1e-4 ? across / l : vec3(1.0, 0.0, 0.0);
        float wide = 0.003 * (0.7 + 0.6 * aSeed.w) * sqrt(scale), pixel = d * uPixel, drawn = max(wide, pixel * 0.65);
        vAlpha *= sqrt(wide / drawn);
        p += across * position.x * drawn - streak * position.y;
      }
      // a drop shows the sky from the other side: light before the city, a little dark before the sky
      vec3 dir = normalize(p - cameraPosition);
      vTint = mix(romeHaze(vec3(dir.x, abs(dir.y) * 0.3, dir.z)), uCloudLit, 0.35) * mix(1.25, 0.72, smoothstep(0.02, 0.3, dir.y)) + vec3(0.012);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;

  const FRAGMENT = `
    uniform float uOpacity;
    varying vec2 vAt;
    varying float vAlpha;
    varying vec3 vTint;
    varying float vSplash;
    varying float vSeed;
    void main() {
      float a;
      if (vSplash < 0.5) {
        a = (1.0 - vAt.x * vAt.x) * smoothstep(0.0, 0.12, vAt.y) * (1.0 - smoothstep(0.35, 1.0, vAt.y)); // the head is the brightest
      } else {
        // droplets that spring from where the drop hit, and fall again
        float t = vSplash - 1.0;
        a = 0.0;
        for (int i = 0; i < 4; i++) {
          float k = fract(vSeed * 13.7 + float(i) * 0.618), away = (float(i) - 1.5) * 0.5 + (k - 0.5) * 0.3;
          vec2 o = vAt - vec2(away * (0.25 + 0.75 * t), (0.55 + 0.4 * k) * 4.0 * t * (1.0 - t) + 0.06);
          a += 1.0 - smoothstep(0.04, 0.17, length(o * vec2(1.0, 0.8)));
        }
        a = min(a, 1.0) * (1.0 - t * t);
      }
      a *= vAlpha * uOpacity;
      if (a < 0.004) discard;
      gl_FragColor = vec4(vTint, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  class Rain {
    /** `openness`: render/openness.js, whose map tells what is under a roof. */
    constructor(openness) {
      const kinds = [];
      settings.drops.concat(settings.splashes).forEach((n, kind) => { for (let i = 0; i < n; i++) kinds.push(kind); });
      const n = (this.count = kinds.length), seed = new Float32Array(n * 4), kind = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        // in any order, so that a share of them is a share of each kind
        const j = i + Math.floor(Math.random() * (n - i));
        kind[i] = kinds[j];
        kinds[j] = kinds[i];
        seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      }
      const g = (this.geometry = new THREE.InstancedBufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
      g.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
      g.instanceCount = n;

      const u = (this.uniforms = {
        uRoofs: { value: openness.heightTarget.depthTexture },
        uRoofBox: openness.box,
        uBox: { value: new THREE.Vector3().fromArray(settings.box) },
        uDrift: { value: new THREE.Vector3() },
        uPast: { value: new THREE.Vector3(0, -settings.speed, 0) },
        uShutter: { value: settings.shutter },
        uLongest: { value: settings.longest },
        uPixel: { value: 0.0015 },
        uBeat: { value: 0 },
        uOpacity: { value: settings.alpha },
      });
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX().replace('ROOF_TOP', Rome.Openness.TOP.toFixed(1)).replace('ROOF_DEPTH', Rome.Openness.DEPTH.toFixed(1)),
        fragmentShader: FRAGMENT, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      });
      material.uniforms = u; // the very objects: some are shared, and written by others
      this.velocity = new THREE.Vector3(0, -settings.speed, 0);
      this._eye = new THREE.Vector3();
      this._eyeSpeed = new THREE.Vector3();
      this._then = Rome.clock.t;

      const mesh = (this.object = new THREE.Mesh(g, material));
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.renderOrder = 5; // over the glass, smoke and tracks that are blended too
      mesh.visible = false;
      mesh.userData.noFarShadow = true; // it throws no shadow, and is no roof
      mesh.userData.castShadow = false;
      mesh.onBeforeRender = (renderer, scene, camera) => this._view(renderer, camera);
    }

    /** Once a frame: the wind leans the rain, and nothing is drawn while it is dry. */
    frame(sky) {
      this.object.visible = sky.w.rain > 0.02;
      if (!this.object.visible) return;
      const wind = (Rome.particleSettings && Rome.particleSettings.windNow) || [0, 0];
      this.velocity.set(wind[0] * settings.lean, -settings.speed, wind[1] * settings.lean);
      this.geometry.instanceCount = Math.round(this.count * (settings.share[Rome.quality ? Rome.quality.current : ''] || 1));
    }

    /** Before it is drawn: how far the rain has come since the last picture, and how it goes past this camera. It stands still with the clock. */
    _view(renderer, camera) {
      const u = this.uniforms, eye = camera.position, now = Rome.clock.t, dt = Math.min(Math.max(now - this._then, 0), 0.1);
      this._then = now;
      const d = u.uDrift.value.addScaledVector(this.velocity, dt), box = u.uBox.value, round = SPEEDS * SCALE[SCALE.length - 1];
      d.set(d.x % (box.x * round), d.y % (box.y * round), d.z % (box.z * round));
      u.uBeat.value = now % 1000;
      // the speed of the eye, evened out; a jump to another place is none
      if (dt > 0) {
        const v = this._eye.subVectors(eye, this._eye).divideScalar(dt);
        if (v.length() > 400) v.set(0, 0, 0);
        this._eyeSpeed.lerp(v, 1 - Math.exp(-dt / 0.08));
      } else this._eyeSpeed.set(0, 0, 0);
      this._eye.copy(eye);
      u.uPast.value.subVectors(this.velocity, this._eyeSpeed);
      u.uOpacity.value = settings.alpha / (1 + Math.max(0, this._eyeSpeed.length() - 10) / 60); // in fast flight more of it is in the way
      u.uPixel.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, renderer.domElement.height));
    }
  }

  Rome.Rain = Rain;
  Rome.rainSettings = settings;
})(window.Rome);
