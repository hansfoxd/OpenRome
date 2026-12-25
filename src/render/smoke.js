/**
 * Smoke: the plumes over bath furnaces, bakeries, smithies, hearths and altars, and the steam of the baths.
 *
 * A plume is a row of soft, ragged puffs. All of its motion is worked out in the vertex shader from the time, so nothing is updated
 * per puff on the CPU, and the whole city's smoke is one draw call (instanced squares). What makes it look like smoke:
 *
 *   - near the mouth the puffs are drawn out along their path until each reaches into the next, so a plume starts as an unbroken column;
 *     higher up they grow, tear (a noise texture eats into them) and thin out;
 *   - each puff has been carried by the wind that blew since it left (`uWent`), so a gust or a change of the weather bends the plume from
 *     the mouth upwards, and never moves all of it at once;
 *   - every round of a puff has another size, turn and shape, so a plume does not repeat itself;
 *   - no two fires are alike (`expand`): width, height, thickness, spread, colour of the fuel, and some puff where others stream;
 *   - a fire is fed every minute or two: a thick dark gush climbs the plume, burns clean, and dies down till the next (`fed`, `low`);
 *   - and each trade has its hours (`HOURS`): bakeries before dawn, smithies by day, hearths at mealtimes;
 *   - it is lit from the side the sun is on, glows when the sun is behind it, darkens with dusk and is lit by its own fire at night;
 *   - where it touches a roof or the ground it fades instead of being cut off: the height map that render/openness.js draws round the
 *     camera says how far a point is above what stands there. A plume that starts under a roof has no wind until it is out.
 *
 * Emitters are the `smoke` ones of world/emitters.js. Colours come from the palette, the numbers from `settings`.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;

  const settings = {
    /** A puff grows to this many times its starting size. */
    growth: 7,
    /** How thick all smoke is: a factor on the emitters' own `thick`. */
    alpha: 1,
    /** Wind near the mouth of a flue and well above it, against the weather's wind. */
    lee: 0.35,
    aloft: 1.25,
    /** m: small plumes (under `narrow` wide) fade out between these distances, before chunks that far away stop having any (render/lod.js, `mid`). */
    small: [480, 680],
    narrow: 1.6, // m, what counts as small
  };

  const STRIDE = 16; // x y z seed | size rise life phase | soot thick 1/n heat | tint fitful spread trade

  /** Share of the fires of a trade that burn, by the hour (estimates); between the hours named it runs straight. The first burn always. */
  const HOURS = [
    [[0, 1]],
    [[0, 0.4], [2, 0.9], [4, 1], [9, 0.85], [13, 0.6], [17, 0.55], [20, 0.3], [24, 0.4]], // bakeries and cook-shops
    [[0, 0.06], [5, 0.12], [7, 0.85], [11, 1], [13, 0.75], [15, 1], [18, 0.5], [20, 0.12], [24, 0.06]], // smithies, kilns, dyers
    [[0, 0.4], [6, 0.6], [9, 1], [17, 1], [20, 0.6], [24, 0.4]], // bath furnaces
    [[0, 0.05], [5, 0.3], [7, 0.9], [9, 0.4], [11.5, 0.65], [15, 0.4], [18, 1], [20, 0.8], [22, 0.2], [24, 0.05]], // hearths of houses
  ];
  const TRADE = { bake: 1, work: 2, bath: 3, meal: 4 };

  function busy(table, hour) {
    for (let i = 1; i < table.length; i++) {
      const [a, u] = table[i - 1], [b, v] = table[i];
      if (hour <= b) return u + ((v - u) * (hour - a)) / (b - a);
    }
    return table[table.length - 1][1];
  }
  const WENT = 18, STEP = 1.5; // the wind's way is kept for the last WENT * STEP seconds; no puff may live longer than (WENT - 1) * STEP
  const TICK = 0.25; // s between two entries of the wind's way
  const NOISE = 128; // texels

  function hash(a) {
    let h = Math.imul(a | 0, 374761393);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** Appends the puffs of the emitter `e` to `out`. `always`: it burns at every hour (what was set down by hand, and rooms). */
  function expand(e, out, always) {
    const seed = Math.round(e.x * 13) * 31 + Math.round(e.z * 17);
    const n = e.n || 8, s = hash(seed), narrow = settings.narrow;
    const vary = (i, lo, hi) => (e.even ? 1 : lo * Math.pow(hi / lo, hash(seed + i * 7919))); // from lo to hi times, 1 about as often on either side
    const great = !e.even && hash(seed + 59) > 0.88 ? 1 : 0; // now and then a big fire
    const wide = e.s * vary(1, 0.65, 1.8) * (1 + 0.5 * great), size = e.s < narrow ? Math.min(wide, narrow - 0.05) : Math.max(wide, narrow + 0.05);
    const life = Math.min(e.life * vary(2, 0.7, 1.4), (WENT - 1) * STEP), rise = e.rise * vary(3, 0.75, 1.5) * (1 + 0.25 * great);
    const soot = Math.max(0, Math.min(1, (e.soot === undefined ? 0.4 : e.soot) + (e.even ? 0 : 0.9 * (hash(seed + 41) - 0.45))));
    const thick = (e.thick === undefined ? 0.4 : e.thick) * vary(4, 0.75, 1.9);
    const tint = e.even ? 0 : 2 * hash(seed + 43) - 1, f = hash(seed + 47);
    const fitful = e.indoors ? -2 : e.even ? -1 : Math.max(0, f - 0.5) * 2; // half of them stream evenly
    const trade = (always ? 0 : TRADE[e.hours] || 0) + 0.98 * hash(seed + 53);
    for (let i = 0; i < n; i++) {
      out.push(e.x, e.y, e.z, s, size, rise, life, i / n + s, soot, thick, 1 / n, e.heat || 0, tint, fitful, (e.spread || 1) * vary(5, 0.6, 1.5), trade);
    }
  }

  /** Billows that repeat at the edges, in red and (another pattern) green. */
  function noiseTexture() {
    const N = NOISE, data = new Uint8Array(N * N * 4);
    const layer = (at, seed) => {
      const sum = new Float32Array(N * N);
      let amp = 0.5;
      for (let cells = 4, o = 0; cells <= 32; cells *= 2, o++, amp *= 0.55) {
        const v = (x, y) => hash((((y % cells) * cells + (x % cells)) * 7 + o * 9973 + seed) | 0);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const fx = (x / N) * cells, fy = (y / N) * cells, i = Math.floor(fx), j = Math.floor(fy);
          let u = fx - i, w = fy - j;
          u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
          const a = v(i, j) * (1 - u) + v(i + 1, j) * u, b = v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u;
          sum[y * N + x] += amp * (a * (1 - w) + b * w);
        }
      }
      let lo = Infinity, hi = -Infinity;
      for (const s of sum) { lo = Math.min(lo, s); hi = Math.max(hi, s); }
      for (let i = 0; i < sum.length; i++) data[i * 4 + at] = (255 * (sum[i] - lo)) / (hi - lo);
    };
    layer(0, 11);
    layer(1, 5023);
    const t = new THREE.DataTexture(data, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }

  /** The height of what stands at `xz`, and how far that is to be believed (0 past the map). */
  const ROOF = () => `
    uniform highp sampler2D uRoofs;
    uniform vec4 uRoofBox;
    vec2 roofAt(vec2 xz) {
      vec2 q = (xz - uRoofBox.xy) * uRoofBox.z;
      float w = uRoofBox.w * (1.0 - smoothstep(0.40, 0.49, max(abs(q.x), abs(q.y))));
      if (w <= 0.0) return vec2(-1000.0, 0.0);
      return vec2(${Rome.Openness.TOP.toFixed(1)} - texture2D(uRoofs, vec2(0.5 + q.x, 0.5 - q.y)).r * ${Rome.Openness.DEPTH.toFixed(1)}, w);
    }`;

  const VERTEX = () => `
    attribute vec4 aFrom;  // where it leaves, and a number of the plume's own
    attribute vec4 aPlume; // width at the mouth, m/s upwards, seconds it lives, phase
    attribute vec4 aKind;  // soot, thickness, 1 / puffs, heat
    attribute vec4 aMood;  // blue (-1) to ochre (1); how much it puffs, below 0: nobody feeds it, -2: no wind reaches it either; spread; trade, and at what share of it this one is lit
    uniform float uBusy[${HOURS.length}];
    uniform vec3 uPale;
    uniform vec3 uSoot;
    uniform vec3 uBlue;
    uniform vec3 uOchre;
    varying vec3 vTone;
    uniform float uTime;
    uniform float uScale;
    uniform vec2 uWent[${WENT}]; // how far the wind has blown in the last i * ${STEP} s
    uniform float uWindy;
    uniform float uRain;
    uniform float uLamp;
    varying vec2 vAt;
    varying vec2 vNoise;
    varying vec3 vLook;  // alpha, how torn, glow of the fire
    varying vec2 vRoof;  // over what width it fades at a roof; 1 if it began under one
    varying vec2 vSide;  // the square's own x axis on the screen
    #include <fog_pars_vertex>
    ${ROOF()}
    vec2 went(float tau) {
      float i = clamp(tau / ${STEP.toFixed(2)}, 0.0, ${(WENT - 1.001).toFixed(3)});
      int k = int(i);
      return mix(uWent[k], uWent[k + 1], i - float(k));
    }
    vec3 rnd(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      q += dot(q, q.yxz + 33.33);
      return fract((q.xxy + q.yzz) * q.zyx);
    }
    float up, roof, inside;
    /** Where the puff is, tau seconds after it left. */
    vec3 way(float tau) {
      float a = tau / aPlume.z;
      float y = up * tau * (1.0 - 0.35 * a);
      // under a roof the air is still: the wind takes it from where it comes out
      float free = mix(tau, clamp((aFrom.y + y - roof) / up, 0.0, tau), inside);
      vec2 off = went(free) * step(-1.5, aMood.y) * (0.85 + 0.3 * aFrom.w) * mix(${settings.lee.toFixed(2)}, ${settings.aloft.toFixed(2)}, smoothstep(0.0, 0.6, a));
      return vec3(off.x, y, off.y);
    }
    void main() {
      float turn = uTime / aPlume.z + aPlume.w, lap = floor(turn), a = turn - lap, tau = a * aPlume.z;
      vec3 h = rnd(vec2(mod(lap, 512.0) + aPlume.w * 91.0, aFrom.w * 317.0));
      vec2 over = roofAt(aFrom.xz);
      roof = over.x;
      float still = step(aMood.y, -1.5);
      inside = still > 0.5 || (over.y > 0.5 && aFrom.y < over.x - 0.6) ? 1.0 : 0.0;
      up = aPlume.y / (1.0 + 0.14 * uWindy * (1.0 - inside));
      float left = uTime - tau; // when it left: puffs that follow each other sway alike
      // how the fire burned then: fed at the start of each round, clean after it, low towards its end
      float tended = step(0.0, aMood.y), meal = fract(left / (45.0 + 90.0 * fract(aFrom.w * 7.3)) + aFrom.w * 13.0);
      float fed = tended * smoothstep(0.0, 0.05, meal) * (1.0 - smoothstep(0.1, 0.45, meal));
      float low = tended * smoothstep(0.5, 0.85, meal) * (1.0 - smoothstep(0.96, 1.0, meal));
      float beat = 0.5 + 0.5 * sin(left * (1.1 + 1.4 * fract(aFrom.w * 5.1)) + aFrom.w * 50.0);
      float force = (1.0 + 0.45 * fed - 0.5 * low) * (1.0 - 0.75 * max(aMood.y, 0.0) * beat * beat);
      force *= smoothstep(-0.06, 0.06, uBusy[int(aMood.w)] * 1.12 - 0.06 - fract(aMood.w));
      float r = 0.5 * aPlume.x * (1.0 + ${(settings.growth - 1).toFixed(1)} * aMood.z * pow(a, 0.85)) * (0.8 + 0.45 * h.x) * (1.0 + 0.3 * fed);
      vec3 p = way(tau), reach = way(tau + aKind.z * aPlume.z) - p;
      p += aFrom.xyz + 0.5 * reach;
      p.xz += r * a * vec2(sin(left * 0.9 + aFrom.w * 40.0) + h.y - 0.5, cos(left * 0.7 + aFrom.w * 31.0) + h.z - 0.5) * (0.7 - 0.35 * still);

      vec4 mv = viewMatrix * vec4(p, 1.0);
      float dist = length(mv.xyz);
      float alpha = ${settings.alpha.toFixed(2)} * aKind.y * force * smoothstep(0.0, 0.015, a) * pow(1.0 - a, 1.15) * (0.75 + 0.5 * h.y) * (1.0 - 0.3 * uRain);
      alpha *= smoothstep(0.4 * r + 0.4, 2.0 * r + 2.0, dist); // never a grey wall in the face
      alpha *= 1.0 - smoothstep(${settings.small[0].toFixed(1)}, ${settings.small[1].toFixed(1)}, dist) * step(aPlume.x, ${settings.narrow.toFixed(2)});
      // too small for a pixel: a whole one, and so much fainter
      float px = r * uScale / max(-mv.z, 0.1);
      if (px < 1.0) { alpha *= px; r /= max(px, 0.05); }
      if (alpha < 0.004 || mv.z > -0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

      // the square stands along the puff's path on the screen, drawn out to reach the next one
      vec3 on = (viewMatrix * vec4(reach, 0.0)).xyz;
      vec2 along = on.xy - mv.xy * on.z / mv.z; // with what it moves across the picture by going away
      float l = length(along), most = 1.5 * length(reach); // beside the eye that has no bounds
      if (l > most) { along *= most / l; l = most; }
      vec2 v = l > 1e-4 ? along / l : vec2(0.0, 1.0), u = vec2(v.y, -v.x);
      float longer = r + 0.9 * l;
      vec2 at = u * position.x * r + v * position.y * longer;
      mv.xy += at;
      gl_Position = projectionMatrix * mv;
      vAt = position.xy;
      vSide = u;
      float t = (h.z - 0.5) * (1.0 + 2.5 * a);
      vec2 n = vec2(position.x, position.y * longer / r) * 0.2;
      vNoise = mat2(cos(t), sin(t), -sin(t), cos(t)) * n + h.xy * 7.0 - vec2(0.0, a * 0.25);
      vLook = vec3(alpha, 0.35 + 0.65 * smoothstep(0.0, 0.4, a), aKind.w * exp(-a * 9.0) * (0.15 + 0.85 * uLamp));
      float soot = clamp(aKind.x + 0.3 * fed - 0.12 * low, 0.0, 1.0) * (1.0 - 0.35 * a);
      vTone = mix(uPale, uSoot, soot);
      vTone = mix(vTone, (aMood.x < 0.0 ? uBlue : uOchre) * (1.0 - 0.7 * soot), (aMood.x < 0.0 ? 0.65 : 0.8) * abs(aMood.x));
      vRoof = vec2(clamp(r * 0.7, 0.12, 1.8), inside);
      vec3 transformed = p + (vec4(at, 0.0, 0.0) * viewMatrix).xyz; // the corner in the world
      #include <fog_vertex>
    }`;

  const FRAGMENT = () => `
    uniform sampler2D uNoise;
    uniform vec3 uFire;
    varying vec2 vAt;
    varying vec2 vNoise;
    varying vec3 vLook;
    varying vec3 vTone;
    varying vec2 vRoof;
    varying vec2 vSide;
    #include <fog_pars_fragment>
    ${ROOF()}
    void main() {
      float r2 = dot(vAt, vAt);
      if (r2 >= 1.0) discard;
      float ball = (1.0 - r2) * (1.0 - r2);
      vec2 n = texture2D(uNoise, vNoise).rg;
      float body = ball * mix(1.0, 1.5 * smoothstep(0.22, 0.85, n.r + 0.35 * ball), vLook.y);
      float alpha = vLook.x * body;
      if (alpha < 0.003) discard;
      vec2 over = roofAt(vFogWorld.xz);
      float clear = vFogWorld.y - over.x;
      alpha *= mix(1.0, smoothstep(0.0, vRoof.x, vRoof.y > 0.5 ? abs(clear) : clear), over.y);

      // lit as if each puff were a ball with bumps
      vec2 bump = vAt + (n - 0.5) * 1.3;
      vec2 s = vSide * bump.x + vec2(-vSide.y, vSide.x) * bump.y;
      vec3 N = normalize(vec3(s, 0.75));
      float side = 0.5 + 0.5 * dot(N, (viewMatrix * vec4(uLightDir, 0.0)).xyz);
      float through = pow(max(dot(normalize(vFogWorld - cameraPosition), uLightDir), 0.0), 8.0);
      vec3 light = uSkyLight * (0.62 - 0.25 * uNight) + uLightColor * romeCloudShadow(vFogWorld) * ((0.62 - 0.3 * uNight) * side * side + 0.7 * through * (1.0 - 0.6 * body));
      vec3 col = vTone * max(light, vec3(0.03)) + uFire * vLook.z;
      gl_FragColor = vec4(col, min(alpha, 0.95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  /** How far the wind has blown up to now: the way of the last seconds, with gusts and small turns of its own. */
  class WindWay {
    constructor() {
      this.n = Math.ceil((WENT * STEP) / TICK) + 2;
      this.x = new Float64Array(this.n);
      this.z = new Float64Array(this.n);
      this.tick = null; // number of the last entry
      this.now = [0, 0];
    }

    _wind(t, w) {
      const g = 1 + 0.26 * Math.sin(t * 0.31) + 0.16 * Math.sin(t * 0.83 + 1), s = 0.2 * Math.sin(t * 0.23 + 2) + 0.12 * Math.sin(t * 0.61);
      return [w[0] * g - w[1] * s, w[1] * g + w[0] * s];
    }

    /** The place of the entry `tick`, which is below 0 in the first seconds of the clock. */
    _at(tick) { return ((tick % this.n) + this.n) % this.n; }

    _add(tick, w) {
      const i = this._at(tick), j = this._at(tick - 1), v = this._wind(tick * TICK, w);
      this.x[i] = this.x[j] + v[0] * TICK;
      this.z[i] = this.z[j] + v[1] * TICK;
      this.tick = tick;
    }

    /** Brings it up to the time `t` with the weather's wind `w` and writes the way since i * STEP seconds ago into `out[i]`. */
    update(t, w, out) {
      const tick = Math.floor(t / TICK);
      // at the start, and after a jump in time: as if this wind had blown all the while
      if (this.tick === null || tick < this.tick || tick - this.tick > this.n) this.tick = tick - this.n;
      while (this.tick < tick) this._add(this.tick + 1, w);
      const v = this._wind(t, w), rest = t - tick * TICK, last = this._at(tick);
      const nx = this.x[last] + v[0] * rest, nz = this.z[last] + v[1] * rest;
      out[0].set(0, 0);
      for (let i = 1; i < WENT; i++) {
        const f = (t - i * STEP) / TICK, k = Math.floor(f), u = f - k, a = this._at(k), b = this._at(k + 1);
        out[i].set(nx - (this.x[a] * (1 - u) + this.x[b] * u), nz - (this.z[a] * (1 - u) + this.z[b] * u));
      }
    }
  }

  class Smoke {
    constructor() {
      const linear = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
      const went = [];
      for (let i = 0; i < WENT; i++) went.push(new THREE.Vector2());
      this.way = new WindWay();
      this.material = new THREE.ShaderMaterial({
        vertexShader: VERTEX(),
        fragmentShader: FRAGMENT(),
        uniforms: {
          uTime: Rome.textures.time,
          uScale: { value: 800 },
          uWent: { value: went },
          uWindy: { value: 1 },
          uNoise: { value: noiseTexture() },
          uPale: { value: linear(P.smokePale) },
          uSoot: { value: linear(P.smokeDark) },
          uBlue: { value: linear(P.smokeBlue) },
          uOchre: { value: linear(P.smokeOchre) },
          uBusy: { value: HOURS.map(() => 1) },
          uFire: { value: linear(P.lampGlow) },
          uRoofs: { value: null },
          uRoofBox: { value: new THREE.Vector4() },
        },
        transparent: true,
        depthWrite: false,
        fog: true,
      });
      Object.assign(this.material.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.fog));
      this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      this.mesh.frustumCulled = false;
      this.mesh.visible = false;
      this.mesh.raycast = () => {};
      this.mesh.userData.castShadow = false;
      this.capacity = 0;
    }

    /** The puffs to draw: a list of Float32Array of `STRIDE` numbers a puff. */
    fill(lists) {
      let total = 0;
      for (const a of lists) total += a.length;
      if (total > this.capacity) {
        this.capacity = Math.max(6000, total * 1.5 - ((total * 1.5) % STRIDE));
        this.mesh.geometry.dispose();
        const g = (this.mesh.geometry = new THREE.InstancedBufferGeometry());
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        this.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(this.capacity), STRIDE).setUsage(THREE.DynamicDrawUsage);
        ['aFrom', 'aPlume', 'aKind', 'aMood'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
      }
      let at = 0;
      for (const a of lists) { this.buffer.array.set(a, at); at += a.length; }
      if (this.buffer) this.buffer.needsUpdate = true;
      this.mesh.geometry.instanceCount = total / STRIDE;
      this.mesh.visible = total > 0;
    }

    /** Once a frame. `scale`: pixels a metre has at a metre's distance; `openness`: render/openness.js. */
    frame(scale, wind, openness) {
      const u = this.material.uniforms;
      u.uScale.value = scale;
      u.uWindy.value = Math.hypot(wind[0], wind[1]);
      if (openness) {
        u.uRoofs.value = openness.heightTarget.depthTexture;
        u.uRoofBox = openness.box;
      }
      const hour = Rome.sky ? Rome.sky.hour : 12;
      for (let i = 0; i < HOURS.length; i++) u.uBusy.value[i] = busy(HOURS[i], hour);
      this.way.update(Rome.clock.t, wind, u.uWent.value);
    }
  }

  Smoke.expand = expand;
  Smoke.settings = settings;
  Rome.Smoke = Smoke;
})(window.Rome);
