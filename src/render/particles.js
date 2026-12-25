/**
 * Particles: the moving things of the city that are too small and too many for the merged chunk meshes,
 * drawn as one `THREE.Points` in one draw call. The kinds:
 *
 *   water  drops falling from a fountain's spout, a jet or a bowl's rim (world/emitters.js: 'jet',
 *          'spray', 'sheet', and 'drip' from an aqueduct that leaks). Only drawn within WATER_RANGE m, and only where the plan's aqueducts
 *          can carry water to the basin (Rome.emitters.supplyOf).
 *   smoke  the plumes of bath furnaces, ovens, kilns and altars ('smoke'). Kept here with the rest, drawn by render/smoke.js.
 *   air    the steam that fills a hot room ('air'), handed to render/steam.js.
 *   lamp   a warm glow that flickers, drawn only after dusk ('lamp'): braziers at altars, furnace mouths; with `day` faintly by day too.
 *          Those of props (`prop`), which one can walk up to and which light what is round them, are softer from close by.
 *          Water is lit by the light of the hour (`uSkyLight`, render/sky.js).
 *
 * The chunk builders (massing.js) hand each chunk's emitters over as plain data in
 * `mesh.userData.emitters`; the factories give them to `set(chunkKey, emitters)` when the chunk
 * loads and to `remove(chunkKey)` when it unloads. Each emitter becomes a few particles whose whole
 * motion is a function of time computed in the vertex shader, so nothing is updated per particle on
 * the CPU. Colours come from the palette; the numbers are in `settings`.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;

  const settings = {
    /** Beyond this many metres the drops of water are not drawn (they are under a hand's width). */
    waterRange: 140,
    /** Wind at plume height, m/s towards +x, +z (summer, the ponentino from the west), until the weather sets `windNow`. */
    wind: [0.9, 0.6],
    /** At most this many smoke emitters per chunk, so a dense quarter stays cheap. */
    smokePerChunk: 24,
    /** At most this many lamp glows per chunk, and their brightness (they are added to a dark scene, so above 1). */
    lampsPerChunk: 8,
    lampLight: 5.0,
    waterAlpha: 0.8,
    /** Brightness of the drops, so that they stay as bright as the haze round them. */
    waterLight: 1.3,
  };

  const STRIDE = 10; // x y z, vx vy vz, phase life size kind
  const G = 9.81;
  const WATER = 0, LAMP = 2;

  function hash(a) {
    let h = Math.imul(a | 0, 374761393);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** Turns an emitter (see world/emitters.js) into particles appended to `out`. */
  function expand(e, out) {
    const seed = Math.round(e.x * 13) * 31 + Math.round(e.z * 17);
    const put = (x, y, z, vx, vy, vz, phase, life, size, kind) => out.push(x, y, z, vx, vy, vz, phase, life, size, kind);
    const n = e.n || 8;
    if (e.t === 'jet') {
      // a stream leaving a spout sideways at speed v and falling `drop` metres
      const life = Math.sqrt((2 * e.drop) / G);
      for (let i = 0; i < n; i++) {
        const j = hash(seed + i * 7);
        put(e.x, e.y, e.z, e.dx * e.v + (hash(seed + i) - 0.5) * 0.06, 0, e.dz * e.v + (j - 0.5) * 0.06, i / n, life, e.size, WATER);
      }
    } else if (e.t === 'drip') {
      // single drops, straight down
      const life = Math.sqrt((2 * e.drop) / G);
      for (let i = 0; i < n; i++) put(e.x + (hash(seed + i) - 0.5) * 0.25, e.y, e.z + (hash(seed + i * 5) - 0.5) * 0.25, 0, 0, 0, hash(seed + i * 11), life * (1 + 0.6 * hash(seed + i * 3)), e.size, WATER);
    } else if (e.t === 'spray') {
      // a jet thrown up h metres, falling back in a cone; the first few drops are the straight core
      const vy = Math.sqrt(2 * G * e.h);
      const life = (vy + Math.sqrt(vy * vy + 2 * G * e.drop)) / G;
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996, core = i < n / 4;
        const sp = core ? 0.05 : (e.r / life) * (0.35 + 0.65 * hash(seed + i * 3));
        put(e.x, e.y, e.z, Math.cos(a) * sp, vy, Math.sin(a) * sp, i / n, life, e.size, WATER);
      }
    } else if (e.t === 'sheet') {
      // water brimming over the rim of a bowl all the way round
      const life = Math.sqrt((2 * e.drop) / G);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        put(e.x + c * e.r, e.y, e.z + s * e.r, c * 0.3, 0, s * 0.3, hash(seed + i), life, e.size, WATER);
      }
    } else if (e.t === 'lamp') {
      put(e.x, e.y, e.z, 0, 0, 0, hash(seed), 3 + hash(seed + 5) * 2, e.s, LAMP + (e.prop ? (e.day ? 2 : 1) : 0));
    }
  }

  const VERTEX = `
    attribute vec3 aVel;
    attribute vec4 aInfo; // phase, life, size, kind (0 water, 2 and more a lamp)
    uniform float uTime;
    uniform float uScale;
    uniform float uWaterRange;
    uniform float uWaterAlpha;
    uniform float uLamp; // shared (render/atmosphere.js): 0 by day, 1 by night
    varying float vAlpha;
    varying float vKind;
    #include <fog_pars_vertex>
    void main() {
      float life = aInfo.y;
      float a = fract(uTime / life + aInfo.x);
      float tau = a * life;
      vec3 p = position + aVel * tau;
      float size = aInfo.z;
      float alpha;
      float dist = length(p - cameraPosition);
      float maxPx;
      if (aInfo.w > 1.5) {
        float flick = 0.7 + 0.3 * sin(uTime * (5.0 + aInfo.x * 6.0) + aInfo.x * 60.0) * sin(uTime * 2.3 + aInfo.x * 17.0);
        alpha = 0.75 * max(uLamp, aInfo.w > 3.5 ? 0.22 : 0.0) * flick;
        if (aInfo.w > 2.5) alpha *= mix(0.3, 1.0, smoothstep(3.0, 40.0, dist)); // its light on what stands round it does the rest
        size *= 0.85 + 0.3 * flick;
        maxPx = 120.0;
      } else {
        p.y -= 4.905 * tau * tau;
        alpha = uWaterAlpha * (1.0 - smoothstep(0.8, 1.0, a));
        if (dist > uWaterRange) alpha = 0.0;
        maxPx = 14.0;
      }
      vec3 transformed = p;
      #include <fog_vertex>
      vec4 mv = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(size * uScale / max(-mv.z, 0.3), aInfo.w < 0.5 ? 2.0 : 1.0, maxPx);
      vAlpha = alpha;
      vKind = aInfo.w;
    }`;

  const FRAGMENT = `
    uniform vec3 uWaterColor;
    uniform vec3 uLampColor;
    varying float vAlpha;
    varying float vKind;
    #include <fog_pars_fragment>
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      float r2 = dot(c, c);
      if (r2 > 1.0 || vAlpha <= 0.001) discard;
      float soft = vKind < 0.5 ? smoothstep(1.0, 0.25, r2) : smoothstep(1.0, 0.0, r2);
      vec3 lit = max(uSkyLight, vec3(0.04));
      vec3 col = vKind > 2.5 ? uLampColor * 0.1 : vKind > 1.5 ? uLampColor * (1.0 - 0.6 * r2) : uWaterColor * lit;
      gl_FragColor = vec4(col, vAlpha * soft * (vKind > 2.5 ? soft * soft : vKind > 1.5 ? soft : 1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  class Particles {
    /** `supply(x, y, z)` says whether the aqueducts can feed a basin there (Rome.emitters.supplyOf). */
    constructor(supply) {
      this.supply = supply || (() => true);
      this.chunks = new Map(); // chunk key -> Float32Array of particles
      this.sources = new Map(); // chunk key -> the emitters kept (read by ecs/systems/audio.js)
      this.lamps = new Map(); // chunk key -> all its lamps that are not props, for the light they throw (render/lamplight.js)
      this._near = { list: [], at: null };
      this._dirty = false;
      this._capacity = 0;
      this._v = new THREE.Vector2();
      const color = (hex, k) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r * k, c.g * k, c.b * k); };
      const s = settings;
      this.material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          uTime: Rome.textures.time,
          uScale: { value: 800 },
          uWaterRange: { value: s.waterRange },
          uWaterAlpha: { value: s.waterAlpha },
          uWaterColor: { value: color(P.spray, s.waterLight) },
          uLampColor: { value: color(P.lampGlow, s.lampLight) },
        }]),
        transparent: true,
        depthWrite: false,
        fog: true,
      });
      // merge() clones uniforms; share the clock itself so the shader sees time move
      this.material.uniforms.uTime = Rome.textures.time;
      this.object = new THREE.Points(new THREE.BufferGeometry(), this.material);
      this.object.frustumCulled = false;
      this.object.raycast = () => {}; // not pickable
      this.object.userData.noFarShadow = true; // smoke is no roof: it stays out of the maps drawn from above
      this.smoke = new Rome.Smoke();
      this.steam = Rome.Steam ? new Rome.Steam() : null; // the phone page has no rooms to fill
      this.smokeOf = new Map(); // chunk key -> Float32Array of its puffs
      this.object.add(this.smoke.mesh);
    }

    /** The emitters of chunk `key` (null or empty: none). Replaces what the chunk had. `all`: without the limits per chunk. */
    set(key, emitters, all) {
      this._lampsOf(key, emitters);
      if (this.steam) this.steam.set(key, (emitters || []).filter((e) => e.t === 'air'));
      if (!emitters || !emitters.length) {
        this._drop(key);
        return;
      }
      const out = [], puffs = [];
      const kept = [];
      let smokes = 0, lamps = 0;
      for (const e of emitters) {
        if (e.t === 'air') continue;
        if (e.t === 'smoke') {
          if (smokes++ >= settings.smokePerChunk && !all) continue;
        } else if (e.t === 'lamp') {
          if (lamps++ >= settings.lampsPerChunk && !all) continue;
        } else if (e.t !== 'drip' && !this.supply(e.x, e.y, e.z)) continue; // a dry basin: the water stands still
        if (e.t === 'smoke') Rome.Smoke.expand(e, puffs, all); else expand(e, out);
        kept.push(e);
      }
      this._drop(key);
      if (!kept.length) return;
      this.sources.set(key, kept);
      if (out.length) this.chunks.set(key, new Float32Array(out));
      if (puffs.length) this.smokeOf.set(key, new Float32Array(puffs));
      this._dirty = true;
    }

    _drop(key) {
      this.sources.delete(key);
      const had = this.chunks.delete(key);
      if (this.smokeOf.delete(key) || had) this._dirty = true;
    }

    remove(key) {
      this._lampsOf(key, null);
      if (this.steam) this.steam.set(key, []);
      this._drop(key);
    }

    _lampsOf(key, emitters) {
      const lamps = (emitters || []).filter((e) => e.t === 'lamp' && !e.prop);
      if (!lamps.length && !this.lamps.has(key)) return;
      if (lamps.length) this.lamps.set(key, lamps.map((e) => ({ x: e.x, y: e.y, z: e.z, s: Math.min(1.6, e.s / 1.7), dusk: !e.day, wall: null, e }))); else this.lamps.delete(key);
      this._near.at = null;
    }

    /** The lamps of the city within `reach` metres of `eye`: the same list until one has moved 10 m or a chunk has come or gone. */
    lampsNear(eye, reach) {
      const n = this._near;
      if (n.at && Math.hypot(eye.x - n.at[0], eye.y - n.at[1], eye.z - n.at[2]) < 10) return n.list;
      n.at = [eye.x, eye.y, eye.z];
      const list = [];
      for (const lamps of this.lamps.values()) for (const l of lamps) if (Math.hypot(l.x - eye.x, l.y - eye.y, l.z - eye.z) < reach) list.push(l);
      if (list.length || n.list.length) n.list = list;
      return n.list;
    }

    /** Smoke and steam are drawn, or not; water and lamps always are. */
    showSmoke(on) {
      this.smokeless = !on;
      if (this.steam) this.steam.on = on;
      this._dirty = true;
    }

    _rebuild() {
      this._dirty = false;
      this.smoke.fill(this.smokeless ? [] : [...this.smokeOf.values()]);
      let total = 0;
      for (const a of this.chunks.values()) total += a.length / STRIDE;
      const g = this.object.geometry;
      if (total > this._capacity || !this._capacity) { // the first time also with nothing to show: the buffers must exist
        g.dispose();
        this._capacity = Math.max(2048, total * 2);
        const ng = new THREE.BufferGeometry();
        ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this._capacity * 3), 3).setUsage(THREE.DynamicDrawUsage));
        ng.setAttribute('aVel', new THREE.BufferAttribute(new Float32Array(this._capacity * 3), 3).setUsage(THREE.DynamicDrawUsage));
        ng.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(this._capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
        this.object.geometry = ng;
      }
      const geo = this.object.geometry;
      const pos = geo.getAttribute('position'), vel = geo.getAttribute('aVel'), info = geo.getAttribute('aInfo');
      let n = 0;
      for (const a of this.chunks.values()) {
        for (let i = 0; i < a.length; i += STRIDE) {
          pos.array[n * 3] = a[i]; pos.array[n * 3 + 1] = a[i + 1]; pos.array[n * 3 + 2] = a[i + 2];
          vel.array[n * 3] = a[i + 3]; vel.array[n * 3 + 1] = a[i + 4]; vel.array[n * 3 + 2] = a[i + 5];
          info.array[n * 4] = a[i + 6]; info.array[n * 4 + 1] = a[i + 7]; info.array[n * 4 + 2] = a[i + 8]; info.array[n * 4 + 3] = a[i + 9];
          n++;
        }
      }
      pos.needsUpdate = vel.needsUpdate = info.needsUpdate = true;
      geo.setDrawRange(0, n);
    }

    /** Once a frame: rebuild the buffers if chunks came or went, and set the point scale for the view. `openness`: render/openness.js. */
    frame(camera, renderer, openness) {
      if (this._dirty) this._rebuild();
      if (this.steam) this.steam.frame(camera.position);
      renderer.getDrawingBufferSize(this._v);
      const scale = (this.material.uniforms.uScale.value = this._v.y / (2 * Math.tan((camera.fov * Math.PI) / 360)));
      this.smoke.frame(scale, settings.windNow || settings.wind, openness); // the weather's wind (render/sky.js)
    }
  }

  Rome.Particles = Particles;
  Rome.particleSettings = settings;
})(window.Rome);
