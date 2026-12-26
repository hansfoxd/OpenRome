/**
 * Atmosphere: the air of the city. Rome burned wood and charcoal in every
 * hearth, bath furnace, bakery and workshop, so the low ground lay under a
 * layer of smoke, with dust and thin haze above it. This file describes that
 * air once and compiles it into GLSL that every material shares:
 *
 *   - two exponential layers (smoke that hugs the valleys, thin haze above),
 *     integrated along the view ray, so hills stand out of the smoke and the
 *     view from above looks down onto it;
 *   - light scattered into the ray: warm and bright towards the sun, cool and
 *     grey away from it (aerial perspective);
 *   - the same functions draw the sky dome, so ground, haze and sky meet
 *     without a seam, and everything has melted into the haze before the far
 *     plane cuts it off;
 *   - from high up (`uAloft`, set by ecs/systems/sight.js) nothing has to end, as there is land to the horizon
 *     (render/country.js). What is left then is the city's own smoke, which lies round it only, and clear country air.
 *
 * It replaces three.js' fog shader chunks, so anything drawn with fog on
 * (meshes, lines, points) gets it with no further work. The sun, moon, colours
 * and weather are shared uniforms (`uniforms`, below), written once a frame by
 * render/sky.js and handed to every material as it compiles. Colours come from
 * the palette; the numbers here are strengths and distances.
 *
 * The sky dome draws two layers of cloud, stars, the moon with its phase, and
 * the sun with a limb, a glow and (in thin cloud) a halo. The low cloud layer
 * is one function (`romeCloudLow`) that the ground also reads, so the shadows
 * that drift over the city are the shadows of the clouds overhead.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;

  const deg = Math.PI / 180;
  /** Early afternoon in early summer: the sun in the south-west, high. */
  const SUN_AZIMUTH = 235; // degrees from north, clockwise
  const SUN_ELEVATION = 62;
  const sunDirection = new THREE.Vector3(
    Math.sin(SUN_AZIMUTH * deg) * Math.cos(SUN_ELEVATION * deg),
    Math.sin(SUN_ELEVATION * deg),
    -Math.cos(SUN_AZIMUTH * deg) * Math.cos(SUN_ELEVATION * deg)
  ).normalize();

  const settings = {
    /** Light: strength of the sun, of the sky and ground hemisphere, and of the sunlight bounced back up off the ground. */
    sun: 4.0,
    hemisphere: 0.95,
    bounce: 0.5,
    /** Smoke: density per metre at `base` (metres above sea level), halving about every 0.7 / falloff metres of height. */
    smoke: 0.0012,
    smokeFalloff: 1 / 55,
    base: 18,
    /** Thin haze and dust above the smoke. */
    air: 0.00042,
    airFalloff: 1 / 300,
    /** Close things stay crisp: the air counts for this fraction at the eye, rising to all of it by `nearRange` m. */
    near: 0.16,
    nearRange: 750,
    /** Smoke lies in banks: density varies by this much either way over `patch` m. */
    patchiness: 0.28,
    patch: 340,
    /** Brightness of the scattered light towards and away from the sun, and of the sky. */
    hazeSun: 1.5,
    hazeShade: 0.85,
    glow: 1.3,
    sky: 1.05,
    /** The sky is seen through this share of the air that lies in front of the hills, so it keeps its blue overhead. */
    skyAir: 0.45,
    /**
     * From the air: this share of the city's smoke and dust, which a line of sight has behind it after about `reach` m, and
     * the metres of country air after which about a third of a thing's own colour is left.
     */
    aloft: { share: 0.24, reach: 2600, clear: 40000 },
    disc: 30,
  };


  /**
   * Shared uniforms: one object each, so changing `.value` in render/sky.js changes every material at once.
   * Written by Sky.update(); the values here are the plan's early afternoon in clear weather.
   */
  const V3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
  const uniforms = {
    uLightDir: { value: sunDirection.clone() }, // the light that casts shadows: the sun by day, the moon by night
    uLightColor: V3(1, 0.88, 0.7), // its colour times its strength against the plan's sun, for highlights added by hand
    uSunPos: { value: sunDirection.clone() },
    uMoonPos: V3(0, -1, 0),
    uHazeSun: V3(1, 1, 1), uHazeShade: V3(1, 1, 1), uHazeLow: V3(1, 1, 1), uGlow: V3(1, 1, 1), uHorizon: V3(0, 0, 0),
    uSkyZenith: V3(0, 0, 0), uSkyMid: V3(0, 0, 0), uSunColor: V3(1, 1, 1), uMoonColor: V3(1, 1, 1),
    uCloudLit: V3(1, 1, 1), uCloudShade: V3(0.5, 0.5, 0.5),
    uSkyLight: V3(1, 1, 1), // how bright an ordinary surface is now, against the clear early afternoon (for things lit by hand)
    uBounceDir: V3(0, -1, 0), uBounce: V3(0, 0, 0),
    uFillSun: V3(1, 1, 1), uFillAway: V3(1, 1, 1), // what the sky's light is multiplied by on faces turned to the sun's side and away from it
    uLane: V3(0, 0, 0), // light that the walls of a lane pass down into it, where render/openness.js finds one
    uFogMul: { value: 1 }, // weather: the air's density against clear weather
    uClear: { value: 1 }, // the same for max render, which looks further (ui/quality.js)
    uAloft: { value: 0 }, // 0 in the streets, 1 high above the city (ecs/systems/sight.js)
    uFar: { value: 1400 }, // m, where everything has become haze (RenderContext `setSight`)
    uCloudCover: { value: 0.28 }, uCloudDark: { value: 0 }, uCirrus: { value: 0.55 },
    uCloudOffset: { value: new THREE.Vector2() }, uCloudOffset2: { value: new THREE.Vector2() },
    uSunVis: { value: 1 }, uHalo: { value: 0 }, uDisc: { value: settings.disc },
    uNight: { value: 0 }, uStars: { value: 0 }, uMoonVis: { value: 0 }, uMoonLit: { value: 1 },
    uWet: { value: 0 }, uRain: { value: 0 },
    uWindows: { value: 0 }, uLamp: { value: 0 }, // glow of lit windows and of lamps and braziers, 0 (day) to 1 (night)
    uShopShut: { value: 0 }, uShopLamp: { value: 0 }, // how many shops have their shutters up; the lamplight in those that stay open
    uSkyTime: { value: 0 },
    uFlash: V3(0, 0, 0), // lightning: the way to it, as long as it is bright
    uBow: { value: 0 }, // the rainbow after a shower
    uCalm: { value: 0 }, // how far the pattern of walls and paving fades into its colour (render/looks.js)
    uNought: { value: 0 }, // always 0: added to the end of a loop it keeps the compiler from writing the loop out (`glsl`)
  };
  const UNIFORM_DECL = Object.keys(uniforms).map((k) => {
    const v = uniforms[k].value;
    return 'uniform ' + (v.isVector3 ? 'vec3' : v.isVector2 ? 'vec2' : 'float') + ' ' + k + ';';
  }).join('\n      ');
  /** Height of the low cloud layer above the sea, metres. */
  const CLOUD_HEIGHT = 1600;

  const color = new THREE.Color();
  const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
  /** A palette colour as a linear GLSL vec3, times `k`. */
  function vec3(hex, k) {
    color.set(hex);
    return 'vec3(' + f(color.r * k) + ', ' + f(color.g * k) + ', ' + f(color.b * k) + ')';
  }

  /**
   * On Windows the browser hands every shader to Microsoft's compiler, whose time grows with the cube of the shader's length: the
   * materials of the city once took it three minutes. So what is long is written once: what several branches need is worked out before or after
   * them from numbers they choose, and four noises are one loop (`romeNoise4`). Keep it so when something is added.
   */
  function glsl() {
    const s = settings;
    return `
      ${UNIFORM_DECL}
      #define R_SUN_DIR uLightDir
      #define R_HAZE_SUN uHazeSun
      #define R_HAZE_SHADE uHazeShade
      #define R_HAZE_LOW uHazeLow
      #define R_GLOW uGlow
      #define R_SKY_ZENITH uSkyZenith
      #define R_SKY_MID uSkyMid
      #define R_BOUNCE_DIR uBounceDir
      #define R_BOUNCE uBounce
      #define R_FAR uFar
      const float R_CLOUD_H = ${f(CLOUD_HEIGHT)};

      float romeHash(vec2 p) {
        vec2 q = fract(p * 0.1031);
        q += q.x * (q.x + 2.0 * q.y + 66.66) + 33.33 * q.y;
        return fract((q.x + q.y) * q.x);
      }
      /** The hashes of the four corners of a cell, all at once, and between them. */
      float romeNoise(vec2 p) {
        vec2 i = floor(p), u = p - i;
        u = u * u * (3.0 - 2.0 * u);
        vec4 q = fract(i.xyxy * 0.1031 + vec4(0.0, 0.0, 0.1031, 0.1031)), a = q.xzxz, b = q.yyww, s = a * (a + 2.0 * b + 66.66) + 33.33 * b;
        a += s;
        vec4 h = fract((a + (b + s)) * a);
        vec2 m = mix(h.xz, h.yw, u.x);
        return mix(m.x, m.y, u.y);
      }
      /** The noise at the first (count) of the places (x.x, y.x), (x.y, y.y), ...; 0 for the others. */
      vec4 romeNoise4(vec4 x, vec4 y, int count) {
        vec4 n = vec4(0.0), one = vec4(1.0, 0.0, 0.0, 0.0);
        count += int(uNought);
        for (int i = 0; i < count; i++) {
          n += one * romeNoise(vec2(x.x, y.x));
          one = one.wxyz; x = x.yzwx; y = y.yzwx;
        }
        return n;
      }
      /** Cloud: the low layer, a function of the point on the layer (metres) so that sky and ground agree. 0 clear, 1 solid. */
      float romeCloudLow(vec2 p) {
        vec2 q = p * 0.00052 + uCloudOffset;
        float n = romeNoise(q) * 0.5 + romeNoise(q * 2.07 + 11.3) * 0.28 + romeNoise(q * 4.3 + 3.7) * 0.15 + romeNoise(q * 9.1 + 7.7) * 0.07;
        float th = 0.84 - 0.84 * uCloudCover;
        return smoothstep(th, th + 0.2, n);
      }
      /** How much of the direct light a point at p (world) gets through the low cloud: 1 in the open, less under a cloud. */
      float romeCloudShadow(vec3 p) {
        vec3 L = R_SUN_DIR;
        vec2 at = p.xz + L.xz / max(L.y, 0.1) * (R_CLOUD_H - p.y);
        return 1.0 - 0.78 * romeCloudLow(at);
      }
      /** Light scattered towards the eye along direction d. */
      vec3 romeHaze(vec3 d) {
        float mu = dot(d, R_SUN_DIR);
        float side = 0.5 + 0.5 * mu;
        vec3 c = mix(R_HAZE_SHADE, R_HAZE_SUN, side * side);
        float fwd = max(mu, 0.0);
        c += R_GLOW * (pow(fwd, 6.0) * 0.45 + pow(fwd, 64.0) * 0.9);
        // low sun or twilight: the horizon takes a colour, strongest on the side the light is on
        float az = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-4)), normalize(R_SUN_DIR.xz + vec2(1e-4)));
        c += uHorizon * smoothstep(0.4, 0.0, abs(d.y)) * (0.2 + 0.8 * az * az);
        // looking down, the eye meets the brown top of the smoke instead of the bright horizon
        c *= mix(vec3(1.0), R_HAZE_LOW, (1.0 - smoothstep(-0.45, 0.02, d.y)) * (1.0 - 0.75 * uAloft));
        return c;
      }
      /** Optical depth of one layer from height oy along a ray climbing dy per metre, over t metres. */
      float romeLayer(float density, float falloff, float oy, float dy, float t) {
        float k = falloff * dy;
        float here = density * exp(-falloff * max(oy - ${f(s.base)}, -30.0));
        float kt = k * t;
        float run = abs(kt) > 0.001 ? (1.0 - exp(min(-kt, 40.0))) / k : t;
        return here * run;
      }
      float romeLayers(vec3 o, vec3 d, float t) {
        return romeLayer(${f(s.smoke)}, ${f(s.smokeFalloff)}, o.y, d.y, t) + romeLayer(${f(s.air)}, ${f(s.airFalloff)}, o.y, d.y, t);
      }
      float romeOptical(vec3 o, vec3 d, float t) { return uFogMul * uClear * romeLayers(o, d, t); }
      /** The same from high up: the smoke of the city, which ends with it, then country air. */
      float romeOpticalAloft(vec3 o, vec3 d, float t) {
        return uFogMul * (${f(s.aloft.share)} * romeLayers(o, d, ${f(s.aloft.reach)} * (1.0 - exp(-t / ${f(s.aloft.reach)}))) + t / ${f(s.aloft.clear)});
      }
      /** How much of a surface t metres away at world position p is replaced by haze. */
      float romeFogAmount(vec3 o, vec3 d, float t, vec3 p) {
        float od = romeOptical(o, d, t);
        od *= mix(${f(s.near)}, 1.0, smoothstep(0.0, ${f(s.nearRange)}, t));
        od *= ${f(1 - s.patchiness)} + ${f(2 * s.patchiness)} * romeNoise(p.xz * ${f(1 / s.patch)});
        if (uAloft > 0.0) od = mix(od, romeOpticalAloft(o, d, t), uAloft);
        return max(1.0 - exp(-od), smoothstep(R_FAR * 0.7, R_FAR * 0.97, t) * (1.0 - uAloft));
      }
      /** The clear sky behind the haze. */
      vec3 romeSkyClear(vec3 d) {
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(R_SKY_MID, R_SKY_ZENITH, pow(h, 0.55));
        // the sky is paler round the light and deepest a quarter turn away from it
        float mu = dot(d, R_SUN_DIR);
        return c * (0.88 + 0.22 * mu * mu) + R_GLOW * pow(max(mu, 0.0), 12.0) * 0.25;
      }
      /**
       * The sky as seen from height oy: clear sky, then all the air in front of it. \`vis\` is how much of the sun
       * is not behind cloud. The sun is a limb-darkened disc with a bright glow, an aureole and, in thin cloud, the 22 degree halo.
       */
      vec3 romeSky(vec3 d, float oy, vec3 behind, float vis) {
        // all of the air at the horizon, where sky and ground must meet; less of it higher up
        float od = romeOptical(vec3(0.0, oy, 0.0), d, 60000.0) * mix(1.0, ${f(s.skyAir)}, smoothstep(0.02, 0.3, d.y)) * mix(1.0, ${f(s.aloft.share)}, uAloft);
        float through = exp(-od);
        float mu = dot(d, uSunPos);
        vec3 disc = vec3(0.0);
        if (mu > 0.9) {
          float a = acos(min(mu, 1.0));
          float r = a / 0.0095;
          float body = (1.0 - smoothstep(0.82, 1.0, r)) * (0.72 + 0.28 * sqrt(max(1.0 - r * r, 0.0)));
          vis *= uSunVis;
          disc = uSunColor * (uDisc * body * vis
               + 1.1 * exp(-a * a / 0.00045) * (0.35 + 0.65 * vis)
               + 0.35 * exp(-a * 11.0) * (0.35 + 0.65 * vis)
               + uHalo * 0.16 * exp(-pow((a - 0.384) / 0.03, 2.0)));
        }
        return mix(romeHaze(d), behind + disc, through);
      }
    `;
  }

  /** Stars, moon and clouds, for the sky dome only. */
  const SKY_BODIES = `
      float romeFbm(vec2 p) {
        float a = 0.5, v = 0.0;
        for (int i = 0; i < 4; i++) { v += a * romeNoise(p); p = p * 2.03 + 17.7; a *= 0.5; }
        return v;
      }
      vec3 romeStars(vec3 d) {
        if (uStars < 0.01) return vec3(0.0);
        vec3 q = d * 70.0;
        vec3 id = floor(q);
        float h = romeHash(id.xy + id.z * 17.31);
        if (h < 0.96) return vec3(0.0);
        vec3 j = vec3(romeHash(id.yz + 3.1), romeHash(id.zx + 7.7), romeHash(id.xy + 1.9)) - 0.5;
        float dist = length(fract(q) - 0.5 - j * 0.6);
        float mag = (h - 0.96) / 0.04;
        float tw = 0.85 + 0.15 * sin(uSkyTime * (2.0 + 4.0 * mag) + h * 400.0);
        vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), romeHash(id.zx + 9.9));
        return tint * smoothstep(0.13, 0.03, dist) * (0.5 + 2.2 * mag * mag) * tw * uStars;
      }
      vec3 romeMoon(vec3 d) {
        float mu = dot(d, uMoonPos);
        if (mu < 0.9995) return vec3(0.0);
        float a = acos(min(mu, 1.0));
        vec3 col = uMoonColor * uMoonVis * exp(-a * a / 0.0009) * 0.35 * uMoonLit;      // glow round it
        const float R = 0.0115;
        if (a < R) {
          vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonPos));
          vec3 up = cross(uMoonPos, rt);
          vec2 xy = vec2(dot(d, rt), dot(d, up)) / R;
          float z = sqrt(max(1.0 - dot(xy, xy), 0.0));
          vec3 n = xy.x * rt + xy.y * up + z * uMoonPos;
          float lit = smoothstep(-0.04, 0.08, dot(n, uSunPos));
          float maria = 0.72 + 0.28 * romeNoise(xy * 2.6 + 4.0) * romeNoise(xy * 5.0 + 1.0);
          col += uMoonColor * uMoonVis * (lit * maria * 2.4 + 0.03) * smoothstep(R, R * 0.93, a);
        }
        return col;
      }
      /** The rainbow, opposite the sun: the bow at 42 degrees, red outside, and a faint second one at 51, red inside. */
      vec3 romeBow(vec3 d) {
        float a = degrees(acos(clamp(-dot(d, uSunPos), -1.0, 1.0)));
        vec3 one = max(vec3(0.0), 1.0 - abs(a - vec3(42.2, 41.3, 40.3)) / vec3(0.85, 0.75, 0.75));
        vec3 two = max(vec3(0.0), 1.0 - abs(a - vec3(50.6, 51.6, 52.6)) / 1.2);
        return (one * one * (3.0 - 2.0 * one) + 0.22 * two + 0.1 * smoothstep(42.0, 38.0, a) * smoothstep(20.0, 38.0, a)) * uBow;
      }
      /** Both cloud layers over direction d seen from the camera: rgb colour and coverage. */
      vec4 romeClouds(vec3 d, float mu) {
        vec3 col = vec3(0.0);
        float cov = 0.0;
        // low layer: drifting cumulus-like masses, lit from the side the light is on
        float up = max(d.y, 0.0);
        float horizon = smoothstep(0.0, 0.1, up);
        if (horizon > 0.0) {
          vec2 p = cameraPosition.xz + d.xz * (R_CLOUD_H - cameraPosition.y) / max(d.y, 0.02);
          float dens = romeCloudLow(p);
          if (dens > 0.002) {
            float toward = romeCloudLow(p + R_SUN_DIR.xz / max(R_SUN_DIR.y, 0.15) * 260.0);
            float b = clamp(1.2 - 1.05 * toward + 0.25 * max(mu, 0.0), 0.0, 1.0);
            b = mix(b, 0.15 + 0.3 * b, uCloudDark);
            col = mix(uCloudShade, uCloudLit, b);
            cov = dens * horizon * mix(0.93, 1.0, uCloudDark);
          }
        }
        // high layer: thin streaks, from further off than the low one
        if (d.y > 0.0) {
          vec2 q = d.xz / (d.y + 0.12) + uCloudOffset2;
          float streak = romeFbm(vec2(q.x * 0.55 + q.y * 0.35, q.y * 1.9 - q.x * 0.9) * 0.9);
          float high = smoothstep(0.48, 0.82, streak) * smoothstep(0.35, 0.75, romeFbm(q * 0.33 + 5.0)) * uCirrus;
          vec3 hcol = mix(uCloudShade, uCloudLit, 0.75 + 0.25 * max(mu, 0.0));
          col = mix(hcol, col, cov);
          cov = cov + high * (1.0 - cov);
        }
        return vec4(col, cov);
      }
  `;

  /**
   * Replaces the fog chunks of three.js with the atmosphere. Call before any
   * material is compiled, and give the scene a fog object (its values are not
   * read) so that materials are built with fog on. `far` is the distance at which everything has become haze (the view distance).
   */
  function install(far) {
    uniforms.uFar.value = far;
    // Every material gets the shared uniforms as it compiles, whatever else it does in its own onBeforeCompile.
    // (Uniforms a program does not declare are ignored.) Materials set their own hook as before; it runs first.
    const proto = THREE.Material.prototype;
    Object.defineProperty(proto, 'onBeforeCompile', {
      configurable: true,
      get() {
        const own = this._romeCompile;
        const hook = (shader, renderer) => {
          if (own) own.call(this, shader, renderer);
          if (shader && shader.uniforms) Object.assign(shader.uniforms, uniforms, Rome.lamplight.uniforms, Rome.steam && Rome.steam.uniforms);
        };
        hook.toString = () => 'rome-shared:' + (own ? String(own) : '');
        return hook;
      },
      set(fn) { this._romeCompile = fn; },
    });
    const chunk = THREE.ShaderChunk;
    chunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogWorld;\n#endif';
    // `transformed` is the vertex in object space; every built-in material but sprites has it.
    chunk.fog_vertex = '#ifdef USE_FOG\n vFogWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif';
    chunk.fog_pars_fragment = glsl() + '\n#ifdef USE_FOG\n varying vec3 vFogWorld;\n#endif';
    chunk.fog_fragment = `#ifdef USE_FOG
        vec3 romeRay = vFogWorld - cameraPosition;
        float romeT = length(romeRay);
        vec3 romeDir = romeRay / max(romeT, 0.0001);
        vec3 romeIn = romeHaze(romeDir);
        // Drawn straight to the screen the colour is already tone mapped; do the same to the haze.
        #ifdef TONE_MAPPING
          romeIn = toneMapping(romeIn);
        #endif
        romeIn = linearToOutputTexel(vec4(romeIn, 1.0)).rgb;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, romeIn, romeFogAmount(cameraPosition, romeDir, romeT, vFogWorld));
      #endif`;
  }

  /** The sky dome: gradient, stars, moon, sun and two layers of cloud, all seen through the same air. It follows the camera and is drawn first. */
  function buildSky(far) {
    const steam = Rome.steam; // the windows of a hot bath are seen through it too; the phone page has none
    const mat = new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: glsl() + SKY_BODIES + (steam ? steam.GLSL : '') + `
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = romeSkyClear(d);
          float vis = 1.0;
          if (d.y > -0.02) {
            float fade = smoothstep(-0.02, 0.06, d.y);
            c += (romeStars(d) + romeMoon(d)) * fade;
            vec4 cl = romeClouds(d, dot(d, uSunPos));
            c = mix(c, cl.rgb, cl.a);
            vis = 1.0 - cl.a;
          }
          c = romeSky(d, cameraPosition.y, c, vis);
          if (uBow > 0.004) c += romeBow(d) * uSunColor * smoothstep(-0.02, 0.05, d.y);
          float flash = length(uFlash);
          if (flash > 0.004) c += uCloudLit * (0.25 * flash + pow(max(dot(d, uFlash) / flash, 0.0), 6.0) * flash);
          ${steam ? 'if (uSteamCount > 0.5) c = mix(c, uSteamTint, romeSteam(d, 1e4));' : ''}
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(far * 0.9, 32, 16), mat);
    dome.renderOrder = -1000;
    dome.frustumCulled = false;
    return dome;
  }

  Rome.atmosphere = { sunDirection, settings, uniforms, install, buildSky, glsl, vec3, CLOUD_HEIGHT };
})(window.Rome);
